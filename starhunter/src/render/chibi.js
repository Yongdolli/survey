// Original anime-style chibi characters, built in code: painted faces, locks of hair,
// outfits, weapons and a small procedural animator. Heroes, human enemies and most bosses.
import * as THREE from 'three';
import { Part, instantiate, soft, cyl, cone, cap, torus, lathe, gem, star, shape, lock } from './toon.js';

const PI = Math.PI;
const R = 0.235;                 // head radius
const HY = 0.205;                // head centre above the neck
const C = [0, HY, 0];            // head centre in head space
const at = (x, y, z) => [x * R, HY + y * R, z * R];

// ---------------------------------------------------------------- painted faces
const faceCache = new Map();
export function faceTexture(f, expr) {
  const key = [f.eyes, f.style || '', f.mouth || '', expr, f.brow || ''].join('|');
  let t = faceCache.get(key);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 192;
  const g = c.getContext('2d');
  g.lineCap = 'round'; g.lineJoin = 'round';
  const ink = '#2a1a2e';
  const sharp = f.style === 'sharp' || expr === 'angry';
  const ey = 84;
  for (const s of [-1, 1]) {
    const x = 128 + s * 50;
    g.strokeStyle = ink; g.fillStyle = ink;
    if (expr === 'open' || expr === 'angry') {
      const rx = sharp ? 23 : 25, ry = sharp ? 24 : 32;
      g.save();
      g.beginPath();
      if (sharp) { // the upper lid cuts the eye on a slant
        g.moveTo(x - 34, ey - (s < 0 ? 30 : 6)); g.lineTo(x + 34, ey - (s < 0 ? 6 : 30)); g.lineTo(x + 34, ey + 44); g.lineTo(x - 34, ey + 44);
      } else g.rect(x - 34, ey - 40, 68, 84);
      g.clip();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(x, ey, rx, ry, 0, 0, PI * 2); g.fill();
      const iris = g.createLinearGradient(0, ey - ry, 0, ey + ry);
      iris.addColorStop(0, '#1d1230'); iris.addColorStop(0.45, f.eyes); iris.addColorStop(1, '#ffffff');
      g.fillStyle = iris;
      g.beginPath(); g.ellipse(x - s * 2, ey + 2, rx - 6, ry - 4, 0, 0, PI * 2); g.fill();
      g.strokeStyle = '#1d1230'; g.lineWidth = 3; g.stroke();
      g.fillStyle = '#1d1230';
      g.beginPath(); g.ellipse(x - s * 2, ey + 1, 8, sharp ? 9 : 13, 0, 0, PI * 2); g.fill();
      g.restore();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(x - 9, ey - (sharp ? 6 : 13), sharp ? 6 : 9, 0, PI * 2); g.fill();
      g.beginPath(); g.arc(x + 8, ey + (sharp ? 10 : 15), 4.5, 0, PI * 2); g.fill();
      // upper lash with a flick at the outer corner
      g.strokeStyle = ink; g.lineWidth = 9;
      g.beginPath();
      if (sharp) { g.moveTo(x + s * 31, ey - 30); g.lineTo(x - s * 24, ey - 9); }
      else { g.moveTo(x - s * 25, ey - 22); g.quadraticCurveTo(x + s * 2, ey - 43, x + s * 27, ey - 20); g.lineTo(x + s * 34, ey - 29); }
      g.stroke();
    } else if (expr === 'blink') {
      g.lineWidth = 8; g.beginPath(); g.moveTo(x - 25, ey + 4); g.quadraticCurveTo(x, ey + 20, x + 25, ey + 4); g.stroke();
    } else if (expr === 'happy') {
      g.lineWidth = 9; g.beginPath(); g.moveTo(x - 24, ey + 12); g.quadraticCurveTo(x, ey - 20, x + 24, ey + 12); g.stroke();
    } else if (expr === 'hurt') {
      g.lineWidth = 9; g.beginPath(); g.moveTo(x - s * 18, ey - 18); g.lineTo(x + s * 12, ey); g.lineTo(x - s * 18, ey + 18); g.stroke();
    } else if (expr === 'dead') {
      g.lineWidth = 9; g.beginPath(); g.moveTo(x - 17, ey - 17); g.lineTo(x + 17, ey + 17); g.moveTo(x + 17, ey - 17); g.lineTo(x - 17, ey + 17); g.stroke();
    }
    // brows
    g.strokeStyle = f.brow || ink; g.lineWidth = 5;
    g.beginPath();
    if (sharp) { g.moveTo(x + s * 26, 32); g.lineTo(x - s * 20, 52); }
    else if (expr === 'hurt') { g.moveTo(x + s * 22, 46); g.lineTo(x - s * 18, 34); }
    else { g.moveTo(x - s * 18, 40); g.quadraticCurveTo(x + s * 4, 30, x + s * 24, 38); }
    g.stroke();
    // blush
    if (!sharp && f.style !== 'pale') {
      g.fillStyle = 'rgba(255, 96, 120, 0.38)';
      g.beginPath(); g.ellipse(128 + s * 76, 128, 19, 9, 0, 0, PI * 2); g.fill();
      g.strokeStyle = 'rgba(214, 60, 96, 0.55)'; g.lineWidth = 2.5;
      for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(128 + s * 76 + k * 9 + 3, 123); g.lineTo(128 + s * 76 + k * 9 - 3, 133); g.stroke(); }
    }
  }
  // mouth
  g.strokeStyle = ink; g.lineWidth = 5; g.fillStyle = '#c2415a';
  const my = 146;
  const mouth = expr === 'hurt' ? 'open' : expr === 'happy' ? 'grin' : f.mouth || 'smile';
  g.beginPath();
  if (mouth === 'smile') { g.moveTo(116, my); g.quadraticCurveTo(128, my + 10, 140, my); g.stroke(); }
  else if (mouth === 'flat') { g.moveTo(118, my + 4); g.lineTo(138, my + 4); g.stroke(); }
  else if (mouth === 'cat') { g.moveTo(114, my); g.quadraticCurveTo(121, my + 9, 128, my + 1); g.quadraticCurveTo(135, my + 9, 142, my); g.stroke(); }
  else if (mouth === 'grin') { g.moveTo(112, my - 2); g.quadraticCurveTo(128, my + 30, 144, my - 2); g.closePath(); g.fill(); g.stroke(); }
  else if (mouth === 'open') { g.ellipse(128, my + 6, 9, 11, 0, 0, PI * 2); g.fill(); g.stroke(); }
  else if (mouth === 'fang') { g.moveTo(112, my + 2); g.quadraticCurveTo(128, my + 12, 144, my); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(134, my + 6); g.lineTo(139, my + 16); g.lineTo(143, my + 3); g.fill(); g.stroke(); }
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  faceCache.set(key, t);
  return t;
}

// narrower toward the chin
function chin(geo, r) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = Math.max(0, -p.getY(i) / r);
    const s = 1 - k * k * 0.24;
    p.setX(i, p.getX(i) * s);
    p.setZ(i, p.getZ(i) * (1 - k * k * 0.12));
  }
  geo.computeVertexNormals();
  return geo;
}
const headGeo = () => chin(soft(R, 26, 20), R);
export function facePatch(r = R, { wide = 1.9, top = 0.34, tall = 0.48, deform = true } = {}) {
  const g = new THREE.SphereGeometry(r * 1.015, 24, 18, PI / 2 - wide / 2, wide, PI * top, PI * tall);
  return deform ? chin(g, r) : g;
}
export function faceMesh(geo, f, expr = 'open') {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: faceTexture(f, expr), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, toneMapped: false }));
  m.userData.face = true;
  m.name = 'face';
  m.renderOrder = 2;
  return m;
}

