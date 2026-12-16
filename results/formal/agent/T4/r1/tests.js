const assert = require('node:assert/strict');

// 对比「按键盘键」与「点击对应按钮」产生的状态是否一致（R10.1：按键行为应与点击对应按钮一致）
async function compareKeyVsButton(h, keys, buttons, label) {
  await h.pressKey('Escape'); // clearAll -> 回到初始状态
  const base = await h.state();
  assert.equal(base.current, '0', 'Escape 后应回到初始状态 0');
  for (const k of keys) await h.pressKey(k);
  const kb = await h.state();
  await h.pressKey('Escape');
  await h.clickMany(buttons);
  const btn = await h.state();
  h.note(label + '.keyboard', kb.current);
  h.note(label + '.button', btn.current);
  return { kb: kb.current, btn: btn.current };
}

async function assertDisplayStable(h, before, bBefore, label) {
  const d = await h.rect('.display');
  const b = await h.rect('.buttons');
  h.note(label + '.displayBefore', before);
  h.note(label + '.displayAfter', d);
  h.note(label + '.buttonsBefore', bBefore);
  h.note(label + '.buttonsAfter', b);
  assert.ok(Math.abs(d.height - before.height) <= 1, `显示区高度应从 ${before.height} 保持稳定，实际变为 ${d.height}`);
  assert.ok(Math.abs(b.y - bBefore.y) <= 1, `按钮区纵坐标应从 ${bBefore.y} 保持不变，实际变为 ${b.y}`);
}

