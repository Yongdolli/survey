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
  // poison puffs that linger on the floor
  shroom: { name: '독포자 버섯', proc: 'shroom', tint: '#b06bff', height: 0.95, r: 0.38, hp: 260, speed: 1.0, ai: 'spore', contact: 45, xp: 13, cost: 2.6, cd: 3.8, bullet: 34 },
  // fast, zig-zags and leaves sticky webs that slow you
  spider: { name: '동굴 거미', proc: 'spider', tint: '#6a4a8a', height: 0.55, r: 0.36, hp: 150, speed: 3.0, ai: 'weaver', contact: 40, xp: 10, cost: 2, cd: 2.4 },
  // flies at you and blows up after a short fuse
  wisp: { name: '불꽃 정령', proc: 'wisp', tint: '#ff8a3d', height: 0.7, r: 0.3, hp: 90, speed: 3.3, ai: 'kamikaze', fly: true, contact: 0, xp: 8, cost: 1.6, bullet: 120 },
  // stabs forward in a short, fast lunge
  lancer: { name: '협곡 창병', model: 'character-male-e', right: 'weapon-spear', tint: '#ffe0c0', height: 1.4, r: 0.36, hp: 300, speed: 1.75, ai: 'lunge', contact: 75, xp: 15, cost: 3.2, cd: 2.4 },
  // blocks arrows from the front; hit it from the side or with a focus shot
  guard: { name: '방패병', model: 'character-male-g', left: 'shield-round', tint: '#d6dcff', height: 1.45, r: 0.42, hp: 420, speed: 1.25, ai: 'guard', contact: 60, xp: 18, cost: 3.6, shield: true },
  // heals nearby monsters; take it out first
  healer: { name: '치유 사제', model: 'character-female-c', tint: '#ffffff', height: 1.35, r: 0.36, hp: 260, speed: 1.3, ai: 'healer', contact: 35, xp: 16, cost: 3.2, cd: 3.6 },
  // aims a long red line, then one very fast shot
  sniper: { name: '저격수', model: 'character-female-f', right: 'weapon-shooter', tint: '#ffffff', height: 1.35, r: 0.36, hp: 200, speed: 1.4, ai: 'sniper', contact: 35, xp: 16, cost: 3.4, cd: 3.8, bullet: 115 },
  // fades out, reappears beside you and fires a fan
  ghost: { name: '떠도는 유령', proc: 'ghost', tint: '#bfe6ff', height: 1.0, r: 0.34, hp: 210, speed: 2.0, ai: 'phase', fly: true, contact: 40, xp: 15, cost: 3, cd: 4.2, bullet: 62 },
  // ---- part two: the upper tower
  // slow, heavy, and bursts into crystal shards when it breaks
  golemite: { name: '수정 골렘', model: 'character-robot', tint: '#c9a0ff', height: 1.75, r: 0.5, hp: 720, speed: 1.05, ai: 'chase', contact: 85, xp: 24, cost: 4.6, bullet: 58, deathRing: 10 },
  // a floating crystal that aims a thin beam, then fires it
  prism: { name: '프리즘 수정', proc: 'prism', tint: '#e0b8ff', height: 1.0, r: 0.38, hp: 340, speed: 0.7, ai: 'beam', fly: true, contact: 30, xp: 18, cost: 3.6, cd: 4.2, bullet: 80 },
  // darts around like a bat and throws fireballs
  imp: { name: '화염 임프', proc: 'imp', tint: '#ff5a3a', height: 0.75, r: 0.32, hp: 160, speed: 2.9, ai: 'imp', fly: true, contact: 45, xp: 11, cost: 2.2, cd: 2.6, bullet: 62 },
  // crawls toward you and leaves burning lava behind
  magma: { name: '용암 달팽이', proc: 'magma', tint: '#ff7a2a', height: 0.8, r: 0.46, hp: 520, speed: 1.15, ai: 'trail', contact: 70, xp: 18, cost: 3.6, cd: 0.55, bullet: 60 },
  // keeps its distance and fires slow rings of stars
  seraph: { name: '별빛 수호자', model: 'character-female-a', tint: '#fff0b8', height: 1.45, r: 0.38, hp: 380, speed: 1.6, ai: 'seraph', contact: 40, xp: 20, cost: 4, cd: 3.2, bullet: 66 },
};