// ---------------------------------------------------------------- hair
function hairCap(part, color, { nape = -0.55, front = 0.42 } = {}) {
  const g = soft(R * 1.09, 28, 22);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), L = Math.hypot(x, y, z);
    const dy = y / L, dz = z / L;
    // tuck the parts that would cover the face or neck inside the head
    if ((dz > 0.3 && dy < front) || (dy < nape) || (dz > -0.05 && dy < -0.1)) p.setXYZ(i, x * 0.86, y * 0.86, z * 0.86);
  }
  g.computeVertexNormals();
  part.add(g, color, { p: C });
}
const L = (part, color, pts, w, o) => part.add(lock(pts.map((p) => at(...p)), w, { from: C, ...o }), color);

function bangs(part, color, dark, xs, { drop = 0.3, w = 0.052, sweep = 0 } = {}) {
  xs.forEach((x, i) => {
    const jit = (i % 2) * 0.14;
    L(part, i % 3 === 2 ? dark : color, [[x * 0.35 - sweep, 1.06, 0.45], [x * 0.85 - sweep * 0.3, 0.76, 0.95], [x + sweep, drop - jit, 1.02]], w);
  });
}
function sideLocks(part, color, len, { w = 0.05 } = {}) {
  for (const s of [-1, 1]) {
    L(part, color, [[s * 0.72, 0.68, 0.7], [s * 1.04, 0.05, 0.56], [s * 0.96, -len * 0.55, 0.55], [s * 0.86, -len, 0.62]], w);
    L(part, color, [[s * 0.92, 0.6, 0.3], [s * 1.12, -0.1, 0.2], [s * 1.0, -len * 0.7, 0.18]], w * 1.1);
  }
}

// each style fills the fixed hair and returns any swinging tails as [name, pivot, part]
const HAIR = {
  pony(h, c, d) {
    hairCap(h, c);
    bangs(h, c, d, [-0.74, -0.45, -0.16, 0.12, 0.42, 0.72]);
    sideLocks(h, c, 1.15);
    const t = new Part();
    const P = at(0, 0.62, -0.92);
    const rel = (p) => { const a = at(...p); return [a[0] - P[0], a[1] - P[1], a[2] - P[2]]; };
    for (const [x, len, col] of [[0, 1.9, c], [-0.32, 1.45, d], [0.32, 1.55, c], [-0.14, 1.2, c], [0.18, 1.0, d]]) {
      t.add(lock([rel([x * 0.2, 0.62, -0.92]), rel([x * 0.9, 1.0, -1.45]), rel([x * 1.5, 0.15, -1.95]), rel([x * 1.3, 0.62 - len, -1.6])], 0.075, { from: [0, -0.2, 0.3] }), col);
    }
    t.add(torus(0.045, 0.018), '#ffd25a', { p: rel([0, 0.7, -1.02]), r: [0.6, 0, 0] });
    // ahoge
    h.add(lock([at(0.02, 1.08, 0.1), at(0.1, 1.5, 0.3), at(0.42, 1.42, 0.5)], 0.02, { from: C }), c);
    return [['tailA', P, t]];
  },
  long(h, c, d) {
    hairCap(h, c);
    bangs(h, c, d, [-0.72, -0.44, -0.15, 0.16, 0.46, 0.73], { drop: 0.26 });
    sideLocks(h, c, 1.7);
    const t = new Part();
    const P = at(0, 0.1, -0.7);
    const rel = (p) => { const a = at(...p); return [a[0] - P[0], a[1] - P[1], a[2] - P[2]]; };
    [-0.85, -0.55, -0.25, 0.05, 0.35, 0.65, 0.88].forEach((x, i) => {
      t.add(lock([rel([x * 0.6, 0.6, -0.9]), rel([x * 1.15, -0.4, -1.08]), rel([x * 1.3, -1.6, -0.95]), rel([x * 1.55, -2.45 - (i % 2) * 0.25, -1.05])], 0.08, { from: [0, -0.3, 0.3] }), i % 2 ? d : c);
    });
    return [['tailA', P, t]];
  },
  spiky(h, c, d) {
    hairCap(h, c);
    bangs(h, c, d, [-0.68, -0.34, 0.02, 0.36, 0.68], { drop: 0.34, w: 0.066, sweep: 0.12 });
    sideLocks(h, c, 0.7, { w: 0.055 });
    const spikes = [[0, 1, -0.1], [-0.55, 0.85, 0], [0.55, 0.85, -0.1], [-0.95, 0.4, -0.2], [0.95, 0.4, -0.25], [0, 0.65, -0.85], [-0.6, 0.35, -0.85], [0.6, 0.35, -0.85], [0, -0.05, -1], [-0.45, -0.3, -0.85], [0.45, -0.3, -0.85], [0.28, 1, 0.3]];
    spikes.forEach(([x, y, z], i) => {
      L(h, i % 3 ? c : d, [[x * 0.75, y * 0.75, z * 0.75], [x * 1.35, y * 1.32, z * 1.35], [x * 1.8 + 0.2, y * 1.72 - 0.1, z * 1.8 - 0.25]], 0.1, { sharp: true });
    });
    return [];
  },
  short(h, c, d) {
    hairCap(h, c, { nape: -0.66 });
    bangs(h, c, d, [-0.66, -0.3, 0.08, 0.44, 0.74], { drop: 0.34, sweep: -0.18, w: 0.062 });
    sideLocks(h, c, 0.75);
    for (const x of [-0.7, -0.35, 0, 0.35, 0.7]) L(h, d, [[x * 0.6, 0.3, -1.0], [x, -0.45, -1.05], [x * 1.45, -0.8, -0.98]], 0.07);
    return [];
  },
  bob(h, c, d) {
    hairCap(h, c, { nape: -0.72 });
    bangs(h, c, d, [-0.7, -0.46, -0.22, 0.02, 0.26, 0.5, 0.72], { drop: 0.28 });
    for (const s of [-1, 1]) for (const [z, col] of [[0.55, c], [0.15, d], [-0.3, c], [-0.7, d]]) L(h, col, [[s * 0.7, 0.75, z * 0.8], [s * 1.12, 0, z], [s * 1.08, -0.72, z], [s * 0.8, -0.98, z + 0.12]], 0.07);
    for (const x of [-0.45, 0, 0.45]) L(h, c, [[x, 0.4, -1.0], [x * 1.1, -0.45, -1.08], [x * 0.9, -0.92, -0.86]], 0.075);
    return [];
  },
  buns(h, c, d) {
    hairCap(h, c);
    bangs(h, c, d, [-0.72, -0.46, -0.2, 0.2, 0.46, 0.72], { drop: 0.28 });
    sideLocks(h, c, 1.05);
    const out = [];
    for (const s of [-1, 1]) {
      h.add(soft(0.098, 16, 12), c, { p: at(s * 0.82, 0.86, -0.15) });
      h.add(torus(0.07, 0.02), '#ffd25a', { p: at(s * 0.74, 0.72, -0.13), r: [PI / 2, s * 0.75, 0] });
      const t = new Part();
      const P = at(s * 0.88, 0.62, -0.3);
      const rel = (p) => { const a = at(...p); return [a[0] - P[0], a[1] - P[1], a[2] - P[2]]; };
      for (const [k, col] of [[0, c], [1, d]]) t.add(lock([rel([s * 0.88, 0.62, -0.3]), rel([s * (1.5 + k * 0.2), -0.1, -0.4 - k * 0.2]), rel([s * (1.35 + k * 0.35), -1.0, -0.3]), rel([s * (1.7 + k * 0.1), -1.65 + k * 0.4, -0.25])], 0.06, { from: [0, -0.2, 0] }), col);
      out.push([s < 0 ? 'tailA' : 'tailB', P, t]);
    }
    return out;
  },
  swept(h, c, d) {
    hairCap(h, c);
    bangs(h, c, d, [-0.55, -0.22, 0.14, 0.5, 0.82], { drop: 0.18, sweep: 0.3, w: 0.066 });
    sideLocks(h, c, 0.9, { w: 0.045 });
    for (const [x, y] of [[-0.5, 0.8], [0, 0.9], [0.5, 0.75], [-0.3, 0.3], [0.3, 0.3]]) L(h, y > 0.5 ? c : d, [[x * 0.7, y, -0.55], [x, y * 0.9, -1.25], [x * 1.3, y * 0.4 - 0.2, -1.65]], 0.075);
    const t = new Part();
    const P = at(0, -0.35, -0.9);
    const rel = (p) => { const a = at(...p); return [a[0] - P[0], a[1] - P[1], a[2] - P[2]]; };
    t.add(lock([rel([0, -0.35, -0.9]), rel([0.1, -1.1, -1.3]), rel([-0.15, -2.1, -1.35])], 0.045, { from: [0, -0.3, 0.3] }), c);
    return [['tailA', P, t]];
  },
  none() { return []; },
};

