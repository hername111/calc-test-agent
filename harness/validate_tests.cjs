'use strict';

/**
 * Validate the generated test contract without executing tests.
 * argv[2]: test file, argv[3]: maximum cases (optional), argv[4]: JSON output (optional).
 * Exit 0 when the file exports a valid, non-empty, uniquely named case list.
 */
const fs = require('fs');
const path = require('path');

function out(result, code) {
  if (process.argv[4]) {
    try { fs.writeFileSync(path.resolve(process.cwd(), process.argv[4]), JSON.stringify(result, null, 2), 'utf8'); } catch (_) {}
  }
  console.log(JSON.stringify(result));
  process.exit(code);
}

try {
  const file = path.resolve(process.cwd(), process.argv[2]);
  const maxCases = Number(process.argv[3] || 40);
  if (!fs.existsSync(file)) out({ ok: false, errors: ['测试文件不存在'] }, 1);
  let loaded = require(file);
  if (loaded && !Array.isArray(loaded) && Array.isArray(loaded.tests)) loaded = loaded.tests;
  if (!Array.isArray(loaded)) out({ ok: false, errors: ['module.exports 必须是一个用例数组'] }, 1);
  if (loaded.length === 0) out({ ok: false, errors: ['测试文件没有任何用例'] }, 1);
  if (loaded.length > maxCases) out({ ok: false, errors: [`用例数 ${loaded.length} 超过上限 ${maxCases}`], count: loaded.length }, 1);
  const errors = [];
  const names = new Set();
  loaded.forEach((c, index) => {
    if (!c || typeof c.run !== 'function') errors.push(`用例 #${index + 1} 缺少 run(h) 函数`);
    const name = String(c && c.name || '').trim();
    if (!name) errors.push(`用例 #${index + 1} 缺少 name`);
    else if (names.has(name)) errors.push(`用例名重复: ${name}`);
    else names.add(name);
  });
  out({ ok: errors.length === 0, count: loaded.length, errors }, errors.length ? 1 : 0);
} catch (error) {
  out({ ok: false, errors: ['加载测试文件失败: ' + String(error && error.message || error)] }, 1);
}
