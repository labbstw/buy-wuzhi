# BUY物網（buywho.pages.dev）設計系統規範（DESIGN.md）

> 參考 `awesome-design-md` 9 段式設計系統架構，融合 **Apple**（商品留白與純淨畫框）、**Stripe**（精準細邊框與多層微陰影）與 **Notion**（高密度規格表格閱讀節奏），定義 BUY物網的「專業 3C 與家電深度規格橫評」視覺語言。

---

## 1. Visual Theme & Atmosphere（視覺氛圍）
- **定位**：克制、客觀、高資訊密度的專業 3C 規格資料庫與編輯型選品媒體。
- **視覺基調**：純白畫布為主、極淡冷灰作結構分區、寶藍只留給關鍵行動與選中狀態；透過「精準細邊框（hairline border）＋極微弱雙層陰影」建立層次，拒絕浮誇漸層、霓虹燈效或電商賣場式紅底促銷感。

## 2. Color Palette & Semantic Roles（色票系統）
| 語意角色 | 色碼 | Tailwind Token | 使用規範 |
|---|---|---|---|
| Canvas Primary | `#FFFFFF` | `bg-white` | 頁面主背景、商品卡、詳情主區塊 |
| Canvas Subtle | `#F8FAFC` | `bg-slate-50` | 側邊篩選欄、規格數值格、頁尾區 |
| Canvas Studio | `#FAFBFD` | `.studio-stage` | 官方商品棚拍圖底框（極淺微藍白） |
| Ink Primary | `#0F172A` | `text-slate-900` | H1/H2 標題、型號、價格、核心數值 |
| Ink Secondary | `#475569` | `text-slate-600` | 正文、說明文字、表格標籤（對比度 ≥ 7.5:1） |
| Ink Muted | `#64748B` | `text-slate-500` | 次要註記、更新日期（對比度 ≥ 4.6:1，嚴禁更淺） |
| Hairline Border | `rgba(15,23,42,0.08)` | `border-slate-200/80` | 卡片外框、分隔線、表格格線 |
| Brand Accent | `#1D4ED8` | `brand-600` / `brand-700` | 主要 CTA、選中態、連結高亮 |
| Brand Tint | `#EFF6FF` | `bg-brand-50` | 選中篩選標籤、重點提示柔底 |
| Semantic Winner | `#047857` / `#ECFDF5` | `emerald-700` / `emerald-50` | 並排比較「本項最佳」、優點標記 |
| Semantic Caution | `#B45309` / `#FFFBEB` | `amber-700` / `amber-50` | 注意事項、避雷重點 |

## 3. Typography & Numeric Precision（字體與數字規範）
- **字體階層**：
  - 頁面主標（`h1`）：`text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900`（`text-wrap: balance`）
  - 區塊標題（`h2`）：`text-lg sm:text-xl font-bold tracking-tight text-slate-900`
  - 卡片型號（`h3`）：`text-base font-bold tracking-tight text-slate-900`
  - 正文／規格值：`text-sm leading-relaxed text-slate-700`
  - 功能性下限：**全站所有標籤、按鈕、徽章與註解一律 ≥ `11px`**（嚴禁 `< 11px`）。
- **數據對齊**：價格（`NT$ 12,900`）、分貝、容量、讀寫速度與日期一律套用 `tabular-nums`，確保直欄與卡片數值嚴格對齊。

## 4. Elevation & Border System（陰影與邊框層級）
- **Level 0（靜態分區）**：`bg-slate-50/80` 無陰影，以 `1px` 細分隔線或背景色差區分。
- **Level 1（標準卡片 `.surface-card`）**：`bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)]`。
- **Level 2（互動卡片懸停 `.surface-interactive`）**：懸停時平滑上浮 `hover:-translate-y-0.5 hover:border-brand-300/80 hover:shadow-[0_10px_24px_-12px_rgba(15,23,42,0.14),0_2px_6px_-2px_rgba(29,78,216,0.08)]`。
- **Level 3（浮動層／選單／比較列）**：`backdrop-blur-md bg-white/90 shadow-xl shadow-slate-900/10`。

## 5. Component Specifications（核心元件規範）
- **頁首（Header）**：高 `64px`，`bg-white/85 backdrop-blur-md border-b border-slate-200/75`，保留品牌識別、全部分類 Mega Menu、前 4 大快速分類與全域搜尋，不放冗餘功能鍵。
- **官方商品圖畫框（`.studio-stage`）**：純白微冷底＋柔和內細框，固定高寬防 CLS，`object-contain` 留足呼吸白邊；無圖商品卡片採 `fallbackMode="none"` 維持極簡不重複。
- **商品卡（Product Card）**：扁平單層結構（禁止卡片套卡片），由上至下依序為：官方棚拍圖（若有）→ 品牌／年份＋價格（右對齊 `tabular-nums`）→ 型號標題＋精簡定位 → 無邊框淺灰規格格（2～3 欄）→ 單行選購重點 → 底部「加入比較／完整規格與查價」雙按鈕。
- **比較表（Compare / VS Matrix）**：`sticky left-0` 首欄固定，偶數列極淡斑馬紋 `even:bg-slate-50/50`，勝出數值配 `emerald-50 text-emerald-700` 膠囊標示。
- **按鈕與導購**：主要 CTA 採 `bg-slate-900 text-white hover:bg-brand-600` 或 `bg-brand-600 text-white hover:bg-brand-700`；外部電商導購按鈕採用靜態完整 Tailwind 色票表，確保高對比。

## 6. Layout & Spacing Rhythm（版面與留白節奏）
- 最大容器寬度：`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`。
- 4px / 8px 倍數間距系統；區塊垂直節奏 `py-8 sm:py-10`，卡片內距 `p-5`（詳情主卡 `p-6 sm:p-7`）。
- 隱藏原生醜陋捲軸（`.no-scrollbar`），保留觸控與滾輪平滑滑動；預算分級列使用 `flex-wrap` 自然換行。

## 7. Motion & Micro-interactions（微互動原則）
- 所有互動轉換統一 `transition-all duration-200 ease-out`，避免生硬跳動或誇張彈跳。
- 圖片懸停極輕微縮放 `group-hover:scale-[1.03]`；支援 `@view-transition` 與 `prefers-reduced-motion` 自動降級。

## 8. Responsive Breakpoints（響應式斷點）
- Mobile（`390px`）：單欄卡片、底部抽屜篩選器、比較表橫向捲動＋首欄固定、頁尾與側欄依比較列狀態動態補足底距防遮擋。
- Desktop（`1024px+`）：首頁「熱門選品庫」4 欄網格、分類頁左側 `280px` 固定篩選欄＋右側 2 欄商品卡。

## 9. Do's & Don'ts（絕對遵守原則）
- **DO**：保持全站白底專業媒體質感、高對比可讀性、`tabular-nums` 對齊、100% 純品牌官方棚拍圖。
- **DON'T**：禁止卡片內再包多層 `border + shadow` 卡片、禁止使用電商促銷文字縮圖或業餘開箱照、禁止 `< 11px` 字體、禁止低對比淺灰字、禁止隱藏 SEO 商品列表。
