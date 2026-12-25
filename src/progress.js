// Records, achievements and unlocks kept in this browser, plus the shared leaderboard
// (only where the page is served with a database: the Claude artifact).
import { todayKey, Game } from './game/sim.js';
import { TOWER_ORDER, TOWER_UNLOCK } from './game/data.js';
import { STAGES, stageReward } from './game/stages.js';
import { PERKS, perkSpent, perkNext } from './game/perks.js';
import { rng } from './game/map.js';
import { HEROES } from './game/heroes.js';

const KEY = 'skyisle-progress';
const RUN_KEY = 'skyisle-run';

// Achievements pay out gems; a few also unlock blessing cards.
export const ACHIEVEMENTS = [
  { id: 'stage1', name: '첫 발걸음', desc: '스테이지 1 클리어', gems: 50 },
  { id: 'grass', name: '들판의 수호자', desc: '초록 들판(스테이지 1~4) 모두 클리어', gems: 150 },
  { id: 'autumn', name: '협곡의 수호자', desc: '단풍 협곡(스테이지 5~8) 모두 클리어', gems: 200 },
  { id: 'snow', name: '하늘섬의 주인', desc: '서리 고원(스테이지 9~12) 모두 클리어', gems: 300 },
  { id: 'perfect', name: '흠집 하나 없이', desc: '아무 스테이지나 별 세 개로 클리어', gems: 80 },
  { id: 'allStars', name: '별을 모으는 자', desc: '모든 스테이지에서 별 세 개', gems: 500 },
  { id: 'ultimate', name: '궁극의 포탑', desc: '포탑 하나를 4단계까지 올리기', gems: 80 },
  { id: 'ultimates', name: '모든 길의 끝', desc: '열두 가지 4단계 업그레이드를 모두 만들어 보기', goal: 12, stat: 'ultimates', gems: 300 },
  { id: 'elites', name: '정예 사냥꾼', desc: '정예 적 누적 100마리 처치', goal: 100, stat: 'elites', gems: 120 },
  { id: 'titan', name: '거인 쓰러뜨리기', desc: '바위 거인 처치', gems: 100 },
  { id: 'legend', name: '전설과 함께', desc: '전설 영웅 얻기', gems: 100 },
  { id: 'hero20', name: '든든한 동료', desc: '영웅 하나를 20레벨까지 키우기', gems: 150 },
  { id: 'skills', name: '영웅의 힘', desc: '영웅 스킬 누적 100번 쓰기', goal: 100, stat: 'heroSkills', gems: 100 },
  { id: 'endless25', name: '끝없는 하늘', desc: '무한 모드 라운드 25 돌파', gems: 150 },
  { id: 'daily', name: '오늘도 무사히', desc: '오늘의 도전 완료', gems: 60 },
  { id: 'wall', name: '번개 장인', desc: '번개 벽으로 누적 100마리 처치', goal: 100, stat: 'wallKills', gems: 80 },
  { id: 'pilot', name: '하늘의 조종사', desc: '포탑에 타서 누적 50마리 처치', goal: 50, stat: 'possessKills', unlocks: '축복 카드 「하늘의 에이스」', gems: 80 },
  { id: 'meteor10', name: '유성우', desc: '유성 한 번으로 10마리 처치', unlocks: '축복 카드 「천둥 유성」', gems: 80 },
  { id: 'golden', name: '황금 사냥꾼', desc: '황금 고블린 처치', unlocks: '축복 카드 「미다스의 손」', gems: 60 },
  { id: 'fort', name: '추락하는 요새', desc: '하늘 요새 격추', gems: 100 },
  { id: 'streak8', name: '빈틈없는 방어', desc: '한 판에서 여덟 라운드 연속으로 적을 하나도 놓치지 않기', gems: 100 },
  { id: 'hard1', name: '악몽에서 깨어나', desc: '악몽 난이도 스테이지 하나 클리어', gems: 150 },
  { id: 'hardAll', name: '밤을 끝낸 자', desc: '열두 스테이지 모두 악몽 난이도로 클리어', gems: 600 },
  { id: 'combo50', name: '쉴 틈 없는 공격', desc: '한 번에 60마리 연속 처치', gems: 80 },
  { id: 'evolve', name: '진화의 순간', desc: '축복 카드 진화시키기', gems: 80 },
  { id: 'evolve3', name: '완성된 조합', desc: '한 판에서 카드를 세 번 진화시키기', gems: 200 },
  { id: 'contracts', name: '겁 없는 계약자', desc: '위험 계약 누적 10번 성공', goal: 10, stat: 'contracts', gems: 120 },
  { id: 'missions', name: '성실한 수호자', desc: '오늘의 임무 누적 30개 완료', goal: 30, stat: 'missions', gems: 200 },
  { id: 'kills', name: '전설의 수호자', desc: '누적 5,000마리 처치', goal: 5000, stat: 'kills', gems: 200 },
];

