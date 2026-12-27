#!/usr/bin/env python3
"""Build the compact BTC catalog JSON used by the Manager Tools e-book.

Usage:
  python3 scripts/build-btc-catalog.py \\
    --catalog path/to/ziizii_catalog.json \\
    --index path/to/catalog_index.json \\
    --out manager-tools/btc-catalog.json
"""
from __future__ import print_function

import argparse
import json
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone

# Legacy label-shift map for older incomplete ZiiZii pulls only.
# Complete catalogs already carry correct department/category names.
CATEGORY_FIXES = {
    "BATTERIES - ELECTRICAL": "BAKING & COOKING NEEDS",
    "R.J. REYNOLDS #2": "R.J. REYNOLDS",
}

PROMO_CIG_CATEGORIES = {
    "PHILIP MORRIS CIGARETT PROMO",
    "RJR CIGARETTE PROMOTIONS",
    "RJR WAS LORILLARD PROMOTIONS",
}


def gs1_check_digit(body):
    total = 0
    for i, ch in enumerate(reversed(body)):
        n = ord(ch) - 48
        total += n * (3 if i % 2 == 0 else 1)
    return str((10 - (total % 10)) % 10)


def digits_only(value):
    return re.sub(r"\D+", "", str(value or ""))


def barcode_kind(upc, sku):
    raw = digits_only(upc)
    if len(raw) == 12 and gs1_check_digit(raw[:11]) == raw[11]:
        return "UPCA", raw, False
    if len(raw) == 13 and gs1_check_digit(raw[:12]) == raw[12]:
        return "EAN13", raw, False
    if len(raw) == 14 and gs1_check_digit(raw[:13]) == raw[13]:
        return "ITF14", raw, False
    if raw:
        return "CODE128", raw, False
    fallback = str(sku or "").strip() or "0"
    return "CODE128", fallback, True


def is_promo_cigarette(department, category, description):
    if department != "Cigarettes":
        return False
    cat = (category or "").upper()
    desc = (description or "").upper()
    if category in PROMO_CIG_CATEGORIES:
        return True
    if "PROMO" in cat or "PROMOTION" in cat:
        return True
    if re.search(r"(^|\s)(\$|\.\d+\s*)?\d*\.?\d+\s*OFF\b", desc) or desc.startswith("$") or " OFF " in (" " + desc + " "):
        return "OFF" in desc
    return False


def brand_for(description, prefix_counts):
    words = [w for w in re.split(r"\s+", (description or "").strip()) if w]
    if not words:
        return ""
    if len(words) >= 2:
        two = " ".join(words[:2])
        if prefix_counts.get(two, 0) >= 2:
            return two
    return words[0]


def is_complete_row(row):
    return bool(row.get("department")) and "is_promo" in row and row.get("barcode_kind") and "barcode_value" in row


def load_department_map(index_path):
    with open(index_path) as fh:
        index = json.load(fh)
    cat_start = index.get("index", index).get("cat_start") or {}
    dept_start = index.get("index", index).get("dept_start") or {}
    mapping = {}
    departments = list(dept_start.keys())
    for key in cat_start:
        dept, cat = key.split(" | ", 1)
        mapping[cat] = dept
    return mapping, departments, index.get("index", index)


def image_url(row):
    value = row.get("image_url")
    if value is None:
        return ""
    return str(value).strip()


