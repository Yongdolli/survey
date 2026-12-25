// Tower and enemy models: Kenney asset pieces (CC0) plus a few primitives for glows and the
// creatures the packs don't cover (wolf and bat).
import * as THREE from 'three';
import { piece, mats, character, characterNode } from './assets.js';
import { bake } from './bake.js';
import { HEROES, RARITY } from '../game/heroes.js';

function mat(color, o) {
  const m = o ? new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...o }) : new THREE.MeshLambertMaterial({ color, flatShading: true });
  m.userData.flat = !o; // plain colour: can be merged with other plain colours
  return m;
}
const glow = (color, emissive, intensity = 2.5) => new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: intensity * 0.55, flatShading: true, roughness: 0.3 });

// Shared tower materials
const M = {
  stone: mat('#b9b1a6'), stoneDark: mat('#8f877e'), wood: mat('#9a6638'), woodDark: mat('#6e4526'),
  iron: mat('#3c3f47', { metalness: 0.6, roughness: 0.45 }), gold: mat('#e3b24b', { metalness: 0.75, roughness: 0.3 }),
  frostStone: mat('#c9d8e3'), snow: mat('#f4fbff'), arcStone: mat('#5f5776'), arcDark: mat('#423c55'),
  red: mat('#d9473b'), blue: mat('#3f7fd9'), rope: mat('#d8c39a'),
  ice: glow('#bff4ff', '#46d2ff', 2.2), arc: glow('#f2b8ff', '#c03dff', 3.0), rune: glow('#e9a6ff', '#a530ff', 2.4),
  lamp: glow('#fff6d0', '#ffc23a', 2.6),
  focus: glow('#fff2c8', '#ff9a3a', 3.2), focusRune: glow('#ffe1a6', '#ff8a2a', 2.2),
};

// Scaffolding shown while a tower goes up.
export function buildScaffold(tallLevel = 1) {
  const g = new THREE.Group();
  const p = piece(tallLevel > 1 ? 'wood-structure-high' : 'wood-structure', mats.td);
  p.scale.set(S * 1.05, S * (0.9 + tallLevel * 0.35), S * 1.05);
  g.add(p);
  return g;
}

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
  'tower-square-bottom-b': 0.5, 'tower-square-middle-b': 0.5, 'tower-square-top-b': 0.5,
  'tower-round-bottom-c': 0.6, 'tower-round-middle-c': 0.6, 'tower-round-top-c': 0.53,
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

