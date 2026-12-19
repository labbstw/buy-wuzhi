"""BUY物誌 automated spec database updater.

Retention Policy:
  - Products released within the last 5 years are fully tracked and kept (`active`).
  - Products older than 5 years are checked for ongoing market/search heat;
    long-selling models remain listed (`evergreen`), while discontinued cold models
    are marked `archived` and hidden from the storefront.

Usage:
  python automation/run_update.py --category all --dry-run
  python automation/run_update.py --category all --full-catalog --max-items 0
  python automation/run_update.py --validate-only
"""

from __future__ import annotations

import argparse
import json
import logging
import random
import re
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

# Allow running as `python automation/run_update.py` from repo root
AUTOMATION_DIR = Path(__file__).resolve().parent
REPO_ROOT = AUTOMATION_DIR.parent
DATA_ROOT = REPO_ROOT / "data"
if str(AUTOMATION_DIR) not in sys.path:
    sys.path.insert(0, str(AUTOMATION_DIR))

from llm_enricher import LLMEnricher, QuotaExhaustedError
from schemas import (
    CategorySchema,
    ProductDataset,
    ProductRecord,
    load_category_schema,
    load_product_dataset,
    validate_product_against_schema,
)
from scraper import CollectedEvidence, PChomeItem, SpecScraper

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger("buywuzhi.updater")

TZ_TAIPEI = timezone(timedelta(hours=8))

ACCESSORY_KEYWORDS = (
    "濾網", "耗材", "排水管", "支架", "壁掛", "保護貼", "玻璃貼", "線材", "傳輸線",
    "充電線", "轉接", "遙控器", "集水盒", "清潔", "防塵套", "福利品", "展示機", "二手",
    "加購", "配件", "保護殼", "防摔殼", "手機殼", "平板殼", "皮套", "保護套", "矽膠套",
    "耳機殼", "收納包", "內膽包", "鍵盤膜", "鏡頭貼", "鏡頭蓋", "背帶", "掛繩", "腳架",
    "自拍棒", "2入", "二入", "雙入", "兩入", "組合", "超值組",
    "禮盒", "防潮箱", "除濕袋", "除濕盒", "乾燥劑", "除濕棒", "烘鞋機",
    "電視盒", "延長線", "集線器", "變壓器", "電源線", "保護膜", "抗藍光片", "掛燈", "螢幕燈",
)

MIN_PRICE_BY_CATEGORY: dict[str, int] = {
    "laptops": 12000,
    "smartphones": 5000,
    "tablets": 4000,
    "graphics-cards": 6000,
    "cameras": 10000,
    "action-cameras": 4000,
    "handheld-consoles": 6000,
    "headphones": 1200,
    "e-readers": 3000,
    "speakers": 1200,
    "toaster-ovens": 1200,
    "webcams-mics": 800,
    "monitors": 3000,
    "tvs": 8000,
    "dehumidifiers": 3500,
    "air-conditioners": 12000,
    "washing-machines": 8000,
    "refrigerators": 8000,
    "dishwashers": 8000,
    "robot-vacuums": 5000,
    "cordless-vacuums": 3000,
    "projectors": 4000,
    "printers": 2000,
    "nas": 3500,
    "mini-pcs": 5000,
    "coffee-machines": 3000,
    "soundbars": 2500,
}

MODEL_TOKEN_RE = re.compile(r"\b[A-Za-z]{1,6}[0-9][A-Za-z0-9-]{2,16}\b")


def extract_model_signature(text: str) -> str | None:
    """Extract likely alphanumeric model code for pre-LLM deduplication."""
    candidates = MODEL_TOKEN_RE.findall(text)
    ignore = {"4K", "2K", "8K", "1080P", "2160P", "144HZ", "160HZ", "165HZ", "180HZ", "240HZ", "360HZ", "480HZ", "HDR400", "HDR600", "HDR1000", "HDR10", "DP1", "DP2", "HDMI2", "USB3", "TYPEC", "65W", "90W", "96W", "100W", "12L", "10L", "16L", "18L", "20L", "25L", "6L", "8L"}
    for tok in candidates:
        up = tok.upper()
        if up in ignore or up.endswith(("HZ", "W", "MS", "DB", "KG", "MM", "CM", "L")):
            continue
        return up
    return None


