/* The camel and the moth line as 3D models, built from the same shapes and colours as tools/make_sprites.py.
   One unit is one sprite pixel. x: right, y: up from the feet, z: towards the viewer.
   Positions are written in sprite coordinates (x right, y DOWN, 0-32) so they can be checked against the Python. */
import * as THREE from 'three';

THREE.ColorManagement.enabled = false;           // hex colours reach the screen untouched, so the palette stays exact

const INK = '282030';
export const FORMS = [
  { id: 'hilalarva', name: 'Hilalarva', species: 4, form: 0 },
  { id: 'qamoth', name: 'Qamoth', species: 4, form: 1 },
  { id: 'badr', name: 'Badr Moth', species: 4, form: 2 },
  { id: 'jamal', name: 'Jamal', species: 1, form: 0 },
];

/* The fixed-size pixel details, exactly as the 2D art stamps them. */
const STAMPS = {
  eye: [['wk', 'kk', 'kk'], { w: 'ffffff', k: INK }],
  blink: [['..', 'kk', '..'], { k: INK }],
  cheek: [['pp'], { p: 'f08080' }],
  dot: [['k'], { k: INK }],
  moon: [['.yy', 'yy.', 'yy.', '.yy'], { y: 'ffd942' }],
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

function builder(stage){
  const k = [.7, .86, 1][stage];
  const X = x => (x - 16) * k, Y = y => (30 - y) * k;           // the 2D art's scaling about the feet
  const root = new THREE.Group(), stamps = [];
  let ids = 0;
  const b = {
    root, stamps, k, X, Y,
    group(x, y, z = 0, parent = root){
      const g = new THREE.Group(); g.position.set(X(x), Y(y), z * k);
      // children are given in model space, so undo the pivot for them
      const inner = new THREE.Group(); inner.position.copy(g.position).negate(); g.add(inner); g.inner = inner;
      parent.add(g); return g;
    },
    ball(cx, cy, cz, rx, ry, rz, col, shade, parent = root, id){
      const m = new THREE.Mesh(SPHERE, toneMaterial(col, shade, id ?? ++ids));
      m.position.set(X(cx), Y(cy), cz * k); m.scale.set(rx * k, ry * k, rz * k);
      parent.add(m); return m;
    },
    /* A tapered rod from a to b, each [x, y, z, radius]. */
    rod(a, c, col, shade, parent = root, id){
      const from = new THREE.Vector3(X(a[0]), Y(a[1]), a[2] * k), to = new THREE.Vector3(X(c[0]), Y(c[1]), c[2] * k);
      const way = to.clone().sub(from);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(c[3] * k, a[3] * k, way.length(), 10), toneMaterial(col, shade, id ?? ++ids));
      m.position.copy(from).addScaledVector(way, .5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
      parent.add(m); return m;
    },
    /* A pixel detail held at a point on the model: it stays flat to the screen and snaps to whole pixels.
       facing: which way the surface there looks, so it goes when that turns away. */
    stamp(name, x, y, z, parent = root, facing = [0, 0, 1]){
      const rows = STAMPS[name][0];
      const anchor = new THREE.Object3D(); anchor.position.set(X(x), Y(y), z * k); parent.add(anchor);
      const quad = new THREE.Mesh(QUAD, stampMaterial(name));
      quad.scale.set(rows[0].length, rows.length, 1);
      const s = { name, anchor, quad, w: rows[0].length, h: rows.length, facing: new THREE.Vector3(...facing).normalize() };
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

function caterpillar(){
  const b = builder(0), col = 'b8a8f0', sh = '8c7cc8';
  const segs = [[24, 27, -7, 3], [20, 26, -3.5, 3.5], [15, 25, -1, 4]].map(([x, y, z, r]) => {
    const g = b.group(x, 30, z); b.ball(x, y, z, r, r, r, col, sh, g.inner); return g;
  });
  const head = b.group(11, 27, 2);
  b.ball(11, 21, 2, 6.5, 6.5, 6, 'ccc0fa', '9c8cd8', head.inner);
  b.rod([11, 15.5, 2, .7], [11, 11, 2, .7], INK, INK, head.inner, 255);
  b.stamp('moon', 11, 10, 2.5, head.inner, [0, 1, .6]);
  const e = eyes(b, 11, 19, 3, 8, head.inner);
  cheeks(b, 11, 23, 5, 6.5, head.inner);
  return { b, head, segs, eyes: e, wings: [] };
}

function moth(stage){
  const b = builder(stage), big = stage === 2;
  const wings = [-1, 1].map(side => {
    const g = b.group(16 + side * 3, 19, -2);
    const up = 16 + side * 9, low = 16 + side * 8;
    b.ball(up, 15, -2.5, 6, big ? 8 : 6, 1.6, '7088d8', '5060a8', g.inner);
    b.ball(low, 24, -2, 5, 5, 1.5, 'a8a0f0', '7870c0', g.inner);
    for (const face of [1, -1]){                                   // both sides of the wing carry its mark
      if (big) b.ball(16 + side * 10, 13, -2.5 + face * 1.3, 2.6, 2.6, .8, 'ffe890', 'e0c050', g.inner);
      else b.stamp('moon', 16 + side * 9, 14, -2.5 + face * 2.2, g.inner, [0, 0, face]);
    }
    return { g, side };
  });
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
  if (big) b.stamp('moon', 16, 5, 4, head.inner);
  return { b, head, body, eyes: e, wings };
}

function camel(){
  const b = builder(0), hide = 'e8bc70', sh = 'c09048';
  const legs = [[14, 2], [19, -5], [23, 2], [26, -5]].map(([x, z]) => {
    const g = b.group(x, 24, z); b.rod([x, 30, z, 1.3], [x, 23, z, 1.3], 'd8a860', 'b08040', g.inner); return g;
  });
  const body = b.group(20, 23);
  b.ball(20, 23, -1.5, 9, 4.5, 5.5, hide, sh, body.inner);
  b.ball(21, 17, -1.5, 5, 6, 4, hide, sh, body.inner);
  b.rod([28, 22, -1.5, 1.1], [30, 27, -1.5, .9], 'd8a860', 'b08040', body.inner);       // a tail, for the back view
  const neck = b.group(13, 23);
  b.rod([13, 23.5, 0, 2.8], [9.5, 12, 1.5, 2.4], hide, sh, neck.inner);
  const head = b.group(10, 14, 1.5);
  for (const side of [-1, 1]) b.ball(9 + side * 5, 5, 1.5, 1.5, 2.5, 1.2, hide, sh, head.inner);
  b.ball(9, 10, 2, 5.5, 5.5, 5, 'f0c880', sh, head.inner);
  b.ball(8.3, 14, 5, 4.5, 3, 3.5, 'ffe8c0', 'd8b880', head.inner);
  b.stamp('dot', 6.3, 13.2, 9.5, head.inner); b.stamp('dot', 10.3, 13.2, 9.5, head.inner);
  const e = eyes(b, 9, 7, 3, 8, head.inner);
  return { b, head, neck, body, legs, eyes: e, wings: [] };
}

export function makeModel(id){
  const f = FORMS.find(x => x.id === id);
  const m = f.species === 1 ? camel() : f.form === 0 ? caterpillar() : moth(f.form);
  const turn = new THREE.Group();                     // spins about the middle of the body, not the nose
  const mid = m.b.X(f.species === 1 ? 17 : 16);
  turn.position.x = mid; m.b.root.position.x = -mid; turn.add(m.b.root);
  const holder = new THREE.Group(); holder.add(turn);
  for (const s of m.b.stamps) holder.add(s.quad);
  return { ...m, ...f, holder, turn };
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
  const r = m.b.root, t = m.turn, camelish = m.species === 1, crawl = !camelish && m.form === 0;
  r.scale.set(1, 1, 1); r.position.y = 0; t.rotation.y = 0;
  m.head.position.y = m.b.Y(camelish ? 14 : crawl ? 27 : 17);
  m.head.rotation.set(0, 0, 0);
  if (m.neck) m.neck.rotation.set(0, 0, 0);
  let shut = asleep || (clip === 'idle' && p > .9 && p < .95);

  if (clip === 'idle'){
    r.scale.y = 1 + .035 * wave(2);
    if (!camelish && !crawl) m.head.rotation.y = .2 * wave(1);
    else m.head.rotation.y = .25 * wave(1);
  }
  if (walking){
    // The camel and caterpillar lead with their heads, on their left as drawn: half a turn to go right. Their heads
    // then turn back far enough to keep the face in view.
    if (camelish || crawl){
      t.rotation.y = dir < 0 ? -.2 : Math.PI + .2;
      m.head.rotation.y = dir * .5 - t.rotation.y;
    } else t.rotation.y = dir * .6;
    if (camelish) r.position.y = Math.abs(wave(1)) > .7 ? 1 : 0;
    else if (!crawl) r.position.y = Math.round(1.5 + 1.5 * wave(1));
  }
  if (asleep){
    r.scale.y = .9 + .03 * wave(1);
    m.head.position.y -= m.b.k * (camelish ? 3 : 1.5);
    m.head.rotation.z = camelish ? .25 : .12;
    if (m.neck) m.neck.rotation.z = .2;
  }
  if (clip === 'turn') t.rotation.y = p * Math.PI * 2;

  m.legs?.forEach((leg, i) => {
    leg.rotation.x = 0;
    leg.rotation.z = walking ? .45 * wave(1, i % 2 ? .5 : 0) * (dir < 0 ? 1 : -1) : 0;
    leg.scale.y = asleep ? .45 : 1;
  });
  if (m.legs && asleep) r.position.y = -3 * m.b.k;
  m.segs?.forEach((seg, i) => { seg.position.y = m.b.Y(30) + (walking ? Math.max(0, Math.round(2 * wave(1, -i * .28))) : 0); });
  if (m.body && !camelish) m.body.rotation.x = 0;
  for (const w of m.wings){
    const beat = walking ? .55 + .55 * wave(1) : asleep ? 1.05 : clip === 'idle' ? .25 + .25 * wave(2) : .2;
    w.g.rotation.y = w.side * beat;                  // folding back
    w.g.rotation.z = asleep ? -w.side * .35 : 0;
  }
  for (const e of m.eyes){ e.open.hidden = shut; e.shut.hidden = !shut; }
}
