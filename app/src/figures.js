// The band, drawn. A body is a seat's shape; what they hold is the sound they chose.
import { SEATS, INK, shapePath } from './core/shapes.js';
let uid = 0;
const EYES = [[100, 92], [100, 104], [66, 122], [100, 88], [100, 66], [100, 92], [100, 118], [100, 92]], LEGS = [[76, 124], [70, 130], [52, 108], [62, 138], [46, 154], [82, 118], [60, 140], [80, 120]];
const Y = '#fff6f0', S = `stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
const HOLD = {
  horn: (x, y) => `<g class="inst"><path d="M${x + 12} ${y + 24}H158" ${S} stroke-width="9" fill="none"/><path d="M154 ${y + 16}Q178 ${y + 14} 194 ${y - 14}V${y + 62}Q178 ${y + 34} 154 ${y + 32}Z" fill="${Y}" ${S}/></g><path d="M150 132Q164 ${y + 60} 146 ${y + 30}" ${S} stroke-width="8" fill="none"/>`,
  bell: () => `<path d="M158 124Q184 116 178 74" ${S} stroke-width="8" fill="none"/><g class="inst swing"><path d="M178 80V58" ${S} stroke-width="9"/><path d="M156 58Q162 48 163 30Q164 12 178 12T193 30Q194 48 200 58Z" fill="${Y}" ${S}/><circle cx="178" cy="63" r="6" fill="${INK}"/></g>`,
  string: () => `<g class="inst"><path d="M112 150L186 92" ${S} stroke-width="8"/><ellipse cx="116" cy="148" rx="26" ry="19" transform="rotate(-38 116 148)" fill="${Y}" ${S}/><circle cx="116" cy="148" r="5" fill="${INK}"/></g><path class="bow" d="M84 122L160 172" ${S} stroke-width="4"/>`,
  voice: () => `<path d="M34 118Q10 108 8 82M166 118Q190 108 192 82" ${S} stroke-width="8" fill="none"/>`,
  reed: (x, y) => `<g class="inst">${[0, 1, 2, 3, 4].map((k) => `<rect x="${x - 34 + k * 14}" y="${y + 22}" width="13" height="${56 - k * 8}" rx="4" fill="${Y}" ${S} stroke-width="4"/>`).join('')}</g><path d="M36 ${y + 66}Q44 ${y + 92} 66 ${y + 62}M164 ${y + 60}Q158 ${y + 88} ${x + 36} ${y + 44}" ${S} stroke-width="8" fill="none"/>`,
  wood: () => `<rect x="126" y="140" width="66" height="26" rx="8" fill="${Y}" ${S}/><path d="M138 153H180" ${S} stroke-width="4"/><g class="inst swing"><path d="M152 118L186 92" ${S} stroke-width="6"/><circle cx="188" cy="90" r="10" fill="#c3122f" ${S} stroke-width="4"/></g>`,
  own: () => `<path d="M160 126Q180 122 172 96" ${S} stroke-width="8" fill="none"/><g class="inst"><path d="M172 100V74" ${S} stroke-width="9"/><circle cx="172" cy="60" r="16" fill="${Y}" ${S}/><path d="M160 56H184M160 65H184" ${S} stroke-width="3"/></g>`,
};
/** mode: 'full' | 'ghost' (outline only) | 'gauge' (fills from the feet as the note comes near). */
export function figure(seat, voice = 'horn', { mode = 'full', label = '' } = {}) {
  seat %= 8; const id = 'f' + ++uid, d = shapePath(seat, 30, 36, 140, 124), ink = SEATS[seat].ink, [ex, ey] = EYES[seat], [l1, l2] = LEGS[seat], pale = mode !== 'full';
  const leg = (x, s) => `<path d="M${x} 150V214" stroke="${INK}" stroke-width="10"/><path d="M${x - 6} 222Q${x - 6} 208 ${x + 4} 208Q${x + 22 * s} 208 ${x + 22 * s} 222Z" fill="${INK}"/>`;
  const eye = (x) => `<ellipse cx="${x}" cy="${ey}" rx="13" ry="16" fill="#fff" ${pale ? `stroke="${INK}" stroke-width="3"` : ''}/><circle class="pupil" cx="${x + 2}" cy="${ey + 2}" r="6.5" fill="${INK}"/>`;
  return `<svg class="fig ${mode}" viewBox="0 0 200 226" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><defs><clipPath id="${id}"><path d="${d}"/></clipPath><pattern id="${id}p" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="4.5" cy="4.5" r="2.5" fill="${INK}"/></pattern><linearGradient id="${id}g" x1="0" x2="1" y1="0" y2=".7"><stop offset=".5" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="226"><rect width="200" height="226" fill="url(#${id}g)"/></mask></defs>
<g class="legs">${leg(l1, 1)}${leg(l2, 1)}</g><g class="body"><path d="${d}" fill="${pale ? '#fff6f0' : ink}"/>${mode === 'gauge' ? `<g clip-path="url(#${id})"><rect class="fill" x="20" y="160" width="160" height="0" fill="${ink}"/></g>` : ''}${pale ? `<path class="edge" d="${d}" fill="none" stroke="${ink}" stroke-width="7" stroke-linejoin="round"/>` : `<g mask="url(#${id}m)"><path d="${d}" fill="url(#${id}p)" opacity=".5"/></g>`}
${eye(ex - 19)}${eye(ex + 19)}<ellipse class="mouth" cx="${ex}" cy="${ey + 25}" rx="8" ry="4.5" fill="${pale ? INK : '#fff'}"/>${(HOLD[voice] || HOLD.horn)(ex, ey)}</g></svg>`;
}
/** Sets how full a gauge figure is, 0 to 1. */
export const pour = (el, v) => { const r = el.querySelector('.fill'); if (r) { const h = 124 * Math.max(0, Math.min(1, v)); r.setAttribute('height', h); r.setAttribute('y', 160 - h); } };
/** Turns every pair of eyes in `els` towards a point on screen. */
export function lookAt(els, x, y) { for (const e of els) { const b = e.getBoundingClientRect(), dx = x - (b.left + b.width / 2), dy = y - (b.top + b.height * 0.42), l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 160); e.style.setProperty('--lx', `${((dx / l) * 6 * k).toFixed(1)}px`); e.style.setProperty('--ly', `${((dy / l) * 7 * k).toFixed(1)}px`); } }
export const hop = (e) => { if (!e) return; e.classList.remove('hop'); void e.getBoundingClientRect(); e.classList.add('hop'); };
