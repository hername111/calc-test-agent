const assert = require('node:assert/strict');

async function geom(h) {
  const d = await h.rect('.display');
  const b = await h.rect('.buttons');
  const c = await h.rect('.calculator');
  return {
    displayY: d.y,
    displayH: d.height,
    buttonsY: b.y,
    buttonsOffsetFromDisplayTop: b.y - d.y,
    calcH: c.height,
  };
}

const sciKeys = [
  { key: 's', label: 'sin' },
  { key: 'c', label: 'cos' },
  { key: 't', label: 'tan' },
  { key: 'l', label: 'log' },
  { key: 'n', label: 'ln' },
  { key: 'r', label: '√' },
  { key: 'f', label: 'n!' },
  { key: 'a', label: '|x|' },
  { key: 'p', label: 'π' },
  { key: 'E', label: 'e' },
];

const sciCases = sciKeys.map((k) => ({
  name: `R10.1 键盘按键 ${k.key} 应等价于点击按钮 ${k.label}`,
  run: async (h) => {
    await h.pressKey(k.key);
    const kb = await h.state();
    h.note('keyboardState', kb);
    await h.click('AC');
    await h.click(k.label);
    const clk = await h.state();
    h.note('clickState', clk);
    assert.equal(
      kb.current,
      clk.current,
      `键盘按 ${k.key} 得到 current="${kb.current}"，点击按钮 ${k.label} 得到 current="${clk.current}"`
    );
  },
}));

