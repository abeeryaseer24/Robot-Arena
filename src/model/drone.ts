import { core, doubles } from './core';
/** Airframes, race courses, the referee and a pilot that can fly them. x forward, y left, z up, in metres. */
export type FrameId = 'whoop' | 'camera' | 'race';
export interface Airframe { name: string; about: string; mass: number; arm: number; tmax: number; tau: number; radius: number; prop: number; tough: number; climb: number; cruise: number; minutes: number; drag: number; pitch: number; km: number; i: [number, number, number] }
export const FRAMES: Record<FrameId, Airframe> = {
  camera: { name: 'Camera drone', about: 'Steady and slow to react. The easy one to learn on.', mass: 0.9, arm: 0.175, tmax: 5.2, tau: 0.05, radius: 0.2, prop: 0.11, tough: 5, climb: 4, cruise: 11, minutes: 14, drag: 0.018, pitch: 26, km: 0.016, i: [0.009, 0.011, 0.018] },
  race: { name: 'Five-inch racer', about: 'Eight times its own weight in thrust. Quick and unforgiving.', mass: 0.65, arm: 0.11, tmax: 13, tau: 0.028, radius: 0.13, prop: 0.064, tough: 8, climb: 9, cruise: 18, minutes: 4, drag: 0.009, pitch: 48, km: 0.014, i: [0.0032, 0.0036, 0.006] },
  whoop: { name: 'Tiny whoop', about: 'Thirty grams with ducted props. It bounces off things.', mass: 0.03, arm: 0.0375, tmax: 0.23, tau: 0.03, radius: 0.055, prop: 0.02, tough: 40, climb: 2.5, cruise: 5, minutes: 4, drag: 0.0011, pitch: 15, km: 0.006, i: [1.7e-5, 1.8e-5, 3e-5] },
};
export type FlyMode = 'easy' | 'level' | 'acro'; export const MODES: Record<FlyMode, string> = { easy: 'Easy', level: 'Self-level', acro: 'Acro' };
export interface Tune { p: number; i: number; d: number; rate: number; expo: number; wind: number; gust: number }
export const TUNE: Tune = { p: 1, i: 1, d: 1, rate: 600, expo: 0.45, wind: 0, gust: 0 };
export function setFrame(id: FrameId, t: Tune) { const f = FRAMES[id], rad = Math.PI / 180; doubles(core.drone_spec(), 27).set([f.mass, f.arm, ...f.i, f.tmax, f.tau, f.km, f.drag, f.drag * 2.2, f.mass * 0.22, f.pitch, t.p, t.i, t.d, t.rate * rad, t.rate * rad * 0.6, t.expo, id === 'camera' ? 0.62 : 0.95, t.wind, 0.7, t.gust, f.radius, f.tough, f.climb, 1 / (f.minutes * 60 * 0.16), f.cruise]); }
/** Offsets into the state the core shares. */
export const D = { p: 0, v: 3, q: 6, w: 10, m: 13, set: 17, crash: 20, hits: 21, impact: 22, air: 30, used: 33, volts: 34, u: 35, len: 42 };
export const state = () => doubles(core.drone(), D.len), sticks = () => doubles(core.drone_in(), 7);
export const DRONE_HZ = 2000;

