import { run, search, type Knob, type Setup } from './match';
/** Runs matches away from the page, so a loop that never ends cannot freeze it. */
export type Ask = { id: number; kind: 'run'; setup: Setup } | { id: number; kind: 'search'; setup: Setup; knobs: Knob[]; tries: number };
onmessage = (e: MessageEvent<Ask>) => {
  const q = e.data;
  if (q.kind === 'run') { const r = run(q.setup); postMessage({ id: q.id, kind: 'run', r }); }
  else { const r = search(q.setup, q.knobs, q.tries, (done, best, tune) => postMessage({ id: q.id, kind: 'progress', done, best, tune })); postMessage({ id: q.id, kind: 'found', ...r }); }
};
postMessage({ id: 0, kind: 'ready' });
