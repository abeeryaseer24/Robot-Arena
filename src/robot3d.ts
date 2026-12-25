import * as T from 'three';
import { box, mat } from './stage';
import { sensorOffsets, type Build } from './model/robot';
/** Builds the robot from its parts list. One unit is 10 cm; forward is +x, left is −z. */
export const U = 10;
export interface Robot3D { g: T.Group; wheels: T.Object3D[]; leds: T.MeshStandardMaterial[]; body: T.Group }
const wire = (pts: [number, number, number][], color: number) => { const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 20, 0.011, 6), mat(color, 0.5)); m.castShadow = true; return m; };
const cyl = (r: number, len: number, m: T.Material, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'z', seg = 28) => { const g = new T.CylinderGeometry(r, r, len, seg); if (axis === 'z') g.rotateX(Math.PI / 2); if (axis === 'x') g.rotateZ(Math.PI / 2); const c = new T.Mesh(g, m); c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; return c; };
export function buildRobot(b: Build, o: { board: number; ghost?: boolean; eyes?: boolean; blade?: boolean }): Robot3D {
  const g = new T.Group(), body = new T.Group(), r = (b.wheel / 2000) * U, tw = (b.track / 2000) * U, W = Math.max(0.55, tw * 2 - 0.42), y = r + 0.13; g.add(body);
  const pcb = mat(o.board, 0.38), steel = mat(0xc9ced1, 0.25, 0.9), brass = mat(0xc9a24a, 0.3, 0.9), black = mat(0x17191b, 0.55), white = mat(0xf1f1ee, 0.5), gold = mat(0xd9b04a, 0.35, 0.8);
  // Main board, a plain rectangle with copper pads round the edge
  body.add(box(0.98, 0.035, W, pcb, 0.05, y, 0)); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) body.add(cyl(0.017, 0.04, gold, -0.36 + i * 0.1, y, s * (W / 2 - 0.05), 'y', 10));
  // Motors under the board, wheels outside it
  const wheels: T.Object3D[] = []; for (const s of [-1, 1]) {
    const tt = b.motor === 'tt'; if (tt) body.add(box(0.62, 0.2, 0.17, mat(0xf0b81c, 0.5), 0.18, r, s * (tw - 0.2)), cyl(0.1, 0.2, steel, -0.2, r, s * (tw - 0.2), 'x')); else body.add(box(0.1, 0.12, 0.09, brass, 0, r, s * (tw - 0.16)), box(0.1, 0.1, 0.15, steel, 0, r, s * (tw - 0.28)));
    const w = new T.Group(); w.position.set(0, r, s * tw); w.add(cyl(r, 0.16, mat(b.tyre === 'silicone' ? 0xb9bcbd : b.tyre === 'plastic' ? 0x3b4347 : 0x202224, b.tyre === 'plastic' ? 0.3 : 0.95), 0, 0, 0, 'z', 40), cyl(r * 0.72, 0.172, white, 0, 0, 0), cyl(0.035, 0.19, brass, 0, 0, 0)); for (let i = 0; i < 5; i++) { const a = (i * 2 * Math.PI) / 5; w.add(cyl(r * 0.17, 0.176, black, Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44, 0, 'z', 16)); } g.add(w); wheels.push(w);
  } wheels.reverse(); // left first
  // Battery, controller, driver chip and wiring
  const aa = b.battery === 'aa'; if (aa) { body.add(box(0.6, 0.05, Math.min(W - 0.1, 0.62), black, -0.12, y + 0.05, 0)); for (let i = 0; i < 4; i++) body.add(cyl(0.068, 0.5, i % 2 ? mat(0xb0762f, 0.35, 0.6) : mat(0x2a2c2e, 0.35, 0.5), -0.12, y + 0.14, -0.21 + i * 0.14, 'x')); } else body.add(box(0.5, b.battery === 'lipo3' ? 0.2 : 0.14, 0.28, mat(0x2f6fb0, 0.45), -0.16, y + (b.battery === 'lipo3' ? 0.12 : 0.09), 0), box(0.2, 0.004, 0.2, white, -0.16, y + (b.battery === 'lipo3' ? 0.223 : 0.163), 0));
  body.add(box(0.36, 0.03, 0.18, mat(0x0d6e78, 0.4), 0.33, y + 0.09, 0), box(0.07, 0.02, 0.07, black, 0.3, y + 0.115, 0), box(0.05, 0.03, 0.08, steel, 0.5, y + 0.118, 0), box(0.12, 0.03, 0.1, black, 0.1, y + 0.035, W / 2 - 0.16)); for (const s of [-1, 1]) body.add(box(0.34, 0.06, 0.02, black, 0.33, y + 0.045, s * 0.085));
  body.add(wire([[-0.4, y + 0.1, 0.05], [-0.48, y + 0.26, 0.1], [-0.2, y + 0.27, 0.2], [0.08, y + 0.05, W / 2 - 0.16]], 0xb8231c), wire([[-0.4, y + 0.1, -0.02], [-0.5, y + 0.24, 0.02], [-0.22, y + 0.24, 0.24], [0.12, y + 0.05, W / 2 - 0.12]], 0x1a1a1a)); for (const s of [-1, 1]) body.add(wire([[0.1, y + 0.05, s * 0.1], [0.02, y + 0.13, s * (W / 2 - 0.06)], [-0.02, y - 0.02, s * (W / 2 + 0.01)], [-0.02, r + 0.05, s * (tw - 0.3)]], s > 0 ? 0xe0a21b : 0x2c7a3f));
  // Sensor bar on two arms
  const F = (b.reach / 1000) * U, off = sensorOffsets(b), leds: T.MeshStandardMaterial[] = [], bw = Math.max(0.34, (off[0] - off[off.length - 1]) * U + 0.18); body.add(box(0.13, 0.03, bw, pcb, F, 0.13, 0)); for (const s of [-1, 1]) if (F > 0.5) body.add(box(F - 0.42, 0.03, 0.05, mat(0x2b2e30, 0.6), (F + 0.46) / 2, 0.16, s * 0.14)); else body.add(box(0.05, y - 0.13, 0.05, steel, F, (y + 0.13) / 2, s * 0.14));
  for (const q of off) { const m = new T.MeshStandardMaterial({ color: 0x552018, emissive: 0xff3a1c, emissiveIntensity: 0, roughness: 0.3 }); leds.push(m); body.add(box(0.05, 0.06, 0.07, black, F, 0.085, -q * U), box(0.035, 0.02, 0.05, m, F, 0.155, -q * U)); }
  const ball = new T.Mesh(new T.SphereGeometry(0.065, 20, 14), steel); ball.position.set(Math.min(F - 0.12, 0.38), 0.065, 0); ball.castShadow = true; body.add(ball);
  if (o.eyes) { body.add(box(0.03, 0.2, 0.45, mat(0x1d4f91, 0.4), 0.53, y + 0.17, 0)); for (const s of [-1, 1]) body.add(cyl(0.08, 0.1, steel, 0.59, y + 0.17, s * 0.13, 'x'), cyl(0.06, 0.102, black, 0.592, y + 0.17, s * 0.13, 'x')); }
  if (o.blade) { const s = new T.Shape([new T.Vector2(0.3, 0.42), new T.Vector2(0.52, 0.02), new T.Vector2(0.5, 0.02), new T.Vector2(0.27, 0.42)]), e = new T.Mesh(new T.ExtrudeGeometry(s, { depth: tw * 2 + 0.14, bevelEnabled: false }), steel); e.position.z = -tw - 0.07; e.castShadow = true; body.add(e, box(0.5, 0.3, 0.02, mat(o.board, 0.5), 0, y, tw + 0.1), box(0.5, 0.3, 0.02, mat(o.board, 0.5), 0, y, -tw - 0.1)); }
  if (o.ghost) g.traverse(q => { const m = q as T.Mesh; if (m.isMesh) { m.material = new T.MeshStandardMaterial({ color: 0x196aab, transparent: true, opacity: 0.2, depthWrite: false }); m.castShadow = m.receiveShadow = false; } });
  return { g, wheels, leds, body };
}
