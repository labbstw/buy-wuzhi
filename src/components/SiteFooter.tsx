"use client";

import Link from "next/link";
import type { NavCategoryItem } from "./SiteHeader";
import { useCompare } from "./CompareContext";

export function SiteFooter({ categories }: { categories: NavCategoryItem[] }) {
  const { hasVisibleBar, collapsed } = useCompare();

  return (
    <footer
      className={`mt-16 border-t border-slate-200 bg-slate-50/80 pt-12 transition-[padding] duration-200 ${
        hasVisibleBar && !collapsed ? "pb-36 md:pb-28" : "pb-16"
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div>
            <p className="text-base font-extrabold text-slate-900">BUY物誌</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              專為台灣消費者打造的 3C 與家電深度規格資料庫。以結構化 Schema 整理各品牌官方參數與社群評價彙整，幫助你在下單前一次看懂差異。
            </p>
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-900">
              熱門收錄品類（共 {categories.length} 大 3C 類）
            </p>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-slate-600">
              {categories.slice(0, 10).map((cat) => (
                <li key={cat.id}>
                  <Link
                    href={`/category/${cat.id}/`}
                    className="transition hover:text-brand-600"
                  >
                    {cat.shortName}（{cat.productCount}）
                  </Link>
                </li>
              ))}
              <li className="col-span-2 pt-1">
                <Link
                  href="/compare/"
                  className="font-semibold text-brand-600 hover:underline"
                >
                  跨商品並排規格比較器 →
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-900">關於與透明聲明</p>
            <ul className="mt-3 space-y-2 text-xs text-slate-600">
              <li>
                <Link href="/about/" className="transition hover:text-brand-600">
                  關於 BUY物誌
                </Link>
              </li>
              <li>
                <Link
                  href="/methodology/"
                  className="transition hover:text-brand-600"
                >
                  規格收錄與排名方法論
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy/"
                  className="transition hover:text-brand-600"
                >
                  隱私權政策與聯盟行銷聲明
                </Link>
              </li>
              <li>
                <Link
                  href="/contact/"
                  className="transition hover:text-brand-600"
                >
                  資料勘誤與合作聯絡
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-900">資料與價格說明</p>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              全站標示價格皆為「官方參考定價（NT$）」，實際促銷價、信用卡回饋與貨物稅補助資格請以各電商通路與財政部最新公告為準。部分導購連結包含聯盟行銷追蹤參數，不影響您實際購買價格。
            </p>
          </div>
        </div>

        <div className="mt-10 border-t border-slate-200 pt-6 text-xs text-slate-600">
          © {new Date().getFullYear()} BUY物誌 · Static Schema-Driven 3C Spec Database
        </div>
      </div>
    </footer>
  );
}
