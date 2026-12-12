// Keeps the 3D scene in step with the game state and turns game events into effects.
import * as THREE from 'three';
import { Arena } from './arena.js';
import { HeroModel, EnemyModel, glowMat } from './actors.js';
import { FX, DOT } from './fx.js';
import { ROOM_TYPES, ARENA_W, ARENA_H } from '../game/data.js';
import { Ambient } from './ambient.js';

const TAU = Math.PI * 2;
const addMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
const DEATH = { shroom: '#b06bff', spider: '#a07bd0', wisp: '#ff8a3d', lancer: '#ffc08a', guard: '#c9d3ff', healer: '#7fffb0', sniper: '#ff6b6b', ghost: '#bfe6ff', golemite: '#d8b0ff', prism: '#e8c8ff', imp: '#ff6a3a', magma: '#ff8a2a', seraph: '#ffe9a0', sprout: '#8fd36a', bat: '#9a6bff', slime: '#53d6a6', slimelet: '#53d6a6', archer: '#ff9a5a', turret: '#c9d3e6', bomber: '#ffb35a', caster: '#c26bff', knight: '#e0e6ff' };

function sprite(color, size, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
}

// keeps one mesh per game object, made on demand and dropped when the object goes away
class Sync {
  constructor(scene, make, update) { this.scene = scene; this.make = make; this.upd = update; this.map = new Map(); this.seen = new Set(); }
  run(list, dt) {
    this.seen.clear();
    for (const o of list) {
      let m = this.map.get(o);
      if (!m) { m = this.make(o); this.map.set(o, m); this.scene.add(m); }
      this.seen.add(o);
      this.upd(o, m, dt);
    }
    for (const [o, m] of this.map) if (!this.seen.has(o)) { this.scene.remove(m); this.map.delete(o); m.userData.onRemove?.(o, m); }
  }
  clear() { for (const [o, m] of this.map) { this.scene.remove(m); m.userData.onRemove?.(o, m); } this.map.clear(); }
}

