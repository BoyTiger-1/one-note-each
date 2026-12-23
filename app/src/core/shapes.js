// Eight people, eight shapes and eight inks. Shape always carries the meaning; ink only helps.
export const GROUND = '#f8c3cd', INK = '#24122b';
export const SEATS = [
  { shape: 'Pill', ink: '#c3122f' },
  { shape: 'Dome', ink: '#2540c4' },
  { shape: 'Wedge', ink: '#00704a' },
  { shape: 'Block', ink: '#3a1d47' },
  { shape: 'Arch', ink: '#a84000' },
  { shape: 'Leaf', ink: '#8a1a86' },
  { shape: 'Comb', ink: '#006a80' },
  { shape: 'Beads', ink: '#7a5200' },
];
const f = (n) => Math.round(n * 100) / 100;

/** SVG path for a seat's shape, filling the box x,y,w,h. */
export function shapePath(seat, x, y, w, h) {
  const r = Math.min(h, w) / 2, X = x + w, Y = y + h, p = (...a) => a.map((v) => (typeof v === 'number' ? f(v) : v)).join(' ');
  switch (seat % 8) {
    case 0: return p('M', x + r, y, 'H', X - r, 'A', r, h / 2, 0, 0, 1, X - r, Y, 'H', x + r, 'A', r, h / 2, 0, 0, 1, x + r, y, 'Z');
    case 1: { const q = Math.min(w / 2, h); return p('M', x, Y, 'V', y + h, 'A', q, h, 0, 0, 1, x + q, y, 'H', X - q, 'A', q, h, 0, 0, 1, X, Y, 'Z'); }
    case 2: return p('M', x, y, 'L', X, Y, 'H', x, 'Z');
    case 3: return p('M', x, y, 'H', X, 'V', Y, 'H', x, 'Z');
    case 4: { const n = Math.max(1, Math.round(w / (h * 1.5))), u = w / n, q = Math.min(u * 0.28, h * 0.62); let d = p('M', x, y, 'H', X, 'V', Y); for (let i = n - 1; i >= 0; i--) { const c = x + u * (i + 0.5); d += p(' H', c + q, 'A', q, h * 0.62, 0, 0, 0, c - q, Y); } return d + p(' H', x, 'Z'); }
    case 5: return p('M', x, y + h / 2, 'Q', x + w * 0.22, y, x + w / 2, y, 'Q', x + w * 0.78, y, X, y + h / 2, 'Q', x + w * 0.78, Y, x + w / 2, Y, 'Q', x + w * 0.22, Y, x, y + h / 2, 'Z');
    case 6: { const n = Math.max(2, Math.round(w / (h * 0.5))), u = w / n; let d = p('M', x, Y, 'V', y); for (let i = 0; i < n; i++) d += p(' L', x + u * (i + 0.5), y + h * 0.5, 'L', x + u * (i + 1), y); return d + p(' V', Y, 'Z'); }
    default: { const n = Math.max(1, Math.round(w / h)), u = w / n, a = u / 2, b = h / 2; let d = ''; for (let i = 0; i < n; i++) { const c = x + u * i; d += p(i ? ' M' : 'M', c, y + b, 'A', a, b, 0, 0, 1, c + u, y + b, 'A', a, b, 0, 0, 1, c, y + b, 'Z'); } return d; }
  }
}

/** Vertical placing for a set of events: low notes sit on their own floor. Returns y(event) in 0..1 (0 = top). */
export function heights(events) {
  const ps = events.filter((e) => e.role !== 'low').map((e) => e.p), lo = Math.min(...ps), hi = Math.max(...ps), n = Math.max(1, hi - lo);
  return (e) => (e.role === 'low' ? 1 : (hi - e.p) / n);
}
export const letter = (seat) => 'ABCDEFGH'[seat % 8];
