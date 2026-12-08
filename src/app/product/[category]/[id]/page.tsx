import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Info,
  MinusCircle,
  ThumbsUp,
} from "lucide-react";
import {
  getAllProducts,
  getCategorySchema,
  getProductById,
  getProductsByCategory,
} from "@/lib/data";
import { formatCurrencyTwd, formatSpecValue } from "@/lib/format";
import {
  computeProductInsights,
  getSpecCompleteness,
  getTopVsPairs,
} from "@/lib/seo";
import { MIN_PRODUCTS_FOR_INDEX, SITE_URL } from "@config/site";
import { AffiliateButtons } from "@/components/AffiliateButtons";
import { ProductCompareButton } from "@/components/ProductCompareButton";
import { ProductVisualCard } from "@/components/ProductVisualCard";
import { MobileProductActionBar } from "@/components/MobileProductActionBar";
import { JsonLd } from "@/components/JsonLd";

export function generateStaticParams() {
  return getAllProducts().map((p) => ({
    category: p.categoryId,
    id: p.id,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; id: string }>;
}): Promise<Metadata> {
  const { category, id } = await params;
  try {
    const schema = getCategorySchema(category);
    const allInCat = getProductsByCategory(category);
    const product = getProductById(category, id);
    if (!product) return { title: "找不到商品" };

    const categoryEligible = allInCat.length >= MIN_PRODUCTS_FOR_INDEX;
    const completeness = getSpecCompleteness(product, schema);
    const shouldIndex =
      categoryEligible && completeness >= 0.45 && product.pros.length > 0;
    const ogImg = categoryEligible
      ? `${SITE_URL}/og/prod-${category}-${id}.png`
      : `${SITE_URL}/og/home.png`;
    const title = `${product.brand} ${product.model} 完整規格、優缺點與避雷評價（2026）`;
    const description = `${product.tagline}。參考定價 ${formatCurrencyTwd(
      product.msrp_twd
    )}，${product.buyingTip}`;

    return {
      title,
      description,
      alternates: {
        canonical: `/product/${category}/${id}/`,
      },
      robots: shouldIndex
        ? { index: true, follow: true }
        : { index: false, follow: true },
      openGraph: {
        title,
        description,
        url: `${SITE_URL}/product/${category}/${id}/`,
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
    return { title: "找不到商品" };
  }
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ category: string; id: string }>;
}) {
  const { category, id } = await params;

  let schema;
  let product;
  let allInCat;
  try {
    schema = getCategorySchema(category);
    allInCat = getProductsByCategory(category);
    product = getProductById(category, id);
  } catch {
    notFound();
  }

  if (!product) {
    notFound();
  }

  const peers = allInCat.filter((p) => p.id !== id).slice(0, 3);
  const insights = computeProductInsights(product, allInCat, schema);
  const relatedVs = getTopVsPairs(category, allInCat, 20).filter(
    (pair) => pair.a.id === product.id || pair.b.id === product.id
  );
  const fieldMap = new Map(schema.fields.map((f) => [f.id, f]));

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "首頁", item: `${SITE_URL}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: schema.name,
        item: `${SITE_URL}/category/${schema.categoryId}/`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: `${product.brand} ${product.model}`,
        item: `${SITE_URL}/product/${schema.categoryId}/${product.id}/`,
      },
    ],
  };

  const additionalProperty = schema.fields
    .map((f) => {
      const val = product.specs[f.id];
      if (val === null || val === undefined || val === "") return null;
      return {
        "@type": "PropertyValue",
        name: f.label,
        value: formatSpecValue(val, f),
      };
    })
    .filter(Boolean);

  const productImageUrl = product.image
    ? product.image.startsWith("http")
      ? product.image
      : `${SITE_URL}${product.image.startsWith("/") ? "" : "/"}${product.image}`
    : allInCat.length >= MIN_PRODUCTS_FOR_INDEX
    ? `${SITE_URL}/og/prod-${schema.categoryId}-${product.id}.png`
    : `${SITE_URL}/og/home.png`;

  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.model,
    mpn: product.model,
    brand: {
      "@type": "Brand",
      name: product.brand,
    },
    category: schema.name,
    description: `${product.tagline} ${product.buyingTip}`,
    image: productImageUrl,
    ...(additionalProperty.length > 0 ? { additionalProperty } : {}),
    ...(typeof product.msrp_twd === "number"
      ? {
          offers: {
            "@type": "Offer",
            priceCurrency: "TWD",
            price: product.msrp_twd,
            availability: "https://schema.org/InStock",
            url: `${SITE_URL}/product/${schema.categoryId}/${product.id}/`,
          },
        }
      : {}),
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-24 sm:px-6 md:pb-8 lg:px-8">
      <JsonLd data={breadcrumbLd} />
      <JsonLd data={productLd} />
      {/* 麵包屑 */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <Link href="/" className="hover:text-brand-600">
            首頁
          </Link>
          <span>/</span>
          <Link
            href={`/category/${schema.categoryId}/`}
            className="hover:text-brand-600"
          >
            {schema.name}
          </Link>
          <span>/</span>
          <span className="font-semibold text-slate-800">{product.model}</span>
        </div>

        <Link
          href={`/category/${schema.categoryId}/`}
          className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回 {schema.name} 篩選列表
        </Link>
      </div>

      {/* 頂部總覽卡片 */}
      <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <ProductVisualCard
            product={product}
            schema={schema}
            variant="hero"
          />
        </div>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
                {product.brand}
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                {schema.name}
              </span>
              {product.releaseYear && (
                <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-semibold text-slate-700">
                  {product.releaseYear} 年上市
                </span>
              )}
              {(product.isEvergreen || product.lifecycleStatus === "evergreen") && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                  長銷熱賣保留款
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                <CalendarClock className="h-3.5 w-3.5" />
                資料更新：{product.last_updated}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              {product.brand} {product.model}
            </h1>
            <p className="mt-1 text-sm font-medium text-slate-500">
              {product.name}
            </p>
            <p className="mt-4 text-base font-medium leading-relaxed text-slate-800">
              {product.tagline}
            </p>
          </div>

          {/* 價格與比較按鈕區塊 */}
          <div className="flex shrink-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-5 lg:min-w-[260px]">
            <div>
              <span className="block text-xs font-semibold text-slate-500">
                官方參考定價
              </span>
              <span className="mt-1 block font-mono text-3xl font-extrabold text-slate-900">
                {formatCurrencyTwd(product.msrp_twd)}
              </span>
              {typeof product.streetPriceMin === "number" &&
                typeof product.streetPriceMax === "number" && (
                  <p className="mt-2 inline-flex items-center rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                    近期通路行情區間：{formatCurrencyTwd(product.streetPriceMin)} ~{" "}
                    {formatCurrencyTwd(product.streetPriceMax)}
                  </p>
                )}
              <p className="mt-1.5 flex items-start gap-1 text-[11px] leading-snug text-slate-500">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>
                  價格採集日：{product.priceUpdatedAt || product.last_updated}（實際優惠與庫存以各通路為準）
                </span>
              </p>
            </div>

            <ProductCompareButton product={product} />
          </div>
        </div>

        {/* 核心指標速覽 */}
        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-6 sm:grid-cols-3 lg:grid-cols-5">
          {schema.cardSpecIds.map((specId) => {
            const field = fieldMap.get(specId);
            if (!field) return null;
            return (
              <div
                key={specId}
                className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5"
              >
                <span className="block text-[11px] font-medium text-slate-500">
                  {field.label}
                </span>
                <span className="mt-1 block font-mono text-base font-extrabold text-slate-900">
                  {formatSpecValue(product.specs[specId], field)}
                </span>
              </div>
            );
          })}
        </div>

        {/* 高轉換導購按鈕區 */}
        <div
          id="affiliate-buy-box"
          className="mt-6 scroll-mt-20 border-t border-slate-100 pt-6"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              前往各通路查價與官方資訊
            </h2>
            <span className="text-[11px] text-slate-400">
              點擊開啟新分頁前往通路搜尋最新優惠與庫存
            </span>
          </div>
          <AffiliateButtons product={product} sourcePage="product_detail" />
        </div>
      </section>

      {/* 同品類數據排名洞察（獨家原創 SEO 數據分析） */}
      {insights.length > 0 && (
        <section className="mt-8 rounded-2xl border border-brand-200/80 bg-brand-50/40 p-6">
          <div className="flex items-center gap-2 text-brand-800">
            <BarChart3 className="h-5 w-5" />
            <h2 className="text-base font-extrabold">
              全站收錄規格資料庫定位（基於 {allInCat.length} 款 {schema.name}官方規格彙整）
            </h2>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {insights.map((ins, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-brand-100 bg-white p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-600">
                    {ins.label}
                  </span>
                  <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-bold text-brand-800">
                    {ins.highlight}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                  {ins.summary}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 相關雙機 PK 比較連結 */}
      {relatedVs.length > 0 && (
        <section className="mt-8 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
          <h2 className="text-sm font-extrabold text-slate-900">
            本機熱門雙機 PK 規格比較
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {relatedVs.map((pair) => (
              <Link
                key={pair.slug}
                href={`/vs/${category}/${pair.slug}/`}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-brand-300 hover:text-brand-700"
              >
                {pair.a.brand.split(" ")[0]} {pair.a.model} vs{" "}
                {pair.b.brand.split(" ")[0]} {pair.b.model}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 社群真實評價與避雷筆記 */}
      <section className="mt-8 grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-6">
          <div className="flex items-center gap-2 text-emerald-800">
            <ThumbsUp className="h-5 w-5" />
            <h2 className="text-base font-extrabold">值得買的亮點</h2>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-700">
            {product.pros.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-6">
          <div className="flex items-center gap-2 text-amber-900">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            <h2 className="text-base font-extrabold">常見災情／購買前注意</h2>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-700">
            {product.cons.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 rounded-xl bg-white/80 px-3.5 py-2.5 text-xs text-slate-600">
            <strong className="text-slate-900">編輯總結建議：</strong>
            {product.buyingTip}
          </div>
        </div>
      </section>

      {/* 完整分組規格表 */}
      <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-extrabold text-slate-900">完整深度規格表</h2>
        <p className="mt-1 text-xs text-slate-500">
          所有欄位均依據「{schema.name}」標準 Schema 結構化整理，未標示代表原廠未公開該項數據。
        </p>

        <div className="mt-6 space-y-8">
          {schema.groups.map((group) => {
            const fields = schema.fields.filter((f) => f.group === group.id);
            if (fields.length === 0) return null;

            return (
              <div key={group.id}>
                <h3 className="mb-3 border-l-4 border-brand-600 pl-3 text-sm font-extrabold text-slate-900">
                  {group.label}
                </h3>
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <dl className="divide-y divide-slate-100">
                    {fields.map((field) => {
                      const val = product.specs[field.id];
                      return (
                        <div
                          key={field.id}
                          className="grid gap-2 bg-white px-4 py-3.5 sm:grid-cols-[240px_1fr] sm:items-center"
                        >
                          <dt>
                            <span className="block text-xs font-bold text-slate-700">
                              {field.label}
                            </span>
                            {field.description && (
                              <span className="block text-[11px] text-slate-400">
                                {field.description}
                              </span>
                            )}
                          </dt>
                          <dd className="text-sm font-semibold text-slate-900">
                            {field.type === "boolean" ? (
                              val === true ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                                  <CheckCircle2 className="h-4 w-4" />
                                  支援
                                </span>
                              ) : val === false ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
                                  <MinusCircle className="h-4 w-4" />
                                  未支援
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400">未標示</span>
                              )
                            ) : Array.isArray(val) ? (
                              val.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {val.map((tag) => (
                                    <span
                                      key={tag}
                                      className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-xs text-slate-400">無</span>
                              )
                            ) : (
                              <span
                                className={
                                  field.type === "number" ? "font-mono" : ""
                                }
                              >
                                {formatSpecValue(val, field)}
                              </span>
                            )}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </div>
              </div>
            );
          })}
        </div>

        {product.sources && product.sources.length > 0 && (
          <div className="mt-8 border-t border-slate-100 pt-4 text-xs text-slate-400">
            參考資料來源：{product.sources.join("、")}
          </div>
        )}
      </section>

      {/* 同品類快速比較推薦 */}
      {peers.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-extrabold text-slate-900">
            與同品類其他型號並排比較
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {peers.map((peer) => (
              <div
                key={peer.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div>
                  <span className="text-[11px] font-semibold text-brand-700">
                    {peer.brand}
                  </span>
                  <Link
                    href={`/product/${peer.categoryId}/${peer.id}/`}
                    className="mt-0.5 block text-base font-bold text-slate-900 hover:text-brand-600"
                  >
                    {peer.model}
                  </Link>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                    {peer.tagline}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="font-mono text-xs font-bold text-slate-800">
                    {formatCurrencyTwd(peer.msrp_twd)}
                  </span>
                  <Link
                    href={`/compare/?category=${encodeURIComponent(
                      product.categoryId
                    )}&ids=${encodeURIComponent(`${product.id},${peer.id}`)}`}
                    className="text-xs font-semibold text-brand-600 hover:underline"
                  >
                    與本機並排比對 →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      <MobileProductActionBar product={product} />
    </div>
  );
}
