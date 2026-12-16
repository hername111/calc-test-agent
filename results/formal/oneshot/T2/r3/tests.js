const assert = require('node:assert/strict');

function parseNum(s) {
  const v = parseFloat(s);
  assert.ok(Number.isFinite(v), `显示值无法解析为有限数字: "${s}"`);
  return v;
}

function assertApprox(actual, expected, eps = 1e-6) {
  const v = parseNum(actual);
  const tol = eps * Math.max(1, Math.abs(expected));
  assert.ok(
    Math.abs(v - expected) <= tol,
    `期望约为 ${expected}，实际显示 "${actual}"`
  );
}

function assertErrorState(s, label) {
  const v = parseFloat(s.current);
  assert.ok(
    !Number.isFinite(v),
    `${label}: 期望显示错误提示，实际显示 "${s.current}"`
  );
}

module.exports = [
  // ================= R3.2 函数按钮交互 =================
  {
    name: 'R3.2-sin-button-shows-name-and-paren',
    run: async (h) => {
      await h.click('sin');
      const s1 = await h.state();
      h.note('after sin click', s1);
      assert.equal(s1.current.trim(), 'sin(');
      await h.clickMany(['3', '0', ')']);
      const s2 = await h.state();
      h.note('after 30)', s2);
      assert.equal(s2.current.trim(), 'sin(30)');
      await h.click('=');
      const s3 = await h.state();
      h.note('after =', s3);
      assertApprox(s3.current.trim(), 0.5);
    },
  },
  {
    name: 'R3.2-all-function-buttons-show-name-and-paren',
    run: async (h) => {
      const checks = [
        ['sin', 'sin('],
        ['cos', 'cos('],
        ['tan', 'tan('],
        ['log', 'log('],
        ['ln', 'ln('],
        ['√', null],
        ['|x|', null],
        ['n!', null],
      ];
      const seen = [];
      for (const [label, expected] of checks) {
        await h.click('AC');
        await h.click(label);
        const s = await h.state();
        const cur = s.current.trim();
        seen.push([label, cur]);
        if (expected) {
          assert.equal(cur, expected, `按钮 ${label} 后显示 "${cur}"`);
        } else {
          assert.ok(
            cur.length > 1 && cur.endsWith('('),
            `按钮 ${label} 后应出现函数名与左括号，实际 "${cur}"`
          );
        }
      }
      h.note('function button displays', seen);
    },
  },

  // ================= R3.1 科学函数（角度模式） =================
  {
    name: 'R3.1-sin-deg-30',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('sin(30) deg', s);
      assertApprox(s.current.trim(), 0.5);
    },
  },
  {
    name: 'R3.1-sin-deg-90',
    run: async (h) => {
      await h.clickMany(['sin', '9', '0', ')', '=']);
      const s = await h.state();
      h.note('sin(90) deg', s);
      assertApprox(s.current.trim(), 1);
    },
  },
  {
    name: 'R3.1-cos-deg-60',
    run: async (h) => {
      await h.clickMany(['cos', '6', '0', ')', '=']);
      const s = await h.state();
      h.note('cos(60) deg', s);
      assertApprox(s.current.trim(), 0.5);
    },
  },
  {
    name: 'R3.1-cos-deg-0',
    run: async (h) => {
      await h.clickMany(['cos', '0', ')', '=']);
      const s = await h.state();
      h.note('cos(0) deg', s);
      assertApprox(s.current.trim(), 1);
    },
  },
  {
    name: 'R3.1-tan-deg-45',
    run: async (h) => {
      await h.clickMany(['tan', '4', '5', ')', '=']);
      const s = await h.state();
      h.note('tan(45) deg', s);
      assertApprox(s.current.trim(), 1);
    },
  },
  {
    name: 'R3.1-tan-deg-0',
    run: async (h) => {
      await h.clickMany(['tan', '0', ')', '=']);
      const s = await h.state();
      h.note('tan(0) deg', s);
      assertApprox(s.current.trim(), 0);
    },
  },
  {
    name: 'R3.1-log-100',
    run: async (h) => {
      await h.clickMany(['log', '1', '0', '0', ')', '=']);
      const s = await h.state();
      h.note('log(100)', s);
      assertApprox(s.current.trim(), 2);
    },
  },
  {
    name: 'R3.1-log-1000',
    run: async (h) => {
      await h.clickMany(['log', '1', '0', '0', '0', ')', '=']);
      const s = await h.state();
      h.note('log(1000)', s);
      assertApprox(s.current.trim(), 3);
    },
  },
  {
    name: 'R3.1-ln-e',
    run: async (h) => {
      await h.clickMany(['ln', 'e', ')', '=']);
      const s = await h.state();
      h.note('ln(e)', s);
      assertApprox(s.current.trim(), 1, 1e-9);
    },
  },
  {
    name: 'R3.1-ln-1',
    run: async (h) => {
      await h.clickMany(['ln', '1', ')', '=']);
      const s = await h.state();
      h.note('ln(1)', s);
      assertApprox(s.current.trim(), 0);
    },
  },
  {
    name: 'R3.1-sqrt-9',
    run: async (h) => {
      await h.clickMany(['√', '9', ')', '=']);
      const s = await h.state();
      h.note('sqrt(9)', s);
      assertApprox(s.current.trim(), 3);
    },
  },
  {
    name: 'R3.1-sqrt-2',
    run: async (h) => {
      await h.clickMany(['√', '2', ')', '=']);
      const s = await h.state();
      h.note('sqrt(2)', s);
      assertApprox(s.current.trim(), Math.SQRT2);
    },
  },
  {
    name: 'R3.1-abs-negative-5',
    run: async (h) => {
      await h.clickMany(['|x|', '-', '5', ')', '=']);
      const s = await h.state();
      h.note('abs(-5)', s);
      assertApprox(s.current.trim(), 5);
    },
  },
  {
    name: 'R3.1-abs-expression-3-minus-7',
    run: async (h) => {
      await h.clickMany(['|x|', '3', '-', '7', ')', '=']);
      const s = await h.state();
      h.note('abs(3-7)', s);
      assertApprox(s.current.trim(), 4);
    },
  },
  {
    name: 'R3.1-sqrt-compound-16-plus-9',
    run: async (h) => {
      await h.clickMany(['√', '1', '6', '+', '9', ')', '=']);
      const s = await h.state();
      h.note('sqrt(16+9)', s);
      assertApprox(s.current.trim(), 5);
    },
  },
  {
    name: 'R3.1-factorial-prefix-5',
    run: async (h) => {
      // 当前实现的 n! 以前缀 factorial( 形式输入时可用
      await h.clickMany(['n!', '5', ')', '=']);
      const s = await h.state();
      h.note('factorial(5)', s);
      assertApprox(s.current.trim(), 120);
    },
  },

  // ================= R3.3 角度/弧度切换 =================
  {
    name: 'R3.3-mode-toggle-indicator',
    run: async (h) => {
      const s0 = await h.state();
      h.note('initial mode', s0);
      assert.equal(s0.mode.trim(), '角度模式');
      await h.click('切换到弧度模式');
      const s1 = await h.state();
      h.note('after toggle to rad', s1);
      assert.equal(s1.mode.trim(), '弧度模式');
      await h.click('切换到角度模式');
      const s2 = await h.state();
      h.note('after toggle back to deg', s2);
      assert.equal(s2.mode.trim(), '角度模式');
    },
  },
  {
    name: 'R3.3-sin-rad-30',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', ')', '=']);
      const sDeg = await h.state();
      h.note('deg sin(30)', sDeg);
      assertApprox(sDeg.current.trim(), 0.5);
      await h.click('切换到弧度模式');
      await h.clickMany(['sin', '3', '0', ')', '=']);
      const sRad = await h.state();
      h.note('rad sin(30)', sRad);
      assertApprox(sRad.current.trim(), Math.sin(30));
    },
  },
  {
    name: 'R3.3-cos-rad-pi',
    run: async (h) => {
      await h.click('切换到弧度模式');
      await h.clickMany(['cos', 'π', ')', '=']);
      const s = await h.state();
      h.note('rad cos(pi)', s);
      assertApprox(s.current.trim(), -1);
    },
  },
  {
    name: 'R3.3-tan-rad-45',
    run: async (h) => {
      await h.click('切换到弧度模式');
      await h.clickMany(['tan', '4', '5', ')', '=']);
      const s = await h.state();
      h.note('rad tan(45)', s);
      assertApprox(s.current.trim(), Math.tan(45));
    },
  },

  // ================= R5.1 负数与一元负号 =================
  {
    name: 'R5.1-leading-minus-5',
    run: async (h) => {
      await h.click('-');
      const sMinus = await h.state();
      h.note('after leading minus', sMinus);
      await h.click('5');
      const sFive = await h.state();
      h.note('after digit 5', sFive);
      await h.click('=');
      const sRes = await h.state();
      h.note('result of -5', sRes);
      assertApprox(sRes.current.trim(), -5);
    },
  },
  {
    name: 'R5.1-ten-minus-negative-three',
    run: async (h) => {
      await h.clickMany(['1', '0', '-', '(', '-', '3', ')', '=']);
      const s = await h.state();
      h.note('10 - (-3)', s);
      assertApprox(s.current.trim(), 13);
    },
  },
  {
    name: 'R5.1-eight-minus-minus-three',
    run: async (h) => {
      await h.clickMany(['8', '-', '-', '3', '=']);
      const s = await h.state();
      h.note('8 - -3', s);
      assertApprox(s.current.trim(), 11);
    },
  },
  {
    name: 'R5.1-negative-in-parens',
    run: async (h) => {
      await h.clickMany(['(', '-', '5', ')', '=']);
      const s = await h.state();
      h.note('(-5)', s);
      assertApprox(s.current.trim(), -5);
    },
  },

  // ================= R5.2 负号与幂/函数组合 =================
  {
    name: 'R5.2-power-negative-exponent',
    run: async (h) => {
      await h.clickMany(['2', 'x^y', '-', '3', '=']);
      const s = await h.state();
      h.note('2^-3', s);
      assertApprox(s.current.trim(), 0.125);
    },
  },
  {
    name: 'R5.2-negative-base-power',
    run: async (h) => {
      await h.clickMany(['(', '-', '2', ')', 'x^y', '3', '=']);
      const s = await h.state();
      h.note('(-2)^3', s);
      assertApprox(s.current.trim(), -8);
    },
  },
  {
    name: 'R5.2-leading-minus-power-5-squared',
    run: async (h) => {
      await h.clickMany(['-', '5', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('-5^2', s);
      assertApprox(s.current.trim(), -25);
    },
  },
  {
    name: 'R5.2-sin-negative-30-deg',
    run: async (h) => {
      await h.clickMany(['sin', '-', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('sin(-30) deg', s);
      assertApprox(s.current.trim(), -0.5);
    },
  },

  // ================= R6.1 复合/嵌套参数 =================
  {
    name: 'R6.1-sqrt-of-sqrt-16',
    run: async (h) => {
      await h.clickMany(['√', '√', '1', '6', ')', ')', '=']);
      const s = await h.state();
      h.note('sqrt(sqrt(16))', s);
      assertApprox(s.current.trim(), 2);
    },
  },
  {
    name: 'R6.1-sqrt-of-compound-paren',
    run: async (h) => {
      await h.clickMany(['√', '(', '2', '+', '2', ')', '×', '3', ')', '=']);
      const s = await h.state();
      h.note('sqrt((2+2)*3)', s);
      assertApprox(s.current.trim(), Math.sqrt(12));
    },
  },
  {
    name: 'R6.1-sin-30-plus-cos-60',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', '+', 'cos', '6', '0', ')', ')', '=']);
      const s = await h.state();
      h.note('sin(30+cos(60)) deg', s);
      const expected = Math.sin((30 + Math.cos((60 * Math.PI) / 180)) * Math.PI / 180);
      assertApprox(s.current.trim(), expected);
    },
  },
  {
    name: 'R6.1-sqrt-abs-negative-16',
    run: async (h) => {
      await h.clickMany(['√', '|x|', '-', '1', '6', ')', ')', '=']);
      const s = await h.state();
      h.note('sqrt(abs(-16))', s);
      assertApprox(s.current.trim(), 4);
    },
  },

  // ================= R7.1 阶乘为后缀一元运算 =================
  {
    name: 'R7.1-factorial-postfix-5',
    run: async (h) => {
      await h.click('5');
      await h.click('n!');
      const s1 = await h.state();
      h.note('after 5 then n!', s1);
      await h.click('=');
      const s2 = await h.state();
      h.note('result of 5!', s2);
      assertApprox(s2.current.trim(), 120);
    },
  },
  {
    name: 'R7.1-factorial-postfix-0',
    run: async (h) => {
      await h.click('0');
      await h.click('n!');
      const s1 = await h.state();
      h.note('after 0 then n!', s1);
      await h.click('=');
      const s2 = await h.state();
      h.note('result of 0!', s2);
      assertApprox(s2.current.trim(), 1);
    },
  },

  // ================= R7.2 阶乘定义域 =================
  {
    name: 'R7.2-factorial-noninteger-2.5',
    run: async (h) => {
      await h.clickMany(['n!', '2', '.', '5', ')']);
      const s0 = await h.state();
      h.note('expression', s0);
      await h.click('=');
      const s = await h.state();
      h.note('factorial(2.5)', s);
      assertErrorState(s, 'factorial(2.5)');
    },
  },
  {
    name: 'R7.2-factorial-negative-3',
    run: async (h) => {
      await h.clickMany(['n!', '-', '3', ')']);
      const s0 = await h.state();
      h.note('expression', s0);
      await h.click('=');
      const s = await h.state();
      h.note('factorial(-3)', s);
      assertErrorState(s, 'factorial(-3)');
    },
  },

  // ================= R7.3 阶乘溢出 =================
  {
    name: 'R7.3-factorial-overflow-171',
    run: async (h) => {
      await h.clickMany(['n!', '1', '7', '1', ')']);
      const s0 = await h.state();
      h.note('expression', s0);
      await h.click('=');
      const s = await h.state();
      h.note('factorial(171)', s);
      assertErrorState(s, 'factorial(171)');
    },
  },
  {
    name: 'R7.3-factorial-170-finite',
    run: async (h) => {
      await h.clickMany(['n!', '1', '7', '0', ')', '=']);
      const s = await h.state();
      h.note('factorial(170)', s);
      assert.ok(
        /e\+?306$/.test(s.current.trim()),
        `170! 应以科学计数法显示为有限值，实际 "${s.current}"`
      );
      assertApprox(s.current.trim(), 7.257415615307994e306, 1e-4);
    },
  },
];
