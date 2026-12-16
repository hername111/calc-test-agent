const assert = require('node:assert/strict');

async function measure(h) {
  const display = await h.rect('.display');
  const buttons = await h.rect('.buttons');
  const equals = await h.rect('.btn-equals');
  const metrics = await h.page.evaluate(() => {
    const d = document.querySelector('.display');
    const c = document.querySelector('.current');
    const hi = document.querySelector('.history');
    const dcs = getComputedStyle(d);
    return {
      displayClientHeight: d.clientHeight,
      displayScrollHeight: d.scrollHeight,
      displayMaxHeight: dcs.maxHeight,
      displayOverflow: dcs.overflow,
      currentFontSize: getComputedStyle(c).fontSize,
      historyFontSize: getComputedStyle(hi).fontSize,
      currentText: c.textContent,
      historyText: hi.textContent,
    };
  });
  return { display, buttons, equals, metrics };
}

module.exports = [
  // ---------- R10.1 键盘操作 ----------
  {
    name: 'K01 基本数字与四则键盘输入可用（2+3 Enter = 5）',
    run: async (h) => {
      await h.pressKey('2');
      await h.pressKey('+');
      await h.pressKey('3');
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '5');
    },
  },
  {
    name: 'K01b 键盘等号 = 与小数点、括号可用',
    run: async (h) => {
      await h.pressKey('(');
      await h.pressKey('1');
      await h.pressKey('.');
      await h.pressKey('5');
      await h.pressKey(')');
      await h.pressKey('*');
      await h.pressKey('2');
      const before = await h.state();
      await h.pressKey('=');
      const s = await h.state();
      h.note('before', before);
      h.note('after', s);
      assert.equal(s.current, '3');
    },
  },
  {
    name: 'K01c 键盘 Backspace/Escape/Delete 可用',
    run: async (h) => {
      await h.pressKey('1');
      await h.pressKey('2');
      await h.pressKey('3');
      await h.pressKey('Backspace');
      const afterBs = await h.state();
      await h.pressKey('Escape');
      const afterEsc = await h.state();
      await h.pressKey('7');
      await h.pressKey('Delete');
      const afterDel = await h.state();
      h.note('afterBackspace', afterBs);
      h.note('afterEscape', afterEsc);
      h.note('afterDelete', afterDel);
      assert.equal(afterBs.current, '12');
      assert.equal(afterEsc.current, '0');
      assert.equal(afterDel.current, '0');
    },
  },
  {
    name: 'K01d 对照：点击 x^y 按钮可完成幂运算',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '3', '=']);
      const s = await h.state();
      h.note('clickPathState', s);
      assert.equal(s.current, '8');
    },
  },
  {
    name: 'K02 键盘 ^ 应输入幂运算符（2 ^ 3 Enter 应为 8）',
    run: async (h) => {
      await h.pressKey('2');
      await h.pressKey('^');
      const mid = await h.state();
      await h.pressKey('3');
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('afterCaret', mid);
      h.note('afterEval', s);
      assert.equal(s.current, '8', '按 ^ 后应得到 2^3 = 8，实际 current=' + JSON.stringify(s.current));
    },
  },
  {
    name: 'K03 键盘 s 应输入 sin(',
    run: async (h) => {
      await h.pressKey('s');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, 'sin(');
    },
  },
  {
    name: 'K04 键盘 c 应输入 cos(',
    run: async (h) => {
      await h.pressKey('c');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, 'cos(');
    },
  },
  {
    name: 'K05 键盘 t 应输入 tan(',
    run: async (h) => {
      await h.pressKey('t');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, 'tan(');
    },
  },
  {
    name: 'K06 键盘 l 应输入 log(',
    run: async (h) => {
      await h.pressKey('l');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, 'log(');
    },
  },
  {
    name: 'K07 键盘 n 应输入 ln(',
    run: async (h) => {
      await h.pressKey('n');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, 'ln(');
    },
  },
  {
    name: 'K08 键盘 r 应输入 √（与点击 √ 按钮一致）',
    run: async (h) => {
      await h.pressKey('r');
      const s = await h.state();
      await h.pressKey('Escape');
      await h.click('√');
      const clicked = await h.state();
      h.note('afterKeyR', s);
      h.note('afterClickSqrt', clicked);
      assert.equal(s.current, clicked.current, '键盘 r 应与点击 √ 按钮产生同样文本');
      assert.equal(s.current, 'sqrt(');
    },
  },
  {
    name: 'K09 键盘 f 应输入 n!（与点击 n! 按钮一致）',
    run: async (h) => {
      await h.pressKey('f');
      const s = await h.state();
      await h.pressKey('Escape');
      await h.click('n!');
      const clicked = await h.state();
      h.note('afterKeyF', s);
      h.note('afterClickFactorial', clicked);
      assert.equal(s.current, clicked.current);
      assert.equal(s.current, 'factorial(');
    },
  },
  {
    name: 'K10 键盘 a 应输入 |x|（与点击 |x| 按钮一致）',
    run: async (h) => {
      await h.pressKey('a');
      const s = await h.state();
      await h.pressKey('Escape');
      await h.click('|x|');
      const clicked = await h.state();
      h.note('afterKeyA', s);
      h.note('afterClickAbs', clicked);
      assert.equal(s.current, clicked.current);
      assert.equal(s.current, 'abs(');
    },
  },
  {
    name: 'K11 键盘 p 应输入常数 π',
    run: async (h) => {
      await h.pressKey('p');
      const s = await h.state();
      await h.pressKey('Enter');
      const evaluated = await h.state();
      h.note('afterKeyP', s);
      h.note('afterEval', evaluated);
      assert.equal(s.current, 'π');
    },
  },
  {
    name: 'K12 键盘 E 应输入常数 e',
    run: async (h) => {
      await h.pressKey('E');
      const s = await h.state();
      await h.pressKey('Enter');
      const evaluated = await h.state();
      h.note('afterKeyE', s);
      h.note('afterEval', evaluated);
      assert.equal(s.current, 'e');
    },
  },
  {
    name: 'K13 键盘应能独立完成一次科学函数计算（s 30 ) Enter = 0.5）',
    run: async (h) => {
      await h.pressKey('s');
      await h.pressKey('3');
      await h.pressKey('0');
      await h.pressKey(')');
      const mid = await h.state();
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('beforeEval', mid);
      h.note('afterEval', s);
      assert.equal(s.current, '0.5', '键盘应能输入 sin(30) 并求值 0.5，实际=' + JSON.stringify(s.current));
    },
  },
  {
    name: 'K14 键盘应有模式切换入口（尝试常见候选键）',
    run: async (h) => {
      const before = await h.state();
      const tried = [];
      for (const k of ['m', 'M', 'd', 'D', 'g', 'G', 'h', '?']) {
        await h.pressKey(k);
        const s = await h.state();
        tried.push([k, s.mode, s.current]);
        if (s.mode !== before.mode) break;
      }
      h.note('modeBefore', before.mode);
      h.note('triedKeys', tried);
      const changed = tried.some((t) => t[1] !== before.mode);
      assert.ok(changed, '模式指示应能被某个键盘入口切换，实际始终为 ' + before.mode + '，尝试键=' + JSON.stringify(tried));
    },
  },
  {
    name: 'K15 键位映射应可通过界面提示或帮助文档获知',
    run: async (h) => {
      const info = await h.page.evaluate(() => {
        const bodyText = document.body.innerText;
        const titles = Array.from(document.querySelectorAll('[title],[aria-label],[placeholder],[alt]'))
          .map((e) => (e.getAttribute('title') || '') + '|' + (e.getAttribute('aria-label') || '') + '|' + (e.getAttribute('placeholder') || '') + '|' + (e.getAttribute('alt') || ''));
        return { bodyText, titles };
      });
      h.note('visibleText', info.bodyText);
      h.note('titlesAria', info.titles);
      const all = info.bodyText + '\n' + info.titles.join('\n');
      const hasHint = /键盘|快捷键|keyboard|shortcut|help|帮助/i.test(all);
      assert.ok(hasHint, '页面上应存在关于键盘键位映射的提示或帮助，实际可见文本为: ' + JSON.stringify(info.bodyText));
    },
  },
  {
    name: 'K16 观察：键盘 * / 与点击 × ÷ 的显示文本是否一致',
    run: async (h) => {
      await h.pressKey('2');
      await h.pressKey('*');
      await h.pressKey('3');
      await h.pressKey('/');
      await h.pressKey('2');
      const keyState = await h.state();
      await h.pressKey('Escape');
      await h.clickMany(['2', '×', '3', '÷', '2']);
      const clickState = await h.state();
      h.note('keyboardText', keyState.current);
      h.note('clickText', clickState.current);
      assert.equal(keyState.current, clickState.current, '键盘与点击应产生相同显示文本');
    },
  },

  // ---------- R11.1 显示区布局 ----------
  {
    name: 'L00 基线测量：初始显示区高度与按钮位置',
    run: async (h) => {
      await h.wait(200);
      const m = await measure(h);
      h.note('baseline', m);
      assert.ok(m.display.height > 0);
    },
  },
  {
    name: 'L01 长数字输入不得撑高显示区或推动按钮区',
    run: async (h) => {
      await h.wait(200);
      const before = await measure(h);
      await h.clickMany(new Array(40).fill('1'));
      await h.wait(100);
      const after = await measure(h);
      h.note('beforeDisplay', before.display);
      h.note('afterDisplay', after.display);
      h.note('beforeButtons', before.buttons);
      h.note('afterButtons', after.buttons);
      h.note('metricsBefore', before.metrics);
      h.note('metricsAfter', after.metrics);
      assert.ok(
        Math.abs(after.display.height - before.display.height) <= 1,
        '长数字输入后显示区高度应为固定：before=' + before.display.height + ' after=' + after.display.height
      );
      assert.ok(
        Math.abs(after.buttons.y - before.buttons.y) <= 1,
        '长数字输入后按钮区不应被推动：before y=' + before.buttons.y + ' after y=' + after.buttons.y
      );
    },
  },
  {
    name: 'L02 长表达式输入不得撑高显示区或推动按钮区',
    run: async (h) => {
      await h.wait(200);
      const before = await measure(h);
      const seq = [];
      for (let i = 0; i < 12; i++) seq.push('1', '2', '3', '+');
      seq.push('9');
      await h.clickMany(seq);
      await h.wait(100);
      const after = await measure(h);
      h.note('expression', after.metrics.currentText);
      h.note('beforeDisplay', before.display);
      h.note('afterDisplay', after.display);
      h.note('beforeButtons', before.buttons);
      h.note('afterButtons', after.buttons);
      h.note('metricsAfter', after.metrics);
      assert.ok(
        Math.abs(after.display.height - before.display.height) <= 1,
        '长表达式输入后显示区高度应为固定：before=' + before.display.height + ' after=' + after.display.height
      );
      assert.ok(
        Math.abs(after.buttons.y - before.buttons.y) <= 1,
        '长表达式输入后按钮区不应被推动：before y=' + before.buttons.y + ' after y=' + after.buttons.y
      );
    },
  },
  {
    name: 'L03 长历史记录不得撑高显示区或推动按钮区',
    run: async (h) => {
      await h.wait(200);
      const before = await measure(h);
      const seq = new Array(60).fill('1');
      seq.push('+', '1', '=');
      await h.clickMany(seq);
      await h.wait(100);
      const after = await measure(h);
      h.note('historyText', after.metrics.historyText);
      h.note('currentText', after.metrics.currentText);
      h.note('beforeDisplay', before.display);
      h.note('afterDisplay', after.display);
      h.note('beforeButtons', before.buttons);
      h.note('afterButtons', after.buttons);
      h.note('metricsAfter', after.metrics);
      assert.ok(after.metrics.historyText.length > 20, '历史区应显示长表达式，实际=' + JSON.stringify(after.metrics.historyText));
      assert.ok(
        Math.abs(after.display.height - before.display.height) <= 1,
        '长历史后显示区高度应为固定：before=' + before.display.height + ' after=' + after.display.height
      );
      assert.ok(
        Math.abs(after.buttons.y - before.buttons.y) <= 1,
        '长历史后按钮区不应被推动：before y=' + before.buttons.y + ' after y=' + after.buttons.y
      );
    },
  },
];
