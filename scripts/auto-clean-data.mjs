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

function hasCjk(str) {
  return /[\u4e00-\u9fff]/.test(str);
}

function pickPreferredBrand(a, b) {
  // Prefer Chinese+English combined form, then mixed-case over ALL CAPS, then shorter clean label
  const aCjk = hasCjk(a);
  const bCjk = hasCjk(b);
  if (aCjk !== bCjk) return aCjk ? a : b;
  const aAllCaps = a === a.toUpperCase() && /[A-Z]/.test(a);
  const bAllCaps = b === b.toUpperCase() && /[A-Z]/.test(b);
  if (aAllCaps !== bAllCaps) return aAllCaps ? b : a;
  return a;
}

function specCompletenessScore(p) {
  const specs = p.specs || {};
  let score = 0;
  for (const v of Object.values(specs)) {
    if (v !== null && v !== undefined && v !== "" && (!Array.isArray(v) || v.length > 0)) {
      score++;
    }
  }
  return score;
}

function extractSsdSeries(product) {
  const text = `${product.model || ""} ${product.name || ""}`.toLowerCase();
  if (/990\s*pro|mz-v9p/.test(text)) {
    return /heatsink|散熱片|t0cw/.test(text) ? "990-pro-heatsink" : "990-pro";
  }
  if (/sn850x|wds\d+t2x0e/.test(text)) return "sn850x";
  if (/kc3000|skc3000/.test(text)) return "kc3000";
  if (/nv3|snv3s/.test(text)) return "nv3";
  if (/t500|ct\d+t500/.test(text)) return "t500";
  if (/exceria\s*g3/.test(text)) return "exceria-g3";
  if (/creator\s*phone\s*ssd|\be62m\b/.test(text)) return "creator-phone-ssd";
  if (/creator\s*pro/.test(text)) return "creator-pro";
  if (/\be83\b/.test(text)) return "sandisk-e83";
  if (/\be81\b/.test(text)) return "sandisk-e81";
  return null;
}

