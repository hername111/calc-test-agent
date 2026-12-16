#!/usr/bin/env node
'use strict';

/**
 * 独立复核脚本：本学期实验二 JavaScript 科学计算器（lab2/calculator-project/javascript）。
 *
 * 设计原则
 *  - 不修改被测源码；所有证据写入 verification/。
 *  - 功能场景优先在【真实 Chrome】中执行：通过 headless Chrome + DevTools Protocol(CDP)
 *    打开真实 index.html，按真实 button[onclick] 点击（el.click()）并派发真实合成
 *    KeyboardEvent，读取真实 DOM 文本/内部状态。Playwright 在本机不可用，因此直接用
 *    系统 Chrome 的远程调试协议（Node 内置 WebSocket/fetch），不安装任何依赖。
 *  - 另写一个最小 DOM 桩（未复用 lab2/tests/harness.js），1 次/用例，与浏览器结果交叉核对。
 *  - 未找到 Chrome/Edge 时退回 DOM 桩；此时 BUG-08（需要在真实浏览器中量布局）标记为未验证。
 *  - 每个缺陷用例默认重复 3 次，每次重新导航页面，记录每一步的 current/history/内部标志。
 *
 * 运行： node verification/verify.cjs    （在 hw 目录或任意目录均可）
 * 输出： verification/raw_results.json， verifications 截图 verification/evidence/
 */

const fs = require('fs');
const path = require('path');
const net = require('net');
const vm = require('vm');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');

const HERE = __dirname;
const REPO_ROOT = path.resolve(HERE, '..', '..');
const SRC_DIR = process.env.CALC_DIR || path.join(REPO_ROOT, 'target', 'calculator');
const INDEX = path.join(SRC_DIR, 'index.html');
const SCRIPT = path.join(SRC_DIR, 'script.js');
const PAGE_URL = pathToFileURL(INDEX).href;
const EVIDENCE_DIR = path.join(HERE, 'evidence');
const RAW_PATH = path.join(HERE, 'raw_results.json');
const SCREENSHOT_DIR = EVIDENCE_DIR;

const CODE = fs.readFileSync(SCRIPT, 'utf8');
const INDEX_HTML = fs.readFileSync(INDEX, 'utf8');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ */
/* token -> 真实的 onclick 属性值（与 index.html 一一对应）           */
/* ------------------------------------------------------------------ */
const BUTTON_ONCLICK = {
  '0': "inputNumber('0')", '1': "inputNumber('1')", '2': "inputNumber('2')",
  '3': "inputNumber('3')", '4': "inputNumber('4')", '5': "inputNumber('5')",
  '6': "inputNumber('6')", '7': "inputNumber('7')", '8': "inputNumber('8')",
  '9': "inputNumber('9')", '.': "inputNumber('.')",
  '+': "inputOperator('+')", '-': "inputOperator('-')", '*': "inputOperator('*')",
  '/': "inputOperator('/')", '^': "inputOperator('^')", '(': "inputOperator('(')",
  ')': "inputOperator(')')",
  'sin': "inputFunction('sin')", 'cos': "inputFunction('cos')", 'tan': "inputFunction('tan')",
  'log': "inputFunction('log')", 'ln': "inputFunction('ln')", 'sqrt': "inputFunction('sqrt')",
  'factorial': "inputFunction('factorial')", 'abs': "inputFunction('abs')",
  'π': "inputConstant('π')", 'e': "inputConstant('e')",
  'AC': 'clearAll()', 'CE': 'clearEntry()', 'DEL': 'deleteLast()',
  '=': 'calculate()', 'RAD': 'toggleMode()',
};
const LABELS = {
  '0': '0', '1': '1', '2': '2', '3': '3', '4': '4', '5': '5', '6': '6', '7': '7',
  '8': '8', '9': '9', '.': '.', '+': '+', '-': '-', '*': '×', '/': '÷', '^': 'x^y',
  '(': '(', ')': ')', 'sin': 'sin', 'cos': 'cos', 'tan': 'tan', 'log': 'log',
  'ln': 'ln', 'sqrt': '√', 'factorial': 'n!', 'abs': '|x|',
  'π': 'π', 'e': 'e', 'AC': 'AC', 'CE': 'CE', 'DEL': '⌫', '=': '=', 'RAD': '模式切换',
};

const missingButtons = Object.values(BUTTON_ONCLICK).filter(
  (onclick) => !INDEX_HTML.includes(`onclick="${onclick}"`)
);
if (missingButtons.length) {
  throw new Error('index.html 中找不到以下 onclick 按钮，token 映射失效: ' + JSON.stringify(missingButtons));
}

