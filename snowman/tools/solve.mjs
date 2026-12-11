// Level checker. For each level, finds the route to the igloo that melts the
// snowman least, letting it walk and turn the sun (time is split into steps).
// It also reports the best you can do without ever touching the sun, so a
// level that is meant to need the dial can be seen to need it.
//
//   node tools/solve.mjs            all levels
//   node tools/solve.mjs 3          level 3, with shadow maps
//   node tools/solve.mjs 3 0.2 0.5  level 3, shadow maps at these times
import { LEVELS } from '../src/game/levels.js';
import {
  buildWorld, sunAt, currentBoxes, litFraction, blocked, updatePanels, typeAt,
  DIAL_SPEED, BASE_RADIUS, HOLE_HP,
} from '../src/game/world.js';

const N = 60; // time steps across the day
const SPEED = 2.9;

function frames(def) {
  const W = buildWorld(def);
  const sun = def.sun || {};
  const tMin = sun.min ?? 0, tMax = sun.max ?? 1;
  const out = [];
  for (let k = 0; k <= N; k++) {
    const t = tMin + ((tMax - tMin) * k) / N;
    const S = sunAt(t, sun.eMax);
    // gates: decide with gates closed, then open the ones whose panels are lit
    for (const d of W.doors) d.open = 0;
    let boxes = currentBoxes(W, []);
    const g = updatePanels(W, S.dir, boxes);
    for (const d of W.doors) d.open = g[d.group] ? 1 : 0;
    boxes = currentBoxes(W, []);
    const lit = [], pass = [];
    for (let j = 0; j < W.h; j++) for (let i = 0; i < W.w; i++) {
      const ty = typeAt(W, i, j);
      lit.push(litFraction(i + 0.5, j + 0.5, BASE_RADIUS, S.dir, boxes));
      let p = ['ground', 'goal', 'hole', 'door'].includes(ty);
      if (ty === 'door') p = W.doors.find((d) => d.i === i && d.j === j).open === 1;
      if (ty === 'water') p = blocked(i + 0.5, 0.02, j + 0.5, S.dir, boxes);
      if (W.crates.some((c) => c.i === i && c.j === j)) p = false;
      pass.push(p);
    }
    out.push({ t, S, lit, pass, rate: (def.melt ?? 9) * S.strength, gates: g });
  }
  return { W, out, tMin, tMax };
}

