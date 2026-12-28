// Draws a checked popup with kit components. AI text is always escaped.
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const S = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  close: S('<path d="M6 6l12 12M18 6L6 18"/>'), check: S('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), clock: S('<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>'),
  stop: S('<circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/>'), person: S('<circle cx="12" cy="8" r="4"/><path d="M4.5 20c1-4 4-6 7.5-6s6.500 2 7.500 6"/>'), minus: S('<path d="M5 12h14"/>')
};
const img = id => (ART[id] ? `<img src="${ART[id]}" alt="">` : '');
const ends = {};
const clock = h => { ends[h] ??= Date.now() + h * 36e5 - 1e3; const s = Math.max(0, Math.floor((ends[h] - Date.now()) / 1e3)), z = n => String(n).padStart(2, '0'); return `${z(Math.floor(s / 3600))}:${z(Math.floor(s / 60) % 60)}:${z(s % 60)}`; };

const DRAW = {
  art: b => `<div class="c-art" data-c="art" data-id="${b.id}">${img(b.id)}</div>`,
  title: (b, l) => `<h2 class="c-title" data-c="title">${esc(b[l])}</h2>`,
  body: (b, l) => `<p class="c-body" data-c="body">${esc(b[l])}</p>`,
  timer: (b, l) => `<div class="c-timer" data-c="timer">${ICON.clock}<span>${l === 'ar' ? 'ينتهي خلال' : 'Ends in'} <bdi dir="ltr" data-h="${b.hours}">${clock(b.hours)}</bdi></span></div>`,
  rewards: (b, l) => `<ul class="c-rewards" data-c="rewards">${b.items.map(i => `<li>${img(i.id)}<b>${num(i.amount)}</b><span>${KIT.items[i.id][l]}</span></li>`).join('')}</ul>`,
  days: (b, l) => `<div class="c-days" data-c="days"><span>${l === 'ar' ? `اليوم ${b.current} من ${b.total}` : `Day ${b.current} of ${b.total}`}</span><ol aria-hidden="true">${Array.from({ length: b.total }, (_, i) => `<li data-s="${i + 1 < b.current ? 'done' : i + 1 === b.current ? 'now' : 'next'}">${i + 1 < b.current ? ICON.check : i + 1}</li>`).join('')}</ol></div>`,
  price: b => `<div class="c-price" data-c="price"><bdi dir="ltr">$${b.usd.toFixed(2)}</bdi></div>`,
  primary: (b, l) => `<button class="c-primary" data-c="primary" data-go="${b.action}">${esc(b[l])}</button>`,
  secondary: (b, l) => `<button class="c-secondary" data-c="secondary" data-go="${b.action}">${esc(b[l])}</button>`
};
const drawPopup = (p, l) => `<section class="c-frame" data-c="frame" data-tone="${p.tone}" role="group" aria-label="${l === 'ar' ? 'النافذة' : 'Popup'}">${p.blocks.map(b => DRAW[b.c](b, l)).join('')}<button class="c-close" data-go="ok" aria-label="${l === 'ar' ? 'إغلاق' : 'Close'}">${ICON.close}</button></section>`;

// Checks that measure the popup on screen, in both languages.
function lum(rgb) { const [r, g, b] = rgb.match(/[\d.]+/g).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }
function contrast(el) {
  let n = el; while (n && /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(n).backgroundColor)) n = n.parentElement;
  const a = lum(getComputedStyle(el).color), b = lum(getComputedStyle(n).backgroundColor); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}
const lines = el => { const s = getComputedStyle(el); return Math.round((el.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)) / parseFloat(s.lineHeight)); };
const textLines = el => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].filter(x => x.width > 1).map(x => Math.round(x.top / 6))).size; };
const SCREEN = [
  { id: 'fits', label: 'Text and popup fit the screen', run(frames) {
    const out = [], limit = { title: 2, body: 3, primary: 1, secondary: 1 }, seen = new Set();
    for (const [l, f] of frames) {
      for (const [c, max] of Object.entries(limit)) {
        const el = f.querySelector(`[data-c="${c}"]`); if (!el) continue;
        const n = c === 'primary' || c === 'secondary' ? textLines(el) : lines(el);
        if ((n > max || el.scrollWidth > el.clientWidth + 1) && !seen.has(c)) { seen.add(c); out.push({ c, was: `${n} lines`, msg: `${KIT.components[c].name} is too long in ${l === 'ar' ? 'Arabic' : 'English'}. It fits ${max} line${max > 1 ? 's' : ''}.` }); }
      }
      if (f.offsetHeight > 600 && !out.length) out.push({ was: `${f.offsetHeight} px`, msg: 'The popup is taller than the phone. Use fewer pieces or less text.' });
    }
    return out;
  } },
  { id: 'contrast', label: 'Text contrast is at least 4.5:1', value: 0, run(frames) {
    const all = frames.flatMap(([, f]) => [...f.querySelectorAll('.c-title,.c-body,.c-timer,.c-rewards span,.c-rewards b,.c-price,.c-primary,.c-secondary,.c-days span,.c-days li')].map(e => [contrast(e), e]));
    const low = all.sort((a, b) => a[0] - b[0])[0]; this.value = low ? `${low[0].toFixed(1)}:1 lowest` : '';
    return low && low[0] < 4.5 ? [{ c: low[1].closest('[data-c]').dataset.c, was: low[0].toFixed(1), msg: `Contrast is ${low[0].toFixed(1)}:1.` }] : [];
  } },
  { id: 'touch', label: 'Buttons are at least 44 by 44 px', run(frames) {
    const all = frames.flatMap(([, f]) => [...f.querySelectorAll('button')]), min = Math.min(...all.map(b => Math.min(b.offsetWidth, b.offsetHeight))); this.value = `${min} px smallest`;
    return min < 44 ? [{ was: `${min} px`, msg: 'A button is too small to tap.' }] : [];
  } }
];
