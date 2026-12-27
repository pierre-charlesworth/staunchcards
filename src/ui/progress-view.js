/* The Progress section of the menu: headline numbers, one dot per word, 12 weeks of activity, export and import.
   Built only while the section is open. */
import { $ } from '../dom.js';
import { L, WORDS, SETS, srs } from '../state.js';
import { dayKey, stageOf, counts, heatWeeks, heatLevel, makeBackup, parseBackup, BACKUP_KEY, AWARDS, awardKey } from '../srs-core.js';
import { loadAwards } from '../awards.js';
import { announceAwards } from './award-toast.js';
import { dayRecord } from '../goal.js';

export const STAGES = [['new', 'New'], ['learning', 'Learning'], ['familiar', 'Familiar'], ['known', 'Known']];
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const nice = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }); };

/* The thin stacked bar under a set chip. */
export function stageBar(ids){
  const c = counts(srs, ids, dayKey()), bar = el('span', 'bar');
  for (const [id] of [...STAGES].reverse()){
    const part = el('i', 's-' + id); part.style.flexGrow = c[id];
    bar.append(part);
  }
  bar.setAttribute('aria-hidden', 'true');
  return { bar, label: STAGES.map(([id, name]) => c[id] + ' ' + name.toLowerCase()).join(', ') };
}

function describe(w){
  const e = srs[w.id], stage = STAGES.find(s => s[0] === stageOf(e))[1], today = dayKey();
  const due = !e || !e.b ? 'not seen yet' : e.due <= today ? 'due now' : 'due ' + nice(e.due);
  return ' — ' + w.en + ' · ' + stage + ', ' + due;
}

export const progressOpen = () => !$('progressBody').hidden;
export function setProgress(open){
  $('progressBody').hidden = !open;
  $('progressBtn').setAttribute('aria-expanded', String(open));
  $('importConfirm').hidden = true;
  if (open) renderProgressView();
}

const STEP = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -18, ArrowDown: 18 };     // 18 dots to a row
function walk(e){
  const dots = [...e.currentTarget.children], at = dots.indexOf(e.target), to = dots[at + STEP[e.key]];
  if (!(e.key in STEP)) return;
  e.preventDefault(); e.stopPropagation();          // the arrows are the card's everywhere else
  if (!to) return;
  e.target.tabIndex = -1; to.tabIndex = 0; to.focus();
}

export function renderProgressView(){
  const today = dayKey(), c = counts(srs, WORDS.map(w => w.id), today);
  $('headline').textContent = 'Known ' + c.known + ' · Familiar ' + c.familiar + ' · Due today ' + c.due;

  const map = $('wordMap');
  map.textContent = '';
  $('wordInfo').textContent = 'Tap a dot to see the word.';
  for (const set of SETS){
    const grid = el('div', 'dots'); grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', set);
    for (const w of WORDS){
      if (w.set !== set) continue;
      const b = el('button', 's-' + stageOf(srs[w.id])); b.type = 'button';
      b.setAttribute('aria-label', w.en + ', ' + stageOf(srs[w.id]));
      b.addEventListener('click', () => {
        map.querySelector('[aria-current]')?.removeAttribute('aria-current');
        b.setAttribute('aria-current', 'true');
        const term = el('b', L.rtl ? 'script-ar' : '', w.term); term.lang = L.id; term.dir = L.rtl ? 'rtl' : 'ltr';
        $('wordInfo').replaceChildren(term, document.createTextNode(describe(w)));
      });
      b.tabIndex = grid.children.length ? -1 : 0;
      grid.append(b);
    }
    grid.addEventListener('keydown', walk);
    map.append(grid);
  }

  announceAwards();                                  // anything earned since the last finished round
  const have = loadAwards();
  $('awardList').replaceChildren(...AWARDS.map(a => {
    const date = have[awardKey(a, L.id)], li = el('li', date ? 'done' : 'todo');
    li.append(el('span', '', (date ? '🏅 ' : '') + a.name + ' · ' + a.when), el('span', '', date ? nice(date) : 'not yet'));
    return li;
  }));

  const heat = $('heat');
  heat.textContent = '';
  let active = 0, met = 0;
  for (const { key, future } of heatWeeks(today)){
    const d = dayRecord(key), cell = el('i', 'h' + heatLevel(d?.g));
    if (future) cell.className = 'future';
    else if (d?.g){ active++; if (d.goal){ cell.classList.add('met'); met++; } cell.title = nice(key) + ': ' + d.g + ' cards'; }
    heat.append(cell);
  }
  heat.setAttribute('aria-label', 'Last 12 weeks: cards graded on ' + active + ' days, goal met on ' + met);
}

/* Export writes a small JSON file; import checks it, asks, then replaces the saved progress and reloads. */
function savedEntries(){
  const out = [];
  for (let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); out.push([k, localStorage.getItem(k)]); }
  return out;
}
export function initProgressView(){
  let incoming = null;
  const say = text => { $('backupNote').textContent = text; };
  $('progressBtn').addEventListener('click', () => { say(''); setProgress(!progressOpen()); });
  $('exportBtn').addEventListener('click', () => {
    const file = new Blob([JSON.stringify(makeBackup(savedEntries(), dayKey()))], { type: 'application/json' });
    const a = el('a'); a.href = URL.createObjectURL(file); a.download = 'staunchcards-progress-' + dayKey() + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    say('Progress saved to your downloads.');
  });
  $('importBtn').addEventListener('click', () => $('importFile').click());
  $('importFile').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    incoming = f.size < 2e6 ? parseBackup(await f.text()) : null;
    $('importConfirm').hidden = !incoming;
    say(incoming ? '' : 'That file is not a Staunchcards progress file. Nothing changed.');
  });
  $('importNo').addEventListener('click', () => { incoming = null; $('importConfirm').hidden = true; });
  $('importYes').addEventListener('click', () => {
    if (!incoming) return;
    try {
      for (const [k] of savedEntries()) if (BACKUP_KEY.test(k)) localStorage.removeItem(k);
      for (const [k, v] of Object.entries(incoming)) localStorage.setItem(k, v);
      localStorage.removeItem('vocab-session-v1');
      location.reload();
    } catch(err){ say('Could not save the imported progress.'); }
  });
}
