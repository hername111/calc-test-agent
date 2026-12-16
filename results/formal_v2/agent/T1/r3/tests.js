const assert = require('node:assert/strict');

// 数值近似比较工具
function toNum(s) {
  return Number(String(s).trim());
}
function approx(actual, expected, tol = 1e-6) {
  const a = toNum(actual);
  assert.ok(Number.isFinite(a), `显示值不是有限数值: "${actual}"`);
  assert.ok(Math.abs(a - expected) <= tol * Math.max(1, Math.abs(expected)),
    `期望约 ${expected}，实际 "${actual}"`);
}

module.exports = [
  // ---------------- R2.1 基本优先级与结合性 ----------------
  {
    name: 'R2.1 乘法优先于加法 2+3×4=14',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '×', '4', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '14');
    },
  },
  {
    name: 'R2.1 幂优先于加法 2+3^2=11',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '11');
    },
  },
  {
    name: 'R2.1 幂优先于乘法 2×3^2=18 且 2^3×2=16',
    run: async (h) => {
      await h.clickMany(['2', '×', '3', 'x^y', '2', '=']);
      const a = await h.state();
      h.note('2×3^2', a);
      assert.equal(a.current, '18');
      await h.click('AC');
      await h.clickMany(['2', 'x^y', '3', '×', '2', '=']);
      const b = await h.state();
      h.note('2^3×2', b);
      assert.equal(b.current, '16');
    },
  },
  {
    name: 'R2.1 括号与幂组合 (2+3)^2=25 且 (1+1)^3=8',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', ')', 'x^y', '2', '=']);
      const a = await h.state();
      h.note('(2+3)^2', a);
      assert.equal(a.current, '25');
      await h.click('AC');
      await h.clickMany(['(', '1', '+', '1', ')', 'x^y', '3', '=']);
      const b = await h.state();
      h.note('(1+1)^3', b);
      assert.equal(b.current, '8');
    },
  },
  {
    name: 'R2.1 加减左结合 10-3-2=5',
    run: async (h) => {
      await h.clickMany(['1', '0', '-', '3', '-', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '5');
    },
  },
  {
    name: 'R2.1 乘除左结合 12÷2÷3=2 与 8÷4×2=4',
    run: async (h) => {
      await h.clickMany(['1', '2', '÷', '2', '÷', '3', '=']);
      const a = await h.state();
      h.note('12÷2÷3', a);
      assert.equal(a.current, '2');
      await h.click('AC');
      await h.clickMany(['8', '÷', '4', '×', '2', '=']);
      const b = await h.state();
      h.note('8÷4×2', b);
      assert.equal(b.current, '4');
    },
  },
  {
    name: 'R2.1 混合四则 6÷2+3×4=15',
    run: async (h) => {
      await h.clickMany(['6', '÷', '2', '+', '3', '×', '4', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '15');
    },
  },
  {
    name: 'R2.1 幂右结合 2^3^2=512',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '3', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '512');
    },
  },

  // ---------------- R2.3 括号与嵌套 ----------------
  {
    name: 'R2.3 括号改变优先级 (2+3)×4=20 对比 2+3×4=14',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', ')', '×', '4', '=']);
      const a = await h.state();
      h.note('(2+3)×4', a);
      assert.equal(a.current, '20');
      await h.click('AC');
      await h.clickMany(['2', '+', '3', '×', '4', '=']);
      const b = await h.state();
      h.note('2+3×4', b);
      assert.equal(b.current, '14');
    },
  },
  {
    name: 'R2.3 嵌套括号 ((2+3)×(4-1))=15',
    run: async (h) => {
      await h.clickMany(['(', '(', '2', '+', '3', ')', '×', '(', '4', '-', '1', ')', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '15');
    },
  },
  {
    name: 'R2.3 三层嵌套 (((2+3)×2)-4)=6',
    run: async (h) => {
      await h.clickMany(['(', '(', '(', '2', '+', '3', ')', '×', '2', ')', '-', '4', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '6');
    },
  },
  {
    name: 'R2.3 括号作除数 12÷(3-1)=6',
    run: async (h) => {
      await h.clickMany(['1', '2', '÷', '(', '3', '-', '1', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '6');
    },
  },
  {
    name: 'R2.3 四层括号 ((((1+2))))=3',
    run: async (h) => {
      await h.clickMany(['(', '(', '(', '(', '1', '+', '2', ')', ')', ')', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '3');
    },
  },

  // ---------------- R2.2 连续运算 ----------------
  {
    name: 'R2.2 结果后按+输入新操作数 2+3=5 然后 +4 应为 9',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const first = await h.state();
      h.note('第一次计算', first);
      assert.equal(first.current, '5');
      await h.clickMany(['+', '4', '=']);
      const second = await h.state();
      h.note('连续运算后', second);
      assert.equal(second.current, '9');
    },
  },
  {
    name: 'R2.2 结果后按× 10÷2=5 然后 ×3 应为 15',
    run: async (h) => {
      await h.clickMany(['1', '0', '÷', '2', '=']);
      const first = await h.state();
      h.note('第一次计算', first);
      assert.equal(first.current, '5');
      await h.clickMany(['×', '3', '=']);
      const second = await h.state();
      h.note('连续运算后', second);
      assert.equal(second.current, '15');
    },
  },
  {
    name: 'R2.2 小数结果连续运算 1.5+1=2.5 然后 ×2 应为 5',
    run: async (h) => {
      await h.clickMany(['1', '.', '5', '+', '1', '=']);
      const first = await h.state();
      h.note('第一次计算', first);
      assert.equal(first.current, '2.5');
      await h.clickMany(['×', '2', '=']);
      const second = await h.state();
      h.note('连续运算后', second);
      assert.equal(second.current, '5');
    },
  },
  {
    name: 'R2.2 连续运算中再接多个运算符 1+2=3 然后 +3×2 应为 9',
    run: async (h) => {
      await h.clickMany(['1', '+', '2', '=']);
      const first = await h.state();
      h.note('第一次计算', first);
      assert.equal(first.current, '3');
      await h.clickMany(['+', '3', '×', '2', '=']);
      const second = await h.state();
      h.note('连续运算后', second);
      assert.equal(second.current, '9');
    },
  },
  {
    name: 'R2.2 结果后按×再接函数 4+2=6 然后 ×sin(30) 应为 3',
    run: async (h) => {
      await h.clickMany(['4', '+', '2', '=']);
      const first = await h.state();
      h.note('第一次计算', first);
      assert.equal(first.current, '6');
      await h.clickMany(['×', 'sin', '3', '0', ')', '=']);
      const second = await h.state();
      h.note('连续运算后', second);
      approx(second.current, 3, 1e-9);
    },
  },
  {
    name: 'R2.2 结果后减数字 9-4=5 然后 -2 应为 3',
    run: async (h) => {
      await h.clickMany(['9', '-', '4', '=']);
      const first = await h.state();
      h.note('第一次计算', first);
      assert.equal(first.current, '5');
      await h.clickMany(['-', '2', '=']);
      const second = await h.state();
      h.note('连续运算后', second);
      assert.equal(second.current, '3');
    },
  },
  {
    name: 'R2.2 多位数结果后除 12+3=15 然后 ÷5 应为 3',
    run: async (h) => {
      await h.clickMany(['1', '2', '+', '3', '=']);
      const first = await h.state();
      h.note('第一次计算', first);
      assert.equal(first.current, '15');
      await h.clickMany(['÷', '5', '=']);
      const second = await h.state();
      h.note('连续运算后', second);
      assert.equal(second.current, '3');
    },
  },
  {
    name: 'R2.2 结果后按幂 2+3=5 然后 x^y 2 应为 25',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const first = await h.state();
      h.note('第一次计算', first);
      assert.equal(first.current, '5');
      await h.clickMany(['x^y', '2', '=']);
      const second = await h.state();
      h.note('连续运算后', second);
      assert.equal(second.current, '25');
    },
  },
  {
    name: 'R2.2 幂结果后继续幂 5^2=25 然后 x^y 2 应为 625',
    run: async (h) => {
      await h.clickMany(['5', 'x^y', '2', '=']);
      const first = await h.state();
      h.note('第一次计算', first);
      assert.equal(first.current, '25');
      await h.clickMany(['x^y', '2', '=']);
      const second = await h.state();
      h.note('连续运算后', second);
      assert.equal(second.current, '625');
    },
  },

  // ---------------- R2.4 再次按等号 ----------------
  {
    name: 'R2.4 整数结果再次按=保持 5',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const first = await h.state();
      h.note('第一次=', first);
      assert.equal(first.current, '5');
      await h.click('=');
      const second = await h.state();
      h.note('第二次=', second);
      assert.equal(second.current, '5');
      await h.click('=');
      const third = await h.state();
      h.note('第三次=', third);
      assert.equal(third.current, '5');
    },
  },
  {
    name: 'R2.4 小数结果再次按=保持 0.3333333333',
    run: async (h) => {
      await h.clickMany(['1', '÷', '3', '=']);
      const first = await h.state();
      h.note('第一次=', first);
      await h.click('=');
      const second = await h.state();
      h.note('第二次=', second);
      assert.equal(second.current, first.current);
      assert.equal(second.current, '0.3333333333');
    },
  },
  {
    name: 'R2.4 科学计数法大数结果再次按=应保持 1.000000e+20',
    run: async (h) => {
      await h.clickMany(['1', '0', 'x^y', '2', '0', '=']);
      const first = await h.state();
      h.note('第一次=', first);
      assert.equal(first.current, '1.000000e+20');
      await h.click('=');
      const second = await h.state();
      h.note('第二次=', second);
      assert.equal(second.current, '1.000000e+20');
    },
  },
  {
    name: 'R2.4 科学计数法小数结果再次按=应保持 9.094947e-13',
    run: async (h) => {
      await h.clickMany(['1', '÷', '(', '2', 'x^y', '4', '0', ')', '=']);
      const first = await h.state();
      h.note('第一次=', first);
      assert.equal(first.current, '9.094947e-13');
      await h.click('=');
      const second = await h.state();
      h.note('第二次=', second);
      assert.equal(second.current, '9.094947e-13');
    },
  },

  // ---------------- R4.1 隐式乘法（含显式乘号对照组） ----------------
  {
    name: 'R4.1 对照组 2×π ≈ 6.2831853072',
    run: async (h) => {
      await h.clickMany(['2', '×', 'π', '=']);
      const s = await h.state();
      h.note('2×π', s);
      approx(s.current, 2 * Math.PI);
    },
  },
  {
    name: 'R4.1 隐式乘法 2π 应为 2×π ≈ 6.2831853072',
    run: async (h) => {
      await h.clickMany(['2', 'π', '=']);
      const s = await h.state();
      h.note('2π', s);
      approx(s.current, 2 * Math.PI);
    },
  },
  {
    name: 'R4.1 对照组 2×(3+1)=8',
    run: async (h) => {
      await h.clickMany(['2', '×', '(', '3', '+', '1', ')', '=']);
      const s = await h.state();
      h.note('2×(3+1)', s);
      assert.equal(s.current, '8');
    },
  },
  {
    name: 'R4.1 隐式乘法 2(3+1) 应为 8',
    run: async (h) => {
      await h.clickMany(['2', '(', '3', '+', '1', ')', '=']);
      const s = await h.state();
      h.note('2(3+1)', s);
      assert.equal(s.current, '8');
    },
  },
  {
    name: 'R4.1 对照组 2×sin(30)=1（角度模式）',
    run: async (h) => {
      await h.clickMany(['2', '×', 'sin', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('2×sin(30)', s);
      approx(s.current, 1, 1e-9);
    },
  },
  {
    name: 'R4.1 隐式乘法 2sin(30) 应为 1（角度模式）',
    run: async (h) => {
      await h.clickMany(['2', 'sin', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('2sin(30)', s);
      approx(s.current, 1, 1e-9);
    },
  },
  {
    name: 'R4.1 对照组 5×√(9)=15',
    run: async (h) => {
      await h.clickMany(['5', '×', '√', '9', ')', '=']);
      const s = await h.state();
      h.note('5×√(9)', s);
      assert.equal(s.current, '15');
    },
  },
  {
    name: 'R4.1 隐式乘法 5√9 应为 15',
    run: async (h) => {
      await h.clickMany(['5', '√', '9', ')', '=']);
      const s = await h.state();
      h.note('5√(9)', s);
      assert.equal(s.current, '15');
    },
  },
  {
    name: 'R4.1 隐式乘法 2e 应为 2×e ≈ 5.4365636569',
    run: async (h) => {
      await h.clickMany(['2', 'e', '=']);
      const s = await h.state();
      h.note('2e', s);
      approx(s.current, 2 * Math.E);
    },
  },
  {
    name: 'R4.1 隐式乘法 (2)(3) 应为 6',
    run: async (h) => {
      await h.clickMany(['(', '2', ')', '(', '3', ')', '=']);
      const s = await h.state();
      h.note('(2)(3)', s);
      assert.equal(s.current, '6');
    },
  },
  {
    name: 'R4.1 隐式乘法 π2 应为 π×2 ≈ 6.2831853072',
    run: async (h) => {
      await h.clickMany(['π', '2', '=']);
      const s = await h.state();
      h.note('π2', s);
      approx(s.current, 2 * Math.PI);
    },
  },
  {
    name: 'R4.1 隐式乘法 π(2)=2π ≈ 6.2831853072',
    run: async (h) => {
      await h.clickMany(['π', '(', '2', ')', '=']);
      const s = await h.state();
      h.note('π(2)', s);
      approx(s.current, 2 * Math.PI);
    },
  },
  {
    name: 'R4.1 隐式乘法 函数调用作左操作数 sin(30)2 应为 1',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', ')', '2', '=']);
      const s = await h.state();
      h.note('sin(30)2', s);
      approx(s.current, 1, 1e-9);
    },
  },
  {
    name: 'R4.1 隐式乘法 函数调用相邻 sin(30)cos(60) 应为 0.25',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', ')', 'cos', '6', '0', ')', '=']);
      const s = await h.state();
      h.note('sin(30)cos(60)', s);
      approx(s.current, 0.25, 1e-9);
    },
  },
];
