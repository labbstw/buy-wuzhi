"""Backfill CLEAN, text-free official brand website product images ONLY.

Strictly rejects e-commerce marketplace CDNs (PChome ecimg.tw, momo, Shopee,
Coupang, Yahoo, etc.) which stamp promotional text banners onto thumbnails.
Only extracts clean product studio images from official brand pages
(`links.official`) via Schema.org Product JSON-LD or `og:image` / `twitter:image`.
"""

from __future__ import annotations

import json
import re
import time
from pathlib import Path
from typing import Any
from urllib.parse import urljoin, urlparse

import httpx

REPO_ROOT = Path(__file__).resolve().parent.parent
PRODUCTS_DIR = REPO_ROOT / "data" / "products"

BLOCKED_IMAGE_HOSTS = (
    "ecimg.tw",
    "pchome.com.tw",
    "momoshop.com.tw",
    "shopee.tw",
    "susercontent.com",
    "coupang.com",
    "coupangcdn.com",
    "yahoo.com",
    "rakuten.com.tw",
    "ruten.com.tw",
)

BAD_IMAGE_PATTERNS = (
    "logo",
    "favicon",
    "icon",
    "banner",
    "promo",
    "event",
    "placeholder",
    "default-og",
    "share-default",
)


def is_clean_official_image(url: str) -> bool:
    if not url or not url.startswith("https://"):
        return False
    try:
        parsed = urlparse(url)
    except Exception:
        return False
    host = (parsed.hostname or "").lower()
    if any(b in host for b in BLOCKED_IMAGE_HOSTS):
        return False
    lower_path = (parsed.path or "").lower()
    if any(bad in lower_path for bad in BAD_IMAGE_PATTERNS):
        return False
    if lower_path.endswith((".svg", ".ico", ".gif")):
        return False
    return True


def extract_official_image_from_html(html: str, base_url: str) -> str | None:
    # 1. Try Schema.org Product JSON-LD "image"
    for match in re.finditer(
        r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
        html,
        flags=re.IGNORECASE | re.DOTALL,
    ):
        try:
            data = json.loads(match.group(1).strip())
        except Exception:
            continue
        nodes = data if isinstance(data, list) else [data]
        for node in nodes:
            if not isinstance(node, dict):
                continue
            if node.get("@type") == "Product" and node.get("image"):
                img = node["image"]
                cand = img[0] if isinstance(img, list) and img else (img.get("url") if isinstance(img, dict) else img)
                if isinstance(cand, str):
                    resolved = urljoin(base_url, cand.strip())
                    if is_clean_official_image(resolved):
                        return resolved

    # 2. Fallback to og:image / twitter:image on official product page
    for pattern in (
        r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']',
        r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image["\']',
        r'<meta[^>]+name=["\']twitter:image["\'][^>]+content=["\']([^"\']+)["\']',
    ):
        m = re.search(pattern, html, flags=re.IGNORECASE)
        if m:
            resolved = urljoin(base_url, m.group(1).strip())
            if is_clean_official_image(resolved):
                return resolved

    return None


def main() -> None:
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/131.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.8",
    }

    total_added = 0
    total_checked = 0
    max_attempts = 80

    with httpx.Client(headers=headers, timeout=10.0, follow_redirects=True) as client:
        for prod_path in sorted(PRODUCTS_DIR.glob("*.json")):
            data = json.loads(prod_path.read_text(encoding="utf-8"))
            products = data.get("products") or []
            changed = False
            added = 0

            for p in products:
                # Purge any e-commerce promo image if present
                existing = p.get("image")
                if isinstance(existing, str) and not is_clean_official_image(existing):
                    p.pop("image", None)
                    changed = True

                if isinstance(p.get("image"), str) and is_clean_official_image(p["image"]):
                    continue

                official_url = str((p.get("links") or {}).get("official") or "").strip()
                if not official_url.startswith("https://"):
                    continue
                if total_checked >= max_attempts:
                    continue

                total_checked += 1
                try:
                    resp = client.get(official_url)
                    if resp.status_code == 200 and "text/html" in resp.headers.get("content-type", ""):
                        img = extract_official_image_from_html(resp.text, str(resp.url))
                        if img:
                            p["image"] = img
                            added += 1
                            total_added += 1
                            changed = True
                except Exception:
                    pass
                time.sleep(0.4)

            if changed:
                prod_path.write_text(
                    json.dumps(data, ensure_ascii=False, indent=2) + "\n",
                    encoding="utf-8",
                )
                if added > 0:
                    print(f"[backfill-official-images] {prod_path.stem}: +{added} clean official images", flush=True)

    print(
        f"[backfill-official-images] DONE: +{total_added} clean official brand images (checked {total_checked} official URLs).",
        flush=True,
    )


if __name__ == "__main__":
    main()
