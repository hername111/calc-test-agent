【测试文件格式与运行器】
`write_tests` 的 `code` 是一个 CommonJS 文件，必须 `module.exports` 一个数组；每个元素为 `{name, run}`：

```js
const assert = require('node:assert/strict');
module.exports = [
  {
    name: '添加一条便签',
    run: async (h) => {
      await h.fill('买牛奶');
      await h.click('添加');
      const s = await h.state();
      h.note('state', s);
      assert.deepEqual(s.items, ['买牛奶']);
    },
  },
];
```

运行器为每个用例打开一个全新的 Chrome 页面。run 正常返回记为 PASS；抛出异常记为 FAIL。写入前会做语法、导出形状、用例数量与重名校验。
可用辅助对象 `h`：
- `h.fill(text)`：在便签输入框填入文本。
- `h.click(label)`：点击第一个文本为 label 的按钮；`h.clickNth(label, index)` 按从 0 开始的下标点击同名按钮，适合列表中的多个“删除”按钮。
- `h.state()`：返回 `{input, message, items, emptyVisible}`；`items` 是当前所有便签文本（按界面顺序）。
- `h.reload()`：刷新页面（用于验证 localStorage 持久化）。
- `h.wait(ms)`、`h.page`（只读 DOM 检查，如 `h.page.locator('#notes b').count()`）。
- `h.note(name, value)`：记录观察值，证据会随结果返回。

限制：最多 25 个用例；单用例超时 15 秒；测试只可 require Node 内置模块；不要调用页面内部函数修改状态。
运行结果同时返回被测 JavaScript 文件的语句行覆盖率与未覆盖行号（若有）；覆盖率不是缺陷证据，仍须由失败用例证明缺陷。