// ---------------------------------------------------------------- outfit
function buildTorso(u, o) {
  const profile = [[0.001, 0], [0.098, 0.004], [0.09, 0.06], [0.108, 0.135], [0.098, 0.185], [0.045, 0.222], [0.001, 0.228]];
  u.add(lathe(profile), o.top, { s: [1, 1, 0.8] });
  u.add(cyl(0.035, 0.038, 0.05), o.skin, { p: [0, 0.232, 0] });
  u.add(torus(0.093, 0.014), o.belt || o.trim, { p: [0, 0.048, 0], r: [PI / 2, 0, 0], s: [1, 0.8, 1] });
  u.add(gem(0.022), '#ffd25a', { p: [0, 0.048, 0.085], s: [1, 1, 0.6] });
  // collar and a placket down the front
  u.add(torus(0.052, 0.016), o.trim, { p: [0, 0.205, 0.004], r: [PI / 2 - 0.18, 0, 0] });
  if (o.inner) u.add(soft(0.05), o.inner, { p: [0, 0.14, 0.058], s: [0.8, 1.4, 0.65] });
  if (o.ribbon) {
    for (const s of [-1, 1]) u.add(cone(0.034, 0.07, 4), o.ribbon, { p: [s * 0.033, 0.178, 0.092], r: [0, 0, s * PI / 2], s: [1, 1, 0.45] });
    u.add(soft(0.016), '#ffd25a', { p: [0, 0.178, 0.098] });
  }
  if (o.skirt) {
    const len = o.skirtLen || 0.085;
    u.add(lathe([[0.092, 0.062], [0.11 + len * 0.95, 0.052 - len * 1.4], [0.1 + len * 0.9, 0.044 - len * 1.4], [0.086, 0.04]], 20), o.skirt, { s: [1, 1, 0.9] });
    u.add(torus(0.106 + len * 0.92, 0.009, PI * 2, 40), o.trim, { p: [0, 0.05 - len * 1.4, 0], r: [PI / 2, 0, 0], s: [1, 0.9, 1] });
  }
  if (o.coat) {
    u.add(lathe([[0.1, 0.1], [0.14, -0.06], [0.175, -0.2], [0.165, -0.205], [0.13, -0.07], [0.092, 0.09]], 20, 0.55, PI * 2 - 1.1), o.coat);
    for (const s of [-1, 1]) u.add(cone(0.03, 0.09, 4), o.trim, { p: [s * 0.045, 0.165, 0.082], r: [0.2, 0, s * 2.6], s: [1, 1, 0.35] });
  }
  if (o.armor) {
    u.add(lathe([[0.001, 0.07], [0.105, 0.08], [0.122, 0.14], [0.11, 0.19], [0.05, 0.215]]), o.armor, { s: [1.02, 1, 0.84] });
    u.add(gem(0.032), o.gem || '#7ff0ff', { p: [0, 0.14, 0.104], s: [1, 1.3, 0.5] });
    for (const s of [-1, 1]) u.add(soft(0.075, 14, 10), o.armor, { p: [s * 0.135, 0.19, 0], s: [1.15, 0.8, 1] });
  }
  if (o.quiver) {
    u.add(cyl(0.048, 0.04, 0.24, 12), o.quiver, { p: [-0.03, 0.12, -0.125], r: [0, 0, 0.5] });
    u.add(torus(0.048, 0.01), '#ffd25a', { p: [-0.085, 0.222, -0.125], r: [PI / 2, 0.5, 0] });
    for (const [dx, dz] of [[-0.03, 0], [0, 0.022], [0.022, -0.012]]) {
      u.add(cyl(0.005, 0.005, 0.11, 5), '#8a5a36', { p: [-0.105 + dx, 0.265, -0.125 + dz], r: [0, 0, 0.5] });
      u.add(cone(0.026, 0.07, 4), o.trim, { p: [-0.132 + dx, 0.315, -0.125 + dz], r: [0, 0, 0.5 + PI] });
    }
  }
  if (o.scarf) {
    u.add(torus(0.068, 0.032), o.scarf, { p: [0, 0.215, 0], r: [PI / 2 - 0.1, 0, 0] });
    u.add(lock([[0.04, 0.215, -0.07], [0.1, 0.2, -0.2], [0.16, 0.12, -0.32], [0.24, 0.13, -0.4]], 0.052, { flat: 0.2, from: [0, -1, 0] }), o.scarf);
  }
  if (o.hood) u.add(new THREE.SphereGeometry(0.12, 18, 12, 0, PI * 2, 0, PI * 0.6), o.hood, { p: [0, 0.2, -0.09], r: [-2.25, 0, 0], s: [1.15, 0.9, 1] });
  if (o.fur) for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; u.add(soft(0.043, 8, 6), o.fur, { p: [Math.sin(a) * 0.11, 0.205 + Math.cos(a) * 0.008, Math.cos(a) * 0.085] }); }
}

function buildArm(s, o) {
  const a = new Part();
  const skin = o.skin, sleeve = o.sleeve || 'long', col = o.sleeveColor || o.top;
  if (sleeve === 'short') {
    a.add(soft(0.052), col, { p: [0, -0.012, 0] });
    a.add(cap(0.028, 0.1), skin, { p: [0, -0.09, 0] });
  } else if (sleeve === 'wide') {
    a.add(lathe([[0.001, 0.02], [0.042, 0.005], [0.05, -0.06], [0.078, -0.15], [0.066, -0.152], [0.001, -0.11]], 14), col);
    a.add(torus(0.07, 0.008), o.trim, { p: [0, -0.148, 0], r: [PI / 2, 0, 0] });
    a.add(cap(0.024, 0.06), skin, { p: [0, -0.14, 0] });
  } else {
    a.add(cap(0.038, 0.11), col, { p: [0, -0.07, 0] });
    a.add(cyl(0.043, 0.047, 0.035), o.trim, { p: [0, -0.135, 0] });
  }
  a.add(soft(0.038), o.glove || skin, { p: [0, -0.178, 0], s: [0.95, 1.05, 1] });
  if (o.armor) a.add(cyl(0.046, 0.04, 0.075), o.armor, { p: [0, -0.115, 0] });
  return a;
}

