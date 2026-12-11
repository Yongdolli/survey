// Level parsing, the sun, and the shadow test. No rendering here, so the
// solver in tools/ can use exactly the same rules as the game.

export const EMIN = 10; // sun elevation at sunrise and sunset, degrees
export const DEFAULT_EMAX = 55; // sun elevation at noon, degrees
export const HOLE_SCALE = 0.72; // snowman must be this small to fit a hole
export const HOLE_HP = (HOLE_SCALE - 0.5) * 200; // = 44
export const FLAKE_HEAL = 35;
export const DIAL_SPEED = 0.3; // how fast the player can turn the day (t per second)
export const BASE_RADIUS = 0.3;

export const scaleOf = (hp) => 0.5 + 0.5 * Math.max(0, Math.min(100, hp)) / 100;

// t runs 0 (sunrise, sun in the east = +x) to 1 (sunset, west = -x).
// At noon the sun stands in the north (-z), so shadows fall toward the camera.
export function sunAt(t, eMax = DEFAULT_EMAX) {
  const a = Math.PI * t;
  const elevDeg = EMIN + (eMax - EMIN) * Math.sin(a);
  const e = (elevDeg * Math.PI) / 180;
  const ce = Math.cos(e);
  return {
    t,
    elevDeg,
    dir: [Math.cos(a) * ce, Math.sin(e), -Math.sin(a) * ce],
    // Low sun is weaker: 35% of the noon melting at the horizon.
    strength: 0.35 + (0.65 * Math.sin(e)) / Math.sin((eMax * Math.PI) / 180),
  };
}

