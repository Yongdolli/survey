// Game simulation. Pure logic with no rendering, so it can also run headless
// (see tools/balance.mjs). The renderer reads state and consumes `events`.
import {
  DIFFICULTIES, TOWERS, ENEMIES, WAVES, SELL_RATE, BETWEEN_WAVES, METEOR, hpScale,
} from './data.js';
import { MAP, tileToWorld } from './map.js';

let nextId = 1;
const FLY_HEIGHT = 3.2;
const tmp = { x: 0, z: 0, dx: 1, dz: 0 };

export class Game {
  constructor(difficulty = 'normal') {
    this.difficulty = difficulty;
    this.diff = DIFFICULTIES[difficulty];
    this.gold = this.diff.gold;
    this.lives = this.diff.lives;
    this.maxLives = this.diff.lives;
    this.waveIndex = -1;          // index of the last wave that started
    this.spawners = [];
    this.aliveByWave = new Map();
    this.clearedWaves = new Set();
    this.enemies = [];
    this.towers = [];
    this.towerAt = new Map();
    this.projectiles = [];
    this.meteors = [];
    this.events = [];
    this.time = 0;
    this.countdown = null;        // seconds until next wave starts on its own
    this.state = 'playing';       // playing | won | lost
    this.kills = 0;
    this.meteorCd = 0;
    this.goldEarned = 0;
  }

  emit(t, data = {}) { this.events.push({ t, ...data }); }
  get totalWaves() { return WAVES.length; }

  // ---------- Towers ----------
  towerCost(type, level = 0) { return TOWERS[type].levels[level].cost; }

  canPlace(c, r) { return MAP.isBuildable(c, r) && !this.towerAt.has(MAP.key(c, r)); }

  build(type, c, r) {
    if (this.state !== 'playing' || !this.canPlace(c, r)) return null;
    const cost = this.towerCost(type);
    if (this.gold < cost) return null;
    this.gold -= cost;
    const { x, z } = tileToWorld(c, r);
    const t = {
      id: nextId++, type, def: TOWERS[type], c, r, x, z,
      level: 0, spent: cost, cooldown: 0.2, mode: 'first',
      dealt: 0, kills: 0, aim: null, fireFlash: 0,
    };
    this.towers.push(t);
    this.towerAt.set(MAP.key(c, r), t);
    this.emit('build', { tower: t });
    return t;
  }

  stats(t) { return t.def.levels[t.level]; }

  upgradeCost(t) {
    const next = t.def.levels[t.level + 1];
    return next ? next.cost : null;
  }

  upgrade(t) {
    const cost = this.upgradeCost(t);
    if (cost == null || this.gold < cost || this.state !== 'playing') return false;
    this.gold -= cost;
    t.spent += cost;
    t.level++;
    this.emit('upgrade', { tower: t });
    return true;
  }

  sellValue(t) { return Math.floor(t.spent * SELL_RATE); }

  sell(t) {
    const i = this.towers.indexOf(t);
    if (i < 0) return;
    this.towers.splice(i, 1);
    this.towerAt.delete(MAP.key(t.c, t.r));
    const value = this.sellValue(t);
    this.gold += value;
    this.emit('sell', { tower: t, value });
  }

  // ---------- Waves ----------
  wavePreview(index = this.waveIndex + 1) {
    const wave = WAVES[index];
    if (!wave) return [];
    const counts = {};
    for (const g of wave) counts[g.type] = (counts[g.type] || 0) + g.count;
    return Object.entries(counts).map(([type, count]) => ({ type, count }));
  }

  canCallWave() {
    return this.state === 'playing' && this.spawners.length === 0 && this.waveIndex + 1 < WAVES.length;
  }

  startNextWave(early = true) {
    if (!this.canCallWave()) return false;
    let bonus = 0;
    if (early && this.waveIndex >= 0) {
      bonus = this.countdown != null ? Math.round(this.countdown * 1.5) : 10;
      this.gold += bonus;
    }
    this.waveIndex++;
    this.countdown = null;
    const w = this.waveIndex;
    this.aliveByWave.set(w, 0);
    for (const g of WAVES[w]) {
      this.spawners.push({ ...g, wave: w, left: g.count, timer: g.delay || 0 });
      this.aliveByWave.set(w, this.aliveByWave.get(w) + g.count);
    }
    const boss = WAVES[w].some((g) => ENEMIES[g.type].boss);
    this.emit('waveStart', { wave: w, bonus, boss });
    return true;
  }

