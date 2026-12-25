#!/usr/bin/env node
/**
 * 一時ディレクトリのフィクスチャでビルドとチェックを検証する。
 * 使い方: node scripts/test.mjs
 */
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const WEEKLY =
  "今週は検索体験の更新と、マーケティング現場での生成AI活用、プロダクト設計への組み込み、業務フローの自動化が同時に進みました。公開情報から確認できた事実だけを拾い、実務で試すときの注意点と、まだ仮説にとどまる活用案を分けて整理しています。特定ツールの宣伝ではなく、再現できる手順と判断材料を優先しています。あわせて、出典の種類と検証状況を記事ごとに分けて示し、読み手が元の投稿や記事へ戻れるようにしています。";

function run(cmd, args, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      cwd: options.cwd ?? ROOT,
      env: { ...process.env, ...(options.env ?? {}) },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => {
      stdout += d;
    });
    child.stderr.on("data", (d) => {
      stderr += d;
    });
    child.on("exit", (code) => resolve({ code, stdout, stderr }));
  });
}

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

function article(overrides) {
  return {
    id: "pub-search-1",
    categoryId: "search",
    tags: ["検索"],
    title: "公開記事タイトルAAA",
    summary: "公開情報に書かれていた事実です。",
    insight: "検索導線の変化が実務に影響します。",
    application: "既存の調査手順に組み込めるか確認します。",
    isHypothesis: false,
    sources: [
      {
        url: "https://example.com/public-article",
        author: "Example Author",
        publishedAt: "2026-12-19",
        type: "公式発表・公式資料",
      },
    ],
    verification: { status: "unverified", note: "一次情報を確認中" },
    publishedAt: "2026-12-20T09:00:00+09:00",
    updatedAt: "2026-12-20T09:00:00+09:00",
    status: "published",
    corrections: [],
    ...overrides,
  };
}

async function writeIssue(dir, issue) {
  await writeFile(path.join(dir, "data", `${issue.issueDate}.json`), JSON.stringify(issue, null, 2) + "\n");
}

