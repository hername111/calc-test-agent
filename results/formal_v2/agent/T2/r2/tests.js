const assert = require('node:assert/strict');

async function snap(h, label) {
  const s = await h.state();
  h.note(label, s);
  return s;
}

function near(actual, expected, tol = 1e-6) {
  const v = parseFloat(actual);
  assert.ok(Number.isFinite(v), `期望得到数值，实际显示为 "${actual}"`);
  assert.ok(Math.abs(v - expected) <= tol, `期望约 ${expected}（容差 ${tol}），实际显示 "${actual}"`);
}

function expectError(current, msg) {
  assert.ok(/错误/.test(current), `${msg}，实际显示 "${current}"`);
}

module.exports = [
  // ---------- R3.1 科学函数（角度模式） ----------
  {
    name: 'R3.1 角度模式 sin(30)=0.5',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', ')']);
      await snap(h, 'expr');
      await h.click('=');
      const s = await snap(h, 'result');
      assert.equal(s.current, '0.5');
    },
  },
  {
    name: 'R3.1 角度模式 cos(60)=0.5',
    run: async (h) => {
      await h.clickMany(['cos', '6', '0', ')', '=']);
      const s = await snap(h, 'result');
      assert.equal(s.current, '0.5');
    },
  },
  {
    name: 'R3.1 角度模式 tan(45)=1',
    run: async (h) => {
      await h.clickMany(['tan', '4', '5', ')', '=']);
      const s = await snap(h, 'result');
      near(s.current, 1, 1e-8);
    },
  },
  {
    name: 'R3.1 角度模式 sin(90)=1 且 cos(180)=-1',
    run: async (h) => {
      await h.clickMany(['sin', '9', '0', ')', '=']);
      let s = await snap(h, 'sin90');
      near(s.current, 1, 1e-8);
      await h.click('AC');
      await h.clickMany(['cos', '1', '8', '0', ')', '=']);
      s = await snap(h, 'cos180');
      near(s.current, -1, 1e-8);
    },
  },
  {
    name: 'R3.1 角度模式 sin(0)=0 且 sin(180)≈0',
    run: async (h) => {
      await h.clickMany(['sin', '0', ')', '=']);
      let s = await snap(h, 'sin0');
      assert.equal(s.current, '0');
      await h.click('AC');
      await h.clickMany(['sin', '1', '8', '0', ')', '=']);
      s = await snap(h, 'sin180');
      near(s.current, 0, 1e-9);
    },
  },
  {
    name: 'R3.1 log(100)=2 且 log(1)=0',
    run: async (h) => {
      await h.clickMany(['log', '1', '0', '0', ')', '=']);
      let s = await snap(h, 'log100');
      near(s.current, 2, 1e-8);
      await h.click('AC');
      await h.clickMany(['log', '1', ')', '=']);
      s = await snap(h, 'log1');
      assert.equal(s.current, '0');
    },
  },
  {
    name: 'R3.1 ln(e)=1 且 ln(1)=0',
    run: async (h) => {
      await h.clickMany(['ln', 'e', ')', '=']);
      let s = await snap(h, 'ln e');
      near(s.current, 1, 1e-8);
      await h.click('AC');
      await h.clickMany(['ln', '1', ')', '=']);
      s = await snap(h, 'ln1');
      assert.equal(s.current, '0');
    },
  },
  {
    name: 'R3.1 √(9)=3 且 √(0)=0 且 √(2)≈1.4142135624',
    run: async (h) => {
      await h.clickMany(['√', '9', ')', '=']);
      let s = await snap(h, 'sqrt9');
      near(s.current, 3, 1e-9);
      await h.click('AC');
      await h.clickMany(['√', '0', ')', '=']);
      s = await snap(h, 'sqrt0');
      assert.equal(s.current, '0');
      await h.click('AC');
      await h.clickMany(['√', '2', ')', '=']);
      s = await snap(h, 'sqrt2');
      near(s.current, Math.SQRT2, 1e-9);
    },
  },
  {
    name: 'R3.1 |x| 按钮对 -5 求绝对值 = 5',
    run: async (h) => {
      await h.clickMany(['|x|', '-', '5', ')']);
      await snap(h, 'expr');
      await h.click('=');
      const s = await snap(h, 'result');
      near(s.current, 5, 1e-9);
    },
  },
  {
    name: 'R3.1 科学函数组合：sin(30)+cos(60)=1',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', ')', '+', 'cos', '6', '0', ')', '=']);
      const s = await snap(h, 'result');
      near(s.current, 1, 1e-6);
    },
  },

  // ---------- R3.2 函数按钮插入函数名与左括号 ----------
  {
    name: 'R3.2 点击 sin 后显示 sin( 并补右括号求值',
    run: async (h) => {
      await h.click('sin');
      let s = await snap(h, 'after sin button');
      assert.equal(s.current, 'sin(');
      await h.clickMany(['3', '0']);
      s = await snap(h, 'after typing 30');
      assert.equal(s.current, 'sin(30');
      await h.click(')');
      s = await snap(h, 'after closing paren');
      assert.equal(s.current, 'sin(30)');
      await h.click('=');
      s = await snap(h, 'result');
      assert.equal(s.current, '0.5');
    },
  },
  {
    name: 'R3.2 √ 与 |x| 按钮分别插入 sqrt( 与 abs(',
    run: async (h) => {
      await h.click('√');
      let s = await snap(h, 'after sqrt button');
      assert.equal(s.current, 'sqrt(');
      await h.clickMany(['1', '6', ')', '=']);
      s = await snap(h, 'sqrt16');
      near(s.current, 4, 1e-9);
      await h.click('AC');
      await h.click('|x|');
      s = await snap(h, 'after abs button');
      assert.equal(s.current, 'abs(');
      await h.clickMany(['7', ')', '=']);
      s = await snap(h, 'abs7');
      near(s.current, 7, 1e-9);
    },
  },

  // ---------- R3.3 角度/弧度模式 ----------
  {
    name: 'R3.3 模式指示初始为角度模式，切换后更新为弧度模式并能切回',
    run: async (h) => {
      let s = await snap(h, 'initial');
      assert.equal(s.mode, '角度模式');
      await h.click('切换到弧度模式');
      s = await snap(h, 'after toggle to rad');
      assert.equal(s.mode, '弧度模式');
      await h.click('切换到角度模式');
      s = await snap(h, 'after toggle back to deg');
      assert.equal(s.mode, '角度模式');
    },
  },
  {
    name: 'R3.3 弧度模式下 sin(30) 与 tan(1) 按弧度求值',
    run: async (h) => {
      await h.click('切换到弧度模式');
      let s = await snap(h, 'mode');
      assert.equal(s.mode, '弧度模式');
      await h.clickMany(['sin', '3', '0', ')', '=']);
      s = await snap(h, 'sin30 rad');
      near(s.current, Math.sin(30), 1e-6);
      await h.click('AC');
      await h.clickMany(['tan', '1', ')', '=']);
      s = await snap(h, 'tan1 rad');
      near(s.current, Math.tan(1), 1e-6);
    },
  },
  {
    name: 'R3.3 切回角度模式后 sin(30) 恢复为 0.5',
    run: async (h) => {
      await h.click('切换到弧度模式');
      await h.click('切换到角度模式');
      const s0 = await snap(h, 'mode');
      assert.equal(s0.mode, '角度模式');
      await h.clickMany(['sin', '3', '0', ')', '=']);
      const s = await snap(h, 'sin30 deg');
      assert.equal(s.current, '0.5');
    },
  },

  // ---------- R5.1 负数与一元负号 ----------
  {
    name: 'R5.1 表达式开头按 - 再输入 5 应得到 -5',
    run: async (h) => {
      await h.click('-');
      await snap(h, 'after minus at start');
      await h.click('5');
      await snap(h, 'after typing 5');
      await h.click('=');
      const s = await snap(h, 'result');
      assert.equal(s.current, '-5');
    },
  },
  {
    name: 'R5.1 左括号后按 - 得到负号 (-5) = -5',
    run: async (h) => {
      await h.clickMany(['(', '-', '5', ')']);
      const s1 = await snap(h, 'expr');
      assert.ok(s1.current.includes('-'), `表达式中应保留负号，实际 "${s1.current}"`);
      await h.click('=');
      const s = await snap(h, 'result');
      near(s.current, -5, 1e-9);
    },
  },
  {
    name: 'R5.1 运算符后输入负号 2×-3 = -6',
    run: async (h) => {
      await h.clickMany(['2', '×', '-', '3']);
      await snap(h, 'expr');
      await h.click('=');
      const s = await snap(h, 'result');
      near(s.current, -6, 1e-9);
    },
  },
  {
    name: 'R5.1 10 - (-3) = 13',
    run: async (h) => {
      await h.clickMany(['1', '0', '-', '(', '-', '3', ')']);
      await snap(h, 'expr');
      await h.click('=');
      const s = await snap(h, 'result');
      near(s.current, 13, 1e-9);
    },
  },

  // ---------- R5.2 负号与幂、函数的组合 ----------
  {
    name: 'R5.2 (-2)^2 = 4 且 2^-1 = 0.5',
    run: async (h) => {
      await h.clickMany(['(', '-', '2', ')', 'x^y', '2']);
      await snap(h, 'expr1');
      await h.click('=');
      let s = await snap(h, 'result1');
      near(s.current, 4, 1e-9);
      await h.click('AC');
      await h.clickMany(['2', 'x^y', '-', '1']);
      await snap(h, 'expr2');
      await h.click('=');
      s = await snap(h, 'result2');
      near(s.current, 0.5, 1e-9);
    },
  },
  {
    name: 'R5.2 角度模式下 sin(-30) = -0.5',
    run: async (h) => {
      await h.clickMany(['sin', '-', '3', '0', ')']);
      await snap(h, 'expr');
      await h.click('=');
      const s = await snap(h, 'result');
      near(s.current, -0.5, 1e-9);
    },
  },
  {
    name: 'R5.2 (-2^2) 按常规约定 = -4（幂优先于一元负号）',
    run: async (h) => {
      await h.clickMany(['(', '-', '2', 'x^y', '2', ')']);
      const s1 = await snap(h, 'expr');
      await h.click('=');
      const s = await snap(h, 'result');
      h.note('note', '常规数学约定下 -2^2 = -(2^2) = -4；即便按 (-2)^2 理解也应得到数值 4，而不是错误提示');
      near(s.current, -4, 1e-9);
      assert.notEqual(s1.current, '');
    },
  },

  // ---------- R6.1 复合函数参数 ----------
  {
    name: 'R6.1 简单复合参数 √(9+7)=4',
    run: async (h) => {
      await h.clickMany(['√', '9', '+', '7', ')', '=']);
      const s = await snap(h, 'result');
      near(s.current, 4, 1e-9);
    },
  },
  {
    name: 'R6.1 嵌套函数 √(√16) = 2',
    run: async (h) => {
      await h.clickMany(['√', '√', '1', '6', ')', ')']);
      const s1 = await snap(h, 'expr');
      assert.equal(s1.current, 'sqrt(sqrt(16))');
      await h.click('=');
      const s = await snap(h, 'result');
      near(s.current, 2, 1e-9);
    },
  },
  {
    name: 'R6.1 参数内嵌套括号 √((2+2)×3) = √12',
    run: async (h) => {
      await h.clickMany(['√', '(', '2', '+', '2', ')', '×', '3', ')']);
      await snap(h, 'expr');
      await h.click('=');
      const s = await snap(h, 'result');
      near(s.current, Math.sqrt(12), 1e-8);
    },
  },
  {
    name: 'R6.1 函数参数内嵌套函数 sin(30+cos(60))',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', '+', 'cos', '6', '0', ')', ')']);
      await snap(h, 'expr');
      await h.click('=');
      const s = await snap(h, 'result');
      near(s.current, Math.sin(30.5 * Math.PI / 180), 1e-7);
    },
  },
  {
    name: 'R6.1 参数内多余括号 sin((30)) = 0.5',
    run: async (h) => {
      await h.clickMany(['sin', '(', '3', '0', ')', ')']);
      await snap(h, 'expr');
      await h.click('=');
      const s = await snap(h, 'result');
      assert.equal(s.current, '0.5');
    },
  },
  {
    name: 'R6.1 嵌套绝对值 |x|(|x|(-5)) = 5',
    run: async (h) => {
      await h.clickMany(['|x|', '|x|', '-', '5', ')', ')']);
      await snap(h, 'expr');
      await h.click('=');
      const s = await snap(h, 'result');
      near(s.current, 5, 1e-9);
    },
  },
  {
    name: 'R6.1 对数函数嵌套绝对值 log(abs(-100)) = 2',
    run: async (h) => {
      await h.clickMany(['log', '|x|', '-', '1', '0', '0', ')', ')']);
      await snap(h, 'expr');
      await h.click('=');
      const s = await snap(h, 'result');
      near(s.current, 2, 1e-8);
    },
  },

  // ---------- R7 阶乘 ----------
  {
    name: 'R7.1 后缀阶乘：输入 5 再按 n! 应得 120',
    run: async (h) => {
      await h.clickMany(['5', 'n!']);
      await snap(h, 'after 5 then n!');
      await h.click('=');
      const s = await snap(h, 'result');
      assert.equal(s.current, '120');
    },
  },
  {
    name: 'R7.1 后缀阶乘：0! = 1',
    run: async (h) => {
      await h.clickMany(['0', 'n!']);
      await snap(h, 'after 0 then n!');
      await h.click('=');
      const s = await snap(h, 'result');
      assert.equal(s.current, '1');
    },
  },
  {
    name: 'R7.1 n! 按钮当前以前缀形式插入（记录现有行为）',
    run: async (h) => {
      await h.click('n!');
      const s1 = await snap(h, 'after n! button alone');
      h.note('inserted', s1.current);
      await h.clickMany(['5', ')', '=']);
      const s = await snap(h, 'factorial(5)');
      assert.equal(s.current, '120');
    },
  },
  {
    name: 'R7.1/R7.3 后缀阶乘 170! 应得到 7.257416e+306',
    run: async (h) => {
      await h.clickMany(['1', '7', '0', 'n!']);
      await snap(h, 'after 170 then n!');
      await h.click('=');
      const s = await snap(h, 'result');
      assert.ok(!/Infinity|NaN/i.test(s.current), `不得显示 Infinity/NaN，实际 "${s.current}"`);
      near(s.current, 7.257415615307994e306, 1e306);
    },
  },
  {
    name: 'R7.2 后缀阶乘非法输入 -1 应报错',
    run: async (h) => {
      await h.clickMany(['-', '1', 'n!']);
      await snap(h, 'after -1 then n!');
      await h.click('=');
      const s = await snap(h, 'result');
      expectError(s.current, '阶乘对负数应给出错误提示');
    },
  },
  {
    name: 'R7.2 后缀阶乘非整数 2.5 应报错',
    run: async (h) => {
      await h.clickMany(['2', '.', '5', 'n!']);
      await snap(h, 'after 2.5 then n!');
      await h.click('=');
      const s = await snap(h, 'result');
      expectError(s.current, '阶乘对非整数应给出错误提示');
    },
  },
  {
    name: 'R7.3 后缀阶乘溢出 171! 应报错',
    run: async (h) => {
      await h.clickMany(['1', '7', '1', 'n!']);
      await snap(h, 'after 171 then n!');
      await h.click('=');
      const s = await snap(h, 'result');
      expectError(s.current, '阶乘溢出应给出错误提示，不得显示 Infinity/NaN');
    },
  },
  {
    name: 'R7.2 非整数阶乘 factorial(2.5) 与 factorial(0.5) 应给出错误提示',
    run: async (h) => {
      await h.clickMany(['n!', '2', '.', '5', ')']);
      await snap(h, 'expr');
      await h.click('=');
      let s = await snap(h, 'result 2.5');
      h.note('note', 'R7.2 要求非整数输入给出错误提示，不得返回任意数值');
      assert.ok(/错误/.test(s.current), `阶乘对非整数应给出错误提示，实际显示 "${s.current}"`);
      await h.click('AC');
      await h.clickMany(['n!', '0', '.', '5', ')', '=']);
      s = await snap(h, 'result 0.5');
      assert.ok(/错误/.test(s.current), `阶乘对非整数应给出错误提示，实际显示 "${s.current}"`);
    },
  },
  {
    name: 'R7.2 负数阶乘 factorial(-1) 应给出错误提示',
    run: async (h) => {
      await h.clickMany(['n!', '-', '1', ')', '=']);
      const s = await snap(h, 'result');
      expectError(s.current, '阶乘对负数应给出错误提示');
    },
  },
  {
    name: 'R7.3 阶乘溢出 factorial(171) 应给出错误提示',
    run: async (h) => {
      await h.clickMany(['n!', '1', '7', '1', ')', '=']);
      const s = await snap(h, 'result');
      expectError(s.current, '阶乘溢出应给出错误提示，不得显示 Infinity/NaN');
    },
  },
  {
    name: 'R7.3 边界：170! 仍可表示且不用 Infinity/NaN 显示',
    run: async (h) => {
      await h.clickMany(['n!', '1', '7', '0', ')', '=']);
      const s = await snap(h, 'result');
      assert.ok(!/Infinity|NaN/i.test(s.current), `不得显示 Infinity/NaN，实际 "${s.current}"`);
      near(s.current, 7.257415615307994e306, 1e306);
    },
  },
];
