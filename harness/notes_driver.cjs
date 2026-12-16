'use strict';

/**
 * Playwright adapter for the notes demo: dynamic list, deletion and
 * localStorage persistence. Reuses the generic browser/page/goto helpers.
 */
const base = require('./driver.cjs');

function makeHelper(page) {
  const notes = [];
  let noteCount = 0;

  async function state() {
    return {
      input: await page.locator('#note-input').inputValue(),
      message: ((await page.locator('#message').textContent()) || '').trim(),
      items: await page.locator('#notes .note-text').allTextContents(),
      emptyVisible: await page.locator('#empty').isVisible(),
    };
  }

  async function fill(text) {
    await page.locator('#note-input').fill(String(text));
  }

  async function buttons(label) {
    return page.locator('button').evaluateAll((els) => els.map((el) => (el.innerText || '').trim()));
  }

  async function click(label) {
    const all = page.locator('button');
    const count = await all.count();
    for (let i = 0; i < count; i += 1) {
      if (((await all.nth(i).innerText()) || '').trim() === label) {
        await all.nth(i).click({ timeout: 3000 });
        return;
      }
    }
    throw new Error('找不到文本为 ' + JSON.stringify(label) + ' 的按钮；可用按钮：' + JSON.stringify(await buttons(null)));
  }

  async function clickNth(label, index) {
    const all = page.locator('button');
    const count = await all.count();
    let n = 0;
    for (let i = 0; i < count; i += 1) {
      if (((await all.nth(i).innerText()) || '').trim() === label) {
        if (n === index) {
          await all.nth(i).click({ timeout: 3000 });
          return;
        }
        n += 1;
      }
    }
    throw new Error('找不到第 ' + index + ' 个文本为 ' + JSON.stringify(label) + ' 的按钮；可用按钮：' + JSON.stringify(await buttons(null)));
  }

  async function reload() {
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(100);
  }

  async function wait(ms) {
    await page.waitForTimeout(ms);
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

  return { page, state, fill, click, clickNth, reload, wait, note, notes };
}

function gotoApp(page) {
  return base.gotoApp(page);
}

module.exports = {
  launchBrowser: base.launchBrowser,
  newPage: base.newPage,
  gotoApp,
  makeHelper,
};