async function main() {
  const work = await mkdtemp(path.join(tmpdir(), "ai-practice-test-"));
  const results = [];
  const pass = (name) => results.push({ name, ok: true });
  try {
    for (const rel of [
      "config",
      "templates",
      "scripts",
      "ds",
      "assets",
      "site.css",
      "site.js",
      "site.webmanifest",
      "favicon.svg",
    ]) {
      await cp(path.join(ROOT, rel), path.join(work, rel), { recursive: true });
    }
    await mkdir(path.join(work, "data"), { recursive: true });

    let built = await run("node", [path.join(work, "scripts", "build.mjs"), `--root=${work}`]);
    assert(built.code === 0, `empty build failed: ${built.stderr || built.stdout}`);
    const emptyIndex = await readFile(path.join(work, "index.html"), "utf8");
    const emptyFeed = await readFile(path.join(work, "feed.xml"), "utf8");
    assert(emptyIndex.includes("第1号準備中"), "empty index should show 第1号準備中");
    assert(emptyIndex.includes("M13.2 7.2Q14.9 14.7 22.4 16.4"), "header should use the sparkle service icon");
    assert(emptyIndex.includes('class="ods-hero__brace"'), "hero title should include amber braces");
    assert(emptyIndex.includes("site-frequency-badge"), "hero should show the frequency pill badge");
    assert(emptyIndex.includes('src="./assets/hero-illustration.svg"'), "empty top page should include the hero illustration");
    assert(emptyIndex.includes('alt="" aria-hidden="true" width="400" height="280" decoding="async"'), "hero illustration should be decorative");
    assert(emptyFeed.includes('<rss version="2.0">'), "empty feed should be RSS 2.0");
    assert(!emptyFeed.includes("<item>"), "empty feed should have no items");
    pass("0 published issues still build");

    await writeIssue(work, {
      issueDate: "2026-12-20",
      publishedAt: "2026-12-20T09:00:00+09:00",
      weeklySummary: WEEKLY,
      status: "published",
      articles: [
        article({}),
        article({
          id: "draft-hidden-1",
          title: "下書き記事タイトルBBB",
          status: "draft",
          sources: [
            {
              url: "https://example.com/draft-article",
              author: "Draft Author",
              publishedAt: "2026-12-19",
              type: "実践者による報告",
            },
          ],
        }),
        article({
          id: "pub-marketing-1",
          categoryId: "marketing",
          title: "公開マーケ記事CCC",
          isHypothesis: true,
          verification: { status: "partial", note: "一部の手順を確認済み" },
          sources: [
            {
              url: "https://x.com/example_author/status/111",
              author: "@example_author",
              publishedAt: "2026-12-18",
              type: "実践者による報告",
            },
          ],
        }),
        article({
          id: "pub-workflow-1",
          categoryId: "workflow",
          title: "公開業務記事EEE",
          verification: { status: "verified", note: "編集部で再現を確認" },
          sources: [
            {
              url: "https://example.com/workflow-article",
              author: "Workflow Author",
              publishedAt: "2026-12-19",
              type: "公式発表・公式資料",
            },
          ],
        }),
      ],
    });
    await writeIssue(work, {
      issueDate: "2026-12-27",
      publishedAt: "2026-12-27T09:00:00+09:00",
      weeklySummary: WEEKLY,
      status: "draft",
      articles: [
        article({
          id: "draft-issue-article",
          title: "下書き号の記事DDD",
          sources: [
            {
              url: "https://example.com/draft-issue",
              author: "Draft Issue",
              publishedAt: "2026-12-26",
              type: "公式発表・公式資料",
            },
          ],
        }),
      ],
    });

    built = await run("node", [path.join(work, "scripts", "build.mjs"), `--root=${work}`]);
    assert(built.code === 0, `fixture build failed: ${built.stderr || built.stdout}`);

    const indexHtml = await readFile(path.join(work, "index.html"), "utf8");
    const issueHtml = await readFile(path.join(work, "2026-12-20", "index.html"), "utf8");
    const feed = await readFile(path.join(work, "feed.xml"), "utf8");
    const sitemap = await readFile(path.join(work, "sitemap.xml"), "utf8");
    const articlesHtml = await readFile(path.join(work, "articles.html"), "utf8");
    const bookmarksHtml = await readFile(path.join(work, "bookmarks.html"), "utf8");
    const articlesJson = await readFile(path.join(work, "data", "articles.json"), "utf8");

    assert(indexHtml.includes("公開記事タイトルAAA"), "published article missing from index");
    assert(indexHtml.includes("公開マーケ記事CCC"), "second published article missing");
    assert(indexHtml.includes("活用仮説"), "hypothesis label missing");
    assert(indexHtml.includes("今週のAI活用トレンド"), "weekly summary heading missing");
    assert(indexHtml.includes("元の記事を見る"), "web source label missing");
    assert(indexHtml.includes("元の投稿を見る"), "X source label missing");
    assert(!indexHtml.includes("下書き記事タイトルBBB"), "draft article leaked to index");
    assert(!indexHtml.includes("下書き号の記事DDD"), "draft issue leaked to index");
    assert(!indexHtml.includes("draft-hidden-1"), "draft article id leaked to index");
    assert(issueHtml.includes("要約") && issueHtml.includes("注目ポイント") && issueHtml.includes("実務への活かし方"), "card labels missing");
    assert(issueHtml.includes("編集部未検証"), "verification label missing");
    assert(issueHtml.includes("article-verification--unverified"), "unverified badge missing");
    assert(issueHtml.includes("article-verification--partial"), "partial badge missing");
    assert(issueHtml.includes("article-verification--verified"), "verified badge missing");
    assert(indexHtml.includes("{") && indexHtml.includes("AI Practice."), "branded hero title missing");
    assert(indexHtml.includes("site-frequency-badge"), "top page should keep the frequency pill badge");
    assert(!issueHtml.includes("site-frequency-badge"), "issue page should not show the frequency pill badge");
    assert(indexHtml.includes('src="./assets/hero-illustration.svg"'), "top page should use the root-relative hero illustration");
    assert(!issueHtml.includes("hero-illustration"), "issue page should not include the hero illustration");
    assert(indexHtml.includes('class="site-hero-illustration"'), "top page should wrap the hero illustration");
    assert(!issueHtml.includes('class="site-hero-illustration"'), "issue page should not wrap the hero illustration");
    assert(!/(^|[^0-9A-Fa-f])#0?1(?![0-9A-Fa-f])/.test(issueHtml), "sequential numbering should not appear");
    assert(feed.includes("<item>"), "feed should contain published issue");
    assert((feed.match(/<item>/g) ?? []).length === 1, "feed should have one item per published issue");
    assert(feed.includes("https://hiroogino.github.io/ai-practice/2026-12-20/"), "feed link missing");
    assert(feed.includes('guid isPermaLink="true"'), "feed guid missing");
    assert(!sitemap.includes("2026-12-27"), "draft issue leaked to sitemap");
    assert(sitemap.includes("2026-12-20"), "published issue missing from sitemap");
    assert(sitemap.includes("articles.html"), "articles page missing from sitemap");
    assert(indexHtml.includes('href="./articles.html"'), "header should link to articles list");
    assert(indexHtml.includes('href="./bookmarks.html"'), "header should link to bookmarks");
    assert(indexHtml.includes("site-bookmark-toggle"), "index cards should include favorite buttons");
    assert(indexHtml.includes("site-category-tag"), "index cards should include category badges");
    assert(articlesHtml.includes("すべて (3)"), "articles page should list published counts");
    assert(articlesHtml.includes("公開記事タイトルAAA"), "published article missing from articles list");
    assert(!articlesHtml.includes("下書き記事タイトルBBB"), "draft article leaked to articles list");
    assert(articlesHtml.includes("data-articles-search"), "articles search form missing");
    assert(bookmarksHtml.includes("お気に入り"), "bookmarks page heading missing");
    assert(articlesJson.includes("pub-search-1"), "articles.json should include published ids");
    assert(!articlesJson.includes("draft-hidden-1"), "draft article leaked to articles.json");
    const beacon = "https://static.cloudflareinsights.com/beacon.min.js";
    assert(indexHtml.includes(beacon) && issueHtml.includes(beacon) && articlesHtml.includes(beacon) && bookmarksHtml.includes(beacon), "Cloudflare beacon missing");
    assert(indexHtml.includes("3d3f135fa9024616bb56a9a07f6d828e"), "Cloudflare token missing");
    pass("published/draft filtering and RSS");

    const checked = await run("node", [path.join(work, "scripts", "check.mjs"), `--root=${work}`, "--offline"]);
    assert(checked.code === 0, `check failed: ${checked.stdout}\n${checked.stderr}`);
    pass("check passes on published fixtures");

    const excludePath = path.join(work, "private-exclude.json");
    await writeFile(
      excludePath,
      JSON.stringify(
        {
          accounts: ["example_author"],
          urls: [],
          post_ids: [],
          article_ids: [],
        },
        null,
        2
      )
    );
    const excluded = await run("node", [
      path.join(work, "scripts", "check.mjs"),
      `--root=${work}`,
      "--offline",
      `--exclude=${excludePath}`,
    ]);
    const excludeOut = `${excluded.stdout}\n${excluded.stderr}`;
    assert(excluded.code !== 0, "exclude match should fail the check");
    assert(/除外リストに一致する項目が \d+ 件あります/.test(excludeOut), "exclude failure should print only the match count");
    assert(!excludeOut.includes("example_author"), "exclude output must not print handles");
    assert(!excludeOut.includes("https://x.com/example_author/status/111"), "exclude output must not print URLs");
    assert(!excludeOut.includes("111"), "exclude output must not print post IDs");
    pass("exclude list prints count only");

    const about = await readFile(path.join(work, "about.html"), "utf8");
    assert(!about.includes("config/"), "about.html must not mention internal paths");
    assert(!about.includes("exclude.json"), "about.html must not mention exclude.json");
    assert(about.includes("Written with Grok"), "about.html should mention Written with Grok");
    assert(about.includes("https://forms.gle/XoEL1Zcfubtj6U7B7"), "about.html should link the contact form");
    assert(about.includes("article-verification--unverified"), "about unverified badge missing");
    assert(about.includes("article-verification--partial"), "about partial badge missing");
    assert(about.includes("article-verification--verified"), "about verified badge missing");
    assert(!about.includes("site-frequency-badge"), "about page should not show the frequency pill badge");
    assert(!about.includes("hero-illustration"), "about page should not include the hero illustration");
    assert(!articlesHtml.includes("hero-illustration"), "articles page should not include the hero illustration");
    assert(!bookmarksHtml.includes("hero-illustration"), "bookmarks page should not include the hero illustration");
    assert(!articlesHtml.includes("site-frequency-badge"), "articles page should not show the frequency pill badge");
    assert(!bookmarksHtml.includes("site-frequency-badge"), "bookmarks page should not show the frequency pill badge");
    pass("about page public copy");

    console.log(results.map((r) => `OK  ${r.name}`).join("\n"));
    console.log(`\n${results.length} tests passed`);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
