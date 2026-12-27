/* The floor at the bottom of the study screen, where the egg or creature lives. Drawn on a small canvas scaled up 2x.
   With reduced motion nothing moves: the picture is redrawn only when something changes. */
import { $ } from '../dom.js';
import { L, S, WORDS, srs } from '../state.js';
import { LINES, WAKE_DAYS, MIDDLE_AT, FINAL_AT, LATER_MIDDLE_AT, LATER_FINAL_AT, ITEMS, eggRow, chatter, itemSpot, itemAt,
  IDLES, COMMON, STILL_FOR, GREETINGS, leeches, leechToName, bugSpot, floorTap, fullName, pickIdle, idlePose, stillPose, isDark } from '../pet-core.js';
import { drawCreature, drawEgg, sizeOf, lowest, onArt, art } from './pet-draw.js';
import { frameFor, stepGait } from '../pet-sheets.js';
import { petState, leavePet } from '../pet.js';
import { TEMPERS, timeOfDay, STIR_FOR, quickTap, BACK_FOR, stroke, TILT_AFTER, mayReact, FINDS } from '../pet-life.js';
import { chirp } from '../chirp.js';
import { reduced, onReduced, ticker } from '../motion.js';
import { dispatch } from '../actions.js';
import { fitCard } from './card.js';

const SCALE = 2, H = 52, MAX_FOOD = 8, BACK = 37, PLAY = 2.8, HOP = .5;   // BACK: the line the home items stand on. PLAY, HOP: seconds
// how far to the side of an item the creature stands; 0 means on or under it (18 for the rest, so the item stays in view)
const BESIDE = { skateboard: 0, suitcase: 0, bunting: 0 };
const RIDES = { skateboard: 7, suitcase: 10 };      // the ones it gets up on, and how high that is
const ICON = {
  bug: [['.k...k.', '..kkk..', 'kkgwgkk', '.kgggk.', 'kkgggkk', '..kkk..', '.k...k.'], { k: '#282030', g: '#8cd030', w: '#fff' }],
  z: [['kkkk', '..k.', '.k..', 'kkkk'], { k: '#5060a8' }],
  blob: [['.r.g.', 'rrbgg', '.bbb.', 'y.b.v'], { r: '#e8505c', g: '#60c070', b: '#68a8f0', y: '#ffd942', v: '#a878d8' }],
  steam: [['.s', 's.', '.s', 's.'], { s: '#a0a8b8' }],
  heart: [['.r.r.', 'rwrrr', 'rrrrr', '.rrr.', '..r..'], { r: '#e8505c', w: '#fff' }],
  spark: [['..y..', '..y..', 'yywyy', '..y..', '..y..'], { y: '#f8b838', w: '#fff' }],
  moon: [['.yy', 'yy.', 'yy.', '.yy'], { y: '#f8c030' }],
  note: [['..kk', '..k.', '..k.', 'kkk.', 'kk..'], { k: '#5060a8' }],
  sun: [['y.y.y', '.ooo.', 'yooyy', '.ooo.', 'y.y.y'], { y: '#f8b838', o: '#f89828' }],
  flower: [['.p.', 'pyp', '.p.'], { p: '#f080a0', y: '#f8c030' }],
  leaf: [['..gg', '.ggg', 'ggg.', 'g...'], { g: '#48a858' }],
  puff: [['.ss..', 'swwss', 'swwws', '.sss.'], { s: '#a0a8b8', w: '#fff' }],
  drop: [['.b.', '.b.', 'bwb', 'bbb', '.b.'], { b: '#58a8e8', w: '#fff' }],
  ask: [['.kk.', 'k..k', '..k.', '.k..', '....', '.k..'], { k: '#5060a8' }],
  pebble: [['.sss.', 'swsss', 'sssdd', '.ddd.'], { s: '#a0a8b8', w: '#fff', d: '#687088' }],
  feather: [['....bk', '..bbk.', '.bbkb.', '.bkb..', 'kbb...', 'k.....'], { b: '#68a8f0', k: '#404c86' }],
  shell: [['..p..', '.pwp.', 'pwpwp', 'pwpwp', '.ooo.'], { p: '#f080a0', w: '#fff0d0', o: '#c87830' }],
  button: [['.rrr.', 'rkrkr', 'rrrrr', 'rkrkr', '.rrr.'], { r: '#d85058', k: '#282030' }],
  acorn: [['..k..', '.ddd.', 'ddddd', '.ooo.', '.ooo.', '..o..'], { k: '#282030', d: '#783818', o: '#e8a060' }],
  bag: [['.........kk', '........kk.', '.......kk..', '..kk..kk...', '...kkkk....', '.krrrrrrk..', 'krrwrrrrrk.', 'krrrrrwrrk.', 'krrwrrrrrk.', '.krrrrrrk..', '..kkkkkk...'], { k: '#282030', r: '#d85058', w: '#fff' }],
  ar: [['...k...', '..kbk..', '.kbwbk.', '.kbwbk.', '.kbbbk.', '.kbbdk.', '..kkk..'], { k: '#282030', b: '#a85828', w: '#e8a060', d: '#783818' }],
  it: [['kkkkkkkkk', 'koooooook', '.kyrryyk.', '.kyrryyk.', '..kyyrk..', '...kyk...', '....k....'], { k: '#282030', o: '#c87830', y: '#ffd942', r: '#d84050' }],
};

