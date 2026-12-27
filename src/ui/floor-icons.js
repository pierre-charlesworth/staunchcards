/* The small things drawn on the floor beside the creature: a character per pixel, and what each colour is. */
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

/* Draws one with its middle at cx and its foot at bottom. part: how much of it is left, from the bottom up. */
export function icon(ctx, name, cx, bottom, part = 1){
  const [rows, colours] = ICON[name], n = Math.ceil(rows.length * part);
  const left = Math.round(cx - rows[0].length / 2), top = Math.round(bottom - rows.length);
  rows.slice(rows.length - n).forEach((row, j) => [...row].forEach((c, i) => {
    if (c !== '.'){ ctx.fillStyle = colours[c]; ctx.fillRect(left + i, top + rows.length - n + j, 1, 1); }
  }));
}
