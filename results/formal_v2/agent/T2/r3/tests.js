const assert = require('node:assert/strict');

const D = (deg) => (deg * Math.PI) / 180;

function close(actual, expected, tol = 1e-8) {
  const v = parseFloat(actual);
  assert.ok(Number.isFinite(v), `显示值应为数值，实际显示 "${actual}"`);
  const scale = Math.max(1, Math.abs(expected));
  assert.ok(
    Math.abs(v - expected) <= tol * scale,
    `期望 ≈ ${expected}（相对容差 ${tol}），实际显示 "${actual}"`
  );
}

function err(actual) {
  assert.ok(
    typeof actual === 'string' && actual.includes('错误'),
    `期望出现错误提示，实际显示 "${actual}"`
  );
}

module.exports = [
  // ================= R3.1 科学函数（角度模式默认） =================
  {
    name: 'R3.1_sin_deg_30',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', ')']);
      h.note('beforeEq', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, 0.5);
    },
  },
  {
    name: 'R3.1_cos_deg_60',
    run: async (h) => {
      await h.clickMany(['cos', '6', '0', ')', '=']);
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, 0.5);
    },
  },
  {
    name: 'R3.1_tan_deg_45',
    run: async (h) => {
      await h.clickMany(['tan', '4', '5', ')', '=']);
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, 1);
    },
  },
  {
    name: 'R3.1_log_100_and_log_1',
    run: async (h) => {
      await h.clickMany(['log', '1', '0', '0', ')', '=']);
      let s = await h.state();
      h.note('log100', s);
      close(s.current, 2);
      await h.clickMany(['log', '1', ')', '=']);
      s = await h.state();
      h.note('log1', s);
      close(s.current, 0);
    },
  },
  {
    name: 'R3.1_ln_e_and_ln_1',
    run: async (h) => {
      await h.clickMany(['ln', 'e', ')', '=']);
      let s = await h.state();
      h.note('lnE', s);
      close(s.current, 1);
      await h.clickMany(['ln', '1', ')', '=']);
      s = await h.state();
      h.note('ln1', s);
      close(s.current, 0);
    },
  },
  {
    name: 'R3.1_sqrt_9_and_sqrt_0',
    run: async (h) => {
      await h.clickMany(['√', '9', ')', '=']);
      let s = await h.state();
      h.note('sqrt9', s);
      close(s.current, 3);
      await h.clickMany(['√', '0', ')', '=']);
      s = await h.state();
      h.note('sqrt0', s);
      close(s.current, 0);
    },
  },
  {
    name: 'R3.1_abs_negative_five',
    run: async (h) => {
      await h.clickMany(['|x|', '-', '5', ')']);
      h.note('beforeEq', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, 5);
    },
  },
  {
    name: 'R3.1_abs_of_subtraction',
    run: async (h) => {
      await h.clickMany(['|x|', '2', '-', '7', ')', '=']);
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, 5);
    },
  },
  {
    name: 'R3.1_log_domain_zero',
    run: async (h) => {
      await h.clickMany(['log', '0', ')', '=']);
      const s = await h.state();
      h.note('afterEq', s);
      err(s.current);
    },
  },
  {
    name: 'R3.1_sqrt_domain_negative',
    run: async (h) => {
      await h.clickMany(['√', '-', '1', ')', '=']);
      const s = await h.state();
      h.note('afterEq', s);
      err(s.current);
    },
  },

  // ================= R3.2 函数按钮交互 =================
  {
    name: 'R3.2_function_button_inserts_name_and_lparen',
    run: async (h) => {
      await h.click('sin');
      let s = await h.state();
      h.note('afterSin', s);
      assert.equal(s.current, 'sin(');
      await h.click('AC');
      await h.click('log');
      s = await h.state();
      h.note('afterLog', s);
      assert.equal(s.current, 'log(');
      await h.click('AC');
      await h.click('√');
      s = await h.state();
      h.note('afterSqrt', s);
      assert.equal(s.current, 'sqrt(');
    },
  },
  {
    name: 'R3.2_complete_parenthesis_then_equals',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0']);
      let s = await h.state();
      h.note('partial', s);
      assert.equal(s.current, 'sin(30');
      await h.clickMany([')', '=']);
      s = await h.state();
      h.note('afterEq', s);
      assert.equal(s.history, 'sin(30)');
      close(s.current, 0.5);
    },
  },
  {
    name: 'R3.2_sin_of_sum_no_nested_paren',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', '+', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, Math.sin(D(60)));
    },
  },
  {
    name: 'R6.1_ln_of_e_power_two',
    run: async (h) => {
      await h.clickMany(['ln', 'e', 'x^y', '2', ')']);
      h.note('beforeEq', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, 2);
    },
  },

  // ================= R3.3 角度/弧度模式 =================
  {
    name: 'R3.3_mode_indicator_and_button_label',
    run: async (h) => {
      const s0 = await h.state();
      h.note('initial', s0);
      const labels0 = await h.buttonLabels();
      h.note('modeLabels0', labels0.filter((t) => String(t).includes('模式')));
      assert.equal(s0.mode, '角度模式');
      await h.click('切换到弧度模式');
      const s1 = await h.state();
      const labels1 = await h.buttonLabels();
      h.note('afterRad', s1);
      h.note('modeLabels1', labels1.filter((t) => String(t).includes('模式')));
      assert.equal(s1.mode, '弧度模式');
      await h.click('切换到角度模式');
      const s2 = await h.state();
      h.note('afterDeg', s2);
      assert.equal(s2.mode, '角度模式');
    },
  },
  {
    name: 'R3.3_rad_mode_affects_sin',
    run: async (h) => {
      await h.click('切换到弧度模式');
      let s = await h.state();
      h.note('mode', s);
      await h.clickMany(['sin', '3', '0', ')', '=']);
      s = await h.state();
      h.note('radSin30', s);
      close(s.current, Math.sin(30), 1e-8);
      await h.click('切换到角度模式');
      await h.clickMany(['sin', '3', '0', ')', '=']);
      s = await h.state();
      h.note('degSin30', s);
      close(s.current, 0.5);
    },
  },
  {
    name: 'R3.3_rad_mode_tan_1',
    run: async (h) => {
      await h.click('切换到弧度模式');
      await h.clickMany(['tan', '1', ')', '=']);
      const s = await h.state();
      h.note('radTan1', s);
      close(s.current, Math.tan(1), 1e-8);
    },
  },
  {
    name: 'R3.3_rad_mode_cos_pi',
    run: async (h) => {
      await h.click('切换到弧度模式');
      await h.clickMany(['cos', 'π', ')', '=']);
      const s = await h.state();
      h.note('radCosPi', s);
      close(s.current, -1);
    },
  },
  {
    name: 'R3.3_deg_mode_cos_180',
    run: async (h) => {
      await h.clickMany(['cos', '1', '8', '0', ')', '=']);
      const s = await h.state();
      h.note('degCos180', s);
      close(s.current, -1);
    },
  },

  // ================= R5.1 / R5.2 负数与一元负号 =================
  {
    name: 'R5.1_leading_minus_five',
    run: async (h) => {
      await h.clickMany(['-', '5']);
      h.note('afterInput', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, -5);
    },
  },
  {
    name: 'R5.1_paren_leading_minus_five',
    run: async (h) => {
      await h.clickMany(['(', '-', '5', ')', '=']);
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, -5);
    },
  },
  {
    name: 'R5.1_ten_minus_negative_three',
    run: async (h) => {
      await h.clickMany(['1', '0', '-', '(', '-', '3', ')', '=']);
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, 13);
    },
  },
  {
    name: 'R5.1_mul_and_div_by_negative',
    run: async (h) => {
      await h.clickMany(['5', '×', '-', '2', '=']);
      let s = await h.state();
      h.note('mul', s);
      close(s.current, -10);
      await h.clickMany(['6', '÷', '-', '2', '=']);
      s = await h.state();
      h.note('div', s);
      close(s.current, -3);
    },
  },
  {
    name: 'R5.2_sin_of_negative_deg',
    run: async (h) => {
      await h.clickMany(['sin', '-', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, -0.5);
    },
  },
  {
    name: 'R5.2_negative_base_power',
    run: async (h) => {
      await h.clickMany(['(', '-', '2', ')', 'x^y', '3', '=']);
      let s = await h.state();
      h.note('minus2pow3', s);
      close(s.current, -8);
      await h.clickMany(['(', '-', '2', ')', 'x^y', '2', '=']);
      s = await h.state();
      h.note('minus2pow2', s);
      close(s.current, 4);
    },
  },
  {
    name: 'R5.2_negative_exponent',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '-', '1', '=']);
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, 0.5);
    },
  },

  // ================= R6.1 复合函数参数 =================
  {
    name: 'R6.1_sqrt_of_sqrt_16',
    run: async (h) => {
      await h.clickMany(['√', '√', '1', '6', ')', ')']);
      h.note('beforeEq', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, 2);
    },
  },
  {
    name: 'R6.1_sqrt_of_paren_product',
    run: async (h) => {
      await h.clickMany(['√', '(', '2', '+', '2', ')', '×', '3', ')']);
      h.note('beforeEq', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, Math.sqrt(12), 1e-8);
    },
  },
  {
    name: 'R6.1_sin_with_nested_cos',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', '+', 'cos', '6', '0', ')', ')']);
      h.note('beforeEq', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, Math.sin(D(30 + Math.cos(D(60)))));
    },
  },
  {
    name: 'R6.1_nested_paren_inside_function',
    run: async (h) => {
      await h.clickMany(['√', '(', '1', '6', ')', ')']);
      h.note('beforeEq', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, 4);
    },
  },

  // ================= R7 阶乘 =================
  {
    name: 'R7.1_postfix_factorial_5',
    run: async (h) => {
      await h.clickMany(['5', 'n!']);
      h.note('afterNbang', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('afterEq', s);
      assert.equal(s.current, '120');
    },
  },
  {
    name: 'R7.1_postfix_factorial_5_with_rparen',
    run: async (h) => {
      await h.clickMany(['5', 'n!', ')']);
      h.note('beforeEq', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('afterEq', s);
      assert.equal(s.current, '120');
    },
  },
  {
    name: 'R7.1_postfix_factorial_0',
    run: async (h) => {
      await h.clickMany(['0', 'n!']);
      h.note('afterNbang', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('afterEq', s);
      assert.equal(s.current, '1');
    },
  },
  {
    name: 'R7.1_prefix_factorial_5_actual_behaviour',
    run: async (h) => {
      await h.click('n!');
      let s = await h.state();
      h.note('afterNbang', s);
      await h.clickMany(['5', ')', '=']);
      s = await h.state();
      h.note('afterEq', s);
      assert.equal(s.current, '120');
    },
  },
  {
    name: 'R7.2_factorial_negative_input',
    run: async (h) => {
      await h.clickMany(['n!', '-', '5', ')', '=']);
      const s = await h.state();
      h.note('afterEq', s);
      err(s.current);
    },
  },
  {
    name: 'R7.2_factorial_non_integer_2_5',
    run: async (h) => {
      await h.clickMany(['n!', '2', '.', '5', ')']);
      h.note('beforeEq', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('afterEq', s);
      err(s.current);
    },
  },
  {
    name: 'R7.2_factorial_non_integer_0_5',
    run: async (h) => {
      await h.clickMany(['n!', '0', '.', '5', ')', '=']);
      const s = await h.state();
      h.note('afterEq', s);
      err(s.current);
    },
  },
  {
    name: 'R7.3_factorial_overflow_171',
    run: async (h) => {
      await h.clickMany(['n!', '1', '7', '1', ')', '=']);
      const s = await h.state();
      h.note('afterEq', s);
      err(s.current);
    },
  },
  {
    name: 'R7.3_factorial_overflow_200',
    run: async (h) => {
      await h.clickMany(['n!', '2', '0', '0', ')', '=']);
      const s = await h.state();
      h.note('afterEq', s);
      err(s.current);
    },
  },
  {
    name: 'R7.1_factorial_20_large_but_representable',
    run: async (h) => {
      await h.clickMany(['n!', '2', '0', ')', '=']);
      const s = await h.state();
      h.note('afterEq', s);
      close(s.current, 2.43290200817664e18, 1e-5);
    },
  },
];
