const assert = require('node:assert/strict');

// 辅助：读取显示区与按钮区几何
async function geom(h) {
  const display = await h.rect('.display');
  const buttons = await h.rect('.buttons');
  return { display, buttons };
}

// 辅助：只读探测显示区内部内容几何与样式（不调用计算器内部函数、不改状态）
async function probeDisplay(h) {
  return await h.page.evaluate(() => {
    const rectOf = (el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
    };
    const display = document.querySelector('.display');
    const buttons = document.querySelector('.buttons');
    const cur = document.getElementById('current');
    const hist = document.getElementById('history');
    const textBox = (el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const rects = Array.from(range.getClientRects()).map((r) => ({ top: r.top, bottom: r.bottom }));
      if (!rects.length) return { lines: 0, top: null, bottom: null };
      return {
        lines: rects.length,
        top: Math.min(...rects.map((r) => r.top)),
        bottom: Math.max(...rects.map((r) => r.bottom)),
      };
    };
    const dcs = getComputedStyle(display);
    const ccs = getComputedStyle(cur);
    const hcs = getComputedStyle(hist);
    return {
      display: rectOf(display),
      buttons: rectOf(buttons),
      displayOverflow: dcs.overflow + '/' + dcs.overflowY,
      displayScrollHeight: display.scrollHeight,
      displayClientHeight: display.clientHeight,
      currentBox: textBox(cur),
      historyBox: textBox(hist),
      currentFontSize: parseFloat(ccs.fontSize),
      historyFontSize: parseFloat(hcs.fontSize),
      currentWhiteSpace: ccs.whiteSpace + '/' + ccs.wordWrap + '/' + ccs.overflowWrap + '/' + ccs.overflow,
      currentText: cur.textContent,
      historyText: hist.textContent,
    };
  });
}

