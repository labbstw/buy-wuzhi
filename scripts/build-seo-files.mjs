import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const PUBLIC_DIR = path.join(ROOT, "public");
const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://buywho.pages.dev"
).replace(/\/+$/, "");

// Must match MIN_PRODUCTS_FOR_INDEX and MAX_INDEXED_VS_PAIRS in config/site.ts
const MIN_PRODUCTS_FOR_INDEX = 15;
const MAX_INDEXED_VS_PAIRS = 6;

const GIFT_ROUTES = [
  "/gift/christmas-gifts-2026/",
  "/gift/year-end-party-prizes/",
  "/gift/chinese-new-year-gifts/",
  "/gift/housewarming-appliances/",
  "/gift/renter-essentials/",
  "/gift/wfh-desk-upgrade/",
];

const GUIDE_ROUTES = [
  "/guide/dehumidifiers/quiet-grade-1/",
  "/guide/dehumidifiers/clothes-drying/",
  "/guide/dehumidifiers/large-space-16l/",
  "/guide/dehumidifiers/budget-under-10k/",
  "/guide/monitors/macbook-usbc-65w/",
  "/guide/monitors/oled-240hz-gaming/",
  "/guide/monitors/ps5-hdmi21-4k/",
  "/guide/monitors/kvm-work-gaming/",
  "/guide/power-banks/flight-safe/",
  "/guide/dishwashers/countertop-renter/",
  "/guide/ssds/ps5-pcie4/",
  "/guide/air-conditioners/grade-1-inverter/",
];

const TRUST_ROUTES = [
  "/about/",
  "/methodology/",
  "/privacy/",
  "/contact/",
];

function getTopVsSlugs(products, maxPairs = 20) {
  const eligible = products
    .filter((p) => typeof p.msrp_twd === "number" && p.msrp_twd > 0)
    .slice(0, 24);
  const slugs = [];
  const seen = new Set();

  for (let i = 0; i < eligible.length; i++) {
    const a = eligible[i];
    const candidates = eligible
      .slice(i + 1)
      .filter((b) => {
        if (!a.msrp_twd || !b.msrp_twd) return false;
        const ratio =
          Math.abs(a.msrp_twd - b.msrp_twd) / Math.max(a.msrp_twd, b.msrp_twd);
        return ratio <= 0.35;
      })
      .sort((x, y) => {
        const xd = x.brand !== a.brand ? 0 : 1;
        const yd = y.brand !== a.brand ? 0 : 1;
        if (xd !== yd) return xd - yd;
        return (
          Math.abs((x.msrp_twd ?? 0) - (a.msrp_twd ?? 0)) -
          Math.abs((y.msrp_twd ?? 0) - (a.msrp_twd ?? 0))
        );
      });

    for (const b of candidates.slice(0, 2)) {
      const sortedIds = [a.id, b.id].sort();
      const slug = `${sortedIds[0]}-vs-${sortedIds[1]}`;
      if (seen.has(slug)) continue;
      seen.add(slug);
      slugs.push(slug);
      if (slugs.length >= maxPairs) return slugs;
    }
  }
  return slugs;
}

function escapeXml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function main() {
  const today = new Date().toISOString().slice(0, 10);
  const categoriesJson = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "categories.json"), "utf-8")
  );

  const urls = [
    { loc: `${SITE_URL}/`, lastmod: today, changefreq: "daily", priority: "1.0" },
  ];

  for (const t of TRUST_ROUTES) {
    urls.push({
      loc: `${SITE_URL}${t}`,
      lastmod: today,
      changefreq: "monthly",
      priority: "0.5",
    });
  }

  for (const g of GIFT_ROUTES) {
    urls.push({
      loc: `${SITE_URL}${g}`,
      lastmod: today,
      changefreq: "weekly",
      priority: "0.9",
    });
  }

  for (const g of GUIDE_ROUTES) {
    urls.push({
      loc: `${SITE_URL}${g}`,
      lastmod: today,
      changefreq: "weekly",
      priority: "0.9",
    });
  }

  let indexedCatCount = 0;
  let indexedProductCount = 0;
  let indexedVsCount = 0;

  for (const cat of categoriesJson.categories || []) {
    const catId = cat.id;
    const prodPath = path.join(DATA_DIR, "products", `${catId}.json`);
    const schemaPath = path.join(DATA_DIR, "schemas", `${catId}.json`);
    if (!fs.existsSync(prodPath) || !fs.existsSync(schemaPath)) continue;

    const dataset = JSON.parse(fs.readFileSync(prodPath, "utf-8"));
    const schema = JSON.parse(fs.readFileSync(schemaPath, "utf-8"));
    const activeProducts = (dataset.products || []).filter(
      (p) => p.lifecycleStatus !== "archived"
    );

    // P1-1 Thin-content protection: skip categories below MIN_PRODUCTS_FOR_INDEX
    if (activeProducts.length < MIN_PRODUCTS_FOR_INDEX) {
      continue;
    }

    indexedCatCount++;
    const catLastMod = (dataset.lastUpdated || today).slice(0, 10);

    urls.push({
      loc: `${SITE_URL}/category/${catId}/`,
      lastmod: catLastMod,
      changefreq: "daily",
      priority: "0.9",
    });

    for (const vsSlug of getTopVsSlugs(activeProducts, MAX_INDEXED_VS_PAIRS)) {
      indexedVsCount++;
      urls.push({
        loc: `${SITE_URL}/vs/${catId}/${vsSlug}/`,
        lastmod: catLastMod,
        changefreq: "weekly",
        priority: "0.8",
      });
    }

    const fieldCount = (schema.fields || []).length || 1;
    for (const p of activeProducts) {
      let filled = 0;
      for (const f of schema.fields || []) {
        const v = p.specs?.[f.id];
        if (v !== null && v !== undefined && v !== "") filled++;
      }
      const completeness = filled / fieldCount;
      const shouldIndex = completeness >= 0.45 && (p.pros || []).length > 0;
      if (!shouldIndex) continue;

      indexedProductCount++;
      urls.push({
        loc: `${SITE_URL}/product/${catId}/${p.id}/`,
        lastmod: (p.last_updated || catLastMod).slice(0, 10),
        changefreq: "weekly",
        priority: "0.8",
      });
    }
  }

  const xmlLines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    ),
    "</urlset>",
    "",
  ];

  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  fs.writeFileSync(path.join(PUBLIC_DIR, "sitemap.xml"), xmlLines.join("\n"), "utf-8");

  const robotsTxt = [
    "User-agent: *",
    "Allow: /",
    "",
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    "",
  ].join("\n");
  fs.writeFileSync(path.join(PUBLIC_DIR, "robots.txt"), robotsTxt, "utf-8");

  console.log(
    `[seo-files] Generated public/sitemap.xml (${urls.length} URLs: ${indexedCatCount} categories >= ${MIN_PRODUCTS_FOR_INDEX} items, ${indexedProductCount} products, ${indexedVsCount} vs pages, ${GIFT_ROUTES.length} gift guides, ${GUIDE_ROUTES.length} guides, ${TRUST_ROUTES.length} trust pages) and public/robots.txt`
  );
}

main();
