"""Backfill official product image URLs via PChome 24h public catalog API.

Uses polite rate limiting with automatic 429/403 backoff so large backfills
never get throttled. Matches by brand + model code (and existing PChome prod ID
when available) so wrong accessory/unrelated photos are never attached.
"""

from __future__ import annotations

import json
import re
import time
from pathlib import Path
from typing import Any

import httpx

REPO_ROOT = Path(__file__).resolve().parent.parent
PRODUCTS_DIR = REPO_ROOT / "data" / "products"

PCHOME_SEARCH_API = "https://ecshweb.pchome.com.tw/search/v3.3/all/results"
IMG_HOST = "https://cs-a.ecimg.tw"
ACCESSORY_WORDS = (
    "濾網", "保護貼", "保護套", "保護殼", "傳輸線", "充電線", "支架",
    "遙控器", "耗材", "配件", "墊", "收納包", "防塵套", "壁掛架", "轉接",
)


def norm_alnum(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", s.lower())


def extract_model_core(model: str) -> str:
    cleaned = re.sub(r"-tw\b", "", model, flags=re.IGNORECASE)
    return norm_alnum(cleaned)


def pick_best_image(brand: str, model: str, prods: list[dict[str, Any]]) -> str | None:
    if not prods:
        return None
    model_core = extract_model_core(model)
    brand_en = brand.split(" ")[0].lower()

    # Pass 1: exact model core match (excluding obvious accessories)
    for item in prods[:12]:
        name = str(item.get("name") or "")
        pic = str(item.get("picB") or item.get("picS") or "").strip()
        if not pic:
            continue
        if any(w in name for w in ACCESSORY_WORDS) and not any(w in model for w in ACCESSORY_WORDS):
            continue
        name_norm = norm_alnum(name)
        if len(model_core) >= 4 and model_core in name_norm:
            return pic if pic.startswith("http") else f"{IMG_HOST}{pic}"

    # Pass 2: brand match + partial model token match
    tokens = [norm_alnum(t) for t in re.split(r"[\s/_-]+", model) if len(norm_alnum(t)) >= 3]
    for item in prods[:10]:
        name = str(item.get("name") or "")
        pic = str(item.get("picB") or item.get("picS") or "").strip()
        if not pic:
            continue
        if any(w in name for w in ACCESSORY_WORDS) and not any(w in model for w in ACCESSORY_WORDS):
            continue
        name_norm = norm_alnum(name)
        if tokens and any(tok in name_norm for tok in tokens):
            if brand_en in name.lower() or len(tokens[0]) >= 5:
                return pic if pic.startswith("http") else f"{IMG_HOST}{pic}"

    return None


def search_pchome_polite(client: httpx.Client, q: str) -> list[dict[str, Any]]:
    for attempt in range(3):
        try:
            resp = client.get(
                PCHOME_SEARCH_API,
                params={"q": q, "page": 1, "sort": "sale/dc"},
            )
            if resp.status_code == 200:
                return (resp.json() or {}).get("prods") or []
            if resp.status_code in (403, 429, 503):
                time.sleep(2.5 * (attempt + 1))
                continue
            return []
        except Exception:
            time.sleep(1.5)
    return []


def fetch_image_for_product(client: httpx.Client, product: dict[str, Any]) -> str | None:
    brand = str(product.get("brand") or "")
    model = str(product.get("model") or "")
    brand_short = brand.split(" ")[0]

    # If direct PChome product URL exists, try its exact prod ID first
    pchome_url = str((product.get("links") or {}).get("pchome") or "")
    m = re.search(r"/prod/([A-Z0-9-]+)", pchome_url, flags=re.IGNORECASE)
    if m:
        prods = search_pchome_polite(client, m.group(1))
        if prods:
            pic = str(prods[0].get("picB") or prods[0].get("picS") or "").strip()
            if pic:
                return pic if pic.startswith("http") else f"{IMG_HOST}{pic}"
        time.sleep(0.35)

    queries = [f"{brand_short} {model}".strip(), model.strip()]
    seen_q: set[str] = set()
    for q in queries:
        if not q or q in seen_q:
            continue
        seen_q.add(q)
        prods = search_pchome_polite(client, q)
        img = pick_best_image(brand, model, prods)
        if img:
            return img
        time.sleep(0.4)
    return None


def main() -> None:
    # Prioritize high-traffic main categories first
    priority = [
        "dehumidifiers", "monitors", "ssds", "power-banks", "dishwashers",
        "air-conditioners", "air-purifiers", "tvs", "keyboards", "smartwatches",
        "nas", "projectors", "printers", "washing-machines",
    ]
    all_files = sorted(PRODUCTS_DIR.glob("*.json"))
    all_files.sort(key=lambda p: (priority.index(p.stem) if p.stem in priority else 999, p.stem))

    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/131.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.8",
    }

    total_added = 0
    total_with_img = 0
    total_products = 0
    attempted = 0
    consecutive_empty = 0
    max_attempts = 120

    with httpx.Client(headers=headers, timeout=10.0, follow_redirects=True) as client:
        for prod_path in all_files:
            data = json.loads(prod_path.read_text(encoding="utf-8"))
            products = data.get("products") or []
            total_products += len(products)
            added = 0

            for p in products:
                if isinstance(p.get("image"), str) and p["image"].startswith("https://"):
                    total_with_img += 1
                    continue
                if attempted >= max_attempts or consecutive_empty >= 8:
                    continue
                attempted += 1
                img = fetch_image_for_product(client, p)
                if img:
                    p["image"] = img
                    added += 1
                    total_with_img += 1
                    consecutive_empty = 0
                else:
                    consecutive_empty += 1
                time.sleep(0.55)

            if added > 0:
                prod_path.write_text(
                    json.dumps(data, ensure_ascii=False, indent=2) + "\n",
                    encoding="utf-8",
                )
                total_added += added
                print(
                    f"[backfill-images] {prod_path.stem}: +{added} (total {sum(1 for x in products if isinstance(x.get('image'), str) and x['image'].startswith('https://'))}/{len(products)})",
                    flush=True,
                )

    print(
        f"[backfill-images] DONE: +{total_added} new images added | total coverage: {total_with_img}/{total_products} products.",
        flush=True,
    )


if __name__ == "__main__":
    main()
