// The tool: brief in, phones, review panel, developer spec.
const $ = s => document.querySelector(s);
let sample = null, aiState = 'wait', busy = null, tab = 'pieces', open = null, format = 'md', run = null;
let mine = []; try { mine = JSON.parse(localStorage.getItem('p2p-runs') || '[]'); } catch { /* private window */ }
const time = at => new Date(at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
const block = c => run?.popup?.blocks.find(b => b.c === c);
const plain = t => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const kept = t => { for (const [k, all] of [['mine', mine], ['saved', SAVED]]) { const i = all.findIndex(r => plain(r.brief) === plain(t)); if (i >= 0) return [k, i]; } };
let waiting = null, note = '', removed = null;
const keep = list => { mine = list; try { localStorage.setItem('p2p-runs', JSON.stringify(mine)); } catch { /* private window */ } };
const tag = (cls, icon, t) => `<span class="tag ${cls}">${ICON[icon] || ''}${t}</span>`;

// Take any answer, live or saved, through the same steps.
function take(text, brief, source) {
  const raw = parseAnswer(text);
  run = { brief, text, source, by: {}, past: [], ok: new Set(), no: new Map() }; open = null; saying = null; tab = 'pieces';
  if (!raw || (raw.status !== 'cannot' && !Array.isArray(raw.blocks))) run.error = 'The AI answered in a form this tool cannot use, so nothing was drawn.';
  else if (raw.status === 'cannot') run.cannot = { reason: String(raw.reason || 'This is not a popup brief.').slice(0, 300), tries: (Array.isArray(raw.try) ? raw.try : []).filter(t => typeof t === 'string').slice(0, 3) };
  else { Object.assign(run, sanitize(raw)); run.ai = run.now = facts(run.popup); if (!run.popup.blocks.length) { run.popup = null; run.error = 'Nothing in the answer was in the kit, so nothing was drawn.'; } }
  draw(true);
}
function review() {
  if (!run?.popup) return;
  const frames = [...document.querySelectorAll('#phones .c-frame')].map(f => [f.closest('[lang]').lang, f]);
  run.results = [...RULES.map(r => ({ ...r, found: r.run(run.popup) })), ...SCREEN.map(r => { const found = frames.length ? r.run(frames) : []; return { ...r, group: 'Screen', found, value: r.value }; })];
  run.open = run.results.flatMap(r => r.found.map(f => ({ ...f, rule: r })));
  run.asks = approvals(run.popup, run.brief, run.doubts); run.left = run.asks.filter(a => !run.ok.has(a.key) && !run.no.has(a.key)); run.rejected = run.asks.filter(a => run.no.has(a.key));
  run.ready = !run.open.length && !run.left.length && !run.rejected.length;
}
// Who changed what: compare the popup now with what the AI sent.
const facts = p => ({ ...Object.fromEntries(p.blocks.flatMap(b => b.items ? b.items.map(i => [KIT.items[i.id].en, num(i.amount)]) : b.c === 'price' ? [['Price', `$${b.usd.toFixed(2)}`]] : 'en' in b ? [[`${KIT.components[b.c].name}, English`, b.en], [`${KIT.components[b.c].name}, Arabic`, b.ar]] : [])), 'How often': KIT.frequency[p.frequency] });
function edit(fn, by) { fn(run.popup); const now = facts(run.popup); for (const k in now) if (now[k] !== run.now[k]) run.by[k] = by; run.now = now; }
const changesOf = r => { const at = run; run = r; const c = changes(); run = at; return c; };
const changes = () => [...run.past, ...Object.keys(run.now).filter(k => run.now[k] !== run.ai[k]).map(k => ({ what: k, from: run.ai[k], to: run.now[k], by: run.by[k] }))];

// Saying no to an approval: change it here, or reject it with a reason.
let saying = null;
function fields(a) {
  const text = (b, l) => ({ label: `${KIT.components[b.c].name}, ${l === 'ar' ? 'Arabic' : 'English'}`, value: b[l], l, set: v => { b[l] = v.trim(); } });
  if (a.id === 'amounts') return block('rewards').items.map(i => ({ label: KIT.items[i.id].en, value: i.amount, n: 1, bad: v => !(Number.isInteger(+v) && +v >= 1 && +v <= 1e7), set: (v, q) => {
    for (const b of TEXTS(q)) for (const l of ['en', 'ar']) b[l] = b[l].replace(/\d[\d,.]*\d/g, m => (numbersIn(m)[0] === i.amount ? num(+v) : m));
    i.amount = +v; } }));
  if (a.id === 'price') return [{ label: 'Price in US dollars', value: block('price').usd, n: .01, bad: v => !(+v > 0 && +v < 1000), set: v => { block('price').usd = Math.round(v * 100) / 100; } }];
  if (a.id === 'arabic') return TEXTS(run.popup).map(b => text(b, 'ar'));
  return a.id.startsWith('claim-') ? ['en', 'ar'].map(l => text(block(a.c), l)) : [];
}
const sayNo = a => { const f = fields(a); return (f.length ? `<p><b>Change it yourself</b></p>${f.map((x, i) => `<label for="f-${i}">${x.label}<input id="f-${i}" ${x.n ? `type="number" min="${x.n}" step="${x.n}"` : x.l === 'ar' ? 'lang="ar" dir="rtl"' : ''} value="${esc(x.value)}"></label>`).join('')}<div class="row"><button class="main" data-save>Save my change</button></div><p><b>Or say what is wrong</b></p>` : '')
  + `<label for="f-why">${f.length ? 'Reason' : 'What is wrong?'}<input id="f-why" dir="auto" maxlength="200" placeholder="${a.id === 'amounts' ? 'Too generous for one day' : 'A few words are enough'}"></label><div class="row"><button class="${f.length ? 'ghost' : 'main'}" data-reject>Reject</button>${sample ? '<button class="ghost" data-askfix>Ask AI to change it</button>' : ''}<button class="ghost" data-back>Back</button></div>`; };


// Phones
const HAVE = { coins: 4320, gems: 85 };
// Rewards the player now owns leave the popup: coins and gems fly to the balance and count up, everything else lands on the stall counter.
function collect(phone) {
  const items = block('rewards')?.items || [], calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const home = phone.getBoundingClientRect(), k = home.width / 360;
  const spot = el => { const b = el.getBoundingClientRect(); return [(b.left + b.width / 2 - home.left) / k, (b.top + b.height / 2 - home.top) / k]; };
  const from = [...phone.querySelectorAll('.c-rewards img')].map(spot);
  return () => items.forEach((it, i) => {
    const count = phone.querySelector(`[data-have="${it.id}"]`), total = HAVE[it.id] + it.amount, put = phone.querySelector(`[data-put="${it.id}"]`);
    if (calm || !from[i]) { if (count) count.textContent = num(total); put?.classList.add('on'); return; }
    const [x, y] = from[i], [tx, ty] = spot(count ? count.previousElementSibling : put.firstElementChild), many = count ? Math.min(8, it.amount) : 1;
    for (let n = 0; n < many; n++) {
      const f = document.createElement('div'), a = n / many * 6.28, out = many > 1 ? 34 : 0; f.className = 'fly'; f.innerHTML = img(it.id); phone.append(f);
      const at = (px, py, size) => `translate(${px}px, ${py}px) scale(${size})`;
      const go = f.animate([
        { transform: at(x, y, 1), opacity: 1, easing: 'cubic-bezier(.2, .8, .4, 1)' },
        { transform: at(x + Math.cos(a) * out, y + Math.sin(a) * out - 16, 1.15), opacity: 1, offset: .35, easing: 'cubic-bezier(.6, 0, .8, .4)' },
        { transform: at(tx, ty, count ? .5 : 1), opacity: 1 }], { duration: 900, delay: i * 140 + n * 70, fill: 'both' });
      go.onfinish = () => {
        f.remove(); put?.classList.add('on'); if (!count) return;
        count.textContent = num(HAVE[it.id] + Math.round(it.amount * (n + 1) / many));
        count.parentElement.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 180 });
      };
    }
  });
}
function drawPhones(pop) {
  $('#phones').innerHTML = ['en', 'ar'].map(l => `<div class="fit"><div class="phone" lang="${l}" dir="${l === 'ar' ? 'rtl' : 'ltr'}"><div class="game" ${ART.bg ? `style="background-image:url(${ART.bg})"` : ''} aria-hidden="true"><div class="hud"><span>${l === 'ar' ? 'المستوى 12' : 'Level 12'}</span><span dir="ltr">${img('coins')}<b data-have="coins">${num(HAVE.coins)}</b></span><span dir="ltr">${img('gems')}<b data-have="gems">${num(HAVE.gems)}</b></span></div></div>`
    + (busy ? `<div class="over bare"><div class="wait-box"><i></i>${l === 'ar' ? 'جارٍ التجهيز' : 'Building'}</div></div>` : run?.popup ? `<div class="over ${pop ? 'pop' : ''} ${block('art') ? '' : 'bare'}">${drawPopup(run.popup, l)}</div>` : '') + `</div></div>`).join('');
  fit(); mark();
}
function fit() {
  const box = $('#phones').getBoundingClientRect(), one = innerWidth <= 640;
  const k = Math.min(1, (box.height - 18) / 730, one ? 1 : (box.width - 44) / 720);
  document.querySelectorAll('.fit').forEach(f => { f.style.width = 360 * k + 'px'; f.style.height = 730 * k + 'px'; f.firstChild.style.transform = `scale(${k})`; });
}
function mark() {
  document.querySelectorAll('.hl,.hl-bad').forEach(e => e.classList.remove('hl', 'hl-bad'));
  const c = tab === 'pieces' ? open : tab === 'rules' ? run?.open?.[0]?.c : tab === 'asks' ? run?.left?.[0]?.c : null;
  if (c) document.querySelectorAll(`.phone [data-c="${c}"]`).forEach(e => e.classList.add(tab === 'rules' ? 'hl-bad' : 'hl'));
}
// Stand-in for the phone's own store sheet. Nothing is charged, and it asks for no payment details.
let buying = null;
const STORE = {
  en: { store: 'Store demo', pay: 'Pay', cancel: 'Cancel', free: 'Nothing is charged here', fail: 'Try a failed payment', busy: 'Paying', bad: 'Payment failed', none: 'No charge. Your pack is still here.', again: 'Try again' },
  ar: { store: 'متجر تجريبي', pay: 'ادفع', cancel: 'إلغاء', free: 'لن يُخصم أي مبلغ هنا', fail: 'جرّب فشل الدفع', busy: 'جارٍ الدفع', bad: 'لم يكتمل الدفع', none: 'لم يُخصم أي مبلغ، وباقتك ما زالت هنا.', again: 'حاول مرة أخرى' }
};
function sheet(state) {
  const { phone, btn } = buying, l = phone.lang, t = STORE[l], usd = block('price')?.usd, price = usd ? ` <bdi dir="ltr">$${usd.toFixed(2)}</bdi>` : '', items = block('rewards')?.items || [];
  phone.querySelector('.pay')?.remove(); btn.closest('.over').inert = true;
  phone.insertAdjacentHTML('beforeend', `<div class="pay ${state}"><div role="dialog" aria-label="${t.store}"><small>${t.store}</small>`
    + (state === 'busy' ? `<i></i><b role="status">${t.busy}${price}</b><small>${t.free}</small>`
    : state === 'bad' ? `<b role="alert">${t.bad}</b><p>${t.none}</p><button class="yes" data-pay="ask">${t.again}</button><button data-pay="cancel">${t.cancel}</button>`
    : `<b>${esc(block('title')?.[l] || btn.textContent)}</b><p>${items.map(i => `<span>${img(i.id)}<bdi dir="ltr">×${num(i.amount)}</bdi></span>`).join('')}</p><button class="yes" data-pay="busy">${t.pay}${price}</button><button data-pay="cancel">${t.cancel}</button><small>${t.free}</small><button class="try" data-pay="bad">${t.fail}</button>`) + '</div></div>');
  phone.querySelector('.pay .yes')?.focus({ preventScroll: true });
}
function pay(step, btn) {
  if (btn) buying = { btn, phone: btn.closest('.phone') };
  const now = buying, over = now?.btn.closest('.over');
  if (!now?.btn.isConnected) return;
  if (step === 'cancel') { now.phone.querySelector('.pay')?.remove(); over.inert = false; now.btn.focus({ preventScroll: true }); buying = null; return; }
  sheet(step);
  if (step === 'busy') setTimeout(() => { if (!now.btn.isConnected) return; now.phone.querySelector('.pay')?.remove(); leave(now.btn, true); }, 1100);
}
function leave(btn, paid) {
  const phone = btn.closest('.phone'), ar = phone.lang === 'ar', go = btn.dataset.go, prizes = !!block('rewards'), balance = prizes && block('rewards').items.every(i => i.id in HAVE);
  if (go === 'buy' && !paid) return pay('ask', btn);
  // A free popup whose main button only says OK still hands over what it shows. The close button never does.
  const gives = prizes && (go === 'claim' || go === 'buy' || go === 'ok' && btn.dataset.c === 'primary' && !block('price')), fly = gives ? collect(phone) : null;
  const say = go === 'buy' ? (balance ? ['Paid. Added to your balance', 'تم الدفع وأضفناها إلى رصيدك'] : prizes ? ['Paid. Added to your stall', 'تم الدفع وأضفناها إلى دكانك'] : ['Paid. Thank you!', 'تم الدفع، شكرًا لك!'])
    : gives && balance ? ['Added to your balance', 'أضفناها إلى رصيدك']
    : gives ? ['Added to your stall', 'أضفناها إلى دكانك']
    : { claim: ['Done!', 'تم!'], play: prizes ? ['Play to earn these rewards', 'العب لتكسب هذه المكافآت'] : ['Back to the game', 'عودة إلى اللعب'], visit: prizes ? ['Earn these rewards at the event', 'اكسب هذه المكافآت في الفعالية'] : ['The event opens here', 'تفتح هنا الفعالية'], update: prizes ? ['Update first, then the rewards arrive', 'حدّث اللعبة أولًا لتصلك المكافآت'] : ['The app store opens here', 'يفتح هنا متجر التطبيقات'], ok: ['Popup closed', 'أُغلقت النافذة'] }[go];
  const away = go === 'visit' || go === 'update', shut = run.popup.trigger === 'maintenance', stock = gives ? block('rewards').items.filter(i => !(i.id in HAVE)) : [];
  phone.querySelector('.over').remove();
  // The popup is not the end: the player lands in front of Zuzu's stall, with what they just got on the counter.
  if (!away) {
    scene(phone, 'scene');
    phone.insertAdjacentHTML('beforeend', `<ul class="counter">${stock.map(i => `<li data-put="${i.id}"><span>${img(i.id)}</span><bdi dir="ltr">×${num(i.amount)}</bdi><span class="sr">${KIT.items[i.id][phone.lang]}</span></li>`).join('')}</ul>`);
  }
  phone.insertAdjacentHTML('beforeend', `<div class="toast"><b role="status">${(shut && !gives && !away ? ['Your stall is safe', 'دكانك بأمان'] : say)[+ar]}</b>${away || shut ? '' : `<button data-open-stall>${ar ? 'افتح دكانك' : 'Open your stall'}</button>`}<button class="quiet" data-again>${ar ? 'اعرض النافذة من جديد' : 'Show the popup again'}</button></div>`);
  phone.querySelector('.toast button').focus({ preventScroll: true });
  fly?.();
}
const scene = (phone, id) => ART[id] && phone.querySelector('.hud').insertAdjacentHTML('beforebegin', `<div class="scene" style="background-image:url(${ART[id]})"></div>`);
function openStall(btn) {
  const phone = btn.closest('.phone'), ar = phone.lang === 'ar';
  scene(phone, 'scene-open');
  phone.querySelector('.toast b').textContent = ar ? 'فتحنا! وصل أول الزبائن' : 'Open! Customers are here';
  btn.remove(); phone.querySelector('[data-again]').focus({ preventScroll: true });
}

