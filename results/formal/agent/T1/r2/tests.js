const assert = require('node:assert/strict');

function parseNum(s) {
  const t = String(s == null ? '' : s).trim();
  if (!t || t === '错误') return NaN;
  const v = Number(t);
  return Number.isFinite(v) ? v : NaN;
}

function assertClose(actual, expected, msg) {
  const v = parseNum(actual);
  assert.ok(
    Number.isFinite(v),
    `${msg || ''} 期望数值 ${expected}，但显示为 "${actual}"（非数值/错误）`
  );
  const tol = Math.max(1e-6, Math.abs(expected) * 1e-8);
  assert.ok(
    Math.abs(v - expected) <= tol,
    `${msg || ''} 期望 ${expected}，实际显示 "${actual}"`
  );
}

async function run(h, keys) {
  await h.clickMany(keys);
  await h.click('=');
  const s = await h.state();
  h.note('state', s);
  return s;
}

module.exports = [
  // ---------------- R2.1 常规优先级与结合性 ----------------
  {
    name: 'R2.1 优先级: 2 + 3 × 4 = 14',
    run: async (h) => {
      const s = await run(h, ['2', '+', '3', '×', '4']);
      assertClose(s.current, 14, '2+3*4');
    },
  },
  {
    name: 'R2.1 优先级: 2 × 3 + 4 × 5 = 26',
    run: async (h) => {
      const s = await run(h, ['2', '×', '3', '+', '4', '×', '5']);
      assertClose(s.current, 26, '2*3+4*5');
    },
  },
  {
    name: 'R2.1 左结合: 6 ÷ 2 × 3 = 9',
    run: async (h) => {
      const s = await run(h, ['6', '÷', '2', '×', '3']);
      assertClose(s.current, 9, '(6/2)*3');
    },
  },
  {
    name: 'R2.1 左结合: 100 ÷ 10 ÷ 2 = 5',
    run: async (h) => {
      const s = await run(h, ['1', '0', '0', '÷', '1', '0', '÷', '2']);
      assertClose(s.current, 5, '(100/10)/2');
    },
  },
  {
    name: 'R2.1 左结合减法: 9 - 4 - 3 = 2',
    run: async (h) => {
      const s = await run(h, ['9', '-', '4', '-', '3']);
      assertClose(s.current, 2, '(9-4)-3');
    },
  },
  {
    name: 'R2.1 左结合除法小数: 2 ÷ 4 ÷ 5 = 0.1',
    run: async (h) => {
      const s = await run(h, ['2', '÷', '4', '÷', '5']);
      assertClose(s.current, 0.1, '(2/4)/5');
    },
  },
  {
    name: 'R2.1 幂右结合: 2 x^y 3 x^y 2 = 512',
    run: async (h) => {
      const s = await run(h, ['2', 'x^y', '3', 'x^y', '2']);
      assertClose(s.current, 512, '2^3^2');
    },
  },
  {
    name: 'R2.1 幂优先于加法: 2 + 3 x^y 2 = 11',
    run: async (h) => {
      const s = await run(h, ['2', '+', '3', 'x^y', '2']);
      assertClose(s.current, 11, '2+3^2');
    },
  },
  {
    name: 'R2.1 乘法优先于减法: 10 - 3 × 2 = 4',
    run: async (h) => {
      const s = await run(h, ['1', '0', '-', '3', '×', '2']);
      assertClose(s.current, 4, '10-3*2');
    },
  },
  {
    name: 'R2.1 混合优先级: 2 + 3 × 4 x^y 2 - 6 ÷ 2 = 47',
    run: async (h) => {
      const s = await run(h, ['2', '+', '3', '×', '4', 'x^y', '2', '-', '6', '÷', '2']);
      assertClose(s.current, 47, '2+3*4^2-6/2');
    },
  },
  {
    name: 'R2.1 括号改变优先级: (2 + 3) × 4 = 20',
    run: async (h) => {
      const s = await run(h, ['(', '2', '+', '3', ')', '×', '4']);
      assertClose(s.current, 20, '(2+3)*4');
    },
  },
  {
    name: 'R2.1 括号内优先: 20 ÷ (2 + 3) × 2 = 8',
    run: async (h) => {
      const s = await run(h, ['2', '0', '÷', '(', '2', '+', '3', ')', '×', '2']);
      assertClose(s.current, 8, '20/(2+3)*2');
    },
  },
  {
    name: 'R2.1 综合优先级: (2 + 3) × 4 - 6 ÷ 3 = 18',
    run: async (h) => {
      const s = await run(h, ['(', '2', '+', '3', ')', '×', '4', '-', '6', '÷', '3']);
      assertClose(s.current, 18, '(2+3)*4-6/3');
    },
  },
  {
    name: 'R2.1 双括号分式: (10 - 2) ÷ (3 + 1) × 5 = 10',
    run: async (h) => {
      const s = await run(h, [
        '(', '1', '0', '-', '2', ')', '÷', '(', '3', '+', '1', ')', '×', '5',
      ]);
      assertClose(s.current, 10, '(10-2)/(3+1)*5');
    },
  },

  // ---------------- R2.3 括号与嵌套 ----------------
  {
    name: 'R2.3 嵌套括号: 2 × (3 + (4 × 2)) = 22',
    run: async (h) => {
      const s = await run(h, ['2', '×', '(', '3', '+', '(', '4', '×', '2', ')', ')']);
      assertClose(s.current, 22, '2*(3+(4*2))');
    },
  },
  {
    name: 'R2.3 多组括号嵌套: ((2 + 3) × (4 - 1)) = 15',
    run: async (h) => {
      const s = await run(h, ['(', '(', '2', '+', '3', ')', '×', '(', '4', '-', '1', ')', ')']);
      assertClose(s.current, 15, '((2+3)*(4-1))');
    },
  },
  {
    name: 'R2.3 三层嵌套混合运算: 2 × (3 + 4 × (5 - 3)) ÷ 2 = 11',
    run: async (h) => {
      const s = await run(h, [
        '2', '×', '(', '3', '+', '4', '×', '(', '5', '-', '3', ')', ')', '÷', '2',
      ]);
      assertClose(s.current, 11, '2*(3+4*(5-3))/2');
    },
  },
  {
    name: 'R2.3 多层括号: ((((5)))) = 5',
    run: async (h) => {
      await h.clickMany(['(', '(', '(', '(', '5', ')', ')', ')', ')']);
      const before = await h.state();
      h.note('before-equals', before);
      await h.click('=');
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, 5, '((((5))))');
    },
  },
  {
    name: 'R2.3 括号分组的优先级: 2 × (3 + 4) × (5 - 1) = 56',
    run: async (h) => {
      const s = await run(h, ['2', '×', '(', '3', '+', '4', ')', '×', '(', '5', '-', '1', ')']);
      assertClose(s.current, 56, '2*(3+4)*(5-1)');
    },
  },

  // ---------------- R2.2 连续运算 ----------------
  {
    name: 'R2.2 结果后连续运算: 2+3= 然后 ×4 = 20',
    run: async (h) => {
      await h.clickMany(['2', '+', '3']);
      await h.click('=');
      const s1 = await h.state();
      h.note('after-first-equals', s1);
      await h.click('×');
      h.note('after-times', await h.state());
      await h.click('4');
      const s3 = await h.state();
      h.note('after-digit-4', s3);
      await h.click('=');
      const s4 = await h.state();
      h.note('state', s4);
      assertClose(s4.current, 20, '5 × 4');
    },
  },
  {
    name: 'R2.2 结果后连续加法: 10-4= 然后 +8 = 14',
    run: async (h) => {
      await h.clickMany(['1', '0', '-', '4']);
      await h.click('=');
      h.note('after-first-equals', await h.state());
      await h.click('+');
      await h.click('8');
      const s3 = await h.state();
      h.note('after-digit-8', s3);
      await h.click('=');
      const s4 = await h.state();
      h.note('state', s4);
      assertClose(s4.current, 14, '6 + 8');
    },
  },
  {
    name: 'R2.2 结果后连续除法: 6÷2= 然后 ÷3 = 1',
    run: async (h) => {
      await h.clickMany(['6', '÷', '2']);
      await h.click('=');
      h.note('after-first-equals', await h.state());
      await h.click('÷');
      await h.click('3');
      h.note('after-digit-3', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, 1, '3 ÷ 3');
    },
  },

  // ---------------- R2.4 结果再次按等号 ----------------
  {
    name: 'R2.4 重复按等号保持普通结果: 2+3= = = ',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const s1 = await h.state();
      h.note('after-1st', s1);
      await h.click('=');
      const s2 = await h.state();
      h.note('after-2nd', s2);
      await h.click('=');
      const s3 = await h.state();
      h.note('state', s3);
      assertClose(s1.current, 5, '第一次=');
      assertClose(s3.current, 5, '第三次=');
    },
  },
  {
    name: 'R2.4 重复按等号保持小数结果: 7÷2= = ',
    run: async (h) => {
      await h.clickMany(['7', '÷', '2', '=']);
      const s1 = await h.state();
      h.note('after-1st', s1);
      await h.click('=');
      const s2 = await h.state();
      h.note('state', s2);
      assertClose(s1.current, 3.5, '第一次=');
      assertClose(s2.current, 3.5, '第二次=');
    },
  },
  {
    name: 'R2.4 科学计数法结果重复按等号: 10 x^y 16 = =',
    run: async (h) => {
      const s1 = await run(h, ['1', '0', 'x^y', '1', '6']);
      h.note('after-1st', s1);
      await h.click('=');
      const s2 = await h.state();
      h.note('after-2nd', s2);
      assert.ok(
        /^1(\.0+)?e\+?16$/i.test(String(s1.current).trim()),
        `期望第一次结果为科学计数法的 1e16，实际 "${s1.current}"`
      );
      assertClose(s2.current, parseNum(s1.current), '再次按 = 应保持同一结果');
    },
  },
  {
    name: 'R2.4 小科学计数法结果重复按等号: 1 ÷ 100000000000 = =',
    run: async (h) => {
      const s1 = await run(h, ['1', '÷', '1', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0']);
      h.note('after-1st', s1);
      await h.click('=');
      const s2 = await h.state();
      h.note('after-2nd', s2);
      assert.ok(
        /e-1[0-9]/i.test(String(s1.current)),
        `期望第一次结果为科学计数法显示（如 1.000000e-11），实际 "${s1.current}"`
      );
      assertClose(s2.current, 1e-11, '再次按 = 应保持 1e-11');
    },
  },

  // ---------------- R4.1 隐式乘法（含等价对照组） ----------------
  {
    name: 'R4.1 对照组(显式乘号): 2 × π = 6.2831853072',
    run: async (h) => {
      const s = await run(h, ['2', '×', 'π']);
      assertClose(s.current, 2 * Math.PI, '2*π');
    },
  },
  {
    name: 'R4.1 隐式乘法: 2π = 6.2831853072',
    run: async (h) => {
      await h.clickMany(['2', 'π']);
      h.note('expression-before-equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, 2 * Math.PI, '2π');
    },
  },
  {
    name: 'R4.1 对照组(显式乘号): 2 × e = 5.4365636569',
    run: async (h) => {
      const s = await run(h, ['2', '×', 'e']);
      assertClose(s.current, 2 * Math.E, '2*e');
    },
  },
  {
    name: 'R4.1 隐式乘法: 2e = 5.4365636569',
    run: async (h) => {
      await h.clickMany(['2', 'e']);
      h.note('expression-before-equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, 2 * Math.E, '2e');
    },
  },
  {
    name: 'R4.1 对照组(显式乘号): 2 × (3 + 1) = 8',
    run: async (h) => {
      const s = await run(h, ['2', '×', '(', '3', '+', '1', ')']);
      assertClose(s.current, 8, '2*(3+1)');
    },
  },
  {
    name: 'R4.1 隐式乘法: 2(3 + 1) = 8',
    run: async (h) => {
      await h.clickMany(['2', '(', '3', '+', '1', ')']);
      h.note('expression-before-equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, 8, '2(3+1)');
    },
  },
  {
    name: 'R4.1 对照组(显式乘号): 2 × sin(30) = 1',
    run: async (h) => {
      const s = await run(h, ['2', '×', 'sin', '3', '0', ')']);
      assertClose(s.current, 1, '2*sin(30)');
    },
  },
  {
    name: 'R4.1 隐式乘法: 2sin(30) = 1',
    run: async (h) => {
      await h.clickMany(['2', 'sin', '3', '0', ')']);
      h.note('expression-before-equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, 1, '2sin(30)');
    },
  },
  {
    name: 'R4.1 对照组(显式乘号): 5 × √9 = 15',
    run: async (h) => {
      const s = await run(h, ['5', '×', '√', '9', ')']);
      assertClose(s.current, 15, '5*√9');
    },
  },
  {
    name: 'R4.1 隐式乘法: 5√9 = 15',
    run: async (h) => {
      await h.clickMany(['5', '√', '9', ')']);
      h.note('expression-before-equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, 15, '5√9');
    },
  },
  {
    name: 'R4.1 隐式乘法: (2)(3) = 6',
    run: async (h) => {
      await h.clickMany(['(', '2', ')', '(', '3', ')']);
      h.note('expression-before-equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, 6, '(2)(3)');
    },
  },
  {
    name: 'R4.1 隐式乘法: π(2 + 1) = 9.4247779608',
    run: async (h) => {
      await h.clickMany(['π', '(', '2', '+', '1', ')']);
      h.note('expression-before-equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('state', s);
      assertClose(s.current, 3 * Math.PI, 'π(2+1)');
    },
  },
];
