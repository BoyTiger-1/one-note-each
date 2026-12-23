import { svg } from './ui.js';
import { SEATS, INK, shapePath } from './core/shapes.js';
/** Share of tunes with no holes, by how many people need time. Two series, labelled directly. */
export function bars(d) {
  const small = innerWidth < 700, W = small ? 400 : 760, L = small ? 0 : 210, R = W - 64, rh = small ? 112 : 78, w = (v) => ((R - L) * v) / 100; let o = '';
  d.groups.forEach((g, i) => { const y = 10 + i * rh + (small ? 34 : 0), ty = small ? y - 34 : y; o += `<text x="0" y="${ty + 24}" font-weight="700">${g.name}</text><text x="${small ? 180 : 0}" y="${ty + (small ? 24 : 47)}" fill="#5b3a55" font-size="16">${g.note}</text><path d="${shapePath(3, L, y, w(g.ours), 27)}" fill="${SEATS[0].ink}"/><text x="${L + w(g.ours) + 9}" y="${y + 20}" font-weight="700">${g.ours}%</text><path d="${shapePath(3, L + 1, y + 32, w(g.turns), 18)}" fill="none" stroke="${INK}" stroke-width="2"/><text x="${L + w(g.turns) + 9}" y="${y + 48}">${g.turns}%</text>`; });
  const y = d.groups.length * rh + 22 ; o += `<rect x="${L}" y="${y}" width="26" height="16" fill="${SEATS[0].ink}"/><text x="${L + 36}" y="${y + 14}">One Note Each</text><rect x="${L + 181}" y="${y}" width="26" height="16" fill="none" stroke="${INK}" stroke-width="2"/><text x="${L + 217}" y="${y + 14}">Taking turns in order</text>`;
  return svg(`<svg class="chart" viewBox="0 0 ${W} ${y + 26}" role="img" aria-label="Share of tunes with every note covered. ${d.groups.map((g) => `${g.name}: ${g.ours}% against ${g.turns}% when taking turns`).join('. ')}" font-size="18" fill="${INK}">${o}</svg>`);
}
