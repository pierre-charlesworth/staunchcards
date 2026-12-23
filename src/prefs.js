/* Look preferences: light/dark/auto theme, and whether romanisation shows. index.html applies both before first paint. */
export const THEME_KEY = 'vocab-theme-v1', ROM_KEY = 'vocab-rom-v1';
const BG = { light: '#f1f1f1', dark: '#222222' };
const read = k => { try { return localStorage.getItem(k); } catch(e){ return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch(e){} };

export const loadTheme = () => { const t = read(THEME_KEY); return t === 'light' || t === 'dark' ? t : 'auto'; };
export const romShown = () => read(ROM_KEY) !== 'false';

export function applyPrefs(){
  const theme = loadTheme(), root = document.documentElement;
  if (theme === 'auto') delete root.dataset.theme; else root.dataset.theme = theme;
  root.dataset.rom = romShown() ? 'on' : 'off';
  for (const m of document.querySelectorAll('meta[name="theme-color"]'))
    m.content = BG[theme] || BG[m.media.includes('dark') ? 'dark' : 'light'];
  for (const b of document.querySelectorAll('[data-theme-pick]')) b.setAttribute('aria-pressed', String(b.dataset.themePick === theme));
  document.getElementById('romBtn').setAttribute('aria-pressed', String(romShown()));
}
export const chooseTheme = t => { write(THEME_KEY, t); applyPrefs(); };
export const toggleRom = () => { write(ROM_KEY, String(!romShown())); applyPrefs(); };
