'use strict';

/**
 * Test runner used both by the agent (via the run_tests tool) and by the
 * experiment harness. The generated test file must export an array of
 *   { name: string, run: async (h) => void }
 * Each case gets a fresh browser page. A case passes when its async function
 * resolves and fails when it throws. All thrown errors and h.note() evidence
 * are reported; the runner never changes the application under test.
 */
const fs = require('fs');
const path = require('path');
const { launchBrowser, newPage, gotoApp, makeHelper } = require('./driver.cjs');

const MAX_CASES = 40;
const CASE_TIMEOUT_MS = Number(process.env.CASE_TIMEOUT_MS || 20000);
const MAX_ERROR_CHARS = 1800;

function truncate(value, max) {
  const s = String(value == null ? '' : value);
  return s.length > max ? s.slice(0, max) + ' ...[截断]' : s;
}

async function main() {
  const testFileArg = process.argv[2] || 'tests.js';
  const testFile = path.resolve(process.cwd(), testFileArg);
  const result = {
    schema: 'calc-test-agent/run/v1',
    started_at: new Date().toISOString(),
    test_file: testFile,
    infrastructure_error: null,
    cases: [],
    summary: null,
    duration_ms: 0,
  };
  const t0 = Date.now();

  let cases;
  try {
    if (!fs.existsSync(testFile)) throw new Error('测试文件不存在: ' + testFile);
    let loaded = require(testFile);
    if (loaded && !Array.isArray(loaded) && Array.isArray(loaded.tests)) loaded = loaded.tests;
    if (!Array.isArray(loaded)) throw new Error('测试文件必须 module.exports 一个数组');
    if (loaded.length === 0) throw new Error('测试文件没有任何用例');
    if (loaded.length > MAX_CASES) throw new Error('用例数超过上限 ' + MAX_CASES);
    for (let i = 0; i < loaded.length; i += 1) {
      const c = loaded[i];
      if (!c || typeof c.run !== 'function') throw new Error('用例 #' + (i + 1) + ' 缺少 run(h) 函数');
      c.name = String(c.name || 'case_' + (i + 1));
    }
    cases = loaded;
  } catch (error) {
    result.infrastructure_error = '加载测试文件失败: ' + truncate(error && error.stack || error, MAX_ERROR_CHARS);
    result.duration_ms = Date.now() - t0;
    finish(result);
    return;
  }

  let browser;
  try {
    browser = await launchBrowser();
  } catch (error) {
    result.infrastructure_error = String(error.message || error);
    result.duration_ms = Date.now() - t0;
    finish(result);
    return;
  }

  try {
    for (const testCase of cases) {
      const caseResult = {
        name: testCase.name,
        status: 'failed',
        duration_ms: 0,
        error: null,
        notes: [],
      };
      const c0 = Date.now();
      let context;
      const h = { notes: [] };
      try {
        const opened = await newPage(browser);
        context = opened.context;
        await gotoApp(opened.page);
        const helper = makeHelper(opened.page);
        Object.assign(h, helper);
        await Promise.race([
          Promise.resolve().then(() => testCase.run(h)),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('单个用例超时（' + CASE_TIMEOUT_MS + ' ms）')), CASE_TIMEOUT_MS)
          ),
        ]);
        caseResult.status = 'passed';
      } catch (error) {
        caseResult.error = truncate((error && error.stack) || error, MAX_ERROR_CHARS);
      } finally {
        caseResult.notes = Array.isArray(h.notes) ? h.notes : [];
        caseResult.duration_ms = Date.now() - c0;
        if (context) {
          try { await context.close(); } catch (_) { /* ignore */ }
        }
      }
      result.cases.push(caseResult);
    }
  } finally {
    try { await browser.close(); } catch (_) { /* ignore */ }
  }

  const passed = result.cases.filter((c) => c.status === 'passed').length;
  result.summary = {
    total: result.cases.length,
    passed,
    failed: result.cases.length - passed,
    all_executed: result.cases.length === cases.length,
  };
  result.duration_ms = Date.now() - t0;
  finish(result);
}

function finish(result) {
  // Store the full result next to the test file and print a compact JSON line.
  try {
    const outDir = path.resolve(process.cwd(), 'artifacts');
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'last_run.json'), JSON.stringify(result, null, 2), 'utf8');
  } catch (_) { /* storage is best-effort; stdout still carries the result */ }
  console.log('=== 测试执行结果 ===');
  if (result.infrastructure_error) console.log('基础设施错误: ' + result.infrastructure_error);
  for (const c of result.cases) {
    console.log(
      '[' + (c.status === 'passed' ? 'PASS' : 'FAIL') + '] ' + c.name + ' (' + c.duration_ms + ' ms)'
    );
    for (const n of c.notes) {
      console.log('  note ' + n.name + ': ' + truncate(JSON.stringify(n.value), 500));
    }
    if (c.error) console.log('  error: ' + truncate(c.error, 600));
  }
  if (result.summary) {
    console.log(
      '汇总: total=' + result.summary.total + ' passed=' + result.summary.passed +
        ' failed=' + result.summary.failed + ' duration_ms=' + result.duration_ms
    );
  }
  console.log('RESULTS_JSON_BEGIN');
  console.log(JSON.stringify(result));
  console.log('RESULTS_JSON_END');
  process.exitCode = result.infrastructure_error ? 2 : 0;
}

main().catch((error) => {
  const result = {
    schema: 'calc-test-agent/run/v1',
    infrastructure_error: 'runner 内部错误: ' + truncate((error && error.stack) || error, MAX_ERROR_CHARS),
    cases: [],
    summary: null,
    duration_ms: 0,
  };
  finish(result);
});