  spawnEnemy(type, wave, opts = {}) {
    const def = ENEMIES[type];
    const hp = Math.round(def.hp * hpScale(wave) * this.diff.hp);
    const path = def.flying ? MAP.air : MAP.ground;
    const e = {
      id: nextId++, type, def, wave, path,
      hp, maxHp: hp, armor: def.armor, flying: !!def.flying,
      speed: def.speed * (0.94 + Math.random() * 0.12),
      dist: opts.dist || 0, slowMul: 0, slowT: 0,
      reward: Math.round(def.reward * this.diff.reward * (1 + wave * 0.03)),
      lives: def.lives, alive: true, pos: { x: 0, y: 0, z: 0 }, dir: { x: 1, z: 0 },
      lateral: (Math.random() - 0.5) * 0.7, summonStage: 0, hitFlash: 0,
    };
    this.placeEnemy(e);
    this.enemies.push(e);
    this.emit('spawn', { enemy: e });
    return e;
  }

  placeEnemy(e) {
    e.path.sample(e.dist, tmp);
    // Small sideways offset so crowds don't walk in a single file.
    e.pos.x = tmp.x - tmp.dz * e.lateral;
    e.pos.z = tmp.z + tmp.dx * e.lateral;
    e.pos.y = e.flying ? FLY_HEIGHT : 0;
    e.dir.x = tmp.dx; e.dir.z = tmp.dz;
  }

  // ---------- Combat ----------
  damage(e, amount, kind, source) {
    if (!e.alive) return;
    if (kind === 'phys') amount *= 1 - e.armor;
    e.hp -= amount;
    e.hitFlash = 0.12;
    if (source) source.dealt += amount;
    if (e.def.summons) this.checkSummon(e);
    if (e.hp <= 0) {
      e.alive = false;
      this.kills++;
      this.gold += e.reward;
      this.goldEarned += e.reward;
      if (source) source.kills++;
      this.emit('death', { enemy: e });
    }
  }

  checkSummon(e) {
    const ratio = e.hp / e.maxHp;
    const stage = ratio < 0.33 ? 2 : ratio < 0.66 ? 1 : 0;
    while (e.summonStage < stage && e.alive) {
      e.summonStage++;
      for (let i = 0; i < 5; i++) {
        const m = this.spawnEnemy(i % 2 ? 'wolf' : 'goblin', e.wave, { dist: Math.max(0, e.dist - 1 - i * 0.8) });
        this.aliveByWave.set(e.wave, this.aliveByWave.get(e.wave) + 1);
        m.summoned = true;
      }
      this.emit('summon', { enemy: e });
    }
  }

  inRange(t, e, range) {
    const dx = e.pos.x - t.x, dz = e.pos.z - t.z;
    return dx * dx + dz * dz <= range * range;
  }

  canHit(t, e) { return e.alive && (e.flying ? t.def.air : t.def.ground); }

  findTarget(t, range) {
    let best = null, bestScore = -Infinity;
    for (const e of this.enemies) {
      if (!this.canHit(t, e) || !this.inRange(t, e, range)) continue;
      let score;
      switch (t.mode) {
        case 'strong': score = e.hp; break;
        case 'weak': score = -e.hp; break;
        case 'close': score = -Math.hypot(e.pos.x - t.x, e.pos.z - t.z); break;
        default: score = e.dist / e.path.length;
      }
      if (score > bestScore) { bestScore = score; best = e; }
    }
    return best;
  }

