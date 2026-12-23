// What earlier performances suggest for next time. It changes how notes are offered, never how anyone is judged.
import { median } from './measure.js';
import { eventsOfTake } from './take.js';
const two = (x) => Math.round(x * 100) / 100;

/** One entry per performance this person was in, oldest first. offs are seconds from the written place. */
export function landings(takes, pid) {
  return takes.filter((t) => t.players.some((p) => p.pid === pid && !p.standin)).sort((a, b) => a.date - b.date).map((t) => {
    const k = t.players.findIndex((p) => p.pid === pid), p = t.players[k], mine = t.assign.map((a, i) => (a === k ? i : -1)).filter((i) => i >= 0);
    return { id: t.id, date: t.date, title: t.tune.title, waits: !!t.waits, gap: p.gap, lead: p.lead || 0, given: mine.length, played: mine.filter((i) => t.hits[i]).length, offs: mine.filter((i) => t.hits[i] && !t.hits[i].auto).map((i) => t.hits[i].off) };
  });
}
/**
 * Up to two suggestions for a player, from performances where the tune kept going.
 * delay = how long after the cue they press, whatever the cue was set to then.
 */
export function advice(player, takes) {
  const L = landings(takes, player.pid).filter((x) => !x.waits), out = [], now = player.lead || 0;
  const last = L.slice(-3), delays = last.flatMap((x) => x.offs.map((o) => o + x.lead));
  if (delays.length >= 8) { const want = Math.min(1.2, Math.max(-0.4, two(median(delays)))); if (Math.abs(want - now) >= 0.08) out.push({ kind: 'lead', to: want, by: two(Math.abs(want - now)), sooner: want > now, from: delays.length }); }
  const same = L.filter((x) => Math.abs(x.gap - player.gap) < 0.051).slice(-3), given = same.reduce((a, x) => a + x.given, 0), played = same.reduce((a, x) => a + x.played, 0);
  if (given >= 8 && played / given < 0.75) out.push({ kind: 'room', to: Math.min(8, Math.round(player.gap * 13) / 10), given, played });
  else if (same.length >= 3 && given >= 12 && played === given && player.gap > 0.4) out.push({ kind: 'more', to: Math.max(0.3, Math.round(player.gap * 8.5) / 10), given, played });
  return out;
}
/** The line of a tune (two bars or so) where most notes stayed silent, or null if none did. */
export function quietLine(take, rows) {
  const ev = eventsOfTake(take); let best = null;
  rows.forEach((r, k) => { const n = ev.filter((e, i) => e.t >= r.t - 1e-6 && e.t < r.end - 1e-6 && !take.hits[i]).length; if (n && (!best || n > best.silent)) best = { row: k, silent: n }; });
  return best;
}
/** Practice speeds: start easy, step up after a whole pass, ease back after two broken ones. */
export function nextPace(now, { silent, broken }) { if (!silent) return { pace: Math.min(1, two(now + 0.1)), broken: 0 }; return broken + 1 >= 2 ? { pace: Math.max(0.5, two(now - 0.1)), broken: 0 } : { pace: now, broken: broken + 1 }; }