const form = $('nameForm'), nameInput = $('nameInput');
const answer = name => { dispatch({ type: 'name', lang, name }); };
form.addEventListener('submit', e => { e.preventDefault(); nameInput.blur(); answer(nameInput.value); });
$('nameSkip').addEventListener('click', () => answer(null));
const box = $('floor'), canvas = $('petCanvas'), caption = $('petName'), ctx = canvas.getContext('2d');
const sheet = new Image();
sheet.onload = () => draw();
sheet.src = import.meta.env.BASE_URL + 'pet/eggs.png';
onArt(() => { draw(); place(); });
const things = new Image();
things.onload = () => draw();
things.src = import.meta.env.BASE_URL + 'pet/items.png';

let state = null, lang = '', W = 180, food = [], bits = [], showWords = false, hatching = 0, evolving = 0, from = 0, aura = 0;
let glint = 0;                          // the timer of the still sparks a rare hatch shows with reduced motion
let bugs = [], hop = null;              // the words the bug stands for; the bug while it hops off
let hello = false, cheering = 0;          // a greeting waiting to be said; the mark shown in place of a jump
let visit = null, queue = [], drops = {}, named = null, namedTimer = 0;   // visit: { id, left, started }
// idle: { move, t, dur, dir } while a nap, a yawn or some other move is under way. FIRST_IDLE and IDLE_EVERY: seconds stood still.
const FIRST_IDLE = [3, 6], IDLE_EVERY = [6, 14];
let idle = null, idleWait = 0;
const EVOLVE = 2.4;
const bubble = $('petSays');
// muttering: the first one soon after arriving, then every so often; each stays a few seconds
const FIRST = [8, 14], EVERY = [30, 60], STAYS = 5;
const between = ([a, b]) => a + Math.random() * (b - a);
let said = null, now = 0, nextTalk = Infinity;
const onScreen = () => S.done ? null : WORDS[S.order[S.pos]] || null;
/* The hour's effect (pet-life.js). At night it lies curled, unless a touch, food or a hatch has it up for a bit.
   A creature in its 14-day sleep is past all that. */
const upAndAbout = () => state.species !== null && state.mood !== 'asleep' && hatching <= 0 && evolving <= 0;
const phase = () => timeOfDay(state.temper, new Date().getHours());
const curled = () => upAndAbout() && phase() === 'night' && stir <= 0 && !food.length && pet.eat <= 0;
const groggy = () => upAndAbout() && phase() === 'groggy';
let stir = 0, hourShown = '';
const canTalk = () => state && !box.hidden && upAndAbout() && !curled();
/* What it is doing for a moment: { kind: tap, hearts, back, tilt or scratch, t }, and how long each takes, in seconds. */
const ACTS = { tap: .9, hearts: 1.4, back: BACK_FOR, tilt: 2.4, scratch: 2.4 };
let act = null, taps = [], stroking = null, strokes = { run: 0, last: -9 }, stroked = false;
let cardKey = '', cardAge = 0, tilted = false, reacted = -Infinity, clock = 0;
/* A line about its return, in the caption for a while, with what it was up to. */
const STORY_FOR = 8;
let story = null;                       // { text, left, prop, doing }
const findAt = () => Math.round(W * .74);
// how big the creature on the floor is, and where that lets it stand: the grown ones are too tall for the back
const size = () => state.species === null ? { tall: 26, half: 12 } : sizeOf(lang, state.species, state.form, state.rare);
const footing = y => Math.min(lowest(H, size()), Math.max(y, size().tall - 2));
const feet = () => state.species === null ? pet.y : footing(pet.y);
const within = x => { const edge = Math.max(12, size().half); return Math.max(edge, Math.min(W - edge, x)); };
function hush(){ said = null; bubble.hidden = true; }
function say(group = null){
  if (!canTalk()) return;
  const next = chatter(WORDS, srs, { form: state.form, avoid: onScreen(), group, ar: lang === 'ar' });
  if (next) show(next);
}
/* The day's hello waits for the menu to close and for the creature to be out of its egg, and never gives away the card:
   the greeting is in the word lists too. False while it is still waiting. */
function greetNow(){
  if (!hello || idle || !canTalk() || document.querySelector('main').inert) return false;
  const { text, help } = GREETINGS[lang], card = onScreen();
  const word = WORDS.find(w => w.term.toLowerCase() === text.replace('!', '').toLowerCase());
  if (word && card && (card.id === word.id || card.en === word.en)) return false;
  hello = false;
  show({ id: word?.id, text, help });
  jump();
  return true;
}
function show(next){
  said = { ...next, until: now + STAYS };
  const line = (cls, text, attrs) => Object.assign(document.createElement('span'), { className: cls, textContent: text }, attrs);
  bubble.replaceChildren(line('says', said.text, { lang, dir: lang === 'ar' ? 'rtl' : 'ltr' }));
  if (said.help) bubble.append(line('help', said.help, { lang: 'en', dir: 'ltr' }));
  bubble.hidden = false;
  nextTalk = now + between(EVERY);
  place();
}
/* Beside the creature, on whichever side has more room, so it never reaches up over the card. */
function place(){
  if (!said) return;
  const scale = canvas.clientWidth / W, x = within(pet.x) * scale, middle = canvas.clientWidth / 2;
  // it keeps to its side unless the creature gets well past the middle
  if (said.left === undefined || Math.abs(x - middle) > middle / 5) said.left = x < middle;
  const left = said.left, gap = Math.max(15, size().half + 2) * scale;
  const room = (left ? canvas.clientWidth - x : x) - gap - 6;
  bubble.dataset.side = left ? 'right' : 'left';
  bubble.style.maxWidth = Math.round(room) + 'px';
  bubble.style.left = left ? Math.round(x + gap) + 'px' : 'auto';
  bubble.style.right = left ? 'auto' : Math.round(canvas.clientWidth - x + gap) + 'px';
  bubble.style.top = Math.max(2, Math.round((feet() - 30) * scale)) + 'px';
}
function talk(t){
  now = t;
  if (nextTalk === Infinity) nextTalk = t + between(FIRST);
  if (said && (t >= said.until || !canTalk())){ hush(); draw(t); }
  if (greetNow()){ draw(t); return; }
  // not in the middle of a nap
  if (!said && !idle && t >= nextTalk){ nextTalk = t + between(EVERY); say(); draw(t); }
}
const pet = { x: 40, y: 44, tx: 40, ty: 44, wait: 2, flip: false, eat: 0, meal: null, hop: 0, gait: 0 };
/* hop: seconds left of one. Hopping again part way goes up from where it is, instead of dropping to the floor first. */
function jump(){ if (!reduced()) pet.hop = pet.hop > 0 ? Math.max(pet.hop, HOP - pet.hop) : HOP; }

