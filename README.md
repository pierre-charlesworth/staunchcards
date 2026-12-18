# Staunchcards

A static flashcard site with a language switcher. No build step and no server code: it is one `index.html` plus JSON word lists.

Languages so far: Arabic (with romanisation) and Italian.

## Run it locally

Browsers block `fetch` from `file://`, so serve the folder:

    python3 -m http.server 8000

Then open http://localhost:8000.

## Host it on GitHub Pages

1. Push these files to a public repo.
2. Settings, Pages, Source: "Deploy from a branch", branch `main`, folder `/ (root)`.
3. The site appears at `https://<user>.github.io/<repo>/`.

## Add a language

1. Create `data/<id>.json`, an array of words:

       {"set": "Verbs", "term": "parlare", "en": "to speak"}

   Add `"rom": "..."` to each word if the language needs romanisation.
2. Add an entry to `data/languages.json`:

       {"id": "es", "name": "Spanish", "native": "Español", "rtl": false, "rom": false, "file": "data/es.json", "notes": {}}

   Set `"rtl": true` for a right-to-left script. `notes` is an optional text shown under a set's chips, keyed by set name.
3. Keep set names consistent across languages if you want them to line up. They do not have to match.

## Example sentences

A word can carry `"ex": [{"t": "sentence", "rom": "romanisation (Arabic only)", "en": "English"}, ...]`. The card shows them after you reveal the answer. Only the Little words set has them so far.

## Make the audio

`tools/make_audio.py` makes one MP3 per word with Microsoft's Edge voices (edge-tts) and adds an `audio` field to each word in `data/<lang>.json`. Run it on a computer with internet access:

    pip install edge-tts
    python3 tools/make_audio.py            # all languages
    python3 tools/make_audio.py --only it  # one language
    python3 tools/make_audio.py --voice it=it-IT-DiegoNeural   # pick a different voice

The speaker button on each card plays that MP3. A word with no MP3 falls back to the browser's own voice (`speech` in `data/languages.json`).

It skips files that already exist, so you can re-run it to resume. Then commit the new `audio/` folder and the updated `data/` files. `edge-tts --list-voices` shows every voice name.

## Notes

- Missed words and the last language chosen are saved in the browser (`localStorage`), per language. They do not sync between devices.
- The word lists were written from general knowledge, not from a frequency corpus. Order within a set is approximate. Have a native speaker check them.
- `index.html` contains a few lines that call `window.claude?.hot`. They only matter when the page runs inside Claude and do nothing elsewhere.
