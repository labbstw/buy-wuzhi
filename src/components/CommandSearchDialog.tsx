"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Loader2, Search, X } from "lucide-react";
import { formatCurrencyTwd } from "@/lib/format";
import type { SearchableProduct } from "./GlobalSearch";

type IndexStatus = "idle" | "loading" | "ready" | "error";

export function CommandSearchDialog({
  categoryCount,
  totalCount,
}: {
  categoryCount: number;
  totalCount: number;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<SearchableProduct[]>([]);
  const [status, setStatus] = useState<IndexStatus>("idle");
  const [activeIdx, setActiveIdx] = useState(0);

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

  const openModal = useCallback(() => {
    void ensureIndexLoaded();
    const dlg = dialogRef.current;
    if (dlg && !dlg.open) {
      dlg.showModal();
      setActiveIdx(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [ensureIndexLoaded]);

  const closeModal = useCallback(() => {
    const dlg = dialogRef.current;
    if (dlg && dlg.open) {
      dlg.close();
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openModal();
      } else if (
        e.key === "/" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !(
          document.activeElement instanceof HTMLInputElement ||
          document.activeElement instanceof HTMLTextAreaElement ||
          document.activeElement instanceof HTMLSelectElement
        )
      ) {
        e.preventDefault();
        openModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openModal]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || status !== "ready") return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    return products
      .filter((p) => {
        const hay =
          `${p.brand} ${p.model} ${p.name} ${p.tagline} ${p.categoryName}`.toLowerCase();
        return tokens.every((t) => hay.includes(t));
      })
      .slice(0, 10);
  }, [products, query, status]);

  useEffect(() => {
    setActiveIdx(0);
  }, [results.length]);

  const navigateTo = (item: SearchableProduct) => {
    closeModal();
    setQuery("");
    router.push(`/product/${item.categoryId}/${item.id}/`);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = results[activeIdx] ?? results[0];
      if (target) navigateTo(target);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:bg-white hover:text-slate-900"
        aria-label="全站快速搜尋 (Ctrl+K)"
      >
        <Search className="h-3.5 w-3.5 text-slate-400" />
        <span className="hidden sm:inline">搜尋型號...</span>
        <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-400 md:inline">
          Ctrl K
        </kbd>
      </button>

      <dialog
        ref={dialogRef}
        onClick={(e) => {
          if (e.target === dialogRef.current) closeModal();
        }}
        className="modern-dialog m-auto mt-16 w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
        aria-label="全站 3C 型號快速搜尋"
      >
        <div className="flex items-center border-b border-slate-100 px-4 py-3">
          <Search className="h-5 w-5 shrink-0 text-brand-600" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (status === "idle" || status === "error") {
                void ensureIndexLoaded();
              }
            }}
            onKeyDown={handleInputKeyDown}
            placeholder={`輸入品牌或型號（共 ${categoryCount} 大品類、${totalCount} 款商品）...`}
            className="w-full bg-transparent px-3 py-1 text-sm text-slate-900 outline-none placeholder:text-slate-400"
          />
          {status === "loading" && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-brand-600" />
          )}
          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="關閉搜尋視窗"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto overscroll-contain">
          {query.trim().length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-slate-500">
              <p className="font-semibold text-slate-700">
                輸入關鍵字即時搜尋全站 {categoryCount} 大 3C 品類（共 {totalCount} 款商品）
              </p>
              <p className="mt-1.5 text-slate-400">
                支援方向鍵 ↑↓ 選擇、Enter 直達詳情頁、ESC 關閉
              </p>
            </div>
          ) : status === "loading" ? (
            <div className="flex items-center justify-center gap-2 px-5 py-8 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
              <span>正在載入全站索引，載入完成將自動顯示結果...</span>
            </div>
          ) : status === "error" ? (
            <div className="px-5 py-8 text-center text-sm text-rose-600">
              索引載入失敗，請關閉重試。
            </div>
          ) : results.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-500">
              找不到符合「<span className="font-bold text-slate-800">{query}</span>」的商品。
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {results.map((item, idx) => (
                <li key={`${item.categoryId}-${item.id}`}>
                  <button
                    type="button"
                    onClick={() => navigateTo(item)}
                    onMouseEnter={() => setActiveIdx(idx)}
                    className={`flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition ${
                      idx === activeIdx ? "bg-brand-50/80" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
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
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-xs font-bold text-brand-700">
                        {formatCurrencyTwd(item.msrp_twd)}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-slate-400" />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </dialog>
    </>
  );
}
