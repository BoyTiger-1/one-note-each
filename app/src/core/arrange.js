// Who plays what. Players are {gap, spread}: seconds they like between presses,
// and how much their timing wanders (standard deviation, seconds).
const EPS = 1e-6;

/**
 * The most notes this group can cover, found by dynamic programming over
 * "how long until each person is ready again".
 *
 * Two facts keep it small without losing the exact answer:
 * - people with the same gap are interchangeable, so their waits are sorted;
 * - a state that is P or more notes behind the best one can be dropped, where P is
 *   the number of players. From the leader's position at most each player's next
 *   planned note is blocked, so the leader can always finish at least as well.
 */
export function mostNotes(times, gaps, cap = 6000) {
  const P = gaps.length, order = gaps.map((g, i) => i).sort((a, b) => gaps[a] - gaps[b]);
  const g = order.map((i) => gaps[i]);
  let states = new Map([[g.map(() => 0).join(), { w: g.map(() => 0), c: 0, from: null, by: -1 }]]);
  let exact = true;
  for (let i = 0; i < times.length; i++) {
    const dt = i ? times[i] - times[i - 1] : 0;
    const next = new Map();
    const put = (w, c, from, by) => {
      for (let a = 0; a < P;) { let b = a + 1; while (b < P && g[b] === g[a]) b++; if (b - a > 1) { const s = w.slice(a, b).sort((x, y) => x - y); for (let k = a; k < b; k++) w[k] = s[k - a]; } a = b; }
      const key = w.map((x) => Math.round(x * 1e4)).join(); const old = next.get(key);
      if (!old || old.c < c) next.set(key, { w, c, from, by });
    };
    for (const s of states.values()) {
      const w = s.w.map((x) => (x - dt > EPS ? x - dt : 0));
      put(w.slice(), s.c, s, -1);
      for (let p = 0; p < P; p++) if (w[p] === 0 && !(p && g[p] === g[p - 1] && w[p - 1] === 0)) { const v = w.slice(); v[p] = g[p]; put(v, s.c + 1, s, g[p]); }
    }
    let best = 0; for (const s of next.values()) best = Math.max(best, s.c);
    for (const [k, s] of next) if (s.c <= best - P) next.delete(k);
    if (next.size > cap) {
      exact = false;
      const keep = [...next].sort((a, b) => b[1].c - a[1].c || sum(a[1].w) - sum(b[1].w)).slice(0, cap);
      states = new Map(keep);
    } else states = next;
  }
  let top = null; for (const s of states.values()) if (!top || s.c > top.c) top = s;
  // Replay the winning path. It remembers which pace was used, so any ready person with that pace will do.
  const by = []; for (let s = top; s && s.from; s = s.from) by.unshift(s.by);
  const last = gaps.map(() => -1e9), used = gaps.map(() => 0);
  const assign = by.map((gap, i) => { if (gap < 0) return -1; let k = -1; gaps.forEach((x, p) => { if (x === gap && times[i] - last[p] >= x - EPS && (k < 0 || used[p] < used[k])) k = p; }); if (k >= 0) { last[k] = times[i]; used[k]++; } return k; });
  return { best: top ? top.c : 0, exact, assign };
}
const sum = (a) => a.reduce((x, y) => x + y, 0);

/** Fair shares: split n notes as evenly as each person's top speed allows. */
export function fairShares(n, caps) {
  const out = caps.map(() => 0); let left = n;
  let open = caps.map((_, i) => i);
  while (left > EPS && open.length) {
    const each = left / open.length; const full = open.filter((i) => caps[i] - out[i] <= each + EPS);
    if (!full.length) { for (const i of open) out[i] += each; break; }
    for (const i of full) { left -= caps[i] - out[i]; out[i] = caps[i]; }
    open = open.filter((i) => !full.includes(i));
  }
  return out;
}

