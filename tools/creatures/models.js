/* The ten creature lines as 3D models, built from the shapes and colours of the old 2D sprites.
   One unit is one sprite pixel. x: right, y: up from the feet, z: towards the viewer.
   Positions are written in sprite coordinates (x right, y DOWN, 0-32). */
import * as THREE from 'three';
import { LINES } from '../../src/pet-core.js';
import { clipsFor } from '../../src/pet-sheets.js';
import { swapsFor } from './rare.js';

THREE.ColorManagement.enabled = false;           // hex colours reach the screen untouched, so the palette stays exact

const INK = '282030';
let swaps = {};                                  // the colours of the model being built, when it is a rare one
const dye = col => swaps[col] ?? col;
/* All 30 forms, in the order of the rows of the app's sheet. */
export const FORMS = ['ar', 'it'].flatMap(lang => LINES[lang].flatMap((line, species) =>
  line.names.map((name, form) => ({ id: lang + '-' + species + '-' + form, name, lang, species, form }))));

const K = { r: 'e8505c', w: 'ffffff', y: 'ffd942', o: 'c6932c', k: INK, p: 'f8a0b8', g: '60c070' };
/* The fixed-size pixel details, exactly as the 2D art stamps them. */
const STAMPS = {
  // eyes by age: big and glossy, then plain, then wide and bright
  eye0: [['wwk', 'wkk', 'kkk', 'kkk'], { w: 'ffffff', k: INK }],
  eye1: [['wk', 'kk', 'kk'], { w: 'ffffff', k: INK }],
  eye2L: [['wwk', 'wkk', 'kkk'], { w: 'ffffff', k: INK }],
  eye2R: [['wwk', 'wkk', 'kkk'], { w: 'ffffff', k: INK }],
  shut0: [['...', '...', 'kkk', '...'], { k: INK }],
  shut1: [['..', 'kk', '..'], { k: INK }],
  shut2: [['...', 'kkk', '...'], { k: INK }],
  // heavy lids
  half0: [['...', 'kkk', 'wkk', 'kkk'], { w: 'ffffff', k: INK }],
  half1: [['..', 'kk', 'kk'], { k: INK }],
  half2: [['...', 'kkk', 'wkk'], { w: 'ffffff', k: INK }],
  cheek: [['pp'], { p: 'f08080' }],
  smile: [['k...k', '.kkk.'], { k: INK }],
  dot: [['k'], { k: INK }],
  moon: [['.yy', 'yy.', 'yy.', '.yy'], K],
  heart: [['.r.r.', 'rwrrr', 'rrrrr', '.rrr.', '..r..'], K],
  bigheart: [['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], K],
  goldheart: [['.y.y.', 'ywyyy', 'yyyyy', '.yyy.', '..y..'], K],
  houndnose: [['kkk', '.k.'], K],
  mini: [['r.r', 'rrr', '.r.'], K],
  crown: [['k..k..k', 'ykyyyky', 'yyyryyy', 'ooooooo'], K],
  flower: [['.p.', 'pyp', '.p.'], K],
  bow: [['r...r', 'rrrrr', 'r...r'], K],
  trim: [['yyyryyy'], K],
  dognose: [['kkk', '.k.'], K],
  tongue: [['pp'], K],
  llamamouth: [['k.k', '.k.', 'k.k'], K],
  catnose: [['ppp', '.k.', 'k.k'], K],
  stripes: [['k.k.k', 'k.k.k', '..k..'], { k: 'c87830' }],
  whisker: [['kkk', '...', 'kkk'], K],
  shades: [['kkkkkkkkkkkkk', 'kkwkkk.kkwkkk', 'kkkkk...kkkkk', '.kkk.....kkk.'], K],
  beak: [['yyy', '.o.'], K],
  loribeak: [['rrrr', '.rr.', '.o..'], K],
  fleck: [['k.k', '.k.'], { k: 'a8a0d0' }],
  chevron: [['k...k', '.k.k.', '..k..'], { k: '404c86' }],
  teeth: [['kkkkkkk', '.w...w.'], K],
  wreath: [['g.g.....g.g', '.ggg...ggg.', '..ggg.ggg..'], K],
};

/* Two flat tones per part, lit from the upper left. The alpha channel carries the part's number for the outline pass. */
const toneMaterial = (col, shade, id) => new THREE.ShaderMaterial({
  uniforms: {
    col: { value: new THREE.Color('#' + dye(col)) }, shade: { value: new THREE.Color('#' + dye(shade || col)) }, id: { value: id / 255 },
  },
  vertexShader: `varying vec3 n;
    void main(){ n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform vec3 col, shade; uniform float id; varying vec3 n;
    void main(){ gl_FragColor = vec4(dot(normalize(n), normalize(vec3(-.55, .6, .55))) > .12 ? col : shade, id); }`,
});

const stampTexture = ([rows, colours]) => {
  const w = rows[0].length, h = rows.length, data = new Uint8Array(w * h * 4);
  rows.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === '.') return;
    const k = 4 * ((h - 1 - j) * w + i), col = parseInt(colours[c], 16);
    data.set([col >> 16, col >> 8 & 255, col & 255, 255], k);
  }));
  const t = new THREE.DataTexture(data, w, h);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
};
const textures = new Map();
const stampMaterial = name => {
  const [rows, colours] = STAMPS[name], own = name === 'stripes' ? Object.fromEntries(Object.entries(colours).map(([k, c]) => [k, dye(c)])) : colours;
  const key = name + Object.values(own);
  if (!textures.has(key)) textures.set(key, stampTexture([rows, own]));
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: textures.get(key) } },
    vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    // part number 255: a detail, which gets no outline of its own
    fragmentShader: `uniform sampler2D map; varying vec2 v;
      void main(){ vec4 c = texture2D(map, v); if (c.a < .5) discard; gl_FragColor = vec4(c.rgb, 1.); }`,
  });
};

const SPHERE = new THREE.SphereGeometry(1, 14, 10);
const QUAD = new THREE.PlaneGeometry(1, 1);
const BOX = new THREE.BoxGeometry(1, 1, 1);

function builder(stage){
  const k = 1;                                       // every form is drawn at its own true size
  const X = x => (x - 16) * k, Y = y => (30 - y) * k;           // the 2D art's scaling about the feet
  const root = new THREE.Group(), stamps = [];
  let ids = 0;
  const mesh = (geometry, col, shade, parent, id) => {
    const m = new THREE.Mesh(geometry, toneMaterial(col, shade, id ?? ++ids % 250)); parent.add(m); return m;
  };
  const b = {
    root, stamps, k, X, Y, stage,
    group(x, y, z = 0, parent = root){
      const g = new THREE.Group(); g.position.set(X(x), Y(y), z * k);
      // children are given in model space, so undo the pivot for them
      const inner = new THREE.Group(); inner.position.copy(g.position).negate(); g.add(inner); g.inner = inner;
      parent.add(g); return g;
    },
    ball(cx, cy, cz, rx, ry, rz, col, shade, parent = root, id){
      const m = mesh(SPHERE, col, shade, parent, id);
      m.position.set(X(cx), Y(cy), cz * k); m.scale.set(rx * k, ry * k, rz * k);
      return m;
    },
    box(cx, cy, cz, w, h, d, col, shade, parent = root, id){
      const m = mesh(BOX, col, shade, parent, id);
      m.position.set(X(cx), Y(cy), cz * k); m.scale.set(w * k, h * k, d * k);
      return m;
    },
    /* A tapered rod from a to b, each [x, y, z, radius]. A radius near 0 makes a cone. */
    rod(a, c, col, shade, parent = root, id){
      const from = new THREE.Vector3(X(a[0]), Y(a[1]), a[2] * k), to = new THREE.Vector3(X(c[0]), Y(c[1]), c[2] * k);
      const way = to.clone().sub(from);
      const m = mesh(new THREE.CylinderGeometry(c[3] * k, a[3] * k, way.length(), 10), col, shade, parent, id);
      m.position.copy(from).addScaledVector(way, .5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
      return m;
    },
    /* A pixel detail held at a point on the model: it stays flat to the screen and snaps to whole pixels.
       facing: which way the surface there looks, so it goes when that turns away. null: seen from all round. */
    stamp(name, x, y, z, parent = root, facing = [0, 0, 1]){
      const rows = STAMPS[name][0];
      const anchor = new THREE.Object3D(); anchor.position.set(X(x), Y(y), z * k); parent.add(anchor);
      const quad = new THREE.Mesh(QUAD, stampMaterial(name));
      quad.scale.set(rows[0].length, rows.length, 1);
      const s = { name, anchor, quad, w: rows[0].length, h: rows.length, facing: facing && new THREE.Vector3(...facing).normalize() };
      stamps.push(s); return s;
    },
  };
  return b;
}

/* Eyes by age (see the stamps), each swapping to a closed line. */
function eyes(b, cx, y, gap, z, parent){
  return [-1, 1].map(side => {
    const facing = [side * .3, 0, 1], adult = b.stage === 2;
    return { open: b.stamp(adult ? (side < 0 ? 'eye2L' : 'eye2R') : 'eye' + b.stage, cx + side * gap, y, z, parent, facing),
      shut: b.stamp('shut' + b.stage, cx + side * gap, y, z, parent, facing),
      half: Object.assign(b.stamp('half' + b.stage, cx + side * gap, y, z, parent, facing), { hidden: true }) };
  });
}
function cheeks(b, cx, y, gap, z, parent){
  for (const side of [-1, 1]) b.stamp('cheek', cx + side * gap, y, z, parent, [side * .6, 0, 1]);
}
const sides = [-1, 1];
const GOLD = ['ffd942', 'e0a820'], RED = ['e8505c', 'b03848'], PINK = ['f8a0b8', 'd06888'], CREAM = ['fff0d0', 'd8c098'], WHITE = ['ffffff', 'c8c8d8'];
/* A string of rods through points [x, y, z, radius], rounded at the joints. */
function chain(b, points, col, shade, parent, id = 210){
  for (let i = 1; i < points.length; i++) b.rod(points[i - 1], points[i], col, shade, parent, id);
  for (const [x, y, z, r] of points.slice(1, -1)) b.ball(x, y, z, r, r, r, col, shade, parent, id);
}
/* A gold crown of radius r standing on (x, y, z). */
function crown(b, x, y, z, r, parent){
  b.rod([x, y, z, r], [x, y - 2.2, z, r * 1.08], ...GOLD, parent, 220);
  for (const [dx, dz] of [[-1, 0], [0, 1], [1, 0], [0, -1]])
    b.rod([x + dx * r * .85, y - 2, z + dz * r * .85, 1.5], [x + dx * r * 1.15, y - 5.5, z + dz * r * 1.1, .2], ...GOLD, parent, 220);
  b.ball(x, y - 1.2, z + r, 1.2, 1.2, 1, ...RED, parent);
}
/* A cloak hanging behind, from y top to y foot, with a gold hem. */
function cloak(b, x, top, foot, narrow, wide, z, col, shade, parent){
  b.rod([x, foot - 1.5, z, wide], [x, top, z + 1, narrow], col, shade, parent).scale.z = .25;
  b.rod([x, foot, z, wide + .2], [x, foot - 2.2, z, wide - .2], ...GOLD, parent).scale.z = .28;
}
/* A ring of fluff round a neck. */
function ruff(b, x, y, z, rx, rz, r, col, shade, parent, n = 11){
  for (let i = 0; i < n; i++){
    const a = i / n * Math.PI * 2;
    b.ball(x + Math.cos(a) * rx, y + Math.sin(a * 2) * .5, z + Math.sin(a) * rz, r, r, r, col, shade, parent, 205);
  }
}
/* Legs from the hip at y top to the floor, with an optional hoof. */
const HIDE = 230;
const legs = (b, at, top, r, col, shade, hoof) => at.map(([x, z]) => {
  const g = b.group(x, top, z);
  b.rod([x, 30, z, r], [x, top - 1, z, r * 1.15], col, shade, g.inner, HIDE);
  if (hoof) b.rod([x, 30, z, r * 1.25], [x, 28.3, z, r * 1.15], hoof, hoof, g.inner);
  return g;
});
/* Round paws that lift in turn. */
const paws = (b, at, y, rx, ry, rz, col, shade) => at.map(([x, z]) => {
  const g = b.group(x, y, z); b.ball(x, y, z, rx, ry, rz, col, shade, g.inner); return g;
});
/* A wing on a hinge. fold: swings back and forth like a moth's. Otherwise it flaps up and down. */
function wing(b, side, x, y, z, fold, draw){
  const g = b.group(x, y, z); draw(g.inner); return { g, side, fold };
}
const wingPair = (b, dx, y, z, draw, fold = false) => sides.map(side => wing(b, side, 16 + side * dx, y, z, fold, p => draw(p, side)));

/* A striped abdomen: each band follows the curve of the ball it goes round. */
function stripes(b, cy, rx, ry, rz, z, at, half, parent){
  const girth = y => rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2)) + .25;
  for (const y of at) b.rod([16, y + half, z, girth(y + half)], [16, y - half, z, girth(y - half)], INK, INK, parent, 255).scale.z = rz / rx + .03;
}

