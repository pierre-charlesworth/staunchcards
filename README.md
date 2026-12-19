# Staunchcards

A static flashcard site with a language switcher. The code is plain JavaScript and CSS in `src/`, bundled by Vite into a small static site. There is no server code: the word lists are JSON files and progress is saved in the browser.

Languages so far: Arabic (with romanisation) and Italian.

## Run it locally

Needs Node 20 or newer.

    npm install
    npm run dev          # live-reloading dev server at http://localhost:5173/staunchcards/
    npm run build        # builds the site into dist/
    npm run preview      # serves dist/ at http://localhost:4173/staunchcards/

## Host it on GitHub Pages

The workflow in `.github/workflows/deploy.yml` builds the site and publishes it on every push to `main`.

One-time setup: on GitHub open the repo, Settings, Pages, Source, and choose "GitHub Actions". The site appears at `https://<user>.github.io/<repo>/`. If you rename the repo, change `base` in `vite.config.js` to match.

## Folders

- `src/`: the app. `main.js` wires everything up, `state.js` holds shared state, `actions.js` moves through a deck, `store.js` handles saved data, `audio.js` plays sound, `ui/` draws the screen, `styles/` holds the CSS.
- `public/data/`: the word lists. `public/audio/`: the MP3s. Both are copied to the site as they are, so a word's `audio` field is `audio/<lang>/<hash>.mp3`.
- `tools/`: scripts for making audio.
- `tests/reference/`: screenshots of the site used to check that a change did not alter how it looks.
- `docs/PLAN.md`: the plan for further work.

## Add a language

1. Create `public/data/<id>.json`, an array of words:

       {"set": "Verbs", "term": "parlare", "en": "to speak"}

   Add `"rom": "..."` to each word if the language needs romanisation.
2. Add an entry to `public/data/languages.json`:

       {"id": "es", "name": "Spanish", "native": "Español", "rtl": false, "rom": false, "file": "data/es.json", "notes": {}}

   Set `"rtl": true` for a right-to-left script. `notes` is an optional text shown under a set's chips, keyed by set name.
3. Keep set names consistent across languages if you want them to line up. They do not have to match.

## Example sentences

A word can carry `"ex": [{"t": "sentence", "rom": "romanisation (Arabic only)", "en": "English"}, ...]`. The card shows them after you reveal the answer. Every word has two.

## Make the audio

`tools/make_audio.py` makes one MP3 per word with Microsoft's Edge voices (edge-tts) and adds an `audio` field to each word in `public/data/<lang>.json`. Run it on a computer with internet access:

    pip install edge-tts
    python3 tools/make_audio.py            # all languages
    python3 tools/make_audio.py --only it  # one language
    python3 tools/make_audio.py --voice it=it-IT-DiegoNeural   # pick a different voice

The speaker button on each card plays that MP3. A word with no MP3 falls back to the browser's own voice (`speech` in `public/data/languages.json`).

It skips files that already exist, so you can re-run it to resume. Then commit the new `public/audio/` folder and the updated `public/data/` files. `edge-tts --list-voices` shows every voice name.

## Notes

- Missed words and the last language chosen are saved in the browser (`localStorage`), per language. They do not sync between devices.
- The word lists were written from general knowledge, not from a frequency corpus. Order within a set is approximate. Have a native speaker check them.
