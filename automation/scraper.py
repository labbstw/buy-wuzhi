"""Modular scrapers for PChome 24h public search API, official pages, and PTT boards."""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import quote_plus

import httpx
from bs4 import BeautifulSoup

logger = logging.getLogger(__name__)

DEFAULT_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.8",
}


@dataclass
class PChomeItem:
    prod_id: str
    name: str
    describe: str
    price: int | None
    origin_price: int | None
    url: str
    source: str = "PChome 24h"


@dataclass
class PttThread:
    title: str
    url: str
    excerpt: str


@dataclass
class CollectedEvidence:
    query: str
    pchome_items: list[PChomeItem] = field(default_factory=list)
    ptt_threads: list[PttThread] = field(default_factory=list)
    official_text: str | None = None

    def to_prompt_context(self) -> str:
        parts: list[str] = [f"### 查詢目標：{self.query}"]

        if self.pchome_items:
            parts.append("\n### 台灣電商（PChome 24h / momo / 酷澎）公開商品資訊")
            for item in self.pchome_items[:5]:
                parts.append(
                    f"- 來源：{item.source}\n"
                    f"  品名：{item.name}\n"
                    f"  參考價：{item.origin_price or item.price} TWD（活動價：{item.price}）\n"
                    f"  簡介：{item.describe[:600]}\n"
                    f"  網址：{item.url}"
                )

        if self.official_text:
            parts.append("\n### 品牌官網規格節錄")
            parts.append(self.official_text[:3000])

        if self.ptt_threads:
            parts.append("\n### PTT 台灣社群真實討論與評價")
            for th in self.ptt_threads[:4]:
                parts.append(f"- 標題：{th.title}\n  網址：{th.url}\n  內容節錄：{th.excerpt[:900]}")

        return "\n".join(parts)