function bee(st){
  const b = builder(st), yellow = ['ffd942', 'e0a820'], light = ['ffe270', 'e0a820'], glass = ['e8f4ff', 'b8d0f0'];
  const body = b.group(16, 29), head = b.group(16, [22, 16, 9][st]);
  let wings, e;
  if (st === 0){
    wings = wingPair(b, 5, 23, -3, (p, s) => b.ball(16 + s * 8, 22, -3, 3, 2.4, 1, ...glass, p));
    b.ball(16, 25.5, -.5, 5.5, 4.5, 5, ...yellow, body.inner);
    stripes(b, 25.5, 5.5, 4.5, 5, -.5, [26.5], 1, body.inner);
    b.ball(16, 20, 1, 6.5, 5.5, 5.5, ...light, head.inner);
    for (const s of sides){
      b.rod([16 + s * 2, 15.5, 1, .6], [16 + s * 3.5, 13, 1, .6], INK, INK, head.inner, 255);
      b.stamp('mini', 16 + s * 4, 12.5, 2, head.inner, null);
    }
    e = eyes(b, 16, 20, 3, 7.5, head.inner);
    cheeks(b, 16, 23, 5, 6, head.inner);
  } else if (st === 1){
    wings = wingPair(b, 6, 18, -3, (p, s) => {
      b.ball(16 + s * 12.5, 13, -3.5, 7, 4.5, 1.2, ...glass, p);
      b.ball(16 + s * 10.5, 20, -3, 4.5, 3, 1.1, ...glass, p);
    });
    b.ball(16, 22.5, -.5, 7.5, 7.5, 6.5, ...yellow, body.inner);
    stripes(b, 22.5, 7.5, 7.5, 6.5, -.5, [21, 25.5], 1.1, body.inner);
    b.rod([16, 27, -5, 2.2], [16, 30, -11, .2], INK, INK, body.inner, 255);
    ruff(b, 16, 16.5, .5, 4.5, 4, 2, ...WHITE, body.inner, 9);
    b.ball(16, 11, 1.5, 7.5, 6.5, 6, ...light, head.inner);
    for (const s of sides){
      chain(b, [[16 + s * 3, 5.5, 1.5, .6], [16 + s * 5, 2, 1.5, .6], [16 + s * 7.5, 2.5, 1.5, .6]], INK, INK, head.inner, 255);
      b.stamp('heart', 16 + s * 9, 3, 2, head.inner, null);
    }
    e = eyes(b, 16, 11, 3.5, 8.5, head.inner);
    cheeks(b, 16, 14, 5.5, 7, head.inner);
  } else {
    wings = wingPair(b, 8, 10, -6, (p, s) => {
      b.ball(16 + s * 16, 2, -7, 10, 7, 1.4, ...glass, p);
      b.ball(16 + s * 21, -3, -6.6, 5, 4, 1.4, ...glass, p);
      b.ball(16 + s * 15, 13, -6, 8, 5, 1.3, ...glass, p);
      b.ball(16 + s * 12, 19, -5.5, 4.5, 3.5, 1.2, ...glass, p);
    });
    b.ball(16, 19, -1, 10, 10, 8, ...yellow, body.inner);
    stripes(b, 19, 10, 10, 8, -1, [17, 21.5, 26], 1.2, body.inner);
    b.rod([16, 25, -7, 3], [16, 31, -16, .2], INK, INK, body.inner, 255);
    ruff(b, 16, 10.5, .5, 7.5, 6.5, 2.7, ...WHITE, body.inner, 13);
    b.stamp('bigheart', 16, 15.5, 11, body.inner);
    for (const s of sides) b.ball(16 + s * 5, 15.5, 9.5, 2.2, 2, 1.8, 'ffe270', 'e0a820', body.inner);
    b.ball(16, 2, 2, 8, 7, 6.5, ...light, head.inner);
    for (const s of sides){
      chain(b, [[16 + s * 5, -3, 1, .7], [16 + s * 7, -7, 1, .7], [16 + s * 10, -8.5, 1, .7]], INK, INK, head.inner, 255);
      b.stamp('heart', 16 + s * 11.5, -9, 2, head.inner, null);
    }
    crown(b, 16, -3.5, 1.5, 4.5, head.inner);
    e = eyes(b, 16, .8, 3.8, 9.5, head.inner);
    cheeks(b, 16, 4, 6, 8, head.inner);
    b.stamp('smile', 16, 5, 10, head.inner);
  }
  return { b, head, body, eyes: e, wings, move: 'fly', buzz: true };
}

/* A saddle cloth hung flat down each flank, below the humps: narrow at the top, with a gold edge top and bottom. */
function saddle(b, x, top, foot, narrow, wide, z, out, parent){
  for (const face of [1, -1]){
    const at = z + face * out;
    b.rod([x, foot, at, wide], [x, top, at, narrow], ...RED, parent).scale.z = .16;
    b.box(x, foot, at, wide * 2 + .6, 1.8, 1.8, ...GOLD, parent);
    b.box(x, top, at, narrow * 2 + .4, 1.2, 1.8, ...GOLD, parent);
  }
}

function camel(st){
  const b = builder(st), hide = ['e8bc70', 'c09048'], face = ['f0c880', 'c09048'], muzzle = ['ffe8c0', 'd8b880'], leg = ['d8a860', 'b08040'], hair = ['a86c38', '8c5430'];
  let l, body, head, e, mid;
  const ears = (x, y, dx, r, h) => { for (const s of sides) b.ball(x + s * dx, y, 1.5, r, h, 1.2, ...hide, head.inner); };
  const nose = (x, y, z) => { for (const s of sides) b.stamp('dot', x + s * 2, y, z, head.inner); };
  if (st === 0){
    mid = 15;
    l = legs(b, [[12.5, 2], [16, -3], [18, 2], [21, -3]], 25.5, 1.1, ...hide);
    body = b.group(17, 24.5);
    b.ball(17, 24.5, 0, 6, 3.8, 4, ...hide, body.inner, HIDE);
    b.ball(19, 21.5, 0, 3.2, 2.8, 2.8, ...hide, body.inner);
    b.rod([13, 24, 0, 2.2], [11.5, 20, 1, 2], ...hide);
    head = b.group(11, 21, 1);
    ears(11, 14, 5, 1.6, 1.8);
    b.ball(11, 18, 1.5, 5.5, 5, 4.8, ...face, head.inner);
    b.ball(10.3, 21, 4, 3.5, 2.4, 3, ...muzzle, head.inner);
    nose(10.3, 20.5, 8);
    e = eyes(b, 11, 17, 2.8, 7.5, head.inner);
  } else if (st === 1){
    mid = 17;
    l = legs(b, [[12, 2.5], [18, -4], [22, 2.5], [27, -4]], 22, 1.4, ...hide, hair[1]);
    body = b.group(19, 21);
    b.ball(19, 20.5, -1, 9, 4.8, 5, ...hide, body.inner, HIDE);
    b.ball(21, 15.5, -1, 5, 6, 4, ...hide, body.inner);
    saddle(b, 21, 17.5, 23, 2.8, 3.8, -1, 5.6, body.inner);
    chain(b, [[27, 19, -1, 1.1], [30, 22, -1, .9], [30, 25, -1, .9]], ...leg, body.inner);
    b.ball(30, 26, -1, 1.7, 2.2, 1.7, ...hair, body.inner);
    b.rod([13, 21, 0, 3], [8.5, 9, 1.5, 2.3], ...hide);
    for (const [x, y] of [[13.5, 17], [12.3, 13.8], [11.2, 10.5]]) b.ball(x, y, 0, 1.8, 2.2, 1.8, ...hair, undefined, 206);
    head = b.group(9, 12, 1.5);
    ears(8, 3.5, 5, 1.4, 3);
    b.ball(8, 8.5, 2, 5.2, 5.2, 4.8, ...face, head.inner);
    b.ball(7, 12, 5, 4.2, 2.8, 3.5, ...muzzle, head.inner);
    nose(7, 11.3, 9.5);
    e = eyes(b, 8, 6.5, 3, 7.8, head.inner);
    b.stamp('flower', 12.5, 3.5, 4, head.inner, null);
  } else {
    mid = 18;
    l = legs(b, [[9.5, 3], [17, -5], [27, 3], [33, -5]], 17, 2, ...hide, hair[1]);
    body = b.group(21, 15);
    b.ball(21, 15.5, -1, 14, 6.5, 7, ...hide, body.inner, HIDE);
    for (const x of [16.5, 28]) b.ball(x, 9, -1, 5.5, 7, 5, ...hide, body.inner);
    saddle(b, 22.5, 12, 21, 4.3, 5.8, -1, 7.4, body.inner);
    for (const face of [1, -1]) for (const x of [18.5, 22.5, 26.5]) b.ball(x, 23.5, -1 + face * 7.6, 1.2, 1.8, 1.1, ...GOLD, body.inner);
    chain(b, [[33, 12, -1, 1.6], [37, 16, -1, 1.3], [37.5, 21, -1, 1.2]], ...leg, body.inner);
    b.ball(37.5, 23.5, -1, 2.6, 3.6, 2.6, ...hair, body.inner);
    b.rod([11, 16, 0, 5], [5, 0, 1.5, 3.4], ...hide);
    for (const [x, y] of [[13.5, 10], [12, 6.5], [10.5, 3], [9.5, -.5]]) b.ball(x, y, -.5, 2.8, 3, 2.8, ...hair, undefined, 206);
    head = b.group(6, 2, 1.5);
    ears(4.5, -5, 6.5, 1.6, 3.6);
    b.ball(4.5, 0, 2, 6.5, 6, 5.5, ...face, head.inner);
    b.ball(3, 4, 5.5, 5, 3.4, 4, ...muzzle, head.inner);
    b.rod([4, 6, 5, 3], [5, 12.5, 6, .3], ...hair, head.inner);                        // the king's beard
    nose(3, 3, 10.5);
    crown(b, 4.5, -5, 2, 4, head.inner);
    e = eyes(b, 4.5, -1.5, 3.5, 9, head.inner);
  }
  return { b, head, body, legs: l, eyes: e, kind: 'lead', mid };
}