// Daily missions: three a day, picked from this list by the date.
export const MISSIONS = [
  { id: 'kill', text: '적 200마리 처치', goal: 200 },
  { id: 'clear', text: '스테이지 2번 클리어', goal: 2 },
  { id: 'rounds', text: '라운드 20개 막기', goal: 20 },
  { id: 'boss', text: '보스 3마리 처치', goal: 3 },
  { id: 'skill', text: '영웅 스킬 15번 쓰기', goal: 15 },
  { id: 'special', text: '탑승 특수기 3번 쓰기', goal: 3 },
  { id: 'fever', text: '열기 6번 터뜨리기', goal: 6 },
  { id: 'contract', text: '위험 계약 2번 성공', goal: 2 },
  { id: 'meteor', text: '유성으로 25마리 처치', goal: 25 },
  { id: 'tier4', text: '4단계 포탑 2개 만들기', goal: 2 },
  { id: 'daily', text: '오늘의 도전 한 번 하기', goal: 1, need: () => state.stages[2]?.cleared },
];
export const MISSION_REWARD = { coins: 80, gems: 30, all: 60 };

const START_GEMS = 1000;
const START_COINS = 200;

function blank() {
  return {
    v: 5,
    stages: {},        // stage number -> { stars, cleared }
    best: {},          // `${mode}:${map}` -> { wave }
    daily: {},         // dayKey -> best score
    dailyPaid: {},     // dayKey -> true once the day's gems are paid
    done: {},          // achievement id -> time
    totals: { wallKills: 0, possessKills: 0, kills: 0, elites: 0, heroSkills: 0, ultimates: [], missions: 0, contracts: 0 },
    hard: {},          // stage number -> { stars, cleared } on the nightmare version
    perks: {},         // constellation id -> level
    seen: {},          // enemy type -> how many were beaten
    mission: { day: 0, count: {}, claimed: {}, all: false },
    tutorial: false,
    coins: START_COINS,
    gems: START_GEMS,
    heroes: { leo: { level: 1, stars: 1, shards: 0 } },
    hero: 'leo',
    pity: 0,
    pulls: 0,
    lastStage: 1,
  };
}

let state = blank();
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
  // Saves from before stages keep their achievements and totals only.
  if (saved.v === 5) state = { ...blank(), ...saved };
  else if (saved.done) {
    state.tutorial = !!saved.tutorial;
    for (const k of ['wallKills', 'possessKills', 'kills']) state.totals[k] = saved.totals?.[k] || 0;
  }
} catch { /* storage unavailable */ }
state.totals = { ...blank().totals, ...state.totals };
// Enemies met before the encyclopedia existed.
for (const st of STAGES) if (state.stages[st.n]?.cleared) for (const t of [...st.pool, ...st.boss, ...(st.mid ? [st.mid] : [])]) state.seen[t] ??= 0;

function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } }

const REGION_STAGES = { grass: [1, 2, 3, 4], autumn: [5, 6, 7, 8], snow: [9, 10, 11, 12] };

