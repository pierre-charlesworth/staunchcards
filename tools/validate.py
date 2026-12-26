#!/usr/bin/env python3
"""Checks the word lists before they ship. Run:  python3 tools/validate.py

Errors stop the deploy (exit code 1). Warnings are printed but do not, because an inflected form
(a conjugated verb, a plural) legitimately differs from the dictionary form shown on the card."""
import hashlib, json, re, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public"
errors, warnings = [], []
err = lambda lang, msg: errors.append(f"[{lang}] {msg}")
warn = lambda lang, msg: warnings.append(f"[{lang}] {msg}")

ID_RE = re.compile(r"^[0-9a-f]{12}$")
ARABIC_MARKS = re.compile("[\u0640\u064B-\u065F\u0670\u06D6-\u06ED]")   # tatweel, harakat, Quranic marks
IT_ARTICLES = re.compile(r"^(il|lo|la|l'|i|gli|le|un|uno|una|un')\s*", re.I)


def sha12(term: str) -> str:
    return hashlib.sha1(term.encode("utf-8")).hexdigest()[:12]


def norm(s: str, lang: str) -> str:
    s = unicodedata.normalize("NFC", s).lower()
    if lang == "ar":
        s = ARABIC_MARKS.sub("", s)
        s = s.replace("أ", "ا").replace("إ", "ا").replace("آ", "ا")
    return s


def forms(term: str, lang: str) -> list:
    """The strings to look for in a sentence: each alternative ("tra / fra"), without articles or diacritics."""
    out = []
    for alt in term.split(" / "):
        alt = alt.strip()
        if lang == "it":
            alt = IT_ARTICLES.sub("", alt)
        alt = re.sub(r"\(.*?\)", "", alt).strip()
        if alt:
            out.append(norm(alt, lang))
    return out


def check_language(lang: dict) -> int:
    lid = lang["id"]
    path = PUB / lang["file"]
    if not path.exists():
        err(lid, f"{lang['file']} is missing")
        return 0
    text = path.read_text(encoding="utf-8")
    try:
        words = json.loads(text)
    except json.JSONDecodeError as e:
        err(lid, f"not valid JSON: {e}")
        return 0
    if not isinstance(words, list) or not words:
        err(lid, "must be a non-empty list")
        return 0

    # One word per line, in the layout tools/make_audio.py writes
    lines = text.rstrip("\n").split("\n")
    if lines[0] != "[" or lines[-1] != "]" or len(lines) != len(words) + 2:
        err(lid, f"layout: expected '[', one word per line, ']' ({len(words) + 2} lines), found {len(lines)}")

    seen_terms, seen_ids = {}, {}
    for n, w in enumerate(words, 1):
        where = f"word {n} ({w.get('term', '?')})"
        for key in ("id", "set", "term", "en", "audio", "ex"):
            if key not in w or w[key] in ("", None):
                err(lid, f"{where}: missing '{key}'")
        if not all(k in w for k in ("term", "id")):
            continue
        h = sha12(w["term"])
        if w["id"] != h:
            err(lid, f"{where}: id {w['id']} should be {h} (sha1 of the term)")
        if not ID_RE.match(str(w["id"])):
            err(lid, f"{where}: id is not 12 hex characters")
        want_audio = f"audio/{lid}/{h}.mp3"
        if w.get("audio") != want_audio:
            err(lid, f"{where}: audio is {w.get('audio')!r}, expected {want_audio!r}")
        else:
            f = PUB / want_audio
            if not f.exists() or f.stat().st_size == 0:
                err(lid, f"{where}: {want_audio} does not exist or is empty")
        if w["term"] in seen_terms:
            err(lid, f"{where}: duplicate term (also word {seen_terms[w['term']]})")
        seen_terms[w["term"]] = n
        if w["id"] in seen_ids:
            err(lid, f"{where}: duplicate id")
        seen_ids[w["id"]] = n

        accept = w.get("accept")
        if not isinstance(accept, list) or not all(isinstance(a, str) and a.strip() for a in accept):
            err(lid, f"{where}: needs 'accept', a list of other right answers")
        if lang.get("rom") and not w.get("rom"):
            err(lid, f"{where}: needs 'rom' (romanisation)")
        ex = w.get("ex")
        if not isinstance(ex, list) or len(ex) != 2:
            err(lid, f"{where}: needs exactly 2 example sentences, has {len(ex) if isinstance(ex, list) else 0}")
            continue
        fs = forms(w["term"], lid)
        for i, e in enumerate(ex, 1):
            if not e.get("t") or not e.get("en"):
                err(lid, f"{where}: example {i} needs 't' and 'en'")
                continue
            if lang.get("rom") and not e.get("rom"):
                err(lid, f"{where}: example {i} needs 'rom'")
            sent = norm(e["t"], lid)
            if fs and not any(f in sent for f in fs):
                warn(lid, f"{where}: example {i} does not contain the word as written: {e['t']}")
    return len(words)


def main() -> int:
    try:
        langs = json.loads((PUB / "data" / "languages.json").read_text(encoding="utf-8"))
    except Exception as e:
        print("ERROR: cannot read public/data/languages.json:", e)
        return 1
    ids = [l["id"] for l in langs]
    if len(ids) != len(set(ids)):
        err("languages", "duplicate language ids")
    total = sum(check_language(l) for l in langs)

    for w in warnings:
        print("warning:", w)
    for e in errors:
        print("ERROR:  ", e)
    print(f"\n{total} words in {len(langs)} languages: {len(errors)} errors, {len(warnings)} warnings")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