function buildLeg(s, o) {
  const l = new Part();
  l.add(cap(0.045, 0.11), o.legs || o.skin, { p: [0, -0.085, 0] });
  if (o.sock && s < 0) l.add(cyl(0.048, 0.047, 0.13), o.sock, { p: [0, -0.11, 0] });
  if (o.shorts) l.add(cyl(0.054, 0.058, 0.085), o.shorts, { p: [0, -0.04, 0] });
  const boot = o.boots || '#7a4b32';
  l.add(cyl(0.056, 0.052, 0.085), boot, { p: [0, -0.2, 0] });
  l.add(soft(0.06, 12, 10), boot, { p: [0, -0.232, 0.022], s: [0.95, 0.62, 1.35] });
  l.add(torus(0.056, 0.011), o.trim, { p: [0, -0.158, 0], r: [PI / 2, 0, 0] });
  return l;
}

// ---------------------------------------------------------------- hats and extras on the head
const HATS = {
  witch(h, o) {
    const c = o.hat, y = HY + R * 0.82;
    h.add(cyl(R * 1.72, R * 1.78, 0.022, 28), c, { p: [0, y, -0.02], r: [-0.16, 0, 0] });
    h.add(cone(R * 0.9, 0.24, 24), c, { p: [0, y + 0.12, -0.04], r: [-0.16, 0, 0] });
    h.add(lock([[0, y + 0.19, -0.05], [0.02, y + 0.33, -0.1], [0.1, y + 0.37, -0.18], [0.21, y + 0.31, -0.24]], R * 0.3, { flat: 1, from: [0, -9, 0], n: 14, sides: 12, sharp: true }), c);
    h.add(torus(R * 0.8, 0.022), o.trim, { p: [0, y + 0.035, -0.025], r: [PI / 2 - 0.16, 0, 0] });
    h.glow(star(0.052, 0.024, 0.012), '#ffe27a', { p: [0.1, y + 0.07, R * 0.68], r: [-0.3, 0.4, 0.2] }, 1.6);
  },
  helmet(h, o) {
    h.add(new THREE.SphereGeometry(R * 1.14, 24, 16, 0, PI * 2, 0, PI * 0.42), o.hat, { p: [0, HY + 0.03, -0.01], r: [-0.22, 0, 0] });
    h.add(torus(R * 1.1, 0.024, PI * 2, 36), o.trim, { p: [0, HY + R * 0.42, -0.014], r: [PI / 2 - 0.22, 0, 0] });
    h.glow(soft(0.035), '#fff6c0', { p: at(0, 0.72, 1.06) }, 1.6);
  },
  knight(h, o) {
    // a closed helm: a dark slit with glowing eyes and two swept horns
    h.add(soft(R * 1.13, 26, 20), o.hat, { p: C });
    h.add(new THREE.SphereGeometry(R * 1.16, 20, 8, PI / 2 - 0.8, 1.6, PI * 0.45, PI * 0.14), '#171226', { p: C });
    for (const s of [-1, 1]) {
      h.glow(soft(0.026), o.eyeGlow || '#ff5a7a', { p: at(s * 0.36, -0.06, 1.14), s: [1.25, 0.75, 0.5] }, 3);
      h.add(lock([at(s * 0.95, 0.3, 0), at(s * 1.55, 0.75, -0.2), at(s * 1.6, 1.5, -0.3)], 0.048, { flat: 1, from: C }), o.trim);
    }
    h.add(lock([at(0, 1.05, 0.4), at(0, 1.55, -0.2), at(0, 1.1, -1.35), at(0, 0.3, -1.6)], 0.06, { flat: 0.4, from: C }), o.plume || o.trim);
  },
  crown(h, o) {
    const gold = o.crown || '#ffd24a';
    h.add(cyl(R * 0.56, R * 0.52, 0.045, 20, true), gold, { p: at(0, 1.1, 0) });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      h.add(cone(0.028, 0.09, 4), gold, { p: [Math.sin(a) * R * 0.55, HY + R * 1.33, Math.cos(a) * R * 0.55] });
      h.glow(gem(0.018), o.jewel || '#ff5a9a', { p: [Math.sin(a) * R * 0.56, HY + R * 1.1, Math.cos(a) * R * 0.56] });
    }
  },
  hood(h, o) {
    const g = new THREE.SphereGeometry(R * 1.2, 26, 20);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), L2 = Math.hypot(x, y, z);
      if (z / L2 > 0.42 && y / L2 < 0.55) p.setXYZ(i, x * 0.8, y * 0.8, z * 0.8);
      else if (y / L2 > 0.7 && z < 0) p.setXYZ(i, x, y * 1.08, z * 1.12);
    }
    g.computeVertexNormals();
    h.add(g, o.hat, { p: C });
    h.add(torus(R * 1.04, 0.022, PI * 1.5, 36), o.trim, { p: [0, HY + 0.01, R * 0.52], r: [0, 0, -PI * 0.25], s: [1, 1.02, 1] });
  },
  bandana(h, o) {
    h.add(new THREE.SphereGeometry(R * 1.13, 24, 12, 0, PI * 2, 0, PI * 0.36), o.hat, { p: C, r: [-0.14, 0, 0] });
    h.add(torus(R * 1.02, 0.025, PI * 2, 36), o.hat, { p: at(0, 0.45, 0), r: [PI / 2 - 0.16, 0, 0] });
    h.add(lock([at(0, 0.3, -1.1), at(0.35, 0.1, -1.5), at(0.6, -0.4, -1.55)], 0.04, { flat: 0.3, from: C }), o.hat);
  },
  nurse(h, o) {
    h.add(cyl(R * 0.68, R * 0.75, 0.1, 20), o.hat, { p: at(0, 0.98, 0.06), r: [-0.12, 0, 0] });
    for (const r of [0, PI / 2]) h.glow(new THREE.BoxGeometry(0.075, 0.022, 0.012), '#3fe28a', { p: at(0, 1.0, 0.84), r: [-0.12, 0, r] }, 1.4);
  },
  beret(h, o) {
    h.add(soft(R * 0.92, 20, 12), o.hat, { p: at(0.18, 0.86, -0.1), r: [0, 0, -0.22], s: [1.15, 0.45, 1.1] });
    h.add(cyl(0.012, 0.012, 0.05), o.trim, { p: at(0.3, 1.32, -0.1) });
  },
};
const ADDONS = {
  goggles(h, o) {
    h.add(torus(R * 1.13, 0.014, PI * 2, 36), '#7a5a48', { p: at(0, 0.5, -0.05), r: [PI / 2 - 0.32, 0, 0] });
    for (const s of [-1, 1]) {
      h.add(torus(0.048, 0.015), '#ffd25a', { p: at(s * 0.3, 0.78, 1.06), r: [-0.6, s * 0.25, 0] });
      h.glow(soft(0.042), o.lens || '#8ff0ff', { p: at(s * 0.3, 0.78, 1.04), r: [-0.6, s * 0.25, 0], s: [1, 1, 0.3] }, 1.2);
    }
  },
  mask(h, o) {
    h.add(chin(new THREE.SphereGeometry(R * 1.04, 22, 10, PI / 2 - 1.25, 2.5, PI * 0.63, PI * 0.2), R), o.mask, { p: C });
  },
  ears(h, o) {
    for (const s of [-1, 1]) {
      h.add(cone(0.075, 0.15, 4), o.ear, { p: at(s * 0.68, 1.12, -0.05), r: [0, s * 0.3, -s * 0.4] });
      h.add(cone(0.04, 0.09, 4), '#ffb6c8', { p: at(s * 0.68, 1.1, 0.12), r: [0, s * 0.3, -s * 0.4], s: [1, 1, 0.4] });
    }
  },
  elf(h, o) { for (const s of [-1, 1]) h.add(cone(0.038, 0.14, 8), o.skin, { p: at(s * 1.13, -0.18, 0), r: [0, 0, -s * 1.75], s: [1, 1, 0.5] }); },
  horns(h, o) { for (const s of [-1, 1]) h.add(lock([at(s * 0.55, 0.8, 0.45), at(s * 1.0, 1.35, 0.5), at(s * 0.95, 1.85, 0.2)], 0.046, { flat: 1, from: C }), o.horn || '#4a2a3a'); },
  halo(h, o) { h.glow(torus(0.14, 0.014), o.halo || '#ffe27a', { p: at(0, 1.62, -0.1), r: [PI / 2 - 0.25, 0, 0] }, 2.4); },
  sprout(h) {
    h.add(cyl(0.01, 0.012, 0.1), '#4e9a3a', { p: at(0, 1.2, 0) });
    for (const s of [-1, 1]) h.add(soft(0.062), '#7fd35a', { p: at(s * 0.3, 1.48, 0), r: [0, 0, s * 0.55], s: [1.25, 0.3, 0.75] });
  },
  flower(h, o) {
    for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; h.add(soft(0.03), o.flower || '#ff9ac4', { p: at(0.82 + Math.cos(a) * 0.17, 0.62 + Math.sin(a) * 0.17, 0.72), s: [1, 1, 0.5] }); }
    h.add(soft(0.022), '#ffe27a', { p: at(0.82, 0.62, 0.8) });
  },
  beard(h, o) {
    for (const [x, w] of [[-0.42, 0.06], [-0.15, 0.075], [0.15, 0.075], [0.42, 0.06]]) h.add(lock([at(x * 1.3, -0.72, 0.78), at(x, -1.05, 0.94), at(x * 0.7, -1.5, 0.82)], w * 0.9, { from: C }), o.beard);
  },
};

