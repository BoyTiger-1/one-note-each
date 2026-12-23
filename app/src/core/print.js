// Posters and part sheets, as SVG text. Pure functions, used on screen and on paper.
import { SEATS, GROUND, INK, shapePath, heights, letter } from './shapes.js';
import { barsOf, beatsOf } from './tunes.js';
import { eventsOfTake, countOf } from './take.js';
import { setLines, splitTitle, widthOf } from './type.js';
import { seedOf } from './art.js';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const r = (n) => Math.round(n * 10) / 10;
/** Pale papers. Every ink keeps at least 3.8:1 against each of them (tested). */
export const PAPERS = [GROUND, '#ffdf8c', '#c6e8f8', '#c9ecd3', '#ddd0f8', '#ffd3ad'];
export const paperOf = (tune) => PAPERS[tune.builtin ? ['ode', 'jacques', 'arirang', 'molihua', 'auld', 'korobeiniki', 'scarborough', 'grace', 'twinkle', 'lullaby', 'cucaracha', 'buns'].indexOf(tune.id) % PAPERS.length : seedOf(tune.title) % PAPERS.length] || GROUND;
const BODY = "'Atkinson Hyperlegible Next Variable','Atkinson Hyperlegible Next',sans-serif";

/** Breaks the tune into rows of whole bars. */
export function rowsOf(tune, perRow) {
  const bars = barsOf(tune), rows = []; let cur = null;
  bars.forEach((b, i) => { if (!cur || (cur.n >= perRow && !b.pickup)) { cur = { t: b.t, end: b.t + b.d, n: b.pickup ? 0 : 1, bars: [b] }; rows.push(cur); } else { cur.end = b.t + b.d; if (!b.pickup) cur.n++; cur.bars.push(b); } });
  rows[rows.length - 1].end = Math.max(rows[rows.length - 1].end, Math.min(beatsOf(tune), rows[rows.length - 1].t + perRow * tune.bar));
  return rows;
}

/**
 * The poster. Outlines are where notes were written. Ink is where they were played.
 * The gap between the two is drawn to scale: nothing is moved for looks.
 */
export function poster(take, { width = 1000, height = 1400 } = {}) {
  const ev = eventsOfTake(take), tune = take.tune, M = 64, c = countOf(take), hy = heights(ev);
  const n = barsOf(tune).filter((b) => !b.pickup).length, land = width > height;
  const perRow = n <= 4 ? 2 : land ? (n > 12 ? 8 : 4) : n > 20 ? 6 : 4;
  const rows = rowsOf(tune, perRow), span = Math.max(...rows.map((x) => x.end - x.t));
  const title = tune.title, lines = widthOf(title) > (width > height ? 9 : 6.2) ? splitTitle(title, 2) : [title], accent = /[\u0300-\u036f]/.test(title.normalize('NFD')) ? 20 : 0, set = setLines(lines, { x: M, y: M + accent, width: width - 2 * M, height: width > height ? 170 : 250, fill: INK }), top = M + accent + set.h + 34, foot = 176 + (take.players.length > 4 ? 44 : 0);
  const rh = (height - top - foot - 20) / rows.length, px = (width - 2 * M) / span, spb = 60 / take.bpm, h = Math.min(rh * 0.29, 88), usable = rh * 0.9 - h * (take.low ? 1.9 : 1);
  let holes = '', ink = '';
  rows.forEach((row, k) => {
    const y0 = top + k * rh;
    ev.forEach((e, i) => {
      if (e.t < row.t - 1e-6 || e.t >= row.end - 1e-6) return;
      const p = take.assign[i], seat = p < 0 ? 3 : take.players[p].seat, x = M + (e.t - row.t) * px, w = Math.max(8, Math.min(e.d, row.end - e.t) * px - 5), y = e.role === 'low' ? y0 + usable + h * 1.12 : y0 + hy(e) * usable, hh = e.role === 'low' ? h * 0.66 : h, hit = take.hits[i];
      holes += `<path d="${shapePath(seat, x, y, w, hh)}"${hit ? '' : ' stroke-dasharray="7 6"'}/>`;
      if (hit) ink += `<path d="${shapePath(seat, x + (hit.off / spb) * px, y, w, hh)}" fill="${SEATS[seat].ink}"/>`;
    });
  });
  const reg = (x, y) => `<g transform="translate(${x} ${y})" fill="none" stroke="${INK}" stroke-width="1.4"><circle r="9"/><path d="M-15 0H15M0-15V15"/></g>`;
  const fy = height - foot + 26, cw = (width - 2 * M) / Math.min(4, take.players.length);
  const people = take.players.map((p, i) => `<g transform="translate(${r(M + (i % 4) * cw)} ${fy + Math.floor(i / 4) * 44})"><path d="${shapePath(p.seat, 0, 0, 40, 22)}" fill="${SEATS[p.seat].ink}"/><text x="50" y="18" font-size="22">${esc(p.name)}</text></g>`).join('');
  const line = `${c.sounded} ${c.sounded === 1 ? 'note' : 'notes'} sounded. ${c.silent ? `${c.silent} stayed silent.` : 'None stayed silent.'}`;
  const date = new Date(take.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(`${title}, played by ${take.players.map((p) => p.name).join(', ')}. ${line}`)}"><rect width="${width}" height="${height}" fill="${paperOf(tune)}"/>${reg(28, 28)}${reg(width - 28, 28)}${reg(28, height - 28)}${reg(width - 28, height - 28)}<g fill="${INK}" font-family="${BODY}">${set.svg}<g style="mix-blend-mode:multiply">${ink}</g><g fill="none" stroke="${INK}" stroke-width="1.6">${holes}</g>${people}<text x="${M}" y="${height - 74}" font-size="22" font-weight="700">${esc(line)}</text><text x="${M}" y="${height - 44}" font-size="22">Outlines are where notes were written. Ink is where they were played.</text><text x="${width - M}" y="${height - 74}" font-size="22" text-anchor="end">${esc(date)}</text></g></svg>`;
}

