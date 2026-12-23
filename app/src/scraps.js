// Small pieces of paper used on several pages.
import { h, svg, link } from './ui.js';
import { tunePoster, seedOf } from './core/art.js';
import { setLines } from './core/type.js';
export const lean = (s, most = 2.2) => (((seedOf(s) % 100) / 50 - 1) * most).toFixed(2);
/** A picture whose link or button already says what it is. */
export const mute = (e) => { e.removeAttribute('role'); e.removeAttribute('aria-label'); e.setAttribute('aria-hidden', 'true'); return e; };
/** A sheet pasted on the wall, a little crooked. */
export const sheet = (inner, { cls = '', tilt = 0, ...props } = {}, tag = 'div') => { const name = props['aria-label']; if (name && inner instanceof Element) { delete props['aria-label']; mute(inner); inner = [inner, h('span', { class: 'sr' }, name)]; } return h(tag, { class: 'sheet ' + cls, style: `--tilt:${tilt}deg`, ...props }, inner); };
export const tuneSheet = (t, o = {}) => sheet(svg(tunePoster(t, { label: false })), { cls: 'pic', tilt: lean(t.id), ...o });
/** A heading in wood type. The words stay real text for everyone who isn't looking. */
export function woodType(lines, { width = 900, fill = '#24122b', height, cls = '' } = {}) { const t = setLines(lines, { width, height, fill, y: 0 }); return svg(`<svg class="wood ${cls}" viewBox="0 0 ${width} ${Math.ceil(t.h + 4)}" aria-hidden="true">${t.svg}</svg>`); }
export const footer = () => h('footer', { class: 'foot' }, link('#/', 'One Note Each'), link('#/start', 'Start a new band'), link('#/roots', 'Where it comes from'), link('#/how', 'How it works'));
