import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  MinusCircle,
  Scale,
  Trophy,
} from "lucide-react";
import {
  getAllCategoryIds,
  getCategorySchema,
  getProductsByCategory,
} from "@/lib/data";
import {
  findBestProductIds,
  formatCurrencyTwd,
  formatSpecValue,
} from "@/lib/format";
import { getTopVsPairs } from "@/lib/seo";
import {
  MAX_INDEXED_VS_PAIRS,
  MIN_PRODUCTS_FOR_INDEX,
  SITE_NAME,
  SITE_URL,
} from "@config/site";
import { AffiliateButtons } from "@/components/AffiliateButtons";
import { ProductImage } from "@/components/ProductImage";
import { JsonLd } from "@/components/JsonLd";

export function generateStaticParams() {
  const params: Array<{ category: string; pair: string }> = [];
  for (const catId of getAllCategoryIds()) {
    const products = getProductsByCategory(catId);
    const pairs = getTopVsPairs(catId, products, 20);
    for (const p of pairs) {
      params.push({ category: catId, pair: p.slug });
    }
  }
  return params;
}

function resolvePair(category: string, pairSlug: string) {
  const products = getProductsByCategory(category);
  const pairs = getTopVsPairs(category, products, 20);
  return pairs.find((p) => p.slug === pairSlug);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; pair: string }>;
}): Promise<Metadata> {
  const { category, pair } = await params;
  try {
    const schema = getCategorySchema(category);
    const allInCat = getProductsByCategory(category);
    const found = resolvePair(category, pair);
    if (!found) return { title: "找不到比較組合" };
    const { a, b } = found;
    const topIndexedSlugs = new Set(
      getTopVsPairs(category, allInCat, MAX_INDEXED_VS_PAIRS).map((p) => p.slug)
    );
    const isIndexed =
      allInCat.length >= MIN_PRODUCTS_FOR_INDEX && topIndexedSlugs.has(pair);
    const ogImg =
      allInCat.length >= MIN_PRODUCTS_FOR_INDEX
        ? `${SITE_URL}/og/vs-${category}-${pair}.png`
        : `${SITE_URL}/og/home.png`;
    const title = `${a.brand.split(" ")[0]} ${a.model} vs ${b.brand.split(" ")[0]} ${b.model} 規格差異比較｜哪台值得買？（2026）`;
    const description = `深入比較 ${a.brand} ${a.model}（${formatCurrencyTwd(
      a.msrp_twd
    )}）與 ${b.brand} ${b.model}（${formatCurrencyTwd(
      b.msrp_twd
    )}）全套 ${schema.name}規格差異、優缺點與選購結論。`;

    return {
      title,
      description,
      alternates: {
        canonical: `/vs/${category}/${pair}/`,
      },
      robots: isIndexed
        ? { index: true, follow: true }
        : { index: false, follow: true },
      openGraph: {
        title,
        description,
        url: `${SITE_URL}/vs/${category}/${pair}/`,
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
    return { title: "找不到比較組合" };
  }
}

export default async function VsComparePage({
  params,
}: {
  params: Promise<{ category: string; pair: string }>;
}) {
  const { category, pair } = await params;
  let schema;
  let found;
  try {
    schema = getCategorySchema(category);
    found = resolvePair(category, pair);
  } catch {
    notFound();
  }
  if (!found) notFound();

  const { a, b } = found;
  const compared = [a, b];
  const bestPriceIds = findBestProductIds(compared, (p) => p.msrp_twd, "lower");

  // 自動統計雙方在哪些數值欄位勝出，產生獨家結論句
  const aWins: string[] = [];
  const bWins: string[] = [];
  if (bestPriceIds.has(a.id)) aWins.push(`定價更親民（${formatCurrencyTwd(a.msrp_twd)}）`);
  if (bestPriceIds.has(b.id)) bWins.push(`定價更親民（${formatCurrencyTwd(b.msrp_twd)}）`);

  for (const field of schema.fields) {
    if (field.type !== "number" || !field.betterDirection) continue;
    const winners = findBestProductIds(
      compared,
      (p) => {
        const v = p.specs[field.id];
        return typeof v === "number" ? v : null;
      },
      field.betterDirection
    );
    if (winners.has(a.id) && !winners.has(b.id)) {
      aWins.push(`${field.label}更優（${formatSpecValue(a.specs[field.id], field)}）`);
    } else if (winners.has(b.id) && !winners.has(a.id)) {
      bWins.push(`${field.label}更優（${formatSpecValue(b.specs[field.id], field)}）`);
    }
  }

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "首頁", item: `${SITE_URL}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: schema.name,
        item: `${SITE_URL}/category/${category}/`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: `${a.model} vs ${b.model}`,
        item: `${SITE_URL}/vs/${category}/${pair}/`,
      },
    ],
  };

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: `${a.brand} ${a.model} vs ${b.brand} ${b.model} 規格差異與選購結論`,
    description: `深入比較 ${a.brand} ${a.model} 與 ${b.brand} ${b.model} 全套 ${schema.name} 規格差異。`,
    inLanguage: "zh-Hant-TW",
    dateModified: a.last_updated,
    author: { "@type": "Organization", name: SITE_NAME },
    publisher: { "@type": "Organization", name: SITE_NAME },
    mainEntityOfPage: `${SITE_URL}/vs/${category}/${pair}/`,
  };

  const vsFaqs = [
    {
      q: `${a.model} 和 ${b.model} 官方參考定價差多少？`,
      a: `${a.brand} ${a.model} 官方參考定價為 ${formatCurrencyTwd(
        a.msrp_twd
      )}，${b.brand} ${b.model} 官方參考定價為 ${formatCurrencyTwd(
        b.msrp_twd
      )}，實際優惠與贈品請以各電商通路當期活動為準。`,
    },
    {
      q: `${a.model} 相較於 ${b.model} 有哪些核心優勢？`,
      a:
        aWins.length > 0
          ? `${a.model} 在數據對比中勝出的項目包含：${aWins.slice(0, 3).join("、")}。`
          : `${a.model} 主打定位為：${a.tagline}。`,
    },
    {
      q: `什麼情況下更推薦購買 ${b.model}？`,
      a:
        bWins.length > 0
          ? `若您重視 ${bWins.slice(0, 3).join("、")}，選擇 ${b.model} 會更符合需求。`
          : `${b.model} 主打定位為：${b.tagline}。`,
    },
  ];

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: vsFaqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <JsonLd data={breadcrumbLd} />
      <JsonLd data={articleLd} />
      <JsonLd data={faqLd} />

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link href="/" className="hover:text-brand-600">
          首頁
        </Link>
        <span>/</span>
        <Link href={`/category/${category}/`} className="hover:text-brand-600">
          {schema.name}
        </Link>
        <span>/</span>
        <span className="font-semibold text-slate-800">
          {a.model} vs {b.model}
        </span>
      </div>

      <header className="mt-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
          <Scale className="h-3.5 w-3.5" />
          <span>{schema.name}雙機深度對決</span>
        </div>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          {a.brand.split(" ")[0]} {a.model} vs {b.brand.split(" ")[0]} {b.model}
          ：規格差異與選購結論
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          一次比對兩款熱門 {schema.name} 的全部 {schema.fields.length} 項關鍵規格、定價差異與真實優缺點，幫你快速決定哪台更適合自己。
        </p>

        {/* 自動生成的「誰該買哪台」結論卡 */}
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-brand-200/80 bg-brand-50/40 p-5">
            <div className="mb-3.5">
              <ProductImage
                product={a}
                schema={schema}
                variant="card"
                fallbackMode="visual-card"
              />
            </div>
            <h2 className="text-sm font-extrabold text-brand-900">
              什麼時候選 {a.brand.split(" ")[0]} {a.model}？
            </h2>
            <p className="mt-1.5 text-xs text-slate-600">{a.tagline}</p>
            {aWins.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-xs text-slate-800">
                {aWins.slice(0, 4).map((w, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <Trophy className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link
              href={`/product/${category}/${a.id}/`}
              className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline"
            >
              看 {a.model} 完整評析
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="mb-3.5">
              <ProductImage
                product={b}
                schema={schema}
                variant="card"
                fallbackMode="visual-card"
              />
            </div>
            <h2 className="text-sm font-extrabold text-slate-900">
              什麼時候選 {b.brand.split(" ")[0]} {b.model}？
            </h2>
            <p className="mt-1.5 text-xs text-slate-600">{b.tagline}</p>
            {bWins.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-xs text-slate-800">
                {bWins.slice(0, 4).map((w, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <Trophy className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link
              href={`/product/${category}/${b.id}/`}
              className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline"
            >
              看 {b.model} 完整評析
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* 完整並排規格對照表 */}
      <section className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[600px] border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              <th className="sticky left-0 z-10 w-36 bg-slate-50 p-4 text-xs font-bold text-slate-500 shadow-[1px_0_0_0_#e2e8f0] sm:w-48">
                規格項目
              </th>
              {compared.map((p) => (
                <th key={p.id} className="p-4">
                  <span className="text-[11px] font-semibold text-brand-700">
                    {p.brand}
                  </span>
                  <Link
                    href={`/product/${category}/${p.id}/`}
                    className="block text-base font-extrabold text-slate-900 hover:text-brand-600"
                  >
                    {p.model}
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            <tr className="bg-brand-50/30">
              <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3.5 font-bold text-slate-800 shadow-[1px_0_0_0_#e2e8f0]">
                官方參考定價
              </th>
              {compared.map((p) => {
                const isBest = bestPriceIds.has(p.id);
                return (
                  <td key={p.id} className="px-4 py-3.5">
                    <span
                      className={`font-mono text-base font-extrabold ${
                        isBest ? "text-emerald-700" : "text-slate-900"
                      }`}
                    >
                      {formatCurrencyTwd(p.msrp_twd)}
                    </span>
                    {isBest && (
                      <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                        定價較低
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>

            {schema.fields.map((field) => {
              const bestIds =
                field.type === "number" && field.betterDirection
                  ? findBestProductIds(
                      compared,
                      (p) => {
                        const v = p.specs[field.id];
                        return typeof v === "number" ? v : null;
                      },
                      field.betterDirection
                    )
                  : new Set<string>();

              return (
                <tr key={field.id} className="hover:bg-slate-50/70">
                  <th className="sticky left-0 z-10 bg-white px-4 py-3 font-semibold text-slate-700 shadow-[1px_0_0_0_#e2e8f0]">
                    {field.label}
                  </th>
                  {compared.map((p) => {
                    const val = p.specs[field.id];
                    const isBest = bestIds.has(p.id);
                    return (
                      <td
                        key={p.id}
                        className={`px-4 py-3 ${isBest ? "bg-emerald-50/50" : ""}`}
                      >
                        {field.type === "boolean" ? (
                          val === true ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <CheckCircle2 className="h-4 w-4" />
                              支援
                            </span>
                          ) : val === false ? (
                            <span className="inline-flex items-center gap-1 text-slate-600">
                              <MinusCircle className="h-4 w-4" />
                              未支援
                            </span>
                          ) : (
                            <span className="text-slate-600">未標示</span>
                          )
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`${
                                field.type === "number" ? "font-mono" : ""
                              } ${
                                isBest
                                  ? "font-bold text-emerald-800"
                                  : "font-medium text-slate-800"
                              }`}
                            >
                              {formatSpecValue(val, field)}
                            </span>
                            {isBest && (
                              <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[11px] font-bold text-emerald-800">
                                勝出
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* 雙機通路比價區 */}
      <section className="mt-8 grid gap-6 md:grid-cols-2">
        {compared.map((p) => (
          <div
            key={p.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h2 className="text-base font-extrabold text-slate-900">
              {p.brand} {p.model} 前往各通路查價
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              官方參考定價：{formatCurrencyTwd(p.msrp_twd)}
            </p>
            <div className="mt-4">
              <AffiliateButtons product={p} sourcePage="vs_compare" />
            </div>
          </div>
        ))}
      </section>

      <div className="mt-8 text-center">
        <Link
          href={`/compare/?category=${encodeURIComponent(category)}&ids=${encodeURIComponent(
            `${a.id},${b.id}`
          )}`}
          className="inline-flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-5 py-2.5 text-xs font-bold text-brand-700 hover:bg-brand-100"
        >
          <Scale className="h-4 w-4" />
          在互動比較器中再加入第 3、4 款型號一起比對
        </Link>
      </div>
    </div>
  );
}
