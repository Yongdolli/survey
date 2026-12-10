// DOM user interface: top bar, build bar, tower panel, toasts and screens.
import { TOWERS, TOWER_ORDER, ENEMIES, TARGET_MODES, DIFFICULTIES, METEOR, CARDS, SYNERGIES, MAX_LEVEL, EVENTS, SPECIALS, MODES } from '../game/data.js';
import { FEATURES, MAPS, MAP_ORDER, Board } from '../game/map.js';
import { progress, ACHIEVEMENTS } from '../progress.js';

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
  if (id === 'meteorMaster' || id === 'thunderMeteor') return ICONS.meteor;
  if (id === 'shield') return ICONS.shield;
  if (id === 'interest' || id === 'bounty' || id === 'discount' || id === 'midas') return ICONS.bank;
  if (id === 'possess' || id === 'ace') return ICONS.pilot;
  return ICONS.spark;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Top-down drawing of a starting island with the enemies' route dashed across it.
const MAP_FILL = { L: '#86cf5c', F: '#3f8a3a', S: '#6f8d55', W: '#bfe8f6', V: '#c9a6ff', P: '#86cf5c', C: '#86cf5c' };
const mapSvgCache = {};
export function mapSvg(id) {
  if (mapSvgCache[id]) return mapSvgCache[id];
  const rows = MAPS[id].rows;
  let land = '', top = '', marks = '';
  rows.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '.') return;
    const x = c * 10, y = r * 10;
    land += `<rect x="${x}" y="${y + 3}" width="10" height="10" fill="#7a5a46"/>`;
    top += `<rect x="${x}" y="${y}" width="10" height="10" fill="${MAP_FILL[ch]}"/>`;
    if (ch === 'F') marks += `<path d="M${x + 5} ${y + 1.5}l3.6 6h-7.2z" fill="#245d2a"/>`;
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
  mapSvgCache[id] = `<svg viewBox="-6 ${y0} 202 ${y1 - y0}" aria-hidden="true">${land}${top}${route}${marks}</svg>`;
  return mapSvgCache[id];
}

