const assert = require('node:assert/strict');

async function measure(h) {
  const display = await h.rect('.display');
  const buttons = await h.rect('.buttons');
  const current = await h.rect('#current');
  const history = await h.rect('#history');
  return { display, buttons, current, history };
}

async function pressEach(h, keys) {
  for (const k of keys) await h.pressKey(k);
}

// 只读 DOM 检查：显示区与内容盒的 overflow / 滚动信息
async function inspectDisplay(h) {
  return await h.page.evaluate(() => {
    const box = (el) => ({
      rect: (() => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, bottom: r.bottom, right: r.right, left: r.left }; })(),
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      overflowY: getComputedStyle(el).overflowY,
      overflowX: getComputedStyle(el).overflowX,
      maxHeight: getComputedStyle(el).maxHeight,
      fontSize: getComputedStyle(el).fontSize,
    });
    const d = document.querySelector('.display');
    const cur = document.getElementById('current');
    const hist = document.getElementById('history');
    return { display: box(d), current: box(cur), history: box(hist) };
  });
}

function layoutViolations(before, after, info) {
  const v = [];
  if (after.display.height > before.display.height + 1) {
    v.push(`显示区高度由 ${before.display.height} 增至 ${after.display.height}`);
  }
  if (Math.abs(after.buttons.y - before.buttons.y) > 1) {
    v.push(`按钮区 y 由 ${before.buttons.y} 移至 ${after.buttons.y}`);
  }
  if (info) {
    const dBottom = info.display.rect.bottom;
    for (const [name, el] of [['current', info.current], ['history', info.history]]) {
      if (el.rect.bottom > dBottom + 1) {
        v.push(`#${name} 渲染盒底边 ${el.rect.bottom} 超出显示区底边 ${dBottom}`);
      }
      if (el.scrollHeight > el.clientHeight + 1) {
        const scrollable = ['auto', 'scroll'].includes(el.overflowY) || ['auto', 'scroll'].includes(info.display.overflowY);
        if (!scrollable) {
          v.push(`#${name} 内容高度 ${el.scrollHeight} 超出盒高 ${el.clientHeight} 且不可滚动/不可查看`);
        }
      }
    }
  }
  return v;
}

