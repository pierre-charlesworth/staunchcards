/* The sprite sheets every drawing of a creature shares. onSheets(fn) calls fn as each one arrives. */
const waiting = [];
function load(name){
  const image = new Image();
  image.onload = () => waiting.forEach(fn => fn());
  image.src = import.meta.env.BASE_URL + 'pet/' + name;
  return image;
}
const normal = load('sprites.png'), rare = load('sprites-rare.png');
export const eggSheet = load('eggs.png');
export const sheetFor = isRare => isRare ? rare : normal;
export const onSheets = fn => { waiting.push(fn); };