/* Idling is for a creature at home with nothing else going on. A sad one, or one packing to leave, has its own look. */
const atEase = () => state.species !== null && (state.mood === 'full' || state.mood === 'hungry') && hatching <= 0 && evolving <= 0
  && !food.length && !queue.length && !visit && pet.eat <= 0;
function setIdle(next){
  idle = next;
  box.dataset.idle = idle ? idle.move : '';
}
function startIdle(){
  // heavy-headed, it only yawns, naps or blinks about
  const move = groggy() ? COMMON[Math.floor(Math.random() * COMMON.length)] : pickIdle(lang, state.species, { dark: isDark(new Date().getHours()) });
  const dir = pet.x < W / 2 ? 1 : -1;           // towards the roomier side
  if (IDLES[move].travel && !reduced()) pet.flip = dir > 0;      // a bubble that falls due meanwhile waits for it to end
  setIdle({ move, t: 0, dur: reduced() ? STILL_FOR : IDLES[move].dur, dir });
}
function endIdle(){
  // it stays where it is drawn, whether the move ran out or was cut short
  if (!reduced()){
    const x = idlePose(idle.move, idle.t / idle.dur).x;
    if (x) pet.x = pet.tx = within(pet.x + idle.dir * x);
  }
  setIdle(null); idleWait = between(IDLE_EVERY) * (TEMPERS[state.temper]?.idle ?? 1); pet.wait = Math.max(pet.wait, 2);
}
/* Counts down to the next move and carries it on. True when what should be on screen has changed. */
function idling(dt){
  if (idle && (!atEase() || curled())){ endIdle(); return true; }
  if (!idle){
    if (!atEase() || curled() || act || said || pet.walking || (pet.hop > 0 && !reduced()) || (idleWait -= dt) > 0) return false;
    startIdle();
    return !!idle;
  }
  const before = idle.t / idle.dur;
  idle.t += dt;
  const now = idle.t / idle.dur, { puffs, travel } = IDLES[idle.move];
  if (!reduced()) for (const [at, name, x, y] of puffs){
    if (before > at || now <= at) continue;
    const from = pet.x + idle.dir * idlePose(idle.move, at).x;
    bits.push({ name, x: from + (travel ? idle.dir * x : x), y: feet() + y, vx: x / 4, vy: name === 'heart' ? -5 : -8, life: name === 'heart' ? 2.2 : 1.3 });
  }
  if (now < 1) return false;
  endIdle();
  return true;
}

function reset(){ act = null; taps = []; stir = 0; story = null; stroking = null; cardKey = ''; reacted = -Infinity; food = []; bits = []; pet.eat = 0; pet.meal = null; pet.hop = 0; hatching = 0; evolving = 0; aura = 1; visit = null; queue = []; drops = {}; named = null; showWords = false; setIdle(null); idleWait = between(FIRST_IDLE); hello = false; cheering = 0; bugs = []; hop = null; clearTimeout(glint); glint = 0; pet.x = pet.tx = Math.round(W * .3); pet.y = pet.ty = 44; hush(); nextTalk = Infinity; }

function perform(kind){
  if (idle) endIdle();
  act = { kind, t: 0 };
  box.dataset.act = kind;
  if (kind !== 'tap' || state.species !== null) chirp(kind, lang, state.species);
}
/* A study reaction: a tilted head, a scratch or the cheer. One in any REACT_EVERY seconds. */
function mayStudyReact(){
  return !!state && canTalk() && !act && mayReact(reacted, clock);
}
/* The timers, moving or not. True when the picture should be redrawn. */
function tick(dt){
  clock += dt;
  let changed = false;
  if (stir > 0 && (stir -= dt) <= 0) changed = true;
  if (act && (act.t += dt) >= ACTS[act.kind]){ act = null; box.dataset.act = ''; changed = true; }
  const told = story && (story.left -= dt) <= 0;
  if (told){ story = null; changed = true; }
  // the same card for a long while: it wonders what you are looking at
  const w = onScreen(), key = w ? lang + '|' + S.pos + '|' + w.id : '';
  if (key !== cardKey){ cardKey = key; cardAge = 0; tilted = false; }
  if (w && !document.querySelector('main').inert) cardAge += dt;
  if (!tilted && cardAge >= TILT_AFTER && mayStudyReact()){ tilted = true; reacted = clock; perform('tilt'); changed = true; }
  const hour = curled() ? 'curled' : phase();
  if (hour !== hourShown){ hourShown = hour; changed = true; if (hour === 'curled'){ hush(); visit = null; if (idle) endIdle(); } }
  if (changed) label();
  if (told) fitCard();                    // a long caption gives its line back to the card
  return changed;
}

