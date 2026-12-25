// Original anime-style monsters and golems. Each has a baked template and a small animator
// that returns how high off the floor it should float this frame.
import * as THREE from 'three';
import { Part, instantiate, soft, cyl, cone, torus, lathe, gem, rock, star, shape, lock } from './toon.js';
import { facePatch, faceMesh } from './chibi.js';

const PI = Math.PI, TAU = PI * 2;

// a face wrapped onto a ball of radius r, centred at (0, y, z)
function face(group, r, y, f, { z = 0, wide = 2.1, top = 0.27, tall = 0.52, s = [1, 1, 1] } = {}) {
  const m = faceMesh(facePatch(r, { wide, top, tall, deform: false }), f);
  m.position.set(0, y, z);
  m.scale.set(...s);
  group.add(m);
  return m;
}
const wingGeo = () => shape([[0, 0], [0.16, 0.16], [0.52, 0.22], [0.42, 0.06], [0.44, -0.07], [0.29, -0.01], [0.23, -0.13], [0.12, -0.03], [0, -0.07]]);
function wings(root, color, edge, pos) {
  for (const s of [-1, 1]) {
    const w = new Part().flat(wingGeo(), color, { s: [s, 1, 1] });
    w.add(lock([[0, 0, 0], [s * 0.16, 0.16, 0], [s * 0.52, 0.22, 0]], 0.022, { flat: 1, from: [0, -1, 0] }), edge);
    root.add(w.build(s < 0 ? 'wingR' : 'wingL', { outline: 0.01, position: [s * pos[0], pos[1], pos[2]] }));
  }
}
// an icy highlight blob that reads as anime shine
const shine = (part, p, r) => part.glow(soft(r, 8, 6), '#ffffff', { p, s: [1, 0.6, 0.35] }, 1.0);

