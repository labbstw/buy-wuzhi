# BUY物誌 商品圖片管理指南（IMAGE_GUIDE）

本專案已內建商品圖片支援與**優雅降級（Graceful Fallback）**機制：有圖時自動顯示白底商品縮圖並寫入 `Product` JSON-LD；無圖或圖片載入失敗時，自動無縫切換為「結構化規格視覺卡」，確保全站零破圖。

## 1. 圖片存放路徑與檔名規則

請將商品圖片依品類與商品 `id` 放於 `public/images/products/` 底下：

```text
public/images/products/[categoryId]/[productId].webp
```

### 範例
- 除濕機 `panasonic-f-y20jh`：
  `public/images/products/dehumidifiers/panasonic-f-y20jh.webp`
- 電腦螢幕 `asus-rog-swift-oled-pg32ucdm`：
  `public/images/products/monitors/asus-rog-swift-oled-pg32ucdm.webp`

> 檔名請一律使用小寫英數與連字號，與 `data/products/[categoryId].json` 中的 `id` 欄位完全一致。

## 2. 在商品資料檔填入 `image` 欄位

在對應的 `data/products/[categoryId].json` 商品物件中新增 `image`（選填）與 `imageAlt`（選填，未填時自動產生 `{品牌} {型號} {品類}`）：

```json
{
  "id": "panasonic-f-y20jh",
  "categoryId": "dehumidifiers",
  "brand": "Panasonic 國際牌",
  "model": "F-Y20JH",
  "image": "/images/products/dehumidifiers/panasonic-f-y20jh.webp",
  "imageAlt": "Panasonic 國際牌 F-Y20JH 除濕機"
}
```

- 支援站內相對路徑（如 `/images/products/dehumidifiers/panasonic-f-y20jh.webp`）或完整 `https://` 網址。
- 寫入後，商品卡片（`/category/`）、單一商品頁（`/product/`）與雙機對比頁（`/vs/`）會自動顯示該圖，且單一商品頁的 `Product` Schema JSON-LD `image` 會自動帶入完整絕對網址（`https://buywho.pages.dev/images/products/...`）。

## 3. 建議圖片規格

| 項目 | 建議規格 |
| :--- | :--- |
| **檔案格式** | WebP（優先，體積最小）或透明背景 PNG |
| **建議尺寸** | **600 × 600 px**（1:1 正方形，高解析度螢幕可至 800 × 800 px） |
| **背景與留白** | 純白底 `#FFFFFF` 或透明背景，四周保留約 8%～10% 安全留白 |
| **檔案大小** | 建議壓縮至 **50 KB 以下**，確保列表頁高速載入 |
| **顯示方式** | 前端統一使用 `object-contain` + `loading="lazy"`，不會裁切商品主體 |

## 4. 優雅降級行為

- 若商品未設定 `image` 欄位，或圖片檔暫未放置／載入逾時觸發 `onError`，`ProductVisualCard` 元件會自動切換為「結構化規格視覺卡」（顯示品牌、型號、上市年份與核心規格膠囊），不顯示瀏覽器破圖圖示。
