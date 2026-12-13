"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  Check,
  Filter,
  RotateCcw,
  Scale,
  Search,
  Share2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { CategorySchema, Product, SchemaField } from "@/types/catalog";
import {
  computePriceTiers,
  formatCurrencyTwd,
  formatSpecValue,
  getNumericBounds,
  type PriceTierKey,
  type PriceTiersInfo,
} from "@/lib/format";
import { useCompare } from "./CompareContext";
import { ProductImage } from "./ProductImage";
import { AiRecommender } from "./AiRecommender";
import type { AiAppliedFilters } from "@/lib/ai-recommender";

interface RangeState {
  min?: number;
  max?: number;
}

interface FilterState {
  keyword: string;
  tier?: PriceTierKey;
  brands: string[];
  price: RangeState;
  ranges: Record<string, RangeState>;
  booleans: Record<string, boolean>;
  multiselects: Record<string, string[]>;
  sort: string;
}

function getNestedValue(product: Product, fieldPath: string): number | null {
  if (fieldPath === "msrp_twd") return product.msrp_twd;
  if (fieldPath === "releaseYear") return product.releaseYear ?? null;
  if (fieldPath.startsWith("specs.")) {
    const key = fieldPath.slice(6);
    const val = product.specs[key];
    return typeof val === "number" ? val : null;
  }
  return null;
}

function parseInitialFilters(
  searchParams: URLSearchParams,
  schema: CategorySchema
): FilterState {
  const keyword = searchParams.get("q") ?? "";
  const tierRaw = searchParams.get("tier");
  const tier: PriceTierKey | undefined =
    tierRaw === "basic" || tierRaw === "mainstream" || tierRaw === "flagship"
      ? tierRaw
      : undefined;
  const brandsRaw = searchParams.get("brand");
  const brands = brandsRaw ? brandsRaw.split(",").filter(Boolean) : [];
  const priceMin = searchParams.get("price_min");
  const priceMax = searchParams.get("price_max");
  const price: RangeState = {
    min: priceMin !== null && priceMin !== "" ? Number(priceMin) : undefined,
    max: priceMax !== null && priceMax !== "" ? Number(priceMax) : undefined,
  };

  const ranges: Record<string, RangeState> = {};
  const booleans: Record<string, boolean> = {};
  const multiselects: Record<string, string[]> = {};

  for (const field of schema.fields) {
    if (!field.filterable) continue;
    if (field.filterType === "range") {
      const minStr = searchParams.get(`${field.id}_min`);
      const maxStr = searchParams.get(`${field.id}_max`);
      const min = minStr !== null && minStr !== "" ? Number(minStr) : undefined;
      const max = maxStr !== null && maxStr !== "" ? Number(maxStr) : undefined;
      if (min !== undefined || max !== undefined) {
        ranges[field.id] = { min, max };
      }
    } else if (field.filterType === "boolean") {
      if (searchParams.get(field.id) === "true") {
        booleans[field.id] = true;
      }
    } else if (field.filterType === "multiselect") {
      const val = searchParams.get(field.id);
      if (val) {
        multiselects[field.id] = val.split(",").filter(Boolean);
      }
    }
  }

  const sort = searchParams.get("sort") ?? schema.defaultSort;

  return {
    keyword,
    tier,
    brands,
    price,
    ranges,
    booleans,
    multiselects,
    sort,
  };
}