function label(){
  const line = state.species === null ? null : LINES[lang][state.species];
  const name = line && fullName(line.names[state.form], state.nick), left = WAKE_DAYS - state.woken;
  const so = ' · ' + Math.min(state.done, state.goal) + '/' + state.goal + ' ' + L.name + ' cards today';
  const feeling = { full: name, hungry: name + ' is hungry' + so, sad: name + ' is sad' + so, bag: name + ' is packing a bag' + so,
    asleep: name + ' is asleep · ' + left + ' ' + (left === 1 ? 'more ' : '') + L.name + ' goal ' + (left === 1 ? 'day' : 'days') + ' to wake it' };
  const toGo = (have, need, what) => Math.min(have, need) + '/' + need + ' ' + what + ' to evolve';
  const next = state.form === 2 ? 'fully grown'
    : state.later ? toGo(state.ate, state.form ? LATER_FINAL_AT : LATER_MIDDLE_AT, 'food')
    : state.form ? toGo(state.known, FINAL_AT, 'Known') : toGo(state.familiar, MIDDLE_AT, 'Familiar');
  const text = named ? named.text : hatching > 0 ? 'Hatching…' : evolving > 0 ? fullName(line.names[from], state.nick) + ' is evolving…'
    : story && !showWords ? story.text : !line
    ? 'Egg · ' + Math.min(state.answered, state.hatchAt) + ' of ' + state.hatchAt + (state.later ? ' answers to hatch' : ' words answered to hatch')
    : showWords ? line.words + ' · ' + next + ' · ' + TEMPERS[state.temper].name
    : curled() ? name + ' is curled up for the night' : feeling[state.mood];
  box.dataset.time = line ? phase() : '';
  box.dataset.curled = curled() ? 'yes' : '';
  box.dataset.temper = state.temper || '';
  box.dataset.act = act ? act.kind : '';
  box.dataset.away = story?.doing || '';
  box.dataset.find = state.find || '';
  box.dataset.stage = String(state.form);
  box.dataset.mood = state.mood;
  if (caption.textContent !== text) caption.textContent = text;
  // the nickname prompt takes the caption's place once a new creature is out of its egg; study carries on around it
  const asking = !!line && state.naming && hatching <= 0;
  if (asking === form.hidden){
    form.hidden = !asking; caption.hidden = asking; nameInput.value = '';
    fitCard();
  }
  box.dataset.form = line && !(hatching > 0) ? 'creature' : 'egg';
  box.dataset.food = String(food.length);
  box.dataset.bug = bugs.length ? 'yes' : '';
  box.dataset.items = String(state.items.length);
  box.dataset.doing = visit && visit.started ? visit.id : '';
  canvas.setAttribute('aria-label', (state.mood === 'asleep' ? name + ' is asleep' : curled() ? name + ' is curled up for the night' : line ? name + ', your ' + L.name + ' creature' : 'Your ' + L.name + ' egg')
    + (bugs.length && line ? ', with a bug on it' : ''));
}

/* Called after every change to the app's state. res.food: a word just moved up. */
export function renderFloor(res){
  box.hidden = !LINES[L.id];
  if (box.hidden) return;
  const switched = lang !== L.id;
  if (switched){ lang = L.id; resize(); reset(); nameInput.value = ''; }
  else if (res?.type === 'retire' && res.lang === lang) reset();        // it left: the new egg starts clean
  const next = petState(), before = switched || res?.type === 'retire' ? null : state;
  if (next.justHatched){
    showWords = false; stir = 20;                 // a new one stays up to meet you, whatever the hour
    if (!reduced()) hatching = 1.8;
    else if (next.rare) glint = setTimeout(() => { glint = 0; draw(); }, 2000);
  }
  state = next;
  if (next.species !== null && next.form < 2) art(L.id, next.species, next.form + 1, next.rare);   // fetched ahead, for growing offline
  const had = bugs.length;
  bugs = next.species === null ? [] : leeches(WORDS, srs);
  if (had && !bugs.length && !reduced() && !switched && next.species !== null) {
    const at = bugSpot({ x: within(pet.x), y: feet() }, W, size());
    hop = { x: at.x + 3, y: at.y + 1, t: 0 };
  }
  if (next.hello) hello = true;
  if (next.welcome || next.doing || next.found) comeBack(next);
  if (res?.miss && mayStudyReact()){ reacted = clock; perform('scratch'); }
  else if (res?.jump && mayStudyReact()){
    reacted = clock;
    if (!reduced()){ if (idle) endIdle(); jump(); }
    else {                                          // no jump: a spark beside it for a moment
      clearTimeout(cheering); cheering = setTimeout(() => { cheering = 0; box.dataset.cheer = ''; draw(); }, 1500);
    }
    box.dataset.cheer = 'yes';
    if (!reduced()) setTimeout(() => { box.dataset.cheer = ''; }, 500);
  }
  if (state.mood === 'asleep'){ visit = null; pet.hop = 0; pet.eat = 0; pet.walking = false; }
  if (said && (!canTalk() || said.id === onScreen()?.id)) hush();     // never give away the card now showing
  if (next.evolvedFrom !== null){ from = next.evolvedFrom; showWords = false; stir = 20; act = null; if (idle) endIdle(); if (!reduced()) evolving = EVOLVE; }
  if (!reduced()) for (const id of next.newItems){ drops[id] = -8; queue.push(id); }   // they drop in, and get a visit
  // just fed or just home: a little celebration
  if (before && before.mood !== 'full' && next.mood === 'full' && next.species !== null && !reduced()){
    jump(); burst(LINES[lang][next.species].fx, 3);
  }
  if (res?.food && food.length < MAX_FOOD){
    const item = { x: 12 + Math.random() * (W - 24), y: -4, land: 38 + Math.random() * 10, v: 0 };
    if (reduced()){ item.y = item.land; setTimeout(() => { food = food.filter(f => f !== item); label(); draw(); }, 1500); }
    food.push(item);
  }
  label(); draw();
}

