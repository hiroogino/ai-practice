#!/usr/bin/env node
/**
 * data/YYYY-MM-DD.json を検証し、
 *   - data/index.json / data/articles.json
 *   - index.html / articles.html / bookmarks.html / about.html / YYYY-MM-DD/index.html
 *   - feed.xml / sitemap.xml / robots.txt
 * を生成する。公開号が0件でも空のサイトを生成する。
 *
 * 使い方: node scripts/build.mjs [--root=パス]
 */
import { readdir, readFile, writeFile, mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadCategories, loadSiteConfig } from "./lib/config.mjs";
import { renderFeed } from "./lib/feed.mjs";
import {
  buildArticlesIndex,
  renderAboutPage,
  renderArticlesPage,
  renderBookmarksPage,
  renderIndexPage,
  renderIssuePage,
  renderRobots,
  renderSitemap,
} from "./lib/pages.mjs";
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
import { normalizeUrl } from "./lib/links.mjs";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function parseRoot(argv) {
  let root = DEFAULT_ROOT;
  for (const arg of argv) {
    if (arg.startsWith("--root=")) root = path.resolve(arg.slice("--root=".length));
    else throw new Error(`不明なオプションです: ${arg}`);
  }
  return root;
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

async function removeStaleIssueDirs(root, keepDates) {
  const entries = await readdir(root, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory() || !DATE_RE.test(entry.name) || keepDates.has(entry.name)) continue;
    const indexPath = path.join(root, entry.name, "index.html");
    try {
      await stat(indexPath);
    } catch {
      continue;
    }
    await rm(path.join(root, entry.name), { recursive: true, force: true });
  }
}

async function main() {
  const root = parseRoot(process.argv.slice(2));
  const dataDir = path.join(root, "data");
  const aboutTemplate = path.join(root, "templates", "about-main.html");

  const site = await loadSiteConfig(root);
  const categories = await loadCategories(root);
  const configErrors = [...validateSite(site), ...validateCategories(categories)];
  if (configErrors.length) {
    console.error("設定エラー:\n" + configErrors.map((e) => "  - " + e).join("\n"));
    process.exit(1);
  }

  await mkdir(dataDir, { recursive: true });
  const files = await listIssueFiles(dataDir);
  const issues = [];
  const errors = [];
  for (const f of files) {
    let json;
    try {
      json = JSON.parse(await readFile(path.join(dataDir, f), "utf8"));
    } catch (e) {
      errors.push(`${f}: JSON として読めません: ${e.message}`);
      continue;
    }
    errors.push(...validateIssue(json, f, { matchFileName: true }));
    issues.push({ file: f, json });
  }
  errors.push(...collectDuplicateIds(issues));
  errors.push(...collectDuplicateSourceUrls(issues, normalizeUrl));
  if (errors.length) {
    console.error("検証エラー:\n" + errors.map((e) => "  - " + e).join("\n"));
    process.exit(1);
  }

  issues.sort((a, b) => String(a.json.issueDate).localeCompare(String(b.json.issueDate)));
  const published = issues.filter((x) => isPublicIssue(x.json));
  const latestDate = published.at(-1)?.json.issueDate ?? new Date().toISOString().slice(0, 10);

  const index = {
    site_name: site.name,
    updated: published.at(-1)?.json.issueDate ?? null,
    issues: [...published].reverse().map((x) => ({
      issueDate: x.json.issueDate,
      file: x.file,
      article_count: publishedArticles(x.json).length,
      categories: categories
        .filter((c) => publishedArticles(x.json).some((a) => a.categoryId === c.id))
        .map((c) => c.id),
    })),
  };
  await writeFile(path.join(dataDir, "index.json"), JSON.stringify(index, null, 2) + "\n", "utf8");
  await writeFile(
    path.join(dataDir, "articles.json"),
    JSON.stringify(buildArticlesIndex(site, categories, issues), null, 2) + "\n",
    "utf8"
  );

  const aboutMain = await readFile(aboutTemplate, "utf8");
  await writeFile(path.join(root, "index.html"), renderIndexPage(site, categories, issues), "utf8");
  await writeFile(path.join(root, "articles.html"), renderArticlesPage(site, categories, issues), "utf8");
  await writeFile(path.join(root, "bookmarks.html"), renderBookmarksPage(site), "utf8");
  await writeFile(path.join(root, "about.html"), renderAboutPage(site, aboutMain), "utf8");

  const keepDates = new Set(published.map((x) => x.json.issueDate));
  for (const x of published) {
    const dir = path.join(root, x.json.issueDate);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "index.html"), renderIssuePage(site, categories, x, issues), "utf8");
  }
  await removeStaleIssueDirs(root, keepDates);

  await writeFile(path.join(root, "feed.xml"), renderFeed(site, issues), "utf8");
  await writeFile(path.join(root, "sitemap.xml"), renderSitemap(site, issues, latestDate), "utf8");
  await writeFile(path.join(root, "robots.txt"), renderRobots(site), "utf8");

  console.log(
    `OK: 公開 ${published.length} 号 / 静的HTML・data/articles.json・feed.xml・sitemap.xml・robots.txt を更新しました` +
      (published.length ? `（最新: ${latestDate}）` : "（第1号準備中）")
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
