// Headless balance check: a greedy bot plays each stage.
// It drafts cards, places land pieces, builds towers that lengthen the route, buys upgrades
// along one main path per tower, places its hero where the route passes most and uses the hero skill.
// Usage: node tools/balance.mjs [runs] [first stage] [last stage]
//   HARD=1 plays the nightmare version, PERKS=0 leaves the constellations empty.
//   HERO=id:level:stars to fix the hero (default: one that grows with the stage), SKILL=1,0.6
import { Game } from '../src/game/sim.js';
import { TOWER_ORDER, TOWERS, TOWER_UNLOCK, ENEMIES, EVOLUTIONS } from '../src/game/data.js';
import { towerStats } from '../src/game/upgrades.js';
import { GRID_W, GRID_H, tileToWorld } from '../src/game/map.js';
import { perkNext } from '../src/game/perks.js';
import { STAGES } from '../src/game/stages.js';

const PRIORITY = ['training', 'chainPlus', 'overcharge', 'twin', 'shards', 'deepCold', 'bigShell', 'crit', 'precision', 'burn', 'execute', 'interest', 'bounty', 'discount', 'shield', 'meteorMaster', 'possess', 'bond', 'lastStand', 'bright', 'bigRock', 'haste', 'drummer'];

function coverage(g, x, z, range) {
  let n = 0;
  for (const p of g.board.route) {
    const w = tileToWorld(p.c, p.r);
    if ((w.x - x) ** 2 + (w.z - z) ** 2 <= range * range) n++;
  }
  return n;
}

function power(type, pa, pb) {
  const s = towerStats(type, pa, pb);
  let p = s.dmg * s.rate * (s.multi || 1);
  if (s.cluster) p *= 1 + s.cluster * 0.3;
  if (s.ramp) p *= 1 + s.ramp * 0.15;
  if (s.pierce) p *= 1.2;
  if (s.stun) p *= 1.3;
  if (s.splash) p *= 2.0;
  if (s.chains) p *= 1 + s.chains * 0.5;
  if (s.slow) p *= 3.2;
  if (s.lava) p *= 1 + s.lava * s.lavaT * 0.6;
  if (type === 'mortar') p *= 0.6;
  if (s.chill || s.brittle) p *= 1.6;
  return p;
}

