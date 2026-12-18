// Scopes the approved owner mockup stylesheet (handover bron/style.css) to the owner area.
// Every rule keeps its own specificity through :where(.eig), so the mockup cascade is unchanged.
// Portaled dialogs carry the class themselves, hence the second form on the first compound.
// Usage: node scripts/scope-eigenaar-css.mjs <style.css> > src/components/eigenaar/eigenaar.css
import fs from 'node:fs';
import postcss from 'postcss';
import parser from 'postcss-selector-parser';

const src = fs.readFileSync(process.argv[2], 'utf8');
const scope = (sel) => {
  const s = sel.trim();
  if (s === ':root' || s === 'body' || s === 'html') return ['.eig'];
  if (s === '.dark') return ['.dark .eig', '.eig.dark'];
  if (s === '*') return [':where(.eig)', ':where(.eig) *'];
  const dark = s.startsWith('.dark ');
  const rest = dark ? s.slice(6) : s;
  const pre = dark ? ':where(.dark) ' : '';
  // Second form: mark the first compound as the scope root (for portaled panels).
  let rootForm = null;
  parser((root) => {
    const first = root.first;
    let cut = first.nodes.findIndex((n) => n.type === 'combinator');
    if (cut < 0) cut = first.nodes.length;
    const pseudoEl = first.nodes.slice(0, cut).findIndex((n) => n.type === 'pseudo' && n.value.startsWith('::'));
    const at = pseudoEl >= 0 ? pseudoEl : cut;
    const mark = parser.pseudo({ value: ':where', nodes: [parser.selector({ nodes: [parser.className({ value: 'eig' })] })] });
    if (at < first.nodes.length) first.insertBefore(first.nodes[at], mark);
    else first.append(mark);
    rootForm = root.toString();
  }).processSync(rest);
  return [`${pre}:where(.eig) ${rest}`, `${pre}${rootForm}`];
};
const out = postcss([{
  postcssPlugin: 'scope',
  Rule(rule) {
    if (rule.parent?.type === 'atrule' && /keyframes/.test(rule.parent.name)) return;
    if (rule.__done) return;
    rule.__done = true;
    rule.selectors = [...new Set(rule.selectors.flatMap(scope))];
  },
}]).process(src, { from: undefined }).css;
process.stdout.write('/* Approved owner mockup styles (handover bron/style.css), scoped to .eig by scripts/scope-eigenaar-css.mjs.\n   Regenerate from the handover; the mockup stays the visual reference. */\n' + out);
