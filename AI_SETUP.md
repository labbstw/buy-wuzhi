# BUY物誌 AI 智慧選設定指南（AI_SETUP）

本專案的「AI 智慧選」採用 **Cloudflare Pages Functions**（`functions/api/ai-recommend.ts`）作為安全後端代理，**前端程式碼完全不包含任何 API 金鑰**，且所有推薦結果皆強制與站內真實商品目錄（`public/ai-catalog.json`）進行 ID 白名單比對，確保零幻覺。

---

## 1. Cloudflare Pages 環境變數設定

請至 **Cloudflare Dashboard → Workers & Pages → `buywho` → Settings → Environment variables**（Production 與 Preview 皆可設定），填入以下變數：

| 變數名稱 | 類型 | 是否必填 | 說明 |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | Secret（加密） | 建議填入 | Google AI Studio 核發的 Gemini API Key。**未設定時系統會自動切換至本地規則引擎降級模式，不會報錯當機。** |
| `GEMINI_MODEL` | Plaintext | 選填 | 預設為 `gemini-2.5-flash`，可視成本與速度需求改為 `gemini-2.0-flash` 或 `gemini-2.5-flash-lite`。 |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Plaintext（Build-time） | 選填（防盜刷建議） | Cloudflare Turnstile 免費人機驗證的 Site Key（前端建置時嵌入）。未設定時前端不載入驗證元件。 |
| `TURNSTILE_SECRET_KEY` | Secret（加密） | 選填（搭配上項） | Cloudflare Turnstile 的 Secret Key（後端 `siteverify` 驗證用）。未設定時後端自動略過驗證。 |

> **備註**：設定或修改 `NEXT_PUBLIC_TURNSTILE_SITE_KEY` 後需重新執行一次建置與部署，前端才會讀取新值；修改 `GEMINI_API_KEY`、`GEMINI_MODEL` 或 `TURNSTILE_SECRET_KEY` 則重新部署 Pages 即可立即生效。

---

## 2. 選配：跨節點共享 IP 限流（KV Namespace）

後端已內建 **IP Rate Limit**（每分鐘最多 **3 次**、每日最多 **10 次**，超過即回傳友善的繁體中文提示）：
- **零設定預設**：使用執行個體記憶體限流（不需額外建立資源即可運作）。
- **進階共享限流（免費額度內）**：若希望跨 Cloudflare 邊緣節點嚴格共用配額，可於 Cloudflare 建立一個 KV Namespace，並在 Pages 專案 **Settings → Functions → KV namespace bindings** 綁定變數名稱 `AI_RATE_LIMIT_KV`。

---

## 3. 零成本設計與防幻覺機制

1. **熱門情境膠囊（0 API 成本）**：首頁 4 顆與各分類頁 3 顆預設情境按鈕，點擊後直接在瀏覽器端讀取 `public/ai-catalog.json` 並透過規則引擎即時運算，**完全不呼叫 `/api/ai-recommend` 與 Gemini API**。
2. **輸入字數與輸出上限**：單次自訂查詢限制最多 **150 字**，Gemini 限制 `maxOutputTokens: 700` 與 `responseMimeType: "application/json"`。
3. **100% 站內 ID 白名單**：後端收到模型 JSON 後，逐筆核對 `{ category, id }` 是否真實存在於 `public/ai-catalog.json`，剔除任何不存在的項目；若外部 API 逾時或額度耗盡，自動無縫降級回本地規則引擎回傳真實商品。
