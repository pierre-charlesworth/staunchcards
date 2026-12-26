import { S, L, WORDS, SETS, srs, missed, setMissed, keyOf, idxsFor, newDeck, hooks } from './state.js';
import { saveMissed, saveShuffle, loadShuffle, hasFlipped, saveFlipped, LANG_KEY } from './store.js';
import { scheduleSave } from './session.js';
import { grade } from './srs.js';
import { feedPet, countPetCard, retirePet, namePet, cheerPet } from './pet.js';
import { countCard, chooseGoal } from './goal.js';
import { dayKey } from './srs-core.js';

/* Every change to the app's state goes through dispatch(). It changes S, then tells the UI which parts to redraw
   ("changed": card, strip, progress, menu) and which animation fits ("anim"). The UI does nothing else on its own. */
const ALL = ['card', 'strip', 'progress', 'menu'];

export function dispatch(action){
  let changed = ALL, anim = null, goalMet = false, food = false, jump = false, firstFlip = false;
  switch (action.type){
    case 'open-day':   // first visit of a study day: Due, or the last set used when nothing is due
      S.lang = L.id; S.day = dayKey(); S.shuffle = loadShuffle();
      if (action.lastSet !== undefined) S.lastSet = SETS.includes(action.lastSet) ? action.lastSet : '';
      S.set = idxsFor('__due').length ? '__due' : S.lastSet || SETS[0];
      newDeck(idxsFor(S.set)); anim = 'set-change'; break;
    case 'restore': {  // a saved session, already checked by session.toState
      const t = action.state;
      S.lang = L.id; S.day = dayKey(); S.lastSet = t.lastSet; S.set = t.set; S.dir = t.dir; S.quiz = t.quiz; S.shuffle = loadShuffle();
      S.gains = t.gains; S.goalMet = t.goalMet; S.order = t.order; S.pos = t.pos; S.results = t.results; S.revealed = t.revealed; S.done = t.pos >= t.order.length;
      break;
    }
    case 'lang':       // language loaded by switchLang
      S.lang = L.id;
      try { localStorage.setItem(LANG_KEY, L.id); } catch(e){}
      S.day ||= dayKey(); S.set = SETS[0]; newDeck(idxsFor(S.set)); anim = 'set-change'; break;
    case 'pick':
      if (action.day){ S.lang = L.id; S.day = action.day; S.lastSet = action.lastSet; S.shuffle = loadShuffle(); }   // at boot
      S.set = action.set; newDeck(idxsFor(S.set)); anim = 'set-change'; break;
    case 'shuffle':
      S.shuffle = !S.shuffle; saveShuffle(S.shuffle); newDeck(idxsFor(S.set)); anim = 'set-change'; break;
    case 'review':
      newDeck(Object.keys(S.results).filter(i => S.results[i] === 'miss').map(Number)); anim = 'set-change'; break;
    case 'reset-missed':
      setMissed(new Set()); saveMissed();
      S.set = S.set === '__missed' ? SETS[0] : S.set; newDeck(idxsFor(S.set)); anim = 'set-change'; break;
    case 'reveal':
      if (S.done || !S.order.length || S.revealed) return null;
      if (!hasFlipped()){ saveFlipped(); firstFlip = true; }
      S.revealed = true; changed = ['card']; anim = 'reveal'; break;
    case 'go': {
      const p = action.pos, from = S.pos;
      if (p >= S.order.length){ S.pos = S.order.length; S.done = true; S.revealed = false; }
      else { S.pos = Math.max(0, p); S.done = false; S.revealed = S.results[S.order[S.pos]] !== undefined; }
      changed = ['card', 'strip', 'progress']; anim = S.pos >= from ? 'advance' : 'back'; break;
    }
    case 'mark': {
      if (S.done || !S.order.length) return null;
      const i = S.order[S.pos], k = keyOf(WORDS[i]), prev = S.results[i], before = missed.size, ok = action.ok;
      S.results[i] = ok ? 'ok' : 'miss';
      if (ok){ if (S.set === '__missed' || prev === 'miss') missed.delete(k); } else missed.add(k);
      saveMissed();
      const gain = grade(k, ok, prev !== undefined);
      if (gain) S.gains[i] = gain;
      if (gain?.up) food = feedPet(k);
      jump = cheerPet(k, srs[k], ok);       // before today's goal is counted: a card that wakes it doesn't also cheer
      // counts once per card, and only when its answer was showing
      if (prev === undefined && (S.revealed || S.quiz)){ goalMet = countCard(ok); countPetCard(ok); }
      if (goalMet) S.goalMet = true;
      const p = S.pos + 1;
      if (p >= S.order.length){ S.pos = S.order.length; S.done = true; S.revealed = false; }
      else { S.pos = p; S.revealed = S.results[S.order[p]] !== undefined; }
      changed = ['card', 'strip', 'progress', 'menu'];   // menu: the Due count changes with every grade
      anim = ok ? 'mark-ok' : 'mark-miss'; break;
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
    case 'dir':
      S.dir = S.dir === 'fwd' ? 'rev' : 'fwd'; S.revealed = false; changed = ['card', 'strip', 'menu']; break;
    case 'quiz':
      S.quiz = !S.quiz; changed = ['card', 'menu']; break;
    default: return null;
  }
  if (SETS.includes(S.set)) S.lastSet = S.set;
  const result = { type: action.type, lang: action.lang, anim, changed, goalMet, food, jump, firstFlip };
  hooks.update(result);
  scheduleSave();
  return result;
}

export const pick = set => dispatch({ type: 'pick', set });
export const go = pos => dispatch({ type: 'go', pos });
export const mark = ok => dispatch({ type: 'mark', ok });