/* The first look after time away: a welcome after missed days, or what it has been up to, and perhaps a find. */
function comeBack({ welcome, doing, found, species, form: f, nick, mood }){
  const name = species === null ? 'Your egg' : fullName(LINES[lang][species].names[f], nick);
  const brought = found ? ' brought you back ' + FINDS[found] : '';
  let text;
  if (welcome) text = 'Welcome back! ' + name + (species === null ? ' kept warm.' : mood === 'asleep' ? ' is still dozing.' : ' is glad to see you.')
    + (brought && ' It' + brought + '.');
  else text = 'While you were away, ' + name + ' ' + (doing ? doing.text : '') + (brought && (doing ? ' and' : '') + brought) + '.';
  story = { text, left: STORY_FOR, prop: doing?.prop, doing: doing?.id };
  showWords = false;
  if (welcome){
    chirp('welcome', lang, species);
    if (!reduced() && species !== null && mood !== 'asleep'){ jump(); burst('heart', 3); }
  } else if (doing && species !== null && !curled()){
    setIdle({ move: doing.move, t: 0, dur: reduced() ? STILL_FOR : IDLES[doing.move].dur, dir: pet.x < W / 2 ? 1 : -1 });
  }
}

function resize(){
  const w = Math.round((box.clientWidth || 360) / SCALE);
  if (w !== canvas.width){ W = w; canvas.width = w; canvas.height = H; }
  ctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', () => { if (state){ resize(); pet.x = within(pet.x); pet.tx = within(pet.tx); draw(); place(); } });
/* Reduced motion switched on or off while the app is open: whatever was under way is over. */
onReduced(() => {
  if (!state) return;
  hatching = evolving = pet.hop = pet.eat = 0; pet.meal = null; pet.walking = false;
  food = []; bits = []; drops = {}; hop = null; visit = null;
  if (idle) setIdle(null);
  label(); draw(); place();
});

canvas.addEventListener('click', e => {
  if (!state) return;
  if (stroked){ stroked = false; return; }
  const at = canvas.getBoundingClientRect(), x = (e.clientX - at.left) * W / at.width, y = (e.clientY - at.top) * H / at.height;
  const hit = floorTap(x, y, { x: within(pet.x), y: feet() }, W, bugs.length > 0 && hatching <= 0, size());
  const item = !hit && itemAt(x, y, state.items, W, BACK);
  clearTimeout(namedTimer); named = null;
  const tell = (text, ms) => { named = { text }; namedTimer = setTimeout(() => { named = null; label(); }, ms); };
  if (hit === 'bug'){
    const { word, hidden } = leechToName(bugs, S.revealed || S.checks[S.order[S.pos]] ? null : onScreen());
    tell(hidden ? 'The bug’s word is the one on your card' : '\u2068' + word.term + '\u2069 · ' + word.en, 3500);
  } else if (item){
    tell(item.id + ' · ' + item.group, 2500);
  } else if (state.find && Math.abs(x - findAt()) < 11 && y > BACK + 3){
    tell(FINDS[state.find].replace(/^./, c => c.toUpperCase()) + ', found today', 3000);
  } else if (act?.kind === 'back' && hit === 'pet'){
    tell(turnedBack(), 2500);                     // it is not listening just now
  } else {
    if (idle) endIdle();                          // a tap wakes it
    story = null;
    if (curled()) stir = STIR_FOR;
    const touched = hit === 'pet' && state.species !== null && state.mood !== 'asleep' && hatching <= 0 && evolving <= 0;
    const quick = touched ? quickTap(taps, e.timeStamp / 1000) : { taps: [], turn: false };
    taps = quick.taps;
    if (quick.turn){
      pet.hop = 0; showWords = false; perform('back'); tell(turnedBack(), 2500);
    } else {
      if (state.mood !== 'asleep') jump();
      if (touched) perform('tap');
      if (state.species !== null) showWords = !showWords;
    }
  }
  label();
  draw();
});
const turnedBack = () => fullName(LINES[lang][state.species].names[state.form], state.nick) + ' has turned its back';

/* Stroking: a finger (or a held mouse) moved over the creature. */
const onPet = e => {
  const at = canvas.getBoundingClientRect(), x = (e.clientX - at.left) * W / at.width, y = (e.clientY - at.top) * H / at.height;
  return floorTap(x, y, { x: within(pet.x), y: feet() }, W, false, size()) === 'pet';
};
canvas.addEventListener('pointerdown', e => { stroked = false; stroking = { id: e.pointerId, x: e.clientX }; strokes = { ...strokes, run: 0 }; });
canvas.addEventListener('pointermove', e => {
  if (!stroking || e.pointerId !== stroking.id || !state) return;
  const moved = e.clientX - stroking.x;
  stroking.x = e.clientX;
  if (state.species === null || state.mood === 'asleep' || hatching > 0 || act?.kind === 'back' || !onPet(e)) return;
  const got = stroke(strokes, moved, e.timeStamp / 1000);
  strokes = got.s;
  if (!got.heart) return;
  stroked = true; taps = [];                      // the lift at the end of a stroke is not a tap
  perform('hearts');
  if (!reduced()) burst('heart', 1);
  label(); draw();
});
for (const type of ['pointerup', 'pointercancel', 'pointerleave']) canvas.addEventListener(type, () => { stroking = null; });
const leave = () => { if (state && !box.hidden) leavePet(lang); };
window.addEventListener('pagehide', leave);
document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); });

