// The DOM side: HUD bars, cards, shop, pause, results, home screen.
import { ALL, RARITY, fusionParts } from '../game/skills.js';
import { CHAPTERS, ROOMS_PER_CHAPTER, ROOM_TYPES, HEROES, TALENTS } from '../game/data.js';
import { icon, GLYPH } from './icons.js';

const $ = (id) => document.getElementById(id);
const coin = '<span class="g-ico"></span>';
const rarColor = (sk) => RARITY[sk.rarity].color;

export function createHud() {
  const el = {
    hud: $('hud'), lv: $('lv'), hpFill: $('hpFill'), hpLag: $('hpLag'), hpText: $('hpText'), xpFill: $('xpFill'), gold: $('gold'),
    stageName: $('stageName'), rooms: $('rooms'), boss: $('boss'), bossName: $('bossName'), bossTitle: $('bossTitle'), bossFill: $('bossFill'), bossLag: $('bossLag'), bossPhase: $('bossPhase'),
    combo: $('combo'), toast: $('toast'), dash: $('dashBtn'), ult: $('ultBtn'), ultRing: $('ultRing'), dashRing: $('dashRing'), pips: $('pips'), hint: $('hint'), vignette: $('vignette'), labels: $('labels'), skillbar: $('skillbar'),
  };
  $('pauseBtn').innerHTML = GLYPH.pause;
  el.dash.querySelector('.dicon').innerHTML = GLYPH.dash;
  el.ult.querySelector('.uicon').innerHTML = GLYPH.ult;
  let ultReady = false;
  let hpLag = 1, bossLag = 1, lastRoomKey = '', lastPips = -1, lastCombo = 0, vignT = 0, lastSkills = '';
  const doorEls = new Map();

  function roomDots(g) {
    const key = g.chapter + ':' + g.room;
    if (key === lastRoomKey) return;
    lastRoomKey = key;
    el.stageName.textContent = `${CHAPTERS[g.chapter].name} ${g.chapter + 1}-${g.room + 1}`;
    let h = '';
    for (let i = 0; i < ROOMS_PER_CHAPTER; i++) {
      const cls = [i < g.room ? 'done' : i === g.room ? 'now' : '', i === 4 ? 'elite' : '', i === 9 ? 'boss' : ''].join(' ');
      h += `<i class="${cls}"></i>`;
    }
    el.rooms.innerHTML = h;
  }

  function skillbar(g) {
    const key = Object.entries(g.owned).map(([k, v]) => k + v).join();
    if (key === lastSkills) return;
    const prev = lastSkills;
    lastSkills = key;
    el.skillbar.innerHTML = Object.entries(g.owned).filter(([id]) => id !== 'heal').map(([id, n]) => {
      const sk = ALL[id];
      const fresh = !prev.includes(id + n);
      return `<div class="sk${fresh ? ' new' : ''}" style="--c:${rarColor(sk)}" title="${sk.name}">${icon(sk.kind, 20)}${n > 1 ? `<b>${n}</b>` : ''}</div>`;
    }).join('');
  }

  function update(g, dt, view) {
    const p = g.p, s = g.s;
    const hp = Math.max(0, p.hp / s.maxHp);
    hpLag += (hp - hpLag) * Math.min(1, dt * (hpLag > hp ? 2.5 : 20));
    el.hpFill.style.transform = `scaleX(${hp})`;
    el.hpLag.style.transform = `scaleX(${hpLag})`;
    el.hpText.textContent = `${Math.ceil(p.hp)}`;
    el.xpFill.style.transform = `scaleX(${Math.min(1, g.xp / g.xpNext)})`;
    el.lv.textContent = g.level;
    el.gold.textContent = Math.floor(g.gold);
    // ultimate gauge
    el.ult.style.setProperty('--uc', g.hero.color);
    el.ultRing.style.strokeDashoffset = String(289 * (1 - p.ult));
    const ready = p.ult >= 1;
    if (ready !== ultReady) { ultReady = ready; el.ult.classList.toggle('ready', ready); if (ready) api.onUltReady?.(); }
    roomDots(g);
    skillbar(g);
    // boss bar
    const b = g.boss && !g.boss.dead ? g.boss : null;
    el.boss.classList.toggle('hidden', !b || b.spawnT > 1);
    if (b) {
      el.bossName.textContent = b.def.name;
      el.bossTitle.textContent = b.def.title;
      const k = Math.max(0, b.hp / b.maxHp);
      bossLag += (k - bossLag) * Math.min(1, dt * (bossLag > k ? 2 : 20));
      el.bossFill.style.transform = `scaleX(${k})`;
      el.bossLag.style.transform = `scaleX(${bossLag})`;
      el.bossPhase.style.display = b.def.phase2 && b.phase === 1 ? '' : 'none';
    } else bossLag = 1;
    // dash button
    const full = p.charges >= s.dashMax;
    const frac = full ? 1 : p.chargeT / s.dashRecharge;
    el.dashRing.style.strokeDashoffset = String(289 * (1 - frac));
    el.dash.classList.toggle('empty', p.charges <= 0);
    if (lastPips !== p.charges * 10 + s.dashMax) {
      lastPips = p.charges * 10 + s.dashMax;
      el.pips.innerHTML = Array.from({ length: s.dashMax }, (_, i) => `<i class="${i < p.charges ? 'on' : ''}"></i>`).join('');
    }
    // combo
    if (g.combo >= 3) {
      if (g.combo !== lastCombo) {
        el.combo.innerHTML = `<b>${g.combo}</b><span>COMBO</span>`;
        el.combo.classList.remove('bump'); void el.combo.offsetWidth; el.combo.classList.add('bump');
      }
      el.combo.classList.add('on');
    } else el.combo.classList.remove('on');
    lastCombo = g.combo;
    // low health pulse
    if (vignT > 0) vignT -= dt;
    else el.vignette.className = hp < 0.3 && g.state === 'play' ? 'low' : '';
    // door labels
    const labels = view.doorLabels();
    const seen = new Set();
    for (const L of labels) {
      seen.add(L.kind + L.x);
      let d = doorEls.get(L.kind);
      if (!d) {
        d = document.createElement('div');
        d.className = 'door-label';
        const T = ROOM_TYPES[L.kind];
        d.style.setProperty('--c', T.color);
        d.innerHTML = `${T.name}<small>${T.desc}</small>`;
        el.labels.appendChild(d);
        doorEls.set(L.kind, d);
      }
      d.style.transform = `translate(${L.x.toFixed(0)}px, ${Math.max(L.y, 132).toFixed(0)}px) translate(-50%, -100%)`;
      d.style.left = '0'; d.style.top = '0';
    }
    for (const [k, d] of doorEls) if (!labels.some((L) => L.kind === k)) { d.remove(); doorEls.delete(k); }
  }

  function flash(kind, t = 0.15) {
    el.vignette.className = kind;
    vignT = t;
  }

  let toastTimer = 0;
  function toast(text, sub = '', cls = '', color = '') {
    el.toast.className = 'toast';
    el.toast.style.setProperty('--tc', color || '');
    if (!color) el.toast.style.removeProperty('--tc');
    el.toast.innerHTML = text + (sub ? `<small>${sub}</small>` : '');
    void el.toast.offsetWidth;
    el.toast.className = 'toast show ' + cls;
  }

  let hintTimer = null;
  function hint(html, ms = 3500) {
    el.hint.innerHTML = html;
    el.hint.classList.add('on');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => el.hint.classList.remove('on'), ms);
  }

  function reset() {
    hpLag = 1; bossLag = 1; lastRoomKey = ''; lastPips = -1; lastSkills = ''; ultReady = false; el.ult.classList.remove('ready');
    el.skillbar.innerHTML = '';
    for (const [, d] of doorEls) d.remove();
    doorEls.clear();
    el.combo.classList.remove('on');
  }

  const api = { el, update, toast, flash, hint, reset, show(on) { el.hud.classList.toggle('hidden', !on); } };
  return api;
}

