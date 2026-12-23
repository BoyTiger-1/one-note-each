import { h, fill, link, button, range, say, plural, svg, reduced } from '../ui.js';
import { tuneById, eventsOf } from '../core/tunes.js';
import { shareOut } from '../core/arrange.js';
import { SEATS, letter } from '../core/shapes.js';
import { poster } from '../core/print.js';
import { Room } from '../room.js';
import { Frieze } from '../frieze.js';
import { playBack } from '../audio.js';
import { newPlayer, put, newId } from '../store.js';

const ode = tuneById('ode');
const cut = { ...ode, id: 'ode-start', title: 'Ode to Joy', notes: ode.notes.filter((n) => n.t < 32) };

export default function home(root) {
  const players = [0, 1, 2, 3].map((s) => ({ ...newPlayer(s, s ? 'standin' : 'here'), name: s ? `Stand-in ${letter(s)}` : 'You' })), bpm = 112;
  const events = eventsOf(cut, true), r = shareOut(events, [{ gap: 0.9, spread: 0.1 }, { gap: 0.5, spread: 0.05 }, { gap: 0.5, spread: 0.05 }, { gap: 1.9, spread: 0.05 }], { bpm, bar: 4, pickup: 0 });
  const f0 = r.assign[0]; if (f0 > 0) r.assign = r.assign.map((p) => (p === 0 ? f0 : p === f0 ? 0 : p)); // the visitor opens the tune
  const canvas = h('canvas', { class: 'stage', 'aria-hidden': 'true' });
  const h1 = h('h1', {}, 'This tune is missing you.'), sub = h('p', { class: 'lede' }), acts = h('div', { class: 'acts' });
  const hero = h('section', { class: 'hero' }, h('div', { class: 'top' }, h1, h('div', { class: 'side' }, sub, acts)), h('div', { class: 'stage-box' }, canvas));
  let room, back, last = null, shown = false;
  const view = () => ({ noteH: innerWidth < 700 ? 72 : Math.min(140, innerHeight * 0.135), nowAt: innerWidth < 700 ? 0.12 : 0.2, still: false, pad: 16 });
  const begin = h('button', { type: 'button', class: 'btn big' }, 'Play the first note');
  const lines = { idle: ['The red outlines are yours. The band plays up to each one, then stops and waits for you. Press ', h('b', {}, 'space'), ', click or tap.'], play: ['Now you’re in. Press at every red outline. There’s no hurry, they’ll wait.'] };
  function reset() { back?.stop(); room?.stop(); room = new Room(canvas, { events, assign: r.assign, players, tune: cut, bpm, waits: true, countIn: false, view: { ...view(), mode: 'move' }, onEnd: finish, onPress: (k, hit) => { if (hit && !shown) { shown = true; fill(sub, ...lines.play); begin.textContent = 'Play your note'; } } }); shown = false; begin.textContent = 'Play the first note'; fill(h1, 'This tune is missing you.'); fill(sub, ...lines.idle); fill(acts, begin, link('#/band', 'Make your own band', 'btn plain')); }
  function hit() { if (room.running) room.press(0, performance.now() / 1000); else if (!room.starting && !last) room.start({ firstPress: 0 }); }
  async function finish(f) {
    last = { v: 1, id: newId(), tune: { ...cut, builtin: false, src: undefined }, bpm, low: true, players: players.map(({ name, seat, voice }) => ({ name, seat, voice })), assign: r.assign, hits: room.hits(), date: Date.now(), waits: true };
    room.frieze.set({ mode: 'rows', perRow: innerWidth < 700 ? 2 : 4, fat: 0.36, top: 24, pos: -1, look: (i) => ({ ink: 1, off: (last?.hits[i]?.off || 0) * bpm / 60, line: last?.hits[i]?.auto ? 0 : 1.5 }) });
    const n = f.tally().n[0].played; fill(h1, `You put in ${plural(n, 'note')}.`); fill(sub, 'Now hear the same tune if you hadn’t come.');
    const holes = button('Hear it without you', async () => { back?.stop(); room.frieze.look = (i, p) => (p === 0 ? { line: 3, own: true, dash: true } : { ink: 1, up: room.frieze.pos >= events[i].t && room.frieze.pos < events[i].t + events[i].d }); back = await playBack(events.map((e, i) => ({ at: (e.t * 60) / bpm, d: (e.d * 60) / bpm, p: e.p, player: r.assign[i] })).filter((x) => x.player > 0), players, { onPos: (t) => { room.frieze.pos = Math.max(0, (t * bpm) / 60); room.frieze.draw(); }, onEnd: () => { room.frieze.pos = -1; room.frieze.draw(); fill(sub, 'Those gaps were yours. Nothing covers for you, because you were needed.'); say('Those gaps were yours.'); } }); }, 'btn');
    fill(acts, holes, button('Keep the print', async () => { await put('takes', last); location.hash = '#/take/' + last.id; }, 'btn plain'), button('Again', () => { last = null; reset(); begin.focus(); }, 'btn plain'));
    if (document.activeElement === document.body || document.activeElement === begin || !document.activeElement?.isConnected) holes.focus(); say(`You put in ${plural(n, 'note')}. Now hear the same tune if you hadn’t come.`);
  }
  begin.addEventListener('click', hit); canvas.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); hit(); });
  const key = (e) => { if (e.code !== 'Space' || e.repeat || e.metaKey || e.ctrlKey || last) return; if (e.target.closest?.('a,input') || (e.target.closest?.('button') && e.target !== begin)) return; if (scrollY > innerHeight * 0.6) return; e.preventDefault(); hit(); };
  addEventListener('keydown', key); reset();

  // Scene two: the same tune, any number of people, any pace.
  const st = { n: 4, gap: 3 }, c2 = h('canvas', { class: 'share-canvas', role: 'img' }), big = h('h2', {}), more = h('p', { class: 'lede' }), fr = new Frieze(c2); let b2;
  const all = eventsOf(ode, true); let cur;
  function solve() {
    const gaps = Array.from({ length: st.n }, (_, i) => (i === st.n - 1 ? st.gap : 0.45)); const pl = gaps.map((g, i) => ({ seat: i, voice: newPlayer(i).voice, gap: g, spread: 0.08 }));
    const o = shareOut(all, pl, { bpm: 104, bar: 4, pickup: 0 }); cur = { o, pl }; const k = st.n - 1, m = o.assign.filter((p) => p === k).length, L = letter(k), miss = all.length - o.covered;
    fr.set({ mode: 'rows', perRow: innerWidth < 700 ? 4 : 8, tune: ode, events: all, assign: o.assign, players: pl, fat: 0.3, top: 36, look: (i, p) => (p < 0 ? { line: 1.5, dash: true } : { ink: 1, tag: true }) });
    fill(big, miss ? `${plural(miss, 'note')} ${miss === 1 ? 'has' : 'have'} nobody.` : 'Every note has somebody.');
    fill(more, `${SEATS[k].shape} ${L} leaves at least ${st.gap.toFixed(1)} seconds between presses and gets ${plural(m, 'note')} that ${m === 1 ? 'fits' : 'fit'}. The rest go to everyone else.`);
    c2.setAttribute('aria-label', `Ode to Joy shared between ${st.n} people. ${big.textContent} ${more.textContent}`);
  }
  const hear = button('Hear it', async () => { if (b2) { b2.stop(); b2 = null; fr.pos = -1; fr.draw(); hear.textContent = 'Hear it'; return; } hear.textContent = 'Stop'; const { o, pl } = cur; b2 = await playBack(all.map((e, i) => ({ at: (e.t * 60) / 104, d: (e.d * 60) / 104, p: e.p, player: o.assign[i] })).filter((x) => x.player >= 0), pl, { onPos: (t) => { fr.pos = Math.max(0, (t * 104) / 60); fr.draw(); }, onEnd: () => { b2 = null; fr.pos = -1; fr.draw(); hear.textContent = 'Hear it'; } }); }, 'btn');
  const share = h('section', { class: 'share' }, h('div', { class: 'share-text' }, big, more, range('People', { min: 2, max: 8, value: st.n, onInput: (v) => { st.n = v; solve(); } }), range('Seconds one of them needs between presses', { min: 0.4, max: 8, step: 0.2, value: st.gap, format: (v) => v.toFixed(1), onInput: (v) => { st.gap = v; solve(); } }), hear), c2);

  // Scene three: lateness is kept.
  const demo = (late) => { const o = shareOut(events, [0.5, 0.5, 0.9, 1.9].map((gap) => ({ gap, spread: 0.08 })), { bpm, bar: 4, pickup: 0 }); let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 + (s = (s * 16807) % 2147483647) / 2147483647 - 1); return { tune: cut, bpm, low: true, players: [0, 1, 2, 3].map((i) => ({ name: `Player ${letter(i)}`, seat: i, voice: 'horn' })), assign: o.assign, hits: o.assign.map((p, i) => (i === 21 ? null : { off: (p === 2 ? late : 0) + rnd() * 0.05 })), date: Date.now() }; };
  const sheet = h('div', { class: 'sheet' }), draw3 = (v) => sheet.replaceChildren(svg(poster(demo(v), { width: 1200, height: 900 }))); draw3(0.22);
  const late = h('section', { class: 'late' }, sheet, h('div', {}, h('h2', {}, 'Late is not wrong.'), h('p', { class: 'lede' }, 'Every performance becomes a print. The outline is where a note was written. The ink is where somebody played it. Nothing is corrected and nobody gets a score.'), range('Make Wedge C late', { min: 0, max: 0.6, step: 0.02, value: 0.22, format: (v) => `${v.toFixed(2)} s`, onInput: draw3 }), h('p', { class: 'fine' }, 'The timings here are made up to show the idea.')));
  const end = h('section', { class: 'end' }, h('h2', {}, 'Who’s in your band?'), h('div', { class: 'ways' },
    h('a', { href: '#/band' }, h('strong', {}, 'In the same room'), h('span', {}, 'One computer, up to eight people. Any key, switch, controller button, sound or movement will do.')),
    h('a', { href: '#/play' }, h('strong', {}, 'On your own'), h('span', {}, 'Stand-ins play the other parts and wait for yours.')),
    h('a', { href: '#/band/far' }, h('strong', {}, 'Far apart'), h('span', {}, 'Record your notes, send a link, and the next person fills theirs.'))));
  root.append(hero, share, late, end); solve(); const rs = () => { fr.perRow = innerWidth < 700 ? 4 : 8; fr.draw(); }; addEventListener('resize', rs);
  const vis = () => { if (document.hidden && room.running) room.pause(); else if (!document.hidden && room.running) room.resume(); }; document.addEventListener('visibilitychange', vis);
  return () => { removeEventListener('keydown', key); removeEventListener('resize', rs); document.removeEventListener('visibilitychange', vis); room.stop(); back?.stop(); b2?.stop(); fr.destroy(); };
}
