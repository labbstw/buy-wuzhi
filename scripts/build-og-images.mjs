import fs from "node:fs";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const OG_DIR = path.join(ROOT, "public", "og");
const MIN_PRODUCTS_FOR_INDEX = 15;

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const CANDIDATE_FONTS = [
  "C:\\Windows\\Fonts\\msjhbd.ttc",
  "C:\\Windows\\Fonts\\msjh.ttc",
  "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
  "/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc",
  "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
];
const FONT_FILES = CANDIDATE_FONTS.filter((p) => fs.existsSync(p)).slice(0, 1);

function renderPng(svg, outPath) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: 1200 },
    font: {
      loadSystemFonts: FONT_FILES.length === 0,
      fontFiles: FONT_FILES,
      defaultFontFamily: "Microsoft JhengHei",
    },
  });
  const pngData = resvg.render().asPng();
  fs.writeFileSync(outPath, pngData);
}

function buildHomeSvg(catCount, prodCount) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#1e3a8a"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="1050" cy="120" r="240" fill="#2563eb" fill-opacity="0.22"/>
  <circle cx="160" cy="540" r="190" fill="#0ea5e9" fill-opacity="0.16"/>
  <rect x="72" y="68" width="230" height="46" rx="23" fill="#2563eb"/>
  <text x="187" y="99" text-anchor="middle" fill="#ffffff" font-size="22" font-weight="700" font-family="sans-serif">BUYWHO · 3C SPECS</text>
  <text x="72" y="235" fill="#ffffff" font-size="72" font-weight="800" font-family="Microsoft JhengHei, Noto Sans CJK TC, sans-serif">BUY物誌</text>
  <text x="72" y="315" fill="#bfdbfe" font-size="36" font-weight="600" font-family="Microsoft JhengHei, Noto Sans CJK TC, sans-serif">台灣 3C 與家電深度規格選購資料庫</text>
  <rect x="72" y="385" width="320" height="120" rx="20" fill="#ffffff" fill-opacity="0.1" stroke="#60a5fa" stroke-opacity="0.35"/>
  <text x="104" y="438" fill="#93c5fd" font-size="22" font-weight="600" font-family="sans-serif">CATEGORIES</text>
  <text x="104" y="485" fill="#ffffff" font-size="44" font-weight="800" font-family="sans-serif">${catCount}</text>
  <rect x="424" y="385" width="320" height="120" rx="20" fill="#ffffff" fill-opacity="0.1" stroke="#60a5fa" stroke-opacity="0.35"/>
  <text x="456" y="438" fill="#93c5fd" font-size="22" font-weight="600" font-family="sans-serif">MODELS INDEXED</text>
  <text x="456" y="485" fill="#ffffff" font-size="44" font-weight="800" font-family="sans-serif">${prodCount}+</text>
  <text x="72" y="575" fill="#94a3b8" font-size="22" font-family="sans-serif">buywho.pages.dev</text>
</svg>`;
}

function buildCategorySvg(catName, catId, count) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#f8fafc"/>
  <rect width="1200" height="16" fill="#2563eb"/>
  <rect x="72" y="72" width="210" height="44" rx="22" fill="#dbeafe"/>
  <text x="177" y="102" text-anchor="middle" fill="#1d4ed8" font-size="20" font-weight="700" font-family="sans-serif">BUY物誌 · ${esc(catId.toUpperCase())}</text>
  <text x="72" y="235" fill="#0f172a" font-size="68" font-weight="800" font-family="Microsoft JhengHei, Noto Sans CJK TC, sans-serif">${esc(catName)}深度規格庫</text>
  <text x="72" y="315" fill="#475569" font-size="32" font-family="Microsoft JhengHei, Noto Sans CJK TC, sans-serif">已收錄 ${count} 款台灣市售型號 · 支援多條件篩選與並排比較</text>
  <rect x="72" y="390" width="1056" height="150" rx="24" fill="#0f172a"/>
  <text x="116" y="455" fill="#60a5fa" font-size="24" font-weight="700" font-family="sans-serif">SCHEMA-DRIVEN SPEC COMPARISON</text>
  <text x="116" y="505" fill="#ffffff" font-size="30" font-weight="600" font-family="sans-serif">buywho.pages.dev/category/${esc(catId)}/</text>
</svg>`;
}

