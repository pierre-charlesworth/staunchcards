/* The creatures' sprite sheets, public/pet/forms/<lang>-<line>-<form>.png (and -rare.png): one clip a row, one CELL-square frame a
   column. tools/creatures bakes them from 3D models and reads the clips from here. Pure: no DOM, no three.js. */
export const CELL = 64;          // pixels each way
export const FEET = 6;           // rows kept below the feet

/* Seconds a loop, and frames in the sheet. The order here is the order of the rows. */
export const CLIPS = {
  idle: { dur: 4, frames: 16 },
  walkR: { dur: .8, frames: 8 }, walkL: { dur: .8, frames: 8 },
  sleep: { dur: 3, frames: 8 },
  turn: { dur: 2.4, frames: 16 },
  // the clips after turn belong to the floor's creature: waking, curled up for the night, its study reactions, sulking
  groggy: { dur: 5, frames: 16 },
  curl: { dur: 4, frames: 8 },
  tilt: { dur: 2.4, frames: 8 },
  scratch: { dur: 2.4, frames: 12 },
  back: { dur: 3, frames: 8 },
};
/* The frame each of those holds with reduced motion, as a share of its loop: the one that says most. */
export const STILL_AT = { groggy: .5, curl: 0, tilt: .5, scratch: .5, back: 0 };
/* The bees' wings change every frame, so they need many more of them to buzz. */
const BUZZ = {
  idle: { dur: 2, frames: 32 },
  walkR: { dur: .8, frames: 12 }, walkL: { dur: .8, frames: 12 },
  sleep: CLIPS.sleep,
  turn: { dur: 2.4, frames: 32 },
  groggy: { dur: 5, frames: 16 },
  curl: CLIPS.curl,
  tilt: { dur: 2.4, frames: 32 },
  scratch: { dur: 2.4, frames: 32 },
  back: { dur: 2, frames: 32 },
};
export const clipsFor = ({ lang, species }) => lang === 'ar' && species === 0 ? BUZZ : CLIPS;
export const artId = (lang, species, form, rare) => lang + '-' + species + '-' + form + (rare ? '-rare' : '');

const loop = (clip, t) => ((Math.floor(t / clip.dur * clip.frames) % clip.frames) + clip.frames) % clip.frames;
const at = (clip, p) => loop(clip, p * clip.dur);
const BLINK = [.9, .95];                                    // when the idle clip has its eyes shut (tools/creatures/models.js)
/* An idle frame caught mid-blink. The bees have two, so their wings keep going. */
const shut = (clip, t) => {
  const from = Math.floor(BLINK[0] * clip.frames) + 1, n = Math.ceil(BLINK[1] * clip.frames) - from;
  return from + Math.floor(t / clip.dur * clip.frames) % Math.max(1, n);
};

/* Walking goes by the ground covered, so that feet don't slide: the pixels a creature moves on in one walk loop, by form.
   Never so slow that it looks stuck, nor so fast that frames are skipped. Those that fly keep to the clock. */
export const STRIDE = [9, 14, 20], PACE = [.6, 2.5];                 // PACE: loops a second
const flies = ({ lang, species, form }) => lang === 'ar' && (species === 0 || (species === 4 && form > 0));
/* gait: loops walked so far. moved: pixels in this step of dt seconds. */
export const stepGait = (gait, creature, moved, dt) =>
  gait + (flies(creature) ? dt / clipsFor(creature).walkR.dur : Math.max(PACE[0] * dt, Math.min(PACE[1] * dt, moved / STRIDE[creature.form])));

/* Which frame to show, and how to push it about. t: seconds. act: one of the clips of STILL_AT, instead of standing
   or walking. walking, right: on the move, and which way. gait: loops walked so far, from stepGait().
   idle: { move, p, dir, travel } while an idle move is under way, with pose from idlePose() or stillPose().
   still: reduced motion. eyes: 'shut' or 'asleep' when something else closes them.
   Returns { clip, col, sx, sy, lean, x, lift }: x is forwards, in pixels. */
export function frameFor(creature, { t = 0, gait = 0, walking = false, right = false, idle = null, pose = null, still = false, eyes = '', act = '' } = {}){
  const clips = clipsFor(creature);
  const show = (clip, col, how = {}) => ({ clip, col, sx: 1, sy: 1, lean: 0, x: 0, lift: 0, ...how });
  const walk = (way, loops) => { const clip = way ? 'walkR' : 'walkL'; return { clip, col: still ? 0 : at(clips[clip], loops) }; };

  if (act) return show(act, still ? Math.floor(STILL_AT[act] * clips[act].frames) : loop(clips[act], t));
  if (!pose){
    if (eyes === 'asleep') return show('sleep', still ? 0 : loop(clips.sleep, t));
    if (eyes === 'shut') return show('idle', shut(clips.idle, still ? 0 : t));
    if (walking && !still){ const w = walk(right, gait); return show(w.clip, w.col); }
    return show('idle', still ? 0 : loop(clips.idle, t));
  }

  const { move, p = 0, dir = 1, travel = false } = idle;
  const how = { x: pose.x, lift: pose.lift, lean: pose.lean, sx: pose.sx, sy: pose.sy };
  // naps, and the doze before a dash, are the sheet's own sleeping
  if (move === 'nap' || (move === 'dash' && (still || p < .62))) return show('sleep', still ? 0 : loop(clips.sleep, p * 6), { x: pose.x });
  if (move === 'tail' && !still) return show('turn', at(clips.turn, p * 2), { x: pose.x });      // chasing it
  if (pose.turn > 0 && pose.turn < 1) return show('turn', at(clips.turn, pose.turn), how);
  if (pose.neck) how.sy *= 1 + pose.neck / 35;
  if (pose.head){ how.sy *= 1 - pose.head.dy * .04; how.x += Math.round(pose.head.dx / 2); }
  if (pose.muzzle){ how.sy *= 1 - pose.muzzle[1] * .05; how.x += Math.round(pose.muzzle[0] / 2); }
  if (travel){
    how.lean *= dir;
    if (move === 'dash' && !still){ const w = walk((p < .84 ? dir : -dir) > 0, t * PACE[1]); return show(w.clip, w.col, { ...how, lean: 0 }); }
  }
  return show('idle', pose.frame === 2 ? shut(clips.idle, still ? 0 : t) : still ? 0 : loop(clips.idle, t), how);
}
