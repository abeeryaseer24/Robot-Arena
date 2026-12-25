import '@fontsource-variable/source-sans-3';
import './site.css';
import './lab/lab.css';
import { gallery } from './lab/gallery';
import type { Lab } from './lab/lab';
import { h } from './ui';
/** The page around every view: title band, menu, the tool itself, notes under it and a footer. */
export type View = (stage: HTMLElement, panel: HTMLElement, tool: HTMLElement) => () => void;
export interface Notes { how: string[]; tries: string[]; limits: string[] }
export interface Group { id: string; name: string }
export interface Item { id: string; group: string; title: string; text: string; load: () => Promise<{ view: View; notes: Notes }> }
export interface Site { name: string; about: string; strip: string; foot: string; groups: Group[]; items: Item[]; home: Notes; hero: () => Promise<{ lab: Lab; line: string }> }
const smooth = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth') as ScrollBehavior;
export function frame(o: Site) {
  const pages: Group[] = [{ id: 'all', name: 'Everything' }, ...o.groups], links = pages.map(s => h('a', { href: `#${s.id}` }, s.name)), notes = h('section', { class: 'notes', id: 'notes' }), tool = h('main', { class: 'tool', id: 'tool', tabindex: -1 }), sub = h('nav', { class: 'sub', 'aria-label': 'In this part' });
  const jump = h('a', { href: '#notes', onclick: (e: Event) => { e.preventDefault(); notes.scrollIntoView({ behavior: smooth() }); } }, 'How it works'), top = h('header', null, h('div', { class: 'strip' }, h('div', null, h('span', null, o.strip), jump)), h('div', { class: 'title' }, h('h1', null, h('a', { href: '#all' }, o.name)), h('p', null, o.about)), h('nav', { class: 'menu', 'aria-label': 'Parts' }, h('ul', null, links.map(a => h('li', null, a)))), sub);
  document.getElementById('app')!.append(h('a', { class: 'skip', href: '#tool', onclick: (e: Event) => { e.preventDefault(); tool.focus(); } }, 'Skip to the tool'), top, tool, notes, h('footer', { class: 'foot' }, h('p', null, o.foot)));
  new ResizeObserver(() => document.documentElement.style.setProperty('--top', `${top.offsetHeight}px`)).observe(top);
  const centre = (a: HTMLElement) => { const box = a.closest('ul')!, n = [box, box.parentElement!].find(e => e.scrollWidth > e.clientWidth + 1); if (n) n.scrollLeft += a.getBoundingClientRect().left - n.getBoundingClientRect().left - 40; };
  let close = () => {}, turn = 0;
  const show = async () => {
    const id = location.hash.slice(1).split('?')[0], item = o.items.find(i => i.id === id), page = pages.find(p => p.id === (item?.group ?? id)) ?? pages[0], mine = ++turn, home = page === pages[0];
    links.forEach((a, i) => (pages[i] === page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'))); centre(links[pages.indexOf(page)]); document.title = item ? `${item.title} | ${o.name}` : home ? o.name : `${page.name} | ${o.name}`;
    sub.hidden = !item; if (item) { const all = o.items.filter(i => i.group === item.group), a = all.map(i => h('a', { href: `#${i.id}`, 'aria-current': i === item ? 'page' : undefined }, i.title)); sub.replaceChildren(h('ul', null, a.map(x => h('li', null, x)))); centre(a[all.indexOf(item)]); }
    const got = item ? await item.load() : { view: gallery(home ? o.items : o.items.filter(i => i.group === page.id), o.groups, home ? await o.hero() : undefined), notes: o.home }; await document.fonts.load('600 40px "Source Sans 3 Variable"'); if (mine !== turn) return;
    close(); close = () => {}; const stage = h('div', { class: 'stage' }), panel = h('aside', { class: 'panel', 'aria-label': 'Controls' }); tool.className = 'tool'; tool.replaceChildren(stage, panel); scrollTo(0, 0);
    const col = (name: string, x: string[], list: boolean) => h('div', null, h('h3', null, name), list ? h('ul', null, x.map(t => h('li', null, t))) : x.map(t => h('p', null, t))); notes.replaceChildren(h('h2', null, 'Behind the simulation'), h('div', null, col('How it works', got.notes.how, false), col('Things to try', got.notes.tries, true), col('What it leaves out', got.notes.limits, true)));
    try { close = got.view(stage, panel, tool); } catch (e) { console.error(e); stage.replaceChildren(h('p', { class: 'fail' }, 'This browser could not open a 3D view. Turn on hardware acceleration in its settings, or use a recent Chrome, Edge, Firefox or Safari.')); }
  };
  addEventListener('hashchange', show); void show();
}
