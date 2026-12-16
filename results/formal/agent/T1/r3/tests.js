const assert = require('node:assert/strict');

async function press(h, seq, label) {
  await h.clickMany(seq);
  const s = await h.state();
  h.note(label || ('state after ' + seq.join(' ')), s);
  return s;
}

module.exports = [
  // ================= R2.1 运算符优先级与结合性 =================
  {
    name: 'R2.1 乘除优先于加减: 2 + 3 × 4 = 14',
    run: async (h) => {
      const s = await press(h, ['2', '+', '3', '×', '4', '='], '2+3×4');
      assert.equal(s.current, '14');
    },
  },
  {
    name: 'R2.1 混合优先级: 2 + 3 × 4 - 6 ÷ 3 = 12',
    run: async (h) => {
      const s = await press(h, ['2', '+', '3', '×', '4', '-', '6', '÷', '3', '='], 'mixed');
      assert.equal(s.current, '12');
    },
  },
  {
    name: 'R2.1 减法左结合: 10 - 3 - 2 = 5',
    run: async (h) => {
      const s = await press(h, ['1', '0', '-', '3', '-', '2', '='], '10-3-2');
      assert.equal(s.current, '5');
    },
  },
  {
    name: 'R2.1 除法左结合: 8 ÷ 4 ÷ 2 = 1',
    run: async (h) => {
      const s = await press(h, ['8', '÷', '4', '÷', '2', '='], '8÷4÷2');
      assert.equal(s.current, '1');
    },
  },
  {
    name: 'R2.1 幂右结合: 2 x^y 3 x^y 2 = 512',
    run: async (h) => {
      const s = await press(h, ['2', 'x^y', '3', 'x^y', '2', '='], '2^3^2');
      assert.equal(s.current, '512');
    },
  },
  {
    name: 'R2.1 幂优先于乘: 2 × 3 x^y 2 = 18',
    run: async (h) => {
      const s = await press(h, ['2', '×', '3', 'x^y', '2', '='], '2×3^2');
      assert.equal(s.current, '18');
    },
  },
  {
    name: 'R2.1 幂优先于加: 1 + 2 x^y 3 = 9',
    run: async (h) => {
      const s = await press(h, ['1', '+', '2', 'x^y', '3', '='], '1+2^3');
      assert.equal(s.current, '9');
    },
  },
  {
    name: 'R2.1 小数加法: 0.1 + 0.2 = 0.3',
    run: async (h) => {
      const s = await press(h, ['0', '.', '1', '+', '0', '.', '2', '='], '0.1+0.2');
      assert.equal(s.current, '0.3');
    },
  },

  // ================= R2.3 括号与嵌套括号 =================
  {
    name: 'R2.3 括号改变优先级: (2 + 3) × 4 = 20',
    run: async (h) => {
      const s = await press(h, ['(', '2', '+', '3', ')', '×', '4', '='], '(2+3)×4');
      assert.equal(s.current, '20');
    },
  },
  {
    name: 'R2.3 嵌套括号: ((2 + 3) × 4) = 20',
    run: async (h) => {
      const s = await press(h, ['(', '(', '2', '+', '3', ')', '×', '4', ')', '='], '((2+3)×4)');
      assert.equal(s.current, '20');
    },
  },
  {
    name: 'R2.3 深层嵌套: 2 × (3 + (4 - 1)) = 12',
    run: async (h) => {
      const s = await press(h, ['2', '×', '(', '3', '+', '(', '4', '-', '1', ')', ')', '='], '2×(3+(4-1))');
      assert.equal(s.current, '12');
    },
  },
  {
    name: 'R2.3 括号内幂: (2 x^y 3) x^y 2 = 64',
    run: async (h) => {
      const s = await press(h, ['(', '2', 'x^y', '3', ')', 'x^y', '2', '='], '(2^3)^2');
      assert.equal(s.current, '64');
    },
  },
  {
    name: 'R2.3 括号优先于幂: 2 x^y (1 + 2) = 8',
    run: async (h) => {
      const s = await press(h, ['2', 'x^y', '(', '1', '+', '2', ')', '='], '2^(1+2)');
      assert.equal(s.current, '8');
    },
  },
  {
    name: 'R2.3 多重括号混合运算: (2 + 3) × (4 - 1) = 15',
    run: async (h) => {
      const s = await press(h, ['(', '2', '+', '3', ')', '×', '(', '4', '-', '1', ')', '='], '(2+3)×(4-1)');
      assert.equal(s.current, '15');
    },
  },

  // ================= R2.2 连续运算 =================
  {
    name: 'R2.2 结果后继续加法: 2 + 3 = 后 + 4 = 应得 9',
    run: async (h) => {
      let s = await press(h, ['2', '+', '3', '='], 'step1 2+3');
      assert.equal(s.current, '5');
      s = await press(h, ['+', '4', '='], 'step2 +4');
      assert.equal(s.current, '9', '连续运算结果应为 9，实际 ' + JSON.stringify(s.current) + ' history=' + JSON.stringify(s.history));
    },
  },
  {
    name: 'R2.2 结果后继续乘法: 10 ÷ 4 = 后 × 2 = 应得 5',
    run: async (h) => {
      let s = await press(h, ['1', '0', '÷', '4', '='], 'step1 10÷4');
      assert.equal(s.current, '2.5');
      s = await press(h, ['×', '2', '='], 'step2 ×2');
      assert.equal(s.current, '5', '连续乘法结果应为 5，实际 ' + JSON.stringify(s.current) + ' history=' + JSON.stringify(s.history));
    },
  },
  {
    name: 'R2.2 结果后继续减法: 2 + 3 = 后 - 1 = 应得 4',
    run: async (h) => {
      let s = await press(h, ['2', '+', '3', '='], 'step1');
      assert.equal(s.current, '5');
      s = await press(h, ['-', '1', '='], 'step2 -1');
      assert.equal(s.current, '4', '连续减法结果应为 4，实际 ' + JSON.stringify(s.current) + ' history=' + JSON.stringify(s.history));
    },
  },
  {
    name: 'R2.2 结果后继续除幂: 2 x^y 3 = 后 ÷ 4 = 应得 2',
    run: async (h) => {
      let s = await press(h, ['2', 'x^y', '3', '='], 'step1 2^3');
      assert.equal(s.current, '8');
      s = await press(h, ['÷', '4', '='], 'step2 ÷4');
      assert.equal(s.current, '2', '连续除法结果应为 2，实际 ' + JSON.stringify(s.current) + ' history=' + JSON.stringify(s.history));
    },
  },
  {
    name: 'R2.2 结果后与常数连续运算: 2 + 3 = 后 × π = 应得 15.7079632679',
    run: async (h) => {
      let s = await press(h, ['2', '+', '3', '='], 'step1');
      assert.equal(s.current, '5');
      s = await press(h, ['×', 'π', '='], 'step2 ×π');
      assert.equal(s.current, '15.7079632679', '连续运算结果应为 15.7079632679，实际 ' + JSON.stringify(s.current) + ' history=' + JSON.stringify(s.history));
    },
  },
  {
    name: 'R2.2 连续多步: 1 + 1 = 后 + 1 = 后 + 1 = 应得 4',
    run: async (h) => {
      let s = await press(h, ['1', '+', '1', '='], 'step1');
      assert.equal(s.current, '2');
      s = await press(h, ['+', '1', '='], 'step2');
      assert.equal(s.current, '3', '第二步应为 3，实际 ' + JSON.stringify(s.current));
      s = await press(h, ['+', '1', '='], 'step3');
      assert.equal(s.current, '4', '第三步应为 4，实际 ' + JSON.stringify(s.current));
    },
  },
  {
    name: 'R2.2 对照组(重新输入完整表达式): AC 后 5 + 4 = 得 9',
    run: async (h) => {
      let s = await press(h, ['2', '+', '3', '='], 'step1 2+3');
      assert.equal(s.current, '5');
      s = await press(h, ['AC', '5', '+', '4', '='], 'step2 fresh 5+4');
      assert.equal(s.current, '9');
    },
  },

  // ================= R2.4 结果后再次按等号 =================
  {
    name: 'R2.4 普通结果重复等号: 2 + 3 = = = 保持 5',
    run: async (h) => {
      let s = await press(h, ['2', '+', '3', '='], 'step1');
      assert.equal(s.current, '5');
      s = await press(h, ['='], 'step2 =');
      assert.equal(s.current, '5', '第二次按 = 应保持 5，实际 ' + JSON.stringify(s.current));
      s = await press(h, ['='], 'step3 =');
      assert.equal(s.current, '5', '第三次按 = 应保持 5，实际 ' + JSON.stringify(s.current));
    },
  },
  {
    name: 'R2.4 负数结果重复等号: 3 - 5 = = 保持 -2',
    run: async (h) => {
      let s = await press(h, ['3', '-', '5', '='], 'step1 3-5');
      assert.equal(s.current, '-2');
      s = await press(h, ['='], 'step2 =');
      assert.equal(s.current, '-2', '再次按 = 应保持 -2，实际 ' + JSON.stringify(s.current));
    },
  },
  {
    name: 'R2.4 科学计数法结果重复等号: 9999999999999999 = =',
    run: async (h) => {
      let s = await press(h, ['9', '9', '9', '9', '9', '9', '9', '9', '9', '9', '9', '9', '9', '9', '9', '9', '='], 'step1 big');
      const first = s.current;
      h.note('after first =', s);
      s = await press(h, ['='], 'step2 = again');
      assert.equal(s.current, first, '科学计数法结果再次按 = 应保持 ' + first + '，实际 ' + JSON.stringify(s.current) + ' history=' + JSON.stringify(s.history));
    },
  },
  {
    name: 'R2.4 幂产生的科学计数法结果重复等号: 10 x^y 20 = =',
    run: async (h) => {
      let s = await press(h, ['1', '0', 'x^y', '2', '0', '='], 'step1 10^20');
      const first = s.current;
      h.note('after first =', s);
      s = await press(h, ['='], 'step2 = again');
      assert.equal(s.current, first, '再次按 = 应保持 ' + first + '，实际 ' + JSON.stringify(s.current) + ' history=' + JSON.stringify(s.history));
    },
  },
  {
    name: 'R2.4 极小数科学计数法结果重复等号: 1 ÷ 1000000000000 = =',
    run: async (h) => {
      let s = await press(h, ['1', '÷', '1', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '='], 'step1 1÷1e12');
      const first = s.current;
      h.note('after first =', s);
      s = await press(h, ['='], 'step2 = again');
      assert.equal(s.current, first, '再次按 = 应保持 ' + first + '，实际 ' + JSON.stringify(s.current) + ' history=' + JSON.stringify(s.history));
    },
  },
  {
    name: 'R2.4 π 结果重复等号: π = =',
    run: async (h) => {
      let s = await press(h, ['π', '='], 'step1 π=');
      const first = s.current;
      h.note('after first =', s);
      s = await press(h, ['='], 'step2 = again');
      assert.equal(s.current, first, '再次按 = 应保持 ' + first + '，实际 ' + JSON.stringify(s.current));
    },
  },

  // ================= R4.1 隐式乘法 =================
  {
    name: 'R4.1 对照组: 2 × π = 6.2831853072',
    run: async (h) => {
      const s = await press(h, ['2', '×', 'π', '='], '2×π');
      assert.equal(s.current, '6.2831853072');
    },
  },
  {
    name: 'R4.1 数字与常数相邻: 2π 应为 6.2831853072',
    run: async (h) => {
      const s = await press(h, ['2', 'π', '='], '2π');
      assert.equal(s.current, '6.2831853072', '2π 应等于 2×π=6.2831853072，实际 ' + JSON.stringify(s.current) + ' history=' + JSON.stringify(s.history));
    },
  },
  {
    name: 'R4.1 表达式中间的数字与常数相邻: 1 + 2π 应为 7.2831853072',
    run: async (h) => {
      const s = await press(h, ['1', '+', '2', 'π', '='], '1+2π');
      assert.equal(s.current, '7.2831853072', '1+2π 应等于 7.2831853072，实际 ' + JSON.stringify(s.current));
    },
  },
  {
    name: 'R4.1 数字与 e 相邻: 2e 应为 5.4365636569',
    run: async (h) => {
      const s = await press(h, ['2', 'e', '='], '2e');
      assert.equal(s.current, '5.4365636569', '2e 应等于 2×e=5.4365636569，实际 ' + JSON.stringify(s.current));
    },
  },
  {
    name: 'R4.1 数字与括号相邻: 2(3+1) 应为 8',
    run: async (h) => {
      const s = await press(h, ['2', '(', '3', '+', '1', ')', '='], '2(3+1)');
      assert.equal(s.current, '8', '2(3+1) 应等于 8，实际 ' + JSON.stringify(s.current) + ' history=' + JSON.stringify(s.history));
    },
  },
  {
    name: 'R4.1 表达式中间的隐式乘法: 3 + 2(4) 应为 11',
    run: async (h) => {
      const s = await press(h, ['3', '+', '2', '(', '4', ')', '='], '3+2(4)');
      assert.equal(s.current, '11', '3+2(4) 应等于 11，实际 ' + JSON.stringify(s.current) + ' history=' + JSON.stringify(s.history));
    },
  },
  {
    name: 'R4.1 对照组: 2 × (3 + 1) = 8',
    run: async (h) => {
      const s = await press(h, ['2', '×', '(', '3', '+', '1', ')', '='], '2×(3+1)');
      assert.equal(s.current, '8');
    },
  },
  {
    name: 'R4.1 数字与函数相邻: 2sin(30) 应为 1',
    run: async (h) => {
      const s = await press(h, ['2', 'sin', '3', '0', ')', '='], '2sin(30)');
      assert.equal(s.current, '1', '2sin(30) 应等于 2×0.5=1，实际 ' + JSON.stringify(s.current) + ' history=' + JSON.stringify(s.history));
    },
  },
  {
    name: 'R4.1 对照组: 2 × sin(30) = 1',
    run: async (h) => {
      const s = await press(h, ['2', '×', 'sin', '3', '0', ')', '='], '2×sin(30)');
      assert.equal(s.current, '1');
    },
  },
  {
    name: 'R4.1 数字与根号相邻: 5√9 应为 15',
    run: async (h) => {
      const s = await press(h, ['5', '√', '9', ')', '='], '5√9');
      assert.equal(s.current, '15', '5√9 应等于 5×3=15，实际 ' + JSON.stringify(s.current) + ' history=' + JSON.stringify(s.history));
    },
  },
  {
    name: 'R4.1 对照组: 5 × √9 = 15',
    run: async (h) => {
      const s = await press(h, ['5', '×', '√', '9', ')', '='], '5×√(9)');
      assert.equal(s.current, '15');
    },
  },
  {
    name: 'R4.1 括号与括号相邻: (2+3)(4-1) 应为 15',
    run: async (h) => {
      const s = await press(h, ['(', '2', '+', '3', ')', '(', '4', '-', '1', ')', '='], '(2+3)(4-1)');
      assert.equal(s.current, '15', '(2+3)(4-1) 应等于 15，实际 ' + JSON.stringify(s.current) + ' history=' + JSON.stringify(s.history));
    },
  },
  {
    name: 'R4.1 常数与括号相邻: π(2) 应为 6.2831853072',
    run: async (h) => {
      const s = await press(h, ['π', '(', '2', ')', '='], 'π(2)');
      assert.equal(s.current, '6.2831853072', 'π(2) 应等于 6.2831853072，实际 ' + JSON.stringify(s.current));
    },
  },
];
