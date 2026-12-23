// Wood type: every line of a poster is set as large as the sheet allows, using the face's own widths.
export const POSTER = "'Bowlby One',sans-serif", CAP = 0.742;
const W = { ' ': 0.35, '!': 0.387, '&': 0.886, "'": 0.392, '’': 0.354, '(': 0.406, ')': 0.408, ',': 0.359, '-': 0.419, '.': 0.378, '/': 0.393, ':': 0.376, '?': 0.547, 0: 0.714, 1: 0.771, 2: 0.712, 3: 0.71, 4: 0.7, 5: 0.717, 6: 0.711, 7: 0.714, 8: 0.708, 9: 0.711, A: 0.8, B: 0.767, C: 0.76, D: 0.805, E: 0.638, F: 0.618, G: 0.821, H: 0.808, I: 0.411, J: 0.675, K: 0.804, L: 0.618, M: 1.071, N: 0.843, O: 0.803, P: 0.746, Q: 0.802, R: 0.762, S: 0.725, T: 0.644, U: 0.789, V: 0.759, W: 1.04, X: 0.781, Y: 0.744, Z: 0.681 };
/** Width in ems of a line in capitals. Accents take their letter's width; other scripts get a safe guess. */
export const widthOf = (s) => [...s.toUpperCase().normalize('NFD')].reduce((a, c) => a + (/[\u0300-\u036f]/.test(c) ? 0 : (W[c] ?? 1)), 0);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Splits a title into at most `max` lines of similar length. */
export function splitTitle(title, max = 3) {
  const w = title.trim().split(/\s+/).filter(Boolean); if (!w.length) return ['Untitled']; if (w.length === 1) return w;
  let best = [w.join(' ')], score = -Infinity;
  const go = (i, lines) => {
    if (i === w.length) { const L = lines.map((l) => widthOf(l.join(' '))), s = -Math.max(...L) - 0.35 * lines.length - 0.25 * (Math.max(...L) - Math.min(...L)); if (s > score) { score = s; best = lines.map((l) => l.join(' ')); } return; }
    if (lines.length) go(i + 1, [...lines.slice(0, -1), [...lines.at(-1), w[i]]]);
    if (lines.length < max) go(i + 1, [...lines, [w[i]]]);
  };
  if (w.length <= 10) go(0, []); return best;
}
/** Sets lines to fill `width`, never taller than `height` altogether. Returns {svg, h}. */
export function setLines(lines, { x = 0, y = 0, width, height = Infinity, fill, gap = 0.13, maxSize = Infinity, align = 'start' }) {
  const low = (i) => (/[,;]$/.test(lines[i - 1]) ? 0.13 : 0); // room for a comma's tail
  let sizes = lines.map((l) => Math.min(maxSize, width / widthOf(l)));
  const tall = (z) => z.reduce((a, s, i) => a + s * CAP + (i ? s * (gap + low(i)) : 0), 0), t = tall(sizes); if (t > height) sizes = sizes.map((s) => (s * height) / t);
  let at = y, out = ''; const ax = align === 'middle' ? x + width / 2 : x;
  lines.forEach((l, i) => { const s = sizes[i]; at += s * CAP + (i ? s * (gap + low(i)) : 0); out += `<text x="${ax.toFixed(1)}" y="${at.toFixed(1)}" font-size="${s.toFixed(2)}"${align === 'middle' ? ' text-anchor="middle"' : ''}>${esc(l.toUpperCase())}</text>`; });
  return { svg: `<g font-family="${POSTER}" fill="${fill}">${out}</g>`, h: at - y };
}
