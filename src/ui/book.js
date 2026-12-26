/* The collection book, at the foot of the sanctuary section: every line and form of each language. A form met is in colour
   with its name (its rare colour and a star, if it has been had in rare); the rest are plain shapes. Nothing moves. */
import { $ } from '../dom.js';
import { LANGS } from '../state.js';
import { book } from '../pet.js';
import { spriteRow } from '../pet-core.js';
import { drawCreature, PAD } from './pet-draw.js';
import { sheetFor } from './sheets.js';

const W = 36, H = 32 + PAD;
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

function cell(lang, c){
  const box = el('figure', c.met ? 'met' : 'unmet'), canvas = el('canvas');
  canvas.width = W; canvas.height = H;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', !c.met ? 'Not met yet' : c.name + (c.rare ? ', rare colour' : ''));
  const sheet = sheetFor(c.met && c.rare);
  if (sheet.complete){
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    drawCreature(ctx, sheet, { x: W / 2, y: H - 3, lang, species: c.s, form: c.f, row: spriteRow(lang, c.s, c.f) });
    if (!c.met){                                                    // a silhouette, readable in both themes
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = 'rgba(128,120,140,.55)';
      ctx.fillRect(0, 0, W, H);
    }
  }
  const caption = el('figcaption', '', c.met ? c.name + (c.rare ? ' ★' : '') : '?');
  caption.setAttribute('aria-hidden', 'true');
  box.append(canvas, caption);
  return box;
}

export function renderBook(){
  $('book').replaceChildren(el('h2', '', 'Book'), ...book(LANGS).flatMap(part => {
    const grid = el('div', 'book-grid');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', part.language);
    grid.append(...part.lines.flat().map(c => cell(part.lang, c)));
    return [el('p', 'note', part.language), grid];
  }));
}
