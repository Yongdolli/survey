// Tower and enemy models: Kenney asset pieces (CC0) plus a few primitives for glows and the
// creatures the packs don't cover (wolf and bat).
import * as THREE from 'three';
import { piece, mats, character } from './assets.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...o });
const glow = (color, emissive, intensity = 2.5) => new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: intensity, flatShading: true, roughness: 0.3 });

// Shared tower materials
const M = {
  stone: mat('#b9b1a6'), stoneDark: mat('#8f877e'), wood: mat('#9a6638'), woodDark: mat('#6e4526'),
  iron: mat('#3c3f47', { metalness: 0.6, roughness: 0.45 }), gold: mat('#e3b24b', { metalness: 0.75, roughness: 0.3 }),
  frostStone: mat('#c9d8e3'), snow: mat('#f4fbff'), arcStone: mat('#5f5776'), arcDark: mat('#423c55'),
  red: mat('#d9473b'), blue: mat('#3f7fd9'), rope: mat('#d8c39a'),
  ice: glow('#bff4ff', '#46d2ff', 2.2), arc: glow('#f2b8ff', '#c03dff', 3.0), rune: glow('#e9a6ff', '#a530ff', 2.4),
};

function add(parent, geo, material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  parent.add(m);
  return m;
}

// Towers are stacked from Kenney Tower Defense Kit pieces; taller with each level.
const S = 1.8; // kit pieces are one unit wide, a tile is two
const H = {
  'tower-round-bottom-a': 0.6, 'tower-round-bottom-b': 0.6, 'tower-round-middle-a': 0.6, 'tower-round-middle-b': 0.6,
  'tower-round-top-a': 0.5, 'tower-round-top-b': 0.5, 'tower-round-crystals': 0.909,
  'tower-square-bottom-a': 0.5, 'tower-square-middle-a': 0.5, 'tower-square-roof-a': 1.275,
};

function stack(g, names, material) {
  let y = 0;
  let last = 0;
  for (const n of names) {
    const p = piece(n, material);
    p.scale.setScalar(S);
    p.position.y = y;
    // Alternate the rotation a little so stacked rings don't line up perfectly.
    p.rotation.y = (names.indexOf(n) % 2) * (Math.PI / 4);
    g.add(p);
    last = y;
    y += H[n] * S;
  }
  return { top: y, lastBase: last };
}

export function buildTower(type, level) {
  const g = new THREE.Group();
  const parts = { group: g, head: null, muzzle: new THREE.Object3D(), orb: null, spinners: [] };
  const L = level;
  // Level 2 and 3 add one middle section; level 3 adds the gold rim and a bigger weapon or orb.
  const mids = (n) => (L > 0 ? [n] : []);

  if (type === 'arrow' || type === 'cannon') {
    const arrow = type === 'arrow';
    const names = arrow
      ? ['tower-round-bottom-a', ...mids('tower-round-middle-a'), 'tower-round-top-a']
      : ['tower-round-bottom-b', ...mids('tower-round-middle-b'), 'tower-round-top-b'];
    const { lastBase } = stack(g, names, arrow ? mats.td : mats.cannon);
    const head = new THREE.Group();
    head.position.y = lastBase + 0.16 * S;
    g.add(head);
    const w = piece(arrow ? 'weapon-ballista' : 'weapon-cannon', arrow ? mats.td : mats.cannon);
    w.scale.setScalar(S * (1.05 + L * 0.12));
    head.add(w);
    parts.head = head;
    parts.muzzle.position.set(0, (arrow ? 0.3 : 0.32) * S, (arrow ? 0.5 : 0.45) * S);
    head.add(parts.muzzle);
    if (L >= 2) {
      // A golden rim marks the top level.
      const ring = add(g, new THREE.TorusGeometry(0.98, 0.07, 6, 20), M.gold, 0, 0.62 * S, 0);
      ring.rotation.x = Math.PI / 2;
    }
  }

  if (type === 'frost') {
    const { top } = stack(g, ['tower-round-bottom-a', ...mids('tower-round-middle-a'), 'tower-round-crystals'], mats.frost);
    const orb = add(g, new THREE.OctahedronGeometry(0.36 + L * 0.06, 0).scale(1, 1.6, 1), M.ice, 0, top + 0.75, 0, false);
    parts.orb = orb;
    for (let i = 0; i <= L + 1; i++) {
      const sh = add(g, new THREE.OctahedronGeometry(0.11, 0).scale(1, 1.8, 1), M.ice, 0, 0, 0, false);
      parts.spinners.push({ obj: sh, orbit: { r: 0.85, y: orb.position.y - 0.2, speed: 1.6, phase: (i / (L + 2)) * Math.PI * 2 } });
    }
    parts.muzzle.position.copy(orb.position);
    g.add(parts.muzzle);
  }

  if (type === 'arcane') {
    const { top } = stack(g, ['tower-square-bottom-a', ...mids('tower-square-middle-a'), 'tower-square-roof-a'], mats.td);
    const orb = add(g, new THREE.IcosahedronGeometry(0.28 + L * 0.05, 1), M.arc, 0, top + 0.55, 0, false);
    parts.orb = orb;
    for (let i = 0; i <= L; i++) {
      const ring = add(g, new THREE.TorusGeometry(0.5 + i * 0.15, 0.025, 4, 24), M.rune, 0, orb.position.y, 0, false);
      parts.spinners.push({ obj: ring, tumble: 0.8 + i * 0.5 });
    }
    parts.muzzle.position.copy(orb.position);
    g.add(parts.muzzle);
  }

  return parts;
}

