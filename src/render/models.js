// Low-poly models for towers and enemies, built from primitives.
// This is the one place to swap in imported models (e.g. glTF asset packs) later.
import * as THREE from 'three';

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

function towerBase(g, level, stone = M.stone) {
  add(g, new THREE.CylinderGeometry(0.92, 1.02, 0.42, 8), stone, 0, 0.21, 0);
  if (level >= 2) {
    const ring = add(g, new THREE.TorusGeometry(0.95, 0.06, 5, 16), M.gold, 0, 0.43, 0);
    ring.rotation.x = Math.PI / 2;
  }
}

function crenels(g, radius, y, count, material, size = 0.2) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    add(g, new THREE.BoxGeometry(size, size * 1.1, size), material, Math.cos(a) * radius, y, Math.sin(a) * radius);
  }
}

export function buildTower(type, level) {
  const g = new THREE.Group();
  const parts = { group: g, head: null, muzzle: new THREE.Object3D(), orb: null, spinners: [] };
  const L = level;

  if (type === 'arrow') {
    towerBase(g, L);
    const h = 1.25 + L * 0.4;
    add(g, new THREE.CylinderGeometry(0.52, 0.66, h, 8), M.wood, 0, 0.42 + h / 2, 0);
    // Wooden bands
    for (let i = 1; i <= 2 + L; i++) {
      const band = add(g, new THREE.TorusGeometry(0.6 - i * 0.02, 0.04, 4, 12), M.woodDark, 0, 0.42 + (h * i) / (3 + L), 0);
      band.rotation.x = Math.PI / 2;
    }
    const topY = 0.42 + h;
    add(g, new THREE.CylinderGeometry(0.82, 0.68, 0.22, 8), M.woodDark, 0, topY + 0.11, 0);
    crenels(g, 0.72, topY + 0.32, 8, M.wood, 0.17);
    // Flag
    add(g, new THREE.CylinderGeometry(0.03, 0.03, 1.1, 4), M.woodDark, -0.62, topY + 0.75, -0.3);
    const flagGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.55, -0.15, 0), new THREE.Vector3(0, -0.32, 0)]);
    flagGeo.computeVertexNormals();
    const flag = add(g, flagGeo, new THREE.MeshStandardMaterial({ color: [M.red.color, M.blue.color, M.gold.color][L], side: THREE.DoubleSide, flatShading: true }), -0.62, topY + 1.28, -0.3);
    parts.spinners.push({ obj: flag, wave: true });
    // Ballista head
    const head = new THREE.Group();
    head.position.y = topY + 0.42;
    g.add(head);
    add(head, new THREE.BoxGeometry(0.2, 0.18, 1.05), M.woodDark, 0, 0, 0.05);
    const arms = add(head, new THREE.BoxGeometry(1.25 + L * 0.15, 0.08, 0.1), L >= 1 ? M.iron : M.wood, 0, 0.02, 0.42);
    arms.rotation.y = 0;
    add(head, new THREE.BoxGeometry(0.04, 0.04, 0.5), M.rope, 0.55, 0.02, 0.2).rotation.y = -0.5;
    add(head, new THREE.BoxGeometry(0.04, 0.04, 0.5), M.rope, -0.55, 0.02, 0.2).rotation.y = 0.5;
    add(head, new THREE.CylinderGeometry(0.03, 0.03, 0.9, 4).rotateX(Math.PI / 2), L >= 2 ? M.gold : M.iron, 0, 0.12, 0.2);
    add(head, new THREE.BoxGeometry(0.3, 0.3, 0.25), M.woodDark, 0, -0.15, -0.35);
    parts.head = head;
    parts.muzzle.position.set(0, 0.12, 0.7);
    head.add(parts.muzzle);
  }

  if (type === 'cannon') {
    towerBase(g, L, M.stoneDark);
    const h = 0.85 + L * 0.28;
    add(g, new THREE.CylinderGeometry(0.78, 0.9, h, 10), M.stone, 0, 0.42 + h / 2, 0);
    const topY = 0.42 + h;
    add(g, new THREE.CylinderGeometry(0.88, 0.82, 0.16, 10), M.stoneDark, 0, topY + 0.08, 0);
    crenels(g, 0.78, topY + 0.28, 10, M.stone, 0.22);
    const head = new THREE.Group();
    head.position.y = topY + 0.38;
    g.add(head);
    add(head, new THREE.BoxGeometry(0.7, 0.3, 0.75), M.woodDark, 0, 0, 0);
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.25, 0);
    pivot.rotation.x = -0.28;
    head.add(pivot);
    const barrels = L >= 2 ? [-0.2, 0.2] : [0];
    for (const bx of barrels) {
      add(pivot, new THREE.CylinderGeometry(0.17 + L * 0.02, 0.25 + L * 0.03, 1.25 + L * 0.15, 10).rotateX(Math.PI / 2), M.iron, bx, 0, 0.35);
      const lip = add(pivot, new THREE.TorusGeometry(0.19 + L * 0.02, 0.05, 5, 10), L >= 1 ? M.gold : M.iron, bx, 0, 0.98 + L * 0.07);
      lip.rotation.y = 0;
    }
    parts.head = head;
    parts.muzzle.position.set(0, 0, 1.05);
    pivot.add(parts.muzzle);
  }

  if (type === 'frost') {
    towerBase(g, L, M.frostStone);
    const h = 0.5 + L * 0.2;
    add(g, new THREE.CylinderGeometry(0.62, 0.78, h, 6), M.frostStone, 0, 0.42 + h / 2, 0);
    const topY = 0.42 + h;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const ph = 1.4 + L * 0.3;
      const p = add(g, new THREE.BoxGeometry(0.2, ph, 0.2), M.frostStone, Math.cos(a) * 0.52, topY + ph / 2, Math.sin(a) * 0.52);
      p.rotation.y = -a;
      add(g, new THREE.BoxGeometry(0.26, 0.1, 0.26), M.snow, Math.cos(a) * 0.52, topY + ph + 0.05, Math.sin(a) * 0.52);
    }
    const orb = add(g, new THREE.OctahedronGeometry(0.42 + L * 0.06, 0).scale(1, 1.6, 1), M.ice, 0, topY + 1.15 + L * 0.2, 0, false);
    parts.orb = orb;
    for (let i = 0; i <= L + 1; i++) {
      const s = add(g, new THREE.OctahedronGeometry(0.12, 0).scale(1, 1.8, 1), M.ice, 0, 0, 0, false);
      parts.spinners.push({ obj: s, orbit: { r: 0.85, y: orb.position.y, speed: 1.6, phase: (i / (L + 2)) * Math.PI * 2 } });
    }
    parts.muzzle.position.copy(orb.position);
    g.add(parts.muzzle);
  }

  if (type === 'arcane') {
    towerBase(g, L, M.arcDark);
    const h = 1.7 + L * 0.42;
    add(g, new THREE.CylinderGeometry(0.3, 0.62, h, 6), M.arcStone, 0, 0.42 + h / 2, 0);
    const runeRing = add(g, new THREE.TorusGeometry(0.5, 0.05, 4, 6), M.rune, 0, 0.42 + h * 0.4, 0, false);
    runeRing.rotation.x = Math.PI / 2;
    const topY = 0.42 + h;
    add(g, new THREE.CylinderGeometry(0.42, 0.3, 0.2, 6), M.arcDark, 0, topY + 0.1, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const prong = add(g, new THREE.ConeGeometry(0.07, 0.6, 4), M.gold, Math.cos(a) * 0.32, topY + 0.45, Math.sin(a) * 0.32);
      prong.rotation.z = Math.cos(a) * 0.4; prong.rotation.x = -Math.sin(a) * 0.4;
    }
    const orb = add(g, new THREE.IcosahedronGeometry(0.3 + L * 0.05, 1), M.arc, 0, topY + 0.85, 0, false);
    parts.orb = orb;
    for (let i = 0; i <= L; i++) {
      const ring = add(g, new THREE.TorusGeometry(0.55 + i * 0.16, 0.025, 4, 24), M.rune, 0, orb.position.y, 0, false);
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

export function buildEnemy(type) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const legs = [];
  const wings = [];
  let height = 1;

  if (type === 'goblin') {
    const skin = mat('#74b44a'), cloth = mat('#8a5a3c'), dark = mat('#4b3527');
    add(body, new THREE.SphereGeometry(0.36, 8, 6).scale(1, 1.1, 0.9), cloth, 0, 0.62, 0);
    add(body, new THREE.SphereGeometry(0.28, 8, 6), skin, 0, 1.08, 0.04);
    const e1 = add(body, new THREE.ConeGeometry(0.08, 0.36, 4), skin, -0.3, 1.14, 0); e1.rotation.z = 1.2;
    const e2 = add(body, new THREE.ConeGeometry(0.08, 0.36, 4), skin, 0.3, 1.14, 0); e2.rotation.z = -1.2;
    add(body, new THREE.ConeGeometry(0.05, 0.12, 4).rotateX(Math.PI / 2), skin, 0, 1.06, 0.3);
    eyes(body, '#ffe14a', 1.14, 0.24, 0.1, 0.05);
    const club = add(body, new THREE.CylinderGeometry(0.06, 0.1, 0.6, 5), dark, 0.38, 0.75, 0.1); club.rotation.x = 0.6;
    for (const x of [-0.14, 0.14]) legs.push(add(g, new THREE.BoxGeometry(0.13, 0.32, 0.13).translate(0, -0.16, 0), dark, x, 0.34, 0));
    height = 1.4;
  }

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

  if (type === 'golem') {
    const rock = mat('#8f8b86'), rockDark = mat('#6f6b68'), moss = mat('#5e9a45');
    add(body, new THREE.DodecahedronGeometry(0.62, 0).scale(1.15, 1, 0.85), rock, 0, 1.15, 0);
    add(body, new THREE.BoxGeometry(0.5, 0.42, 0.45), rockDark, 0, 1.85, 0.08);
    add(body, new THREE.DodecahedronGeometry(0.3, 0).scale(1.4, 0.4, 1.2), moss, 0, 1.6, -0.05);
    add(body, new THREE.DodecahedronGeometry(0.24, 0), rock, -0.78, 1.25, 0);
    add(body, new THREE.DodecahedronGeometry(0.24, 0), rock, 0.78, 1.25, 0);
    add(body, new THREE.DodecahedronGeometry(0.3, 0), rockDark, -0.85, 0.7, 0.1);
    add(body, new THREE.DodecahedronGeometry(0.3, 0), rockDark, 0.85, 0.7, 0.1);
    eyes(body, '#ffa133', 1.9, 0.31, 0.12, 0.06);
    add(body, new THREE.SphereGeometry(0.1, 6, 4), glow('#ffb24d', '#ff7a1a', 2.5), 0, 1.2, 0.5, false);
    for (const x of [-0.3, 0.3]) legs.push(add(g, new THREE.BoxGeometry(0.34, 0.6, 0.38).translate(0, -0.3, 0), rockDark, x, 0.62, 0));
    height = 2.4;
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

  if (type === 'ogre') {
    const skin = mat('#b05a3f'), belt = mat('#5a3a26'), bone = mat('#f1e6cc'), dark = mat('#3d2a20');
    add(body, new THREE.SphereGeometry(0.7, 10, 8).scale(1, 1.05, 0.9), skin, 0, 1.15, 0);
    add(body, new THREE.CylinderGeometry(0.62, 0.66, 0.2, 10), belt, 0, 0.88, 0);
    add(body, new THREE.SphereGeometry(0.4, 8, 6), skin, 0, 2.0, 0.12);
    add(body, new THREE.ConeGeometry(0.06, 0.22, 4), bone, -0.14, 1.85, 0.46).rotation.x = -0.5;
    add(body, new THREE.ConeGeometry(0.06, 0.22, 4), bone, 0.14, 1.85, 0.46).rotation.x = -0.5;
    const h1 = add(body, new THREE.ConeGeometry(0.1, 0.45, 5), bone, -0.32, 2.3, 0); h1.rotation.z = 0.6;
    const h2 = add(body, new THREE.ConeGeometry(0.1, 0.45, 5), bone, 0.32, 2.3, 0); h2.rotation.z = -0.6;
    eyes(body, '#ffd23a', 2.06, 0.45, 0.13, 0.06);
    add(body, new THREE.SphereGeometry(0.22, 6, 5), skin, -0.78, 1.3, 0);
    add(body, new THREE.SphereGeometry(0.22, 6, 5), skin, 0.78, 1.3, 0);
    const club = add(body, new THREE.CylinderGeometry(0.1, 0.26, 1.3, 6), dark, 0.9, 1.1, 0.35); club.rotation.x = 0.7;
    for (const x of [-0.3, 0.3]) legs.push(add(g, new THREE.CylinderGeometry(0.17, 0.2, 0.55, 6).translate(0, -0.27, 0), dark, x, 0.55, 0));
    height = 2.6;
  }

  if (type === 'king') {
    const armor = mat('#3a2f52', { metalness: 0.5, roughness: 0.5 }), cape = mat('#5b1f45'), gold = M.gold;
    add(body, new THREE.ConeGeometry(0.85, 1.9, 8, 1, true), cape, 0, 1.0, -0.05);
    add(body, new THREE.CylinderGeometry(0.45, 0.6, 1.1, 8), armor, 0, 1.4, 0);
    add(body, new THREE.SphereGeometry(0.34, 8, 6), armor, 0, 2.2, 0);
    add(body, new THREE.SphereGeometry(0.26, 6, 4), armor, -0.62, 1.8, 0);
    add(body, new THREE.SphereGeometry(0.26, 6, 4), armor, 0.62, 1.8, 0);
    add(body, new THREE.CylinderGeometry(0.34, 0.34, 0.16, 8), gold, 0, 2.5, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(body, new THREE.ConeGeometry(0.06, 0.24, 4), gold, Math.cos(a) * 0.3, 2.68, Math.sin(a) * 0.3);
    }
    eyes(body, '#e66bff', 2.24, 0.3, 0.12, 0.06);
    const staff = add(body, new THREE.CylinderGeometry(0.05, 0.05, 2.2, 5), gold, 0.75, 1.3, 0.2);
    staff.rotation.z = -0.1;
    add(body, new THREE.OctahedronGeometry(0.2, 0), glow('#f0a8ff', '#c03dff', 3.5), 0.86, 2.45, 0.2, false);
    const aura = add(g, new THREE.RingGeometry(0.9, 1.3, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c94dff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.06, 0, false);
    wings.push({ aura });
    height = 2.9;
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
  if (e.flying) {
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
