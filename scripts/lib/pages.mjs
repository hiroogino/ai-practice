/**
 * トップ・記事一覧・号別・お気に入り・このサイトについて の HTML を組み立てる。
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { absUrl } from "./config.mjs";
import { esc } from "./markup.mjs";
import { isPublicIssue, publishedArticles } from "./validate.mjs";
import { isXUrl } from "./links.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const BRAND_ICON = `<svg class="ods-header__icon" xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 30 30" fill="none" aria-hidden="true" focusable="false">
  <rect x="0.75" y="0.75" width="28.5" height="28.5" rx="7.25" fill="#EDA318" stroke="#1E293B" stroke-width="1.5"/>
  <path d="M13.2 7.2Q14.9 14.7 22.4 16.4Q14.9 18.1 13.2 25.6Q11.5 18.1 4 16.4Q11.5 14.7 13.2 7.2Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M22.6 4.2Q23.2 7 26 7.6Q23.2 8.2 22.6 11Q22 8.2 19.2 7.6Q22 7 22.6 4.2Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.3" stroke-linejoin="round"/>
  <circle cx="22.8" cy="22.4" r="2.4" fill="#D9383A" stroke="#1E293B" stroke-width="1.3"/>
</svg>`;

const EXTERNAL_ICON = `<svg class="ods-icon ods-icon--16" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 5h5v5"></path><path d="M10 14L19 5"></path><path d="M19 13v6H5V5h6"></path></svg>`;

const X_SHARE_ICON = `<svg class="ods-icon ods-icon--16" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.727-8.835L1.254 2.25H8.08l4.253 5.622L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path></svg>`;

const BOOKMARK_HEART_ICON = `<svg class="site-bookmark-toggle__icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="site-bookmark-toggle__heart" d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;

const BACK_TO_TOP_ICON = `<svg class="site-back-to-top__icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 19V5"></path><path d="m5 12 7-7 7 7"></path></svg>`;

const VERIFICATION_LABELS = {
  unverified: "編集部未検証",
  partial: "一部検証",
  verified: "検証済み",
};

function prefix(depth) {
  return depth === 0 ? "./" : "../".repeat(depth);
}

function issueHref(depth, date) {
  return `${prefix(depth)}${date}/`;
}

function homeHref(depth) {
  return `${prefix(depth)}index.html`;
}

function aboutHref(depth, hash = "") {
  return `${prefix(depth)}about.html${hash}`;
}

function articlesHref(depth, categoryId = "") {
  const base = `${prefix(depth)}articles.html`;
  if (!categoryId) return base;
  return `${base}?category=${encodeURIComponent(categoryId)}`;
}

function bookmarksHref(depth) {
  return `${prefix(depth)}bookmarks.html`;
}

function feedHref(depth) {
  return `${prefix(depth)}feed.xml`;
}

function articleAnchorHref(depth, date, articleId) {
  return `${issueHref(depth, date)}#article-${articleId}`;
}

function shareOnXHref(site) {
  const via = String(site.operatorHandle || "").replace(/^@/, "");
  const params = new URLSearchParams({
    text: site.xShareText,
    url: site.baseUrl,
    via,
  });
  return `https://x.com/intent/post?${params.toString()}`;
}

function publicIssues(issuesOldestFirst) {
  return issuesOldestFirst.filter((x) => isPublicIssue(x.json));
}

function categoryMap(categories) {
  return new Map(categories.map((c) => [c.id, c]));
}

function groupedArticles(issue, categories) {
  const articles = publishedArticles(issue);
  return categories
    .map((category) => ({
      category,
      articles: articles.filter((a) => a.categoryId === category.id),
    }))
    .filter((group) => group.articles.length > 0);
}

function sourceLinkLabel(url) {
  return isXUrl(url) ? "元の投稿を見る" : "元の記事を見る";
}

function formatSourceDate(value) {
  if (!value) return "";
  return String(value).slice(0, 10);
}

function verificationKey(status) {
  return VERIFICATION_LABELS[status] ? status : "unverified";
}

function verificationLabel(status) {
  return VERIFICATION_LABELS[verificationKey(status)];
}

export function loadCloudflareWebAnalyticsToken(root = ROOT) {
  const analyticsPath = path.join(root, "config", "analytics.json");
  let raw;
  try {
    raw = JSON.parse(readFileSync(analyticsPath, "utf8"));
  } catch (e) {
    if (e && e.code === "ENOENT") return "";
    throw new Error(`config/analytics.json を読めません: ${e.message}`);
  }
  const token = raw?.cloudflareWebAnalytics?.token;
  return typeof token === "string" ? token.trim() : "";
}

function renderCloudflareWebAnalytics() {
  const token = loadCloudflareWebAnalyticsToken();
  if (!token) return "";
  return `<!-- Cloudflare Web Analytics --><script defer src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "${token}"}'></script><!-- End Cloudflare Web Analytics -->`;
}

function renderHead({ site, title, description, canonical, depth, extraHead = "" }) {
  const base = prefix(depth);
  const image = absUrl(site, "/assets/ogp.png");
  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${esc(canonical)}">
  <link rel="alternate" type="application/rss+xml" title="${esc(site.name)}" href="${esc(absUrl(site, "/feed.xml"))}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${esc(site.name)}">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:image" content="${esc(image)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(site.ogImageAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${esc(image)}">
  <meta name="twitter:image:alt" content="${esc(site.ogImageAlt)}">
  <meta name="color-scheme" content="light">
  <meta name="theme-color" content="#EDA318">
  <link rel="icon" type="image/svg+xml" href="${base}assets/favicon.svg">
  <link rel="icon" type="image/png" href="${base}favicon-32.png" sizes="32x32">
  <link rel="icon" href="${base}favicon.ico" sizes="16x16 32x32">
  <link rel="apple-touch-icon" href="${base}apple-touch-icon.png" sizes="180x180">
  <link rel="manifest" href="${base}site.webmanifest">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@200;400;500&family=Geist+Mono:wght@400;500&family=IBM+Plex+Sans+JP:wght@400;500;700&family=Noto+Serif+JP:wght@400;700&display=swap">
  <link rel="stylesheet" href="${base}ds/core.css">
  <link rel="stylesheet" href="${base}ds/theme-portfolio.css">
  <link rel="stylesheet" href="${base}ds/type-media.css">
  <link rel="stylesheet" href="${base}ds/components.css">
  <link rel="stylesheet" href="${base}site.css">
  ${extraHead}
</head>`;
}

function renderHeader({ site, depth, current }) {
  const topCurrent = current === "top";
  const articlesCurrent = current === "articles";
  const bookmarksCurrent = current === "bookmarks";
  const aboutCurrent = current === "about";
  return `  <a class="site-skip-link" href="#main">本文へ移動</a>
  <header class="ods-header">
    <div class="ods-header__bar">
      <a class="ods-header__brand" href="${homeHref(depth)}">
        ${BRAND_ICON}
        <span class="ods-header__brand-name">${esc(site.name)}</span>
      </a>
      <div class="ods-header__panel" id="ods-header-menu-media">
        <nav class="ods-header__nav" aria-label="主要ナビゲーション">
          <ul class="ods-header__list">
          <li class="ods-header__item">
            <a class="ods-header__link${topCurrent ? " ods-header__link--current" : ""}" href="${homeHref(depth)}"${topCurrent ? ' aria-current="page"' : ""}>
              <span class="ods-header__link-label">トップ</span>
            </a>
          </li>
          <li class="ods-header__item">
            <a class="ods-header__link${articlesCurrent ? " ods-header__link--current" : ""}" href="${articlesHref(depth)}"${articlesCurrent ? ' aria-current="page"' : ""}>
              <span class="ods-header__link-label">記事一覧</span>
            </a>
          </li>
          <li class="ods-header__item">
            <a class="ods-header__link" href="${homeHref(depth)}#backnumber">
              <span class="ods-header__link-label">バックナンバー</span>
            </a>
          </li>
          <li class="ods-header__item">
            <a class="ods-header__link${bookmarksCurrent ? " ods-header__link--current" : ""}" href="${bookmarksHref(depth)}"${bookmarksCurrent ? ' aria-current="page"' : ""}>
              <span class="site-header-bookmarks-label">
                <span class="ods-header__link-label">お気に入り</span>
                <span class="site-bookmark-count" data-bookmark-count hidden></span>
              </span>
            </a>
          </li>
          <li class="ods-header__item">
            <a class="ods-header__link${aboutCurrent ? " ods-header__link--current" : ""}" href="${aboutHref(depth)}"${aboutCurrent ? ' aria-current="page"' : ""}>
              <span class="ods-header__link-label">このサイトについて</span>
            </a>
          </li>
          </ul>
        </nav>
      </div>
      <button
        class="ods-header__menu-button"
        type="button"
        aria-expanded="false"
        aria-controls="ods-header-menu-media"
        aria-label="メニューを開く"
      >
        <span class="ods-header__bars" aria-hidden="true">
          <span class="ods-header__bar-line"></span>
          <span class="ods-header__bar-line"></span>
          <span class="ods-header__bar-line"></span>
        </span>
      </button>
    </div>
    <div class="ods-header__backdrop"></div>
  </header>`;
}

function renderBackToTop() {
  return `  <button class="site-back-to-top" type="button" hidden inert data-back-to-top aria-label="ページ上部へ戻る">
    ${BACK_TO_TOP_ICON}
  </button>`;
}

function renderFooter({ site, depth }) {
  const base = prefix(depth);
  const analytics = renderCloudflareWebAnalytics();
  return `  <footer class="ods-footer">
    <div class="ods-footer__inner">
      <div class="ods-footer__brand">
        <p class="ods-footer__name">${esc(site.name)}</p>
        <p class="site-footer-thanks">
          <a class="ods-link" href="${aboutHref(depth, "#contact")}">このサイトについて・訂正／削除窓口</a>
        </p>
      </div>
      <nav class="ods-footer__nav" aria-label="フッターナビゲーション">
        <ul class="ods-footer__list">
          <li class="ods-footer__item"><a class="ods-footer__link" href="${homeHref(depth)}">トップ</a></li>
          <li class="ods-footer__item"><a class="ods-footer__link" href="${articlesHref(depth)}">記事一覧</a></li>
          <li class="ods-footer__item"><a class="ods-footer__link" href="${bookmarksHref(depth)}">お気に入り</a></li>
          <li class="ods-footer__item"><a class="ods-footer__link" href="${feedHref(depth)}">RSS</a></li>
        </ul>
        <a class="ods-button site-share-btn site-share-btn--ink" href="${esc(shareOnXHref(site))}" target="_blank" rel="noopener noreferrer">${X_SHARE_ICON}<span>Xでシェアする</span></a>
      </nav>
      <p class="ods-footer__copyright">${esc(site.copyright)}</p>
    </div>
  </footer>
${renderBackToTop()}
  <script src="${base}site.js" defer></script>
${analytics ? `  ${analytics}\n` : ""}</body>
</html>
`;
}

function wrapPage({ site, title, description, canonical, depth, current, main, extraHead = "" }) {
  return `${renderHead({ site, title, description, canonical, depth, extraHead })}
<body data-product-type="media">
${renderHeader({ site, depth, current })}
  <main id="main">
${main}
  </main>
${renderFooter({ site, depth })}`;
}

function renderFrequencyBadge(site) {
  return `<p class="site-hero-kicker"><span class="ods-badge site-frequency-badge"><span class="ods-badge__dot" aria-hidden="true"></span>${esc(site.frequency)}</span></p>`;
}

function renderBrandTitle(site) {
  return `<h1 class="ods-hero__title"><span class="ods-hero__brace" aria-hidden="true">{</span>${esc(site.name)}<span class="ods-hero__brace" aria-hidden="true">}</span></h1>`;
}

function renderHeroIllustration(depth) {
  const src = `${prefix(depth)}assets/hero-illustration.svg`;
  return `        <div class="site-hero-illustration">
          <img src="${src}" alt="" aria-hidden="true" width="400" height="280" decoding="async">
        </div>`;
}

function renderVerificationBadge(status) {
  const key = verificationKey(status);
  const label = VERIFICATION_LABELS[key];
  return `<span class="article-verification article-verification--${esc(key)}">${esc(label)}</span>`;
}

function renderBookmarkToggle(articleId) {
  return `<button class="site-bookmark-toggle" type="button" data-bookmark-toggle="${esc(articleId)}" aria-pressed="false" aria-label="お気に入りに追加" title="お気に入りに追加">${BOOKMARK_HEART_ICON}</button>`;
}

function renderCategoryTags(category, depth) {
  if (!category) return "";
  return `<p class="site-category-tags"><a class="site-category-tag" href="${esc(articlesHref(depth, category.id))}">${esc(category.nameJa)}</a></p>`;
}

function renderLead(site, { depth = 0, backLink = false, issueDate = "", showFrequency = !backLink, showIllustration = !backLink } = {}) {
  const heroClass = backLink ? "ods-hero ods-hero--brackets site-hero--top site-hero--issue" : "ods-hero ods-hero--brackets site-hero--top";
  const copy = [
    backLink ? `<p class="site-hero-back"><a class="ods-link" href="${homeHref(depth)}">← トップへ戻る</a></p>` : "",
    showFrequency ? renderFrequencyBadge(site) : "",
    renderBrandTitle(site),
    `<p class="ods-hero__lead">${esc(site.description)}</p>`,
    `<p class="site-hero-tagline">${esc(site.tagline)}</p>`,
    issueDate ? `<p class="site-hero-issue"><time datetime="${esc(issueDate)}">${esc(issueDate)}</time></p>` : "",
  ]
    .filter(Boolean)
    .map((line) => `          ${line}`)
    .join("\n");
  return `    <section class="${heroClass}">
      <div class="ods-hero__inner">
        <div class="ods-hero__copy">
${copy}
        </div>
${showIllustration ? renderHeroIllustration(depth) : ""}
      </div>
    </section>`;
}

function renderSources(article) {
  const types = [...new Set((article.sources ?? []).map((s) => s.type).filter(Boolean))];
  const items = (article.sources ?? [])
    .map((src) => {
      const date = formatSourceDate(src.publishedAt);
      return `                <li>
                  <a class="ods-link site-external-link" href="${esc(src.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(sourceLinkLabel(src.url))}</span>${EXTERNAL_ICON}</a>
                  <span class="article-source__meta">${esc(src.author)}${date ? ` ・ ${esc(date)}` : ""}</span>
                </li>`;
    })
    .join("\n");
  return `            <div class="article-block">
              <p class="article-block__label">情報源の種類</p>
              <p class="article-block__text">${esc(types.join(" ／ "))}</p>
            </div>
            <div class="article-block">
              <p class="article-block__label">出典</p>
              <ul class="article-sources">
${items}
              </ul>
            </div>`;
}

function renderCorrections(article) {
  if (!article.corrections?.length) return "";
  const items = article.corrections
    .map((c) => `                <li><time datetime="${esc(String(c.date).slice(0, 10))}">${esc(String(c.date).slice(0, 10))}</time> ${esc(c.summary)}</li>`)
    .join("\n");
  return `            <div class="article-block">
              <p class="article-block__label">訂正</p>
              <ul class="article-corrections">
${items}
              </ul>
            </div>`;
}

function renderArticleCard(article, category, depth) {
  const verificationStatus = article.verification?.status;
  const note = article.verification?.note?.trim();
  const applicationLabel = article.isHypothesis
    ? `実務への活かし方<span class="article-hypothesis">活用仮説</span>`
    : "実務への活かし方";
  const tags =
    article.tags?.length > 0
      ? `            <p class="article-tags">${article.tags.map((t) => esc(t)).join(" ／ ")}</p>`
      : "";
  const categoryTags = renderCategoryTags(category, depth);
  return `          <article class="ods-card article-card" id="article-${esc(article.id)}" data-article-id="${esc(article.id)}">
            <div class="article-card__head">
              <h3 class="ods-heading ods-heading--3">${esc(article.title)}</h3>
              ${renderBookmarkToggle(article.id)}
            </div>
${tags}
            <div class="article-block">
              <p class="article-block__label">要約</p>
              <p class="article-block__text">${esc(article.summary)}</p>
            </div>
            <div class="article-block">
              <p class="article-block__label">注目ポイント</p>
              <p class="article-block__text">${esc(article.insight)}</p>
            </div>
            <div class="article-block">
              <p class="article-block__label">${applicationLabel}</p>
              <p class="article-block__text">${esc(article.application)}</p>
            </div>
${renderSources(article)}
            <div class="article-block">
              <p class="article-block__label">検証状況</p>
              <p class="article-block__text article-verification-row">${renderVerificationBadge(verificationStatus)}${note ? `<span class="article-verification__note">${esc(note)}</span>` : ""}</p>
            </div>
${renderCorrections(article)}
${categoryTags ? `            ${categoryTags}` : ""}
          </article>`;
}

function renderCategorySections(issue, categories, depth) {
  return groupedArticles(issue, categories)
    .map((group, i) => {
      const n = i + 1;
      return `        <section class="article-section" id="category-${esc(group.category.id)}" aria-labelledby="category-heading-${n}">
          <h2 class="ods-heading ods-heading--2 article-section__title" id="category-heading-${n}">${esc(group.category.nameJa)}</h2>
          <p class="article-section__en">${esc(group.category.nameEn)}</p>
          <div class="article-stack">
${group.articles.map((article) => renderArticleCard(article, group.category, depth)).join("\n")}
          </div>
        </section>`;
    })
    .join("\n\n");
}

function renderWeeklySummary(issue) {
  return `        <section class="weekly-summary" aria-labelledby="weekly-summary-heading">
          <h2 class="ods-heading ods-heading--2" id="weekly-summary-heading">今週のAI活用トレンド</h2>
          <p class="weekly-summary__text">${esc(issue.weeklySummary)}</p>
        </section>`;
}

function coveredCategories(issue, categories) {
  const ids = new Set(publishedArticles(issue).map((a) => a.categoryId));
  return categories.filter((c) => ids.has(c.id)).map((c) => c.nameJa);
}

function renderBacknumber(issuesNewestFirst, categories) {
  if (issuesNewestFirst.length === 0) {
    return `          <li class="ods-list__date-item">
            <p class="archive-item__empty">公開済みの号はまだありません。</p>
          </li>`;
  }
  return issuesNewestFirst
    .map((x) => {
      const count = publishedArticles(x.json).length;
      const cats = coveredCategories(x.json, categories).join(" ／ ");
      return `          <li class="ods-list__date-item">
            <time class="ods-list__date" datetime="${esc(x.json.issueDate)}">${esc(x.json.issueDate)}</time>
            <div class="archive-item__main">
              <div class="archive-item__head">
                <a class="ods-link archive-item__issue" href="${issueHref(0, x.json.issueDate)}">${esc(x.json.issueDate)}号</a>
                <span class="archive-item__count">${count}件</span>
              </div>
              <p class="archive-item__sections">${esc(cats)}</p>
            </div>
          </li>`;
    })
    .join("\n");
}

export function collectPublishedArticles(issuesOldestFirst, categories) {
  const cats = categoryMap(categories);
  const newestFirst = [...publicIssues(issuesOldestFirst)].reverse();
  const articles = [];
  for (const issue of newestFirst) {
    for (const article of publishedArticles(issue.json)) {
      const category = cats.get(article.categoryId) ?? null;
      const sources = (article.sources ?? []).map((src) => ({
        url: src.url,
        author: src.author,
        publishedAt: src.publishedAt,
        type: src.type,
      }));
      const searchParts = [
        article.title,
        article.summary,
        article.insight,
        article.application,
        ...(article.tags ?? []),
        category?.nameJa,
        category?.nameEn,
        article.categoryId,
        verificationLabel(article.verification?.status),
        article.verification?.note,
        ...sources.flatMap((src) => [src.author, src.type, src.url]),
        issue.json.issueDate,
      ];
      articles.push({
        id: article.id,
        date: issue.json.issueDate,
        categoryId: article.categoryId,
        categoryLabel: category?.nameJa ?? article.categoryId,
        tags: article.tags ?? [],
        title: article.title,
        summary: article.summary,
        insight: article.insight,
        application: article.application,
        verificationStatus: verificationKey(article.verification?.status),
        verificationLabel: verificationLabel(article.verification?.status),
        verificationNote: article.verification?.note ?? "",
        sources,
        url: `./${issue.json.issueDate}/#article-${article.id}`,
        searchText: searchParts.filter(Boolean).join(" "),
      });
    }
  }
  return articles;
}

export function buildArticlesIndex(site, categories, issuesOldestFirst) {
  const published = publicIssues(issuesOldestFirst);
  return {
    site_name: site.name,
    updated: published.at(-1)?.json.issueDate ?? null,
    categories: categories.map((c) => ({ id: c.id, label: c.nameJa })),
    articles: collectPublishedArticles(issuesOldestFirst, categories),
  };
}

function countByCategory(articles, categories) {
  const counts = new Map(categories.map((c) => [c.id, 0]));
  for (const article of articles) {
    if (counts.has(article.categoryId)) counts.set(article.categoryId, counts.get(article.categoryId) + 1);
  }
  return counts;
}

function renderArticleFilterChips(articles, categories) {
  const counts = countByCategory(articles, categories);
  const chips = [
    `            <button class="site-filter-chip" type="button" data-category-filter="" aria-pressed="true">すべて (${articles.length})</button>`,
    ...categories.map(
      (c) =>
        `            <button class="site-filter-chip" type="button" data-category-filter="${esc(c.id)}" aria-pressed="false">${esc(c.nameJa)} (${counts.get(c.id) ?? 0})</button>`
    ),
  ];
  return chips.join("\n");
}

function renderListArticleCard(article, depth) {
  const href = articleAnchorHref(depth, article.date, article.id);
  return `            <li data-article-item data-article-id="${esc(article.id)}" data-category="${esc(article.categoryId)}" data-search="${esc(article.searchText)}">
              <article class="ods-card site-article-card" data-article-id="${esc(article.id)}">
                <div class="site-article-card__head">
                  <p class="site-article-card__meta">${esc(article.date)}号</p>
                  ${renderBookmarkToggle(article.id)}
                </div>
                <h2 class="ods-heading ods-heading--3"><a class="ods-link" href="${esc(href)}">${esc(article.title)}</a></h2>
                <p class="site-article-card__summary">${esc(article.summary)}</p>
                <p class="article-verification-row">${renderVerificationBadge(article.verificationStatus)}</p>
                ${renderCategoryTags({ id: article.categoryId, nameJa: article.categoryLabel }, depth)}
              </article>
            </li>`;
}

export function renderIndexPage(site, categories, issuesOldestFirst) {
  const published = publicIssues(issuesOldestFirst);
  const newestFirst = [...published].reverse();
  const latest = newestFirst[0] ?? null;
  const title = `${site.name} — ${site.tagline}`;
  const description = site.description;

  let body;
  if (!latest) {
    body = `${renderLead(site)}

    <section class="site-section" aria-labelledby="preparing-heading">
      <div class="site-container site-container--reading">
        <div class="preparing-notice">
          <h2 class="ods-heading ods-heading--2" id="preparing-heading">第1号準備中</h2>
          <p>最初の号を準備しています。公開までしばらくお待ちください。</p>
        </div>
      </div>
    </section>

    <section class="site-section site-section--subtle" id="backnumber" aria-labelledby="backnumber-heading">
      <div class="site-container site-container--reading">
        <div class="site-section__head">
          <h2 class="ods-heading ods-heading--2" id="backnumber-heading">バックナンバー</h2>
        </div>
        <ul class="ods-list ods-list--date">
${renderBacknumber([], categories)}
        </ul>
      </div>
    </section>`;
  } else {
    body = `${renderLead(site, { issueDate: latest.json.issueDate })}

    <div class="site-section">
      <div class="site-container site-container--reading">
${renderWeeklySummary(latest.json)}
${renderCategorySections(latest.json, categories, 0)}
        <div class="site-section__actions">
          <a class="ods-button ods-button--primary" href="${issueHref(0, latest.json.issueDate)}">この号のページを開く</a>
        </div>
      </div>
    </div>

    <section class="site-section site-section--subtle" id="backnumber" aria-labelledby="backnumber-heading">
      <div class="site-container site-container--reading">
        <div class="site-section__head">
          <h2 class="ods-heading ods-heading--2" id="backnumber-heading">バックナンバー（全${published.length}号）</h2>
        </div>
        <ul class="ods-list ods-list--date">
${renderBacknumber(newestFirst, categories)}
        </ul>
      </div>
    </section>`;
  }

  return wrapPage({
    site,
    title,
    description,
    canonical: absUrl(site, "/"),
    depth: 0,
    current: "top",
    main: body,
  });
}

export function renderIssuePage(site, categories, entry, issuesOldestFirst) {
  const published = publicIssues(issuesOldestFirst);
  const idx = published.findIndex((x) => x.json.issueDate === entry.json.issueDate);
  const prev = idx > 0 ? published[idx - 1] : null;
  const next = idx < published.length - 1 ? published[idx + 1] : null;
  const title = `${entry.json.issueDate}｜${site.name}`;
  const description = entry.json.weeklySummary;

  const prevLink = prev
    ? `<a class="ods-button ods-button--secondary" href="${issueHref(1, prev.json.issueDate)}">前の号（${esc(prev.json.issueDate)}）</a>`
    : `<p class="issue-footer-nav__note">最初の号です</p>`;
  const nextLink = next
    ? `<a class="ods-button ods-button--secondary" href="${issueHref(1, next.json.issueDate)}">次の号（${esc(next.json.issueDate)}）</a>`
    : `<a class="ods-button ods-button--secondary" href="${homeHref(1)}#backnumber">バックナンバー一覧へ戻る</a>`;

  const main = `${renderLead(site, { depth: 1, backLink: true, issueDate: entry.json.issueDate, showIllustration: false })}

    <div class="site-section">
      <div class="site-container site-container--reading">
${renderWeeklySummary(entry.json)}
${renderCategorySections(entry.json, categories, 1)}
        <nav class="issue-footer-nav" aria-label="号の移動">
          ${prevLink}
          ${nextLink}
        </nav>
      </div>
    </div>`;

  return wrapPage({
    site,
    title,
    description,
    canonical: absUrl(site, `/${entry.json.issueDate}/`),
    depth: 1,
    current: "issue",
    main,
  });
}

export function renderArticlesPage(site, categories, issuesOldestFirst) {
  const articles = collectPublishedArticles(issuesOldestFirst, categories);
  const list =
    articles.length > 0
      ? articles.map((article) => renderListArticleCard(article, 0)).join("\n")
      : `            <li>
              <p class="site-articles-status">公開中の記事はありません。</p>
            </li>`;
  const main = `    <section class="ods-hero site-hero--articles">
      <div class="ods-hero__inner">
        <div class="ods-hero__copy">
          <p class="site-hero-back">
            <a class="ods-link" href="${homeHref(0)}">← トップへ戻る</a>
          </p>
          <h1 class="ods-heading ods-heading--1">記事一覧</h1>
          <p class="ods-hero__lead">
            公開中の記事を、カテゴリやキーワードで横断して探せます。号をまたいで同じ分野の記事を読み返せます。
          </p>
        </div>
      </div>
    </section>

    <div class="site-section">
      <div class="site-container site-container--reading">
        <div
          class="site-articles"
          data-articles-root
        >
          <form class="site-articles-search" role="search" data-articles-search hidden>
            <label class="site-sr-only" for="articles-search">記事を検索</label>
            <div class="site-articles-search__field">
              <input
                class="site-articles-search__input"
                id="articles-search"
                type="search"
                name="q"
                autocomplete="off"
                enterkeyhint="search"
                placeholder="キーワードで検索（例：AIO, GA4）"
                data-articles-search-input
              >
              <button
                class="site-articles-search__clear"
                type="button"
                hidden
                data-articles-search-clear
                aria-label="検索をクリア"
              ><span aria-hidden="true">×</span></button>
            </div>
          </form>
          <div class="site-filter-bar" role="group" aria-label="カテゴリで絞り込む" data-articles-filters>
${renderArticleFilterChips(articles, categories)}
          </div>
          <p class="site-articles-count" data-articles-count aria-live="polite">${articles.length}件の記事</p>
          <p class="site-articles-status" data-articles-status hidden></p>
          <div class="site-articles-empty" data-articles-empty hidden>
            <p data-articles-empty-message>該当する記事がありません</p>
            <button class="ods-button ods-button--secondary" type="button" data-articles-empty-clear>検索をクリア</button>
          </div>
          <noscript>
            <p class="site-articles-status">カテゴリでの絞り込みと検索には JavaScript が必要です。以下は公開中の記事一覧です。</p>
          </noscript>
          <ul class="site-articles-list" data-articles-list>
${list}
          </ul>
          <div class="site-articles-load-more-wrap" data-articles-load-more-wrap hidden>
            <button class="ods-button ods-button--secondary site-articles-load-more" type="button" data-articles-load-more hidden></button>
          </div>
        </div>
      </div>
    </div>`;

  return wrapPage({
    site,
    title: `記事一覧｜${site.name}`,
    description: `${site.name} の公開中の記事を、カテゴリやキーワードで横断して探せる一覧です。`,
    canonical: absUrl(site, "/articles.html"),
    depth: 0,
    current: "articles",
    main,
  });
}

export function renderBookmarksPage(site) {
  const main = `    <section class="ods-hero site-hero--favorites">
      <div class="ods-hero__inner">
        <div class="ods-hero__copy">
          <p class="site-hero-back">
            <a class="ods-link" href="${homeHref(0)}">← トップへ戻る</a>
          </p>
          <h1 class="ods-heading ods-heading--1">お気に入り</h1>
          <p class="ods-hero__lead">
            このブラウザでお気に入りに登録した記事を、あとから読み返せます。
          </p>
        </div>
      </div>
    </section>

    <div class="site-section">
      <div class="site-container site-container--reading">
        <p class="site-bookmarks-note">
          お気に入りの記事IDは、このブラウザの中だけ（localStorage）に残ります。ほかの端末やブラウザとは同期されません。
        </p>
        <div
          class="site-bookmarks"
          data-bookmarks-root
          data-articles-src="./data/articles.json"
        >
          <p class="site-bookmarks-status" data-bookmarks-status hidden></p>
          <noscript>
            <p class="site-bookmarks-status">お気に入りの表示には JavaScript が必要です。</p>
          </noscript>
          <div class="site-bookmarks-empty" data-bookmarks-empty hidden>
            <h2 class="ods-heading ods-heading--2">お気に入りはまだありません</h2>
            <p>記事カードのハートのボタンから、あとで読み返したい記事をお気に入りに追加できます。</p>
            <p class="site-bookmarks-empty__actions">
              <a class="ods-button ods-button--primary" href="${articlesHref(0)}">記事一覧を見る</a>
              <a class="ods-button ods-button--secondary" href="${homeHref(0)}">トップへ戻る</a>
            </p>
          </div>
          <ul class="site-bookmarks-list" data-bookmarks-list hidden></ul>
        </div>
      </div>
    </div>`;

  return wrapPage({
    site,
    title: `お気に入り｜${site.name}`,
    description: `このブラウザでお気に入りに登録した ${site.name} の記事一覧です。登録内容は端末内だけに残り、ほかの端末とは同期されません。`,
    canonical: absUrl(site, "/bookmarks.html"),
    depth: 0,
    current: "bookmarks",
    main,
  });
}

export function renderAboutPage(site, aboutMain) {
  return wrapPage({
    site,
    title: `このサイトについて｜${site.name}`,
    description: `${site.name} の編集方針、情報源、AIの利用、訂正・削除窓口をまとめています。`,
    canonical: absUrl(site, "/about.html"),
    depth: 0,
    current: "about",
    main: aboutMain.replace(/\n$/, ""),
  });
}

export function renderSitemap(site, issuesOldestFirst, lastmod) {
  const published = publicIssues(issuesOldestFirst);
  const urls = [
    { loc: absUrl(site, "/"), lastmod },
    { loc: absUrl(site, "/articles.html"), lastmod },
    { loc: absUrl(site, "/bookmarks.html"), lastmod },
    { loc: absUrl(site, "/about.html"), lastmod },
    ...published.map((x) => ({ loc: absUrl(site, `/${x.json.issueDate}/`), lastmod: x.json.issueDate })),
  ];
  const body = urls
    .map(
      (u) => `  <url>
    <loc>${esc(u.loc)}</loc>
    <lastmod>${esc(u.lastmod)}</lastmod>
  </url>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}

export function renderRobots(site) {
  return `User-agent: *
Allow: /

Sitemap: ${absUrl(site, "/sitemap.xml")}
`;
}

export { categoryMap };
