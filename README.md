# BUY物網｜台灣 3C 與家電深度規格選購資料庫

**BUY物網** 是一套專為台灣消費者打造的「Schema 驅動（Schema-Driven）」3C 與家電深度規格選購網站，採用 **全靜態（SSG）＋零主機費** 架構，並內建 **GitHub Actions ＋ Gemini API 雲端全自動更新管線**。

---

## 核心特色

- **Schema 驅動多品類架構**：新增任何 3C／家電品類皆**不需修改前端程式碼**，只要新增 Schema JSON 與商品資料 JSON 即可自動生成篩選器、商品卡片、比較表與詳情頁。
- **多維度動態篩選＋URL Query 同步**：依據各品類 Schema 自動渲染數值滑桿、多選標籤與必備功能開關，支援一鍵複製分享篩選網址。
- **跨商品橫向並排比較器**：全站 Sticky 浮動比較列＋`/compare/` 比較頁，一次比較 2～4 款同品類商品，支援「僅顯示差異欄位」與自動標示各指標最佳值。
- **導購聯盟連結集中管理**：價格統一標示「官方參考定價（NT$）」，並透過 `config/affiliate.ts` 集中管理蝦皮、momo、PChome、品牌官網追蹤參數與型號搜尋模板。
- **雲端全自動更新管線**：透過 GitHub Actions 每週定時抓取 PChome 24h 與 PTT（`E-appliance`、`LCD`）公開討論，以 Gemini Structured Outputs 清洗、Pydantic 嚴格驗證，自動 Commit 觸發 Cloudflare Pages / Vercel 重建。

---

## 專案架構

```text
├── config/
│   └── affiliate.ts                 # 聯盟行銷追蹤參數與通路導購 URL 集中管理
├── data/
│   ├── categories.json              # 全站品類目錄與首頁「快速選購情境」入口
│   ├── schemas/
│   │   ├── dehumidifiers.json       # 除濕機規格欄位、分組、篩選器與最佳值定義
│   │   └── monitors.json            # 4K／電競螢幕規格欄位與篩選器定義
│   └── products/
│       ├── dehumidifiers.json       # 台灣市售除濕機代表型號規格庫（8 筆）
│       └── monitors.json            # 台灣市售 4K／電競螢幕代表型號規格庫（8 筆）
├── src/
│   ├── app/
│   │   ├── page.tsx                 # 首頁（全站搜尋、品類總覽、快速情境）
│   │   ├── category/[slug]/page.tsx # 品類深度篩選頁（靜態匯出）
│   │   ├── compare/page.tsx         # 跨商品橫向並排比較頁
│   │   └── product/[category]/[id]/page.tsx # 商品詳情、導購與避雷筆記頁
│   ├── components/                  # Header, Footer, 篩選器, 比較器, 浮動比較列
│   ├── lib/                         # JSON 資料載入與規格格式化工具
│   └── types/catalog.ts             # TypeScript 型別定義
├── automation/
│   ├── requirements.txt             # Python 依賴（pydantic, httpx, bs4, google-genai, openai）
│   ├── schemas.py                   # Pydantic v2 嚴格驗證與動態 Schema 檢核
│   ├── scraper.py                   # PChome 24h 公開 API + PTT 網頁版擷取器
│   ├── llm_enricher.py              # Gemini API Structured Outputs（支援切換 OpenAI-compatible）
│   ├── watchlist.json               # 各品類追蹤型號與自動探索關鍵字
│   └── run_update.py                # 主管線腳本（支援 --dry-run / --auto-discover / --validate-only）
└── .github/workflows/
    └── auto-update.yml              # GitHub Actions 定期排程＋手動觸發＋自動 Commit
```

---

## 本地開發與靜態建置

### 1. 前端網站
```bash
npm install
npm run dev       # 本地開發預覽 (http://localhost:3000)
npm run build     # 靜態匯出至 out/ 目錄
```