function dog(st){
  return st === 0 ? puppy() : hound(st);
}

/* Kalboo: round, big-headed, sat on two paws. */
function puppy(){
  const b = builder(0), coat = ['fff0d0', 'd8c098'], back = ['f8c880', 'd89858'], ear = ['e8a860', 'b87840'];
  const body = b.group(16, 29), tail = b.group(20, 26, -4), head = b.group(16, 24, 1);
  b.rod([19, 27, -3, 1.2], [23, 24, -4, 1], ...back, tail.inner);
  b.ball(16, 26.5, -1, 5, 3.5, 4, ...back, body.inner);
  const feet = paws(b, [[12.5, 3], [19.5, 3]], 29, 2.3, 1.6, 2.3, ...CREAM);
  for (const s of sides) b.ball(16 + s * 7, 22, 1, 2.3, 4, 2.5, ...ear, head.inner);
  b.ball(16, 20.5, 1, 7, 6, 5.5, ...coat, head.inner);
  b.ball(16, 23.5, 5.5, 3.5, 2.5, 3.3, 'ffffff', 'fff0d0', head.inner);
  b.stamp('dognose', 16, 22.5, 10, head.inner);
  const e = eyes(b, 16, 20, 3.2, 8, head.inner);
  cheeks(b, 16, 23, 5.5, 6, head.inner);
  return { b, head, body, feet, tails: [tail], eyes: e, move: 'hop' };
}

/* Grown up: a saluki, the Arabian hunting hound, from the written breed standard. Long narrow head with little stop,
   long silky ears close to the skull, a deep chest rising sharply to a narrow waist, long legs with angled hocks, and a
   low-set curving tail feathered underneath. The young one is the same dog, smaller, with less feathering. */
function hound(st){
  const b = builder(st), coat = ['fff0d0', 'd8c098'], silk = ['ffffff', 'fff0d0'], tan = ['e8a860', 'b87840'], pale = ['f8c880', 'd89858'];
  const f = st === 2 ? .9 : .7, h = st === 2 ? 1.08 : .98;              // body size, and the young one's bigger head for it
  // the grown dog's coordinates, shrunk about its feet; the head shrinks a little less, about the top of the neck
  const at = ([x, y, z, r]) => [22 + (x - 22) * f, 30 + (y - 30) * f, z * f, r * f];
  const hx = 22 + (9 - 22) * f, hy = 30 - 34.5 * f;
  const up = ([x, y, z, r]) => [hx + (x - 11) * h, hy + (y + 1) * h, z * h, r * h];
  const ball = (p, rx, ry, rz, col, parent, id, place = at, k = f) => { const [x, y, z] = place([...p, 0]); b.ball(x, y, z, rx * k, ry * k, rz * k, ...col, parent, id); };
  const run = (points, col, parent, id = HIDE, place = at) => chain(b, points.map(place), ...col, parent, id);

  const leg = (hip, joints, z) => {
    const [x, y] = at([...hip, z, 0]);
    const g = b.group(x, y, z * f), far = z < 0;                                  // its own outline, so crossing legs stay apart
    const id = far ? 214 : HIDE;
    run(joints.slice(0, 2), [coat[0], coat[0]], g.inner);                          // the thigh is one piece with the body, unshaded
    run(joints.slice(1, -1), coat, g.inner, id);
    run(joints.slice(-2), silk, g.inner, id);
    const [px, py, pz] = joints.at(-1);
    ball([px - 1, py, pz], 2.6, 1.5, 2.1, silk, g.inner, far ? 215 : 201);        // long hare-like paws
    return g;
  };
  const fore = z => leg([15.5, 16], [[16, 14, z, 2.8], [15, 21.5, z, 1.9], [14.8, 29, z, 1.65]], z);
  const hind = z => leg([29.5, 14], [[29.5, 13, z, 3.8], [28.6, 19.5, z, 2.6], [31.8, 23.8, z, 1.8], [31.2, 29, z, 1.65]], z);
  const l = [fore(3.4), hind(-3.6), hind(3.4), fore(-3.6)];          // alternate legs swing opposite ways

  const body = b.group(at([22, 13, 0, 0])[0], at([22, 13, 0, 0])[1]);
  ball([17.5, 14, -.3], 5.6, 6.4, 4.6, coat, body.inner, HIDE);                  // deep chest
  run([[18, 13, -.5, 4.6], [24, 12.3, -.5, 2.9], [29, 13, -.5, 3.6]], coat, body.inner);   // the waist, tucked up
  ball([29.8, 13.2, -.5], 4.2, 4.2, 4.2, coat, body.inner, HIDE);
  ball([14.6, 16, 2.6], 2.6, 4.6, 2.2, silk, body.inner, HIDE);
  run([[19, 9.8, 0, 3], [25, 10.6, .5, 2.6], [30, 11, .5, 3.6]], pale, body.inner);
  ball([30.5, 12.5, 2], 3.2, 3.6, 2.6, pale, body.inner, HIDE);

  const [tx, ty] = at([33, 12, -.5, 0]), tail = b.group(tx, ty, -.5 * f);
  const curve = [[32.5, 11, -.5, 1.6], [36.5, 13, -.5, 1.3], [40.5, 12, -.5, 1.1], [43.5, 8.5, -.5, 1], [44, 5, -.5, .8]];
  run(curve, pale, tail.inner);                                              // no line where it leaves the rump
  const full = st === 2 ? 1 : .7;
  run([[37, 15.5, -1.2, 1.4 * full], [41, 15.5, -1.2, 2.8 * full], [44.5, 12, -1.2, 3 * full], [46.5, 7.5, -1.2, 2.3 * full], [46.5, 3.5, -1.2, 1]], silk, tail.inner, 202);
  const neck = b.group(22, 30, 0).inner;
  run([[17, 12, 0, 4.4], [13.4, 5, .5, 2.5], [10, -4, .8, 2.4]], coat, neck);
  run([[14.8, 12, 3, 2], [12.6, 5, 2.4, 1.3]], silk, neck);
  // the collar, high on the long neck
  b.rod(at([13, 3.6, .5, 3.4]), at([12.4, 1.4, .6, 3.3]), ...(st === 2 ? GOLD : RED), neck);

  // the head is turned three-quarters (see yaw), so the long muzzle reads: a narrow skull, the muzzle coming
  // straight forward to a black nose, a mouth line under it, and a long silky ear each side
  const head = b.group(hx, hy + 3 * h, 1);
  ball([11, -2.5, 1], 4.8, 4.6, 4.2, coat, head.inner, 210, up, h);
  run([[11, -.6, 3, 3], [11, .8, 7, 2.2], [11, 2, 10.5, 1.6]], silk, head.inner, 210, up);
  run([[11, 1.6, 2.5, 2.2], [11, 2.8, 6, 1.4], [11, 3.4, 9.5, 1]], coat, head.inner, 212, up);   // lower jaw: its edge draws the mouth
  run([[11, -6, 3.6, 1], [11, -1, 5, 1.2]], silk, head.inner, 210, up);                  // the white blaze
  ball([11, 1.7, 11.6], 1.5, 1.35, 1.4, [INK, INK], head.inner, 255, up, h);
  for (const s of sides){
    const x = 11 + s * 5.4;
    // long ears, set well back so they hang down the neck and not under the chin
    run([[11 + s * 3.2, -5.6, -1, 1.6], [x, -3.5, -3.5, 2.2], [x, 2, -4, 2.5], [x - s * .5, 7, -4, 1.3]], tan, head.inner, 206 + s, up);
  }
  const [ex, ey] = up([11, -2.4, 0, 0]);
  const e = eyes(b, ex, ey, 3.1 * h, 7, head.inner);
  if (st === 2){ const [x, y] = up([11, -6.8, 0, 0]); crown(b, x, y, 1, 2.6, head.inner); }
  // asleep it is a different shape altogether: curled round, chin on the ground, the tail wrapped round to its nose
  const curl = b.group(22, 30, 0), c = curl.inner;
  run([[14, 23, -2, 5.5], [21, 19.5, -3, 7], [28, 21, -2, 7]], coat, c);                       // the rounded back
  run([[15, 19.5, 1, 2.6], [21, 15.5, 1, 3], [28, 16.5, 1, 3]], pale, c);
  ball([29, 23, 3], 6.4, 6, 4.5, coat, c, 216);                                               // the folded haunch
  ball([28, 21, 5.5], 3.6, 3, 2.6, pale, c, 216);
  ball([24, 28.6, 7], 3.4, 1.5, 2, silk, c, 215);                                             // a hind paw poking out
  run([[35, 23, 1, 1.6], [34, 28, 5, 1.7], [28, 29.2, 7, 1.7]], pale, c, 218);
  run([[34, 28.5, 5, 1.6], [29, 29, 8, 2.2], [27, 29.4, 8, 1.1]], tan, c, 217);             // the plume, along the front
  ball([12, 22.5, 9], 5, 4.8, 4, coat, c, 210);                                             // the head, laid down
  run([[13.5, 23.5, 11, 3], [17.5, 26, 12, 2.2], [21, 27.2, 12.5, 1.7]], silk, c, 210);
  ball([22.6, 26.6, 14.5], 2.1, 1.8, 1.8, [INK, INK], c, 255);
  run([[10, 19, 10, 1.8], [6.8, 22, 10.5, 2.3], [6, 26, 10.5, 2.2], [7, 29, 10.5, 1.2]], tan, c, 207);             // an ear draped beside it
  const [sx, sy] = at([14, 22.5, 0, 0]);
  b.stamp('shut' + st, sx, sy, 17 * f, c, null);
  if (st === 2){ const [x, y] = at([12, 18.5, 0, 0]); crown(b, x, y, 9 * f, 2.4, c); }
  curl.visible = false;
  return { b, head, body, curl, legs: l, tails: [tail], eyes: e, kind: 'lead', yaw: .75, mid: st === 2 ? 23 : 22.5 };
}

