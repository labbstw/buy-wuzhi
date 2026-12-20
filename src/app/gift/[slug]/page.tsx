import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Gift,
  HelpCircle,
  Sparkles,
} from "lucide-react";
import { getAllProducts, getCategoriesCatalog } from "@/lib/data";
import {
  GIFT_GUIDES,
  getGiftGuide,
  selectProductsForTier,
} from "@/lib/gift-guides";
import { formatCurrencyTwd } from "@/lib/format";
import { JsonLd } from "@/components/JsonLd";
import { SITE_NAME, SITE_URL } from "@config/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return GIFT_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGiftGuide(slug);
  if (!guide) return {};

  const canonical = `/gift/${guide.slug}/`;
  return {
    title: guide.title,
    description: guide.description,
    keywords: guide.keywords,
    alternates: { canonical },
    openGraph: {
      title: `${guide.title}｜${SITE_NAME}`,
      description: guide.description,
      url: `${SITE_URL}${canonical}`,
      type: "article",
      locale: "zh_TW",
      images: [
        {
          url: `${SITE_URL}/og/home.png`,
          width: 1200,
          height: 630,
          alt: guide.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${guide.title}｜${SITE_NAME}`,
      description: guide.description,
      images: [`${SITE_URL}/og/home.png`],
    },
  };
}

export default async function GiftGuidePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getGiftGuide(slug);
  if (!guide) notFound();

  const allProducts = getAllProducts();
  const catalog = getCategoriesCatalog();
  const catNameMap = new Map(
    catalog.categories.map((c) => [c.id, c.shortName || c.name])
  );

  const tierResults = guide.tiers.map((tier) => ({
    tier,
    products: selectProductsForTier(allProducts, tier),
  }));

  const allPickedProducts = tierResults.flatMap((t) => t.products);
  const otherGuides = GIFT_GUIDES.filter((g) => g.slug !== guide.slug);
  const today = new Date().toISOString().slice(0, 10);

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "首頁", item: `${SITE_URL}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: guide.badge,
        item: `${SITE_URL}/gift/${guide.slug}/`,
      },
    ],
  };

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.h1,
    description: guide.description,
    inLanguage: "zh-Hant-TW",
    datePublished: "2026-12-20",
    dateModified: today,
    author: { "@type": "Organization", name: SITE_NAME },
    publisher: { "@type": "Organization", name: SITE_NAME },
    mainEntityOfPage: `${SITE_URL}/gift/${guide.slug}/`,
  };

  const itemListLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: guide.h1,
    numberOfItems: allPickedProducts.length,
    itemListElement: allPickedProducts.slice(0, 20).map((p, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: `${p.brand} ${p.model}`,
      url: `${SITE_URL}/product/${p.categoryId}/${p.id}/`,
    })),
  };

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: guide.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <JsonLd data={breadcrumbLd} />
      <JsonLd data={articleLd} />
      <JsonLd data={itemListLd} />
      <JsonLd data={faqLd} />

      {/* 麵包屑 */}
      <nav
        aria-label="麵包屑導覽"
        className="flex flex-wrap items-center gap-2 text-xs text-slate-600"
      >
        <Link href="/" className="hover:text-brand-600">
          首頁
        </Link>
        <span>/</span>
        <span className="font-semibold text-slate-800">{guide.badge}</span>
      </nav>

      {/* Hero Header */}
      <header className="surface-card mt-4 rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
            <Gift className="h-3.5 w-3.5" />
            {guide.badge}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-semibold text-slate-600">
            更新於 {today} · 嚴選 {allPickedProducts.length} 款站內真實機型
          </span>
        </div>

        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl sm:leading-tight">
          {guide.h1}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
          {guide.intro}
        </p>

        {/* 挑選心法 */}
        <div className="mt-5 rounded-2xl bg-slate-50/90 p-4 ring-1 ring-inset ring-slate-200/60 sm:p-5">
          <p className="text-xs font-extrabold text-slate-900">
            挑禮不踩雷 3 大原則
          </p>
          <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700 sm:text-sm">
            {guide.tips.map((tip, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* 快速跳轉預算區間 + AI 客製入口 */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          {tierResults.map(({ tier }) => (
            <a
              key={tier.id}
              href={`#${tier.id}`}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
            >
              {tier.budgetHint}
            </a>
          ))}
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-brand-600"
          >
            <Sparkles className="h-3.5 w-3.5 text-brand-300" />
            用 AI 智慧選客製你的專屬預算組合
          </Link>
        </div>
      </header>

      {/* 分預算區間商品清單 */}
      <div className="mt-10 space-y-12">
        {tierResults.map(({ tier, products }) => (
          <section key={tier.id} id={tier.id} className="scroll-mt-24">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200/80 pb-3">
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                  {tier.label}
                </h2>
                <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                  {tier.description}
                </p>
              </div>
              <span className="rounded-full bg-brand-50 px-3 py-1 font-mono text-xs font-bold text-brand-700">
                精選 {products.length} 款
              </span>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p) => (
                <article
                  key={`${p.categoryId}-${p.id}`}
                  className="surface-interactive group flex flex-col justify-between p-5"
                >
                  <div>
                    {p.image && (
                      <div className="studio-stage mb-3.5 flex h-36 items-center justify-center overflow-hidden rounded-xl p-3">
                        <img
                          src={p.image}
                          alt={`${p.brand} ${p.model}`}
                          width={400}
                          height={400}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                    )}

                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">
                            {catNameMap.get(p.categoryId) || p.categoryId}
                          </span>
                          <span className="text-xs font-semibold text-slate-600">
                            {p.brand}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-base font-extrabold tracking-tight text-slate-900 group-hover:text-brand-700">
                          <Link href={`/product/${p.categoryId}/${p.id}/`}>
                            {p.model}
                          </Link>
                        </h3>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="block text-[11px] text-slate-500">
                          參考定價
                        </span>
                        <span className="font-mono text-sm font-extrabold text-slate-900">
                          {formatCurrencyTwd(p.msrp_twd)}
                        </span>
                      </div>
                    </div>

                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {p.tagline}
                    </p>

                    <div className="mt-3 rounded-lg border-l-2 border-brand-500 bg-brand-50/50 px-3 py-2 text-xs leading-relaxed text-slate-700">
                      <span className="font-bold text-brand-700">推薦原因：</span>
                      {p.buyingTip}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <Link
                      href={`/category/${p.categoryId}/`}
                      className="text-xs font-semibold text-slate-600 hover:text-brand-600"
                    >
                      看更多{catNameMap.get(p.categoryId)}
                    </Link>
                    <Link
                      href={`/product/${p.categoryId}/${p.id}/`}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-600"
                    >
                      完整規格與查價
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* 常見問題 FAQ（對應 FAQPage JSON-LD） */}
      <section className="surface-card mt-14 rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-2 text-slate-900">
          <HelpCircle className="h-5 w-5 text-brand-600" />
          <h2 className="text-xl font-extrabold">常見送禮與採購問題 FAQ</h2>
        </div>
        <dl className="mt-5 divide-y divide-slate-100">
          {guide.faqs.map((faq, idx) => (
            <div key={idx} className="py-4 first:pt-0 last:pb-0">
              <dt className="text-sm font-bold text-slate-900 sm:text-base">
                Q{idx + 1}. {faq.q}
              </dt>
              <dd className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {faq.a}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* 其他熱門送禮與採購專題（站內互連強化 SEO） */}
      <section className="mt-12">
        <h2 className="text-lg font-extrabold text-slate-900">
          更多節慶送禮與情境採購專題
        </h2>
        <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {otherGuides.map((g) => (
            <Link
              key={g.slug}
              href={`/gift/${g.slug}/`}
              className="surface-interactive group flex flex-col justify-between p-4"
            >
              <div>
                <span className="inline-block rounded bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">
                  {g.badge}
                </span>
                <h3 className="mt-2 text-sm font-bold leading-snug text-slate-900 group-hover:text-brand-700">
                  {g.h1}
                </h3>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-600">
                查看推薦清單
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
