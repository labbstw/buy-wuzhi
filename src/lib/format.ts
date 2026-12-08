import type { BetterDirection, Product, SchemaField, SpecValue } from "@/types/catalog";

export function formatCurrencyTwd(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return "未標示";
  }
  return `NT$ ${amount.toLocaleString("zh-TW")}`;
}

export function formatSpecValue(
  value: SpecValue | undefined,
  field: Pick<SchemaField, "type" | "unit" | "id">
): string {
  if (value === null || value === undefined || value === "") {
    return "未標示";
  }
  if (field.type === "boolean") {
    return value ? "支援" : "未支援";
  }
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join("、") : "無";
  }
  if (field.type === "number" && typeof value === "number") {
    if (field.id === "usb_c_pd_watts" && value === 0) {
      return "不支援";
    }
    if (field.unit === "NT$") {
      return `NT$ ${value.toLocaleString("zh-TW")}`;
    }
    return field.unit ? `${value} ${field.unit}` : `${value}`;
  }
  if (field.unit && typeof value === "string" && !value.includes(field.unit)) {
    return `${value} ${field.unit}`;
  }
  return String(value);
}

export function getNumericBounds(
  products: Product[],
  fieldId: string
): { min: number; max: number } {
  const nums = products
    .map((p) => p.specs[fieldId])
    .filter((v): v is number => typeof v === "number" && !Number.isNaN(v));
  if (nums.length === 0) {
    return { min: 0, max: 100 };
  }
  return {
    min: Math.min(...nums),
    max: Math.max(...nums),
  };
}

export function findBestProductIds(
  products: Product[],
  getter: (p: Product) => number | null | undefined,
  direction: BetterDirection
): Set<string> {
  const winners = new Set<string>();
  if (!direction || products.length < 2) return winners;

  const valid = products
    .map((p) => ({ id: p.id, val: getter(p) }))
    .filter((item): item is { id: string; val: number } => typeof item.val === "number" && !Number.isNaN(item.val));

  if (valid.length < 2) return winners;
  const allEqual = valid.every((v) => v.val === valid[0].val);
  if (allEqual) return winners;

  const target =
    direction === "higher"
      ? Math.max(...valid.map((v) => v.val))
      : Math.min(...valid.map((v) => v.val));

  for (const item of valid) {
    if (item.val === target) {
      winners.add(item.id);
    }
  }
  return winners;
}

export type PriceTierKey = "basic" | "mainstream" | "flagship";

export interface PriceTiersInfo {
  p33: number;
  p66: number;
  counts: {
    all: number;
    basic: number;
    mainstream: number;
    flagship: number;
  };
}

function roundTwdThreshold(value: number): number {
  if (value < 5000) {
    return Math.max(100, Math.round(value / 100) * 100);
  }
  return Math.max(1000, Math.round(value / 1000) * 1000);
}

export function computePriceTiers(products: Product[]): PriceTiersInfo | null {
  if (products.length < 10) return null;

  const prices = products
    .map((p) => p.msrp_twd)
    .filter((v): v is number => typeof v === "number" && !Number.isNaN(v) && v > 0)
    .toSorted((a, b) => a - b);

  if (prices.length < 6) return null;

  const rawP33 = prices[Math.floor((prices.length - 1) * 0.33)];
  const rawP66 = prices[Math.floor((prices.length - 1) * 0.66)];

  const p33 = roundTwdThreshold(rawP33);
  let p66 = roundTwdThreshold(rawP66);
  if (p66 <= p33) {
    p66 = p33 + (p33 < 5000 ? 500 : 1000);
  }

  let basic = 0;
  let mainstream = 0;
  let flagship = 0;

  for (const p of products) {
    if (typeof p.msrp_twd !== "number" || Number.isNaN(p.msrp_twd)) continue;
    if (p.msrp_twd <= p33) basic++;
    else if (p.msrp_twd <= p66) mainstream++;
    else flagship++;
  }

  // 若任一分級區間為 0 款（價格分布過於稀疏或集中），自動隱藏預算分級列
  if (basic === 0 || mainstream === 0 || flagship === 0) {
    return null;
  }

  return {
    p33,
    p66,
    counts: {
      all: products.length,
      basic,
      mainstream,
      flagship,
    },
  };
}
