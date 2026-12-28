// Event content. One shape, two games, two languages. All digits are Western (1, 2, 3) in both.
const REWARD_CAP = 2000; // most currency one player can earn in one event

const EVENTS = {
  dana: {
    name: { en: 'Dana Deep', ar: 'أعماق دانة' },
    genre: 'Pearl diving adventure',
    title: { en: 'Night of Pearls', ar: 'ليلة اللؤلؤ' },
    line: { en: 'Dive in. Shine on. Win big.', ar: 'اغطس، والمع، واربح.' },
    currency: { icon: 'pearl', en: 'pearls', ar: 'لؤلؤ' },
    balance: 1240,
    missions: [
      { icon: 'reef',   goal: 3,  points: 150, en: 'Dive 3 reefs',      ar: 'اغطس في 3 شعاب' },
      { icon: 'oyster', goal: 10, points: 250, en: 'Open 10 oysters',   ar: 'افتح 10 محارات' },
      { icon: 'turtle', goal: 5,  points: 300, en: 'Free 5 turtles',    ar: 'حرّر 5 سلاحف' },
      { icon: 'depth',  goal: 40, points: 300, en: 'Reach 40 meters',   ar: 'انزل إلى عمق 40 مترًا' }
    ],
    paidMission: { en: 'Buy the Pearl Pass', ar: 'اشترِ بطاقة اللؤلؤ' }
  },
  comet: {
    name: { en: 'Scrap Comet', ar: 'مذنّب الخردة' },
    genre: 'Space salvage arcade',
    title: { en: 'Junk Rush', ar: 'سباق الخردة' },
    line: { en: 'Grab it. Haul it. Cash in.', ar: 'التقط، واسحب، واكسب.' },
    currency: { icon: 'nut', en: 'bolts', ar: 'براغي' },
    balance: 860,
    missions: [
      { icon: 'wreck', goal: 3,  points: 150, en: 'Haul 3 wrecks',   ar: 'اسحب 3 سفن محطّمة' },
      { icon: 'weld',  goal: 10, points: 250, en: 'Weld 10 panels',  ar: 'الحم 10 ألواح' },
      { icon: 'rock',  goal: 5,  points: 300, en: 'Dodge 5 rocks',   ar: 'تفادَ 5 صخور' },
      { icon: 'fly',   goal: 40, points: 300, en: 'Fly 40 miles',    ar: 'طِر 40 ميلًا' }
    ],
    paidMission: { en: 'Buy the Scrap Pass', ar: 'اشترِ بطاقة الخردة' }
  }
};

// Rewards by points. 100 + 200 + crate + 400 + 800 = 1,500, under the cap.
const TIERS = [
  { at: 150, amount: 100 }, { at: 400, amount: 200 }, { at: 550, item: 'crate' },
  { at: 700, amount: 400 }, { at: 1000, amount: 800 }
];

const T = {
  en: {
    missions: 'Missions', go: 'Go', claim: 'Claim', done: 'Done', pending: 'Saved', locked: 'Closed',
    points: 'points', close: 'Close event', balance: 'Balance', rewards: 'Event progress',
    left: (d, h) => `${d}d ${h}h left`, ended: 'Ended', endedLine: 'Event over. Grab your rewards within 48 hours.',
    offline: 'You are offline. Claims are saved.', retry: 'Reconnect', won: n => `You got ${n}!`, sent: 'Back online. Rewards claimed!',
    crate: 'Bonus crate', crateShort: 'Crate', full: 'Points added!',
    tier: { locked: 'locked', ready: 'ready to claim', claimed: 'claimed', pending: 'saved, waiting for connection' },
    tierName: i => `Reward ${i}`
  },
  ar: {
    missions: 'المهام', go: 'انطلق', claim: 'استلم', done: 'تم', pending: 'محفوظ', locked: 'مغلق',
    points: 'نقطة', close: 'إغلاق الفعالية', balance: 'الرصيد', rewards: 'تقدّم الفعالية',
    left: (d, h) => `باقي ${d} ي ${h} س`, ended: 'انتهت', endedLine: 'انتهت الفعالية. استلم مكافآتك خلال 48 ساعة.',
    offline: 'لا يوجد اتصال. حفظنا طلباتك.', retry: 'اتصل الآن', won: n => `ربحت ${n}!`, sent: 'عاد الاتصال ووصلت مكافآتك!',
    crate: 'صندوق هدايا', crateShort: 'صندوق', full: 'أضفنا نقاطك!',
    tier: { locked: 'مقفلة', ready: 'جاهزة للاستلام', claimed: 'مستلمة', pending: 'محفوظة بانتظار الاتصال' },
    tierName: i => `المكافأة ${i}`
  }
};

const SCENARIOS = {
  start:   { label: 'Day 1',       p: [0, 0, 0, 0], got: 0, tiers: 0 },
  mid:     { label: 'Mid-event',   p: [1, 1, .4, .65], got: 1, tiers: 0 },
  full:    { label: 'All complete', p: [1, 1, 1, 1], got: 4, tiers: 2 },
  offline: { label: 'Offline',     p: [1, 1, .4, .65], got: 1, tiers: 0, offline: true },
  ended:   { label: 'Event ended', p: [1, 1, .4, .65], got: 2, tiers: 1, ended: true }
};

function scenarioState(game, key) {
  const s = SCENARIOS[key];
  return {
    missions: EVENTS[game].missions.map((m, i) => ({
      count: Math.round(m.goal * s.p[i]), state: i < s.got ? 'done' : ''
    })),
    tiers: TIERS.map((_, i) => (i < s.tiers ? 'claimed' : '')),
    offline: !!s.offline, ended: !!s.ended
  };
}
