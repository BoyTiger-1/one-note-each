import test from 'node:test'; import assert from 'node:assert/strict';
import { TUNES, tuneById, readRelative, eventsOf, lowNotes, barsOf, pitchName } from '../src/core/tunes.js';
import { shareOut, mostNotes, fastestFull, fairShares, takeTurns } from '../src/core/arrange.js';
import { Performance } from '../src/core/perform.js';
import { tryOut, gapOf, dropShakes, timing } from '../src/core/measure.js';
import { writeMidi, readMidi, topLine, guessKey } from '../src/core/midi.js';
import { toPlain, fromPlain, encode, decode, timesOf, countOf, startFromTaps } from '../src/core/take.js';
import { renderNote, findPitch, singWith, trimSound, mix, wav, VOICES } from '../src/core/synth.js';
import { poster, partSheet, partWords } from '../src/core/print.js';
import { SEATS, GROUND, shapePath } from '../src/core/shapes.js';
import { trigger, movedIn } from '../src/input.js';
let s0 = 9; const rnd = () => ((s0 = (s0 * 48271) % 2147483647) / 2147483647), pick = (a) => a[Math.floor(rnd() * a.length)];
const names = (n) => n.map((x) => pitchName(x.p)).join(' ');
const band = (...g) => g.map((gap) => ({ gap, spread: 0.1 }));
const opt = (t, o) => ({ bpm: t.bpm, bar: t.bar, pickup: t.pickup, ...o });
const gapsOk = (ev, a, pl, bpm) => pl.every((p, k) => { let last = -1e9; return ev.every((e, i) => { if (a[i] !== k) return true; const t = (e.t * 60) / bpm, ok = t - last >= p.gap - 1e-6; last = t; return ok; }); });