export function createView(stage, numbers) {
  const { scene, camera } = stage;
  const fx = new FX(scene);
  const arena = new Arena(scene);
  const ambient = new Ambient(scene, ARENA_W, ARENA_H);
  let ambientCh = -1;
  const enemyModels = new Map();
  const dying = [];
  let hero = null, game = null;
  let time = 0, trailT = 0, dashFx = 0;

  // ---------------------------------------------------------- shared geometry
  const shaftGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.55, 5).rotateX(Math.PI / 2);
  const tipGeo = new THREE.ConeGeometry(0.06, 0.16, 6).rotateX(Math.PI / 2).translate(0, 0, 0.33);
  const ballGeo = new THREE.SphereGeometry(1, 12, 8);
  const coinGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.04, 14).rotateX(Math.PI / 2);
  const gemGeo = new THREE.OctahedronGeometry(0.11, 0);
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.12);
  heartShape.bezierCurveTo(-0.22, 0.02, -0.14, 0.2, 0, 0.09);
  heartShape.bezierCurveTo(0.14, 0.2, 0.22, 0.02, 0, -0.12);
  const heartGeo = new THREE.ExtrudeGeometry(heartShape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }).translate(0, 0, -0.03);
  const discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  const ringGeo = new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2);
  const stripGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const starShape = new THREE.Shape();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, r = i % 2 ? 0.08 : 0.26; const f = i ? 'lineTo' : 'moveTo'; starShape[f](Math.sin(a) * r, Math.cos(a) * r); }
  const bladeGeo = new THREE.ShapeGeometry(starShape).rotateX(-Math.PI / 2);

  const ELEM = { fire: '#ff7a2f', ice: '#6fd8ff', bolt: '#ffe14a', poison: '#8de04a' };
  function arrowColor() {
    const el = game.s.el;
    const top = Object.entries(el).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])[0];
    if (game.hero.id === 'nova') return top ? ELEM[top[0]] : '#b9a6ff';
    if (game.hero.id === 'rex') return top ? ELEM[top[0]] : '#ffe08a';
    if (game.hero.id === 'kai') return top ? ELEM[top[0]] : '#9fd0ff';
    if (game.hero.id === 'mira') return top ? ELEM[top[0]] : '#7fffd8';
    if (game.hero.id === 'luna') return top ? ELEM[top[0]] : '#fff0a8';
    return top ? ELEM[top[0]] : '#d8fff4';
  }

  // ---------------------------------------------------------- player projectiles
  const arrows = new Sync(scene, (a) => {
    const g = new THREE.Group();
    const col = a.focus ? '#ffd54a' : a.kind === 'pet' ? '#9fe8ff' : arrowColor();
    if (a.kind === 'arrow') {
      const m = glowMat(col, a.focus ? 4 : 2.2);
      g.add(new THREE.Mesh(shaftGeo, m), new THREE.Mesh(tipGeo, m));
      const s = sprite(col, a.focus ? 0.9 : 0.45, 0.8); s.position.z = 0.25; g.add(s);
    } else if (a.kind === 'orb') {
      const core = new THREE.Mesh(ballGeo, glowMat('#ffffff', 2)); core.scale.setScalar(0.1);
      g.add(core, sprite(col, 0.75, 0.95));
    } else if (a.kind === 'spear') {
      const m = glowMat(a.volt ? '#ffe14a' : col, a.volt ? 4 : 2);
      const shaft = new THREE.Mesh(shaftGeo, m); shaft.scale.set(1.4, 1.4, 1.9);
      const tip = new THREE.Mesh(tipGeo, m); tip.scale.set(1.8, 1.8, 1.8); tip.position.z = 0.25;
      g.add(shaft, tip);
      const s = sprite(a.volt ? '#ffe14a' : col, a.volt ? 1.4 : 0.6, 0.8); s.position.z = 0.45; g.add(s);
    } else if (a.kind === 'moon') {
      const m = new THREE.Mesh(moonGeo, glowMat(col, 2.6));
      g.add(m, sprite(col, 0.7, 0.7));
      g.userData.spin = m;
    } else if (a.kind === 'bullet') {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.22, 3, 6).rotateX(Math.PI / 2), glowMat(col, 3));
      g.add(m, sprite(col, 0.35, 0.7));
    } else {
      g.add(sprite(col, 0.4, 1));
    }
    g.scale.setScalar(a.size);
    g.userData.col = col;
    return g;
  }, (a, g, dt) => {
    g.position.set(a.x, 0.6, a.z);
    g.rotation.y = Math.atan2(a.vx, a.vz);
    if (g.userData.spin) g.userData.spin.rotation.y += dt * 18;
  });
  // crescent blade for Luna
  const moonShape = new THREE.Shape();
  moonShape.absarc(0, 0, 0.3, Math.PI * 0.1, Math.PI * 1.9, false);
  moonShape.absarc(0.12, 0, 0.24, Math.PI * 1.85, Math.PI * 0.15, true);
  const moonGeo = new THREE.ShapeGeometry(moonShape).rotateX(-Math.PI / 2);

  // ---------------------------------------------------------- enemy projectiles
  const bulletMat = glowMat('#ff4f7a', 2.4);
  const coreMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const fireMat = glowMat('#ff6a1a', 2.6), starBulletMat = glowMat('#ffe08a', 2.6), shardMat = glowMat('#d8b0ff', 2.2);
  const shardGeo = new THREE.OctahedronGeometry(0.1, 0).scale(0.7, 0.7, 1.8);
  const axeMat = new THREE.MeshStandardMaterial({ color: '#d9dde6', metalness: 0.6, roughness: 0.3, emissive: '#ff6a3a', emissiveIntensity: 0.5 });
  const bullets = new Sync(scene, (b) => {
    const g = new THREE.Group();
    if (b.kind === 'axe') {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 0.22), axeMat);
      const head2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.75), axeMat);
      g.add(head, head2, sprite('#ff7a4a', 1.2, 0.5));
    } else if (b.kind === 'snipe') {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.6, 3, 6).rotateX(Math.PI / 2), glowMat('#ff2a4a', 4));
      g.add(m, sprite('#ff5a6a', 0.8, 0.9));
    } else if (b.kind === 'wave') {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 6, 12, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), glowMat('#b46bff', 3));
      g.add(arc, sprite('#b46bff', 0.9, 0.7));
    } else if (b.kind === 'fire') {
      const outer = new THREE.Mesh(ballGeo, fireMat); outer.scale.setScalar(b.r);
      const core = new THREE.Mesh(ballGeo, coreMat); core.scale.setScalar(b.r * 0.5);
      g.add(outer, core, sprite('#ff7a2f', b.r * 6, 0.8));
    } else if (b.kind === 'star') {
      const st = new THREE.Mesh(bladeGeo, starBulletMat); st.scale.setScalar(b.r * 4.2);
      g.add(st, sprite('#ffe9a0', b.r * 5, 0.75));
      g.userData.spin = true;
    } else if (b.kind === 'shard') {
      const m = new THREE.Mesh(shardGeo, shardMat); m.scale.setScalar(b.r * 3);
      g.add(m, sprite('#d8b0ff', b.r * 4, 0.6));
    } else {
      const outer = new THREE.Mesh(ballGeo, bulletMat); outer.scale.setScalar(b.r);
      const core = new THREE.Mesh(ballGeo, coreMat); core.scale.setScalar(b.r * 0.55);
      g.add(outer, core, sprite('#ff3b6b', b.r * 5, 0.75));
    }
    return g;
  }, (b, g, dt) => {
    g.position.set(b.x, 0.55, b.z);
    if (b.kind === 'axe') g.rotation.y = b.spin || 0;
    else if (g.userData.spin) g.rotation.y += dt * 8;
    else g.rotation.y = Math.atan2(b.vx, b.vz);
  });

  // bombs: warning circle on the ground plus a lobbed bomb
  const bombs = new Sync(scene, (m) => {
    const g = new THREE.Group();
    const wc = m.spike ? m.color : '#ff3b3b';
    const edge = new THREE.Mesh(ringGeo, addMat(wc, 0.85)); edge.scale.setScalar(m.r); edge.position.y = 0.05;
    const fill = new THREE.Mesh(discGeo, addMat(wc, 0.28)); fill.position.y = 0.04;
    g.add(edge, fill);
    g.userData.fill = fill; g.userData.edge = edge;
    if (m.fall) {
      const rock = new THREE.Group();
      const r = new THREE.Mesh(rockGeo, new THREE.MeshStandardMaterial({ color: '#4a2a20', emissive: '#ff4a10', emissiveIntensity: 1.2, roughness: 0.8, flatShading: true }));
      rock.add(r, sprite('#ff7a2f', 1.6, 0.8));
      rock.scale.setScalar(m.r * 0.5);
      scene.add(rock);
      g.userData.rock = rock;
      g.userData.onRemove = () => scene.remove(rock);
    }
    if (!m.boss && !m.self) {
      const bomb = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ color: '#2a2630', roughness: 0.4, emissive: '#ff5a2a', emissiveIntensity: 0 }));
      bomb.scale.setScalar(0.18);
      bomb.castShadow = true;
      const fuse = sprite('#ffb04a', 0.35, 1); fuse.position.y = 1.1; bomb.add(fuse);
      scene.add(bomb);
      g.userData.bomb = bomb;
      g.userData.onRemove = () => scene.remove(bomb);
    }
    return g;
  }, (m, g) => {
    const k = 1 - Math.max(0, m.t) / m.total;
    g.position.set(m.x, 0, m.z);
    g.userData.fill.scale.setScalar(Math.max(0.01, m.r * k));
    g.userData.edge.material.opacity = 0.55 + Math.sin(time * 20) * 0.3 * k;
    const rock = g.userData.rock;
    if (rock) {
      const fk = 1 - k;
      rock.position.set(m.x + fk * 2, 0.3 + fk * 12, m.z - fk * 1.2);
      rock.rotation.x += 0.1; rock.rotation.z += 0.07;
      if (Math.random() < 0.5) fx.sprite('#ff8a3d', rock.position.x, rock.position.y, rock.position.z, { size: 0.6, life: 0.35, grow: -1 });
    }
    const bomb = g.userData.bomb;
    if (bomb) {
      const fk = Math.min(1, k * 1.4);
      bomb.position.set(m.sx + (m.x - m.sx) * fk, 0.25 + Math.sin(fk * Math.PI) * 2.6, m.sz + (m.z - m.sz) * fk);
      bomb.material.emissiveIntensity = fk >= 1 ? (Math.sin(time * 30) > 0 ? 1.5 : 0) : 0;
    }
  });

  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  // boss lasers
  const lasers = new Sync(scene, (L) => {
    const g = new THREE.Group();
    const warn = new THREE.Mesh(stripGeo, addMat('#ff3b5c', 0.5));
    warn.scale.set(0.12, 1, 18); warn.position.y = 0.06;
    const beam = new THREE.Mesh(stripGeo, addMat('#ff6b8b', 0.9));
    beam.scale.set(0.9, 1, 18); beam.position.y = 0.6;
    const core = new THREE.Mesh(stripGeo, addMat('#ffffff', 1));
    core.scale.set(0.3, 1, 18); core.position.y = 0.62;
    g.add(warn, beam, core);
    g.userData = { warn, beam, core };
    if (L.len || L.thin) {
      const len = L.len || 18;
      for (const m of [warn, beam, core]) m.scale.z = len;
      beam.material = addMat('#d8a8ff', 0.9); beam.scale.x = 0.5; core.scale.x = 0.16; beam.position.y = core.position.y = 0.75;
      warn.material = addMat('#c88aff', 0.5);
      g.userData.thin = true;
    }
    return g;
  }, (L, g) => {
    g.position.set(L.owner.x, 0, L.owner.z);
    g.rotation.y = L.a;
    const on = L.warn <= 0;
    g.userData.warn.visible = !on;
    g.userData.warn.material.opacity = 0.3 + (Math.sin(time * 30) > 0 ? 0.4 : 0);
    const thin = g.userData.thin;
    g.userData.warn.scale.x = thin ? 0.05 + (0.85 - Math.max(0, L.warn)) * 0.3 : 0.08 + (1.1 - Math.max(0, L.warn)) * 0.5;
    g.userData.beam.visible = g.userData.core.visible = on;
    g.userData.beam.scale.x = (thin ? 0.5 : 0.8) + Math.sin(time * 40) * 0.12;
    if (thin) g.position.y = 0;
  });

  // meteors from the skill: a target on the ground and a falling star
  const meteors = new Sync(scene, (m) => {
    const g = new THREE.Group();
    const col = m.rain ? '#d8fff4' : '#ffe9a0';
    const ring = new THREE.Mesh(ringGeo, addMat(col, 0.8)); ring.scale.setScalar(m.r || 1.5); ring.position.y = 0.05;
    const star = new THREE.Group();
    star.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), glowMat(m.rain ? '#e8fffa' : '#fff2b0', 4)), sprite(m.rain ? '#7ff0d0' : '#ffd54a', 2, 0.9));
    if (m.rain) star.scale.setScalar(0.45);
    g.add(ring, star);
    g.userData = { ring, star };
    return g;
  }, (m, g) => {
    const k = Math.max(0, m.t) / m.total;
    g.position.set(m.x, 0, m.z);
    g.userData.star.position.set(k * 2.5, 0.4 + k * 9, k * -1.5);
    g.userData.star.rotation.y += 0.3;
    g.userData.ring.rotation.y = time * 2;
    g.userData.ring.scale.setScalar((m.r || 1.5) * (0.6 + 0.4 * (1 - k)));
    if (Math.random() < 0.6) fx.sprite('#ffd54a', m.x + k * 2.5, 0.4 + k * 9, m.z - k * 1.5, { size: 0.5, life: 0.3, grow: -0.8 });
  });

  // fire left behind by a dash
  const hazards = new Sync(scene, () => {
    const g = new THREE.Group();
    const d = new THREE.Mesh(discGeo, addMat('#ff6a1a', 0.5)); d.scale.setScalar(0.6); d.position.y = 0.04;
    g.add(d);
    g.userData.d = d;
    return g;
  }, (h, g) => {
    g.position.set(h.x, 0, h.z);
    g.userData.d.material.opacity = Math.min(1, h.t) * (0.35 + Math.random() * 0.25);
    if (Math.random() < 0.08) fx.sprite('#ff8a3d', h.x + (Math.random() - 0.5) * 0.6, 0.15, h.z + (Math.random() - 0.5) * 0.6, { vy: 1.6, size: 0.35, life: 0.5 });
  });

  // enemy floor patches: poison clouds and sticky webs
  const webTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = 2;
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62); x.stroke(); }
    for (let r = 12; r < 64; r += 11) { x.beginPath(); for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2; const px = 64 + Math.cos(a) * r, py = 64 + Math.sin(a) * r; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const zoneGeo = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
  const zones = new Sync(scene, (z) => {
    const g = new THREE.Group();
    let m;
    if (z.kind === 'web') m = new THREE.Mesh(zoneGeo, new THREE.MeshBasicMaterial({ map: webTex, transparent: true, opacity: 0.8, depthWrite: false }));
    else if (z.kind === 'lava') {
      m = new THREE.Mesh(zoneGeo, new THREE.MeshBasicMaterial({ color: '#ff5a10', transparent: true, opacity: 0.7, depthWrite: false }));
      const edge = new THREE.Mesh(ringGeo, addMat('#ffb04a', 0.7)); edge.position.y = 0.01; g.add(edge); g.userData.edge = edge;
    } else {
      m = new THREE.Mesh(zoneGeo, new THREE.MeshBasicMaterial({ color: '#9a4adf', transparent: true, opacity: 0.4, depthWrite: false }));
      const edge = new THREE.Mesh(ringGeo, addMat('#c88aff', 0.6)); edge.position.y = 0.01; g.add(edge); g.userData.edge = edge;
    }
    m.position.y = 0.035;
    g.add(m);
    g.userData.m = m;
    g.rotation.y = Math.random() * TAU;
    return g;
  }, (z, g, dt) => {
    g.position.set(z.x, 0, z.z);
    const grow = Math.min(1, (z.total - z.t) * 5), fade = Math.min(1, z.t * 1.5);
    g.scale.setScalar(z.r * grow);
    if (z.kind === 'web') g.userData.m.material.opacity = 0.75 * fade;
    else if (z.kind === 'lava') {
      g.userData.m.material.opacity = (0.6 + Math.sin(time * 6 + z.x * 3) * 0.12) * fade;
      g.userData.edge.material.opacity = 0.6 * fade;
      if (Math.random() < dt * 4) fx.sprite('#ff8a3d', z.x + (Math.random() - 0.5) * z.r, 0.1, z.z + (Math.random() - 0.5) * z.r, { vy: 1.4, size: 0.3, life: 0.5 });
    } else {
      g.userData.m.material.opacity = (0.32 + Math.sin(time * 3 + z.x) * 0.06) * fade;
      g.userData.edge.material.opacity = 0.5 * fade;
      g.rotation.y += dt * 0.3;
      if (Math.random() < dt * 10) fx.sprite(Math.random() < 0.5 ? '#b06bff' : '#8de04a', z.x + (Math.random() - 0.5) * z.r * 1.5, 0.15, z.z + (Math.random() - 0.5) * z.r * 1.5, { vy: 0.7, size: 0.45, life: 1, add: false });
    }
  });

  // pickups
  const gemMat = glowMat('#5affc8', 1.6), goldMat = new THREE.MeshStandardMaterial({ color: '#ffcf3a', metalness: 0.7, roughness: 0.25, emissive: '#a06a00', emissiveIntensity: 0.6 });
  const heartMat = glowMat('#ff4f6b', 1.2);
  const pickups = new Sync(scene, (q) => {
    const g = new THREE.Group();
    if (q.kind === 'xp') g.add(new THREE.Mesh(gemGeo, gemMat), sprite('#5affc8', 0.4, 0.5));
    else if (q.kind === 'gold') { const c = new THREE.Mesh(coinGeo, goldMat); c.castShadow = true; g.add(c); }
    else { g.add(new THREE.Mesh(heartGeo, heartMat), sprite('#ff4f6b', 0.7, 0.6)); g.scale.setScalar(1.4); }
    g.userData.ph = Math.random() * 6;
    return g;
  }, (q, g) => {
    g.position.set(q.x, 0.22 + q.y + Math.sin(time * 4 + g.userData.ph) * 0.05, q.z);
    g.rotation.y = time * 3 + g.userData.ph;
  });

  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64).rotateX(-Math.PI / 2), addMat('#9fe4ff', 0.35));
  auraRing.visible = false; scene.add(auraRing);
  const ultGlow = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 6).rotateX(-Math.PI / 2), addMat('#ffffff', 0.6));
  ultGlow.visible = false; scene.add(ultGlow);

  // spinning blades around the hero
  const bladeMat = glowMat('#ffe9a0', 2.2);
  const blades = [];
  const pets = [];

  // props in rest rooms
  const propGroup = new THREE.Group();
  scene.add(propGroup);
  let propModels = [];
  function buildProps() {
    for (const o of [...propGroup.children]) propGroup.remove(o);
    propModels = [];
    for (const pr of game.props) {
      const g = new THREE.Group();
      g.position.set(pr.x, 0, pr.z);
      const ud = { pr };
      if (pr.type === 'chest') {
        const wood = new THREE.MeshStandardMaterial({ color: '#a2622e', roughness: 0.7 });
        const trim = new THREE.MeshStandardMaterial({ color: '#ffcf4a', metalness: 0.6, roughness: 0.3, emissive: '#6a4800', emissiveIntensity: 0.5 });
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 0.55), wood); base.position.y = 0.225; base.castShadow = true;
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.59), trim); band.position.y = 0.4;
        const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.45, -0.275);
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.8, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), wood);
        lid.position.z = 0.275; lid.castShadow = true;
        const lock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.06), trim); lock.position.set(0, 0.42, 0.29);
        lidPivot.add(lid);
        g.add(base, band, lidPivot, lock);
        const glow = sprite('#ffd54a', 2.2, 0.5); glow.position.y = 0.6; g.add(glow);
        ud.lid = lidPivot; ud.glow = glow;
      } else if (pr.type === 'spring') {
        const stone = new THREE.MeshStandardMaterial({ color: '#b9b4c8', roughness: 0.8 });
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.14, 8, 28).rotateX(Math.PI / 2), stone); rim.position.y = 0.14; rim.castShadow = true;
        const water = new THREE.Mesh(new THREE.CircleGeometry(0.72, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4fe0c0', emissive: '#2ab89a', emissiveIntensity: 1.2, transparent: true, opacity: 0.85 }));
        water.position.y = 0.16;
        const glow = sprite('#4fe0c0', 2.6, 0.5); glow.position.y = 0.6;
        g.add(rim, water, glow);
        ud.water = water; ud.glow = glow;
      } else if (pr.type === 'shop') {
        const wood = new THREE.MeshStandardMaterial({ color: '#8a5a32', roughness: 0.8 });
        const cloth = new THREE.MeshStandardMaterial({ color: '#4fa8ff', roughness: 0.8, side: THREE.DoubleSide });
        const table = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 0.6), wood); table.position.y = 0.275; table.castShadow = true;
        g.add(table);
        for (const sx of [-0.75, 0.75]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6), wood); post.position.set(sx, 0.8, -0.25); g.add(post); }
        const awning = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.8, 6, 1), cloth); awning.position.set(0, 1.55, 0); awning.rotation.x = -1.0; g.add(awning);
        ud.cards = [];
        for (let k = 0; k < 3; k++) {
          const c = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.02), glowMat(['#9fb4cc', '#4fa8ff', '#b46bff'][k], 1.2));
          c.position.set(-0.45 + k * 0.45, 0.95, 0.1);
          g.add(c); ud.cards.push(c);
        }
        const coin = new THREE.Mesh(coinGeo, goldMat); coin.position.set(0.55, 0.62, 0.1); coin.rotation.x = Math.PI / 2; g.add(coin);
      }
      g.userData = ud;
      propGroup.add(g);
      propModels.push(g);
    }
  }

  // telegraphs for enemy attacks: aim lines and charge lanes
  const tele = new Sync(scene, (e) => {
    const g = new THREE.Group();
    const lane = new THREE.Mesh(stripGeo, addMat('#ff3b3b', 0.25));
    const edge = new THREE.Mesh(stripGeo, addMat('#ff6b6b', 0.6));
    lane.position.y = 0.04; edge.position.y = 0.05;
    g.add(lane, edge);
    g.userData = { lane, edge };
    return g;
  }, (e, g) => {
    g.position.set(e.x, 0, e.z);
    let len, w, ang, k;
    if (e.boss) { len = 12; w = e.r * 2; ang = e.aim; k = 1 - Math.max(0, e.t) / 0.65; }
    else if (e.def.ai === 'charger') { len = 7; w = e.r * 2; ang = e.aim; k = 1 - Math.max(0, e.t) / 0.75; }
    else if (e.def.ai === 'lunge') { len = 3.9; w = e.r * 1.6; ang = e.aim; k = 1 - Math.max(0, e.t) / 0.5; }
    else if (e.def.ai === 'sniper') { len = 16; w = e.t < 0.35 ? 0.1 : 0.05; ang = e.aim; k = 1 - Math.max(0, e.t) / 1.25; }
    else { len = 9; w = 0.12; ang = e.face; k = 1 - Math.max(0, e.t) / (e.def.ai === 'turret' ? 0.6 : 0.55); }
    g.rotation.y = ang;
    g.userData.lane.scale.set(w, 1, len);
    g.userData.edge.scale.set(w, 1, len * Math.min(1, k));
    g.userData.edge.material.opacity = 0.35 + k * 0.5;
    g.visible = e.def.ai !== 'turret';
  });

  // ---------------------------------------------------------- room building
  function buildRoom() {
    stage.setChapter(game.C);
    if (ambientCh !== game.chapter) { ambientCh = game.chapter; ambient.setChapter(game.chapter); }
    arena.build(game.grid, game.C, game.globalRoom * 7919 + 13);
    for (const [, m] of enemyModels) m.dispose(scene);
    enemyModels.clear();
    for (const d of dying) d.m.dispose(scene);
    dying.length = 0;
    arrows.clear(); bullets.clear(); bombs.clear(); lasers.clear(); meteors.clear(); hazards.clear(); zones.clear(); pickups.clear(); tele.clear();
    fx.clear();
    buildProps();
  }

  function setGame(g) {
    game = g;
    if (hero) scene.remove(hero.group);
    hero = new HeroModel(g.hero);
    scene.add(hero.group);
    for (const b of blades) scene.remove(b); blades.length = 0;
    for (const p of pets) scene.remove(p); pets.length = 0;
    numbers.clear();
    buildRoom();
    stage.focusZ = g.p.z;
  }

  // ---------------------------------------------------------- events
  function num(e) {
    if (e.label) { numbers.add(e.label, e.x, e.h + 0.5, e.z, { color: '#ff4f6b', size: 1.4, crit: true, life: 1 }); return; }
    const color = e.focus ? '#ffd54a' : e.crit ? '#ffef5a' : e.color || '#ffffff';
    numbers.add(String(e.amount), e.x, (e.h || 1) + 0.3, e.z, { color, size: e.focus ? 1.7 : e.crit ? 1.35 : e.small ? 0.75 : 1, crit: e.crit || e.focus, life: e.focus ? 1 : 0.7 });
  }

  function handle(ev) {
    const p = game.p;
    switch (ev.type) {
      case 'room': buildRoom(); break;
      case 'doors': arena.openDoors(game.doors); break;
      case 'spawn': break;
      case 'shoot': {
        const a = hero.body.rotation.y;
        fx.sprite(ev.focus ? '#ffd54a' : '#ffffff', p.x + Math.sin(a) * 0.4, 0.65, p.z + Math.cos(a) * 0.4, { size: ev.focus ? 1.2 : 0.5, life: 0.1 });
        break;
      }
      case 'focus':
        fx.ring('#ffd54a', p.x, p.z, 0.3, 2.2, 0.4);
        stage.kick.set(-Math.sin(hero.body.rotation.y) * 0.25, 0, -Math.cos(hero.body.rotation.y) * 0.25);
        stage.addShake(0.25);
        break;
      case 'block': fx.ring('#7fd8ff', ev.x, ev.z, 0.4, 1.6, 0.4); fx.burst('#7fd8ff', ev.x, 0.6, ev.z, 14, { speed: 4 }); break;
      case 'hurt':
        fx.burst('#ff4f6b', ev.x, 0.6, ev.z, 14, { speed: 4 });
        numbers.add('-' + ev.amount, ev.x, 1.4, ev.z, { color: '#ff4f6b', size: 1.2, cls: 'hurt' });
        stage.addShake(0.6);
        break;
      case 'revive':
        fx.pillar('#ffd54a', ev.x, ev.z, 1.6, 0.9);
        fx.ring('#ffd54a', ev.x, ev.z, 0.5, 5, 0.7);
        stage.addShake(0.5);
        break;
      case 'dead': hero.die(); stage.addShake(0.8); fx.burst('#ff4f6b', p.x, 0.6, p.z, 24, { speed: 5 }); break;
      case 'thud': fx.burst('#c9b59a', ev.x, 0.3, ev.z, 12, { speed: 3, add: false, grav: -3 }); stage.addShake(0.3); break;
      case 'phase2': {
        const c = ev.third ? '#ffd76a' : '#b46bff';
        fx.ring(c, ev.x, ev.z, 0.5, 9, 0.9); fx.pillar(c, ev.x, ev.z, 1.2, 1.6); stage.addShake(ev.third ? 1.2 : 0.9);
        break;
      }
      case 'pull': vortex(ev.e); break;
      case 'loot': fx.pillar('#ffd54a', p.x, p.z, 1.0, 0.6); break;
      case 'slam': fx.ring('#e0c9a0', ev.x, ev.z, 0.5, 4, 0.5); fx.burst('#c9b59a', ev.x, 0.3, ev.z, 26, { speed: 6, add: false, size: 0.4 }); stage.addShake(1); break;
      case 'blinkwarn': marker(ev.x, ev.z, '#b46bff', 0.7, 1.3); break;
      case 'blink': fx.burst('#b46bff', ev.x, 1.2, ev.z, 26, { speed: 5 }); fx.ring('#b46bff', ev.x, ev.z, 0.3, 2.5, 0.4); break;
      case 'bounce': fx.burst('#ffffff', ev.x, 0.6, ev.z, 4, { speed: 2, size: 0.18, life: 0.2, grav: 0 }); break;
      case 'spark': fx.burst(ev.enemy ? '#ff6b8b' : '#fff2c0', ev.x, 0.6, ev.z, 5, { speed: 2.5, size: 0.18, life: 0.25 }); break;
      case 'splash': fx.ring('#b9a6ff', ev.x, ev.z, 0.2, ev.r, 0.25); break;
      case 'freeze': fx.burst('#bfefff', ev.e.x, 0.6, ev.e.z, 12, { speed: 3 }); break;
      case 'chain': fx.bolt(ev.pts); break;
      case 'explode': {
        if (ev.kind === 'spike') {
          spike(ev.x, ev.z, ev.color);
          if (Math.random() < 0.3) fx.burst(ev.color, ev.x, 0.4, ev.z, 4, { speed: 2.5, size: 0.22, life: 0.35 });
          stage.addShake(0.03);
          break;
        }
        const big = ['meteor', 'steam', 'slam', 'nova', 'crystal'].includes(ev.kind);
        fx.flash(ev.color, ev.x, ev.z, ev.r, 0.25);
        fx.ring(ev.color, ev.x, ev.z, ev.r * 0.3, ev.r * 1.1, 0.35);
        fx.burst(ev.color, ev.x, 0.5, ev.z, big ? 24 : 12, { speed: ev.r * 4, size: big ? 0.45 : 0.3, up: 3 });
        if (ev.kind === 'bomb') fx.burst('#5a5060', ev.x, 0.4, ev.z, 10, { speed: 3, add: false, size: 0.5, grav: 1 });
        stage.addShake(big ? 0.45 : ev.kind === 'bomb' ? 0.3 : 0.12);
        break;
      }
      case 'dmg': num(ev); break;
      case 'shieldblock': fx.burst('#9fc4ff', ev.x, 0.6, ev.z, 5, { speed: 2.5, size: 0.2, life: 0.25 }); break;
      case 'evade': numbers.add('회피', ev.x, 1.5, ev.z, { color: '#bff8ff', size: 1.1, cls: 'label', life: 0.7 }); fx.ring('#bff8ff', ev.x, ev.z, 0.3, 1.2, 0.3); break;
      case 'drain': numbers.add('-' + ev.amount, ev.x, 1.4, ev.z, { color: '#c88aff', size: 0.9, cls: 'hurt' }); break;
      case 'leech': fx.burst('#d0306a', ev.x, 0.8, ev.z, 8, { speed: 1.5, up: 2, grav: 0 }); break;
      case 'barrierbreak': fx.burst('#7fb8ff', ev.x, 0.8, ev.z, 18, { speed: 4 }); fx.ring('#7fb8ff', ev.x, ev.z, 0.3, 1.6, 0.3); break;
      case 'healpulse': fx.ring('#7fffb0', ev.x, ev.z, 0.4, ev.r, 0.6); fx.pillar('#7fffb0', ev.x, ev.z, 0.5, 0.4); break;
      case 'puff': fx.burst('#b06bff', ev.x, 0.4, ev.z, 10, { speed: 1.6, up: 1.5, grav: 0, add: false, size: 0.45 }); break;
      case 'ghost': fx.burst('#bfe6ff', ev.x, 0.8, ev.z, 14, { speed: 2.5, grav: 0 }); break;
      case 'snipe': fx.sprite('#ff5a6a', ev.x, 0.9, ev.z, { size: 1.2, life: 0.12 }); break;
      case 'thunder':
        fx.pillar('#ffe14a', ev.x, ev.z, 0.35, 0.3);
        fx.flash('#ffe14a', ev.x, ev.z, 0.9, 0.18);
        fx.burst('#fff4a0', ev.x, 0.4, ev.z, 10, { speed: 4, size: 0.25 });
        stage.addShake(0.12);
        break;
      case 'ult': {
        const col = game.hero.color;
        fx.pillar(col, p.x, p.z, 0.7, 0.6);
        fx.ring(col, p.x, p.z, 0.5, 6, 0.6, 0.06, 0.7);
        fx.burst(col, p.x, 0.8, p.z, 26, { speed: 6, up: 3 });
        stage.addShake(0.7);
        break;
      }
      case 'kill': {
        const e = ev.e;
        const m = enemyModels.get(e);
        const col = e.boss ? '#ff4f8b' : DEATH[e.type] || '#ffffff';
        fx.burst(col, e.x, e.height * 0.5, e.z, e.boss ? 60 : e.elite ? 28 : 14, { speed: e.boss ? 8 : 4.5, size: e.boss ? 0.5 : 0.3 });
        if (e.def.proc) fx.chunks(col, e.x, 0.3, e.z, 8, 0.1);
        fx.ring(col, e.x, e.z, 0.2, e.r * 2.5, 0.35);
        if (e.boss) { fx.pillar('#ffd54a', e.x, e.z, 2, 1.5); stage.addShake(1.1); }
        if (m) {
          enemyModels.delete(e);
          const keep = m.die();
          if (keep > 0) dying.push({ m, t: keep });
          else m.dispose(scene);
        }
        break;
      }
      case 'pot': arena.breakPot(ev.x, ev.z); fx.chunks('#c47a45', ev.x, 0.3, ev.z, 10, 0.12); break;
      case 'perfect':
        fx.ring('#7ff0ff', ev.x, ev.z, 0.3, 3.2, 0.5, 0.08, 0.8);
        fx.burst('#bff8ff', ev.x, 0.6, ev.z, 12, { speed: 5, grav: 0, size: 0.2 });
        numbers.add('완벽 회피!', ev.x, 1.6, ev.z, { color: '#7ff0ff', size: 1.3, cls: 'label', life: 0.9 });
        break;
      case 'heal':
        if (ev.x !== undefined) { fx.burst('#6bff9a', ev.x, 0.6, ev.z, 12, { speed: 1.5, up: 3, grav: 0 }); numbers.add('+' + Math.round(ev.amount), ev.x, 1.4, ev.z, { color: '#6bff9a', size: 1.1, cls: 'heal' }); }
        else { fx.burst('#6bff9a', p.x, 0.6, p.z, 16, { speed: 1.5, up: 3, grav: 0 }); numbers.add('+' + Math.round(ev.amount), p.x, 1.4, p.z, { color: '#6bff9a', size: 1.1, cls: 'heal' }); }
        break;
      case 'chest': {
        const m = propModels.find((q) => q.userData.pr.type === 'chest');
        if (m) m.userData.opened = true;
        fx.burst('#ffd54a', ev.x, 0.6, ev.z, 30, { speed: 3, up: 6 });
        fx.pillar('#ffd54a', ev.x, ev.z, 1.2, 0.6);
        break;
      }
      case 'spring': fx.pillar('#4fe0c0', p.x, p.z, 1.2, 0.8); break;
      case 'dash': dashFx = 0; fx.ring('#bff8ff', p.x, p.z, 0.3, 1.0, 0.25); break;
      case 'levelup': fx.pillar('#7ff0ff', p.x, p.z, 1.1, 0.7); fx.ring('#7ff0ff', p.x, p.z, 0.4, 2.4, 0.5); break;
      case 'clear': fx.ring('#ffffff', p.x, p.z, 0.5, 9, 0.8, 0.06, 0.6); break;
      case 'victory': hero.cheer(); confetti(); break;
      case 'xp': if (Math.random() < 0.5) fx.sprite('#5affc8', p.x, 0.6, p.z, { size: 0.5, life: 0.2 }); break;
      case 'coin': if (Math.random() < 0.5) fx.sprite('#ffd54a', p.x, 0.6, p.z, { size: 0.5, life: 0.2 }); break;
    }
  }

  const markers = [];
  function marker(x, z, color, life, r) {
    const m = new THREE.Mesh(ringGeo, addMat(color, 0.9));
    m.position.set(x, 0.06, z);
    m.scale.setScalar(r);
    scene.add(m);
    markers.push({ m, t: 0, life, r });
  }

  // crystal spikes that shoot up out of the floor and sink back
  const spikeGeo = new THREE.ConeGeometry(0.22, 1.3, 5).translate(0, 0.65, 0);
  const spikes = [];
  const spikeMats = {};
  function spike(x, z, color) {
    const mat = spikeMats[color] ||= new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.1, flatShading: true, transparent: true });
    const m = new THREE.Mesh(spikeGeo, mat);
    m.position.set(x + (Math.random() - 0.5) * 0.2, 0, z + (Math.random() - 0.5) * 0.2);
    m.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 6, (Math.random() - 0.5) * 0.4);
    scene.add(m);
    spikes.push({ m, t: 0 });
  }
  // a swirling dark ring under a boss while it pulls you in
  let vortexMesh = null;
  function vortex(e) {
    if (!vortexMesh) {
      const g = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const r = new THREE.Mesh(new THREE.RingGeometry(0.6 + i * 1.1, 0.9 + i * 1.1, 40, 1, 0, Math.PI * 1.4).rotateX(-Math.PI / 2), addMat(i === 1 ? '#ffd76a' : '#7c6cff', 0.5));
        r.position.y = 0.07 + i * 0.01;
        g.add(r);
      }
      vortexMesh = g;
      scene.add(g);
    }
    vortexMesh.userData.e = e;
    vortexMesh.visible = true;
  }

  function confetti() {
    const cols = ['#ff6b6b', '#ffd54a', '#4fe0a0', '#4fa8ff', '#b46bff'];
    const p = game.p;
    for (let i = 0; i < 80; i++) fx.sprite(cols[i % 5], p.x + (Math.random() - 0.5) * 6, 4 + Math.random() * 3, p.z + (Math.random() - 0.5) * 6, { vy: -1, vx: (Math.random() - 0.5) * 2, size: 0.3, life: 2.5, add: false });
  }

  // ---------------------------------------------------------- per frame
  function update(dt, realDt) {
    if (!game) return;
    time += dt;
    const p = game.p, s = game.s;
    hero.update(game, dt);
    ambient.update(realDt || dt);

    // dash streaks
    if (p.dashT > 0) {
      dashFx -= dt;
      if (dashFx <= 0) {
        dashFx = 0.02;
        fx.sprite('#bff8ff', p.x, 0.55, p.z, { size: 0.9, life: 0.25, grow: -0.6 });
        fx.sprite('#ffffff', p.x + (Math.random() - 0.5) * 0.3, 0.2 + Math.random() * 0.8, p.z + (Math.random() - 0.5) * 0.3, { size: 0.25, life: 0.3 });
      }
    }

    // enemies
    for (const e of game.enemies) {
      if (e.dead) continue;
      let m = enemyModels.get(e);
      if (!m) { m = new EnemyModel(e, scene); enemyModels.set(e, m); }
      m.update(dt, camera);
      if (e.spawnT > 0) continue;
      // status particles
      if (e.burn > 0 && Math.random() < dt * 14) fx.sprite('#ff7a2f', e.x + (Math.random() - 0.5) * e.r, e.height * (0.3 + Math.random() * 0.6) + (e.fly ? 0.6 : 0), e.z + (Math.random() - 0.5) * e.r, { vy: 1.8, size: 0.35, life: 0.45 });
      if (e.poison > 0 && Math.random() < dt * 6) fx.sprite('#8de04a', e.x + (Math.random() - 0.5) * e.r, e.height * 0.5, e.z + (Math.random() - 0.5) * e.r, { vy: 0.8, size: 0.25, life: 0.7 });
      if (e.slowT > 0 && Math.random() < dt * 4) fx.sprite('#bfefff', e.x + (Math.random() - 0.5) * e.r * 2, e.height, e.z + (Math.random() - 0.5) * e.r * 2, { vy: -0.6, size: 0.2, life: 0.8 });
    }
    for (const [e, m] of enemyModels) if (e.dead || !game.enemies.includes(e)) { m.dispose(scene); enemyModels.delete(e); }
    for (let i = dying.length - 1; i >= 0; i--) {
      const d = dying[i];
      d.t -= dt;
      d.m.dyingUpdate(dt);
      if (d.t <= 0) { d.m.dispose(scene); dying.splice(i, 1); }
    }

    // arrows with short trails
    arrows.run(game.arrows, dt);
    trailT -= dt;
    if (trailT <= 0) {
      trailT = 0.025;
      for (const [a, g] of arrows.map) if (a.kind !== 'pet') fx.sprite(g.userData.col, a.x, 0.6, a.z, { size: 0.22 * a.size * (a.focus ? 2 : 1), life: 0.14 });
    }
    bullets.run(game.bullets, dt);
    bombs.run(game.bombs, dt);
    lasers.run(game.lasers, dt);
    meteors.run(game.meteors, dt);
    hazards.run(game.hazards, dt);
    zones.run(game.zones, dt);
    pickups.run(game.pickups, dt);
    tele.run(game.enemies.filter((e) => !e.dead && (
      (e.boss && e.state === 'pattern' && e.pattern === 'charge' && e.state2 === 'wind') ||
      (!e.boss && (e.state === 'wind' || e.state === 'aim')))), dt);
    // frost aura ring and ultimate glow
    auraRing.visible = !!s.frostAura;
    if (s.frostAura) { auraRing.position.set(p.x, 0.05, p.z); auraRing.scale.setScalar(s.frostAura); auraRing.rotation.y += dt * 0.5; }
    ultGlow.visible = p.ultT > 0;
    if (ultGlow.visible) { ultGlow.position.set(p.x, 0.06, p.z); ultGlow.rotation.y += dt * 3; ultGlow.material.opacity = 0.5 + Math.sin(time * 10) * 0.2; }

    // blades
    while (blades.length < s.blades) {
      const b = new THREE.Group();
      b.add(new THREE.Mesh(bladeGeo, bladeMat), sprite('#ffe9a0', 0.8, 0.5));
      scene.add(b); blades.push(b);
    }
    const storm = p.stormT > 0;
    blades.forEach((b, i) => {
      const a = game.bladeAngle + (i / s.blades) * TAU, R = game.bladeR || 1.3;
      b.position.set(p.x + Math.sin(a) * R, 0.55, p.z + Math.cos(a) * R);
      b.rotation.y = time * 10;
      b.scale.setScalar(storm ? 1.5 : 1);
    });
    // pets
    const petN = game.petCount;
    while (pets.length > petN) scene.remove(pets.pop());
    while (pets.length < petN) {
      const pg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), glowMat('#9fe8ff', 2.5));
      pg.add(body, sprite('#9fe8ff', 0.8, 0.6));
      for (const sd of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.12), addMat('#e0faff', 0.7)); w.position.set(sd * 0.16, 0.04, 0); w.userData.sd = sd; pg.add(w); }
      scene.add(pg); pets.push(pg);
    }
    pets.forEach((pg, n) => {
      const a0 = game.time * 1.5 + (n / petN) * TAU;
      pg.position.set(p.x + Math.sin(a0) * 0.9, 1.15 + Math.sin(time * 4 + n) * 0.1, p.z + Math.cos(a0) * 0.9);
      for (const c of pg.children) if (c.userData.sd) c.rotation.y = c.userData.sd * Math.sin(time * 25) * 0.8;
    });

    // props
    for (const g of propModels) {
      const ud = g.userData;
      if (ud.lid) {
        ud.lid.rotation.x += ((ud.opened ? -1.9 : 0) - ud.lid.rotation.x) * Math.min(1, dt * 8);
        ud.glow.material.opacity = ud.opened ? Math.max(0, ud.glow.material.opacity - dt) : 0.4 + Math.sin(time * 3) * 0.15;
      }
      if (ud.water) {
        const used = ud.pr.used;
        ud.water.material.emissiveIntensity = used ? 0.2 : 1.1 + Math.sin(time * 3) * 0.3;
        ud.glow.visible = !used;
        if (!used && Math.random() < 0.3) fx.sprite('#8ff8e0', ud.pr.x + (Math.random() - 0.5), 0.2, ud.pr.z + (Math.random() - 0.5), { vy: 1.2, size: 0.2, life: 0.9 });
      }
      if (ud.cards) ud.cards.forEach((c, k) => { c.position.y = 0.95 + Math.sin(time * 2 + k) * 0.06; c.rotation.y = Math.sin(time + k) * 0.4; });
    }

    for (let i = spikes.length - 1; i >= 0; i--) {
      const sp = spikes[i];
      sp.t += dt;
      if (sp.t > 0.7) { scene.remove(sp.m); spikes.splice(i, 1); continue; }
      const up = Math.min(1, sp.t / 0.08), down = sp.t > 0.4 ? (sp.t - 0.4) / 0.3 : 0;
      sp.m.scale.set(1, Math.max(0.01, up * (1 - down)), 1);
    }
    if (vortexMesh?.visible) {
      const e = vortexMesh.userData.e;
      if (!e || e.dead || !e.pulling) vortexMesh.visible = false;
      else {
        vortexMesh.position.set(e.x, 0, e.z);
        vortexMesh.children.forEach((r, k) => { r.rotation.y += dt * (2 + k) * (k % 2 ? -1 : 1); });
        if (Math.random() < 0.6) { const a = Math.random() * TAU, d = 4 + Math.random() * 2; fx.sprite('#c8b8ff', e.x + Math.cos(a) * d, 0.3, e.z + Math.sin(a) * d, { vx: -Math.cos(a) * 6, vz: -Math.sin(a) * 6, size: 0.3, life: 0.6 }); }
      }
    }
    for (let i = markers.length - 1; i >= 0; i--) {
      const mk = markers[i];
      mk.t += dt;
      if (mk.t >= mk.life) { scene.remove(mk.m); markers.splice(i, 1); continue; }
      const k = mk.t / mk.life;
      mk.m.scale.setScalar(mk.r * (1.6 - k * 0.6));
      mk.m.material.opacity = 0.4 + (Math.sin(time * 30) > 0 ? 0.5 : 0);
    }

    arena.update(dt);
    fx.update(dt);
    // in a boss room the camera leans toward the boss so the giants stay in frame
    const bz = game.boss && !game.boss.dead ? p.z + (game.boss.z - p.z) * Math.min(0.4, game.boss.height * 0.065) : p.z;
    stage.update(realDt, p.x, bz);
    numbers.update(realDt);
  }

  // screen positions of the open doors, for their labels
  function doorLabels() {
    if (!game || !game.cleared) return [];
    return game.doors.map((d) => ({ kind: d.kind, ...stage.project(d.x, 3.0, -0.3) }));
  }

  return { setGame, update, handle, doorLabels, fx, arena, get hero() { return hero; } };
}
