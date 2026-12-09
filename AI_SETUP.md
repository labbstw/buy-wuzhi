# BUY物誌 AI 智慧選設定指南（AI_SETUP）

本專案的「AI 智慧選」採用 **Cloudflare Pages Functions**（`functions/api/ai-recommend.ts`）作為安全後端代理，**前端程式碼完全不包含任何 API 金鑰**，且所有推薦結果皆強制與站內真實商品目錄（`public/ai-catalog.json`）進行 ID 白名單比對，確保零幻覺。

---

## 1. Cloudflare Pages 環境變數設定

請至 **Cloudflare Dashboard → Workers & Pages → `buywho` → Settings → Environment variables**（Production 與 Preview 皆可設定），填入以下變數：

| 變數名稱 | 類型 | 是否必填 | 說明 |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | Secret（加密） | 建議填入 | Google AI Studio 核發的主 Gemini API Key。**未設定或額度用盡時會自動切換至備援模型與本地規則引擎，絕不當機。** |
| `GEMINI_API_KEY_BACKUP` | Secret（加密） | 選填（備援） | 第二組備援 Gemini API Key；當主金鑰所有模型額度皆滿（`429`）時自動接手。 |
| `GEMINI_MODEL` | Plaintext | 選填 | 預設主模型為 `gemini-3.5-flash-lite`。 |
| `GEMINI_FALLBACK_MODELS` | Plaintext | 選填 | 逗號分隔的備援模型順序（預設自動依序備援 `gemini-3.5-flash-lite` → `gemini-3.5-flash` → `gemini-2.5-flash` → `gemini-2.5-flash-lite` → 本地規則引擎）。 |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Plaintext（Build-time） | 選填（防盜刷建議） | Cloudflare Turnstile 免費人機驗證的 Site Key（前端建置時嵌入）。未設定時前端不載入驗證元件。 |
| `TURNSTILE_SECRET_KEY` | Secret（加密） | 選填（搭配上項） | Cloudflare Turnstile 的 Secret Key（後端 `siteverify` 驗證用）。未設定時後端自動略過驗證。 |

> **備註**：設定或修改 `NEXT_PUBLIC_TURNSTILE_SITE_KEY` 後需重新執行一次建置與部署，前端才會讀取新值；修改 `GEMINI_API_KEY`、`GEMINI_MODEL` 或 `TURNSTILE_SECRET_KEY` 則重新部署 Pages 即可立即生效。

---

## 2. 多模型自動備援與熔斷機制（Failover & Circuit Breaker）

後端 `functions/api/ai-recommend.ts` 內建三層高可用備援：
1. **多模型自動切換**：依序嘗試 `GEMINI_MODEL` → `GEMINI_FALLBACK_MODELS` → 內建順序（`gemini-3.5-flash-lite` → `gemini-3.5-flash` → `gemini-2.5-flash` → `gemini-2.5-flash-lite`）。
   - 若某模型回傳 `404`（官方停用／下線），自動熔斷跳過 **6 小時**。
   - 若某模型回傳 `429`（額度滿）或 `503`（過載），自動冷卻 **10 分鐘**並秒切下一個可用模型。
   - 單次 API 呼叫限時 **8.5 秒**，逾時即切換下一備援。
2. **備援金鑰自動接手**：若設定 `GEMINI_API_KEY_BACKUP`，主金鑰全線滿額時自動切換至備援金鑰。
3. **終極保底（本地規則引擎）**：若所有雲端模型皆停用或滿額，無縫降級回本地零幻覺規則引擎（`source: "rule_fallback"`），確保網站永不中斷。

---

## 3. 同 IP 防惡意耗用流量機制（Anti-Abuse）

- **跨站來源阻擋**：拒絕非 `buywho.pages.dev` / `localhost` 的外部 `Origin` 盜用。
- **封包體積與字數上限**：限制 Request Body ≦ **4 KB**、查詢字串 ≦ **150 字**。
- **四層同 IP 限流**：
  1. **防連發冷卻**：同 IP 每 **1.5 秒**最多 1 次。
  2. **分鐘上限**：同 IP 每分鐘最多 **30 次**。
  3. **每日上限**：同 IP 每日最多 **100 次**。
  4. **惡意重試自動封鎖**：10 分鐘內連續觸發超限 **5 次**，自動鎖定該 IP **30 分鐘**（0 Token 消耗直接回傳 `429`）。
- **重複查詢 5 分鐘快取**：相同問題直接命中快取，不重複消耗 Gemini 額度。
- **選配跨節點共享限流（KV Namespace）**：若希望跨 Cloudflare 邊緣節點嚴格共用配額與封鎖名單，可於 Cloudflare 建立一個免費 KV Namespace，並在 Pages 專案 **Settings → Functions → KV namespace bindings** 綁定變數名稱 `AI_RATE_LIMIT_KV`。

---

## 3. 零成本設計與防幻覺機制

1. **熱門情境膠囊（0 API 成本）**：首頁 4 顆與各分類頁 3 顆預設情境按鈕，點擊後直接在瀏覽器端讀取 `public/ai-catalog.json` 並透過規則引擎即時運算，**完全不呼叫 `/api/ai-recommend` 與 Gemini API**。
2. **輸入字數與輸出上限**：單次自訂查詢限制最多 **150 字**，Gemini 限制 `maxOutputTokens: 700` 與 `responseMimeType: "application/json"`。
3. **100% 站內 ID 白名單**：後端收到模型 JSON 後，逐筆核對 `{ category, id }` 是否真實存在於 `public/ai-catalog.json`，剔除任何不存在的項目；若外部 API 逾時或額度耗盡，自動無縫降級回本地規則引擎回傳真實商品。
