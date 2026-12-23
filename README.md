# 日和町 Hiyori Days

把平凡的每一天，過成喜歡的模樣。生活管理 × 日系療癒小鎮養成 PWA。

## 本機啟動
需要 Node.js 20.9 以上。

```bash
npm install
npm run dev      # http://localhost:3000
```

個人版不需要登入，也不需要任何環境變數。資料存在瀏覽器的 localStorage，用「設定 → 匯出備份」保存。

## 環境變數（選用）
只有日後想改成跨裝置同步時才需要。

複製 `.env.example` 成 `.env.local`：

| 名稱 | 說明 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 專案網址 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 公開金鑰（anon 或 publishable）。不要填 service_role |
| `NEXT_PUBLIC_ENABLE_LOGIN` | 填 `1` 才會出現登入與註冊 |

## Supabase（選用）
1. 建立專案，到 SQL Editor 貼上 `supabase/setup.sql` 全文並執行一次（或用 CLI 套用 `supabase/migrations`）。
2. Authentication → URL Configuration，把 Site URL 設成正式網址。
3. 填好上面三個環境變數，重新部署。

## 部署到 Vercel
把專案推上 GitHub，在 Vercel 匯入，Framework 會自動偵測為 Next.js，不用改設定。

## 換上正式圖片
1. App 的設定 → 開發者模式 → 素材清單（`/design/assets-checklist`），複製 Prompt 去產圖。
2. 用同一頁的「整理產好的圖」去白底並存成正確檔名。
3. 放進 `public/assets/` 對應資料夾，重新部署。`scripts/scan-assets.mjs` 會在建置時找到它，自動取代暫代圖。
   夜晚版可以另外放 `檔名-night.png`。

## 結構
| 路徑 | 內容 |
|---|---|
| `src/lib/date.ts`、`agenda.ts` | 任務、行程、月曆共用的日期邏輯 |
| `src/lib/game.ts` | 遊戲規則（Demo 直接使用；雲端只作即時預覽） |
| `src/lib/store/` | 資料存取層：狀態、Supabase、離線佇列、所有寫入動作 |
| `src/data/catalog.json` | 建築、道具、獎勵數值。改完跑 `npm run gen:seed` 更新資料庫目錄 |
| `src/data/achievements.json`、`src/lib/achievements.ts` | 成就清單與達成條件 |
| `src/lib/letter.ts`、`weekly.ts`、`companion.ts` | 每日信件、每週回顧、主角台詞 |
| `src/data/assets.json` | 美術資產清單與 Prompt |
| `supabase/migrations/` | 資料表、目錄、獎勵函式、RLS |
| `scripts/art/` | 產生暫代插畫的程式 |

## 測試
```bash
npm test             # 日期、獎勵、解析、提醒
npm run test:db      # RLS 與防重複領獎（需要本機 PostgreSQL）
npm run typecheck && npm run lint
npm run build && npm start   # 另開終端機跑 python3 tests/e2e/flow.py
```

## 已知範圍
- 提醒在 App 開著或背景執行時才會跳；完全關閉時要靠行程的「加到手機行事曆」。
- 頭像在裝置上縮成 160px 後直接存進資料庫，沒有使用 Supabase Storage。
- 居民互動、季節裝飾、花店屬於之後的階段，資料表或素材欄位已預留。
