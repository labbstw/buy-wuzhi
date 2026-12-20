import type { Product } from "@/types/catalog";

export type AffiliatePlatform = "shopee" | "momo" | "pchome" | "coupang" | "official";

export interface AffiliatePlatformConfig {
  id: AffiliatePlatform;
  label: string;
  ctaText: string;
  accentClass: string;
  /** 聯盟行銷推廣跳板連結（點擊後先通過推廣連結寫入追蹤，再自動進入商品查價頁） */
  referralUrl?: string;
  /** 聯盟行銷追蹤參數（日後填入實際 ID 即可全站自動帶入） */
  trackingParams: Record<string, string>;
  /** 當商品尚未填入專屬導購連結時，自動組合型號搜尋網址 */
  buildSearchUrl: (keyword: string) => string;
}

export const AFFILIATE_CONFIG: Record<
  AffiliatePlatform,
  AffiliatePlatformConfig
> = {
  shopee: {
    id: "shopee",
    label: "蝦皮購物",
    ctaText: "前往蝦皮查價",
    accentClass: "bg-[#ee4d2d] hover:bg-[#d73d1f] text-white",
    referralUrl: "https://s.shopee.tw/60U5ZMx5RB",
    trackingParams: {
      utm_source: "buywuzhi",
      utm_medium: "affiliate",
    },
    buildSearchUrl: (keyword) =>
      `https://shopee.tw/search?keyword=${encodeURIComponent(keyword)}`,
  },
  momo: {
    id: "momo",
    label: "momo 購物網",
    ctaText: "前往 momo",
    accentClass: "bg-[#d6006e] hover:bg-[#b5005d] text-white",
    referralUrl: "https://s.momoshop.com.tw/s/QWbbbJx5",
    trackingParams: {
      utm_source: "buywuzhi",
      utm_medium: "affiliate",
    },
    buildSearchUrl: (keyword) =>
      `https://www.momoshop.com.tw/search/searchShop.jsp?keyword=${encodeURIComponent(keyword)}`,
  },
  pchome: {
    id: "pchome",
    label: "PChome 24h",
    ctaText: "前往 PChome",
    accentClass: "bg-[#d9232e] hover:bg-[#b81b25] text-white",
    trackingParams: {
      utm_source: "buywuzhi",
      utm_medium: "affiliate",
    },
    buildSearchUrl: (keyword) =>
      `https://24h.pchome.com.tw/search/?q=${encodeURIComponent(keyword)}`,
  },
  coupang: {
    id: "coupang",
    label: "酷澎 Coupang",
    ctaText: "前往酷澎查價",
    accentClass: "bg-[#0074e9] hover:bg-[#005bb8] text-white",
    referralUrl: "https://coupa.ng/cr4sxC",
    trackingParams: {
      utm_source: "buywuzhi",
      utm_medium: "affiliate",
    },
    buildSearchUrl: (keyword) =>
      `https://www.tw.coupang.com/search?q=${encodeURIComponent(keyword)}`,
  },
  official: {
    id: "official",
    label: "品牌官網",
    ctaText: "品牌官網",
    accentClass: "bg-slate-900 hover:bg-slate-800 text-white",
    trackingParams: {},
    buildSearchUrl: (keyword) =>
      `https://www.google.com/search?q=${encodeURIComponent(keyword + " 台灣官網 規格")}`,
  },
};

function appendTrackingParams(
  rawUrl: string,
  params: Record<string, string>
): string {
  const entries = Object.entries(params).filter(([, v]) => Boolean(v));
  if (entries.length === 0) return rawUrl;
  try {
    const url = new URL(rawUrl);
    for (const [k, v] of entries) {
      if (!url.searchParams.has(k)) {
        url.searchParams.set(k, v);
      }
    }
    return url.toString();
  } catch {
    return rawUrl;
  }
}

export function resolveAffiliateUrl(
  product: Pick<Product, "brand" | "model" | "links">,
  platform: AffiliatePlatform
): { url: string; isDirectLink: boolean } {
  const cfg = AFFILIATE_CONFIG[platform];
  const direct = product.links?.[platform];
  if (direct && direct.trim().length > 0) {
    return {
      url: appendTrackingParams(direct.trim(), cfg.trackingParams),
      isDirectLink: true,
    };
  }
  const searchKeyword = `${product.brand.split(" ")[0]} ${product.model}`.trim();
  return {
    url: appendTrackingParams(cfg.buildSearchUrl(searchKeyword), cfg.trackingParams),
    isDirectLink: false,
  };
}
