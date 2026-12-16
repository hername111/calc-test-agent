const assert = require('node:assert/strict');

function approx(actualText, expected, label) {
  const a = Number(actualText);
  assert.ok(Number.isFinite(a), `${label}: 期望≈${expected}，实际显示 "${actualText}"`);
  assert.ok(Math.abs(a - expected) <= 1e-8, `${label}: 期望≈${expected}，实际显示 "${actualText}"`);
}

module.exports = [
  {
    name: 'R3.1 角度模式 sin/cos/tan 基本求值',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', ')', '=']);
      let s = await h.state();
      h.note('sin(30) deg', s);
      approx(s.current, 0.5, 'sin(30) 角度模式');

      await h.click('AC');
      await h.clickMany(['cos', '6', '0', ')', '=']);
      s = await h.state();
      h.note('cos(60) deg', s);
      approx(s.current, 0.5, 'cos(60) 角度模式');

      await h.click('AC');
      await h.clickMany(['tan', '4', '5', ')', '=']);
      s = await h.state();
      h.note('tan(45) deg', s);
      approx(s.current, 1, 'tan(45) 角度模式');
    },
  },
  {
    name: 'R3.1 弧度模式三角函数',
    run: async (h) => {
      await h.click('切换到弧度模式');
      let s = await h.state();
      h.note('切换后模式指示', s.mode);
      await h.clickMany(['sin', '3', '0', ')', '=']);
      s = await h.state();
      h.note('sin(30) rad', s);
      approx(s.current, -0.9880316241, 'sin(30) 弧度模式');

      await h.click('AC');
      await h.clickMany(['tan', '4', '5', ')', '=']);
      s = await h.state();
      h.note('tan(45) rad', s);
      approx(s.current, 1.6197751905, 'tan(45) 弧度模式');
    },
  },
  {
    name: 'R3.1 log / ln / √ 求值',
    run: async (h) => {
      await h.clickMany(['log', '1', '0', '0', ')', '=']);
      let s = await h.state();
      h.note('log(100)', s);
      approx(s.current, 2, 'log(100)');

      await h.click('AC');
      await h.clickMany(['ln', 'e', ')', '=']);
      s = await h.state();
      h.note('ln(e)', s);
      approx(s.current, 1, 'ln(e)');

      await h.click('AC');
      await h.clickMany(['√', '9', ')', '=']);
      s = await h.state();
      h.note('√9', s);
      approx(s.current, 3, '√9');

      await h.click('AC');
      await h.clickMany(['√', '2', ')', '=']);
      s = await h.state();
      h.note('√2', s);
      approx(s.current, 1.4142135624, '√2');
    },
  },
  {
    name: 'R3.1 |x| 绝对值求值',
    run: async (h) => {
      await h.clickMany(['|x|', '5', ')', '=']);
      let s = await h.state();
      h.note('|5|', s);
      approx(s.current, 5, '|5|');

      await h.click('AC');
      await h.clickMany(['|x|', '2', '-', '9', ')', '=']);
      s = await h.state();
      h.note('|2-9|', s);
      approx(s.current, 7, '|2-9|');
    },
  },
  {
    name: 'R3.1 边界输入 sin(0)/cos(0)/√0/log(1)',
    run: async (h) => {
      await h.clickMany(['sin', '0', ')', '=']);
      let s = await h.state();
      h.note('sin(0)', s);
      approx(s.current, 0, 'sin(0)');

      await h.click('AC');
      await h.clickMany(['cos', '0', ')', '=']);
      s = await h.state();
      h.note('cos(0)', s);
      approx(s.current, 1, 'cos(0)');

      await h.click('AC');
      await h.clickMany(['√', '0', ')', '=']);
      s = await h.state();
      h.note('√0', s);
      approx(s.current, 0, '√0');

      await h.click('AC');
      await h.clickMany(['log', '1', ')', '=']);
      s = await h.state();
      h.note('log(1)', s);
      approx(s.current, 0, 'log(1)');
    },
  },
  {
    name: 'R3.1 cos(180°) = -1 与 sin(180°) 观察',
    run: async (h) => {
      await h.clickMany(['cos', '1', '8', '0', ')', '=']);
      let s = await h.state();
      h.note('cos(180) deg', s);
      approx(s.current, -1, 'cos(180)');

      await h.click('AC');
      await h.clickMany(['sin', '1', '8', '0', ')', '=']);
      s = await h.state();
      h.note('sin(180) deg (仅观察)', s);
      assert.ok(true);
    },
  },
  {
    name: 'R3.2 函数按钮产生函数名与左括号并可补右括号求值',
    run: async (h) => {
      const cases = [
        ['sin', /^sin\($/i, ['3', '0'], 0.5],
        ['log', /^log\($/i, ['1', '0'], 1],
        ['√', /^(sqrt|√)\($/i, ['4'], 2],
        ['|x|', /^(abs|\|x\|)\($/i, ['6'], 6],
      ];
      for (const [label, pattern, argKeys, expected] of cases) {
        await h.click('AC');
        await h.click(label);
        let s = await h.state();
        h.note(`按下 ${label} 后 current`, s.current);
        assert.match(s.current, pattern, `按下 ${label} 后 current 应为函数名加左括号，实际 "${s.current}"`);
        await h.clickMany([...argKeys, ')', '=']);
        s = await h.state();
        h.note(`${label}(${argKeys.join('')}) 结果`, s);
        approx(s.current, expected, `${label} 求值`);
      }
    },
  },
  {
    name: 'R3.3 角度/弧度切换更新指示并影响其后三角函数',
    run: async (h) => {
      let s = await h.state();
      h.note('初始模式指示', s.mode);
      assert.match(s.mode, /角度/, '初始应为角度模式');

      await h.click('切换到弧度模式');
      s = await h.state();
      h.note('切换后模式指示', s.mode);
      assert.match(s.mode, /弧度/, '切换后应显示弧度模式');

      await h.clickMany(['sin', '9', '0', ')', '=']);
      s = await h.state();
      h.note('弧度模式下 sin(90)', s);
      approx(s.current, 0.8939966636, '弧度模式 sin(90)');

      await h.click('切换到角度模式');
      s = await h.state();
      h.note('切回角度模式指示', s.mode);
      assert.match(s.mode, /角度/, '切回后应显示角度模式');

      await h.click('AC');
      await h.clickMany(['sin', '9', '0', ')', '=']);
      s = await h.state();
      h.note('角度模式下 sin(90)', s);
      approx(s.current, 1, '角度模式 sin(90)');
    },
  },
  {
    name: 'R3.3 切换模式后按 AC 不丢失当前模式',
    run: async (h) => {
      await h.click('切换到弧度模式');
      await h.click('AC');
      let s = await h.state();
      h.note('AC 后模式指示', s.mode);
      assert.match(s.mode, /弧度/, 'AC 后仍应为弧度模式指示');
      await h.clickMany(['cos', '0', ')', '=']);
      s = await h.state();
      h.note('rad 模式 cos(0)', s);
      approx(s.current, 1, 'rad cos(0)');
    },
  },
  {
    name: 'R5.1 表达式开头按 - 应得到负号（-5）',
    run: async (h) => {
      await h.click('-');
      let s = await h.state();
      h.note('开头按 - 后', s);
      await h.clickMany(['5']);
      s = await h.state();
      h.note('再按 5 后', s);
      assert.equal(s.current, '-5', `开头按 - 再输入 5，current 应为 -5，实际 "${s.current}"`);
      await h.click('=');
      s = await h.state();
      h.note('-5 求值', s);
      approx(s.current, -5, '-5');
    },
  },
  {
    name: 'R5.1 开头负号参与运算（-5+3 应为 -2）',
    run: async (h) => {
      await h.clickMany(['-', '5', '+', '3', '=']);
      const s = await h.state();
      h.note('-5+3', s);
      approx(s.current, -2, '-5+3');
    },
  },
  {
    name: 'R5.1 键盘 - 起首负号（-7 应为 -7）',
    run: async (h) => {
      await h.typeKeys('-7');
      let s = await h.state();
      h.note('键盘输入 -7 后', s);
      await h.pressKey('Enter');
      s = await h.state();
      h.note('键盘 -7 求值', s);
      approx(s.current, -7, '键盘 -7');
    },
  },
  {
    name: 'R5.1 起始负号与幂组合 -3^2 应为 -9',
    run: async (h) => {
      await h.clickMany(['-', '3', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('-3^2', s);
      approx(s.current, -9, '-3^2');
    },
  },
  {
    name: 'R5.1 运算符后与左括号后的负号',
    run: async (h) => {
      // 10 - (-3) = 13
      await h.clickMany(['1', '0', '-', '(', '-', '3', ')', '=']);
      let s = await h.state();
      h.note('10 - (-3)', s);
      approx(s.current, 13, '10 - (-3)');

      // 10 × -3 = -30
      await h.click('AC');
      await h.clickMany(['1', '0', '×', '-', '3', '=']);
      s = await h.state();
      h.note('10 × -3', s);
      approx(s.current, -30, '10 × -3');

      // (-5) = -5
      await h.click('AC');
      await h.clickMany(['(', '-', '5', ')', '=']);
      s = await h.state();
      h.note('(-5)', s);
      approx(s.current, -5, '(-5)');

      // 7 + (-2) = 5
      await h.click('AC');
      await h.clickMany(['7', '+', '(', '-', '2', ')', '=']);
      s = await h.state();
      h.note('7 + (-2)', s);
      approx(s.current, 5, '7 + (-2)');
    },
  },
  {
    name: 'R5.2 负号与幂运算：(-3)^2 与 2^-3',
    run: async (h) => {
      await h.clickMany(['(', '-', '3', ')', 'x^y', '2', '=']);
      let s = await h.state();
      h.note('(-3)^2', s);
      approx(s.current, 9, '(-3)^2');

      await h.click('AC');
      await h.clickMany(['2', 'x^y', '-', '3', '=']);
      s = await h.state();
      h.note('2^-3', s);
      approx(s.current, 0.125, '2^-3');
    },
  },
  {
    name: 'R5.2 幂优先于减法：0-3^2 = -9',
    run: async (h) => {
      await h.clickMany(['0', '-', '3', 'x^y', '2', '=']);
      const s = await h.state();
      h.note('0-3^2', s);
      approx(s.current, -9, '0-3^2');
    },
  },
  {
    name: 'R5.2 函数参数中的负号 sin(-30) 与 |x| 输入 -5',
    run: async (h) => {
      await h.clickMany(['sin', '-', '3', '0', ')', '=']);
      let s = await h.state();
      h.note('sin(-30) deg', s);
      approx(s.current, -0.5, 'sin(-30)');

      await h.click('AC');
      await h.clickMany(['|x|', '-', '5', ')', '=']);
      s = await h.state();
      h.note('|-5|', s);
      approx(s.current, 5, '|-5|');
    },
  },
  {
    name: 'R6.1 函数参数为简单表达式 sin(30+15) 与 log(2+8)',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', '+', '1', '5', ')', '=']);
      let s = await h.state();
      h.note('sin(30+15)', s);
      approx(s.current, 0.7071067812, 'sin(30+15)');

      await h.click('AC');
      await h.clickMany(['log', '2', '+', '8', ')', '=']);
      s = await h.state();
      h.note('log(2+8)', s);
      approx(s.current, 1, 'log(2+8)');

      await h.click('AC');
      await h.clickMany(['√', '2', '×', '8', ')', '=']);
      s = await h.state();
      h.note('√(2×8)', s);
      approx(s.current, 4, '√(2×8)');
    },
  },
  {
    name: 'R6.1 嵌套函数参数 sin(30+cos(60))',
    run: async (h) => {
      await h.clickMany(['sin', '3', '0', '+', 'cos', '6', '0', ')', ')', '=']);
      const s = await h.state();
      h.note('sin(30+cos(60))', s);
      approx(s.current, 0.507538363, 'sin(30+cos(60))');
    },
  },
  {
    name: 'R6.1 嵌套开方 √(√16)',
    run: async (h) => {
      await h.clickMany(['√', '√', '1', '6', ')', ')', '=']);
      const s = await h.state();
      h.note('√(√16)', s);
      approx(s.current, 2, '√(√16)');
    },
  },
  {
    name: 'R6.1 参数含嵌套括号 √((2+2)×3)',
    run: async (h) => {
      await h.clickMany(['√', '(', '2', '+', '2', ')', '×', '3', ')', '=']);
      const s = await h.state();
      h.note('√((2+2)×3)', s);
      approx(s.current, 3.4641016151, '√((2+2)×3)');
    },
  },
  {
    name: 'R6.1 嵌套函数 log(abs(2-9))',
    run: async (h) => {
      await h.clickMany(['log', '|x|', '2', '-', '9', ')', ')', '=']);
      const s = await h.state();
      h.note('log(abs(2-9))', s);
      approx(s.current, Math.log10(7), 'log(abs(2-9))');
    },
  },
  {
    name: 'R7.1 后缀阶乘：输入 5 再按 n! 应为 120',
    run: async (h) => {
      await h.click('5');
      let s = await h.state();
      h.note('输入 5', s.current);
      await h.click('n!');
      s = await h.state();
      h.note('按 n! 后 current', s.current);
      await h.click('=');
      s = await h.state();
      h.note('5! 结果', s);
      assert.equal(s.current, '120', `5 后按 n! 再按 = 应为 120，实际 "${s.current}"`);
    },
  },
  {
    name: 'R7.1 后缀阶乘：0! = 1',
    run: async (h) => {
      await h.click('0');
      await h.click('n!');
      let s = await h.state();
      h.note('0 后按 n! 显示', s.current);
      await h.click('=');
      s = await h.state();
      h.note('0! 结果', s);
      assert.equal(s.current, '1', `0 后按 n! 再按 = 应为 1，实际 "${s.current}"`);
    },
  },
  {
    name: 'R7.1 后缀阶乘：输入 4 再按 n! 应为 24',
    run: async (h) => {
      await h.click('4');
      await h.click('n!');
      let s = await h.state();
      h.note('4 后按 n! 显示', s.current);
      await h.click('=');
      s = await h.state();
      h.note('4! 结果', s);
      assert.equal(s.current, '24', `4 后按 n! 再按 = 应为 24，实际 "${s.current}"`);
    },
  },
  {
    name: 'R7.1 n! 按钮当前交互行为记录（前缀形式）',
    run: async (h) => {
      await h.click('n!');
      let s = await h.state();
      h.note('按 n! 后 current', s.current);
      await h.clickMany(['5', ')', '=']);
      s = await h.state();
      h.note('n! 5 ) =', s);
      approx(s.current, 120, '前缀形式 factorial(5)');
    },
  },
  {
    name: 'R7.2 阶乘非整数输入应报错（2.5!）',
    run: async (h) => {
      await h.clickMany(['n!', '2', '.', '5', ')', '=']);
      const s = await h.state();
      h.note('2.5 的阶乘结果', s);
      assert.equal(s.current, '错误', `非整数阶乘应给出错误提示，实际 "${s.current}"`);
    },
  },
  {
    name: 'R7.2 阶乘非整数输入应报错（3.7!）',
    run: async (h) => {
      await h.clickMany(['n!', '3', '.', '7', ')', '=']);
      const s = await h.state();
      h.note('3.7 的阶乘结果', s);
      assert.equal(s.current, '错误', `非整数阶乘应给出错误提示，实际 "${s.current}"`);
    },
  },
  {
    name: 'R7.2 阶乘负数输入应报错（-1!）',
    run: async (h) => {
      await h.clickMany(['n!', '-', '1', ')', '=']);
      const s = await h.state();
      h.note('-1 的阶乘结果', s);
      assert.equal(s.current, '错误', `负数阶乘应给出错误提示，实际 "${s.current}"`);
    },
  },
  {
    name: 'R7.3 阶乘溢出应报错（171!）',
    run: async (h) => {
      await h.clickMany(['n!', '1', '7', '1', ')', '=']);
      const s = await h.state();
      h.note('171! 结果', s);
      assert.equal(s.current, '错误', `171! 溢出应给出错误提示，实际 "${s.current}"`);
    },
  },
  {
    name: 'R7.3 阶乘溢出 500! 不得显示 Infinity/NaN',
    run: async (h) => {
      await h.clickMany(['n!', '5', '0', '0', ')', '=']);
      const s = await h.state();
      h.note('500! 结果', s);
      assert.ok(!/Infinity|NaN/i.test(s.current), `不得显示 Infinity/NaN，实际 "${s.current}"`);
      assert.equal(s.current, '错误', `500! 溢出应给出错误提示，实际 "${s.current}"`);
    },
  },
];
