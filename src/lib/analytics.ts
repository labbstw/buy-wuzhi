"use client";

import type { AffiliatePlatform } from "@config/affiliate";

export interface AffiliateClickPayload {
  categoryId: string;
  productId: string;
  brand: string;
  model: string;
  platform: AffiliatePlatform;
  sourcePage: "product_detail" | "vs_compare" | "mobile_sticky_bar";
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export function trackAffiliateClick(payload: AffiliateClickPayload): void {
  if (typeof window === "undefined") return;

  // 1. GA4 custom event hook (if gtag is loaded)
  if (typeof window.gtag === "function") {
    if (payload.platform !== "official") {
      window.gtag("event", "outbound_click", {
        merchant: payload.platform,
        category: payload.categoryId,
        product_id: payload.productId,
        brand: payload.brand,
        model: payload.model,
        source_page: payload.sourcePage,
      });
    }
    window.gtag("event", "affiliate_click", {
      category_id: payload.categoryId,
      product_id: payload.productId,
      brand: payload.brand,
      model: payload.model,
      platform: payload.platform,
      source_page: payload.sourcePage,
    });
  }

  // 2. Standard DOM CustomEvent for Cloudflare Web Analytics / GTM listeners
  window.dispatchEvent(
    new CustomEvent("buywho:affiliate_click", { detail: payload })
  );
}
