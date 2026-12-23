# Plan: 500 words per language

## Where it stands
| | Now | Target | To add | New sentences |
|---|---|---|---|---|
| Arabic | 206 | 500 | 294 | 588 |
| Italian | 221 | 500 | 279 | 558 |

573 new words and 1,146 sentences in total. Existing words, ids, sentences and audio stay exactly as they are, so saved progress is unaffected.

## New sets
The five current sets stay as they are. Six are added after them, so the Due list introduces the current words first.

| Set | Arabic | Italian |
|---|---|---|
| More verbs | 65 | 60 |
| Home and food | 60 | 55 |
| Town and travel | 50 | 50 |
| Work and study | 45 | 45 |
| Body, health and nature | 40 | 39 |
| Describing and linking words | 34 | 30 |
| Total | 294 | 279 |

## Choosing words
- Start from everyday themes, then check each candidate against word frequencies (the `wordfreq` Python package) and drop rare ones.
- Arabic stays Modern Standard Arabic, verbs in the past-tense he-form. Italian nouns keep their article.
- No duplicates of a word already in the list, including another spelling of it.

## Sentences
- Two per word, short, using words from the lists where possible.
- Arabic sentences and words carry romanisation in the current style.
- Checks: `tools/validate.py`, a duplicate check, then a second full read-through for grammar, translation and romanisation. Machine-written sentences can still contain errors, so a fluent speaker should spot-check some.

## Audio
- Only new words are recorded, with the current voices (`tools/make_audio.py` skips existing files).
- The workspace cannot reach the voice service. Preferred: a manual-style GitHub workflow that runs the script on the expansion branch and commits the MP3s. It needs write access to the repository contents for that one workflow, and it is untested whether the voice service accepts GitHub's servers. Fallback: run the script on a laptop and push.
- Size: about 5.3 MB now, about 12 MB at 1,000 words. Audio is not precached.

## Code changes
- Raise the audio cache limit in `vite.config.js` from 600 to 1,200 files.
- Check the menu with 11 sets on a 390 x 844 screen.
- Update tests that assume the current word counts.

## Order
| Step | What | Check |
|---|---|---|
| E1 | Audio workflow, tried on a few words | MP3s committed |
| E2 | Italian words and sentences | validator, duplicates, read-through |
| E3 | Arabic words and sentences | same |
| E4 | Audio for all new words | validator reports 0 errors |
| E5 | Cache limit, menu check, tests, merge, deploy | tests pass, live site shows 500 |

Nothing merges to `main` until every new word has audio.
