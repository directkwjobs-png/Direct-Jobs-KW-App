import os
import sys
import json
import re
import time
import urllib.request
import urllib.parse

sys.stdout.reconfigure(encoding='utf-8')

SCRATCH_DIR = 'scratch'
I18N_DIR = 'i18n'
os.makedirs(SCRATCH_DIR, exist_ok=True)

TARGET_LANGS = {
    'hi': {'name': 'Hindi', 'native': 'हिन्दी', 'dir': 'ltr'},
    'ur': {'name': 'Urdu', 'native': 'اردو', 'dir': 'rtl'},
    'bn': {'name': 'Bengali', 'native': 'বাংলা', 'dir': 'ltr'},
    'tl': {'name': 'Tagalog', 'native': 'Tagalog', 'dir': 'ltr'},
    'id': {'name': 'Indonesian', 'native': 'Bahasa Indonesia', 'dir': 'ltr'},
    'ml': {'name': 'Malayalam', 'native': 'മലയാളം', 'dir': 'ltr'},
    'te': {'name': 'Telugu', 'native': 'తెలుగు', 'dir': 'ltr'},
    'ta': {'name': 'Tamil', 'native': 'தமிழ்', 'dir': 'ltr'},
}

GLOSSARY_OVERRIDES = {
    'forms.governorate': {
        'hi': 'गवर्नरेट (प्रांत)',
        'ur': 'گورنریٹ (صوبہ)',
        'bn': 'গভর্নরেট (প্রদেশ)',
        'tl': 'Gobernadora (Rehiyon)',
        'id': 'Kegubernuran (Wilayah)',
        'ml': 'ഗവർണറേറ്റ് (പ്രവിശ്യ)',
        'te': 'గవర్నరేట్ (ప్రాంతం)',
        'ta': 'மாகாணம் (மாவட்டம்)',
    },
    'forms.selectGovernorate': {
        'hi': 'गवर्नरेट चुनें',
        'ur': 'گورنریٹ منتخب کریں',
        'bn': 'গভর্নরেট নির্বাচন করুন',
        'tl': 'Pumili ng Rehiyon',
        'id': 'Pilih Kegubernuran',
        'ml': 'ഗവർണറേറ്റ് തിരഞ്ഞെടുക്കുക',
        'te': 'గవర్నరేట్‌ను ఎంచుకోండి',
        'ta': 'மாகாணத்தைத் தேர்ந்தெடுக்கவும்',
    },
    'filters.allGovernorates': {
        'hi': 'सभी गवर्नरेट',
        'ur': 'تمام گورنریٹس',
        'bn': 'সমস্ত গভর্নরেট',
        'tl': 'Lahat ng Rehiyon',
        'id': 'Semua Kegubernuran',
        'ml': 'എല്ലാ ഗവർണറേറ്റുകളും',
        'te': 'అన్ని గవర్నరేట్‌లు',
        'ta': 'அனைத்து மாகாணங்களும்',
    },
    'pin.badge': {
        'hi': 'पिन किया गया',
        'ur': 'پن شدہ',
        'bn': 'পিন করা হয়েছে',
        'tl': 'Naka-pin',
        'id': 'Disematkan',
        'ml': 'പിൻ ചെയ്‌തത്',
        'te': 'పిన్ చేయబడింది',
        'ta': 'பின் செய்யப்பட்டது',
    },
}

def load_source_paths():
    with open(os.path.join(SCRATCH_DIR, 'en.json'), 'r', encoding='utf-8') as f:
        en = json.load(f)
    with open(os.path.join(SCRATCH_DIR, 'ar.json'), 'r', encoding='utf-8') as f:
        ar = json.load(f)

    def extract_paths(d, prefix=''):
        paths = {}
        for k, v in d.items():
            curr = f'{prefix}.{k}' if prefix else k
            if isinstance(v, dict):
                paths.update(extract_paths(v, curr))
            else:
                paths[curr] = v
        return paths

    paths_en = extract_paths(en)
    paths_ar = extract_paths(ar)

    all_keys = sorted(list(set(paths_en.keys()).union(set(paths_ar.keys()))))
    unified = []
    for k in all_keys:
        source_text = paths_en.get(k)
        if not source_text or not isinstance(source_text, str) or not source_text.strip():
            source_text = paths_ar.get(k, k)
        unified.append((k, source_text))
    return unified

def mask_text(text):
    phs = re.findall(r'\{\{[a-zA-Z0-9_]+\}\}', text)
    masked = text
    for idx, p in enumerate(phs):
        masked = masked.replace(p, f'__V{idx}__')
    return masked, phs

def unmask_text(text, phs):
    res = text
    for idx, p in enumerate(phs):
        res = re.sub(rf'__\s*[vV]{idx}\s*__', p, res)
    return res

