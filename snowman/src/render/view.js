// Three.js picture of a game: the little town, the sun, the snowman.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { scaleOf, cloudPos, DOOR_HEIGHT, typeAt } from '../game/world.js';
import * as TX from './textures.js';
import { makeSnowman } from './snowman.js';
import { Particles } from './particles.js';

const HOUSE = ['#ffe2b8', '#ffc9cf', '#c5ead6', '#cfdcff', '#f8eaa8', '#e6d0f5'];
const ROOF = ['#e0745b', '#d9667a', '#4f9f7a', '#5c84d6', '#d8a33c', '#9a6cc9'];
const GATE = ['#ff9f43', '#a77bff'];

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });

function hash(i, j) {
  let h = (i * 374761393 + j * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export class View {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
    this.hemi = new THREE.HemisphereLight(0xd6ecff, 0x7fa36a, 0.85);
    this.scene.add(this.hemi);
    this.sunLight = new THREE.DirectionalLight(0xfff2d6, 2.6);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.02;
    this.sunLight.shadow.radius = 3;
    this.scene.add(this.sunLight, this.sunLight.target);
    // soft light from the viewer's side so faces turned to the camera never go grey
    this.fill = new THREE.DirectionalLight(0xe8f2ff, 0.55);
    this.fill.position.set(0.3, 1, 1.4);
    this.scene.add(this.fill);

    this.level = new THREE.Group();
    this.scene.add(this.level);
    this.tex = {
      soft: TX.softDot(), glow: TX.glowDot(), crate: TX.crateTex(), panel: TX.panelTex(),
      brick: TX.brickTex(), igloo: TX.iglooTex(), stripe: TX.stripeTex('#ff6b6b', '#ffffff'),
      gate: GATE.map((c) => TX.gateTex(c)), crack: TX.crackTex(),
    };
    this.snowman = makeSnowman(this.tex);
    this.scene.add(this.snowman.root);
    this.particles = new Particles(this.scene);
    this.camTarget = new THREE.Vector3();
    this.camDist = 20;
    this.shake = 0;
  }

  resize(w, h) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.fitCamera(true);
  }

  setQuality(high) {
    this.renderer.setPixelRatio(high ? Math.min(2, window.devicePixelRatio || 1) : 1);
    this.sunLight.shadow.mapSize.set(high ? 2048 : 1024, high ? 2048 : 1024);
    if (this.sunLight.shadow.map) { this.sunLight.shadow.map.dispose(); this.sunLight.shadow.map = null; }
  }

  // ---------------------------------------------------------------- level
  load(game) {
    this.game = game;
    const W = game.W;
    for (const ch of [...this.level.children]) {
      this.level.remove(ch);
      ch.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    this.particles.clear();
    this.dyn = { water: [], doors: [], panels: [], crates: [], flakes: [], clouds: [], rafts: new Map() };
    const L = this.level;

    // the floating slab of ground
    const slab = new THREE.Mesh(new RoundedBoxGeometry(W.w + 0.6, 1.4, W.h + 0.6, 3, 0.25), mat('#a77b55'));
    slab.position.set(W.w / 2, -0.95, W.h / 2);
    slab.receiveShadow = true;
    L.add(slab);
    const rim = new THREE.Mesh(new RoundedBoxGeometry(W.w + 0.6, 0.3, W.h + 0.6, 3, 0.12), mat('#86c46a'));
    rim.position.set(W.w / 2, -0.32, W.h / 2);
    rim.receiveShadow = true;
    L.add(rim);

    // ground tiles
    const tiles = [];
    for (let j = 0; j < W.h; j++) for (let i = 0; i < W.w; i++) {
      const ty = typeAt(W, i, j);
      if (ty === 'water') continue;
      const path = W.paths.some((p) => p.i === i && p.j === j) || ty === 'goal';
      const v = hash(i, j);
      const c = path ? new THREE.Color('#efe2c4').offsetHSL(0, 0, (v - 0.5) * 0.05)
        : new THREE.Color((i + j) % 2 ? '#a6d982' : '#9dd27a').offsetHSL((v - 0.5) * 0.02, 0, (v - 0.5) * 0.05);
      tiles.push({ i, j, c });
    }
    const tileMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.3, 1), mat('#ffffff'), tiles.length);
    const m4 = new THREE.Matrix4();
    tiles.forEach((t, n) => {
      m4.makeTranslation(t.i + 0.5, -0.15, t.j + 0.5);
      tileMesh.setMatrixAt(n, m4);
      tileMesh.setColorAt(n, t.c);
    });
    tileMesh.receiveShadow = true;
    L.add(tileMesh);

    // little flowers and tufts on open grass
    const tufts = [];
    for (let j = 0; j < W.h; j++) for (let i = 0; i < W.w; i++) {
      if (typeAt(W, i, j) !== 'ground' || W.paths.some((p) => p.i === i && p.j === j)) continue;
      if (hash(i * 7, j * 3) < 0.55) continue;
      tufts.push({ x: i + 0.2 + hash(i, j * 5) * 0.6, z: j + 0.2 + hash(i * 3, j) * 0.6, f: hash(i * 11, j * 13) });
    }
    if (tufts.length) {
      const tm = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 0.16, 5), mat('#ffffff'), tufts.length);
      const col = ['#6fb65a', '#fff7a8', '#ffb3c7', '#ffffff'];
      tufts.forEach((t, n) => {
        m4.makeTranslation(t.x, 0.08, t.z);
        tm.setMatrixAt(n, m4);
        tm.setColorAt(n, new THREE.Color(col[Math.floor(t.f * col.length)]));
      });
      L.add(tm);
    }

    // water basins
    const basinMat = mat('#2f7fb0');
    this.waterMat = new THREE.MeshStandardMaterial({ color: '#3fb6f2', roughness: 0.12, metalness: 0.05, emissive: '#0d5f99', emissiveIntensity: 0.35, transparent: true, opacity: 0.92 });
    for (const q of W.water) {
      const basin = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 1), basinMat);
      basin.position.set(q.i + 0.5, -0.4, q.j + 0.5);
      const water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.waterMat);
      water.rotation.x = -Math.PI / 2;
      water.position.set(q.i + 0.5, -0.1, q.j + 0.5);
      water.receiveShadow = true;
      const iceMat = new THREE.MeshStandardMaterial({ map: this.tex.crack, color: '#ffffff', roughness: 0.35, transparent: true, opacity: 0 });
      const ice = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.12, 0.98), iceMat);
      ice.position.set(q.i + 0.5, -0.06, q.j + 0.5);
      ice.receiveShadow = true;
      L.add(basin, water, ice);
      this.dyn.water.push({ q, ice, iceMat });
    }

    for (const b of W.blocks) L.add(this.makeBlock(b, W));
    for (const t of W.trees) L.add(this.makeTree(t));
    for (const p of W.parasols) L.add(this.makeParasol(p));
    for (const h of W.holes) L.add(this.makeHoleWall(h));
    for (const p of W.panels) {
      const g = this.makePanel(p);
      L.add(g.root);
      this.dyn.panels.push({ p, ...g });
    }
    for (const d of W.doors) {
      const m = new THREE.Mesh(new RoundedBoxGeometry(1, DOOR_HEIGHT, 1, 2, 0.04), mat('#ffffff', { map: this.tex.gate[d.group] }));
      m.castShadow = true; m.receiveShadow = true;
      m.position.set(d.i + 0.5, DOOR_HEIGHT / 2, d.j + 0.5);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.06, 1.02), mat(GATE[d.group]));
      frame.position.set(d.i + 0.5, 0.03, d.j + 0.5);
      L.add(m, frame);
      this.dyn.doors.push({ d, m });
    }
    for (const c of W.crates) {
      const m = new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.9, 0.88, 2, 0.05), mat('#ffffff', { map: this.tex.crate }));
      m.castShadow = true; m.receiveShadow = true;
      L.add(m);
      this.dyn.crates.push({ c, m });
    }
    for (const f of W.flakes) {
      const g = this.makeFlake();
      g.position.set(f.x, 0.55, f.z);
      L.add(g);
      this.dyn.flakes.push({ f, g, gone: 0 });
    }
    for (const c of W.clouds) {
      const g = this.makeCloud(c);
      L.add(g);
      this.dyn.clouds.push({ c, g });
    }
    this.goal = this.makeIgloo();
    this.goal.position.set(W.goal.x, 0, W.goal.z);
    L.add(this.goal);

    // sun shadow camera covers the whole slab
    const r = Math.hypot(W.w, W.h) / 2 + 3;
    const sc = this.sunLight.shadow.camera;
    sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 1; sc.far = 80;
    sc.updateProjectionMatrix();
    this.center = new THREE.Vector3(W.w / 2, 0, W.h / 2);

    this.snowman.reset();
    this.snowman.root.position.set(game.player.x, 0, game.player.z);
    this.fitCamera(true);
  }

  makeBlock(b, W) {
    const g = new THREE.Group();
    g.position.set(b.i + 0.5, 0, b.j + 0.5);
    const v = hash(b.i, b.j);
    if (b.h === 1) {
      const hedge = new THREE.Mesh(new RoundedBoxGeometry(1, 1, 1, 3, 0.16), mat('#5aa956'));
      hedge.position.y = 0.5;
      hedge.castShadow = hedge.receiveShadow = true;
      g.add(hedge);
      for (let k = 0; k < 3; k++) {
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(k % 2 ? '#fff6a0' : '#ffb0c4'));
        fl.position.set((hash(b.i + k, b.j) - 0.5) * 0.7, 0.75 + hash(b.i, b.j + k) * 0.2, 0.5);
        g.add(fl);
      }
      return g;
    }
    // a little house: body, roof slab, windows on the faces you can see
    const k = Math.floor(v * HOUSE.length);
    const body = new THREE.Mesh(new RoundedBoxGeometry(1, b.h - 0.16, 1, 2, 0.05), mat(HOUSE[k]));
    body.position.y = (b.h - 0.16) / 2;
    body.castShadow = body.receiveShadow = true;
    const roof = new THREE.Mesh(new RoundedBoxGeometry(1, 0.18, 1, 2, 0.05), mat(ROOF[k]));
    roof.position.y = b.h - 0.09;
    roof.castShadow = roof.receiveShadow = true;
    g.add(body, roof);
    const winMat = mat('#9fd3f5', { roughness: 0.3, emissive: '#2a4a66', emissiveIntensity: 0.15 });
    const frameMat = mat('#ffffff');
    const faces = [[0, 0.501, 0], [0.501, 0, Math.PI / 2], [-0.501, 0, -Math.PI / 2]];
    for (let floor = 0; floor < b.h; floor++) {
      for (const [fx, fz, rot] of faces) {
        const ni = b.i + Math.round(fx * 2), nj = b.j + Math.round(fz * 2);
        const nt = typeAt(W, ni, nj);
        if (nt === 'block' || nt === 'hole' || nt === 'door') continue;
        if (floor === 0 && fz > 0 && hash(b.i, b.j * 2) > 0.45) {
          const door = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 0.04), mat(ROOF[k]));
          door.position.set(0, 0.25, 0.505);
          g.add(door);
          continue;
        }
        const w = new THREE.Group();
        const fr = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.03), frameMat);
        const gl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.04), winMat);
        w.add(fr, gl);
        w.position.set(fx === 0 ? 0 : fx, floor + 0.5, fz === 0 ? 0 : fz);
        w.rotation.y = rot;
        g.add(w);
      }
    }
    return g;
  }

  makeTree(t) {
    const g = new THREE.Group();
    g.position.set(t.i + 0.5, 0, t.j + 0.5);
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.15, 0.24), mat('#8b5a3c'));
    trunk.position.y = 0.575;
    const crown = new THREE.Mesh(new RoundedBoxGeometry(1.5, 1.2, 1.5, 3, 0.28), mat('#4fa357'));
    crown.position.y = 1.7;
    const top = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.5, 1.0, 3, 0.2), mat('#6cc46a'));
    top.position.y = 2.05;
    for (const m of [trunk, crown, top]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }
    for (let k = 0; k < 4; k++) {
      const apple = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat('#ff6b5a'));
      const a = k * 1.7 + t.i;
      apple.position.set(Math.cos(a) * 0.76, 1.4 + (k % 2) * 0.4, Math.sin(a) * 0.76);
      g.add(apple);
    }
    return g;
  }

  makeParasol(p) {
    const g = new THREE.Group();
    g.position.set(p.i + 0.5, 0, p.j + 0.5);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 8), mat('#ffffff'));
    pole.position.y = 0.8;
    const top = new THREE.Mesh(new THREE.BoxGeometry(2, 0.13, 2), [
      mat('#ff6b6b'), mat('#ff6b6b'), mat('#ffffff', { map: this.tex.stripe }), mat('#ffffff'), mat('#ff6b6b'), mat('#ff6b6b'),
    ]);
    top.position.y = 1.615;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), mat('#ffffff'));
    cap.position.y = 1.7;
    const towel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.8), mat('#6ac2ff'));
    towel.position.set(0.25, 0.01, 0.15);
    for (const m of [pole, top]) { m.castShadow = true; m.receiveShadow = true; }
    g.add(pole, top, cap, towel);
    return g;
  }

  makeHoleWall(h) {
    const g = new THREE.Group();
    g.position.set(h.i, 0, h.j);
    const m = mat('#ffffff', { map: this.tex.brick });
    const p = 0.26;
    for (const [a, b] of [[0, 0], [1 - p, 0], [0, 1 - p], [1 - p, 1 - p]]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(p, 2, p), m);
      pil.position.set(a + p / 2, 1, b + p / 2);
      pil.castShadow = pil.receiveShadow = true;
      g.add(pil);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(1, 1.22, 1), m);
    top.position.set(0.5, 0.78 + 0.61, 0.5);
    top.castShadow = top.receiveShadow = true;
    const arch = new THREE.Mesh(new THREE.BoxGeometry(1.01, 0.08, 1.01), mat('#a95a46'));
    arch.position.set(0.5, 0.8, 0.5);
    g.add(top, arch);
    return g;
  }

  makePanel(p) {
    const root = new THREE.Group();
    root.position.set(p.i + 0.5, 0, p.j + 0.5);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.8), mat(GATE[p.group]));
    base.position.y = 0.07;
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.05, 0.62), mat('#ffffff', { map: this.tex.panel, roughness: 0.3, metalness: 0.2 }));
    board.position.set(0, 0.24, 0);
    board.rotation.x = -0.35;
    const bulbMat = mat('#666a77', { emissive: '#000000' });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), bulbMat);
    bulb.position.set(0.32, 0.36, 0.3);
    for (const m of [base, board]) { m.castShadow = true; m.receiveShadow = true; }
    root.add(base, board, bulb);
    return { root, bulbMat };
  }

  makeFlake() {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: '#dff6ff', emissive: '#7fd3ff', emissiveIntensity: 0.9, roughness: 0.3 });
    for (let k = 0; k < 3; k++) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.05), m);
      arm.rotation.z = (k * Math.PI) / 3;
      g.add(arm);
      for (const s of [-1, 1]) {
        for (const side of [-1, 1]) {
          const twig = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.035, 0.035), m);
          const a = (k * Math.PI) / 3;
          const d = 0.15 * s;
          twig.position.set(Math.cos(a) * d, Math.sin(a) * d, 0);
          twig.rotation.z = a + side * 0.8;
          twig.position.x += Math.cos(a + side * 0.8) * 0.03 * s;
          twig.position.y += Math.sin(a + side * 0.8) * 0.03 * s;
          g.add(twig);
        }
      }
    }
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.glow, color: '#bfeaff', transparent: true, opacity: 0.8, depthWrite: false }));
    halo.scale.set(0.9, 0.9, 1);
    g.add(halo);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: this.tex.soft, transparent: true, depthWrite: false, opacity: 0.5 }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -0.53;
    g.add(shadow);
    g.userData.shadow = shadow;
    return g;
  }

  makeCloud(c) {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, roughness: 1, depthWrite: false });
    const main = new THREE.Mesh(new RoundedBoxGeometry(c.w, 0.8, c.d, 3, 0.35), m);
    main.position.y = 4.8;
    main.castShadow = true;
    g.add(main);
    const puffs = [[-0.25, 0.15, 0.55], [0.2, -0.1, 0.65], [0.05, 0.2, 0.45]];
    for (const [px, pz, s] of puffs) {
      const p = new THREE.Mesh(new RoundedBoxGeometry(c.w * s, 0.6, c.d * s, 3, 0.25), m);
      p.position.set(px * c.w, 5.3, pz * c.d);
      g.add(p);
    }
    return g;
  }

  makeIgloo() {
    const g = new THREE.Group();
    const m = mat('#ffffff', { map: this.tex.igloo, roughness: 0.6 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m);
    const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.36, 16, 1, false, 0, Math.PI), m);
    tunnel.rotation.z = Math.PI / 2; tunnel.rotation.y = Math.PI / 2;
    tunnel.position.set(0, 0, 0.4);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.15, 16, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#2b4a66' }));
    hole.position.set(0, 0.001, 0.585);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 6), mat('#8b5a3c'));
    pole.position.set(0.18, 0.68, -0.1);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.16, 6, 1), new THREE.MeshStandardMaterial({ color: '#4fb7ff', side: THREE.DoubleSide }));
    flag.position.set(0.31, 0.88, -0.1);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.glow, color: '#bfe6ff', transparent: true, opacity: 0.55, depthWrite: false }));
    glow.scale.set(1.8, 1.8, 1); glow.position.y = 0.3;
    for (const o of [dome, tunnel]) o.receiveShadow = true;
    g.add(dome, tunnel, hole, pole, flag, glow);
    g.userData.flag = flag;
    return g;
  }

  // ---------------------------------------------------------------- per frame
  fitCamera(snap = false) {
    if (!this.game) return;
    const W = this.game.W;
    const pitch = (63 * Math.PI) / 180;
    const tanHalf = Math.tan(((this.camera.fov / 2) * Math.PI) / 180);
    const needW = W.w + 1.4, needD = W.h + 4.2;
    const distW = needW / (2 * tanHalf * this.camera.aspect);
    const distD = (needD * Math.sin(pitch)) / (2 * tanHalf) + 1;
    const want = Math.max(distW, distD);
    const cap = this.camera.aspect < 0.8 ? 30 : 24; // phones in portrait: see a bit more, follow the snowman
    this.follow = want > cap;
    this.camDist = Math.min(want, cap);
    this.pitch = pitch;
    if (snap) this.placeCamera(true);
  }

  placeCamera(snap) {
    const W = this.game.W, P = this.game.player;
    const tgt = this.center.clone();
    tgt.z -= 0.35; // tall houses stand along the far edge; leave room for them and the HUD
    if (this.follow) {
      // keep the snowman in view; never show much past the edges
      const tanHalf = Math.tan(((this.camera.fov / 2) * Math.PI) / 180);
      const halfW = this.camDist * tanHalf * this.camera.aspect;
      const halfD = (this.camDist * tanHalf) / Math.sin(this.pitch);
      const clamp = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
      tgt.x = clamp(P.x, halfW - 0.8, W.w - halfW + 0.8);
      tgt.z = clamp(P.z + 0.4, halfD - 1.2, W.h - halfD + 1.8);
    }
    if (snap) this.camTarget.copy(tgt); else this.camTarget.lerp(tgt, 0.06);
    const off = new THREE.Vector3(0, Math.sin(this.pitch), Math.cos(this.pitch)).multiplyScalar(this.camDist);
    this.camera.position.copy(this.camTarget).add(off);
    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
    }
    this.camera.lookAt(this.camTarget);
  }

  update(game, dt, now) {
    const W = game.W, S = game.sun;
    // sun and sky light
    const low = 1 - Math.min(1, (S.elevDeg - 10) / 45);
    const warm = new THREE.Color('#fff4dc').lerp(new THREE.Color('#ffae6b'), low * 0.85);
    this.sunLight.color.copy(warm);
    this.sunLight.intensity = 2.2 + (1 - low) * 0.8;
    this.hemi.intensity = 0.7 + (1 - low) * 0.25;
    this.hemi.color.set('#d6ecff').lerp(new THREE.Color('#ffd2b8'), low * 0.5);
    const d = S.dir;
    this.sunLight.position.set(this.center.x + d[0] * 40, d[1] * 40, this.center.z + d[2] * 40);
    this.sunLight.target.position.copy(this.center);

    // water and ice
    this.waterMat.color.setHSL(0.56, 0.85, 0.58 + Math.sin(now * 2) * 0.03);
    for (const w of this.dyn.water) {
      const ice = w.q.raft ? 0 : w.q.ice;
      w.iceMat.opacity = Math.min(1, ice * 1.15);
      w.ice.visible = ice > 0.02;
      w.ice.scale.y = 0.4 + ice * 0.6;
      w.iceMat.color.setRGB(1, 1, 1).lerp(new THREE.Color('#9fd8f5'), ice < 0.5 ? 0.6 : 0);
      if (w.q.raft && !this.dyn.rafts.has(w.q)) {
        const raft = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.2, 0.86, 2, 0.05), mat('#ffffff', { map: this.tex.crate }));
        raft.position.set(w.q.i + 0.5, -0.08, w.q.j + 0.5);
        raft.receiveShadow = true;
        this.level.add(raft);
        this.dyn.rafts.set(w.q, raft);
      }
      const raft = this.dyn.rafts.get(w.q);
      if (raft) raft.position.y = -0.1 + Math.sin(now * 2 + w.q.i) * 0.015;
    }
    for (const g of this.dyn.doors) {
      const h = Math.max(0.001, 1 - g.d.open);
      g.m.scale.y = h;
      g.m.position.y = (DOOR_HEIGHT * h) / 2;
      g.m.visible = h > 0.01;
    }
    for (const p of this.dyn.panels) {
      p.bulbMat.color.set(p.p.lit ? '#ffe066' : '#666a77');
      p.bulbMat.emissive.set(p.p.lit ? '#ffcc00' : '#000000');
      p.bulbMat.emissiveIntensity = p.p.lit ? 1.4 + Math.sin(now * 8) * 0.3 : 0;
    }
    for (const c of this.dyn.crates) {
      c.m.visible = !c.c.sunk;
      c.m.position.set(c.c.x + 0.5, 0.45, c.c.z + 0.5);
    }
    for (const f of this.dyn.flakes) {
      if (f.f.taken) f.gone = Math.min(1, f.gone + dt * 4);
      f.g.visible = f.gone < 1;
      const s = 1 + f.gone * 0.8;
      f.g.scale.setScalar(s * (1 - f.gone * 0.9));
      f.g.position.y = 0.55 + Math.sin(now * 2.2 + f.f.x) * 0.08 + f.gone * 0.6;
      f.g.rotation.y = now * 1.4 + f.f.z;
      f.g.userData.shadow.position.y = -f.g.position.y + 0.02;
    }
    for (const c of this.dyn.clouds) {
      const p = cloudPos(c.c);
      c.g.position.set(p.x, 0, p.z);
    }
    this.goal.userData.flag.rotation.y = Math.sin(now * 3) * 0.25;

    this.snowman.update(game, dt, now, this.particles);
    this.particles.update(dt);
    this.shake = Math.max(0, this.shake - dt * 2);
    this.placeCamera(false);
    this.renderer.render(this.scene, this.camera);
  }

  burst(kind, x, z) { this.particles.burst(kind, x, z); }
}
