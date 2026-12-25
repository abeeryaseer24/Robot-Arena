/** Small helpers for building the interface without a framework. */
type Kid = Node | string | number | null | undefined | false | Kid[];
type Props = Record<string, unknown>;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props | null = null, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (k === 'value') (el as HTMLInputElement).value = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  add(el, kids);
  return el;
}
function add(el: Node, kids: Kid[]) { for (const k of kids) { if (Array.isArray(k)) add(el, k); else if (k !== null && k !== undefined && k !== false) el.appendChild(k instanceof Node ? k : document.createTextNode(String(k))); } }
export const fill = (el: Element, ...kids: Kid[]) => { el.replaceChildren(); add(el, kids); return el; };

let ids = 0;
export interface Slider { el: HTMLElement; set(v: number): void; get(): number }
export function slider(o: { label: string; min: number; max: number; step: number; value: number; show?: (v: number) => string; on: (v: number) => void }): Slider {
  const id = `f${++ids}`, show = o.show ?? String;
  const out = h('output', { for: id }, show(o.value));
  const inp = h('input', { type: 'range', id, min: o.min, max: o.max, step: o.step, value: o.value });
  const paint = () => { const v = +inp.value; out.textContent = show(v); inp.setAttribute('aria-valuetext', show(v)); inp.style.setProperty('--p', `${((v - o.min) / (o.max - o.min)) * 100}%`); };
  inp.addEventListener('input', () => { paint(); o.on(+inp.value); });
  paint();
  return { el: h('div', { class: 'slider' }, h('label', { for: id }, o.label), out, inp), set: v => { inp.value = String(v); paint(); }, get: () => +inp.value };
}
export interface Choice<V extends string> { el: HTMLElement; set(v: V): void }
/** A row of buttons where exactly one is on. */
export function choice<V extends string>(label: string, options: readonly (readonly [V, string])[], value: V, on: (v: V) => void): Choice<V> {
  const btns = options.map(([v, name]) => h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => { set(v); on(v); } }, name));
  const set = (v: V) => btns.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === v)));
  return { el: h('div', { class: 'choice', role: 'group', 'aria-label': label }, h('span', { class: 'name' }, label), h('div', null, btns)), set };
}
export function toggle(label: string, value: boolean, on: (v: boolean) => void) {
  const inp = h('input', { type: 'checkbox', onchange: () => on(inp.checked) }); inp.checked = value;
  return { el: h('label', { class: 'check' }, inp, h('span', null, label)), set: (v: boolean) => { inp.checked = v; } };
}
export function pickList(label: string, options: readonly (readonly [string, string])[], value: string, on: (v: string) => void) {
  const id = `f${++ids}`, s = h('select', { id, onchange: () => on(s.value) }, options.map(([v, name]) => h('option', { value: v }, name))); s.value = value;
  return { el: h('div', { class: 'pick' }, h('label', { for: id }, label), s), set: (v: string) => { s.value = v; } };
}
export const button = (name: string, on: () => void, cls = '') => h('button', { type: 'button', class: `btn ${cls}`, onclick: on }, name);
/** A table of readings that can be updated in place. */
export function readings(names: string[]) {
  const cells = names.map(() => h('dd', null, '–'));
  return { el: h('dl', { class: 'readings' }, names.map((x, i) => h('div', null, h('dt', null, x), cells[i]))), set: (...v: (string | number)[]) => v.forEach((x, i) => { const s = String(x); if (cells[i].textContent !== s) cells[i].textContent = s; }) };
}
export const num = (v: number, d = 0) => (Number.isFinite(v) ? v.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−') : '–');
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Seeded random numbers, so a scene looks the same on every visit. */
export function seeded(a: number) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
