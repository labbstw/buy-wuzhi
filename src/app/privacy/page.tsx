import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "隱私權政策與聯盟行銷聲明｜BUY物誌",
  description:
    "BUY物誌隱私權保護政策、Cookie／LocalStorage 使用說明與電商聯盟行銷（Affiliate）揭露聲明。",
  alternates: { canonical: "/privacy/" },
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-xs text-slate-500">
        <Link href="/" className="hover:text-brand-600">
          首頁
        </Link>
        <span className="mx-2">/</span>
        <span className="font-semibold text-slate-800">隱私權與聯盟行銷聲明</span>
      </div>

      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
        隱私權政策與聯盟行銷揭露聲明
      </h1>
      <p className="mt-2 text-xs text-slate-400">最後更新日期：2026-12-06</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-700">
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-extrabold text-slate-900">
            1. 聯盟行銷（Affiliate Disclosure）揭露
          </h2>
          <p className="mt-2">
            BUY物誌頁面中的電商通路按鈕（包含蝦皮購物、momo 購物網、PChome 24h、酷澎 Coupang 等）可能包含聯盟行銷追蹤參數。當您點擊連結並於該平台完成購物時，本站可能會獲得少量推廣分潤，用以維持網站運作與資料維護，<strong>這完全不會增加您的購買金額或影響任何優惠權益</strong>。所有規格排序與比較結果均由數據客觀產生，不受分潤比例影響。
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-extrabold text-slate-900">
            2. 本地儲存（LocalStorage）與 Cookie
          </h2>
          <p className="mt-2">
            本站為全靜態架構，不要求會員註冊，亦不主動收集您的姓名、電話或地址等個人敏感資料。為提供「跨頁面規格比較清單」功能，瀏覽器會在您的本機 `localStorage` 中暫存您勾選的比較型號 ID，您隨時可點選比較列的「清空」按鈕或清除瀏覽器資料予以移除。
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-extrabold text-slate-900">
            3. 第三方網站連結
          </h2>
          <p className="mt-2">
            本站提供連往各品牌官網與電商平台之外部連結，該等網站之隱私權保護措施、交易條款與售後服務均依各該第三方網站規定為準。
          </p>
        </section>
      </div>
    </div>
  );
}
