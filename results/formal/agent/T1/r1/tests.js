const assert = require('node:assert/strict');

async function calc(h, labels) {
  await h.clickMany(labels);
  const s = await h.state();
  h.note('after[' + labels.join('') + ']', s);
  return s;
}

module.exports = [
  // ---------- R2.1 优先级与结合性 ----------
  {
    name: 'R2.1 乘法优先于加法 2+3×4',
    run: async (h) => {
      const s = await calc(h, ['2', '+', '3', '×', '4', '=']);
      assert.equal(s.current, '14');
    },
  },
  {
    name: 'R2.1 乘加混合 2×3+4×5',
    run: async (h) => {
      const s = await calc(h, ['2', '×', '3', '+', '4', '×', '5', '=']);
      assert.equal(s.current, '26');
    },
  },
  {
    name: 'R2.1 减法左结合 10-3-2',
    run: async (h) => {
      const s = await calc(h, ['1', '0', '-', '3', '-', '2', '=']);
      assert.equal(s.current, '5');
    },
  },
  {
    name: 'R2.1 除法左结合 8÷4÷2',
    run: async (h) => {
      const s = await calc(h, ['8', '÷', '4', '÷', '2', '=']);
      assert.equal(s.current, '1');
    },
  },
  {
    name: 'R2.1 幂优先于加法 2^3+1',
    run: async (h) => {
      const s = await calc(h, ['2', 'x^y', '3', '+', '1', '=']);
      assert.equal(s.current, '9');
    },
  },
  {
    name: 'R2.1 幂优先于乘法 1+2×3^2',
    run: async (h) => {
      const s = await calc(h, ['1', '+', '2', '×', '3', 'x^y', '2', '=']);
      assert.equal(s.current, '19');
    },
  },
  {
    name: 'R2.1 幂右结合 2^3^2',
    run: async (h) => {
      const s = await calc(h, ['2', 'x^y', '3', 'x^y', '2', '=']);
      assert.equal(s.current, '512');
    },
  },
  {
    name: 'R2.1 幂高于乘法 2^3×2',
    run: async (h) => {
      const s = await calc(h, ['2', 'x^y', '3', '×', '2', '=']);
      assert.equal(s.current, '16');
    },
  },
  {
    name: 'R2.1 长链混合优先级 1+2×3-4÷2+2^3',
    run: async (h) => {
      const s = await calc(h, ['1', '+', '2', '×', '3', '-', '4', '÷', '2', '+', '2', 'x^y', '3', '=']);
      assert.equal(s.current, '13');
    },
  },

  // ---------- R2.3 括号与嵌套括号 ----------
  {
    name: 'R2.3 括号改变优先级 (2+3)×4',
    run: async (h) => {
      const s = await calc(h, ['(', '2', '+', '3', ')', '×', '4', '=']);
      assert.equal(s.current, '20');
    },
  },
  {
    name: 'R2.3 嵌套括号 ((2+3)×(4-1))',
    run: async (h) => {
      const s = await calc(h, ['(', '(', '2', '+', '3', ')', '×', '(', '4', '-', '1', ')', ')', '=']);
      assert.equal(s.current, '15');
    },
  },
  {
    name: 'R2.3 右侧嵌套 2×(3+(4-1))',
    run: async (h) => {
      const s = await calc(h, ['2', '×', '(', '3', '+', '(', '4', '-', '1', ')', ')', '=']);
      assert.equal(s.current, '12');
    },
  },
  {
    name: 'R2.3 多组括号配对 (1+2)×(3+4)÷7',
    run: async (h) => {
      const s = await calc(h, ['(', '1', '+', '2', ')', '×', '(', '3', '+', '4', ')', '÷', '7', '=']);
      assert.equal(s.current, '3');
    },
  },
  {
    name: 'R2.3 括号包裹除数 (10+2)÷(3+1)',
    run: async (h) => {
      const s = await calc(h, ['(', '1', '0', '+', '2', ')', '÷', '(', '3', '+', '1', ')', '=']);
      assert.equal(s.current, '3');
    },
  },
  {
    name: 'R2.3 括号与左结合 1÷(2+3)×5',
    run: async (h) => {
      const s = await calc(h, ['1', '÷', '(', '2', '+', '3', ')', '×', '5', '=']);
      assert.equal(s.current, '1');
    },
  },
  {
    name: 'R2.3 括号不匹配应报错 2×(3+4',
    run: async (h) => {
      const s = await calc(h, ['2', '×', '(', '3', '+', '4', '=']);
      assert.equal(s.current, '错误');
    },
  },

  // ---------- R2.2 连续运算 ----------
  {
    name: 'R2.2 结果后继续加法 2+3= 然后 +4=',
    run: async (h) => {
      let s = await calc(h, ['2', '+', '3', '=']);
      assert.equal(s.current, '5');
      s = await calc(h, ['+']);
      s = await calc(h, ['4']);
      s = await calc(h, ['=']);
      assert.equal(s.current, '9');
    },
  },
  {
    name: 'R2.2 结果后继续乘法 8÷2= 然后 ×3=',
    run: async (h) => {
      let s = await calc(h, ['8', '÷', '2', '=']);
      assert.equal(s.current, '4');
      s = await calc(h, ['×']);
      s = await calc(h, ['3']);
      s = await calc(h, ['=']);
      assert.equal(s.current, '12');
    },
  },
  {
    name: 'R2.2 结果后继续减法 6×7= 然后 -2=',
    run: async (h) => {
      let s = await calc(h, ['6', '×', '7', '=']);
      assert.equal(s.current, '42');
      s = await calc(h, ['-']);
      s = await calc(h, ['2']);
      s = await calc(h, ['=']);
      assert.equal(s.current, '40');
    },
  },
  {
    name: 'R2.2 结果后继续幂运算 2+3= 然后 ^2=',
    run: async (h) => {
      let s = await calc(h, ['2', '+', '3', '=']);
      assert.equal(s.current, '5');
      s = await calc(h, ['x^y']);
      s = await calc(h, ['2']);
      s = await calc(h, ['=']);
      assert.equal(s.current, '25');
    },
  },

  // ---------- R2.4 结果后再次按等号 ----------
  {
    name: 'R2.4 普通结果重复按等号 2+3= ==',
    run: async (h) => {
      let s = await calc(h, ['2', '+', '3', '=']);
      assert.equal(s.current, '5');
      s = await calc(h, ['=']);
      assert.equal(s.current, '5');
      s = await calc(h, ['=']);
      assert.equal(s.current, '5');
    },
  },
  {
    name: 'R2.4 小数结果重复按等号 1÷3= =',
    run: async (h) => {
      let s = await calc(h, ['1', '÷', '3', '=']);
      const first = s.current;
      s = await calc(h, ['=']);
      assert.equal(s.current, first);
    },
  },
  {
    name: 'R2.4 大整数边界结果重复按等号 3^30= =',
    run: async (h) => {
      let s = await calc(h, ['3', 'x^y', '3', '0', '=']);
      const first = s.current;
      s = await calc(h, ['=']);
      assert.equal(s.current, first);
    },
  },
  {
    name: 'R2.4 科学计数法结果重复按等号 10^16= =',
    run: async (h) => {
      let s = await calc(h, ['1', '0', 'x^y', '1', '6', '=']);
      const first = s.current;
      s = await calc(h, ['=']);
      assert.equal(s.current, first);
    },
  },
  {
    name: 'R2.4 极小科学计数法结果重复按等号 1÷4000000000=',
    run: async (h) => {
      let s = await calc(h, ['1', '÷', '4', '0', '0', '0', '0', '0', '0', '0', '0', '0', '=']);
      const first = s.current;
      s = await calc(h, ['=']);
      assert.equal(s.current, first);
    },
  },

  // ---------- R4.1 隐式乘法（含显式乘号的对照组） ----------
  {
    name: '对照 2×π 显式乘号',
    run: async (h) => {
      const s = await calc(h, ['2', '×', 'π', '=']);
      assert.equal(s.current, '6.2831853072');
    },
  },
  {
    name: 'R4.1 数字与π相邻 2π',
    run: async (h) => {
      const s = await calc(h, ['2', 'π', '=']);
      assert.equal(s.current, '6.2831853072');
    },
  },
  {
    name: '对照 2×(3+1) 显式乘号',
    run: async (h) => {
      const s = await calc(h, ['2', '×', '(', '3', '+', '1', ')', '=']);
      assert.equal(s.current, '8');
    },
  },
  {
    name: 'R4.1 数字与括号相邻 2(3+1)',
    run: async (h) => {
      const s = await calc(h, ['2', '(', '3', '+', '1', ')', '=']);
      assert.equal(s.current, '8');
    },
  },
  {
    name: '对照 2×sin(30) 显式乘号',
    run: async (h) => {
      const s = await calc(h, ['2', '×', 'sin', '3', '0', ')', '=']);
      assert.equal(s.current, '1');
    },
  },
  {
    name: 'R4.1 数字与函数相邻 2sin(30)',
    run: async (h) => {
      const s = await calc(h, ['2', 'sin', '3', '0', ')', '=']);
      assert.equal(s.current, '1');
    },
  },
  {
    name: '对照 5×√9 显式乘号',
    run: async (h) => {
      const s = await calc(h, ['5', '×', '√', '9', ')', '=']);
      assert.equal(s.current, '15');
    },
  },
  {
    name: 'R4.1 数字与根式相邻 5√9',
    run: async (h) => {
      const s = await calc(h, ['5', '√', '9', ')', '=']);
      assert.equal(s.current, '15');
    },
  },
  {
    name: '对照 2×e 显式乘号',
    run: async (h) => {
      const s = await calc(h, ['2', '×', 'e', '=']);
      assert.equal(s.current, '5.4365636569');
    },
  },
  {
    name: 'R4.1 数字与常数e相邻 2e',
    run: async (h) => {
      const s = await calc(h, ['2', 'e', '=']);
      assert.equal(s.current, '5.4365636569');
    },
  },
  {
    name: 'R4.1 两个括号表达式相邻 (1+1)(2+2)',
    run: async (h) => {
      const s = await calc(h, ['(', '1', '+', '1', ')', '(', '2', '+', '2', ')', '=']);
      assert.equal(s.current, '8');
    },
  },
];
