// Checks that measure the rendered screen. They know nothing about the planted mistakes.
const RULES = {
  contrast: { name: 'Contrast', why: 'Text needs 4.5:1 and bars need 3:1 (WCAG AA).' },
  offtoken: { name: 'Token values only', why: 'A hard-coded value stays behind when the theme changes.' },
  target:   { name: 'Touch size', why: 'Players tap fast, so every control needs 44 by 44 px.' },
  rtl:      { name: 'Arabic layout', why: 'Bars, arrows and text must start from the right in Arabic.' },
  strings:  { name: 'Translated text', why: 'English left inside the Arabic screen means a string was hard-coded.' },
  digits:   { name: 'Western digits', why: 'The kit uses 1, 2, 3 in both languages.' },
  caps:     { name: 'No all-caps', why: 'All-caps shouts, and Arabic has no capitals to match it.' },
  name:     { name: 'Screen reader names', why: 'An icon button without a name is read as just "button".' },
  economy:  { name: 'Reward cap', why: `One event can pay a player ${REWARD_CAP.toLocaleString('en-US')} at most.` },
  paid:     { name: 'No paid-only missions', why: 'A returning player must be able to finish without paying.' }
};

const rgba = s => { const m = s.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
const lum = c => [c.r, c.g, c.b].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
  .reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const colorsIn = s => (s.match(/rgba?\([^)]+\)/g) || []);

// The color or gradient stops directly behind an element. null = a picture, which can't be measured.
function backdrop(el, stop) {
  for (let e = el; e; e = e.parentElement) {
    const s = getComputedStyle(e);
    if (s.backgroundImage.includes('gradient')) return colorsIn(s.backgroundImage).map(rgba);
    if (s.backgroundImage !== 'none') return null;
    if (rgba(s.backgroundColor).a === 1) return [rgba(s.backgroundColor)];
    if (e === stop) break;
  }
  return null;
}
const ownText = el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.data.trim()).join(' ').trim();
const keyOf = el => el.closest('[data-k]')?.dataset.k;
const hidden = el => el.closest('.sr');

function allowedValues(root) {
  const cs = getComputedStyle(root), probe = root.appendChild(document.createElement('i'));
  const colors = new Set(), sizes = new Set(['0px']);
  for (const [n, t] of Object.entries(TOKENS.semantic)) {
    const v = cs.getPropertyValue('--' + n.replace('.', '-')).trim();
    if (t.type === 'color') { probe.style.color = v; colors.add(getComputedStyle(probe).color); }
    else if (t.type !== 'font') sizes.add(v);
  }
  Object.values(TOKENS.primitive.shared.space).forEach(v => sizes.add(v));
  probe.remove();
  return { colors, sizes };
}

