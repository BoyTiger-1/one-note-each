import { h, button, link, say, svg } from '../ui.js';
import { Frieze } from '../frieze.js';
import { figure, hop } from '../figures.js';
import { footer } from '../scraps.js';
import { playBack } from '../audio.js';
import { eventsOf, tuneById } from '../core/tunes.js';

const run = (ps, d = 0.5) => ps.map((p, i) => ({ t: i * d, d, p, role: 'tune' }));
const L = (href, t) => h('a', { href, rel: 'noreferrer' }, t);
const buns = eventsOf(tuneById('buns'), false), pit = [...new Set(buns.map((e) => e.p))].sort((a, b) => a - b);
const items = [
  { id: 'hocket', title: 'The hiccup', where: 'France and beyond, 13th and 14th centuries', voice: 'voice', bpm: 104, bar: 4, seats: [0, 1], names: ['First singer', 'Second singer'], events: run([69, 67, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 65, 67, 65, 65]), who: (i) => i % 2,
    text: ['Medieval singers split one line between two voices, so that one sounds while the other rests. They called it hoquet, which also meant a hiccup or a sudden interruption.'], src: [L('https://en.wikipedia.org/wiki/Hocket', 'Hocket')] },
  { id: 'siku', title: 'Half a flute each', where: 'The Andes, around Lake Titicaca', voice: 'reed', bpm: 88, bar: 4, seats: [2, 4], names: ['Ira', 'Arka'], events: run([64, 67, 69, 67, 71, 69, 67, 64, 67, 69, 71, 74, 71, 69, 67, 64]), who: (i, e) => ({ 64: 0, 67: 1, 69: 0, 71: 1, 74: 0 })[e.p],
    text: ['The siku is a panpipe in two rows, ira and arka. Neither row has the whole scale. Traditionally two people hold one each and have to answer each other to make a melody.'], src: [L('https://en.wikipedia.org/wiki/Siku_(instrument)', 'Siku')] },
  { id: 'kotekan', title: 'Faster than anyone', where: 'Bali', voice: 'bell', bpm: 126, bar: 4, seats: [5, 1], names: ['Polos', 'Sangsih'], events: run([62, 64, 66, 64, 62, 64, 66, 67, 66, 64, 62, 64, 66, 64, 62, 64, 62, 64, 66, 64, 62, 64, 66, 67, 66, 64, 62, 64, 66, 67, 66, 62], 0.25), who: (i) => i % 2,
    text: ['In gamelan, two players fill each other’s gaps to make a line quicker than one person could play. The parts are called polos and sangsih, and the technique is kotekan. This sketch copies its simplest form, nyog cag, where they strictly alternate.'], src: [L('https://en.wikipedia.org/wiki/Kotekan', 'Kotekan')] },
  { id: 'horns', title: 'One note for life', where: 'Russia, from the 1750s', voice: 'horn', bpm: 92, bar: 4, seats: [3, 7, 6], names: ['Low horn', 'Middle horn', 'High horn'], events: buns, who: (i, e) => pit.indexOf(e.p),
    text: ['Each hunting horn could sound a single pitch, so each player waited for theirs. When a Russian horn band played Birmingham in 1831, a local history remembered “about twenty performers, each blowing only one note on a straight trumpet”.', 'In Russia many of those players were serfs, and nobody asked them. The same music can be made by force or by choice. That’s why every part here can be changed, handed over or left empty by the person playing it.'], src: [L('https://en.wikipedia.org/wiki/Russian_horn_orchestra', 'Russian horn orchestra'), L('https://escholarship.mcgill.ca/downloads/5712mc95z', 'Golovanov’s thesis, McGill')] },
];

export default function roots(root) {
  let back = null, live = null; const frs = []; const stop = () => { back?.stop(); back = null; if (live) { live.btn.textContent = 'Hear it'; live.fr.pos = -1; live.fr.draw(); live = null; } };
  const sect = items.map((it) => {
    const on = it.names.map(() => true), assign = it.events.map((e, i) => it.who(i, e)), players = it.seats.map((seat) => ({ seat, voice: it.voice })), c = h('canvas', { role: 'img', 'aria-label': `${it.names.join(' and ')} sharing one line` });
    const btn = button('Hear it', () => (live?.fr === fr ? stop() : start()), 'btn'); let me;
    const start = async (from = 0) => { stop(); me = live = { fr, btn }; btn.textContent = 'Stop'; const s = 60 / it.bpm, sung = new Set(), b = await playBack(it.events.map((e, i) => ({ at: e.t * s, d: e.d * s, p: e.p, player: assign[i] })).filter((n) => on[n.player]), players, { from, onPos: (t) => { fr.pos = Math.max(0, t / s); it.events.forEach((e, i) => { if (fr.pos >= e.t && !sung.has(i)) { sung.add(i); if (on[assign[i]] && t / s - e.t < 0.6) hop(crew[assign[i]]); } }); fr.draw(); }, onEnd: () => live === me && stop() }); if (live === me) back = b; else b.stop(); };
    const crew = it.names.map((n, k) => svg(figure(it.seats[k], it.voice))), togg = it.names.map((n, k) => h('label', { class: 'duo' }, crew[k], h('input', { type: 'checkbox', checked: true, onChange: (e) => { on[k] = e.target.checked; crew[k].classList.toggle('gone', !on[k]); fr.draw(); if (live?.fr === fr) start(Math.max(0, fr.pos) * 60 / it.bpm); say(`${n} ${on[k] ? 'playing' : 'silent'}`); } }), h('span', {}, n)));
    const sec = h('section', { class: 'root r-' + it.id }, h('div', { class: 'root-text' }, h('h2', {}, it.title), h('p', { class: 'where' }, it.where), it.text.map((t) => h('p', {}, t)), h('p', { class: 'fine' }, 'Read more: ', it.src.map((s, i) => [i ? ', ' : '', s]))), h('div', { class: 'root-pic' }, h('div', { class: 'duos' }, togg), c, h('div', { class: 'acts' }, btn)));
    const fr = new Frieze(c); fr.set({ mode: 'rows', perRow: innerWidth < 700 ? Math.ceil(Math.max(...it.events.map((e) => e.t + e.d)) / it.bar / 2) : 999, tune: { notes: it.events, bar: it.bar, pickup: 0 }, events: it.events, assign, players, fat: it.id === 'kotekan' ? 0.2 : 0.3, look: (i, p) => (on[p] ? { ink: 1 } : { line: 2, dash: true, own: true }) }); frs.push(fr); return sec;
  });
  root.append(h('div', { class: 'roots' }, h('div', { class: 'roots-top' }, h('h1', { 'data-title': 'Where it comes from' }, 'People have been leaving gaps for each other for centuries.'), h('p', { class: 'lede' }, 'The word is hocket. One melody, several people, nobody with the whole thing. Take one player out of these and listen to what’s left. These are short sketches of how each music is shared out, not transcriptions of it.')), sect, h('div', { class: 'next' }, link('#/start', 'Make your own band', 'btn big'))), footer()); return () => { stop(); frs.forEach((f) => f.destroy()); };
}