function buildProductSvg(product, schema) {
  const priceStr =
    typeof product.msrp_twd === "number"
      ? `NT$ ${product.msrp_twd.toLocaleString("en-US")}`
      : "MSRP N/A";
  const fieldMap = new Map(schema.fields.map((f) => [f.id, f]));
  const pills = (schema.cardSpecIds || []).slice(0, 3).map((fid) => {
    const f = fieldMap.get(fid);
    const val = product.specs?.[fid];
    if (!f || val === null || val === undefined) return null;
    const textVal =
      f.type === "boolean"
        ? val
          ? "YES"
          : "NO"
        : `${val}${f.unit ? " " + f.unit : ""}`;
    return { label: f.label, val: textVal };
  }).filter(Boolean);

  const pillBoxes = pills
    .map(
      (p, i) => `
    <rect x="${72 + i * 356}" y="385" width="332" height="122" rx="18" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
    <text x="${98 + i * 356}" y="432" fill="#64748b" font-size="22" font-family="Microsoft JhengHei, sans-serif">${esc(p.label)}</text>
    <text x="${98 + i * 356}" y="482" fill="#0f172a" font-size="34" font-weight="800" font-family="sans-serif">${esc(p.val)}</text>`
    )
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#f8fafc"/>
  <rect width="1200" height="14" fill="#2563eb"/>
  <text x="72" y="96" fill="#2563eb" font-size="26" font-weight="700" font-family="Microsoft JhengHei, sans-serif">${esc(product.brand)} · ${esc(schema.name)}</text>
  <text x="72" y="190" fill="#0f172a" font-size="60" font-weight="800" font-family="sans-serif">${esc(product.model.slice(0, 26))}</text>
  <rect x="72" y="232" width="340" height="68" rx="14" fill="#0f172a"/>
  <text x="102" y="278" fill="#ffffff" font-size="34" font-weight="800" font-family="sans-serif">${esc(priceStr)}</text>
  <text x="440" y="276" fill="#475569" font-size="24" font-family="Microsoft JhengHei, sans-serif">官方參考定價 · 完整規格與避雷整理</text>
  ${pillBoxes}
  <text x="72" y="576" fill="#64748b" font-size="22" font-weight="600" font-family="sans-serif">BUY物誌 · buywho.pages.dev</text>
</svg>`;
}

function buildVsSvg(a, b, catName) {
  const pa = typeof a.msrp_twd === "number" ? `NT$ ${a.msrp_twd.toLocaleString("en-US")}` : "—";
  const pb = typeof b.msrp_twd === "number" ? `NT$ ${b.msrp_twd.toLocaleString("en-US")}` : "—";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#0f172a"/>
  <rect x="52" y="120" width="510" height="390" rx="28" fill="#1e293b" stroke="#3b82f6" stroke-width="3"/>
  <rect x="638" y="120" width="510" height="390" rx="28" fill="#1e293b" stroke="#64748b" stroke-width="2"/>
  <circle cx="600" cy="315" r="46" fill="#2563eb"/>
  <text x="600" y="330" text-anchor="middle" fill="#ffffff" font-size="34" font-weight="800" font-family="sans-serif">VS</text>
  <text x="600" y="76" text-anchor="middle" fill="#93c5fd" font-size="26" font-weight="700" font-family="Microsoft JhengHei, sans-serif">BUY物誌 · ${esc(catName)}雙機規格對決</text>
  <text x="92" y="210" fill="#60a5fa" font-size="26" font-weight="700" font-family="Microsoft JhengHei, sans-serif">${esc(a.brand)}</text>
  <text x="92" y="285" fill="#ffffff" font-size="42" font-weight="800" font-family="sans-serif">${esc(a.model.slice(0, 16))}</text>
  <text x="92" y="370" fill="#34d399" font-size="34" font-weight="800" font-family="sans-serif">${esc(pa)}</text>
  <text x="678" y="210" fill="#cbd5e1" font-size="26" font-weight="700" font-family="Microsoft JhengHei, sans-serif">${esc(b.brand)}</text>
  <text x="678" y="285" fill="#ffffff" font-size="42" font-weight="800" font-family="sans-serif">${esc(b.model.slice(0, 16))}</text>
  <text x="678" y="370" fill="#34d399" font-size="34" font-weight="800" font-family="sans-serif">${esc(pb)}</text>
  <text x="600" y="575" text-anchor="middle" fill="#94a3b8" font-size="22" font-family="sans-serif">buywho.pages.dev</text>
</svg>`;
}

