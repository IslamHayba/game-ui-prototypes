// Opens the built page and tests the checker. Needs Playwright and Chrome: node test/check.cjs
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const p = await b.newPage({ viewport: { width: 1440, height: 789 } });
  const errors = [], requests = [];
  p.on('pageerror', e => errors.push(e.message));
  p.on('request', r => /^http/.test(r.url()) && requests.push(r.url()));
  await p.goto('file://' + require('path').resolve(__dirname, '../drift-checker.html')); await p.waitForTimeout(500);
  const out = await p.evaluate(() => {
    const log = [], ok = (n, v, x = '') => log.push(`${v ? 'pass' : 'FAIL'}  ${n}${v ? '' : '  ' + x}`), ids = () => result.issues.map(i => i.uid).join(', ');
    ok('finds 9 differences', result.issues.length === 9, ids());
    // each planted mistake alone: fix the other 8 first
    const all = result.issues.map(i => i.uid);
    for (const uid of all) {
      $('reset').onclick();
      for (const o of all) if (o !== uid) { select(result.issues.findIndex(i => i.uid === o)); act('code'); }
      ok(`alone: ${uid}`, result.issues.length === 1 && result.issues[0].uid === uid, ids());
      act('code'); ok(`  fixed: ${uid}`, !result.issues.length, ids());
    }
    // keep the code for every difference, updating the design
    $('reset').onclick(); for (let k = 0; k < 12 && result.issues.length; k++) act('design');
    ok('keep code for all ends clean', !result.issues.length, ids());
    // the intended path
    $('reset').onclick(); fixAll(); ok('fix clear ones leaves the design problem', ids() === 'hint|color|', ids());
    ok('  recommends updating the design', advise(result.issues[0]).rec === 'design');
    act('design'); ok('  ends clean', !result.issues.length, ids()); ok('  no weak text left', !weakText(labs, state.spec).length);
    $('undo').onclick(); act('code'); ok('matching but unreadable is reported', weakText(labs, state.spec).length === 1);
    $('undo').onclick(); act('design');
    // new mistakes nobody planted
    const clean = state.css, tryEdit = (name, from, to, want, fix = true) => {
      const at = clean.indexOf(from); if (at < 0) return ok(name, false, 'text not found');
      state.css = clean.replace(from, to); check();
      const hit = result.issues.find(i => i.uid === want);
      ok(`edit: ${name}`, hit && result.issues.length === 1, ids());
      if (hit && fix) { current = result.issues.indexOf(hit); act('code'); ok(`  fixed: ${name}`, !result.issues.length, ids()); }
    };
    const inRule = (sel, from, to) => { const i = clean.indexOf(`\n${sel} {`), j = clean.indexOf('}', i), r = clean.slice(i, j); return [r, r.replace(from, to)]; };
    const E = (n, sel, from, to, want, fix) => { const [a, b] = inRule(sel, from, to); a === b ? ok(n, false, 'no change made') : tryEdit(n, a, b, want, fix); };
    E('title size', '.title', 'var(--type-title)', '28px', 'title|fontSize|');
    E('title font', '.title', 'var(--font-display)', 'Arial', 'title|font|');
    E('title line height', '.title', 'var(--line-title)', '30px', 'title|lineHeight|');
    E('amount weight', '.amount', '700', '400', 'card.*.amount|weight|');
    E('goal padding', '.goal', 'var(--space-3) var(--space-4)', '12px 10px', 'goal|padding|');
    E('sheet radius', '.sheet', 'var(--radius-sheet) var(--radius-sheet) 0 0', '8px 8px 0 0', 'sheet|radius|');
    E('card outline color', '.card', 'var(--border-hairline)', '#000', 'card.*|stroke|');
    E('card outline width', '.card', 'var(--stroke-card)', '3px', 'card.*|strokeWidth|');
    E('button edge', '.claim', 'var(--action-edge)', '#333', 'claim|edge|');
    E('button height', '.claim', 'var(--size-cta)', '40px', 'claim|size|');
    E('progress color', '.bar-fill', 'var(--progress-fill)', 'red', 'bar.fill|fill|');
    E('color line deleted', '.goal-count', 'color: var(--text-accent);', '', 'goal.count|color|');
    E('hard-coded same color', '.claim', 'var(--action-fill)', '#FF7352', 'claim|fill|hard');
    E('margin', '.rewards', 'margin-block-start: var(--space-3)', 'margin-block-start: 20px', 'rewards|position|', false);
    E('hidden layer', '.hint', 'color', 'display: none; color', 'hint|missing|', false);
    tryEdit('arrow in Arabic', 'transform: scaleX(-1);', '', 'again.icon|mirror|', false);
    for (const junk of ['', '.claim {', clean + '\n.x {{{ color:', '</style><b>']) { state.css = junk; check(); draw(); }
    ok('survives broken CSS', true);
    $('reset').onclick(); ok('start again restores 9', result.issues.length === 9);
    return log;
  });
  // typing in the editor
  await p.click('[data-t=css]'); await p.fill('#css', (await p.inputValue('#css')).replace('gap: var(--space-4)', 'gap: 30px')); await p.waitForTimeout(500);
  out.push((await p.evaluate(() => result.issues.some(i => i.code === '30 px')) ? 'pass' : 'FAIL') + '  typing re-measures');
  out.push((errors.length ? 'FAIL' : 'pass') + '  no page errors ' + errors.join('; '), (requests.length ? 'FAIL' : 'pass') + '  no network requests');
  console.log(out.join('\n')); await b.close(); process.exit(out.some(l => l.startsWith('FAIL')) ? 1 : 0);
})();
