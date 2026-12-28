// Turns src/ into one file, prompt-to-popup.html. No packages needed: node build.mjs
import { readFileSync as read, writeFileSync, existsSync, readdirSync } from 'node:fs';
const src = new URL('./src/', import.meta.url);
const text = f => read(new URL(f, src), 'utf8');
const b64 = f => read(new URL(f, src)).toString('base64');
const tokens = JSON.parse(text('tokens.json')), kit = JSON.parse(text('kit.json')), css = text('kit.css');

const raw = css.match(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|(?<![-\w])(left|right)\s*:/i);
if (raw) throw new Error(`kit.css has a raw color or a left/right property: ${raw[0]}`);

// Token values, and the tokens each component really uses, read from the CSS itself.
const resolve = v => v.replace(/^\{(\w+)\.(\w+)\}$/, (_, h, s) => tokens.primitive[h]?.[s] ?? (() => { throw new Error('Missing primitive ' + v); })());
const TOKENS = Object.fromEntries(Object.entries(tokens.semantic).map(([n, t]) => [n, { use: t.use, from: t.value.replace(/[{}]/g, ''), value: resolve(t.value) }]));
const byVar = Object.fromEntries(Object.keys(TOKENS).map(n => [n.replace('.', '-'), n]));
const USES = {};
for (const [, sel, body] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  const c = sel.match(/\.c-(\w+)/)?.[1];
  for (const [, v] of body.matchAll(/var\(--([\w-]+)\)/g)) {
    if (v === 'tone') continue;
    if (!byVar[v]) throw new Error(`kit.css uses an unknown token: ${v}`);
    (USES[c] ??= new Set()).add(byVar[v]);
  }
}
for (const c of Object.keys(kit.components)) if (!USES[c] && c !== 'art') throw new Error(`No styles for ${c}`);

const range = { arabic: 'U+0600-06FF,U+0750-077F,U+200C-200E,U+FB50-FDFF,U+FE70-FEFC', latin: 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2122,U+2212' };
const face = (family, file, weight) => ['arabic', 'latin'].map(s => `@font-face{font-family:'${family}';font-weight:${weight};font-display:block;unicode-range:${range[s]};src:url(data:font/woff2;base64,${b64(`fonts/${file.replace('*', s)}`)}) format('woff2')}`).join('\n');
const art = Object.fromEntries(readdirSync(new URL('art/', src)).map(f => [f.replace(/\.\w+$/, ''), `data:image/${f.endsWith('jpg') ? 'jpeg' : 'webp'};base64,${b64('art/' + f)}`]));
for (const id of [...Object.keys(kit.art), ...Object.keys(kit.items), 'bg']) if (!art[id]) console.warn('No picture yet:', id);

const parts = {
  FONTS: face('Lalezar', 'lalezar-*-400-normal.woff2', 400) + face('Readex Pro Variable', 'readex-pro-*-wght-normal.woff2', '160 700'),
  TOKENS: ':root{' + Object.entries(TOKENS).map(([n, t]) => `--${n.replace('.', '-')}:${t.value}`).join(';') + '}',
  KIT: css, SHELL: text('shell.css'),
  JS: `const KIT=${JSON.stringify(kit)};\nconst TOKENS=${JSON.stringify(TOKENS)};\nconst USES=${JSON.stringify(Object.fromEntries(Object.entries(USES).map(([k, v]) => [k, [...v]])))};\nconst ART=${JSON.stringify(art)};\n`
    + ['prompt.js', 'rules.js', 'render.js', 'saved.js', 'app.js'].map(text).join('\n')
};
writeFileSync(new URL('./prompt-to-popup.html', import.meta.url), text('index.html').replace(/\/\*(FONTS|TOKENS|KIT|SHELL|JS)\*\//g, (_, k) => parts[k]));
console.log('Built prompt-to-popup.html');
