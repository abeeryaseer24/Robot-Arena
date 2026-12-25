import type { Group, Item, View } from '../frame';
import { fill, h } from '../ui';
import { Kit } from './kit';
import type { Lab } from './lab';
import { Stage } from './stage';
/** The front page and each group's page: real pictures of every scene. The front page has one running live on top. */
export const gallery = (items: Item[], groups: Group[], hero?: { lab: Lab; line: string }): View => (_s, _p, tool) => {
  tool.className = 'tool gallery'; const grid = h('div', { class: 'shelves' });
  const draw = (q = '') => { const w = q.trim().toLowerCase().split(/\s+/).filter(Boolean), hit = items.filter(i => w.every(x => `${i.title} ${i.text} ${groups.find(g => g.id === i.group)!.name}`.toLowerCase().includes(x))); fill(grid, hit.length ? groups.filter(g => hit.some(i => i.group === g.id)).map(g => h('section', null, h('h2', null, hero ? h('a', { href: `#${g.id}` }, g.name) : g.name), h('ul', null, hit.filter(i => i.group === g.id).map(i => h('li', null, h('a', { href: `#${i.id}` }, h('img', { src: `./shots/${i.id}.webp`, alt: '', width: 720, height: 450, loading: 'lazy', decoding: 'async' }), h('span', null, i.title), h('small', null, i.text))))))) : h('p', { class: 'none' }, 'Nothing matches that. Try a shorter word.')); };
  let st: Stage | null = null, kit: Kit | null = null, stop = () => {}; draw();
  if (hero) {
    const l = hero.lab, view = h('div', { class: 'view live' }), inp = h('input', { type: 'search', id: 'find', autocomplete: 'off', oninput: () => draw(inp.value) }); tool.replaceChildren(h('div', { class: 'live-row' }, view, h('p', null, h('a', { href: `#${l.id}` }, l.title), ' ', hero.line)), items.length > 9 ? h('div', { class: 'find' }, h('label', { for: 'find' }, 'Find something'), inp) : '', grid);
    st = new Stage(view); st.setMood(l.mood); st.shade(l.shade ?? 14, ...l.look); st.see(l.eye, l.look, { fov: l.fov, low: true, near: 0.1, far: 400 }); st.controls.enabled = false; kit = new Kit(st); const run = l.make(kit, Object.fromEntries(l.ctl.map(c => [c.id, c.value])), { panel: h('div'), view, restart: () => {} }), still = matchMedia('(prefers-reduced-motion: reduce)').matches; let t = 0; stop = () => run.stop?.(); st.frame = dt => { if (still && t > 2) return; const d = Math.min(dt, 0.05); t += d; run.tick(d, t); kit!.tick(t, d); };
  } else tool.replaceChildren(grid);
  return () => { stop(); kit?.clear(); st?.dispose(); };
};
