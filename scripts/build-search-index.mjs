import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const OUT_FILE = path.join(ROOT, "public", "search-index.json");

function main() {
  const categoriesJson = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "categories.json"), "utf-8")
  );
  const categoryNameMap = new Map(
    (categoriesJson.categories || []).map((c) => [c.id, c.name])
  );

  const items = [];
  for (const cat of categoriesJson.categories || []) {
    const prodPath = path.join(DATA_DIR, "products", `${cat.id}.json`);
    if (!fs.existsSync(prodPath)) continue;
    const dataset = JSON.parse(fs.readFileSync(prodPath, "utf-8"));
    for (const p of dataset.products || []) {
      if (p.lifecycleStatus === "archived") continue;
      items.push({
        id: p.id,
        categoryId: p.categoryId,
        categoryName: categoryNameMap.get(p.categoryId) || p.categoryId,
        brand: p.brand,
        model: p.model,
        name: p.name,
        tagline: p.tagline,
        msrp_twd: p.msrp_twd ?? null,
      });
    }
  }

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(items), "utf-8");
  const kb = (Buffer.byteLength(JSON.stringify(items), "utf-8") / 1024).toFixed(1);
  console.log(`[search-index] Generated ${items.length} items (${kb} KB) -> public/search-index.json`);
}

main();
