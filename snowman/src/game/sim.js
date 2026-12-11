// One play of a level: the snowman, the sun, water, gates, crates, clouds.
import {
  buildWorld, sunAt, currentBoxes, litFraction, blocked, updatePanels, typeAt, waterAt,
  scaleOf, HOLE_SCALE, FLAKE_HEAL, DIAL_SPEED, BASE_RADIUS, DOOR_HEIGHT,
} from './world.js';

const FREEZE_TIME = 0.45;
const THAW_TIME = 1.1;

export function createGame(def) {
  const W = buildWorld(def);
  const sun = def.sun || {};
  const s = {
    def, W,
    t: sun.t ?? 0.5,
    tMin: sun.min ?? 0, tMax: sun.max ?? 1,
    tDir: 1,
    mode: sun.auto ? 'auto' : sun.locked ? 'locked' : 'free',
    eMax: sun.eMax,
    melt: def.melt ?? 9,
    player: { x: W.start.x, z: W.start.z, vx: 0, vz: 0, hp: 100, face: 0, lit: 0, moving: 0 },
    flakes: 0, time: 0, state: 'play', reason: '', events: [],
    boxes: [], sun: null, push: { t: 0, dx: 0, dz: 0 }, groupLit: [false, false],
  };
  s.sun = sunAt(s.t, s.eMax);
  currentBoxes(W, s.boxes);
  // Start the water in a settled state for the opening time of day.
  for (const q of W.water) q.ice = blocked(q.i + 0.5, 0.02, q.j + 0.5, s.sun.dir, s.boxes) ? 1 : 0;
  s.groupLit = updatePanels(W, s.sun.dir, s.boxes);
  for (const d of W.doors) d.open = s.groupLit[d.group] ? 1 : 0;
  return s;
}

const radiusOf = (hp) => BASE_RADIUS * scaleOf(hp);

function solids(s) {
  const W = s.W, out = [...W.staticSolids];
  const small = scaleOf(s.player.hp) <= HOLE_SCALE + 1e-6;
  for (const h of W.holes) if (!small) out.push({ x0: h.i, x1: h.i + 1, z0: h.j, z1: h.j + 1, hole: true });
  for (const d of W.doors) if (DOOR_HEIGHT * (1 - d.open) > 0.35) out.push({ x0: d.i, x1: d.i + 1, z0: d.j, z1: d.j + 1 });
  for (const c of W.crates) if (!c.sunk) out.push({ x0: c.x + 0.04, x1: c.x + 0.96, z0: c.z + 0.04, z1: c.z + 0.96, crate: c });
  return out;
}

// Push a circle out of an axis-aligned rectangle. Returns the rectangle if touched.
function resolve(p, r, b) {
  const cx = Math.max(b.x0, Math.min(p.x, b.x1));
  const cz = Math.max(b.z0, Math.min(p.z, b.z1));
  const dx = p.x - cx, dz = p.z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return false;
  if (d2 > 1e-10) {
    const d = Math.sqrt(d2), k = (r - d) / d;
    p.x += dx * k; p.z += dz * k;
  } else {
    // Centre inside the box: leave by the nearest side.
    const opts = [[p.x - b.x0 + r, -1, 0], [b.x1 - p.x + r, 1, 0], [p.z - b.z0 + r, 0, -1], [b.z1 - p.z + r, 0, 1]];
    opts.sort((a, c) => a[0] - c[0]);
    p.x += opts[0][1] * opts[0][0]; p.z += opts[0][2] * opts[0][0];
  }
  return true;
}

function crateTargetFree(s, i, j) {
  const W = s.W, ty = typeAt(W, i, j);
  if (ty === 'water') return true;
  if (ty !== 'ground') return false;
  if (W.crates.some((c) => !c.sunk && c.i === i && c.j === j)) return false;
  if (W.flakes.some((f) => !f.taken && f.i === i && f.j === j)) return false;
  return true;
}

