const assert = require('node:assert/strict');

const isErrText = (s) => /错误|error/i.test(s);

function expectError(s, ctx) {
  assert.ok(
    isErrText(s.current),
    `${ctx}: 期望显示错误提示，实际显示 "${s.current}"`
  );
}

function expectNear(actualStr, expected, tol, ctx) {
  const v = parseFloat(actualStr);
  if (!Number.isFinite(v)) {
    assert.fail(`${ctx}: 期望≈${expected}(±${tol})，实际显示 "${actualStr}"`);
  }
  assert.ok(
    Math.abs(v - expected) <= tol,
    `${ctx}: 期望≈${expected}(±${tol})，实际显示 "${actualStr}"`
  );
}

module.exports = [
  // ---------- R3.1 科学函数（角度模式） ----------
  {
    name: 'R3.1 角度模式 sin(30) 应为 0.5',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNear(s.current, 0.5, 1e-9, 'sin(30) deg');
    },
  },
  {
    name: 'R3.1 角度模式 cos(60) 应为 0.5',
    run: async (h) => {
      await h.clickMany(['cos', '6', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNear(s.current, 0.5, 1e-9, 'cos(60) deg');
    },
  },
  {
    name: 'R3.1 角度模式 tan(45) 应为 1',
    run: async (h) => {
      await h.clickMany(['tan', '4', '5', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNear(s.current, 1, 1e-9, 'tan(45) deg');
    },
  },
  {
    name: 'R3.1 角度模式 sin(90)=1 与 cos(0)=1',
    run: async (h) => {
      await h.clickMany(['sin', '9', '0', ')', '=']);
      const s1 = await h.state();
      h.note('sin(90)', s1);
      expectNear(s1.current, 1, 1e-9, 'sin(90) deg');
      await h.clickMany(['AC', 'cos', '0', ')', '=']);
      const s2 = await h.state();
      h.note('cos(0)', s2);
      expectNear(s2.current, 1, 1e-9, 'cos(0) deg');
    },
  },
  {
    name: 'R3.1 log(100) 以 10 为底应为 2',
    run: async (h) => {
      await h.clickMany(['log', '1', '0', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNear(s.current, 2, 1e-9, 'log(100)');
    },
  },
  {
    name: 'R3.1 ln(e) 自然对数应为 1',
    run: async (h) => {
      await h.clickMany(['ln', 'e', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNear(s.current, 1, 1e-9, 'ln(e)');
    },
  },
  {
    name: 'R3.1 √9 应为 3',
    run: async (h) => {
      await h.clickMany(['√', '9', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNear(s.current, 3, 1e-9, 'sqrt(9)');
    },
  },
  {
    name: 'R3.1 |x| 作用于 -7 应为 7',
    run: async (h) => {
      await h.clickMany(['|x|', '-', '7', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNear(s.current, 7, 1e-9, 'abs(-7)');
    },
  },

  // ---------- R3.2 函数按钮交互 ----------
  {
    name: 'R3.2 各函数按钮按下后显示函数名与左括号',
    run: async (h) => {
      const labels = ['sin', 'cos', 'tan', 'log', 'ln', '√', '|x|'];
      const seen = {};
      for (const lb of labels) {
        await h.clickMany(['AC']);
        await h.click(lb);
        const s = await h.state();
        seen[lb] = s.current;
        assert.ok(
          /^[A-Za-z]+\($/.test(s.current),
          `点击 ${lb} 后应显示函数名+左括号，实际 "${s.current}"`
        );
      }
      h.note('displayed', seen);
      assert.equal(seen['sin'], 'sin(');
      assert.equal(seen['cos'], 'cos(');
      assert.equal(seen['tan'], 'tan(');
      assert.equal(seen['log'], 'log(');
      assert.equal(seen['ln'], 'ln(');
    },
  },
  {
    name: 'R3.2 输入参数并补右括号后按 = 得到结果',
    run: async (h) => {
      await h.click('sin');
      let s = await h.state();
      h.note('after sin', s);
      await h.clickMany(['3', '0']);
      s = await h.state();
      h.note('after 30', s);
      await h.clickMany([')', '=']);
      s = await h.state();
      h.note('after =', s);
      expectNear(s.current, 0.5, 1e-9, 'sin(30) 完整流程');
    },
  },

  // ---------- R3.3 角度/弧度模式 ----------
  {
    name: 'R3.3 初始模式指示为角度模式且切换后更新',
    run: async (h) => {
      let s = await h.state();
      h.note('initial', s);
      assert.equal(s.mode, '角度模式');
      await h.click('切换到弧度模式');
      s = await h.state();
      h.note('after toggle to rad', s);
      assert.equal(s.mode, '弧度模式');
      const labels = await h.buttonLabels();
      h.note('labels after toggle', labels);
      await h.click('切换到角度模式');
      s = await h.state();
      h.note('after toggle back', s);
      assert.equal(s.mode, '角度模式');
    },
  },
  {
    name: 'R3.3 弧度模式下 sin(0.5) 与角度模式下不同',
    run: async (h) => {
      await h.click('切换到弧度模式');
      let s = await h.state();
      h.note('mode', s);
      await h.clickMany(['sin', '0', '.', '5', ')', '=']);
      s = await h.state();
      h.note('sin(0.5) rad', s);
      expectNear(s.current, 0.4794255386, 1e-8, 'sin(0.5) rad');
      await h.clickMany(['AC']);
      await h.click('切换到角度模式');
      s = await h.state();
      h.note('back to deg', s);
      await h.clickMany(['sin', '0', '.', '5', ')', '=']);
      s = await h.state();
      h.note('sin(0.5) deg', s);
      expectNear(s.current, Math.sin(0.5 * Math.PI / 180), 1e-8, 'sin(0.5) deg');
    },
  },

  // ---------- R5.1 负数与一元负号 ----------
  {
    name: 'R5.1 表达式开头按 - 输入 -5 应得到 -5',
    run: async (h) => {
      await h.click('-');
      let s = await h.state();
      h.note('after -', s);
      await h.click('5');
      s = await h.state();
      h.note('after - 5', s);
      await h.click('=');
      s = await h.state();
      h.note('after =', s);
      expectNear(s.current, -5, 1e-9, '-5');
    },
  },
  {
    name: 'R5.1 左括号后按 - 构成 (-5) 应为 -5',
    run: async (h) => {
      await h.clickMany(['(', '-', '5', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNear(s.current, -5, 1e-9, '(-5)');
    },
  },
  {
    name: 'R5.1 10 - (-3) 应为 13',
    run: async (h) => {
      await h.clickMany(['1', '0', '-', '(', '-', '3', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNear(s.current, 13, 1e-9, '10-(-3)');
    },
  },
  {
    name: 'R5.1 运算符后的负号 5×-3 应为 -15',
    run: async (h) => {
      await h.clickMany(['5', '×', '-', '3', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNear(s.current, -15, 1e-9, '5*(-3)');
    },
  },

  // ---------- R5.2 负号与幂/函数组合 ----------
  {
    name: 'R5.2 (-2)^2 = 4 与 2^-2 = 0.25',
    run: async (h) => {
      await h.clickMany(['(', '-', '2', ')', 'x^y', '2', '=']);
      let s = await h.state();
      h.note('(-2)^2', s);
      expectNear(s.current, 4, 1e-9, '(-2)^2');
      await h.clickMany(['AC', '2', 'x^y', '-', '2', '=']);
      s = await h.state();
      h.note('2^-2', s);
      expectNear(s.current, 0.25, 1e-9, '2^-2');
    },
  },
  {
    name: 'R5.2 -2^2 按常规约定应为 -4',
    run: async (h) => {
      await h.click('-');
      let s = await h.state();
      h.note('after -', s);
      await h.clickMany(['2', 'x^y', '2']);
      s = await h.state();
      h.note('after - 2^2', s);
      await h.click('=');
      s = await h.state();
      h.note('after =', s);
      expectNear(s.current, -4, 1e-9, '-2^2');
    },
  },
  {
    name: 'R5.2 函数参数中的负号 sin(-90) 应为 -1',
    run: async (h) => {
      await h.clickMany(['sin', '-', '9', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNear(s.current, -1, 1e-9, 'sin(-90)');
    },
  },

  // ---------- R6.1 复合/嵌套参数 ----------
  {
    name: 'R6.1 基线 √(2+2) 应为 2',
    run: async (h) => {
      await h.clickMany(['√', '2', '+', '2', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNear(s.current, 2, 1e-9, 'sqrt(2+2)');
    },
  },
  {
    name: 'R6.1 嵌套函数 √(√16) 应为 2',
    run: async (h) => {
      await h.clickMany(['√', '√', '1', '6', ')', ')']);
      let s = await h.state();
      h.note('input', s);
      await h.click('=');
      s = await h.state();
      h.note('result', s);
      expectNear(s.current, 2, 1e-9, 'sqrt(sqrt(16))');
    },
  },
  {
    name: 'R6.1 嵌套括号 √((2+2)×3) 应约为 3.4641016151',
    run: async (h) => {
      await h.clickMany(['√', '(', '2', '+', '2', ')', '×', '3', ')']);
      let s = await h.state();
      h.note('input', s);
      await h.click('=');
      s = await h.state();
      h.note('result', s);
      expectNear(s.current, Math.sqrt(12), 1e-6, 'sqrt((2+2)*3)');
    },
  },
  {
    name: 'R6.1 sin(30+cos(60)) 角度模式应约为 0.507538363',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', '+', 'cos', '6', '0', ')', ')']);
      let s = await h.state();
      h.note('input', s);
      await h.click('=');
      s = await h.state();
      h.note('result', s);
      const expected = Math.sin((30 + 0.5) * Math.PI / 180);
      expectNear(s.current, expected, 1e-6, 'sin(30+cos(60)) deg');
    },
  },
  {
    name: 'R6.1 嵌套函数 sin(cos(0)) 角度模式应约为 0.0174524064',
    run: async (h) => {
      await h.clickMany(['sin', 'cos', '0', ')', ')']);
      let s = await h.state();
      h.note('input', s);
      await h.click('=');
      s = await h.state();
      h.note('result', s);
      expectNear(s.current, Math.sin(1 * Math.PI / 180), 1e-6, 'sin(cos(0)) deg');
    },
  },
  {
    name: 'R6.1 单层括号复合参数 sin(30+60) 应为 1（基线对照）',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', '+', '6', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNear(s.current, 1, 1e-9, 'sin(30+60)');
    },
  },

  // ---------- R7.1 阶乘后缀语义 ----------
  {
    name: 'R7.1 先输入 5 再按 n! 应得到 120',
    run: async (h) => {
      await h.click('5');
      let s = await h.state();
      h.note('after 5', s);
      await h.click('n!');
      s = await h.state();
      h.note('after n!', s);
      await h.click('=');
      s = await h.state();
      h.note('after =', s);
      expectNear(s.current, 120, 1e-9, '5!（后缀交互）');
    },
  },
  {
    name: 'R7.1 0! = 1（输入 0 后按 n!）',
    run: async (h) => {
      await h.clickMany(['0', 'n!']);
      let s = await h.state();
      h.note('input', s);
      await h.click('=');
      s = await h.state();
      h.note('result', s);
      expectNear(s.current, 1, 1e-9, '0!（后缀交互）');
    },
  },
  {
    name: 'R7.1 3! = 6（输入 3 后按 n!）',
    run: async (h) => {
      await h.clickMany(['3', 'n!']);
      let s = await h.state();
      h.note('input', s);
      await h.click('=');
      s = await h.state();
      h.note('result', s);
      expectNear(s.current, 6, 1e-9, '3!（后缀交互）');
    },
  },
  {
    name: 'R7.1 对照：n! 按钮以函数形式 factorial(5) 得 120',
    run: async (h) => {
      await h.clickMany(['n!', '5', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      expectNear(s.current, 120, 1e-9, 'factorial(5) 前缀式');
    },
  },

  // ---------- R7.2 阶乘定义域 ----------
  {
    name: 'R7.2 负数阶乘应给出错误提示',
    run: async (h) => {
      await h.clickMany(['n!', '-', '5', ')']);
      let s = await h.state();
      h.note('input', s);
      await h.click('=');
      s = await h.state();
      h.note('result', s);
      expectError(s, 'factorial(-5)');
    },
  },
  {
    name: 'R7.2 非整数阶乘 2.5 与 3.5 应给出错误提示',
    run: async (h) => {
      await h.clickMany(['n!', '2', '.', '5', ')']);
      let s = await h.state();
      h.note('input 2.5', s);
      await h.click('=');
      s = await h.state();
      h.note('result 2.5', s);
      const first = s.current;
      await h.clickMany(['AC', 'n!', '3', '.', '5', ')', '=']);
      s = await h.state();
      h.note('result 3.5', s);
      assert.ok(
        isErrText({ current: first }) && isErrText(s),
        `非整数阶乘应报错，实际 2.5! -> "${first}"，3.5! -> "${s.current}"`
      );
    },
  },
  {
    name: 'R7.2 后缀交互下的负数阶乘 (-5) 后按 n! 不得返回任意数值',
    run: async (h) => {
      await h.clickMany(['(', '-', '5', ')']);
      let s = await h.state();
      h.note('operand', s);
      await h.click('n!');
      s = await h.state();
      h.note('after n!', s);
      await h.click('=');
      s = await h.state();
      h.note('result', s);
      assert.ok(
        !/120/.test(s.current),
        `-5 的阶乘不得返回 120 之类的任意数值，实际 "${s.current}"`
      );
      expectError(s, '(-5)! 后缀');
    },
  },
  {
    name: 'R7.2 后缀交互下的非整数阶乘 2.5 后按 n! 不得返回任意数值',
    run: async (h) => {
      await h.clickMany(['2', '.', '5']);
      let s = await h.state();
      h.note('operand', s);
      await h.click('n!');
      s = await h.state();
      h.note('after n!', s);
      await h.click('=');
      s = await h.state();
      h.note('result', s);
      expectError(s, '2.5! 后缀');
    },
  },

  // ---------- R7.3 阶乘溢出 ----------
  {
    name: 'R7.3 171! 溢出应给出错误提示而非 Infinity/任意数值',
    run: async (h) => {
      await h.clickMany(['n!', '1', '7', '1', ')']);
      let s = await h.state();
      h.note('input', s);
      await h.click('=');
      s = await h.state();
      h.note('result', s);
      assert.ok(!/Infinity|NaN/i.test(s.current), `不得显示 Infinity/NaN，实际 "${s.current}"`);
      expectError(s, '171!');
    },
  },
  {
    name: 'R7.3 后缀交互下的 171! 溢出与 170! 边界',
    run: async (h) => {
      await h.clickMany(['1', '7', '1']);
      let s = await h.state();
      h.note('operand', s);
      await h.click('n!');
      s = await h.state();
      h.note('after n!', s);
      await h.click('=');
      s = await h.state();
      h.note('result 171', s);
      assert.ok(!/Infinity|NaN/i.test(s.current), `不得显示 Infinity/NaN，实际 "${s.current}"`);
      expectError(s, '171! 后缀');
    },
  },
  {
    name: 'R7.3 170! 应显示有限数值（边界内可表示）',
    run: async (h) => {
      await h.clickMany(['n!', '1', '7', '0', ')', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.ok(!isErrText(s), `170! 在可表示范围内，不应报错，实际 "${s.current}"`);
      const v = parseFloat(s.current);
      h.note('parsed', v);
      assert.ok(Number.isFinite(v) && v > 1e306, `170! 应约为 7.257e306，实际 "${s.current}"`);
    },
  },
];
