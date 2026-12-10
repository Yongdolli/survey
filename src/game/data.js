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
    ],
    branches: {
      a: { id: 'sniper', name: '저격 석궁', desc: '아주 먼 적까지 닿는 강한 한 발. 갑옷을 꿰뚫어요.', cost: 140, dmg: 132, range: 12.5, rate: 0.72, pierce: true },
      b: { id: 'gatling', name: '연발 석궁', desc: '화살을 비처럼 쏟아부어요. 무리 지은 약한 적에게 좋아요.', cost: 130, dmg: 23, range: 8.2, rate: 4.4 },
    },
  },
  cannon: {
    name: '대포탑',
    short: '범위 폭발, 지상 전용',
    desc: '포탄이 떨어진 자리에 폭발 피해를 줘요. 무리 지은 적에게 강하지만 공중은 못 맞혀요.',
    kind: 'phys', air: false, ground: true, attack: 'cannon', key: '2',
    levels: [
      { cost: 90,  dmg: 30, range: 7.2, rate: 0.55, splash: 2.3 },
      { cost: 100, dmg: 52, range: 7.8, rate: 0.6,  splash: 2.6 },
    ],
    branches: {
      a: { id: 'siege', name: '공성포', desc: '먼 곳까지 아주 큰 폭발을 날려요. 느리지만 한 방이 커요.', cost: 190, dmg: 175, range: 10.8, rate: 0.42, splash: 3.8 },
      b: { id: 'cluster', name: '집속포', desc: '포탄이 터지며 작은 폭탄 네 개를 흩뿌려요.', cost: 180, dmg: 74, range: 8.8, rate: 0.7, splash: 2.4, cluster: 4 },
    },
  },
  frost: {
    name: '서리탑',
    short: '주변 감속, 마법 피해',
    desc: '주기적으로 냉기를 퍼뜨려 범위 안의 모든 적을 느리게 만들어요. 갑옷을 무시해요.',
    kind: 'magic', air: true, ground: true, attack: 'pulse', key: '3',
    levels: [
      { cost: 80,  dmg: 6,  range: 5.4, rate: 0.85, slow: 0.35, slowTime: 1.6 },
      { cost: 90,  dmg: 11, range: 6.0, rate: 0.9,  slow: 0.45, slowTime: 1.8 },
    ],
    branches: {
      a: { id: 'freeze', name: '빙결탑', desc: '냉기에 맞은 적이 25% 확률로 1.2초 동안 꽁꽁 얼어요 (보스 제외).', cost: 160, dmg: 22, range: 6.8, rate: 0.95, slow: 0.55, slowTime: 2.0, freeze: 0.25 },
      b: { id: 'blizzard', name: '눈보라탑', desc: '훨씬 넓은 범위에 더 센 냉기를 퍼뜨려요.', cost: 160, dmg: 34, range: 8.6, rate: 1.1, slow: 0.45, slowTime: 1.6 },
    },
  },
  arcane: {
    name: '비전탑',
    short: '연쇄 번개, 갑옷 무시',
    desc: '번개가 적 사이를 튕기며 여러 명을 한꺼번에 공격해요. 갑옷을 무시하고 공중도 맞혀요.',
    kind: 'magic', air: true, ground: true, attack: 'chain', key: '4',
    levels: [
      { cost: 120, dmg: 38,  range: 8.0, rate: 0.8,  chains: 2 },
      { cost: 130, dmg: 62,  range: 8.4, rate: 0.85, chains: 3 },
    ],
    branches: {
      a: { id: 'storm', name: '폭풍탑', desc: '번개가 아홉 번까지 튕겨 적 무리를 휩쓸어요.', cost: 215, dmg: 82, range: 9.6, rate: 1.0, chains: 9 },
      b: { id: 'focus', name: '집중탑', desc: '한 적만 노리는 광선. 같은 적을 계속 맞히면 피해가 최대 3배까지 커져요.', cost: 215, dmg: 150, range: 9.2, rate: 1.15, chains: 0, ramp: true },
    },
  },
};

export const TOWER_ORDER = ['arrow', 'cannon', 'frost', 'arcane'];
export const MAX_LEVEL = 2;