const BUILD = {
  bat(g) {
    const b = new Part();
    b.add(soft(0.23, 20, 16), '#4a3478', { s: [1, 0.95, 0.95] });
    for (const s of [-1, 1]) {
      b.add(cone(0.085, 0.24, 6), '#4a3478', { p: [s * 0.14, 0.24, 0], r: [0, 0, -s * 0.45] });
      b.add(cone(0.045, 0.14, 6), '#ff7aa8', { p: [s * 0.138, 0.23, 0.04], r: [0, 0, -s * 0.45], s: [1, 1, 0.45] });
      b.add(soft(0.04), '#2f2150', { p: [s * 0.08, -0.22, 0.05] });
    }
    shine(b, [-0.11, 0.14, 0.16], 0.035);
    g.add(b.build('core', { outline: 0.014 }));
    face(g, 0.23, 0, { eyes: '#ff3f78', style: 'sharp', mouth: 'fang', brow: '#ff9ac4' });
    wings(g, '#8a5cff', '#3a2468', [0.16, 0.03, -0.04]);
  },
  slime(g, o) {
    const c = o.color;
    const geo = soft(0.5, 30, 22);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.14) p.setY(i, -0.14 + (p.getY(i) + 0.14) * 0.2);
    geo.computeVertexNormals();
    const b = new Part();
    b.add(geo, c, { p: [0, 0.22, 0] });
    b.add(lock([[0, 0.68, 0], [0.04, 0.86, 0], [0.2, 0.9, 0.02]], 0.075, { flat: 1, from: [0, -9, 0] }), c);
    b.glow(star(0.075, 0.035, 0.03), '#fff3a0', { p: [0.23, 0.9, 0.02] }, 1.8);
    shine(b, [-0.24, 0.55, 0.32], 0.075);
    shine(b, [-0.33, 0.42, 0.33], 0.03);
    g.add(b.build('core', { outline: 0.02 }));
    face(g, 0.5, 0.25, { eyes: '#1f9a7a', mouth: 'cat' }, { wide: 1.7, top: 0.3, tall: 0.42 });
  },
  shroom(g) {
    const b = new Part();
    b.add(lathe([[0.001, 0], [0.22, 0.02], [0.2, 0.12], [0.17, 0.3], [0.19, 0.44], [0.001, 0.46]]), '#fff0dc');
    for (const s of [-1, 1]) {
      b.add(soft(0.075), '#fff0dc', { p: [s * 0.13, 0.045, 0.08], s: [1, 0.6, 1.3] });
      b.add(soft(0.055), '#fff0dc', { p: [s * 0.2, 0.22, 0.06] });
    }
    g.add(b.build('core', { outline: 0.014 }));
    face(g, 0.19, 0.27, { eyes: '#8a3fd0', mouth: 'open' }, { wide: 2.2, top: 0.3, tall: 0.45 });
    const c = new Part();
    c.add(new THREE.SphereGeometry(0.44, 28, 16, 0, TAU, 0, PI / 2), '#a95cf0', { s: [1, 0.8, 1] });
    c.add(lathe([[0.001, -0.001], [0.3, -0.03], [0.44, 0]], 28), '#f4dcff');
    for (const [a, h, r] of [[0, 0.62, 0.085], [1.2, 0.95, 0.07], [2.4, 0.7, 0.075], [3.6, 1.0, 0.06], [4.8, 0.66, 0.09], [0.6, 0.18, 0.08]]) {
      const x = Math.sin(a) * Math.sin(h) * 0.44, z = Math.cos(a) * Math.sin(h) * 0.44, y = Math.cos(h) * 0.352;
      c.add(soft(r), '#fff2b8', { p: [x, y, z], r: [h * Math.cos(a), 0, -h * Math.sin(a)], s: [1, 0.3, 1] });
    }
    g.add(c.build('cap', { outline: 0.018, position: [0, 0.42, 0] }));
  },
  spider(g) {
    const b = new Part();
    b.add(soft(0.21, 20, 16), '#6b4a9a', { p: [0, 0.3, 0.1] });
    b.add(soft(0.29, 20, 16), '#56397e', { p: [0, 0.37, -0.27], s: [1, 0.85, 1.12] });
    b.glow(star(0.09, 0.04, 0.02), '#ff5a9a', { p: [0, 0.625, -0.27], r: [PI / 2, 0, 0] }, 1.6);
    for (const s of [-1, 1]) {
      b.add(cone(0.028, 0.09, 6), '#f4ecff', { p: [s * 0.06, 0.19, 0.28], r: [2.7, 0, 0] });
      b.glow(soft(0.026), '#ff3f6a', { p: [s * 0.16, 0.39, 0.23] }, 2.6);
    }
    g.add(b.build('core', { outline: 0.014 }));
    face(g, 0.21, 0.3, { eyes: '#ff2f68', mouth: 'cat' }, { z: 0.1, wide: 2.0, top: 0.3, tall: 0.45 });
    let n = 0;
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const l = new Part();
      const zz = (i - 1.5) * 0.11 * 1.5;
      l.add(lock([[0, 0, 0], [s * 0.24, 0.17, zz * 0.5], [s * 0.39, -0.08, zz], [s * 0.45, -0.3, zz * 1.2]], 0.04, { flat: 1, from: [0, -9, 0] }), '#3f2860');
      g.add(l.build('leg' + n++, { outline: 0.01, position: [s * 0.13, 0.31, 0.1 - i * 0.09] }));
    }
  },
  wisp(g) {
    const b = new Part();
    b.glow(soft(0.19, 18, 14), '#ff8a2a', {}, 1.35);
    for (const [x, h, z, w] of [[0, 0.5, -0.02, 0.13], [-0.17, 0.33, -0.04, 0.085], [0.17, 0.36, -0.04, 0.085], [-0.07, 0.36, -0.12, 0.09], [0.08, 0.3, -0.13, 0.08]]) {
      b.glow(lock([[x * 0.6, 0.06, z], [x * 1.3, h * 0.55, z - 0.04], [x * 0.7 + 0.05, h, z - 0.09]], w, { flat: 0.8, from: [0, 0, 0] }), '#ff5a1a', {}, 1.6);
    }
    for (const s of [-1, 1]) b.glow(soft(0.05), '#ffd24a', { p: [s * 0.23, -0.07, 0.04] }, 1.8);
    g.add(b.build('core', { outline: 0 }));
    face(g, 0.19, 0, { eyes: '#d8280a', style: 'sharp', mouth: 'grin', brow: '#7a1a00' });
  },
  ghost(g) {
    const pts = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([Math.sin(t * PI * 0.55) * 0.34 + (t > 0.84 ? (t - 0.84) * 0.7 : 0) + 0.001, 0.78 - t * 0.76]); }
    const geo = lathe(pts, 30);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.08) p.setY(i, p.getY(i) + Math.sin(Math.atan2(p.getX(i), p.getZ(i)) * 6) * 0.065);
    geo.computeVertexNormals();
    const b = new Part().add(geo, '#dcf2ff');
    for (const s of [-1, 1]) b.add(soft(0.095), '#dcf2ff', { p: [s * 0.35, 0.4, 0.08], r: [0, 0, s * 0.7], s: [0.7, 1.25, 0.7] });
    b.add(lock([[0, 0.74, 0], [0.08, 0.93, -0.03], [-0.03, 0.98, -0.02]], 0.07, { flat: 1, from: [0, -9, 0] }), '#dcf2ff');
    g.add(b.build('core', { outline: 0 }));
    face(g, 0.3, 0.5, { eyes: '#3a5ad8', mouth: 'open' }, { z: 0.035, wide: 2.0, top: 0.3, tall: 0.45 });
  },
  prism(g) {
    const gm = new Part();
    gm.add(gem(0.3), '#d9a8ff', { s: [0.82, 1.5, 0.82] });
    gm.glow(gem(0.09), '#ffffff', { p: [0, 0.34, 0.12], s: [0.7, 1.4, 0.7] }, 1.4);
    g.add(gm.build('gem', { outline: 0.018 }));
    face(g, 0.2, -0.02, { eyes: '#8a2ae0', style: 'sharp', mouth: 'flat' }, { z: 0.115, wide: 1.9 });
    const r = new Part();
    r.glow(torus(0.46, 0.022, TAU, 40), '#c98aff', { r: [PI / 2.3, 0, 0] }, 2);
    g.add(r.build('ring', { outline: 0 }));
    const bits = new Part();
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; bits.add(gem(0.09), i ? '#b98aff' : '#8ff0ff', { p: [Math.cos(a) * 0.56, 0, Math.sin(a) * 0.56], s: [0.7, 1.5, 0.7] }); }
    g.add(bits.build('bits', { outline: 0.01 }));
  },
  imp(g) {
    const b = new Part();
    b.add(soft(0.26, 22, 18), '#ff5a42', { s: [1, 1, 0.95] });
    for (const s of [-1, 1]) {
      b.add(lock([[s * 0.13, 0.19, 0.04], [s * 0.26, 0.34, 0.06], [s * 0.22, 0.47, 0.02]], 0.055, { flat: 1, from: [0, 0, 0] }), '#4a1c24');
      b.add(soft(0.06), '#7a1f22', { p: [s * 0.11, -0.24, 0.05], s: [1, 0.8, 1.3] });
      b.add(soft(0.055), '#ff5a42', { p: [s * 0.27, -0.06, 0.08] });
    }
    b.add(lock([[0, -0.12, -0.23], [0, -0.28, -0.42], [0.1, -0.12, -0.55]], 0.035, { flat: 1, from: [0, 0, 0] }), '#7a1f22');
    b.add(cone(0.05, 0.1, 4), '#7a1f22', { p: [0.11, -0.08, -0.56], r: [0, 0, -0.5], s: [1, 1, 0.4] });
    shine(b, [-0.13, 0.15, 0.18], 0.04);
    g.add(b.build('core', { outline: 0.016 }));
    face(g, 0.26, 0, { eyes: '#ffb31a', style: 'sharp', mouth: 'fang', brow: '#4a1c24' });
    wings(g, '#b02a3a', '#4a1c24', [0.19, 0.06, -0.14]);
    const f = new Part();
    f.glow(lock([[0, 0, 0], [-0.02, 0.14, 0], [0.07, 0.27, -0.03]], 0.085, { flat: 0.8, from: [0, 0, -1] }), '#ffa62a', {}, 1.8);
    g.add(f.build('flame', { outline: 0, position: [0, 0.23, 0] }));
  },
  magma(g) {
    for (let i = 0; i < 4; i++) {
      const r = 0.31 - i * 0.052;
      const s = new Part();
      s.glow(soft(r, 16, 12), '#ff6a1a', { s: [1, 0.68, 1] }, 1.25);
      s.add(rock(r * 0.93), '#4a2e30', { p: [0, r * 0.3, -r * 0.12], s: [1, 0.66, 1] });
      if (i < 3) s.add(cone(r * 0.28, r * 0.7, 5), '#4a2e30', { p: [0, r * 0.95, -r * 0.1], r: [-0.4, 0, 0] });
      g.add(s.build('seg' + i, { outline: 0.014, position: [0, r * 0.7, 0.35 - i * 0.3] }));
    }
    face(g, 0.31, 0.23, { eyes: '#ffd21a', mouth: 'grin', brow: '#ffd27a' }, { z: 0.36, wide: 1.9, top: 0.36, tall: 0.42 });
  },
  turret(g) {
    const base = new Part();
    base.add(cyl(0.34, 0.42, 0.16, 8), '#59627f', { p: [0, 0.08, 0] });
    base.add(cyl(0.17, 0.22, 0.24, 14), '#8f9ab8', { p: [0, 0.27, 0] });
    base.add(torus(0.36, 0.028, TAU, 8), '#ffc23a', { p: [0, 0.165, 0], r: [PI / 2, 0, 0] });
    g.add(base.build('base', { outline: 0.018 }));
    const h = new Part();
    h.add(soft(0.31, 24, 18), '#dfe6fa', { s: [1, 0.92, 0.95] });
    for (const s of [-1, 1]) {
      h.add(cyl(0.11, 0.11, 0.09, 14), '#ffc23a', { p: [s * 0.3, 0, 0], r: [0, 0, PI / 2] });
      h.add(cone(0.05, 0.16, 6), '#59627f', { p: [s * 0.14, 0.31, -0.03], r: [0, 0, -s * 0.35] });
    }
    h.add(cyl(0.085, 0.1, 0.24, 14), '#59627f', { p: [0, -0.1, 0.33], r: [PI / 2, 0, 0] });
    h.add(torus(0.085, 0.022), '#ffc23a', { p: [0, -0.1, 0.45] });
    h.add(torus(0.135, 0.028), '#59627f', { p: [0, 0.08, 0.27] });
    h.glow(soft(0.115, 18, 14), '#ff5a5a', { p: [0, 0.08, 0.24], s: [1, 1, 0.6] }, 1.6);
    shine(h, [-0.04, 0.12, 0.315], 0.028);
    g.add(h.build('head', { outline: 0.018, position: [0, 0.68, 0] }));
  },
  golem(g, o) {
    const { stone, dark, tuft, eye, crystal, lava } = o;
    for (const s of [-1, 1]) {
      const l = new Part();
      l.add(rock(0.13, 1), dark, { p: [0, -0.1, 0], s: [1, 1.15, 1] });
      l.add(rock(0.14), stone, { p: [0, -0.23, 0.04], s: [1.05, 0.72, 1.3] });
      g.add(l.build(s < 0 ? 'legR' : 'legL', { outline: 0.012, position: [s * 0.16, 0.31, 0] }));
    }
    const b = new Part();
    b.add(rock(0.31, 1), stone, { p: [0, 0.54, -0.02], s: [1.12, 0.94, 0.86], r: [0.2, 0.3, 0] });
    b.add(rock(0.18), dark, { p: [0, 0.33, 0], s: [1.15, 0.8, 0.9] });
    b.glow(gem(0.085), lava ? '#ffb02a' : eye, { p: [0, 0.55, 0.265], s: [1, 1.2, 0.6] }, 2);
    b.add(torus(0.1, 0.028, TAU, 6), dark, { p: [0, 0.55, 0.25] });
    if (lava) for (const [a, bb, c] of [[[-0.05, 0.6, 0.27], [-0.2, 0.68, 0.22], [-0.3, 0.6, 0.12]], [[0.05, 0.5, 0.27], [0.18, 0.42, 0.23], [0.28, 0.48, 0.13]], [[0.02, 0.64, 0.26], [0.08, 0.76, 0.19], [0.2, 0.8, 0.08]]]) {
      b.glow(lock([a, bb, c], 0.018, { flat: 0.6, from: [0, 0.5, 0] }), '#ff7a1a', {}, 2.2);
    }
    if (tuft) for (const [x, y, z, r] of [[-0.27, 0.76, -0.02, 0.12], [-0.16, 0.8, 0.04, 0.085], [0.26, 0.77, -0.08, 0.11], [0.05, 0.8, -0.16, 0.13], [-0.05, 0.63, -0.28, 0.12]]) b.add(soft(r, 10, 8), tuft, { p: [x, y, z], s: [1, 0.62, 1] });
    if (crystal) for (const [x, y, z, s, rz] of [[-0.2, 0.83, -0.14, 1, 0.45], [0.04, 0.9, -0.18, 1.35, -0.05], [0.24, 0.8, -0.14, 0.9, -0.55], [0.0, 0.68, -0.3, 0.8, 0.1]]) b.glow(gem(0.075 * s), crystal, { p: [x, y, z], r: [-0.4, 0, rz], s: [0.65, 2, 0.65] }, 1.3);
    g.add(b.build('core', { outline: 0.012 }));
    const h = new Part();
    h.add(rock(0.155, 1), stone, { s: [1.05, 0.92, 0.95], r: [0.1, 0.5, 0] });
    h.add(new THREE.BoxGeometry(0.24, 0.06, 0.08), dark, { p: [0, 0.055, 0.12], r: [0.25, 0, 0] });
    for (const s of [-1, 1]) {
      h.glow(soft(0.031), eye, { p: [s * 0.062, 0.0, 0.142], s: [1.2, 0.8, 0.6] }, 3);
      h.add(lock([[s * 0.11, 0.07, 0], [s * 0.24, 0.17, -0.01], [s * 0.25, 0.31, 0.02]], 0.05, { flat: 1, from: [0, -1, 0] }), o.horn || dark);
    }
    g.add(h.build('head', { outline: 0.01, position: [0, 0.85, 0.06] }));
    for (const s of [-1, 1]) {
      const a = new Part();
      a.add(rock(0.14, 1), stone, { p: [0, 0.01, 0] });
      a.add(rock(0.085), dark, { p: [s * 0.04, -0.15, 0.01], s: [1, 1.3, 1] });
      a.add(rock(0.155, 1), stone, { p: [s * 0.07, -0.33, 0.03], s: [0.95, 1.05, 1] });
      a.add(torus(0.1, 0.02, TAU, 8), lava ? '#ff9a2a' : dark, { p: [s * 0.06, -0.23, 0.02], r: [PI / 2, 0, s * 0.3] });
      if (tuft) a.add(soft(0.095, 10, 8), tuft, { p: [s * 0.03, 0.12, -0.01], s: [1, 0.55, 1] });
      if (crystal) a.glow(gem(0.065), crystal, { p: [s * 0.08, 0.14, 0], r: [0, 0, -s * 0.5], s: [0.65, 1.9, 0.65] }, 1.3);
      g.add(a.build(s < 0 ? 'armR' : 'armL', { outline: 0.012, position: [s * 0.41, 0.66, 0] }));
    }
  },
  // the little guide star that narrates the climb
  byeol(g) {
    const b = new Part();
    b.add(star(0.4, 0.22, 0.14), '#ffe26a');
    for (const s of [-1, 1]) b.glow(soft(0.026), '#fff8c8', { p: [s * 0.36, 0.34, 0] }, 1.4);
    g.add(b.build('core', { outline: 0.018 }));
    const f = faceMesh(new THREE.PlaneGeometry(0.46, 0.345), { eyes: '#3a7ae8', mouth: 'grin' });
    f.position.set(0, -0.02, 0.135);
    g.add(f);
  },
};

