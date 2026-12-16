const assert = require('node:assert/strict');

async function add(h, text) {
  await h.fill(text);
  await h.click('添加');
}

module.exports = [
  {
    name: 'R1 添加一条便签后列表新增且输入框清空',
    run: async (h) => {
      await h.fill('买牛奶');
      await h.click('添加');
      const s = await h.state();
      h.note('state', s);
      assert.deepEqual(s.items, ['买牛奶']);
      assert.equal(s.input, '', '添加后输入框应清空');
    },
  },
  {
    name: 'R1 连续添加三条按输入顺序排列',
    run: async (h) => {
      await add(h, '第一条');
      await add(h, '第二条');
      await add(h, '第三条');
      const s = await h.state();
      h.note('state', s);
      assert.deepEqual(s.items, ['第一条', '第二条', '第三条']);
      assert.equal(s.input, '');
      const liCount = await h.page.locator('#notes li').count();
      h.note('liCount', liCount);
      assert.equal(liCount, 3);
    },
  },
  {
    name: 'R1 相同文本可重复添加并按顺序出现两条',
    run: async (h) => {
      await add(h, '重复项');
      await add(h, '其他');
      await add(h, '重复项');
      const s = await h.state();
      h.note('state', s);
      assert.deepEqual(s.items, ['重复项', '其他', '重复项']);
    },
  },
  {
    name: 'R2 空输入显示“请输入内容”且不新增便签',
    run: async (h) => {
      await add(h, '已有便签');
      await h.fill('');
      await h.click('添加');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.message, '请输入内容');
      assert.deepEqual(s.items, ['已有便签']);
    },
  },
  {
    name: 'R2 仅含空格的输入显示“请输入内容”且不新增便签',
    run: async (h) => {
      await h.fill('    ');
      await h.click('添加');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.message, '请输入内容');
      assert.deepEqual(s.items, []);
    },
  },
  {
    name: 'R2 仅含制表符/全角空格的输入显示“请输入内容”',
    run: async (h) => {
      await h.fill('\t \u3000');
      await h.click('添加');
      const s = await h.state();
      h.note('state', s);
      assert.equal(s.message, '请输入内容');
      assert.deepEqual(s.items, []);
    },
  },
  {
    name: 'R1+R2 空输入后再输入合法文本可正常添加',
    run: async (h) => {
      await h.fill('   ');
      await h.click('添加');
      let s = await h.state();
      h.note('afterEmpty', s);
      assert.equal(s.message, '请输入内容');
      await add(h, '买牛奶');
      s = await h.state();
      h.note('afterValid', s);
      assert.deepEqual(s.items, ['买牛奶']);
      assert.equal(s.input, '');
    },
  },
  {
    name: 'R3 点击第一条便签的删除按钮只删除第一条',
    run: async (h) => {
      await add(h, 'A');
      await add(h, 'B');
      await add(h, 'C');
      await h.clickNth('删除', 0);
      const s = await h.state();
      h.note('state', s);
      assert.deepEqual(s.items, ['B', 'C']);
    },
  },
  {
    name: 'R3 点击第二条便签的删除按钮只删除第二条',
    run: async (h) => {
      await add(h, 'A');
      await add(h, 'B');
      await add(h, 'C');
      await h.clickNth('删除', 1);
      const s = await h.state();
      h.note('state', s);
      assert.deepEqual(s.items, ['A', 'C'], '删除第二条后应剩 A、C');
    },
  },
  {
    name: 'R3 点击最后一条便签的删除按钮只删除最后一条',
    run: async (h) => {
      await add(h, 'A');
      await add(h, 'B');
      await add(h, 'C');
      await h.clickNth('删除', 2);
      const s = await h.state();
      h.note('state', s);
      assert.deepEqual(s.items, ['A', 'B'], '删除最后一条后应剩 A、B');
    },
  },
  {
    name: 'R3 只剩一条便签时删除后列表为空',
    run: async (h) => {
      await add(h, '唯一');
      await h.click('删除');
      const s = await h.state();
      h.note('state', s);
      assert.deepEqual(s.items, []);
    },
  },
  {
    name: 'R4 新增后刷新页面列表保持一致',
    run: async (h) => {
      await add(h, '买牛奶');
      await add(h, '写报告');
      const before = await h.state();
      h.note('before', before);
      await h.reload();
      const after = await h.state();
      h.note('after', after);
      assert.deepEqual(after.items, before.items);
      assert.deepEqual(after.items, ['买牛奶', '写报告']);
    },
  },
  {
    name: 'R4 删除后刷新页面仍保留删除结果',
    run: async (h) => {
      await add(h, 'A');
      await add(h, 'B');
      await h.clickNth('删除', 0);
      const before = await h.state();
      h.note('before', before);
      assert.deepEqual(before.items, ['B']);
      await h.reload();
      const after = await h.state();
      h.note('after', after);
      assert.deepEqual(after.items, before.items, '刷新后列表应与刷新前一致');
    },
  },
  {
    name: 'R4 删除唯一便签后刷新页面不应恢复该便签',
    run: async (h) => {
      await add(h, '唯一');
      await h.click('删除');
      const before = await h.state();
      h.note('before', before);
      assert.deepEqual(before.items, [], '删除后列表应为空');
      await h.reload();
      const after = await h.state();
      h.note('after', after);
      assert.deepEqual(after.items, [], '刷新后列表应仍为空，删除应被保留');
    },
  },
  {
    name: 'R4 新增+删除+新增后刷新列表一致',
    run: async (h) => {
      await add(h, '第一');
      await add(h, '第二');
      await h.clickNth('删除', 0);
      await add(h, '第三');
      const before = await h.state();
      h.note('before', before);
      await h.reload();
      const after = await h.state();
      h.note('after', after);
      assert.deepEqual(after.items, before.items);
    },
  },
  {
    name: 'R5 输入 <b>粗体</b> 显示字面文本且不生成 b 元素',
    run: async (h) => {
      await add(h, '<b>粗体</b>');
      const s = await h.state();
      const bCount = await h.page.locator('#notes b').count();
      const spanHtml = await h.page.locator('#notes .note-text').first().innerHTML();
      h.note('state', s);
      h.note('bCount', bCount);
      h.note('spanInnerHTML', spanHtml);
      assert.equal(bCount, 0, '不应生成 <b> 元素');
      assert.deepEqual(s.items, ['<b>粗体</b>']);
    },
  },
  {
    name: 'R5 输入脚本标签不生成元素也不执行',
    run: async (h) => {
      await add(h, '<img src=x onerror="window.__xss=1">');
      await h.wait(300);
      const s = await h.state();
      const imgCount = await h.page.locator('#notes img').count();
      const xss = await h.page.evaluate(() => window.__xss === undefined ? null : window.__xss);
      h.note('state', s);
      h.note('imgCount', imgCount);
      h.note('window.__xss', xss);
      assert.equal(imgCount, 0, '不应生成 <img> 元素');
      assert.notEqual(xss, 1, '用户输入中的脚本不应被执行');
      assert.deepEqual(s.items, ['<img src=x onerror="window.__xss=1">']);
    },
  },
  {
    name: 'R5 混合 HTML 文本按纯文本显示并在刷新后保持',
    run: async (h) => {
      await add(h, '<b>粗体</b>');
      await add(h, '正常文本');
      const before = await h.state();
      h.note('before', before);
      assert.deepEqual(before.items, ['<b>粗体</b>', '正常文本']);
      await h.reload();
      const after = await h.state();
      const bCount = await h.page.locator('#notes b').count();
      h.note('after', after);
      h.note('bCountAfterReload', bCount);
      assert.equal(bCount, 0, '刷新后也不应生成 <b> 元素');
      assert.deepEqual(after.items, ['<b>粗体</b>', '正常文本']);
    },
  },
];
