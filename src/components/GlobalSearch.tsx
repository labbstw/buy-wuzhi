"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Loader2, Search, X } from "lucide-react";
import { formatCurrencyTwd } from "@/lib/format";

export interface SearchableProduct {
  id: string;
  categoryId: string;
  categoryName: string;
  brand: string;
  model: string;
  name: string;
  tagline: string;
  msrp_twd: number | null;
}

type IndexStatus = "idle" | "loading" | "ready" | "error";

export function GlobalSearch({ totalCount }: { totalCount: number }) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [products, setProducts] = useState<SearchableProduct[]>([]);
  const [status, setStatus] = useState<IndexStatus>("idle");

  const ensureIndexLoaded = useCallback(async () => {
    if (status === "loading" || status === "ready") return;
    setStatus("loading");
    try {
      const res = await fetch("/search-index.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as SearchableProduct[];
      setProducts(Array.isArray(data) ? data : []);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [status]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || status !== "ready") return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    return products
      .filter((p) => {
        const haystack =
          `${p.brand} ${p.model} ${p.name} ${p.tagline} ${p.categoryName}`.toLowerCase();
        return tokens.every((t) => haystack.includes(t));
      })
      .slice(0, 10);
  }, [products, query, status]);

  const showDropdown = focused && query.trim().length > 0;

  return (
    <div className="relative mx-auto w-full max-w-2xl">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-4 h-5 w-5 text-slate-600" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (status === "idle" || status === "error") {
              void ensureIndexLoaded();
            }
          }}
          onFocus={() => {
            setFocused(true);
            if (status === "idle" || status === "error") {
              void ensureIndexLoaded();
            }
          }}
          onBlur={() => setTimeout(() => setFocused(false), 200)}
          placeholder={`搜尋全站 ${totalCount} 款品牌、型號或關鍵字（例如：F-Y20JH、QD-OLED、Dell、變頻）...`}
          className="w-full rounded-2xl border border-slate-200 bg-white py-3.5 pl-12 pr-11 text-sm text-slate-900 shadow-lg shadow-slate-900/5 outline-none transition placeholder:text-slate-500 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 sm:text-base"
          aria-label="全站型號即時搜尋"
        />
        {status === "loading" ? (
          <Loader2 className="absolute right-3.5 h-4 w-4 animate-spin text-brand-600" />
        ) : (
          query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-3.5 rounded-lg p-1 text-slate-600 hover:bg-slate-100 hover:text-slate-700"
              aria-label="清除搜尋"
            >
              <X className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {showDropdown && (
        <div className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/10">
          {status === "loading" ? (
            <div className="flex items-center justify-center gap-2 px-5 py-6 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
              <span>正在載入全站 {totalCount} 款型號索引，載入後將自動顯示結果...</span>
            </div>
          ) : status === "error" ? (
            <div className="px-5 py-6 text-center text-sm text-rose-600">
              搜尋索引載入暫時失敗，請點擊搜尋框重試。
            </div>
          ) : results.length === 0 ? (
            <div className="px-5 py-6 text-center text-sm text-slate-500">
              找不到符合「<span className="font-semibold text-slate-800">{query}</span>」的型號，試試品牌名或品類頁篩選。
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {results.map((item) => (
                <li key={`${item.categoryId}-${item.id}`}>
                  <Link
                    href={`/product/${item.categoryId}/${item.id}/`}
                    className="flex items-center justify-between gap-4 px-4 py-3 transition hover:bg-brand-50/60"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
                          {item.categoryName}
                        </span>
                        <span className="truncate text-sm font-bold text-slate-900">
                          {item.brand} {item.model}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {item.tagline}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-right">
                      <span className="font-mono text-xs font-semibold text-brand-700 sm:text-sm">
                        {formatCurrencyTwd(item.msrp_twd)}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-slate-600" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
