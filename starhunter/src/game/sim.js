// The rules of a run. No rendering here: the view reads this state and the events it emits.
import { ARENA_W as W, ARENA_H as H, ENEMIES, BOSSES, CHAPTERS, ROOMS_PER_CHAPTER, HEROES } from './data.js';
import { ALL, offerCards } from './skills.js';
import { mulberry, makeLayout, makeSpawns, doorChoices, FLOOR, ROCK, WATER, POT, START } from './rooms.js';

const TAU = Math.PI * 2;
const P_R = 0.3;
const DASH_TIME = 0.17, DASH_DIST = 3.1, FOCUS_WINDOW = 0.5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function newStats(hero, talents) {
  const b = hero.base;
  const s = {
    maxHp: Math.round(b.hp * (1 + 0.08 * (talents.vital || 0))), atk: b.atk * (1 + 0.06 * (talents.power || 0)), atkMul: 1,
    aps: b.aps, speed: b.speed, crit: 0.05, critMul: 2, multishot: 0, front: 1, diag: 0, side: 0, back: 0,
    pierce: 0, wallBounce: 0, ricochet: 0, arrowSize: 1, knock: 0.25, runShot: 0, headshot: 0, rage: 0,
    el: { fire: 0, ice: 0, bolt: 0, poison: 0 }, elemMul: 1, splash: 0,
    blades: 0, pets: 0, meteor: 0, dashTrail: 0, lifesteal: 0, shield: 0, dashMax: 1, dashRecharge: 1.5,
    focusMul: 2.5, focusPierce: false, nova: 0, xpMul: 1, magnet: 1.6, fx: {},
  };
  hero.perk(s);
  return s;
}

export class Game {
  constructor({ heroId = 'ria', talents = {}, seed = (Math.random() * 1e9) | 0 } = {}) {
    this.rng = mulberry(seed);
    this.hero = HEROES.find((h) => h.id === heroId) || HEROES[0];
    this.talents = talents;
    this.s = newStats(this.hero, talents);
    this.owned = {};
    this.p = { x: START.x, z: START.z, vx: 0, vz: 0, hp: this.s.maxHp, face: Math.PI, iframes: 0, dashT: 0, dashDx: 0, dashDz: -1,
      charges: this.s.dashMax, chargeT: 0, sinceDash: 9, focusReady: false, moving: false, shootCd: 0, queue: [], shootAnim: 0,
      perfectUsed: false, shieldUp: false, revives: talents.revive ? 1 : 0, stormT: 0, hurtT: 0 };
    this.level = 1; this.xp = 0; this.xpNext = 30; this.pendingCards = 0; this.extraCards = [];
    this.gold = 0; this.kills = 0; this.roomsCleared = 0; this.bossesBeaten = 0;
    this.rerolls = talents.reroll || 0;
    this.chapter = 0; this.room = -1;
    this.time = 0; this.events = []; this.slow = 0; this.slowK = 1;
    this.combo = 0; this.comboT = 0;
    this.nextId = 1;
    this.bladeAngle = 0; this.meteorT = 3; this.petT = 0;
    this.state = 'play';
    if (talents.start) this.extraCards.push({ reason: 'start' });
    this.enterRoom('fight');
  }

  emit(type, o = {}) { this.events.push({ type, ...o }); }
  get atk() {
    let a = this.s.atk * this.s.atkMul;
    if (this.s.rage) a *= 1 + this.s.rage * (1 - this.p.hp / this.s.maxHp);
    return a;
  }
  get globalRoom() { return this.chapter * ROOMS_PER_CHAPTER + this.room; }
  get C() { return CHAPTERS[this.chapter]; }

  // ------------------------------------------------------------ rooms
  enterRoom(kind) {
    this.room++;
    if (this.room >= ROOMS_PER_CHAPTER) { this.room = 0; this.chapter++; }
    this.kind = kind;
    const layoutKind = kind === 'boss' ? 'boss' : ['spring', 'shop', 'treasure'].includes(kind) ? 'rest' : 'fight';
    this.grid = makeLayout(this.rng, layoutKind);
    this.enemies = []; this.arrows = []; this.bullets = []; this.bombs = []; this.lasers = []; this.hazards = [];
    this.pickups = []; this.meteors = []; this.pending = [];
    this.props = [];
    this.doors = [];
    this.cleared = false; this.clearT = 0;
    const p = this.p;
    p.x = START.x; p.z = START.z; p.vx = p.vz = 0; p.dashT = 0; p.queue.length = 0; p.iframes = 1;
    p.shieldUp = this.s.shield > 0;
    this.flow = null; this.flowT = 0;
    if (kind === 'fight' || kind === 'elite') {
      const sp = makeSpawns(this.rng, this.grid, this.chapter, this.room, kind);
      for (const s of sp) {
        if (s.wave === 0) this.spawn(s.type, s.x, s.z, { elite: s.elite, delay: 0.5 + this.rng() * 0.5 });
        else this.pending.push(s);
      }
    } else if (kind === 'boss') {
      const key = this.C.boss;
      this.spawnBoss(key);
    } else {
      // rooms without a fight: open at once
      if (kind === 'treasure') this.props.push({ type: 'chest', x: W / 2, z: 7.5, used: false });
      if (kind === 'spring') this.props.push({ type: 'spring', x: W / 2, z: 7.5, used: false });
      if (kind === 'shop') this.props.push({ type: 'shop', x: W / 2, z: 7, used: false, stock: this.makeStock() });
      this.openDoors();
    }
    this.emit('room', { kind });
  }

  openDoors() {
    if (this.cleared) return;
    this.cleared = true;
    const last = this.chapter === CHAPTERS.length - 1 && this.room === ROOMS_PER_CHAPTER - 1;
    if (last) return;
    const choices = doorChoices(this.rng, this.room === ROOMS_PER_CHAPTER - 1 ? -1 : this.room);
    const xs = choices.length === 1 ? [W / 2] : [2.5, 8.5];
    this.doors = choices.map((kind, i) => ({ kind, x: xs[i], z: 0.2, open: 0 }));
    this.emit('doors');
  }

  makeStock() {
    const cards = offerCards(this.rng, this.owned, { luck: this.talents.luck || 0, count: 3 });
    const price = { common: 60, rare: 95, epic: 150, fusion: 150 };
    const m = 1 + this.chapter * 0.6;
    return [...cards.map((c) => ({ id: c.id, price: Math.round(price[c.rarity] * m), sold: false })), { id: 'heal', price: Math.round(45 * m), sold: false }];
  }

  buy(i) {
    const shop = this.props.find((q) => q.type === 'shop');
    const item = shop?.stock[i];
    if (!item || item.sold || this.gold < item.price) return false;
    this.gold -= item.price; item.sold = true;
    this.take(item.id);
    this.emit('buy');
    return true;
  }

  spawn(type, x, z, { elite = false, delay = 0.6, minion = false } = {}) {
    const def = ENEMIES[type];
    const C = this.C;
    const scale = (1 + this.room * 0.06) * C.hpMul;
    const hp = Math.round(def.hp * scale * (elite ? 3.2 : 1));
    const e = {
      id: this.nextId++, type, def, x, z, vx: 0, vz: 0, r: def.r * (elite ? 1.25 : 1), hp, maxHp: hp, elite, boss: false,
      contact: def.contact * C.dmgMul * (1 + this.room * 0.04) * (elite ? 1.3 : 1),
      speed: def.speed * (elite ? 1.1 : 1), fly: !!def.fly, state: 'move', t: 0, cd: (def.cd || 2) * (0.5 + this.rng() * 0.6),
      face: 0, spawnT: delay, burn: 0, burnDps: 0, poison: 0, poisonT: 0, slowT: 0, freezeT: 0, frost: 0, flash: 0,
      dot: 0, dotT: 0.25, contactCd: 0, bladeCd: {}, hopT: this.rng(), aim: null, wob: this.rng() * TAU, minion,
      boomCd: 0, height: def.height * (elite ? 1.25 : 1),
    };
    this.enemies.push(e);
    this.emit('spawn', { e });
    return e;
  }