export const progress = {
  get state() { return state; },
  save,
  has(id) { return !!state.done[id]; },
  unlockedSet() { return new Set(Object.keys(state.done)); },
  tutorialDone() { return state.tutorial; },
  setTutorialDone(v = true) { state.tutorial = v; save(); },
  statValue(a) {
    if (a.stat === 'ultimates') return state.totals.ultimates.length;
    return state.totals[a.stat] || 0;
  },

  // ----- Saved run -----
  saveRun(g) {
    if (!g.canSave()) return;
    try { localStorage.setItem(RUN_KEY, JSON.stringify(g.serialize())); } catch { /* ignore */ }
  },
  clearRun() { try { localStorage.removeItem(RUN_KEY); } catch { /* ignore */ } },
  savedRun() {
    try {
      const d = JSON.parse(localStorage.getItem(RUN_KEY) || 'null');
      return d && d.v === 1 ? d : null;
    } catch { return null; }
  },
  loadRun() {
    const d = this.savedRun();
    if (!d) return null;
    try { return Game.restore(d); } catch { this.clearRun(); return null; }
  },
  // A saved run the player will not come back to still pays for the rounds it beat.
  settleSavedRun() {
    const g = this.loadRun();
    this.clearRun();
    return g && g.cleared > 0 ? { ...this.commit(g), g } : null;
  },

  // ----- Towers and constellations -----
  openTowers() { return TOWER_ORDER.filter((t) => !TOWER_UNLOCK[t] || this.stageCleared(TOWER_UNLOCK[t])); },
  starsEarned() { return this.totalStars() + Object.values(state.hard).reduce((a, s) => a + (s.stars || 0), 0); },
  starsFree() { return this.starsEarned() - perkSpent(state.perks); },
  perkLevel(id) { return state.perks[id] || 0; },
  buyPerk(id) {
    const c = perkNext(id, this.perkLevel(id));
    if (!PERKS[id] || c == null || this.starsFree() < c) return false;
    state.perks[id] = this.perkLevel(id) + 1;
    save();
    return true;
  },
  resetPerks() { state.perks = {}; save(); },

  // ----- Daily missions -----
  missions() {
    const day = todayKey();
    if (state.mission.day !== day) { state.mission = { day, count: {}, claimed: {}, all: false }; save(); }
    const pool = MISSIONS.filter((m) => !m.need || m.need());
    const r = rng(day * 31 + 7);
    const list = [];
    while (list.length < 3) list.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    return list.map((m) => ({ ...m, count: Math.min(m.goal, state.mission.count[m.id] || 0), claimed: !!state.mission.claimed[m.id] }));
  },
  missionsReady() { return this.missions().filter((m) => m.count >= m.goal && !m.claimed).length; },
  claimMission(id) {
    const m = this.missions().find((x) => x.id === id);
    if (!m || m.claimed || m.count < m.goal) return null;
    state.mission.claimed[id] = true;
    state.totals.missions++;
    let gems = MISSION_REWARD.gems;
    const all = this.missions().every((x) => x.claimed) && !state.mission.all;
    if (all) { state.mission.all = true; gems += MISSION_REWARD.all; }
    state.coins += MISSION_REWARD.coins;
    state.gems += gems;
    save();
    return { coins: MISSION_REWARD.coins, gems, all };
  },
  countMissions(g) {
    this.missions();
    const c = state.mission.count, add = (k, n) => { if (n) c[k] = (c[k] || 0) + n; };
    add('kill', g.kills); add('rounds', g.cleared); add('boss', g.tally.bosses); add('skill', g.tally.heroSkills);
    add('special', g.tally.specials); add('meteor', g.tally.meteorKills); add('fever', g.tally.fevers); add('contract', g.tally.contracts);
    add('tier4', g.towers.filter((t) => t.ultimate).length);
    add('clear', g.mode === 'stage' && g.state === 'won' ? 1 : 0);
    add('daily', g.mode === 'daily' ? 1 : 0);
  },

  // ----- Stages -----
  stageStars(n) { return state.stages[n]?.stars || 0; },
  stageCleared(n) { return !!state.stages[n]?.cleared; },
  stageOpen(n) { return n === 1 || this.stageCleared(n - 1); },
  hardStars(n) { return state.hard[n]?.stars || 0; },
  hardCleared(n) { return !!state.hard[n]?.cleared; },
  hardOpen(n) { return this.stageCleared(n); },
  clearedCount() { return Object.values(state.stages).filter((s) => s.cleared).length; },
  totalStars() { return Object.values(state.stages).reduce((a, s) => a + (s.stars || 0), 0); },
  endlessOpen() { return this.stageCleared(4); },
  best(mode, map) { return state.best[`${mode}:${map}`] || null; },
  todayBest() { return state.daily[todayKey()] || 0; },
  dailyOpen() { return this.stageCleared(2); },

  // ----- Heroes -----
  owned(id) { return state.heroes[id]; },
  selectedHero() {
    const id = state.heroes[state.hero] ? state.hero : Object.keys(state.heroes)[0];
    const h = state.heroes[id];
    return { id, level: h.level, stars: h.stars };
  },
  selectHero(id) { if (state.heroes[id]) { state.hero = id; save(); } },
  spend(kind, n) {
    if (state[kind] < n) return false;
    state[kind] -= n;
    save();
    return true;
  },
  add(kind, n) { state[kind] += n; save(); },
  addHero(id) {
    const h = state.heroes[id];
    if (!h) { state.heroes[id] = { level: 1, stars: 1, shards: 0 }; save(); return { fresh: true }; }
    h.shards += 10;
    save();
    return { fresh: false, shards: 10 };
  },

  // Called when a run ends. Returns { earned: achievements, reward: { coins, gems, newStars, first } }.
  commit(g) {
    const won = g.state === 'won';
    const reward = { coins: 0, gems: 0, newStars: 0, first: false, towers: [] };
    const openBefore = this.openTowers();
    if (g.mode === 'stage') {
      const book = g.hard ? state.hard : state.stages;
      const old = book[g.stage] || { stars: 0, cleared: false };
      const stars = g.stars();
      reward.first = won && !old.cleared;
      reward.newStars = Math.max(0, stars - old.stars);
      if (won) {
        const r = stageReward(g.stage, stars, reward.first, reward.newStars, g.hard);
        reward.coins = r.coins; reward.gems = r.gems;
      } else {
        reward.coins = Math.round(g.cleared * (8 + g.stage * 2));
      }
      book[g.stage] = { stars: Math.max(old.stars, stars), cleared: old.cleared || won };
      if (won) state.lastStage = Math.min(12, g.stage + 1); else state.lastStage = g.stage;
    } else {
      const k = `${g.mode}:${g.mapId}`;
      state.best[k] = { wave: Math.max(state.best[k]?.wave || 0, g.cleared) };
      if (g.mode === 'endless') { reward.coins = g.cleared * 12; reward.gems = Math.floor(g.cleared / 5) * 10; }
      if (g.mode === 'daily') {
        state.daily[g.day] = Math.max(state.daily[g.day] || 0, g.score());
        reward.coins = g.cleared * 10;
        if (won && !state.dailyPaid[g.day]) { state.dailyPaid[g.day] = true; reward.gems = 80; }
      }
    }
    reward.towers = this.openTowers().filter((x) => !openBefore.includes(x));
    for (const [type, n] of Object.entries(g.tally.byType)) state.seen[type] = (state.seen[type] || 0) + n;
    this.countMissions(g);
    const t = state.totals;
    t.wallKills += g.tally.wallKills;
    t.possessKills += g.tally.possessKills;
    t.kills += g.kills;
    t.elites += g.tally.elites;
    t.heroSkills += g.tally.heroSkills;
    t.contracts += g.tally.contracts;
    t.ultimates = [...new Set([...t.ultimates, ...g.tally.ultimates])];

    const earned = [];
    const give = (id, cond) => {
      if (cond && !state.done[id]) {
        state.done[id] = Date.now();
        const a = ACHIEVEMENTS.find((x) => x.id === id);
        earned.push(a);
        reward.gems += a.gems || 0;
      }
    };
    this.checkAchievements(give, g);
    state.coins += reward.coins;
    state.gems += reward.gems;
    save();
    return { earned, reward };
  },

  checkAchievements(give, g = null) {
    const cleared = (list) => list.every((n) => this.stageCleared(n));
    give('stage1', this.stageCleared(1));
    for (const [r, list] of Object.entries(REGION_STAGES)) give(r, cleared(list));
    give('perfect', Object.values(state.stages).some((s) => s.stars === 3));
    give('allStars', Object.keys(REGION_STAGES).every((r) => REGION_STAGES[r].every((n) => this.stageStars(n) === 3)));
    give('hard1', Object.values(state.hard).some((s) => s.cleared));
    give('hardAll', STAGES.every((s) => state.hard[s.n]?.cleared));
    give('ultimate', state.totals.ultimates.length > 0);
    give('legend', Object.keys(state.heroes).some((id) => HEROES[id]?.rarity === 'legendary'));
    give('hero20', Object.values(state.heroes).some((h) => h.level >= 20));
    if (g) {
      give('titan', g.tally.titans > 0);
      give('fort', (g.tally.byType.skyfort || 0) > 0);
      give('streak8', (g.tally.bestStreak || 0) >= 8);
      give('endless25', g.mode === 'endless' && g.cleared >= 25);
      give('daily', g.mode === 'daily' && g.state === 'won');
      give('meteor10', g.tally.meteorBest >= 10);
      give('golden', g.tally.golden > 0);
      give('combo50', g.tally.bestCombo >= 60);
      give('evolve', g.tally.evolved > 0);
      give('evolve3', g.tally.evolved >= 3);
    }
    for (const a of ACHIEVEMENTS) if (a.goal) give(a.id, this.statValue(a) >= a.goal);
  },

  // Achievements earned outside a run (a summon or a level-up).
  checkNow() {
    const earned = [];
    let gems = 0;
    this.checkAchievements((id, cond) => {
      if (cond && !state.done[id]) {
        state.done[id] = Date.now();
        const a = ACHIEVEMENTS.find((x) => x.id === id);
        earned.push(a);
        gems += a.gems || 0;
      }
    });
    state.gems += gems;
    save();
    return earned;
  },
};

