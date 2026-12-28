// The checker. It renders the coded screen, measures it, and compares it with the design spec.
// It knows nothing about the planted mistakes.
const TOLERANCE = 0.5; // px
const WESTERN_NAME = { fill: 'Background', stroke: 'Outline color', edge: 'Bottom edge', radius: 'Corner radius', padding: 'Padding', gap: 'Gap', size: 'Size', color: 'Color', fontSize: 'Text size', lineHeight: 'Line height', weight: 'Weight', font: 'Font', align: 'Fill starts from', mirror: 'Arrow direction', text: 'Text', name: 'Screen reader name', strokeWidth: 'Outline width', position: 'Position', missing: 'Layer' };
// Changes to these move other layers, so positions are only checked once none are left.
const MOVES = ['padding', 'gap', 'size', 'fontSize', 'lineHeight', 'weight', 'font', 'text', 'strokeWidth', 'missing'];

const nodesOf = spec => spec.nodes.flatMap(n => {
  if (!n.id.includes('*')) return [{ ...n, c: n.id, base: n }];
  return [1, 2, 3].map(i => ({ ...n, c: n.id, base: n, id: n.id.replace('*', i), parent: n.parent.replace('*', i), key: n.key?.replace('*', i) }));
});

// ---------- token values ----------
const cssVar = t => /^[a-z]+\.[a-z0-9]+$/.test(t) ? `var(--${t.replace('.', '-')})` : t;
const probe = document.createElement('i');
function resolve(t, prop) {
  if (!probe.isConnected) document.body.append(probe);
  probe.style.cssText = `position:absolute;visibility:hidden;${prop}:${cssVar(t)}`;
  return getComputedStyle(probe)[prop];
}
const colorOf = t => resolve(t, 'color');
const pxOf = t => parseFloat(resolve(t, 'width'));
const hex = c => { const m = c.match(/[\d.]+/g).map(Number); return m[3] === 0 ? 'none' : '#' + m.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase(); };
const lum = c => c.match(/[\d.]+/g).slice(0, 3).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const px = v => `${Math.round(v * 10) / 10} px`;

// ---------- reading the CSS source, so each mismatch points at a line ----------
function parseCSS(source) {
  const css = source.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')), rules = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const rule = { sel: m[1].trim(), end: m.index + m[0].length - 1, decls: [] };
    let at = m.index + m[1].length + 1;
    for (const part of m[2].split(';')) {
      const d = part.match(/^(\s*)([\w-]+)\s*:\s*([\s\S]+?)\s*$/);
      if (d) {
        const start = at + d[1].length;
        rule.decls.push({ prop: d[2], value: d[3], start, end: at + part.trimEnd().length, line: css.slice(0, start).split('\n').length, sel: rule.sel });
      }
      at += part.length + 1;
    }
    rules.push(rule);
  }
  return rules;
}
const CSS_PROPS = { fill: ['background', 'background-color'], stroke: ['border', 'border-color'], strokeWidth: ['border', 'border-width'], edge: ['box-shadow'], radius: ['border-radius'], padding: ['padding', 'padding-inline', 'padding-block'], gap: ['gap'], w: ['inline-size', 'width'], h: ['block-size', 'height'], color: ['color'], fontSize: ['font-size'], lineHeight: ['line-height'], weight: ['font-weight'], font: ['font-family'], align: ['left', 'right', 'inset-inline-start'] };
const INHERITED = ['color', 'fontSize', 'lineHeight', 'weight', 'font'];
function findDecl(rules, el, prop) {
  for (let e = el; e; e = INHERITED.includes(prop) ? e.parentElement : null) {
    let hit;
    for (const r of rules) {
      let on = false; try { on = e.matches(r.sel); } catch { /* half-typed selector */ }
      if (on) for (const d of r.decls) if (CSS_PROPS[prop].includes(d.prop)) hit = d;
    }
    if (hit) return { ...hit, own: e === el };
  }
  return null;
}

// ---------- measuring ----------
function mount(host, css, lang, strings) {
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>*{box-sizing:border-box;margin:0;font-synthesis:none}button{font:inherit;color:inherit;border:0;background:none;padding:0;text-align:inherit}.claim{text-align:center}h2{font:inherit}</style><style>${css.replace(/<\//g, '')}</style>${codedScreen(lang, strings)}`;
  return root;
}
const backdrop = el => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (!/, 0\)$/.test(c)) return c; } return 'rgb(255, 255, 255)'; };
const spacing = (list, rtl) => list.slice(1).map((b, i) => rtl ? list[i].left - b.right : b.left - list[i].right);

