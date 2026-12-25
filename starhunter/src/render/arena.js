// The room: floor tiles, the forest around it, rocks, water, pots and the three gates in the top wall.
import * as THREE from 'three';
import { mats, geometry, modelBox, modelSize } from './assets.js';
import { toon, outlineMat, hull, shape } from './toon.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ARENA_W as W, ARENA_H as H, ROOM_TYPES } from '../game/data.js';
import { FLOOR, ROCK, WATER, POT, mulberry } from '../game/rooms.js';

const GATES = [2.5, 5.5, 8.5];

// little painted details scattered on each land's floor (flowers, pebbles, sparkles ...)
const DECO = [
  { kind: ['tuft', 'flower'], colors: { tuft: ['#8fe07a', '#63c46a'], flower: ['#fff6e0', '#ffe066', '#ff9ec4'] } },
  { kind: ['tuft', 'pebble'], colors: { tuft: ['#e0a04a', '#c47a38'], pebble: ['#d9a878', '#a87456', '#f0caa0'] } },
  { kind: ['spark', 'pebble'], colors: { spark: ['#ffffff', '#bfefff'], pebble: ['#dff4ff', '#b8d8f0'] } },
  { kind: ['spark', 'shard'], colors: { spark: ['#f0d8ff', '#c8a0ff'], shard: ['#c98aff', '#8ff0ff'] } },
  { kind: ['pebble', 'ember'], colors: { pebble: ['#3a2a30', '#54383a'], ember: ['#ff8a2a', '#ffc04a'] } },
  { kind: ['flower', 'spark'], colors: { flower: ['#ffe27a', '#ffffff', '#b8c8ff'], spark: ['#fff6c0', '#c0d8ff'] } },
];
function decoGeometry(kind) {
  if (kind === 'tuft') {
    return mergeGeometries([-1, 0, 1].map((k) => new THREE.ConeGeometry(0.035, 0.2 - Math.abs(k) * 0.05, 4).translate(k * 0.06, 0.08, 0).rotateZ(-k * 0.25)));
  }
  if (kind === 'flower') {
    const petals = [0, 1, 2, 3, 4].map((i) => new THREE.CircleGeometry(0.052, 8).translate(0, 0.06, 0).rotateZ((i / 5) * Math.PI * 2));
    return mergeGeometries(petals).rotateX(-Math.PI / 2).translate(0, 0.03, 0);
  }
  if (kind === 'spark') return shape([[0, 0.12], [0.022, 0.022], [0.12, 0], [0.022, -0.022], [0, -0.12], [-0.022, -0.022], [-0.12, 0], [-0.022, 0.022]]).rotateX(-Math.PI / 2).translate(0, 0.03, 0);
  if (kind === 'shard') return new THREE.OctahedronGeometry(0.06, 0).scale(0.7, 2, 0.7).translate(0, 0.07, 0);
  if (kind === 'ember') return new THREE.OctahedronGeometry(0.035, 0).translate(0, 0.02, 0);
  return new THREE.DodecahedronGeometry(0.07, 0).scale(1, 0.55, 1).translate(0, 0.02, 0);
}
const RING = 5;

