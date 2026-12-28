#!/usr/bin/env python3
"""Build the price-free cashier BTC catalog JSON.

Reads the Manager Tools catalog and writes cashier-tools/btc-catalog.json with:
- no cost, SRP, deal, or other price fields
- Department -> Brand grouping from the brand-wise no-price BTC catalog
- barcode kind/value kept for SVG rendering

Usage:
  python3 scripts/build-cashier-btc-catalog.py
  python3 scripts/build-cashier-btc-catalog.py \\
    --in manager-tools/btc-catalog.json \\
    --out cashier-tools/btc-catalog.json
"""
from __future__ import print_function

import argparse
import json
import os
import re
from collections import Counter, OrderedDict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

DEPT_ORDER = [
    "Beverages & Drinks",
    "Candy & Gum",
    "Chips & Salty Snacks",
    "Cookies & Baked Goods",
    "Grocery & Canned Goods",
    "Frozen, Dairy & Food Service",
    "Cigarettes",
    "Cigars, Wraps & Smoking Accessories",
    "Smokeless Tobacco & Vapes",
    "Health & OTC Medicine",
    "Personal Care & Household",
    "Automotive & Hardware",
    "General Merchandise & Novelty",
    "Store Supplies",
    "Discontinued Items",
]

DISPLAY_CAT = {
    "F00D SERVICE - PAPER SUPPLIES": "FOOD SERVICE - PAPER SUPPLIES",
    "UNLE RAYS POTATO CHIPS": "UNCLE RAY'S POTATO CHIPS",
    "BEV SOL-DISPENSER COFFEE/CAPPUCINO": "BEV SOL - DISPENSER COFFEE/CAPPUCCINO",
    "PHILIP MORRIS CIGARETT PROMO": "PHILIP MORRIS CIGARETTE PROMO",
    "CANDY -BOX CANDY": "CANDY - BOX CANDY",
    "DONUT / CUPCAKES -FRZN FOOD SERVICE": "DONUT / CUPCAKES - FRZN FOOD SERVICE",
}

