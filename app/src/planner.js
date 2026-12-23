// Gathers everything a concert needs to know from the saved band, tunes and prints.
import { session as S, all, get, put, findTune, shareFor, nameOf, newId, useTune } from './store.js';
import { toDo, minutesOf, bill, stamp } from './core/concert.js';
import { figure } from './figures.js';

export const saveConcert = (c) => put('concerts', c);
export function freshConcert(name) { const d = new Date(); d.setDate(d.getDate() + 7); d.setHours(14, 0, 0, 0); return { id: newId(), name: name || 'Our concert', date: stamp(d), place: '', weekly: false, bandId: S.bandId, items: [], note: '', made: Date.now() }; }
export async function gather(c) {
  const onStage = c.bandId === S.bandId, saved = onStage ? null : await get('bands', c.bandId).catch(() => null), row = onStage || !saved ? { id: S.bandId, name: S.bandName, players: S.band, bench: S.bench } : saved;
  const takes = await all('takes').catch(() => []), items = [];
  for (const x of c.items) { const tune = await findTune(x.tuneId); if (!tune) continue; const bpm = x.bpm || tune.bpm, a = shareFor(tune, bpm, { band: row.players }); items.push({ ...x, tune, bpm, missing: a.events.length - a.covered, total: a.events.length, played: takes.some((t) => t.tune.id === tune.id && t.bandId === row.id) }); }
  const mine = takes.filter((t) => t.concertId === c.id).sort((a, b) => a.date - b.date);
  return { c, band: row, onStage, items, takes: mine, minutes: minutesOf(items), todo: toDo({ band: row, here: row.players, items }) };
}
export const billOf = ({ c, band, items }) => bill(c, { titles: items.map((x) => x.tune.title), figures: band.players.map((p) => figure(p.seat, p.voice)), names: band.players.map(nameOf) });
/** Sets the stage for one tune of a concert. Returns false when the running order is finished. */
export async function cue(c, slot) { const x = c.items[slot], t = x && (await findTune(x.tuneId)); if (!t) return false; S.concert = { id: c.id, slot }; useTune(t, x.bpm || null); return true; }