// ---------------------------------------------------------------- weapons, held in the hand
function weapon(kind, o) {
  const w = new Part();
  const wood = o.wood || '#8a5a36', metal = o.metal || '#dfe6f2', gold = '#ffd25a', glow = o.glowColor || '#7ff5c8';
  if (kind === 'bow') {
    for (const [r, t, col] of [[0.22, 0.018, wood], [0.232, 0.006, gold]]) w.add(torus(r, t, 2.3), col, { p: [0, 0.19 + (r - 0.22), 0], r: [0, -PI / 2, -PI / 2 - 1.15] });
    w.glow(cyl(0.004, 0.004, 0.4, 5), '#e8fff6', { p: [0, 0.1, 0], r: [PI / 2, 0, 0] }, 1.4);
    w.glow(gem(0.03), glow, { p: [0, -0.035, 0] });
    for (const s of [-1, 1]) w.add(cone(0.022, 0.08, 4), glow, { p: [0, 0.1, s * 0.215], r: [s * 2.2, 0, 0] });
  } else if (kind === 'staff') {
    w.add(cyl(0.015, 0.019, 0.56), wood, { p: [0, 0.07, 0.035] });
    w.add(torus(0.07, 0.014, PI * 1.45), gold, { p: [0, 0.42, 0.035], r: [0, 0, -PI * 0.22 - PI / 2] });
    w.glow(star(0.05, 0.023, 0.018), glow, { p: [0, 0.42, 0.035] });
    w.add(soft(0.022), gold, { p: [0, -0.22, 0.035] });
  } else if (kind === 'spear') {
    w.add(cyl(0.014, 0.014, 0.82), '#3b4a7a', { p: [0.015, 0.1, 0.03] });
    w.glow(gem(0.06), glow, { p: [0.015, 0.58, 0.03], s: [0.6, 2.0, 0.3] });
    for (const s of [-1, 1]) w.add(cone(0.028, 0.11, 4), gold, { p: [0.015 + s * 0.042, 0.48, 0.03], r: [0, 0, -s * 0.6] });
    w.add(torus(0.024, 0.01), gold, { p: [0.015, 0.47, 0.03], r: [PI / 2, 0, 0] });
  } else if (kind === 'gun') {
    w.add(cap(0.033, 0.11), '#3a3f55', { p: [0, -0.06, 0.035], r: [0, 0, 0] });
    w.add(cyl(0.02, 0.02, 0.15), metal, { p: [0, -0.16, 0.038] });
    w.add(cap(0.02, 0.06), wood, { p: [0, -0.005, 0], r: [0.5, 0, 0] });
    w.add(torus(0.026, 0.008), gold, { p: [0, -0.225, 0.038], r: [PI / 2, 0, 0] });
    w.glow(soft(0.018), glow, { p: [0, -0.07, 0.07] });
  } else if (kind === 'blade') {
    w.add(torus(0.16, 0.024, 3.6, 30), metal, { p: [0, -0.04, 0.17], r: [0, -PI / 2, -1.8], s: [1, 1, 0.45] });
    w.glow(torus(0.183, 0.008, 3.6, 30), glow, { p: [0, -0.04, 0.17], r: [0, -PI / 2, -1.8] });
    w.add(cap(0.022, 0.07), '#4a3a6a', { p: [0, 0, 0.01], r: [PI / 2, 0, 0] });
  } else if (kind === 'sword') {
    w.add(cap(0.018, 0.09), '#4a2a3a', { p: [0, -0.01, 0.03] });
    w.add(new THREE.BoxGeometry(0.15, 0.028, 0.035), gold, { p: [0, 0.055, 0.03] });
    w.add(lathe([[0.001, 0.07], [0.05, 0.09], [0.045, 0.44], [0.001, 0.54]], 4), metal, { p: [0, 0, 0.03], s: [1, 1, 0.3] });
    w.glow(new THREE.BoxGeometry(0.012, 0.34, 0.03), glow, { p: [0, 0.26, 0.03] });
  } else if (kind === 'axe') {
    w.add(cyl(0.017, 0.017, 0.46), wood, { p: [0, 0.1, 0.03] });
    for (const s of [-1, 1]) w.add(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 18, 1, false, -0.9, 1.8), metal, { p: [s * 0.015, 0.28, 0.03], r: [PI / 2, s * PI / 2, 0] });
    w.add(cone(0.028, 0.09, 6), gold, { p: [0, 0.37, 0.03] });
  } else if (kind === 'bomb') {
    w.add(soft(0.085, 16, 12), '#2b2b3d', { p: [0, -0.05, 0.05] });
    w.add(cyl(0.025, 0.025, 0.03), metal, { p: [0, 0.04, 0.05] });
    w.glow(soft(0.022), '#ffb03a', { p: [0.015, 0.075, 0.05] }, 3);
  }
  return w;
}
function shield(o) {
  const s = new Part();
  s.add(cyl(0.17, 0.17, 0.035, 26), o.shieldColor || '#6b7bd6', { p: [0, -0.13, 0.085], r: [PI / 2, 0, 0] });
  s.add(torus(0.17, 0.019, PI * 2, 34), '#ffd25a', { p: [0, -0.13, 0.085] });
  s.add(star(0.07, 0.032, 0.02), '#ffd25a', { p: [0, -0.13, 0.11] });
  return s;
}