// Panel
const TABS = { pieces: 'AI choices', rules: 'Rules', asks: 'Approvals', spec: 'Spec' };
const swatch = n => { const t = TOKENS[n], color = t.value.startsWith('#'); return `<i ${color ? `style="background:${t.value}"` : 'style="visibility:hidden"'}></i><span>${n}</span><span class="v">${color ? t.from + ' ' + t.value : esc(t.value.replace(/'| Variable|, sans-serif/g, ''))}</span>`; };
const tokensOf = c => (USES[c] || []).filter(n => !n.startsWith('header.') || n === 'header.' + run.popup.tone);
const told = b => b.c === 'art' ? KIT.art[b.id] : b.c === 'rewards' ? b.items.map(i => `${num(i.amount)} ${KIT.items[i.id].en.toLowerCase()}`).join(', ') : b.c === 'timer' ? `${b.hours} hours` : b.c === 'days' ? `Day ${b.current} of ${b.total}` : b.c === 'price' ? `$${b.usd.toFixed(2)}` : b.en;
const VIEW = {
  pieces() {
    const p = run.popup, all = new Set(['frame', 'close', ...p.blocks.map(b => b.c)].flatMap(tokensOf));
    return `<h2>${esc(p.name)}</h2><p>${p.blocks.length} pieces and ${all.size} tokens, all from the kit. Click one to see why and edit it.</p>
      <div class="facts">${[KIT.audience[p.audience], KIT.trigger[p.trigger], KIT.frequency[p.frequency], `Tone: ${p.tone}`].map(t => `<span class="tag">${t}</span>`).join('')}</div>`
      + p.blocks.map(b => `<div class="piece"><button data-piece="${b.c}" aria-expanded="${open === b.c}"><b>${KIT.components[b.c].name}</b><span dir="auto">${esc(told(b))}</span></button>${open === b.c ? `<div class="more"><p>${b.by || (b.why ? `AI: ${esc(b.why)}` : 'The AI gave no reason.')}</p>${'en' in b ? `<label for="t-en">English<input id="t-en" data-text="en" value="${esc(b.en)}"></label><label for="t-ar">Arabic<input id="t-ar" data-text="ar" lang="ar" dir="rtl" value="${esc(b.ar)}"></label>` : ''}<div class="tok">${tokensOf(b.c).map(swatch).join('') || ''}</div></div>` : ''}</div>`).join('')
      + `<details><summary>What the AI sent, untouched</summary><pre>${esc(pretty(run.text))}</pre></details><details><summary>The prompt it got</summary><pre>${esc(run.source.prompt || buildPrompt(run.brief))}</pre></details>`;
  },
  rules() {
    const o = run.open, f = o[0], groups = Map.groupBy ? Map.groupBy(run.results, r => r.group) : run.results.reduce((m, r) => m.set(r.group, [...(m.get(r.group) || []), r]), new Map());
    return (f ? `<h2>Problem 1 of ${o.length}</h2><div class="focus b"><p><b>${esc(f.rule.label)}</b></p><p>${esc(f.msg)}</p>${f.was ? `<div class="quote" dir="auto">${esc(f.was)}</div>` : ''}<div class="row">${f.fix ? `<button class="main" data-fix>${esc(f.fixLabel)}</button>` : sample ? '<button class="main" data-redo>Ask AI to fix it</button>' : f.c && 'en' in (block(f.c) || {}) ? `<button class="main" data-edit="${f.c}">Edit the text</button>` : '<p>Pick another result, or open the live copy to ask the AI again.</p>'}${f.fix && sample ? '<button class="ghost" data-redo>Ask AI instead</button>' : ''}${!f.fix && sample && f.c && 'en' in (block(f.c) || {}) ? `<button class="ghost" data-edit="${f.c}">Edit the text</button>` : ''}</div></div>`
      : `<h2>All ${run.results.length} rules pass</h2><p>Code ran these on the AI's answer. The AI does not mark its own work.</p>`)
      + (run.dropped.length ? `<h3>Left out before drawing</h3>${run.dropped.map(d => `<div class="rule"><div>${esc(d.what)}<small>${esc(d.why)}</small></div>${tag('wait', 'minus', 'Left out')}</div>`).join('')}` : '')
      + [...groups].map(([g, rs]) => `<h3>${g}</h3>${rs.map(r => `<div class="rule"><div>${esc(r.label)}${r.value ? `<small>${r.value}</small>` : ''}</div>${r.found.length ? tag('bad', 'stop', 'Blocked') : tag('good', 'check', 'Pass')}</div>`).join('')}`).join('');
  },
  asks() {
    const a = run.left[0], done = run.asks.length - run.left.length, no = run.rejected.length;
    return (a ? `<h2>Approval ${done + 1} of ${run.asks.length}</h2><p>Code cannot judge these. A person has to.</p><div class="focus w"><p><b>${a.title}</b></p><p>${esc(a.text)}</p>${a.id === 'arabic' && saying !== a.key ? `<div class="quote" lang="ar" dir="rtl">${TEXTS(run.popup).map(b => esc(b.ar)).join('<br>')}</div>` : ''}${saying === a.key ? sayNo(a) : '<div class="row"><button class="main" data-ok>Approve</button><button class="ghost" data-no>Do not approve</button></div>'}</div>`
      : no ? `<h2>${no} rejected</h2><p>The popup stays a draft, and the spec says why. Decide again when it is sorted out.</p>`
      : `<h2>Approved</h2><p>A person has checked everything that code cannot.</p>`)
      + run.asks.map((x, i) => { const why = run.no.get(x.key), ok = run.ok.has(x.key); return `<div class="rule"><div>${x.title}${x.id.startsWith('doubt') ? `<small>${esc(x.text)}</small>` : ''}${why !== undefined ? `<small dir="auto">${why ? 'Reason: ' + esc(why) : 'No reason given'}</small>` : ''}${ok || why !== undefined ? `<button class="again" data-decide="${i}" aria-label="Decide again: ${esc(x.title)}">Decide again</button>` : ''}</div>${ok ? tag('good', 'check', 'Approved') : why !== undefined ? tag('bad', 'stop', 'Rejected') : tag('wait', 'person', 'Waiting')}</div>`; }).join('')
      + (changes().length ? `<h3>Changed after the AI's answer</h3>${changes().map(c => `<div class="rule"><div>${c.what}<small>AI: <bdi>${esc(c.from ?? 'not there')}</bdi></small><small>Now: <bdi>${esc(c.to)}</bdi></small></div><small>${c.by}</small></div>`).join('')}` : '');
  },
  spec() {
    const ready = run.ready;
    return `<h2>Developer spec</h2>${ready ? tag('good', 'check', 'Approved, ready to build') : tag('wait', 'person', `Draft: ${status()}`)}
      <div class="seg"><button class="ghost" data-format="md" aria-pressed="${format === 'md'}">Spec</button><button class="ghost" data-format="json" aria-pressed="${format === 'json'}">Data for the game</button></div>
      <button class="main" data-copy style="width:100%">Copy ${format === 'md' ? 'spec' : 'data'}</button><pre id="spec">${esc(spec())}</pre>`;
  }
};
const pretty = t => { const v = parseAnswer(t); return v ? JSON.stringify(v, null, 1) : t; };
const status = () => [run.open.length && `${run.open.length} problem${run.open.length > 1 ? 's' : ''}`, run.left.length && `${run.left.length} approval${run.left.length > 1 ? 's' : ''}`].filter(Boolean).join(' and ').replace(/.$/, '$& left') + (run.rejected.length ? `${run.open.length || run.left.length ? ', ' : ''}${run.rejected.length} rejected` : '');
function spec() {
  const p = run.popup, id = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'popup', ready = run.ready, key = b => `popup.${id}.${b.c}`;
  if (format === 'json') return JSON.stringify({ id, approved: ready, ...(run.rejected.length && { rejected: run.rejected.map(a => ({ item: a.title, reason: run.no.get(a.key) })) }), tone: p.tone, audience: p.audience, trigger: p.trigger, frequency: p.frequency, blocks: p.blocks.map(({ why, by, en, ar, ...b }) => (en !== undefined ? { ...b, text: key({ c: b.c }) } : b)), strings: { en: Object.fromEntries(TEXTS(p).map(b => [key(b), b.en])), ar: Object.fromEntries(TEXTS(p).map(b => [key(b), b.ar])) } }, null, 2);
  const used = [...new Set(['frame', 'close', ...p.blocks.map(b => b.c)].flatMap(tokensOf))];
  return [`# ${p.name}`, `Status: ${ready ? 'approved' : 'draft, ' + status()}`, `Brief: ${run.brief}`, '', '## When it shows', `- Who: ${KIT.audience[p.audience]}`, `- When: ${KIT.trigger[p.trigger]}`, `- How often: ${KIT.frequency[p.frequency]}`, '',
    '## Pieces, top to bottom', `- Frame: tone ${p.tone}, close button always on`, ...p.blocks.map(b => `- ${KIT.components[b.c].name}: ${told(b)}${b.action ? ` (action: ${b.action})` : ''}`), '',
    '## Text', ...TEXTS(p).flatMap(b => [key(b), `  en: ${b.en}`, `  ar: ${b.ar}`]), '',
    '## Behavior', '- Arabic mirrors the whole popup. Digits, timer and price stay left to right.', '- Focus starts on the main button. Escape and the close button both close it.', '- With reduced motion on, it appears without movement.', '- After it closes, the player is at their stall. Coins and gems count up in the balance, other rewards land on the counter. The next step is opening the stall, never another offer.', ...(block('timer') ? ['- When the timer ends, close the popup and do not show it again.'] : []), ...(block('rewards') && block('primary')?.action === 'claim' ? ['- Claim once. If the connection drops, keep the claim and send it later.'] : []), ...(block('price') ? ['- Take the price from the store, in the player\'s own currency.', '- The buy button opens the phone\'s own store sheet. The store draws it, so do not design or copy it.', '- Give the rewards only after the store confirms the payment, once per receipt.', '- If the player cancels or the payment fails, return to the popup. Charge nothing and add nothing.'] : []), '',
    '## Tokens', ...used.map(n => `- ${n}: ${TOKENS[n].value}`), '',
    '## Decisions by a person', ...run.asks.map(a => `- ${run.ok.has(a.key) ? 'Approved' : run.no.has(a.key) ? 'REJECTED' : 'Waiting'}: ${a.title}${a.id.startsWith('doubt') ? ` (${a.text})` : ''}${run.no.get(a.key) ? `. Reason: ${run.no.get(a.key)}` : ''}`), ...changes().map(c => `- ${c.what}: AI had ${c.from ?? 'nothing'}, now ${c.to} (${c.by.toLowerCase()})`), '',
    '## Checks', ...run.results.map(r => `- ${r.found.length ? 'BLOCKED' : 'Pass'}: ${r.label}`)].join('\n');
}
function drawPanel() {
  const v = $('#view'), top = v.scrollTop;
  if (busy) { $('#tabs').innerHTML = ''; $('#next').innerHTML = ''; return; }
  if (!run?.popup) {
    $('#tabs').innerHTML = ''; $('#next').innerHTML = '';
    v.innerHTML = run?.cannot ? `<h2>No popup for this one</h2><p dir="auto">${esc(run.cannot.reason)}</p>${run.cannot.tries.length ? `<h3>Try one of these</h3><div class="row" style="display:grid;gap:8px">${run.cannot.tries.map(t => `<button class="ghost" data-use="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}`
      : `<h2>${esc(run.error)}</h2><div class="focus w"><p>${run.why || 'Bad answers happen. The tool shows them instead of guessing.'}</p>${sample && run.brief ? '<div class="row"><button class="main" data-retry>Try again</button></div>' : ''}</div>${run.text ? `<details open><summary>What the AI sent, untouched</summary><pre>${esc(run.text)}</pre></details>` : ''}`;
    return;
  }
  const n = { rules: [run.open.length, 'bad'], asks: [run.left.length || run.rejected.length, run.left.length ? 'wait' : 'bad'] };
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, t]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${t}${n[k]?.[0] ? `<span class="${n[k][1]}">${n[k][0]}</span>` : ''}</button>`).join('');
  v.innerHTML = VIEW[tab](); v.scrollTop = top;
  const to = run.open.length ? ['rules', `Fix ${run.open.length} problem${run.open.length > 1 ? 's' : ''}`] : run.left.length ? ['asks', `Review ${run.left.length} approval${run.left.length > 1 ? 's' : ''}`] : run.rejected.length ? ['asks', `See ${run.rejected.length} rejected`] : ['spec', 'Get the developer spec'];
  $('#next').innerHTML = tab === to[0] || (tab === 'spec') ? '' : `<button class="main" data-tab="${to[0]}">${to[1]}</button>`;
}
// Without live AI the button opens a saved result, and says so. It never pretends to build.
const OFF = () => window.claude ? 'Claude did not connect. Reload this page while signed in to Claude, or pick a saved result below.' : 'This copy has no live AI. Pick a saved result below. Each one goes through every check.';
const label = () => { $('#build').textContent = waiting ? 'Waiting for Claude' : aiState === 'off' && kept($('#ask').value) ? 'Show saved popup' : 'Build popup'; };
function say(t) { note = t; $('#hint').textContent = t; label(); }
function build(brief) {
  if (aiState === 'on') { say(''); ask(brief); return; }
  if (aiState === 'wait') { waiting = brief; say('Connecting to Claude. Your popup starts as soon as it is ready.'); return; }
  const hit = kept(brief);
  if (!hit) { say(`${window.claude ? 'Claude did not connect' : 'This copy has no live AI'}, so it cannot build a new brief. Pick a saved result below.`); $('#lists').scrollIntoView({ block: 'nearest' }); return; }
  openKept(...hit); say('This is a saved result, not a new one.');
}
function openKept(k, i) {
  const r = k === 'saved' ? SAVED[i] : k === 'mine' ? mine[i] : BROKEN; waiting = null; note = '';
  $('#ask').value = k === 'test' ? '' : r.brief; take(r.text, r.brief, { kind: k, at: r.at, prompt: r.prompt });
}
function drawChrome() {
  const at = busy ? 1 : !run?.popup ? 0 : run.open.length ? 2 : run.ready ? 4 : 3;
  [...$('#steps').children].forEach((li, i) => { li.className = i === at ? 'on' : i < at ? 'done' : ''; });
  $('#ai').className = 'tag ' + { on: 'good', off: 'wait', wait: '' }[aiState];
  $('#ai').innerHTML = aiState === 'on' ? ICON.check + 'Live AI ready' : aiState === 'off' ? ICON.minus + 'Live AI is off in this copy' : 'Connecting to AI';
  $('#build').disabled = !!busy; label(); $('#change').hidden = !(run?.popup && aiState === 'on') || !!busy;
  $('#hint').textContent = note || (aiState === 'off' ? OFF() : '');
  const s = run?.source;
  $('#source').innerHTML = busy ? '' : !s ? '' : (s.kind === 'live' ? tag('good', 'check', `Live from Claude, ${time(s.at)}, took ${s.secs} s`) : s.kind === 'mine' ? tag('wait', 'clock', `Saved from your live run at ${time(s.at)}`) : s.kind === 'test' ? tag('bad', 'stop', 'Planted test, not from AI') : tag('wait', 'clock', 'Saved result, not live')) + (run.popup && changes().length ? `<span>${changes().length} change${changes().length > 1 ? 's' : ''} since the AI's answer</span>` : '');
  const row = (r, k, i) => `<button data-${k}="${i}" dir="auto" ${s && run.text === r.text ? 'aria-current="true"' : ''}>${esc(r.brief)}</button>`;
  $('#lists').innerHTML = (mine.length ? `<h2>Your live runs</h2><p>Kept in this browser.</p>${mine.map((r, i) => `<div class="own">${row(r, 'mine', i)}<button class="x" data-remove="${i}" aria-label="Remove: ${esc(r.brief)}" title="Remove">${ICON.close}</button></div>`).join('')}${mine.length > 1 ? '<button class="act" data-remove="all">Remove all live runs</button>' : ''}` : '')
    + (removed ? `<div class="own" role="status"><span>${removed.n > 1 ? removed.n + ' runs' : '1 run'} removed</span><button class="act" data-undo>Undo</button></div>` : '') + `<h2>Saved results</h2><p>Claude wrote these before the demo, from the same prompt.</p>${SAVED.map((r, i) => row(r, 'saved', i)).join('')}<h2>Stress test</h2>${row(BROKEN, 'test', 0)}`;
}
function refresh() { review(); drawChrome(); drawPanel(); mark(); }
function draw(pop) { drawPhones(pop); review(); drawChrome(); drawPanel(); mark(); }

// Live AI
const WHY = { rate_limited: 'Claude is busy or your usage limit is reached. Wait a minute, or use a saved result.', refused: 'Claude declined this brief. Try different words.', session_expired: 'Sign in to Claude again, then retry.', invalid_request: 'Claude did not accept the request. Try again or use a saved result.', empty_completion: 'Claude sent nothing back. Try a simpler brief.' };
async function ask(brief, extra) {
  if (!sample || busy) return;
  const prompt = buildPrompt(brief, extra), started = Date.now(), before = run, ctl = new AbortController(); let got = '';
  busy = ctl; draw();
  const show = () => {
    const seen = [...got.matchAll(/"c"\s*:\s*"(\w+)"/g)].map(m => KIT.components[m[1]]?.name || m[1]);
    $('#view').innerHTML = `<h2>${extra?.problems ? 'Claude is fixing it' : 'Claude is choosing pieces'}</h2><p>${Math.round((Date.now() - started) / 1000)} seconds</p>${seen.map(x => `<div class="rule"><div>${esc(x)}</div>${tag('good', 'check', 'Picked')}</div>`).join('') || '<p>The first time, Claude asks for permission. Choose Allow.</p>'}<div class="row" style="margin-top:14px"><button class="ghost" data-stop>Stop</button></div>`;
  };
  show(); const tick = setInterval(() => { const t = $('#view p'); if (t) t.textContent = `${Math.round((Date.now() - started) / 1000)} seconds`; }, 1000);
  try {
    const { text } = await sample(prompt, { signal: ctl.signal, cache: false, onText: u => { got = u.text; show(); } });
    busy = null; const secs = Math.max(1, Math.round((Date.now() - started) / 1000));
    const full = extra?.current ? `${extra.problems ? before.brief : before.brief + '. ' + brief}` : brief;
    take(text, full, { kind: 'live', at: Date.now(), secs, prompt });
    if (extra?.current && run.popup) { Object.assign(run, { ok: before.ok, no: before.no, past: changesOf(before) }); refresh(); } // same content keeps its decision
    if (!run.error) { removed = null; keep([{ brief: full, text, at: Date.now(), prompt }, ...mine].slice(0, 6)); drawChrome(); }
  } catch (e) {
    busy = null;
    if (e?.code === 'cancelled') run = before;
    else {
      if (['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'].includes(e?.code)) { sample = null; aiState = 'off'; }
      run = { brief, text: e?.text || '', source: null, ok: new Set(), no: new Map(), error: 'The AI did not answer', why: WHY[e?.code] || (sample ? 'The connection failed. Try again, or use a saved result.' : 'This page is not allowed to use Claude here. Reload and allow it, or use a saved result.') };
    }
    draw();
  } finally { clearInterval(tick); }
}
const clean = () => ({ status: 'ok', ...run.popup, blocks: run.popup.blocks });

// Events
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') ev.target.closest?.('.pay')?.querySelector('[data-pay="cancel"]')?.click(); });
document.addEventListener('click', async ev => {
  const b = ev.target.closest('button'), d = b?.dataset;
  const piece = ev.target.closest('.phone [data-c]')?.dataset.c;
  if (piece && piece !== 'frame' && !d?.go) { tab = 'pieces'; open = piece; drawPanel(); mark(); return; }
  if (!b) return;
  if (b.id === 'build' || b.id === 'change') { const t = $('#ask').value.trim(); if (!t) { say('Type a brief first. One line is enough.'); $('#ask').focus(); return; } if (b.id === 'build') build(t); else { say(''); ask(t, { current: clean() }); } }
  else if (d.saved || d.mine || d.test) { if (!busy) openKept(...(d.saved ? ['saved', +d.saved] : d.mine ? ['mine', +d.mine] : ['test', 0])); }
  else if (d.remove) {
    const was = mine; keep(d.remove === 'all' ? [] : mine.filter((_, i) => i !== +d.remove));
    removed = { was, n: was.length - mine.length }; drawChrome(); $('[data-undo]').focus();
  }
  else if ('undo' in d) { keep(removed.was); removed = null; drawChrome(); $('[data-mine]').focus(); }
  else if (d.pay) { buying = { phone: b.closest('.phone'), btn: b.closest('.phone').querySelector('.over [data-go="buy"]') }; pay(d.pay); }
  else if (d.go) leave(b);
  else if ('openStall' in d) openStall(b);
  else if ('again' in d) drawPhones(true);
  else if (d.tab) { tab = d.tab; $('#view').scrollTop = 0; drawPanel(); mark(); $('#view').focus({ preventScroll: true }); }
  else if (d.piece) { open = open === d.piece ? null : d.piece; drawPanel(); mark(); }
  else if (d.edit) { tab = 'pieces'; open = d.edit; drawPanel(); mark(); $('#t-ar')?.focus(); }
  else if ('fix' in d) { edit(run.open[0].fix, 'Rule fix, chosen by a person'); draw(); }
  else if ('ok' in d) { run.ok.add(run.left[0].key); saying = null; refresh(); }
  else if ('no' in d) { saying = run.left[0].key; drawPanel(); $('#f-0, #f-why').focus(); }
  else if ('back' in d) { saying = null; drawPanel(); }
  else if ('reject' in d) { run.no.set(run.left[0].key, $('#f-why').value.trim()); saying = null; refresh(); }
  else if (d.decide) { const k = run.asks[d.decide].key; run.ok.delete(k); run.no.delete(k); saying = null; refresh(); $('#view').scrollTop = 0; }
  else if ('save' in d) {
    const a = run.left[0], f = fields(a), v = f.map((_, i) => $('#f-' + i).value), i = f.findIndex((x, n) => x.bad?.(v[n]));
    if (i >= 0) { const bad = `${f[i].label}: use ${f[i].n === 1 ? 'a whole number, 1 or more' : 'a price above 0'}.`; $('#f-' + i).setAttribute('aria-invalid', 'true'); $('#f-' + i).focus(); $('#bad')?.remove(); b.insertAdjacentHTML('afterend', `<p id="bad" role="alert"><b>${bad}</b></p>`); return; }
    if (f.every((x, n) => String(x.value) === v[n])) { $('#bad')?.remove(); b.insertAdjacentHTML('afterend', '<p id="bad" role="alert"><b>Nothing changed yet.</b></p>'); return; }
    edit(q => f.forEach((x, n) => { if (String(x.value) !== v[n]) x.set(v[n], q); }), 'Changed by a person'); saying = null; drawPhones(); review();
    run.asks.filter(x => x.id === a.id).forEach(x => run.ok.add(x.key)); review(); // their own value needs no second yes
    if (run.open.length) tab = 'rules'; refresh();
  }
  else if ('askfix' in d) {
    const why = $('#f-why').value.trim(); if (!why) { $('#bad')?.remove(); b.parentElement.insertAdjacentHTML('beforebegin', '<p id="bad" role="alert"><b>Tell the AI what is wrong first.</b></p>'); $('#f-why').focus(); return; }
    ask(run.brief, { current: clean(), problems: [`A person did not approve this: ${run.left[0].title}. ${run.left[0].text} Their reason: ${why}`] });
  }
  else if ('redo' in d) ask(run.brief, { current: clean(), problems: run.open.map(o => o.msg) });
  else if ('retry' in d) ask(run.brief);
  else if ('stop' in d) busy?.abort();
  else if (d.use) { $('#ask').value = d.use; if (sample) ask(d.use); else $('#ask').focus(); }
  else if (d.format) { format = d.format; drawPanel(); }
  else if ('copy' in d) {
    try { await navigator.clipboard.writeText(spec()); b.textContent = 'Copied'; }
    catch { const r = document.createRange(); r.selectNodeContents($('#spec')); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = 'Selected. Press Ctrl or Cmd + C'; }
  }
});
document.addEventListener('input', ev => {
  if (ev.target.id === 'ask') { waiting = null; say(aiState === 'off' ? OFF() : ''); return; }
  const l = ev.target.dataset.text; if (!l) return;
  edit(() => { block(open)[l] = ev.target.value; }, 'Changed by a person');
  drawPhones(); review(); drawChrome();
});
document.addEventListener('change', ev => { if (ev.target.dataset.text) setTimeout(() => { if (!document.activeElement?.dataset?.text) drawPanel(); }, 150); });
$('#ask').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('#build').click(); });
setInterval(() => document.querySelectorAll('[data-h]').forEach(e => { e.textContent = clock(+e.dataset.h); }), 1000);
const watch = new ResizeObserver(fit); watch.observe($('#phones'));

document.fonts.ready.then(() => { $('#ask').value = SAVED[0].brief; take(SAVED[0].text, SAVED[0].brief, { kind: 'saved' }); });
(async () => {
  try { sample = (await window.claude?.use('sample')) || null; } catch { sample = null; }
  aiState = sample ? 'on' : 'off'; const queued = waiting; waiting = null; note = ''; drawChrome(); if (run?.popup) drawPanel();
  if (queued) build(queued);
})();