export function step(s, input, dt) {
  s.events.length = 0;
  if (s.state !== 'play') return;
  const W = s.W, P = s.player;
  s.time += dt;

  // --- the sun
  if (s.mode === 'free') {
    let dir = input.sun || 0;
    if (input.sunTarget != null) {
      const diff = input.sunTarget - s.t;
      dir = Math.abs(diff) < 0.004 ? 0 : Math.sign(diff) * Math.min(1, Math.abs(diff) / (DIAL_SPEED * dt));
    }
    s.t = Math.max(s.tMin, Math.min(s.tMax, s.t + dir * DIAL_SPEED * dt));
    s.turning = dir !== 0 && s.t > s.tMin && s.t < s.tMax;
  } else if (s.mode === 'auto') {
    s.t += s.tDir * s.def.sun.auto * dt;
    if (s.t > s.tMax) { s.t = s.tMax; s.tDir = -1; }
    if (s.t < s.tMin) { s.t = s.tMin; s.tDir = 1; }
  }
  s.sun = sunAt(s.t, s.eMax);
  for (const c of W.clouds) c.pos += c.speed * dt;
  currentBoxes(W, s.boxes);

  // --- gates follow their solar panels
  s.groupLit = updatePanels(W, s.sun.dir, s.boxes);
  for (const d of W.doors) {
    const want = s.groupLit[d.group] ? 1 : 0;
    if (want > d.open) {
      if (d.open === 0) s.events.push({ type: 'door', open: true });
      d.open = Math.min(1, d.open + dt * 1.6);
    } else if (want < d.open) {
      // A gate cannot close on the snowman.
      const inside = P.x + 0.2 > d.i && P.x - 0.2 < d.i + 1 && P.z + 0.2 > d.j && P.z - 0.2 < d.j + 1;
      if (!inside) {
        if (d.open === 1) s.events.push({ type: 'door', open: false });
        d.open = Math.max(0, d.open - dt * 1.6);
      }
    }
  }

  // --- water freezes in shade, thaws in sun
  for (const q of W.water) {
    if (q.raft) continue;
    const shade = blocked(q.i + 0.5, 0.02, q.j + 0.5, s.sun.dir, s.boxes);
    const before = q.ice;
    q.ice = shade ? Math.min(1, q.ice + dt / FREEZE_TIME) : Math.max(0, q.ice - dt / THAW_TIME);
    if (before < 0.5 && q.ice >= 0.5) s.events.push({ type: 'freeze', x: q.i + 0.5, z: q.j + 0.5 });
    if (before >= 0.5 && q.ice < 0.5) s.events.push({ type: 'thaw', x: q.i + 0.5, z: q.j + 0.5 });
  }

  // --- movement
  let mx = input.mx || 0, mz = input.mz || 0;
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }
  const scale = scaleOf(P.hp);
  const speed = 2.9 + (1 - scale) * 1.6;
  const k = Math.min(1, dt * 14);
  P.vx += (mx * speed - P.vx) * k;
  P.vz += (mz * speed - P.vz) * k;
  P.moving = Math.hypot(P.vx, P.vz) / speed;
  if (len > 0.1) {
    const target = Math.atan2(mx, mz);
    let diff = target - P.face;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    P.face += diff * Math.min(1, dt * 12);
  }
  const r = radiusOf(P.hp);
  const sol = solids(s);
  let touchedCrate = null, touchedHole = false;
  for (const axis of ['x', 'z']) {
    P[axis] += (axis === 'x' ? P.vx : P.vz) * dt;
    for (const b of sol) {
      if (resolve(P, r, b)) {
        if (b.crate) touchedCrate = b.crate;
        if (b.hole) touchedHole = true;
      }
    }
  }
  P.x = Math.max(r, Math.min(W.w - r, P.x));
  P.z = Math.max(r, Math.min(W.h - r, P.z));
  if (touchedHole && len > 0.1 && !s.holeHinted) { s.holeHinted = true; s.events.push({ type: 'hole' }); }

  // --- pushing crates, one cell at a time along the way you walk
  const ax = Math.abs(mx) > Math.abs(mz) * 1.6 ? Math.sign(mx) : 0;
  const az = Math.abs(mz) > Math.abs(mx) * 1.6 ? Math.sign(mz) : 0;
  if (touchedCrate && (ax || az) && touchedCrate.x === touchedCrate.i && touchedCrate.z === touchedCrate.j) {
    const c = touchedCrate;
    const facing = ax ? Math.sign(c.i + 0.5 - P.x) === ax && Math.abs(P.z - (c.j + 0.5)) < 0.45
      : Math.sign(c.j + 0.5 - P.z) === az && Math.abs(P.x - (c.i + 0.5)) < 0.45;
    if (facing && s.push.dx === ax && s.push.dz === az && s.push.c === c) s.push.t += dt;
    else s.push = { t: 0, dx: ax, dz: az, c };
    if (facing && s.push.t > 0.18 && crateTargetFree(s, c.i + ax, c.j + az)) {
      c.i += ax; c.j += az; s.push.t = 0;
      s.events.push({ type: 'push' });
    }
  } else s.push.t = 0;
  for (const c of W.crates) {
    if (c.sunk) continue;
    const sp = dt * 4.5;
    c.x += Math.max(-sp, Math.min(sp, c.i - c.x));
    c.z += Math.max(-sp, Math.min(sp, c.j - c.z));
    if (c.x === c.i && c.z === c.j && typeAt(W, c.i, c.j) === 'water') {
      const q = waterAt(W, c.i, c.j);
      if (!q.raft) { q.raft = true; q.ice = 1; c.sunk = true; s.events.push({ type: 'raft', x: c.i + 0.5, z: c.j + 0.5 }); }
    }
  }

  // --- sunlight melts the snowman
  P.lit = litFraction(P.x, P.z, r, s.sun.dir, s.boxes);
  P.hp -= P.lit * s.melt * s.sun.strength * dt;

  // --- pick-ups, goal, failure
  for (const f of W.flakes) {
    if (!f.taken && Math.hypot(P.x - f.x, P.z - f.z) < 0.45) {
      f.taken = true; s.flakes++;
      P.hp = Math.min(100, P.hp + FLAKE_HEAL);
      s.events.push({ type: 'flake', x: f.x, z: f.z });
    }
  }
  const ci = Math.floor(P.x), cj = Math.floor(P.z);
  if (typeAt(W, ci, cj) === 'water') {
    const q = waterAt(W, ci, cj);
    if (!q.raft && q.ice < 0.35) return lose(s, 'water');
  }
  if (P.hp <= 0) { P.hp = 0; return lose(s, 'melt'); }
  if (Math.hypot(P.x - W.goal.x, P.z - W.goal.z) < 0.42) {
    s.state = 'won';
    s.events.push({ type: 'win' });
  }
}

function lose(s, reason) {
  s.state = 'lost'; s.reason = reason;
  s.events.push({ type: 'lose', reason });
}

export function starsFor(s) {
  if (s.state !== 'won') return 0;
  let n = 1;
  if (s.flakes === s.W.flakes.length) n++;
  if (s.player.hp >= (s.def.keep ?? 50)) n++;
  return n;
}
