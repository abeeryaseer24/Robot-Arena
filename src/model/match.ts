import { bytesAt, core, doubles } from './core';
import { CELL, makeMaze, printCourse, printRing, RING, type Course, type EventId } from './arena';
import { DEFAULT_BUILD, sensorOffsets, specList, SUMO_BUILD, type Build } from './robot';
/** Runs a whole attempt at once and records it, so the page can replay it at any speed. */
export const HZ = 200, KEEP = 100, STRIDE = 19; // control rate, saved frames per second, numbers per robot and frame
export interface Setup { event: EventId; build: Build; code: string; tune: Record<string, number>; course?: Course; maze?: number; rival?: string; rivalBuild?: Build; seed: number; limit: number }
export interface Knob { name: string; value: number; min: number; max: number }
export interface Outcome { ok: boolean; time: number; note: string; score: number }
export interface Recording { frames: Float32Array; bots: number; count: number; outcome: Outcome; knobs: Knob[]; plots: Record<string, Float32Array>; prints: { t: number; text: string }[]; error: { text: string; line: number } | null; best: number }
/** What the code sees. Everything is in units a builder would use: centimetres, degrees, seconds. */
export interface Bot {
  sensors: number[]; line: number | null; distance: { left: number; front: number; right: number }; heading: number; wheels: { left: number; right: number }; time: number; bumped: boolean; memory: Record<string, any>;
  drive(left: number, right: number): void; tune(name: string, value: number, min?: number, max?: number): number; plot(name: string, value: number): void; print(...what: unknown[]): void;
}
type Loop = (bot: Bot) => void;
export function compile(code: string): Loop {
  const make = new Function(`"use strict";const self=undefined,window=undefined,fetch=undefined,postMessage=undefined,importScripts=undefined,XMLHttpRequest=undefined,WebSocket=undefined;${code}\n;if (typeof loop !== 'function') throw new Error('Write a function called loop(bot).'); return loop;`); return make() as Loop;
}
/** Finds the line in the person's own code where an error happened. */
export function lineOf(e: unknown): number { const s = String((e as Error)?.stack ?? ''), m = /<anonymous>:(\d+):\d+/.exec(s) ?? /Function:(\d+):\d+/.exec(s); return m ? Math.max(0, +m[1] - 2) : 0; } // the wrapper adds two lines above

