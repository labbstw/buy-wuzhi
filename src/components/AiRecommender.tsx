"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Link2,
  Loader2,
  Scale,
  SlidersHorizontal,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import {
  getCategoryAiPresets,
  HOME_AI_PRESETS,
  runRuleBasedRecommend,
  type AiAppliedFilters,
  type AiCatalogItem,
  type AiPresetScenario,
  type AiRecommendResponse,
} from "@/lib/ai-recommender";
import { formatCurrencyTwd } from "@/lib/format";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          theme?: "light" | "dark" | "auto";
          size?: "normal" | "compact";
          callback: (token: string) => void;
          "expired-callback"?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
    };
  }
}

const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";
const MAX_QUERY_LEN = 150;

let cachedCatalogPromise: Promise<AiCatalogItem[]> | null = null;

function loadAiCatalog(): Promise<AiCatalogItem[]> {
  if (!cachedCatalogPromise) {
    cachedCatalogPromise = fetch("/ai-catalog.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<AiCatalogItem[]>;
      })
      .catch((err) => {
        cachedCatalogPromise = null;
        throw err;
      });
  }
  return cachedCatalogPromise;
}

interface AiRecommenderProps {
  mode: "home" | "category";
  categoryId?: string;
  categoryName?: string;
  onApplyFilters?: (applied: AiAppliedFilters) => void;
}

