import glob
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc"

BANNED_JARGON = [
    r"\bapi\s*key\b",
    r"\bapi-nyckel\b",
    r"\bendpoint\b",
    r"\bcors\b",
    r"\btoken\b",
    r"\bpayload\b",
    r"\boauth\b",
    r"\bpkce\b",
]


def extract_i18n_maps(js_path):
    with open(js_path, "r", encoding="utf-8") as f:
        src = f.read()
    # Evaluate i18n.js in jsc and print JSON of en and sv dictionaries
    script = (
        "var window = {}; var document = { querySelectorAll: function(){return [];}, documentElement: {lang:'en'} }; "
        "var navigator = { language: 'en', languages: ['en'] };\n"
        + src
        + "\nvar out = { en: window.StudyApp.I18n._dictionaries ? window.StudyApp.I18n._dictionaries.en : null, "
        + "sv: window.StudyApp.I18n._dictionaries ? window.StudyApp.I18n._dictionaries.sv : null }; "
        + "print(JSON.stringify(out));"
    )
    res = subprocess.run([JSC, "-e", script], capture_output=True, text=True, check=False)
    if res.returncode != 0:
        raise RuntimeError(f"jsc failed evaluating i18n.js: {res.stderr}\n{res.stdout}")
    import json
    return json.loads(res.stdout.strip())


def check_js_syntax():
    js_files = sorted(glob.glob(os.path.join(ROOT, "js", "*.js")))
    if os.path.exists(os.path.join(ROOT, "sw.js")):
        js_files.append(os.path.join(ROOT, "sw.js"))
    errors = []
    for path in js_files:
        with open(path, "r", encoding="utf-8") as f:
            code = f.read()
        import json
        probe = f"try {{ new Function({json.dumps(code)}); }} catch (e) {{ print(e); quit(1); }}"
        res = subprocess.run([JSC, "-e", probe], capture_output=True, text=True, check=False)
        if res.returncode != 0:
            errors.append(f"{os.path.relpath(path, ROOT)}: {res.stderr or res.stdout}")
    return errors


def check_i18n_and_html():
    i18n_path = os.path.join(ROOT, "js", "i18n.js")
    data = extract_i18n_maps(i18n_path)
    en = data.get("en")
    sv = data.get("sv")
    errors = []
    if not isinstance(en, dict) or not isinstance(sv, dict):
        return ["js/i18n.js must expose _dictionaries.en and _dictionaries.sv for automated parity checks."]

    en_keys = set(en.keys())
    sv_keys = set(sv.keys())
    for k in sorted(en_keys - sv_keys):
        errors.append(f"Missing SV translation key: {k}")
    for k in sorted(sv_keys - en_keys):
        errors.append(f"Missing EN translation key: {k}")

    var_re = re.compile(r"\{([a-zA-Z0-9_]+)\}")
    for k in sorted(en_keys & sv_keys):
        ev = sorted(var_re.findall(str(en[k])))
        svv = sorted(var_re.findall(str(sv[k])))
        if ev != svv:
            errors.append(f"Placeholder mismatch on '{k}': en={ev} vs sv={svv}")

    for lang, d in [("en", en), ("sv", sv)]:
        for k, val in d.items():
            text = str(val)
            for pat in BANNED_JARGON:
                if re.search(pat, text, re.IGNORECASE):
                    errors.append(f"Banned jargon ({pat}) in {lang}.{k}: {text}")

    index_path = os.path.join(ROOT, "index.html")
    with open(index_path, "r", encoding="utf-8") as f:
        html = f.read()

    for attr in ["data-i18n", "data-i18n-placeholder", "data-i18n-aria-label", "data-i18n-title"]:
        for key in re.findall(attr + r'="([^"]+)"', html):
            if key not in en_keys:
                errors.append(f"index.html {attr}='{key}' missing from en dictionary")
            if key not in sv_keys:
                errors.append(f"index.html {attr}='{key}' missing from sv dictionary")

    # Strip tags/scripts/styles for visible HTML jargon check
    html_visible = re.sub(r"<script[\s\S]*?</script>", " ", html, flags=re.IGNORECASE)
    html_visible = re.sub(r"<style[\s\S]*?</style>", " ", html_visible, flags=re.IGNORECASE)
    html_visible = re.sub(r"<[^>]+>", " ", html_visible)
    for pat in BANNED_JARGON:
        if re.search(pat, html_visible, re.IGNORECASE):
            errors.append(f"Banned jargon ({pat}) in index.html visible copy")

    # DOM element ID consistency check (static getElementById calls vs index.html)
    html_ids = set(re.findall(r'id="([^"]+)"', html))
    dynamic_ids = {"study-answered-count", "study-timer-pill"}
    for path in sorted(glob.glob(os.path.join(ROOT, "js", "*.js"))):
        with open(path, "r", encoding="utf-8") as f:
            js_src = f.read()
        rel = os.path.relpath(path, ROOT)
        for dom_id in re.findall(r'getElementById\([\'"]([^\'"]+)[\'"]\)', js_src):
            if dom_id not in html_ids and dom_id not in dynamic_ids:
                errors.append(f"{rel} references missing DOM id '{dom_id}' not in index.html")
        if re.search(r'\.(innerHTML|outerHTML|insertAdjacentHTML)\b', js_src):
            errors.append(f"{rel} uses forbidden HTML injection API")
        if re.search(r'^\s*(const|let|class)\s+', js_src, re.MULTILINE) or re.search(r'=>', js_src):
            errors.append(f"{rel} violates ES5-in-IIFE style (const/let/class/arrow)")

    return errors


def main():
    errs = []
    errs.extend(check_js_syntax())
    errs.extend(check_i18n_and_html())
    if errs:
        print("PARITY / QUALITY CHECK FAILED:")
        for e in errs:
            print(" -", e)
        sys.exit(1)
    print("Syntax, EN/SV i18n parity, HTML key parity, and zero-jargon checks PASSED.")


if __name__ == "__main__":
    main()
