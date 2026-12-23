import { h, fill, link, button, toast, say, plural } from '../ui.js';
import { TUNES, eventsOf, barsOf } from '../core/tunes.js';
import { shareOut } from '../core/arrange.js';
import { readMidi, topLine, guessKey } from '../core/midi.js';
import { Frieze } from '../frieze.js';
import { playBack } from '../audio.js';
import { session as S, useTune, all, put, del, newId, currentTune } from '../store.js';

export default async function tune(root) {
  let back = null, onRow = null, frs = []; const list = h('ul', { class: 'tunes' }), mineList = await all('tunes').catch(() => []); const cur = currentTune().id;
  const halt = () => { back?.stop(); back = null; if (onRow) { onRow.btn.textContent = 'Hear'; onRow.fr.pos = -1; onRow.fr.draw(); onRow = null; } };
  const row = (t) => {
    const ev = eventsOf(t, S.low), o = shareOut(ev, S.band, { bpm: t.bpm, bar: t.bar, pickup: t.pickup, turn: S.turn, style: S.style, width: 30 }), c = h('canvas', { 'aria-hidden': 'true' });
    const btn = button('Hear', async () => { if (onRow?.fr === fr) return halt(); halt(); onRow = { fr, btn }; btn.textContent = 'Stop'; const mine = onRow; const b = await playBack(ev.map((e, i) => ({ at: (e.t * 60) / t.bpm, d: (e.d * 60) / t.bpm, p: e.p, player: Math.max(0, o.assign[i]) })), S.band, { onPos: (x) => { fr.pos = Math.max(0, (x * t.bpm) / 60); fr.draw(); }, onEnd: () => onRow === mine && halt() }); if (onRow === mine) back = b; else b.stop(); }, 'text', { 'aria-label': `Hear ${t.title}` });
    const go = () => { halt(); useTune(t); location.hash = '#/parts'; };
    const li = h('li', { class: t.id === cur ? 'on' : '' }, h('div', { class: 't-name' }, h('button', { type: 'button', class: 't-pick', onClick: go }, t.title), h('p', {}, [t.sub, t.from].filter(Boolean).join('. ')), h('div', { class: 't-acts' }, btn, !t.builtin && link('#/write/' + t.id, 'Edit'), !t.builtin && button('Delete', async () => { if (!confirm(`Delete “${t.title}”? This can’t be undone.`)) return; await del('tunes', t.id); li.remove(); toast('Deleted.'); }, 'text'), h('span', {}, o.covered < ev.length ? `Your band can cover ${o.covered} of ${ev.length} notes at full speed` : `${plural(ev.length, 'note')}, all covered`))), c);
    c.addEventListener('click', go); list.append(li); const fr = new Frieze(c); frs.push(fr); fr.set({ mode: 'rows', perRow: innerWidth < 700 ? Math.ceil(barsOf(t).length / 2) : 999, tune: t, events: ev, assign: o.assign, players: S.band, fat: 0.36, look: (i, p) => (p < 0 ? { line: 1.5, dash: true } : { ink: 1 }) });
  };
  const file = h('input', { type: 'file', accept: '.mid,.midi,audio/midi', class: 'sr', id: 'midi', onChange: async () => { const f = file.files[0]; if (!f) return; try { if (f.size > 2e6) throw new Error('That file is too big. MIDI files are usually well under 1 MB.'); const m = readMidi(await f.arrayBuffer()), tr = m.tracks.map((t) => ({ ...t, line: topLine(t.notes) })); if (tr.length === 1) return take(tr[0]); fill(pick, h('h2', {}, 'Which line is the tune?'), h('ul', { class: 'lines' }, tr.map((t, i) => h('li', {}, button(`${t.name || `Track ${i + 1}`}, ${plural(t.line.length, 'note')}`, () => take(t), 'text'))))); pick.querySelector('button').focus();
    async function take(t) { const title = (f.name.replace(/\.midi?$/i, '') || 'My tune').slice(0, 60), key = guessKey(t.line), n = { id: newId(), title, from: 'From a MIDI file', bar: Math.min(12, Math.max(1, m.bar)), pickup: 0, bpm: m.bpm, ...key, low: 'chords', notes: t.line }; await put('tunes', n); if (t.notes.length > 160) toast('Long tune, so we took the first 160 notes.'); useTune(n); location.hash = '#/parts'; }
  } catch (e) { toast(e.message); } file.value = ''; } });
  const pick = h('div', { class: 'pick' });
  root.append(h('div', { class: 'tunepage' }, h('div', { class: 'bar' }, h('h1', {}, 'Pick a tune'), h('div', { class: 'acts' }, link('#/write', 'Write your own', 'btn'), h('label', { for: 'midi', class: 'btn plain filebtn' }, 'Open a MIDI file'), file)), pick, list));
  for (const t of [...mineList.reverse(), ...TUNES]) row(t);
  return () => { halt(); frs.forEach((f) => f.destroy()); };
}
