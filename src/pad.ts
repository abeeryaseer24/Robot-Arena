import { h } from './ui';
/** Sticks from a gamepad, a radio transmitter on USB, the keyboard or a touch screen. */
export type Channel = 'roll' | 'pitch' | 'yaw' | 'throttle'; const CH: Channel[] = ['throttle', 'yaw', 'pitch', 'roll'], NAME: Record<Channel, string> = { throttle: 'Throttle or climb', yaw: 'Turn (yaw)', pitch: 'Forward (pitch)', roll: 'Sideways (roll)' };
type Map1 = Record<Channel, { axis: number; flip: boolean }>;
const STD: Map1 = { yaw: { axis: 0, flip: false }, throttle: { axis: 1, flip: true }, roll: { axis: 2, flip: false }, pitch: { axis: 3, flip: true } }, RADIO: Map1 = { roll: { axis: 0, flip: false }, pitch: { axis: 1, flip: false }, throttle: { axis: 2, flip: false }, yaw: { axis: 3, flip: false } };
const load = (p: Gamepad): Map1 => { try { const s = localStorage.getItem(`arena.pad.${p.id}`); if (s) return JSON.parse(s); } catch { /* use the usual layout */ } return structuredClone(p.mapping === 'standard' ? STD : RADIO); };
export const pads = () => (navigator.getGamepads ? [...navigator.getGamepads()].filter((p): p is Gamepad => !!p && p.connected && p.axes.length >= 2) : []);
const dead = (v: number) => (Math.abs(v) < 0.06 ? 0 : (v - Math.sign(v) * 0.06) / 0.94);
export class Pilot {
  keys = new Set<string>(); private maps = new Map<string, Map1>(); private smooth: Record<Channel, number> = { roll: 0, pitch: 0, yaw: 0, throttle: 0 }; private was: boolean[] = []; touch: Partial<Record<Channel, number>> = {}; onButton: (n: number) => void = () => {};
  private down = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (/INPUT|SELECT|TEXTAREA/.test(t.tagName) && (t as HTMLInputElement).type !== 'checkbox') return; if (/^(Arrow|Space|Key[WASDRCQE]|Enter)/.test(e.code) && !e.ctrlKey && !e.metaKey) { if (t.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (!e.repeat) { this.keys.add(e.code); if (e.code === 'KeyR') this.onButton(0); if (e.code === 'KeyC') this.onButton(3); } } };
  private upK = (e: KeyboardEvent) => this.keys.delete(e.code); private blur = () => this.keys.clear();
  constructor() { addEventListener('keydown', this.down); addEventListener('keyup', this.upK); addEventListener('blur', this.blur); }
  dispose() { removeEventListener('keydown', this.down); removeEventListener('keyup', this.upK); removeEventListener('blur', this.blur); }
  map(p: Gamepad) { let m = this.maps.get(p.id); if (!m) this.maps.set(p.id, (m = load(p))); return m; }
  axis(p: Gamepad, c: Channel) { const m = this.map(p)[c], v = p.axes[m.axis] ?? 0; return dead(m.flip ? -v : v); }
  /** The four sticks, each −1 to 1. Keys ease in and out so they feel less like switches. */
  read(dt: number, pad = 0): Record<Channel, number> & { live: boolean } {
    const k = (a: string, b: string) => (this.keys.has(a) ? 1 : 0) - (this.keys.has(b) ? 1 : 0), want: Record<Channel, number> = { throttle: k('KeyW', 'KeyS'), yaw: k('KeyD', 'KeyA'), pitch: k('ArrowUp', 'ArrowDown'), roll: k('ArrowRight', 'ArrowLeft') }, p = pads()[pad], o = { live: !!p } as Record<Channel, number> & { live: boolean };
    if (p) { p.buttons.forEach((b, i) => { if (b.pressed && !this.was[i]) this.onButton(i); this.was[i] = b.pressed; }); }
    for (const c of CH) { this.smooth[c] += (want[c] - this.smooth[c]) * Math.min(1, dt * (want[c] ? 5 : 9)); const a = p ? this.axis(p, c) : 0, t = this.touch[c] ?? 0; o[c] = Math.max(-1, Math.min(1, Math.abs(a) > 0.01 ? a : t || this.smooth[c])); if (Math.abs(o[c]) < 0.004) o[c] = 0; } return o;
  }
  /** A small table to check and change which stick does what. */
  setup() {
    const body = h('tbody'), head = h('p'), el = h('details', { class: 'pads' }, h('summary', null, 'Controller'), head, h('table', { class: 'api' }, body)); let shown = '', learn: { c: Channel; rest: number[] } | null = null; const bars: Partial<Record<Channel, HTMLElement>> = {};
    const save = (p: Gamepad) => { try { localStorage.setItem(`arena.pad.${p.id}`, JSON.stringify(this.map(p))); } catch { /* it still works until the page closes */ } };
    const build = (p: Gamepad | undefined) => { body.replaceChildren(); if (!p) { head.textContent = 'None found. Plug in a gamepad, or a radio transmitter in USB joystick mode, and press any button on it.'; return; } head.textContent = p.id.replace(/\(.*?\)/g, '').trim() || 'Controller found';
      for (const c of CH) { const bar = h('i'), flip = h('input', { type: 'checkbox', 'aria-label': `Reverse ${NAME[c]}`, onchange: () => { this.map(p)[c].flip = flip.checked; save(p); } }); flip.checked = this.map(p)[c].flip; bars[c] = bar; const b = h('button', { type: 'button', class: 'btn small', onclick: () => { learn = { c, rest: [...(pads()[0]?.axes ?? [])] }; b.textContent = 'Move it'; } }, 'Change'); body.append(h('tr', null, h('th', { scope: 'row' }, NAME[c]), h('td', null, h('div', { class: 'meter' }, bar)), h('td', null, h('label', null, flip, ' Reverse')), h('td', null, b))); } };
    return { el, tick: () => { const p = pads()[0], id = p?.id ?? 'none'; if (id !== shown) { shown = id; build(p); if (p) el.open = true; } if (!p || !el.open) return; for (const c of CH) bars[c]!.style.left = `${50 + this.axis(p, c) * 46}%`; if (learn) { const l = learn, i = p.axes.findIndex((v, k) => Math.abs(v - (l.rest[k] ?? 0)) > 0.55); if (i >= 0) { this.map(p)[l.c].axis = i; save(p); learn = null; build(p); } } } };
  }
  /** Two thumb sticks for touch screens. */
  thumbs(left: [Channel, Channel], right: [Channel, Channel]) {
    const one = (x: Channel, y: Channel, side: string) => { const dot = h('i'), el = h('div', { class: `thumb ${side}`, 'aria-hidden': 'true' }, dot), move = (e: PointerEvent) => { const r = el.getBoundingClientRect(), a = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)), b = Math.max(-1, Math.min(1, 1 - ((e.clientY - r.top) / r.height) * 2)); this.touch[x] = dead(a); this.touch[y] = dead(b); dot.style.transform = `translate(${a * 38}px, ${-b * 38}px)`; }, off = () => { this.touch[x] = this.touch[y] = 0; dot.style.transform = ''; }; el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); move(e); }); el.addEventListener('pointermove', e => { if (e.buttons) move(e); }); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); return el; };
    return h('div', { class: 'thumbs' }, one(left[0], left[1], 'l'), one(right[0], right[1], 'r'));
  }
}