def build(catalog_path, index_path, generated_at=None):
    mapping, departments, meta = load_department_map(index_path)
    with open(catalog_path) as fh:
        raw_items = json.load(fh)
    if isinstance(raw_items, dict):
        raw_items = raw_items.get("items") or []

    complete = bool(raw_items) and all(is_complete_row(row) for row in raw_items)
    items = []

    if complete:
        for row in raw_items:
            department = str(row.get("department") or "").strip()
            category = str(row.get("category") or "").strip()
            description = str(row.get("description") or "").strip()
            sku = str(row.get("sku") or "")
            kind = str(row.get("barcode_kind") or "CODE128")
            code = str(row.get("barcode_value") or sku or "0")
            fallback = code == sku and not digits_only(row.get("upc"))
            if str(row.get("upc") or "").strip() in ("", "0000000000", "0"):
                fallback = code == sku or not digits_only(row.get("upc"))
            items.append({
                "d": department,
                "c": category,
                "b": str(row.get("brand") or "").strip() or brand_for(description, {}),
                "s": sku,
                "u": str(row.get("upc") or ""),
                "n": description,
                "p": str(row.get("pack") or ""),
                "un": str(row.get("unit") or ""),
                "cost": str(row.get("cost") or ""),
                "uom": str(row.get("uom") or ""),
                "srp": str(row.get("srp") or ""),
                "img": image_url(row),
                "deal": str(row.get("deal_savings") or ""),
                "promo": bool(row.get("is_promo")),
                "bk": kind,
                "bc": code,
                "sf": bool(fallback),
            })
        if not departments:
            seen = []
            for it in items:
                if it["d"] not in seen:
                    seen.append(it["d"])
            departments = seen
    else:
        prepared = []
        prefix_counts = defaultdict(Counter)
        for row in raw_items:
            category = CATEGORY_FIXES.get(row.get("category") or "", row.get("category") or "")
            department = mapping.get(category)
            if not department:
                raise SystemExit("No department mapping for category: %s" % category)
            description = (row.get("description") or "").strip()
            words = [w for w in re.split(r"\s+", description) if w]
            if len(words) >= 2:
                prefix_counts[category][" ".join(words[:2])] += 1
            prepared.append((department, category, row, description))

        for department, category, row, description in prepared:
            brand = brand_for(description, prefix_counts[category])
            kind, code, fallback = barcode_kind(row.get("upc"), row.get("sku"))
            items.append({
                "d": department,
                "c": category,
                "b": brand,
                "s": str(row.get("sku") or ""),
                "u": str(row.get("upc") or ""),
                "n": description,
                "p": str(row.get("pack") or ""),
                "un": str(row.get("unit") or ""),
                "cost": str(row.get("cost") or ""),
                "uom": str(row.get("uom") or ""),
                "srp": str(row.get("srp") or ""),
                "img": image_url(row),
                "deal": str(row.get("deal_savings") or ""),
                "promo": bool(is_promo_cigarette(department, category, description)),
                "bk": kind,
                "bc": code,
                "sf": fallback,
            })

        dept_rank = {name: i for i, name in enumerate(departments)}
        items.sort(key=lambda it: (
            dept_rank.get(it["d"], 99),
            it["c"],
            it["b"],
            it["n"],
            it["s"],
        ))

    generated_at = generated_at or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    photos = sum(1 for it in items if it["img"])
    promo = sum(1 for it in items if it["promo"])
    category_departments = {}
    for it in items:
        category_departments[it["c"]] = it["d"]
    return {
        "v": 1,
        "generated_at": generated_at,
        "source": "ZiiZii BTC Wholesale",
        "item_count": len(items),
        "photo_count": photos,
        "promo_count": promo,
        "departments": departments,
        "category_departments": category_departments,
        "category_fixes": {} if complete else CATEGORY_FIXES,
        "pdf_pages": meta.get("total_pages") or (200 if complete else 131),
        "items": items,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--catalog", required=True)
    parser.add_argument("--index", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--generated-at", default="")
    args = parser.parse_args()
    payload = build(args.catalog, args.index, args.generated_at or None)
    with open(args.out, "w") as fh:
        json.dump(payload, fh, separators=(",", ":"), ensure_ascii=True)
        fh.write("\n")
    print("wrote %s items=%s photos=%s promo=%s pdf_pages=%s" % (
        args.out, payload["item_count"], payload["photo_count"], payload["promo_count"], payload["pdf_pages"]
    ))


if __name__ == "__main__":
    main()