function llama(st){
  const b = builder(st), wool = ['faf0d4', 'd0c4a0'], face = ['fff8e4', 'd8ccac'], muzzle = ['e8c8a0', 'c8a880'], leg = ['e8dcc0', 'c0b090'];
  let l, body, head, e, mid;
  const fleece = list => { for (const [x, y, z, r] of list) b.ball(x, y, z, r, r * .85, r * .9, ...wool, body.inner, 200); };
  const ears = (x, y0, y1, r) => { for (const s of sides) b.rod([x + s * 3.5, y0, 1, r], [x + s * 4.3, y1, 1, .3], ...wool, head.inner); };
  const snout = (x, y, rx, ry, z) => { b.ball(x, y, 5, rx, ry, 3, ...muzzle, head.inner); b.stamp('llamamouth', x, y, z, head.inner); };
  if (st === 0){
    mid = 15;
    l = legs(b, [[13, 2], [16, -3], [18.5, 2], [21, -3]], 26, 1.1, ...leg);
    body = b.group(17, 24.5);
    fleece([[18.5, 24, -.5, 4.5], [15, 24.5, 0, 3.8], [21, 23, -1, 3]]);
    b.rod([14, 24, 0, 2.6], [12.5, 20, 1, 2.4], ...wool);
    head = b.group(12, 22, 1);
    ears(12, 15, 11, 1.4);
    b.ball(12, 18, 1.5, 5.5, 5, 4.8, ...face, head.inner);
    for (const [x, y] of [[10.5, 13.5], [13.5, 13.5], [12, 12.5]]) b.ball(x, y, 2, 2, 2, 2, ...wool, head.inner, 200);
    snout(12, 20.5, 3.2, 2.3, 8.8);
    e = eyes(b, 12, 17, 2.8, 7.5, head.inner);
    cheeks(b, 12, 20, 4.5, 5.8, head.inner);
  } else if (st === 1){
    mid = 17;
    l = legs(b, [[13, 2.5], [17, -4], [23, 2.5], [27, -4]], 22.5, 1.4, ...leg, 'a8a0b0');
    body = b.group(20, 22);
    fleece([[20, 21, -1, 6], [25, 20, -1.5, 5], [27, 22.5, -1, 3.5], [16, 22, 0, 5.2]]);
    b.rod([22, 18, -7, 3], [22, 18, 5.5, 3], '60c070', '388858', body.inner);                  // the bedroll, for the road
    b.ball(22, 18, 5.5, 2, 2, 1.2, ...GOLD, body.inner);
    b.box(24, 22.5, 5, 4.5, 5, 2.5, 'a86c38', '8c5430', body.inner);
    b.rod([14, 22.5, 0, 3.6], [11.5, 9, 1, 2.8], ...wool);
    head = b.group(11, 13, 1);
    ears(10.5, 5, -1, 1.7);
    b.ball(10.5, 8, 1.5, 5.8, 5.8, 5, ...face, head.inner);
    snout(10.5, 11, 3.8, 2.8, 9);
    e = eyes(b, 10.5, 6.5, 3, 7.8, head.inner);
    cheeks(b, 10.5, 9.5, 4.8, 6, head.inner);
    b.ball(12, 16.5, .5, 4.8, 1.8, 4.8, ...RED);
    chain(b, [[15, 16.5, 3, 1.5], [21, 14, 4, 1.4], [26, 15, 4, 1.2]], ...RED);                   // the scarf, flying
  } else {
    mid = 17;
    l = legs(b, [[10, 4], [16, -5], [26, 4], [32, -5]], 20, 2, ...leg, '7870a0');
    body = b.group(21, 18);
    fleece([[20, 18, -1, 9], [28, 17, -2, 7.5], [33, 19, -1, 5], [13, 19, 0, 7], [23, 12, -1.5, 6], [26, 23, -1, 5], [17, 23, 0, 5]]);
    b.rod([22.5, 21, -1, 9.5], [22.5, 11, -1, 7], 'a878d8', '8058b0', body.inner).scale.z = 1.15;
    b.rod([22.5, 23.2, -1, 9.8], [22.5, 21, -1, 9.6], ...GOLD, body.inner).scale.z = 1.15;
    for (const x of [15, 22.5, 30]) b.ball(x, 25, 9.5, 1.3, 2.2, 1.3, ...RED, body.inner);
    for (const [x, y, r] of [[13, 16, 5.5], [11, 11.5, 4.8], [9.5, 7, 4.4], [9, 3, 4]]) b.ball(x, y, .5, r, r, r, ...wool, undefined, 207);
    head = b.group(8, 6, 1);
    ears(7.5, -5.5, -11, 2);
    for (const s of sides) b.ball(7.5 + s * 6.5, -1, 1.5, 1.2, 2.8, 1.2, ...RED, head.inner);        // tassels at the ears
    b.ball(7.5, -1.5, 1.5, 6.5, 6.2, 5.5, ...face, head.inner);
    for (const [x, y, r] of [[5, -7, 2.8], [10, -7, 2.8], [7.5, -9, 3]]) b.ball(x, y, 2, r, r, r, ...wool, head.inner, 200);
    snout(7.5, 2, 4.4, 3.2, 9.8);
    b.rod([7.5, 4, 5, 3.4], [7, 13, 7, .5], ...wool, head.inner);                                   // a long beard
    e = eyes(b, 7.5, -3, 3.5, 8.8, head.inner);
    b.ball(10.5, 10.5, .5, 5.8, 2.2, 5.8, ...RED);
    chain(b, [[15, 10.5, 3, 2], [24, 6, 4, 1.8], [33, 8, 4, 1.6], [39, 5, 4, 1.2]], ...RED);
    b.stamp('trim', 7.5, -5.8, 9, head.inner);
  }
  return { b, head, body, legs: l, eyes: e, kind: 'lead', mid };
}

function caterpillar(){
  const b = builder(0), col = 'b8a8f0', sh = '8c7cc8';
  const segs = [[22.5, 28, -5.5, 2.2], [19.5, 27.3, -3, 2.7], [16, 26.5, -1, 3.3]].map(([x, y, z, r]) => {
    const g = b.group(x, 30, z); b.ball(x, y, z, r, r, r, col, sh, g.inner); return g;
  });
  const head = b.group(12, 28, 2);
  b.ball(12, 23.5, 2, 6, 5.8, 5.5, 'ccc0fa', '9c8cd8', head.inner);
  b.rod([12, 18.5, 2, .7], [12, 15.5, 2, .7], INK, INK, head.inner, 255);
  b.stamp('moon', 12, 14.5, 2.5, head.inner, null);
  const e = eyes(b, 12, 22.5, 2.8, 8, head.inner);
  cheeks(b, 12, 25.5, 4.8, 6, head.inner);
  return { b, head, segs, eyes: e, kind: 'crawl', mid: 16 };
}

function moth(st){
  if (st === 0) return caterpillar();
  const b = builder(st), blue = ['7088d8', '5060a8'], lilac = ['a8a0f0', '7870c0'], moon = ['ffe890', 'e0c050'], fur = ['ece8fa', 'b8b0d8'];
  const body = b.group(16, 29), head = b.group(16, [0, 17, 9][st]);
  const both = (draw, z, depth) => { for (const face of [1, -1]) draw(z + face * depth, face); };
  let wings, e;
  if (st === 1){
    wings = wingPair(b, 3, 19, -2, (p, s) => {
      b.ball(16 + s * 10, 15, -2.5, 7, 6.5, 1.6, ...blue, p);
      b.ball(16 + s * 8, 23.5, -2, 4.8, 4.8, 1.5, ...lilac, p);
      both((z, f) => b.stamp('moon', 16 + s * 11, 14.5, z + f, p, [0, 0, f]), -2.5, 1.2);
    }, true);
    b.ball(16, 21, 0, 3.8, 7.5, 3.5, ...fur, body.inner);
    b.ball(16, 11.5, .5, 6, 5.5, 5, 'f8f4ff', 'c0b8e0', head.inner);
    for (const s of sides){
      b.rod([16 + s * 2, 7, .5, .6], [16 + s * 6, 2.5, .5, .6], INK, INK, head.inner, 255);
      b.ball(16 + s * 6, 2.5, 1.5, 1.9, 1.9, 1.9, ...moon, head.inner);
    }
    e = eyes(b, 16, 10.5, 3, 6.8, head.inner);
    cheeks(b, 16, 14, 4.8, 5, head.inner);
  } else {
    b.ball(16, 3, -10, 9.5, 9.5, 1, ...moon);                                             // the full moon behind it
    wings = wingPair(b, 4, 15, -4, (p, s) => {
      b.ball(16 + s * 15, 5, -4.5, 11, 10, 1.8, ...blue, p);
      b.ball(16 + s * 21, -2, -4.2, 6, 6, 1.8, ...blue, p);
      b.ball(16 + s * 12, 20, -4, 7.5, 7, 1.6, ...lilac, p);
      chain(b, [[16 + s * 14, 25, -4, 2], [16 + s * 18, 29, -4, 1.4], [16 + s * 22, 28, -4, .8]], ...lilac, p);
      both((z, f) => {
        b.ball(16 + s * 17, 4, z, 4.5, 4.5, .9, ...moon, p);
        b.ball(16 + s * 12, 20, z, 2.8, 2.8, .9, ...moon, p);
        for (const [x, y] of [[9, -1], [22, 11], [23, -4]]) b.stamp('dot', 16 + s * x, y, z + f * 1.4, p, [0, 0, f]);
      }, -4.3, 1.5);
    }, true);
    b.ball(16, 20, 0, 4.5, 10, 4, ...fur, body.inner);
    for (const [y, r] of [[21, 4.4], [24.5, 3.9]]) b.rod([16, y + .7, 0, r], [16, y - .7, 0, r + .2], ...lilac, body.inner);
    ruff(b, 16, 11.5, .5, 5, 4.5, 3, ...WHITE, body.inner, 11);
    b.ball(16, 4, 1, 7, 6.5, 6, 'f8f4ff', 'c0b8e0', head.inner);
    for (const s of sides){                                                              // feathered antennae
      chain(b, [[16 + s * 2.5, -1, 1, .8], [16 + s * 6, -7, 1, .8], [16 + s * 12, -9, 1, .7]], INK, INK, head.inner, 255);
      for (const [x, y] of [[4.5, -5], [7.5, -8], [10, -9]]) b.rod([16 + s * x, y, 1, .8], [16 + s * (x + 2), y + 3, 1, .4], ...moon, head.inner);
      b.ball(16 + s * 12.5, -9, 1.5, 2, 2, 2, ...moon, head.inner);
    }
    b.stamp('moon', 16, -.5, 8, head.inner);
    e = eyes(b, 16, 3.5, 3.8, 8.5, head.inner);
    cheeks(b, 16, 7, 5.5, 6.5, head.inner);
  }
  return { b, head, body, eyes: e, wings, move: 'fly' };
}

