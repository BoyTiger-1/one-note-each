// Tunes and a small reader for the LilyPond subset they are written in.
const STEP = { c: 0, d: 1, e: 2, f: 3, g: 4, a: 5, b: 6 };
const SEMI = [0, 2, 4, 5, 7, 9, 11];
const ACC = { '': 0, is: 1, es: -1, s: -1, isis: 2, eses: -2 };

/** Reads LilyPond "relative" music. Returns [{t, d, p}] in quarter notes and MIDI pitch. */
export function readRelative(src, startMidi = 60) {
  let abs = Math.floor(startMidi / 12) * 7 + SEMI.indexOf(startMidi % 12);
  let dur = 1, t = 0, tie = false;
  const out = [];
  const clean = src.replace(/%[^\n]*/g, ' ').replace(/[()|[\]]/g, ' ');
  const re = /([a-gr])(isis|eses|is|es|s)?([',]*)(\d+)?(\.*)\s*(~)?/y;
  let i = 0;
  while (i < clean.length) {
    if (/\s/.test(clean[i])) { i++; continue; }
    re.lastIndex = i;
    const m = re.exec(clean);
    if (!m) throw new Error(`Cannot read music near "${clean.slice(i, i + 12)}"`);
    i = re.lastIndex;
    if (m[4]) { dur = 4 / Number(m[4]); let add = dur / 2; for (const _ of m[5]) { dur += add; add /= 2; } }
    if (m[1] !== 'r') {
      let step = STEP[m[1]] + 7 * Math.floor(abs / 7);
      while (step - abs > 3) step -= 7;
      while (abs - step > 3) step += 7;
      for (const c of m[3]) step += c === "'" ? 7 : -7;
      abs = step;
      const p = Math.floor(step / 7) * 12 + SEMI[((step % 7) + 7) % 7] + ACC[m[2] || ''];
      const last = out[out.length - 1];
      if (tie && last && last.p === p) last.d += dur; else out.push({ t, d: dur, p });
    }
    tie = !!m[6];
    t += dur;
  }
  return out;
}

const W = 'https://en.wikipedia.org/wiki/';
// tonic: pitch class. low: 'chords' adds a simple bass, 'drone' keeps to the tonic and fifth.
const RAW = [
  { id: 'ode', title: 'Ode to Joy', from: 'Ludwig van Beethoven, 1824', bar: 4, pickup: 0, bpm: 104, tonic: 7, minor: false, low: 'chords', src: W + 'Ode_to_Joy',
    ly: `b' b c d | d c b a | g g a b | b4. a8 a2 | b4 b c d | d c b a | g g a b | a4. g8 g2 | a4 a b g | a b8[c] b4 g | a b8[c] b4 a | g a d, b'~ | b b c d | d c b a | g g a b | a4. g8 g2` },
  { id: 'jacques', title: 'Frère Jacques', from: 'French round', bar: 4, pickup: 0, bpm: 108, tonic: 5, minor: false, low: 'drone', src: W + 'Fr%C3%A8re_Jacques',
    ly: `f4 g a f | f g a f | a bes c2 | a4 bes c2 | c8 d c bes a4 f | c'8 d c bes a4 f | f c f2 | f4 c f2` },
  { id: 'arirang', title: 'Arirang', from: 'Korean folk song', bar: 4.5, pickup: 0, bpm: 120, tonic: 5, minor: false, low: 'drone', src: W + 'Arirang',
    ly: `c4. ~ c4 d8 c4 ( d8 ) | f4. ~ f4 g8 f4 ( g8 ) | a4. g8( a g) f4 ( d8 ) | c4. ~ ( c4 d8 c d ) r8 | f4. ~ f4 g8 f4 ( g8 ) | a4 ( g8 ) f4 ( d8 ) c4 ( d8 ) | f4. ~ f4 g8 f4.| f4. ~ f4. r4. | c'4. ~ c c | c4. a4. g4. | a4. g4 a8 f4 ( d8 ) | c4. ~ ( c4 d8 c d ) r8 | f4. ~ f4 g8 f4 ( g8 ) | a4 ( g8 ) f4 ( d8 ) c4 ( d8 ) | f4. ~ f4 g8 f4.| f4. ~ f4. r4.` },
  { id: 'molihua', title: 'Mo Li Hua', sub: 'Jasmine Flower', from: 'Chinese folk song', bar: 4, pickup: 0, bpm: 96, tonic: 0, minor: false, low: 'drone', src: W + 'Mo_Li_Hua',
    ly: `e4 e8 g a( c) c a | g4 g8( a) g4 r | g g g e8( g) | a4 a g2 | e4 d8( e) g4 e8( d) | c4 c8( d) c2 | e8( d) c( e) d4. e8 | g4 a8( c) g2 | d4 e8( g) d( e) c( a) | g2 a4 c | d4. e8 c( d) c( a) | g2 r` },
  { id: 'auld', title: 'Auld Lang Syne', from: 'Scottish folk melody', bar: 4, pickup: 1, bpm: 92, tonic: 5, minor: false, low: 'chords', src: W + 'Auld_Lang_Syne',
    ly: `c4 | f4. f8 f4 a4 | g4. f8 g4 a4 | f4. f8 a4 c4 | d2. d4 | c4. a8 a4 f4 | g4. f8 g4 a4 | f4.( d8) d4( c4) | f2. d'4 | c4.( a8) a4( f4) | g4. f8 g4 d'4 | c4.( a8) a4( c4) | d2. d4 | c4. a8 a4 f4 | g4. f8 g4 a4 | f4.( d8) d4( c4) | f2.` },
  { id: 'korobeiniki', title: 'Korobeiniki', sub: 'The Peddlers', from: 'Russian folk song, words 1861', bar: 4, pickup: 0, bpm: 112, tonic: 9, minor: true, low: 'chords', start: 69, src: W + 'Korobeiniki',
    ly: `e4. gis8 b4 gis8 e8 | a4. c8 e4 d8 c8 | b4. c8 d4 e4 | c4 a4 a2 | f'4. g8 a4 g8 f8 | e4. f8 e4 d8 c8 | b4. c8 d4 e4 | c4 a4 a2` },
  { id: 'scarborough', title: 'Scarborough Fair', from: 'Yorkshire version printed by Frank Kidson, 1891', bar: 3, pickup: 1, bpm: 112, tonic: 7, minor: false, low: 'chords', src: W + 'Scarborough_Fair_(ballad)',
    ly: `d4 | g g g | a b c | d2 d4 | a2. | b4 b b | c (b) a | g g e | d2 d4 | g2 g4 | a b c | d d d | a2 b4 | c2 c4 | c (b) a | d, g g | g2` },
  { id: 'grace', title: 'Amazing Grace', from: 'American hymn tune “New Britain”', bar: 3, pickup: 1, bpm: 84, tonic: 7, minor: false, low: 'chords', src: W + 'Amazing_Grace',
    ly: `d4 | g2 b8( g8) | b2 a4 | g2 e4 | d2 d4 | g2 b8( g8) | b2 a4 | d2 b4 | d4.( b8) d8( b8) | g2 d4 | e4.( g8 ) g8( e8) | d2 d4 | g2 b8( g8) | b2 a4 | g2.` },
  { id: 'twinkle', title: 'Twinkle, Twinkle', from: 'French melody, 18th century', bar: 4, pickup: 0, bpm: 100, tonic: 0, minor: false, low: 'chords', src: W + 'Twinkle,_Twinkle,_Little_Star',
    ly: `c4 c4 g'4 g4 a4 a4 g2 | f4 f4 e4 e4 d4 d4 c2 | g'4 g4 f4 f4 e4 e4 d2 | g4 g4 f4 f4 e4 e4 d2 | c4 c4 g'4 g4 a4 a4 g2 | f4 f4 e4 e4 d4 d4 c2` },
  { id: 'lullaby', title: 'Brahms’s Lullaby', from: 'Johannes Brahms, 1868', bar: 3, pickup: 1, bpm: 80, tonic: 3, minor: false, low: 'chords', start: 67, src: W + 'Wiegenlied_(Brahms)',
    ly: `g8 g | bes4. g8 g4 | bes r g8( bes) | es4 d4. c8 | c4( bes) f8( g) | aes4 f f8( g) | aes4 r f8( aes) | d( c) bes4 d | es r es,8 es | es'2 c8 aes | bes2 g8 es | aes4 bes c | bes2 es,8 es | es'2 c8 aes | bes2 g8 es | aes4 g4 f | es2` },
  { id: 'cucaracha', title: 'La Cucaracha', sub: 'the chorus', from: 'Mexican folk song', bar: 3, pickup: 1.5, bpm: 138, tonic: 5, minor: false, low: 'chords', src: W + 'La_Cucaracha',
    ly: `c8 c c | f4 a8 c, c c | f4 a2 | f8 f e e d d | c4. c8 c c | e4 g8 c, c c | e4 g2 | c8 d c bes a g | f2.` },
  { id: 'buns', title: 'Hot Cross Buns', sub: 'the short one', from: 'English street cry', bar: 4, pickup: 0, bpm: 100, tonic: 7, minor: false, low: 'drone', src: W + 'Hot_Cross_Buns_(song)',
    ly: `b'4 a g2 | b4 a g2 | g8 g g g a a a a | b4 a g2` },
];

export const TUNES = RAW.map(({ ly, start, ...x }) => ({ ...x, builtin: true, notes: readRelative(ly, start || 60) }));
export const tuneById = (id) => TUNES.find((t) => t.id === id);

export const beatsOf = (tune) => {
  const end = Math.max(...tune.notes.map((n) => n.t + n.d), 1);
  const bars = Math.ceil((end - tune.pickup - 1e-6) / tune.bar);
  return Math.max(end, tune.pickup + bars * tune.bar);
};

/** Bars as {t, d}. A pickup is its own short bar. */
export function barsOf(tune) {
  const end = Math.max(...tune.notes.map((n) => n.t + n.d), 1);
  const out = [];
  if (tune.pickup) out.push({ t: 0, d: tune.pickup, pickup: true });
  for (let t = tune.pickup; t < end - 1e-6; t += tune.bar) out.push({ t, d: tune.bar });
  return out;
}

const pc = (p) => ((p % 12) + 12) % 12;
const near = (cls, lo = 43) => lo + pc(cls - lo);

/**
 * One long low note per bar, for people who need time between presses.
 * 'chords' picks a root for each bar by dynamic programming over three chords.
 */
export function lowNotes(tune) {
  const bars = barsOf(tune).filter((b) => !b.pickup);
  const end = Math.max(...tune.notes.map((n) => n.t + n.d));
  const fit = (b) => Math.min(b.d, Math.max(end - b.t, 1));
  if (tune.low === 'drone') return bars.map((b, i) => ({ t: b.t, d: fit(b), p: near(tune.tonic + (i % 4 === 2 && i < bars.length - 1 ? 7 : 0)) }));
  const T = tune.tonic, third = tune.minor ? 3 : 4;
  const chords = [
    { root: T, tones: [0, third, 7] },
    { root: T + 5, tones: [5, 5 + third, 12] },
    { root: T + 7, tones: [7, 11, 14] },
  ].map((c) => ({ root: c.root, set: new Set(c.tones.map((x) => pc(x + T))) }));
  const score = bars.map((b, i) => chords.map((c, k) => {
    let s = 0;
    for (const n of tune.notes) {
      const o = Math.min(n.t + n.d, b.t + b.d) - Math.max(n.t, b.t);
      if (o > 0) s += (c.set.has(pc(n.p)) ? 1 : -0.7) * o * (Math.abs(n.t - b.t) < 0.01 ? 1.5 : 1);
    }
    if (i === 0 || i === bars.length - 1) s += k === 0 ? 3 : 0;
    if (i === bars.length - 2) s += k === 2 ? 0.6 : 0;
    return s;
  }));
  let row = score[0].slice(); const back = [];
  for (let i = 1; i < bars.length; i++) {
    const next = [], from = [];
    for (let k = 0; k < 3; k++) {
      let best = -1e9, at = 0;
      for (let j = 0; j < 3; j++) { const v = row[j] - (j === k ? 0.25 : 0) - (j === 2 && k === 1 ? 0.5 : 0); if (v > best) { best = v; at = j; } }
      next.push(best + score[i][k]); from.push(at);
    }
    row = next; back.push(from);
  }
  let k = row.indexOf(Math.max(...row)); const path = [k];
  for (let i = back.length - 1; i >= 0; i--) { k = back[i][k]; path.unshift(k); }
  return bars.map((b, i) => ({ t: b.t, d: fit(b), p: near(chords[path[i]].root) }));
}

/** Everything that has to be played, in order. role: 'tune' | 'low'. */
export function eventsOf(tune, withLow) {
  const ev = tune.notes.map((n) => ({ ...n, role: 'tune' }));
  if (withLow) ev.push(...lowNotes(tune).map((n) => ({ ...n, role: 'low' })));
  ev.sort((a, b) => a.t - b.t || (a.role === 'low') - (b.role === 'low'));
  return ev;
}

const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const pitchName = (p) => NAMES[pc(p)] + (Math.floor(p / 12) - 1);