def load_watchlist() -> dict[str, Any]:
    path = AUTOMATION_DIR / "watchlist.json"
    return json.loads(path.read_text(encoding="utf-8"))


def validate_all_datasets(categories: list[str]) -> bool:
    """Strictly validate all existing product JSON files against their schemas."""
    all_ok = True
    for cat_id in categories:
        schema = load_category_schema(DATA_ROOT, cat_id)
        dataset = load_product_dataset(DATA_ROOT, cat_id)
        seen_ids: set[str] = set()
        cat_errors: list[str] = []

        for product in dataset.products:
            if product.id in seen_ids:
                cat_errors.append(f"[{product.id}] duplicate product id")
            seen_ids.add(product.id)
            cat_errors.extend(validate_product_against_schema(product, schema))

        if cat_errors:
            all_ok = False
            logger.error(
                "Category %s failed validation (%d errors):", cat_id, len(cat_errors)
            )
            for err in cat_errors:
                logger.error("  - %s", err)
        else:
            active_cnt = sum(1 for p in dataset.products if p.lifecycleStatus != "archived")
            evergreen_cnt = sum(
                1
                for p in dataset.products
                if p.isEvergreen or p.lifecycleStatus == "evergreen"
            )
            logger.info(
                "Category %s validated OK (%d active / %d total, %d evergreen, %d schema fields)",
                cat_id,
                active_cnt,
                len(dataset.products),
                evergreen_cnt,
                len(schema.fields),
            )
    return all_ok


def merge_product(
    existing_list: list[ProductRecord], incoming: ProductRecord
) -> tuple[list[ProductRecord], str]:
    """Merge incoming record by id or normalized model, preserving manual affiliate links."""
    norm_model = re.sub(r"[^a-z0-9]", "", incoming.model.strip().lower())
    for idx, current in enumerate(existing_list):
        cur_norm = re.sub(r"[^a-z0-9]", "", current.model.strip().lower())
        if current.id == incoming.id or (norm_model and cur_norm == norm_model):
            merged_links = current.links.model_copy()
            for field_name in ("shopee", "momo", "pchome", "coupang", "official"):
                if not getattr(merged_links, field_name):
                    setattr(
                        merged_links, field_name, getattr(incoming.links, field_name)
                    )

            updated = incoming.model_copy(
                update={
                    "id": current.id,
                    "links": merged_links,
                    "image": current.image or incoming.image,
                    "imageAlt": current.imageAlt or incoming.imageAlt,
                    "isEvergreen": current.isEvergreen or incoming.isEvergreen,
                }
            )
            new_list = list(existing_list)
            new_list[idx] = updated
            return new_list, "updated"

    return [*existing_list, incoming], "added"


def apply_lifecycle_policy(
    products: list[ProductRecord],
    scraper: SpecScraper | None,
    ptt_board: str | None,
    *,
    recent_years: int = 5,
    keep_evergreen: bool = True,
    check_live_heat: bool = False,
) -> tuple[list[ProductRecord], dict[str, int]]:
    """Enforce 5-year inclusion + evergreen heat retention policy."""
    current_year = datetime.now(TZ_TAIPEI).year
    cutoff_year = current_year - recent_years
    stats = {"active": 0, "evergreen": 0, "archived": 0}
    updated: list[ProductRecord] = []

    for p in products:
        rel_year = p.releaseYear
        if rel_year is None or rel_year >= cutoff_year:
            status = "evergreen" if p.isEvergreen else "active"
            updated.append(p.model_copy(update={"lifecycleStatus": status}))
            stats[status] += 1
            continue

        has_heat = p.isEvergreen
        if not has_heat and keep_evergreen and check_live_heat and scraper is not None:
            query = f"{p.brand.split()[0]} {p.model}".strip()
            has_heat = scraper.check_evergreen_heat(query, ptt_board=ptt_board)

        if keep_evergreen and has_heat:
            updated.append(
                p.model_copy(
                    update={"isEvergreen": True, "lifecycleStatus": "evergreen"}
                )
            )
            stats["evergreen"] += 1
        else:
            updated.append(p.model_copy(update={"lifecycleStatus": "archived"}))
            stats["archived"] += 1

    return updated, stats


