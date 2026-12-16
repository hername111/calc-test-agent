const assert = require('node:assert/strict');

const isErrorText = (t) => /错误|error|Error|ERROR|非法|无效/.test(t);

module.exports = [
  // ================= R8.1 AC =================
  {
    name: 'R8.1 AC 清除全部输入、历史与待处理运算',
    run: async (h) => {
      await h.clickMany(['5', '+']);
      const before = await h.state();
      h.note('AC 前状态', before);
      await h.click('AC');
      const after = await h.state();
      h.note('AC 后状态', after);
      assert.equal(after.current, '0', `AC 后当前输入应为 0，实际 "${after.current}"`);
      assert.equal(after.history, '', `AC 后历史区应为空，实际 "${after.history}"`);
      await h.clickMany(['4', '=']);
      const s2 = await h.state();
      h.note('AC 后 4 = 状态', s2);
      assert.equal(s2.current, '4', `AC 后不应残留待处理运算，实际 "${s2.current}"`);
    },
  },
  {
    name: 'R8.1 AC 清除已完成计算的历史记录',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const before = await h.state();
      h.note('AC 前状态', before);
      assert.equal(before.current, '5');
      await h.click('AC');
      const after = await h.state();
      h.note('AC 后状态', after);
      assert.equal(after.current, '0', `AC 后当前输入应为 0，实际 "${after.current}"`);
      assert.equal(after.history, '', `AC 后历史区应为空，实际 "${after.history}"`);
      await h.click('7');
      const typed = await h.state();
      h.note('AC 后输入 7', typed);
      assert.equal(typed.current, '7', `AC 后输入应得到 7，实际 "${typed.current}"`);
    },
  },
  {
    name: 'R8.1 AC 可清除错误态并回到初始状态',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      h.note('错误态', await h.state());
      await h.click('AC');
      const after = await h.state();
      h.note('错误后 AC', after);
      assert.equal(after.current, '0', `错误后 AC 应回到 0，实际 "${after.current}"`);
      assert.equal(after.history, '', `错误后 AC 应清空历史，实际 "${after.history}"`);
      await h.clickMany(['2', '+', '3', '=']);
      const s2 = await h.state();
      h.note('之后 2+3=', s2);
      assert.equal(s2.current, '5', `AC 后应可正常计算 2+3=5，实际 "${s2.current}"`);
    },
  },

  // ================= R8.2 CE =================
  {
    name: 'R8.2 CE 只清除当前操作数并保留前置运算（5 + 3 CE → 继续输入）',
    run: async (h) => {
      await h.clickMany(['5', '+', '3']);
      const before = await h.state();
      h.note('CE 前状态', before);
      await h.click('CE');
      const mid = await h.state();
      h.note('CE 后状态', mid);
      await h.click('3');
      const typed = await h.state();
      h.note('CE 后输入 3', typed);
      await h.click('=');
      const res = await h.state();
      h.note('按 = 后状态', res);
      assert.equal(res.current, '8', `5 + (CE) 3 = 应为 8（保留前置 "5 +"），实际 "${res.current}"`);
    },
  },
  {
    name: 'R8.2 CE 保留前置运算符（12 + 34 CE 5 = 应为 17）',
    run: async (h) => {
      await h.clickMany(['1', '2', '+', '3', '4']);
      h.note('CE 前状态', await h.state());
      await h.click('CE');
      h.note('CE 后状态', await h.state());
      await h.clickMany(['5', '=']);
      const res = await h.state();
      h.note('按 = 后状态', res);
      assert.equal(res.current, '17', `12 + (CE) 5 = 应为 17，实际 "${res.current}"`);
    },
  },
  {
    name: 'R8.2 CE 后继续输入的运算结果（6 × 7 CE 2 = 应为 12）',
    run: async (h) => {
      await h.clickMany(['6', '×', '7']);
      h.note('CE 前状态', await h.state());
      await h.click('CE');
      h.note('CE 后状态', await h.state());
      await h.clickMany(['2', '=']);
      const res = await h.state();
      h.note('按 = 后状态', res);
      assert.equal(res.current, '12', `6 × (CE) 2 = 应为 12，实际 "${res.current}"`);
    },
  },

  // ================= R8.3 退格 =================
  {
    name: 'R8.3 退格删除当前输入最后一个字符',
    run: async (h) => {
      await h.clickMany(['1', '2', '3', '4', '5']);
      h.note('退格前', await h.state());
      await h.click('⌫');
      let s = await h.state();
      h.note('退格 1 次', s);
      assert.equal(s.current, '1234', `第一次退格后应为 1234，实际 "${s.current}"`);
      await h.click('⌫');
      s = await h.state();
      h.note('退格 2 次', s);
      assert.equal(s.current, '123', `第二次退格后应为 123，实际 "${s.current}"`);
    },
  },
  {
    name: 'R8.3 只剩一个字符时退格回到 0 且可继续输入',
    run: async (h) => {
      await h.click('7');
      await h.click('⌫');
      let s = await h.state();
      h.note('7 退格后', s);
      assert.equal(s.current, '0', `单字符退格后应为 0，实际 "${s.current}"`);
      await h.click('⌫');
      s = await h.state();
      h.note('0 再退格后', s);
      assert.equal(s.current, '0', `空输入退格后应保持 0，实际 "${s.current}"`);
      await h.clickMany(['3', '+', '4', '=']);
      s = await h.state();
      h.note('退格后 3+4=', s);
      assert.equal(s.current, '7', `退格清空后继续输入应正常计算，实际 "${s.current}"`);
    },
  },
  {
    name: 'R8.3 表达式中连续退格删除到只剩前一操作数',
    run: async (h) => {
      await h.clickMany(['9', '+', '8']);
      h.note('退格前', await h.state());
      for (let i = 0; i < 4; i++) {
        await h.click('⌫');
      }
      const s = await h.state();
      h.note('连续 4 次退格后', s);
      assert.equal(s.current, '9', `9 + 8 连续 4 次退格后应剩 "9"，实际 "${s.current}"`);
      await h.click('=');
      const r = await h.state();
      h.note('按 = 后', r);
      assert.equal(r.current, '9', `剩 "9" 按 = 应为 9，实际 "${r.current}"`);
    },
  },
  {
    name: 'R8.3 退格后继续输入完成新计算',
    run: async (h) => {
      await h.clickMany(['2', '5']);
      await h.click('⌫');
      h.note('退格后', await h.state());
      await h.clickMany(['+', '5', '=']);
      const s = await h.state();
      h.note('25 退格成 2 后 +5=', s);
      assert.equal(s.current, '7', `25 退格为 2 后计算 2+5 应为 7，实际 "${s.current}"`);
    },
  },

  // ================= R9.1 错误显示 =================
  {
    name: 'R9.1 除数为零显示错误',
    run: async (h) => {
      await h.clickMany(['8', '÷', '0', '=']);
      const s = await h.state();
      h.note('8÷0= 状态', s);
      assert.ok(!/Infinity|NaN/i.test(s.current), `除零不应显示 Infinity/NaN，实际 "${s.current}"`);
      assert.ok(isErrorText(s.current), `除零应显示错误提示，实际 "${s.current}"`);
    },
  },
  {
    name: 'R9.1 括号形式除数为零显示错误（6 ÷ (2-2)）',
    run: async (h) => {
      await h.clickMany(['6', '÷', '(', '2', '-', '2', ')', '=']);
      const s = await h.state();
      h.note('6÷(2-2)= 状态', s);
      assert.ok(!/Infinity|NaN/i.test(s.current), `除零不应显示 Infinity/NaN，实际 "${s.current}"`);
      assert.ok(isErrorText(s.current), `括号除数为零应显示错误提示，实际 "${s.current}"`);
    },
  },
  {
    name: 'R9.1 负数开平方显示错误',
    run: async (h) => {
      await h.clickMany(['√', '-', '4', ')', '=']);
      const s = await h.state();
      h.note('√(-4)= 状态', s);
      assert.ok(!/NaN|Infinity/i.test(s.current), `负数开方不应显示 NaN/Infinity，实际 "${s.current}"`);
      assert.ok(isErrorText(s.current), `负数开方应显示错误提示，实际 "${s.current}"`);
    },
  },
  {
    name: 'R9.1 对非正数取对数显示错误',
    run: async (h) => {
      await h.clickMany(['log', '0', ')', '=']);
      const s1 = await h.state();
      h.note('log(0) 状态', s1);
      assert.ok(isErrorText(s1.current), `log(0) 应显示错误提示，实际 "${s1.current}"`);
      await h.click('AC');
      await h.clickMany(['ln', '-', '1', ')', '=']);
      const s2 = await h.state();
      h.note('ln(-1) 状态', s2);
      assert.ok(!/NaN|Infinity/i.test(s2.current), `ln(-1) 不应显示 NaN/Infinity，实际 "${s2.current}"`);
      assert.ok(isErrorText(s2.current), `ln(-1) 应显示错误提示，实际 "${s2.current}"`);
    },
  },
  {
    name: 'R9.1 括号不匹配与不完整表达式显示错误',
    run: async (h) => {
      await h.clickMany(['(', '5', '=']);
      const s1 = await h.state();
      h.note('(5= 状态', s1);
      assert.ok(isErrorText(s1.current), `缺少右括号应显示错误提示，实际 "${s1.current}"`);
      await h.click('AC');
      await h.clickMany(['5', '+', '=']);
      const s2 = await h.state();
      h.note('5+= 状态', s2);
      assert.ok(isErrorText(s2.current), `运算符后直接按 = 应显示错误提示，实际 "${s2.current}"`);
      await h.click('AC');
      await h.clickMany([')', '5', '=']);
      const s3 = await h.state();
      h.note(')5= 状态', s3);
      assert.ok(isErrorText(s3.current), `多余右括号应显示错误提示，实际 "${s3.current}"`);
    },
  },
  {
    name: 'R9.1 语法非法（连续运算符）显示错误',
    run: async (h) => {
      await h.clickMany(['2', '+', '×', '3', '=']);
      const s = await h.state();
      h.note('2 + × 3 = 状态', s);
      assert.ok(!/NaN|Infinity/i.test(s.current), `语法非法不应显示 NaN/Infinity，实际 "${s.current}"`);
      assert.ok(isErrorText(s.current), `语法非法应显示错误提示，实际 "${s.current}"`);
    },
  },
  {
    name: 'R9.1 阶乘定义域错误显示错误',
    run: async (h) => {
      await h.clickMany(['n!', '-', '3', ')', '=']);
      const s = await h.state();
      h.note('(-3)! 状态', s);
      assert.ok(!/NaN|Infinity/i.test(s.current), `负数阶乘不应显示 NaN/Infinity，实际 "${s.current}"`);
      assert.ok(isErrorText(s.current), `负数阶乘应显示错误提示，实际 "${s.current}"`);
    },
  },
  {
    name: 'R9.1 初始状态直接按 = 不产生 NaN/Infinity 且页面不崩溃',
    run: async (h) => {
      const s0 = await h.state();
      h.note('初始状态', s0);
      await h.click('=');
      const s1 = await h.state();
      h.note('直接按 = 后', s1);
      assert.ok(!/NaN|Infinity/i.test(s1.current), `直接按 = 不应出现 NaN/Infinity，实际 "${s1.current}"`);
      assert.ok(/^(0|$)/.test(s1.current) || isErrorText(s1.current), `直接按 = 应保持 0 或给出错误，实际 "${s1.current}"`);
      await h.clickMany(['2', '+', '3', '=']);
      const s2 = await h.state();
      h.note('之后 2+3=', s2);
      assert.equal(s2.current, '5', `错误后页面应可继续计算 2+3=5，实际 "${s2.current}"`);
    },
  },

  // ================= R9.2 错误提示可区分 =================
  {
    name: 'R9.2 除零与定义域错误提示应可区分',
    run: async (h) => {
      await h.clickMany(['8', '÷', '0', '=']);
      const div = await h.state();
      h.note('除零提示', div);
      await h.click('AC');
      await h.clickMany(['√', '-', '4', ')', '=']);
      const sqrt = await h.state();
      h.note('负数开方提示', sqrt);
      assert.ok(isErrorText(div.current), `除零应显示错误，实际 "${div.current}"`);
      assert.ok(isErrorText(sqrt.current), `负数开方应显示错误，实际 "${sqrt.current}"`);
      assert.notEqual(
        div.current,
        sqrt.current,
        `除零与负数开方应给出可区分的错误提示，实际两者均为 "${div.current}"`
      );
    },
  },

  // ================= R9.3 错误后状态恢复 =================
  {
    name: 'R9.3 错误后直接输入数字可开始新的合法计算',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      h.note('错误态', await h.state());
      await h.clickMany(['4', '+', '2', '=']);
      const s = await h.state();
      h.note('错误后 4+2=', s);
      assert.equal(s.current, '6', `错误后输入 4+2= 应为 6，实际 "${s.current}"`);
    },
  },
  {
    name: 'R9.3 错误后按乘号不得把错误当作左操作数',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      const err = await h.state();
      h.note('错误态', err);
      await h.click('×');
      const afterOp = await h.state();
      h.note('错误后按 ×', afterOp);
      await h.click('2');
      const afterNum = await h.state();
      h.note('错误后按 × 再按 2', afterNum);
      assert.ok(
        !/错误/.test(afterNum.current) && !/错误/.test(afterNum.history),
        `错误后按 × 再输入 2 不应出现 "错误 *" / "错误2" 等非法文本，实际 current="${afterNum.current}" history="${afterNum.history}"`
      );
    },
  },
  {
    name: 'R9.3 错误后按加号继续输入不得产生错误与数字拼接',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      h.note('错误态', await h.state());
      await h.click('+');
      h.note('错误后按 +', await h.state());
      await h.click('3');
      const s = await h.state();
      h.note('错误后按 + 再按 3', s);
      assert.ok(
        !/错误/.test(s.current) && !/错误/.test(s.history),
        `错误后按 + 再输入 3 不应出现 "错误 +" / "错误3" 等非法文本，实际 current="${s.current}" history="${s.history}"`
      );
    },
  },

  // ================= R9.4 错误提示保持 =================
  {
    name: 'R9.4 错误提示在用户未操作时应保持显示',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const s1 = await h.state();
      h.note('错误刚出现', s1);
      assert.ok(isErrorText(s1.current), `除零应显示错误，实际 "${s1.current}"`);
      await h.wait(1500);
      const s2 = await h.state();
      h.note('等待 1.5 秒后', s2);
      await h.wait(1500);
      const s3 = await h.state();
      h.note('等待 3.0 秒后（期间无任何操作）', s3);
      assert.ok(
        isErrorText(s3.current),
        `用户未操作时错误提示应保持，实际 3 秒后 current="${s3.current}" history="${s3.history}"`
      );
    },
  },
  {
    name: 'R9.4 错误后的自动清空不应抹掉用户的新输入',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      h.note('错误态', await h.state());
      await h.wait(300);
      await h.click('7');
      const s1 = await h.state();
      h.note('错误后立即输入 7', s1);
      assert.equal(s1.current, '7', `错误后输入 7 应显示 7，实际 "${s1.current}"`);
      await h.wait(2500);
      const s2 = await h.state();
      h.note('再等待 2.5 秒后（无操作）', s2);
      assert.equal(s2.current, '7', `等待期间不应自动清空用户已输入的内容，实际 current="${s2.current}"`);
    },
  },
];
