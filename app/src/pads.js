// The players at the front of the stage. Each one is a button, and fills from the feet as their note comes near.
import { h, svg } from './ui.js';
import { figure, pour, hop } from './figures.js';
import { nameOf } from './store.js';
import { fingers, inputShort } from './input.js';
export function makePads(P, live, { down, up }) {
  const box = h('div', { class: 'pads', style: `--n:${live.length};--c:${live.length < 5 ? live.length : Math.ceil(live.length / 2)};--r:${live.length < 5 ? 1 : 2}` });
  const list = live.map((k) => {
    const p = P[k], f = svg(figure(p.seat, p.voice, { mode: 'gauge' })), b = h('button', { type: 'button', class: 'pad', onPointerdown: (e) => { if (e.button) return; e.preventDefault(); b.setPointerCapture?.(e.pointerId); down(k, performance.now() / 1000); }, onPointerup: () => up(k), onPointercancel: () => up(k), onClick: (e) => { if (e.detail === 0) { down(k, performance.now() / 1000); up(k); } } }, f, h('span', {}, h('strong', {}, nameOf(p)), p.input?.type !== 'touch' && h('small', {}, p.input?.type === 'key' && fingers() ? 'Tap here' : inputShort(p.input))));
    box.append(b); return { b, f };
  });
  return {
    box,
    frame(room) { const f = room.perf; live.forEach((k, j) => { const r = room.ready(k); pour(list[j].f, r); list[j].b.classList.toggle('now', f.holding !== null && f.assign[f.holding] === k); list[j].b.classList.toggle('out', r < 0); }); },
    hit(k, played = true) { const x = list[live.indexOf(k)]; if (!x) return; hop(x.f); x.b.classList.toggle('miss', !played); },
  };
}
