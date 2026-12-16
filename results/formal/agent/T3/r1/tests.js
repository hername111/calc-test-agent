const assert = require('node:assert/strict');

module.exports = [
  // ---------------- R8.1 AC ----------------
  {
    name: 'R8.1 AC 清除结果、历史与待处理运算',
    run: async (h) => {
      await h.clickMany(['5', '+', '3', '=']);
      let s = await h.state();
      h.note('after-equals', s);
      assert.equal(s.current, '8');
      assert.equal(s.history, '5 + 3');

      await h.click('AC');
      s = await h.state();
      h.note('after-AC', s);
      assert.equal(s.current, '0', 'AC 后显示应为 0');
      assert.equal(s.history, '', 'AC 后历史应清空');

      await h.clickMany(['2', '+', '2', '=']);
      s = await h.state();
      h.note('new-calc', s);
      assert.equal(s.current, '4');
      assert.equal(s.history, '2 + 2');
    },
  },
  {
    name: 'R8.1 AC 清除未完成表达式中的待处理运算',
    run: async (h) => {
      await h.clickMany(['5', '+', '3', '+']);
      h.note('pending', await h.state());
      await h.click('AC');
      const s = await h.state();
      h.note('after-AC', s);
      assert.equal(s.current, '0');
      assert.equal(s.history, '');
      await h.click('7');
      h.note('after-7', await h.state());
      await h.click('=');
      const s2 = await h.state();
      h.note('after-equals', s2);
      assert.equal(s2.current, '7', 'AC 后新输入应独立计算');
    },
  },
  {
    name: 'R8.1 AC 清除错误态回到初始状态',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      h.note('error-state', await h.state());
      await h.click('AC');
      const s = await h.state();
      h.note('after-AC', s);
      assert.equal(s.current, '0');
      assert.equal(s.history, '');
    },
  },

  // ---------------- R8.2 CE ----------------
  {
    name: 'R8.2 CE 后继续输入并完成原加法运算',
    run: async (h) => {
      await h.clickMany(['1', '2', '+', '3', '4']);
      h.note('before-CE', await h.state());
      await h.click('CE');
      h.note('after-CE', await h.state());
      await h.clickMany(['5', '=']);
      const s = await h.state();
      h.note('after-5-equals', s);
      assert.equal(s.current, '17', 'CE 只应清除当前操作数 34，应保留 "12 + "，继续输入 5 得 12+5=17');
    },
  },
  {
    name: 'R8.2 CE 后继续输入并完成原乘法运算',
    run: async (h) => {
      await h.clickMany(['9', '×', '7']);
      h.note('before-CE', await h.state());
      await h.click('CE');
      h.note('after-CE', await h.state());
      await h.clickMany(['2', '=']);
      const s = await h.state();
      h.note('after-2-equals', s);
      assert.equal(s.current, '18', '应保留 "9 × "，9×2=18');
    },
  },
  {
    name: 'R8.2 CE 应保留已输入的运算符文本',
    run: async (h) => {
      await h.clickMany(['1', '2', '+', '3', '4']);
      await h.click('CE');
      const s = await h.state();
      h.note('after-CE', s);
      assert.ok(/12\s*\+/.test(s.current),
        'CE 后 current 应仍包含已输入的 "12 + " 运算符与操作数，实际为 ' + JSON.stringify(s.current));
    },
  },
  {
    name: 'R8.2 键盘 Delete 等价于 CE（保留待处理运算）',
    run: async (h) => {
      await h.typeKeys('12+34');
      h.note('before', await h.state());
      await h.pressKey('Delete');
      h.note('after-Delete', await h.state());
      await h.typeKeys('5');
      await h.pressKey('Enter');
      const s = await h.state();
      h.note('after-enter', s);
      assert.equal(s.current, '17', '键盘 Delete 应只清当前操作数，12+5=17');
    },
  },

  // ---------------- R8.3 退格 ----------------
  {
    name: 'R8.3 连续退格逐个字符删除直至回到 0',
    run: async (h) => {
      await h.clickMany(['1', '2', '3']);
      h.note('start', await h.state());
      await h.click('⌫');
      let s = await h.state();
      h.note('del-1', s);
      assert.equal(s.current, '12');
      await h.click('⌫');
      s = await h.state();
      h.note('del-2', s);
      assert.equal(s.current, '1');
      await h.click('⌫');
      s = await h.state();
      h.note('del-3', s);
      assert.equal(s.current, '0', '只剩一个字符时退格应回到 0');
      await h.click('⌫');
      s = await h.state();
      h.note('del-4', s);
      assert.equal(s.current, '0', '空输入继续退格应安全留在 0');
    },
  },
  {
    name: 'R8.3 退格删除表达式末尾字符后可继续完成运算',
    run: async (h) => {
      await h.clickMany(['5', '+', '3']);
      h.note('before', await h.state());
      await h.click('⌫');
      const mid = await h.state();
      h.note('after-backspace', mid);
      assert.equal(mid.current.trimEnd(), '5 +', '退格应只删除最后一个字符 3');
      await h.clickMany(['4', '=']);
      const s = await h.state();
      h.note('after-equals', s);
      assert.equal(s.current, '9', '继续输入 4 后应得 5 + 4 = 9');
    },
  },
  {
    name: 'R8.3 键盘 Backspace 退格语义',
    run: async (h) => {
      await h.typeKeys('789');
      await h.pressKey('Backspace');
      let s = await h.state();
      h.note('del-1', s);
      assert.equal(s.current, '78');
      await h.pressKey('Backspace');
      await h.pressKey('Backspace');
      s = await h.state();
      h.note('del-3', s);
      assert.equal(s.current, '0');
    },
  },

  // ---------------- R9.1 错误显示 ----------------
  {
    name: 'R9.1 除数为零应显示错误而非 Infinity/NaN',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.ok(!/Infinity|NaN/i.test(s.current), '不得显示 Infinity/NaN');
      assert.equal(s.current, '错误');
    },
  },
  {
    name: 'R9.1 负数开平方应显示错误',
    run: async (h) => {
      await h.clickMany(['√', '-', '4', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.ok(!/NaN/i.test(s.current), '不得显示 NaN');
      assert.equal(s.current, '错误');
    },
  },
  {
    name: 'R9.1 对非正数取对数应显示错误',
    run: async (h) => {
      await h.clickMany(['ln', '0', ')', '=']);
      const s1 = await h.state();
      h.note('ln(0)', s1);
      assert.equal(s1.current, '错误', 'ln(0) 应显示错误');

      await h.click('AC');
      await h.clickMany(['log', '-', '5', ')', '=']);
      const s2 = await h.state();
      h.note('log(-5)', s2);
      assert.ok(!/NaN|Infinity/i.test(s2.current), '不得显示 NaN');
      assert.equal(s2.current, '错误', 'log(-5) 应显示错误');
    },
  },
  {
    name: 'R9.1 括号不匹配应显示错误',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', '=']);
      let s = await h.state();
      h.note('missing-close', s);
      assert.equal(s.current, '错误', '缺少右括号应显示错误');

      await h.click('AC');
      await h.clickMany(['2', '+', '3', ')', '=']);
      s = await h.state();
      h.note('extra-close', s);
      assert.equal(s.current, '错误', '多余右括号应显示错误');
    },
  },
  {
    name: 'R9.1 不完整表达式（尾部悬挂运算符）应显示错误',
    run: async (h) => {
      await h.clickMany(['5', '+', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '错误');
    },
  },
  {
    name: 'R9.1 阶乘定义域错误（非整数）应显示错误',
    run: async (h) => {
      await h.clickMany(['n!', '2', '.', '5', ')', '=']);
      const s = await h.state();
      h.note('factorial(2.5)', s);
      assert.equal(s.current, '错误', '2.5! 无定义，应显示错误而不是任意数值');
    },
  },

  // ---------------- R9.2 错误原因区分 ----------------
  {
    name: 'R9.2 除零与定义域错误提示应可区分',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const divZero = await h.state();
      h.note('divide-by-zero', divZero);

      await h.click('AC');
      await h.clickMany(['√', '-', '4', ')', '=']);
      const domainErr = await h.state();
      h.note('sqrt-negative', domainErr);

      await h.click('AC');
      await h.clickMany(['(', '2', '+', '3', '=']);
      const parenErr = await h.state();
      h.note('paren-mismatch', parenErr);

      assert.notEqual(divZero.current, domainErr.current,
        '除零与定义域错误的提示文本应能区分，实际均为 ' + JSON.stringify(divZero.current));
      assert.notEqual(divZero.current, parenErr.current,
        '除零与括号不匹配的提示文本应能区分，实际均为 ' + JSON.stringify(divZero.current));
    },
  },

  // ---------------- R9.3 错误态恢复 ----------------
  {
    name: 'R9.3 错误后按数字应开始新的合法计算',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      const err = await h.state();
      h.note('error', err);
      assert.equal(err.current, '错误');

      await h.click('5');
      h.note('after-digit-5', await h.state());
      await h.clickMany(['+', '3', '=']);
      const s = await h.state();
      h.note('after-new-calc', s);
      assert.equal(s.current, '8', '错误后输入 5+3 应得 8');
      assert.equal(s.history, '5 + 3');
      assert.ok(!/错误/.test(s.current) && !/错误/.test(s.history), '新计算不应含"错误"字样');
    },
  },
  {
    name: 'R9.3 错误后按运算符再输入数字不得把错误当操作数',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      h.note('error', await h.state());
      await h.click('+');
      h.note('after-plus', await h.state());
      await h.click('2');
      const afterDigit = await h.state();
      h.note('after-digit-2', afterDigit);
      assert.ok(!/错误/.test(afterDigit.current),
        '"错误"不得被当作操作数，current 出现非法文本: ' + JSON.stringify(afterDigit.current));
      assert.ok(!/错误/.test(afterDigit.history),
        '历史区不得出现"错误2"/"错误 +"类文本，实际: ' + JSON.stringify(afterDigit.history));
    },
  },
  {
    name: 'R9.3 错误后按乘号继续输入不得产生"错误 *"历史',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      h.note('error', await h.state());
      await h.click('×');
      h.note('after-times', await h.state());
      await h.click('2');
      const afterDigit = await h.state();
      h.note('after-digit-2', afterDigit);
      assert.ok(!/错误/.test(afterDigit.history),
        '历史区不得出现"错误 *"/"错误2"类文本，实际: ' + JSON.stringify(afterDigit.history));
      assert.ok(!/错误/.test(afterDigit.current),
        'current 不得为 "错误2"，实际: ' + JSON.stringify(afterDigit.current));
    },
  },
  {
    name: 'R9.3 错误后输入的新内容在 2 秒后仍应保留',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      h.note('error', await h.state());
      await h.clickMany(['5', '+', '3', '=']);
      const s = await h.state();
      h.note('new-calc-immediate', s);
      assert.equal(s.current, '8');
      await h.wait(2400);
      const later = await h.state();
      h.note('new-calc-after-2.4s', later);
      assert.equal(later.current, '8', '错误后已开始的新计算不应被自动清除');
    },
  },

  // ---------------- R9.4 错误提示保持 ----------------
  {
    name: 'R9.4 错误提示在用户未操作时应保持显示',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      const s0 = await h.state();
      h.note('immediately', s0);
      assert.equal(s0.current, '错误');
      await h.wait(1200);
      h.note('after-1.2s', await h.state());
      await h.wait(1600);
      const s2 = await h.state();
      h.note('after-2.8s', s2);
      assert.equal(s2.current, '错误', '用户未按键时错误提示不应自动清空，实际为 ' + JSON.stringify(s2.current));
      assert.equal(s2.history, s0.history, '历史区不应被自动清空，实际为 ' + JSON.stringify(s2.history));
    },
  },
];
