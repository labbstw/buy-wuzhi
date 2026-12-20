export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://buywho.pages.dev"
).replace(/\/+$/, "");

export const SITE_NAME = "BUY物網";
export const SITE_TITLE_DEFAULT = "BUY物網｜台灣 3C 與家電深度規格選購資料庫";
export const SITE_DESCRIPTION =
  "台灣最完整的 3C 與家電深度規格選購資料庫。依功能與詳細規格精準篩選、並排對比除濕機與 4K 電競螢幕，整理官方參考定價與社群真實避雷評價。";

/** 品類收錄索引門檻：未達門檻的品類前台可正常瀏覽，但標記 noindex, follow 且不寫入 sitemap.xml */
export const MIN_PRODUCTS_FOR_INDEX = 15;

/** 每個主力品類納入 Google 索引與 sitemap.xml 的熱門雙機 PK 組合數上限（防 Scaled Content） */
export const MAX_INDEXED_VS_PAIRS = 6;
