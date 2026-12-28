// The coded screen. data-node ties each element to the design node with the same id.
const STRINGS = {
  en: { title: 'Treasure found!', line: '42 m down. Your deepest dive yet.', wallet: '1,240', n1: '350', n2: '1', n3: '3', l1: 'Pearls', l2: 'Map', l3: 'Air tanks',
    goal: 'Next chest', count: '750 of 1,000 m', claim: 'Claim rewards', again: 'Dive again', hint: 'We keep your rewards for 7 days', close: 'Close' },
  ar: { title: 'عثرت على كنز!', line: 'نزلت 42 م، أعمق غوصة لك حتى الآن.', wallet: '1,240', n1: '350', n2: '1', n3: '3', l1: 'لآلئ', l2: 'خريطة', l3: 'أسطوانات هواء',
    goal: 'الصندوق التالي', count: '750 من 1,000 م', claim: 'استلم المكافآت', again: 'Dive again', hint: 'نحفظ مكافآتك 7 أيام', close: 'إغلاق' }
};
const ICONS = {
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  pearl: '<circle cx="12" cy="12" r="9" fill="#FFC64D" stroke="none"/><circle cx="9" cy="9" r="2.6" fill="#FFFDF8" stroke="none"/>',
  next: '<path d="M9 5l7 7-7 7"/>'
};
const svg = (n, cls = '', node = '') => `<svg class="icon ${cls}" ${node && `data-node="${node}"`} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;

function codedScreen(lang, t) {
  const card = i => `<div class="card" data-node="card.${i}">
      <img class="art" data-node="card.${i}.art" src="${ART[i]}" alt="">
      <b class="amount" data-node="card.${i}.amount">${t['n' + i]}</b>
      <span class="label" data-node="card.${i}.label">${t['l' + i]}</span>
    </div>`;
  return `<div class="screen" data-node="screen" lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
  <div class="hero" data-node="hero">
    <button class="close" data-node="close" aria-label="${t.close}">${svg('close', '', 'close.icon')}</button>
    <div class="wallet" data-node="wallet">${svg('pearl', '', 'wallet.icon')}<span data-node="wallet.amount">${t.wallet}</span></div>
  </div>
  <div class="sheet" data-node="sheet">
    <h2 class="title" data-node="title">${t.title}</h2>
    <p class="line" data-node="line">${t.line}</p>
    <div class="rewards" data-node="rewards">${card(1)}${card(2)}${card(3)}</div>
    <div class="goal" data-node="goal">
      <div class="goal-row"><span class="goal-name" data-node="goal.name">${t.goal}</span><span class="goal-count" data-node="goal.count">${t.count}</span></div>
      <div class="bar" data-node="bar"><div class="bar-fill" data-node="bar.fill"></div></div>
    </div>
    <button class="claim" data-node="claim"><span data-node="claim.text">${t.claim}</span></button>
    <button class="again" data-node="again"><span data-node="again.text">${t.again}</span>${svg('next', 'arrow', 'again.icon')}</button>
    <p class="hint" data-node="hint">${t.hint}</p>
  </div>
</div>`;
}