  fire(t) {
    const s = this.stats(t);
    const atk = t.def.attack;
    if (atk === 'pulse') {
      let any = false;
      for (const e of this.enemies) {
        if (!this.canHit(t, e) || !this.inRange(t, e, s.range)) continue;
        any = true;
      }
      if (!any) return false;
      for (const e of [...this.enemies]) {
        if (!this.canHit(t, e) || !this.inRange(t, e, s.range)) continue;
        const resist = e.def.slowResist || 0;
        const slow = s.slow * (1 - resist);
        if (slow >= e.slowMul || e.slowT <= 0) { e.slowMul = slow; }
        e.slowT = Math.max(e.slowT, s.slowTime);
        this.damage(e, s.dmg, 'magic', t);
      }
      this.emit('pulse', { tower: t, range: s.range });
      return true;
    }

    const target = this.findTarget(t, s.range);
    if (!target) return false;
    t.aim = { x: target.pos.x, z: target.pos.z };

    if (atk === 'arrow') {
      const p = {
        id: nextId++, kind: 'arrow', tower: t, target, dmg: s.dmg, dmgKind: t.def.kind,
        pos: { x: t.x, y: 2.2 + t.level * 0.4, z: t.z }, speed: 30, last: { ...target.pos },
      };
      this.projectiles.push(p);
      this.emit('shoot', { tower: t, projectile: p });
    } else if (atk === 'cannon') {
      const dist = Math.hypot(target.pos.x - t.x, target.pos.z - t.z);
      const T = 0.55 + dist / 22;
      // Lead the target along its path.
      const ahead = target.dist + this.effSpeed(target) * T;
      target.path.sample(ahead, tmp);
      const to = { x: tmp.x - tmp.dz * target.lateral, y: 0, z: tmp.z + tmp.dx * target.lateral };
      const p = {
        id: nextId++, kind: 'shell', tower: t, dmg: s.dmg, splash: s.splash, dmgKind: t.def.kind,
        from: { x: t.x, y: 1.8 + t.level * 0.3, z: t.z }, to, t: 0, T,
        pos: { x: t.x, y: 1.8, z: t.z },
      };
      this.projectiles.push(p);
      this.emit('shoot', { tower: t, projectile: p });
    } else if (atk === 'chain') {
      const hits = [target];
      let last = target;
      for (let i = 0; i < s.chains; i++) {
        let next = null, nd = 3.8 * 3.8;
        for (const e of this.enemies) {
          if (!e.alive || hits.includes(e)) continue;
          const d = (e.pos.x - last.pos.x) ** 2 + (e.pos.z - last.pos.z) ** 2;
          if (d < nd) { nd = d; next = e; }
        }
        if (!next) break;
        hits.push(next);
        last = next;
      }
      const points = hits.map((e) => ({ x: e.pos.x, y: e.pos.y + e.def.size * 0.6, z: e.pos.z }));
      this.emit('chain', { tower: t, points });
      hits.forEach((e, i) => this.damage(e, s.dmg * Math.pow(0.85, i), 'magic', t));
    }
    t.fireFlash = 1;
    return true;
  }

  effSpeed(e) {
    return e.speed * (e.slowT > 0 ? 1 - e.slowMul : 1);
  }

  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      if (p.kind === 'arrow') {
        const tgt = p.target.alive ? p.target.pos : p.last;
        if (p.target.alive) Object.assign(p.last, p.target.pos);
        const ty = tgt.y + p.target.def.size * 0.5;
        const dx = tgt.x - p.pos.x, dy = ty - p.pos.y, dz = tgt.z - p.pos.z;
        const d = Math.hypot(dx, dy, dz);
        const step = p.speed * dt;
        if (d <= step + 0.15) {
          p.done = true;
          if (p.target.alive) this.damage(p.target, p.dmg, p.dmgKind, p.tower);
          this.emit('impact', { projectile: p, pos: { x: tgt.x, y: ty, z: tgt.z } });
        } else {
          p.pos.x += (dx / d) * step; p.pos.y += (dy / d) * step; p.pos.z += (dz / d) * step;
          p.vel = { x: dx / d, y: dy / d, z: dz / d };
        }
      } else if (p.kind === 'shell') {
        p.t += dt;
        const k = Math.min(1, p.t / p.T);
        const arc = Math.sin(k * Math.PI) * (2.5 + p.T * 3);
        p.pos.x = p.from.x + (p.to.x - p.from.x) * k;
        p.pos.z = p.from.z + (p.to.z - p.from.z) * k;
        p.pos.y = p.from.y + (p.to.y - p.from.y) * k + arc;
        if (k >= 1) {
          p.done = true;
          for (const e of [...this.enemies]) {
            if (!e.alive || e.flying) continue;
            const d = Math.hypot(e.pos.x - p.to.x, e.pos.z - p.to.z);
            if (d <= p.splash) this.damage(e, p.dmg * (1 - 0.5 * (d / p.splash)), p.dmgKind, p.tower);
          }
          this.emit('explode', { pos: p.to, radius: p.splash });
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.done);
  }

