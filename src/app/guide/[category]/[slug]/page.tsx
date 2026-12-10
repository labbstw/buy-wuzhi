import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Scale,
  SlidersHorizontal,
} from "lucide-react";
import { getCategorySchema, getProductsByCategory } from "@/lib/data";
import { formatCurrencyTwd, formatSpecValue } from "@/lib/format";
import { getGuideBySlug, SEO_GUIDES } from "@/lib/seo";
import { SITE_NAME, SITE_URL } from "@config/site";
import { JsonLd } from "@/components/JsonLd";
import { ProductImage } from "@/components/ProductImage";

export function generateStaticParams() {
  return SEO_GUIDES.map((g) => ({
    category: g.categoryId,
    slug: g.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}): Promise<Metadata> {
  const { category, slug } = await params;
  const guide = getGuideBySlug(category, slug);
  if (!guide) return { title: "找不到指南" };
  return {
    title: guide.title,
    description: guide.description,
    alternates: {
      canonical: `/guide/${category}/${slug}/`,
    },
  };
}

export default async function GuidePage({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const { category, slug } = await params;
  const guide = getGuideBySlug(category, slug);
  if (!guide) notFound();

  const schema = getCategorySchema(category);
  const allProducts = getProductsByCategory(category);
  const matched = allProducts
    .filter(guide.matches)
    .sort((a, b) => (a.msrp_twd ?? 999999) - (b.msrp_twd ?? 999999));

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
        item: `${SITE_URL}/category/${category}/`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: guide.h1,
        item: `${SITE_URL}/guide/${category}/${slug}/`,
      },
    ],
  };

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: guide.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.a,
      },
    })),
  };

  const itemListLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: guide.h1,
    numberOfItems: matched.length,
    itemListElement: matched.slice(0, 20).map((p, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: `${p.brand} ${p.model}`,
      url: `${SITE_URL}/product/${category}/${p.id}/`,
    })),
  };

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.h1,
    description: guide.description,
    inLanguage: "zh-Hant-TW",
    author: { "@type": "Organization", name: SITE_NAME },
    publisher: { "@type": "Organization", name: SITE_NAME },
    mainEntityOfPage: `${SITE_URL}/guide/${category}/${slug}/`,
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <JsonLd data={breadcrumbLd} />
      <JsonLd data={articleLd} />
      <JsonLd data={faqLd} />
      <JsonLd data={itemListLd} />

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link href="/" className="hover:text-brand-600">
          首頁
        </Link>
        <span>/</span>
        <Link href={`/category/${category}/`} className="hover:text-brand-600">
          {schema.name}
        </Link>
        <span>/</span>
        <span className="font-semibold text-slate-800">{guide.badge}</span>
      </div>

      <header className="mt-4 rounded-3xl border border-slate-200 bg-gradient-to-br from-brand-50/60 via-white to-white p-6 sm:p-8">
        <span className="inline-block rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-800">
          {guide.badge} · 共篩選出 {matched.length} 款符合條件
        </span>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          {guide.h1}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-700 sm:text-base">
          {guide.intro}
        </p>

        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-extrabold text-slate-900">
            選購前 3 大檢查重點
          </h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-700 sm:text-sm">
            {guide.buyingChecklist.map((tip, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href={`/category/${category}/?${guide.filterQuery}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-700"
          >
            <SlidersHorizontal className="h-4 w-4" />
            在互動篩選器中進一步微調條件
          </Link>
          {matched.length >= 2 && (
            <Link
              href={`/compare/?category=${encodeURIComponent(
                category
              )}&ids=${encodeURIComponent(
                matched
                  .slice(0, 3)
                  .map((p) => p.id)
                  .join(",")
              )}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-white px-4 py-2.5 text-xs font-bold text-brand-700 shadow-sm hover:bg-brand-50"
            >
              <Scale className="h-4 w-4" />
              一鍵並排比較前 {Math.min(matched.length, 3)} 名
            </Link>
          )}
        </div>
      </header>

      {/* 符合條件商品列表 */}
      <section className="mt-10">
        <h2 className="text-xl font-extrabold text-slate-900">
          符合條件的市售型號總覽（依官方參考定價排序）
        </h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {matched.map((p) => (
            <article
              key={p.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-300 hover:shadow-md"
            >
              <div>
                <ProductImage
                  product={p}
                  schema={schema}
                  variant="card"
                  fallbackMode="none"
                />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-brand-700">
                        {p.brand}
                      </span>
                      {p.releaseYear && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                          {p.releaseYear} 年
                        </span>
                      )}
                    </div>
                    <h3 className="mt-0.5 text-lg font-extrabold text-slate-900">
                      <Link
                        href={`/product/${category}/${p.id}/`}
                        className="hover:text-brand-600"
                      >
                        {p.model}
                      </Link>
                    </h3>
                  </div>
                  <div className="text-right">
                    <span className="block text-[11px] text-slate-600">
                      官方參考定價
                    </span>
                    <span className="font-mono text-base font-extrabold text-slate-900">
                      {formatCurrencyTwd(p.msrp_twd)}
                    </span>
                  </div>
                </div>

                <p className="mt-1.5 text-xs text-slate-600">{p.tagline}</p>

                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {schema.cardSpecIds.map((specId) => {
                    const f = fieldMap.get(specId);
                    if (!f) return null;
                    return (
                      <div
                        key={specId}
                        className="rounded-lg bg-slate-50 px-2.5 py-2"
                      >
                        <span className="block text-[11px] text-slate-600">
                          {f.label}
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-800">
                          {formatSpecValue(p.specs[specId], f)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <p className="mt-3 rounded-xl bg-brand-50/50 px-3 py-2 text-xs text-slate-700">
                  <strong className="text-brand-700">選購重點：</strong>
                  {p.buyingTip}
                </p>
              </div>

              <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
                <Link
                  href={`/product/${category}/${p.id}/`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:underline"
                >
                  查看完整規格與避雷筆記
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 常見問題 FAQ */}
      {guide.faqs.length > 0 && (
        <section className="mt-12 rounded-3xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <HelpCircle className="h-5 w-5 text-brand-600" />
            常見問題 FAQ
          </h2>
          <div className="mt-5 space-y-4">
            {guide.faqs.map((faq, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 bg-white p-5"
              >
                <h3 className="text-sm font-extrabold text-slate-900">
                  Q：{faq.q}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