// Elite monsters roll one or two of these.
export const AFFIXES = {
  swift: { name: '신속', color: '#4fe0ff' },
  explosive: { name: '폭발', color: '#ff7a2f' },
  barrier: { name: '보호막', color: '#7fb8ff' },
  split: { name: '분열', color: '#8de04a' },
  frenzy: { name: '광폭', color: '#ff3b5c' },
  frost: { name: '냉기', color: '#bfefff' },
  vampire: { name: '흡혈', color: '#d0306a' },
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
  queen: {
    name: '수정 여왕', title: '거울 동굴의 지배자', model: 'character-female-a', tint: '#d6a8ff', height: 4.4, r: 1.2, hp: 12000,
    speed: 1.2, contact: 120, xp: 300, patterns: ['shards', 'spiral', 'summon', 'blink', 'shards', 'laser'], minion: 'prism', crown: '#e0b8ff',
  },
  titan: {
    name: '용암 거신', title: '화산의 심장', model: 'character-robot', tint: '#ff8a5a', height: 5.4, r: 1.55, hp: 21000,
    speed: 1.0, contact: 150, xp: 400, patterns: ['meteor', 'slam', 'gapring', 'charge', 'summon', 'meteor', 'ring'], minion: 'imp', phase2: true,
  },
  sovereign: {
    name: '별의 군주', title: '탑 꼭대기의 왕', model: 'character-knight', tint: '#ffd76a', height: 5.8, r: 1.45, hp: 38000,
    speed: 1.25, contact: 160, xp: 500, patterns: ['gapring', 'pull', 'shards', 'blink', 'laser', 'summon', 'meteor', 'wave'], minion: 'seraph', phase2: true, phase3: true,
  },
};

// A run climbs three chapters of ten rooms. Room 5 is an elite fight, room 10 the boss.
export const CHAPTERS = [
  { name: '초록 숲', tile: 'tile', tileAlt: 'tile-dirt', props: ['detail-tree', 'detail-tree-large', 'detail-rocks'], prop2: 'detail-rocks',
    pool: ['sprout', 'bat', 'slime', 'spider', 'archer', 'shroom', 'turret'], boss: 'golem', sky: ['#8ed8ff', '#e9fbff'], fog: '#cfefff', light: '#fff4dc', mat: 'td',
    water: '#43b8f0', ground: '#7cc46a', hpMul: 1, dmgMul: 1, amb: 0 },
  { name: '노을 협곡', tile: 'tile', tileAlt: 'tile-dirt', props: ['detail-rocks', 'detail-tree', 'detail-crystal'], prop2: 'detail-rocks',
    pool: ['sprout', 'wisp', 'archer', 'lancer', 'bomber', 'shroom', 'guard', 'healer', 'knight', 'spider', 'turret'], boss: 'raider', sky: ['#ff9e7a', '#ffe0b8'], fog: '#ffd2b0', light: '#ffc28a', mat: 'autumn', floorMat: 'sand',
    water: '#3aa0d8', ground: '#d9b07a', hpMul: 2.1, dmgMul: 1.45, amb: 1 },
  { name: '서리 성채', tile: 'snow-tile', tileAlt: 'snow-tile-dirt', props: ['snow-detail-crystal', 'snow-detail-tree-large', 'snow-detail-rocks'], prop2: 'snow-detail-rocks',
    pool: ['bat', 'ghost', 'wisp', 'sniper', 'lancer', 'guard', 'caster', 'healer', 'knight', 'bomber', 'archer', 'turret', 'slime'], boss: 'starknight', sky: ['#3c3f8f', '#8fa0e0'], fog: '#7d8ad0', light: '#cfd8ff', mat: 'td',
    water: '#5ad0ff', ground: '#5d6aa0', hpMul: 3.6, dmgMul: 2.0, night: true, amb: 2, exposure: 0.82 },
  // ---- part two
  { name: '수정 동굴', tile: 'tile', tileAlt: 'tile', props: ['detail-crystal', 'detail-rocks', 'detail-crystal', 'detail-tree-large'], prop2: 'detail-rocks',
    pool: ['bat', 'spider', 'prism', 'golemite', 'shroom', 'ghost', 'sniper', 'guard', 'caster', 'slime', 'healer'], boss: 'queen', sky: ['#1e1240', '#6a46b8'], fog: '#4a3484', light: '#e6d0ff', mat: 'crystal',
    water: '#c47aff', waterGlow: '#8a3aff', ground: '#3a2a60', hpMul: 1.7, dmgMul: 1.35, night: true, amb: 3, hemi: ['#c8a8ff', '#2a1850'], crystal: true },
  { name: '용암 화산', tile: 'tile', tileAlt: 'tile', props: ['detail-rocks', 'detail-rocks', 'detail-tree', 'detail-crystal'], prop2: 'detail-rocks',
    pool: ['imp', 'wisp', 'magma', 'bomber', 'lancer', 'golemite', 'knight', 'archer', 'turret', 'guard', 'shroom'], boss: 'titan', sky: ['#2a0c0c', '#e0502a'], fog: '#6a2418', light: '#ffb07a', mat: 'basalt',
    water: '#ff5a1a', waterGlow: '#ff3a00', lava: true, ground: '#2c1c1a', hpMul: 3.3, dmgMul: 1.95, night: true, amb: 4, hemi: ['#ffb08a', '#3a1008'] },
  { name: '별의 정원', tile: 'tile', tileAlt: 'tile', props: ['detail-tree-large', 'detail-crystal', 'detail-tree', 'detail-rocks'], prop2: 'detail-rocks',
    pool: ['seraph', 'ghost', 'imp', 'prism', 'sniper', 'knight', 'caster', 'healer', 'guard', 'golemite', 'lancer', 'magma'], boss: 'sovereign', sky: ['#070a26', '#3048a0'], fog: '#202a64', light: '#fff0c8', mat: 'celestial',
    water: '#7fe8ff', waterGlow: '#3ab8ff', ground: '#1a2250', hpMul: 5.4, dmgMul: 2.6, night: true, amb: 5, hemi: ['#a8c0ff', '#1a1a48'], stars: true },
];

