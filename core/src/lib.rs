//! Physics for Robot Arena, compiled to WebAssembly.
//! Two-wheeled robots with DC motors and tyres that slip, reflectance sensors over a printed floor,
//! distance sensors, and contact with walls and with each other. Metres, kilograms, seconds.
#![allow(static_mut_refs)] // one arena, one thread

mod drone;
mod soft;

pub const DT: f64 = 1.0 / 4000.0;
const G: f64 = 9.81;
const SLIP: f64 = 0.02; // m/s of slip at which a tyre reaches about three quarters of its grip

/// Fixed numbers of a robot, set from the page.
#[repr(C)] #[derive(Default, Clone, Copy)]
struct Spec { mass: f64, front: f64, rear: f64, half_w: f64, half_track: f64, wheel_r: f64, stall: f64, free: f64, grip: f64, wheel_j: f64, load: f64, inertia: f64 }
/// Position of the axle centre, heading, velocity in the body frame, turn rate and wheel speeds.
#[repr(C)] #[derive(Default, Clone, Copy)]
struct Bot { x: f64, y: f64, a: f64, vx: f64, vy: f64, w: f64, wl: f64, wr: f64, ul: f64, ur: f64, dl: f64, dr: f64, bump: f64, slip: f64 }
/// A rolling ball. `on` is zero when the event has no ball.
#[repr(C)] #[derive(Default, Clone, Copy)]
struct Ball { x: f64, y: f64, vx: f64, vy: f64, r: f64, mass: f64, on: f64, touch: f64 }
#[derive(Default)]
struct World { spec: [Spec; 4], bot: [Bot; 4], ball: Ball, count: usize, floor: Vec<u8>, fw: usize, fh: usize, cell: f64, walls: Vec<f64>, seed: u32 }
static mut WORLD: Option<World> = None;
fn world() -> &'static mut World { unsafe { WORLD.get_or_insert_with(World::default) } }

#[no_mangle] pub extern "C" fn spec(i: usize) -> *mut f64 { &mut world().spec[i] as *mut Spec as *mut f64 }
#[no_mangle] pub extern "C" fn bot(i: usize) -> *mut f64 { &mut world().bot[i] as *mut Bot as *mut f64 }
#[no_mangle] pub extern "C" fn ball() -> *mut f64 { &mut world().ball as *mut Ball as *mut f64 }
#[no_mangle] pub extern "C" fn reset(count: usize, seed: u32) { let w = world(); w.bot = Default::default(); w.ball = Default::default(); w.count = count.min(4); w.seed = seed | 1; }
/// Allocates the floor picture: one byte per cell, 0 for white and 255 for black.
#[no_mangle] pub extern "C" fn floor(w: usize, h: usize, cell: f64) -> *mut u8 { let q = world(); q.fw = w; q.fh = h; q.cell = cell; q.floor.clear(); q.floor.resize(w * h, 0); q.floor.as_mut_ptr() }
/// Allocates wall boxes, four numbers each: x0, y0, x1, y1.
#[no_mangle] pub extern "C" fn walls(n: usize) -> *mut f64 { let q = world(); q.walls.clear(); q.walls.resize(n * 4, 0.0); q.walls.as_mut_ptr() }

fn noise(seed: &mut u32) -> f64 { // roughly normal, spread of one
    let mut s = 0.0; for _ in 0..6 { *seed ^= *seed << 13; *seed ^= *seed >> 17; *seed ^= *seed << 5; s += *seed as f64 / u32::MAX as f64; } (s - 3.0) * 1.414
}
/// Darkness under a sensor, 0 to 1, averaged over a spot about 6 mm across.
#[no_mangle] pub extern "C" fn dark(i: usize, fwd: f64, left: f64, spread: f64) -> f64 {
    let q = world(); let b = q.bot[i]; let (s, c) = b.a.sin_cos(); let (x, y) = (b.x + c * fwd - s * left, b.y + s * fwd + c * left);
    let mut sum = 0.0; let mut wt = 0.0;
    for j in -1i32..=1 { for k in -1i32..=1 {
        let g = [1.0, 0.6][(j != 0) as usize] * [1.0, 0.6][(k != 0) as usize];
        let (u, v) = (((x + j as f64 * 0.0022) / q.cell).floor(), ((y + k as f64 * 0.0022) / q.cell).floor());
        wt += g; if u >= 0.0 && v >= 0.0 && (u as usize) < q.fw && (v as usize) < q.fh { sum += g * q.floor[v as usize * q.fw + u as usize] as f64 / 255.0; }
    } }
    (sum / wt + spread * noise(&mut q.seed)).clamp(0.0, 1.0)
}
fn slab(ox: f64, oy: f64, dx: f64, dy: f64, x0: f64, y0: f64, x1: f64, y1: f64) -> f64 {
    let (mut lo, mut hi) = (0.0f64, f64::INFINITY);
    for (o, d, a, b) in [(ox, dx, x0, x1), (oy, dy, y0, y1)] {
        if d.abs() < 1e-12 { if o < a || o > b { return f64::INFINITY; } } else { let (t, u) = ((a - o) / d, (b - o) / d); lo = lo.max(t.min(u)); hi = hi.min(t.max(u)); }
    }
    if lo <= hi { lo } else { f64::INFINITY }
}
/// Distance in metres from a point on the robot to the nearest wall or rival, up to `range`.
#[no_mangle] pub extern "C" fn range(i: usize, fwd: f64, left: f64, angle: f64, range: f64, spread: f64) -> f64 {
    let q = world(); let b = q.bot[i]; let (s, c) = b.a.sin_cos(); let (x, y) = (b.x + c * fwd - s * left, b.y + s * fwd + c * left); let (dy, dx) = (b.a + angle).sin_cos();
    let mut best = range; for w in q.walls.chunks_exact(4) { best = best.min(slab(x, y, dx, dy, w[0], w[1], w[2], w[3])); }
    for j in 0..q.count { if j == i { continue; } let (o, p) = (q.bot[j], q.spec[j]); let (s, c) = o.a.sin_cos(); let (rx, ry) = (x - o.x, y - o.y);
        best = best.min(slab(c * rx + s * ry, -s * rx + c * ry, c * dx + s * dy, -s * dx + c * dy, -p.rear, -p.half_w, p.front, p.half_w)); }
    if best >= range { range } else { (best * (1.0 + spread * noise(&mut q.seed))).clamp(0.0, range) }
}

