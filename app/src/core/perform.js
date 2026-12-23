// The rules of playing, with no sound or drawing in them. Times are seconds.
// A note is only ever sounded by its owner's press. Stand-ins and earlier
// recordings are the exception, and the screen says who they are.

export class Performance {
  /**
   * events [{t,d,p,role}] (beats), assign [player index or -1], players [{kind}]
   * kind: 'here' plays live, 'standin' is played by the computer, 'away' stays silent.
   * past: optional [{i, off}] notes recorded earlier by people who are 'away'.
   */
  constructor({ events, assign, players, bpm, waits = false, past = [], reach = 0.9 }) {
    this.ev = events; this.assign = assign; this.players = players; this.waits = waits;
    this.time = events.map((e) => (e.t * 60) / bpm); this.spb = 60 / bpm;
    this.end = Math.max(...events.map((e) => ((e.t + e.d) * 60) / bpm));
    this.hits = events.map(() => null); this.lost = events.map(() => false);
    this.queue = [];
    const was = new Map(past.map((x) => [x.i, x]));
    events.forEach((e, i) => {
      const p = assign[i], live = p >= 0 && players[p].kind === 'here';
      if (was.has(i)) this.queue.push({ i, at: Math.max(0, this.time[i] + was.get(i).off), off: was.get(i).off });
      else if (p >= 0 && players[p].kind === 'standin') this.queue.push({ i, at: this.time[i], off: 0 });
      else if (!live) this.lost[i] = true;
    });
    this.queue.sort((a, b) => a.at - b.at);
    // How far either side of a note a press still counts: up to `reach` beats-ish, never past halfway to that person's next.
    this.early = []; this.late = [];
    const mine = players.map(() => []);
    events.forEach((e, i) => { if (this.live(i)) mine[assign[i]].push(i); });
    for (const list of mine) list.forEach((i, k) => {
      const far = Math.max(0.6, reach * this.spb * 1.5);
      this.early[i] = k ? Math.min(far, (this.time[i] - this.time[list[k - 1]]) / 2) : far;
      this.late[i] = k < list.length - 1 ? Math.min(far, (this.time[list[k + 1]] - this.time[i]) / 2) : far;
    });
    this.mine = mine; this.pos = 0; this.last = null; this.paused = false; this.holding = null; this.waited = events.map(() => 0);
  }
  live(i) { const p = this.assign[i]; return p >= 0 && this.players[p].kind === 'here' && !this.queue.some((q) => q.i === i); }
  start(now) { this.last = now; }
  pause(now) { this.tick(now); this.paused = true; }
  resume(now) { this.last = now; this.paused = false; }

  /** Moves time on. Returns [{i, off}] for notes the computer should sound now. */
  tick(now) {
    if (this.last === null || this.paused) return [];
    let dt = Math.max(0, now - this.last); this.last = now;
    let to = this.pos + dt; this.holding = null;
    if (this.waits) {
      const due = this.nextOpen();
      if (due >= 0 && to > this.time[due]) { this.waited[due] += to - Math.max(this.time[due], this.pos); to = Math.max(this.time[due], this.pos); this.holding = due; }
    }
    this.pos = to;
    const out = [];
    while (this.queue.length && this.queue[0].at <= this.pos + 1e-9) { const q = this.queue.shift(); this.hits[q.i] = { off: q.off, auto: true }; out.push(q); }
    if (!this.waits) for (const list of this.mine) for (const i of list) if (!this.hits[i] && !this.lost[i] && this.pos > this.time[i] + this.late[i]) this.lost[i] = true;
    return out;
  }
  /** Computer notes that will certainly sound within `h` seconds, so audio can be scheduled exactly. */
  soon(h) {
    const wall = this.waits ? this.nextOpen() : -1, lim = wall >= 0 ? this.time[wall] : Infinity;
    return this.queue.filter((q) => !q.sent && q.at <= this.pos + h && q.at <= lim + 1e-9).map((q) => { q.sent = true; return { ...q, delay: Math.max(0, q.at - this.pos) }; });
  }
  nextOpen() { let b = -1; for (const l of this.mine) for (const i of l) if (!this.hits[i] && !this.lost[i]) { if (b < 0 || this.time[i] < this.time[b]) b = i; break; } return b; }
  nextFor(p) { for (const i of this.mine[p] || []) if (!this.hits[i] && !this.lost[i]) return i; return -1; }

  /** Somebody pressed. Returns {i, off} if one of their notes was near enough, else null. */
  press(p, now) {
    if (this.last === null || this.paused) return null;
    const at = Math.min(this.pos + Math.max(0, now - this.last), this.waits && this.holding !== null ? this.pos : Infinity);
    let best = -1, d = Infinity;
    for (const i of this.mine[p] || []) {
      if (this.hits[i] || this.lost[i]) continue;
      const off = at - this.time[i];
      if (off < -this.early[i] || (!this.waits && off > this.late[i])) continue;
      if (Math.abs(off) < d) { d = Math.abs(off); best = i; }
    }
    if (best < 0) return null;
    const hit = { off: at - this.time[best] }; this.hits[best] = hit;
    return { i: best, off: hit.off };
  }
  get done() { return this.last !== null && this.pos >= this.end + 0.4 && (!this.waits || this.nextOpen() < 0); }
  tally() {
    const n = this.players.map(() => ({ played: 0, open: 0 })); let holes = 0;
    this.assign.forEach((p, i) => { if (this.hits[i]) n[p].played++; else { holes++; if (p >= 0) n[p].open++; } });
    return { n, holes };
  }
}
