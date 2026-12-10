"""Continuously discover official brand product pages & clean, text-free images.

Strategy (100% clean official brand images only — ZERO e-commerce promo banners):
1. Tier 1 (Direct Official Brand APIs, zero-key):
   - ASUS / ASUS ROG official Odin Search API (`ProductImage` + `ProductURL`)
   - Official Shopify brand stores (`/search/suggest.json`: Keychron, Roborock,
     BOOX, UGREEN, Shokz, etc.)
2. Tier 2 (Official Brand XML Sitemaps, zero-key, cached once per run):
   - BenQ TW, Sharp TW, Garmin TW, Hitachi Home Appliances TW
   - Matches normalized model slug against sitemap `<loc>` URLs, fetches the
     official product page, and extracts Schema.org `Product.image` / `og:image`.
3. Tier 3 (Existing specific `links.official` product pages):
   - Skips generic brand homepages/category listing URLs, fetches specific
     product pages, and extracts clean official images.
4. Tier 4 (Gemini API with Google Search Grounding — active in every 4h cloud run):
   - When `GEMINI_API_KEY` is set, calls `gemini-3.5-flash-lite` (failover to
     `gemini-3.5-flash`) with `tools: [{"google_search": {}}]` to discover the
     exact official brand product page URL for remaining missing-image products,
     verifies the official domain, extracts the clean studio image, and saves
     both `image` and `links.official`.
5. Strictly rejects all e-commerce marketplace CDNs (PChome ecimg.tw, momo,
   Shopee, Coupang, Yahoo, Rakuten) and generic site logos/default OG images.
"""

from __future__ import annotations

import argparse
import json
import os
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
    "duckduckgo.com",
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
    "share-image",
    "og-default",
    "social-share",
    "global-og-image",
    "meta-tag-preview-image",
    "img_synology",
    "/static/og.jpg",
    "/static/og.png",
)

# Brand ASCII root -> official brand website domain(s)
BRAND_OFFICIAL_DOMAINS: dict[str, list[str]] = {
    "panasonic": ["panasonic.com"],
    "hitachi": ["hitachi-homeappliances.com.tw", "taiwan-hitachi.com.tw", "hitachi.com.tw"],
    "mitsubishi": ["mitsubishielectric.com.tw"],
    "mitsubishiheavy": ["mhi-air.com.tw", "mhi.com"],
    "lg": ["lg.com"],
    "samsung": ["samsung.com"],
    "sharp": ["tw.sharp", "sharp.com.tw"],
    "daikin": ["hotaidev.com.tw", "daikin.com.tw"],
    "whirlpool": ["whirlpool.com.tw"],
    "chimei": ["electronics.chimei.com.tw", "chimei.com.tw"],
    "sampo": ["sampo.com.tw"],
    "heran": ["heran.com.tw"],
    "honeywell": ["honeywell.com", "hengstyle.com"],
    "dyson": ["dyson.tw", "dyson.com"],
    "philips": ["philips.com.tw", "philips.com"],
    "bosch": ["bosch-home.com.tw", "bosch-home.com"],
    "asus": ["asus.com"],
    "asusrog": ["rog.asus.com", "asus.com"],
    "acer": ["acer.com"],
    "dell": ["dell.com"],
    "benq": ["benq.com"],
    "msi": ["msi.com"],
    "gigabyte": ["gigabyte.com"],
    "sony": ["sony.com.tw", "sony.com"],
    "apple": ["apple.com"],
    "xiaomi": ["mi.com"],
    "anker": ["anker.com", "anker.tw"],
    "garmin": ["garmin.com.tw", "garmin.com"],
    "logitech": ["logitech.com", "logitechg.com"],
    "logitechg": ["logitechg.com", "logitech.com"],
    "razer": ["razer.com"],
    "keychron": ["keychron.com", "keychron.com.tw"],
    "kingston": ["kingston.com"],
    "crucial": ["crucial.tw", "crucial.com"],
    "wd": ["westerndigital.com", "sandisk.com"],
    "sandisk": ["sandisk.com", "westerndigital.com"],
    "synology": ["synology.com"],
    "qnap": ["qnap.com"],
    "tplink": ["tp-link.com"],
    "epson": ["epson.com.tw"],
    "canon": ["tw.canon", "canon.com.tw"],
    "brother": ["brother.tw"],
    "fujifilm": ["fujifilm.com"],
    "dji": ["dji.com"],
    "insta360": ["insta360.com"],
    "gopro": ["gopro.com"],
    "roborock": ["roborock.com", "us.roborock.com", "roborocktw.com"],
    "dreame": ["dreame.tw", "dreametech.com"],
    "ecovacs": ["ecovacs.com"],
    "bose": ["bose.tw", "bose.com"],
    "jbl": ["jbl.com"],
    "marshall": ["marshall.com"],
    "sonos": ["sonos.com"],
    "edifier": ["edifier.com"],
    "shure": ["shure.com"],
    "balmuda": ["balmuda.com.tw", "balmuda.com"],
    "delonghi": ["delonghi.com"],
    "breville": ["breville.com"],
    "xgimi": ["xgimi.com"],
    "lenovo": ["lenovo.com"],
    "hp": ["hp.com"],
    "innergie": ["myinnergie.com"],
    "nintendo": ["nintendo.tw", "nintendo.com"],
    "valve": ["steampowered.com"],
    "rakutenkobo": ["kobo.com"],
    "boox": ["boox.com", "shop.boox.com"],
    "blueair": ["blueair.com"],
    "electrolux": ["electrolux.com.tw"],
    "toshiba": ["toshiba-lifestyle.com"],
    "tcl": ["tcl.com"],
    "viewsonic": ["viewsonic.com"],
    "ugreen": ["ugreen.com"],
    "shokz": ["shokz.com"],
    "vornado": ["vornado.com"],
    "vitamix": ["vitamix.com"],
    "aoc": ["aoc.com"],
}

