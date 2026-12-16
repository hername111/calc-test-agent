const assert = require('node:assert/strict');

// 断言显示值近似等于期望值（formatResult 最多保留 10 位小数）
function checkValue(actualText, expected, label) {
  const v = Number(actualText);
  const ok = Number.isFinite(v) && Math.abs(v - expected) <= 1e-8 * Math.max(1, Math.abs(expected));
  assert.ok(ok, `${label}: 显示值="${actualText}"，期望≈${expected}`);
}

// 断言显示的是“错误”提示而不是数值结果（括号不配对时）
function checkErrorNotNumber(actualText, label) {
  const v = Number(actualText);
  assert.ok(actualText.trim() !== '' && !Number.isFinite(v),
    `${label}: 括号不配对时应显示错误提示而不是数值结果，实际显示="${actualText}"`);
}

// 对照组：显式乘号求值正确，随后 AC 再跑隐式乘法，比较两者
async function controlThenImplicit(h, controlKeys, implicitKeys, expected, label) {
  await h.clickMany(controlKeys);
  const ctrl = await h.state();
  h.note(`对照(${controlKeys.join('')})`, ctrl);
  checkValue(ctrl.current, expected, `对照组 ${label}`);

  await h.click('AC');
  await h.clickMany(implicitKeys);
  const impl = await h.state();
  h.note(`隐式(${implicitKeys.join('')})`, impl);
  checkValue(impl.current, expected, `隐式乘法 ${label}`);
}

