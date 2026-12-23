import { h, fill, link, button, svg, save, slug, say, toast, plural } from '../ui.js';
import { all, get, put, del, session as S, keep, bandTitle, nameOf, callUp, useBand, newId } from '../store.js';
import { TUNES } from '../core/tunes.js';
import { gather, billOf, saveConcert, cue } from '../planner.js';
import { readStamp, calendar, weekLater, dayWords, daysTo } from '../core/concert.js';
import { advice } from '../core/learn.js';
import { figure } from '../figures.js';
import { sheet, footer, mute } from '../scraps.js';
import { poster } from '../core/print.js';

export default async function concert(root, [id, part]) {
  const c = await get('concerts', id).catch(() => null); if (!c) throw new Error('This concert isn’t on this device. It may have been deleted, or planned in another browser.');
  const own = await all('tunes').catch(() => []), bands = await all('bands').catch(() => []), takesAll = await all('takes').catch(() => []);
  let g = await gather(c); const pic = h('div', { class: 'c-bill' }), order = h('ol', { class: 'order' }), todo = h('ul', { class: 'todo' }), roll = h('div', { class: 'roll' }), len = h('p', {}), h1 = h('h1', { 'data-title': c.name }), after = h('section', { class: 'after', id: 'after' }), add = h('div', { class: 'add' }), startAt = h('div', { class: 'acts' });
  let t; const save1 = () => { clearTimeout(t); t = setTimeout(() => saveConcert(c), 200); };
  const again = async () => { save1(); g = await gather(c); draw(); };
  const field = (label, el) => h('label', { class: 'field' }, h('span', {}, label), el);
  function draw() {
    fill(pic, sheet(svg(billOf(g)), { cls: 'pic', tilt: -1.2 })); const over = daysTo(c.date) < 0 || c.done; fill(h1, over ? `${c.name}, ${dayWords(c.date)}` : `${c.name} is ${dayWords(c.date)}`);
    fill(order, g.items.map((x, i) => h('li', {}, h('div', { class: 'o-name' }, h('strong', {}, x.tune.title), h('span', {}, x.missing ? `${plural(x.missing, 'note')} nobody can reach at this speed` : x.played ? 'played through before' : 'not played through yet')),
      h('label', { class: 'o-bpm' }, h('input', { type: 'number', min: 30, max: 180, value: x.bpm, 'aria-label': `Beats a minute for ${x.tune.title}`, onChange: (e) => { c.items[i].bpm = Math.max(30, Math.min(180, Math.round(+e.target.value) || x.tune.bpm)); again(); } }), 'a minute'),
      h('div', { class: 'o-acts' }, i > 0 && button('↑', () => { c.items.splice(i - 1, 0, ...c.items.splice(i, 1)); again().then(() => say(`${x.tune.title} is now number ${i}`)); }, 'round small', { 'aria-label': `Move ${x.tune.title} earlier` }), button('✕', () => { const was = c.items.splice(i, 1)[0]; again(); toast(`${x.tune.title} is out.`, () => { c.items.splice(i, 0, was); again(); }); }, 'round small', { 'aria-label': `Take ${x.tune.title} out` })))));
    const free = [...own, ...TUNES].filter((x) => !c.items.some((y) => y.tuneId === x.id));
    fill(add, free.length > 0 && h('select', { id: 'tunes', 'aria-label': 'Add a tune', onChange: (e) => { if (!e.target.value) return; c.items.push({ tuneId: e.target.value, bpm: null }); again().then(() => add.querySelector('select')?.focus()); } }, h('option', { value: '' }, c.items.length ? 'Add another tune' : 'Choose the first tune'), free.map((x) => h('option', { value: x.id }, x.title))), link('#/tune', 'Hear them first'));
    fill(len, g.items.length ? `About ${plural(g.minutes, 'minute')}, with a minute and a half between tunes.` : '');
    fill(todo, g.todo.map((x) => h('li', { class: x.ok ? 'ok' : '' }, h('span', {}, x.text), !x.ok && (x.href === '#tunes' ? button(x.act, () => { const e = root.querySelector('#tunes'); e?.focus(); e?.scrollIntoView({ block: 'center' }); }, 'text') : link(x.href, x.act)))));
    fill(startAt, button(g.takes.length && !c.done ? 'Play it again from the top' : 'Start the concert', begin, 'btn big', { disabled: !c.items.length }), !c.items.length && h('span', {}, 'Choose a tune first.'));
    const people = [...S.band.map((p) => [p, true]), ...S.bench.map((p) => [p, false])].sort((a, b) => a[0].seat - b[0].seat);
    fill(roll, g.onStage ? [h('p', {}, 'Tap anyone who can’t come. Their notes go to the others.'), h('div', { class: 'faces' }, people.map(([p, here]) => h('button', { type: 'button', class: here ? 'here' : 'gone', 'aria-pressed': String(here), 'aria-label': `${nameOf(p)}, ${here ? 'here' : 'not here'}`, onClick: () => { if (!callUp(p.pid, !here)) return toast('Somebody has to stay on stage.'); say(`${nameOf(p)} ${here ? 'is not here today' : 'is back'}`); const n = people.findIndex((x) => x[0] === p); again().then(() => roll.querySelectorAll('.faces button')[n]?.focus()); } }, svg(figure(p.seat, p.voice, { mode: here ? 'full' : 'ghost' })), h('span', {}, nameOf(p)))))] : [h('p', {}, `${bandTitle(g.band)} isn’t on stage at the moment.`), button(`Bring on ${bandTitle(g.band)}`, async () => { await useBand(g.band); again(); }, 'btn plain')]);
    drawAfter();
  }
  async function begin() { if (!g.onStage) await useBand(g.band); await saveConcert(c); await cue(c, 0); location.hash = '#/play/1'; }
  function drawAfter() {
    const over = daysTo(c.date) < 0 || c.done || g.takes.length > 0 || part === 'after'; after.hidden = !over; if (!over) return;
    const steady = takesAll.filter((x) => x.players.some((p) => p.pid)), tips = g.band.players.filter((p) => p.kind === 'here').flatMap((p) => advice(p, steady).map((x) => [p, x])).slice(0, 4);
    fill(after, h('h2', {}, 'Afterwards'), g.takes.length > 0 && h('div', { class: 'strip' }, g.takes.map((x) => h('a', { href: '#/take/' + x.id }, mute(svg(poster(x))), h('span', { class: 'sr' }, `${x.tune.title}, print`)))),
      h('div', { class: 'after-in' }, h('label', { class: 'field' }, h('span', {}, 'One thing to remember for next time'), h('textarea', { rows: 3, maxLength: 600, value: c.note, onInput: (e) => { c.note = e.target.value; save1(); } })),
        h('div', {}, tips.length ? [h('p', {}, h('strong', {}, 'From the prints so far')), tips.map(([p, x]) => h('p', {}, x.kind === 'lead' ? `${nameOf(p)} presses ${x.by.toFixed(2)} s ${x.sooner ? 'after' : 'before'} the cue. ` : x.kind === 'room' ? `${nameOf(p)} played ${x.played} of ${x.given}. More time may help. ` : `${nameOf(p)} played everything. Could take a few more. `, link('#/band/' + p.pid, 'Change it')))] : h('p', {}, 'Nobody’s settings need changing yet. When a tune keeps going, we look at where each person’s notes land and suggest changes here.'),
          h('div', { class: 'acts' }, button('Set up the next one', async () => { c.done = true; await saveConcert(c); const n = { ...structuredClone(c), id: newId(), date: weekLater(c.date, Math.max(1, Math.ceil((1 - daysTo(c.date)) / 7))), note: '', from: c.note, done: false, made: Date.now() }; await saveConcert(n); location.hash = '#/concert/' + n.id; }, 'btn'), !c.done && button('Call it finished', () => { c.done = true; again(); }, 'btn plain')))));
  }
  const date = h('input', { type: 'date', value: c.date.slice(0, 10), required: true }), time = h('input', { type: 'time', value: c.date.slice(11), required: true }), when = () => { const d = `${date.value}T${time.value}`; if (readStamp(d)) { c.date = d; again(); } }; date.addEventListener('change', when); time.addEventListener('change', when);
  const kin = [{ id: S.bandId, name: S.bandName }, ...bands.filter((b) => b.id !== S.bandId)];
  root.append(h('div', { class: 'concert' }, pic, h('div', { class: 'c-main' }, h('header', {}, h1, c.from && h('p', { class: 'from' }, h('strong', {}, 'Last time you wrote: '), c.from), startAt),
    h('section', {}, h('h2', {}, 'Still to do'), todo),
    h('section', { class: 'fields' }, field('Name on the bill', h('input', { type: 'text', value: c.name, maxLength: 48, onInput: (e) => { c.name = e.target.value || 'Our concert'; clearTimeout(c0); c0 = setTimeout(again, 250); } })), field('Day', date), field('Time', time), field('Where', h('input', { type: 'text', value: c.place, maxLength: 60, placeholder: 'The big room', onInput: (e) => { c.place = e.target.value; clearTimeout(c0); c0 = setTimeout(again, 250); } })), kin.length > 1 && field('Band', h('select', { onChange: (e) => { c.bandId = e.target.value; again(); } }, kin.map((b) => h('option', { value: b.id, selected: b.id === c.bandId }, bandTitle(b)))))),
    h('section', {}, h('h2', {}, 'Running order'), order, add, len),
    h('section', {}, h('h2', {}, 'Who’s here?'), roll),
    h('section', {}, h('h2', {}, 'Tell people'), h('p', {}, 'Print the bill for the door. The calendar file reminds you an hour before.'), h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: c.weekly, onChange: (e) => { c.weekly = e.target.checked; save1(); } }), 'Every week at this time'), h('div', { class: 'acts' }, button('Print the bill', () => print(), 'btn plain'), button('Add to a calendar', () => save(slug(c.name) + '.ics', calendar(c, { titles: g.items.map((x) => x.tune.title), minutes: Math.max(30, g.minutes) }), 'text/calendar'), 'btn plain'), button('Delete this concert', async () => { clearTimeout(t); clearTimeout(c0); await del('concerts', c.id); if (S.concert?.id === c.id) { S.concert = null; keep(); } location.hash = '#/concerts'; toast(`${c.name} is off.`, async () => { await put('concerts', c); location.hash = '#/concert/' + c.id; }); }, 'text'))),
    after)), footer());
  let c0; draw(); if (part === 'after') after.scrollIntoView({ block: 'start' });
  return () => { if (t) { clearTimeout(t); get('concerts', c.id).then((x) => x && saveConcert(c)); } };
}