export function buildTower(type, level, branch = null, ultimate = false) {
  const g = new THREE.Group();
  const parts = { group: g, head: null, muzzle: new THREE.Object3D(), orb: null, spinners: [] };
  const L = level;
  const br = L >= 2 ? (branch || 'a') : null;
  // Level 2 adds a middle section; the long-range branches stand taller still.
  const tall = br === 'a' && (type === 'arrow' || type === 'cannon');
  const mids = (n) => (L > 0 ? (tall ? [n, n] : [n]) : []);

  if (type === 'arrow' || type === 'cannon') {
    const arrow = type === 'arrow';
    const names = arrow
      ? ['tower-round-bottom-a', ...mids('tower-round-middle-a'), 'tower-round-top-a']
      : ['tower-round-bottom-b', ...mids('tower-round-middle-b'), 'tower-round-top-b'];
    const { lastBase } = stack(g, names, arrow ? mats.td : mats.cannon);
    const head = new THREE.Group();
    head.position.y = lastBase + 0.16 * S;
    g.add(head);
    const wname = arrow ? 'weapon-ballista' : 'weapon-cannon', wmat = arrow ? mats.td : mats.cannon;
    const rig = new THREE.Group(); // recoils as one piece
    head.add(rig);
    if (br === 'b') {
      // Gatling and cluster towers carry a pair of smaller weapons.
      for (const side of [-1, 1]) {
        const w = piece(wname, wmat);
        w.scale.setScalar(S * 0.95);
        w.position.x = side * 0.42;
        rig.add(w);
      }
    } else {
      const w = piece(wname, wmat);
      w.scale.setScalar(S * (1.05 + L * 0.12));
      if (br === 'a') w.scale.z *= arrow ? 1.45 : 1.25;
      rig.add(w);
    }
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
    const freeze = br === 'a', blizzard = br === 'b';
    const orb = add(g, new THREE.OctahedronGeometry(freeze ? 0.55 : 0.36 + L * 0.06, 0).scale(1, freeze ? 2.2 : 1.6, 1), M.ice, 0, top + (freeze ? 1.0 : 0.75), 0, false);
    parts.orb = orb;
    const n = blizzard ? 9 : L + 2;
    const swarm = new THREE.Group(); // the shards circle together
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, r = blizzard ? 1.25 + (i % 2) * 0.35 : 0.85;
      add(swarm, new THREE.OctahedronGeometry(blizzard ? 0.13 : 0.11, 0).scale(1, 1.8, 1), M.ice, Math.cos(a) * r, (blizzard ? (i % 3) * 0.25 - 0.25 : 0) + Math.sin(a) * 0.12, Math.sin(a) * r, false);
    }
    g.add(swarm);
    swarm.position.y = orb.position.y - 0.2;
    parts.spinners.push({ obj: swarm, orbit: { y: orb.position.y - 0.2, speed: blizzard ? 2.6 : 1.6 } });
    if (freeze) {
      // A crown of ice spikes around the big crystal.
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const sp = add(g, new THREE.ConeGeometry(0.12, 0.7, 4), M.ice, Math.cos(a) * 0.55, top + 0.25, Math.sin(a) * 0.55, false);
        sp.rotation.z = -Math.cos(a) * 0.35; sp.rotation.x = Math.sin(a) * 0.35;
      }
    }
    parts.muzzle.position.copy(orb.position);
    g.add(parts.muzzle);
  }

  if (type === 'arcane') {
    const { top } = stack(g, ['tower-square-bottom-a', ...mids('tower-square-middle-a'), 'tower-square-roof-a'], mats.td);
    const focus = br === 'b', storm = br === 'a';
    const orb = add(g, new THREE.IcosahedronGeometry(focus ? 0.24 : storm ? 0.42 : 0.28 + L * 0.05, 1), focus ? M.focus : M.arc, 0, top + (storm ? 0.7 : 0.55), 0, false);
    parts.orb = orb;
    if (focus) {
      // A gold lens frame that turns toward its target.
      const head = new THREE.Group();
      head.position.y = orb.position.y;
      g.add(head);
      const lens = add(head, new THREE.TorusGeometry(0.46, 0.06, 6, 28), M.gold, 0, 0, 0.15, false);
      void lens;
      add(head, new THREE.CylinderGeometry(0.05, 0.05, 0.6, 6).rotateX(Math.PI / 2), M.gold, 0, 0, -0.25, false);
      head.add(new THREE.Object3D());
      parts.lensHead = head;
      for (let i = 0; i < 2; i++) {
        const ring = add(g, new THREE.TorusGeometry(0.62 + i * 0.16, 0.025, 4, 24), M.focusRune, 0, orb.position.y, 0, false);
        parts.spinners.push({ obj: ring, tumble: 1.2 + i * 0.6 });
      }
    } else {
      const rings = storm ? 4 : L + 1;
      for (let i = 0; i < rings; i++) {
        const ring = add(g, new THREE.TorusGeometry(0.5 + i * 0.16, 0.025, 4, 24), M.rune, 0, orb.position.y, 0, false);
        parts.spinners.push({ obj: ring, tumble: 0.8 + i * 0.5 });
      }
    }
    parts.muzzle.position.copy(orb.position);
    g.add(parts.muzzle);
  }

  if (type === 'mortar') {
    const { lastBase } = stack(g, ['tower-square-bottom-b', ...(L > 0 ? ['tower-square-middle-b'] : []), 'tower-square-top-b'], mats.mortar);
    const head = new THREE.Group();
    head.position.y = lastBase + 0.34 * S;
    g.add(head);
    const w = piece('weapon-catapult', mats.td);
    w.scale.setScalar(S * (1.15 + L * 0.13));
    const rig = new THREE.Group();
    rig.add(w);
    head.add(rig);
    parts.head = head;
    w.traverse((o) => { if (o.name === 'catapult') parts.arm = o; });
    parts.muzzle.position.set(0, 0.75 * S, -0.1 * S);
    head.add(parts.muzzle);
    if (br === 'b') {
      // Fire jars: a brazier glows at each corner.
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(g, new THREE.OctahedronGeometry(0.16, 0).scale(1, 1.5, 1), M.focus, x * 0.82, lastBase + 0.56 * S, z * 0.82, false);
    } else if (br === 'a') {
      const boulder = piece('weapon-ammo-boulder', mats.td);
      for (const [x, z] of [[-0.8, 0.8], [0.85, 0.7], [0.8, -0.85]]) { const b = boulder.clone(); b.scale.setScalar(S * 1.2); b.position.set(x, 0.18, z); g.add(b); }
    }
  }

  if (type === 'beacon') {
    const { top } = stack(g, ['tower-round-bottom-c', ...(L > 0 ? ['tower-round-middle-c'] : []), 'tower-round-top-c'], mats.beacon);
    const orb = add(g, new THREE.IcosahedronGeometry(0.34 + L * 0.07, 1), M.lamp, 0, top + 0.3, 0, false);
    parts.orb = orb;
    // Light shutters circle the flame; the wealthy path carries coins instead.
    const n = 3 + L, coin = br === 'b', r = 0.72 + L * 0.06;
    const ringOf = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const sh = add(ringOf, coin ? new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12).rotateX(Math.PI / 2) : new THREE.BoxGeometry(0.1, 0.42, 0.04), M.gold, Math.cos(a) * r, Math.sin(a) * 0.12, Math.sin(a) * r, false);
      sh.rotation.y = Math.PI / 2 - a;
    }
    g.add(ringOf);
    ringOf.position.y = top + 0.3;
    parts.spinners.push({ obj: ringOf, orbit: { y: top + 0.3, speed: coin ? 1.1 : 0.9 } });
    parts.muzzle.position.copy(orb.position);
    g.add(parts.muzzle);
  }

  if (ultimate) addCrown(g, parts, type);
  bake(g, [parts.head, parts.head && parts.head.children[0], parts.arm, parts.muzzle, parts.orb, parts.lensHead, ...parts.spinners.map((sp) => sp.obj)], `tower:${type}:${L}:${br}:${ultimate}`);
  return parts;
}

