const assert = require('node:assert/strict');

const ERROR_RE = /错误|error|非法|无效|NaN|undefined/i;

function isErrorText(text) {
  return typeof text === 'string' && ERROR_RE.test(text);
}

module.exports = [
  // ==================== R8.1 AC ====================
  {
    name: 'R8.1_AC_清除全部输入历史并回到初始状态',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const before = await h.state();
      h.note('before_AC', before);
      assert.equal(before.current, '5');
      assert.equal(before.history, '2 + 3');

      await h.click('AC');
      const after = await h.state();
      h.note('after_AC', after);
      assert.equal(after.current, '0');
      assert.equal(after.history, '');

      await h.clickMany(['4', '=']);
      const next = await h.state();
      h.note('after_new_input', next);
      assert.equal(next.current, '4');
      assert.equal(next.history, '4');
    },
  },
  {
    name: 'R8.1_AC_清除未完成的待处理运算',
    run: async (h) => {
      await h.clickMany(['2', '+', '3']);
      let s = await h.state();
      h.note('pending_expression', s);

      await h.click('AC');
      s = await h.state();
      h.note('after_AC', s);
      assert.equal(s.current, '0');
      assert.equal(s.history, '');

      await h.click('=');
      s = await h.state();
      h.note('after_equals', s);
      assert.equal(s.current, '0');
      assert.ok(!isErrorText(s.current), 'AC 后按 = 不应报错，实际: ' + s.current);
    },
  },
  {
    name: 'R8.1_AC_清除历史区文本',
    run: async (h) => {
      await h.clickMany(['6', '×', '7', '=']);
      let s = await h.state();
      h.note('after_calc', s);
      assert.equal(s.current, '42');
      assert.equal(s.history, '6 * 7');

      await h.click('AC');
      s = await h.state();
      h.note('after_AC', s);
      assert.equal(s.history, '');
      assert.equal(s.current, '0');
    },
  },

  // ==================== R8.2 CE ====================
  {
    name: 'R8.2_CE_单独输入数字时清空当前输入',
    run: async (h) => {
      await h.clickMany(['1', '2', '3']);
      await h.click('CE');
      const s = await h.state();
      h.note('after_CE', s);
      assert.equal(s.current, '0');
    },
  },
  {
    name: 'R8.2_CE_保留前面的运算符与操作数并可继续计算',
    run: async (h) => {
      await h.clickMany(['2', '+', '3']);
      h.note('before_CE', await h.state());
      await h.click('CE');
      h.note('after_CE', await h.state());
      await h.clickMany(['4', '=']);
      const s = await h.state();
      h.note('after_equals', s);
      assert.equal(s.current, '6', 'CE 只应清除当前操作数 3，保留 “2 + ”，继续输入 4 后应得 2+4=6');
      assert.equal(s.history, '2 + 4');
    },
  },
  {
    name: 'R8.2_CE_运算符后立即清除再输入可完成原运算',
    run: async (h) => {
      await h.clickMany(['8', '×']);
      h.note('before_CE', await h.state());
      await h.click('CE');
      h.note('after_CE', await h.state());
      await h.clickMany(['5', '=']);
      const s = await h.state();
      h.note('after_equals', s);
      assert.equal(s.current, '40', 'CE 后应保留 “8 × ”，输入 5 后应得 8×5=40');
    },
  },
  {
    name: 'R8.2_CE_多步表达式保留前缀',
    run: async (h) => {
      await h.clickMany(['1', '0', '-', '4']);
      h.note('before_CE', await h.state());
      await h.click('CE');
      h.note('after_CE', await h.state());
      await h.clickMany(['7', '=']);
      const s = await h.state();
      h.note('after_equals', s);
      assert.equal(s.current, '3', 'CE 后应保留 “10 - ”，输入 7 后应得 10-7=3');
    },
  },

  // ==================== R8.3 退格 ====================
  {
    name: 'R8.3_退格逐字符删除',
    run: async (h) => {
      await h.clickMany(['1', '2', '3']);
      await h.click('⌫');
      let s = await h.state();
      h.note('after_1_backspace', s);
      assert.equal(s.current, '12');
      await h.click('⌫');
      s = await h.state();
      h.note('after_2_backspace', s);
      assert.equal(s.current, '1');
    },
  },
  {
    name: 'R8.3_退格到只剩一个字符或空时回到_0',
    run: async (h) => {
      await h.click('5');
      await h.click('⌫');
      let s = await h.state();
      h.note('single_char_backspace', s);
      assert.equal(s.current, '0');
      await h.click('⌫');
      s = await h.state();
      h.note('zero_backspace', s);
      assert.equal(s.current, '0');
    },
  },
  {
    name: 'R8.3_退格后继续输入数字',
    run: async (h) => {
      await h.clickMany(['1', '2']);
      await h.click('⌫');
      await h.click('3');
      let s = await h.state();
      h.note('after_continue_input', s);
      assert.equal(s.current, '13');
      await h.click('=');
      s = await h.state();
      h.note('after_equals', s);
      assert.equal(s.current, '13');
    },
  },
  {
    name: 'R8.3_表达式内退格后继续输入并求值',
    run: async (h) => {
      await h.clickMany(['1', '+', '2']);
      let s = await h.state();
      h.note('expression', s);
      assert.equal(s.current, '1 + 2');
      await h.click('⌫');
      s = await h.state();
      h.note('after_backspace', s);
      assert.equal(s.current, '1 + ');
      await h.clickMany(['5', '=']);
      s = await h.state();
      h.note('after_equals', s);
      assert.equal(s.current, '6');
      assert.equal(s.history, '1 + 5');
    },
  },
  {
    name: 'R8.3_连续退格全部删除后回到_0',
    run: async (h) => {
      await h.clickMany(['7', '8', '9']);
      for (let i = 0; i < 3; i++) {
        await h.click('⌫');
      }
      let s = await h.state();
      h.note('after_3_backspace', s);
      assert.equal(s.current, '0');
      await h.click('4');
      s = await h.state();
      h.note('after_new_digit', s);
      assert.equal(s.current, '4');
    },
  },
  {
    name: 'R8.3_键盘_Backspace_删除最后一个字符',
    run: async (h) => {
      await h.clickMany(['4', '5']);
      await h.pressKey('Backspace');
      const s = await h.state();
      h.note('after_backspace_key', s);
      assert.equal(s.current, '4');
    },
  },

  // ==================== R9.1 错误显示 ====================
  {
    name: 'R9.1_除零应给出错误提示',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      const s = await h.state();
      h.note('divide_by_zero', s);
      assert.ok(isErrorText(s.current), '除零应显示错误，实际显示: ' + s.current);
    },
  },
  {
    name: 'R9.1_零除以零应给出错误提示',
    run: async (h) => {
      await h.clickMany(['0', '÷', '0', '=']);
      const s = await h.state();
      h.note('zero_div_zero', s);
      assert.ok(isErrorText(s.current), '0÷0 应显示错误，实际显示: ' + s.current);
    },
  },
  {
    name: 'R9.1_负数开平方应给出错误提示',
    run: async (h) => {
      await h.clickMany(['√', '-', '4', ')', '=']);
      const s = await h.state();
      h.note('sqrt_negative', s);
      assert.ok(isErrorText(s.current), '负数开平方应显示错误，实际显示: ' + s.current);
    },
  },
  {
    name: 'R9.1_对零取常用对数应给出错误提示',
    run: async (h) => {
      await h.clickMany(['log', '0', ')', '=']);
      const s = await h.state();
      h.note('log_zero', s);
      assert.ok(isErrorText(s.current), 'log(0) 应显示错误，实际显示: ' + s.current);
    },
  },
  {
    name: 'R9.1_对负数取自然对数应给出错误提示',
    run: async (h) => {
      await h.clickMany(['ln', '-', '5', ')', '=']);
      const s = await h.state();
      h.note('ln_negative', s);
      assert.ok(isErrorText(s.current), 'ln(-5) 应显示错误，实际显示: ' + s.current);
    },
  },
  {
    name: 'R9.1_左括号不匹配应给出错误提示',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', '=']);
      const s = await h.state();
      h.note('unclosed_paren', s);
      assert.ok(isErrorText(s.current), '括号不匹配应显示错误，实际显示: ' + s.current);
    },
  },
  {
    name: 'R9.1_多余右括号应给出错误提示',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', ')', '=']);
      const s = await h.state();
      h.note('extra_close_paren', s);
      assert.ok(isErrorText(s.current), '多余右括号应显示错误，实际显示: ' + s.current);
    },
  },
  {
    name: 'R9.1_空括号应给出错误提示',
    run: async (h) => {
      await h.clickMany(['(', ')', '=']);
      const s = await h.state();
      h.note('empty_paren', s);
      assert.ok(isErrorText(s.current), '空括号应显示错误，实际显示: ' + s.current);
    },
  },
  {
    name: 'R9.1_以运算符结尾的表达式应给出错误提示',
    run: async (h) => {
      await h.clickMany(['5', '+', '=']);
      const s = await h.state();
      h.note('trailing_operator', s);
      assert.ok(isErrorText(s.current), '语法非法表达式应显示错误，实际显示: ' + s.current);
    },
  },
  {
    name: 'R9.1_函数缺少右括号应给出错误提示',
    run: async (h) => {
      await h.clickMany(['√', '4', '=']);
      const s = await h.state();
      h.note('func_missing_paren', s);
      assert.ok(isErrorText(s.current), '函数缺少右括号应显示错误，实际显示: ' + s.current);
    },
  },

  // ==================== R9.2 错误提示区分 ====================
  {
    name: 'R9.2_不同错误原因应给出可区分的提示',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      const div = await h.state();
      h.note('divide_by_zero', div);

      await h.clickMany(['√', '-', '4', ')', '=']);
      const sqrt = await h.state();
      h.note('sqrt_negative', sqrt);

      await h.clickMany(['log', '0', ')', '=']);
      const log = await h.state();
      h.note('log_zero', log);

      const msgs = [div.current, sqrt.current, log.current];
      h.note('messages', msgs);
      assert.ok(
        new Set(msgs).size > 1,
        '除零与定义域错误应给出可区分的提示，实际全部为: ' + JSON.stringify(msgs)
      );
    },
  },

  // ==================== R9.3 错误后恢复 ====================
  {
    name: 'R9.3_错误后按数字可直接开始新计算',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      let s = await h.state();
      h.note('error_state', s);

      await h.click('5');
      s = await h.state();
      h.note('after_digit', s);
      assert.equal(s.current, '5');

      await h.click('=');
      s = await h.state();
      h.note('after_equals', s);
      assert.equal(s.current, '5');
      assert.equal(s.history, '5');
    },
  },
  {
    name: 'R9.3_错误后按运算符不得把错误当作操作数',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      h.note('error_state', await h.state());

      await h.click('×');
      h.note('after_operator', await h.state());

      await h.click('2');
      const s = await h.state();
      h.note('after_operator_digit', s);
      assert.ok(!/错误/.test(s.current), '“错误”不得成为操作数，实际 current=' + s.current);
      assert.ok(!/错误/.test(s.history), '历史区不得出现含“错误”的非法文本，实际 history=' + s.history);
    },
  },
  {
    name: 'R9.3_错误后按运算符加等号历史区不得出现错误文本',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      await h.click('+');
      await h.click('2');
      await h.click('=');
      const s = await h.state();
      h.note('state', s);
      assert.ok(!/错误/.test(s.history), '历史区不得出现“错误2”这类非法文本，实际 history=' + s.history);
    },
  },
  {
    name: 'R9.3_错误后按函数键可开始新计算',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      h.note('error_state', await h.state());

      await h.clickMany(['sin', '9', '0', ')', '=']);
      const s = await h.state();
      h.note('after_sin_calc', s);
      assert.equal(s.current, '1');
      assert.equal(s.history, 'sin(90)');
    },
  },

  // ==================== R9.4 错误提示保持 ====================
  {
    name: 'R9.4_错误提示应保持到下一次按键',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      let s = await h.state();
      h.note('immediately', s);
      assert.ok(isErrorText(s.current), '出错后应立即显示错误，实际: ' + s.current);

      await h.wait(600);
      s = await h.state();
      h.note('after_600ms', s);
      assert.ok(isErrorText(s.current), '无按键 600ms 后错误提示不应消失，实际: ' + s.current);

      await h.wait(2000);
      s = await h.state();
      h.note('after_2600ms', s);
      assert.ok(isErrorText(s.current), '用户未按键时错误提示不应自动清空，实际: ' + s.current);
    },
  },
  {
    name: 'R9.4_错误后的自动清除不得抹掉用户的新输入',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      h.note('error_state', await h.state());

      await h.click('5');
      let s = await h.state();
      h.note('typed_5', s);
      assert.equal(s.current, '5');

      await h.wait(2400);
      s = await h.state();
      h.note('after_2400ms', s);
      assert.equal(s.current, '5', '用户已开始新输入，错误定时器不应把内容清空');
    },
  },
];
