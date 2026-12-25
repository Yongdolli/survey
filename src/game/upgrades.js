// Tower upgrades: two paths of four tiers per tower.
// One path can go all the way to tier 4 while the other stops at tier 2.
// Each tier changes the tower's stats with `fx`; tiers apply in order, path A first.
import { TOWERS } from './data.js';

export const MAX_TIER = 4;
export const CROSS_CAP = 2; // once one path passes this tier, the other path stops here

export const UPGRADES = {
  arrow: {
    a: { name: '정밀', tiers: [
      { name: '긴 활대', cost: 45, desc: '사거리 +1.3', fx: (s) => { s.range += 1.3; } },
      { name: '강철 화살촉', cost: 95, desc: '피해 +9, 갑옷 관통', fx: (s) => { s.dmg += 9; s.pierce = true; } },
      { name: '저격 석궁', cost: 270, desc: '한 발 피해 5배, 아주 먼 사거리. 대신 느리게 쏴요', fx: (s) => { s.dmg *= 5; s.range += 4; s.rate *= 0.5; } },
      { name: '천공의 눈', cost: 1150, desc: '피해 2.6배, 보스와 정예에게 2배 피해, 맞은 적이 0.4초 기절', fx: (s) => { s.dmg *= 2.6; s.rate *= 1.4; s.range += 2; s.bossMul = 2; s.stun = 0.4; } },
    ] },
    b: { name: '연사', tiers: [
      { name: '빠른 장전', cost: 50, desc: '공격 속도 +30%', fx: (s) => { s.rate *= 1.3; } },
      { name: '쌍발 화살', cost: 110, desc: '두 적에게 동시에 쏴요', fx: (s) => { s.multi = 2; } },
      { name: '연발 석궁', cost: 250, desc: '공격 속도 2.2배, 피해 +6', fx: (s) => { s.rate *= 2.2; s.dmg += 6; } },
      { name: '화살 폭풍', cost: 980, desc: '다섯 적에게 동시에, 더 빠르고 세게', fx: (s) => { s.multi = 5; s.rate *= 1.4; s.dmg *= 1.6; } },
    ] },
  },
  cannon: {
    a: { name: '화력', tiers: [
      { name: '화약 증량', cost: 60, desc: '피해 +12, 폭발 범위 +0.3', fx: (s) => { s.dmg += 12; s.splash += 0.3; } },
      { name: '중포탄', cost: 125, desc: '피해 1.5배, 사거리 +1', fx: (s) => { s.dmg *= 1.5; s.range += 1; } },
      { name: '공성포', cost: 330, desc: '피해 2.6배, 폭발 범위와 사거리 크게 증가', fx: (s) => { s.dmg *= 2.6; s.splash += 1.2; s.range += 2.2; s.rate *= 0.8; } },
      { name: '천둥 포격', cost: 1300, desc: '피해 2.5배, 맞은 적이 0.8초 기절 (보스는 짧게)', fx: (s) => { s.dmg *= 2.5; s.splash += 1; s.stun = 0.8; } },
    ] },
    b: { name: '산탄', tiers: [
      { name: '빠른 포신', cost: 60, desc: '공격 속도 +25%', fx: (s) => { s.rate *= 1.25; } },
      { name: '파편탄', cost: 135, desc: '터질 때 작은 폭탄 두 개를 흩뿌려요', fx: (s) => { s.cluster = 2; } },
      { name: '집속포', cost: 310, desc: '작은 폭탄 네 개, 피해 1.4배', fx: (s) => { s.cluster = 4; s.dmg *= 1.4; s.rate *= 1.15; } },
      { name: '융단 폭격', cost: 1200, desc: '작은 폭탄 여덟 개, 맞은 적이 불타요', fx: (s) => { s.cluster = 8; s.dmg *= 1.6; s.rate *= 1.2; s.burn = true; } },
    ] },
  },
  frost: {
    a: { name: '빙결', tiers: [
      { name: '시린 바람', cost: 50, desc: '감속 +8%p, 감속 시간 +0.4초', fx: (s) => { s.slow += 0.08; s.slowTime += 0.4; } },
      { name: '냉기 심화', cost: 110, desc: '피해 +7, 감속 +5%p', fx: (s) => { s.dmg += 7; s.slow += 0.05; } },
      { name: '빙결탑', cost: 290, desc: '맞은 적이 25% 확률로 꽁꽁 얼어요', fx: (s) => { s.freeze = 0.25; s.dmg *= 1.6; s.range += 0.8; } },
      { name: '절대 영도', cost: 1050, desc: '얼 확률 50%, 언 적은 모든 피해를 50% 더 받아요', fx: (s) => { s.freeze = 0.5; s.dmg *= 2; s.brittle = true; } },
    ] },
    b: { name: '한파', tiers: [
      { name: '넓은 냉기', cost: 50, desc: '사거리 +0.9', fx: (s) => { s.range += 0.9; } },
      { name: '얼음 가시', cost: 100, desc: '피해 +8', fx: (s) => { s.dmg += 8; } },
      { name: '눈보라탑', cost: 290, desc: '훨씬 넓은 범위, 피해 1.8배', fx: (s) => { s.range += 2.4; s.dmg *= 1.8; s.rate *= 1.2; } },
      { name: '빙하기', cost: 1100, desc: '범위 안의 적이 모든 피해를 25% 더 받아요', fx: (s) => { s.range += 1.5; s.dmg *= 1.8; s.chill = true; } },
    ] },
  },
  arcane: {
    a: { name: '폭풍', tiers: [
      { name: '전도체', cost: 70, desc: '번개가 한 번 더 튕겨요', fx: (s) => { s.chains += 1; } },
      { name: '고압 전류', cost: 150, desc: '피해 1.35배', fx: (s) => { s.dmg *= 1.35; } },
      { name: '폭풍탑', cost: 350, desc: '번개가 다섯 번 더 튕겨요', fx: (s) => { s.chains += 5; s.dmg *= 1.25; s.range += 1; } },
      { name: '뇌신', cost: 1350, desc: '여섯 번 더 튕기고, 튕겨도 약해지지 않아요', fx: (s) => { s.chains += 6; s.dmg *= 1.7; s.noDecay = true; } },
    ] },
    b: { name: '집중', tiers: [
      { name: '초점 렌즈', cost: 70, desc: '사거리 +0.8', fx: (s) => { s.range += 0.8; } },
      { name: '빠른 충전', cost: 150, desc: '공격 속도 +30%', fx: (s) => { s.rate *= 1.3; } },
      { name: '집중탑', cost: 350, desc: '한 적만 노리는 광선. 계속 맞히면 피해가 최대 3배', fx: (s) => { s.chains = 0; s.ramp = 6; s.dmg *= 2.2; s.rate *= 1.3; } },
      { name: '태양 광선', cost: 1350, desc: '광선 피해 2배, 최대 4.5배까지 쌓여요', fx: (s) => { s.ramp = 10; s.dmg *= 2; } },
    ] },
  },
  mortar: {
    a: { name: '거암', tiers: [
      { name: '긴 지렛대', cost: 70, desc: '사거리 +3', fx: (s) => { s.range += 3; } },
      { name: '무거운 바위', cost: 150, desc: '피해 1.5배, 폭발 범위 +0.4', fx: (s) => { s.dmg *= 1.5; s.splash += 0.4; } },
      { name: '산사태', cost: 380, desc: '피해 2배. 떨어진 자리에 돌무더기가 남아 4초 동안 적을 45% 늦춰요', fx: (s) => { s.dmg *= 2; s.splash += 0.8; s.rubble = 4; } },
      { name: '하늘 무너짐', cost: 1400, desc: '피해 2.6배, 맞은 적이 1초 기절, 돌무더기가 6초', fx: (s) => { s.dmg *= 2.6; s.splash += 0.8; s.stun = 1; s.rubble = 6; } },
    ] },
    b: { name: '화염', tiers: [
      { name: '기름칠한 축', cost: 70, desc: '공격 속도 +25%', fx: (s) => { s.rate *= 1.25; } },
      { name: '불 항아리', cost: 160, desc: '떨어진 자리가 3초 동안 불타요', fx: (s) => { s.lava = 0.3; s.lavaT = 3; } },
      { name: '용암탄', cost: 390, desc: '불길이 두 배 뜨거워지고 5초 동안 타요', fx: (s) => { s.lava = 0.6; s.lavaT = 5; s.dmg *= 1.35; s.rate *= 1.2; } },
      { name: '화산 폭발', cost: 1450, desc: '불덩이 넷을 흩뿌리고 불길이 훨씬 뜨거워져요', fx: (s) => { s.lava = 0.9; s.dmg *= 1.8; s.rate *= 1.2; s.cluster = 4; s.splash += 0.5; } },
    ] },
  },
  beacon: {
    a: { name: '격려', tiers: [
      { name: '높은 등불', cost: 60, desc: '범위 +1', fx: (s) => { s.range += 1; } },
      { name: '용기의 빛', cost: 130, desc: '주변 포탑 피해 +10%', fx: (s) => { s.dmgAura = 0.1; } },
      { name: '전쟁의 횃불', cost: 360, desc: '주변 포탑 공격 속도 +22%, 피해 +20%', fx: (s) => { s.rateAura = 0.22; s.dmgAura = 0.2; s.range += 0.6; } },
      { name: '하늘의 불꽃', cost: 1300, desc: '공격 속도 +35%, 피해 +35%. 주변 포탑이 고장 나지 않아요', fx: (s) => { s.rateAura = 0.35; s.dmgAura = 0.35; s.ward = true; s.range += 0.8; } },
    ] },
    b: { name: '번영', tiers: [
      { name: '헌금함', cost: 80, desc: '라운드를 막을 때마다 골드 +18', fx: (s) => { s.income = 18; } },
      { name: '시장 거리', cost: 150, desc: '라운드마다 골드 +40', fx: (s) => { s.income = 40; } },
      { name: '황금 등대', cost: 420, desc: '라운드마다 +95, 범위 안에서 쓰러진 적의 골드 +20%', fx: (s) => { s.income = 95; s.goldAura = 0.2; } },
      { name: '하늘 금고', cost: 1250, desc: '라운드마다 +260, 범위 안 처치 골드 +45%', fx: (s) => { s.income = 260; s.goldAura = 0.45; s.range += 1; } },
    ] },
  },
};

