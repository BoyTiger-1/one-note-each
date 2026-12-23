// Every sound is calculated here. No samples are shipped.
export const RATE = 32000;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export const VOICES = [
  { id: 'horn', name: 'Horn' }, { id: 'bell', name: 'Bell' }, { id: 'string', name: 'String' },
  { id: 'voice', name: 'Voice' }, { id: 'reed', name: 'Reed' }, { id: 'wood', name: 'Wood' },
];

function partial(out, sr, f, amp, env, phase = 0, vib = 0) {
  if (f > sr * 0.45 || amp < 1e-4) return;
  if (vib) { let ph = phase; const k = (2 * Math.PI) / sr; for (let i = 0; i < out.length; i++) { const t = i / sr, v = vib * Math.min(1, Math.max(0, (t - 0.25) * 2.5)); ph += k * f * (1 + v * Math.sin(2 * Math.PI * 5.3 * t)); out[i] += amp * env(t) * Math.sin(ph); } return; }
  const w = (2 * Math.PI * f) / sr, c = 2 * Math.cos(w); let a = Math.sin(phase - w), b = Math.sin(phase - 2 * w);
  for (let i = 0; i < out.length; i++) { const s = c * a - b; b = a; a = s; out[i] += amp * env(i / sr) * s; }
}
const hold = (dur, at, rel) => (t) => (t < at ? t / at : t < dur ? 1 : Math.max(0, 1 - (t - dur) / rel) ** 2);

/** One note as mono samples at `sr`. */
export function renderNote(voice, midi, dur, sr = RATE) {
  const f = hz(midi); dur = Math.min(Math.max(dur, 0.12), 6);
  const tail = { bell: 2.2, string: 0.9, wood: 0.5 }[voice] || 0.22;
  const out = new Float32Array(Math.ceil((dur + tail) * sr));
  if (voice === 'bell') {
    for (const [r, a, d] of [[0.5, 0.18, 1.4], [1, 0.6, 1.1], [2, 0.42, 0.8], [2.4, 0.14, 0.6], [3, 0.22, 0.5], [4.1, 0.14, 0.32], [5.43, 0.08, 0.2]]) partial(out, sr, f * r, a, (t) => Math.min(1, t / 0.003) * Math.exp(-t / d));
  } else if (voice === 'wood') {
    for (const [r, a, d] of [[1, 0.95, 0.34], [3.93, 0.26, 0.1], [9.2, 0.1, 0.04]]) partial(out, sr, f * r, a, (t) => Math.min(1, t / 0.002) * Math.exp(-t / (d * Math.min(1.6, 260 / f + 0.5))));
  } else if (voice === 'string') {
    const N = sr / f - 0.28 /* the smoothing in the loop adds 0.28 of a sample */, L = Math.floor(N), buf = new Float32Array(L + 2); let seed = 11 + midi;
    for (let i = 0; i < L; i++) { seed = (seed * 16807) % 2147483647; buf[i] = seed / 1073741823 - 1; }
    for (let k = 0; k < 4; k++) for (let i = 1; i < L; i++) buf[i] = 0.5 * (buf[i] + buf[i - 1]);
    let mid = 0; for (let i = 0; i < L; i++) mid += buf[i] / L; for (let i = 0; i < L; i++) buf[i] -= mid; // a pluck that starts off centre stays off centre
    const line = new Float32Array(out.length), keep = Math.exp(-1 / (f * 0.75)); const fr = N - L;
    for (let i = 0; i < out.length; i++) { if (i < L) line[i] = buf[i]; else { const a = line[i - L], b = line[i - L - 1] || 0, c = line[i - L - 2] || 0; const y1 = a * (1 - fr) + b * fr, y2 = b * (1 - fr) + c * fr; line[i] = keep * (0.72 * y1 + 0.28 * y2); } out[i] = line[i] * 1.5 * (i / sr < dur ? 1 : Math.max(0, 1 - (i / sr - dur) / tail)); }
  } else if (voice === 'voice') {
    const env = hold(dur, 0.07, 0.2), form = [[700, 110, 1], [1150, 120, 0.55], [2600, 200, 0.2]];
    for (let k = 1; k <= 22; k++) { const F = f * k; let g = 0.02; for (const [c, w, a] of form) g += a / (1 + ((F - c) / w) ** 2); partial(out, sr, F, (0.75 * g) / Math.sqrt(k) + (k === 1 ? 0.35 : 0), env, k * 1.7, 0.006); }
  } else if (voice === 'reed') {
    const env = hold(dur, 0.03, 0.12); for (let k = 1; k <= 15; k += 2) partial(out, sr, f * k, 0.55 / k ** 1.15, env, k); partial(out, sr, f * 2, 0.07, env);
  } else {
    for (let k = 1; k <= 14; k++) { const bright = 0.02 + 0.012 * k; const base = hold(dur, 0.035 + bright, 0.18); partial(out, sr, f * k, (0.6 * Math.exp(-((k - 1) * f) / 900)) / k ** 0.4, (t) => base(t) * (0.82 + 0.18 * Math.exp(-t * 3)), k * 0.6); }
  }
  return level(out, sr);
}
/** Evens out loudness: scale the loudest 100 ms to one RMS, with a peak limit. */
function level(out, sr, rms = 0.17) {
  const n = Math.floor(sr * 0.1); let s = 0, best = 0, pk = 0;
  for (let i = 0; i < out.length; i++) { s += out[i] ** 2; if (i >= n) s -= out[i - n] ** 2; if (s > best) best = s; pk = Math.max(pk, Math.abs(out[i])); }
  const g = Math.min(rms / Math.sqrt(best / n || 1), 0.85 / (pk || 1)); for (let i = 0; i < out.length; i++) out[i] *= g;
  const fade = Math.floor(sr * 0.01); for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}