module.exports = [
  // ===================== R10.1 基础键盘映射（应已支持） =====================
  {
    name: 'R10.1 键盘数字/小数点/四则运算可完成计算',
    run: async (h) => {
      await h.typeKeys('12.5');
      await h.pressKey('+');
      await h.typeKeys('2');
      const mid = await h.state();
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('mid', mid);
      h.note('final', s);
      assert.equal(s.current, '14.5');
      assert.equal(s.history, '12.5 + 2');
    },
  },
  {
    name: 'R10.1 键盘 * 与 / 分别与 × ÷ 按钮行为一致',
    run: async (h) => {
      const mul = await compareKeyVsButton(h, ['6', '*', '7'], ['6', '×', '7'], 'mul');
      assert.equal(mul.kb, mul.btn, '* 键应与 × 按钮一致');
      const div = await compareKeyVsButton(h, ['8', '/', '2'], ['8', '÷', '2'], 'div');
      assert.equal(div.kb, div.btn, '/ 键应与 ÷ 按钮一致');
      await h.pressKey('Escape');
      await h.typeKeys('6');
      await h.pressKey('*');
      await h.typeKeys('7');
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('mulResult', s);
      assert.equal(s.current, '42');
    },
  },
  {
    name: 'R10.1 键盘 = 与 Enter 均可求值',
    run: async (h) => {
      await h.typeKeys('2');
      await h.pressKey('*');
      await h.typeKeys('3');
      await h.pressKey('=');
      const s1 = await h.state();
      await h.pressKey('Escape');
      await h.typeKeys('4');
      await h.pressKey('+');
      await h.typeKeys('5');
      await h.pressKey('Enter');
      const s2 = await h.state();
      h.note('eq', s1);
      h.note('enter', s2);
      assert.equal(s1.current, '6');
      assert.equal(s2.current, '9');
    },
  },
  {
    name: 'R10.1 键盘括号输入与点击括号一致',
    run: async (h) => {
      const r = await compareKeyVsButton(h, ['(', '2', ')'], ['(', '2', ')'], 'paren');
      assert.equal(r.kb, r.btn);
      assert.equal(r.kb, '(2)');
    },
  },
  {
    name: 'R10.1 键盘 Backspace 与 ⌫ 按钮、Delete 与 CE、Escape 与 AC 行为一致',
    run: async (h) => {
      // Backspace vs ⌫
      await h.pressKey('Escape');
      await h.clickMany(['1', '2', '+', '3', '4']);
      await h.pressKey('Backspace');
      const kbDel = await h.state();
      await h.pressKey('Escape');
      await h.clickMany(['1', '2', '+', '3', '4', '⌫']);
      const btnDel = await h.state();
      h.note('backspace.keyboard', kbDel.current);
      h.note('backspace.button', btnDel.current);
      assert.equal(kbDel.current, btnDel.current, 'Backspace 应与 ⌫ 一致');

      // Delete vs CE
      await h.pressKey('Escape');
      await h.clickMany(['9', '9']);
      await h.pressKey('Delete');
      const kbCe = await h.state();
      await h.pressKey('Escape');
      await h.clickMany(['9', '9', 'CE']);
      const btnCe = await h.state();
      h.note('delete.keyboard', kbCe.current);
      h.note('ce.button', btnCe.current);
      assert.equal(kbCe.current, btnCe.current, 'Delete 应与 CE 一致');

      // Escape vs AC
      await h.clickMany(['7', '+', '8', '=']);
      await h.pressKey('Escape');
      const esc = await h.state();
      await h.clickMany(['9', '+', '1', '=']);
      await h.click('AC');
      const ac = await h.state();
      h.note('escape', esc);
      h.note('ac', ac);
      assert.deepEqual(esc, ac, 'Escape 应与 AC 一致');
      assert.equal(esc.current, '0');
      assert.equal(esc.history, '');
    },
  },

  // ===================== R10.1 需求指定但可能缺失的映射 =====================
  {
    name: 'R10.1 键盘 ^ 输入幂运算（2^3 应得 8）',
    run: async (h) => {
      await h.pressKey('Escape');
      await h.pressKey('2');
      await h.pressKey('^');
      const mid = await h.state();
      await h.pressKey('3');
      const mid2 = await h.state();
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('afterCaret', mid);
      h.note('afterOperand', mid2);
      h.note('afterEnter', s);
      assert.equal(s.current, '8', '键盘 ^ 应输入幂运算并按 x^y 求值');
    },
  },
  {
    name: 'R10.1 键盘 ^ 与点击 x^y 结果一致',
    run: async (h) => {
      await h.pressKey('Escape');
      await h.pressKey('2');
      await h.pressKey('^');
      await h.pressKey('4');
      await h.pressKey('Enter');
      const kb = await h.state();
      await h.pressKey('Escape');
      await h.clickMany(['2', 'x^y', '4', '=']);
      const btn = await h.state();
      h.note('keyboard', kb);
      h.note('button', btn);
      assert.equal(kb.current, btn.current, '键盘 ^ 应与 x^y 按钮行为一致');
    },
  },
  {
    name: 'R10.1 键盘 s 输入 sin 并与 sin 按钮一致',
    run: async (h) => {
      const r = await compareKeyVsButton(h, ['s'], ['sin'], 'sin');
      assert.ok(r.kb !== '0', 's 键不应被忽略');
      assert.equal(r.kb, r.btn, 's 键应产生与 sin 按钮相同的输入');
      assert.ok(r.kb.includes('sin'), 's 键应输入 sin');
    },
  },
  {
    name: 'R10.1 键盘 s 能完成 sin(30) 求值',
    run: async (h) => {
      await h.pressKey('Escape');
      await h.pressKey('s');
      await h.typeKeys('30');
      await h.pressKey(')');
      const mid = await h.state();
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('expr', mid);
      h.note('result', s);
      assert.equal(s.current, '0.5');
    },
  },
  {
    name: 'R10.1 键盘 c 输入 cos 并与 cos 按钮一致',
    run: async (h) => {
      const r = await compareKeyVsButton(h, ['c'], ['cos'], 'cos');
      assert.equal(r.kb, r.btn, 'c 键应产生与 cos 按钮相同的输入');
      assert.ok(r.kb.includes('cos'), 'c 键应输入 cos');
    },
  },
  {
    name: 'R10.1 键盘 t 输入 tan 并与 tan 按钮一致',
    run: async (h) => {
      const r = await compareKeyVsButton(h, ['t'], ['tan'], 'tan');
      assert.equal(r.kb, r.btn, 't 键应产生与 tan 按钮相同的输入');
      assert.ok(r.kb.includes('tan'), 't 键应输入 tan');
    },
  },
  {
    name: 'R10.1 键盘 l 输入 log 并与 log 按钮一致',
    run: async (h) => {
      const r = await compareKeyVsButton(h, ['l'], ['log'], 'log');
      assert.equal(r.kb, r.btn, 'l 键应产生与 log 按钮相同的输入');
      assert.ok(r.kb.includes('log'), 'l 键应输入 log');
    },
  },
  {
    name: 'R10.1 键盘 n 输入 ln 并与 ln 按钮一致',
    run: async (h) => {
      const r = await compareKeyVsButton(h, ['n'], ['ln'], 'ln');
      assert.equal(r.kb, r.btn, 'n 键应产生与 ln 按钮相同的输入');
      assert.ok(r.kb.includes('ln'), 'n 键应输入 ln');
    },
  },
  {
    name: 'R10.1 键盘 r 输入 √ 并与 √ 按钮一致',
    run: async (h) => {
      const r = await compareKeyVsButton(h, ['r'], ['√'], 'sqrt');
      assert.equal(r.kb, r.btn, 'r 键应产生与 √ 按钮相同的输入');
      assert.ok(r.kb.includes('sqrt'), 'r 键应输入 sqrt(');
    },
  },
  {
    name: 'R10.1 键盘 f 输入 n! 并与 n! 按钮一致',
    run: async (h) => {
      const r = await compareKeyVsButton(h, ['5', 'f'], ['5', 'n!'], 'factorial');
      assert.equal(r.kb, r.btn, 'f 键应产生与 n! 按钮相同的输入');
    },
  },
  {
    name: 'R10.1 键盘 a 输入 |x| 并与 |x| 按钮一致',
    run: async (h) => {
      const r = await compareKeyVsButton(h, ['a'], ['|x|'], 'abs');
      assert.equal(r.kb, r.btn, 'a 键应产生与 |x| 按钮相同的输入');
      assert.ok(r.kb.includes('abs'), 'a 键应输入 abs(');
    },
  },
  {
    name: 'R10.1 键盘 p 输入 π 并与 π 按钮一致',
    run: async (h) => {
      const r = await compareKeyVsButton(h, ['p'], ['π'], 'pi');
      assert.equal(r.kb, r.btn, 'p 键应产生与 π 按钮相同的输入');
      assert.equal(r.kb, 'π');
    },
  },
  {
    name: 'R10.1 键盘 E 输入 e 并与 e 按钮一致',
    run: async (h) => {
      const r = await compareKeyVsButton(h, ['E'], ['e'], 'e');
      assert.equal(r.kb, r.btn, 'E 键应产生与 e 按钮相同的输入');
      assert.equal(r.kb, 'e');
    },
  },
  {
    name: 'R10.1 模式切换应有键盘入口',
    run: async (h) => {
      await h.pressKey('Escape');
      const before = await h.state();
      const letters = 'abcdefghijklmnopqrstuvwxyz'.split('');
      const changed = [];
      for (const ch of letters) {
        await h.pressKey(ch);
        const st = await h.state();
        if (st.mode !== before.mode) changed.push({ key: ch, mode: st.mode });
      }
      const extra = ['Tab', 'Space', 'F2', 'F4', 'F6', 'F9', 'Shift'];
      const extraChanged = [];
      for (const k of extra) {
        const stBefore = await h.state();
        await h.pressKey(k);
        const stAfter = await h.state();
        if (stAfter.mode !== stBefore.mode) extraChanged.push({ key: k, mode: stAfter.mode });
      }
      h.note('modeBefore', before.mode);
      h.note('changedByLetters', changed);
      h.note('changedByExtra', extraChanged);
      const final = await h.state();
      h.note('modeAfter', final.mode);
      assert.ok(changed.length > 0 || extraChanged.length > 0, '应存在可切换角度/弧度模式的键盘按键，但未找到');
    },
  },
  {
    name: 'R10.1 键盘映射应可通过界面提示或帮助文档获知',
    run: async (h) => {
      const info = await h.page.evaluate(() => ({
        bodyText: document.body.innerText,
        title: document.title,
        attrs: Array.from(document.querySelectorAll('*'))
          .map((e) => [e.getAttribute('title'), e.getAttribute('aria-label'), e.getAttribute('data-key'), e.getAttribute('data-keyboard')].filter(Boolean).join('|'))
          .filter(Boolean),
      }));
      h.note('bodyText', info.bodyText);
      h.note('title', info.title);
      h.note('hintAttrs', info.attrs);
      const all = [info.bodyText, info.title, info.attrs.join(' ')].join('\n');
      assert.match(all, /键盘|快捷键|keyboard|shortcut/i, '界面上应能获知键盘键位映射（界面提示或帮助文档）');
    },
  },

  // ===================== R11.1 显示区布局稳定性 =====================
  {
    name: 'R11.1 长数字输入不应使显示区增高并推动按钮区',
    run: async (h) => {
      await h.pressKey('Escape');
      const d0 = await h.rect('.display');
      const b0 = await h.rect('.buttons');
      await h.typeKeys('1234567890'.repeat(4));
      const st = await h.state();
      h.note('currentLen', st.current.length);
      await assertDisplayStable(h, d0, b0, 'longNumber40');
    },
  },
  {
    name: 'R11.1 极长数字输入（60 位）不应扩张显示区',
    run: async (h) => {
      await h.pressKey('Escape');
      const d0 = await h.rect('.display');
      const b0 = await h.rect('.buttons');
      await h.typeKeys('9'.repeat(60));
      const st = await h.state();
      h.note('currentLen', st.current.length);
      await assertDisplayStable(h, d0, b0, 'longNumber60');
    },
  },
  {
    name: 'R11.1 长表达式输入不应使显示区增高并推动按钮区',
    run: async (h) => {
      await h.pressKey('Escape');
      const d0 = await h.rect('.display');
      const b0 = await h.rect('.buttons');
      await h.typeKeys('12+'.repeat(14) + '3');
      const st = await h.state();
      h.note('current', st.current);
      h.note('currentLen', st.current.length);
      await assertDisplayStable(h, d0, b0, 'longExpr');
    },
  },
  {
    name: 'R11.1 长历史记录（49 字符）不应使显示区增高并推动按钮区',
    run: async (h) => {
      await h.pressKey('Escape');
      const d0 = await h.rect('.display');
      const b0 = await h.rect('.buttons');
      await h.typeKeys('7+'.repeat(12) + '7');
      await h.pressKey('Enter');
      const st = await h.state();
      h.note('state', st);
      h.note('historyLen', st.history.length);
      await assertDisplayStable(h, d0, b0, 'history49');
    },
  },
  {
    name: 'R11.1 超长历史记录不应使显示区增高并推动按钮区',
    run: async (h) => {
      await h.pressKey('Escape');
      const d0 = await h.rect('.display');
      const b0 = await h.rect('.buttons');
      await h.typeKeys('12345+'.repeat(10) + '1');
      await h.pressKey('Enter');
      const st = await h.state();
      h.note('state', st);
      h.note('historyLen', st.history.length);
      await assertDisplayStable(h, d0, b0, 'historyLong');
    },
  },
  {
    name: 'R11.1 长函数表达式输入的显示区几何稳定性',
    run: async (h) => {
      await h.pressKey('Escape');
      const d0 = await h.rect('.display');
      const b0 = await h.rect('.buttons');
      await h.clickMany(['sin', '(', '3', '0', ')', '+', 'cos', '(', '6', '0', ')', '+', 'tan', '(', '4', '5', ')', '+', 'log', '(', '1', '0', '0', ')', '+', 'ln', '(', '1', ')']);
      const st = await h.state();
      h.note('current', st.current);
      h.note('currentLen', st.current.length);
      await assertDisplayStable(h, d0, b0, 'longFuncExpr');
    },
  },
  {
    name: 'R11.1 连续多轮长输入后显示区高度应保持固定',
    run: async (h) => {
      await h.pressKey('Escape');
      const d0 = await h.rect('.display');
      const b0 = await h.rect('.buttons');
      await h.typeKeys('8'.repeat(30));
      await h.pressKey('Enter');
      const s1 = await h.state();
      await h.pressKey('Escape');
      const dAfterClear = await h.rect('.display');
      h.note('state1', s1);
      h.note('displayBaseline', d0);
      h.note('displayAfterClear', dAfterClear);
      await assertDisplayStable(h, d0, b0, 'seq');
    },
  },
];
