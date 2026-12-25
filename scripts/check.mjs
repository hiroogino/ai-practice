#!/usr/bin/env node
/**
 * 公開前の機械チェック。
 *
 * 使い方:
 *   node scripts/check.mjs
 *   node scripts/check.mjs --offline
 *   node scripts/check.mjs --exclude=path/to/exclude.json
 *
 * 除外リストは --exclude= または環境変数 AI_PRACTICE_EXCLUDE_PATH で渡す。
 * 一致したときは件数だけを表示し、ハンドル・URL・ID は出さない。
 */
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadCategories, loadSiteConfig } from "./lib/config.mjs";
import { validateFeedXml } from "./lib/feed.mjs";
import {
  DEFAULT_TIMEOUT_MS,
  checkHttp,
  checkXPostPublic,
  collectIssueLinks,
  extractXAccount,
  extractXPost,
  isTcoUrl,
  mapPool,
  normalizeUrl,
} from "./lib/links.mjs";
import {
  DATE_RE,
  collectDuplicateIds,
  collectDuplicateSourceUrls,
  isPublicIssue,
  publishedArticles,
  validateCategories,
  validateIssue,
  validateSite,
} from "./lib/validate.mjs";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function usage() {
  console.log(`使い方: node scripts/check.mjs [--offline] [--timeout=ミリ秒] [--exclude=パス] [--root=パス]

  --offline       ネットワーク確認を省略する
  --timeout=N     1件あたりの待ち時間。省略時は ${DEFAULT_TIMEOUT_MS} ミリ秒
  --exclude=パス  非公開の除外リスト。省略時は環境変数 AI_PRACTICE_EXCLUDE_PATH
  --root=パス     検査対象のルート
`);
}

function parseArgs(argv) {
  const opts = {
    offline: false,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    excludePath: process.env.AI_PRACTICE_EXCLUDE_PATH || null,
    root: DEFAULT_ROOT,
    help: false,
  };
  for (const arg of argv) {
    if (arg === "--help" || arg === "-h") opts.help = true;
    else if (arg === "--offline") opts.offline = true;
    else if (arg.startsWith("--timeout=")) {
      const n = Number(arg.slice("--timeout=".length));
      if (!Number.isFinite(n) || n <= 0) throw new Error("--timeout は正の数にしてください");
      opts.timeoutMs = n;
    } else if (arg.startsWith("--exclude=")) {
      opts.excludePath = arg.slice("--exclude=".length);
    } else if (arg.startsWith("--root=")) {
      opts.root = path.resolve(arg.slice("--root=".length));
    } else if (arg.startsWith("-")) {
      throw new Error(`不明なオプションです: ${arg}`);
    } else {
      throw new Error(`余分な引数です: ${arg}`);
    }
  }
  return opts;
}

function printSection(title) {
  console.log(`\n## ${title}`);
}

function mark(ok) {
  return ok ? "OK" : "NG";
}

async function listIssueFiles(dataDir) {
  try {
    return (await readdir(dataDir))
      .filter((f) => f.endsWith(".json") && DATE_RE.test(f.replace(/\.json$/, "")))
      .sort();
  } catch (e) {
    if (e.code === "ENOENT") return [];
    throw e;
  }
}

async function loadExclude(excludePath) {
  const raw = await readFile(excludePath, "utf8");
  const json = JSON.parse(raw);
  const accounts = Array.isArray(json.accounts) ? json.accounts.map((s) => String(s).replace(/^@/, "").toLowerCase()) : null;
  const urls = Array.isArray(json.urls) ? json.urls.map((s) => String(s)) : null;
  const postIds = Array.isArray(json.post_ids) ? json.post_ids.map((s) => String(s)) : null;
  const articleIds = Array.isArray(json.article_ids) ? json.article_ids.map((s) => String(s)) : [];
  if (!accounts || !urls || !postIds) {
    throw new Error("除外リストには accounts / urls / post_ids の配列が必要です");
  }
  return {
    accounts: new Set(accounts),
    urls: new Set(urls.map((u) => normalizeUrl(u))),
    postIds: new Set(postIds),
    articleIds: new Set(articleIds),
  };
}

async function readIfExists(filePath) {
  try {
    return await readFile(filePath, "utf8");
  } catch (e) {
    if (e.code === "ENOENT") return null;
    throw e;
  }
}