// ---------------------------------------------------------------- the whole figure
export function buildHumanoid(o) {
  const root = new THREE.Group();
  const body = new THREE.Group(); body.name = 'body';
  root.add(body);
  const OUT = { outline: o.outline || 0.014 };

  for (const s of [-1, 1]) body.add(buildLeg(s, o).build(s < 0 ? 'legR' : 'legL', { ...OUT, position: [s * 0.062, 0.262, 0] }));

  const upper = new THREE.Group(); upper.name = 'upper'; upper.position.y = 0.262;
  body.add(upper);
  const torso = new Part(); buildTorso(torso, o);
  upper.add(torso.build('torso', OUT));

  if (o.cape) {
    const g = new THREE.PlaneGeometry(0.34, o.capeLen || 0.44, 8, 8).translate(0, -(o.capeLen || 0.44) / 2, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), k = -y / (o.capeLen || 0.44);
      p.setX(i, x * (0.75 + k * 0.75));
      p.setZ(i, -k * 0.11 + x * x * 1.4 + Math.sin(x * 38) * 0.018 * k);
    }
    g.computeVertexNormals();
    const c = new Part().flat(g, o.cape);
    if (o.capeTrim) c.flat(new THREE.BoxGeometry(0.46, 0.022, 0.005), o.capeTrim, { p: [0, -(o.capeLen || 0.44) + 0.012, -0.075] });
    upper.add(c.build('cape', { position: [0, 0.2, -0.095] }));
  }
  if (o.wings) {
    for (const s of [-1, 1]) {
      const w = new Part();
      const n = o.wings.n || 3;
      for (let k = 0; k < n; k++) {
        const a = 0.75 - k * 0.55, len = 0.55 - k * 0.09;
        const geo = gem(0.5).scale(len, 0.07, 0.03).translate(len * 0.55, 0, 0);
        if (o.wings.glow) w.glow(geo, o.wings.color, { r: [0, 0, a], s: [s, 1, 1] }, 1.5);
        else w.add(geo, o.wings.color, { r: [0, 0, a], s: [s, 1, 1] });
      }
      upper.add(w.build(s < 0 ? 'wingR' : 'wingL', { outline: o.wings.glow ? 0 : 0.012, position: [s * 0.06, 0.15, -0.13] }));
    }
  }

  for (const s of [-1, 1]) {
    const arm = buildArm(s, o).build(s < 0 ? 'armR' : 'armL', { ...OUT, position: [s * 0.128, 0.185, 0] });
    const held = s < 0 ? o.weapon : o.offhand;
    if (held === 'shield') arm.add(shield(o).build('held', { outline: 0.011 }));
    else if (held) {
      const h = weapon(held, o).build('held', { outline: 0.01 });
      h.position.y = -0.17;
      // long things lean away from the body so they never cross the face
      if (held === 'staff' || held === 'spear' || held === 'sword' || held === 'axe') h.rotation.z = -s * 0.42;
      if (held === 'staff' || held === 'spear' || held === 'blade') h.position.x = s * 0.03;
      if (o.weaponScale) h.scale.setScalar(o.weaponScale);
      arm.add(h);
    }
    upper.add(arm);
  }

  const head = new THREE.Group(); head.name = 'head'; head.position.y = 0.238;
  if (o.headScale) head.scale.setScalar(o.headScale);
  upper.add(head);
  const skull = new Part();
  skull.add(headGeo(), o.skin, { p: C });
  head.add(skull.build('skull', OUT));
  const hair = new Part();
  const tails = HAIR[o.hair || 'none'](hair, o.hairColor, o.hairDark || o.hairColor);
  if (o.hat && HATS[o.hatKind]) HATS[o.hatKind](hair, o);
  for (const k of o.addons || []) ADDONS[k](hair, o);
  if (hair.solid.length || hair.glows.length) head.add(hair.build('hair', { outline: 0.012 }));
  for (const [name, pivot, part] of tails) head.add(part.build(name, { outline: 0.012, position: pivot }));
  if (o.face) {
    const f = faceMesh(facePatch(), o.face);
    f.position.y = HY;
    head.add(f);
  }
  return root;
}

// ---------------------------------------------------------------- animation
const lerp = (a, b, k) => a + (b - a) * k;
export class Chibi {
  constructor(template, spec) {
    const c = instantiate(template);
    this.obj = c.obj; this.mats = c.mats; this.faceMat = c.face; this.spec = spec;
    this.n = {};
    for (const k of ['body', 'upper', 'head', 'legL', 'legR', 'armL', 'armR', 'tailA', 'tailB', 'cape', 'wingL', 'wingR']) this.n[k] = c.part(k);
    this.t = Math.random() * 10;
    this.blink = 2 + Math.random() * 3;
    this.expr = 'open';
    this.pose = { legL: 0, legR: 0, aLx: 0, aLz: 0.18, aRx: 0, aRz: -0.18, lean: 0, headX: 0, headZ: 0, twist: 0, y: 0 };
  }

  face(expr) {
    if (!this.faceMat || expr === this.expr) return;
    this.expr = expr;
    this.faceMat.map = faceTexture(this.spec.face, expr);
  }

