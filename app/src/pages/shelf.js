import { h, link, button, svg, save, toast, plural } from '../ui.js';
import { all, put } from '../store.js';
import { poster } from '../core/print.js';
import { fromPlain, toPlain } from '../core/take.js';

export default async function shelf(root) {
  const takes = (await all('takes').catch(() => [])).sort((a, b) => b.date - a.date);
  const file = h('input', { type: 'file', id: 'open', accept: '.json,application/json', class: 'sr', onChange: async () => { try { const f = file.files[0]; if (!f || f.size > 5e6) throw 0; const d = JSON.parse(await f.text()); if (d.app !== 'one-note-each' || !Array.isArray(d.takes)) throw 0; let n = 0; for (const x of d.takes.slice(0, 500)) { const t = fromPlain(x.take); t.id = String(x.id).replace(/[^a-z0-9]/gi, '').slice(0, 24) || Date.now().toString(36) + n; t.waits = !!x.waits; await put('takes', t); n++; } toast(`${plural(n, 'print')} added.`); root.replaceChildren(); shelf(root); } catch { toast('That file isn’t a One Note Each backup.'); } file.value = ''; } });
  const acts = h('div', { class: 'acts' }, takes.length > 0 && button('Save a backup', () => save('one-note-each.json', JSON.stringify({ app: 'one-note-each', takes: takes.map((t) => ({ id: t.id, waits: t.waits, take: toPlain(t) })) }), 'application/json'), 'btn plain'), h('label', { for: 'open', class: 'btn plain filebtn' }, 'Open a backup'), file);
  if (!takes.length) { root.append(h('div', { class: 'shelf empty' }, h('div', {}, h('h1', { 'data-title': 'Shelf' }, 'Nothing here yet.'), h('p', { class: 'lede' }, 'When you finish a tune, its print is kept here, on this device only.'), h('div', { class: 'acts' }, link('#/play', 'Make the first one', 'btn'), h('label', { for: 'open', class: 'btn plain filebtn' }, 'Open a backup'), file)), h('div', { class: 'blank', 'aria-hidden': 'true' }))); return; }
  root.append(h('div', { class: 'shelf' }, h('div', { class: 'bar' }, h('h1', { 'data-title': 'Shelf' }, plural(takes.length, 'print')), acts), h('ul', { class: `wall w${Math.min(3, takes.length)}` }, takes.map((t) => h('li', {}, h('a', { href: '#/take/' + t.id }, svg(poster(t, { width: 1000, height: 1400 }))))))));
}