// A run climbs one route of chapters. The endless tower loops all six and keeps getting harder.
export const MODES = {
  act1: { name: '1부 · 하늘탑', sub: '숲에서 서리 성채까지', route: [0, 1, 2], color: '#19b8ff' },
  act2: { name: '2부 · 별의 상층', sub: '수정 동굴에서 별의 정원까지', route: [3, 4, 5], color: '#b46bff', need: 'act1' },
  endless: { name: '무한의 탑', sub: '끝없이 올라가는 도전', route: null, color: '#ff8a3d', need: 'act1' },
};

export const ROOMS_PER_CHAPTER = 10;

// What a door can lead to.
export const ROOM_TYPES = {
  fight: { name: '전투', color: '#ff6b6b', desc: '적을 모두 물리쳐요' },
  elite: { name: '정예', color: '#b46bff', desc: '강한 적. 이기면 스킬 하나 더' },
  treasure: { name: '보물', color: '#ffc54d', desc: '상자에서 스킬 고르기' },
  spring: { name: '샘', color: '#4fe0c0', desc: '체력 회복' },
  shop: { name: '상점', color: '#4fa8ff', desc: '골드로 스킬 사기' },
  horde: { name: '대군', color: '#ff8a3d', desc: '세 번 몰려오는 대군. 버티면 큰 보상' },
  boss: { name: '보스', color: '#ff3b5c', desc: '이 층의 주인' },
};

