// Renders every built-in tune through the app's own live sound chain, faster than real time, and measures it.
// It checks pitch, timing, level, clipping and silence. It cannot say whether the music sounds good.
// node scripts/audio-check.mjs
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join } from 'node:path'; import { chromium } from 'playwright-core';
const src = new URL('../src/', import.meta.url).pathname;
const srv = createServer(async (q, r) => { const u = q.url.split('?')[0]; if (u === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>audio</title>'); try { r.writeHead(200, { 'content-type': extname(u) === '.js' ? 'text/javascript' : 'application/octet-stream' }).end(await readFile(join(src, u))); } catch { r.writeHead(404).end(); } }).listen(0);
await new Promise((r) => srv.once('listening', r));
const b = await chromium.launch({ executablePath: process.env.CHROME || `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell` });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('page error', e.message)); await p.goto(`http://localhost:${srv.address().port}/`);
await p.evaluate(() => {
  const SR = 44100, hz = (m) => 440 * 2 ** ((m - 69) / 12);
  // Power at one frequency in a Hann window centred on t.
  const at = (x, sr, f, t, w) => { const n = Math.floor(w * sr), s = Math.floor((t - w / 2) * sr); let re = 0, im = 0; for (let i = 0; i < n; i++) { const v = x[s + i] || 0, h = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), a = (2 * Math.PI * f * i) / sr; re += v * h * Math.cos(a); im += v * h * Math.sin(a); } return Math.hypot(re, im) / n; };
  // A new copy of the app's audio module for each render, given an offline context instead of the speakers.
  let k = 0; const load = async (secs) => { let ctx; window.AudioContext = function () { ctx = new OfflineAudioContext(2, Math.ceil(secs * SR), SR); ctx.resume = async () => {}; return ctx; }; const m = await import('/audio.js?' + ++k); m.audio(); return { m, ctx }; };
  const mono = (L, R) => L.map((v, i) => (v + R[i]) / 2);
  window.tune = async (id, voices) => {
    const { TUNES, eventsOf } = await import('/core/tunes.js'), t = TUNES.find((x) => x.id === id), ev = eventsOf(t, true), spb = 60 / t.bpm, n = voices.length;
    const notes = ev.map((e, i) => ({ at: 0.2 + e.t * spb, d: e.d * spb, p: e.p, k: i % n })), end = Math.max(...notes.map((x) => x.at + x.d)), { m, ctx } = await load(end + 1.5);
    for (const x of notes) m.sound({ voice: voices[x.k] }, x.p, x.d, { delay: x.at, pan: m.panOf(x.k, n) });
    const buf = await ctx.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1); let peak = 0, sq = 0, dc = 0, over = 0, bad = 0;
    for (let i = 0; i < L.length; i++) { for (const v of [L[i], R[i]]) { const a = Math.abs(v); if (!Number.isFinite(v)) bad++; if (a > peak) peak = a; if (a >= 1) over++; } sq += (L[i] ** 2 + R[i] ** 2) / 2; dc += (L[i] + R[i]) / 2; }
    // The longest stretch below -60 dB while a note is meant to be sounding.
    let quiet = 0, run = 0; const win = Math.floor(0.02 * SR); for (let s = Math.floor(0.25 * SR); s < end * SR - win; s += win) { let e = 0; for (let i = 0; i < win; i++) e += L[s + i] ** 2 + R[s + i] ** 2; const on = notes.some((x) => s / SR > x.at + 0.03 && s / SR < x.at + x.d); run = on && Math.sqrt(e / win / 2) < 0.001 ? run + 0.02 : 0; quiet = Math.max(quiet, run); }
    // Every note: does its own pitch get louder when it is due?
    const x = mono(L, R); let rose = 0, count = 0; for (const o of notes) { if (notes.some((q) => q !== o && [0, 12, 19, 24, 28].includes(o.p - q.p) && q.at < o.at + 0.1 && q.at + q.d + 0.6 > o.at)) continue; count++; const w = Math.min(0.12, o.d); if (at(x, SR, hz(o.p), o.at + w / 2 + 0.02, w) > 1.5 * at(x, SR, hz(o.p), o.at - w / 2, w)) rose++; }
    return { id, notes: notes.length, secs: end, peak, rms: Math.sqrt(sq / L.length), dc: dc / L.length, over, bad, quiet, rose, count };
  };
  window.voice = async (v, ps) => {
    let worst = 0, late = 0, tail = 0; for (const p of ps) { const { m, ctx } = await load(1.6), t0 = 0.3; m.sound({ voice: v }, p, 0.8, { delay: t0 }); const buf = await ctx.startRendering(), x = mono(buf.getChannelData(0), buf.getChannelData(1));
      let best = 0, cents = 0; for (let c = -80; c <= 80; c += 2) { const e = at(x, SR, hz(p) * 2 ** (c / 1200), t0 + 0.35, 0.6); if (e > best) { best = e; cents = c; } } if (Math.abs(cents) > Math.abs(worst)) worst = cents;
      const env = []; for (let i = 0; i < 160; i++) { let e = 0; const s = Math.floor((t0 + i * 0.002) * SR); for (let j = 0; j < 441; j++) e = Math.max(e, Math.abs(x[s + j])); env.push(e); } const top = Math.max(...env); late = Math.max(late, env.findIndex((e) => e > top / 2) * 2); tail = Math.max(tail, Math.abs(x[x.length - 1]) / top); }
    return { voice: v, worst, late };
  };
});
const ids = await p.evaluate(async () => (await import('/core/tunes.js')).TUNES.map((t) => t.id)), pitches = await p.evaluate(async () => { const { TUNES, eventsOf } = await import('/core/tunes.js'); return [...new Set(TUNES.flatMap((t) => eventsOf(t, true).map((e) => e.p)))].sort((a, b) => a - b); });
const V = ['horn', 'bell', 'string', 'voice', 'reed', 'wood'], db = (v) => (20 * Math.log10(v)).toFixed(1); let wrong = 0; const flag = (bad, s) => { if (bad) { wrong++; return `  <- ${s}`; } return ''; };
console.log(`Each sound at every pitch the tunes use (${pitches.length} pitches, MIDI ${pitches[0]} to ${pitches.at(-1)})`);
for (const v of V) { const r = await p.evaluate(([v, ps]) => window.voice(v, ps), [v, pitches]); console.log(`${v.padEnd(7)} furthest from pitch ${String(r.worst).padStart(3)} cents   half as loud as it gets within ${r.late} ms${flag(Math.abs(r.worst) > 15, 'out of tune')}${flag(r.late > 80, 'slow to speak')}`); }
console.log('\nEach tune through the live chain, first six players with six sounds, then every player on one sound');
for (const id of ids) for (const set of [V, ...(process.argv.includes('--all') ? V.map((v) => [v, v, v, v]) : [])]) { const r = await p.evaluate(([i, s]) => window.tune(i, s), [id, set]); console.log(`${id.padEnd(12)} ${set.length === 6 ? 'mixed ' : set[0].padEnd(6)} ${r.secs.toFixed(0).padStart(3)} s  peak ${db(r.peak)} dB  average ${db(r.rms)} dB  notes heard starting ${r.rose}/${r.count}  longest gap in sound ${r.quiet.toFixed(2)} s${flag(r.over, 'clips ' + r.over)}${flag(r.bad, 'broken samples')}${flag(Math.abs(r.dc) > 0.005, 'off centre')}${flag(r.quiet > 0.15, 'silent where a note is held')}${flag(r.count - r.rose > 1, 'missing starts')}${flag(r.rms < 0.02, 'very quiet')}`); }
console.log(wrong ? `\n${wrong} to look at` : '\nNothing out of range. Nobody has judged how it sounds.'); await b.close(); srv.close(); process.exit(wrong ? 1 : 0);