# Official Shopify brand stores supporting `/search/suggest.json`
SHOPIFY_BRAND_STORES: dict[str, str] = {
    "keychron": "https://www.keychron.com",
    "roborock": "https://us.roborock.com",
    "boox": "https://shop.boox.com",
    "ugreen": "https://www.ugreen.com",
    "shokz": "https://shokz.com",
}

# Official XML sitemaps supporting fast local model-slug lookup
OFFICIAL_SITEMAPS: dict[str, str] = {
    "benq": "https://www.benq.com/zh-tw/sitemap.xml",
    "sharp": "https://tw.sharp/sitemap.xml",
    "garmin": "https://www.garmin.com.tw/sitemap.xml",
    "hitachi": "https://hitachi-homeappliances.com.tw/sitemap.xml",
}


def brand_root(brand: str) -> str:
    return re.sub(r"[^a-z0-9]", "", brand.lower())


def slug_tokens(text: str) -> list[str]:
    return [t for t in re.split(r"[^a-z0-9]+", text.lower()) if len(t) >= 2]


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


def is_specific_official_url(url: str) -> bool:
    """Return True if URL looks like a specific product page, not a generic homepage/category."""
    if not url.startswith("https://"):
        return False
    parsed = urlparse(url)
    path = (parsed.path or "").strip("/")
    if not path:
        return False
    segs = [s for s in path.split("/") if s]
    if len(segs) <= 1:
        return False
    last = segs[-1].lower()
    if last in ("index.html", "zh-tw", "tw", "zh", "dehumidifiers", "dehumidifier.html", "monitors", "products"):
        return False
    return True


def extract_official_image_from_html(html: str, base_url: str) -> str | None:
    # 1. Schema.org Product JSON-LD "image"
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
                cand = (
                    img[0]
                    if isinstance(img, list) and img
                    else (img.get("url") if isinstance(img, dict) else img)
                )
                if isinstance(cand, str):
                    resolved = urljoin(base_url, cand.strip())
                    if is_clean_official_image(resolved):
                        return resolved

    # 2. og:image / twitter:image on official product page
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