const spot = id => itemSpot(id, W);

/* What an item does while the creature plays with it: how far it moves, and whether it flips. */
function playing(id, p){
  const swing = n => Math.sin(p / PLAY * n * Math.PI);       // n whole swings, so it is back in its place at the end
  if (id === 'marbles') return { dx: Math.round(swing(12) * 2) };
  if (id === 'ball') return { dx: Math.round(swing(4) * 4), dy: -Math.round(Math.abs(swing(6)) * 9) };
  if (id === 'skateboard') return { dx: Math.round(swing(4) * 9) };
  if (id === 'clock') return { dx: Math.floor(p * 16) % 2 ? 1 : -1 };
  if (id === 'globe') return { flip: Math.floor(p * 8) % 2 === 1 };
  return {};
}

/* How far up on its ride the creature is, 0 to 1: on and off in a few frames. */
const aboard = () => visit?.started && RIDES[visit.id] ? Math.max(0, Math.min(1, (PLAY - visit.left) / .15, visit.left / .15)) : 0;

function drawItem(id){
  const i = ITEMS.findIndex(x => x.id === id), x = spot(id), busy = visit && visit.started && visit.id === id;
  const { dx = 0, dy = 0, flip = false } = busy ? playing(id, PLAY - visit.left) : {};
  ctx.save();
  // a ride comes forward to be under the creature's feet
  ctx.translate(x + dx, Math.round((drops[id] ?? BACK) + (busy ? aboard() * (feet() + 1 - BACK) : 0)) + dy);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(things, 16 * i, 0, 16, 16, -8, -15, 16, 16);
  ctx.restore();
}

/* The creature reaches an item: the noises, sparks and so on that go with it. */
function arrive(id){
  box.dataset.reach = String(Math.round(Math.abs(spot(id) - pet.x)));
  visit.started = true; visit.beat = 0; pet.flip = spot(id) > pet.x;
  if (id === 'paint') burst('blob', 3);
  say(ITEMS.find(i => i.id === id).group);      // a word from that item's group
  label();
}
function beat(id){
  const name = { pot: 'steam', lamp: 'z', plant: 'flower', clock: 'spark', marbles: 'spark', globe: 'spark' }[id];
  if (name) bits.push({ name, x: spot(id) + (Math.random() - .5) * 8, y: BACK - 16, vx: 0, vy: -10, life: 1 });
  if (id === 'bunting' || id === 'clock' || id === 'ball') jump();
}

function icon(name, cx, bottom, part = 1){
  const [rows, colours] = ICON[name], n = Math.ceil(rows.length * part);
  const left = Math.round(cx - rows[0].length / 2), top = Math.round(bottom - rows.length);
  rows.slice(rows.length - n).forEach((row, j) => [...row].forEach((c, i) => {
    if (c !== '.'){ ctx.fillStyle = colours[c]; ctx.fillRect(left + i, top + rows.length - n + j, 1, 1); }
  }));
}
function burst(name, count){
  const up = Math.min(40, Math.max(24, size().tall - 4));
  for (let i = 0; i < count; i++) bits.push({ name, x: within(pet.x) + (i - (count - 1) / 2) * 8, y: feet() - up, vx: (i - (count - 1) / 2) * 4, vy: -12 - (i % 3) * 4, life: 1.4 + i * .15 });
}

/* A rare colour shows itself: a short ring of sparks around the new creature. */
function ring(){
  const { half, tall } = size(), w = half + 4, h = Math.min(tall + 4, feet() - 3);
  return [[-w, -6], [-w + 2, -h * .7], [0, -h], [w - 2, -h * .7], [w, -6]];
}
function sparkle(){
  for (const [x, y] of ring()) bits.push({ name: 'spark', x: within(pet.x) + x, y: feet() + y, vx: x / 3, vy: y / 6, life: 1.6 });
}

