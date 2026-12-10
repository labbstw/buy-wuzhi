"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Loader2,
  MinusCircle,
  Plus,
  Scale,
  Share2,
  Trophy,
  X,
} from "lucide-react";
import type { CategorySchema, Product, SchemaField } from "@/types/catalog";
import {
  findBestProductIds,
  formatCurrencyTwd,
  formatSpecValue,
} from "@/lib/format";
import { useCompare } from "./CompareContext";

export interface CompareCategoryOption {
  id: string;
  name: string;
  shortName: string;
  group?: string;
  productCount: number;
}

interface CategoryBundle {
  schema: CategorySchema;
  products: Product[];
}

export function CompareView({
  categories,
}: {
  categories: CompareCategoryOption[];
}) {
  const { items: ctxItems, activeCategoryId: ctxCategoryId } = useCompare();

  const validCatIds = useMemo(
    () => new Set(categories.map((c) => c.id)),
    [categories]
  );

  const [categoryId, setCategoryId] = useState<string>(
    categories[0]?.id ?? "dehumidifiers"
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bundle, setBundle] = useState<CategoryBundle | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [copied, setCopied] = useState(false);

  const cacheRef = useRef<Map<string, CategoryBundle>>(new Map());
  const pendingUrlIdsRef = useRef<string[] | null>(null);
  const hydratedRef = useRef(false);

  // Client 掛載時讀取 URL Query 或跨頁比較清單（不依賴 useSearchParams，保留靜態 H1 與 <50KB HTML）
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const urlCat = sp.get("category");
    const urlIds = sp.get("ids");

    let nextCat = categories[0]?.id ?? "dehumidifiers";
    if (urlCat && validCatIds.has(urlCat)) {
      nextCat = urlCat;
      if (urlIds) {
        pendingUrlIdsRef.current = urlIds.split(",").filter(Boolean).slice(0, 4);
      }
    } else if (ctxCategoryId && validCatIds.has(ctxCategoryId)) {
      nextCat = ctxCategoryId;
      if (ctxItems.length > 0) {
        pendingUrlIdsRef.current = ctxItems.map((i) => i.id).slice(0, 4);
      }
    }
    hydratedRef.current = true;
    setCategoryId(nextCat);
  }, [categories, validCatIds, ctxCategoryId, ctxItems]);

  // 依目前選中品類動態載入精簡 JSON（/data/categories/[slug].json）
  useEffect(() => {
    if (!categoryId) return;
    let cancelled = false;

    const applyBundle = (data: CategoryBundle) => {
      setBundle(data);
      setLoading(false);
      const validSet = new Set(data.products.map((p) => p.id));
      if (pendingUrlIdsRef.current) {
        const matched = pendingUrlIdsRef.current
          .filter((id) => validSet.has(id))
          .slice(0, 4);
        pendingUrlIdsRef.current = null;
        if (matched.length > 0) {
          setSelectedIds(matched);
          return;
        }
      }
      setSelectedIds(data.products.slice(0, 3).map((p) => p.id));
    };

    const cached = cacheRef.current.get(categoryId);
    if (cached) {
      applyBundle(cached);
      return;
    }

    setLoading(true);
    fetch(`/data/categories/${encodeURIComponent(categoryId)}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<CategoryBundle>;
      })
      .then((data) => {
        cacheRef.current.set(categoryId, data);
        if (!cancelled) applyBundle(data);
      })
      .catch(() => {
        if (!cancelled) {
          setBundle(null);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [categoryId]);

  // 同步 URL Query 方便分享比較表
  useEffect(() => {
    if (!hydratedRef.current || !categoryId || selectedIds.length === 0) return;
    const params = new URLSearchParams();
    params.set("category", categoryId);
    params.set("ids", selectedIds.join(","));
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}?${params.toString()}`
    );
  }, [categoryId, selectedIds]);

  const schema = bundle?.schema ?? null;
  const allInCat = bundle?.products ?? [];

  const comparedProducts = useMemo(() => {
    const map = new Map(allInCat.map((p) => [p.id, p]));
    return selectedIds
      .map((id) => map.get(id))
      .filter((p): p is Product => Boolean(p));
  }, [allInCat, selectedIds]);

  const availableToAdd = useMemo(
    () => allInCat.filter((p) => !selectedIds.includes(p.id)),
    [allInCat, selectedIds]
  );

  const handleCategoryChange = (nextCat: string) => {
    pendingUrlIdsRef.current = null;
    setCategoryId(nextCat);
  };

  const removeProduct = (id: string) => {
    setSelectedIds((prev) => prev.filter((x) => x !== id));
  };

  const addProduct = (id: string) => {
    if (!id) return;
    setSelectedIds((prev) => {
      if (prev.includes(id) || prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const copyCompareUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const bestPriceIds = findBestProductIds(
    comparedProducts,
    (p) => p.msrp_twd,
    "lower"
  );

  const isFieldDifferent = (field: SchemaField): boolean => {
    if (comparedProducts.length < 2) return true;
    const formatted = comparedProducts.map((p) =>
      formatSpecValue(p.specs[field.id], field)
    );
    return !formatted.every((v) => v === formatted[0]);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* 標題與控制列（靜態 HTML 直接渲染 H1） */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link href="/" className="hover:text-brand-600">
              首頁
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-800">跨商品規格比較器</span>
          </div>
          <h1 className="mt-2 flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            <Scale className="h-7 w-7 text-brand-600" />
            跨商品並排規格比較器
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            最多同時比較 4 款同品類商品，系統將自動標示各數值欄位的最佳表現。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm">
            <span className="text-slate-600">品類</span>
            <select
              value={categoryId}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="bg-transparent pr-1 font-bold text-slate-900 outline-none"
              aria-label="切換比較品類"
            >
              {["行動穿戴", "電腦周邊", "影音攝影", "生活家電", "廚房家電"].map((grp) => {
                const list = categories.filter((c) => (c.group || "生活家電") === grp);
                if (list.length === 0) return null;
                return (
                  <optgroup key={grp} label={grp}>
                    {list.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}（{cat.productCount}）
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm">
            <input
              type="checkbox"
              checked={onlyDifferences}
              onChange={(e) => setOnlyDifferences(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            僅顯示差異欄位
          </label>

          <button
            type="button"
            onClick={copyCompareUrl}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:border-brand-300 hover:text-brand-700"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                已複製比較網址
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                分享比較表
              </>
            )}
          </button>
        </div>
      </div>

      {/* 新增比較型號工具列 */}
      {!loading && selectedIds.length < 4 && availableToAdd.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <Plus className="h-4 w-4 text-brand-600" />
            新增比較型號（{selectedIds.length}/4）：
          </span>
          <select
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) {
                addProduct(e.target.value);
                e.target.value = "";
              }
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-brand-500"
            aria-label="選擇要加入比較的型號"
          >
            <option value="">＋ 選擇同品類型號加入比較...</option>
            {availableToAdd.map((p) => (
              <option key={p.id} value={p.id}>
                {p.brand} {p.model}（{formatCurrencyTwd(p.msrp_twd)}）
              </option>
            ))}
          </select>
        </div>
      )}

      {loading ? (
        <div className="mt-8 flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-16 text-sm font-medium text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
          正在載入該品類規格資料...
        </div>
      ) : !schema || comparedProducts.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 py-16 text-center">
          <p className="text-sm font-semibold text-slate-700">
            尚未選擇要比較的商品
          </p>
          <Link
            href={`/category/${categoryId}/`}
            className="mt-4 inline-flex items-center rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            前往 {schema?.name || "商品列表"} 挑選型號
          </Link>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90">
                <th className="sticky left-0 z-10 w-48 bg-slate-50/95 p-4 align-bottom text-xs font-bold text-slate-600 shadow-[1px_0_0_0_#e2e8f0]">
                  規格項目
                </th>
                {comparedProducts.map((product) => (
                  <th
                    key={product.id}
                    className="min-w-[180px] p-4 align-top"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold text-brand-700">
                          {product.brand}
                        </span>
                        <Link
                          href={`/product/${product.categoryId}/${product.id}/`}
                          className="mt-0.5 block text-base font-extrabold text-slate-900 hover:text-brand-600"
                        >
                          {product.model}
                        </Link>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeProduct(product.id)}
                        className="rounded-lg p-1 text-slate-600 hover:bg-slate-200 hover:text-slate-700"
                        aria-label={`移除 ${product.model}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-[11px] font-normal leading-relaxed text-slate-600">
                      {product.tagline}
                    </p>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 text-sm">
              <tr className="bg-brand-50/30">
                <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3.5 text-xs font-bold text-slate-800 shadow-[1px_0_0_0_#e2e8f0]">
                  官方參考定價
                  <span className="block text-[11px] font-normal text-slate-600">
                    實際優惠以通路為準
                  </span>
                </th>
                {comparedProducts.map((p) => {
                  const isBest = bestPriceIds.has(p.id);
                  return (
                    <td key={p.id} className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`font-mono text-base font-extrabold ${
                            isBest ? "text-emerald-700" : "text-slate-900"
                          }`}
                        >
                          {formatCurrencyTwd(p.msrp_twd)}
                        </span>
                        {isBest && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                            <Trophy className="h-3 w-3" />
                            定價最低
                          </span>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>

              {schema.groups.map((group) => {
                const groupFields = schema.fields.filter(
                  (f) => f.group === group.id
                );
                const visibleFields = onlyDifferences
                  ? groupFields.filter(isFieldDifferent)
                  : groupFields;

                if (visibleFields.length === 0) return null;

                return (
                  <GroupRows
                    key={group.id}
                    groupLabel={group.label}
                    fields={visibleFields}
                    products={comparedProducts}
                  />
                );
              })}

              <tr className="bg-slate-50/70">
                <th className="sticky left-0 z-10 bg-slate-50 px-4 py-4 text-xs font-bold text-slate-600 shadow-[1px_0_0_0_#e2e8f0]">
                  詳細評析與查價
                </th>
                {comparedProducts.map((p) => (
                  <td key={p.id} className="px-4 py-4">
                    <Link
                      href={`/product/${p.categoryId}/${p.id}/`}
                      className="inline-flex w-full items-center justify-center rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-brand-600"
                    >
                      查看完整詳情與通路連結
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function GroupRows({
  groupLabel,
  fields,
  products,
}: {
  groupLabel: string;
  fields: SchemaField[];
  products: Product[];
}) {
  return (
    <>
      <tr className="bg-slate-100/80">
        <td
          colSpan={products.length + 1}
          className="px-4 py-2 text-xs font-extrabold tracking-wide text-slate-700"
        >
          {groupLabel}
        </td>
      </tr>

      {fields.map((field) => {
        const bestIds =
          field.type === "number" && field.betterDirection
            ? findBestProductIds(
                products,
                (p) => {
                  const v = p.specs[field.id];
                  return typeof v === "number" ? v : null;
                },
                field.betterDirection
              )
            : new Set<string>();

        return (
          <tr key={field.id} className="hover:bg-slate-50/60">
            <th className="sticky left-0 z-10 bg-white px-4 py-3 text-xs font-semibold text-slate-700 shadow-[1px_0_0_0_#e2e8f0]">
              {field.label}
              {field.description && (
                <span className="mt-0.5 block text-[11px] font-normal text-slate-600">
                  {field.description}
                </span>
              )}
            </th>

            {products.map((p) => {
              const rawVal = p.specs[field.id];
              const isBest = bestIds.has(p.id);

              return (
                <td
                  key={p.id}
                  className={`px-4 py-3 text-xs ${
                    isBest ? "bg-emerald-50/50" : ""
                  }`}
                >
                  {field.type === "boolean" ? (
                    rawVal === true ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        支援
                      </span>
                    ) : rawVal === false ? (
                      <span className="inline-flex items-center gap-1 text-slate-600">
                        <MinusCircle className="h-4 w-4" />
                        未支援
                      </span>
                    ) : (
                      <span className="text-slate-600">未標示</span>
                    )
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`font-medium ${
                          field.type === "number" ? "font-mono" : ""
                        } ${
                          isBest
                            ? "font-bold text-emerald-800"
                            : "text-slate-800"
                        }`}
                      >
                        {formatSpecValue(rawVal, field)}
                      </span>
                      {isBest && (
                        <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[11px] font-bold text-emerald-800">
                          最佳
                        </span>
                      )}
                    </div>
                  )}
                </td>
              );
            })}
          </tr>
        );
      })}
    </>
  );
}