export function run(s: Setup, record = true): Recording {
  const two = s.event === 'sumo', bots = two ? 2 : 1, builds = [s.build, s.rivalBuild ?? SUMO_BUILD], extra = two ? 0.22 : 0; core.reset(bots, s.seed * 7919 + 17);
  const maze = s.event === 'maze' ? makeMaze(s.maze ?? 1) : null, course = s.event === 'line' ? s.course! : null;
  if (course) { const f = printCourse(course); bytesAt(core.floor(f.w, f.h, CELL), f.data.length).set(f.data); } else if (two) { const f = printRing(); bytesAt(core.floor(f.w, f.h, CELL), f.data.length).set(f.data); } else core.floor(1, 1, 1);
  if (maze) doubles(core.walls(maze.boxes.length / 4), maze.boxes.length).set(maze.boxes); else core.walls(0);
  for (let i = 0; i < bots; i++) doubles(core.spec(i), 12).set(specList(builds[i], extra));
  const st = [0, 1].map(i => doubles(core.bot(i), 14)), knobs: Knob[] = [], plots: Record<string, number[]> = {}, prints: { t: number; text: string }[] = [], frames: number[] = [], outcome: Outcome = { ok: false, time: 0, note: '', score: 0 }; let error: Recording['error'] = null;
  if (course) { const p = course.path, a = Math.atan2(p[3][1] - p[0][1], p[3][0] - p[0][0]); st[0].set([p[0][0], p[0][1], a]); } else if (maze) st[0].set([maze.size / 2, maze.size / 2 - 0.01, Math.PI / 2]); else { const t = (s.seed % 7) * 0.35 - 1, c = 0.6; st[0].set([c - 0.2, c, Math.PI + t]); st[1].set([c + 0.2, c, t * 0.7]); }
  const loops: (Loop | null)[] = [null, null]; try { loops[0] = compile(s.code); } catch (e) { error = { text: (e as Error).message, line: 0 }; } if (two) loops[1] = compile(s.rival ?? 'function loop(){}');
  let lastLine = [0, 0], time = 0, plotNow: Record<string, number> = {}; const offs = builds.map(sensorOffsets), angle0 = st.map(b => b[2]);
  const api = [0, 1].map(i => { const b = builds[i]; const bot: Bot = { sensors: new Array(b.sensors).fill(0), line: 0, distance: { left: 0, front: 0, right: 0 }, heading: 0, wheels: { left: 0, right: 0 }, time: 0, bumped: false, memory: {},
    drive: (l, r) => { const q = st[i], f = (v: number) => (Number.isFinite(+v) ? Math.max(-1, Math.min(1, +v)) : 0); q[8] = f(l); q[9] = f(r); },
    tune: (name, value, min = 0, max = value > 0 ? value * 3 : 1) => { name = String(name); if (i) return value; if (!knobs.some(k => k.name === name) && knobs.length < 10) knobs.push({ name, value: s.tune[name] ?? value, min, max }); return s.tune[name] ?? value; },
    plot: (name, v) => { if (!i && record) plotNow[String(name)] = +v; }, print: (...w) => { if (!i && record && prints.length < 400) prints.push({ t: time, text: w.map(x => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' ') }); } }; return bot; });
  const sense = (i: number) => {
    const b = builds[i], q = st[i], a = api[i]; let sum = 0, at = 0; offs[i].forEach((o, k) => { const v = core.dark(i, b.reach / 1000, o, 0.02); a.sensors[k] = v; if (v > 0.18) { sum += v; at += v * k; } }); const mid = (b.sensors - 1) / 2;
    if (sum > 0.3) { a.line = mid ? (at / sum - mid) / mid : 0; lastLine[i] = a.line; } else a.line = null; // −1 is far left, 1 is far right
    const f = (specs[i][1] ?? 0.05) - 0.005; a.distance.front = 100 * core.range(i, f, 0, 0, 0.8, 0.012); a.distance.left = 100 * core.range(i, 0.02, 0.03, Math.PI / 2, 0.5, 0.012); a.distance.right = 100 * core.range(i, 0.02, -0.03, -Math.PI / 2, 0.5, 0.012);
    a.heading = ((q[2] - angle0[i]) * 180) / Math.PI; a.wheels.left = q[10] * 100; a.wheels.right = q[11] * 100; a.time = time; a.bumped = q[12] > 0; q[12] = 0;
  };
  const specs = builds.map(b => specList(b, extra)); let idx = 0, lap = 0, off = 0, firstLap = 0, bestLap = Infinity, lapAt = 0, done = false, quiet = 0; const every = HZ / KEEP, sub = Math.round(4000 / HZ), max = Math.min(180, s.limit) * HZ;
  for (let k = 0; k <= max && !done && !error; k++) {
    time = k / HZ; for (let i = 0; i < bots; i++) { sense(i); try { loops[i]!(api[i]); } catch (e) { if (i) st[1].fill(0, 8, 10); else { error = { text: (e as Error).message, line: lineOf(e) }; break; } } }
    if (record && k % every === 0) { for (let i = 0; i < bots; i++) { const q = st[i], a = api[i]; frames.push(q[0], q[1], q[2], q[10], q[11], q[8], q[9], q[13], a.distance.left, a.distance.front, a.distance.right); for (let j = 0; j < 8; j++) frames.push(a.sensors[j] ?? 0); } for (const n of new Set([...Object.keys(plots), ...Object.keys(plotNow)])) { const p = (plots[n] ??= []); while (p.length < k / every) p.push(NaN); p.push(plotNow[n] ?? NaN); } plotNow = {}; }
    core.step(sub); const q = st[0]; if (!Number.isFinite(q[0])) { outcome.note = 'The robot left the building.'; break; }
    if (course) {
      const p = course.path, n = p.length; let b = idx, bd = Infinity; for (let j = -8; j < 26; j++) { const e = (idx + j + n) % n, d = Math.hypot(q[0] - p[e][0], q[1] - p[e][1]); if (d < bd) { bd = d; b = e; } } if (b < n * 0.2 && idx > n * 0.8) lap++; else if (b > n * 0.8 && idx < n * 0.2) lap--; idx = b; outcome.score = lap + idx / n;
      if (lap > 0 && firstLap < lap) { firstLap = lap; bestLap = Math.min(bestLap, time - lapAt); lapAt = time; if (lap >= 2) { done = true; outcome.ok = true; outcome.time = bestLap; outcome.note = 'Two laps finished.'; } }
      off = bd > 0.13 ? off + 1 / HZ : 0; if (off > 0.8) { done = true; outcome.note = `Lost the line ${Math.round(((outcome.score % 1) + 1) % 1 * 100)}% of the way round.`; }
    } else if (maze) {
      const cx = Math.floor(q[0] / maze.size), cy = Math.floor(q[1] / maze.size); outcome.score = -Math.hypot(cx - maze.goal[0], cy - maze.goal[1]); if (cx === maze.goal[0] && cy === maze.goal[1] && Math.hypot(q[0] - (cx + 0.5) * maze.size, q[1] - (cy + 0.5) * maze.size) < 0.055) { done = true; outcome.ok = true; outcome.time = time; outcome.note = 'Reached the goal.'; }
    } else { const outside = [0, 1].map(i => Math.hypot(st[i][0] - 0.6, st[i][1] - 0.6) > RING - 0.01); if (outside[0] || outside[1]) { done = true; outcome.ok = outside[1] && !outside[0]; outcome.time = time; outcome.note = outcome.ok ? 'You pushed the rival out.' : outside[0] && outside[1] ? 'Both robots left the ring.' : 'Your robot left the ring.'; } outcome.score = outcome.ok ? 1 : 0; }
    quiet = Math.hypot(q[3], q[4]) < 0.004 && Math.abs(q[5]) < 0.05 ? quiet + 1 / HZ : 0; if (!two && quiet > 4) { done = true; outcome.note = 'The robot stopped moving.'; }
  }
  if (error) outcome.note = 'The code stopped with an error.'; else if (!done && !outcome.note) outcome.note = two ? 'Time is up. Nobody left the ring.' : 'Time is up.'; if (!outcome.ok) outcome.time = time;
  return { frames: Float32Array.from(frames), bots, count: frames.length / STRIDE / bots, outcome, knobs, plots: Object.fromEntries(Object.entries(plots).slice(0, 6).map(([k, v]) => [k, Float32Array.from(v)])), prints, error, best: outcome.ok ? outcome.time : Infinity };
}
/** Tries many small changes to the sliders and keeps the ones that give a faster run. */
export function search(s: Setup, knobs: Knob[], tries: number, tell: (done: number, best: number, tune: Record<string, number>) => void) {
  const cost = (t: Record<string, number>) => { let c = 0; for (const seed of [s.seed, s.seed + 1]) { const r = run({ ...s, tune: t, seed }, false).outcome; c += r.ok ? r.time : 1000 - r.score * 100; } return c / 2; };
  let tune = Object.fromEntries(knobs.map(k => [k.name, k.value])), best = cost(tune), size = 0.22, x = 12345; const rnd = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; };
  for (let i = 0; i < tries; i++) { const t = { ...tune }; for (const k of knobs) if (knobs.length < 3 || rnd() < 0.6) t[k.name] = Math.max(k.min, Math.min(k.max, t[k.name] + (rnd() + rnd() - 1) * size * (k.max - k.min))); const c = cost(t); if (c < best) { best = c; tune = t; size = Math.min(0.3, size * 1.3); } else size = Math.max(0.02, size * 0.96); if (i % 4 === 3 || i === tries - 1) tell(i + 1, best, tune); }
  return { tune, best };
}
export const freshBuild = (e: EventId): Build => ({ ...(e === 'sumo' ? SUMO_BUILD : DEFAULT_BUILD) });