function getTopVsPairs(products, maxPairs = 20) {
  const eligible = products
    .filter((p) => typeof p.msrp_twd === "number" && p.msrp_twd > 0)
    .slice(0, 24);
  const pairs = [];
  const seen = new Set();
  for (let i = 0; i < eligible.length; i++) {
    const a = eligible[i];
    const candidates = eligible
      .slice(i + 1)
      .filter((b) => {
        const ratio =
          Math.abs(a.msrp_twd - b.msrp_twd) / Math.max(a.msrp_twd, b.msrp_twd);
        return ratio <= 0.35;
      })
      .sort((x, y) => {
        const xd = x.brand !== a.brand ? 0 : 1;
        const yd = y.brand !== a.brand ? 0 : 1;
        if (xd !== yd) return xd - yd;
        return Math.abs(x.msrp_twd - a.msrp_twd) - Math.abs(y.msrp_twd - a.msrp_twd);
      });
    for (const b of candidates.slice(0, 2)) {
      const sortedIds = [a.id, b.id].sort();
      const slug = `${sortedIds[0]}-vs-${sortedIds[1]}`;
      if (seen.has(slug)) continue;
      seen.add(slug);
      pairs.push({
        slug,
        a: sortedIds[0] === a.id ? a : b,
        b: sortedIds[0] === a.id ? b : a,
      });
      if (pairs.length >= maxPairs) return pairs;
    }
  }
  return pairs;
}

function main() {
  fs.mkdirSync(OG_DIR, { recursive: true });
  const catalog = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "categories.json"), "utf-8")
  );
  const cats = catalog.categories || [];
  let totalProducts = 0;
  for (const c of cats) {
    const pPath = path.join(DATA_DIR, "products", `${c.id}.json`);
    if (fs.existsSync(pPath)) {
      totalProducts += (JSON.parse(fs.readFileSync(pPath, "utf-8")).products || []).length;
    }
  }

  let generated = 0;
  // 1. Home / default OG
  renderPng(buildHomeSvg(cats.length, totalProducts), path.join(OG_DIR, "home.png"));
  generated++;

  // 2. Indexed categories (>= MIN_PRODUCTS_FOR_INDEX): category, product, and VS OG cards
  for (const cat of cats) {
    const prodPath = path.join(DATA_DIR, "products", `${cat.id}.json`);
    const schemaPath = path.join(DATA_DIR, "schemas", `${cat.id}.json`);
    if (!fs.existsSync(prodPath) || !fs.existsSync(schemaPath)) continue;

    const dataset = JSON.parse(fs.readFileSync(prodPath, "utf-8"));
    const schema = JSON.parse(fs.readFileSync(schemaPath, "utf-8"));
    const active = (dataset.products || []).filter(
      (p) => p.lifecycleStatus !== "archived"
    );

    if (active.length < MIN_PRODUCTS_FOR_INDEX) continue;

    renderPng(
      buildCategorySvg(cat.name, cat.id, active.length),
      path.join(OG_DIR, `cat-${cat.id}.png`)
    );
    generated++;

    for (const p of active) {
      const out = path.join(OG_DIR, `prod-${cat.id}-${p.id}.png`);
      if (!fs.existsSync(out)) {
        renderPng(buildProductSvg(p, schema), out);
        generated++;
      }
    }

    for (const pair of getTopVsPairs(active, 20)) {
      const out = path.join(OG_DIR, `vs-${cat.id}-${pair.slug}.png`);
      if (!fs.existsSync(out)) {
        renderPng(buildVsSvg(pair.a, pair.b, cat.name), out);
        generated++;
      }
    }
  }

  console.log(`[og-images] Ready in public/og/ (${generated} generated/updated PNGs, 1200x630).`);
}

main();
