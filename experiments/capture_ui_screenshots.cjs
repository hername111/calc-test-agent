/**
 * Capture real screenshots of the local CalcTestAgent UI.
 *
 * The UI server must already be running (python -m ui.server --port 8765).
 *
 * Live run:
 *   node experiments/capture_ui_screenshots.cjs --project profiles/notes.json --task D2
 *   node experiments/capture_ui_screenshots.cjs --project profiles/notes.json --task D2 \
 *     --wait-ms 22000 --stop-after-capture
 *
 * Saved v2 result (does not call a model):
 *   node experiments/capture_ui_screenshots.cjs --mode example --example notes
 */
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}
function flag(name) {
  return process.argv.includes(`--${name}`);
}

(async () => {
  const url = arg("url", "http://127.0.0.1:8765/");
  const mode = arg("mode", "live");
  const project = arg("project", "profiles/notes.json");
  const task = arg("task", "D2");
  const example = arg("example", "notes");
  const waitMs = Number(arg("wait-ms", "7000"));
  const outDir = path.resolve(arg("out", path.join(__dirname, "..", "..", "report", "figs")));
  const prefix = arg("prefix", mode === "example" ? "ui_sample" : "ui");
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(url, { waitUntil: "networkidle" });

  let status = "";
  if (mode === "example") {
    await page.locator(`[data-example="${example}"]`).click();
    await page.waitForSelector("#result-panel:not(.is-hidden)", { timeout: 15000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(outDir, `${prefix}_finished.png`) });
    await page.locator("#result-panel").scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, `${prefix}_result.png`) });
    status = await page.locator("#status-pill").innerText();
  } else {
    await page.locator(`.project-card[data-profile="${project}"]`).click();
    await page.locator(`.task-card[data-task="${task}"]`).click();
    await page.screenshot({ path: path.join(outDir, `${prefix}_workbench.png`) });
    await page.locator("#start-btn").click();
    await page.waitForSelector("#status-pill.status-running", { timeout: 15000 });
    await page.waitForTimeout(waitMs);
    await page.screenshot({ path: path.join(outDir, `${prefix}_running.png`) });
    status = await page.locator("#status-pill").innerText();
    if (flag("stop-after-capture")) {
      await page.locator("#stop-btn").click();
      await page.waitForSelector("#status-pill.status-stopped", { timeout: 30000 });
    } else {
      await page.waitForSelector("#status-pill.status-finished, #status-pill.status-failed", { timeout: 360000 });
      await page.waitForSelector("#result-panel:not(.is-hidden)", { timeout: 15000 });
      await page.screenshot({ path: path.join(outDir, `${prefix}_finished.png`) });
      await page.locator("#result-panel").scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(outDir, `${prefix}_result.png`) });
      status = await page.locator("#status-pill").innerText();
    }
  }
  console.log(JSON.stringify({ outDir, prefix, mode, status, errors }, null, 2));
  await browser.close();
})();
