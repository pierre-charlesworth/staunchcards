/* Pure rules for the floor: what the caption says, which clip shows and how an item moves in play. */
import { WAKE_DAYS, MIDDLE_AT, FINAL_AT, LATER_MIDDLE_AT, LATER_FINAL_AT, fullName } from './pet-core.js';
import { TEMPERS } from './pet-life.js';

/* The line under the floor. state: from petState(). line: the creature's entry in LINES, null for an egg.
   told: what a tap brought up. from: the form it is evolving from, else null. story: what it says of time away. */
export function captionFor(state, { line = null, language, told = '', hatching = false, from = null, story = '', showWords = false, curled = false }){
  if (told) return told;
  if (hatching) return 'Hatching…';
  if (from !== null) return fullName(line.names[from], state.nick) + ' is evolving…';
  if (story && !showWords) return story;
  if (!line) return 'Egg · ' + Math.min(state.answered, state.hatchAt) + ' of ' + state.hatchAt + (state.later ? ' answers to hatch' : ' words answered to hatch');
  const toGo = (have, need, what) => Math.min(have, need) + '/' + need + ' ' + what + ' to evolve';
  if (showWords){
    const next = state.form === 2 ? 'fully grown'
      : state.later ? toGo(state.ate, state.form ? LATER_FINAL_AT : LATER_MIDDLE_AT, 'food')
      : state.form ? toGo(state.known, FINAL_AT, 'Known') : toGo(state.familiar, MIDDLE_AT, 'Familiar');
    return line.words + ' · ' + next + ' · ' + TEMPERS[state.temper].name;
  }
  const name = fullName(line.names[state.form], state.nick);
  if (curled) return name + ' is curled up for the night';
  const left = WAKE_DAYS - state.woken;
  const so = ' · ' + Math.min(state.done, state.goal) + '/' + state.goal + ' ' + language + ' cards today';
  return { full: name, hungry: name + ' is hungry' + so, sad: name + ' is sad' + so, bag: name + ' is packing a bag' + so,
    asleep: name + ' is asleep · ' + left + ' ' + (left === 1 ? 'more ' : '') + language + ' goal ' + (left === 1 ? 'day' : 'days') + ' to wake it' }[state.mood];
}

/* The sheet's clip for the moment: turned away comes first, then curled up, then a study reaction, then morning
   grogginess. '' leaves it to what the creature is doing. busy: walking, eating, playing or part way through a move. */
export function clipNow({ act, curled, groggy, busy }){
  if (act === 'back') return 'back';
  if (curled) return 'curl';
  if (act === 'tilt' || act === 'scratch') return act;
  return !act && groggy && !busy ? 'groggy' : '';
}

/* What an item does while the creature plays with it, p being 0 to 1 through the visit: how far it moves and whether it flips. */
export function playing(id, p){
  const swing = n => Math.sin(p * n * Math.PI);       // n whole swings, so it is back in its place at the end
  if (id === 'marbles') return { dx: Math.round(swing(12) * 2) };
  if (id === 'ball') return { dx: Math.round(swing(4) * 4), dy: -Math.round(Math.abs(swing(6)) * 9) };
  if (id === 'skateboard') return { dx: Math.round(swing(4) * 9) };
  if (id === 'clock') return { dx: Math.floor(p * 16 * 2.8) % 2 ? 1 : -1 };
  if (id === 'globe') return { flip: Math.floor(p * 8 * 2.8) % 2 === 1 };
  return {};
}