function hash(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

const portalVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const portalFrag = `uniform vec3 color; uniform float time; uniform float open; varying vec2 vUv;
  void main(){
    vec2 p = vUv - vec2(0.5, 0.42);
    p.x *= 1.25;
    float r = length(p);
    float a = atan(p.y, p.x);
    float swirl = sin(a * 5.0 + r * 18.0 - time * 4.0) * 0.5 + 0.5;
    float edge = smoothstep(0.5, 0.36, r);
    float core = smoothstep(0.3, 0.0, r);
    vec3 col = color * (0.55 + swirl * 0.7) + vec3(1.0) * core * 0.7;
    float alpha = edge * open * (0.75 + swirl * 0.25);
    if (vUv.y < 0.02) alpha = 0.0;
    gl_FragColor = vec4(col * 1.6, alpha);
  }`;

export class Arena {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.pots = new Map();
    this.gates = [];
    this.time = 0;
    this.TS = 1 / modelSize('tile').x;
    // ground far beyond the ring so the horizon never shows a gap
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), toon({ color: '#7cc46a' }, { rim: false }));
    this.ground.position.set(W / 2, -0.18, H / 2);
    this.ground.receiveShadow = true;
    scene.add(this.ground);
    this.waterMat = new THREE.MeshStandardMaterial({ color: '#43b8f0', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.88, emissive: '#1a6fa0', emissiveIntensity: 0.35 });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), this.waterMat);
    this.water.position.set(W / 2, -0.14, H / 2);
    scene.add(this.water);
    this.potGeo = new THREE.LatheGeometry([
      [0, 0], [0.2, 0.02], [0.3, 0.16], [0.32, 0.3], [0.26, 0.46], [0.16, 0.54], [0.17, 0.62], [0.2, 0.64], [0, 0.64],
    ].map(([x, y]) => new THREE.Vector2(x, y)), 14);
    this.potMat = toon({ color: '#d98a50' });
    this.potBand = toon({ color: '#ffd27a', emissive: '#5a3a10', emissiveIntensity: 0.3 });
    this.buildGates();
  }

  // queue a td piece at a cell centre, sitting on the floor; drawn later as one instanced mesh per model
  place(name, material, x, z, { s = 1, sy = 1, rot = 0, y = 0 } = {}) {
    const k = this.TS * s;
    const key = name + '|' + material.uuid;
    (this.batch[key] ||= { name, material, list: [] }).list.push({ x, y: y - modelBox(name).min.y * k * sy, z, s: k, sy: k * sy, rot });
  }

  instanced(name, material, list, { receive = true, cast = false } = {}) {
    if (!list.length) return null;
    const geo = geometry(name);
    const m = new THREE.InstancedMesh(geo, material, list.length);
    const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    list.forEach((t, i) => {
      q.setFromEuler(e.set(0, t.rot || 0, 0));
      mx.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.s, t.sy ?? t.s, t.s));
      m.setMatrixAt(i, mx);
    });
    m.receiveShadow = receive; m.castShadow = cast;
    this.group.add(m);
    return m;
  }

  decorate(grid, C, rng) {
    const set = DECO[C.amb] || DECO[0];
    this.decoGeo ||= {};
    this.decoMat ||= toon({ color: '#ffffff', side: THREE.DoubleSide }, { rim: false });
    this.glowDecoMat ||= new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, toneMapped: false });
    const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
    for (const kind of set.kind) {
      const n = kind === 'spark' || kind === 'ember' ? 34 : 46;
      const geo = (this.decoGeo[kind] ||= decoGeometry(kind));
      const m = new THREE.InstancedMesh(geo, kind === 'spark' || kind === 'ember' || kind === 'shard' ? this.glowDecoMat : this.decoMat, n);
      let count = 0;
      for (let k = 0; k < n * 3 && count < n; k++) {
        // clumps: pick a spot, scatter around it; some spill past the arena edge
        const x = rng() * (W + 4) - 2, z = rng() * (H + 2) - 1;
        const i = Math.floor(x), j = Math.floor(z);
        if (i >= 0 && j >= 0 && i < W && j < H && grid[j * W + i] !== FLOOR) continue;
        const s = 0.7 + rng() * 0.7;
        q.setFromEuler(e.set(0, rng() * 6.3, 0));
        mx.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s));
        m.setMatrixAt(count, mx);
        const list = set.colors[kind];
        m.setColorAt(count, col.set(list[Math.floor(rng() * list.length)]));
        count++;
      }
      m.count = count;
      m.receiveShadow = kind !== 'spark' && kind !== 'ember';
      this.group.add(m);
    }
  }

  build(grid, C, seed) {
    // clear the last room
    for (const o of [...this.group.children]) {
      this.group.remove(o);
      if (o.isInstancedMesh) o.dispose();
    }
    this.pots.clear();
    this.batch = {};
    const rng = mulberry(seed);
    const mat = mats[C.mat] || mats.td;
    this.mat = mat;
    const TS = this.TS;
    const tileTop = (name) => -modelBox(name).max.y * TS;
    const floor = [], alt = [], ring = [];
    for (let j = -RING; j < H + RING; j++) for (let i = -RING; i < W + RING; i++) {
      const inside = i >= 0 && j >= 0 && i < W && j < H;
      if (inside && grid[j * W + i] === WATER) continue;
      const t = { x: i + 0.5, z: j + 0.5, s: TS, rot: 0 };
      if (inside) {
        const h = hash(i + seed % 97, j + seed % 89);
        (h < 0.05 ? alt : floor).push(t);
      } else ring.push(t);
    }
    for (const t of floor) t.y = tileTop(C.tile);
    for (const t of alt) t.y = tileTop(C.tileAlt);
    for (const t of ring) t.y = tileTop(C.tile) - 0.02;
    const fmat = mats[C.floorMat] || mat;
    // one tile, with a soft painted patchwork of light and shade
    const tiles = [...floor, ...alt.map((t) => ({ ...t, y: tileTop(C.tile) }))];
    const floorMesh = this.instanced(C.tile, fmat, tiles);
    const tint = new THREE.Color();
    tiles.forEach((t, i) => {
      const n = hash(Math.floor(t.x / 2.2) + seed % 31, Math.floor(t.z / 2.2)), k = 0.93 + n * 0.09 + ((Math.floor(t.x) + Math.floor(t.z)) % 2) * 0.025;
      floorMesh.setColorAt(i, tint.setScalar(k));
    });
    this.decorate(grid, C, rng);
    // the ring outside is a little darker so the arena reads as the play space
    const ringMat = fmat.clone(); ringMat.color = new THREE.Color(0.78, 0.78, 0.82);
    this.instanced(C.tile, ringMat, ring);
    this.ground.material.color.set(C.ground || '#7cc46a');
    this.waterMat.color.set(C.water);
    this.waterMat.emissive.set(C.waterGlow || '#1a6fa0');
    this.waterGlow = C.lava ? 1.1 : C.waterGlow ? 0.8 : 0.3;
    this.waterMat.opacity = C.lava ? 0.97 : 0.88;

    // a subtle grid of darker lines helps judge distances
    // props around the arena: dense beside it, thinning out further away
    const props = C.props;
    for (let j = -RING; j < H + RING; j++) for (let i = -RING; i < W + RING; i++) {
      const inside = i >= 0 && j >= 0 && i < W && j < H;
      if (inside) continue;
      const dEdge = Math.max(i < 0 ? -i : i >= W ? i - W + 1 : 0, j < 0 ? -j : j >= H ? j - H + 1 : 0);
      if (j === -1 && i >= 0 && i < W) continue; // top wall row is built below
      const bottom = j >= H;
      if (bottom && dEdge <= 2) {
        if (hash(i + 7, j) < 0.35) this.place(props[2] || props[0], mat, i + 0.5, j + 0.5, { s: 0.7, rot: rng() * 6 });
        continue;
      }
      const chance = dEdge === 1 ? 0.95 : dEdge === 2 ? 0.7 : 0.35;
      if (hash(i, j + 99) > chance) continue;
      const name = props[Math.floor(hash(i + 3, j) * props.length)];
      this.place(name, mat, i + 0.5 + (rng() - 0.5) * 0.2, j + 0.5 + (rng() - 0.5) * 0.2, { s: 0.9 + rng() * 0.5, rot: rng() * 6 });
    }

    // top wall: stone pillars between the gates
    for (let i = 0; i < W; i++) {
      if (GATES.some((g) => Math.abs(i + 0.5 - g) < 0.6)) continue;
      this.place('tower-round-bottom-a', mat, i + 0.5, -0.5, { s: 1, sy: 0.75 });
    }

    // obstacles
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const c = grid[j * W + i];
      const x = i + 0.5, z = j + 0.5;
      if (c === ROCK) {
        const h = hash(i * 3, j * 5);
        this.place(C.prop2, mat, x, z, { s: 1.75, sy: 1.9 + h * 0.6, rot: Math.floor(h * 4) * Math.PI / 2 });
        if (h > (C.crystal ? 0.45 : 0.85)) this.place(C.props.includes('snow-detail-crystal') ? 'snow-detail-crystal' : 'detail-crystal', mat, x, z, { s: C.crystal ? 0.8 : 0.6, y: 0.7 });
      } else if (c === POT) {
        const g = new THREE.Group();
        const pot = new THREE.Mesh(this.potGeo, this.potMat);
        pot.castShadow = true;
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.035, 6, 18).rotateX(Math.PI / 2), this.potBand);
        band.position.y = 0.3;
        g.add(pot, band, new THREE.Mesh(hull(this.potGeo), outlineMat(0.02)));
        g.position.set(x, 0, z);
        g.rotation.y = hash(i, j) * 6;
        this.group.add(g);
        this.pots.set(j * W + i, g);
      }
    }
    for (const b of Object.values(this.batch)) this.instanced(b.name, b.material, b.list, { cast: true });
    for (const g of this.gates) this.setGate(g, null);
  }

  buildGates() {
    this.gateGroup = new THREE.Group();
    this.scene.add(this.gateGroup);
    const stone = toon({ color: '#a8a4c0' });
    const dark = new THREE.MeshStandardMaterial({ color: '#2b2838', roughness: 0.6, metalness: 0.4 });
    for (const x of GATES) {
      const g = new THREE.Group();
      g.position.set(x, 0, -0.35);
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.0, 0.5), stone);
        pillar.position.set(side * 0.82, 1.0, 0);
        pillar.castShadow = true;
        g.add(pillar);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.6), stone);
        cap.position.set(side * 0.82, 2.06, 0);
        g.add(cap);
      }
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.13, 8, 20, Math.PI), stone);
      arch.position.y = 2.0;
      arch.castShadow = true;
      g.add(arch);
      // iron bars while closed
      const bars = new THREE.Group();
      for (let k = -3; k <= 3; k++) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 6), dark);
        b.position.set(k * 0.22, 1.2, 0);
        bars.add(b);
      }
      const cross = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.06), dark);
      cross.position.y = 1.1;
      bars.add(cross);
      g.add(bars);
      const portalMat = new THREE.ShaderMaterial({
        uniforms: { color: { value: new THREE.Color('#fff') }, time: { value: 0 }, open: { value: 0 } },
        vertexShader: portalVert, fragmentShader: portalFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      });
      const portal = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.7), portalMat);
      portal.position.set(0, 1.35, 0.02);
      g.add(portal);
      // a glowing strip on the floor that pulls the eye to an open gate
      const stripMat = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.2).rotateX(-Math.PI / 2), stripMat);
      strip.position.set(0, 0.03, 1.3);
      g.add(strip);
      const light = new THREE.PointLight('#fff', 0, 4.5, 1.5);
      light.position.set(0, 1.2, 0.6);
      g.add(light);
      this.gateGroup.add(g);
      this.gates.push({ x, g, bars, portal, portalMat, strip, stripMat, light, kind: null, open: 0 });
    }
  }

  setGate(gate, kind) {
    gate.kind = kind;
    if (kind) {
      const c = new THREE.Color(ROOM_TYPES[kind].color);
      gate.portalMat.uniforms.color.value.copy(c);
      gate.stripMat.color.copy(c);
      gate.light.color.copy(c);
    }
  }

  openDoors(doors) {
    for (const g of this.gates) this.setGate(g, null);
    for (const d of doors) {
      const g = this.gates.find((q) => Math.abs(q.x - d.x) < 0.1);
      if (g) this.setGate(g, d.kind);
    }
  }

  breakPot(x, z) {
    const k = Math.floor(z) * W + Math.floor(x);
    const g = this.pots.get(k);
    if (g) { this.group.remove(g); this.pots.delete(k); }
  }

  update(dt) {
    this.time += dt;
    for (const g of this.gates) {
      const want = g.kind ? 1 : 0;
      g.open += (want - g.open) * Math.min(1, dt * 4);
      g.bars.position.y = -g.open * 2.5;
      g.bars.visible = g.open < 0.98;
      g.portalMat.uniforms.open.value = g.open;
      g.portalMat.uniforms.time.value = this.time;
      g.portal.visible = g.open > 0.01;
      g.stripMat.opacity = g.open * (0.25 + Math.sin(this.time * 4) * 0.12);
      g.light.intensity = g.open * 6;
    }
    this.waterMat.emissiveIntensity = (this.waterGlow || 0.3) + Math.sin(this.time * 1.6) * 0.08;
  }
}

export { GATES };
