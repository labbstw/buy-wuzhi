"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Scale, SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";
import type { CategorySummary } from "@/types/catalog";
import { useCompare } from "./CompareContext";
import { CategoryIcon } from "./CategoryIcon";

export function SiteHeader({ categories }: { categories: CategorySummary[] }) {
  const pathname = usePathname();
  const { items, activeCategoryId } = useCompare();
  const [mobileOpen, setMobileOpen] = useState(false);

  const compareHref =
    activeCategoryId && items.length >= 2
      ? `/compare/?category=${encodeURIComponent(activeCategoryId)}&ids=${encodeURIComponent(
          items.map((i) => i.id).join(",")
        )}`
      : "/compare/";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm transition group-hover:bg-brand-700">
              <SlidersHorizontal className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <span className="block text-base font-extrabold tracking-tight text-slate-900">
                BUY物誌
              </span>
              <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
                台灣 3C 家電深度規格資料庫
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="品類導覽">
            {categories.map((cat) => {
              const active = pathname?.startsWith(`/category/${cat.id}`);
              return (
                <Link
                  key={cat.id}
                  href={`/category/${cat.id}/`}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-brand-50 text-brand-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <CategoryIcon name={cat.icon} className="h-4 w-4" />
                  {cat.name}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={compareHref}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
          >
            <Scale className="h-4 w-4" />
            <span className="hidden sm:inline">規格比較</span>
            {items.length > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-bold text-white">
                {items.length}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="開啟選單"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="space-y-1">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              首頁總覽
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/category/${cat.id}/`}
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <span className="inline-flex items-center gap-2">
                  <CategoryIcon name={cat.icon} className="h-4 w-4 text-brand-600" />
                  {cat.name}
                </span>
                <span className="text-xs text-slate-400">{cat.productCount} 款</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
