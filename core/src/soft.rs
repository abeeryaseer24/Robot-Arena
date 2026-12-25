//! Soft creatures made of cubes: corners are masses, edges and diagonals are springs, and muscle cubes swell and shrink.
const W: usize = 6; const H: usize = 4; const D: usize = 3; const N: usize = W * H * D; pub const DT: f32 = 0.0012; const CELL: f32 = 0.1;
#[derive(Clone, Copy, Default)] struct Spring { a: u32, b: u32, l: f32, k: f32, act: f32, ph: f32 }
struct Beast { kind: [u8; N], phase: [f32; N], pos: Vec<f32>, vel: Vec<f32>, f: Vec<f32>, sp: Vec<Spring>, corner: Vec<u16>, inv: Vec<f32>, t: f32, hz: f32, land: u32, vox: usize }
static mut BEASTS: Vec<Beast> = Vec::new();
fn beast(i: usize) -> &'static mut Beast { unsafe { while BEASTS.len() <= i { BEASTS.push(Beast { kind: [0; N], phase: [0.0; N], pos: vec![], vel: vec![], f: vec![], sp: vec![], corner: vec![0; N * 8], inv: vec![], t: 0.0, hz: 2.0, land: 0, vox: 0 }); } &mut BEASTS[i] } }
/// Height of the ground. 0 flat, 1 bumps, 2 steps, 3 hurdles.
fn ground(land: u32, x: f32, z: f32) -> f32 { let far = ((x - 0.9) / 0.5).clamp(0.0, 1.0); match land { 1 => far * 0.045 * ((x * 5.1).sin() * (z * 4.3 + x).cos() + 0.6 * (x * 9.7 + z * 3.0).sin()), 2 => ((x - 0.9) / 0.45).floor().max(-1.0) * 0.045 + 0.045, 3 => { let u = (x - 1.3).rem_euclid(0.8); if x > 1.2 { 0.07 * (1.0 - ((u - 0.06).abs() - 0.03).max(0.0) / 0.03).clamp(0.0, 1.0) } else { 0.0 } }, _ => 0.0 } }
#[no_mangle] pub extern "C" fn soft_ground(land: u32, x: f32, z: f32) -> f32 { ground(land, x, z) }
#[no_mangle] pub extern "C" fn soft_kind(i: usize) -> *mut u8 { beast(i).kind.as_mut_ptr() }
#[no_mangle] pub extern "C" fn soft_phase(i: usize) -> *mut f32 { beast(i).phase.as_mut_ptr() }
#[no_mangle] pub extern "C" fn soft_pos(i: usize) -> *const f32 { beast(i).pos.as_ptr() }
#[no_mangle] pub extern "C" fn soft_corner(i: usize) -> *const u16 { beast(i).corner.as_ptr() }
/// Builds the body from its cubes and returns how many corners it has. Kinds: 1 soft, 2 bone, 3 muscle.
#[no_mangle] pub extern "C" fn soft_build(i: usize, hz: f32, land: u32) -> usize {
    let c = beast(i); c.hz = hz; c.land = land; c.t = 0.0; c.pos.clear(); c.sp.clear(); let mut id = [u16::MAX; (W + 1) * (H + 1) * (D + 1)]; let low = (0..H).find(|y| (0..W * D).any(|q| c.kind[y * W * D + q] != 0)).unwrap_or(0); let mut mass: Vec<f32> = vec![]; c.vox = 0;
    let mut sum: std::collections::BTreeMap<(u16, u16), (f32, f32, f32, f32)> = Default::default();
    for y in 0..H { for z in 0..D { for x in 0..W { let v = (y * D + z) * W + x; let kind = c.kind[v]; if kind == 0 { continue; } c.vox += 1; let mut q = [0u16; 8];
        for (k, q) in q.iter_mut().enumerate() { let (a, b, d) = (x + (k & 1), y + (k >> 1 & 1), z + (k >> 2 & 1)); let g = (b * (D + 1) + d) * (W + 1) + a; if id[g] == u16::MAX { id[g] = mass.len() as u16; mass.push(0.0); c.pos.extend([a as f32 * CELL, (b - low) as f32 * CELL + 0.012, (d as f32 - D as f32 / 2.0) * CELL]); } *q = id[g]; mass[id[g] as usize] += 0.02; }
        c.corner[v * 8..v * 8 + 8].copy_from_slice(&q); let k = match kind { 2 => 900.0, 1 => 220.0, _ => 380.0 };
        for a in 0..8 { for b in a + 1..8 { let n = (a ^ b as usize).count_ones(); let w = [0.0, 1.0, 0.55, 0.6][n as usize]; let e = sum.entry((q[a].min(q[b]), q[a].max(q[b]))).or_default(); e.0 += k * w; if kind == 3 { e.1 += 1.0; let p = c.phase[v]; e.2 += p.cos(); e.3 += p.sin(); } } }
    } } }
    for ((a, b), (k, m, x, y)) in sum { let (p, q) = (a as usize * 3, b as usize * 3); let l = ((c.pos[p] - c.pos[q]).powi(2) + (c.pos[p + 1] - c.pos[q + 1]).powi(2) + (c.pos[p + 2] - c.pos[q + 2]).powi(2)).sqrt(); c.sp.push(Spring { a: a as u32 * 3, b: b as u32 * 3, l, k, act: if m > 0.0 { 0.19 * (x * x + y * y).sqrt() / m } else { 0.0 }, ph: y.atan2(x) }); }
    c.inv = mass.iter().map(|m| 1.0 / m).collect(); c.vel = vec![0.0; c.pos.len()]; c.f = vec![0.0; c.pos.len()]; mass.len()
}
#[no_mangle] pub extern "C" fn soft_step(i: usize, n: u32) {
    let c = beast(i); for _ in 0..n {
        c.t += DT; let ease = (c.t / 0.5 - 0.6).clamp(0.0, 1.0); let w = std::f32::consts::TAU * c.hz * c.t; c.f.fill(0.0);
        for s in &c.sp { let (a, b) = (s.a as usize, s.b as usize); let (dx, dy, dz) = (c.pos[b] - c.pos[a], c.pos[b + 1] - c.pos[a + 1], c.pos[b + 2] - c.pos[a + 2]); let l = (dx * dx + dy * dy + dz * dz).sqrt() + 1e-9; let rest = if s.act > 0.0 { s.l * (1.0 + ease * s.act * (w + s.ph).sin()) } else { s.l }; let v = (dx * (c.vel[b] - c.vel[a]) + dy * (c.vel[b + 1] - c.vel[a + 1]) + dz * (c.vel[b + 2] - c.vel[a + 2])) / l; let g = (s.k * (l - rest) + 0.0016 * s.k * v) / l; let (x, y, z) = (dx * g, dy * g, dz * g); c.f[a] += x; c.f[a + 1] += y; c.f[a + 2] += z; c.f[b] -= x; c.f[b + 1] -= y; c.f[b + 2] -= z; }
        for (q, inv) in c.inv.iter().enumerate() { let p = q * 3; let k = inv * DT; for d in 0..3 { c.vel[p + d] = (c.vel[p + d] + c.f[p + d] * k) * 0.99985; } c.vel[p + 1] -= 9.81 * DT;
            let deep = ground(c.land, c.pos[p], c.pos[p + 2]) - c.pos[p + 1]; if deep > 0.0 { let push = (3000.0 * deep.min(0.05) - 6.0 * c.vel[p + 1]).max(0.0) * k; c.vel[p + 1] += push; let s = (c.vel[p] * c.vel[p] + c.vel[p + 2] * c.vel[p + 2]).sqrt(); let hold = (0.9 * push / (s + 1e-9)).min(1.0); c.vel[p] *= 1.0 - hold; c.vel[p + 2] *= 1.0 - hold; }
            for d in 0..3 { c.pos[p + d] += c.vel[p + d] * DT; } }
    }
}
/// Forward position of the middle of the body.
#[no_mangle] pub extern "C" fn soft_x(i: usize) -> f32 { let c = beast(i); let n = c.inv.len().max(1); (0..c.inv.len()).map(|q| c.pos[q * 3]).sum::<f32>() / n as f32 }
