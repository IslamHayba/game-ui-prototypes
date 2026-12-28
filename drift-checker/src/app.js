// The demo around the checker.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const labs = { en: $('labEn'), ar: $('labAr') };
const fresh = () => ({ css: SCREEN_CSS, strings: structuredClone(STRINGS), spec: structuredClone(SPEC), waived: new Set(), moved: false, log: [] });
let state = fresh(), past = [], result, current = 0, lang = 'en', view = 'side', tab = 'diff', note = '';

const TITLES = {
  fill: () => 'Background color is off', stroke: () => 'Outline color is off', edge: () => 'Bottom edge color is off',
  strokeWidth: i => `Outline is ${more(i, 'thicker', 'thinner')}`, radius: i => `Corners are ${more(i, 'rounder', 'sharper')}`,
  padding: () => 'Inner space is off', gap: i => `Items sit ${more(i, 'too far apart', 'too close together')}`,
  size: i => `Size is too ${more(i, 'large', 'small')}`, fontSize: i => `Text is too ${more(i, 'large', 'small')}`,
  lineHeight: i => `Lines are too ${more(i, 'tall', 'short')}`, weight: () => 'Text weight is off', font: () => 'Wrong font',
  color: () => 'Text color is off', align: () => 'Fills from the wrong side in Arabic', mirror: () => 'Arrow points the wrong way',
  text: i => i.lang === 'ar' && !/[\u0600-\u06ff]/.test(i.code) ? 'Still in English on the Arabic screen' : 'Wording is different',
  position: () => 'Sits in the wrong place', missing: () => 'Missing from the screen'
};
const more = (i, a, b) => i.nums[1] > i.nums[0] ? a : b;
const designWrong = i => !!i.ratios && i.ratios[0] < 4.5 && i.ratios[1] >= 4.5;
const titleOf = i => designWrong(i) ? `${i.name}: too faint in the design` : i.kind === 'hard' ? `${i.name}: color or size typed by hand` : `${i.name}: ${TITLES[i.prop](i).replace(/^./, c => c.toLowerCase())}`;
const WHY = {
  fill: 'Players learn what a button does by its color.', radius: 'Mixed corners make one kit look like two.', gap: 'Uneven spacing breaks the rhythm of the row.',
  align: 'In Arabic, progress starts on the right.', text: 'This string skipped translation.', fontSize: 'The size is not on the type scale.', position: 'A margin around this layer or the one before it changed.', missing: 'The design has this layer, but the player can\'t see it.'
};
function advise(i) {
  if (i.kind === 'hard') return { why: 'It looks right today. When the theme changes, this one stays behind.', rec: 'code' };
  if (designWrong(i)) return { rec: 'design', why: `The design has a problem here. Its text measures ${i.ratios[0].toFixed(1)}:1 and needs 4.5:1. The code measures ${i.ratios[1].toFixed(1)}:1, so the code is the better version.` };
  if (i.ratios && i.ratios[1] < 4.5) return { rec: 'code', why: `The code's text measures ${i.ratios[1].toFixed(1)}:1. It needs 4.5:1 to be readable.` };
  if (i.prop === 'size' && i.tap && Math.min(...i.got) < 44) return { rec: 'code', why: 'Players tap fast. Every control needs at least 44 by 44 px.' };
  if (i.prop === 'text' && !(i.lang === 'ar' && !/[\u0600-\u06ff]/.test(i.code))) return { rec: 'code', why: 'The text in code is not the text that was approved.' };
  return { rec: 'code', why: WHY[i.prop] || 'The code does not match the approved value.' };
}

// ---------- drawing ----------
function drawPhones() {
  mount($('code'), state.css, lang, state.strings[lang]);
  for (const id of ['design', 'ghost']) { $(id).innerHTML = drawDesign(state.spec, lang); fillDesignText($(id), state.spec, lang); }
  for (const b of [$('code'), $('design'), $('ghost')]) b.inert = true;
  fit();
}
function fit() {
  const bay = $('bayC').getBoundingClientRect(), room = view === 'over' ? 130 : 74;
  const k = Math.max(.3, Math.min((bay.height - room) / 667, (bay.width - 40) / 375, 1.15));
  document.querySelectorAll('.fit').forEach(f => { f.style.width = 375 * k + 'px'; f.style.height = 667 * k + 'px'; });
  for (const id of ['design', 'code', 'ghost']) $(id).style.transform = `scale(${k})`;
  wipe(); drawMarks();
}
function wipe() { const v = $('slider').value; $('ghost').style.clipPath = `inset(0 ${100 - v}% 0 0)`; $('wipe').style.left = v + '%'; }

