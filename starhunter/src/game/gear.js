// Equipment: four slots, five grades, random extra stats and a special trait on the better pieces.
// Items drop during runs and are kept between runs. Coins level them up; unwanted ones break down into coins.
import { mulberry } from './rooms.js';

export const SLOTS = {
  weapon: { name: '무기' },
  armor: { name: '갑옷' },
  ring: { name: '반지' },
  charm: { name: '부적' },
};
export const SLOT_KEYS = Object.keys(SLOTS);

export const GRADES = [
  { id: 'common', name: '일반', color: '#9aa8b8', subs: 0, maxLv: 10, mul: 1, salvage: 20 },
  { id: 'rare', name: '희귀', color: '#3d9bff', subs: 1, maxLv: 20, mul: 1.35, salvage: 60 },
  { id: 'epic', name: '영웅', color: '#a45cff', subs: 2, maxLv: 30, mul: 1.8, salvage: 160 },
  { id: 'legend', name: '전설', color: '#ff9a1f', subs: 3, maxLv: 40, mul: 2.4, salvage: 420 },
  { id: 'mythic', name: '신화', color: '#ff3d6a', subs: 4, maxLv: 50, mul: 3.2, salvage: 1000 },
];

// what each number means and how to show it
export const STATS = {
  atk: { name: '공격력', pct: true },
  hp: { name: '체력', pct: true },
  crit: { name: '치명타 확률', pct: true },
  critDmg: { name: '치명타 피해', pct: true },
  aps: { name: '공격 속도', pct: true },
  speed: { name: '이동 속도', pct: true },
  ult: { name: '필살기 충전', pct: true },
  gold: { name: '골드 획득', pct: true },
  xp: { name: '경험치', pct: true },
  guard: { name: '받는 피해 감소', pct: true },
  leech: { name: '처치 시 회복', pct: true, fine: true },
  evade: { name: '회피', pct: true },
  regen: { name: '방 정리 시 회복', pct: true },
  ultStart: { name: '필살기 게이지로 시작', pct: true },
  dash: { name: '구르기 충전', plus: true },
  pets: { name: '정령', plus: true },
  revive: { name: '부활', plus: true },
  multi: { name: '화살', plus: true },
  bounce: { name: '벽 튕김', plus: true },
  pierce: { name: '관통', plus: true },
  shield: { name: '방마다 보호막', plus: true },
  meteor: { name: '유성 소환', plus: true },
  thorns: { name: '가시 반격', lvl: true },
  boom: { name: '처치 시 폭발', lvl: true },
  fire: { name: '화염 원소', lvl: true },
  ice: { name: '빙결 원소', lvl: true },
  bolt: { name: '번개 원소', lvl: true },
  poison: { name: '독 원소', lvl: true },
};

