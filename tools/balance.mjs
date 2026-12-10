// Headless balance check: a simple greedy bot plays every difficulty.
// Usage: node tools/balance.mjs [runs]
import { Game } from '../src/game/sim.js';
import { TOWERS, TOWER_ORDER, setHpCurve } from '../src/game/data.js';
if (process.env.HP) setHpCurve(...process.env.HP.split(',').map(Number));
import { MAP, GRID_W, GRID_H, tileToWorld } from '../src/game/map.js';

const samples = [];
for (let d = 0; d < MAP.ground.length; d += 0.5) samples.push({ ...MAP.ground.sample(d) });

function coverage(c, r, range) {
  const { x, z } = tileToWorld(c, r);
  let n = 0;
  for (const s of samples) if ((s.x - x) ** 2 + (s.z - z) ** 2 <= range * range) n++;
  return n;
}

function power(type, lv) {
  const s = TOWERS[type].levels[lv];
  let p = s.dmg * s.rate;
  if (s.splash) p *= 2.0;
  if (s.chains) p *= 1 + s.chains * 0.55;
  if (s.slow) p *= 3.2;
  return p;
}

function play(diff, skill) {
  const g = new Game(diff);
  let timer = 0;
  const counts = {};
  while (g.state === 'playing' && g.time < 3000) {
    timer -= 0.25;
    if (timer <= 0) {
      timer = 0.5;
      // Pick the best value action.
      let best = null;
      for (const type of TOWER_ORDER) {
        const cost = TOWERS[type].levels[0].cost;
        if (cost > g.gold) continue;
        const diversity = 1 / (1 + (counts[type] || 0) * 0.35);
        for (let r = 0; r < GRID_H; r++) for (let c = 0; c < GRID_W; c++) {
          if (!g.canPlace(c, r)) continue;
          const v = coverage(c, r, TOWERS[type].levels[0].range) * power(type, 0) * diversity / cost;
          if (!best || v > best.v) best = { v, act: () => { g.build(type, c, r); counts[type] = (counts[type] || 0) + 1; } };
        }
      }
      for (const t of g.towers) {
        const cost = g.upgradeCost(t);
        if (cost == null || cost > g.gold) continue;
        const s1 = TOWERS[t.type].levels[t.level + 1];
        const v = coverage(t.c, t.r, s1.range) * (power(t.type, t.level + 1) - power(t.type, t.level)) / cost * 1.1;
        if (!best || v > best.v) best = { v, act: () => g.upgrade(t) };
      }
      // A weaker bot sometimes hesitates (spends later).
      if (best && Math.random() < skill) best.act();
      if (g.waveIndex < 0 && g.towers.length >= 1 && g.time > 4) g.startNextWave();
      // Meteor at the densest enemy cluster.
      if (g.meteorCd <= 0 && g.enemies.length > 6) {
        const e = g.enemies[Math.floor(g.enemies.length / 2)];
        g.castMeteor(e.pos.x, e.pos.z);
      }
    }
    g.update(0.25);
    g.events.length = 0;
  }
  return { state: g.state, wave: g.waveIndex + 1, lives: g.lives, towers: g.towers.length, gold: g.gold, time: Math.round(g.time) };
}

const runs = Number(process.argv[2] || 6);
for (const diff of ['easy', 'normal', 'hard']) {
  for (const skill of [1, 0.5]) {
    const res = [];
    for (let i = 0; i < runs; i++) res.push(play(diff, skill));
    const wins = res.filter((r) => r.state === 'won').length;
    const avgWave = (res.reduce((a, r) => a + r.wave, 0) / runs).toFixed(1);
    const avgLives = (res.filter((r) => r.state === 'won').reduce((a, r) => a + r.lives, 0) / Math.max(1, wins)).toFixed(1);
    console.log(`${diff.padEnd(6)} skill=${skill}  wins ${wins}/${runs}  avgWave ${avgWave}  livesLeft(won) ${avgLives}  e.g. ${JSON.stringify(res[0])}`);
  }
}
