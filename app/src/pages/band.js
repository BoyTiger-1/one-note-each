import { h, fill, link, button, choice, range, svg, say, toast, plural } from '../ui.js';
import { session as S, keep, newPlayer, quickBand, nameOf, put, newId, all, del, useBand, newBand, callUp, saveBand, bandTitle } from '../store.js';
import { landings, advice } from '../core/learn.js';
import { figure, hop } from '../figures.js';
import { footer } from '../scraps.js';
import { SEATS, shapePath, letter } from '../core/shapes.js';
import { VOICES, findPitch, trimSound } from '../core/synth.js';
import { PACES } from '../core/measure.js';
import { sound, thud, panOf, giveSound, audio } from '../audio.js';
import { listen, learn, inputName, inputShort } from '../input.js';

export const big = (seat, w = 100, ht = 100) => svg(`<svg viewBox="0 0 ${w} ${ht}" preserveAspectRatio="none" aria-hidden="true"><path d="${shapePath(seat, 0, 0, w, ht)}" fill="${SEATS[seat].ink}"/></svg>`);
const TEST = [67, 64, 60, 72, 69, 62, 65, 71];

const farBand = () => { S.waits = false; return [0, 1, 2, 3].map((s) => newPlayer(s, s ? 'away' : 'here')); };