// Tier 4: a floating golden crown and a glowing halo mark the tower's final form.
const ULT_COLOR = { arrow: '#ffd76a', cannon: '#ff8a3a', frost: '#8fe9ff', arcane: '#e08aff', mortar: '#a6e86a', beacon: '#ffe08a' };
const ultMat = {}; // type -> { gem, halo }, shared by every tower of that type
function addCrown(g, parts, type) {
  const box = new THREE.Box3().setFromObject(g);
  const top = box.max.y;
  const crown = new THREE.Group();
  crown.position.y = top + 0.55;
  const band = add(crown, new THREE.CylinderGeometry(0.42, 0.36, 0.2, 8, 1, true), M.gold, 0, 0, 0, false);
  band.material = M.gold;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add(crown, new THREE.ConeGeometry(0.08, i % 2 ? 0.22 : 0.34, 4), M.gold, Math.cos(a) * 0.4, 0.18 + (i % 2 ? 0 : 0.06), Math.sin(a) * 0.4, false);
  }
  const um = ultMat[type] ||= { gem: glow('#ffffff', ULT_COLOR[type], 3.2), halo: glow('#ffffff', ULT_COLOR[type], 2.6) };
  add(crown, new THREE.OctahedronGeometry(0.13, 0), um.gem, 0, 0.05, 0, false);
  g.add(crown);
  const halo = add(g, new THREE.TorusGeometry(1.15, 0.05, 6, 40).rotateX(Math.PI / 2), um.halo, 0, 0.25, 0, false);
  parts.spinners.push({ obj: crown, bob: { y: crown.position.y, speed: 2 } });
  parts.spinners.push({ obj: halo, pulse: true });
  g.scale.setScalar(1.06);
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
    for (const w of parts.head.children) if (w.isObject3D && w.children.length) w.position.z = 0.05 - tower.fireFlash * 0.12;
  }
  if (parts.arm) parts.arm.rotation.x = tower.fireFlash > 0 ? Math.sin(Math.min(1, tower.fireFlash) * Math.PI * 0.75) * 1.35 : 0;
  if (parts.lensHead && tower.aim) {
    const want = Math.atan2(tower.aim.x - tower.x, tower.aim.z - tower.z);
    let d = want - parts.lensHead.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    parts.lensHead.rotation.y += d * Math.min(1, dt * 8);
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
      sp.obj.rotation.y = -time * sp.orbit.speed;
      sp.obj.position.y = sp.orbit.y + Math.sin(time * 3) * 0.12;
    } else if (sp.tumble) {
      sp.obj.rotation.x = time * sp.tumble;
      sp.obj.rotation.y = time * sp.tumble * 0.7;
    } else if (sp.wave) {
      sp.obj.rotation.y = Math.sin(time * 3 + tower.id) * 0.35;
    } else if (sp.bob) {
      sp.obj.position.y = sp.bob.y + Math.sin(time * sp.bob.speed + tower.id) * 0.12;
      sp.obj.rotation.y += dt * 1.2;
    } else if (sp.pulse) {
      sp.obj.scale.setScalar(1 + Math.sin(time * 3 + tower.id) * 0.05);
      sp.obj.material.emissiveIntensity = 1.2 + Math.sin(time * 4 + tower.id) * 0.4;
    }
  }
}