// Hero choices. Each changes how you play a little.
export const HEROES = [
  { id: 'ria', name: '리아', role: '바람 궁수', model: 'character-female-b', weapon: 'weapon-bow', anim: 'holding-both-shoot',
    desc: '균형 잡힌 궁수. 구르기를 하나 더 가지고 시작해요.', cost: 0, color: '#4fe0a0', shot: 'arrow', speed: 16,
    ult: { name: '폭풍 화살비', desc: '3초 동안 적들 머리 위로 화살비가 쏟아져요' },
    base: { hp: 600, atk: 60, aps: 1.55, speed: 4.3 }, perk: (s) => { s.dashMax++; } },
  { id: 'nova', name: '노바', role: '별빛 마법사', model: 'character-female-e', weapon: null, anim: 'interact-right', orb: '#9f8bff',
    desc: '마법 구슬은 느리지만 터질 때 주변도 다쳐요. 원소 스킬이 더 세요.', cost: 900, color: '#9f8bff', shot: 'orb', speed: 10,
    ult: { name: '초신성', desc: '주변을 크게 폭발시키고 적을 모두 얼려요' },
    base: { hp: 520, atk: 72, aps: 1.3, speed: 4.1 }, perk: (s) => { s.splash = 0.45; s.elemMul = 1.4; } },
  { id: 'kai', name: '카이', role: '폭풍 창술사', model: 'character-male-e', weapon: 'weapon-spear', anim: 'attack-melee-right',
    desc: '무거운 창을 던져요. 느리지만 세게, 적 둘을 꿰뚫고 멀리 밀쳐요.', cost: 1300, color: '#4fa8ff', shot: 'spear', speed: 14,
    ult: { name: '천둥 창', desc: '번개를 두른 거대한 창 세 자루가 모든 적을 꿰뚫어요' },
    base: { hp: 640, atk: 90, aps: 0.85, speed: 4.2 }, perk: (s) => { s.pierce += 2; s.knock += 0.25; s.arrowSize += 0.2; } },
  { id: 'rex', name: '렉스', role: '은빛 총잡이', model: 'character-soldier', weapon: 'weapon-shooter', anim: 'holding-right-shoot',
    desc: '아주 빠르게 쏘고, 처음부터 움직이며 쏠 수 있어요. 한 발은 약해요.', cost: 1800, color: '#ffb52e', shot: 'bullet', speed: 19,
    ult: { name: '탄막 난사', desc: '4초 동안 세 배 빠르게, 달리면서도 마음껏 쏴요' },
    base: { hp: 680, atk: 34, aps: 3.4, speed: 4.4 }, perk: (s) => { s.runShot = 0.35; s.crit += 0.05; } },
  { id: 'mira', name: '미라', role: '정령 소환사', model: 'character-female-c', weapon: null, anim: 'interact-right', orb: '#5affc8',
    desc: '정령 둘을 데리고 시작하고, 정령이 훨씬 세요. 직접 쏘는 공격은 약해요.', cost: 2400, color: '#5affc8', shot: 'orb', speed: 12,
    ult: { name: '정령 군단', desc: '8초 동안 정령 넷을 더 불러 함께 싸워요' },
    base: { hp: 580, atk: 52, aps: 1.4, speed: 4.25 }, perk: (s) => { s.pets += 2; s.petMul = 2.1; } },
  { id: 'luna', name: '루나', role: '달빛 사냥꾼', model: 'character-female-f', weapon: null, anim: 'interact-right', orb: '#ffe9a0',
    desc: '던진 초승달 칼날이 되돌아오며 한 번 더 베어요. 발이 가장 빨라요.', cost: 3000, color: '#ffd54a', shot: 'moon', speed: 13,
    ult: { name: '월식', desc: '6초 동안 모든 적이 받는 피해 +60%, 사방으로 칼날 16개' },
    base: { hp: 580, atk: 56, aps: 1.3, speed: 4.6 }, perk: (s) => { s.crit += 0.05; } },
];

// Permanent upgrades bought with coins between runs.
export const TALENTS = [
  { id: 'power', name: '공격 단련', desc: '공격력 +6%', max: 10, cost: (l) => 60 + l * 45 },
  { id: 'vital', name: '생명력', desc: '최대 체력 +8%', max: 10, cost: (l) => 60 + l * 45 },
  { id: 'luck', name: '행운', desc: '희귀·영웅 스킬이 더 자주', max: 5, cost: (l) => 120 + l * 90 },
  { id: 'reroll', name: '다시 뽑기', desc: '판마다 스킬 다시 뽑기 +1', max: 3, cost: (l) => 150 + l * 150 },
  { id: 'start', name: '출발 선물', desc: '시작할 때 스킬 하나 고르기', max: 1, cost: () => 400 },
  { id: 'revive', name: '두 번째 기회', desc: '판마다 한 번 되살아나기', max: 1, cost: () => 900 },
  { id: 'ult', name: '필살의 기운', desc: '필살기가 15% 빨리 차요', max: 4, cost: (l) => 100 + l * 80 },
  { id: 'greed', name: '보물 사냥', desc: '골드 +10%', max: 5, cost: (l) => 80 + l * 60 },
];
