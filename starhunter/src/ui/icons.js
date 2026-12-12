// Small SVG icons for skills, drawn with strokes on a 48x48 grid.
const A = (x1, y1, x2, y2) => {
  const a = Math.atan2(y2 - y1, x2 - x1), h = 7;
  const p1 = [x2 - Math.cos(a - 0.5) * h, y2 - Math.sin(a - 0.5) * h], p2 = [x2 - Math.cos(a + 0.5) * h, y2 - Math.sin(a + 0.5) * h];
  return `<path d="M${x1} ${y1}L${x2} ${y2}M${p1[0].toFixed(1)} ${p1[1].toFixed(1)}L${x2} ${y2}L${p2[0].toFixed(1)} ${p2[1].toFixed(1)}"/>`;
};
const C = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const P = (d) => `<path d="${d}"/>`;
const F = (d, c = 'currentColor') => `<path d="${d}" fill="${c}" stroke="none"/>`;
const star = (cx, cy, r1, r2, n = 5) => {
  let d = '';
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? r2 : r1; d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`; }
  return d + 'Z';
};
const flame = 'M24 6C28 14 36 18 36 28a12 12 0 0 1-24 0c0-6 4-9 6-14 2 4 4 6 6 6-1-5-1-9 0-14Z';
const drop = 'M24 6C30 16 36 22 36 30a12 12 0 0 1-24 0c0-8 6-14 12-24Z';
const bolt = 'M27 4 12 27h10l-3 17 17-25H26l1-15Z';
const flake = 'M24 6v36M8.4 15l31.2 18M8.4 33l31.2-18M24 6l-4 4M24 6l4 4M24 42l-4-4M24 42l4-4';
const heart = 'M24 40 9 25a8.5 8.5 0 0 1 15-9 8.5 8.5 0 0 1 15 9L24 40Z';
const shield = 'M24 5 39 11v11c0 10-7 17-15 21C16 39 9 32 9 22V11L24 5Z';

const ICONS = {
  multi: A(8, 34, 34, 8) + A(14, 40, 40, 14),
  front: A(16, 40, 16, 8) + A(32, 40, 32, 8),
  diag: A(24, 40, 24, 8) + A(24, 40, 8, 14) + A(24, 40, 40, 14),
  side: A(24, 24, 6, 24) + A(24, 24, 42, 24) + C(24, 24, 3),
  back: A(24, 22, 24, 6) + A(24, 26, 24, 42),
  pierce: A(4, 24, 44, 24) + C(18, 24, 6) + C(32, 24, 6),
  bounce: P('M6 40 22 10 38 40') + P('M4 44h40'),
  ricochet: C(12, 34, 5) + C(36, 34, 5) + P('M12 29 24 10 36 29') + A(30, 20, 36, 29),
  giant: A(10, 38, 38, 10) + P('M38 10l-12 2M38 10l-2 12'),
  run: P('M10 30h12M6 36h12M14 24h10') + A(24, 30, 42, 30) + C(32, 14, 4),
  atk: P('M24 4 30 18 24 44 18 18Z'),
  aps: A(6, 16, 42, 16) + A(6, 26, 42, 26) + A(6, 36, 42, 36),
  crit: C(24, 24, 15) + C(24, 24, 7) + P('M24 3v10M24 35v10M3 24h10M35 24h10'),
  head: C(24, 22, 12) + P('M18 20h2M28 20h2M19 30q5-4 10 0') + A(4, 44, 16, 32),
  rage: F(flame, 'none') + P(flame) + P('M18 30l4-4 4 4 4-4'),
  fire: P(flame),
  ice: P(flake),
  bolt: P(bolt),
  poison: P(drop) + C(20, 30, 3) + C(28, 24, 2),
  blades: P(star(24, 24, 8, 3, 4)) + P(star(10, 10, 6, 2, 4)) + P(star(38, 38, 6, 2, 4)) + C(24, 24, 17),
  pet: C(24, 26, 9) + P('M15 24 5 18M33 24l10-6') + C(21, 25, 1) + C(27, 25, 1),
  meteor: C(30, 30, 9) + P('M24 24 6 6M30 21 14 5M21 30 5 14'),
  trail: P(flame) + P('M4 44h40'),
  hp: P(heart) + P('M24 18v12M18 24h12'),
  heal: P(heart) + P('M17 26h4l2-5 3 9 2-4h4'),
  vamp: P(drop) + P('M18 22l3 5 3-5 3 5 3-5'),
  shield: P(shield),
  dash: P('M6 16h14M4 24h18M6 32h14') + A(24, 24, 44, 24),
  focus: C(24, 24, 16) + C(24, 24, 3) + P('M24 2v8M24 38v8M2 24h8M38 24h8'),
  nova: P(star(24, 24, 7, 3, 6)) + A(24, 24, 24, 4) + A(24, 24, 42, 34) + A(24, 24, 6, 34),
  magnet: P('M12 8v16a12 12 0 0 0 24 0V8M12 8h7M29 8h7M19 8v16a5 5 0 0 0 10 0V8'),
  plasma: P(flame) + P('M26 14 20 26h6l-3 10'),
  supercon: P(flake) + P('M28 4 18 22h8l-4 12'),
  steam: P('M12 40c0-6 6-6 6-12s-6-6-6-12M24 40c0-6 6-6 6-12s-6-6-6-12M36 40c0-6 6-6 6-12s-6-6-6-12'),
  plague: P(drop) + P('M18 32c2-4 4-2 6-6 2 4 4 2 6 6'),
  pinball: C(24, 24, 6) + P('M4 4l12 12M44 4 32 16M4 44l12-12M44 44 32 32'),
  storm: P(star(24, 24, 9, 3, 4)) + P('M6 24a18 18 0 0 1 18-18M42 24a18 18 0 0 1-18 18'),
  starfall: P(star(14, 14, 7, 3)) + P(star(34, 18, 6, 2.5)) + P(star(22, 36, 6, 2.5)),
  homing: P('M6 40C10 18 30 30 34 12') + A(30, 20, 36, 8) + C(38, 8, 3),
  split: A(4, 24, 22, 24) + A(22, 24, 42, 10) + A(22, 24, 42, 38),
  execute: P('M10 38 34 14') + P('M28 8c8 0 12 4 12 12l-8-4-4-8Z') + P('M8 40l4 0 0-4'),
  first: P(heart) + P('M30 8l4 8 8 2-6 6 2 8-8-4'),
  slayer: P('M8 40 40 8M30 8h10v10') + C(14, 14, 6) + P('M10 12l8 4'),
  berserk: P('M10 8l6 10M38 8l-6 10') + C(24, 28, 12) + P('M18 26l4 2M30 26l-4 2M18 34q6-4 12 0'),
  combo: P('M8 36l8-8 6 6 8-12 10 10') + P('M34 10h8v8'),
  chainboom: P(star(16, 30, 9, 4, 8)) + P(star(34, 16, 7, 3, 8)) + P('M22 24l6-4'),
  thunder: P('M10 16a8 8 0 0 1 8-8 10 10 0 0 1 18 2 7 7 0 0 1 2 14H12a6 6 0 0 1-2-8Z') + P('M24 26 18 36h8l-4 10'),
  frostaura: C(24, 24, 18) + P('M24 14v20M15 19l18 10M15 29l18-10'),
  shock: C(24, 30, 5) + P('M10 30a14 14 0 0 1 28 0M4 30a20 20 0 0 1 40 0'),
  armor: P(shield) + P('M16 18h16M16 26h16'),
  thorns: P(shield) + P('M24 5V1M39 11l3-3M9 11 6 8M39 22h4M9 22H5M24 43v4'),
  evade: P('M16 10a8 8 0 1 0 0.1 0') + P('M10 24h12M8 32h14M10 40h10') + P('M30 14a6 6 0 1 0 0.1 0'),
  regen: P(heart) + P('M30 34a6 6 0 1 1-2-8M28 22v4h4'),
  ultcharge: P(star(24, 24, 18, 8, 6)) + P('M24 14v10l6 4'),
  greed: C(18, 28, 10) + C(30, 20, 10) + P('M30 14v12M26 18h8'),
  blizzard: P(flake) + C(24, 24, 20),
  reaper: P('M14 44 30 8') + P('M30 8c8 2 12 8 10 16-4-6-9-9-14-10'),
  thunderlord: P(bolt) + C(24, 24, 20),
  chainfire: P(flame) + P(star(36, 12, 7, 3, 8)),
  fortress: P(shield) + P('M16 22l6 6 10-12'),
  seeker: A(4, 24, 18, 24) + P('M18 24C26 24 30 10 40 10M18 24c8 0 12 14 22 14M18 24h22') + C(40, 10, 2) + C(40, 38, 2),
  // equipment
  g_bow: P('M15 4c13 8 13 32 0 40') + P('M15 4v40') + A(5, 24, 42, 24),
  g_xbow: P('M8 18h32M24 8v32') + P('M10 12c6 6 22 6 28 0') + A(24, 40, 24, 6),
  g_fang: P('M12 6c4 14 10 28 22 36-2-14-6-26-14-34Z') + P('M30 6l10 4-4 6'),
  g_cloak: P('M16 6h16l8 34-16-6-16 6Z') + P('M20 6c0 6 8 6 8 0'),
  g_plate: P(shield) + P('M24 12v24M15 20h18'),
  g_lava: P(shield) + P('M24 16c3 5 7 7 7 12a7 7 0 0 1-14 0c0-3 2-5 4-8 1 2 2 3 3 3-1-3 0-5 0-7Z'),
  g_ring: C(24, 30, 12) + P('M18 14l6-8 6 8-6 6Z'),
  g_ring2: C(24, 32, 11) + P('M24 4c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11Z'),
  g_ring3: C(24, 30, 12) + P(star(24, 12, 7, 3)),
  g_charm: P('M24 4v8') + C(24, 28, 14) + P('M18 28a6 6 0 1 0 12 0 8 8 0 0 1-12 0'),
  g_spirit: P('M24 4v6') + C(24, 26, 14) + C(19, 24, 2) + C(29, 24, 2) + P('M19 31q5 4 10 0'),
  g_feather: P('M10 40C14 22 26 10 40 6c-2 14-12 28-30 34Z') + P('M10 40 30 18'),
};

export function icon(kind, size = 48) {
  return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${ICONS[kind] || C(24, 24, 14)}</svg>`;
}