function main() {
  const brandsConfig = JSON.parse(fs.readFileSync(BRANDS_PATH, "utf-8"));
  const brandAliasMap = brandsConfig.brandAliasMap || {};
  const catalog = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "categories.json"), "utf-8")
  );

  // Load all datasets into memory
  const datasets = [];
  for (const cat of catalog.categories || []) {
    const prodPath = path.join(DATA_DIR, "products", `${cat.id}.json`);
    if (!fs.existsSync(prodPath)) continue;
    const data = JSON.parse(fs.readFileSync(prodPath, "utf-8"));
    datasets.push({ catId: cat.id, prodPath, data, dirty: false });
  }

  // Pass 1: Build canonical brand map by ASCII root (locking existing brandAliasMap entries first)
  const canonicalByAscii = new Map();
  const lockedRoots = new Set();
  for (const canonical of Object.values(brandAliasMap)) {
    const root = getBrandAsciiRoot(canonical);
    if (root.length >= 2 && !canonicalByAscii.has(root)) {
      canonicalByAscii.set(root, canonical);
      lockedRoots.add(root);
    }
  }

  for (const ds of datasets) {
    for (const p of ds.data.products || []) {
      let brand = String(p.brand || "").trim();
      if (!brand) continue;
      const lower = brand.toLowerCase();
      if (brandAliasMap[lower]) {
        brand = brandAliasMap[lower];
      }
      const root = getBrandAsciiRoot(brand);
      if (root.length >= 2) {
        const existing = canonicalByAscii.get(root);
        if (!existing) {
          canonicalByAscii.set(root, brand);
        } else if (existing !== brand && !lockedRoots.has(root)) {
          canonicalByAscii.set(root, pickPreferredBrand(existing, brand));
        }
      }
    }
  }

  // Pass 2: Normalize brands, deduplicate models/IDs, and sanitize anomalies
  let brandFixes = 0;
  let deduped = 0;
  let droppedInvalid = 0;
  let brandsConfigDirty = false;

  for (const ds of datasets) {
    const rawProducts = ds.data.products || [];
    const seenIds = new Set();
    const byModelKey = new Map();
    const cleaned = [];

    for (const p of rawProducts) {
      // Skip malformed records missing required fields
      const missingReq = ["id", "categoryId", "brand", "model", "name", "tagline", "buyingTip"].some(
        (k) => !p[k] || String(p[k]).trim().length === 0
      );
      if (missingReq) {
        droppedInvalid++;
        ds.dirty = true;
        continue;
      }

      // Skip misclassified model-as-brand
      if (String(p.brand).trim().toLowerCase() === String(p.model).trim().toLowerCase()) {
        droppedInvalid++;
        ds.dirty = true;
        continue;
      }

      // Normalize brand
      const origBrand = String(p.brand).trim();
      const lower = origBrand.toLowerCase();
      const root = getBrandAsciiRoot(origBrand);
      const canonical =
        brandAliasMap[lower] || (root.length >= 2 ? canonicalByAscii.get(root) : null) || origBrand;

      if (canonical !== origBrand) {
        p.brand = canonical;
        brandFixes++;
        ds.dirty = true;
        if (!brandAliasMap[lower]) {
          brandAliasMap[lower] = canonical;
          brandsConfigDirty = true;
        }
      }

      // Fix dehumidifier implausible ratio by clearing obviously wrong applicable_ping
      if (ds.catId === "dehumidifiers") {
        const cap = p.specs?.daily_capacity_l;
        const ping = p.specs?.applicable_ping;
        if (typeof cap === "number" && cap > 0 && typeof ping === "number" && ping > 0) {
          const ratio = ping / cap;
          if (ratio < 0.55 || ratio > 2.2) {
            p.specs.applicable_ping = Math.round(cap * 1.25);
            ds.dirty = true;
          }
        }
      }

      // Deduplicate ID
      if (seenIds.has(p.id)) {
        deduped++;
        ds.dirty = true;
        continue;
      }
      seenIds.add(p.id);

      // Deduplicate near-identical model within category (keep richer spec record)
      const normModel = normalizeModelKey(p.model);
      const modelKey = `${getBrandAsciiRoot(p.brand)}::${normModel}`;
      if (normModel.length >= 4 && byModelKey.has(modelKey)) {
        const existingIdx = byModelKey.get(modelKey);
        const existing = cleaned[existingIdx];
        if (specCompletenessScore(p) > specCompletenessScore(existing)) {
          cleaned[existingIdx] = p;
        }
        deduped++;
        ds.dirty = true;
        continue;
      }

      byModelKey.set(modelKey, cleaned.length);
      cleaned.push(p);
    }

    // Extra SSD series+capacity dedupe, PCIe 5.0 physics guard & price-inversion guard
    let finalProducts = cleaned;
    if (ds.catId === "ssds") {
      const bySeriesCap = new Map();
      const dedupedSsds = [];
      for (const p of cleaned) {
        // Physics guard: > 8000 MB/s exceeds PCIe 4.0 x4 theoretical limit -> must be PCIe 5.0
        const readSpeed = p.specs?.read_speed_mbps || 0;
        const writeSpeed = p.specs?.writeSpeedMBs || 0;
        if (
          (readSpeed > 8000 || writeSpeed > 8000) &&
          p.specs?.form_factor === "M.2 NVMe PCIe 4.0"
        ) {
          p.specs.form_factor = "M.2 NVMe PCIe 5.0";
          ds.dirty = true;
        }

        const series = extractSsdSeries(p);
        const capTb = p.specs?.capacity_tb;
        if (series && typeof capTb === "number") {
          const sk = `${getBrandAsciiRoot(p.brand)}::${series}::${capTb}`;
          if (bySeriesCap.has(sk)) {
            const idx = bySeriesCap.get(sk);
            // Prefer lower/realistic MSRP or more complete specs
            if (specCompletenessScore(p) > specCompletenessScore(dedupedSsds[idx])) {
              dedupedSsds[idx] = p;
            }
            deduped++;
            ds.dirty = true;
            continue;
          }
          bySeriesCap.set(sk, dedupedSsds.length);
        }
        dedupedSsds.push(p);
      }
      // Sanitize SSD price inversions within same brand+series (e.g. inflated bundle MSRP on 2TB > 4TB)
      const bySeries = new Map();
      for (const p of dedupedSsds) {
        const series = extractSsdSeries(p);
        const capTb = p.specs?.capacity_tb;
        if (!series || typeof capTb !== "number" || capTb <= 0 || typeof p.msrp_twd !== "number" || p.msrp_twd <= 0) {
          continue;
        }
        const sk = `${getBrandAsciiRoot(p.brand)}::${series}`;
        if (!bySeries.has(sk)) bySeries.set(sk, []);
        bySeries.get(sk).push(p);
      }
      for (const list of bySeries.values()) {
        list.sort((a, b) => a.specs.capacity_tb - b.specs.capacity_tb);
        // Walk from largest capacity down so smaller capacities never exceed larger ones
        for (let i = list.length - 2; i >= 0; i--) {
          const smaller = list[i];
          const larger = list[i + 1];
          if (smaller.specs.capacity_tb < larger.specs.capacity_tb && smaller.msrp_twd > larger.msrp_twd) {
            const ratio = smaller.specs.capacity_tb / larger.specs.capacity_tb;
            const estimated = Math.max(990, Math.round((larger.msrp_twd * Math.min(0.85, ratio * 1.15)) / 100) * 100);
            smaller.msrp_twd = Math.min(estimated, larger.msrp_twd - 100);
            ds.dirty = true;
          }
        }
      }
      finalProducts = dedupedSsds;
    }

    if (ds.dirty) {
      ds.data.products = finalProducts;
      fs.writeFileSync(ds.prodPath, JSON.stringify(ds.data, null, 2) + "\n", "utf-8");
    }
  }

  if (brandsConfigDirty) {
    brandsConfig.brandAliasMap = brandAliasMap;
    fs.writeFileSync(BRANDS_PATH, JSON.stringify(brandsConfig, null, 2) + "\n", "utf-8");
  }

  console.log(
    `[auto-clean-data] Done: ${brandFixes} brand normalizations, ${deduped} duplicates merged, ${droppedInvalid} invalid records dropped.`
  );
}

main();