  // ---------- Meteor skill ----------
  castMeteor(x, z) {
    if (this.meteorCd > 0 || this.state !== 'playing') return false;
    this.meteorCd = METEOR.cooldown;
    const m = { id: nextId++, x, z, t: METEOR.delay };
    this.meteors.push(m);
    this.emit('meteorCast', { meteor: m });
    return true;
  }

  updateMeteors(dt) {
    this.meteorCd = Math.max(0, this.meteorCd - dt);
    for (const m of this.meteors) {
      m.t -= dt;
      if (m.t <= 0) {
        m.done = true;
        const dmg = METEOR.dmg * (1 + 0.12 * Math.max(0, this.waveIndex));
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          const d = Math.hypot(e.pos.x - m.x, e.pos.z - m.z);
          if (d <= METEOR.radius) this.damage(e, dmg * (1 - 0.4 * d / METEOR.radius), 'magic', null);
        }
        this.emit('meteorImpact', { meteor: m, radius: METEOR.radius });
      }
    }
    this.meteors = this.meteors.filter((m) => !m.done);
  }

  // ---------- Main update ----------
  update(dt) {
    if (this.state !== 'playing') return;
    // Sub-step so high game speeds stay accurate.
    const steps = Math.ceil(dt / (1 / 60));
    const h = dt / steps;
    for (let i = 0; i < steps && this.state === 'playing'; i++) this.step(h);
  }

  step(dt) {
    this.time += dt;

    // Spawning
    for (const s of this.spawners) {
      s.timer -= dt;
      while (s.timer <= 0 && s.left > 0) {
        this.spawnEnemy(s.type, s.wave);
        s.left--;
        s.timer += s.every;
      }
    }
    this.spawners = this.spawners.filter((s) => s.left > 0);

    // Enemies move
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.slowT > 0) e.slowT -= dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.dist += this.effSpeed(e) * dt;
      if (e.dist >= e.path.length) {
        e.alive = false;
        e.leaked = true;
        this.lives = Math.max(0, this.lives - e.lives);
        this.emit('leak', { enemy: e });
        if (this.lives <= 0) {
          this.state = 'lost';
          this.emit('lose');
          return;
        }
        continue;
      }
      this.placeEnemy(e);
    }

    // Towers act
    for (const t of this.towers) {
      t.cooldown -= dt;
      t.fireFlash = Math.max(0, t.fireFlash - dt * 4);
      if (t.cooldown <= 0) {
        if (this.fire(t)) t.cooldown = 1 / this.stats(t).rate;
        else t.cooldown = 0.05;
      }
    }

    this.updateProjectiles(dt);
    this.updateMeteors(dt);

    // Remove dead enemies and track wave clears
    const gone = this.enemies.filter((e) => !e.alive);
    if (gone.length) {
      for (const e of gone) this.aliveByWave.set(e.wave, this.aliveByWave.get(e.wave) - 1);
      this.enemies = this.enemies.filter((e) => e.alive);
    }
    for (const [w, alive] of this.aliveByWave) {
      if (alive <= 0 && !this.clearedWaves.has(w) && !this.spawners.some((s) => s.wave === w)) {
        this.clearedWaves.add(w);
        const bonus = 20 + (w + 1) * 4;
        this.gold += bonus;
        this.emit('waveClear', { wave: w, bonus });
      }
    }

    if (this.spawners.length === 0 && this.enemies.length === 0) {
      if (this.waveIndex >= WAVES.length - 1) {
        this.state = 'won';
        this.emit('win');
        return;
      }
      if (this.waveIndex >= 0) {
        if (this.countdown == null) this.countdown = BETWEEN_WAVES;
        this.countdown -= dt;
        if (this.countdown <= 0) this.startNextWave(false);
      }
    }
  }

  stars() {
    if (this.state !== 'won') return 0;
    const r = this.lives / this.maxLives;
    return r >= 0.9 ? 3 : r >= 0.5 ? 2 : 1;
  }
}
