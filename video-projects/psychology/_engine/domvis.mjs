import { createRequire } from "node:module";
const require = createRequire("C:/Users/Administrator/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/");
const { chromium } = require("playwright");
import path from "node:path";

const dir = process.argv[2];
const name = process.argv[3];
const t = Number(process.argv[4]);

const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  args: ["--allow-file-access-from-files"]
});
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on("pageerror", e => console.log("PAGEERROR:", e.message));
await page.goto("file:///" + path.join(dir, name).replace(/\\/g, "/").replace(/ /g, "%20"), { waitUntil: "load" });
await page.waitForTimeout(500);
await page.evaluate(tt => window.__renderAt(tt), t);
await page.waitForTimeout(200);

const vis = await page.evaluate(() => {
  const out = [];
  document.querySelectorAll("#stage *").forEach(el => {
    let op = 1;
    let node = el;
    while (node && node.id !== "stage") {
      op *= parseFloat(getComputedStyle(node).opacity);
      node = node.parentElement;
    }
    const r = el.getBoundingClientRect();
    if (op > 0.03 && r.width > 4 && r.height > 4) {
      out.push({ tag: el.tagName, id: el.id, cls: String(el.className).slice(0, 40), op: +op.toFixed(2), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), txt: (el.textContent || "").trim().slice(0, 14) });
    }
  });
  return out;
});
vis.forEach(v => console.log(JSON.stringify(v)));
await browser.close();