function cat(st){
  const b = builder(st), fur = ['f8a850', 'c87830'], light = ['fcb460', 'd08838'], stripe = ['f09840', 'c87830'], cream = ['fff0d8', 'd8c0a0'];
  const body = b.group(16, 29), head = b.group(16, [24, 17, 9][st], 1);
  const ears = (base, tip, dx, out, r, cx = 16, on = head.inner) => { for (const s of sides){
    b.rod([cx + s * dx, base, 1, r], [cx + s * out, tip, 1, .2], ...fur, on);
    b.rod([cx + s * dx, base - 1, 1 + r, r * .45], [cx + s * (out - .8), tip + 2.5, 1 + r * .7, .2], 'f8a0b8', 'f8a0b8', on, 255);
  } };
  const whiskers = (y, dx, z, cx = 16, on = head.inner) => { for (const s of sides) b.stamp('whisker', cx + s * dx, y, z, on, [s * .4, 0, 1]); };
  /* A tail in segments, each turning on the one before it, so that it can wave and curl by itself. */
  const waggy = (points, parent, tip) => {
    const segs = [];
    let on = parent;
    for (let i = 1; i < points.length; i++){
      const [x, y, z] = points[i - 1], g = b.group(x, y, z, on);
      b.rod(points[i - 1], points[i], ...(i % 2 ? stripe : fur), g.inner, 222);
      const [nx, ny, nz, r] = points[i];
      b.ball(nx, ny, nz, r, r, r, ...(i % 2 ? stripe : fur), g.inner, 222);
      if (tip && i === points.length - 1) b.ball(nx, ny, nz, tip, tip, tip, ...cream, g.inner, 223);
      segs.push(g); on = g.inner;
    }
    return segs;
  };
  let feet, e = [], chains;
  if (st === 0){
    chains = [waggy([[20, 27, -3, 1], [23.5, 25, -4, .9], [23, 22, -4, .8]], body.inner)];
    b.ball(16, 26.5, -1, 5, 3.6, 4, ...fur, body.inner);
    feet = paws(b, [[13, 3], [19, 3]], 29.2, 2, 1.4, 2.2, ...cream);
    ears(17.5, 12.5, 4.5, 6.5, 2.6);
    b.ball(16, 20.5, 1, 7.2, 6, 5.5, ...light, head.inner);
    b.stamp('catnose', 16, 23.5, 7.5, head.inner);
    e = eyes(b, 16, 20, 3.2, 7.5, head.inner);
    cheeks(b, 16, 23.5, 5, 6, head.inner);
  } else if (st === 1){
    chains = [waggy([[21, 27, -4, 1.3], [25.5, 27, -5, 1.2], [28.5, 23, -5, 1.2], [28.5, 18, -5, 1.1], [26.5, 14.5, -5, 1.1], [27.5, 11.5, -5, 1.1]], b.root, 1.5)];
    b.ball(16, 23, -1.5, 6.8, 7, 5.5, ...fur, body.inner);
    b.ball(16, 22.5, 2.5, 3.8, 5, 2.8, ...cream, body.inner, 255);
    for (const s of sides) b.rod([16 + s * 3, 29, 3.5, 1.7], [16 + s * 3, 22, 2.5, 1.9], ...fur, body.inner);
    feet = paws(b, [[12.5, 4.5], [19.5, 4.5]], 29, 2.6, 1.8, 2.8, ...cream);
    ears(7, -.5, 5.5, 9, 3.6);
    b.ball(16, 11, 1, 8.2, 6.8, 6, ...light, head.inner);
    for (const s of sides) b.rod([16 + s * 6, 13, 2, 3], [16 + s * 11.5, 15, 2, .2], ...light, head.inner);
    b.stamp('stripes', 16, 6, 7.5, head.inner);
    b.stamp('catnose', 16, 14, 8.5, head.inner);
    whiskers(14.5, 6.3, 7.5);
    b.stamp('bow', 16, 18.5, 8, body.inner);
    e = eyes(b, 16, 10.5, 3.8, 8.3, head.inner);
    cheeks(b, 16, 14, 6, 6.5, head.inner);
  } else {
    chains = [waggy([[23, 27, -6, 1.9], [29, 27.5, -7, 1.8], [33, 24, -7, 1.7], [34.5, 18, -7, 1.7], [33, 12, -7, 1.6], [32, 7, -7, 1.6], [34.5, 3, -7, 1.5]], b.root, 2.4)];
    cloak(b, 16, 9, 30, 9, 16, -8, 'a878d8', '8058b0', body.inner);
    b.ball(16, 20.5, -2, 9, 9.5, 7, ...fur, body.inner);
    for (const s of sides){
      b.ball(16 + s * 8, 24.5, -1, 4.5, 5.5, 5.5, ...fur, body.inner);
      b.rod([16 + s * 5, 29, 5, 2.8], [16 + s * 4.5, 18, 3, 3.2], ...fur, body.inner);
    }
    feet = paws(b, [[10.5, 7], [21.5, 7]], 28.6, 3.8, 2.3, 3.6, ...cream);
    ruff(b, 16, 9, 0, 9.5, 6, 3.6, ...cream, body.inner, 13);
    for (const [x, y, r] of [[13, 14, 3.6], [19, 14, 3.6], [16, 17, 3.2]]) b.ball(x, y, 4.5, r, r, 2.5, ...cream, body.inner, 205);
    b.rod([16, 18, 5.5, 3], [16, 23, 6.5, .4], ...GOLD, body.inner);                        // the medallion
    b.ball(16, 20.5, 8, 2.2, 2.2, 1.4, ...GOLD, body.inner);
    ears(-1, -9, 6, 10.5, 4);
    b.ball(16, 3, 1.5, 9, 7.5, 6.5, ...light, head.inner);
    for (const s of sides) for (const dy of [0, 3]) b.rod([16 + s * 7, 4 + dy, 2, 2.6], [16 + s * 14, 3 + dy * 2, 1, .2], ...light, head.inner);
    b.stamp('catnose', 16, 7, 10, head.inner);
    whiskers(7.5, 7.5, 9.5);
    b.stamp('shades', 16, 2.5, 10, head.inner);
    crown(b, 16, -3.5, 1.5, 3.8, head.inner);
  }
  return { b, head, body, feet, eyes: e, move: 'hop', chains, stage: st, walk: walker() };

  /* Walking, it is on all fours: side on and heading left, its face turned to us, its tail up. */
  function walker(){
    const g = b.group(16, 30), on = g.inner, face = b.group([12, 11, 10][st], [21, 15, 10][st], 4, on), h = face.inner;
    const leg = (x, hip, z, r) => {
      const l = b.group(x, hip, z, on), id = z < 0 ? 214 : HIDE;
      b.rod([x, hip - 1, z, r * 1.35], [x, hip + (29 - hip) * .45, z, r], fur[0], fur[0], l.inner);
      b.rod([x, hip + (29 - hip) * .45, z, r], [x, 29, z, r], ...fur, l.inner, id);
      b.ball(x - .6, 29, z, r * 1.35, r * .8, r * 1.2, ...cream, l.inner, z < 0 ? 215 : 201);
      return l;
    };
    const legs = spots => spots.map(([x, hip, z, r]) => leg(x, hip, z, r));
    const eye = (cx, y, gap, z) => { for (const s of eyes(b, cx, y, gap, z, h)) s.shut.hidden = true; };
    let l, tail;
    if (st === 0){
      l = legs([[12.5, 26, 2.5, 1.2], [15, 26, -2.5, 1.2], [19, 26, 2.5, 1.2], [21.5, 26, -2.5, 1.2]]);
      chain(b, [[13.5, 25, -.5, 3.4], [20, 25, -.5, 3.3]], ...fur, on, HIDE);
      tail = waggy([[21.5, 24, -1, 1], [24, 22, -1, .9], [24, 18.5, -1, .9]], on);
      ears(18, 13, 4, 6, 2.4, 12, h);
      b.ball(12, 21, 4, 6.4, 5.4, 5, ...light, h);
      b.stamp('catnose', 12, 23.5, 10, h);
      eye(12, 20.5, 2.9, 10);
    } else if (st === 1){
      l = legs([[13, 23, 3, 1.6], [16, 23, -3, 1.6], [24, 23, 3, 1.6], [27, 23, -3, 1.6]]);
      chain(b, [[14, 22, -.5, 4.6], [20, 22.5, -.5, 4], [26, 22, -.5, 4.3]], ...fur, on, HIDE);
      b.ball(13, 23, 0, 3, 4, 5, ...cream, on, 255);
      tail = waggy([[28, 20, -1, 1.3], [31.5, 18, -1, 1.2], [32.5, 14, -1, 1.1], [31.5, 10, -1, 1.1], [31.5, 6.5, -1, 1.1], [34, 4.5, -1, 1.1]], on, 1.5);
      ears(11, 4, 5, 8, 3.2, 11, h);
      b.ball(11, 14.5, 4, 7.8, 6.4, 5.6, ...light, h);
      for (const s of sides) b.rod([11 + s * 5.6, 16.5, 5, 2.8], [11 + s * 10.8, 18.5, 5, .2], ...light, h);
      b.stamp('stripes', 11, 10, 11, h);
      b.stamp('catnose', 11, 17.5, 11, h);
      whiskers(18, 6, 10.5, 11, h);
      eye(11, 14, 3.6, 11);
      b.rod([13.6, 21.5, 0, 4.4], [12.4, 19.8, .5, 4.2], ...RED, on, 226);
    } else {
      l = legs([[14, 22, 4.5, 2.4], [18, 22, -4.5, 2.4], [28, 22, 4.5, 2.4], [32, 22, -4.5, 2.4]]);
      chain(b, [[16, 19.5, -.5, 7], [23, 20, -.5, 6], [30, 19.5, -.5, 6.5]], ...fur, on, HIDE);
      tail = waggy([[34, 16, -1, 1.9], [37.5, 14, -1, 1.8], [38.5, 9, -1, 1.7], [37, 4, -1, 1.6], [37, -1, -1, 1.6], [39, -4, -1, 1.5]], on, 2.4);
      // the royal cape, over its back and down behind, hemmed in gold
      chain(b, [[19, 15.5, 1, 5.2], [26, 15.5, 1, 5.6], [32, 17, 1, 5]], 'a878d8', '8058b0', on, 224);
      b.rod([32, 16, 2, 4], [35.5, 24.5, 2, 3.6], 'a878d8', '8058b0', on, 224);
      for (const z of [6, -6]) chain(b, [[18, 19.5, z, 1.1], [27, 20.5, z * 1.1, 1.1], [32, 22, z, 1.1], [35.5, 25.5, z * .8, 1.6]], ...GOLD, on, 225);
      for (const [x, y, r] of [[13.5, 18, 4.6], [17, 16.5, 4], [15.5, 21.5, 3.8]]) b.ball(x, y, 0, r, r, 8, ...cream, on, 205);
      b.ball(9.5, 22, 0, 2.2, 2.2, 8.6, ...GOLD, on);
      ears(3, -5, 5.5, 9.5, 3.6, 10, h);
      b.ball(10, 8, 4, 8.6, 7, 6, ...light, h);
      for (const s of sides) for (const dy of [0, 3]) b.rod([10 + s * 6.6, 9 + dy, 5, 2.4], [10 + s * 13, 8 + dy * 2, 4, .2], ...light, h);
      b.stamp('catnose', 10, 12, 12, h);
      whiskers(12.5, 7, 11.5, 10, h);
      b.stamp('shades', 10, 7.5, 12, h);
      crown(b, 10, 1.5, 4, 3.6, h);
    }
    return { g, head: face, legs: l, tail };
  }
}

