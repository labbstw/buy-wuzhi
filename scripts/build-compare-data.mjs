import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const OUT_DIR = path.join(ROOT, "public", "data", "categories");

function main() {
  const catalog = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "categories.json"), "utf-8")
  );
  fs.mkdirSync(OUT_DIR, { recursive: true });

  let count = 0;
  for (const cat of catalog.categories || []) {
    const prodPath = path.join(DATA_DIR, "products", `${cat.id}.json`);
    const schemaPath = path.join(DATA_DIR, "schemas", `${cat.id}.json`);
    if (!fs.existsSync(prodPath) || !fs.existsSync(schemaPath)) continue;

    const { products = [] } = JSON.parse(fs.readFileSync(prodPath, "utf-8"));
    const schema = JSON.parse(fs.readFileSync(schemaPath, "utf-8"));
    const active = products.filter((p) => p.lifecycleStatus !== "archived");

    const slimProducts = active.map((p) => ({
      id: p.id,
      categoryId: p.categoryId,
      brand: p.brand,
      model: p.model,
      name: p.name,
      tagline: p.tagline,
      buyingTip: p.buyingTip,
      msrp_twd: p.msrp_twd ?? null,
      releaseYear: p.releaseYear ?? null,
      isEvergreen: p.isEvergreen ?? false,
      lifecycleStatus: p.lifecycleStatus ?? "active",
      image: p.image ?? undefined,
      imageAlt: p.imageAlt ?? undefined,
      specs: p.specs || {},
    }));

    fs.writeFileSync(
      path.join(OUT_DIR, `${cat.id}.json`),
      JSON.stringify({ schema, products: slimProducts }),
      "utf-8"
    );
    count++;
  }

  console.log(`[compare-data] Generated ${count} category JSON files -> public/data/categories/`);
}

main();
