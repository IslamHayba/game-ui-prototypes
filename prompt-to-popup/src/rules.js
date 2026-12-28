// Everything here runs in code on what the AI sent. The AI never marks its own work.
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const num = n => Number(n).toLocaleString('en-US');
const western = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
const numbersIn = s => (western(s).replace(/(\d)[,٬](?=\d{3})/g, '$1').replace(/(\d+(?:\.\d+)?)\s?k\b/gi, (_, n) => n * 1000).match(/\d+(?:\.\d+)?/g) || []).map(Number);
// Arabic says "two hours" in one word, so those words count as numbers too.
const numbersAr = s => [...numbersIn(s), ...(s.match(/ساعتان|ساعتين|يومان|يومين|أسبوعان|أسبوعين|مرتان|مرتين|هديتان|هديتين/g) || []).map(() => 2), ...(s.match(/(ساعة|هدية|مكافأة|مرة) واحدة|يوم واحد/g) || []).map(() => 1)];
const claimsPerPlayer = p => {
  const get = c => p.blocks.find(b => b.c === c);
  return get('days')?.total ?? (p.frequency === 'daily' && get('timer') ? Math.ceil(get('timer').hours / 24) : 1);
};

function parseAnswer(text) {
  const from = text.indexOf('{'), to = text.lastIndexOf('}');
  if (from < 0 || to < from) return null;
  try { const v = JSON.parse(text.slice(from, to + 1)); return v && typeof v === 'object' ? v : null; } catch { return null; }
}

