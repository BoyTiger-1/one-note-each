// Anything a person can do on purpose, turned into "player k pressed".
export const keyName = (code) => ({ Space: 'Space bar', Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace', ArrowUp: 'Up arrow', ArrowDown: 'Down arrow', ArrowLeft: 'Left arrow', ArrowRight: 'Right arrow' })[code] || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Number pad ');
/** A phone or tablet, where a key name alone would leave people stuck. */
export const fingers = () => matchMedia('(hover:none) and (pointer:coarse)').matches;
export const inputName = (i) => (!i ? 'Not set' : i.type === 'key' ? keyName(i.code) : i.type === 'pad' ? `Controller button ${i.button + 1}${i.pad ? ` on controller ${i.pad + 1}` : ''}` : i.type === 'mic' ? 'Any sound' : i.type === 'move' ? 'Any movement' : i.type === 'touch' ? 'Touching the screen' : 'Not set');
export const inputShort = (i) => (!i ? '' : i.type === 'key' ? keyName(i.code).replace(' bar', '').replace(' arrow', '') : i.type === 'pad' ? `Button ${i.button + 1}` : i.type === 'mic' ? 'Sound' : i.type === 'move' ? 'Move' : 'Touch');
const same = (a, b) => a && b && a.type === b.type && (a.type === 'key' ? a.code === b.code : a.type === 'pad' ? a.pad === b.pad && a.button === b.button : false);

/**
 * players: [{input, shake}]. onDown(k, seconds), onUp(k). onLevel(k, 0..1) for sound and movement.
 * Keys are swallowed only when they belong to a player, so the page stays usable.
 */
export async function listen(players, { onDown, onUp, onLevel, active = () => true, onProblem }) {
  const off = [], lastAt = players.map(() => -9), held = players.map(() => false);
  const down = (k, t) => { const s = t / 1000; if (held[k] || s - lastAt[k] < (players[k].shake ?? 0.08)) return; held[k] = true; lastAt[k] = s; onDown(k, s); };
  const up = (k) => { if (held[k]) { held[k] = false; onUp?.(k); } };
  const on = (t, e, f, o) => { t.addEventListener(e, f, o); off.push(() => t.removeEventListener(e, f, o)); };
  const find = (inp) => players.findIndex((p) => same(p.input, inp));
  const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !['range', 'radio', 'checkbox'].includes(e.target.type);
  on(window, 'keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || !active() || typing(e)) return; const k = find({ type: 'key', code: e.code }); if (k < 0) return; e.preventDefault(); if (!e.repeat) down(k, e.timeStamp); });
  on(window, 'keyup', (e) => { const k = find({ type: 'key', code: e.code }); if (k >= 0) { if (active() && !typing(e)) e.preventDefault(); up(k); } });
  on(window, 'blur', () => players.forEach((_, k) => up(k)));
  let raf, dead = false; const was = new Map(); const tasks = [];
  if (players.some((p) => p.input?.type === 'pad')) tasks.push(() => { for (const gp of navigator.getGamepads?.() || []) if (gp) gp.buttons.forEach((b, i) => { const id = gp.index + '-' + i, k = find({ type: 'pad', pad: gp.index, button: i }); if (k < 0) return; if (b.pressed && !was.get(id) && active()) down(k, performance.now()); if (!b.pressed && was.get(id)) up(k); was.set(id, b.pressed); }); });
  const mics = players.map((p, k) => (p.input?.type === 'mic' ? k : -1)).filter((k) => k >= 0), cams = players.map((p, k) => (p.input?.type === 'move' ? k : -1)).filter((k) => k >= 0);
  if (mics.length) try {
    const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false } }); off.push(() => st.getTracks().forEach((t) => t.stop()));
    const c = new AudioContext(), an = c.createAnalyser(); an.fftSize = 512; c.createMediaStreamSource(st).connect(an); off.push(() => c.close()); const buf = new Float32Array(512); const gate = trigger();
    tasks.push(() => { an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; const db = Math.max(0, Math.min(1, (20 * Math.log10(Math.sqrt(s / 512) + 1e-6) + 60) / 50)); for (const k of mics) { const r = gate(db, players[k].input.level ?? 0.5); onLevel?.(k, db); if (r === 1 && active()) down(k, performance.now()); if (r === -1) up(k); } });
  } catch (e) { onProblem?.('mic', e); }
  if (cams.length) try {
    const st = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240, frameRate: 30 } }); off.push(() => st.getTracks().forEach((t) => t.stop()));
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = st; await v.play(); const cv = document.createElement('canvas'); cv.width = 64; cv.height = 48; const g = cv.getContext('2d', { willReadFrequently: true }); let prev = null; const gates = cams.map(() => trigger());
    tasks.push(() => { if (v.currentTime === v._t) return; v._t = v.currentTime; g.drawImage(v, 0, 0, 64, 48); const d = g.getImageData(0, 0, 64, 48).data, y = new Float32Array(64 * 48); for (let i = 0; i < y.length; i++) y[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.6 + d[i * 4 + 2] * 0.1; if (prev) cams.forEach((k, n) => { const m = movedIn(prev, y, 64, 48, 1 - (n + 1) / cams.length, 1 - n / cams.length); onLevel?.(k, m); const r = gates[n](m, players[k].input.level ?? 0.35); if (r === 1 && active()) down(k, performance.now()); if (r === -1) up(k); }); prev = y; });
  } catch (e) { onProblem?.('move', e); }
  if (dead) off.forEach((f) => f());
  if (tasks.length) { const loop = () => { if (dead) return; tasks.forEach((f) => f()); raf = requestAnimationFrame(loop); }; loop(); }
  return { down: (k, t = performance.now()) => active() && down(k, t), up, stop: () => { dead = true; cancelAnimationFrame(raf); off.forEach((f) => f()); } };
}