// ---------------- Enemies ----------------

const eyeMat = {};
function eyes(parent, color, y, z, spread, size = 0.06) {
  const m = eyeMat[color] ||= glow(color, color, 3);
  add(parent, new THREE.SphereGeometry(size, 6, 4), m, -spread, y, z, false);
  add(parent, new THREE.SphereGeometry(size, 6, 4), m, spread, y, z, false);
}

// Walking enemies are Kenney Mini Characters with their own animations.
const CHARS = {
  goblin: { file: 'character-zombie', height: 1.4, tint: '#ffffff' },
  golem: { file: 'character-robot', height: 2.3, tint: '#d8d2ff' },
  ogre: { file: 'character-raider', height: 2.7, tint: '#ffd6c8' },
  king: { file: 'character-knight', height: 2.9, tint: '#9a7fc4' },
  shaman: { file: 'character-alien', height: 1.55, tint: '#ffffff' },
  healer: { file: 'character-female-c', height: 1.45, tint: '#ffffff' },
  saboteur: { file: 'character-worker', height: 1.5, tint: '#d9d2c8' },
  golden: { file: 'character-zombie', height: 1.5, tint: '#ffd257', gold: true },
  titan: { file: 'character-robot', height: 3.7, tint: '#a3927c' },
  overlord: { file: 'character-knight', height: 4.1, tint: '#7a2f3f' },
  charger: { file: 'character-male-b', height: 1.6, tint: '#ff9d86' },
  phantom: { file: 'character-male-d', height: 1.5, tint: '#8b78d8' },
};