export function animateTower(parts, tower, time, dt) {
  if (parts.head && tower.aim) {
    const want = Math.atan2(tower.aim.x - tower.x, tower.aim.z - tower.z);
    let d = want - parts.head.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    parts.head.rotation.y += d * Math.min(1, dt * 12);
  }
  if (parts.head && tower.fireFlash > 0) {
    // Recoil
    parts.head.position.z = 0;
    parts.head.children[0].position.z = 0.05 - tower.fireFlash * 0.12;
  }
  if (parts.orb) {
    parts.orb.rotation.y += dt * 1.5;
    const baseY = parts.muzzle.position.y;
    parts.orb.position.y = baseY + Math.sin(time * 2 + tower.id) * 0.1;
    const s = 1 + tower.fireFlash * 0.35;
    parts.orb.scale.setScalar(s);
  }
  for (const sp of parts.spinners) {
    if (sp.orbit) {
      const a = time * sp.orbit.speed + sp.orbit.phase;
      sp.obj.position.set(Math.cos(a) * sp.orbit.r, sp.orbit.y + Math.sin(time * 3 + sp.orbit.phase) * 0.15, Math.sin(a) * sp.orbit.r);
      sp.obj.rotation.y += dt * 3;
    } else if (sp.tumble) {
      sp.obj.rotation.x = time * sp.tumble;
      sp.obj.rotation.y = time * sp.tumble * 0.7;
    } else if (sp.wave) {
      sp.obj.rotation.y = Math.sin(time * 3 + tower.id) * 0.35;
    }
  }
}

// ---------------- Enemies ----------------

function eyes(parent, color, y, z, spread, size = 0.06) {
  const m = glow(color, color, 3);
  add(parent, new THREE.SphereGeometry(size, 6, 4), m, -spread, y, z, false);
  add(parent, new THREE.SphereGeometry(size, 6, 4), m, spread, y, z, false);
}

// Walking enemies are Kenney Mini Characters with their own animations.
const CHARS = {
  goblin: { file: 'character-zombie', height: 1.4, tint: '#ffffff' },
  golem: { file: 'character-robot', height: 2.3, tint: '#d8d2ff' },
  ogre: { file: 'character-raider', height: 2.7, tint: '#ffd6c8' },
  king: { file: 'character-knight', height: 2.9, tint: '#9a7fc4' },
};

