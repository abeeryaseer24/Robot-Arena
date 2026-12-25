import type { EventId } from './arena';
/** Starting programs. Each one works, and leaves room to improve. */
export interface Program { id: string; name: string; code: string }
export const PROGRAMS: Record<EventId, Program[]> = {
  line: [
    { id: 'pd', name: 'PD control', code: `// loop() runs 200 times a second.
// bot.line is where the tape is under the sensor bar:
// -1 far left, 0 in the middle, 1 far right, null when lost.

function loop(bot) {
  const speed = bot.tune('Speed', 0.38, 0, 1);
  const kp = bot.tune('Kp', 0.45, 0, 2);
  const kd = bot.tune('Kd', 0.03, 0, 0.2);

  // Lost the line? Turn back towards the side it left from.
  let error = bot.line;
  if (error === null) error = 1.3 * Math.sign(bot.memory.last || 0);

  const change = (error - (bot.memory.last || 0)) * 200;
  bot.memory.smooth = 0.8 * (bot.memory.smooth || 0) + 0.2 * change;
  const turn = kp * error + kd * bot.memory.smooth;
  bot.drive(speed + turn, speed - turn);

  bot.memory.last = error;
  bot.plot('error', error);
  bot.plot('turn', turn);
}
` },
    { id: 'contest', name: 'Contest ready', code: `// Reads the floor itself, so it copes with white lines on black,
// crossroads and gaps.

function loop(bot) {
  const m = bot.memory;
  const speed = bot.tune('Speed', 0.36, 0, 1);
  const kp = bot.tune('Kp', 0.5, 0, 2);
  const kd = bot.tune('Kd', 0.03, 0, 0.2);

  const n = bot.sensors.length;
  const edges = (bot.sensors[0] + bot.sensors[n - 1]) / 2;
  const middle = Math.max(...bot.sensors.slice(1, n - 1));
  const lowest = Math.min(...bot.sensors);
  // Dark at both ends with a light spot between them: colours are swapped.
  if (edges > 0.75 && lowest < 0.5) m.swapped = true;
  if (edges < 0.25 && middle > 0.5) m.swapped = false;

  let sum = 0, at = 0;
  bot.sensors.forEach((s, i) => {
    const dark = m.swapped ? 1 - s : s;
    if (dark > 0.2) { sum += dark; at += dark * i; }
  });

  let error = m.last || 0;
  const all = sum > n - 1.2;                 // a crossroad, or the edge of a swap
  if (all) error = 0;
  else if (sum > 0.3) { error = (at / sum) / ((n - 1) / 2) - 1; m.seen = bot.time; }
  else if (bot.time - (m.seen || 0) < 0.12 && Math.abs(error) < 0.5) error = 0; // a gap
  else error = 1.3 * Math.sign(error);

  const change = (error - (m.before || 0)) * 200;
  m.before = error;
  m.smooth = 0.8 * (m.smooth || 0) + 0.2 * change;
  const turn = kp * error + kd * m.smooth;
  bot.drive(speed + turn, speed - turn);

  if (!all && sum > 0.3) m.last = error;
  bot.plot('error', error);
  bot.plot('swapped', m.swapped ? 1 : 0);
}
` },
    { id: 'bang', name: 'Simple left or right', code: `// The first program everyone writes. It works, and it wobbles.

function loop(bot) {
  if (bot.line === null) return;      // keep doing the last thing
  if (bot.line < -0.2) bot.drive(0.05, 0.3);
  else if (bot.line > 0.2) bot.drive(0.3, 0.05);
  else bot.drive(0.28, 0.28);
  bot.plot('error', bot.line);
}
` },
  ],
  maze: [
    { id: 'hand', name: 'Left hand on the wall', code: `// Drives one cell at a time and always prefers the left.
// Distances are in cm, headings in degrees, one cell is 18 cm.

function loop(bot) {
  const m = bot.memory;
  const speed = bot.tune('Speed', 0.4, 0.1, 1);
  if (!m.job) { m.aim = 0; m.job = 'go'; m.from = 0; }
  const gone = (bot.wheels.left + bot.wheels.right) / 2 - m.from;

  if (m.job === 'go') {
    const wall = (gone > 9 && bot.distance.front < 5);
    if (gone >= 18 || wall) { m.job = 'choose'; bot.drive(0, 0); m.wait = bot.time + 0.12; return; }
    // Steer to the heading, and away from a side wall that is too near.
    let e = (bot.heading - m.aim) * 0.02;
    if (bot.distance.left < 9) e += (5.4 - bot.distance.left) * 0.04;
    if (bot.distance.right < 9) e -= (5.4 - bot.distance.right) * 0.04;
    const s = Math.min(speed, 0.1 + 0.05 * Math.max(0, 18 - gone));
    bot.drive(s + e, s - e);
  } else if (m.job === 'choose') {
    // A wall ahead shows exactly where the middle of the cell is: 4.4 cm away.
    const off = bot.distance.front < 12 ? bot.distance.front - 4.4 : 0;
    if (Math.abs(off) > 0.4 && bot.time < m.wait + 0.8) return bot.drive(0.03 * off, 0.03 * off);
    if (bot.time < m.wait) return bot.drive(0, 0);
    if (bot.distance.left > 12) m.aim += 90;
    else if (bot.distance.front > 12) m.aim += 0;
    else if (bot.distance.right > 12) m.aim -= 90;
    else m.aim += 180;
    m.job = 'turn';
  } else {
    const e = m.aim - bot.heading;
    if (Math.abs(e) < 1.5) { m.job = 'go'; m.from = (bot.wheels.left + bot.wheels.right) / 2; return; }
    const t = Math.sign(e) * Math.min(0.5, 0.05 + Math.abs(e) * 0.008);
    bot.drive(-t, t);
  }
}
` },
    { id: 'flood', name: 'Flood fill', code: `// Keeps a map. Every cell gets its distance to the goal through
// the walls seen so far, and the robot always steps downhill.
// Start is cell (0, 0) facing north, the goal is cell (4, 4).

const N = 8, STEP = [[0, 1], [1, 0], [0, -1], [-1, 0]];   // north, east, south, west

function flood(walls) {
  const d = new Array(N * N).fill(99), queue = [4 * N + 4];
  d[queue[0]] = 0;
  for (const c of queue) for (let k = 0; k < 4; k++) {
    const x = c % N + STEP[k][0], y = Math.floor(c / N) + STEP[k][1];
    if (x < 0 || y < 0 || x >= N || y >= N || walls[c] & (1 << k)) continue;
    if (d[y * N + x] === 99) { d[y * N + x] = d[c] + 1; queue.push(y * N + x); }
  }
  return d;
}
function mark(walls, x, y, k) {
  walls[y * N + x] |= 1 << k;
  const a = x + STEP[k][0], b = y + STEP[k][1];
  if (a >= 0 && b >= 0 && a < N && b < N) walls[b * N + a] |= 1 << ((k + 2) % 4);
}

function loop(bot) {
  const m = bot.memory;
  const speed = bot.tune('Speed', 0.4, 0.1, 1);
  if (!m.job) { m.job = 'choose'; m.aim = 0; m.from = 0; m.x = 0; m.y = 0; m.face = 0; m.wait = 0; m.walls = new Array(N * N).fill(0); }
  const gone = (bot.wheels.left + bot.wheels.right) / 2 - m.from;

  if (m.job === 'go') {
    if (gone >= 18 || (gone > 9 && bot.distance.front < 5)) {
      m.x += STEP[m.face][0]; m.y += STEP[m.face][1];
      m.job = 'choose'; m.wait = bot.time + 0.12; bot.drive(0, 0); return;
    }
    let e = (bot.heading - m.aim) * 0.02;
    if (bot.distance.left < 9) e += (5.4 - bot.distance.left) * 0.04;
    if (bot.distance.right < 9) e -= (5.4 - bot.distance.right) * 0.04;
    const s = Math.min(speed, 0.1 + 0.05 * Math.max(0, 18 - gone));
    bot.drive(s + e, s - e);
  } else if (m.job === 'choose') {
    // A wall ahead shows exactly where the middle of the cell is: 4.4 cm away.
    const off = bot.distance.front < 12 ? bot.distance.front - 4.4 : 0;
    if (Math.abs(off) > 0.4 && bot.time < m.wait + 0.8) return bot.drive(0.03 * off, 0.03 * off);
    if (bot.time < m.wait) return bot.drive(0, 0);
    if (bot.distance.left < 12) mark(m.walls, m.x, m.y, (m.face + 3) % 4);
    if (bot.distance.front < 12) mark(m.walls, m.x, m.y, m.face);
    if (bot.distance.right < 12) mark(m.walls, m.x, m.y, (m.face + 1) % 4);
    const d = flood(m.walls), here = m.y * N + m.x;
    let pick = -1, low = 99;
    for (const turn of [0, 1, 3, 2]) {
      const k = (m.face + turn) % 4, x = m.x + STEP[k][0], y = m.y + STEP[k][1];
      if (x < 0 || y < 0 || x >= N || y >= N || m.walls[here] & (1 << k)) continue;
      if (d[y * N + x] < low) { low = d[y * N + x]; pick = turn; }
    }
    if (pick < 0) return bot.drive(0, 0);
    m.aim -= [0, 90, 180, -90][pick]; m.face = (m.face + pick) % 4; m.job = 'turn';
    bot.plot('cells to go', d[here]);
  } else {
    const e = m.aim - bot.heading;
    if (Math.abs(e) < 1.5) { m.job = 'go'; m.from = (bot.wheels.left + bot.wheels.right) / 2; return; }
    const t = Math.sign(e) * Math.min(0.5, 0.05 + Math.abs(e) * 0.008);
    bot.drive(-t, t);
  }
}
` },
  ],
  sumo: [
    { id: 'hunter', name: 'Search and push', code: `// The ring is black with a white rim, so a sensor near 0 means danger.
// bot.distance is in cm and reads up to 80 in front, 50 to the sides.

function loop(bot) {
  const m = bot.memory;
  const push = bot.tune('Push', 0.9, 0, 1);
  const spin = bot.tune('Search spin', 0.35, 0, 1);

  if (bot.sensors.some(s => s < 0.4)) { m.back = bot.time + 0.25; m.side = bot.sensors[0] < 0.4 ? 1 : -1; }
  if (bot.time < m.back) return bot.drive(-0.8 * (1 - 0.4 * m.side), -0.8 * (1 + 0.4 * m.side));

  if (bot.distance.front < 60) { m.side = m.side || 1; bot.drive(push, push); }
  else if (bot.distance.left < 45) { m.side = -1; bot.drive(-0.5, 0.5); }
  else if (bot.distance.right < 45) { m.side = 1; bot.drive(0.5, -0.5); }
  else bot.drive(spin * (m.side || 1), -spin * (m.side || 1));
  bot.plot('front, cm', bot.distance.front);
}
` },
  ],
};
export const RIVALS: Program[] = [
  { id: 'crate', name: 'Crate', code: 'function loop(bot) { bot.drive(0, 0); }' },
  { id: 'crab', name: 'Crab', code: `function loop(bot) { const m = bot.memory;
  if (bot.sensors.some(s => s < 0.4)) { m.back = bot.time + 0.22; m.s = bot.sensors[0] < 0.4 ? 1 : -1; }
  if (bot.time < m.back) return bot.drive(-0.9 * (1 - 0.5 * m.s), -0.9 * (1 + 0.5 * m.s));
  if (bot.time < 0.5) return bot.drive(0.9, 0.35);
  const d = bot.distance;
  if (d.front < 65) return bot.drive(1, 1);
  if (d.left < 48) return bot.drive(-0.6, 0.6);
  if (d.right < 48) return bot.drive(0.6, -0.6);
  bot.drive(0.62, 0.3); }` },
  { id: 'bull', name: 'Bull', code: `function loop(bot) { const m = bot.memory;
  if (bot.sensors.some(s => s < 0.4)) m.back = bot.time + 0.35;
  if (bot.time < m.back) return bot.drive(-0.7, -0.35);
  if (bot.distance.front < 50) bot.drive(0.75, 0.75); else bot.drive(0.28, -0.28); }` },
];
