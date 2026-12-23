import { h, fill, link, button, svg, save, slug, toast, plural } from '../ui.js';
import { get, put, del } from '../store.js';
import { poster } from '../core/print.js';
import { timesOf, countOf, toPlain, encode } from '../core/take.js';
import { writeMidi } from '../core/midi.js';
import { playBack, makeWav } from '../audio.js';
import { SEATS } from '../core/shapes.js';
import { big } from './band.js';
import { qr, here } from './parts.js';
import { footer } from '../scraps.js';
import displayFont from '@fontsource/bowlby-one/files/bowlby-one-latin-400-normal.woff2?url';
import bodyFont from '@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2?url';

const b64 = async (u) => { const b = new Uint8Array(await (await fetch(u)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
/** The file carries its own fonts, so it looks the same on any computer. */
async function withFonts(s) { const [a, b] = await Promise.all([b64(displayFont), b64(bodyFont)]); return s.replace('<rect', `<style>@font-face{font-family:'Bowlby One';font-weight:400;src:url(data:font/woff2;base64,${a})}@font-face{font-family:'Atkinson Hyperlegible Next Variable';font-weight:200 800;src:url(data:font/woff2;base64,${b})}</style><rect`); }

export default async function takePage(root, [id]) {
  let take = await get('takes', id).catch(() => null); if (!take) { const t = JSON.parse(sessionStorage.getItem('take') || 'null'); if (t?.id === id) take = t; }
  if (!take) throw new Error('This print isn’t on this device. It may have been deleted, or made in another browser.');
  view(root, take, { mine: true }); return () => root._stop?.();
}

export function view(root, take, { mine = false } = {}) {
  let back = null, out = new Set(), tall = innerWidth < innerHeight || innerWidth < 1000 ? true : false; const c = countOf(take), sheet = h('div', { class: 'print sheet pic', style: '--tilt:-.7deg' });
  const size = () => (tall ? { width: 1000, height: 1400 } : { width: 1400, height: 1120 });
  const draw = () => sheet.replaceChildren(svg(poster(take, size()))); draw();
  const stop = () => { back?.stop(); back = null; hear.textContent = 'Hear it'; sheet.classList.remove('playing'); }; root._stop = stop;
  const hear = button('Hear it', async () => { if (back) return stop(); hear.textContent = 'Stop'; const line = h('div', { class: 'playline' }); void line; back = await playBack(timesOf(take).filter((n) => !out.has(n.player)), take.players, { onEnd: stop }); }, 'btn');
  const empty = c.empty, liveOff = take.hits.map((x) => x && !x.auto && x.off).filter((x) => typeof x === 'number'), typical = liveOff.length ? [...liveOff].map(Math.abs).sort((a, b) => a - b)[liveOff.length >> 1] : null;
  const name = slug(take.tune.title);
  const passing = h('div', { class: 'passing' });
  async function share() { const u = `${here()}#/pass/${await encode(toPlain(take))}`; const box = h('input', { type: 'text', readOnly: true, value: u, 'aria-label': 'Link', onFocus: (e) => e.target.select() }); fill(passing, h('h2', {}, empty.length ? 'Pass it on' : 'Send a copy'), h('p', { class: 'lede' }, empty.length ? `The link holds the whole performance so far. Whoever opens it can sit in ${empty.length === 1 ? 'the empty chair' : 'an empty chair'} and play along with you.` : 'The link holds the whole performance. Nothing is uploaded.'), box, h('div', { class: 'acts' }, button('Copy the link', async () => { try { await navigator.clipboard.writeText(u); toast('Copied.'); } catch { box.focus(); box.select(); toast('Press Ctrl or Cmd and C to copy it.'); } }, 'btn'), navigator.share && button('Share', () => navigator.share({ title: take.tune.title, url: u }).catch(() => {}), 'btn plain')), h('p', { class: 'fine' }, `Anyone with the link can see the names on this print: ${take.players.map((p) => p.name).join(', ')}.${take.players.some((p) => p.voice === 'own') ? ' Recorded sounds stay here, so a plain voice takes their place.' : ''}`), u.length < 2200 && h('div', { class: 'qrs' }, h('div', {}, qr(u)))); passing.querySelector('h2').tabIndex = -1; passing.querySelector('h2').focus(); }
  const png = async () => { const s = await withFonts(poster(take, size())), u = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })), im = new Image(); im.src = u; await im.decode(); const z = size(), cv = h('canvas'); cv.width = z.width * 2; cv.height = z.height * 2; await new Promise((r) => setTimeout(r, 120)); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u); cv.toBlob((b) => save(name + '.png', b)); };
  const title = empty.length ? `${plural(empty.length, 'chair')} still empty` : c.silent ? `${plural(c.silent, 'note')} stayed silent` : c.live < c.sounded ? 'No holes left' : 'Everybody was there';
  const facts = [`${plural(c.sounded, 'note')} sounded${c.live < c.sounded ? `, ${c.live} of them played by people` : ''}.`, typical !== null && !take.waits && `Half of them landed within ${typical.toFixed(2)} seconds of the outline.`, take.waits && 'The tune waited for everyone, so a note can’t be late. It can only be early.'].filter(Boolean).join(' ');
  const note = mine && h('label', { class: 'field' }, h('span', {}, 'Write on the back'), h('textarea', { rows: 2, maxLength: 300, value: take.note || '', placeholder: 'Who was here, what was funny', onChange: async (e) => { take.note = e.target.value.trim(); await put('takes', take); toast('Saved with the print.'); } }));
  root.append(h('div', { class: 'take brick' }, sheet, h('div', { class: 'take-side' }, h('h1', { 'data-title': take.tune.title }, title), h('p', { class: 'lede' }, facts), h('div', { class: 'acts' }, hear, button(empty.length ? 'Pass it on' : 'Send a copy', share, 'btn plain')),
    h('fieldset', { class: 'without' }, h('legend', {}, 'Hear it without somebody'), take.players.map((p, k) => h('label', {}, h('input', { type: 'checkbox', checked: true, onChange: (e) => { if (e.target.checked) out.delete(k); else out.add(k); sheet.querySelectorAll('g[style] path').forEach((x) => { x.style.opacity = [...out].some((o) => x.getAttribute('fill') === SEATS[take.players[o].seat].ink) ? 0 : 1; }); if (back) { stop(); hear.click(); } } }), big(p.seat, 60, 32), h('span', {}, p.name)))),
    passing, note,
    h('div', { class: 'files' }, h('p', {}, h('strong', {}, 'Keep it')), h('div', { class: 'acts' }, button('Picture', () => png().catch(() => toast('The picture could not be made. Try the drawing file.')), 'btn plain'), button('Drawing (SVG)', async () => save(name + '.svg', await withFonts(poster(take, size())), 'image/svg+xml'), 'btn plain'), button('Sound', async (e) => { const b = e.currentTarget; b.textContent = 'Mixing'; await new Promise((r) => setTimeout(r, 40)); save(name + '.wav', makeWav(timesOf(take).filter((n) => !out.has(n.player)), take.players), 'audio/wav'); b.textContent = 'Sound'; }, 'btn plain'), button('MIDI', () => save(name + '.mid', writeMidi(timesOf(take), take.players, take.tune.title), 'audio/midi'), 'btn plain'), button('Print', () => print(), 'btn plain')), button(tall ? 'Turn the paper sideways' : 'Turn the paper upright', (e) => { tall = !tall; e.currentTarget.textContent = tall ? 'Turn the paper sideways' : 'Turn the paper upright'; draw(); }, 'text')),
    h('div', { class: 'files' }, link('#/tune', 'Choose another tune'), c.silent > 0 && mine && link('#/practise', 'Practise the quiet bit'), take.concertId && link('#/concert/' + take.concertId, 'Back to the concert'), mine && button('Delete this print', async () => { await del('takes', take.id); location.hash = '#/shelf'; toast('The print is off the wall.', async () => { await put('takes', take); location.hash = '#/take/' + take.id; }); }, 'text')))), footer());
}
