import data from './core.wasm?inline';
/** Loads the Rust core. Source is in /core, rebuilt with "npm run core". */
interface Core {
  memory: WebAssembly.Memory; reserve(bytes: number): void; ball(): number; drone_spec(): number; drone(): number; drone_in(): number; drone_boxes(n: number): number; drone_reset(x: number, y: number, z: number, a: number, seed: number): void; drone_step(n: number): void; spec(i: number): number; bot(i: number): number; reset(count: number, seed: number): void; floor(w: number, h: number, cell: number): number; walls(n: number): number;
  dark(i: number, fwd: number, left: number, spread: number): number; range(i: number, fwd: number, left: number, angle: number, range: number, spread: number): number; step(n: number): void;
  soft_ground(land: number, x: number, z: number): number; soft_kind(i: number): number; soft_phase(i: number): number; soft_pos(i: number): number; soft_corner(i: number): number; soft_build(i: number, hz: number, land: number): number; soft_step(i: number, n: number): void; soft_x(i: number): number;
}
const bytes = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), c => c.charCodeAt(0));
export const core = (await WebAssembly.instantiate(bytes)).instance.exports as unknown as Core;
core.reserve(24 << 20);
export const doubles = (at: number, n: number) => new Float64Array(core.memory.buffer, at, n);
export const bytesAt = (at: number, n: number) => new Uint8Array(core.memory.buffer, at, n);
export const floats = (at: number, n: number) => new Float32Array(core.memory.buffer, at, n);
export const shorts = (at: number, n: number) => new Uint16Array(core.memory.buffer, at, n);