function setup(events, players, opt) {
  const spb = 60 / opt.bpm;
  const time = events.map((e) => e.t * spb);
  const room = events.map((e, i) => {
    let a = 2, b = 2;
    for (let j = i - 1; j >= 0; j--) if (time[i] - time[j] > EPS) { a = time[i] - time[j]; break; }
    for (let j = i + 1; j < events.length; j++) if (time[j] - time[i] > EPS) { b = time[j] - time[i]; break; }
    return Math.min(a, b);
  });
  const total = time.length ? time[time.length - 1] : 0;
  const share = fairShares(events.length, players.map((p) => Math.floor(total / Math.max(p.gap, 0.05)) + 1));
  const gaps = players.map((p) => p.gap), lo = Math.min(...gaps), hi = Math.max(...gaps);
  const slow = gaps.map((g) => (hi - lo < EPS ? 0.5 : (g - lo) / (hi - lo)));
  // Index of the tune note just before each tune note, and whether a new turn is due.
  const prev = []; let last = -1;
  const turn = opt.turn || 'note';
  const barOf = (t) => Math.floor((t - (opt.pickup || 0) + EPS) / (opt.bar || 4));
  const due = [];
  events.forEach((e, i) => {
    if (e.role === 'low') { prev.push(-1); due.push(false); return; }
    prev.push(last);
    if (last < 0) due.push(false);
    else if (turn === 'note') due.push(true);
    else { const size = turn === 'bar' ? 1 : 2; due.push(Math.floor(barOf(e.t) / size) !== Math.floor(barOf(events[last].t) / size)); }
    last = i;
  });
  return { time, room, share, slow, prev, due, gaps };
}

export function costOf(events, players, assign, opt, ctx = setup(events, players, opt)) {
  const { time, room, share, slow, prev, due, gaps } = ctx;
  const last = players.map(() => -1e9), n = players.map(() => 0);
  let c = 0, holes = 0, clash = 0;
  for (let i = 0; i < events.length; i++) {
    const p = assign[i];
    if (p < 0) { holes++; continue; }
    const g = time[i] - last[p];
    if (g < gaps[p] - EPS) clash++;
    else if (g < gaps[p] * 1.25) c += 3 * (1.25 - g / gaps[p]);
    last[p] = time[i]; n[p]++;
    c += 4 * Math.min(1.5, players[p].spread / room[i]);
    c += events[i].role === 'low' ? 1.6 * (1 - slow[p]) : 0.5 * slow[p];
    if (prev[i] >= 0) { const same = assign[prev[i]] === p; if (due[i] ? same : !same) c += 1.2; }
  }
  let bal = 0;
  for (let p = 0; p < players.length; p++) { const s = Math.max(share[p], 1); bal += ((n[p] - share[p]) ** 2) / s; if (!n[p]) c += 300; }
  return c + 1.5 * bal + 1000 * holes + 5000 * clash;
}

/**
 * Shares the notes out. First finds how many can be covered at all, then looks
 * for a kind arrangement that covers that many: beam search, then swaps.
 * Returns {assign, covered, best, exact}.
 */
export function shareOut(events, players, opt) {
  if (opt.style === 'pitch') return pitchEach(events, players, opt);
  const ctx = setup(events, players, opt), { time, room, share, slow, prev, due, gaps } = ctx, P = players.length, N = events.length;
  const width = opt.width || 160;
  let beam = [{ a: [], last: gaps.map(() => -1e9), n: gaps.map(() => 0), c: 0 }];
  for (let i = 0; i < N; i++) {
    const next = [];
    for (const s of beam) {
      let any = false;
      for (let p = 0; p < P; p++) {
        const g = time[i] - s.last[p];
        if (g < gaps[p] - EPS) continue;
        any = true;
        let c = s.c + 4 * Math.min(1.5, players[p].spread / room[i]) + (events[i].role === 'low' ? 1.6 * (1 - slow[p]) : 0.5 * slow[p]);
        if (g < gaps[p] * 1.25) c += 3 * (1.25 - g / gaps[p]);
        if (prev[i] >= 0) { const same = s.a[prev[i]] === p; if (due[i] ? same : !same) c += 1.2; }
        const sh = Math.max(share[p], 1), want = share[p] * (i + 1) / N;
        c += 1.5 * (2 * (s.n[p] - want) + 1) / sh;
        next.push({ s, p, c });
      }
      if (!any || gaps.some((g) => g > 1)) next.push({ s, p: -1, c: s.c + 1000 });
    }
    next.sort((x, y) => x.c - y.c);
    const seen = new Set(); beam = [];
    for (const x of next) {
      const last = x.s.last.slice(), n = x.s.n.slice(); if (x.p >= 0) { last[x.p] = time[i]; n[x.p]++; }
      const key = last.map((l, p) => Math.round(Math.max(0, l + gaps[p] * 1.25 - time[i]) * 100)).join() + '|' + n.join() + '|' + x.p;
      if (seen.has(key)) continue; seen.add(key);
      beam.push({ a: [...x.s.a, x.p], last, n, c: x.c });
      if (beam.length >= width) break;
    }
  }
  let best = beam[0].a, cost = costOf(events, players, best, opt, ctx);
  for (const s of beam.slice(0, 40)) { const c = costOf(events, players, s.a, opt, ctx); if (c < cost) { cost = c; best = s.a; } }
  const polish = (a, cost) => {
    for (let pass = 0, moved = true; moved && pass < 12; pass++) {
      moved = false;
      for (let i = 0; i < N; i++) {
        for (let p = 0; p < P; p++) if (p !== a[i]) { const old = a[i]; a[i] = p; const c = costOf(events, players, a, opt, ctx); if (c < cost - EPS) { cost = c; moved = true; } else a[i] = old; }
        for (let j = i + 1; j < Math.min(N, i + 7); j++) if (a[i] !== a[j]) { [a[i], a[j]] = [a[j], a[i]]; const c = costOf(events, players, a, opt, ctx); if (c < cost - EPS) { cost = c; moved = true; } else [a[i], a[j]] = [a[j], a[i]]; }
      }
    }
    return cost;
  };
  best = best.slice(); cost = polish(best, cost);
  let covered = best.filter((p) => p >= 0).length;
  const top = covered === N ? { best: N, exact: true } : mostNotes(time, gaps);
  if (top.best > covered) { best = top.assign.slice(); cost = polish(best, costOf(events, players, best, opt, ctx)); covered = best.filter((p) => p >= 0).length; }
  return { assign: best, covered, best: Math.max(top.best, covered), exact: top.exact, cost };
}

