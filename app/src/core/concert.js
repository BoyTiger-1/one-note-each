// Planning: dates, running order, calendar file, what still needs doing. Pure functions.
import { beatsOf } from './tunes.js';
import { esc, setLines, splitTitle } from './type.js';
import { C } from './art.js';
const p2 = (n) => String(n).padStart(2, '0');
/** Local time as "2027-01-07T14:00": a wall-clock time, so it stays put across time zones. */
export const stamp = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
export const readStamp = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/.exec(s || ''); if (!m) return null; const d = new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]); return d.getMonth() === m[2] - 1 ? d : null; };
export const weekLater = (s, n = 1) => { const d = readStamp(s); d.setDate(d.getDate() + 7 * n); return stamp(d); };
export const daysTo = (s, now = new Date()) => { const d = readStamp(s), a = new Date(d.getFullYear(), d.getMonth(), d.getDate()), b = new Date(now.getFullYear(), now.getMonth(), now.getDate()); return Math.round((a - b) / 864e5); };
export const dayWords = (s, now) => { const n = daysTo(s, now); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 1 ? `in ${n} days` : `${-n} days ago`; };
export const longDate = (s) => readStamp(s).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
export const clock = (s) => readStamp(s).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' });

/** Minutes for a running order: the music itself, plus a changeover each. */
export const CHANGE = 90;
export const minutesOf = (items) => Math.max(1, Math.round(items.reduce((a, x) => a + (beatsOf(x.tune) * 60) / x.bpm + CHANGE, 0) / 60));

