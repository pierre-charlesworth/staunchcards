/* Renaming the floor's creature from the menu. */
import { $ } from '../dom.js';
import { L } from '../state.js';
import { petName } from '../pet.js';
import { fullName } from '../pet-core.js';
import { dispatch } from '../actions.js';

const button = $('renameBtn'), form = $('renameForm'), input = $('renameInput');

export function setRename(open){
  form.hidden = !open;
  button.setAttribute('aria-expanded', String(open));
  if (open){ input.value = petName(L.id)?.nick ?? ''; input.focus(); }
}
/* The button shows only when there is a creature to name. */
export function renderRename(){
  const pet = petName(L.id);
  button.hidden = !pet;
  button.textContent = pet ? 'Rename ' + fullName(pet.species, pet.nick) : '';
  if (!pet) setRename(false);
}
button.addEventListener('click', () => setRename(form.hidden));
$('renameCancel').addEventListener('click', () => setRename(false));
form.addEventListener('submit', e => {
  e.preventDefault();
  const name = input.value;
  setRename(false);
  dispatch({ type: 'name', lang: L.id, name });
  button.focus({ preventScroll: true });
});
