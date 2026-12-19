#!/usr/bin/env python3
"""Make one MP3 per word for Staunchcards, using Microsoft's Edge voices via edge-tts.

Run it from anywhere; it finds the repo root itself.

    pip install edge-tts
    python3 tools/make_audio.py              # all languages
    python3 tools/make_audio.py --only it    # one language
    python3 tools/make_audio.py --dry-run    # show what it would do, make nothing

For each word it writes public/audio/<lang>/<hash>.mp3 and adds an "audio" field to public/data/<lang>.json.
Files that already exist are skipped, so you can stop it and run it again to resume.
To redo a word, delete its MP3 (or all of audio/<lang>/) and run again.

edge-tts is an unofficial wrapper around Microsoft's online voices. It needs internet access and
could stop working if Microsoft changes the service. MP3s you already made keep working.
To see every voice name: edge-tts --list-voices
"""
import argparse
import asyncio
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"

# Default voices. Change them here or with --voice LANG=VOICE (for example --voice it=it-IT-DiegoNeural).
VOICES = {
    "ar": "ar-SA-ZariyahNeural",   # Modern Standard Arabic leaning, female. Male: ar-SA-HamedNeural
    "it": "it-IT-IsabellaNeural",  # female. Others: it-IT-ElsaNeural, it-IT-DiegoNeural (male)
}
RATE = "-15%"        # a little slower than normal speech, which helps when learning
CONCURRENCY = 4      # parallel requests; keep this low to be polite to the service
RETRIES = 3


def speakable(term: str) -> str:
    """Text sent to the voice. A slash would be read aloud, so turn it into a pause."""
    return term.replace(" / ", ", ").strip()


def audio_name(term: str) -> str:
    return hashlib.sha1(term.encode("utf-8")).hexdigest()[:12] + ".mp3"


def write_words(path: Path, words: list) -> None:
    """Same layout as the original files: one word per line."""
    body = ",\n".join(json.dumps(w, ensure_ascii=False) for w in words)
    path.write_text("[\n" + body + "\n]\n", encoding="utf-8")


async def make_one(edge_tts, sem, text, voice, out: Path, failures: list):
    async with sem:
        for attempt in range(1, RETRIES + 1):
            try:
                tmp = out.with_suffix(".part")
                await edge_tts.Communicate(text, voice, rate=RATE).save(str(tmp))
                if tmp.exists() and tmp.stat().st_size > 0:
                    tmp.replace(out)
                    return
                raise RuntimeError("empty audio")
            except Exception as e:  # network hiccups, rate limits, bad voice name
                if attempt == RETRIES:
                    failures.append((text, repr(e)))
                else:
                    await asyncio.sleep(2 * attempt)


async def do_language(edge_tts, lang: str, voice: str, dry: bool) -> int:
    src = DATA / f"{lang}.json"
    if not src.exists():
        print(f"[{lang}] {src} not found, skipping")
        return 0
    words = json.loads(src.read_text(encoding="utf-8"))
    folder = ROOT / "public" / "audio" / lang
    if not dry:
        folder.mkdir(parents=True, exist_ok=True)

    todo = {}      # term -> output path, one file per distinct term
    for w in words:
        out = folder / audio_name(w["term"])
        if not out.exists() or out.stat().st_size == 0:
            todo[w["term"]] = out
    print(f"[{lang}] {len(words)} words, voice {voice}, {len(todo)} files to make")
    if dry:
        return 0

    failures: list = []
    sem = asyncio.Semaphore(CONCURRENCY)
    tasks = [make_one(edge_tts, sem, speakable(t), voice, p, failures) for t, p in todo.items()]
    done = 0
    for coro in asyncio.as_completed(tasks):
        await coro
        done += 1
        if done % 20 == 0 or done == len(tasks):
            print(f"[{lang}] {done}/{len(tasks)}")

    missing = 0
    for w in words:
        out = folder / audio_name(w["term"])
        if out.exists() and out.stat().st_size > 0:
            w["audio"] = f"audio/{lang}/{out.name}"
        else:
            w.pop("audio", None)
            missing += 1
    # Stable id = the audio file's hash. The app keys the Missed list by it, so it must never change for a term.
    words = [{"id": audio_name(w["term"])[:-4], **{k: v for k, v in w.items() if k != "id"}} for w in words]
    write_words(src, words)
    if failures:
        print(f"[{lang}] {len(failures)} failed (run again to retry):")
        for text, err in failures[:10]:
            print("   ", text, "->", err)
    print(f"[{lang}] done. {len(words) - missing} of {len(words)} words have audio.")
    return len(failures)


async def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", help="language id to do, for example ar or it")
    ap.add_argument("--voice", action="append", default=[], metavar="LANG=VOICE", help="override a voice")
    ap.add_argument("--dry-run", action="store_true", help="count files to make and exit")
    args = ap.parse_args()

    voices = dict(VOICES)
    for item in args.voice:
        k, _, v = item.partition("=")
        if not v:
            ap.error("--voice needs LANG=VOICE")
        voices[k] = v

    edge_tts = None
    if not args.dry_run:
        try:
            import edge_tts  # noqa: F811
        except ImportError:
            print("edge-tts is not installed. Run: pip install edge-tts")
            return 1

    langs = json.loads((DATA / "languages.json").read_text(encoding="utf-8"))
    failed = 0
    for lang in langs:
        if args.only and lang["id"] != args.only:
            continue
        voice = voices.get(lang["id"])
        if not voice:
            print(f"[{lang['id']}] no voice set in VOICES, skipping")
            continue
        failed += await do_language(edge_tts, lang["id"], voice, args.dry_run)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