function solve(def, fixedK = null) {
  const { W, out, tMin, tMax } = frames(def);
  const idx = (i, j, k) => (k * W.h + j) * W.w + i;
  const dist = new Float64Array((N + 1) * W.w * W.h).fill(Infinity);
  const heap = [];
  const push = (d, i, j, k) => {
    heap.push([d, i, j, k]);
    let n = heap.length - 1;
    while (n > 0) { const p = (n - 1) >> 1; if (heap[p][0] <= heap[n][0]) break; [heap[p], heap[n]] = [heap[n], heap[p]]; n = p; }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last; let n = 0;
      for (;;) {
        const l = 2 * n + 1, r = l + 1; let m = n;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === n) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m;
      }
    }
    return top;
  };
  const si = Math.floor(W.start.x), sj = Math.floor(W.start.z);
  const t0 = def.sun?.t ?? 0.5;
  const k0 = Math.round(((t0 - tMin) / (tMax - tMin || 1)) * N);
  const mode = def.sun?.auto ? 'auto' : def.sun?.locked ? 'locked' : 'free';
  const startK = fixedK ?? k0;
  dist[idx(si, sj, startK)] = 0; push(0, si, sj, startK);
  const dtStep = (tMax - tMin) / N / DIAL_SPEED;
  const flakeBest = W.flakes.map(() => Infinity);
  let best = Infinity, bestK = -1;
  while (heap.length) {
    const [d, i, j, k] = pop();
    if (d > dist[idx(i, j, k)]) continue;
    if (d >= 100) break;
    const F = out[k], c = j * W.w + i;
    W.flakes.forEach((f, n) => { if (f.i === i && f.j === j) flakeBest[n] = Math.min(flakeBest[n], d); });
    if (i === W.goal.i && j === W.goal.j) { if (d < best) { best = d; bestK = k; } continue; }
    const tryGo = (ni, nj, nk, cost) => {
      if (ni < 0 || nj < 0 || ni >= W.w || nj >= W.h || nk < 0 || nk > N) return;
      const nc = nj * W.w + ni;
      if (!out[nk].pass[nc] || !out[k].pass[c]) return;
      let nd = d + cost;
      if (typeAt(W, ni, nj) === 'hole') nd = Math.max(nd, 100 - HOLE_HP);
      if (nd < dist[idx(ni, nj, nk)]) { dist[idx(ni, nj, nk)] = nd; push(nd, ni, nj, nk); }
    };
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const diag = di && dj;
      if (diag && (!F.pass[j * W.w + i + di] || !F.pass[(j + dj) * W.w + i])) continue;
      const len = diag ? Math.SQRT2 : 1;
      tryGo(i + di, j + dj, k, (F.rate * (F.lit[c] + F.lit[(j + dj) * W.w + i + di]) / 2 * len) / SPEED);
    }
    if (mode === 'free' && fixedK == null) {
      for (const dk of [1, -1]) {
        const nk = k + dk; if (nk < 0 || nk > N) continue;
        tryGo(i, j, nk, (out[k].rate * out[k].lit[c] + out[nk].rate * out[nk].lit[c]) / 2 * dtStep);
      }
    }
  }
  return { best, t: bestK >= 0 ? out[bestK].t : null, flakeBest };
}

function show(def, ts) {
  const { W, out, tMin, tMax } = frames(def);
  for (const t of ts) {
    const k = Math.round(((t - tMin) / (tMax - tMin || 1)) * N);
    const F = out[Math.max(0, Math.min(N, k))];
    console.log(`\n  t=${F.t.toFixed(2)} elev ${F.S.elevDeg.toFixed(0)}°  melt ${F.rate.toFixed(1)}/s  gates ${F.gates}`);
    for (let j = 0; j < W.h; j++) {
      let line = '  ';
      for (let i = 0; i < W.w; i++) {
        const ch = def.map[j][i] || '.';
        const c = j * W.w + i;
        if ('1234TUOPpBG'.includes(ch)) line += ch;
        else if (ch === '~') line += F.pass[c] ? '=' : '~';
        else if (ch === 'D' || ch === 'd') line += F.pass[c] ? '_' : ch;
        else if (ch === 'S' || ch === '*') line += ch;
        else line += F.lit[c] === 0 ? '░' : F.lit[c] === 1 ? ' ' : '▒';
      }
      console.log(line);
    }
  }
}

const [, , only, ...times] = process.argv;
for (const def of LEVELS) {
  if (only && String(def.id) !== only) continue;
  const free = solve(def);
  const mode = def.sun?.auto ? 'auto' : def.sun?.locked ? 'locked' : 'free';
  let fixed = { best: Infinity, t: null };
  if (mode === 'free') {
    for (let k = 0; k <= N; k += 2) {
      const r = solve(def, k);
      if (r.best < fixed.best) fixed = r;
    }
  }
  const f = (v) => (v === Infinity ? '  ✗ ' : v.toFixed(1).padStart(5));
  console.log(
    `${String(def.id).padStart(2)} ${def.name.padEnd(12)} ${mode.padEnd(6)} melt to igloo ${f(free.best)}` +
      (mode === 'free' ? `  | sun never turned ${f(fixed.best)}${fixed.t != null ? ` (t=${fixed.t.toFixed(2)})` : ''}` : '') +
      `  | flakes ${free.flakeBest.map(f).join(' ')}`,
  );
  if (only) show(def, times.length ? times.map(Number) : [0.1, 0.3, 0.5, 0.7, 0.9]);
}
