"""Strict Pydantic v2 models for BUY物網 product datasets and category schemas."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

SpecPrimitive = int | float | bool | str | list[str] | None


class ProductLinks(BaseModel):
    model_config = ConfigDict(extra="ignore")

    shopee: str | None = None
    momo: str | None = None
    pchome: str | None = None
    coupang: str | None = None
    official: str | None = None


class ProductRecord(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str = Field(..., min_length=2, description="URL-safe slug, e.g. panasonic-f-y20jh")
    categoryId: str = Field(..., min_length=2)
    brand: str = Field(..., min_length=1)
    model: str = Field(..., min_length=1)
    name: str = Field(..., min_length=2)
    tagline: str = Field(..., min_length=4)
    buyingTip: str = Field(..., min_length=4)
    msrp_twd: int | None = Field(default=None, ge=0, description="Official MSRP in TWD")
    streetPriceMin: int | None = Field(default=None, ge=0, description="Recent street price low in TWD")
    streetPriceMax: int | None = Field(default=None, ge=0, description="Recent street price high in TWD")
    priceUpdatedAt: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    image: str | None = Field(default=None, description="Optional verified product image URL or /images/ path")
    imageAlt: str | None = Field(default=None, description="Semantic alt text for product image")
    releaseYear: int | None = Field(default=None, ge=2015, le=2035)
    isEvergreen: bool = Field(
        default=False,
        description="True if this model is a long-selling popular model retained beyond 5 years",
    )
    lifecycleStatus: Literal["active", "evergreen", "archived"] = Field(
        default="active",
        description="active=within 5 years, evergreen=older than 5y but still popular, archived=discontinued",
    )
    last_updated: str = Field(..., min_length=10)
    specs: dict[str, SpecPrimitive] = Field(default_factory=dict)
    pros: list[str] = Field(default_factory=list, min_length=1)
    cons: list[str] = Field(default_factory=list, min_length=1)
    links: ProductLinks = Field(default_factory=ProductLinks)
    sources: list[str] = Field(default_factory=list)

    @field_validator("id")
    @classmethod
    def validate_slug(cls, value: str) -> str:
        slug = value.strip().lower()
        if not re.match(r"^[a-z0-9]+(?:-[a-z0-9]+)*$", slug):
            raise ValueError(f"Invalid product id slug: {value!r}")
        return slug


class ProductDataset(BaseModel):
    model_config = ConfigDict(extra="ignore")

    categoryId: str
    lastUpdated: str
    products: list[ProductRecord]


class SchemaField(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str
    label: str
    group: str
    type: Literal["number", "boolean", "enum", "string_array", "string"]
    unit: str | None = None
    filterable: bool = False
    filterType: Literal["range", "boolean", "multiselect"] | None = None
    filterStep: float | None = None
    options: list[str] | None = None
    betterDirection: Literal["higher", "lower"] | None = None
    description: str | None = None


class CategorySchema(BaseModel):
    model_config = ConfigDict(extra="ignore")

    categoryId: str
    name: str
    description: str
    defaultSort: str
    cardSpecIds: list[str]
    fields: list[SchemaField]


def load_category_schema(data_root: Path, category_id: str) -> CategorySchema:
    schema_path = data_root / "schemas" / f"{category_id}.json"
    raw = json.loads(schema_path.read_text(encoding="utf-8"))
    return CategorySchema.model_validate(raw)


def load_product_dataset(data_root: Path, category_id: str) -> ProductDataset:
    dataset_path = data_root / "products" / f"{category_id}.json"
    raw = json.loads(dataset_path.read_text(encoding="utf-8"))
    return ProductDataset.model_validate(raw)


def validate_product_against_schema(
    product: ProductRecord, schema: CategorySchema
) -> list[str]:
    """Validate product.specs strictly against the category schema.

    Returns a list of error strings (empty means valid).
    """
    errors: list[str] = []

    if product.categoryId != schema.categoryId:
        errors.append(
            f"[{product.id}] categoryId mismatch: {product.categoryId!r} != {schema.categoryId!r}"
        )

    schema_fields = {f.id: f for f in schema.fields}

    # Ensure every schema field exists (None is allowed for unknown data)
    for field_id, field in schema_fields.items():
        if field_id not in product.specs:
            errors.append(f"[{product.id}] missing spec key: {field_id!r}")
            continue

        val: Any = product.specs[field_id]
        if val is None:
            continue

        if field.type == "number":
            if isinstance(val, bool) or not isinstance(val, (int, float)):
                errors.append(
                    f"[{product.id}] spec {field_id!r} expected number|null, got {type(val).__name__}"
                )
        elif field.type == "boolean":
            if not isinstance(val, bool):
                errors.append(
                    f"[{product.id}] spec {field_id!r} expected boolean|null, got {type(val).__name__}"
                )
        elif field.type == "enum":
            if not isinstance(val, str):
                errors.append(
                    f"[{product.id}] spec {field_id!r} expected string enum|null, got {type(val).__name__}"
                )
            elif field.options and val not in field.options:
                errors.append(
                    f"[{product.id}] spec {field_id!r} value {val!r} not in allowed options {field.options}"
                )
        elif field.type == "string_array":
            if not isinstance(val, list) or not all(isinstance(x, str) for x in val):
                errors.append(
                    f"[{product.id}] spec {field_id!r} expected list[str]|null, got {type(val).__name__}"
                )
        elif field.type == "string":
            if not isinstance(val, str):
                errors.append(
                    f"[{product.id}] spec {field_id!r} expected string|null, got {type(val).__name__}"
                )

    return errors


def slugify_product_id(brand: str, model: str) -> str:
    brand_ascii = re.sub(r"[^a-zA-Z0-9]+", " ", brand).strip().lower().split()
    brand_part = brand_ascii[0] if brand_ascii else "item"
    model_part = re.sub(r"[^a-zA-Z0-9]+", "-", model.strip().lower()).strip("-")
    raw = f"{brand_part}-{model_part}".strip("-")
    return re.sub(r"-{2,}", "-", raw)
