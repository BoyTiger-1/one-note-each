import '@fontsource/bowlby-one/400.css';
import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
import './style.css';
import { h, link, toast } from './ui.js';
import { boot } from './store.js';
import { mount, mark } from './bandnav.js';

const PAGES = {
  '': () => import('./pages/home.js'), start: () => import('./pages/start.js'), band: () => import('./pages/band.js'), tryout: () => import('./pages/tryout.js'), tune: () => import('./pages/tune.js'), write: () => import('./pages/write.js'),
  parts: () => import('./pages/parts.js'), practise: () => import('./pages/practise.js'), play: () => import('./pages/play.js'), take: () => import('./pages/take.js'), pass: () => import('./pages/pass.js'), part: () => import('./pages/part.js'),
  shelf: () => import('./pages/shelf.js'), show: () => import('./pages/show.js'), concerts: () => import('./pages/concerts.js'), concert: () => import('./pages/concert.js'), roots: () => import('./pages/roots.js'), how: () => import('./pages/how.js'),
};
const main = document.getElementById('main'); mount(document.getElementById('stage'));
document.querySelector('.skip').addEventListener('click', (e) => { e.preventDefault(); main.focus(); });

let leave = null, turn = 0, started = false;
async function show() {
  const [k = '', ...rest] = location.hash.replace(/^#\/?/, '').split('/'), me = ++turn, page = PAGES[k] || PAGES[''];
  leave?.(); leave = null; document.body.classList.remove('big');
  document.body.dataset.page = PAGES[k] ? k || 'home' : 'home'; mark(k);
  try {
    const m = await page(); if (me !== turn) return;
    const root = h('div', { class: 'page' }); main.replaceChildren(root); window.scrollTo(0, 0);
    const bye = await m.default(root, rest); if (me !== turn) { bye?.(); return; } leave = bye;
    const t = root.querySelector('h1'); document.title = (k ? (t?.dataset.title || t?.textContent || '') + ' · ' : '') + 'One Note Each';
    if (started && t && !root.contains(document.activeElement)) { t.tabIndex = -1; t.focus({ preventScroll: true }); } started = true;
  } catch (e) {
    console.error(e); if (me !== turn) return;
    main.replaceChildren(h('div', { class: 'page plain' }, h('h1', {}, 'That did not open'), h('p', { class: 'lede' }, e.message || 'Something went wrong.'), h('p', {}, link('#/', 'Back to the start', 'btn'))));
  }
}
window.addEventListener('hashchange', show);
window.addEventListener('unhandledrejection', (e) => { console.error(e.reason); toast('Something went wrong. Try that again.'); });
// Used by the browser tests to build sample prints with the real arranger.
if (new URLSearchParams(location.search).has('test')) window.__core = async () => ({ ...(await import('./core/tunes.js')), ...(await import('./core/arrange.js')) });
boot().then(show);
