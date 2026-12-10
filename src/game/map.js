// Map layout: grid, enemy path, buildable tiles and decoration spots.
import { TILE } from './data.js';

export const GRID_W = 18;
export const GRID_H = 12;

// Ground path waypoints in grid coordinates (column, row).
const WAYPOINTS = [
  [0, 2], [5, 2], [5, 9], [9, 9], [9, 3], [13, 3], [13, 8], [17, 8],
];

export function tileToWorld(c, r) {
  return { x: (c - (GRID_W - 1) / 2) * TILE, z: (r - (GRID_H - 1) / 2) * TILE };
}

export function worldToTile(x, z) {
  return {
    c: Math.round(x / TILE + (GRID_W - 1) / 2),
    r: Math.round(z / TILE + (GRID_H - 1) / 2),
  };
}

export function inGrid(c, r) {
  return c >= 0 && r >= 0 && c < GRID_W && r < GRID_H;
}

// Small deterministic random generator so the map looks the same every time.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Polyline {
  constructor(points) {
    this.points = points;
    this.seg = [];
    let total = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      this.seg.push({ a, b, len, start: total });
      total += len;
    }
    this.length = total;
  }
  sample(d, out = { x: 0, z: 0, dx: 1, dz: 0 }) {
    if (d <= 0) d = 0;
    if (d >= this.length) d = this.length - 1e-6;
    for (const s of this.seg) {
      if (d <= s.start + s.len) {
        const t = (d - s.start) / s.len;
        out.x = s.a.x + (s.b.x - s.a.x) * t;
        out.z = s.a.z + (s.b.z - s.a.z) * t;
        out.dx = (s.b.x - s.a.x) / s.len;
        out.dz = (s.b.z - s.a.z) / s.len;
        return out;
      }
    }
    return out;
  }
}

function buildMap() {
  const pathTiles = new Set();
  const key = (c, r) => c + ',' + r;
  for (let i = 0; i < WAYPOINTS.length - 1; i++) {
    const [c0, r0] = WAYPOINTS[i], [c1, r1] = WAYPOINTS[i + 1];
    const dc = Math.sign(c1 - c0), dr = Math.sign(r1 - r0);
    let c = c0, r = r0;
    pathTiles.add(key(c, r));
    while (c !== c1 || r !== r1) {
      c += dc; r += dr;
      pathTiles.add(key(c, r));
    }
  }

  const start = tileToWorld(...WAYPOINTS[0]);
  const end = tileToWorld(...WAYPOINTS[WAYPOINTS.length - 1]);
  // Enemies walk in from beyond the island edge and stop at the crystal.
  const groundPts = [{ x: start.x - TILE * 1.5, z: start.z }, ...WAYPOINTS.map(([c, r]) => tileToWorld(c, r))];
  const ground = new Polyline(groundPts);

  // Flyers take a straight, slightly curved line from the portal to the crystal.
  const flyPts = [];
  const s0 = groundPts[0];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    flyPts.push({
      x: s0.x + (end.x - s0.x) * t,
      z: s0.z + (end.z - s0.z) * t - Math.sin(t * Math.PI) * 6,
    });
  }
  const air = new Polyline(flyPts);

  // Decorations (trees, rocks) block some tiles away from the path.
  const blocked = new Set();
  const decor = [];
  const rand = rng(7);
  const nearPath = (c, r) => {
    for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
      if (pathTiles.has(key(c + dc, r + dr))) return true;
    }
    return false;
  };
  for (let r = 0; r < GRID_H; r++) {
    for (let c = 0; c < GRID_W; c++) {
      if (pathTiles.has(key(c, r)) || nearPath(c, r)) continue;
      const edge = c === 0 || r === 0 || c === GRID_W - 1 || r === GRID_H - 1;
      if (rand() < (edge ? 0.55 : 0.22)) {
        blocked.add(key(c, r));
        decor.push({ c, r, kind: rand() < 0.72 ? 'tree' : 'rock', seed: rand() });
      }
    }
  }
  // Keep the crystal plinth area clear.
  const endTile = WAYPOINTS[WAYPOINTS.length - 1];
  blocked.add(key(endTile[0], endTile[1]));

  return {
    pathTiles, blocked, decor, ground, air,
    start: groundPts[0], end,
    portal: start,
    crystal: end,
    isBuildable(c, r) {
      return inGrid(c, r) && !pathTiles.has(key(c, r)) && !blocked.has(key(c, r));
    },
    key,
  };
}

export const MAP = buildMap();
