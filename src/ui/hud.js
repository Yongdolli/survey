// DOM user interface: top bar, build bar, tower panel, toasts and screens.
import { TOWERS, TOWER_ORDER, ENEMIES, TARGET_MODES, DIFFICULTIES, METEOR, CARDS, SYNERGIES } from '../game/data.js';
import { FEATURES } from '../game/map.js';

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
  if (id === 'meteorMaster') return ICONS.meteor;
  if (id === 'shield') return ICONS.shield;
  if (id === 'interest' || id === 'bounty' || id === 'discount') return ICONS.bank;
  if (id === 'possess') return ICONS.pilot;
  return ICONS.spark;
}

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
  $('pUp').addEventListener('click', () => handlers.upgrade());
  $('pSell').addEventListener('click', () => handlers.sell());
  $('pPossess').addEventListener('click', () => handlers.possess());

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
        <div class="opt-art">${pieceSvg(o)}</div><div class="opt-name">${o.cells.length}칸 섬 조각</div>
        <div class="opt-desc"><span class="gen">섬에 이어 붙여 길을 늘이거나 포탑 자리를 만들어요.<br></span><b>${pieceSummary(o)}</b></div></button>`;
    }
    const c = CARDS[o.id];
    const have = game.has(o.id);
    return `<button class="opt bless ${c.rare ? 'rare' : ''}" data-opt="${i}"><span class="key">${i + 1}</span><div class="opt-tag">${c.rare ? '희귀 축복' : '축복'}</div>
      <div class="opt-art icon">${cardIcon(o.id, thumbs)}</div><div class="opt-name">${c.name}${have ? ` <small>${have + 1}번째</small>` : ''}</div>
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

  function statRows(t) {
    const def = TOWERS[t.type];
    const s = game.stats(t);
    const n = def.levels[t.level + 1] ? game.stats({ ...t, level: t.level + 1 }) : null;
    const row = (label, cur, next, fmt = (v) => v) => `<div class="stat"><span>${label}</span><b>${fmt(cur)}${n && next != null && next !== cur ? ` <em>→ ${fmt(next)}</em>` : ''}</b></div>`;
    const r1 = (v) => (Math.round(v * 10) / 10);
    let html = row('공격력', Math.round(s.dmg), n && Math.round(n.dmg));
    html += row('사거리', r1(s.range), n && r1(n.range));
    html += row(def.attack === 'pulse' ? '파동 주기' : '공격 속도', r1(s.rate), n && r1(n.rate), (v) => def.attack === 'pulse' ? `${(1 / v).toFixed(1)}초` : `${v}/초`);
    if (s.splash) html += row('폭발 범위', r1(s.splash), n && r1(n.splash));
    if (s.slow) html += row('감속', s.slow, n?.slow, (v) => `${Math.round(v * 100)}%`);
    if (s.chains) html += row('연쇄 횟수', s.chains, n?.chains, (v) => `${v}회`);
    html += `<div class="stat kind"><span>피해 종류</span><b>${def.kind === 'magic' ? '마법 (갑옷 무시)' : '물리'}${def.air ? '' : ', 지상만'}</b></div>`;
    return html;
  }

  function renderPanel() {
    const t = selected;
    if (!t || !game) { $('panel').hidden = true; panelKey = ''; return; }
    const upCost = game.upgradeCost(t);
    const pcd = game.possessed ? -1 : Math.ceil(game.possessCd);
    const key = `${t.id}:${t.level}:${t.mode}:${upCost != null && game.gold >= upCost}:${Math.floor(t.dealt / 50)}:${t.kills}:${[...t.syn].join()}:${pcd}:${!!game.draft}`;
    if (key === panelKey) return;
    panelKey = key;
    const def = TOWERS[t.type];
    $('panel').hidden = false;
    $('pImg').src = thumbs.tower[t.type] || '';
    $('pName').textContent = def.name;
    $('pLevel').innerHTML = [0, 1, 2].map((i) => `<span class="ic ${i <= t.level ? 'on' : ''}">${ICONS.star}</span>`).join('') + `<span style="margin-left:6px">${t.level + 1}단계</span>`;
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
    const up = $('pUp');
    if (upCost == null) { up.innerHTML = '최고 단계'; up.disabled = true; }
    else { up.innerHTML = `업그레이드 <span class="ic">${ICONS.coin}</span>${upCost}`; up.disabled = game.gold < upCost; }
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

  function handleEvents(events) {
    for (const ev of events) {
      if (ev.t === 'waveStart') {
        hint('');
        const n = ev.wave + 1;
        if (ev.boss) toast(`웨이브 ${n}<small>보스가 다가옵니다!</small>`, 'boss', 2600);
        else toast(`웨이브 ${n}${ev.bonus ? `<small>빠른 호출 보너스 +${ev.bonus} 골드</small>` : ''}`);
      } else if (ev.t === 'waveClear') {
        // The reward draft opens right after and shows the bonus itself.
        lastBonus = ev.bonus;
        bump('gold');
      } else if (ev.t === 'leak') bump('lives', 'hurt');
      else if (ev.t === 'summon') toast('그림자 왕이 부하를 불러냈다!', 'boss', 1800);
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

    // Preview of the next wave
    const pv = game.wavePreview();
    const pvKey = game.waveIndex + ':' + pv.length;
    if (cache.pv !== pvKey) {
      cache.pv = pvKey;
      $('preview').innerHTML = pv.map((p) => `<div class="chip ${ENEMIES[p.type].boss ? 'boss' : ''}" title="${ENEMIES[p.type].name} ${p.count}"><img src="${thumbs.enemy[p.type] || ''}" alt="${ENEMIES[p.type].name}"><span>${p.count}</span></div>`).join('');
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

    // Land piece slots
    const pk = game.pieces.map((p) => p.id).join(',') + '|' + placing;
    if (cache.pieces !== pk) {
      cache.pieces = pk;
      piecesEl.innerHTML = game.pieces.map((p, i) => `<button class="card piece ${placing === 'piece:' + i ? 'sel' : ''}" data-piece="${i}" aria-label="땅 조각 ${p.cells.length}칸 놓기">
        <span class="key">${i + 5}</span>${pieceSvg(p)}<div class="nm">땅 조각</div><div class="cost">${p.cells.length}칸</div></button>`).join('');
      build.querySelector('.pieces-div').hidden = game.pieces.length === 0;
    }

    // Blessings collected so far
    const mk = Object.entries(game.mods).map(([k, v]) => k + v).join(',');
    if (cache.mods !== mk) {
      cache.mods = mk;
      $('mods').innerHTML = Object.entries(game.mods).map(([id, n]) => `<span class="mod ${CARDS[id].rare ? 'rare' : ''}" title="${CARDS[id].name}: ${CARDS[id].desc}"><span class="mi">${cardIcon(id, thumbs)}</span>${CARDS[id].name}${n > 1 ? ` ×${n}` : ''}</span>`).join('');
    }

    renderDraft();

    // Possession overlay
    const P = game.possessed;
    if (P) {
      $('pzBar').style.width = `${(P.t / P.max) * 100}%`;
      setText('pzName', TOWERS[P.tower.type].name);
    }
    const cd = game.meteorCd;
    cdEl.hidden = cd <= 0;
    if (cd > 0) {
      cdEl.style.setProperty('--p', `${(cd / METEOR.cooldown) * 100}%`);
      const s = String(Math.ceil(cd));
      if (cdEl.textContent !== s) cdEl.textContent = s;
    }
    skillCard.classList.toggle('sel', placing === 'meteor');
    renderPanel();
  }

  // ---- Menu, pause and end screens ----
  let diff = 'normal';
  function loadBest() { try { return JSON.parse(localStorage.getItem('skyisle-best') || '{}'); } catch { return {}; } }
  function saveBest(d, rec) {
    const all = loadBest();
    const old = all[d] || { stars: 0, wave: 0 };
    all[d] = { stars: Math.max(old.stars, rec.stars), wave: Math.max(old.wave, rec.wave) };
    try { localStorage.setItem('skyisle-best', JSON.stringify(all)); } catch { /* ignore */ }
  }
  function renderDiff() {
    const best = loadBest();
    $('diff').innerHTML = Object.entries(DIFFICULTIES).map(([id, d]) => {
      const b = best[id];
      const rec = b ? (b.stars ? '★'.repeat(b.stars) + '☆'.repeat(3 - b.stars) : `최고 ${b.wave}웨이브`) : '기록 없음';
      return `<button data-d="${id}" class="${id === diff ? 'on' : ''}">${d.label}<small>생명 ${d.lives} · 골드 ${d.gold}</small><span class="st">${rec}</span></button>`;
    }).join('');
  }
  $('diff').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    diff = b.dataset.d;
    handlers.click();
    renderDiff();
  });
  $('startBtn').addEventListener('click', () => handlers.start(diff));
  $('resumeBtn').addEventListener('click', () => handlers.pause());
  $('restartBtn').addEventListener('click', () => handlers.restart());
  $('menuBtn').addEventListener('click', () => handlers.toMenu());
  $('againBtn').addEventListener('click', () => handlers.restart());
  $('endMenuBtn').addEventListener('click', () => handlers.toMenu());
  $('optSfx').addEventListener('change', () => handlers.toggleAudio('sfx'));
  $('optMusic').addEventListener('change', () => handlers.toggleAudio('music'));

  function show(screen) {
    for (const id of ['menu', 'pause', 'end']) $(id).hidden = id !== screen;
    $('hud').hidden = screen === 'menu';
    if (screen === 'menu') renderDiff();
  }

  function showEnd(g) {
    const won = g.state === 'won';
    const stars = g.stars();
    saveBest(g.difficulty, { stars, wave: g.waveIndex + 1 });
    hint('');
    $('endTitle').textContent = won ? '섬을 지켜 냈어요!' : '수정이 부서졌어요';
    $('endStars').innerHTML = [0, 1, 2].map((i) => `<span class="ic ${i < stars ? 'on' : ''}">${ICONS.star}</span>`).join('');
    $('endStars').hidden = !won;
    $('endMsg').textContent = won
      ? (stars === 3 ? '완벽한 방어! 수정에 흠집 하나 없어요.' : '승리! 생명을 더 지키면 별을 더 받을 수 있어요.')
      : `웨이브 ${g.waveIndex + 1}에서 무너졌어요. 포탑 조합과 위치를 바꿔 다시 도전해 보세요.`;
    const min = Math.floor(g.time / 60), sec = Math.floor(g.time % 60);
    $('endStats').innerHTML = [
      ['난이도', DIFFICULTIES[g.difficulty].label], [won ? '막아 낸 웨이브' : '도달한 웨이브', `${g.waveIndex + 1}/${g.totalWaves}`],
      ['남은 생명', `${g.lives}/${g.maxLives}`], ['처치', g.kills],
      ['번 골드', g.goldEarned.toLocaleString('ko-KR')], ['게임 시간', `${min}분 ${String(sec).padStart(2, '0')}초`],
    ].map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
    show('end');
  }

  return {
    attach(g) {
      game = g; selected = null; placing = null; panelKey = ''; shownDraft = null; peeking = false;
      Object.keys(cache).forEach((k) => delete cache[k]);
      $('panel').hidden = true; $('draft').hidden = true; $('draftBack').hidden = true; $('mods').innerHTML = ''; hint('');
    },
    setPossess(on, help) {
      document.body.classList.toggle('possessing', on);
      $('possessUi').hidden = !on;
      if (help) $('pzHelp').textContent = help;
    },
    setRotate(show) { $('rotBtn').hidden = !show; },
    update, handleEvents, toast, hint, show, showEnd,
    setSelected(t) { selected = t; panelKey = ''; renderPanel(); },
    setPlacing(p) { placing = p; },
    draftOpen: () => !$('draft').hidden,
    setSpeed(s) { setText('speedText', `${s}×`); },
    setSound(on) { $('soundBtn').innerHTML = `<span class="ic">${on ? ICONS.sound : ICONS.mute}</span>`; $('soundBtn').classList.toggle('off', !on); },
    setAudioOptions(o) { $('optSfx').checked = o.sfx; $('optMusic').checked = o.music; },
    setPaused(p) { $('pauseBtn').classList.toggle('off', p); },
  };
}
