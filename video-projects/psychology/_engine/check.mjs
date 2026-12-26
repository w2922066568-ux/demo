import { createRequire } from "node:module";
const require = createRequire("C:/Users/Administrator/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/");
const { chromium } = require("playwright");
import path from "node:path";

const dir = process.argv[2];
const name = process.argv[3];
const shots = (process.argv[4] || "").split(",").filter(Boolean).map(Number);
const OUT = path.join(dir, "_shots");

const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  args: ["--allow-file-access-from-files", "--force-device-scale-factor=1"]
});
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });

const errors = [];
page.on("console", m => { if (m.type() === "error") errors.push("CONSOLE: " + m.text()); });
page.on("pageerror", e => errors.push("PAGEERROR: " + e.message));

await page.goto("file:///" + path.join(dir, name).replace(/\\/g, "/").replace(/ /g, "%20"), { waitUntil: "load" });
await page.waitForTimeout(600);

const missing = await page.evaluate(() => {
  const need = ["stage", "heroCanvas", "curveCanvas", "progressFill", "tc", "bd0", "bd1", "bd2", "bd3",
    "c1", "c1b", "c2", "c2b1", "c2b2", "c3", "c3b1", "c3b2", "c4", "c4b", "c5", "c5b1", "c5b2", "c6",
    "c6line", "c6badge", "hl1", "hl2", "hl3", "hl4", "hl5", "hl6",
    "startOverlay", "pauseBtn", "replayBtn", "muteBtn", "safeBtn", "safeGuide"];
  return need.filter(i => !document.getElementById(i));
});
console.log("MISSING_IDS:", JSON.stringify(missing));

for (const t of shots) {
  await page.evaluate(tt => window.__renderAt(tt), t);
  await page.waitForTimeout(140);
  await page.locator("#stage").screenshot({ path: `${OUT}/${String(t).replace(".", "_")}.png` });
  console.log("shot", t);
}

// 底部文案安全区体检：所有文案块必须 y < 1410
const layout = await page.evaluate(() => {
  const res = [];
  document.querySelectorAll(".copy-block").forEach(el => {
    const r = el.getBoundingClientRect();
    res.push({ id: el.id, top: Math.round(r.top), bottom: Math.round(r.bottom) });
  });
  return res;
});
const over = layout.filter(l => l.bottom > 1410 && l.id !== "c6");
console.log("SAFE_AREA_VIOLATIONS:", JSON.stringify(over));
console.log("BLOCK_BOXES:", JSON.stringify(layout));
console.log("ERRORS:", JSON.stringify(errors, null, 1));
await browser.close();
