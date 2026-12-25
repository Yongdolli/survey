// Game simulation. Pure logic with no rendering, so it can also run headless
// (see tools/balance.mjs). The renderer reads state and consumes `events`.
import {
  BASE, TOWERS, TOWER_ORDER, ENEMIES, WAVES, SELL_RATE, BETWEEN_WAVES, METEOR, TILE,
  CARDS, POSSESS, makePiece, hpScale, makeWave, EVENTS, ABILITY, RULES,
  EVOLUTIONS, evolutionOf, FEVER, COMBO, CONTRACTS, CONTRACT_REWARDS,
} from './data.js';
import { Board, tileToWorld, worldToTile, rng, inGrid, GRID_W, MAPS, MAP_ORDER } from './map.js';
import { stageOf, stageWaves, ruleOf, HARD, ELITE, TRAITS, TRAIT_IDS } from './stages.js';
import { towerStats, nextTier, towerLook, MAX_TIER } from './upgrades.js';
import { heroStats } from './heroes.js';

// Today's date as a number like 20261210 (local time), for the daily challenge.
export function todayKey(d = new Date()) {
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

let nextId = 1;
const FLY_HEIGHT = 3.2;
const tmp = { x: 0, z: 0, dx: 1, dz: 0 };
const NEIGH8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export class Game {
  // opts: { mode: 'stage' | 'endless' | 'daily', stage, map, seed, unlocked: Set of achievement ids,
  //         hero: { id, level, stars }, hard: nightmare version of a stage,
  //         perks: { id: level } bought with stars, towers: types open to the player }
  constructor(opts = {}) {
    this.mode = opts.mode || 'stage';
    let seed = opts.seed ?? ((Math.random() * 1e9) | 0);
    let mapId = opts.map || 'meadow';
    this.difficulty = 'normal';
    this.opts = opts;
    this.hard = this.mode === 'stage' && !!opts.hard;
    this.rule = this.hard ? ruleOf(opts.stage || 1) : null;
    // The daily challenge is the same for everyone: no permanent upgrades, every tower open.
    this.perks = this.mode === 'daily' ? {} : opts.perks || {};
    this.openTowers = this.mode === 'daily' || !opts.towers ? [...TOWER_ORDER] : TOWER_ORDER.filter((t) => opts.towers.includes(t));
    this.diff = { ...BASE, hpMul: 1, elite: 0, rewardMul: 1 };
    if (this.mode === 'stage') {
      const st = stageOf(opts.stage || 1);
      this.stage = st.n;
      this.stageDef = st;
      mapId = st.map;
      this.stageWaves = stageWaves(st.n, this.rule);
      Object.assign(this.diff, { gold: st.gold, lives: st.lives, hpMul: st.hp, elite: st.elite, rewardMul: 1 + 0.09 * (st.n - 1) });
      if (this.hard) {
        const d = this.diff;
        d.hpMul *= HARD.hp; d.elite += HARD.elite; d.lives = HARD.lives; d.gold += HARD.gold;
        if (this.rule === 'frugal') d.rewardMul *= 0.85;
      }
    }
    if (this.mode === 'daily') {
      this.day = opts.day || todayKey();
      seed = this.day * 7919;
      const r = rng(seed + 3);
      mapId = MAP_ORDER[Math.floor(r() * MAP_ORDER.length)];
    }
    this.seed = seed;
    this.unlocked = opts.unlocked || new Set();
    this.rand = rng(seed);
    this.board = new Board(mapId);
    this.mapId = this.board.mapId;
    this.waveCache = [];
    this.event = null;
    this.tally = { wallKills: 0, possessKills: 0, meteorBest: 0, golden: 0, branches: new Set(), specials: 0, maxTowers: 0, ultimates: new Set(), elites: 0, heroSkills: 0, titans: 0, bosses: 0, meteorKills: 0, bestStreak: 0, byType: {}, evolved: 0, contracts: 0, bestCombo: 0, fevers: 0 };
    this.gold = this.diff.gold + 20 * this.perk('gold');
    this.lives = this.maxLives = this.diff.lives + 2 * this.perk('lives');
    this.rerolls = 1 + this.perk('reroll');
    this.streak = 0;
    this.heat = 0;            // 0..1, the fever gauge
    this.feverT = 0;          // seconds of fever left
    this.feverMore = 0;       // seconds kills may still add to it
    this.combo = 0;
    this.comboT = 0;
    this.contract = null;     // { id, reward, n, wave } signed for one round
    this.sureRare = false;
    this.leakedIn = new Set();
    this.statV = 0;
    this.statCache = new WeakMap();
    this.beacons = [];
    this.waveIndex = -1;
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
    this.countdown = null;
    this.state = 'playing';
    this.kills = 0;
    this.meteorCd = 0;
    this.goldEarned = 0;
    this.mods = {};
    this.pieces = [];
    this.draft = null;
    this.walls = [];
    this.possessed = null;
    this.possessCd = 0;
    this.shardQueue = [];
    this.zones = [];
    this.bombs = [];
    this.hero = null;
    if (opts.hero && opts.hero.id) this.makeHero(opts.hero);
    if (this.mode === 'daily') {
      // Everyone starts the day with the same blessing.
      const pool = Object.keys(CARDS).filter((id) => !CARDS[id].tower && !CARDS[id].locked && !CARDS[id].evo && CARDS[id].max >= 1);
      const r = rng(seed + 11);
      this.dailyCard = pool[Math.floor(r() * pool.length)];
      this.mods[this.dailyCard] = 1;
      if (this.dailyCard === 'shield') { this.lives += 5; this.maxLives += 5; }
    }
    if (!opts.restoring) this.openDraft();
  }

  perk(id) { return this.perks[id] || 0; }
  get ruleDef() { return this.rule ? RULES[this.rule] : null; }

  // ---------- Saving a run ----------
  // Only between rounds, when nothing is moving.
  canSave() { return this.state === 'playing' && !this.enemies.length && !this.spawners.length && this.mode !== 'daily'; }
  serialize() {
    const o = this.opts, H = this.hero;
    return {
      v: 1, savedAt: Date.now(),
      opts: { mode: this.mode, stage: this.stage, map: this.mapId, hard: this.hard, seed: this.seed, perks: this.perks, towers: this.openTowers, hero: H ? { id: H.heroId, level: H.heroLevel, stars: H.stars } : null, unlocked: [...(o.unlocked || [])] },
      gold: this.gold, lives: this.lives, maxLives: this.maxLives, wave: this.waveIndex, cleared: [...this.clearedWaves], time: this.time,
      kills: this.kills, goldEarned: this.goldEarned, meteorCd: this.meteorCd, possessCd: this.possessCd, rerolls: this.rerolls, streak: this.streak,
      mods: this.mods, pieces: this.pieces, draft: this.draft, heat: this.heat, contract: this.contract, sureRare: this.sureRare,
      tally: { ...this.tally, branches: [...this.tally.branches], ultimates: [...this.tally.ultimates] },
      land: Array.from(this.board.land).join(''), feat: this.board.feat,
      towers: this.towers.map((t) => ({ type: t.type, c: t.c, r: t.r, pa: t.pa, pb: t.pb, spent: t.spent, mode: t.mode, dealt: Math.round(t.dealt), kills: t.kills })),
      hero: H ? { placed: H.placed, c: H.goal ? H.goal.c : H.c, r: H.goal ? H.goal.r : H.r, skillCd: H.skillCd, dealt: Math.round(H.dealt), kills: H.kills } : null,
    };
  }

  static restore(d) {
    const g = new Game({ ...d.opts, unlocked: new Set(d.opts.unlocked), restoring: true });
    for (const k of ['gold', 'lives', 'maxLives', 'time', 'kills', 'goldEarned', 'meteorCd', 'possessCd', 'rerolls', 'streak', 'mods', 'pieces', 'draft', 'heat', 'contract', 'sureRare']) if (d[k] !== undefined) g[k] = d[k];
    g.waveIndex = d.wave;
    g.clearedWaves = new Set(d.cleared);
    for (let i = 0; i <= d.wave; i++) g.aliveByWave.set(i, 0);
    g.tally = { ...g.tally, ...d.tally, branches: new Set(d.tally.branches), ultimates: new Set(d.tally.ultimates) };
    g.rand = rng(d.opts.seed + 5003 * (d.wave + 2));
    const b = g.board;
    for (let i = 0; i < d.land.length; i++) b.land[i] = +d.land[i];
    b.feat = [...d.feat];
    for (const q of d.towers) {
      const t = g.makeTower(q.type, q.c, q.r, q.spent);
      Object.assign(t, { pa: q.pa, pb: q.pb, mode: q.mode, dealt: q.dealt, kills: q.kills, ...towerLook(q.pa, q.pb) });
      g.towers.push(t);
      g.towerAt.set(g.key(q.c, q.r), t);
      b.block[b.idx(q.c, q.r)] = 1;
      g.emit('build', { tower: t, quiet: true });
    }
    b.computeFlow();
    if (g.hero) {
      g.applyHeroMods();
      Object.assign(g.hero, { skillCd: d.hero.skillCd, dealt: d.hero.dealt, kills: d.hero.kills });
      if (d.hero.placed) { g.hero.placed = false; g.placeHero(d.hero.c, d.hero.r); }
    }
    if (!g.draft && g.waveIndex >= 0) g.countdown = BETWEEN_WAVES;
    g.refreshSynergies();
    return g;
  }

  get mapName() { return MAPS[this.mapId].name; }
  wave(i) {
    if (this.stageWaves) return this.stageWaves[i];
    if (!this.waveCache[i]) this.waveCache[i] = makeWave(i, rng(this.seed + 101 + i * 31));
    return this.waveCache[i];
  }

  emit(t, data = {}) { this.events.push({ t, ...data }); }
  get totalWaves() { return this.mode === 'endless' ? Infinity : this.stageWaves ? this.stageWaves.length : WAVES.length; }
  has(id) { return this.mods[id] || 0; }
  key(c, r) { return r * GRID_W + c; }

  // ---------- Cards ----------
  reroll() {
    if (!this.draft || this.rerolls <= 0) return false;
    this.rerolls--;
    // The contract on the table stays the same; only the rewards are drawn again.
    const { contract, signed, sure } = this.draft;
    this.sureRare = sure;
    this.openDraft();
    Object.assign(this.draft, { contract, signed });
    return true;
  }

  openDraft() {
    if (this.possessed) {
      // Step down for the draft; the unused share of the ride comes back as a shorter cooldown.
      const left = this.possessed.t / this.possessed.max;
      this.unpossess();
      this.possessCd *= 1 - left * 0.7;
    }
    const opts = [];
    const pieceRoom = this.pieces.length < 3;
    const owned = new Set(this.towers.map((t) => t.type));
    const pool = Object.entries(CARDS).filter(([id, c]) => !c.evo && this.has(id) < c.max && (!c.locked || this.unlocked.has(c.locked)) && (!c.tower || this.openTowers.includes(c.tower)) && (this.hero || !c.hero));
    const pickBlessing = (rareOnly = false) => {
      const avail = pool.filter(([id, c]) => !opts.some((o) => o.id === id) && (!rareOnly || c.rare));
      if (!avail.length) return null;
      // The missing half of an evolution turns up more often.
      const half = (id) => { const e = evolutionOf(id); return e && !this.has(id) && this.has(e.other) ? 3 : 1; };
      const w = avail.map(([id, c]) => (c.tower ? (owned.has(c.tower) ? 2.2 : 0.35) : 1) * (c.rare ? 0.55 : 1) * half(id));
      let k = this.rand() * w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < avail.length; i++) { k -= w[i]; if (k <= 0) return { kind: 'card', id: avail[i][0] }; }
      return { kind: 'card', id: avail[avail.length - 1][0] };
    };
    for (let i = 0; i < 3; i++) {
      const wantPiece = pieceRoom && (i === 0 || this.rand() < 0.4);
      const o = wantPiece ? makePiece(this.rand, Math.max(0, this.waveIndex)) : pickBlessing() || makePiece(this.rand, this.waveIndex);
      opts.push(o);
    }
    const sure = this.sureRare;
    this.sureRare = false;
    if (sure) {
      const r = pickBlessing(true);
      if (r) opts[1] = r;
    }
    // A finished pair always shows its evolution.
    const ready = EVOLUTIONS.filter((id) => !this.has(id) && CARDS[id].evo.every((x) => this.has(x)) && (this.hero || !CARDS[id].hero));
    if (ready.length) opts[2] = { kind: 'card', id: ready[Math.floor(this.rand() * ready.length)] };
    this.draft = { options: opts, wave: this.waveIndex, sure, contract: this.offerContract(), signed: false };
    this.emit('draft', { draft: this.draft });
  }

  // Some drafts come with a contract for the round ahead. Same seed, same offers.
  offerContract() {
    const w = this.waveIndex;
    if (w < 1 || w + 1 >= this.totalWaves - 1) return null;
    const r = rng(this.seed + 4241 + w * 17);
    if (r() > 0.65) return null;
    const ids = Object.keys(CONTRACTS), kinds = Object.keys(CONTRACT_REWARDS);
    const id = ids[Math.floor(r() * ids.length)];
    return { id, reward: kinds[Math.floor(r() * kinds.length)], n: Math.round((50 + 9 * w) / 5) * 5, wave: w + 1 };
  }
  toggleContract() {
    const d = this.draft;
    if (!d || !d.contract) return false;
    d.signed = !d.signed;
    return true;
  }
  // The contract in force for a round, if any.
  bound(id, wave = this.waveIndex) { return !!this.contract && this.contract.wave === wave && this.contract.id === id; }
  silenced() { return this.bound('silence') && !this.clearedWaves.has(this.waveIndex); }
  settleContract(w) {
    const c = this.contract;
    if (!c || c.wave !== w) return;
    this.contract = null;
    const ok = !this.leakedIn.has(w);
    if (ok) {
      this.tally.contracts++;
      if (c.reward === 'gold') { this.gold += c.n; this.goldEarned += c.n; }
      else if (c.reward === 'life') { this.lives += 3; this.maxLives = Math.max(this.maxLives, this.lives); }
      else this.rerolls++;
      if (c.reward === 'rare') this.sureRare = true;
      if (c.reward === 'fever' && this.feverT <= 0) this.addHeat(1);
    }
    this.emit('contractEnd', { contract: c, ok });
  }

  // ---------- Fever and combo ----------
  addHeat(n) {
    if (this.feverT > 0 || this.heat >= 1) return;
    this.heat = Math.min(1, this.heat + n);
    if (this.heat >= 1) this.emit('feverReady');
  }
  canFever() { return this.state === 'playing' && !this.draft && this.heat >= 1 && this.feverT <= 0 && this.enemies.length > 0; }
  startFever() {
    if (!this.canFever()) return false;
    this.heat = 0;
    this.feverT = FEVER.time;
    this.feverMore = FEVER.extendMax;
    this.tally.fevers++;
    this.emit('fever');
    return true;
  }
  countKill(e) {
    this.combo++;
    this.comboT = FEVER.comboGap;
    this.tally.bestCombo = Math.max(this.tally.bestCombo, this.combo);
    const step = COMBO.find(([n]) => n === this.combo);
    if (step) { this.gold += step[1]; this.goldEarned += step[1]; }
    if (step) this.emit('combo', { n: step[0], gold: step[1] });
    if (this.feverT > 0) {
      const more = Math.min(FEVER.extend, this.feverMore);
      this.feverT += more; this.feverMore -= more;
      return;
    }
    // A round's worth of kills roughly fills the gauge, faster in a streak.
    const size = this.wave(e.wave).reduce((a, g) => a + g.count, 0);
    this.addHeat((0.85 / Math.max(10, size)) * (1 + Math.min(20, this.combo) * 0.02) * (e.def.boss ? 5 : e.elite ? 2 : e.summoned ? 0.5 : 1));
  }
  updateFever(dt) {
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    if (this.feverT > 0) { this.feverT -= dt; if (this.feverT <= 0) { this.feverT = 0; this.emit('feverEnd'); } }
  }

  choose(i) {
    if (!this.draft) return false;
    const o = this.draft.options[i];
    if (this.draft.signed) this.contract = this.draft.contract;
    if (o === undefined) {
      this.gold += 25; // skip
    } else if (o.kind === 'piece') {
      this.pieces.push(o);
    } else {
      this.mods[o.id] = this.has(o.id) + 1;
      if (o.id === 'shield') { this.lives += 5; this.maxLives += 5; }
      if (CARDS[o.id].evo) { this.tally.evolved++; this.emit('evolve', { id: o.id }); }
      if (this.hero) this.applyHeroMods();
    }
    this.draft = null;
    this.emit('chosen', { option: o });
    this.refreshSynergies();
    return true;
  }

  placePiece(index, c, r, rot) {
    const p = this.pieces[index];
    if (!p) return null;
    const cells = this.board.placePiece(p, c, r, rot, this.time);
    if (!cells) return null;
    this.pieces.splice(index, 1);
    this.emit('land', { cells });
    return cells;
  }

  // ---------- Towers ----------
  costMul() { return this.has('discount') ? 0.85 : 1; }
  towerCost(type) { return Math.round(TOWERS[type].levels[0].cost * this.costMul()); }

  enemyCells() {
    const cells = [];
    for (const e of this.enemies) {
      if (e.flying || !e.alive) continue;
      cells.push(this.key(e.c, e.r), this.key(e.tc, e.tr));
      const w = worldToTile(e.pos.x, e.pos.z);
      if (inGrid(w.c, w.r)) cells.push(this.key(w.c, w.r));
    }
    return cells;
  }

  // Returns null if a tower can go here, otherwise a reason code.
  placeProblem(c, r) {
    const b = this.board;
    if (!b.isLand(c, r)) return 'void';
    if (b.isSpecial(c, r)) return 'special';
    if (b.feature(c, r) === 'forest') return 'forest';
    if (this.towerAt.has(this.key(c, r))) return 'taken';
    if (this.hero && ((this.hero.c === c && this.hero.r === r) || (this.hero.goal && this.hero.goal.c === c && this.hero.goal.r === r))) return 'hero';
    const cells = this.enemyCells();
    if (cells.includes(this.key(c, r))) return 'enemy';
    if (!b.staysConnected(c, r, cells)) return 'route';
    return null;
  }

  canPlace(c, r) { return this.placeProblem(c, r) === null; }

  build(type, c, r) {
    if (this.state !== 'playing' || !this.openTowers.includes(type) || this.placeProblem(c, r)) return null;
    const cost = this.towerCost(type);
    if (this.gold < cost) return null;
    this.gold -= cost;
    const t = this.makeTower(type, c, r, cost);
    this.towers.push(t);
    this.towerAt.set(this.key(c, r), t);
    this.board.setBlock(c, r, true);
    this.refreshSynergies();
    this.tally.maxTowers = Math.max(this.tally.maxTowers, this.towers.length);
    this.emit('build', { tower: t });
    return t;
  }

  makeTower(type, c, r, cost) {
    const { x, z } = tileToWorld(c, r);
    return {
      id: nextId++, type, def: TOWERS[type], c, r, x, z,
      level: 0, spent: cost, cooldown: 0.2, mode: 'first',
      dealt: 0, kills: 0, aim: null, fireFlash: 0, syn: new Set(), manualCd: 0,
      branch: null, ultimate: false, pa: 0, pb: 0, jam: 0, focusId: 0, focus: 0,
    };
  }

  // Two upgrade paths of four tiers; only one path may pass tier 2.
  nextUpgrade(t, path) { return nextTier(t.type, path, t.pa, t.pb); }
  upgradeCost(t, path = 'a') {
    const n = this.nextUpgrade(t, path);
    return n.tier ? Math.round(n.tier.cost * this.costMul()) : null;
  }
  // The cheaper of the two paths, for the quick-upgrade key.
  bestPath(t) {
    const a = this.upgradeCost(t, 'a'), b = this.upgradeCost(t, 'b');
    if (a == null) return b == null ? null : 'b';
    if (b == null) return 'a';
    if (t.pa !== t.pb) return t.pa > t.pb ? 'a' : 'b';
    return a <= b ? 'a' : 'b';
  }

  upgrade(t, path = 'a') {
    const cost = this.upgradeCost(t, path);
    if (cost == null || this.gold < cost || this.state !== 'playing') return false;
    this.gold -= cost;
    t.spent += cost;
    if (path === 'a') t.pa++; else t.pb++;
    const tier = path === 'a' ? t.pa : t.pb;
    const look = towerLook(t.pa, t.pb);
    const reshaped = look.level !== t.level || look.branch !== t.branch || look.ultimate !== t.ultimate;
    Object.assign(t, look);
    if (tier >= 3) this.tally.branches.add(t.type + path);
    if (tier >= MAX_TIER) this.tally.ultimates.add(t.type + path);
    this.refreshSynergies();
    this.emit('upgrade', { tower: t, path, tier, reshaped });
    return true;
  }

  sellValue(t) { return Math.floor(t.spent * (SELL_RATE + 0.06 * this.perk('sell'))); }

  sell(t) {
    const i = this.towers.indexOf(t);
    if (i < 0) return;
    if (this.possessed && this.possessed.tower === t) this.unpossess();
    this.towers.splice(i, 1);
    this.towerAt.delete(this.key(t.c, t.r));
    this.board.setBlock(t.c, t.r, false);
    const value = this.sellValue(t);
    this.gold += value;
    this.refreshSynergies();
    this.emit('sell', { tower: t, value });
  }

  // Anything that changes tower numbers calls this, so stats are worked out once and reused.
  touchStats() { this.statV++; }

  refreshSynergies() {
    this.touchStats();
    this.beacons = this.towers.filter((t) => t.type === 'beacon');
    for (const t of this.towers) t.syn = new Set();
    for (const t of this.towers) {
      if (this.board.feature(t.c, t.r) === 'vein') t.syn.add('vein');
      for (const [dc, dr] of NEIGH8) {
        const n = this.towerAt.get(this.key(t.c + dc, t.r + dr));
        if (!n || !inGrid(t.c + dc, t.r + dr)) continue;
        if (t.type === 'cannon' && n.type === 'frost') t.syn.add('shatter');
        if (t.type === 'arrow' && n.type === 'frost') t.syn.add('iceArrow');
        if (t.type === 'arrow' && n.type === 'arrow') t.syn.add('volley');
        if (t.type === 'arcane' && n.type === 'arcane') t.syn.add('resonance');
      }
    }
    // Lightning walls between arcane towers up to three tiles apart (two walls per tower).
    const arc = this.towers.filter((t) => t.type === 'arcane');
    const pairs = [];
    for (let i = 0; i < arc.length; i++) for (let j = i + 1; j < arc.length; j++) {
      const d = Math.hypot(arc[i].x - arc[j].x, arc[i].z - arc[j].z);
      if (d <= TILE * 3.3) pairs.push({ a: arc[i], b: arc[j], d });
    }
    pairs.sort((p, q) => p.d - q.d);
    const count = new Map();
    this.walls = [];
    for (const p of pairs) {
      if ((count.get(p.a) || 0) >= 2 || (count.get(p.b) || 0) >= 2) continue;
      count.set(p.a, (count.get(p.a) || 0) + 1);
      count.set(p.b, (count.get(p.b) || 0) + 1);
      p.a.syn.add('wall'); p.b.syn.add('wall');
      this.walls.push({ a: p.a, b: p.b });
    }
  }

  // The strongest effect of every lit beacon reaching a spot. Beacons do not add up.
  auraAt(x, z) {
    const a = { rate: 0, dmg: 0, gold: 0, ward: false, n: 0 };
    for (const b of this.beacons) {
      if (b.jam > 0) continue;
      const s = this.stats(b);
      if ((b.x - x) ** 2 + (b.z - z) ** 2 > s.range * s.range) continue;
      a.n++;
      a.rate = Math.max(a.rate, s.rateAura || 0);
      a.dmg = Math.max(a.dmg, s.dmgAura || 0);
      a.gold = Math.max(a.gold, s.goldAura || 0);
      if (s.ward) a.ward = true;
    }
    return a;
  }
  roundIncome() {
    return this.beacons.map((b) => this.stats(b).income || 0).sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0);
  }

  // Effective stats after upgrades, cards, synergies and terrain.
  stats(t) {
    if (t.isHero) return t.def;
    const hit = this.statCache.get(t);
    if (hit && hit.v === this.statV) return hit.o;
    const o = this.computeStats(t);
    this.statCache.set(t, { v: this.statV, o });
    return o;
  }

  richness() { return Math.min(40, Math.floor(this.gold / 30)); }

  computeStats(t) {
    const s = towerStats(t.type, t.pa, t.pb);
    const o = { ...s };
    const rangeMul = (1 + 0.1 * this.has('precision')) * (this.event?.id === 'fog' ? 0.8 : 1) * (this.rule === 'thin' ? 0.9 : 1);
    o.range = s.range * rangeMul;
    if (t.type === 'beacon') {
      if (this.has('bright')) { o.range *= 1.25; o.rateAura = s.rateAura + 0.08; }
      return o;
    }
    let dmg = s.dmg * (1 + 0.12 * this.has('training')) * (1 + 0.03 * this.perk('training'));
    const H = this.hero;
    const x = t.x ?? tileToWorld(t.c, t.r).x, z = t.z ?? tileToWorld(t.c, t.r).z;
    if (H && H.def.aura && !H.moving && Math.hypot(H.x - x, H.z - z) <= 5.6) dmg *= 1.15;
    if (this.has('goldenAge')) dmg *= 1 + 0.01 * this.richness();
    if (this.has('lastStand') && this.lives < this.maxLives / 2) dmg *= 1.35;
    if (t.type === 'arcane' && this.event?.id === 'storm') dmg *= 1.3;
    if (t.syn.has('vein')) dmg *= 1.3;
    if (t.type === 'frost' && this.has('deepCold')) { dmg *= 1.5; o.slow = Math.min(0.8, s.slow + 0.15); }
    if (t.type === 'arcane') {
      if (this.has('overcharge')) dmg *= 1.35;
      o.chains = s.chains + (this.has('chainPlus') ? 2 : 0) + (t.syn.has('resonance') ? 1 : 0);
    }
    if (t.type === 'mortar' && this.has('bigRock')) dmg *= 1.4;
    if (t.type === 'cannon' && this.has('bigShell')) o.splash = s.splash * 1.35;
    if (t.syn.has('volley')) o.rate = s.rate * 1.2;
    if (this.beacons.length) {
      const a = this.auraAt(x, z);
      if (a.n) { o.rate *= 1 + a.rate; dmg *= 1 + a.dmg; o.lit = true; o.ward = a.ward; }
    }
    o.dmg = Math.round(dmg * 10) / 10;
    return o;
  }

  // ---------- Waves ----------
  wavePreview(index = this.waveIndex + 1) {
    if (index >= this.totalWaves) return [];
    const wave = this.wave(index);
    const counts = {};
    for (const g of wave) counts[g.type] = (counts[g.type] || 0) + g.count;
    return Object.entries(counts).map(([type, count]) => ({ type, count }));
  }

  canCallWave() {
    return this.state === 'playing' && !this.draft && this.spawners.length === 0 && this.waveIndex + 1 < this.totalWaves;
  }

  earlyBonus() { return (this.countdown != null ? Math.round(this.countdown * 1.5) : 10) * (this.has('drummer') ? 2 : 1); }

  startNextWave(early = true) {
    if (!this.canCallWave()) return false;
    let bonus = 0;
    if (early && this.waveIndex >= 0) {
      bonus = this.earlyBonus();
      this.gold += bonus;
    }
    this.waveIndex++;
    this.countdown = null;
    const w = this.waveIndex;
    this.aliveByWave.set(w, 0);
    const groups = [...this.wave(w)];
    const boss = groups.some((g) => ENEMIES[g.type].boss);
    // Some waves bring a twist. The roll comes from the run's seed, so the daily is the same for all.
    this.event = null;
    const er = rng(this.seed + 977 + w * 13)();
    const chance = this.mode === 'daily' ? 0.45 : 0.3;
    if (w >= 2 && !boss && w < this.totalWaves - 1 && er < chance) {
      const ids = Object.keys(EVENTS);
      const id = ids[Math.floor((er / chance) * ids.length) % ids.length];
      this.event = { id, wave: w };
      if (id === 'gold') groups.push({ type: 'golden', count: 1, every: 1, delay: 5 });
    }
    this.touchStats();
    if (this.bound('swarm')) for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      if (!ENEMIES[g.type].boss && !ENEMIES[g.type].golden) groups[i] = { ...g, count: Math.ceil(g.count * 1.5), every: g.every * 0.75 };
    }
    for (const g of groups) {
      this.spawners.push({ ...g, wave: w, left: g.count, timer: g.delay || 0 });
      this.aliveByWave.set(w, this.aliveByWave.get(w) + g.count);
    }
    this.emit('waveStart', { wave: w, bonus, boss, event: this.event });
    return true;
  }

  spawnEnemy(type, wave, from = null, forceElite = false, hpMul = 1) {
    const def = ENEMIES[type];
    // Endless waves past the campaign get tougher faster.
    const extra = this.mode !== 'stage' && wave >= WAVES.length ? Math.pow(1.07, wave - WAVES.length + 1) : 1;
    const hp = Math.round(def.hp * hpScale(wave) * this.diff.hp * this.diff.hpMul * extra * hpMul * (this.bound('tough', wave) ? 1.35 : 1));
    const e = {
      id: nextId++, type, def, wave,
      hp, maxHp: hp, armor: def.armor, flying: !!def.flying,
      speed: def.speed * (0.94 + this.rand() * 0.12) * (this.rule === 'gale' ? 1.12 : 1) * (this.bound('rush', wave) ? 1.25 : 1),
      slowMul: 0, slowT: 0, burn: null,
      reward: Math.round(def.reward * this.diff.reward * this.diff.rewardMul * (1 + wave * 0.03) * (this.has('bounty') ? 1.25 : 1) * (1 + (this.hero?.def.bounty || 0))),
      lives: def.lives, alive: true, pos: { x: 0, y: 0, z: 0 }, dir: { x: 1, z: 0 },
      summonStage: 0, hitFlash: 0, remaining: 0, shield: 0, frozen: 0, stunT: 0, vulnT: 0, brittleT: 0, dashT: 0, phaseT: 0, bayLeft: ABILITY.bay.max,
      abilityT: 1 + this.rand() * 2, elite: null, size: def.size,
      off: { x: (this.rand() - 0.5) * 0.7, z: (this.rand() - 0.5) * 0.7 },
    };
    // Elites: tougher, richer, with one extra trait.
    const eliteChance = (this.mode === 'stage' ? this.diff.elite : wave >= 10 ? Math.min(0.12, 0.02 + (wave - 10) * 0.006) : 0) + (this.bound('elite', wave) ? 0.22 : 0);
    if ((forceElite || (!from && eliteChance && this.rand() < eliteChance)) && !def.boss && !def.golden && type !== 'slimelet') {
      const trait = TRAIT_IDS[Math.floor(this.rand() * TRAIT_IDS.length)];
      e.elite = trait;
      e.hp = e.maxHp = Math.round(hp * ELITE.hp * (trait === 'giant' ? 1.5 : 1));
      e.reward *= ELITE.reward;
      e.lives = def.lives * ELITE.lives;
      e.size = def.size * ELITE.size * (trait === 'giant' ? 1.25 : 1);
      if (trait === 'armored') e.armor = Math.min(0.75, def.armor + 0.3);
      if (trait === 'swift') e.speed *= 1.35;
    }
    e.reward = Math.round(e.reward);
    if (this.event?.id === 'fog') e.reward = Math.round(e.reward * 1.25);
    if (this.has('midas')) e.reward = Math.round(e.reward * 1.1);
    if (this.rule === 'ward') e.shield = e.maxHp * 0.18;
    this.tally.byType[type] ??= 0;
    if (e.flying) {
      e.dist = def.boss ? 4 : 0; // a flying boss is too big to squeeze out of the portal
      this.placeFlyer(e);
    } else if (from) {
      e.c = from.c; e.r = from.r; e.tc = from.tc; e.tr = from.tr;
      e.pos.x = from.pos.x + (this.rand() - 0.5) * 1.2; e.pos.z = from.pos.z + (this.rand() - 0.5) * 1.2;
    } else {
      const P = this.board.portal, PW = this.board.portalWorld;
      e.c = e.tc = P.c; e.r = e.tr = P.r;
      e.pos.x = PW.x - 2.2; e.pos.z = PW.z + e.off.z;
      // Bosses step out in front of the portal, already facing down the road.
      const next = def.boss && this.board.route[1];
      if (next) {
        const dx = next.c - P.c, dz = next.r - P.r;
        e.tc = next.c; e.tr = next.r; e.dir = { x: dx, z: dz };
        e.pos.x = PW.x + dx * 1.4; e.pos.z = PW.z + dz * 1.4;
      }
    }
    this.updateRemaining(e);
    this.enemies.push(e);
    this.emit('spawn', { enemy: e });
    return e;
  }

  // The open ground closest to a point in the air, for troops dropped from above.
  dropSpot(x, z) {
    let best = null, bd = Infinity;
    for (const p of this.board.route) {
      const w = tileToWorld(p.c, p.r), d = (w.x - x) ** 2 + (w.z - z) ** 2;
      if (d < bd && !(p.c === this.board.crystal.c && p.r === this.board.crystal.r)) { bd = d; best = { c: p.c, r: p.r, tc: p.c, tr: p.r, pos: w }; }
    }
    return best;
  }

  dropTroops(e, n, type = 'goblin') {
    const at = this.dropSpot(e.pos.x, e.pos.z);
    if (!at) return;
    for (let i = 0; i < n; i++) {
      const m = this.spawnEnemy(type, e.wave, at);
      this.aliveByWave.set(e.wave, this.aliveByWave.get(e.wave) + 1);
      m.summoned = true;
    }
    this.emit('drop', { enemy: e, at: at.pos });
  }

  placeFlyer(e) {
    this.board.airPath.sample(e.dist, tmp);
    e.pos.x = tmp.x; e.pos.z = tmp.z; e.pos.y = FLY_HEIGHT;
    e.dir.x = tmp.dx; e.dir.z = tmp.dz;
  }

  updateRemaining(e) {
    if (e.flying) { e.remaining = this.board.airPath.length - e.dist; return; }
    const d = this.board.dist[this.key(e.tc, e.tr)];
    const w = tileToWorld(e.tc, e.tr);
    e.remaining = Math.max(0, d) * TILE + Math.hypot(w.x - e.pos.x, w.z - e.pos.z);
  }

  terrainMul(e) {
    const w = worldToTile(e.pos.x, e.pos.z);
    const f = this.board.feature(w.c, w.r);
    return f === 'swamp' ? 0.65 : f === 'wind' ? 1.35 : 1;
  }

  effSpeed(e) {
    if (e.frozen > 0 || e.stunT > 0) return 0;
    return e.speed * (e.dashT > 0 ? ABILITY.dash.mul : e.slowT > 0 ? 1 - e.slowMul : 1) * (e.flying ? 1 : this.terrainMul(e)) * (this.event?.id === 'storm' ? 1.2 : 1) * (e.enraged ? 1.5 : 1);
  }

  // Returns true if the enemy reached the crystal.
  moveGround(e, dt) {
    let move = this.effSpeed(e) * dt;
    for (let guard = 0; guard < 3 && move > 0; guard++) {
      const w = tileToWorld(e.tc, e.tr);
      const center = e.tc === this.board.crystal.c && e.tr === this.board.crystal.r;
      const tx = w.x + (center ? 0 : e.off.x), tz = w.z + (center ? 0 : e.off.z);
      const dx = tx - e.pos.x, dz = tz - e.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > move) {
        e.pos.x += (dx / d) * move; e.pos.z += (dz / d) * move;
        e.dir.x = dx / d; e.dir.z = dz / d;
        return false;
      }
      e.pos.x = tx; e.pos.z = tz;
      move -= d;
      if (center) return true;
      const prev = [e.tc - e.c, e.tr - e.r];
      e.c = e.tc; e.r = e.tr;
      const n = this.board.nextStep(e.c, e.r, prev);
      if (!n) return false;
      e.tc = n.c; e.tr = n.r;
    }
    return false;
  }

  // ---------- Combat ----------
  damage(e, amount, kind, source, opts = {}) {
    if (!e.alive) return;
    if (kind === 'phys' && !opts.pierce) amount *= 1 - e.armor;
    if (opts.bossMul && (e.def.boss || e.elite)) amount *= opts.bossMul;
    if (e.vulnT > 0) amount *= 1.25;
    if (e.brittleT > 0 && e.frozen > 0) amount *= 1.5;
    if (e.shield > 0) {
      const absorbed = Math.min(e.shield, amount);
      e.shield -= absorbed;
      amount -= absorbed;
      if (e.shield <= 0) this.emit('shieldBreak', { enemy: e });
    }
    e.hp -= amount;
    if (!opts.silent) e.hitFlash = 0.12;
    if (source) source.dealt += amount;
    if (e.def.summons) this.checkSummon(e);
    if (e.hp > 0 && source && this.has('execute') && !e.def.boss && e.hp < e.maxHp * 0.12) {
      e.hp = 0;
      this.emit('execute', { enemy: e });
    }
    if (e.hp <= 0) {
      e.alive = false;
      this.kills++;
      if (this.beacons.length) {
        const a = this.auraAt(e.pos.x, e.pos.z);
        if (a.gold) e.reward = Math.round(e.reward * (1 + a.gold));
      }
      if (this.feverT > 0) e.reward = Math.round(e.reward * FEVER.gold);
      this.gold += e.reward;
      this.goldEarned += e.reward;
      this.countKill(e);
      this.tally.byType[e.type] = (this.tally.byType[e.type] || 0) + 1;
      if (e.def.boss) this.tally.bosses++;
      if (opts.meteor) this.tally.meteorKills++;
      if (source) source.kills++;
      if (source && this.possessed && this.possessed.tower === source) this.tally.possessKills++;
      if (opts.wall) this.tally.wallKills++;
      if (e.def.golden) this.tally.golden++;
      if (e.elite) this.tally.elites++;
      if (e.type === 'titan') this.tally.titans++;
      if (this.has('shards') && e.slowT > 0) this.shardQueue.push({ x: e.pos.x, z: e.pos.z, wave: e.wave });
      this.emit('death', { enemy: e });
      if (e.def.drop) this.dropTroops(e, e.def.drop);
      if (e.def.split) {
        for (let i = 0; i < 2; i++) {
          const m = this.spawnEnemy(e.def.split, e.wave, e);
          this.aliveByWave.set(e.wave, this.aliveByWave.get(e.wave) + 1);
          m.summoned = true;
        }
      }
    }
  }

  freeze(e, time) {
    if (e.def.boss) this.slow(e, 0.7, time);
    else e.frozen = Math.max(e.frozen, time);
  }

  // Stunned enemies stop where they are; bosses shake it off quickly.
  stun(e, time) {
    if (!e.alive) return;
    e.stunT = Math.max(e.stunT, e.def.boss ? time * 0.3 : time);
  }

  // Shamans, healers and saboteurs act on a timer.
  ability(e, dt) {
    const d = e.def;
    if (!d.shield && !d.heal && !d.sabotage && !d.stomp && !d.overlord && !d.dash && !d.phase && !d.bay) return;
    e.abilityT -= dt;
    if (e.abilityT > 0 || e.frozen > 0 || e.stunT > 0) return;
    if (d.dash) {
      e.abilityT = ABILITY.dash.every;
      e.dashT = ABILITY.dash.time;
      this.emit('dash', { enemy: e });
    } else if (d.phase) {
      e.abilityT = ABILITY.phase.every;
      e.phaseT = ABILITY.phase.time;
      this.emit('phase', { enemy: e });
    } else if (d.bay) {
      e.abilityT = ABILITY.bay.every;
      if (e.bayLeft > 0) { e.bayLeft -= ABILITY.bay.count; this.dropTroops(e, ABILITY.bay.count); }
    } else if (d.stomp) {
      const A = ABILITY.stomp;
      e.abilityT = A.every;
      const hit = this.towers.filter((t) => Math.hypot(t.x - e.pos.x, t.z - e.pos.z) < A.radius && !(this.possessed && this.possessed.tower === t) && !this.stats(t).ward);
      for (const t of hit) this.jam(t, A.time);
      this.emit('stomp', { enemy: e, radius: A.radius, towers: hit });
    } else if (d.overlord) {
      const A = ABILITY.overlord;
      e.abilityT = A.every;
      const near = this.enemies.filter((o) => o !== e && o.alive && o.shield <= 0 && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < A.radius).slice(0, A.max);
      for (const o of near) o.shield = o.maxHp * A.amount;
      if (near.length) this.emit('shield', { enemy: e, targets: near });
    } else if (d.shield) {
      const A = ABILITY.shield;
      e.abilityT = A.every;
      const near = this.enemies.filter((o) => o !== e && o.alive && o.shield <= 0 && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < A.radius).slice(0, A.max);
      for (const o of near) o.shield = o.maxHp * A.amount;
      if (near.length) this.emit('shield', { enemy: e, targets: near });
    } else if (d.heal) {
      const A = ABILITY.heal;
      e.abilityT = A.every;
      const near = this.enemies.filter((o) => o.alive && o.hp < o.maxHp && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < A.radius);
      for (const o of near) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * A.amount);
      if (near.length) this.emit('heal', { enemy: e, targets: near });
    } else if (d.sabotage) {
      const A = ABILITY.sabotage;
      let best = null, bd = A.radius;
      for (const t of this.towers) {
        if (t.jam > 0 || (this.possessed && this.possessed.tower === t) || this.stats(t).ward) continue;
        const dd = Math.hypot(t.x - e.pos.x, t.z - e.pos.z);
        if (dd < bd) { bd = dd; best = t; }
      }
      if (best) { this.jam(best, A.time); e.abilityT = A.every; this.emit('jam', { enemy: e, tower: best }); }
      else e.abilityT = 0.5;
    }
  }

  jam(t, time) { t.jam = Math.max(t.jam, time); if (t.type === 'beacon') this.touchStats(); }

  checkSummon(e) {
    const ratio = e.hp / e.maxHp;
    const elite = e.def.summons === 'elite';
    const stage = elite ? (ratio < 0.25 ? 3 : ratio < 0.5 ? 2 : ratio < 0.75 ? 1 : 0) : (ratio < 0.33 ? 2 : ratio < 0.66 ? 1 : 0);
    while (e.summonStage < stage && e.alive) {
      e.summonStage++;
      const kinds = elite ? ['golem', 'wolf', 'goblin', 'shaman'] : ['goblin', 'wolf'];
      const n = elite ? 4 : 5;
      for (let i = 0; i < n; i++) {
        const m = this.spawnEnemy(kinds[i % kinds.length], e.wave, e, elite);
        this.aliveByWave.set(e.wave, this.aliveByWave.get(e.wave) + 1);
        m.summoned = true;
      }
      this.emit('summon', { enemy: e });
    }
    if (e.def.overlord && !e.enraged && ratio < 0.3 && e.alive) {
      e.enraged = true;
      this.emit('enrage', { enemy: e });
    }
  }

  slow(e, amount, time) {
    const s = amount * (1 - (e.def.slowResist || 0));
    if (s >= e.slowMul || e.slowT <= 0) e.slowMul = s;
    e.slowT = Math.max(e.slowT, time);
  }

  inRange(t, e, range) {
    const dx = e.pos.x - t.x, dz = e.pos.z - t.z;
    return dx * dx + dz * dz <= range * range;
  }

  // canReach: can this tower's shots hurt it at all. canHit: can it be aimed at.
  canReach(t, e) { return e.alive && (e.flying ? t.def.air : t.def.ground !== false); }
  canHit(t, e) { return !(e.phaseT > 0) && this.canReach(t, e); }

  findTargetExcept(t, range, list) {
    let best = null, bestScore = -Infinity;
    for (const e of this.enemies) {
      if (list.includes(e) || !this.canHit(t, e) || !this.inRange(t, e, range)) continue;
      const score = t.mode === 'strong' ? e.hp : t.mode === 'weak' ? -e.hp : -e.remaining;
      if (score > bestScore) { bestScore = score; best = e; }
    }
    return best;
  }

  findTarget(t, range, exclude = null, min = 0) {
    let best = null, bestScore = -Infinity;
    for (const e of this.enemies) {
      if (e === exclude || !this.canHit(t, e) || !this.inRange(t, e, range) || (min && this.inRange(t, e, min))) continue;
      let score;
      switch (t.mode) {
        case 'strong': score = e.hp; break;
        case 'weak': score = -e.hp; break;
        case 'close': score = -Math.hypot(e.pos.x - t.x, e.pos.z - t.z); break;
        default: score = -e.remaining;
      }
      if (score > bestScore) { bestScore = score; best = e; }
    }
    return best;
  }

  shootArrow(t, target, dmg, point = null, extra = {}) {
    const s = this.stats(t);
    const p = {
      id: nextId++, kind: 'arrow', tower: t, target, dmg, dmgKind: t.def.kind, pierce: !!s.pierce,
      stun: s.stun || 0, bossMul: s.bossMul || 0, ...extra,
      pos: { x: t.x, y: t.isHero ? 1.3 : 2.2 + t.level * 0.4, z: t.z }, speed: extra.bolt ? 22 : 30,
      last: target ? { ...target.pos } : { x: point.x, y: 0.3, z: point.z },
    };
    if (!target) p.target = { alive: false, pos: p.last, def: { size: 0 } };
    this.projectiles.push(p);
    this.emit('shoot', { tower: t, projectile: p });
  }

  shootShell(t, to, s, dmg, big = false, late = 0) {
    const dist = Math.hypot(to.x - t.x, to.z - t.z);
    const lob = t.def.attack === 'lob';
    const T = this.flightTime(t, dist) + late;
    const p = {
      id: nextId++, kind: 'shell', tower: t, dmg, splash: s.splash * (big ? 2 : 1), dmgKind: t.def.kind, cluster: s.cluster || 0, big,
      stun: s.stun || 0, burn: !!s.burn, rock: lob, lava: s.lava || 0, lavaT: s.lavaT || 0, rubble: s.rubble || 0,
      from: { x: t.x, y: t.isHero ? 1.2 : 1.8 + t.level * 0.3, z: t.z }, to: { x: to.x, y: 0, z: to.z }, t: 0, T,
      pos: { x: t.x, y: 1.8, z: t.z },
    };
    this.projectiles.push(p);
    this.emit('shoot', { tower: t, projectile: p });
  }

  flightTime(t, dist) { return t.def.attack === 'lob' ? 0.85 + dist / 17 : 0.55 + dist / 22; }

  leadPoint(e, T) {
    const v = this.effSpeed(e) * T;
    return { x: e.pos.x + e.dir.x * v, z: e.pos.z + e.dir.z * v };
  }

  chain(t, first, s, dmg, extra = 0) {
    const hits = [first];
    let last = first;
    for (let i = 0; i < s.chains + extra; i++) {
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
    const points = hits.map((e) => ({ x: e.pos.x, y: e.pos.y + e.size * 0.6, z: e.pos.z }));
    this.emit('chain', { tower: t, points, big: !!s.noDecay });
    hits.forEach((e, i) => this.damage(e, dmg * (s.noDecay ? 1 : Math.pow(0.85, i)), 'magic', t));
  }

  // Focus beam: hitting the same enemy again and again stacks up damage.
  beam(t, target, dmg, cap = 6) {
    if (t.focusId === target.id) t.focus = Math.min(cap, t.focus + 1);
    else { t.focusId = target.id; t.focus = 0; }
    const k = 1 + 0.35 * t.focus;
    this.emit('beam', { tower: t, target, power: Math.min(1, t.focus / 6), solar: cap > 6 });
    this.damage(target, dmg * k, 'magic', t);
  }

  frostBlast(t, cx, cz, radius, s, dmg) {
    let any = false;
    for (const e of [...this.enemies]) {
      if (!this.canReach(t, e)) continue;
      if ((e.pos.x - cx) ** 2 + (e.pos.z - cz) ** 2 > radius * radius) continue;
      any = true;
      this.slow(e, s.slow, s.slowTime);
      if (s.chill) e.vulnT = Math.max(e.vulnT, s.slowTime + 0.5);
      if (s.freeze && !e.def.boss && this.rand() < s.freeze) {
        e.frozen = Math.max(e.frozen, s.brittle ? 1.5 : 1.2);
        if (s.brittle) e.brittleT = e.frozen;
        this.emit('frozen', { enemy: e });
      }
      this.damage(e, dmg, 'magic', t);
    }
    return any;
  }

  fire(t) {
    const s = this.stats(t);
    const atk = t.def.attack;
    if (atk === 'pulse') {
      if (!this.enemies.some((e) => this.canReach(t, e) && this.inRange(t, e, s.range))) return false;
      this.frostBlast(t, t.x, t.z, s.range, s, s.dmg);
      this.emit('pulse', { tower: t, range: s.range, at: { x: t.x, z: t.z } });
      if (this.has('absoluteZero') && this.nth(t, 4)) {
        for (const e of this.enemies) if (this.canReach(t, e) && this.inRange(t, e, s.range)) this.freeze(e, 1.2);
        this.emit('zero', { tower: t, range: s.range });
      }
      t.fireFlash = 1;
      return true;
    }
    const target = this.findTarget(t, s.range, null, s.minRange || 0);
    if (!target) return false;
    t.aim = { x: target.pos.x, z: target.pos.z };
    if (atk === 'arrow') {
      this.shootArrow(t, target, s.dmg);
      // Extra arrows go to other enemies: the multishot tiers at full damage, the card at 70%.
      const storm = this.has('arrowStorm') && this.nth(t, 5);
      const full = storm ? 7 : (s.multi || 1) - 1;
      const extra = full + (this.has('twin') ? 1 : 0);
      if (storm) this.emit('volley', { tower: t });
      const used = [target];
      for (let i = 0; i < extra; i++) {
        const other = this.findTargetExcept(t, s.range, used);
        if (!other) break;
        used.push(other);
        this.shootArrow(t, other, i < full ? s.dmg : s.dmg * 0.7);
      }
    } else if (atk === 'cannon' || atk === 'lob') {
      const dist = Math.hypot(target.pos.x - t.x, target.pos.z - t.z);
      this.shootShell(t, this.leadPoint(target, this.flightTime(t, dist)), s, s.dmg);
    } else if (atk === 'chain') {
      if (s.ramp) this.beam(t, target, s.dmg, s.ramp);
      else this.chain(t, target, s, s.dmg);
      if (this.has('thunderGod') && this.nth(t, s.ramp ? 9 : 3)) this.thunder(t, target.pos, s.dmg * (s.ramp ? 3 : 1.6));
    }
    t.fireFlash = 1;
    return true;
  }

  // True on every nth attack of a tower.
  nth(t, n) { t.shots = (t.shots || 0) + 1; return t.shots % n === 0; }

  thunder(t, at, dmg) {
    const p = { x: at.x, y: 0.4, z: at.z };
    this.emit('thunder', { tower: t, points: [p] });
    for (const e of [...this.enemies]) if (this.canReach(t, e) && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) <= 2.4) this.damage(e, dmg, 'magic', t);
  }

  arrowHit(p) {
    const e = p.target;
    let dmg = p.dmg;
    if (this.has('crit') && this.rand() < 0.25) { dmg *= 2.5; this.emit('crit', { pos: { ...e.pos } }); }
    if (p.tower.syn.has('iceArrow')) this.slow(e, 0.25, 1);
    if (p.slow) this.slow(e, p.slow, p.slowTime);
    this.damage(e, dmg, p.dmgKind, p.tower, { pierce: p.pierce, bossMul: p.bossMul });
    if (p.stun && e.alive) this.stun(e, p.stun);
  }

  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      if (p.kind === 'arrow') {
        const tgt = p.target.alive ? p.target.pos : p.last;
        if (p.target.alive) Object.assign(p.last, p.target.pos);
        const ty = tgt.y + (p.target.size ?? p.target.def.size) * 0.5;
        const dx = tgt.x - p.pos.x, dy = ty - p.pos.y, dz = tgt.z - p.pos.z;
        const d = Math.hypot(dx, dy, dz);
        const step = p.speed * dt;
        if (d <= step + 0.15) {
          p.done = true;
          if (p.target.alive) this.arrowHit(p);
          this.emit('impact', { projectile: p, pos: { x: tgt.x, y: ty, z: tgt.z } });
        } else {
          p.pos.x += (dx / d) * step; p.pos.y += (dy / d) * step; p.pos.z += (dz / d) * step;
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
          const shatter = p.tower.syn.has('shatter');
          const quake = this.has('quake') && p.tower.type === 'mortar' && !p.bomblet;
          for (const e of [...this.enemies]) {
            if (!e.alive || e.flying) continue;
            const d = Math.hypot(e.pos.x - p.to.x, e.pos.z - p.to.z);
            if (d > p.splash) continue;
            let dmg = p.dmg * (1 - 0.5 * (d / p.splash));
            if (shatter && e.slowT > 0) dmg *= 2;
            this.damage(e, dmg, p.dmgKind, p.tower);
            if ((this.has('burn') || p.burn) && e.alive) e.burn = { dps: (p.dmg * 0.5) / 2.5, t: 2.5, src: p.tower };
            if (p.stun && e.alive) this.stun(e, p.stun);
            if (quake && e.alive) this.stun(e, 0.6);
          }
          if (quake) this.bombs.push({ x: p.to.x, z: p.to.z, t: 0.7, r: p.splash * 1.1, dmg: p.dmg * 0.6, src: p.tower, rock: true });
          if (this.has('inferno') && p.tower.type === 'cannon' && !p.bomblet) this.zones.push({ x: p.to.x, z: p.to.z, r: p.splash * 0.85, t: 3, max: 3, dps: p.dmg * 0.3, kind: 'magic', src: p.tower, type: 'fire' });
          if (p.lava) this.zones.push({ x: p.to.x, z: p.to.z, r: p.splash * 0.9, t: p.lavaT, max: p.lavaT, dps: p.dmg * p.lava, kind: 'magic', src: p.tower, type: 'fire' });
          if (p.rubble) this.zones.push({ x: p.to.x, z: p.to.z, r: p.splash, t: p.rubble, max: p.rubble, dps: 0, slow: 0.45, src: p.tower, type: 'rubble' });
          this.emit('explode', { pos: p.to, radius: p.splash, small: !!p.bomblet, big: p.big, rock: p.rock });
          for (let i = 0; i < p.cluster; i++) {
            // Bomblets scatter around the blast.
            const a = (i / p.cluster) * Math.PI * 2 + this.rand();
            const r = p.splash * 0.9 + this.rand() * 1.2;
            const to = { x: p.to.x + Math.cos(a) * r, y: 0, z: p.to.z + Math.sin(a) * r };
            this.projectiles.push({
              id: nextId++, kind: 'shell', tower: p.tower, dmg: p.dmg * 0.5, splash: 1.7, dmgKind: p.dmgKind, cluster: 0, bomblet: true, burn: p.burn, rock: p.rock, lava: 0, rubble: 0,
              from: { x: p.to.x, y: 0.4, z: p.to.z }, to, t: 0, T: 0.38, pos: { x: p.to.x, y: 0.4, z: p.to.z },
            });
            this.emit('shoot', { tower: p.tower, projectile: this.projectiles.at(-1), bomblet: true });
          }
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.done);
  }

  // ---------- Meteor ----------
  meteorCooldown() { return METEOR.cooldown * (1 - 0.08 * this.perk('meteor')) * (this.has('meteorMaster') ? 0.6 : 1); }

  castMeteor(x, z) {
    if (this.meteorCd > 0 || this.state !== 'playing' || this.silenced()) return false;
    this.meteorCd = this.meteorCooldown();
    const m = { id: nextId++, x, z, t: METEOR.delay };
    this.meteors.push(m);
    this.emit('meteorCast', { meteor: m });
    if (this.has('starfall')) for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + this.rand(), r = 2.5 + this.rand() * 3;
      const k = { id: nextId++, x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, t: METEOR.delay + 0.35 + i * 0.22, small: true };
      this.meteors.push(k);
      this.emit('meteorCast', { meteor: k });
    }
    return true;
  }

  updateMeteors(dt) {
    this.meteorCd = Math.max(0, this.meteorCd - dt);
    for (const m of this.meteors) {
      m.t -= dt;
      if (m.t <= 0) {
        m.done = true;
        const reach = METEOR.radius * (m.small ? 0.65 : 1);
        const dmg = (m.small ? 0.35 : 1) * METEOR.dmg * (1 + 0.12 * Math.max(0, this.waveIndex)) * Math.sqrt(this.diff.hpMul) * (this.has('meteorMaster') ? 1.3 : 1) * (this.has('thunderMeteor') ? 1.5 : 1);
        const before = this.kills;
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          const d = Math.hypot(e.pos.x - m.x, e.pos.z - m.z);
          if (d > reach) continue;
          this.damage(e, dmg * (1 - 0.4 * d / reach), 'magic', null, { meteor: true });
          if (e.alive && this.has('thunderMeteor')) this.freeze(e, 2);
        }
        this.tally.meteorBest = Math.max(this.tally.meteorBest, this.kills - before);
        this.emit('meteorImpact', { meteor: m, radius: reach });
      }
    }
    this.meteors = this.meteors.filter((m) => !m.done);
  }

  // ---------- Possession (player takes control of a tower) ----------
  possessDuration() { return POSSESS.duration + (this.has('possess') ? 5 : 0); }
  possessCooldown() { return POSSESS.cooldown * (1 - 0.1 * this.perk('ride')) * (this.has('possess') ? 0.6 : 1); }
  canPossess() { return this.state === 'playing' && !this.possessed && this.possessCd <= 0 && !this.draft; }

  possess(t) {
    if (!this.canPossess() || !this.towers.includes(t) || t.def.attack === 'aura') return false;
    this.possessed = { tower: t, t: this.possessDuration(), max: this.possessDuration(), special: this.has('ace') ? 2 : 1 };
    t.manualCd = 0;
    this.emit('possess', { tower: t });
    return true;
  }

  unpossess() {
    if (!this.possessed) return;
    const t = this.possessed.tower;
    this.possessed = null;
    this.possessCd = this.possessCooldown();
    this.emit('unpossess', { tower: t });
  }

  // Real-time clock for possession (it should not stretch with slow motion).
  tickPossess(realDt) {
    if (this.possessed) {
      this.possessed.t -= realDt;
      if (this.possessed.t <= 0 || this.state !== 'playing') this.unpossess();
    } else if (!this.draft && this.state === 'playing') {
      this.possessCd = Math.max(0, this.possessCd - realDt);
    }
  }

  rideReach(t) { return this.stats(t).range * (t.type === 'mortar' ? 1.25 : 1.7); }

  // aim: { x, z, enemy? }. Returns false if the shot could not be taken.
  manualFire(aim) {
    if (!this.possessed || this.draft) return false;
    const t = this.possessed.tower;
    if (t.manualCd > 0) return false;
    const s = this.stats(t);
    const reach = this.rideReach(t);
    if (Math.hypot(aim.x - t.x, aim.z - t.z) > reach) { this.emit('tooFar', { tower: t }); return false; }
    const dmg = s.dmg * this.possessDmg();
    let enemy = aim.enemy && aim.enemy.alive && this.canHit(t, aim.enemy) ? aim.enemy : null;
    t.aim = { x: aim.x, z: aim.z };
    if (t.type === 'arrow') {
      this.shootArrow(t, enemy, dmg, aim);
    } else if (t.type === 'cannon' || t.type === 'mortar') {
      const to = enemy ? this.leadPoint(enemy, this.flightTime(t, Math.hypot(enemy.pos.x - t.x, enemy.pos.z - t.z))) : aim;
      this.shootShell(t, to, s, dmg);
    } else if (t.type === 'frost') {
      this.frostBlast(t, aim.x, aim.z, 2.8, s, dmg);
      this.emit('pulse', { tower: t, range: 2.8, at: { x: aim.x, z: aim.z }, manual: true });
    } else if (t.type === 'arcane') {
      if (!enemy) {
        let best = null, bd = 3.5;
        for (const e of this.enemies) {
          if (!this.canHit(t, e)) continue;
          const d = Math.hypot(e.pos.x - aim.x, e.pos.z - aim.z);
          if (d < bd) { bd = d; best = e; }
        }
        enemy = best;
      }
      if (!enemy) { this.emit('miss', { tower: t, at: aim }); }
      else this.chain(t, enemy, s, dmg, 2);
    }
    t.manualCd = 1 / (s.rate * POSSESS.rate);
    t.fireFlash = 1;
    this.emit('manualShot', { tower: t });
    return true;
  }

  possessDmg() { return this.has('ace') ? 3.5 : POSSESS.dmg; }

  // The one big move of a ride. aim: { x, z }
  manualSpecial(aim) {
    const P = this.possessed;
    if (!P || this.draft || P.special <= 0) return false;
    const t = P.tower;
    const s = this.stats(t);
    const reach = this.rideReach(t);
    const k = this.possessDmg() / POSSESS.dmg;
    P.special--;
    this.tally.specials++;
    if (t.type === 'arrow') {
      let dx = aim.x - t.x, dz = aim.z - t.z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      const to = { x: t.x + dx * reach * 1.3, z: t.z + dz * reach * 1.3 };
      for (const e of [...this.enemies]) {
        if (!this.canHit(t, e)) continue;
        const along = (e.pos.x - t.x) * dx + (e.pos.z - t.z) * dz;
        if (along < 0 || along > reach * 1.3) continue;
        const side = Math.abs((e.pos.x - t.x) * dz - (e.pos.z - t.z) * dx);
        if (side < 1.4) this.damage(e, s.dmg * 6 * k, 'phys', t, { pierce: true });
      }
      this.emit('pierceShot', { tower: t, to });
    } else if (t.type === 'cannon') {
      this.shootShell(t, aim, s, s.dmg * 5 * k, true);
    } else if (t.type === 'mortar') {
      for (let i = 0; i < 5; i++) {
        const a = this.rand() * Math.PI * 2, r = i ? 1 + this.rand() * 2.2 : 0;
        this.shootShell(t, { x: aim.x + Math.cos(a) * r, z: aim.z + Math.sin(a) * r }, s, s.dmg * 2.2 * k, false, i * 0.18);
      }
    } else if (t.type === 'frost') {
      const r = s.range * 1.4;
      for (const e of [...this.enemies]) {
        if (!this.canHit(t, e) || Math.hypot(e.pos.x - t.x, e.pos.z - t.z) > r) continue;
        this.freeze(e, 2.5);
        this.damage(e, s.dmg * 4 * k, 'magic', t);
      }
      this.emit('deepFreeze', { tower: t, radius: r });
    } else if (t.type === 'arcane') {
      const near = this.enemies.filter((e) => this.canHit(t, e) && Math.hypot(e.pos.x - t.x, e.pos.z - t.z) <= reach)
        .sort((a, b) => a.remaining - b.remaining).slice(0, 8);
      this.emit('smite', { tower: t, points: near.map((e) => ({ x: e.pos.x, y: e.pos.y + 0.6, z: e.pos.z })) });
      for (const e of near) this.damage(e, s.dmg * 3 * k, 'magic', t);
    }
    t.fireFlash = 1;
    this.emit('special', { tower: t });
    return true;
  }

  // ---------- Hero ----------
  makeHero({ id, level = 1, stars = 1 }) {
    const def = heroStats(id, level, stars);
    this.hero = {
      isHero: true, id: nextId++, heroId: id, type: 'hero', def, level: 0, stars, heroLevel: level,
      x: 0, z: 0, c: -1, r: -1, placed: false, moving: false, goal: null,
      cooldown: 0.5, skillCd: 6, dealt: 0, kills: 0, aim: null, fireFlash: 0, swing: 0,
      syn: new Set(), mode: 'first', facing: Math.PI / 2,
    };
    this.applyHeroMods();
  }

  applyHeroMods() {
    const H = this.hero;
    const def = heroStats(H.heroId, H.heroLevel, H.stars);
    def.dmg = Math.round(def.dmg * (1 + 0.06 * this.perk('hero')) * (1 + 0.35 * this.has('bond')) * 10) / 10;
    if (this.has('haste')) def.skillCd = Math.round(def.skillCd * 0.7);
    H.def = def;
  }

  heroSpotProblem(c, r) {
    const b = this.board;
    if (!inGrid(c, r) || !b.isLand(c, r)) return 'void';
    if (b.isSpecial(c, r)) return 'special';
    if (b.feature(c, r) === 'forest') return 'forest';
    if (this.towerAt.has(this.key(c, r))) return 'taken';
    return null;
  }

  // The first placement drops the hero in; later ones make it run there.
  placeHero(c, r) {
    const H = this.hero;
    if (!H || this.state !== 'playing' || this.heroSpotProblem(c, r)) return false;
    const w = tileToWorld(c, r);
    if (!H.placed) {
      Object.assign(H, { placed: true, c, r, x: w.x, z: w.z });
      this.touchStats();
      this.emit('heroPlace', { hero: H });
      return true;
    }
    if (H.c === c && H.r === r && !H.moving) return false;
    H.goal = { c, r, x: w.x, z: w.z };
    H.moving = true;
    this.touchStats();
    this.emit('heroMove', { hero: H });
    return true;
  }

  updateHero(dt) {
    const H = this.hero;
    if (!H || !H.placed) return;
    H.fireFlash = Math.max(0, H.fireFlash - dt * 4);
    H.swing = Math.max(0, H.swing - dt);
    H.skillCd = Math.max(0, H.skillCd - dt);
    if (H.moving) {
      const dx = H.goal.x - H.x, dz = H.goal.z - H.z, d = Math.hypot(dx, dz), step = 7.5 * dt;
      H.facing = Math.atan2(dx, dz);
      if (d <= step) {
        Object.assign(H, { x: H.goal.x, z: H.goal.z, c: H.goal.c, r: H.goal.r, moving: false, goal: null });
        this.touchStats();
        this.emit('heroArrive', { hero: H });
      } else { H.x += (dx / d) * step; H.z += (dz / d) * step; }
      return;
    }
    H.cooldown -= dt * (this.feverT > 0 ? FEVER.rate : 1);
    if (H.cooldown > 0) return;
    const s = H.def;
    const target = this.findTarget(H, s.range);
    if (!target) { H.cooldown = 0.1; return; }
    H.aim = { x: target.pos.x, z: target.pos.z };
    H.facing = Math.atan2(target.pos.x - H.x, target.pos.z - H.z);
    this.heroAttack(H, target, s);
    H.cooldown = 1 / (s.rate * (this.has('awaken') ? 1.4 : 1));
    H.swing = 0.4;
    H.fireFlash = 1;
  }

  heroAttack(H, target, s) {
    if (s.attack === 'melee') {
      const at = { x: target.pos.x, z: target.pos.z };
      for (const e of [...this.enemies]) {
        if (!this.canReach(H, e)) continue;
        const d = e === target ? 0 : Math.hypot(e.pos.x - at.x, e.pos.z - at.z);
        if (d > s.splash) continue;
        this.damage(e, s.dmg * (e === target ? 1 : 0.6), s.kind, H, { pierce: s.pierce });
        if (s.burn && e.alive) e.burn = { dps: s.dmg * 0.25, t: 2.5, src: H };
      }
      this.emit('heroSlash', { hero: H, pos: at, radius: s.splash, fire: !!s.burn });
    } else if (s.attack === 'arrow') {
      this.shootArrow(H, target, s.dmg);
    } else if (s.attack === 'bolt') {
      this.shootArrow(H, target, s.dmg, null, { bolt: true, slow: s.slow, slowTime: s.slowTime, dmgKind: 'magic' });
    } else if (s.attack === 'line') {
      let dx = target.pos.x - H.x, dz = target.pos.z - H.z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      const reach = s.range + 0.8;
      for (const e of [...this.enemies]) {
        if (!this.canHit(H, e)) continue;
        const along = (e.pos.x - H.x) * dx + (e.pos.z - H.z) * dz;
        const side = Math.abs((e.pos.x - H.x) * dz - (e.pos.z - H.z) * dx);
        if (along >= -0.3 && along <= reach && side < 0.95) this.damage(e, s.dmg, s.kind, H, { pierce: s.pierce });
      }
      this.emit('heroLine', { hero: H, to: { x: H.x + dx * reach, z: H.z + dz * reach } });
    } else if (s.attack === 'bomb') {
      const dist = Math.hypot(target.pos.x - H.x, target.pos.z - H.z);
      this.shootShell(H, this.leadPoint(target, 0.55 + dist / 22), s, s.dmg);
    } else if (s.attack === 'chain') {
      this.chain(H, target, s, s.dmg);
    }
  }

  // The spot within reach with the most enemies around it.
  crowdPoint(from, reach, radius, air = true) {
    let best = null, bn = 0;
    for (const e of this.enemies) {
      if (!e.alive || (e.flying && !air) || Math.hypot(e.pos.x - from.x, e.pos.z - from.z) > reach) continue;
      let n = 0;
      for (const o of this.enemies) if (o.alive && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < radius) n += o.def.boss ? 3 : 1;
      if (n > bn) { bn = n; best = { x: e.pos.x, z: e.pos.z }; }
    }
    return best;
  }

  heroSkillReady() {
    const H = this.hero;
    return !!H && H.placed && !H.moving && H.skillCd <= 0 && this.state === 'playing' && !this.draft && !this.silenced();
  }

  castHeroSkill() {
    if (!this.heroSkillReady()) return false;
    const H = this.hero, s = H.def, P = s.skillPower, base = s.dmg;
    if (!this.enemies.some((e) => e.alive)) { this.emit('heroNoTarget', { hero: H }); return false; }
    const around = (r, fn) => {
      for (const e of [...this.enemies]) if (e.alive && Math.hypot(e.pos.x - H.x, e.pos.z - H.z) <= r) fn(e);
    };
    const ev = { hero: H, skill: s.skill.id };
    switch (s.skill.id) {
      case 'bash':
        around(3.8, (e) => { this.damage(e, base * 4 * P, 'phys', H); this.stun(e, 2); });
        ev.radius = 3.8; break;
      case 'whirl':
        around(4.2, (e) => { this.damage(e, base * 4.5 * P, 'phys', H, { pierce: true }); this.slow(e, 0.5, 2.5); });
        ev.radius = 4.2; break;
      case 'blizzard':
        around(8, (e) => { this.slow(e, 0.65, 4); this.damage(e, base * 2.5 * P, 'magic', H); });
        ev.radius = 8; break;
      case 'breath':
        around(5.2, (e) => { this.damage(e, base * 5 * P, 'magic', H); if (e.alive) e.burn = { dps: base * 0.8 * P, t: 4, src: H }; });
        this.zones.push({ x: H.x, z: H.z, r: 4, t: 3, max: 3, dps: base * 1.2 * P, kind: 'magic', src: H, type: 'fire' });
        ev.radius = 5.2; break;
      case 'rain': {
        const at = this.crowdPoint(H, s.range + 2, 3.4);
        if (!at) { this.emit('heroNoTarget', { hero: H }); return false; }
        this.zones.push({ x: at.x, z: at.z, r: 3.4, t: 3, max: 3, dps: base * 2.4 * P, kind: 'phys', src: H, type: 'rain' });
        ev.at = at; ev.radius = 3.4; break;
      }
      case 'bigbomb': {
        const at = this.crowdPoint(H, s.range + 3, 4, false);
        if (!at) { this.emit('heroNoTarget', { hero: H }); return false; }
        this.bombs.push({ x: at.x, z: at.z, t: 0.8, r: 4.6, dmg: base * 9 * P, src: H });
        ev.at = at; ev.radius = 4.6; break;
      }
      case 'shadow': {
        const list = this.enemies.filter((e) => e.alive).sort((a, b) => a.remaining - b.remaining).slice(0, 10);
        for (const e of list) this.damage(e, base * 6 * P, 'phys', H, { pierce: true });
        ev.points = list.map((e) => ({ x: e.pos.x, y: e.pos.y + 0.6, z: e.pos.z })); break;
      }
      case 'stop': {
        const t = 3 * Math.min(1.6, Math.sqrt(P));
        for (const e of this.enemies) { if (!e.alive) continue; if (e.def.boss) this.slow(e, 0.7, t); else e.frozen = Math.max(e.frozen, t); }
        ev.time = t; break;
      }
    }
    H.skillCd = s.skillCd;
    H.fireFlash = 1;
    H.swing = 0.6;
    this.tally.heroSkills++;
    if (this.has('awaken')) this.addHeat(0.3);
    this.emit('heroSkill', ev);
    return true;
  }

  // Areas that keep hurting (arrow rain, dragon fire) and the hero's delayed bomb.
  updateZones(dt) {
    for (const z of this.zones) {
      z.t -= dt;
      for (const e of [...this.enemies]) {
        if (!e.alive || Math.hypot(e.pos.x - z.x, e.pos.z - z.z) > z.r || (e.flying && z.src.def.air === false)) continue;
        if (z.slow) this.slow(e, z.slow, 0.3);
        if (z.dps) this.damage(e, z.dps * dt, z.kind, z.src, { silent: true });
      }
    }
    this.zones = this.zones.filter((z) => z.t > 0);
    for (const b of this.bombs) {
      b.t -= dt;
      if (b.t > 0) continue;
      b.done = true;
      for (const e of [...this.enemies]) {
        if (!e.alive || e.flying) continue;
        const d = Math.hypot(e.pos.x - b.x, e.pos.z - b.z);
        if (d <= b.r) this.damage(e, b.dmg * (1 - 0.4 * d / b.r), 'phys', b.src);
      }
      this.emit('explode', { pos: { x: b.x, y: 0, z: b.z }, radius: b.r, big: !b.rock, rock: b.rock });
    }
    this.bombs = this.bombs.filter((b) => !b.done);
  }

  // ---------- Main update ----------
  update(dt) {
    if (this.state !== 'playing' || this.draft) return;
    const steps = Math.ceil(dt / (1 / 60));
    const h = dt / steps;
    for (let i = 0; i < steps && this.state === 'playing' && !this.draft; i++) this.step(h);
  }

  step(dt) {
    this.time += dt;
    this.updateFever(dt);
    if (this.has('goldenAge') && this.rich !== this.richness()) { this.rich = this.richness(); this.touchStats(); }

    for (const s of this.spawners) {
      s.timer -= dt;
      while (s.timer <= 0 && s.left > 0) {
        this.spawnEnemy(s.type, s.wave, null, false, s.hpMul || 1);
        s.left--;
        s.timer += s.every;
      }
    }
    this.spawners = this.spawners.filter((s) => s.left > 0);

    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.slowT > 0) e.slowT -= dt;
      if (e.frozen > 0) e.frozen -= dt;
      if (e.stunT > 0) e.stunT -= dt;
      if (e.vulnT > 0) e.vulnT -= dt;
      if (e.brittleT > 0) e.brittleT -= dt;
      if (e.dashT > 0) e.dashT -= dt;
      if (e.phaseT > 0) e.phaseT -= dt;
      if (e.elite === 'regen' && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.02 * dt);
      this.ability(e, dt);
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.burn) {
        this.damage(e, e.burn.dps * dt, 'magic', e.burn.src, { silent: true });
        e.burn.t -= dt;
        if (e.burn.t <= 0) e.burn = null;
        if (!e.alive) continue;
      }
      let arrived;
      if (e.flying) {
        e.dist += this.effSpeed(e) * dt;
        arrived = e.dist >= this.board.airPath.length;
        if (!arrived) this.placeFlyer(e);
      } else {
        arrived = this.moveGround(e, dt);
      }
      if (arrived) {
        e.alive = false;
        e.leaked = true;
        this.lives = Math.max(0, this.lives - e.lives);
        if (e.lives > 0) this.leakedIn.add(e.wave);
        if (this.has('lastStand')) this.touchStats();
        this.emit('leak', { enemy: e });
        if (this.lives <= 0) {
          this.state = 'lost';
          if (this.possessed) this.unpossess();
          this.emit('lose');
          return;
        }
        continue;
      }
      this.updateRemaining(e);
    }

    // Lightning walls
    for (const w of this.walls) {
      const dps = 0.35 * (this.stats(w.a).dmg + this.stats(w.b).dmg);
      const ax = w.a.x, az = w.a.z, bx = w.b.x, bz = w.b.z;
      const lx = bx - ax, lz = bz - az, len2 = lx * lx + lz * lz;
      w.active = false;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const k = Math.max(0, Math.min(1, ((e.pos.x - ax) * lx + (e.pos.z - az) * lz) / len2));
        const d = Math.hypot(ax + lx * k - e.pos.x, az + lz * k - e.pos.z);
        if (d < 0.9) { this.damage(e, dps * dt, 'magic', w.a, { silent: true, wall: true }); w.active = true; }
      }
    }

    const ctrl = this.possessed ? this.possessed.tower : null;
    for (const t of this.towers) {
      t.fireFlash = Math.max(0, t.fireFlash - dt * 4);
      if (t === ctrl) { t.manualCd = Math.max(0, t.manualCd - dt * (this.feverT > 0 ? FEVER.rate : 1)); continue; }
      if (t.jam > 0) { t.jam -= dt; if (t.jam <= 0) { if (t.type === 'beacon') this.touchStats(); this.emit('unjam', { tower: t }); } continue; }
      if (t.def.attack === 'aura') continue;
      t.cooldown -= dt * (this.feverT > 0 ? FEVER.rate : 1);
      if (t.cooldown <= 0) {
        if (this.fire(t)) t.cooldown = 1 / this.stats(t).rate;
        else t.cooldown = 0.05;
      }
    }

    this.updateHero(dt);
    this.updateZones(dt);
    this.updateProjectiles(dt);
    this.updateMeteors(dt);

    // Ice shards from frozen enemies (queued so chain reactions stay shallow).
    let guard = 0;
    while (this.shardQueue.length && guard++ < 40) {
      const s = this.shardQueue.shift();
      const dmg = (30 + 8 * s.wave) * Math.sqrt(this.diff.hpMul);
      this.emit('shards', { pos: s });
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Math.hypot(e.pos.x - s.x, e.pos.z - s.z) <= 2.6) this.damage(e, dmg, 'magic', null);
      }
    }

    const gone = this.enemies.filter((e) => !e.alive);
    if (gone.length) {
      for (const e of gone) this.aliveByWave.set(e.wave, this.aliveByWave.get(e.wave) - 1);
      this.enemies = this.enemies.filter((e) => e.alive);
    }
    for (const [w, alive] of this.aliveByWave) {
      if (alive <= 0 && !this.clearedWaves.has(w) && !this.spawners.some((s) => s.wave === w)) {
        this.clearedWaves.add(w);
        let bonus = 20 + (w + 1) * 4;
        if (this.has('midas')) bonus = Math.round(bonus * 1.5);
        if (this.has('interest')) bonus += Math.min(60, Math.floor(this.gold * 0.1));
        // Rounds without a single leak build a streak that pays a little more each time.
        this.streak = this.leakedIn.has(w) ? 0 : this.streak + 1;
        this.tally.bestStreak = Math.max(this.tally.bestStreak, this.streak);
        const perfect = this.streak ? Math.min(20, 4 * this.streak) : 0;
        const income = this.roundIncome();
        this.gold += bonus + perfect + income;
        if (this.event && this.event.wave === w) { this.event = null; this.touchStats(); }
        this.emit('waveClear', { wave: w, bonus, perfect, income, streak: this.streak });
        this.settleContract(w);
        if (w < this.totalWaves - 1) this.openDraft();
      }
    }

    if (this.spawners.length === 0 && this.enemies.length === 0) {
      if (this.waveIndex >= this.totalWaves - 1) {
        this.state = 'won';
        if (this.possessed) this.unpossess();
        this.emit('win');
        return;
      }
      if (this.waveIndex >= 0 && !this.draft) {
        if (this.countdown == null) this.countdown = BETWEEN_WAVES;
        this.countdown -= dt;
        if (this.countdown <= 0) this.startNextWave(false);
      }
    }
  }

  // Waves fully beaten.
  get cleared() { return this.clearedWaves.size; }
  // Ranking score: waves beaten first, then lives left.
  score() { return this.cleared * 100 + (this.state === 'lost' ? 0 : this.lives); }

  stars() {
    if (this.state !== 'won') return 0;
    const r = this.lives / this.maxLives;
    return r >= 0.9 ? 3 : r >= 0.5 ? 2 : 1;
  }
}
