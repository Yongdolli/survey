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
  dash: `<svg viewBox="0 0 48 48" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M6 16h14M4 24h18M6 32h14M26 14l12 10-12 10"/></svg>`,
};
