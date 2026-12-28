// Runs the rules on saved, planted and hostile answers without a browser: node test.mjs
import { readFileSync as read } from 'node:fs';
import assert from 'node:assert/strict';
const f = n => read(new URL('./src/' + n, import.meta.url), 'utf8');
const { KIT, parseAnswer, sanitize, RULES, approvals, SAVED, BROKEN, buildPrompt, numbersIn } = new Function(`const KIT=${f('kit.json')};${['prompt.js', 'rules.js', 'saved.js'].map(f).join('\n')};return {KIT,parseAnswer,sanitize,RULES,approvals,SAVED,BROKEN,buildPrompt,numbersIn}`)();
const check = (text, brief = '') => { const s = sanitize(parseAnswer(text)); return { ...s, bad: () => RULES.flatMap(r => r.run(s.popup).map(x => ({ id: r.id, ...x }))), asks: approvals(s.popup, brief, s.doubts) }; };
const make = (blocks, more = {}) => JSON.stringify({ status: 'ok', name: 'x', audience: 'all', trigger: 'app-open', frequency: 'once', tone: 'welcome', blocks: [{ c: 'title', en: 'Hello', ar: 'أهلًا' }, { c: 'primary', en: 'Play', ar: 'العب', action: 'play' }, ...blocks], ...more });
const ids = r => r.bad().map(x => x.id).join();

assert.equal(ids(check(SAVED[0].text)), ''); assert.equal(ids(check(SAVED[1].text)), '');
assert.equal(ids(check(SAVED[2].text)), 'gems'); assert.equal(ids(check(SAVED[3].text)), 'paid'); assert.equal(ids(check(SAVED[4].text)), '');
for (const s of [SAVED[2], SAVED[3], BROKEN]) { // every offered fix removes its problem
  const r = check(s.text); let n = 0, b; while ((b = r.bad().find(x => x.fix)) && n++ < 20) { b.fix(r.popup); assert(!r.bad().some(x => x.id === b.id && x.c === b.c && x.fix), b.id); } }
{ const r = check(SAVED[2].text); r.bad()[0].fix(r.popup); assert.match(r.popup.blocks.find(b => b.c === 'body').ar, /1,000/); }
{ const r = check(BROKEN.text); assert.equal(r.dropped.length, 6); assert.deepEqual([...new Set(r.bad().map(x => x.id))].sort(), ['caps', 'digits', 'gems', 'hype', 'often']); }
assert.equal(ids(check(make([{ c: 'rewards', items: [{ id: 'gems', amount: 300 }] }, { c: 'timer', hours: 96 }], { frequency: 'daily' }))), 'gems');
assert.equal(ids(check(make([{ c: 'price', usd: 2 }]))), 'agree');
assert.equal(ids(check(make([{ c: 'body', en: 'Win real money', ar: 'اربح' }]))), 'bet');
assert.equal(ids(check(make([{ c: 'body', en: 'Get 3', ar: 'خذ 4' }]))), 'same');
assert.equal(ids(check(make([{ c: 'body', en: 'Hi', ar: 'Hello there' }]))), 'both');
for (const junk of ['', 'sorry', '{', '[]', '{"status":"ok"']) assert(!parseAnswer(junk) || !Array.isArray(parseAnswer(junk).blocks));
for (const raw of [{ blocks: [null, 3, 'x', [], { c: 'constructor' }, { c: '__proto__' }] }, { tone: 'toString', blocks: [{ c: 'rewards', items: 'x' }] }, { blocks: [{ c: 'title', en: 5 }] }]) sanitize(raw);
assert.deepEqual(numbersIn('5k gems, 1,000 and ٥٠٠ or 4.99'), [5000, 1000, 500, 4.99]);
assert(check(SAVED[0].text, SAVED[0].brief).asks.some(a => a.id === 'amounts')); assert(!check(SAVED[2].text, SAVED[2].brief).asks.some(a => a.id === 'amounts'));
assert(buildPrompt('x"}').includes('"x\\"}"'));
console.log('All rule tests pass');