  // mode: idle | run | dash | shoot | cast | throw | swing | charge | wind | stun | die | cheer
  animate(dt, mode, { k = 0, speed = 1, hurt = false } = {}) {
    this.t += dt;
    const t = this.t, n = this.n, w = this.spec.weapon;
    const P = { legL: 0, legR: 0, aLx: 0, aLz: 0.2, aRx: 0, aRz: -0.2, lean: 0, headX: 0, headZ: 0, twist: 0, y: 0 };
    const breathe = Math.sin(t * 2.6);
    let rate = 16;
    if (mode === 'idle') {
      P.y = breathe * 0.006; P.aLz = 0.22 + breathe * 0.04; P.aRz = -0.22 - breathe * 0.04; P.headZ = Math.sin(t * 1.1) * 0.04;
      if (w === 'gun') P.aRx = -0.3;
    } else if (mode === 'run') {
      const s = Math.sin(t * 13 * speed);
      P.legL = s * 0.95; P.legR = -s * 0.95; P.aLx = -s * 0.85; P.aRx = w ? s * 0.45 - 0.25 : s * 0.85;
      P.lean = 0.17; P.y = Math.abs(Math.cos(t * 13 * speed)) * 0.045; P.twist = s * 0.12;
    } else if (mode === 'dash') {
      P.lean = 0.75; P.legL = 0.9; P.legR = -0.7; P.aLx = 1.2; P.aRx = 1.2; P.aLz = 0.55; P.aRz = -0.55; P.headX = -0.45; rate = 30;
    } else if (mode === 'shoot') {
      if (w === 'bow') { P.aLx = -1.5; P.aLz = -0.3; P.aRx = -1.55; P.aRz = 0.05; P.twist = 0.12; }
      else if (w === 'spear' || w === 'blade' || w === 'bomb') { P.aRx = lerp(-3.0, -0.6, Math.min(1, k * 1.6)); P.aLx = -0.5; P.twist = lerp(-0.4, 0.35, k); P.lean = 0.12; }
      else if (w === 'staff') { P.aRx = -1.15; P.aLx = -1.2; P.aLz = -0.1; }
      else { P.aRx = -1.55; P.aRz = -0.05; P.aLx = w === 'gun' ? -0.3 : -1.55; }
      P.legL = 0.18; P.legR = -0.18; rate = 30;
    } else if (mode === 'cast') {
      P.aRx = -2.7; P.aLx = -2.4; P.aLz = 0.45; P.aRz = -0.45; P.headX = -0.18; P.y = 0.02 + Math.sin(t * 20) * 0.006;
    } else if (mode === 'swing') {
      P.aRx = lerp(-2.9, 0.3, k); P.aRz = -0.35; P.aLx = -0.6; P.twist = lerp(-0.55, 0.5, k); P.lean = 0.2; P.legL = 0.35; P.legR = -0.3; rate = 30;
    } else if (mode === 'wind') {
      P.aRx = -2.7; P.aLx = -0.9; P.lean = -0.15; P.twist = -0.35; P.y = Math.sin(t * 46) * 0.008;
    } else if (mode === 'charge') {
      const s = Math.sin(t * 20);
      P.legL = s * 1.1; P.legR = -s * 1.1; P.lean = 0.5; P.aRx = -1.4; P.aLx = 0.7; P.headX = -0.3;
    } else if (mode === 'stun') {
      P.headZ = Math.sin(t * 7) * 0.22; P.lean = Math.cos(t * 7) * 0.12; P.aLz = 0.5; P.aRz = -0.5;
    } else if (mode === 'cheer') {
      P.aLz = 2.55; P.aRz = -2.55; P.y = Math.abs(Math.sin(t * 7)) * 0.14; P.headX = -0.15; P.legL = Math.sin(t * 14) * 0.15; P.legR = -P.legL;
    } else if (mode === 'die') {
      P.aLz = 1.2; P.aRz = -1.2; P.legL = -0.3; P.legR = 0.15;
    }
    const q = this.pose, a = 1 - Math.exp(-dt * rate);
    for (const key in P) q[key] = lerp(q[key], P[key], a);

    n.legL.rotation.x = q.legL; n.legR.rotation.x = q.legR;
    n.armL.rotation.set(q.aLx, 0, q.aLz); n.armR.rotation.set(q.aRx, 0, q.aRz);
    n.upper.rotation.set(q.lean, q.twist, 0);
    n.head.rotation.set(q.headX - q.lean * 0.5, -q.twist * 0.7, q.headZ);
    n.body.position.y = q.y;
    if (mode === 'die') {
      this.fall = Math.min(1, (this.fall || 0) + dt * 3.2);
      const f = this.fall * this.fall;
      n.body.rotation.x = -f * PI / 2;
      n.body.position.y = f * 0.12;
    } else { this.fall = 0; n.body.rotation.x = 0; }
    // hair, cloth and wings trail behind the motion
    const fast = mode === 'run' ? 1 : mode === 'dash' || mode === 'charge' ? 1.7 : 0;
    this.drag = lerp(this.drag || 0, fast, 1 - Math.exp(-dt * 6));
    const d = this.drag;
    if (n.tailA) n.tailA.rotation.set(d * 0.6 + Math.sin(t * 3.1) * 0.05 + d * Math.sin(t * 13) * 0.08, 0, Math.sin(t * 1.9) * 0.06);
    if (n.tailB) n.tailB.rotation.set(d * 0.6 + Math.sin(t * 3.1 + 1) * 0.05 + d * Math.sin(t * 13 + 1) * 0.08, 0, -Math.sin(t * 1.9) * 0.06);
    if (n.cape) n.cape.rotation.x = d * 0.85 + Math.max(0, q.lean) * 0.4 + Math.sin(t * 2.4) * 0.04 + d * Math.sin(t * 11) * 0.09;
    if (n.wingL) { const f = Math.sin(t * (mode === 'idle' ? 2.6 : 6)) * 0.22; n.wingL.rotation.y = -0.25 - f; n.wingR.rotation.y = 0.25 + f; }
    // expression
    if (mode === 'die') this.face(this.spec.face?.style === 'sharp' ? 'blink' : 'dead');
    else if (hurt) this.face('hurt');
    else if (mode === 'cheer') this.face('happy');
    else {
      this.blink -= dt;
      if (this.blink < -0.12) this.blink = 2 + Math.random() * 3.5;
      this.face(this.blink < 0 ? 'blink' : mode === 'swing' || mode === 'charge' || mode === 'wind' ? 'angry' : 'open');
    }
  }
}

