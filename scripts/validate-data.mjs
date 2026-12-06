import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const BRANDS_PATH = path.join(ROOT, "config", "brands.json");

function main() {
  const { brandAliasMap } = JSON.parse(fs.readFileSync(BRANDS_PATH, "utf-8"));
  const catalog = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "categories.json"), "utf-8")
  );

  const errors = [];
  const globalBrandsByLower = new Map();
  let totalProducts = 0;

  for (const cat of catalog.categories || []) {
    const prodPath = path.join(DATA_DIR, "products", `${cat.id}.json`);
    const schemaPath = path.join(DATA_DIR, "schemas", `${cat.id}.json`);

    if (!fs.existsSync(prodPath)) {
      errors.push(`[${cat.id}] Missing product dataset: ${prodPath}`);
      continue;
    }
    if (!fs.existsSync(schemaPath)) {
      errors.push(`[${cat.id}] Missing schema file: ${schemaPath}`);
      continue;
    }

    const dataset = JSON.parse(fs.readFileSync(prodPath, "utf-8"));
    const products = dataset.products || [];
    const seenIds = new Set();

    for (const p of products) {
      totalProducts++;

      // 1. Required fields check
      for (const reqKey of ["id", "categoryId", "brand", "model", "name", "tagline", "buyingTip"]) {
        if (!p[reqKey] || String(p[reqKey]).trim().length === 0) {
          errors.push(`[${cat.id}/${p.id || "?"}] Missing required field: ${reqKey}`);
        }
      }

      // 2. Duplicate ID check
      if (seenIds.has(p.id)) {
        errors.push(`[${cat.id}] Duplicate product id: ${p.id}`);
      }
      seenIds.add(p.id);

      // 3. Misclassified model-as-brand check
      const brand = String(p.brand || "").trim();
      const model = String(p.model || "").trim();
      if (brand && model && brand.toLowerCase() === model.toLowerCase()) {
        errors.push(`[${cat.id}/${p.id}] Brand equals model (${brand}); likely misclassified brand.`);
      }

      // 4. Brand alias normalization check
      const lower = brand.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(brandAliasMap, lower)) {
        const canonical = brandAliasMap[lower];
        if (brand !== canonical) {
          errors.push(
            `[${cat.id}/${p.id}] Non-canonical brand "${brand}" -> should be "${canonical}"`
          );
        }
      }

      // 5. Cross-category case-variant duplicate check
      const prevCanonical = globalBrandsByLower.get(lower);
      if (prevCanonical && prevCanonical !== brand) {
        errors.push(
          `[${cat.id}/${p.id}] Duplicate brand casing variant: "${brand}" vs "${prevCanonical}"`
        );
      } else if (brand) {
        globalBrandsByLower.set(lower, brand);
      }
    }
  }

  if (errors.length > 0) {
    console.error(`\n[validate-data] FAILED with ${errors.length} error(s):`);
    for (const e of errors.slice(0, 40)) {
      console.error("  -", e);
    }
    if (errors.length > 40) {
      console.error(`  ... and ${errors.length - 40} more`);
    }
    process.exit(1);
  }

  console.log(
    `[validate-data] PASSED: ${(catalog.categories || []).length} categories, ${totalProducts} products, ${globalBrandsByLower.size} canonical brands.`
  );
}

main();
