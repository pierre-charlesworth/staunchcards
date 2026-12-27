/* Small page-building helpers shared by the menu sections. */
export const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
/* A day key ('2026-03-07') as a short date, with the year if asked for. */
export const niceDate = (key, year) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', ...(year && { year: 'numeric' }) });
};
