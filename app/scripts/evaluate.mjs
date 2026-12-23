// Recreates src/data/evaluation.json. Simulated bands, fixed seed. About half a minute.
import { writeFileSync } from 'node:fs';
import { TUNES, eventsOf } from '../src/core/tunes.js';
import { shareOut, mostNotes, takeTurns } from '../src/core/arrange.js';
import { Performance } from '../src/core/perform.js';
let seed = 2027; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), pick = (a) => a[Math.floor(rnd() * a.length)];
const QUICK = [0.3, 0.4, 0.5, 0.7, 0.9], SLOW = [1.5, 2, 2.5, 3, 4, 5], EACH = 20;
const groups = [['No one needs long', 'gaps under a second', () => 0], ['One person does', '1.5 to 5 seconds', () => 1], ['Half the band does', '', (n) => Math.max(1, Math.floor(n / 2))], ['Everyone does', '', (n) => n]];
const tot = { full: 0, fullT: 0, ours: 0, turns: 0, all: 0, exact: 0, runs: 0, gap: 0 }, out = [];
for (const [name, note, slow] of groups) {
  let a = 0, t = 0, all = 0, f = 0, ft = 0;
  for (let b = 0; b < EACH; b++) {
    const n = 2 + (b % 7), k = slow(n), band = Array.from({ length: n }, (_, i) => ({ gap: pick(i < k ? SLOW : QUICK), spread: 0.05 + rnd() * 0.2 }));
    for (const tune of TUNES) { const ev = eventsOf(tune, true), o = { bpm: tune.bpm, bar: tune.bar, pickup: tune.pickup, width: 60 }, r = shareOut(ev, band, o); const tt = takeTurns(ev, band, o).filter((x) => x >= 0).length; a += r.covered; t += tt; if (r.covered === ev.length) f++; if (tt === ev.length) ft++; all += ev.length; tot.runs++; if (r.exact) tot.exact++; if (r.exact && r.covered < r.best) tot.gap++; }
  }
  const m = EACH * TUNES.length; out.push({ name, note, ours: Math.round((100 * f) / m), turns: Math.round((100 * ft) / m), notes: [Math.round((100 * a) / all), Math.round((100 * t) / all)] }); tot.full += f; tot.fullT += ft; tot.ours += a; tot.turns += t; tot.all += all;
}
// Exact answer against every possible sharing, on small cases.
const brute = (times, gaps) => { let best = 0; const go = (i, last, c) => { if (i === times.length) { best = Math.max(best, c); return; } go(i + 1, last, c); gaps.forEach((g, p) => { if (times[i] - last[p] >= g - 1e-6) { const l = last.slice(); l[p] = times[i]; go(i + 1, l, c + 1); } }); }; go(0, gaps.map(() => -1e9), 0); return best; };
let same = 0; const CASES = 300; for (let c = 0; c < CASES; c++) { let t = 0; const times = Array.from({ length: 5 + Math.floor(rnd() * 4) }, () => (t += pick([0, 0.25, 0.25, 0.5, 1]))), gaps = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => pick([0.3, 0.5, 0.9, 1.4, 2.2])); if (mostNotes(times, gaps).best === brute(times, gaps)) same++; }
if (same !== CASES) throw new Error(`brute force disagreed: ${same}/${CASES}`);
const ev = eventsOf(TUNES[0], true), band = Array.from({ length: 8 }, () => ({ kind: 'here' })), perf = new Performance({ events: ev, assign: ev.map((_, i) => i % 8), players: band, bpm: 100 }); perf.start(0); const s = []; for (let i = 0; i < 400; i++) { const now = i * 0.1; perf.tick(now); const q = performance.now(); perf.press(i % 8, now); s.push(performance.now() - q); } s.sort((a, b) => a - b);
const res = { bands: EACH * groups.length, tunes: TUNES.length, overall: { full: Math.round((100 * tot.full) / tot.runs), fullTurns: Math.round((100 * tot.fullT) / tot.runs), ours: Math.round((100 * tot.ours) / tot.all), turns: Math.round((100 * tot.turns) / tot.all) }, proved: Math.floor((100 * tot.exact) / tot.runs), short: tot.gap, brute: CASES, press: Math.max(1, Math.ceil(s[Math.floor(s.length * 0.99)])), groups: out, sources: TUNES.map((t) => [t.title, t.src]) };
writeFileSync(new URL('../src/data/evaluation.json', import.meta.url), JSON.stringify(res, null, 1) + '\n'); console.log({ ...res, sources: undefined }, 'press p99 ms', s[Math.floor(s.length * 0.99)].toFixed(3));
