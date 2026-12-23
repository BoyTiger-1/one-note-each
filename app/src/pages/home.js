import { h, fill, link, button, range, say, plural, svg } from '../ui.js';
import { TUNES, tuneById, eventsOf } from '../core/tunes.js';
import { shareOut } from '../core/arrange.js';
import { SEATS, letter } from '../core/shapes.js';
import { poster } from '../core/print.js';
import { nextUp, dayWords, longDate, clock } from '../core/concert.js';
import { Room } from '../room.js';
import { Frieze } from '../frieze.js';
import { playBack } from '../audio.js';
import { figure, hop } from '../figures.js';
import { newPlayer, put, all, newId, session as S, bandTitle } from '../store.js';
import { lendYou, youWait, figOf, gaze, gazeAtYou } from '../bandnav.js';
import { tuneSheet, sheet, woodType, footer, lean } from '../scraps.js';
import { gather, billOf } from '../planner.js';

const ode = tuneById('ode');
const cut = { ...ode, id: 'ode-start', title: 'Ode to Joy', notes: ode.notes.filter((n) => n.t < 32) };

/** The stage is tall at the top of the home page and becomes the menu strip as you scroll. */
function bigStage() { const f = () => document.body.classList.toggle('big', scrollY < 60); f(); addEventListener('scroll', f, { passive: true }); return () => { removeEventListener('scroll', f); document.body.classList.remove('big'); }; }

export default async function home(root, rest) {
  const [takes, concerts] = await Promise.all([all('takes').catch(() => []), all('concerts').catch(() => [])]);
  const un = bigStage(), bye = (takes.length || concerts.length) && rest[0] !== 'demo' ? await desk(root, takes, concerts) : first(root); return () => { un(); bye?.(); };
}

/* Somebody coming back: what is next, and the wall so far. */
async function desk(root, takes, concerts) {
  const next = nextUp({ concerts, takes }), c = next.concert, info = c && (await gather(c)), left = info ? info.todo.filter((x) => !x.ok) : [];
  takes.sort((a, b) => b.date - a.date);
  const head = { today: () => `${c.name} is today.`, after: () => `How did ${c.name} go?`, ahead: () => `${c.name} is ${dayWords(c.date)}.`, plan: () => 'When do you play next?' }[next.kind]();
  const lede = { today: () => `${clock(c.date)}${c.place ? `, ${c.place}` : ''}.`, after: () => 'Write down one thing to remember, and set up the next one while it’s fresh.', ahead: () => `${longDate(c.date)}, ${clock(c.date)}. ${left.length ? `${plural(left.length, 'thing')} left to do.` : 'You’re ready.'}`, plan: () => 'Give the band a day and a few tunes. We’ll make the bill and keep the list of what’s left to do.' }[next.kind]();
  const acts = { today: [link(`#/concert/${c?.id}`, 'Open the concert', 'btn big')], after: [link(`#/concert/${c?.id}/after`, 'Finish it off', 'btn big')], ahead: [link(`#/concert/${c?.id}`, left.length ? 'Get ready' : 'Open the concert', 'btn big'), link('#/practise', 'Practise', 'btn plain')], plan: [link('#/concerts/new', 'Plan a concert', 'btn big'), link('#/play', 'Just play', 'btn plain')] }[next.kind];
  const main = sheet([h('h1', {}, head), h('p', { class: 'lede' }, lede), left.length > 0 && next.kind !== 'after' && h('ul', { class: 'todo' }, left.slice(0, 3).map((x) => h('li', {}, link(x.href === '#tunes' ? `#/concert/${c.id}` : x.href, x.text)))), h('div', { class: 'acts' }, acts)], { cls: 'note taped', tilt: -0.6 });
  const pics = c ? [sheet(svg(billOf(info)), { cls: 'pic', tilt: 1.4, href: `#/concert/${c.id}`, 'aria-label': `${c.name}, the bill` }, 'a')] : [];
  const prints = takes.slice(0, c ? 2 : 3).map((t) => sheet(svg(poster(t)), { cls: 'pic', tilt: lean(t.id, 2), href: '#/take/' + t.id, 'aria-label': `Print of ${t.tune.title}` }, 'a'));
  while (prints.length < (c ? 2 : 3)) { const t = TUNES.filter((x) => x.id !== S.tuneId)[prints.length * 2]; prints.push(tuneSheet(t, { href: '#/tune/' + t.id, 'aria-label': `Poster for ${t.title}` }, 'a')); if (prints.length > 8) break; }
  root.append(h('div', { class: 'desk brick' }, main, h('div', { class: 'desk-pics' }, pics, prints)), h('div', { class: 'desk-more' }, h('p', {}, h('strong', {}, bandTitle()), ' is on stage. ', link('#/band', 'Change the band')), h('p', {}, plural(takes.length, 'print'), ' on the wall. ', link('#/shelf', 'See them all')), h('p', {}, link('#/home/demo', 'Play the opening tune again'))), footer());
  const m = (e) => gaze(e.clientX, e.clientY); addEventListener('pointermove', m); return () => removeEventListener('pointermove', m);
}

