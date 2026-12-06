"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Scale, Trash2, X } from "lucide-react";

export interface CompareItem {
  id: string;
  categoryId: string;
  brand: string;
  model: string;
  name: string;
  msrp_twd: number | null;
}

interface CompareContextValue {
  items: CompareItem[];
  activeCategoryId: string | null;
  notice: string | null;
  hasVisibleBar: boolean;
  isSelected: (id: string) => boolean;
  toggleItem: (item: CompareItem) => void;
  removeItem: (id: string) => void;
  clearAll: () => void;
  dismissNotice: () => void;
}

const STORAGE_KEY = "buywuzhi_compare_items_v1";
const MAX_COMPARE = 4;

const CompareContext = createContext<CompareContextValue | null>(null);

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CompareItem[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CompareItem[];
        if (Array.isArray(parsed)) {
          setItems(parsed.slice(0, MAX_COMPARE));
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items, hydrated]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const activeCategoryId = items.length > 0 ? items[0].categoryId : null;

  const isSelected = (id: string) => items.some((item) => item.id === id);

  const toggleItem = (item: CompareItem) => {
    setItems((prev) => {
      if (prev.some((p) => p.id === item.id)) {
        return prev.filter((p) => p.id !== item.id);
      }
      if (prev.length > 0 && prev[0].categoryId !== item.categoryId) {
        setNotice("已切換為新品類比較清單（跨品類無法混排比較）");
        return [item];
      }
      if (prev.length >= MAX_COMPARE) {
        setNotice(`最多同時比較 ${MAX_COMPARE} 款商品，請先移除其中一項`);
        return prev;
      }
      return [...prev, item];
    });
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((p) => p.id !== id));
  };

  const clearAll = () => setItems([]);
  const dismissNotice = () => setNotice(null);

  const pathname = usePathname();
  const hasVisibleBar =
    !pathname?.startsWith("/compare") && (items.length > 0 || Boolean(notice));

  return (
    <CompareContext.Provider
      value={{
        items,
        activeCategoryId,
        notice,
        hasVisibleBar,
        isSelected,
        toggleItem,
        removeItem,
        clearAll,
        dismissNotice,
      }}
    >
      <div
        className={`flex min-h-screen flex-col transition-[padding] duration-200 ${
          hasVisibleBar ? "pb-40 md:pb-28" : ""
        }`}
      >
        {children}
      </div>
      <StickyCompareBar />
    </CompareContext.Provider>
  );
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) {
    throw new Error("useCompare must be used inside CompareProvider");
  }
  return ctx;
}

function StickyCompareBar() {
  const pathname = usePathname();
  const { items, activeCategoryId, notice, removeItem, clearAll, dismissNotice } =
    useCompare();

  if (pathname?.startsWith("/compare")) return null;
  if (items.length === 0 && !notice) return null;

  const compareHref =
    activeCategoryId && items.length >= 2
      ? `/compare/?category=${encodeURIComponent(activeCategoryId)}&ids=${encodeURIComponent(
          items.map((i) => i.id).join(",")
        )}`
      : "/compare/";

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 pointer-events-none px-3 pb-3 sm:px-6 sm:pb-4">
      <div className="mx-auto max-w-6xl space-y-2">
        {notice && (
          <div className="pointer-events-auto ml-auto flex max-w-md items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 shadow-md">
            <span>{notice}</span>
            <button
              type="button"
              onClick={dismissNotice}
              className="rounded p-0.5 text-amber-700 hover:bg-amber-100"
              aria-label="關閉提示"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {items.length > 0 && (
          <div className="pointer-events-auto rounded-2xl border border-slate-200/90 bg-white/95 p-3 shadow-2xl shadow-slate-900/10 backdrop-blur-md sm:p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1 md:pb-0">
                <div className="flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-700">
                  <Scale className="h-4 w-4" />
                  <span>
                    已選 {items.length}/{MAX_COMPARE}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <span className="max-w-[130px] truncate font-medium">
                        {item.brand.split(" ")[0]} {item.model}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                        aria-label={`移除 ${item.model}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={clearAll}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  清空
                </button>

                {items.length >= 2 ? (
                  <Link
                    href={compareHref}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-700"
                  >
                    開始並排比較
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <span className="rounded-lg bg-slate-100 px-3.5 py-2 text-xs font-medium text-slate-500">
                    請再選至少 1 款
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
