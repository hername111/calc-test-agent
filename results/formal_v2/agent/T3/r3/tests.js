const assert = require('node:assert/strict');

// 辅助：读取状态并记录
async function snap(h, tag) {
  const s = await h.state();
  h.note(tag, s);
  return s;
}

module.exports = [
  // ---------------- R8.1 AC ----------------
  {
    name: 'R8.1 AC 清除结果与历史回到初始状态',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const before = await snap(h, '按AC前');
      assert.equal(before.current, '5', '2+3 结果应为 5');
      assert.equal(before.history, '2 + 3', '历史应为 2 + 3');
      await h.click('AC');
      const after = await snap(h, '按AC后');
      assert.equal(after.current, '0', 'AC 后 current 应为 0');
      assert.equal(after.history, '', 'AC 后 history 应清空');
    },
  },
  {
    name: 'R8.1 AC 清除未完成运算不残留到下一次计算',
    run: async (h) => {
      await h.clickMany(['5', '+']);
      const pending = await snap(h, '未完成运算');
      assert.ok(pending.current.includes('5'), '5 + 应显示在 current 或 history');
      await h.click('AC');
      const cleared = await snap(h, 'AC后');
      assert.equal(cleared.current, '0');
      assert.equal(cleared.history, '');
      await h.clickMany(['7', '=']);
      const done = await snap(h, '7=');
      assert.equal(done.current, '7', 'AC 后 7= 应为 7，不得残留 5 +');
      assert.ok(!done.history.includes('5'), '历史不得残留旧表达式: ' + done.history);
    },
  },
  {
    name: 'R8.1 AC 清除上一结果避免被拼接',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      assert.equal((await h.state()).current, '5');
      await h.click('AC');
      await h.clickMany(['4', '=']);
      const s = await snap(h, 'AC后4=');
      assert.equal(s.current, '4', 'AC 后新计算应为 4');
    },
  },
  {
    name: 'R8.1 AC 在错误态后回到初始状态',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      const err = await snap(h, '错误态');
      assert.equal(err.current, '错误');
      await h.click('AC');
      const s = await snap(h, '错误后AC');
      assert.equal(s.current, '0', 'AC 后应回到 0');
      assert.equal(s.history, '', 'AC 后历史应清空');
    },
  },
  {
    name: 'R8.1 键盘 Escape 等价于 AC 清空全部',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      assert.equal((await h.state()).current, '5');
      await h.pressKey('Escape');
      const s = await snap(h, 'Escape后');
      assert.equal(s.current, '0', 'Escape 应清空 current');
      assert.equal(s.history, '', 'Escape 应清空 history');
    },
  },

  // ---------------- R8.2 CE ----------------
  {
    name: 'R8.2 CE 清除当前操作数后应保留待处理运算并完成计算',
    run: async (h) => {
      await h.clickMany(['5', '+', '1', '2']);
      const before = await snap(h, 'CE前');
      assert.equal(before.current, '5 + 12');
      await h.click('CE');
      const afterCE = await snap(h, 'CE后');
      // 需求：清掉 12，但保留 5 + 这个待处理运算
      await h.clickMany(['3', '=']);
      const done = await snap(h, '输入3后=');
      assert.equal(done.current, '8', 'CE 只清除当前操作数，5 + 3 应为 8');
    },
  },
  {
    name: 'R8.2 CE 在乘法未完成运算中保留被乘数与运算符',
    run: async (h) => {
      await h.clickMany(['8', '×', '9', '9']);
      await snap(h, 'CE前');
      await h.click('CE');
      await snap(h, 'CE后');
      await h.clickMany(['2', '=']);
      const done = await snap(h, '输入2后=');
      assert.equal(done.current, '16', 'CE 后 8 × 2 应为 16');
    },
  },
  {
    name: 'R8.2 CE 单独清空当前输入（无待处理运算）',
    run: async (h) => {
      await h.clickMany(['1', '2', '3']);
      await h.click('CE');
      const ce = await snap(h, 'CE后');
      assert.equal(ce.current, '0', 'CE 应把当前输入清成 0');
      await h.clickMany(['4', '=']);
      const s = await snap(h, '4=');
      assert.equal(s.current, '4', 'CE 后输入 4 = 应为 4');
    },
  },
  {
    name: 'R8.2 CE 清除多位数后继续输入完整运算',
    run: async (h) => {
      await h.clickMany(['1', '0', '+', '5', '0']);
      await h.click('CE');
      await snap(h, 'CE后');
      await h.clickMany(['7', '=']);
      const done = await snap(h, '输入7后=');
      assert.equal(done.current, '17', 'CE 后 10 + 7 应为 17');
    },
  },
  {
    name: 'R8.2 键盘 Delete 等价于 CE 保留待处理运算',
    run: async (h) => {
      await h.clickMany(['1', '2', '+', '3', '4']);
      const before = await snap(h, 'Delete前');
      assert.equal(before.current, '12 + 34');
      await h.pressKey('Delete');
      await snap(h, 'Delete后');
      await h.clickMany(['5', '=']);
      const done = await snap(h, '输入5后=');
      assert.equal(done.current, '17', 'Delete(CE) 后 12 + 5 应为 17');
    },
  },

  // ---------------- R8.3 退格 ----------------
  {
    name: 'R8.3 退格逐字符删除到 0',
    run: async (h) => {
      await h.clickMany(['1', '2', '3']);
      await h.click('⌫');
      assert.equal((await snap(h, '退格1')).current, '12');
      await h.click('⌫');
      assert.equal((await snap(h, '退格2')).current, '1');
      await h.click('⌫');
      assert.equal((await snap(h, '退格3')).current, '0', '删除到只剩一个字符后应回到 0');
    },
  },
  {
    name: 'R8.3 退格删除表达式末尾字符后可继续计算',
    run: async (h) => {
      await h.clickMany(['5', '+', '1', '2']);
      await h.click('⌫');
      const a = await snap(h, '退格1');
      assert.equal(a.current, '5 + 1', '退格应只删掉最后一个字符');
      await h.click('⌫');
      const b = await snap(h, '退格2');
      await h.clickMany(['2', '=']);
      const done = await snap(h, '输入2后=');
      assert.equal(done.current, '7', '5 + 2 应为 7');
    },
  },
  {
    name: 'R8.3 初始状态与空输入退格保持 0',
    run: async (h) => {
      await h.click('⌫');
      const a = await snap(h, '初始退格');
      assert.equal(a.current, '0');
      await h.click('⌫');
      const b = await snap(h, '再次退格');
      assert.equal(b.current, '0');
    },
  },
  {
    name: 'R8.3 连续退格不出现空显示',
    run: async (h) => {
      await h.clickMany(['9', '+', '8']);
      const seen = [];
      for (let i = 0; i < 7; i++) {
        await h.click('⌫');
        const s = await h.state();
        seen.push(s.current);
      }
      h.note('连续退格序列', seen);
      for (const v of seen) {
        assert.notEqual(v, '', '退格不得让显示区变成空字符串');
      }
      assert.equal(seen[seen.length - 1], '0', '全部删完后应回到 0');
    },
  },
  {
    name: 'R8.3 结果状态退格删除一个字符',
    run: async (h) => {
      await h.clickMany(['6', '×', '7', '=']);
      assert.equal((await snap(h, '结果')).current, '42');
      await h.click('⌫');
      const s = await snap(h, '退格后');
      assert.equal(s.current, '4', '退格应删除结果最后一位字符');
    },
  },
  {
    name: 'R8.3 键盘 Backspace 删除当前输入最后一个字符',
    run: async (h) => {
      await h.typeKeys('123');
      const before = await snap(h, '输入123');
      assert.equal(before.current, '123');
      await h.pressKey('Backspace');
      const a = await snap(h, 'Backspace后');
      assert.equal(a.current, '12', 'Backspace 应删除最后一个字符');
      await h.pressKey('Backspace');
      await h.pressKey('Backspace');
      const b = await snap(h, '再按两次Backspace');
      assert.equal(b.current, '0', '删空后应回到 0');
    },
  },

  // ---------------- R9.1 错误显示 ----------------
  {
    name: 'R9.1 除数为零显示错误而不是 Infinity',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const s = await snap(h, '5÷0=');
      assert.ok(!/Infinity/i.test(s.current), '不得显示 Infinity: ' + s.current);
      assert.equal(s.current, '错误', '除零应显示错误');
    },
  },
  {
    name: 'R9.1 零除以零显示错误',
    run: async (h) => {
      await h.clickMany(['0', '÷', '0', '=']);
      const s = await snap(h, '0÷0=');
      assert.ok(!/NaN/i.test(s.current), '不得显示 NaN: ' + s.current);
      assert.equal(s.current, '错误', '0÷0 应显示错误');
    },
  },
  {
    name: 'R9.1 幂运算溢出显示错误',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '1', '0', '0', '0', '0', '=']);
      const s = await snap(h, '2^10000=');
      assert.ok(!/Infinity/i.test(s.current), '不得显示 Infinity: ' + s.current);
      assert.equal(s.current, '错误', '结果溢出应显示错误');
    },
  },
  {
    name: 'R9.1 负数开平方显示错误',
    run: async (h) => {
      await h.clickMany(['√', '-', '4', ')', '=']);
      const s = await snap(h, '√(-4)=');
      assert.ok(!/NaN/i.test(s.current), '不得显示 NaN: ' + s.current);
      assert.equal(s.current, '错误', '负数开方应显示错误');
    },
  },
  {
    name: 'R9.1 对负数与零取 log 显示错误',
    run: async (h) => {
      await h.clickMany(['log', '-', '5', ')', '=']);
      const neg = await snap(h, 'log(-5)=');
      assert.equal(neg.current, '错误', 'log 负数应显示错误');
      await h.click('AC');
      await h.clickMany(['log', '0', ')', '=']);
      const zero = await snap(h, 'log(0)=');
      assert.equal(zero.current, '错误', 'log 0 应显示错误');
    },
  },
  {
    name: 'R9.1 对零取 ln 显示错误',
    run: async (h) => {
      await h.clickMany(['ln', '0', ')', '=']);
      const s = await snap(h, 'ln(0)=');
      assert.ok(!/Infinity/i.test(s.current));
      assert.equal(s.current, '错误', 'ln 0 应显示错误');
    },
  },
  {
    name: 'R9.1 阶乘负数定义域错误显示错误',
    run: async (h) => {
      await h.clickMany(['n!', '-', '1', ')', '=']);
      const s = await snap(h, '(-1)!=');
      assert.equal(s.current, '错误', '负数阶乘应显示错误');
    },
  },
  {
    name: 'R9.1 括号不匹配显示错误',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', '=']);
      const missing = await snap(h, '(2+3=');
      assert.equal(missing.current, '错误', '缺少右括号应显示错误');
      await h.click('AC');
      await h.clickMany(['5', '+', '2', ')', '=']);
      const extra = await snap(h, '5+2)=');
      assert.equal(extra.current, '错误', '多余右括号应显示错误');
    },
  },
  {
    name: 'R9.1 语法非法表达式显示错误',
    run: async (h) => {
      await h.clickMany(['5', '+', '=']);
      const s = await snap(h, '5+=');
      assert.equal(s.current, '错误', '以运算符结尾的表达式应显示错误');
    },
  },
  {
    name: 'R9.1 阶乘非整数定义域错误应显示错误',
    run: async (h) => {
      await h.clickMany(['n!', '2', '.', '5', ')', '=']);
      const s = await snap(h, '(2.5)!=');
      assert.equal(s.current, '错误', '非整数阶乘属定义域错误，应显示错误而不是数值');
    },
  },
  {
    name: 'R9.1 空括号表达式显示错误',
    run: async (h) => {
      await h.clickMany(['(', ')', '=']);
      const s = await snap(h, '()=');
      assert.equal(s.current, '错误', '空括号 () 属空表达式，应显示错误');
      assert.ok(!/[()]/.test(s.history), '历史不得残留非法文本: ' + s.history);
    },
  },
  {
    name: 'R9.1 初始状态空输入按等号的安全处理',
    run: async (h) => {
      await h.click('=');
      const s = await snap(h, '初始态直接按=');
      // 初始态显示 0（R1.2），“空输入按等号”允许按安全值 0 处理或给出错误提示，
      // 但不得显示空字符串、NaN、Infinity 或未定义文本。
      assert.ok(
        s.current === '0' || /错/.test(s.current),
        '空输入按等号应得到 0 或错误提示，实际: ' + JSON.stringify(s.current)
      );
      assert.ok(!/NaN|Infinity|undefined/.test(s.current), '不得显示 NaN/Infinity/undefined: ' + s.current);
      assert.ok(!/错/.test(s.history), '历史不得出现“错误”这类非法文本: ' + s.history);
    },
  },

  // ---------------- R9.2 错误原因区分 ----------------
  {
    name: 'R9.2 除零与定义域错误提示应可区分',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      const divZero = (await h.state()).current;
      await h.click('AC');
      await h.clickMany(['√', '-', '4', ')', '=']);
      const domain = (await h.state()).current;
      await h.click('AC');
      await h.clickMany(['(', '2', '+', '3', '=']);
      const bracket = (await h.state()).current;
      h.note('除零提示', divZero);
      h.note('定义域提示', domain);
      h.note('括号不匹配提示', bracket);
      assert.notEqual(divZero, domain, '除零与开方定义域错误提示应不同');
    },
  },

  // ---------------- R9.3 错误后恢复 ----------------
  {
    name: 'R9.3 错误后直接输入数字可开始新的合法计算',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      assert.equal((await h.state()).current, '错误');
      await h.clickMany(['2', '+', '3', '=']);
      const s = await snap(h, '错误后 2+3=');
      assert.equal(s.current, '5', '错误后新计算应为 5');
      assert.ok(!s.history.includes('错误'), '历史不得含“错误”: ' + s.history);
    },
  },
  {
    name: 'R9.3 错误后按运算符不得把“错误”当操作数',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      assert.equal((await h.state()).current, '错误');
      await h.click('+');
      const afterOp = await snap(h, '错误后按+');
      await h.clickMany(['2', '=']);
      const s = await snap(h, '错误 + 2 =');
      assert.ok(!/错误/.test(s.current), 'current 不得含“错误”作为操作数: ' + s.current);
      assert.ok(!/错误/.test(s.history), '历史区不得出现“错误 + / 错误2”这类非法文本: ' + s.history);
    },
  },
  {
    name: 'R9.3 错误后按运算符再按 AC 前不得显示错误拼接数字',
    run: async (h) => {
      await h.clickMany(['3', '÷', '0', '=']);
      assert.equal((await h.state()).current, '错误');
      await h.click('×');
      await h.click('4');
      const s = await snap(h, '错误后 ×4');
      assert.ok(!/错误/.test(s.current), '输入数字后 current 不得为“错误4”: ' + s.current);
    },
  },
  {
    name: 'R9.3 错误后按退格不得留下错误文本碎片',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      assert.equal((await h.state()).current, '错误');
      await h.click('⌫');
      const s = await snap(h, '错误后按退格');
      assert.ok(
        s.current === '0' || s.current === '错误',
        '退格后应回到 0 或保持完整错误提示，不得是碎片: ' + s.current
      );
      await h.click('2');
      await h.click('=');
      const done = await snap(h, '随后输入2=');
      assert.equal(done.current, '2', '错误态退格后输入 2 = 应为 2');
    },
  },
  {
    name: 'R9.3 错误后按函数键开始新的合法计算',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      await h.clickMany(['sin', '3', '0', ')', '=']);
      const s = await snap(h, '错误后 sin(30)=');
      assert.equal(s.current, '0.5', 'sin(30)= 应为 0.5（角度模式）');
    },
  },
  {
    name: 'R9.3 错误后按常数 π 开始新的计算',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      await h.click('π');
      const mid = await snap(h, '错误后按π');
      assert.equal(mid.current, 'π', '错误后按 π 应开始新输入，而不是拼接');
      await h.click('=');
      const s = await snap(h, 'π 后按 =');
      assert.ok(!/错误/.test(s.current), 'current 不得含“错误”: ' + s.current);
      assert.ok(s.current.startsWith('3.14'), 'π 的结果应约为 3.14，实际: ' + s.current);
    },
  },

  // ---------------- R9.4 错误提示保持 ----------------
  {
    name: 'R9.4 错误提示应保持到用户下一次按键（等待 2.5 秒）',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      const now = await snap(h, '刚出错');
      assert.equal(now.current, '错误');
      await h.wait(2500);
      const later = await snap(h, '等待2500ms后（无操作）');
      assert.equal(later.current, '错误', '用户未操作时错误提示不得自动清空，实际为: ' + later.current);
      assert.equal(later.mode, '角度模式', '模式不应因错误改变');
    },
  },
  {
    name: 'R9.4 等待期间用户的新输入不得被自动清空',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      assert.equal((await h.state()).current, '错误');
      await h.clickMany(['2', '+', '3']);
      const typed = await snap(h, '错误后输入 2+3');
      assert.equal(typed.current, '2 + 3');
      await h.wait(2500);
      const after = await snap(h, '等待2500ms后');
      assert.equal(after.current, '2 + 3', '等待期间用户已输入的内容不得被自动清空，实际为: ' + after.current);
      await h.click('=');
      const done = await snap(h, '再按=');
      assert.equal(done.current, '5', '2+3 应得 5，实际为: ' + done.current);
    },
  },
  {
    name: 'R9.4 错误后完成的新结果不应被自动清空',
    run: async (h) => {
      await h.clickMany(['1', '÷', '0', '=']);
      await h.clickMany(['6', '+', '4', '=']);
      const res = await snap(h, '错误后 6+4=');
      assert.equal(res.current, '10');
      await h.wait(2500);
      const later = await snap(h, '等待2500ms后');
      assert.equal(later.current, '10', '用户已得到的新结果不得被自动清空，实际为: ' + later.current);
    },
  },
];