module.exports = [
  // ================= R10.1 基本键位 =================
  {
    name: 'R10.1 键盘数字键输入',
    run: async (h) => {
      await h.pressKey('1');
      await h.pressKey('2');
      await h.pressKey('3');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '123');
    },
  },
  {
    name: 'R10.1 键盘小数点输入',
    run: async (h) => {
      await h.pressKey('3');
      await h.pressKey('.');
      await h.pressKey('5');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '3.5');
    },
  },
  {
    name: 'R10.1 键盘加号与回车求值',
    run: async (h) => {
      await h.typeKeys('7+8');
      const before = await h.state();
      h.note('beforeEnter', before);
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('afterEnter', s);
      assert.equal(s.current, '15');
      assert.equal(s.history, '7 + 8');
    },
  },
  {
    name: 'R10.1 键盘减号输入',
    run: async (h) => {
      await h.typeKeys('9-4');
      const s1 = await h.state();
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('typed', s1);
      h.note('afterEnter', s);
      assert.equal(s.current, '5');
    },
  },
  {
    name: 'R10.1 键盘乘号输入',
    run: async (h) => {
      await h.pressKey('6');
      await h.pressKey('*');
      await h.pressKey('7');
      const typed = await h.state();
      h.note('typed', typed);
      await h.pressKey('=');
      const s = await h.state();
      h.note('afterEquals', s);
      assert.equal(s.current, '42');
    },
  },
  {
    name: 'R10.1 键盘除号输入',
    run: async (h) => {
      await h.pressKey('8');
      await h.pressKey('/');
      await h.pressKey('2');
      const typed = await h.state();
      h.note('typed', typed);
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('afterEnter', s);
      assert.equal(s.current, '4');
    },
  },
  {
    name: 'R10.1 键盘括号输入',
    run: async (h) => {
      await h.typeKeys('(2+3)*4');
      const typed = await h.state();
      h.note('typed', typed);
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('afterEnter', s);
      assert.equal(s.current, '20');
    },
  },
  {
    name: 'R10.1 键盘幂键 ^ 等价于 x^y 按钮',
    run: async (h) => {
      // 先走点击路径作为基准
      await h.clickMany(['2', 'x^y', '3']);
      const clickState = await h.state();
      h.note('clickState', clickState);
      await h.click('AC');
      // 键盘路径
      await h.pressKey('2');
      await h.pressKey('^');
      await h.pressKey('3');
      const kbState = await h.state();
      h.note('kbStateAfterCaret', kbState);
      assert.equal(kbState.current, clickState.current,
        `按 ^ 后 current 应与点击 x^y 一致(期望 ${clickState.current}，实际 ${kbState.current})`);
      await h.pressKey('Enter');
      const done = await h.state();
      h.note('kbAfterEnter', done);
      assert.equal(done.current, '8');
    },
  },
  {
    name: 'R10.1 键盘 s 键等价于 sin 按钮',
    run: async (h) => {
      await h.click('sin');
      const clickState = await h.state();
      h.note('clickState', clickState);
      await h.click('AC');
      await h.pressKey('s');
      const kbState = await h.state();
      h.note('kbStateAfterS', kbState);
      assert.equal(kbState.current, clickState.current,
        `按 s 后 current 应与点击 sin 一致(期望 ${clickState.current}，实际 ${kbState.current})`);
      await h.typeKeys('30)');
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('afterEnter', s);
      assert.equal(s.current, '0.5');
    },
  },
  {
    name: 'R10.1 键盘 c 键等价于 cos 按钮',
    run: async (h) => {
      await h.click('cos');
      const clickState = await h.state();
      h.note('clickState', clickState);
      await h.click('AC');
      await h.pressKey('c');
      const kbState = await h.state();
      h.note('kbStateAfterC', kbState);
      assert.equal(kbState.current, clickState.current,
        `按 c 后 current 应与点击 cos 一致(期望 ${clickState.current}，实际 ${kbState.current})`);
      await h.typeKeys('60)');
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('afterEnter', s);
      assert.equal(s.current, '0.5');
    },
  },
  {
    name: 'R10.1 键盘 t 键等价于 tan 按钮',
    run: async (h) => {
      await h.click('tan');
      const clickState = await h.state();
      h.note('clickState', clickState);
      await h.click('AC');
      await h.pressKey('t');
      const kbState = await h.state();
      h.note('kbStateAfterT', kbState);
      assert.equal(kbState.current, clickState.current,
        `按 t 后 current 应与点击 tan 一致(期望 ${clickState.current}，实际 ${kbState.current})`);
      await h.typeKeys('45)');
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('afterEnter', s);
      assert.equal(s.current, '1');
    },
  },
  {
    name: 'R10.1 键盘 l 键等价于 log 按钮',
    run: async (h) => {
      await h.click('log');
      const clickState = await h.state();
      h.note('clickState', clickState);
      await h.click('AC');
      await h.pressKey('l');
      const kbState = await h.state();
      h.note('kbStateAfterL', kbState);
      assert.equal(kbState.current, clickState.current,
        `按 l 后 current 应与点击 log 一致(期望 ${clickState.current}，实际 ${kbState.current})`);
      await h.typeKeys('100)');
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('afterEnter', s);
      assert.equal(s.current, '2');
    },
  },
  {
    name: 'R10.1 键盘 n 键等价于 ln 按钮',
    run: async (h) => {
      await h.click('ln');
      const clickState = await h.state();
      h.note('clickState', clickState);
      await h.click('AC');
      await h.pressKey('n');
      const kbState = await h.state();
      h.note('kbStateAfterN', kbState);
      assert.equal(kbState.current, clickState.current,
        `按 n 后 current 应与点击 ln 一致(期望 ${clickState.current}，实际 ${kbState.current})`);
      await h.typeKeys('1)');
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('afterEnter', s);
      assert.equal(s.current, '0');
    },
  },
  {
    name: 'R10.1 键盘 r 键等价于 √ 按钮',
    run: async (h) => {
      await h.click('√');
      const clickState = await h.state();
      h.note('clickState', clickState);
      await h.click('AC');
      await h.pressKey('r');
      const kbState = await h.state();
      h.note('kbStateAfterR', kbState);
      assert.equal(kbState.current, clickState.current,
        `按 r 后 current 应与点击 √ 一致(期望 ${clickState.current}，实际 ${kbState.current})`);
      await h.typeKeys('16)');
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('afterEnter', s);
      assert.equal(s.current, '4');
    },
  },
  {
    name: 'R10.1 键盘 f 键等价于 n! 按钮',
    run: async (h) => {
      await h.click('n!');
      const clickState = await h.state();
      h.note('clickState', clickState);
      await h.click('AC');
      await h.pressKey('f');
      const kbState = await h.state();
      h.note('kbStateAfterF', kbState);
      assert.equal(kbState.current, clickState.current,
        `按 f 后 current 应与点击 n! 一致(期望 ${clickState.current}，实际 ${kbState.current})`);
      await h.typeKeys('5)');
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('afterEnter', s);
      assert.equal(s.current, '120');
    },
  },
  {
    name: 'R10.1 键盘 a 键等价于 |x| 按钮',
    run: async (h) => {
      await h.click('|x|');
      const clickState = await h.state();
      h.note('clickState', clickState);
      await h.click('AC');
      await h.pressKey('a');
      const kbState = await h.state();
      h.note('kbStateAfterA', kbState);
      assert.equal(kbState.current, clickState.current,
        `按 a 后 current 应与点击 |x| 一致(期望 ${clickState.current}，实际 ${kbState.current})`);
      await h.typeKeys('7)');
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('afterEnter', s);
      assert.equal(s.current, '7');
    },
  },
  {
    name: 'R10.1 键盘 p 键等价于 π 按钮',
    run: async (h) => {
      await h.click('π');
      const clickState = await h.state();
      h.note('clickState', clickState);
      await h.click('AC');
      await h.pressKey('p');
      const kbState = await h.state();
      h.note('kbStateAfterP', kbState);
      assert.equal(kbState.current, clickState.current,
        `按 p 后 current 应与点击 π 一致(期望 ${clickState.current}，实际 ${kbState.current})`);
    },
  },
  {
    name: 'R10.1 键盘 E 键等价于 e 按钮',
    run: async (h) => {
      await h.click('e');
      const clickState = await h.state();
      h.note('clickState', clickState);
      await h.click('AC');
      await h.pressKey('E');
      const kbState = await h.state();
      h.note('kbStateAfterE', kbState);
      assert.equal(kbState.current, clickState.current,
        `按 E 后 current 应与点击 e 一致(期望 ${clickState.current}，实际 ${kbState.current})`);
    },
  },

  // ================= R10.1 清除 / 删除 / 求值键 =================
  {
    name: 'R10.1 键盘 Escape 等价于 AC',
    run: async (h) => {
      await h.clickMany(['7', '+', '8']);
      const before = await h.state();
      h.note('beforeEscape', before);
      await h.pressKey('Escape');
      const s = await h.state();
      h.note('afterEscape', s);
      assert.equal(s.current, '0');
      assert.equal(s.history, '');
    },
  },
  {
    name: 'R10.1 键盘 Delete 等价于 CE',
    run: async (h) => {
      await h.clickMany(['7', '+', '8']);
      const before = await h.state();
      h.note('beforeDelete', before);
      await h.pressKey('Delete');
      const s = await h.state();
      h.note('afterDelete', s);
      assert.equal(s.current, '0');
      assert.equal(s.history, before.history);
    },
  },
  {
    name: 'R10.1 键盘 Backspace 等价于 ⌫',
    run: async (h) => {
      await h.clickMany(['1', '2', '3', '⌫']);
      const clickState = await h.state();
      h.note('clickState', clickState);
      await h.click('AC');
      await h.clickMany(['1', '2', '3']);
      await h.pressKey('Backspace');
      const kbState = await h.state();
      h.note('kbState', kbState);
      assert.equal(kbState.current, clickState.current,
        `Backspace 后 current 应与点击 ⌫ 一致(期望 ${clickState.current}，实际 ${kbState.current})`);
    },
  },
  {
    name: 'R10.1 键盘 = 与 Enter 均触发求值',
    run: async (h) => {
      await h.clickMany(['2', '+', '3']);
      await h.pressKey('=');
      const withEquals = await h.state();
      h.note('withEquals', withEquals);
      await h.click('AC');
      await h.clickMany(['2', '+', '3']);
      await h.pressKey('Enter');
      const withEnter = await h.state();
      h.note('withEnter', withEnter);
      assert.equal(withEquals.current, '5');
      assert.equal(withEnter.current, '5');
    },
  },
  {
    name: 'R10.1 键盘存在模式切换入口',
    run: async (h) => {
      const initial = await h.state();
      h.note('initialMode', initial.mode);
      const candidates = ['m', 'M', 'd', 'D', 'k', 'K', 'x', 'X', 'z', 'Z'];
      const observed = [];
      let toggled = false;
      for (const key of candidates) {
        await h.pressKey(key);
        const s = await h.state();
        observed.push(`${key} -> ${s.mode}`);
        if (s.mode !== initial.mode) {
          toggled = true;
          h.note('toggledBy', key);
          break;
        }
      }
      h.note('observedModes', observed);
      const finalState = await h.state();
      h.note('finalState', finalState);
      assert.ok(toggled,
        `按下一组候选模式切换键后模式指示始终为 ${initial.mode}（${observed.join(', ')}），未发现键盘模式切换入口`);
    },
  },
  {
    name: 'R10.1 键盘映射可通过界面提示或帮助文档获知',
    run: async (h) => {
      // 收集“提示性文本”：排除按钮自身标签（按钮标签不是键位提示），
      // 另外收集所有元素上的 title/aria-label/data-* 等属性，以及形如帮助/提示区域的文本。
      const info = await h.page.evaluate(() => {
        const chunks = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          const parent = node.parentElement;
          if (!parent) continue;
          if (parent.closest('button')) continue;
          const t = (node.nodeValue || '').trim();
          if (t) chunks.push('TEXT:' + t);
        }
        const attrs = ['title', 'aria-label', 'placeholder', 'alt', 'data-key', 'data-keys',
          'data-shortcut', 'data-shortcuts', 'data-tip', 'data-hint'];
        document.querySelectorAll('*').forEach((el) => {
          attrs.forEach((a) => {
            const v = el.getAttribute && el.getAttribute(a);
            if (v) chunks.push('ATTR(' + a + '):' + v);
          });
        });
        document.querySelectorAll('[class*="help" i],[id*="help" i],[class*="hint" i],[id*="hint" i],[class*="shortcut" i],[id*="shortcut" i],[class*="tip" i],[id*="tip" i],[class*="kb" i],[id*="kb" i]')
          .forEach((el) => chunks.push('HELP:' + (el.innerText || el.textContent || '')));
        return chunks.join('\n');
      });
      const hintText = String(info || '');
      h.note('hintTextSample', hintText.slice(0, 600));

      // 需求 R10.1 逐条列举的键位映射：键位字符 + 对应功能
      const letter = (ch) => new RegExp('(^|[^A-Za-z])' + ch + '([^A-Za-z]|$)');
      const mappings = [
        { key: '^', keyRe: /\^/, fnRe: /幂|power|x\^y|\*\*/i, desc: '^ → 幂' },
        { key: 's', keyRe: letter('s'), fnRe: /sin/i, desc: 's → sin' },
        { key: 'c', keyRe: letter('c'), fnRe: /cos/i, desc: 'c → cos' },
        { key: 't', keyRe: letter('t'), fnRe: /tan/i, desc: 't → tan' },
        { key: 'l', keyRe: letter('l'), fnRe: /log/i, desc: 'l → log' },
        { key: 'n', keyRe: letter('n'), fnRe: /ln\b|ln\s*\(|自然对数/i, desc: 'n → ln' },
        { key: 'r', keyRe: letter('r'), fnRe: /√|sqrt|平方根/i, desc: 'r → √' },
        { key: 'f', keyRe: letter('f'), fnRe: /n!|factorial|阶乘/i, desc: 'f → n!' },
        { key: 'a', keyRe: letter('a'), fnRe: /\|x\||abs|绝对值/i, desc: 'a → |x|' },
        { key: 'p', keyRe: letter('p'), fnRe: /π|pi\b/i, desc: 'p → π' },
        { key: 'E', keyRe: /(^|[^A-Za-z])E([^A-Za-z]|$)/, fnRe: /(^|[^A-Za-z])e([^A-Za-z]|$)|常数 ?e|自然常数/i, desc: 'E → e' },
        { key: 'Backspace', keyRe: /Backspace/i, fnRe: /退格|删除|⌫|delete/i, desc: 'Backspace → 退格' },
        { key: 'Escape', keyRe: /Esc(ape)?/i, fnRe: /清空|清除全部|AC/i, desc: 'Escape → 清空' },
        { key: 'Delete', keyRe: /Delete/i, fnRe: /清除当前|CE|clear entry/i, desc: 'Delete → 清除当前输入' },
        { key: 'Enter', keyRe: /Enter/i, fnRe: /=|求值|等号|计算/i, desc: 'Enter → 求值' },
      ];
      const lines = hintText.split('\n');
      const undisclosed = [];
      mappings.forEach((m) => {
        const ok = lines.some((c) => m.keyRe.test(c) && m.fnRe.test(c));
        if (!ok) undisclosed.push(m.desc);
      });
      h.note('undisclosedMappings', undisclosed);

      // 模式切换键的披露也必须可获知
      const modeDoc = lines.some((c) => /(角度|弧度|mode|deg|rad)/i.test(c) && /(键盘|按键|key|按 ?[A-Za-z])/i.test(c));
      h.note('modeKeyDocumented', modeDoc);

      assert.ok(undisclosed.length === 0 && modeDoc,
        `页面没有任何键盘映射的界面提示或帮助入口；无法获知的映射：${undisclosed.join('、') || '(无)'}；` +
        `模式切换键是否披露=${modeDoc}`);
    },
  },

  // ================= R11.1 显示区布局 =================
  {
    name: 'R11.1 长数字输入不改变显示区高度与按钮区位置',
    run: async (h) => {
      const base = await geom(h);
      const baseState = await h.state();
      h.note('baselineState', baseState);
      h.note('baselineDisplay', base.display);
      h.note('baselineButtons', base.buttons);

      const digits = '1234567890'.repeat(3).split('');
      await h.clickMany(digits);

      const after = await geom(h);
      const afterState = await h.state();
      h.note('afterState', afterState);
      h.note('afterDisplay', after.display);
      h.note('afterButtons', after.buttons);
      h.note('heightDelta', after.display.height - base.display.height);
      h.note('buttonsYDelta', after.buttons.y - base.buttons.y);

      assert.ok(Math.abs(after.buttons.y - base.buttons.y) <= 1,
        `长数字输入后按钮区被推动：buttons.y ${base.buttons.y} -> ${after.buttons.y}`);
      assert.ok(Math.abs(after.display.height - base.display.height) <= 1,
        `长数字输入后显示区高度变化：${base.display.height} -> ${after.display.height}`);
    },
  },
  {
    name: 'R11.1 长表达式输入不改变显示区高度与按钮区位置',
    run: async (h) => {
      const base = await geom(h);
      h.note('baselineDisplay', base.display);
      h.note('baselineButtons', base.buttons);

      const seq = [];
      for (let i = 0; i < 15; i++) {
        if (i > 0) seq.push('+');
        seq.push('1');
      }
      await h.clickMany(seq);

      const after = await geom(h);
      const afterState = await h.state();
      h.note('afterState', afterState);
      h.note('afterDisplay', after.display);
      h.note('afterButtons', after.buttons);
      h.note('heightDelta', after.display.height - base.display.height);
      h.note('buttonsYDelta', after.buttons.y - base.buttons.y);

      assert.ok(Math.abs(after.buttons.y - base.buttons.y) <= 1,
        `长表达式输入后按钮区被推动：buttons.y ${base.buttons.y} -> ${after.buttons.y}`);
      assert.ok(Math.abs(after.display.height - base.display.height) <= 1,
        `长表达式输入后显示区高度变化：${base.display.height} -> ${after.display.height}`);
    },
  },
  {
    name: 'R11.1 长历史记录不改变显示区高度与按钮区位置',
    run: async (h) => {
      const base = await geom(h);
      h.note('baselineDisplay', base.display);
      h.note('baselineButtons', base.buttons);

      const seq = [];
      for (let i = 0; i < 20; i++) {
        if (i > 0) seq.push('+');
        seq.push('1');
      }
      await h.clickMany(seq);
      await h.click('=');

      const after = await geom(h);
      const afterState = await h.state();
      h.note('afterState', afterState);
      h.note('afterDisplay', after.display);
      h.note('afterButtons', after.buttons);
      h.note('heightDelta', after.display.height - base.display.height);
      h.note('buttonsYDelta', after.buttons.y - base.buttons.y);

      assert.ok(Math.abs(after.buttons.y - base.buttons.y) <= 1,
        `长历史记录产生后按钮区被推动：buttons.y ${base.buttons.y} -> ${after.buttons.y}`);
      assert.ok(Math.abs(after.display.height - base.display.height) <= 1,
        `长历史记录产生后显示区高度变化：${base.display.height} -> ${after.display.height}`);
    },
  },
  {
    name: 'R11.1 长科学函数表达式不改变显示区高度与按钮区位置',
    run: async (h) => {
      const base = await geom(h);
      h.note('baselineDisplay', base.display);
      h.note('baselineButtons', base.buttons);

      await h.clickMany(new Array(12).fill('sin'));

      const after = await geom(h);
      const afterState = await h.state();
      h.note('afterState', afterState);
      h.note('afterDisplay', after.display);
      h.note('afterButtons', after.buttons);
      h.note('heightDelta', after.display.height - base.display.height);
      h.note('buttonsYDelta', after.buttons.y - base.buttons.y);

      assert.ok(Math.abs(after.buttons.y - base.buttons.y) <= 1,
        `长函数表达式输入后按钮区被推动：buttons.y ${base.buttons.y} -> ${after.buttons.y}`);
      assert.ok(Math.abs(after.display.height - base.display.height) <= 1,
        `长函数表达式输入后显示区高度变化：${base.display.height} -> ${after.display.height}`);
    },
  },
  {
    name: 'R11.1 长输入内容保持在显示框内并采用换行/缩小/滚动/截断之一展示',
    run: async (h) => {
      const baseProbe = await probeDisplay(h);
      h.note('baselineProbe', baseProbe);
      const baseFont = baseProbe.currentFontSize;

      const inspect = (p, label) => {
        // 1) 文本内容没有被静默丢弃
        // 2) 文本实际绘制区域不越出显示框、不与按钮区相交
        const box = p.currentBox;
        const containedInDisplay = box.bottom !== null && box.bottom <= p.display.bottom + 1;
        const noOverlapWithButtons = box.bottom !== null && box.bottom <= p.buttons.top + 1;
        // 3) 至少存在一种需求列举的展示手段
        const scrollable = /auto|scroll/.test(p.displayOverflow) && p.displayScrollHeight > p.displayClientHeight + 1;
        const wrapped = box.lines > 1;
        const fontShrank = p.currentFontSize < baseFont - 0.5;
        const truncated = p.currentText !== (p.currentText.length ? p.currentText : '') && false; // 占位，见下
        return { label, box, containedInDisplay, noOverlapWithButtons, scrollable, wrapped, fontShrank, truncated, probe: p };
      };

      // 场景 A：30 位长数字
      await h.clickMany('1234567890'.repeat(3).split(''));
      const stateA = await h.state();
      const pA = await probeDisplay(h);
      const a = inspect(pA, 'longNumber');
      h.note('longNumberState', stateA);
      h.note('longNumberProbe', pA);
      h.note('longNumberChecks', {
        containedInDisplay: a.containedInDisplay,
        noOverlapWithButtons: a.noOverlapWithButtons,
        wrapped: a.wrapped,
        fontShrank: a.fontShrank,
        scrollable: a.scrollable,
      });

      // 场景 B：长表达式
      await h.click('AC');
      const seq = [];
      for (let i = 0; i < 15; i++) {
        if (i > 0) seq.push('+');
        seq.push('1');
      }
      await h.clickMany(seq);
      const stateB = await h.state();
      const pB = await probeDisplay(h);
      const b = inspect(pB, 'longExpression');
      h.note('longExpressionState', stateB);
      h.note('longExpressionProbe', pB);
      h.note('longExpressionChecks', {
        containedInDisplay: b.containedInDisplay,
        noOverlapWithButtons: b.noOverlapWithButtons,
        wrapped: b.wrapped,
        fontShrank: b.fontShrank,
        scrollable: b.scrollable,
      });

      assert.equal(pA.currentText, stateA.current, '长数字内容应完整显示，不得静默丢弃');
      assert.equal(pB.currentText, stateB.current, '长表达式内容应完整显示，不得静默丢弃');
      assert.ok(a.containedInDisplay, `长数字文本越出显示框：文本底边 ${a.box.bottom}，显示框底边 ${pA.display.bottom}`);
      assert.ok(b.containedInDisplay, `长表达式文本越出显示框：文本底边 ${b.box.bottom}，显示框底边 ${pB.display.bottom}`);
      assert.ok(a.noOverlapWithButtons, `长数字文本压到按钮区：文本底边 ${a.box.bottom}，按钮区顶边 ${pA.buttons.top}`);
      assert.ok(b.noOverlapWithButtons, `长表达式文本压到按钮区：文本底边 ${b.box.bottom}，按钮区顶边 ${pB.buttons.top}`);
      assert.ok(a.wrapped || a.fontShrank || a.scrollable,
        `长数字未采用换行/缩小字号/滚动等展示手段：lines=${a.box.lines}, fontSize=${pA.currentFontSize}(基线 ${baseFont}), overflow=${pA.displayOverflow}`);
      assert.ok(b.wrapped || b.fontShrank || b.scrollable,
        `长表达式未采用换行/缩小字号/滚动等展示手段：lines=${b.box.lines}, fontSize=${pB.currentFontSize}(基线 ${baseFont}), overflow=${pB.displayOverflow}`);
    },
  },
  {
    name: 'R11.1 长历史记录保持在显示框内并采用换行/缩小/滚动/截断之一展示',
    run: async (h) => {
      const baseProbe = await probeDisplay(h);
      h.note('baselineProbe', baseProbe);
      const baseHistFont = baseProbe.historyFontSize;

      const seq = [];
      for (let i = 0; i < 20; i++) {
        if (i > 0) seq.push('+');
        seq.push('1');
      }
      await h.clickMany(seq);
      await h.click('=');

      const s = await h.state();
      const p = await probeDisplay(h);
      h.note('state', s);
      h.note('probe', p);

      const histBox = p.historyBox;
      const containedInDisplay = histBox.bottom !== null && histBox.bottom <= p.display.bottom + 1;
      const noOverlapWithButtons = histBox.bottom !== null && histBox.bottom <= p.buttons.top + 1;
      const scrollable = /auto|scroll/.test(p.displayOverflow) && p.displayScrollHeight > p.displayClientHeight + 1;
      const wrapped = histBox.lines > 1;
      const fontShrank = p.historyFontSize < baseHistFont - 0.5;
      h.note('historyChecks', {
        historyLength: p.historyText.length,
        lines: histBox.lines,
        containedInDisplay,
        noOverlapWithButtons,
        wrapped,
        fontShrank,
        scrollable,
        historyFontSize: p.historyFontSize,
        baselineHistoryFontSize: baseHistFont,
      });

      assert.equal(p.historyText, s.history, '历史区应显示上一次按下 = 时的完整表达式，不得静默丢弃');
      assert.ok(p.historyText.length > 50, `长历史记录内容应确实存在，实际长度 ${p.historyText.length}`);
      assert.ok(containedInDisplay,
        `长历史文本越出显示框：文本底边 ${histBox.bottom}，显示框底边 ${p.display.bottom}`);
      assert.ok(noOverlapWithButtons,
        `长历史文本压到按钮区：文本底边 ${histBox.bottom}，按钮区顶边 ${p.buttons.top}`);
      assert.ok(wrapped || fontShrank || scrollable,
        `长历史未采用换行/缩小字号/滚动等展示手段：lines=${histBox.lines}, historyFontSize=${p.historyFontSize}(基线 ${baseHistFont}), overflow=${p.displayOverflow}`);
    },
  },
];