/// Pushes a corner out of an upright box. Returns the force on the corner, or nothing if it is outside.
fn push(px: f64, py: f64, vx: f64, vy: f64, b: &[f64], k: f64, damp: f64) -> Option<(f64, f64)> {
    let d = [px - b[0], b[2] - px, py - b[1], b[3] - py]; if d.iter().any(|&v| v <= 0.0) { return None; }
    let m = (0..4).min_by(|&a, &c| d[a].total_cmp(&d[c])).unwrap(); let n = [(-1.0, 0.0), (1.0, 0.0), (0.0, -1.0), (0.0, 1.0)][m];
    let vn = vx * n.0 + vy * n.1; let f = (k * d[m] - damp * vn).max(0.0); let (tx, ty) = (-n.1, n.0); let vt = vx * tx + vy * ty; let r = -0.25 * f * (vt / 0.02).tanh();
    Some((f * n.0 + r * tx, f * n.1 + r * ty))
}
/// Rolls the ball, and passes its pushes on to the robots.
fn roll(q: &mut World, f: &mut [[f64; 3]; 4]) {
    let mut b = q.ball; let (mut fx, mut fy) = (0.0, 0.0);
    let near = |x: f64, y: f64, x0: f64, y0: f64, x1: f64, y1: f64| -> Option<(f64, f64, f64)> { // direction out of a box, and overlap
        let (cx, cy) = (x.clamp(x0, x1), y.clamp(y0, y1)); let (dx, dy) = (x - cx, y - cy); let d = (dx * dx + dy * dy).sqrt();
        if d > 1e-9 { if d < b.r { Some((dx / d, dy / d, b.r - d)) } else { None } } else { let e = [x - x0, x1 - x, y - y0, y1 - y]; let m = (0..4).min_by(|&a, &c| e[a].total_cmp(&e[c])).unwrap(); let n = [(-1.0, 0.0), (1.0, 0.0), (0.0, -1.0), (0.0, 1.0)][m]; Some((n.0, n.1, (b.r + e[m]).min(0.012))) } };
    for w in q.walls.chunks_exact(4) { if let Some((nx, ny, d)) = near(b.x, b.y, w[0], w[1], w[2], w[3]) { let vn = b.vx * nx + b.vy * ny; let p = (900.0 * d - 1.1 * vn * b.mass / 0.046).max(0.0); fx += p * nx; fy += p * ny; } }
    for i in 0..q.count { let (o, p) = (q.bot[i], q.spec[i]); let (s, c) = o.a.sin_cos(); let (dx, dy) = (b.x - o.x, b.y - o.y);
        if let Some((lx, ly, d)) = near(c * dx + s * dy, -s * dx + c * dy, -p.rear, -p.half_w, p.front, p.half_w) {
            let (nx, ny) = (c * lx - s * ly, s * lx + c * ly); let (rx, ry) = (dx - nx * b.r, dy - ny * b.r); let (vx, vy) = (c * o.vx - s * o.vy - o.w * ry, s * o.vx + c * o.vy + o.w * rx); let (ux, uy) = (b.vx - vx, b.vy - vy); let vn = ux * nx + uy * ny; let n = (900.0 * d - 1.6 * vn * b.mass / 0.046).max(0.0); let vt = -ux * ny + uy * nx; let t = -0.2 * n * (vt / 0.05).tanh();
            let (gx, gy) = (n * nx - t * ny, n * ny + t * nx); fx += gx; fy += gy; f[i][0] -= gx; f[i][1] -= gy; f[i][2] -= rx * gy - ry * gx; b.touch = i as f64 + 1.0; } }
    let v = (b.vx * b.vx + b.vy * b.vy).sqrt(); let drag = b.mass * (0.18 + 0.25 * v); fx -= drag * (b.vx / 0.02).tanh() * if v > 0.02 { b.vx.abs() / v } else { 1.0 }; fy -= drag * (b.vy / 0.02).tanh() * if v > 0.02 { b.vy.abs() / v } else { 1.0 };
    let m = b.mass * 1.4; // a rolling ball also has to spin up
    b.vx += DT * fx / m; b.vy += DT * fy / m; b.x += DT * b.vx; b.y += DT * b.vy; q.ball = b;
}
#[no_mangle] pub extern "C" fn step(n: u32) {
    let q = world();
    for _ in 0..n {
        let mut f = [[0.0f64; 3]; 4]; // outside force and turning moment on each robot, in world axes
        for i in 0..q.count {
            let (b, p) = (q.bot[i], q.spec[i]); let (s, c) = b.a.sin_cos();
            for (cx, cy) in [(p.front, p.half_w), (p.front, -p.half_w), (-p.rear, p.half_w), (-p.rear, -p.half_w), (p.front, 0.0)] {
                let (rx, ry) = (c * cx - s * cy, s * cx + c * cy); let (px, py) = (b.x + rx, b.y + ry); let (vx, vy) = (c * b.vx - s * b.vy - b.w * ry, s * b.vx + c * b.vy + b.w * rx);
                for w in q.walls.chunks_exact(4) { if let Some((fx, fy)) = push(px, py, vx, vy, w, 3000.0, 6.0) { f[i][0] += fx; f[i][1] += fy; f[i][2] += rx * fy - ry * fx; q.bot[i].bump = 1.0; } }
                for j in 0..q.count {
                    if j == i { continue; } let (o, r) = (q.bot[j], q.spec[j]); let (os, oc) = o.a.sin_cos(); let (dx, dy) = (px - o.x, py - o.y);
                    let (ovx, ovy) = (oc * o.vx - os * o.vy - o.w * dy, os * o.vx + oc * o.vy + o.w * dx); let (rvx, rvy) = (vx - ovx, vy - ovy);
                    if let Some((fx, fy)) = push(oc * dx + os * dy, -os * dx + oc * dy, oc * rvx + os * rvy, -os * rvx + oc * rvy, &[-r.rear, -r.half_w, r.front, r.half_w], 6000.0, 16.0) {
                        let (gx, gy) = (oc * fx - os * fy, os * fx + oc * fy);
                        f[i][0] += gx; f[i][1] += gy; f[i][2] += rx * gy - ry * gx; f[j][0] -= gx; f[j][1] -= gy; f[j][2] -= dx * gy - dy * gx; q.bot[i].bump = 1.0; q.bot[j].bump = 1.0;
                    }
                }
            }
        }
        if q.ball.on > 0.5 { roll(q, &mut f); }
        for i in 0..q.count {
            let p = q.spec[i]; let b = &mut q.bot[i]; let (s, c) = b.a.sin_cos(); let load = p.mass * G * p.load / 2.0;
            let mut fx = c * f[i][0] + s * f[i][1]; let mut fy = -s * f[i][0] + c * f[i][1]; let mut m = f[i][2]; let mut worst = 0.0f64;
            for side in [1.0, -1.0] {
                let (wh, u) = if side > 0.0 { (b.wl, b.ul) } else { (b.wr, b.ur) };
                let sx = wh * p.wheel_r - (b.vx - side * p.half_track * b.w); let sy = -b.vy; let sl = (sx * sx + sy * sy).sqrt(); worst = worst.max(sl);
                let k = p.grip * load * (sl / SLIP).tanh() / sl.max(1e-6); let (tx, ty) = (k * sx, k * sy);
                fx += tx; fy += ty; m -= side * p.half_track * tx;
                let drive = p.stall * (u.clamp(-1.0, 1.0) - wh / p.free) - 0.03 * p.stall * (wh * 2.0).tanh();
                let nw = wh + DT * (drive - tx * p.wheel_r) / p.wheel_j; if side > 0.0 { b.wl = nw; } else { b.wr = nw; }
            }
            // The caster only drags a little.
            let drag = 0.04 * p.mass * G * (1.0 - p.load); let cy = b.vy + b.w * p.front * 0.8; fx -= drag * (b.vx / 0.02).tanh(); let side = drag * (cy / 0.02).tanh(); fy -= side; m -= side * p.front * 0.8;
            b.slip = worst;
            let (ax, ay) = (fx / p.mass + b.w * b.vy, fy / p.mass - b.w * b.vx);
            b.vx += DT * ax; b.vy += DT * ay; b.w += DT * m / p.inertia; b.a += DT * b.w;
            let (s, c) = b.a.sin_cos(); b.x += DT * (c * b.vx - s * b.vy); b.y += DT * (s * b.vx + c * b.vy); b.dl += DT * b.wl * p.wheel_r; b.dr += DT * b.wr * p.wheel_r;
        }
    }
}
/// Takes all the memory the page will ever need in one go. Growing later would cut off the arrays shared with the page.
#[no_mangle] pub extern "C" fn reserve(bytes: usize) { let v: Vec<u8> = Vec::with_capacity(bytes); core::hint::black_box(v.as_ptr()); }
