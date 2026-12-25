// Stages: twelve islands in three regions, each harder and longer than the last.
// Waves are built from the stage's enemy pool with a fixed seed, so a stage plays the same every time.
import { ENEMIES } from './data.js';
import { MAP_ORDER } from './map.js';
import { rng } from './map.js';

export const REGIONS = {
  grass: { name: '초록 들판', sub: '1~4 스테이지', color: '#35b065' },
  autumn: { name: '단풍 협곡', sub: '5~8 스테이지', color: '#e2733a' },
  snow: { name: '서리 고원', sub: '9~12 스테이지', color: '#5aa9e6' },
};

// Rounds grow by one per stage and stop at 15, so a run never drags past about fifteen minutes.
export const MAX_ROUNDS = 15;
const ROUNDS = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 15];

// pool: enemies that can turn up; boss: the last round's guest; mid: a mid-run boss.
const DEFS = [
  { region: 'grass', pool: ['goblin', 'wolf', 'slime'], boss: ['ogre'], gold: 190, lives: 20 },
  { region: 'grass', pool: ['goblin', 'wolf', 'slime', 'bat'], boss: ['ogre'], gold: 230, lives: 20 },
  { region: 'grass', pool: ['goblin', 'wolf', 'slime', 'bat', 'golem'], boss: ['ogre'], gold: 200, lives: 20 },
  { region: 'grass', pool: ['goblin', 'wolf', 'slime', 'bat', 'golem', 'shaman'], boss: ['titan'], gold: 210, lives: 20 },
  { region: 'autumn', pool: ['goblin', 'wolf', 'slime', 'bat', 'golem', 'shaman', 'healer'], boss: ['ogre', 'ogre'], mid: 'ogre', gold: 220, lives: 20 },
  { region: 'autumn', pool: ['goblin', 'wolf', 'slime', 'bat', 'golem', 'shaman', 'healer', 'saboteur'], boss: ['king'], mid: 'ogre', gold: 230, lives: 20 },
  { region: 'autumn', pool: ['goblin', 'wolf', 'slime', 'bat', 'golem', 'shaman', 'healer', 'saboteur', 'charger'], boss: ['skyfort'], mid: 'ogre', ease: 0.95, gold: 260, lives: 20 },
  { region: 'autumn', pool: ['goblin', 'wolf', 'slime', 'bat', 'golem', 'shaman', 'healer', 'saboteur', 'charger', 'carrier'], boss: ['king', 'titan'], mid: 'titan', gold: 250, lives: 20 },
  { region: 'snow', pool: ['goblin', 'wolf', 'slime', 'bat', 'golem', 'shaman', 'healer', 'saboteur', 'charger', 'carrier', 'phantom'], boss: ['titan', 'titan'], mid: 'ogre', gold: 260, lives: 20 },
  { region: 'snow', pool: ['goblin', 'wolf', 'slime', 'bat', 'golem', 'shaman', 'healer', 'saboteur', 'charger', 'carrier', 'phantom'], boss: ['king', 'skyfort'], mid: 'titan', gold: 270, lives: 20 },
  { region: 'snow', pool: ['goblin', 'wolf', 'slime', 'bat', 'golem', 'shaman', 'healer', 'saboteur', 'charger', 'carrier', 'phantom'], boss: ['titan', 'king', 'titan'], mid: 'titan', ease: 0.92, gold: 320, lives: 20 },
  { region: 'snow', pool: ['goblin', 'wolf', 'slime', 'bat', 'golem', 'shaman', 'healer', 'saboteur', 'charger', 'carrier', 'phantom'], boss: ['overlord'], mid: 'skyfort', gold: 300, lives: 20 },
];

export const STAGES = DEFS.map((d, i) => ({
  ...d,
  n: i + 1,
  map: MAP_ORDER[i],
  rounds: ROUNDS[i],
  // Enemy health grows with the stage on top of the usual growth from round to round.
  hp: (1 + 0.045 * i) * (d.ease || 1),
  // Chance that an ordinary enemy turns up as an elite.
  elite: i < 2 ? 0 : 0.02 + 0.012 * (i - 2),
  // The enemy the stage introduces, shown on the stage card.
  fresh: i === 0 ? 'goblin' : d.pool.find((t) => !(DEFS[i - 1].pool.includes(t))) || null,
}));

// The nightmare version: tougher enemies, more elites, fewer lives and one rule per stage.
export const HARD = { hp: 1.15, elite: 0.07, lives: 12, gold: 40 };
const HARD_RULES = ['gale', 'frugal', 'ward', 'horde', 'thin', 'twin', 'gale', 'ward', 'horde', 'frugal', 'thin', 'twin'];
export function ruleOf(n) { return HARD_RULES[(n - 1) % HARD_RULES.length]; }

export const STAGE_COUNT = STAGES.length;
export function stageOf(n) { return STAGES[Math.max(0, Math.min(STAGES.length - 1, n - 1))]; }

