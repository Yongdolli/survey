// Constellations: permanent upgrades bought with the stars earned on stages.
// Stars are never used up for good: a reset hands every one of them back.
export const PERKS = {
  training: { name: '포탑의 별', desc: (n) => `모든 포탑 피해 +${n * 3}%`, costs: [1, 2, 3, 4, 5], icon: 'tower' },
  hero: { name: '영웅의 별', desc: (n) => `영웅 피해 +${n * 6}%`, costs: [1, 2, 3, 4, 5], icon: 'sword' },
  gold: { name: '황금의 별', desc: (n) => `시작 골드 +${n * 20}`, costs: [1, 1, 2, 2, 3], icon: 'coin' },
  lives: { name: '수호의 별', desc: (n) => `생명 +${n * 2}`, costs: [1, 2, 3], icon: 'heart' },
  meteor: { name: '유성의 별', desc: (n) => `유성 재사용 시간 -${n * 8}%`, costs: [1, 2, 3], icon: 'meteor' },
  ride: { name: '조종의 별', desc: (n) => `탑승 재사용 시간 -${n * 10}%`, costs: [1, 2, 3], icon: 'pilot' },
  sell: { name: '상인의 별', desc: (n) => `포탑을 팔 때 값의 ${70 + n * 6}%를 돌려받아요`, costs: [1, 2, 3], icon: 'bank' },
  reroll: { name: '운명의 별', desc: (n) => `보상 다시 뽑기를 판마다 ${1 + n}번 할 수 있어요`, costs: [2, 4], icon: 'rotate' },
};
export const PERK_ORDER = Object.keys(PERKS);

export function perkSpent(levels = {}) {
  let n = 0;
  for (const id of PERK_ORDER) for (let i = 0; i < Math.min(levels[id] || 0, PERKS[id].costs.length); i++) n += PERKS[id].costs[i];
  return n;
}
export function perkNext(id, level) { return level < PERKS[id].costs.length ? PERKS[id].costs[level] : null; }