// Base stats, then every tier bought so far.
export function towerStats(type, pa = 0, pb = 0) {
  const s = { ...TOWERS[type].levels[0] };
  delete s.cost;
  s.dmg = s.dmg || 0;
  s.chains = s.chains ?? 0;
  s.splash = s.splash ?? 0;
  s.slow = s.slow ?? 0;
  s.slowTime = s.slowTime ?? 0;
  const U = UPGRADES[type];
  for (let i = 0; i < pa; i++) U.a.tiers[i].fx(s);
  for (let i = 0; i < pb; i++) U.b.tiers[i].fx(s);
  s.slow = Math.min(0.8, s.slow);
  s.dmg = Math.round(s.dmg * 10) / 10;
  return s;
}

export function nextTier(type, path, pa, pb) {
  const cur = path === 'a' ? pa : pb, other = path === 'a' ? pb : pa;
  if (cur >= MAX_TIER) return { blocked: 'max' };
  if (cur + 1 > CROSS_CAP && other > CROSS_CAP) return { blocked: 'cross' };
  return { tier: UPGRADES[type][path].tiers[cur], n: cur + 1 };
}

// The look of a tower: three model levels, a branch for the top one, and a crown at tier 4.
export function towerLook(pa, pb) {
  const main = pb > pa ? 'b' : 'a';
  const top = Math.max(pa, pb);
  const level = top >= 3 ? 2 : pa + pb >= 2 ? 1 : 0;
  return { level, branch: level === 2 ? main : null, ultimate: top >= 4 };
}
