// DOM user interface: top bar, build bar, tower panel, toasts and screens.
import { TOWERS, TOWER_ORDER, ENEMIES, TARGET_MODES, METEOR, CARDS, SYNERGIES, EVENTS, SPECIALS, MODES, RULES, TOWER_UNLOCK, FEVER, CONTRACTS, CONTRACT_REWARDS, evolutionOf } from '../game/data.js';
import { FEATURES, MAPS, Board } from '../game/map.js';
import { STAGES, REGIONS, stageOf, STAGE_COUNT, stageReward, ruleOf, HARD } from '../game/stages.js';
import { UPGRADES } from '../game/upgrades.js';
import { HEROES, HERO_ORDER, RARITY, RARITY_ORDER, MAX_LEVEL as HERO_MAX, MAX_STARS, STAR_COST, levelCost, heroStats, heroPower, SUMMON, rollRarity, heroesOf } from '../game/heroes.js';
import { progress, ACHIEVEMENTS } from '../progress.js';
import { PERK_ORDER, perkNext } from '../game/perks.js';
import { perksHtml, missionsHtml, codexHtml } from './sheets.js';

export const ICONS = {
  heart: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.4h2c.7-1.2 2.2-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/><path fill="#fff" opacity=".45" d="M6.6 7.2c-1.4.1-2.3 1.4-2 2.8.1.4.6.4.7 0 .2-.9.8-1.6 1.6-1.9.5-.2.3-.9-.3-.9z"/></svg>',
  coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="currentColor"/><circle cx="12" cy="12" r="7" fill="none" stroke="#fff3c2" stroke-width="1.6" opacity=".8"/><path fill="#fff3c2" d="M10.5 7.5h3v9h-3z" opacity=".85"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4.2" height="14" rx="1.4" fill="currentColor"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.4" fill="currentColor"/></svg>',
  sound: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  mute: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6L2.5 9.3l6.6-.8z"/></svg>',
  rotate: '<svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.05-4.95" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path fill="currentColor" d="M20.5 3.5v6h-6z"/></svg>',
  spark: '<svg viewBox="0 0 64 64"><defs><radialGradient id="sp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff8d8"/><stop offset="1" stop-color="#ffc94a"/></radialGradient></defs><path fill="url(#sp)" stroke="#c98a1a" stroke-width="2" d="M32 4l6 20 20 8-20 8-6 20-6-20-20-8 20-8z"/></svg>',
  shield: '<svg viewBox="0 0 64 64"><path fill="#7fe3ff" stroke="#2f7fa8" stroke-width="3" d="M32 6l22 8v16c0 14-10 24-22 28C20 54 10 44 10 30V14z"/><path fill="#fff" opacity=".5" d="M32 12v40c-9-4-16-12-16-22V18z"/></svg>',
  bank: '<svg viewBox="0 0 64 64"><circle cx="32" cy="34" r="22" fill="#ffc94a" stroke="#b07a12" stroke-width="3"/><circle cx="32" cy="34" r="14" fill="none" stroke="#fff3c2" stroke-width="3" opacity=".8"/><path fill="#b07a12" d="M29 24h6v20h-6z"/></svg>',
  pilot: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="none" stroke="#ff6a5a" stroke-width="4"/><circle cx="32" cy="32" r="5" fill="#ff6a5a"/><path d="M32 4v14M32 46v14M4 32h14M46 32h14" stroke="#ff6a5a" stroke-width="4" stroke-linecap="round"/></svg>',
  meteor: '<svg viewBox="0 0 64 64"><defs><linearGradient id="mt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe27a" stop-opacity="0"/><stop offset=".6" stop-color="#ff9a3a"/><stop offset="1" stop-color="#ff4a1a"/></linearGradient></defs><path d="M6 6l30 22-8 8z" fill="url(#mt)"/><path d="M14 4l26 26-6 4z" fill="url(#mt)" opacity=".7"/><circle cx="40" cy="40" r="13" fill="#5a3322"/><circle cx="40" cy="40" r="13" fill="none" stroke="#ff7a2a" stroke-width="3"/><circle cx="36" cy="37" r="3" fill="#3a2016"/><circle cx="45" cy="44" r="2.2" fill="#3a2016"/></svg>',
  trophy: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 3h10v2h3.5v2.2c0 2.9-2 5-4.6 5.4A5.5 5.5 0 0 1 13 15.3V18h3.5v3h-9v-3H11v-2.7a5.5 5.5 0 0 1-2.9-2.7C5.5 12.2 3.5 10.1 3.5 7.2V5H7zm0 4H5.6c.1 1.5 1 2.7 2.1 3.2A8 8 0 0 1 7 7zm10 0c0 1.1-.2 2.2-.7 3.2 1.1-.5 2-1.7 2.1-3.2z"/></svg>',
  crown: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 7.5l4.5 4 4.5-7 4.5 7 4.5-4L19 18H5z"/><rect x="5" y="19" width="14" height="2.4" rx="1" fill="currentColor"/></svg>',
  help: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M9.3 9.4a2.8 2.8 0 1 1 3.9 2.6c-.8.4-1.2.9-1.2 1.8v.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="17.6" r="1.4" fill="currentColor"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="M10.3 2h3.4l.5 2.6 1.9.8 2.2-1.5 2.4 2.4-1.5 2.2.8 1.9 2.6.5v3.4l-2.6.5-.8 1.9 1.5 2.2-2.4 2.4-2.2-1.5-1.9.8-.5 2.6h-3.4l-.5-2.6-1.9-.8-2.2 1.5-2.4-2.4 1.5-2.2-.8-1.9L2 13.7v-3.4l2.6-.5.8-1.9-1.5-2.2 2.4-2.4 2.2 1.5 1.9-.8zM12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2z"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="4.5" y="10" width="15" height="11" rx="2.5" fill="currentColor"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>',
  crack: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2l7 8-7 12-7-12z" opacity=".35"/><path d="M12 2l7 8-7 12-7-12zM11 3l-1.5 6 3 2-2 4 1.5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  storm: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 15a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 8 3.5 3.5 0 0 1 18 15z"/><path fill="#ffd84a" d="M12.5 13l-3 5h2.4l-1.4 4 4.5-6h-2.6l1.6-3z"/></svg>',
  fog: '<svg viewBox="0 0 24 24"><path d="M3 8h12M6 12h15M3 16h13M8 20h10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  goldGoblin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8" fill="#ffd84a"/><path d="M4 9l-2-4 5 2.5M20 9l2-4-5 2.5" fill="#ffd84a"/><circle cx="9.3" cy="12.5" r="1.3" fill="#1d2445"/><circle cx="14.7" cy="12.5" r="1.3" fill="#1d2445"/><path d="M9.5 16.2c1.6 1 3.4 1 5 0" stroke="#1d2445" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>',
  gem: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 3h10l4.5 6L12 21.5 2.5 9z"/><path fill="#fff" opacity=".45" d="M7 3l2.6 6H2.5zM12 9h7.4L17 3z"/><path fill="#000" opacity=".12" d="M12 21.5L9.6 9h4.8z"/></svg>',
  sword: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M19.5 2.5l2 2-9.8 9.8-2-2z"/><path fill="currentColor" d="M6.2 13.4l4.4 4.4-1.6 1.6-1.4-1.4-2.6 2.6a1.5 1.5 0 0 1-2.1-2.1l2.6-2.6-1-1z"/></svg>',
  tower: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M5 3h3v2.5h2.5V3h3v2.5H16V3h3v6l-2 1.5V18h2v3H5v-3h2v-7.5L5 9z"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 5c3-1.2 6-1 8 .6V20c-2-1.4-5-1.7-8-.6zM21 5c-3-1.2-6-1-8 .6V20c2-1.4 5-1.7 8-.6z"/></svg>',
  list: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="3" fill="currentColor"/><path d="M8 9l1.8 1.8L13 7.6M8 15.4l1.8 1.8 3.2-3.2M15 10h2M15 16h2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  flame: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12.6 1.8c.7 3.3-.9 5-2.5 6.9-.5-1-.7-1.7-.6-2.8C6.3 8.3 4.6 11.2 4.6 14.3A7.400 7.400 0 0 0 12 21.900a7.400 7.400 0 0 0 7.400-7.600c0-5-4.200-7.400-6.800-12.500z"/><path fill="#fff3c2" d="M12.200 11.200c.3 2-2.900 3.200-2.900 5.900a2.800 2.800 0 0 0 5.600 0c0-2.200-1.700-3.400-2.700-5.900z"/></svg>',
  scroll: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 2.500h11.500A2.500 2.500 0 0 1 20 5v2.500h-3V18a3.500 3.500 0 0 1-3.500 3.500h-8A2.500 2.500 0 0 1 3 19v-2h3z"/><path d="M9 7.500h5M9 11h5M9 14.500h3" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M13.5 2L5 13.5h5.5L9 22l9-12h-5.6z"/></svg>',
};

function fillIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = ICONS[el.dataset.icon]; });
}

const $ = (id) => document.getElementById(id);

const FEAT_FILL = { forest: '#3f8a3a', swamp: '#6f8d55', wind: '#bfe8f6', vein: '#c9a6ff' };
// Small top-down drawing of a land piece, its feature tiles marked.
export function pieceSvg(piece, rot = 0) {
  const cells = piece.cells.map(([x, y, f]) => { let a = x, b = y; for (let k = 0; k < rot; k++) [a, b] = [-b, a]; return [a, b, f]; });
  const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1;
  const n = Math.max(w, h, 3);
  const ox = (n - w) / 2, oy = (n - h) / 2;
  let out = '';
  for (const [a, b, f] of cells) {
    const x = (a - x0 + ox) * 10 + 0.6, y = (b - y0 + oy) * 10 + 0.6;
    out += `<rect x="${x}" y="${y + 1.6}" width="8.8" height="8.8" rx="2" fill="#7a5a46"/>`;
    out += `<rect x="${x}" y="${y}" width="8.8" height="8.8" rx="2" fill="${f ? FEAT_FILL[f] : '#86cf5c'}"/>`;
    if (f === 'forest') out += `<path d="M${x + 4.4} ${y + 1.4}l3 5h-6z" fill="#245d2a"/>`;
    else if (f === 'swamp') out += `<ellipse cx="${x + 4.4}" cy="${y + 4.6}" rx="2.8" ry="1.7" fill="#3f6f73"/>`;
    else if (f === 'wind') out += `<path d="M${x + 1.6} ${y + 3.6}h4.2a1.3 1.3 0 1 0-1.3-1.3M${x + 1.6} ${y + 6}h5.4a1.3 1.3 0 1 1-1.3 1.3" fill="none" stroke="#3f9cc4" stroke-width="1" stroke-linecap="round"/>`;
    else if (f === 'vein') out += `<path d="M${x + 4.4} ${y + 1.4}l2.2 3-2.2 3.6-2.2-3.6z" fill="#7a3fd8"/>`;
  }
  return `<svg viewBox="0 0 ${n * 10 + 1.2} ${n * 10 + 3}" class="piece-svg">${out}</svg>`;
}

function pieceSummary(piece) {
  const count = {};
  for (const [, , f] of piece.cells) if (f) count[f] = (count[f] || 0) + 1;
  const parts = Object.entries(count).map(([f, k]) => `${FEATURES[f].name}${k > 1 ? ` ${k}` : ''}`);
  return parts.length ? parts.join(' · ') : '평범한 풀밭';
}

function cardIcon(id, thumbs) {
  const c = CARDS[id];
  if (c.tower) return `<img src="${thumbs.tower[c.tower] || ''}" alt="">`;
  if (id === 'meteorMaster' || id === 'thunderMeteor' || id === 'starfall') return ICONS.meteor;
  if (c.hero) return ICONS.sword;
  if (id === 'shield' || id === 'lastStand') return ICONS.shield;
  if (id === 'interest' || id === 'bounty' || id === 'discount' || id === 'midas' || id === 'goldenAge' || id === 'drummer') return ICONS.bank;
  if (id === 'possess' || id === 'ace') return ICONS.pilot;
  return ICONS.spark;
}

