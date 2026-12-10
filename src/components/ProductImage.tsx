"use client";

import { useState } from "react";
import type { CategorySchema, Product } from "@/types/catalog";
import { ProductVisualCard } from "./ProductVisualCard";

interface ProductImageProps {
  product: Product;
  schema: CategorySchema;
  variant?: "card" | "hero";
  /** 無實拍圖時的行為：'none' 表示不顯示重複的文字預覽卡（用於已內含完整標題與規格的卡片），'visual-card' 顯示結構化視覺卡 */
  fallbackMode?: "none" | "visual-card";
}

/**
 * 商品實拍圖共用元件（零熱連結、防 CLS、優雅降級）
 * - 僅讀取本站靜態圖（/images/products/[category]/[id].webp），絕不熱連結外部電商圖片
 * - 尚未補圖或載入失敗（onError）時，依 fallbackMode 選擇收起（避免重複元素）或降級回結構化規格預覽卡
 */
export function ProductImage({
  product,
  schema,
  variant = "card",
  fallbackMode = "none",
}: ProductImageProps) {
  const [imgFailed, setImgFailed] = useState(false);

  // 僅允許本地靜態路徑（禁止熱連結外部電商圖檔）
  const localSrc =
    product.image && product.image.startsWith("/") ? product.image : null;
  const showImage = Boolean(localSrc) && !imgFailed;
  const altText =
    product.imageAlt || `${product.brand} ${product.model} ${schema.name}`;

  if (showImage && localSrc) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-white ${
          variant === "hero" ? "mb-5 h-48 p-4 sm:h-56" : "mb-3 h-32 p-2.5"
        }`}
      >
        <img
          src={localSrc}
          alt={altText}
          width={600}
          height={600}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="max-h-full max-w-full object-contain"
        />
      </div>
    );
  }

  if (fallbackMode === "none") {
    return null;
  }

  return (
    <ProductVisualCard product={product} schema={schema} variant={variant} />
  );
}