### 2. Python 自動更新與驗證管線
```bash
pip install -r automation/requirements.txt

# 僅驗證所有現有 JSON 資料是否完全符合 Schema
python automation/run_update.py --validate-only

# 測試乾跑（不寫入檔案）
python automation/run_update.py --category all --dry-run

# 帶入 GEMINI_API_KEY 實際更新並探索新型號
# PowerShell:
$env:GEMINI_API_KEY="你的_GEMINI_API_KEY"
python automation/run_update.py --category dehumidifiers --auto-discover
```

若要切換為其他 OpenAI-compatible API（例如 OpenRouter、DeepSeek、OpenAI）：
```bash
LLM_PROVIDER=openai_compatible
OPENAI_API_KEY=你的金鑰
OPENAI_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-4o-mini
```

---

## 雲端全自動更新設定（GitHub Actions）

1. 將本專案推送到你的 GitHub Repository（預設分支 `main`）。
2. 前往 GitHub Repo 的 **Settings → Secrets and variables → Actions → Secrets**。
3. 點選 **New repository secret**，新增：
   - Name: `GEMINI_API_KEY`
   - Secret: 貼上你從 [Google AI Studio](https://aistudio.google.com/) 取得的 API Key。
4. 前往 **Settings → Actions → General → Workflow permissions**，確認已勾選 **Read and write permissions**（允許 Actions 自動 commit 回 `main`）。
5. 排程已預設於 **每週二、週五台灣時間 04:00** 自動執行；你也可以隨時至 **Actions → BUY物網 Auto-Update Spec Database → Run workflow** 手動測試（支援勾選 `dry_run`）。

---

## 零主機費部署至 Cloudflare Pages

本專案已內建「**數千款型號規模打底**」：
- 每次 `npm run build` 會先自動執行 `scripts/build-search-index.mjs`，產出精簡索引 `public/search-index.json`（延遲載入，不膨脹首頁 HTML）。
- 已內建 `.github/workflows/deploy-cloudflare.yml`，在 GitHub Actions 端完成建置並推送 `out/`，避免 Cloudflare Pages 建置超時。

### 方式 A：從本機一鍵直接部署（最快）
```powershell
npx wrangler login
npx wrangler pages project create buy-wuzhi --production-branch main
npm run build
npx wrangler pages deploy out --project-name buy-wuzhi
```

### 方式 B：透過 GitHub Actions 全自動部署（推薦，搭配每週自動更新）
1. 在 Cloudflare Dashboard 建立 API Token（權限選擇 **Cloudflare Pages: Edit**）並記下右側的 **Account ID**。
2. 到 GitHub Repo 的 **Settings → Secrets and variables → Actions → Secrets** 新增：
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
3. 未來每次推送至 `main` 或每週自動更新管線提交新資料，[deploy-cloudflare.yml](.github/workflows/deploy-cloudflare.yml) 會自動重建並部署最新靜態網站！

---

## 如何零改碼新增一個全新的 3C／家電品類？

假設要新增「**空氣清淨機 (`air-purifiers`)**」，完全不需要修改任何 `.tsx` 前端程式碼，只需 4 步：

1. **建立 Schema**：新增 `data/schemas/air-purifiers.json`，定義 `groups`、`sortOptions`、`cardSpecIds` 與所有 `fields`（如 CADR 值、HEPA 等級、適用坪數、濾網價格、噪音分貝等）。
2. **建立商品資料**：新增 `data/products/air-purifiers.json`，放入初始商品資料。
3. **註冊品類目錄**：在 `data/categories.json` 的 `categories` 陣列中加入 `air-purifiers`（可選 `icon`: `"Wind"`），並可視需要於 `quickScenarios` 新增快速選購情境按鈕。
4. **加入自動追蹤清單**：在 `automation/watchlist.json` 加入 `air-purifiers` 的 PTT 看板與關鍵字。

執行 `python automation/run_update.py --validate-only` 與 `npm run build`，新品類的篩選頁、比較器與所有商品詳情頁即自動生成！