class SpecScraper:
    """HTTP scraper with polite rate limiting and exponential backoff retries."""

    def __init__(
        self,
        timeout_sec: float = 15.0,
        min_delay_sec: float = 1.2,
        max_retries: int = 3,
    ) -> None:
        self.min_delay_sec = min_delay_sec
        self.max_retries = max_retries
        self._last_request_ts = 0.0
        self._momo_403_count = 0
        self._coupang_403_count = 0
        self.client = httpx.Client(
            headers=DEFAULT_HEADERS,
            timeout=timeout_sec,
            follow_redirects=True,
            cookies={"over18": "1"},
        )

    def close(self) -> None:
        self.client.close()

    def __enter__(self) -> SpecScraper:
        return self

    def __exit__(self, *_: Any) -> None:
        self.close()

    def _polite_wait(self) -> None:
        elapsed = time.monotonic() - self._last_request_ts
        if elapsed < self.min_delay_sec:
            time.sleep(self.min_delay_sec - elapsed)
        self._last_request_ts = time.monotonic()

    def _get_with_retry(self, url: str) -> httpx.Response | None:
        for attempt in range(1, self.max_retries + 1):
            self._polite_wait()
            try:
                resp = self.client.get(url)
                if resp.status_code == 200:
                    return resp
                logger.warning(
                    "HTTP %s for %s (attempt %d/%d)",
                    resp.status_code,
                    url,
                    attempt,
                    self.max_retries,
                )
            except httpx.HTTPError as exc:
                logger.warning(
                    "Request error for %s: %s (attempt %d/%d)",
                    url,
                    exc,
                    attempt,
                    self.max_retries,
                )
            time.sleep(min(2**attempt, 8))
        return None

    def search_pchome(
        self, keyword: str, limit: int = 5, page: int = 1
    ) -> list[PChomeItem]:
        """Fetch product listings from PChome 24h public search JSON API (v4.3)."""
        url = (
            "https://ecshweb.pchome.com.tw/search/v4.3/all/results"
            f"?q={quote_plus(keyword)}&page={page}&sort=sale/dc"
        )
        resp = self._get_with_retry(url)
        if not resp:
            return []

        try:
            payload = resp.json()
        except ValueError:
            return []

        prods = payload.get("Prods") or payload.get("prods") or []
        results: list[PChomeItem] = []
        for raw in prods[:limit]:
            prod_id = str(raw.get("Id") or raw.get("id") or "").strip()
            name = str(raw.get("Name") or raw.get("name") or "").strip()
            if not prod_id or not name:
                continue
            price = raw.get("Price") if raw.get("Price") is not None else raw.get("price")
            origin_price = (
                raw.get("OriginPrice")
                if raw.get("OriginPrice") is not None
                else raw.get("originPrice")
            )
            describe = str(raw.get("Describe") or raw.get("describe") or "").strip()
            results.append(
                PChomeItem(
                    prod_id=prod_id,
                    name=name,
                    describe=describe,
                    price=int(price) if isinstance(price, (int, float)) else None,
                    origin_price=(
                        int(origin_price)
                        if isinstance(origin_price, (int, float))
                        else None
                    ),
                    url=f"https://24h.pchome.com.tw/prod/{prod_id}",
                )
            )
        return results

    def search_pchome_paginated(
        self, keyword: str, max_pages: int = 3, per_page: int = 20
    ) -> list[PChomeItem]:
        """Paginated discovery on PChome 24h to collect full catalog coverage."""
        collected: list[PChomeItem] = []
        seen_ids: set[str] = set()
        for page in range(1, max_pages + 1):
            batch = self.search_pchome(keyword, limit=per_page, page=page)
            if not batch:
                break
            for item in batch:
                if item.prod_id not in seen_ids:
                    seen_ids.add(item.prod_id)
                    collected.append(item)
            if len(batch) < per_page:
                break
        return collected

    def search_momo_public(self, keyword: str, limit: int = 10) -> list[PChomeItem]:
        """Politely fetch public momo mobile search listings; gracefully skip if blocked."""
        if self._momo_403_count >= 2:
            return []
        url = f"https://m.momoshop.com.tw/search.momo?searchKeyword={quote_plus(keyword)}"
        self._polite_wait()
        try:
            resp = self.client.get(url)
            if resp.status_code != 200:
                if resp.status_code in (403, 429):
                    self._momo_403_count += 1
                logger.info("momo public search returned HTTP %s; skipping gracefully.", resp.status_code)
                return []
            html = resp.text
            if "captcha" in html.lower() or "access denied" in html.lower():
                logger.info("momo returned bot verification page; skipping gracefully.")
                return []
            soup = BeautifulSoup(html, "html.parser")
            results: list[PChomeItem] = []
            for card in soup.select("li.goodsItemLi, div.goodsItemLi, a.goodsUrl")[:limit]:
                title_el = card.select_one(".prdName, .goodsName, h3") or card
                name = title_el.get_text(" ", strip=True)
                if not name or len(name) < 5:
                    continue
                price_el = card.select_one(".price b, .price, .prdPrice")
                price_val: int | None = None
                if price_el:
                    digits = "".join(ch for ch in price_el.get_text() if ch.isdigit())
                    if digits:
                        price_val = int(digits)
                href = card.get("href") or (card.select_one("a") or {}).get("href") or ""
                full_url = href if href.startswith("http") else f"https://m.momoshop.com.tw{href}"
                results.append(
                    PChomeItem(
                        prod_id=f"momo-{abs(hash(name)) % 10**8}",
                        name=name[:120],
                        describe=name,
                        price=price_val,
                        origin_price=price_val,
                        url=full_url,
                        source="momo購物網",
                    )
                )
            return results
        except Exception as exc:  # noqa: BLE001
            logger.info("momo public search skipped (%s)", str(exc)[:80])
            return []

    def search_coupang_public(self, keyword: str, limit: int = 10) -> list[PChomeItem]:
        """Politely fetch public Coupang TW search listings; gracefully skip if blocked."""
        if self._coupang_403_count >= 2:
            return []
        url = f"https://www.tw.coupang.com/search?q={quote_plus(keyword)}"
        self._polite_wait()
        try:
            resp = self.client.get(url)
            if resp.status_code != 200:
                if resp.status_code in (403, 429):
                    self._coupang_403_count += 1
                logger.info("Coupang TW public search returned HTTP %s; skipping gracefully.", resp.status_code)
                return []
            html = resp.text
            if "captcha" in html.lower() or "access denied" in html.lower() or "turnstile" in html.lower():
                logger.info("Coupang TW returned anti-bot page; skipping gracefully.")
                return []
            soup = BeautifulSoup(html, "html.parser")
            results: list[PChomeItem] = []
            for card in soup.select("li.search-product, a.search-product-link")[:limit]:
                name_el = card.select_one(".name, [class*='title']")
                if not name_el:
                    continue
                name = name_el.get_text(" ", strip=True)
                if not name or len(name) < 5:
                    continue
                price_el = card.select_one(".price-value, [class*='price']")
                price_val: int | None = None
                if price_el:
                    digits = "".join(ch for ch in price_el.get_text() if ch.isdigit())
                    if digits:
                        price_val = int(digits)
                href = card.get("href") or (card.select_one("a") or {}).get("href") or ""
                full_url = href if href.startswith("http") else f"https://www.tw.coupang.com{href}"
                results.append(
                    PChomeItem(
                        prod_id=f"coupang-{abs(hash(name)) % 10**8}",
                        name=name[:120],
                        describe=name,
                        price=price_val,
                        origin_price=price_val,
                        url=full_url,
                        source="酷澎 Coupang",
                    )
                )
            return results
        except Exception as exc:  # noqa: BLE001
            logger.info("Coupang TW public search skipped (%s)", str(exc)[:80])
            return []

    def discover_across_marketplaces(
        self, keyword: str, max_pages: int = 2, per_page: int = 20
    ) -> list[PChomeItem]:
        """Collect product candidates across PChome 24h, momo, and Coupang TW."""
        items: list[PChomeItem] = []
        items.extend(self.search_pchome_paginated(keyword, max_pages=max_pages, per_page=per_page))
        items.extend(self.search_momo_public(keyword, limit=8))
        items.extend(self.search_coupang_public(keyword, limit=8))
        return items

    def check_evergreen_heat(
        self, query: str, ptt_board: str | None = None
    ) -> bool:
        """Check whether an older (>5y) model still has active market/search heat."""
        pchome_hits = self.search_pchome(query, limit=2)
        if pchome_hits:
            return True
        if ptt_board:
            ptt_hits = self.fetch_ptt_discussions(ptt_board, query, limit=1)
            if ptt_hits:
                return True
        return False

    def fetch_ptt_discussions(
        self, board: str, keyword: str, limit: int = 3
    ) -> list[PttThread]:
        """Fetch public PTT web board search results and extract post + push excerpts."""
        search_url = (
            f"https://www.ptt.cc/bbs/{board}/search?q={quote_plus(keyword)}"
        )
        resp = self._get_with_retry(search_url)
        if not resp:
            return []

        soup = BeautifulSoup(resp.text, "html.parser")
        links: list[tuple[str, str]] = []
        for entry in soup.select("div.r-ent div.title a"):
            title = entry.get_text(strip=True)
            href = entry.get("href")
            if not href or not title:
                continue
            links.append((title, f"https://www.ptt.cc{href}"))
            if len(links) >= limit:
                break

        threads: list[PttThread] = []
        for title, post_url in links:
            post_resp = self._get_with_retry(post_url)
            if not post_resp:
                continue
            post_soup = BeautifulSoup(post_resp.text, "html.parser")
            main_content = post_soup.select_one("#main-content")
            if not main_content:
                continue
            # Remove metadata headers to keep clean body & push comments
            for meta in main_content.select("div.article-metaline, div.article-metaline-right"):
                meta.decompose()
            text = " ".join(main_content.get_text(" ", strip=True).split())
            threads.append(PttThread(title=title, url=post_url, excerpt=text[:1200]))

        return threads

    def fetch_official_text(self, url: str) -> str | None:
        """Fetch and clean plain text from an official product spec URL."""
        resp = self._get_with_retry(url)
        if not resp:
            return None
        soup = BeautifulSoup(resp.text, "html.parser")
        for tag in soup(["script", "style", "noscript", "svg", "footer", "nav"]):
            tag.decompose()
        text = " ".join(soup.get_text(" ", strip=True).split())
        return text[:4000] if text else None

    def collect_for_model(
        self,
        query: str,
        ptt_board: str | None = None,
        official_url: str | None = None,
    ) -> CollectedEvidence:
        evidence = CollectedEvidence(query=query)
        evidence.pchome_items = self.search_pchome(query, limit=4)
        if ptt_board:
            evidence.ptt_threads = self.fetch_ptt_discussions(ptt_board, query, limit=3)
        if official_url:
            evidence.official_text = self.fetch_official_text(official_url)
        return evidence