/** Fires once when a level rises past the line, and re-arms when it falls well below it. */
export function trigger() { let on = false; return (v, line) => { if (!on && v >= line) { on = true; return 1; } if (on && v < line * 0.7) { on = false; return -1; } return 0; }; }

/** Share of a vertical strip of the picture that changed, scaled so a waved hand is near 1. Overall brightness changes are ignored. */
export function movedIn(a, b, w, h, x0, x1) {
  const l = Math.floor(x0 * w), r = Math.ceil(x1 * w); let mean = 0, n = 0; for (let y = 0; y < h; y++) for (let x = l; x < r; x++) { mean += b[y * w + x] - a[y * w + x]; n++; } mean /= n || 1;
  let c = 0; for (let y = 0; y < h; y++) for (let x = l; x < r; x++) if (Math.abs(b[y * w + x] - a[y * w + x] - mean) > 18) c++; return Math.min(1, (c / (n || 1)) * 6);
}

/** Waits for the next key or controller button and returns it. */
export function learn(signal) {
  return new Promise((res) => {
    let raf; const end = (v) => { cancelAnimationFrame(raf); window.removeEventListener('keydown', key, true); res(v); };
    const key = (e) => { e.preventDefault(); e.stopPropagation(); if (e.code === 'Escape') return end(null); if (['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'].includes(e.code) || !e.code) return; end({ type: 'key', code: e.code }); };
    window.addEventListener('keydown', key, true); signal?.addEventListener('abort', () => end(null));
    const idle = new Set(); for (const gp of navigator.getGamepads?.() || []) if (gp) gp.buttons.forEach((b, i) => b.pressed && idle.add(gp.index + '-' + i));
    const loop = () => { for (const gp of navigator.getGamepads?.() || []) if (gp) for (let i = 0; i < gp.buttons.length; i++) { const id = gp.index + '-' + i; if (gp.buttons[i].pressed) { if (!idle.has(id)) return end({ type: 'pad', pad: gp.index, button: i }); } else idle.delete(id); } raf = requestAnimationFrame(loop); }; loop();
  });
}
