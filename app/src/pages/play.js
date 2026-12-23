import { h, fill, link, button, choice, say, toast, reduced } from '../ui.js';
import { arrangement, session as S, keep, nameOf, put, get, newId, relay, setRelay, onPrint } from '../store.js';
import { cue } from '../planner.js';
import { makePads } from '../pads.js';
import { Frieze } from '../frieze.js';
import { Room } from '../room.js';
import { listen } from '../input.js';
import { audio } from '../audio.js';

export default async function play(root, [slot]) {
  // In a concert the address carries the place in the running order: #/play/2
  const show = slot && S.concert ? await get('concerts', S.concert.id).catch(() => null) : null, at = Number(slot) - 1;
  if (show && !relay && at >= 0) { if (at !== S.concert.slot) await cue(show, at); } else if (!slot) S.concert = null;
  const total = show?.items.length || 0, R = relay, A = R ? null : arrangement();
  const job = R ? { events: R.events, assign: R.assign, players: R.players, tune: R.tune, bpm: R.bpm, past: R.past } : { events: A.events, assign: A.assign, players: S.band.map((p) => ({ ...p })), tune: A.tune, bpm: A.bpm, past: [] };
  const P = job.players, live = P.map((p, k) => k).filter((k) => P[k].kind === 'here');
  if (!live.length) { root.append(h('div', { class: 'plain' }, h('h1', {}, 'Nobody is here yet'), h('p', {}, 'Every chair is empty or a stand-in. Give at least one to a person.'), link('#/band', 'Go to the band', 'btn'))); return; }
  let waits = R ? false : S.waits, still = S.still ?? reduced(), room, ear, last, dead = false;
  const canvas = h('canvas', { class: 'play-canvas', 'aria-hidden': 'true' }), status = h('p', { class: 'status' }), pads = makePads(P, live, { down: (k, t) => down(k, t), up: (k) => room.release(k) }), h1 = h('h1', {}, job.tune.title), over = h('div', { class: 'over' });
  const main = button('Start', () => toggle(), 'btn big'), again = button('Start again', () => setup(), 'btn plain', { hidden: true });
  const lastTouch = {};
  function down(k, t) { if (t - (lastTouch[k] || -9) < P[k].shake) return; lastTouch[k] = t; if (!room.running) { if (!room.starting && !over.firstChild && !room.perf.paused) begin(waits ? k : null); return; } room.press(k, t); }
  function setup() {
    room?.stop(); if (!R) job.assign = arrangement(waits).assign; over.replaceChildren(); main.hidden = false; main.textContent = 'Start'; main.disabled = false; again.hidden = true;
    room = new Room(canvas, { ...job, waits, countIn: !waits, view: { still, nowAt: innerWidth < 700 ? 0.16 : 0.26, noteH: undefined, pad: 14, beat: innerWidth < 700 ? 74 : undefined }, onLoad: (x) => fill(status, `Tuning up, ${Math.round(x * 100)}%`), onCount: (n, s) => { let i = 0; const f = () => { if (dead || i >= n) return; fill(status, String(++i)); setTimeout(f, s * 1000); }; f(); }, onFrame: frame, onEnd: end, onPress: (k, r) => pads.hit(k, !!r) });
    fill(status, waits ? 'It stops at every outline until that person plays. Press anything to start.' : R ? 'You’ll hear the others where they played. Four clicks, then go.' : 'Four clicks, then it keeps going. Press when your shape is full.'); frame(room.perf);
  }
  let saidFor = -1;
  function frame(f) {
    pads.frame(room);
    if (room.running) { const n = f.holding; const text = n !== null ? `Waiting for ${nameOf(P[f.assign[n]])}` : ' '; if (status.textContent !== text) fill(status, text); if (n !== null && n !== saidFor && f.waited[n] > 1.2) { saidFor = n; say(text); } }
  }
  function begin(first = null) { audio(); main.textContent = waits ? 'Pause' : 'Getting ready'; main.disabled = !waits; room.start({ firstPress: first }).then(() => { if (dead) return; main.disabled = false; main.textContent = 'Pause'; again.hidden = false; }); }
  function toggle() { if (room.starting) return; if (!room.running) return begin(); if (room.perf.paused) { room.resume(); main.textContent = 'Pause'; } else { room.pause(); main.textContent = 'Carry on'; fill(status, 'Paused'); } }
  async function end(f) {
    const take = { v: 1, id: newId(), tune: { ...job.tune }, bpm: job.bpm, low: job.events.some((e) => e.role === 'low'), players: P.map(onPrint), assign: job.assign, hits: room.hits(), date: Date.now(), waits, ...(R ? {} : { bandId: S.bandId }), ...(show ? { concertId: show.id } : {}) };
    try { await put('takes', take); } catch { toast('This browser won’t let us save. Download the print before you leave.'); sessionStorage.setItem('take', JSON.stringify(take)); }
    const { holes } = f.tally(), n = live.reduce((a, k) => a + f.tally().n[k].played, 0); main.hidden = true; again.hidden = false; fill(status, ' ');
    const pic = h('canvas', { 'aria-hidden': 'true' });
    fill(over, h('div', {}, h('h2', {}, n ? 'You made this.' : 'It’s very quiet in here.'), h('p', { class: 'lede' }, holes ? `${job.events.length - holes} notes sounded and ${holes} stayed silent.` : `All ${job.events.length} notes sounded.`), h('div', { class: 'acts' }, show && at + 1 < total && button('Next tune', async () => { await cue(show, at + 1); location.hash = `#/play/${at + 2}`; }, 'btn big'), show && at + 1 >= total && link(`#/concert/${show.id}/after`, 'That’s the concert', 'btn big'), link('#/take/' + take.id, 'See the print', 'btn'), button('Play it again', setup, 'btn plain'), holes > 0 && !R && link('#/practise', 'Practise the quiet bit'))), pic); last?.destroy(); last = new Frieze(pic); last.set({ mode: 'rows', perRow: 4, top: 14, fat: 0.36, tune: job.tune, events: job.events, assign: job.assign, players: P, look: (i) => { const x = take.hits[i]; return x ? { ink: 1, off: (x.off * job.bpm) / 60, line: x.auto ? 0 : 1 } : { line: 1.5, dash: true, own: true }; } }); over.querySelector('a,button').focus(); say('Finished. ' + over.textContent);
  }
  const opts = R ? h('p', { class: 'fine' }, 'Playing along with a recording, so the tune keeps moving.') : choice('The tune', [{ value: 'w', label: 'waits for us' }, { value: 's', label: 'keeps going' }], waits ? 'w' : 's', (v) => { waits = S.waits = v === 'w'; keep(); setup(); }, 'row');
  const opt2 = choice('The picture', [{ value: 'm', label: 'moves' }, { value: 's', label: 'stays still' }], still ? 's' : 'm', (v) => { still = S.still = v === 's'; keep(); room.frieze.still = still; room.frieze.draw(); }, 'row');
  root.append(h('div', { class: 'theatre' }, h('div', { class: 'pelmet' }, h1, status, h('div', { class: 'acts' }, main, again)), h('div', { class: 'house' }, h('div', { class: 'cloth play-stage' }, canvas, over)), pads.box, h('div', { class: 'play-opts' }, link(show ? '#/concert/' + show.id : '#/', 'Leave the stage'), show && h('span', {}, `Tune ${at + 1} of ${total}`), opts, opt2, !R && link('#/parts', 'Change the parts'), !R && link('#/practise', 'Practise'), R && button('Leave this and use my own band', () => { setRelay(null); location.hash = '#/band'; }, 'text'))));
  setup();
  const mine = await listen(P.map((p) => (p.kind === 'here' ? p : { input: null })), { onDown: down, onUp: (k) => room.release(k), active: () => !over.firstChild, onProblem: (t) => toast(`The ${t === 'mic' ? 'microphone' : 'camera'} is not available. The buttons on screen still work.`) }); if (dead) mine.stop(); else ear = mine;
  const vis = () => { if (document.hidden && room.running && !room.perf.paused) toggle(); }; document.addEventListener('visibilitychange', vis); if (new URLSearchParams(location.search).has('test')) window.__room = () => room;
  return () => { dead = true; ear?.stop(); room.stop(); last?.destroy(); document.removeEventListener('visibilitychange', vis); };
}
