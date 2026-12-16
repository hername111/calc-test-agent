'use strict';

/** Playwright adapter for the checkout demo: async form, discount, disabled state. */
const base = require('./driver.cjs');

function makeHelper(page) {
  const notes = [];
  let noteCount = 0;

  async function state() {
    return {
      price: await page.locator('#price').inputValue(),
      qty: await page.locator('#qty').inputValue(),
      member: await page.locator('#member').isChecked(),
      coupon: await page.locator('#coupon').inputValue(),
      total: ((await page.locator('#total').textContent()) || '').trim(),
      status: ((await page.locator('#status').textContent()) || '').trim(),
      disabled: await page.locator('#calc').isDisabled(),
    };
  }

  async function fill(price, qty, member, coupon) {
    await page.locator('#price').fill(String(price));
    await page.locator('#qty').fill(String(qty));
    if (typeof member === 'boolean') {
      await page.locator('#member').setChecked(member);
    }
    if (coupon !== undefined) {
      await page.locator('#coupon').fill(String(coupon));
    }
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
    throw new Error('找不到文本为 ' + JSON.stringify(label) + ' 的按钮');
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

  return { page, state, fill, click, wait, note, notes };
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
