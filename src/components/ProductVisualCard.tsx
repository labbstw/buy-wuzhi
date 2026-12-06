"use client";

import { useState } from "react";
import type { CategorySchema, Product } from "@/types/catalog";
import { formatSpecValue } from "@/lib/format";

interface ProductVisualCardProps {
  product: Product;
  schema: CategorySchema;
  variant?: "card" | "hero";
}

export function ProductVisualCard({
  product,
  schema,
  variant = "card",
}: ProductVisualCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(product.image) && !imgFailed;

  const altText =
    product.imageAlt || `${product.brand} ${product.model} ${schema.name} 商品圖`;

  if (showImage && product.image) {
    return (
      <div
        className={`relative overflow-hidden rounded-xl border border-slate-100 bg-white flex items-center justify-center ${
          variant === "hero" ? "h-48 sm:h-56 p-4" : "h-32 p-3"
        }`}
      >
        <img
          src={product.image}
          alt={altText}
          width={variant === "hero" ? 360 : 240}
          height={variant === "hero" ? 220 : 128}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="max-h-full max-w-full object-contain"
        />
      </div>
    );
  }

  // 無官方圖檔時，自動渲染具品類辨識度的「結構化規格視覺預覽卡」
  const fieldMap = new Map(schema.fields.map((f) => [f.id, f]));
  const highlights = schema.cardSpecIds
    .slice(0, 3)
    .map((id) => {
      const f = fieldMap.get(id);
      if (!f) return null;
      const val = product.specs[id];
      if (val === null || val === undefined || val === "") return null;
      return {
        label: f.label,
        value: formatSpecValue(val, f),
      };
    })
    .filter((x): x is { label: string; value: string } => Boolean(x));

  const isMonitor = schema.categoryId === "monitors" || schema.categoryId === "tvs";
  const isDehumidifier = schema.categoryId === "dehumidifiers";

  const gradientBg = isMonitor
    ? "from-slate-900 via-slate-800 to-brand-900 text-white"
    : isDehumidifier
    ? "from-sky-50 via-brand-50/70 to-white text-slate-900"
    : "from-slate-50 via-brand-50/40 to-white text-slate-900";

  const subTextClass = isMonitor ? "text-slate-300" : "text-slate-500";
  const badgeClass = isMonitor
    ? "bg-white/10 text-blue-200 border border-white/15"
    : "bg-white text-brand-700 border border-brand-100 shadow-sm";

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-slate-200/80 bg-gradient-to-br ${gradientBg} ${
        variant === "hero" ? "p-5" : "px-3.5 py-3"
      }`}
      aria-label={`${product.brand} ${product.model} 核心規格視覺預覽`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-[10px] font-bold uppercase tracking-wider ${subTextClass}`}
        >
          {product.brand.split(" ")[0]} · {schema.name}
        </span>
        {product.releaseYear && (
          <span
            className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${badgeClass}`}
          >
            {product.releaseYear}
          </span>
        )}
      </div>

      {/* 視覺化機型主視覺區 */}
      <div className="mt-2 flex items-baseline justify-between gap-3">
        <span
          className={`truncate font-mono font-extrabold tracking-tight ${
            variant === "hero" ? "text-xl sm:text-2xl" : "text-sm"
          }`}
        >
          {product.model}
        </span>
        {isMonitor && typeof product.specs.screen_size_inch === "number" && (
          <span className="shrink-0 rounded bg-brand-500/25 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-200">
            {product.specs.screen_size_inch}&quot;
          </span>
        )}
        {isDehumidifier && typeof product.specs.daily_capacity_l === "number" && (
          <span className="shrink-0 rounded bg-brand-600 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
            {product.specs.daily_capacity_l}L/日
          </span>
        )}
      </div>

      {highlights.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {highlights.map((h) => (
            <span
              key={h.label}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${badgeClass}`}
            >
              <span className="opacity-70">{h.label}</span>
              <span className="font-mono font-bold">{h.value}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
