// A take is one performance: who played, what they were given, and where each note landed.
import { tuneById, eventsOf } from './tunes.js';

/** take: {v, tune, low, bpm, players:[{name, seat, voice}], assign, hits:[{off, auto}|null], date, id} */
export const eventsOfTake = (take) => eventsOf(take.tune, take.low);
export function timesOf(take) {
  const ev = eventsOfTake(take), s = 60 / take.bpm;
  return ev.map((e, i) => (take.hits[i] ? { i, at: Math.max(0, e.t * s + take.hits[i].off), d: e.d * s, p: e.p, player: take.assign[i], auto: !!take.hits[i].auto } : null)).filter(Boolean);
}
export function countOf(take) {
  let sounded = 0, silent = 0, live = 0; const open = new Set();
  take.hits.forEach((h, i) => { if (h) { sounded++; if (!h.auto) live++; } else { silent++; if (take.assign[i] >= 0) open.add(take.assign[i]); } });
  const alive = new Set(take.assign.filter((p, i) => take.hits[i]));
  return { sounded, silent, live, empty: [...open].filter((p) => !alive.has(p)) };
}

const pack = (n) => [Math.round(n.t * 48), Math.round(n.d * 48), n.p];
export function toPlain(take) {
  const t = take.tune;
  return [1, t.builtin ? t.id : [t.title, t.bar, t.pickup, t.tonic, t.minor ? 1 : 0, t.low, t.notes.flatMap(pack)], take.bpm, take.low ? 1 : 0,
    take.players.map((p) => [p.name, p.seat, p.voice === 'own' ? 'voice' : p.voice]), take.assign.map((a) => (a < 0 ? '-' : a)).join(''),
    take.hits.map((h) => (h ? (h.auto && !h.off ? 'a' : Math.round(h.off * 100)) : 0.5)), take.date];
}
const bad = () => { throw new Error('This link is damaged or cut short. Ask for it again.'); };
const num = (x, lo, hi) => (typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi ? x : bad());
const str = (x, n) => (typeof x === 'string' ? x.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, n) : bad());

/** Links come from strangers, so everything is checked before use. */
export function fromPlain(a) {
  if (!Array.isArray(a) || a[0] !== 1) bad();
  let tune;
  if (typeof a[1] === 'string') tune = tuneById(a[1]) || bad();
  else {
    const [title, bar, pickup, tonic, minor, low, flat] = Array.isArray(a[1]) ? a[1] : bad();
    if (!Array.isArray(flat) || !flat.length || flat.length % 3 || flat.length > 600) bad();
    const notes = []; for (let i = 0; i < flat.length; i += 3) notes.push({ t: num(flat[i], 0, 48 * 1000) / 48, d: num(flat[i + 1], 1, 48 * 32) / 48, p: Math.round(num(flat[i + 2], 24, 108)) });
    tune = { id: 'shared', title: str(title, 60), from: 'Written by hand', bar: num(bar, 1, 12), pickup: num(pickup, 0, 12), tonic: Math.round(num(tonic, 0, 11)), minor: !!minor, low: low === 'chords' ? 'chords' : 'drone', notes: notes.sort((x, y) => x.t - y.t) };
  }
  const bpm = num(a[2], 10, 300), low = !!a[3];
  if (!Array.isArray(a[4]) || !a[4].length || a[4].length > 8) bad();
  const voices = ['horn', 'bell', 'string', 'voice', 'reed', 'wood'];
  const players = a[4].map((p) => (Array.isArray(p) ? { name: str(p[0], 24), seat: Math.round(num(p[1], 0, 7)), voice: voices.includes(p[2]) ? p[2] : 'horn' } : bad()));
  const n = eventsOf(tune, low).length;
  if (typeof a[5] !== 'string' || a[5].length !== n || !Array.isArray(a[6]) || a[6].length !== n) bad();
  const assign = [...a[5]].map((c) => (c === '-' ? -1 : Number(c))); if (assign.some((x) => !(x >= -1 && x < players.length))) bad();
  const hits = a[6].map((h) => (h === 'a' ? { off: 0, auto: true } : h === 0.5 ? null : { off: num(h, -1000, 1000) / 100 }));
  return { v: 1, tune, bpm, low, players, assign, hits, date: num(a[7], 0, 1e14) };
}

const b64 = (u8) => { let s = ''; for (const c of u8) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const un64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const run = async (u8, st) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(st)).arrayBuffer());
export async function encode(plain) { return b64(await run(new TextEncoder().encode(JSON.stringify(plain)), new CompressionStream('deflate-raw'))); }
export async function decode(code) {
  if (code.length > 12000) bad();
  try {
    const st = new Blob([un64(code)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(); const parts = []; let n = 0;
    for (;;) { const { done, value } = await st.read(); if (done) break; n += value.length; if (n > 200000) throw 0; parts.push(value); }
    const all = new Uint8Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
    return JSON.parse(new TextDecoder().decode(all));
  } catch { return bad(); }
}

/** Fits a phone's clock to the count-in: least squares through the taps, robust to one bad tap. */
export function startFromTaps(taps, beat, lead = 0) {
  const est = taps.map((t, i) => t - lead - i * beat).sort((a, b) => a - b); const m = est.length;
  const mid = m > 2 ? est.slice(1, -1) : est; const s = mid.reduce((a, b) => a + b, 0) / mid.length;
  return s + taps.length * beat;
}
