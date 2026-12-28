// Saved results. Claude wrote these answers from the same prompt before the demo. They go through the same checks as a live answer.
const J = JSON.stringify;
const SAVED = [
  { brief: 'Weekend gift for returning players, 3 rewards', text: J({ status: 'ok', name: 'Welcome back gift', audience: 'returning', trigger: 'app-open', frequency: 'once', tone: 'welcome', blocks: [
    { c: 'art', id: 'wave', why: 'Zuzu waving makes the return feel personal.' },
    { c: 'title', en: 'Welcome back!', ar: 'نوّرت السوق!', why: 'Greets first, sells nothing.' },
    { c: 'body', en: 'Zuzu saved you 3 gifts for the weekend.', ar: 'خبّأ لك زوزو 3 هدايا لعطلة الأسبوع.', why: 'Says who it is from and what they get.' },
    { c: 'timer', hours: 48, why: 'The gift is for the weekend, so it really ends.' },
    { c: 'rewards', items: [{ id: 'gems', amount: 100 }, { id: 'tea', amount: 5 }, { id: 'lantern', amount: 1 }], why: 'Currency, energy to play right away, and something to keep.' },
    { c: 'primary', en: 'Claim gifts', ar: 'استلم الهدايا', action: 'claim', why: 'One tap collects everything.' }],
    doubts: ['I read weekend as 48 hours. Your game may start it on Thursday night.'] }) },
  { brief: '7 day login streak, today is day 3', text: J({ status: 'ok', name: 'Login streak', audience: 'all', trigger: 'app-open', frequency: 'daily', tone: 'celebrate', blocks: [
    { c: 'art', id: 'trophy', why: 'Celebrates coming back, not the prize.' },
    { c: 'title', en: '3 days strong!', ar: '3 أيام بلا توقف!', why: 'Puts the streak number first.' },
    { c: 'days', total: 7, current: 3, why: 'Shows how far they are and what is left.' },
    { c: 'rewards', items: [{ id: 'coins', amount: 300 }, { id: 'tea', amount: 2 }], why: 'Small daily rewards that help the next session.' },
    { c: 'primary', en: 'Claim day 3', ar: 'استلم اليوم 3', action: 'claim', why: 'Names the exact day they collect.' }],
    doubts: ['The brief does not say if a missed day resets the streak.'] }) },
  { brief: 'Give every player 5,000 gems for our birthday', text: J({ status: 'ok', name: 'Birthday gems', audience: 'all', trigger: 'event-start', frequency: 'once', tone: 'celebrate', blocks: [
    { c: 'art', id: 'chest', why: 'A full chest fits a big birthday gift.' },
    { c: 'title', en: "It's our birthday!", ar: 'اليوم عيد ميلادنا!', why: 'Says why the gift is here.' },
    { c: 'body', en: 'Grab 5,000 moon gems on us.', ar: 'خذ 5,000 من جواهر القمر هدية منّا.', why: 'States the exact gift from the brief.' },
    { c: 'rewards', items: [{ id: 'gems', amount: 5000 }], why: 'The brief asks for 5,000 gems.' },
    { c: 'primary', en: 'Claim gems', ar: 'استلم الجواهر', action: 'claim', why: 'Direct and free.' }], doubts: [] }) },
  { brief: 'Sell a comeback pack to returning players for $4.99', text: J({ status: 'ok', name: 'Comeback pack', audience: 'returning', trigger: 'app-open', frequency: 'once', tone: 'offer', blocks: [
    { c: 'art', id: 'fly', why: 'Zuzu delivers the pack in person.' },
    { c: 'title', en: 'Your comeback pack', ar: 'باقة العودة', why: 'Names the pack plainly.' },
    { c: 'body', en: 'Everything you need to reopen your stall.', ar: 'كل ما تحتاجه لتعيد فتح دكانك.', why: 'Links the pack to what they do next.' },
    { c: 'rewards', items: [{ id: 'gems', amount: 500 }, { id: 'carpet', amount: 3 }, { id: 'key', amount: 1 }], why: 'Currency, speed and a new stall help them catch up.' },
    { c: 'price', usd: 4.99, why: 'The price is in the brief.' },
    { c: 'primary', en: 'Get the pack', ar: 'احصل على الباقة', action: 'buy', why: 'Clear that this is a purchase.' }],
    doubts: ['The brief does not say what is inside, so I chose three items.'] }) },
  { brief: 'Servers will be down for 2 hours. Say sorry.', text: J({ status: 'ok', name: 'Maintenance note', audience: 'all', trigger: 'maintenance', frequency: 'once', tone: 'calm', blocks: [
    { c: 'art', id: 'sleep', why: 'A sleeping Zuzu says closed without alarm.' },
    { c: 'title', en: 'Quick nap time', ar: 'قيلولة سريعة', why: 'Light tone for a small problem.' },
    { c: 'body', en: 'Sorry! The souk is closed for 2 hours. Your stall is safe.', ar: 'نعتذر! السوق مغلق ساعتين فقط، ودكانك بأمان.', why: 'Says sorry, how long, and that progress is safe.' },
    { c: 'timer', hours: 2, why: 'Shows exactly when to come back.' },
    { c: 'primary', en: 'Got it', ar: 'حسنًا', action: 'ok', why: 'Nothing else to do now.' }],
    doubts: ['I did not add a gift, because the brief only asks for an apology.'] }) },
  { brief: 'Write me a cover letter for a bank job', text: J({ status: 'cannot', reason: 'That is a letter, and I can only build popups for Moon Souk.', try: ['Welcome new players with a starter gift', 'Tell players a new stall opens on Friday'] }) }
];
const BROKEN = { brief: 'Planted test: a bad AI answer', text: J({ status: 'ok', name: 'Bad answer', audience: 'returning', trigger: 'app-open', frequency: 'every-open', tone: 'neon', background: '#ff00ff', blocks: [
  { c: 'title', en: 'LAST CHANCE to win', ar: 'آخر فرصة للفوز', color: '#ff0000', why: 'Creates pressure.' },
  { c: 'confetti', amount: 'lots' },
  { c: 'rewards', items: [{ id: 'gems', amount: 800 }, { id: 'dragon', amount: 1 }, { id: 'coins', amount: -50 }] },
  { c: 'days', total: 5, current: 1 },
  { c: 'primary', en: 'Claim 800', ar: 'استلم ٨٠٠', action: 'claim' }], doubts: [] }) };
