// Small pieces of paper used on several pages.
import { h, svg, link } from './ui.js';
import { tunePoster, seedOf } from './core/art.js';
import { poster } from './core/print.js';
import { setLines } from './core/type.js';
export const lean = (s, most = 2.2) => (((seedOf(s) % 100) / 50 - 1) * most).toFixed(2);
/** A sheet pasted on the wall, a little crooked. */
export const sheet = (inner, { cls = '', tilt = 0, ...props } = {}, tag = 'div') => h(tag, { class: 'sheet ' + cls, style: `--tilt:${tilt}deg`, ...props }, inner);
export const tuneSheet = (t, o = {}) => sheet(svg(tunePoster(t, { label: false })), { cls: 'pic', tilt: lean(t.id), ...o });
export const printSheet = (t, o = {}, size) => sheet(svg(poster(t, size)), { cls: 'pic', tilt: lean(t.id, 1.6), ...o });
/** A heading in wood type. The words stay real text for everyone who isn't looking. */
export function woodType(lines, { width = 900, fill = '#24122b', height, cls = '' } = {}) { const t = setLines(lines, { width, height, fill, y: 0 }); return svg(`<svg class="wood ${cls}" viewBox="0 0 ${width} ${Math.ceil(t.h + 4)}" aria-hidden="true">${t.svg}</svg>`); }
export const footer = () => h('footer', { class: 'foot' }, link('#/', 'One Note Each'), link('#/start', 'Start a new band'), link('#/roots', 'Where it comes from'), link('#/how', 'How it works'));
