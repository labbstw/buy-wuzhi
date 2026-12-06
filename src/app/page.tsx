import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Scale,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { getAllProducts, getCategoriesCatalog } from "@/lib/data";
import { SEO_GUIDES } from "@/lib/seo";
import { CategoryIcon } from "@/components/CategoryIcon";
import { GlobalSearch } from "@/components/GlobalSearch";
import { JsonLd } from "@/components/JsonLd";
import { formatCurrencyTwd } from "@/lib/format";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@config/site";

export default function HomePage() {
  const catalog = getCategoriesCatalog();
  const allProducts = getAllProducts();
  const categoryNameMap = new Map(catalog.categories.map((c) => [c.id, c.name]));

  const featuredProducts = catalog.categories
    .slice(0, 8)
    .flatMap((cat) => allProducts.filter((p) => p.categoryId === cat.id).slice(0, 1));

  const websiteLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    description: SITE_DESCRIPTION,
    inLanguage: "zh-Hant-TW",
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_URL}/category/dehumidifiers/?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  const orgLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/og/home.png`,
    description: SITE_DESCRIPTION,
  };

  return (
    <div>
      <JsonLd data={websiteLd} />
      <JsonLd data={orgLd} />
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-slate-50 via-white to-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1 text-xs font-semibold text-brand-700">
              <Database className="h-3.5 w-3.5" />
              <span>已收錄 {allProducts.length} 款台灣市售代表型號 · Schema 驅動深度規格</span>
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.15]">
              不再被雜亂電商文案淹沒
              <span className="mt-1 block text-brand-600">用精準規格，挑對每一台 3C 家電</span>
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              BUY物誌將台灣市售 3C 與家電規格結構化整理，支援多維度精準篩選、並排差異比較，並彙整社群真實優缺點與避雷重點。
            </p>
          </div>

          <div className="mt-8">
            <GlobalSearch totalCount={allProducts.length} />
          </div>

          <div className="mx-auto mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5 text-brand-600" />
              多維度數值與功能開關篩選
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Scale className="h-3.5 w-3.5 text-brand-600" />
              最多 4 款並排比較＋自動標示最佳值
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-brand-600" />
              官方參考定價＋社群評價避雷彙整
            </span>
          </div>
        </div>
      </section>

      {/* 品類總覽（主力品類大卡 + 全站 40 大品類精簡導覽，控制首頁 HTML < 100KB） */}
      <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              主力深度規格庫與全站 {catalog.categories.length} 大 3C 品類
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              涵蓋行動穿戴、電腦周邊、影音攝影、生活家電與廚房家電，每日持續自動擴充台灣近 5 年市售機型。
            </p>
          </div>
        </div>

        {/* 主力深度收錄品類（大卡展示） */}
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {catalog.categories
            .filter((c) => c.productCount >= 15)
            .map((cat) => (
              <Link
                key={cat.id}
                href={`/category/${cat.id}/`}
                className="group flex flex-col justify-between rounded-2xl border border-brand-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-lg"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
                      <CategoryIcon name={cat.icon} className="h-5 w-5" />
                    </div>
                    <span className="rounded-full bg-brand-50 px-3 py-1 font-mono text-xs font-bold text-brand-700">
                      已收錄 {cat.productCount} 款
                    </span>
                  </div>
                  <h3 className="mt-3.5 text-lg font-extrabold text-slate-900 group-hover:text-brand-700">
                    {cat.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {cat.description}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <span className="text-slate-400">更新於 {cat.lastUpdated}</span>
                  <span className="font-semibold text-brand-600">
                    進入深度篩選 →
                  </span>
                </div>
              </Link>
            ))}
        </div>

        {/* 全站 5 大分區極簡品類索引（零多餘 SVG，極速載入） */}
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-5">
          {["行動穿戴", "電腦周邊", "影音攝影", "生活家電", "廚房家電"].map(
            (groupName) => {
              const groupCats = catalog.categories.filter(
                (c) => (c.group || "生活家電") === groupName
              );
              if (groupCats.length === 0) return null;
              return (
                <div
                  key={groupName}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-slate-200/80 pb-2">
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {groupName}
                    </h3>
                    <span className="font-mono text-[11px] text-slate-400">
                      {groupCats.length}
                    </span>
                  </div>
                  <ul className="space-y-1.5">
                    {groupCats.map((cat) => (
                      <li key={cat.id}>
                        <Link
                          href={`/category/${cat.id}/`}
                          className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-brand-50 hover:text-brand-700"
                        >
                          <span className="truncate">{cat.shortName}</span>
                          <span className="ml-2 shrink-0 font-mono text-[11px] text-slate-400">
                            {cat.productCount}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            }
          )}
        </div>
      </section>

      {/* 快速選購情境 */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-brand-600" />
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            快速選購情境入口
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          一鍵帶入常見台灣選購條件，直接查看符合規格的推薦清單。
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {catalog.quickScenarios.map((scenario) => (
            <Link
              key={scenario.id}
              href={`/category/${scenario.category}/?${scenario.query}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/60 p-5 transition hover:border-brand-300 hover:bg-white hover:shadow-md"
            >
              <div>
                <span className="inline-block rounded-md bg-brand-100/80 px-2 py-0.5 text-[11px] font-bold text-brand-700">
                  {scenario.badge}
                </span>
                <h3 className="mt-3 text-base font-bold leading-snug text-slate-900 group-hover:text-brand-700">
                  {scenario.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {scenario.subtitle}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand-600">
                立即套用篩選
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 熱門選購指南（SEO 靜態專題） */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              2026 熱門選購指南與規格排行榜
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              依真實使用情境整理選購重點、常見問題 FAQ 與自動篩選榜單。
            </p>
          </div>
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {SEO_GUIDES.map((g) => (
            <Link
              key={`${g.categoryId}-${g.slug}`}
              href={`/guide/${g.categoryId}/${g.slug}/`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-300 hover:shadow-md"
            >
              <div>
                <span className="inline-block rounded bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">
                  {g.badge}
                </span>
                <h3 className="mt-2.5 text-base font-bold text-slate-900 group-hover:text-brand-700">
                  {g.h1}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                  {g.description}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand-600">
                查看完整指南與排行
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 熱門焦點型號預覽 */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              精選代表型號速覽
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              涵蓋各價位帶的台灣市場熱門指標款，點擊可直接檢視完整規格與社群避雷重點。
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featuredProducts.map((p) => (
            <Link
              key={`${p.categoryId}-${p.id}`}
              href={`/product/${p.categoryId}/${p.id}/`}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition hover:border-brand-300 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                  <span className="text-brand-600">
                    {categoryNameMap.get(p.categoryId)}
                  </span>
                  <span className="font-mono text-slate-400">{p.priceUpdatedAt}</span>
                </div>
                <p className="mt-1.5 text-xs font-medium text-slate-500">{p.brand}</p>
                <h3 className="text-base font-bold text-slate-900 group-hover:text-brand-700">
                  {p.model}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                  {p.tagline}
                </p>
              </div>
              <div className="mt-4 flex items-baseline justify-between border-t border-slate-100 pt-3">
                <span className="text-[11px] text-slate-400">參考定價</span>
                <span className="font-mono text-sm font-bold text-slate-900">
                  {formatCurrencyTwd(p.msrp_twd)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