// CONTRACTS=0 never signs, FEVER=0 never uses the fever.
function draft(g) {
  const opts = g.draft.options;
  // Sign when the last rounds went well.
  if (g.draft.contract && process.env.CONTRACTS !== '0' && g.streak >= 2 && g.lives > g.maxLives * 0.5) g.toggleContract();
  let pick = opts.findIndex((o) => o.kind === 'card' && EVOLUTIONS.includes(o.id));
  if (pick >= 0) { g.choose(pick); return; }
  if (g.waveIndex % 2 === 0 || !opts.some((o) => o.kind === 'card')) {
    let best = 0;
    opts.forEach((o, i) => { if (o.kind === 'piece' && o.cells.length > best) { best = o.cells.length; pick = i; } });
  }
  if (pick < 0) {
    let rank = 99;
    opts.forEach((o, i) => { if (o.kind === 'card' && PRIORITY.indexOf(o.id) >= 0 && PRIORITY.indexOf(o.id) < rank) { rank = PRIORITY.indexOf(o.id); pick = i; } });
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

function placeHero(g) {
  const H = g.hero;
  let best = null;
  for (let r = 0; r < GRID_H; r++) for (let c = 0; c < GRID_W; c++) {
    if (g.heroSpotProblem(c, r)) continue;
    const w = tileToWorld(c, r);
    const v = coverage(g, w.x, w.z, H.def.range) + Math.random() * 0.1;
    if (!best || v > best.v) best = { v, c, r };
  }
  if (best && (!H.placed || Math.abs(best.v - coverage(g, H.x, H.z, H.def.range)) > 2)) g.placeHero(best.c, best.r);
}

// A hero that grows as a player would: rarer and higher level on later stages.
function heroFor(stage) {
  if (process.env.HERO === 'none') return null;
  if (process.env.HERO) { const [id, level, stars] = process.env.HERO.split(':'); return { id, level: +level, stars: +stars }; }
  const ids = stage <= 3 ? ['leo', 'mia'] : stage <= 7 ? ['doyun', 'harin', 'mia'] : ['bora', 'kai', 'harin'];
  return { id: ids[Math.floor(Math.random() * ids.length)], level: Math.min(30, 1 + Math.round((stage - 1) * 2.2)), stars: 1 + Math.floor((stage - 1) / 4) };
}

// Constellations a player of that stage would have: about two stars per cleared stage.
function perksFor(stage) {
  if (process.env.PERKS === '0') return {};
  let left = Math.round((stage - 1) * 2.2);
  const perks = {};
  for (let guard = 0; guard < 40; guard++) for (const id of ['gold', 'training', 'lives', 'hero']) {
    const c = perkNext(id, perks[id] || 0);
    if (c != null && c <= left) { left -= c; perks[id] = (perks[id] || 0) + 1; }
  }
  return perks;
}

export function play(stage, skill) {
  const hard = !!process.env.HARD;
  const lv = hard ? 13 : stage;
  const hero = heroFor(lv);
  const towers = TOWER_ORDER.filter((t) => !TOWER_UNLOCK[t] || lv > TOWER_UNLOCK[t]);
  const g = new Game({ hard, towers, perks: perksFor(lv), mode: 'stage', stage, hero, seed: (Math.random() * 1e9) | 0 });
  let timer = 0;
  const counts = {};
  let heroTimer = 0;
  while (g.state === 'playing' && g.time < 4000) {
    if (g.draft) draft(g);
    placePieces(g);
    timer -= 0.25;
    if (g.hero && (heroTimer -= 0.25) <= 0) { heroTimer = 6; placeHero(g); }
    if (timer <= 0) {
      timer = 1;
      let best = null;
      const base = g.board.routeLen;
      const types = g.openTowers.filter((t) => t !== 'beacon' && g.towerCost(t) <= g.gold);
      // Flyers coming: value towers that can hit the air.
      const fly = g.wavePreview().some((p) => ENEMIES[p.type].flying);
      const airCount = g.towers.filter((t) => t.def.air).length;
      const airNeed = fly && airCount < 2 + g.waveIndex / 3 ? 2.2 : 1;
      if (types.length) {
        for (let r = 0; r < GRID_H; r++) for (let c = 0; c < GRID_W; c++) {
          if (!g.canPlace(c, r)) continue;
          const longer = Math.max(0, g.board.routeLengthIfBlocked(c, r) + 1 - base);
          const w = tileToWorld(c, r);
          for (const type of types) {
            const cost = g.towerCost(type);
            const diversity = 1 / (1 + (counts[type] || 0) * 0.35);
            const v = coverage(g, w.x, w.z, towerStats(type).range) * power(type, 0, 0) * diversity * (1 + 0.12 * longer) / cost * (TOWERS[type].air ? airNeed : 1);
            if (!best || v > best.v) best = { v, act: () => { g.build(type, c, r); counts[type] = (counts[type] || 0) + 1; } };
          }
        }
      }
      // One beacon among the first few towers, where it lights the most of them.
      if (g.openTowers.includes('beacon') && g.towers.length >= 5 && !g.beacons.length && g.gold >= g.towerCost('beacon')) {
        for (let r = 0; r < GRID_H; r++) for (let c = 0; c < GRID_W; c++) {
          if (!g.canPlace(c, r)) continue;
          const w = tileToWorld(c, r);
          const n = g.towers.filter((t) => Math.hypot(t.x - w.x, t.z - w.z) < 4.6).length;
          if (n >= 3 && (!best || 1000 + n > best.v)) best = { v: 1000 + n, act: () => g.build('beacon', c, r) };
        }
      }
      for (const t of g.towers) {
        if (t.type === 'beacon') {
          const cost = g.upgradeCost(t, 'a');
          if (cost != null && cost < g.gold * 0.5 && !best) best = { v: 1, act: () => g.upgrade(t, 'a') };
          continue;
        }
        const main = (t.id % 2) ? 'a' : 'b';
        for (const path of [main, main === 'a' ? 'b' : 'a']) {
          const cost = g.upgradeCost(t, path);
          if (cost == null || cost > g.gold) continue;
          const pa = t.pa + (path === 'a' ? 1 : 0), pb = t.pb + (path === 'b' ? 1 : 0);
          const s1 = towerStats(t.type, pa, pb);
          const v = coverage(g, t.x, t.z, s1.range) * (power(t.type, pa, pb) - power(t.type, t.pa, t.pb)) / cost * (path === main ? 1.15 : 0.9);
          if (!best || v > best.v) best = { v, act: () => g.upgrade(t, path) };
        }
      }
      if (best && Math.random() < skill) best.act();
      if (g.waveIndex < 0 && g.towers.length >= 1 && g.time > 4) g.startNextWave();
      if (process.env.FEVER !== '0' && g.enemies.length > 7) g.startFever();
      if (g.meteorCd <= 0 && g.enemies.length > 6) {
        const e = g.enemies[Math.floor(g.enemies.length / 2)];
        g.castMeteor(e.pos.x, e.pos.z);
      }
      if (g.heroSkillReady() && (g.enemies.length > 6 || g.enemies.some((e) => e.def.boss))) g.castHeroSkill();
    }
    if (g.waveIndex < 0 && !g.draft) g.time += 0.25;
    g.update(0.25);
    g.events.length = 0;
  }
  const spent = g.towers.reduce((a, t) => a + t.spent, 0);
  const t4 = g.towers.filter((t) => t.ultimate).length;
  return { evolved: g.tally.evolved, contracts: g.tally.contracts, fevers: g.tally.fevers, combo: g.tally.bestCombo, state: g.state, wave: g.waveIndex + 1, of: g.totalWaves, lives: g.lives, towers: g.towers.length, t4, spent, hero: hero?.id, heroDealt: Math.round(g.hero?.dealt || 0), towerDealt: Math.round(g.towers.reduce((a, t) => a + t.dealt, 0)) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const runs = Number(process.argv[2] || 4);
  const from = Number(process.argv[3] || 1), to = Number(process.argv[4] || STAGES.length);
  const skills = (process.env.SKILL || '1,0.6').split(',').map(Number);
  for (let n = from; n <= to; n++) {
    for (const skill of skills) {
      const res = [];
      for (let i = 0; i < runs; i++) res.push(play(n, skill));
      const wins = res.filter((r) => r.state === 'won').length;
      const avgWave = (res.reduce((a, r) => a + r.wave, 0) / runs).toFixed(1);
      const won = res.filter((r) => r.state === 'won');
      const avgLives = (won.reduce((a, r) => a + r.lives, 0) / Math.max(1, wins)).toFixed(1);
      const heroShare = (res.reduce((a, r) => a + r.heroDealt / Math.max(1, r.heroDealt + r.towerDealt), 0) / runs * 100).toFixed(0);
      const avg = (k) => (res.reduce((a, r) => a + r[k], 0) / runs).toFixed(1);
      console.log(`stage ${String(n).padStart(2)} (${res[0].of} rounds) skill=${skill}  wins ${wins}/${runs}  avgWave ${avgWave}  lives(won) ${avgLives}  hero ${heroShare}%  evo ${avg('evolved')}  contracts ${avg('contracts')}  fevers ${avg('fevers')}  combo ${avg('combo')}  t4 ${(res.reduce((a, r) => a + r.t4, 0) / runs).toFixed(1)}  spent ${Math.round(res.reduce((a, r) => a + r.spent, 0) / runs)}`);
    }
  }
}
