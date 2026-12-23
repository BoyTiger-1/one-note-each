import { h, fill, link, button, say, svg } from '../ui.js';
import { session as S, keep, nameOf } from '../store.js';
import { SEATS, shapePath, INK } from '../core/shapes.js';
import { tryOut, paceName } from '../core/measure.js';
import { listen } from '../input.js';
import { sound, click, audio } from '../audio.js';

export default async function tryout(root, [k]) {
  const at = Math.min(S.band.length - 1, Math.max(0, Number(k) || 0)), p = S.band[at], W = 600, H = 300, EVERY = 2.4, N = 8;
  const clip = `t${at}`, pic = svg(`<svg viewBox="-4 -4 ${W + 8} ${H + 8}" aria-hidden="true"><defs><clipPath id="${clip}"><rect class="gauge" x="0" y="0" width="0" height="${H}"/></clipPath></defs><path d="${shapePath(p.seat, 0, 0, W, H)}" fill="${SEATS[p.seat].ink}" opacity=".16"/><path d="${shapePath(p.seat, 0, 0, W, H)}" fill="${SEATS[p.seat].ink}" clip-path="url(#${clip})"/><path d="${shapePath(p.seat, 0, 0, W, H)}" fill="none" stroke="${INK}" stroke-width="4"/></svg>`), gauge = pic.querySelector('.gauge');
  const pad = h('button', { type: 'button', class: 'try-pad', 'aria-label': 'Your button' }, pic), h1 = h('h1', {}, `Let’s find your pace, ${nameOf(p)}.`), text = h('p', { class: 'lede' }), acts = h('div', { class: 'acts' });
  root.append(h('div', { class: 'try' }, h('div', {}, h1, text, acts), pad));
  let phase = 'idle', cues = [], onCue = [], free = [], raf, timers = [], dead = false;
  const down = (_, t) => { if (phase === 'cue') onCue.push(t); else if (phase === 'free') free.push(t); else return; sound(p, 67, 0.3); pad.classList.remove('hit'); void pad.offsetWidth; pad.classList.add('hit'); };
  const ear = await listen([{ ...p, shake: 0.001 }], { onDown: down, active: () => phase === 'cue' || phase === 'free' });
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); down(0, performance.now() / 1000); }); const lift = () => {}; addEventListener('pointerup', lift);
  const wait = (s) => new Promise((r) => timers.push(setTimeout(r, s * 1000)));
  function intro() { phase = 'idle'; gauge.setAttribute('width', 0); fill(text, 'Two short parts, about half a minute in all. This isn’t a test. It tells the arranger which notes to give you, and how early to show them.'); fill(acts, button('Start', part1, 'btn'), link('#/band', 'Back to the band', 'btn plain')); }
  async function part1() {
    audio(); phase = 'cue'; onCue = []; const t0 = performance.now() / 1000 + 1.2; cues = Array.from({ length: N }, (_, i) => t0 + (i + 1) * EVERY); fill(h1, 'Press when the shape is full.'); fill(text, 'You’ll hear a click as well.'); fill(acts); pad.focus(); say('Press when you hear the click.');
    cues.forEach((c) => click(1000, { delay: c - performance.now() / 1000 }));
    const loop = () => { const t = performance.now() / 1000; if (dead || phase !== 'cue') return; const n = cues.findIndex((c) => c > t - 0.2); if (n < 0) { gauge.setAttribute('width', 0); } else gauge.setAttribute('width', W * Math.max(0, Math.min(1, 1 - (cues[n] - t) / (EVERY * 0.8)))); fill(text, n < 0 ? 'That’s all of them.' : `${N - n} to go. You’ll hear a click as well.`); raf = requestAnimationFrame(loop); }; loop();
    await wait(cues[N - 1] - performance.now() / 1000 + 1.3); if (!dead) part2();
  }
  async function part2() { phase = 'rest'; cancelAnimationFrame(raf); fill(h1, 'Now at your own speed.'); fill(text, 'For twelve seconds, press again and again, only as often as feels comfortable.'); say(text.textContent); await wait(2.4); if (dead) return; phase = 'free'; free = []; gauge.setAttribute('width', W); for (let s = 12; s > 0; s--) { fill(text, `Press as often as feels comfortable. ${s}`); gauge.setAttribute('width', (W * s) / 12); await wait(1); if (dead) return; } done(); }
  function done() {
    phase = 'done'; const r = tryOut({ cues, onCue, free });
    if (onCue.length + free.length < 3) { fill(h1, 'We didn’t see enough presses.'); fill(text, 'Check that your key or switch works on the band page, or set the pace by hand there.'); fill(acts, button('Try again', part1, 'btn'), link('#/band', 'Back to the band', 'btn plain')); return; }
    fill(h1, `${paceName(r.gap)}.`); h1.dataset.title = 'Your pace';
    fill(text, h('span', { class: 'block' }, `You’re comfortable leaving ${r.gap.toFixed(1)} seconds between presses.`), h('span', { class: 'block' }, Math.abs(r.lead) < 0.06 ? 'You press right with the cue.' : r.lead > 0 ? `You usually press ${r.lead.toFixed(2)} seconds after the cue, so we’ll show your notes that much sooner.` : `You usually press ${(-r.lead).toFixed(2)} seconds before the cue, so we’ll show your notes that much later.`), r.shake > 0.09 && h('span', { class: 'block' }, `Some presses came in quick pairs. We’ll ignore a second press within ${r.shake.toFixed(2)} seconds.`));
    say(text.textContent); fill(acts, button('Use this', () => { Object.assign(p, { gap: r.gap, lead: Math.abs(r.lead) < 0.06 ? 0 : r.lead, spread: r.spread, shake: r.shake }); S.swaps = {}; keep(); location.hash = '#/band'; }, 'btn'), button('Try again', part1, 'btn plain'), link('#/band', 'Leave it as it was', 'btn plain')); acts.firstChild.focus();
  }
  intro(); return () => { dead = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); ear.stop(); };
}
