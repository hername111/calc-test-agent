const assert = require('node:assert/strict');

function toNumber(text) {
  return Number(String(text).trim().replace(/\s+/g, ''));
}

function assertApprox(actualText, expected, label) {
  const a = toNumber(actualText);
  assert.ok(
    Number.isFinite(a),
    label + ': 期望数值约 ' + expected + '，实际显示 "' + actualText + '"'
  );
  const tol = Math.max(1e-6, Math.abs(expected) * 1e-6);
  assert.ok(
    Math.abs(a - expected) <= tol,
    label + ': 期望约 ' + expected + '，实际显示 "' + actualText + '"'
  );
}

module.exports = [
  // ==================== R2.1 运算优先级与结合性 ====================
  {
    name: 'R2.1_加乘优先级_2+3×4',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '×', '4', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 14, '2+3×4 应为 14');
    },
  },
  {
    name: 'R2.1_四则混合优先级_2+3×4-6÷2',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '×', '4', '-', '6', '÷', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 11, '2+3×4-6÷2 应为 11');
    },
  },
  {
    name: 'R2.1_减法左结合_10-2-3',
    run: async (h) => {
      await h.clickMany(['1', '0', '-', '2', '-', '3', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 5, '10-2-3 应为 5（左结合）');
    },
  },
  {
    name: 'R2.1_除法乘法左结合_8÷2×4',
    run: async (h) => {
      await h.clickMany(['8', '÷', '2', '×', '4', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 16, '8÷2×4 应为 16（左结合）');
    },
  },
  {
    name: 'R2.1_幂优先于乘法_2×3^2',
    run: async (h) => {
      await h.clickMany(['2', '×', '3', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 18, '2×3^2 应为 18');
    },
  },
  {
    name: 'R2.1_幂右结合_2^3^2',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '3', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 512, '2^3^2 应为 512（幂右结合）');
    },
  },
  {
    name: 'R2.1_括号改变幂结合_(2^3)^2',
    run: async (h) => {
      await h.clickMany(['(', '2', 'x^y', '3', ')', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 64, '(2^3)^2 应为 64');
    },
  },
  {
    name: 'R2.1_括号提升加法优先级_2×(3+4)',
    run: async (h) => {
      await h.clickMany(['2', '×', '(', '3', '+', '4', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 14, '2×(3+4) 应为 14');
    },
  },
  {
    name: 'R2.1_括号提升加法优先级_(2+3)×4',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', ')', '×', '4', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 20, '(2+3)×4 应为 20');
    },
  },
  {
    name: 'R2.1_小数乘法_1.5×2',
    run: async (h) => {
      await h.clickMany(['1', '.', '5', '×', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 3, '1.5×2 应为 3');
    },
  },

  // ==================== R2.3 括号与嵌套括号 ====================
  {
    name: 'R2.3_嵌套括号_((2+3)×(4-1))',
    run: async (h) => {
      await h.clickMany(['(', '(', '2', '+', '3', ')', '×', '(', '4', '-', '1', ')', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 15, '((2+3)×(4-1)) 应为 15');
    },
  },
  {
    name: 'R2.3_三层嵌套括号_2×(3+(4×5))-1',
    run: async (h) => {
      await h.clickMany(['2', '×', '(', '3', '+', '(', '4', '×', '5', ')', ')', '-', '1', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 45, '2×(3+(4×5))-1 应为 45');
    },
  },
  {
    name: 'R2.3_嵌套括号含乘法_2×(3+(4+1)×2)',
    run: async (h) => {
      await h.clickMany(['2', '×', '(', '3', '+', '(', '4', '+', '1', ')', '×', '2', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 26, '2×(3+(4+1)×2) 应为 26');
    },
  },
  {
    name: 'R2.3_括号作幂指数_2^(3+1)',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '(', '3', '+', '1', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 16, '2^(3+1) 应为 16');
    },
  },

  // ==================== R2.2 连续运算 ====================
  {
    name: 'R2.2_连续加法_结果后+4',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const s1 = await h.state();
      h.note('after_first_equals', s1);
      assertApprox(s1.current, 5, '2+3 应为 5');
      await h.clickMany(['+', '4']);
      const s2 = await h.state();
      h.note('after_operator_and_operand', s2);
      await h.click('=');
      const s3 = await h.state();
      h.note('after_second_equals', s3);
      assertApprox(s3.current, 9, '结果后按 + 4 = 应为 5+4=9');
    },
  },
  {
    name: 'R2.2_连续乘法_结果后×2',
    run: async (h) => {
      await h.clickMany(['5', '×', '3', '=']);
      const s1 = await h.state();
      h.note('after_first_equals', s1);
      assertApprox(s1.current, 15, '5×3 应为 15');
      await h.clickMany(['×', '2']);
      const s2 = await h.state();
      h.note('after_operator_and_operand', s2);
      await h.click('=');
      const s3 = await h.state();
      h.note('after_second_equals', s3);
      assertApprox(s3.current, 30, '结果后按 × 2 = 应为 15×2=30');
    },
  },
  {
    name: 'R2.2_连续减法_结果后-2',
    run: async (h) => {
      await h.clickMany(['1', '0', '-', '4', '=']);
      const s1 = await h.state();
      h.note('after_first_equals', s1);
      assertApprox(s1.current, 6, '10-4 应为 6');
      await h.clickMany(['-', '2']);
      const s2 = await h.state();
      h.note('after_operator_and_operand', s2);
      await h.click('=');
      const s3 = await h.state();
      h.note('after_second_equals', s3);
      assertApprox(s3.current, 4, '结果后按 - 2 = 应为 6-2=4');
    },
  },
  {
    name: 'R2.2_连续除法_结果后÷2',
    run: async (h) => {
      await h.clickMany(['8', '÷', '2', '=']);
      const s1 = await h.state();
      h.note('after_first_equals', s1);
      assertApprox(s1.current, 4, '8÷2 应为 4');
      await h.clickMany(['÷', '2']);
      const s2 = await h.state();
      h.note('after_operator_and_operand', s2);
      await h.click('=');
      const s3 = await h.state();
      h.note('after_second_equals', s3);
      assertApprox(s3.current, 2, '结果后按 ÷ 2 = 应为 4÷2=2');
    },
  },
  {
    name: 'R2.2_括号结果后连续加法',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', ')', '×', '4', '=']);
      const s1 = await h.state();
      h.note('after_first_equals', s1);
      assertApprox(s1.current, 20, '(2+3)×4 应为 20');
      await h.clickMany(['+', '5']);
      const s2 = await h.state();
      h.note('after_operator_and_operand', s2);
      await h.click('=');
      const s3 = await h.state();
      h.note('after_second_equals', s3);
      assertApprox(s3.current, 25, '结果后按 + 5 = 应为 20+5=25');
    },
  },
  {
    name: 'R2.2_连续幂_结果后^2',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '3', '=']);
      const s1 = await h.state();
      h.note('after_first_equals', s1);
      assertApprox(s1.current, 8, '2^3 应为 8');
      await h.clickMany(['x^y', '2']);
      const s2 = await h.state();
      h.note('after_operator_and_operand', s2);
      await h.click('=');
      const s3 = await h.state();
      h.note('after_second_equals', s3);
      assertApprox(s3.current, 64, '结果后按 ^ 2 = 应为 8^2=64');
    },
  },
  {
    name: 'R2.2_结果后接函数操作数_5+sin(30)',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const s1 = await h.state();
      h.note('after_first_equals', s1);
      assertApprox(s1.current, 5, '2+3 应为 5');
      await h.clickMany(['+', 'sin', '3', '0', ')']);
      const s2 = await h.state();
      h.note('after_operator_and_operand', s2);
      await h.click('=');
      const s3 = await h.state();
      h.note('after_second_equals', s3);
      assertApprox(s3.current, 5.5, '结果后按 + sin(30) = 应为 5+0.5=5.5（角度模式）');
    },
  },

  // ==================== R2.4 结果后再次按等号 ====================
  {
    name: 'R2.4_整数结果重复按等号保持_2+3',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const s1 = await h.state();
      h.note('after_first_equals', s1);
      assertApprox(s1.current, 5, '2+3 应为 5');
      await h.click('=');
      const s2 = await h.state();
      h.note('after_second_equals', s2);
      await h.click('=');
      const s3 = await h.state();
      h.note('after_third_equals', s3);
      assert.equal(s2.current, '5', '第二次按 = 应保持 5');
      assert.equal(s3.current, '5', '第三次按 = 应保持 5');
    },
  },
  {
    name: 'R2.4_小数结果重复按等号保持_1÷3',
    run: async (h) => {
      await h.clickMany(['1', '÷', '3', '=']);
      const s1 = await h.state();
      h.note('after_first_equals', s1);
      assertApprox(s1.current, 1 / 3, '1÷3 应为 0.3333...');
      await h.click('=');
      const s2 = await h.state();
      h.note('after_second_equals', s2);
      assert.equal(s2.current, s1.current, '重复按 = 应保持同一结果');
    },
  },
  {
    name: 'R2.4_函数结果重复按等号保持_sin(30)',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', ')', '=']);
      const s1 = await h.state();
      h.note('after_first_equals', s1);
      assertApprox(s1.current, 0.5, 'sin(30)（角度模式）应为 0.5');
      await h.click('=');
      const s2 = await h.state();
      h.note('after_second_equals', s2);
      assert.equal(s2.current, s1.current, '重复按 = 应保持 0.5');
    },
  },
  {
    name: 'R2.4_科学计数法大数结果重复按等号保持_2^100',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '1', '0', '0', '=']);
      const s1 = await h.state();
      h.note('after_first_equals', s1);
      assert.equal(s1.current, '1.267651e+30', '2^100 应以科学计数法显示为 1.267651e+30');
      await h.click('=');
      const s2 = await h.state();
      h.note('after_second_equals', s2);
      assert.equal(s2.current, s1.current, '科学计数法结果再次按 = 应保持不变');
    },
  },
  {
    name: 'R2.4_科学计数法小数结果重复按等号保持_1÷100000000000',
    run: async (h) => {
      await h.clickMany(['1', '÷', ...'100000000000', '=']);
      const s1 = await h.state();
      h.note('after_first_equals', s1);
      assert.ok(/e-11/.test(s1.current), '1÷10^11 应以科学计数法显示，实际 "' + s1.current + '"');
      await h.click('=');
      const s2 = await h.state();
      h.note('after_second_equals', s2);
      assert.equal(s2.current, s1.current, '科学计数法结果再次按 = 应保持不变');
    },
  },

  // ==================== R4.1 隐式乘法（数字/常数/函数/括号相邻） ====================
  {
    name: 'R4.1_隐式乘法_2π',
    run: async (h) => {
      await h.clickMany(['2', 'π', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 2 * Math.PI, '2π 应为 2×π ≈ 6.2831853072');
    },
  },
  {
    name: 'R4.1_隐式乘法_2e',
    run: async (h) => {
      await h.clickMany(['2', 'e', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 2 * Math.E, '2e 应为 2×e ≈ 5.4365636569');
    },
  },
  {
    name: 'R4.1_隐式乘法_2(3+1)',
    run: async (h) => {
      await h.clickMany(['2', '(', '3', '+', '1', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 8, '2(3+1) 应为 8');
    },
  },
  {
    name: 'R4.1_隐式乘法_(2+3)(4-1)',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', ')', '(', '4', '-', '1', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 15, '(2+3)(4-1) 应为 15');
    },
  },
  {
    name: 'R4.1_隐式乘法_2sin(30)',
    run: async (h) => {
      await h.clickMany(['2', 'sin', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 1, '2sin(30)（角度模式）应为 2×0.5=1');
    },
  },
  {
    name: 'R4.1_隐式乘法_5√9',
    run: async (h) => {
      await h.clickMany(['5', '√', '9', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 15, '5√9 应为 5×3=15');
    },
  },
  {
    name: 'R4.1_隐式乘法_3log(100)',
    run: async (h) => {
      await h.clickMany(['3', 'log', '1', '0', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 6, '3log(100) 应为 3×2=6');
    },
  },
  {
    name: 'R4.1_隐式乘法_π(2)',
    run: async (h) => {
      await h.clickMany(['π', '(', '2', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 2 * Math.PI, 'π(2) 应为 π×2 ≈ 6.2831853072');
    },
  },
  {
    name: 'R4.1_隐式乘法_(1+1)π',
    run: async (h) => {
      await h.clickMany(['(', '1', '+', '1', ')', 'π', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 2 * Math.PI, '(1+1)π 应为 2×π ≈ 6.2831853072');
    },
  },

  // ==================== R4.1 等价对照组（显式乘号） ====================
  {
    name: 'R4.1_对照组_显式乘号_2×(3+1)',
    run: async (h) => {
      await h.clickMany(['2', '×', '(', '3', '+', '1', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 8, '2×(3+1) 应为 8');
    },
  },
  {
    name: 'R4.1_对照组_显式乘号_2×sin(30)',
    run: async (h) => {
      await h.clickMany(['2', '×', 'sin', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 1, '2×sin(30)（角度模式）应为 1');
    },
  },
  {
    name: 'R4.1_对照组_显式乘号_2×π',
    run: async (h) => {
      await h.clickMany(['2', '×', 'π', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 2 * Math.PI, '2×π 应为 2×π ≈ 6.2831853072');
    },
  },
  {
    name: 'R4.1_对照组_显式乘号_5×√9',
    run: async (h) => {
      await h.clickMany(['5', '×', '√', '9', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertApprox(s.current, 15, '5×√9 应为 15');
    },
  },
];