BRAND_ALIASES = [
    ("BLACK & MILD", "BLACK & MILD"),
    ("BLK&MLD", "BLACK & MILD"),
    ("BACKWOOD TRUE", "BACKWOODS"),
    ("BACKWOODS", "BACKWOODS"),
    ("BACKWOOD", "BACKWOODS"),
    ("UNCLE RAY'S", "UNCLE RAY'S"),
    ("UNCLE AL", "UNCLE AL'S"),
    ("100 GRAND", "100 GRAND"),
    ("7 DAYS", "7 DAYS"),
    ("5-HOUR", "5-HOUR ENERGY"),
    ("5 HOUR", "5-HOUR ENERGY"),
    ("9-LIVES", "9 LIVES"),
    ("9LIVES", "9 LIVES"),
    ("A & C", "A & C"),
    ("AIR HEADS", "AIRHEADS"),
    ("AIR HEAD", "AIRHEADS"),
    ("AL CAPONE", "AL CAPONE"),
    ("ARM & HAMMER", "ARM & HAMMER"),
    ("ARMOR ALL", "ARMOR ALL"),
    ("ARMORAL", "ARMOR ALL"),
    ("BIG LEAGUE", "BIG LEAGUE CHEW"),
    ("BLUE DIAMOND", "BLUE DIAMOND"),
    ("BLUE DIAMND", "BLUE DIAMOND"),
    ("BOWL NOODLE", "BOWL NOODLE"),
    ("BUD BEST", "BUD'S"),
    ("BUG JUICE", "BUG JUICE"),
    ("CAFE TANGO", "CAFE TANGO"),
    ("CAPRI SUN", "CAPRI SUN"),
    ("CHEEZ-IT", "CHEEZ-IT"),
    ("CHICK-O-STICK", "CHICK-O-STICK"),
    ("COCA COLA", "COCA-COLA"),
    ("DIET COKE", "COCA-COLA"),
    ("COKE", "COCA-COLA"),
    ("SPRITE", "COCA-COLA"),
    ("DASANI", "COCA-COLA"),
    ("FOOD CLUB", "FOOD CLUB"),
    ("GENERAL MILLS", "GENERAL MILLS"),
    ("JACK LINK", "JACK LINK'S"),
    ("KELLOGG'S", "KELLOGG'S"),
    ("KOOL-AID", "KOOL-AID"),
    ("KOOLAID", "KOOL-AID"),
    ("LITTLE DEBBIE", "LITTLE DEBBIE"),
    ("MARLBORO", "MARLBORO"),
    ("MONSTER ENERGY", "MONSTER"),
    ("OSCAR MAYER", "OSCAR MAYER"),
    ("PALL MALL", "PALL MALL"),
    ("PEARL MILLING", "PEARL MILLING"),
    ("RED BULL", "RED BULL"),
    ("RED DIAMOND", "RED DIAMOND"),
    ("SIMPLY DONE", "SIMPLY DONE"),
    ("SIMPLE DONE", "SIMPLY DONE"),
    ("SOUR PATCH", "SOUR PATCH KIDS"),
    ("SOUTHERN COMFORT", "SOUTHERN COMFORT"),
    ("SWEET'N'LOW", "SWEET'N LOW"),
    ("SWEET-N-LOW", "SWEET'N LOW"),
    ("THAT'S SMART", "THAT'S SMART"),
    ("THATS SMART", "THAT'S SMART"),
    ("VAN CAMP", "VAN CAMP'S"),
    ("WHITE OWL", "WHITE OWL"),
    ("ZIG ZAG", "ZIG-ZAG"),
    ("1ST CHOICE", "1ST CHOICE"),
    ("1ST AID", "FIRST AID"),
    ("ANDY CAPP", "ANDY CAPP'S"),
    ("BABY RUTH", "BABY RUTH"),
    ("BALL PARK", "BALL PARK"),
    ("BEACH CLIFF", "BEACH CLIFF"),
    ("BEACH CLFF", "BEACH CLIFF"),
    ("BIGS ", "BIGS"),
    ("HOSTESS", "HOSTESS"),
    ("NABISCO", "NABISCO"),
    ("KEEBLER", "KEEBLER"),
    ("GURLEY", "GURLEY'S"),
    ("MILO'S", "MILO'S"),
    ("FRITO", "FRITO-LAY"),
    ("VIRGINIA SLIMS", "VIRGINIA SLIMS"),
    ("VA SLIM", "VIRGINIA SLIMS"),
    ("WHITE OWL", "WHITE OWL"),
    ("ICE BRKR", "ICE BREAKERS"),
    ("ICE BREAKER", "ICE BREAKERS"),
    ("SLIM JIM", "SLIM JIM"),
    ("BON APPETIT", "BON APPETIT"),
    ("TIC TAC", "TIC TAC"),
    ("KIT KAT", "KIT KAT"),
    ("MRS FRESHLEY", "MRS FRESHLEY'S"),
    ("MRS. FRESHLEY", "MRS FRESHLEY'S"),
    ("OLD TRAP", "OLD TRAPPER"),
    ("NOW & LATER", "NOW & LATER"),
    ("HOT TAMALES", "HOT TAMALES"),
    ("RED SEAL", "RED SEAL"),
    ("USA GOLD", "USA GOLD"),
    ("DR GRABOW", "DR GRABOW"),
    ("GARCIA Y VEGA", "GARCIA VEGA"),
    ("GARCIA VEGA", "GARCIA VEGA"),
    ("SWISHER SWEETS", "SWISHER SWEETS"),
    ("SWISHER", "SWISHER SWEETS"),
    ("LUCKY STRIKE", "LUCKY STRIKE"),
    ("LUCKY STR", "LUCKY STRIKE"),
    ("CAMEL", "CAMEL"),
    ("NEWPORT", "NEWPORT"),
    ("KOOL", "KOOL"),
    ("WINSTON", "WINSTON"),
    ("SALEM", "SALEM"),
    ("NATURAL AMERICAN", "AMERICAN SPIRIT"),
    ("AMERICAN SPIRIT", "AMERICAN SPIRIT"),
]

