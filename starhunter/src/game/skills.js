// Skills you pick on level-up, and the fusions two of them unlock together.
// Each skill changes the player's stats object (see newStats in sim.js).

export const ELEMENTS = {
  fire: { name: '화염', color: '#ff7a2f' },
  ice: { name: '얼음', color: '#6fd8ff' },
  bolt: { name: '번개', color: '#ffe14a' },
  poison: { name: '독', color: '#8de04a' },
};

export const RARITY = {
  common: { name: '일반', weight: 60, color: '#9fb4cc' },
  rare: { name: '희귀', weight: 30, color: '#4fa8ff' },
  epic: { name: '영웅', weight: 10, color: '#b46bff' },
  fusion: { name: '융합', weight: 0, color: '#ffb52e' },
};

// kind decides the icon shape on the card
export const SKILLS = [
  // --- how arrows fly
  { id: 'multishot', name: '연속 사격', rarity: 'epic', max: 3, kind: 'multi', desc: '한 번 멈출 때마다 화살을 한 차례 더 쏴요. 화살 피해 -10%', apply: (s) => { s.multishot++; s.atkMul *= 0.9; } },
  { id: 'front', name: '정면 화살', rarity: 'rare', max: 3, kind: 'front', desc: '나란히 나가는 화살 +1', apply: (s) => { s.front++; s.atkMul *= 0.95; } },
  { id: 'diag', name: '부채 화살', rarity: 'rare', max: 3, kind: 'diag', desc: '양옆 비스듬히 화살 +1쌍', apply: (s) => { s.diag++; } },
  { id: 'side', name: '측면 화살', rarity: 'common', max: 2, kind: 'side', desc: '왼쪽과 오른쪽으로도 화살을 쏴요', apply: (s) => { s.side++; } },
  { id: 'back', name: '후방 화살', rarity: 'common', max: 2, kind: 'back', desc: '뒤로도 화살을 쏴요', apply: (s) => { s.back++; } },
  { id: 'pierce', name: '관통', rarity: 'rare', max: 3, kind: 'pierce', desc: '화살이 적을 한 명 더 꿰뚫어요', apply: (s) => { s.pierce++; } },
  { id: 'bounce', name: '벽 튕김', rarity: 'rare', max: 3, kind: 'bounce', desc: '화살이 벽과 바위에 두 번 더 튕겨요', apply: (s) => { s.wallBounce += 2; } },
  { id: 'ricochet', name: '도탄', rarity: 'epic', max: 3, kind: 'ricochet', desc: '맞힌 화살이 가까운 적에게 한 번 더 튀어요', apply: (s) => { s.ricochet++; } },
  { id: 'giant', name: '거대 화살', rarity: 'common', max: 2, kind: 'giant', desc: '화살이 커지고 적을 더 멀리 밀쳐요. 피해 +10%', apply: (s) => { s.arrowSize += 0.4; s.knock += 0.6; s.atkMul *= 1.1; } },
  { id: 'runshot', name: '달리며 쏘기', rarity: 'epic', max: 1, kind: 'run', desc: '움직이는 동안에도 느린 속도로 쏴요', apply: (s) => { s.runShot = 0.45; } },
  // --- raw power
  { id: 'atk', name: '날카로운 촉', rarity: 'common', max: 5, kind: 'atk', desc: '공격력 +20%', apply: (s) => { s.atkMul *= 1.2; } },
  { id: 'aps', name: '속사', rarity: 'common', max: 5, kind: 'aps', desc: '공격 속도 +18%', apply: (s) => { s.aps *= 1.18; } },
  { id: 'crit', name: '약점 포착', rarity: 'common', max: 4, kind: 'crit', desc: '치명타 확률 +10%, 치명타 피해 +30%', apply: (s) => { s.crit += 0.1; s.critMul += 0.3; } },
  { id: 'head', name: '급소 사격', rarity: 'epic', max: 1, kind: 'head', desc: '보스와 정예가 아닌 적을 5% 확률로 한 방에 쓰러뜨려요', apply: (s) => { s.headshot = 0.05; } },
  { id: 'rage', name: '궁지의 분노', rarity: 'rare', max: 1, kind: 'rage', desc: '체력이 낮을수록 피해가 최대 +70%', apply: (s) => { s.rage = 0.7; } },
  // --- elements
  { id: 'fire', name: '불꽃 화살', rarity: 'rare', max: 2, kind: 'fire', elem: 'fire', desc: '맞은 적이 3초 동안 불타요', apply: (s) => { s.el.fire++; } },
  { id: 'ice', name: '서리 화살', rarity: 'rare', max: 2, kind: 'ice', elem: 'ice', desc: '맞은 적이 느려지고, 쌓이면 꽁꽁 얼어요', apply: (s) => { s.el.ice++; } },
  { id: 'bolt', name: '번개 화살', rarity: 'rare', max: 2, kind: 'bolt', elem: 'bolt', desc: '맞힐 때마다 번개가 근처 적에게 튀어요', apply: (s) => { s.el.bolt++; } },
  { id: 'poison', name: '독 화살', rarity: 'rare', max: 2, kind: 'poison', elem: 'poison', desc: '독이 겹겹이 쌓이며 계속 피해를 줘요', apply: (s) => { s.el.poison++; } },
  // --- helpers
  { id: 'blades', name: '별 칼날', rarity: 'rare', max: 3, kind: 'blades', desc: '몸 주위를 도는 칼날 +2. 적 탄환도 막아요', apply: (s) => { s.blades += 2; } },
  { id: 'pet', name: '별 정령', rarity: 'rare', max: 2, kind: 'pet', desc: '나를 따라다니며 대신 쏴 주는 정령', apply: (s) => { s.pets++; } },
  { id: 'meteor', name: '별똥별', rarity: 'epic', max: 2, kind: 'meteor', desc: '몇 초마다 적에게 별똥별이 떨어져요', apply: (s) => { s.meteor++; } },
  { id: 'trail', name: '불꽃 질주', rarity: 'common', max: 1, kind: 'trail', desc: '구르면 지나간 자리에 불길이 남아요', apply: (s) => { s.dashTrail = 1; } },
  // --- survival
  { id: 'hp', name: '튼튼한 몸', rarity: 'common', max: 5, kind: 'hp', desc: '최대 체력 +25%, 그만큼 회복', apply: (s, p) => { const add = Math.round(s.maxHp * 0.25); s.maxHp += add; p.hp += add; } },
  { id: 'heal', name: '응급 처치', rarity: 'common', max: 99, kind: 'heal', desc: '체력을 40% 회복해요', apply: (s, p) => { p.hp = Math.min(s.maxHp, p.hp + s.maxHp * 0.4); } },
  { id: 'vamp', name: '흡혈', rarity: 'rare', max: 2, kind: 'vamp', desc: '적을 쓰러뜨릴 때마다 체력 1.5% 회복', apply: (s) => { s.lifesteal += 0.015; } },
  { id: 'shield', name: '수호 방패', rarity: 'rare', max: 1, kind: 'shield', desc: '방마다 첫 번째 공격을 막아요', apply: (s) => { s.shield = 1; } },
  { id: 'dash', name: '질풍', rarity: 'rare', max: 2, kind: 'dash', desc: '구르기 횟수 +1, 충전 속도 +20%', apply: (s) => { s.dashMax++; s.dashRecharge *= 0.8; } },
  { id: 'focus', name: '명경지수', rarity: 'epic', max: 1, kind: 'focus', desc: '집중 사격 피해가 2배가 되고 모든 적을 꿰뚫어요', apply: (s) => { s.focusMul *= 2; s.focusPierce = true; } },
  { id: 'nova', name: '반격의 별', rarity: 'epic', max: 1, kind: 'nova', desc: '완벽 회피에 성공하면 사방으로 화살 12발', apply: (s) => { s.nova = 1; } },
  { id: 'magnet', name: '별 자석', rarity: 'common', max: 2, kind: 'magnet', desc: '경험치 +15%, 줍는 거리 2배', apply: (s) => { s.xpMul *= 1.15; s.magnet *= 2; } },
  // --- smarter shots
  { id: 'homing', name: '유도 화살', rarity: 'rare', max: 1, kind: 'homing', desc: '화살이 가까운 적 쪽으로 휘어 날아가요', apply: (s) => { s.homing = 5; } },
  { id: 'split', name: '분열 화살', rarity: 'epic', max: 1, kind: 'split', desc: '처음 맞힌 화살이 작은 화살 두 개로 갈라져요', apply: (s) => { s.split = 2; } },
  { id: 'execute', name: '처형', rarity: 'rare', max: 1, kind: 'execute', desc: '체력이 25% 아래인 적에게 피해 2배', apply: (s) => { s.execute = 0.25; } },
  { id: 'first', name: '선제 사격', rarity: 'common', max: 2, kind: 'first', desc: '체력이 가득한 적에게 피해 +50%', apply: (s) => { s.firstHit += 0.5; } },
  { id: 'slayer', name: '거인 사냥꾼', rarity: 'rare', max: 2, kind: 'slayer', desc: '정예와 보스에게 피해 +30%', apply: (s) => { s.bigMul *= 1.3; } },
  { id: 'berserk', name: '광전사', rarity: 'rare', max: 1, kind: 'berserk', desc: '공격력 +40%, 대신 받는 피해 +20%', apply: (s) => { s.atkMul *= 1.4; s.taken *= 1.2; } },
  { id: 'combo', name: '연속 처치 달인', rarity: 'rare', max: 1, kind: 'combo', desc: '5 연속 처치마다 공격력 +4% (최대 +48%)', apply: (s) => { s.comboAtk = 0.04; } },
  // --- area and automatic damage
  { id: 'chainboom', name: '연쇄 폭발', rarity: 'rare', max: 2, kind: 'chainboom', desc: '쓰러진 적이 터지며 주변에 피해를 줘요', apply: (s) => { s.deathBoom++; } },
  { id: 'thunder', name: '낙뢰', rarity: 'rare', max: 2, kind: 'thunder', desc: '몇 초마다 적 둘에게 벼락이 떨어져요. 두 번째는 셋에게', apply: (s) => { s.thunder++; } },
  { id: 'frostaura', name: '서리 오라', rarity: 'rare', max: 1, kind: 'frostaura', desc: '가까이 온 적이 모두 느려져요', apply: (s) => { s.frostAura = 2.4; } },
  { id: 'shock', name: '충격파 구르기', rarity: 'rare', max: 1, kind: 'shock', desc: '구르기가 끝날 때 주변 적을 밀치고 피해를 줘요', apply: (s) => { s.dashShock = 1; } },
  // --- survival and economy
  { id: 'armor', name: '단단한 갑옷', rarity: 'common', max: 3, kind: 'armor', desc: '받는 피해 -12%', apply: (s) => { s.taken *= 0.88; } },
  { id: 'thorns', name: '가시 갑옷', rarity: 'rare', max: 1, kind: 'thorns', desc: '맞으면 주변 적에게 공격력 250% 반격', apply: (s) => { s.thorns = 2.5; } },
  { id: 'evade', name: '잔상', rarity: 'common', max: 2, kind: 'evade', desc: '10% 확률로 공격을 완전히 피해요', apply: (s) => { s.evade += 0.1; } },
  { id: 'regen', name: '재생', rarity: 'common', max: 2, kind: 'regen', desc: '방을 정리할 때마다 체력 8% 회복', apply: (s) => { s.regen += 0.08; } },
  { id: 'ultcharge', name: '필살 충전', rarity: 'common', max: 2, kind: 'ultcharge', desc: '필살기가 30% 빨리 차요', apply: (s) => { s.ultRate *= 1.3; } },
  { id: 'greed', name: '황금 손', rarity: 'common', max: 2, kind: 'greed', desc: '골드 +35%', apply: (s) => { s.goldMul *= 1.35; } },
];

