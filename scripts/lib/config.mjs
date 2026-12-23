import { readFile } from "node:fs/promises";
import path from "node:path";

export const SITE_FIELDS = [
  "name",
  "tagline",
  "description",
  "frequency",
  "operatorName",
  "operatorHandle",
  "operatorUrl",
  "copyright",
  "baseUrl",
  "contactFormUrl",
  "xShareText",
  "ogImageAlt",
];

export const EXPECTED_SITE = {
  name: "AI Practice.",
  tagline: "AIの進化を、ビジネスの実践へ。",
  description: "マーケティング、プロダクト開発、業務設計。生成AIを実務に活かすための週刊リサーチメディア。",
  frequency: "毎週日曜更新",
  operatorName: "hiroZkZk",
  operatorHandle: "@hiroHTMLCSSzkzk",
  operatorUrl: "https://x.com/hiroHTMLCSSzkzk",
  copyright: "© 2026 hiroZkZk",
  baseUrl: "https://hiroogino.github.io/ai-practice/",
  contactFormUrl: "https://forms.gle/XoEL1Zcfubtj6U7B7",
  xShareText:
    "AI Practice.\nマーケティング、プロダクト開発、業務設計。生成AIを実務に活かすための週刊リサーチメディア。",
  ogImageAlt: "AI Practice. — 毎週日曜更新。AIの進化を、ビジネスの実践へ。",
};

export const EXPECTED_CATEGORIES = [
  { id: "search", nameEn: "AI Search & Discovery", nameJa: "AI検索・情報発見" },
  { id: "marketing", nameEn: "AI Marketing", nameJa: "マーケティング・事業改善" },
  { id: "product-design", nameEn: "AI Product & Design", nameJa: "プロダクト・デザイン" },
  { id: "workflow", nameEn: "AI Workflow", nameJa: "業務設計・自動化" },
];

export async function loadJson(filePath) {
  const raw = await readFile(filePath, "utf8");
  return JSON.parse(raw);
}

export async function loadSiteConfig(root) {
  return loadJson(path.join(root, "config", "site.json"));
}

export async function loadCategories(root) {
  return loadJson(path.join(root, "config", "categories.json"));
}

export function originFromBaseUrl(baseUrl) {
  return String(baseUrl).replace(/\/$/, "");
}

export function absUrl(site, pathname) {
  const origin = originFromBaseUrl(site.baseUrl);
  if (!pathname || pathname === "/") return `${origin}/`;
  const pathName = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${origin}${pathName}`;
}
