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

## Notes

- Missed words and the last language chosen are saved in the browser (`localStorage`), per language. They do not sync between devices.
- The word lists were written from general knowledge, not from a frequency corpus. Order within a set is approximate. Have a native speaker check them.
- `index.html` contains a few lines that call `window.claude?.hot`. They only matter when the page runs inside Claude and do nothing elsewhere.
