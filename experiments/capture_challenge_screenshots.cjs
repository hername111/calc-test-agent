'use strict';

/**
 * Capture real Chrome screenshots of the four apps in a state that exposes one
 * known bug. No model is involved; the images are used as evidence figures in
 * the report's cross-project section.
 */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const REPO = path.resolve(__dirname, '..');
const REPORT_FIG = process.env.REPORT_FIG_DIR
  ? path.resolve(process.env.REPORT_FIG_DIR)
  : path.resolve(REPO, '..', 'report', 'figs');
const OUT = path.join(REPORT_FIG, 'apps');

async function clickText(page, text) {
  const buttons = page.locator('button');
  const count = await buttons.count();
  for (let i = 0; i < count; i += 1) {
    if (((await buttons.nth(i).innerText()) || '').trim() === text) {
      await buttons.nth(i).click({ timeout: 3000 });
      return;
    }
  }
  throw new Error('button not found: ' + text);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: process.env.CALC_BROWSER_CHANNEL || 'chrome', headless: true });
  try {
    // 1. Calculator: 2+3= then +7= shows 57 instead of 12.
    let context = await browser.newContext({ viewport: { width: 1000, height: 760 } });
    let page = await context.newPage();
    await page.goto(pathToFileURL(path.join(REPO, 'target', 'calculator', 'index.html')).href);
    for (const text of ['2', '+', '3', '=', '+', '7', '=']) await clickText(page, text);
    await page.locator('.calculator').screenshot({ path: path.join(OUT, 'calculator.png') });
    await context.close();

    // 2. Temperature converter: 32F -> 1.111... instead of 0.
    context = await browser.newContext({ viewport: { width: 1000, height: 700 } });
    page = await context.newPage();
    await page.goto(pathToFileURL(path.join(REPO, 'examples', 'temperature_converter', 'index.html')).href);
    await page.locator('#value').fill('32');
    await clickText(page, '华氏度 → 摄氏度');
    await page.locator('main.card').screenshot({ path: path.join(OUT, 'converter.png') });
    await context.close();

    // 3. Notes: clicking delete on the second item removes the first.
    context = await browser.newContext({ viewport: { width: 1000, height: 760 } });
    page = await context.newPage();
    await page.goto(pathToFileURL(path.join(REPO, 'examples', 'notes_app', 'index.html')).href);
    for (const text of ['买牛奶', '写报告', '<b>粗体</b>']) {
      await page.locator('#note-input').fill(text);
      await page.locator('#add').click();
    }
    await page.locator('#notes .delete').nth(1).click();
    await page.locator('main.card').screenshot({ path: path.join(OUT, 'notes.png') });
    await context.close();

    // 4. Checkout: member price shows 10.00 instead of 90.00.
    context = await browser.newContext({ viewport: { width: 1000, height: 760 } });
    page = await context.newPage();
    await page.goto(pathToFileURL(path.join(REPO, 'examples', 'checkout_app', 'index.html')).href);
    await page.locator('#price').fill('100');
    await page.locator('#qty').fill('1');
    await page.locator('#member').check();
    await page.locator('#calc').click();
    await page.waitForTimeout(450);
    await page.locator('main.card').screenshot({ path: path.join(OUT, 'checkout.png') });
    await context.close();
  } finally {
    await browser.close();
  }
  console.log('screenshots written to', OUT);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