// Stats for a tower level; the top level is one of two branches.
export function tierStats(type, level, branch = 'a') {
  const d = TOWERS[type];
  return level < MAX_LEVEL ? d.levels[level] : d.branches[branch || 'a'];
}
export function tierCost(type, level, branch = 'a') { return tierStats(type, level, branch).cost; }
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
  golem:  { name: '강철 골렘', hp: 190, speed: 1.35, armor: 0.4, reward: 15, lives: 2,  size: 1.5 },
  bat:    { name: '박쥐',     hp: 48,  speed: 2.3, armor: 0,    reward: 8,   lives: 1,  size: 0.9, flying: true },
  ogre:   { name: '약탈자 대장', hp: 900, speed: 1.05, armor: 0.25, reward: 120, lives: 5, size: 2.4, boss: true, slowResist: 0.5 },
  king:   { name: '그림자 왕', hp: 2400, speed: 0.95, armor: 0.3, reward: 300, lives: 10, size: 3.0, boss: true, slowResist: 0.5, summons: true },
  slime:  { name: '슬라임',   hp: 105, speed: 1.9, armor: 0,    reward: 4,   lives: 1,  size: 1.0, split: 'slimelet', desc: '쓰러지면 꼬마 슬라임 둘로 나뉘어요' },
  slimelet: { name: '꼬마 슬라임', hp: 38, speed: 2.7, armor: 0, reward: 2,  lives: 1,  size: 0.6 },
  shaman: { name: '주술사',   hp: 85,  speed: 2.0, armor: 0,    reward: 12,  lives: 1,  size: 1.0, shield: true, desc: '주변 적에게 보호막을 씌워요' },
  healer: { name: '치유사',   hp: 95,  speed: 2.1, armor: 0,    reward: 12,  lives: 1,  size: 1.0, heal: true, desc: '주변 적의 체력을 회복시켜요' },
  saboteur: { name: '방해꾼', hp: 120, speed: 2.6, armor: 0.15, reward: 14,  lives: 1,  size: 1.0, sabotage: true, desc: '가까운 포탑을 잠깐 고장 내요' },
  titan: { name: '바위 거인', hp: 1700, speed: 0.72, armor: 0.45, reward: 260, lives: 10, size: 3.4, boss: true, slowResist: 0.6, stomp: true, desc: '발을 구르면 주변 포탑이 잠깐 멈춰요' },
  overlord: { name: '재앙의 군주', hp: 2600, speed: 0.68, armor: 0.35, reward: 900, lives: 40, size: 3.8, boss: true, slowResist: 0.6, summons: 'elite', overlord: true, desc: '정예 부하를 부르고, 체력이 줄면 분노해서 빨라져요' },
  golden: { name: '황금 고블린', hp: 150, speed: 3.6, armor: 0.2, reward: 110, lives: 0, size: 1.0, golden: true, desc: '잡으면 큰 골드, 놓쳐도 생명은 줄지 않아요' },
};

// Which enemies the special abilities reach and how often.
export const ABILITY = {
  shield: { every: 4.5, radius: 4.2, amount: 0.35, max: 6 },
  heal: { every: 2.2, radius: 3.6, amount: 0.1 },
  sabotage: { every: 5.5, radius: 5.0, time: 3.0 },
  stomp: { every: 7, radius: 5.2, time: 1.6 },
  overlord: { every: 6, radius: 6, amount: 0.3, max: 10 },
};

// Each wave: list of groups. delay = seconds after wave start before group begins.
export const WAVES = [
  [{ type: 'goblin', count: 8, every: 1.1 }],
  [{ type: 'goblin', count: 10, every: 0.9 }, { type: 'slime', count: 3, every: 1.6, delay: 5 }],
  [{ type: 'goblin', count: 8, every: 0.9 }, { type: 'wolf', count: 6, every: 0.7, delay: 6 }],
  [{ type: 'wolf', count: 10, every: 0.6 }, { type: 'slime', count: 5, every: 1.2, delay: 4 }, { type: 'goblin', count: 6, every: 0.8, delay: 8 }],
  [{ type: 'goblin', count: 10, every: 0.7 }, { type: 'golem', count: 3, every: 2.5, delay: 3 }, { type: 'ogre', count: 1, every: 1, delay: 12 }],
  [{ type: 'bat', count: 8, every: 1.0 }, { type: 'goblin', count: 12, every: 0.6, delay: 3 }, { type: 'shaman', count: 2, every: 2.5, delay: 5 }],
  [{ type: 'golem', count: 5, every: 2.0 }, { type: 'healer', count: 2, every: 2.5, delay: 3 }, { type: 'wolf', count: 12, every: 0.5, delay: 5 }],
  [{ type: 'bat', count: 12, every: 0.8 }, { type: 'wolf', count: 8, every: 0.6, delay: 2 }, { type: 'saboteur', count: 3, every: 2, delay: 4 }, { type: 'goblin', count: 14, every: 0.5, delay: 8 }],
  [{ type: 'golem', count: 8, every: 1.6 }, { type: 'shaman', count: 3, every: 2, delay: 2 }, { type: 'bat', count: 10, every: 0.9, delay: 6 }],
  [{ type: 'wolf', count: 14, every: 0.45 }, { type: 'golem', count: 4, every: 2.0, delay: 4 }, { type: 'healer', count: 3, every: 2, delay: 6 }, { type: 'ogre', count: 2, every: 6, delay: 12 }],
  [{ type: 'goblin', count: 24, every: 0.35 }, { type: 'slime', count: 8, every: 0.8, delay: 2 }, { type: 'bat', count: 12, every: 0.7, delay: 4 }],
  [{ type: 'golem', count: 10, every: 1.3 }, { type: 'saboteur', count: 4, every: 1.8, delay: 3 }, { type: 'wolf', count: 18, every: 0.4, delay: 5 }],
  [{ type: 'bat', count: 20, every: 0.5 }, { type: 'shaman', count: 4, every: 1.6, delay: 3 }, { type: 'golem', count: 7, every: 1.6, delay: 5 }, { type: 'healer', count: 3, every: 2, delay: 7 }],
  [{ type: 'wolf', count: 20, every: 0.35 }, { type: 'golem', count: 10, every: 1.2, delay: 4 }, { type: 'saboteur', count: 3, every: 2, delay: 6 }, { type: 'bat', count: 14, every: 0.6, delay: 9 }, { type: 'ogre', count: 2, every: 5, delay: 14 }],
  [{ type: 'goblin', count: 20, every: 0.4 }, { type: 'bat', count: 12, every: 0.6, delay: 3 }, { type: 'golem', count: 8, every: 1.4, delay: 6 }, { type: 'slime', count: 6, every: 1, delay: 8 }, { type: 'shaman', count: 3, every: 2, delay: 10 }, { type: 'king', count: 1, every: 1, delay: 16 }],
];

