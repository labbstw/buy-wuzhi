import type { Metadata } from "next";
import Link from "next/link";
import { Database, RefreshCw, Scale, ShieldCheck } from "lucide-react";
import { getAllProducts, getCategoriesCatalog } from "@/lib/data";

export const metadata: Metadata = {
  title: "關於 BUY物誌｜台灣 3C 與家電深度規格資料庫",
  description:
    "了解 BUY物誌的創立初衷、資料更新頻率與透明客觀的 3C 家電規格整理原則。",
  alternates: { canonical: "/about/" },
};

export default function AboutPage() {
  const catalog = getCategoriesCatalog();
  const totalProducts = getAllProducts().length;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-xs text-slate-500">
        <Link href="/" className="hover:text-brand-600">
          首頁
        </Link>
        <span className="mx-2">/</span>
        <span className="font-semibold text-slate-800">關於我們</span>
      </div>

      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
        關於 BUY物誌
      </h1>
      <p className="mt-4 text-base leading-relaxed text-slate-600">
        BUY物誌是一個專為台灣消費者打造的 <strong>3C 與家電深度規格選購資料庫</strong>。我們致力於解決電商平台規格標示混亂、單位不統一、難以橫向對比的痛點，讓每一位消費者都能用客觀參數快速挑對真正符合需求的好產品。
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <Database className="h-5 w-5 text-brand-600" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            Schema 驅動深度規格
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            目前已建立 {catalog.categories.length} 大台灣主力 3C 與家電品類、收錄 {totalProducts} 款市售機型，每一品類皆有獨立結構化欄位與專屬篩選條件。
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <RefreshCw className="h-5 w-5 text-brand-600" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            持續自動化更新
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            透過雲端自動化資料管線定期追蹤近 5 年台灣市售新機與長銷熱門型號，並經嚴格型別驗證後自動發布，確保資料庫持續成長與即時性。
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <Scale className="h-5 w-5 text-brand-600" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            客觀橫向比較與避雷彙整
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            不收受品牌業配修改規格數據，並彙整台灣各大論壇的長期使用優缺點與注意點，協助您在下單前看清盲點。
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <ShieldCheck className="h-5 w-5 text-brand-600" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            透明化營運模式
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            網站透過電商通路聯盟導購分潤維持營運與伺服器支出，絕不影響您於任何電商平台的實際購買價格。
          </p>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap gap-3 text-sm font-semibold">
        <Link
          href="/methodology/"
          className="rounded-xl bg-brand-600 px-4 py-2.5 text-white hover:bg-brand-700"
        >
          閱讀評比與收錄方法論 →
        </Link>
        <Link
          href="/contact/"
          className="rounded-xl border border-slate-200 px-4 py-2.5 text-slate-700 hover:bg-slate-50"
        >
          資料勘誤與合作聯絡
        </Link>
      </div>
    </div>
  );
}
