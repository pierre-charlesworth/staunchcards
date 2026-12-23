/* The floor at the bottom of the study screen, where the egg or creature lives. Drawn on a small canvas scaled up 2x.
   With reduced motion nothing moves: the picture is redrawn only when something changes. */
import { $ } from '../dom.js';
import { L } from '../state.js';
import { LINES, HATCH_AT, RETURN_DAYS, MIDDLE_AT, FINAL_AT, spriteRow } from '../pet-core.js';
import { petState } from '../pet.js';
import { reduced } from '../motion.js';

const SCALE = 2, H = 52, MAX_FOOD = 8;
const ICON = {
  heart: [['.r.r.', 'rwrrr', 'rrrrr', '.rrr.', '..r..'], { r: '#e8505c', w: '#fff' }],
  spark: [['..y..', '..y..', 'yywyy', '..y..', '..y..'], { y: '#f8b838', w: '#fff' }],
  moon: [['.yy', 'yy.', 'yy.', '.yy'], { y: '#f8c030' }],
  note: [['..kk', '..k.', '..k.', 'kkk.', 'kk..'], { k: '#5060a8' }],
  sun: [['y.y.y', '.ooo.', 'yooyy', '.ooo.', 'y.y.y'], { y: '#f8b838', o: '#f89828' }],
  flower: [['.p.', 'pyp', '.p.'], { p: '#f080a0', y: '#f8c030' }],
  leaf: [['..gg', '.ggg', 'ggg.', 'g...'], { g: '#48a858' }],
  drop: [['.b.', '.b.', 'bwb', 'bbb', '.b.'], { b: '#58a8e8', w: '#fff' }],
  bag: [['.........kk', '........kk.', '.......kk..', '..kk..kk...', '...kkkk....', '.krrrrrrk..', 'krrwrrrrrk.', 'krrrrrwrrk.', 'krrwrrrrrk.', '.krrrrrrk..', '..kkkkkk...'], { k: '#282030', r: '#d85058', w: '#fff' }],
  sign: [['kkkkkkkkkkk', 'kwwwwwwwwwk', 'kwkkkwkkwwk', 'kwwwwwwwwwk', 'kwkkwkkkkwk', 'kwwwwwwwwwk', 'kkkkkkkkkkk', '....kok....', '....kok....', '....kok....'], { k: '#282030', w: '#fff4d8', o: '#a86830' }],
  ar: [['...k...', '..kbk..', '.kbwbk.', '.kbwbk.', '.kbbbk.', '.kbbdk.', '..kkk..'], { k: '#282030', b: '#a85828', w: '#e8a060', d: '#783818' }],
  it: [['kkkkkkkkk', 'koooooook', '.kyrryyk.', '.kyrryyk.', '..kyyrk..', '...kyk...', '....k....'], { k: '#282030', o: '#c87830', y: '#ffd942', r: '#d84050' }],
};

const box = $('floor'), canvas = $('petCanvas'), caption = $('petName'), ctx = canvas.getContext('2d');
const sheet = new Image();
sheet.onload = () => draw(0);
sheet.src = import.meta.env.BASE_URL + 'pet/sprites.png';

let state = null, lang = '', W = 180, food = [], bits = [], showWords = false, hatching = 0, evolving = 0, from = 0, aura = 0;
const EVOLVE = 2.4;
const pet = { x: 40, y: 44, tx: 40, ty: 44, wait: 2, flip: false, eat: 0, meal: null, hop: 0 };

function reset(){ food = []; bits = []; pet.eat = 0; pet.meal = null; pet.hop = 0; hatching = 0; evolving = 0; aura = 1; showWords = false; pet.x = pet.tx = Math.round(W * .3); pet.y = pet.ty = 44; }

function label(){
  const line = state.species === null ? null : LINES[lang][state.species];
  const name = line?.names[state.form], left = RETURN_DAYS - state.back;
  const so = ' · ' + Math.min(state.done, state.goal) + '/' + state.goal + ' ' + L.name + ' cards today';
  const feeling = { full: name, hungry: name + ' is hungry' + so, sad: name + ' is sad' + so, bag: name + ' is packing a bag' + so,
    gone: name + ' ran away · ' + left + ' ' + (left === 1 ? 'more ' : '') + L.name + ' goal ' + (left === 1 ? 'day' : 'days') + ' to bring it home' };
  const next = state.form === 0 ? Math.min(state.familiar, MIDDLE_AT) + '/' + MIDDLE_AT + ' Familiar to evolve'
    : state.form === 1 ? Math.min(state.known, FINAL_AT) + '/' + FINAL_AT + ' Known to evolve' : 'fully grown';
  const text = hatching > 0 ? 'Hatching…' : evolving > 0 ? line.names[from] + ' is evolving…' : !line
    ? 'Egg · ' + Math.min(state.familiar, HATCH_AT) + ' of ' + HATCH_AT + ' words Familiar to hatch'
    : showWords ? line.words + ' · ' + next : feeling[state.mood];
  box.dataset.stage = String(state.form);
  box.dataset.mood = state.mood;
  if (caption.textContent !== text) caption.textContent = text;
  box.dataset.form = line && !(hatching > 0) ? 'creature' : 'egg';
  box.dataset.food = String(food.length);
  canvas.setAttribute('aria-label', state.mood === 'gone' ? name + ' is away' : line ? name + ', your ' + L.name + ' creature' : 'Your ' + L.name + ' egg');
}