// Step 1. Keep only what the kit knows. Everything else is left out and listed.
function sanitize(raw) {
  const out = [], show = v => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s && s.length > 60 ? s.slice(0, 57) + '...' : String(s); };
  const drop = (what, why) => out.push({ what: show(what), why });
  const pick = (key, set, fallback) => {
    if (has(set, raw[key])) return raw[key];
    drop(`${key}: ${show(raw[key])}`, `Not an option in the kit. Used "${set[fallback].en ?? fallback}" instead.`);
    return fallback;
  };
  const p = {
    name: typeof raw.name === 'string' ? raw.name.slice(0, 40) : 'Popup', tone: pick('tone', KIT.tones, 'welcome'),
    audience: pick('audience', KIT.audience, 'all'), trigger: pick('trigger', KIT.trigger, 'app-open'), frequency: pick('frequency', KIT.frequency, 'once'), blocks: []
  };
  for (const k of Object.keys(raw)) if (!['status', 'name', 'tone', 'audience', 'trigger', 'frequency', 'blocks', 'doubts'].includes(k)) drop(`${k}: ${show(raw[k])}`, 'Styling and extra fields are not allowed.');
  for (const b of Array.isArray(raw.blocks) ? raw.blocks : []) {
    if (!b || !has(KIT.components, b.c)) { drop(b?.c ?? b, 'This piece is not in the kit.'); continue; }
    const def = KIT.components[b.c], n = { c: b.c, why: typeof b.why === 'string' ? b.why.slice(0, 200) : '' };
    if (p.blocks.some(x => x.c === b.c)) { drop(`A second ${def.name.toLowerCase()}`, 'One is the limit.'); continue; }
    for (const k of Object.keys(b)) if (k !== 'c' && k !== 'why' && !def.keys.includes(k)) drop(`${def.name}, ${k}: ${show(b[k])}`, 'Pieces take their style from tokens only.');
    if (def.keys.includes('en')) for (const l of ['en', 'ar']) n[l] = typeof b[l] === 'string' ? b[l].trim().slice(0, 300) : '';
    if (b.c === 'art') { if (!has(KIT.art, b.id)) { drop(`Hero art: ${show(b.id)}`, 'This picture is not in the kit.'); continue; } n.id = b.id; }
    if (def.keys.includes('action')) {
      n.action = has(KIT.actions, b.action) ? b.action : 'ok';
      if (n.action !== b.action) drop(`${def.name}, action: ${show(b.action)}`, 'The game cannot do this. Used "ok" instead.');
    }
    const whole = (v, a, z) => Number.isInteger(v) && v >= a && v <= z;
    if (b.c === 'timer') { if (!whole(b.hours, 1, 336)) { drop(`Timer: ${show(b.hours)} hours`, 'A timer runs from 1 to 336 hours.'); continue; } n.hours = b.hours; }
    if (b.c === 'days') { if (!whole(b.total, 2, 7) || !whole(b.current, 1, b.total)) { drop(`Day track: ${show(b.current)} of ${show(b.total)}`, 'The track fits 2 to 7 days.'); continue; } n.total = b.total; n.current = b.current; }
    if (b.c === 'price') { if (!(typeof b.usd === 'number' && b.usd > 0 && b.usd < 1000)) { drop(`Price: ${show(b.usd)}`, 'Not a price the shop can use.'); continue; } n.usd = Math.round(b.usd * 100) / 100; }
    if (b.c === 'rewards') {
      n.items = [];
      for (const i of Array.isArray(b.items) ? b.items : []) {
        if (!has(KIT.items, i?.id)) drop(`Reward: ${show(i?.id ?? i)}`, 'This item is not in the game.');
        else if (!whole(i.amount, 1, 1e7)) drop(`${KIT.items[i.id].en}: ${show(i.amount)}`, 'Not an amount the game can give.');
        else if (n.items.some(x => x.id === i.id)) drop(`${KIT.items[i.id].en}, again`, 'Each item shows once.');
        else if (n.items.length === 4) drop(`${KIT.items[i.id].en}`, 'The reward row fits 4 items.');
        else n.items.push({ id: i.id, amount: i.amount });
      }
      if (!n.items.length) continue;
    }
    p.blocks.push(n);
  }
  const order = Object.keys(KIT.components), foot = c => (c === 'primary' ? 1 : c === 'secondary' ? 2 : 0);
  p.blocks.sort((a, b) => foot(a.c) - foot(b.c) || (a.c === 'art' ? -1 : b.c === 'art' ? 1 : 0) || (foot(a.c) ? order.indexOf(a.c) - order.indexOf(b.c) : 0));
  const doubts = (Array.isArray(raw.doubts) ? raw.doubts : []).filter(d => typeof d === 'string' && d.trim()).slice(0, 3).map(d => d.slice(0, 220));
  return { popup: p, dropped: out, doubts };
}

