const assert = require('node:assert/strict');

function assertNumeric(text, expected, tol = 1e-9) {
  const v = Number(text);
  assert.ok(
    Number.isFinite(v),
    `显示值不是有效数字: ${JSON.stringify(text)}（期望 ${expected}）`
  );
  assert.ok(
    Math.abs(v - expected) <= tol,
    `期望 ${expected}，实际显示 ${JSON.stringify(text)}`
  );
}

async function measureLayout(h, tag) {
  const display = await h.rect('.display');
  const buttons = await h.rect('.buttons');
  const modeToggle = await h.rect('.mode-toggle');
  const info = { display, buttons, modeToggle };
  h.note(tag, info);
  return info;
}

async function readDisplayStyle(h) {
  return await h.page.evaluate(() => {
    const el = document.querySelector('.display');
    const cur = document.querySelector('#current');
    const cs = getComputedStyle(el);
    const curCs = cur ? getComputedStyle(cur) : null;
    return {
      displayMaxHeight: cs.maxHeight,
      displayOverflow: cs.overflow,
      displayComputedHeight: cs.height,
      currentWordWrap: curCs ? curCs.wordWrap : null,
      currentOverflowWrap: curCs ? curCs.overflowWrap : null,
    };
  });
}

// 键盘按下科学函数键后输入参数并求值
function keyResultTest(name, key, argText, expected) {
  return {
    name,
    run: async (h) => {
      await h.pressKey(key);
      const afterKey = await h.state();
      h.note('afterKey', afterKey);
      await h.typeKeys(argText);
      await h.pressKey(')');
      const expr = await h.state();
      h.note('expr', expr);
      await h.pressKey('Enter');
      const res = await h.state();
      h.note('result', res);
      assertNumeric(res.current, expected);
    },
  };
}

// 比较「键盘按键」与「点击对应按钮」产生的显示状态是否一致
function keyEquivalenceTest(name, { key, btn, prefix }) {
  return {
    name,
    run: async (h) => {
      if (prefix) await h.click(prefix);
      await h.click(btn);
      const clickState = await h.state();
      h.note('afterClick', clickState);
      await h.click('AC');
      h.note('afterAC', await h.state());
      if (prefix) await h.pressKey(prefix);
      await h.pressKey(key);
      const keyState = await h.state();
      h.note('afterKey', keyState);
      assert.equal(
        keyState.current,
        clickState.current,
        `键盘 ${key} 与按钮 ${btn} 的输入结果不一致：键盘显示 ${JSON.stringify(keyState.current)}，按钮显示 ${JSON.stringify(clickState.current)}`
      );
      assert.equal(
        keyState.history,
        clickState.history,
        `键盘 ${key} 与按钮 ${btn} 的 history 不一致：键盘 ${JSON.stringify(keyState.history)}，按钮 ${JSON.stringify(clickState.history)}`
      );
    },
  };
}

