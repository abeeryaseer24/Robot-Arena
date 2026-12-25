import data from './core.wasm?inline';
/** Loads the Rust core. Source is in /core, rebuilt with "npm run core". */
interface Core {
  memory: WebAssembly.Memory; spec(i: number): number; bot(i: number): number; reset(count: number, seed: number): void; floor(w: number, h: number, cell: number): number; walls(n: number): number;
  dark(i: number, fwd: number, left: number, spread: number): number; range(i: number, fwd: number, left: number, angle: number, range: number, spread: number): number; step(n: number): void;
}
const bytes = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), c => c.charCodeAt(0));
export const core = (await WebAssembly.instantiate(bytes)).instance.exports as unknown as Core;
export const doubles = (at: number, n: number) => new Float64Array(core.memory.buffer, at, n);
export const bytesAt = (at: number, n: number) => new Uint8Array(core.memory.buffer, at, n);
