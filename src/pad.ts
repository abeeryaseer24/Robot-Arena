import type { Camera } from 'three';
import { choice, h, pickList } from './ui';
/** Sticks from a gamepad, a radio transmitter on USB, the keyboard or a touch screen. */
export type Channel = 'roll' | 'pitch' | 'yaw' | 'throttle'; const CH: Channel[] = ['throttle', 'yaw', 'pitch', 'roll'], NAME: Record<Channel, string> = { throttle: 'Throttle or climb', yaw: 'Turn (yaw)', pitch: 'Forward (pitch)', roll: 'Sideways (roll)' }, WAY: Record<Channel, string> = { throttle: 'Push up', yaw: 'Push right', pitch: 'Push up', roll: 'Push right' };
type Map1 = Record<Channel, { axis: number; flip: boolean }>; type Layout = 'move' | 'mode2' | 'own'; interface Setting { layout: Layout; map: Map1 }
const RADIO: Map1 = { roll: { axis: 0, flip: false }, pitch: { axis: 1, flip: false }, throttle: { axis: 2, flip: false }, yaw: { axis: 3, flip: false } }, clamp = (v: number) => Math.max(-1, Math.min(1, v));
/** A game controller, as opposed to a radio transmitter for models. */
export const isGame = (p: Gamepad) => p.mapping === 'standard' || (!/edgetx|opentx|radiomaster|jumper|frsky|taranis|betafpv|flysky|turnigy|spektrum|transmitter|\btbs\b|mambo/i.test(p.id) && (/xbox|x-box|xinput|045e|054c|046d|2dc8|gamepad|controller|dualshock|dualsense/i.test(p.id) || p.buttons.length >= 10));
/** Where the two sticks are. Browsers put them in one order for controllers they know, and leave the others as they come. */
export const layoutOf = (p: Gamepad) => p.mapping === 'standard' ? { rx: 2, ry: 3, lt: -1, rt: -1 } : p.axes.length >= 6 && /xbox|x-box|xinput|045e/i.test(p.id) ? { rx: 3, ry: 4, lt: 2, rt: 5 } : p.axes.length >= 6 ? { rx: 2, ry: 5, lt: -1, rt: -1 } : { rx: 2, ry: 3, lt: -1, rt: -1 };
const setting = (p: Gamepad): Setting => { try { const s = localStorage.getItem(`arena.pad2.${p.id}`); if (s) return JSON.parse(s); const old = isGame(p) ? null : localStorage.getItem(`arena.pad.${p.id}`); if (old) return { layout: 'own', map: JSON.parse(old) }; } catch { /* use the usual layout */ } const r = layoutOf(p); return isGame(p) ? { layout: 'move', map: { roll: { axis: 0, flip: false }, pitch: { axis: 1, flip: true }, yaw: { axis: r.rx, flip: false }, throttle: { axis: r.ry, flip: true } } } : { layout: 'own', map: structuredClone(RADIO) }; };

