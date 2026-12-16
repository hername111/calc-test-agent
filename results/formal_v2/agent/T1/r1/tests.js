const assert = require('node:assert/strict');

function expectNum(actualStr, expected, label) {
  const v = parseFloat(actualStr);
  if (!Number.isFinite(v)) {
    assert.fail(`${label}: 期望 ${expected}，实际显示 '${actualStr}'（非数值）`);
  }
  const tol = 1e-6 * Math.max(1, Math.abs(expected));
  assert.ok(
    Math.abs(v - expected) <= tol,
    `${label}: 期望 ${expected}，实际显示 '${actualStr}'`
  );
}

module.exports = [
  // ---------------- R2.1 常规优先级与结合性 ----------------
  {
    name: 'R2.1 乘优先于加: 2+3×4',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '×', '4', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 14, '2+3×4');
    },
  },
  {
    name: 'R2.1 幂优先于乘: 2×3^2',
    run: async (h) => {
      await h.clickMany(['2', '×', '3', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 18, '2×3^2');
    },
  },
  {
    name: 'R2.1 幂右结合: 2^3^2',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '3', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 512, '2^3^2');
    },
  },
  {
    name: 'R2.1 减法左结合: 10-2-3',
    run: async (h) => {
      await h.clickMany(['1', '0', '-', '2', '-', '3', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 5, '10-2-3');
    },
  },
  {
    name: 'R2.1 除法左结合: 100÷5÷2',
    run: async (h) => {
      await h.clickMany(['1', '0', '0', '÷', '5', '÷', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 10, '100÷5÷2');
    },
  },
  {
    name: 'R2.1 乘除同级左结合: 8÷4×2',
    run: async (h) => {
      await h.clickMany(['8', '÷', '4', '×', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 4, '8÷4×2');
    },
  },
  {
    name: 'R2.1 混合优先级: 2+3×4-6÷3',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '×', '4', '-', '6', '÷', '3', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 12, '2+3×4-6÷3');
    },
  },
  {
    name: 'R2.1 括号内优先级: 2×(3+4×2)',
    run: async (h) => {
      await h.clickMany(['2', '×', '(', '3', '+', '4', '×', '2', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 22, '2×(3+4×2)');
    },
  },

  // ---------------- R2.2 连续运算 ----------------
  {
    name: 'R2.2 结果后接加法: 2+3= 然后 +6=',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const first = await h.state();
      h.note('first', first);
      await h.clickMany(['+', '6', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 11, '5+6 连续运算');
    },
  },
  {
    name: 'R2.2 结果后接乘法: 6×7= 然后 +8=',
    run: async (h) => {
      await h.clickMany(['6', '×', '7', '=']);
      const first = await h.state();
      h.note('first', first);
      await h.clickMany(['+', '8', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 50, '42+8 连续运算');
    },
  },
  {
    name: 'R2.2 结果后接小数运算: 1.5+2.5= 然后 ×3=',
    run: async (h) => {
      await h.clickMany(['1', '.', '5', '+', '2', '.', '5', '=']);
      const first = await h.state();
      h.note('first', first);
      await h.clickMany(['×', '3', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 12, '4×3 连续运算（小数输入）');
    },
  },
  {
    name: 'R2.2 结果后接常数运算: 2+3= 然后 ×π=',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const first = await h.state();
      h.note('first', first);
      await h.clickMany(['×', 'π', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 5 * Math.PI, '5×π 连续运算');
    },
  },
  {
    name: 'R2.2 对照(不按等号连续输入): 2+3+6=',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '+', '6', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 11, '2+3+6');
    },
  },

  // ---------------- R2.3 括号与嵌套括号 ----------------
  {
    name: 'R2.3 括号改变优先级: (2+3)×4',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', ')', '×', '4', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 20, '(2+3)×4');
    },
  },
  {
    name: 'R2.3 嵌套括号: 2×(3+(4-1))',
    run: async (h) => {
      await h.clickMany(['2', '×', '(', '3', '+', '(', '4', '-', '1', ')', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 12, '2×(3+(4-1))');
    },
  },
  {
    name: 'R2.3 三层嵌套括号: (((1+2)×3)+4)×2',
    run: async (h) => {
      await h.clickMany([
        '(', '(', '(', '1', '+', '2', ')', '×', '3', ')', '+', '4', ')', '×', '2', '=',
      ]);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 26, '(((1+2)×3)+4)×2');
    },
  },
  {
    name: 'R2.3 并列括号: (2+3)×(4+1)',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', ')', '×', '(', '4', '+', '1', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 25, '(2+3)×(4+1)');
    },
  },

  // ---------------- R2.4 结果后再次按等号 ----------------
  {
    name: 'R2.4 整数结果重复等号: 2+3= = =',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const s1 = await h.state();
      h.note('s1', s1);
      assert.equal(s1.current, '5');
      await h.click('=');
      const s2 = await h.state();
      h.note('s2', s2);
      assert.equal(s2.current, '5', `第二次按=后显示 '${s2.current}'`);
      await h.click('=');
      const s3 = await h.state();
      h.note('s3', s3);
      assert.equal(s3.current, '5', `第三次按=后显示 '${s3.current}'`);
    },
  },
  {
    name: 'R2.4 小数结果重复等号: 1÷8= =',
    run: async (h) => {
      await h.clickMany(['1', '÷', '8', '=']);
      const s1 = await h.state();
      h.note('s1', s1);
      assert.equal(s1.current, '0.125');
      await h.click('=');
      const s2 = await h.state();
      h.note('s2', s2);
      assert.equal(s2.current, '0.125', `再次按=后显示 '${s2.current}'`);
    },
  },
  {
    name: 'R2.4 负数结果重复等号: 3-8= =',
    run: async (h) => {
      await h.clickMany(['3', '-', '8', '=']);
      const s1 = await h.state();
      h.note('s1', s1);
      assert.equal(s1.current, '-5');
      await h.click('=');
      const s2 = await h.state();
      h.note('s2', s2);
      assert.equal(s2.current, '-5', `再次按=后显示 '${s2.current}'`);
    },
  },
  {
    name: 'R2.4 科学计数法结果重复等号: 99999999×99999999= =',
    run: async (h) => {
      await h.clickMany([
        '9', '9', '9', '9', '9', '9', '9', '9',
        '×',
        '9', '9', '9', '9', '9', '9', '9', '9',
        '=',
      ]);
      const s1 = await h.state();
      h.note('s1', s1);
      assert.equal(s1.current, '1.000000e+16');
      await h.click('=');
      const s2 = await h.state();
      h.note('s2', s2);
      assert.equal(s2.current, s1.current, `再次按=后显示 '${s2.current}'（历史 '${s2.history}'）`);
    },
  },
  {
    name: 'R2.4 极小值结果重复等号: 1÷1000000000= =',
    run: async (h) => {
      await h.clickMany([
        '1', '÷', '1', '0', '0', '0', '0', '0', '0', '0', '0', '0', '=',
      ]);
      const s1 = await h.state();
      h.note('s1', s1);
      assert.equal(s1.current, '1e-9');
      await h.click('=');
      const s2 = await h.state();
      h.note('s2', s2);
      assert.equal(s2.current, s1.current, `再次按=后显示 '${s2.current}'（历史 '${s2.history}'）`);
    },
  },

  // ---------------- R4.1 隐式乘法 ----------------
  {
    name: 'R4.1 数字与π隐式乘法: 2π',
    run: async (h) => {
      await h.clickMany(['2', 'π', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 2 * Math.PI, '2π');
    },
  },
  {
    name: 'R4.1 数字与e隐式乘法: 2e',
    run: async (h) => {
      await h.clickMany(['2', 'e', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 2 * Math.E, '2e');
    },
  },
  {
    name: 'R4.1 数字与括号隐式乘法: 2(3+1)',
    run: async (h) => {
      await h.clickMany(['2', '(', '3', '+', '1', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 8, '2(3+1)');
    },
  },
  {
    name: 'R4.1 数字与函数隐式乘法: 2sin(30)',
    run: async (h) => {
      await h.clickMany(['2', 'sin', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 1, '2sin(30)');
    },
  },
  {
    name: 'R4.1 数字与根号隐式乘法: 5√9',
    run: async (h) => {
      await h.clickMany(['5', '√', '9', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 15, '5√9');
    },
  },
  {
    name: 'R4.1 括号与常数隐式乘法: (2+1)π',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '1', ')', 'π', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 3 * Math.PI, '(2+1)π');
    },
  },
  {
    name: 'R4.1 常数后接数字隐式乘法: π2',
    run: async (h) => {
      await h.clickMany(['π', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 2 * Math.PI, 'π2');
    },
  },
  {
    name: 'R4.1 函数调用后接数字隐式乘法: sin(30)2',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', ')', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 1, 'sin(30)2');
    },
  },
  {
    name: 'R4.1 并列括号隐式乘法: (1+1)(2+2)',
    run: async (h) => {
      await h.clickMany(['(', '1', '+', '1', ')', '(', '2', '+', '2', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 8, '(1+1)(2+2)');
    },
  },
  {
    name: 'R4.1 数字与单括号隐式乘法: 2(3)',
    run: async (h) => {
      await h.clickMany(['2', '(', '3', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 6, '2(3)');
    },
  },

  // ---------------- R4.1 等价对照组（显式乘号） ----------------
  {
    name: 'R4.1 对照 显式 2×π',
    run: async (h) => {
      await h.clickMany(['2', '×', 'π', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 2 * Math.PI, '2×π');
    },
  },
  {
    name: 'R4.1 对照 显式 2×(3+1)',
    run: async (h) => {
      await h.clickMany(['2', '×', '(', '3', '+', '1', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 8, '2×(3+1)');
    },
  },
  {
    name: 'R4.1 对照 显式 2×sin(30)',
    run: async (h) => {
      await h.clickMany(['2', '×', 'sin', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 1, '2×sin(30)');
    },
  },
  {
    name: 'R4.1 对照 显式 5×√9',
    run: async (h) => {
      await h.clickMany(['5', '×', '√', '9', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNum(s.current, 15, '5×√9');
    },
  },
];
