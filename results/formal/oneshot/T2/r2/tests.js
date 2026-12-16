const assert = require('node:assert/strict');

function approx(label, actualText, expected, tol) {
  const t = (tol === undefined) ? 1e-8 : tol;
  const a = parseFloat(actualText);
  assert.ok(
    Number.isFinite(a),
    `${label}: 期望约 ${expected}，实际显示 "${actualText}"`
  );
  const diff = Math.abs(a - expected);
  assert.ok(
    diff <= t,
    `${label}: 期望约 ${expected}，实际显示 "${actualText}"（偏差 ${diff}）`
  );
}

module.exports = [
  /* ================= R3.2 函数按钮交互 ================= */
  {
    name: 'R3.2_function_button_inserts_name_and_paren',
    run: async (h) => {
      const pairs = [
        ['sin', 'sin('],
        ['cos', 'cos('],
        ['tan', 'tan('],
        ['log', 'log('],
        ['ln', 'ln('],
        ['√', 'sqrt('],
        ['|x|', 'abs('],
      ];
      for (const [btn, want] of pairs) {
        await h.click('AC');
        await h.click(btn);
        const s = await h.state();
        h.note('after_' + btn, s);
        assert.equal(
          s.current,
          want,
          `按下 ${btn} 后 current 应为 "${want}"，实际 "${s.current}"`
        );
      }
    },
  },
  {
    name: 'R3.2_function_with_arg_and_paren_computes',
    run: async (h) => {
      await h.clickMany(['AC', 'cos', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.history, 'cos(0)', `history 应记录表达式 cos(0)，实际 "${s.history}"`);
      approx('cos(0)', s.current, 1);
    },
  },

  /* ================= R3.1 科学函数基本正确性（角度模式） ================= */
  {
    name: 'R3.1_sin_deg_30',
    run: async (h) => {
      await h.clickMany(['AC', 'sin', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('sin(30°)', s.current, 0.5);
    },
  },
  {
    name: 'R3.1_cos_deg_60',
    run: async (h) => {
      await h.clickMany(['AC', 'cos', '6', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('cos(60°)', s.current, 0.5);
    },
  },
  {
    name: 'R3.1_tan_deg_45',
    run: async (h) => {
      await h.clickMany(['AC', 'tan', '4', '5', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('tan(45°)', s.current, 1);
    },
  },
  {
    name: 'R3.1_sin_deg_90',
    run: async (h) => {
      await h.clickMany(['AC', 'sin', '9', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('sin(90°)', s.current, 1);
    },
  },
  {
    name: 'R3.1_log_1000',
    run: async (h) => {
      await h.clickMany(['AC', 'log', '1', '0', '0', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('log(1000)', s.current, 3);
    },
  },
  {
    name: 'R3.1_log_1',
    run: async (h) => {
      await h.clickMany(['AC', 'log', '1', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('log(1)', s.current, 0);
    },
  },
  {
    name: 'R3.1_ln_e',
    run: async (h) => {
      await h.clickMany(['AC', 'ln', 'e', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('ln(e)', s.current, 1);
    },
  },
  {
    name: 'R3.1_ln_1',
    run: async (h) => {
      await h.clickMany(['AC', 'ln', '1', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('ln(1)', s.current, 0);
    },
  },
  {
    name: 'R3.1_sqrt_16',
    run: async (h) => {
      await h.clickMany(['AC', '√', '1', '6', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('√16', s.current, 4);
    },
  },
  {
    name: 'R3.1_sqrt_2',
    run: async (h) => {
      await h.clickMany(['AC', '√', '2', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('√2', s.current, Math.SQRT2);
    },
  },
  {
    name: 'R3.1_abs_negative',
    run: async (h) => {
      await h.clickMany(['AC', '|x|', '-', '7', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('|-7|', s.current, 7);
    },
  },
  {
    name: 'R3.1_abs_expression',
    run: async (h) => {
      await h.clickMany(['AC', '|x|', '3', '-', '7', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('|3-7|', s.current, 4);
    },
  },

  /* ================= R3.3 角度/弧度模式 ================= */
  {
    name: 'R3.3_mode_indicator_toggle',
    run: async (h) => {
      const s0 = await h.state();
      h.note('initial', s0);
      assert.equal(s0.mode, '角度模式', `初始模式指示应为 角度模式，实际 "${s0.mode}"`);
      await h.click('切换到弧度模式');
      const s1 = await h.state();
      h.note('after_switch_to_rad', s1);
      assert.equal(s1.mode, '弧度模式', `切换到弧度后模式指示应为 弧度模式，实际 "${s1.mode}"`);
      await h.click('切换到角度模式');
      const s2 = await h.state();
      h.note('after_switch_back', s2);
      assert.equal(s2.mode, '角度模式', `切换回角度后模式指示应为 角度模式，实际 "${s2.mode}"`);
    },
  },
  {
    name: 'R3.3_default_deg_mode_sin_90',
    run: async (h) => {
      const s0 = await h.state();
      h.note('mode', s0.mode);
      assert.equal(s0.mode, '角度模式');
      await h.clickMany(['AC', 'sin', '9', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('角度模式 sin(90)', s.current, 1);
    },
  },
  {
    name: 'R3.3_rad_mode_sin_30',
    run: async (h) => {
      await h.click('切换到弧度模式');
      const m = await h.state();
      h.note('mode', m.mode);
      assert.equal(m.mode, '弧度模式');
      await h.clickMany(['AC', 'sin', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('弧度模式 sin(30 rad)', s.current, Math.sin(30), 1e-7);
    },
  },
  {
    name: 'R3.3_rad_mode_sin_90',
    run: async (h) => {
      await h.click('切换到弧度模式');
      const m = await h.state();
      h.note('mode', m.mode);
      assert.equal(m.mode, '弧度模式');
      await h.clickMany(['AC', 'sin', '9', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('弧度模式 sin(90 rad)', s.current, Math.sin(90), 1e-7);
    },
  },
  {
    name: 'R3.3_toggle_back_to_deg_sin_90',
    run: async (h) => {
      await h.click('切换到弧度模式');
      await h.click('切换到角度模式');
      const m = await h.state();
      h.note('mode', m.mode);
      assert.equal(m.mode, '角度模式');
      await h.clickMany(['AC', 'sin', '9', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('恢复角度模式 sin(90)', s.current, 1);
    },
  },

  /* ================= R5.1 / R5.2 负数与一元负号 ================= */
  {
    name: 'R5.1_leading_minus_state_after_press',
    run: async (h) => {
      await h.click('AC');
      await h.click('-');
      const s = await h.state();
      h.note('state_after_minus', s);
      assert.ok(
        s.current.includes('-'),
        `在表达式开头按 - 后 current 应出现负号，实际 "${s.current}"（history="${s.history}"）`
      );
    },
  },
  {
    name: 'R5.1_leading_minus_minus5',
    run: async (h) => {
      await h.click('AC');
      await h.click('-');
      await h.click('5');
      h.note('state_before_equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('state_after_equals', s);
      assert.equal(s.current, '-5', `输入 -5 后按 = 应得到 -5，实际 "${s.current}"`);
    },
  },
  {
    name: 'R5.1_unary_minus_after_operator',
    run: async (h) => {
      await h.clickMany(['AC', '1', '0', '-', '(', '-', '3', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '13', `10 - (-3) 应为 13，实际 "${s.current}"`);
    },
  },
  {
    name: 'R5.1_unary_minus_after_multiply',
    run: async (h) => {
      await h.clickMany(['AC', '5', '×', '-', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '-10', `5 × -2 应为 -10，实际 "${s.current}"`);
    },
  },
  {
    name: 'R5.1_unary_minus_after_left_paren',
    run: async (h) => {
      await h.clickMany(['AC', '(', '-', '3', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '-3', `(-3) 应为 -3，实际 "${s.current}"`);
    },
  },
  {
    name: 'R5.2_leading_minus_with_power',
    run: async (h) => {
      await h.clickMany(['AC', '-', '2', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '-4', `-2^2 按常规约定应为 -4，实际 "${s.current}"`);
    },
  },
  {
    name: 'R5.2_parenthesized_negative_base_power',
    run: async (h) => {
      await h.clickMany(['AC', '(', '-', '2', ')', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('(-2)^2', s.current, 4);
    },
  },
  {
    name: 'R5.2_subtraction_then_power',
    run: async (h) => {
      await h.clickMany(['AC', '0', '-', '2', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('0 - 2^2', s.current, -4);
    },
  },
  {
    name: 'R5.2_sin_with_negative_argument',
    run: async (h) => {
      await h.clickMany(['AC', 'sin', '-', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      approx('sin(-30°)', s.current, -0.5);
    },
  },

  /* ================= R6.1 复合参数 ================= */
  {
    name: 'R6.1_nested_sqrt_sqrt16',
    run: async (h) => {
      await h.clickMany(['AC', '√', '√', '1', '6', ')', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.notEqual(s.current, '错误', `√(√16) 不应报错，期望 2，实际 "${s.current}"`);
      approx('√(√16)', s.current, 2);
    },
  },
  {
    name: 'R6.1_sqrt_of_parenthesized_expression',
    run: async (h) => {
      await h.clickMany(['AC', '√', '(', '2', '+', '2', ')', '×', '3', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.notEqual(
        s.current, '错误',
        `√((2+2)×3) 不应报错，期望 ${Math.sqrt(12)}，实际 "${s.current}"`
      );
      approx('√((2+2)×3)', s.current, Math.sqrt(12));
    },
  },
  {
    name: 'R6.1_nested_trig_sin_30_plus_cos_60',
    run: async (h) => {
      await h.clickMany(['AC', 'sin', '3', '0', '+', 'cos', '6', '0', ')', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      const expected = Math.sin((30 + Math.cos(60 * Math.PI / 180)) * Math.PI / 180);
      assert.notEqual(
        s.current, '错误',
        `sin(30+cos(60)) 不应报错，期望约 ${expected}，实际 "${s.current}"`
      );
      approx('sin(30+cos(60))', s.current, expected);
    },
  },

  /* ================= R7 阶乘 ================= */
  {
    name: 'R7.1_factorial_postfix_5',
    run: async (h) => {
      await h.click('AC');
      await h.click('5');
      h.note('before_factorial', await h.state());
      await h.click('n!');
      h.note('after_factorial', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('after_equals', s);
      assert.equal(s.current, '120', `先输入 5 再按 n! 应得到 120，实际 "${s.current}"`);
    },
  },
  {
    name: 'R7.1_factorial_postfix_0',
    run: async (h) => {
      await h.click('AC');
      await h.click('0');
      h.note('before_factorial', await h.state());
      await h.click('n!');
      h.note('after_factorial', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('after_equals', s);
      assert.equal(s.current, '1', `0! 应为 1，实际 "${s.current}"`);
    },
  },
  {
    name: 'R7.1_factorial_prefix_form',
    run: async (h) => {
      await h.clickMany(['AC', 'n!', '5', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '120', `阶乘值为 120 时实际显示 "${s.current}"`);
    },
  },
  {
    name: 'R7.2_factorial_negative_input',
    run: async (h) => {
      await h.clickMany(['AC', 'n!', '-', '5', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '错误', `负数阶乘应给出错误提示，实际 "${s.current}"`);
    },
  },
  {
    name: 'R7.2_factorial_non_integer_5_5',
    run: async (h) => {
      await h.clickMany(['AC', 'n!', '5', '.', '5', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '错误', `非整数 5.5 的阶乘应给出错误提示，实际 "${s.current}"`);
    },
  },
  {
    name: 'R7.2_factorial_non_integer_2_5',
    run: async (h) => {
      await h.clickMany(['AC', 'n!', '2', '.', '5', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '错误', `非整数 2.5 的阶乘应给出错误提示，实际 "${s.current}"`);
    },
  },
  {
    name: 'R7.3_factorial_overflow_171',
    run: async (h) => {
      await h.clickMany(['AC', 'n!', '1', '7', '1', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '错误', `171! 溢出应给出错误提示，实际 "${s.current}"`);
      assert.ok(
        !/Infinity|NaN/i.test(s.current),
        `溢出时不得显示 Infinity/NaN，实际 "${s.current}"`
      );
    },
  },
  {
    name: 'R7.3_factorial_170_finite',
    run: async (h) => {
      await h.clickMany(['AC', 'n!', '1', '7', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      const v = parseFloat(s.current);
      assert.ok(
        Number.isFinite(v) && v > 1e300 && v < 1e308,
        `170! 应为有限的巨大数值，实际 "${s.current}"`
      );
      assert.ok(
        !/Infinity|NaN/i.test(s.current),
        `170! 不得显示 Infinity/NaN，实际 "${s.current}"`
      );
    },
  },
];
