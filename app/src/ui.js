export function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v;
    else if (k in e && !['list', 'type', 'role', 'for', 'width', 'height'].includes(k) && !k.startsWith('aria')) e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  add(e, kids); return e;
}
const add = (e, kids) => { for (const k of kids.flat(9)) if (k !== null && k !== undefined && k !== false) e.append(k instanceof Node ? k : document.createTextNode(String(k))); };
export const fill = (e, ...kids) => { e.replaceChildren(); add(e, kids); return e; };
/** Only for SVG made by our own print.js, art.js, concert.js and figures.js, which escape all text. */
export const svg = (s) => { const t = document.createElement('template'); t.innerHTML = s; return t.content.firstElementChild; };
export const link = (href, text, cls) => h('a', { href, class: cls }, text);
export const button = (text, onClick, cls = '', more) => h('button', { type: 'button', class: cls, onClick, ...more }, text);

let live;
export function say(text) { live ||= document.getElementById('live'); live.textContent = ''; setTimeout(() => { live.textContent = text; }, 40); }
let toastT;
/** A short message. With `undo`, it stays longer and offers a way back. */
export function toast(text, undo) {
  const t = document.getElementById('toast'); clearTimeout(toastT); fill(t, h('span', {}, text), undo && button('Undo', () => { t.classList.remove('on'); t.inert = true; undo(); }, 'text')); t.classList.add('on'); t.inert = !undo; say(text);
  toastT = setTimeout(() => { t.classList.remove('on'); t.inert = true; }, undo ? 9000 : 3600);
}
export function save(name, data, type) { const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })); const a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
export const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tune';

/** Radio group as plain text choices. items: [{value, label, note}] */
let uid = 0;
export function choice(legend, items, value, onPick, cls = '') {
  const name = 'c' + ++uid;
  return h('fieldset', { class: 'choice ' + cls }, h('legend', {}, legend), items.map((it) => { const id = name + it.value; return h('label', { for: id }, h('input', { type: 'radio', name, id, checked: it.value === value, disabled: it.disabled, onChange: () => onPick(it.value) }), h('span', {}, it.label, it.note && h('small', {}, it.note))); }));
}
export function range(label, { min, max, step = 1, value, format = String, onInput, id = 'r' + ++uid }) {
  const out = h('output', { for: id }, format(value)); const inp = h('input', { type: 'range', id, min, max, step, value, 'aria-valuetext': format(value), onInput: () => { const v = Number(inp.value); out.textContent = format(v); inp.setAttribute('aria-valuetext', format(v)); paint(); onInput(v); } });
  const paint = () => inp.style.setProperty('--at', `${((inp.value - min) / (max - min)) * 100}%`); paint();
  const e = h('div', { class: 'range' }, h('div', {}, h('label', { for: id }, label), out), inp);
  e.set = (v) => { inp.value = v; out.textContent = format(v); inp.setAttribute('aria-valuetext', format(v)); paint(); }; e.input = inp; return e;
}
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