/* ------------------------------------------------------------------ */
/* 真实页面内注入的辅助函数（会被 toString 后注入 Chrome 页面）        */
/* ------------------------------------------------------------------ */
function pageHelper(MAP, LABELS) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const text = (id) => {
    const el = document.getElementById(id);
    return el ? el.textContent : null;
  };
  function snap() {
    const modeBtn = document.querySelector('.btn-mode');
    let internal = null;
    try {
      internal = { isNewCalculation: calculator.isNewCalculation, angleMode: calculator.angleMode };
    } catch (e) {
      internal = { error: String((e && e.message) || e) };
    }
    return {
      current: text('current'),
      history: text('history'),
      modeIndicator: text('modeIndicator'),
      modeButton: modeBtn ? modeBtn.textContent : null,
      internal,
    };
  }
  function button(token) {
    const onclick = MAP[token];
    if (!onclick) throw new Error('unknown token: ' + token);
    return [...document.querySelectorAll('button')].find((b) => b.getAttribute('onclick') === onclick);
  }
  function click(token) {
    const el = button(token);
    if (!el) throw new Error('button not found for token: ' + token);
    el.click();
    return snap();
  }
  function key(k) {
    const ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
    document.dispatchEvent(ev);
    return Object.assign(snap(), { key: k, defaultPrevented: ev.defaultPrevented });
  }
  async function run(steps) {
    const records = [{ action: '初始状态', snapshot: snap() }];
    for (const raw of steps) {
      if (typeof raw === 'string') {
        records.push({ action: 'click:' + (LABELS[raw] || raw), token: raw, snapshot: click(raw) });
      } else if (raw && raw.key !== undefined) {
        const s = key(raw.key);
        records.push({
          action: 'key:' + raw.key, key: raw.key, defaultPrevented: s.defaultPrevented, snapshot: s,
        });
      } else if (raw && raw.wait !== undefined) {
        await sleep(raw.wait);
        records.push({ action: 'wait:' + raw.wait + 'ms', snapshot: snap() });
      } else if (raw && raw.click !== undefined) {
        records.push({ action: 'click:' + (LABELS[raw.click] || raw.click), token: raw.click, snapshot: click(raw.click) });
      } else {
        throw new Error('unknown step: ' + JSON.stringify(raw));
      }
    }
    return records;
  }
  function typeDigits(str) {
    for (const ch of str) click(ch);
    return snap();
  }
  function metrics() {
    const rect = (el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
    };
    const display = document.querySelector('.display');
    const current = document.getElementById('current');
    const history = document.getElementById('history');
    const calc = document.querySelector('.calculator');
    const buttons = document.querySelector('.buttons');
    const modeToggle = document.querySelector('.mode-toggle');
    const dcs = getComputedStyle(display);
    const ccs = getComputedStyle(current);
    const hcs = getComputedStyle(history);
    const rMode = rect(modeToggle);
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      scroll: {
        scrollY: window.scrollY,
        docScrollHeight: document.documentElement.scrollHeight,
        bodyScrollHeight: document.body.scrollHeight,
      },
      display: {
        rect: rect(display),
        clientHeight: display.clientHeight,
        scrollHeight: display.scrollHeight,
        clientWidth: display.clientWidth,
        scrollWidth: display.scrollWidth,
        cssHeight: dcs.height,
        cssMinHeight: dcs.minHeight,
        cssMaxHeight: dcs.maxHeight,
        cssOverflow: dcs.overflow,
      },
      current: {
        text: current.textContent,
        length: current.textContent.length,
        rect: rect(current),
        clientHeight: current.clientHeight,
        scrollHeight: current.scrollHeight,
        clientWidth: current.clientWidth,
        scrollWidth: current.scrollWidth,
        cssFontSize: ccs.fontSize,
        cssLineHeight: ccs.lineHeight,
        cssWordWrap: ccs.wordWrap,
        cssOverflowWrap: ccs.overflowWrap,
        cssWhiteSpace: ccs.whiteSpace,
        cssOverflow: ccs.overflow,
      },
      history: {
        text: history.textContent,
        length: history.textContent.length,
        rect: rect(history),
        clientHeight: history.clientHeight,
        scrollHeight: history.scrollHeight,
        clientWidth: history.clientWidth,
        scrollWidth: history.scrollWidth,
        cssFontSize: hcs.fontSize,
        cssWordWrap: hcs.wordWrap,
        cssOverflowWrap: hcs.overflowWrap,
        cssWhiteSpace: hcs.whiteSpace,
        cssOverflow: hcs.overflow,
      },
      calculator: { rect: rect(calc), clientHeight: calc.clientHeight, scrollHeight: calc.scrollHeight },
      buttons: { rect: rect(buttons) },
      modeToggle: {
        rect: rMode,
        visibleInViewport: rMode.bottom <= window.innerHeight && rMode.top >= 0,
      },
    };
  }
  function probe() {
    return { snapshot: snap(), metrics: metrics() };
  }
  window.__v = { snap, click, key, run, typeDigits, metrics, probe };
}

/* ------------------------------------------------------------------ */
/* 极简 CDP 客户端（Node 内置 WebSocket/fetch）                        */
/* ------------------------------------------------------------------ */
class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.waiters = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', (e) => reject(new Error('WebSocket error ' + (e.message || e.type))));
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id) {
        const p = this.pending.get(msg.id);
        if (p) {
          this.pending.delete(msg.id);
          if (msg.error) p.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
          else p.resolve(msg.result);
        }
      } else {
        const matched = this.waiters.filter((w) => w.method === msg.method);
        this.waiters = this.waiters.filter((w) => !matched.includes(w));
        matched.forEach((w) => w.resolve(msg.params));
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  waitEvent(method, timeout = 15000) {
    return new Promise((resolve, reject) => {
      const w = { method, resolve };
      this.waiters.push(w);
      setTimeout(() => {
        const i = this.waiters.indexOf(w);
        if (i >= 0) {
          this.waiters.splice(i, 1);
          reject(new Error('timeout waiting for ' + method));
        }
      }, timeout);
    });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
      userGesture: false,
    });
    if (r.exceptionDetails) {
      const desc = (r.exceptionDetails.exception && r.exceptionDetails.exception.description)
        || r.exceptionDetails.text || 'unknown exception';
      throw new Error('page eval failed: ' + desc);
    }
    return r.result ? r.result.value : undefined;
  }
  async navigate(url) {
    const loaded = this.waitEvent('Page.loadEventFired', 20000);
    const nav = await this.send('Page.navigate', { url });
    if (nav.errorText) throw new Error('navigate error: ' + nav.errorText);
    await loaded;
    for (let i = 0; i < 200; i++) {
      const ok = await this.eval("document.readyState === 'complete' && typeof calculator !== 'undefined'");
      if (ok) break;
      await sleep(20);
    }
    await this.eval(`(${pageHelper.toString()})(${JSON.stringify(BUTTON_ONCLICK)}, ${JSON.stringify(LABELS)})`);
    const helperOk = await this.eval("typeof window.__v === 'object'");
    if (!helperOk) throw new Error('page helper injection failed');
  }
}

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const p = srv.address().port;
      srv.close(() => resolve(p));
    });
  });
}

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.CHROME_BIN,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  for (const c of candidates) {
    try { if (fs.statSync(c).isFile()) return c; } catch (_) {}
  }
  return null;
}

