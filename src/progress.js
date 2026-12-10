// Records, achievements and unlocks kept in this browser, plus the shared leaderboard
// (only where the page is served with a database: the Claude artifact).
import { todayKey } from './game/sim.js';

const KEY = 'skyisle-progress';

export const ACHIEVEMENTS = [
  { id: 'reach5', name: '첫 발걸음', desc: '아무 모드에서나 웨이브 5 돌파', unlocks: '갈래 섬' },
  { id: 'firstWin', name: '섬의 수호자', desc: '아무 난이도로 모험 모드 승리', unlocks: '초승달 섬' },
  { id: 'hardWin', name: '폭풍을 견딘 자', desc: '어려움 난이도로 승리' },
  { id: 'perfect', name: '흠집 하나 없이', desc: '별 세 개로 승리' },
  { id: 'allMaps', name: '세 섬의 주인', desc: '세 섬 모두에서 승리' },
  { id: 'endless25', name: '끝없는 하늘', desc: '무한 모드 웨이브 25 돌파' },
  { id: 'daily', name: '오늘도 무사히', desc: '오늘의 도전 완료' },
  { id: 'wall', name: '번개 장인', desc: '번개 벽으로 누적 100마리 처치', goal: 100, stat: 'wallKills' },
  { id: 'pilot', name: '하늘의 조종사', desc: '포탑에 타서 누적 50마리 처치', goal: 50, stat: 'possessKills', unlocks: '축복 카드 「하늘의 에이스」' },
  { id: 'meteor10', name: '유성우', desc: '유성 한 번으로 10마리 처치', unlocks: '축복 카드 「천둥 유성」' },
  { id: 'golden', name: '황금 사냥꾼', desc: '황금 고블린 처치', unlocks: '축복 카드 「미다스의 손」' },
  { id: 'branches', name: '갈림길의 장인', desc: '여덟 가지 3단계 갈래를 모두 만들어 보기', goal: 8, stat: 'branches' },
  { id: 'kills', name: '전설의 수호자', desc: '누적 3,000마리 처치', goal: 3000, stat: 'kills' },
];

function blank() {
  return {
    best: {},          // `${mode}:${map}:${difficulty}` -> { stars, wave }
    wins: {},          // map -> true
    daily: {},         // dayKey -> best score
    done: {},          // achievement id -> time
    totals: { wallKills: 0, possessKills: 0, kills: 0, branches: [] },
    tutorial: false,
  };
}

let state = blank();
try { state = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* storage unavailable */ }
state.totals = { ...blank().totals, ...state.totals };

function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } }

export const progress = {
  get state() { return state; },
  has(id) { return !!state.done[id]; },
  unlockedSet() { return new Set(Object.keys(state.done)); },
  mapUnlocked(map) { return !map.unlock || !!state.done[map.unlock]; },
  best(mode, map, diff) { return state.best[`${mode}:${map}:${diff}`]; },
  todayBest() { return state.daily[todayKey()]; },
  tutorialDone() { return state.tutorial; },
  setTutorialDone(v = true) { state.tutorial = v; save(); },
  statValue(a) {
    if (a.stat === 'branches') return state.totals.branches.length;
    return state.totals[a.stat] || 0;
  },

  // Called when a run ends. Returns the achievements earned by it.
  commit(g) {
    const won = g.state === 'won';
    const k = `${g.mode}:${g.mapId}:${g.difficulty}`;
    const old = state.best[k] || { stars: 0, wave: 0 };
    state.best[k] = { stars: Math.max(old.stars, g.stars()), wave: Math.max(old.wave, g.cleared) };
    if (won && g.mode === 'campaign') state.wins[g.mapId] = true;
    if (g.mode === 'daily') state.daily[g.day] = Math.max(state.daily[g.day] || 0, g.score());
    const t = state.totals;
    t.wallKills += g.tally.wallKills;
    t.possessKills += g.tally.possessKills;
    t.kills += g.kills;
    t.branches = [...new Set([...t.branches, ...g.tally.branches])];

    const earned = [];
    const give = (id, cond) => { if (cond && !state.done[id]) { state.done[id] = Date.now(); earned.push(ACHIEVEMENTS.find((a) => a.id === id)); } };
    give('reach5', g.cleared >= 5);
    give('firstWin', won && g.mode !== 'endless');
    give('hardWin', won && g.difficulty === 'hard');
    give('perfect', won && g.stars() === 3);
    give('allMaps', ['meadow', 'fork', 'crescent'].every((m) => state.wins[m]));
    give('endless25', g.mode === 'endless' && g.cleared >= 25);
    give('daily', g.mode === 'daily' && won);
    give('meteor10', g.tally.meteorBest >= 10);
    give('golden', g.tally.golden > 0);
    for (const a of ACHIEVEMENTS) if (a.goal) give(a.id, this.statValue(a) >= a.goal);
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
