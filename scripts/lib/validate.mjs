/**
 * サイト設定・カテゴリ・1号分 JSON の検証。
 */
import { charCount } from "./markup.mjs";
import { EXPECTED_CATEGORIES, EXPECTED_SITE, SITE_FIELDS } from "./config.mjs";

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const ISSUE_STATUSES = new Set(["published", "draft", "unpublished"]);
export const ARTICLE_STATUSES = ISSUE_STATUSES;
export const VERIFICATION_STATUSES = new Set(["unverified", "partial", "verified"]);
export const CATEGORY_IDS = new Set(EXPECTED_CATEGORIES.map((c) => c.id));

export function isValidDate(s) {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function isSunday(s) {
  if (!isValidDate(s)) return false;
  return new Date(`${s}T00:00:00Z`).getUTCDay() === 0;
}

export function isIso8601(s) {
  if (typeof s !== "string" || !s.trim()) return false;
  const t = Date.parse(s);
  return Number.isFinite(t);
}

export function isPublished(status) {
  return status === "published";
}

export function publishedArticles(issue) {
  return (issue?.articles ?? []).filter((article) => isPublished(article?.status));
}

export function isPublicIssue(issue) {
  return isPublished(issue?.status) && publishedArticles(issue).length > 0;
}

export function validateSite(site) {
  const errors = [];
  if (typeof site !== "object" || site === null || Array.isArray(site)) {
    return ["config/site.json: ルートはオブジェクトにしてください"];
  }
  for (const key of SITE_FIELDS) {
    if (typeof site[key] !== "string" || !site[key].trim()) {
      errors.push(`config/site.json: ${key} は空でない文字列にしてください`);
    }
  }
  if (site.name && site.name !== EXPECTED_SITE.name) {
    errors.push(`config/site.json: name は "${EXPECTED_SITE.name}" にしてください`);
  }
  if (site.baseUrl && !/^https:\/\//.test(site.baseUrl)) {
    errors.push("config/site.json: baseUrl は https の URL にしてください");
  }
  if (site.contactFormUrl && !/^https:\/\//.test(site.contactFormUrl)) {
    errors.push("config/site.json: contactFormUrl は https の URL にしてください");
  }
  if (site.operatorUrl && !/^https:\/\//.test(site.operatorUrl)) {
    errors.push("config/site.json: operatorUrl は https の URL にしてください");
  }
  return errors;
}

export function validateCategories(categories) {
  const errors = [];
  if (!Array.isArray(categories)) {
    return ["config/categories.json: ルートは配列にしてください"];
  }
  if (categories.length !== EXPECTED_CATEGORIES.length) {
    errors.push(`config/categories.json: カテゴリは ${EXPECTED_CATEGORIES.length} 件にしてください`);
  }
  EXPECTED_CATEGORIES.forEach((expected, i) => {
    const actual = categories[i];
    if (!actual || typeof actual !== "object") {
      errors.push(`config/categories.json: [${i}] がありません`);
      return;
    }
    if (actual.id !== expected.id) {
      errors.push(`config/categories.json: [${i}].id は "${expected.id}" にしてください`);
    }
    if (actual.nameEn !== expected.nameEn) {
      errors.push(`config/categories.json: [${i}].nameEn は "${expected.nameEn}" にしてください`);
    }
    if (actual.nameJa !== expected.nameJa) {
      errors.push(`config/categories.json: [${i}].nameJa は "${expected.nameJa}" にしてください`);
    }
  });
  return errors;
}

function isHttpUrl(url) {
  return typeof url === "string" && /^https?:\/\//.test(url);
}

export function validateIssue(issue, file, options = {}) {
  const errors = [];
  const err = (msg) => errors.push(`${file}: ${msg}`);
  const matchFileName = options.matchFileName ?? DATE_RE.test(String(file).replace(/\.json$/, ""));

  if (typeof issue !== "object" || issue === null || Array.isArray(issue)) {
    err("ルートはオブジェクトにしてください");
    return errors;
  }

  if (!isValidDate(issue.issueDate)) err(`issueDate が YYYY-MM-DD 形式の正しい日付ではありません: ${issue.issueDate}`);
  else {
    if (!isSunday(issue.issueDate)) err(`issueDate は日曜日にしてください: ${issue.issueDate}`);
    if (matchFileName && `${issue.issueDate}.json` !== file) {
      err(`issueDate (${issue.issueDate}) とファイル名が一致しません`);
    }
  }

  if (!isIso8601(issue.publishedAt)) err("publishedAt は ISO-8601 形式にしてください");
  if (typeof issue.weeklySummary !== "string" || !issue.weeklySummary.trim()) {
    err("weeklySummary がありません");
  } else {
    const n = charCount(issue.weeklySummary.trim());
    if (n < 200 || n > 400) err(`weeklySummary は 200〜400 文字にしてください（現在 ${n} 文字）`);
  }
  if (!ISSUE_STATUSES.has(issue.status)) {
    err('status は "published" / "draft" / "unpublished" のいずれかにしてください');
  }
  if (!Array.isArray(issue.articles)) {
    err("articles は配列にしてください");
    return errors;
  }

  issue.articles.forEach((article, i) => {
    const w = `articles[${i}]`;
    if (typeof article !== "object" || article === null || Array.isArray(article)) {
      err(`${w} はオブジェクトにしてください`);
      return;
    }
    if (typeof article.id !== "string" || !article.id.trim()) err(`${w}.id がありません`);
    if (!CATEGORY_IDS.has(article.categoryId)) {
      err(`${w}.categoryId は search / marketing / product-design / workflow のいずれかにしてください`);
    }
    if (!Array.isArray(article.tags) || article.tags.some((t) => typeof t !== "string")) {
      err(`${w}.tags は文字列の配列にしてください`);
    }
    for (const key of ["title", "summary", "insight", "application"]) {
      if (typeof article[key] !== "string" || !article[key].trim()) err(`${w}.${key} がありません`);
    }
    if (typeof article.isHypothesis !== "boolean") err(`${w}.isHypothesis は true または false にしてください`);
    if (!Array.isArray(article.sources) || article.sources.length === 0) {
      err(`${w}.sources は1件以上の配列にしてください`);
    } else {
      article.sources.forEach((src, si) => {
        const sw = `${w}.sources[${si}]`;
        if (!isHttpUrl(src?.url)) err(`${sw}.url は http(s) の URL にしてください`);
        if (typeof src?.author !== "string" || !src.author.trim()) err(`${sw}.author がありません`);
        if (!isValidDate(src?.publishedAt) && !isIso8601(src?.publishedAt)) {
          err(`${sw}.publishedAt は日付または ISO-8601 にしてください`);
        }
        if (typeof src?.type !== "string" || !src.type.trim()) err(`${sw}.type がありません`);
      });
    }
    if (typeof article.verification !== "object" || article.verification === null) {
      err(`${w}.verification がありません`);
    } else {
      if (!VERIFICATION_STATUSES.has(article.verification.status)) {
        err(`${w}.verification.status は unverified / partial / verified のいずれかにしてください`);
      }
      if (typeof article.verification.note !== "string") err(`${w}.verification.note は文字列にしてください`);
    }
    if (!isIso8601(article.publishedAt)) err(`${w}.publishedAt は ISO-8601 形式にしてください`);
    if (!isIso8601(article.updatedAt)) err(`${w}.updatedAt は ISO-8601 形式にしてください`);
    if (!ARTICLE_STATUSES.has(article.status)) {
      err(`${w}.status は "published" / "draft" / "unpublished" のいずれかにしてください`);
    }
    if (!Array.isArray(article.corrections)) {
      err(`${w}.corrections は配列にしてください`);
    } else {
      article.corrections.forEach((c, ci) => {
        if (!isValidDate(c?.date) && !isIso8601(c?.date)) err(`${w}.corrections[${ci}].date が不正です`);
        if (typeof c?.summary !== "string" || !c.summary.trim()) err(`${w}.corrections[${ci}].summary がありません`);
      });
    }
  });

  return errors;
}

export function collectDuplicateIds(issues) {
  const seen = new Map();
  const errors = [];
  for (const { file, json } of issues) {
    for (const [i, article] of (json.articles ?? []).entries()) {
      const id = article?.id;
      if (typeof id !== "string" || !id.trim()) continue;
      if (seen.has(id)) {
        errors.push(`${file}: articles[${i}].id (${id}) が ${seen.get(id)} と重複しています`);
      } else {
        seen.set(id, `${file} articles[${i}]`);
      }
    }
  }
  return errors;
}

export function collectDuplicateSourceUrls(issues, normalizeUrl) {
  const seen = new Map();
  const errors = [];
  for (const { file, json } of issues) {
    for (const [i, article] of (json.articles ?? []).entries()) {
      for (const [si, src] of (article.sources ?? []).entries()) {
        if (!src?.url) continue;
        const key = normalizeUrl(src.url);
        if (seen.has(key)) {
          errors.push(`${file}: articles[${i}].sources[${si}].url が ${seen.get(key)} と重複しています`);
        } else {
          seen.set(key, `${file} articles[${i}].sources[${si}]`);
        }
      }
    }
  }
  return errors;
}