const SETTINGS_KEY = 'skyisle-settings';
export function loadSettings() {
  const d = { quality: 'high', shake: true, numbers: true };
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
  }).join('') + `<div class="divider pieces-div" hidden></div><div class="pieces" id="pieces"></div><div class="divider"></div><button class="card skill" data-skill="meteor" aria-label="유성 낙하 스킬">
      <span class="key">Q</span><div class="sk">${ICONS.meteor}</div><div class="nm">유성 낙하</div><div class="cost">스킬</div><div class="cd" hidden></div></button>`;

  const tip = $('tip');
  build.querySelectorAll('.card').forEach((card) => {
    card.addEventListener('click', () => {
      if (card.dataset.type) handlers.selectBuild(card.dataset.type);
      else handlers.meteor();
    });
    card.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      const type = card.dataset.type;
      if (type) {
        const t = TOWERS[type], s = t.levels[0];
        tip.innerHTML = `<b>${t.name}</b>${t.desc}<div class="row" style="margin-top:8px"><span>공격력 ${s.dmg}</span><span>사거리 ${s.range}</span><span>${t.air ? '공중 가능' : '지상 전용'}</span></div>`;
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
  const skillCard = build.querySelector('.card.skill');
  const cdEl = skillCard.querySelector('.cd');

  // ---- Top bar ----
  $('nextBtn').addEventListener('click', () => handlers.nextWave());
  $('speedBtn').addEventListener('click', () => handlers.speed());
  $('pauseBtn').addEventListener('click', () => handlers.pause());
  $('soundBtn').addEventListener('click', () => handlers.sound());

  // ---- Panel ----
  $('pClose').addEventListener('click', () => handlers.deselect());
  $('pUp').addEventListener('click', () => handlers.upgrade('a'));
  $('pBranch').addEventListener('click', (e) => { const b = e.target.closest('[data-branch]'); if (b) handlers.upgrade(b.dataset.branch); });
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
  $('draftPeek').addEventListener('click', () => { peeking = true; renderDraft(true); handlers.click(); });
  $('draftBack').addEventListener('click', () => { peeking = false; renderDraft(true); handlers.click(); });
  let shownDraft = null;
  let lastBonus = 0;
  let peeking = false;
  function optionHtml(o, i) {
    if (o.kind === 'piece') {
      return `<button class="opt piece" data-opt="${i}"><span class="key">${i + 1}</span><div class="opt-tag">땅 조각</div>
        <div class="opt-band"><div class="opt-art">${pieceSvg(o)}</div></div><div class="opt-name">${o.cells.length}칸 섬 조각</div>
        <div class="opt-desc"><span class="gen">섬에 이어 붙여 길을 늘이거나 포탑 자리를 만들어요.<br></span><b>${pieceSummary(o)}</b></div></button>`;
    }
    const c = CARDS[o.id];
    const have = game.has(o.id);
    return `<button class="opt bless ${c.rare ? 'rare' : ''}" data-opt="${i}"><span class="key">${i + 1}</span><div class="opt-tag">${c.rare ? '희귀 축복' : '축복'}</div>
      <div class="opt-band"><div class="opt-art icon">${cardIcon(o.id, thumbs)}</div></div><div class="opt-name">${c.name}${have ? ` <small>${have + 1}번째</small>` : ''}</div>
      <div class="opt-desc">${c.desc}</div></button>`;
  }
  function renderDraft(force = false) {
    const d = game && game.state === 'playing' ? game.draft : null;
    if (d !== shownDraft || force) {
      if (d !== shownDraft) peeking = false;
      shownDraft = d;
      if (d) {
        $('draftTitle').textContent = d.wave < 0 ? '출발 준비' : `웨이브 ${d.wave + 1} 돌파!`;
        $('draftSub').textContent = d.wave < 0 ? '첫 보상을 하나 고르세요' : `웨이브 보너스 +${lastBonus} 골드 · 보상을 하나 고르세요 (고르는 동안 시간이 멈춰요)`;
        $('draftOpts').innerHTML = d.options.map(optionHtml).join('');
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
    return t.level >= MAX_LEVEL ? TOWERS[t.type].branches[t.branch || 'a'].name : TOWERS[t.type].name;
  }
  function towerThumb(t) {
    return (t.level >= MAX_LEVEL && thumbs.tower[`${t.type}:${t.branch || 'a'}`]) || thumbs.tower[t.type] || '';
  }

  function statRows(t) {
    const def = TOWERS[t.type];
    const s = game.stats(t);
    const n = t.level + 1 < MAX_LEVEL ? game.stats({ ...t, level: t.level + 1 }) : null;
    const row = (label, cur, next, fmt = (v) => v) => `<div class="stat"><span>${label}</span><b>${fmt(cur)}${n && next != null && next !== cur ? ` <em>→ ${fmt(next)}</em>` : ''}</b></div>`;
    const r1 = (v) => (Math.round(v * 10) / 10);
    let html = '';
    if (t.jam > 0) html += `<div class="stat jam"><span>고장</span><b>${Math.ceil(t.jam)}초 뒤 복구</b></div>`;
    html += row('공격력', Math.round(s.dmg), n && Math.round(n.dmg));
    html += row('사거리', r1(s.range), n && r1(n.range));
    html += row(def.attack === 'pulse' ? '파동 주기' : '공격 속도', r1(s.rate), n && r1(n.rate), (v) => def.attack === 'pulse' ? `${(1 / v).toFixed(1)}초` : `${v}/초`);
    if (s.splash) html += row('폭발 범위', r1(s.splash), n && r1(n.splash));
    if (s.slow) html += row('감속', s.slow, n?.slow, (v) => `${Math.round(v * 100)}%`);
    if (s.chains) html += row('연쇄 횟수', s.chains, n?.chains, (v) => `${v}회`);
    if (s.pierce) html += `<div class="stat"><span>관통</span><b>갑옷 무시</b></div>`;
    if (s.cluster) html += `<div class="stat"><span>작은 폭탄</span><b>${s.cluster}개</b></div>`;
    if (s.freeze) html += `<div class="stat"><span>얼리기</span><b>${Math.round(s.freeze * 100)}%</b></div>`;
    if (s.ramp) html += `<div class="stat"><span>집중</span><b>최대 3배</b></div>`;
    html += `<div class="stat kind"><span>피해 종류</span><b>${def.kind === 'magic' ? '마법' : '물리'}${def.air ? '' : ', 지상만'}</b></div>`;
    return html;
  }

  function branchHtml(t) {
    const def = TOWERS[t.type];
    return `<div class="p-branch-title">3단계: 갈래를 골라요</div>` + ['a', 'b'].map((k) => {
      const b = def.branches[k];
      const cost = game.upgradeCost(t, k);
      return `<button class="branch" data-branch="${k}" ${game.gold < cost ? 'disabled' : ''}>
        <img src="${thumbs.tower[`${t.type}:${k}`] || ''}" alt=""><b>${b.name}</b><small>${b.desc}</small>
        <span class="cost"><span class="ic">${ICONS.coin}</span>${cost}</span></button>`;
    }).join('');
  }

  function renderPanel() {
    const t = selected;
    if (!t || !game) { $('panel').hidden = true; panelKey = ''; return; }
    const branchStep = game.needsBranch(t);
    const upCost = game.upgradeCost(t, 'a');
    const upCostB = branchStep ? game.upgradeCost(t, 'b') : 0;
    const pcd = game.possessed ? -1 : Math.ceil(game.possessCd);
    const key = `${t.id}:${t.level}:${t.mode}:${upCost != null && game.gold >= upCost}:${game.gold >= upCostB}:${Math.floor(t.dealt / 50)}:${t.kills}:${[...t.syn].join()}:${pcd}:${!!game.draft}:${Math.ceil(t.jam || 0)}:${game.event?.id}`;
    if (key === panelKey) return;
    panelKey = key;
    const def = TOWERS[t.type];
    $('panel').hidden = false;
    $('pImg').src = towerThumb(t);
    $('pName').textContent = towerTitle(t);
    $('pLevel').innerHTML = [0, 1, 2].map((i) => `<span class="ic ${i <= t.level ? 'on' : ''}">${ICONS.star}</span>`).join('') + `<span style="margin-left:6px">${t.level + 1}단계${t.level >= MAX_LEVEL ? ` · ${def.name}` : ''}</span>`;
    $('pStats').innerHTML = statRows(t);
    $('pSyn').innerHTML = [...t.syn].map((id) => `<span class="syn syn-${id}" title="${SYNERGIES[id].desc}"><b>${SYNERGIES[id].name}</b><small>${SYNERGIES[id].desc}</small></span>`).join('');
    $('pSyn').hidden = t.syn.size === 0;
    const pz = $('pPossess');
    if (game.possessed) { pz.innerHTML = '조종 중'; pz.disabled = true; }
    else if (game.possessCd > 0) { pz.innerHTML = `탑승 준비 중 ${pcd}초`; pz.disabled = true; }
    else { pz.innerHTML = `<span class="ic">${ICONS.pilot}</span>탑승하기 <kbd>T</kbd>`; pz.disabled = !!game.draft; }
    $('pModeWrap').hidden = def.attack === 'pulse';
    $('pMode').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.mode === t.mode));
    $('pRecord').textContent = `처치 ${t.kills} · 준 피해 ${Math.round(t.dealt).toLocaleString('ko-KR')}`;
    $('pBranch').hidden = !branchStep;
    if (branchStep) $('pBranch').innerHTML = branchHtml(t);
    const up = $('pUp');
    up.hidden = branchStep;
    if (upCost == null) { up.innerHTML = '최고 단계'; up.disabled = true; }
    else { up.innerHTML = `업그레이드 <span class="ic">${ICONS.coin}</span>${upCost}`; up.disabled = game.gold < upCost; }
    $('pSell').innerHTML = `판매 +${game.sellValue(t)}`;
    $('pSell').parentElement.style.gridTemplateColumns = branchStep ? '1fr' : '';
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
    $('bossDesc').textContent = d.summons ? '부하를 불러내는 마지막 보스예요' : `생명 ${d.lives}을 빼앗는 거대한 적이에요`;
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
        } else if (ev.boss) toast(`웨이브 ${n}<small>보스가 다가옵니다!</small>`, 'boss', 2000);
        else toast(`웨이브 ${n}${ev.bonus ? `<small>빠른 호출 보너스 +${ev.bonus} 골드</small>` : ''}`);
      } else if (ev.t === 'waveClear') {
        lastBonus = ev.bonus;
        bump('gold');
      } else if (ev.t === 'leak') bump('lives', 'hurt');
      else if (ev.t === 'summon') toast('그림자 왕이 부하를 불러냈다!', 'boss', 1800);
      else if (ev.t === 'sell') soldDealt.push({ type: ev.tower.type, dealt: ev.tower.dealt, kills: ev.tower.kills });
      else if (ev.t === 'chosen' && ev.option) {
        if (ev.option.kind === 'card') toast(`${CARDS[ev.option.id].name}<small>${CARDS[ev.option.id].desc}</small>`, 'bless', 2400);
        else toast('땅 조각을 얻었어요<small>아래에서 골라 섬에 붙이세요</small>', '', 2000);
      }
    }
  }

  function update() {
    if (!game) return;
    setText('lives', String(game.lives));
    setText('gold', String(game.gold));
    setText('waveNo', String(Math.max(0, game.waveIndex + 1)));
    setText('waveMax', game.totalWaves === Infinity ? '∞' : String(game.totalWaves));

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
      $('preview').innerHTML = pv.map((p) => `<div class="chip ${ENEMIES[p.type].boss ? 'boss' : ''}" title="${ENEMIES[p.type].name} ${p.count}${ENEMIES[p.type].desc ? ' · ' + ENEMIES[p.type].desc : ''}"><img src="${thumbs.enemy[p.type] || ''}" alt="${ENEMIES[p.type].name}"><span>${p.count}</span></div>`).join('');
    }

    const nb = $('nextBtn');
    let label, can = game.canCallWave();
    if (game.waveIndex < 0) label = '웨이브 시작';
    else if (game.waveIndex + 1 >= game.totalWaves) { label = '마지막 웨이브'; can = false; }
    else if (!can) label = '진행 중…';
    else if (game.countdown != null) label = `다음 웨이브 ${Math.ceil(game.countdown)}초 · +${Math.round(game.countdown * 1.5)}`;
    else label = '다음 웨이브 · +10';
    setText('nextText', label);
    nb.disabled = !can;
    nb.classList.toggle('pulse', game.waveIndex < 0 && game.towers.length > 0);

    for (const c of cards) {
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
        <span class="key">${i + 5}</span>${pieceSvg(p)}<div class="nm">땅 조각</div><div class="cost">${p.cells.length}칸</div></button>`).join('');
      build.querySelector('.pieces-div').hidden = game.pieces.length === 0;
    }

    const mk = Object.entries(game.mods).map(([k, v]) => k + v).join(',');
    if (cache.mods !== mk) {
      cache.mods = mk;
      $('mods').innerHTML = Object.entries(game.mods).map(([id, n]) => `<span class="mod ${CARDS[id].rare ? 'rare' : ''}" title="${CARDS[id].name}: ${CARDS[id].desc}"><span class="mi">${cardIcon(id, thumbs)}</span>${CARDS[id].name}${n > 1 ? ` ×${n}` : ''}</span>`).join('');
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
      cdEl.style.setProperty('--p', `${(cd / METEOR.cooldown) * 100}%`);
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
    { text: '웨이브 사이마다 <b>보상</b>을 하나 골라요. <b>땅 조각</b>은 섬을 넓히고, <b>축복</b>은 이번 판 내내 힘이 돼요.', at: () => $('draftOpts'), side: 'above', done: (g) => !g.draft },
    { text: '받은 <b>땅 조각</b>을 아래에서 눌러 섬 가장자리에 붙여 보세요. 길이 길어질수록 포탑이 때릴 시간이 늘어요.', at: () => $('build'), side: 'above', skip: (g) => !g.pieces.length, done: (g) => !g.pieces.length },
    { text: '<b>포탑</b>을 골라 길 옆 빈 땅에 세워요. 길 위에 세우면 적이 <b>돌아가요</b>.', at: () => $('build'), side: 'above', skip: (g) => g.towers.length > 0, done: (g) => g.towers.length > 0 },
    { text: '준비되면 <b>웨이브 시작</b>! 다음부터는 일찍 부를수록 보너스 골드를 받아요.', at: () => $('nextBtn'), side: 'below', done: (g) => g.waveIndex >= 0 },
    { text: '세운 포탑을 누르면 <b>업그레이드</b>하거나, <b>탑승하기</b>로 올라타 직접 쏠 수 있어요.', at: () => $('build'), side: 'above', done: (g) => !!selected || !!g.possessed },
    { text: '3단계에서는 <b>두 갈래</b> 중 하나를 골라요. 마음에 드는 쪽으로 키워 보세요. 행운을 빌어요!', at: () => $('panel'), side: 'below', skip: () => !selected, done: () => false, last: true },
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
  let menuSel = { mode: 'campaign', map: 'meadow', diff: 'normal' };
  try { menuSel = { ...menuSel, ...JSON.parse(localStorage.getItem('skyisle-menu') || '{}') }; } catch { /* ignore */ }
  if (!MAPS[menuSel.map] || !progress.mapUnlocked(MAPS[menuSel.map])) menuSel.map = 'meadow';
  if (!MODES[menuSel.mode]) menuSel.mode = 'campaign';
  const saveMenu = () => { try { localStorage.setItem('skyisle-menu', JSON.stringify(menuSel)); } catch { /* ignore */ } };
  let dailyInfo = null;

  $('modeTabs').innerHTML = Object.entries(MODES).map(([id, m]) => `<button role="tab" data-mode="${id}">${m.name}</button>`).join('');
  $('modeTabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (!b) return;
    menuSel.mode = b.dataset.mode; saveMenu(); handlers.click(); renderMenu();
    handlers.preview(menuSel.mode === 'daily' ? dailyMap() : menuSel.map);
  });
  $('mapList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-map]');
    if (!b || b.disabled) return;
    menuSel.map = b.dataset.map; saveMenu(); handlers.click(); renderMenu();
    handlers.preview(menuSel.map);
  });
  $('diff').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    menuSel.diff = b.dataset.d; saveMenu(); handlers.click(); renderMenu();
  });
  $('startBtn').addEventListener('click', () => handlers.start({ ...menuSel, map: menuSel.mode === 'daily' ? dailyMap() : menuSel.map }));

  function dailyMap() { return dailyInfo ? dailyInfo.map : 'meadow'; }
  function recordText(mode, map, diff) {
    const b = progress.best(mode, map, diff);
    if (!b) return '기록 없음';
    if (mode === 'campaign' && b.stars) return '★'.repeat(b.stars) + '☆'.repeat(3 - b.stars);
    return `최고 ${b.wave}웨이브`;
  }

  function renderMenu() {
    const { mode } = menuSel;
    $('modeTabs').querySelectorAll('button').forEach((b) => { const on = b.dataset.mode === mode; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    $('modeDesc').textContent = MODES[mode].desc;
    const daily = mode === 'daily';
    $('mapLabel').textContent = daily ? '오늘의 섬' : '섬 고르기';
    $('diffLabel').hidden = daily;
    $('diff').hidden = daily;
    const list = $('mapList');
    list.classList.toggle('daily', daily);
    if (daily) {
      const d = dailyInfo;
      const best = progress.todayBest();
      const card = d && CARDS[d.card];
      list.innerHTML = `<div class="daily-card">${mapSvg(d.map)}<div><b>${MAPS[d.map].name}</b>
        <p>보통 난이도 · 웨이브 사건이 더 자주 일어나요${card ? `<br>시작 축복: ${card.name}` : ''}</p>
        <div class="best">${best ? `오늘 최고 ${best.toLocaleString('ko-KR')}점` : '아직 도전하지 않았어요'}</div></div></div>`;
    } else {
      list.innerHTML = MAP_ORDER.map((id) => {
        const m = MAPS[id];
        const open = progress.mapUnlocked(m);
        const need = !open && ACHIEVEMENTS.find((a) => a.id === m.unlock);
        return `<button class="map ${id === menuSel.map ? 'on' : ''} ${open ? '' : 'locked'}" data-map="${id}" ${open ? '' : 'disabled'} aria-pressed="${id === menuSel.map}"
          title="${open ? m.desc : `업적 「${need.name}」: ${need.desc}`}">${mapSvg(id)}${open ? '' : `<span class="lock">${ICONS.lock}</span>`}
          <b>${m.name}</b><small>${open ? m.desc : `잠김: ${need.desc}`}</small></button>`;
      }).join('');
      $('diff').innerHTML = Object.entries(DIFFICULTIES).map(([id, d]) => `<button data-d="${id}" class="${id === menuSel.diff ? 'on' : ''}" aria-pressed="${id === menuSel.diff}">${d.label}<small>생명 ${d.lives} · 골드 ${d.gold}</small><span class="st">${recordText(mode, menuSel.map, id)}</span></button>`).join('');
    }
    const done = ACHIEVEMENTS.filter((a) => progress.has(a.id)).length;
    $('achCount').textContent = `${done}/${ACHIEVEMENTS.length}`;
  }

  // ---- Sheets: settings, achievements, ranking, help ----
  const settings = loadSettings();
  function openSheet(kind) {
    handlers.click();
    const body = $('sheetBody');
    $('sheet').hidden = false;
    if (kind === 'settings') {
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
      const tb = $('setTutorial');
      const syncT = () => { tb.textContent = progress.tutorialDone() ? '다음 판에 다시 보기' : '다음 판에 보여요'; tb.disabled = !progress.tutorialDone(); };
      syncT();
      tb.addEventListener('click', () => { progress.setTutorialDone(false); syncT(); handlers.click(); });
    } else if (kind === 'ach') {
      $('sheetTitle').textContent = '업적';
      body.innerHTML = `<div class="ach-list">${ACHIEVEMENTS.map((a) => {
        const done = progress.has(a.id);
        const prog = a.goal ? `${Math.min(a.goal, progress.statValue(a)).toLocaleString('ko-KR')}/${a.goal.toLocaleString('ko-KR')}` : '';
        return `<div class="ach ${done ? 'done' : ''}"><span class="badge">${done ? ICONS.trophy : ICONS.lock}</span>
          <div><b>${a.name}</b><small>${a.desc}</small>${a.unlocks ? `<small class="unlock">보상: ${a.unlocks}</small>` : ''}</div>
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
        body.innerHTML = `<div class="rank-cols"><section><h4>오늘의 도전</h4>${list(r.daily, '점')}</section><section><h4>무한 모드</h4>${list(r.endless, '웨이브')}</section></div>
          <p class="rank-note">오늘의 도전 점수는 막은 웨이브 × 100 + 남은 생명이에요. 무한 모드와 오늘의 도전 기록만 올라가요.</p>`;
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
  function closeSheet() { $('sheet').hidden = true; }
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
  $('endMenuBtn').addEventListener('click', () => handlers.toMenu());

  function show(screen) {
    for (const id of ['menu', 'pause', 'end']) $(id).hidden = id !== screen;
    $('hud').hidden = screen === 'menu';
    if (screen === 'menu') renderMenu();
    if (screen === 'pause' && game) {
      const bits = [MODES[game.mode].name, game.mapName];
      if (game.mode !== 'daily') bits.push(DIFFICULTIES[game.difficulty].label);
      bits.push(`웨이브 ${Math.max(0, game.waveIndex + 1)}${game.totalWaves === Infinity ? '' : '/' + game.totalWaves}`);
      $('runInfo').textContent = bits.join(' · ');
    }
    if (screen !== 'menu') closeSheet();
  }

  function showEnd(g, earned = []) {
    const won = g.state === 'won';
    const stars = g.stars();
    hint('');
    $('coach').hidden = true;
    const endless = g.mode === 'endless';
    $('endBadge').className = `end-badge ${won || endless ? '' : 'lost'}`;
    $('endBadge').innerHTML = won || endless ? ICONS.trophy : ICONS.crack;
    $('endTitle').textContent = won ? '섬을 지켜 냈어요!' : endless ? `웨이브 ${g.cleared}까지 버텼어요` : '수정이 부서졌어요';
    if (g.mode === 'campaign' && won) $('endStars').innerHTML = [0, 1, 2].map((i) => `<span class="ic ${i < stars ? 'on' : ''}">${ICONS.star}</span>`).join('');
    else if (g.mode === 'daily') $('endStars').innerHTML = `<div class="score-big">${g.score().toLocaleString('ko-KR')}<small>오늘의 점수</small></div>`;
    else if (endless) $('endStars').innerHTML = `<div class="score-big">${g.cleared}<small>막은 웨이브</small></div>`;
    else $('endStars').innerHTML = '';
    $('endStars').hidden = !$('endStars').innerHTML;
    $('endMsg').textContent = won
      ? (stars === 3 ? '완벽한 방어! 수정에 흠집 하나 없어요.' : '승리! 생명을 더 지키면 별을 더 받을 수 있어요.')
      : endless ? '끝없는 적을 상대로 잘 버텼어요. 다음엔 더 멀리 가 봐요.'
        : `웨이브 ${g.waveIndex + 1}에서 무너졌어요. 포탑 조합과 위치를 바꿔 다시 도전해 보세요.`;
    const min = Math.floor(g.time / 60), sec = Math.floor(g.time % 60);
    $('endStats').innerHTML = [
      ['섬', g.mapName], [g.mode === 'campaign' ? '난이도' : '모드', g.mode === 'campaign' ? DIFFICULTIES[g.difficulty].label : MODES[g.mode].name],
      ['막은 웨이브', endless ? `${g.cleared}` : `${g.cleared}/${g.totalWaves}`],
      ['남은 생명', `${g.lives}/${g.maxLives}`], ['처치', g.kills.toLocaleString('ko-KR')], ['게임 시간', `${min}:${String(sec).padStart(2, '0')}`],
    ].map(([k, v]) => `<div>${k}<b>${esc(v)}</b></div>`).join('');
    $('endAch').hidden = !earned.length;
    $('endAch').innerHTML = earned.map((a) => `<div><span class="ic">${ICONS.trophy}</span><span>새 업적 「${a.name}」${a.unlocks ? `<br><small>${a.unlocks} 해금!</small>` : ''}</span></div>`).join('');
    const mods = Object.entries(g.mods);
    $('endCards').innerHTML = mods.length ? mods.map(([id, n]) => `<span>${CARDS[id].name}${n > 1 ? ` ×${n}` : ''}</span>`).join('') : '<span class="none">축복을 고르지 않았어요</span>';

    // Damage by tower type, MVP on top.
    const agg = {};
    for (const t of [...g.towers, ...soldDealt]) {
      const a = agg[t.type] || (agg[t.type] = { type: t.type, dealt: 0, kills: 0, n: 0, branch: null });
      a.dealt += t.dealt; a.kills += t.kills; a.n++;
      if (t.level >= MAX_LEVEL) a.branch = t.branch;
    }
    const rows = Object.values(agg).sort((a, b) => b.dealt - a.dealt);
    const top = rows[0] ? rows[0].dealt || 1 : 1;
    $('endChart').innerHTML = rows.length ? rows.map((r, i) => `<div class="bar-row ${i === 0 ? 'mvp' : ''}">
        <img src="${(r.branch && thumbs.tower[`${r.type}:${r.branch}`]) || thumbs.tower[r.type] || ''}" alt="">
        <span class="nm">${TOWERS[r.type].name}${i === 0 ? '<span class="mvp-tag">MVP</span>' : ''}<br><small>${r.n}개 · 처치 ${r.kills}</small></span>
        <span class="track"><i style="width:${Math.max(2, (r.dealt / top) * 100)}%"></i></span>
        <span class="v">${r.dealt >= 10000 ? (r.dealt / 1000).toFixed(1) + 'k' : Math.round(r.dealt).toLocaleString('ko-KR')}</span></div>`).join('')
      : '<p class="rank-empty">포탑을 세우지 않았어요</p>';
    show('end');
  }

  return {
    attach(g, opts = {}) {
      game = g; selected = null; placing = null; panelKey = ''; shownDraft = null; peeking = false; soldDealt = [];
      Object.keys(cache).forEach((k) => delete cache[k]);
      $('panel').hidden = true; $('panel').classList.remove('expanded'); $('pMore').textContent = '자세히 보기';
      $('draft').hidden = true; $('draftBack').hidden = true; $('mods').innerHTML = ''; $('bossIntro').hidden = true; hint('');
      coachOn = !!opts.tutorial; coachStep = 0; coachEl.hidden = true;
    },
    setDaily(info) { dailyInfo = info; },
    menuSelection: () => ({ ...menuSel, map: menuSel.mode === 'daily' ? dailyMap() : menuSel.map }),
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
