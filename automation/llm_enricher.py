"""Structured LLM enrichment using Gemini (google-genai) with OpenAI-compatible fallback."""

from __future__ import annotations

import json
import logging
import os
from datetime import date
from typing import Any

from schemas import (
    CategorySchema,
    ProductRecord,
    slugify_product_id,
    validate_product_against_schema,
)
from scraper import CollectedEvidence

logger = logging.getLogger(__name__)


def _build_system_instruction(schema: CategorySchema) -> str:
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

    schema_json = json.dumps(fields_spec, ensure_ascii=False, indent=2)

    return f"""你是「BUY物誌」台灣 3C 與家電深度規格資料庫的資深資料編輯。
你的任務是根據提供的原始商品資料（PChome 24h、品牌官網與 PTT 社群討論），
產出嚴格符合格式的單一商品 JSON 物件，屬於品類 `{schema.categoryId}`（{schema.name}）。

【絕對遵守規則】
1. 全面使用台灣繁體中文用語（例如：螢幕、瓦數、坪數、保固、CP 值）。
2. `specs` 物件必須完整包含下方 Schema 的每一個欄位 ID；**查無確切資料的欄位必須明確填入 `null`，嚴禁編造或猜測數值**。
3. 若欄位有 `allowed_options`，填入的值必須完全符合其中之一，否則填 `null`。
4. `msrp_twd` 填入官方參考定價（整數台幣），若無法確定則填 `null`。
5. `pros` 與 `cons` 請依據 PTT 討論與真實規格客觀整理，每項至少 2 條，勿寫空泛行銷詞彙。
6. `releaseYear` 請填入台灣上市年份（例如 2023、2024），若查無確切年份則填 `null`；若為上市超過 5 年但仍在台灣通路熱賣的長銷型號，請將 `isEvergreen` 設為 `true`、`lifecycleStatus` 設為 `"evergreen"`。
7. `priceUpdatedAt` 與 `last_updated` 填入今日日期 `{date.today().isoformat()}`。
8. 如果抓到的商品明顯是「耗材、濾網、配件、線材、支架、遙控器、福利品重複款」而非 `{schema.name}` 主機本體，請只回傳 `{{"skip": true, "reason": "非主機商品"}}`。
9. 僅回傳合法 JSON 物件，不要加任何 markdown 說明文字。

【必須包含的頂層 JSON 結構】
{{
  "id": "brand-model-slug（僅小寫英數與連字號）",
  "categoryId": "{schema.categoryId}",
  "brand": "品牌中文與英文名（例如 Panasonic 國際牌、ASUS ROG）",
  "model": "純型號（例如 F-Y28GX、PG32UCDM）",
  "name": "完整繁中商品名稱",
  "tagline": "一句話定位（15~40字）",
  "buyingTip": "一句實務選購建議或注意點",
  "msrp_twd": 12900,
  "priceUpdatedAt": "{date.today().isoformat()}",
  "releaseYear": 2024,
  "isEvergreen": false,
  "lifecycleStatus": "active",
  "last_updated": "{date.today().isoformat()}",
  "specs": {{ ...本品類所有欄位... }},
  "pros": ["亮點1", "亮點2"],
  "cons": ["注意點1", "注意點2"],
  "links": {{"shopee": null, "momo": null, "pchome": null, "official": null}},
  "sources": ["PChome 24h", "品牌官網 / PTT 討論"]
}}

【本品類 Schema 欄位定義】
{schema_json}
"""


class LLMEnricher:
    """Enriches scraped evidence into validated ProductRecord objects."""

    def __init__(self) -> None:
        self.provider = os.getenv("LLM_PROVIDER", "gemini").strip().lower()
        self.model = os.getenv(
            "LLM_MODEL",
            "gemini-2.5-flash" if self.provider == "gemini" else "gpt-4o-mini",
        )

    def is_configured(self) -> bool:
        if self.provider == "gemini":
            return bool(os.getenv("GEMINI_API_KEY"))
        return bool(os.getenv("OPENAI_API_KEY"))

    def enrich_product(
        self,
        schema: CategorySchema,
        evidence: CollectedEvidence,
        existing: ProductRecord | None = None,
    ) -> ProductRecord:
        system_instruction = _build_system_instruction(schema)
        user_prompt = evidence.to_prompt_context()

        if existing is not None:
            user_prompt += (
                "\n\n### 現有資料庫紀錄（若新資料無異動可沿用正確欄位，若有更新請覆寫）\n"
                + existing.model_dump_json(indent=2)
            )

        if self.provider == "gemini":
            raw_json = self._call_gemini(system_instruction, user_prompt)
        elif self.provider == "openai_compatible":
            raw_json = self._call_openai_compatible(system_instruction, user_prompt)
        else:
            raise ValueError(f"Unsupported LLM_PROVIDER: {self.provider!r}")

        payload = json.loads(raw_json)
        if isinstance(payload, dict) and payload.get("skip"):
            raise ValueError(f"SKIP_NON_PRODUCT: {payload.get('reason', 'non-product')}")

        payload["categoryId"] = schema.categoryId
        if not payload.get("id"):
            payload["id"] = slugify_product_id(
                str(payload.get("brand", "item")),
                str(payload.get("model", evidence.query)),
            )
        else:
            payload["id"] = slugify_product_id(
                str(payload.get("brand", "item")),
                str(payload.get("model", payload["id"])),
            )

        # Normalize specs against schema types (coerce invalid enum/types safely to None)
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
        schema_errors = validate_product_against_schema(record, schema)
        if schema_errors:
            raise ValueError(
                "Schema validation failed after LLM enrichment:\n- "
                + "\n- ".join(schema_errors)
            )
        return record

    def _call_gemini(self, system_instruction: str, user_prompt: str) -> str:
        import time
        from google import genai
        from google.genai import types

        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            raise RuntimeError("Missing GEMINI_API_KEY environment variable")

        client = genai.Client(api_key=api_key)
        last_exc: Exception | None = None
        for attempt in range(1, 4):
            try:
                response = client.models.generate_content(
                    model=self.model,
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
                if ("503" in msg or "429" in msg or "UNAVAILABLE" in msg) and attempt < 3:
                    wait_s = attempt * 4
                    logger.warning("Gemini transient error (%s); retrying in %ds...", msg[:80], wait_s)
                    time.sleep(wait_s)
                    continue
                raise
        raise RuntimeError(f"Gemini failed after retries: {last_exc}")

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
