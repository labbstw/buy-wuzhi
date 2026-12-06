"use client";

import { Scale, ShoppingBag } from "lucide-react";
import type { Product } from "@/types/catalog";
import { formatCurrencyTwd } from "@/lib/format";
import { useCompare } from "./CompareContext";

export function MobileProductActionBar({ product }: { product: Product }) {
  const { items, isSelected, toggleItem } = useCompare();
  const selected = isSelected(product.id);

  // 若全域浮動比較列正在顯示，隱藏此列避免與比較列互相重疊
  if (items.length > 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-2.5 shadow-2xl backdrop-blur-md md:hidden">
      <div className="mx-auto flex max-w-lg items-center justify-between gap-2.5">
        <div className="min-w-0">
          <span className="block text-[10px] font-medium text-slate-400">
            官方參考定價
          </span>
          <span className="block truncate font-mono text-sm font-extrabold text-slate-900">
            {formatCurrencyTwd(product.msrp_twd)}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() =>
              toggleItem({
                id: product.id,
                categoryId: product.categoryId,
                brand: product.brand,
                model: product.model,
                name: product.name,
                msrp_twd: product.msrp_twd,
              })
            }
            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold transition ${
              selected
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-slate-200 bg-white text-slate-800"
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            {selected ? "已加入" : "加入比較"}
          </button>

          <a
            href="#affiliate-buy-box"
            className="inline-flex items-center gap-1 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-700"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            快速查價
          </a>
        </div>
      </div>
    </div>
  );
}
