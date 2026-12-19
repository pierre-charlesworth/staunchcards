# Staunchcards: optimisation and polish plan

Written 19 Dec 2026 for a Sonnet session to implement. Work through the phases in order. Each phase ends in a working, pushed site. Don't start a phase until the one before it passes its checks.

## 0. Read this first

**What the site is now**
- One static `index.html` (28 KB: inline CSS, inline JS, inline SVG) on GitHub Pages from `pierre-charlesworth/staunchcards`, branch `main`, at https://pierre-charlesworth.github.io/staunchcards/
- `data/languages.json` lists the languages. `data/ar.json` (206 words, 70 KB) and `data/it.json` (221 words, 52 KB) hold one word per line: `{set, term, rom?, en, audio, ex:[{t, rom?, en}, {t, rom?, en}]}`
- `audio/<lang>/<sha1(term)[:12]>.mp3`: 427 files, 5.3 MB, made by `tools/make_audio.py` (edge-tts) on Pierre's laptop
- No build step, no tests, no service worker, no manifest, no `.gitignore` (two `.DS_Store` files are tracked)

**Hard constraints**
1. Keep the look exactly as it is: the logo, the card, the strip, the round ✕ / eye-or-speaker / ✓ row at the bottom of the card, the round ‹ › buttons in the top corners, the example-sentence styling, light and dark. Pierre iterated on these by hand. New motion must sit on top of that design, not change it.
2. The site is phone first. Test at 390×844 and at 1280×800.
3. Your workspace cannot reach `speech.platform.bing.com`, so you can't make audio. Never regenerate or rename MP3s. If data changes would need new audio, tell Pierre to run `python3 tools/make_audio.py` on his laptop.
4. You can only push to the repo after it is attached with `add_repo` (access "push"). The `gh` CLI token does not work. `git push` prints a harmless "expected 'acknowledgments'" line.
5. Arabic is RTL. In an RTL flex column, `align-items:flex-start` is the right edge.
6. Keep `localStorage` keys `vocab-missed-v1-<lang>` and `vocab-language-v1` working, plus the legacy `arabic-core-missed-v1` migration, or Pierre loses his missed lists.
7. Respect `prefers-reduced-motion`: every animation needs a no-motion path.

**How to report to Pierre**
- Lead with what now works, then numbered steps if he must do anything, five items at most, one concrete next action at the end, specific time estimates
- Don't use these phrases: load bearing, that's not nothing, blast radius, footgun, yak shaving, belt-and-suspenders, smoking gun

## 1. What's slowing it down or holding it back

| Area | Finding | Effect |
|---|---|---|
| First load | Three requests in a row before the first card: Google Fonts CSS (render-blocking, on another host), then `languages.json`, then the language file | Blank or unstyled card for a few hundred ms on mobile data, more on a cold start |
| Fonts | Two Google families, full Arabic Naskh at 2 weights | The largest download on first visit; text reflows when fonts arrive |
| Offline | No service worker | Doesn't work on a train; every visit refetches |
| Install | No web manifest or app icons | "Add to Home Screen" gives a generic icon and browser chrome |
| Audio | MP3 fetched only when the speaker is tapped | Short gap before the first sound on each card |
| Rendering | `render()` rebuilds the language buttons, set chips and strip on every tap | Fine at this size, but it blocks smooth transitions: nodes are swapped, not moved |
| Motion | Only the progress bar transitions | Cards change with a hard cut; marking feels abrupt |
| Input | Taps only: no swipe, no keyboard shortcuts | Slower to drill; no desktop use |
| State | Position and results live only in memory | Reloading or switching apps mid-set loses your place |
| Word identity | Missed list keyed by `term + '\|' + en` | Editing an English gloss silently drops that word from the missed list |
| Code shape | 495-line single file, global `S`, no modules | Every new feature makes the file harder to change safely |
| Checks | All testing so far was by hand in headless Chrome | Regressions (like RTL alignment) come back unnoticed |
| Repo hygiene | `.DS_Store` tracked, `tools/__pycache__` present | Noise in diffs |

There is no backend, and none is needed yet. Everything is static files plus `localStorage`. See section 8 for when that changes.

## 2. Target architecture

Keep it framework-free; the app is small and a framework would cost more than it saves. Add a light build so the code can grow:

