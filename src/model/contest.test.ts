import { expect, it } from 'vitest';
import { COURSES } from './arena';
import { freshBuild, run } from './match';
import { PROGRAMS } from './programs';
for (const c of COURSES) it(`contest program finishes ${c.id}`, () => { const r = run({ event: 'line', build: freshBuild('line'), code: PROGRAMS.line.find(p => p.id === 'contest')!.code, tune: {}, course: c, seed: 1, limit: 90 }, false); console.log(c.id, r.outcome.note, r.outcome.time.toFixed(2), r.outcome.score.toFixed(2)); expect(r.outcome.ok).toBe(true); });