  spawnBoss(key) {
    const B = BOSSES[key];
    const hp = B.hp;
    const e = {
      id: this.nextId++, type: key, def: B, x: W / 2, z: 5.5, vx: 0, vz: 0, r: B.r, hp, maxHp: hp, elite: false, boss: true,
      contact: B.contact, speed: B.speed, fly: false, state: 'walk', t: 1.6, cd: 0, face: 0, spawnT: 1.2,
      burn: 0, burnDps: 0, poison: 0, poisonT: 0, slowT: 0, freezeT: 0, frost: 0, flash: 0, dot: 0, dotT: 0.25,
      contactCd: 0, bladeCd: {}, patternI: 0, phase: 1, sub: 0, aim: null, height: B.height, wob: 0,
    };
    this.enemies.push(e);
    this.boss = e;
    this.emit('boss', { e });
  }

  // ------------------------------------------------------------ skills and levels
  take(id) {
    const sk = ALL[id];
    this.owned[id] = (this.owned[id] || 0) + 1;
    sk.apply(this.s, this.p);
    if (id === 'dash') this.p.charges = Math.min(this.s.dashMax, this.p.charges + 1);
    if (id === 'shield') this.p.shieldUp = true;
    this.p.hp = Math.min(this.p.hp, this.s.maxHp);
    this.emit('skill', { id });
  }

  cards(minRarity = null) {
    return offerCards(this.rng, this.owned, { luck: this.talents.luck || 0, minRarity });
  }

