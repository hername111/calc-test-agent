const assert = require('node:assert/strict');

async function geom(h) {
  const d = await h.rect('.display');
  const b = await h.rect('.buttons');
  return {
    displayHeight: Math.round(d.height * 100) / 100,
    displayY: Math.round(d.y * 100) / 100,
    buttonsY: Math.round(b.y * 100) / 100,
    pushOffset: Math.round((b.y - d.y) * 100) / 100,
  };
}

function keyVsClickTest(name, key, clickLabel, expectedCurrent) {
  return {
    name,
    run: async (h) => {
      await h.click('AC');
      await h.click(clickLabel);
      const viaClick = await h.state();
      await h.click('AC');
      await h.pressKey(key);
      const viaKey = await h.state();
      h.note('key', key);
      h.note('viaClick', viaClick);
      h.note('viaKey', viaKey);
      assert.equal(
        viaKey.current,
        viaClick.current,
        `按 ${key} 的输入结果应与点击 ${clickLabel} 一致`
      );
      assert.equal(viaKey.current, expectedCurrent);
    },
  };
}

function longNumberTest(name, mode) {
  return {
    name,
    run: async (h) => {
      await h.click('AC');
      const before = await geom(h);
      h.note('before', before);
      await h.typeKeys('1234567890'.repeat(8));
      const st = await h.state();
      h.note('currentLength', st.current.length);
      const after = await geom(h);
      h.note('after', after);
      if (mode === 'height') {
        assert.ok(
          after.displayHeight <= before.displayHeight + 2,
          `长数字输入(80 位)后显示区高度由 ${before.displayHeight}px 增至 ${after.displayHeight}px`
        );
      } else {
        assert.ok(
          Math.abs(after.buttonsY - before.buttonsY) <= 2 &&
            Math.abs(after.pushOffset - before.pushOffset) <= 2,
          `长数字输入(80 位)后按钮区被推动：按钮顶边 y ${before.buttonsY}→${after.buttonsY}，与显示区顶边距离 ${before.pushOffset}→${after.pushOffset}`
        );
      }
    },
  };
}

const LONG_EXPR = '1+'.repeat(40) + '1';

function longExprTest(name, mode) {
  return {
    name,
    run: async (h) => {
      await h.click('AC');
      const before = await geom(h);
      h.note('before', before);
      await h.typeKeys(LONG_EXPR);
      const st = await h.state();
      h.note('currentLength', st.current.length);
      h.note('currentSample', st.current.slice(0, 60));
      const after = await geom(h);
      h.note('after', after);
      if (mode === 'height') {
        assert.ok(
          after.displayHeight <= before.displayHeight + 2,
          `长表达式输入后显示区高度由 ${before.displayHeight}px 增至 ${after.displayHeight}px`
        );
      } else {
        assert.ok(
          Math.abs(after.buttonsY - before.buttonsY) <= 2 &&
            Math.abs(after.pushOffset - before.pushOffset) <= 2,
          `长表达式输入后按钮区被推动：按钮顶边 y ${before.buttonsY}→${after.buttonsY}，与显示区顶边距离 ${before.pushOffset}→${after.pushOffset}`
        );
      }
    },
  };
}

function longHistoryTest(name, mode) {
  return {
    name,
    run: async (h) => {
      await h.click('AC');
      const before = await geom(h);
      h.note('before', before);
      await h.typeKeys(LONG_EXPR);
      await h.pressKey('Enter');
      const st = await h.state();
      h.note('historyLength', st.history.length);
      h.note('current', st.current);
      const after = await geom(h);
      h.note('after', after);
      if (mode === 'height') {
        assert.ok(
          after.displayHeight <= before.displayHeight + 2,
          `长历史记录生成后显示区高度由 ${before.displayHeight}px 增至 ${after.displayHeight}px`
        );
      } else {
        assert.ok(
          Math.abs(after.buttonsY - before.buttonsY) <= 2 &&
            Math.abs(after.pushOffset - before.pushOffset) <= 2,
          `长历史记录生成后按钮区被推动：按钮顶边 y ${before.buttonsY}→${after.buttonsY}，与显示区顶边距离 ${before.pushOffset}→${after.pushOffset}`
        );
      }
    },
  };
}