// Step 2. Rules. Each returns the problems it finds. "fix" is a safe change in code. Without one, a person or the AI rewrites it.
const HYPE = /\b(hurry|last chance|act now|now or never|ends? soon|running out|don'?t miss)\b|آخر فرصة|الفرصة الأخيرة|أسرع|ينتهي قريب|لا تفوّ?ت/i;
const BET = /\b(casino|jackpot|gambl\w*|bet(ting)?|real money|win cash|guaranteed)\b|كازينو|قمار|مراهن|رهان|مال حقيقي|أموال حقيقية/i;
const TEXTS = p => p.blocks.filter(b => 'en' in b);
const RULES = [
  { id: 'gems', group: 'Economy', label: `At most ${num(KIT.rules.gemCap)} moon gems per player per event`, run(p) {
    const row = p.blocks.find(b => b.c === 'rewards'), g = row?.items.find(i => i.id === 'gems'); if (!g) return [];
    const times = claimsPerPlayer(p), total = g.amount * times, max = Math.floor(KIT.rules.gemCap / times);
    return total <= KIT.rules.gemCap ? [] : [{ c: 'rewards', was: `${num(total)} gems`, msg: times > 1 ? `${num(g.amount)} gems on each of ${times} days adds up to ${num(total)}. The limit is ${num(KIT.rules.gemCap)}.` : `This pays ${num(g.amount)} gems. The limit is ${num(KIT.rules.gemCap)}.`,
      fixLabel: `Lower to ${num(max)}${times > 1 ? ' a day' : ''}`, fix: q => {
        q.blocks.find(b => b.c === 'rewards').items.find(i => i.id === 'gems').amount = max;
        for (const b of TEXTS(q)) for (const l of ['en', 'ar']) b[l] = b[l].replace(/[\d٠-٩][\d٠-٩,٬.]*[\d٠-٩]/g, m => (numbersIn(m)[0] === g.amount ? num(max) : numbersIn(m)[0] === total ? num(max * times) : m));
      } }];
  } },
  { id: 'paid', group: 'Economy', label: 'Returning players always have a free way', run: p => p.audience === 'returning' && p.blocks.some(b => b.c === 'price') && !p.blocks.some(b => ['claim', 'play'].includes(b.action))
    ? [{ c: 'price', was: 'Paid only', msg: 'Returning players can only pay here. They also need a free way to earn it.', fixLabel: 'Add a free way', fix: q => {
      q.blocks = q.blocks.filter(b => b.c !== 'secondary'); q.blocks.push({ c: 'secondary', en: 'Earn it by playing', ar: 'اكسبها باللعب', action: 'play', why: '', by: 'Added by the free way rule, not by the AI.' });
    } }] : [] },
  { id: 'agree', group: 'Economy', label: 'Price and button agree', run(p) {
    const price = p.blocks.some(b => b.c === 'price'), main = p.blocks.find(b => b.c === 'primary'); if (!main) return [];
    if (price && main.action !== 'buy') return [{ c: 'primary', was: main.action, msg: 'There is a price, but the main button does not say it takes a payment.', fixLabel: 'Make it a buy button', fix: q => Object.assign(q.blocks.find(b => b.c === 'primary'), { action: 'buy', en: 'Buy now', ar: 'اشترِ الآن' }) }];
    if (!price && main.action === 'buy') return [{ c: 'primary', was: 'buy', msg: 'The button takes a payment, but no price is shown.' }];
    return [];
  } },
  { id: 'often', group: 'Players', label: 'Shows at most once a day', run: p => p.frequency === 'every-open' ? [{ was: 'Every open', msg: 'This would show every time the game opens. Once a day is the limit.', fixLabel: 'Show once a day', fix: q => { q.frequency = 'daily'; } }] : [] },
  { id: 'needs', group: 'Players', label: 'Has a title and a main button', run: p => Object.entries(KIT.components).filter(([c, d]) => d.required && !p.blocks.some(b => b.c === c)).map(([c, d]) => ({
    was: 'Missing', msg: `The ${d.name.toLowerCase()} is missing.`, ...(c === 'primary' && { fixLabel: 'Add an OK button', fix: q => q.blocks.push({ c, en: 'Got it', ar: 'حسنًا', action: 'ok', why: '', by: 'Added by a rule, not by the AI.' }) }) })) },
  { id: 'both', group: 'Copy', label: 'Every text is in English and Arabic', run: p => TEXTS(p).flatMap(b => {
    const n = KIT.components[b.c].name;
    if (!/[a-z\d]/i.test(b.en) || /[\u0621-\u064a]/.test(b.en)) return [{ c: b.c, was: b.en || 'Empty', msg: `${n}: the English text is missing or not in English.` }];
    if (!/[\u0621-\u064a]/.test(b.ar) || /[a-z]{3,}/i.test(b.ar)) return [{ c: b.c, was: b.ar || 'Empty', msg: `${n}: the Arabic text is missing or not in Arabic.` }];
    return [];
  }) },
  { id: 'digits', group: 'Copy', label: 'Digits are 1, 2, 3 in both languages', run: p => TEXTS(p).filter(b => western(b.ar + b.en) !== b.ar + b.en).map(b => ({ c: b.c, was: b.ar, msg: `${KIT.components[b.c].name} uses Arabic-Indic digits.`, fixLabel: 'Switch to 1, 2, 3', fix: q => { for (const x of TEXTS(q)) { x.ar = western(x.ar); x.en = western(x.en); } } })) },
  { id: 'same', group: 'Copy', label: 'Numbers match in both languages', run: p => TEXTS(p).filter(b => numbersIn(b.en).sort().join() !== numbersAr(b.ar).sort().join()).map(b => ({ c: b.c, was: `${numbersIn(b.en).join(', ') || 'none'} / ${numbersAr(b.ar).join(', ') || 'none'}`, msg: `${KIT.components[b.c].name}: English and Arabic show different numbers.` })) },
  { id: 'caps', group: 'Copy', label: 'No all-caps', run: p => TEXTS(p).filter(b => /\b[A-Z]{3,}\b/.test(b.en)).map(b => ({ c: b.c, was: b.en, msg: `${KIT.components[b.c].name} shouts in capitals.`, fixLabel: 'Use sentence case', fix: q => { const x = q.blocks.find(y => y.c === b.c), s = x.en.replace(/\b[A-Z]{2,}\b/g, w => w.toLowerCase()); x.en = s[0].toUpperCase() + s.slice(1); } })) },
  { id: 'hype', group: 'Copy', label: 'No fake rush: urgent words need a timer', run: p => p.blocks.some(b => b.c === 'timer') ? [] : TEXTS(p).filter(b => HYPE.test(b.en + ' ' + b.ar)).map(b => ({ c: b.c, was: (b.en + ' ' + b.ar).match(HYPE)[0], msg: `${KIT.components[b.c].name} rushes the player, but nothing here ends.` })) },
  { id: 'bet', group: 'Copy', label: 'No gambling or cash promises', run: p => TEXTS(p).filter(b => BET.test(b.en + ' ' + b.ar)).map(b => ({ c: b.c, was: (b.en + ' ' + b.ar).match(BET)[0], msg: `${KIT.components[b.c].name} promises money or a bet. Children play this game.` })) }
];

// Step 3. Things code cannot judge. Each one waits for a person. The key holds the content, so a later edit asks again.
function approvals(p, brief, doubts) {
  const given = new Set(numbersIn(brief)), list = [], add = (id, c, title, text, content) => list.push({ id, c, title, text, key: id + JSON.stringify(content) });
  const price = p.blocks.find(b => b.c === 'price'), row = p.blocks.find(b => b.c === 'rewards');
  if (price) add('price', 'price', `The price, $${price.usd.toFixed(2)}`, given.has(price.usd) ? 'It comes from the brief. The shop owner still has to agree.' : 'The brief gave no price. The AI picked this one.', price.usd);
  const invented = row?.items.filter(i => !given.has(i.amount)) || [];
  if (invented.length) add('amounts', 'rewards', invented.length > 1 ? 'The reward amounts' : 'The reward amount', `Not in the brief: ${invented.map(i => `${num(i.amount)} ${KIT.items[i.id].en.toLowerCase()}`).join(', ')}. Is that right for the economy?`, invented);
  const known = new Set([...given, ...(row ? [row.items.length, ...row.items.map(i => i.amount), ...row.items.map(i => i.amount * claimsPerPlayer(p))] : []), ...p.blocks.flatMap(b => [b.hours, b.hours / 24, b.total, b.current, b.usd])]);
  for (const b of TEXTS(p)) { const odd = numbersIn(b.en).filter(n => !known.has(n)); if (odd.length) add('claim-' + b.c, b.c, `A number in the ${KIT.components[b.c].name.toLowerCase()}`, `It says ${odd.map(num).join(' and ')}. Nothing in the brief or the popup backs that up.`, b.en); }
  if (TEXTS(p).some(b => b.ar)) add('arabic', 'title', 'The Arabic text', 'Code checks digits and fit, not meaning. Someone who speaks Arabic has to read it.', TEXTS(p).map(b => b.ar));
  doubts.forEach((d, i) => add('doubt' + i, null, 'A guess the AI made', d, d));
  return list;
}
