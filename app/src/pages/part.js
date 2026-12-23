// One person's part on their own phone. No connection: the phone joins by tapping along to the count-in.
import { h, fill, link, button, say, svg } from '../ui.js';
import { fromPlain, decode, eventsOfTake, startFromTaps } from '../core/take.js';
import { newPlayer } from '../store.js';
import { Room } from '../room.js';
import { listen } from '../input.js';
import { audio, prepare } from '../audio.js';
import { SEATS, shapePath, INK } from '../core/shapes.js';

export default async function part(root, [k, code = '']) {
  const t = fromPlain(await decode(code)), me = Number(k); if (!(me >= 0 && me < t.players.length)) throw new Error('This link is damaged or cut short. Ask for it again.');
  const events = eventsOfTake(t), players = t.players.map((p, i) => ({ ...newPlayer(p.seat, i === me ? 'here' : 'away'), ...p, kind: i === me ? 'here' : 'away', input: { type: 'key', code: 'Space' } })), p = players[me], beat = 60 / t.bpm, N = Math.min(4, Math.round(t.tune.bar)) || 4;
  const canvas = h('canvas', { class: 'play-canvas', 'aria-hidden': 'true' }), h1 = h('h1', {}, p.name), text = h('p', { class: 'lede' }), pic = svg(`<svg viewBox="-3 -3 206 106" aria-hidden="true"><defs><clipPath id="me"><rect x="-3" y="-3" width="0" height="106"/></clipPath></defs><path d="${shapePath(p.seat, 0, 0, 200, 100)}" fill="${SEATS[p.seat].ink}" opacity=".15"/><path d="${shapePath(p.seat, 0, 0, 200, 100)}" fill="${SEATS[p.seat].ink}" clip-path="url(#me)"/><path d="${shapePath(p.seat, 0, 0, 200, 100)}" fill="none" stroke="${INK}" stroke-width="3"/></svg>`), r = pic.querySelector('rect'), pad = h('button', { type: 'button', class: 'pad solo', 'aria-label': 'Your button' }, pic), acts = h('div', { class: 'acts' });
  let room, taps = [], phase = 'idle', timer;
  const mk = (solo) => { room?.stop(); room = new Room(canvas, { events, assign: t.assign, players: solo ? players.map((x, i) => (i === me ? x : { ...x, kind: 'standin' })) : players, tune: t.tune, bpm: t.bpm, waits: !!solo, countIn: false, view: { nowAt: 0.16, beat: 80, pad: 10 }, onFrame: () => r.setAttribute('width', 206 * Math.max(0, room.ready(me))), onEnd: () => { phase = 'idle'; intro('That’s the end.'); } }); };
  function intro(first) { phase = 'idle'; mk(); r.setAttribute('width', 0); fill(text, first ? first + ' ' : '', `${t.tune.title}. Practise alone first, or join the others.`); fill(acts, button('Practise', async () => { mk(true); phase = 'play'; fill(text, 'The stand-ins wait for you.'); fill(acts, button('Stop', () => intro(), 'btn plain')); await room.start(); }, 'btn plain'), button('Join the others', join, 'btn')); }
  async function join() { audio(); fill(text, 'Tuning up.'); fill(acts); await prepare(room.notesToPrepare()); phase = 'tap'; taps = []; fill(text, `Listen for the ${N} clicks from the big screen and tap your button on each one.`); fill(acts, button('Stop', () => intro(), 'btn plain')); say(text.textContent); }
  function down(_, s) {
    if (phase === 'play') return room.press(me, s); if (phase !== 'tap') return;
    if (taps.length && s - taps[taps.length - 1] > beat * 2.5) taps = []; taps.push(s); fill(text, `${taps.length}`); pad.classList.remove('hit'); void pad.offsetWidth; pad.classList.add('hit');
    if (taps.length === N) { const at = startFromTaps(taps, beat); phase = 'wait'; timer = setTimeout(async () => { phase = 'play'; fill(text, 'Press when your shape is full.'); await room.start(); room.perf.last = at; }, Math.max(0, (at - performance.now() / 1000) * 1000 - 5)); }
  }
  const ear = await listen([p], { onDown: down, onUp: () => room.release(me) }); pad.addEventListener('pointerdown', (e) => { e.preventDefault(); down(0, performance.now() / 1000); }); pad.addEventListener('click', (e) => { if (e.detail === 0) down(0, performance.now() / 1000); });
  root.append(h('div', { class: 'partpage' }, h('div', { class: 'part-top' }, h1, text, acts), canvas, pad, link('#/', 'What is One Note Each?'))); intro(); return () => { clearTimeout(timer); ear.stop(); room.stop(); };
}