/** YIN pitch detection. Returns {f, sure} with sure from 0 to 1, or null. */
export function findPitch(x, sr, lo = 60, hi = 1100) {
  const W = Math.min(2048, x.length >> 1), max = Math.min(Math.floor(sr / lo), x.length - W - 1), min = Math.floor(sr / hi);
  if (max <= min + 2) return null;
  // The loudest window.
  let at = 0, best = 0; for (let s = 0; s + W + max < x.length; s += W >> 1) { let e = 0; for (let i = 0; i < W; i += 4) e += x[s + i] ** 2; if (e > best) { best = e; at = s; } }
  if (best < 1e-5) return null;
  const d = new Float32Array(max + 1); let run = 0;
  for (let k = 1; k <= max; k++) { let s = 0; for (let i = 0; i < W; i++) { const v = x[at + i] - x[at + i + k]; s += v * v; } run += s; d[k] = run ? (s * k) / run : 1; }
  let k = min; while (k < max && d[k] > 0.15) k++;
  if (k >= max) { k = min; for (let i = min; i <= max; i++) if (d[i] < d[k]) k = i; } else while (k + 1 < max && d[k + 1] < d[k]) k++;
  const a = d[k - 1], b = d[k], c = d[k + 1] ?? b, sh = a + c - 2 * b ? (a - c) / (2 * (a + c - 2 * b)) : 0;
  return { f: sr / (k + sh), sure: Math.max(0, 1 - b) };
}

/** Cuts silence from both ends of a recording. */
export function trimSound(x, sr) {
  let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); if (pk < 0.01) return null;
  let a = 0, b = x.length - 1; while (a < b && Math.abs(x[a]) < pk * 0.08) a++; while (b > a && Math.abs(x[b]) < pk * 0.04) b--;
  a = Math.max(0, a - Math.floor(sr * 0.005)); const y = x.slice(a, Math.min(b + 1, a + sr * 2)); for (let i = 0; i < y.length; i++) y[i] /= pk; return y;
}

/**
 * Makes any recorded sound sing a given note. A sound with a clear pitch is
 * re-pitched. Anything else (a clap, a door, breath) rings a tuned string.
 */
export function singWith(x, sr, midi, dur, pitch = findPitch(x, sr)) {
  const f = hz(midi), n = Math.ceil((Math.min(dur, 5) + 0.5) * sr), out = new Float32Array(n);
  const env = hold(Math.min(dur, 5), 0.004, 0.45);
  if (pitch && pitch.sure > 0.82) {
    const r = f / pitch.f, from = Math.floor(x.length * 0.35), to = Math.floor(x.length * 0.8), xf = Math.min(Math.floor(sr * 0.04), (to - from) >> 2);
    let pos = 0; const per = sr / pitch.f, span = Math.max(per, Math.round((to - from - xf) / per) * per);
    for (let i = 0; i < n; i++) {
      if (pos >= from + span + xf) pos -= span;
      const rd = (q) => { const k = Math.floor(q), z = q - k; return (x[k] || 0) * (1 - z) + (x[k + 1] || 0) * z; };
      let v = rd(pos); if (pos > from + span) { const m = (pos - from - span) / xf; v = v * (1 - m) + rd(pos - span) * m; }
      out[i] = v * env(i / sr); pos += r;
    }
  } else {
    const D = sr / f - 0.2, L = Math.floor(D), z = D - L, g = Math.exp(-1 / (f * 0.7)), y = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = y[i - L] || 0, b = y[i - L - 1] || 0, c = y[i - L - 2] || 0; y[i] = 0.35 * (x[i] || 0) + g * (0.8 * (a * (1 - z) + b * z) + 0.2 * (b * (1 - z) + c * z)); out[i] = (y[i] + 0.12 * (x[i] || 0)) * env(i / sr); }
  }
  return level(out, sr);
}

/** Mixes [{at, buf, pan, gain}] to stereo with a small room around it. */
export function mix(parts, sr = RATE) {
  const len = Math.ceil(Math.max(...parts.map((p) => p.at * sr + p.buf.length), sr) + sr * 1.2);
  const L = new Float32Array(len), R = new Float32Array(len);
  for (const p of parts) { const s = Math.max(0, Math.round(p.at * sr)), a = ((p.pan || 0) + 1) * Math.PI / 4, gl = Math.cos(a) * (p.gain ?? 1), gr = Math.sin(a) * (p.gain ?? 1); for (let i = 0; i < p.buf.length; i++) { L[s + i] += p.buf[i] * gl; R[s + i] += p.buf[i] * gr; } }
  const room = (x, off) => { const wet = new Float32Array(len); for (const [ms, g] of [[37.1, 0.76], [41.3, 0.74], [47.9, 0.72], [53.7, 0.7]]) { const D = Math.round(((ms + off) * sr) / 1000), y = new Float32Array(len); let lp = 0; for (let i = 0; i < len; i++) { const b = i >= D ? y[i - D] : 0; lp += 0.45 * (b - lp); y[i] = x[i] + g * lp; wet[i] += b * 0.06; } } return wet; };
  const wl = room(L, 0), wr = room(R, 1.3); let pk = 0;
  for (let i = 0; i < len; i++) { L[i] += wl[i]; R[i] += wr[i]; pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); }
  const g = 0.9 / (pk || 1); for (let i = 0; i < len; i++) { L[i] *= g; R[i] *= g; }
  return [L, R];
}
export function wav([L, R], sr = RATE) {
  const b = new ArrayBuffer(44 + L.length * 4), v = new DataView(b), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + L.length * 4, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, L.length * 4, true);
  for (let i = 0; i < L.length; i++) { v.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); v.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
  return b;
}