// ---------------------------------------------------------------- who looks like what
const SKIN = '#ffe0cc', PALE = '#fff0ea', TAN = '#e8b08a';
export const LOOKS = {
  // heroes
  ria: { skin: SKIN, face: { eyes: '#f0a320', mouth: 'smile' }, hair: 'pony', hairColor: '#86ecc4', hairDark: '#43c795', top: '#f6f9fc', trim: '#3fd6a0', inner: '#22304f', hood: '#f6f9fc', sleeve: 'short', shorts: '#2c3e66', legs: SKIN, sock: '#2c3e66', boots: '#7a4b32', belt: '#7a4b32', weapon: 'bow', glove: '#7a4b32', glowColor: '#6fffc4', quiver: '#9a623c' },
  nova: { skin: SKIN, face: { eyes: '#9b5cf6', mouth: 'smile' }, hair: 'long', hairColor: '#b79cff', hairDark: '#8d6be8', top: '#3c2d78', trim: '#ffd25a', ribbon: '#ff6fa8', skirt: '#4a3794', skirtLen: 0.1, sleeve: 'wide', cape: '#2b2058', capeTrim: '#ffd25a', boots: '#3a2a5e', legs: '#2b2350', hatKind: 'witch', hat: '#3c2d78', weapon: 'staff', glowColor: '#b99bff' },
  kai: { skin: SKIN, face: { eyes: '#1f8ff0', style: 'sharp', mouth: 'flat' }, hair: 'spiky', hairColor: '#3f7fe8', hairDark: '#2a56b0', top: '#26325c', trim: '#8fd0ff', armor: '#dfe8f6', gem: '#6fd8ff', scarf: '#ff5a5f', coat: '#2f3f74', legs: '#232b47', boots: '#56617f', weapon: 'spear', glowColor: '#7fdcff', glove: '#2a2f45' },
  rex: { skin: TAN, face: { eyes: '#e8871e', style: 'sharp', mouth: 'fang' }, hair: 'swept', hairColor: '#e8edf7', hairDark: '#b9c2da', top: '#33303f', trim: '#ffb52e', coat: '#8a3b34', sleeveColor: '#8a3b34', scarf: '#ffb52e', legs: '#2b2b38', boots: '#4a3428', addons: ['goggles'], lens: '#ffcf6a', weapon: 'gun', offhand: 'gun', glowColor: '#ffc24a', glove: '#3a2a22' },
  mira: { skin: SKIN, face: { eyes: '#e0569c', mouth: 'cat' }, hair: 'buns', hairColor: '#ff9ec4', hairDark: '#e96fa4', top: '#fff6ee', trim: '#38c9b8', ribbon: '#38c9b8', skirt: '#38c9b8', skirtLen: 0.095, sleeve: 'wide', sock: '#ffffff', legs: SKIN, boots: '#e96fa4', addons: ['flower'], flower: '#ffffff', weapon: 'staff', glowColor: '#7fffd8', wood: '#c58a5a' },
  luna: { skin: PALE, face: { eyes: '#e8b923', mouth: 'flat', brow: '#8b86a8' }, hair: 'hime', hairColor: '#d9d6f2', hairDark: '#b3aede', top: '#1f2147', trim: '#f4e28a', skirt: '#2c2f63', skirtLen: 0.075, cape: '#343a7a', capeLen: 0.4, capeTrim: '#f4e28a', legs: '#20213c', boots: '#2b2d55', addons: ['ears'], ear: '#d9d6f2', weapon: 'blade', glowColor: '#fff0a0', metal: '#cfd4f6' },
  // human enemies
  sprout: { skin: '#a9d98a', face: { eyes: '#c03a5a', style: 'pale', mouth: 'open' }, hair: 'short', hairColor: '#5c7a48', hairDark: '#46603a', top: '#7a6a52', trim: '#57492f', legs: '#5a5468', boots: '#46382c', addons: ['sprout'] },
  archer: { skin: TAN, face: { eyes: '#c0521e', style: 'sharp', mouth: 'flat' }, hair: 'short', hairColor: '#8a3d2a', hairDark: '#66281c', top: '#6a4a38', trim: '#c9873c', sleeve: 'short', legs: '#4a3c34', boots: '#3a2a22', hatKind: 'bandana', hat: '#c8423a', addons: ['mask'], mask: '#c8423a', weapon: 'bow', glowColor: '#ff9a5a', wood: '#6a3a22' },
  bomber: { skin: TAN, face: { eyes: '#6a4a2a', mouth: 'grin' }, hair: 'short', hairColor: '#b8632c', hairDark: '#8a461c', top: '#4a6a9a', trim: '#e8b23a', sleeve: 'short', legs: '#3c4866', boots: '#4a3428', hatKind: 'helmet', hat: '#ffc13a', addons: ['beard'], beard: '#b8632c', weapon: 'bomb' },
  caster: { skin: '#c9b8ee', face: { eyes: '#ff3fa0', style: 'sharp', mouth: 'fang' }, hair: 'long', hairColor: '#f2eaff', hairDark: '#c6b6ea', top: '#3a1f5a', trim: '#d069ff', skirt: '#4a2670', skirtLen: 0.12, sleeve: 'wide', legs: '#2a1840', boots: '#2a1840', hatKind: 'hood', hat: '#56307e', addons: ['elf'], weapon: 'staff', glowColor: '#e07aff', wood: '#43305a' },
  knight: { skin: SKIN, top: '#4a5578', trim: '#ffd25a', armor: '#c9d2e6', gem: '#ff6a6a', sleeveColor: '#8a93ac', legs: '#8a93ac', boots: '#5a6280', hatKind: 'knight', hat: '#c9d2e6', eyeGlow: '#ffb03a', plume: '#e0454f', weapon: 'sword', offhand: 'shield', shieldColor: '#c0414a', glowColor: '#ffb03a', cape: '#a8303c', capeLen: 0.36 },
  lancer: { skin: TAN, face: { eyes: '#b5651d', style: 'sharp', mouth: 'flat' }, hair: 'spiky', hairColor: '#d98a3a', hairDark: '#a8622a', top: '#8a5a3a', trim: '#f0c070', armor: '#c98a50', gem: '#ffd27a', legs: '#5a4030', boots: '#4a3020', scarf: '#f0c070', weapon: 'spear', glowColor: '#ffb06a' },
  guard: { skin: SKIN, top: '#3f4d84', trim: '#aebcff', armor: '#8fa0d6', gem: '#c9d8ff', sleeveColor: '#5a6aa8', legs: '#4a5688', boots: '#38416a', hatKind: 'knight', hat: '#8fa0d6', eyeGlow: '#7fe8ff', plume: '#5a6aa8', offhand: 'shield', weapon: 'sword', glowColor: '#8fd8ff' },
  healer: { skin: SKIN, face: { eyes: '#2fae7a', mouth: 'smile' }, hair: 'bob', hairColor: '#f7e39a', hairDark: '#e2c56a', top: '#fbfff8', trim: '#4fd69a', skirt: '#fbfff8', skirtLen: 0.11, sleeve: 'wide', legs: SKIN, sock: '#ffffff', boots: '#4fa07a', hatKind: 'nurse', hat: '#ffffff', weapon: 'staff', glowColor: '#7fffb0', wood: '#d8c090' },
  sniper: { skin: SKIN, face: { eyes: '#d23c4a', style: 'sharp', mouth: 'flat' }, hair: 'pony', hairColor: '#3a3550', hairDark: '#272338', top: '#5a3040', trim: '#ff6a70', coat: '#3a2434', sleeveColor: '#3a2434', legs: '#2a2030', boots: '#2a1c24', hatKind: 'beret', hat: '#b8323f', weapon: 'gun', weaponScale: 1.55, glowColor: '#ff5a5a' },
  seraph: { skin: PALE, face: { eyes: '#d99a1a', mouth: 'flat' }, hair: 'hime', hairColor: '#ffe9a8', hairDark: '#f0c86a', top: '#fffaf0', trim: '#ffd25a', skirt: '#fffaf0', skirtLen: 0.12, sleeve: 'wide', legs: PALE, boots: '#e8c060', addons: ['halo'], wings: { color: '#ffefb0', glow: true, n: 3 } },
  // bosses
  raider: { skin: TAN, face: { eyes: '#ff8a1e', style: 'sharp', mouth: 'fang' }, hair: 'spiky', hairColor: '#e0522a', hairDark: '#a8341c', top: '#4a2c24', trim: '#e8a23a', armor: '#7a4a34', gem: '#ff8a3a', fur: '#f0dcc0', cape: '#8a2a24', capeTrim: '#e8a23a', legs: '#3a2620', boots: '#2a1a16', hatKind: 'crown', hat: true, crown: '#ffb52e', jewel: '#ff4a3a', weapon: 'axe', offhand: 'axe', weaponScale: 1.25, headScale: 0.88, outline: 0.008 },
  starknight: { skin: PALE, top: '#241a4a', trim: '#9f7bff', armor: '#3d2f78', gem: '#ff6fd0', sleeveColor: '#2c2260', coat: '#1c1440', cape: '#4a1f7a', capeLen: 0.5, capeTrim: '#ff6fd0', legs: '#2c2260', boots: '#1a1238', hatKind: 'knight', hat: '#3d2f78', eyeGlow: '#ff6fd0', plume: '#ff6fd0', weapon: 'sword', weaponScale: 1.5, glowColor: '#ff6fd0', metal: '#8f7ae0', headScale: 0.9, outline: 0.008 },
  queen: { skin: PALE, face: { eyes: '#a13cf0', style: 'sharp', mouth: 'smile' }, hair: 'long', hairColor: '#e8c8ff', hairDark: '#b98ae8', top: '#5a2a8a', trim: '#f0d8ff', ribbon: '#8ff0ff', skirt: '#7a3ab8', skirtLen: 0.15, sleeve: 'wide', legs: '#3a1a5a', boots: '#3a1a5a', hatKind: 'crown', hat: true, crown: '#d8f4ff', jewel: '#c46bff', wings: { color: '#d9b8ff', glow: true, n: 3 }, weapon: 'staff', weaponScale: 1.2, glowColor: '#e0a0ff', wood: '#cfc0ff', headScale: 0.86, outline: 0.008 },
  sovereign: { skin: PALE, face: { eyes: '#ff9a1a', style: 'sharp', mouth: 'flat' }, hair: 'long', hairColor: '#fff6da', hairDark: '#f0d27a', top: '#fbf6ea', trim: '#ffc938', armor: '#ffd76a', gem: '#ff4a6a', coat: '#fbf6ea', cape: '#6a1a3a', capeLen: 0.52, capeTrim: '#ffc938', legs: '#e8dcc0', boots: '#c89a30', hatKind: 'crown', hat: true, crown: '#ffd24a', jewel: '#ff3a5a', addons: ['halo'], wings: { color: '#ffe27a', glow: true, n: 4 }, weapon: 'sword', weaponScale: 1.55, glowColor: '#ffe27a', metal: '#fff1c0', headScale: 0.84, outline: 0.008 },
};

// long straight hair with a level fringe
HAIR.hime = (h, c, d) => {
  const tails = HAIR.long(h, c, d);
  bangs(h, c, c, [-0.58, -0.29, 0.0, 0.29, 0.58], { drop: 0.32, w: 0.058 });
  return tails;
};

const templates = new Map();
export function chibi(name) {
  let t = templates.get(name);
  if (!t) { t = buildHumanoid(LOOKS[name]); templates.set(name, t); }
  return new Chibi(t, LOOKS[name]);
}
