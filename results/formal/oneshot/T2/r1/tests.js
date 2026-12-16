const assert = require('node:assert/strict');

function assertClose(actualStr, expected, tol, label) {
  const v = Number(actualStr);
  assert.ok(
    Number.isFinite(v),
    `${label}: 期望约 ${expected}，但显示区不是数值，实际显示 "${actualStr}"`
  );
  assert.ok(
    Math.abs(v - expected) <= tol,
    `${label}: 期望约 ${expected}，实际显示 "${actualStr}"`
  );
}

function assertRelClose(actualStr, expected, relTol, label) {
  const v = Number(actualStr);
  assert.ok(
    Number.isFinite(v),
    `${label}: 期望约 ${expected}，但显示区不是数值，实际显示 "${actualStr}"`
  );
  assert.ok(
    Math.abs(v - expected) <= Math.abs(expected) * relTol,
    `${label}: 期望约 ${expected}，实际显示 "${actualStr}"`
  );
}

module.exports = [
  // ---------- R3.1 科学函数（角度模式） ----------
  {
    name: 'R3.1_sin_30_degree',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, 0.5, 1e-9, 'sin(30°)');
    },
  },
  {
    name: 'R3.1_cos_60_degree',
    run: async (h) => {
      await h.clickMany(['cos', '6', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, 0.5, 1e-9, 'cos(60°)');
    },
  },
  {
    name: 'R3.1_tan_45_degree',
    run: async (h) => {
      await h.clickMany(['tan', '4', '5', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, 1, 1e-9, 'tan(45°)');
    },
  },
  {
    name: 'R3.1_sin_90_cos_180_degree',
    run: async (h) => {
      await h.clickMany(['sin', '9', '0', ')', '=']);
      let s = await h.state();
      h.note('sin90', s);
      assertClose(s.current, 1, 1e-9, 'sin(90°)');
      await h.click('AC');
      await h.clickMany(['cos', '1', '8', '0', ')', '=']);
      s = await h.state();
      h.note('cos180', s);
      assertClose(s.current, -1, 1e-9, 'cos(180°)');
    },
  },
  {
    name: 'R3.1_log_base10',
    run: async (h) => {
      await h.clickMany(['log', '1', '0', '0', ')', '=']);
      let s = await h.state();
      h.note('log100', s);
      assertClose(s.current, 2, 1e-9, 'log(100)');
      await h.click('AC');
      await h.clickMany(['log', '1', '0', '0', '0', ')', '=']);
      s = await h.state();
      h.note('log1000', s);
      assertClose(s.current, 3, 1e-9, 'log(1000)');
      await h.click('AC');
      await h.clickMany(['log', '1', ')', '=']);
      s = await h.state();
      h.note('log1', s);
      assertClose(s.current, 0, 1e-9, 'log(1)');
    },
  },
  {
    name: 'R3.1_ln_natural',
    run: async (h) => {
      await h.clickMany(['ln', '1', ')', '=']);
      let s = await h.state();
      h.note('ln1', s);
      assertClose(s.current, 0, 1e-9, 'ln(1)');
      await h.click('AC');
      await h.clickMany(['ln', 'e', ')', '=']);
      s = await h.state();
      h.note('ln_e', s);
      assertClose(s.current, 1, 1e-8, 'ln(e)');
      await h.click('AC');
      await h.clickMany(['ln', '1', '0', '0', ')', '=']);
      s = await h.state();
      h.note('ln100', s);
      assertClose(s.current, Math.log(100), 1e-8, 'ln(100)');
    },
  },
  {
    name: 'R3.1_sqrt_values',
    run: async (h) => {
      await h.clickMany(['√', '1', '6', ')', '=']);
      let s = await h.state();
      h.note('sqrt16', s);
      assertClose(s.current, 4, 1e-9, '√16');
      await h.click('AC');
      await h.clickMany(['√', '2', ')', '=']);
      s = await h.state();
      h.note('sqrt2', s);
      assertClose(s.current, Math.SQRT2, 1e-8, '√2');
      await h.click('AC');
      await h.clickMany(['√', '0', ')', '=']);
      s = await h.state();
      h.note('sqrt0', s);
      assertClose(s.current, 0, 1e-9, '√0');
    },
  },
  {
    name: 'R3.1_abs_values',
    run: async (h) => {
      await h.clickMany(['|x|', '-', '5', ')', '=']);
      let s = await h.state();
      h.note('abs_neg5', s);
      assertClose(s.current, 5, 1e-9, '|-5|');
      await h.click('AC');
      await h.clickMany(['|x|', '3', '.', '5', ')', '=']);
      s = await h.state();
      h.note('abs_3_5', s);
      assertClose(s.current, 3.5, 1e-9, '|3.5|');
      await h.click('AC');
      await h.clickMany(['|x|', '0', ')', '=']);
      s = await h.state();
      h.note('abs_0', s);
      assertClose(s.current, 0, 1e-9, '|0|');
    },
  },
  {
    name: 'R3.1_rad_mode_sin_cos',
    run: async (h) => {
      await h.click('切换到弧度模式');
      let s = await h.state();
      h.note('mode', s.mode);
      assert.equal(s.mode, '弧度模式');
      await h.clickMany(['sin', '1', ')', '=']);
      s = await h.state();
      h.note('rad_sin1', s);
      assertClose(s.current, Math.sin(1), 1e-8, '弧度模式 sin(1)');
      await h.click('AC');
      await h.clickMany(['cos', '0', ')', '=']);
      s = await h.state();
      h.note('rad_cos0', s);
      assertClose(s.current, 1, 1e-9, '弧度模式 cos(0)');
    },
  },

  // ---------- R3.2 函数按钮交互 ----------
  {
    name: 'R3.2_function_button_inserts_name_and_paren',
    run: async (h) => {
      const named = {
        sin: 'sin(',
        cos: 'cos(',
        tan: 'tan(',
        log: 'log(',
        ln: 'ln(',
      };
      for (const btn of Object.keys(named)) {
        await h.click(btn);
        const s = await h.state();
        h.note('after_' + btn, s.current);
        assert.equal(s.current, named[btn], `按下 ${btn} 后应出现函数名与左括号`);
        await h.click('AC');
      }
      for (const btn of ['√', '|x|']) {
        await h.click(btn);
        const s = await h.state();
        h.note('after_' + btn, s.current);
        assert.ok(
          /^[^()\s]+\($/.test(s.current),
          `按下 ${btn} 后应出现函数名与左括号，实际 "${s.current}"`
        );
        await h.click('AC');
      }
    },
  },
  {
    name: 'R3.2_function_flow_with_closing_paren',
    run: async (h) => {
      await h.click('sin');
      let s = await h.state();
      h.note('after_sin', s.current);
      assert.equal(s.current, 'sin(');
      await h.clickMany(['3', '0', ')']);
      s = await h.state();
      h.note('after_arg', s.current);
      assert.equal(s.current, 'sin(30)');
      await h.click('=');
      s = await h.state();
      h.note('after_equals', s);
      assertClose(s.current, 0.5, 1e-9, 'sin(30)');
      assert.equal(s.history, 'sin(30)');
    },
  },

  // ---------- R3.3 角度/弧度模式 ----------
  {
    name: 'R3.3_mode_toggle_indicator',
    run: async (h) => {
      let s = await h.state();
      h.note('initial', s);
      assert.equal(s.mode, '角度模式');
      const labelsBefore = await h.buttonLabels();
      h.note('labels_before', labelsBefore.join(' | '));
      assert.ok(
        labelsBefore.some((l) => l.indexOf('弧度') >= 0),
        '初始应存在切换到弧度模式的按钮'
      );
      await h.click('切换到弧度模式');
      s = await h.state();
      h.note('after_first_toggle', s);
      assert.equal(s.mode, '弧度模式');
      const labelsAfter = await h.buttonLabels();
      h.note('labels_after', labelsAfter.join(' | '));
      assert.ok(
        labelsAfter.some((l) => l.indexOf('角度') >= 0),
        '切换到弧度模式后应出现切换到角度模式的按钮'
      );
      await h.click('切换到角度模式');
      s = await h.state();
      h.note('after_second_toggle', s);
      assert.equal(s.mode, '角度模式');
    },
  },
  {
    name: 'R3.3_mode_affects_trig_evaluation',
    run: async (h) => {
      await h.click('切换到弧度模式');
      let s = await h.state();
      h.note('mode_rad', s.mode);
      assert.equal(s.mode, '弧度模式');
      await h.clickMany(['sin', '3', '0', ')', '=']);
      s = await h.state();
      h.note('rad_sin30', s);
      assertClose(s.current, Math.sin(30), 1e-8, '弧度模式 sin(30)');
      await h.click('AC');
      await h.click('切换到角度模式');
      s = await h.state();
      h.note('mode_deg', s.mode);
      assert.equal(s.mode, '角度模式');
      await h.clickMany(['sin', '3', '0', ')', '=']);
      s = await h.state();
      h.note('deg_sin30', s);
      assertClose(s.current, 0.5, 1e-9, '角度模式 sin(30)');
    },
  },

  // ---------- R5.1 负数与一元负号 ----------
  {
    name: 'R5.1_leading_minus_simple',
    run: async (h) => {
      await h.click('-');
      let s = await h.state();
      h.note('after_minus', s);
      await h.click('5');
      s = await h.state();
      h.note('after_5', s);
      await h.click('=');
      s = await h.state();
      h.note('after_equals', s);
      assertClose(s.current, -5, 1e-9, '表达式开头输入 -5');
    },
  },
  {
    name: 'R5.1_leading_minus_expression',
    run: async (h) => {
      await h.clickMany(['-', '2', '+', '5', '=']);
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, 3, 1e-9, '-2+5');
    },
  },
  {
    name: 'R5.1_minus_after_operator',
    run: async (h) => {
      await h.clickMany(['1', '0', '-', '(', '-', '3', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, 13, 1e-9, '10 - (-3)');
    },
  },
  {
    name: 'R5.1_minus_after_left_paren',
    run: async (h) => {
      await h.clickMany(['(', '-', '5', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, -5, 1e-9, '(-5)');
    },
  },
  {
    name: 'R5.1_minus_after_mul_operator',
    run: async (h) => {
      await h.clickMany(['2', '×', '-', '3', '=']);
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, -6, 1e-9, '2 × -3');
    },
  },

  // ---------- R5.2 负号与幂、函数组合 ----------
  {
    name: 'R5.2_negative_base_power',
    run: async (h) => {
      await h.clickMany(['(', '-', '2', ')', 'x^y', '2', '=']);
      let s = await h.state();
      h.note('neg2_sq', s);
      assertClose(s.current, 4, 1e-9, '(-2)^2');
      await h.click('AC');
      await h.clickMany(['(', '-', '2', ')', 'x^y', '3', '=']);
      s = await h.state();
      h.note('neg2_cube', s);
      assertClose(s.current, -8, 1e-9, '(-2)^3');
      await h.click('AC');
      await h.clickMany(['(', '-', '2', ')', 'x^y', '4', '=']);
      s = await h.state();
      h.note('neg2_pow4', s);
      assertClose(s.current, 16, 1e-9, '(-2)^4');
    },
  },
  {
    name: 'R5.2_negative_exponent',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '-', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, 0.25, 1e-9, '2^-2');
    },
  },
  {
    name: 'R5.2_negative_argument_in_function',
    run: async (h) => {
      await h.clickMany(['sin', '-', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('sin_neg30', s);
      assertClose(s.current, -0.5, 1e-9, 'sin(-30°)');
    },
  },

  // ---------- R6.1 复合函数参数 ----------
  {
    name: 'R6.1_nested_sqrt',
    run: async (h) => {
      await h.clickMany(['√', '√', '1', '6', ')', ')']);
      let s = await h.state();
      h.note('expression', s.current);
      await h.click('=');
      s = await h.state();
      h.note('after_equals', s);
      assertClose(s.current, 2, 1e-9, '√(√16)');
    },
  },
  {
    name: 'R6.1_sqrt_parenthesized_argument',
    run: async (h) => {
      await h.clickMany(['√', '(', '2', '+', '2', ')', '×', '3', ')']);
      let s = await h.state();
      h.note('expression', s.current);
      await h.click('=');
      s = await h.state();
      h.note('after_equals', s);
      assertClose(s.current, Math.sqrt(12), 1e-8, '√((2+2)×3)');
    },
  },
  {
    name: 'R6.1_nested_trig_argument',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', '+', 'cos', '6', '0', ')', ')']);
      let s = await h.state();
      h.note('expression', s.current);
      await h.click('=');
      s = await h.state();
      h.note('after_equals', s);
      assertClose(
        s.current,
        Math.sin((30.5 * Math.PI) / 180),
        1e-8,
        'sin(30+cos(60))'
      );
    },
  },
  {
    name: 'R6.1_simple_composite_trig_argument',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', '+', '4', '5', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertClose(
        s.current,
        Math.sin((75 * Math.PI) / 180),
        1e-8,
        'sin(30+45)'
      );
    },
  },
  {
    name: 'R6.1_simple_composite_sqrt_argument',
    run: async (h) => {
      await h.clickMany(['√', '9', '+', '7', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, 4, 1e-9, '√(9+7)');
    },
  },

  // ---------- R7.1 阶乘为后缀一元运算 ----------
  {
    name: 'R7.1_postfix_factorial_5',
    run: async (h) => {
      await h.click('5');
      let s = await h.state();
      h.note('after_5', s.current);
      await h.click('n!');
      s = await h.state();
      h.note('after_factorial_button', s.current);
      await h.click('=');
      s = await h.state();
      h.note('after_equals', s);
      assertClose(s.current, 120, 1e-9, '5! 后缀输入');
    },
  },
  {
    name: 'R7.1_postfix_factorial_0',
    run: async (h) => {
      await h.click('0');
      await h.click('n!');
      let s = await h.state();
      h.note('after_factorial_button', s.current);
      await h.click('=');
      s = await h.state();
      h.note('after_equals', s);
      assertClose(s.current, 1, 1e-9, '0! 后缀输入');
    },
  },
  {
    name: 'R7.1_prefix_form_reference',
    run: async (h) => {
      await h.click('n!');
      let s = await h.state();
      h.note('after_factorial_button', s.current);
      await h.clickMany(['5', ')', '=']);
      s = await h.state();
      h.note('after_equals_prefix_form', s);
      assertClose(s.current, 120, 1e-9, 'factorial(5) 前缀形式');
    },
  },

  // ---------- R7.2 阶乘定义域 ----------
  {
    name: 'R7.2_factorial_negative',
    run: async (h) => {
      await h.clickMany(['n!', '-', '5', ')']);
      let s = await h.state();
      h.note('expression', s.current);
      await h.click('=');
      s = await h.state();
      h.note('after_equals', s);
      assert.equal(s.current, '错误', '负数阶乘应给出错误提示');
    },
  },
  {
    name: 'R7.2_factorial_non_integer_2_5',
    run: async (h) => {
      await h.clickMany(['n!', '2', '.', '5', ')']);
      let s = await h.state();
      h.note('expression', s.current);
      await h.click('=');
      s = await h.state();
      h.note('after_equals', s);
      assert.equal(s.current, '错误', '非整数阶乘应给出错误提示');
    },
  },
  {
    name: 'R7.2_factorial_non_integer_3_5',
    run: async (h) => {
      await h.clickMany(['n!', '3', '.', '5', ')']);
      let s = await h.state();
      h.note('expression', s.current);
      await h.click('=');
      s = await h.state();
      h.note('after_equals', s);
      assert.equal(s.current, '错误', '非整数阶乘应给出错误提示');
    },
  },

  // ---------- R7.3 阶乘溢出 ----------
  {
    name: 'R7.3_factorial_170_max',
    run: async (h) => {
      let expected = 1;
      for (let i = 2; i <= 170; i++) expected *= i;
      await h.clickMany(['n!', '1', '7', '0', ')']);
      let s = await h.state();
      h.note('expression', s.current);
      await h.click('=');
      s = await h.state();
      h.note('after_equals', s);
      assert.ok(
        /e\+30[0-9]/i.test(s.current),
        `170! 应以科学计数法显示，实际 "${s.current}"`
      );
      assertRelClose(s.current, expected, 1e-5, '170!');
    },
  },
  {
    name: 'R7.3_factorial_171_overflow',
    run: async (h) => {
      await h.clickMany(['n!', '1', '7', '1', ')']);
      let s = await h.state();
      h.note('expression', s.current);
      await h.click('=');
      s = await h.state();
      h.note('after_equals', s);
      assert.equal(s.current, '错误', '171! 溢出应给出错误提示');
      assert.ok(
        s.history.indexOf('Infinity') < 0 && s.history.indexOf('NaN') < 0,
        `历史区不应出现 Infinity/NaN，实际 "${s.history}"`
      );
    },
  },
  {
    name: 'R7.3_factorial_200_overflow',
    run: async (h) => {
      await h.clickMany(['n!', '2', '0', '0', ')']);
      let s = await h.state();
      h.note('expression', s.current);
      await h.click('=');
      s = await h.state();
      h.note('after_equals', s);
      assert.equal(s.current, '错误', '200! 溢出应给出错误提示');
    },
  },
];
