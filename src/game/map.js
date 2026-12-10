// The board: a grid of floating land cells over open sky.
// Ground enemies walk across land toward the crystal along the shortest route;
// towers and forests block cells, so players shape the route ("mazing").
import { TILE } from './data.js';

export const GRID_W = 19;
export const GRID_H = 13;
export const FEATURES = {
  forest: { name: '숲', desc: '설치도 통행도 안 되는 자연 벽이에요' },
  swamp: { name: '늪', desc: '지나가는 적이 35% 느려져요' },
  wind: { name: '돌풍', desc: '지나가는 적이 35% 빨라져요' },
  vein: { name: '수정 광맥', desc: '이 칸의 포탑은 공격력 +30%' },
};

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

// Small deterministic random generator.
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

export class Polyline {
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
    d = Math.max(0, Math.min(this.length - 1e-6, d));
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

// Maps: P is the portal, C the crystal, L land, F forest, V crystal vein, S swamp, W wind.
export const MAPS = {
  meadow: {
    name: '초원 회랑', desc: '곧게 뻗은 길. 처음 시작하기 좋아요',
    rows: [
      '...................',
      '...................',
      '...................',
      '...LLL.......LLL...',
      '..LLVL.......LLLL..',
      'LLLLLLLFLLLLLLLLLLL',
      'PLLLLLLLLLLLLLLFLLC',
      'LLLLLLLLLSLLFLLLLLL',
      '.......LLLL........',
      '........LL.........',
      '...................',
      '...................',
      '...................',
    ],
  },
  fork: {
    name: '갈래 섬', desc: '호수를 사이에 두고 길이 두 갈래로 갈려요',
    rows: [
      '...................',
      '...................',
      '.LLLLLLLLLLLLLL....',
      'PLLLLFLLLLLLLLLL...',
      'LLL.....V....LLLL..',
      '.LL..........LLLL..',
      '.LLS.........FLLL..',
      '.LLL.........LLLL..',
      '.LLLLLLLLLLLLLLLLLL',
      '.LLLLLLLFLLLLLLLLLC',
      '..........L.....LLL',
      '...................',
      '...................',
    ],
  },
  crescent: {
    name: '초승달 섬', desc: '비스듬히 휘어 오르는 좁은 띠. 미로를 만들기 까다로워요',
    rows: [
      '...................',
      '..............LLLL.',
      '.............LLLLLC',
      '...........LLLLLLLL',
      '..........LLLLF....',
      '.........LLLLLW....',
      '........LLLLL......',
      '...LLLLLLLLLV......',
      '..LLLLLLFLLL.......',
      'LLLLLLLLLL.........',
      'PLLLLLSLLL.........',
      'LLLLLL.............',
      '...................',
    ],
  },
};
Object.assign(MAPS, {
  snake: { name: '구불길 들판', desc: '뱀처럼 휘어진 두 칸 길', rows: [
    '...................',
    '.LLLLLLLLLLLLLLLL..',
    '.LLLLLLLLLLLLLLLL..',
    '.LL....LL....FLLL..',
    '.LL....LL.....LLL..',
    'PLL...LLLLLLLLLLL..',
    'LLL...LLLLLLLLLL...',
    '......LL...........',
    '...V..LLLLLLLLLLLLC',
    '......LLLLLLLLLLLLL',
    '.........LL....S...',
    '...................',
    '...................',
  ] },
  lake: { name: '호숫가 요새', desc: '호수 양쪽으로 길이 갈려요. 한쪽을 막아 보세요', rows: [
    '...................',
    '...LLLLLLLLLLLL....',
    '..LLLLFLLLLLLLLL...',
    '.LLLL.......LLLLL..',
    'LLLL.........LLLLL.',
    'PLL....LLL....LLLL.',
    'LLL....LVL....SLLLC',
    'LLLL...LLL....LLLL.',
    '.LLLL.......LLLLL..',
    '..LLLLLLLWLLLLLL...',
    '...LLLLLLLLLLLL....',
    '...................',
    '...................',
  ] },
  stairs: { name: '붉은 계단', desc: '좁은 계단길과 작은 발판들', rows: [
    '..........LLL......',
    '.....LL...LLLLLLLLC',
    '.....LL...LL..LLLLL',
    '.....LLLLLLL..LL...',
    '.....LL..LL........',
    '..LLLLL..LL..LLL...',
    '..LL.....LLLLLVL...',
    '..LL.....LL..LLL...',
    'PLLLLLLLLLL........',
    'LLL....FLL.........',
    '.......LLL.........',
    '...................',
    '...................',
  ] },
  maze: { name: '낙엽 미로', desc: '숲 사이로 넓게 트인 들판. 미로를 만들기 좋아요', rows: [
    '...................',
    '..LLLLLLLLLLLLLLL..',
    '.LLLFLLLLLLLLFLLLL.',
    '.LLLFLLLLSLLLFLLLL.',
    'LLLLFLLLLLLLLFLLLLL',
    'PLLLL.........LLLLC',
    'LLLLLLLLLVLLLLLLLLL',
    'LLLLFLLLFFFLLLFLLLL',
    '.LLLFLLLLLLLLLFLLL.',
    '.LLLFLLLLWLLLLFLLL.',
    '..LLLLLLLLLLLLLLL..',
    '...................',
    '...................',
  ] },
  bridges: { name: '협곡 다리', desc: '섬과 섬을 잇는 좁은 다리', rows: [
    '...................',
    '..LLLL.......LLLL..',
    '.LLLLLL.....LLLLLL.',
    '.LLVLLLLLLLLLLLLLL.',
    '.LLLLLL.....LLLLLL.',
    '..LLLL.......LLLL..',
    'PLLLL.........LLLLC',
    '..LLLL.......LLLL..',
    '.LLLLLL.....LLLLLL.',
    '.LLLLLLLLLLLLLLSLL.',
    '.LLLLLL.....LLLLLL.',
    '..LLLL.......LLLL..',
    '...................',
  ] },
  ring: { name: '얼음 고리', desc: '수정을 감싸고 도는 고리 모양 섬', rows: [
    '...................',
    '...LLLLLLLLLLLLL...',
    '..LLLLLLLLLLLLLLL..',
    '..LL...........LL..',
    '..LL..LLLLLLL..LL..',
    '..LL..LL...LL..LL..',
    'PLLL..LL.C.LL..LL..',
    '......LL.L.LL..LL..',
    '..LLLLLL.L.LL..LL..',
    '..LL.....LLLL..FL..',
    '..LLLLLLLLVLLLLLL..',
    '...LLLLLLLLLLLLL...',
    '...................',
  ] },
  zigzag: { name: '눈보라 고개', desc: '지그재그로 오르내리는 고갯길', rows: [
    '...................',
    '.LLL...LLL...LLL...',
    '.LLL...LLL...LLL...',
    '.LLL...LLL...LLL...',
    '.LLL...LVL...LLL...',
    '.LLL...LLL...LLL...',
    'PLLL...LLL...LLLLLC',
    '.LLL...LLL...LLL...',
    '.LLL...LLL...LLL...',
    '.LLLLLLLLLLLLLLL...',
    '.LLLSLLLLLFLLLLL...',
    '...................',
    '...................',
  ] },
  fortress: { name: '서리 성채', desc: '성벽 같은 숲 사이를 돌아 들어가요', rows: [
    '...................',
    '.LLLLLLLLLLLLLLLLL.',
    '.LFLLFFLLFFLLFFLLL.',
    '.LL.............LL.',
    '.LL.LLLLLLLLLLL.LL.',
    'PLL.LFFFFFFFFFL.LL.',
    'LLL.LL.......LL.LLC',
    '....LL..LVL..LL....',
    '.LLLLL..LLL..LLLLL.',
    '.LL.....LLL.....LL.',
    '.LLLLLLLLLLLLLSLLL.',
    '...................',
    '...................',
  ] },
  throne: { name: '하늘 왕좌', desc: '마지막 결전. 길고 험한 왕좌의 섬', rows: [
    '...................',
    '.LLLLL.LLLLLLL.LLL.',
    '.LLLLL.LLLFLLL.LLL.',
    '.LL.LL.LL...LL.LLL.',
    '.LL.LL.LL.V.LL.LLL.',
    'PLLLL.........LLLLC',
    '.LL...........LLLL.',
    '.LLLLLLLLLLLLLLLLL.',
    '.LLLLSLLLLLLLWLLLL.',
    '...LL.......LL.....',
    '...LLLLLLLLLLL.....',
    '...................',
    '...................',
  ] },
});

// Stage order: one map per stage.
export const MAP_ORDER = ['meadow', 'snake', 'fork', 'lake', 'stairs', 'crescent', 'maze', 'bridges', 'ring', 'zigzag', 'fortress', 'throne'];

function flightPath(pw, cw) {
  const pts = [];
  const dx = cw.x - pw.x + 2, dz = cw.z - pw.z;
  const len = Math.hypot(dx, dz);
  // Bow the line sideways so flyers cross open sky.
  const nx = -dz / len, nz = dx / len;
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const bow = Math.sin(t * Math.PI) * 7;
    pts.push({ x: pw.x - 2 + dx * t + nx * bow, z: pw.z + dz * t + nz * bow });
  }
  return new Polyline(pts);
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class Board {
  constructor(mapId = 'meadow') {
    this.mapId = MAPS[mapId] ? mapId : 'meadow';
    this.land = new Uint8Array(GRID_W * GRID_H);
    this.feat = new Array(GRID_W * GRID_H).fill(null);
    this.block = new Uint8Array(GRID_W * GRID_H);
    this.dist = new Int16Array(GRID_W * GRID_H);
    this.born = new Float32Array(GRID_W * GRID_H); // time a cell appeared (for rise animation)
    this.version = 0;
    MAPS[this.mapId].rows.forEach((row, r) => {
      [...row].forEach((ch, c) => {
        if (ch === '.') return;
        const i = this.idx(c, r);
        this.land[i] = 1;
        if (ch === 'P') this.portal = { c, r };
        if (ch === 'C') this.crystal = { c, r };
        this.feat[i] = { F: 'forest', V: 'vein', S: 'swamp', W: 'wind' }[ch] || null;
      });
    });
    this.portalWorld = tileToWorld(this.portal.c, this.portal.r);
    this.crystalWorld = tileToWorld(this.crystal.c, this.crystal.r);
    this.airPath = flightPath(this.portalWorld, this.crystalWorld);
    this.computeFlow();
  }

  idx(c, r) { return r * GRID_W + c; }
  isLand(c, r) { return inGrid(c, r) && this.land[this.idx(c, r)] === 1; }
  feature(c, r) { return inGrid(c, r) ? this.feat[this.idx(c, r)] : null; }
  isSpecial(c, r) { return (c === this.portal.c && r === this.portal.r) || (c === this.crystal.c && r === this.crystal.r); }

  walkable(c, r, extraBlock = -1) {
    if (!inGrid(c, r)) return false;
    const i = this.idx(c, r);
    return this.land[i] === 1 && this.feat[i] !== 'forest' && !this.block[i] && i !== extraBlock;
  }

  bfs(extraBlock = -1, out = this.dist) {
    out.fill(-1);
    const q = [this.idx(this.crystal.c, this.crystal.r)];
    out[q[0]] = 0;
    for (let h = 0; h < q.length; h++) {
      const i = q[h];
      const c = i % GRID_W, r = (i / GRID_W) | 0;
      for (const [dc, dr] of DIRS) {
        const nc = c + dc, nr = r + dr;
        if (!this.walkable(nc, nr, extraBlock)) continue;
        const j = this.idx(nc, nr);
        if (out[j] !== -1) continue;
        out[j] = out[i] + 1;
        q.push(j);
      }
    }
    return out;
  }

  computeFlow() {
    this.bfs();
    // Route from the portal for previews and the balance bot.
    this.route = [];
    let c = this.portal.c, r = this.portal.r, pd = [1, 0];
    if (this.dist[this.idx(c, r)] < 0) { this.routeLen = Infinity; this.version++; return; }
    this.route.push({ c, r });
    while (!(c === this.crystal.c && r === this.crystal.r)) {
      const n = this.nextStep(c, r, pd);
      if (!n) break;
      pd = [n.c - c, n.r - r];
      c = n.c; r = n.r;
      this.route.push({ c, r });
    }
    this.routeLen = this.route.length;
    this.version++;
  }

  // Best neighbour toward the crystal, preferring to keep going straight.
  nextStep(c, r, prefer) {
    const d = this.dist[this.idx(c, r)];
    let best = null;
    for (const [dc, dr] of DIRS) {
      const nc = c + dc, nr = r + dr;
      if (!this.walkable(nc, nr)) continue;
      const nd = this.dist[this.idx(nc, nr)];
      if (nd < 0 || nd >= d) continue;
      const straight = prefer && prefer[0] === dc && prefer[1] === dr;
      if (!best || nd < best.nd || (nd === best.nd && straight)) best = { c: nc, r: nr, nd };
    }
    return best;
  }

  // Would blocking this cell keep the crystal reachable from the portal and from every given cell?
  staysConnected(c, r, cells = []) {
    const tmp = new Int16Array(GRID_W * GRID_H);
    this.bfs(this.idx(c, r), tmp);
    if (tmp[this.idx(this.portal.c, this.portal.r)] < 0) return false;
    for (const k of cells) if (k !== this.idx(c, r) && tmp[k] < 0) return false;
    return true;
  }

  routeLengthIfBlocked(c, r) {
    const tmp = new Int16Array(GRID_W * GRID_H);
    this.bfs(this.idx(c, r), tmp);
    return tmp[this.idx(this.portal.c, this.portal.r)];
  }

  pieceCells(piece, c, r, rot) {
    return piece.cells.map(([x, y, f]) => {
      let a = x, b = y;
      for (let k = 0; k < rot; k++) [a, b] = [-b, a];
      return { c: c + a, r: r + b, f };
    });
  }

  canPlacePiece(piece, c, r, rot) {
    const cells = this.pieceCells(piece, c, r, rot);
    const own = new Set(cells.map((p) => this.idx(p.c, p.r)));
    let touches = false;
    for (const p of cells) {
      if (!inGrid(p.c, p.r) || this.isLand(p.c, p.r)) return false;
      for (const [dc, dr] of DIRS) {
        const nc = p.c + dc, nr = p.r + dr;
        if (this.isLand(nc, nr) && !own.has(this.idx(nc, nr))) touches = true;
      }
    }
    return touches;
  }

  placePiece(piece, c, r, rot, time = 0) {
    if (!this.canPlacePiece(piece, c, r, rot)) return null;
    const cells = this.pieceCells(piece, c, r, rot);
    for (const p of cells) {
      const i = this.idx(p.c, p.r);
      this.land[i] = 1;
      this.feat[i] = p.f || null;
      this.born[i] = time;
    }
    this.computeFlow();
    return cells;
  }

  setBlock(c, r, v) {
    this.block[this.idx(c, r)] = v ? 1 : 0;
    this.computeFlow();
  }
}