// Korean particle after a word: 이/가, 을/를, 은/는 depending on the final consonant.
export function josa(word, withFinal, without) {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (c >= 0 && c < 11172 && c % 28 ? withFinal : without);
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Top-down drawing of a starting island with the enemies' route dashed across it.
const MAP_FILL = { L: '#86cf5c', F: '#3f8a3a', S: '#6f8d55', W: '#bfe8f6', V: '#c9a6ff' };
const MAP_TINT = { grass: {}, autumn: { L: '#d9c063', F: '#c2653a', S: '#9c8a4e' }, snow: { L: '#eef4ff', F: '#9fb9d6', S: '#b4c6de', W: '#cfe9f8' } };
const mapSvgCache = {};
export function mapSvg(id, region = 'grass') {
  const key = id + region, fill = { ...MAP_FILL, ...MAP_TINT[region] };
  if (mapSvgCache[key]) return mapSvgCache[key];
  const rows = MAPS[id].rows;
  let land = '', top = '', marks = '';
  rows.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '.') return;
    const x = c * 10, y = r * 10;
    land += `<rect x="${x}" y="${y + 3}" width="10" height="10" fill="#7a5a46"/>`;
    top += `<rect x="${x}" y="${y}" width="10" height="10" fill="${fill[ch] || fill.L}"/>`;
    if (ch === 'F') marks += `<path d="M${x + 5} ${y + 1.5}l3.6 6h-7.2z" fill="${region === 'autumn' ? '#7d2f1c' : region === 'snow' ? '#4d6d92' : '#245d2a'}"/>`;
    if (ch === 'V') marks += `<path d="M${x + 5} ${y + 1.5}l2.6 3.5-2.6 4-2.6-4z" fill="#7a3fd8"/>`;
    if (ch === 'P') marks += `<circle cx="${x + 5}" cy="${y + 5}" r="6" fill="#7a4cf0" stroke="#1d2445" stroke-width="2"/>`;
    if (ch === 'C') marks += `<path d="M${x + 5} ${y - 2}l5 7-5 7-5-7z" fill="#5fd0ff" stroke="#1d2445" stroke-width="2"/>`;
  }));
  let route = '';
  try {
    const b = new Board(id);
    route = `<polyline points="${b.route.map((p) => `${p.c * 10 + 5},${p.r * 10 + 5}`).join(' ')}" fill="none" stroke="#f4dcae" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0.1 6"/>`;
  } catch { /* no route drawing */ }
  const ys = rows.map((row, r) => (row.replace(/\./g, '') ? r : -1)).filter((r) => r >= 0);
  const y0 = Math.max(0, ys[0] * 10 - 8), y1 = (ys[ys.length - 1] + 1) * 10 + 10;
  mapSvgCache[key] = `<svg viewBox="-6 ${y0} 202 ${y1 - y0}" aria-hidden="true">${land}${top}${route}${marks}</svg>`;
  return mapSvgCache[key];
}

