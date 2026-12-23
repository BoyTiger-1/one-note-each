// One line of a tune, round and round: slow at first, a little quicker after each whole pass.
import { h, fill, link, button, choice, say, plural, svg } from '../ui.js';
import { session as S, currentTune, bpmOf, shareFor, arrangement, all, nameOf } from '../store.js';
import { SEATS, INK, shapePath, heights } from '../core/shapes.js';
import { rowsOf } from '../core/print.js';
import { barsOf } from '../core/tunes.js';
import { quietLine, nextPace } from '../core/learn.js';
import { Room } from '../room.js';
import { listen } from '../input.js';
import { audio } from '../audio.js';
import { makePads } from '../pads.js';

export default async function practise(root) {
  const tune = currentTune(), live = S.band.map((p, k) => k).filter((k) => S.band[k].kind === 'here');
  if (!live.length) { root.append(h('div', { class: 'plain' }, h('h1', {}, 'Nobody is here yet'), h('p', {}, 'Every chair is empty or a stand-in. Give at least one to a person.'), link('#/band', 'Go to the band', 'btn'))); return; }
  const rows = rowsOf(tune, barsOf(tune).length > 9 ? 4 : 2), A = S.waits ? arrangement(true) : shareFor(tune, bpmOf(), { swaps: S.swaps }), last = (await all('takes').catch(() => [])).filter((t) => t.tune.id === tune.id && t.tune.notes.length === tune.notes.length).sort((a, b) => b.date - a.date)[0], quiet = last ? quietLine(last, rows) : null;
  let line = quiet ? quiet.row : 0, pace = 0.6, broken = 0, waits = true, room = null, going = false, dead = false, ear = null, passes = 0, gapT;
  const canvas = h('canvas', { class: 'play-canvas', 'aria-hidden': 'true' }), status = h('p', { class: 'status' }), lines = h('div', { class: 'lines-pick', role: 'group', 'aria-label': 'Which line' }), dial = h('div', { class: 'dial' });
  const pads = makePads(S.band, live, { down: (k, t) => down(k, t), up: (k) => room?.release(k) }), go = button('Start', () => (going ? halt() : begin()), 'btn big');
  const cut = () => { const r = rows[line], ix = A.events.map((e, i) => i).filter((i) => A.events[i].t >= r.t - 1e-6 && A.events[i].t < r.end - 1e-6); return { ix, events: ix.map((i) => ({ ...A.events[i], t: A.events[i].t - r.t, d: Math.min(A.events[i].d, r.end - A.events[i].t) })), assign: ix.map((i) => A.assign[i]) }; };
  function drawLines() { fill(lines, rows.map((r, k) => { const hy = heights(A.events), ev = A.events.map((e, i) => [e, i]).filter(([e]) => e.t >= r.t - 1e-6 && e.t < r.end - 1e-6), px = 300 / (r.end - r.t); return button(h('span', {}, svg(`<svg viewBox="0 0 300 70" aria-hidden="true">${ev.map(([e, i]) => { const p = A.assign[i], s = p < 0 ? 3 : S.band[p].seat, low = e.role === 'low'; return `<path d="${shapePath(s, (e.t - r.t) * px, low ? 58 : hy(e) * 38, Math.max(5, e.d * px - 3), low ? 10 : 16)}" fill="${p < 0 ? 'none' : SEATS[s].ink}" ${p < 0 ? `stroke="${INK}"` : ''}/>`; }).join('')}</svg>`), h('b', {}, `Line ${k + 1}`), quiet?.row === k && h('small', {}, `${plural(quiet.silent, 'note')} silent last time`)), () => { line = k; drawLines(); if (going) again(); else ready(); }, 'line-one', { 'aria-pressed': String(k === line) }); })); }
  function drawDial() { fill(dial, h('span', {}, 'Speed'), [0.5, 0.6, 0.7, 0.8, 0.9, 1].map((v) => button(v === 1 ? 'Full' : `${v * 100}%`, () => { pace = v; broken = 0; drawDial(); if (going) again(); }, 'step', { 'aria-pressed': String(Math.abs(v - pace) < 0.01) }))); }
  function build() { room?.stop(); const x = cut(); room = new Room(canvas, { events: x.events, assign: x.assign, players: S.band.map((p) => ({ ...p })), tune: { ...tune, pickup: 0, notes: x.events.filter((e) => e.role !== 'low') }, bpm: Math.round(bpmOf() * pace), waits, countIn: true, view: { still: S.still, nowAt: innerWidth < 700 ? 0.16 : 0.24, pad: 14, beat: innerWidth < 700 ? 74 : undefined }, onFrame: () => { pads.frame(room); const f = room.perf; if (f.holding !== null) { const s = `Waiting for ${nameOf(S.band[f.assign[f.holding]])}`; if (status.textContent !== s) fill(status, s); } }, onPress: (k, r) => pads.hit(k, !!r), onEnd: end }); room.frieze.draw(); }
  function ready() { build(); pads.frame(room); fill(status, quiet?.row === line ? 'This line went quiet last time, so let’s start here.' : `Line ${line + 1} of ${rows.length}, round and round. It gets quicker when everyone’s in.`); }
  function begin() { audio(); going = true; go.textContent = 'Stop'; again(); }
  function again() { clearTimeout(gapT); build(); fill(status, 'Listen for the count.'); room.start().then(() => { if (!dead && going) fill(status, ' '); }); }
  function halt() { going = false; clearTimeout(gapT); go.textContent = 'Start'; ready(); }
  function end(f) {
    const silent = f.hits.filter((x, i) => !x && f.assign[i] >= 0 && S.band[f.assign[i]].kind !== 'away').length, was = pace; ({ pace, broken } = nextPace(pace, { silent, broken })); passes++; drawDial();
    const say1 = silent ? `${plural(silent, 'note')} stayed silent.${pace < was ? ' A little slower.' : ' Again.'}` : pace > was ? 'All there. A little quicker.' : 'All there, at full speed. Try the next line.'; fill(status, say1); say(say1); gapT = setTimeout(() => { if (going && !dead) again(); }, 1100);
  }
  const touched = {}; function down(k, t) { if (t - (touched[k] || -9) < S.band[k].shake) return; touched[k] = t; if (!going) { pads.hit(k); return begin(); } if (room.running) room.press(k, t); }
  root.append(h('div', { class: 'theatre practise' }, h('div', { class: 'pelmet' }, h('h1', { 'data-title': 'Practise' }, tune.title), status, h('div', { class: 'acts' }, go, link('#/play', 'Take the stage', 'btn plain'))), h('div', { class: 'house' }, h('div', { class: 'cloth' }, canvas)), pads.box, h('div', { class: 'desk-row' }, lines, dial, choice('The line', [{ value: 'w', label: 'waits for us' }, { value: 's', label: 'keeps going' }], 'w', (v) => { waits = v === 'w'; if (going) again(); else ready(); }, 'row'))));
  drawLines(); drawDial(); ready();
  const mine = await listen(S.band.map((p) => (p.kind === 'here' ? p : { input: null })), { onDown: down, onUp: (k) => room.release(k) }); if (dead) mine.stop(); else ear = mine;
  if (new URLSearchParams(location.search).has('test')) { window.__room = () => room; window.__practice = () => ({ pace, passes, line }); }
  const vis = () => { if (document.hidden && going) halt(); }; document.addEventListener('visibilitychange', vis);
  return () => { dead = true; going = false; clearTimeout(gapT); ear?.stop(); room?.stop(); document.removeEventListener('visibilitychange', vis); };
}