async function collectGeneratedFiles(root, publishedDates) {
  const files = ["index.html", "articles.html", "bookmarks.html", "about.html", "feed.xml", "sitemap.xml", "robots.txt", "data/articles.json"];
  for (const date of publishedDates) files.push(path.join(date, "index.html"));
  const found = [];
  for (const rel of files) {
    const full = path.join(root, rel);
    try {
      await stat(full);
      found.push({ rel, full, text: await readFile(full, "utf8") });
    } catch {
      found.push({ rel, full, text: null });
    }
  }
  return found;
}

function leakNeedles(issues) {
  const needles = [];
  for (const { json } of issues) {
    if (json.status !== "published") {
      needles.push({ kind: "issue", value: json.issueDate, label: `非公開号 ${json.issueDate}` });
    }
    for (const article of json.articles ?? []) {
      if (json.status === "published" && article.status === "published") continue;
      if (article.id) needles.push({ kind: "id", value: article.id, label: `非公開記事ID` });
      if (article.title) needles.push({ kind: "title", value: article.title, label: `非公開記事タイトル` });
    }
  }
  return needles;
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    usage();
    process.exit(1);
  }
  if (opts.help) {
    usage();
    process.exit(0);
  }

  const errors = [];
  console.log("AI Practice. 機械チェック");
  console.log(`通信確認: ${opts.offline ? "しない（--offline）" : "する"}`);

  printSection("サイト設定");
  let site;
  let categories;
  try {
    site = await loadSiteConfig(opts.root);
    categories = await loadCategories(opts.root);
  } catch (e) {
    console.log(`[${mark(false)}] 設定ファイルを読めません: ${e.message}`);
    process.exit(1);
  }
  const siteErrors = validateSite(site);
  const categoryErrors = validateCategories(categories);
  if (siteErrors.length === 0) console.log(`[${mark(true)}] config/site.json は妥当です`);
  else {
    for (const msg of siteErrors) {
      console.log(`[${mark(false)}] ${msg}`);
      errors.push(msg);
    }
  }
  if (categoryErrors.length === 0) console.log(`[${mark(true)}] config/categories.json は妥当です`);
  else {
    for (const msg of categoryErrors) {
      console.log(`[${mark(false)}] ${msg}`);
      errors.push(msg);
    }
  }

  printSection("号データ");
  const files = await listIssueFiles(path.join(opts.root, "data"));
  const issues = [];
  if (files.length === 0) console.log(`[${mark(true)}] data/ に号ファイルはありません`);
  for (const f of files) {
    let json;
    try {
      json = JSON.parse(await readFile(path.join(opts.root, "data", f), "utf8"));
    } catch (e) {
      const msg = `${f}: JSON として読めません: ${e.message}`;
      console.log(`[${mark(false)}] ${msg}`);
      errors.push(msg);
      continue;
    }
    const schemaErrors = validateIssue(json, f, { matchFileName: true });
    if (schemaErrors.length === 0) console.log(`[${mark(true)}] ${f}`);
    else {
      for (const msg of schemaErrors) {
        console.log(`[${mark(false)}] ${msg}`);
        errors.push(msg);
      }
    }
    issues.push({ file: f, json });
  }
  const idErrors = collectDuplicateIds(issues);
  const urlErrors = collectDuplicateSourceUrls(issues, normalizeUrl);
  if (idErrors.length === 0) console.log(`[${mark(true)}] 記事IDの重複はありません`);
  else {
    for (const msg of idErrors) {
      console.log(`[${mark(false)}] ${msg}`);
      errors.push(msg);
    }
  }
  if (urlErrors.length === 0) console.log(`[${mark(true)}] 出典URLの重複はありません`);
  else {
    for (const msg of urlErrors) {
      console.log(`[${mark(false)}] ${msg}`);
      errors.push(msg);
    }
  }

  printSection("生成物");
  const published = issues.filter((x) => isPublicIssue(x.json));
  const generated = await collectGeneratedFiles(
    opts.root,
    published.map((x) => x.json.issueDate)
  );
  for (const file of generated) {
    if (file.text == null) {
      const msg = `${file.rel} がありません。先に node scripts/build.mjs を実行してください`;
      console.log(`[${mark(false)}] ${msg}`);
      errors.push(msg);
    } else {
      console.log(`[${mark(true)}] ${file.rel}`);
    }
  }

  const feed = generated.find((f) => f.rel === "feed.xml")?.text;
  if (feed) {
    const feedErrors = validateFeedXml(feed, { publishedCount: published.length });
    if (feedErrors.length === 0) console.log(`[${mark(true)}] feed.xml は妥当な RSS 2.0 です`);
    else {
      for (const msg of feedErrors) {
        console.log(`[${mark(false)}] ${msg}`);
        errors.push(msg);
      }
    }
  }

  const needles = leakNeedles(issues);
  let leakHits = 0;
  for (const file of generated) {
    if (!file.text) continue;
    if (file.rel === "about.html") {
      if (/config\/|exclude\.json|data\/|scripts\//.test(file.text)) {
        const msg = "about.html に内部パスが含まれています";
        console.log(`[${mark(false)}] ${msg}`);
        errors.push(msg);
      }
    }
    for (const needle of needles) {
      if (needle.kind === "issue") {
        if (file.rel === `${needle.value}/index.html` || file.text.includes(`/${needle.value}/`) || file.text.includes(`${needle.value}/index.html`)) {
          leakHits++;
        }
      } else if (needle.value && file.text.includes(needle.value)) {
        leakHits++;
      }
    }
  }
  if (leakHits === 0) console.log(`[${mark(true)}] 下書き・非公開の内容は生成物に含まれていません`);
  else {
    const msg = `下書きまたは非公開の内容が生成物に ${leakHits} 件含まれています`;
    console.log(`[${mark(false)}] ${msg}`);
    errors.push(msg);
  }

  printSection("除外リスト");
  if (!opts.excludePath) {
    console.log("[省略] 除外リストは指定されていません");
  } else {
    let exclude;
    try {
      exclude = await loadExclude(path.resolve(opts.excludePath));
    } catch (e) {
      const msg = `除外リストを読めません: ${e.message}`;
      console.log(`[${mark(false)}] ${msg}`);
      errors.push(msg);
      exclude = null;
    }
    if (exclude) {
      let hits = 0;
      for (const { file, json } of issues) {
        for (const article of json.articles ?? []) {
          if (article?.id && exclude.articleIds.has(article.id)) hits++;
          for (const src of article.sources ?? []) {
            if (!src?.url) continue;
            const post = extractXPost(src.url);
            const account = (post?.account || extractXAccount(src.url) || "").toLowerCase();
            if (account && exclude.accounts.has(account)) hits++;
            if (exclude.urls.has(normalizeUrl(src.url))) hits++;
            if (post && exclude.postIds.has(post.postId)) hits++;
          }
        }
      }
      if (hits === 0) console.log(`[${mark(true)}] 除外リストに一致する項目はありません`);
      else {
        console.log(`[${mark(false)}] 除外リストに一致する項目が ${hits} 件あります`);
        errors.push(`exclude:${hits}`);
      }
    }
  }

  const links = issues.flatMap(({ file, json }) => collectIssueLinks(json, file, { publishedOnly: true }));
  printSection("リンクの存在確認");
  if (opts.offline) {
    console.log("[省略] --offline のため HTTP 確認は行いません");
  } else if (links.length === 0) {
    console.log("[OK] 確認するリンクはありません");
  } else {
    const results = await mapPool(links, 5, async (row) => {
      const http = await checkHttp(row.url, opts.timeoutMs);
      let x = { applicable: false, ok: true };
      const candidate = http.expandedUrl && extractXPost(http.expandedUrl) ? http.expandedUrl : row.url;
      if (extractXPost(candidate) || extractXPost(row.url) || isTcoUrl(row.url)) {
        const xUrl = extractXPost(candidate) ? candidate : extractXPost(row.url) ? row.url : http.expandedUrl;
        if (xUrl && extractXPost(xUrl)) x = await checkXPostPublic(xUrl, opts.timeoutMs);
      }
      return { row, http, x };
    });
    for (const { row, http, x } of results) {
      const expanded = http.expandedUrl && http.expandedUrl !== row.url ? ` → ${http.expandedUrl}` : "";
      if (!http.ok) {
        const msg = `${row.where} ${row.url}${expanded} を確認できませんでした（${http.error}）`;
        console.log(`[${mark(false)}] ${msg}`);
        errors.push(msg);
      } else if (x.applicable && !x.ok) {
        const msg = `${row.where} ${row.url}${expanded} のX投稿を公開状態として確認できませんでした（${x.error}）`;
        console.log(`[${mark(false)}] ${msg}`);
        errors.push(msg);
      } else {
        const extra = x.applicable ? " / X投稿は公開中" : "";
        console.log(`[${mark(true)}] ${row.url}${expanded} （HTTP ${http.status}${extra}）`);
      }
    }
  }

  console.log("\n## 結果");
  if (errors.length) {
    console.log(`エラー ${errors.length}件。公開前に直してください。`);
    process.exit(1);
  }
  console.log("エラーはありません。");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
