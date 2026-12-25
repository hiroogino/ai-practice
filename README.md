# AI Practice.

生成AIをマーケティング、プロダクト開発、業務設計の実務に活かすための週刊リサーチメディアです。
`node scripts/build.mjs` でトップ・記事一覧・お気に入り・号別ページ・RSS・サイトマップを生成し、GitHub Pages で配信します。

- サイト: https://hiroogino.github.io/ai-practice/
- 更新: 毎週日曜
- 運営: hiroZkZk（[@hiroHTMLCSSzkzk](https://x.com/hiroHTMLCSSzkzk)）

## フォルダ構成

```
ai-practice/
├── index.html            トップページ（scripts/build.mjs が自動生成）
├── articles.html         記事一覧・検索・カテゴリ絞り込み（scripts/build.mjs が自動生成）
├── bookmarks.html        お気に入り（scripts/build.mjs が自動生成）
├── about.html            このサイトについて（scripts/build.mjs が自動生成）
├── YYYY-MM-DD/index.html 号別ページ（scripts/build.mjs が自動生成）
├── feed.xml              RSS 2.0（scripts/build.mjs が自動生成）
├── ds/                   H-9 メディアタイプの CSS
├── site.css              ページ固有レイアウト
├── site.js               メニュー開閉、検索、お気に入り、上へ戻る
├── assets/               サービスアイコン、ファビコン、共通 OGP 画像
├── sitemap.xml           サイトマップ（scripts/build.mjs が自動生成）
├── robots.txt            クローラ向け（scripts/build.mjs が自動生成）
├── config/
│   ├── site.json         サイト名、説明、運営者、URL などの公開設定
│   ├── analytics.json    Cloudflare Web Analytics のトークン
│   ├── categories.json   編集カテゴリ（内部IDと英日表示名）
│   └── exclude.example.json  除外リストの空のひな形
├── data/
│   ├── YYYY-MM-DD.json   1号分のデータ
│   └── articles.json     公開中の記事一覧（scripts/build.mjs が自動生成）
├── templates/
│   └── about-main.html   「このサイトについて」本文
├── scripts/
│   ├── build.mjs         検証と静的ファイル生成
│   ├── generate-ogp.mjs  共通 OGP 画像（1200x630）の書き出し
│   ├── check.mjs         公開前の機械チェック
│   ├── check-links.mjs   公開後のリンク確認
│   ├── test.mjs          ビルドとチェックの自己完結テスト
│   └── lib/              検証・HTML生成・リンク確認の共通処理
├── .nojekyll
└── README.md
```

公開号がまだないときは、トップに「第1号準備中」と表示し、空の RSS チャンネルを生成します。

## URL

| URL | 表示 |
| --- | --- |
| `./` | トップ（最新号＋バックナンバー） |
| `./articles.html` | 公開中の記事一覧。`?category=search` でカテゴリ絞り込み、`?q=AIO` でキーワード検索（検索中は全記事が対象） |
| `./YYYY-MM-DD/` | 指定した日曜日の号 |
| `./about.html` | このサイトについて |
| `./bookmarks.html` | このブラウザのお気に入り |
| `./feed.xml` | RSS |

相対パスなので、サブパス配信でも動きます。

## JSON スキーマ（1号分 = `data/YYYY-MM-DD.json`）

```jsonc
{
  "issueDate": "2026-12-27",          // 日曜日の YYYY-MM-DD。ファイル名と一致させる
  "publishedAt": "2026-12-27T00:00:00+09:00",
  "weeklySummary": "200〜400文字の日本語",
  "status": "published",              // published | draft | unpublished
  "articles": [
    {
      "id": "stable-article-id",
      "categoryId": "search",         // search | marketing | product-design | workflow
      "tags": ["検索"],
      "title": "見出し",
      "summary": "出典に書かれている事実だけ",
      "insight": "注目ポイント",
      "application": "実務への活かし方",
      "isHypothesis": false,          // true のとき「活用仮説」と表示
      "sources": [
        {
          "url": "https://example.com/article",
          "author": "発信者",
          "publishedAt": "2026-12-26",
          "type": "公式発表・公式資料"
        }
      ],
      "verification": { "status": "unverified", "note": "" },
      "publishedAt": "2026-12-27T00:00:00+09:00",
      "updatedAt": "2026-12-27T00:00:00+09:00",
      "status": "published",
      "corrections": []
    }
  ]
}
```

公開 HTML、`feed.xml`、`sitemap.xml` に出すのは、号と記事の `status` がどちらも `"published"` のものだけです。

カテゴリの表示順は `config/categories.json` に固定しています。

1. `search` — AI Search & Discovery / AI検索・情報発見
2. `marketing` — AI Marketing / マーケティング・事業改善
3. `product-design` — AI Product & Design / プロダクト・デザイン
4. `workflow` — AI Workflow / 業務設計・自動化

## 公開前の機械チェック

```bash
node scripts/check.mjs --offline
node scripts/build.mjs
node scripts/check.mjs --offline
```

確認すること:

- `config/site.json` と `config/categories.json`
- すべての `data/*.json` の形式、記事IDの一意性、カテゴリ、status、出典、検証状況
- 出典 URL の重複
- `feed.xml` が RSS 2.0 であること
- 下書き・非公開の内容が生成物に出ていないこと

除外リストを使うときは、リポジトリに置かず、次のいずれかで渡します。一致したときは件数だけを表示します。

```bash
node scripts/check.mjs --offline --exclude=/path/to/exclude.json
AI_PRACTICE_EXCLUDE_PATH=/path/to/exclude.json node scripts/check.mjs --offline
```

ひな形は `config/exclude.example.json` です。

## 公開後のリンクチェック

```bash
node scripts/check-links.mjs
```

毎週月曜 09:00 JST に GitHub Actions でも実行します。記事や JSON は書き換えません。

## テスト

```bash
node scripts/test.mjs
```

一時ディレクトリのフィクスチャで、公開・下書きの振り分け、RSS、除外リストの件数表示を確認します。

## デザイン

見た目は H-9 のメディアタイプに合わせています。トークンと部品は `ds/`、ページ固有の並びは `site.css` です。サービスアイコンは `assets/service-icon.svg`、共通 OGP は `assets/ogp.png` です。

```bash
node scripts/generate-ogp.mjs
```
