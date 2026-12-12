// Enemies, bosses, chapters, room types.

export const ARENA_W = 11;
export const ARENA_H = 17;

// ai: chase | bat | hop | shooter | turret | bomber | summoner | charger
// cost: how much of a room's budget one takes
export const ENEMIES = {
  sprout: { name: '덩굴 좀비', model: 'character-zombie', tint: '#c8f0b0', height: 1.25, r: 0.36, hp: 170, speed: 1.75, ai: 'chase', contact: 55, xp: 10, cost: 2 },
  bat: { name: '그림자 박쥐', proc: 'bat', tint: '#7b5cff', height: 0.6, r: 0.32, hp: 75, speed: 3.1, ai: 'bat', fly: true, contact: 45, xp: 7, cost: 1.4 },
  slime: { name: '별젤리', proc: 'slime', tint: '#53d6a6', height: 0.8, r: 0.42, hp: 240, speed: 2.2, ai: 'hop', contact: 50, xp: 12, cost: 2.6, split: 'slimelet' },
  slimelet: { name: '꼬마 젤리', proc: 'slime', tint: '#53d6a6', height: 0.5, r: 0.28, hp: 80, speed: 2.6, ai: 'hop', contact: 35, xp: 4, cost: 1 },
  archer: { name: '도적 궁수', model: 'character-raider', tint: '#ffffff', height: 1.35, r: 0.36, hp: 210, speed: 1.6, ai: 'shooter', contact: 40, xp: 13, cost: 3, cd: 2.3, bullet: 70 },
  turret: { name: '고철 포대', model: 'character-robot', tint: '#d8dcff', height: 1.5, r: 0.45, hp: 420, speed: 0, ai: 'turret', contact: 40, xp: 16, cost: 3.4, cd: 2.9, bullet: 65 },
  bomber: { name: '폭탄 광부', model: 'character-worker', tint: '#ffe6c8', height: 1.35, r: 0.36, hp: 240, speed: 1.3, ai: 'bomber', contact: 40, xp: 14, cost: 3, cd: 3.2, bullet: 110 },
  caster: { name: '별 주술사', model: 'character-alien', tint: '#ffffff', height: 1.35, r: 0.36, hp: 320, speed: 1.2, ai: 'summoner', contact: 40, xp: 18, cost: 4, cd: 5.5, bullet: 60 },
  knight: { name: '돌격 기사', model: 'character-knight', tint: '#ffffff', height: 1.55, r: 0.42, hp: 520, speed: 1.4, ai: 'charger', contact: 90, xp: 22, cost: 5, cd: 3.4 },
};

export const BOSSES = {
  golem: {
    name: '이끼 골렘', title: '숲을 짓밟는 거인', model: 'character-robot', tint: '#9ccf7a', height: 3.4, r: 1.1, hp: 6000,
    speed: 1.1, contact: 110, xp: 200, patterns: ['spiral', 'slam', 'summon', 'ring'], minion: 'slime',
  },
  raider: {
    name: '노을 약탈왕', title: '협곡의 무법자', model: 'character-raider', tint: '#ffb08a', height: 3.2, r: 1.0, hp: 11500,
    speed: 1.5, contact: 120, xp: 300, patterns: ['charge', 'axes', 'fan', 'charge', 'bombs'], minion: 'archer',
  },
  starknight: {
    name: '별을 삼킨 기사', title: '탑의 마지막 문지기', model: 'character-knight', tint: '#7c6cff', height: 3.6, r: 1.1, hp: 22000,
    speed: 1.3, contact: 140, xp: 400, patterns: ['wave', 'blink', 'laser', 'summon', 'spiral'], minion: 'caster', phase2: true,
  },
};

