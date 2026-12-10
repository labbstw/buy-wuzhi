import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, Scale } from "lucide-react";
import {
  getAllCategoryIds,
  getCategorySchema,
  getProductsByCategory,
} from "@/lib/data";
import {
  computePriceTiers,
  getNumericBounds,
} from "@/lib/format";
import { getGuidesByCategory, getTopVsPairs } from "@/lib/seo";
import { MIN_PRODUCTS_FOR_INDEX, SITE_URL } from "@config/site";
import { CategoryExplorer } from "@/components/CategoryExplorer";
import { JsonLd } from "@/components/JsonLd";

export function generateStaticParams() {
  return getAllCategoryIds().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const schema = getCategorySchema(slug);
    const products = getProductsByCategory(slug);
    const isIndexed = products.length >= MIN_PRODUCTS_FOR_INDEX;
    const ogImg = isIndexed
      ? `${SITE_URL}/og/cat-${slug}.png`
      : `${SITE_URL}/og/home.png`;
    const title = `2026 ${schema.name}規格篩選與比較推薦（收錄 ${products.length} 款）`;
    const description = `${schema.description} 支援多條件規格篩選與並排對比，快速找出最適合的台灣市售 ${schema.name}。`;

    return {
      title,
      description,
      alternates: {
        canonical: `/category/${slug}/`,
      },
      robots: isIndexed
        ? { index: true, follow: true }
        : { index: false, follow: true },
      openGraph: {
        title,
        description,
        url: `${SITE_URL}/category/${slug}/`,
        images: [{ url: ogImg, width: 1200, height: 630, alt: title }],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [ogImg],
      },
    };
  } catch {
    return { title: "品類不存在" };
  }
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let schema;
  let products;
  try {
    schema = getCategorySchema(slug);
    products = getProductsByCategory(slug);
  } catch {
    notFound();
  }

  const guides = getGuidesByCategory(slug);
  const vsPairs = getTopVsPairs(slug, products, 8);

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "首頁", item: `${SITE_URL}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: schema.name,
        item: `${SITE_URL}/category/${slug}/`,
      },
    ],
  };

  const itemListLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${schema.name}深度規格資料庫`,
    numberOfItems: products.length,
    itemListElement: products.slice(0, 20).map((p, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: `${p.brand} ${p.model}`,
      url: `${SITE_URL}/product/${slug}/${p.id}/`,
    })),
  };

  const collectionLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${schema.name}深度規格資料庫`,
    description: schema.description,
    url: `${SITE_URL}/category/${slug}/`,
    inLanguage: "zh-Hant-TW",
    numberOfItems: products.length,
  };

  const neededSpecIds = new Set<string>([
    ...schema.cardSpecIds,
    ...schema.fields.filter((f) => f.filterable).map((f) => f.id),
    ...schema.sortOptions
      .filter((s) => s.field.startsWith("specs."))
      .map((s) => s.field.slice(6)),
  ]);

  // 精簡並僅傳入首屏前 16 款至 Client Component（其餘機型於互動篩選或載入更多時由 /data/categories/[slug].json 非同步載入），將 HTML 壓低至 < 200 KB
  const initialProducts = products.slice(0, 16).map((p) => {
    const slimSpecs: typeof p.specs = {};
    for (const key of neededSpecIds) {
      if (p.specs[key] !== undefined && p.specs[key] !== null) {
        slimSpecs[key] = p.specs[key];
      }
    }
    return {
      id: p.id,
      categoryId: p.categoryId,
      brand: p.brand,
      model: p.model,
      name: p.name,
      tagline: p.tagline,
      buyingTip: p.buyingTip,
      msrp_twd: p.msrp_twd,
      priceUpdatedAt: "",
      releaseYear: p.releaseYear,
      isEvergreen: p.isEvergreen,
      lifecycleStatus: p.lifecycleStatus,
      last_updated: "",
      image: p.image,
      imageAlt: p.imageAlt,
      specs: slimSpecs,
      pros: [],
      cons: [],
      links: {},
    };
  });

  const allBrands = Array.from(new Set(products.map((p) => p.brand))).sort();
  const prices = products
    .map((p) => p.msrp_twd)
    .filter((v): v is number => typeof v === "number");
  const initialPriceBounds =
    prices.length > 0
      ? { min: Math.min(...prices), max: Math.max(...prices) }
      : { min: 0, max: 50000 };
  const initialFieldBounds: Record<string, { min: number; max: number }> = {};
  for (const field of schema.fields) {
    if (field.filterable && field.filterType === "range") {
      initialFieldBounds[field.id] = getNumericBounds(products, field.id);
    }
  }
  const initialPriceTiers = computePriceTiers(products);

  return (
    <>
      <JsonLd data={breadcrumbLd} />
      <JsonLd data={collectionLd} />
      <JsonLd data={itemListLd} />
      <CategoryExplorer
        schema={schema}
        products={initialProducts}
        totalProductCount={products.length}
        initialBrands={allBrands}
        initialPriceBounds={initialPriceBounds}
        initialFieldBounds={initialFieldBounds}
        initialPriceTiers={initialPriceTiers}
      />

      {/* SEO 內部連結區：選購情境指南 + 熱門 A vs B 靜態對比 */}
      <section className="mx-auto mt-12 max-w-7xl space-y-10 border-t border-slate-200 px-4 pt-10 sm:px-6 lg:px-8">
        {guides.length > 0 && (
          <div>
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <BookOpen className="h-5 w-5 text-brand-600" />
              {schema.name}情境選購指南
            </h2>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {guides.map((g) => (
                <Link
                  key={g.slug}
                  href={`/guide/${slug}/${g.slug}/`}
                  className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-300 hover:shadow-md"
                >
                  <span className="inline-block rounded bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">
                    {g.badge}
                  </span>
                  <h3 className="mt-2.5 text-sm font-bold text-slate-900 group-hover:text-brand-700">
                    {g.h1}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-500">
                    {g.description}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-600">
                    閱讀完整榜單
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {vsPairs.length > 0 && (
          <div>
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Scale className="h-5 w-5 text-brand-600" />
              熱門 {schema.name}雙機規格 PK 對比
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {vsPairs.map((pair) => (
                <Link
                  key={pair.slug}
                  href={`/vs/${slug}/${pair.slug}/`}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs font-semibold text-slate-800 transition hover:border-brand-300 hover:bg-white hover:text-brand-700"
                >
                  {pair.a.brand.split(" ")[0]} {pair.a.model}
                  <span className="mx-1.5 font-extrabold text-brand-600">vs</span>
                  {pair.b.brand.split(" ")[0]} {pair.b.model}
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>
    </>
  );
}