function drawMarks() {
  const box = $('marks'), o = box.getBoundingClientRect(); box.innerHTML = '';
  if (!result || view === 'over' || !result.issues.length) return;
  const code = $('code').shadowRoot, design = $('design');
  const rect = (root, id) => { const e = root.querySelector(`[data-node="${id}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; };
  const put = (cls, x, y, w, h, text) => { const d = document.createElement('div'); d.className = cls; Object.assign(d.style, { left: x + 'px', top: y + 'px' }); if (w !== undefined) Object.assign(d.style, { width: w + 'px', height: h + 'px' }); if (text) d.textContent = text; box.append(d); return d; };
  const cur = result.issues[current];
  if (cur?.langs.has(lang)) for (const [root, left] of [[design, true], [code, false]]) {
    const d = left === designWrong(cur) ? '' : ' d';
    const ids = [...cur.ids], rects = ids.map(i => rect(root, i)).filter(r => r && r.w);
    if (!rects.length) continue;
    let low;
    if (cur.prop === 'gap') {
      const kids = nodesOf(state.spec).filter(n => n.parent === ids[0]).map(n => rect(root, n.id)).filter(Boolean).sort((a, b) => a.x - b.x);
      kids.slice(1).forEach((k, i) => { const p = kids[i]; put('gapm' + d, p.x + p.w, Math.min(p.y, k.y), k.x - p.x - p.w, Math.max(p.h, k.h)); });
      low = rects[0];
    } else { rects.forEach(r => put('ring' + d, r.x - 5, r.y - 5, r.w + 10, r.h + 10)); low = rects[rects.length > 1 ? 1 : 0]; }
    const text = cur.kind === 'hard' ? (left ? cur.token : 'Typed by hand') : left ? cur.design : cur.code;
    const tag = put('val' + d, 0, low.y + low.h + 10, undefined, undefined, text.length > 34 ? text.slice(0, 32) + '…' : text);
    const half = tag.offsetWidth / 2, side = o.width / 2, min = left ? 6 : side + 6, max = left ? side - 6 : o.width - 6;
    tag.style.left = Math.max(min + half, Math.min(max - half, low.x + low.w / 2)) + 'px';
    if (low.y + low.h + 44 > o.height) tag.style.top = low.y - 40 + 'px';
  }
  const used = [];
  result.issues.forEach((i, n) => {
    if (!i.langs.has(lang)) return;
    const r = rect(code, [...i.ids][0]); if (!r) return;
    const edge = rect(code, 'screen').x;
    let x = r.w < 150 && r.x - edge > 60 ? r.x - 18 : r.x - 4, y = r.y + 2;
    while (used.some(u => Math.hypot(u.x - x, u.y - y) < 28)) x += 29;
    used.push({ x, y });
    const b = document.createElement('button'); b.className = 'pin'; b.textContent = n + 1; b.title = titleOf(i);
    b.setAttribute('aria-label', `Difference ${n + 1}: ${titleOf(i)}`); b.setAttribute('aria-current', n === current);
    Object.assign(b.style, { left: x + 'px', top: y + 'px' }); b.onclick = () => select(n); box.append(b);
  });
}

function sourceBlock(i) {
  if (i.prop === 'text') return `<div class="src"><span>strings, ${i.lang === 'ar' ? 'Arabic' : 'English'}</span><span class="m">- ${esc(i.code)}</span><span class="p">+ ${esc(i.design)}</span></div>`;
  if (!i.decl) return '';
  const node = nodesOf(state.spec).find(n => n.id === i.id), cut = [[i.decl, i.prop === 'size' ? '' : wanted[i.prop](i)]];
  if (i.prop === 'size') {
    cut.length = 0;
    const el = labs[i.lang].shadowRoot.querySelector(`[data-node="${i.id}"]`), rules = parseCSS(state.css);
    for (const k of ['w', 'h']) { const d = node[k] && findDecl(rules, el, k); if (d) cut.push([d, `${k === 'w' ? 'inline' : 'block'}-size: ${cssVar(node[k])}`]); }
  }
  return `<div class="src"><span>screen.css, line ${cut[0][0].line}, ${esc(i.decl.sel)}</span>${cut.map(([d]) => `<span class="m">- ${esc(d.prop)}: ${esc(d.value)};</span>`).join('')}${cut.map(([, t]) => `<span class="p">+ ${esc(t)};</span>`).join('')}</div>`;
}
const clearOnes = () => result.issues.filter(i => canFix(i) && advise(i).rec === 'code');

function drawPanel() {
  const n = result.issues.length, P = $('panel');
  const measured = `${result.checked} comparisons on ${result.layers} layers, in English and Arabic.`;
  if (!n) {
    const weak = weakText(labs, state.spec);
    P.innerHTML = `<h2>The code matches the design</h2><p>${measured}</p>`
      + `<p>The checker compares values. A person still decides if the screen is clear, fun and right for the player.</p>`
      + (weak.length ? `<p class="advice">Matching is not the same as good. ${weak.map(w => `${esc(w.name)} is now ${w.r.toFixed(1)}:1 in both`).join(', ')}, and text needs 4.5:1.</p>` : '')
      + (state.log.length ? `<div class="row"><button class="btn" id="copy">Copy handoff report</button></div><ul class="log">${[...state.log].sort((a, b) => (a.how === 'code') - (b.how === 'code')).map(l => `<li><b>${l.how === 'code' ? 'Code fixed' : 'Design to update'}</b><br>${esc(l.title)}</li>`).join('')}</ul>` : '');
    if ($('copy')) $('copy').onclick = copyReport;
    return;
  }
  const i = result.issues[current], a = advise(i), fixable = canFix(i);
  const val = (side, k) => `<div class="${!!k === designWrong(i) ? 'good' : 'bad'}"><small>${k ? 'Code' : 'Design'}</small><b dir="auto">${i.swatch ? `<i class="sw" style="background:${i.swatch[k]}"></i>` : ''}${esc(i.kind === 'hard' ? (k ? 'Typed by hand' : i.token) : side)}</b></div>`;
  const code = `<button class="btn ${a.rec === 'code' ? '' : 'alt'}" id="fix">Fix the code</button>`, keep = `<button class="btn ${a.rec === 'design' ? '' : 'alt'}" id="keep">Keep code, update design</button>`;
  const edit = '<button class="btn" id="edit">Open the code</button>';
  P.innerHTML = `<h2>${n} ${n === 1 ? 'difference' : 'differences'}</h2><p>${measured}</p>`
    + `<div class="dots" role="group" aria-label="Differences">${result.issues.map((x, k) => `<button data-n="${k}" aria-current="${k === current}" aria-label="${esc(titleOf(x))}">${k + 1}</button>`).join('')}</div>`
    + `<div class="focus"><h3>${esc(titleOf(i))}</h3><div class="pair">${val(i.design, 0)}${val(i.code, 1)}</div>`
    + `<p>${esc(a.why)}${i.langs.size === 1 && i.langs.has('ar') ? ' Only the Arabic screen has this.' : ''}</p>${sourceBlock(i)}`
    + (note ? `<p class="advice">${esc(note)}</p>` : '')
    + `<div class="row">${fixable ? (a.rec === 'code' ? code + keep : keep + code) : edit + keep}</div></div>`
    + (clearOnes().length > 1 ? `<button class="link" id="all">Fix the ${clearOnes().length} clear mistakes in code</button>` : '');
  P.querySelectorAll('[data-n]').forEach(b => b.onclick = () => select(+b.dataset.n));
  if ($('fix')) $('fix').onclick = () => act('code');
  if ($('edit')) $('edit').onclick = () => setTab('css');
  $('keep').onclick = () => act('design');
  if ($('all')) $('all').onclick = fixAll;
}
function draw() {
  for (const [id, key, v] of [['views', 'v', view], ['langs', 'l', lang], ['tabs', 't', tab]]) $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset[key] === v));
  document.querySelector('main').dataset.view = view;
  $('panel').hidden = tab !== 'diff'; $('editor').hidden = tab !== 'css'; $('undo').disabled = !past.length;
  drawPanel(); drawPhones(); drawEditor();
}
function drawEditor() {
  if ($('css').value !== state.css) $('css').value = state.css;
  $('nums').textContent = state.css.split('\n').map((_, i) => i + 1).join('\n');
  const n = result.issues.length;
  $('edstate').textContent = n ? `${n} ${n === 1 ? 'difference' : 'differences'}. ${titleOf(result.issues[current])}.` : 'The code matches the design.';
}

// ---------- actions ----------
function check(keepId) {
  result = runChecker(labs, state);
  if (!result.issues.length && state.moved) { state.spec.boxes = captureBoxes(labs); state.moved = false; result = runChecker(labs, state); }
  const at = result.issues.findIndex(i => i.uid === keepId);
  current = at >= 0 ? at : Math.max(0, Math.min(current, result.issues.length - 1));
}
const showLang = () => { const i = result.issues[current]; if (i && !i.langs.has(lang)) lang = [...i.langs][0]; };
const snapshot = () => ({ ...state, strings: structuredClone(state.strings), spec: structuredClone(state.spec), waived: new Set(state.waived), log: [...state.log] });
function remember() { past.push(snapshot()); if (past.length > 50) past.shift(); }
function select(n) { current = n; note = ''; showLang(); draw(); }
function apply(i, how) {
  const el = labs[i.lang].shadowRoot.querySelector(`[data-node="${i.id}"]`);
  if (how === 'code') fixCode(i, state, el); else keepCode(i, state);
  state.log.push({ how, title: titleOf(i), design: i.design, code: i.code, token: i.token, line: i.decl?.line });
}
function act(how) {
  remember(); note = '';
  const i = result.issues[current]; apply(i, how); check();
  if (result.issues.some(x => x.uid === i.uid)) { note = 'That line changed, but another rule still overrides it. Open the code to finish it.'; state.log.pop(); check(i.uid); }
  showLang(); draw();
}
function fixAll() {
  remember(); note = '';
  for (let guard = 0; guard < 40; guard++) {
    const before = result.issues.length, next = clearOnes()[0]; if (!next) break;
    apply(next, 'code'); check();
    if (result.issues.some(i => i.uid === next.uid)) { state.log.pop(); break; }
  }
  showLang(); draw();
}
function setTab(t) {
  tab = t; draw();
  const line = result.issues[current]?.decl?.line;
  if (t === 'css' && line) {
    const lines = state.css.split('\n'), start = lines.slice(0, line - 1).join('\n').length + 1, ed = $('css');
    ed.focus({ preventScroll: true }); ed.setSelectionRange(start, start + lines[line - 1].length); ed.scrollTop = Math.max(0, line * 20 - ed.clientHeight / 2); $('nums').scrollTop = ed.scrollTop;
  }
}
async function copyReport() {
  const L = state.log, row = l => `- ${l.title}. Design: ${l.design}. Code: ${l.code}.${l.token ? ` Token: ${l.token}.` : ''}`;
  const part = (h, how) => L.some(l => l.how === how) ? `\n## ${h}\n${L.filter(l => l.how === how).map(row).join('\n')}\n` : '';
  const text = `# Dive complete: design check\n${result.checked} comparisons on ${result.layers} layers, English and Arabic.\n${part('Fixed in code', 'code')}${part('Update in design', 'design')}`;
  let ok = true;
  try { await navigator.clipboard.writeText(text); } catch {
    const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove();
  }
  $('copy').textContent = ok ? 'Copied' : 'Copy was blocked by the browser';
}

let typing;
$('css').oninput = () => {
  $('nums').textContent = $('css').value.split('\n').map((_, i) => i + 1).join('\n');
  clearTimeout(typing);
  typing = setTimeout(() => {
    remember(); state.css = $('css').value; const known = new Set(result.issues.map(i => i.uid)); check();
    const fresh = result.issues.findIndex(i => !known.has(i.uid)); if (fresh >= 0) current = fresh;
    note = ''; showLang(); draw();
  }, 300);
};
$('css').onscroll = () => { $('nums').scrollTop = $('css').scrollTop; };
$('views').onclick = e => { if (e.target.dataset.v) { view = e.target.dataset.v; draw(); } };
$('langs').onclick = e => { if (e.target.dataset.l) { lang = e.target.dataset.l; draw(); } };
$('tabs').onclick = e => { if (e.target.dataset.t) setTab(e.target.dataset.t); };
$('slider').oninput = wipe;
$('undo').onclick = () => { clearTimeout(typing); state = past.pop(); note = ''; check(); showLang(); draw(); };
$('reset').onclick = () => { clearTimeout(typing); state = fresh(); past = []; current = 0; lang = 'en'; view = 'side'; tab = 'diff'; note = ''; check(); draw(); };
addEventListener('resize', fit);
addEventListener('keydown', e => {
  if (/TEXTAREA|INPUT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey || !result.issues.length) return;
  const n = result.issues.length;
  if (e.key === 'ArrowRight') select((current + 1) % n); else if (e.key === 'ArrowLeft') select((current + n - 1) % n);
});
document.fonts.ready.then(async () => {
  await Promise.all(['400 32px Lalezar', '400 14px "Readex Pro Variable"', '700 14px "Readex Pro Variable"'].flatMap(f => [document.fonts.load(f, 'Aa1'), document.fonts.load(f, 'عا')]));
  check(); draw();
});
