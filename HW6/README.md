# Cloudflare Guestbook

一個部署在 **Cloudflare Workers + D1** 上的留言板網站。前端是純 HTML/CSS/JS，由 Worker 的靜態資源綁定提供；後端是 Worker 上的 REST API，資料存在 Cloudflare D1。

## 功能

- 新增留言（姓名 + 內容，含前端/後端驗證）
- 即時顯示最新 50 筆留言
- 響應式深色 UI
- 首次請求自動建立資料表（idempotent）
- 以 D1 持久化，無需外部資料庫

## 技術

- Cloudflare Workers（TypeScript）
- Cloudflare D1（SQLite）
- Wrangler 4
- Vanilla JS 前端

## 專案結構

```
cf-guestbook/
├─ src/index.ts        # Worker：API 路由 + 靜態資源
├─ public/
│  ├─ index.html
│  ├─ styles.css
│  └─ app.js
├─ schema.sql          # D1 資料表
├─ scripts/setup.mjs   # 建立 D1、寫入 database_id、套用 schema
├─ wrangler.jsonc
└─ package.json
```

## API

| Method | Path            | 說明                     |
| ------ | --------------- | ------------------------ |
| GET    | `/api/messages` | 取得最新 50 筆留言       |
| POST   | `/api/messages` | 新增留言 `{ name, message }` |

## 本機開發

```bash
npm install
npm run db:init:local   # 建立本機 D1 資料表
npm run dev             # http://localhost:8787
```

> 第一次執行 `npm run dev` 時 Wrangler 會自動建立本機 D1 資料庫。

## 部署到 Cloudflare

```bash
npm install
npx wrangler login      # 登入 Cloudflare 帳號
npm run setup           # 建立 D1 DB、寫入 database_id、套用 schema
npm run deploy
```

`npm run setup` 會自動：

1. 檢查登入狀態
2. 建立 `guestbook-db`（若不存在）
3. 把取得的 `database_id` 寫回 `wrangler.jsonc`
4. 對遠端 D1 執行 `schema.sql`

部署完成後，Wrangler 會輸出網址，例如：

```
https://cf-guestbook.<your-subdomain>.workers.dev
```

### 手動部署（不用 setup 腳本）

```bash
npx wrangler d1 create guestbook-db
# 將輸出的 database_id 填入 wrangler.jsonc
npx wrangler d1 execute guestbook-db --remote --file=./schema.sql
npx wrangler deploy
```

## 其他指令

```bash
npm run typecheck   # TypeScript 型別檢查
npm run db:init     # 對遠端 D1 套用 schema
```

## 自訂

- 網站標題 / 文案：`public/index.html`
- 配色與樣式：`public/styles.css`（`--accent`、`--accent-2` 等 CSS 變數）
- 留言長度上限：`src/index.ts` 的 `MAX_NAME` / `MAX_MESSAGE`
- Worker 名稱：`wrangler.jsonc` 的 `name`
