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
