// Runs one performance: rules, picture and sound together.
import { Performance } from './core/perform.js';
import { Frieze } from './frieze.js';
import { audio, prepare, sound, thud, click, panOf } from './audio.js';

export class Room {
  constructor(canvas, o) {
    Object.assign(this, { countIn: true, waits: true, past: [] }, o); this.canvas = canvas; this.spb = 60 / this.bpm; this.held = {}; this.running = false; this.starting = false;
    this.frieze = new Frieze(canvas); this.build();
  }
  build() {
    this.perf = new Performance({ events: this.events, assign: this.assign, players: this.players, bpm: this.bpm, waits: this.waits, past: this.past });
    this.cued = new Set();
    this.frieze.set({ tune: this.tune, events: this.events, assign: this.assign, players: this.players, pos: 0, look: (i, p) => this.look(i, p), ...this.view });
  }
  look(i, p) {
    const f = this.perf, h = f.hits[i];
    const e = this.events[i], up = f.pos >= f.time[i] && f.pos < f.time[i] + e.d * this.spb * 0.9;
    if (h) return h.auto && !h.off ? { ink: 1, up } : { ink: 1, off: h.off / this.spb, line: 1.5, up };
    if (p >= 0 && this.players[p].kind === 'here' && !f.lost[i]) return { ink: f.holding === i ? 0.18 : 0, line: f.holding === i ? 4.5 : 3, own: true, tag: true };
    if (f.lost[i]) return { ink: 0, line: 1.5, dash: true, own: true };
    return { ink: 1 };
  }
  notesToPrepare() { return this.events.map((e, i) => [this.players[this.assign[i]], e.p, e.d * this.spb]).filter(([p]) => p); }
  async start({ firstPress = null } = {}) {
    if (this.running || this.starting) return; this.starting = true; audio();
    await prepare(this.notesToPrepare(), this.onLoad); if (this.dead) return;
    let wait = 0;
    if (this.countIn) { const n = Math.min(4, Math.round(this.tune.bar)) || 4; for (let k = 0; k < n; k++) click(k ? 900 : 1300, { delay: 0.1 + k * this.spb, gain: 0.3 }); wait = 0.1 + n * this.spb; this.onCount?.(n, this.spb); }
    await new Promise((r) => { this.countT = setTimeout(r, wait * 1000); }); if (this.dead) return;
    this.starting = false; this.running = true; this.perf.start(performance.now() / 1000); if (firstPress !== null) this.press(firstPress, performance.now() / 1000);
    const loop = () => { if (!this.running) return; this.step(performance.now() / 1000); this.raf = requestAnimationFrame(loop); }; loop();
  }
  step(now) {
    const f = this.perf;
    if (f.paused) return;
    for (const q of f.soon(0.12)) { const e = this.events[q.i], k = this.assign[q.i]; sound(this.players[k], e.p, e.d * this.spb, { delay: q.delay, pan: panOf(k, this.players.length) }); }
    f.tick(now);
    this.players.forEach((p, k) => {
      if (p.kind !== 'here') return; const i = f.nextFor(k); if (i < 0) return; const due = f.time[i] - (p.lead || 0) - f.pos;
      if (!this.cued.has(i) && due <= this.spb && (p.cue || p.buzz)) { this.cued.add(i); if (p.cue) { click(500 + k * 130, { pan: panOf(k, this.players.length), gain: 0.16 }); click(500 + k * 130, { delay: Math.max(0.12, due), pan: panOf(k, this.players.length), gain: 0.2 }); } if (p.buzz) navigator.vibrate?.(60); }
    });
    this.frieze.pos = f.pos / this.spb; this.frieze.draw(); this.onFrame?.(f);
    if (f.done) { this.running = false; this.onEnd?.(f); }
  }
  /** How full player k's button is: 1 means now. Shown early or late to suit their timing. */
  ready(k) { const f = this.perf, i = f.nextFor(k); if (i < 0) return -1; if (f.holding === i) return 1; const d = f.time[i] - (this.players[k].lead || 0) - f.pos; return Math.max(0, Math.min(1, 1 - d / Math.max(1, this.spb * 2))); }
  press(k, now) {
    if (!this.running || this.perf.paused) return null; const r = this.perf.press(k, now), pan = panOf(k, this.players.length);
    if (r) { const e = this.events[r.i], p = this.players[k]; this.held[k]?.stop(); this.held[k] = null; const s = sound(p, e.p, p.hold ? 5 : e.d * this.spb, { pan }); if (p.hold) this.held[k] = s; }
    else thud(pan);
    this.onPress?.(k, r); return r;
  }
  release(k) { this.held[k]?.stop(0.2); this.held[k] = null; }
  pause() { this.perf.pause(performance.now() / 1000); } resume() { audio(); this.perf.resume(performance.now() / 1000); }
  hits() { return this.perf.hits.map((h) => (h ? { off: Math.round(h.off * 1000) / 1000, ...(h.auto && !h.off ? { auto: true } : {}) } : null)); }
  stop() { this.dead = true; this.running = false; clearTimeout(this.countT); cancelAnimationFrame(this.raf); Object.values(this.held).forEach((s) => s?.stop()); this.frieze.destroy(); }
}
