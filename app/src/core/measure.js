// Turns a short try-out into three numbers: gap, lead, spread.
export const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mad = (a) => { const m = median(a); return 1.4826 * median(a.map((x) => Math.abs(x - m))); };

/** Removes presses that follow another within `ms`: a shake of the hand, or a bouncing switch. */
export function dropShakes(times, s) { const out = []; for (const t of times) if (!out.length || t - out[out.length - 1] >= s) out.push(t); return out; }

/** Finds the shake setting: if very short gaps form their own cluster, sit just above it. */
export function shakeOf(times) {
  const g = times.slice(1).map((t, i) => t - times[i]); if (g.length < 3) return 0.08;
  const tiny = g.filter((x) => x < 0.2), rest = g.filter((x) => x >= 0.2);
  if (!tiny.length || !rest.length || median(rest) < 2.5 * Math.max(...tiny)) return 0.08;
  return Math.min(0.3, Math.max(...tiny) * 1.4);
}

/** cues and presses in seconds. Each cue takes the nearest unused press within half the cue spacing either side. */
export function timing(cues, presses) {
  const every = cues.length > 1 ? median(cues.slice(1).map((c, i) => c - cues[i])) : 2, used = new Set(), off = [];
  for (const c of cues) {
    let b = -1, d = every / 2;
    presses.forEach((p, i) => { if (!used.has(i) && p - c > -every * 0.3 && Math.abs(p - c) < d + every * 0.2) { const e = Math.abs(p - c); if (b < 0 || e < Math.abs(presses[b] - c)) b = i; } });
    if (b >= 0) { used.add(b); off.push(presses[b] - c); }
  }
  return { lead: median(off), spread: off.length > 2 ? mad(off) : 0.12, met: off.length, of: cues.length };
}

/** Comfortable gap: slower than three quarters of the gaps they chose themselves. */
export function gapOf(presses) {
  const g = presses.slice(1).map((t, i) => t - presses[i]).sort((a, b) => a - b);
  if (g.length < 2) return g.length ? g[0] * 1.15 : 4;
  return g[Math.min(g.length - 1, Math.ceil(g.length * 0.75))] * 1.1;
}

export function tryOut({ cues, onCue, free }) {
  const shake = Math.max(shakeOf(onCue), shakeOf(free));
  const t = timing(cues, dropShakes(onCue, shake)), gap = gapOf(dropShakes(free, shake));
  return { gap: clamp(round(gap), 0.2, 8), lead: clamp(round(t.lead), -0.4, 1.2), spread: clamp(round(t.spread), 0.02, 0.8), shake: round(shake), met: t.met, of: t.of };
}
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)); const round = (x) => Math.round(x * 100) / 100;
export const PACES = [
  { id: 'quick', gap: 0.35, spread: 0.05, name: 'Quick', note: 'several presses a second' },
  { id: 'steady', gap: 0.8, spread: 0.09, name: 'Steady', note: 'about one a second' },
  { id: 'moment', gap: 1.8, spread: 0.16, name: 'Takes a moment', note: 'one every two seconds' },
  { id: 'long', gap: 3.5, spread: 0.25, name: 'Needs a long gap', note: 'one every three or four seconds' },
];
export const paceName = (gap) => PACES.reduce((a, b) => (Math.abs(Math.log(b.gap / gap)) < Math.abs(Math.log(a.gap / gap)) ? b : a)).name;