// base items: a main stat that grows with level, a second fixed stat, and the traits it may roll
export const BASES = {
  bow: { slot: 'weapon', name: '별빛 장궁', icon: 'g_bow', main: ['atk', 0.1], second: ['crit', 0.03], traits: ['multi', 'bounce', 'fire', 'bolt'] },
  xbow: { slot: 'weapon', name: '폭풍 석궁', icon: 'g_xbow', main: ['atk', 0.09], second: ['aps', 0.07], traits: ['pierce', 'bounce', 'bolt', 'ice'] },
  fang: { slot: 'weapon', name: '용의 송곳니', icon: 'g_fang', main: ['atk', 0.11], second: ['critDmg', 0.25], traits: ['multi', 'pierce', 'fire', 'poison'] },
  cloak: { slot: 'armor', name: '바람 망토', icon: 'g_cloak', main: ['hp', 0.12], second: ['speed', 0.06], traits: ['dash', 'evade', 'regen', 'shield'] },
  plate: { slot: 'armor', name: '수정 흉갑', icon: 'g_plate', main: ['hp', 0.15], second: ['guard', 0.06], traits: ['shield', 'regen', 'thorns', 'dash'] },
  lava: { slot: 'armor', name: '용암 판금', icon: 'g_lava', main: ['hp', 0.13], second: ['thorns', 0.5], traits: ['thorns', 'boom', 'shield', 'evade'] },
  starring: { slot: 'ring', name: '별의 반지', icon: 'g_ring3', main: ['crit', 0.04], second: ['atk', 0.04], traits: ['meteor', 'ice', 'boom', 'multi'] },
  bloodring: { slot: 'ring', name: '흡혈 반지', icon: 'g_ring2', main: ['crit', 0.035], second: ['leech', 0.012], traits: ['poison', 'boom', 'regen', 'evade'] },
  sagering: { slot: 'ring', name: '지혜의 반지', icon: 'g_ring', main: ['crit', 0.035], second: ['xp', 0.15], traits: ['meteor', 'fire', 'ice', 'bolt'] },
  mooncharm: { slot: 'charm', name: '달의 부적', icon: 'g_charm', main: ['ult', 0.12], second: ['gold', 0.12], traits: ['ultStart', 'revive', 'pets', 'meteor'] },
  spiritcharm: { slot: 'charm', name: '정령 부적', icon: 'g_spirit', main: ['ult', 0.1], second: ['pets', 1], traits: ['pets', 'ultStart', 'shield', 'regen'] },
  feather: { slot: 'charm', name: '불사조 깃털', icon: 'g_feather', main: ['ult', 0.09], second: ['ultStart', 0.3], traits: ['revive', 'ultStart', 'boom', 'fire'] },
};

// how much a trait gives
const TRAIT_VAL = { multi: 1, bounce: 1, pierce: 1, dash: 1, shield: 1, pets: 1, revive: 1, meteor: 1, fire: 0.6, ice: 0.6, bolt: 0.6, poison: 0.6,
  thorns: 0.8, boom: 0.6, evade: 0.08, regen: 0.06, ultStart: 0.5 };
// extra stats that can roll, with their range at grade 1
const SUBS = { atk: [0.03, 0.06], hp: [0.04, 0.08], crit: [0.015, 0.035], critDmg: [0.08, 0.2], aps: [0.03, 0.06], speed: [0.02, 0.05],
  ult: [0.04, 0.09], gold: [0.06, 0.12], xp: [0.06, 0.12], guard: [0.02, 0.045] };

// grade odds by how high up the item dropped (tier 0 = first chapter)
const ODDS = [
  [70, 25, 5, 0, 0], [52, 34, 12, 2, 0], [36, 38, 21, 5, 0], [24, 38, 27, 10, 1],
  [15, 34, 33, 16, 2], [8, 30, 36, 21, 5], [4, 22, 38, 28, 8],
];

export function rollItem(tier, seed, id) {
  const rng = mulberry(seed);
  const odds = ODDS[Math.min(ODDS.length - 1, Math.max(0, tier))];
  let r = rng() * odds.reduce((a, b) => a + b, 0), grade = 0;
  for (let i = 0; i < odds.length; i++) { if ((r -= odds[i]) <= 0) { grade = i; break; } }
  const keys = Object.keys(BASES);
  const base = keys[Math.floor(rng() * keys.length)];
  const B = BASES[base], G = GRADES[grade];
  const subs = [];
  const pool = Object.keys(SUBS).filter((k) => k !== B.main[0]);
  while (subs.length < G.subs) {
    const k = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    const [lo, hi] = SUBS[k];
    subs.push([k, +((lo + rng() * (hi - lo)) * (1 + grade * 0.15)).toFixed(4)]);
  }
  const trait = grade >= 2 ? B.traits[Math.floor(rng() * B.traits.length)] : null;
  return { id, base, grade, lv: 1, subs, trait, fresh: true };
}

