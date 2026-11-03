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

NEW_KEYS = {
    # 1. Missing keys called by code
    "common.actions.refresh": {
        "en": "Refresh",
        "ar": "تحديث",
    },
    "common.readOnly": {
        "en": "Read-only",
        "ar": "للقراءة فقط",
    },
    "common.unexpected": {
        "en": "An unexpected error occurred. Please try again.",
        "ar": "حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.",
    },
    "forgotPassword.recoveryLinkInvalid": {
        "en": "The recovery link is invalid or expired. Please request a new one.",
        "ar": "رابط الاستعادة غير صالح أو منتهي الصلاحية. يرجى طلب رابط جديد.",
    },
    "forgotPassword.recoveryReady": {
        "en": "Recovery link verified. You can now set a new password.",
        "ar": "تم التحقق من رابط الاستعادة. يمكنك الآن تعيين كلمة مرور جديدة.",
    },
    "forgotPassword.safeSuccessMsg": {
        "en": "If this email is registered with us, a password reset link will be sent shortly.",
        "ar": "إذا كان هذا الإيميل مسجلًا لدينا، سيتم إرسال رابط إعادة تعيين كلمة المرور إليه خلال لحظات.",
    },
    "forgotPassword.cooldownMsg": {
        "en": "Please wait a moment before trying again.",
        "ar": "انتظر قليلًا قبل إعادة المحاولة.",
    },
    "jobs.application.fields.partTimeType": {
        "en": "Part-time Type",
        "ar": "نوع الدوام الجزئي",
    },
    "settings.call_error": {
        "en": "Could not initiate phone call. Please check your phone settings.",
        "ar": "تعذر إجراء المكالمة. يرجى التحقق من إعدادات الهاتف.",
    },
    "terms.accept.successTitle": {
        "en": "Terms Accepted",
        "ar": "تمت الموافقة على الشروط",
    },

    # 2. Registration Form Validations
    "register.validation.nameRequired": {
        "en": "Please enter your full name.",
        "ar": "الرجاء إدخال الاسم الكامل.",
    },
    "register.validation.companyNameRequired": {
        "en": "Please enter the company name.",
        "ar": "الرجاء إدخال اسم الشركة.",
    },
    "register.validation.emailRequired": {
        "en": "Please enter your email address.",
        "ar": "الرجاء إدخال البريد الإلكتروني.",
    },
    "register.validation.emailInvalid": {
        "en": "Please enter a valid email address.",
        "ar": "البريد الإلكتروني غير صحيح. تأكد من كتابته بشكل سليم.",
    },
    "register.validation.nationalityRequired": {
        "en": "Please select your nationality.",
        "ar": "الرجاء اختيار الجنسية.",
    },
    "register.validation.residencyRequired": {
        "en": "Please select your country of residency.",
        "ar": "الرجاء اختيار بلد الإقامة.",
    },
    "register.validation.passwordRequired": {
        "en": "Please enter your password.",
        "ar": "الرجاء إدخال كلمة المرور.",
    },
    "register.validation.confirmPasswordRequired": {
        "en": "Please confirm your password.",
        "ar": "الرجاء تأكيد كلمة المرور.",
    },
    "register.validation.termsRequired": {
        "en": "You must accept the terms and conditions before creating an account.",
        "ar": "يجب الموافقة على الشروط والأحكام قبل إنشاء الحساب.",
    },

    # 3. Delete Account Dialogs & Prompts
    "settings.deleteAccount.passwordRequired": {
        "en": "Please enter your current password.",
        "ar": "يرجى إدخال كلمة المرور الحالية.",
    },
    "settings.deleteAccount.confirmWordPrompt": {
        "en": "Please type \"{{word}}\" to confirm deletion.",
        "ar": "يرجى كتابة \"{{word}}\" لتأكيد الحذف.",
    },
    "settings.deleteAccount.finalConfirmTitle": {
        "en": "⚠️ Final Deletion Confirmation",
        "ar": "⚠️ تأكيد الحذف النهائي",
    },
    "settings.deleteAccount.finalConfirmMsg": {
        "en": "Are you sure? Your account and all associated data will be permanently deleted and cannot be recovered.",
        "ar": "هل أنت متأكد؟ سيتم حذف حسابك وجميع بياناتك نهائياً ولا يمكن استرجاعها.",
    },
    "settings.deleteAccount.confirmBtn": {
        "en": "Yes, delete my account",
        "ar": "نعم، احذف حسابي",
    },

    # 4. Upload CV Guards
    "jobs.uploadCv.restrictedTitle": {
        "en": "Access Restricted",
        "ar": "تنبيه",
    },
    "jobs.uploadCv.advertiserBlocked": {
        "en": "Sorry, advertiser accounts cannot upload job seeker CVs.",
        "ar": "عذراً، حسابات المعلنين غير مصرح لها برفع السير الذاتية.",
    },
    "jobs.uploadCv.gccOnly": {
        "en": "Sorry, this CV upload section is reserved for GCC citizens only.",
        "ar": "عذراً، قسم رفع السيرة الذاتية مخصص فقط لمواطني دول مجلس التعاون الخليجي.",
    },
    "jobs.uploadCv.saudiOnly": {
        "en": "Sorry, this CV upload section is reserved for Saudi citizens only.",
        "ar": "عذراً، قسم رفع السيرة الذاتية مخصص فقط للمواطنين السعوديين.",
    },
}

