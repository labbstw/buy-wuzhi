import { ExternalLink } from "lucide-react";
import {
  AFFILIATE_CONFIG,
  resolveAffiliateUrl,
  type AffiliatePlatform,
} from "@config/affiliate";
import type { Product } from "@/types/catalog";

const PLATFORMS: AffiliatePlatform[] = [
  "shopee",
  "momo",
  "pchome",
  "coupang",
  "official",
];

export function AffiliateButtons({ product }: { product: Product }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
      {PLATFORMS.map((platform) => {
        const cfg = AFFILIATE_CONFIG[platform];
        const { url, isDirectLink } = resolveAffiliateUrl(product, platform);
        return (
          <a
            key={platform}
            href={url}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className={`group flex flex-col items-center justify-center rounded-xl px-3.5 py-3 text-center shadow-sm transition ${cfg.accentClass}`}
          >
            <span className="inline-flex items-center gap-1.5 text-sm font-bold">
              {cfg.ctaText}
              <ExternalLink className="h-3.5 w-3.5 opacity-80 transition group-hover:translate-x-0.5" />
            </span>
            <span className="mt-0.5 text-[11px] opacity-85">
              {isDirectLink ? "專屬直達" : "搜尋此型號"}
            </span>
          </a>
        );
      })}
    </div>
  );
}
