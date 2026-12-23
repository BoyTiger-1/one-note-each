// Everything is kept on this device: the current band in localStorage, takes, tunes and sounds in IndexedDB.
import { TUNES, tuneById, eventsOf } from './core/tunes.js';
import { shareOut } from './core/arrange.js';
import { giveSound } from './audio.js';
import { letter } from './core/shapes.js';
const KEYS = ['Space', 'Enter', 'KeyF', 'KeyJ', 'KeyA', 'KeyL', 'KeyT', 'KeyP'], VO = ['horn', 'bell', 'string', 'voice', 'reed', 'wood', 'horn', 'bell'];
export const newPlayer = (seat, kind = 'here') => ({ seat, name: '', voice: VO[seat], kind, input: { type: 'key', code: KEYS[seat] }, gap: 0.8, spread: 0.09, lead: 0, shake: 0.08, cue: false, buzz: false, hold: false });
export const nameOf = (p) => p.name.trim() || (p.kind === 'standin' ? `Stand-in ${letter(p.seat)}` : `Player ${letter(p.seat)}`);
export const quickBand = (n) => (n === 1 ? [0, 1, 2, 3].map((s) => newPlayer(s, s ? 'standin' : 'here')) : n === 2 ? [0, 1, 2, 3].map((s) => newPlayer(s, s > 1 ? 'standin' : 'here')) : Array.from({ length: n }, (_, s) => newPlayer(s)));

const fresh = () => ({ band: quickBand(1), tuneId: 'ode', bpm: null, turn: 'note', style: 'pass', low: true, waits: true, still: null, swaps: {} });
let S; try { S = { ...fresh(), ...JSON.parse(localStorage.getItem('one-note-each') || '{}') }; if (!Array.isArray(S.band) || !S.band.length) S = fresh(); } catch { S = fresh(); }
export const session = S;
let own = null; // the hand-written tune in use
export const keep = () => { try { localStorage.setItem('one-note-each', JSON.stringify(S)); } catch { /* private window: carry on without saving */ } };
export const currentTune = () => tuneById(S.tuneId) || own || TUNES[0];
export function useTune(t) { if (!t.builtin) own = t; S.tuneId = t.id; S.bpm = null; S.swaps = {}; relay = null; keep(); }
export const bpmOf = () => S.bpm || currentTune().bpm;

const memo = new Map();
/**
 * The current share-out, worked out once per change. Hand-made swaps are laid on top.
 * If the tune waits for people, notes nobody could reach in time are given out too:
 * whoever has had the longest rest gets them, and the tune stops until they are ready.
 */
export function arrangement(waits = S.waits) {
  const tune = currentTune(), bpm = bpmOf(), k = JSON.stringify([tune.id, tune.notes.length, tune.notes, bpm, S.turn, S.style, S.low, S.band.map((p) => [p.gap, p.spread]), S.swaps, waits]);
  if (memo.has(k)) return memo.get(k);
  const events = eventsOf(tune, S.low), r = shareOut(events, S.band, { bpm, bar: tune.bar, pickup: tune.pickup, turn: S.turn, style: S.style });
  let given = 0;
  if (waits) { const last = S.band.map(() => -1e9); r.assign.forEach((p, i) => { const t = (events[i].t * 60) / bpm; if (p < 0) { p = 0; S.band.forEach((b, j) => { if ((t - last[j]) / b.gap > (t - last[p]) / S.band[p].gap) p = j; }); r.assign[i] = p; given++; } last[p] = t; }); }
  for (const [i, p] of Object.entries(S.swaps)) if (events[i] && p < S.band.length) r.assign[i] = p;
  const v = { tune, bpm, events, ...r, given, covered: r.assign.filter((p) => p >= 0).length }; if (memo.size > 20) memo.clear(); memo.set(k, v); return v;
}
/** A tune that arrived by link: some chairs already recorded, one being filled now. */
export let relay = null; export const setRelay = (r) => { relay = r; };

let dbp; const db = () => (dbp ||= new Promise((ok, no) => { const r = indexedDB.open('one-note-each', 1); r.onupgradeneeded = () => { for (const s of ['takes', 'tunes', 'sounds']) r.result.createObjectStore(s, { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
const tx = async (s, m, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(s, m), r = f(t.objectStore(s)); t.oncomplete = () => ok(r?.result); t.onerror = () => no(t.error); }); };
export const put = (s, v) => tx(s, 'readwrite', (o) => o.put(v)); export const get = (s, id) => tx(s, 'readonly', (o) => o.get(id)); export const all = (s) => tx(s, 'readonly', (o) => o.getAll()); export const del = (s, id) => tx(s, 'readwrite', (o) => o.delete(id));
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export async function boot() {
  try { for (const s of await all('sounds')) giveSound(s.id, s); if (!tuneById(S.tuneId)) { own = await get('tunes', S.tuneId); if (!own) S.tuneId = 'ode'; } } catch { if (!tuneById(S.tuneId)) S.tuneId = 'ode'; }
}
