import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const BRANDS_PATH = path.join(ROOT, "config", "brands.json");

function normalizeModelKey(model) {
  return String(model || "")
    .toLowerCase()
    .replace(/-tw\b/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function getBrandAsciiRoot(brand) {
  return String(brand || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function extractSsdSeries(product) {
  const text = `${product.model || ""} ${product.name || ""}`.toLowerCase();
  if (/990\s*pro|mz-v9p/.test(text)) {
    const isHeatsink = /heatsink|散熱片|t0cw/.test(text);
    return isHeatsink ? "990-pro-heatsink" : "990-pro";
  }
  if (/sn850x|wds\d+t2x0e/.test(text)) return "sn850x";
  if (/kc3000|skc3000/.test(text)) return "kc3000";
  if (/t500|ct\d+t500/.test(text)) return "t500";
  if (/creator\s*phone\s*ssd/.test(text)) return "creator-phone-ssd";
  return null;
}

function main() {
  const { brandAliasMap } = JSON.parse(fs.readFileSync(BRANDS_PATH, "utf-8"));
  const catalog = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "categories.json"), "utf-8")
  );

  const errors = [];
  const globalBrandsByLower = new Map();
  const globalBrandsByAscii = new Map();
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
    const seenModelKeys = new Map();
    const ssdSeriesGroups = new Map();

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

      // 3. Duplicate or near-duplicate model / part number within same category
      const brand = String(p.brand || "").trim();
      const model = String(p.model || "").trim();
      const modelKey = `${getBrandAsciiRoot(brand)}::${normalizeModelKey(model)}`;
      if (normalizeModelKey(model).length >= 4) {
        if (seenModelKeys.has(modelKey)) {
          errors.push(
            `[${cat.id}/${p.id}] Duplicate/near-duplicate model "${model}" conflicts with "${seenModelKeys.get(modelKey)}"`
          );
        } else {
          seenModelKeys.set(modelKey, `${p.id} (${model})`);
        }
      }

      // 4. Misclassified model-as-brand check
      if (brand && model && brand.toLowerCase() === model.toLowerCase()) {
        errors.push(`[${cat.id}/${p.id}] Brand equals model (${brand}); likely misclassified brand.`);
      }

      // 5. Brand alias normalization check
      const lower = brand.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(brandAliasMap, lower)) {
        const canonical = brandAliasMap[lower];
        if (brand !== canonical) {
          errors.push(
            `[${cat.id}/${p.id}] Non-canonical brand "${brand}" -> should be "${canonical}"`
          );
        }
      }

      // 6. Cross-category case-variant & mixed Chinese/English brand duplicate check
      const prevCanonical = globalBrandsByLower.get(lower);
      if (prevCanonical && prevCanonical !== brand) {
        errors.push(
          `[${cat.id}/${p.id}] Duplicate brand casing variant: "${brand}" vs "${prevCanonical}"`
        );
      } else if (brand) {
        globalBrandsByLower.set(lower, brand);
      }

      const asciiRoot = getBrandAsciiRoot(brand);
      if (asciiRoot.length >= 2) {
        const prevAsciiBrand = globalBrandsByAscii.get(asciiRoot);
        if (prevAsciiBrand && prevAsciiBrand !== brand) {
          errors.push(
            `[${cat.id}/${p.id}] Unmerged brand variant (same root "${asciiRoot}"): "${brand}" vs "${prevAsciiBrand}"`
          );
        } else {
          globalBrandsByAscii.set(asciiRoot, brand);
        }
      }

      // 7. Dehumidifier capacity-vs-ping sanity ratio check
      if (cat.id === "dehumidifiers") {
        const cap = p.specs?.daily_capacity_l;
        const ping = p.specs?.applicable_ping;
        if (typeof cap === "number" && cap > 0 && typeof ping === "number" && ping > 0) {
          const ratio = ping / cap;
          if (ratio < 0.55 || ratio > 2.2) {
            errors.push(
              `[dehumidifiers/${p.id}] Implausible capacity-to-ping ratio: ${cap}L / ${ping}坪 (ratio=${ratio.toFixed(2)}, expected 0.55~2.20)`
            );
          }
        }
      }

      // 8. Collect SSD series for capacity-vs-price inversion check
      if (cat.id === "ssds") {
        const series = extractSsdSeries(p);
        const capTb = p.specs?.capacity_tb;
        if (series && typeof capTb === "number" && typeof p.msrp_twd === "number") {
          const key = `${brand}::${series}`;
          if (!ssdSeriesGroups.has(key)) ssdSeriesGroups.set(key, []);
          ssdSeriesGroups.get(key).push({ id: p.id, model, capTb, price: p.msrp_twd });
        }
      }
    }

    // Check SSD same-series capacity duplicates & price inversions (e.g. 1TB > 2TB)
    for (const [seriesKey, entries] of ssdSeriesGroups.entries()) {
      entries.sort((a, b) => a.capTb - b.capTb);
      for (let i = 1; i < entries.length; i++) {
        const prev = entries[i - 1];
        const curr = entries[i];
        if (prev.capTb === curr.capTb) {
          errors.push(
            `[ssds] Duplicate series+capacity (${seriesKey} ${curr.capTb}TB): "${prev.id}" and "${curr.id}"`
          );
        } else if (prev.price > curr.price) {
          errors.push(
            `[ssds] Price inversion in ${seriesKey}: ${prev.capTb}TB (${prev.id}, NT$${prev.price}) > ${curr.capTb}TB (${curr.id}, NT$${curr.price})`
          );
        }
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