// small UI glyphs
export const GLYPH = {
  coin: `<svg viewBox="0 0 24 24" width="1em" height="1em"><circle cx="12" cy="12" r="9" fill="#ffcf3a" stroke="#a06a00" stroke-width="2"/><path d="M12 7v10M9 9.5h4.5a1.8 1.8 0 0 1 0 3.5H10a1.8 1.8 0 0 0 0 3.5H15" stroke="#a06a00" stroke-width="1.6" fill="none"/></svg>`,
  gem: `<svg viewBox="0 0 24 24" width="1em" height="1em"><path d="M12 2 21 12 12 22 3 12Z" fill="#5affc8" stroke="#1a8a6a" stroke-width="1.5"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" width="1em" height="1em"><path d="M12 21 4 13a4.6 4.6 0 0 1 8-5 4.6 4.6 0 0 1 8 5Z" fill="#ff4f6b"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" width="1em" height="1em"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg>`,
  skull: `<svg viewBox="0 0 24 24" width="1em" height="1em"><path d="M12 3a8 8 0 0 0-5 14v3h10v-3a8 8 0 0 0-5-14Z" fill="currentColor"/><circle cx="9" cy="11" r="2" fill="#1a1424"/><circle cx="15" cy="11" r="2" fill="#1a1424"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" width="1em" height="1em"><rect x="5" y="10" width="14" height="11" rx="2" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2.4" fill="none"/></svg>`,
  ult: `<svg viewBox="0 0 48 48" width="1em" height="1em" fill="currentColor"><path d="M24 2l5.5 14.5L45 18l-12 10 4 16-13-8.5L11 44l4-16L3 18l15.5-1.5Z"/></svg>`,
  dash: `<svg viewBox="0 0 48 48" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M6 16h14M4 24h18M6 32h14M26 14l12 10-12 10"/></svg>`,
};
