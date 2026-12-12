// Plays runs with a simple bot and reports how far it gets. Used to catch rule bugs and check balance.
//   node tools/bot.mjs [runs=20] [hero=ria] [skill=1] [mode=act1] [gear=json]   skill 0..1: how well it dodges
import { Game } from '../src/game/sim.js';
import { ARENA_W as W, ARENA_H as H } from '../src/game/data.js';
import { FLOOR } from '../src/game/rooms.js';

const runs = +(process.argv[2] || 20), heroId = process.argv[3] || 'ria', skill = +(process.argv[4] ?? 1);
const mode = process.argv[5] || 'act1', gear = process.argv[6] ? JSON.parse(process.argv[6]) : null;

function pathDir(g, tx, tz) {
  // BFS from target over floor, step to lowest neighbour
  const f = new Int16Array(W * H).fill(999);
  const ti = Math.min(W - 1, Math.max(0, Math.floor(tx))), tj = Math.min(H - 1, Math.max(0, Math.floor(tz)));
  const q = [tj * W + ti]; f[q[0]] = 0;
  for (let h = 0; h < q.length; h++) {
    const k = q[h], x = k % W, z = (k / W) | 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
      const nk = nz * W + nx;
      if (f[nk] !== 999 || g.grid[nk] !== FLOOR) continue;
      f[nk] = f[k] + 1; q.push(nk);
    }
  }
  const p = g.p, x = Math.floor(p.x), z = Math.floor(p.z);
  if (f[z * W + x] <= 1) return [tx - p.x, tz - p.z];
  let best = null, bv = f[z * W + x];
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, nz = z + dz;
    if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
    if (f[nz * W + nx] < bv) { bv = f[nz * W + nx]; best = [nx + 0.5 - p.x, nz + 0.5 - p.z]; }
  }
  return best || [tx - p.x, tz - p.z];
}

function think(g, rng) {
  const p = g.p;
  if (g.cleared) {
    const pr = g.props.find((q) => !q.used && q.type !== 'shop');
    if (pr) return { mx: pr.x - p.x, mz: pr.z - p.z };
    const d = g.doors.find((q) => q.kind !== 'elite') || g.doors[0];
    if (!d) return {};
    const [mx, mz] = p.z < 1.2 ? [d.x - p.x, -1] : pathDir(g, d.x, 0.5);
    return { mx, mz };
  }
  // dodge: the most threatening bullet or bomb
  let threat = null, td = 1e9;
  for (const b of g.bullets) {
    const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz);
    const sp = Math.hypot(b.vx, b.vz) || 1;
    const closing = (dx * b.vx + dz * b.vz) / sp;
    if (closing <= 0 || d > 3) continue;
    const perp = Math.abs(dx * b.vz - dz * b.vx) / sp;
    if (perp < 0.7 && d < td) { td = d; threat = { x: -b.vz, z: b.vx, d, side: Math.sign(dx * b.vz - dz * b.vx) || 1 }; }
  }
  for (const L of g.lasers) {
    const ox = L.owner.x, oz = L.owner.z, dx = Math.sin(L.a), dz = Math.cos(L.a);
    const t = (p.x - ox) * dx + (p.z - oz) * dz, side = (p.x - ox) * dz - (p.z - oz) * dx;
    if (t > 0 && t < (L.len || 99) && Math.abs(side) < 1.0) threat = { x: dz, z: -dx, d: L.warn > 0 ? 1 : 0.5, side: Math.sign(side) || 1 };
  }
  for (const m of g.bombs) if (Math.hypot(p.x - m.x, p.z - m.z) < m.r + 0.4) { threat = { x: p.x - m.x, z: p.z - m.z, d: 0.5, side: 1 }; }
  for (const e of g.enemies) {
    if (e.dead || e.spawnT > 0) continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d < e.r + 1.2) threat = { x: p.x - e.x, z: p.z - e.z, d: 0.6, side: 1, run: true };
  }
  if (threat && rng() < skill) {
    const dash = threat.d < 0.9 && p.charges > 0 && rng() < 0.5;
    // lean toward open ground so it does not run itself into a corner
    let mx = threat.x * threat.side, mz = threat.z * threat.side;
    const l = Math.hypot(mx, mz) || 1;
    mx = mx / l + (W / 2 - p.x) * 0.12; mz = mz / l + (H * 0.6 - p.z) * 0.08;
    return { mx, mz, dash };
  }
  // no clear shot: walk toward the target for a moment
  const t = g.target();
  if (t && !g.sight(p, t)) { g.blind = (g.blind || 0) + 1; } else g.blind = 0;
  if (g.blind > 20) { const [mx, mz] = pathDir(g, t.x, t.z); return { mx, mz }; }
  return {};
}

const results = [];
for (let r = 0; r < runs; r++) {
  let seed = 1000 + r;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const g = new Game({ heroId, talents: {}, gear, mode, seed: 77 + r });
  const dt = 1 / 30;
  let t = 0, guard = 0;
  while (g.state !== 'dead' && !g.won && t < 60 * (mode === 'endless' ? 120 : 40) && guard < 200000) {
    guard++;
    // cards
    while (g.pendingCards > 0 || g.extraCards.length) {
      const opt = g.extraCards.length ? g.cards(g.extraCards.shift().minRarity) : (g.pendingCards--, g.cards());
      if (opt.length) g.take(opt[0].id);
    }
    if (g.state === 'door') { g.goThrough(); continue; }
    const shop = g.props.find((q) => q.type === 'shop');
    if (shop && !shop.done) { shop.done = true; shop.stock.forEach((_, i) => g.buy(i)); }
    const inp = think(g, rng);
    if (g.p.ult >= 1 && g.enemies.length >= 3) inp.ult = true;
    g.update(dt, inp);
    t += dt;
  }
  results.push({ room: g.floor, loot: g.loot.length, boss: g.bossesBeaten, lvl: g.level, won: !!g.won, t: Math.round(t), kills: g.kills, gold: g.gold, hp: Math.round(g.p.hp), skills: Object.keys(g.owned).length });
}
const avg = (k) => (results.reduce((a, b) => a + b[k], 0) / results.length).toFixed(1);
console.log(`${mode} hero ${heroId} skill ${skill}: reached room avg ${avg('room')}, loot ${avg('loot')}, wins ${results.filter((r) => r.won).length}/${runs}, level ${avg('lvl')}, time ${avg('t')}s, kills ${avg('kills')}`);
console.log(results.map((r) => r.room).sort((a, b) => a - b).join(' '));
