import { seeded } from '../ui';
/** Floors, walls and courses. Metres, x to the right and y away from the viewer. */
export type P = [number, number];
export type EventId = 'line' | 'maze' | 'sumo';
export const CELL = 0.002, TAPE = 0.019;
export interface Course { id: string; name: string; about: string; w: number; h: number; path: P[]; gaps?: [number, number][]; /** Stretches printed white on black, as shares of the lap. */ invert?: [number, number][]; /** Loose bits of tape: x0, y0, x1, y1. */ extra?: [number, number, number, number][] }
/** Smooth closed curve through control points. */
export function curve(c: P[], step = 0.01): P[] {
  const o: P[] = [], n = c.length; for (let i = 0; i < n; i++) { const [a, b, d, e] = [c[(i + n - 1) % n], c[i], c[(i + 1) % n], c[(i + 2) % n]], k = Math.max(4, Math.ceil(Math.hypot(d[0] - b[0], d[1] - b[1]) / step)); for (let j = 0; j < k; j++) { const t = j / k, f = (q: 0 | 1) => 0.5 * (2 * b[q] + (d[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * t ** 3); o.push([f(0), f(1)]); } }
  return even(o, step);
}
export const straight = (c: P[], step = 0.01) => even(c, step);
/** Points an equal distance apart along a closed path. */
export function even(c: P[], step: number): P[] {
  const n = c.length, at = [0]; for (let i = 0; i < n; i++) { const a = c[i], b = c[(i + 1) % n]; at.push(at[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const L = at[n], k = Math.max(8, Math.round(L / step)), o: P[] = []; let i = 0;
  for (let j = 0; j < k; j++) { const s = (j / k) * L; while (at[i + 1] < s) i++; const t = (s - at[i]) / Math.max(1e-9, at[i + 1] - at[i]), a = c[i], b = c[(i + 1) % n]; o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } return o;
}
export const COURSES: Course[] = [
  { id: 'first', name: 'First lap', about: 'Wide bends. Get round once, then get round fast.', w: 3, h: 2, path: curve([[0.55, 0.35], [1.5, 0.3], [2.45, 0.38], [2.7, 1], [2.4, 1.62], [1.85, 1.55], [1.5, 1.2], [1.1, 1.5], [0.55, 1.65], [0.28, 1]]) },
  { id: 'hairpins', name: 'Hairpins', about: 'Tight turns one after another. A wide sensor bar and soft tyres help.', w: 3, h: 2, path: curve([[0.4, 0.3], [1.4, 0.28], [2.6, 0.3], [2.78, 0.5], [2.6, 0.7], [1.5, 0.72], [1.18, 0.92], [1.5, 1.12], [2.55, 1.13], [2.76, 1.4], [2.5, 1.7], [1.5, 1.72], [0.95, 1.55], [0.82, 1.1], [0.62, 1.05], [0.5, 1.4], [0.3, 1.5], [0.22, 0.9]]) },
  { id: 'corners', name: 'Right angles', about: 'Square corners, as many contests use. The line leaves the sensors in an instant, so the code must remember which side it went.', w: 3, h: 2, path: straight([[0.4, 0.35], [1.9, 0.35], [1.9, 0.8], [2.6, 0.8], [2.6, 1.65], [1.5, 1.65], [1.5, 1.2], [1, 1.2], [1, 1.65], [0.4, 1.65]]) },
  { id: 'broken', name: 'Broken line', about: 'Pieces of tape are missing on the straights. Keep going when you see nothing.', w: 3, h: 2, path: curve([[0.5, 0.32], [1.2, 0.3], [1.9, 0.32], [2.55, 0.42], [2.72, 1], [2.5, 1.6], [1.9, 1.7], [1.2, 1.68], [0.5, 1.62], [0.28, 1]]), gaps: [[0.1, 0.112], [0.2, 0.213], [0.62, 0.632], [0.7, 0.713]] },
  { id: 'eight', name: 'Crossroads', about: 'The line crosses itself, and side roads lead nowhere. Go straight over.', w: 3, h: 2, path: curve([[0.5, 0.35], [1.0, 0.45], [1.5, 1.0], [2.0, 1.55], [2.5, 1.65], [2.76, 1.0], [2.5, 0.35], [2.0, 0.45], [1.5, 1.0], [1.0, 1.55], [0.5, 1.65], [0.24, 1.0]]), extra: [[2.66, 1.15, 2.88, 1.15], [0.12, 0.85, 0.36, 0.85]] },
  { id: 'inverted', name: 'Black and white', about: 'Part of the floor is printed the other way round. The line is white there.', w: 3, h: 2, path: curve([[0.45, 0.35], [1.5, 0.28], [2.5, 0.36], [2.74, 0.9], [2.3, 1.25], [2.45, 1.65], [1.6, 1.72], [1.35, 1.15], [0.95, 1.3], [0.7, 1.7], [0.3, 1.5], [0.25, 0.8]]), invert: [[0.12, 0.27], [0.62, 0.74]] },
  { id: 'contest', name: 'Contest final', about: 'Everything at once: gaps, a crossing, an inverted stretch, hairpins and side roads.', w: 3, h: 2, path: curve([[0.4, 0.28], [1.3, 0.25], [1.75, 0.5], [1.75, 1.05], [1.75, 1.5], [2.1, 1.74], [2.65, 1.6], [2.74, 1.1], [2.4, 0.95], [2.1, 1.02], [1.75, 1.05], [1.3, 1.08], [0.98, 0.9], [0.75, 0.6], [0.52, 0.72], [0.68, 1.1], [1.05, 1.42], [0.9, 1.72], [0.4, 1.66], [0.24, 1.0]]), gaps: [[0.05, 0.06], [0.08, 0.091]], invert: [[0.27, 0.38], [0.8, 0.9]], extra: [[0.14, 1.2, 0.36, 1.2]] },
];
const FLOOR_CACHE = new Map<Course, Uint8Array>();
/** Draws the tape into a picture the sensors read, with a slightly soft edge. */
export function printCourse(c: Course): { w: number; h: number; data: Uint8Array } {
  const w = Math.round(c.w / CELL), h = Math.round(c.h / CELL), old = FLOOR_CACHE.get(c); if (old) return { w, h, data: old }; const d = new Uint8Array(w * h), R = TAPE / 2 / CELL, n = c.path.length;
  const blob = (X: number, Y: number, r: number, put: (i: number, v: number) => void) => { for (let b = Math.max(0, Math.floor(Y - r - 1)); b <= Math.min(h - 1, Y + r + 1); b++) for (let a = Math.max(0, Math.floor(X - r - 1)); a <= Math.min(w - 1, X + r + 1); a++) { const v = Math.max(0, Math.min(1, r + 0.5 - Math.hypot(a + 0.5 - X, b + 0.5 - Y))); if (v > 0) put(b * w + a, v); } };
  for (const [x0, y0, x1, y1] of c.extra ?? []) { const k = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / CELL); for (let q = 0; q <= k; q++) blob((x0 + ((x1 - x0) * q) / k) / CELL, (y0 + ((y1 - y0) * q) / k) / CELL, R, (i, v) => { d[i] = Math.max(d[i], v * 245); }); }
  c.path.forEach(([x, y], i) => { const u = i / n; if (c.gaps?.some(([a, b]) => u >= a && u < b)) return; const [ex, ey] = c.path[(i + 1) % n], k = Math.max(1, Math.ceil(Math.hypot(ex - x, ey - y) / CELL / 1.5)); for (let q = 0; q < k; q++) { const X = (x + ((ex - x) * q) / k) / CELL, Y = (y + ((ey - y) * q) / k) / CELL; for (let b = Math.floor(Y - R - 1); b <= Y + R + 1; b++) for (let a = Math.floor(X - R - 1); a <= X + R + 1; a++) { if (a < 0 || b < 0 || a >= w || b >= h) continue; const v = Math.max(0, Math.min(1, R + 0.5 - Math.hypot(a + 0.5 - X, b + 0.5 - Y))) * 245; if (v > d[b * w + a]) d[b * w + a] = v; } } });
  if (c.invert) { const side = Math.round(0.1 / CELL), black = new Uint8Array(w * h), inside = (u: number) => c.invert!.some(([a, b]) => u >= a && u < b); c.path.forEach(([x, y], i) => { if (i % 2 === 0 && inside(i / n)) for (let b = -side; b <= side; b++) { const Y = Math.round(y / CELL) + b, hw = Math.floor(Math.sqrt(side * side - b * b)); if (Y < 0 || Y >= h) continue; black.fill(1, Y * w + Math.max(0, Math.round(x / CELL) - hw), Y * w + Math.min(w, Math.round(x / CELL) + hw)); } }); for (let i = 0; i < d.length; i++) if (black[i]) d[i] = 245 - d[i]; }
  FLOOR_CACHE.set(c, d); return { w, h, data: d };
}
/** A maze of square cells. Each cell keeps a bit for each open side: 1 north, 2 east, 4 south, 8 west. North is +y. */
export interface Maze { n: number; size: number; wall: number; open: Uint8Array; goal: P; boxes: number[] }
export const DIRS: P[] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export function makeMaze(seed: number, n = 8): Maze {
  const r = seeded(seed), open = new Uint8Array(n * n), seen = new Uint8Array(n * n), stack = [0], size = 0.18, wall = 0.012; seen[0] = 1;
  const join = (x: number, y: number, d: number) => { open[y * n + x] |= 1 << d; open[(y + DIRS[d][1]) * n + x + DIRS[d][0]] |= 1 << ((d + 2) % 4); };
  while (stack.length) { const c = stack[stack.length - 1], x = c % n, y = (c / n) | 0, ds = [0, 1, 2, 3].filter(d => { const a = x + DIRS[d][0], b = y + DIRS[d][1]; return a >= 0 && b >= 0 && a < n && b < n && !seen[b * n + a]; }); if (!ds.length) { stack.pop(); continue; } const d = c === 0 ? 0 : ds[Math.floor(r() * ds.length)]; join(x, y, d); const e = (y + DIRS[d][1]) * n + x + DIRS[d][0]; seen[e] = 1; stack.push(e); }
  for (let k = 0; k < n; k++) { const x = 1 + Math.floor(r() * (n - 2)), y = 1 + Math.floor(r() * (n - 2)); join(x, y, Math.floor(r() * 4)); } // a few loops, so there is a shorter way to find
  const boxes: number[] = [], t = wall / 2, add = (x0: number, y0: number, x1: number, y1: number) => boxes.push(Math.min(x0, x1) - t, Math.min(y0, y1) - t, Math.max(x0, x1) + t, Math.max(y0, y1) + t);
  // Joined runs of wall, so there are no seams to catch a corner on.
  for (let y = 0; y <= n; y++) { let s = -1; for (let x = 0; x <= n; x++) { const on = x < n && (y === 0 || y === n || !(open[y * n + x] & 4)); if (on && s < 0) s = x; if (!on && s >= 0) { add(s * size, y * size, x * size, y * size); s = -1; } } }
  for (let x = 0; x <= n; x++) { let s = -1; for (let y = 0; y <= n; y++) { const on = y < n && (x === 0 || x === n || !(open[y * n + x] & 8)); if (on && s < 0) s = y; if (!on && s >= 0) { add(x * size, s * size, x * size, y * size); s = -1; } } }
  return { n, size, wall, open, goal: [n >> 1, n >> 1], boxes };
}
/** Fewest cells from start to goal. */
export function shortest(m: Maze) { const d = new Int16Array(m.n * m.n).fill(-1), q = [0]; d[0] = 0; for (const c of q) for (let k = 0; k < 4; k++) if (m.open[c] & (1 << k)) { const e = c + DIRS[k][0] + DIRS[k][1] * m.n; if (d[e] < 0) { d[e] = d[c] + 1; q.push(e); } } return d[m.goal[1] * m.n + m.goal[0]]; }
export const RING = 0.385, RIM = 0.025;
/** Sumo ring: black with a white rim, on a pale floor. */
export function printRing() { const S = 1.2, w = Math.round(S / CELL), d = new Uint8Array(w * w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const r = Math.hypot((x + 0.5) * CELL - S / 2, (y + 0.5) * CELL - S / 2); d[y * w + x] = r < RING - RIM ? 240 : r < RING ? 0 : 60; } return { w, h: w, data: d, size: S }; }