  addXp(n) {
    this.xp += n * this.s.xpMul;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = Math.round(30 * Math.pow(1.13, this.level - 1));
      this.pendingCards++;
      this.emit('levelup', { level: this.level });
    }
  }

  // ------------------------------------------------------------ grid helpers
  cell(x, z) {
    const i = Math.floor(x), j = Math.floor(z);
    if (i < 0 || j < 0 || i >= W || j >= H) return ROCK;
    return this.grid[j * W + i];
  }
  walkable(x, z) { return this.cell(x, z) === FLOOR; }
  // circle against the solid cells (and the arena edge)
  collide(o, r, waterBlocks = true) {
    // doors in the top wall let the player through
    const doorOpen = o === this.p && this.cleared && this.doors.some((d) => Math.abs(o.x - d.x) < 0.7);
    for (let pass = 0; pass < 2; pass++) {
      const i0 = Math.floor(o.x - r), i1 = Math.floor(o.x + r), j0 = Math.floor(o.z - r), j1 = Math.floor(o.z + r);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        if (j < 0 && doorOpen) continue;
        const c = i < 0 || j < 0 || i >= W || j >= H ? ROCK : this.grid[j * W + i];
        if (c === FLOOR || (c === WATER && !waterBlocks)) continue;
        const cx = clamp(o.x, i, i + 1), cz = clamp(o.z, j, j + 1);
        const dx = o.x - cx, dz = o.z - cz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; o.x += dx * k; o.z += dz * k; }
        else { o.z += r; }
      }
    }
    o.x = clamp(o.x, r, W - r);
    o.z = clamp(o.z, doorOpen ? -0.5 : r, H - r);
  }
  // straight line clear of rocks?
  // walks every grid cell the segment touches, so corners count too
  sight(a, b) {
    let i = Math.floor(a.x), j = Math.floor(a.z);
    const ti = Math.floor(b.x), tj = Math.floor(b.z);
    const dx = b.x - a.x, dz = b.z - a.z;
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
    const tdx = dx ? Math.abs(1 / dx) : Infinity, tdz = dz ? Math.abs(1 / dz) : Infinity;
    let tmx = dx ? (dx > 0 ? i + 1 - a.x : a.x - i) * tdx : Infinity;
    let tmz = dz ? (dz > 0 ? j + 1 - a.z : a.z - j) * tdz : Infinity;
    for (let guard = 0; guard < 64; guard++) {
      if (i === ti && j === tj) return true;
      if (tmx < tmz) { tmx += tdx; i += si; } else { tmz += tdz; j += sj; }
      if (i === ti && j === tj) return true;
      if (i < 0 || j < 0 || i >= W || j >= H) return false;
      const c = this.grid[j * W + i];
      if (c === ROCK || c === POT) return false;
    }
    return true;
  }
  updateFlow() {
    const f = new Int16Array(W * H).fill(999);
    const si = clamp(Math.floor(this.p.x), 0, W - 1), sj = clamp(Math.floor(this.p.z), 0, H - 1);
    const q = [si + sj * W]; f[q[0]] = 0;
    for (let h = 0; h < q.length; h++) {
      const k = q[h], x = k % W, z = (k / W) | 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
        const nk = nz * W + nx;
        if (f[nk] !== 999 || this.grid[nk] !== FLOOR) continue;
        f[nk] = f[k] + 1; q.push(nk);
      }
    }
    this.flow = f;
  }
  // direction a walker should take toward the player
  steer(e) {
    if (this.sight(e, this.p)) {
      const d = dist(e, this.p) || 1;
      return [(this.p.x - e.x) / d, (this.p.z - e.z) / d];
    }
    const x = Math.floor(e.x), z = Math.floor(e.z);
    let best = null, bv = this.flow[clamp(z, 0, H - 1) * W + clamp(x, 0, W - 1)];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx, nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
      if (dx && dz && (this.grid[z * W + nx] !== FLOOR || this.grid[nz * W + x] !== FLOOR)) continue;
      const v = this.flow[nz * W + nx];
      if (v < bv) { bv = v; best = [nx + 0.5, nz + 0.5]; }
    }
    if (!best) return [0, 0];
    const d = Math.hypot(best[0] - e.x, best[1] - e.z) || 1;
    return [(best[0] - e.x) / d, (best[1] - e.z) / d];
  }

  // ------------------------------------------------------------ the main step
  update(dt, input) {
    this.events.length = 0;
    if (this.state !== 'play') return;
    // slow motion for perfect dodges and the last kill
    if (this.slow > 0) { this.slow -= dt; dt *= this.slowK; }
    this.time += dt;
    this.updatePlayer(dt, input);
    this.flowT -= dt;
    if (this.flowT <= 0) { this.updateFlow(); this.flowT = 0.2; }
    for (const e of this.enemies) this.updateEnemy(e, dt);
    this.separate();
    this.updateArrows(dt);
    this.updateBullets(dt);
    this.updateHelpers(dt);
    this.updateEffects(dt);
    this.updatePickups(dt);
    this.enemies = this.enemies.filter((e) => !e.dead);
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;

    // next wave, room cleared
    if (!this.cleared && (this.kind === 'fight' || this.kind === 'elite' || this.kind === 'boss')) {
      const alive = this.enemies.length;
      if (this.pending.length && alive <= 2) {
        for (const s of this.pending) this.spawn(s.type, s.x, s.z, { elite: s.elite, delay: 0.7 });
        this.pending.length = 0;
      }
      if (alive === 0 && !this.pending.length) this.roomCleared();
    }
    for (const d of this.doors) d.open = Math.min(1, d.open + dt * 2);
    // walking through an open door
    if (this.cleared && this.p.z < 0.15) {
      const d = this.doors.find((q) => Math.abs(this.p.x - q.x) < 0.8);
      if (d && d.open >= 1 && this.pendingCards === 0) { this.emit('door', { kind: d.kind }); this.state = 'door'; this.doorKind = d.kind; }
    }
  }

  roomCleared() {
    this.roomsCleared++;
    if (this.kind === 'elite') this.extraCards.push({ reason: 'elite', minRarity: 'rare' });
    if (this.kind === 'boss') {
      this.bossesBeaten++;
      this.boss = null;
      if (this.chapter === CHAPTERS.length - 1) {
        this.emit('victory');
        this.slow = 0.9; this.slowK = 0.25;
        this.won = true;
      } else {
        this.p.hp = Math.min(this.s.maxHp, this.p.hp + this.s.maxHp * 0.3);
        this.emit('heal', { amount: this.s.maxHp * 0.3 });
      }
    }
    this.slow = 0.6; this.slowK = 0.3;
    this.emit('clear');
    for (const q of this.pickups) q.magnet = true;
    this.openDoors();
  }

  // ------------------------------------------------------------ player
  updatePlayer(dt, input) {
    const p = this.p, s = this.s;
    p.iframes = Math.max(0, p.iframes - dt);
    p.hurtT = Math.max(0, p.hurtT - dt);
    p.blinkT = Math.max(0, (p.blinkT || 0) - dt);
    p.stormT = Math.max(0, p.stormT - dt);
    p.shootAnim = Math.max(0, p.shootAnim - dt);
    if (p.charges < s.dashMax) {
      p.chargeT += dt;
      if (p.chargeT >= s.dashRecharge) { p.chargeT = 0; p.charges++; this.emit('charge'); }
    } else p.chargeT = 0;

    let mx = input.mx || 0, mz = input.mz || 0;
    const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }
    const moving = len > 0.15;

    // dash
    if (input.dash && p.dashT <= 0 && p.charges > 0) {
      const dx = moving ? mx / Math.max(len, 1e-6) : Math.sin(p.face);
      const dz = moving ? mz / Math.max(len, 1e-6) : Math.cos(p.face);
      const l = Math.hypot(dx, dz) || 1;
      p.dashDx = dx / l; p.dashDz = dz / l;
      p.dashT = DASH_TIME; p.iframes = Math.max(p.iframes, DASH_TIME + 0.12);
      p.charges--; p.perfectUsed = false;
      if (s.fx.storm) p.stormT = 2;
      p.trailT = 0;
      this.emit('dash');
    }
    if (p.dashT > 0) {
      p.dashT -= dt;
      const sp = DASH_DIST / DASH_TIME;
      p.x += p.dashDx * sp * dt; p.z += p.dashDz * sp * dt;
      p.face = Math.atan2(p.dashDx, p.dashDz);
      if (s.dashTrail && (p.trailT -= dt) <= 0) {
        p.trailT = 0.045;
        this.hazards.push({ x: p.x, z: p.z, t: 2.2, r: 0.6, dps: this.atk * 0.7, tick: 0 });
      }
      if (p.dashT <= 0) { p.sinceDash = 0; p.focusReady = true; }
      this.collide(p, P_R);
      p.moving = true;
      return;
    }
    p.sinceDash += dt;
    if (p.sinceDash > FOCUS_WINDOW) p.focusReady = false;

    const k = Math.min(1, dt * 18);
    p.vx += (mx * s.speed - p.vx) * k;
    p.vz += (mz * s.speed - p.vz) * k;
    p.x += p.vx * dt; p.z += p.vz * dt;
    this.collide(p, P_R);
    p.moving = moving;
    if (moving) {
      p.face = Math.atan2(mx, mz);
      p.focusReady = p.focusReady && p.sinceDash < 0.12; // must stop right after rolling
    }

    // shooting: when standing still (or slowly while running, with the skill)
    p.shootCd -= dt;
    const target = this.target();
    if (target && !moving) p.face = Math.atan2(target.x - p.x, target.z - p.z);
    const canShoot = target && !this.cleared && (!moving || s.runShot > 0);
    if (canShoot && p.shootCd <= 0) {
      const rate = moving ? s.aps * s.runShot : s.aps;
      p.shootCd = 1 / rate;
      const focus = p.focusReady && !moving;
      p.focusReady = false;
      this.volley(target, focus);
      for (let k2 = 1; k2 <= s.multishot; k2++) p.queue.push({ t: k2 * 0.11, focus: false });
    }
    if (!canShoot) p.shootCd = Math.max(p.shootCd, moving ? 0.12 : 0.05);
    for (const q of p.queue) q.t -= dt;
    while (p.queue.length && p.queue[0].t <= 0) {
      p.queue.shift();
      const t2 = this.target();
      if (t2) this.volley(t2, false);
    }
  }

  target() {
    let best = null, bd = 1e9;
    for (const e of this.enemies) {
      if (e.dead || e.spawnT > 0) continue;
      let d = dist(e, this.p);
      if (!this.sight(this.p, e)) d += 6;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  volley(target, focus) {
    const p = this.p, s = this.s;
    const a = Math.atan2(target.x - p.x, target.z - p.z);
    const dirs = [];
    const n = s.front;
    for (let i = 0; i < n; i++) dirs.push({ a, off: (i - (n - 1) / 2) * 0.3 });
    for (let i = 1; i <= s.diag; i++) { dirs.push({ a: a + 0.42 * i, off: 0 }); dirs.push({ a: a - 0.42 * i, off: 0 }); }
    for (let i = 0; i < s.side; i++) { dirs.push({ a: a + Math.PI / 2, off: (i - (s.side - 1) / 2) * 0.3 }); dirs.push({ a: a - Math.PI / 2, off: (i - (s.side - 1) / 2) * 0.3 }); }
    for (let i = 0; i < s.back; i++) dirs.push({ a: a + Math.PI, off: (i - (s.back - 1) / 2) * 0.3 });
    const isOrb = this.hero.id === 'nova', isGun = this.hero.id === 'rex';
    const speed = isOrb ? 10 : isGun ? 19 : 16;
    for (const d of dirs) {
      const vx = Math.sin(d.a), vz = Math.cos(d.a);
      const crit = focus || this.rng() < s.crit;
      let dmg = this.atk * (crit ? s.critMul : 1) * (focus ? s.focusMul : 1);
      this.arrows.push({
        x: p.x + vz * d.off + vx * 0.3, z: p.z - vx * d.off + vz * 0.3, vx: vx * speed, vz: vz * speed, dmg, crit, focus,
        pierce: s.pierce + (focus ? (s.focusPierce ? 99 : 2) : 0), bounce: s.wallBounce, rico: s.ricochet, hit: new Set(),
        size: s.arrowSize * (focus ? 1.6 : 1), life: 2.2, kind: isOrb ? 'orb' : isGun ? 'bullet' : 'arrow',
      });
    }
    p.shootAnim = 0.25;
    this.emit('shoot', { focus });
    if (focus) { this.emit('focus', { x: p.x, z: p.z }); this.emit('hitstop', { t: 0.06 }); }
  }

  hurt(dmg, src) {
    const p = this.p;
    if (p.iframes > 0 || this.state !== 'play') return;
    if (p.shieldUp) {
      p.shieldUp = false; p.iframes = 0.7;
      this.emit('block', { x: p.x, z: p.z });
      return;
    }
    dmg = Math.round(dmg);
    p.hp -= dmg; p.iframes = 0.9; p.hurtT = 0.3; p.blinkT = 0.9;
    this.combo = 0;
    this.emit('hurt', { amount: dmg, x: p.x, z: p.z });
    if (src) { const d = Math.hypot(p.x - src.x, p.z - src.z) || 1; p.vx += ((p.x - src.x) / d) * 6; p.vz += ((p.z - src.z) / d) * 6; }
    if (p.hp <= 0) {
      if (p.revives > 0) {
        p.revives--; p.hp = this.s.maxHp * 0.5; p.iframes = 2.5;
        for (const b of this.bullets) b.dead = true;
        this.emit('revive', { x: p.x, z: p.z });
        for (const e of this.enemies) this.push(e, p, 4);
      } else {
        p.hp = 0; this.state = 'dead';
        this.emit('dead');
      }
    }
  }

  // ------------------------------------------------------------ enemies
  push(e, from, force) {
    if (e.boss) return;
    const d = Math.hypot(e.x - from.x, e.z - from.z) || 1;
    e.vx += ((e.x - from.x) / d) * force; e.vz += ((e.z - from.z) / d) * force;
  }

  updateEnemy(e, dt) {
    if (e.dead) return;
    e.flash = Math.max(0, e.flash - dt * 6);
    e.contactCd = Math.max(0, e.contactCd - dt);
    if (e.spawnT > 0) { e.spawnT -= dt; return; }
    this.tickStatus(e, dt);
    if (e.dead) return;
    // knockback decays
    e.x += e.vx * dt; e.z += e.vz * dt;
    e.vx *= Math.exp(-dt * 9); e.vz *= Math.exp(-dt * 9);
    if (e.freezeT > 0) { e.freezeT -= dt; this.collide(e, e.r, !e.fly); return; }
    const slow = e.slowT > 0 ? 0.62 : 1;
    const p = this.p;
    const d = dist(e, p);
    const toP = [(p.x - e.x) / (d || 1), (p.z - e.z) / (d || 1)];
    const def = e.def;
    let mvx = 0, mvz = 0, sp = e.speed * slow;
    e.t -= dt; e.cd -= dt * slow;

    if (e.boss) { this.updateBoss(e, dt, slow, d, toP); }
    else switch (def.ai) {
      case 'chase': { [mvx, mvz] = this.steer(e); break; }
      case 'bat': {
        e.wob += dt * 3;
        const side = Math.sin(e.wob * 1.7) * 0.9;
        mvx = toP[0] + -toP[1] * side; mvz = toP[1] + toP[0] * side;
        if (e.cd <= 0) { e.cd = 2.2 + this.rng(); e.burst = 0.35; }
        if (e.burst > 0) { e.burst -= dt; sp *= 2.4; }
        break;
      }
      case 'hop': {
        e.hopT -= dt;
        if (e.hopT <= 0) { e.hopT = 1.05; e.hop = 0.38; e.hopDir = this.steer(e); }
        if (e.hop > 0) { e.hop -= dt; [mvx, mvz] = e.hopDir; sp *= 2.3; }
        break;
      }
      case 'shooter': {
        if (e.state === 'aim') {
          if (e.t <= 0) {
            const spread = e.elite ? [-0.25, 0, 0.25] : [0];
            for (const o of spread) this.fire(e, Math.atan2(p.x - e.x, p.z - e.z) + o, 6.8, def.bullet);
            e.state = 'move'; e.cd = def.cd;
          }
        } else {
          if (d > 6.5 || !this.sight(e, p)) [mvx, mvz] = this.steer(e);
          else if (d < 3.4) { mvx = -toP[0]; mvz = -toP[1]; }
          else { mvx = -toP[1] * 0.4 * Math.sin(this.time + e.id); mvz = toP[0] * 0.4 * Math.sin(this.time + e.id); }
          if (e.cd <= 0 && this.sight(e, p)) { e.state = 'aim'; e.t = 0.55; e.aim = Math.atan2(p.x - e.x, p.z - e.z); }
        }
        break;
      }
      case 'turret': {
        if (e.state === 'aim') {
          if (e.t <= 0) {
            e.alt = !e.alt;
            const base = Math.atan2(p.x - e.x, p.z - e.z);
            if (e.alt) { const n = e.elite ? 12 : 8; for (let i = 0; i < n; i++) this.fire(e, (i / n) * TAU + (e.id % 3) * 0.2, 4.4, def.bullet); }
            else for (const o of e.elite ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.3, 0, 0.3]) this.fire(e, base + o, 5.6, def.bullet);
            e.state = 'move'; e.cd = def.cd;
          }
        } else if (e.cd <= 0) { e.state = 'aim'; e.t = 0.6; }
        break;
      }
      case 'bomber': {
        if (d > 5.5) [mvx, mvz] = this.steer(e);
        else if (d < 3.5) { mvx = -toP[0]; mvz = -toP[1]; }
        if (e.cd <= 0) {
          e.cd = def.cd;
          const n = e.elite ? 3 : 1;
          for (let i = 0; i < n; i++) {
            const ox = i ? (this.rng() - 0.5) * 3 : 0, oz = i ? (this.rng() - 0.5) * 3 : 0;
            this.bomb(e, p.x + p.vx * 0.5 + ox, p.z + p.vz * 0.5 + oz, 1.25, def.bullet, 1.1);
          }
          e.throwAnim = 0.4;
        }
        break;
      }
      case 'summoner': {
        if (e.cd <= 0) {
          e.cd = def.cd;
          const count = this.enemies.filter((q) => !q.dead).length;
          if (count < 16) for (let i = 0; i < (e.elite ? 3 : 2); i++) {
            const a = this.rng() * TAU;
            const q = this.spawn('bat', clamp(e.x + Math.cos(a) * 1.2, 0.5, W - 0.5), clamp(e.z + Math.sin(a) * 1.2, 0.5, H - 0.5), { delay: 0.5, minion: true });
            q.xpless = true;
          }
          for (let i = 0; i < 4; i++) this.fire(e, (i / 4) * TAU + this.time, 3.2, def.bullet);
          e.castAnim = 0.6;
        }
        e.t -= 0;
        if (e.t <= 0) {
          e.t = 3.5 + this.rng() * 2;
          // drift to a spot away from the player
          e.goal = [1 + this.rng() * (W - 2), 1 + this.rng() * 7];
        }
        if (e.goal) { const gx = e.goal[0] - e.x, gz = e.goal[1] - e.z, gl = Math.hypot(gx, gz); if (gl > 0.3) { mvx = gx / gl; mvz = gz / gl; } }
        break;
      }
      case 'charger': {
        if (e.state === 'wind') {
          if (e.t <= 0) { e.state = 'charge'; e.t = 0.7; }
        } else if (e.state === 'charge') {
          sp = 10; mvx = Math.sin(e.aim); mvz = Math.cos(e.aim);
          const bx = e.x, bz = e.z;
          e.x += mvx * sp * dt; e.z += mvz * sp * dt;
          this.collide(e, e.r);
          const stuck = Math.hypot(e.x - bx, e.z - bz) < sp * dt * 0.4;
          if (e.t <= 0 || stuck) { e.state = 'stun'; e.t = stuck ? 1.1 : 0.6; if (stuck) this.emit('thud', { x: e.x, z: e.z }); }
          mvx = mvz = 0;
        } else if (e.state === 'stun') {
          if (e.t <= 0) { e.state = 'move'; e.cd = def.cd; }
        } else {
          [mvx, mvz] = this.steer(e); sp *= 0.8;
          if (e.cd <= 0 && d < 7 && this.sight(e, p)) { e.state = 'wind'; e.t = 0.75; e.aim = Math.atan2(p.x - e.x, p.z - e.z); }
        }
        break;
      }
    }
    if (mvx || mvz) {
      e.x += mvx * sp * dt; e.z += mvz * sp * dt;
      e.face = Math.atan2(mvx, mvz);
    }
    if (['aim', 'wind'].includes(e.state) || def.ai === 'turret') e.face = Math.atan2(p.x - e.x, p.z - e.z);
    if (e.throwAnim) e.throwAnim = Math.max(0, e.throwAnim - dt);
    if (e.castAnim) e.castAnim = Math.max(0, e.castAnim - dt);
    e.moving = !!(mvx || mvz);
    if (!e.fly) this.collide(e, e.r); else { e.x = clamp(e.x, 0.3, W - 0.3); e.z = clamp(e.z, 0.3, H - 0.3); }

    // touching the player
    if (d < e.r + P_R + 0.05) {
      if (this.p.dashT > 0) this.nearMiss();
      else if (e.contactCd <= 0) { this.hurt(e.contact * (e.state === 'charge' ? 1.5 : 1), e); e.contactCd = 0.8; }
    }
  }

  separate() {
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dead || a.spawnT > 0) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.dead || b.spawnT > 0 || a.fly !== b.fly) continue;
        const dx = b.x - a.x, dz = b.z - a.z, rr = a.r + b.r;
        const d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr || d2 < 1e-6) continue;
        const d = Math.sqrt(d2), push = (rr - d) / 2;
        const wa = a.boss ? 0 : b.boss ? 2 : 1, wb = b.boss ? 0 : a.boss ? 2 : 1;
        a.x -= (dx / d) * push * wa; a.z -= (dz / d) * push * wa;
        b.x += (dx / d) * push * wb; b.z += (dz / d) * push * wb;
      }
    }
  }

  fire(e, a, speed, dmg, o = {}) {
    const C = this.C;
    this.bullets.push({ x: e.x + Math.sin(a) * (e.r * 0.8), z: e.z + Math.cos(a) * (e.r * 0.8), vx: Math.sin(a) * speed, vz: Math.cos(a) * speed,
      r: o.r || 0.18, dmg: dmg * C.dmgMul * (1 + this.room * 0.04), life: o.life || 6, kind: o.kind || 'orb', ...o });
  }
  bomb(e, x, z, r, dmg, delay) {
    x = clamp(x, 0.5, W - 0.5); z = clamp(z, 0.5, H - 0.5);
    this.bombs.push({ x, z, sx: e.x, sz: e.z, r, dmg: dmg * this.C.dmgMul * (1 + this.room * 0.04), t: delay, total: delay });
  }

  // ------------------------------------------------------------ bosses
  updateBoss(e, dt, slow, d, toP) {
    const B = e.def, p = this.p;
    if (B.phase2 && e.phase === 1 && e.hp < e.maxHp * 0.5) {
      e.phase = 2; e.state = 'walk'; e.t = 1.2;
      this.emit('phase2', { x: e.x, z: e.z });
      for (const b of this.bullets) b.dead = true;
    }
    const fast = e.phase === 2 ? 0.7 : 1;
    if (e.state === 'walk') {
      const [sx, sz] = this.steer(e);
      if (d > 2.5) { e.x += sx * e.speed * slow * dt; e.z += sz * e.speed * slow * dt; e.face = Math.atan2(sx, sz); e.moving = true; }
      if (e.t <= 0) {
        e.pattern = B.patterns[e.patternI++ % B.patterns.length];
        e.state = 'pattern'; e.sub = 0; e.t = 0; e.pt = 0;
        this.emit('bossmove', { pattern: e.pattern });
      }
      return;
    }
    e.moving = false;
    e.pt += dt;
    const done = () => { e.state = 'walk'; e.t = (1.3 + this.rng() * 0.8) * fast; };
    const aimAt = () => Math.atan2(p.x - e.x, p.z - e.z);
    const dmg = 85;
    switch (e.pattern) {
      case 'spiral': {
        if (e.t <= 0) {
          e.t = 0.085 * fast;
          const arms = e.phase === 2 ? 3 : 2;
          for (let k = 0; k < arms; k++) this.fire(e, e.pt * 2.4 + (k / arms) * TAU, 4.2, dmg);
        }
        if (e.pt > 3.2) done();
        break;
      }
      case 'ring': {
        if (e.t <= 0 && e.sub < 3) {
          e.t = 0.55 * fast; e.sub++;
          const n = 16;
          for (let i = 0; i < n; i++) this.fire(e, (i / n) * TAU + e.sub * 0.2, 4, dmg);
        }
        if (e.sub >= 3 && e.t <= 0) done();
        break;
      }
      case 'slam': {
        if (e.sub === 0) { e.sub = 1; e.jumpFrom = [e.x, e.z]; e.jumpTo = [clamp(p.x, 1.5, W - 1.5), clamp(p.z, 1.5, H - 1.5)]; e.t = 1.0; this.bombs.push({ x: e.jumpTo[0], z: e.jumpTo[1], r: 2.1, dmg: dmg * 1.4 * this.C.dmgMul, t: 1.0, total: 1.0, boss: true }); e.jump = 0; }
        if (e.sub === 1) {
          e.jump = 1 - Math.max(0, e.t) / 1.0;
          e.x = e.jumpFrom[0] + (e.jumpTo[0] - e.jumpFrom[0]) * e.jump;
          e.z = e.jumpFrom[1] + (e.jumpTo[1] - e.jumpFrom[1]) * e.jump;
          if (e.t <= 0) {
            e.sub = 2; e.jump = 0; e.t = 0.6;
            for (let i = 0; i < 12; i++) this.fire(e, (i / 12) * TAU, 4.5, dmg);
            this.emit('slam', { x: e.x, z: e.z });
          }
        }
        if (e.sub === 2 && e.t <= 0) done();
        break;
      }
      case 'summon': {
        if (e.sub === 0) {
          e.sub = 1; e.t = 0.9; e.castAnim = 0.9;
          const n = e.phase === 2 ? 4 : 3;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU;
            const q = this.spawn(B.minion, clamp(e.x + Math.cos(a) * 2.2, 0.6, W - 0.6), clamp(e.z + Math.sin(a) * 2.2, 0.6, H - 0.6), { delay: 0.8, minion: true });
            q.xpless = true;
          }
        }
        if (e.t <= 0) done();
        break;
      }
      case 'charge': {
        if (e.sub % 2 === 0 && e.sub < 6) { e.sub++; e.aim = aimAt(); e.t = 0.65 * fast; e.state2 = 'wind'; }
        else if (e.sub % 2 === 1) {
          if (e.state2 === 'wind' && e.t <= 0) { e.state2 = 'go'; e.t = 0.75; }
          if (e.state2 === 'go') {
            const bx = e.x, bz = e.z;
            e.x += Math.sin(e.aim) * 11 * dt; e.z += Math.cos(e.aim) * 11 * dt;
            this.collide(e, e.r);
            if (e.t <= 0 || Math.hypot(e.x - bx, e.z - bz) < 11 * dt * 0.3) { e.sub++; this.emit('thud', { x: e.x, z: e.z }); }
          }
        }
        e.charging = e.state2 === 'go' && e.sub % 2 === 1;
        if (e.sub >= 6) { e.charging = false; done(); }
        break;
      }
      case 'axes': {
        if (e.sub === 0) {
          e.sub = 1; e.t = 2.6; e.throwAnim = 0.5;
          const a0 = aimAt();
          for (const o of e.phase === 2 ? [-0.6, -0.3, 0, 0.3, 0.6] : [-0.45, 0, 0.45]) this.fire(e, a0 + o, 7, dmg * 1.1, { kind: 'axe', r: 0.35, owner: e, out: 0.9, life: 4 });
        }
        if (e.t <= 0) done();
        break;
      }
      case 'fan': {
        if (e.t <= 0 && e.sub < 3) {
          e.t = 0.45 * fast; e.sub++;
          const a0 = aimAt();
          for (let i = -3; i <= 3; i++) this.fire(e, a0 + i * 0.16, 6, dmg);
        }
        if (e.sub >= 3 && e.t <= 0) done();
        break;
      }
      case 'bombs': {
        if (e.sub === 0) {
          e.sub = 1; e.t = 1.6; e.throwAnim = 0.5;
          for (let i = 0; i < 6; i++) this.bomb(e, p.x + (this.rng() - 0.5) * 5, p.z + (this.rng() - 0.5) * 5, 1.3, dmg * 1.2, 1.0 + i * 0.12);
        }
        if (e.t <= 0) done();
        break;
      }
      case 'wave': {
        if (e.t <= 0 && e.sub < (e.phase === 2 ? 3 : 2)) {
          e.t = 0.7 * fast; e.sub++; e.swing = 0.4;
          const a0 = aimAt();
          for (let i = -4; i <= 4; i++) this.fire(e, a0 + i * 0.13, 4.6, dmg * 1.2, { r: 0.3, kind: 'wave' });
        }
        if (e.sub >= (e.phase === 2 ? 3 : 2) && e.t <= 0) done();
        break;
      }
      case 'blink': {
        if (e.sub === 0) {
          e.sub = 1; e.t = 0.7;
          const a = this.rng() * TAU;
          e.blinkTo = [clamp(p.x + Math.cos(a) * 2.8, 1.2, W - 1.2), clamp(p.z + Math.sin(a) * 2.8, 1.2, H - 1.2)];
          this.emit('blinkwarn', { x: e.blinkTo[0], z: e.blinkTo[1] });
        } else if (e.sub === 1 && e.t <= 0) {
          e.x = e.blinkTo[0]; e.z = e.blinkTo[1]; e.sub = 2; e.t = 0.5;
          this.emit('blink', { x: e.x, z: e.z });
          for (let i = 0; i < 10; i++) this.fire(e, (i / 10) * TAU, 4.6, dmg);
        } else if (e.sub === 2 && e.t <= 0) done();
        break;
      }
      case 'laser': {
        if (e.sub === 0) {
          e.sub = 1;
          const n = e.phase === 2 ? 6 : 4, a0 = aimAt() + Math.PI / n;
          for (let i = 0; i < n; i++) this.lasers.push({ owner: e, a: a0 + (i / n) * TAU, warn: 1.1, on: 1.6, spin: e.phase === 2 ? 0.55 : 0.4, dmg: dmg * 1.3 * this.C.dmgMul });
          e.t = 2.9;
        }
        if (e.t <= 0) done();
        break;
      }
    }
  }

  // ------------------------------------------------------------ projectiles
  updateArrows(dt) {
    const s = this.s;
    for (const a of this.arrows) {
      if (a.dead) continue;
      a.life -= dt;
      if (a.life <= 0) { a.dead = true; continue; }
      const steps = 3;
      for (let k = 0; k < steps && !a.dead; k++) {
        const nx = a.x + a.vx * dt / steps, nz = a.z + a.vz * dt / steps;
        const c = this.cell(nx, nz);
        if (c === ROCK || c === POT) {
          if (c === POT) this.breakPot(nx, nz);
          if (a.bounce > 0 && c === ROCK) {
            a.bounce--;
            if (s.fx.pinball) a.dmg *= 1.3;
            const cx = this.cell(nx, a.z), cz = this.cell(a.x, nz);
            if (cx === ROCK || cx === POT) a.vx = -a.vx;
            if (cz === ROCK || cz === POT) a.vz = -a.vz;
            if (!(cx === ROCK || cx === POT) && !(cz === ROCK || cz === POT)) { a.vx = -a.vx; a.vz = -a.vz; }
            a.hit.clear();
            this.emit('bounce', { x: a.x, z: a.z });
            continue;
          }
          a.dead = true; this.emit('spark', { x: a.x, z: a.z });
          if (this.hero.id === 'nova') this.splash(a, a);
          break;
        }
        a.x = nx; a.z = nz;
        const hr = 0.12 * a.size;
        for (const e of this.enemies) {
          if (e.dead || e.spawnT > 0 || a.hit.has(e.id)) continue;
          if (Math.hypot(e.x - a.x, e.z - a.z) > e.r + hr) continue;
          a.hit.add(e.id);
          this.arrowHit(a, e);
          if (a.rico > 0) {
            const next = this.nearest(e, 4.5, a.hit);
            if (next) {
              a.rico--;
              if (s.fx.pinball) a.dmg *= 1.3;
              const sp = Math.hypot(a.vx, a.vz), dd = dist(e, next) || 1;
              a.vx = ((next.x - e.x) / dd) * sp; a.vz = ((next.z - e.z) / dd) * sp;
              a.x = e.x; a.z = e.z;
              break;
            }
          }
          if (a.pierce > 0) { a.pierce--; continue; }
          a.dead = true;
          break;
        }
      }
    }
    this.arrows = this.arrows.filter((a) => !a.dead);
  }

  nearest(from, range, exclude) {
    let best = null, bd = range;
    for (const e of this.enemies) {
      if (e.dead || e.spawnT > 0 || e === from || exclude?.has(e.id)) continue;
      const d = dist(e, from);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  arrowHit(a, e) {
    const s = this.s;
    if (a.kind === 'pet') { this.damage(e, a.dmg, { crit: false }); return; }
    if (s.headshot && !e.boss && !e.elite && this.rng() < s.headshot) {
      this.damage(e, e.hp + 1, { crit: true, label: '급소!' });
      return;
    }
    const wasFrozen = e.freezeT > 0;
    this.damage(e, a.dmg, { crit: a.crit, focus: a.focus });
    if (!e.boss && s.knock) this.push(e, { x: e.x - a.vx, z: e.z - a.vz }, s.knock * 6);
    if (this.hero.id === 'nova') this.splash(a, e);
    this.applyElements(e, a.dmg, wasFrozen);
  }

  splash(a, center) {
    const r = 1.1;
    for (const q of this.enemies) {
      if (q.dead || q === center || q.spawnT > 0) continue;
      if (Math.hypot(q.x - center.x, q.z - center.z) < r + q.r) this.damage(q, a.dmg * this.s.splash, { small: true });
    }
    this.emit('splash', { x: center.x, z: center.z, r });
  }

  applyElements(e, base, wasFrozen) {
    const s = this.s, el = s.el, m = s.elemMul;
    if (e.dead) {
      return;
    }
    if (el.fire) {
      if (s.fx.steam && wasFrozen) {
        e.freezeT = 0;
        this.explode(e.x, e.z, 1.8, this.atk * 1.5, '#ffffff', 'steam');
      }
      e.burn = 3; e.burnDps = Math.max(e.burnDps, this.atk * 0.25 * el.fire * m);
    }
    if (el.poison) { e.poison = Math.min(8, e.poison + 1); e.poisonT = 5; e.poisonDps = this.atk * 0.07 * el.poison * m; }
    if (el.ice) {
      e.slowT = 2;
      e.frost += 34 * el.ice * m;
      if (e.frost >= 100 && !e.boss) { e.frost = 0; e.freezeT = 1.5; this.emit('freeze', { e }); }
      else if (e.frost >= 100) { e.frost = 0; e.slowT = 3; }
    }
    if (el.bolt) this.chain(e, base);
  }

  chain(e, base) {
    const s = this.s;
    let jumps = 1 + s.el.bolt + (s.fx.supercon ? 2 : 0);
    const hit = new Set([e.id]);
    let from = e;
    const pts = [[e.x, e.z]];
    while (jumps-- > 0) {
      const next = this.nearest(from, 3.4, hit);
      if (!next) break;
      hit.add(next.id);
      let dmg = base * 0.42 * s.elemMul;
      if (s.fx.supercon && (next.slowT > 0 || next.freezeT > 0)) dmg *= 2;
      if (s.fx.plasma && next.burn > 0 && !(next.plasmaCd > this.time)) {
        next.plasmaCd = this.time + 0.6;
        this.explode(next.x, next.z, 1.3, this.atk * 0.6, '#ff8a3d', 'plasma');
      }
      this.damage(next, dmg, { color: '#ffe14a', small: true });
      if (s.fx.plasma && !next.dead) { next.burn = 3; next.burnDps = Math.max(next.burnDps, this.atk * 0.25 * s.elemMul); }
      pts.push([next.x, next.z]);
      from = next;
    }
    if (pts.length > 1) this.emit('chain', { pts });
  }

  explode(x, z, r, dmg, color, kind = 'boom') {
    for (const q of this.enemies) {
      if (q.dead || q.spawnT > 0) continue;
      if (Math.hypot(q.x - x, q.z - z) < r + q.r) this.damage(q, dmg, { color, small: true });
    }
    this.emit('explode', { x, z, r, color, kind });
  }

  tickStatus(e, dt) {
    let dps = 0;
    if (e.burn > 0) { e.burn -= dt; dps += e.burnDps; if (e.burn <= 0) e.burnDps = 0; }
    if (e.poison > 0) { e.poisonT -= dt; dps += e.poison * (e.poisonDps || 0); if (e.poisonT <= 0) e.poison = 0; }
    if (e.slowT > 0) e.slowT -= dt;
    if (!dps) return;
    e.dot += dps * dt;
    e.dotT -= dt;
    if (e.dotT <= 0) {
      e.dotT = 0.33;
      const amount = e.dot; e.dot = 0;
      this.damage(e, amount, { color: e.poison > 0 && e.burn <= 0 ? '#8de04a' : '#ff8a3d', small: true, dot: true });
    }
  }

  damage(e, amount, o = {}) {
    if (e.dead || e.spawnT > 0) return;
    amount = Math.max(1, Math.round(amount));
    if (e.freezeT > 0) amount = Math.round(amount * 1.2);
    e.hp -= amount;
    if (!o.dot) e.flash = 1;
    this.emit('dmg', { x: e.x, z: e.z, h: e.height, amount, crit: o.crit, focus: o.focus, color: o.color, small: o.small, label: o.label });
    if (o.crit && !o.small) this.emit('hitstop', { t: 0.035 });
    if (e.hp <= 0) this.kill(e);
  }

  kill(e) {
    e.dead = true; e.hp = 0;
    this.kills++;
    this.combo++; this.comboT = 2.2;
    if ([5, 10, 20, 30, 50].includes(this.combo)) this.emit('combo', { n: this.combo });
    const s = this.s;
    if (s.lifesteal) this.p.hp = Math.min(s.maxHp, this.p.hp + s.maxHp * s.lifesteal);
    this.emit('kill', { e });
    if (e.elite || e.boss) this.emit('hitstop', { t: e.boss ? 0.25 : 0.1 });
    if (s.fx.plague && e.poison > 0) {
      for (const q of this.enemies) {
        if (q.dead || Math.hypot(q.x - e.x, q.z - e.z) > 2.5) continue;
        q.poison = Math.min(8, q.poison + e.poison); q.poisonT = 5; q.poisonDps = e.poisonDps;
        q.burn = 3; q.burnDps = Math.max(q.burnDps, this.atk * 0.25 * s.elemMul);
      }
      this.emit('explode', { x: e.x, z: e.z, r: 2.5, color: '#8de04a', kind: 'plague' });
    }
    // drops
    const cm = 1 + this.chapter * 0.7;
    if (!e.xpless) {
      const xp = (e.def.xp || 10) * cm * (e.elite ? 3 : 1);
      const gems = Math.min(6, Math.max(1, Math.round(xp / 8)));
      for (let k = 0; k < gems; k++) this.drop('xp', e, xp / gems);
      const gold = e.boss ? 40 : Math.round((this.rng() * 2.2 + (e.elite ? 6 : 0.4)) * cm) + (this.combo >= 5 ? 1 : 0);
      for (let k = 0; k < Math.min(gold, 12); k++) this.drop('gold', e, gold / Math.min(gold, 12));
      if (this.rng() < (e.elite ? 0.5 : 0.05)) this.drop('heart', e, 1);
    }
    if (e.def.split) for (let k = 0; k < 2; k++) {
      const q = this.spawn(e.def.split, e.x + (k ? 0.4 : -0.4), e.z, { delay: 0.05 });
      q.vx = (k ? 1 : -1) * 3;
    }
    if (e.boss) {
      for (const b of this.bullets) b.dead = true;
      this.lasers.length = 0;
      for (const q of this.enemies) if (!q.dead && q.minion) { q.dead = true; this.emit('kill', { e: q }); }
    }
  }

  drop(kind, e, value) {
    const a = this.rng() * TAU, r = 0.3 + this.rng() * 0.9;
    this.pickups.push({ kind, value, x: clamp(e.x + Math.cos(a) * r, 0.4, W - 0.4), z: clamp(e.z + Math.sin(a) * r, 0.4, H - 0.4), t: 0, magnet: false, vy: 3 + this.rng() * 2, y: 0.4 });
  }

  breakPot(x, z) {
    const i = Math.floor(x), j = Math.floor(z);
    if (this.grid[j * W + i] !== POT) return;
    this.grid[j * W + i] = FLOOR;
    this.emit('pot', { x: i + 0.5, z: j + 0.5 });
    const n = 3 + Math.floor(this.rng() * 4);
    for (let k = 0; k < n; k++) this.drop('gold', { x: i + 0.5, z: j + 0.5 }, 1);
    if (this.rng() < 0.25) this.drop('heart', { x: i + 0.5, z: j + 0.5 }, 1);
    this.flowT = 0;
  }

  nearMiss() {
    const p = this.p;
    if (p.perfectUsed) return;
    p.perfectUsed = true;
    // the refund has a cooldown, so rolling back and forth through a crowd is not endless safety
    if (this.time < (p.perfectCd || 0)) return;
    p.perfectCd = this.time + 2;
    p.charges = Math.min(this.s.dashMax, p.charges + 1);
    this.slow = 0.55; this.slowK = 0.25;
    p.focusReady = true; p.sinceDash = -0.3;
    this.emit('perfect', { x: p.x, z: p.z });
    if (this.s.nova) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        this.arrows.push({ x: p.x, z: p.z, vx: Math.sin(a) * 15, vz: Math.cos(a) * 15, dmg: this.atk * 1.2, crit: false, focus: false,
          pierce: 1, bounce: 0, rico: 0, hit: new Set(), size: 1.2, life: 1.2, kind: 'arrow' });
      }
    }
  }

  updateBullets(dt) {
    const p = this.p;
    for (const b of this.bullets) {
      if (b.dead) continue;
      b.life -= dt;
      if (b.kind === 'axe') {
        // boomerang: flies out, then comes back to its thrower
        b.out -= dt;
        b.spin = (b.spin || 0) + dt * 14;
        if (b.out <= 0 && b.owner && !b.owner.dead) {
          const dx = b.owner.x - b.x, dz = b.owner.z - b.z, d = Math.hypot(dx, dz) || 1;
          b.vx += (dx / d) * 22 * dt; b.vz += (dz / d) * 22 * dt;
          const sp = Math.hypot(b.vx, b.vz); if (sp > 9) { b.vx *= 9 / sp; b.vz *= 9 / sp; }
          if (d < 0.8) b.dead = true;
        }
      }
      b.x += b.vx * dt; b.z += b.vz * dt;
      const c = this.cell(b.x, b.z);
      if (b.life <= 0 || ((c === ROCK || c === POT) && b.kind !== 'axe' && b.kind !== 'wave') || b.x < -1 || b.z < -1 || b.x > W + 1 || b.z > H + 1) { b.dead = true; if (c === ROCK) this.emit('spark', { x: b.x, z: b.z, enemy: true }); continue; }
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (p.dashT > 0 && d < b.r + P_R + 0.45) this.nearMiss();
      if (d < b.r + P_R * 0.85) {
        if (p.iframes > 0) continue;
        this.hurt(b.dmg, b); b.dead = true;
      }
    }
    this.bullets = this.bullets.filter((b) => !b.dead);
    // bombs and boss slams: warn on the ground, then go off
    for (const m of this.bombs) {
      m.t -= dt;
      if (m.t <= 0) {
        m.dead = true;
        if (Math.hypot(p.x - m.x, p.z - m.z) < m.r + P_R * 0.5) {
          if (p.dashT > 0) this.nearMiss(); else this.hurt(m.dmg, m);
        }
        this.emit('explode', { x: m.x, z: m.z, r: m.r, color: m.boss ? '#c9a27a' : '#ff9a4a', kind: m.boss ? 'slam' : 'bomb', enemy: true });
      }
    }
    this.bombs = this.bombs.filter((m) => !m.dead);
    for (const L of this.lasers) {
      if (L.owner.dead) { L.dead = true; continue; }
      if (L.warn > 0) { L.warn -= dt; continue; }
      L.on -= dt; L.a += L.spin * dt;
      if (L.on <= 0) { L.dead = true; continue; }
      // distance from the player to the beam
      const ox = L.owner.x, oz = L.owner.z, dx = Math.sin(L.a), dz = Math.cos(L.a);
      const t = (p.x - ox) * dx + (p.z - oz) * dz;
      if (t > 0) {
        const perp = Math.abs((p.x - ox) * dz - (p.z - oz) * dx);
        if (perp < 0.45) { if (p.dashT > 0) this.nearMiss(); else this.hurt(L.dmg, { x: ox + dx * t, z: oz + dz * t }); }
      }
    }
    this.lasers = this.lasers.filter((L) => !L.dead);
  }

  // ------------------------------------------------------------ helpers: blades, pets, meteors, fire patches
  updateHelpers(dt) {
    const s = this.s, p = this.p;
    if (s.blades) {
      const storm = p.stormT > 0;
      this.bladeAngle += dt * (storm ? 7 : 3.4);
      const R = storm ? 1.9 : 1.3;
      this.bladeR = R;
      for (let i = 0; i < s.blades; i++) {
        const a = this.bladeAngle + (i / s.blades) * TAU;
        const bx = p.x + Math.sin(a) * R, bz = p.z + Math.cos(a) * R;
        for (const e of this.enemies) {
          if (e.dead || e.spawnT > 0) continue;
          if (Math.hypot(e.x - bx, e.z - bz) > e.r + (storm ? 0.4 : 0.28)) continue;
          if ((e.bladeCd[i] || 0) > this.time) continue;
          e.bladeCd[i] = this.time + 0.35;
          this.damage(e, this.atk * (storm ? 0.6 : 0.32), { small: true, color: '#ffe9a0' });
        }
        for (const b of this.bullets) if (!b.dead && b.kind === 'orb' && Math.hypot(b.x - bx, b.z - bz) < b.r + 0.25) { b.dead = true; this.emit('spark', { x: b.x, z: b.z }); }
      }
    }
    if (s.pets && !this.cleared) {
      this.petT -= dt;
      if (this.petT <= 0) {
        this.petT = 1.0 / s.pets;
        const t = this.target();
        if (t) {
          const n = Math.floor(this.time * 7) % s.pets;
          const a0 = this.time * 1.5 + (n / s.pets) * TAU;
          const px = p.x + Math.sin(a0) * 0.9, pz = p.z + Math.cos(a0) * 0.9;
          const a = Math.atan2(t.x - px, t.z - pz);
          this.arrows.push({ x: px, z: pz, vx: Math.sin(a) * 12, vz: Math.cos(a) * 12, dmg: this.atk * 0.4, crit: false, focus: false,
            pierce: 0, bounce: 0, rico: 0, hit: new Set(), size: 0.8, life: 1.6, kind: 'pet' });
        }
      }
    }
    if (s.meteor && !this.cleared) {
      this.meteorT -= dt;
      if (this.meteorT <= 0) {
        this.meteorT = s.meteor >= 2 ? 3.2 : 4.6;
        const live = this.enemies.filter((e) => !e.dead && e.spawnT <= 0);
        const n = s.fx.starfall ? 3 : 1;
        for (let k = 0; k < n && live.length; k++) {
          const t = live[Math.floor(this.rng() * live.length)];
          this.meteors.push({ x: t.x + (k ? (this.rng() - 0.5) * 2 : 0), z: t.z + (k ? (this.rng() - 0.5) * 2 : 0), t: 0.55 + k * 0.15, total: 0.55 + k * 0.15 });
        }
      }
    }
    for (const m of this.meteors) {
      m.t -= dt;
      if (m.t <= 0) { m.dead = true; this.explode(m.x, m.z, 1.5, this.atk * 1.8, '#ffe9a0', 'meteor'); }
    }
    this.meteors = this.meteors.filter((m) => !m.dead);
    for (const h of this.hazards) {
      h.t -= dt; h.tick -= dt;
      if (h.tick <= 0) {
        h.tick = 0.3;
        for (const e of this.enemies) if (!e.dead && e.spawnT <= 0 && !e.fly && Math.hypot(e.x - h.x, e.z - h.z) < h.r + e.r) this.damage(e, h.dps * 0.3, { small: true, color: '#ff8a3d', dot: true });
      }
    }
    this.hazards = this.hazards.filter((h) => h.t > 0);
  }

  updateEffects() {}

  updatePickups(dt) {
    const p = this.p, s = this.s;
    for (const q of this.pickups) {
      q.t += dt;
      if (q.y > 0 || q.vy > 0) { q.vy -= 14 * dt; q.y = Math.max(0, q.y + q.vy * dt); if (q.y === 0) q.vy = 0; }
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      const reach = q.kind === 'heart' ? 0.7 : s.magnet;
      if ((q.magnet && q.t > 0.35) || (d < reach && q.t > 0.4 && (q.kind !== 'heart' || p.hp < s.maxHp))) {
        const sp = 9 + q.t * 8;
        q.x += ((p.x - q.x) / (d || 1)) * Math.min(d, sp * dt);
        q.z += ((p.z - q.z) / (d || 1)) * Math.min(d, sp * dt);
      }
      if (d < 0.4 && q.t > 0.35) {
        if (q.kind === 'heart' && p.hp >= s.maxHp && !q.magnet) continue;
        q.dead = true;
        if (q.kind === 'xp') { this.addXp(q.value); this.emit('xp'); }
        else if (q.kind === 'gold') { this.gold += q.value; this.emit('coin'); }
        else if (q.kind === 'heart') {
          const amt = s.maxHp * 0.12;
          p.hp = Math.min(s.maxHp, p.hp + amt);
          this.emit('heal', { amount: amt, x: p.x, z: p.z });
        }
      }
    }
    this.pickups = this.pickups.filter((q) => !q.dead);
    // props in rest rooms
    for (const pr of this.props) {
      if (pr.used || Math.hypot(pr.x - p.x, pr.z - p.z) > 1.0) continue;
      if (pr.type === 'chest') { pr.used = true; this.extraCards.push({ reason: 'chest', minRarity: 'rare' }); this.emit('chest', { x: pr.x, z: pr.z }); }
      if (pr.type === 'spring') {
        pr.used = true;
        const amt = s.maxHp * 0.4;
        p.hp = Math.min(s.maxHp, p.hp + amt);
        this.emit('heal', { amount: amt, x: p.x, z: p.z }); this.emit('spring');
      }
      if (pr.type === 'shop' && !pr.near) { pr.near = true; this.emit('shop'); }
    }
    for (const pr of this.props) if (pr.type === 'shop' && pr.near && Math.hypot(pr.x - p.x, pr.z - p.z) > 1.6) pr.near = false;
  }

  // called by the screen after the door fade
  goThrough() {
    this.state = 'play';
    this.enterRoom(this.doorKind);
  }

  // coins kept for the next run
  coinsEarned() {
    return Math.round(this.gold * 0.6 + this.roomsCleared * 6 + this.bossesBeaten * 120 + (this.won ? 300 : 0));
  }
}
