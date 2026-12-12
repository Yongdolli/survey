// Room layouts: symmetric obstacles that never cut off the door, enemy waves, door choices.
import { ARENA_W as W, ARENA_H as H, ENEMIES, CHAPTERS, ROOMS_PER_CHAPTER } from './data.js';

export const FLOOR = 0, ROCK = 1, WATER = 2, POT = 3;
export const START = { x: W / 2, z: H - 1.6 };

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SHAPES = [
  [[0, 0]], [[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [1, 0], [0, 1], [1, 1]],
];

function connected(grid, doors) {
  const seen = new Uint8Array(W * H);
  const q = [[Math.floor(START.x), Math.floor(START.z)]];
  seen[q[0][1] * W + q[0][0]] = 1;
  while (q.length) {
    const [x, z] = q.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
      const k = nz * W + nx;
      if (seen[k] || grid[k] !== FLOOR) continue;
      seen[k] = 1; q.push([nx, nz]);
    }
  }
  // every floor cell must be reachable (no sealed pockets), and so must the doors
  for (let k = 0; k < W * H; k++) if (grid[k] === FLOOR && !seen[k]) return false;
  return doors.every((x) => seen[0 * W + x]);
}

export function makeLayout(rng, kind) {
  for (let tries = 0; tries < 80; tries++) {
    const grid = new Uint8Array(W * H);
    if (kind === 'boss' || kind === 'rest') {
      // open arena with four pillars
      if (kind === 'boss') for (const [x, z] of [[2, 4], [8, 4], [2, 11], [8, 11]]) grid[z * W + x] = ROCK;
      return grid;
    }
    const features = 3 + Math.floor(rng() * 4);
    for (let f = 0; f < features; f++) {
      const shape = SHAPES[Math.floor(rng() * SHAPES.length)];
      const type = rng() < 0.22 ? WATER : ROCK;
      const ox = Math.floor(rng() * (W / 2 - 1)), oz = 2 + Math.floor(rng() * 10);
      const mirror = rng() < 0.85;
      for (const [dx, dz] of shape) {
        const x = ox + dx, z = oz + dz;
        if (x < 0 || x >= W || z < 2 || z > 12) continue;
        grid[z * W + x] = type;
        if (mirror) grid[z * W + (W - 1 - x)] = type;
      }
    }
    // a few breakable pots
    const pots = Math.floor(rng() * 3);
    for (let k = 0; k < pots; k++) {
      const x = Math.floor(rng() * W), z = 2 + Math.floor(rng() * 11);
      if (grid[z * W + x] === FLOOR) grid[z * W + x] = POT;
    }
    const doorXs = [2, 5, 8];
    const g2 = grid.map((v) => (v === POT ? ROCK : v));
    if (connected(g2, doorXs)) return grid;
  }
  return new Uint8Array(W * H);
}

function freeCells(grid, zMin, zMax) {
  const out = [];
  for (let z = zMin; z <= zMax; z++) for (let x = 0; x < W; x++) if (grid[z * W + x] === FLOOR) out.push([x, z]);
  return out;
}

// Enemy waves for a fight room. idx = room number across the run, from 0.
export function makeSpawns(rng, grid, chapter, roomInChapter, kind) {
  const C = CHAPTERS[chapter];
  let budget = 6 + roomInChapter * 1.15 + chapter * 2.2;
  if (kind === 'elite') budget *= 0.55;
  const pool = C.pool.slice(0, Math.min(C.pool.length, 2 + roomInChapter));
  const picks = [];
  if (kind === 'elite') {
    const strong = C.pool.filter((t) => ENEMIES[t].cost >= 3);
    picks.push({ type: strong[Math.floor(rng() * strong.length)], elite: true });
  }
  while (budget > 0) {
    const type = pool[Math.floor(rng() * pool.length)];
    const c = ENEMIES[type].cost;
    if (c > budget + 1) { budget -= 0.5; continue; }
    picks.push({ type, elite: false });
    budget -= c;
  }
  // big rooms come in two waves
  const cells = freeCells(grid, 1, 9);
  const used = new Set();
  const out = [];
  const waves = picks.length > 6 ? 2 : 1;
  picks.forEach((p, n) => {
    let best = null;
    for (let t = 0; t < 30; t++) {
      const c = cells[Math.floor(rng() * cells.length)];
      if (!c || used.has(c.join())) continue;
      const def = ENEMIES[p.type];
      if (def.ai === 'turret' && grid[(c[1] + 1) * W + c[0]] === WATER) continue;
      best = c; break;
    }
    if (!best) return;
    used.add(best.join());
    out.push({ ...p, x: best[0] + 0.5, z: best[1] + 0.5, wave: waves === 2 && n >= Math.ceil(picks.length * 0.55) ? 1 : 0 });
  });
  return out;
}

// What the two doors after a room offer.
export function doorChoices(rng, roomInChapter) {
  const next = roomInChapter + 1; // 0-based index of the room the doors lead to
  if (next === 4) return ['elite'];
  if (next === 9) return ['boss'];
  if (next === 8) return ['spring', 'shop'];
  const table = [['fight', 52], ['elite', 12], ['treasure', 14], ['spring', 8], ['shop', 14]];
  const pick = (exclude) => {
    const t = table.filter(([k]) => k !== exclude);
    let r = rng() * t.reduce((a, [, w]) => a + w, 0);
    for (const [k, w] of t) { if ((r -= w) <= 0) return k; }
    return 'fight';
  };
  const a = pick(null);
  let b = pick(a);
  if (a !== 'fight' && b !== 'fight' && rng() < 0.5) b = 'fight';
  return [a, b];
}

export const totalRooms = () => CHAPTERS.length * ROOMS_PER_CHAPTER;
