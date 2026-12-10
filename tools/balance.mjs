// Headless balance check: a greedy bot plays every difficulty.
// It drafts cards, places land pieces, and builds towers that lengthen the route.
// Usage: node tools/balance.mjs [runs]   (HP=a,b to try another HP curve)
import { Game } from '../src/game/sim.js';
import { TOWER_ORDER, setHpCurve, tierStats } from '../src/game/data.js';
import { GRID_W, GRID_H, tileToWorld } from '../src/game/map.js';

if (process.env.HP) setHpCurve(...process.env.HP.split(',').map(Number));

const PRIORITY = ['training', 'chainPlus', 'overcharge', 'twin', 'shards', 'deepCold', 'bigShell', 'crit', 'precision', 'burn', 'execute', 'interest', 'bounty', 'discount', 'shield', 'meteorMaster', 'possess'];

function coverage(g, c, r, range) {
  const { x, z } = tileToWorld(c, r);
  let n = 0;
  for (const p of g.board.route) {
    const w = tileToWorld(p.c, p.r);
    if ((w.x - x) ** 2 + (w.z - z) ** 2 <= range * range) n++;
  }
  return n;
}

function power(type, lv, br = 'a') {
  const s = tierStats(type, lv, br);
  let p = s.dmg * s.rate;
  if (s.cluster) p *= 1.8;
  if (s.ramp) p *= 1.6;
  if (s.pierce) p *= 1.2;
  if (s.splash) p *= 2.0;
  if (s.chains) p *= 1 + s.chains * 0.55;
  if (s.slow) p *= 3.2;
  return p;
}

function draft(g) {
  const opts = g.draft.options;
  let pick = -1;
  if (g.waveIndex % 2 === 0 || !opts.some((o) => o.kind === 'card')) {
    let best = 0;
    opts.forEach((o, i) => { if (o.kind === 'piece' && o.cells.length > best) { best = o.cells.length; pick = i; } });
  }
  if (pick < 0) {
    let rank = 99;
    opts.forEach((o, i) => { if (o.kind === 'card' && PRIORITY.indexOf(o.id) < rank) { rank = PRIORITY.indexOf(o.id); pick = i; } });
  }
  if (pick < 0) pick = 0;
  g.choose(pick);
}

function placePieces(g) {
  while (g.pieces.length) {
    const p = g.pieces[0];
    let best = null;
    for (let r = 0; r < GRID_H; r++) for (let c = 0; c < GRID_W; c++) for (let rot = 0; rot < 4; rot++) {
      if (!g.board.canPlacePiece(p, c, r, rot)) continue;
      const cells = g.board.pieceCells(p, c, r, rot);
      // Prefer spots near the middle of the board, hugging existing land.
      let score = 0;
      for (const q of cells) {
        score -= Math.abs(q.r - 6) * 0.4;
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g.board.isLand(q.c + dc, q.r + dr)) score += 1;
      }
      if (!best || score > best.score) best = { score, c, r, rot };
    }
    if (!best) { g.pieces.shift(); continue; }
    g.placePiece(0, best.c, best.r, best.rot);
  }
}

function play(diff, skill) {
  const map = process.env.MAP || ['meadow', 'fork', 'crescent'][Math.floor(Math.random() * 3)];
  const g = new Game({ difficulty: diff, map, mode: process.env.MODE || 'campaign', seed: (Math.random() * 1e9) | 0 });
  let timer = 0;
  const counts = {};
  while (g.state === 'playing' && g.time < 3000) {
    if (g.draft) draft(g);
    placePieces(g);
    timer -= 0.25;
    if (timer <= 0) {
      timer = 1;
      let best = null;
      const base = g.board.routeLen;
      const types = TOWER_ORDER.filter((t) => g.towerCost(t) <= g.gold);
      if (types.length) {
        for (let r = 0; r < GRID_H; r++) for (let c = 0; c < GRID_W; c++) {
          if (!g.canPlace(c, r)) continue;
          const longer = Math.max(0, g.board.routeLengthIfBlocked(c, r) + 1 - base);
          for (const type of types) {
            const cost = g.towerCost(type);
            const diversity = 1 / (1 + (counts[type] || 0) * 0.35);
            const v = coverage(g, c, r, tierStats(type, 0).range) * power(type, 0) * diversity * (1 + 0.12 * longer) / cost;
            if (!best || v > best.v) best = { v, act: () => { g.build(type, c, r); counts[type] = (counts[type] || 0) + 1; } };
          }
        }
      }
      for (const t of g.towers) {
        const br = (t.id % 2) ? 'a' : 'b'; // try both branches across towers
        const cost = g.upgradeCost(t, br);
        if (cost == null || cost > g.gold) continue;
        const s1 = tierStats(t.type, t.level + 1, br);
        const v = coverage(g, t.c, t.r, s1.range) * (power(t.type, t.level + 1, br) - power(t.type, t.level, t.branch)) / cost * 1.1;
        if (!best || v > best.v) best = { v, act: () => g.upgrade(t, br) };
      }
      if (best && Math.random() < skill) best.act();
      if (g.waveIndex < 0 && g.towers.length >= 1 && g.time > 4) g.startNextWave();
      if (g.meteorCd <= 0 && g.enemies.length > 6) {
        const e = g.enemies[Math.floor(g.enemies.length / 2)];
        g.castMeteor(e.pos.x, e.pos.z);
      }
    }
    if (g.waveIndex < 0 && !g.draft) g.time += 0.25; // pre-game clock for the bot's start delay
    g.update(0.25);
    g.events.length = 0;
  }
  return { state: g.state, map: g.mapId, wave: g.waveIndex + 1, lives: g.lives, towers: g.towers.length, route: g.board.routeLen, cards: Object.keys(g.mods).length, time: Math.round(g.time) };
}

const runs = Number(process.argv[2] || 6);
for (const diff of ['easy', 'normal', 'hard']) {
  for (const skill of [1, 0.5]) {
    const res = [];
    for (let i = 0; i < runs; i++) res.push(play(diff, skill));
    const wins = res.filter((r) => r.state === 'won').length;
    const avgWave = (res.reduce((a, r) => a + r.wave, 0) / runs).toFixed(1);
    const won = res.filter((r) => r.state === 'won');
    const avgLives = (won.reduce((a, r) => a + r.lives, 0) / Math.max(1, wins)).toFixed(1);
    console.log(`${diff.padEnd(6)} skill=${skill}  wins ${wins}/${runs}  avgWave ${avgWave}  livesLeft(won) ${avgLives}  e.g. ${JSON.stringify(res[0])}`);
  }
}
