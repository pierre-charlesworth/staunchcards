/* The milestone bar: announces anything newly earned, once. */
import { $ } from '../dom.js';
import { claimAwards } from '../awards.js';

export function announceAwards(){
  const won = claimAwards();                        // empty on every later call, so the bar is left as it is
  if (!won.length) return;
  $('awardText').textContent = won.map(a => '🏅 ' + a.name + ': ' + a.when).join('\n');
  $('award').hidden = false;
}
