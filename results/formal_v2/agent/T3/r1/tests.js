const assert = require('node:assert/strict');

module.exports = [
  // ===================== R8.1 AC =====================
  {
    name: 'R8.1 AC 清除当前输入与历史并回到初始状态',
    run: async (h) => {
      await h.clickMany(['3', '+', '4', '=']);
      const before = await h.state();
      h.note('beforeAC', before);
      assert.equal(before.current, '7');
      await h.click('AC');
      const after = await h.state();
      h.note('afterAC', after);
      assert.equal(after.current, '0');
      assert.equal(after.history, '');
    },
  },
  {
    name: 'R8.1 AC 清除待处理运算后可重新开始计算',
    run: async (h) => {
      await h.clickMany(['8', '+']);
      const pending = await h.state();
      h.note('pending', pending);
      await h.click('AC');
      const afterAC = await h.state();
      h.note('afterAC', afterAC);
      assert.equal(afterAC.current, '0');
      assert.equal(afterAC.history, '');
      await h.clickMany(['7', '+', '3', '=']);
      const final = await h.state();
      h.note('final', final);
      assert.equal(final.current, '10');
      assert.equal(final.history, '7 + 3');
    },
  },
  {
    name: 'R8.1 AC 清除错误态回到初始状态',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const err = await h.state();
      h.note('error', err);
      assert.equal(err.current, '错误');
      await h.click('AC');
      const afterAC = await h.state();
      h.note('afterAC', afterAC);
      assert.equal(afterAC.current, '0');
      assert.equal(afterAC.history, '');
    },
  },

  // ===================== R8.2 CE =====================
  {
    name: 'R8.2 CE 清除当前操作数后应能完成原来的运算',
    run: async (h) => {
      await h.clickMany(['1', '2', '+', '3', '4']);
      const before = await h.state();
      h.note('beforeCE', before);
      await h.click('CE');
      const afterCE = await h.state();
      h.note('afterCE', afterCE);
      await h.click('5');
      const typed = await h.state();
      h.note('afterTyping5', typed);
      await h.click('=');
      const final = await h.state();
      h.note('final', final);
      assert.equal(final.current, '17');
    },
  },
  {
    name: 'R8.2 CE 在运算符后清除输入的操作数',
    run: async (h) => {
      await h.clickMany(['8', '+', '5']);
      h.note('beforeCE', await h.state());
      await h.click('CE');
      h.note('afterCE', await h.state());
      await h.click('3');
      await h.click('=');
      const final = await h.state();
      h.note('final', final);
      assert.equal(final.current, '11');
    },
  },
  {
    name: 'R8.2 CE 后继续输入并完成减法',
    run: async (h) => {
      await h.clickMany(['1', '0', '0', '-', '2', '0']);
      h.note('beforeCE', await h.state());
      await h.click('CE');
      h.note('afterCE', await h.state());
      await h.clickMany(['3', '5', '=']);
      const final = await h.state();
      h.note('final', final);
      assert.equal(final.current, '65');
    },
  },
  {
    name: 'R8.2 CE 不应清除已按等号产生的历史',
    run: async (h) => {
      await h.clickMany(['6', '+', '4', '=']);
      const afterCalc = await h.state();
      h.note('afterCalc', afterCalc);
      assert.equal(afterCalc.current, '10');
      await h.click('CE');
      const afterCE = await h.state();
      h.note('afterCE', afterCE);
      assert.equal(afterCE.history, '6 + 4');
      assert.equal(afterCE.current, '0');
    },
  },
  {
    name: 'R8.2 CE 清除当前操作数后可继续输入小数并计算',
    run: async (h) => {
      await h.clickMany(['9', '+', '8']);
      h.note('beforeCE', await h.state());
      await h.click('CE');
      h.note('afterCE', await h.state());
      await h.clickMany(['.', '5', '=']);
      const final = await h.state();
      h.note('final', final);
      assert.equal(final.current, '9.5');
    },
  },

  // ===================== R8.3 退格 =====================
  {
    name: 'R8.3 退格逐字符删除直至 0',
    run: async (h) => {
      await h.clickMany(['1', '2', '3', '4', '5']);
      h.note('typed', await h.state());
      await h.clickMany(['⌫', '⌫', '⌫']);
      const three = await h.state();
      h.note('after3backspace', three);
      assert.equal(three.current, '12');
      await h.clickMany(['⌫', '⌫']);
      const zero = await h.state();
      h.note('after5backspace', zero);
      assert.equal(zero.current, '0');
      await h.click('⌫');
      const extra = await h.state();
      h.note('afterExtraBackspace', extra);
      assert.equal(extra.current, '0');
    },
  },
  {
    name: 'R8.3 退格删除表达式中的最后一个字符并可继续计算',
    run: async (h) => {
      await h.clickMany(['7', '+', '8']);
      h.note('typed', await h.state());
      await h.click('⌫');
      const after = await h.state();
      h.note('afterBackspace', after);
      assert.ok(/^7 \+/.test(after.current), '退格应删除末尾字符，实际: ' + JSON.stringify(after.current));
      await h.click('5');
      const typed5 = await h.state();
      h.note('afterTyping5', typed5);
      await h.click('=');
      const final = await h.state();
      h.note('final', final);
      assert.equal(final.current, '12');
    },
  },
  {
    name: 'R8.3 退格删除结果数字的最后一个字符',
    run: async (h) => {
      await h.clickMany(['6', '+', '6', '=']);
      const res = await h.state();
      h.note('result', res);
      assert.equal(res.current, '12');
      await h.click('⌫');
      const after = await h.state();
      h.note('afterBackspace', after);
      assert.equal(after.current, '1');
      await h.click('5');
      const typing = await h.state();
      h.note('afterTyping5_observation', typing);
    },
  },
  {
    name: 'R8.3 键盘 Backspace 与删除按钮等价',
    run: async (h) => {
      await h.typeKeys('789');
      h.note('typed', await h.state());
      await h.pressKey('Backspace');
      const after = await h.state();
      h.note('afterBackspace', after);
      assert.equal(after.current, '78');
      await h.pressKey('Backspace');
      const after2 = await h.state();
      h.note('afterBackspace2', after2);
      assert.equal(after2.current, '7');
    },
  },
  {
    name: 'R8.3 初始状态下退格保持 0',
    run: async (h) => {
      const init = await h.state();
      h.note('init', init);
      assert.equal(init.current, '0');
      await h.click('⌫');
      const after = await h.state();
      h.note('afterBackspace', after);
      assert.equal(after.current, '0');
      assert.equal(after.history, '');
    },
  },

  // ===================== R9.1 错误显示 =====================
  {
    name: 'R9.1 除数为零显示错误',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.ok(!/Infinity|NaN/.test(s.current), '不应显示 Infinity/NaN: ' + s.current);
      assert.equal(s.current, '错误');
    },
  },
  {
    name: 'R9.1 括号内除数为零显示错误',
    run: async (h) => {
      await h.clickMany(['1', '÷', '(', '2', '-', '2', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.ok(!/Infinity|NaN/.test(s.current), '不应显示 Infinity/NaN: ' + s.current);
      assert.equal(s.current, '错误');
    },
  },
  {
    name: 'R9.1 负数开平方显示错误',
    run: async (h) => {
      await h.clickMany(['√', '-', '4', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.ok(!/NaN/.test(s.current), '不应显示 NaN: ' + s.current);
      assert.equal(s.current, '错误');
    },
  },
  {
    name: 'R9.1 对非正数取对数显示错误',
    run: async (h) => {
      await h.clickMany(['log', '0', ')', '=']);
      const logZero = await h.state();
      h.note('log0', logZero);
      assert.equal(logZero.current, '错误');
      await h.clickMany(['ln', '-', '1', ')', '=']);
      const lnNeg = await h.state();
      h.note('ln(-1)', lnNeg);
      assert.equal(lnNeg.current, '错误');
    },
  },
  {
    name: 'R9.1 括号不匹配显示错误',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', '=']);
      const missingClose = await h.state();
      h.note('missingClose', missingClose);
      assert.equal(missingClose.current, '错误');
      await h.clickMany(['5', ')', '=']);
      const extraClose = await h.state();
      h.note('extraClose', extraClose);
      assert.equal(extraClose.current, '错误');
    },
  },
  {
    name: 'R9.1 语法非法与不完整表达式显示错误',
    run: async (h) => {
      await h.clickMany(['5', '+', '=']);
      const incomplete = await h.state();
      h.note('incomplete', incomplete);
      assert.equal(incomplete.current, '错误');
      await h.clickMany(['5', '+', '×', '2', '=']);
      const illegal = await h.state();
      h.note('illegal', illegal);
      assert.equal(illegal.current, '错误');
    },
  },
  {
    name: 'R9.1 阶乘定义域错误显示错误',
    run: async (h) => {
      await h.clickMany(['n!', '-', '1', ')', '=']);
      const s = await h.state();
      h.note('factorial(-1)', s);
      assert.ok(!/NaN/.test(s.current), '不应显示 NaN: ' + s.current);
      assert.equal(s.current, '错误');
    },
  },
  {
    name: 'R9.1 非整数阶乘应显示错误',
    run: async (h) => {
      await h.clickMany(['n!', '2', '.', '5', ')', '=']);
      const f25 = await h.state();
      h.note('factorial(2.5)', f25);
      await h.click('AC');
      await h.clickMany(['n!', '0', '.', '5', ')', '=']);
      const f05 = await h.state();
      h.note('factorial(0.5)', f05);
      assert.ok(
        f25.current === '错误' && f05.current === '错误',
        '非整数阶乘属定义域错误，应显示错误提示，实际 2.5! -> ' +
          f25.current + '，0.5! -> ' + f05.current
      );
    },
  },
  {
    name: 'R9.1 初始状态按等号不产生非法结果',
    run: async (h) => {
      await h.click('=');
      const s = await h.state();
      h.note('equalsOnInitial', s);
      assert.ok(!/NaN|Infinity|undefined|null/.test(s.current), '不应出现非法文本: ' + s.current);
      assert.ok(/^-?\d/.test(s.current) || s.current === '错误', '应为数字或错误提示，实际: ' + s.current);
    },
  },
  {
    name: 'R9.1 空括号与仅有运算符的表达式不产生非法结果',
    run: async (h) => {
      await h.clickMany(['(', ')', '=']);
      const empty = await h.state();
      h.note('emptyParens', empty);
      assert.ok(!/NaN|Infinity|undefined|null/.test(empty.current), '空括号不应产生非法文本: ' + empty.current);
      assert.equal(empty.current, '错误', '空括号表达式应显示错误，实际: ' + empty.current);
      await h.click('AC');
      await h.clickMany(['+', '=']);
      const opOnly = await h.state();
      h.note('operatorOnly', opOnly);
      assert.ok(!/NaN|Infinity|undefined|null/.test(opOnly.current), '仅运算符不应产生非法文本: ' + opOnly.current);
      await h.click('AC');
      const afterAC = await h.state();
      h.note('afterAC', afterAC);
      assert.equal(afterAC.current, '0');
    },
  },

  // ===================== R9.2 错误可区分 =====================
  {
    name: 'R9.2 不同错误原因应给出可区分的提示',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const divZero = (await h.state()).current;
      await h.clickMany(['√', '-', '4', ')', '=']);
      const sqrtNeg = (await h.state()).current;
      await h.clickMany(['log', '0', ')', '=']);
      const logZero = (await h.state()).current;
      await h.clickMany(['ln', '-', '1', ')', '=']);
      const lnNeg = (await h.state()).current;
      await h.clickMany(['(', '2', '+', '3', '=']);
      const paren = (await h.state()).current;
      await h.clickMany(['5', '+', '=']);
      const syntax = (await h.state()).current;
      h.note('messages', { divZero, sqrtNeg, logZero, lnNeg, paren, syntax });
      const distinct = new Set([divZero, sqrtNeg, logZero, lnNeg, paren, syntax]);
      h.note('distinctCount', distinct.size);
      assert.notEqual(divZero, sqrtNeg, '除零与负数开方（定义域错误）的提示应可区分，实际两者均为: ' + divZero);
      assert.ok(
        distinct.size >= 2,
        '不同错误原因应给出可区分的提示，实际全部为同一提示: ' + JSON.stringify([...distinct])
      );
    },
  },

  // ===================== R9.3 错误后恢复 =====================
  {
    name: 'R9.3 错误后输入数字可直接开始新计算',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const err = await h.state();
      h.note('error', err);
      assert.equal(err.current, '错误');
      await h.click('7');
      const typed = await h.state();
      h.note('afterTyping7', typed);
      assert.equal(typed.current, '7');
      await h.click('=');
      const final = await h.state();
      h.note('final', final);
      assert.equal(final.current, '7');
      assert.ok(!/错误/.test(final.history), '历史不应含错误文本: ' + final.history);
    },
  },
  {
    name: 'R9.3 错误后按运算符与数字不得把错误当操作数',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const err = await h.state();
      h.note('error', err);
      await h.click('+');
      const afterOp = await h.state();
      h.note('afterOperator', afterOp);
      await h.click('2');
      const afterDigit = await h.state();
      h.note('afterDigit', afterDigit);
      await h.click('=');
      const afterEq = await h.state();
      h.note('afterEquals', afterEq);
      assert.ok(
        !/错误\s*\d/.test(afterDigit.current) && !/错误2/.test(afterDigit.history),
        '错误不应作为操作数参与新表达式，实际 current=' + afterDigit.current + ' history=' + afterDigit.history
      );
      assert.ok(
        !/^\s*错误/.test(afterOp.history),
        '历史区不应出现“错误 *”这类非法文本，实际 history=' + afterOp.history
      );
    },
  },
  {
    name: 'R9.3 错误后按函数键与数字可开始新计算',
    run: async (h) => {
      await h.clickMany(['√', '-', '4', ')', '=']);
      h.note('error', await h.state());
      await h.clickMany(['√', '9', ')', '=']);
      const final = await h.state();
      h.note('final', final);
      assert.equal(final.current, '3');
      assert.equal(final.history, 'sqrt(9)');
    },
  },
  {
    name: 'R9.3 错误后新计算的表达式与历史不被旧错误污染',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      h.note('error', await h.state());
      await h.clickMany(['7', '+', '3', '=']);
      const final = await h.state();
      h.note('final', final);
      assert.equal(final.current, '10');
      assert.equal(final.history, '7 + 3');
      assert.ok(!/错误/.test(final.history), '历史不应含错误文本: ' + final.history);
      assert.ok(!/错误/.test(final.current), '当前值不应含错误文本: ' + final.current);
    },
  },
  {
    name: 'R9.3 错误后按 CE 再输入数字可开始新计算',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      h.note('error', await h.state());
      await h.click('CE');
      const afterCE = await h.state();
      h.note('afterCE', afterCE);
      await h.clickMany(['5', '+', '3', '=']);
      const final = await h.state();
      h.note('final', final);
      assert.equal(final.current, '8');
      assert.equal(final.history, '5 + 3');
    },
  },
  {
    name: 'R9.3 错误后按退格再输入数字可开始新计算',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      h.note('error', await h.state());
      await h.click('⌫');
      const afterDel = await h.state();
      h.note('afterBackspace', afterDel);
      await h.click('9');
      const typed = await h.state();
      h.note('afterTyping9', typed);
      assert.equal(typed.current, '9');
      await h.click('=');
      const final = await h.state();
      h.note('final', final);
      assert.equal(final.current, '9');
      assert.ok(!/错误/.test(final.history), '历史不应含错误文本: ' + final.history);
    },
  },

  // ===================== R9.4 错误提示保持 =====================
  {
    name: 'R9.4 错误提示应保持到用户下一次按键',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const immediate = await h.state();
      h.note('immediate', immediate);
      assert.equal(immediate.current, '错误');
      await h.wait(2500);
      const later = await h.state();
      h.note('afterWait2500', later);
      assert.equal(
        later.current,
        '错误',
        '用户未操作时错误提示不应自动清空，实际 current=' + later.current + ' history=' + later.history
      );
    },
  },
  {
    name: 'R9.4 错误态自动清空不得清掉用户已开始的新输入',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      h.note('error', await h.state());
      await h.wait(500);
      await h.click('AC');
      await h.clickMany(['8', '+', '3']);
      const typed = await h.state();
      h.note('typedAfterAC', typed);
      assert.equal(typed.current, '8 + 3');
      await h.wait(2200);
      const later = await h.state();
      h.note('afterWait', later);
      assert.equal(
        later.current,
        '8 + 3',
        '用户已开始新输入后不应被此前错误的延时清空抹掉，实际 current=' + later.current
      );
    },
  },
];
