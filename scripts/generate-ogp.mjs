#!/usr/bin/env node
/**
 * 共通 OGP 画像（1200x630 PNG）を assets/ogp.png に書き出す。
 * 日本語は IBM Plex Sans JP / Noto Sans CJK JP があればそれを使い、なければ環境の日本語フォントで描画する。
 *
 * 使い方: node scripts/generate-ogp.mjs
 */
import { mkdir, writeFile, stat, rm } from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { loadSiteConfig } from "./lib/config.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "assets", "ogp.png");

const SPARKLE_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="68" height="68" viewBox="0 0 30 30" fill="none" aria-hidden="true">
  <rect x="0.75" y="0.75" width="28.5" height="28.5" rx="7.25" fill="#EDA318" stroke="#1E293B" stroke-width="1.5"/>
  <path d="M13.2 7.2Q14.9 14.7 22.4 16.4Q14.9 18.1 13.2 25.6Q11.5 18.1 4 16.4Q11.5 14.7 13.2 7.2Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M22.6 4.2Q23.2 7 26 7.6Q23.2 8.2 22.6 11Q22 8.2 19.2 7.6Q22 7 22.6 4.2Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.3" stroke-linejoin="round"/>
  <circle cx="22.8" cy="22.4" r="2.4" fill="#D9383A" stroke="#1E293B" stroke-width="1.3"/>
</svg>`;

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
      font-family: "IBM Plex Sans JP";
      src: local("IBM Plex Sans JP Medium"), local("IBM Plex Sans JP");
      font-weight: 500;
    }
    @font-face {
      font-family: "IBM Plex Sans JP";
      src: local("IBM Plex Sans JP"), local("IBM Plex Sans JP Bold");
      font-weight: 700;
    }
    @font-face {
      font-family: "OGP JP";
      src: local("IBM Plex Sans JP"), local("IBM Plex Sans JP Medium"), local("Noto Sans CJK JP"),
           local("Noto Sans JP"), local("WenQuanYi Micro Hei"), local("Droid Sans Fallback");
      font-weight: 400 700;
    }
    html, body { margin: 0; width: 1200px; height: 630px; }
    body {
      box-sizing: border-box;
      width: 1200px;
      height: 630px;
      padding: 52px 58px;
      background-color: #F8F9FA;
      background-image: radial-gradient(circle, #DCE1E7 1.5px, transparent 1.5px);
      background-size: 14px 14px;
      color: #1E293B;
      font-family: "IBM Plex Sans JP", "OGP JP", "Noto Sans CJK JP", "Noto Sans JP",
                   "WenQuanYi Micro Hei", "Droid Sans Fallback", sans-serif;
    }
    .card {
      box-sizing: border-box;
      width: 100%;
      height: 100%;
      background: #FFFFFF;
      border: 4px solid #1E293B;
      border-radius: 28px;
      box-shadow: 10px 10px 0 #1E293B;
      padding: 54px 68px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 8px 18px;
      background: #FEF3C7;
      border: 2.5px solid #1E293B;
      border-radius: 999px;
      color: #1E293B;
      font-size: 24px;
      font-weight: 700;
      line-height: 1;
    }
    .dot {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #D9383A;
      flex-shrink: 0;
    }
    .icon {
      width: 68px;
      height: 68px;
      flex-shrink: 0;
    }
    .icon svg { display: block; width: 68px; height: 68px; }
    .main { display: flex; flex-direction: column; gap: 18px; }
    h1 {
      margin: 0;
      font-size: 88px;
      line-height: 1.15;
      font-weight: 700;
      color: #1E293B;
      letter-spacing: -0.02em;
    }
    .brace {
      color: #EDA318;
    }
    .brace--open { margin-right: 16px; }
    .brace--close { margin-left: 16px; }
    .tagline {
      margin: 0;
      font-size: 38px;
      line-height: 1.4;
      font-weight: 700;
      color: #1E293B;
    }
    .footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;
      border-top: 2px solid #DCE1E7;
      padding-top: 22px;
      color: #364456;
      font-size: 22px;
      font-weight: 500;
      line-height: 1.4;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="top">
      <div class="pill"><span class="dot"></span>${site.frequency}</div>
      <div class="icon">${SPARKLE_ICON}</div>
    </div>
    <div class="main">
      <h1><span class="brace brace--open">{</span>${site.name}<span class="brace brace--close">}</span></h1>
      <p class="tagline">${site.tagline}</p>
    </div>
    <div class="footer">
      <span>生成AIを実務に活かすための週刊リサーチメディア</span>
      <span>by ${site.operatorName}</span>
    </div>
  </div>
</body>
</html>
`;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fileReady(filePath) {
  try {
    const info = await stat(filePath);
    return info.size > 0;
  } catch {
    return false;
  }
}

async function screenshot(html, out, size) {
  const dir = await mkdtemp(path.join(tmpdir(), "ai-practice-ogp-"));
  const htmlPath = path.join(dir, "page.html");
  await writeFile(htmlPath, html, "utf8");
  await rm(out, { force: true });
  const chrome = process.env.CHROME_PATH || "google-chrome";
  const profile = await mkdtemp(path.join(tmpdir(), "ai-practice-chrome-"));
  const child = spawn(
    chrome,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--no-sandbox",
      `--user-data-dir=${profile}`,
      "--virtual-time-budget=8000",
      "--timeout=15000",
      `--window-size=${size}`,
      `--screenshot=${out}`,
      `file://${htmlPath}`,
    ],
    { stdio: "inherit" }
  );

  const started = Date.now();
  let exitCode = null;
  child.on("error", (err) => {
    exitCode = err;
  });
  child.on("exit", (code) => {
    exitCode = code;
  });

  while (Date.now() - started < 20000) {
    if (await fileReady(out)) {
      await wait(250);
      if (child.exitCode == null) child.kill("SIGTERM");
      await wait(200);
      if (child.exitCode == null) child.kill("SIGKILL");
      return;
    }
    if (exitCode !== null) break;
    await wait(150);
  }

  if (child.exitCode == null) child.kill("SIGKILL");
  if (await fileReady(out)) return;
  if (exitCode instanceof Error) throw exitCode;
  throw new Error(`${chrome} が OGP 画像を書き出せませんでした`);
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
