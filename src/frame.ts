import '@fontsource-variable/source-sans-3';
import './site.css';
import { h } from './ui';
/** The page around every view: title band, menu, the tool itself, notes under it and a footer. */
export type View = (stage: HTMLElement, panel: HTMLElement, tool: HTMLElement) => () => void;
export interface Notes { how: string[]; tries: string[]; limits: string[] }
export interface Section { id: string; name: string; load: () => Promise<{ default: View }>; notes: Notes }
export function frame(o: { name: string; about: string; strip: string; foot: string; sections: Section[] }) {
  const links = o.sections.map(s => h('a', { href: `#${s.id}` }, s.name)), notes = h('section', { class: 'notes', id: 'notes' }), tool = h('main', { class: 'tool', id: 'tool', tabindex: -1 });
  const jump = h('a', { href: '#notes', onclick: (e: Event) => { e.preventDefault(); notes.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } }, 'How it works'), top = h('header', null, h('div', { class: 'strip' }, h('div', null, h('span', null, o.strip), jump)), h('div', { class: 'title' }, h('h1', null, h('a', { href: `#${o.sections[0].id}` }, o.name)), h('p', null, o.about)), h('nav', { class: 'menu', 'aria-label': 'Sections' }, h('ul', null, links.map(a => h('li', null, a)))));
  document.getElementById('app')!.append(h('a', { class: 'skip', href: '#tool', onclick: (e: Event) => { e.preventDefault(); tool.focus(); } }, 'Skip to the tool'), top, tool, notes, h('footer', { class: 'foot' }, h('p', null, o.foot)));
  new ResizeObserver(() => document.documentElement.style.setProperty('--top', `${top.offsetHeight}px`)).observe(top);
  let close = () => {}, turn = 0;
  const show = async () => {
    const k = Math.max(0, o.sections.findIndex(s => s.id === location.hash.slice(1).split('?')[0])), s = o.sections[k], mine = ++turn; links.forEach((a, i) => (i === k ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'))); { const a = links[k], box = a.closest('ul') ?? a.parentElement!, n = [box, box.parentElement!].find(e => e.scrollWidth > e.clientWidth + 1); if (n) n.scrollLeft += a.getBoundingClientRect().left - n.getBoundingClientRect().left - 40; } document.title = `${s.name} | ${o.name}`;
    const { default: view } = await s.load(); await document.fonts.load('600 40px "Source Sans 3 Variable"'); if (mine !== turn) return;
    close(); close = () => {}; const stage = h('div', { class: 'stage' }), panel = h('aside', { class: 'panel', 'aria-label': 'Controls' }); tool.className = 'tool'; tool.replaceChildren(stage, panel); scrollTo(0, 0);
    const col = (name: string, x: string[], list: boolean) => h('div', null, h('h3', null, name), list ? h('ul', null, x.map(t => h('li', null, t))) : x.map(t => h('p', null, t))); notes.replaceChildren(h('h2', null, "Behind the simulation"), h('div', null, col('How it works', s.notes.how, false), col('Things to try', s.notes.tries, true), col('What it leaves out', s.notes.limits, true)));
    try { close = view(stage, panel, tool); } catch (e) { console.error(e); stage.replaceChildren(h('p', { class: 'fail' }, 'This browser could not open a 3D view. Turn on hardware acceleration in its settings, or use a recent Chrome, Edge, Firefox or Safari.')); }
  };
  addEventListener('hashchange', show); void show();
}
