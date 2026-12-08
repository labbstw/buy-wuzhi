"""Structured LLM enrichment using Gemini (google-genai) with 10x batch mode & model fallback."""

from __future__ import annotations

import json
import logging
import os
import time
from datetime import date
from pathlib import Path
from typing import Any

from schemas import (
    CategorySchema,
    ProductRecord,
    slugify_product_id,
    validate_product_against_schema,
)
from scraper import CollectedEvidence, PChomeItem

logger = logging.getLogger(__name__)


class QuotaExhaustedError(RuntimeError):
    """Raised when all fallback Gemini models return 429 RESOURCE_EXHAUSTED."""


def _schema_fields_json(schema: CategorySchema) -> str:
    fields_spec = []
    for f in schema.fields:
        item: dict[str, Any] = {
            "id": f.id,
            "label": f.label,
            "type": f.type,
            "unit": f.unit,
        }
        if f.options:
            item["allowed_options"] = f.options
        if f.description:
            item["description"] = f.description
        fields_spec.append(item)
    return json.dumps(fields_spec, ensure_ascii=False, indent=2)


def _build_batch_instruction(schema: CategorySchema) -> str:
    today = date.today().isoformat()
    return f"""你是「BUY物誌」台灣 3C 與家電深度規格資料庫的資深資料編輯。
請將下方提供的多筆台灣電商商品原始資訊，**一次批次整理**成標準 JSON 物件：
`{{"products": [ ... ]}}`，所有商品皆屬於品類 `{schema.categoryId}`（{schema.name}）。

【絕對遵守規則】
1. 全面使用台灣繁體中文用語（螢幕、瓦數、坪數、保固、CP 值）。
2. 每筆商品的 `specs` 必須完整包含下方 Schema 的每一個欄位 ID；**查無確切資料的欄位必須填 `null`，嚴禁編造數值**。
3. 若欄位有 `allowed_options`，填入的值必須完全符合其中之一，否則填 `null`。
4. 明顯屬於「耗材、濾網、線材、支架、配件、保護貼、福利品、組合包」而非 `{schema.name}` 主機本體的項目，請直接略過不要放入 `products` 陣列。
5. 同一型號不同顏色或贈品組只保留 1 筆最具代表性的紀錄。
6. `msrp_twd` 填入官方參考定價（整數台幣）；`releaseYear` 填入台灣上市年份（無法確定填 `null`）。
7. `pros` 與 `cons` 每筆至少 2 條客觀重點；`priceUpdatedAt` 與 `last_updated` 皆填 `{today}`。
8. 僅回傳合法 JSON 物件 `{{"products": [...]}}`，不加 markdown 標記。

【每筆商品必備 JSON 結構】
{{
  "id": "brand-model-slug",
  "categoryId": "{schema.categoryId}",
  "brand": "品牌中英文名",
  "model": "純型號",
  "name": "完整繁中商品名稱",
  "tagline": "一句話定位（15~40字）",
  "buyingTip": "一句選購建議或注意點",
  "msrp_twd": 12900,
  "priceUpdatedAt": "{today}",
  "releaseYear": 2024,
  "isEvergreen": false,
  "lifecycleStatus": "active",
  "last_updated": "{today}",
  "specs": {{ ...本品類所有欄位... }},
  "pros": ["亮點1", "亮點2"],
  "cons": ["注意點1", "注意點2"],
  "links": {{"shopee": null, "momo": null, "pchome": null, "coupang": null, "official": null}},
  "sources": ["台灣電商公開規格", "品牌官網與社群評價"]
}}

【本品類 Schema 欄位定義】
{_schema_fields_json(schema)}
"""


def _load_brand_alias_map() -> dict[str, str]:
    brands_path = Path(__file__).resolve().parent.parent / "config" / "brands.json"
    if not brands_path.exists():
        return {}
    try:
        data = json.loads(brands_path.read_text(encoding="utf-8"))
        return {k.lower(): v for k, v in (data.get("brandAliasMap") or {}).items()}
    except Exception:  # noqa: BLE001
        return {}