// ---------- Shared leaderboard ----------
// One document per player at scores/<their id>: their best endless run and their daily scores.
let board = null;          // { db, user, me }
let boardPromise = null;
export function leaderboard() {
  if (boardPromise) return boardPromise;
  boardPromise = (async () => {
    const api = window.claude;
    if (!api || !api.use) return null;
    const timeout = new Promise((r) => setTimeout(() => r(null), 12000));
    const ready = (async () => {
      const [db, user] = await Promise.all([api.use('db'), api.use('user')]);
      if (!db || !user) return null;
      const me = await user.id();
      board = { db, user, me };
      return board;
    })().catch(() => null);
    return Promise.race([ready, timeout]);
  })();
  return boardPromise;
}

export async function submitScore(g) {
  const b = await leaderboard();
  if (!b || (g.mode !== 'endless' && g.mode !== 'daily')) return false;
  try {
    const ref = b.db.doc(`scores/${b.me}`);
    const snap = await ref.get();
    const cur = snap.exists ? { ...snap.data() } : {};
    const next = { endless: cur.endless || 0, endlessMap: cur.endlessMap || '', daily: { ...(cur.daily || {}) } };
    let changed = false;
    if (g.mode === 'endless' && g.cleared > next.endless) { next.endless = g.cleared; next.endlessMap = g.mapId; changed = true; }
    if (g.mode === 'daily') {
      const key = String(g.day);
      if (g.score() > (next.daily[key] || 0)) { next.daily[key] = g.score(); changed = true; }
      // Keep a week of days so the document stays small.
      const keep = Object.keys(next.daily).sort().slice(-7);
      next.daily = Object.fromEntries(keep.map((d) => [d, next.daily[d]]));
    }
    if (!changed) return true;
    next.updated = Date.now();
    await ref.set(next);
    return true;
  } catch { return false; }
}

// Returns { daily: [{ id, name, score, me }], endless: [...] } or null when unavailable.
export async function topScores() {
  const b = await leaderboard();
  if (!b) return null;
  try {
    const snap = await b.db.collection('scores').get();
    const day = String(todayKey());
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const daily = rows.filter((r) => r.daily && r.daily[day]).map((r) => ({ id: r.id, score: r.daily[day] })).sort((a, b2) => b2.score - a.score).slice(0, 10);
    const endless = rows.filter((r) => r.endless > 0).map((r) => ({ id: r.id, score: r.endless, map: r.endlessMap })).sort((a, b2) => b2.score - a.score).slice(0, 10);
    const ids = [...new Set([...daily, ...endless].map((r) => r.id))];
    let names = {};
    try { names = ids.length ? await b.user.profiles(ids) : {}; } catch { /* names stay blank */ }
    const name = (id) => (names[id] && names[id].name) || '수호자';
    for (const r of [...daily, ...endless]) { r.name = name(r.id); r.me = r.id === b.me; }
    return { daily, endless };
  } catch { return null; }
}
