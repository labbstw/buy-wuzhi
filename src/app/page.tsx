import Link from "next/link";
import { ArrowRight, Gift, Sparkles } from "lucide-react";
import { getAllProducts, getCategoriesCatalog } from "@/lib/data";
import { GIFT_GUIDES } from "@/lib/gift-guides";
import { SEO_GUIDES } from "@/lib/seo";
import { CategoryIcon } from "@/components/CategoryIcon";
import { GlobalSearch } from "@/components/GlobalSearch";
import { AiRecommender } from "@/components/AiRecommender";
import { JsonLd } from "@/components/JsonLd";
import { formatCurrencyTwd } from "@/lib/format";
import {
  MIN_PRODUCTS_FOR_INDEX,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from "@config/site";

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
      <section className="relative overflow-hidden border-b border-slate-200/75 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(29,78,216,0.08),transparent_70%),linear-gradient(180deg,#f8fafc_0%,#ffffff_100%)]">
        <div className="mx-auto max-w-7xl px-4 pb-9 pt-5 sm:px-6 sm:pb-11 sm:pt-7 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="font-extrabold tracking-tight text-slate-900">
              <span className="inline-flex items-center justify-center gap-2.5 text-4xl font-black tracking-tight sm:text-5xl">
                <span className="inline-flex items-center rounded-xl bg-slate-900 px-3.5 py-1 tracking-wider text-white shadow-[4px_4px_0_0_#2563eb]">
                  BUY
                </span>
                <span className="relative inline-block px-0.5 text-slate-900">
                  <span className="relative z-10">物誌</span>
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-1 -z-0 h-3 rounded-sm bg-brand-200/90"
                  />
                </span>
              </span>
              <span className="mt-3.5 block text-2xl font-extrabold text-slate-900 sm:text-4xl sm:leading-[1.2]">
                幫您用精準規格，挑對每一台 3C 家電
              </span>
            </h1>

            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              BUY物誌將台灣市售 3C 與家電規格結構化整理，支援多維度精準篩選、並排差異比較，並彙整社群真實優缺點與避雷重點。
            </p>
          </div>

          <div className="mt-6">
            <GlobalSearch totalCount={allProducts.length} />
          </div>
        </div>
      </section>

      {/* AI 跨品類智慧選（緊湊不壓迫版面） */}
      <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <AiRecommender mode="home" />
      </section>

      {/* 熱門選品庫 */}
      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            熱門選品庫
          </h2>
        </div>

        {/* 熱門主力品類（一行 4 格、精選前 8 大熱門項目，剛好 2 排滿版） */}
        <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {catalog.categories
            .filter((c) => c.productCount >= MIN_PRODUCTS_FOR_INDEX)
            .toSorted((a, b) => b.productCount - a.productCount)
            .slice(0, 8)
            .map((cat) => (
              <Link
                key={cat.id}
                href={`/category/${cat.id}/`}
                className="surface-interactive group flex flex-col justify-between p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50/90 text-brand-600 ring-1 ring-brand-600/10 transition-colors duration-200 group-hover:bg-brand-600 group-hover:text-white group-hover:ring-brand-600">
                      <CategoryIcon name={cat.icon} className="h-4 w-4" />
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-700 transition-colors group-hover:bg-brand-50 group-hover:text-brand-700">
                      {cat.productCount} 款
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-extrabold tracking-tight text-slate-900 transition-colors group-hover:text-brand-700">
                    {cat.name}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {cat.description}
                  </p>
                </div>
                <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px]">
                  <span className="font-mono text-slate-500">{cat.lastUpdated}</span>
                  <span className="inline-flex items-center gap-0.5 font-semibold text-brand-600">
                    進入篩選
                    <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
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
                  className="rounded-2xl border border-slate-200/75 bg-slate-50/70 p-4"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-slate-200/70 pb-2">
                    <h3 className="text-sm font-extrabold tracking-tight text-slate-900">
                      {groupName}
                    </h3>
                    <span className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200/70">
                      {groupCats.length}
                    </span>
                  </div>
                  <ul className="space-y-1">
                    {groupCats.map((cat) => (
                      <li key={cat.id}>
                        <Link
                          href={`/category/${cat.id}/`}
                          className="flex items-center justify-between gap-2 rounded-lg bg-white/90 px-2.5 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200/50 transition-all duration-150 hover:bg-brand-50 hover:text-brand-700 hover:ring-brand-200"
                        >
                          <span className="truncate">{cat.shortName}</span>
                          <span className="ml-auto flex shrink-0 items-center gap-1.5">
                            {cat.productCount < MIN_PRODUCTS_FOR_INDEX && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                                收錄中
                              </span>
                            )}
                            <span className="font-mono text-[11px] text-slate-600">
                              {cat.productCount}
                            </span>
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

      {/* 節慶送禮與尾牙採購專題（高搜尋意圖長尾 SEO 入口） */}
      <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <Gift className="h-5 w-5 text-brand-600" />
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            2026 節慶送禮、尾牙採購與生活情境專題
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          還在煩惱聖誕交換禮物、公司尾牙獎品或過年送長輩買什麼？直接依真實預算帶挑選最不踩雷的 3C 與質感家電清單。
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {GIFT_GUIDES.map((g) => (
            <Link
              key={g.slug}
              href={`/gift/${g.slug}/`}
              className="surface-interactive group flex flex-col justify-between p-5"
            >
              <div>
                <span className="inline-block rounded-md bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">
                  {g.badge}
                </span>
                <h3 className="mt-2.5 text-base font-extrabold leading-snug text-slate-900 group-hover:text-brand-700">
                  {g.h1}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                  {g.description}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand-600">
                查看預算分級推薦清單
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 快速選購情境與 2026 熱門選購指南（靜態 SEO 專題入口） */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-brand-600" />
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            快速選購情境與 2026 規格排行指南
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          直接進入靜態 SEO 情境專題頁，瀏覽符合台灣居住與使用條件的精選機型、選購檢查表與常見問題 FAQ，並支援一鍵帶入互動比較器。
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SEO_GUIDES.map((g) => (
            <Link
              key={`${g.categoryId}-${g.slug}`}
              href={`/guide/${g.categoryId}/${g.slug}/`}
              className="surface-interactive group flex flex-col justify-between p-5"
            >
              <div>
                <span className="inline-block rounded-md bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">
                  {g.badge}
                </span>
                <h3 className="mt-3 text-base font-bold leading-snug text-slate-900 group-hover:text-brand-700">
                  {g.h1}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                  {g.description}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand-600">
                查看專題與規格排行
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </div>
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
              className="surface-interactive group flex flex-col justify-between p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                  <span className="text-brand-600">
                    {categoryNameMap.get(p.categoryId)}
                  </span>
                  <span className="font-mono text-slate-600">{p.priceUpdatedAt}</span>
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
                <span className="text-[11px] text-slate-600">參考定價</span>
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