// Two skills together unlock a fusion. Fusions are always offered once ready.
export const FUSIONS = [
  { id: 'plasma', name: '플라스마 폭풍', needs: ['fire', 'bolt'], kind: 'plasma', desc: '번개가 불붙이고, 불타는 적에게 닿으면 폭발해요', apply: (s) => { s.fx.plasma = true; } },
  { id: 'supercon', name: '초전도', needs: ['ice', 'bolt'], kind: 'supercon', desc: '느려지거나 언 적에게 번개 피해 2배, 번개가 2번 더 튀어요', apply: (s) => { s.fx.supercon = true; } },
  { id: 'steam', name: '증기 폭발', needs: ['fire', 'ice'], kind: 'steam', desc: '얼어 있는 적에게 불꽃이 닿으면 큰 폭발이 일어나요', apply: (s) => { s.fx.steam = true; } },
  { id: 'plague', name: '역병의 불꽃', needs: ['fire', 'poison'], kind: 'plague', desc: '독에 걸린 적이 쓰러지면 독과 불이 주변으로 번져요', apply: (s) => { s.fx.plague = true; } },
  { id: 'pinball', name: '핀볼', needs: ['bounce', 'ricochet'], kind: 'pinball', desc: '튕길 때마다 화살 피해 +30%, 튕김 +2', apply: (s) => { s.fx.pinball = true; s.wallBounce += 2; } },
  { id: 'storm', name: '칼날 폭풍', needs: ['blades', 'dash'], kind: 'storm', desc: '구르고 나면 2초 동안 칼날이 커지고 빨라져요', apply: (s) => { s.fx.storm = true; } },
  { id: 'starfall', name: '유성우', needs: ['meteor', 'multishot'], kind: 'starfall', desc: '별똥별이 한 번에 세 개씩 떨어져요', apply: (s) => { s.fx.starfall = true; } },
  { id: 'blizzard', name: '눈보라', needs: ['frostaura', 'ice'], kind: 'blizzard', desc: '오라가 넓어지고, 안에 있는 적이 점점 얼어붙어요', apply: (s) => { s.fx.blizzard = true; s.frostAura = 3.2; } },
  { id: 'reaper', name: '사신의 낫', needs: ['execute', 'head'], kind: 'reaper', desc: '처형 기준이 35%로, 처형할 때마다 체력 2% 회복', apply: (s) => { s.fx.reaper = true; s.execute = 0.35; } },
  { id: 'thunderlord', name: '뇌신', needs: ['thunder', 'bolt'], kind: 'thunderlord', desc: '벼락이 두 배로 떨어지고, 맞은 적에서 번개가 튀어요', apply: (s) => { s.fx.thunderlord = true; } },
  { id: 'chainfire', name: '연쇄 화염', needs: ['chainboom', 'fire'], kind: 'chainfire', desc: '폭발이 커지고 터진 자리에 불길이 남아요', apply: (s) => { s.fx.chainfire = true; } },
  { id: 'fortress', name: '철벽', needs: ['thorns', 'armor'], kind: 'fortress', desc: '반격 피해 3배, 맞은 뒤 무적 시간이 길어져요', apply: (s) => { s.fx.fortress = true; s.thorns *= 3; } },
  { id: 'seeker', name: '추적자', needs: ['homing', 'split'], kind: 'seeker', desc: '화살이 세 갈래로 갈라지고, 갈라진 화살도 적을 쫓아가요', apply: (s) => { s.fx.seeker = true; s.split = 3; } },
];