module.exports = [
  {
    name: 'R10.1 键盘输入数字与加法并回车求值',
    run: async (h) => {
      await h.typeKeys('12+3');
      let s = await h.state();
      h.note('afterTypeKeys', s);
      assert.equal(s.current, '12 + 3');
      await h.pressKey('Enter');
      s = await h.state();
      h.note('afterEnter', s);
      assert.equal(s.current, '15');
      assert.equal(s.history, '12 + 3');
      await h.click('AC');
      await h.clickMany(['1', '2', '+', '3', '=']);
      s = await h.state();
      h.note('afterClickEquivalent', s);
      assert.equal(s.current, '15');
    },
  },
  {
    name: 'R10.1 键盘减号应等价于点击 - 按钮',
    run: async (h) => {
      await h.typeKeys('9-4');
      let s = await h.state();
      h.note('afterMinusKeys', s);
      assert.equal(s.current, '9 - 4');
      await h.pressKey('Enter');
      s = await h.state();
      h.note('keyboardResult', s);
      assert.equal(s.current, '5');
      assert.equal(s.history, '9 - 4');
      await h.click('AC');
      await h.clickMany(['9', '-', '4', '=']);
      const clk = await h.state();
      h.note('clickResult', clk);
      assert.equal(clk.current, '5');
      assert.equal(clk.history, '9 - 4');
    },
  },
  {
    name: 'R10.1 键盘输入乘除运算',
    run: async (h) => {
      await h.typeKeys('6*7');
      let s = await h.state();
      h.note('afterMultiplyKeys', s);
      assert.equal(s.current, '6 * 7');
      await h.pressKey('Enter');
      s = await h.state();
      h.note('multiplyResult', s);
      assert.equal(s.current, '42');
      await h.click('AC');
      await h.typeKeys('8/4');
      s = await h.state();
      h.note('afterDivideKeys', s);
      await h.pressKey('Enter');
      s = await h.state();
      h.note('divideResult', s);
      assert.equal(s.current, '2');
    },
  },
  {
    name: 'R10.1 键盘输入括号与小数点',
    run: async (h) => {
      await h.typeKeys('(1.5+2)*3');
      let s = await h.state();
      h.note('afterKeys', s);
      assert.equal(s.current, '(1.5 + 2) * 3');
      await h.pressKey('Enter');
      s = await h.state();
      h.note('afterEnter', s);
      assert.equal(s.current, '10.5');
    },
  },
  {
    name: 'R10.1 键盘 ^ 应输入幂运算（2^3=8）',
    run: async (h) => {
      await h.pressKey('2');
      let s = await h.state();
      h.note('after2', s);
      await h.pressKey('^');
      s = await h.state();
      h.note('afterCaret', s);
      await h.pressKey('3');
      s = await h.state();
      h.note('after3', s);
      await h.pressKey('Enter');
      s = await h.state();
      h.note('afterEnter', s);
      assert.equal(s.current, '8', `按 2 ^ 3 Enter 得到 "${s.current}"，期望 8`);
    },
  },
  {
    name: 'R10.1 键盘 = 与 Enter 都应求值',
    run: async (h) => {
      await h.typeKeys('7+8');
      await h.pressKey('=');
      let s = await h.state();
      h.note('afterEqualsKey', s);
      assert.equal(s.current, '15');
      await h.click('AC');
      await h.typeKeys('7+8');
      await h.pressKey('Enter');
      s = await h.state();
      h.note('afterEnterKey', s);
      assert.equal(s.current, '15');
    },
  },
  {
    name: 'R10.1 键盘 Backspace 应等价于点击 ⌫',
    run: async (h) => {
      await h.typeKeys('123');
      await h.pressKey('Backspace');
      let s = await h.state();
      h.note('afterBackspace', s);
      assert.equal(s.current, '12');
      await h.click('AC');
      await h.clickMany(['1', '2', '3', '⌫']);
      s = await h.state();
      h.note('afterClickDelete', s);
      assert.equal(s.current, '12');
    },
  },
  {
    name: 'R10.1 键盘 Escape 应等价于点击 AC',
    run: async (h) => {
      await h.clickMany(['1', '2', '+', '3', '=']);
      let s = await h.state();
      h.note('beforeEscape', s);
      await h.pressKey('Escape');
      s = await h.state();
      h.note('afterEscape', s);
      assert.equal(s.current, '0');
      assert.equal(s.history, '');
    },
  },
  {
    name: 'R10.1 键盘 Delete 应等价于点击 CE',
    run: async (h) => {
      await h.typeKeys('12+34');
      let s = await h.state();
      h.note('beforeDelete', s);
      await h.pressKey('Delete');
      s = await h.state();
      h.note('afterDelete', s);
      await h.click('AC');
      await h.typeKeys('12+34');
      await h.click('CE');
      const clk = await h.state();
      h.note('afterClickCE', clk);
      assert.equal(s.current, clk.current, `Delete 键得到 "${s.current}"，点击 CE 得到 "${clk.current}"`);
    },
  },
  ...sciCases,
  {
    name: 'R10.1 模式切换应有键盘入口',
    run: async (h) => {
      const initial = await h.state();
      h.note('initialMode', initial.mode);
      const candidates = ['m', 'M', 'Insert', 'F2', 'Tab'];
      const results = [];
      for (const k of candidates) {
        await h.pressKey(k);
        const s = await h.state();
        results.push({ key: k, mode: s.mode });
      }
      h.note('candidateResults', results);
      await h.click('AC');
      await h.click('切换到弧度模式');
      const afterClick = await h.state();
      h.note('afterClickModeButton', afterClick);
      assert.equal(afterClick.mode, '弧度模式', '点击模式按钮本身应能切换模式');
      assert.ok(
        results.some((r) => r.mode !== initial.mode),
        `没有任何候选按键能切换角度/弧度模式，模式始终为 "${initial.mode}"：${JSON.stringify(results)}`
      );
    },
  },
  {
    name: 'R10.1 键盘键位映射应可通过界面提示或帮助文档获知',
    run: async (h) => {
      const info = await h.page.evaluate(() => {
        const parts = [document.body.innerText || ''];
        document.querySelectorAll('*').forEach((el) => {
          for (const a of el.attributes) {
            if (['title', 'aria-label', 'alt', 'placeholder', 'data-key', 'data-hint', 'data-shortcut'].includes(a.name)) {
              parts.push(a.value);
            }
          }
        });
        const helpLike = Array.from(document.querySelectorAll('a, button, div, span, p'))
          .map((el) => (el.innerText || '').trim())
          .filter((t) => /键盘|快捷键|帮助|keyboard|shortcut|help/i.test(t));
        return { text: parts.join(' | '), helpLike };
      });
      h.note('pageTextSample', info.text.slice(0, 800));
      h.note('helpLikeElements', info.helpLike);
      assert.match(
        info.text,
        /键盘|快捷键|按键|keyboard|shortcut/i,
        `页面可见文本与属性中未发现任何键盘映射提示或帮助文档入口，页面文本样本：${info.text.slice(0, 300)}`
      );
    },
  },
  {
    name: 'R11.1 长数字输入不得使显示区增高并推动按钮区',
    run: async (h) => {
      const before = await geom(h);
      h.note('before', before);
      const digits = '1234567890'.repeat(5).split('');
      await h.clickMany(digits);
      await h.wait(100);
      const s = await h.state();
      h.note('stateLength', { currentLength: s.current.length, sample: s.current.slice(0, 20) });
      const after = await geom(h);
      h.note('after', after);
      assert.ok(
        after.displayH <= before.displayH + 0.5,
        `显示区高度从 ${before.displayH} 增长到 ${after.displayH}`
      );
      assert.ok(
        Math.abs(after.buttonsOffsetFromDisplayTop - before.buttonsOffsetFromDisplayTop) <= 0.5,
        `按钮区相对显示区顶部位置从 ${before.buttonsOffsetFromDisplayTop} 变为 ${after.buttonsOffsetFromDisplayTop}`
      );
    },
  },
  {
    name: 'R11.1 长表达式输入不得使显示区增高并推动按钮区',
    run: async (h) => {
      const before = await geom(h);
      h.note('before', before);
      const seq = [];
      for (let i = 0; i < 10; i++) seq.push('1', '2', '3', '+');
      await h.clickMany(seq);
      await h.wait(100);
      const s = await h.state();
      h.note('state', { currentLength: s.current.length, sample: s.current.slice(0, 40) });
      const after = await geom(h);
      h.note('after', after);
      assert.ok(
        after.displayH <= before.displayH + 0.5,
        `显示区高度从 ${before.displayH} 增长到 ${after.displayH}`
      );
      assert.ok(
        Math.abs(after.buttonsOffsetFromDisplayTop - before.buttonsOffsetFromDisplayTop) <= 0.5,
        `按钮区相对显示区顶部位置从 ${before.buttonsOffsetFromDisplayTop} 变为 ${after.buttonsOffsetFromDisplayTop}`
      );
    },
  },
  {
    name: 'R11.1 长历史记录不得使显示区增高并推动按钮区',
    run: async (h) => {
      const before = await geom(h);
      h.note('before', before);
      const seq = [];
      for (let i = 0; i < 14; i++) seq.push('1', '+');
      seq.push('1', '=');
      await h.clickMany(seq);
      await h.wait(100);
      const s = await h.state();
      h.note('state', { current: s.current, historyLength: s.history.length, history: s.history.slice(0, 60) });
      assert.equal(s.current, '15');
      const after = await geom(h);
      h.note('after', after);
      assert.ok(
        after.displayH <= before.displayH + 0.5,
        `显示区高度从 ${before.displayH} 增长到 ${after.displayH}`
      );
      assert.ok(
        Math.abs(after.buttonsOffsetFromDisplayTop - before.buttonsOffsetFromDisplayTop) <= 0.5,
        `按钮区相对显示区顶部位置从 ${before.buttonsOffsetFromDisplayTop} 变为 ${after.buttonsOffsetFromDisplayTop}`
      );
    },
  },
  {
    name: 'R11.1 长科学表达式（函数嵌套）输入后显示区高度稳定',
    run: async (h) => {
      const before = await geom(h);
      h.note('before', before);
      for (let i = 0; i < 6; i++) {
        await h.click('sin');
        await h.click('1');
        await h.click('2');
        await h.click(')');
        await h.click('+');
      }
      await h.wait(100);
      const s = await h.state();
      h.note('state', { currentLength: s.current.length, sample: s.current.slice(0, 60) });
      const after = await geom(h);
      h.note('after', after);
      assert.ok(
        after.displayH <= before.displayH + 0.5,
        `显示区高度从 ${before.displayH} 增长到 ${after.displayH}`
      );
      assert.ok(
        Math.abs(after.buttonsOffsetFromDisplayTop - before.buttonsOffsetFromDisplayTop) <= 0.5,
        `按钮区相对显示区顶部位置从 ${before.buttonsOffsetFromDisplayTop} 变为 ${after.buttonsOffsetFromDisplayTop}`
      );
    },
  },
  {
    name: 'R11.1 溢出内容应通过缩小字号/截断/滚动在固定高度显示区内展示',
    run: async (h) => {
      const before = await h.page.evaluate(() => {
        const d = document.querySelector('.display');
        const cur = document.getElementById('current');
        const hist = document.getElementById('history');
        const cs = getComputedStyle(d);
        return {
          displayH: d.getBoundingClientRect().height,
          currentFont: parseFloat(getComputedStyle(cur).fontSize),
          historyFont: parseFloat(getComputedStyle(hist).fontSize),
          overflowY: cs.overflowY,
          overflowX: cs.overflowX,
        };
      });
      h.note('before', before);
      const digits = '1234567890'.repeat(6);
      await h.clickMany(digits.split(''));
      await h.wait(100);
      const after = await h.page.evaluate(() => {
        const d = document.querySelector('.display');
        const cur = document.getElementById('current');
        const hist = document.getElementById('history');
        const dcs = getComputedStyle(d);
        const dBox = d.getBoundingClientRect();
        const cBox = cur.getBoundingClientRect();
        const hBox = hist.getBoundingClientRect();
        return {
          currentText: cur.textContent,
          displayH: dBox.height,
          displayTop: dBox.top,
          displayBottom: dBox.bottom,
          currentTop: cBox.top,
          currentBottom: cBox.bottom,
          historyTop: hBox.top,
          currentFont: parseFloat(getComputedStyle(cur).fontSize),
          overflowY: dcs.overflowY,
          overflowX: dcs.overflowX,
          displayScrollH: d.scrollHeight,
          displayClientH: d.clientHeight,
          currentScrollH: cur.scrollHeight,
          currentClientH: cur.clientHeight,
          currentScrollW: cur.scrollWidth,
          currentClientW: cur.clientWidth,
          currentOverflowWrap: getComputedStyle(cur).overflowWrap,
        };
      });
      h.note('after', after);
      assert.ok(
        after.currentText.includes(digits),
        `显示区文本丢失了输入内容：实际长度 ${after.currentText.length}`
      );
      const contentH = after.currentBottom - after.historyTop;
      const baselineContentH = before.displayH - 40; // 显示区上下 padding 各 20px
      const shrunk = after.currentFont < before.currentFont - 0.5;
      const scrollable =
        /auto|scroll/.test(after.overflowY) ||
        /auto|scroll/.test(after.overflowX) ||
        after.currentScrollH > after.currentClientH + 1 ||
        after.currentScrollW > after.currentClientW + 1 ||
        after.displayScrollH > after.displayClientH + 1;
      h.note('mechanism', { contentH, baselineContentH, shrunk, scrollable, overflowWrap: after.currentOverflowWrap });
      assert.ok(!(after.currentBottom > after.displayBottom + 1), '内容被显示区下边界裁切且无滚动');
      assert.ok(
        shrunk || scrollable || contentH <= baselineContentH + 1,
        `溢出内容既未缩小字号（${before.currentFont}px → ${after.currentFont}px）、也未滚动（overflow=${after.overflowY}/${after.overflowX}，scrollH=${after.currentScrollH}/clientH=${after.currentClientH}），` +
          `且在原始可用高度 ${baselineContentH}px 内放不下（实际内容高度 ${contentH}px，显示区高度 ${before.displayH} → ${after.displayH}）`
      );
    },
  },
];