/* Windows often lists things that are not in anyone's hands: a wheel, a headset, a virtual copy of the same controller. The one that was moved last wins. */
interface Seen { id: string; rest: number[]; first: number; last: number } const seen = new Map<number, Seen>(); let beat = 0;
const raw = () => (typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()].filter((p): p is Gamepad => !!p && p.connected && p.axes.length >= 2) : []);
/** Every controller, the one in use first. With `seats`, in the order that people picked them up. */
export function pads(seats = false): Gamepad[] {
  beat++; const all = raw(); for (const p of all) { let s = seen.get(p.index); if (!s || s.id !== p.id) seen.set(p.index, (s = { id: p.id, rest: [...p.axes], first: 0, last: 0 })); if (p.buttons.some(b => b.pressed) || p.axes.some((v, i) => Math.abs(v - (s.rest[i] ?? 0)) > 0.3)) { s.last = beat; s.first ||= beat; } }
  const S = (p: Gamepad) => seen.get(p.index)!, std = (p: Gamepad) => +(p.mapping === 'standard'); return all.sort((a, b) => (seats ? (S(a).first || 1e12) - (S(b).first || 1e12) : S(b).last - S(a).last) || std(b) - std(a) || a.index - b.index);
}
/** A round dead zone, so that a worn stick rests at zero and slanting pushes keep their direction. */
export const round = (x: number, y: number, z = 0.15): [number, number] => { const r = Math.hypot(x, y); if (r < z) return [0, 0]; const k = Math.min(1, (r - z) / (0.95 - z)) / r; return [x * k, y * k]; };
export interface Sticks { x: number; y: number; rx: number; ry: number; lt: number; rt: number; press: boolean }
/** Right and up are plus. The cross counts as the left stick. */
export function sticks(p?: Gamepad): Sticks {
  if (!p) return { x: 0, y: 0, rx: 0, ry: 0, lt: 0, rt: 0, press: false }; const on = (i: number) => +!!p.buttons[i]?.pressed, ax = (i: number) => p.axes[i] ?? 0;
  if (!isGame(p)) { const m = setting(p).map, v = (c: Channel) => (m[c].flip ? -1 : 1) * ax(m[c].axis), [x, y] = round(v('roll'), v('pitch'), 0.08), [rx, ry] = round(v('yaw'), v('throttle'), 0.08); return { x, y, rx, ry, lt: 0, rt: 0, press: p.buttons.some(b => b.pressed) }; }
  const l = layoutOf(p), std = p.mapping === 'standard'; let [x, y] = round(ax(0), -ax(1)); const [rx, ry] = round(ax(l.rx), -ax(l.ry)); if (std) { const dx = on(15) - on(14), dy = on(12) - on(13); if (dx || dy) { const r = Math.hypot(dx, dy); x = dx / r; y = dy / r; } }
  const tr = (b: number, a: number) => { const v = std ? (p.buttons[b]?.value ?? 0) : a >= 0 && ax(a) !== 0 ? (ax(a) + 1) / 2 : 0; return v < 0.08 ? 0 : v; }; return { x, y, rx, ry, lt: tr(6, l.lt), rt: tr(7, l.rt), press: [0, 1, 2, 3, 4, 5].some(i => on(i)) };
}
/** Turns a push on the stick into a direction on the ground as seen on the screen: the angle anticlockwise from +x, and how hard. */
export function toward(cam: Camera, x: number, y: number) { const e = cam.matrixWorld.elements; let fx = -e[8], fz = -e[10]; if (Math.hypot(fx, fz) < 0.05) { fx = e[4]; fz = e[6]; } const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; return { angle: Math.atan2(-(fz * y + fx * x), fx * y - fz * x), hard: Math.min(1, Math.hypot(x, y)) }; }
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Pilot {
  keys = new Set<string>(); private maps = new Map<string, Setting>(); private smooth: Record<Channel, number> = { roll: 0, pitch: 0, yaw: 0, throttle: 0 }; private was: boolean[] = []; private wasId = -1; touch: Partial<Record<Channel, number>> = {}; onButton: (n: number) => void = () => {};
  private down = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (/INPUT|SELECT|TEXTAREA/.test(t.tagName) && (t as HTMLInputElement).type !== 'checkbox') return; if (/^(Arrow|Space|Key[WASDRCQE]|Enter)/.test(e.code) && !e.ctrlKey && !e.metaKey) { if (t.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (!e.repeat) { this.keys.add(e.code); if (e.code === 'KeyR') this.onButton(0); if (e.code === 'KeyC') this.onButton(3); } } };
  private upK = (e: KeyboardEvent) => this.keys.delete(e.code); private blur = () => this.keys.clear();
  constructor() { addEventListener('keydown', this.down); addEventListener('keyup', this.upK); addEventListener('blur', this.blur); }
  dispose() { removeEventListener('keydown', this.down); removeEventListener('keyup', this.upK); removeEventListener('blur', this.blur); }
  set(p: Gamepad) { let m = this.maps.get(p.id); if (!m) this.maps.set(p.id, (m = setting(p))); return m; }
  /** What each channel gets from this controller. */
  channels(p: Gamepad): Record<Channel, number> { const s = this.set(p); if (s.layout === 'own') { const v = (c: Channel) => (s.map[c].flip ? -1 : 1) * (p.axes[s.map[c].axis] ?? 0), [roll, pitch] = round(v('roll'), v('pitch'), 0.06), [yaw, throttle] = round(v('yaw'), v('throttle'), 0.06); return { roll, pitch, yaw, throttle }; } const q = sticks(p), up = q.rt - q.lt; return s.layout === 'move' ? { roll: q.x, pitch: q.y, yaw: q.rx, throttle: clamp(q.ry + up) } : { yaw: q.x, throttle: clamp(q.y + up), roll: q.rx, pitch: q.ry }; }
  buttons(p: Gamepad | undefined) { if (!p) return; if (this.wasId !== p.index) { this.wasId = p.index; this.was = p.buttons.map(b => b.pressed); return; } p.buttons.forEach((b, i) => { if (b.pressed && !this.was[i]) this.onButton(i); this.was[i] = b.pressed; }); }
  /** The four sticks, each −1 to 1. Keys ease in and out so they feel less like switches. */
  read(dt: number): Record<Channel, number> & { live: boolean } {
    const k = (a: string, b: string) => (this.keys.has(a) ? 1 : 0) - (this.keys.has(b) ? 1 : 0), want: Record<Channel, number> = { throttle: k('KeyW', 'KeyS'), yaw: k('KeyD', 'KeyA'), pitch: k('ArrowUp', 'ArrowDown'), roll: k('ArrowRight', 'ArrowLeft') }, p = pads()[0], v = p ? this.channels(p) : null, o = { live: !!p && !isGame(p) } as Record<Channel, number> & { live: boolean }; this.buttons(p);
    for (const c of CH) { this.smooth[c] += (want[c] - this.smooth[c]) * Math.min(1, dt * (want[c] ? 5 : 9)); const a = v?.[c] ?? 0, t = this.touch[c] ?? 0; o[c] = clamp(Math.abs(a) > 0.01 ? a : t || this.smooth[c]); if (Math.abs(o[c]) < 0.004) o[c] = 0; } return o;
  }
  /** Says which controller is in use and shows its sticks moving. For flying, also what each stick does. */
  setup(fly = false) {
    const head = h('p'), dots = [h('i'), h('i')], face = h('div', { class: 'sticks', 'aria-hidden': 'true' }, dots.map(d => h('div', null, d))), more = h('div', { class: 'stack' }), el = h('div', { class: 'pads' }, h('h3', null, 'Controller'), head, face, more); let shown = '', learn: { c: Channel; rest: number[] } | null = null; const bars: Partial<Record<Channel, HTMLElement>> = {};
    const save = (p: Gamepad) => { try { localStorage.setItem(`arena.pad2.${p.id}`, JSON.stringify(this.set(p))); } catch { /* it still works until the page closes */ } };
    const build = (p: Gamepad | undefined) => { more.replaceChildren(); face.hidden = !p; if (!p) { head.textContent = 'None yet. Plug one in and press any button on it.'; return; } head.textContent = `${p.id.replace(/\(.*?\)/g, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').trim() || 'Controller'} is ready.`; if (!fly) return; const s = this.set(p);
      more.append(pickList('Sticks', [['move', 'Left moves, right turns and climbs'], ['mode2', 'Like an RC transmitter (mode 2)'], ['own', 'My own']], s.layout, v => { s.layout = v as Layout; save(p); build(p); }).el); if (s.layout !== 'own') return;
      const body = h('tbody'); for (const c of CH) { const bar = h('i'), flip = h('input', { type: 'checkbox', 'aria-label': `Reverse ${NAME[c]}`, onchange: () => { s.map[c].flip = flip.checked; save(p); } }); flip.checked = s.map[c].flip; bars[c] = bar; const b = h('button', { type: 'button', class: 'btn small', onclick: () => { learn = { c, rest: [...p.axes] }; const q = raw().find(q => q.index === p.index); if (q) learn.rest = [...q.axes]; b.textContent = WAY[c]; } }, 'Change'); body.append(h('tr', null, h('th', { scope: 'row' }, NAME[c]), h('td', null, h('div', { class: 'meter' }, bar)), h('td', null, h('label', null, flip, ' Reverse')), h('td', null, b))); } more.append(h('table', { class: 'api' }, body)); };
    build(undefined); return { el, tick: () => { const p = pads()[0], id = p ? `${p.index}${p.id}` : ''; if (id !== shown) { shown = id; learn = null; build(p); } if (!p) return; const q = sticks(p); dots[0].style.transform = `translate(${q.x * 17}px, ${-q.y * 17}px)`; dots[1].style.transform = `translate(${q.rx * 17}px, ${-q.ry * 17}px)`; if (!fly || this.set(p).layout !== 'own') return; const v = this.channels(p); for (const c of CH) if (bars[c]) bars[c]!.style.left = `${50 + v[c] * 46}%`; if (learn) { const l = learn, i = p.axes.findIndex((a, k) => Math.abs(a - (l.rest[k] ?? 0)) > 0.55); if (i >= 0) { this.set(p).map[l.c] = { axis: i, flip: p.axes[i] < (l.rest[i] ?? 0) }; save(p); learn = null; build(p); } } } };
  }
  /** Two thumb sticks for touch screens. */
  thumbs(left: [Channel, Channel], right: [Channel, Channel]) {
    const one = (x: Channel, y: Channel, side: string) => { const dot = h('i'), el = h('div', { class: `thumb ${side}`, 'aria-hidden': 'true' }, dot), move = (e: PointerEvent) => { const r = el.getBoundingClientRect(), [a, b] = round(clamp(((e.clientX - r.left) / r.width) * 2 - 1), clamp(1 - ((e.clientY - r.top) / r.height) * 2), 0.08); this.touch[x] = a; this.touch[y] = b; dot.style.transform = `translate(${a * 38}px, ${-b * 38}px)`; }, off = () => { this.touch[x] = this.touch[y] = 0; dot.style.transform = ''; }; el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); move(e); }); el.addEventListener('pointermove', e => { if (e.buttons) move(e); }); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); return el; };
    return h('div', { class: 'thumbs' }, one(left[0], left[1], 'l'), one(right[0], right[1], 'r'));
  }
}
/** How a two-wheeled robot follows the stick. `point` drives the way you push, as seen on the screen; `car` goes and turns. */
export type Steer = 'point' | 'car';
export const steerPick = (v: Steer, on: (v: Steer) => void) => choice<Steer>('Steering', [['point', 'Goes where you push'], ['car', 'Like a car']], v, on);
/** The wheels for a push towards `angle`, from a robot facing `yaw` and turning at `rate`. Both anticlockwise. */
export function chase(angle: number, hard: number, yaw: number, rate: number) { if (!hard) return { go: 0, turn: 0 }; const e = wrap(angle - yaw); return { go: hard * Math.max(0, Math.cos(e)) ** 2, turn: Math.max(-0.5, Math.min(0.5, -e * 0.45 + rate * 0.02)) }; }