module.exports = [
  // ================= R10.1 键盘操作 =================
  {
    name: 'R10.1-键盘数字与小数点与点击一致',
    run: async (h) => {
      await h.click('AC');
      await h.typeKeys('12.5');
      const viaKey = await h.state();
      await h.click('AC');
      await h.clickMany(['1', '2', '.', '5']);
      const viaClick = await h.state();
      h.note('viaKey', viaKey);
      h.note('viaClick', viaClick);
      assert.equal(viaKey.current, viaClick.current);
      assert.equal(viaKey.current, '12.5');
    },
  },
  {
    name: 'R10.1-键盘四则运算与回车求值',
    run: async (h) => {
      // 乘法：键盘 * 与点击 ×
      await h.click('AC');
      await h.clickMany(['6', '×', '7', '=']);
      const clickMul = await h.state();
      await h.click('AC');
      await h.typeKeys('6*7');
      await h.pressKey('Enter');
      const keyMul = await h.state();
      h.note('clickMul', clickMul);
      h.note('keyMul', keyMul);
      assert.equal(keyMul.current, clickMul.current);
      assert.equal(keyMul.current, '42');

      // 除法：键盘 / 与点击 ÷，用 = 求值
      await h.click('AC');
      await h.clickMany(['8', '÷', '2', '=']);
      const clickDiv = await h.state();
      await h.click('AC');
      await h.typeKeys('8/2');
      await h.pressKey('=');
      const keyDiv = await h.state();
      h.note('clickDiv', clickDiv);
      h.note('keyDiv', keyDiv);
      assert.equal(keyDiv.current, clickDiv.current);
      assert.equal(keyDiv.current, '4');

      // 减法、加法
      await h.click('AC');
      await h.typeKeys('10-3');
      await h.pressKey('Enter');
      const sub = await h.state();
      h.note('keySub', sub);
      assert.equal(sub.current, '7');

      await h.click('AC');
      await h.typeKeys('10+3');
      await h.pressKey('Enter');
      const add = await h.state();
      h.note('keyAdd', add);
      assert.equal(add.current, '13');
    },
  },
  {
    name: 'R10.1-键盘括号与等号求值',
    run: async (h) => {
      await h.click('AC');
      await h.clickMany(['(', '2', '+', '3', ')', '=']);
      const viaClick = await h.state();
      await h.click('AC');
      await h.typeKeys('(2+3)');
      const typed = await h.state();
      await h.pressKey('=');
      const viaKey = await h.state();
      h.note('viaClick', viaClick);
      h.note('typed', typed);
      h.note('viaKey', viaKey);
      assert.equal(viaKey.current, viaClick.current);
      assert.equal(viaKey.current, '5');
    },
  },
  {
    name: 'R10.1-键盘Backspace-Escape-Delete与点击一致',
    run: async (h) => {
      // Backspace vs ⌫
      await h.click('AC');
      await h.typeKeys('123');
      await h.pressKey('Backspace');
      const keyBack = await h.state();
      await h.click('AC');
      await h.clickMany(['1', '2', '3', '⌫']);
      const clickBack = await h.state();
      h.note('keyBackspace', keyBack);
      h.note('clickBackspace', clickBack);
      assert.equal(keyBack.current, clickBack.current);
      assert.equal(keyBack.current, '12');

      // Escape vs AC
      await h.click('AC');
      await h.typeKeys('12');
      await h.pressKey('Escape');
      const keyEsc = await h.state();
      await h.click('AC');
      await h.clickMany(['1', '2']);
      await h.click('AC');
      const clickAc = await h.state();
      h.note('keyEscape', keyEsc);
      h.note('clickAC', clickAc);
      assert.equal(keyEsc.current, clickAc.current);
      assert.equal(keyEsc.history, clickAc.history);

      // Delete vs CE
      await h.click('AC');
      await h.typeKeys('12+3');
      await h.pressKey('Delete');
      const keyDel = await h.state();
      await h.click('AC');
      await h.clickMany(['1', '2', '+', '3']);
      await h.click('CE');
      const clickCe = await h.state();
      h.note('keyDelete', keyDel);
      h.note('clickCE', clickCe);
      assert.equal(keyDel.current, clickCe.current);
    },
  },
  {
    name: 'R10.1-键盘^输入幂运算',
    run: async (h) => {
      await h.click('AC');
      await h.clickMany(['2', 'x^y']);
      const viaClick = await h.state();
      await h.click('AC');
      await h.click('2');
      await h.pressKey('^');
      const viaKey = await h.state();
      h.note('viaClick', viaClick);
      h.note('viaKey', viaKey);
      assert.equal(viaKey.current, viaClick.current, '按 ^ 应等价于点击 x^y');
      await h.typeKeys('3');
      await h.pressKey('Enter');
      const res = await h.state();
      h.note('result', res);
      assert.equal(res.current, '8');
    },
  },
  keyVsClickTest('R10.1-键盘s输入sin', 's', 'sin', 'sin('),
  keyVsClickTest('R10.1-键盘c输入cos', 'c', 'cos', 'cos('),
  keyVsClickTest('R10.1-键盘t输入tan', 't', 'tan', 'tan('),
  keyVsClickTest('R10.1-键盘l输入log', 'l', 'log', 'log('),
  keyVsClickTest('R10.1-键盘n输入ln', 'n', 'ln', 'ln('),
  keyVsClickTest('R10.1-键盘r输入sqrt', 'r', '√', 'sqrt('),
  keyVsClickTest('R10.1-键盘f输入n!', 'f', 'n!', 'factorial('),
  keyVsClickTest('R10.1-键盘a输入|x|', 'a', '|x|', 'abs('),
  keyVsClickTest('R10.1-键盘p输入π', 'p', 'π', 'π'),
  keyVsClickTest('R10.1-键盘E输入e', 'E', 'e', 'e'),
  {
    name: 'R10.1-键盘模式切换入口',
    run: async (h) => {
      const before = await h.state();
      const candidates = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
        .split('')
        .concat(['F2', 'F3', 'F4', 'Insert']);
      let toggled = null;
      for (const k of candidates) {
        await h.pressKey(k);
        const s = await h.state();
        if (s.mode !== before.mode) {
          toggled = k;
          break;
        }
      }
      const after = await h.state();
      h.note('modeBefore', before.mode);
      h.note('toggledByKey', toggled);
      h.note('modeAfter', after.mode);
      assert.ok(
        toggled,
        `未发现可切换角度/弧度模式的键盘入口（已尝试全部字母键及 F2/F3/F4/Insert），模式仍为 ${after.mode}`
      );
    },
  },
  {
    name: 'R10.1-键位映射可通过界面提示获知',
    run: async (h) => {
      const corpus = await h.page.evaluate(() => {
        const parts = [];
        parts.push(document.body.innerText || '');
        document.querySelectorAll('*').forEach((el) => {
          ['title', 'aria-label', 'placeholder', 'data-tip'].forEach((a) => {
            const v = el.getAttribute(a);
            if (v) parts.push(v);
          });
        });
        return parts.join(' | ');
      });
      h.note('uiTextSample', corpus.slice(0, 600));
      const hasKeyboardHint = /键盘|快捷键|按键|键盘映射|shortcut|keyboard|tooltip/i.test(corpus);
      assert.ok(hasKeyboardHint, '界面上未见任何关于键盘键位映射的提示或帮助入口');
    },
  },

  // ================= R11.1 显示区布局 =================
  longNumberTest('R11.1-长数字输入显示区高度固定', 'height'),
  longNumberTest('R11.1-长数字输入按钮区位置不被推动', 'offset'),
  longExprTest('R11.1-长表达式输入显示区高度固定', 'height'),
  longExprTest('R11.1-长表达式输入按钮区位置不被推动', 'offset'),
  longHistoryTest('R11.1-长历史记录显示区高度固定', 'height'),
  longHistoryTest('R11.1-长历史记录按钮区位置不被推动', 'offset'),
];