export function AiRecommender({
  mode,
  categoryId,
  categoryName,
  onApplyFilters,
}: AiRecommenderProps) {
  const [expanded, setExpanded] = useState(true);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiRecommendResponse | null>(null);
  const [appliedNotice, setAppliedNotice] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  const [turnstileToken, setTurnstileToken] = useState<string>("");
  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetId = useRef<string | null>(null);
  const lastQueryRef = useRef<string>("");
  const shownIdsRef = useRef<string[]>([]);

  const presets: AiPresetScenario[] =
    mode === "home"
      ? HOME_AI_PRESETS
      : getCategoryAiPresets(categoryId || "");

  // 首頁支援透過 ?bundle=id1,id2,id3 直接還原別人分享的 AI 推薦組合
  useEffect(() => {
    if (mode !== "home") return;
    const sp = new URLSearchParams(window.location.search);
    const rawBundle = sp.get("bundle");
    if (!rawBundle) return;
    const ids = rawBundle
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    if (ids.length === 0) return;

    let cancelled = false;
    setLoading(true);
    loadAiCatalog()
      .then((catalog) => {
        if (cancelled) return;
        const map = new Map(catalog.map((c) => [c.id, c]));
        const matched = ids
          .map((id) => map.get(id))
          .filter((item): item is AiCatalogItem => Boolean(item));
        if (matched.length === 0) return;
        const total = matched.reduce((sum, p) => sum + (p.msrp_twd ?? 0), 0);
        setResult({
          summary: `已還原分享的 ${matched.length} 款跨品類精選組合，合計參考定價 ${formatCurrencyTwd(
            total
          )}。`,
          totalPriceTwd: total,
          recommendations: matched.map((p) => ({
            category: p.categoryId,
            id: p.id,
            reason: p.tagline,
            product: p,
          })),
          source: "preset_cache",
        });
      })
      .catch(() => {
        // ignore invalid bundle
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mode]);

  // 僅在設定 NEXT_PUBLIC_TURNSTILE_SITE_KEY 時按需載入 Turnstile
  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !expanded) return;

    const mountWidget = () => {
      if (!window.turnstile || !turnstileRef.current || turnstileWidgetId.current) {
        return;
      }
      turnstileWidgetId.current = window.turnstile.render(turnstileRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: "light",
        size: "compact",
        callback: (token) => setTurnstileToken(token),
        "expired-callback": () => setTurnstileToken(""),
      });
    };

    if (window.turnstile) {
      mountWidget();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-turnstile="buywho"]'
    );
    if (existing) {
      existing.addEventListener("load", mountWidget);
      return () => existing.removeEventListener("load", mountWidget);
    }

    const script = document.createElement("script");
    script.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.dataset.turnstile = "buywho";
    script.addEventListener("load", mountWidget);
    document.head.appendChild(script);
    return () => script.removeEventListener("load", mountWidget);
  }, [expanded]);

  // 點擊預設「熱門情境膠囊」：0 API 成本，直接本地秒算真實站內商品（重複點擊自動排除已出現商品換新組合）
  const handlePresetClick = async (preset: AiPresetScenario) => {
    const trimmed = preset.query.trim();
    if (trimmed !== lastQueryRef.current) {
      lastQueryRef.current = trimmed;
      shownIdsRef.current = [];
    }
    setQuery(preset.query);
    setError(null);
    setAppliedNotice(false);
    setLoading(true);
    try {
      const catalog = await loadAiCatalog();
      const filtered =
        shownIdsRef.current.length > 0
          ? catalog.filter((c) => !shownIdsRef.current.includes(c.id))
          : catalog;
      const computed = runRuleBasedRecommend(
        filtered.length >= 6 ? filtered : catalog,
        {
          query: preset.query,
          mode,
          categoryId,
          source: "preset_cache",
        }
      );
      setResult(computed);
      const nextShown = Array.from(
        new Set([...shownIdsRef.current, ...computed.recommendations.map((r) => r.id)])
      );
      shownIdsRef.current =
        nextShown.length >= 18 ? computed.recommendations.map((r) => r.id) : nextShown;
    } catch {
      setError("暫時無法載入商品目錄，請稍後再試。");
    } finally {
      setLoading(false);
    }
  };

  // 使用者自訂輸入送出（或點「換一組推薦」）：呼叫 /api/ai-recommend（後端代理 Gemini + 防幻覺白名單）
  const runApiRecommend = async (trimmed: string, excludeIds: string[] = []) => {
    setError(null);
    setAppliedNotice(false);
    setLoading(true);

    try {
      const res = await fetch("/api/ai-recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: trimmed,
          mode,
          categoryId,
          excludeIds: excludeIds.length > 0 ? excludeIds : undefined,
          turnstileToken: turnstileToken || undefined,
        }),
      });

      if (res.status === 404 || res.status === 405) {
        const catalog = await loadAiCatalog();
        const filtered = excludeIds.length
          ? catalog.filter((c) => !excludeIds.includes(c.id))
          : catalog;
        setResult(
          runRuleBasedRecommend(filtered, {
            query: trimmed,
            mode,
            categoryId,
            source: "rule_fallback",
          })
        );
        return;
      }

      const data = (await res.json()) as AiRecommendResponse & { error?: string };
      if (!res.ok) {
        setError(data.error || "AI 推薦服務暫時忙碌，請改點下方熱門情境或稍後再試。");
        return;
      }

      setResult(data);
      const nextShown = Array.from(
        new Set([...shownIdsRef.current, ...data.recommendations.map((r) => r.id)])
      );
      // 最多累積排除 12 款，超過後自動重置循環，確保永遠有不同組合
      shownIdsRef.current = nextShown.length >= 12 ? data.recommendations.map((r) => r.id) : nextShown;
      if (TURNSTILE_SITE_KEY && window.turnstile && turnstileWidgetId.current) {
        window.turnstile.reset(turnstileWidgetId.current);
        setTurnstileToken("");
      }
    } catch {
      try {
        const catalog = await loadAiCatalog();
        const filtered = excludeIds.length
          ? catalog.filter((c) => !excludeIds.includes(c.id))
          : catalog;
        setResult(
          runRuleBasedRecommend(filtered, {
            query: trimmed,
            mode,
            categoryId,
            source: "rule_fallback",
          })
        );
      } catch {
        setError("連線發生異常，請稍後再試。");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setError("請先輸入您的選購需求或直接點擊下方熱門情境。");
      return;
    }
    if (trimmed.length > MAX_QUERY_LEN) {
      setError(`請將輸入控制在 ${MAX_QUERY_LEN} 字以內。`);
      return;
    }
    if (trimmed !== lastQueryRef.current) {
      lastQueryRef.current = trimmed;
      shownIdsRef.current = [];
    }
    await runApiRecommend(trimmed, shownIdsRef.current);
  };

  const hasApplicableFilters = Boolean(
    result?.appliedFilters &&
      (result.appliedFilters.priceMax ||
        result.appliedFilters.priceMin ||
        result.appliedFilters.noiseMax ||
        result.appliedFilters.pingMin ||
        (result.appliedFilters.booleans &&
          Object.values(result.appliedFilters.booleans).some(Boolean)))
  );

  const buildBundleShareUrl = () => {
    if (!result || result.recommendations.length === 0) return "";
    const ids = result.recommendations.map((r) => r.id).join(",");
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://buywho.pages.dev";
    return `${origin}/?bundle=${encodeURIComponent(ids)}`;
  };

  const handleCopyShareLink = async () => {
    const url = buildBundleShareUrl();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // ignore
    }
  };

  const handleCopyPlainText = async () => {
    if (!result || result.recommendations.length === 0) return;
    const shareUrl = buildBundleShareUrl();
    const totalLine =
      typeof result.totalPriceTwd === "number"
        ? `💰 總參考預算：${formatCurrencyTwd(result.totalPriceTwd)}${
            typeof result.budgetTwd === "number" &&
            result.budgetTwd >= result.totalPriceTwd
              ? `（預算 ${formatCurrencyTwd(result.budgetTwd)}，省下 ${formatCurrencyTwd(
                  result.budgetTwd - result.totalPriceTwd
                )}）`
              : ""
          }`
        : "";
    const itemLines = result.recommendations
      .map((rec, i) => {
        const p = rec.product;
        if (!p) return null;
        return `${i + 1}. 【${p.categoryName}】${p.brand} ${p.model}｜${formatCurrencyTwd(
          p.msrp_twd
        )}\n   亮點：${rec.reason}`;
      })
      .filter(Boolean)
      .join("\n");

    const text = [
      `【BUY物誌 AI 智慧選推薦清單】`,
      result.summary,
      totalLine,
      "",
      itemLines,
      "",
      `🔗 完整規格與查價連結：${shareUrl}`,
    ]
      .filter((line) => line !== "")
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2200);
    } catch {
      // ignore
    }
  };

  const compareUrl =
    mode === "category" && categoryId && result && result.recommendations.length >= 2
      ? `/compare/?category=${encodeURIComponent(
          categoryId
        )}&ids=${encodeURIComponent(
          result.recommendations
            .slice(0, 4)
            .map((r) => r.id)
            .join(",")
        )}`
      : null;

  return (
    <div className="rounded-2xl border border-brand-200/80 bg-gradient-to-br from-brand-50/60 via-white to-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold text-slate-900 sm:text-base">
                {mode === "home"
                  ? "AI 跨品類智慧選"
                  : `AI 條件智慧選（${categoryName || "本品類"}）`}
              </h2>
              <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-700">
                100% 站內真實型號・零幻覺
              </span>
            </div>
            <p className="text-[11px] text-slate-500 sm:text-xs">
              {mode === "home"
                ? "輸入預算與品項數（如尾牙抽獎、租屋必買），自動規劃跨品類真實商品組合。"
                : "用白話描述坪數、預算或重視功能，快速挑出最適合的站內機型並一鍵套用篩選。"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          aria-expanded={expanded}
        >
          {expanded ? (
            <>
              收合
              <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              展開
              <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>

      {expanded && (
        <div className="mt-3.5">
          <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <input
                type="text"
                maxLength={MAX_QUERY_LEN}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  mode === "home"
                    ? "例：尾牙預算 2 萬，想要購買 6 個品項，推薦適合的組合..."
                    : "例：臥室 8 坪要安靜省電、預算一萬內..."
                }
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-3.5 pr-14 text-xs text-slate-900 shadow-sm outline-none transition placeholder:text-slate-500 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 sm:text-sm"
                aria-label="輸入選購需求"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] text-slate-600">
                {query.length}/{MAX_QUERY_LEN}
              </span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-60 sm:text-sm"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  分析中...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  智慧推薦
                </>
              )}
            </button>
          </form>

          {TURNSTILE_SITE_KEY && (
            <div className="mt-2.5">
              <div ref={turnstileRef} />
            </div>
          )}

          {/* 一鍵熱門情境膠囊（0 API 成本，秒出站內真實推薦） */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500">
              熱門情境秒選：
            </span>
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={loading}
                onClick={() => handlePresetClick(preset)}
                className="rounded-full border border-brand-200 bg-white px-3 py-1 text-[11px] font-semibold text-brand-700 transition hover:border-brand-400 hover:bg-brand-50 disabled:opacity-50"
              >
                {preset.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
              {error}
            </div>
          )}

          {/* 推薦結果區塊 */}
          {result && (
            <div className="mt-4 mt-4 border-t border-brand-100 pt-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                      {result.source === "gemini"
                        ? "Gemini AI 即時推薦"
                        : result.source === "preset_cache"
                        ? "熱門情境預設組合（0 額度）"
                        : "規則引擎備援推薦"}
                    </span>
                    {mode === "home" &&
                      typeof result.totalPriceTwd === "number" && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2 py-0.5 font-mono text-[11px] font-bold text-brand-700">
                          <Wallet className="h-3 w-3" />
                          組合總價 {formatCurrencyTwd(result.totalPriceTwd)}
                          {typeof result.budgetTwd === "number" &&
                            result.budgetTwd >= result.totalPriceTwd && (
                              <span className="text-emerald-700">
                                （省下{" "}
                                {formatCurrencyTwd(
                                  result.budgetTwd - result.totalPriceTwd
                                )}
                                ）
                              </span>
                            )}
                        </span>
                      )}
                  </div>
                  <p className="text-xs font-semibold leading-relaxed text-slate-800 sm:text-sm">
                    {result.summary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="rounded-lg p-1 text-slate-600 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="關閉推薦結果"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* 推薦商品卡片網格 */}
              <div
                className={`mt-3.5 grid gap-3 ${
                  result.recommendations.length >= 3
                    ? "sm:grid-cols-2 lg:grid-cols-3"
                    : "sm:grid-cols-2"
                }`}
              >
                {result.recommendations.map((rec, idx) => {
                  const p = rec.product;
                  if (!p) return null;
                  return (
                    <div
                      key={`${rec.category}-${rec.id}`}
                      className="flex flex-col justify-between rounded-lg bg-slate-50/90 p-3.5 transition hover:border-brand-300 hover:bg-white"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[11px] font-bold text-brand-700">
                            #{idx + 1} {p.categoryName}
                          </span>
                          <span className="font-mono text-xs font-extrabold text-slate-900">
                            {formatCurrencyTwd(p.msrp_twd)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] font-semibold text-slate-500">
                          {p.brand}
                        </p>
                        <Link
                          href={`/product/${p.categoryId}/${p.id}/`}
                          className="block text-sm font-extrabold text-slate-900 hover:text-brand-600"
                        >
                          {p.model}
                        </Link>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                          {rec.reason}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2.5 text-[11px]">
                        <Link
                          href={`/product/${p.categoryId}/${p.id}/`}
                          className="inline-flex items-center gap-1 font-bold text-brand-600 hover:underline"
                        >
                          完整規格與查價
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 底部高轉換 CTA 與社群分享列 */}
              {(mode === "home" ||
                compareUrl ||
                (onApplyFilters && hasApplicableFilters)) && (
                <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-3.5">
                  {mode === "home" && result.recommendations.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={handleCopyShareLink}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2 text-xs font-bold text-brand-700 transition hover:bg-brand-100"
                      >
                        {copiedLink ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            已複製結果連結
                          </>
                        ) : (
                          <>
                            <Link2 className="h-3.5 w-3.5" />
                            複製結果連結
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyPlainText}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-brand-300 hover:text-brand-700"
                      >
                        {copiedText ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            已複製純文字清單
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            複製純文字清單（PTT / Dcard / Threads）
                          </>
                        )}
                      </button>
                    </>
                  )}

                  {compareUrl && (
                    <Link
                      href={compareUrl}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-brand-700"
                    >
                      <Scale className="h-3.5 w-3.5" />
                      將此組機型一鍵並排比較
                    </Link>
                  )}

                  {onApplyFilters && hasApplicableFilters && result.appliedFilters && (
                    <button
                      type="button"
                      onClick={() => {
                        onApplyFilters(result.appliedFilters!);
                        setAppliedNotice(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2 text-xs font-bold text-brand-700 transition hover:bg-brand-100"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      {appliedNotice
                        ? "已套用條件至下方篩選器 ✓"
                        : "套用這些條件到下方篩選器"}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
