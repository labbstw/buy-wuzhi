"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Grid2X2, Menu, Scale, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useCompare } from "./CompareContext";
import { CategoryIcon } from "./CategoryIcon";
import { CommandSearchDialog } from "./CommandSearchDialog";

export interface NavCategoryItem {
  id: string;
  shortName: string;
  icon: string;
  group?: string;
  productCount: number;
}

const GROUP_ORDER = ["行動穿戴", "電腦周邊", "影音攝影", "生活家電", "廚房家電"];

export function SiteHeader({ categories }: { categories: NavCategoryItem[] }) {
  const pathname = usePathname();
  const { items, activeCategoryId } = useCompare();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);

  const grouped = useMemo(() => {
    const map = new Map<string, NavCategoryItem[]>();
    for (const c of categories) {
      const g = c.group || "其他品類";
      const list = map.get(g) ?? [];
      list.push(c);
      map.set(g, list);
    }
    return GROUP_ORDER.filter((g) => map.has(g))
      .map((g) => ({ group: g, items: map.get(g)! }))
      .concat(
        Array.from(map.entries())
          .filter(([g]) => !GROUP_ORDER.includes(g))
          .map(([g, list]) => ({ group: g, items: list }))
      );
  }, [categories]);

  const topQuickLinks = categories.slice(0, 4);
  const totalProductCount = useMemo(
    () => categories.reduce((sum, c) => sum + c.productCount, 0),
    [categories]
  );

  const compareHref =
    activeCategoryId && items.length >= 2
      ? `/compare/?category=${encodeURIComponent(activeCategoryId)}&ids=${encodeURIComponent(
          items.map((i) => i.id).join(",")
        )}`
      : "/compare/";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-5">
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

          <nav className="hidden items-center gap-1 lg:flex" aria-label="品類導覽">
            <div className="relative">
              <button
                type="button"
                onClick={() => setMegaOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  megaOpen
                    ? "bg-brand-50 text-brand-700"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Grid2X2 className="h-4 w-4 text-brand-600" />
                全部分類 ({categories.length})
                <ChevronDown
                  className={`h-3.5 w-3.5 transition ${megaOpen ? "rotate-180" : ""}`}
                />
              </button>

              {megaOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setMegaOpen(false)}
                  />
                  <div className="absolute left-0 top-full z-20 mt-2 w-[900px] max-w-[92vw] rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl shadow-slate-900/10">
                    <div className="grid grid-cols-5 gap-4">
                      {grouped.map(({ group, items: groupItems }) => (
                        <div key={group}>
                          <p className="mb-2 border-b border-slate-100 pb-1.5 text-xs font-extrabold text-brand-700">
                            {group}
                          </p>
                          <ul className="space-y-1">
                            {groupItems.map((cat) => (
                              <li key={cat.id}>
                                <Link
                                  href={`/category/${cat.id}/`}
                                  onClick={() => setMegaOpen(false)}
                                  className="flex items-center justify-between rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-brand-50 hover:text-brand-700"
                                >
                                  <span className="inline-flex items-center gap-1.5 truncate">
                                    <CategoryIcon
                                      name={cat.icon}
                                      className="h-3.5 w-3.5 shrink-0 text-slate-400"
                                    />
                                    <span className="truncate">{cat.shortName}</span>
                                  </span>
                                  <span className="font-mono text-[10px] text-slate-400">
                                    {cat.productCount}
                                  </span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {topQuickLinks.map((cat) => {
              const active = pathname?.startsWith(`/category/${cat.id}`);
              return (
                <Link
                  key={cat.id}
                  href={`/category/${cat.id}/`}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-brand-50 text-brand-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <CategoryIcon name={cat.icon} className="h-4 w-4" />
                  {cat.shortName}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <CommandSearchDialog
            categoryCount={categories.length}
            totalCount={totalProductCount}
          />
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
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="開啟選單"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="max-h-[75vh] overflow-y-auto border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
          <div className="space-y-4">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg bg-slate-50 px-3 py-2 text-sm font-bold text-slate-800"
            >
              首頁總覽（{categories.length} 大 3C 品類）
            </Link>
            {grouped.map(({ group, items: groupItems }) => (
              <div key={group}>
                <p className="mb-1.5 px-2 text-xs font-extrabold text-brand-700">
                  {group}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {groupItems.map((cat) => (
                    <Link
                      key={cat.id}
                      href={`/category/${cat.id}/`}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center justify-between rounded-lg border border-slate-100 px-2.5 py-2 text-xs font-medium text-slate-700 hover:border-brand-200 hover:bg-brand-50"
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <CategoryIcon name={cat.icon} className="h-3.5 w-3.5 text-brand-600" />
                        <span className="truncate">{cat.shortName}</span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {cat.productCount}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