/* One step of movement: fall, walk to food or wander (the egg only moves for food), eat, hatch. */
function move(dt){
  if (pet.hop > 0) pet.hop -= dt;                // whatever else happens, it comes down again
  for (const f of food){
    if (f.y >= f.land) continue;
    f.v += 300 * dt; f.y = Math.min(f.land, f.y + f.v * dt);
  }
  for (const id in drops){
    drops[id] += 70 * dt;
    if (drops[id] >= BACK){ delete drops[id]; bits.push({ name: 'spark', x: spot(id), y: BACK - 14, vx: 0, vy: -10, life: 1 }); }
  }
  if (state.mood === 'asleep'){ if (idle) setIdle(null); return; }   // fast asleep: food just waits
  if (hatching > 0){
    hatching -= dt;
    if (hatching <= 0){ burst('spark', 6); if (state.rare) sparkle(); label(); }
    return;
  }
  if (evolving > 0){
    evolving -= dt;
    if (evolving <= 0){ burst(LINES[lang][state.species].fx, 7); burst('spark', 5); label(); }
    return;
  }
  // grown creatures give off their own effect while happy, more of it at each form
  if (state.species !== null && state.form > 0 && state.mood === 'full' && !curled() && (aura -= dt) <= 0){
    aura = state.form === 2 ? 1.1 : 3;
    burst(LINES[lang][state.species].fx, state.form === 2 ? 3 : 1);
  }
  if (act || curled()){ pet.walking = false; return; }
  if (pet.eat > 0){
    pet.eat -= dt;
    if (pet.eat <= 0){
      food = food.filter(f => f !== pet.meal);
      burst(state.species === null ? 'spark' : LINES[lang][state.species].fx, 1 + state.form * 2);
      label();
    }
    return;
  }
  const own = state.species !== null, stand = own ? footing : y => y, stay = own ? within : x => x;
  pet.x = stay(pet.x); pet.y = stand(pet.y);     // from where it is seen to be, so it never walks on the spot
  const meal = food.find(f => f.y >= f.land);
  if (meal) visit = null;                        // food comes first
  if (visit && visit.started){
    const before = visit.beat;
    visit.left -= dt; visit.beat = Math.floor((PLAY - visit.left) / .7);
    pet.walking = false;
    if (RIDES[visit.id]) pet.x = spot(visit.id) + (playing(visit.id, PLAY - visit.left).dx || 0);
    if (visit.beat !== before) beat(visit.id);
    if (visit.left <= 0){ visit = null; pet.wait = 2; label(); }
    return;
  }
  if (idling(dt) || idle){ pet.walking = false; return; }
  // a creature at home goes to play: new arrivals first, otherwise now and then
  if (!meal && !visit && state.species !== null && queue.length && !Object.keys(drops).length) visit = { id: queue.shift(), left: PLAY };
  if (meal){ const by = Math.max(9, size().half - 6); pet.tx = stay(meal.x + (pet.x < meal.x ? -by : by)); pet.ty = stand(meal.land); }
  else if (visit){
    const side = BESIDE[visit.id] ?? 18, x = spot(visit.id);
    pet.tx = stay(x > W / 2 ? x - side : x + side);
    pet.ty = stand(Math.max(BACK + 3, size().tall - 2 + (RIDES[visit.id] ?? 0)));      // a tall one needs room to get up
    visit.going = true;                         // only now is the creature headed for it
  }
  else if (pet.walking || said){}                 // it gets where it is going first, and stands still to talk
  else if (state.species !== null && (pet.wait -= dt) <= 0 && state.items.length && state.mood !== 'bag' && Math.random() < .45){
    visit = { id: state.items[Math.floor(Math.random() * state.items.length)], left: PLAY }; pet.wait = 3;
  }
  else if (state.species !== null && pet.wait <= 0){
    const edge = Math.max(16, size().half);
    pet.tx = edge + Math.random() * (W - 2 * edge); pet.ty = stand(39 + Math.random() * 9); pet.wait = 3 + Math.random() * 5;
    if (state.mood === 'sad') burst('drop', 1);
  }
  const dx = pet.tx - pet.x, dy = pet.ty - pet.y, d = Math.hypot(dx, dy), s = (meal ? 40 : state.mood === 'sad' || state.mood === 'bag' ? 7 : 14) * (groggy() ? .6 : 1) * dt;
  if (!pet.walking) pet.gait = 0;                // off on the right foot
  pet.walking = d > s;
  if (pet.walking){
    pet.x += dx / d * s; pet.y += dy / d * s; pet.flip = dx > 0;
    if (own) pet.gait = stepGait(pet.gait, { lang, ...state }, s, dt);
  }
  else if (visit?.going) arrive(visit.id);
  else if (meal){ pet.meal = meal; pet.eat = 1.2; pet.flip = meal.x > pet.x; }
}

/* The idle move's pose just now, or null. */
const pose0 = () => !idle || state.species === null || hatching > 0 ? null : reduced() ? stillPose(idle.move) : idlePose(idle.move, idle.t / idle.dur);
/* At night the creature is drawn on its own first, shaded, and laid over the floor. */
const shade = document.createElement('canvas'), shading = shade.getContext('2d');
function dimmed(night, paint){
  if (!night) return paint(ctx);
  shade.width = W; shade.height = H; shading.imageSmoothingEnabled = false;
  const drawn = paint(shading);
  shading.globalCompositeOperation = 'source-atop'; shading.fillStyle = 'rgba(32,28,72,.45)'; shading.fillRect(0, 0, W, H);
  shading.globalCompositeOperation = 'source-over';
  ctx.drawImage(shade, 0, 0);
  return drawn;
}

