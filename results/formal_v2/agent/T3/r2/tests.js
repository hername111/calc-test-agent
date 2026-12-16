const assert = require('node:assert/strict');

const isErrorText = (s) => /错误|error|Error|ERROR|非法|无效/.test(s || '');
const looksLikeBadNumber = (s) => /^(Infinity|-Infinity|NaN|undefined|null)$/i.test((s || '').trim());
// h.state() 的文本会去掉首尾空白，比较表达式时要归一化
const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();

// 等错误态自带的延时清除过去，便于进行下一个用例步骤
const settle = async (h) => {
  await h.wait(2300);
  await h.click('AC');
};

module.exports = [
  // ---------------------------------------------------------------- R8.1
  {
    name: 'R8.1 AC 清空当前输入与历史，回到初始状态',
    run: async (h) => {
      await h.clickMany(['1', '2', '+', '3', '4', '=']);
      const before = await h.state();
      h.note('before AC', before);
      assert.equal(before.current, '46');
      assert.equal(norm(before.history), '12 + 34');

      await h.click('AC');
      const after = await h.state();
      h.note('after AC', after);
      assert.equal(after.current, '0', 'AC 后 current 应回到初始值 0');
      assert.equal(after.history.trim(), '', 'AC 后 history 应被清空');
    },
  },
  {
    name: 'R8.1 AC 丢弃待处理运算，不与旧操作数拼接',
    run: async (h) => {
      await h.clickMany(['5', '+']);
      const mid = await h.state();
      h.note('pending', mid);
      assert.equal(norm(mid.current), '5 +');
      await h.click('AC');
      const cleared = await h.state();
      h.note('after AC', cleared);
      assert.equal(cleared.current, '0');
      assert.equal(cleared.history.trim(), '');

      await h.clickMany(['3']);
      const typing = await h.state();
      h.note('after 3', typing);
      assert.equal(typing.current, '3');
      await h.click('=');
      const res = await h.state();
      h.note('result', res);
      assert.equal(res.current, '3', 'AC 后应无待处理运算，3= 结果应为 3');
      assert.equal(norm(res.history), '3');
    },
  },
  {
    name: 'R8.1 错误态下按 AC 恢复初始状态',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const err = await h.state();
      h.note('error state', err);
      assert.ok(isErrorText(err.current), '除零应显示错误，实际=' + err.current);

      await h.click('AC');
      const after = await h.state();
      h.note('after AC', after);
      assert.equal(after.current, '0', '错误后按 AC 应回到 0');
      assert.equal(after.history.trim(), '', '错误后按 AC 应清空历史');
    },
  },

  // ---------------------------------------------------------------- R8.2
  {
    name: 'R8.2 CE 只清除当前操作数并保留 12 + 的待处理运算',
    run: async (h) => {
      await h.clickMany(['1', '2', '+', '3', '4']);
      const before = await h.state();
      h.note('before CE', before);
      assert.equal(norm(before.current), '12 + 34');

      await h.click('CE');
      const mid = await h.state();
      h.note('after CE', mid);
      assert.equal(mid.current, '0', 'CE 后当前输入应清零');

      await h.clickMany(['5']);
      const typing = await h.state();
      h.note('after CE + 5', typing);

      await h.click('=');
      const res = await h.state();
      h.note('result', res);
      assert.equal(res.current, '17', 'CE 后继续输入 5 并计算应得 12 + 5 = 17，实际=' + res.current);
    },
  },
  {
    name: 'R8.2 CE 在乘法未完成运算中保留运算符',
    run: async (h) => {
      await h.clickMany(['8', '×', '3']);
      const before = await h.state();
      h.note('before CE', before);
      assert.ok(/8\s*[*×]\s*3/.test(norm(before.current)), '当前输入应为 8 × 3，实际=' + before.current);

      await h.click('CE');
      const mid = await h.state();
      h.note('after CE', mid);
      await h.clickMany(['2']);
      const typing = await h.state();
      h.note('after CE + 2', typing);

      await h.click('=');
      const res = await h.state();
      h.note('result', res);
      assert.equal(res.current, '16', 'CE 后 8 × 2 应为 16，实际=' + res.current);
    },
  },
  {
    name: 'R8.2 CE 后继续输入再计算（基于减法）',
    run: async (h) => {
      await h.clickMany(['2', '0', '-', '7']);
      const before = await h.state();
      h.note('before CE', before);
      await h.click('CE');
      const mid = await h.state();
      h.note('after CE', mid);
      await h.clickMany(['4']);
      const typing = await h.state();
      h.note('after CE + 4', typing);
      await h.click('=');
      const res = await h.state();
      h.note('result', res);
      assert.equal(res.current, '16', 'CE 后 20 - 4 应为 16，实际=' + res.current);
    },
  },
  {
    name: 'R8.2 CE 清除当前操作数显示而不清历史',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const res = await h.state();
      h.note('result', res);
      assert.equal(res.current, '5');
      assert.equal(norm(res.history), '2 + 3');

      await h.click('CE');
      const after = await h.state();
      h.note('after CE on result', after);
      assert.equal(after.current, '0', 'CE 后 current 应为 0');
      assert.equal(norm(after.history), '2 + 3', 'CE 不应清除历史');
    },
  },
  {
    name: 'R8.2 CE 清除首个操作数后可重新输入',
    run: async (h) => {
      await h.clickMany(['1', '2', '3']);
      await h.click('CE');
      const mid = await h.state();
      h.note('after CE', mid);
      assert.equal(mid.current, '0');
      await h.clickMany(['4']);
      const typing = await h.state();
      h.note('after 4', typing);
      assert.equal(typing.current, '4');
      await h.click('=');
      const res = await h.state();
      h.note('result', res);
      assert.equal(res.current, '4');
    },
  },

  // ---------------------------------------------------------------- R8.3
  {
    name: 'R8.3 退格删除当前输入的最后一个字符',
    run: async (h) => {
      await h.clickMany(['1', '2', '3', '4']);
      const a = await h.state();
      h.note('input', a);
      assert.equal(a.current, '1234');
      await h.click('⌫');
      const b = await h.state();
      h.note('after 1 backspace', b);
      assert.equal(b.current, '123');
      await h.click('⌫');
      const c = await h.state();
      h.note('after 2 backspace', c);
      assert.equal(c.current, '12');
    },
  },
  {
    name: 'R8.3 退格在只剩一个字符或空输入时回到 0',
    run: async (h) => {
      const init = await h.state();
      h.note('initial', init);
      await h.click('⌫');
      const onEmpty = await h.state();
      h.note('backspace on initial 0', onEmpty);
      assert.equal(onEmpty.current, '0', '空输入按退格应为 0');

      await h.clickMany(['7']);
      await h.click('⌫');
      const oneChar = await h.state();
      h.note('backspace on single char', oneChar);
      assert.equal(oneChar.current, '0', '只剩一个字符时退格应回到 0');

      await h.click('⌫');
      const again = await h.state();
      h.note('backspace again', again);
      assert.equal(again.current, '0');
    },
  },
  {
    name: 'R8.3 退格删除表达式末尾字符后可继续计算',
    run: async (h) => {
      await h.clickMany(['9', '+', '8']);
      const before = await h.state();
      h.note('before backspace', before);
      assert.equal(norm(before.current), '9 + 8');
      await h.click('⌫');
      const mid = await h.state();
      h.note('after backspace', mid);
      assert.equal(norm(mid.current), '9 +', '退格应只删除末尾的数字 8，实际=' + JSON.stringify(mid.current));
      await h.clickMany(['2']);
      const typing = await h.state();
      h.note('after 2', typing);
      assert.equal(norm(typing.current), '9 + 2', '删除 8 后输入 2 应得到 9 + 2，实际=' + JSON.stringify(typing.current));
      await h.click('=');
      const res = await h.state();
      h.note('result', res);
      assert.equal(res.current, '11', '9 + 2 应为 11，实际=' + res.current);
    },
  },
  {
    name: 'R8.3 退格在结果上安全回到 0',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const res = await h.state();
      h.note('result', res);
      assert.equal(res.current, '5');
      await h.click('⌫');
      const after = await h.state();
      h.note('after backspace', after);
      assert.equal(after.current, '0');
    },
  },
  {
    name: 'R8.3 连续退格删除长数字至 0',
    run: async (h) => {
      await h.clickMany(['1', '2', '3']);
      await h.click('⌫');
      await h.click('⌫');
      let s = await h.state();
      h.note('after 2 backspace', s);
      assert.equal(s.current, '1');
      await h.click('⌫');
      s = await h.state();
      h.note('after 3 backspace', s);
      assert.equal(s.current, '0', '删除到空应回到 0');
      await h.clickMany(['5']);
      s = await h.state();
      h.note('after 5', s);
      assert.equal(s.current, '5', '归零后可继续输入');
    },
  },

  // ---------------------------------------------------------------- R9.1
  {
    name: 'R9.1 除以零显示错误提示而非 Infinity',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.ok(!looksLikeBadNumber(s.current), '不得显示 Infinity/NaN，实际=' + s.current);
      assert.ok(isErrorText(s.current), '除零应显示错误提示，实际=' + s.current);
    },
  },
  {
    name: 'R9.1 括号内除零显示错误提示',
    run: async (h) => {
      await h.clickMany(['1', '÷', '(', '2', '-', '2', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.ok(!looksLikeBadNumber(s.current), '不得显示 Infinity，实际=' + s.current);
      assert.ok(isErrorText(s.current), '1 ÷ (2 - 2) 应显示错误提示，实际=' + s.current);
    },
  },
  {
    name: 'R9.1 负数开平方显示错误提示',
    run: async (h) => {
      await h.clickMany(['√', '-', '4', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.ok(!looksLikeBadNumber(s.current), '不得显示 NaN，实际=' + s.current);
      assert.ok(isErrorText(s.current), '负数开平方应显示错误提示，实际=' + s.current);
    },
  },
  {
    name: 'R9.1 对非正数取对数显示错误提示',
    run: async (h) => {
      await h.clickMany(['log', '-', '1', ')', '=']);
      const s1 = await h.state();
      h.note('log(-1)', s1);
      assert.ok(isErrorText(s1.current), 'log(-1) 应显示错误，实际=' + s1.current);

      await settle(h);
      await h.clickMany(['log', '0', ')', '=']);
      const s2 = await h.state();
      h.note('log(0)', s2);
      assert.ok(!looksLikeBadNumber(s2.current), 'log(0) 不得显示 -Infinity，实际=' + s2.current);
      assert.ok(isErrorText(s2.current), 'log(0) 应显示错误，实际=' + s2.current);

      await settle(h);
      await h.clickMany(['ln', '0', ')', '=']);
      const s3 = await h.state();
      h.note('ln(0)', s3);
      assert.ok(!looksLikeBadNumber(s3.current), 'ln(0) 不得显示 -Infinity，实际=' + s3.current);
      assert.ok(isErrorText(s3.current), 'ln(0) 应显示错误，实际=' + s3.current);
    },
  },
  {
    name: 'R9.1 阶乘定义域错误（负数）显示错误提示',
    run: async (h) => {
      await h.clickMany(['n!', '-', '1', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.ok(isErrorText(s.current), '负数阶乘应显示错误，实际=' + s.current);
    },
  },
  {
    name: 'R9.1 阶乘定义域错误（非整数）显示错误提示',
    run: async (h) => {
      await h.clickMany(['n!', '2', '.', '5', ')', '=']);
      const s = await h.state();
      h.note('state (factorial 2.5)', s);
      assert.ok(
        !looksLikeBadNumber(s.current),
        '非整数阶乘不得显示 NaN/Infinity，实际=' + s.current
      );
      assert.ok(
        isErrorText(s.current),
        '2.5 的阶乘属阶乘定义域错误，应显示错误提示，实际=' + JSON.stringify(s.current)
      );
    },
  },
  {
    name: 'R9.1 括号不匹配显示错误提示',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', '=']);
      const s1 = await h.state();
      h.note('missing close paren', s1);
      assert.ok(isErrorText(s1.current), '缺少右括号应显示错误，实际=' + s1.current);

      await settle(h);
      await h.clickMany(['5', '+', '2', ')', '=']);
      const s2 = await h.state();
      h.note('extra close paren', s2);
      assert.ok(isErrorText(s2.current), '多余的右括号应显示错误，实际=' + s2.current);
    },
  },
  {
    name: 'R9.1 语法不完整（悬空运算符）显示错误提示',
    run: async (h) => {
      await h.clickMany(['5', '+', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.ok(isErrorText(s.current), '悬空运算符应显示错误，实际=' + s.current);
    },
  },
  {
    name: 'R9.1 空表达式按等号不崩溃',
    run: async (h) => {
      const init = await h.state();
      h.note('initial', init);
      await h.click('=');
      const s = await h.state();
      h.note('after = on initial state', s);
      assert.ok(
        s.current === '0' || isErrorText(s.current),
        '空表达式按等号应显示 0 或错误，实际=' + s.current
      );
      assert.ok(!looksLikeBadNumber(s.current), '不得显示 NaN/Infinity，实际=' + s.current);
    },
  },

  // ---------------------------------------------------------------- R9.2
  {
    name: 'R9.2 常见错误原因应给出可区分的提示',
    run: async (h) => {
      const msgs = {};

      await h.clickMany(['5', '÷', '0', '=']);
      msgs.divZero = (await h.state()).current;
      await settle(h);

      await h.clickMany(['√', '-', '4', ')', '=']);
      msgs.sqrtNegative = (await h.state()).current;
      await settle(h);

      await h.clickMany(['log', '-', '1', ')', '=']);
      msgs.logNegative = (await h.state()).current;
      await settle(h);

      await h.clickMany(['5', '+', '=']);
      msgs.syntax = (await h.state()).current;

      h.note('error messages', msgs);
      const distinct = new Set(Object.values(msgs));
      h.note('distinct messages', distinct.size);
      assert.ok(
        distinct.size >= 2,
        '除零与定义域/语法错误应给出可区分的提示，实际全部为: ' + JSON.stringify(msgs)
      );
    },
  },

  // ---------------------------------------------------------------- R9.3
  {
    name: 'R9.3 错误后立即输入可开始新的合法计算',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const err = await h.state();
      h.note('error state', err);
      assert.ok(isErrorText(err.current));

      await h.clickMany(['7']);
      const typing = await h.state();
      h.note('after 7', typing);
      assert.equal(typing.current, '7', '错误后输入数字应开始新的输入，实际=' + typing.current);

      await h.clickMany(['+', '3', '=']);
      const res = await h.state();
      h.note('result', res);
      assert.equal(res.current, '10', '7 + 3 应为 10，实际=' + res.current);
    },
  },
  {
    name: 'R9.3 错误不得作为操作数出现在当前显示或历史区',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const err = await h.state();
      h.note('error state', err);

      await h.click('+');
      const afterOp = await h.state();
      h.note('after +', afterOp);

      await h.clickMany(['3']);
      const afterDigit = await h.state();
      h.note('after + 3', afterDigit);

      assert.ok(
        !isErrorText(afterOp.history),
        '历史区不得出现“错误 +”这类非法文本，实际 history=' + JSON.stringify(afterOp.history)
      );
      assert.ok(
        !isErrorText(afterDigit.current),
        '错误不得被当作操作数与新输入拼接，实际 current=' + JSON.stringify(afterDigit.current)
      );
    },
  },
  {
    name: 'R9.3 错误后走完“运算符+操作数+=”完整路径不得产生非法历史文本',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const err = await h.state();
      h.note('error state', err);
      assert.ok(isErrorText(err.current));

      await h.clickMany(['×', '4']);
      const mid = await h.state();
      h.note('after error then × 4', mid);

      await h.click('=');
      const res = await h.state();
      h.note('after =', res);

      assert.ok(
        !isErrorText(res.history),
        '历史区不得出现“错误 × / 错误4”这类非法文本，实际 history=' + JSON.stringify(res.history)
      );
      assert.ok(
        !isErrorText(res.current),
        '错误不得作为左操作数参与求值，实际 current=' + JSON.stringify(res.current)
      );
    },
  },
  {
    name: 'R9.3 错误后的新计算结果不被残留的自动清除吞掉',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const err = await h.state();
      h.note('error state', err);

      await h.wait(600);
      await h.clickMany(['2', '+', '3', '=']);
      const res = await h.state();
      h.note('new calc result', res);
      assert.equal(res.current, '5', '错误后新计算的 2 + 3 应为 5，实际=' + res.current);
      assert.equal(norm(res.history), '2 + 3');

      await h.wait(1800);
      const later = await h.state();
      h.note('1.8s later', later);
      assert.equal(later.current, '5', '新计算的结果不应被错误态的延时清除抹掉，实际=' + later.current);
      assert.equal(
        norm(later.history),
        '2 + 3',
        '新计算的历史不应被错误态的延时清除抹掉，实际=' + JSON.stringify(later.history)
      );
    },
  },

  // ---------------------------------------------------------------- R9.4
  {
    name: 'R9.4 错误提示应保持到用户下一次按键',
    run: async (h) => {
      await h.clickMany(['5', '÷', '0', '=']);
      const err = await h.state();
      h.note('error state', err);
      assert.ok(isErrorText(err.current));

      await h.wait(2500);
      const later = await h.state();
      h.note('2.5s later without input', later);
      assert.ok(
        isErrorText(later.current),
        '用户未操作时错误提示不应自动清空，实际 current=' + JSON.stringify(later.current)
      );
      assert.equal(
        norm(later.history),
        '5 / 0',
        '用户未操作时历史不应被自动清空，实际=' + JSON.stringify(later.history)
      );
    },
  },
  {
    name: 'R9.4 错误提示长时间保持（4 秒）',
    run: async (h) => {
      await h.clickMany(['√', '-', '9', ')', '=']);
      const err = await h.state();
      h.note('error state', err);
      assert.ok(isErrorText(err.current), '负数开方应显示错误');

      await h.wait(4000);
      const later = await h.state();
      h.note('4s later', later);
      assert.ok(
        isErrorText(later.current),
        '4 秒后用户仍未操作，错误提示应保持，实际 current=' + JSON.stringify(later.current)
      );
    },
  },
];
