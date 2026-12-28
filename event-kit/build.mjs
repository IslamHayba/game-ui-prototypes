// Turns src/ into one offline file: prototype.html. No packages needed: node build.mjs
import { readFileSync as read, writeFileSync } from 'node:fs';
const src = new URL('./src/', import.meta.url);
const text = f => read(new URL(f, src), 'utf8');
const b64 = f => read(new URL(f, src)).toString('base64');
const tokens = JSON.parse(text('tokens.json'));

const ref = v => v.replace(/^\{(.+)\.(.+)\}$/, 'var(--$1-$2)');
const ramp = o => Object.entries(o).flatMap(([hue, steps]) =>
  Object.entries(steps).map(([step, v]) => `  --${hue}-${step}: ${v};`));
const games = ['dana', 'comet'];
let css = `:root {\n${ramp(tokens.primitive.shared).join('\n')}\n}\n`;
for (const g of games) {
  for (const [name, t] of Object.entries(tokens.semantic)) {
    const m = t[g].match(/^\{(.+)\.(.+)\}$/);
    if (m && !tokens.primitive[g][m[1]]?.[m[2]]) throw new Error(`${name} points at a missing primitive: ${t[g]}`);
  }
  css += `[data-game="${g}"] {\n${ramp(tokens.primitive[g]).join('\n')}\n`
    + Object.entries(tokens.semantic).map(([n, t]) => `  --${n.replace('.', '-')}: ${ref(t[g])};`).join('\n') + '\n}\n';
}
const range = {
  arabic: 'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC',
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
};
const face = (family, file, weight) => ['arabic', 'latin'].map(s =>
  `@font-face{font-family:'${family}';font-weight:${weight};font-display:block;unicode-range:${range[s]};src:url(data:font/woff2;base64,${b64(`fonts/${file.replace('*', s)}`)}) format('woff2')}`).join('\n');
const fonts = face('Lalezar', 'lalezar-*-400-normal.woff2', 400)
  + face('Handjet Variable', 'handjet-*-wght-normal.woff2', '100 900')
  + face('Readex Pro Variable', 'readex-pro-*-wght-normal.woff2', '160 700');
const art = games.map(g => `[data-game="${g}"]{--art:url(data:image/jpeg;base64,${b64(`art/${g}.jpg`)})}`).join('\n');

const parts = {
  FONTS: fonts + art, TOKENS_CSS: css, COMPONENTS: text('components.css'), DRAFT: text('draft.css'), SHELL: text('shell.css'),
  JS: `const TOKENS = ${JSON.stringify(tokens)};\n` + ['content.js', 'render.js', 'checks.js', 'app.js'].map(text).join('\n')
};
writeFileSync(new URL('./prototype.html', import.meta.url),
  text('index.html').replace(/\/\*(FONTS|TOKENS_CSS|COMPONENTS|DRAFT|SHELL|JS)\*\//g, (_, k) => parts[k]));
console.log('Built prototype.html');