```
staunchcards/
  index.html              # shell only: markup, no inline JS/CSS
  src/
    main.js               # boot: load languages, restore session, first render
    state.js              # the state object + pure functions (go, mark, newDeck); no DOM
    store.js              # localStorage: missed lists, session, language; versioned keys
    data.js               # fetch + cache language files; word ids
    audio.js              # play / prefetch / fallback voice
    ui/card.js            # card render + reveal + transitions
    ui/strip.js           # neighbour-word strip
    ui/menu.js            # menu, language buttons, set chips
    ui/gestures.js        # swipe + keyboard
    motion.js             # shared durations/easings, reduced-motion check
    styles/
      tokens.css          # the current :root variables, unchanged
      base.css  card.css  menu.css  motion.css
  public/
    data/  audio/  fonts/  icons/  manifest.webmanifest
  tools/
    make_audio.py         # unchanged behaviour
    validate.py           # new: data checks (section 6)
  tests/
    smoke.spec.js         # Playwright
  vite.config.js
  .github/workflows/deploy.yml
```

- **Vite** for dev server, minification and hashed file names (safe long caching). Plain ES modules with `// @ts-check` and JSDoc types for the word shape; no TypeScript compile step.
- **vite-plugin-pwa** (Workbox) for the service worker and manifest.
- **GitHub Actions** builds and deploys to Pages. This needs one manual step from Pierre (Phase 1).
- Moving `data/` and `audio/` under `public/` keeps their URLs the same (`data/ar.json`, `audio/ar/…`), so `make_audio.py` only needs its paths updated.

## 3. Phases

Time estimates are for you, not Pierre.

### Phase 1: split the file and add a build (about 2 hours)

Goal: identical site, new structure. No visible change at all.

1. Add `.gitignore` (`.DS_Store`, `node_modules/`, `dist/`, `__pycache__/`, `*.pyc`), then `git rm --cached` the tracked `.DS_Store` files.
2. Before touching code, take reference screenshots of the current live site at 390×844, light and dark, for: Arabic card unrevealed, Arabic revealed, Italian revealed, quizzer view, menu open, round finished. Keep them in `tests/reference/`. These are your yardstick for "looks the same".
3. `npm init`, add `vite`, `vite-plugin-pwa`, `@playwright/test` as dev dependencies. Set `base: '/staunchcards/'` in `vite.config.js`.
4. Move CSS into `src/styles/*.css` and JS into the modules in section 2. Copy, don't rewrite: keep logic identical. Move `data/` and `audio/` to `public/`. Update the paths in `tools/make_audio.py` and the README.
5. Drop the `window.claude?.hot` snapshot code; it only mattered for the old artifact copy.
6. Add `.github/workflows/deploy.yml`: on push to `main`, `npm ci`, `npm run build`, upload `dist/` with `actions/upload-pages-artifact`, deploy with `actions/deploy-pages`.
7. **Pierre's step:** before you push, ask him to open the repo on GitHub → Settings → Pages → Source and pick "GitHub Actions". Until he does, a push changes nothing live. Tell him it takes 30 seconds.

**Done when:** `npm run build` works, the deployed site matches every reference screenshot, missed lists from before survive, and the console shows no errors.

### Phase 2: faster first load and offline (about 2 hours)

1. **Self-host fonts.** Download Source Sans 3 (400, 600, 700) and Noto Naskh Arabic (500, 700) as woff2 and subset them with `pyftsubset` (fonttools): Latin plus Latin Extended for Source Sans (Italian accents and romanisation marks such as ā ḥ ṭ ʿ ʾ); the Arabic block plus Arabic punctuation for Naskh. Put them in `public/fonts/`. Use `@font-face` with `font-display: swap`, and add `<link rel="preload" as="font" type="font/woff2" crossorigin>` for the body font's 400 weight only. Remove the Google Fonts links and preconnects. Check that every character in both data files renders: write a small script that lists characters missing from the subset.
2. **Cut the waterfall.** Inline `languages.json` into the build (import it in `data.js`) and add `<link rel="preload" as="fetch" crossorigin href="data/…json">` for the last-used language. Read the language from `localStorage` in a tiny inline script so you preload the right one; Arabic is the default.
3. **Service worker (vite-plugin-pwa, `generateSW`).**
   - Precache: the app shell, CSS, JS, fonts, `languages.json`, both language files.
   - Audio: runtime `CacheFirst`, cache name `audio-v1`, max 600 entries. Don't precache all 5.3 MB.
   - Data files: `StaleWhileRevalidate`, so word fixes reach people on their next visit but one.
   - Show a small "Updated, tap to reload" toast when a new version is waiting. Never reload on its own mid-set.
