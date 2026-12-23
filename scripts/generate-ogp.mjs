#!/usr/bin/env node
/**
 * 共通 OGP 画像（1200x630 PNG）を assets/ogp.png に書き出す。
 * 日本語は IBM Plex Sans JP / Noto Sans CJK JP があればそれを使い、なければ環境の日本語フォントで描画する。
 *
 * 使い方: node scripts/generate-ogp.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { loadSiteConfig } from "./lib/config.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "assets", "ogp.png");

function ogpHtml(site) {
  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+JP:wght@500;700&display=swap">
  <style>
    @font-face {
      font-family: "OGP JP";
      src: local("IBM Plex Sans JP"), local("Noto Sans CJK JP"), local("Noto Sans JP"),
           local("WenQuanYi Micro Hei"), local("Droid Sans Fallback");
      font-weight: 400 700;
    }
    html, body { margin: 0; width: 1200px; height: 630px; }
    body {
      box-sizing: border-box;
      background: #FAF9F6;
      color: #1C1B18;
      font-family: "IBM Plex Sans JP", "OGP JP", "Noto Sans CJK JP", sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .frame {
      box-sizing: border-box;
      width: 1080px;
      height: 510px;
      border: 4px solid #1E293B;
      border-radius: 28px;
      box-shadow: 10px 10px 0 #1E293B;
      background: #FAF9F6;
      padding: 64px 72px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 28px;
    }
    .kicker {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-size: 28px;
      font-weight: 700;
      letter-spacing: 0.04em;
    }
    .dot {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: #D9383A;
    }
    h1 {
      margin: 0;
      font-size: 84px;
      line-height: 1.15;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    p {
      margin: 0;
      font-size: 36px;
      line-height: 1.4;
      font-weight: 500;
    }
  </style>
</head>
<body>
  <div class="frame">
    <div class="kicker"><span class="dot"></span>${site.frequency}</div>
    <h1>${site.name}</h1>
    <p>${site.tagline}</p>
  </div>
</body>
</html>
`;
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} が終了コード ${code} で失敗しました`));
    });
  });
}

async function screenshot(html, out, size) {
  const dir = await mkdtemp(path.join(tmpdir(), "ai-practice-ogp-"));
  const htmlPath = path.join(dir, "page.html");
  await writeFile(htmlPath, html, "utf8");
  const chrome = process.env.CHROME_PATH || "google-chrome";
  const profile = await mkdtemp(path.join(tmpdir(), "ai-practice-chrome-"));
  await run(chrome, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--no-sandbox",
    `--user-data-dir=${profile}`,
    "--virtual-time-budget=4000",
    "--timeout=8000",
    `--window-size=${size}`,
    `--screenshot=${out}`,
    `file://${htmlPath}`,
  ]);
}

async function main() {
  const site = await loadSiteConfig(ROOT);
  await mkdir(path.dirname(OUT), { recursive: true });
  await screenshot(ogpHtml(site), OUT, "1200,630");
  console.log(`OK: ${path.relative(ROOT, OUT)} を書き出しました`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
