
const assert = require('node:assert/strict');

function numOf(text, label) {
  const raw = String(text).trim();
  const n = Number(raw);
  assert.ok(Number.isFinite(n), `${label}: 期望显示为数值，实际显示 "${raw}"`);
  return n;
}

function approx(actual, expected, tol, label) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label}: 期望 ≈ ${expected} (±${tol})，实际 ${actual}`
  );
}

function approxRel(actual, expected, rel, label) {
  const tol = Math.abs(expected) * rel;
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label}: 期望 ≈ ${expected} (相对误差 ${rel})，实际 ${actual}`
  );
}

module.exports = [
  // ---------- R3.1 科学函数基本功能（角度模式） ----------
  {
    name: 'R3.1 角度模式下 sin(30)=0.5 且 sin(90)=1',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', ')']);
      h.note('beforeEquals', await h.state());
      await h.click('=');
      let s = await h.state();
      h.note('sin30', s);
      assert.equal(s.current, '0.5');
      await h.click('AC');
      await h.clickMany(['sin', '9', '0', ')', '=']);
      s = await h.state();
      h.note('sin90', s);
      assert.equal(s.current, '1');
    },
  },
  {
    name: 'R3.1 角度模式下 cos(60)=0.5',
    run: async (h) => {
      await h.clickMany(['cos', '6', '0', ')', '=']);
      const s = await h.state();
      h.note('cos60', s);
      assert.equal(s.current, '0.5');
    },
  },
  {
    name: 'R3.1 角度模式下 tan(45)=1',
    run: async (h) => {
      await h.clickMany(['tan', '4', '5', ')', '=']);
      const s = await h.state();
      h.note('tan45', s);
      assert.equal(s.current, '1');
    },
  },
  {
    name: 'R3.1 log 以 10 为底：log(100)=2、log(1000)=3',
    run: async (h) => {
      await h.clickMany(['log', '1', '0', '0', ')', '=']);
      let s = await h.state();
      h.note('log100', s);
      assert.equal(s.current, '2');
      await h.click('AC');
      await h.clickMany(['log', '1', '0', '0', '0', ')', '=']);
      s = await h.state();
      h.note('log1000', s);
      assert.equal(s.current, '3');
    },
  },
  {
    name: 'R3.1 自然对数：ln(e)=1、ln(1)=0',
    run: async (h) => {
      await h.clickMany(['ln', 'e', ')', '=']);
      let s = await h.state();
      h.note('ln(e)', s);
      approx(numOf(s.current, 'ln(e)'), 1, 1e-8, 'ln(e)');
      await h.click('AC');
      await h.clickMany(['ln', '1', ')', '=']);
      s = await h.state();
      h.note('ln(1)', s);
      assert.equal(s.current, '0');
    },
  },
  {
    name: 'R3.1 平方根：√(9)=3、√(0)=0',
    run: async (h) => {
      await h.clickMany(['√', '9', ')', '=']);
      let s = await h.state();
      h.note('sqrt9', s);
      assert.equal(s.current, '3');
      await h.click('AC');
      await h.clickMany(['√', '0', ')', '=']);
      s = await h.state();
      h.note('sqrt0', s);
      assert.equal(s.current, '0');
    },
  },
  {
    name: 'R3.1 绝对值 |x|：abs(-5)=5、abs(3-8)=5',
    run: async (h) => {
      await h.clickMany(['|x|', '-', '5', ')', '=']);
      let s = await h.state();
      h.note('abs(-5)', s);
      assert.equal(s.current, '5');
      await h.click('AC');
      await h.clickMany(['|x|', '3', '-', '8', ')', '=']);
      s = await h.state();
      h.note('abs(3-8)', s);
      assert.equal(s.current, '5');
    },
  },

  // ---------- R3.2 函数按钮交互 ----------
  {
    name: 'R3.2 点击函数按钮后显示函数名与左括号，补右括号后按 = 得结果',
    run: async (h) => {
      for (const btn of ['sin', 'cos', 'tan', 'log', 'ln']) {
        await h.click(btn);
        const s = await h.state();
        h.note(`after ${btn}`, s.current);
        assert.equal(s.current, btn + '(', `点击 ${btn} 后应显示 ${btn}(`);
        await h.click('AC');
      }
      for (const btn of ['√', '|x|']) {
        await h.click(btn);
        const s = await h.state();
        h.note(`after ${btn}`, s.current);
        assert.ok(s.current.endsWith('('), `点击 ${btn} 后应出现左括号，实际 "${s.current}"`);
        await h.click('AC');
      }
      await h.clickMany(['sin', '3', '0', ')']);
      const mid = await h.state();
      h.note('sin(30) 输入完成但未按等号', mid);
      assert.equal(mid.current, 'sin(30)');
      await h.click('=');
      const fin = await h.state();
      h.note('sin(30)=', fin);
      assert.equal(fin.current, '0.5');
    },
  },

  // ---------- R3.3 角度/弧度模式 ----------
  {
    name: 'R3.3 切换到弧度模式后指示更新且 sin(1)/cos(π) 按弧度求值',
    run: async (h) => {
      await h.clickMany(['sin', '1', ')', '=']);
      let s = await h.state();
      h.note('deg sin(1)', s);
      approx(numOf(s.current, 'deg sin(1)'), 0.0174524064, 1e-6, 'deg sin(1)');

      h.note('mode before toggle', s.mode);
      await h.click('切换到弧度模式');
      const after = await h.state();
      h.note('mode after toggle', after.mode);
      assert.match(after.mode, /弧度/, `切换后模式指示应为弧度模式，实际 "${after.mode}"`);

      await h.clickMany(['sin', '1', ')', '=']);
      s = await h.state();
      h.note('rad sin(1)', s);
      approx(numOf(s.current, 'rad sin(1)'), Math.sin(1), 1e-6, 'rad sin(1)');

      await h.click('AC');
      await h.clickMany(['cos', 'π', ')', '=']);
      s = await h.state();
      h.note('rad cos(π)', s);
      approx(numOf(s.current, 'rad cos(π)'), -1, 1e-6, 'rad cos(π)');

      await h.click('切换到角度模式');
      const back = await h.state();
      h.note('mode after toggle back', back.mode);
      assert.match(back.mode, /角度/, `切回后模式指示应为角度模式，实际 "${back.mode}"`);
      await h.click('AC');
      await h.clickMany(['cos', '6', '0', ')', '=']);
      s = await h.state();
      h.note('deg cos(60)', s);
      assert.equal(s.current, '0.5');
    },
  },
  {
    name: 'R3.3 弧度模式下 sin(π) ≈ 0',
    run: async (h) => {
      await h.click('切换到弧度模式');
      const s0 = await h.state();
      h.note('mode', s0.mode);
      await h.clickMany(['sin', 'π', ')', '=']);
      const s = await h.state();
      h.note('rad sin(pi)', s);
      approx(numOf(s.current, 'rad sin(π)'), 0, 1e-9, 'rad sin(π)');
    },
  },

  // ---------- R5.1 负数与一元负号 ----------
  {
    name: 'R5.1 表达式开头按 - 再输入 5 应按 -5 求值',
    run: async (h) => {
      await h.click('-');
      h.note('after minus', await h.state());
      await h.click('5');
      h.note('after 5', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('after equals', s);
      assert.equal(s.current, '-5', `-5 应得到 -5，实际 "${s.current}"`);
    },
  },
  {
    name: 'R5.1 表达式开头负号参与后续运算：-5+3 应为 -2',
    run: async (h) => {
      await h.clickMany(['-', '5', '+', '3']);
      h.note('before equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('after equals', s);
      assert.equal(s.current, '-2', `-5+3 应得到 -2，实际 "${s.current}"`);
    },
  },
  {
    name: 'R5.1 左括号后的负号：10 - (-3) = 13',
    run: async (h) => {
      await h.clickMany(['1', '0', '-', '(', '-', '3', ')']);
      h.note('before equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('10-(-3)', s);
      assert.equal(s.current, '13');
    },
  },
  {
    name: 'R5.1 运算符后的负号：2 × -3 = -6',
    run: async (h) => {
      await h.clickMany(['2', '×', '-', '3']);
      h.note('before equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('2*-3', s);
      assert.equal(s.current, '-6');
    },
  },

  // ---------- R5.2 负号与幂、函数的组合 ----------
  {
    name: 'R5.2 函数参数中的负号：sin(-30) = -0.5',
    run: async (h) => {
      await h.clickMany(['sin', '-', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('sin(-30)', s);
      assert.equal(s.current, '-0.5');
    },
  },
  {
    name: 'R5.2 负底数幂与负指数：(-2)^2 = 4、0 - 2^2 = -4',
    run: async (h) => {
      await h.clickMany(['(', '-', '2', ')', 'x^y', '2']);
      h.note('before equals', await h.state());
      await h.click('=');
      let s = await h.state();
      h.note('(-2)^2', s);
      assert.equal(s.current, '4');
      await h.click('AC');
      await h.clickMany(['0', '-', '2', 'x^y', '2']);
      h.note('before equals 2', await h.state());
      await h.click('=');
      s = await h.state();
      h.note('0-2^2', s);
      assert.equal(s.current, '-4');
    },
  },
  {
    name: 'R5.2 负指数幂：2 ^ -3 = 0.125',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '-', '3']);
      h.note('before equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('2^-3', s);
      approx(numOf(s.current, '2^-3'), 0.125, 1e-9, '2^-3');
    },
  },

  // ---------- R6.1 复合/嵌套参数 ----------
  {
    name: 'R6.1 嵌套函数参数 √(√16) = 2',
    run: async (h) => {
      await h.clickMany(['√', '√', '1', '6', ')', ')']);
      h.note('before equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('sqrt(sqrt(16))', s);
      assert.equal(s.current, '2', `√(√16) 应为 2，实际 "${s.current}"`);
    },
  },
  {
    name: 'R6.1 参数含嵌套括号 √((2+2)×3) = √12',
    run: async (h) => {
      await h.clickMany(['√', '(', '2', '+', '2', ')', '×', '3', ')']);
      h.note('before equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('sqrt((2+2)*3)', s);
      approx(numOf(s.current, '√((2+2)×3)'), Math.sqrt(12), 1e-6, '√((2+2)×3)');
    },
  },
  {
    name: 'R6.1 函数参数内嵌函数 sin(30+cos(60))',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', '+', 'cos', '6', '0', ')', ')']);
      h.note('before equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('sin(30+cos(60))', s);
      const expected = Math.sin((30 + Math.cos(60 * Math.PI / 180)) * Math.PI / 180);
      approx(numOf(s.current, 'sin(30+cos(60))'), expected, 1e-6, 'sin(30+cos(60))');
    },
  },
  {
    name: 'R6.1 对照：不含嵌套的复合参数 √(9+16) = 5',
    run: async (h) => {
      await h.clickMany(['√', '9', '+', '1', '6', ')', '=']);
      const s = await h.state();
      h.note('sqrt(9+16)', s);
      assert.equal(s.current, '5');
    },
  },

  // ---------- R7.1 阶乘后缀运算 ----------
  {
    name: 'R7.1 先输入 5 再按 n! 应按 5 的阶乘求值得 120',
    run: async (h) => {
      await h.click('5');
      h.note('after 5', await h.state());
      await h.click('n!');
      const mid = await h.state();
      h.note('after n!', mid);
      await h.click('=');
      const s = await h.state();
      h.note('after equals', s);
      assert.equal(s.current, '120', `5 后按 n! 再按 = 应为 120，实际 "${s.current}"`);
    },
  },
  {
    name: 'R7.1 先输入 0 再按 n! 应得到 1（0! = 1）',
    run: async (h) => {
      await h.click('0');
      h.note('after 0', await h.state());
      await h.click('n!');
      h.note('after n!', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('after equals', s);
      assert.equal(s.current, '1', `0! 应为 1，实际 "${s.current}"`);
    },
  },
  {
    name: 'R7.1 对照：阶乘按钮插入前缀形式时的数值计算（n! 5 ) =）',
    run: async (h) => {
      await h.clickMany(['n!', '5', ')', '=']);
      const s = await h.state();
      h.note('factorial(5)', s);
      assert.equal(s.current, '120', `阶乘数值计算应为 120，实际 "${s.current}"`);
    },
  },

  // ---------- R7.2 阶乘定义域 ----------
  {
    name: 'R7.2 非整数阶乘应给出错误提示（2.5!）',
    run: async (h) => {
      await h.clickMany(['n!', '2', '.', '5', ')']);
      h.note('before equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('factorial(2.5)', s);
      assert.match(s.current, /错误|error/i, `非整数阶乘应显示错误，实际 "${s.current}"`);
    },
  },
  {
    name: 'R7.2 负数阶乘应给出错误提示',
    run: async (h) => {
      await h.clickMany(['n!', '-', '2', ')']);
      h.note('before equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('factorial(-2)', s);
      assert.match(s.current, /错误|error/i, `负数阶乘应显示错误，实际 "${s.current}"`);
    },
  },

  // ---------- R7.3 阶乘溢出 ----------
  {
    name: 'R7.3 可表示范围：20! 与 170! 正常显示数值',
    run: async (h) => {
      await h.clickMany(['n!', '2', '0', ')', '=']);
      let s = await h.state();
      h.note('20!', s);
      assert.ok(!/错误|Infinity|NaN/.test(s.current), `20! 不应报错/显示 Infinity/NaN，实际 "${s.current}"`);
      approxRel(numOf(s.current, '20!'), 2.43290200817664e18, 1e-5, '20!');

      await h.click('AC');
      await h.clickMany(['n!', '1', '7', '0', ')', '=']);
      s = await h.state();
      h.note('170!', s);
      assert.ok(!/错误|Infinity|NaN/.test(s.current), `170! 不应报错/显示 Infinity/NaN，实际 "${s.current}"`);
      approxRel(numOf(s.current, '170!'), 7.257415615307994e306, 1e-5, '170!');
    },
  },
  {
    name: 'R7.3 171! 超出可表示范围应给出错误提示',
    run: async (h) => {
      await h.clickMany(['n!', '1', '7', '1', ')']);
      h.note('before equals', await h.state());
      await h.click('=');
      const s = await h.state();
      h.note('171!', s);
      assert.ok(
        /错误|error/i.test(s.current),
        `171! 溢出应给出错误提示，实际 "${s.current}"`
      );
    },
  },
];
