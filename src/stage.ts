import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface StageOptions { sky: number; fov?: number; eye: [number, number, number]; look?: [number, number, number]; near?: number; far?: number; sun?: [number, number, number]; shadow?: number; env?: number }
/** One 3D view: renderer, camera, light, orbiting, resizing and clean-up. */
export class Stage {
  scene = new T.Scene(); cam: T.PerspectiveCamera; ren: T.WebGLRenderer; controls: OrbitControls; sun: T.DirectionalLight;
  frame: (dt: number, now: number) => void = () => {};
  private raf = 0; private last = 0; private slow = 0; private ro: ResizeObserver; private ray = new T.Raycaster();
  constructor(public host: HTMLElement, o: StageOptions) {
    this.ren = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.ren.setPixelRatio(Math.min(2, devicePixelRatio)); this.ren.shadowMap.enabled = true; this.ren.shadowMap.type = T.PCFShadowMap;
    this.ren.toneMapping = T.NeutralToneMapping;
    host.append(this.ren.domElement);
    this.scene.background = new T.Color(o.sky);
    const pm = new T.PMREMGenerator(this.ren); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = o.env ?? 0.45; pm.dispose();
    this.cam = new T.PerspectiveCamera(o.fov ?? 42, 1, o.near ?? 0.1, o.far ?? 500); this.cam.position.set(...o.eye);
    this.sun = new T.DirectionalLight(0xffffff, 2.2); this.sun.position.set(...(o.sun ?? [12, 22, 9])); this.scene.add(this.sun, this.sun.target);
    if (o.shadow) { const c = this.sun.shadow.camera, s = o.shadow; this.sun.castShadow = true; Object.assign(c, { left: -s, right: s, top: s, bottom: -s, near: 0.1, far: s * 6 }); this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03; }
    this.controls = new OrbitControls(this.cam, this.ren.domElement); this.controls.enableDamping = true; this.controls.dampingFactor = 0.09; this.controls.maxPolarAngle = 1.5; this.controls.target.set(...(o.look ?? [0, 0, 0])); this.controls.update();
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(host); this.size();
    const tick = (now: number) => { this.raf = requestAnimationFrame(tick); const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now; this.pace(dt); this.controls.update(dt); this.frame(dt, now / 1000); this.ren.render(this.scene, this.cam); };
    this.raf = requestAnimationFrame(tick);
  }
  /** Draws fewer pixels if the machine cannot keep up for a couple of seconds. */
  private pace(dt: number) { this.slow = Math.max(0, this.slow + (dt > 0.042 ? 1 : -1.5)); const r = this.ren.getPixelRatio(); if (this.slow > 45 && r > 0.8) { this.ren.setPixelRatio(Math.max(0.8, r * 0.8)); this.size(); this.slow = 0; } }
  size() { const w = this.host.clientWidth, hh = this.host.clientHeight; if (!w || !hh) return; this.ren.setSize(w, hh, false); this.cam.aspect = w / hh; this.cam.updateProjectionMatrix(); }
  private aim(e: { clientX: number; clientY: number }) { const r = this.ren.domElement.getBoundingClientRect(); this.ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.cam); return this.ray; }
  /** Where the pointer meets a level plane at height y. */
  ground(e: { clientX: number; clientY: number }, y = 0) { return this.aim(e).ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -y), new T.Vector3()); }
  hit(e: { clientX: number; clientY: number }, objects: T.Object3D[]) { return this.aim(e).intersectObjects(objects, true)[0]; }
  dispose() {
    cancelAnimationFrame(this.raf); this.ro.disconnect(); this.controls.dispose();
    this.scene.traverse(o => { const m = o as T.Mesh; m.geometry?.dispose(); for (const x of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) { for (const v of Object.values(x)) if (v instanceof T.Texture) v.dispose(); x.dispose(); } });
    this.scene.environment?.dispose(); this.ren.dispose(); this.ren.domElement.remove();
  }
}
export const mat = (color: number, rough = 0.7, metal = 0) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
export const box = (w: number, hh: number, d: number, m: T.Material, x = 0, y = 0, z = 0) => { const b = new T.Mesh(new T.BoxGeometry(w, hh, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; return b; };
/** A text label that always faces the camera. */
export function tag(text: string, o: { size?: number; color?: string; back?: string; font: string; solid?: boolean }) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, px = 44, f = `600 ${px}px ${o.font}`; g.font = f; const w = Math.ceil(g.measureText(text).width) + 28; c.width = w; c.height = px + 24;
  g.font = f; if (o.back) { g.fillStyle = o.back; g.fillRect(0, 0, w, c.height); } g.fillStyle = o.color ?? '#111'; g.textBaseline = 'middle'; g.fillText(text, 14, c.height / 2 + 2);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: !!o.solid, transparent: true, toneMapped: false })); const k = o.size ?? 1; s.scale.set((w / c.height) * k, k, 1); s.renderOrder = 10; return s;
}
