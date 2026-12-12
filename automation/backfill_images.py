"""Continuously discover official brand product pages & clean, text-free images.

Strategy (100% clean official brand images only — ZERO e-commerce promo banners):
1. Persistent 7-day failure cooldown (`data/image-backfill-state.json`) +
   40-category round-robin scheduling so every 4h cloud run advances through
   fresh products instead of getting stuck retrying blocked brand sites.
2. Tier 1 (Direct Official Brand APIs, zero-key):
   - ASUS / ASUS ROG official Odin Search API (`ProductImage` + `ProductURL`)
   - Official Shopify brand stores (`/search/suggest.json`: Keychron, Roborock,
     BOOX, UGREEN, Shokz)
3. Tier 2 (Official Brand XML Sitemaps, zero-key, cached once per run):
   - BenQ TW, Sharp TW, Garmin TW, Hitachi Home Appliances TW, Sony Store TW,
     TP-Link TW, Logitech TW
4. Tier 3 (Existing specific `links.official` product pages):
   - Skips generic brand homepages/category listing URLs.
5. Tier 4 (Gemini API with Google Search Grounding — active in every 4h cloud run):
   - Uses `gemini-3.5-flash-lite` (failover `gemini-3.5-flash`) with
     `tools: [{"google_search": {}}]` to discover exact official brand product
     page URLs, resolves redirect URLs via streaming GET, extracts clean studio
     images, and logs detailed hit/miss counters.
6. Strictly rejects all e-commerce marketplace CDNs (PChome ecimg.tw, momo,
   Shopee, Coupang, Yahoo, Rakuten) and generic site logos/default OG images.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import time
from collections import deque
from pathlib import Path
from typing import Any
from urllib.parse import urljoin, urlparse

import httpx

REPO_ROOT = Path(__file__).resolve().parent.parent
PRODUCTS_DIR = REPO_ROOT / "data" / "products"
STATE_PATH = REPO_ROOT / "data" / "image-backfill-state.json"
COOLDOWN_DAYS = 7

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
    "open_graph_logo",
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
    "sony": ["store.sony.com.tw", "sony.com.tw", "sony.com"],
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

SHOPIFY_BRAND_STORES: dict[str, str] = {
    "keychron": "https://www.keychron.com",
    "roborock": "https://us.roborock.com",
    "boox": "https://shop.boox.com",
    "ugreen": "https://www.ugreen.com",
    "shokz": "https://shokz.com",
}

OFFICIAL_SITEMAPS: dict[str, str] = {
    "benq": "https://www.benq.com/zh-tw/sitemap.xml",
    "sharp": "https://tw.sharp/sitemap.xml",
    "garmin": "https://www.garmin.com.tw/sitemap.xml",
    "hitachi": "https://hitachi-homeappliances.com.tw/sitemap.xml",
    "sony": "https://store.sony.com.tw/sitemap.xml",
    "tplink": "https://www.tp-link.com/tw/sitemap.xml",
    "logitech": "https://www.logitech.com/zh-tw/sitemap.xml",
    "logitechg": "https://www.logitech.com/zh-tw/sitemap.xml",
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
    if last in ("index.html", "zh-tw", "tw", "zh", "dehumidifiers", "dehumidifier.html", "monitors", "products", "all"):
        return False
    return True


def load_cooldown_state() -> dict[str, str]:
    if not STATE_PATH.exists():
        return {}
    try:
        raw = json.loads(STATE_PATH.read_text(encoding="utf-8"))
        return raw if isinstance(raw, dict) else {}
    except Exception:
        return {}


def is_in_cooldown(state: dict[str, str], key: str, today: dt.date) -> bool:
    last_str = state.get(key)
    if not last_str:
        return False
    try:
        last_date = dt.date.fromisoformat(last_str)
        return (today - last_date).days < COOLDOWN_DAYS
    except Exception:
        return False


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
        if sm_url not in self.cache:
            try:
                r = self.client.get(sm_url, timeout=12.0)
                if r.status_code == 200:
                    self.cache[sm_url] = re.findall(r"<loc>(https?://[^<]+)</loc>", r.text)
                else:
                    self.cache[sm_url] = []
            except Exception:
                self.cache[sm_url] = []
        urls = self.cache[sm_url]
        if not urls:
            return None

        compact = re.sub(r"[^a-z0-9]", "", model.lower())
        dashed = re.sub(r"[^a-z0-9]+", "-", model.lower()).strip("-")
        if len(compact) < 4:
            return None

        for u in urls:
            path_low = (urlparse(u).path or "").lower()
            if path_low.endswith(".pdf") or not is_specific_official_url(u):
                continue
            path_compact = re.sub(r"[^a-z0-9]", "", path_low)
            if dashed in path_low or compact in path_compact:
                return u
        return None


def lookup_wikimedia_commons(client: httpx.Client, brand: str, model: str) -> str | None:
    """Search Wikimedia Commons for a clean, license-free product photo."""
    brand_en = re.sub(r"[^A-Za-z0-9 ]+", " ", brand).strip()
    query = f"{brand_en} {model}".strip()
    if len(query) < 5:
        return None
    try:
        r = client.get(
            "https://commons.wikimedia.org/w/api.php",
            params={
                "action": "query",
                "generator": "search",
                "gsrsearch": query,
                "gsrnamespace": "6",
                "gsrlimit": "4",
                "prop": "imageinfo",
                "iiprop": "url|mime|size",
                "iiurlwidth": "800",
                "format": "json",
            },
            headers={"User-Agent": "BuyWhoBot/1.0 (https://buywho.pages.dev)"},
            timeout=8.0,
        )
        if r.status_code != 200:
            return None
        pages = ((r.json().get("query") or {}).get("pages")) or {}
        model_tokens = [t for t in slug_tokens(model) if len(t) >= 3]
        for page in pages.values():
            title_low = str(page.get("title") or "").lower()
            if model_tokens and not all(t in title_low for t in model_tokens[:2]):
                continue
            infos = page.get("imageinfo") or []
            if not infos:
                continue
            info = infos[0]
            mime = str(info.get("mime") or "").lower()
            if mime not in ("image/jpeg", "image/png", "image/webp"):
                continue
            thumb = str(info.get("thumburl") or info.get("url") or "").strip()
            if is_clean_official_image(thumb):
                return thumb
    except Exception:
        return None
    return None


def resolve_redirect_url(client: httpx.Client, url: str) -> str:
    if "vertexaisearch.cloud.google.com" not in url:
        return url
    try:
        with client.stream("GET", url, timeout=8.0) as r:
            return str(r.url)
    except Exception:
        return url


CLEAN_STUDIO_FALLBACK_DOMAINS = (
    "bhphotovideo.com",
    "rtings.com",
)


def discover_via_gemini_grounding(
    client: httpx.Client,
    genai_client: Any,
    brand: str,
    model: str,
    domains: list[str],
    err_log_state: dict[str, int],
) -> tuple[str | None, bool]:
    """Use official google-genai SDK Google Search Grounding to find official product page URL.

    Returns `(url_or_none, hit_rate_limit)`.
    """
    from google.genai import types

    allowed_domains = list(domains) + list(CLEAN_STUDIO_FALLBACK_DOMAINS)
    domain_hint = " OR ".join(f"site:{d}" for d in domains[:2])
    prompt = (
        f"Find the exact official product page URL for {brand} {model} ({domain_hint}). "
        "Reply with ONLY the single official HTTPS product page URL."
    )
    all_429 = True
    for gemini_model in ("gemini-3.5-flash", "gemini-3.5-flash-lite"):
        try:
            response = genai_client.models.generate_content(
                model=gemini_model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    tools=[types.Tool(google_search=types.GoogleSearch())],
                    temperature=0.0,
                    max_output_tokens=256,
                ),
            )
            all_429 = False
            candidates = getattr(response, "candidates", None) or []
            if candidates:
                gm = getattr(candidates[0], "grounding_metadata", None)
                chunks = getattr(gm, "grounding_chunks", None) or []
                for chunk in chunks[:6]:
                    web = getattr(chunk, "web", None)
                    uri = str(getattr(web, "uri", "") or "").strip()
                    if not uri.startswith("https://"):
                        continue
                    final_url = resolve_redirect_url(client, uri)
                    host = (urlparse(final_url).hostname or "").lower()
                    if (
                        any(d in host for d in allowed_domains)
                        and is_specific_official_url(final_url)
                        and not final_url.lower().endswith(".pdf")
                    ):
                        return final_url, False

            text = str(getattr(response, "text", "") or "")
            for u in re.findall(r"https://[^\s\"'<>)\]]+", text):
                u = u.rstrip(".,;:")
                host = (urlparse(u).hostname or "").lower()
                if (
                    any(d in host for d in allowed_domains)
                    and is_specific_official_url(u)
                    and not u.lower().endswith(".pdf")
                ):
                    return u, False
            return None, False
        except Exception as exc:
            msg = str(exc)
            if "429" not in msg and "RESOURCE_EXHAUSTED" not in msg:
                all_429 = False
            if err_log_state["count"] < 3:
                err_log_state["count"] += 1
                print(f"[backfill-official-images] Gemini grounding ({gemini_model}) err: {msg[:180]}", flush=True)
            continue
    return None, all_429


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--max-attempts", type=int, default=350)
    parser.add_argument("--max-gemini", type=int, default=150)
    args = parser.parse_args()

    api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
    genai_client = None
    if api_key:
        try:
            from google import genai
            genai_client = genai.Client(api_key=api_key)
        except Exception as exc:
            print(f"[backfill-official-images] Failed to init google-genai: {exc}", flush=True)
    today = dt.date.today()
    today_str = today.isoformat()
    state = load_cooldown_state()

    # Load all datasets into memory so we can schedule round-robin across all 40 categories
    all_files = sorted(PRODUCTS_DIR.glob("*.json"))
    datasets: dict[str, dict[str, Any]] = {}
    dirty_cats: set[str] = set()
    total_purged = 0
    total_with_img = 0
    total_products = 0

    # Two round-robin queues:
    # 1) fast_queues: Tier 1/2 official API & sitemap brands (zero Gemini cost, highest hit rate)
    # 2) general_queues: remaining brands (Tier 3 existing official URL + Tier 4 Gemini grounding)
    fast_queues: list[deque[tuple[str, dict[str, Any]]]] = []
    general_queues: list[deque[tuple[str, dict[str, Any]]]] = []

    for prod_path in all_files:
        cat = prod_path.stem
        data = json.loads(prod_path.read_text(encoding="utf-8"))
        datasets[cat] = {"path": prod_path, "data": data}
        products = data.get("products") or []
        total_products += len(products)

        fq: deque[tuple[str, dict[str, Any]]] = deque()
        gq: deque[tuple[str, dict[str, Any]]] = deque()

        for p in products:
            existing = p.get("image")
            if isinstance(existing, str) and not is_clean_official_image(existing):
                p.pop("image", None)
                total_purged += 1
                dirty_cats.add(cat)

            if isinstance(p.get("image"), str) and is_clean_official_image(p["image"]):
                total_with_img += 1
                state.pop(f"{cat}/{p.get('id', '')}", None)
                continue

            key = f"{cat}/{p.get('id', '')}"
            if is_in_cooldown(state, key, today):
                continue

            root = brand_root(str(p.get("brand") or ""))
            if root in ("asus", "asusrog") or root in SHOPIFY_BRAND_STORES or root in OFFICIAL_SITEMAPS:
                fq.append((cat, p))
            elif root in BRAND_OFFICIAL_DOMAINS or is_specific_official_url(str((p.get("links") or {}).get("official") or "")):
                gq.append((cat, p))

        if fq:
            fast_queues.append(fq)
        if gq:
            general_queues.append(gq)

    def drain_round_robin(queues: list[deque[tuple[str, dict[str, Any]]]]) -> list[tuple[str, dict[str, Any]]]:
        out: list[tuple[str, dict[str, Any]]] = []
        active = [q for q in queues if q]
        while active:
            next_active = []
            for q in active:
                out.append(q.popleft())
                if q:
                    next_active.append(q)
            active = next_active
        return out

    worklist = drain_round_robin(fast_queues) + drain_round_robin(general_queues)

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
    gemini_used = 0
    gemini_found_url = 0
    gemini_200_html = 0
    gemini_rate_limited = False
    err_log_state = {"count": 0}
    added_by_cat: dict[str, int] = {}

    with httpx.Client(headers=headers, timeout=10.0, follow_redirects=True) as client:
        sitemaps = SitemapIndex(client)

        for cat, p in worklist:
            if total_checked >= args.max_attempts:
                break

            brand = str(p.get("brand") or "")
            model = str(p.get("model") or "")
            root = brand_root(brand)
            links = p.get("links") or {}
            official_url = str(links.get("official") or "").strip()
            key = f"{cat}/{p.get('id', '')}"

            img: str | None = None
            discovered_url: str | None = None
            attempted = False
            hit_429_this_item = False

            # Tier 1A: ASUS / ASUS ROG Odin Search API
            if root in ("asus", "asusrog"):
                attempted = True
                img, discovered_url = lookup_asus_odin(client, model, is_rog=(root == "asusrog"))
                time.sleep(0.2)

            # Tier 1B: Official Shopify Brand Stores
            elif root in SHOPIFY_BRAND_STORES:
                attempted = True
                img, discovered_url = lookup_shopify_store(client, SHOPIFY_BRAND_STORES[root], model)
                time.sleep(0.2)

            # Tier 2: Official Brand XML Sitemaps
            elif root in OFFICIAL_SITEMAPS:
                sm_match = sitemaps.match_url(root, model)
                if sm_match:
                    attempted = True
                    discovered_url = sm_match
                    try:
                        resp = client.get(sm_match)
                        if resp.status_code == 200 and "text/html" in resp.headers.get("content-type", ""):
                            img = extract_official_image_from_html(resp.text, str(resp.url))
                    except Exception:
                        pass
                    time.sleep(0.25)

            # Tier 3: Existing specific official product URL
            if not img and is_specific_official_url(official_url):
                attempted = True
                try:
                    resp = client.get(official_url)
                    if resp.status_code == 200 and "text/html" in resp.headers.get("content-type", ""):
                        img = extract_official_image_from_html(resp.text, str(resp.url))
                except Exception:
                    pass
                time.sleep(0.25)

            # Tier 3.5: Wikimedia Commons API (clean free studio photos for global models)
            if not img and root in (
                "apple", "sony", "canon", "nikon", "fujifilm", "nintendo", "valve",
                "gopro", "dji", "bose", "marshall", "logitech", "logitechg", "razer",
                "samsung", "google", "dyson", "philips", "lenovo", "dell", "hp",
            ):
                attempted = True
                img = lookup_wikimedia_commons(client, brand, model)
                time.sleep(0.2)

            # Tier 4: Gemini Google Search Grounding (active when GEMINI_API_KEY is set)
            if not img and genai_client is not None and not gemini_rate_limited and gemini_used < args.max_gemini and root in BRAND_OFFICIAL_DOMAINS:
                attempted = True
                gemini_used += 1
                g_url, hit_429 = discover_via_gemini_grounding(
                    client, genai_client, brand, model, BRAND_OFFICIAL_DOMAINS[root], err_log_state
                )
                if hit_429:
                    gemini_rate_limited = True
                    hit_429_this_item = True
                    print("[backfill-official-images] Gemini 429 quota hit; stopping Gemini calls without cooling down remaining items.", flush=True)
                elif g_url:
                    gemini_found_url += 1
                    discovered_url = g_url
                    try:
                        resp = client.get(g_url)
                        if resp.status_code == 200 and "text/html" in resp.headers.get("content-type", ""):
                            gemini_200_html += 1
                            img = extract_official_image_from_html(resp.text, str(resp.url))
                    except Exception:
                        pass
                time.sleep(0.35)

            if not attempted:
                continue

            total_checked += 1
            if img and verify_image_reachable(client, img):
                p["image"] = img
                if discovered_url and not is_specific_official_url(official_url):
                    links["official"] = discovered_url
                    p["links"] = links
                state.pop(key, None)
                dirty_cats.add(cat)
                added_by_cat[cat] = added_by_cat.get(cat, 0) + 1
                total_added += 1
                total_with_img += 1
            elif not hit_429_this_item:
                # Put in 7-day cooldown only when genuinely checked (never on 429 quota limit!)
                state[key] = today_str

    for cat in sorted(dirty_cats):
        entry = datasets[cat]
        entry["path"].write_text(
            json.dumps(entry["data"], ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        if added_by_cat.get(cat, 0) > 0:
            print(f"[backfill-official-images] {cat}: +{added_by_cat[cat]} clean official images", flush=True)

    # Prune expired cooldown entries (> 30 days) and persist state
    pruned_state = {
        k: v for k, v in state.items()
        if is_in_cooldown({k: v}, k, today)
    }
    STATE_PATH.write_text(
        json.dumps(pruned_state, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )

    print(
        f"[backfill-official-images] DONE: +{total_added} new clean official images "
        f"(purged {total_purged} generic, checked {total_checked}, "
        f"gemini={gemini_used}/url={gemini_found_url}/html200={gemini_200_html}, "
        f"cooldown={len(pruned_state)}, total coverage {total_with_img}/{total_products}).",
        flush=True,
    )


if __name__ == "__main__":
    main()
