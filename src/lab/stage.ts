import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
export type Mood = 'day' | 'dusk' | 'night' | 'hall' | 'dark' | 'space';
interface Look { top: number; low: number; sun: number; dir: [number, number, number]; power: number; fill: number; env: number; bloom: number; cloud: number; star: number; fog: [number, number] | null; expo: number }
/** Light and air for each kind of place. */
const MOODS: Record<Mood, Look> = {
  day: { top: 0x3f7fc4, low: 0xcfe0ea, sun: 0xfff1da, dir: [0.5, 0.75, 0.42], power: 3, fill: 0.55, env: 0.5, bloom: 0.12, cloud: 0.55, star: 0, fog: [60, 260], expo: 1 },
  dusk: { top: 0x2c3f70, low: 0xd98d66, sun: 0xffa566, dir: [-0.72, 0.3, 0.5], power: 2.1, fill: 0.3, env: 0.32, bloom: 0.22, cloud: 0.5, star: 0, fog: [70, 300], expo: 1 },
  night: { top: 0x070c1c, low: 0x1d2a49, sun: 0xa9c1ff, dir: [0.4, 0.7, 0.5], power: 0.8, fill: 0.25, env: 0.22, bloom: 0.34, cloud: 0.15, star: 1, fog: [50, 220], expo: 1.1 },
  hall: { top: 0x4c535b, low: 0x858c92, sun: 0xfff4e4, dir: [0.35, 0.85, 0.5], power: 1.9, fill: 0.2, env: 0.36, bloom: 0.15, cloud: 0, star: 0, fog: [40, 120], expo: 1 },
  dark: { top: 0x05070b, low: 0x161b24, sun: 0xdfe8ff, dir: [0.3, 0.9, 0.5], power: 0.9, fill: 0.2, env: 0.28, bloom: 0.42, cloud: 0, star: 0, fog: [36, 110], expo: 1.1 },
  space: { top: 0x010205, low: 0x03050b, sun: 0xffffff, dir: [0.8, 0.35, 0.5], power: 2.8, fill: 0.06, env: 0.12, bloom: 0.8, cloud: 0, star: 1, fog: null, expo: 1.05 },
};
/** One 3D view: renderer, camera, sky, light, glow, orbiting, resizing and clean-up. */
export class Stage {
  scene = new T.Scene(); cam = new T.PerspectiveCamera(40, 1, 0.05, 900); ren: T.WebGLRenderer; controls: OrbitControls; sun = new T.DirectionalLight(0xffffff, 2); fill = new T.HemisphereLight(0xffffff, 0x777066, 0.4);
  frame: (dt: number, now: number) => void = () => {}; mood: Mood = 'day';
  private raf = 0; private last = 0; private slow = 0; private ro: ResizeObserver; private ray = new T.Raycaster(); private comp: EffectComposer; private bloom: UnrealBloomPass; private dome: T.Mesh<T.SphereGeometry, T.ShaderMaterial>; private pm: T.PMREMGenerator; private room: T.Texture | null = null; private glide: { p: T.Vector3; t: T.Vector3; k: number } | null = null;
  constructor(public host: HTMLElement) {
    this.ren = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); this.ren.setPixelRatio(Math.min(1.5, devicePixelRatio)); this.ren.shadowMap.enabled = true; this.ren.shadowMap.type = T.PCFShadowMap; this.ren.toneMapping = T.NeutralToneMapping; host.append(this.ren.domElement); this.pm = new T.PMREMGenerator(this.ren);
    this.dome = new T.Mesh(new T.SphereGeometry(1, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { top: { value: new T.Color() }, low: { value: new T.Color() }, sun: { value: new T.Color() }, dir: { value: new T.Vector3() }, cloud: { value: 0 }, star: { value: 0 }, time: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 top, low, sun, dir; uniform float cloud, star, time;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
float h3(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.5453); }
void main(){ vec3 v = normalize(d); float up = max(v.y, 0.0); vec3 c = mix(low, top, pow(up, 0.55)); float s = max(dot(v, dir), 0.0);
if (cloud > 0.0) { c += sun * (pow(s, 6.0) * 0.12 + pow(s, 80.0) * 0.3 + smoothstep(0.9993, 0.9997, s) * 3.0); if (v.y > 0.02) { vec2 q = v.xz / (v.y + 0.12) * 1.1 + time * 0.004; float f = fbm(q), g = smoothstep(1.0 - cloud, 1.25 - cloud * 0.6, f), lit = clamp(0.62 + (f - fbm(q + dir.xz * 0.16)) * 2.2, 0.35, 1.1); c = mix(c, mix(low, sun, 0.55) * lit * 1.05, g * smoothstep(0.02, 0.22, v.y) * 0.9); } }
if (star > 0.0) { vec3 q = v * 170.0, i = floor(q), f = fract(q) - 0.5; float r = h3(i); if (r > 0.988) c += star * smoothstep(0.34, 0.0, length(f)) * (0.35 + 1.6 * pow(h3(i + 3.0), 5.0)) * mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.85, 0.65), h3(i + 9.0)); }
gl_FragColor = vec4(c, 1.0); }` })); this.dome.frustumCulled = false; this.dome.renderOrder = -100; this.scene.add(this.dome, this.sun, this.sun.target, this.fill);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.035; this.shade(15);
    this.comp = new EffectComposer(this.ren, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })); this.comp.addPass(new RenderPass(this.scene, this.cam)); this.bloom = new UnrealBloomPass(new T.Vector2(4, 4), 0.5, 0.55, 1); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass());
    this.controls = new OrbitControls(this.cam, this.ren.domElement); this.controls.enableDamping = true; this.controls.dampingFactor = 0.09; this.ren.domElement.addEventListener('pointerdown', () => { this.glide = null; }); this.setMood('day'); this.ro = new ResizeObserver(() => this.size()); this.ro.observe(host); this.size();
    const tick = (now: number) => { this.raf = requestAnimationFrame(tick); const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now; this.pace(dt); this.dome.material.uniforms.time.value = now / 1000; if (this.glide) { const k = 1 - Math.exp(-dt * this.glide.k); this.cam.position.lerp(this.glide.p, k); this.controls.target.lerp(this.glide.t, k); if (this.cam.position.distanceTo(this.glide.p) < 0.01) this.glide = null; } this.controls.update(dt); this.frame(dt, now / 1000); this.comp.render(dt); }; this.raf = requestAnimationFrame(tick);
  }
  setMood(m: Mood) { this.mood = m; const o = MOODS[m], u = this.dome.material.uniforms; u.top.value.set(o.top); u.low.value.set(o.low); u.sun.value.set(o.sun); u.dir.value.set(...o.dir).normalize(); u.cloud.value = o.cloud; u.star.value = o.star; this.sun.color.set(o.sun); this.sun.intensity = o.power; this.fill.intensity = o.fill; this.fill.color.set(o.low).lerp(new T.Color(0xffffff), 0.4); this.bloom.strength = o.bloom; this.ren.toneMappingExposure = o.expo; this.scene.fog = o.fog ? new T.Fog(o.low, ...o.fog) : null; this.scene.environmentIntensity = o.env;
    this.room?.dispose(); if (o.cloud) { const s = new T.Scene(), d = this.dome.clone(); d.scale.setScalar(20); s.add(d); const g = new T.Mesh(new T.CircleGeometry(30, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color(o.low).multiplyScalar(0.4) })); g.position.y = -1; s.add(g); this.room = this.pm.fromScene(s, 0.01, 0.1, 100).texture; } else this.room = this.pm.fromScene(new RoomEnvironment(), 0.03).texture; this.scene.environment = this.room; this.aimSun(); }
  /** How far shadows reach from the middle. */
  shade(s: number, x = 0, y = 0, z = 0) { const c = this.sun.shadow.camera; Object.assign(c, { left: -s, right: s, top: s, bottom: -s, near: 0.1, far: s * 6 }); c.updateProjectionMatrix(); this.sun.target.position.set(x, y, z); this.aimSun(s); }
  private reach = 15; private aimSun(s = this.reach) { this.reach = s; const d = new T.Vector3(...MOODS[this.mood].dir).normalize(); this.sun.position.copy(this.sun.target.position).addScaledVector(d, s * 3); }
  see(eye: [number, number, number], look: [number, number, number], o: { near?: number; far?: number; fov?: number; low?: boolean; glide?: boolean } = {}) { const l = new T.Vector3(...look), f = Math.max(1, 1.5 / (this.host.clientWidth / Math.max(1, this.host.clientHeight))), p = l.clone().add(new T.Vector3(...eye).sub(l).multiplyScalar(Math.min(1.75, f))); this.controls.minDistance = o.near ?? 2; this.controls.maxDistance = o.far ?? 90; this.controls.maxPolarAngle = o.low ? Math.PI : 1.53; this.cam.fov = o.fov ?? 40; this.cam.updateProjectionMatrix(); if (o.glide) this.glide = { p, t: l, k: 2.5 }; else { this.glide = null; this.cam.position.copy(p); this.controls.target.copy(l); this.controls.update(); } }
  /** Draws fewer pixels if the machine cannot keep up for a couple of seconds. */
  private pace(dt: number) { this.slow = Math.max(0, this.slow + (dt > 0.036 ? 1 : -1.5)); const r = this.ren.getPixelRatio(); if (this.slow > 40 && r > 0.6) { this.ren.setPixelRatio(Math.max(0.6, r * 0.8)); this.size(); this.slow = 0; } }
  size() { const w = this.host.clientWidth, hh = this.host.clientHeight; if (!w || !hh) return; this.ren.setSize(w, hh, false); this.comp.setPixelRatio(this.ren.getPixelRatio()); this.comp.setSize(w, hh); this.cam.aspect = w / hh; this.cam.updateProjectionMatrix(); }
  private aim(e: { clientX: number; clientY: number }) { const r = this.ren.domElement.getBoundingClientRect(); this.ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.cam); return this.ray; }
  plane(e: { clientX: number; clientY: number }, n: T.Vector3, at: T.Vector3) { return this.aim(e).ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(n, at), new T.Vector3()); }
  ground(e: { clientX: number; clientY: number }, y = 0) { return this.plane(e, new T.Vector3(0, 1, 0), new T.Vector3(0, y, 0)); }
  hit(e: { clientX: number; clientY: number }, objects: T.Object3D[]) { return this.aim(e).intersectObjects(objects, true)[0]; }
  /** A still of the current view, for the picture index. */
  still(w: number, hh: number) { const c = document.createElement('canvas'); c.width = w; c.height = hh; const src = this.ren.domElement, k = Math.max(w / src.width, hh / src.height); this.comp.render(0); c.getContext('2d')!.drawImage(src, (w - src.width * k) / 2, (hh - src.height * k) / 2, src.width * k, src.height * k); return c.toDataURL('image/webp', 0.8); }
  dispose() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.controls.dispose(); this.bloom.dispose(); this.comp.dispose(); this.dome.geometry.dispose(); this.dome.material.dispose(); this.room?.dispose(); this.pm.dispose(); this.ren.dispose(); this.ren.domElement.remove(); }
}
export const mat = (color: number, rough = 0.7, metal = 0) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
export const box = (w: number, hh: number, d: number, m: T.Material, x = 0, y = 0, z = 0) => { const b = new T.Mesh(new T.BoxGeometry(w, hh, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; return b; };
/** A text label that always faces the camera. */
export function tag(text: string, o: { size?: number; color?: string; back?: string; font: string; solid?: boolean }) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, px = 44, f = `600 ${px}px ${o.font}`; g.font = f; const w = Math.ceil(g.measureText(text).width) + 28; c.width = w; c.height = px + 24;
  g.font = f; if (o.back) { g.fillStyle = o.back; g.fillRect(0, 0, w, c.height); } g.fillStyle = o.color ?? '#111'; g.textBaseline = 'middle'; g.fillText(text, 14, c.height / 2 + 2);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: !!o.solid, transparent: true, fog: false })); const k = o.size ?? 1; s.scale.set((w / c.height) * k, k, 1); s.renderOrder = 10; return s;
}
