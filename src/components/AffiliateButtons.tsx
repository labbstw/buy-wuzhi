"use client";

import { ExternalLink } from "lucide-react";
import {
  AFFILIATE_CONFIG,
  resolveAffiliateUrl,
  type AffiliatePlatform,
} from "@config/affiliate";
import type { Product } from "@/types/catalog";
import { trackAffiliateClick } from "@/lib/analytics";

const PLATFORMS: AffiliatePlatform[] = [
  "shopee",
  "momo",
  "pchome",
  "coupang",
  "official",
];

// 靜態完整 Tailwind 標準高對比 class 對照表（搭配 tailwind.config.ts safelist 雙重保護）
const PLATFORM_BUTTON_CLASSES: Record<AffiliatePlatform, string> = {
  shopee:
    "bg-orange-600 hover:bg-orange-700 text-white border border-orange-700 focus-visible:ring-orange-600",
  momo:
    "bg-pink-600 hover:bg-pink-700 text-white border border-pink-700 focus-visible:ring-pink-600",
  pchome:
    "bg-red-600 hover:bg-red-700 text-white border border-red-700 focus-visible:ring-red-600",
  coupang:
    "bg-blue-600 hover:bg-blue-700 text-white border border-blue-700 focus-visible:ring-blue-600",
  official:
    "bg-slate-900 hover:bg-slate-800 text-white border border-slate-900 focus-visible:ring-slate-900",
};

export function AffiliateButtons({
  product,
  sourcePage = "product_detail",
}: {
  product: Product;
  sourcePage?: "product_detail" | "vs_compare";
}) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
      {PLATFORMS.map((platform) => {
        const cfg = AFFILIATE_CONFIG[platform];
        const { url, isDirectLink } = resolveAffiliateUrl(product, platform);
        const colorClasses = PLATFORM_BUTTON_CLASSES[platform];
        const referralUrl = cfg.referralUrl;

        const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
          trackAffiliateClick({
            categoryId: product.categoryId,
            productId: product.id,
            brand: product.brand,
            model: product.model,
            platform,
            sourcePage,
          });

          // 先透過推廣連結開啟新分頁寫入聯盟追蹤，短暫停留後同一分頁自動跳轉至該商品查價頁
          if (referralUrl) {
            const popup = window.open(referralUrl, "_blank");
            if (popup) {
              e.preventDefault();
              window.setTimeout(() => {
                try {
                  if (!popup.closed) {
                    popup.location.href = url;
                  }
                } catch {
                  // 若瀏覽器限制後續跳轉，仍保有推廣連結頁面可直接使用
                }
              }, 1600);
            }
          }
        };

        return (
          <a
            key={platform}
            href={referralUrl || url}
            target="_blank"
            rel={
              platform === "official"
                ? "noopener noreferrer"
                : "sponsored noopener noreferrer"
            }
            onClick={handleClick}
            className={`group flex flex-col items-center justify-center rounded-xl px-3.5 py-3 text-center shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${colorClasses}`}
          >
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
              {cfg.ctaText}
              <ExternalLink className="h-3.5 w-3.5 text-white/90 transition group-hover:translate-x-0.5" />
            </span>
            <span className="mt-0.5 text-[11px] font-medium text-white/90">
              {isDirectLink ? "專屬直達" : "搜尋此型號"}
            </span>
          </a>
        );
      })}
    </div>
  );
}