def call_gtrans(query, target_lang):
    url = f'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl={target_lang}&dt=t&q=' + urllib.parse.quote(query)
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'})
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode('utf-8'))
        return ''.join([part[0] for part in data[0] if part[0]])

def translate_batch(batch, target_lang, retries=3):
    masked_list = []
    phs_list = []
    for key, text in batch:
        m, phs = mask_text(text)
        masked_list.append(m)
        phs_list.append(phs)

    delim = '\n@@@\n'
    query = delim.join(masked_list)

    for attempt in range(retries):
        try:
            full_res = call_gtrans(query, target_lang)
            parts = full_res.split('@@@')
            if len(parts) != len(batch):
                # Fallback to single translations in this batch
                out = []
                for (k, t), phs in zip(batch, phs_list):
                    try:
                        single_masked, single_phs = mask_text(t)
                        r = call_gtrans(single_masked, target_lang).strip()
                        out.append(unmask_text(r, single_phs))
                    except Exception:
                        out.append(t)
                return out

            results = []
            for i, p in enumerate(parts):
                clean_p = unmask_text(p.strip(), phs_list[i])
                # verify all placeholders exist
                for ph in phs_list[i]:
                    if ph not in clean_p:
                        # Append dropped placeholder at end if missing
                        clean_p += f' {ph}'
                results.append(clean_p)
            return results
        except Exception as e:
            if attempt < retries - 1:
                time.sleep(1.5 * (attempt + 1))
            else:
                print(f"Warning: batch failed for {target_lang}: {e}. Falling back to source.")
                return [t for k, t in batch]

def set_nested(d, path_parts, value):
    curr = d
    for part in path_parts[:-1]:
        if part not in curr or not isinstance(curr[part], dict):
            curr[part] = {}
        curr = curr[part]
    curr[path_parts[-1]] = value

def build_language_file(lang_code):
    info = TARGET_LANGS[lang_code]
    print(f"\n==========================================")
    print(f"Translating for {info['name']} ({lang_code}) - {info['native']}")
    print(f"==========================================")

    cache_file = os.path.join(SCRATCH_DIR, f'cache_{lang_code}.json')
    cached_translations = {}
    if os.path.exists(cache_file):
        try:
            with open(cache_file, 'r', encoding='utf-8') as f:
                cached_translations = json.load(f)
            print(f"Loaded {len(cached_translations)} cached translations.")
        except Exception:
            cached_translations = {}

    unified_keys = load_source_paths()
    total_keys = len(unified_keys)

    # Filter keys needing translation
    to_translate = []
    for k, text in unified_keys:
        if k in GLOSSARY_OVERRIDES and lang_code in GLOSSARY_OVERRIDES[k]:
            cached_translations[k] = GLOSSARY_OVERRIDES[k][lang_code]
        elif k not in cached_translations:
            to_translate.append((k, text))

    print(f"Remaining keys to translate: {len(to_translate)} / {total_keys}")

    BATCH_SIZE = 25
    for i in range(0, len(to_translate), BATCH_SIZE):
        batch = to_translate[i:i + BATCH_SIZE]
        batch_results = translate_batch(batch, lang_code)
        for (k, _), trans in zip(batch, batch_results):
            cached_translations[k] = trans

        if (i // BATCH_SIZE) % 5 == 0 or (i + BATCH_SIZE) >= len(to_translate):
            print(f"[{lang_code}] Progress: {min(i + BATCH_SIZE, len(to_translate))} / {len(to_translate)} keys translated...")
            with open(cache_file, 'w', encoding='utf-8') as f:
                json.dump(cached_translations, f, ensure_ascii=False, indent=2)
        time.sleep(0.3)

    # Save final cache
    with open(cache_file, 'w', encoding='utf-8') as f:
        json.dump(cached_translations, f, ensure_ascii=False, indent=2)

    # Build nested object
    nested = {}
    for k, _ in unified_keys:
        val = cached_translations.get(k, '')
        parts = k.split('.')
        set_nested(nested, parts, val)

    # Generate TypeScript file
    out_path = os.path.join(I18N_DIR, f'{lang_code}.ts')
    json_formatted = json.dumps(nested, ensure_ascii=False, indent=2)
    ts_code = f"// i18n/{lang_code}.ts\n// Auto-generated translation for {info['name']} ({info['native']})\n\nconst {lang_code} = {json_formatted};\n\nexport default {lang_code};\n"

    with open(out_path, 'w', encoding='utf-8') as f:
        f.write(ts_code)

    file_size_kb = os.path.getsize(out_path) / 1024
    print(f"Successfully generated {out_path} ({file_size_kb:.1f} KB)")

if __name__ == '__main__':
    langs = sys.argv[1:] if len(sys.argv) > 1 else list(TARGET_LANGS.keys())
    for l in langs:
        if l in TARGET_LANGS:
            build_language_file(l)
        else:
            print(f"Unknown language: {l}")
