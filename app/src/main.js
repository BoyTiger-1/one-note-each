import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
import './style.css';
import { h, fill, link, svg, toast } from './ui.js';
import { boot } from './store.js';
import { SEATS, shapePath } from './core/shapes.js';

const PAGES = {
  '': () => import('./pages/home.js'), band: () => import('./pages/band.js'), tryout: () => import('./pages/tryout.js'), tune: () => import('./pages/tune.js'), write: () => import('./pages/write.js'),
  parts: () => import('./pages/parts.js'), play: () => import('./pages/play.js'), take: () => import('./pages/take.js'), pass: () => import('./pages/pass.js'), part: () => import('./pages/part.js'),
  shelf: () => import('./pages/shelf.js'), roots: () => import('./pages/roots.js'), how: () => import('./pages/how.js'),
};
const NAV = [['band', 'Band'], ['tune', 'Tune'], ['parts', 'Parts'], ['play', 'Play'], ['shelf', 'Shelf'], ['roots', 'Where it comes from'], ['how', 'How it works']];
const main = document.getElementById('main'), head = document.getElementById('head');
const mark = () => svg(`<svg viewBox="0 0 50 24" width="50" height="24" aria-hidden="true"><path d="${shapePath(0, 0, 0, 23, 24)}" fill="${SEATS[0].ink}"/><path d="${shapePath(2, 27, 0, 23, 24)}" fill="${SEATS[1].ink}"/></svg>`);
fill(head, h('a', { href: '#/', class: 'logo' }, mark(), h('span', {}, 'One Note Each')), h('nav', { 'aria-label': 'Pages' }, NAV.map(([k, t]) => link('#/' + k, t))));

let leave = null, turn = 0;
async function show() {
  const [k = '', ...rest] = location.hash.replace(/^#\/?/, '').split('/'), me = ++turn, page = PAGES[k] || PAGES[''];
  leave?.(); leave = null;
  document.body.dataset.page = PAGES[k] ? k || 'home' : 'home';
  for (const a of head.querySelectorAll('nav a')) { if (a.getAttribute('href') === '#/' + k || (k === 'write' && a.textContent === 'Tune') || (k === 'take' && a.textContent === 'Shelf') || (k === 'tryout' && a.textContent === 'Band')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  try {
    const m = await page(); if (me !== turn) return;
    const root = h('div', { class: 'page' }); main.replaceChildren(root); window.scrollTo(0, 0);
    const bye = await m.default(root, rest); if (me !== turn) { bye?.(); return; } leave = bye;
    const t = root.querySelector('h1'); document.title = (k ? (t?.dataset.title || t?.textContent || '') + ' · ' : '') + 'One Note Each';
    if (started && t) { t.tabIndex = -1; t.focus({ preventScroll: true }); } started = true;
  } catch (e) {
    console.error(e); if (me !== turn) return;
    main.replaceChildren(h('div', { class: 'page plain' }, h('h1', {}, 'That did not open'), h('p', {}, e.message || 'Something went wrong.'), h('p', {}, link('#/', 'Back to the start', 'btn'))));
  }
}
let started = false;
window.addEventListener('hashchange', show);
window.addEventListener('unhandledrejection', (e) => { console.error(e.reason); toast('Something went wrong. Try that again.'); });
boot().then(show);
