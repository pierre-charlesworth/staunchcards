/* The animations: seconds a loop, and frames in the sprite sheet. No three.js here, so the page can use it alone. */
export const CLIPS = {
  idle: { dur: 4, frames: 16 },
  walkR: { dur: .8, frames: 8 }, walkL: { dur: .8, frames: 8 },
  sleep: { dur: 3, frames: 8 },
  turn: { dur: 2.4, frames: 16 },
};
/* The bees' wings change every frame, so they need many more of them to buzz. */
const BUZZ = {
  idle: { dur: 2, frames: 32 },
  walkR: { dur: .8, frames: 12 }, walkL: { dur: .8, frames: 12 },
  sleep: CLIPS.sleep,
  turn: { dur: 2.4, frames: 32 },
};
export const clipsFor = f => f.lang === 'ar' && f.species === 0 ? BUZZ : CLIPS;