/* Called after every change to the app's state. res.food: a word just moved up. */
export function renderFloor(res){
  box.hidden = !LINES[L.id];
  if (box.hidden) return;
  const switched = lang !== L.id;
  if (switched){ lang = L.id; resize(); reset(); }
  const next = petState(), before = switched ? null : state;
  if (next.justHatched){ showWords = false; if (!reduced()) hatching = 1.8; }
  state = next;
  if (next.evolvedFrom !== null){ from = next.evolvedFrom; showWords = false; if (!reduced()) evolving = EVOLVE; }
  // just fed or just home: a little celebration
  if (before && before.mood !== 'full' && next.mood === 'full' && next.species !== null && !reduced()){
    pet.hop = .5; burst(LINES[lang][next.species].fx, 3);
  }
  if (res?.food && food.length < MAX_FOOD){
    const item = { x: 12 + Math.random() * (W - 24), y: -4, land: 38 + Math.random() * 10, v: 0 };
    if (reduced()){ item.y = item.land; setTimeout(() => { food = food.filter(f => f !== item); label(); draw(0); }, 1500); }
    food.push(item);
  }
  label(); draw(0);
}

function resize(){
  const w = Math.round((box.clientWidth || 360) / SCALE);
  if (w !== canvas.width){ W = w; canvas.width = w; canvas.height = H; }
  ctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', () => { if (state){ resize(); pet.x = Math.min(pet.x, W - 16); pet.tx = Math.min(pet.tx, W - 16); draw(0); } });

canvas.addEventListener('click', () => {
  if (!state) return;
  if (state.mood !== 'gone') pet.hop = .5;
  if (state.species !== null){ showWords = !showWords; label(); }
  draw(0);
});

function icon(name, cx, bottom, part = 1){
  const [rows, colours] = ICON[name], n = Math.ceil(rows.length * part);
  const left = Math.round(cx - rows[0].length / 2), top = Math.round(bottom - rows.length);
  rows.slice(rows.length - n).forEach((row, j) => [...row].forEach((c, i) => {
    if (c !== '.'){ ctx.fillStyle = colours[c]; ctx.fillRect(left + i, top + rows.length - n + j, 1, 1); }
  }));
}
function burst(name, count){
  for (let i = 0; i < count; i++) bits.push({ name, x: pet.x + (i - (count - 1) / 2) * 8, y: pet.y - 24, vx: (i - (count - 1) / 2) * 4, vy: -12 - (i % 3) * 4, life: 1.4 + i * .15 });
}

/* One step of movement: fall, walk to food or wander (the egg only moves for food), eat, hatch. */
function move(dt){
  for (const f of food){
    if (f.y >= f.land) continue;
    f.v += 300 * dt; f.y = Math.min(f.land, f.y + f.v * dt);
  }
  if (state.mood === 'gone') return;           // nobody home: food just waits
  if (hatching > 0){
    hatching -= dt;
    if (hatching <= 0){ burst('spark', 6); label(); }
    return;
  }
  if (evolving > 0){
    evolving -= dt;
    if (evolving <= 0){ burst(LINES[lang][state.species].fx, 7); burst('spark', 5); label(); }
    return;
  }
  // grown creatures give off their own effect while happy, more of it at each form
  if (state.species !== null && state.form > 0 && state.mood === 'full' && (aura -= dt) <= 0){
    aura = state.form === 2 ? 1.1 : 3;
    burst(LINES[lang][state.species].fx, state.form === 2 ? 3 : 1);
  }
  if (pet.hop > 0) pet.hop -= dt;
  if (pet.eat > 0){
    pet.eat -= dt;
    if (pet.eat <= 0){
      food = food.filter(f => f !== pet.meal);
      burst(state.species === null ? 'spark' : LINES[lang][state.species].fx, 1 + state.form * 2);
      label();
    }
    return;
  }
  const meal = food.find(f => f.y >= f.land);
  if (meal){ pet.tx = meal.x + (pet.x < meal.x ? -9 : 9); pet.ty = meal.land; }
  else if (state.species !== null && (pet.wait -= dt) <= 0){
    pet.tx = 16 + Math.random() * (W - 32); pet.ty = 39 + Math.random() * 9; pet.wait = 3 + Math.random() * 5;
    if (state.mood === 'sad') burst('drop', 1);
  }
  const dx = pet.tx - pet.x, dy = pet.ty - pet.y, d = Math.hypot(dx, dy), s = (meal ? 40 : state.mood === 'sad' || state.mood === 'bag' ? 7 : 14) * dt;
  pet.walking = d > s;
  if (pet.walking){ pet.x += dx / d * s; pet.y += dy / d * s; pet.flip = dx > 0; }
  else if (meal){ pet.meal = meal; pet.eat = 1.2; pet.flip = meal.x > pet.x; }
}

function draw(t){
  if (!state || box.hidden || !sheet.complete) return;
  const still = reduced(), egg = state.species === null || hatching > 0;
  let frame = 0, sy = 1, lift = 0;
  if (egg){
    // the egg shakes now and then, while walking to food, and hard while hatching
    const shaking = !still && (hatching > 0 || pet.walking || pet.eat > 0 || pet.hop > 0 || t % 5 < .6);
    if (shaking) frame = Math.floor(t * (hatching > 0 ? 20 : 10)) % 2 + 1;
  } else if (!still){
    frame = pet.eat > 0 || t % 3.7 < .15 ? 2 : Math.floor(t * (pet.walking ? 6 : 2)) % 2;
    sy = 1 + Math.sin(t * 2) * .03 - (pet.eat > 0 && Math.floor(t * 7) % 2 ? .09 : 0);
    if (pet.walking && Math.floor(t * 6) % 2) lift = 1;
  }
  if (!still && pet.hop > 0) lift = Math.sin((.5 - pet.hop) / .5 * Math.PI) * 8;
  // while evolving it flickers between the old form and the new, faster and faster
  const done = 1 - evolving / EVOLVE, flicker = evolving > 0 && Math.floor(done * done * 24) % 2 === 0;
  const row = hatching > 0 ? 2 : spriteRow(lang, state.species, flicker ? from : state.form, state.familiar);
  const w = Math.round(32 / sy), h = Math.round(32 * sy), eating = pet.eat > 0;

  ctx.clearRect(0, 0, W, H);
  const layers = food.map(f => ({ y: f.y, run: () => icon(lang, f.x, f.y, eating && f === pet.meal ? Math.max(.2, pet.eat / 1.2) : 1) }));
  if (state.mood === 'gone') layers.push({ y: 46, run: () => icon('sign', W * .3, 46) });
  else layers.push({ y: pet.y + .5, run: () => {
    ctx.fillStyle = 'rgba(0,0,0,.16)';
    ctx.beginPath(); ctx.ellipse(pet.x, pet.y, 11, 2.5, 0, 0, 7); ctx.fill();
    ctx.save();
    ctx.translate(Math.round(pet.x), Math.round(pet.y + 2 - lift));
    if (pet.flip && !egg && state.species === 0 && lang === 'it') ctx.scale(-1, 1);   // only the cat has a side
    ctx.drawImage(sheet, 32 * frame, 32 * row, 32, 32, -w / 2, -h, w, h);
    ctx.restore();
    if (state.mood === 'bag') icon('bag', pet.x + 17, pet.y + 2);
    if (state.mood === 'sad') icon('drop', pet.x + 13, pet.y - 18 + (still ? 0 : Math.floor(t * 4) % 4));   // a tear, always
    if (state.mood === 'hungry' && (still || t % 4 < 2)){     // thinking about food
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#282030'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(pet.x + 17, pet.y - 30, 8, 7, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillRect(pet.x + 9, pet.y - 23, 2, 2);
      icon(lang, pet.x + 17, pet.y - 26);
    }
  } });
  layers.sort((a, b) => a.y - b.y).forEach(l => l.run());
  for (const b of bits){ ctx.globalAlpha = Math.min(1, b.life); icon(b.name, b.x, b.y); ctx.globalAlpha = 1; }
}

let last = 0;
function loop(ms){
  requestAnimationFrame(loop);
  const t = ms / 1000;
  if (t - last < 1 / 30) return;        // 30 frames a second is plenty for pixel art
  const dt = Math.min(.05, t - last); last = t;
  if (!state || box.hidden || reduced()) return;
  move(dt);
  bits = bits.filter(b => (b.life -= dt) > 0);
  for (const b of bits){ b.x += b.vx * dt; b.y += b.vy * dt; }
  draw(t);
}
requestAnimationFrame(loop);
