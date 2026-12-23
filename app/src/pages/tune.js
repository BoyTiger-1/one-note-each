import { h, fill, link, button, toast, plural } from '../ui.js';
import { TUNES, tuneById } from '../core/tunes.js';
import { readMidi, topLine, guessKey } from '../core/midi.js';
import { playBack } from '../audio.js';
import { nextUp, dayWords } from '../core/concert.js';
import { session as S, useTune, all, put, del, newId, currentTune, shareFor, bandTitle } from '../store.js';
import { saveConcert } from '../planner.js';
import { tuneSheet, footer } from '../scraps.js';

export default async function tune(root, [focusId]) {
  let back = null, on = null, q = '', show = 'all'; const mine = (await all('tunes').catch(() => [])).reverse(), cur = currentTune().id, up = nextUp({ concerts: await all('concerts').catch(() => []), takes: [] }), show1 = up.kind === 'ahead' || up.kind === 'today' ? up.concert : up.ahead || null;
  const wall = h('ul', { class: 'tunes' }), none = h('div', { class: 'none', hidden: true });
  const halt = () => { back?.stop(); back = null; if (on) { on.btn.textContent = 'Hear'; on.li.classList.remove('singing'); on.li.querySelectorAll('.now').forEach((x) => x.classList.remove('now')); on = null; } };
  const cards = [...mine, ...TUNES].map((t) => {
    const a = shareFor(t, t.bpm), full = a.covered === a.events.length, go = () => { halt(); S.concert = null; useTune(t); location.hash = '#/parts'; };
    const btn = button('Hear', async () => {
      if (on?.li === li) return halt(); halt(); const me = (on = { li, btn }); btn.textContent = 'Stop'; li.classList.add('singing'); const pic = [...li.querySelectorAll('.nt')], s = 60 / t.bpm;
      const b = await playBack(a.events.map((e, i) => ({ at: e.t * s, d: e.d * s, p: e.p, player: Math.max(0, a.assign[i]) })), S.band, { onPos: (x) => { for (const g of pic) { const n = t.notes[g.dataset.n]; g.classList.toggle('now', x / s >= n.t && x / s < n.t + n.d); } }, onEnd: () => on === me && halt() }); if (on === me) back = b; else b.stop();
    }, 'text', { 'aria-label': `Hear ${t.title}` });
    const li = h('li', { id: 'tune-' + t.id, class: t.id === cur ? 'on' : '' }, h('button', { type: 'button', class: 't-pick', 'aria-label': t.title, onClick: go }, tuneSheet(t, {}, 'span')), h('div', { class: 't-under' }, h('strong', {}, t.title), h('p', {}, full ? `${plural(a.events.length, 'note')}, all covered` : `Your band can reach ${a.covered} of ${a.events.length} at full speed`), h('div', { class: 't-acts' }, btn, show1 && !show1.items.some((x) => x.tuneId === t.id) && button('Add to concert', async (e) => { show1.items.push({ tuneId: t.id, bpm: null }); await saveConcert(show1); e.target.remove(); toast(`${t.title} is in ${show1.name}.`); }, 'text', { 'aria-label': `Add ${t.title} to ${show1.name}` }), !t.builtin && link('#/write/' + t.id, 'Edit'), !t.builtin && button('Delete', async () => { halt(); await del('tunes', t.id); li.remove(); toast(`${t.title} is gone.`, async () => { await put('tunes', t); wall.prepend(li); }); }, 'text'))));
    wall.append(li); return { t, li, full, len: a.events.length };
  });
  function sift() { let n = 0; for (const c of cards) { const hay = `${c.t.title} ${c.t.sub || ''} ${c.t.from}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), ok = hay.includes(q) && (show === 'all' || (show === 'fits' ? c.full : show === 'short' ? c.len <= 45 : !c.t.builtin)); c.li.hidden = !ok; n += ok; } none.hidden = n > 0; if (!n) fill(none, h('p', { class: 'lede' }, show === 'mine' && !q ? 'You haven’t written a tune yet.' : 'No tune here matches that.'), show === 'mine' && !q ? link('#/write', 'Write one', 'btn') : button('Show every tune', () => { q = find.value = ''; show = 'all'; tabs(); sift(); }, 'btn')); }
  const find = h('input', { type: 'search', placeholder: 'Find a tune or a place', 'aria-label': 'Find a tune', onInput: () => { q = find.value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); sift(); } }), pickers = h('div', { class: 'sift' });
  const tabs = () => fill(pickers, [['all', 'All'], ['fits', 'Fits us'], ['short', 'Short'], ['mine', 'Ours']].map(([k, t]) => button(t, () => { show = k; tabs(); sift(); }, 'chip', { 'aria-pressed': String(show === k) })));
  const file = h('input', { type: 'file', accept: '.mid,.midi,audio/midi', class: 'sr', id: 'midi', onChange: async () => { const f = file.files[0]; if (!f) return; try { if (f.size > 2e6) throw new Error('That file is too big. MIDI files are usually well under 1 MB.'); const m = readMidi(await f.arrayBuffer()), tr = m.tracks.map((t) => ({ ...t, line: topLine(t.notes) })); if (tr.length === 1) return await take(tr[0]); fill(pick, h('h2', {}, 'Which line is the tune?'), h('ul', { class: 'lines' }, tr.map((t, i) => h('li', {}, button(`${t.name || `Track ${i + 1}`}, ${plural(t.line.length, 'note')}`, () => take(t), 'text'))))); pick.querySelector('button').focus();
    async function take(t) { const title = (f.name.replace(/\.midi?$/i, '') || 'My tune').slice(0, 60), key = guessKey(t.line), n = { id: newId(), title, from: 'From a MIDI file', bar: Math.min(12, Math.max(1, m.bar)), pickup: 0, bpm: m.bpm, ...key, low: 'chords', notes: t.line }; await put('tunes', n); if (t.notes.length > 160) toast('Long tune, so we took the first 160 notes.'); useTune(n); location.hash = '#/parts'; }
  } catch (e) { toast(e.message); } file.value = ''; } });
  const pick = h('div', { class: 'pick' });
  root.append(h('div', { class: 'tunepage brick' }, h('div', { class: 'tune-top' }, h('h1', {}, 'What shall we play?'), h('p', {}, show1 ? `Tap a poster to share it out between ${bandTitle()}. ${show1.name} is ${dayWords(show1.date)}.` : `Tap a poster to share it out between ${bandTitle()}.`), h('div', { class: 'tune-tools' }, find, pickers, link('#/write', 'Write your own', 'btn'), h('label', { for: 'midi', class: 'btn plain filebtn' }, 'Open a MIDI file'), file)), pick, wall, none), footer());
  tabs(); if (focusId && tuneById(focusId)) { const li = document.getElementById('tune-' + focusId); li.scrollIntoView({ block: 'center' }); li.querySelector('.t-pick').focus({ preventScroll: true }); }
  return halt;
}
