// Joins src/ into one offline file: drift-checker.html. No packages needed: node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const src = new URL('./src/', import.meta.url);
const text = f => readFileSync(new URL(f, src), 'utf8');
const b64 = f => readFileSync(new URL(f, src)).toString('base64');
const tokens = JSON.parse(text('tokens.json')), spec = JSON.parse(text('design-spec.json'));

let css = ':root {\n';
for (const [hue, steps] of Object.entries(tokens.primitive)) for (const [s, v] of Object.entries(steps)) css += `  --${hue}-${s}: ${v};\n`;
for (const [n, v] of Object.entries(tokens.semantic)) {
  const m = v.match(/^\{(.+)\.(.+)\}$/);
  if (m && !tokens.primitive[m[1]]?.[m[2]]) throw new Error(`${n} points at a missing primitive: ${v}`);
  css += `  --${n.replace('.', '-')}: ${m ? `var(--${m[1]}-${m[2]})` : v};\n`;
}
css += `  --art: url(data:image/jpeg;base64,${b64('art/key-art.jpg')});\n}\n`;
const range = {
  arabic: 'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC',
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
};
const face = (family, file, weight) => ['arabic', 'latin'].map(s => `@font-face{font-family:'${family}';font-weight:${weight};font-display:block;unicode-range:${range[s]};src:url(data:font/woff2;base64,${b64(`fonts/${file.replace('*', s)}`)}) format('woff2')}`).join('\n');
const parts = {
  FONTS: face('Lalezar', 'lalezar-*-400-normal.woff2', 400) + face('Readex Pro Variable', 'readex-pro-*-wght-normal.woff2', '160 700'),
  TOKENS_CSS: css, SHELL: text('shell.css'),
  JS: `const SPEC = ${JSON.stringify(spec)};\nconst SCREEN_CSS = ${JSON.stringify(text('screen.css'))};\nconst ART = ${JSON.stringify(Object.fromEntries([1, 2, 3].map(i => [i, `data:image/svg+xml;base64,${b64(`art/${i}.svg`)}`])))};\n`
    + ['screen.js', 'checker.js', 'app.js'].map(text).join('\n')
};
writeFileSync(new URL('./drift-checker.html', import.meta.url), text('index.html').replace(/\/\*(FONTS|TOKENS_CSS|SHELL|JS)\*\//g, (_, k) => parts[k]));
console.log('Built drift-checker.html');
