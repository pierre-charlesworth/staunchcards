/* The collection book, at the foot of the sanctuary section: every line and form of each language. A form met is in colour
   with its name (its rare colour and a star, if it has been had in rare); the rest are plain shapes. Nothing moves. */
import { $ } from '../dom.js';
import { LANGS } from '../state.js';
import { book } from '../pet.js';
import { drawCreature, onArt } from './pet-draw.js';
import { CELL, FEET, frameFor } from '../pet-sheets.js';

onArt(() => { if (!$('sanctuaryBody').hidden) renderBook(); });
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

function cell(lang, c){
  const box = el('figure', c.met ? 'met' : 'unmet'), canvas = el('canvas');
  canvas.width = canvas.height = CELL;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', !c.met ? 'Not met yet' : c.name + (c.rare ? ', rare colour' : ''));
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const show = frameFor({ lang, species: c.s }, { still: true });
  if (drawCreature(ctx, { x: CELL / 2, y: CELL - FEET - 2, lang, species: c.s, form: c.f, rare: c.met && c.rare, show }) && !c.met){
    ctx.globalCompositeOperation = 'source-in';                     // a silhouette, readable in both themes
    ctx.fillStyle = 'rgba(128,120,140,.55)';
    ctx.fillRect(0, 0, CELL, CELL);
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