/* Somebody new: a tune with a hole in it. */
function first(root) {
  // Six players: the visitor, and the house band standing on the stage below.
  const seats = [0, 1, 2, 3, 4, 5], voices = ['horn', 'bell', 'string', 'voice', 'reed', 'wood'], bpm = 112;
  const players = seats.map((s) => ({ ...newPlayer(s, s ? 'standin' : 'here'), voice: voices[s], name: s ? `Stand-in ${letter(s)}` : 'You' }));
  const events = eventsOf(cut, true), r = shareOut(events, [0.95, 0.6, 0.6, 1.9, 0.6, 0.6].map((gap) => ({ gap, spread: 0.06 })), { bpm, bar: 4, pickup: 0 });
  const f0 = r.assign[0]; if (f0 > 0) r.assign = r.assign.map((p) => (p === 0 ? f0 : p === f0 ? 0 : p)); // the visitor opens the tune
  const canvas = h('canvas', { class: 'demo-print', 'aria-hidden': 'true' }), h1 = h('h1', {}), sub = h('p', { class: 'lede' }), acts = h('div', { class: 'acts' });
  const demo = sheet([woodType(['One Note Each'], { width: 900, fill: '#c3122f' }), h1, canvas, h('div', { class: 'demo-foot' }, sub, acts)], { cls: 'demo', tilt: 0 });
  const side = (ids) => ids.map((id) => { const t = tuneById(id); return tuneSheet(t, { href: '#/tune/' + id, 'aria-label': `Poster for ${t.title}`, tabindex: -1 }, 'a'); });
  const hero = h('section', { class: 'hero brick' }, h('div', { class: 'side l', 'aria-hidden': 'true' }, side(['molihua', 'twinkle', 'jacques', 'arirang'])), demo, h('div', { class: 'side r', 'aria-hidden': 'true' }, side(['cucaracha', 'grace', 'scarborough', 'korobeiniki'])));
  let room, back, last = null, shown = false; const at = new Map(), sung = new Set();
  const begin = h('button', { type: 'button', class: 'btn big' }, 'Play the first note');
  const look = (i, p) => { const f = room.perf, hit = f.hits[i], age = at.has(i) ? (performance.now() - at.get(i)) / 220 : 9; if (hit) return { ink: 1, off: hit.off / room.spb, line: hit.auto ? 0 : 1.5, pop: age < 1 ? (1 - age) ** 2 : 0 }; return p === 0 ? { line: f.holding === i ? 5 : 3, ink: f.holding === i ? 0.2 : 0, own: true, tag: true } : { line: 1, own: true }; };
  const frame = (f) => { f.hits.forEach((x, i) => { if (x && !at.has(i)) { at.set(i, performance.now()); if (r.assign[i] > 0) hop(figOf(r.assign[i])); } }); const hold = f.holding !== null; youWait(hold); if (hold && !sung.has(f.holding)) { sung.add(f.holding); gazeAtYou(); } };
  function reset() {
    back?.stop(); room?.stop(); at.clear(); sung.clear(); shown = false; last = null;
    room = new Room(canvas, { events, assign: r.assign, players, tune: cut, bpm, waits: true, countIn: false, view: { mode: 'rows', perRow: innerWidth < 700 ? 2 : 4, fat: 0.42, top: 6 }, onFrame: frame, onEnd: finish, onPress: (k, hit) => { hop(figOf(0)); if (hit && !shown) { shown = true; fill(sub, 'You’re in. They’ll wait at every red outline.'); begin.textContent = 'Play your note'; } } });
    room.frieze.set({ look }); lendYou(hit); youWait(true); gazeAtYou(); begin.textContent = 'Play the first note'; fill(h1, 'This tune is missing you.'); fill(sub, 'The red outlines are your notes. ', matchMedia('(hover:none)').matches ? 'Tap anywhere.' : ['Press ', h('b', {}, 'space'), ' or click anywhere.'], ' The band will wait.'); fill(acts, begin);
  }
  function hit() { if (room.running) room.press(0, performance.now() / 1000); else if (!room.starting && !last) room.start({ firstPress: 0 }); }
  function finish(f) {
    last = { v: 1, id: newId(), tune: { ...cut, builtin: false, src: undefined }, bpm, low: true, players: players.map(({ name, seat, voice }) => ({ name, seat, voice, ...(seat ? { standin: true } : {}) })), assign: r.assign, hits: room.hits(), date: Date.now(), waits: true };
    lendYou(null); const n = f.tally().n[0].played; fill(h1, `You put in ${plural(n, 'note')}.`); fill(sub, 'Now hear the same tune if you hadn’t come.'); room.frieze.draw();
    const holes = button('Hear it without you', async () => { back?.stop(); const b = room.frieze; const played = new Set(); b.look = (i, p) => (p === 0 ? { line: 3, own: true, dash: true } : { ink: 1, up: b.pos >= events[i].t && b.pos < events[i].t + events[i].d }); back = await playBack(events.map((e, i) => ({ at: (e.t * 60) / bpm, d: (e.d * 60) / bpm, p: e.p, player: r.assign[i] })).filter((x) => x.player > 0), players, { onPos: (t) => { b.pos = Math.max(0, (t * bpm) / 60); events.forEach((e, i) => { if (b.pos >= e.t && !played.has(i)) { played.add(i); if (r.assign[i]) hop(figOf(r.assign[i])); } }); b.draw(); }, onEnd: () => { b.pos = -1; b.draw(); fill(sub, 'Those gaps were yours. Nothing covers for you, because you were needed.'); say('Those gaps were yours.'); } }); }, 'btn');
    fill(acts, holes, link('#/start', 'Make your own band', 'btn big'), button('Keep the print', async () => { await put('takes', last); location.hash = '#/take/' + last.id; }, 'btn plain'), button('Again', () => { reset(); begin.focus(); }, 'btn plain'));
    if (document.activeElement === document.body || document.activeElement === begin || !document.activeElement?.isConnected) holes.focus(); say(`You put in ${plural(n, 'note')}. Now hear the same tune if you hadn’t come.`);
  }
  begin.addEventListener('click', hit); demo.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('button,a') || last) return; hit(); });
  const key = (e) => { if (e.code !== 'Space' || e.repeat || e.metaKey || e.ctrlKey || last) return; if (e.target.closest?.('a,input') || (e.target.closest?.('button') && e.target !== begin)) return; if (scrollY > innerHeight * 0.6) return; e.preventDefault(); hit(); };
  const move = (e) => { if (!room?.running) gaze(e.clientX, e.clientY); }; addEventListener('keydown', key); addEventListener('pointermove', move);

  // The same tune, any number of people, any pace.
  const st = { n: 4, gap: 3 }, c2 = h('canvas', { class: 'share-canvas', role: 'img' }), big = h('h2', {}), more = h('p', { class: 'lede' }), crew = h('div', { class: 'crew', 'aria-hidden': 'true' }), fr = new Frieze(c2); let b2;
  const whole = eventsOf(ode, true); let cur;
  function solve() {
    const gaps = Array.from({ length: st.n }, (_, i) => (i === st.n - 1 ? st.gap : 0.45)), pl = gaps.map((g, i) => ({ seat: i, voice: newPlayer(i).voice, gap: g, spread: 0.08 }));
    const o = shareOut(whole, pl, { bpm: 104, bar: 4, pickup: 0 }); cur = { o, pl }; const k = st.n - 1, m = o.assign.filter((p) => p === k).length, L = letter(k), miss = whole.length - o.covered;
    fr.set({ mode: 'rows', perRow: innerWidth < 700 ? 4 : 8, tune: ode, events: whole, assign: o.assign, players: pl, fat: 0.34, top: 10, look: (i, p) => (p < 0 ? { line: 1.5, dash: true } : { ink: 1, tag: true }) });
    if (crew.children.length !== st.n) fill(crew, pl.map((p, i) => h('div', { class: i === k ? 'slow' : '' }, svg(figure(p.seat, p.voice)))));
    fill(big, miss ? `${plural(miss, 'note')} ${miss === 1 ? 'has' : 'have'} nobody.` : 'Every note has somebody.');
    fill(more, `${SEATS[k].shape} ${L} leaves at least ${st.gap.toFixed(1)} seconds between presses and gets ${plural(m, 'note')} that ${m === 1 ? 'fits' : 'fit'}. The rest go to everyone else.`);
    c2.setAttribute('aria-label', `Ode to Joy shared between ${st.n} people. ${big.textContent} ${more.textContent}`);
  }
  const hear = button('Hear it', async () => { if (b2) { b2.stop(); b2 = null; fr.pos = -1; fr.draw(); hear.textContent = 'Hear it'; return; } hear.textContent = 'Stop'; const { o, pl } = cur, done = new Set(); b2 = await playBack(whole.map((e, i) => ({ at: (e.t * 60) / 104, d: (e.d * 60) / 104, p: e.p, player: o.assign[i] })).filter((x) => x.player >= 0), pl, { onPos: (t) => { fr.pos = Math.max(0, (t * 104) / 60); whole.forEach((e, i) => { if (fr.pos >= e.t && !done.has(i)) { done.add(i); hop(crew.children[o.assign[i]]?.firstChild); } }); fr.draw(); }, onEnd: () => { b2 = null; fr.pos = -1; fr.draw(); hear.textContent = 'Hear it'; } }); }, 'btn');
  const share = h('section', { class: 'share' }, h('div', { class: 'share-text' }, big, more, range('People', { min: 2, max: 8, value: st.n, onInput: (v) => { st.n = v; solve(); } }), range('Seconds one of them needs between presses', { min: 0.4, max: 8, step: 0.2, value: st.gap, format: (v) => v.toFixed(1), onInput: (v) => { st.gap = v; solve(); } }), hear), h('div', { class: 'share-pic' }, crew, c2));

  // Lateness is kept.
  const demoTake = (late) => { const o = shareOut(events, [0.5, 0.5, 0.9, 1.9].map((gap) => ({ gap, spread: 0.08 })), { bpm, bar: 4, pickup: 0 }); let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 + (s = (s * 16807) % 2147483647) / 2147483647 - 1); return { tune: cut, bpm, low: true, players: [0, 1, 2, 3].map((i) => ({ name: `Player ${letter(i)}`, seat: i, voice: 'horn' })), assign: o.assign, hits: o.assign.map((p, i) => (i === 21 ? null : { off: (p === 2 ? late : 0) + rnd() * 0.05 })), date: Date.now() }; };
  const pic = sheet([], { cls: 'pic', tilt: -1.2 }), draw3 = (v) => pic.replaceChildren(svg(poster(demoTake(v), { width: 1200, height: 900 }))); draw3(0.22);
  const late = h('section', { class: 'late brick' }, pic, h('div', { class: 'sheet note', style: '--tilt:.8deg' }, h('h2', {}, 'Late is not wrong.'), h('p', { class: 'lede' }, 'Every performance becomes a print. The outline is where a note was written. The ink is where somebody played it. Nothing is corrected and nobody gets a score.'), range('Make Wedge C late', { min: 0, max: 0.6, step: 0.02, value: 0.22, format: (v) => `${v.toFixed(2)} s`, onInput: draw3 }), h('p', { class: 'fine' }, 'The timings here are made up to show the idea.')));
  const job = [[1, 'bell', 'Fill the chairs', 'Everyone picks one thing they can do: a key, a switch, a tap, a sound, a movement. Half a minute finds a comfortable pace.', 'band', 'Band'], [2, 'string', 'Choose the tunes', 'Twelve old tunes, or write your own. Each one says how well it suits your band.', 'tune', 'Tunes'], [3, 'voice', 'Share out the notes', 'Hand notes round, print large parts, or send them to phones.', 'parts', 'Parts'], [0, 'horn', 'Practise, then play', 'Start slowly on one line. Then take the stage. The tune can wait for people.', 'practise', 'Practise'], [4, 'reed', 'Put it on the wall', 'Every tune you finish becomes a print, with its sound. Send one home as a link.', 'shelf', 'Wall'], [5, 'wood', 'Set the next date', 'A bill for the door, a running order, a calendar reminder, and what to change next time.', 'concerts', 'Concerts']];
  const week = h('section', { class: 'week' }, h('h2', {}, 'From an empty room to a concert'), h('ol', {}, job.map(([s, v, t, d, to, name]) => h('li', { style: `--ink:${SEATS[s].ink}` }, h('div', { class: 'week-fig', 'aria-hidden': 'true' }, svg(figure(s, v))), h('h3', {}, t), h('p', {}, d), link('#/' + to, `Go to ${name}`)))));
  const end = h('section', { class: 'end' }, h('h2', {}, 'Who’s in your band?'), h('div', { class: 'ways' },
    h('a', { href: '#/start' }, h('strong', {}, 'In the same room'), h('span', {}, 'One computer, up to eight people. Any key, switch, controller button, sound or movement will do.')),
    h('a', { href: '#/play' }, h('strong', {}, 'On your own'), h('span', {}, 'Stand-ins play the other parts and wait for yours.')),
    h('a', { href: '#/band/far' }, h('strong', {}, 'Far apart'), h('span', {}, 'Record your notes, send a link, and the next person fills theirs.'))));
  root.append(hero, share, late, week, end, footer()); reset(); solve(); const rs = () => { fr.perRow = innerWidth < 700 ? 4 : 8; fr.draw(); room.frieze.perRow = innerWidth < 700 ? 2 : 4; room.frieze.draw(); if (!room.running && !last) gazeAtYou(); }; addEventListener('resize', rs);
  const vis = () => { if (document.hidden && room.running) room.pause(); else if (!document.hidden && room.running) room.resume(); }; document.addEventListener('visibilitychange', vis);
  return () => { lendYou(null); removeEventListener('keydown', key); removeEventListener('pointermove', move); removeEventListener('resize', rs); document.removeEventListener('visibilitychange', vis); room.stop(); back?.stop(); b2?.stop(); fr.destroy(); };
}
