import type { Metadata } from "next";
import { getCategoriesCatalog } from "@/lib/data";
import { CompareView, type CompareCategoryOption } from "@/components/CompareView";

export const metadata: Metadata = {
  title: "跨商品並排規格比較器",
  description:
    "一次選擇 2～4 款同品類 3C 與家電商品並排比較詳細規格，支援僅顯示差異欄位與自動標示最佳數值。",
  alternates: {
    canonical: "/compare/",
  },
  robots: {
    index: false,
    follow: true,
  },
};

export default function ComparePage() {
  const catalog = getCategoriesCatalog();
  const categories: CompareCategoryOption[] = catalog.categories.map((c) => ({
    id: c.id,
    name: c.name,
    shortName: c.shortName,
    group: c.group,
    productCount: c.productCount,
  }));

  return <CompareView categories={categories} />;
}