function owl(st){
  const b = builder(st), coat = ['7088d8', '5060a8'], dark = ['5e71c6', '404c86'], belly = ['ece8fa', 'c0b8e0'], disc = ['ffffff', 'd8d4ec'], foot = ['ffd942', 'c6932c'];
  const body = b.group(16, 29), head = b.group(16, [23, 16, 9][st]);
  const tufts = (x0, y0, x1, y1, r, col = dark) => { for (const s of sides) b.rod([16 + s * x0, y0, 0, r], [16 + s * x1, y1, 0, .2], ...col, head.inner); };
  const faceDiscs = (y, dx, r, z) => { for (const s of sides) b.ball(16 + s * dx, y, z, r, r, 2.4, ...disc, head.inner); };
  let wings, feet, e;
  if (st === 0){
    wings = wingPair(b, 5, 22, 0, (p, s) => b.ball(16 + s * 7, 24, 0, 2.2, 3.8, 2.8, ...dark, p));
    b.ball(16, 22.5, -.5, 7.2, 7, 6, '9cb0f0', '7088d8', body.inner);
    feet = paws(b, [[13, 4], [19, 4]], 29.5, 1.8, 1, 2.2, ...foot);
    tufts(4, 17, 6.5, 13, 2, coat);
    faceDiscs(21.5, 3.2, 3.6, 4.8);
    e = eyes(b, 16, 21.5, 3.2, 8, head.inner);
    b.stamp('beak', 16, 25, 7.8, head.inner);
  } else if (st === 1){
    wings = wingPair(b, 6.5, 17, 0, (p, s) => {
      b.ball(16 + s * 9.5, 20.5, -.5, 3.5, 7.5, 4, ...dark, p);
      b.rod([16 + s * 10, 23, -1, 2.4], [16 + s * 13, 29, -2, .3], ...dark, p);
    });
    b.ball(16, 19, -.5, 8.5, 10, 7, ...coat, body.inner);
    b.ball(16, 22.5, 3.5, 5.5, 6, 3.6, ...belly, body.inner);
    for (const [x, y] of [[14, 22], [18, 22], [16, 25]]) b.stamp('fleck', x, y, 8, body.inner);
    feet = paws(b, [[12.5, 5], [19.5, 5]], 29.3, 2.2, 1.3, 2.6, ...foot);
    tufts(5, 11, 10, 3, 3.2);
    faceDiscs(14, 4, 4.3, 5.8);
    e = eyes(b, 16, 13.5, 3.8, 9, head.inner);
    b.stamp('beak', 16, 17.5, 9.2, head.inner);
    b.stamp('bow', 16, 20, 8.2, body.inner);
  } else {
    wings = wingPair(b, 8, 9, -3, (p, s) => {
      b.ball(16 + s * 15, 8, -3, 8, 5.5, 2.5, ...coat, p);
      for (const [x, y, tx, ty] of [[21, 7, 27, 17], [18, 10, 23, 24], [14, 12, 17, 27], [11, 12, 12, 24]])
        b.rod([16 + s * x, y, -3.5, 3], [16 + s * tx, ty, -3.5, .4], ...dark, p);
      b.rod([16 + s * 20, 6, -3, 3], [16 + s * 27, -1, -3, .3], ...dark, p);
    });
    for (const x of [11, 16, 21]) b.rod([x, 23, -6, 3], [x + (x - 16) * .5, 30, -9, 1.8], ...dark, body.inner);
    b.ball(16, 16, -1, 10.5, 12.5, 8, ...coat, body.inner);
    b.ball(16, 19.5, 3.5, 7, 8.5, 4.2, ...belly, body.inner);
    for (const [x, y] of [[13, 16], [19, 16], [16, 19], [13, 22], [19, 22], [16, 25]]) b.stamp('fleck', x, y, 9, body.inner);
    feet = paws(b, [[11.5, 6], [20.5, 6]], 29, 3, 1.8, 3.2, ...foot);
    for (const s of sides) b.rod([16 + s * 4.5, 29, 3, 1.6], [16 + s * 4, 25, 2, 2], ...foot, body.inner);
    tufts(5, 3, 15, -7, 3.6, ['ece8fa', 'c0b8e0']);                                        // great white brows
    tufts(4, 1, 11, -6, 2.8);
    faceDiscs(7, 5, 5.3, 6.5);
    e = eyes(b, 16, 6.5, 4.5, 10, head.inner);
    b.rod([16, 9.5, 9, 2.2], [16, 14.5, 10.5, .2], ...foot, head.inner);
    b.box(16, -2, 0, 17, 1.8, 12, '55485f', INK, head.inner);                               // the professor's cap
    b.ball(16, .5, 0, 7, 3, 7, '55485f', INK, head.inner);
    chain(b, [[22, -3, 4, .7], [24, 1, 6, .7], [24.5, 6, 6, .7]], ...GOLD, head.inner, 255);
    b.ball(24.5, 7.5, 6, 1.8, 2.4, 1.8, ...RED, head.inner);
    b.ball(16, -3.4, 0, 1.4, 1, 1.4, ...GOLD, head.inner);
  }
  return { b, head, body, feet, wings, eyes: e, move: 'hop' };
}

function giraffe(st){
  const b = builder(st), hide = ['ffd471', 'd8a848'], face = ['ffdc80', 'd8a848'], muzzle = ['fff0c0', 'd8c890'], spot = ['b86c30', 'b86c30'], mane = ['c87830', 'a86c38'];
  let l, body, head, e, mid;
  const spots = (list, parent) => { for (const [x, y, z, r] of list) for (const f of [1, -1]) b.ball(x, y, f * z - 1, r, r, .9, ...spot, parent, 255); };
  const skull = (x, y, rx, ry, horn, hr) => {
    for (const s of sides){
      b.rod([x + s * 2, y - ry + 1.5, 1, 1], [x + s * 3, y - ry - horn, 1, 1], INK, INK, head.inner, 255);
      b.ball(x + s * 3, y - ry - horn, 1, hr, hr, hr, ...spot, head.inner);
      b.ball(x + s * (rx + 1.2), y - 1.5, 1, rx * .45, ry * .3, 1.4, ...hide, head.inner);
    }
    b.ball(x, y, 1, rx, ry, rx * .85, ...face, head.inner);
    b.ball(x, y + ry * .65, 4, rx * .7, ry * .45, 3, ...muzzle, head.inner);
    for (const s of sides) b.stamp('dot', x + s * 2, y + ry * .6, 8.2, head.inner);
  };
  if (st === 0){
    mid = 15;
    l = legs(b, [[13, 2], [16, -3], [18.5, 2], [21, -3]], 25.5, 1.1, ...hide, 'b86c30');
    body = b.group(17, 24.5);
    b.ball(17, 24.5, -1, 5.5, 3.6, 4, ...hide, body.inner, HIDE);
    spots([[16, 24, 3.8, 1.2], [20, 25, 3.3, 1]], body.inner);
    b.rod([13.5, 24, 0, 2.4], [12, 19.5, .5, 2.1], ...hide);
    head = b.group(12, 21, 1);
    skull(12, 18, 5.2, 4.8, 1.5, 1.4);
    e = eyes(b, 12, 17, 2.7, 7.3, head.inner);
    cheeks(b, 12, 20.3, 4.3, 5.5, head.inner);
  } else if (st === 1){
    mid = 16;
    l = legs(b, [[12.5, 2.5], [16, -4], [22, 2.5], [25, -4]], 22, 1.4, ...hide, 'b86c30');
    body = b.group(19, 21);
    b.ball(19, 21, -1, 7.5, 4.8, 5, ...hide, body.inner, HIDE);
    spots([[16, 20, 4.6, 1.6], [21.5, 20.5, 4.7, 1.8], [18.5, 23.5, 3.8, 1.2]], body.inner);
    chain(b, [[26, 20, -1, .8], [28.5, 25, -1, .7]], ...hide, body.inner);
    b.ball(28.5, 26, -1, 1.5, 2, 1.5, ...spot, body.inner);
    b.rod([15, 22, 0, 3.4], [11, 9, .5, 2.4], ...hide);
    for (const [x, y] of [[16.2, 18], [15, 14.5], [13.8, 11], [12.6, 8]]) b.ball(x, y, -1, 1.3, 2.3, 1.3, ...mane, undefined, 206);
    for (const [x, y, z] of [[13.5, 18, 3.4], [11.8, 13.5, 3]]) b.ball(x, y, z, 1.4, 1.5, .8, ...spot, undefined, 255);
    head = b.group(10, 12, 1);
    skull(10, 8, 5.4, 4.8, 3, 1.7);
    e = eyes(b, 10, 6.5, 2.9, 7.6, head.inner);
    cheeks(b, 10, 10, 4.6, 5.6, head.inner);
    b.stamp('flower', 15, 4.5, 4, head.inner, null);
  } else {
    mid = 18;
    l = legs(b, [[13, 4], [18, -6], [29, 4], [33, -6]], 19, 1.9, ...hide, 'b86c30');
    body = b.group(23, 17);
    b.ball(23, 17, -1, 11, 6.5, 6.5, ...hide, body.inner, HIDE);
    spots([[18, 15, 6, 2.2], [25, 16, 6.2, 2.8], [30, 18, 5.2, 1.8], [21, 20.5, 5.2, 1.6]], body.inner);
    chain(b, [[33.5, 15, -1, 1.2], [38, 19, -1, 1], [38, 24, -1, .9]], ...hide, body.inner);
    b.ball(38, 26, -1, 2.3, 3.2, 2.3, ...spot, body.inner);
    b.rod([17, 18, 0, 5], [8.5, -2, .5, 3], ...hide);
    for (const [x, y] of [[20.5, 11], [18.5, 7], [16.5, 3.5], [14.5, 0], [12.5, -3]]) b.ball(x, y, -1.5, 2.2, 3.2, 2.2, ...mane, undefined, 206);
    for (const [x, y, z, r] of [[14.5, 9, 4.2, 1.8], [12, 4, 3.8, 1.5], [16.5, 14, 5, 2]]) b.ball(x, y, z, r, r, .9, ...spot, undefined, 255);
    head = b.group(8, 3, 1);
    skull(7.5, -1.5, 6, 5.5, 3.5, 2.1);
    e = eyes(b, 7.5, -3, 3.4, 8.6, head.inner);
    crown(b, 7.5, -6, 2, 2.2, head.inner);
    for (const [x, y] of [[10, 11], [13, 14], [16, 14.5], [19, 13], [21.5, 10]]) b.stamp('flower', x, y, 9, b.root, null);    // a garland
  }
  return { b, head, body, legs: l, eyes: e, kind: 'lead', mid };
}

