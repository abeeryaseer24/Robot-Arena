import { h } from './ui';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const RULE = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`)|\b(const|let|var|function|return|if|else|for|of|in|while|new|null|true|false|break|continue|undefined|typeof|switch|case)\b|\b(\d+(?:\.\d+)?)\b|\b(bot)\b/g;
export const paint = (code: string) => { let out = '', at = 0; for (const m of code.matchAll(RULE)) { out += esc(code.slice(at, m.index)); const k = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : m[4] ? 'n' : 'b'; out += `<span class="${k}">${esc(m[0])}</span>`; at = m.index + m[0].length; } return out + esc(code.slice(at)) + '\n'; };
/** A plain text area laid over a coloured copy of its own text. */
export function editor(value: string, on: (code: string) => void, runNow: () => void) {
  const nums = h('ol', { 'aria-hidden': 'true' }), pre = h('pre', { 'aria-hidden': 'true' }), area = h('textarea', { spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': 'Robot program. Press Escape, then Tab, to leave the editor.' }); let bad = 0, free = false;
  const draw = () => { pre.innerHTML = paint(area.value); const n = area.value.split('\n').length; nums.replaceChildren(...Array.from({ length: n }, (_, i) => h('li', { class: i + 1 === bad ? 'bad' : '' }, i + 1))); };
  area.addEventListener('input', () => { bad = 0; draw(); on(area.value); });
  area.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); runNow(); return; } if (e.key === 'Escape') { free = true; return; }
    if (e.key === 'Tab' && !free) { e.preventDefault(); document.execCommand('insertText', false, '  '); } else if (e.key === 'Enter') { const line = area.value.slice(0, area.selectionStart).split('\n').pop()!, pad = /^\s*/.exec(line)![0] + (/[{([]\s*$/.test(line) ? '  ' : ''); e.preventDefault(); document.execCommand('insertText', false, '\n' + pad); } if (e.key !== 'Tab') free = false;
  });
  area.value = value; draw();
  return { el: h('div', { class: 'editor' }, h('div', { class: 'in' }, nums, h('div', { class: 'txt' }, pre, area))), set: (v: string) => { area.value = v; bad = 0; draw(); }, mark: (line: number) => { bad = line; draw(); } };
}
