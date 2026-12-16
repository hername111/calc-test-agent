【测试文件格式与运行器】
`write_tests` 的 `code` 是一个 CommonJS 文件，必须 `module.exports` 一个数组；每个元素为 `{name, run}`：

```js
const assert = require('node:assert/strict');
module.exports = [
  {
    name: '唯一用例名',
    run: async (h) => {
      await h.clickMany(['2', '+', '3', '=']);
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.current, '5');
    },
  },
];
```

运行器为每个用例打开一个全新的 Chrome 页面。run 正常返回记为 PASS；抛出异常记为 FAIL。测试文件会在写入前做语法检查、导出形状检查、用例数量与重名检查。
可用辅助对象 `h`（测试内只能通过以下界面级操作验证）：
- `h.click(label)`：按按钮的精确可见文本点击；`h.clickMany([...])` 依次点击。可点击 `AC`、`CE`、`⌫`、`n!`、`|x|`、`x^y` 等全部按钮。
- `h.state()`：返回 `{current, history, mode}`，分别是 #current、#history、#modeIndicator 的可见文本。
- `h.pressKey(key)`：按一次键盘。命名键用 `'Enter'`、`'Backspace'`、`'Delete'`、`'Escape'`、`'Space'` 等；可打印字符直接写字符，如 `'^'`、`'!'`、`'('`。
- `h.typeKeys(text)`：依次输入一串字符，例如 `'sin'` 会依次按下 s、i、n。
- `h.wait(ms)`：等待毫秒。
- `h.rect(selector)`：返回元素的 `{x, y, width, height}` 几何框；`h.buttonLabels()` 返回当前全部按钮文本。
- `h.note(name, value)`：记录观察值。无论用例通过或失败，记录都会随结果返回，作为缺陷证据。
- `h.page`：Playwright Page，仅可用于只读 DOM 检查。

限制：最多 40 个用例；单用例超时 20 秒；测试文件只可 require Node 内置模块；不要调用计算器内部函数、不要修改页面内部状态来绕过界面输入。测试文件不可读取或修改 calculator 源码来影响被测行为。
运行结果除 PASS/FAIL 和 `h.note` 外，还会返回被测 JavaScript 文件的语句行覆盖率与未覆盖行号（若有），可用于发现尚未执行的路径；覆盖率不是缺陷证据，仍须用失败用例证明缺陷。