export interface GateSpot { x: number; y: number; z: number; a: number; size: number } // centre of the opening, direction of travel, inside width
export interface Solid { x: number; y: number; z: number; w: number; d: number; h: number; a: number; kind: 'brick' | 'gate' | 'pole' | 'tree' | 'crate' } // z is the base
export interface AirCourse { id: string; name: string; about: string; start: [number, number, number]; gates: GateSpot[]; solids: Solid[] }
const g = (x: number, y: number, z: number, deg: number, size = 2.4): GateSpot => ({ x, y, z, a: (deg * Math.PI) / 180, size });
/** Buildings and trees round the field, the same for every course. */
const PLACE: Solid[] = [
  { x: 4, y: 52, z: 0, w: 74, d: 14, h: 12, a: 0, kind: 'brick' }, { x: 62, y: 18, z: 0, w: 14, d: 54, h: 12, a: 0, kind: 'brick' }, { x: -58, y: 26, z: 0, w: 16, d: 30, h: 9, a: 0, kind: 'brick' }, { x: 42, y: -46, z: 0, w: 16, d: 16, h: 15, a: 0, kind: 'brick' },
  ...([[-34, 34], [-26, 37], [-16, 36], [16, 37], [27, 35], [40, 33], [46, 6], [47, -6], [44, -20], [-44, 4], [-46, -8], [-40, -22], [-30, -40], [-18, -43], [-4, -45], [10, -44], [22, -42], [-52, -34], [58, -26], [-62, -4]] as const).map(([x, y], i): Solid => ({ x, y, z: 0, w: 0.45, d: 0.45, h: 5.5 + (i % 4), a: 0, kind: 'tree' })),
];
export const AIR: AirCourse[] = [
  { id: 'loop', name: 'First flight', about: 'Six wide gates round the field at one height.', start: [-24, -14, 0], gates: [g(-12, -14, 1.9, 0, 3), g(8, -15, 1.9, 0, 3), g(22, -4, 1.9, 80, 3), g(18, 13, 1.9, 150, 3), g(-4, 18, 1.9, 180, 3), g(-24, 6, 1.9, 255, 3)], solids: [] },
  { id: 'climb', name: 'Up and over', about: 'Gates at different heights, with one on top of another.', start: [-26, -16, 0], gates: [g(-12, -16, 1.6, 0), g(4, -14, 4.6, 8), g(20, -6, 7.5, 50), g(22, 10, 3.2, 110), g(8, 19, 1.6, 170), g(8, 19, 4.5, 170), g(-12, 18, 6.5, 190), g(-27, 4, 2.5, 262)], solids: [{ x: 4, y: 2, z: 0, w: 1.2, d: 1.2, h: 8, a: 0, kind: 'pole' }] },
  { id: 'campus', name: 'Campus race', about: 'Between the trees, past the wall and through the arch in the building.', start: [-26, -18, 0], gates: [g(-10, -18, 1.8, 0, 2), g(6, -22, 2.4, -15, 2), g(25, -21, 3, 25, 2), g(36, -6, 2.2, 90, 2), g(30, 16, 4, 125, 2), g(12, 26, 2, 178, 2), g(-6, 22, 5, 200, 2), g(-24, 24, 2.4, 172, 2), g(-37, 12, 2, 262, 2), g(-34, -8, 3, 285, 2)], solids: [{ x: 14, y: -8, z: 0, w: 10, d: 0.5, h: 3, a: 0.5, kind: 'brick' }, { x: -14, y: 8, z: 0, w: 0.5, d: 12, h: 3.4, a: 0.2, kind: 'brick' }, { x: 2, y: 6, z: 0, w: 2.4, d: 2.4, h: 2.4, a: 0.4, kind: 'crate' }, { x: 5, y: 8, z: 0, w: 2.4, d: 2.4, h: 2.4, a: 1.1, kind: 'crate' }] },
];
const BAR = 0.16;
export const gateSolids = (q: GateSpot): Solid[] => { const c = Math.cos(q.a), s = Math.sin(q.a), h = q.size / 2, side = h + BAR / 2, o: Solid[] = []; for (const k of [-1, 1]) o.push({ x: q.x - s * side * k, y: q.y + c * side * k, z: q.z - h - BAR, w: BAR, d: BAR, h: q.size + 2 * BAR, a: q.a, kind: 'gate' }); for (const z of [q.z - h - BAR, q.z + h]) o.push({ x: q.x, y: q.y, z, w: BAR, d: q.size, h: BAR, a: q.a, kind: 'gate' }); return o; };
export const solids = (c: AirCourse): Solid[] => [...PLACE, ...c.solids, ...c.gates.flatMap(gateSolids)];
export function setCourse(c: AirCourse) { const a = solids(c); doubles(core.drone_boxes(a.length), a.length * 8).set(a.flatMap(s => [s.x, s.y, s.z + s.h / 2, s.w / 2, s.d / 2, s.h / 2, Math.cos(s.a), Math.sin(s.a)])); }
/** Watches one flight: which gate is next, laps and times. */
export class Referee {
  next = 0; lap = 0; time = 0; lapAt = -1; laps: number[] = []; missed = false; private last: [number, number, number] | null = null;
  constructor(public c: AirCourse) {}
  /** Returns 'gate' or 'lap' when something was passed. */
  see(x: number, y: number, z: number, dt: number): '' | 'gate' | 'lap' {
    this.time += dt; const p = this.last; this.last = [x, y, z]; if (!p) return ''; const q = this.c.gates[this.next], c = Math.cos(q.a), s = Math.sin(q.a), a = (p[0] - q.x) * c + (p[1] - q.y) * s, b = (x - q.x) * c + (y - q.y) * s; if (!(a < 0 && b >= 0)) return '';
    const t = a / (a - b), X = p[0] + (x - p[0]) * t, Y = p[1] + (y - p[1]) * t, Z = p[2] + (z - p[2]) * t, side = -(X - q.x) * s + (Y - q.y) * c; if (Math.abs(side) > q.size / 2 || Math.abs(Z - q.z) > q.size / 2) { this.missed = Math.abs(side) < 6; return ''; }
    this.missed = false; const first = this.next === 0; this.next = (this.next + 1) % this.c.gates.length; if (!first) return 'gate'; if (this.lapAt < 0) { this.lapAt = this.time; return 'gate'; } this.laps.push(this.time - this.lapAt); this.lapAt = this.time; this.lap++; return 'lap';
  }
}
/** Flies the course by steering for a point before each gate and then through it. Uses the easy mode's sticks. */
export function pilot(r: Referee, s: Float64Array, out: Float64Array, id: FrameId) {
  const q = r.c.gates[r.next], c = Math.cos(q.a), k = Math.sin(q.a), f = FRAMES[id], along = (s[0] - q.x) * c + (s[1] - q.y) * k, side = -(s[0] - q.x) * k + (s[1] - q.y) * c; const up = Math.abs(s[2] - q.z); let tx: number, ty: number, slow = 1;
  if (along > -0.6 && (Math.abs(side) > 1 || up > 0.7 || along > 0.5)) { const o = side < 0 ? -1 : 1, clear = Math.abs(side) > q.size / 2 + 1.2; tx = q.x + c * (clear ? -7 : along + 1.5) - k * o * (q.size / 2 + 2.5); ty = q.y + k * (clear ? -7 : along + 1.5) + c * o * (q.size / 2 + 2.5); } // already past it: go round the side
  else if (along > -3 - Math.abs(side) * 2 && (Math.abs(side) > 0.5 || up > 0.55)) { tx = q.x - c * (3.5 + Math.abs(side)); ty = q.y - k * (3.5 + Math.abs(side)); slow = 0.6; } // not lined up yet
  else { const a = along < -7 ? -5 : along + 2.5; tx = q.x + c * a; ty = q.y + k * a; if (along > -6) slow = 0.75; }
  const dx = tx - s[0], dy = ty - s[1], d = Math.hypot(dx, dy) || 1, top = f.cruise * (id === 'whoop' ? 0.8 : 0.5), v = Math.min(top * slow, 1.6 + d * 1.1), yaw = Math.atan2(2 * (s[6] * s[9] + s[7] * s[8]), 1 - 2 * (s[8] ** 2 + s[9] ** 2)), ch = Math.cos(yaw), sh = Math.sin(yaw), vx = (dx / d) * v, vy = (dy / d) * v; let e = Math.atan2(dy, dx) - yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); if (d < 1) e = 0;
  const cl = (x: number) => Math.max(-1, Math.min(1, x)); out[1] = cl((vx * ch + vy * sh) / f.cruise); out[0] = cl((vx * sh - vy * ch) / f.cruise); out[2] = cl(-e * 1.3); out[3] = 0.5 + 0.5 * cl(((q.z - s[2]) * 1.8) / f.climb); out[4] = 0; out[5] = 1; out[6] = -1;
}
