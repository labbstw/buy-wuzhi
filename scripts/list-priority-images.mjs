import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const IMG_ROOT = path.join(ROOT, "public", "images", "products");
const OUT_MD = path.join(ROOT, "PRIORITY_IMAGES_TOP50.md");

const PRIORITY_CATEGORIES = [
  { id: "dehumidifiers", quota: 16 },
  { id: "monitors", quota: 12 },
  { id: "ssds", quota: 6 },
  { id: "power-banks", quota: 4 },
  { id: "dishwashers", quota: 4 },
  { id: "air-conditioners", quota: 4 },
  { id: "air-purifiers", quota: 4 },
];

function main() {
  const catalog = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "categories.json"), "utf-8")
  );
  const catNameMap = new Map(
    (catalog.categories || []).map((c) => [c.id, c.name])
  );

  const rows = [];
  for (const { id: catId, quota } of PRIORITY_CATEGORIES) {
    const prodPath = path.join(DATA_DIR, "products", `${catId}.json`);
    if (!fs.existsSync(prodPath)) continue;
    const { products = [] } = JSON.parse(fs.readFileSync(prodPath, "utf-8"));
    const active = products.filter((p) => p.lifecycleStatus !== "archived");

    // 優先挑長銷款與高關注度主流機型
    const sorted = [...active].sort((a, b) => {
      const ae = a.isEvergreen || a.lifecycleStatus === "evergreen" ? 0 : 1;
      const be = b.isEvergreen || b.lifecycleStatus === "evergreen" ? 0 : 1;
      if (ae !== be) return ae - be;
      return (a.msrp_twd ?? 999999) - (b.msrp_twd ?? 999999);
    });

    for (const p of sorted.slice(0, quota)) {
      const relPath = `public/images/products/${catId}/${p.id}.webp`;
      const exists = fs.existsSync(path.join(ROOT, relPath));
      rows.push({
        idx: rows.length + 1,
        catName: catNameMap.get(catId) || catId,
        brand: p.brand,
        model: p.model,
        price: p.msrp_twd ? `NT$ ${p.msrp_twd.toLocaleString("zh-TW")}` : "未標示",
        relPath,
        status: exists ? "✅ 已補圖" : "⬜ 待補圖",
      });
    }
  }

  const lines = [
    "# BUY物誌 前 50 款爆品優先補圖對照清單",
    "",
    "- **圖片規格**：`600 × 600 px`、白底 `#FFFFFF`（或透明底）、WebP 格式（建議 `< 50 KB`）。",
    "- **自動生效**：只要將圖片依下方檔名放入 `public/images/products/[category]/[id].webp`，重新建置時系統會**自動偵測並切換顯示實拍圖**，同步寫入 `Product` JSON-LD `image` 欄位，不需手動改 JSON！",
    "- 重新產生本清單指令：`npm run images:todo`",
    "",
    "| # | 品類 | 品牌 | 型號 | 參考定價 | 目標檔案路徑 | 狀態 |",
    "| :-: | :--- | :--- | :--- | --: | :--- | :-: |",
    ...rows.map(
      (r) =>
        `| ${r.idx} | ${r.catName} | ${r.brand} | ${r.model} | ${r.price} | \`${r.relPath}\` | ${r.status} |`
    ),
    "",
  ];

  fs.writeFileSync(OUT_MD, lines.join("\n"), "utf-8");
  const doneCount = rows.filter((r) => r.status.includes("已補圖")).length;
  console.log(
    `[priority-images] Wrote ${rows.length} items (${doneCount} present, ${
      rows.length - doneCount
    } pending) -> PRIORITY_IMAGES_TOP50.md`
  );
}

main();
