import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "評比與資料收錄方法論｜BUY物誌",
  description:
    "公開透明說明 BUY物誌的規格收集來源、同品類排名百分位計算公式、近 5 年收錄政策與社群避雷重點整理原則。",
  alternates: { canonical: "/methodology/" },
};

export default function MethodologyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-xs text-slate-500">
        <Link href="/" className="hover:text-brand-600">
          首頁
        </Link>
        <span className="mx-2">/</span>
        <span className="font-semibold text-slate-800">評比與收錄方法論</span>
      </div>

      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
        規格收錄與數據定位方法論
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-600">
        BUY物誌並非自建實驗室評測機構，而是專注於「<strong>公開官方規格結構化</strong>」與「<strong>台灣社群評價彙整</strong>」的選購資料庫。以下是我們的資料處理與計算原則：
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-700">
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-extrabold text-slate-900">
            1. 規格來源與嚴格防呆驗證
          </h2>
          <p className="mt-2">
            所有商品核心參數皆彙整自各品牌台灣官網、台灣經濟部能源效率分級標示與各大台灣電商公開商品規格。所有資料入庫前皆須通過自動化 Schema 型別驗證（Pydantic + 品牌正規化對照表）；若原廠未公開某項數值，系統明確標示為「未標示」，嚴禁臆測或編造數據。
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-extrabold text-slate-900">
            2. 同品類數據定位與「最佳值」計算方式
          </h2>
          <p className="mt-2">
            單一商品頁的「全站收錄規格資料庫定位」與比較頁的「最佳／勝出」標示，完全由演算法針對同品類內所有具備該數值的機型即時計算：
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>正向指標（如日除濕量、水箱容量、更新率、峰值亮度、Type-C 供電瓦數、保固年限）：數值越高排名越前。</li>
            <li>負向指標（如官方參考定價、最低運轉噪音 dB、機身重量、反應時間 ms、能效分級數字）：數值越低排名越前。</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-extrabold text-slate-900">
            3. 收錄範圍（近 5 年＋長銷保留機制）
          </h2>
          <p className="mt-2">
            我們優先收錄發售日期在 <strong>近 5 年內</strong> 的台灣市售主力 3C 與家電型號；上市超過 5 年但仍在台灣通路熱賣、保有高度搜尋討論熱度的長銷經典款，則標註為「長銷熱賣」持續保留。
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-extrabold text-slate-900">
            4. 價格標示政策
          </h2>
          <p className="mt-2">
            全站統一標示「官方參考定價（NT$）」並註明更新日期。由於台灣各大電商（蝦皮、momo、PChome 24h、酷澎）每日促銷券與信用卡回饋浮動劇烈，建議於比較完規格後，透過商品頁導購按鈕直接前往各通路查詢當下最低實付價。
          </p>
        </section>
      </div>
    </div>
  );
}
