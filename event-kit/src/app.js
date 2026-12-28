const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const GAMES = ['dana', 'comet'], BRAND = { dana: 'coral-500', comet: 'acid-400' };
const PLANTED = ['contrast', 'offtoken', 'target', 'rtl', 'strings', 'digits', 'caps', 'name', 'economy', 'paid', 'urgency'];
const app = {
  mode: 'play', lang: 'en', review: 'dana', scenario: 'mid', brand: {},
  st: { dana: scenarioState('dana', 'mid'), comet: scenarioState('comet', 'mid') },
  pick: { c: 'Mission card', k: 'mission2' }, bugs: new Set(PLANTED), result: null, at: 0
};

/* ---------- phones ---------- */
const bays = [$('#bay0'), $('#bay1')];
const bayGame = i => (app.mode === 'review' ? app.review : GAMES[i]);
const bayBugs = i => (app.mode === 'review' && i === 0 ? app.bugs : new Set());

function drawPhones() {
  const focus = document.activeElement?.closest('.phone') && { bay: document.activeElement.closest('.bay').id, k: document.activeElement.dataset.k };
  bays.forEach((bay, i) => {
    const g = bayGame(i), bugs = bayBugs(i), ev = EVENTS[g];
    if (!$('.phone', bay)) bay.innerHTML = '<div class="cap"></div><div class="fit"><div class="phone"><div class="scroll"></div><div class="toast" role="status"></div></div></div>';
    bay.dataset.game = g;
    $('.cap', bay).innerHTML = app.mode === 'review'
      ? (i ? '<b>Built from the kit</b>' : `<b>AI draft</b><span class="tag ai">Prepared example</span>`)
      : `<b>${ev.name.en}</b><span>${ev.genre}</span>`;
    const ph = $('.phone', bay), box = $('.scroll', ph), top = box.scrollTop;
    ph.className = 'phone ' + [...bugs].map(b => 'b-' + b).join(' ');
    ph.dataset.game = g; ph.lang = app.lang; ph.dir = app.lang === 'ar' ? 'rtl' : 'ltr';
    const old = Object.fromEntries($$('.fill', box).map(f => [f.parentElement.dataset.k, f.style.getPropertyValue('--p')]));
    box.innerHTML = screen(g, app.lang, app.st[g], bugs);
    box.scrollTop = top;
    const moved = $$('.fill', box).map(f => [f, f.style.getPropertyValue('--p'), old[f.parentElement.dataset.k]]).filter(([, now, was]) => was && was !== now);
    moved.forEach(([f, , was]) => f.style.setProperty('--p', was));
    if (moved.length) { box.offsetWidth; moved.forEach(([f, now]) => f.style.setProperty('--p', now)); }
  });
  if (focus?.k) $(`#${focus.bay} [data-k="${focus.k}"]`)?.focus({ preventScroll: true });
  highlight();
}
function fit() {
  bays.forEach(b => {
    const s = Math.min((b.clientHeight - 74) / 760, (b.clientWidth - 36) / 375, 1.15), f = $('.fit', b);
    f.style.width = 375 * s + 'px'; f.style.height = 760 * s + 'px';
    $('.phone', f).style.transform = `scale(${s})`; b.scale = s;
  });
}
function highlight() {
  $$('.hl, .hl-bad').forEach(e => e.classList.remove('hl', 'hl-bad'));
  if (app.mode === 'inspect') bays.forEach(b => $(`[data-k="${app.pick.k}"]`, b)?.classList.add('hl'));
  const f = app.mode === 'review' && current();
  if (f) { const el = $(`[data-k="${f.k}"]`, bays[0]); el?.classList.add('hl-bad'); el?.scrollIntoView({ block: 'nearest' }); }
}
function toast(bay, text) {
  const t = $('.toast', bay); t.textContent = text; t.classList.add('on');
  clearTimeout(t.timer); t.timer = setTimeout(() => t.classList.remove('on'), 2200);
}
function celebrate(bay, from) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ph = $('.phone', bay), o = ph.getBoundingClientRect(), s = bay.scale;
  const mid = r => [(r.left + r.width / 2 - o.left) / s - 10, (r.top + r.height / 2 - o.top) / s - 10];
  const [x, y] = mid(from), [X, Y] = mid($('.c-wallet .i', ph).getBoundingClientRect());
  for (let i = 0; i < 10; i++) {
    const c = document.createElement('div'); c.className = 'fly'; c.style.cssText = 'left:0;top:0';
    c.innerHTML = icon(EVENTS[ph.dataset.game].currency.icon); ph.append(c);
    const dx = Math.cos(i * 2.4) * 46, dy = Math.sin(i * 2.4) * 46;
    c.animate([{ transform: `translate(${x}px,${y}px) scale(.4)` }, { transform: `translate(${x + dx}px,${y + dy}px) scale(1.5)`, offset: .35, easing: 'ease-in' }, { transform: `translate(${X}px,${Y}px) scale(.8)` }],
      { duration: 700 + i * 35, easing: 'ease-out' }).onfinish = () => c.remove();
  }
}

