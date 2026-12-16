const assert = require('node:assert/strict');

async function measure(h) {
  const display = await h.rect('.display');
  const buttons = await h.rect('.buttons');
  return { display, buttons };
}

module.exports = [
  // ===================== R10.1 键盘操作 =====================
  {
    name: 'R10.1 键盘数字与四则运算等价于按钮点击',
    run: async (h) => {
      await h.clickMany(['AC']);
      await h.clickMany(['1', '2', '+', '3', '=']);
      const byClick = await h.state();
      await h.clickMany(['AC']);
      await h.typeKeys('12+3');
      await h.pressKey('Enter');
      const byKey = await h.state();
      h.note('byClick', byClick);
      h.note('byKey', byKey);
      assert.equal(byKey.current, byClick.current, '键盘 12+3 Enter 的结果应与点击一致');
      assert.equal(byKey.current, '15');
    },
  },
  {
    name: 'R10.1 键盘小数点与括号、= 键求值',
    run: async (h) => {
      await h.typeKeys('(1.5+2)');
      const before = await h.state();
      await h.pressKey('=');
      const after = await h.state();
      h.note('before', before);
      h.note('after', after);
      assert.equal(before.current, '(1.5 + 2)');
      assert.equal(after.current, '3.5');
    },
  },
  {
    name: 'R10.1 键盘 Backspace 退格等价于 ⌫ 按钮',
    run: async (h) => {
      await h.typeKeys('123');
      await h.pressKey('Backspace');
      const byKey = await h.state();
      await h.clickMany(['AC', '1', '2', '3', '⌫']);
      const byClick = await h.state();
      h.note('byKey', byKey);
      h.note('byClick', byClick);
      assert.equal(byKey.current, '12');
      assert.equal(byKey.current, byClick.current);
    },
  },
  {
    name: 'R10.1 键盘 Escape 清空等价于 AC 按钮',
    run: async (h) => {
      await h.typeKeys('12+');
      await h.pressKey('Escape');
      const s = await h.state();
      h.note('afterEscape', s);
      assert.equal(s.current, '0');
      assert.equal(s.history, '');
    },
  },
  {
    name: 'R10.1 键盘 Delete 清除当前输入等价于 CE 按钮',
    run: async (h) => {
      await h.clickMany(['AC', '1', '+', '5']);
      await h.pressKey('Delete');
      const byKey = await h.state();
      await h.clickMany(['AC', '1', '+', '5', 'CE']);
      const byClick = await h.state();
      h.note('byKey', byKey);
      h.note('byClick', byClick);
      assert.equal(byKey.current, byClick.current, 'Delete 键应与 CE 按钮行为一致');
    },
  },
  {
    name: 'R10.1 键盘 ^ 输入幂',
    run: async (h) => {
      await h.typeKeys('2');
      await h.pressKey('^');
      const mid = await h.state();
      await h.typeKeys('3');
      const typed = await h.state();
      await h.pressKey('Enter');
      const result = await h.state();
      h.note('afterCaret', mid);
      h.note('typed', typed);
      h.note('result', result);
      assert.ok(/\^/.test(typed.current), `按 ^ 后 current 应包含幂符号，实际为 ${JSON.stringify(typed.current)}`);
      assert.equal(result.current, '8');
    },
  },
  {
    name: 'R10.1 键盘 s/c/t 输入 sin/cos/tan',
    run: async (h) => {
      const observed = {};
      for (const key of ['s', 'c', 't']) {
        await h.pressKey('Escape');
        await h.pressKey(key);
        observed[key] = (await h.state()).current;
      }
      h.note('observed', observed);
      assert.equal(observed.s, 'sin(', `按 s 应输入 sin(，实际 ${JSON.stringify(observed.s)}`);
      assert.equal(observed.c, 'cos(', `按 c 应输入 cos(，实际 ${JSON.stringify(observed.c)}`);
      assert.equal(observed.t, 'tan(', `按 t 应输入 tan(，实际 ${JSON.stringify(observed.t)}`);
    },
  },
  {
    name: 'R10.1 键盘 l/n/r/f/a 输入 log/ln/√/n!/|x|',
    run: async (h) => {
      const observed = {};
      for (const key of ['l', 'n', 'r', 'f', 'a']) {
        await h.pressKey('Escape');
        await h.pressKey(key);
        observed[key] = (await h.state()).current;
      }
      h.note('observed', observed);
      assert.equal(observed.l, 'log(', `按 l 应输入 log(，实际 ${JSON.stringify(observed.l)}`);
      assert.equal(observed.n, 'ln(', `按 n 应输入 ln(，实际 ${JSON.stringify(observed.n)}`);
      assert.equal(observed.r, 'sqrt(', `按 r 应输入 √(，实际 ${JSON.stringify(observed.r)}`);
      assert.equal(observed.f, 'factorial(', `按 f 应输入 n!，实际 ${JSON.stringify(observed.f)}`);
      assert.equal(observed.a, 'abs(', `按 a 应输入 |x|，实际 ${JSON.stringify(observed.a)}`);
    },
  },
  {
    name: 'R10.1 键盘 p/E 输入常数 π 与 e',
    run: async (h) => {
      await h.pressKey('p');
      const pi = (await h.state()).current;
      await h.pressKey('Escape');
      await h.pressKey('E');
      const ee = (await h.state()).current;
      h.note('afterP', pi);
      h.note('afterE', ee);
      assert.equal(pi, 'π', `按 p 应输入 π，实际 ${JSON.stringify(pi)}`);
      assert.equal(ee, 'e', `按 E 应输入 e，实际 ${JSON.stringify(ee)}`);
    },
  },
  {
    name: 'R10.1 键盘 sin 键可完成一次三角函数求值',
    run: async (h) => {
      await h.pressKey('s');
      await h.typeKeys('30');
      const typed = await h.state();
      await h.pressKey(')');
      await h.pressKey('Enter');
      const result = await h.state();
      h.note('typed', typed);
      h.note('result', result);
      assert.equal(typed.current, 'sin(30', '按 s 后应能输入 sin(30');
      assert.equal(result.current, '0.5');
    },
  },
  {
    name: 'R10.1 模式切换应有键盘入口',
    run: async (h) => {
      const candidates = ['m', 'M', 'd', 'D', 'r', 'R', 'a', 'A', 'g', 'G'];
      const toggled = [];
      for (const k of candidates) {
        const before = (await h.state()).mode;
        await h.pressKey(k);
        const after = (await h.state()).mode;
        if (after !== before) toggled.push(k);
      }
      h.note('modeKeysThatWork', toggled);
      h.note('modeIndicator', (await h.state()).mode);
      assert.ok(toggled.length > 0, '未找到任何可切换角度/弧度模式的键盘按键');
    },
  },
  {
    name: 'R10.1 键盘映射应可通过界面提示或帮助获知',
    run: async (h) => {
      const text = await h.page.evaluate(() => document.body.innerText);
      h.note('pageText', text);
      const hasHint = /键盘|快捷键|keyboard|hotkey|帮助/i.test(text || '');
      h.note('hasKeyboardHint', hasHint);
      assert.ok(hasHint, '页面没有任何关于键盘映射的提示/帮助文本');
    },
  },

  // ===================== R11.1 显示区布局 =====================
  {
    name: 'R11.1 长数字输入时显示区高度与按钮区位置保持稳定',
    run: async (h) => {
      const base = await measure(h);
      h.note('baseline', base);
      await h.typeKeys('1234567890'.repeat(6));
      const s = await h.state();
      h.note('inputLength', s.current.length);
      const after = await measure(h);
      h.note('after', after);
      const growth = after.display.height - base.display.height;
      const shift = after.buttons.y - base.buttons.y;
      h.note('displayHeightGrowth', growth);
      h.note('buttonsYShift', shift);
      assert.ok(growth <= 1, `显示区高度由 ${base.display.height} 扩张到 ${after.display.height}（+${growth}px）`);
      assert.ok(Math.abs(shift) <= 1, `按钮区 y 由 ${base.buttons.y} 变为 ${after.buttons.y}（${shift}px）`);
    },
  },
  {
    name: 'R11.1 长表达式输入时显示区高度与按钮区位置保持稳定',
    run: async (h) => {
      const base = await measure(h);
      h.note('baseline', base);
      const expr = Array(24).fill('1').join('+');
      await h.typeKeys(expr);
      const s = await h.state();
      h.note('currentLength', s.current.length);
      h.note('current', s.current);
      const after = await measure(h);
      h.note('after', after);
      const growth = after.display.height - base.display.height;
      const shift = after.buttons.y - base.buttons.y;
      h.note('displayHeightGrowth', growth);
      h.note('buttonsYShift', shift);
      assert.ok(growth <= 1, `显示区高度由 ${base.display.height} 扩张到 ${after.display.height}（+${growth}px）`);
      assert.ok(Math.abs(shift) <= 1, `按钮区 y 由 ${base.buttons.y} 变为 ${after.buttons.y}（${shift}px）`);
    },
  },
  {
    name: 'R11.1 长历史记录时显示区高度与按钮区位置保持稳定',
    run: async (h) => {
      const base = await measure(h);
      h.note('baseline', base);
      const expr = Array(40).fill('1').join('+');
      await h.typeKeys(expr);
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('historyLength', s.history.length);
      h.note('history', s.history);
      h.note('current', s.current);
      const after = await measure(h);
      h.note('after', after);
      const growth = after.display.height - base.display.height;
      const shift = after.buttons.y - base.buttons.y;
      h.note('displayHeightGrowth', growth);
      h.note('buttonsYShift', shift);
      assert.ok(growth <= 1, `显示区高度由 ${base.display.height} 扩张到 ${after.display.height}（+${growth}px）`);
      assert.ok(Math.abs(shift) <= 1, `按钮区 y 由 ${base.buttons.y} 变为 ${after.buttons.y}（${shift}px）`);
    },
  },
  {
    name: 'R11.1 长结果（科学计数法）显示区高度保持稳定',
    run: async (h) => {
      const base = await measure(h);
      h.note('baseline', base);
      await h.typeKeys('99999999999999');
      await h.pressKey('*');
      await h.typeKeys('99999999999999');
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('state', s);
      const after = await measure(h);
      h.note('after', after);
      const growth = after.display.height - base.display.height;
      h.note('displayHeightGrowth', growth);
      assert.ok(growth <= 1, `显示区高度由 ${base.display.height} 扩张到 ${after.display.height}（+${growth}px）`);
    },
  },
];
