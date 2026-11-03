import os
import re
import json

# 1. Load keys from scratch/en.json and scratch/ar.json
with open('scratch/en.json', 'r', encoding='utf-8') as f:
    en = json.load(f)
with open('scratch/ar.json', 'r', encoding='utf-8') as f:
    ar = json.load(f)

def get_keys(d, prefix=''):
    keys = {}
    for k, v in d.items():
        curr = f'{prefix}.{k}' if prefix else k
        if isinstance(v, dict):
            keys.update(get_keys(v, curr))
        else:
            keys[curr] = v
    return keys

dict_en = get_keys(en)
dict_ar = get_keys(ar)
all_dict_keys = set(dict_en.keys()).union(set(dict_ar.keys()))

print(f"Total keys in EN: {len(dict_en)}")
print(f"Total keys in AR: {len(dict_ar)}")
print(f"Total unique keys across both: {len(all_dict_keys)}")

# 2. Search all .tsx and .ts files for t('...') or t("...")
t_calls = {}
files_scanned = 0

pattern = re.compile(r'\bt\(\s*[\"\']([a-zA-Z0-9_\.]+)[\"\']')

# Also search for hardcoded Arabic strings in JSX/TSX
arabic_pattern = re.compile(r'[\u0600-\u06FF]{3,}')

hardcoded_arabic_in_files = {}

for root, dirs, files in os.walk('.'):
    # skip node_modules, .git, .expo, dist, etc.
    if any(skip in root for skip in ['node_modules', '.git', '.expo', 'dist', 'scratch', 'supabase']):
        continue
    for file in files:
        if file.endswith(('.tsx', '.ts')) and not file.endswith('.d.ts') and 'i18n' not in root:
            files_scanned += 1
            filepath = os.path.join(root, file)
            with open(filepath, 'r', encoding='utf-8', errors='ignore') as f:
                content = f.read()
                matches = pattern.findall(content)
                for m in matches:
                    if m not in t_calls:
                        t_calls[m] = []
                    t_calls[m].append(filepath)

                # Check lines for hardcoded Arabic outside of comments
                ar_matches = []
                for line_idx, line in enumerate(content.splitlines()):
                    stripped = line.strip()
                    if stripped.startswith('//') or stripped.startswith('/*') or stripped.startswith('*'):
                        continue
                    if arabic_pattern.search(line):
                        ar_matches.append((line_idx + 1, stripped))
                if ar_matches:
                    hardcoded_arabic_in_files[filepath] = ar_matches

print(f"Total files scanned: {files_scanned}")
print(f"Unique t(...) keys invoked in code: {len(t_calls)}")

missing_in_dict = [k for k in t_calls if k not in all_dict_keys]
print(f"\n--- Invoked t(...) keys missing from dictionary: {len(missing_in_dict)} ---")
for k in sorted(missing_in_dict):
    print(f"  Missing key: '{k}' (invoked in {len(t_calls[k])} files: {t_calls[k][0]})")

# Analyze dictionary keys breakdown by top-level section
sections = {}
for k in all_dict_keys:
    sec = k.split('.')[0]
    sections[sec] = sections.get(sec, 0) + 1

print("\n--- Dictionary Keys Breakdown by Section ---")
for sec, count in sorted(sections.items(), key=lambda x: x[1], reverse=True):
    print(f"  {sec:25}: {count} keys")

print(f"\n--- Files with hardcoded Arabic texts (outside comments): {len(hardcoded_arabic_in_files)} files ---")
for f, items in sorted(hardcoded_arabic_in_files.items(), key=lambda x: len(x[1]), reverse=True)[:15]:
    print(f"  {f}: {len(items)} hardcoded Arabic occurrences")

# Save detailed report to scratch
report = {
    "total_dict_keys": len(all_dict_keys),
    "sections": sections,
    "invoked_keys_count": len(t_calls),
    "missing_keys": {k: t_calls[k] for k in missing_in_dict},
    "hardcoded_arabic_files": {f: len(items) for f, items in hardcoded_arabic_in_files.items()}
}
with open('scratch/audit_report.json', 'w', encoding='utf-8') as f:
    json.dump(report, f, indent=2, ensure_ascii=False)
