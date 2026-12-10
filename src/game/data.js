// Game data: towers, enemies, waves and difficulty settings.
// All distances are in world units (one tile = 2 units).

export const TILE = 2;

export const DIFFICULTIES = {
  easy:   { label: '쉬움',   hp: 0.72, gold: 220, lives: 25, reward: 1.1 },
  normal: { label: '보통',   hp: 1.0,  gold: 180, lives: 20, reward: 1.0 },
  hard:   { label: '어려움', hp: 1.14, gold: 170, lives: 15, reward: 0.92 },
};

// Damage kinds: 'phys' is reduced by armor, 'magic' ignores it.
export const TOWERS = {
  arrow: {
    name: '석궁탑',
    short: '빠른 연사, 공중 공격 가능',
    desc: '빠르게 화살을 쏘는 기본 포탑. 하늘을 나는 적도 맞힐 수 있어요.',
    kind: 'phys', air: true, ground: true, attack: 'arrow', key: '1',
    levels: [
      { cost: 60,  dmg: 13, range: 7.0, rate: 1.45 },
      { cost: 70,  dmg: 23, range: 7.6, rate: 1.65 },
      { cost: 125, dmg: 40, range: 8.6, rate: 1.95 },
    ],
  },
  cannon: {
    name: '대포탑',
    short: '범위 폭발, 지상 전용',
    desc: '포탄이 떨어진 자리에 폭발 피해를 줘요. 무리 지은 적에게 강하지만 공중은 못 맞혀요.',
    kind: 'phys', air: false, ground: true, attack: 'cannon', key: '2',
    levels: [
      { cost: 90,  dmg: 30, range: 7.2, rate: 0.55, splash: 2.3 },
      { cost: 100, dmg: 52, range: 7.8, rate: 0.6,  splash: 2.6 },
      { cost: 175, dmg: 92, range: 8.8, rate: 0.66, splash: 3.1 },
    ],
  },
  frost: {
    name: '서리탑',
    short: '주변 감속, 마법 피해',
    desc: '주기적으로 냉기를 퍼뜨려 범위 안의 모든 적을 느리게 만들어요. 갑옷을 무시해요.',
    kind: 'magic', air: true, ground: true, attack: 'pulse', key: '3',
    levels: [
      { cost: 80,  dmg: 6,  range: 5.4, rate: 0.85, slow: 0.35, slowTime: 1.6 },
      { cost: 90,  dmg: 11, range: 6.0, rate: 0.9,  slow: 0.45, slowTime: 1.8 },
      { cost: 150, dmg: 19, range: 6.6, rate: 1.0,  slow: 0.55, slowTime: 2.0 },
    ],
  },
  arcane: {
    name: '비전탑',
    short: '연쇄 번개, 갑옷 무시',
    desc: '번개가 적 사이를 튕기며 여러 명을 한꺼번에 공격해요. 갑옷을 무시하고 공중도 맞혀요.',
    kind: 'magic', air: true, ground: true, attack: 'chain', key: '4',
    levels: [
      { cost: 120, dmg: 38,  range: 8.0, rate: 0.8,  chains: 2 },
      { cost: 130, dmg: 62,  range: 8.4, rate: 0.85, chains: 3 },
      { cost: 205, dmg: 100, range: 9.2, rate: 0.95, chains: 5 },
    ],
  },
};

export const TOWER_ORDER = ['arrow', 'cannon', 'frost', 'arcane'];
export const SELL_RATE = 0.7;

export const TARGET_MODES = [
  { id: 'first',  label: '선두' },
  { id: 'strong', label: '최대 체력' },
  { id: 'weak',   label: '최소 체력' },
  { id: 'close',  label: '가까운 적' },
];

export const ENEMIES = {
  goblin: { name: '고블린',   hp: 42,  speed: 2.4, armor: 0,    reward: 6,   lives: 1,  size: 0.9 },
  wolf:   { name: '그림자 늑대', hp: 34, speed: 4.1, armor: 0,  reward: 7,   lives: 1,  size: 1.0 },
  golem:  { name: '바위 골렘', hp: 190, speed: 1.35, armor: 0.4, reward: 15, lives: 2,  size: 1.5 },
  bat:    { name: '박쥐',     hp: 48,  speed: 2.3, armor: 0,    reward: 8,   lives: 1,  size: 0.9, flying: true },
  ogre:   { name: '오우거 대장', hp: 900, speed: 1.05, armor: 0.25, reward: 120, lives: 5, size: 2.4, boss: true, slowResist: 0.5 },
  king:   { name: '그림자 왕', hp: 2400, speed: 0.95, armor: 0.3, reward: 300, lives: 12, size: 3.0, boss: true, slowResist: 0.5, summons: true },
};