def save_dataset(cat_id: str, products: list[ProductRecord]) -> None:
    now_iso = datetime.now(TZ_TAIPEI).isoformat(timespec="seconds")
    new_dataset = ProductDataset(
        categoryId=cat_id,
        lastUpdated=now_iso,
        products=products,
    )
    out_path = DATA_ROOT / "products" / f"{cat_id}.json"
    out_path.write_text(
        json.dumps(
            new_dataset.model_dump(mode="json"),
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    active_count = sum(1 for p in products if p.lifecycleStatus != "archived")
    sync_categories_index({cat_id: (active_count, now_iso[:10])})


def sync_categories_index(categories_updated: dict[str, tuple[int, str]]) -> None:
    index_path = DATA_ROOT / "categories.json"
    catalog = json.loads(index_path.read_text(encoding="utf-8"))
    for cat in catalog.get("categories", []):
        cat_id = cat.get("id")
        if cat_id in categories_updated:
            count, date_str = categories_updated[cat_id]
            cat["productCount"] = count
            cat["lastUpdated"] = date_str
    index_path.write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def _enrich_single_candidate(
    enricher: LLMEnricher,
    schema: CategorySchema,
    query: str,
    prefetched_item: PChomeItem | None,
    ptt_board: str | None,
    official_url: str | None,
    existing_rec: ProductRecord | None,
    fast_mode: bool,
) -> tuple[str, ProductRecord | None, str | None]:
    """Worker function for concurrent enrichment."""
    try:
        if prefetched_item is not None and fast_mode:
            evidence = CollectedEvidence(
                query=query,
                pchome_items=[prefetched_item],
            )
        else:
            with SpecScraper(min_delay_sec=0.6) as scraper:
                evidence = scraper.collect_for_model(
                    query=query,
                    ptt_board=ptt_board,
                    official_url=official_url,
                )
                if prefetched_item is not None and not evidence.pchome_items:
                    evidence.pchome_items = [prefetched_item]

        if (
            not evidence.pchome_items
            and not evidence.ptt_threads
            and not evidence.official_text
        ):
            return query, None, "no public evidence found"

        enriched = enricher.enrich_product(
            schema=schema,
            evidence=evidence,
            existing=existing_rec,
        )
        return query, enriched, None
    except ValueError as exc:
        if str(exc).startswith("SKIP_NON_PRODUCT"):
            return query, None, str(exc)
        return query, None, str(exc)
    except Exception as exc:  # noqa: BLE001
        return query, None, str(exc)


def process_category(
    cat_id: str,
    watch_cfg: dict[str, Any],
    retention_cfg: dict[str, Any],
    *,
    dry_run: bool,
    auto_discover: bool,
    full_catalog: bool,
    max_items: int,
    workers: int,
) -> dict[str, Any]:
    schema = load_category_schema(DATA_ROOT, cat_id)
    dataset = load_product_dataset(DATA_ROOT, cat_id)
    enricher = LLMEnricher()

    recent_years = int(retention_cfg.get("recent_years", 5))
    keep_evergreen = bool(retention_cfg.get("keep_evergreen", True))
    current_year = datetime.now(TZ_TAIPEI).year
    cutoff_year = current_year - recent_years

    summary: dict[str, Any] = {
        "category": cat_id,
        "retention_cutoff_year": cutoff_year,
        "discovered_candidates": 0,
        "added": [],
        "updated": [],
        "skipped": [],
        "errors": [],
        "lifecycle": {},
    }

    if not enricher.is_configured():
        logger.warning(
            "[%s] LLM API key not configured (provider=%s). Running validation & lifecycle audit only.",
            cat_id,
            enricher.provider,
        )
        _, lifecycle_stats = apply_lifecycle_policy(
            dataset.products,
            scraper=None,
            ptt_board=watch_cfg.get("ptt_board"),
            recent_years=recent_years,
            keep_evergreen=keep_evergreen,
            check_live_heat=False,
        )
        summary["lifecycle"] = lifecycle_stats
        summary["skipped"].append("LLM API key missing")
        return summary

    ptt_board = watch_cfg.get("ptt_board")
    targets: list[tuple[str, str | None, PChomeItem | None]] = []
    seen_sigs: set[str] = set()

    existing_models_norm = {
        re.sub(r"[^a-z0-9]", "", p.model.strip().lower()) for p in dataset.products
    }
    existing_model_phrases = [
        p.model.strip().lower()
        for p in dataset.products
        if len(p.model.strip()) >= 5
    ]
    existing_by_model = {p.model.strip().lower(): p for p in dataset.products}

    with SpecScraper(min_delay_sec=0.35) as scraper:
        if auto_discover or full_catalog:
            max_pages = 4 if full_catalog else 1
            per_page = 20 if full_catalog else 8
            per_kw_buckets: list[list[tuple[str, str | None, PChomeItem | None]]] = []
            keywords = list(watch_cfg.get("discover_keywords", []))
            random.shuffle(keywords)
            for kw in keywords:
                discovered = scraper.discover_across_marketplaces(
                    kw, max_pages=max_pages, per_page=per_page
                )
                min_price = MIN_PRICE_BY_CATEGORY.get(cat_id, 0)
                bucket: list[tuple[str, str | None, PChomeItem | None]] = []
                for d in discovered:
                    if any(acc in d.name for acc in ACCESSORY_KEYWORDS):
                        continue
                    item_price = d.origin_price or d.price or 0
                    if min_price > 0 and item_price > 0 and item_price < min_price:
                        continue
                    name_low = d.name.lower()
                    name_norm = re.sub(r"[^a-z0-9]", "", name_low)
                    # Skip listings that clearly match a model already in our database
                    if any(m in name_low for m in existing_model_phrases):
                        continue
                    sig = extract_model_signature(d.name)
                    if sig:
                        sig_norm = re.sub(r"[^a-z0-9]", "", sig.lower())
                        if sig_norm in existing_models_norm or sig_norm in seen_sigs:
                            continue
                        seen_sigs.add(sig_norm)
                    else:
                        if any(len(em) >= 5 and em in name_norm for em in existing_models_norm):
                            continue
                        fallback_key = d.name[:30].lower()
                        if fallback_key in seen_sigs:
                            continue
                        seen_sigs.add(fallback_key)

                    candidate_q = (
                        d.name.split("(")[0].split("（")[0][:50].strip()
                        or d.name[:50].strip()
                    )
                    bucket.append((candidate_q, None, d))
                if bucket:
                    per_kw_buckets.append(bucket)

            # Round-robin interleave across ALL keywords so every brand/series gets fair coverage
            idx_pos = 0
            while True:
                progressed = False
                for b in per_kw_buckets:
                    if idx_pos < len(b):
                        targets.append(b[idx_pos])
                        progressed = True
                if not progressed:
                    break
                idx_pos += 1

        if not full_catalog:
            for item in watch_cfg.get("tracked_models", []):
                query = f"{item['brand'].split()[0]} {item['model']}".strip()
                targets.append((query, item.get("official_url"), None))

    summary["discovered_candidates"] = len(targets)
    if max_items > 0:
        targets = targets[:max_items]

    logger.info(
        "[%s] Processing %d candidates (out of %d discovered) with %d workers...",
        cat_id,
        len(targets),
        summary["discovered_candidates"],
        workers,
    )

    updated_products = list(dataset.products)
    batch_size = 10

    # Batch mode: 10 candidates per LLM API request (10x quota efficiency!)
    prefetched_items = [item for _, _, item in targets if item is not None]
    if full_catalog and prefetched_items:
        total_batches = (len(prefetched_items) + batch_size - 1) // batch_size
        for b_idx in range(total_batches):
            chunk = prefetched_items[b_idx * batch_size : (b_idx + 1) * batch_size]
            logger.info(
                "[%s] Batch %d/%d: enriching %d candidates in 1 LLM call...",
                cat_id,
                b_idx + 1,
                total_batches,
                len(chunk),
            )
            try:
                records = enricher.enrich_batch(schema, chunk)
            except QuotaExhaustedError as exc:
                logger.warning("[%s] Quota exhausted; stopping early cleanly: %s", cat_id, str(exc)[:120])
                summary["errors"].append("quota_exhausted_stopped_early")
                break
            except Exception as exc:  # noqa: BLE001
                logger.warning("[%s] Batch %d failed: %s", cat_id, b_idx + 1, str(exc)[:140])
                summary["errors"].append(f"batch_{b_idx + 1}: {str(exc)[:140]}")
                continue

            for enriched in records:
                if (
                    enriched.releaseYear is not None
                    and enriched.releaseYear < cutoff_year
                    and not enriched.isEvergreen
                ):
                    summary["skipped"].append(
                        f"{enriched.brand} {enriched.model} (released {enriched.releaseYear} < {cutoff_year})"
                    )
                    continue
                updated_products, action = merge_product(updated_products, enriched)
                summary[action].append(f"{enriched.brand} {enriched.model}")

            if not dry_run and (summary["added"] or summary["updated"]):
                save_dataset(cat_id, updated_products)
                logger.info(
                    "[%s] Checkpoint saved (%d total products).",
                    cat_id,
                    len(updated_products),
                )
    else:
        changes_since_save = 0
        with ThreadPoolExecutor(max_workers=workers) as pool:
            future_map = {}
            for query, official_url, prefetched_item in targets:
                existing_rec = next(
                    (rec for m, rec in existing_by_model.items() if m in query.lower()),
                    None,
                )
                fut = pool.submit(
                    _enrich_single_candidate,
                    enricher,
                    schema,
                    query,
                    prefetched_item,
                    ptt_board,
                    official_url,
                    existing_rec,
                    full_catalog,
                )
                future_map[fut] = (query, existing_rec)

            done_count = 0
            for fut in as_completed(future_map):
                done_count += 1
                query, existing_rec = future_map[fut]
                _, enriched, err = fut.result()
                if err:
                    if err.startswith("SKIP_NON_PRODUCT") or err == "no public evidence found":
                        summary["skipped"].append(f"{query} ({err})")
                    else:
                        summary["errors"].append(f"{query}: {err[:160]}")
                    continue
                if enriched is None:
                    continue

                if (
                    existing_rec is None
                    and enriched.releaseYear is not None
                    and enriched.releaseYear < cutoff_year
                    and not enriched.isEvergreen
                ):
                    summary["skipped"].append(
                        f"{enriched.brand} {enriched.model} (released {enriched.releaseYear} < {cutoff_year})"
                    )
                    continue

                updated_products, action = merge_product(updated_products, enriched)
                summary[action].append(f"{enriched.brand} {enriched.model}")
                changes_since_save += 1
                logger.info(
                    "[%s] (%d/%d) %s -> %s (%d total)",
                    cat_id,
                    done_count,
                    len(targets),
                    action.upper(),
                    enriched.id,
                    len(updated_products),
                )

                if not dry_run and changes_since_save >= 10:
                    save_dataset(cat_id, updated_products)
                    changes_since_save = 0

    updated_products, lifecycle_stats = apply_lifecycle_policy(
        updated_products,
        scraper=None,
        ptt_board=ptt_board,
        recent_years=recent_years,
        keep_evergreen=keep_evergreen,
        check_live_heat=False,
    )
    summary["lifecycle"] = lifecycle_stats

    if dry_run:
        logger.info("[%s] Dry-run enabled; no files written.", cat_id)
        return summary

    if summary["added"] or summary["updated"]:
        save_dataset(cat_id, updated_products)
        logger.info(
            "[%s] Final save: %d products written.",
            cat_id,
            len(updated_products),
        )

    return summary


def main() -> int:
    parser = argparse.ArgumentParser(description="BUY物誌 automated spec updater")
    parser.add_argument(
        "--category",
        default="all",
        help="Target category id (e.g. dehumidifiers, monitors) or 'all'",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate and simulate updates without modifying data JSON files",
    )
    parser.add_argument(
        "--auto-discover",
        action="store_true",
        help="Discover newly released popular models from PChome 24h search",
    )
    parser.add_argument(
        "--full-catalog",
        action="store_true",
        help="Paginated full-brand discovery to cover all models released in the last 5 years",
    )
    parser.add_argument(
        "--validate-only",
        action="store_true",
        help="Only validate all existing JSON datasets against schemas",
    )
    parser.add_argument(
        "--max-items",
        type=int,
        default=15,
        help="Maximum items to enrich per category per run (0 = unlimited)",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=4,
        help="Concurrent enrichment workers (default: 4)",
    )
    parser.add_argument(
        "--batch-categories",
        type=int,
        default=0,
        help="When --category=all, pick the N least-populated / oldest categories per run (0 = all)",
    )
    args = parser.parse_args()

    watchlist = load_watchlist()
    retention_cfg = watchlist.get("retention_policy", {})
    all_cats = list(watchlist.get("categories", {}).keys())

    if args.category == "all":
        target_cats = all_cats
        if args.batch_categories > 0 and not args.validate_only:
            def _cat_priority(cid: str) -> tuple[int, str]:
                try:
                    ds = load_product_dataset(DATA_ROOT, cid)
                    return (len(ds.products), ds.lastUpdated)
                except Exception:  # noqa: BLE001
                    return (0, "")

            target_cats = sorted(all_cats, key=_cat_priority)[: args.batch_categories]
            logger.info(
                "Smart batch rotation selected %d categories (least populated first): %s",
                len(target_cats),
                target_cats,
            )
    else:
        if args.category not in all_cats:
            logger.error("Unknown category %r. Available: %s", args.category, all_cats)
            return 2
        target_cats = [args.category]

    logger.info("Step 1/2: Validating existing datasets for %s...", target_cats)
    if not validate_all_datasets(target_cats):
        logger.error("Existing dataset validation failed. Aborting.")
        return 1

    if args.validate_only:
        logger.info("Validation-only check passed.")
        return 0

    logger.info(
        "Step 2/2: Running update pipeline (dry_run=%s, auto_discover=%s, full_catalog=%s, max_items=%d, workers=%d)...",
        args.dry_run,
        args.auto_discover,
        args.full_catalog,
        args.max_items,
        args.workers,
    )
    reports = []
    for cat_id in target_cats:
        watch_cfg = watchlist["categories"][cat_id]
        reports.append(
            process_category(
                cat_id,
                watch_cfg,
                retention_cfg,
                dry_run=args.dry_run,
                auto_discover=args.auto_discover,
                full_catalog=args.full_catalog,
                max_items=args.max_items,
                workers=args.workers,
            )
        )

    print("\n=== BUY物誌 更新摘要報告 ===")
    print(json.dumps(reports, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
