const assert = require('node:assert/strict');

const ERROR_RE = /错误|error/i;
const norm = (t) => String(t == null ? '' : t).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();

async function snap(h, label) {
  const s = await h.state();
  h.note(label, { current: s.current, history: s.history, mode: s.mode });
  return s;
}

function assertErrorShown(s, ctx) {
  hlessNoop();
  assert.ok(ERROR_RE.test(s.current), `${ctx}: 期望显示错误提示，实际显示 ${JSON.stringify(s.current)}`);
  assert.ok(!/^[-+]?(Infinity|NaN)$/.test(s.current.trim()), `${ctx}: 不得显示 Infinity/NaN，实际 ${JSON.stringify(s.current)}`);
}

function hlessNoop() {}

module.exports = [
  // ================= R8.1 AC =================
  {
    name: 'r8_1_ac_clears_result_and_history',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      let s = await snap(h, 'after_calc');
      assert.equal(norm(s.current), '5');
      assert.equal(norm(s.history), '2 + 3');
      await h.click('AC');
      s = await snap(h, 'after_ac');
      assert.equal(norm(s.current), '0');
      assert.equal(norm(s.history), '');
      await h.clickMany(['7', '=']);
      s = await snap(h, 'after_new_calc');
      assert.equal(norm(s.current), '7');
      assert.equal(norm(s.history), '7');
    },
  },
  {
    name: 'r8_1_ac_clears_pending_operation',
    run: async (h) => {
      await h.clickMany(['7', '+', '8']);
      let s = await snap(h, 'before_ac');
      assert.equal(norm(s.current), '7 + 8');
      await h.click('AC');
      s = await snap(h, 'after_ac');
      assert.equal(norm(s.current), '0');
      assert.equal(norm(s.history), '');
      await h.clickMany(['6', '=']);
      s = await snap(h, 'after_6_equals');
      assert.equal(norm(s.current), '6', 'AC 后待处理运算应被清除');
    },
  },
  {
    name: 'r8_1_ac_after_error_returns_initial_state',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      let s = await snap(h, 'error_state');
      assert.ok(ERROR_RE.test(s.current), '除零应显示错误');
      await h.click('AC');
      s = await snap(h, 'after_ac');
      assert.equal(norm(s.current), '0');
      assert.equal(norm(s.history), '');
    },
  },

  // ================= R8.2 CE =================
  {
    name: 'r8_2_ce_clears_only_current_operand_then_continue',
    run: async (h) => {
      await h.clickMany(['5', '+', '3']);
      let s = await snap(h, 'before_ce');
      assert.equal(norm(s.current), '5 + 3');
      await h.click('CE');
      s = await snap(h, 'after_ce');
      await h.clickMany(['4', '=']);
      s = await snap(h, 'after_continue');
      assert.equal(norm(s.current), '9', 'CE 应只清除当前操作数 3，保留 "5 +"，随后 5 + 4 = 9');
    },
  },
  {
    name: 'r8_2_ce_two_digit_second_operand',
    run: async (h) => {
      await h.clickMany(['1', '2', '+', '3', '4']);
      let s = await snap(h, 'before_ce');
      assert.equal(norm(s.current), '12 + 34');
      await h.click('CE');
      s = await snap(h, 'after_ce');
      await h.clickMany(['5', '=']);
      s = await snap(h, 'after_continue');
      assert.equal(norm(s.current), '17', 'CE 后继续输入 5 应按 12 + 5 = 17 计算');
    },
  },
  {
    name: 'r8_2_ce_after_operator_then_operand',
    run: async (h) => {
      await h.clickMany(['5', '+']);
      await h.click('CE');
      let s = await snap(h, 'after_ce');
      await h.clickMany(['4', '=']);
      s = await snap(h, 'after_continue');
      assert.equal(norm(s.current), '9', '按运算符后 CE 应保留 "5 +"，再输入 4 = 应得 9');
    },
  },
  {
    name: 'r8_2_ce_single_operand_resets_display',
    run: async (h) => {
      await h.clickMany(['1', '2', '3']);
      await h.click('CE');
      let s = await snap(h, 'after_ce');
      assert.equal(norm(s.current), '0');
      await h.clickMany(['4', '5', '=']);
      s = await snap(h, 'after_new_input');
      assert.equal(norm(s.current), '45');
    },
  },

  // ================= R8.3 退格 =================
  {
    name: 'r8_3_backspace_deletes_last_char_then_zero',
    run: async (h) => {
      await h.clickMany(['1', '2', '3']);
      let s = await snap(h, 'input_123');
      assert.equal(norm(s.current), '123');
      await h.click('⌫');
      s = await snap(h, 'bs_1');
      assert.equal(norm(s.current), '12');
      await h.click('⌫');
      s = await snap(h, 'bs_2');
      assert.equal(norm(s.current), '1');
      await h.click('⌫');
      s = await snap(h, 'bs_3');
      assert.equal(norm(s.current), '0');
      await h.click('⌫');
      s = await snap(h, 'bs_4_on_zero');
      assert.equal(norm(s.current), '0');
      await h.clickMany(['7', '=']);
      s = await snap(h, 'after_7_equals');
      assert.equal(norm(s.current), '7');
    },
  },
  {
    name: 'r8_3_backspace_inside_expression',
    run: async (h) => {
      await h.clickMany(['5', '+', '1', '2']);
      let s = await snap(h, 'input');
      assert.equal(norm(s.current), '5 + 12');
      await h.click('⌫');
      s = await snap(h, 'bs_1');
      assert.equal(norm(s.current), '5 + 1');
      await h.click('⌫');
      s = await snap(h, 'bs_2');
      assert.equal(norm(s.current), '5 +');
      await h.click('4');
      s = await snap(h, 'typed_4');
      assert.equal(norm(s.current), '5 + 4');
      await h.click('=');
      s = await snap(h, 'equals');
      assert.equal(norm(s.current), '9');
    },
  },
  {
    name: 'r8_3_backspace_after_result',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      let s = await snap(h, 'result');
      assert.equal(norm(s.current), '5');
      await h.click('⌫');
      s = await snap(h, 'bs_after_result');
      assert.equal(norm(s.current), '0');
      await h.clickMany(['8', '=']);
      s = await snap(h, 'new_result');
      assert.equal(norm(s.current), '8');
    },
  },
  {
    name: 'r8_3_backspace_function_text',
    run: async (h) => {
      await h.click('sin');
      let s = await snap(h, 'after_sin');
      const prevLen = norm(s.current).length;
      assert.ok(prevLen >= 3, '函数按钮应插入函数文本');
      for (let i = 0; i < prevLen - 1; i++) {
        await h.click('⌫');
        s = await h.state();
        h.note(`after_backspace_${i + 1}`, s.current);
        assert.equal(norm(s.current).length, prevLen - (i + 1), '每次退格应精确删除一个字符');
      }
      await h.click('⌫');
      s = await snap(h, 'after_last_backspace');
      assert.equal(norm(s.current), '0');
    },
  },

  // ================= R9.1 错误检测 =================
  {
    name: 'r9_1_division_by_zero_shows_error',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const s = await snap(h, 'state');
      assertErrorShown(s, '除零');
    },
  },
  {
    name: 'r9_1_zero_over_zero_shows_error',
    run: async (h) => {
      await h.clickMany(['0', '÷', '0', '=']);
      const s = await snap(h, 'state');
      assertErrorShown(s, '0/0');
    },
  },
  {
    name: 'r9_1_sqrt_of_negative_shows_error',
    run: async (h) => {
      await h.clickMany(['√', '-', '4', ')', '=']);
      const s = await snap(h, 'state');
      assertErrorShown(s, '负数开方');
    },
  },
  {
    name: 'r9_1_log_of_zero_shows_error',
    run: async (h) => {
      await h.clickMany(['ln', '0', ')', '=']);
      const s = await snap(h, 'state');
      assertErrorShown(s, 'ln(0)');
    },
  },
  {
    name: 'r9_1_log_of_negative_shows_error',
    run: async (h) => {
      await h.clickMany(['log', '-', '3', ')', '=']);
      const s = await snap(h, 'state');
      assertErrorShown(s, 'log(-3)');
    },
  },
  {
    name: 'r9_1_unmatched_open_paren_shows_error',
    run: async (h) => {
      await h.clickMany(['(', '5', '+', '3', '=']);
      const s = await snap(h, 'state');
      assertErrorShown(s, '缺少右括号');
    },
  },
  {
    name: 'r9_1_extra_close_paren_shows_error',
    run: async (h) => {
      await h.clickMany(['5', '+', '3', ')', '=']);
      const s = await snap(h, 'state');
      assertErrorShown(s, '多余右括号');
    },
  },
  {
    name: 'r9_1_trailing_operator_shows_error',
    run: async (h) => {
      await h.clickMany(['5', '+', '=']);
      const s = await snap(h, 'state');
      assertErrorShown(s, '悬空运算符');
    },
  },
  {
    name: 'r9_1_empty_function_call_shows_error',
    run: async (h) => {
      await h.clickMany(['sin', ')', '=']);
      const s = await snap(h, 'state');
      assertErrorShown(s, '空函数调用');
    },
  },
  {
    name: 'r9_1_factorial_negative_shows_error',
    run: async (h) => {
      await h.clickMany(['n!', '-', '3', ')', '=']);
      const s = await snap(h, 'state');
      assertErrorShown(s, '负数阶乘');
    },
  },
  {
    name: 'r9_1_factorial_non_integer_shows_error',
    run: async (h) => {
      await h.clickMany(['n!', '5', '.', '5', ')', '=']);
      const s = await snap(h, 'state');
      assertErrorShown(s, '非整数阶乘 5.5!');
    },
  },

  // ================= R9.2 错误原因可区分 =================
  {
    name: 'r9_2_error_messages_distinguish_causes',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      let s = await snap(h, 'div_by_zero');
      const divMsg = norm(s.current);
      await h.clickMany(['ln', '0', ')', '=']);
      s = await snap(h, 'ln_of_zero');
      const logMsg = norm(s.current);
      assert.notEqual(divMsg, logMsg, `除零与定义域错误应给出不同提示，实际均为 ${JSON.stringify(divMsg)}`);
    },
  },

  // ================= R9.3 错误态恢复 =================
  {
    name: 'r9_3_new_input_after_error_starts_new_calculation',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      let s = await snap(h, 'error_state');
      assert.ok(ERROR_RE.test(s.current), '除零应显示错误');
      await h.clickMany(['6', '+', '3', '=']);
      s = await snap(h, 'after_recovery');
      assert.equal(norm(s.current), '9', '错误后输入 6 + 3 = 应得到 9');
      assert.ok(!/错误/.test(s.history), `历史区不应出现“错误”文本，实际 ${JSON.stringify(s.history)}`);
      assert.ok(!/错误/.test(s.current), `显示区不应出现“错误”文本，实际 ${JSON.stringify(s.current)}`);
    },
  },
  {
    name: 'r9_3_operator_after_error_does_not_use_error_as_operand',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      let s = await snap(h, 'error_state');
      assert.ok(ERROR_RE.test(s.current), '除零应显示错误');
      await h.click('+');
      s = await snap(h, 'after_operator');
      await h.click('5');
      s = await snap(h, 'after_digit_5');
      await h.click('=');
      s = await snap(h, 'after_equals');
      assert.ok(!/错误/.test(s.history), `历史区不得出现“错误 + ”“错误5”这类非法文本，实际 ${JSON.stringify(s.history)}`);
    },
  },

  // ================= R9.4 错误提示保持 =================
  {
    name: 'r9_4_error_message_persists_until_next_keypress',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      let s = await snap(h, 'immediately_after_error');
      assert.ok(ERROR_RE.test(s.current), '除零应显示错误');
      await h.wait(2500);
      s = await snap(h, 'after_2500ms_no_input');
      assert.ok(
        ERROR_RE.test(s.current),
        `错误提示应保持到用户下一次按键，实际 current=${JSON.stringify(s.current)} history=${JSON.stringify(s.history)}`
      );
    },
  },
  {
    name: 'r9_4_auto_clear_does_not_wipe_new_input',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      let s = await snap(h, 'error_state');
      assert.ok(ERROR_RE.test(s.current), '除零应显示错误');
      await h.click('7');
      s = await snap(h, 'after_digit_7');
      assert.equal(norm(s.current), '7', '错误后输入 7 应开始新的输入');
      await h.wait(2500);
      s = await snap(h, 'after_2500ms');
      assert.equal(norm(s.current), '7', '用户在错误后的新输入不应被自动清除');
    },
  },
  {
    name: 'r9_4_next_keypress_replaces_error',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      let s = await snap(h, 'error_state');
      assert.ok(ERROR_RE.test(s.current), '除零应显示错误');
      await h.click('4');
      s = await snap(h, 'after_digit_4');
      assert.equal(norm(s.current), '4', '错误后按数字键应直接以该数字开始新输入');
    },
  },
];