/** One person's sheet: their notes in solid ink, everyone else's as thin outlines. */
export function partSheet(tune, ev, assign, players, who, { width = 1000 } = {}) {
  const M = 10, n = barsOf(tune).filter((b) => !b.pickup).length, rows = rowsOf(tune, n > 12 ? 4 : n <= 4 ? 2 : 4), span = Math.max(...rows.map((x) => x.end - x.t)), rh = 150, h = 30, px = (width - 2 * M) / span, hy = heights(ev), low = ev.some((e) => e.role === 'low'), usable = rh - h * (low ? 2.6 : 1.8);
  let out = '', count = 0;
  rows.forEach((row, k) => {
    const y0 = k * rh + 12;
    for (const b of row.bars) out += `<path d="M${r(M + (b.t - row.t) * px)} ${y0}v${rh - 26}" stroke="${INK}" stroke-width="1" opacity=".35"/>`;
    ev.forEach((e, i) => {
      if (e.t < row.t - 1e-6 || e.t >= row.end - 1e-6) return;
      const p = assign[i], mine = p === who, seat = p < 0 ? 3 : players[p].seat, x = M + (e.t - row.t) * px + 2, w = Math.max(8, Math.min(e.d, row.end - e.t) * px - 5), y = e.role === 'low' ? y0 + usable + h * 1.1 : y0 + hy(e) * usable, hh = e.role === 'low' ? h * 0.7 : h;
      out += `<path d="${shapePath(seat, x, y, w, hh)}" fill="${mine ? SEATS[seat].ink : 'none'}" stroke="${mine ? 'none' : INK}" stroke-width="1" ${mine ? '' : 'opacity=".5"'}/>`;
      if (mine) { count++; out += `<text x="${r(x + 5)}" y="${r(y - 5)}" font-size="19" font-family="${BODY}" fill="${INK}">${count}</text>`; }
    });
  });
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${rows.length * rh}" role="img" aria-label="${esc(`${players[who].name} plays ${count} notes, shape ${SEATS[players[who].seat].shape}, letter ${letter(players[who].seat)}`)}">${out}</svg>`, count };
}

/** The part in words, for a screen reader or for reading aloud. */
export function partWords(tune, ev, assign, who) {
  const bars = barsOf(tune); let k = 0; const out = [];
  bars.forEach((b) => { if (!b.pickup) k++; const mine = ev.map((e, i) => [e, i]).filter(([e, i]) => assign[i] === who && e.t >= b.t - 1e-6 && e.t < b.t + b.d - 1e-6).map(([e]) => { const beat = e.t - b.t; const whole = Math.floor(beat + 1e-6) + 1, half = beat - Math.floor(beat + 1e-6); return `beat ${whole}${half > 0.6 ? ' and three quarters' : half > 0.4 ? ' and a half' : half > 0.1 ? ' and a quarter' : ''}${e.role === 'low' ? ' (low note)' : ''}`; }); if (mine.length) out.push(`${b.pickup ? 'Before bar 1' : `Bar ${k}`}: ${mine.join(', ')}`); });
  return out;
}