TARGET_LANGS = ['hi', 'ur', 'bn', 'tl', 'id', 'ml', 'te', 'ta']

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

def set_nested(d, path_parts, value):
    curr = d
    for part in path_parts[:-1]:
        if part not in curr or not isinstance(curr[part], dict):
            curr[part] = {}
        curr = curr[part]
    curr[path_parts[-1]] = value

# 1. Translate NEW_KEYS for all target langs
translations_by_lang = {'en': {}, 'ar': {}}
for k, v in NEW_KEYS.items():
    translations_by_lang['en'][k] = v['en']
    translations_by_lang['ar'][k] = v['ar']

for lang in TARGET_LANGS:
    translations_by_lang[lang] = {}
    print(f"Translating {len(NEW_KEYS)} new keys into {lang}...")
    for k, v in NEW_KEYS.items():
        src = v['en']
        m, phs = mask_text(src)
        try:
            trans = call_gtrans(m, lang).strip()
            res = unmask_text(trans, phs)
            for ph in phs:
                if ph not in res:
                    res += f" {ph}"
            translations_by_lang[lang][k] = res
        except Exception as e:
            print(f"Error translating '{k}' into {lang}: {e}")
            translations_by_lang[lang][k] = src
        time.sleep(0.15)

# 2. Inject into all 10 language files
all_langs = ['ar', 'en', 'hi', 'ur', 'bn', 'tl', 'id', 'ml', 'te', 'ta']

for lang in all_langs:
    filepath = os.path.join(I18N_DIR, f'{lang}.ts')
    with open(filepath, 'r', encoding='utf-8') as f:
        code = f.read()

    # Find the JSON/object part: const <lang> = { ... };
    # For en.ts and ar.ts, we can parse using the scratch JSON or load it
    cache_path = os.path.join(SCRATCH_DIR, f'cache_{lang}.json')
    if os.path.exists(cache_path):
        with open(cache_path, 'r', encoding='utf-8') as f:
            cached = json.load(f)
    elif lang == 'en':
        with open(os.path.join(SCRATCH_DIR, 'en.json'), 'r', encoding='utf-8') as f:
            en_full = json.load(f)
        def flatten(d, p=''):
            flat = {}
            for k, val in d.items():
                cp = f"{p}.{k}" if p else k
                if isinstance(val, dict):
                    flat.update(flatten(val, cp))
                else:
                    flat[cp] = val
            return flat
        cached = flatten(en_full)
    elif lang == 'ar':
        with open(os.path.join(SCRATCH_DIR, 'ar.json'), 'r', encoding='utf-8') as f:
            ar_full = json.load(f)
        def flatten(d, p=''):
            flat = {}
            for k, val in d.items():
                cp = f"{p}.{k}" if p else k
                if isinstance(val, dict):
                    flat.update(flatten(val, cp))
                else:
                    flat[cp] = val
            return flat
        cached = flatten(ar_full)
    else:
        cached = {}

    # Update with new keys
    for k, trans in translations_by_lang[lang].items():
        cached[k] = trans

    # Save cache
    with open(cache_path, 'w', encoding='utf-8') as f:
        json.dump(cached, f, ensure_ascii=False, indent=2)

    # Build nested object
    nested = {}
    for k in sorted(cached.keys()):
        parts = k.split('.')
        set_nested(nested, parts, cached[k])

    # Write TypeScript file
    json_str = json.dumps(nested, ensure_ascii=False, indent=2)
    ts_code = f"// i18n/{lang}.ts\n\nconst {lang} = {json_str};\n\nexport default {lang};\n"
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(ts_code)
    print(f"Updated {filepath} with {len(cached)} total keys.")

print("\nAll 10 language dictionaries successfully injected and updated!")
