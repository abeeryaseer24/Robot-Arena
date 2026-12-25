import { describe, expect, it } from 'vitest';
import { core, doubles } from './core';
import { COURSES, makeMaze, printCourse, shortest } from './arena';
import { DEFAULT_BUILD, MAZE_BUILD, specList, specOf, SUMO_BUILD } from './robot';
import { run, search, type Setup } from './match';
import { PROGRAMS, RIVALS } from './programs';
const base: Setup = { event: 'line', build: DEFAULT_BUILD, code: PROGRAMS.line[0].code, tune: {}, course: COURSES[0], seed: 1, limit: 60 };
const put = () => { core.reset(1, 1); core.floor(1, 1, 1); core.walls(0); doubles(core.spec(0), 12).set(specList(DEFAULT_BUILD)); return doubles(core.bot(0), 14); };
describe('physics', () => {
  it('reaches a little under the no-load speed on the flat', () => { const b = put(); b[8] = b[9] = 1; core.step(4000 * 3); const top = specOf(DEFAULT_BUILD).topSpeed; expect(b[3] / top).toBeGreaterThan(0.9); expect(b[3] / top).toBeLessThan(1); expect(Math.abs(b[1])).toBeLessThan(1e-6); });
  it('cannot accelerate harder than its tyres allow', () => { const b = put(), s = specOf(DEFAULT_BUILD); b[8] = b[9] = 1; core.step(200); expect(b[3] / 0.05).toBeLessThan(s.grip * s.load * 9.81 * 1.02); });
  it('spins on the spot and turns left when the right wheel leads', () => { const b = put(); b[8] = -0.3; b[9] = 0.3; core.step(4000); expect(b[2]).toBeGreaterThan(1); expect(Math.hypot(b[0], b[1])).toBeLessThan(0.02); });
  it('stops at a wall', () => { const b = put(); doubles(core.walls(1), 4).set([0.3, -1, 0.35, 1]); b[8] = b[9] = 0.6; core.step(8000); expect(b[0] + specOf(DEFAULT_BUILD).front).toBeLessThan(0.304); expect(100 * core.range(0, 0, 0, 0, 0.8, 0)).toBeCloseTo(100 * (0.3 - b[0]), 5); });
});
describe('line courses', () => {
  it('prints tape 19 mm wide', () => { const f = printCourse(COURSES[0]); let dark = 0; for (const v of f.data) dark += v / 245; expect((dark * 4e-6) / (COURSES[0].path.length * 0.01)).toBeCloseTo(0.019, 3); });
  for (const c of COURSES) it(`is finished by the starting program: ${c.name}`, () => { const r = run({ ...base, course: c }); console.log(c.name, r.outcome); expect(r.error).toBeNull(); expect(r.outcome.ok).toBe(true); });
  it('gives the same run for the same seed', () => { expect(run(base).frames).toEqual(run(base).frames); });
  it('finds faster settings by itself', () => { const a = run(base); const b = search(base, a.knobs, 24, () => {}); expect(b.best).toBeLessThan(a.outcome.time); });
  it('reports the line of an error', () => { const r = run({ ...base, code: 'function loop(bot) {\n  bot.drive(1, 1);\n  bot.nothing.here();\n}' }); expect(r.error?.line).toBe(3); });
});
describe('maze', () => {
  it('always has a way to the goal', () => { for (let s = 1; s < 40; s++) expect(shortest(makeMaze(s))).toBeGreaterThan(0); });
  for (const m of [1, 2, 3]) it(`flood fill reaches the goal of maze ${m}`, () => { const r = run({ ...base, event: 'maze', build: MAZE_BUILD, code: PROGRAMS.maze[1].code, maze: m, limit: 180 }); console.log(m, r.outcome, shortest(makeMaze(m))); expect(r.outcome.ok).toBe(true); });
  it('left hand gets a good way in', () => { const r = run({ ...base, event: 'maze', build: MAZE_BUILD, code: PROGRAMS.maze[0].code, maze: 1, limit: 180 }); console.log('hand', r.outcome); expect(r.error).toBeNull(); });
});
describe('sumo', () => { it('beats the crate, and the rivals fight back', () => { const wins = RIVALS.map(v => [1, 2, 3, 4, 5, 6].filter(seed => run({ ...base, event: 'sumo', build: SUMO_BUILD, code: PROGRAMS.sumo[0].code, rival: v.code, seed, limit: 40 }).outcome.ok).length); console.log('wins of 6', wins); expect(wins[0]).toBeGreaterThanOrEqual(5); expect(wins[2]).toBeLessThan(6); }); });