_BRAND_ALIAS_MAP = _load_brand_alias_map()


def normalize_brand_name(raw_brand: str) -> str:
    cleaned = " ".join(raw_brand.strip().split())
    return _BRAND_ALIAS_MAP.get(cleaned.lower(), cleaned)


def _normalize_record_payload(
    payload: dict[str, Any], schema: CategorySchema
) -> ProductRecord | None:
    if not isinstance(payload, dict) or payload.get("skip"):
        return None

    payload = dict(payload)
    payload["categoryId"] = schema.categoryId
    brand = normalize_brand_name(str(payload.get("brand") or "unknown"))
    model = str(payload.get("model") or payload.get("id") or "item").strip()
    payload["brand"] = brand
    payload["id"] = slugify_product_id(brand, model)

    raw_specs = payload.get("specs") or {}
    clean_specs: dict[str, Any] = {}
    for f in schema.fields:
        val = raw_specs.get(f.id, None)
        if val is None or val == "":
            clean_specs[f.id] = None
        elif f.type == "number":
            if isinstance(val, bool):
                clean_specs[f.id] = None
            elif isinstance(val, (int, float)):
                clean_specs[f.id] = val
            else:
                try:
                    num = float(str(val).strip())
                    clean_specs[f.id] = int(num) if num.is_integer() else num
                except ValueError:
                    clean_specs[f.id] = None
        elif f.type == "boolean":
            clean_specs[f.id] = val if isinstance(val, bool) else None
        elif f.type == "enum":
            s = str(val).strip()
            clean_specs[f.id] = s if (not f.options or s in f.options) else None
        elif f.type == "string_array":
            if isinstance(val, list):
                clean_specs[f.id] = [str(x).strip() for x in val if str(x).strip()]
            else:
                clean_specs[f.id] = None
        else:
            clean_specs[f.id] = str(val).strip()
    payload["specs"] = clean_specs

    record = ProductRecord.model_validate(payload)
    errors = validate_product_against_schema(record, schema)
    if errors:
        logger.warning("Dropping invalid record %s: %s", record.id, errors[0])
        return None
    return record