export function clockText(t) {
  const mins = Math.round((6 + t * 12) * 60);
  const h = Math.floor(mins / 60), m = mins % 60;
  const half = h < 12 ? '오전' : '오후';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${half} ${h12}:${String(m).padStart(2, '0')}`;
}

export const box = (x0, x1, y0, y1, z0, z1) => ({ x0, x1, y0, y1, z0, z1 });

// Does a ray from p toward the sun hit any box?
export function blocked(px, py, pz, d, boxes) {
  for (let k = 0; k < boxes.length; k++) {
    const b = boxes[k];
    let tmin = 0, tmax = 1e9;
    if (Math.abs(d[0]) < 1e-9) { if (px < b.x0 || px > b.x1) continue; } else {
      let a = (b.x0 - px) / d[0], c = (b.x1 - px) / d[0];
      if (a > c) { const s = a; a = c; c = s; }
      if (a > tmin) tmin = a; if (c < tmax) tmax = c; if (tmin > tmax) continue;
    }
    {
      let a = (b.y0 - py) / d[1], c = (b.y1 - py) / d[1];
      if (a > c) { const s = a; a = c; c = s; }
      if (a > tmin) tmin = a; if (c < tmax) tmax = c; if (tmin > tmax) continue;
    }
    if (Math.abs(d[2]) < 1e-9) { if (pz < b.z0 || pz > b.z1) continue; } else {
      let a = (b.z0 - pz) / d[2], c = (b.z1 - pz) / d[2];
      if (a > c) { const s = a; a = c; c = s; }
      if (a > tmin) tmin = a; if (c < tmax) tmax = c; if (tmin > tmax) continue;
    }
    if (tmax > 1e-4) return true;
  }
  return false;
}

// Share of the snowman's footprint in sunlight (0..1).
export function litFraction(x, z, r, d, boxes) {
  const o = r * 0.6;
  let lit = 0;
  const pts = [[x, z], [x + o, z], [x - o, z], [x, z + o], [x, z - o]];
  for (const [px, pz] of pts) if (!blocked(px, 0.05, pz, d, boxes)) lit++;
  return lit / pts.length;
}

// Map characters
//  .  grass        S start         G igloo (goal)      *  snowflake
//  1-4 building of that height     T tree              U parasol
//  ~  water: freezes in shade      B crate (pushable)  O wall with a small hole
//  P/p solar panel, group A/B      D/d gate, opens while every panel of its group is sunlit
//  =  stone path (just ground)
export function buildWorld(def) {
  const rows = def.map;
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const W = {
    w, h, grid: [], blocks: [], trees: [], parasols: [], water: [], panels: [], doors: [],
    holes: [], crates: [], flakes: [], paths: [], start: null, goal: null,
    staticBoxes: [], staticSolids: [], clouds: [],
  };
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const c = rows[j][i] || '.';
      let type = 'ground';
      const cell = (x0, x1, z0, z1) => ({ x0: i + x0, x1: i + x1, z0: j + z0, z1: j + z1 });
      if (c >= '1' && c <= '4') {
        type = 'block';
        const hh = +c;
        W.blocks.push({ i, j, h: hh });
        W.staticBoxes.push(box(i, i + 1, 0, hh, j, j + 1));
        W.staticSolids.push(cell(0, 1, 0, 1));
      } else if (c === 'T') {
        type = 'tree';
        W.trees.push({ i, j });
        W.staticBoxes.push(box(i + 0.38, i + 0.62, 0, 1.15, j + 0.38, j + 0.62));
        W.staticBoxes.push(box(i - 0.25, i + 1.25, 1.1, 2.3, j - 0.25, j + 1.25));
        W.staticSolids.push(cell(0.3, 0.7, 0.3, 0.7));
      } else if (c === 'U') {
        W.parasols.push({ i, j });
        W.staticBoxes.push(box(i + 0.45, i + 0.55, 0, 1.55, j + 0.45, j + 0.55));
        W.staticBoxes.push(box(i - 0.5, i + 1.5, 1.55, 1.68, j - 0.5, j + 1.5));
        W.staticSolids.push(cell(0.4, 0.6, 0.4, 0.6));
        type = 'parasol';
      } else if (c === '~') {
        type = 'water';
        W.water.push({ i, j, ice: 0, raft: false });
      } else if (c === 'P' || c === 'p') {
        type = 'panel';
        W.panels.push({ i, j, group: c === 'P' ? 0 : 1, lit: false });
        W.staticBoxes.push(box(i + 0.1, i + 0.9, 0, 0.32, j + 0.1, j + 0.9));
        W.staticSolids.push(cell(0.08, 0.92, 0.08, 0.92));
      } else if (c === 'D' || c === 'd') {
        type = 'door';
        W.doors.push({ i, j, group: c === 'D' ? 0 : 1, open: 0 });
      } else if (c === 'O') {
        type = 'hole';
        W.holes.push({ i, j });
        const p = 0.26;
        for (const [a, b2] of [[0, 0], [1 - p, 0], [0, 1 - p], [1 - p, 1 - p]]) {
          W.staticBoxes.push(box(i + a, i + a + p, 0, 2, j + b2, j + b2 + p));
        }
        W.staticBoxes.push(box(i, i + 1, 0.78, 2, j, j + 1));
      } else if (c === 'B') {
        W.crates.push({ i, j, x: i, z: j, sunk: false });
      } else if (c === '*') {
        W.flakes.push({ i, j, x: i + 0.5, z: j + 0.5, taken: false });
      } else if (c === 'S') {
        W.start = { x: i + 0.5, z: j + 0.5 };
      } else if (c === 'G') {
        type = 'goal';
        W.goal = { i, j, x: i + 0.5, z: j + 0.5 }; // the igloo casts no shadow
      } else if (c === '=') {
        W.paths.push({ i, j });
      }
      W.grid.push(type);
    }
  }
  if (!W.start || !W.goal) throw new Error(`Level ${def.id}: needs S and G`);
  W.clouds = (def.clouds || []).map((c) => ({ ...c, pos: 0 }));
  return W;
}

export const typeAt = (W, i, j) => (i < 0 || j < 0 || i >= W.w || j >= W.h ? 'out' : W.grid[j * W.w + i]);
export const waterAt = (W, i, j) => W.water.find((q) => q.i === i && q.j === j);

export const DOOR_HEIGHT = 2;
export const doorBox = (d) => box(d.i, d.i + 1, 0, DOOR_HEIGHT * (1 - d.open), d.j, d.j + 1);
export const crateBox = (c) => box(c.x + 0.06, c.x + 0.94, 0, 0.9, c.z + 0.06, c.z + 0.94);

// Cloud: a box at height 4.4..5.2 sliding back and forth along a line.
export function cloudPos(c) {
  const k = 0.5 - 0.5 * Math.cos(c.pos); // smooth ping-pong 0..1
  return { x: c.from[0] + (c.to[0] - c.from[0]) * k, z: c.from[1] + (c.to[1] - c.from[1]) * k };
}
export function cloudBox(c) {
  const p = cloudPos(c);
  return box(p.x - c.w / 2, p.x + c.w / 2, 4.4, 5.2, p.z - c.d / 2, p.z + c.d / 2);
}

// Every shadow caster right now.
export function currentBoxes(W, out = []) {
  out.length = 0;
  for (const b of W.staticBoxes) out.push(b);
  for (const d of W.doors) if (d.open < 0.999) out.push(doorBox(d));
  for (const c of W.crates) if (!c.sunk) out.push(crateBox(c));
  for (const c of W.clouds) out.push(cloudBox(c));
  return out;
}

export function updatePanels(W, sunDir, boxes) {
  const groupLit = [true, true];
  const has = [false, false];
  for (const p of W.panels) {
    p.lit = !blocked(p.i + 0.5, 0.34, p.j + 0.5, sunDir, boxes);
    has[p.group] = true;
    if (!p.lit) groupLit[p.group] = false;
  }
  return groupLit.map((v, g) => v && has[g]);
}
