import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const OUT_PATH = path.join(ROOT, "public", "ai-catalog.json");

function main() {
  const catalog = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "categories.json"), "utf-8")
  );

  const items = [];

  for (const cat of catalog.categories || []) {
    const prodPath = path.join(DATA_DIR, "products", `${cat.id}.json`);
    const schemaPath = path.join(DATA_DIR, "schemas", `${cat.id}.json`);
    if (!fs.existsSync(prodPath) || !fs.existsSync(schemaPath)) continue;

    const { products = [] } = JSON.parse(fs.readFileSync(prodPath, "utf-8"));
    const schema = JSON.parse(fs.readFileSync(schemaPath, "utf-8"));
    const fieldMap = new Map((schema.fields || []).map((f) => [f.id, f]));
    const keepSpecIds = Array.from(
      new Set([
        ...(schema.cardSpecIds || []),
        "applicable_ping",
        "noise_db_min",
        "noise_db_max",
        "energy_efficiency_grade",
        "clothes_drying_mode",
        "hepa_purification",
        "tank_capacity_l",
        "kvm_switch",
        "panel_type",
        "refresh_rate_hz",
        "resolution",
        "read_speed_mbps",
        "writeSpeedMBs",
        "tbw",
        "capacity_tb",
        "qi2_magsafe",
        "weight_g",
      ])
    );

    for (const p of products) {
      const keySpecs = {};
      for (const specId of keepSpecIds) {
        if (!fieldMap.has(specId)) continue;
        const val = p.specs?.[specId];
        if (val !== null && val !== undefined && val !== "") {
          keySpecs[specId] = val;
        }
      }

      items.push({
        id: p.id,
        categoryId: cat.id,
        categoryName: cat.shortName || cat.name,
        brand: p.brand,
        model: p.model,
        name: p.name,
        msrp_twd: typeof p.msrp_twd === "number" ? p.msrp_twd : null,
        tagline: p.tagline,
        specs: keySpecs,
      });
    }
  }

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(items), "utf-8");
  const kb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
  console.log(`[ai-catalog] Generated ${items.length} items (${kb} KB) -> public/ai-catalog.json`);
}

main();