function eel(st){
  const b = builder(st), skin = ['68c8ac', '409884'], deep = ['58b8a0', '388878'], face = ['78d8b8', '48a890'], pale = ['d8f8e8', 'a8d8c0'];
  const body = b.group(17, 29), tail = b.group([22, 27, 31][st], 27, -1), head = b.group([15, 14, 15][st], [27, 17, 8][st], 1);
  const mouth = (x, y, rx, ry, z) => { b.ball(x, y, 6, rx, ry, 3, ...pale, head.inner); b.stamp('teeth', x, y + .5, z, head.inner); };
  let wings = [], e;
  if (st === 0){
    wings = wingPair(b, 4, 23, -4, (p, s) => b.ball(16 + s * 7.5, 21, -4, 3.5, 2.6, 1, ...WHITE, p));
    b.ball(17, 28, -1, 6, 2.6, 4.5, ...deep, body.inner);
    chain(b, [[21, 28, -1, 2], [24, 26, -1, 1.4], [23.5, 23, -1, 1]], ...deep, tail.inner);
    b.ball(15.5, 22, 1, 6, 5.5, 5, ...face, head.inner);
    b.ball(15.5, 25, 4.5, 3.8, 2, 2.4, ...pale, head.inner);
    e = eyes(b, 15.5, 21, 3, 6.8, head.inner);
    cheeks(b, 15.5, 24.5, 5, 6, head.inner);
  } else if (st === 1){
    b.ball(18, 27, -1.5, 11, 3.8, 7, ...deep, body.inner);
    chain(b, [[27, 26, -1, 3], [31, 23, -1, 2.2], [30.5, 18, -1, 1.5]], ...deep, tail.inner);
    b.stamp('heart', 30.5, 15.5, 0, tail.inner, null);
    chain(b, [[14, 27, 1, 4.6], [20, 22, 0, 4.4], [17, 16, 1, 4.2], [14, 13, 1, 4.2]], ...skin, body.inner);
    b.ball(14, 11, 1.5, 7.5, 6.5, 6, ...face, head.inner);
    for (const [x, y, tx, ty] of [[14, 6, 16, -.5], [18, 8, 24, 4], [20, 12, 26, 11]]) b.rod([x, y, -1, 2.4], [tx, ty, -1, .2], ...PINK, head.inner);
    for (const s of sides) b.rod([14 + s * 6, 12, 0, 2.4], [14 + s * 11.5, 9, -1, .3], ...PINK, head.inner);
    mouth(14, 14.5, 5, 2.6, 9.5);
    e = eyes(b, 14, 9.5, 3.5, 8.3, head.inner);
    cheeks(b, 14, 13, 6, 6.8, head.inner);
  } else {
    wings = wingPair(b, 6, 14, -7, (p, s) => {
      for (const [tx, ty] of [[24.5, -5], [26.5, 3], [24.5, 11]]) b.rod([16 + s * 8, 13, -7, 3], [16 + s * tx, ty, -7, .6], ...PINK, p);
      b.ball(16 + s * 15, 8, -7.5, 8, 6, 1, 'ffd0dc', 'f8a0b8', p);
    });
    b.ball(18, 26.5, -2, 16, 4.2, 9, ...deep, body.inner);
    b.ball(20, 21, -2, 12, 3.8, 7.5, ...skin, body.inner);
    chain(b, [[31, 26, -2, 3.8], [37, 22, -2, 3], [37, 14, -2, 2]], ...deep, tail.inner);
    b.stamp('bigheart', 37, 10.5, 0, tail.inner, null);
    chain(b, [[13, 22, 2, 5.6], [23, 17, 0, 5.4], [19, 11, 0, 5.2], [15, 6, 1, 5]], ...skin, body.inner);
    for (const [x, y] of [[11, 23], [19, 19], [22, 14]]) b.ball(x, y, 5.6, 2.6, 3, 1.4, ...pale, body.inner, 255);
    b.ball(15, 2, 1.5, 9.5, 8, 7, ...face, head.inner);
    for (const [x, y, tx, ty] of [[18, -3, 25, -10], [22, 1, 31, -2], [23, 6, 31, 7]]) b.rod([x, y, -2, 3], [tx, ty, -2, .2], ...PINK, head.inner);
    for (const s of sides){
      b.rod([15 + s * 8, 3, 0, 3], [15 + s * 15, -2, -1, .3], ...PINK, head.inner);
      chain(b, [[15 + s * 6, 7, 6, .8], [15 + s * 12, 10, 6, .7], [15 + s * 13, 16, 6, .5]], ...PINK, head.inner);
    }
    mouth(15, 6, 6.8, 3.4, 9.8);
    crown(b, 14, -4.5, 2, 3.6, head.inner);
    e = eyes(b, 15, .5, 4.5, 9.8, head.inner);
    for (const [x, y] of [[-5, 16], [1, -8]]) b.stamp('heart', x, y, 4, b.root, null);
  }
  return { b, head, body, tails: [tail], wings, eyes: e, move: 'wiggle' };
}

function lori(st){
  const b = builder(st), blue = ['5878e0', '3c50a8'], orange = ['f8a838', 'd07820'], green = ['48c068', '309048'], deep = ['48b060', '308040'], foot = ['a8a0b0', '7870a0'];
  const body = b.group(16, 29), tail = b.group(16, [27, 25, 22][st], -4), head = b.group(16, [26, 17, 9][st]);
  const patches = (y, dx, r, z) => { for (const s of sides) b.ball(16 + s * dx, y, z, r, r, 1.6, '7cd890', '7cd890', head.inner, 255); };
  let wings, feet, e;
  if (st === 0){
    b.rod([16, 27, -4, 1.6], [19, 30, -7, 1.2], ...deep, tail.inner);
    wings = wingPair(b, 4.5, 23, 0, (p, s) => b.ball(16 + s * 6, 25, 0, 2.2, 3.6, 2.8, ...green, p));
    b.ball(16, 25.5, 0, 5.5, 4.5, 4.8, ...orange, body.inner);
    feet = paws(b, [[13.5, 3], [18.5, 3]], 30, 1.6, 1.1, 2, ...foot);
    b.ball(16, 20.5, 1, 6.5, 5.8, 5.5, ...blue, head.inner);
    patches(20, 3.2, 2.4, 5);
    chain(b, [[16, 15.5, 1, .9], [18, 13, 1, .7]], ...green, head.inner);
    e = eyes(b, 16, 20, 3.2, 7.6, head.inner);
    b.stamp('loribeak', 16, 24, 7.6, head.inner);
  } else if (st === 1){
    chain(b, [[16, 25, -4, 2.2], [22, 28, -8, 2.4], [28, 29, -9, 1.2]], ...deep, tail.inner);
    b.rod([17, 26, -5, 1.4], [27, 25, -9, .8], ...RED, tail.inner);
    wings = wingPair(b, 5.5, 17, 0, (p, s) => {
      b.ball(16 + s * 8.5, 21, 0, 3.4, 7, 4, ...green, p);
      b.rod([16 + s * 9, 24, -1, 2.2], [16 + s * 12, 29, -2, .3], ...deep, p);
    });
    b.ball(16, 22, 0, 6.8, 7.5, 5.8, ...orange, body.inner);
    b.ball(16, 19.5, 3.4, 5, 3, 3.4, 'e8505c', 'e8505c', body.inner, 255);
    feet = paws(b, [[13, 3], [19, 3]], 30, 2, 1.5, 2.5, ...foot);
    b.ball(16, 11.5, 1, 7.5, 6.8, 6, ...blue, head.inner);
    patches(10, 3.8, 2.6, 5.8);
    for (const [tx, ty, col] of [[10, 0, green], [16, -1.5, GOLD], [22, 1, green]]) b.rod([16 + (tx - 16) * .2, 6, 1, 1.6], [tx, ty, 1, .3], ...col, head.inner);
    e = eyes(b, 16, 10, 3.8, 8.6, head.inner);
    b.stamp('loribeak', 16, 14.8, 8.4, head.inner);
  } else {
    for (const [x, y, col] of [[36, 27, deep], [30, 31, RED], [2, 31, GOLD], [-4, 26, blue]])
      chain(b, [[16, 22, -5, 2.6], [16 + (x - 16) * .55, y - 3, -8, 2.4], [x, y, -9, 1.2]], ...col, tail.inner);
    wings = wingPair(b, 7, 10, -3, (p, s) => {
      b.ball(16 + s * 13, 9, -3, 8, 6, 2.5, ...green, p);
      b.ball(16 + s * 17, 5, -2.6, 7, 3.6, 2.5, ...GOLD, p);
      for (const [x, y, tx, ty, col] of [[20, 5, 28, -6, RED], [20, 8, 29, 4, blue], [18, 11, 26, 15, blue], [14, 12, 20, 22, deep], [10, 13, 13, 24, deep]])
        b.rod([16 + s * x, y, -3.5, 2.8], [16 + s * tx, ty, -3.5, .4], ...col, p);
    });
    b.ball(16, 17.5, 0, 8.5, 10.5, 7, ...orange, body.inner);
    b.ball(16, 13.5, 4, 6.5, 4.5, 4, 'e8505c', 'e8505c', body.inner, 255);
    for (const s of sides) b.rod([16 + s * 4, 29, 1, 1.5], [16 + s * 3.5, 25, 1, 2], ...foot, body.inner);
    feet = paws(b, [[11.5, 4], [20.5, 4]], 29.6, 2.8, 1.5, 3.4, ...foot);
    b.ball(16, 3, 1, 8.2, 7.4, 6.6, ...blue, head.inner);
    patches(1.5, 4.5, 3, 6.2);
    for (const [tx, ty, col] of [[2, -3, RED], [5, -8, GOLD], [11, -11, green], [21, -11, green], [27, -8, GOLD], [30, -3, RED]])
      b.rod([16 + (tx - 16) * .25, -1.5, -1, 2.2], [tx, ty, -1, .4], ...col, head.inner);
    for (const s of sides) for (const [x, y] of [[7, -1], [5.5, -3.5], [3, -5]])              // a laurel
      b.ball(16 + s * x, y, 6, 2, 1.2, 1.2, 'ffd942', 'c6932c', head.inner);
    b.ball(16, -4.5, 7, 1.4, 1.4, 1, ...RED, head.inner);
    e = eyes(b, 16, 1.5, 4.5, 9.3, head.inner);
    b.rod([16, 5, 8, 2.8], [16, 11, 10, .2], ...RED, head.inner);
    b.rod([16, 4.5, 8.6, 1.4], [16, 7.5, 9.8, .8], ...GOLD, head.inner, 255);
  }
  return { b, head, body, feet, tails: [tail], wings, eyes: e, move: 'hop' };
}

const MAKERS = { ar: [bee, camel, dog, llama, moth], it: [cat, owl, giraffe, eel, lori] };

/* Lays each face detail on the surface under it, so it goes round with the head instead of floating ahead of it and
   sliding past the edge. It also takes the surface's own direction, to know when it has turned out of sight. */
function pin(m){
  m.b.root.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), at = new THREE.Vector3(), from = new THREE.Vector3();
  for (const s of m.b.stamps){
    const part = s.anchor.parent;
    if (!s.facing || part === m.b.root) continue;
    const front = Math.sign(s.facing.z) || 1;
    s.anchor.getWorldPosition(at);
    ray.set(from.copy(at).setZ(at.z + 30 * front), new THREE.Vector3(0, 0, -front));
    const hit = ray.intersectObjects(part.children.filter(o => o.isMesh && o.geometry !== QUAD), false)[0];
    if (!hit || Math.abs(hit.point.z - at.z) > 7) continue;
    s.facing = hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(hit.object.matrix));
    s.anchor.position.copy(part.worldToLocal(hit.point.clone()));
  }
}