/* ---------- playing ---------- */
function play(bay, btn) {
  const g = $('.phone', bay).dataset.game, st = app.st[g], t = T[app.lang], ev = EVENTS[g], k = btn.dataset.k;
  if (k === 'retry') {
    st.offline = false;
    st.missions.forEach(m => { if (m.state === 'pending') m.state = 'done'; });
    st.tiers.forEach((x, i) => { if (x === 'pending') st.tiers[i] = 'claimed'; });
    drawPhones(); return toast(bay, t.sent);
  }
  const i = +k.slice(-1);
  if (k.startsWith('tier')) {
    if (btn.dataset.state !== 'ready') return;
    const from = btn.getBoundingClientRect();
    st.tiers[i] = st.offline ? 'pending' : 'claimed';
    drawPhones();
    if (!st.offline) { celebrate(bay, from); toast(bay, t.won(TIERS[i].amount ? `${num(TIERS[i].amount)} ${ev.currency[app.lang]}` : t.crate)); }
  } else if (k.startsWith('btn')) {
    const m = st.missions[i];
    if (btn.dataset.state === 'go') m.count = Math.min(ev.missions[i].goal, m.count + Math.ceil(ev.missions[i].goal / 3));
    else if (btn.dataset.state !== 'claim') return;
    else { m.state = st.offline ? 'pending' : 'done'; }
    drawPhones();
    if (m.state === 'done') toast(bay, t.full);
  }
}

/* ---------- panel: play ---------- */
const resolved = (g, name) => getComputedStyle(bays.find(b => b.dataset.game === g) || bays[0]).getPropertyValue('--' + name.replace('.', '-')).trim();
const hexRgb = h => rgba('rgb(' + [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',') + ')');
function brandStyle() {
  let s = $('#brand') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'brand' }));
  s.textContent = Object.entries(app.brand).map(([g, v]) => `[data-game="${g}"]{--${BRAND[g]}:${v}}`).join('');
}
function brandRow(g) {
  const v = resolved(g, 'action.fill'), r = ratio(hexRgb(v), hexRgb(resolved(g, 'action.label')));
  return { v, r, html: `<span class="res ${r >= 4.5 ? 'ok' : 'no'}">${r.toFixed(1)}:1 ${r >= 4.5 ? 'passes' : 'fails'}</span>` };
}
function panelPlay() {
  const n = Object.keys(NOTES).length;
  return `<h2>Same components, two games</h2>
  <p>Both phones run the same ${n} components. Only the token values, content and artwork change. Tap through either one.</p>
  <h3>Event state</h3><div class="chips" id="scen">${Object.entries(SCENARIOS).map(([k, s]) => `<button data-s="${k}" aria-pressed="${k === app.scenario}">${s.label}</button>`).join('')}</div>
  <h3>Change a brand color</h3><p>One primitive changes and every part that uses it follows. The number is the button label's contrast.</p>
  ${GAMES.map(g => { const b = brandRow(g); return `<label class="brand"><input type="color" data-brand="${g}" value="${b.v.toLowerCase()}"><span>${EVENTS[g].name.en}</span><span data-ratio="${g}">${b.html}</span></label>`; }).join('')}
  <div class="row"><button class="btn alt" id="unbrand">Reset colors</button></div>
  <h3>What differs between the games</h3>
  <table><tr><th>Token</th><th>Dana Deep</th><th>Scrap Comet</th></tr>${['action.fill', 'surface.canvas', 'radius.card', 'type.title', 'font.display'].map(tokenRow).join('')}</table>
  <p class="foot">Concept prototype. Both games are made up. Coded with Claude, key art generated with AI. Keys: 1, 2, 3 for modes, L for language.</p>`;
}

