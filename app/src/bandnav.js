// The house band is the menu. Each player opens a page, and on the home page they play for you.
import { h, svg } from './ui.js';
import { figure, lookAt } from './figures.js';
export const HOUSE = [
  { to: 'band', name: 'Band', seat: 1, voice: 'bell' }, { to: 'tune', name: 'Tunes', seat: 2, voice: 'string' }, { to: 'parts', name: 'Parts', seat: 3, voice: 'voice' },
  { to: 'play', name: 'Play', seat: 0, voice: 'horn' }, { to: 'shelf', name: 'Wall', seat: 4, voice: 'reed' }, { to: 'concerts', name: 'Concerts', seat: 5, voice: 'wood' },
];
const OWNER = { write: 'tune', practise: 'parts', take: 'shelf', show: 'shelf', tryout: 'band', start: 'band', concert: 'concerts' };
const links = new Map(); let you = null;
export function mount(el) {
  el.append(h('ul', {}, HOUSE.map((m) => { const f = svg(figure(m.seat, m.voice)), a = h('a', { href: '#/' + m.to, onClick: (e) => { if (you && m.to === 'play') { e.preventDefault(); if (e.detail === 0) you(); } }, onPointerdown: (e) => { if (you && m.to === 'play' && !e.button) { e.preventDefault(); you(); } }, onKeydown: (e) => { if (you && m.to === 'play' && e.code === 'Space') e.stopPropagation(); } }, f, h('span', {}, m.name)); links.set(m.to, a); return h('li', { style: `--k:${m.seat}` }, a); })));
}
export const figs = () => [...links.values()].map((a) => a.querySelector('.fig'));
export const figOf = (seat) => links.get(HOUSE.find((m) => m.seat === seat)?.to)?.querySelector('.fig');
export function mark(page) { const on = OWNER[page] || page; for (const [k, a] of links) { if (k === on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); } }
/** While the home page plays, the red player is you: an outline that fills when you press. */
export function lendYou(press) {
  const a = links.get('play'); you = press; const m = HOUSE[3];
  a.querySelector('.fig').replaceWith(svg(figure(0, m.voice, { mode: press ? 'gauge' : 'full' }))); a.querySelector('span').textContent = press ? 'You' : m.name; a.classList.toggle('you', !!press);
  if (press) { a.setAttribute('role', 'button'); a.setAttribute('aria-label', 'You. Press to play your note'); } else { a.removeAttribute('role'); a.removeAttribute('aria-label'); a.classList.remove('wait'); }
}
export const youWait = (on) => links.get('play').classList.toggle('wait', on);
let raf; export function gaze(x, y) { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => lookAt(figs(), x, y)); }
export function gazeAtYou() { const b = links.get('play').getBoundingClientRect(); lookAt(figs().filter((_, i) => i !== 3), b.left + b.width / 2, b.top + b.height * 0.4); }