// Endless mode: waves after the last campaign wave are put together from these.
const ENDLESS_POOL = ['goblin', 'wolf', 'golem', 'bat', 'slime', 'shaman', 'healer', 'saboteur'];
const POOL_COUNT = { goblin: 22, wolf: 18, golem: 8, bat: 14, slime: 8, shaman: 3, healer: 3, saboteur: 3 };
const POOL_EVERY = { goblin: 0.4, wolf: 0.4, golem: 1.3, bat: 0.6, slime: 0.9, shaman: 1.8, healer: 1.8, saboteur: 1.8 };
export function makeWave(index, rand) {
  if (index < WAVES.length) return WAVES[index];
  const n = index - WAVES.length;
  const groups = [];
  const kinds = 3 + Math.min(2, Math.floor(n / 4));
  const pool = [...ENDLESS_POOL];
  for (let k = 0; k < kinds; k++) {
    const type = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    const count = Math.round(POOL_COUNT[type] * (1 + n * 0.06));
    groups.push({ type, count, every: POOL_EVERY[type] * Math.max(0.6, 1 - n * 0.02), delay: k * 3 });
  }
  if (n % 5 === 4) groups.push({ type: n % 10 === 9 ? 'king' : 'ogre', count: 1 + Math.floor(n / 10), every: 5, delay: 14 });
  return groups;
}

// Wave events: some waves come with a twist.
export const EVENTS = {
  storm: { name: '폭풍', desc: '적이 20% 빨라지지만, 비전탑 피해가 30% 늘어나요', icon: 'storm' },
  gold: { name: '황금 고블린', desc: '황금 고블린이 나타나요. 잡으면 큰 골드!', icon: 'goldGoblin' },
  fog: { name: '짙은 안개', desc: '포탑 사거리가 20% 줄지만, 처치 골드가 25% 늘어나요', icon: 'fog' },
};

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
  interest:  { name: '하늘 은행', max: 1, rare: false, desc: '라운드를 막을 때마다 가진 골드의 10%를 이자로 받아요 (최대 60).' },
  shield:    { name: '수정 방패', max: 2, rare: false, desc: '생명 +5 (최대치도 함께 늘어요).' },
  discount:  { name: '장인의 할인', max: 1, rare: false, desc: '포탑 설치와 업그레이드 비용 -15%.' },
  bounty:    { name: '현상금', max: 1, rare: false, desc: '적 처치 골드 +25%.' },
  execute:   { name: '처형', max: 1, rare: true, desc: '포탑 공격을 받은 일반 적의 체력이 12% 아래면 즉시 쓰러져요.' },
  possess:   { name: '숙련된 조종사', max: 1, rare: false, desc: '포탑 탑승 시간 +5초, 재사용 시간 -40%.' },
  thunderMeteor: { name: '천둥 유성', max: 1, rare: true, locked: 'meteor10', desc: '유성 피해 +50%, 맞은 적이 2초 동안 멈춰요.' },
  midas:     { name: '미다스의 손', max: 1, rare: true, locked: 'golden', desc: '처치 골드 +10%, 라운드 보너스 +50%.' },
  ace:       { name: '하늘의 에이스', max: 1, rare: true, locked: 'pilot', desc: '탑승 중 피해가 2.5배에서 3.5배로, 특수기를 두 번 쓸 수 있어요.' },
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

// One special move per ride.
export const SPECIALS = {
  arrow: { name: '관통 화살', desc: '조준한 방향의 적을 한 줄로 모두 꿰뚫어요' },
  cannon: { name: '거대 포탄', desc: '두 배 넓은 범위에 다섯 배 피해' },
  frost: { name: '절대 영도', desc: '탑 주변의 적을 2.5초 동안 얼려요' },
  arcane: { name: '천벌', desc: '하늘에서 번개 여덟 줄기가 떨어져요' },
};

// Game modes
export const MODES = {
  stage: { name: '모험', desc: '섬을 하나씩 되찾으며 나아가요' },
  endless: { name: '무한', desc: '끝없이 몰려오는 적을 몇 라운드까지 버틸까요' },
  daily: { name: '오늘의 도전', desc: '오늘 하루 모두가 같은 섬, 같은 보상으로 겨뤄요' },
};