// A run climbs three chapters of ten rooms. Room 5 is an elite fight, room 10 the boss.
export const CHAPTERS = [
  { name: '초록 숲', tile: 'tile', tileAlt: 'tile-dirt', props: ['detail-tree', 'detail-tree-large', 'detail-rocks'], prop2: 'detail-rocks',
    pool: ['sprout', 'bat', 'slime', 'archer', 'turret'], boss: 'golem', sky: ['#8ed8ff', '#e9fbff'], fog: '#cfefff', light: '#fff4dc', mat: 'td',
    water: '#43b8f0', hpMul: 1, dmgMul: 1 },
  { name: '노을 협곡', tile: 'tile', tileAlt: 'tile-dirt', props: ['detail-rocks', 'detail-tree', 'detail-crystal'], prop2: 'detail-rocks',
    pool: ['sprout', 'bat', 'archer', 'bomber', 'slime', 'knight', 'turret'], boss: 'raider', sky: ['#ff9e7a', '#ffe0b8'], fog: '#ffd2b0', light: '#ffc28a', mat: 'autumn', floorMat: 'sand',
    water: '#3aa0d8', hpMul: 2.1, dmgMul: 1.45 },
  { name: '서리 성채', tile: 'snow-tile', tileAlt: 'snow-tile-dirt', props: ['snow-detail-crystal', 'snow-detail-tree-large', 'snow-detail-rocks'], prop2: 'snow-detail-rocks',
    pool: ['bat', 'archer', 'bomber', 'caster', 'knight', 'turret', 'slime'], boss: 'starknight', sky: ['#3c3f8f', '#8fa0e0'], fog: '#7d8ad0', light: '#cfd8ff', mat: 'td',
    water: '#5ad0ff', hpMul: 3.6, dmgMul: 2.0, night: true },
];

export const ROOMS_PER_CHAPTER = 10;

// What a door can lead to.
export const ROOM_TYPES = {
  fight: { name: '전투', color: '#ff6b6b', desc: '적을 모두 물리쳐요' },
  elite: { name: '정예', color: '#b46bff', desc: '강한 적. 이기면 스킬 하나 더' },
  treasure: { name: '보물', color: '#ffc54d', desc: '상자에서 스킬 고르기' },
  spring: { name: '샘', color: '#4fe0c0', desc: '체력 회복' },
  shop: { name: '상점', color: '#4fa8ff', desc: '골드로 스킬 사기' },
  boss: { name: '보스', color: '#ff3b5c', desc: '이 층의 주인' },
};

// Hero choices. Each changes how you play a little.
export const HEROES = [
  { id: 'ria', name: '리아', role: '바람 궁수', model: 'character-female-b', weapon: 'weapon-bow', anim: 'holding-both-shoot',
    desc: '균형 잡힌 궁수. 구르기를 하나 더 가지고 시작해요.', cost: 0, color: '#4fe0a0',
    base: { hp: 600, atk: 60, aps: 1.55, speed: 4.3 }, perk: (s) => { s.dashMax++; } },
  { id: 'nova', name: '노바', role: '별빛 마법사', model: 'character-female-e', weapon: null, anim: 'interact-right', orb: '#9f8bff',
    desc: '마법 구슬은 느리지만 터질 때 주변도 다쳐요. 원소 스킬이 더 세요.', cost: 900, color: '#9f8bff',
    base: { hp: 520, atk: 72, aps: 1.3, speed: 4.1 }, perk: (s) => { s.splash = 0.45; s.elemMul = 1.4; } },
  { id: 'rex', name: '렉스', role: '은빛 총잡이', model: 'character-soldier', weapon: 'weapon-shooter', anim: 'holding-right-shoot',
    desc: '아주 빠르게 쏘고, 처음부터 움직이며 쏠 수 있어요. 한 발은 약해요.', cost: 1800, color: '#ffb52e',
    base: { hp: 680, atk: 34, aps: 3.4, speed: 4.4 }, perk: (s) => { s.runShot = 0.35; s.crit += 0.05; } },
];

// Permanent upgrades bought with coins between runs.
export const TALENTS = [
  { id: 'power', name: '공격 단련', desc: '공격력 +6%', max: 10, cost: (l) => 60 + l * 45 },
  { id: 'vital', name: '생명력', desc: '최대 체력 +8%', max: 10, cost: (l) => 60 + l * 45 },
  { id: 'luck', name: '행운', desc: '희귀·영웅 스킬이 더 자주', max: 5, cost: (l) => 120 + l * 90 },
  { id: 'reroll', name: '다시 뽑기', desc: '판마다 스킬 다시 뽑기 +1', max: 3, cost: (l) => 150 + l * 150 },
  { id: 'start', name: '출발 선물', desc: '시작할 때 스킬 하나 고르기', max: 1, cost: () => 400 },
  { id: 'revive', name: '두 번째 기회', desc: '판마다 한 번 되살아나기', max: 1, cost: () => 900 },
];
