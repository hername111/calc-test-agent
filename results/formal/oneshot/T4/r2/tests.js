const assert = require('node:assert/strict');

module.exports = [
  /* ==================== R10.1 键盘：数字与小数点 ==================== */
  {
    name: 'R10.1-键盘数字键输入',
    run: async (h) => {
      await h.typeKeys('1234567890');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '1234567890');
    },
  },
  {
    name: 'R10.1-键盘小数点和数字输入',
    run: async (h) => {
      await h.typeKeys('3.14');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '3.14');
    },
  },

  /* ==================== R10.1 键盘：四则运算与求值 ==================== */
  {
    name: 'R10.1-键盘加号与回车求值',
    run: async (h) => {
      await h.typeKeys('2+3');
      const before = await h.state();
      await h.pressKey('Enter');
      const after = await h.state();
      h.note('before', before);
      h.note('after', after);
      assert.equal(before.current, '2 + 3');
      assert.equal(after.current, '5');
    },
  },
  {
    name: 'R10.1-键盘减号与等号求值',
    run: async (h) => {
      await h.typeKeys('9-4');
      const before = await h.state();
      await h.pressKey('=');
      const after = await h.state();
      h.note('before', before);
      h.note('after', after);
      assert.equal(before.current, '9 - 4');
      assert.equal(after.current, '5');
    },
  },
  {
    name: 'R10.1-键盘乘号求值',
    run: async (h) => {
      await h.typeKeys('6*7');
      const before = await h.state();
      await h.pressKey('Enter');
      const after = await h.state();
      h.note('before', before);
      h.note('after', after);
      assert.ok(before.current.includes('*') || before.current.includes('×'), `按下 * 后 current=${JSON.stringify(before.current)}`);
      assert.equal(after.current, '42');
    },
  },
  {
    name: 'R10.1-键盘除号求值',
    run: async (h) => {
      await h.typeKeys('8/2');
      const before = await h.state();
      await h.pressKey('Enter');
      const after = await h.state();
      h.note('before', before);
      h.note('after', after);
      assert.ok(before.current.includes('/') || before.current.includes('÷'), `按下 / 后 current=${JSON.stringify(before.current)}`);
      assert.equal(after.current, '4');
    },
  },
  {
    name: 'R10.1-键盘括号输入与求值',
    run: async (h) => {
      await h.pressKey('(');
      const afterOpen = await h.state();
      await h.typeKeys('2+3)');
      const before = await h.state();
      await h.pressKey('Enter');
      const after = await h.state();
      h.note('afterOpen', afterOpen);
      h.note('before', before);
      h.note('after', after);
      assert.equal(afterOpen.current, '(');
      assert.equal(before.current, '(2 + 3)');
      assert.equal(after.current, '5');
    },
  },

  /* ==================== R10.1 键盘：幂运算 ==================== */
  {
    name: 'R10.1-键盘^输入幂',
    run: async (h) => {
      await h.typeKeys('2');
      await h.pressKey('^');
      await h.typeKeys('3');
      const afterInput = await h.state();
      await h.pressKey('Enter');
      const afterEquals = await h.state();
      h.note('afterInput', afterInput);
      h.note('afterEquals', afterEquals);
      assert.equal(afterInput.current, '2 ^ 3', '按下 ^ 未插入幂运算符，按键应与点击 x^y 按钮等价');
      assert.equal(afterEquals.current, '8');
    },
  },

  /* ==================== R10.1 键盘：科学函数映射 ==================== */
  {
    name: 'R10.1-键盘s输入sin',
    run: async (h) => {
      await h.pressKey('s');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, 'sin(');
    },
  },
  {
    name: 'R10.1-键盘c输入cos',
    run: async (h) => {
      await h.pressKey('c');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, 'cos(');
    },
  },
  {
    name: 'R10.1-键盘t输入tan',
    run: async (h) => {
      await h.pressKey('t');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, 'tan(');
    },
  },
  {
    name: 'R10.1-键盘l输入log',
    run: async (h) => {
      await h.pressKey('l');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, 'log(');
    },
  },
  {
    name: 'R10.1-键盘n输入ln',
    run: async (h) => {
      await h.pressKey('n');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, 'ln(');
    },
  },
  {
    name: 'R10.1-键盘r输入根号',
    run: async (h) => {
      await h.pressKey('r');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, 'sqrt(');
    },
  },
  {
    name: 'R10.1-键盘f输入阶乘',
    run: async (h) => {
      await h.pressKey('f');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, 'factorial(');
    },
  },
  {
    name: 'R10.1-键盘a输入绝对值',
    run: async (h) => {
      await h.pressKey('a');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, 'abs(');
    },
  },
  {
    name: 'R10.1-键盘s端到端求值sin(30)',
    run: async (h) => {
      await h.pressKey('s');
      await h.typeKeys('30');
      await h.pressKey(')');
      const before = await h.state();
      await h.pressKey('Enter');
      const after = await h.state();
      h.note('before', before);
      h.note('after', after);
      assert.equal(before.current, 'sin(30)');
      assert.equal(after.current, '0.5');
    },
  },

  /* ==================== R10.1 键盘：常数 ==================== */
  {
    name: 'R10.1-键盘p输入π',
    run: async (h) => {
      await h.pressKey('p');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, 'π');
    },
  },
  {
    name: 'R10.1-键盘E输入常数e',
    run: async (h) => {
      await h.pressKey('E');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, 'e');
    },
  },

  /* ==================== R10.1 键盘：清除/退格 ==================== */
  {
    name: 'R10.1-键盘Backspace退格',
    run: async (h) => {
      await h.typeKeys('123');
      const before = await h.state();
      await h.pressKey('Backspace');
      const after = await h.state();
      h.note('before', before);
      h.note('after', after);
      assert.equal(after.current, '12');
    },
  },
  {
    name: 'R10.1-键盘Escape清空',
    run: async (h) => {
      await h.typeKeys('12+3');
      const before = await h.state();
      await h.pressKey('Escape');
      const after = await h.state();
      h.note('before', before);
      h.note('after', after);
      assert.equal(after.current, '0');
      assert.equal(after.history, '');
    },
  },
  {
    name: 'R10.1-键盘Delete清除当前输入',
    run: async (h) => {
      await h.clickMany(['5', '+', '3']);
      const before = await h.state();
      await h.pressKey('Delete');
      const afterDelete = await h.state();
      h.note('before', before);
      h.note('afterDelete', afterDelete);
      await h.click('AC');
      await h.clickMany(['5', '+', '3']);
      await h.click('CE');
      const afterCE = await h.state();
      h.note('afterCE', afterCE);
      assert.equal(afterDelete.current, afterCE.current);
      assert.equal(afterDelete.history, afterCE.history);
    },
  },

  /* ==================== R10.1 键盘：模式切换入口与可发现性 ==================== */
  {
    name: 'R10.1-模式切换键盘入口',
    run: async (h) => {
      const initial = await h.state();
      const attempts = [];
      for (const k of ['m', 'M', 'd', 'D', 'g', 'G']) {
        await h.pressKey(k);
        const s = await h.state();
        attempts.push({ key: k, mode: s.mode, current: s.current });
      }
      h.note('initial', initial);
      h.note('attempts', attempts);
      const toggled = attempts.some((a) => a.mode !== initial.mode);
      h.note('toggled', toggled);
      assert.ok(toggled, '模式切换没有任何键盘入口，按键后模式指示未变化');
    },
  },
  {
    name: 'R10.1-键盘映射可发现性界面提示',
    run: async (h) => {
      const labels = await h.buttonLabels();
      const info = await h.page.evaluate(() => {
        const texts = [document.body.innerText];
        document.querySelectorAll('[title],[aria-label],[placeholder]').forEach((el) => {
          texts.push(el.getAttribute('title') || '');
          texts.push(el.getAttribute('aria-label') || '');
          texts.push(el.getAttribute('placeholder') || '');
        });
        return texts.join('\n');
      });
      h.note('buttonLabels', labels);
      h.note('pageText', info);
      const hasHint = /键盘|快捷键|shortcut|keyboard|帮助|help/i.test(info);
      h.note('hasHint', hasHint);
      assert.ok(hasHint, '界面上没有任何关于键盘键位映射的提示或帮助入口');
    },
  },

  /* ==================== R11.1 显示区布局稳定性 ==================== */
  {
    name: 'R11.1-长数字输入不扩展显示区',
    run: async (h) => {
      const d0 = await h.rect('.display');
      const b0 = await h.rect('.buttons');
      await h.typeKeys('9'.repeat(60));
      const s = await h.state();
      const d1 = await h.rect('.display');
      const b1 = await h.rect('.buttons');
      h.note('currentLength', s.current.length);
      h.note('displayBefore', d0);
      h.note('displayAfter', d1);
      h.note('buttonsBefore', b0);
      h.note('buttonsAfter', b1);
      assert.equal(s.current.length, 60, '长数字未被完整输入');
      assert.ok(
        d1.height <= d0.height + 1,
        `显示区高度由 ${d0.height}px 增至 ${d1.height}px`
      );
      assert.ok(
        Math.abs(b1.y - b0.y) <= 1,
        `按钮区顶部由 y=${b0.y} 移到 y=${b1.y}`
      );
    },
  },
  {
    name: 'R11.1-长表达式输入不扩展显示区',
    run: async (h) => {
      const d0 = await h.rect('.display');
      const b0 = await h.rect('.buttons');
      const clicks = [];
      for (let i = 0; i < 25; i++) {
        clicks.push('1');
        clicks.push('+');
      }
      await h.clickMany(clicks);
      const s = await h.state();
      const d1 = await h.rect('.display');
      const b1 = await h.rect('.buttons');
      h.note('currentLength', s.current.length);
      h.note('current', s.current);
      h.note('displayBefore', d0);
      h.note('displayAfter', d1);
      h.note('buttonsBefore', b0);
      h.note('buttonsAfter', b1);
      assert.ok(s.current.length > 80, '长表达式未成功输入');
      assert.ok(
        d1.height <= d0.height + 1,
        `显示区高度由 ${d0.height}px 增至 ${d1.height}px`
      );
      assert.ok(
        Math.abs(b1.y - b0.y) <= 1,
        `按钮区顶部由 y=${b0.y} 移到 y=${b1.y}`
      );
    },
  },
  {
    name: 'R11.1-长历史记录不扩展显示区',
    run: async (h) => {
      const d0 = await h.rect('.display');
      const b0 = await h.rect('.buttons');
      const clicks = [];
      for (let i = 0; i < 20; i++) {
        clicks.push('1');
        if (i < 19) clicks.push('+');
      }
      await h.clickMany(clicks);
      await h.click('=');
      await h.wait(100);
      const s = await h.state();
      const d1 = await h.rect('.display');
      const b1 = await h.rect('.buttons');
      h.note('historyLength', s.history.length);
      h.note('state', s);
      h.note('displayBefore', d0);
      h.note('displayAfter', d1);
      h.note('buttonsBefore', b0);
      h.note('buttonsAfter', b1);
      assert.ok(s.history.length > 60, '长历史记录未生成');
      assert.ok(
        d1.height <= d0.height + 1,
        `显示区高度由 ${d0.height}px 增至 ${d1.height}px`
      );
      assert.ok(
        Math.abs(b1.y - b0.y) <= 1,
        `按钮区顶部由 y=${b0.y} 移到 y=${b1.y}`
      );
    },
  },
];
