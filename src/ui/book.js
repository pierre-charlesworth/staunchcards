/* The collection book, at the foot of the sanctuary section: every line and form of each language. A form met is in colour
   with its name (its rare colour and a star, if it has been had in rare); the rest are plain shapes. Nothing moves. */
import { $ } from '../dom.js';
import { el } from './el.js';
import { LANGS } from '../state.js';
import { book, treasuresFound } from '../pet.js';
import { TREASURES } from '../pet-core.js';
import { drawCreature, onArt } from './pet-draw.js';
import { CELL, FEET, frameFor } from '../pet-sheets.js';

onArt(() => { if (!$('sanctuaryBody').hidden) renderBook(); });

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

const SHEET = 16, ALL = Object.values(TREASURES).flat();     // cells in the order of the sheet
const sheet = new Image();
sheet.onload = () => { if (!$('sanctuaryBody').hidden) renderBook(); };
sheet.src = import.meta.env.BASE_URL + 'pet/treasures.png';

function treasure(t, met){
  const box = el('figure', met ? 'met' : 'unmet'), canvas = el('canvas');
  canvas.width = canvas.height = SHEET;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', met ? t.name : 'Not found yet');
  const ctx = canvas.getContext('2d');
  if (sheet.complete && sheet.naturalWidth){
    ctx.drawImage(sheet, ALL.indexOf(t) * SHEET, 0, SHEET, SHEET, 0, 0, SHEET, SHEET);
    if (!met){
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = 'rgba(128,120,140,.55)';
      ctx.fillRect(0, 0, SHEET, SHEET);
    }
  }
  const caption = el('figcaption', '', met ? t.name : 'Not found yet');
  caption.setAttribute('aria-hidden', 'true');
  box.append(canvas, caption);
  return box;
}
function treasureParts(){
  return LANGS.filter(({ id }) => TREASURES[id]).flatMap(({ id, name }) => {
    const grid = el('div', 'book-grid treasure-grid'), found = treasuresFound(id);
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', name + ' treasures');
    grid.append(...TREASURES[id].map(t => treasure(t, found.includes(t.id))));
    return [el('p', 'note', name), grid];
  });
}

export function renderBook(){
  $('book').replaceChildren(el('h2', '', 'Book'), ...book(LANGS).flatMap(part => {
    const grid = el('div', 'book-grid');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', part.language);
    grid.append(...part.lines.flat().map(c => cell(part.lang, c)));
    return [el('p', 'note', part.language), grid];
  }), el('h2', '', 'Treasures'), ...treasureParts());
}
