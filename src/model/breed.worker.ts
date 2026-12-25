import { Breeder, type Tried } from './evolve';
/** One island of creatures, breeding for as long as the page is open. Now and then it takes in a champion from another island. */
let b: Breeder | null = null;
onmessage = (e: MessageEvent<{ land: number; seed: number } | { guest: Tried }>) => { if ('guest' in e.data) { b?.pop.push({ ...e.data.guest }); return; } let s = e.data.seed; const seeded = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); const mine = (b = new Breeder(18, e.data.land, seeded)); const run = () => { if (b !== mine) return; const had = mine.best?.far ?? -9; if (mine.work(40)) postMessage({ age: mine.age, tried: mine.tried, far: mine.history[mine.history.length - 1], best: mine.best!.far > had ? mine.best : null }); setTimeout(run); }; run(); };
