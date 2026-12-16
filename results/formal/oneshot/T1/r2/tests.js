const assert = require('node:assert/strict');

function toNumber(display) {
  const v = Number(display);
  return Number.isFinite(v) ? v : null;
}

function expectApprox(display, expected, tol, label) {
  const v = toNumber(display);
  assert.ok(
    v !== null,
    `${label}: 显示区内容为 "${display}"，不是数值，期望 ≈ ${expected}`
  );
  assert.ok(
    Math.abs(v - expected) <= tol,
    `${label}: 期望 ≈ ${expected}，实际显示 "${display}"`
  );
}

module.exports = [
  // ================= R2.1 运算符优先级与结合性 =================
  {
    name: 'R2.1_乘除优先于加减',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '×', '4', '=']);
      const s = await h.state();
      h.note('2+3×4', s);
      assert.equal(s.current, '14', `2+3×4 期望 14，实际 ${s.current}`);
    },
  },
  {
    name: 'R2.1_乘法优先于加法',
    run: async (h) => {
      await h.clickMany(['2', '×', '3', '+', '4', '=']);
      const s = await h.state();
      h.note('2×3+4', s);
      assert.equal(s.current, '10', `2×3+4 期望 10，实际 ${s.current}`);
    },
  },
  {
    name: 'R2.1_减法后除法先算',
    run: async (h) => {
      await h.clickMany(['1', '0', '-', '4', '÷', '2', '=']);
      const s = await h.state();
      h.note('10-4÷2', s);
      assert.equal(s.current, '8', `10-4÷2 期望 8，实际 ${s.current}`);
    },
  },
  {
    name: 'R2.1_乘方优先于乘法',
    run: async (h) => {
      await h.clickMany(['2', '×', '3', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('2×3^2', s);
      assert.equal(s.current, '18', `2×3^2 期望 18，实际 ${s.current}`);
    },
  },
  {
    name: 'R2.1_乘方右结合',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '3', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('2^3^2', s);
      assert.equal(s.current, '512', `2^3^2 按右结合应为 512，实际 ${s.current}`);
    },
  },
  {
    name: 'R2.1_同级左结合_连续减法',
    run: async (h) => {
      await h.clickMany(['1', '0', '-', '3', '-', '2', '=']);
      const s = await h.state();
      h.note('10-3-2', s);
      assert.equal(s.current, '5', `10-3-2 期望 5，实际 ${s.current}`);
    },
  },
  {
    name: 'R2.1_同级左结合_连续除法',
    run: async (h) => {
      await h.clickMany(['8', '÷', '4', '÷', '2', '=']);
      const s = await h.state();
      h.note('8÷4÷2', s);
      assert.equal(s.current, '1', `8÷4÷2 期望 1，实际 ${s.current}`);
    },
  },
  {
    name: 'R2.1_同级左结合_乘除混合',
    run: async (h) => {
      await h.clickMany(['1', '0', '÷', '2', '×', '5', '=']);
      const s = await h.state();
      h.note('10÷2×5', s);
      assert.equal(s.current, '25', `10÷2×5 期望 25，实际 ${s.current}`);
    },
  },

  // ================= R2.3 括号 =================
  {
    name: 'R2.3_括号改变优先级',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', ')', '×', '4', '=']);
      const s = await h.state();
      h.note('(2+3)×4', s);
      assert.equal(s.current, '20', `(2+3)×4 期望 20，实际 ${s.current}`);
    },
  },
  {
    name: 'R2.3_嵌套括号求值',
    run: async (h) => {
      await h.clickMany([
        '(', '(', '2', '+', '3', ')', '×', '(', '4', '+', '1', ')', ')', '=',
      ]);
      const s = await h.state();
      h.note('((2+3)×(4+1))', s);
      assert.equal(s.current, '25', `((2+3)×(4+1)) 期望 25，实际 ${s.current}`);
    },
  },
  {
    name: 'R2.3_数字后括号不破坏优先级',
    run: async (h) => {
      await h.clickMany(['2', '×', '(', '3', '+', '4', ')', '=']);
      const s = await h.state();
      h.note('2×(3+4)', s);
      assert.equal(s.current, '14', `2×(3+4) 期望 14，实际 ${s.current}`);
    },
  },
  {
    name: 'R2.3_括号内结果参与乘方',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', ')', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('(2+3)^2', s);
      assert.equal(s.current, '25', `(2+3)^2 期望 25，实际 ${s.current}`);
    },
  },
  {
    name: 'R2.3_括号作为幂指数',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '(', '1', '+', '1', ')', '=']);
      const s = await h.state();
      h.note('2^(1+1)', s);
      assert.equal(s.current, '4', `2^(1+1) 期望 4，实际 ${s.current}`);
    },
  },
  {
    name: 'R2.3_括号不匹配不应给出数值结果',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', '=']);
      const s = await h.state();
      h.note('(2+3 未闭合按 =', s);
      assert.equal(s.current, '错误', `括号未闭合应显示错误，实际 ${s.current}`);
    },
  },

  // ================= R2.4 结果再次按等号 =================
  {
    name: 'R2.4_普通结果再次等号保持稳定',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const s1 = await h.state();
      h.note('首次 =', s1);
      await h.click('=');
      const s2 = await h.state();
      h.note('第二次 =', s2);
      await h.click('=');
      const s3 = await h.state();
      h.note('第三次 =', s3);
      assert.equal(s2.current, '5', `再次按 = 应保持 5，实际 ${s2.current}`);
      assert.equal(s3.current, '5', `第三次按 = 应保持 5，实际 ${s3.current}`);
    },
  },
  {
    name: 'R2.4_小数结果再次等号保持稳定',
    run: async (h) => {
      await h.clickMany(['0', '.', '1', '+', '0', '.', '2', '=']);
      const s1 = await h.state();
      h.note('0.1+0.2', s1);
      await h.click('=');
      const s2 = await h.state();
      h.note('再次 =', s2);
      assert.equal(s2.current, s1.current, `再次按 = 应保持 ${s1.current}，实际 ${s2.current}`);
    },
  },
  {
    name: 'R2.4_科学计数法大数结果再次等号保持稳定',
    run: async (h) => {
      await h.clickMany(['1', '0', 'x^y', '1', '6', '=']);
      const s1 = await h.state();
      h.note('10^16 =', s1);
      assert.equal(s1.current, '1.000000e+16', `10^16 结果应为科学计数法 1.000000e+16，实际 ${s1.current}`);
      await h.click('=');
      const s2 = await h.state();
      h.note('科学计数法结果再次 =', s2);
      assert.equal(s2.current, s1.current, `科学计数法结果再次按 = 应保持 ${s1.current}，实际 ${s2.current}`);
    },
  },
  {
    name: 'R2.4_科学计数法结果再次等号_2的60次方',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '6', '0', '=']);
      const s1 = await h.state();
      h.note('2^60 =', s1);
      assert.ok(/e\+\d+/.test(s1.current), `2^60 应以科学计数法显示，实际 ${s1.current}`);
      await h.click('=');
      const s2 = await h.state();
      h.note('2^60 结果再次 =', s2);
      assert.equal(s2.current, s1.current, `再次按 = 应保持 ${s1.current}，实际 ${s2.current}`);
    },
  },

  // ================= R2.2 连续运算 =================
  {
    name: 'R2.2_等号后加法连续运算',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const s1 = await h.state();
      h.note('第一步 2+3=', s1);
      assert.equal(s1.current, '5', `2+3 应先得 5，实际 ${s1.current}`);
      await h.clickMany(['+', '4', '=']);
      const s2 = await h.state();
      h.note('等号后连续运算 5+4', s2);
      assert.equal(s2.current, '9', `以 5 为左操作数继续 5+4 应得 9，实际 ${s2.current}`);
    },
  },
  {
    name: 'R2.2_等号后乘法连续运算',
    run: async (h) => {
      await h.clickMany(['1', '0', '÷', '2', '=']);
      const s1 = await h.state();
      h.note('第一步 10÷2=', s1);
      assert.equal(s1.current, '5', `10÷2 应先得 5，实际 ${s1.current}`);
      await h.clickMany(['×', '3', '=']);
      const s2 = await h.state();
      h.note('等号后连续运算 5×3', s2);
      assert.equal(s2.current, '15', `以 5 为左操作数继续 5×3 应得 15，实际 ${s2.current}`);
    },
  },
  {
    name: 'R2.2_等号后减法连续运算',
    run: async (h) => {
      await h.clickMany(['9', '-', '4', '=']);
      const s1 = await h.state();
      h.note('第一步 9-4=', s1);
      assert.equal(s1.current, '5', `9-4 应先得 5，实际 ${s1.current}`);
      await h.clickMany(['-', '2', '=']);
      const s2 = await h.state();
      h.note('等号后连续运算 5-2', s2);
      assert.equal(s2.current, '3', `以 5 为左操作数继续 5-2 应得 3，实际 ${s2.current}`);
    },
  },
  {
    name: 'R2.2_对照_清除后新算式正常求值',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      await h.click('AC');
      await h.clickMany(['4', '×', '5', '=']);
      const s = await h.state();
      h.note('AC 后 4×5', s);
      assert.equal(s.current, '20', `AC 后新算式 4×5 应得 20，实际 ${s.current}`);
    },
  },

  // ================= R4.1 隐式乘法（对照组：显式乘号） =================
  {
    name: 'R4.1_对照_显式乘号_2乘π',
    run: async (h) => {
      await h.clickMany(['2', '×', 'π', '=']);
      const s = await h.state();
      h.note('2×π', s);
      expectApprox(s.current, 2 * Math.PI, 1e-6, '2×π');
    },
  },
  {
    name: 'R4.1_对照_显式乘号_2乘sin30',
    run: async (h) => {
      await h.clickMany(['2', '×', 'sin', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('2×sin(30)', s);
      expectApprox(s.current, 1, 1e-6, '2×sin(30)');
    },
  },
  {
    name: 'R4.1_对照_显式乘号_5乘√9',
    run: async (h) => {
      await h.clickMany(['5', '×', '√', '9', ')', '=']);
      const s = await h.state();
      h.note('5×√(9)', s);
      expectApprox(s.current, 15, 1e-6, '5×√(9)');
    },
  },
  {
    name: 'R4.1_对照_显式乘号_2乘括号3加1',
    run: async (h) => {
      await h.clickMany(['2', '×', '(', '3', '+', '1', ')', '=']);
      const s = await h.state();
      h.note('2×(3+1)', s);
      assert.equal(s.current, '8', `2×(3+1) 期望 8，实际 ${s.current}`);
    },
  },

  // ================= R4.1 隐式乘法（省略乘号） =================
  {
    name: 'R4.1_数字与π隐式乘法',
    run: async (h) => {
      await h.clickMany(['2', 'π', '=']);
      const s = await h.state();
      h.note('2π', s);
      expectApprox(s.current, 2 * Math.PI, 1e-6, '2π');
    },
  },
  {
    name: 'R4.1_数字与e隐式乘法',
    run: async (h) => {
      await h.clickMany(['2', 'e', '=']);
      const s = await h.state();
      h.note('2e', s);
      expectApprox(s.current, 2 * Math.E, 1e-6, '2e');
    },
  },
  {
    name: 'R4.1_数字与括号隐式乘法',
    run: async (h) => {
      await h.clickMany(['2', '(', '3', '+', '1', ')', '=']);
      const s = await h.state();
      h.note('2(3+1)', s);
      expectApprox(s.current, 8, 1e-6, '2(3+1)');
    },
  },
  {
    name: 'R4.1_右括号后接数字隐式乘法',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', ')', '4', '=']);
      const s = await h.state();
      h.note('(2+3)4', s);
      expectApprox(s.current, 20, 1e-6, '(2+3)4');
    },
  },
  {
    name: 'R4.1_数字与函数隐式乘法',
    run: async (h) => {
      await h.clickMany(['2', 'sin', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('2sin(30)', s);
      expectApprox(s.current, 1, 1e-6, '2sin(30)');
    },
  },
  {
    name: 'R4.1_数字与根号隐式乘法',
    run: async (h) => {
      await h.clickMany(['5', '√', '9', ')', '=']);
      const s = await h.state();
      h.note('5√9', s);
      expectApprox(s.current, 15, 1e-6, '5√(9)');
    },
  },
];
