// The wall on a big screen: one print at a time, played as it was played.
import { h, fill, link, button, svg, plural, say } from '../ui.js';
import { all } from '../store.js';
import { poster } from '../core/print.js';
import { timesOf, countOf } from '../core/take.js';
import { playBack } from '../audio.js';
import { figure, hop } from '../figures.js';
export default async function show(root) {
  const takes = (await all('takes').catch(() => [])).sort((a, b) => a.date - b.date); if (!takes.length) { location.hash = '#/shelf'; return; }
  let at = takes.length - 1, back = null, on = false, dead = false, t; const pic = h('div', { class: 'show-pic' }), h1 = h('h1', {}), who = h('div', { class: 'crew' }), say1 = h('p', { class: 'lede' }), go = button('Play them all', () => (on ? halt() : start()), 'btn big');
  function draw() { const x = takes[at], c = countOf(x); fill(pic, h('div', { class: 'sheet pic', style: '--tilt:-.8deg' }, svg(poster(x)))); fill(h1, x.tune.title); fill(who, x.players.map((p) => h('div', {}, svg(figure(p.seat, p.voice)), h('span', {}, p.name)))); fill(say1, x.note || (c.silent ? `${plural(c.sounded, 'note')} sounded and ${c.silent} stayed silent.` : `All ${c.sounded} notes sounded.`)); num.textContent = `${at + 1} of ${takes.length}`; }
  const num = h('span', {}); const halt = () => { on = false; clearTimeout(t); back?.stop(); back = null; go.textContent = 'Play them all'; };
  async function start() { on = true; go.textContent = 'Stop'; at = 0; run(); }
  async function run() { if (dead || !on) return; draw(); say(h1.textContent); const x = takes[at], n = timesOf(x), done = new Set(), b = await playBack(n, x.players, { onPos: (s) => n.forEach((q, i) => { if (s >= q.at && !done.has(i)) { done.add(i); hop(who.children[q.player]?.firstChild); } }), onEnd: () => { t = setTimeout(() => { if (!on) return; at++; if (at >= takes.length) { at = takes.length - 1; halt(); } else run(); }, 1600); } }); if (dead || !on) b.stop(); else back = b; }
  const step = (d) => { halt(); at = (at + d + takes.length) % takes.length; draw(); say(`${h1.textContent}, ${num.textContent}`); }, key = (e) => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); if (e.key === 'Escape') location.hash = '#/shelf'; }; addEventListener('keydown', key);
  root.append(h('div', { class: 'show brick' }, pic, h('div', { class: 'show-side' }, h1, say1, who, h('div', { class: 'acts' }, go, button('Back', () => step(-1), 'btn plain', { 'aria-label': 'Previous print' }), button('Next', () => step(1), 'btn plain', { 'aria-label': 'Next print' }), num), h('div', { class: 'acts' }, document.fullscreenEnabled && button('Fill the screen', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}), 'text'), link('#/shelf', 'Back to the wall'))))); draw();
  return () => { dead = true; halt(); removeEventListener('keydown', key); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
}
