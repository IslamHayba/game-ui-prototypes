// Components. Each returns HTML and carries data-c (component name) and data-k (unique key).
const ICONS = {
  close: '<path d="M6 6l12 12M18 6L6 18" class="s"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5" class="s"/>',
  lock: '<path d="M8 11V8a4 4 0 018 0v3" class="s"/><rect x="5" y="11" width="14" height="9" rx="2"/>',
  next: '<path d="M9 5l7 7-7 7" class="s"/>',
  clock: '<circle cx="12" cy="12" r="8" class="s"/><path d="M12 7.5V12l3 2" class="s"/>',
  cloud: '<path d="M7 18h10a4 4 0 00.6-7.95A6 6 0 006.2 11.1 3.5 3.5 0 007 18z" class="s"/><path d="M4 4l16 16" class="s"/>',
  pearl: '<circle cx="12" cy="12" r="9" class="coin"/><circle cx="9" cy="9" r="2.6" class="shine"/>',
  nut: '<path fill-rule="evenodd" class="coin" d="M7.2 3.5h9.6L21.6 12l-4.8 8.5H7.2L2.4 12zM12 8a4 4 0 100 8 4 4 0 000-8z"/>',
  crate: '<path d="M3 8l9-4 9 4v9l-9 4-9-4z" class="coin"/><path d="M3 8l9 4 9-4M12 12v9" class="s dark"/>',
  reef: '<path d="M12 21V6M12 14c-4 0-6-2-6-6M12 17c4 0 6-3 6-7M8.5 12.5V9M15.5 14.5V8" class="s"/>',
  oyster: '<path d="M3 13c1-6 5-9 9-9s8 3 9 9z"/><path d="M4 16c2 3 5 4 8 4s6-1 8-4" class="s"/>',
  turtle: '<path d="M5 14a6.5 6 0 0113 0z"/><circle cx="20" cy="12" r="2"/><path d="M7.5 15l-2 3M15.5 15l2 3" class="s"/>',
  depth: '<path d="M12 3v14M7 12l5 5 5-5M5 21h14" class="s"/>',
  wreck: '<path d="M3 13h18l-3 6H7z"/><path d="M8 13V6l5 3v4M16 13V8" class="s"/>',
  weld: '<path d="M4 4h7v16H4zM13 4h7v6l-3 2 3 2v6h-7z"/>',
  rock: '<path d="M8 4l8 1 5 7-4 8H8l-5-6z"/>',
  fly: '<path d="M12 2l5 10v6l-5-3-5 3v-6z"/><path d="M12 18v4" class="s"/>'
};
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const num = n => n.toLocaleString('en-US');
const eastern = s => String(s).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]); // only the draft uses this
const ENDS = Date.now() + (2 * 24 + 14) * 36e5 - 6e4;

const C = {
  button(k, state, t, { bugs = new Set(), label, flip = false, about = '' } = {}) {
    let text = label ?? t[state];
    if (bugs.has('strings') && (state === 'go' || state === 'claim')) text = T.en[state];
    const off = state === 'done' || state === 'locked' || state === 'pending';
    return `<button class="c-button" data-c="Button" data-k="${k}" data-state="${state}" ${off ? 'aria-disabled="true"' : ''} ${about ? `aria-label="${text}: ${about}"` : ''}>`
      + (state === 'done' ? icon('check') : '') + `<span>${text}</span>` + (flip ? icon('next', 'flip') : '') + `</button>`;
  },
  progress(k, value, max, name) {
    return `<div class="c-progress" data-c="Progress" data-k="${k}" role="progressbar" aria-label="${name}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}"><span class="fill" style="--p:${Math.min(100, value / max * 100)}%"></span></div>`;
  },
  tier(i, tier, state, t, ev, bugs = new Set()) {
    const amount = bugs.has('economy') && i === 4 ? 5000 : tier.amount;
    const what = amount ? `${num(amount)} ${ev.currency[t === T.ar ? 'ar' : 'en']}` : t.crate;
    return `<button class="c-tier" data-c="Reward tier" data-k="tier${i}" data-state="${state}" ${state === 'ready' ? '' : 'aria-disabled="true"'} aria-label="${t.tierName(i + 1)}: ${what}, ${t.tier[state]}">`
      + icon(tier.item || ev.currency.icon, 'big')
      + `<span class="amount">${amount ? num(amount) : t.crateShort}</span>`
      + (state === 'claimed' ? icon('check', 'mark') : state === 'locked' ? icon('lock', 'mark') : state === 'pending' ? icon('clock', 'mark') : '') + `</button>`;
  },
  mission(i, m, s, state, t, lang, bugs = new Set(), ev) {
    const name = bugs.has('paid') && i === 3 ? ev.paidMission[lang] : m[lang];
    const count = `${s.count}/${m.goal}`, d = bugs.has('digits') && lang === 'ar' ? eastern : String;
    return `<li class="c-mission" data-c="Mission card" data-k="mission${i}" data-state="${state}">`
      + `<span class="tile">${icon(m.icon)}</span>`
      + `<div class="body"><div class="name">${name}</div>${C.progress('bar' + i, s.count, m.goal, name)}`
      + `<div class="meta"><span><bdi>${d(count)}</bdi></span><span class="pts"><bdi dir="ltr">+${d(m.points)}</bdi> ${t.points}</span></div></div>`
      + C.button('btn' + i, state, t, { bugs, flip: state === 'go', about: name }) + `</li>`;
  },
  wallet(ev, balance, t) {
    return `<div class="c-wallet" data-c="Wallet" data-k="wallet">${icon(ev.currency.icon)}<span class="sr">${t.balance}</span><span class="n">${num(balance)}</span></div>`;
  },
  timer(t, ended) {
    const h = Math.max(0, Math.floor((ENDS - Date.now()) / 36e5));
    return `<div class="c-timer" data-c="Timer" data-k="timer">${icon('clock')}<span>${ended ? t.ended : t.left(Math.floor(h / 24), h % 24)}</span></div>`;
  },
  notice(t) {
    return `<div class="c-notice" data-c="Notice" data-k="notice" role="status">${icon('cloud')}<span>${t.offline}</span>${C.button('retry', 'retry', t)}</div>`;
  }
};

