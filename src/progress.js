// Records, achievements and unlocks kept in this browser, plus the shared leaderboard
// (only where the page is served with a database: the Claude artifact).
import { todayKey } from './game/sim.js';
import { HEROES } from './game/heroes.js';

const KEY = 'skyisle-progress';

// Achievements pay out gems; a few also unlock blessing cards.
export const ACHIEVEMENTS = [
  { id: 'stage1', name: '첫 발걸음', desc: '스테이지 1 클리어', gems: 50 },
  { id: 'grass', name: '들판의 수호자', desc: '초록 들판(스테이지 1~4) 모두 클리어', gems: 150 },
  { id: 'autumn', name: '협곡의 수호자', desc: '단풍 협곡(스테이지 5~8) 모두 클리어', gems: 200 },
  { id: 'snow', name: '하늘섬의 주인', desc: '서리 고원(스테이지 9~12) 모두 클리어', gems: 300 },
  { id: 'perfect', name: '흠집 하나 없이', desc: '아무 스테이지나 별 세 개로 클리어', gems: 80 },
  { id: 'allStars', name: '별을 모으는 자', desc: '모든 스테이지에서 별 세 개', gems: 500 },
  { id: 'ultimate', name: '궁극의 포탑', desc: '포탑 하나를 4단계까지 올리기', gems: 80 },
  { id: 'ultimates', name: '모든 길의 끝', desc: '여덟 가지 4단계 업그레이드를 모두 만들어 보기', goal: 8, stat: 'ultimates', gems: 300 },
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
  { id: 'kills', name: '전설의 수호자', desc: '누적 5,000마리 처치', goal: 5000, stat: 'kills', gems: 200 },
];

const START_GEMS = 1000;

function blank() {
  return {
    v: 5,
    stages: {},        // stage number -> { stars, cleared }
    best: {},          // `${mode}:${map}` -> { wave }
    daily: {},         // dayKey -> best score
    dailyPaid: {},     // dayKey -> true once the day's gems are paid
    done: {},          // achievement id -> time
    totals: { wallKills: 0, possessKills: 0, kills: 0, elites: 0, heroSkills: 0, ultimates: [] },
    tutorial: false,
    coins: 0,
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

  // ----- Stages -----
  stageStars(n) { return state.stages[n]?.stars || 0; },
  stageCleared(n) { return !!state.stages[n]?.cleared; },
  stageOpen(n) { return n === 1 || this.stageCleared(n - 1); },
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
  commit(g, stageReward) {
    const won = g.state === 'won';
    const reward = { coins: 0, gems: 0, newStars: 0, first: false };
    if (g.mode === 'stage') {
      const old = state.stages[g.stage] || { stars: 0, cleared: false };
      const stars = g.stars();
      reward.first = won && !old.cleared;
      reward.newStars = Math.max(0, stars - old.stars);
      if (won) {
        const r = stageReward(g.stage, stars, reward.first, reward.newStars);
        reward.coins = r.coins; reward.gems = r.gems;
      } else {
        reward.coins = Math.round(g.cleared * (8 + g.stage * 2));
      }
      state.stages[g.stage] = { stars: Math.max(old.stars, stars), cleared: old.cleared || won };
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
    const t = state.totals;
    t.wallKills += g.tally.wallKills;
    t.possessKills += g.tally.possessKills;
    t.kills += g.kills;
    t.elites += g.tally.elites;
    t.heroSkills += g.tally.heroSkills;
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
    give('ultimate', state.totals.ultimates.length > 0);
    give('legend', Object.keys(state.heroes).some((id) => HEROES[id]?.rarity === 'legendary'));
    give('hero20', Object.values(state.heroes).some((h) => h.level >= 20));
    if (g) {
      give('titan', g.tally.titans > 0);
      give('endless25', g.mode === 'endless' && g.cleared >= 25);
      give('daily', g.mode === 'daily' && g.state === 'won');
      give('meteor10', g.tally.meteorBest >= 10);
      give('golden', g.tally.golden > 0);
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