test('music reader: octaves, dots, ties and rests', () => {
  assert.equal(names(readRelative("b' b c d | d c b a")), 'B4 B4 C5 D5 D5 C5 B4 A4');
  const n = readRelative('c4. ~ c4 d8 r4 e'); assert.deepEqual(n.map((x) => [x.t, x.d]), [[0, 2.5], [2.5, 0.5], [4, 1]]);
  assert.throws(() => readRelative('c4 ?'), /Cannot read/);
});
test('tunes open the way people know them', () => {
  const open = { ode: 'B4 B4 C5 D5 D5 C5 B4 A4 G4 G4 A4 B4', jacques: 'F4 G4 A4 F4 F4 G4 A4 F4 A4 B♭4 C5', twinkle: 'C4 C4 G4 G4 A4 A4 G4', auld: 'C4 F4 F4 F4 A4 G4 F4 G4 A4', grace: 'D4 G4 B4 G4 B4 A4 G4 E4 D4', buns: 'B4 A4 G4 B4 A4 G4', lullaby: 'G4 G4 B♭4 G4 G4 B♭4' };
  for (const [id, x] of Object.entries(open)) assert.ok(names(tuneById(id).notes).startsWith(x), id);
});
test('every tune is one note at a time, starts bar 1, and stays in a singable range', () => {
  for (const t of TUNES) { t.notes.forEach((n, i) => { assert.ok(n.p >= 55 && n.p <= 86, t.id); if (i) assert.ok(n.t >= t.notes[i - 1].t + t.notes[i - 1].d - 1e-9, t.id); }); assert.ok(t.notes.some((n) => n.t === t.pickup), `${t.id} has a note on bar 1`); assert.match(t.src, /^https:/); }
});
test('low notes: one per full bar, below the tune, ending on the home note', () => {
  for (const t of TUNES) { const l = lowNotes(t); assert.equal(l.length, barsOf(t).filter((b) => !b.pickup).length); for (const n of l) assert.ok(n.p < 55); assert.equal(l.at(-1).p % 12, t.tonic, t.id); }
});
test('most notes agrees with trying every sharing', () => {
  const brute = (T, G) => { let best = 0; const go = (i, last, c) => { if (i === T.length) { best = Math.max(best, c); return; } go(i + 1, last, c); G.forEach((g, p) => { if (T[i] - last[p] >= g - 1e-6) { const l = last.slice(); l[p] = T[i]; go(i + 1, l, c + 1); } }); }; go(0, G.map(() => -1e9), 0); return best; };
  for (let c = 0; c < 250; c++) { let t = 0; const T = Array.from({ length: 4 + Math.floor(rnd() * 5) }, () => (t += pick([0, 0.25, 0.5, 1]))), G = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => pick([0.3, 0.5, 1.2, 2])); const r = mostNotes(T, G); assert.equal(r.best, brute(T, G)); assert.equal(r.assign.filter((x) => x >= 0).length, r.best); assert.ok(gapsOk(T.map((x) => ({ t: x })), r.assign, G.map((gap) => ({ gap })), 60)); }
});
test('share-out never asks anyone to press too soon, and reaches the proven best', () => {
  for (const t of TUNES) for (const g of [[0.35, 0.8, 1.8, 3.5], [0.8, 1.8], [2, 2, 2], [0.4, 0.4, 0.4, 3, 3, 5]]) { const ev = eventsOf(t, true), pl = band(...g), r = shareOut(ev, pl, opt(t, { width: 60 })); assert.ok(gapsOk(ev, r.assign, pl, t.bpm), t.id); assert.ok(r.covered >= takeTurns(ev, pl, opt(t)).filter((x) => x >= 0).length); if (r.exact) assert.equal(r.covered, r.best); }
});
test('everyone gets something, and slow players get the long notes', () => {
  const t = tuneById('ode'), ev = eventsOf(t, true), r = shareOut(ev, band(0.4, 0.4, 0.4, 3), opt(t)); for (let p = 0; p < 4; p++) assert.ok(r.assign.includes(p)); const slow = ev.filter((_, i) => r.assign[i] === 3); assert.ok(slow.filter((e) => e.role === 'low').length >= slow.length / 2);
});
test('turn length changes how often the tune changes hands', () => {
  const t = tuneById('twinkle'), ev = eventsOf(t, false), n = (turn) => { const a = shareOut(ev, band(0.3, 0.3, 0.3), opt(t, { turn })).assign; return a.slice(1).filter((x, i) => x !== a[i]).length; }; assert.ok(n('note') > 35); assert.ok(n('bar') < 20);
});
test('one pitch each: a pitch has a single owner', () => {
  const t = tuneById('buns'), ev = eventsOf(t, false), r = shareOut(ev, band(0.3, 0.3, 0.3), opt(t, { style: 'pitch' })), own = new Map(); ev.forEach((e, i) => { if (r.assign[i] < 0) return; assert.equal(own.get(e.p) ?? r.assign[i], r.assign[i]); own.set(e.p, r.assign[i]); }); assert.equal(own.size, 3); assert.equal(new Set(own.values()).size, 3);
});
test('fastest full speed is full, and one step faster is not', () => {
  const ev = eventsOf(tuneById('cucaracha'), true), g = [0.35, 0.8, 1.8, 3.5], f = fastestFull(ev, g); const full = (b) => mostNotes(ev.map((e) => (e.t * 60) / b), g).best === ev.length; assert.ok(f > 0 && full(f) && !full(f + 1));
  assert.deepEqual(fairShares(10, [2, 100, 100]), [2, 4, 4]);
});
const perf = (o) => new Performance({ events: [0, 1, 2, 3].map((t) => ({ t, d: 1, p: 60, role: 'tune' })), assign: [0, 1, 0, 1], players: [{ kind: 'here' }, { kind: 'standin' }], bpm: 60, ...o });
test('playing: nothing covers for a missed note', () => {
  const p = perf(); p.start(0); p.tick(0.05); assert.equal(p.press(0, 0.1).i, 0); for (let t = 0.1; t < 5; t += 0.05) p.tick(t); assert.equal(p.hits[2], null); assert.ok(p.lost[2]); assert.ok(p.done); assert.ok(p.hits[1].auto); assert.equal(p.tally().holes, 1);
});
test('playing: lateness is kept as it was', () => { const p = perf(); p.start(0); for (let t = 0; t <= 2.3; t += 0.01) p.tick(t); const r = p.press(0, 2.3); assert.equal(r.i, 2); assert.ok(Math.abs(r.off - 0.3) < 0.02); });
test('playing: extra presses never take a far-off note', () => { const p = perf(); p.start(0); p.tick(0.01); assert.equal(p.press(0, 0.02).i, 0); assert.equal(p.press(0, 0.1), null); });
test('waiting: time stops until the press, then goes on', () => {
  const p = perf({ waits: true }); p.start(0); for (let t = 0; t < 30; t += 0.1) p.tick(t); assert.equal(p.pos, 0); assert.equal(p.holding, 0); assert.equal(p.hits[1], null); assert.equal(p.press(0, 30).i, 0); for (let t = 30; t < 50; t += 0.05) p.tick(t); assert.ok(Math.abs(p.pos - 2) < 1e-6); assert.ok(p.hits[1]); assert.ok(p.press(0, 50)); for (let t = 50; t < 54; t += 0.05) p.tick(t); assert.ok(p.done);
});
test('waiting: computer notes are never scheduled past the person being waited for', () => { const p = perf({ waits: true }); p.start(0); p.tick(0); assert.equal(p.soon(10).length, 0); p.press(0, 0); assert.deepEqual(p.soon(10).map((q) => q.i), [1]); });
test('earlier recordings play at their own times', () => { const p = perf({ players: [{ kind: 'here' }, { kind: 'away' }], past: [{ i: 1, off: 0.25 }] }); p.start(0); const got = []; for (let t = 0; t < 5; t += 0.01) for (const q of p.tick(t)) got.push([q.i, t]); assert.equal(got.length, 1); assert.ok(Math.abs(got[0][1] - 1.25) < 0.02); assert.ok(p.lost[3]); });
test('try-out recovers a known pace, delay and shake', () => {
  for (let k = 0; k < 40; k++) { const lead = -0.1 + rnd() * 0.6, gap = 0.6 + rnd() * 2.5, cues = Array.from({ length: 8 }, (_, i) => 3 + i * 2.4); const onCue = cues.flatMap((c) => { const t = c + lead + (rnd() - 0.5) * 0.08; return k % 2 ? [t, t + 0.09] : [t]; }), free = []; for (let t = 0; t < 12; t += gap * (0.95 + rnd() * 0.1)) { free.push(t); if (k % 2) free.push(t + 0.09); } const r = tryOut({ cues, onCue, free }); assert.ok(Math.abs(r.lead - lead) < 0.06, `lead ${lead} ${r.lead}`); assert.ok(r.gap > gap * 0.95 && r.gap < gap * 1.25, `gap ${gap} ${r.gap}`); if (k % 2) assert.ok(r.shake > 0.09); }
  assert.equal(timing([1, 3], []).met, 0); assert.equal(gapOf([]), 4); assert.deepEqual(dropShakes([1, 1.05, 2], 0.1), [1, 2]);
});
test('MIDI goes out and comes back', () => {
  const t = tuneById('auld'), notes = t.notes.map((n, i) => ({ at: n.t * 0.5, d: n.d * 0.5, p: n.p, player: i % 2 })), m = readMidi(writeMidi(notes, [{ name: 'Zoë', voice: 'horn' }, { name: 'B', voice: 'bell' }], 'Auld')); assert.equal(m.tracks.length, 2); assert.equal(m.tracks[0].name, 'Zoë'); assert.equal(m.bpm, 120); const back = topLine(m.tracks.flatMap((x) => x.notes)); assert.deepEqual(back.map((n) => n.p), t.notes.map((n) => n.p)); assert.equal(guessKey(back).tonic, 5);
  assert.throws(() => readMidi(new Uint8Array(20)), /not a MIDI/);
});
const take = (tune = tuneById('ode')) => { const ev = eventsOf(tune, true); return { v: 1, id: 'x', tune, low: true, bpm: 100, players: [{ name: 'A <b>', seat: 0, voice: 'horn' }, { name: 'Bé', seat: 1, voice: 'own' }], assign: ev.map((_, i) => (i === 3 ? -1 : i % 2)), hits: ev.map((_, i) => (i === 3 ? null : i % 5 ? { off: (i % 7) / 50 - 0.05 } : { off: 0, auto: true })), date: 1.7e12 }; };
test('links hold a whole performance and survive the trip', async () => {
  for (const t of [take(), take({ ...tuneById('buns'), id: 'z', builtin: false, title: 'Mine' })]) { const c = await encode(toPlain(t)); assert.match(c, /^[\w-]+$/); assert.ok(c.length < 1500, String(c.length)); const b = fromPlain(await decode(c)); assert.deepEqual(b.assign, t.assign); b.hits.forEach((h, i) => { assert.equal(!!h, !!t.hits[i]); if (h) assert.ok(Math.abs(h.off - t.hits[i].off) < 0.006); }); assert.equal(b.players[1].voice, 'voice'); assert.equal(b.tune.notes.length, t.tune.notes.length); }
});
test('damaged or hostile links are refused', async () => {
  const good = toPlain(take()); for (const f of [(a) => (a[0] = 2), (a) => (a[1] = 'nope'), (a) => (a[2] = 1e9), (a) => (a[4] = []), (a) => (a[4][0][1] = 99), (a) => (a[5] = a[5].slice(1)), (a) => (a[5] = '9' + a[5].slice(1)), (a) => (a[6][0] = 'x'), (a) => (a[6][0] = NaN), (a) => (a[1] = ['t', 4, 0, 0, 0, 'drone', [0, 48, 60, 1]])]) { const a = structuredClone(good); f(a); assert.throws(() => fromPlain(a), /damaged/); }
  await assert.rejects(decode('!!!'), /damaged/); await assert.rejects(decode('a'.repeat(20000)), /damaged/); await assert.rejects(decode(await encode('x'.repeat(500000))), /damaged/);
});
test('phones line up from four taps, even with a sloppy one', () => { const beat = 0.6; assert.ok(Math.abs(startFromTaps([10, 10.6, 11.2, 11.8], beat) - 12.4) < 1e-9); assert.ok(Math.abs(startFromTaps([10, 10.6, 11.45, 11.8], beat) - 12.4) < 0.02); });
test('voices are in tune, not clipped, and end quietly', () => { for (const v of VOICES) for (const m of [48, 64, 76]) { const x = renderNote(v.id, m, 0.6); let pk = 0; for (const s of x) { assert.ok(Number.isFinite(s)); pk = Math.max(pk, Math.abs(s)); } assert.ok(pk <= 0.86 && pk > 0.1, v.id); assert.ok(Math.abs(x.at(-1)) < 0.01, v.id); const f = findPitch(x, 32000, 60, 1500), want = 440 * 2 ** ((m - 69) / 12); if (v.id !== 'bell') { const c = 1200 * Math.log2(f.f / want), off = c - 1200 * Math.round(c / 1200); assert.ok(Math.abs(off) < 15, `${v.id} ${m} ${c}`); } } });
test('any recorded sound can sing: a hum is moved, a clap rings a string', () => {
  const sr = 16000, hum = Float32Array.from({ length: sr }, (_, i) => Math.sin((2 * Math.PI * 155 * i) / sr) + 0.4 * Math.sin((2 * Math.PI * 310 * i) / sr)), clap = Float32Array.from({ length: sr / 4 }, (_, i) => (rnd() * 2 - 1) * Math.exp(-i / 300));
  assert.ok(findPitch(hum, sr).sure > 0.95); assert.ok(!(findPitch(clap, sr)?.sure > 0.82)); for (const x of [hum, clap]) for (const m of [55, 67]) {
    // Measured with a narrow sweep and not findPitch, which can name a plucked string an octave low.
    const y = singWith(x, sr, m, 1), want = 440 * 2 ** ((m - 69) / 12), n = sr / 2, power = (f) => { let re = 0, im = 0; for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), a = (2 * Math.PI * f * i) / sr; re += y[1600 + i] * w * Math.cos(a); im += y[1600 + i] * w * Math.sin(a); } return Math.hypot(re, im); };
    let top = 0, cents = 0; for (let c = -60; c <= 60; c += 3) { const e = power(want * 2 ** (c / 1200)); if (e > top) { top = e; cents = c; } } assert.ok(Math.abs(cents) <= 9, `${m} is ${cents} cents out`); assert.ok(power(want / 2) < top * 0.05, 'not an octave low');
  }
  assert.equal(trimSound(new Float32Array(1000), sr), null);
});
test('sound file is valid stereo WAV', () => { const b = wav(mix([{ at: 0, buf: renderNote('wood', 60, 0.2), pan: -0.5 }])), v = new DataView(b); assert.equal(v.getUint32(0), 0x52494646); assert.equal(v.getUint32(40, true), b.byteLength - 44); assert.equal(v.getUint16(22, true), 2); });
test('poster: true to the timing, and names are escaped', () => { const t = take(), svg = poster(t); assert.ok(!svg.includes('<b>')); assert.ok(svg.includes('A &lt;b&gt;')); assert.equal((svg.match(/stroke-dasharray/g) || []).length, 1); assert.ok(!/NaN|undefined/.test(svg)); const c = countOf(t); assert.equal(c.sounded + c.silent, t.hits.length); assert.ok(svg.includes(`${c.sounded} notes sounded. 1 stayed silent.`)); assert.equal(timesOf(t).length, c.sounded); });
test('part sheets and spoken parts cover the same notes', () => { const t = tuneById('auld'), ev = eventsOf(t, true), a = ev.map((_, i) => i % 3), pl = [0, 1, 2].map((s) => ({ seat: s, name: 'P' + s })); let sum = 0; for (const k of [0, 1, 2]) { const n = partSheet(t, ev, a, pl, k).count, w = partWords(t, ev, a, k).join().match(/beat/g).length; assert.equal(n, w); sum += n; } assert.equal(sum, ev.length); assert.match(partWords(t, ev, a, 0)[0], /^Before bar 1: beat 1/); });
test('shapes are valid paths and inks stand out from the paper', () => { const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }; const seen = new Set(); SEATS.forEach((s, i) => { assert.ok((lum(GROUND) + 0.05) / (lum(s.ink) + 0.05) >= 3.8, s.shape); const d = shapePath(i, 0, 0, 100, 50); assert.ok(!/NaN|undefined/.test(d)); seen.add(d); }); assert.equal(seen.size, 8); });
test('sound and movement buttons fire once per action', () => { const g = trigger(), got = [0.1, 0.6, 0.7, 0.4, 0.55, 0.2, 0.8].map((v) => g(v, 0.5)); assert.deepEqual(got, [0, 1, 0, 0, 0, -1, 1]); const a = new Float32Array(64 * 48), b = a.map((_, i) => (i % 64 < 20 ? 200 : 0)); assert.ok(movedIn(a, b, 64, 48, 0, 0.5) > 0.9); assert.equal(movedIn(a, b, 64, 48, 0.5, 1), 0); assert.equal(movedIn(a, a.map(() => 90), 64, 48, 0, 1), 0); });
