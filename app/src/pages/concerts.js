import { h, link, svg, button, plural } from '../ui.js';
import { all, bandTitle } from '../store.js';
import { gather, billOf, freshConcert, saveConcert } from '../planner.js';
import { daysTo, dayWords } from '../core/concert.js';
import { sheet, footer, lean } from '../scraps.js';

export default async function concerts(root, [what]) {
  const list = (await all('concerts').catch(() => [])).sort((a, b) => a.date.localeCompare(b.date));
  const make = async () => { const last = list.at(-1), c = freshConcert(last?.name || `${bandTitle()} plays`); if (last) { c.place = last.place; } await saveConcert(c); if (what === 'new') history.replaceState(null, '', '#/concerts'); location.hash = '#/concert/' + c.id; };
  if (what === 'new') { await make(); return; }
  const ahead = list.filter((c) => daysTo(c.date) >= 0 && !c.done), past = list.filter((c) => !ahead.includes(c)).reverse(), infos = new Map(); for (const c of list) infos.set(c.id, await gather(c));
  const one = (c) => { const g = infos.get(c.id), left = g.todo.filter((x) => !x.ok).length; return h('li', {}, sheet(svg(billOf(g)), { cls: 'pic', tilt: lean(c.id, 1.5), href: '#/concert/' + c.id, 'aria-label': `${c.name}, ${dayWords(c.date)}` }, 'a'), h('p', {}, h('strong', {}, dayWords(c.date)), ahead.includes(c) ? (left ? `, ${plural(left, 'thing')} to do` : ', all ready') : `, ${plural(g.takes.length, 'print')}`)); };
  root.append(h('div', { class: 'concerts brick' }, h('div', { class: 'tune-top' }, h('h1', { 'data-title': 'Concerts' }, ahead.length ? 'Coming up' : 'No concert in the diary yet'), h('p', {}, ahead.length ? 'Open a bill to see what’s left to do.' : 'A concert can be four people and a kettle. Give it a day and the bill draws itself, with your band on it.'), h('div', { class: 'tune-tools' }, button('Plan a concert', make, 'btn big'))),
    ahead.length > 0 && h('ul', { class: 'bills' }, ahead.map(one)), past.length > 0 && [h('h2', {}, 'Already played'), h('ul', { class: 'bills small' }, past.map(one))]), footer());
}
