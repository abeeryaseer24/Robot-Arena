import { core, doubles } from './core';
import { seeded } from '../ui';
import { specList, type Build } from './robot';
/** Two-a-side robot soccer, driven live. Metres; the goals are at the left and right ends. */
export const FIELD = { w: 2.4, h: 1.6, goal: 0.5, depth: 0.12 }, BALL = 0.03;
export const RC_BUILD: Build = { motor: 'n20', battery: 'lipo2', tyre: 'silicone', wheel: 36, track: 100, sensors: 2, spacing: 20, reach: 45 };
export interface Hand { go: number; turn: number; kick: boolean }
export type Level = 'easy' | 'fair' | 'hard'; const PACE: Record<Level, number> = { easy: 0.45, fair: 0.7, hard: 1 };
const t = 0.05, { w: FW, h: FH, goal: GW, depth: GD } = FIELD, lo = (FH - GW) / 2, hi = (FH + GW) / 2;
export const WALLS: number[] = [-GD, -t, FW + GD, 0, -GD, FH, FW + GD, FH + t, -GD - t, lo, -GD, hi, FW + GD, lo, FW + GD + t, hi, -GD, 0, 0, lo, -GD, hi, 0, FH, FW, 0, FW + GD, lo, FW, hi, FW + GD, FH];
/** Players 0 and 2 shoot to the right, 1 and 3 to the left. */
export class Match {
  score: [number, number] = [0, 0]; clock = 120; wait = 1.2; over = false; last = ''; private ready = [0, 0, 0, 0]; private still = 0; private turn = 0; private dice = seeded(1); private mark = [0, 0]; bots: Float64Array[]; ball: Float64Array; spec: number[];
  constructor(public count: 2 | 4, build: Build, public seed = 1) { core.reset(count, seed); this.dice = seeded(seed * 97 + 5); this.spec = specList(build, 0.12); for (let i = 0; i < 4; i++) doubles(core.spec(i), 12).set(this.spec); doubles(core.walls(WALLS.length / 4), WALLS.length).set(WALLS); core.floor(1, 1, 1); this.bots = [0, 1, 2, 3].map(i => doubles(core.bot(i), 14)); this.ball = doubles(core.ball(), 8); this.place(); }
  place() { const s: [number, number, number][] = [[0.7, FH / 2, 0], [FW - 0.7, FH / 2, Math.PI], [0.28, FH / 2 + 0.05, 0], [FW - 0.28, FH / 2 - 0.05, Math.PI]]; this.bots.forEach((b, i) => { b.fill(0); b.set(s[i]); }); this.ball.set([FW / 2, FH / 2 + (this.seed++ % 2 ? 0.02 : -0.02), 0, 0, BALL, 0.046, 1, 0]); this.wait = 1.2; }
  /** One control tick of 1/200 s. */
  tick(h: Hand[]) {
    if (this.over) return ''; const dt = 1 / 200; this.wait = Math.max(0, this.wait - dt); if (!this.wait) this.clock = Math.max(0, this.clock - dt);
    this.turn = this.dice() < 0.5 ? 1 : 0; for (let k = 0; k < this.count; k++) { const i = this.turn ? this.count - 1 - k : k, b = this.bots[i], q = h[i], go = this.wait ? 0 : q.go, turn = this.wait ? 0 : q.turn; b[8] = Math.max(-1, Math.min(1, go + turn)); b[9] = Math.max(-1, Math.min(1, go - turn)); this.ready[i] = Math.max(0, this.ready[i] - dt); if (q.kick && !this.ready[i] && !this.wait) { const c = Math.cos(b[2]), s = Math.sin(b[2]), dx = this.ball[0] - b[0], dy = this.ball[1] - b[1], f = c * dx + s * dy, l = -s * dx + c * dy; if (f > 0 && f < this.spec[1] + BALL + 0.022 && Math.abs(l) < this.spec[3]) { this.ball[2] += c * 1.7; this.ball[3] += s * 1.7; this.ready[i] = 1.2; } } }
    core.step(20); if (Math.hypot(this.ball[0] - this.mark[0], this.ball[1] - this.mark[1]) > 0.08) { this.mark = [this.ball[0], this.ball[1]]; this.still = 0; } else if (!this.wait) this.still += dt;
    if (this.still > 4) { this.still = 0; const up = this.ball[1] < FH / 2 ? 1 : -1; this.ball.set([FW / 2, FH / 2 + up * (0.3 + 0.1 * (this.seed++ % 4)), 0, 0]); return 'drop'; } // jammed, so the referee drops it somewhere free
    const x = this.ball[0], side = x < -BALL ? 1 : x > FW + BALL ? 0 : -1; if (side >= 0) { this.score[side as 0 | 1]++; this.last = side ? 'red' : 'blue'; this.place(); return 'goal'; } if (!this.clock) { this.over = true; return 'end'; } return '';
  }
}
/** A computer player. The one nearer the ball goes for it, the other keeps goal. */
export function brain(m: Match, i: number, level: Level, out: Hand) {
  const right = i % 2 === 0, b = m.bots[i], mate = m.count === 4 ? m.bots[(i + 2) % 4] : null, [bx, by, vx, vy] = m.ball, gx = right ? FW + 0.05 : -0.05, own = right ? 0 : FW, far = (q: Float64Array) => Math.hypot(q[0] - bx, q[1] - by), keeper = mate ? i > 1 && far(b) > 0.35 : false, lead = level === 'easy' ? 0 : 0.25, px = bx + vx * lead, py = by + vy * lead;
  let tx: number, ty: number, fast = PACE[level]; const ax = gx - px, ay = FH / 2 - py, L = Math.hypot(ax, ay), ux = ax / L, uy = ay / L, behind = (b[0] - px) * ux + (b[1] - py) * uy, off = Math.abs(-(b[0] - px) * uy + (b[1] - py) * ux);
  if (keeper) { tx = own + (right ? 0.16 : -0.16); ty = Math.max(FH / 2 - 0.2, Math.min(FH / 2 + 0.2, py)); fast *= Math.min(1, Math.hypot(tx - b[0], ty - b[1]) * 5); }
  else if (behind < -0.03 && off < 0.05) { tx = px + ux * 0.25; ty = py + uy * 0.25; } else { const s = behind > -0.08 ? Math.sign(-(b[0] - px) * uy + (b[1] - py) * ux) || 1 : 0; tx = px - ux * 0.17 - uy * 0.15 * s; ty = py - uy * 0.17 + ux * 0.15 * s; }
  ty = Math.max(0.07, Math.min(FH - 0.07, ty)); tx = Math.max(0.07, Math.min(FW - 0.07, tx)); let e = Math.atan2(ty - b[1], tx - b[0]) - b[2]; e = Math.atan2(Math.sin(e), Math.cos(e)); let dir = 1; if (Math.abs(e) > 1.9) { dir = -1; e = e > 0 ? e - Math.PI : e + Math.PI; }
  out.go = dir * fast * Math.max(0, Math.cos(e)) ** 2 * 0.75; out.turn = Math.max(-0.5, Math.min(0.5, -e * 0.42 + b[5] * 0.018)) * Math.min(1, fast + 0.2); out.kick = !keeper && Math.abs(Math.atan2(ay, ax) - b[2]) < 0.35 && level !== 'easy';
}