4. **Manifest and icons.** Name "Staunchcards", `display: standalone`, theme colour `#ff5c35`, background `#f1f1f1`. Make 192, 512 and maskable 512 PNG icons, plus a 180 PNG `apple-touch-icon`, from the logo SVG already in `index.html`. Add `<meta name="theme-color">` for light and dark.
5. **Audio prefetch.** When a card shows, prefetch the next card's MP3 with `fetch(url)` (the service worker caches it). Skip when `navigator.connection?.saveData` is true. Reuse one `Audio` element instead of making a new one each time.

**Done when:** Lighthouse mobile (run `npx lighthouse` against the deployed URL) scores Performance ≥ 95 and the PWA checks pass; the site loads and plays already-heard audio in airplane mode; first load sends no requests to Google.

### Phase 3: rendering that can animate (about 1.5 hours)

1. Split `render()` into `renderCard()`, `renderStrip()`, `renderMenu()` and `renderProgress()`. Each runs only when its inputs change. The menu re-renders only when it opens or the language, set or missed count changes.
2. Build the card DOM once and update text and attributes in place. Build the strip once as five spans and update their text.
3. Make state changes go through one `dispatch(action)` in `state.js` that returns the new state and a list of what changed. The UI reads that list to decide what to re-render and which animation to play (`advance`, `back`, `reveal`, `mark-ok`, `mark-miss`, `set-change`).
4. **Session restore.** Save `{lang, set, dir, quiz, shuffle, order, pos, results}` to `localStorage` key `vocab-session-v1` after each action (debounced to about 300 ms, with a flush on `pagehide`). Restore it on boot if it's under 7 days old and the set still exists; otherwise start fresh.
5. **Stable word ids.** Add `id` to each word in the data files, using the same 12-character sha1 as the audio file name. Key the missed lists by `id`. On first load, migrate old `term|en` keys to ids, keeping the old key as a fallback for one release. Update `make_audio.py` to keep the `id` field.

**Done when:** behaviour is unchanged, a reload mid-set lands on the same card with the same score, and the Playwright suite passes.

### Phase 4: animation and gestures (about 3 hours)

Put durations and easings in `motion.js`: `fast 140ms`, `base 220ms`, `slow 320ms`; enter `cubic-bezier(.2,.8,.2,1)`, exit `cubic-bezier(.4,0,1,1)`. Use the Web Animations API (`el.animate`) or CSS transitions. Animate only `transform` and `opacity`. When `prefers-reduced-motion` is set, every animation becomes an instant change or a ≤ 100 ms opacity fade.

1. **Card advance and back.** The outgoing card slides about 30% and fades in the direction of travel while the next one comes in from the other side (mirror both for Arabic, since its strip reads RTL). Use a cloned snapshot of the outgoing card, or the View Transitions API (`document.startViewTransition`) where it exists with a WAAPI fallback. Taps during an animation finish the current animation first; never queue more than one.
2. **Mark feedback.** ✓: a brief green tint and a small lift on the card before it leaves. ✕: a brief red tint and a short horizontal shake (two cycles, 6 px). Add a pressed state to the round buttons (`scale(.94)` on `:active`). Call `navigator.vibrate(10)` where it exists (Android only; iOS ignores it).
3. **Reveal.** The answer block grows with the `grid-template-rows: 0fr → 1fr` technique and fades in. The eye button cross-fades into the speaker, and ✕ / ✓ scale in from 0.8. The card's height changes smoothly, without a jump.
4. **Swipe.** Use pointer events on the card, with `touch-action: pan-y` so the page can still scroll. Once the answer is showing, dragging moves and slightly rotates the card (at most 8°) with a green or red edge glow; release past 90 px or a fast fling marks ✓ (right) or ✕ (left), otherwise it springs back. Before reveal, a swipe in either direction reveals. Keep these directions in RTL too, since ✓ sits on the right of the button row in both languages. Taps must still work: a drag shorter than 8 px counts as a tap.
5. **Strip.** On advance, the strip slides one slot and the current-word dot moves with it, instead of jumping.
6. **Keyboard (desktop).** Space or Enter reveals; → / ← go next and back (swapped in RTL); 1 or X marks missed; 2 or C marks got it; S plays audio; M opens the menu; Esc closes it. Show the shortcuts in the menu, on wide screens only.
7. **Round finished.** The summary counts up from 0, and a light confetti burst shows only for a perfect round (CSS only, under 40 particles, nothing when motion is reduced).