const SETTINGS_KEY = 'skyisle-settings';
export function loadSettings() {
  const d = { quality: 'auto', shake: true, numbers: true, auto: false };
  try { return { ...d, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch { return d; }
}
function saveSettings(s) { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ } }

export function createHud(thumbs, handlers) {
  fillIcons();
  let game = null;
  const cache = {};
  const setText = (id, v) => { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } };

  // ---- Build bar ----
  const build = $('build');
  build.innerHTML = TOWER_ORDER.map((type) => {
    const t = TOWERS[type];
    return `<button class="card" data-type="${type}" aria-label="${t.name} 설치, ${t.levels[0].cost} 골드">
      <span class="key">${t.key}</span><img src="${thumbs.tower[type] || ''}" alt=""><div class="nm">${t.name}</div>
      <div class="cost"><span class="ic">${ICONS.coin}</span>${t.levels[0].cost}</div></button>`;
  }).join('') + `<div class="divider pieces-div" hidden></div><div class="pieces" id="pieces"></div>`;
  $('skills').innerHTML = `<button class="card skill" data-skill="meteor" aria-label="유성 낙하 스킬">
      <span class="key">Q</span><div class="sk">${ICONS.meteor}</div><div class="nm">유성 낙하</div><div class="cost">스킬</div><div class="cd" hidden></div></button><button class="card skill hero-card" data-hero="1" aria-label="영웅" hidden>
      <span class="key">H</span><div class="sk hp"><img alt=""></div><div class="nm"></div><div class="cost"></div><div class="cd" hidden></div></button>`;

  const tip = $('tip');
  document.querySelectorAll('.bottom .card').forEach((card) => {
    card.addEventListener('click', () => {
      if (card.dataset.type) handlers.selectBuild(card.dataset.type);
      else if (card.dataset.hero) handlers.heroCard();
      else handlers.meteor();
    });
    card.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      const type = card.dataset.type;
      if (type) {
        const t = TOWERS[type], s = t.levels[0];
        tip.innerHTML = `<b>${t.name}</b>${t.desc}<div class="row" style="margin-top:8px">${t.attack === 'aura' ? `<span>공격 속도 +${Math.round(s.rateAura * 100)}%</span><span>범위 ${s.range}</span>` : `<span>공격력 ${s.dmg}</span><span>사거리 ${s.range}</span><span>${t.air ? '공중 가능' : '지상 전용'}</span>`}</div>`;
      } else if (card.dataset.hero) {
        if (!game || !game.hero) return;
        const H = game.hero, s = H.def;
        tip.innerHTML = `<b>${s.name} · ${s.skill.name}</b>${H.placed ? s.skill.desc : '아직 섬에 내려놓지 않았어요. 눌러서 자리를 골라요.'}<div class="row" style="margin-top:8px"><span>Lv ${H.heroLevel} · ${'★'.repeat(H.stars)}</span><span>재사용 ${s.skillCd}초</span></div>`;
      } else {
        tip.innerHTML = `<b>유성 낙하</b>지정한 곳에 거대한 유성을 떨어뜨려 넓은 범위의 모든 적에게 큰 피해를 줘요. 재사용까지 ${METEOR.cooldown}초.`;
      }
      tip.hidden = false;
    });
    card.addEventListener('pointerleave', () => { tip.hidden = true; });
  });
  const cards = [...build.querySelectorAll('.card[data-type]')];
  const piecesEl = $('pieces');
  piecesEl.addEventListener('click', (e) => { const b = e.target.closest('[data-piece]'); if (b) handlers.selectPiece(+b.dataset.piece); });
  piecesEl.addEventListener('pointerover', (e) => {
    const b = e.target.closest('[data-piece]');
    if (!b || e.pointerType !== 'mouse' || !game) return;
    const pc = game.pieces[+b.dataset.piece];
    if (!pc) return;
    tip.innerHTML = `<b>땅 조각 ${pc.cells.length}칸</b>섬 가장자리에 붙여 적이 지나갈 길을 늘이거나 포탑 자리를 만들어요. 놓을 때 R로 돌릴 수 있어요.<div class="row" style="margin-top:8px"><span>${pieceSummary(pc)}</span></div>`;
    tip.hidden = false;
  });
  piecesEl.addEventListener('pointerout', () => { tip.hidden = true; });
  $('rotBtn').addEventListener('click', () => handlers.rotate());
  const skillCard = $('skills').querySelector('.card.skill:not(.hero-card)');
  const cdEl = skillCard.querySelector('.cd');
  const heroCard = $('skills').querySelector('.hero-card');
  const heroCd = heroCard.querySelector('.cd');

  // ---- Top bar ----
  $('nextBtn').addEventListener('click', () => handlers.nextWave());
  $('speedBtn').addEventListener('click', () => handlers.speed());
  $('pauseBtn').addEventListener('click', () => handlers.pause());
  $('soundBtn').addEventListener('click', () => handlers.sound());

  // ---- Panel ----
  $('pClose').addEventListener('click', () => handlers.deselect());
  $('pPaths').addEventListener('click', (e) => { const b = e.target.closest('[data-path]'); if (b && !b.disabled) handlers.upgrade(b.dataset.path); });
  // Hovering an upgrade previews its numbers in the stat rows.
  $('pPaths').addEventListener('pointerover', (e) => {
    const b = e.target.closest('[data-path]');
    const p = b && !b.disabled ? b.dataset.path : null;
    if (p !== previewPath) { previewPath = p; if (selected && !selected.isHero) $('pStats').innerHTML = statRows(selected); }
  });
  $('pPaths').addEventListener('pointerleave', () => { if (previewPath) { previewPath = null; if (selected && !selected.isHero) $('pStats').innerHTML = statRows(selected); } });
  $('pSkill').addEventListener('click', () => handlers.heroSkill());
  $('pMove').addEventListener('click', () => handlers.heroMove());
  let previewPath = null;
  $('pSell').addEventListener('click', () => handlers.sell());
  $('pPossess').addEventListener('click', () => handlers.possess());
  $('pMore').addEventListener('click', () => {
    const on = $('panel').classList.toggle('expanded');
    $('pMore').setAttribute('aria-expanded', String(on));
    $('pMore').textContent = on ? '자세히 접기' : '자세히 보기';
  });
  $('pzSpecial').addEventListener('click', () => handlers.special());

  // ---- Draft ----
  $('draftOpts').addEventListener('click', (e) => { const b = e.target.closest('[data-opt]'); if (b) handlers.choose(+b.dataset.opt); });
  $('draftSkip').addEventListener('click', () => handlers.choose(-1));
  $('draftReroll').addEventListener('click', () => handlers.reroll());
  // Tapping an enemy in the next-round list tells what it does.
  $('preview').addEventListener('click', (e) => { const b = e.target.closest('[data-enemy]'); if (b) { const d = ENEMIES[b.dataset.enemy]; handlers.click(); toast(`${d.name}<small>${d.desc || '무리 지어 몰려와요'}</small>`, '', 1900); } });
  $('draftPeek').addEventListener('click', () => { peeking = true; renderDraft(true); handlers.click(); });
  $('draftBack').addEventListener('click', () => { peeking = false; renderDraft(true); handlers.click(); });
  let shownDraft = null;
  let lastBonus = '';
  let peeking = false;
  function optionHtml(o, i) {
    if (o.kind === 'piece') {
      return `<button class="opt piece" data-opt="${i}"><span class="key">${i + 1}</span><div class="opt-tag">땅 조각</div>
        <div class="opt-band"><div class="opt-art">${pieceSvg(o)}</div></div><div class="opt-name">${o.cells.length}칸 섬 조각</div>
        <div class="opt-desc"><span class="gen">섬에 이어 붙여 길을 늘이거나 포탑 자리를 만들어요.<br></span><b>${pieceSummary(o)}</b></div></button>`;
    }
    const c = CARDS[o.id];
    const have = game.has(o.id);
    if (c.evo) {
      return `<button class="opt bless evo" data-opt="${i}"><span class="key">${i + 1}</span><div class="opt-tag">카드 진화!</div>
        <div class="opt-band"><div class="opt-art icon">${cardIcon(o.id, thumbs)}</div></div><div class="opt-name">${c.name}</div>
        <div class="opt-desc">${c.desc}<br><b>${c.evo.map((x) => CARDS[x].name).join(' + ')}</b></div></button>`;
    }
    // Tell when this card is half of an evolution, louder when the other half is already held.
    const ev = have ? null : evolutionOf(o.id);
    const open = ev && (!CARDS[ev.other].tower || game.openTowers.includes(CARDS[ev.other].tower));
    const evoLine = open ? `<div class="evo-hint ${game.has(ev.other) ? 'hot' : ''}">${game.has(ev.other) ? `고르면 「${CARDS[ev.id].name}」${/[가-힣]/.test(CARDS[ev.id].name.at(-1)) && ![0, 8].includes((CARDS[ev.id].name.at(-1).charCodeAt(0) - 0xac00) % 28) ? '으로' : '로'} 진화할 수 있어요` : `「${CARDS[ev.other].name}」${josa(CARDS[ev.other].name, '과', '와').slice(-1)} 모으면 진화`}</div>` : '';
    return `<button class="opt bless ${c.rare ? 'rare' : ''}" data-opt="${i}"><span class="key">${i + 1}</span><div class="opt-tag">${c.rare ? '희귀 축복' : '축복'}</div>
      <div class="opt-band"><div class="opt-art icon">${cardIcon(o.id, thumbs)}</div></div><div class="opt-name">${c.name}${have ? ` <small>${have + 1}번째</small>` : ''}</div>
      <div class="opt-desc">${c.desc}</div>${evoLine}</button>`;
  }
  function renderContract() {
    const d = game && game.draft, el = $('contract');
    el.hidden = !d || !d.contract;
    if (el.hidden) return;
    const c = d.contract, C = CONTRACTS[c.id];
    el.classList.toggle('on', !!d.signed);
    el.setAttribute('aria-pressed', String(!!d.signed));
    el.innerHTML = `<span class="ic">${ICONS.scroll}</span><span class="ct"><b>위험 계약: ${C.name}</b><small>다음 라운드에 ${C.desc}. 하나도 놓치지 않으면 <em>${CONTRACT_REWARDS[c.reward].name(c.n)}</em></small></span><span class="cs">${d.signed ? '받아들였어요' : '받아들이기'}</span>`;
  }
  $('contract').addEventListener('click', () => { if (game && game.toggleContract()) { handlers.contract(game.draft.signed); renderContract(); } });
  function renderDraft(force = false) {
    const d = game && game.state === 'playing' ? game.draft : null;
    if (d !== shownDraft || force) {
      if (d !== shownDraft) peeking = false;
      shownDraft = d;
      if (d) {
        $('draftTitle').textContent = d.wave < 0 ? '출발 준비' : `라운드 ${d.wave + 1} 돌파!`;
        $('draftSub').innerHTML = d.wave < 0 ? '첫 보상을 하나 고르세요' : `${lastBonus ? `${lastBonus} · ` : ''}보상을 하나 고르세요`;
        $('draftOpts').innerHTML = d.options.map(optionHtml).join('');
        $('draftReroll').innerHTML = `<span class="ic">${ICONS.rotate}</span>다시 뽑기 ${game.rerolls}`;
        $('draftReroll').disabled = game.rerolls <= 0;
        renderContract();
      }
    }
    $('draft').hidden = !d || peeking;
    $('draftBack').hidden = !d || !peeking;
  }
  $('pMode').innerHTML = TARGET_MODES.map((m) => `<button data-mode="${m.id}">${m.label}</button>`).join('');
  $('pMode').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) handlers.mode(b.dataset.mode); });

  let selected = null;
  let placing = null;
  let panelKey = '';

  function towerTitle(t) {
    if (t.isHero) return t.def.name;
    const top = Math.max(t.pa, t.pb);
    if (top >= 3) return UPGRADES[t.type][t.pa >= t.pb ? 'a' : 'b'].tiers[top - 1].name;
    return TOWERS[t.type].name;
  }
  function towerThumb(t) {
    if (t.isHero) return thumbs.hero[t.heroId] || '';
    if (t.level >= 2) return thumbs.tower[`${t.type}:${t.branch || 'a'}${t.ultimate ? ':u' : ''}`] || thumbs.tower[t.type] || '';
    return thumbs.tower[t.type] || '';
  }

  function statRows(t) {
    const r1 = (v) => (Math.round(v * 10) / 10);
    if (t.isHero) {
      const s = t.def;
      const row = (label, v) => `<div class="stat"><span>${label}</span><b>${v}</b></div>`;
      return row('공격력', Math.round(s.dmg)) + row('사거리', r1(s.range)) + row('공격 속도', `${r1(s.rate)}/초`) + row('스킬 재사용', `${s.skillCd}초`)
        + `<div class="stat kind skill"><span>${s.skill.name}</span><small>${s.skill.desc}</small></div>`;
    }
    const def = TOWERS[t.type];
    const s = game.stats(t);
    const n = previewPath ? game.stats({ ...t, pa: t.pa + (previewPath === 'a' ? 1 : 0), pb: t.pb + (previewPath === 'b' ? 1 : 0) }) : null;
    const row = (label, cur, next, fmt = (v) => v) => `<div class="stat"><span>${label}</span><b>${fmt(cur)}${n && next != null && next !== cur ? ` <em>→ ${fmt(next)}</em>` : ''}</b></div>`;
    let html = '';
    if (t.jam > 0) html += `<div class="stat jam"><span>고장</span><b>${Math.ceil(t.jam)}초 뒤 복구</b></div>`;
    if (def.attack === 'aura') {
      const pc = (v) => `+${Math.round(v * 100)}%`;
      html += row('속도 지원', s.rateAura, n?.rateAura, pc);
      if (s.dmgAura || n?.dmgAura) html += row('피해 지원', s.dmgAura || 0, n?.dmgAura, pc);
      html += row('범위', r1(s.range), n && r1(n.range));
      if (s.income || n?.income) html += row('라운드 수입', s.income || 0, n?.income, (v) => `+${v}`);
      if (s.goldAura || n?.goldAura) html += row('처치 골드', s.goldAura || 0, n?.goldAura, pc);
      return html + '<div class="stat kind"><span>등대 효과는 겹치지 않고 가장 센 것만 받아요</span></div>';
    }
    html += row('공격력', Math.round(s.dmg), n && Math.round(n.dmg));
    html += row('사거리', r1(s.range), n && r1(n.range));
    html += row(def.attack === 'pulse' ? '파동 주기' : '공격 속도', r1(s.rate), n && r1(n.rate), (v) => def.attack === 'pulse' ? `${(1 / v).toFixed(1)}초` : `${v}/초`);
    if (s.splash || n?.splash) html += row('폭발 범위', r1(s.splash), n && r1(n.splash));
    if (s.slow || n?.slow) html += row('감속', s.slow, n?.slow, (v) => `${Math.round(v * 100)}%`);
    if (s.chains || n?.chains) html += row('연쇄 횟수', s.chains, n?.chains, (v) => `${v}회`);
    if (s.multi || n?.multi) html += row('동시 공격', s.multi || 1, n?.multi, (v) => `${v}발`);
    if (s.cluster || n?.cluster) html += row('작은 폭탄', s.cluster || 0, n?.cluster, (v) => `${v}개`);
    if (s.freeze || n?.freeze) html += row('얼리기', s.freeze || 0, n?.freeze, (v) => `${Math.round(v * 100)}%`);
    if (s.stun || n?.stun) html += row('기절', s.stun || 0, n?.stun, (v) => `${v}초`);
    if (s.minRange) html += `<div class="stat"><span>최소 거리</span><b>${r1(s.minRange)}</b></div>`;
    if (s.lava || n?.lava) html += row('불타는 자리', s.lavaT || 0, n?.lavaT, (v) => `${v}초`);
    if (s.rubble || n?.rubble) html += row('돌무더기', s.rubble || 0, n?.rubble, (v) => `${v}초`);
    if (s.pierce) html += `<div class="stat"><span>관통</span><b>갑옷 무시</b></div>`;
    if (s.ramp) html += `<div class="stat"><span>집중</span><b>최대 ${r1(1 + s.ramp * 0.35)}배</b></div>`;
    if (s.bossMul) html += `<div class="stat"><span>보스·정예</span><b>${s.bossMul}배 피해</b></div>`;
    html += `<div class="stat kind"><span>피해 종류</span><b>${def.kind === 'magic' ? '마법' : '물리'}${def.air ? '' : ', 지상만'}</b></div>`;
    return html;
  }

  function pathsHtml(t) {
    return ['a', 'b'].map((p) => {
      const U = UPGRADES[t.type][p];
      const have = p === 'a' ? t.pa : t.pb;
      const nx = game.nextUpgrade(t, p);
      const pips = [0, 1, 2, 3].map((i) => `<i class="${i < have ? 'on' : ''}${i === 3 ? ' u' : ''}"></i>`).join('');
      let body;
      if (nx.blocked === 'max') body = `<div class="path-note done"><span class="ic">${ICONS.crown}</span>${U.tiers[3].name} 완성</div>`;
      else if (nx.blocked === 'cross') body = `<div class="path-note"><span class="ic">${ICONS.lock}</span>다른 갈래를 3단계 넘게 올려서 여기까지예요</div>`;
      else {
        const cost = game.upgradeCost(t, p);
        body = `<button class="path-buy ${nx.n === 4 ? 'ult' : ''}" data-path="${p}" ${game.gold < cost ? 'disabled' : ''}>
          <span class="tn"><small class="tier">${nx.n}단계${nx.n === 4 ? ' · 궁극' : ''}</small><b>${nx.tier.name}</b><small>${nx.tier.desc}</small></span>
          <span class="cost"><span class="ic">${ICONS.coin}</span>${cost}</span></button>`;
      }
      return `<div class="path path-${p}"><div class="path-head"><span class="pn">${U.name}</span><span class="pips">${pips}</span></div>${body}</div>`;
    }).join('');
  }

  function renderPanel() {
    const t = selected;
    if (!t || !game) { $('panel').hidden = true; panelKey = ''; return; }
    const hero = !!t.isHero;
    const ca = hero ? 0 : game.upgradeCost(t, 'a'), cb = hero ? 0 : game.upgradeCost(t, 'b');
    const pcd = game.possessed ? -1 : Math.ceil(game.possessCd);
    const hs = hero ? `${Math.ceil(t.skillCd)}:${game.heroSkillReady()}:${t.moving}` : '';
    const key = `${t.id}:${t.pa}:${t.pb}:${t.mode}:${ca != null && game.gold >= ca}:${cb != null && game.gold >= cb}:${Math.floor(t.dealt / 50)}:${t.kills}:${[...t.syn].join()}:${pcd}:${!!game.draft}:${Math.ceil(t.jam || 0)}:${game.event?.id}:${hs}`;
    if (key === panelKey) return;
    panelKey = key;
    const def = hero ? null : TOWERS[t.type];
    $('panel').hidden = false;
    $('panel').classList.toggle('is-hero', hero);
    $('pImg').src = towerThumb(t);
    $('pName').textContent = towerTitle(t);
    if (hero) {
      const R = RARITY[t.def.rarity];
      $('pLevel').innerHTML = `<span class="rar" style="--rc:${R.color}">${R.name}</span><span class="hstars">${'★'.repeat(t.stars)}</span><span style="margin-left:6px">Lv ${t.heroLevel} · ${t.def.title}</span>`;
    } else {
      const top = Math.max(t.pa, t.pb);
      $('pLevel').innerHTML = `<span class="tier-tag ${t.ultimate ? 'u' : ''}">${t.pa}-${t.pb}</span><span style="margin-left:6px">${top >= 3 ? def.name : `${t.pa + t.pb}번 강화`}</span>`;
    }
    $('pStats').innerHTML = statRows(t);
    $('pSyn').innerHTML = [...t.syn].map((id) => `<span class="syn syn-${id}" title="${SYNERGIES[id].desc}"><b>${SYNERGIES[id].name}</b><small>${SYNERGIES[id].desc}</small></span>`).join('');
    $('pSyn').hidden = t.syn.size === 0;
    $('pPossess').hidden = hero || def.attack === 'aura';
    $('pPossess').parentElement.hidden = hero;
    $('pPaths').hidden = hero;
    $('pHero').hidden = !hero;
    $('pModeWrap').hidden = hero || def.attack === 'pulse' || def.attack === 'aura';
    $('pSell').hidden = hero;
    $('pRecord').textContent = !hero && def.attack === 'aura' ? `비추는 포탑 ${game.towers.filter((u) => u !== t && u.type !== 'beacon' && Math.hypot(u.x - t.x, u.z - t.z) <= game.stats(t).range).length}개` : `처치 ${t.kills} · 준 피해 ${Math.round(t.dealt).toLocaleString('ko-KR')}`;
    if (hero) {
      const sk = $('pSkill');
      if (t.moving) { sk.innerHTML = '이동 중…'; sk.disabled = true; }
      else if (t.skillCd > 0) { sk.innerHTML = `${t.def.skill.name} ${Math.ceil(t.skillCd)}초`; sk.disabled = true; }
      else { sk.innerHTML = `${t.def.skill.name} <kbd>H</kbd>`; sk.disabled = !game.heroSkillReady(); }
      return;
    }
    const pz = $('pPossess');
    if (game.possessed) { pz.innerHTML = '조종 중'; pz.disabled = true; }
    else if (game.possessCd > 0) { pz.innerHTML = `탑승 ${pcd}초 뒤`; pz.disabled = true; }
    else { pz.innerHTML = `<span class="ic">${ICONS.pilot}</span>탑승 <kbd>T</kbd>`; pz.disabled = !!game.draft; }
    $('pMode').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.mode === t.mode));
    $('pPaths').innerHTML = pathsHtml(t);
    $('pSell').innerHTML = `판매 +${game.sellValue(t)}`;
  }

  // ---- Toast and hint ----
  let toastTimer = null;
  function toast(html, cls = '', ms = 2200) {
    const el = $('toast');
    el.className = 'toast ' + cls;
    el.innerHTML = html;
    requestAnimationFrame(() => el.classList.add('show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }
  function hint(text) {
    const el = $('hint');
    if (text) { el.textContent = text; el.classList.add('show'); } else el.classList.remove('show');
  }

  function bump(id, cls = 'bump') {
    const el = $(id).parentElement;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  }

  let bossTimer = null;
  function bossIntro(type) {
    const d = ENEMIES[type];
    $('bossName').textContent = d.name;
    $('bossDesc').textContent = d.desc;
    const el = $('bossIntro');
    el.hidden = true; void el.offsetWidth; el.hidden = false;
    clearTimeout(bossTimer);
    bossTimer = setTimeout(() => { el.hidden = true; }, 2300);
  }

  // Damage per tower type for the end screen, sold towers included.
  let soldDealt = [];
  function handleEvents(events) {
    for (const ev of events) {
      if (ev.t === 'waveStart') {
        hint('');
        const n = ev.wave + 1;
        if (ev.event) {
          const E = EVENTS[ev.event.id];
          toast(`${E.name}<small>${E.desc}</small>`, 'event', 3000);
        } else if (ev.boss) toast(`라운드 ${n}<small>${n === game.totalWaves ? '마지막 라운드! 보스가 다가옵니다' : '보스가 다가옵니다!'}</small>`, 'boss', 2200);
        else toast(`라운드 ${n}${ev.bonus ? `<small>빠른 호출 보너스 +${ev.bonus} 골드</small>` : ''}`);
      } else if (ev.t === 'waveClear') {
        lastBonus = `라운드 보너스 +${ev.bonus}${ev.perfect ? ` · 완벽 방어${ev.streak > 1 ? ` ${ev.streak}연속` : ''} +${ev.perfect}` : ''}${ev.income ? ` · 등대 수입 +${ev.income}` : ''}`;
        bump('gold');
      } else if (ev.t === 'contractEnd') {
        lastBonus += ev.ok ? ` · <b class="ok">계약 성공! ${CONTRACT_REWARDS[ev.contract.reward].name(ev.contract.n)}</b>` : ' · <b class="no">계약 실패</b>';
      } else if (ev.t === 'feverReady') {
        $('feverBtn').classList.add('pop');
        if (!feverTold) { feverTold = true; toast(`열기가 가득 찼어요!<small>불꽃을 누르면${matchMedia('(pointer: coarse)').matches ? '' : '(G)'} 모두 빨라져요</small>`, 'heat', 2600); }
      } else if (ev.t === 'fever') toast('폭주!<small>공격 속도 +60% · 골드 1.5배</small>', 'heat', 1500);
      else if (ev.t === 'combo') { popCombo(); floatGold(ev.gold); }
      else if (ev.t === 'leak') bump('lives', 'hurt');
      else if (ev.t === 'summon') toast(`${josa(ev.enemy?.def?.name || '보스', '이', '가')} 부하를 불러냈다!`, 'boss', 1800);
      else if (ev.t === 'enrage') toast(`${josa(ev.enemy.def.name, '이', '가')} 분노했다!<small>더 빨라졌어요</small>`, 'boss', 1800);
      else if (ev.t === 'heroNoTarget') toast('스킬을 쓸 적이 없어요', '', 1000);
      else if (ev.t === 'heroPlace') toast(`${ev.hero.def.name} 등장!<small>${ev.hero.def.skill.name}: H</small>`, 'bless', 1800);
      else if (ev.t === 'sell') soldDealt.push({ type: ev.tower.type, dealt: ev.tower.dealt, kills: ev.tower.kills });
      else if (ev.t === 'chosen' && ev.option) {
        if (ev.option.kind === 'card' && CARDS[ev.option.id].evo) toast(`<span class="evo-pop">${cardIcon(ev.option.id, thumbs)}</span>${CARDS[ev.option.id].name}<small>${CARDS[ev.option.id].desc}</small>`, 'evolve', 3200);
        else if (ev.option.kind === 'card') toast(`${CARDS[ev.option.id].name}<small>${CARDS[ev.option.id].desc}</small>`, 'bless', 2400);
        else toast('땅 조각을 얻었어요<small>아래에서 골라 섬에 붙이세요</small>', '', 2000);
      }
    }
  }

  // ---- Fever gauge and combo ----
  let feverTold = false;
  $('feverBtn').addEventListener('click', () => handlers.fever());
  function popCombo() { const el = $('combo'); el.classList.remove('big'); void el.offsetWidth; el.classList.add('big'); }
  function floatGold(n) { const el = document.createElement('i'); el.className = 'combo-gold'; el.textContent = `+${n} 골드`; $('combo').append(el); setTimeout(() => el.remove(), 1100); }
  function updateFever() {
    const on = game.feverT > 0, b = $('feverBtn');
    const fill = Math.round((on ? Math.min(1, game.feverT / FEVER.time) : game.heat) * 100);
    if (cache.fill !== fill) { cache.fill = fill; b.style.setProperty('--p', `${fill}%`); }
    const st = on ? 'on' : game.heat >= 1 ? 'ready' : '';
    if (cache.fever !== st) {
      cache.fever = st;
      b.className = `fever ${st}`;
      $('feverGlow').hidden = !on;
      $('hud').classList.toggle('in-fever', on);
    }
    setText('feverText', on ? `${Math.ceil(game.feverT)}초` : st ? '폭주!' : '열기');
    const n = game.combo >= 5 ? game.combo : 0;
    if (cache.combo !== n) {
      const el = $('combo');
      el.hidden = !n;
      if (n) $('comboN').textContent = n;
      el.classList.toggle('hot', n >= 30);
      cache.combo = n;
    }
  }

  function update() {
    if (!game) return;
    updateFever();
    setText('lives', String(game.lives));
    setText('gold', String(game.gold));
    setText('waveNo', String(Math.max(0, game.waveIndex + 1)));
    setText('waveMax', game.totalWaves === Infinity ? '∞' : String(game.totalWaves));
    setText('stageTag', game.mode === 'stage' ? `${game.hard ? '악몽' : '스테이지'} ${game.stage}` : MODES[game.mode].name);
    if (cache.rule !== game.rule) { cache.rule = game.rule; const el = $('stageTag'); el.classList.toggle('hard', game.hard); el.title = game.ruleDef ? `${game.ruleDef.name}: ${game.ruleDef.desc}` : ''; }

    const H = game.hero;
    heroCard.hidden = !H;
    if (H) {
      const hk = `${H.heroId}:${H.placed}`;
      if (cache.heroCard !== hk) {
        cache.heroCard = hk;
        heroCard.querySelector('img').src = thumbs.hero[H.heroId] || '';
        heroCard.querySelector('.nm').textContent = H.def.name;
        heroCard.querySelector('.cost').textContent = H.placed ? H.def.skill.name : '배치하기';
        heroCard.classList.toggle('unplaced', !H.placed);
      }
      const hcd = H.placed ? H.skillCd : 0;
      heroCd.hidden = hcd <= 0;
      if (hcd > 0) {
        heroCd.style.setProperty('--p', `${(hcd / H.def.skillCd) * 100}%`);
        const t = String(Math.ceil(hcd));
        if (heroCd.textContent !== t) heroCd.textContent = t;
      }
      heroCard.classList.toggle('ready', H.placed && game.heroSkillReady());
      heroCard.classList.toggle('sel', placing === 'hero');
    }

    const evId = game.event ? game.event.id : '';
    if (cache.ev !== evId) {
      cache.ev = evId;
      const tag = $('eventTag');
      tag.hidden = !evId;
      if (evId) {
        const E = EVENTS[evId];
        tag.className = `event-tag ${evId}`;
        tag.title = E.desc;
        tag.innerHTML = `<span class="ic">${ICONS[E.icon]}</span>${E.name}`;
      }
    }

    const pv = game.wavePreview();
    const pvKey = game.waveIndex + ':' + pv.length;
    if (cache.pv !== pvKey) {
      cache.pv = pvKey;
      $('preview').innerHTML = pv.map((p) => `<button class="chip ${ENEMIES[p.type].boss ? 'boss' : ''}" data-enemy="${p.type}" title="${ENEMIES[p.type].name} ${p.count}${ENEMIES[p.type].desc ? ' · ' + ENEMIES[p.type].desc : ''}"><img src="${thumbs.enemy[p.type] || ''}" alt="${ENEMIES[p.type].name}"><span>${p.count}</span></button>`).join('');
      $('pvLabel').hidden = !pv.length;
      $('pvLabel').textContent = game.waveIndex >= 0 && (game.spawners.length || game.enemies.length) && game.countdown == null ? '다음' : '이번';
    }

    const nb = $('nextBtn');
    let label, can = game.canCallWave();
    if (game.waveIndex < 0) label = '라운드 시작';
    else if (game.waveIndex + 1 >= game.totalWaves) { label = '마지막 라운드'; can = false; }
    else if (!can) label = '진행 중…';
    else if (game.countdown != null) label = `다음 라운드 ${Math.ceil(game.countdown)}초 · +${game.earlyBonus()}`;
    else label = `다음 라운드 · +${game.earlyBonus()}`;
    setText('nextText', label);
    nb.disabled = !can;
    nb.classList.toggle('pulse', game.waveIndex < 0 && game.towers.length > 0);

    for (const c of cards) {
      c.hidden = !game.openTowers.includes(c.dataset.type);
      const cost = game.towerCost(c.dataset.type);
      c.classList.toggle('poor', game.gold < cost);
      c.classList.toggle('sel', placing === c.dataset.type);
      const ce = c.querySelector('.cost');
      if (ce.dataset.v !== String(cost)) { ce.dataset.v = String(cost); ce.innerHTML = `<span class="ic">${ICONS.coin}</span>${cost}`; }
    }

    const pk = game.pieces.map((p) => p.id).join(',') + '|' + placing;
    if (cache.pieces !== pk) {
      cache.pieces = pk;
      piecesEl.innerHTML = game.pieces.map((p, i) => `<button class="card piece ${placing === 'piece:' + i ? 'sel' : ''}" data-piece="${i}" aria-label="땅 조각 ${p.cells.length}칸 놓기">
        <span class="key">${i + 7}</span>${pieceSvg(p)}<div class="nm">땅 조각</div><div class="cost">${p.cells.length}칸</div></button>`).join('');
      build.querySelector('.pieces-div').hidden = game.pieces.length === 0;
    }

    const K = game.contract;
    const mk = Object.entries(game.mods).map(([k, v]) => k + v).join(',') + (K ? K.id + K.wave : '');
    if (cache.mods !== mk) {
      cache.mods = mk;
      $('mods').innerHTML = (K ? `<span class="mod deal" title="${CONTRACTS[K.id].desc}"><span class="mi">${ICONS.scroll}</span>${CONTRACTS[K.id].name}</span>` : '') + Object.entries(game.mods).map(([id, n]) => `<span class="mod ${CARDS[id].evo ? 'evo' : CARDS[id].rare ? 'rare' : ''}" title="${CARDS[id].name}: ${CARDS[id].desc}"><span class="mi">${cardIcon(id, thumbs)}</span>${CARDS[id].name}${n > 1 ? ` ×${n}` : ''}</span>`).join('');
    }

    renderDraft();

    const P = game.possessed;
    if (P) {
      $('pzBar').style.width = `${(P.t / P.max) * 100}%`;
      setText('pzName', towerTitle(P.tower));
      const sk = `${P.tower.type}:${P.special}`;
      if (cache.special !== sk) {
        cache.special = sk;
        const sp = SPECIALS[P.tower.type];
        const b = $('pzSpecial');
        b.disabled = P.special <= 0;
        b.title = sp.desc;
        b.innerHTML = P.special > 0 ? `${sp.name} <small>×${P.special}</small> <kbd>E</kbd>` : '특수기 사용함';
      }
    } else cache.special = '';
    const cd = game.meteorCd;
    cdEl.hidden = cd <= 0;
    if (cd > 0) {
      cdEl.style.setProperty('--p', `${(cd / game.meteorCooldown()) * 100}%`);
      const s = String(Math.ceil(cd));
      if (cdEl.textContent !== s) cdEl.textContent = s;
    }
    skillCard.classList.toggle('sel', placing === 'meteor');
    renderPanel();
    updateCoach();
  }

  // ---- Tutorial coach ----
  // Each step points at part of the screen and moves on by itself once the player has done it.
  const COACH = [
    { text: '라운드 사이마다 <b>보상</b>을 하나 골라요. <b>땅 조각</b>은 섬을 넓히고, <b>축복</b>은 이번 판 내내 힘이 돼요.', at: () => $('draftOpts'), side: 'above', done: (g) => !g.draft },
    { text: '먼저 <b>영웅</b>을 섬에 내려놓아요. 길 옆 빈 땅을 누르세요. 영웅은 스스로 싸우고, <b>H</b>로 스킬을 써요.', at: () => $('skills'), side: 'above', skip: (g) => !g.hero, done: (g) => !g.hero || g.hero.placed },
    { text: '받은 <b>땅 조각</b>을 아래에서 눌러 섬 가장자리에 붙여 보세요. 길이 길어질수록 포탑이 때릴 시간이 늘어요.', at: () => $('build'), side: 'above', skip: (g) => !g.pieces.length, done: (g) => !g.pieces.length },
    { text: '<b>포탑</b>을 골라 길 옆 빈 땅에 세워요. 길 위에 세우면 적이 <b>돌아가요</b>.', at: () => $('build'), side: 'above', skip: (g) => g.towers.length > 0, done: (g) => g.towers.length > 0 },
    { text: '준비되면 <b>라운드 시작</b>! 다음부터는 일찍 부를수록 보너스 골드를 받아요.', at: () => $('nextBtn'), side: 'below', done: (g) => g.waveIndex >= 0 },
    { text: '세운 포탑을 누르면 <b>두 갈래</b> 중 하나로 강화하거나, <b>탑승하기</b>로 올라타 직접 쏠 수 있어요.', at: () => $('build'), side: 'above', done: (g) => !!selected || !!g.possessed },
    { text: '갈래마다 <b>4단계</b>까지 있어요. 한쪽을 3단계 넘게 올리면 다른 쪽은 2단계까지만 돼요. 4단계는 <b>궁극기</b>예요. 행운을 빌어요!', at: () => $('panel'), side: 'below', skip: () => !selected || selected.isHero, done: () => false, last: true },
  ];
  let coachOn = false, coachStep = 0, coachEl = $('coach');
  $('coachNext').addEventListener('click', () => { handlers.click(); advanceCoach(true); });
  $('coachSkip').addEventListener('click', () => { handlers.click(); coachOn = false; coachEl.hidden = true; progress.setTutorialDone(true); });
  function advanceCoach() {
    coachStep++;
    if (coachStep >= COACH.length) { coachOn = false; coachEl.hidden = true; progress.setTutorialDone(true); }
  }
  function updateCoach() {
    if (!coachOn || !game) { if (!coachEl.hidden) coachEl.hidden = true; return; }
    let step = COACH[coachStep];
    while (step && step.done(game) && !step.last) { advanceCoach(); step = coachOn ? COACH[coachStep] : null; }
    if (!step) return;
    const hide = (step.skip && step.skip(game)) || (selected && innerWidth <= 760 && !step.last) || game.state !== 'playing' || game.possessed || (game.draft && coachStep > 0) || (!game.draft && coachStep === 0) || peeking;
    if (hide) { coachEl.hidden = true; return; }
    const anchor = step.at();
    if (!anchor || anchor.offsetParent === null) { coachEl.hidden = true; return; }
    if (cache.coach !== coachStep) {
      cache.coach = coachStep;
      $('coachText').innerHTML = step.text;
      $('coachStep').textContent = `${coachStep + 1} / ${COACH.length}`;
      $('coachNext').textContent = step.last ? '시작!' : '알겠어요';
    }
    coachEl.hidden = false;
    const r = anchor.getBoundingClientRect();
    const w = coachEl.offsetWidth, h = coachEl.offsetHeight;
    const cx = r.left + r.width / 2;
    const left = Math.max(12, Math.min(innerWidth - w - 12, cx - w / 2));
    let top = step.side === 'above' ? r.top - h - 16 : r.bottom + 16;
    if (step.side === 'above' && top < 8) top = 8;
    if (step.side === 'below' && top + h > innerHeight - 8) top = innerHeight - h - 8;
    coachEl.style.left = `${left}px`;
    coachEl.style.top = `${top}px`;
    coachEl.style.setProperty('--ax', `${Math.max(18, Math.min(w - 18, cx - left))}px`);
    coachEl.classList.toggle('above', step.side === 'above');
    coachEl.classList.toggle('below', step.side === 'below');
  }

  // ---- Main menu ----
  let menuSel = { mode: 'stage', stage: 1, map: 'meadow', region: null, hard: false };
  try { menuSel = { ...menuSel, ...JSON.parse(localStorage.getItem('skyisle-menu') || '{}') }; } catch { /* ignore */ }
  if (!MODES[menuSel.mode]) menuSel.mode = 'stage';
  const saveMenu = () => { try { localStorage.setItem('skyisle-menu', JSON.stringify(menuSel)); } catch { /* ignore */ } };
  let dailyInfo = null;
  // Start on the furthest open stage the first time, and after each clear.
  function latestStage() {
    let n = 1;
    while (n < STAGE_COUNT && progress.stageOpen(n + 1)) n++;
    return n;
  }
  function fixSelection() {
    if (!progress.stageOpen(menuSel.stage)) menuSel.stage = latestStage();
    if (menuSel.mode === 'endless' && !progress.endlessOpen()) menuSel.mode = 'stage';
    if (menuSel.mode === 'daily' && !progress.dailyOpen()) menuSel.mode = 'stage';
    if (!endlessMaps().includes(menuSel.map)) menuSel.map = endlessMaps()[0] || 'meadow';
  }
  function endlessMaps() { return STAGES.filter((st) => progress.stageCleared(st.n)).map((st) => st.map); }
  function modeLock(id) {
    if (id === 'endless' && !progress.endlessOpen()) return '스테이지 4를 깨면 열려요';
    if (id === 'daily' && !progress.dailyOpen()) return '스테이지 2를 깨면 열려요';
    return null;
  }
  function selectedMap() { return menuSel.mode === 'daily' ? dailyMap() : menuSel.mode === 'stage' ? stageOf(menuSel.stage).map : menuSel.map; }

  $('modeTabs').innerHTML = Object.entries(MODES).map(([id, m]) => `<button role="tab" data-mode="${id}">${m.name}<span class="ic lk">${ICONS.lock}</span></button>`).join('');
  $('modeTabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (!b) return;
    const lock = modeLock(b.dataset.mode);
    if (lock) { handlers.click(); toast(`${MODES[b.dataset.mode].name}<small>${lock}</small>`, '', 1600); return; }
    menuSel.mode = b.dataset.mode; saveMenu(); handlers.click(); renderMenu();
    handlers.preview(selectedMap(), regionOfMap());
  });
  $('regionTabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-region]');
    if (!b) return;
    menuSel.region = b.dataset.region; handlers.click(); renderMenu();
  });
  $('stageRow').addEventListener('click', (e) => {
    const b = e.target.closest('[data-stage]');
    if (!b) return;
    const n = +b.dataset.stage;
    if (!progress.stageOpen(n)) { handlers.click(); toast(`스테이지 ${n}<small>스테이지 ${n - 1}을 깨면 열려요</small>`, '', 1500); return; }
    menuSel.stage = n; saveMenu(); handlers.click(); renderMenu();
    handlers.preview(selectedMap(), regionOfMap());
  });
  $('mapList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-map]');
    if (!b || b.disabled) return;
    menuSel.map = b.dataset.map; saveMenu(); handlers.click(); renderMenu();
    handlers.preview(menuSel.map, regionOfMap());
  });
  $('stageInfo').addEventListener('click', (e) => {
    const b = e.target.closest('[data-hard]');
    if (!b) return;
    menuSel.hard = b.dataset.hard === '1'; saveMenu(); handlers.click(); renderMenu();
  });
  $('startBtn').addEventListener('click', () => handlers.start(menuSelection()));
  $('resumeRun').addEventListener('click', () => handlers.resume());
  $('settleRun').addEventListener('click', () => { handlers.settle(); renderMenu(); });
  $('heroSlot').addEventListener('click', () => openSheet('heroes'));
  function menuSelection() { return { mode: menuSel.mode, stage: menuSel.stage, map: selectedMap(), hard: menuSel.mode === 'stage' && isHard() }; }
  function regionOfMap() {
    const m = selectedMap();
    const st = STAGES.find((x) => x.map === m);
    return st ? st.region : 'grass';
  }

  function dailyMap() { return dailyInfo ? dailyInfo.map : 'meadow'; }
  const starRow = (n, max = 3) => Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}">${ICONS.star}</i>`).join('');
  const enemyChip = (type, cls = '') => `<span class="echip ${cls}" title="${ENEMIES[type].name}${ENEMIES[type].desc ? ' · ' + ENEMIES[type].desc : ''}"><img src="${thumbs.enemy[type] || ''}" alt="${ENEMIES[type].name}"></span>`;

  const isHard = () => !!menuSel.hard && progress.hardOpen(menuSel.stage);
  function renderStageInfo() {
    const st = stageOf(menuSel.stage);
    const hard = isHard(), rule = RULES[ruleOf(st.n)];
    const stars = hard ? progress.hardStars(st.n) : progress.stageStars(st.n), cleared = hard ? progress.hardCleared(st.n) : progress.stageCleared(st.n);
    const r = stageReward(st.n, 3, !cleared, 0, hard);
    const opens = Object.keys(TOWER_UNLOCK).find((t) => TOWER_UNLOCK[t] === st.n);
    const bosses = [...new Set([...(st.mid ? [st.mid] : []), ...st.boss])];
    $('stageInfo').innerHTML = `<div class="si-head" style="--rc:${REGIONS[st.region].color}">
        <div class="si-map">${mapSvg(st.map, st.region)}</div>
        <div class="si-title"><small>스테이지 ${st.n} · ${REGIONS[st.region].name}</small><b>${MAPS[st.map].name}</b>
          <span class="si-meta">라운드 ${st.rounds} · 생명 ${hard ? HARD.lives : st.lives} · 골드 ${st.gold + (hard ? HARD.gold : 0)}</span></div>
        <div class="si-stars ${hard ? 'hard' : ''}">${starRow(stars)}</div></div>
      ${progress.hardOpen(st.n) ? `<div class="seg hard-seg"><button data-hard="0" class="${hard ? '' : 'on'}">보통</button><button data-hard="1" class="${hard ? 'on' : ''}"><span class="ic">${ICONS.moon}</span>악몽</button></div>` : ''}
      ${hard ? `<div class="rule"><b>${rule.name}</b>${rule.desc}. 적 체력 +${Math.round((HARD.hp - 1) * 100)}%, 정예도 더 자주 나와요</div>` : ''}
      <div class="si-row"><span class="lbl">나오는 적</span><span class="chips">${st.pool.map((t) => enemyChip(t, t === st.fresh && !cleared ? 'new' : '')).join('')}</span></div>
      <div class="si-row"><span class="lbl">보스</span><span class="chips">${bosses.map((t) => enemyChip(t, 'boss')).join('')}</span>
        ${st.elite > 0 ? `<span class="elite-tag" title="왕관을 쓴 정예 적이 섞여 나와요">정예 ${Math.round((st.elite + (hard ? HARD.elite : 0)) * 100)}%</span>` : ''}</div>
      <div class="si-row reward"><span class="lbl">${cleared ? '다시 깨면' : '첫 클리어'}</span>
        <span class="rw"><span class="ic coin">${ICONS.coin}</span>${r.coins}</span>${r.gems ? `<span class="rw"><span class="ic gem">${ICONS.gem}</span>${r.gems}</span>` : ''}${opens && !cleared ? `<span class="rw opens"><img src="${thumbs.tower[opens] || ''}" alt="">${TOWERS[opens].name} 해금</span>` : `<span class="rw dim">새 별마다 보석 +${hard ? 25 : 20}</span>`}</div>`;
  }

  function renderMenu() {
    fixSelection();
    const { mode } = menuSel;
    $('modeTabs').querySelectorAll('button').forEach((b) => {
      const on = b.dataset.mode === mode;
      b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on));
      b.classList.toggle('locked', !!modeLock(b.dataset.mode));
    });
    $('modeDesc').textContent = MODES[mode].desc;
    $('stagePick').hidden = mode !== 'stage';
    $('mapList').hidden = mode === 'stage';
    if (mode === 'stage') {
      const region = menuSel.region || stageOf(menuSel.stage).region;
      menuSel.region = region;
      $('regionTabs').innerHTML = Object.entries(REGIONS).map(([id, R]) => {
        const list = STAGES.filter((st) => st.region === id);
        const open = progress.stageOpen(list[0].n);
        const got = list.reduce((a, st) => a + progress.stageStars(st.n), 0);
        return `<button role="tab" data-region="${id}" class="${id === region ? 'on' : ''} ${open ? '' : 'locked'}" style="--rc:${R.color}" aria-selected="${id === region}">
          <b>${R.name}</b><small>${open ? `★ ${got}/${list.length * 3}` : '잠김'}</small></button>`;
      }).join('');
      $('stageRow').innerHTML = STAGES.filter((st) => st.region === region).map((st) => {
        const open = progress.stageOpen(st.n), on = st.n === menuSel.stage;
        return `<button class="stage-node ${on ? 'on' : ''} ${open ? '' : 'locked'} ${progress.stageCleared(st.n) ? 'clear' : ''}" data-stage="${st.n}" aria-pressed="${on}" aria-label="스테이지 ${st.n}${open ? '' : ' 잠김'}" style="--rc:${REGIONS[st.region].color}">
          <span class="num">${open ? st.n : ICONS.lock}</span><span class="st">${starRow(progress.stageStars(st.n))}</span><small>${progress.hardCleared(st.n) ? `<span class="ic moon" title="악몽 클리어">${ICONS.moon}</span>` : ''}${st.rounds}라운드</small></button>`;
      }).join('');
      renderStageInfo();
      $('startBtn').textContent = isHard() ? '악몽 도전' : progress.stageCleared(menuSel.stage) ? '다시 도전' : '출격하기';
    } else if (mode === 'daily') {
      const d = dailyInfo;
      const best = progress.todayBest();
      const card = d && CARDS[d.card];
      $('mapList').className = 'maps daily';
      $('mapList').innerHTML = `<div class="daily-card">${mapSvg(d.map)}<div><b>${MAPS[d.map].name}</b>
        <p>라운드 15 · 라운드 사건이 더 자주 일어나요${card ? `<br>시작 축복: ${card.name}` : ''}<br>처음 막아 내면 보석 80</p>
        <div class="best">${best ? `오늘 최고 ${best.toLocaleString('ko-KR')}점` : '아직 도전하지 않았어요'}</div></div></div>`;
      $('startBtn').textContent = '도전하기';
    } else {
      $('mapList').className = 'maps';
      $('mapList').innerHTML = endlessMaps().map((id) => {
        const b = progress.best('endless', id);
        return `<button class="map ${id === menuSel.map ? 'on' : ''}" data-map="${id}" aria-pressed="${id === menuSel.map}" title="${MAPS[id].desc}">${mapSvg(id)}
          <b>${MAPS[id].name}</b><small>${b ? `최고 ${b.wave}라운드` : '기록 없음'}</small></button>`;
      }).join('') + `<p class="map-note">깬 스테이지의 섬이 여기 하나씩 늘어나요</p>`;
      $('startBtn').textContent = '출격하기';
    }
    renderHeroSlot();
    renderWallet();
    const saved = progress.savedRun();
    if (saved && $('resume').hidden) $('menu').scrollTop = 0;
    $('resume').hidden = !saved;
    if (saved) {
      const o = saved.opts;
      $('resumeInfo').textContent = `${o.mode === 'stage' ? `${o.hard ? '악몽' : '스테이지'} ${o.stage}` : MODES[o.mode].name} · 라운드 ${saved.wave + 2} 시작 전`;
    }
    $('perkDot').hidden = !PERK_ORDER.some((id) => { const c = perkNext(id, progress.perkLevel(id)); return c != null && c <= progress.starsFree(); });
    $('misDot').hidden = !progress.missionsReady();
    $('startBtn').classList.toggle('hard', mode === 'stage' && isHard());
    $('summonDot').hidden = progress.state.gems < SUMMON.one;
  }
  function renderWallet() {
    $('wCoins').textContent = progress.state.coins.toLocaleString('ko-KR');
    $('wGems').textContent = progress.state.gems.toLocaleString('ko-KR');
  }
  function renderHeroSlot() {
    const h = progress.selectedHero(), H = HEROES[h.id], R = RARITY[H.rarity];
    $('heroSlot').style.setProperty('--rc', R.color);
    $('heroSlot').innerHTML = `<img src="${thumbs.hero[h.id] || ''}" alt=""><span class="hs-txt"><small>${R.name} · Lv ${h.level}</small><b>${H.name}</b><span class="hstars">${'★'.repeat(h.stars)}</span></span>`;
  }

  // ---- Hero roster ----
  let heroFocus = null;
  function heroCardHtml(id) {
    const H = HEROES[id], R = RARITY[H.rarity], own = progress.owned(id);
    const sel = progress.selectedHero().id === id;
    return `<button class="hcard ${own ? '' : 'missing'} ${id === heroFocus ? 'on' : ''}" data-hero="${id}" style="--rc:${R.color}" aria-pressed="${id === heroFocus}">
      <span class="hc-art"><img src="${thumbs.hero[id] || ''}" alt="">${sel ? '<span class="hc-sel">출전</span>' : ''}</span>
      <span class="hc-rar">${R.name}</span><b>${H.name}</b>
      <small>${own ? `Lv ${own.level} · ${'★'.repeat(own.stars)}` : '미보유'}</small></button>`;
  }
  function heroDetailHtml(id) {
    const H = HEROES[id], R = RARITY[H.rarity], own = progress.owned(id);
    const lv = own ? own.level : 1, st = own ? own.stars : 1;
    const s = heroStats(id, lv, st);
    const nl = own && lv < HERO_MAX ? heroStats(id, lv + 1, st) : null;
    const ns = own && st < MAX_STARS ? heroStats(id, lv, st + 1) : null;
    const r1 = (v) => Math.round(v * 10) / 10;
    const delta = (a, b) => (b != null && b !== a ? ` <em>→ ${b}</em>` : '');
    const lc = own && lv < HERO_MAX ? levelCost(lv) : null;
    const sc = own && st < MAX_STARS ? STAR_COST[st] : null;
    const sel = progress.selectedHero().id === id;
    return `<div class="hd" style="--rc:${R.color}">
      <div class="hd-art"><img src="${thumbs.hero[id] || ''}" alt=""><span class="hd-rar">${R.name}</span></div>
      <div class="hd-main">
        <div class="hd-name"><b>${H.name}</b><small>${H.title}</small></div>
        <div class="hd-stars">${Array.from({ length: MAX_STARS }, (_, i) => `<i class="${i < st ? 'on' : ''}">${ICONS.star}</i>`).join('')}<span>Lv ${lv}/${HERO_MAX}</span><span class="pow">전투력 ${heroPower(id, lv, st).toLocaleString('ko-KR')}</span></div>
        <p class="hd-desc">${H.desc}</p>
        <div class="hd-stats">
          <div><span>공격력</span><b>${Math.round(s.dmg)}${delta(Math.round(s.dmg), nl && Math.round(nl.dmg))}</b></div>
          <div><span>사거리</span><b>${r1(s.range)}</b></div>
          <div><span>공격 속도</span><b>${r1(s.rate)}/초</b></div>
          <div><span>공격</span><b>${H.air ? '지상·공중' : '지상만'}, ${H.kind === 'magic' ? '마법' : '물리'}</b></div>
        </div>
        <div class="hd-skill"><span class="ic">${ICONS.spark}</span><div><b>${H.skill.name}</b> <small>재사용 ${s.skillCd}초${delta(s.skillCd, ns && ns.skillCd)}</small><p>${H.skill.desc}</p></div></div>
      </div>
      <div class="hd-actions">
        ${own ? `<button class="btn primary" data-act="level" ${lc == null || progress.state.coins < lc ? 'disabled' : ''}>${lc == null ? '최고 레벨' : `레벨 업 <span class="ic">${ICONS.coin}</span>${lc.toLocaleString('ko-KR')}`}</button>
          <button class="btn" data-act="star" ${sc == null || own.shards < sc ? 'disabled' : ''}>${sc == null ? '별 최대' : `별 올리기 <small>조각 ${own.shards}/${sc}</small>`}</button>
          <button class="btn ${sel ? 'on' : 'blue'}" data-act="pick" ${sel ? 'disabled' : ''}>${sel ? '출전 중' : '출전시키기'}</button>`
    : `<p class="hd-missing">아직 만나지 못한 영웅이에요. <b>소환</b>에서 만날 수 있어요.</p><button class="btn primary" data-act="summon"><span class="ic">${ICONS.gem}</span>소환하러 가기</button>`}
      </div></div>`;
  }
  function renderHeroes() {
    if (!heroFocus) heroFocus = progress.selectedHero().id;
    const body = $('sheetBody');
    body.innerHTML = `<div class="sheet-wallet">${walletHtml()}</div><div id="heroDetail">${heroDetailHtml(heroFocus)}</div>
      <div class="hgrid">${HERO_ORDER.map(heroCardHtml).join('')}</div>`;
  }
  function walletHtml() {
    return `<span class="pill coins"><span class="ic">${ICONS.coin}</span><b>${progress.state.coins.toLocaleString('ko-KR')}</b></span><span class="pill gems"><span class="ic">${ICONS.gem}</span><b>${progress.state.gems.toLocaleString('ko-KR')}</b></span>`;
  }
  function heroAction(act) {
    const own = progress.owned(heroFocus);
    if (act === 'summon') { openSheet('summon'); return; }
    if (!own) return;
    if (act === 'level') {
      const c = levelCost(own.level);
      if (own.level >= HERO_MAX || !progress.spend('coins', c)) { handlers.error(); return; }
      own.level++; progress.save(); handlers.levelUp();
      flashEarned(progress.checkNow());
    } else if (act === 'star') {
      const c = STAR_COST[own.stars];
      if (own.stars >= MAX_STARS || own.shards < c) { handlers.error(); return; }
      own.shards -= c; own.stars++; progress.save(); handlers.levelUp();
      toast(`${HEROES[heroFocus].name} 별 ${own.stars}개!<small>모든 능력이 강해지고 스킬이 더 자주 돌아와요</small>`, 'bless', 1800);
    } else if (act === 'pick') {
      progress.selectHero(heroFocus); handlers.click();
    }
    renderHeroes();
    const d = $('heroDetail').firstElementChild;
    if (d && (act === 'level' || act === 'star')) { d.classList.remove('pop'); void d.offsetWidth; d.classList.add('pop'); }
  }
  function flashEarned(list) {
    for (const a of list) toast(`새 업적 「${a.name}」<small>보석 +${a.gems}</small>`, 'bless', 2200);
  }

  // ---- Summon ----
  let lastPull = null;
  function renderSummon() {
    const st = progress.state;
    const left = SUMMON.pity - st.pity;
    const body = $('sheetBody');
    body.innerHTML = `<div class="sheet-wallet">${walletHtml()}</div>
      <div class="banner">
        <div class="banner-art">${['sera', 'orin', 'kai', 'bora'].map((id) => `<img src="${thumbs.hero[id] || ''}" alt="">`).join('')}</div>
        <div class="banner-txt"><b>하늘의 부름</b><p>여덟 영웅 중 하나가 내려와요. 이미 있는 영웅이 나오면 <b>조각 10개</b>로 바뀌고, 조각을 모아 별을 올려요.</p>
          <div class="rates">${RARITY_ORDER.slice().reverse().map((r) => `<span style="--rc:${RARITY[r].color}"><i></i>${RARITY[r].name} ${Math.round(RARITY[r].rate * 100)}%</span>`).join('')}</div>
          <div class="pity"><span style="width:${(st.pity / SUMMON.pity) * 100}%"></span><small>전설 확정까지 <b>${left}</b>번</small></div></div>
      </div>
      <div class="pull-btns">
        <button class="btn primary big" data-pull="1" ${st.gems < SUMMON.one ? 'disabled' : ''}>1번 소환 <span class="cost"><span class="ic">${ICONS.gem}</span>${SUMMON.one}</span></button>
        <button class="btn blue big" data-pull="10" ${st.gems < SUMMON.ten ? 'disabled' : ''}>10번 소환 <span class="cost"><span class="ic">${ICONS.gem}</span>${SUMMON.ten}</span><small class="save">10% 할인</small></button>
      </div>
      <div class="pull-res" id="pullRes">${lastPull ? pullHtml(lastPull) : '<p class="pull-hint">보석은 스테이지 첫 클리어, 별, 업적, 오늘의 도전에서 얻어요.</p>'}</div>`;
  }
  function pullHtml(list) {
    return `<div class="pulls ${list.length > 1 ? 'ten' : ''}">${list.map((r, i) => {
      const H = HEROES[r.id], R = RARITY[H.rarity];
      return `<div class="pull r-${H.rarity}" style="--rc:${R.color};--d:${i * 90}ms"><span class="pa"><img src="${thumbs.hero[r.id] || ''}" alt=""></span>
        <span class="pr">${R.name}</span><b>${H.name}</b><small>${r.fresh ? '<em>NEW!</em>' : `조각 +${r.shards}`}</small></div>`;
    }).join('')}</div>`;
  }
  function doPull(n) {
    const cost = n === 10 ? SUMMON.ten : SUMMON.one;
    if (!progress.spend('gems', cost)) { handlers.error(); return; }
    const st = progress.state;
    const out = [];
    for (let i = 0; i < n; i++) {
      const rar = rollRarity(Math.random, st.pity);
      st.pity = rar === 'legendary' ? 0 : st.pity + 1;
      st.pulls++;
      const pool = heroesOf(rar);
      const id = pool[Math.floor(Math.random() * pool.length)];
      out.push({ id, ...progress.addHero(id) });
    }
    progress.save();
    lastPull = out;
    const best = Math.max(...out.map((r) => RARITY_ORDER.indexOf(HEROES[r.id].rarity)));
    handlers.summon(RARITY_ORDER[best]);
    renderSummon();
    flashEarned(progress.checkNow());
    renderWallet();
  }

  // ---- Sheets: settings, achievements, ranking, help ----
  const settings = loadSettings();
  let sheetKind = null, codexTab = 'enemy';
  function openSheet(kind) {
    handlers.click();
    const body = $('sheetBody');
    $('sheet').hidden = false;
    sheetKind = kind;
    $('sheetBox').className = `box sheet sheet-${kind}`;
    if (kind === 'heroes') {
      $('sheetTitle').textContent = '영웅';
      heroFocus = null;
      renderHeroes();
    } else if (kind === 'summon') {
      $('sheetTitle').textContent = '영웅 소환';
      lastPull = null;
      renderSummon();
    } else if (kind === 'perks') {
      $('sheetTitle').textContent = '별자리';
      body.innerHTML = perksHtml(ICONS);
    } else if (kind === 'missions') {
      $('sheetTitle').textContent = '오늘의 임무';
      body.innerHTML = missionsHtml(ICONS);
    } else if (kind === 'codex') {
      $('sheetTitle').textContent = '도감';
      body.innerHTML = codexHtml(ICONS, thumbs, codexTab, cardIcon);
    } else if (kind === 'settings') {
      $('sheetTitle').textContent = '설정';
      body.innerHTML = '';
      body.append($('tplSettings').content.cloneNode(true));
      const a = handlers.audioSettings();
      const slider = (id, key) => {
        const el = $(id), out = $(id + 'V');
        const v = Math.round((a[key + 'On'] ? a[key] : 0) * 100);
        el.value = v; out.textContent = v; el.style.setProperty('--v', v + '%');
        el.addEventListener('input', () => { out.textContent = el.value; el.style.setProperty('--v', el.value + '%'); handlers.volume(key, el.value / 100); });
      };
      slider('setSfx', 'sfx'); slider('setMusic', 'music');
      const seg = (id, key, toVal) => {
        const el = $(id);
        const sync = () => el.querySelectorAll('button').forEach((b) => b.classList.toggle('on', toVal(b.dataset.v) === settings[key]));
        sync();
        el.addEventListener('click', (e) => {
          const b = e.target.closest('button'); if (!b) return;
          settings[key] = toVal(b.dataset.v); saveSettings(settings); sync(); handlers.applySettings(settings); handlers.click();
        });
      };
      seg('setQuality', 'quality', (v) => v);
      seg('setShake', 'shake', (v) => v === '1');
      seg('setNumbers', 'numbers', (v) => v === '1');
      seg('setAuto', 'auto', (v) => v === '1');
      const tb = $('setTutorial');
      const syncT = () => { tb.textContent = progress.tutorialDone() ? '다음 판에 다시 보기' : '다음 판에 보여요'; tb.disabled = !progress.tutorialDone(); };
      syncT();
      tb.addEventListener('click', () => { progress.setTutorialDone(false); syncT(); handlers.click(); });
    } else if (kind === 'ach') {
      $('sheetTitle').textContent = `업적 ${ACHIEVEMENTS.filter((a) => progress.has(a.id)).length}/${ACHIEVEMENTS.length}`;
      body.innerHTML = `<div class="ach-list">${ACHIEVEMENTS.map((a) => {
        const done = progress.has(a.id);
        const prog = a.goal ? `${Math.min(a.goal, progress.statValue(a)).toLocaleString('ko-KR')}/${a.goal.toLocaleString('ko-KR')}` : '';
        return `<div class="ach ${done ? 'done' : ''}"><span class="badge">${done ? ICONS.trophy : ICONS.lock}</span>
          <div><b>${a.name}</b><small>${a.desc}</small><small class="unlock">보상: 보석 ${a.gems}${a.unlocks ? `, ${a.unlocks}` : ''}</small></div>
          <span class="prog">${done ? '달성' : prog}</span></div>`;
      }).join('')}</div>`;
    } else if (kind === 'rank') {
      $('sheetTitle').textContent = '순위표';
      body.innerHTML = '<p class="rank-empty">순위를 불러오는 중…</p>';
      handlers.loadRanks().then((r) => {
        if ($('sheet').hidden || $('sheetTitle').textContent !== '순위표') return;
        if (!r) { body.innerHTML = '<p class="rank-empty">순위표는 Claude에 게시된 게임 페이지에서만 볼 수 있어요. 기록은 이 기기에 계속 저장돼요.</p>'; return; }
        const list = (rows, unit) => rows.length
          ? `<ol class="rank">${rows.map((x, i) => `<li class="${x.me ? 'me' : ''}"><span class="n">${i + 1}</span><span class="nm"></span><span class="sc">${x.score.toLocaleString('ko-KR')}${unit}</span></li>`).join('')}</ol>`
          : '<p class="rank-empty">아직 기록이 없어요. 첫 기록의 주인공이 되어 보세요!</p>';
        body.innerHTML = `<div class="rank-cols"><section><h4>오늘의 도전</h4>${list(r.daily, '점')}</section><section><h4>무한 모드</h4>${list(r.endless, '라운드')}</section></div>
          <p class="rank-note">오늘의 도전 점수는 막은 라운드 × 100 + 남은 생명이에요. 무한 모드와 오늘의 도전 기록만 올라가요.</p>`;
        // Names come from other players: set as text, never as markup.
        const cols = body.querySelectorAll('.rank');
        [r.daily, r.endless].forEach((rows, k) => {
          const ol = [...cols].find((el) => el.closest('section') === body.querySelectorAll('.rank-cols section')[k]);
          if (!ol) return;
          ol.querySelectorAll('.nm').forEach((el, i) => { el.textContent = rows[i].name + (rows[i].me ? ' (나)' : ''); });
        });
      });
    } else {
      $('sheetTitle').textContent = '조작법';
      body.innerHTML = '';
      body.append($('tplHelp').content.cloneNode(true));
    }
    $('sheetClose').focus();
  }
  function closeSheet() {
    $('sheet').hidden = true;
    if (!$('menu').hidden) renderMenu();
  }
  $('sheetBody').addEventListener('click', (e) => {
    if (sheetKind === 'heroes') {
      const c = e.target.closest('[data-hero]');
      if (c) { heroFocus = c.dataset.hero; handlers.click(); renderHeroes(); return; }
      const a = e.target.closest('[data-act]');
      if (a && !a.disabled) heroAction(a.dataset.act);
    } else if (sheetKind === 'summon') {
      const b = e.target.closest('[data-pull]');
      if (b && !b.disabled) doPull(+b.dataset.pull);
    } else if (sheetKind === 'perks') {
      const b = e.target.closest('[data-perk], [data-perk-reset]');
      if (!b || b.disabled) return;
      if (b.dataset.perk) { if (progress.buyPerk(b.dataset.perk)) handlers.levelUp(); else handlers.error(); } else { progress.resetPerks(); handlers.click(); }
      $('sheetBody').innerHTML = perksHtml(ICONS);
    } else if (sheetKind === 'missions') {
      const b = e.target.closest('[data-claim]');
      const r = b && !b.disabled && progress.claimMission(b.dataset.claim);
      if (!r) return;
      handlers.levelUp();
      toast(`임무 완료!<small>코인 +${r.coins} · 보석 +${r.gems}${r.all ? ' (셋 모두 완료)' : ''}</small>`, 'bless', 1800);
      $('sheetBody').innerHTML = missionsHtml(ICONS);
      flashEarned(progress.checkNow());
      renderWallet();
    } else if (sheetKind === 'codex') {
      const b = e.target.closest('[data-codex]');
      if (b) { codexTab = b.dataset.codex; handlers.click(); $('sheetBody').innerHTML = codexHtml(ICONS, thumbs, codexTab, cardIcon); }
    }
  });
  $('heroBtn').addEventListener('click', () => openSheet('heroes'));
  $('perkBtn').addEventListener('click', () => openSheet('perks'));
  $('misBtn').addEventListener('click', () => openSheet('missions'));
  $('codexBtn').addEventListener('click', () => openSheet('codex'));
  $('summonBtn').addEventListener('click', () => openSheet('summon'));
  $('sheetClose').addEventListener('click', () => { handlers.click(); closeSheet(); });
  $('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) closeSheet(); });
  $('achBtn').addEventListener('click', () => openSheet('ach'));
  $('rankBtn').addEventListener('click', () => openSheet('rank'));
  $('helpBtn').addEventListener('click', () => openSheet('help'));
  $('setBtn').addEventListener('click', () => openSheet('settings'));
  $('pauseSetBtn').addEventListener('click', () => openSheet('settings'));

  $('resumeBtn').addEventListener('click', () => handlers.pause());
  $('restartBtn').addEventListener('click', () => handlers.restart());
  $('menuBtn').addEventListener('click', () => handlers.toMenu());
  $('againBtn').addEventListener('click', () => handlers.restart());
  $('nextStageBtn').addEventListener('click', () => {
    menuSel.mode = 'stage'; menuSel.stage = Math.min(STAGE_COUNT, game.stage + 1); menuSel.region = null; menuSel.hard = false; saveMenu();
    handlers.start(menuSelection());
  });
  $('endMenuBtn').addEventListener('click', () => handlers.toMenu());

  function show(screen) {
    for (const id of ['menu', 'pause', 'end']) $(id).hidden = id !== screen;
    $('hud').hidden = screen === 'menu';
    if (screen === 'menu') renderMenu();
    if (screen === 'pause' && game) {
      const bits = [game.mode === 'stage' ? `${game.hard ? '악몽' : '스테이지'} ${game.stage}` : MODES[game.mode].name, game.mapName];
      bits.push(`라운드 ${Math.max(0, game.waveIndex + 1)}${game.totalWaves === Infinity ? '' : '/' + game.totalWaves}`);
      if (game.ruleDef) bits.push(`${game.ruleDef.name}: ${game.ruleDef.desc}`);
      $('runInfo').textContent = bits.join(' · ');
    }
    if (screen !== 'menu') closeSheet();
  }

  function showEnd(g, result = { earned: [], reward: null }) {
    const earned = result.earned || [];
    const reward = result.reward;
    const won = g.state === 'won';
    const stars = g.stars();
    hint('');
    $('coach').hidden = true;
    const endless = g.mode === 'endless';
    $('endBadge').className = `end-badge ${won || endless ? '' : 'lost'}`;
    $('endBadge').innerHTML = won || endless ? ICONS.trophy : ICONS.crack;
    const stageName = g.mode === 'stage' ? `${g.hard ? '악몽' : '스테이지'} ${g.stage} ` : '';
    $('endTitle').textContent = won ? `${stageName}섬을 되찾았어요!` : endless ? `라운드 ${g.cleared}까지 버텼어요` : '수정이 부서졌어요';
    if (g.mode === 'stage' && won) $('endStars').innerHTML = [0, 1, 2].map((i) => `<span class="ic ${i < stars ? 'on' : ''}">${ICONS.star}</span>`).join('');
    else if (g.mode === 'daily') $('endStars').innerHTML = `<div class="score-big">${g.score().toLocaleString('ko-KR')}<small>오늘의 점수</small></div>`;
    else if (endless) $('endStars').innerHTML = `<div class="score-big">${g.cleared}<small>막은 라운드</small></div>`;
    else $('endStars').innerHTML = '';
    $('endStars').hidden = !$('endStars').innerHTML;
    const nextOpen = g.mode === 'stage' && won && g.stage < STAGE_COUNT && !g.hard;
    $('endMsg').textContent = won
      ? (stars === 3 ? '완벽한 방어! 수정에 흠집 하나 없어요.' : '승리! 생명을 더 지키면 별을 더 받을 수 있어요.') + (nextOpen ? ` 스테이지 ${g.stage + 1}이 열렸어요.` : g.hard ? ' 악몽을 이겨 냈어요!' : g.mode === 'stage' && won ? ' 모든 섬을 되찾았어요! 이제 악몽에 도전해 보세요.' : '')
      : endless ? '끝없는 적을 상대로 잘 버텼어요. 다음엔 더 멀리 가 봐요.'
        : `라운드 ${g.waveIndex + 1}에서 무너졌어요. 영웅을 키우거나 포탑 조합을 바꿔 다시 도전해 보세요.`;
    const min = Math.floor(g.time / 60), sec = Math.floor(g.time % 60);
    $('endStats').innerHTML = [
      ['섬', g.mapName], ['모드', g.mode === 'stage' ? `스테이지 ${g.stage}` : MODES[g.mode].name],
      ['막은 라운드', endless ? `${g.cleared}` : `${g.cleared}/${g.totalWaves}`],
      ['남은 생명', `${g.lives}/${g.maxLives}`], ['처치', g.kills.toLocaleString('ko-KR')], ['최고 연속 처치', g.tally.bestCombo], ['게임 시간', `${min}:${String(sec).padStart(2, '0')}`],
    ].map(([k, v]) => `<div>${k}<b>${esc(v)}</b></div>`).join('');
    const rw = [];
    if (reward) {
      if (reward.coins) rw.push(`<span class="rw"><span class="ic coin">${ICONS.coin}</span>+${reward.coins.toLocaleString('ko-KR')}</span>`);
      if (reward.gems) rw.push(`<span class="rw"><span class="ic gem">${ICONS.gem}</span>+${reward.gems.toLocaleString('ko-KR')}</span>`);
      if (reward.newStars) rw.push(`<span class="rw star"><span class="ic">${ICONS.star}</span>새 별 ${reward.newStars}</span>`);
      if (reward.first) rw.push('<span class="rw first">첫 클리어 보너스</span>');
    }
    $('endReward').hidden = !rw.length;
    $('endReward').innerHTML = `<span class="lbl">받은 보상</span>${rw.join('')}`;
    const opened = reward?.towers || [];
    $('endAch').hidden = !earned.length && !opened.length;
    $('endAch').innerHTML = opened.map((t) => `<div><img src="${thumbs.tower[t] || ''}" alt=""><span>새 포탑 「${TOWERS[t].name}」<br><small>${TOWERS[t].short}</small></span></div>`).join('') + earned.map((a) => `<div><span class="ic">${ICONS.trophy}</span><span>새 업적 「${a.name}」<br><small>보석 +${a.gems}${a.unlocks ? ` · ${a.unlocks} 해금!` : ''}</small></span></div>`).join('');
    const mods = Object.entries(g.mods);
    $('endCards').innerHTML = mods.length ? mods.map(([id, n]) => `<span>${CARDS[id].name}${n > 1 ? ` ×${n}` : ''}</span>`).join('') : '<span class="none">축복을 고르지 않았어요</span>';

    // Damage by tower type plus the hero, MVP on top.
    const agg = {};
    for (const t of [...g.towers, ...soldDealt]) {
      const a = agg[t.type] || (agg[t.type] = { type: t.type, dealt: 0, kills: 0, n: 0, thumb: thumbs.tower[t.type] });
      a.dealt += t.dealt; a.kills += t.kills; a.n++;
      if (t.level >= 2 && t.branch) a.thumb = thumbs.tower[`${t.type}:${t.branch}${t.ultimate ? ':u' : ''}`] || a.thumb;
    }
    const rows = Object.values(agg).map((r) => ({ ...r, name: TOWERS[r.type].name, sub: r.type === 'beacon' ? `${r.n}개 · 다른 포탑을 도와요` : `${r.n}개 · 처치 ${r.kills}`, aid: r.type === 'beacon' }));
    if (g.hero && g.hero.placed) rows.push({ name: g.hero.def.name, sub: `영웅 · 처치 ${g.hero.kills}`, dealt: g.hero.dealt, thumb: thumbs.hero[g.hero.heroId], hero: true });
    rows.sort((a, b) => b.dealt - a.dealt);
    const top = rows[0] ? rows[0].dealt || 1 : 1;
    $('endChart').innerHTML = rows.length ? rows.map((r, i) => `<div class="bar-row ${i === 0 ? 'mvp' : ''} ${r.hero ? 'hero' : ''}">
        <img src="${r.thumb || ''}" alt="">
        <span class="nm">${r.name}${i === 0 ? '<span class="mvp-tag">MVP</span>' : ''}<br><small>${r.sub}</small></span>
        <span class="track"><i style="width:${Math.max(2, (r.dealt / top) * 100)}%"></i></span>
        <span class="v">${r.aid ? '지원' : r.dealt >= 10000 ? (r.dealt / 1000).toFixed(1) + 'k' : Math.round(r.dealt).toLocaleString('ko-KR')}</span></div>`).join('')
      : '<p class="rank-empty">포탑을 세우지 않았어요</p>';
    $('nextStageBtn').hidden = !nextOpen;
    $('againBtn').classList.toggle('primary', !nextOpen);
    $('againBtn').textContent = g.mode === 'stage' && won ? '다시 하기' : '다시 도전';
    show('end');
  }

  return {
    attach(g, opts = {}) {
      game = g; selected = null; placing = null; panelKey = ''; shownDraft = null; peeking = false; soldDealt = []; feverTold = false;
      $('combo').hidden = true; $('feverGlow').hidden = true;
      Object.keys(cache).forEach((k) => delete cache[k]);
      $('panel').hidden = true; $('panel').classList.remove('expanded'); $('pMore').textContent = '자세히 보기';
      $('draft').hidden = true; $('draftBack').hidden = true; $('mods').innerHTML = ''; $('bossIntro').hidden = true; hint('');
      coachOn = !!opts.tutorial; coachStep = 0; coachEl.hidden = true;
    },
    setDaily(info) { dailyInfo = info; },
    menuSelection, regionOfMap,
    setPossess(on, help) {
      document.body.classList.toggle('possessing', on);
      $('possessUi').hidden = !on;
      if (help) $('pzHelp').textContent = help;
    },
    setRotate(show) { $('rotBtn').hidden = !show; },
    update, handleEvents, toast, hint, show, showEnd, bossIntro, openSheet,
    sheetOpen: () => !$('sheet').hidden, closeSheet,
    settings,
    setSelected(t) { selected = t; panelKey = ''; renderPanel(); },
    setPlacing(p) { placing = p; },
    draftOpen: () => !$('draft').hidden,
    setSpeed(s) { setText('speedText', `${s}×`); },
    setSound(on) { $('soundBtn').innerHTML = `<span class="ic">${on ? ICONS.sound : ICONS.mute}</span>`; $('soundBtn').classList.toggle('off', !on); },
    setPaused(p) { $('pauseBtn').classList.toggle('off', p); },
  };
}