// How dangerous each enemy is, for splitting a wave's budget.
const THREAT = { charger: 2.8, phantom: 2.6, carrier: 6, goblin: 1, wolf: 1, slime: 2.3, bat: 2, golem: 4.6, shaman: 3.2, healer: 3.2, saboteur: 3.4 };
const SUPPORT = new Set(['shaman', 'healer', 'saboteur']);
const EVERY = { charger: 1.2, phantom: 1.1, carrier: 3, goblin: 0.75, wolf: 0.55, slime: 1.15, bat: 0.85, golem: 1.9, shaman: 2.2, healer: 2.2, saboteur: 2.0 };

// Waves for one stage. Each wave is a list of { type, count, every, delay }.
// A wave mixes swarm enemies, sometimes a heavy one, and from round three a few support enemies.
const FODDER = ['goblin', 'wolf', 'slime', 'bat', 'charger', 'phantom'];
export function stageWaves(n, rule = null) {
  const st = stageOf(n);
  const rand = rng(n * 7717 + 13);
  const pick = (list) => list.splice(Math.floor(rand() * list.length), 1)[0];
  const waves = [];
  for (let r = 0; r < st.rounds; r++) {
    const last = r === st.rounds - 1;
    let budget = (7 + 3.6 * r + 0.32 * r * r) * (1 + 0.03 * (n - 1)) * (last ? 0.7 : 1);
    const fodder = FODDER.filter((t) => st.pool.includes(t));
    const supports = st.pool.filter((t) => SUPPORT.has(t));
    const types = [];
    // A newly met enemy shows up in the second round, so the player sees it before it mixes in.
    const fresh = r === 1 && st.fresh && st.fresh !== 'goblin' ? st.fresh : null;
    if (fresh) types.push(fresh);
    if (r === 0) types.push('goblin');
    const fodderKinds = 1 + (r >= 3 ? 1 : 0) + (r >= 8 ? 1 : 0);
    const pool = fodder.filter((t) => !types.includes(t));
    while (types.filter((t) => FODDER.includes(t)).length < fodderKinds && pool.length) types.push(pick(pool));
    if (st.pool.includes('golem') && r >= 2 && !types.includes('golem') && rand() < 0.45 + r * 0.04) types.push('golem');
    const supportKinds = r < 2 ? 0 : r < 6 ? 1 : 2;
    const sp = supports.filter((t) => !types.includes(t));
    while (types.filter((t) => SUPPORT.has(t)).length < supportKinds && sp.length) types.push(pick(sp));

    const groups = [];
    // Support enemies come in small numbers and are paid for first.
    for (const type of types.filter((t) => SUPPORT.has(t))) {
      const count = Math.min(3, 1 + Math.floor(r / 4));
      budget -= count * THREAT[type] * 0.6;
      groups.push({ type, count });
    }
    if (types.includes('golem')) {
      const count = Math.max(1, Math.round((budget * 0.28) / THREAT.golem));
      budget -= count * THREAT.golem;
      groups.push({ type: 'golem', count });
    }
    if (st.pool.includes('carrier') && r >= 3 && (r === 3 || rand() < 0.35)) {
      const count = 1 + Math.floor(r / 6);
      budget -= count * THREAT.carrier * 0.7;
      groups.push({ type: 'carrier', count });
    }
    const swarm = types.filter((t) => !SUPPORT.has(t) && t !== 'golem' && t !== 'carrier');
    const weights = swarm.map((_, i) => (i === 0 ? 1.3 : 1));
    const wsum = weights.reduce((a, b) => a + b, 0) || 1;
    swarm.forEach((type, i) => groups.unshift({ type, count: Math.max(2, Math.round((Math.max(4, budget) * weights[i]) / wsum / THREAT[type])) }));
    groups.forEach((g, i) => { g.every = EVERY[g.type] * Math.max(0.55, 1 - r * 0.03); g.delay = i * 3.2; });
    if (st.mid && r === Math.floor(st.rounds / 2)) groups.push({ type: st.mid, count: 1, every: 1, delay: 10, hpMul: 0.65 });
    if (rule === 'horde') for (const g of groups) if (!ENEMIES[g.type].boss) g.count = Math.ceil(g.count * 1.2);
    const guests = rule === 'twin' ? [...st.boss, st.boss[st.boss.length - 1] === 'overlord' ? 'king' : st.boss[0]] : st.boss;
    if (last) guests.forEach((type, i) => groups.push({ type, count: 1, every: 1, delay: 12 + i * 7 }));
    waves.push(groups);
  }
  return waves;
}

// Elite traits: an elite has three times the health, gives three times the gold and gets one of these.
export const ELITE = { hp: 3, reward: 3, lives: 2, size: 1.25 };
export const TRAITS = {
  armored: { name: '강철', desc: '갑옷 +30%' },
  swift: { name: '질풍', desc: '35% 더 빨라요' },
  regen: { name: '재생', desc: '초당 체력 2% 회복' },
  giant: { name: '거대', desc: '체력이 더 많고 더 커요' },
};
export const TRAIT_IDS = Object.keys(TRAITS);

// Coins and gems a stage pays out.
export function stageReward(n, stars, firstClear, newStars, hard = false) {
  const coins = Math.round(((70 + 22 * n) * (firstClear ? 1.5 : 1) + stars * 12) * (hard ? 1.7 : 1));
  const gems = (firstClear ? (hard ? 90 : 60) + 10 * n : 0) + newStars * (hard ? 25 : 20);
  return { coins, gems };
}

