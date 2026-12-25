/* Development only: opens every page, runs it for a while on made-up time and saves a picture of it for the home page. */
let due: FrameRequestCallback[] = [], clock = performance.now(); window.requestAnimationFrame = f => { due.push(f); return due.length; }; window.cancelAnimationFrame = () => {}; const real = performance.now.bind(performance); performance.now = () => clock;
import '@fontsource-variable/source-sans-3';
import type { Item } from './frame';
import { h } from './ui';
export async function shoot(items: Item[]) {
  const q = new URLSearchParams(location.search), want = q.get('ids')?.split(','), save = q.has('save'), secs = +(q.get('t') ?? 0), grid = document.getElementById('g')!; document.getElementById('app')?.remove(); await document.fonts.load('600 40px "Source Sans 3 Variable"');
  for (const i of items.filter(i => !want || want.includes(i.id))) {
    try {
      const host = document.getElementById('v')!, stage = h('div', { class: 'stage' }), panel = h('aside', { class: 'panel' }), tool = h('main', { class: 'tool' }, stage, panel); host.replaceChildren(tool); due = []; const { view } = await i.load(), close = view(stage, panel, tool), n = Math.round((secs || WARM[i.id] || 4) * 30), t0 = real(); let src = ''; await new Promise(r => setTimeout(r, 200));
      for (let j = 1; j <= n; j++) { clock += 1000 / 30; const now = due; due = []; for (const f of now) f(clock); if (j === n) { const c = [...stage.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0], o = document.createElement('canvas'); o.width = 720; o.height = 450; const k = Math.max(720 / c.width, 450 / c.height); o.getContext('2d')!.drawImage(c, (720 - c.width * k) / 2, (450 - c.height * k) / 2, c.width * k, c.height * k); src = o.toDataURL('image/webp', 0.8); } else if (j % 20 === 0) if (HOLD[i.id]) await new Promise(r => setTimeout(r, HOLD[i.id])); else await new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); }); }
      const im = new Image(); im.src = src; grid.append(h('figure', { style: 'margin:0' }, im, `${i.id} ${((real() - t0) / n).toFixed(0)} ms ${[...panel.querySelectorAll('.readings > div')].map(d => `${d.children[0].textContent}: ${d.children[1].textContent}`).join(', ')}`)); if (save) await fetch(`/__shot?id=${i.id}`, { method: 'POST', body: src }); close();
    } catch (e) { grid.append(`${i.id}: ${e}`); console.error(i.id, e); }
  }
  document.title = 'Shots done';
}
/** Pages whose work happens on other cores: real milliseconds to wait every 20 frames. */
const HOLD: Record<string, number> = { evolve: 1500 };
/** Seconds to run before the picture, where 4 is not enough. */
export const WARM: Record<string, number> = {};
