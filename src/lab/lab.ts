import type { Notes, View } from '../frame';
import { button, choice, fill, h, num as fmt, pickList, slider } from '../ui';
import { Kit } from './kit';
import { Stage, type Mood } from './stage';
/** A page made of one 3D scene, its controls and what it measures. */
export interface Control { id: string; name: string; value: number | string; min?: number; max?: number; step?: number; unit?: string; show?: (v: number) => string; options?: [string, string][]; /** A box to type in, up to this many letters. */ letters?: number; /** Can change while it runs, without starting again. */ live?: boolean }
export type Settings = Record<string, number | string>;
export interface Side { /** Room in the panel for graphs and extra controls. */ panel: HTMLElement; /** The box the scene is drawn in. */ view: HTMLElement; restart: () => void }
export interface Run { tick: (dt: number, now: number) => void; read?: () => [string, string][]; tap?: (e: PointerEvent, st: Stage) => void; acts?: [string, () => void][]; stop?: () => void }
export interface Lab { id: string; title: string; text: string; tap?: string; ctl: Control[]; mood: Mood; eye: [number, number, number]; look: [number, number, number]; shade?: number; fov?: number; near?: number; far?: number; notes: Notes; make: (k: Kit, s: Settings, side: Side) => Run }
export const num = (s: Settings, id: string) => +s[id];
export const range = (id: string, name: string, min: number, max: number, step: number, value: number, unit = '', live = true, show?: (v: number) => string): Control => ({ id, name, min, max, step, value, unit, live, show });
export const pick = (id: string, name: string, value: string, options: [string, string][], live = false): Control => ({ id, name, value, options, live });
export const words = (id: string, name: string, value: string, letters: number): Control => ({ id, name, value, letters });
export const minus = (s: string) => s.replace('-', '−');
/** A small line graph for the panel. */
export function graph(label: string, o: { h?: number; left?: string; right?: string; lo?: string; hi?: string } = {}) {
  const c = h('canvas', { class: 'graph', role: 'img', 'aria-label': label }), H = o.h ?? 96, el = h('figure', { class: 'plot' }, h('figcaption', null, label), c, h('div', null, h('span', null, o.left ?? ''), h('span', null, o.right ?? ''))); c.style.height = `${H}px`;
  return { el, draw: (lines: { y: ArrayLike<number>; color: string; fill?: boolean; dots?: boolean }[], lo: number, hi: number, marks: [number, string][] = []) => {
    const W = c.clientWidth || 380, k = Math.min(2, devicePixelRatio); if (c.width !== Math.round(W * k)) { c.width = Math.round(W * k); c.height = H * k; } const g = c.getContext('2d')!; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); const Y = (v: number) => H - 3 - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * (H - 6);
    if (lo < 0 && hi > 0) { g.strokeStyle = '#c9c9c9'; g.beginPath(); g.moveTo(0, Y(0)); g.lineTo(W, Y(0)); g.stroke(); } g.font = "14px 'Source Sans 3 Variable', sans-serif"; for (const [x, t] of marks) { g.strokeStyle = '#9a9a9a'; g.beginPath(); g.moveTo(x * W, 0); g.lineTo(x * W, H); g.stroke(); g.fillStyle = '#333'; g.textAlign = x > 0.7 ? 'right' : 'left'; g.fillText(t, x * W + (x > 0.7 ? -5 : 5), 14); }
    for (const l of lines) { const n = l.y.length; if (!n) continue; g.strokeStyle = g.fillStyle = l.color; g.lineWidth = 2; g.beginPath(); if (l.dots) { for (let i = 0; i < n; i++) g.fillRect((i / (n - 1)) * W - 1, Y(l.y[i]) - 1, 2.4, 2.4); continue; } for (let i = 0; i < n; i++) g.lineTo((i / (n - 1)) * W, Y(l.y[i])); if (l.fill) { g.lineTo(W, H); g.lineTo(0, H); g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1; } else g.stroke(); }
  } };
}
export const labView = (l: Lab): View => (stage, panel, tool) => {
  const first = (): Settings => Object.fromEntries(l.ctl.map(c => [c.id, c.value])); let s = first(), kit: Kit | null = null, run!: Run, t = 0, live = true, seen = 1, late = 0;
  tool.classList.add('scene'); const view = h('div', { class: 'view' }), acts = h('div', { class: 'row' }), bar = h('div', { class: 'bar' }, acts), read = h('dl', { class: 'readings' }), ctl = h('div', { class: 'stack' }), extra = h('div', { class: 'stack' }); stage.append(view, bar);
  const st = new Stage(view); st.setMood(l.mood); st.shade(l.shade ?? 14, ...l.look); st.see(l.eye, l.look, { fov: l.fov, low: true, near: l.near ?? 0.5, far: l.far ?? 200 });
  const start = () => { run?.stop?.(); kit?.clear(); extra.replaceChildren(); view.querySelectorAll('.over').forEach(e => e.remove()); kit = new Kit(st); t = 0; run = l.make(kit, s, { panel: extra, view, restart: start }); run.tick(1 / 60, 0); seen = 1; fill(acts, play, again, (run.acts ?? []).map(([n, f]) => button(n, () => { f(); sync(); })), document.fullscreenEnabled ? full : null); };
  const play = button('Pause', () => { live = !live; play.textContent = live ? 'Pause' : 'Carry on'; }), again = button('Start again', () => start()), full = button('Full screen', () => void view.requestFullscreen());
  const kids: { id: string; set: (v: string | number) => void }[] = [], sync = () => kids.forEach(k => k.set(s[k.id])), change = (key: string, v: string | number, now?: boolean) => { s[key] = v; if (now) return; clearTimeout(late); late = window.setTimeout(start, 90); };
  const controls = () => { kids.length = 0; fill(ctl, l.ctl.map(c => { if (c.letters) { const inp = h('input', { type: 'text', id: `w-${c.id}`, value: String(s[c.id]), maxlength: c.letters, autocomplete: 'off', spellcheck: 'false', oninput: () => change(c.id, inp.value, c.live) }); kids.push({ id: c.id, set: v => { if (inp.value !== v) inp.value = String(v); } }); return h('div', { class: 'typed' }, h('label', { for: `w-${c.id}` }, c.name), inp); } if (c.options) { const set = c.options.length > 5 ? pickList(c.name, c.options, String(s[c.id]), v => change(c.id, v, c.live)) : choice(c.name, c.options, String(s[c.id]), v => change(c.id, v, c.live)); kids.push({ id: c.id, set: v => set.set(String(v)) }); return set.el; } const dp = (String(c.step).split('.')[1] ?? '').length, q = slider({ label: c.name, min: c.min!, max: c.max!, step: c.step!, value: +s[c.id], show: v => (c.show ? c.show(v) : `${fmt(v, dp)}${c.unit ?? ''}`), on: v => change(c.id, v, c.live) }); kids.push({ id: c.id, set: v => q.set(+v) }); return q.el; })); };
  panel.append(h('div', null, h('h2', null, l.title), h('p', null, l.text)), ctl, read, extra, h('p', null, l.tap ? `${l.tap} ` : '', 'Drag to look around, scroll to move closer.'), h('div', { class: 'row' }, button('Reset the settings', () => { s = first(); controls(); start(); }))); controls(); start();
  // A tap is a press that hardly moves, so that turning the view does not set things off.
  let down: [number, number] | null = null; const c = st.ren.domElement; c.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; }); c.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) run.tap?.(e, st); down = null; });
  st.frame = dt => { const d = live ? Math.min(dt, 0.05) : 0; if (d) { t += d; run.tick(d, t); kit?.tick(t, d); } seen += dt; if (seen > 0.15) { seen = 0; const r = run.read?.() ?? []; read.hidden = !r.length; fill(read, r.map(([n, v]) => h('div', null, h('dt', null, n), h('dd', null, v)))); } };
  return () => { clearTimeout(late); run.stop?.(); kit?.clear(); st.dispose(); };
};
