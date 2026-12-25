//! A quadcopter with its flight controller. x forward, y left, z up; metres, kilograms, seconds.
//! Motors lag, props lose thrust at speed, the frame drags, gusts blow, and the controller is a real rate PID.
pub const DT: f64 = 1.0 / 2000.0;
const G: f64 = 9.81;
type V = [f64; 3];
#[repr(C)] #[derive(Default, Clone, Copy)]
struct Spec { mass: f64, arm: f64, ix: f64, iy: f64, iz: f64, tmax: f64, tau: f64, km: f64, drag: f64, dragz: f64, rotor: f64, pitch: f64, p: f64, i: f64, d: f64, rate: f64, yaw: f64, expo: f64, tilt: f64, wind: f64, wdir: f64, gust: f64, radius: f64, tough: f64, climb: f64, drain: f64, cruise: f64 }
#[repr(C)] #[derive(Default, Clone, Copy)]
struct State { p: V, v: V, q: [f64; 4], w: V, m: [f64; 4], set: V, crash: f64, hits: f64, impact: f64, int: V, vint: f64, last: V, air: V, used: f64, volts: f64, u: [f64; 4], dterm: V }
#[repr(C)] #[derive(Default, Clone, Copy)]
struct Input { roll: f64, pitch: f64, yaw: f64, thr: f64, mode: f64, armed: f64, dead: f64 }
static mut SPEC: Spec = Spec { mass: 1.0, arm: 0.1, ix: 0.01, iy: 0.01, iz: 0.02, tmax: 5.0, tau: 0.03, km: 0.015, drag: 0.0, dragz: 0.0, rotor: 0.0, pitch: 40.0, p: 1.0, i: 1.0, d: 1.0, rate: 8.0, yaw: 4.0, expo: 0.5, tilt: 0.8, wind: 0.0, wdir: 0.0, gust: 0.0, radius: 0.1, tough: 6.0, climb: 3.0, drain: 0.0, cruise: 6.0 };
static mut ST: State = State { p: [0.0; 3], v: [0.0; 3], q: [1.0, 0.0, 0.0, 0.0], w: [0.0; 3], m: [0.0; 4], set: [0.0; 3], crash: 0.0, hits: 0.0, impact: 0.0, int: [0.0; 3], vint: 0.0, last: [0.0; 3], air: [0.0; 3], used: 0.0, volts: 1.0, u: [0.0; 4], dterm: [0.0; 3] };
static mut IN: Input = Input { roll: 0.0, pitch: 0.0, yaw: 0.0, thr: 0.0, mode: 0.0, armed: 0.0, dead: -1.0 };
/// Solid boxes, eight numbers each: centre, half sizes, cosine and sine of the turn about the vertical.
static mut BOX: Vec<f64> = Vec::new();
static mut SEED: u32 = 1;
/// Commands on their way to the motors. Filters and speed controllers hold them up for about 11 ms.
const LATE: usize = 22;
static mut PIPE: [V; LATE] = [[0.0; 3]; LATE];
static mut AT: usize = 0;
#[no_mangle] pub extern "C" fn drone_spec() -> *mut f64 { unsafe { &mut SPEC as *mut Spec as *mut f64 } }
#[no_mangle] pub extern "C" fn drone() -> *mut f64 { unsafe { &mut ST as *mut State as *mut f64 } }
#[no_mangle] pub extern "C" fn drone_in() -> *mut f64 { unsafe { &mut IN as *mut Input as *mut f64 } }
#[no_mangle] pub extern "C" fn drone_boxes(n: usize) -> *mut f64 { unsafe { BOX.clear(); BOX.resize(n * 8, 0.0); BOX.as_mut_ptr() } }
#[no_mangle] pub extern "C" fn drone_reset(x: f64, y: f64, z: f64, a: f64, seed: u32) { unsafe { ST = State { p: [x, y, z], q: [(a / 2.0).cos(), 0.0, 0.0, (a / 2.0).sin()], volts: 1.0, ..Default::default() }; SEED = seed | 1; PIPE = [[0.0; 3]; LATE]; } }
fn cross(a: V, b: V) -> V { [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] }
fn dot(a: V, b: V) -> f64 { a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
/// Rows are the body axes in world terms.
fn axes(q: [f64; 4]) -> [V; 3] { let [w, x, y, z] = q; [[1.0 - 2.0 * (y * y + z * z), 2.0 * (x * y + w * z), 2.0 * (x * z - w * y)], [2.0 * (x * y - w * z), 1.0 - 2.0 * (x * x + z * z), 2.0 * (y * z + w * x)], [2.0 * (x * z + w * y), 2.0 * (y * z - w * x), 1.0 - 2.0 * (x * x + y * y)]] }
/// Largest share of thrust each axis may take. Yaw is weak, so it gets little.
const LIMIT: V = [0.5, 0.5, 0.12];
const SX: [f64; 4] = [1.0, 1.0, -1.0, -1.0]; const SY: [f64; 4] = [1.0, -1.0, 1.0, -1.0]; const SZ: [f64; 4] = [-1.0, 1.0, 1.0, -1.0]; // front left, front right, rear left, rear right
fn curve(v: f64, e: f64) -> f64 { let v = v.clamp(-1.0, 1.0); v * (1.0 - e) + v * v * v * e }

#[no_mangle] pub extern "C" fn drone_step(n: u32) {
    let (s, st, inp) = unsafe { (&SPEC, &mut ST, &IN) }; let a = s.arm * 0.7071;
    // How fast each axis can speed up its spin at full command, used to scale the gains to the airframe.
    let auth = [4.0 * s.tmax * a / s.ix, 4.0 * s.tmax * a / s.iy, 4.0 * s.tmax * s.km / s.iz]; let hover = s.mass * G / (4.0 * s.tmax);
    for _ in 0..n {
        let b = axes(st.q); let up = [b[0][2], b[1][2], b[2][2]];
        // Flight controller
        let live = inp.armed > 0.5 && st.crash < 0.5; let mut thr = inp.thr.clamp(0.0, 1.0); let wide = inp.mode < 1.5;
        let mut set = [curve(inp.roll, s.expo) * s.rate, curve(inp.pitch, s.expo) * s.rate, -curve(inp.yaw, s.expo) * s.yaw];
        if wide {
            let (mut roll, mut pitch) = (inp.roll.clamp(-1.0, 1.0) * s.tilt, inp.pitch.clamp(-1.0, 1.0) * s.tilt);
            if inp.mode < 0.5 { // sticks ask for a speed, and the drone holds its height and place
                let k = (b[0][0] * b[0][0] + b[0][1] * b[0][1]).sqrt().max(0.1); let f = [b[0][0] / k, b[0][1] / k]; let (vf, vl) = (st.v[0] * f[0] + st.v[1] * f[1], -st.v[0] * f[1] + st.v[1] * f[0]);
                let cap = s.tilt; pitch = ((inp.pitch * s.cruise - vf) * 2.2 / G).atan().clamp(-cap, cap); roll = ((inp.roll * s.cruise + vl) * 2.2 / G).atan().clamp(-cap, cap);
                let want = (inp.thr - 0.5) * 2.0 * s.climb; let e = want - st.v[2]; st.vint = if live { (st.vint + e * DT * 1.2).clamp(-0.5, 0.5) } else { 0.0 }; thr = hover * ((1.0 + 0.55 * e + st.vint) / up[2].max(0.45)).clamp(0.15, 3.5);
            }
            let (r, p) = (up[1].atan2(up[2]), (-up[0]).atan2((up[1] * up[1] + up[2] * up[2]).sqrt())); set[0] = ((roll - r) * 9.0).clamp(-s.rate, s.rate); set[1] = ((pitch - p) * 9.0).clamp(-s.rate, s.rate);
        }
        st.set = set; let mut c = [0.0; 3]; let idle = thr < 0.04 && inp.mode > 0.5;
        for k in 0..3 { let e = set[k] - st.w[k]; let bw = if k == 2 { 7.0 } else { 22.0 }; st.int[k] = if live && !idle { (st.int[k] + e * DT).clamp(-1.5, 1.5) } else { 0.0 };
            let raw = -(st.w[k] - st.last[k]) / DT; st.last[k] = st.w[k]; st.dterm[k] += (raw - st.dterm[k]) * (DT * 628.0).min(1.0); let d = if k == 2 { 0.0 } else { s.d * 0.55 * st.dterm[k] };
            c[k] = ((s.p * bw * e + s.i * bw * 3.0 * st.int[k] + d) / auth[k]).clamp(-LIMIT[k], LIMIT[k]); }
        unsafe { let old = PIPE[AT]; PIPE[AT] = c; AT = (AT + 1) % LATE; c = old; }
        let mut u = [0.0; 4]; for i in 0..4 { u[i] = c[0] * SY[i] - c[1] * SX[i] + c[2] * SZ[i]; }
        let (lo, hi) = u.iter().fold((0.0f64, 0.0f64), |(l, h), &v| (l.min(v), h.max(v))); let sc = if hi - lo > 1.0 { 1.0 / (hi - lo) } else { 1.0 }; thr = thr.min(1.0 - hi * sc).max(-lo * sc); // keep steering when throttle runs out
        // Battery sags under load and slowly empties
        let load = st.m.iter().map(|m| m * m * m).sum::<f64>() / 4.0; st.used += load * s.drain * DT; st.volts = (1.0 - 0.14 * st.used.min(1.0) - 0.1 * load) * if st.used > 1.0 { 0.55 } else { 1.0 };
        let mut thrust = 0.0; let mut tq = [0.0; 3]; let body = |v: V| [dot(b[0], v), dot(b[1], v), dot(b[2], v)];
        let air = body([st.v[0] - st.air[0], st.v[1] - st.air[1], st.v[2] - st.air[2]]); let ground = if st.p[2] < 4.0 * s.arm { 1.0 + 0.16 * (1.0 - st.p[2].max(0.0) / (4.0 * s.arm)) } else { 1.0 };
        for i in 0..4 { st.u[i] = if live && i as f64 != inp.dead { (u[i] * sc + thr).max(0.012) } else { 0.0 }; let goal = st.u[i].sqrt() * st.volts; st.m[i] += (goal - st.m[i]) * DT / s.tau; let t = s.tmax * st.m[i] * st.m[i] * (1.0 - air[2] / s.pitch).clamp(0.2, 1.35) * ground; thrust += t; tq[0] += SY[i] * a * t; tq[1] -= SX[i] * a * t; tq[2] += SZ[i] * s.km * t; }
        let spin = st.m.iter().sum::<f64>() * 0.25; let sp = (air[0] * air[0] + air[1] * air[1] + air[2] * air[2]).sqrt();
        let fb = [-(s.drag * sp + s.rotor * spin) * air[0], -(s.drag * sp + s.rotor * spin) * air[1], thrust - s.dragz * sp * air[2]];
        let mut f = [0.0; 3]; for k in 0..3 { f[k] = b[0][k] * fb[0] + b[1][k] * fb[1] + b[2][k] * fb[2]; } f[2] -= s.mass * G;
        for k in 0..3 { tq[k] -= 0.02 * [s.ix, s.iy, s.iz][k] * 10.0 * st.w[k]; }
        // Contact: four feet on the ground, and a ball round the whole frame against boxes
        let wv = { let w = st.w; [b[0][0] * w[0] + b[1][0] * w[1] + b[2][0] * w[2], b[0][1] * w[0] + b[1][1] * w[1] + b[2][1] * w[2], b[0][2] * w[0] + b[1][2] * w[1] + b[2][2] * w[2]] };
        let mut touch = |r: V, n: V, depth: f64, st: &mut State| { let rv = cross(wv, r); let v = [st.v[0] + rv[0], st.v[1] + rv[1], st.v[2] + rv[2]]; let vn = dot(v, n); if -vn > st.impact { st.impact = -vn; } if -vn > s.tough { st.crash = 1.0; }
            let (k, d) = (s.mass * 2500.0, s.mass * 28.0); let fnn = (k * depth - d * vn).max(0.0); let vt = [v[0] - vn * n[0], v[1] - vn * n[1], v[2] - vn * n[2]]; let sl = dot(vt, vt).sqrt(); let fr = 0.5 * fnn * (sl / 0.1).tanh() / sl.max(1e-6);
            let g = [fnn * n[0] - fr * vt[0], fnn * n[1] - fr * vt[1], fnn * n[2] - fr * vt[2]]; for k in 0..3 { f[k] += g[k]; } let t = cross(r, g); for k in 0..3 { tq[k] += dot(b[k], t); } };
        for i in 0..4 { let r = { let (x, y, z) = (SX[i] * a, SY[i] * a, -0.25 * s.arm); [b[0][0] * x + b[1][0] * y + b[2][0] * z, b[0][1] * x + b[1][1] * y + b[2][1] * z, b[0][2] * x + b[1][2] * y + b[2][2] * z] }; let z = st.p[2] + r[2]; if z < 0.0 { touch(r, [0.0, 0.0, 1.0], -z, st); } }
        if st.p[2] < s.radius * 0.6 && up[2] < 0.3 { let z = st.p[2] - s.radius * 0.5; if z < 0.0 { touch([0.0, 0.0, -s.radius * 0.5], [0.0, 0.0, 1.0], -z, st); } }
        for q in unsafe { BOX.chunks_exact(8) } {
            let (dx, dy, dz) = (st.p[0] - q[0], st.p[1] - q[1], st.p[2] - q[2]); if dz.abs() > q[5] + s.radius { continue; } let l = [q[6] * dx + q[7] * dy, -q[7] * dx + q[6] * dy, dz]; if l[0].abs() > q[3] + s.radius || l[1].abs() > q[4] + s.radius { continue; }
            let near = [l[0].clamp(-q[3], q[3]), l[1].clamp(-q[4], q[4]), l[2].clamp(-q[5], q[5])]; let d = [l[0] - near[0], l[1] - near[1], l[2] - near[2]]; let m = dot(d, d).sqrt(); if m >= s.radius { continue; }
            let (n, depth) = if m > 1e-9 { ([d[0] / m, d[1] / m, d[2] / m], s.radius - m) } else { let g = [q[3] - l[0].abs(), q[4] - l[1].abs(), q[5] - l[2].abs()]; let k = if g[0] < g[1] && g[0] < g[2] { 0 } else if g[1] < g[2] { 1 } else { 2 }; let mut n = [0.0; 3]; n[k] = l[k].signum(); (n, (g[k] + s.radius).min(0.08)) };
            let w = [q[6] * n[0] - q[7] * n[1], q[7] * n[0] + q[6] * n[1], n[2]]; st.hits += DT; touch([-w[0] * s.radius, -w[1] * s.radius, -w[2] * s.radius], w, depth, st);
        }
        // Gusty wind
        let sd = unsafe { &mut SEED }; let (ws, wc) = s.wdir.sin_cos(); let mean = [wc * s.wind, ws * s.wind, 0.0]; for k in 0..3 { let mut r = 0.0; for _ in 0..3 { *sd ^= *sd << 13; *sd ^= *sd >> 17; *sd ^= *sd << 5; r += *sd as f64 / u32::MAX as f64 - 0.5; } st.air[k] += (mean[k] - st.air[k]) * DT / 0.9 + s.gust * [1.0, 1.0, 0.5][k] * r * 2.0 * (2.0 * DT / 0.9).sqrt(); }
        // Motion
        for k in 0..3 { st.v[k] += f[k] / s.mass * DT; st.p[k] += st.v[k] * DT; }
        let i = [s.ix, s.iy, s.iz]; let g = cross(st.w, [i[0] * st.w[0], i[1] * st.w[1], i[2] * st.w[2]]); for k in 0..3 { st.w[k] = (st.w[k] + (tq[k] - g[k]) / i[k] * DT).clamp(-60.0, 60.0); }
        let [w, x, y, z] = st.q; let [p, q, r] = st.w; let h = 0.5 * DT; let n = [w + h * (-x * p - y * q - z * r), x + h * (w * p + y * r - z * q), y + h * (w * q - x * r + z * p), z + h * (w * r + x * q - y * p)]; let m = n.iter().map(|v| v * v).sum::<f64>().sqrt(); st.q = [n[0] / m, n[1] / m, n[2] / m, n[3] / m];
    }
}