class LLMEnricher:
    """Enriches scraped evidence into validated ProductRecord objects (10x batch supported)."""

    def __init__(self) -> None:
        self.provider = os.getenv("LLM_PROVIDER", "gemini").strip().lower()
        primary = os.getenv(
            "LLM_MODEL",
            "gemini-3.5-flash-lite" if self.provider == "gemini" else "gpt-4o-mini",
        )
        if self.provider == "gemini":
            # Multi-model automatic failover chain for deprecation (404) & quota (429) resilience
            default_chain = [
                primary,
                "gemini-3.5-flash-lite",
                "gemini-3.5-flash",
                "gemini-2.5-flash-lite",
                "gemini-2.5-flash",
            ]
            self.gemini_models = list(dict.fromkeys(m for m in default_chain if m))
        else:
            self.gemini_models = [primary]
        self.model = primary

    def is_configured(self) -> bool:
        if self.provider == "gemini":
            return bool(os.getenv("GEMINI_API_KEY"))
        return bool(os.getenv("OPENAI_API_KEY"))

    def enrich_batch(
        self,
        schema: CategorySchema,
        items: list[PChomeItem],
    ) -> list[ProductRecord]:
        """Enrich up to 10 marketplace items in a single LLM request (10x quota efficiency)."""
        if not items:
            return []

        system_instruction = _build_batch_instruction(schema)
        lines = [f"### 待清洗 {schema.name} 候選清單（共 {len(items)} 筆）"]
        for idx, it in enumerate(items, 1):
            lines.append(
                f"{idx}. [{it.source}] 品名：{it.name} | 參考價：{it.origin_price or it.price} TWD | 簡介：{it.describe[:260]}"
            )
        user_prompt = "\n".join(lines)

        raw_json = self._call_llm(system_instruction, user_prompt)
        parsed = json.loads(raw_json)
        raw_list = parsed.get("products", []) if isinstance(parsed, dict) else parsed
        if not isinstance(raw_list, list):
            return []

        valid_records: list[ProductRecord] = []
        for entry in raw_list:
            try:
                rec = _normalize_record_payload(entry, schema)
                if rec is not None:
                    valid_records.append(rec)
            except Exception as exc:  # noqa: BLE001
                logger.warning("Skipped malformed batch item: %s", str(exc)[:120])
        return valid_records

    def enrich_product(
        self,
        schema: CategorySchema,
        evidence: CollectedEvidence,
        existing: ProductRecord | None = None,
    ) -> ProductRecord:
        batch_items = evidence.pchome_items[:1] or [
            PChomeItem(
                prod_id="manual",
                name=evidence.query,
                describe=evidence.to_prompt_context()[:1200],
                price=existing.msrp_twd if existing else None,
                origin_price=existing.msrp_twd if existing else None,
                url="",
                source="綜合來源",
            )
        ]
        records = self.enrich_batch(schema, batch_items)
        if not records:
            raise ValueError(f"SKIP_NON_PRODUCT: {evidence.query}")
        return records[0]

    def _call_llm(self, system_instruction: str, user_prompt: str) -> str:
        if self.provider == "gemini":
            return self._call_gemini_with_fallback(system_instruction, user_prompt)
        if self.provider == "openai_compatible":
            return self._call_openai_compatible(system_instruction, user_prompt)
        raise ValueError(f"Unsupported LLM_PROVIDER: {self.provider!r}")

    def _call_gemini_with_fallback(self, system_instruction: str, user_prompt: str) -> str:
        from google import genai
        from google.genai import types

        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            raise RuntimeError("Missing GEMINI_API_KEY environment variable")

        client = genai.Client(api_key=api_key)
        all_quota_exhausted = True
        last_exc: Exception | None = None

        for model_name in self.gemini_models:
            for attempt in range(1, 3):
                try:
                    response = client.models.generate_content(
                        model=model_name,
                        contents=user_prompt,
                        config=types.GenerateContentConfig(
                            system_instruction=system_instruction,
                            temperature=0.1,
                            response_mime_type="application/json",
                        ),
                    )
                    if not response.text:
                        raise RuntimeError("Gemini returned empty response")
                    return response.text
                except Exception as exc:  # noqa: BLE001
                    last_exc = exc
                    msg = str(exc)
                    if "429" in msg or "RESOURCE_EXHAUSTED" in msg:
                        logger.warning("Model %s hit 429 quota; trying fallback...", model_name)
                        break
                    if "404" in msg or "NOT_FOUND" in msg:
                        logger.warning("Model %s unavailable (404); trying fallback...", model_name)
                        all_quota_exhausted = False
                        break
                    all_quota_exhausted = False
                    if ("503" in msg or "UNAVAILABLE" in msg) and attempt < 2:
                        time.sleep(4)
                        continue
                    break

        if all_quota_exhausted:
            raise QuotaExhaustedError(f"All Gemini models hit 429 quota: {last_exc}")
        raise RuntimeError(f"Gemini enrichment failed: {last_exc}")

    def _call_openai_compatible(self, system_instruction: str, user_prompt: str) -> str:
        from openai import OpenAI

        api_key = os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise RuntimeError("Missing OPENAI_API_KEY environment variable")

        base_url = os.getenv("OPENAI_BASE_URL")
        client = OpenAI(api_key=api_key, base_url=base_url or None)
        response = client.chat.completions.create(
            model=self.model,
            temperature=0.1,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": system_instruction},
                {"role": "user", "content": user_prompt},
            ],
        )
        content = response.choices[0].message.content
        if not content:
            raise RuntimeError("OpenAI-compatible endpoint returned empty response")
        return content
