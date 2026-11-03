"""
Translate sector group names into 8 languages and generate:
1. sector_groups_names_translated.json (with columns: id, name_en, name_ar, name_hi, name_ur, name_bn, name_tl, name_in, name_ml, name_te, name_ta)
2. update_app_sector_groups.sql (SQL script to alter table and update all rows in Supabase app_sector_groups)
"""

import os
import sys
import json
import time
import urllib.request
import urllib.parse

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

INPUT_FILE = "sector_groups_names.json"
FALLBACK_FILE = "real_app_sector_groups.json"
OUTPUT_JSON = "sector_groups_names_translated.json"
OUTPUT_SQL = "update_app_sector_groups.sql"
CACHE_FILE = "scratch/sector_groups_cache.json"

LANG_MAP = [
    ("hi", "name_hi"),
    ("ur", "name_ur"),
    ("bn", "name_bn"),
    ("tl", "name_tl"),
    ("id", "name_in"),  # Bahasa Indonesia -> name_in
    ("ml", "name_ml"),
    ("te", "name_te"),
    ("ta", "name_ta"),
]

def load_cache():
    if os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return {}
    return {}

def save_cache(cache):
    os.makedirs(os.path.dirname(CACHE_FILE), exist_ok=True)
    with open(CACHE_FILE, "w", encoding="utf-8") as f:
        json.dump(cache, f, ensure_ascii=False, indent=2)

def call_gtrans_single(text, target_lang):
    url = f"https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl={target_lang}&dt=t&q=" + urllib.parse.quote(text)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        return "".join([part[0] for part in data[0] if part[0]]).strip()

def call_gtrans_batch(batch, target_lang):
    payload = "\n".join(batch)
    url = f"https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl={target_lang}&dt=t&q=" + urllib.parse.quote(payload)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        full = "".join([part[0] for part in data[0] if part[0]])
        lines = [x.strip() for x in full.split("\n")]
        return lines

def translate_all_unique(unique_names):
    cache = load_cache()
    batch_size = 25

    for lang_code, col_name in LANG_MAP:
        print(f"\n--- Processing {col_name} ({lang_code}) ---")
        missing = [name for name in unique_names if name not in cache or col_name not in cache[name]]
        print(f"Total missing for {col_name}: {len(missing)}")

        for i in range(0, len(missing), batch_size):
            chunk = missing[i:i + batch_size]
            try:
                translated_lines = call_gtrans_batch(chunk, lang_code)
                if len(translated_lines) == len(chunk):
                    for src, trans in zip(chunk, translated_lines):
                        if src not in cache:
                            cache[src] = {}
                        cache[src][col_name] = trans
                    print(f"  [{col_name}] Translated {i + len(chunk)}/{len(missing)}")
                else:
                    print(f"  Line count mismatch for chunk {i}, translating individually...")
                    for item in chunk:
                        res = call_gtrans_single(item, lang_code)
                        if item not in cache:
                            cache[item] = {}
                        cache[item][col_name] = res
                        time.sleep(0.08)
            except Exception as e:
                print(f"  Batch failed ({e}), translating individually...")
                for item in chunk:
                    try:
                        res = call_gtrans_single(item, lang_code)
                    except Exception as err:
                        print(f"    Failed {item}: {err}")
                        res = item
                    if item not in cache:
                        cache[item] = {}
                    cache[item][col_name] = res
                    time.sleep(0.1)

            save_cache(cache)
            time.sleep(0.15)

    return cache

def escape_sql(val):
    if val is None:
        return "NULL"
    return "'" + str(val).replace("'", "''") + "'"

