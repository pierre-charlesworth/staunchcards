/* The ten creature lines as 3D models, built from the same shapes and colours as tools/make_sprites.py.
   One unit is one sprite pixel. x: right, y: up from the feet, z: towards the viewer.
   Positions are written in sprite coordinates (x right, y DOWN, 0-32) so they can be checked against the Python. */
import * as THREE from 'three';
import { LINES } from '../../src/pet-core.js';

THREE.ColorManagement.enabled = false;           // hex colours reach the screen untouched, so the palette stays exact

const INK = '282030';
/* All 30 forms, in the order of the rows of the app's sheet. */
export const FORMS = ['ar', 'it'].flatMap(lang => LINES[lang].flatMap((line, species) =>
  line.names.map((name, form) => ({ id: lang + '-' + species + '-' + form, name, lang, species, form }))));

const K = { r: 'e8505c', w: 'ffffff', y: 'ffd942', o: 'c6932c', k: INK, p: 'f8a0b8', g: '60c070' };
/* The fixed-size pixel details, exactly as the 2D art stamps them. */
const STAMPS = {
  eye: [['wk', 'kk', 'kk'], { w: 'ffffff', k: INK }],
  blink: [['..', 'kk', '..'], { k: INK }],
  cheek: [['pp'], { p: 'f08080' }],
  dot: [['k'], { k: INK }],
  moon: [['.yy', 'yy.', 'yy.', '.yy'], K],
  heart: [['.r.r.', 'rwrrr', 'rrrrr', '.rrr.', '..r..'], K],
  bigheart: [['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], K],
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
    col: { value: new THREE.Color('#' + col) }, shade: { value: new THREE.Color('#' + (shade || col)) }, id: { value: id / 255 },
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
  if (!textures.has(name)) textures.set(name, stampTexture(STAMPS[name]));
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: textures.get(name) } },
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
  const k = [.7, .86, 1][stage];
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

/* Eyes: a stamp that swaps to a closed line. */
function eyes(b, cx, y, gap, z, parent){
  return [-1, 1].map(side => {
    const facing = [side * .3, 0, 1];
    return { open: b.stamp('eye', cx + side * gap, y + 1.2, z, parent, facing), shut: b.stamp('blink', cx + side * gap, y + 1.2, z, parent, facing) };
  });
}
function cheeks(b, cx, y, gap, z, parent){
  for (const side of [-1, 1]) b.stamp('cheek', cx + side * gap, y, z, parent, [side * .6, 0, 1]);
}
const crown = (b, x, y, z, parent) => b.stamp('crown', x, y, z, parent, null);
/* Thin legs from the hip at y top to the floor. */
const legs = (b, at, top, r, col, shade) => at.map(([x, z]) => {
  const g = b.group(x, top, z); b.rod([x, 30, z, r], [x, top - 1, z, r], col, shade, g.inner); return g;
});
/* Round paws that lift in turn. */
const paws = (b, at, y, rx, ry, rz, col, shade) => at.map(([x, z]) => {
  const g = b.group(x, y, z); b.ball(x, y, z, rx, ry, rz, col, shade, g.inner); return g;
});
/* A wing on a hinge. fold: swings back and forth like a moth's. Otherwise it flaps up and down. */
function wing(b, side, x, y, z, fold, draw){
  const g = b.group(x, y, z); draw(g.inner); return { g, side, fold };
}

function bee(st){
  const b = builder(st);
  const wings = [-1, 1].map(side => wing(b, side, 16 + side * 7, 16, -3, false,
    p => b.ball(16 + side * 11, 15, -3, 5, 4, 1.4, 'e8f4ff', 'b8d0f0', p)));
  const body = b.group(16, 29);
  b.ball(16, 21, -.5, 9, 9, 7.5, 'ffd942', 'e0a820', body.inner);
  // two stripes, each a band that follows the abdomen
  const girth = y => 9 * Math.sqrt(1 - ((y - 21) / 9) ** 2) + .2;
  for (const y of [23.5, 27]) b.rod([16, y + 1, -.5, girth(y + 1)], [16, y - 1, -.5, girth(y - 1)], INK, INK, body.inner, 255).scale.z = .85;
  const head = b.group(16, 18);
  b.ball(16, 13, 1.5, 9, 7, 6.5, 'ffe270', 'e0a820', head.inner);
  for (const side of [-1, 1]){
    b.rod([16 + side * 3, 7, 1.5, .6], [16 + side * 5, 3.5, 1.5, .6], INK, INK, head.inner, 255);
    b.stamp('mini', 16 + side * 5.5, 3, 2, head.inner, null);
  }
  const e = eyes(b, 16, 11, 4, 9, head.inner);
  cheeks(b, 16, 15, 7, 7, head.inner);
  if (st === 2){ crown(b, 16, 5, 4, head.inner); b.stamp('heart', 16, 20, 8.5, body.inner); }
  return { b, head, eyes: e, wings, move: 'fly' };
}

function camel(st){
  const b = builder(st), hide = 'e8bc70', sh = 'c09048';
  const l = legs(b, [[14, 2], [19, -5], [23, 2], [26, -5]], 24, 1.3, 'd8a860', 'b08040');
  const body = b.group(20, 23);
  b.ball(20, 23, -1.5, 9, 4.5, 5.5, hide, sh, body.inner);
  b.ball(21, 17, -1.5, 5, 6, 4, hide, sh, body.inner);
  b.rod([28, 22, -1.5, 1.1], [30, 27, -1.5, .9], 'd8a860', 'b08040', body.inner);       // a tail, for the back view
  if (st === 2){                                                   // the saddle cloth, wider at the hem, with its trim
    b.rod([21, 25, -1.5, 5.8], [21, 16.5, -1.5, 5], 'e8505c', 'b03848', body.inner).scale.z = 1.15;
    b.rod([21, 26, -1.5, 6], [21, 24.5, -1.5, 6], 'ffd942', 'e0a820', body.inner).scale.z = 1.15;
  }
  const neck = b.group(13, 23);
  b.rod([13, 23.5, 0, 2.8], [9.5, 12, 1.5, 2.4], hide, sh, neck.inner);
  const head = b.group(10, 14, 1.5);
  for (const side of [-1, 1]) b.ball(9 + side * 5, 5, 1.5, 1.5, 2.5, 1.2, hide, sh, head.inner);
  b.ball(9, 10, 2, 5.5, 5.5, 5, 'f0c880', sh, head.inner);
  b.ball(8.3, 14, 5, 4.5, 3, 3.5, 'ffe8c0', 'd8b880', head.inner);
  b.stamp('dot', 6.3, 13.2, 9.5, head.inner); b.stamp('dot', 10.3, 13.2, 9.5, head.inner);
  const e = eyes(b, 9, 7, 3, 8, head.inner);
  if (st === 1) b.stamp('flower', 13, 5, 4, head.inner, null);
  if (st === 2) crown(b, 9, 3, 4, head.inner);
  return { b, head, body, legs: l, eyes: e, kind: 'lead' };
}

function dog(st){
  const b = builder(st);
  const tail = b.group(25, 25, -4);
  b.rod([24.5, 25, -4, 1.7], [26, 19, -5, 1.9], 'c8844c', '9c6030', tail.inner);
  const body = b.group(16, 29);
  b.ball(16, 24, -1, 8, 6, 6, 'd89858', 'a86c38', body.inner);
  const feet = paws(b, [[11, 4], [21, 4], [11, -5], [21, -5]], 29, 3, 2, 3, 'fff0d0', 'd8c098');
  const head = b.group(16, 20, 1);
  b.ball(16, 14, 1, 9, 8, 7, 'e8a860', 'b87840', head.inner);
  for (const side of [-1, 1]) b.ball(16 + side * 10, 15, 1, 3, 6, 2.5, '8c5430', '68381c', head.inner);
  b.ball(16, 18, 6.5, 5, 3.5, 3.5, 'fff0d0', 'd8c098', head.inner);
  b.stamp('dognose', 16, 17, 11, head.inner); b.stamp('tongue', 16, 20, 10.5, head.inner);
  const e = eyes(b, 16, 12, 4, 9.5, head.inner);
  cheeks(b, 16, 16, 7, 7.5, head.inner);
  if (st === 1) b.stamp('heart', 16, 25, 6.5, body.inner);
  if (st === 2){ b.stamp('bigheart', 16, 26, 7, body.inner); crown(b, 16, 5, 4, head.inner); }
  return { b, head, body, feet, tails: [tail], eyes: e, move: 'hop' };
}

function llama(st){
  const b = builder(st), wool = 'faf0d4', sh = 'd0c4a0';
  const l = legs(b, [[13, 2], [17, -4], [21, 2], [25, -4]], 24, 1.3, 'e8dcc0', 'c0b090');
  const body = b.group(19, 23);
  for (const [x, y, z, r] of [[19, 22, -1, 6], [23, 21, -1.5, 5], [25, 23, -1, 4], [16, 23, 0, 5]])
    b.ball(x, y, z, r, r * .85, r * .9, wool, sh, body.inner, 200);                     // one fleece, no inner lines
  b.rod([13, 24, 0, 3.4], [12, 11, 1, 3], wool, sh);
  const head = b.group(12, 14, 1);
  for (const side of [-1, 1]) b.rod([12 + side * 3.5, 7, 1, 1.8], [12 + side * 4, .5, 1, .3], wool, sh, head.inner);
  b.ball(12, 10, 1.5, 6, 6, 5, 'fff8e4', 'd8ccac', head.inner);
  b.ball(12, 13, 5, 4, 3, 3, 'e8c8a0', 'c8a880', head.inner);
  b.stamp('llamamouth', 12, 13, 9, head.inner);
  const e = eyes(b, 12, 8, 3, 7.5, head.inner);
  cheeks(b, 12, 11, 5, 6, head.inner);
  if (st >= 1){                                                                         // the scarf
    b.ball(12.5, 18, .5, 4.6, 1.3, 4.6, 'e8505c', 'b03848');
    b.box(15, 21, 4, 2.2, 4.5, 1.4, 'e8505c', 'b03848');
  }
  if (st === 2){
    b.rod([12, 17.5, 4.5, 2.6], [12, 23, 4.5, .2], 'ffffff', 'c8c8d8');
    b.stamp('trim', 12, 5, 7, head.inner);
  }
  return { b, head, body, legs: l, eyes: e, kind: 'lead' };
}

function caterpillar(){
  const b = builder(0), col = 'b8a8f0', sh = '8c7cc8';
  const segs = [[24, 27, -7, 3], [20, 26, -3.5, 3.5], [15, 25, -1, 4]].map(([x, y, z, r]) => {
    const g = b.group(x, 30, z); b.ball(x, y, z, r, r, r, col, sh, g.inner); return g;
  });
  const head = b.group(11, 27, 2);
  b.ball(11, 21, 2, 6.5, 6.5, 6, 'ccc0fa', '9c8cd8', head.inner);
  b.rod([11, 15.5, 2, .7], [11, 11, 2, .7], INK, INK, head.inner, 255);
  b.stamp('moon', 11, 10, 2.5, head.inner, null);
  const e = eyes(b, 11, 19, 3, 8, head.inner);
  cheeks(b, 11, 23, 5, 6.5, head.inner);
  return { b, head, segs, eyes: e, kind: 'crawl' };
}

function moth(st){
  if (st === 0) return caterpillar();
  const b = builder(st), big = st === 2;
  const wings = [-1, 1].map(side => wing(b, side, 16 + side * 3, 19, -2, true, p => {
    b.ball(16 + side * 9, 15, -2.5, 6, big ? 8 : 6, 1.6, '7088d8', '5060a8', p);
    b.ball(16 + side * 8, 24, -2, 5, 5, 1.5, 'a8a0f0', '7870c0', p);
    for (const face of [1, -1]){                                   // both sides of the wing carry its mark
      if (big) b.ball(16 + side * 10, 13, -2.5 + face * 1.3, 2.6, 2.6, .8, 'ffe890', 'e0c050', p);
      else b.stamp('moon', 16 + side * 9, 14, -2.5 + face * 2.2, p, [0, 0, face]);
    }
  }));
  const body = b.group(16, 29);
  b.ball(16, 21, 0, 4, 8, 3.5, 'ece8fa', 'b8b0d8', body.inner);
  const head = b.group(16, 17);
  b.ball(16, 12, .5, 6, 5.5, 5, 'f8f4ff', 'c0b8e0', head.inner);
  for (const side of [-1, 1]){
    b.rod([16 + side * 2, 7.5, .5, .6], [16 + side * 6, 2, .5, .6], INK, INK, head.inner, 255);
    b.ball(16 + side * 6, 2, 1.5, 1.9, 1.9, 1.9, 'ffe890', null, head.inner);
  }
  const e = eyes(b, 16, 10, 3, 6.5, head.inner);
  cheeks(b, 16, 14, 5, 5, head.inner);
  if (big) b.stamp('moon', 16, 5, 4, head.inner, null);
  return { b, head, body, eyes: e, wings, move: 'fly' };
}

function cat(st){
  const b = builder(st), fur = 'f8a850', sh = 'c87830';
  const tail = b.group(22, 27, -3);
  for (const [a, c] of [[[22, 27, -3], [28, 25, -4]], [[28, 25, -4], [28, 18, -4]], [[28, 18, -4], [26, 14.5, -4]]])
    b.rod([...a, 1.6], [...c, 1.6], 'f09840', sh, tail.inner, 201);
  b.ball(28, 25, -4, 1.6, 1.6, 1.6, 'f09840', sh, tail.inner, 201); b.ball(28, 18, -4, 1.6, 1.6, 1.6, 'f09840', sh, tail.inner, 201);
  const body = b.group(16, 29);
  b.ball(16, 24, -1, 8, 6, 6, fur, sh, body.inner);
  b.ball(16, 25, 3, 4, 4, 2.6, 'fff0d8', 'fff0d8', body.inner, 255);
  const feet = paws(b, [[12, 4], [20, 4], [12, -5], [20, -5]], 29, 2.6, 2, 2.8, 'fff0d8', 'd8c0a0');
  const head = b.group(16, 20, 1);
  for (const side of [-1, 1]){
    b.rod([16 + side * 6, 10, 1, 4], [16 + side * 9.5, 1.5, 1, .2], fur, sh, head.inner);
    b.rod([16 + side * 6.3, 9, 4, 1.8], [16 + side * 8.3, 4, 3, .2], 'f8a0b8', 'f8a0b8', head.inner, 255);
  }
  b.ball(16, 14, 1, 10, 8, 7, 'fcb460', 'd08838', head.inner);
  b.stamp('stripes', 16, 8, 8.5, head.inner);
  b.stamp('catnose', 16, 17, 9, head.inner);
  for (const side of [-1, 1]) b.stamp('whisker', 16 + side * 7.5, 18, 8, head.inner, [side * .4, 0, 1]);
  let e = [];
  if (st < 2){ e = eyes(b, 16, 12, 4, 9, head.inner); cheeks(b, 16, 17, 7, 7, head.inner); }
  if (st === 1) b.stamp('bow', 16, 22, 8, head.inner);
  if (st === 2){ b.stamp('shades', 16, 13, 9.5, head.inner); crown(b, 16, 5, 4, head.inner); }
  return { b, head, body, feet, tails: [tail], eyes: e, move: 'hop' };
}

function owl(st){
  const b = builder(st), col = '7088d8', sh = '5060a8';
  const wings = [-1, 1].map(side => wing(b, side, 16 + side * 8, 17, 0, false,
    p => b.ball(16 + side * 10, 21, 0, 3.5, 7, 4, '5e71c6', '404c86', p)));
  const body = b.group(16, 29);
  b.ball(16, 19, -.5, 10, 11, 8, col, sh, body.inner);
  b.ball(16, 23, 4.5, 6, 6, 3.6, 'ece8fa', 'c0b8e0', body.inner);
  for (const [x, y] of [[14, 22], [18, 22], [16, 25]]) b.stamp('fleck', x, y, 8.6, body.inner);
  for (const [x, y] of [[12, 12], [20, 12], [16, 14], [12, 17], [20, 17]]) b.stamp('chevron', x, y, -9, body.inner, [0, 0, -1]);
  const feet = paws(b, [[12, 5], [20, 5]], 29.3, 2, 1.2, 2.5, 'ffd942', 'c6932c');
  const head = b.group(16, 16);                                    // the face, which swings round the body
  for (const side of [-1, 1]){
    b.rod([16 + side * 6, 11, 0, 3.6], [16 + side * 10, 3, 0, .2], '5e71c6', '404c86', head.inner);
    b.ball(16 + side * 4.5, 15, 6.6, 4.5, 4.5, 2.4, 'ffffff', 'd8d4ec', head.inner);
  }
  const e = eyes(b, 16, 14, 4, 10, head.inner);
  b.stamp('beak', 16, 18, 10, head.inner);
  if (st === 1) b.stamp('bow', 16, 23, 9, body.inner);
  if (st === 2){                                                   // the graduate's cap
    b.ball(16, 9.3, 0, 6.5, 2.6, 6.5, '55485f', INK, head.inner);
    b.box(16, 6.8, 0, 15, 1.6, 11, '55485f', INK, head.inner);
    b.rod([21, 6, 4, .6], [23, 11, 6, .6], 'ffd942', 'c6932c', head.inner, 255);
    b.ball(23, 12, 6, 1.4, 1.8, 1.4, 'e8505c', 'b03848', head.inner);
  }
  return { b, head, body, feet, wings, eyes: e, move: 'hop' };
}

function giraffe(st){
  const b = builder(st), hide = 'ffd471', sh = 'd8a848', spot = 'b86c30';
  const l = legs(b, [[11, 2], [14, -4], [20, 2], [23, -4]], 24, 1.4, hide, 'c8a040');
  const body = b.group(18, 23);
  b.ball(18, 23, -1, 8, 5, 5.5, hide, sh, body.inner);
  b.rod([26, 22, -1, .8], [28, 27, -1, .7], hide, sh, body.inner);
  b.ball(28, 27.5, -1, 1.3, 1.3, 1.3, spot, spot, body.inner);
  for (const [x, y, z] of [[14.5, 21.5, 3.7], [21, 22, 4.2], [17, 25, 4.2], [23, 25, 3]])
    for (const face of [1, -1]) b.ball(x, y, face > 0 ? z : -2 - z, 1.5, 1.5, .8, spot, spot, body.inner, 255);
  const top = [14, 11, 9][st], hy = top - 1;
  b.rod([14, 24, 0, 3.4], [12.5, top, .5, 2.7], hide, sh);
  b.ball(13, top + 7, 3.4, 1.4, 1.5, .8, spot, spot, undefined, 255);
  const head = b.group(12, hy + 4, 1);
  for (const side of [-1, 1]){
    b.rod([12 + side * 2, hy - 4, 1, 1], [12 + side * 3, hy - 8, 1, 1], INK, INK, head.inner, 255);
    b.ball(12 + side * 3, hy - 8, 1, 1.7, 1.7, 1.7, spot, spot, head.inner);
    b.ball(12 + side * 7, hy - 2, 1, 2.6, 1.5, 1.5, hide, sh, head.inner);
  }
  b.ball(12, hy, 1, 6, 5.5, 5, 'ffdc80', sh, head.inner);
  b.ball(12, hy + 4, 4, 4, 2.5, 3, 'fff0c0', 'd8c890', head.inner);
  b.stamp('dot', 10, hy + 3, 8, head.inner); b.stamp('dot', 14, hy + 3, 8, head.inner);
  const e = eyes(b, 12, hy - 2, 3, 7, head.inner);
  if (st === 1) b.stamp('flower', 17, hy - 4, 4, head.inner, null);
  if (st === 2){
    for (const [x, y] of [[10, 19], [13, 21], [16, 19]]) b.stamp('flower', x, y, 7);
    crown(b, 12, hy - 5, 4, head.inner);
  }
  return { b, head, body, legs: l, eyes: e, kind: 'lead' };
}

function eel(st){
  const b = builder(st), col = '58b8a0', sh = '388878';
  const wings = st ? [] : [-1, 1].map(side => wing(b, side, 16 + side * 6, 18, -4, false,
    p => b.ball(16 + side * 9, 17, -4, 4, 3, 1.2, 'ffffff', 'c8d8f0', p)));
  const body = b.group(17, 29);
  b.ball(17, 26, -1, 11, 4.5, 7, col, sh, body.inner);
  const tail = b.group(26, 26, -1);
  b.ball(27, 22, -1, 2.5, 4, 2.5, col, sh, tail.inner);
  b.rod([13, 27, 1, 4.6], [14.5, 14, 1, 4.6], '68c8ac', '409884', body.inner);
  const head = b.group(14, 18, 1);
  b.ball(14, 13, 1.5, 9, 8, 7, '78d8b8', '48a890', head.inner);
  b.ball(14, 17, 6, 6, 3, 3, 'd8f8e8', 'a8d8c0', head.inner);
  b.stamp('teeth', 14, 17.6, 9.5, head.inner);
  const e = eyes(b, 14, 10, 4, 9.5, head.inner);
  cheeks(b, 14, 14, 7, 7.5, head.inner);
  if (st >= 1) b.stamp('heart', 27, 10, 0, root(b), null);
  if (st === 2){ b.stamp('heart', 4, 7, 0, root(b), null); b.stamp('mini', 27, 3, 0, root(b), null); crown(b, 14, 4, 4, head.inner); }
  return { b, head, body, tails: [tail], wings, eyes: e, move: 'wiggle' };
}
const root = b => b.root;

function lori(st){
  const b = builder(st);
  const tail = b.group(16, 25, -4);
  b.rod([15, 24, -4, 2], [21, 30.5, -8, 2.2], '48b060', '308040', tail.inner);
  const wings = [-1, 1].map(side => wing(b, side, 16 + side * 6.5, 17, 0, false,
    p => b.ball(16 + side * 9, 21, 0, 3.5, 7, 4, '48c068', '309048', p)));
  const body = b.group(16, 29);
  b.ball(16, 22, 0, 7.5, 8, 6, 'f8a838', 'd07820', body.inner);
  b.ball(16, 19.5, 3.5, 5, 3, 3.4, 'e8505c', 'e8505c', body.inner, 255);
  const feet = paws(b, [[13, 3], [19, 3]], 30, 2, 1.5, 2.5, 'a8a0b0', '7870a0');
  const head = b.group(16, 18);
  b.ball(16, 12, 1, 8.5, 7.5, 6.5, '5878e0', '3c50a8', head.inner);
  for (const side of [-1, 1]) b.ball(16 + side * 4, 12, 6, 2.6, 2.6, 1.6, '7cd890', '7cd890', head.inner, 255);
  const e = eyes(b, 16, 10, 4, 9, head.inner);
  b.stamp('loribeak', 16, 15, 8.8, head.inner);
  if (st === 1){
    b.rod([16, 5.5, 1, 1], [13, 1, 1, .5], '48c068', '309048', head.inner);
    b.rod([16, 5.5, 1, 1], [19, 2, 1, .5], 'ffd942', 'e0a820', head.inner);
  }
  if (st === 2) b.stamp('wreath', 16, 5, 6, head.inner, null);
  return { b, head, body, feet, tails: [tail], wings, eyes: e, move: 'hop' };
}

const MAKERS = { ar: [bee, camel, dog, llama, moth], it: [cat, owl, giraffe, eel, lori] };

export function makeModel(id){
  const f = FORMS.find(x => x.id === id);
  const m = { wings: [], legs: [], feet: [], tails: [], kind: 'front', move: 'step', ...MAKERS[f.lang][f.species](f.form) };
  const turn = new THREE.Group();                     // spins about the middle of the body, not the nose
  const mid = m.b.X(m.kind === 'lead' ? 17 : 16);
  turn.position.x = mid; m.b.root.position.x = -mid; turn.add(m.b.root);
  const holder = new THREE.Group(); holder.add(turn);
  for (const s of m.b.stamps) holder.add(s.quad);
  return { ...m, ...f, holder, turn, headHome: m.head.position.y };
}

/* ---- animation ------------------------------------------------------------------------------------------------- */

export const CLIPS = {                               // seconds, and frames in the sprite sheet
  idle: { dur: 4, frames: 16 },
  walkR: { dur: .8, frames: 8 }, walkL: { dur: .8, frames: 8 },
  sleep: { dur: 3, frames: 8 },
  turn: { dur: 2.4, frames: 16 },
};

/* Puts the model in the pose of clip at p (0 to 1 round the loop). */
export function pose(m, clip, p){
  const wave = (n = 1, off = 0) => Math.sin((p * n + off) * Math.PI * 2);
  const walking = clip === 'walkR' || clip === 'walkL', asleep = clip === 'sleep', dir = clip === 'walkL' ? -1 : 1;
  const r = m.b.root, t = m.turn, k = m.b.k;
  r.scale.set(1, 1, 1); r.position.y = 0; t.rotation.set(0, 0, 0);
  m.head.position.y = m.headHome; m.head.rotation.set(0, 0, 0);
  const shut = asleep || (clip === 'idle' && p > .9 && p < .95);

  if (clip === 'idle'){
    r.scale.y = 1 + .035 * wave(2);
    m.head.rotation.y = (m.kind === 'lead' || m.kind === 'crawl' ? .25 : .2) * wave(1);
  }
  if (walking){
    // Those drawn side on lead with their heads, on their left: half a turn to go right. Their heads then turn back
    // far enough to keep the face in view.
    if (m.kind === 'front') t.rotation.y = dir * .6;
    else { t.rotation.y = dir < 0 ? -.2 : Math.PI + .2; m.head.rotation.y = dir * .5 - t.rotation.y; }
    if (m.move === 'fly') r.position.y = Math.round(1.5 + 1.5 * wave(1));
    if (m.move === 'hop') r.position.y = Math.round(3 * Math.abs(wave(1)));
    if (m.move === 'step' && m.kind !== 'crawl') r.position.y = Math.abs(wave(1)) > .7 ? 1 : 0;
    if (m.move === 'wiggle') t.rotation.z = .12 * wave(1);
  }
  if (asleep){
    r.scale.y = .9 + .03 * wave(1);
    m.head.position.y -= k * (m.kind === 'lead' ? 3 : 1.5);
    m.head.rotation.z = m.kind === 'lead' ? .22 : .12;
  }
  if (clip === 'turn') t.rotation.y = p * Math.PI * 2;

  m.legs.forEach((leg, i) => {
    leg.rotation.z = walking ? .45 * wave(1, i % 2 ? .5 : 0) * (dir < 0 ? 1 : -1) : 0;
    leg.scale.y = asleep ? .45 : 1;
  });
  if (m.legs.length && asleep) r.position.y = -3 * k;
  m.feet.forEach((foot, i) => { foot.position.y = m.b.Y(i < 2 && m.feet.length === 2 ? 29.3 : 29) + (walking && wave(1, (i % 2) / 2) > .5 ? 1 : 0); });
  m.segs?.forEach((seg, i) => { seg.position.y = m.b.Y(30) + (walking ? Math.max(0, Math.round(2 * wave(1, -i * .28))) : 0); });
  for (const tail of m.tails) tail.rotation.z = asleep ? -.25 : .18 * wave(walking ? 1 : 4);
  for (const w of m.wings){
    if (w.fold){
      w.g.rotation.y = w.side * (walking ? .55 + .55 * wave(1) : asleep ? 1.05 : clip === 'idle' ? .25 + .25 * wave(2) : .2);
      w.g.rotation.z = asleep ? -w.side * .35 : 0;
    } else {
      w.g.rotation.z = w.side * (walking ? .25 + .35 * wave(2) : asleep ? -.15 : clip === 'idle' ? .1 * wave(2) : 0);
    }
  }
  for (const e of m.eyes){ e.open.hidden = shut; e.shut.hidden = !shut; }
}