export function makeModel(id, rare = false){
  const f = FORMS.find(x => x.id === id);
  swaps = rare ? swapsFor(f.lang, f.species) : {};
  const m = { wings: [], legs: [], feet: [], tails: [], kind: 'front', move: 'step', mid: 16, ...MAKERS[f.lang][f.species](f.form) };
  pin(m);                                             // before anything is moved: it measures the model as drawn
  m.paw = scratcher(m);
  const turn = new THREE.Group();                     // spins about the middle of the body, not the nose
  const mid = m.b.X(m.mid);
  turn.position.x = mid; m.b.root.position.x = -mid; turn.add(m.b.root);
  const holder = new THREE.Group(); holder.add(turn);
  for (const s of m.b.stamps) holder.add(s.quad);
  for (const foot of m.feet) foot.userData.y = foot.position.y;
  for (const leg of m.walk?.legs ?? []) leg.userData.y = leg.position.y;
  // a model drawn off centre is shifted so that it stands, and turns, in the middle of its picture
  turn.position.x = 0;
  return { ...m, ...f, holder, turn, rootX: m.b.root.position.x, headHome: m.head.position.y };
}

/* A small paw (or wingtip, or fin) that comes up to scratch the side of the head, in the head's own colours. Only the
   scratch clip shows it. */
function scratcher(m){
  m.b.root.updateMatrixWorld(true);
  const head = new THREE.Box3();
  let skin = null, most = 0;
  const measure = part => part.traverse(o => {
    if (!o.isMesh || o.geometry === QUAD) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    head.expandByObject(o);
    const size = o.scale.x * o.scale.y * o.scale.z;
    if (o.geometry === SPHERE && size > most){ most = size; skin = o.material; }
  });
  measure(m.head);
  const r = m.stage === 0 ? 2 : m.stage === 1 ? 2.4 : 2.8;
  const side = m.kind === 'front' ? 1 : -1;            // those drawn side on lead with the left of the head
  const mid = head.getCenter(new THREE.Vector3()), size = head.getSize(new THREE.Vector3());
  const tip = new THREE.Vector3(mid.x + side * size.x * .4, mid.y, head.max.z - 1);
  const root = new THREE.Vector3(tip.x + side * r * 1.6, Math.max(tip.y - r * 3.2, 2), tip.z - 2);
  const paw = new THREE.Group(), way = tip.clone().sub(root);
  const material = id => {
    const c = skin ? skin.clone() : toneMaterial('fff0d0', 'd8c098', id);
    if (skin) c.uniforms = THREE.UniformsUtils.clone(skin.uniforms);
    c.uniforms.id.value = id / 255;
    return c;
  };
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(r * .65, r * .75, way.length(), 10), material(251));
  arm.position.copy(root).addScaledVector(way, .5);
  arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize());
  const hand = new THREE.Mesh(SPHERE, material(252)); hand.position.copy(tip); hand.scale.set(r, r, r);
  paw.add(arm, hand); paw.visible = false; m.b.root.add(paw);
  paw.userData.side = side;
  return paw;
}

/* ---- animation ------------------------------------------------------------------------------------------------- */

/* Puts the model in the pose of clip at p (0 to 1 round the loop). */
export function pose(m, clip, p){
  const wave = (n = 1, off = 0) => Math.sin((p * n + off) * Math.PI * 2);
  const walking = clip === 'walkR' || clip === 'walkL', asleep = clip === 'sleep', dir = clip === 'walkL' ? -1 : 1;
  const r = m.b.root, t = m.turn, k = m.b.k;
  r.scale.set(1, 1, 1); r.position.x = m.rootX; r.position.y = 0; t.rotation.set(0, 0, 0);
  m.head.position.y = m.headHome; m.head.rotation.set(0, 0, 0);
  const shut = asleep || (clip === 'idle' && p > .9 && p < .95);
  const night = clip === 'curl', tilt = clip === 'tilt', scratch = clip === 'scratch', groggy = clip === 'groggy', back = clip === 'back';
  const curled = (asleep || night) && !!m.curl;
  if (m.curl) for (const part of r.children) part.visible = (part === m.curl) === curled;
  // some change shape to walk: a cat gets up off its haunches
  const afoot = walking && !!m.walk;
  if (m.walk) for (const part of r.children) part.visible = (part === m.walk.g) === afoot;
  m.paw.visible = scratch;

  if (clip === 'idle'){
    r.scale.y = 1 + .035 * wave(2);
    m.head.rotation.y = (m.kind === 'lead' || m.kind === 'crawl' ? .25 : .2) * wave(1);
  }
  if (walking && !m.walk){
    // Those drawn side on lead with their heads, on their left: half a turn to go right. Their heads then turn back
    // far enough to keep the face in view.
    if (m.kind === 'front') t.rotation.y = dir * .45;
    else { t.rotation.y = dir < 0 ? -.2 : Math.PI + .2; m.head.rotation.y = dir * .25 - t.rotation.y; }
    if (m.move === 'fly') r.position.y = Math.round(1.5 + 1.5 * wave(1));
    if (m.move === 'hop') r.position.y = Math.round(3 * Math.abs(wave(1)));
    if (m.move === 'step' && m.kind !== 'crawl') r.position.y = Math.abs(wave(1)) > .7 ? 1 : 0;
    if (m.move === 'wiggle') t.rotation.z = .12 * wave(1);
  }
  if (afoot){
    const w = m.walk;
    t.rotation.y = dir < 0 ? -.2 : Math.PI + .2;
    w.head.rotation.y = dir * .2 - t.rotation.y;
    r.position.y = Math.abs(wave(1)) > .7 ? 1 : 0;
    w.legs.forEach((leg, i) => {
      const beat = [0, .5, .5, 0][i];                                       // corner to corner
      leg.rotation.z = .42 * wave(1, beat) * (dir < 0 ? 1 : -1);
      leg.position.y = leg.userData.y + (Math.cos((p + beat) * Math.PI * 2) > .5 ? 1.5 : 0);
    });
  }
  // a tail in segments: a slow wave runs out to the tip, which flicks now and then
  for (const segs of [...(m.chains ?? []), ...(m.walk ? [m.walk.tail] : [])]){
    const own = m.stage > 0;
    segs.forEach((seg, i) => {
      const tip = i >= segs.length - 2;
      seg.rotation.z = !own ? (i || asleep ? 0 : .18 * wave(walking ? 1 : 4))
        : asleep ? (tip && p > .5 && p < .75 ? .2 : 0)
        : (walking ? .09 : .1) * wave(1, -i * .14) + (tip && clip === 'idle' && p > .55 && p < .8 ? .35 * Math.sin((p - .55) * 4 * Math.PI * 2) : 0);
    });
  }
  if (asleep){
    r.scale.y = .9 + .03 * wave(1);
    m.head.position.y -= k * (m.kind === 'lead' ? 3 : 1.5);
    m.head.rotation.z = m.kind === 'lead' ? .22 : .12;
  }
  if (clip === 'turn') t.rotation.y = p * Math.PI * 2;
  const lead = m.kind === 'lead';
  // nodding off where it stands: the head sinks slowly and catches itself
  if (groggy){
    const nod = p < .7 ? p / .7 : p < .8 ? 1 - (p - .7) * 10 : 0;
    r.scale.y = .96 + .02 * wave(1);
    m.head.position.y -= k * Math.round((lead ? 3 : 2) * nod);
    m.head.rotation.z = (lead ? .16 : .1) * nod;
  }
  // curled for the night: lower than sleep, head tucked down and round to one side
  if (night){
    r.scale.set(1.04, .8 + .02 * wave(1), 1.04);
    m.head.position.y -= k * (lead ? 7 : 3.5);
    m.head.rotation.set(.2, lead ? .5 : .45, lead ? .45 : .24);
  }
  // head on one side, and stays there a moment
  if (tilt){
    const q = Math.min(1, p / .25, (1 - p) / .2);
    m.head.rotation.z = -(lead ? .3 : .34) * q;
    m.head.position.y += k * Math.round(q);
  }
  if (scratch){
    m.head.rotation.z = (lead ? -.14 : .17) * m.paw.userData.side;
    m.head.rotation.y = 0;
    m.paw.position.set(0, Math.round(1.5 * wave(4)), 0);
    r.position.x += Math.round(.6 * wave(4, .25));
  }
  // its back to us
  if (back){
    t.rotation.y = lead ? -Math.PI / 2 + .15 : Math.PI + .12;
    m.head.rotation.set(0, m.yaw ? -Math.PI / 2 : lead ? 0 : -.1, 0);      // a turned head (yaw) is drawn facing us
    r.scale.y = 1 + .025 * wave(1);
  }
  // a head held three-quarters on: it looks to its left, or the way it is walking
  if (m.yaw && !back && !night) m.head.rotation.y = walking ? dir * m.yaw - t.rotation.y : -m.yaw + (clip === 'idle' ? .2 * wave(1) : 0);

  m.legs.forEach((leg, i) => {
    leg.rotation.z = walking ? .45 * wave(1, i % 2 ? .5 : 0) * (dir < 0 ? 1 : -1) : 0;
    leg.scale.y = asleep || night ? 1 - Math.min(4, leg.position.y * .55) / leg.position.y : 1;
  });
  if (m.legs.length && (asleep || night) && !curled) r.position.y = -Math.min(4, .55 * m.legs[0].position.y);   // down onto its folded legs
  m.feet.forEach((foot, i) => { foot.position.y = foot.userData.y + (walking && wave(1, (i % 2) / 2) > .5 ? 1 : 0); });
  m.segs?.forEach((seg, i) => { seg.position.y = m.b.Y(30) + (walking ? Math.max(0, Math.round(2 * wave(1, -i * .28))) : 0); });
  for (const tail of m.tails) tail.rotation.z = asleep || night ? 0 : .18 * wave(walking ? 1 : back ? 2 : 4);
  // a bee hovers, its wings up one frame and down and forward the next
  const stroke = Math.floor(p * clipsFor(m)[clip].frames + 1e-6) % 2;
  if (m.buzz && !asleep && !night && !walking) r.position.y = Math.round(2 + wave(2));
  for (const w of m.wings){
    if (night){
      w.g.rotation.y = w.side * (m.buzz ? .9 : w.fold ? 1.15 : 0);
      w.g.rotation.z = w.side * (m.buzz ? -.45 : w.fold ? -.45 : -.25);
    } else if (m.buzz){
      w.g.rotation.z = w.side * (asleep ? -.35 : stroke ? .5 : -.3);
      w.g.rotation.y = w.side * (asleep ? .8 : stroke ? .1 : -.35);
    } else if (w.fold){
      w.g.rotation.y = w.side * (walking ? .55 + .55 * wave(1) : asleep ? 1.05 : clip === 'idle' ? .25 + .25 * wave(2) : .2);
      w.g.rotation.z = asleep ? -w.side * .35 : 0;
    } else {
      w.g.rotation.z = w.side * (walking ? .25 + .35 * wave(2) : asleep ? -.15 : clip === 'idle' ? .1 * wave(2) : 0);
    }
  }
  const closed = shut || night || (groggy && p > .55 && p < .75), heavy = !closed && groggy;
  for (const e of m.eyes){ e.open.hidden = closed || heavy; e.shut.hidden = !closed; e.half.hidden = !heavy; }
}