def verify_image_reachable(client: httpx.Client, img_url: str) -> bool:
    try:
        r = client.head(img_url, timeout=6.0)
        if r.status_code == 200:
            ct = r.headers.get("content-type", "").lower()
            cl = r.headers.get("content-length")
            if cl and cl.isdigit() and int(cl) < 3000:
                return False
            return ct.startswith("image/") or ct == ""
        if r.status_code in (403, 405):
            r2 = client.get(img_url, headers={"Range": "bytes=0-1024"}, timeout=6.0)
            return r2.status_code in (200, 206)
    except Exception:
        return False
    return False


def lookup_asus_odin(client: httpx.Client, model: str, is_rog: bool) -> tuple[str | None, str | None]:
    """Query official ASUS Odin Search API for clean ProductImage + ProductURL."""
    # Strip parenthetical notes like "(UX3405)" -> try main token too
    queries = [model]
    m_paren = re.search(r"\(([A-Za-z0-9\-]+)\)", model)
    if m_paren:
        queries.insert(0, m_paren.group(1))
    sys_codes = ["rog", "asus"] if is_rog else ["asus", "rog"]
    for q in queries:
        for sys_code in sys_codes:
            try:
                r = client.get(
                    "https://odinapi.asus.com/recent-data/apiv2/SearchResult",
                    params={
                        "SystemCode": sys_code,
                        "WebsiteCode": "tw",
                        "SearchKey": q,
                        "SearchType": "products",
                        "Pages": "1",
                        "PageSize": "5",
                    },
                    timeout=8.0,
                )
                if r.status_code != 200:
                    continue
                items = (r.json().get("Result") or {}).get("List") or []
                q_norm = re.sub(r"[^a-z0-9]", "", q.lower())
                for item in items:
                    name = re.sub(r"<[^>]+>", "", str(item.get("Name") or ""))
                    part = str(item.get("SalesModelName") or item.get("PartNo") or "")
                    combined = re.sub(r"[^a-z0-9]", "", f"{name} {part}".lower())
                    if q_norm and q_norm not in combined and not any(t in combined for t in slug_tokens(q) if len(t) >= 4):
                        continue
                    img = str(item.get("ProductImage") or "").strip()
                    if img.startswith("//"):
                        img = "https:" + img
                    elif img.startswith("/"):
                        img = "https://www.asus.com" + img
                    prod_url = str(item.get("ProductURL") or "").strip()
                    if is_clean_official_image(img):
                        return img, (prod_url if prod_url.startswith("https://") else None)
            except Exception:
                continue
    return None, None


def lookup_shopify_store(client: httpx.Client, store_base: str, model: str) -> tuple[str | None, str | None]:
    """Query official Shopify store `/search/suggest.json` for clean studio product image."""
    try:
        r = client.get(
            f"{store_base}/search/suggest.json",
            params={"q": model, "resources[type]": "product"},
            timeout=8.0,
        )
        if r.status_code != 200:
            return None, None
        prods = (((r.json().get("resources") or {}).get("results") or {}).get("products")) or []
        tokens = slug_tokens(model)
        for prod in prods[:5]:
            title_low = str(prod.get("title") or "").lower()
            if tokens and not all(t in title_low for t in tokens[:2]):
                continue
            img = prod.get("image") or (prod.get("featured_image") or {}).get("url") or ""
            img = str(img).strip()
            if img.startswith("//"):
                img = "https:" + img
            rel_url = str(prod.get("url") or "").split("?")[0]
            prod_url = urljoin(store_base, rel_url) if rel_url else None
            if is_clean_official_image(img):
                return img, prod_url
    except Exception:
        return None, None
    return None, None


