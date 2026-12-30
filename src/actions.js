import { S, L, WORDS, SETS, srs, keyOf, idxsFor, newDeck, checkDue, isCheck, kindOf, opensRevealed, hooks } from './state.js';
import { saveShuffle, loadShuffle, loadDir, saveDir, hasFlipped, saveFlipped, loadAccepted, saveAccepted, LANG_KEY } from './store.js';
import * as store from './storage.js';
import { scheduleSave, toState, savedToday, savedLastSet } from './session.js';
import { grade, skip, canRegrade } from './srs.js';
import { feedPet, countPetCard, retirePet, namePet, cheerPet, treasurePet } from './pet.js';
import { countCard, fixCard, chooseGoal } from './goal.js';
import { dayKey } from './srs-core.js';
import { isCorrect, vocabulary, canAccept } from './match.js';

/* Every change to the app's state goes through dispatch(). It changes S, then tells the UI which parts to redraw
   ("changed": card, strip, progress, menu) and which animation fits ("anim"). The UI does nothing else on its own. */
const ALL = ['card', 'strip', 'progress', 'menu'];
const vocabs = new WeakMap();   // per word list
const vocab = () => vocabs.get(WORDS) || vocabs.set(WORDS, vocabulary(WORDS)).get(WORDS);

/* Grades the card at deck index i and hands out what that earns. */
function score(i, ok){
  const k = keyOf(WORDS[i]), prev = S.results[i];
  S.results[i] = ok ? 'ok' : 'miss';
  store.keepData();
  const from = srs[k], had = S.gains[i]?.treasure;    // grading puts a new record in place, so from stays as it was
  const gain = grade(k, ok, prev !== undefined);
  const treasure = prev === undefined ? treasurePet(k, from, ok) : null;    // marking a card again rolls nothing
  if (gain) S.gains[i] = had || treasure ? { ...gain, treasure: had || treasure } : gain;
  const food = gain?.up ? feedPet(k) : false;
  const jump = cheerPet(k, srs[k], ok);       // before today's goal is counted: a card that wakes it doesn't also cheer
  let goalMet = false;
  // counts once per card, and only when its answer was showing (a check always is)
  if (prev === undefined && (S.revealed || S.checks[i])){ goalMet = countCard(ok); countPetCard(ok); }
  if (goalMet) S.goalMet = true;
  return { food, jump, goalMet, miss: !ok, right: ok, up: !!gain?.up, treasure };
}
function moveOn(){
  const p = S.pos + 1;
  if (p >= S.order.length){ S.pos = S.order.length; S.done = true; S.revealed = false; }
  else { S.pos = p; S.revealed = opensRevealed(S.order[p]); }
}