// ---------------------------------------------------------- card picking
export function showCards({ title, sub, cards, owned, rerolls, onPick, onReroll }) {
  $('cardsTitle').textContent = title;
  $('cardsSub').textContent = sub;
  const row = $('cardrow');
  row.innerHTML = cards.map((sk, i) => {
    const n = owned[sk.id] || 0;
    const pips = sk.max > 1 && sk.max < 10 ? `<div class="lvl">${Array.from({ length: sk.max }, (_, k) => `<i class="${k < n ? 'on' : k === n ? 'next' : ''}"></i>`).join('')}</div>` : '';
    return `<button class="card ${sk.rarity === 'fusion' ? 'fusion' : ''}" style="--c:${rarColor(sk)}; animation-delay:${i * 0.08}s" data-i="${i}">
      <span class="key">${i + 1}</span>
      <div class="ic">${icon(sk.kind, 54)}</div>
      <div class="txt"><span class="rar">${RARITY[sk.rarity].name}</span><h4>${sk.name}</h4><p>${sk.desc}</p>${sk.needs ? `<div class="parts">${fusionParts(sk)}</div>` : ''}</div>
      ${pips}
    </button>`;
  }).join('');
  const rb = $('rerollBtn');
  rb.classList.toggle('hidden', !(rerolls > 0));
  $('rerollN').textContent = rerolls > 0 ? `(${rerolls})` : '';
  rb.onclick = () => onReroll?.();
  // ignore taps for a moment so a dodge-tap does not pick a card by accident
  const openedAt = performance.now();
  row.querySelectorAll('.card').forEach((b) => {
    b.onclick = () => { if (performance.now() - openedAt > 350) onPick(cards[+b.dataset.i]); };
  });
  $('cards').classList.remove('hidden');
}
export function hideCards() { $('cards').classList.add('hidden'); }