export default async function band(root, [far]) {
  const want = far && far !== 'far' ? S.band.findIndex((p) => p.pid === far) : -1;
  if (far === 'far') { S.band = farBand(); S.swaps = {}; keep(); history.replaceState(null, '', '#/band'); }
  let at = Math.max(0, want), ear = null, dead = false; const takes = await all('takes').catch(() => []); let books = await all('bands').catch(() => []);
  const cols = h('div', { class: 'cols' }), panel = h('section', { class: 'panel', 'aria-label': 'Settings for one player' }), sizes = h('div', { class: 'sizes' }), bench = h('div', { class: 'bench' }), book = h('div', { class: 'book' }), late = h('div', {});
  const P = () => S.band;
  const hit = (k) => { const c = cols.children[k]; if (!c) return; hop(c.querySelector('.fig')); sound(P()[k], TEST[k], 0.5, { pan: panOf(k, P().length) }); c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit'); };
  async function hearing() { ear?.stop(); ear = null; const mine = await listen(P().map((p) => (p.kind === 'here' ? p : { ...p, input: null })), { onDown: hit, active: () => !document.querySelector('.learning'), onLevel: (k, v) => { const m = panel.querySelector('.level i'); if (m && k === at) m.style.width = v * 100 + '%'; }, onProblem: (t) => toast(t === 'mic' ? 'The microphone is not available. Check the browser’s permission, or pick another way to play.' : 'The camera is not available. Check the browser’s permission, or pick another way to play.') }); if (dead) mine.stop(); else ear = mine; }
  const changed = (re = true) => { keep(); draw(); if (re) hearing(); };

  function draw() {
    cols.style.setProperty('--n', P().length);
    fill(cols, P().map((p, k) => {
      const shape = h('button', { type: 'button', class: 'col-shape', 'aria-label': `Hear ${nameOf(p)}`, onPointerdown: (e) => { e.preventDefault(); hit(k); }, onClick: (e) => { if (e.detail === 0) hit(k); } }, svg(figure(p.seat, p.voice, { mode: p.kind === 'away' ? 'ghost' : 'full' })));
      return h('div', { class: `col ${p.kind}${k === at ? ' on' : ''}` }, shape,
        h('button', { type: 'button', class: 'col-name', 'aria-pressed': String(k === at), onClick: () => { at = k; draw(); side(); } }, h('strong', {}, nameOf(p)), h('span', {}, p.kind === 'here' ? inputShort(p.input) : p.kind === 'standin' ? 'Played for you' : 'Empty chair')));
    }));
    fill(sizes, [[1, 'Just me'], [2, 'Two of us'], [4, 'Four'], [6, 'Six'], [8, 'Eight'], [0, 'Far apart']].map(([n, t]) => button(t, () => { const was = structuredClone([S.band, S.bench, S.waits]); S.band = n ? quickBand(n) : farBand(); S.bench = []; S.swaps = {}; at = 0; changed(); side(); if (was[0].some((p) => p.name || p.tried)) toast(`New chairs for ${t.toLowerCase()}.`, () => { [S.band, S.bench, S.waits] = was; at = 0; changed(); side(); }); else say(`${t}. ${S.band.length} chairs.`); }, 'text')),
      button('Add a chair', () => { const free = [0, 1, 2, 3, 4, 5, 6, 7].find((s) => ![...P(), ...S.bench].some((p) => p.seat === s)); P().push(newPlayer(free)); S.swaps = {}; at = P().length - 1; changed(); side(); }, 'text', { disabled: P().length + S.bench.length >= 8 }));
    fill(bench, S.bench.length > 0 && [h('span', {}, 'Not here today:'), S.bench.map((p) => button(`${nameOf(p)} is back`, () => { callUp(p.pid, true); at = P().findIndex((q) => q.pid === p.pid); changed(); side(); }, 'text'))]);
  }
  function side() {
    const p = P()[at]; if (!p) { at = 0; return side(); }
    const set = (k, v, re) => { p[k] = v; changed(re); };
    const name = h('input', { type: 'text', value: p.name, maxLength: 24, placeholder: nameOf(p), 'aria-label': 'Name', autocomplete: 'off', onInput: (e) => { p.name = e.target.value; keep(); draw(); } });
    const learnBtn = button('Press whatever you’ll use', async () => { learnBtn.classList.add('learning'); learnBtn.textContent = 'Waiting for a press. Esc to stop.'; const got = await learn(stop.signal); if (dead) return; learnBtn.classList.remove('learning'); if (got) { const clash = P().find((q, j) => j !== at && q.kind === 'here' && JSON.stringify(q.input) === JSON.stringify(got)); if (clash) toast(`${nameOf(clash)} already uses ${inputName(got)}.`); else { p.input = got; changed(); toast(`${nameOf(p)} plays with ${inputName(got)}.`); } } side(); }, 'btn plain');
    const how = [
      choice('Plays with', [{ value: 'key', label: 'A key, switch or controller button', note: p.input?.type === 'key' || p.input?.type === 'pad' ? inputName(p.input) : null }, { value: 'touch', label: 'Touching the screen', note: 'every player also has a button on screen' }, { value: 'mic', label: 'Making a sound', note: 'headphones help, so the music is not heard as a press' }, { value: 'move', label: 'Moving', note: 'any movement the camera can see' }], ['pad', 'key'].includes(p.input?.type) ? 'key' : p.input?.type || 'touch', (v) => { p.input = v === 'key' ? newPlayer(p.seat).input : v === 'touch' ? { type: 'touch' } : { type: v, level: v === 'mic' ? 0.5 : 0.35 }; changed(); side(); }),
      ['key', 'pad'].includes(p.input?.type) && learnBtn,
      ['mic', 'move'].includes(p.input?.type) && [h('div', { class: 'level', 'aria-hidden': 'true' }, h('i', {}), h('b', { style: `left:${p.input.level * 100}%` })), range(p.input.type === 'mic' ? 'How loud counts' : 'How much movement counts', { min: 0.1, max: 0.95, step: 0.05, value: p.input.level, format: (v) => `${Math.round(v * 100)}%`, onInput: (v) => { p.input.level = v; panel.querySelector('.level b').style.left = v * 100 + '%'; keep(); } }), h('p', { class: 'fine' }, 'Sound and pictures are measured here and thrown away. Nothing is recorded or sent.')],
    ];
    const rec = button(p.voice === 'own' ? 'Record it again' : 'Record your own', () => record(p, rec), 'btn plain');
    const pace = choice('Between presses', PACES.map((x) => ({ value: x.id, label: x.name, note: x.note })), PACES.find((x) => x.gap === p.gap)?.id, (v) => { const x = PACES.find((y) => y.id === v); p.gap = x.gap; p.spread = x.spread; p.tried = true; keep(); side(); });
    fill(panel,
      h('div', { class: 'p-name' }, h('div', { class: 'p-shape' }, big(p.seat, 100, 60)), name, choice('This chair is', [{ value: 'here', label: 'Somebody here' }, { value: 'standin', label: 'A stand-in', note: 'the computer plays it, exactly on the beat' }, { value: 'away', label: 'Empty', note: 'its notes stay silent, or wait for someone far away' }], p.kind, (v) => { p.kind = v; changed(); side(); }),
        P().length > 1 && h('div', { class: 'acts' }, p.kind === 'here' && button('Not here today', () => { callUp(p.pid, false); at = 0; changed(); side(); toast(`${nameOf(p)}’s notes go to the others today.`, () => { callUp(p.pid, true); changed(); side(); }); }, 'text'), button(`Take chair ${letter(p.seat)} away`, () => { const i = at; P().splice(i, 1); S.swaps = {}; at = Math.max(0, i - 1); changed(); side(); toast(`${nameOf(p)} has left the band.`, () => { P().splice(i, 0, p); at = i; changed(); side(); }); }, 'text'))),
      p.kind === 'here' ? h('div', {}, how) : h('div', { class: 'quiet' }, h('p', {}, p.kind === 'standin' ? 'Stand-ins never cover for anyone else. If a person misses a note, it stays missing.' : 'After you’ve played, send the link on. The next person can sit here.')),
      h('div', {}, choice('Sound', [...VOICES.map((v) => ({ value: v.id, label: v.name })), ...(p.soundId ? [{ value: 'own', label: 'Your own' }] : [])], p.voice, (v) => { set('voice', v, false); hit(at); }, 'row'), rec, h('p', { class: 'fine' }, 'A hum, a laugh, a clap, a spoon on a pan. Whatever it is, we tune it to the notes. It stays on this device.')),
      p.kind === 'here' && h('div', {}, h('div', { class: 'acts' }, link('#/tryout/' + at, 'Find their pace, half a minute', 'btn')), pace, !PACES.some((x) => x.gap === p.gap) && h('p', { class: 'set' }, `Set to ${p.gap.toFixed(1)} seconds.`),
        h('details', {}, h('summary', {}, 'Finer settings'),
          range('Seconds between presses', { min: 0.2, max: 8, step: 0.1, value: p.gap, format: (v) => v.toFixed(1), onInput: (v) => { p.gap = v; p.tried = true; keep(); } }),
          range('Show my notes early by', { min: -0.4, max: 1.2, step: 0.05, value: p.lead, format: (v) => `${v.toFixed(2)} s`, onInput: (v) => { p.lead = v; keep(); } }),
          range('Ignore a second press within', { min: 0.02, max: 1, step: 0.02, value: p.shake, format: (v) => `${v.toFixed(2)} s`, onInput: (v) => { p.shake = v; keep(); } }),
          [['cue', 'Click just before my notes'], ['buzz', 'Buzz before my notes, on phones that can'], ['hold', 'My notes last as long as I hold']].map(([k, t]) => h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: p[k], onChange: (e) => { p[k] = e.target.checked; keep(); } }), t)))));
    fill(late, lately(p));
  }
  /* What earlier prints say about this person, and what to change because of it. */
  function lately(p) {
    const L = landings(takes, p.pid).slice(-6), tips = advice(p, takes); if (p.kind !== 'here' || !L.length) return null;
    const x = (o) => 50 + Math.max(-45, Math.min(45, o * 60));
    return h('section', { class: 'lately', 'aria-label': `${nameOf(p)} lately` }, h('div', {}, h('h2', {}, `${nameOf(p)} lately`), tips.length ? tips.map((t) => h('div', { class: 'tip' }, h('p', {}, t.kind === 'lead' ? `Presses land ${t.by.toFixed(2)} seconds ${t.sooner ? 'after' : 'before'} the cue. Show the notes that much ${t.sooner ? 'sooner' : 'later'}?` : t.kind === 'room' ? `${t.played} of ${t.given} notes were played. More time between them may help.` : `All ${t.given} notes were played, three times running. Offer a few more?`), button(t.kind === 'lead' ? 'Change the cue' : t.kind === 'room' ? `Leave ${t.to.toFixed(1)} seconds` : `Try ${t.to.toFixed(1)} seconds`, () => { const was = { ...p }; if (t.kind === 'lead') p.lead = t.to; else p.gap = t.to; S.swaps = {}; keep(); side(); toast('Changed for next time.', () => { Object.assign(p, was); keep(); side(); }); }, 'btn plain'))) : h('p', {}, L.some((l) => !l.waits) ? 'Nothing needs changing. The settings suit how they play.' : 'When the tune keeps going, this shows where their notes land.')),
      h('ul', { class: 'lands' }, L.map((l) => h('li', {}, link('#/take/' + l.id, l.title), h('div', { class: 'land', role: 'img', 'aria-label': `${l.played} of ${l.given} notes played` }, h('i', {}), l.waits ? null : l.offs.map((o) => h('b', { style: `left:${x(o)}%;background:${SEATS[p.seat].ink}` }))), h('span', {}, l.waits ? 'the tune waited' : `${l.played} of ${l.given} played`)))));
  }
  function shelfOfBands() {
    const list = [{ id: S.bandId, name: S.bandName }, ...books.filter((b) => b.id !== S.bandId).sort((a, b) => b.at - a.at)];
    const name = h('input', { type: 'text', value: S.bandName, maxLength: 40, placeholder: 'Name this band', 'aria-label': 'Name of this band', autocomplete: 'off', onInput: (e) => { S.bandName = e.target.value; keep(); } });
    const again = async () => { await saveBand(); books = await all('bands').catch(() => []); at = 0; shelfOfBands(); changed(); side(); };
    fill(book, name, list.length > 1 && h('label', { class: 'swap' }, h('span', {}, 'Switch to'), h('select', { 'aria-label': 'Switch to another band', onChange: async (e) => { const b = books.find((x) => x.id === e.target.value); if (b) { await useBand(b); await again(); say(`${bandTitle(b)} is on stage`); } } }, h('option', { value: '' }, 'another band'), list.slice(1).map((b) => h('option', { value: b.id }, `${bandTitle(b)}, ${plural(b.players.length + (b.bench?.length || 0), 'chair')}`)))),
      button('New band', async () => { await newBand(quickBand(4)); await again(); book.querySelector('input').focus(); }, 'text'),
      list.length > 1 && button('Delete this band', async () => { const row = { id: S.bandId, name: S.bandName, players: S.band, bench: S.bench, at: Date.now() }; await useBand(list[1]); await del('bands', row.id); await again(); toast(`${bandTitle(row)} is gone.`, async () => { await put('bands', row); await useBand(row); await again(); }); }, 'text'));
  }
  async function record(p, btn) {
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); const c = audio(), src = c.createMediaStreamSource(st), an = c.createAnalyser(); an.fftSize = 2048; src.connect(an);
      const R = new MediaRecorder(st), parts = []; R.ondataavailable = (e) => parts.push(e.data); btn.textContent = 'Now. Make your sound.'; btn.classList.add('learning'); say('Now. Make your sound.'); R.start();
      await new Promise((r) => setTimeout(r, 2200)); await new Promise((r) => { R.onstop = r; R.stop(); }); st.getTracks().forEach((t) => t.stop());
      const buf = await c.decodeAudioData(await new Blob(parts).arrayBuffer()), x = trimSound(buf.getChannelData(0), buf.sampleRate); if (!x) { toast('That was too quiet to hear. Try closer to the microphone.'); side(); return; }
      const id = p.soundId || newId(), pitch = findPitch(x, buf.sampleRate), s = { id, x, sr: buf.sampleRate, pitch }; giveSound(id, s); await put('sounds', s); p.soundId = id; p.voice = 'own'; keep(); if (dead) return; side(); draw(); hit(at); toast(pitch?.sure > 0.82 ? 'Got it. It has a clear note, so we moved that note around.' : 'Got it. It has no clear note, so we use it to ring a string.');
    } catch { toast('The microphone is not available. Check the browser’s permission.'); if (!dead) side(); }
  }
  const stop = new AbortController();
  root.append(h('div', { class: 'band' }, h('div', { class: 'lights' }, h('div', { class: 'band-top' }, h('h1', {}, 'Who’s playing?'), book), sizes, cols), h('div', { class: 'under' }, bench, h('p', { class: 'hint' }, 'Press your key and your player should jump. Choose a name to change how that person plays.')), panel, late, h('div', { class: 'next' }, link('#/tune', 'Choose a tune', 'btn'), link('#/play', 'Play now', 'btn plain'), link('#/concerts/new', 'Plan a concert', 'btn plain'))), footer());
  shelfOfBands();
  draw(); side(); hearing();
  return () => { dead = true; stop.abort(); ear?.stop(); };
}