export function dispatch(action){
  let changed = ALL, anim = null, goalMet = false, food = false, jump = false, miss = false, firstFlip = false;
  let right = false, up = false, treasure = null;
  switch (action.type){
    case 'open-day':   // first visit of a study day: Due, or the last set used when nothing is due
      S.lang = L.id; S.day = dayKey(); S.shuffle = loadShuffle(); S.dir = loadDir() || S.dir;
      if (action.lastSet !== undefined) S.lastSet = SETS.includes(action.lastSet) ? action.lastSet : '';
      S.set = idxsFor('__due').length ? '__due' : S.lastSet || SETS[0];
      newDeck(idxsFor(S.set)); anim = 'set-change'; break;
    case 'restore': {  // a saved session, already checked by session.toState
      const t = action.state;
      S.lang = L.id; S.day = dayKey(); S.lastSet = t.lastSet; S.set = t.set; S.dir = loadDir() || t.dir; S.shuffle = loadShuffle();
      S.gains = t.gains; S.goalMet = t.goalMet; S.order = t.order; S.pos = t.pos; S.results = t.results; S.checks = t.checks; S.kinds = t.kinds; S.revealed = t.revealed; S.done = t.pos >= t.order.length;
      break;
    }
    case 'lang': {     // language loaded by switchLang. round: where this language was left, if anywhere
      S.lang = L.id; S.day = dayKey();
      store.set(LANG_KEY, L.id);
      const t = savedToday(action.round) ? toState(action.round) : null;
      if (t){
        S.lastSet = t.lastSet; S.set = t.set; S.gains = t.gains; S.goalMet = t.goalMet; S.order = t.order; S.pos = t.pos;
        S.results = t.results; S.checks = t.checks; S.kinds = t.kinds; S.revealed = t.revealed; S.done = t.pos >= t.order.length;
      } else {
        const last = savedLastSet(action.round);
        S.lastSet = SETS.includes(last) ? last : '';
        S.set = idxsFor('__due').length ? '__due' : S.lastSet || SETS[0];
        newDeck(idxsFor(S.set));
      }
      anim = 'set-change'; break;
    }
    case 'pick':
      if (action.day){ S.lang = L.id; S.day = action.day; S.lastSet = action.lastSet; S.shuffle = loadShuffle(); S.dir = loadDir() || S.dir; }   // at boot
      S.set = action.set; newDeck(idxsFor(S.set)); anim = 'set-change'; break;
    case 'shuffle':
      S.shuffle = !S.shuffle; saveShuffle(S.shuffle); newDeck(idxsFor(S.set)); anim = 'set-change'; break;
    case 'review':
      newDeck(Object.keys(S.results).filter(i => S.results[i] === 'miss').map(Number)); anim = 'set-change'; break;
    case 'reveal':
      if (S.done || !S.order.length || S.revealed || isCheck(S.order[S.pos])) return null;
      if (!hasFlipped()){ saveFlipped(); firstFlip = true; }
      S.revealed = true; changed = ['card']; anim = 'reveal'; break;
    case 'unheard':    // "Show the word" on a listening card: it becomes a plain one
      if (S.done || kindOf(S.order[S.pos]) !== 'listen' || S.revealed) return null;
      delete S.kinds[S.order[S.pos]]; changed = ['card', 'strip']; break;
    case 'mix':        // the Mixed cards switch has just changed
      changed = ['card', 'strip', 'menu']; break;
    case 'go': {
      const p = action.pos, from = S.pos;
      if (p >= S.order.length){ S.pos = S.order.length; S.done = true; S.revealed = false; }
      else { S.pos = Math.max(0, p); S.done = false; S.revealed = opensRevealed(S.order[S.pos]); }
      changed = ['card', 'strip', 'progress']; anim = S.pos >= from ? 'advance' : 'back'; break;
    }
    case 'mark': {
      if (S.done || !S.order.length || isCheck(S.order[S.pos])) return null;
      ({ food, jump, goalMet, miss, right, up, treasure } = score(S.order[S.pos], action.ok));
      moveOn();
      changed = ['card', 'strip', 'progress', 'menu'];   // menu: the Due count changes with every grade
      anim = action.ok ? 'mark-ok' : 'mark-miss'; break;
    }
    case 'check': {    // an answer to a typed check: { typed } or { pick: word id }. The card stays, showing the result.
      const i = S.order[S.pos], typed = action.typed?.trim().slice(0, 100);
      if (S.done || !S.order.length || S.checks[i] || !checkDue(i) || typed === '') return null;
      const ok = typed === undefined ? action.pick === WORDS[i].id : isCorrect(typed, WORDS[i], vocab());
      S.checks[i] = { r: ok ? 'ok' : 'miss', typed, gap: kindOf(i) === 'gap' || undefined };
      ({ food, jump, goalMet, miss, right, up, treasure } = score(i, ok));
      break;
    }
    case 'skip': {
      const i = S.order[S.pos];
      if (S.done || !S.order.length || S.checks[i] || !checkDue(i)) return null;
      S.checks[i] = { r: 'skip' }; S.results[i] = 'skip';
      skip(keyOf(WORDS[i]));
      moveOn(); anim = 'advance'; break;
    }
    case 'accept': {   // "Accept my answer" on a missed typed check
      const i = S.order[S.pos], c = S.checks[i], list = loadAccepted(), today = dayKey();
      if (S.done || c?.r !== 'miss' || !c.typed || !canAccept(list, today) || !canRegrade(keyOf(WORDS[i]))) return null;
      const k = keyOf(WORDS[i]);
      S.checks[i] = { ...c, r: 'ok', accepted: true }; S.results[i] = 'ok';
      const gain = grade(k, true, true);
      S.gains[i] = S.gains[i]?.treasure ? { ...gain, treasure: S.gains[i].treasure } : gain;
      right = true; up = gain.up;
      food = gain.up ? feedPet(k) : false;
      jump = cheerPet(k, srs[k], true);
      fixCard();
      saveAccepted([...list, { day: today, lang: L.id, id: k, typed: c.typed }]);
      break;
    }
    case 'goal':
      goalMet = chooseGoal(action.n); changed = ['menu', 'progress']; break;
    case 'retire':     // a creature goes to the sanctuary, and a new egg takes its floor
      if (!retirePet(action.lang)) return null;
      changed = ['menu']; break;
    case 'name':       // a nickname saved or (name null) skipped
      if (!namePet(action.lang, action.name)) return null;
      changed = ['menu']; break;
    case 'refresh':    // back in view: the day may have changed
      changed = ['menu', 'progress']; break;
    case 'synced':     // another tab saved progress, and it has been read in
      break;
    case 'dir':
      S.dir = S.dir === 'fwd' ? 'rev' : 'fwd'; saveDir(S.dir); S.revealed = false; changed = ['card', 'strip', 'menu']; break;
    default: return null;
  }
  if (SETS.includes(S.set)) S.lastSet = S.set;
  const result = { type: action.type, lang: action.lang, anim, changed, goalMet, food, jump, miss, right, up, treasure, firstFlip };
  hooks.update(result);
  scheduleSave();
  return result;
}

export const pick = set => dispatch({ type: 'pick', set });
export const go = pos => dispatch({ type: 'go', pos });
export const mark = ok => dispatch({ type: 'mark', ok });