**Done when:** every interaction is animated at a steady 60 fps on a mid-range phone (check with the Chrome performance panel and 4× CPU throttling), reduced motion gives instant changes, swipe and taps both work in both languages, and a quick tap during an animation never skips a card.

### Phase 5: checks and CI (about 1.5 hours)

1. **`tools/validate.py`**, run in CI and before every data commit. It checks that:
   - the JSON parses and holds one word per line
   - required fields are present and every word has exactly two `ex`
   - Arabic has `rom` on the word and on each sentence
   - `audio` exists and matches `sha1(term)[:12]`, and `id` matches too
   - there are no duplicate terms within a language
   - each sentence contains the word, with Italian articles and Arabic diacritics stripped (print the misses as warnings, not errors, since inflected forms are fine)
2. **Playwright smoke tests** (`tests/smoke.spec.js`) at 390×844 in light and dark. Turn the checks done by hand so far into tests:
   - ‹ is disabled on the first card, and › is disabled until the card is marked
   - the eye shows before reveal; the speaker, ✕ and ✓ show after
   - ✓ and ✕ advance the card and update the score, and tapping them doesn't reveal the next card
   - Arabic example sentences are right-aligned and Italian ones left-aligned
   - switching language keeps each language's missed list separate
   - a reload restores the session
   - the page throws no errors
   - a screenshot comparison against `tests/reference/` passes with a small threshold
3. **CI:** the deploy workflow runs `validate.py` and `npx playwright test` before building. If either fails, nothing deploys.

### Phase 6: polish backlog (do only if Pierre asks)

- A theme toggle in the menu (the `data-theme` CSS hooks already exist)
- Spaced repetition (Leitner boxes per word id), replacing the plain missed list
- A "hide romanisation" toggle for Arabic
- Sentence audio. This needs Pierre to run `make_audio.py` with a sentences option you add.
- Per-word stats in the menu
- A Lighthouse CI budget in the workflow

## 4. Things not to do

- Don't add React, Vue, Svelte, Tailwind or a component library.
- Don't change colours, type sizes, spacing or the layout of the card and its buttons, except where a phase explicitly says so.
- Don't precache all the audio.
- Don't auto-reload the page for a service worker update.
- Don't regenerate, rename or delete MP3s.
- Don't edit word or sentence content beyond adding `id`. Content changes go through Pierre.

## 5. Order of pushes

Push at the end of each phase, after its checks pass, with a one-line commit message. Phase 1 needs Pierre's Pages setting before its push goes live. After each push, wait for the Actions run to go green, then check the live URL at 390 px before reporting.

## 6. Data checks quick reference

```
python3 tools/validate.py            # all languages
python3 tools/validate.py --lang ar  # one language
```
Exit code 0 means clean; warnings are printed but don't fail.

## 7. Risks

| Risk | Guard |
|---|---|
| The service worker serves a stale `index.html` after a deploy | Hashed assets + `skipWaiting` only after the user taps the update toast |
| A font subset misses a romanisation character | The missing-character script in Phase 2, step 1 |
| The missed-list migration loses data | Keep reading old keys for one release; add a Playwright test with seeded old-format storage |
| Swipe conflicts with page scroll on small phones | `touch-action: pan-y`, horizontal intent only after 8 px with \|dx\| > \|dy\| |
| The Pages source isn't switched to Actions | Phase 1, step 7: ask Pierre before pushing |

## 8. When a backend becomes worth it

Not now. Add one only if Pierre wants either of these:
- **Progress synced across devices.** The smallest option is a free Supabase or Cloudflare D1 table keyed by user, holding the missed and spaced-repetition state per word id, with a magic-link sign-in. The app stays static, and sync runs in the background; offline still works.
- **Two-phone quizzing** (one person holds the answer, the other the prompt). A small WebSocket room on Cloudflare Durable Objects, or PartyKit, joined with a 4-letter code.

Either one is its own plan. Write it before building.
