import fs from "node:fs";
import path from "node:path";
import type {
  CategoriesCatalog,
  CategorySchema,
  CategorySummary,
  Product,
  ProductDataset,
} from "@/types/catalog";

const DATA_ROOT = path.join(process.cwd(), "data");

const BLOCKED_PROMO_IMG_RE =
  /(ecimg\.tw|pchome\.com\.tw|momoshop\.com\.tw|shopee\.|susercontent\.com|coupang|wikimedia\.org|cybassets\.com|site-thumbnail|\/share\.jpg|-pcd-og|-features\.|\/series\/|\/productline\/)/i;

function resolveProductImage(existing?: string | null): string | undefined {
  if (!existing) return undefined;
  const trimmed = existing.trim();
  if (BLOCKED_PROMO_IMG_RE.test(trimmed)) return undefined;
  if (trimmed.startsWith("https://") || trimmed.startsWith("/")) {
    return trimmed;
  }
  return undefined;
}

function readJson<T>(relativePath: string): T {
  const fullPath = path.join(DATA_ROOT, relativePath);
  const raw = fs.readFileSync(fullPath, "utf-8");
  return JSON.parse(raw) as T;
}

export function getCategoriesCatalog(): CategoriesCatalog {
  const catalog = readJson<CategoriesCatalog>("categories.json");
  // 動態同步各品類實際商品數與最後更新時間
  const hydrated: CategorySummary[] = catalog.categories.map((cat) => {
    try {
      const dataset = getProductDataset(cat.id);
      return {
        ...cat,
        productCount: dataset.products.length,
        lastUpdated: dataset.lastUpdated.slice(0, 10),
      };
    } catch {
      return cat;
    }
  });
  return {
    ...catalog,
    categories: hydrated,
  };
}

export function getAllCategoryIds(): string[] {
  return getCategoriesCatalog().categories.map((c) => c.id);
}

export function getCategorySchema(categoryId: string): CategorySchema {
  return readJson<CategorySchema>(path.join("schemas", `${categoryId}.json`));
}

export function getAllSchemas(): Record<string, CategorySchema> {
  const ids = getAllCategoryIds();
  const result: Record<string, CategorySchema> = {};
  for (const id of ids) {
    result[id] = getCategorySchema(id);
  }
  return result;
}

export function getProductDataset(categoryId: string): ProductDataset {
  return readJson<ProductDataset>(path.join("products", `${categoryId}.json`));
}

export function getProductsByCategory(categoryId: string): Product[] {
  return getProductDataset(categoryId).products
    .filter((p) => p.lifecycleStatus !== "archived")
    .map((p) => {
      const img = resolveProductImage(p.image);
      return img ? { ...p, image: img } : p;
    });
}

export function getAllProducts(): Product[] {
  return getAllCategoryIds().flatMap((id) => getProductsByCategory(id));
}

export function getProductById(
  categoryId: string,
  productId: string
): Product | undefined {
  return getProductsByCategory(categoryId).find((p) => p.id === productId);
}
