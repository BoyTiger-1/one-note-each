// The tune drawn as a printed band of interlocking shapes.
import { SEATS, GROUND, INK, shapePath, heights, letter } from './core/shapes.js';
import { rowsOf } from './core/print.js';

export class Frieze {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.ro = new ResizeObserver(() => { this.size(); this.draw(); }); this.ro.observe(canvas); this.size(); }
  size() { const r = this.c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); this.w = r.width; this.h = r.height; this.c.width = Math.max(1, r.width * k); this.c.height = Math.max(1, r.height * k); this.g.setTransform(k, 0, 0, k, 0, 0); }
  set(o) { Object.assign(this, o); this.hy = heights(this.events); this.low = this.events.some((e) => e.role === 'low'); this.draw(); return this; }
  destroy() { this.ro.disconnect(); }

  /** look(i) -> {ink, line, dash, off, dim} chooses how each note appears. */
  shape(e, i, x, y, w, hh, px) {
    const g = this.g, p = this.assign[i], seat = p < 0 ? 3 : this.players[p].seat, ink = p < 0 ? INK : SEATS[seat].ink;
    const s = this.look ? this.look(i, p) : { ink: p < 0 ? 0 : 1, line: p < 0 ? 1.5 : 0, dash: p < 0 };
    if (s.up) y -= hh * 0.1;
    if (s.pop) { const k = 1 + 0.45 * s.pop; x -= (w * (k - 1)) / 2; y -= (hh * (k - 1)) / 2; w *= k; hh *= k; }
    if (s.ink) { g.globalAlpha = s.ink; g.globalCompositeOperation = 'multiply'; g.fillStyle = ink; g.fill(new Path2D(shapePath(seat, x + (s.off || 0) * px, y, w, hh))); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
    if (s.line) { g.lineWidth = s.line; g.strokeStyle = s.ink && !s.own ? INK : ink; g.setLineDash(s.dash ? [6, 6] : []); g.stroke(new Path2D(shapePath(seat, x, y, w, hh))); g.setLineDash([]); }
    if (s.tag && hh > 26 && w > 22) { g.fillStyle = s.ink === 1 ? '#fff' : ink; g.font = `600 ${Math.min(22, hh * 0.36)}px "Atkinson Hyperlegible Next Variable"`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(letter(seat), x + (seat === 2 ? Math.min(w * 0.26, hh * 0.5) : Math.min(w / 2, hh * 0.7)), y + hh * (seat === 2 ? 0.72 : seat === 4 ? 0.22 : seat === 6 ? 0.76 : 0.55)); }
  }

  draw() {
    if (!this.events || !this.w) return;
    const g = this.g; g.clearRect(0, 0, this.w, this.h);
    if (this.mode === 'rows') return this.rows();
    const pad = this.pad ?? 10, size = this.noteH || Math.min(150, this.h * 0.24), lowH = this.low ? size * 0.62 + size * 0.16 : 0, usable = this.h - pad * 2 - size - lowH, px = this.beat || size * 1.35;
    const at = this.w * (this.nowAt ?? 0.3), pos = this.pos ?? 0, from = this.still ? Math.floor(pos / this.page()) * this.page() : pos, x0 = this.still ? 40 : at;
    this.events.forEach((e, i) => { const x = x0 + (e.t - from) * px, w = Math.max(size * 0.3, e.d * px - size * 0.07); if (x > this.w + px || x + w < -px * 2) return; const low = e.role === 'low', hh = low ? size * 0.62 : size, y = low ? this.h - pad - hh : pad + this.hy(e) * usable; this.shape(e, i, x, y, w, hh, px); });
    if (this.line !== false) { const x = this.still ? x0 + (pos - from) * px : at; g.fillStyle = INK; g.fillRect(x - 1.5, 0, 3, this.h); g.beginPath(); g.moveTo(x - 9, 0); g.lineTo(x + 9, 0); g.lineTo(x, 12); g.fill(); }
  }
  page() { const px = this.beat || (this.noteH || Math.min(150, this.h * 0.24)) * 1.35, bar = this.tune.bar; return Math.max(1, Math.floor((this.w - 80) / px / bar)) * bar; }

  rows() {
    const per = this.perRow || 8, rows = rowsOf(this.tune, per), span = Math.max(...rows.map((r) => r.end - r.t)), px = this.w / span, top = this.top || 0, rh = (this.h - top * 2) / rows.length, hh = Math.min(rh * (this.fat || 0.26), 84), usable = rh * 0.92 - hh * (this.low ? 1.85 : 1);
    rows.forEach((r, k) => this.events.forEach((e, i) => { if (e.t < r.t - 1e-6 || e.t >= r.end - 1e-6) return; const low = e.role === 'low'; this.shape(e, i, (e.t - r.t) * px, top + k * rh + (low ? usable + hh * 1.12 : this.hy(e) * usable), Math.max(4, Math.min(e.d, r.end - e.t) * px - 3), low ? hh * 0.64 : hh, px); }));
    if (this.pos !== undefined && this.pos >= 0) { const k = rows.findIndex((r) => this.pos >= r.t && this.pos < r.end); if (k >= 0) { this.g.fillStyle = INK; this.g.fillRect((this.pos - rows[k].t) * px - 1.5, top + k * rh, 3, rh * 0.94); } }
  }
}
export { GROUND, INK };
