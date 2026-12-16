const assert = require('node:assert/strict');

const TWO_PI = 2 * Math.PI; // 6.283185307179586
const TWO_E = 2 * Math.E;   // 5.43656365691809

function toNum(text) {
  return Number(String(text).trim());
}

// 允许显示层小数截断带来的相对误差
function near(text, expected, rel = 1e-6) {
  const v = toNum(text);
  if (!Number.isFinite(v)) return false;
  return Math.abs(v - expected) <= rel * Math.max(1, Math.abs(expected));
}

module.exports = [
  // ==================== R2.1 优先级与结合性 ====================
  {
    name: 'R2.1 乘法优先于加法：2+3×4 应为 14',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '×', '4', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '14');
    },
  },
  {
    name: 'R2.1 括号改变优先级：(2+3)×4 应为 20',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', ')', '×', '4', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '20');
    },
  },
  {
    name: 'R2.1 减法与除法左结合：10-4-3=3 且 8÷4÷2=1',
    run: async (h) => {
      await h.clickMany(['1', '0', '-', '4', '-', '3', '=']);
      let s = await h.state();
      h.note('10-4-3', s);
      assert.equal(s.current, '3');
      await h.click('AC');
      await h.clickMany(['8', '÷', '4', '÷', '2', '=']);
      s = await h.state();
      h.note('8÷4÷2', s);
      assert.equal(s.current, '1');
    },
  },
  {
    name: 'R2.1 幂运算右结合且优先于乘除：2^3^2=512 且 2×3^2=18',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '3', 'x^y', '2', '=']);
      let s = await h.state();
      h.note('2^3^2', s);
      assert.equal(s.current, '512');
      await h.click('AC');
      await h.clickMany(['2', '×', '3', 'x^y', '2', '=']);
      s = await h.state();
      h.note('2×3^2', s);
      assert.equal(s.current, '18');
    },
  },
  {
    name: 'R2.1 同级混合与幂优先：1÷2×4=2 且 2+3^2=11',
    run: async (h) => {
      await h.clickMany(['1', '÷', '2', '×', '4', '=']);
      let s = await h.state();
      h.note('1÷2×4', s);
      assert.equal(s.current, '2');
      await h.click('AC');
      await h.clickMany(['2', '+', '3', 'x^y', '2', '=']);
      s = await h.state();
      h.note('2+3^2', s);
      assert.equal(s.current, '11');
    },
  },

  // ==================== R2.3 括号与嵌套 ====================
  {
    name: 'R2.3 嵌套括号：2×(3+(4+1)) 应为 16',
    run: async (h) => {
      await h.clickMany(['2', '×', '(', '3', '+', '(', '4', '+', '1', ')', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '16');
    },
  },
  {
    name: 'R2.3 嵌套括号与除法：((10-2)÷(2+2)) 应为 2',
    run: async (h) => {
      await h.clickMany(['(', '(', '1', '0', '-', '2', ')', '÷', '(', '2', '+', '2', ')', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '2');
    },
  },
  {
    name: 'R2.3 括号与幂：(2+3)^2 应为 25',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', ')', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '25');
    },
  },

  // ==================== R2.2 连续运算 ====================
  {
    name: 'R2.2 连续运算（加）：2+3= 后按 + 4 = 应为 9',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      let s = await h.state();
      h.note('after-first-equals', s);
      assert.equal(s.current, '5');
      await h.click('+');
      s = await h.state();
      h.note('after-plus', s);
      await h.click('4');
      s = await h.state();
      h.note('after-new-operand', s);
      await h.click('=');
      s = await h.state();
      h.note('final-state', s);
      assert.equal(s.current, '9');
    },
  },
  {
    name: 'R2.2 连续运算（乘）：2+3= 后按 × 2 = 应为 10',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      let s = await h.state();
      h.note('after-first-equals', s);
      assert.equal(s.current, '5');
      await h.click('×');
      await h.click('2');
      s = await h.state();
      h.note('after-operator-and-operand', s);
      await h.click('=');
      s = await h.state();
      h.note('final-state', s);
      assert.equal(s.current, '10');
    },
  },
  {
    name: 'R2.2 连续运算（除）：6×7= 后按 ÷ 6 = 应为 7',
    run: async (h) => {
      await h.clickMany(['6', '×', '7', '=']);
      let s = await h.state();
      h.note('after-first-equals', s);
      assert.equal(s.current, '42');
      await h.click('÷');
      await h.click('6');
      s = await h.state();
      h.note('after-operator-and-operand', s);
      await h.click('=');
      s = await h.state();
      h.note('final-state', s);
      assert.equal(s.current, '7');
    },
  },
  {
    name: 'R2.2 连续运算（多位数操作数）：2+3= 后按 + 1 0 = 应为 15',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      let s = await h.state();
      h.note('after-first-equals', s);
      assert.equal(s.current, '5');
      await h.click('+');
      await h.clickMany(['1', '0']);
      s = await h.state();
      h.note('after-operator-and-operand', s);
      await h.click('=');
      s = await h.state();
      h.note('final-state', s);
      assert.equal(s.current, '15');
    },
  },

  // ==================== R2.4 结果再次按等号的稳定性 ====================
  {
    name: 'R2.4 整数结果反复按等号保持不变：2+3=5 后再按 = 仍为 5',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      let s = await h.state();
      h.note('after-first-equals', s);
      assert.equal(s.current, '5');
      for (let i = 1; i <= 3; i++) {
        await h.click('=');
        s = await h.state();
        h.note('after-extra-equals-' + i, s);
        assert.equal(s.current, '5');
      }
    },
  },
  {
    name: 'R2.4 小数结果反复按等号保持不变：1÷4=0.25 后再按 = 仍为 0.25',
    run: async (h) => {
      await h.clickMany(['1', '÷', '4', '=']);
      let s = await h.state();
      h.note('after-first-equals', s);
      assert.equal(s.current, '0.25');
      for (let i = 1; i <= 2; i++) {
        await h.click('=');
        s = await h.state();
        h.note('after-extra-equals-' + i, s);
        assert.equal(s.current, '0.25');
      }
    },
  },
  {
    name: 'R2.4 大数科学计数法结果再次按等号应保持不变（2^100=1.267651e+30）',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '1', '0', '0', '=']);
      let s = await h.state();
      h.note('after-first-equals', s);
      const first = s.current;
      assert.ok(near(first, Math.pow(2, 100), 1e-4), '首次结果应约为 2^100，实际：' + first);
      await h.click('=');
      s = await h.state();
      h.note('after-second-equals', s);
      assert.equal(s.current, first, '再次按 = 应保持科学计数法结果不变');
    },
  },
  {
    name: 'R2.4 小数科学计数法结果再次按等号应保持不变（1÷10^11=1.000000e-11）',
    run: async (h) => {
      await h.clickMany(['1', '÷', '1', '0', 'x^y', '1', '1', '=']);
      let s = await h.state();
      h.note('after-first-equals', s);
      const first = s.current;
      assert.ok(near(first, 1e-11, 1e-4), '首次结果应约为 1e-11，实际：' + first);
      await h.click('=');
      s = await h.state();
      h.note('after-second-equals', s);
      assert.equal(s.current, first, '再次按 = 应保持科学计数法结果不变');
    },
  },

  // ==================== R4.1 隐式乘法（常数） ====================
  {
    name: 'R4.1 隐式乘法 2π 应等于 2×π',
    run: async (h) => {
      await h.clickMany(['2', 'π', '=']);
      const s = await h.state();
      h.note('state', s);
      h.note('expected', TWO_PI);
      assert.ok(near(s.current, TWO_PI), '2π 应约等于 ' + TWO_PI + '，实际 ' + s.current);
    },
  },
  {
    name: 'R4.1 隐式乘法 π2 应等于 2×π',
    run: async (h) => {
      await h.clickMany(['π', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      h.note('expected', TWO_PI);
      assert.ok(near(s.current, TWO_PI), 'π2 应约等于 ' + TWO_PI + '，实际 ' + s.current);
    },
  },
  {
    name: 'R4.1 隐式乘法 e2 应等于 2×e',
    run: async (h) => {
      await h.clickMany(['e', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      h.note('expected', TWO_E);
      assert.ok(near(s.current, TWO_E), 'e2 应约等于 ' + TWO_E + '，实际 ' + s.current);
    },
  },

  // ==================== R4.1 隐式乘法（括号） ====================
  {
    name: 'R4.1 隐式乘法 2(3+1) 应为 8',
    run: async (h) => {
      await h.clickMany(['2', '(', '3', '+', '1', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '8');
    },
  },
  {
    name: 'R4.1 隐式乘法 2(3) 应为 6',
    run: async (h) => {
      await h.clickMany(['2', '(', '3', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '6');
    },
  },
  {
    name: 'R4.1 隐式乘法 (2)(3) 应为 6',
    run: async (h) => {
      await h.clickMany(['(', '2', ')', '(', '3', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '6');
    },
  },
  {
    name: 'R4.1 隐式乘法 (2+1)3 应为 9',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '1', ')', '3', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '9');
    },
  },

  // ==================== R4.1 隐式乘法（函数/根号） ====================
  {
    name: 'R4.1 隐式乘法 2sin(30) 应为 1（角度模式）',
    run: async (h) => {
      const before = await h.state();
      h.note('mode-before', before);
      await h.clickMany(['2', 'sin', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.ok(near(s.current, 1), '2sin(30) 在角度模式下应为 1，实际 ' + s.current);
    },
  },
  {
    name: 'R4.1 隐式乘法 5√9 应为 15',
    run: async (h) => {
      await h.clickMany(['5', '√', '9', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.ok(near(s.current, 15), '5√9 应为 15，实际 ' + s.current);
    },
  },

  // ==================== 对照组：等价表达式的显式乘法 ====================
  {
    name: 'R4.1 对照组：显式乘法 2×π ≈ 6.283185307',
    run: async (h) => {
      await h.clickMany(['2', '×', 'π', '=']);
      const s = await h.state();
      h.note('state', s);
      h.note('expected', TWO_PI);
      assert.ok(near(s.current, TWO_PI), '2×π 应约等于 ' + TWO_PI + '，实际 ' + s.current);
    },
  },
  {
    name: 'R4.1 对照组：显式乘法 2×(3+1)=8',
    run: async (h) => {
      await h.clickMany(['2', '×', '(', '3', '+', '1', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '8');
    },
  },
  {
    name: 'R4.1 对照组：显式乘法 2×sin(30)=1',
    run: async (h) => {
      await h.clickMany(['2', '×', 'sin', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.ok(near(s.current, 1), '2×sin(30) 应约为 1，实际 ' + s.current);
    },
  },
  {
    name: 'R4.1 对照组：显式乘法 5×√9=15',
    run: async (h) => {
      await h.clickMany(['5', '×', '√', '9', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.ok(near(s.current, 15), '5×√9 应为 15，实际 ' + s.current);
    },
  },
];
