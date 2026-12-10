"use client";

import { useState } from "react";
import type { CategorySchema, Product } from "@/types/catalog";
import { ProductVisualCard } from "./ProductVisualCard";

interface ProductImageProps {
  product: Product;
  schema: CategorySchema;
  variant?: "card" | "hero";
}

/**
 * 商品實拍圖共用元件（零熱連結、防 CLS、優雅降級）
 * - 僅讀取本站靜態圖（/images/products/[category]/[id].webp），絕不熱連結外部電商圖片
 * - 尚未補圖或載入失敗（onError）時，無縫降級回結構化規格預覽卡（零破圖）
 */
export function ProductImage({
  product,
  schema,
  variant = "card",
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
          variant === "hero" ? "h-48 p-4 sm:h-56" : "h-36 p-3"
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

  return (
    <ProductVisualCard product={product} schema={schema} variant={variant} />
  );
}