class SitemapIndex:
    def __init__(self, client: httpx.Client) -> None:
        self.client = client
        self.cache: dict[str, list[str]] = {}

    def match_url(self, root: str, model: str) -> str | None:
        sm_url = OFFICIAL_SITEMAPS.get(root)
        if not sm_url:
            return None
        if root not in self.cache:
            try:
                r = self.client.get(sm_url, timeout=12.0)
                if r.status_code == 200:
                    self.cache[root] = re.findall(r"<loc>(https?://[^<]+)</loc>", r.text)
                else:
                    self.cache[root] = []
            except Exception:
                self.cache[root] = []
        urls = self.cache[root]
        if not urls:
            return None

        # Normalize model to tight slug (e.g. "EX2710Q", "Forerunner 265" -> "forerunner-265")
        compact = re.sub(r"[^a-z0-9]", "", model.lower())
        dashed = re.sub(r"[^a-z0-9]+", "-", model.lower()).strip("-")
        if len(compact) < 4:
            return None

        # Prefer exact dashed or compact match in URL path
        for u in urls:
            path_low = (urlparse(u).path or "").lower()
            if path_low.endswith(".pdf"):
                continue
            path_compact = re.sub(r"[^a-z0-9]", "", path_low)
            if dashed in path_low or compact in path_compact:
                return u
        return None


