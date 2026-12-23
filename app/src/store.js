// Everything is kept on this device: the current band in localStorage, the rest in IndexedDB.
import { TUNES, tuneById, eventsOf } from './core/tunes.js';
import { shareOut } from './core/arrange.js';
import { giveSound } from './audio.js';
import { letter } from './core/shapes.js';
const KEYS = ['Space', 'Enter', 'KeyF', 'KeyJ', 'KeyA', 'KeyL', 'KeyT', 'KeyP'], VO = ['horn', 'bell', 'string', 'voice', 'reed', 'wood', 'horn', 'bell'];
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const newPlayer = (seat, kind = 'here') => ({ pid: newId(), seat, name: '', voice: VO[seat], kind, input: { type: 'key', code: KEYS[seat] }, gap: 0.8, spread: 0.09, lead: 0, shake: 0.08, cue: false, buzz: false, hold: false });
export const nameOf = (p) => p.name.trim() || (p.kind === 'standin' ? `Stand-in ${letter(p.seat)}` : `Player ${letter(p.seat)}`);
export const quickBand = (n) => (n === 1 ? [0, 1, 2, 3].map((s) => newPlayer(s, s ? 'standin' : 'here')) : n === 2 ? [0, 1, 2, 3].map((s) => newPlayer(s, s > 1 ? 'standin' : 'here')) : Array.from({ length: n }, (_, s) => newPlayer(s)));

// bench: people in this band who aren't here today. Their settings stay, their notes go to the others.
const fresh = () => ({ band: quickBand(1), bench: [], bandId: 'first', bandName: '', tuneId: 'ode', bpm: null, turn: 'note', style: 'pass', low: true, waits: true, still: null, swaps: {}, concert: null });
let S; try { S = { ...fresh(), ...JSON.parse(localStorage.getItem('one-note-each') || '{}') }; if (!Array.isArray(S.band) || !S.band.length) S = fresh(); for (const p of S.band) p.pid ||= newId(); } catch { S = fresh(); }
export const session = S;
let own = null; // the hand-written tune in use
let bandT; const bandRow = () => ({ id: S.bandId, name: S.bandName, players: structuredClone(S.band), bench: structuredClone(S.bench), at: Date.now() });
export const saveBand = () => { clearTimeout(bandT); bandT = null; return put('bands', bandRow()).catch(() => {}); };
export const keep = () => { try { localStorage.setItem('one-note-each', JSON.stringify(S)); } catch { /* private window: carry on without saving */ } clearTimeout(bandT); bandT = setTimeout(saveBand, 250); };
export const bandTitle = (b = { name: S.bandName }) => b.name.trim() || 'My band';
/** Puts a saved band on stage. The one that was there is saved first. */
export async function useBand(b) { if (S.bandId !== b.id) await saveBand(); S.bandId = b.id; S.bandName = b.name; S.band = structuredClone(b.players); S.bench = structuredClone(b.bench || []); S.swaps = {}; keep(); }
export async function newBand(players, name = '') { await saveBand(); S.bandId = newId(); S.bandName = name; S.band = players; S.bench = []; S.swaps = {}; keep(); return S.bandId; }
/** Marks somebody here or not here today. Returns false if they are the last one on stage. */
export function callUp(pid, here) {
  const from = here ? S.bench : S.band, to = here ? S.band : S.bench, i = from.findIndex((p) => p.pid === pid); if (i < 0) return true; if (!here && S.band.length === 1) return false;
  to.push(...from.splice(i, 1)); S.band.sort((a, b) => a.seat - b.seat); S.swaps = {}; keep(); return true;
}
export const currentTune = () => tuneById(S.tuneId) || own || TUNES[0];
export function useTune(t, bpm = null) { if (!t.builtin) own = t; S.tuneId = t.id; S.bpm = bpm; S.swaps = {}; relay = null; keep(); }
export const bpmOf = () => S.bpm || currentTune().bpm;
export const findTune = async (id) => tuneById(id) || (await get('tunes', id).catch(() => null)) || null;

const memo = new Map();
/**
 * The current share-out, worked out once per change. Hand-made swaps are laid on top.
 * If the tune waits for people, notes nobody could reach in time are given out too:
 * whoever has had the longest rest gets them, and the tune stops until they are ready.
 */
export const arrangement = (waits = S.waits) => shareFor(currentTune(), bpmOf(), { waits, swaps: S.swaps });
export function shareFor(tune, bpm = tune.bpm, { waits = false, swaps = {}, band = S.band } = {}) {
  const k = JSON.stringify([tune.id, tune.notes.length, tune.notes, bpm, S.turn, S.style, S.low, band.map((p) => [p.gap, p.spread]), swaps, waits]);
  if (memo.has(k)) return memo.get(k);
  const events = eventsOf(tune, S.low), r = shareOut(events, band, { bpm, bar: tune.bar, pickup: tune.pickup, turn: S.turn, style: S.style });
  let given = 0;
  if (waits) { const last = band.map(() => -1e9); r.assign.forEach((p, i) => { const t = (events[i].t * 60) / bpm; if (p < 0) { p = 0; band.forEach((b, j) => { if ((t - last[j]) / b.gap > (t - last[p]) / band[p].gap) p = j; }); r.assign[i] = p; given++; } last[p] = t; }); }
  for (const [i, p] of Object.entries(swaps)) if (events[i] && p < band.length) r.assign[i] = p;
  const v = { tune, bpm, events, ...r, given, covered: r.assign.filter((p) => p >= 0).length }; if (memo.size > 40) memo.clear(); memo.set(k, v); return v;
}
/** A tune that arrived by link: some chairs already recorded, one being filled now. */
export let relay = null; export const setRelay = (r) => { relay = r; };

/** What goes on a print about each player, enough to learn from later. */
export const onPrint = (p) => ({ name: nameOf(p), seat: p.seat, voice: p.voice, soundId: p.soundId, pid: p.pid, gap: p.gap, lead: p.lead, ...(p.kind === 'standin' ? { standin: true } : {}) });

let dbp; const STORES = ['takes', 'tunes', 'sounds', 'bands', 'concerts'];
const db = () => (dbp ||= new Promise((ok, no) => { const r = indexedDB.open('one-note-each', 2); r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); }; r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; ok(r.result); }; r.onerror = () => no(r.error); }));
const tx = async (s, m, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(s, m), r = f(t.objectStore(s)); t.oncomplete = () => ok(r?.result); t.onerror = () => no(t.error); }); };
export const put = (s, v) => tx(s, 'readwrite', (o) => o.put(v)); export const get = (s, id) => tx(s, 'readonly', (o) => o.get(id)); export const all = (s) => tx(s, 'readonly', (o) => o.getAll()); export const del = (s, id) => tx(s, 'readwrite', (o) => o.delete(id));
export async function boot() {
  try { for (const s of await all('sounds')) giveSound(s.id, s); if (!tuneById(S.tuneId)) { own = await get('tunes', S.tuneId); if (!own) S.tuneId = 'ode'; } } catch { if (!tuneById(S.tuneId)) S.tuneId = 'ode'; }
}
