import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MessageSquareWarning } from "lucide-react";

export const metadata: Metadata = {
  title: "資料勘誤與聯絡我們｜BUY物誌",
  description:
    "發現商品規格誤植、缺漏新型號或有商業合作需求？歡迎透過本頁與 BUY物誌團隊聯繫。",
  alternates: { canonical: "/contact/" },
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-xs text-slate-500">
        <Link href="/" className="hover:text-brand-600">
          首頁
        </Link>
        <span className="mx-2">/</span>
        <span className="font-semibold text-slate-800">聯絡與資料勘誤</span>
      </div>

      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
        資料勘誤回報與合作聯絡
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-600">
        我們極度重視每一項規格數據的正確性。若您發現任何型號參數有誤、原廠改版更新、希望新增特定 3C 品類或洽談合作，歡迎隨時來信告知。
      </p>

      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <MessageSquareWarning className="h-6 w-6 text-brand-600" />
          <h2 className="mt-3 text-base font-extrabold text-slate-900">
            規格勘誤／新型號許願
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            來信請附上「商品網址或完整品牌型號」、「需修正的欄位名稱」以及「原廠規格頁面參考連結」，我們核實後將於下一次資料庫更新中修正。
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <Mail className="h-6 w-6 text-brand-600" />
          <h2 className="mt-3 text-base font-extrabold text-slate-900">
            聯絡信箱
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            編輯部與合作信箱：
          </p>
          <a
            href="mailto:labbstw@gmail.com?subject=%5BBUY%E7%89%A9%E8%AA%8C%5D%20%E8%B3%87%E6%96%99%E5%8B%98%E8%AA%A4%E6%88%96%E5%90%88%E4%BD%9C%E8%81%AF%E7%B5%A1"
            className="mt-3 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
          >
            <Mail className="h-4 w-4" />
            labbstw@gmail.com
          </a>
        </div>
      </div>
    </div>
  );
}