export const ALL = Object.fromEntries([...SKILLS, ...FUSIONS.map((f) => ({ ...f, rarity: 'fusion', max: 1 }))].map((s) => [s.id, s]));

// Three cards for a level-up. A ready fusion takes the first slot.
export function offerCards(rng, owned, { luck = 0, count = 3, minRarity = null } = {}) {
  const out = [];
  const fusion = FUSIONS.find((f) => !owned[f.id] && f.needs.every((n) => owned[n]));
  if (fusion) out.push(ALL[fusion.id]);
  const pool = SKILLS.filter((s) => (owned[s.id] || 0) < s.max);
  const order = ['common', 'rare', 'epic'];
  while (out.length < count && pool.length) {
    let total = 0;
    const w = pool.map((s) => {
      let k = RARITY[s.rarity].weight * (s.rarity === 'common' ? 1 : 1 + luck * 0.25);
      if (minRarity && order.indexOf(s.rarity) < order.indexOf(minRarity)) k = 0;
      if (s.id === 'heal') k *= 0.6;
      if (out.some((o) => o.id === s.id)) k = 0;
      total += k;
      return k;
    });
    if (total <= 0) break;
    let r = rng() * total;
    let pick = 0;
    while (r > w[pick]) { r -= w[pick]; pick++; }
    out.push(pool[pick]);
  }
  return out;
}

// Text for a fusion's two parts, for the card.
export const fusionParts = (f) => f.needs.map((n) => ALL[n].name).join(' + ');
