
const assert = require('node:assert/strict');

const ERR = /错误|Error/;

module.exports = [
  // ---------- R8.1 AC ----------
  {
    name: 'R8.1 AC 清除当前值与历史回到初始状态',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const afterCalc = await h.state();
      h.note('afterCalc', afterCalc);
      assert.equal(afterCalc.current, '5');
      await h.click('AC');
      const s = await h.state();
      h.note('afterAC', s);
      assert.equal(s.current, '0', 'AC 后 current 应回到 0');
      assert.equal(s.history, '', 'AC 后 history 应被清空');
    },
  },
  {
    name: 'R8.1 AC 清除待处理运算',
    run: async (h) => {
      await h.clickMany(['5', '+']);
      const pending = await h.state();
      h.note('pending', pending);
      await h.click('AC');
      const s = await h.state();
      h.note('afterAC', s);
      assert.equal(s.current, '0');
      assert.equal(s.history, '');
      await h.clickMany(['7', '+', '1', '=']);
      const r = await h.state();
      h.note('afterNewCalc', r);
      assert.equal(r.current, '8', 'AC 之后应能开始全新计算');
    },
  },

  // ---------- R8.2 CE ----------
  {
    name: 'R8.2 CE 只清除当前操作数并保留前面的运算 5+3 CE 4',
    run: async (h) => {
      await h.clickMany(['5', '+', '3']);
      h.note('beforeCE', await h.state());
      await h.click('CE');
      h.note('afterCE', await h.state());
      await h.click('4');
      h.note('afterTyping4', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('afterEquals', s);
      assert.equal(s.current, '9', 'CE 后应保留 5 + 并继续完成 5 + 4 = 9，实际 ' + JSON.stringify(s));
    },
  },
  {
    name: 'R8.2 CE 多位数操作数 12+34 CE 5 =',
    run: async (h) => {
      await h.clickMany(['1', '2', '+', '3', '4']);
      h.note('beforeCE', await h.state());
      await h.click('CE');
      h.note('afterCE', await h.state());
      await h.clickMany(['5', '=']);
      const s = await h.state();
      h.note('afterEquals', s);
      assert.equal(s.current, '17', 'CE 后应得到 12 + 5 = 17，实际 ' + JSON.stringify(s));
    },
  },
  {
    name: 'R8.2 输入运算符后 CE 应保留左操作数 12+ CE 5 =',
    run: async (h) => {
      await h.clickMany(['1', '2', '+']);
      h.note('beforeCE', await h.state());
      await h.click('CE');
      h.note('afterCE', await h.state());
      await h.clickMany(['5', '=']);
      const s = await h.state();
      h.note('afterEquals', s);
      assert.equal(s.current, '17', 'CE 应保留 12 + 而只清空当前操作数，实际 ' + JSON.stringify(s));
    },
  },

  // ---------- R8.3 退格 ----------
  {
    name: 'R8.3 退格删除当前输入最后一个字符',
    run: async (h) => {
      await h.clickMany(['1', '2', '3']);
      h.note('beforeDel', await h.state());
      await h.click('⌫');
      const s1 = await h.state();
      h.note('afterDel1', s1);
      assert.equal(s1.current, '12');
      await h.click('⌫');
      const s2 = await h.state();
      h.note('afterDel2', s2);
      assert.equal(s2.current, '1');
    },
  },
  {
    name: 'R8.3 单字符与 0 状态退格安全回到 0',
    run: async (h) => {
      await h.clickMany(['7']);
      await h.click('⌫');
      const s1 = await h.state();
      h.note('afterDelSingle', s1);
      assert.equal(s1.current, '0');
      await h.click('⌫');
      const s2 = await h.state();
      h.note('afterDelZero', s2);
      assert.equal(s2.current, '0');
    },
  },
  {
    name: 'R8.3 连续退格后继续输入完成计算',
    run: async (h) => {
      await h.clickMany(['1', '2', '+', '3', '4']);
      h.note('start', await h.state());
      await h.click('⌫');
      h.note('del1', await h.state());
      await h.click('⌫');
      h.note('del2', await h.state());
      await h.clickMany(['5', '=']);
      const s = await h.state();
      h.note('afterEquals', s);
      assert.equal(s.current, '17', '连续退格删除 34 后输入 5 应得 12 + 5 = 17，实际 ' + JSON.stringify(s));
    },
  },
  {
    name: 'R8.3 结果后按退格回到 0',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      h.note('result', await h.state());
      await h.click('⌫');
      const s = await h.state();
      h.note('afterDel', s);
      assert.equal(s.current, '0', '单位数结果退格应回到 0，实际 ' + JSON.stringify(s));
    },
  },

  // ---------- R9.1 错误显示 ----------
  {
    name: 'R9.1 除数为零显示错误',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.match(s.current, ERR, '5 ÷ 0 应显示错误，实际 ' + JSON.stringify(s));
    },
  },
  {
    name: 'R9.1 负数开平方显示错误',
    run: async (h) => {
      await h.clickMany(['√', '-', '4', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.match(s.current, ERR, '√(-4) 应显示错误，实际 ' + JSON.stringify(s));
    },
  },
  {
    name: 'R9.1 对 0 取对数显示错误',
    run: async (h) => {
      await h.clickMany(['log', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.match(s.current, ERR, 'log(0) 应显示错误，实际 ' + JSON.stringify(s));
    },
  },
  {
    name: 'R9.1 对负数取对数显示错误',
    run: async (h) => {
      await h.clickMany(['log', '-', '5', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.match(s.current, ERR, 'log(-5) 应显示错误，实际 ' + JSON.stringify(s));
    },
  },
  {
    name: 'R9.1 缺少右括号显示错误',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.match(s.current, ERR, '(2 + 3 应显示错误，实际 ' + JSON.stringify(s));
    },
  },
  {
    name: 'R9.1 多余右括号显示错误',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.match(s.current, ERR, '2 + 3) 应显示错误，实际 ' + JSON.stringify(s));
    },
  },
  {
    name: 'R9.1 运算符后直接求值的语法非法输入显示错误',
    run: async (h) => {
      await h.clickMany(['2', '+', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.match(s.current, ERR, '2 + 后直接按 = 应显示错误，实际 ' + JSON.stringify(s));
    },
  },
  {
    name: 'R9.1 阶乘负数应显示错误',
    run: async (h) => {
      await h.clickMany(['n!', '-', '3', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.match(s.current, ERR, '(-3)! 应显示错误，实际 ' + JSON.stringify(s));
    },
  },
  {
    name: 'R9.1 阶乘非整数应显示错误而不是任意数值',
    run: async (h) => {
      await h.clickMany(['n!', '2', '.', '5', ')']);
      h.note('beforeEquals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('state', s);
      assert.match(s.current, ERR, '2.5! 属于阶乘定义域错误，应显示错误，实际 ' + JSON.stringify(s));
    },
  },

  // ---------- R9.2 错误提示可区分 ----------
  {
    name: 'R9.2 除零与定义域错误的提示应可区分',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const divZero = (await h.state()).current;
      await h.clickMany(['√', '-', '4', ')', '=']);
      const negSqrt = (await h.state()).current;
      h.note('messages', { divZero, negSqrt });
      assert.match(divZero, ERR);
      assert.match(negSqrt, ERR);
      assert.notEqual(negSqrt, divZero, '除零与负数开方给出完全相同的提示，无法区分原因: ' + JSON.stringify({ divZero, negSqrt }));
    },
  },

  // ---------- R9.3 错误后的恢复 ----------
  {
    name: 'R9.3 错误后按运算符历史区不得出现错误文本',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      h.note('errorState', await h.state());
      await h.click('+');
      const s = await h.state();
      h.note('afterPlus', s);
      assert.ok(!/错误/.test(s.history), '错误后按 + 不应把错误写入历史: ' + JSON.stringify(s));
      assert.ok(!/错误/.test(s.current), '错误后按 + 不应把错误留在当前表达式: ' + JSON.stringify(s));
    },
  },
  {
    name: 'R9.3 错误后输入运算符与数字应开始新的合法计算',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      h.note('errorState', await h.state());
      await h.clickMany(['+', '5']);
      const s = await h.state();
      h.note('afterPlus5', s);
      assert.ok(!/错误/.test(s.current), '错误不应被当作操作数拼接: ' + JSON.stringify(s));
    },
  },
  {
    name: 'R9.3 错误后直接输入数字可开始新计算',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      await h.clickMany(['6', '+', '4', '=']);
      const s = await h.state();
      h.note('newCalc', s);
      assert.equal(s.current, '10', '错误后输入 6+4= 应得到 10，实际 ' + JSON.stringify(s));
    },
  },
  {
    name: 'R9.3 错误后按函数按钮可开始新计算',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      await h.click('sin');
      h.note('afterSin', await h.state());
      await h.clickMany(['0', ')', '=']);
      const s = await h.state();
      h.note('newCalc', s);
      assert.equal(s.current, '0', '错误后 sin(0)= 应得到 0，实际 ' + JSON.stringify(s));
    },
  },
  {
    name: 'R9.3 错误态下退格与等号行为观察',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      h.note('errorState', await h.state());
      await h.click('⌫');
      h.note('afterBackspaceOnError', await h.state());
      await h.click('=');
      h.note('afterEquals', await h.state());
      // 探索性观察，不做硬断言
      assert.ok(true);
    },
  },

  // ---------- R9.4 错误提示保持 ----------
  {
    name: 'R9.4 错误提示应保持到用户下一次按键',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const s0 = await h.state();
      h.note('atError', s0);
      assert.match(s0.current, ERR);
      await h.wait(2500);
      const s1 = await h.state();
      h.note('after2500ms', s1);
      assert.match(s1.current, ERR, '用户未做任何操作，错误提示却被自动清空: ' + JSON.stringify(s1));
    },
  },
  {
    name: 'R9.4 错误后开始的新计算结果不应被延迟清空',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      await h.clickMany(['6', '+', '4', '=']);
      const s1 = await h.state();
      h.note('newCalc', s1);
      assert.equal(s1.current, '10');
      await h.wait(2500);
      const s2 = await h.state();
      h.note('afterWait', s2);
      assert.equal(s2.current, '10', '错误后开始的新计算结果被自动清空: ' + JSON.stringify(s2));
    },
  },
];
