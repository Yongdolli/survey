// Heroes: units that stand on the island, fight on their own and have one active skill.
// They grow outside of runs: levels (paid in coins) and stars (from duplicate summons).

export const RARITY = {
  common: { name: '일반', color: '#8c97ad', rate: 0.62, shards: 10 },
  rare: { name: '희귀', color: '#3f86ff', rate: 0.27, shards: 10 },
  epic: { name: '영웅', color: '#a24dff', rate: 0.09, shards: 10 },
  legendary: { name: '전설', color: '#ffad1f', rate: 0.02, shards: 10 },
};
export const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];

// attack: how the basic attack looks and works.
//   melee: hits the target and enemies right next to it; arrow: one shot; line: pierces a line;
//   bolt: magic bolt that slows; bomb: lobbed shell with splash; chain: lightning that jumps.
export const HEROES = {
  leo: {
    name: '레오', title: '견습 기사', rarity: 'common', model: 'character-knight',
    right: 'weapon-sword', left: 'shield-round', anim: 'attack-melee-right',
    desc: '방패와 검으로 맨 앞에서 버텨요. 주변 적을 한꺼번에 베어요.',
    attack: 'melee', kind: 'phys', air: false, dmg: 24, range: 3.2, rate: 1.1, splash: 1.7,
    skill: { id: 'bash', name: '방패 강타', cd: 28, desc: '주변 적에게 큰 피해를 주고 2초 동안 기절시켜요' },
  },
  mia: {
    name: '미아', title: '숲의 궁수', rarity: 'common', model: 'character-female-b',
    right: 'weapon-bow', anim: 'holding-both-shoot',
    desc: '멀리서 화살을 쏘아요. 하늘을 나는 적도 잘 맞혀요.',
    attack: 'arrow', kind: 'phys', air: true, dmg: 19, range: 8.6, rate: 1.35,
    skill: { id: 'rain', name: '화살비', cd: 30, desc: '적이 가장 많은 곳에 3초 동안 화살비를 퍼부어요' },
  },
  doyun: {
    name: '도윤', title: '바람 창병', rarity: 'rare', model: 'character-soldier',
    right: 'weapon-spear', anim: 'attack-melee-right',
    desc: '긴 창으로 한 줄로 늘어선 적을 모두 꿰뚫어요.',
    attack: 'line', kind: 'phys', air: false, dmg: 30, range: 4.6, rate: 1.0, pierce: true,
    skill: { id: 'whirl', name: '회오리 창', cd: 26, desc: '창을 돌려 주변 적에게 큰 피해를 주고 느리게 만들어요' },
  },
  harin: {
    name: '하린', title: '서리 마법사', rarity: 'rare', model: 'character-female-e',
    orb: '#7fe3ff', anim: 'interact-right',
    desc: '얼음 화살로 적을 느리게 만들어요. 갑옷을 무시해요.',
    attack: 'bolt', kind: 'magic', air: true, dmg: 22, range: 7.4, rate: 1.0, slow: 0.3, slowTime: 1.6,
    skill: { id: 'blizzard', name: '눈보라', cd: 34, desc: '넓은 범위의 적을 4초 동안 크게 느리게 만들어요' },
  },
  bora: {
    name: '보라', title: '폭탄 기술자', rarity: 'epic', model: 'character-female-a',
    right: 'weapon-shooter', anim: 'holding-right-shoot',
    desc: '폭탄을 쏘아 무리 지은 적을 날려 버려요.',
    attack: 'bomb', kind: 'phys', air: false, dmg: 46, range: 7.6, rate: 0.75, splash: 2.4,
    skill: { id: 'bigbomb', name: '대형 폭탄', cd: 32, desc: '적이 가장 많은 곳에 거대한 폭탄을 떨어뜨려요' },
  },
  kai: {
    name: '카이', title: '외눈 검객', rarity: 'epic', model: 'character-male-g',
    right: 'weapon-sword', anim: 'attack-melee-right',
    desc: '눈에 보이지 않을 만큼 빠르게 베어요. 갑옷을 꿰뚫어요.',
    attack: 'melee', kind: 'phys', air: false, dmg: 32, range: 3.4, rate: 2.2, splash: 0.9, pierce: true,
    skill: { id: 'shadow', name: '그림자 베기', cd: 24, desc: '수정에 가장 가까운 적 열 명을 순식간에 베어요' },
  },
  sera: {
    name: '세라', title: '용기사', rarity: 'legendary', model: 'character-female-f',
    right: 'weapon-spear', left: 'shield-rectangle', anim: 'attack-melee-right', aura: true,
    desc: '불꽃 창으로 적을 태워요. 곁의 포탑은 피해가 15% 늘어나요.',
    attack: 'melee', kind: 'magic', air: true, dmg: 44, range: 4.4, rate: 1.15, splash: 1.6, burn: true,
    skill: { id: 'breath', name: '용의 숨결', cd: 30, desc: '주변을 불바다로 만들어 큰 피해를 주고 태워요' },
  },
  orin: {
    name: '오린', title: '하늘의 현자', rarity: 'legendary', model: 'character-male-e',
    orb: '#ffe27a', anim: 'interact-right',
    desc: '번개가 다섯 적 사이를 튕겨요. 처치 골드가 10% 늘어나요.',
    attack: 'chain', kind: 'magic', air: true, dmg: 40, range: 8.2, rate: 0.9, chains: 4, bounty: 0.1,
    skill: { id: 'stop', name: '시간 정지', cd: 45, desc: '모든 적을 3초 동안 멈춰요 (보스는 크게 느려져요)' },
  },
};
export const HERO_ORDER = ['leo', 'mia', 'doyun', 'harin', 'bora', 'kai', 'sera', 'orin'];

export const MAX_LEVEL = 30;
export const MAX_STARS = 5;
// Shards needed to go from n stars to n + 1.
export const STAR_COST = [0, 10, 20, 40, 80];
export function levelCost(level) { return Math.round(40 + 28 * level + 1.6 * level * level); }

// Stats for a hero at a level and star count.
export function heroStats(id, level = 1, stars = 1) {
  const h = HEROES[id];
  const k = (1 + 0.075 * (level - 1)) * (1 + 0.15 * (stars - 1));
  return {
    ...h,
    dmg: Math.round(h.dmg * k * 10) / 10,
    range: h.range * (1 + 0.006 * (level - 1)),
    rate: h.rate * (1 + 0.01 * (level - 1)),
    skillCd: Math.round(h.skill.cd * (1 - 0.06 * (stars - 1))),
    skillPower: 1 + 0.04 * (level - 1) + 0.12 * (stars - 1),
  };
}

// Power score shown on cards.
export function heroPower(id, level, stars) {
  const s = heroStats(id, level, stars);
  return Math.round(s.dmg * s.rate * 10 + s.range * 8);
}

// Summoning.
export const SUMMON = { one: 100, ten: 900, pity: 50 };
export function rollRarity(rand, pity) {
  if (pity >= SUMMON.pity - 1) return 'legendary';
  let k = rand();
  for (const r of RARITY_ORDER.slice().reverse()) {
    k -= RARITY[r].rate;
    if (k <= 0) return r;
  }
  return 'common';
}
export function heroesOf(rarity) { return HERO_ORDER.filter((id) => HEROES[id].rarity === rarity); }
