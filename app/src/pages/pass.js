import { h, fill, link, button, svg, plural } from '../ui.js';
import { fromPlain, decode, countOf, eventsOfTake } from '../core/take.js';
import { newPlayer, setRelay, put, newId } from '../store.js';
import { poster } from '../core/print.js';
import { view } from './take.js';
import { figure } from '../figures.js';

export default async function pass(root, [code = '']) {
  const take = fromPlain(await decode(code)), { empty } = countOf(take);
  if (!empty.length) { view(root, take); const s = root.querySelector('.take-side'); s.append(h('div', { class: 'files' }, button('Keep this on my shelf', async () => { take.id = newId(); await put('takes', take); location.hash = '#/take/' + take.id; }, 'btn plain'))); return () => root._stop?.(); }
  const there = take.players.filter((_, k) => !empty.includes(k)).map((p) => p.name); let pick = empty[0];
  const name = h('input', { type: 'text', maxLength: 24, id: 'yourname', autocomplete: 'off', placeholder: take.players[pick].name }), seats = h('div', { class: 'seats' });
  const draw = () => { fill(seats, empty.map((k) => h('button', { type: 'button', 'aria-pressed': String(k === pick), onClick: () => { pick = k; draw(); } }, svg(figure(take.players[k].seat, take.players[k].voice, { mode: k === pick ? 'full' : 'ghost' })), plural(take.assign.filter((p) => p === k).length, 'note')))); };
  const go = () => {
    const events = eventsOfTake(take), players = take.players.map((p, k) => (k === pick ? { ...newPlayer(p.seat), voice: p.voice, name: name.value.trim() || p.name, input: { type: 'key', code: 'Space' } } : { ...p, kind: 'away' }));
    setRelay({ events, assign: take.assign, players, tune: take.tune, bpm: take.bpm, past: take.hits.map((x, i) => (x ? { i, off: x.off } : null)).filter((x) => x && take.assign[x.i] !== pick) }); location.hash = '#/play';
  };
  draw(); root.append(h('div', { class: 'take brick' }, h('div', { class: 'print sheet pic', style: '--tilt:-.7deg' }, svg(poster(take, innerWidth < 1000 ? { width: 1000, height: 1400 } : { width: 1400, height: 1120 }))), h('div', { class: 'take-side' }, h('h1', { 'data-title': take.tune.title }, 'There’s a chair for you.'), h('p', { class: 'lede' }, `${there.join(', ').replace(/, ([^,]*)$/, ' and $1')} already played ${take.tune.title}. The dashed outlines are empty. Sit down and fill some in.`), h('p', {}, h('strong', {}, empty.length > 1 ? 'Pick a chair' : 'Your chair')), seats, h('label', { for: 'yourname', class: 'block' }, h('strong', {}, 'Your name, if you like')), name, h('div', { class: 'acts' }, button('Play my notes', go, 'btn big')), h('p', { class: 'fine' }, 'You’ll play with the space bar or by touching the screen.'), link('#/how', 'What is this?')))); return () => {};
}