// the main stat grows 7% of its base per level; better grades start higher
export function mainValue(item, lv = item.lv) {
  const B = BASES[item.base], G = GRADES[item.grade];
  return B.main[1] * G.mul * (1 + 0.07 * (lv - 1));
}
export function secondValue(item) {
  const B = BASES[item.base], G = GRADES[item.grade];
  const st = STATS[B.second[0]];
  return st.plus ? B.second[1] : B.second[1] * (0.75 + G.mul * 0.25);
}

// every number one item gives, as [stat, value] pairs
export function itemStats(item) {
  const B = BASES[item.base];
  const out = [[B.main[0], mainValue(item)], [B.second[0], secondValue(item)], ...item.subs];
  if (item.trait) out.push([item.trait, TRAIT_VAL[item.trait]]);
  return out;
}

export function addStats(total, item) {
  for (const [k, v] of itemStats(item)) total[k] = (total[k] || 0) + v;
  return total;
}

// the bonus object the run reads, from what is worn
export function wornStats(meta) {
  const g = meta.gear;
  const total = {};
  if (!g) return total;
  for (const slot of SLOT_KEYS) {
    const it = g.items.find((q) => q.id === g.equip[slot]);
    if (it) addStats(total, it);
  }
  return total;
}

// one rough number for how strong an item or a loadout is
const WEIGHT = { atk: 1000, hp: 700, crit: 1500, critDmg: 350, aps: 1000, speed: 500, ult: 400, gold: 150, xp: 200, guard: 1100, leech: 9000,
  evade: 1200, regen: 900, ultStart: 300, dash: 90, pets: 110, revive: 220, multi: 160, bounce: 80, pierce: 90, shield: 90, meteor: 90,
  thorns: 60, boom: 70, fire: 80, ice: 80, bolt: 80, poison: 80 };
export function power(stats) {
  let p = 0;
  for (const [k, v] of Object.entries(stats)) p += (WEIGHT[k] || 0) * v;
  return Math.round(p);
}
export const itemPower = (item) => power(addStats({}, item));

export function upgradeCost(item) {
  return Math.round(25 * (1 + item.grade * 0.6) * Math.pow(item.lv, 1.3));
}
export function salvageValue(item) {
  let spent = 0;
  for (let l = 1; l < item.lv; l++) spent += upgradeCost({ ...item, lv: l });
  return GRADES[item.grade].salvage + Math.round(spent * 0.5);
}

export function statText(k, v) {
  const st = STATS[k];
  if (!st) return '';
  if (st.plus) return `${st.name} +${Math.round(v)}`;
  if (st.lvl) return `${st.name} +${Math.round(v * 10) / 10}`;
  const pct = v * 100;
  return `${st.name} +${pct >= 10 || !st.fine ? Math.round(pct * 10) / 10 : pct.toFixed(1)}%`;
}
export function traitText(k) {
  const v = TRAIT_VAL[k];
  return statText(k, v);
}

export function itemName(item) { return BASES[item.base].name; }

export function freshGear() { return { items: [], equip: {}, nextId: 1 }; }

// add the run's drops to the bag; the bag holds 60, so the weakest unworn pieces break down first
export const BAG = 60;
export function addLoot(meta, loot) {
  meta.gear ||= freshGear();
  const g = meta.gear;
  const got = [];
  for (const l of loot) {
    const it = rollItem(l.tier, l.seed, g.nextId++);
    g.items.push(it);
    got.push(it);
    // empty slot: wear it straight away
    if (!g.equip[BASES[it.base].slot]) g.equip[BASES[it.base].slot] = it.id;
  }
  let coins = 0;
  while (g.items.length > BAG) {
    const worn = new Set(Object.values(g.equip));
    const cands = g.items.filter((q) => !worn.has(q.id)).sort((a, b) => itemPower(a) - itemPower(b));
    if (!cands.length) break;
    const x = cands[0];
    coins += salvageValue(x);
    g.items = g.items.filter((q) => q !== x);
  }
  return { got, coins };
}