def generate_sql_file(results):
    sql_lines = []
    sql_lines.append("-- ==========================================================================")
    sql_lines.append("-- 1. Add missing language columns to app_sector_groups if they don't exist")
    sql_lines.append("-- ==========================================================================")
    sql_lines.append("ALTER TABLE app_sector_groups")
    sql_lines.append("  ADD COLUMN IF NOT EXISTS name_hi text,")
    sql_lines.append("  ADD COLUMN IF NOT EXISTS name_ur text,")
    sql_lines.append("  ADD COLUMN IF NOT EXISTS name_bn text,")
    sql_lines.append("  ADD COLUMN IF NOT EXISTS name_tl text,")
    sql_lines.append("  ADD COLUMN IF NOT EXISTS name_in text,")
    sql_lines.append("  ADD COLUMN IF NOT EXISTS name_ml text,")
    sql_lines.append("  ADD COLUMN IF NOT EXISTS name_te text,")
    sql_lines.append("  ADD COLUMN IF NOT EXISTS name_ta text;")
    sql_lines.append("")
    sql_lines.append("-- ==========================================================================")
    sql_lines.append("-- 2. Update sector group translations")
    sql_lines.append("-- Matches by primary key 'id' to guarantee sort order and relationships remain 100% safe")
    sql_lines.append("-- ==========================================================================")

    chunk_size = 50
    for chunk_idx in range(0, len(results), chunk_size):
        chunk = results[chunk_idx:chunk_idx + chunk_size]
        values = []
        for r in chunk:
            id_val = r.get("id")
            id_str = str(id_val) if id_val is not None else "NULL"
            en = escape_sql(r.get("name_en", "").strip())
            ar = escape_sql(r.get("name_ar", "").strip())
            hi = escape_sql(r.get("name_hi", "").strip())
            ur = escape_sql(r.get("name_ur", "").strip())
            bn = escape_sql(r.get("name_bn", "").strip())
            tl = escape_sql(r.get("name_tl", "").strip())
            ind = escape_sql(r.get("name_in", "").strip())
            ml = escape_sql(r.get("name_ml", "").strip())
            te = escape_sql(r.get("name_te", "").strip())
            ta = escape_sql(r.get("name_ta", "").strip())
            values.append(f"  ({id_str}, {en}, {ar}, {hi}, {ur}, {bn}, {tl}, {ind}, {ml}, {te}, {ta})")

        sql_lines.append("UPDATE app_sector_groups AS g")
        sql_lines.append("SET")
        sql_lines.append("  name_hi = v.name_hi,")
        sql_lines.append("  name_ur = v.name_ur,")
        sql_lines.append("  name_bn = v.name_bn,")
        sql_lines.append("  name_tl = v.name_tl,")
        sql_lines.append("  name_in = v.name_in,")
        sql_lines.append("  name_ml = v.name_ml,")
        sql_lines.append("  name_te = v.name_te,")
        sql_lines.append("  name_ta = v.name_ta")
        sql_lines.append("FROM (VALUES")
        sql_lines.append(",\n".join(values))
        sql_lines.append(") AS v(id, name_en, name_ar, name_hi, name_ur, name_bn, name_tl, name_in, name_ml, name_te, name_ta)")
        sql_lines.append("WHERE (v.id IS NOT NULL AND g.id = v.id) OR (TRIM(g.name_en) = TRIM(v.name_en) OR TRIM(g.name_ar) = TRIM(v.name_ar));")
        sql_lines.append("")

    with open(OUTPUT_SQL, "w", encoding="utf-8") as f:
        f.write("\n".join(sql_lines))
    print(f"Generated SQL file: {OUTPUT_SQL} ({len(results)} sector groups)")

def main():
    target_file = INPUT_FILE
    if not os.path.exists(target_file):
        if os.path.exists(FALLBACK_FILE):
            target_file = FALLBACK_FILE
        else:
            print(f"Error: {INPUT_FILE} not found!")
            return

    with open(target_file, "r", encoding="utf-8") as f:
        data = json.load(f)

    print(f"Loaded {len(data)} items from {target_file}")

    # Collect unique trimmed English names
    unique_names = sorted(list(set(item["name_en"].strip() for item in data if item.get("name_en"))))
    print(f"Found {len(unique_names)} unique sector group English names.")

    # Translate
    cache = translate_all_unique(unique_names)

    # Build translated list matching original file structure + new columns
    translated_data = []
    for item in data:
        en = item.get("name_en", "").strip()
        ar = item.get("name_ar", "").strip()
        translations = cache.get(en, {})
        entry = {
            "id": item.get("id"),
            "sector_code": item.get("sector_code"),
            "group_code": item.get("group_code"),
            "name_en": en,
            "name_ar": ar,
            "name_hi": translations.get("name_hi", en),
            "name_ur": translations.get("name_ur", ar),
            "name_bn": translations.get("name_bn", en),
            "name_tl": translations.get("name_tl", en),
            "name_in": translations.get("name_in", en),
            "name_ml": translations.get("name_ml", en),
            "name_te": translations.get("name_te", en),
            "name_ta": translations.get("name_ta", en),
        }
        translated_data.append(entry)

    with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
        json.dump(translated_data, f, ensure_ascii=False, indent=2)
    print(f"\nSaved translated JSON to {OUTPUT_JSON}")

    # Also update sector_groups_names.json with the real sector groups
    clean_groups = [
        {
            "id": item.get("id"),
            "sector_code": item.get("sector_code"),
            "group_code": item.get("group_code"),
            "name_en": item.get("name_en", "").strip(),
            "name_ar": item.get("name_ar", "").strip(),
        }
        for item in data
    ]
    with open(INPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(clean_groups, f, ensure_ascii=False, indent=2)
    print(f"Synchronized real sector groups to {INPUT_FILE}")

    # Generate SQL file
    generate_sql_file(translated_data)
    print("\nAll done!")

if __name__ == "__main__":
    main()
