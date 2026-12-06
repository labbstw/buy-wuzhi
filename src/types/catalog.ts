export type FieldType = "number" | "boolean" | "enum" | "string_array" | "string";
export type FilterType = "range" | "boolean" | "multiselect" | null;
export type BetterDirection = "higher" | "lower" | null;

export interface CategorySummary {
  id: string;
  name: string;
  shortName: string;
  icon: string;
  group?: string;
  description: string;
  productCount: number;
  lastUpdated: string;
}

export interface QuickScenario {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  query: string;
  badge: string;
}

export interface CategoriesCatalog {
  siteName: string;
  siteTagline: string;
  categories: CategorySummary[];
  quickScenarios: QuickScenario[];
}

export interface SortOption {
  id: string;
  label: string;
  field: string;
  direction: "asc" | "desc";
}

export interface SchemaGroup {
  id: string;
  label: string;
}

export interface SchemaField {
  id: string;
  label: string;
  group: string;
  type: FieldType;
  unit: string | null;
  filterable: boolean;
  filterType: FilterType;
  filterStep?: number;
  options?: string[];
  betterDirection: BetterDirection;
  description?: string;
}

export interface CategorySchema {
  categoryId: string;
  name: string;
  description: string;
  defaultSort: string;
  sortOptions: SortOption[];
  cardSpecIds: string[];
  groups: SchemaGroup[];
  fields: SchemaField[];
}

export type SpecValue = number | boolean | string | string[] | null;

export interface ProductLinks {
  shopee?: string | null;
  momo?: string | null;
  pchome?: string | null;
  coupang?: string | null;
  official?: string | null;
}

export interface Product {
  id: string;
  categoryId: string;
  brand: string;
  model: string;
  name: string;
  tagline: string;
  buyingTip: string;
  msrp_twd: number | null;
  streetPriceMin?: number | null;
  streetPriceMax?: number | null;
  priceUpdatedAt: string;
  image?: string | null;
  imageAlt?: string | null;
  releaseYear?: number | null;
  isEvergreen?: boolean;
  lifecycleStatus?: "active" | "evergreen" | "archived";
  last_updated: string;
  specs: Record<string, SpecValue>;
  pros: string[];
  cons: string[];
  links: ProductLinks;
  sources?: string[];
}

export interface ProductDataset {
  categoryId: string;
  lastUpdated: string;
  products: Product[];
}