export const GOLEMS = {
  golem: { stone: '#aab79a', dark: '#6e7a66', tuft: '#6fc456', eye: '#ffe25a', horn: '#8a6a44' },
  golemite: { stone: '#b7a6e0', dark: '#6f5fa0', eye: '#8ff4ff', crystal: '#d58aff' },
  titan: { stone: '#5a3a3c', dark: '#35222a', eye: '#ffd23a', horn: '#ff8a2a', lava: true },
};

const templates = new Map();
export class Creature {
  constructor(kind, { color, palette } = {}) {
    const key = kind + (color || '') + (palette || '');
    let t = templates.get(key);
    if (!t) {
      t = new THREE.Group();
      BUILD[kind](t, palette ? GOLEMS[palette] : { color });
      templates.set(key, t);
    }
    const c = instantiate(t);
    this.kind = kind;
    this.obj = c.obj; this.mats = c.mats; this.faceMat = c.face;
    this.n = {};
    for (const k of ['core', 'cap', 'wingL', 'wingR', 'gem', 'ring', 'bits', 'flame', 'head', 'legL', 'legR', 'armL', 'armR', 'face']) this.n[k] = c.part(k);
    if (kind === 'spider') this.legs = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => c.part('leg' + i));
    if (kind === 'magma') this.segs = [0, 1, 2, 3].map((i) => c.part('seg' + i));
    if (kind === 'ghost') for (const m of [...this.mats, this.faceMat]) { m.transparent = true; m.opacity = 0.9; m.depthWrite = false; }
    this.turnRate = { shroom: 6, spider: 14, ghost: 6, prism: 4, magma: 5, golem: 6, slime: 8, turret: 5 }[kind] || 10;
  }

  // t: time, e: the enemy, mode: idle | run | swing | cast | charge | wind | stun
  animate(dt, t, { e, frozen = false, mode = 'idle', k = 0 }) {
    const n = this.n;
    switch (this.kind) {
      case 'bat': {
        const f = frozen ? 0 : Math.sin(t * (e.burst > 0 ? 34 : 20)) * 0.7;
        n.wingL.rotation.z = f; n.wingR.rotation.z = -f;
        return 0.75 + Math.sin(t * 4) * 0.08;
      }
      case 'slime': {
        const hop = e.hop > 0 ? Math.sin((1 - e.hop / 0.38) * PI) : 0;
        const sq = e.hop > 0 ? 1 + hop * 0.2 : 1 - Math.max(0, Math.sin(t * 6)) * 0.07;
        this.obj.scale.set(this.base / Math.sqrt(sq), this.base * sq, this.base / Math.sqrt(sq));
        return hop * 0.55;
      }
      case 'shroom': {
        const puff = e.castAnim > 0 ? Math.sin((1 - e.castAnim / 0.5) * PI) : 0;
        n.cap.scale.set(1 + puff * 0.35, 1 - puff * 0.25 + Math.sin(t * 5) * 0.04, 1 + puff * 0.35);
        n.cap.rotation.z = Math.sin(t * 2.4) * 0.06;
        return e.moving ? Math.abs(Math.sin(t * 8)) * 0.08 : 0;
      }
      case 'spider': {
        const run = e.moving && !frozen ? 1 : 0.12;
        this.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(t * 22 + i * 1.6) * 0.45 * run; });
        return Math.abs(Math.sin(t * 22)) * 0.03 * run;
      }
      case 'wisp': {
        const fuse = e.state === 'fuse';
        const s = this.base * (fuse ? 1 + (1 - e.t / 0.8) * 0.6 : 1) * (1 + Math.sin(t * 30) * (fuse ? 0.12 : 0.04));
        this.obj.scale.setScalar(s);
        n.core.rotation.z = Math.sin(t * 9) * 0.07;
        return 0.7 + Math.sin(t * 5) * 0.1;
      }
      case 'ghost': {
        let a = 0.9;
        if (e.state === 'fade') a = 0.9 * Math.max(0, e.t / 0.45);
        else if (e.state === 'hidden') a = 0;
        else if (e.state === 'appear') a = 0.9 * (1 - Math.max(0, e.t / 0.45));
        for (const m of this.mats) m.opacity = a;
        this.faceMat.opacity = a;
        this.hidden = a <= 0.02;
        this.obj.rotation.z = Math.sin(t * 2) * 0.09;
        return 0.35 + Math.sin(t * 2.5) * 0.12;
      }
      case 'prism': {
        const aim = e.state === 'aim';
        n.gem.rotation.y = aim ? 0 : Math.sin(t * 1.2) * 0.5;
        if (n.face) n.face.rotation.y = n.gem.rotation.y;
        n.ring.rotation.z += dt * (aim ? 5 : 1.5);
        n.bits.rotation.y -= dt * (aim ? 4 : 1);
        n.gem.scale.setScalar(aim ? 1.1 + Math.sin(t * 30) * 0.06 : 1);
        return 0.6 + Math.sin(t * 2.2) * 0.12;
      }
      case 'imp': {
        const f = frozen ? 0 : Math.sin(t * 24) * 0.6;
        n.wingL.rotation.y = -f; n.wingR.rotation.y = f;
        n.flame.scale.set(1, 1 + Math.sin(t * 20) * 0.18, 1);
        this.obj.rotation.z = Math.sin(t * 3) * 0.13;
        return 0.8 + Math.sin(t * 5) * 0.12;
      }
      case 'magma': {
        const run = e.moving && !frozen ? 1 : 0.3;
        this.segs.forEach((sg, i) => { sg.scale.y = 1 + Math.sin(t * 6 * run - i * 0.9) * 0.13; sg.position.x = Math.sin(t * 3 - i * 0.8) * 0.045; });
        return 0;
      }
      case 'turret': {
        const fire = e.castAnim > 0 || e.throwAnim > 0 ? 1 : 0;
        n.head.position.y = 0.68 + Math.sin(t * 2) * 0.015;
        n.head.position.z = -fire * 0.07;
        n.head.rotation.x = -fire * 0.15;
        return 0;
      }
      case 'golem': {
        const s = Math.sin(t * 6);
        let aL = 0, aR = 0, lL = 0, lR = 0, lean = 0, y = Math.sin(t * 2) * 0.008;
        if (mode === 'run') { aL = -s * 0.5; aR = s * 0.5; lL = s * 0.55; lR = -s * 0.55; y = Math.abs(Math.cos(t * 6)) * 0.03; }
        else if (mode === 'charge') { aL = aR = 0.9; lean = 0.4; lL = Math.sin(t * 14) * 0.8; lR = -lL; }
        else if (mode === 'wind' || mode === 'cast') { aL = aR = -2.7; lean = -0.15; }
        else if (mode === 'swing') { aL = aR = -2.8 + Math.min(1, k * 1.5) * 2.4; lean = 0.25; }
        else if (mode === 'stun') { lean = Math.sin(t * 7) * 0.15; }
        const q = 1 - Math.exp(-dt * 14);
        n.armL.rotation.x += (aL - n.armL.rotation.x) * q;
        n.armR.rotation.x += (aR - n.armR.rotation.x) * q;
        n.legL.rotation.x += (lL - n.legL.rotation.x) * q;
        n.legR.rotation.x += (lR - n.legR.rotation.x) * q;
        this.obj.rotation.x += (lean - this.obj.rotation.x) * q;
        n.head.rotation.y = Math.sin(t * 0.9) * 0.12;
        return y;
      }
      default: return 0;
    }
  }
}