function buildCharacter(type) {
  const def = CHARS[type];
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const material = def.gold ? new THREE.MeshStandardMaterial({ map: mats.chars.map, metalness: 0.75, roughness: 0.28 }) : mats.chars.clone();
  material.color.set(def.tint);
  if (def.gold) { material.emissive.set('#6a4300'); material.emissiveIntensity = 1; }
  material.userData.baseEmissive = material.emissive.clone();
  material.userData.baseIntensity = material.emissiveIntensity;
  const c = character(def.file, material);
  c.obj.scale.setScalar(def.height / c.size.y);
  body.add(c.obj);
  const walk = c.actions.walk;
  walk.play();
  walk.time = Math.random() * walk.getClip().duration;
  const wings = [];
  if (type === 'titan') {
    // Boulders on the shoulders and a cracked glowing core.
    const rock = mat('#857a6c');
    for (const side of [-1, 1]) add(body, new THREE.DodecahedronGeometry(0.42, 0), rock, side * 0.75, def.height * 0.74, -0.05);
    add(body, new THREE.IcosahedronGeometry(0.22, 0), glow('#ffb35a', '#ff6a1a', 3), 0, def.height * 0.55, 0.42, false);
    const aura = add(g, new THREE.RingGeometry(1.2, 1.6, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff9a4a', transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.06, 0, false);
    wings.push({ aura });
  }
  if (type === 'overlord') {
    const flame = new THREE.MeshBasicMaterial({ color: '#ff3a4a', transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
    const aura = add(g, new THREE.RingGeometry(1.3, 1.9, 32).rotateX(-Math.PI / 2), flame, 0, 0.06, 0, false);
    wings.push({ aura });
    const crown = new THREE.Group();
    crown.position.y = def.height * 0.98;
    const flameTip = glow('#ffd0d0', '#ff2a3a', 3);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(crown, new THREE.ConeGeometry(0.09, 0.5, 4), flameTip, Math.cos(a) * 0.36, 0.2, Math.sin(a) * 0.36, false);
    }
    body.add(crown);
    bake(crown, [], 'crown:overlord');
    wings.push({ bob: crown });
  }
  if (type === 'king') {
    const aura = add(g, new THREE.RingGeometry(0.9, 1.3, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c94dff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.06, 0, false);
    wings.push({ aura });
    add(body, new THREE.OctahedronGeometry(0.16, 0), glow('#f0a8ff', '#c03dff', 3.5), 0, def.height / 1.5 + 0.35, 0, false);
  }
  // Floating marks: the shaman's spirit orb, the healer's halo, the saboteur's warning lamp.
  if (type === 'shaman') wings.push({ bob: add(body, new THREE.IcosahedronGeometry(0.17, 0), glow('#bffcff', '#2fe0ff', 3.2), 0.45, def.height * 0.95, 0.15, false) });
  if (type === 'healer') {
    const halo = add(body, new THREE.TorusGeometry(0.28, 0.045, 6, 20).rotateX(Math.PI / 2), glow('#d6ffd0', '#4cff7a', 3), 0, def.height + 0.18, 0, false);
    wings.push({ bob: halo });
  }
  if (type === 'saboteur') wings.push({ blink: add(body, new THREE.SphereGeometry(0.09, 6, 4), glow('#ff6a3a', '#ff3a1a', 3.5), 0, def.height + 0.05, 0.08, false) });
  if (type === 'charger') {
    // Bull horns, so the charge is no surprise.
    const bone = mat('#fff1d6');
    for (const side of [-1, 1]) {
      const h = add(body, new THREE.ConeGeometry(0.09, 0.42, 6), bone, side * 0.36, def.height * 0.95, 0.12);
      h.rotation.z = -side * 1.0; h.rotation.x = 0.5;
    }
  }
  if (type === 'phantom') {
    material.transparent = true;
    wings.push({ bob: add(body, new THREE.OctahedronGeometry(0.11, 0), glow('#e2d4ff', '#8a5cff', 3), 0, def.height + 0.22, 0, false) });
  }
  if (def.gold) wings.push({ sparkle: true });
  for (const w of wings) if (w.bob) w.y = w.bob.position.y;
  return { group: g, body, legs: [], wings, mats: [material], height: def.height, mixer: c.mixer, actions: c.actions };
}

const M_HULL = () => mats.td;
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

  if (type === 'slime' || type === 'slimelet') {
    const small = type === 'slimelet';
    const r = small ? 0.38 : 0.62;
    const gel = new THREE.MeshStandardMaterial({ color: '#7fe36a', emissive: '#1f6a12', emissiveIntensity: 0.6, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.88, flatShading: true });
    add(body, new THREE.IcosahedronGeometry(r, 1).scale(1, 0.78, 1).translate(0, r * 0.75, 0), gel, 0, 0, 0);
    add(body, new THREE.IcosahedronGeometry(r * 0.45, 0).translate(0, r * 0.65, 0), mat('#3f9a2f'), 0, 0, -0.05, false);
    eyes(body, '#1a2410', r * 0.95, r * 0.8, r * 0.28, small ? 0.05 : 0.075);
    height = r * 1.5;
  }

  if (type === 'carrier' || type === 'skyfort') {
    // Flying craft from the kit. The fortress carries a turret deck and two escort discs.
    const fort = type === 'skyfort';
    const hull = piece(fort ? 'enemy-ufo-c' : 'enemy-ufo-a', M_HULL());
    hull.scale.setScalar(fort ? 3.4 : 1.7);
    body.add(hull);
    wings.push({ spin: hull, speed: fort ? 0.35 : 0.9 });
    height = fort ? 2.3 : 1.2;
    const light = add(body, new THREE.CylinderGeometry(fort ? 0.6 : 0.26, fort ? 1.5 : 0.7, fort ? 2.6 : 2.2, 16, 1, true).translate(0, fort ? -1.3 : -1.1, 0),
      new THREE.MeshBasicMaterial({ color: fort ? '#d28aff' : '#ffb27a', transparent: true, opacity: 0.16, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0, 0, false);
    void light;
    if (fort) {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const t = piece('tower-square-roof-a', M_HULL());
        t.scale.setScalar(0.62);
        t.position.set(Math.cos(a) * 1.05, 1.05, Math.sin(a) * 1.05);
        hull.add(t);
        t.scale.multiplyScalar(1 / 3.4); t.position.multiplyScalar(1 / 3.4);
      }
      for (let i = 0; i < 2; i++) {
        const d = piece('enemy-ufo-d', M_HULL());
        d.scale.setScalar(0.9);
        body.add(d);
        wings.push({ escort: d, phase: i * Math.PI });
      }
    }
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

  bake(g, [body, ...legs, ...wings.flatMap((w) => [w.pivot, w.spin, w.escort])], `enemy:${type}`);

  // Collect materials for hit flash / slow tint (clone so each enemy flashes alone).
  const mats = [];
  g.traverse((o) => {
    if (o.isMesh && o.material.emissive) {
      o.material = o.material.clone();
      o.material.userData.baseEmissive = o.material.emissive.clone();
      o.material.userData.baseIntensity = o.material.emissiveIntensity;
      mats.push(o.material);
    }
  });

  return { group: g, body, legs, wings, mats, height };
}

// Put a used enemy model back to how buildEnemy made it, so it can walk out of the portal again.
export function resetEnemy(m) {
  m.group.visible = true;
  m.group.rotation.set(0, 0, 0);
  m.body.position.set(0, 0, 0);
  m.body.rotation.set(0, 0, 0);
  m.body.scale.setScalar(1);
  for (const mt of m.mats) { mt.emissive.copy(mt.userData.baseEmissive); mt.emissiveIntensity = mt.userData.baseIntensity; }
  if (m.mixer) {
    m.mixer.stopAllAction();
    const walk = m.actions.walk.reset();
    walk.setEffectiveWeight(1).play();
    walk.time = Math.random() * walk.getClip().duration;
  }
}

const tint = new THREE.Color();
const white = new THREE.Color('#ffffff');
const cyan = new THREE.Color('#5fd0ff');

export function animateEnemy(m, e, time, dt, scale) {
  const speedK = e.slowT > 0 ? 1 - e.slowMul : 1;
  const ph = time * (e.def.speed * 3.2) * speedK + e.id;
  const frozen = e.frozen > 0;
  if (e.def.phase) m.mats[0].opacity = e.phaseT > 0 ? 0.22 : 1;
  if (m.mixer) {
    // Match the stride to the ground speed (the walk clip covers about 1.1 body heights per second).
    m.actions.walk.timeScale = frozen ? 0 : (e.def.speed * (e.dashT > 0 ? 2.7 : speedK)) / (m.height * 0.75);
    m.body.rotation.x = e.dashT > 0 ? 0.35 : 0;
    m.mixer.update(dt);
    for (const w of m.wings) {
      if (w.aura) { w.aura.rotation.y = time; w.aura.material.opacity = 0.4 + Math.sin(time * 3) * 0.15; }
      if (w.bob) { w.bob.position.y = w.y + Math.sin(time * 3 + e.id) * 0.06; w.bob.rotation.y += dt * 2; }
      if (w.blink) w.blink.visible = Math.sin(time * 10) > 0;
    }
  } else if (e.type === 'slime' || e.type === 'slimelet') {
    const k = frozen ? 0 : Math.sin(ph * 1.6);
    m.body.scale.set(1 + k * 0.1, 1 - k * 0.14, 1 + k * 0.1);
  } else if (e.flying) {
    m.body.position.y = Math.sin(ph * (e.type === 'bat' ? 0.8 : 0.45)) * 0.2;
    for (const w of m.wings) {
      if (w.spin) w.spin.rotation.y = time * w.speed;
      if (w.escort) { const a = time * 1.1 + w.phase; w.escort.position.set(Math.cos(a) * 2.5, 0.2 + Math.sin(a * 2) * 0.25, Math.sin(a) * 2.5); w.escort.rotation.y = time * 2; }
    }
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
  const slow = frozen ? 1.6 : e.slowT > 0 ? 0.45 : 0;
  for (const mt of m.mats) {
    tint.copy(mt.userData.baseEmissive).multiplyScalar(mt.userData.baseIntensity);
    if (slow) tint.lerp(cyan, Math.min(1, slow * 0.5));
    if (flash) tint.lerp(white, flash * 0.8);
    mt.emissive.copy(tint);
    mt.emissiveIntensity = 1;
  }
  m.group.scale.setScalar(scale);
}

// ---------------- Heroes ----------------
// A hero is a Mini Characters figure with its weapon in hand, a rarity ring under its feet
// and, for the mages, a floating orb.
const HERO_HEIGHT = 1.75;
export function buildHero(id) {
  const h = HEROES[id];
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const material = mats.chars.clone();
  material.userData.baseEmissive = material.emissive.clone();
  material.userData.baseIntensity = material.emissiveIntensity;
  const c = character(h.model, material);
  const k = HERO_HEIGHT / c.size.y;
  c.obj.scale.setScalar(k);
  body.add(c.obj);
  const hold = (node, name, o) => {
    const joint = characterNode(c.obj, node);
    if (!joint) return null;
    const w = piece(name, mats.chars);
    w.position.set(...o.pos);
    w.rotation.set(...o.rot);
    w.scale.setScalar(o.scale || 1);
    joint.add(w);
    return w;
  };
  const GRIP = {
    'weapon-sword': { pos: [-0.02, -0.12, 0.04], rot: [1.0, 0, 0] },
    'weapon-spear': { pos: [-0.02, -0.34, -0.02], rot: [0.28, 0, 0], scale: 1.15 },
    'weapon-bow': { pos: [0, -0.11, 0.04], rot: [0, 0, 0] },
    'weapon-shooter': { pos: [-0.01, -0.12, 0.0], rot: [0, 0, 0] },
    'shield-round': { pos: [0.05, -0.06, 0.06], rot: [0, -Math.PI / 2, 0], scale: 0.85 },
    'shield-rectangle': { pos: [0.05, -0.14, 0.04], rot: [0, -Math.PI / 2, 0], scale: 0.9 },
  };
  if (h.right) hold('arm-right', h.right, GRIP[h.right]);
  if (h.left) hold('arm-left', h.left, GRIP[h.left]);
  const extras = {};
  if (h.orb) {
    extras.orb = add(body, new THREE.IcosahedronGeometry(0.17, 1), glow('#ffffff', h.orb, 3), 0.55, HERO_HEIGHT * 0.78, 0.25, false);
  }
  if (h.aura) {
    // Dragon rider: small glowing wings on the back.
    for (const side of [-1, 1]) {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0); shape.lineTo(0.55, 0.35); shape.lineTo(0.62, 0.05); shape.lineTo(0.38, -0.1); shape.lineTo(0, -0.12);
      const geo = new THREE.ShapeGeometry(shape);
      if (side < 0) geo.scale(-1, 1, 1);
      const wing = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#ffb35a', emissive: '#ff6a1a', emissiveIntensity: 1.6, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
      wing.position.set(side * 0.12, HERO_HEIGHT * 0.62, -0.22);
      wing.rotation.y = side * 0.5;
      body.add(wing);
      (extras.wings ||= []).push({ wing, side });
    }
  }
  const color = RARITY[h.rarity].color;
  const ring = add(g, new THREE.RingGeometry(0.62, 0.8, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6), transparent: true, opacity: 0.75, depthWrite: false }), 0, 0.08, 0, false);
  ring.renderOrder = 4;
  const actions = c.actions;
  actions.idle.play();
  return { group: g, body, mixer: c.mixer, actions, height: HERO_HEIGHT, ring, extras, mats: [material], current: 'idle', attackAnim: h.anim };
}

// Switch between idle, running and the attack clip.
function heroPlay(m, name, fade = 0.12) {
  if (m.current === name || !m.actions[name]) return;
  const next = m.actions[name];
  const prev = m.actions[m.current];
  next.reset();
  if (name === m.attackAnim || name === 'emote-yes') { next.setLoop(THREE.LoopOnce, 1); next.clampWhenFinished = false; }
  next.fadeIn(fade).play();
  if (prev) prev.fadeOut(fade);
  m.current = name;
}

export function animateHero(m, H, time, dt) {
  if (H.moving) heroPlay(m, 'sprint');
  else if (H.swing > 0) {
    if (m.current !== m.attackAnim && m.current !== 'emote-yes') {
      heroPlay(m, m.attackAnim, 0.06);
      m.actions[m.attackAnim].timeScale = 1.6;
    }
  } else if (m.current !== 'idle') {
    const a = m.actions[m.current];
    if (!a || !a.isRunning() || m.current === 'sprint') heroPlay(m, 'idle', 0.2);
  }
  m.mixer.update(dt);
  let d = H.facing - m.group.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  m.group.rotation.y += d * Math.min(1, dt * 12);
  m.ring.rotation.y += dt * 0.8;
  m.ring.material.opacity = 0.55 + Math.sin(time * 3) * 0.2;
  if (m.extras.orb) {
    m.extras.orb.position.y = m.height * 0.78 + Math.sin(time * 2.4) * 0.12;
    m.extras.orb.rotation.y += dt * 2;
    m.extras.orb.scale.setScalar(1 + H.fireFlash * 0.5);
  }
  for (const w of m.extras.wings || []) w.wing.rotation.y = w.side * (0.5 + Math.sin(time * 4) * 0.25);
}

export function heroCheer(m) { heroPlay(m, 'emote-yes', 0.1); }
