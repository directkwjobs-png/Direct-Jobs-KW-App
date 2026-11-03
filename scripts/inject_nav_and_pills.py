import os
import sys
import json
import re
import time
import urllib.request
import urllib.parse

sys.stdout.reconfigure(encoding='utf-8')

I18N_DIR = 'i18n'
SCRATCH_DIR = 'scratch'

NAV_AND_PILL_KEYS = {
    # Bottom Nav
    "bottomNav.home": {
        "en": "Home",
        "ar": "الرئيسية",
    },
    "bottomNav.account": {
        "en": "Account",
        "ar": "حسابي",
    },
    "bottomNav.commercial": {
        "en": "Commercial",
        "ar": "الاعلانات التجارية",
    },
    "bottomNav.chats": {
        "en": "Chats",
        "ar": "المحادثات",
    },
    "bottomNav.search": {
        "en": "Search",
        "ar": "بحث",
    },
    "bottomNav.add": {
        "en": "Add",
        "ar": "إضافة",
    },

    # Home Page Cards & Pills
    "home.servicesMarketplace": {
        "en": "Services Marketplace",
        "ar": "سوق الإعلانات الحرفية و الفنية",
    },
    "home.servicesMarketplaceSub": {
        "en": "Browse services or post your service",
        "ar": "تصفح الخدمات أو أضف خدمتك",
    },
    "home.browseNow": {
        "en": "Browse Now",
        "ar": "تصفح الآن",
    },
    "home.viewCompanies": {
        "en": "View Companies",
        "ar": "تصفح الأن",
    },
    "home.jobSeekersSection": {
        "en": "Job Seekers",
        "ar": "الباحثون عن عمل",
    },
    "home.applyNow": {
        "en": "Apply Now",
        "ar": "قدّم الآن",
    },
    "home.applyOverseas": {
        "en": "Apply Overseas",
        "ar": "قدّم من الخارج",
    },
    "home.partTime": {
        "en": "Part-Time",
        "ar": "دوام جزئي",
    },
    "home.uploadCvGcc": {
        "en": "Upload your CV\n(GCC Citizens)",
        "ar": "ارفع سيرتك الذاتية\n(مواطنو دول الخليج)",
    },
    "home.uploadCvSaudi": {
        "en": "Upload your CV\n(Saudi Citizens)",
        "ar": "ارفع سيرتك الذاتية\n(مواطنو المملكة)",
    },
    "home.uploadCvNoNationality": {
        "en": "Upload your CV\n(No-Nationality)",
        "ar": "ارفع سيرتك الذاتية\n(غير محددي الجنسية)",
    },
    "home.uploadCvBtn": {
        "en": "Upload CV",
        "ar": "ارفع CV",
    },

    # Companies View Cards & Pills
    "view.viewAds": {
        "en": "View Ads",
        "ar": "عرض الإعلانات",
    },
    "view.viewOverseas": {
        "en": "View Overseas",
        "ar": "عرض من الخارج",
    },
    "view.partTime": {
        "en": "Part-Time",
        "ar": "دوام جزئي",
    },
    "view.browseGcc": {
        "en": "Browse GCC citizens applications",
        "ar": "تصفح طلبات مواطني دول مجلس التعاون",
    },
    "view.employmentPill": {
        "en": "Employment",
        "ar": "توظيف",
    },
    "view.browseSaudi": {
        "en": "Browse Saudi citizens applications",
        "ar": "تصفح طلبات التوظيف للمواطنين السعوديين",
    },
    "view.saudizationPill": {
        "en": "Saudization",
        "ar": "توطين",
    },
    "view.browseNoNationality": {
        "en": "Browse No-Nationality applications",
        "ar": "تصفح طلبات غير محددي الجنسية",
    },
    "view.browseNow": {
        "en": "Browse Applications",
        "ar": "تصفح الآن",
    },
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

# 1. Translate keys
translations_by_lang = {'en': {}, 'ar': {}}
for k, v in NAV_AND_PILL_KEYS.items():
    translations_by_lang['en'][k] = v['en']
    translations_by_lang['ar'][k] = v['ar']

for lang in TARGET_LANGS:
    translations_by_lang[lang] = {}
    print(f"Translating nav & pill keys into {lang}...")
    for k, v in NAV_AND_PILL_KEYS.items():
        src = v['en']
        try:
            res = call_gtrans(src, lang).strip()
            translations_by_lang[lang][k] = res
        except Exception as e:
            print(f"Error {k} -> {lang}: {e}")
            translations_by_lang[lang][k] = src
        time.sleep(0.12)

# Manual polish for specific terms:
# Urdu:
translations_by_lang['ur']['bottomNav.home'] = "مرکزی صفحہ"
translations_by_lang['ur']['bottomNav.account'] = "میرا اکاؤنٹ"
translations_by_lang['ur']['bottomNav.commercial'] = "تجارتی اشتہارات"
translations_by_lang['ur']['bottomNav.chats'] = "چیٹس"
translations_by_lang['ur']['bottomNav.search'] = "تلاش"
translations_by_lang['ur']['bottomNav.add'] = "شامل کریں"
translations_by_lang['ur']['view.employmentPill'] = "ملازمت"
translations_by_lang['ur']['home.uploadCvBtn'] = "سی وی اپ لوڈ کریں"

# Hindi:
translations_by_lang['hi']['bottomNav.home'] = "होम"
translations_by_lang['hi']['bottomNav.account'] = "प्रोफ़ाइल"
translations_by_lang['hi']['bottomNav.commercial'] = "व्यावसायिक विज्ञापन"
translations_by_lang['hi']['bottomNav.chats'] = "चैट"
translations_by_lang['hi']['bottomNav.search'] = "खोजें"
translations_by_lang['hi']['bottomNav.add'] = "विज्ञापन जोड़ें"
translations_by_lang['hi']['view.employmentPill'] = "रोजगार"
translations_by_lang['hi']['home.uploadCvBtn'] = "सीवी अपलोड करें"

# 2. Inject into all 10 language files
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

print("\nAll nav & pill keys injected successfully into all 10 dictionaries!")
