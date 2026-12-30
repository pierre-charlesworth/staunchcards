import { get as read, set as write } from './storage.js';

/* Look preferences: light/dark/auto theme, and whether romanisation shows. index.html applies both before first paint. */
export const THEME_KEY = 'vocab-theme-v1', ROM_KEY = 'vocab-rom-v1', SOUND_KEY = 'vocab-sound-v1', SAY_KEY = 'vocab-say-v1', MIX_KEY = 'vocab-mix-v1';
const BG = { light: '#e9e4d4', dark: '#1d1a28' };

export const loadTheme = () => { const t = read(THEME_KEY); return t === 'light' || t === 'dark' ? t : 'auto'; };
export const romShown = () => read(ROM_KEY) !== 'false';
export const soundOn = () => read(SOUND_KEY) === 'true';        // off until asked for
export const sayOn = () => read(SAY_KEY) === 'true';            // likewise
export const mixOn = () => read(MIX_KEY) !== 'false';          // on until switched off

export function applyPrefs(){
  const theme = loadTheme(), root = document.documentElement;
  if (theme === 'auto') delete root.dataset.theme; else root.dataset.theme = theme;
  root.dataset.rom = romShown() ? 'on' : 'off';
  for (const m of document.querySelectorAll('meta[name="theme-color"]'))
    m.content = BG[theme] || BG[m.media.includes('dark') ? 'dark' : 'light'];
  for (const b of document.querySelectorAll('[data-theme-pick]')) b.setAttribute('aria-pressed', String(b.dataset.themePick === theme));
  document.getElementById('romBtn').setAttribute('aria-pressed', String(romShown()));
  document.getElementById('soundBtn').setAttribute('aria-pressed', String(soundOn()));
  document.getElementById('sayBtn').setAttribute('aria-pressed', String(sayOn()));
  document.getElementById('mixBtn').setAttribute('aria-pressed', String(mixOn()));
}
export const chooseTheme = t => { write(THEME_KEY, t); applyPrefs(); };
export const toggleRom = () => { write(ROM_KEY, String(!romShown())); applyPrefs(); };
export const toggleSound = () => { write(SOUND_KEY, String(!soundOn())); applyPrefs(); };
export const toggleMix = () => { write(MIX_KEY, String(!mixOn())); applyPrefs(); };
export const toggleSay = () => { write(SAY_KEY, String(!sayOn())); applyPrefs(); };
