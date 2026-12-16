【测试文件格式与运行器】
`write_tests` 的 `code` 是一个 CommonJS 文件，必须 `module.exports` 一个用例数组；每个元素为 `{name, run}`：

```js
const assert = require('node:assert/strict');
module.exports = [
  {
    name: '普通订单金额',
    run: async (h) => {
      await h.fill('100', '2', false, '');
      await h.click('计算');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.total, '200.00');
    },
  },
];
```

运行器为每个用例打开全新的 Chrome 页面。run 正常返回记为 PASS；抛出异常记为 FAIL。写入前会做语法、导出形状、用例数量和重名校验。
这个页面是异步计算的：点击“计算”后先显示“计算中...”，约 300 ms 后才更新金额；需要结果时请 `await h.wait(400)` 再读状态，检查“禁用按钮/计算中”时则应在点击后立即读取。
可用辅助对象 `h`：
- `h.fill(price, qty, member, coupon)`：设置单价、数量、会员勾选（true/false）和优惠码；`member` 省略时不动，`coupon` 省略时不动。
- `h.click('计算')`。
- `h.state()`：返回 `{price, qty, member, coupon, total, status, disabled}`。
- `h.wait(ms)`、`h.page`。
- `h.note(name, value)`：记录观察值。

限制：最多 25 个用例；单用例超时 15 秒；测试只可 require Node 内置模块；不要调用页面内部函数修改状态。
运行结果同时返回被测 JavaScript 文件的语句行覆盖率与未覆盖行号；覆盖率不是缺陷证据，仍须由失败用例证明缺陷。