/** Horn-band rule: every pitch belongs to one person. */
function pitchEach(events, players, opt) {
  const ctx = setup(events, players, opt), { time, gaps, share } = ctx, P = players.length;
  const pitches = [...new Set(events.map((e) => e.p))].sort((a, b) => a - b);
  const build = (own) => {
    const last = gaps.map(() => -1e9);
    return events.map((e, i) => { const p = own[pitches.indexOf(e.p)]; if (time[i] - last[p] < gaps[p] - EPS) return -1; last[p] = time[i]; return p; });
  };
  const cost = (own) => {
    const a = build(own), n = gaps.map(() => 0); let c = 0;
    a.forEach((p) => { if (p < 0) c += 100; else n[p]++; });
    const owns = gaps.map((_, p) => own.filter((x) => x === p).length);
    for (let p = 0; p < P; p++) { c += 1.5 * (n[p] - share[p]) ** 2 / Math.max(share[p], 1); if (!owns[p]) c += 300; else c += 0.6 * (owns[p] - pitches.length / P) ** 2; }
    return c;
  };
  let best = null, bc = Infinity, seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let r = 0; r < 24; r++) {
    const own = pitches.map((_, i) => (r === 0 ? i % P : Math.floor(rnd() * P))); let c = cost(own);
    for (let go = true; go;) {
      go = false;
      for (let i = 0; i < own.length; i++) for (let p = 0; p < P; p++) if (p !== own[i]) { const o = own[i]; own[i] = p; const d = cost(own); if (d < c - EPS) { c = d; go = true; } else own[i] = o; }
      for (let i = 0; i < own.length; i++) for (let j = i + 1; j < own.length; j++) if (own[i] !== own[j]) { [own[i], own[j]] = [own[j], own[i]]; const d = cost(own); if (d < c - EPS) { c = d; go = true; } else [own[i], own[j]] = [own[j], own[i]]; }
    }
    if (c < bc) { bc = c; best = own.slice(); }
  }
  const assign = build(best), covered = assign.filter((p) => p >= 0).length;
  return { assign, covered, best: covered, exact: covered === events.length, cost: bc, own: pitches.map((p, i) => [p, best[i]]) };
}

/** Fastest speed, up to `max`, at which every note has somebody. 0 if none. Slower never hurts, so bisect. */
export function fastestFull(events, gaps, max = 160, min = 16) {
  const ok = (bpm) => { const r = mostNotes(events.map((e) => e.t * 60 / bpm), gaps, 3000); return r.best === events.length; };
  if (ok(max)) return max;
  if (!ok(min)) return 0;
  let a = min, b = max;
  while (b - a > 1) { const m = Math.floor((a + b) / 2); if (ok(m)) a = m; else b = m; }
  return a;
}

/** Plain ways to split a tune, for comparison. Notes that come too soon are lost. */
export function takeTurns(events, players, opt) {
  const last = players.map(() => -1e9);
  return events.map((e, i) => { const p = i % players.length, t = e.t * 60 / opt.bpm; if (t - last[p] < players[p].gap - EPS) return -1; last[p] = t; return p; });
}
