// Standard MIDI files, in and out.
const vlq = (n) => { const o = [n & 127]; while ((n >>= 7)) o.unshift((n & 127) | 128); return o; };
const PROGRAM = { horn: 60, bell: 14, string: 46, voice: 52, reed: 68, wood: 12, own: 88 };

/** notes [{at, d, p, player}] in seconds. One track per player, so parts stay apart. */
export function writeMidi(notes, players, title) {
  const PPQ = 480, tick = (s) => Math.max(0, Math.round(s * 2 * PPQ)); // 120 bpm: a second is two quarters
  const text = (type, s) => { const b = [...new TextEncoder().encode(s)]; return [0, 255, type, ...vlq(b.length), ...b]; };
  const chunk = (d) => [77, 84, 114, 107, (d.length >>> 24) & 255, (d.length >>> 16) & 255, (d.length >>> 8) & 255, d.length & 255, ...d];
  const tracks = [chunk([...text(3, title), 0, 255, 81, 3, 7, 161, 32, 0, 255, 47, 0])];
  players.forEach((pl, k) => {
    const ch = k >= 9 ? k + 1 : k, ev = [];
    for (const n of notes) if (n.player === k) { ev.push([tick(n.at), 1, n.p]); ev.push([tick(n.at + n.d * 0.95), 0, n.p]); }
    ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const d = [...text(3, pl.name), 0, 192 | ch, PROGRAM[pl.voice] ?? 0]; let t = 0;
    for (const [at, on, p] of ev) { d.push(...vlq(at - t), (on ? 144 : 128) | ch, p, on ? 92 : 0); t = at; }
    tracks.push(chunk([...d, 0, 255, 47, 0]));
  });
  return new Uint8Array([77, 84, 104, 100, 0, 0, 0, 6, 0, 1, 0, tracks.length, PPQ >> 8, PPQ & 255, ...tracks.flat()]);
}

/** Reads a MIDI file. Returns {ppq, bpm, bar, tracks: [{name, notes: [{t, d, p}]}]} in quarter notes. */
export function readMidi(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes); const u16 = (o) => (b[o] << 8) | b[o + 1], u32 = (o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
  if (b.length < 14 || u32(0) !== 0x4d546864) throw new Error('This is not a MIDI file.');
  const ppq = u16(12); if (ppq & 0x8000 || !ppq) throw new Error('This MIDI file counts in film frames, which we cannot read.');
  let o = 8 + u32(4), bpm = 100, bar = 4, gotBpm = false; const tracks = [];
  while (o + 8 <= b.length) {
    const id = u32(o), len = u32(o + 4), end = Math.min(b.length, o + 8 + len); o += 8;
    if (id !== 0x4d54726b) { o = end; continue; }
    let t = 0, run = 0, name = ''; const open = new Map(), notes = [];
    const v = () => { let n = 0, c; do { if (o >= end) return n; c = b[o++]; n = (n << 7) | (c & 127); } while (c & 128); return n; };
    while (o < end) {
      t += v(); let s = b[o]; if (s & 128) { o++; if (s < 240) run = s; } else s = run;
      if (!s) throw new Error('This MIDI file is damaged.');
      if (s === 255) { const type = b[o++], n = v(); if (type === 3) name = new TextDecoder().decode(b.slice(o, o + n)).slice(0, 60); if (type === 81 && !gotBpm) { bpm = Math.round(6e7 / ((b[o] << 16) | (b[o + 1] << 8) | b[o + 2])); gotBpm = true; } if (type === 88 && !tracks.length) bar = (b[o] * 4) / 2 ** b[o + 1]; o += n; if (type === 47) break; }
      else if (s === 240 || s === 247) o += v();
      else { const k = s & 240, a = b[o++], c = k === 192 || k === 208 ? 0 : b[o++], key = ((s & 15) << 8) | a;
        if (k === 144 && c && (s & 15) !== 9) { open.set(key, t); } else if ((k === 128 || (k === 144 && !c)) && open.has(key)) { const at = open.get(key); open.delete(key); notes.push({ t: at / ppq, d: Math.max(0.1, (t - at) / ppq), p: a }); } }
    }
    o = end; if (notes.length) tracks.push({ name, notes: notes.sort((x, y) => x.t - y.t || y.p - x.p) });
  }
  if (!tracks.length) throw new Error('There are no notes in this MIDI file.');
  return { ppq, bpm: Math.min(220, Math.max(30, bpm)), bar, tracks };
}

/** Keeps the top line only, snapped to sixteenths, at most `max` notes. */
export function topLine(notes, max = 160) {
  const q = (x) => Math.round(x * 4) / 4, by = new Map();
  for (const n of notes) { const t = q(n.t), old = by.get(t); if (!old || n.p > old.p) by.set(t, { t, d: Math.max(0.25, q(n.d)), p: n.p }); }
  const s = [...by.values()].sort((a, b) => a.t - b.t), out = [];
  for (const n of s) { const l = out[out.length - 1]; if (l && n.t < l.t + l.d - 0.01) { if (n.p < l.p - 9) continue; l.d = Math.max(0.25, n.t - l.t); } out.push({ ...n }); }
  const first = out.length ? Math.floor(out[0].t) : 0;
  return out.slice(0, max).map((n) => ({ ...n, t: n.t - first }));
}
/** Guess at the home note: best match of note time against major and minor scales. */
export function guessKey(notes) {
  const h = Array(12).fill(0); for (const n of notes) h[n.p % 12] += n.d; const last = notes[notes.length - 1].p % 12; let best = { v: -1e9 };
  for (let k = 0; k < 12; k++) for (const minor of [false, true]) { let v = 0; for (const s of minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]) v += h[(k + s) % 12]; v += h[k] * 0.5 + h[(k + 7) % 12] * 0.3 + (last === k ? 0.3 * notes.length * 0.2 : 0); if (v > best.v + 1e-9) best = { v, tonic: k, minor }; }
  return { tonic: best.tonic, minor: best.minor };
}