// Each wave: list of groups. delay = seconds after wave start before group begins.
export const WAVES = [
  [{ type: 'goblin', count: 8, every: 1.1 }],
  [{ type: 'goblin', count: 12, every: 0.85 }],
  [{ type: 'goblin', count: 8, every: 0.9 }, { type: 'wolf', count: 6, every: 0.7, delay: 6 }],
  [{ type: 'wolf', count: 10, every: 0.6 }, { type: 'goblin', count: 10, every: 0.8, delay: 4 }],
  [{ type: 'goblin', count: 10, every: 0.7 }, { type: 'golem', count: 3, every: 2.5, delay: 3 }, { type: 'ogre', count: 1, every: 1, delay: 12 }],
  [{ type: 'bat', count: 8, every: 1.0 }, { type: 'goblin', count: 12, every: 0.6, delay: 3 }],
  [{ type: 'golem', count: 5, every: 2.0 }, { type: 'wolf', count: 12, every: 0.5, delay: 5 }],
  [{ type: 'bat', count: 12, every: 0.8 }, { type: 'wolf', count: 8, every: 0.6, delay: 2 }, { type: 'goblin', count: 14, every: 0.5, delay: 8 }],
  [{ type: 'golem', count: 8, every: 1.6 }, { type: 'bat', count: 10, every: 0.9, delay: 6 }],
  [{ type: 'wolf', count: 14, every: 0.45 }, { type: 'golem', count: 4, every: 2.0, delay: 4 }, { type: 'ogre', count: 2, every: 6, delay: 12 }],
  [{ type: 'goblin', count: 28, every: 0.35 }, { type: 'bat', count: 12, every: 0.7, delay: 4 }],
  [{ type: 'golem', count: 10, every: 1.3 }, { type: 'wolf', count: 18, every: 0.4, delay: 5 }],
  [{ type: 'bat', count: 22, every: 0.5 }, { type: 'golem', count: 7, every: 1.6, delay: 5 }],
  [{ type: 'wolf', count: 20, every: 0.35 }, { type: 'golem', count: 10, every: 1.2, delay: 4 }, { type: 'bat', count: 14, every: 0.6, delay: 9 }, { type: 'ogre', count: 2, every: 5, delay: 14 }],
  [{ type: 'goblin', count: 20, every: 0.4 }, { type: 'bat', count: 12, every: 0.6, delay: 3 }, { type: 'golem', count: 8, every: 1.4, delay: 6 }, { type: 'king', count: 1, every: 1, delay: 16 }],
];

export let HP_LIN = 0.38, HP_QUAD = 0.055;
export function setHpCurve(a, b) { HP_LIN = a; HP_QUAD = b; }
export function hpScale(waveIndex) {
  const w = waveIndex; // 0-based
  return 1 + HP_LIN * w + HP_QUAD * w * w;
}

export const BETWEEN_WAVES = 18; // seconds before the next wave starts on its own
export const METEOR = { cooldown: 45, delay: 0.9, radius: 4.6, dmg: 240 };

// ---------- Land pieces ----------
// Cells are [x, y] offsets; features get sprinkled on when a piece is drawn.
export const PIECE_SHAPES = [
  { id: 'I3', cells: [[0, 0], [1, 0], [2, 0]] },
  { id: 'L3', cells: [[0, 0], [1, 0], [0, 1]] },
  { id: 'I4', cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
  { id: 'L4', cells: [[0, 0], [1, 0], [2, 0], [0, 1]] },
  { id: 'T4', cells: [[0, 0], [1, 0], [2, 0], [1, 1]] },
  { id: 'S4', cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
  { id: 'O4', cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { id: 'P5', cells: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]] },
  { id: 'X5', cells: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]] },
  { id: 'U5', cells: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]] },
  { id: 'L5', cells: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]] },
];

