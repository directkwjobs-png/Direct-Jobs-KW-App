import os
import sys
import json
import urllib.request
import urllib.parse
import time

sys.stdout.reconfigure(encoding='utf-8')

I18N_DIR = 'i18n'
SCRATCH_DIR = 'scratch'

KEYS_TO_INJECT = {
    "companiesSectorPick.v2.subtitle.gcc": {
        "en": "Pick a sector to browse GCC citizens applications",
        "ar": "اختر القطاع لتصفح طلبات مواطني دول مجلس التعاون",
    },
    "companiesSectorPick.v2.subtitle.no_nationality": {
        "en": "Pick a sector to browse no-nationality applications",
        "ar": "اختر القطاع لتصفح طلبات غير محددي الجنسية",
    },
    "companiesSectorPick.v2.subtitle.saudi": {
        "en": "Pick a sector to browse Saudi citizens applications",
        "ar": "اختر القطاع لتصفح طلبات الكوادر السعودية",
    },
    "jobSectorPick.v2.subtitle.gcc": {
        "en": "Select sector to upload CV - GCC Citizens",
        "ar": "اختر القطاع لرفع سيرتك الذاتية - مواطني دول مجلس التعاون",
    },
    "jobSectorPick.v2.subtitle.no_nationality": {
        "en": "Select sector to upload CV - No Nationality",
        "ar": "اختر القطاع لرفع سيرتك الذاتية - غير محددي الجنسية",
    },
    "jobSectorPick.v2.subtitle.saudi": {
        "en": "Select sector to upload CV - Saudi Citizens",
        "ar": "اختر القطاع لرفع سيرتك الذاتية - الكوادر السعودية",
    },
    "sectorBrowse.availableProfessions": {
        "en": "Available Professions",
        "ar": "المهن المتاحة",
    },
    "sectorBrowse.professionsLabel": {
        "en": "professions",
        "ar": "مهنة",
    },
    "sectorBrowse.empty": {
        "en": "No professions available",
        "ar": "لا توجد مهن متاحة حالياً",
    },
    "common.commercialSoonTitle": {
        "en": "Available Soon",
        "ar": "قريباً",
    },
    "common.commercialSoonMsg": {
        "en": "Commercial Ads will be available soon. Stay tuned!",
        "ar": "سيتم إطلاق الإعلانات التجارية قريباً. ترقبوا!",
    },
    "common.unspecified": {
        "en": "Unspecified",
        "ar": "غير محدد",
    },
    "common.all": {
        "en": "All",
        "ar": "الكل",
    }
}

TARGET_LANGS = ['hi', 'ur', 'bn', 'tl', 'id', 'ml', 'te', 'ta']

def call_gtrans(query, target_lang):
    url = f'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl={target_lang}&dt=t&q=' + urllib.parse.quote(query)
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'})
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode('utf-8'))
        return ''.join([part[0] for part in data[0] if part[0]])

def set_nested(d, path_parts, value):
    curr = d
    for part in path_parts[:-1]:
        if part not in curr or not isinstance(curr[part], dict):
            curr[part] = {}
        curr = curr[part]
    curr[path_parts[-1]] = value

translations_by_lang = {'en': {}, 'ar': {}}
for k, v in KEYS_TO_INJECT.items():
    translations_by_lang['en'][k] = v['en']
    translations_by_lang['ar'][k] = v['ar']

for lang in TARGET_LANGS:
    translations_by_lang[lang] = {}
    print(f"Translating into {lang}...")
    for k, v in KEYS_TO_INJECT.items():
        src = v['en']
        try:
            res = call_gtrans(src, lang).strip()
            translations_by_lang[lang][k] = res
        except Exception as e:
            print(f"Error {k} -> {lang}: {e}")
            translations_by_lang[lang][k] = src
        time.sleep(0.1)

# Specific Urdu / Hindi refinements
translations_by_lang['ur']['common.all'] = "تمام"
translations_by_lang['hi']['common.all'] = "सभी"
translations_by_lang['ur']['sectorBrowse.availableProfessions'] = "دستیاب پیشے"
translations_by_lang['hi']['sectorBrowse.availableProfessions'] = "उपलब्ध व्यवसाय"
translations_by_lang['ur']['sectorBrowse.professionsLabel'] = "پیشے"
translations_by_lang['hi']['sectorBrowse.professionsLabel'] = "व्यवसाय"

all_langs = ['ar', 'en', 'hi', 'ur', 'bn', 'tl', 'id', 'ml', 'te', 'ta']

for lang in all_langs:
    filepath = os.path.join(I18N_DIR, f'{lang}.ts')
    cache_path = os.path.join(SCRATCH_DIR, f'cache_{lang}.json')
    if os.path.exists(cache_path):
        with open(cache_path, 'r', encoding='utf-8') as f:
            cached = json.load(f)
    else:
        cached = {}

    for k, trans in translations_by_lang[lang].items():
        cached[k] = trans

    with open(cache_path, 'w', encoding='utf-8') as f:
        json.dump(cached, f, ensure_ascii=False, indent=2)

    nested = {}
    for k in sorted(cached.keys()):
        parts = k.split('.')
        set_nested(nested, parts, cached[k])

    json_str = json.dumps(nested, ensure_ascii=False, indent=2)
    ts_code = f"// i18n/{lang}.ts\n\nconst {lang} = {json_str};\n\nexport default {lang};\n"
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(ts_code)
    print(f"Updated {filepath} with {len(cached)} total keys.")

print("\nSuccessfully injected sector & common keys across all 10 dictionaries!")