module.exports = [
  // ---------- R10.1 键盘映射：数字与小数点 ----------
  {
    name: 'R10.1 键盘数字与小数点输入与点击等价',
    run: async (h) => {
      await h.typeKeys('123.45');
      const kb = (await h.state()).current;
      await h.pressKey('Escape');
      for (const t of ['1', '2', '3', '.', '4', '5']) await h.click(t);
      const clk = (await h.state()).current;
      h.note('keyboard', kb);
      h.note('click', clk);
      assert.equal(kb, '123.45');
      assert.equal(kb, clk);
    },
  },

  // ---------- R10.1 键盘映射：四则运算 ----------
  {
    name: 'R10.1 键盘四则运算符与点击等价',
    run: async (h) => {
      const cases = [
        { keys: ['7', '+', '2'], clicks: ['7', '+', '2'], expect: '9' },
        { keys: ['9', '-', '4'], clicks: ['9', '-', '4'], expect: '5' },
        { keys: ['6', '*', '7'], clicks: ['6', '×', '7'], expect: '42' },
        { keys: ['8', '/', '2'], clicks: ['8', '÷', '2'], expect: '4' },
      ];
      const observed = [];
      for (const c of cases) {
        await h.pressKey('Escape');
        await pressEach(h, c.keys);
        const midKb = (await h.state()).current;
        await h.pressKey('Enter');
        const kbResult = (await h.state()).current;
        await h.pressKey('Escape');
        for (const t of c.clicks) await h.click(t);
        await h.click('=');
        const clkResult = (await h.state()).current;
        observed.push({ keys: c.keys.join(' '), midKb, kbResult, clkResult, expect: c.expect });
      }
      h.note('observed', observed);
      for (const o of observed) {
        assert.equal(o.kbResult, o.expect, `键盘 ${o.keys} 求值错误`);
        assert.equal(o.kbResult, o.clkResult, `键盘与点击结果不一致: ${o.keys}`);
      }
    },
  },

  // ---------- R10.1 键盘映射：括号 ----------
  {
    name: 'R10.1 键盘括号输入与点击等价',
    run: async (h) => {
      await pressEach(h, ['(', '2', '+', '3', ')', '*', '2']);
      const kbExpr = (await h.state()).current;
      await h.pressKey('Enter');
      const kbResult = (await h.state()).current;
      await h.pressKey('Escape');
      for (const t of ['(', '2', '+', '3', ')', '×', '2']) await h.click(t);
      const clkExpr = (await h.state()).current;
      await h.click('=');
      const clkResult = (await h.state()).current;
      h.note('kbExpr', kbExpr);
      h.note('kbResult', kbResult);
      h.note('clkExpr', clkExpr);
      h.note('clkResult', clkResult);
      assert.equal(kbResult, '10');
      assert.equal(kbResult, clkResult);
    },
  },

  // ---------- R10.1 键盘映射：Enter 与 = ----------
  {
    name: 'R10.1 Enter 与 = 均触发求值',
    run: async (h) => {
      await h.click('9');
      await h.click('×');
      await h.click('9');
      await h.pressKey('Enter');
      const enterRes = await h.state();
      await h.pressKey('Escape');
      await h.click('9');
      await h.click('×');
      await h.click('9');
      await h.pressKey('=');
      const eqRes = await h.state();
      h.note('enterRes', enterRes);
      h.note('eqRes', eqRes);
      assert.equal(enterRes.current, '81', 'Enter 键应触发求值');
      assert.equal(eqRes.current, '81', '= 键应触发求值');
      assert.deepEqual(enterRes, eqRes, 'Enter 与 = 的行为应一致');
    },
  },

  // ---------- R10.1 键盘映射：^ 幂 ----------
  {
    name: 'R10.1 键盘 ^ 输入幂运算',
    run: async (h) => {
      await h.pressKey('2');
      const afterTwo = (await h.state()).current;
      await h.pressKey('^');
      const afterCaret = (await h.state()).current;
      await h.pressKey('3');
      const afterThree = (await h.state()).current;
      await h.pressKey('Enter');
      const result = (await h.state()).current;
      await h.pressKey('Escape');
      await h.click('2');
      await h.click('x^y');
      const afterCaretClick = (await h.state()).current;
      await h.click('3');
      await h.click('=');
      const clickResult = (await h.state()).current;
      h.note('afterTwo', afterTwo);
      h.note('afterCaret', afterCaret);
      h.note('afterThree', afterThree);
      h.note('kbResult', result);
      h.note('afterCaretClick', afterCaretClick);
      h.note('clickResult', clickResult);
      assert.equal(afterCaret, afterCaretClick, `按下 ^ 后应与点击 x^y 一致(期望 ${afterCaretClick})`);
      assert.equal(result, '8', `2^3 通过键盘应为 8，实际 ${result}`);
      assert.equal(result, clickResult);
    },
  },

  // ---------- R10.1 键盘映射：s / c / t ----------
  {
    name: 'R10.1 键盘 s/c/t 输入 sin/cos/tan',
    run: async (h) => {
      const cases = [
        { key: 's', arg: ['3', '0'], expect: '0.5', label: 'sin(30)' },
        { key: 'c', arg: ['6', '0'], expect: '0.5', label: 'cos(60)' },
        { key: 't', arg: ['4', '5'], expect: '1', label: 'tan(45)' },
      ];
      const observed = [];
      for (const c of cases) {
        await h.pressKey('Escape');
        await h.pressKey(c.key);
        const afterKey = (await h.state()).current;
        for (const d of c.arg) await h.click(d);
        await h.click(')');
        const expr = (await h.state()).current;
        await h.pressKey('Enter');
        const result = (await h.state()).current;
        observed.push({ label: c.label, key: c.key, afterKey, expr, result, expect: c.expect });
        await h.wait(50);
      }
      h.note('observed', observed);
      for (const o of observed) {
        assert.equal(o.afterKey, o.label.slice(0, o.label.indexOf('(')) + '(', `按 ${o.key} 应插入函数名与左括号`);
        assert.equal(o.result, o.expect, `键盘 ${o.key} -> ${o.label} 应为 ${o.expect}，实际 ${o.result}`);
      }
    },
  },

  // ---------- R10.1 键盘映射：l / n / r ----------
  {
    name: 'R10.1 键盘 l/n/r 输入 log/ln/√',
    run: async (h) => {
      const cases = [
        { key: 'l', arg: ['1', '0', '0'], expect: '2', label: 'log(100)' },
        { key: 'n', arg: ['2'], expect: '0.6931471806', label: 'ln(2)' },
        { key: 'r', arg: ['9'], expect: '3', label: 'sqrt(9)' },
      ];
      const observed = [];
      for (const c of cases) {
        await h.pressKey('Escape');
        await h.pressKey(c.key);
        const afterKey = (await h.state()).current;
        for (const d of c.arg) await h.click(d);
        await h.click(')');
        const expr = (await h.state()).current;
        await h.pressKey('Enter');
        const result = (await h.state()).current;
        observed.push({ label: c.label, key: c.key, afterKey, expr, result, expect: c.expect });
        await h.wait(50);
      }
      h.note('observed', observed);
      for (const o of observed) {
        assert.equal(o.afterKey, o.label.slice(0, o.label.indexOf('(')) + '(', `按 ${o.key} 应插入函数名与左括号`);
        assert.equal(o.result, o.expect, `键盘 ${o.key} -> ${o.label} 应为 ${o.expect}，实际 ${o.result}`);
      }
    },
  },

  // ---------- R10.1 键盘映射：f / a ----------
  {
    name: 'R10.1 键盘 f/a 输入 n!/|x|',
    run: async (h) => {
      await h.pressKey('Escape');
      await h.click('5');
      await h.pressKey('f');
      const afterF = (await h.state()).current;
      await h.click(')');
      const exprF = (await h.state()).current;
      await h.pressKey('Enter');
      const resF = (await h.state()).current;
      await h.pressKey('Escape');
      await h.pressKey('a');
      const afterA = (await h.state()).current;
      await h.click('4');
      await h.click(')');
      const exprA = (await h.state()).current;
      await h.pressKey('Enter');
      const resA = (await h.state()).current;
      h.note('afterF', afterF);
      h.note('exprF', exprF);
      h.note('resF', resF);
      h.note('afterA', afterA);
      h.note('exprA', exprA);
      h.note('resA', resA);
      assert.equal(afterF, '5factorial(', '按 f 应插入 factorial(');
      assert.equal(resF, '120', `键盘 5! 应为 120，实际 ${resF}`);
      assert.equal(afterA, 'abs(', '按 a 应插入 abs(');
      assert.equal(resA, '4', `键盘 abs(4) 应为 4，实际 ${resA}`);
    },
  },

  // ---------- R10.1 键盘映射：p / E ----------
  {
    name: 'R10.1 键盘 p/E 输入常数 π/e',
    run: async (h) => {
      await h.pressKey('Escape');
      await h.pressKey('p');
      const afterP = (await h.state()).current;
      await h.pressKey('Escape');
      await h.pressKey('E');
      const afterE = (await h.state()).current;
      await h.pressKey('Escape');
      await h.pressKey('E');
      await h.pressKey('Enter');
      const eResult = (await h.state()).current;
      await h.pressKey('Escape');
      await h.pressKey('p');
      await h.pressKey('Enter');
      const piResult = (await h.state()).current;
      h.note('afterP', afterP);
      h.note('afterE', afterE);
      h.note('eResult', eResult);
      h.note('piResult', piResult);
      assert.equal(afterP, 'π', `按 p 应显示 π，实际 ${afterP}`);
      assert.equal(afterE, 'e', `按 E 应显示 e，实际 ${afterE}`);
      assert.equal(eResult, '2.7182818285');
      assert.equal(piResult, '3.1415926536');
    },
  },

  // ---------- R10.1 键盘映射：函数键与函数按钮点击等价 ----------
  {
    name: 'R10.1 键盘函数键与对应函数按钮点击行为一致',
    run: async (h) => {
      const pairs = [
        { key: 's', btn: 'sin' },
        { key: 'c', btn: 'cos' },
        { key: 't', btn: 'tan' },
        { key: 'l', btn: 'log' },
        { key: 'n', btn: 'ln' },
        { key: 'r', btn: '√' },
        { key: 'f', btn: 'n!' },
        { key: 'a', btn: '|x|' },
      ];
      const observed = [];
      for (const p of pairs) {
        await h.pressKey('Escape');
        await h.click(p.btn);
        const clickText = (await h.state()).current;
        await h.pressKey('Escape');
        await h.pressKey(p.key);
        const keyText = (await h.state()).current;
        observed.push({ key: p.key, btn: p.btn, clickText, keyText });
      }
      h.note('observed', observed);
      for (const o of observed) {
        assert.equal(o.keyText, o.clickText, `键盘 ${o.key} 应等价于点击 ${o.btn} 按钮(期望 ${o.clickText}，实际 ${o.keyText})`);
      }
    },
  },

  // ---------- R10.1 键盘映射：Backspace 与 ⌫ ----------
  {
    name: 'R10.1 Backspace 退格与 ⌫ 按钮一致',
    run: async (h) => {
      for (const t of ['1', '2', '3', '4']) await h.click(t);
      await h.pressKey('Backspace');
      const afterKb = (await h.state()).current;
      await h.click('⌫');
      const afterBtn = (await h.state()).current;
      await h.pressKey('Backspace');
      const afterKb2 = (await h.state()).current;
      h.note('afterKb', afterKb);
      h.note('afterBtn', afterBtn);
      h.note('afterKb2', afterKb2);
      assert.equal(afterKb, '123');
      assert.equal(afterBtn, '12');
      assert.equal(afterKb2, '1');
    },
  },

  // ---------- R10.1 键盘映射：Escape 与 AC ----------
  {
    name: 'R10.1 Escape 清空与 AC 按钮一致',
    run: async (h) => {
      await h.click('5');
      await h.click('+');
      await h.click('3');
      await h.click('=');
      const beforeEsc = await h.state();
      await h.pressKey('Escape');
      const afterEsc = await h.state();
      await h.click('5');
      await h.click('+');
      await h.click('3');
      await h.click('=');
      await h.click('AC');
      const afterAc = await h.state();
      h.note('beforeEsc', beforeEsc);
      h.note('afterEsc', afterEsc);
      h.note('afterAc', afterAc);
      assert.equal(afterEsc.current, '0');
      assert.equal(afterEsc.history, '');
      assert.deepEqual(afterEsc, afterAc);
    },
  },

  // ---------- R10.1 键盘映射：Delete 与 CE ----------
  {
    name: 'R10.1 Delete 清除当前输入与 CE 按钮一致',
    run: async (h) => {
      await h.click('5');
      await h.click('+');
      await h.click('3');
      await h.pressKey('Delete');
      const afterDel = await h.state();
      await h.pressKey('Escape');
      await h.click('5');
      await h.click('+');
      await h.click('3');
      await h.click('CE');
      const afterCe = await h.state();
      h.note('afterDel', afterDel);
      h.note('afterCe', afterCe);
      assert.equal(afterDel.current, '0', 'Delete 后当前输入应清为 0');
      assert.deepEqual(afterDel, afterCe);
    },
  },

  // ---------- R10.1 模式切换键盘入口 ----------
  {
    name: 'R10.1 模式切换存在键盘入口',
    run: async (h) => {
      await h.click('切换到弧度模式');
      const afterClick = await h.state();
      await h.click('切换到角度模式');
      const backToDeg = await h.state();
      const candidates = ['m', 'M', 'd', 'D', 'r', 'R', 'Tab', 'Space', 'F2', 'F9'];
      const observed = [];
      for (const k of candidates) {
        await h.pressKey('Escape');
        await h.pressKey(k);
        const after = await h.state();
        const btnText = await h.page.evaluate(() => document.querySelector('.btn-mode').textContent.trim());
        observed.push({ key: k, afterMode: after.mode, afterCurrent: after.current, btnText });
      }
      h.note('afterClick', afterClick);
      h.note('backToDeg', backToDeg);
      h.note('observed', observed);
      const toggled = observed.filter((o) => o.afterMode !== '角度模式');
      h.note('toggledKeys', toggled.map((o) => o.key));
      assert.equal(afterClick.mode, '弧度模式', '点击模式按钮应切换到弧度模式');
      assert.ok(toggled.length > 0, '未发现任何能切换角度/弧度模式的键盘按键');
    },
  },

  // ---------- R10.1 键盘映射可获知（逐项校查） ----------
  {
    name: 'R10.1 界面提示/帮助逐项列出需求中的按键映射',
    run: async (h) => {
      // 先尝试点击可能的帮助入口
      const triggers = await h.page.evaluate(() => {
        const cands = Array.from(document.querySelectorAll('button, summary, a, [role=button]'))
          .filter((el) => /帮助|键盘|快捷键|help|keyboard|\?/i.test(el.textContent || ''));
        return cands.map((el) => el.textContent.trim());
      });
      h.note('helpTriggers', triggers);
      const readDocs = async () => await h.page.evaluate(() => {
        const containers = Array.from(document.querySelectorAll(
          'details, [class*=help], [class*=hint], [class*=keyboard], [class*=shortcut], [id*=help], [id*=hint], [id*=keyboard], [id*=shortcut]'
        ));
        const containerText = containers.map((el) => el.innerText || el.textContent || '').join('\n');
        const attrText = Array.from(document.querySelectorAll('[title],[aria-label],[placeholder]'))
          .map((el) => ['title', 'aria-label', 'placeholder'].map((a) => el.getAttribute(a) || '').join(' '))
          .join('\n');
        return {
          containerCount: containers.length,
          helpText: [containerText, attrText].join('\n'),
          bodyText: document.body.innerText || '',
        };
      });
      const docs = await readDocs();
      h.note('helpContainerCount', docs.containerCount);
      h.note('helpText', docs.helpText.slice(0, 1500));
      h.note('bodyTextPreview', docs.bodyText.slice(0, 800));

      const requirements = [
        { name: '^ -> 幂', re: /\^[^\n]{0,30}(幂|power|x\^y)/i },
        { name: 's -> sin', re: /(^|[^a-z])s([^a-z]|$)[^\n]{0,30}sin/i },
        { name: 'c -> cos', re: /(^|[^a-z])c([^a-z]|$)[^\n]{0,30}cos/i },
        { name: 't -> tan', re: /(^|[^a-z])t([^a-z]|$)[^\n]{0,30}tan/i },
        { name: 'l -> log', re: /(^|[^a-z])l([^a-z]|$)[^\n]{0,30}log/i },
        { name: 'n -> ln', re: /(^|[^a-z])n([^a-z]|$)[^\n]{0,30}ln/i },
        { name: 'r -> √', re: /(^|[^a-z])r([^a-z]|$)[^\n]{0,30}(√|sqrt|根号)/i },
        { name: 'f -> n!', re: /(^|[^a-z])f([^a-z]|$)[^\n]{0,30}(n!|阶乘|factorial)/i },
        { name: 'a -> |x|', re: /(^|[^a-z])a([^a-z]|$)[^\n]{0,30}(\|x\||绝对)/i },
        { name: 'p -> π', re: /(^|[^a-z])p([^a-z]|$)[^\n]{0,30}(π|pi)/i },
        { name: 'E -> e', re: /E[^\n]{0,30}(常数 e|e\b|欧拉)/ },
        { name: 'Enter/= -> 求值', re: /Enter[^\n]{0,40}(求值|计算|=)/i },
        { name: 'Backspace -> 退格', re: /Backspace[^\n]{0,40}(退格|删除)/i },
        { name: 'Escape -> 清空', re: /Escape[^\n]{0,40}(清空|清除)/i },
        { name: 'Delete -> 清除当前输入', re: /Delete[^\n]{0,40}(清除|清除当前)/i },
        { name: '模式切换快捷键', re: /(模式)[^\n]{0,40}(快捷|键)/ },
      ];
      const missing = requirements.filter((r) => !r.re.test(docs.helpText)).map((r) => r.name);
      h.note('missingMappings', missing);
      assert.deepEqual(missing, [], `界面提示/帮助缺少以下按键映射说明: ${missing.join(', ')}`);
    },
  },

  // ---------- R11.1 长数字 ----------
  {
    name: 'R11.1 长数字输入不扩张显示区且不推动按钮区',
    run: async (h) => {
      const before = await measure(h);
      const digits = '123456789012345678901234567890123456789012345678901234567890';
      await h.typeKeys(digits);
      await h.wait(120);
      const st = await h.state();
      const after = await measure(h);
      const info = await inspectDisplay(h);
      h.note('before', before);
      h.note('after', after);
      h.note('currentLength', st.current.length);
      h.note('currentText', st.current);
      h.note('inspect', info);
      const violations = layoutViolations(before, after, info);
      if (st.current.length < 30) violations.push(`长数字未成功输入: ${st.current}`);
      assert.deepEqual(violations, [], violations.join('; '));
    },
  },

  // ---------- R11.1 长表达式 ----------
  {
    name: 'R11.1 长表达式输入不扩张显示区且不推动按钮区',
    run: async (h) => {
      const before = await measure(h);
      await h.typeKeys('1234567890');
      for (let i = 0; i < 8; i++) {
        await h.click('+');
        await h.typeKeys('1234567890');
      }
      await h.wait(120);
      const st = await h.state();
      const after = await measure(h);
      const info = await inspectDisplay(h);
      h.note('before', before);
      h.note('after', after);
      h.note('expr', st.current);
      h.note('exprLength', st.current.length);
      h.note('inspect', info);
      const violations = layoutViolations(before, after, info);
      if (st.current.length < 40) violations.push(`长表达式未成功输入: ${st.current}`);
      assert.deepEqual(violations, [], violations.join('; '));
    },
  },

  // ---------- R11.1 长历史 ----------
  {
    name: 'R11.1 长历史不扩张显示区且不推动按钮区',
    run: async (h) => {
      const before = await measure(h);
      await h.typeKeys('1000000000');
      for (let i = 0; i < 8; i++) {
        await h.click('+');
        await h.typeKeys('1000000000');
      }
      await h.click('=');
      await h.wait(120);
      const st = await h.state();
      const after = await measure(h);
      const info = await inspectDisplay(h);
      h.note('before', before);
      h.note('after', after);
      h.note('history', st.history);
      h.note('historyLength', st.history.length);
      h.note('current', st.current);
      h.note('inspect', info);
      const violations = layoutViolations(before, after, info);
      if (st.history.length < 40) violations.push(`长历史未生成: ${st.history}`);
      if (st.current !== '9000000000') violations.push(`长表达式结果应为 9000000000，实际 ${st.current}`);
      assert.deepEqual(violations, [], violations.join('; '));
    },
  },

  // ---------- R11.1 长历史 + 长表达式组合 ----------
  {
    name: 'R11.1 长历史与长表达式同时存在时显示区仍受约束',
    run: async (h) => {
      const before = await measure(h);
      await h.typeKeys('1000000000');
      for (let i = 0; i < 8; i++) {
        await h.click('+');
        await h.typeKeys('1000000000');
      }
      await h.click('=');
      // 在已有长历史的情况下继续输入长表达式
      await h.typeKeys('1234567890');
      for (let i = 0; i < 8; i++) {
        await h.click('+');
        await h.typeKeys('1234567890');
      }
      await h.wait(120);
      const st = await h.state();
      const after = await measure(h);
      const info = await inspectDisplay(h);
      h.note('before', before);
      h.note('after', after);
      h.note('historyLength', st.history.length);
      h.note('currentLength', st.current.length);
      h.note('current', st.current);
      h.note('inspect', info);
      const violations = layoutViolations(before, after, info);
      if (st.history.length < 40) violations.push(`长历史未保持: ${st.history}`);
      if (st.current.length < 40) violations.push(`长表达式未成功输入: ${st.current}`);
      assert.deepEqual(violations, [], violations.join('; '));
    },
  },
];
