import { createRequire } from "node:module";
const require = createRequire("C:/Users/Administrator/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/");
const { chromium } = require("playwright");
import path from "node:path";
import fs from "node:fs/promises";

const dir = process.argv[2];
const name = process.argv[3];
const t = Number(process.argv[4]);
const out = process.argv[5];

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

const dataUrl = await page.evaluate(() => document.getElementById("heroCanvas").toDataURL("image/png"));
await fs.writeFile(out, Buffer.from(dataUrl.split(",")[1], "base64"));

const st = await page.evaluate(() => {
  const w = window.__world;
  const o = {};
  for (const k in w) if (typeof w[k] === "number") o[k] = +w[k].toFixed(3);
  return o;
});
console.log("WORLD:", JSON.stringify(st));
await browser.close();
