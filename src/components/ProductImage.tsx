"use client";

import { useState } from "react";
import type { CategorySchema, Product } from "@/types/catalog";
import { ProductVisualCard } from "./ProductVisualCard";

interface ProductImageProps {
  product: Product;
  schema: CategorySchema;
  variant?: "card" | "hero";
  /** 無商品圖時的行為：'none' 表示不顯示重複的文字預覽卡，'visual-card' 顯示結構化視覺卡 */
  fallbackMode?: "none" | "visual-card";
}

/**
 * 商品官方示意圖共用元件（防 CLS、referrerPolicy="no-referrer"、斷圖自動降級）
 */
export function ProductImage({
  product,
  schema,
  variant = "card",
  fallbackMode = "none",
}: ProductImageProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const src =
    product.image &&
    (product.image.startsWith("https://") || product.image.startsWith("/"))
      ? product.image
      : null;
  const showImage = Boolean(src) && !imgFailed;
  const altText =
    product.imageAlt || `${product.brand} ${product.model} ${schema.name}`;

  if (showImage && src) {
    return (
      <div
        className={`studio-stage group/img relative flex items-center justify-center overflow-hidden rounded-xl ${
          variant === "hero" ? "mb-5 h-52 p-5 sm:h-64" : "mb-3.5 h-40 p-3.5"
        }`}
      >
        <img
          src={src}
          alt={altText}
          width={600}
          height={600}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="max-h-full max-w-full object-contain transition-transform duration-300 ease-out group-hover/img:scale-[1.03]"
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
