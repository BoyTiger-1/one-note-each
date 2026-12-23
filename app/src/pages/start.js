// First run: who is here, who needs longer, which tune. Three taps and the band is playing.
import { h, fill, button, svg, say, plural } from '../ui.js';
import { figure, hop } from '../figures.js';
import { TUNES } from '../core/tunes.js';
import { PACES } from '../core/measure.js';
import { newPlayer, newBand, shareFor, session as S, keep, useTune, all, quickBand } from '../store.js';
import { fingers, inputName } from '../input.js';
import { sound, panOf } from '../audio.js';
import { tuneSheet, footer } from '../scraps.js';
const NOTE = [67, 64, 60, 72, 69, 62, 65, 71];

export default function start(root) {
  let n = 3; const people = Array.from({ length: 8 }, (_, s) => ({ ...newPlayer(s), slow: false }));
  const crew = h('ul', { class: 'walkon' }), num = h('output', { class: 'count' }), tunes = h('div', { class: 'three' });
  const band = () => { const b = people.slice(0, n).map(({ slow, ...p }) => { const q = PACES[slow ? 3 : 1]; return { ...p, gap: q.gap, spread: q.spread }; }); return n === 1 ? [b[0], ...quickBand(1).slice(1)] : b; };
  function draw(fresh = -1) {
    num.textContent = n; less.disabled = n <= 1; more.disabled = n >= 8;
    fill(crew, people.slice(0, n).map((p, k) => { const f = svg(figure(p.seat, p.voice)); return h('li', { class: k === fresh ? 'enter' : '' }, h('button', { type: 'button', class: 'who-fig', 'aria-label': `Hear player ${'ABCDEFGH'[k]}`, onClick: () => { sound(p, NOTE[k], 0.5, { pan: panOf(k, n) }); hop(f); } }, f), h('input', { type: 'text', value: p.name, maxLength: 24, placeholder: `Player ${'ABCDEFGH'[k]}`, 'aria-label': `Name of player ${'ABCDEFGH'[k]}`, autocomplete: 'off', onInput: (e) => { p.name = e.target.value; } }), h('label', { class: 'slow' }, h('input', { type: 'checkbox', checked: p.slow, onChange: (e) => { p.slow = e.target.checked; pick(); say(p.slow ? 'They will get long, slow notes.' : 'They will get quicker notes.'); } }), 'Needs longer'), h('small', {}, (fingers() ? 'Tap to play' : inputName(p.input)))); }));
    pick();
  }
  function pick() {
    const b = band(), best = TUNES.map((t) => { const a = shareFor(t, t.bpm, { band: b }); return { t, full: a.covered / a.events.length, len: a.events.length }; }).sort((x, y) => y.full - x.full || x.len - y.len).slice(0, 3);
    fill(tunes, best.map(({ t, full }) => h('button', { type: 'button', class: 'three-one', onClick: async () => { const old = S.bandId === 'first' && !S.bandName && !(await all('takes').catch(() => [])).length && !(await all('concerts').catch(() => [])).length; if (old) { S.band = b; S.bench = []; } else await newBand(b); S.waits = true; S.concert = null; keep(); useTune(t); location.hash = '#/play'; } }, tuneSheet(t, {}, 'span'), h('strong', {}, h('span', { class: 'sr' }, 'Play '), t.title), h('span', {}, full === 1 ? 'Every note fits' : `${Math.round(full * 100)}% fits, and it waits`))));
  }
  const step = (d) => { n = Math.max(1, Math.min(8, n + d)); draw(d > 0 ? n - 1 : -1); say(plural(n, 'person', 'people')); };
  const less = button('−', () => step(-1), 'round', { 'aria-label': 'One fewer' }), more = button('+', () => step(1), 'round', { 'aria-label': 'One more' });
  root.append(h('div', { class: 'start' }, h('div', { class: 'start-top' }, h('h1', {}, 'Who’s here?'), h('div', { class: 'counter' }, less, num, more), h('p', { class: 'lede' }, 'Each person gets one button. Tick anyone who likes a longer gap between presses. You can change all of this later.')), crew, h('div', { class: 'start-tunes' }, h('div', {}, h('h2', {}, 'Pick one and play'), h('p', {}, 'These three suit the people above. The tune will wait for everybody.')), tunes)), footer());
  draw();
}
