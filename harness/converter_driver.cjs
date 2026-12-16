'use strict';

/**
 * Playwright adapter for the small temperature-converter demo project.
 * It reuses the generic browser launch/page/goto helpers of driver.cjs and
 * only supplies a project-specific helper API (fill/click/state).
 */
const path = require('path');
const base = require('./driver.cjs');

function makeHelper(page) {
  const notes = [];
  let noteCount = 0;

  async function state() {
    return {
      value: await page.locator('#value').inputValue(),
      result: ((await page.locator('#result').textContent()) || '').trim(),
    };
  }

  async function buttonLabels() {
    return page.locator('button').evaluateAll((els) => els.map((el) => (el.innerText || '').trim()));
  }

  async function click(label) {
    const buttons = page.locator('button');
    const count = await buttons.count();
    for (let i = 0; i < count; i += 1) {
      if (((await buttons.nth(i).innerText()) || '').trim() === label) {
        await buttons.nth(i).click({ timeout: 3000 });
        return;
      }
    }
    throw new Error('找不到文本为 ' + JSON.stringify(label) + ' 的按钮；可用按钮：' + JSON.stringify(await buttonLabels()));
  }

  async function clickMany(labels) {
    for (const label of labels) await click(label);
  }

  async function fill(value) {
    await page.locator('#value').fill(String(value));
  }

  async function pressKey(key) {
    await page.keyboard.press(key);
  }

  async function typeKeys(text) {
    await page.keyboard.type(String(text));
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

  return { page, state, click, clickMany, fill, pressKey, typeKeys, wait, note, buttonLabels, notes };
}

function gotoApp(page) {
  // driver.cjs resolves the page from TARGET_APP_HTML when it is set.
  return base.gotoApp(page);
}

module.exports = {
  launchBrowser: base.launchBrowser,
  newPage: base.newPage,
  gotoApp,
  makeHelper,
};