TOKEN_BRAND = {
    "MARL": "MARLBORO",
    "MARLBORO": "MARLBORO",
    "NAB": "NABISCO",
    "NABISCO": "NABISCO",
    "KEEB": "KEEBLER",
    "KEEBLER": "KEEBLER",
    "UR": "UNCLE RAY'S",
    "RD": "RED DIAMOND",
    "SCS": "SOUTHERN COFFEE",
    "FC": "FOOD CLUB",
    "GM": "GENERAL MILLS",
    "KELL": "KELLOGG'S",
    "SD": "SIMPLY DONE",
    "TS": "THAT'S SMART",
    "TC": "TOPCARE",
    "JL": "JACK LINK'S",
    "JL3": "JACK LINK'S",
    "LD": "LITTLE DEBBIE",
    "LDS": "LIL DRUGSTORE",
    "AD": "AD",
    "GURLEY": "GURLEY'S",
    "BLK&MLD": "BLACK & MILD",
    "ZZ": "ZIG-ZAG",
    "ZIG": "ZIG-ZAG",
    "AM": "AMERICAN SPIRIT",
    "PALL": "PALL MALL",
    "BENSON": "BENSON & HEDGES",
    "HERSH": "HERSHEY'S",
    "HERSHEY": "HERSHEY'S",
    "REESE": "REESE'S",
    "REESE'S": "REESE'S",
    "REESES": "REESE'S",
    "M&M": "M&M'S",
    "M&M/SKITTLES": "M&M'S",
    "SKTL,LFSVR,STRBRST": "SKITTLES",
    "SKTLS": "SKITTLES",
    "V/C": "VAN CAMP'S",
    "V/CAMP": "VAN CAMP'S",
    "D": "DEL MONTE",
    "SE": "SOUTH EASTERN MEATS",
    "PNT": "PEANUT PATCH",
    "BBOAT": "BANANA BOAT",
    "FOLGER": "FOLGERS",
    "MAX": "MAXWELL HOUSE",
    "SWISHER": "SWISHER SWEETS",
    "305'S": "305'S",
    "24/7": "24/7",
    "4K'S": "4K'S",
    "5": "5 GUM",
    "L&M": "L&M",
    "OHM": "OHM",
    "NOW": "NOW & LATER",
    "TF": "TOPPS",
    "SS": "SWISHER SWEETS",
    "*SS": "SWISHER SWEETS",
    "WO": "WHITE OWL",
    "VA": "VIRGINIA SLIMS",
    "SJ": "SLIM JIM",
    "SLIM": "SLIM JIM",
    "BON": "BON APPETIT",
    "ICE": "ICE BREAKERS",
    "TIC": "TIC TAC",
    "KIT": "KIT KAT",
    "OLD": "OLD TRAPPER",
    "MS": "MRS FRESHLEY'S",
    "MRS": "MRS FRESHLEY'S",
    "GV": "GARCIA VEGA",
}

BRAND_CANON = {
    "GARCIA Y VEGA": "GARCIA VEGA",
    "WHITE OWL": "WHITE OWL",
    "WO": "WHITE OWL",
    "VA SLIM": "VIRGINIA SLIMS",
    "VIRGINIA SLIMS": "VIRGINIA SLIMS",
    "SLIM JIM": "SLIM JIM",
    "BLACK AND MILD": "BLACK & MILD",
}

TAIL_BRANDS = {"FEES & NON-PRODUCT ENTRIES", "NON-PRODUCT ENTRIES", "OTHER CIGARS"}

PROMO_PREFIX = re.compile(r"^(\$\d+(?:\.\d+)?|\.\d+)\s*OFF\b", re.I)
LEADING_CODE = re.compile(r"^\d{4,6}\s+")
PACK_TOKEN = re.compile(r"^\d+PK$", re.I)
PRICE_KEYS = ("cost", "srp", "deal", "uom", "price", "wholesale")
SKIP_TOKENS = {"1PK", "2PK", "3PK", "4PK", "5PK", "PK", "OFF", "PROMO"}


def clean_desc(desc):
    s = (desc or "").upper().strip()
    s = s.lstrip("*").strip()
    s = PROMO_PREFIX.sub("", s).strip()
    s = LEADING_CODE.sub("", s).strip()
    return s


def infer_brand(desc, department=""):
    s = clean_desc(desc)
    words = [w for w in s.split() if w]
    while words and (words[0] in SKIP_TOKENS or PACK_TOKEN.match(words[0])):
        words = words[1:]
    s = " ".join(words)
    for prefix, brand in sorted(BRAND_ALIASES, key=lambda t: -len(t[0])):
        if s.startswith(prefix):
            return brand
    tok = words[0] if words else ""
    tobacco = department in (
        "Cigarettes",
        "Cigars, Wraps & Smoking Accessories",
        "Smokeless Tobacco & Vapes",
        "Discontinued Items",
    )
    token_map = TOKEN_BRAND
    if tobacco:
        token_map = dict(TOKEN_BRAND)
        token_map.pop("LD", None)
        token_map.pop("SLIM", None)
        token_map.pop("SJ", None)
    if tok in token_map:
        return token_map[tok]
    # Promo names often keep the brand after a pack token: "1PK CAMEL BLUE".
    for word in words[:4]:
        if word in token_map:
            return token_map[word]
        for prefix, brand in BRAND_ALIASES:
            if word == prefix:
                return brand
    if tok:
        return tok
    return "OTHER"