const missionState = (st, m, s) => s.state || (s.count >= m.goal ? 'claim' : st.ended ? 'locked' : 'go');
const pointsOf = (g, st) => EVENTS[g].missions.reduce((n, m, i) => n + (st.missions[i].state === 'done' ? m.points : 0), 0);
const tierState = (st, i, pts) => st.tiers[i] || (pts >= TIERS[i].at ? 'ready' : 'locked');
const balanceOf = (g, st) => EVENTS[g].balance + TIERS.reduce((n, x, i) => n + (st.tiers[i] === 'claimed' ? x.amount || 0 : 0), 0);

// The whole event screen. `bugs` is only ever filled for the prepared AI draft.
function screen(game, lang, st, bugs = new Set()) {
  const ev = EVENTS[game], t = T[lang], pts = pointsOf(game, st);
  const line = st.ended ? t.endedLine : bugs.has('urgency') ? { en: 'Last chance! Ends any minute!', ar: 'آخر فرصة! تنتهي بعد لحظات!' }[lang] : ev.line[lang];
  const heading = bugs.has('caps') && lang === 'en' ? 'DAILY MISSIONS!!!' : t.missions;
  return `<div class="hero"><button class="c-close" data-c="Close button" data-k="close" ${bugs.has('name') ? '' : `aria-label="${t.close}"`}>${icon('close')}</button>${C.wallet(ev, balanceOf(game, st), t)}</div>
  <div class="sheet">
    <div class="head"><h2 class="title" data-k="title">${ev.title[lang]}</h2>${C.timer(t, st.ended)}</div>
    <p class="line" data-k="line">${line}</p>
    <div class="track">
      <div class="tiers">${TIERS.map((x, i) => C.tier(i, x, tierState(st, i, pts), t, ev, bugs)).join('')}</div>
      ${C.progress('track', trackValue(pts), 100, t.rewards)}
      <div class="stops">${TIERS.map(x => `<span>${num(x.at)}</span>`).join('')}</div>
    </div>
    <h3 class="heading" data-k="heading">${heading}</h3>
    <ul class="missions">${ev.missions.map((m, i) => C.mission(i, m, st.missions[i], missionState(st, m, st.missions[i]), t, lang, bugs, ev)).join('')}</ul>
  </div>${st.offline ? C.notice(t) : ''}`;
}

// Tiers sit at equal distances, so the bar fills in equal steps between their centers.
function trackValue(pts) {
  let prev = 0;
  for (let i = 0; i < TIERS.length; i++) {
    const at = TIERS[i].at, from = i ? 10 + (i - 1) * 20 : 0, to = 10 + i * 20;
    if (pts < at) return Math.round(from + (to - from) * (pts - prev) / (at - prev));
    prev = at;
  }
  return 100;
}

// The event as data, for rules about rewards rather than pixels.
const eventData = (game, bugs) => ({
  rewards: TIERS.map((x, i) => (bugs.has('economy') && i === 4 ? 5000 : x.amount || 0)),
  missions: EVENTS[game].missions.map((m, i) => ({ needsPurchase: bugs.has('paid') && i === 3 }))
});
