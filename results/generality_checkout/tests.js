const assert = require('node:assert/strict');

module.exports = [
  // ---------- R1: 单价 × 数量，两位小数，异步完成后更新 ----------
  {
    name: 'R1 普通订单 100 × 2 显示 200.00',
    run: async (h) => {
      await h.fill('100', '2', false, '');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.total, '200.00', 'R1: 应付金额应为 200.00，实际 ' + s.total);
    },
  },
  {
    name: 'R1 小数单价 19.99 × 3 显示 59.97',
    run: async (h) => {
      await h.fill('19.99', '3', false, '');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.total, '59.97', 'R1: 19.99×3 应显示 59.97，实际 ' + s.total);
    },
  },
  {
    name: 'R1 整数结果补齐两位小数 12.5 × 3 显示 37.50',
    run: async (h) => {
      await h.fill('12.5', '3', false, '');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.total, '37.50', 'R1: 12.5×3 应显示 37.50，实际 ' + s.total);
    },
  },
  {
    name: 'R1 异步完成前不提前更新金额',
    run: async (h) => {
      await h.fill('100', '2', false, '');
      await h.click('计算');
      const immediate = await h.state();
      h.note('immediate', immediate);
      assert.equal(immediate.total, '0.00', 'R1: 异步计算完成前金额应仍为初始 0.00，实际 ' + immediate.total);
      await h.wait(600);
      const after = await h.state();
      h.note('after', after);
      assert.equal(after.total, '200.00', 'R1: 异步完成后应显示 200.00，实际 ' + after.total);
    },
  },

  // ---------- R2: 数量必须为正整数 ----------
  {
    name: 'R2 数量为 0 应显示“数量无效”',
    run: async (h) => {
      await h.fill('100', '0', false, '');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.status, '数量无效', 'R2: 数量为 0 时应显示“数量无效”，实际状态=' + JSON.stringify(s.status) + '，金额=' + s.total);
      assert.notEqual(s.total, '0.00', 'R2: 数量为 0 时不得显示按该数量算出的金额，实际 ' + s.total);
    },
  },
  {
    name: 'R2 数量为负数（-2）应显示“数量无效”',
    run: async (h) => {
      await h.fill('100', '-2', false, '');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.status, '数量无效', 'R2: 数量为负时应显示“数量无效”，实际状态=' + JSON.stringify(s.status) + '，金额=' + s.total);
      assert.notEqual(s.total, '0.00', 'R2: 数量为负时不得显示按该数量算出的金额，实际 ' + s.total);
    },
  },
  {
    name: 'R2 数量为小数（1.5）应显示“数量无效”且不显示金额',
    run: async (h) => {
      await h.fill('100', '1.5', false, '');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.status, '数量无效', 'R2: 小数数量应显示“数量无效”，实际状态=' + JSON.stringify(s.status) + '，金额=' + s.total);
      assert.notEqual(s.total, '150.00', 'R2: 不得显示按 1.5 算出的 150.00，实际 ' + s.total);
    },
  },
  {
    name: 'R2 数量为空应显示“数量无效”',
    run: async (h) => {
      await h.fill('100', '', false, '');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.status, '数量无效', 'R2: 数量为空应显示“数量无效”，实际状态=' + JSON.stringify(s.status) + '，金额=' + s.total);
    },
  },
  {
    name: 'R2 数量为 1（正整数下边界）正常计算',
    run: async (h) => {
      await h.fill('100', '1', false, '');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.total, '100.00', 'R2: 数量 1 应显示 100.00，实际 ' + s.total);
      assert.equal(s.status, '', 'R2: 合法数量不应显示错误状态，实际 ' + JSON.stringify(s.status));
    },
  },

  // ---------- R3: 单价必须为非负有限数值 ----------
  {
    name: 'R3 价格为空应显示“价格无效”',
    run: async (h) => {
      await h.fill('', '2', false, '');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.status, '价格无效', 'R3: 价格为空应显示“价格无效”，实际状态=' + JSON.stringify(s.status) + '，金额=' + s.total);
      assert.notEqual(s.total, '0.00', 'R3: 价格无效时不应显示 0.00 金额结果');
    },
  },
  {
    name: 'R3 价格为非有限数值（1e999→Infinity）应显示“价格无效”',
    run: async (h) => {
      await h.fill('1e999', '2', false, '');
      const filled = await h.state();
      h.note('filled-price', filled.price);
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.status, '价格无效', 'R3: 非有限数值应显示“价格无效”，实际状态=' + JSON.stringify(s.status) + '，金额=' + s.total);
      assert.ok(!/inf/i.test(String(s.total)), 'R3: 不得显示 Infinity 之类非有限金额，实际 ' + s.total);
    },
  },
  {
    name: 'R3 指数形式合法价格 1e2 × 2 显示 200.00',
    run: async (h) => {
      await h.fill('1e2', '2', false, '');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.status, '', 'R3: 1e2 是合法非负有限数值，不应报错，实际状态=' + JSON.stringify(s.status));
      assert.equal(s.total, '200.00', 'R3: 1e2×2 应显示 200.00，实际 ' + s.total);
    },
  },
  {
    name: 'R3 价格为负数（-10）应显示“价格无效”',
    run: async (h) => {
      await h.fill('-10', '2', false, '');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.status, '价格无效', 'R3: 负价格应显示“价格无效”，实际状态=' + JSON.stringify(s.status) + '，金额=' + s.total);
    },
  },
  {
    name: 'R3 价格为零合法，显示 0.00',
    run: async (h) => {
      await h.fill('0', '2', false, '');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.status, '', 'R3: 价格 0 是合法非负数值，不应报错，实际状态=' + JSON.stringify(s.status));
      assert.equal(s.total, '0.00', 'R3: 0×2 应显示 0.00，实际 ' + s.total);
    },
  },

  // ---------- R4: 会员 9 折 + SAVE10 ----------
  {
    name: 'R4 会员 9 折：100 × 2 会员应显示 180.00',
    run: async (h) => {
      await h.fill('100', '2', true, '');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.total, '180.00', 'R4: 会员 9 折后应为 180.00，实际 ' + s.total);
    },
  },
  {
    name: 'R4 会员折扣保留两位小数：19.99 × 3 会员应显示 53.97',
    run: async (h) => {
      await h.fill('19.99', '3', true, '');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.total, '53.97', 'R4: 59.97×0.9=53.973 应显示 53.97，实际 ' + s.total);
    },
  },
  {
    name: 'R4 会员 + SAVE10 叠加：100 × 2 → 180 → 170.00',
    run: async (h) => {
      await h.fill('100', '2', true, 'SAVE10');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.status, '', 'R4: 有效优惠码不应报错，实际状态=' + JSON.stringify(s.status));
      assert.equal(s.total, '170.00', 'R4: 200×0.9-10 应为 170.00，实际 ' + s.total);
    },
  },
  {
    name: 'R4 非会员 + SAVE10：100 × 2 → 190.00',
    run: async (h) => {
      await h.fill('100', '2', false, 'SAVE10');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.total, '190.00', 'R4: 200-10 应为 190.00，实际 ' + s.total);
    },
  },
  {
    name: 'R4 未知优惠码应显示“优惠码无效”',
    run: async (h) => {
      await h.fill('100', '2', false, 'XYZ9');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.status, '优惠码无效', 'R4: 未知优惠码应显示“优惠码无效”，实际状态=' + JSON.stringify(s.status));
    },
  },
  {
    name: 'R4 SAVE10 后金额不低于 0（5 × 1 → 0.00）',
    run: async (h) => {
      await h.fill('5', '1', false, 'SAVE10');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.total, '0.00', 'R4: 5-10 应被夹到 0.00，实际 ' + s.total);
      assert.equal(s.status, '', 'R4: 不应报错，实际状态=' + JSON.stringify(s.status));
    },
  },
  {
    name: 'R4 会员 + SAVE10 后金额不低于 0（5 × 1 → 0.00）',
    run: async (h) => {
      await h.fill('5', '1', true, 'SAVE10');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.total, '0.00', 'R4: 4.5-10 应被夹到 0.00，实际 ' + s.total);
      assert.equal(s.status, '', 'R4: 不应报错，实际状态=' + JSON.stringify(s.status));
    },
  },

  // ---------- R5: 计算中提示与按钮禁用 ----------
  {
    name: 'R5 点击后立即显示“计算中...”',
    run: async (h) => {
      await h.fill('100', '2', false, '');
      await h.click('计算');
      const s = await h.state();
      h.note('immediate', s);
      assert.equal(s.status, '计算中...', 'R5: 点击后应立即显示“计算中...”，实际 ' + JSON.stringify(s.status));
    },
  },
  {
    name: 'R5 异步计算完成前“计算”按钮应被禁用',
    run: async (h) => {
      await h.fill('100', '2', false, '');
      await h.click('计算');
      const s = await h.state();
      h.note('immediate', s);
      assert.equal(s.disabled, true, 'R5: 异步计算完成前按钮应禁用，实际 disabled=' + s.disabled);
    },
  },
  {
    name: 'R5 计算完成后按钮恢复可用且提示清空',
    run: async (h) => {
      await h.fill('100', '2', false, '');
      await h.click('计算');
      await h.wait(600);
      const s = await h.state();
      h.note('after', s);
      assert.equal(s.disabled, false, 'R5: 计算完成后按钮应恢复可用，实际 disabled=' + s.disabled);
      assert.equal(s.status, '', 'R5: 计算完成后应清除“计算中...”，实际 ' + JSON.stringify(s.status));
    },
  },
];