function draw(t = now){
  if (!state || box.hidden) return;
  const still = reduced(), egg = state.species === null || hatching > 0;
  const playingWith = !still && visit && visit.started ? visit.id : '';
  const night = !egg && upAndAbout() && phase() === 'night', asleepNow = !egg && curled();
  // its own clip for the moment: turned away comes first, then curled up, then a study reaction, then morning grogginess
  const clip = egg ? '' : act?.kind === 'back' ? 'back' : asleepNow ? 'curl' : act?.kind === 'tilt' || act?.kind === 'scratch' ? act.kind
    : !act && !pose0() && !pet.walking && pet.eat <= 0 && !playingWith && groggy() ? 'groggy' : '';
  const happy = act?.kind === 'tap' || act?.kind === 'hearts';
  const pose = clip ? null : pose0();
  // while evolving it flickers between the old form and the new, faster and faster
  const done = 1 - evolving / EVOLVE, form = evolving > 0 && Math.floor(done * done * 24) % 2 === 0 ? from : state.form;
  const eating = pet.eat > 0, hop = !still && pet.hop > 0 ? Math.sin((HOP - pet.hop) / HOP * Math.PI) : 0;
  const y = feet(), home = within(pet.x), hopped = hop * Math.min(8, Math.max(0, y + 2 - size().tall));   // never off the top

  // what it looks like just now
  let frame = 0, sy = 1, lift = 0, show = null;
  if (egg){
    // the egg shakes now and then, while walking to food, and hard while hatching
    const shaking = !still && (hatching > 0 || pet.walking || eating || pet.hop > 0 || t % 5 < .6);
    if (shaking) frame = Math.floor(t * (hatching > 0 ? 20 : 10)) % 2 + 1;
    if (!still){ sy = 1 + Math.sin(t * 2) * .03; lift = pet.walking && Math.floor(t * 6) % 2 ? 1 : hop * 8; }
  } else {
    const who = { lang, species: state.species };
    show = frameFor(who, { t: act && (clip === 'tilt' || clip === 'scratch' || clip === 'back') ? act.t : t, still, act: clip,
      gait: pet.gait, walking: pet.walking && !clip, right: pet.flip, pose,
      idle: pose && { move: idle.move, p: idle.t / idle.dur, dir: idle.dir, travel: IDLES[idle.move].travel },
      eyes: playingWith === 'lamp' ? 'asleep' : (eating && !still) || happy ? 'shut' : '' });
    if (eating && !act && !still && Math.floor(t * 7) % 2) show.sy *= .91;                              // chewing
    if ((playingWith === 'pot' || playingWith === 'plant') && Math.floor(t * 5) % 2) show.sy *= .92;            // sniffing
    lift = show.lift + hopped + aboard() * (RIDES[playingWith] ?? 0);
    lift = Math.max(0, Math.min(lift, y + 2 - size().tall));
  }
  const x = show && pose ? within(pet.x + idle.dir * show.x) : home;

  // something beside the creature goes to its other side rather than off the edge
  const beside = (from, off, reach) => from + off + reach > W ? from - off : from + off;

  ctx.clearRect(0, 0, W, H);
  const layers = food.map(f => ({ y: f.y, run: () => icon(lang, f.x, f.y, eating && f === pet.meal ? Math.max(.2, pet.eat / 1.2) : 1) }));
  for (const id of state.items) layers.push({ y: BACK, run: () => drawItem(id) });
  if (state.mood === 'asleep' && !egg) layers.push({ y: y + .5, run: () => {
    // fast asleep on one frame of its own sleeping, and small z's: nothing about it moves
    const { half, tall } = size();
    drawCreature(ctx, { x: home, y, lang, species: state.species, form: state.form, rare: state.rare,
      show: frameFor({ lang, species: state.species }, { eyes: 'asleep', still: true }) });
    const zy = y - Math.min(tall * .7, 22);                            // it lies lower than it stands
    icon('z', beside(home, half - 2, 7), zy); icon('z', beside(home, half + 3, 2), zy - 6);
    if (bugs.length){ const at = bugSpot({ x: home, y }, W, size()); icon('bug', at.x + 3, at.y + 8); }
  } });
  else layers.push({ y: y + .5, run: () => {
    if (egg) drawEgg(ctx, sheet, { x, y, row: eggRow(lang, state.egg, hatching > 0 ? state.hatchAt : state.answered, state.hatchAt), frame, squash: sy, lift });
    else if (dimmed(night, on => drawCreature(on, { x, y, lang, species: state.species, form, rare: state.rare, show, lift, glow: pose?.glow })))
      canvas.dataset.art = lang + '-' + state.species + '-' + form + (state.rare ? '-rare' : '');
    const { half, tall } = size(), side = Math.max(13, half + 1);
    if (glint) for (const [sx, sy] of ring()) icon('spark', x + sx, y + sy);
    if (cheering) icon('spark', x - side, y - Math.min(tall, 30));
    if (bugs.length && !egg){ const at = bugSpot({ x, y }, W, size()); icon('bug', at.x + 3, at.y + 3 - lift); }
    const mark = still && pose && IDLES[idle.move].mark;
    if (mark) icon(mark[0], x + mark[1], y + mark[2]);
    if (act?.kind === 'scratch' && !asleepNow) icon('ask', x - side, y - Math.min(tall - 2, 26));
    if (act?.kind === 'hearts' && still) icon('heart', x, y - Math.min(tall + 1, feet() - 6));
    if (story?.prop) icon(story.prop, beside(x, side + 3, 4), y - 1);
    if (asleepNow) return;                  // curled up: no tear, bag or thought of food
    if (state.mood === 'bag') icon('bag', beside(home, Math.max(17, half + 4), 6), y + 2);
    if (state.mood === 'sad') icon('drop', beside(home, side, 2), y - Math.min(tall - 8, 24) + (still ? 0 : Math.floor(t * 4) % 4));   // a tear, always
    if (state.mood === 'hungry' && !said && !pose && (still || t % 4 < 2)){     // thinking about food
      const off = Math.max(17, half + 7), bx = beside(home, off, 9), by = y - 30, near = bx < home ? 6 : -8;
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#282030'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(bx, by, 8, 7, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillRect(bx + near, by + 7, 2, 2);
      icon(lang, bx, by + 4);
    }
  } });
  if (state.find) layers.push({ y: 49, run: () => icon(state.find, findAt(), 50) });
  layers.sort((a, b) => a.y - b.y).forEach(l => l.run());
  if (hop) icon('bug', hop.x - 26 * hop.t, hop.y - 40 * hop.t + 70 * hop.t * hop.t);     // up and away
  for (const b of bits){ ctx.globalAlpha = Math.min(1, b.life); icon(b.name, b.x, b.y); ctx.globalAlpha = 1; }
}

ticker((t, dt) => {
  if (!state || box.hidden) return;
  talk(t);                              // a bubble is not motion, so it shows with reduced motion too
  const changed = tick(dt);
  if (reduced()){ pet.walking = false; if (idling(dt) || changed) draw(t); return; }
  move(dt);
  if (hop && (hop.t += dt) > .8) hop = null;
  bits = bits.filter(b => (b.life -= dt) > 0);
  for (const b of bits){ b.x += b.vx * dt; b.y += b.vy * dt; }
  draw(t); place();
}).start();
