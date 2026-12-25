// Contents of the constellation, mission and encyclopedia sheets.
import { CARDS, EVOLUTIONS, ENEMIES, TOWERS, TOWER_ORDER, TOWER_UNLOCK } from '../game/data.js';
import { UPGRADES } from '../game/upgrades.js';
import { PERKS, PERK_ORDER, perkNext } from '../game/perks.js';
import { progress, MISSION_REWARD } from '../progress.js';

export function perksHtml(ICONS) {
  const free = progress.starsFree(), all = progress.starsEarned();
  return `<div class="perk-head"><div class="perk-stars"><span class="ic">${ICONS.star}</span><b>${free}</b><small>쓸 수 있는 별 (모은 별 ${all})</small></div>
      <button class="btn small-btn" data-perk-reset ${free === all ? 'disabled' : ''}>모두 되돌리기</button></div>
    <p class="sheet-note">스테이지에서 받은 별로 영구 능력을 열어요. 언제든 되돌려 다시 나눌 수 있어요. 오늘의 도전에는 적용되지 않아요.</p>
    <div class="perk-grid">${PERK_ORDER.map((id) => {
    const P = PERKS[id], lv = progress.perkLevel(id), cost = perkNext(id, lv);
    return `<div class="perk ${lv ? 'on' : ''}"><span class="perk-ic">${ICONS[P.icon]}</span>
        <div class="perk-txt"><b>${P.name}</b><span class="pips">${P.costs.map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span>
          <small>${lv ? P.desc(lv) : P.desc(1)}</small>${lv && cost != null ? `<small class="nx">다음: ${P.desc(lv + 1)}</small>` : ''}</div>
        <button class="btn small-btn ${cost != null && free >= cost ? 'primary' : ''}" data-perk="${id}" ${cost == null || free < cost ? 'disabled' : ''} aria-label="${P.name} 올리기">${cost == null ? '완성' : `<span class="ic">${ICONS.star}</span>${cost}`}</button></div>`;
  }).join('')}</div>`;
}

export function missionsHtml(ICONS) {
  const list = progress.missions();
  const done = list.filter((m) => m.claimed).length;
  return `<p class="sheet-note">매일 자정에 새 임무 셋이 나와요. 판이 끝날 때 진행도가 올라가요.</p>
    <div class="mis-list">${list.map((m) => `<div class="mis ${m.claimed ? 'claimed' : m.count >= m.goal ? 'ready' : ''}">
      <div class="mis-txt"><b>${m.text}</b><div class="mis-bar"><i style="width:${(m.count / m.goal) * 100}%"></i><small>${m.count}/${m.goal}</small></div></div>
      <button class="btn small-btn ${m.count >= m.goal && !m.claimed ? 'primary' : ''}" data-claim="${m.id}" ${m.claimed || m.count < m.goal ? 'disabled' : ''}>
        ${m.claimed ? '받았어요' : `<span class="ic coin">${ICONS.coin}</span>${MISSION_REWARD.coins}<span class="ic gem">${ICONS.gem}</span>${MISSION_REWARD.gems}`}</button></div>`).join('')}</div>
    <div class="mis-all">셋을 모두 받으면 보석 +${MISSION_REWARD.all} <b>${done}/3</b></div>`;
}

const SPEED = (v) => (v >= 3.4 ? '아주 빠름' : v >= 2.5 ? '빠름' : v >= 1.5 ? '보통' : '느림');
export function codexHtml(ICONS, thumbs, tab, cardIcon) {
  const tabs = `<div class="seg codex-tabs"><button data-codex="enemy" class="${tab === 'enemy' ? 'on' : ''}">적</button><button data-codex="tower" class="${tab === 'tower' ? 'on' : ''}">포탑</button><button data-codex="evo" class="${tab === 'evo' ? 'on' : ''}">카드 진화</button></div>`;
  if (tab === 'evo') {
    const part = (id) => `<span class="evo-part"><span class="mi">${cardIcon(id, thumbs)}</span>${CARDS[id].name}</span>`;
    return `${tabs}<p class="sheet-note">한 판에서 짝이 되는 축복 두 장을 모으면 다음 보상에 진화 카드가 나와요.</p><div class="codex">${EVOLUTIONS.map((id) => `<div class="cx evo"><span class="evo-art">${cardIcon(id, thumbs)}</span><div><b>${CARDS[id].name}</b><small>${CARDS[id].desc}</small><div class="evo-from">${CARDS[id].evo.map(part).join('<i>+</i>')}</div></div></div>`).join('')}</div>`;
  }
  if (tab === 'enemy') {
    const seen = progress.state.seen;
    const ids = Object.keys(ENEMIES).filter((id) => id !== 'slimelet').sort((a, b) => !!ENEMIES[a].boss - !!ENEMIES[b].boss);
    const known = ids.filter((id) => id in seen).length;
    return `${tabs}<p class="sheet-note">만난 적 ${known}/${ids.length}</p><div class="codex">${ids.map((id) => {
      const e = ENEMIES[id];
      if (!(id in seen)) return `<div class="cx unknown"><img src="${thumbs.enemy[id] || ''}" alt=""><div><b>???</b><small>아직 만나지 못했어요</small></div></div>`;
      return `<div class="cx ${e.boss ? 'boss' : ''}"><img src="${thumbs.enemy[id] || ''}" alt=""><div><b>${e.name}</b>
        <small>${e.desc || '무리 지어 몰려와요'}</small>
        <div class="cx-tags"><span>체력 ${e.hp}</span><span>${SPEED(e.speed)}</span>${e.armor ? `<span>갑옷 ${Math.round(e.armor * 100)}%</span>` : ''}${e.flying ? '<span class="air">공중</span>' : ''}<span>처치 ${(seen[id] || 0).toLocaleString('ko-KR')}</span></div></div></div>`;
    }).join('')}</div>`;
  }
  const open = progress.openTowers();
  return `${tabs}<div class="codex towers">${TOWER_ORDER.map((id) => {
    const t = TOWERS[id];
    if (!open.includes(id)) return `<div class="cx unknown"><img src="${thumbs.tower[id] || ''}" alt=""><div><b>${t.name}</b><small>스테이지 ${TOWER_UNLOCK[id]}을 깨면 쓸 수 있어요</small></div></div>`;
    const path = (p) => `<div class="cx-path p-${p}"><b>${UPGRADES[id][p].name}</b><ol>${UPGRADES[id][p].tiers.map((x) => `<li><b>${x.name}</b> ${x.desc}</li>`).join('')}</ol></div>`;
    return `<details class="cx tw"><summary><img src="${thumbs.tower[id] || ''}" alt=""><div><b>${t.name}</b><small>${t.desc}</small></div></summary><div class="cx-paths">${path('a')}${path('b')}</div></details>`;
  }).join('')}</div>`;
}
