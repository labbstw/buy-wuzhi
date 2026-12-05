"use client";

import { Scale } from "lucide-react";
import { useCompare } from "./CompareContext";
import type { Product } from "@/types/catalog";

export function ProductCompareButton({ product }: { product: Product }) {
  const { isSelected, toggleItem } = useCompare();
  const selected = isSelected(product.id);

  return (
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
      className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
        selected
          ? "border-brand-600 bg-brand-600 text-white shadow-sm"
          : "border-slate-200 bg-white text-slate-800 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
      }`}
    >
      <Scale className="h-4 w-4" />
      {selected ? "已加入並排比較" : "加入並排比較"}
    </button>
  );
}