function measureScreen(root, lang, state, rules, positions) {
  const { spec, waived } = state, nodes = nodesOf(spec), byId = Object.fromEntries(nodes.map(n => [n.id, n])), rtl = lang === 'ar', found = [];
  const at = id => root.querySelector(`[data-node="${id}"]`);
  let checked = 0;
  const T = spec.text[lang];

  for (const n of nodes) {
    const el = at(n.id), add = (prop, design, code, extra = {}) => {
      if (!waived.has(`${n.c}|${prop}|${extra.kind || ''}`)) found.push({ c: n.c, id: n.id, prop, design, code, lang, ...extra });
    };
    checked++;
    const box = el?.getBoundingClientRect();
    if (!el || getComputedStyle(el).visibility === 'hidden' || (!box.width && !box.height)) { add('missing', 'On screen', 'Not on screen'); continue; }
    const s = getComputedStyle(el);
    // Compares one value, then checks that a matching value also comes from a token.
    const compare = (prop, token, same, design, code, extra = {}) => {
      checked++;
      const decl = findDecl(rules, el, extra.css || prop);
      if (!same) add(prop, design, code, { token, decl, ...extra });
      else if (decl && /\./.test(token) && !/var\(/.test(decl.value) && /#|rgb|\dpx/.test(decl.value)) add(prop, `${design}, from ${token}`, `${design}, typed by hand`, { token, decl, kind: 'hard' });
    };
    const color = (prop, token, code, extra) => { const d = colorOf(token); compare(prop, token, d === code, hex(d), hex(code), { swatch: [d, code], ...extra }); };
    const length = (prop, token, code, extra) => { const d = pxOf(token); compare(prop, token, Math.abs(d - code) <= TOLERANCE, px(d), px(code), { nums: [d, code], ...extra }); };

    if (n.fill) color('fill', n.fill, s.backgroundColor);
    if (n.stroke) color('stroke', n.stroke, s.borderTopColor);
    if (n.strokeWidth) length('strokeWidth', n.strokeWidth, parseFloat(s.borderTopWidth));
    if (n.edge) color('edge', n.edge, s.boxShadow.match(/rgba?\([^)]+\)/)?.[0] || 'rgba(0, 0, 0, 0)');
    if (n.radius) length('radius', n.radius, parseFloat(s.borderStartStartRadius), { top: n.top });
    if (n.w || n.h) {
      const want = [n.w && pxOf(n.w), n.h && pxOf(n.h)], got = [box.width, box.height];
      checked++;
      if (want.some((v, i) => v && Math.abs(v - got[i]) > TOLERANCE)) {
        const say = v => n.w && n.h ? `${px(v[0]).replace(' px', '')} by ${px(v[1])}` : px(n.w ? v[0] : v[1]);
        add('size', say(want), say(got), { token: n.h || n.w, decl: findDecl(rules, el, n.w ? 'w' : 'h'), nums: [n.h ? want[1] : want[0], n.h ? got[1] : got[0]], got, tap: n.tap });
      }
    }
    if (n.padding) {
      const want = n.padding.map(pxOf), got = [parseFloat(s.paddingBlockStart), parseFloat(s.paddingInlineStart), parseFloat(s.paddingInlineEnd)];
      checked++;
      if ([got[0] - want[0], got[1] - want[1], got[2] - want[1]].some(d => Math.abs(d) > TOLERANCE))
        add('padding', `${px(want[0])} block, ${px(want[1])} inline`, `${px(got[0])} block, ${px(got[1])} inline`, { token: n.padding.join(' '), decl: findDecl(rules, el, 'padding'), got });
    }
    if (n.gap) {
      const kids = nodes.filter(k => k.parent === n.id).map(k => at(k.id)?.getBoundingClientRect()).filter(Boolean);
      const gaps = spacing(kids, rtl), worst = gaps.reduce((a, b) => Math.abs(b - pxOf(n.gap)) > Math.abs(a - pxOf(n.gap)) ? b : a, pxOf(n.gap));
      length('gap', n.gap, worst);
    }
    if (n.align) {
      const p = el.parentElement.getBoundingClientRect(), off = rtl ? p.right - box.right : box.left - p.left;
      checked++;
      if (Math.abs(off) > TOLERANCE) add('align', rtl ? 'Right side' : 'Left side', rtl ? 'Left side' : 'Right side', { decl: findDecl(rules, el, 'align') });
    }
    if (n.mirror) { checked++; const flipped = s.transform.startsWith('matrix(-1'); if (flipped !== rtl) add('mirror', rtl ? 'Points left' : 'Points right', rtl ? 'Points right' : 'Points left', { decl: null }); }
    if (n.color && n.icon) color('color', n.color, s.color);
    if (n.key) {
      const d = colorOf(n.color), up = (function find(p) { return p.fill ? colorOf(p.fill) : find(byId[p.parent]); })(byId[n.parent]);
      const ratios = [contrast(d, up), contrast(s.color, backdrop(el))];
      color('color', n.color, s.color, { ratios });
      length('fontSize', n.size, parseFloat(s.fontSize));
      length('lineHeight', n.line, parseFloat(s.lineHeight));
      compare('weight', n.weight, s.fontWeight === n.weight, n.weight, s.fontWeight);
      const clean = f => f.replace(/["']/g, '');
      compare('font', n.font, clean(s.fontFamily) === clean(resolve(n.font, 'font-family')), clean(resolve(n.font, 'font-family')).split(',')[0], clean(s.fontFamily).split(',')[0]);
      checked++;
      if (el.textContent.trim() !== T[n.key]) add('text', T[n.key], el.textContent.trim(), { key: n.key });
    }
  }
  if (positions && !found.some(f => MOVES.includes(f.prop))) {
    for (const n of nodes) {
      const b = spec.boxes[lang]?.[n.id], p = spec.boxes[lang]?.[n.parent];
      if (!b || !p || found.some(f => f.id === n.id && f.prop === 'align')) continue;
      checked++;
      const e = at(n.id).getBoundingClientRect(), q = at(n.parent).getBoundingClientRect();
      const dx = (e.left - q.left) - (b[0] - p[0]), dy = (e.top - q.top) - (b[1] - p[1]);
      if (Math.max(Math.abs(dx), Math.abs(dy)) <= 1) continue;
      const dirs = [dy && Math.abs(dy) > 1 && `${px(Math.abs(dy))} ${dy > 0 ? 'lower' : 'higher'}`, Math.abs(dx) > 1 && `${px(Math.abs(dx))} to the ${dx > 0 ? 'right' : 'left'}`].filter(Boolean);
      if (!waived.has(`${n.c}|position|`)) found.push({ c: n.c, id: n.id, lang, prop: 'position', design: 'In place', code: dirs.join(', ') });
      break; // the layers below only move because this one did
    }
  }
  return { found, checked };
}

// Same component and same difference = one issue, whatever the number of copies or languages.
function runChecker(labs, state) {
  const rules = parseCSS(state.css), groups = new Map();
  let checked = 0;
  for (const lang of ['en', 'ar']) {
    const r = measureScreen(mount(labs[lang], state.css, lang, state.strings[lang]), lang, state, rules, !state.moved);
    checked += r.checked;
    for (const f of r.found) {
      const id = `${f.c}|${f.prop}|${f.kind || ''}${f.prop === 'text' ? f.lang : ''}`;
      const g = groups.get(id);
      if (g) { g.ids.add(f.id); g.langs.add(f.lang); } else groups.set(id, { ...f, key: f.key, uid: id, ids: new Set([f.id]), langs: new Set([f.lang]), name: nodesOf(state.spec).find(n => n.c === f.c).name });
    }
  }
  const order = state.spec.nodes.map(n => n.id);
  return { issues: [...groups.values()].sort((a, b) => order.indexOf(a.c) - order.indexOf(b.c)), checked, layers: nodesOf(state.spec).length };
}

// Text that matches the design but is still hard to read. Drift checks alone would miss it.
const weakText = (labs, spec) => nodesOf(spec).filter(n => n.key).map(n => { const el = labs.en.shadowRoot.querySelector(`[data-node="${n.id}"]`); return el && { name: n.name, r: contrast(getComputedStyle(el).color, backdrop(el)) }; }).filter(x => x && x.r < 4.5);

// ---------- fixing ----------
const wanted = { fill: i => `background: ${cssVar(i.token)}`, stroke: i => `border-color: ${cssVar(i.token)}`, strokeWidth: i => `border-width: ${cssVar(i.token)}`, edge: i => `box-shadow: inset 0 -4px 0 ${cssVar(i.token)}`, radius: i => `border-radius: ${i.top ? `${cssVar(i.token)} ${cssVar(i.token)} 0 0` : cssVar(i.token)}`, padding: i => `padding: ${i.token.split(' ').map(cssVar).join(' ')}`, gap: i => `gap: ${cssVar(i.token)}`, color: i => `color: ${cssVar(i.token)}`, fontSize: i => `font-size: ${cssVar(i.token)}`, lineHeight: i => `line-height: ${cssVar(i.token)}`, weight: i => `font-weight: ${i.token}`, font: i => `font-family: ${cssVar(i.token)}`, align: () => 'inset-inline-start: 0', size: i => `block-size: ${cssVar(i.token)}` };

const canFix = i => i.prop === 'text' || !!wanted[i.prop];
function fixCode(issue, state, el) {
  if (issue.prop === 'text') { state.strings[issue.lang][issue.key] = issue.design; return; }
  const node = nodesOf(state.spec).find(n => n.id === issue.id);
  const jobs = issue.prop === 'size' ? [node.w && ['w', `inline-size: ${cssVar(node.w)}`], node.h && ['h', `block-size: ${cssVar(node.h)}`]].filter(Boolean) : [[issue.prop, wanted[issue.prop](issue)]];
  for (const [prop, text] of jobs) {
    const rules = parseCSS(state.css), d = findDecl(rules, el, prop);
    const whole = d?.own && !(d.prop === 'border' || /^padding-/.test(d.prop));
    if (whole) state.css = state.css.slice(0, d.start) + text + state.css.slice(d.end);
    else { // nothing to replace on this element, so add the line to its own rule
      const cls = [...el.classList].find(c => rules.some(r => r.sel === '.' + c)) || el.classList[0], r = rules.filter(r => r.sel === '.' + cls).pop();
      state.css = r ? state.css.slice(0, r.end).replace(/([^;{\s])(\s*)$/, '$1;$2') + `  ${text};\n` + state.css.slice(r.end) : `${state.css}\n.${cls} {\n  ${text};\n}\n`;
    }
  }
}
// Accepting the code changes the design spec instead.
function keepCode(issue, state) {
  const base = state.spec.nodes.find(n => n.id === issue.c), { prop } = issue;
  if (issue.prop === 'text') { state.spec.text[issue.lang][issue.key] = issue.code; return; }
  const field = { fontSize: 'size', lineHeight: 'line' }[prop] || prop;
  if (issue.kind !== 'hard') {
    const token = issue.decl?.value.match(/^var\(--([a-z]+)-([a-z0-9]+)\)$/), named = token && `${token[1]}.${token[2]}`;
    if (issue.swatch) base[field] = named || hex(issue.swatch[1]);
    else if (prop === 'size') { if (base.w) base.w = issue.got[0] + 'px'; if (base.h) base.h = issue.got[1] + 'px'; }
    else if (prop === 'padding' && Math.abs(issue.got[1] - issue.got[2]) <= TOLERANCE) base.padding = [issue.got[0] + 'px', issue.got[1] + 'px'];
    else if (issue.nums) base[field] = named || issue.nums[1] + 'px';
    else if (prop === 'weight') base.weight = issue.code;
    else state.waived.add(`${issue.c}|${prop}|`);
    if (MOVES.includes(prop) || prop === 'position') state.moved = true;
  } else state.waived.add(`${issue.c}|${prop}|hard`);
}
const captureBoxes = labs => Object.fromEntries(['en', 'ar'].map(l => {
  const o = labs[l].shadowRoot.querySelector('.screen').getBoundingClientRect();
  return [l, Object.fromEntries([...labs[l].shadowRoot.querySelectorAll('[data-node]')].map(e => { const b = e.getBoundingClientRect(); return [e.dataset.node, [b.left - o.left, b.top - o.top, b.width, b.height].map(v => Math.round(v * 10) / 10)]; }))];
}));

// ---------- the design side: drawn from the spec alone, never from screen.css ----------
function drawDesign(spec, lang) {
  const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="width:100%;height:100%;display:block;${n.mirror && lang === 'ar' ? 'transform:scaleX(-1)' : ''}">${ICONS[n.icon]}</svg>`;
  return `<div class="design" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">` + nodesOf(spec).map(n => {
    let [x, y, w, h] = spec.boxes[lang]?.[n.id] || [];
    const st = [];
    if (n.fill) st.push(`background:${cssVar(n.fill)}`);
    if (n.image) st.push('background:var(--art) 50% 50%/cover');
    if (n.stroke) st.push(`border:${cssVar(n.strokeWidth)} solid ${cssVar(n.stroke)}`);
    if (n.radius) st.push(`border-radius:${n.top ? `${cssVar(n.radius)} ${cssVar(n.radius)} 0 0` : cssVar(n.radius)}`);
    if (n.edge) st.push(`box-shadow:inset 0 -4px 0 ${cssVar(n.edge)}`);
    if (n.color) st.push(`color:${cssVar(n.color)}`);
    if (n.key) st.push(`display:grid;place-content:center;white-space:nowrap;font-family:${cssVar(n.font)};font-size:${cssVar(n.size)};line-height:${cssVar(n.line)};font-weight:${n.weight}`);
    if (w !== undefined) st.push(`left:${x}px;top:${y}px;width:${w}px;height:${h}px`);
    const inner = n.key ? `<span></span>` : n.icon ? icon(n) : n.art ? `<img src="${ART[n.id.match(/\d/)[0]]}" alt="" style="width:100%;height:100%;display:block">` : '';
    return `<div data-node="${n.id}" style="${st.join(';').replace(/"/g, "'")}">${inner}</div>`;
  }).join('') + '</div>';
}
function fillDesignText(root, spec, lang) { for (const n of nodesOf(spec)) if (n.key) root.querySelector(`[data-node="${n.id}"] span`).textContent = spec.text[lang][n.key]; }