function buildCharacter(type) {
  const def = CHARS[type];
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const material = mats.chars.clone();
  material.color.set(def.tint);
  material.userData.baseEmissive = new THREE.Color(0, 0, 0);
  material.userData.baseIntensity = 0;
  const c = character(def.file, material);
  c.obj.scale.setScalar(def.height / c.size.y);
  body.add(c.obj);
  const walk = c.actions.walk;
  walk.play();
  walk.time = Math.random() * walk.getClip().duration;
  const wings = [];
  if (type === 'king') {
    const aura = add(g, new THREE.RingGeometry(0.9, 1.3, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c94dff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.06, 0, false);
    wings.push({ aura });
    add(body, new THREE.OctahedronGeometry(0.16, 0), glow('#f0a8ff', '#c03dff', 3.5), 0, def.height / 1.5 + 0.35, 0, false);
  }
  return { group: g, body, legs: [], wings, mats: [material], height: def.height, mixer: c.mixer, actions: c.actions };
}

export function buildEnemy(type) {
  if (CHARS[type]) return buildCharacter(type);
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const legs = [];
  const wings = [];
  let height = 1;

  if (type === 'wolf') {
    const fur = mat('#4d4f68'), furLight = mat('#6a6c88'), dark = mat('#2c2c3b');
    add(body, new THREE.CapsuleGeometry(0.26, 0.75, 4, 8).rotateX(Math.PI / 2), fur, 0, 0.62, 0);
    add(body, new THREE.BoxGeometry(0.34, 0.3, 0.38), furLight, 0, 0.78, 0.55);
    add(body, new THREE.BoxGeometry(0.2, 0.16, 0.28), fur, 0, 0.72, 0.82);
    add(body, new THREE.ConeGeometry(0.07, 0.2, 4), dark, -0.11, 0.98, 0.5);
    add(body, new THREE.ConeGeometry(0.07, 0.2, 4), dark, 0.11, 0.98, 0.5);
    const tail = add(body, new THREE.ConeGeometry(0.08, 0.5, 4), fur, 0, 0.75, -0.62); tail.rotation.x = -2.2;
    eyes(body, '#ff4f6d', 0.83, 0.74, 0.1, 0.045);
    for (const [x, z] of [[-0.15, 0.32], [0.15, 0.32], [-0.15, -0.32], [0.15, -0.32]]) {
      legs.push(add(g, new THREE.BoxGeometry(0.1, 0.42, 0.1).translate(0, -0.21, 0), dark, x, 0.46, z));
    }
    height = 1.15;
  }

  if (type === 'bat') {
    const skin = mat('#4a3460'), wing = new THREE.MeshStandardMaterial({ color: '#2e2140', side: THREE.DoubleSide, flatShading: true });
    add(body, new THREE.SphereGeometry(0.3, 8, 6).scale(1, 0.9, 1.1), skin, 0, 0, 0);
    add(body, new THREE.ConeGeometry(0.07, 0.22, 4), skin, -0.12, 0.3, 0.05);
    add(body, new THREE.ConeGeometry(0.07, 0.22, 4), skin, 0.12, 0.3, 0.05);
    eyes(body, '#ff3b3b', 0.06, 0.26, 0.1, 0.05);
    for (const side of [-1, 1]) {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0); shape.lineTo(0.9, 0.25); shape.lineTo(1.1, -0.1); shape.lineTo(0.8, -0.05);
      shape.lineTo(0.6, -0.3); shape.lineTo(0.35, -0.12); shape.lineTo(0, -0.2);
      const geo = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
      if (side < 0) geo.scale(-1, 1, 1);
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.18, 0.04, 0);
      const w = new THREE.Mesh(geo, wing);
      w.castShadow = true;
      pivot.add(w);
      body.add(pivot);
      wings.push({ pivot, side });
    }
    height = 0.8;
  }

  // Collect materials for hit flash / slow tint (clone so each enemy flashes alone).
  const mats = [];
  g.traverse((o) => {
    if (o.isMesh && o.material.isMeshStandardMaterial) {
      o.material = o.material.clone();
      o.material.userData.baseEmissive = o.material.emissive.clone();
      o.material.userData.baseIntensity = o.material.emissiveIntensity;
      mats.push(o.material);
    }
  });

  return { group: g, body, legs, wings, mats, height };
}

const tint = new THREE.Color();
const white = new THREE.Color('#ffffff');
const cyan = new THREE.Color('#5fd0ff');

export function animateEnemy(m, e, time, dt, scale) {
  const speedK = e.slowT > 0 ? 1 - e.slowMul : 1;
  const ph = time * (e.def.speed * 3.2) * speedK + e.id;
  if (m.mixer) {
    // Match the stride to the ground speed (the walk clip covers about 1.1 body heights per second).
    m.actions.walk.timeScale = (e.def.speed * speedK) / (m.height * 0.75);
    m.mixer.update(dt);
    for (const w of m.wings) if (w.aura) { w.aura.rotation.y = time; w.aura.material.opacity = 0.4 + Math.sin(time * 3) * 0.15; }
  } else if (e.flying) {
    m.body.position.y = Math.sin(ph * 0.8) * 0.2;
    for (const w of m.wings) if (w.pivot) w.pivot.rotation.z = w.side * Math.sin(ph * 3) * 0.9;
  } else {
    m.body.position.y = Math.abs(Math.sin(ph)) * 0.08 * (e.def.boss ? 2 : 1);
    m.body.rotation.z = Math.sin(ph) * 0.05;
    m.legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + (i % 2 ? Math.PI : 0)) * 0.6; });
    for (const w of m.wings) if (w.aura) { w.aura.rotation.y = time; w.aura.material.opacity = 0.4 + Math.sin(time * 3) * 0.15; }
  }
  const want = Math.atan2(e.dir.x, e.dir.z);
  let d = want - m.group.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  m.group.rotation.y += d * Math.min(1, dt * 8);

  const flash = e.hitFlash > 0 ? e.hitFlash / 0.12 : 0;
  const slow = e.slowT > 0 ? 0.45 : 0;
  for (const mt of m.mats) {
    tint.copy(mt.userData.baseEmissive).multiplyScalar(mt.userData.baseIntensity);
    if (slow) tint.lerp(cyan, slow * 0.5);
    if (flash) tint.lerp(white, flash * 0.8);
    mt.emissive.copy(tint);
    mt.emissiveIntensity = 1;
  }
  m.group.scale.setScalar(scale);
}