def brand_for(description, department, brand):
    inferred = infer_brand(description, department)
    source = (brand or "").strip().upper()
    source = BRAND_CANON.get(source, source)
    tobacco = department in (
        "Cigarettes",
        "Cigars, Wraps & Smoking Accessories",
        "Smokeless Tobacco & Vapes",
        "Discontinued Items",
    )
    if not (tobacco and source in ("LD", "SLIM", "SJ", "LITTLE DEBBIE", "SLIM JIM")):
        source = TOKEN_BRAND.get(source, source)
    chosen = inferred or source or "OTHER"
    if source and source not in SKIP_TOKENS and not PACK_TOKEN.match(source):
        if chosen in SKIP_TOKENS or PACK_TOKEN.match(chosen or "") or chosen == "OTHER":
            chosen = source
        elif len(source) > len(chosen) and (chosen == source.split()[0] or inferred == source.split()[0]):
            chosen = source
    chosen = BRAND_CANON.get(chosen, chosen)
    if not (tobacco and chosen in ("LD", "SLIM", "SJ")):
        chosen = TOKEN_BRAND.get(chosen, chosen)
    if chosen == "GARCIA Y VEGA":
        chosen = "GARCIA VEGA"
    if department == "Cigarettes" and chosen in ("MARL", "MARLBORO"):
        chosen = "MARLBORO"
    if chosen in SKIP_TOKENS or PACK_TOKEN.match(chosen or ""):
        chosen = infer_brand(description, department)
    return chosen or "OTHER"


def pack_label(pack, unit):
    pack = str(pack or "").strip()
    unit = str(unit or "").strip()
    if pack and unit:
        return pack + "/" + unit
    return pack or unit


def strip_prices(item):
    out = {}
    for key, value in item.items():
        if key in PRICE_KEYS:
            continue
        out[key] = value
    return out


def build(src):
    items_in = src.get("items") or []
    items = []
    for raw in items_in:
        desc = str(raw.get("n") or "").strip()
        dept = str(raw.get("d") or "").strip() or "General Merchandise & Novelty"
        brand = brand_for(desc, dept, raw.get("b"))
        cat = str(raw.get("c") or "").strip()
        items.append({
            "d": dept,
            "c": DISPLAY_CAT.get(cat, cat),
            "b": brand,
            "s": str(raw.get("s") or ""),
            "u": str(raw.get("u") or ""),
            "n": desc,
            "p": str(raw.get("p") or ""),
            "un": str(raw.get("un") or ""),
            "pk": pack_label(raw.get("p"), raw.get("un")),
            "img": str(raw.get("img") or ""),
            "promo": bool(raw.get("promo")),
            "bk": str(raw.get("bk") or "CODE128"),
            "bc": str(raw.get("bc") or raw.get("s") or "0"),
            "sf": bool(raw.get("sf")),
            "disc": dept == "Discontinued Items",
        })

    dept_rank = {name: i for i, name in enumerate(DEPT_ORDER)}

    def brand_key(name):
        tail = 1 if name in TAIL_BRANDS else 0
        return (tail, name.upper())

    items.sort(key=lambda it: (
        dept_rank.get(it["d"], 99),
        brand_key(it["b"]),
        clean_desc(it["n"]),
        it["n"].upper(),
        it["s"],
    ))

    departments = [d for d in DEPT_ORDER if any(it["d"] == d for it in items)]
    brands = OrderedDict()
    for dept in departments:
        seen = []
        for it in items:
            if it["d"] == dept and it["b"] not in seen:
                seen.append(it["b"])
        brands[dept] = seen

    photos = sum(1 for it in items if it["img"])
    active = sum(1 for it in items if not it["disc"])
    return {
        "v": 1,
        "generated_at": src.get("generated_at") or "",
        "source": src.get("source") or "ZiiZii BTC Wholesale",
        "price_free": True,
        "item_count": len(items),
        "photo_count": photos,
        "active_count": active,
        "discontinued_count": len(items) - active,
        "promo_count": sum(1 for it in items if it["promo"]),
        "departments": departments,
        "brands": brands,
        "items": items,
    }


def assert_price_free(payload):
    blob = json.dumps(payload)
    for key in PRICE_KEYS:
        if '"%s"' % key in blob:
            raise SystemExit("price field leaked: %s" % key)
    for it in payload["items"]:
        for key in PRICE_KEYS:
            if key in it:
                raise SystemExit("price field on item %s: %s" % (it.get("s"), key))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--in", dest="src", default=os.path.join(ROOT, "manager-tools", "btc-catalog.json"))
    parser.add_argument("--out", default=os.path.join(ROOT, "cashier-tools", "btc-catalog.json"))
    args = parser.parse_args()
    with open(args.src) as fh:
        src = json.load(fh)
    payload = build(src)
    assert_price_free(payload)
    with open(args.out, "w") as fh:
        json.dump(payload, fh, separators=(",", ":"), ensure_ascii=True)
        fh.write("\n")
    print("wrote %s items=%s photos=%s active=%s discontinued=%s brands=%s bytes=%s" % (
        args.out,
        payload["item_count"],
        payload["photo_count"],
        payload["active_count"],
        payload["discontinued_count"],
        sum(len(v) for v in payload["brands"].values()),
        os.path.getsize(args.out),
    ))
    print("top brands", Counter(it["b"] for it in payload["items"]).most_common(12))


if __name__ == "__main__":
    main()