function runChecks(root, lang, data) {
  const out = [], seen = Object.fromEntries(Object.keys(RULES).map(r => [r, 0]));
  const fail = (rule, el, msg, l = lang) => out.push({ rule, lang: l, k: typeof el === 'string' ? el : keyOf(el), msg });
  const ok = allowedValues(root), rtl = lang === 'ar';

  for (const el of root.querySelectorAll('*')) {
    if (hidden(el)) continue;
    const s = getComputedStyle(el), txt = el.closest('svg') ? '' : ownText(el);

    if (txt) {
      const bg = backdrop(el, root);
      seen.contrast++;
      if (!bg) fail('contrast', el, 'Text sits on a picture and can\'t be measured.');
      else {
        const r = Math.min(...bg.map(b => ratio(rgba(s.color), b)));
        if (r < 4.5) fail('contrast', el, `"\u2068${txt}\u2069" measures ${r.toFixed(1)}:1. It needs 4.5:1.`);
      }
      seen.digits++;
      if (/[٠-٩۰-۹]/.test(txt)) fail('digits', el, `"\u2068${txt}\u2069" uses Arabic-Indic digits.`);
      seen.caps++;
      if (/\b[A-Z]{4,}\b/.test(txt) || (s.textTransform === 'uppercase' && /[a-z]/i.test(txt))) fail('caps', el, `"\u2068${txt}\u2069" is in all-caps.`);
      if (rtl) {
        seen.strings++; seen.rtl++;
        if (/[A-Za-z]{2,}/.test(txt)) fail('strings', el, `"\u2068${txt}\u2069" is still English in the Arabic screen.`);
        if (s.textAlign === 'left') fail('rtl', el, `"\u2068${txt}\u2069" is pinned to the left.`);
      }
    }

    if (!el.closest('svg')) {
      seen.offtoken++;
      const used = [s.color, s.backgroundColor, ...colorsIn(s.backgroundImage)];
      if (parseFloat(s.borderTopWidth)) used.push(s.borderTopColor);
      const badColor = used.find(c => rgba(c).a !== 0 && !ok.colors.has(c));
      const badSize = [s.borderStartStartRadius, s.paddingInlineStart, s.paddingBlockStart, s.columnGap, s.fontSize]
        .find(v => /px$/.test(v) && !ok.sizes.has(v));
      if (badColor) fail('offtoken', el, `${badColor} is not a token of this game.`);
      else if (badSize) fail('offtoken', el, `${badSize} is not on the size or spacing scale.`);
    }

    if (el.matches('button')) {
      seen.target++; seen.name++;
      if (el.offsetWidth < 44 || el.offsetHeight < 44) fail('target', el, `The button is ${el.offsetWidth} by ${el.offsetHeight} px. It needs 44 by 44.`);
      if (!(el.getAttribute('aria-label') || el.textContent.trim())) fail('name', el, 'This button has an icon but no name for screen readers.');
    }
    if (el.matches('[role=progressbar]')) {
      const fill = el.firstElementChild, a = fill.getBoundingClientRect(), b = el.getBoundingClientRect();
      seen.contrast++;
      const r = ratio(rgba(getComputedStyle(fill).backgroundColor), rgba(s.backgroundColor));
      if (r < 3) fail('contrast', el, `The bar measures ${r.toFixed(1)}:1 against its track. It needs 3:1.`);
      if (rtl) { seen.rtl++; if (a.width && Math.abs(a.right - b.right) > 1) fail('rtl', el, 'The progress bar fills from the left.'); }
    }
    if (rtl && el.matches('.flip')) { seen.rtl++; if (!s.transform.startsWith('matrix(-1')) fail('rtl', el, 'The arrow points right, which is backwards in Arabic.'); }
  }

  const total = data.rewards.reduce((a, b) => a + b, 0);
  seen.economy++;
  if (total > REWARD_CAP) fail('economy', 'tier4', `This event pays ${total.toLocaleString('en-US')} in total. The cap is ${REWARD_CAP.toLocaleString('en-US')}.`);
  data.missions.forEach((m, i) => { seen.paid++; if (m.needsPurchase) fail('paid', 'mission' + i, 'This mission can only be finished by buying a pass.'); });
  return { out, seen };
}

// Renders every event state in both languages off screen and checks each one.
function audit(game, bugs = new Set()) {
  const lab = document.getElementById('lab'), found = new Map(), seen = {};
  let screens = 0;
  for (const lang of ['en', 'ar']) for (const key of ['mid', 'start', 'full', 'offline', 'ended']) {
    lab.innerHTML = `<div class="phone ${[...bugs].map(b => 'b-' + b).join(' ')}" data-game="${game}" lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">${screen(game, lang, scenarioState(game, key), bugs)}</div>`;
    const r = runChecks(lab.firstElementChild, lang, eventData(game, bugs));
    screens++;
    r.out.forEach(f => { const id = f.rule + f.k; if (!found.has(id)) found.set(id, { ...f, scenario: key }); });
    for (const k in r.seen) seen[k] = (seen[k] || 0) + r.seen[k];
  }
  lab.innerHTML = '';
  const byRule = Object.keys(RULES).map(rule => ({ rule, checked: seen[rule], fails: [...found.values()].filter(f => f.rule === rule) }));
  return { byRule, failing: byRule.filter(r => r.fails.length), screens, checked: Object.values(seen).reduce((a, b) => a + b, 0) };
}
