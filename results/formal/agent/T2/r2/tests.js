const assert = require('node:assert/strict');

const ERR = '错误';

function approx(actual, expected, tol, msg) {
  const raw = String(actual).trim();
  assert.ok(raw.length > 0, `${msg || ''} 显示为空，期望 ≈${expected}`);
  const a = Number(raw);
  assert.ok(Number.isFinite(a), `${msg || ''} 期望数值 ≈${expected}，实际显示 "${raw}"`);
  assert.ok(Math.abs(a - expected) <= tol, `${msg || ''} 期望 ≈${expected}，实际 "${raw}"`);
}

async function seq(h, keys) {
  await h.clickMany(keys);
  return h.state();
}

module.exports = [
  // ---------- R3.2 函数按钮插入函数名与左括号 ----------
  {
    name: 'R3.2 函数按钮按下后显示函数名与左括号',
    run: async (h) => {
      const expected = [['sin', 'sin('], ['cos', 'cos('], ['tan', 'tan('], ['log', 'log('], ['ln', 'ln('], ['√', 'sqrt('], ['|x|', 'abs(']];
      for (const [label, form] of expected) {
        await h.click('AC');
        await h.click(label);
        const s = await h.state();
        h.note(`after ${label}`, s);
        assert.equal(s.current, form, `点击 ${label} 后显示应为 ${form}`);
      }
    },
  },

  // ---------- R3.1 角度模式下的三角/对数/开方/绝对值/幂 ----------
  {
    name: 'R3.1 角度模式 sin(30)=0.5 cos(60)=0.5 tan(45)=1',
    run: async (h) => {
      let s = await seq(h, ['sin', '3', '0', ')', '=']);
      h.note('sin(30)', s);
      approx(s.current, 0.5, 1e-9, 'sin(30) 度模式');
      assert.equal(s.history, 'sin(30)');
      await h.click('AC');
      s = await seq(h, ['cos', '6', '0', ')', '=']);
      h.note('cos(60)', s);
      approx(s.current, 0.5, 1e-9, 'cos(60) 度模式');
      await h.click('AC');
      s = await seq(h, ['tan', '4', '5', ')', '=']);
      h.note('tan(45)', s);
      approx(s.current, 1, 1e-9, 'tan(45) 度模式');
    },
  },
  {
    name: 'R3.1 log 以 10 为底与 ln 自然对数',
    run: async (h) => {
      let s = await seq(h, ['log', '1', '0', '0', ')', '=']);
      h.note('log(100)', s);
      approx(s.current, 2, 1e-9, 'log(100)');
      await h.click('AC');
      s = await seq(h, ['log', '0', '.', '0', '0', '1', ')', '=']);
      h.note('log(0.001)', s);
      approx(s.current, -3, 1e-9, 'log(0.001)');
      await h.click('AC');
      s = await seq(h, ['ln', 'e', ')', '=']);
      h.note('ln(e)', s);
      approx(s.current, 1, 1e-9, 'ln(e)');
      await h.click('AC');
      s = await seq(h, ['ln', '1', ')', '=']);
      h.note('ln(1)', s);
      approx(s.current, 0, 1e-12, 'ln(1)');
    },
  },
  {
    name: 'R3.1 开方、绝对值与幂运算',
    run: async (h) => {
      let s = await seq(h, ['√', '9', ')', '=']);
      h.note('sqrt(9)', s);
      approx(s.current, 3, 1e-9, '√9');
      await h.click('AC');
      s = await seq(h, ['√', '0', ')', '=']);
      h.note('sqrt(0)', s);
      approx(s.current, 0, 1e-12, '√0');
      await h.click('AC');
      s = await seq(h, ['|x|', '-', '3', ')', '=']);
      h.note('abs(-3)', s);
      approx(s.current, 3, 1e-9, '|-3|');
      await h.click('AC');
      s = await seq(h, ['2', 'x^y', '1', '0', '=']);
      h.note('2^10', s);
      approx(s.current, 1024, 1e-9, '2^10');
    },
  },

  // ---------- R3.3 角度/弧度模式 ----------
  {
    name: 'R3.3 模式指示与按钮文案随切换更新',
    run: async (h) => {
      const s0 = await h.state();
      h.note('初始', s0);
      assert.equal(s0.mode, '角度模式');
      const labels0 = await h.buttonLabels();
      h.note('初始按钮文案', labels0);
      assert.ok(labels0.includes('切换到弧度模式'), '初始应提供切换到弧度模式的按钮');
      await h.click('切换到弧度模式');
      const s1 = await h.state();
      h.note('切换后', s1);
      assert.equal(s1.mode, '弧度模式');
      const labels1 = await h.buttonLabels();
      h.note('切换后按钮文案', labels1);
      assert.ok(labels1.includes('切换到角度模式'), '弧度模式下按钮应变为切换到角度模式');
      await h.click('切换到角度模式');
      const s2 = await h.state();
      h.note('再次切换后', s2);
      assert.equal(s2.mode, '角度模式');
    },
  },
  {
    name: 'R3.3 弧度模式下 sin(30) 使用弧度求值',
    run: async (h) => {
      await h.click('切换到弧度模式');
      const s = await seq(h, ['sin', '3', '0', ')', '=']);
      h.note('rad sin(30)', s);
      approx(s.current, Math.sin(30), 1e-9, '弧度模式 sin(30)');
      assert.ok(Math.abs(Number(s.current) - 0.5) > 0.1, '弧度模式 sin(30) 不应等于 0.5');
    },
  },
  {
    name: 'R3.3 弧度模式下 cos(π)=-1 且切回角度模式后 sin(30)=0.5',
    run: async (h) => {
      await h.click('切换到弧度模式');
      let s = await seq(h, ['cos', 'π', ')', '=']);
      h.note('rad cos(π)', s);
      approx(s.current, -1, 1e-9, '弧度模式 cos(π)');
      await h.click('AC');
      await h.click('切换到角度模式');
      s = await seq(h, ['sin', '3', '0', ')', '=']);
      h.note('deg sin(30)', s);
      approx(s.current, 0.5, 1e-9, '切回角度模式 sin(30)');
    },
  },

  // ---------- R5 负数与一元负号 ----------
  {
    name: 'R5.1 表达式开头的负号应得到 -5',
    run: async (h) => {
      await h.click('-');
      const sMid = await h.state();
      h.note('按下 - 后', sMid);
      const s = await seq(h, ['5', '=']);
      h.note('-5 结果', s);
      approx(s.current, -5, 1e-9, '开头一元负号 -5');
    },
  },
  {
    name: 'R5.1 结果后新计算以负号开头也应得到负数',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const s = await h.state();
      h.note('先算 2+3', s);
      await h.click('-');
      const sMid = await h.state();
      h.note('按下 - 后', sMid);
      await h.clickMany(['7', '=']);
      const s2 = await h.state();
      h.note('-7 结果', s2);
      approx(s2.current, -7, 1e-9, '结果后新计算 -7');
    },
  },
  {
    name: 'R5.1 乘法运算符后的负号 10×-3',
    run: async (h) => {
      const s = await seq(h, ['1', '0', '×', '-', '3', '=']);
      h.note('10×-3', s);
      approx(s.current, -30, 1e-9, '10×-3');
    },
  },
  {
    name: 'R5.1 左括号后的负号 10-(-3)=13',
    run: async (h) => {
      const s = await seq(h, ['1', '0', '-', '(', '-', '3', ')', '=']);
      h.note('10-(-3)', s);
      approx(s.current, 13, 1e-9, '10-(-3)');
    },
  },
  {
    name: 'R5.2 负号与幂 (-2)^2=4 与 2^-3=0.125',
    run: async (h) => {
      let s = await seq(h, ['(', '-', '2', ')', 'x^y', '2', '=']);
      h.note('(-2)^2', s);
      approx(s.current, 4, 1e-9, '(-2)^2');
      await h.click('AC');
      s = await seq(h, ['2', 'x^y', '-', '3', '=']);
      h.note('2^-3', s);
      approx(s.current, 0.125, 1e-9, '2^-3');
    },
  },
  {
    name: 'R5.2 开头负号与幂 -2^2=-4',
    run: async (h) => {
      const s = await seq(h, ['-', '2', 'x^y', '2', '=']);
      h.note('-2^2', s);
      approx(s.current, -4, 1e-9, '-2^2 常规定义：一元负号优先级低于幂');
    },
  },
  {
    name: 'R5.2 函数参数为负 sin(-30)=-0.5（角度模式）',
    run: async (h) => {
      const s = await seq(h, ['sin', '-', '3', '0', ')', '=']);
      h.note('sin(-30)', s);
      approx(s.current, -0.5, 1e-9, 'sin(-30)');
    },
  },

  // ---------- R6 复合函数参数 ----------
  {
    name: 'R6.1 嵌套函数 √(√16)=2',
    run: async (h) => {
      await h.clickMany(['√', '√', '1', '6', ')', ')']);
      const before = await h.state();
      h.note('输入完成', before);
      assert.equal(before.current, 'sqrt(sqrt(16))');
      await h.click('=');
      const s = await h.state();
      h.note('√(√16)', s);
      approx(s.current, 2, 1e-9, '√(√16)');
    },
  },
  {
    name: 'R6.1 函数参数内嵌套括号 √((2+2)×3)',
    run: async (h) => {
      await h.clickMany(['√', '(', '2', '+', '2', ')', '×', '3', ')']);
      const before = await h.state();
      h.note('输入完成', before);
      await h.click('=');
      const s = await h.state();
      h.note('√((2+2)×3)', s);
      approx(s.current, Math.sqrt(12), 1e-9, '√((2+2)×3)');
    },
  },
  {
    name: 'R6.1 复合参数 sin(30+cos(60)) 角度模式',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', '+', 'cos', '6', '0', ')', ')']);
      const before = await h.state();
      h.note('输入完成', before);
      await h.click('=');
      const s = await h.state();
      h.note('sin(30+cos(60))', s);
      approx(s.current, Math.sin((30 + Math.cos(Math.PI / 3)) * Math.PI / 180), 1e-9, 'sin(30+cos(60))');
    },
  },
  {
    name: 'R6.1 函数参数内嵌套括号 sin(2×(3+4)) 角度模式',
    run: async (h) => {
      await h.clickMany(['sin', '2', '×', '(', '3', '+', '4', ')', ')']);
      const before = await h.state();
      h.note('输入完成', before);
      await h.click('=');
      const s = await h.state();
      h.note('sin(2×(3+4))', s);
      approx(s.current, Math.sin(14 * Math.PI / 180), 1e-9, 'sin(2×(3+4))');
    },
  },
  {
    name: 'R6.1 函数参数内嵌套括号 log((1+9)×10)=2',
    run: async (h) => {
      await h.clickMany(['log', '(', '1', '+', '9', ')', '×', '1', '0', ')']);
      const before = await h.state();
      h.note('输入完成', before);
      await h.click('=');
      const s = await h.state();
      h.note('log((1+9)×10)', s);
      approx(s.current, 2, 1e-9, 'log((1+9)×10)');
    },
  },
  {
    name: 'R6.1 简单复合参数 log(2+3) 与 |x|(3-8)',
    run: async (h) => {
      let s = await seq(h, ['log', '2', '+', '3', ')', '=']);
      h.note('log(2+3)', s);
      approx(s.current, Math.log10(5), 1e-9, 'log(2+3)');
      await h.click('AC');
      s = await seq(h, ['|x|', '3', '-', '8', ')', '=']);
      h.note('abs(3-8)', s);
      approx(s.current, 5, 1e-9, '|3-8|');
    },
  },

  // ---------- R7 阶乘 ----------
  {
    name: 'R7.1 后缀阶乘 5 然后按 n! 应得到 120',
    run: async (h) => {
      await h.clickMany(['5']);
      const sBefore = await h.state();
      h.note('按 n! 前', sBefore);
      await h.click('n!');
      const sMid = await h.state();
      h.note('按 n! 后', sMid);
      await h.click('=');
      const s = await h.state();
      h.note('5! 结果', s);
      approx(s.current, 120, 1e-9, '5! 后缀阶乘');
    },
  },
  {
    name: 'R7.1 后缀阶乘 0! = 1',
    run: async (h) => {
      const s = await seq(h, ['0', 'n!', '=']);
      h.note('0! 结果', s);
      approx(s.current, 1, 1e-9, '0!');
    },
  },
  {
    name: 'R7.1 后缀阶乘 3! = 6',
    run: async (h) => {
      const s = await seq(h, ['3', 'n!', '=']);
      h.note('3! 结果', s);
      approx(s.current, 6, 1e-9, '3!');
    },
  },
  {
    name: 'R7.1 记录 n! 当前的前缀式交互（n! 5 ) = 120）',
    run: async (h) => {
      const s = await seq(h, ['n!', '5', ')', '=']);
      h.note('n!(5)', s);
      approx(s.current, 120, 1e-9, '当前交互下 factorial(5)');
    },
  },
  {
    name: 'R7.2 负整数阶乘应给出错误提示',
    run: async (h) => {
      const s = await seq(h, ['n!', '-', '3', ')', '=']);
      h.note('factorial(-3)', s);
      assert.equal(s.current, ERR, '负数阶乘应显示错误');
    },
  },
  {
    name: 'R7.2 非整数阶乘 2.5 应给出错误提示',
    run: async (h) => {
      const s = await seq(h, ['n!', '2', '.', '5', ')', '=']);
      h.note('factorial(2.5)', s);
      assert.equal(s.current, ERR, '非整数阶乘应显示错误而不是任意数值');
    },
  },
  {
    name: 'R7.2 非整数阶乘 0.5 应给出错误提示',
    run: async (h) => {
      const s = await seq(h, ['n!', '0', '.', '5', ')', '=']);
      h.note('factorial(0.5)', s);
      assert.equal(s.current, ERR, '非整数阶乘应显示错误而不是任意数值');
    },
  },
  {
    name: 'R7.3 溢出 171! 应给出错误提示',
    run: async (h) => {
      const s = await seq(h, ['n!', '1', '7', '1', ')', '=']);
      h.note('factorial(171)', s);
      assert.equal(s.current, ERR, '阶乘溢出应显示错误');
    },
  },
  {
    name: 'R7.3 溢出 200! 应给出错误提示且不显示 Infinity',
    run: async (h) => {
      const s = await seq(h, ['n!', '2', '0', '0', ')', '=']);
      h.note('factorial(200)', s);
      assert.ok(!/Infinity|NaN/i.test(s.current), '不得显示 Infinity/NaN');
      assert.equal(s.current, ERR, '阶乘溢出应显示错误');
    },
  },
  {
    name: 'R7.3 可表示范围边界 170! 应正常显示',
    run: async (h) => {
      const s = await seq(h, ['n!', '1', '7', '0', ')', '=']);
      h.note('factorial(170)', s);
      assert.notEqual(s.current, ERR, '170! 可表示，不应报错');
      assert.ok(/e\+306/.test(s.current), `170! 应以科学计数法显示，实际 "${s.current}"`);
    },
  },
];