export function makePiece(rand, waveIndex) {
  const big = waveIndex >= 4 ? 0.55 : 0.3;
  const pool = PIECE_SHAPES.filter((s) => (s.cells.length >= 5 ? rand() < big : true));
  const shape = pool[Math.floor(rand() * pool.length)];
  let vein = 0;
  const cells = shape.cells.map(([x, y]) => {
    const k = rand();
    let f = null;
    if (k < 0.14) f = 'forest';
    else if (k < 0.25) f = 'swamp';
    else if (k < 0.33 && shape.cells.length >= 4) f = 'wind';
    else if (k < 0.39 && !vein) { f = 'vein'; vein++; }
    return [x, y, f];
  });
  return { kind: 'piece', id: shape.id, cells };
}

// ---------- Blessing cards ----------
export const CARDS = {
  burn:      { name: '불타는 포탄', tower: 'cannon', max: 1, rare: false, desc: '대포에 맞은 적이 2.5초 동안 불타요 (포탄 피해의 50%).' },
  bigShell:  { name: '대구경 포탄', tower: 'cannon', max: 1, rare: false, desc: '대포 폭발 범위 +35%.' },
  crit:      { name: '치명타 화살', tower: 'arrow', max: 1, rare: false, desc: '화살이 25% 확률로 2.5배 피해를 줘요.' },
  twin:      { name: '쌍발 석궁', tower: 'arrow', max: 1, rare: true, desc: '석궁탑이 다른 적에게 화살을 한 발 더 쏴요.' },
  shards:    { name: '서리 파편', tower: 'frost', max: 1, rare: true, desc: '느려진 적이 죽으면 얼음 파편이 터져 주변에 피해를 줘요.' },
  deepCold:  { name: '깊은 추위', tower: 'frost', max: 1, rare: false, desc: '서리탑 감속 +15%p, 피해 +50%.' },
  chainPlus: { name: '연쇄 증폭', tower: 'arcane', max: 1, rare: false, desc: '번개가 2번 더 튕겨요.' },
  overcharge:{ name: '과충전', tower: 'arcane', max: 1, rare: false, desc: '비전탑 피해 +35%.' },
  training:  { name: '전투 훈련', max: 3, rare: false, desc: '모든 포탑 피해 +12%.' },
  precision: { name: '정밀 조준', max: 2, rare: false, desc: '모든 포탑 사거리 +10%.' },
  meteorMaster: { name: '유성 마스터', max: 1, rare: false, desc: '유성 재사용 시간 -40%, 피해 +30%.' },
  interest:  { name: '하늘 은행', max: 1, rare: false, desc: '웨이브를 막을 때마다 가진 골드의 10%를 이자로 받아요 (최대 60).' },
  shield:    { name: '수정 방패', max: 2, rare: false, desc: '생명 +5 (최대치도 함께 늘어요).' },
  discount:  { name: '장인의 할인', max: 1, rare: false, desc: '포탑 설치와 업그레이드 비용 -15%.' },
  bounty:    { name: '현상금', max: 1, rare: false, desc: '적 처치 골드 +25%.' },
  execute:   { name: '처형', max: 1, rare: true, desc: '포탑 공격을 받은 일반 적의 체력이 12% 아래면 즉시 쓰러져요.' },
  possess:   { name: '숙련된 조종사', max: 1, rare: false, desc: '포탑 탑승 시간 +5초, 재사용 시간 -40%.' },
};

// ---------- Synergies between neighbouring towers ----------
export const SYNERGIES = {
  shatter:   { name: '산산조각', desc: '옆에 서리탑: 느려진 적에게 2배 피해' },
  iceArrow:  { name: '얼음 화살', desc: '옆에 서리탑: 맞은 적이 1초간 25% 느려짐' },
  volley:    { name: '일제 사격', desc: '옆에 석궁탑: 공격 속도 +20%' },
  resonance: { name: '번개 공명', desc: '옆에 비전탑: 연쇄 +1' },
  wall:      { name: '번개 벽', desc: '3칸 안의 비전탑과 번개 벽을 만들어 지나가는 적을 지져요' },
  vein:      { name: '수정 광맥', desc: '광맥 위: 공격력 +30%' },
};

export const POSSESS = { duration: 12, cooldown: 40, dmg: 2.5, rate: 1.5, timeScale: 0.55 };
