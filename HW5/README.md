# Guestbook（留言板）

以 **Rust + Axum** 提供 Web API 與靜態前端，**Vite + TypeScript** 負責瀏覽器端，並以三層測試金字塔驗證：

| 層級 | 測試內容 | 工具 |
| --- | --- | --- |
| 單元測試（伺服器） | 驗證規則、記憶體儲存邏輯 | `cargo test --lib`（Rust） |
| 單元測試（客戶端） | 表單驗證、DOM 渲染、API client | Vitest + jsdom |
| 系統測試（Web API） | 對 Axum Router 發送真實 HTTP 請求 | `cargo test --test api`（`tower::ServiceExt`） |
| E2E 測試 | 無頭瀏覽器操作完整流程 | Playwright + Chromium |

## 專案結構

```
guestbook/
├── server/                  # Rust + Axum
│   ├── src/
│   │   ├── model.rs         # Entry / 驗證規則（含單元測試）
│   │   ├── store.rs         # 記憶體儲存（含單元測試）
│   │   ├── handlers.rs      # API handlers
│   │   ├── lib.rs           # Router 組裝
│   │   └── main.rs          # 啟動伺服器
│   ├── tests/api.rs         # 系統／API 測試
│   └── Dockerfile           # 多階段建置（前端 + 後端）
├── client/                  # Vite + TypeScript
│   └── src/*.test.ts        # Vitest 單元測試
├── e2e/
│   ├── playwright.config.ts
│   └── tests/guestbook.spec.ts
├── scripts/run-e2e.mjs      # 建置/啟動容器 → Playwright → 清理
├── docker-compose.yml
└── package.json             # 統一測試指令
```

## API

| Method | Path | 說明 |
| --- | --- | --- |
| `GET` | `/api/health` | 健康檢查 |
| `GET` | `/api/entries` | 取得留言（新到舊） |
| `POST` | `/api/entries` | 新增留言 `{ name, message }` |
| `POST` | `/api/entries/:id/like` | 按讚 |
| `DELETE` | `/api/entries/:id` | 刪除留言 |

驗證失敗回傳 `422`：

```json
{
  "error": "validation_failed",
  "fields": { "name": "名字為必填欄位" }
}
```

## 環境需求

- Docker（執行 Rust 編譯與測試，本機不需安裝 Rust）
- Node.js 20+ 與 npm

## 安裝

```bash
npm install
npm --prefix client install
npx playwright install chromium
```

## 執行

```bash
# 建置並啟動（http://localhost:3000）
npm run up

# 前端開發模式（Vite 5173，/api 代理到 3000）
npm run dev:client
```

## 測試

```bash
# 全部依序執行：伺服器 → 客戶端 → E2E
npm test

# 伺服器單元測試
npm run test:server:unit

# 伺服器單元 + API 系統測試
npm run test:server

# 只跑 API 系統測試
npm run test:server:api

# 客戶端單元測試（Vitest）
npm run test:client

# E2E（會自動 docker compose up --build，跑完後清理容器）
npm run test:e2e

# 清除容器與 Rust 建置快取
npm run down:clean
```

### 為什麼分成這三層？

- **單元測試**最快、最穩定，直接測驗證函式與儲存邏輯，不需要網路或瀏覽器。
- **系統測試**透過 `tower::ServiceExt::oneshot` 直接呼叫 Router，涵蓋路由、JSON 序列化、狀態碼，但不啟動真實 TCP port。
- **E2E** 用 Playwright 啟動真正的 Chromium，驗證前端、後端、靜態檔案與瀏覽器行為整合後仍然正確。

E2E 測試每個案例前會透過 API 清空留言，因此可重複執行且不依賴執行順序。