export function CategoryExplorer({
  schema,
  products: initialProducts,
  totalProductCount,
  initialBrands,
  initialPriceBounds,
  initialFieldBounds,
  initialPriceTiers,
}: {
  schema: CategorySchema;
  products: Product[];
  totalProductCount?: number;
  initialBrands?: string[];
  initialPriceBounds?: { min: number; max: number };
  initialFieldBounds?: Record<string, { min: number; max: number }>;
  initialPriceTiers?: PriceTiersInfo | null;
}) {
  const { isSelected, toggleItem, hasVisibleBar, collapsed } = useCompare();
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const fullLoadedRef = useRef(
    !totalProductCount || initialProducts.length >= totalProductCount
  );
  const fullLoadingRef = useRef(false);

  const ensureFullProductsLoaded = () => {
    if (fullLoadedRef.current || fullLoadingRef.current) return;
    fullLoadingRef.current = true;
    fetch(`/data/categories/${encodeURIComponent(schema.categoryId)}.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { products?: Product[] } | null) => {
        if (data?.products && data.products.length > 0) {
          setProducts(data.products);
          fullLoadedRef.current = true;
        }
      })
      .catch(() => {
        // ignore
      })
      .finally(() => {
        fullLoadingRef.current = false;
      });
  };

  const priceTiers = useMemo(
    () =>
      fullLoadedRef.current
        ? computePriceTiers(products)
        : initialPriceTiers ?? computePriceTiers(products),
    [products, initialPriceTiers]
  );

  const [filters, setFilters] = useState<FilterState>(() =>
    parseInitialFilters(new URLSearchParams(), schema)
  );
  const urlHydratedRef = useRef(false);
  const INITIAL_VISIBLE = 16;
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // 於 client 掛載時從瀏覽器 URL Query 還原篩選條件（若有篩選參數立即非同步補齊完整品類資料）
  useEffect(() => {
    const syncFromUrl = () => {
      const sp = new URLSearchParams(window.location.search);
      if (sp.toString().length > 0) {
        ensureFullProductsLoaded();
      }
      setFilters(parseInitialFilters(sp, schema));
      urlHydratedRef.current = true;
    };
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, [schema]);

  // 篩選條件變動時重置顯示筆數、按需載入全量品類資料，並同步回瀏覽器 URL Query
  useEffect(() => {
    setVisibleCount(INITIAL_VISIBLE);
    if (!urlHydratedRef.current) return;
    const params = new URLSearchParams();
    if (filters.keyword.trim()) params.set("q", filters.keyword.trim());
    if (filters.tier) params.set("tier", filters.tier);
    if (filters.brands.length > 0) params.set("brand", filters.brands.join(","));
    if (filters.price.min !== undefined) params.set("price_min", String(filters.price.min));
    if (filters.price.max !== undefined) params.set("price_max", String(filters.price.max));

    for (const [k, r] of Object.entries(filters.ranges)) {
      if (r.min !== undefined) params.set(`${k}_min`, String(r.min));
      if (r.max !== undefined) params.set(`${k}_max`, String(r.max));
    }
    for (const [k, v] of Object.entries(filters.booleans)) {
      if (v) params.set(k, "true");
    }
    for (const [k, list] of Object.entries(filters.multiselects)) {
      if (list.length > 0) params.set(k, list.join(","));
    }
    if (filters.sort && filters.sort !== schema.defaultSort) {
      params.set("sort", filters.sort);
    }

    const qs = params.toString();
    if (qs.length > 0) {
      ensureFullProductsLoaded();
    }
    const newUrl = qs
      ? `${window.location.pathname}?${qs}`
      : window.location.pathname;
    window.history.replaceState(null, "", newUrl);
  }, [filters, schema.defaultSort]);

  const allBrands = useMemo(
    () =>
      fullLoadedRef.current || !initialBrands
        ? Array.from(new Set(products.map((p) => p.brand))).sort()
        : initialBrands,
    [products, initialBrands]
  );

  const priceBounds = useMemo(() => {
    if (!fullLoadedRef.current && initialPriceBounds) return initialPriceBounds;
    const prices = products
      .map((p) => p.msrp_twd)
      .filter((v): v is number => typeof v === "number");
    return prices.length > 0
      ? { min: Math.min(...prices), max: Math.max(...prices) }
      : { min: 0, max: 50000 };
  }, [products, initialPriceBounds]);

  const fieldBoundsMap = useMemo(() => {
    if (!fullLoadedRef.current && initialFieldBounds) return initialFieldBounds;
    const map: Record<string, { min: number; max: number }> = {};
    for (const field of schema.fields) {
      if (field.filterable && field.filterType === "range") {
        map[field.id] = getNumericBounds(products, field.id);
      }
    }
    return map;
  }, [schema.fields, products, initialFieldBounds]);

  const fieldMap = useMemo(
    () => new Map(schema.fields.map((f) => [f.id, f])),
    [schema.fields]
  );

  const filterableFields = useMemo(
    () => schema.fields.filter((f) => f.filterable && f.filterType),
    [schema.fields]
  );

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.keyword.trim()) count++;
    if (filters.tier) count++;
    if (filters.brands.length > 0) count++;
    if (filters.price.min !== undefined || filters.price.max !== undefined) count++;
    for (const r of Object.values(filters.ranges)) {
      if (r.min !== undefined || r.max !== undefined) count++;
    }
    for (const v of Object.values(filters.booleans)) {
      if (v) count++;
    }
    for (const list of Object.values(filters.multiselects)) {
      if (list.length > 0) count++;
    }
    return count;
  }, [filters]);

  const filteredProducts = useMemo(() => {
    const q = filters.keyword.trim().toLowerCase();

    const matched = products.filter((p) => {
      if (q) {
        const hay = `${p.brand} ${p.model} ${p.name} ${p.tagline} ${p.buyingTip}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (filters.brands.length > 0 && !filters.brands.includes(p.brand)) {
        return false;
      }

      if (filters.tier && priceTiers) {
        if (p.msrp_twd === null || Number.isNaN(p.msrp_twd)) return false;
        if (filters.tier === "basic" && p.msrp_twd > priceTiers.p33) return false;
        if (
          filters.tier === "mainstream" &&
          (p.msrp_twd <= priceTiers.p33 || p.msrp_twd > priceTiers.p66)
        ) {
          return false;
        }
        if (filters.tier === "flagship" && p.msrp_twd <= priceTiers.p66) {
          return false;
        }
      }

      if (filters.price.min !== undefined) {
        if (p.msrp_twd === null || p.msrp_twd < filters.price.min) return false;
      }
      if (filters.price.max !== undefined) {
        if (p.msrp_twd === null || p.msrp_twd > filters.price.max) return false;
      }

      for (const [fieldId, range] of Object.entries(filters.ranges)) {
        const val = p.specs[fieldId];
        if (range.min !== undefined) {
          if (typeof val !== "number" || val < range.min) return false;
        }
        if (range.max !== undefined) {
          if (typeof val !== "number" || val > range.max) return false;
        }
      }

      for (const [fieldId, required] of Object.entries(filters.booleans)) {
        if (required && p.specs[fieldId] !== true) return false;
      }

      for (const [fieldId, selected] of Object.entries(filters.multiselects)) {
        if (selected.length === 0) continue;
        const val = p.specs[fieldId];
        if (Array.isArray(val)) {
          // 陣列欄位：需包含所有已選項目（精準功能需求）
          if (!selected.every((s) => val.includes(s))) return false;
        } else if (val !== null && val !== undefined) {
          if (!selected.includes(String(val))) return false;
        } else {
          return false;
        }
      }

      return true;
    });

    const sortOpt =
      schema.sortOptions.find((s) => s.id === filters.sort) ??
      schema.sortOptions[0];

    if (!sortOpt) return matched;

    return matched.toSorted((a, b) => {
      const av = getNestedValue(a, sortOpt.field);
      const bv = getNestedValue(b, sortOpt.field);
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return sortOpt.direction === "asc" ? av - bv : bv - av;
    });
  }, [products, filters, schema.sortOptions, priceTiers]);

  const resetFilters = () => {
    setFilters({
      keyword: "",
      tier: undefined,
      brands: [],
      price: {},
      ranges: {},
      booleans: {},
      multiselects: {},
      sort: schema.defaultSort,
    });
  };

  const applyAiFilters = (applied: AiAppliedFilters) => {
    setFilters((prev) => {
      const nextRanges = { ...prev.ranges };
      const nextBooleans = { ...prev.booleans };
      const validFieldIds = new Set(schema.fields.map((f) => f.id));

      if (applied.noiseMax && validFieldIds.has("noise_db_min")) {
        nextRanges.noise_db_min = {
          ...(nextRanges.noise_db_min ?? {}),
          max: applied.noiseMax,
        };
      }
      if (applied.pingMin && validFieldIds.has("applicable_ping")) {
        nextRanges.applicable_ping = {
          ...(nextRanges.applicable_ping ?? {}),
          min: applied.pingMin,
        };
      }
      if (applied.booleans) {
        for (const [k, v] of Object.entries(applied.booleans)) {
          if (v && validFieldIds.has(k)) {
            nextBooleans[k] = true;
          }
        }
      }

      return {
        ...prev,
        tier: undefined,
        price: {
          min: applied.priceMin ?? prev.price.min,
          max: applied.priceMax ?? prev.price.max,
        },
        ranges: nextRanges,
        booleans: nextBooleans,
      };
    });
  };

  const handleShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // fallback ignore
    }
  };

  const toggleBrand = (brand: string) => {
    setFilters((prev) => ({
      ...prev,
      brands: prev.brands.includes(brand)
        ? prev.brands.filter((b) => b !== brand)
        : [...prev.brands, brand],
    }));
  };

  const toggleMultiselect = (fieldId: string, option: string) => {
    setFilters((prev) => {
      const curr = prev.multiselects[fieldId] ?? [];
      const next = curr.includes(option)
        ? curr.filter((x) => x !== option)
        : [...curr, option];
      return {
        ...prev,
        multiselects: {
          ...prev.multiselects,
          [fieldId]: next,
        },
      };
    });
  };

  const updateRange = (fieldId: string, bound: "min" | "max", value?: number) => {
    setFilters((prev) => ({
      ...prev,
      ranges: {
        ...prev.ranges,
        [fieldId]: {
          ...(prev.ranges[fieldId] ?? {}),
          [bound]: value,
        },
      },
    }));
  };

  const renderFieldFilter = (field: SchemaField) => {
    if (field.filterType === "boolean") {
      const checked = Boolean(filters.booleans[field.id]);
      return (
        <label
          key={field.id}
          className="flex cursor-pointer items-center justify-between gap-3 rounded-lg bg-white px-3 py-2 transition hover:border-brand-300"
        >
          <div>
            <span className="block text-xs font-semibold text-slate-800">
              必須支援：{field.label}
            </span>
          </div>
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                booleans: {
                  ...prev.booleans,
                  [field.id]: e.target.checked,
                },
              }))
            }
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
        </label>
      );
    }

    if (field.filterType === "multiselect") {
      const options = field.options ?? [];
      const selected = filters.multiselects[field.id] ?? [];
      return (
        <div key={field.id} className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">{field.label}</span>
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    multiselects: { ...prev.multiselects, [field.id]: [] },
                  }))
                }
                className="text-[11px] font-medium text-brand-600 hover:underline"
              >
                清除
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {options.map((opt) => {
              const active = selected.includes(opt);
              const label =
                field.unit && !opt.includes(field.unit)
                  ? `${opt} ${field.unit}`
                  : opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => toggleMultiselect(field.id, opt)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (field.filterType === "range") {
      const bounds = fieldBoundsMap[field.id] ?? { min: 0, max: 100 };
      const current = filters.ranges[field.id] ?? {};
      const step = field.filterStep ?? 1;
      const isLowerBetter = field.betterDirection === "lower";

      return (
        <div key={field.id} className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700">
              {field.label}
              {field.unit ? ` (${field.unit})` : ""}
            </span>
            <span className="font-mono text-[11px] font-semibold text-brand-700">
              {current.min ?? bounds.min} ~ {current.max ?? bounds.max}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-600">最低</label>
              <input
                type="number"
                step={step}
                min={bounds.min}
                max={bounds.max}
                placeholder={String(bounds.min)}
                value={current.min ?? ""}
                onChange={(e) =>
                  updateRange(
                    field.id,
                    "min",
                    e.target.value === "" ? undefined : Number(e.target.value)
                  )
                }
                className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600">最高</label>
              <input
                type="number"
                step={step}
                min={bounds.min}
                max={bounds.max}
                placeholder={String(bounds.max)}
                value={current.max ?? ""}
                onChange={(e) =>
                  updateRange(
                    field.id,
                    "max",
                    e.target.value === "" ? undefined : Number(e.target.value)
                  )
                }
                className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 outline-none focus:border-brand-500"
              />
            </div>
          </div>

          {/* 單一快速拖曳滑桿：依欄位方向決定調整下限或上限 */}
          <input
            type="range"
            className="spec-slider"
            min={bounds.min}
            max={bounds.max}
            step={step}
            value={
              isLowerBetter
                ? current.max ?? bounds.max
                : current.min ?? bounds.min
            }
            onChange={(e) => {
              const v = Number(e.target.value);
              if (isLowerBetter) {
                updateRange(field.id, "max", v >= bounds.max ? undefined : v);
              } else {
                updateRange(field.id, "min", v <= bounds.min ? undefined : v);
              }
            }}
            aria-label={`${field.label} 快速滑桿`}
          />
          <div className="flex justify-between text-[11px] text-slate-600">
            <span>{isLowerBetter ? `上限 ≦ ${current.max ?? bounds.max}` : `下限 ≧ ${current.min ?? bounds.min}`}</span>
            <span>
              範圍 {bounds.min}–{bounds.max}
            </span>
          </div>
        </div>
      );
    }

    return null;
  };

  const filterPanelContent = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-brand-600" />
          <h2 className="text-sm font-bold text-slate-900">多維度規格篩選</h2>
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">
              {activeFilterCount}
            </span>
          )}
        </div>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-600"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            重設
          </button>
        )}
      </div>

      {/* 關鍵字篩選 */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600" />
        <input
          type="text"
          value={filters.keyword}
          onChange={(e) =>
            setFilters((prev) => ({ ...prev, keyword: e.target.value }))
          }
          placeholder="篩選型號或關鍵字..."
          className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-brand-500"
        />
      </div>

      {/* 官方參考定價區間 */}
      <div className="space-y-2 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700">
            官方參考定價 (NT$)
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            step={500}
            placeholder={`最低 ${priceBounds.min}`}
            value={filters.price.min ?? ""}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                tier: undefined,
                price: {
                  ...prev.price,
                  min: e.target.value === "" ? undefined : Number(e.target.value),
                },
              }))
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 outline-none focus:border-brand-500"
          />
          <input
            type="number"
            step={500}
            placeholder={`最高 ${priceBounds.max}`}
            value={filters.price.max ?? ""}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                tier: undefined,
                price: {
                  ...prev.price,
                  max: e.target.value === "" ? undefined : Number(e.target.value),
                },
              }))
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 outline-none focus:border-brand-500"
          />
        </div>
      </div>

      {/* 品牌多選 */}
      <div className="space-y-2 border-t border-slate-100 pt-4">
        <span className="block text-xs font-bold text-slate-700">品牌</span>
        <div className="flex flex-wrap gap-1.5">
          {allBrands.map((brand) => {
            const active = filters.brands.includes(brand);
            return (
              <button
                key={brand}
                type="button"
                onClick={() => toggleBrand(brand)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50"
                }`}
              >
                {brand}
              </button>
            );
          })}
        </div>
      </div>

      {/* 依 Schema 自動生成的規格篩選器 */}
      <div className="space-y-5 border-t border-slate-100 pt-4">
        {filterableFields
          .filter((f) => f.filterType !== "boolean")
          .map(renderFieldFilter)}
      </div>

      {/* 功能開關集中區 */}
      {filterableFields.some((f) => f.filterType === "boolean") && (
        <div className="space-y-2.5 border-t border-slate-100 pt-4">
          <span className="block text-xs font-bold text-slate-700">必備功能開關</span>
          <div className="space-y-2">
            {filterableFields
              .filter((f) => f.filterType === "boolean")
              .map(renderFieldFilter)}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* 頂部標題與工具列 */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link href="/" className="hover:text-brand-600">
              首頁
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-800">{schema.name}</span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {schema.name}深度規格資料庫
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm text-slate-600">
            {schema.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileFilterOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 lg:hidden"
          >
            <Filter className="h-4 w-4 text-brand-600" />
            篩選條件
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-brand-600 px-1.5 py-0.5 text-[11px] text-white">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleShareLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-brand-300 hover:text-brand-700"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                已複製篩選網址
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                分享篩選結果
              </>
            )}
          </button>

          <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 shadow-sm">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-600" />
            <select
              value={filters.sort}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, sort: e.target.value }))
              }
              className="bg-transparent text-xs font-semibold text-slate-700 outline-none"
              aria-label="排序方式"
            >
              {schema.sortOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 主體雙欄：左側篩選器 + 右側商品卡片 */}
      <div className="mt-8 grid gap-8 lg:grid-cols-[290px_1fr]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block">
          <div
            id="category-filter-sidebar"
            tabIndex={-1}
            className={`no-scrollbar sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200/80 bg-slate-50/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:ring-2 focus:ring-brand-400/50 ${
              hasVisibleBar && !collapsed ? "pb-28" : ""
            }`}
          >
            {filterPanelContent}
          </div>
        </aside>

        {/* Product List */}
        <div>
          {/* AI 條件智慧選（支援白話篩選與熱門情境秒選） */}
          <div className="mb-5">
            <AiRecommender
              mode="category"
              categoryId={schema.categoryId}
              categoryName={schema.name}
              onApplyFilters={applyAiFilters}
            />
          </div>

          {/* 預算分級快速切換列（自動換行零捲軸，商品數 >= 10 時顯示） */}
          {priceTiers && (
            <div
              className="mb-5 flex flex-wrap items-center gap-2"
              role="tablist"
              aria-label="預算分級快速切換"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!filters.tier}
                onClick={() =>
                  setFilters((prev) => ({ ...prev, tier: undefined }))
                }
                className={`shrink-0 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  !filters.tier
                    ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50"
                }`}
              >
                全部商品 ({priceTiers.counts.all})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filters.tier === "basic"}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    tier: prev.tier === "basic" ? undefined : "basic",
                  }))
                }
                className={`shrink-0 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  filters.tier === "basic"
                    ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50"
                }`}
              >
                入門基本型（NT$ {priceTiers.p33.toLocaleString("zh-TW")} 以下）(
                {priceTiers.counts.basic})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filters.tier === "mainstream"}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    tier: prev.tier === "mainstream" ? undefined : "mainstream",
                  }))
                }
                className={`shrink-0 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  filters.tier === "mainstream"
                    ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50"
                }`}
              >
                主流消費級（NT$ {priceTiers.p33.toLocaleString("zh-TW")}–
                {priceTiers.p66.toLocaleString("zh-TW")}）(
                {priceTiers.counts.mainstream})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filters.tier === "flagship"}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    tier: prev.tier === "flagship" ? undefined : "flagship",
                  }))
                }
                className={`shrink-0 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  filters.tier === "flagship"
                    ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50"
                }`}
              >
                頂規旗艦級（NT$ {priceTiers.p66.toLocaleString("zh-TW")} 以上）(
                {priceTiers.counts.flagship})
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.innerWidth < 1024) {
                    setMobileFilterOpen(true);
                  } else {
                    const el = document.getElementById("category-filter-sidebar");
                    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                    el?.focus();
                  }
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50/80 px-3.5 py-2 text-xs font-bold text-brand-700 transition hover:bg-brand-100"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                依功能篩選
              </button>
            </div>
          )}
          <div className="mb-4 flex items-center justify-between text-xs text-slate-500">
            <span>
              共顯示{" "}
              <strong className="font-mono text-sm text-slate-900">
                {activeFilterCount > 0 || fullLoadedRef.current
                  ? filteredProducts.length
                  : totalProductCount ?? filteredProducts.length}
              </strong>{" "}
              / {totalProductCount ?? products.length} 款型號
            </span>
            <span className="hidden sm:inline">
              勾選 2～4 款即可啟動底部浮動並排比較器
            </span>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 px-6 py-16 text-center">
              <p className="text-base font-bold text-slate-800">
                沒有完全符合目前條件的商品
              </p>
              <p className="mt-1.5 text-sm text-slate-500">
                試著放寬數值區間或取消部分功能開關，查看其他相近型號。
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重設所有篩選條件
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredProducts.slice(0, visibleCount).map((product, idx) => {
                const selected = isSelected(product.id);
                return (
                  <article
                    key={product.id}
                    className={`group flex flex-col justify-between p-5 ${
                      idx >= 4 ? "product-card-deferred" : ""
                    } ${
                      selected
                        ? "rounded-2xl border border-brand-500 bg-white ring-2 ring-brand-500/15 shadow-md transition-all duration-200"
                        : "surface-interactive"
                    }`}
                  >
                    <div>
                      <ProductImage
                        product={product}
                        schema={schema}
                        variant="card"
                        fallbackMode="none"
                      />
                      {/* 頂部品牌與參考定價 */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-semibold text-brand-700">
                              {product.brand}
                            </span>
                            {product.releaseYear && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                                {product.releaseYear} 年
                              </span>
                            )}
                            {(product.isEvergreen || product.lifecycleStatus === "evergreen") && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-800">
                                長銷熱賣
                              </span>
                            )}
                          </div>
                          <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-slate-900">
                            <Link
                              href={`/product/${product.categoryId}/${product.id}/`}
                              className="hover:text-brand-600"
                            >
                              {product.model}
                            </Link>
                          </h3>
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="block text-[11px] font-medium text-slate-600">
                            官方參考定價
                          </span>
                          <span className="font-mono text-base font-extrabold text-slate-900">
                            {formatCurrencyTwd(product.msrp_twd)}
                          </span>
                        </div>
                      </div>

                      <p className="mt-1.5 text-xs font-medium text-slate-600">
                        {product.tagline}
                      </p>

                      {/* 4~5 個關鍵規格標籤（緊湊單次呈現） */}
                      <div className="mt-3.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {schema.cardSpecIds.map((specId) => {
                          const field = fieldMap.get(specId);
                          if (!field) return null;
                          return (
                            <div
                              key={specId}
                              className="rounded-lg bg-slate-50/90 px-2.5 py-2 ring-1 ring-inset ring-slate-200/50"
                            >
                              <span className="block text-[11px] font-medium text-slate-500">
                                {field.label}
                              </span>
                              <span className="mt-0.5 block font-mono text-xs font-bold text-slate-900">
                                {formatSpecValue(product.specs[specId], field)}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {/* 1 句選購建議／注意點 */}
                      <div className="mt-3.5 rounded-lg border-l-2 border-brand-500 bg-brand-50/50 px-3 py-2 text-xs leading-relaxed text-slate-700">
                        <span className="font-bold text-brand-700">選購重點：</span>
                        {product.buyingTip}
                      </div>
                    </div>

                    {/* 底部操作列 */}
                    <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() =>
                          toggleItem({
                            id: product.id,
                            categoryId: product.categoryId,
                            brand: product.brand,
                            model: product.model,
                            name: product.name,
                            msrp_twd: product.msrp_twd,
                          })
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? "border-brand-600 bg-brand-600 text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                        }`}
                      >
                        <Scale className="h-3.5 w-3.5" />
                        {selected ? "已加入比較" : "加入比較"}
                      </button>

                      <Link
                        href={`/product/${product.categoryId}/${product.id}/`}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-600"
                      >
                        完整規格與查價
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {(filteredProducts.length > visibleCount ||
            (!fullLoadedRef.current &&
              (totalProductCount ?? products.length) > visibleCount)) && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  ensureFullProductsLoaded();
                  setVisibleCount((c) => c + 24);
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-5 py-2.5 text-xs font-bold text-brand-700 transition hover:bg-brand-100"
              >
                載入更多（尚有{" "}
                {(fullLoadedRef.current
                  ? filteredProducts.length
                  : totalProductCount ?? filteredProducts.length) - visibleCount}{" "}
                款）
              </button>
              <button
                type="button"
                onClick={() => {
                  ensureFullProductsLoaded();
                  setVisibleCount(totalProductCount ?? filteredProducts.length);
                }}
                className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                顯示全部{" "}
                {fullLoadedRef.current
                  ? filteredProducts.length
                  : totalProductCount ?? filteredProducts.length}{" "}
                款
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={() => setMobileFilterOpen(false)}
          />
          <div className="relative ml-auto flex h-full w-full max-w-sm flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <span className="text-sm font-bold text-slate-900">篩選條件</span>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                aria-label="關閉篩選抽屜"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 pb-12">{filterPanelContent}</div>
            <div className="border-t border-slate-200 bg-white p-4">
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="w-full rounded-xl bg-brand-600 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
              >
                查看 {filteredProducts.length} 筆結果
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