const safe = (s) => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
/** Folds at 75 octets without cutting a character in half. */
export const foldLine = (l) => { const out = []; let cur = '', n = 0; for (const c of l) { const b = new TextEncoder().encode(c).length; if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; } cur += c; n += b; } out.push(cur); return out.join('\r\n '); };
export function calendar(c, { titles = [], minutes = 30, now = new Date() } = {}) {
  const d = readStamp(c.date), t = (x) => stamp(x).replace(/[-:]/g, '') + '00', end = new Date(+d + minutes * 6e4), u = now.toISOString().replace(/[-:]|\.\d+/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//One Note Each//EN', 'BEGIN:VEVENT', `UID:${c.id}@one-note-each`, `DTSTAMP:${u}`, `DTSTART:${t(d)}`, `DTEND:${t(end)}`, c.weekly && 'RRULE:FREQ=WEEKLY', `SUMMARY:${safe(c.name)}`, c.place && `LOCATION:${safe(c.place)}`, titles.length && `DESCRIPTION:${safe(titles.map((x, i) => `${i + 1}. ${x}`).join('\n'))}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${safe(c.name)}`, 'TRIGGER:-PT1H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).map(foldLine).join('\r\n') + '\r\n';
}

/** What still needs doing before people arrive. facts are gathered by the page. */
export function toDo({ band, here, items }) {
  const out = [], add = (ok, text, href, act) => out.push({ ok, text, href, act });
  add(items.length > 0, items.length ? `${items.length} ${items.length === 1 ? 'tune' : 'tunes'} chosen` : 'Choose the first tune', '#tunes', 'Choose');
  const live = here.filter((p) => p.kind === 'here'), same = new Map(); let clash = null;
  for (const p of live) { if (['key', 'pad'].includes(p.input?.type)) { const k = JSON.stringify(p.input); if (same.has(k)) clash = [same.get(k), p]; same.set(k, p); } }
  add(live.length > 0, live.length ? `${live.length} ${live.length === 1 ? 'person' : 'people'} playing` : 'Nobody is playing yet', '#/band', 'Open the band');
  if (clash) add(false, 'Two people share the same button', '#/band', 'Fix it');
  const untried = live.filter((p) => !p.tried); add(!untried.length && live.length > 0, untried.length ? `${untried.length} ${untried.length === 1 ? 'person hasn’t' : 'people haven’t'} tried their pace` : 'Everyone’s pace is set', untried.length ? `#/tryout/${here.indexOf(untried[0])}` : '#/band', 'Find their pace');
  const holes = items.filter((x) => x.missing > 0); if (items.length) add(!holes.length, holes.length ? `${holes[0].tune.title} has notes nobody can reach` : 'Every note has somebody', '#tunes', 'See the tune');
  const fresh = items.filter((x) => !x.played); if (items.length) add(!fresh.length, fresh.length ? `${fresh.length} ${fresh.length === 1 ? 'tune' : 'tunes'} not played through yet` : 'Every tune has been played through', '#/practise', 'Practise');
  void band; return out;
}
/** The one thing to do next, for somebody coming back. */
export function nextUp({ concerts, takes, now = new Date() }) {
  const by = [...concerts].sort((a, b) => a.date.localeCompare(b.date)), ahead = by.filter((c) => daysTo(c.date, now) >= 0 && !c.done), past = by.filter((c) => (daysTo(c.date, now) < 0 || c.done) && !c.note && daysTo(c.date, now) > -15);
  const today = ahead.find((c) => daysTo(c.date, now) === 0); if (today) return { kind: 'today', concert: today };
  if (past.length) return { kind: 'after', concert: past.at(-1), ahead: ahead[0] };
  if (ahead.length) return { kind: 'ahead', concert: ahead[0] };
  return { kind: takes.length ? 'plan' : 'first' };
}

/** The bill: what goes up on the wall before the day. figures: svg strings with a 200 x 226 view box. */
export function bill(c, { titles = [], figures = [], names = [] } = {}) {
  const W = 800, H = 1120, M = 48, d = longDate(c.date), lines = splitTitle(c.name || 'One Note Each', 3), T = setLines(lines, { x: M, y: 86, width: W - 2 * M, height: 300, fill: C.red }), y1 = 86 + T.h + 34, n = Math.max(1, figures.length), per = n > 5 ? Math.ceil(n / 2) : n, rows = Math.ceil(n / per), fw = Math.min((W - 60) / per, rows > 1 ? 178 : 250), fh = fw * 1.13, floor = y1 + rows * fh * (rows > 1 ? 0.9 : 1);
  const figs = figures.map((f, i) => { const row = Math.floor(i / per), inRow = Math.min(per, n - row * per), x = W / 2 - (inRow * fw) / 2 + (i % per) * fw, y = y1 + row * fh * 0.9; return f.replace('<svg ', `<svg x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${fw.toFixed(1)}" height="${fh.toFixed(1)}" `); }).join('');
  const body = "font-family=\"'Atkinson Hyperlegible Next Variable',sans-serif\"", ty = floor + 62, list = titles.slice(0, 6), step = Math.min(44, (H - 210 - ty) / Math.max(1, list.length)), date = setLines([d], { x: M, y: H - 158, width: W - 2 * M, height: 74, fill: C.ink });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Bill for ${c.name}, ${d} at ${clock(c.date)}${c.place ? `, ${c.place}` : ''}. ${titles.join(', ')}. ${names.join(', ')}`)}"><rect width="${W}" height="${H}" fill="${C.butter}"/><rect y="${floor - 14}" width="${W}" height="${H - floor + 14}" fill="${C.pink}"/><path d="M0 ${floor - 14}H${W}" stroke="${C.ink}" stroke-width="7"/><text x="${M}" y="58" ${body} font-size="25" font-weight="700" fill="${C.ink}">One tune, one note each</text><text x="${W - M}" y="58" ${body} font-size="25" font-weight="700" text-anchor="end" fill="${C.ink}">${esc(names.length ? `${names.length} players` : '')}</text>${T.svg}${figs}<g ${body} fill="${C.ink}" font-size="${Math.min(32, step * 0.78).toFixed(1)}" font-weight="600">${list.map((t, i) => `<text x="${M}" y="${(ty + i * step).toFixed(1)}">${esc(t.length > 38 ? t.slice(0, 37) + '…' : t)}</text>`).join('')}${titles.length > 6 ? `<text x="${W - M}" y="${ty}" text-anchor="end">and ${titles.length - 6} more</text>` : ''}</g>${date.svg}<text x="${M}" y="${H - 38}" ${body} font-size="34" font-weight="700" fill="${C.ink}">${esc(`${clock(c.date)}${c.place ? `, ${c.place}` : ''}`)}</text></svg>`;
}