def discover_via_gemini_grounding(
    client: httpx.Client, api_key: str, brand: str, model: str, domains: list[str]
) -> str | None:
    """Use official Gemini API Google Search Grounding to find exact official brand product URL."""
    domain_hint = " OR ".join(f"site:{d}" for d in domains[:2])
    prompt = (
        f"Find the exact official product page URL for {brand} {model} on {domain_hint}. "
        "Reply with ONLY the single official HTTPS product page URL (no markdown, no explanation)."
    )
    for gemini_model in ("gemini-3.5-flash-lite", "gemini-3.5-flash"):
        try:
            r = client.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{gemini_model}:generateContent",
                params={"key": api_key},
                json={
                    "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                    "tools": [{"google_search": {}}],
                    "generationConfig": {"temperature": 0.0, "maxOutputTokens": 256},
                },
                timeout=15.0,
            )
            if r.status_code != 200:
                continue
            payload = r.json()
            candidates = payload.get("candidates") or []
            if not candidates:
                continue
            cand = candidates[0]

            # 1. Check grounding chunks first (real Google Search verified URLs)
            gm = cand.get("groundingMetadata") or {}
            for chunk in (gm.get("groundingChunks") or [])[:5]:
                web = chunk.get("web") or {}
                uri = str(web.get("uri") or "").strip()
                title = str(web.get("title") or "").lower()
                if not uri.startswith("https://"):
                    continue
                # Resolve Vertex AI grounding redirect if needed
                final_url = uri
                if "vertexaisearch.cloud.google.com" in uri:
                    try:
                        rr = client.head(uri, timeout=8.0)
                        final_url = str(rr.url)
                    except Exception:
                        continue
                host = (urlparse(final_url).hostname or "").lower()
                if any(d in host for d in domains) and is_specific_official_url(final_url) and not final_url.lower().endswith(".pdf"):
                    return final_url
                if any(d in title for d in domains) and is_specific_official_url(final_url):
                    return final_url

            # 2. Fallback: parse direct URL from model text if it matches official domains
            text = "".join(
                p.get("text", "") for p in ((cand.get("content") or {}).get("parts") or [])
            )
            for u in re.findall(r"https://[^\s\"'<>)\]]+", text):
                u = u.rstrip(".,;:")
                host = (urlparse(u).hostname or "").lower()
                if any(d in host for d in domains) and is_specific_official_url(u) and not u.lower().endswith(".pdf"):
                    return u
        except Exception:
            continue
    return None


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--max-attempts", type=int, default=80)
    parser.add_argument("--max-gemini", type=int, default=40)
    args = parser.parse_args()

    api_key = (os.getenv("GEMINI_API_KEY") or "").strip()

    priority = [
        "dehumidifiers", "monitors", "ssds", "power-banks", "dishwashers",
        "air-conditioners", "air-purifiers", "tvs", "keyboards", "smartwatches",
        "nas", "projectors", "printers", "washing-machines", "robot-vacuums",
        "mice", "routers", "soundbars", "mini-pcs", "gan-chargers",
        "laptops", "smartphones", "headphones", "tablets", "action-cameras",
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
    total_purged = 0
    total_checked = 0
    gemini_used = 0
    total_with_img = 0
    total_products = 0

    with httpx.Client(headers=headers, timeout=10.0, follow_redirects=True) as client:
        sitemaps = SitemapIndex(client)

        for prod_path in all_files:
            data = json.loads(prod_path.read_text(encoding="utf-8"))
            products = data.get("products") or []
            total_products += len(products)
            changed = False
            added = 0

            for p in products:
                existing = p.get("image")
                if isinstance(existing, str) and not is_clean_official_image(existing):
                    p.pop("image", None)
                    total_purged += 1
                    changed = True

                if isinstance(p.get("image"), str) and is_clean_official_image(p["image"]):
                    total_with_img += 1
                    continue

                if total_checked >= args.max_attempts:
                    continue

                brand = str(p.get("brand") or "")
                model = str(p.get("model") or "")
                root = brand_root(brand)
                links = p.get("links") or {}
                official_url = str(links.get("official") or "").strip()

                img: str | None = None
                discovered_url: str | None = None

                # Tier 1A: ASUS / ASUS ROG Odin Search API
                if root in ("asus", "asusrog"):
                    total_checked += 1
                    img, discovered_url = lookup_asus_odin(client, model, is_rog=(root == "asusrog"))
                    time.sleep(0.25)

                # Tier 1B: Official Shopify Brand Stores
                elif root in SHOPIFY_BRAND_STORES:
                    total_checked += 1
                    img, discovered_url = lookup_shopify_store(client, SHOPIFY_BRAND_STORES[root], model)
                    time.sleep(0.25)

                # Tier 2: Official Brand XML Sitemaps
                elif root in OFFICIAL_SITEMAPS:
                    sm_match = sitemaps.match_url(root, model)
                    if sm_match:
                        total_checked += 1
                        discovered_url = sm_match
                        try:
                            resp = client.get(sm_match)
                            if resp.status_code == 200 and "text/html" in resp.headers.get("content-type", ""):
                                img = extract_official_image_from_html(resp.text, str(resp.url))
                        except Exception:
                            pass
                        time.sleep(0.3)

                # Tier 3: Existing specific official product URL
                if not img and is_specific_official_url(official_url):
                    total_checked += 1
                    try:
                        resp = client.get(official_url)
                        if resp.status_code == 200 and "text/html" in resp.headers.get("content-type", ""):
                            img = extract_official_image_from_html(resp.text, str(resp.url))
                    except Exception:
                        pass
                    time.sleep(0.3)

                # Tier 4: Gemini Google Search Grounding (active when GEMINI_API_KEY is set)
                if not img and api_key and gemini_used < args.max_gemini and root in BRAND_OFFICIAL_DOMAINS:
                    total_checked += 1
                    gemini_used += 1
                    g_url = discover_via_gemini_grounding(
                        client, api_key, brand, model, BRAND_OFFICIAL_DOMAINS[root]
                    )
                    if g_url:
                        discovered_url = g_url
                        try:
                            resp = client.get(g_url)
                            if resp.status_code == 200 and "text/html" in resp.headers.get("content-type", ""):
                                img = extract_official_image_from_html(resp.text, str(resp.url))
                        except Exception:
                            pass
                    time.sleep(0.4)

                if img and verify_image_reachable(client, img):
                    p["image"] = img
                    if discovered_url and not is_specific_official_url(official_url):
                        links["official"] = discovered_url
                        p["links"] = links
                    added += 1
                    total_added += 1
                    total_with_img += 1
                    changed = True

            if changed:
                prod_path.write_text(
                    json.dumps(data, ensure_ascii=False, indent=2) + "\n",
                    encoding="utf-8",
                )
                if added > 0:
                    print(f"[backfill-official-images] {prod_path.stem}: +{added} clean official images", flush=True)

    print(
        f"[backfill-official-images] DONE: +{total_added} new clean official images "
        f"(purged {total_purged} generic, checked {total_checked}, gemini={gemini_used}, "
        f"total coverage {total_with_img}/{total_products}).",
        flush=True,
    )


if __name__ == "__main__":
    main()