async function launchBrowser(executable) {
  const port = await freePort();
  const profile = path.join(HERE, `.chrome-profile-${process.pid}-${Date.now()}`);
  fs.rmSync(profile, { recursive: true, force: true });
  fs.mkdirSync(profile, { recursive: true });
  const child = spawn(executable, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--allow-file-access-from-files',
    '--window-size=1280,900',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + profile,
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d.toString(); });
  let version = null;
  let pageTarget = null;
  for (let i = 0; i < 200; i++) {
    try {
      const vr = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (vr.ok) {
        const v = await vr.json();
        version = v.Browser || null;
        const lr = await fetch(`http://127.0.0.1:${port}/json/list`);
        if (lr.ok) {
          const list = await lr.json();
          pageTarget = list.find((t) => t.type === 'page') || null;
        }
        if (version && pageTarget) break;
      }
    } catch (_) {}
    await sleep(100);
  }
  if (!version || !pageTarget) {
    try { child.kill(); } catch (_) {}
    throw new Error('Chrome 启动失败 / 无法连接 CDP: ' + stderr.slice(0, 500));
  }
  const cdp = new CDP(pageTarget.webSocketDebuggerUrl);
  await cdp.ready;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  return {
    cdp, child, profile, port, version, executable,
    async close() {
      try { cdp.ws.close(); } catch (_) {}
      try { child.kill(); } catch (_) {}
      await sleep(500);
      for (let i = 0; i < 5; i++) {
        try {
          fs.rmSync(profile, { recursive: true, force: true });
          break;
        } catch (_) {
          await sleep(300);
        }
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* 自写 DOM 桩（不复用 lab2 harness）                                  */
/* ------------------------------------------------------------------ */
function makeEl(id, initial = '') {
  return { id, textContent: initial, classList: { add() {}, remove() {} } };
}
function createStubSession() {
  const els = {
    current: makeEl('current', '0'),
    history: makeEl('history', ''),
    modeIndicator: makeEl('modeIndicator', '角度模式'),
  };
  const modeBtn = { textContent: '切换到弧度模式', classList: { add() {}, remove() {} } };
  const listeners = {};
  const document = {
    getElementById: (id) => els[id] || null,
    querySelector: (sel) => (sel === '.btn-mode' ? modeBtn : null),
    addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); },
  };
  const sandbox = {
    document, console, Math, Function, Error, isNaN, isFinite, parseFloat,
    setTimeout, clearTimeout, String, Number, Date, JSON, Object, Array, Boolean, RegExp,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(CODE, sandbox, { filename: 'script.js' });
  function snap() {
    let internal = null;
    try {
      internal = vm.runInContext(
        '({ isNewCalculation: calculator.isNewCalculation, angleMode: calculator.angleMode })',
        sandbox
      );
    } catch (e) {
      internal = { error: String((e && e.message) || e) };
    }
    return {
      current: els.current.textContent,
      history: els.history.textContent,
      modeIndicator: els.modeIndicator.textContent,
      modeButton: modeBtn.textContent,
      internal,
    };
  }
  return { sandbox, els, modeBtn, listeners, snap };
}

async function runStubSteps(steps) {
  const env = createStubSession();
  const records = [{ action: '初始状态', snapshot: env.snap() }];
  for (const raw of steps) {
    if (typeof raw === 'string') {
      const onclick = BUTTON_ONCLICK[raw];
      if (!onclick) throw new Error('unknown token: ' + raw);
      vm.runInContext(onclick, env.sandbox);
      records.push({ action: 'click:' + (LABELS[raw] || raw), token: raw, snapshot: env.snap() });
    } else if (raw && raw.key !== undefined) {
      const ev = {
        key: raw.key,
        defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true; },
      };
      (env.listeners.keydown || []).forEach((fn) => fn(ev));
      const s = Object.assign(env.snap(), { key: raw.key, defaultPrevented: ev.defaultPrevented });
      records.push({ action: 'key:' + raw.key, key: raw.key, defaultPrevented: ev.defaultPrevented, snapshot: s });
    } else if (raw && raw.wait !== undefined) {
      await sleep(raw.wait);
      records.push({ action: 'wait:' + raw.wait + 'ms', snapshot: env.snap() });
    } else if (raw && raw.click !== undefined) {
      const onclick = BUTTON_ONCLICK[raw.click];
      if (!onclick) throw new Error('unknown token: ' + raw.click);
      vm.runInContext(onclick, env.sandbox);
      records.push({ action: 'click:' + (LABELS[raw.click] || raw.click), token: raw.click, snapshot: env.snap() });
    } else {
      throw new Error('unknown step: ' + JSON.stringify(raw));
    }
  }
  return records;
}

/* ------------------------------------------------------------------ */
/* 判定工具                                                            */
/* ------------------------------------------------------------------ */
const lastRec = (records) => records[records.length - 1].snapshot;
const visible = (s) => ({ current: s.current, history: s.history });
const finalEquals = (expected) => (records) => {
  const f = lastRec(records);
  return { hit: f.current === expected, observed: visible(f) };
};
const finalNotEquals = (expectedCorrect) => (records) => {
  const f = lastRec(records);
  return { hit: f.current !== expectedCorrect, observed: visible(f) };
};
const recWithToken = (records, token) => records.find((r) => r.token === token);
const recLastWithToken = (records, token) => [...records].reverse().find((r) => r.token === token);

/* ------------------------------------------------------------------ */
/* 缺陷场景定义                                                        */
/* ------------------------------------------------------------------ */
const DEFECTS = [
  {
    id: 'BUG-01', category: '功能',
    title: '缺少隐式乘号：常数/函数与数字相邻时被错误拼接求值',
    reportClaim: '2π、5sin(30) 等相邻操作数被拼成一个数。',
    cases: [
      {
        name: 'π → 2 → =（意图 2π）', role: 'defect', steps: ['π', '2', '='],
        expected: '6.2831853072', check: finalNotEquals('6.2831853072'),
      },
      {
        name: '2 → π → =（意图 2π）', role: 'defect', steps: ['2', 'π', '='],
        expected: '6.2831853072', check: finalNotEquals('6.2831853072'),
      },
      {
        name: '5 → sin → 30 → ) → =（意图 5·sin(30°)）', role: 'defect', steps: ['5', 'sin', '3', '0', ')', '='],
        expected: '2.5', check: finalNotEquals('2.5'),
      },
      {
        name: '对照：sin → 30 → ) → =', role: 'control', trials: 1, steps: ['sin', '3', '0', ')', '='],
        expected: '0.5', check: finalEquals('0.5'),
      },
    ],
  },
  {
    id: 'BUG-02', category: '功能',
    title: 'n! 按钮插入的是前缀 factorial(：先输入数字再按 n! 必然报错',
    reportClaim: '5 再按 n! 得到 5factorial()，报错；先按 n! 再按 5 才得到 120。',
    cases: [
      {
        name: '5 → n! → ) → =（意图 5!）', role: 'defect', steps: ['5', 'factorial', ')', '='],
        expected: '120', check: finalNotEquals('120'),
      },
      {
        name: '0 → n! → ) → =（意图 0!）', role: 'defect', steps: ['0', 'factorial', ')', '='],
        expected: '1', check: finalNotEquals('1'),
      },
      {
        name: '对照：先按 n! → 5 → ) → =', role: 'control', trials: 1, steps: ['factorial', '5', ')', '='],
        expected: '120', check: finalEquals('120'),
      },
    ],
  },
  {
    id: 'BUG-03', category: '功能',
    title: '起始状态的一元负号被静默丢弃（负数无法直接输入）',
    reportClaim: '- 5 得到 5；-2^2 得到 4。',
    cases: [
      {
        name: '- → 5 → =', role: 'defect', steps: ['-', '5', '='],
        expected: '-5', check: finalNotEquals('-5'),
      },
      {
        name: '- → 2 → x^y → 2 → =（按数学惯例应为 -(2^2)）', role: 'defect',
        steps: ['-', '2', '^', '2', '='], expected: '-4', check: finalNotEquals('-4'),
      },
      {
        name: '对照：2 → × → - → 5 → =（表达式中段负号）', role: 'control', trials: 1,
        steps: ['2', '*', '-', '5', '='], expected: '-10', check: finalEquals('-10'),
      },
    ],
  },
  {
    id: 'BUG-04', category: '功能',
    title: '函数参数内的嵌套函数/括号无法解析（[^)]+ 正则截断）',
    reportClaim: 'sqrt(sqrt(16))、sqrt((2+2)*3) 均报错；abs(sin(30)) 可算。',
    cases: [
      {
        name: '√ → √ → 16 → ) → ) → =（sqrt(sqrt(16))）', role: 'defect',
        steps: ['sqrt', 'sqrt', '1', '6', ')', ')', '='], expected: '2', check: finalNotEquals('2'),
      },
      {
        name: '√ → ( → 2 → + → 2 → ) → × → 3 → ) → =（sqrt((2+2)*3)）', role: 'defect',
        steps: ['sqrt', '(', '2', '+', '2', ')', '*', '3', ')', '='],
        expected: '3.4641016151', check: finalNotEquals('3.4641016151'),
      },
      {
        name: '对照：√ → 16 → ) → =', role: 'control', trials: 1,
        steps: ['sqrt', '1', '6', ')', '='], expected: '4', check: finalEquals('4'),
      },
      {
        name: '对照：纯括号嵌套 ((2+3))', role: 'control', trials: 1,
        steps: ['(', '(', '2', '+', '3', ')', ')', '='], expected: '5', check: finalEquals('5'),
      },
      {
        name: '对照：|x| → sin → 30 → ) → ) → =（abs(sin(30))）', role: 'control', trials: 1,
        steps: ['abs', 'sin', '3', '0', ')', ')', '='], expected: '0.5', check: finalEquals('0.5'),
      },
    ],
  },
  {
    id: 'BUG-05', category: '功能',
    title: 'CE 只把整段 current 置 0，未保留未完成运算（报告部分断言不成立）',
    reportClaim: 'CE 丢未完成运算；且 CE 与 AC 无法区分、78 CE 9 显示不是干净的 9。',
    cases: [
      {
        name: '12 → + → 34 → CE → 56 → =（CE 后应继续 12+56=68）', role: 'defect',
        steps: ['1', '2', '+', '3', '4', 'CE', '5', '6', '='],
        expected: '68', check: finalNotEquals('68'),
      },
      {
        name: '报告断言：7 → 8 → CE → 9 显示区不是干净的 "9"', role: 'claim',
        steps: ['7', '8', 'CE', '9'], expected: '9（若显示 9，则报告此断言不成立）',
        check: finalNotEquals('9'),
      },
      {
        name: '报告断言：CE 后历史区同时归零（1+2= 后按 CE）', role: 'claim',
        steps: ['1', '+', '2', '=', 'CE'], expected: '历史区应为空；若非空则断言不成立',
        check: (records) => {
          const r = recLastWithToken(records, 'CE');
          const s = r.snapshot;
          return { hit: s.history === '', observed: { afterCE: visible(s), internal: s.internal } };
        },
      },
      {
        name: '报告断言：CE 与 AC 行为无法区分（1+2= 后依次 CE、AC）', role: 'claim',
        steps: ['1', '+', '2', '=', 'CE', 'AC'], expected: 'CE/AC 后状态完全相同才成立',
        check: (records) => {
          const sCE = recLastWithToken(records, 'CE').snapshot;
          const sAC = recLastWithToken(records, 'AC').snapshot;
          const equal = sCE.current === sAC.current && sCE.history === sAC.history;
          return { hit: equal, observed: { afterCE: visible(sCE), afterAC: visible(sAC) } };
        },
      },
    ],
  },
  {
    id: 'BUG-06', category: '功能',
    title: '报错态未复位：2 秒内继续操作出现历史区 "错误2"；延时清零还会误清后续新计算',
    reportClaim: '9÷0 报错后继续 ×2 = 历史区出现错误2；2 秒后自动 clearAll。',
    cases: [
      {
        name: '9 → ÷ → 0 → = → × → 2 → =（报错后立即继续操作）', role: 'defect',
        steps: ['9', '/', '0', '=', '*', '2', '='],
        expected: '报错后状态应复位，历史区不应出现 "错误2"',
        check: (records) => {
          const f = lastRec(records);
          return { hit: f.history === '错误2', observed: { current: f.current, history: f.history } };
        },
      },
      {
        name: '观察：9 ÷ 0 = 后等待 2.3 秒（错误提示自动被清空）', role: 'observe', trials: 1,
        steps: ['9', '/', '0', '=', { wait: 2300 }],
        expected: '观察项：错误态在 2 秒后自动 clearAll；记录实际显示',
        check: (records) => {
          const f = lastRec(records);
          return { hit: null, observed: { current: f.current, history: f.history } };
        },
      },
      {
        name: '延展：9 ÷ 0 = → AC → 5 + 5 = → 等待 2.3 秒（旧定时器误清新计算）', role: 'defect',
        steps: ['9', '/', '0', '=', 'AC', '5', '+', '5', '=', { wait: 2300 }],
        expected: '等待后仍应显示 10；旧错误定时器不应清空新计算',
        check: (records) => {
          const wi = records.findIndex((r) => r.action.startsWith('wait:'));
          const before = records[wi - 1].snapshot;
          const after = records[wi].snapshot;
          const hit = before.current === '10' && after.current === '0';
          return { hit, observed: { beforeWait: visible(before), afterWait: visible(after) } };
        },
      },
    ],
  },
  {
    id: 'BUG-07', category: '交互',
    title: '键盘映射只覆盖四则/括号/等号，科学函数与 x^y 键无响应',
    reportClaim: 's/i/n/q/r/x/^/!/% 等键盘事件被静默吞掉，显示区不变。',
    cases: [
      {
        name: '键盘 s → i → n（应触发 sin，或至少有提示）', role: 'defect',
        steps: [{ key: 's' }, { key: 'i' }, { key: 'n' }],
        expected: '键盘应能输入 sin 或给出反馈；若显示区始终 0 则该缺陷成立',
        check: (records) => {
          const keys = records.filter((r) => r.key !== undefined);
          const hit = keys.length === 3 && keys.every(
            (r) => r.snapshot.current === '0' && r.snapshot.history === ''
          );
          return {
            hit,
            observed: {
              keys: keys.map((r) => ({
                key: r.key, current: r.snapshot.current, history: r.snapshot.history,
                defaultPrevented: r.snapshot.defaultPrevented,
              })),
            },
          };
        },
      },
      {
        name: '键盘 2 → ^ → 3 → =（鼠标 x^y 可用；若 ^ 映射，应得 8）', role: 'defect',
        steps: [{ key: '2' }, { key: '^' }, { key: '3' }, { key: '=' }],
        expected: '8', check: finalNotEquals('8'),
      },
      {
        name: '对照：键盘 3 → + → 5 → =', role: 'control', trials: 1,
        steps: [{ key: '3' }, { key: '+' }, { key: '5' }, { key: '=' }],
        expected: '8', check: finalEquals('8'),
      },
      {
        name: '对照：鼠标 2 → x^y → 3 → =', role: 'control', trials: 1,
        steps: ['2', '^', '3', '='], expected: '8', check: finalEquals('8'),
      },
    ],
  },
  {
    id: 'BUG-08', category: '界面', measure: true,
    title: '显示区无高度上限：输入位数增加时显示区被撑高、按钮区下移',
    reportClaim: '.display 只有 min-height，长输入撑破布局。',
    expected: '1 位与 40 位数字输入时 .display 高度应保持不变（或受控）；实际随换行增长。',
  },
  {
    id: 'ADD-01', category: '功能',
    title: '【补充】等号后按运算符继续计算时，新操作数被拼接到旧结果尾部',
    reportClaim: '（8 条缺陷之外的补充实测）',
    cases: [
      {
        name: '1 → + → 2 → = → + → 4 → =（应得 7）', role: 'defect',
        steps: ['1', '+', '2', '=', '+', '4', '='], expected: '7', check: finalNotEquals('7'),
      },
      {
        name: '2 → + → 3 → = → × → 2 → =（应得 10）', role: 'defect',
        steps: ['2', '+', '3', '=', '*', '2', '='], expected: '10', check: finalNotEquals('10'),
      },
      {
        name: '对照：1 + 2 + 3 =（中间没有等号）', role: 'control', trials: 1,
        steps: ['1', '+', '2', '+', '3', '='], expected: '6', check: finalEquals('6'),
      },
    ],
  },
  {
    id: 'ADD-02', category: '功能',
    title: '【补充】非整数阶乘被静默截断为整数阶乘（未报错、未用 Γ 函数）',
    reportClaim: '（8 条缺陷之外的补充实测）',
    cases: [
      {
        name: 'n! → 1 → . → 5 → ) → =（factorial(1.5)）', role: 'defect',
        steps: ['factorial', '1', '.', '5', ')', '='],
        expected: '非整数阶乘应报错或按 Γ(2.5)=1.329340388 计算，不应返回 1',
        check: (records) => {
          const f = lastRec(records);
          return { hit: f.current === '1', observed: { current: f.current, history: f.history } };
        },
      },
      {
        name: 'n! → 2 → . → 9 → ) → =（factorial(2.9)）', role: 'defect',
        steps: ['factorial', '2', '.', '9', ')', '='],
        expected: '非整数阶乘应报错或按 Γ(3.9) 计算，不应返回 2',
        check: (records) => {
          const f = lastRec(records);
          return { hit: f.current === '2', observed: { current: f.current, history: f.history } };
        },
      },
      {
        name: '对照：n! → 5 → ) → =', role: 'control', trials: 1,
        steps: ['factorial', '5', ')', '='], expected: '120', check: finalEquals('120'),
      },
    ],
  },
  {
    id: 'ADD-03', category: '功能',
    title: '【补充】科学计数法结果再次按 = 报错（结果中的 e 被当成自然常数替换）',
    reportClaim: '（8 条缺陷之外的补充实测）',
    cases: [
      {
        name: '2 → x^y → 60 → = → =', role: 'defect',
        steps: ['2', '^', '6', '0', '=', '='],
        expected: '第二次 = 应仍显示有效数字 1.152922e+18（本计算器对普通结果再次 = 会保持原值 5）',
        check: (records) => {
          const eqs = records.filter((r) => r.token === '=');
          if (eqs.length < 2) return { hit: false, observed: { error: 'did not reach second =' } };
          const first = eqs[0].snapshot;
          const second = eqs[1].snapshot;
          return {
            hit: first.current === '1.152922e+18' && second.current === '错误',
            observed: { firstEquals: visible(first), secondEquals: visible(second) },
          };
        },
      },
      {
        name: '对照：2 + 3 = =', role: 'control', trials: 1,
        steps: ['2', '+', '3', '=', '='], expected: '5', check: finalEquals('5'),
      },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* 浏览器用例执行                                                      */
/* ------------------------------------------------------------------ */
async function runCaseInBrowser(browser, c, trial) {
  try {
    await browser.cdp.navigate(PAGE_URL);
    const records = await browser.cdp.eval('__v.run(' + JSON.stringify(c.steps) + ')');
    const assessment = c.check(records);
    return {
      trial, engine: 'chrome-cdp', hit: assessment.hit, observed: assessment.observed, records,
    };
  } catch (e) {
    return {
      trial, engine: 'chrome-cdp', hit: false, observed: null, records: [],
      error: String((e && e.stack) || e),
    };
  }
}

async function runCaseInStub(c, trial) {
  try {
    const records = await runStubSteps(c.steps);
    const assessment = c.check(records);
    return { trial, engine: 'dom-stub', hit: assessment.hit, observed: assessment.observed, records };
  } catch (e) {
    return {
      trial, engine: 'dom-stub', hit: false, observed: null, records: [],
      error: String((e && e.stack) || e),
    };
  }
}

/* ------------------------------------------------------------------ */
/* BUG-08：真实浏览器布局量测                                          */
/* ------------------------------------------------------------------ */
async function capture(cdp, name) {
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  const file = path.join(SCREENSHOT_DIR, name);
  fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
  return path.relative(REPO_ROOT, file).replace(/\\/g, '/');
}

async function measureBug08State(browser, viewport, trial, captureShots) {
  const tag = `${viewport.width}x${viewport.height}`;
  await browser.cdp.send('Emulation.setDeviceMetricsOverride', {
    width: viewport.width, height: viewport.height, deviceScaleFactor: 1, mobile: false,
  });
  await browser.cdp.navigate(PAGE_URL);

  await browser.cdp.eval("__v.click('1')");
  const p1 = await browser.cdp.eval('__v.probe()');
  const shot1 = captureShots
    ? await capture(browser.cdp, `BUG-08_${tag}_trial${trial}_1digit.png`) : null;

  const digits40 = '1234567890123456789012345678901234567890';
  const digits120 = '1234567890'.repeat(12);
  if (digits40.length !== 40 || digits120.length !== 120 || !digits120.startsWith(digits40)) {
    throw new Error('BUG-08 测试数字构造错误');
  }
  await browser.cdp.eval('__v.typeDigits(' + JSON.stringify(digits40.slice(1)) + ')');
  const p40 = await browser.cdp.eval('__v.probe()');
  const shot40 = captureShots
    ? await capture(browser.cdp, `BUG-08_${tag}_trial${trial}_40digits.png`) : null;

  await browser.cdp.eval('__v.typeDigits(' + JSON.stringify(digits120.slice(40)) + ')');
  const p120 = await browser.cdp.eval('__v.probe()');
  const shot120 = captureShots
    ? await capture(browser.cdp, `BUG-08_${tag}_trial${trial}_120digits.png`) : null;

  const afterEqSnap = await browser.cdp.eval("__v.click('=')");
  const pAfterEq = await browser.cdp.eval('__v.probe()');
  const shotAfterEq = captureShots
    ? await capture(browser.cdp, `BUG-08_${tag}_trial${trial}_120digits_after_equals.png`) : null;

  const h1 = p1.metrics.display.rect.height;
  const h40 = p40.metrics.display.rect.height;
  const h120 = p120.metrics.display.rect.height;
  const hEq = pAfterEq.metrics.display.rect.height;
  const b1 = p1.metrics.buttons.rect.top;
  const b40 = p40.metrics.buttons.rect.top;
  const b120 = p120.metrics.buttons.rect.top;
  const bEq = pAfterEq.metrics.buttons.rect.top;

  return {
    trial,
    states: {
      oneDigit: { snapshot: p1.snapshot, metrics: p1.metrics, screenshot: shot1 },
      fortyDigits: { snapshot: p40.snapshot, metrics: p40.metrics, screenshot: shot40 },
      oneHundredTwentyDigits: { snapshot: p120.snapshot, metrics: p120.metrics, screenshot: shot120 },
      afterEquals120: {
        snapshot: afterEqSnap, metrics: pAfterEq.metrics, screenshot: shotAfterEq,
      },
    },
    derived: {
      displayHeight1: h1, displayHeight40: h40, displayHeight120: h120, displayHeightAfterEq: hEq,
      growth40From1: h40 - h1, growth120From1: h120 - h1, growthAfterEqFrom1: hEq - h1,
      buttonsTop1: b1, buttonsTop40: b40, buttonsTop120: b120, buttonsTopAfterEq: bEq,
      buttonsShift40: b40 - b1, buttonsShift120: b120 - b1,
      modeToggleVisible1: p1.metrics.modeToggle.visibleInViewport,
      modeToggleVisible40: p40.metrics.modeToggle.visibleInViewport,
      modeToggleVisible120: p120.metrics.modeToggle.visibleInViewport,
      modeToggleVisibleAfterEq: pAfterEq.metrics.modeToggle.visibleInViewport,
      documentScrollHeight1: p1.metrics.scroll.docScrollHeight,
      documentScrollHeight40: p40.metrics.scroll.docScrollHeight,
      documentScrollHeight120: p120.metrics.scroll.docScrollHeight,
      viewportWidth: viewport.width, viewportHeight: viewport.height,
    },
    grown40: h40 > h1 + 1,
    grown120: h120 > h1 + 1,
  };
}

async function runBug08(browser) {
  const viewports = [
    { width: 1280, height: 900, tag: '1280x900' },
    { width: 400, height: 700, tag: '400x700' },
  ];
  const result = {
    engine: 'chrome-cdp',
    method: '真实 Chrome headless + CDP；直接点击真实按钮；量测 getBoundingClientRect / clientHeight / scrollHeight / 可见性并截图。',
    digits40: '1234567890123456789012345678901234567890',
    digits120: '1234567890'.repeat(12),
    note: '1 位 = 输入 "1" 后；40 位 = 继续追加 39 位；120 位 = 再追加 80 位；最后按 =（历史区保留 120 位表达式）。',
    viewports: [],
  };
  for (const vp of viewports) {
    const trials = [];
    for (let t = 1; t <= 3; t++) {
      const m = await measureBug08State(browser, vp, t, t === 1);
      trials.push(m);
    }
    result.viewports.push({
      viewport: vp,
      trials,
      grown40Trials: trials.filter((t) => t.grown40).length,
      grown120Trials: trials.filter((t) => t.grown120).length,
      reproduced40: trials.every((t) => t.grown40),
      reproduced120: trials.every((t) => t.grown120),
      growth40Values: trials.map((t) => t.derived.growth40From1),
      growth120Values: trials.map((t) => t.derived.growth120From1),
    });
  }
  // 复原默认视口，避免影响后续用例
  await browser.cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1280, height: 900, deviceScaleFactor: 1, mobile: false,
  });
  return result;
}

/* ------------------------------------------------------------------ */
/* 主流程                                                              */
/* ------------------------------------------------------------------ */
(async () => {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  const startedAt = new Date().toISOString();
  const executable = findBrowserExecutable();
  let browser = null;
  let engine = 'dom-stub';
  let launchError = null;

  const raw = {
    metadata: {
      generatedAt: startedAt,
      node: process.version,
      platform: process.platform,
      cwd: process.cwd(),
      source: {
        dir: SRC_DIR,
        script: SCRIPT,
        index: INDEX,
        scriptSha256: crypto.createHash('sha256').update(CODE).digest('hex'),
        indexSha256: crypto.createHash('sha256').update(INDEX_HTML).digest('hex'),
      },
      harnessReuse: '未复用 lab2/tests/harness.js；仅在编写前阅读了 lab2/tests 下的 harness.js/scenarios.js 以了解报告声称的缺陷。本脚本自带 DOM 桩与真实浏览器驱动。',
      engines: {
        primary: 'chrome-cdp（真实浏览器）',
        crosscheck: '自写最小 DOM 桩（1 次/用例）',
      },
      notes: [
        '按钮操作使用真实 DOM 的 button[onclick] 查找并 el.click() 触发；键盘用例派发真实合成 KeyboardEvent("keydown")。',
        '每个用例的每次 trial 都会重新导航到 index.html，确保独立初始状态；BUG-06 的错误自动清零定时器是真实 setTimeout。',
        '用例 trial 数：缺陷/报告断言默认 3 次，对照与观察项为 1 次（见每个 case 的 records 长度）。',
      ],
    },
    defects: [],
    bug08: null,
    crosscheck_stub: null,
    summary: null,
  };

  if (executable) {
    try {
      browser = await launchBrowser(executable);
      engine = 'chrome-cdp';
      raw.metadata.browser = {
        executable, version: browser.version, protocol: 'CDP (headless=new)',
      };
    } catch (e) {
      launchError = String((e && e.stack) || e);
      raw.metadata.browserError = launchError;
    }
  } else {
    launchError = '未找到 Chrome/Edge 可执行文件';
    raw.metadata.browserError = launchError;
  }
  raw.metadata.engine = engine;
  raw.metadata.playwright = '本机未安装 Playwright；使用 Node 内置 WebSocket 直连系统 Chrome 的 CDP，未安装任何依赖。';

  try {
    // 非 BUG-08 用例
    const results = new Map();
    for (const defect of DEFECTS) {
      if (defect.measure) continue;
      const casesOut = [];
      for (const c of defect.cases) {
        const trialCount = c.trials || 3;
        const trials = [];
        for (let t = 1; t <= trialCount; t++) {
          const r = engine === 'chrome-cdp'
            ? await runCaseInBrowser(browser, c, t)
            : await runCaseInStub(c, t);
          trials.push(r);
        }
        const hits = trials.filter((t) => t.hit === true).length;
        casesOut.push({
          name: c.name,
          role: c.role,
          steps: c.steps,
          expected: c.expected,
          trials,
          hitCount: hits,
          trialCount: trials.length,
        });
        const status = trials.map((t) => (t.hit ? 'HIT' : '-')).join(',');
        console.log(`[${defect.id}] ${c.name} => ${status}`);
      }
      results.set(defect.id, {
        id: defect.id,
        category: defect.category,
        title: defect.title,
        reportClaim: defect.reportClaim,
        measure: false,
        cases: casesOut,
      });
    }

    // BUG-08
    const bug08 = DEFECTS.find((d) => d.measure);
    if (engine === 'chrome-cdp') {
      raw.bug08 = await runBug08(browser);
      raw.bug08.id = 'BUG-08';
      raw.bug08.category = bug08.category;
      raw.bug08.title = bug08.title;
      // BUG-08 占位结果，保持输出顺序
      results.set('BUG-08', {
        id: 'BUG-08', category: bug08.category, title: bug08.title,
        reportClaim: bug08.reportClaim, measure: true, cases: [], bug08: raw.bug08,
      });
    } else {
      raw.bug08 = {
        id: 'BUG-08', category: bug08.category, title: bug08.title, measure: true,
        skipped: true,
        reason: '真实浏览器不可用（' + (launchError || 'unknown') + '），无法量测真实布局。',
      };
      results.set('BUG-08', {
        id: 'BUG-08', category: bug08.category, title: bug08.title,
        reportClaim: bug08.reportClaim, measure: true, cases: [], skipped: true,
      });
    }

    raw.defects = DEFECTS.map((d) => results.get(d.id));

    // DOM 桩交叉核对（1 次/用例，跳过 observe 与 BUG-08）
    if (engine === 'chrome-cdp') {
      const checks = [];
      for (const defect of DEFECTS) {
        if (defect.measure) continue;
        for (const c of defect.cases) {
          if (c.role === 'observe') continue;
          const browserResults = results.get(defect.id).cases.find((x) => x.name === c.name);
          const browserTrial = browserResults.trials[0];
          const stubTrial = await runCaseInStub(c, 1);
          const bFinal = browserTrial.records.length
            ? lastRec(browserTrial.records) : null;
          const sFinal = stubTrial.records.length
            ? lastRec(stubTrial.records) : null;
          const browserFinalView = bFinal ? visible(bFinal) : null;
          const stubFinalView = sFinal ? visible(sFinal) : null;
          const consistent = (
            !!stubTrial.hit === !!browserTrial.hit
            && !!browserFinalView && !!stubFinalView
            && browserFinalView.current === stubFinalView.current
            && browserFinalView.history === stubFinalView.history
          );
          checks.push({
            id: defect.id,
            caseName: c.name,
            role: c.role,
            browserTrial1Hit: browserTrial.hit,
            stubTrial1Hit: stubTrial.hit,
            browserFinal: browserFinalView,
            stubFinal: stubFinalView,
            consistent,
            stubError: stubTrial.error || null,
          });
        }
      }
      raw.crosscheck_stub = {
        note: '自写 DOM 桩，1 次/用例；仅比较第一次 trial 的最终 current/history 与 hit 判定。BUG-08 与 observe 项不参与。',
        checks,
        allConsistent: checks.every((x) => x.consistent),
      };
    }

    // 汇总
    raw.summary = {
      engine,
      defects: raw.defects.map((d) => {
        if (d.measure) {
          if (!raw.bug08 || raw.bug08.skipped) {
            return { id: d.id, category: d.category, title: d.title, measurement: 'skipped' };
          }
          return {
            id: d.id, category: d.category, title: d.title,
            measurement: raw.bug08.viewports.map((v) => ({
              viewport: v.viewport.tag,
              grown40Trials: `${v.grown40Trials}/${v.trials.length}`,
              grown120Trials: `${v.grown120Trials}/${v.trials.length}`,
              growth40Px: v.growth40Values,
              growth120Px: v.growth120Values,
              reproduced40: v.reproduced40,
            })),
          };
        }
        const core = d.cases.filter((c) => c.role === 'defect');
        const controls = d.cases.filter((c) => c.role === 'control');
        const claims = d.cases.filter((c) => c.role === 'claim');
        return {
          id: d.id, category: d.category, title: d.title,
          coreReproduction: core.map((c) => ({
            name: c.name, hits: `${c.hitCount}/${c.trialCount}`, reproduced: c.hitCount === c.trialCount,
          })),
          coreAllTrialsReproduced: core.length > 0 && core.every((c) => c.hitCount === c.trialCount),
          controls: controls.map((c) => ({
            name: c.name, hits: `${c.hitCount}/${c.trialCount}`, passed: c.hitCount === c.trialCount,
          })),
          controlsAllPassed: controls.every((c) => c.hitCount === c.trialCount),
          reportClaims: claims.map((c) => ({
            name: c.name, hits: `${c.hitCount}/${c.trialCount}`, claimHolds: c.hitCount === c.trialCount,
          })),
        };
      }),
    };
  } catch (e) {
    raw.runError = String((e && e.stack) || e);
    console.error('RUN ERROR', raw.runError);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
  }

  raw.metadata.finishedAt = new Date().toISOString();
  fs.writeFileSync(RAW_PATH, JSON.stringify(raw, null, 2), 'utf8');

  // 同时按缺陷拆分出便于逐条查阅的证据文件（内容完全来自 raw_results.json）
  const perDefectDir = path.join(EVIDENCE_DIR, 'per_defect');
  fs.mkdirSync(perDefectDir, { recursive: true });
  const extractMeta = {
    generatedAt: raw.metadata.generatedAt,
    finishedAt: raw.metadata.finishedAt,
    source: raw.metadata.source,
    engine: raw.metadata.engine,
    browser: raw.metadata.browser || null,
    node: raw.metadata.node,
  };
  for (const d of raw.defects) {
    const payload = { metadata: extractMeta, defect: d };
    if (d.measure && raw.bug08) payload.bug08 = raw.bug08;
    fs.writeFileSync(path.join(perDefectDir, d.id + '.json'), JSON.stringify(payload, null, 2), 'utf8');
  }
  console.log('Wrote per-defect evidence:', perDefectDir);

  console.log('\n========== SUMMARY ==========');
  if (raw.summary) {
    for (const d of raw.summary.defects) {
      if (d.measurement && Array.isArray(d.measurement)) {
        console.log(`${d.id} [${d.category}] ${d.title}`);
        for (const m of d.measurement) {
          console.log(`   viewport ${m.viewport}: 40位增长 ${m.growth40Px.join('/')} px -> ${m.grown40Trials}; 120位增长 ${m.growth120Px.join('/')} px -> ${m.grown120Trials}`);
        }
      } else if (d.measurement === 'skipped') {
        console.log(`${d.id} [${d.category}] ${d.title} -> SKIPPED (无真实浏览器)`);
      } else {
        const c = d.coreReproduction.map((x) => `${x.hits}`).join(', ');
        console.log(`${d.id} [${d.category}] ${d.title}`);
        console.log(`   缺陷用例复现: ${c || 'n/a'}  controlsPassed=${d.controlsAllPassed}`);
        if (d.reportClaims.length) {
          console.log('   报告断言: ' + d.reportClaims.map((x) => `${x.name.slice(0, 26)}… => ${x.hits} (${x.claimHolds ? '成立' : '不成立'})`).join(' | '));
        }
      }
    }
    if (raw.crosscheck_stub) {
      console.log(`DOM 桩交叉核对: ${raw.crosscheck_stub.checks.filter((x) => x.consistent).length}/${raw.crosscheck_stub.checks.length} consistent`);
    }
  }
  console.log('Wrote', RAW_PATH);
  console.log('Chrome:', raw.metadata.browser ? raw.metadata.browser.version : 'not used');
  console.log('Done.');

  // 清理可能残留的 DOM 桩定时器，强制退出（raw 已写盘）
  process.exit(process.exitCode || 0);
})().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