module.exports = [
  // ================= R2.1 优先级与结合性 =================
  {
    name: 'R2.1 乘法优先于加法 2+3×4=14',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '×', '4', '=']);
      const s = await h.state();
      h.note('state', s);
      checkValue(s.current, 14, '2+3×4');
    },
  },
  {
    name: 'R2.1 幂优先于乘法 2×3^2=18',
    run: async (h) => {
      await h.clickMany(['2', '×', '3', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      checkValue(s.current, 18, '2×3^2');
    },
  },
  {
    name: 'R2.1 加减左结合 10-2-3=5',
    run: async (h) => {
      await h.clickMany(['1', '0', '-', '2', '-', '3', '=']);
      const s = await h.state();
      h.note('state', s);
      checkValue(s.current, 5, '10-2-3');
    },
  },
  {
    name: 'R2.1 乘除左结合 100÷10÷2=5',
    run: async (h) => {
      await h.clickMany(['1', '0', '0', '÷', '1', '0', '÷', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      checkValue(s.current, 5, '100÷10÷2');
    },
  },
  {
    name: 'R2.1 乘除混合左结合 8÷2×4=16',
    run: async (h) => {
      await h.clickMany(['8', '÷', '2', '×', '4', '=']);
      const s = await h.state();
      h.note('state', s);
      checkValue(s.current, 16, '8÷2×4');
    },
  },
  {
    name: 'R2.1 幂右结合 2^3^2=512',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '3', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      checkValue(s.current, 512, '2^3^2');
    },
  },
  {
    name: 'R2.1 混合优先级 1+2×3^2=19',
    run: async (h) => {
      await h.clickMany(['1', '+', '2', '×', '3', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('state', s);
      checkValue(s.current, 19, '1+2×3^2');
    },
  },
  {
    name: 'R2.1 括号改变优先级 (2+3)×4=20',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', ')', '×', '4', '=']);
      const s = await h.state();
      h.note('state', s);
      checkValue(s.current, 20, '(2+3)×4');
    },
  },
  {
    name: 'R2.1 减号后乘法优先级 20-3×4=8',
    run: async (h) => {
      await h.clickMany(['2', '0', '-', '3', '×', '4', '=']);
      const s = await h.state();
      h.note('state', s);
      checkValue(s.current, 8, '20-3×4');
    },
  },

  // ================= R2.3 括号匹配与嵌套 =================
  {
    name: 'R2.3 嵌套括号 ((2+3)×4)=20',
    run: async (h) => {
      await h.clickMany(['(', '(', '2', '+', '3', ')', '×', '4', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      checkValue(s.current, 20, '((2+3)×4)');
    },
  },
  {
    name: 'R2.3 嵌套括号 2×(3+(4-1))=12',
    run: async (h) => {
      await h.clickMany(['2', '×', '(', '3', '+', '(', '4', '-', '1', ')', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      checkValue(s.current, 12, '2×(3+(4-1))');
    },
  },
  {
    name: 'R2.3 两组括号相乘 (2+3)×(4-1)=15',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', ')', '×', '(', '4', '-', '1', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      checkValue(s.current, 15, '(2+3)×(4-1)');
    },
  },
  {
    name: 'R2.3 四层嵌套括号 ((((2+1))))=3',
    run: async (h) => {
      await h.clickMany(['(', '(', '(', '(', '2', '+', '1', ')', ')', ')', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      checkValue(s.current, 3, '((((2+1))))');
    },
  },
  {
    name: 'R2.3 幂的括号参数 2^(3+1)=16',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '(', '3', '+', '1', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      checkValue(s.current, 16, '2^(3+1)');
    },
  },
  {
    name: 'R2.3 缺少右括号 (2+3= 不应给出数值结果',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', '=']);
      await h.wait(120);
      const s = await h.state();
      h.note('state', s);
      checkErrorNotNumber(s.current, '(2+3');
      await h.click('AC');
      await h.clickMany(['2', '+', '3', '=']);
      const after = await h.state();
      h.note('AC 后恢复正常计算', after);
      checkValue(after.current, 5, 'AC 后 2+3');
    },
  },
  {
    name: 'R2.3 多余右括号 2+3)= 不应给出数值结果',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', ')', '=']);
      await h.wait(120);
      const s = await h.state();
      h.note('state', s);
      checkErrorNotNumber(s.current, '2+3)');
    },
  },
  {
    name: 'R2.3 多余右括号 (2+3))×4= 不应给出数值结果',
    run: async (h) => {
      await h.clickMany(['(', '2', '+', '3', ')', ')', '×', '4', '=']);
      await h.wait(120);
      const s = await h.state();
      h.note('state', s);
      checkErrorNotNumber(s.current, '(2+3))×4');
    },
  },

  // ================= R2.2 连续运算 =================
  {
    name: 'R2.2 结果后连续加法 2+3= 再 +4 应为 9',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const first = await h.state();
      h.note('第一次结果', first);
      await h.clickMany(['+', '4', '=']);
      const s = await h.state();
      h.note('连续运算后', s);
      checkValue(s.current, 9, '5+4');
    },
  },
  {
    name: 'R2.2 结果后连续乘法 2×3= 再 ×5 应为 30',
    run: async (h) => {
      await h.clickMany(['2', '×', '3', '=']);
      const first = await h.state();
      h.note('第一次结果', first);
      await h.clickMany(['×', '5', '=']);
      const s = await h.state();
      h.note('连续运算后', s);
      checkValue(s.current, 30, '6×5');
    },
  },
  {
    name: 'R2.2 小数结果后连续加法 1÷4= 再 +1 应为 1.25',
    run: async (h) => {
      await h.clickMany(['1', '÷', '4', '=']);
      const first = await h.state();
      h.note('第一次结果', first);
      await h.clickMany(['+', '1', '=']);
      const s = await h.state();
      h.note('连续运算后', s);
      checkValue(s.current, 1.25, '0.25+1');
    },
  },
  {
    name: 'R2.2 负数结果后连续减法 2-5= 再 -3 应为 -6',
    run: async (h) => {
      await h.clickMany(['2', '-', '5', '=']);
      const first = await h.state();
      h.note('第一次结果', first);
      await h.clickMany(['-', '3', '=']);
      const s = await h.state();
      h.note('连续运算后', s);
      checkValue(s.current, -6, '-3-3');
    },
  },
  {
    name: 'R2.2 结果后连续幂运算 2^3= 再 ^2 应为 64',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '3', '=']);
      const first = await h.state();
      h.note('第一次结果', first);
      await h.clickMany(['x^y', '2', '=']);
      const s = await h.state();
      h.note('连续运算后', s);
      checkValue(s.current, 64, '8^2');
    },
  },
  {
    name: 'R2.2 连续运算三次 2+3= +4= ×2= 应为 18',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      h.note('结果1', await h.state());
      await h.clickMany(['+', '4', '=']);
      h.note('结果2', await h.state());
      await h.clickMany(['×', '2', '=']);
      const s = await h.state();
      h.note('结果3', s);
      checkValue(s.current, 18, '(5+4)×2');
    },
  },
  {
    name: 'R2.2 结果后直接输入数字应开始新输入',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      await h.click('7');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '7', `结果后直接按数字：显示="${s.current}"，应为 7`);
    },
  },

  // ================= R2.4 结果后再次按 = =================
  {
    name: 'R2.4 整数结果再次按=保持不变 2+3= =',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const first = await h.state();
      h.note('第一次', first);
      await h.click('=');
      const s = await h.state();
      h.note('第二次按=', s);
      assert.equal(s.current, first.current, `再次按=后显示="${s.current}"，应保持"${first.current}"`);
      checkValue(s.current, 5, '再次按=');
    },
  },
  {
    name: 'R2.4 小数结果再次按=保持不变 1÷3= =',
    run: async (h) => {
      await h.clickMany(['1', '÷', '3', '=']);
      const first = await h.state();
      h.note('第一次', first);
      await h.click('=');
      const s = await h.state();
      h.note('第二次按=', s);
      assert.equal(s.current, first.current, `再次按=后显示="${s.current}"，应保持"${first.current}"`);
      checkValue(s.current, 1 / 3, '再次按=');
    },
  },
  {
    name: 'R2.4 零结果再次按=保持不变 2-2= =',
    run: async (h) => {
      await h.clickMany(['2', '-', '2', '=']);
      const first = await h.state();
      h.note('第一次', first);
      await h.click('=');
      const s = await h.state();
      h.note('第二次按=', s);
      assert.equal(s.current, '0', `零结果再次按=后显示="${s.current}"，应为 0`);
    },
  },
  {
    name: 'R2.4 科学计数法大数结果再次按=保持不变 10^16= =',
    run: async (h) => {
      await h.clickMany(['1', '0', 'x^y', '1', '6', '=']);
      const first = await h.state();
      h.note('第一次', first);
      await h.click('=');
      await h.wait(150);
      const s = await h.state();
      h.note('第二次按=', s);
      assert.equal(s.current, first.current,
        `科学计数法结果再次按=：第一次="${first.current}"，第二次="${s.current}"`);
    },
  },
  {
    name: 'R2.4 科学计数法小数结果再次按=保持不变',
    run: async (h) => {
      await h.clickMany(['1', '÷', '1', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '=']);
      const first = await h.state();
      h.note('第一次', first);
      await h.click('=');
      await h.wait(150);
      const s = await h.state();
      h.note('第二次按=', s);
      assert.equal(s.current, first.current,
        `小值科学计数法结果再次按=：第一次="${first.current}"，第二次="${s.current}"`);
    },
  },
  {
    name: 'R2.4 科学计数法结果多次按=仍保持 10^16= = =',
    run: async (h) => {
      await h.clickMany(['1', '0', 'x^y', '1', '6', '=']);
      const first = await h.state();
      h.note('第一次', first);
      await h.click('=');
      await h.wait(120);
      h.note('第二次', await h.state());
      await h.click('=');
      await h.wait(120);
      const s = await h.state();
      h.note('第三次', s);
      assert.equal(s.current, first.current,
        `连续按=三次：第一次="${first.current}"，第三次="${s.current}"`);
    },
  },

  // ================= R4.1 隐式乘法（含对照组） =================
  {
    name: 'R4.1 对照组 2×π 正确',
    run: async (h) => {
      await h.clickMany(['2', '×', 'π', '=']);
      const s = await h.state();
      h.note('2×π', s);
      checkValue(s.current, 2 * Math.PI, '2×π');
    },
  },
  {
    name: 'R4.1 隐式乘法 2π',
    run: async (h) => {
      await controlThenImplicit(h, ['2', '×', 'π', '='], ['2', 'π', '='], 2 * Math.PI, '2π');
    },
  },
  {
    name: 'R4.1 隐式乘法 2(3+1)',
    run: async (h) => {
      await controlThenImplicit(
        h,
        ['2', '×', '(', '3', '+', '1', ')', '='],
        ['2', '(', '3', '+', '1', ')', '='],
        8, '2(3+1)'
      );
    },
  },
  {
    name: 'R4.1 隐式乘法 2sin(30)',
    run: async (h) => {
      await controlThenImplicit(
        h,
        ['2', '×', 'sin', '3', '0', ')', '='],
        ['2', 'sin', '3', '0', ')', '='],
        1, '2sin(30)'
      );
    },
  },
  {
    name: 'R4.1 隐式乘法 5√9',
    run: async (h) => {
      await controlThenImplicit(
        h,
        ['5', '×', '√', '9', ')', '='],
        ['5', '√', '9', ')', '='],
        15, '5√9'
      );
    },
  },
  {
    name: 'R4.1 隐式乘法 2e',
    run: async (h) => {
      await controlThenImplicit(h, ['2', '×', 'e', '='], ['2', 'e', '='], 2 * Math.E, '2e');
    },
  },
  {
    name: 'R4.1 隐式乘法 (2+3)(1+1)',
    run: async (h) => {
      await controlThenImplicit(
        h,
        ['(', '2', '+', '3', ')', '×', '(', '1', '+', '1', ')', '='],
        ['(', '2', '+', '3', ')', '(', '1', '+', '1', ')', '='],
        10, '(2+3)(1+1)'
      );
    },
  },
  {
    name: 'R4.1 隐式乘法 (2+3)π',
    run: async (h) => {
      await controlThenImplicit(
        h,
        ['(', '2', '+', '3', ')', '×', 'π', '='],
        ['(', '2', '+', '3', ')', 'π', '='],
        5 * Math.PI, '(2+3)π'
      );
    },
  },
  {
    name: 'R4.1 隐式乘法 2√(4)',
    run: async (h) => {
      await controlThenImplicit(
        h,
        ['2', '×', '√', '4', ')', '='],
        ['2', '√', '4', ')', '='],
        4, '2√(4)'
      );
    },
  },
  {
    name: 'R4.1 隐式乘法 π2',
    run: async (h) => {
      await controlThenImplicit(
        h,
        ['π', '×', '2', '='],
        ['π', '2', '='],
        2 * Math.PI, 'π2'
      );
    },
  },
];