// ---------------------------------------------------------- shop
export function showShop(g, onBuy, onClose) {
  const shop = g.props.find((q) => q.type === 'shop');
  const render = () => {
    $('shopGold').textContent = Math.floor(g.gold);
    $('shoprow').innerHTML = shop.stock.map((it, i) => {
      const sk = it.id === 'heal' ? { name: '회복 물약', desc: '체력을 40% 회복해요', kind: 'heal', rarity: 'common' } : ALL[it.id];
      const c = it.id === 'heal' ? '#4fe0a0' : rarColor(sk);
      return `<div class="shopitem ${it.sold ? 'sold' : ''}" style="--c:${c}">
        <div class="ic">${icon(sk.kind, 38)}</div><h4>${sk.name}</h4><p>${sk.desc}</p>
        <button data-i="${i}" ${it.sold || g.gold < it.price ? 'disabled' : ''}>${it.sold ? '팔림' : `${coin}${it.price}`}</button>
      </div>`;
    }).join('');
    $('shoprow').querySelectorAll('button').forEach((b) => { b.onclick = () => { onBuy(+b.dataset.i); render(); }; });
  };
  render();
  $('shopClose').onclick = onClose;
  $('shop').classList.remove('hidden');
}
export function hideShop() { $('shop').classList.add('hidden'); }

// ---------------------------------------------------------- lists of owned skills
export function ownedHtml(owned) {
  const list = Object.entries(owned).filter(([id]) => id !== 'heal');
  if (!list.length) return '<div class="empty">아직 고른 스킬이 없어요</div>';
  return list.map(([id, n]) => {
    const sk = ALL[id];
    return `<div class="sk" style="--c:${rarColor(sk)}"><span>${icon(sk.kind, 20)}</span>${sk.name}${n > 1 ? ` <em>×${n}</em>` : ''}</div>`;
  }).join('');
}

export function statsHtml(rows) {
  return rows.map(([v, k]) => `<div><b>${v}</b><small>${k}</small></div>`).join('');
}

// ---------------------------------------------------------- home
export function renderHeroes(meta, preview, onSelect) {
  const max = { hp: 700, speed: 4.5 };
  $('heroes').innerHTML = HEROES.map((h) => {
    const owned = meta.heroes.includes(h.id);
    return `<button class="hero ${preview === h.id ? 'sel' : ''} ${owned ? '' : 'locked'}" style="--c:${h.color}" data-id="${h.id}" aria-pressed="${preview === h.id}">
      <h3>${h.name}</h3><div class="role">${h.role}</div>${owned ? '' : `<span class="lock">${GLYPH.lock}</span>`}
    </button>`;
  }).join('');
  $('heroes').querySelectorAll('.hero').forEach((b) => { b.onclick = () => onSelect(b.dataset.id); });
  const h = HEROES.find((q) => q.id === preview);
  const owned = meta.heroes.includes(h.id);
  const dps = h.base.atk * h.base.aps;
  const info = $('heroInfo');
  info.style.setProperty('--c', h.color);
  info.innerHTML = `<div class="hn"><h2>${h.name}</h2><span class="role">${h.role}</span></div>
    <p>${h.desc}</p>
    <div class="st">
      <span>체력</span><i style="--v:${(h.base.hp / max.hp) * 100}%"></i><em>${h.base.hp}</em>
      <span>화력</span><i style="--v:${Math.min(100, (dps / 120) * 100)}%"></i><em>${Math.round(dps)}</em>
      <span>속도</span><i style="--v:${(h.base.speed / max.speed) * 100}%"></i><em>${h.base.speed.toFixed(1)}</em>
    </div>
    <div class="ultline"><b><small>필살기</small>${h.ult.name}</b>${h.ult.desc}</div>
    ${owned ? '' : `<div class="buyrow">${GLYPH.lock}<span>${meta.coins < h.cost ? `코인이 ${h.cost - meta.coins}개 더 필요해요` : '아래 버튼으로 데려올 수 있어요'}</span></div>`}`;
  info.classList.remove('hero-info'); void info.offsetWidth; info.classList.add('hero-info');
  const start = $('startBtn');
  start.disabled = !owned && meta.coins < h.cost;
  start.innerHTML = owned ? '출발' : `${coin}${h.cost} 데려오기`;
  start.dataset.buy = owned ? '' : h.id;
}

export function renderTalents(meta, onBuy) {
  $('talentCoins').textContent = meta.coins;
  $('talentrow').innerHTML = TALENTS.map((t) => {
    const lv = meta.talents[t.id] || 0;
    const maxed = lv >= t.max;
    const cost = t.cost(lv);
    return `<div class="talent"><div class="tx"><h4>${t.name}</h4><p>${t.desc}</p>
      <div class="lvl">${Array.from({ length: t.max }, (_, k) => `<i class="${k < lv ? 'on' : ''}"></i>`).join('')}</div></div>
      <button data-id="${t.id}" ${maxed || meta.coins < cost ? 'disabled' : ''}>${maxed ? '최대' : `${coin}${cost}`}</button></div>`;
  }).join('');
  $('talentrow').querySelectorAll('button').forEach((b) => { b.onclick = () => onBuy(b.dataset.id); });
}
