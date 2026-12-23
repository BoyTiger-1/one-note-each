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
  const c0 = ahead[0], g0 = c0 && infos.get(c0.id), left0 = c0 ? g0.todo.filter((x) => !x.ok) : [], feature = c0 && h('div', { class: 'feature' }, sheet(svg(billOf(g0)), { cls: 'pic', tilt: -1.3, href: '#/concert/' + c0.id, 'aria-label': `${c0.name}, ${dayWords(c0.date)}` }, 'a'),
    sheet([h('h2', {}, `${c0.name} is ${dayWords(c0.date)}`), h('p', { class: 'lede' }, left0.length ? `${plural(left0.length, 'thing')} left to do.` : 'Everything is ready.'), h('ul', { class: 'todo' }, g0.todo.map((x) => h('li', { class: x.ok ? 'ok' : '' }, x.ok ? h('span', {}, x.text) : link(x.href === '#tunes' ? '#/concert/' + c0.id : x.href, x.text)))), h('div', { class: 'acts' }, link('#/concert/' + c0.id, 'Open the concert', 'btn big'))], { cls: 'note taped', tilt: 0.7 }));
  root.append(h('div', { class: 'concerts brick' }, h('div', { class: 'tune-top' }, h('h1', { 'data-title': 'Concerts' }, ahead.length ? 'Coming up' : 'No concert in the diary yet'), h('p', {}, ahead.length ? null : 'A concert can be four people and a kettle. Give it a day and the bill draws itself, with your band on it.'), h('div', { class: 'tune-tools' }, button('Plan a concert', make, 'btn big'))),
    feature, ahead.length > 1 && h('ul', { class: 'bills' }, ahead.slice(1).map(one)), past.length > 0 && [h('h2', {}, 'Already played'), h('ul', { class: 'bills small' }, past.map(one))]), footer());
}
