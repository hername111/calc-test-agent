'use strict';

const assert = require('node:assert/strict');

/**
 * Minimal example of the generated-test format. It demonstrates the helper
 * API only; it is not a complete test suite.
 */
module.exports = [
  {
    name: '示例：2 + 3 = 5',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '5');
    },
  },
  {
    name: '示例：初始显示与模式',
    run: async (h) => {
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '0');
      assert.equal(s.history, '');
      assert.equal(s.mode, '角度模式');
    },
  },
];
