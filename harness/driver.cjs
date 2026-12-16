'use strict';

/**
 * Playwright driver for the calculator under test.
 * It exposes only user-level operations: clicking visible buttons, pressing
 * keyboard keys, reading visible text and geometry. No calculator internals
 * are called and the application files are never modified.
 */
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const APP_HTML = process.env.TARGET_APP_HTML
  ? path.resolve(process.cwd(), process.env.TARGET_APP_HTML)
  : path.resolve(__dirname, '..', 'target', 'calculator', 'index.html');

async function launchBrowser() {
  const channels = [process.env.CALC_BROWSER_CHANNEL, 'chrome', 'msedge']
    .filter(Boolean)
    .filter((v, i, a) => a.indexOf(v) === i);
  let lastError;
  for (const channel of channels) {
    try {
      return await chromium.launch({ channel, headless: true });
    } catch (error) {
      lastError = error;
    }
  }
  try {
    return await chromium.launch({ headless: true });
  } catch (error) {
    throw new Error(
      '无法启动浏览器。请安装 Google Chrome，或运行 `npx playwright install chromium`。' +
        '原始错误：' + String((lastError && lastError.message) || error.message)
    );
  }
}

async function newPage(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  return { context, page };
}

async function gotoApp(page) {
  await page.goto(pathToFileURL(APP_HTML).href, { waitUntil: 'load' });
}

function makeHelper(page) {
  const notes = [];
  let noteCount = 0;

  const state = async () => ({
    current: ((await page.locator('#current').textContent()) || '').trim(),
    history: ((await page.locator('#history').textContent()) || '').trim(),
    mode: ((await page.locator('#modeIndicator').textContent()) || '').trim(),
  });

  async function click(label) {
    const buttons = page.locator('button');
    const count = await buttons.count();
    for (let i = 0; i < count; i += 1) {
      const text = ((await buttons.nth(i).innerText()) || '').trim();
      if (text === label) {
        await buttons.nth(i).click({ timeout: 3000 });
        return;
      }
    }
    throw new Error(
      '找不到文本为 ' + JSON.stringify(label) + ' 的按钮；可用按钮：' +
        JSON.stringify(await buttonLabels())
    );
  }

  async function clickMany(labels) {
    for (const label of labels) await click(label);
  }

  async function buttonLabels() {
    const buttons = page.locator('button');
    const count = await buttons.count();
    const labels = [];
    for (let i = 0; i < count; i += 1) {
      labels.push(((await buttons.nth(i).innerText()) || '').trim());
    }
    return labels;
  }

  // Keys whose name is not a printable character must use keyboard.press.
  const NAMED_KEYS = new Set([
    'Enter', 'Backspace', 'Delete', 'Escape', 'Tab', 'Space', 'ArrowLeft',
    'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown',
  ]);

  async function pressKey(key) {
    if (typeof key !== 'string' || key.length === 0) {
      throw new Error('pressKey 需要非空字符串');
    }
    if (NAMED_KEYS.has(key) || key.length > 1) {
      await page.keyboard.press(key);
    } else {
      await page.keyboard.type(key);
    }
  }

  async function typeKeys(text) {
    for (const ch of String(text)) await pressKey(ch);
  }

  async function wait(ms) {
    await page.waitForTimeout(ms);
  }

  async function rect(selector) {
    const loc = page.locator(selector).first();
    const box = await loc.boundingBox();
    if (!box) throw new Error('元素不存在或不可见: ' + selector);
    return box;
  }

  function note(name, value) {
    if (noteCount >= 60) return;
    noteCount += 1;
    let safe;
    try {
      safe = typeof value === 'string' ? value : JSON.parse(JSON.stringify(value));
    } catch (_) {
      safe = String(value);
    }
    notes.push({ name: String(name), value: safe });
  }

  return {
    page,
    state,
    click,
    clickMany,
    buttonLabels,
    pressKey,
    typeKeys,
    wait,
    rect,
    note,
    notes,
  };
}

module.exports = { launchBrowser, newPage, gotoApp, makeHelper, APP_HTML };
