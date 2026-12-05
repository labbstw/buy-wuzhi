import { Suspense } from "react";
import type { Metadata } from "next";
import {
  getAllSchemas,
  getCategoriesCatalog,
  getProductsByCategory,
} from "@/lib/data";
import { CompareView } from "@/components/CompareView";
import type { Product } from "@/types/catalog";

export const metadata: Metadata = {
  title: "跨商品並排規格比較器",
  description:
    "一次選擇 2～4 款同品類 3C 與家電商品並排比較詳細規格，支援僅顯示差異欄位與自動標示最佳數值。",
};

export default function ComparePage() {
  const catalog = getCategoriesCatalog();
  const schemas = getAllSchemas();
  const productsByCategory: Record<string, Product[]> = {};
  for (const cat of catalog.categories) {
    productsByCategory[cat.id] = getProductsByCategory(cat.id);
  }

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-slate-500">
          正在載入並排規格比較器...
        </div>
      }
    >
      <CompareView
        categories={catalog.categories}
        schemas={schemas}
        productsByCategory={productsByCategory}
      />
    </Suspense>
  );
}
