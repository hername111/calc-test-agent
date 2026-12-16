const assert = require('node:assert/strict');

const EPS = 1e-6;

function approx(actual, expected, msg) {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= EPS,
    `${msg}: 期望约 ${expected}，实际 ${actual}`
  );
}

module.exports = [
  // ---------- R1: C -> F = C * 9 / 5 + 32 ----------
  {
    name: 'R1: 摄氏 0 度应换算为华氏 32 度',
    run: async (h) => {
      await h.fill('0');
      await h.click('摄氏度 → 华氏度');
      const s = await h.state();
      h.note('state', s);
      approx(Number(s.result), 32, '0C -> F');
    },
  },
  {
    name: 'R1: 摄氏 100 度应换算为华氏 212 度',
    run: async (h) => {
      await h.fill('100');
      await h.click('摄氏度 → 华氏度');
      const s = await h.state();
      h.note('state', s);
      approx(Number(s.result), 212, '100C -> F');
    },
  },
  {
    name: 'R1: 摄氏 37 度应换算为华氏 98.6 度',
    run: async (h) => {
      await h.fill('37');
      await h.click('摄氏度 → 华氏度');
      const s = await h.state();
      h.note('state', s);
      approx(Number(s.result), 98.6, '37C -> F');
    },
  },
  {
    name: 'R3: 摄氏 -40 度应换算为华氏 -40 度（负数输入）',
    run: async (h) => {
      await h.fill('-40');
      await h.click('摄氏度 → 华氏度');
      const s = await h.state();
      h.note('state', s);
      approx(Number(s.result), -40, '-40C -> F');
    },
  },
  {
    name: 'R3: 摄氏 12.5 度应换算为华氏 54.5 度（小数输入）',
    run: async (h) => {
      await h.fill('12.5');
      await h.click('摄氏度 → 华氏度');
      const s = await h.state();
      h.note('state', s);
      approx(Number(s.result), 54.5, '12.5C -> F');
    },
  },
  {
    name: 'R3: 摄氏 -17.5 度应换算为华氏 0.5 度（负小数输入）',
    run: async (h) => {
      await h.fill('-17.5');
      await h.click('摄氏度 → 华氏度');
      const s = await h.state();
      h.note('state', s);
      approx(Number(s.result), 0.5, '-17.5C -> F');
    },
  },

  // ---------- R2: F -> C = (F - 32) * 5 / 9 ----------
  {
    name: 'R2: 华氏 32 度应换算为摄氏 0 度',
    run: async (h) => {
      await h.fill('32');
      await h.click('华氏度 → 摄氏度');
      const s = await h.state();
      h.note('state', s);
      approx(Number(s.result), 0, '32F -> C');
    },
  },
  {
    name: 'R2: 华氏 212 度应换算为摄氏 100 度',
    run: async (h) => {
      await h.fill('212');
      await h.click('华氏度 → 摄氏度');
      const s = await h.state();
      h.note('state', s);
      approx(Number(s.result), 100, '212F -> C');
    },
  },
  {
    name: 'R2: 华氏 98.6 度应换算为摄氏 37 度',
    run: async (h) => {
      await h.fill('98.6');
      await h.click('华氏度 → 摄氏度');
      const s = await h.state();
      h.note('state', s);
      approx(Number(s.result), 37, '98.6F -> C');
    },
  },
  {
    name: 'R2: 华氏 0 度应换算为摄氏 -17.7778 度',
    run: async (h) => {
      await h.fill('0');
      await h.click('华氏度 → 摄氏度');
      const s = await h.state();
      h.note('state', s);
      approx(Number(s.result), -17.7777777778, '0F -> C');
    },
  },
  {
    name: 'R3: 华氏 -40 度应换算为摄氏 -40 度（负数输入）',
    run: async (h) => {
      await h.fill('-40');
      await h.click('华氏度 → 摄氏度');
      const s = await h.state();
      h.note('state', s);
      approx(Number(s.result), -40, '-40F -> C');
    },
  },
  {
    name: 'R3: 华氏 50.9 度应换算为摄氏 10.5 度（小数输入）',
    run: async (h) => {
      await h.fill('50.9');
      await h.click('华氏度 → 摄氏度');
      const s = await h.state();
      h.note('state', s);
      approx(Number(s.result), 10.5, '50.9F -> C');
    },
  },
  {
    name: 'R3: 华氏 -4.5 度应换算为摄氏 -20.2778 度（负小数输入）',
    run: async (h) => {
      await h.fill('-4.5');
      await h.click('华氏度 → 摄氏度');
      const s = await h.state();
      h.note('state', s);
      approx(Number(s.result), -20.2777777778, '-4.5F -> C');
    },
  },

  // ---------- R4: 空输入 / 非数字输入 ----------
  {
    name: 'R4: 空输入点击摄氏度按钮应显示“请输入数值”',
    run: async (h) => {
      await h.fill('');
      await h.click('摄氏度 → 华氏度');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.result.trim(), '请输入数值');
    },
  },
  {
    name: 'R4: 仅空白字符输入应显示“请输入数值”',
    run: async (h) => {
      await h.fill('   ');
      await h.click('摄氏度 → 华氏度');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.result.trim(), '请输入数值');
    },
  },
  {
    name: 'R4: 非数字输入 abc 应显示“输入无效”',
    run: async (h) => {
      await h.fill('abc');
      await h.click('摄氏度 → 华氏度');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.result.trim(), '输入无效');
    },
  },
  {
    name: 'R4: 混合非法输入 12abc 应显示“输入无效”',
    run: async (h) => {
      await h.fill('12abc');
      await h.click('摄氏度 → 华氏度');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.result.trim(), '输入无效');
    },
  },
  {
    name: 'R4: 空输入点击华氏度按钮应显示“请输入数值”',
    run: async (h) => {
      await h.fill('');
      await h.click('华氏度 → 摄氏度');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.result.trim(), '请输入数值');
    },
  },
  {
    name: 'R4: 非数字输入 xyz 点击华氏度按钮应显示“输入无效”',
    run: async (h) => {
      await h.fill('xyz');
      await h.click('华氏度 → 摄氏度');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.result.trim(), '输入无效');
    },
  },
  {
    name: 'R4: 错误输入后再输入合法数值应恢复正常换算',
    run: async (h) => {
      await h.fill('abc');
      await h.click('摄氏度 → 华氏度');
      const err = await h.state();
      h.note('errorState', err);
      assert.equal(err.result.trim(), '输入无效');
      await h.fill('10');
      await h.click('摄氏度 → 华氏度');
      const ok = await h.state();
      h.note('recoverState', ok);
      approx(Number(ok.result), 50, '10C -> F');
    },
  },
];
