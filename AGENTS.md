# Working on Staunchcards

A free, phone-first vocabulary flashcard app (Arabic, Italian) with a pixel pet. Plain JavaScript and CSS, built by Vite,
hosted on GitHub Pages at https://pierre-charlesworth.github.io/staunchcards/. No server, no framework.

## Read next
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how it works and where things live.
- [docs/ROADMAP.md](docs/ROADMAP.md): what is open, what is only an idea, what is done.
- [docs/history/](docs/history/): the old plans. Background only; where they disagree with the code, the code wins.

## Rules
- **This repo is public.** No personal or private information in any file or commit message.
- **The pet must need no chores, shop or currency.**
- **Don't change the look** of the logo, card, strip or round buttons without the owner's approval. Test at 390 x 844 first.
- **Never regenerate, rename or delete an MP3** in `public/audio/`. A word's `id` and audio name are `sha1(term)[:12]`,
  so editing a `term` orphans its audio and the learner's progress.
- **Keep saved data readable.** Don't rename `localStorage` keys or change a record's shape without reading old ones.
- Every animation needs a `prefers-reduced-motion` path. No frameworks. Never reload the page without being asked.
- Put rules in the pure files (`srs-core.js`, `pet-core.js`) and unit test them.

## Commands
    npm install
    npm run dev            # http://localhost:5173/staunchcards/
    npm run build
    npm run test:unit      # rules, and the file map in ARCHITECTURE.md
    npm test               # browser tests; builds first. CHROME_PATH=/path/to/chrome to use an installed one
    npm run validate       # word lists: errors fail, warnings don't

## Shipping
1. Work on a branch.
2. Run all three checks above.
3. Look at screenshots of anything visual.
4. Fast-forward `main` and push. **A push to `main` deploys** once CI passes.
5. Wait for the Actions run to go green, then open the live site and tap **Reload** on the "new version" message.

## Keeping the docs true
Update `docs/ARCHITECTURE.md` when behaviour, saved data or files change, and `docs/ROADMAP.md` when something is
finished, agreed or dropped, in the same commit. A unit test fails if a file in `src/` or `tools/` is missing from the file map.

## Traps
- Browser tests block service workers and use reduced motion, so motion and offline behaviour need checking by hand.
- A test that seeds storage must first leave the app (load `data/languages.json`), or the running app saves over it.
- A deploy can hang at "Install the test browser". A new push to `main` cancels the stuck run.
- `npm test` reuses a preview server already on port 4173, which may be serving an old build.