module.exports = [
  // ==================== R10.1 键盘：已要求的键位映射 ====================
  {
    name: 'R10.1-键盘数字小数点与四则运算可完成求值',
    run: async (h) => {
      await h.typeKeys('1.5+2.5');
      const expr = await h.state();
      h.note('expr', expr);
      await h.pressKey('=');
      const res = await h.state();
      h.note('result', res);
      assertNumeric(res.current, 4);
      assert.equal(res.history, '1.5 + 2.5');
    },
  },
  {
    name: 'R10.1-键盘回车与等号均可求值',
    run: async (h) => {
      await h.typeKeys('2+3');
      await h.pressKey('Enter');
      const a = await h.state();
      h.note('enter', a);
      assertNumeric(a.current, 5);
      await h.pressKey('Escape');
      h.note('afterEscape', await h.state());
      await h.typeKeys('2+3');
      await h.pressKey('=');
      const b = await h.state();
      h.note('equals', b);
      assertNumeric(b.current, 5);
    },
  },
  {
    name: 'R10.1-键盘乘号与除号键可用',
    run: async (h) => {
      await h.typeKeys('6*7');
      await h.pressKey('Enter');
      const a = await h.state();
      h.note('mul', a);
      assertNumeric(a.current, 42);
      await h.pressKey('Escape');
      await h.typeKeys('8/2');
      await h.pressKey('Enter');
      const b = await h.state();
      h.note('div', b);
      assertNumeric(b.current, 4);
    },
  },
  {
    name: 'R10.1-键盘括号键影响运算优先级',
    run: async (h) => {
      await h.typeKeys('(2+3)*4');
      const expr = await h.state();
      h.note('expr', expr);
      await h.pressKey('Enter');
      const res = await h.state();
      h.note('result', res);
      assertNumeric(res.current, 20);
    },
  },
  {
    name: 'R10.1-键盘退格与Escape清空等价于按钮',
    run: async (h) => {
      await h.typeKeys('123');
      await h.pressKey('Backspace');
      const s1 = await h.state();
      h.note('afterBackspace1', s1);
      assert.equal(s1.current, '12');
      await h.pressKey('Backspace');
      await h.pressKey('Backspace');
      const s2 = await h.state();
      h.note('afterBackspace3', s2);
      assert.equal(s2.current, '0');
      await h.typeKeys('45+6');
      h.note('beforeEscape', await h.state());
      await h.pressKey('Escape');
      const s3 = await h.state();
      h.note('afterEscape', s3);
      assert.equal(s3.current, '0');
      assert.equal(s3.history, '');
    },
  },
  {
    name: 'R10.1-键盘Delete清除当前输入等价于CE按钮',
    run: async (h) => {
      await h.typeKeys('12+34');
      h.note('before', await h.state());
      await h.pressKey('Delete');
      const afterKey = await h.state();
      h.note('afterDeleteKey', afterKey);
      await h.typeKeys('12+34');
      h.note('beforeCE', await h.state());
      await h.click('CE');
      const afterClick = await h.state();
      h.note('afterCEButton', afterClick);
      assert.equal(
        afterKey.current,
        afterClick.current,
        `Delete 键结果 ${JSON.stringify(afterKey.current)} 与 CE 按钮结果 ${JSON.stringify(afterClick.current)} 不一致`
      );
    },
  },

  // 幂运算键 ^
  {
    name: 'R10.1-键盘^键应输入幂运算-2^3应得8',
    run: async (h) => {
      await h.pressKey('2');
      await h.pressKey('^');
      const afterCaret = await h.state();
      h.note('afterCaret', afterCaret);
      await h.pressKey('3');
      const expr = await h.state();
      h.note('expr', expr);
      await h.pressKey('Enter');
      const res = await h.state();
      h.note('result', res);
      assertNumeric(res.current, 8);
    },
  },
  {
    name: 'R10.1-键盘^键行为应与点击x^y按钮一致',
    run: async (h) => {
      await h.click('2');
      await h.click('x^y');
      const clickState = await h.state();
      h.note('afterClickXy', clickState);
      await h.click('AC');
      h.note('afterAC', await h.state());
      await h.pressKey('2');
      await h.pressKey('^');
      const keyState = await h.state();
      h.note('afterKeyCaret', keyState);
      assert.equal(
        keyState.current,
        clickState.current,
        `^ 键显示 ${JSON.stringify(keyState.current)}，x^y 按钮显示 ${JSON.stringify(clickState.current)}`
      );
      assert.equal(
        keyState.history,
        clickState.history,
        `^ 键 history ${JSON.stringify(keyState.history)}，x^y 按钮 history ${JSON.stringify(clickState.history)}`
      );
    },
  },

  // 科学函数键
  keyResultTest('R10.1-键盘s键应输入sin-求sin(30)=0.5', 's', '30', 0.5),
  keyResultTest('R10.1-键盘c键应输入cos-求cos(60)=0.5', 'c', '60', 0.5),
  keyResultTest('R10.1-键盘t键应输入tan-求tan(45)=1', 't', '45', 1),
  keyResultTest('R10.1-键盘l键应输入log-求log(100)=2', 'l', '100', 2),
  keyResultTest('R10.1-键盘n键应输入ln-求ln(1)=0', 'n', '1', 0),
  keyResultTest('R10.1-键盘r键应输入√-求√9=3', 'r', '9', 3),

  // 阶乘与绝对值
  keyEquivalenceTest('R10.1-键盘f键应等价于n!按钮', { key: 'f', btn: 'n!', prefix: '5' }),
  keyEquivalenceTest('R10.1-键盘a键应等价于|x|按钮', { key: 'a', btn: '|x|', prefix: '5' }),

  // 常数
  keyEquivalenceTest('R10.1-键盘p键应等价于π按钮', { key: 'p', btn: 'π' }),
  keyEquivalenceTest('R10.1-键盘E键应等价于e按钮', { key: 'E', btn: 'e' }),

  // 模式切换键盘入口
  {
    name: 'R10.1-模式切换应有键盘入口',
    run: async (h) => {
      await h.click('AC');
      const before = await h.state();
      h.note('before', before);
      const candidates = ['m', 'M', 'd', 'D', 'g', 'G', 'w', 'W'];
      const tried = [];
      let switched = false;
      for (const k of candidates) {
        await h.pressKey(k);
        const s = await h.state();
        tried.push({ key: k, mode: s.mode, current: s.current });
        if (s.mode !== before.mode) {
          switched = true;
          break;
        }
      }
      h.note('attempts', tried);
      const after = await h.state();
      h.note('after', after);
      assert.ok(
        switched,
        `尝试按键 ${candidates.join(', ')} 后模式仍为 ${JSON.stringify(after.mode)}，未提供模式切换的键盘入口`
      );
    },
  },

  // 键盘映射的界面提示 / 帮助文档
  {
    name: 'R10.1-界面应有键盘映射提示或帮助文档',
    run: async (h) => {
      const info = await h.page.evaluate(() => {
        const text = document.body.innerText || '';
        const attrs = Array.from(document.querySelectorAll('*'))
          .map((el) =>
            [
              el.getAttribute('title'),
              el.getAttribute('aria-label'),
              el.getAttribute('data-key'),
              el.getAttribute('placeholder'),
            ]
              .filter(Boolean)
              .join(' ')
          )
          .filter(Boolean)
          .join(' | ');
        return { text, attrs };
      });
      h.note('pageText', info.text);
      h.note('hintAttributes', info.attrs);
      const combined = `${info.text}\n${info.attrs}`;
      const hasHint = /快捷键|键盘|keyboard|shortcut/i.test(combined);
      assert.ok(
        hasHint,
        '页面可见文本与元素属性中均未出现任何键盘快捷键/键盘映射提示或帮助入口'
      );
    },
  },

  // ==================== R11.1 显示区布局 ====================
  {
    name: 'R11.1-长数字输入不应撑高显示区或推动按钮区',
    run: async (h) => {
      const before = await measureLayout(h, 'before');
      const style = await readDisplayStyle(h);
      h.note('displayStyle', style);
      for (const ch of '1234567890'.repeat(6)) await h.click(ch);
      const st = await h.state();
      h.note('current', st.current);
      h.note('currentLength', st.current.length);
      const after = await measureLayout(h, 'after');
      assert.ok(
        Math.abs(after.display.height - before.display.height) <= 1,
        `显示区高度从 ${before.display.height}px 扩张到 ${after.display.height}px（输入 ${st.current.length} 位数字）`
      );
      assert.ok(
        Math.abs(after.buttons.y - before.buttons.y) <= 1,
        `按钮区纵向位置从 ${before.buttons.y}px 变为 ${after.buttons.y}px`
      );
    },
  },
  {
    name: 'R11.1-长表达式输入不应撑高显示区或推动按钮区',
    run: async (h) => {
      const before = await measureLayout(h, 'before');
      for (let i = 0; i < 20; i++) {
        await h.click('1');
        await h.click('+');
      }
      await h.click('1');
      const st = await h.state();
      h.note('current', st.current);
      h.note('currentLength', st.current.length);
      const after = await measureLayout(h, 'after');
      assert.ok(
        Math.abs(after.display.height - before.display.height) <= 1,
        `显示区高度从 ${before.display.height}px 扩张到 ${after.display.height}px（表达式长度 ${st.current.length}）`
      );
      assert.ok(
        Math.abs(after.buttons.y - before.buttons.y) <= 1,
        `按钮区纵向位置从 ${before.buttons.y}px 变为 ${after.buttons.y}px`
      );
    },
  },
  {
    name: 'R11.1-长历史记录不应撑高显示区或推动按钮区',
    run: async (h) => {
      const before = await measureLayout(h, 'before');
      for (const ch of '9876543210'.repeat(6)) await h.click(ch);
      const expr = await h.state();
      h.note('expr', expr.current);
      await h.click('=');
      const res = await h.state();
      h.note('afterEquals', res);
      h.note('historyLength', res.history.length);
      const after = await measureLayout(h, 'after');
      assert.ok(
        Math.abs(after.display.height - before.display.height) <= 1,
        `显示区高度从 ${before.display.height}px 扩张到 ${after.display.height}px（历史长度 ${res.history.length}）`
      );
      assert.ok(
        Math.abs(after.buttons.y - before.buttons.y) <= 1,
        `按钮区纵向位置从 ${before.buttons.y}px 变为 ${after.buttons.y}px`
      );
    },
  },
  {
    name: 'R11.1-长表达式求值产生长历史后显示区仍应稳定',
    run: async (h) => {
      const before = await measureLayout(h, 'before');
      for (let i = 0; i < 12; i++) {
        await h.click('9');
        await h.click('+');
      }
      await h.click('9');
      await h.click('=');
      const res = await h.state();
      h.note('afterEquals', res);
      h.note('historyLength', res.history.length);
      const after = await measureLayout(h, 'after');
      assert.ok(
        Math.abs(after.display.height - before.display.height) <= 1,
        `显示区高度从 ${before.display.height}px 扩张到 ${after.display.height}px（历史 "${res.history}" 长度 ${res.history.length}）`
      );
      assert.ok(
        Math.abs(after.buttons.y - before.buttons.y) <= 1,
        `按钮区纵向位置从 ${before.buttons.y}px 变为 ${after.buttons.y}px`
      );
    },
  },
];
