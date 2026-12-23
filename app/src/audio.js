import { renderNote, singWith, RATE, mix, wav } from './core/synth.js';
let ctx, out, bank = new Map();
export function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.002; comp.release.value = 0.2;
    out = ctx.createGain(); out.gain.value = 0.8;
    const room = ctx.createConvolver(), n = Math.floor(ctx.sampleRate * 1.1), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { lp += 0.35 * (Math.random() * 2 - 1 - lp); d[i] = lp * Math.exp((-i / n) * 5.5); } }
    room.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.22; out.connect(comp); out.connect(room); room.connect(wet); wet.connect(comp); comp.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export const heardDelay = () => (ctx ? (ctx.baseLatency || 0) + (ctx.outputLatency || 0) : 0);

const own = new Map(); // sound id -> {x, sr}
export const giveSound = (id, s) => { own.set(id, s); for (const k of bank.keys()) if (k.startsWith('own' + id)) bank.delete(k); };
const key = (pl, p, d) => `${pl.voice === 'own' ? 'own' + pl.soundId : pl.voice}|${p}|${Math.round(d * 20)}`;
export function samples(pl, p, d) {
  const s = pl.voice === 'own' ? own.get(pl.soundId) : null;
  return s ? { x: singWith(s.x, s.sr, p, d, s.pitch), sr: s.sr } : { x: renderNote(pl.voice === 'own' ? 'voice' : pl.voice, p, d, RATE), sr: RATE };
}
export function bufferFor(pl, p, d) {
  const k = key(pl, p, d); let b = bank.get(k); if (b) return b;
  const { x, sr } = samples(pl, p, d); b = audio().createBuffer(1, x.length, sr); b.copyToChannel(x, 0); bank.set(k, b); if (bank.size > 500) bank.delete(bank.keys().next().value); return b;
}
/** Prepares every note ahead of time, a few at a time so the page stays awake. */
export async function prepare(list, onStep) {
  let t = performance.now(); for (let i = 0; i < list.length; i++) { bufferFor(...list[i]); if (performance.now() - t > 24) { onStep?.((i + 1) / list.length); await new Promise((r) => setTimeout(r)); t = performance.now(); } }
}
export const panOf = (k, n) => (n < 2 ? 0 : ((k / (n - 1)) * 2 - 1) * 0.55);
export function sound(pl, p, d, { delay = 0, pan = 0, gain = 1 } = {}) {
  const c = audio(), s = c.createBufferSource(), g = c.createGain(), pn = c.createStereoPanner(); s.buffer = bufferFor(pl, p, d); g.gain.value = gain * (p < 55 ? 0.8 : 0.72); pn.pan.value = pan; s.connect(g).connect(pn).connect(out); s.start(c.currentTime + delay);
  return { stop: (rel = 0.12) => { const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + rel); s.stop(t + rel + 0.02); } };
}
/** Short clicks for cues and counting in. */
export function click(f = 1200, { delay = 0, pan = 0, gain = 0.25, len = 0.05 } = {}) { const c = audio(), o = c.createOscillator(), g = c.createGain(), pn = c.createStereoPanner(), t = c.currentTime + delay; o.frequency.value = f; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); pn.pan.value = pan; o.connect(g).connect(pn).connect(out); o.start(t); o.stop(t + len + 0.02); }
export const thud = (pan) => click(140, { pan, gain: 0.12, len: 0.07 });

/** Plays [{at, d, p, player}] and reports progress. Returns {stop}. */
export async function playBack(notes, players, { onPos, onEnd, from = 0 } = {}) {
  audio(); let dead = false, raf; const live = [];
  const ctl = { stop: () => { if (dead) return; dead = true; cancelAnimationFrame(raf); live.forEach((s) => { try { s.stop(0.06); } catch { /* already over */ } }); } };
  await prepare(notes.map((n) => [players[n.player], n.p, n.d])); if (dead) return ctl;
  const t0 = ctx.currentTime + 0.08 - from, end = Math.max(0, ...notes.map((n) => n.at + n.d)) + 0.5, q = notes.filter((n) => n.at >= from - 0.01).sort((a, b) => a.at - b.at);
  const step = () => { if (dead) return; const now = ctx.currentTime - t0; while (q.length && q[0].at < now + 0.15) { const n = q.shift(); live.push(sound(players[n.player], n.p, n.d, { delay: Math.max(0, n.at - now), pan: panOf(n.player, players.length) })); } onPos?.(now); if (now > end) { dead = true; onEnd?.(); } else raf = requestAnimationFrame(step); };
  step(); return ctl;
}
export function makeWav(notes, players) { return wav(mix(notes.map((n) => { let { x, sr } = samples(players[n.player], n.p, n.d); if (sr !== RATE) { const y = new Float32Array(Math.floor((x.length * RATE) / sr)); for (let i = 0; i < y.length; i++) { const q = (i * sr) / RATE, k = Math.floor(q); y[i] = x[k] + ((x[k + 1] || 0) - x[k]) * (q - k); } x = y; } return { at: n.at + 0.1, buf: x, pan: panOf(n.player, players.length), gain: 0.7 }; }))); }