/* ---------- panel: inspect ---------- */
const NOTES = {
  'Button': { use: 'Starts a mission or claims its points.', a11y: ['The name includes the mission, so "Claim" makes sense on its own.', 'Finished buttons stay reachable and say their state in words.'], states: ['go', 'claim', 'pending', 'done', 'locked'] },
  'Reward tier': { use: 'One reward on the event track.', a11y: ['State is read out loud and shown with an icon, never by color alone.', 'Locked tiers stay reachable so a screen reader can list what is ahead.'], states: ['locked', 'ready', 'pending', 'claimed'] },
  'Mission card': { use: 'One task with its progress and its button.', a11y: ['The row is a list item, so players hear how many missions there are.', 'The whole row mirrors in Arabic. Numbers stay left to right.'], states: ['go', 'claim', 'pending', 'done', 'locked'] },
  'Progress': { use: 'Shows how far a mission or the event has come.', a11y: ['Uses the progressbar role with current and highest value.', 'Fills from the right in Arabic.'] },
  'Wallet': { use: 'The player\'s balance.', a11y: ['A hidden word, "Balance", comes before the number.'] },
  'Timer': { use: 'Time left in the event.', a11y: ['Plain text. It does not announce every change.'] },
  'Close button': { use: 'Leaves the event.', a11y: ['Icon only, so its name comes from a label in both languages.'] },
  'Notice': { use: 'Tells the player the connection dropped and claims are safe.', a11y: ['Announced politely, without stealing focus.'] }
};
const varsOf = c => {
  const el = $(`#bay0 [data-k="${app.pick.k}"]`); if (!el) return [];
  const own = [el, ...$$('*', el).filter(e => e.closest('[data-c]') === el)], found = new Set();
  const walk = rules => { for (const r of rules) {
    if (r.selectorText) { let hit = false; try { hit = own.some(e => e.matches(r.selectorText)); } catch {} if (hit) (r.style.cssText.match(/--[\w-]+/g) || []).forEach(v => found.add(v.slice(2))); }
  } };
  walk($('#css-components').sheet.cssRules);
  return Object.keys(TOKENS.semantic).filter(n => found.has(n.replace('.', '-')));
};
function tokenRow(name) {
  const t = TOKENS.semantic[name];
  const cell = g => { const v = t.type === 'color' ? resolved(g, name) : t[g].split(',')[0].replace(/'| Variable/g, ''); return (t.type === 'color' ? `<span class="sw" style="background:${v}"></span>` : '') + (t[g].startsWith('{') ? t[g].slice(1, -1) : v); };
  return `<tr><td>${name}</td><td>${cell('dana')}</td><td>${cell('comet')}</td></tr>`;
}
function specimen(c, g, state) {
  const t = T[app.lang], ev = EVENTS[g];
  if (c === 'Button') return C.button('x', state, t, { flip: state === 'go' });
  if (c === 'Reward tier') return C.tier(1, TIERS[1], state, t, ev);
  const m = ev.missions[2], count = state === 'go' ? 2 : state === 'locked' ? 3 : m.goal;
  return `<ul style="display:contents">${C.mission(2, m, { count }, state, t, app.lang, new Set(), ev)}</ul>`;
}
function measure(el) {
  const texts = [el, ...$$('*', el)].filter(e => !hidden(e) && !e.closest('svg') && ownText(e));
  const rs = texts.map(e => { const b = backdrop(e); return b && Math.min(...b.map(x => ratio(rgba(getComputedStyle(e).color), x))); }).filter(Boolean);
  return { size: `${el.offsetWidth} by ${el.offsetHeight} px`, contrast: rs.length ? Math.min(...rs).toFixed(1) + ':1' : 'No text' };
}
const cleanHtml = el => { const c = el.cloneNode(true); [c, ...$$('*', c)].forEach(e => { e.removeAttribute('data-k'); e.classList.remove('hl'); if (!e.classList.length) e.removeAttribute('class'); }); $$('svg', c).forEach(s => s.replaceWith(document.createComment(' icon '))); return c.outerHTML.replace(/></g, '>\n<'); };
function panelInspect() {
  const { c, k } = app.pick, note = NOTES[c], els = bays.map(b => $(`[data-k="${k}"]`, b));
  if (!els[0]) return `<h2>Pick a component</h2><p>Click any part of either phone.</p>`;
  const m = els.map(measure), dir = app.lang === 'ar' ? 'rtl' : 'ltr';
  return `<h2>${c}</h2><p>${note.use} Click any part of either phone to inspect it.</p>
  <div class="row"><button class="btn" id="copy">Copy handoff spec</button></div>
  ${note.states ? `<h3>All states</h3><div class="states">${GAMES.map(g => `<div class="phone ${c === 'Mission card' ? 'wide' : ''}" data-game="${g}" lang="${app.lang}" dir="${dir}" inert>${note.states.map(s => specimen(c, g, s)).join('')}</div>`).join('')}</div>` : ''}
  <h3>Tokens it uses</h3><table><tr><th>Token</th><th>Dana Deep</th><th>Scrap Comet</th></tr>${varsOf(c).map(tokenRow).join('')}</table>
  <h3>Measured on screen</h3><table><tr><th></th><th>Dana Deep</th><th>Scrap Comet</th></tr>
  <tr><td>Size</td><td>${m[0].size}</td><td>${m[1].size}</td></tr><tr><td>Lowest text contrast</td><td>${m[0].contrast}</td><td>${m[1].contrast}</td></tr></table>
  <h3>Accessibility and Arabic</h3>${note.a11y.map(x => `<p>${x}</p>`).join('')}
  <h3>Markup</h3><pre></pre>`;
}
function specText() {
  const { c, k } = app.pick, note = NOTES[c], els = bays.map(b => $(`[data-k="${k}"]`, b)), m = els.map(measure);
  return `# ${c}\n\n${note.use}\n\n${note.states ? `States: ${note.states.join(', ')}\n\n` : ''}| Token | Use | Dana Deep | Scrap Comet |\n| --- | --- | --- | --- |\n`
    + varsOf(c).map(n => { const t = TOKENS.semantic[n]; return `| ${n} | ${t.use} | ${t.dana} | ${t.comet} |`; }).join('\n')
    + `\n\nSize: ${m[0].size}\nLowest text contrast: ${[...new Set(m.map(x => x.contrast))].join(' and ')}\n\n${note.a11y.map(x => '- ' + x).join('\n')}\n\n\`\`\`html\n${cleanHtml(els[0])}\n\`\`\`\n`;
}

/* ---------- panel: review ---------- */
const current = () => { const f = app.result?.draft.failing; return f?.length ? f[app.at % f.length].fails[0] : null; };
function showIssue() { const f = current(); if (f) { app.lang = f.lang; setScenario(f.scenario); } }
function runReview() { app.result = { draft: audit(app.review, app.bugs), kit: audit(app.review) }; app.at = 0; showIssue(); }
function panelReview() {
  const R = app.result;
  if (!R) return `<h2>Does the AI draft hold up?</h2>
    <p>On the left is a draft with typical AI mistakes. It was prepared for this demo, with the mistakes planted on purpose. On the right is the same screen built from the kit.</p>
    <p>Look first. Then run the checks. They measure both screens in 5 event states and 2 languages.</p>
    <div class="row"><button class="btn" id="run">Run checks</button></div>`;
  const f = R.draft.failing, now = f.length ? f[app.at % f.length] : null;
  const card = now
    ? `<div class="focus"><div>Issue ${app.at % f.length + 1} of ${f.length}</div><h3>${RULES[now.rule].name}</h3><p class="measure"></p><p>${RULES[now.rule].why}${now.fails.length > 1 ? ` Found in ${now.fails.length} places.` : ''}</p>
       <div class="row"><button class="btn" id="fix">Fix it</button>${f.length > 1 ? '<button class="btn alt" id="skip">Next issue</button>' : ''}</div></div>`
    : app.bugs.has('urgency')
      ? `<div class="focus"><div>Every check passes, but</div><h3>The draft is still wrong</h3><p class="measure">It says "${{ en: 'Ends any minute', ar: 'تنتهي بعد لحظات' }[app.lang]}" next to a timer that shows 2 days left.</p><p>No rule caught this. It is false pressure on the player, and only a person reading the screen will see it.</p><div class="row"><button class="btn" id="human">Rewrite the line</button></div></div>`
      : `<div class="focus"><h3>Ready to hand off</h3><p>The checks caught 10 problems. A person caught the last one.</p><div class="row"><button class="btn alt" id="again">Start over</button></div></div>`;
  const res = r => `<span class="res ${r.fails.length ? 'no' : 'ok'}">${r.fails.length ? r.fails.length + ' found' : 'Pass'}</span>`;
  return `<h2>${f.length ? `${f.length} of ${R.draft.byRule.length} checks fail` : 'All checks pass'}</h2>
  <p>${R.draft.checked.toLocaleString('en-US')} measurements across ${R.draft.screens} screens of the draft.</p>${card}
  <h3>All checks</h3><table><tr><th>Check</th><th>AI draft</th><th>Kit</th></tr>${R.draft.byRule.map((r, i) => `<tr><td>${RULES[r.rule].name}</td><td>${res(r)}</td><td>${res(R.kit.byRule[i])}</td></tr>`).join('')}</table>`;
}

/* ---------- wiring ---------- */
function drawPanel(keep) {
  const p = $('#panel'), top = p.scrollTop;
  p.innerHTML = { play: panelPlay, inspect: panelInspect, review: panelReview }[app.mode]();
  p.scrollTop = keep ? top : 0;
  const pre = $('pre', p); if (pre) pre.textContent = cleanHtml($(`#bay0 [data-k="${app.pick.k}"]`));
  const f = app.mode === 'review' && current(); if (f) $('.measure', p).textContent = f.msg;
}
function draw(keep) {
  document.body.dataset.mode = app.mode;
  $$('#modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === app.mode));
  $$('#langs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === app.lang));
  $$('#games button').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === app.review));
  drawPhones(); fit(); drawPanel(keep);
}
const hush = () => $$('.toast').forEach(t => t.classList.remove('on'));
function setMode(m) { hush(); app.mode = m; if (m === 'inspect' && !$(`#bay0 [data-k="${app.pick.k}"]`)) app.pick = { c: 'Mission card', k: 'mission2' }; draw(); }
function setLang(l) { hush(); app.lang = l; draw(true); }
function setScenario(k) { hush(); app.scenario = k; GAMES.forEach(g => (app.st[g] = scenarioState(g, k))); }

document.addEventListener('click', e => {
  const b = e.target.closest('button'), bay = e.target.closest('.bay');
  if (bay) {
    if (app.mode === 'inspect') { const c = e.target.closest('[data-c]'); if (c) { app.pick = { c: c.dataset.c, k: c.dataset.k }; highlight(); drawPanel(); } return; }
    if (b) play(bay, b); return;
  }
  if (!b) return;
  if (b.dataset.mode) setMode(b.dataset.mode);
  else if (b.dataset.l) setLang(b.dataset.l);
  else if (b.dataset.g) { app.review = b.dataset.g; app.result = null; app.bugs = new Set(PLANTED); draw(); }
  else if (b.dataset.s) { setScenario(b.dataset.s); draw(true); $(`[data-s="${app.scenario}"]`).focus(); }
  else if (b.id === 'unbrand') { app.brand = {}; brandStyle(); draw(true); }
  else if (b.id === 'run') { runReview(); draw(); $('#fix')?.focus(); }
  else if (b.id === 'skip') { app.at++; showIssue(); draw(true); $('#skip').focus(); }
  else if (b.id === 'fix') { const keep = app.at; app.bugs.delete(app.result.draft.failing[keep % app.result.draft.failing.length].rule); runReview(); app.at = keep; showIssue(); draw(true); ($('#fix') || $('#human'))?.focus(); }
  else if (b.id === 'human') { app.bugs.delete('urgency'); draw(true); $('#again').focus(); }
  else if (b.id === 'again') { app.bugs = new Set(PLANTED); app.result = null; setScenario('mid'); draw(); $('#run').focus(); }
  else if (b.id === 'copy') { const done = () => { b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy handoff spec'), 1500); };
    const old = () => { const a = Object.assign(document.createElement('textarea'), { value: specText() }); document.body.append(a); a.select(); const good = document.execCommand('copy'); a.remove(); good ? done() : (b.textContent = 'Copy was blocked'); };
    navigator.clipboard ? navigator.clipboard.writeText(specText()).then(done, old) : old(); }
});
document.addEventListener('input', e => {
  const g = e.target.dataset.brand; if (!g) return;
  app.brand[g] = e.target.value; brandStyle(); $(`[data-ratio="${g}"]`).innerHTML = brandRow(g).html; app.result = null;
});
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches('input')) return;
  const m = { 1: 'play', 2: 'inspect', 3: 'review' }[e.key];
  if (m) setMode(m); else if (e.key.toLowerCase() === 'l') setLang(app.lang === 'en' ? 'ar' : 'en');
});
addEventListener('resize', fit);
draw();
document.fonts.ready.then(() => draw(true));
