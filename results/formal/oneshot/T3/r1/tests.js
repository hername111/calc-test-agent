const assert = require('node:assert/strict');

async function snap(h, label) {
  const s = await h.state();
  h.note(label, { current: s.current, history: s.history });
  return s;
}

module.exports = [
  // ===================== R8.1 AC =====================
  {
    name: 'R8.1 AC 清除当前输入与历史',
    run: async (h) => {
      await h.clickMany(['5', '+', '3', '=']);
      let s = await snap(h, '按等号后');
      assert.equal(s.current, '8');
      assert.equal(s.history, '5 + 3');
      await h.click('AC');
      s = await snap(h, '按 AC 后');
      assert.equal(s.current, '0', 'AC 后 current 应回到 0');
      assert.equal(s.history, '', 'AC 后 history 应清空');
    },
  },
  {
    name: 'R8.1 AC 清除待处理运算',
    run: async (h) => {
      await h.clickMany(['5', '+']);
      await snap(h, '输入 5 + 后');
      await h.click('AC');
      let s = await snap(h, '按 AC 后');
      assert.equal(s.current, '0');
      await h.clickMany(['3', '=']);
      s = await snap(h, 'AC 后输入 3 并按等号');
      assert.equal(s.current, '3', 'AC 后不应残留待处理的 5 +');
      assert.ok(!s.history.includes('5'), '待处理运算中的 5 应已被 AC 清除');
      assert.ok(!s.history.includes('+'), '待处理的运算符应已被 AC 清除');
    },
  },
  {
    name: 'R8.1 AC 后重新输入不追加旧数字',
    run: async (h) => {
      await h.clickMany(['1', '2', '3']);
      let s = await snap(h, '输入 123 后');
      assert.equal(s.current, '123');
      await h.click('AC');
      await h.click('7');
      s = await snap(h, 'AC 后输入 7');
      assert.equal(s.current, '7');
    },
  },
  {
    name: 'R8.1 错误后 AC 清除错误与历史',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      let s = await snap(h, '错误态');
      assert.equal(s.current, '错误');
      await h.click('AC');
      s = await snap(h, '按 AC 后');
      assert.equal(s.current, '0');
      assert.equal(s.history, '');
    },
  },

  // ===================== R8.2 CE =====================
  {
    name: 'R8.2 CE 后继续输入并完成加法运算',
    run: async (h) => {
      await h.clickMany(['1', '2', '+', '3', '4']);
      let s = await snap(h, '输入 12 + 34 后');
      assert.equal(s.current, '12 + 34');
      await h.click('CE');
      s = await snap(h, '按 CE 后');
      h.note('CE 后 current', s.current);
      await h.clickMany(['5', '=']);
      s = await snap(h, 'CE 后输入 5 并按等号');
      assert.equal(s.current, '17', 'CE 应只清除当前操作数 34，保留 12 +，继续输入 5 应得到 17');
    },
  },
  {
    name: 'R8.2 CE 后继续输入并完成乘法运算',
    run: async (h) => {
      await h.clickMany(['8', '×', '6']);
      let s = await snap(h, '输入 8 × 6 后');
      assert.equal(s.current, '8 * 6');
      await h.click('CE');
      s = await snap(h, '按 CE 后');
      h.note('CE 后 current', s.current);
      await h.clickMany(['2', '=']);
      s = await snap(h, 'CE 后输入 2 并按等号');
      assert.equal(s.current, '16', 'CE 应只清除 6，保留 8 ×，继续输入 2 应得到 16');
    },
  },
  {
    name: 'R8.2 CE 只清除当前操作数并保留前面的运算符',
    run: async (h) => {
      await h.clickMany(['9', '+', '7']);
      await snap(h, '输入 9 + 7 后');
      await h.click('CE');
      const s = await snap(h, '按 CE 后');
      assert.ok(s.current.includes('9'), 'CE 后应保留前面已输入的操作数 9 与运算符，实际 current=' + s.current);
    },
  },

  // ===================== R8.3 退格 =====================
  {
    name: 'R8.3 退格逐字符删除多位数',
    run: async (h) => {
      await h.clickMany(['1', '2', '3']);
      let s = await snap(h, '输入 123 后');
      assert.equal(s.current, '123');
      await h.click('⌫');
      s = await snap(h, '退格一次');
      assert.equal(s.current, '12');
      await h.click('⌫');
      s = await snap(h, '退格两次');
      assert.equal(s.current, '1');
      await h.click('⌫');
      s = await snap(h, '退格三次');
      assert.equal(s.current, '0', '只剩一个字符时退格应回到 0');
    },
  },
  {
    name: 'R8.3 退格删除表达式末位并保留运算符',
    run: async (h) => {
      await h.clickMany(['5', '+', '3', '4']);
      let s = await snap(h, '输入 5 + 34 后');
      assert.equal(s.current, '5 + 34');
      await h.click('⌫');
      s = await snap(h, '退格一次');
      assert.equal(s.current, '5 + 3', '退格应只删除最后一个字符 4');
      await h.click('=');
      s = await snap(h, '按等号后');
      assert.equal(s.current, '8');
    },
  },
  {
    name: 'R8.3 退格在单字符输入时回到 0',
    run: async (h) => {
      await h.click('7');
      await snap(h, '输入 7 后');
      await h.click('⌫');
      const s = await snap(h, '退格一次');
      assert.equal(s.current, '0');
    },
  },
  {
    name: 'R8.3 退格在初始状态保持 0',
    run: async (h) => {
      const before = await snap(h, '初始状态');
      assert.equal(before.current, '0');
      await h.click('⌫');
      const s = await snap(h, '初始状态退格后');
      assert.equal(s.current, '0');
    },
  },
  {
    name: 'R8.3 键盘 Backspace 删除末位字符',
    run: async (h) => {
      await h.typeKeys('123');
      let s = await snap(h, '键盘输入 123 后');
      assert.equal(s.current, '123');
      await h.pressKey('Backspace');
      s = await snap(h, '按下 Backspace 后');
      assert.equal(s.current, '12', 'Backspace 应删除最后一个字符');
    },
  },
  {
    name: 'R8.3 退格逐字符删除函数输入',
    run: async (h) => {
      await h.click('√');
      let s = await snap(h, '点击 √ 后');
      assert.equal(s.current, 'sqrt(');
      await h.click('⌫');
      s = await snap(h, '退格一次');
      assert.equal(s.current, 'sqrt');
      await h.click('⌫');
      s = await snap(h, '退格两次');
      assert.equal(s.current, 'sqr');
    },
  },

  // ===================== R9.1 错误显示 =====================
  {
    name: 'R9.1 除以零显示错误',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const s = await snap(h, '5 ÷ 0 = 后');
      assert.ok(!s.current.includes('Infinity'), '不得显示 Infinity');
      assert.equal(s.current, '错误');
    },
  },
  {
    name: 'R9.1 括号内除以零显示错误',
    run: async (h) => {
      await h.clickMany(['5', '÷', '(', '3', '-', '3', ')', '=']);
      const s = await snap(h, '5 ÷ (3 - 3) = 后');
      assert.ok(!s.current.includes('Infinity'), '不得显示 Infinity');
      assert.equal(s.current, '错误');
    },
  },
  {
    name: 'R9.1 负数开方显示错误',
    run: async (h) => {
      await h.clickMany(['√', '0', '-', '1', ')', '=']);
      const s = await snap(h, '√(0-1) 按等号后');
      assert.ok(!s.current.includes('NaN'), '不得显示 NaN');
      assert.equal(s.current, '错误');
    },
  },
  {
    name: 'R9.1 对零取对数显示错误',
    run: async (h) => {
      await h.clickMany(['log', '0', ')', '=']);
      const s = await snap(h, 'log(0) 按等号后');
      assert.ok(!s.current.includes('Infinity'), '不得显示 Infinity');
      assert.equal(s.current, '错误');
    },
  },
  {
    name: 'R9.1 对负数取自然对数显示错误',
    run: async (h) => {
      await h.clickMany(['ln', '0', '-', '1', ')', '=']);
      const s = await snap(h, 'ln(0-1) 按等号后');
      assert.ok(!s.current.includes('NaN'), '不得显示 NaN');
      assert.equal(s.current, '错误');
    },
  },
  {
    name: 'R9.1 阶乘定义域错误显示错误',
    run: async (h) => {
      await h.clickMany(['n!', '0', '-', '1', ')', '=']);
      const s = await snap(h, 'factorial(0-1) 按等号后');
      assert.ok(!s.current.includes('NaN'), '不得显示 NaN');
      assert.equal(s.current, '错误');
    },
  },
  {
    name: 'R9.1 缺少右括号显示错误',
    run: async (h) => {
      await h.clickMany(['(', '5', '=']);
      const s = await snap(h, '(5 按等号后');
      assert.equal(s.current, '错误');
    },
  },
  {
    name: 'R9.1 多余右括号显示错误',
    run: async (h) => {
      await h.clickMany(['5', '+', '2', ')', '=']);
      const s = await snap(h, '5 + 2) 按等号后');
      assert.equal(s.current, '错误');
    },
  },
  {
    name: 'R9.1 运算符后缺操作数显示错误',
    run: async (h) => {
      await h.clickMany(['5', '+', '=']);
      const s = await snap(h, '5 + 按等号后');
      assert.equal(s.current, '错误');
    },
  },
  {
    name: 'R9.1 空括号显示错误',
    run: async (h) => {
      await h.clickMany(['(', ')', '=']);
      const s = await snap(h, '() 按等号后');
      assert.equal(s.current, '错误');
    },
  },

  // ===================== R9.2 错误提示区分 =====================
  {
    name: 'R9.2 不同错误原因应显示可区分的错误提示',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      const div = await snap(h, '除零后的提示');
      await h.clickMany(['√', '0', '-', '1', ')', '=']);
      const dom = await snap(h, '负数开方后的提示');
      h.note('除零提示文本', div.current);
      h.note('定义域提示文本', dom.current);
      assert.equal(div.current, '错误', '除零应显示错误');
      assert.equal(dom.current, '错误', '定义域错误应显示错误');
      assert.notEqual(
        div.current,
        dom.current,
        '除零与定义域错误的提示文本应可区分，但两者都为“' + div.current + '”'
      );
    },
  },

  // ===================== R9.3 错误态恢复 =====================
  {
    name: 'R9.3 错误后输入数字开始新的合法计算',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      let s = await snap(h, '错误态');
      assert.equal(s.current, '错误');
      await h.click('2');
      s = await snap(h, '错误后输入 2');
      assert.equal(s.current, '2', '错误后输入数字应开始新计算，而不是与“错误”拼接');
      await h.clickMany(['+', '3', '=']);
      s = await snap(h, '计算 2 + 3 后');
      assert.equal(s.current, '5');
      assert.equal(s.history, '2 + 3');
    },
  },
  {
    name: 'R9.3 错误后按运算符再输入数字不产生错误2',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      let s = await snap(h, '错误态');
      assert.equal(s.current, '错误');
      await h.click('+');
      s = await snap(h, '错误后按 +');
      h.note('按 + 后 history', s.history);
      await h.click('2');
      s = await snap(h, '再输入 2');
      assert.equal(s.current, '2', '错误后按运算符再输入数字应得到 2，实际得到“' + s.current + '”');
    },
  },
  {
    name: 'R9.3 错误操作数不进入历史区',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      await snap(h, '错误态');
      await h.clickMany(['+', '2', '=']);
      const s = await snap(h, '错误后按 + 2 = 后');
      assert.ok(
        !s.history.includes('错误'),
        '历史区不得出现“错误2”“错误 +”这类非法文本，实际 history=' + s.history
      );
      assert.ok(!s.current.includes('错误2'), 'current 不得出现“错误2”，实际=' + s.current);
    },
  },
  {
    name: 'R9.3 错误后按 AC 可开始新的合法计算',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      await snap(h, '错误态');
      await h.click('AC');
      await snap(h, '按 AC 后');
      await h.clickMany(['4', '+', '4', '=']);
      const s = await snap(h, '计算 4 + 4 后');
      assert.equal(s.current, '8');
    },
  },
  {
    name: 'R9.3 错误后新输入的计算不被自动清空计时器清除',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      await snap(h, '错误刚出现');
      await h.wait(1500);
      let s = await snap(h, '等待 1.5 秒后');
      assert.equal(s.current, '错误');
      await h.clickMany(['2', '+', '3']);
      s = await snap(h, '输入 2 + 3 后');
      await h.wait(800);
      s = await snap(h, '再等待 0.8 秒后');
      assert.equal(
        s.current,
        '2 + 3',
        '错误后用户新输入的表达式不应被自动清空计时器清除，实际=' + s.current
      );
    },
  },

  // ===================== R9.4 错误提示保持 =====================
  {
    name: 'R9.4 错误提示在无操作时应保持',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      let s = await snap(h, '错误刚出现');
      assert.equal(s.current, '错误');
      await h.wait(1000);
      s = await snap(h, '等待 1 秒后');
      assert.equal(s.current, '错误', '未按键时错误提示应保持显示');
    },
  },
  {
    name: 'R9.4 错误提示不应自动清空',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      let s = await snap(h, '错误刚出现');
      assert.equal(s.current, '错误');
      await h.wait(2600);
      s = await snap(h, '等待 2.6 秒且未做任何操作后');
      assert.equal(
        s.current,
        '错误',
        '错误提示应保持到用户下一次按键，不应自动清空；实际 current=' + s.current + ' history=' + s.history
      );
      assert.equal(s.history, '5 / 0');
    },
  },
];
