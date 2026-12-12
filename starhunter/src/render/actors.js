// 3D models for the hero, enemies and bosses, with their animations.
import * as THREE from 'three';
import { mats, character, characterNode, piece, modelSize } from './assets.js';
import { DOT } from './fx.js';
import { AFFIXES } from '../game/data.js';

const AFFIX_COLORS = Object.fromEntries(Object.entries(AFFIXES).map(([k, v]) => [k, v.color]));

const GRIP = {
  'weapon-bow': { pos: [0, -0.11, 0.04], rot: [0, 0, 0] },
  'weapon-shooter': { pos: [-0.01, -0.12, 0], rot: [0, 0, 0] },
  'weapon-spear': { pos: [-0.02, -0.34, -0.02], rot: [0.28, 0, 0], scale: 1.15 },
  'shield-round': { pos: [0.05, -0.06, 0.12], rot: [0, -Math.PI / 2, 0], scale: 1.25 },
};

export const glowMat = (color, intensity = 2.2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
const addMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });

function play(m, name, { once = false, fade = 0.12, speed = 1 } = {}) {
  const next = m.actions[name];
  if (!next) return;
  next.timeScale = speed;
  if (m.current === name) return;
  const prev = m.actions[m.current];
  next.reset();
  if (once) { next.setLoop(THREE.LoopOnce, 1); next.clampWhenFinished = true; } else next.setLoop(THREE.LoopRepeat, Infinity);
  next.fadeIn(fade).play();
  if (prev) prev.fadeOut(fade);
  m.current = name;
}

function hold(obj, weapon, side = 'right') {
  const joint = characterNode(obj, 'arm-' + side);
  if (!joint || !weapon) return null;
  const w = piece(weapon, mats.chars);
  const g = GRIP[weapon];
  w.position.set(...g.pos);
  w.rotation.set(...g.rot);
  w.scale.setScalar(g.scale || 1);
  joint.add(w);
  return w;
}

function turn(obj, want, dt, rate = 12) {
  let d = want - obj.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  obj.rotation.y += d * Math.min(1, dt * rate);
}

// ---------------------------------------------------------------- hero
export class HeroModel {
  constructor(hero) {
    this.hero = hero;
    this.group = new THREE.Group();
    this.mat = mats.chars.clone();
    const c = character(hero.model, this.mat);
    this.c = c;
    this.height = 1.05;
    const k = this.height / c.size.y;
    c.obj.scale.setScalar(k);
    this.body = new THREE.Group();
    this.body.add(c.obj);
    this.group.add(this.body);
    this.weapon = hold(c.obj, hero.weapon);
    this.actions = c.actions; this.current = null;
    play(this, 'idle');
    if (hero.orb) {
      this.orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 1), glowMat(hero.orb, 3));
      this.body.add(this.orb);
    }
    // ring under the feet in the hero's colour
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.44, 40).rotateX(-Math.PI / 2), addMat(hero.color, 0.6));
    this.ring.position.y = 0.04;
    this.group.add(this.ring);
    // golden ring when a focus shot is ready
    this.focusRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 40).rotateX(-Math.PI / 2), addMat('#ffd54a', 0));
    this.focusRing.position.y = 0.05;
    this.group.add(this.focusRing);
    // shield bubble
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 16), new THREE.MeshBasicMaterial({ color: '#7fd8ff', transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.shield.position.y = 0.55;
    this.group.add(this.shield);
    // direction arrow on the ground
    const tri = new THREE.Shape();
    tri.moveTo(0, 0.72); tri.lineTo(0.13, 0.52); tri.lineTo(-0.13, 0.52);
    this.pointer = new THREE.Mesh(new THREE.ShapeGeometry(tri).rotateX(-Math.PI / 2).rotateY(Math.PI), addMat(hero.color, 0.7));
    this.pointer.position.y = 0.045;
    this.group.add(this.pointer);
    this.dead = false;
    this.t = 0;
  }

  update(g, dt) {
    const p = g.p;
    this.t += dt;
    this.group.position.set(p.x, 0, p.z);
    if (this.dead) { this.c.mixer.update(dt); return; }
    const dashing = p.dashT > 0;
    if (dashing) play(this, 'sprint', { speed: 2.2, fade: 0.05 });
    else if (p.moving) play(this, 'sprint', { speed: 1.25 });
    else if (p.shootAnim > 0) {
      if (this.current !== this.hero.anim || !this.actions[this.hero.anim].isRunning()) {
        this.current = null;
        play(this, this.hero.anim, { once: true, fade: 0.05, speed: 2.4 });
      }
    } else if (this.current !== 'idle' && !(this.current === this.hero.anim && this.actions[this.current].isRunning())) play(this, 'idle', { fade: 0.2 });
    this.c.mixer.update(dt);
    turn(this.body, p.face, dt, dashing ? 30 : 14);
    this.pointer.rotation.y = this.body.rotation.y;
    // lean into a dash, squash on landing
    const lean = dashing ? 0.35 : 0;
    this.body.rotation.x += (lean - this.body.rotation.x) * Math.min(1, dt * 20);
    // blink while invulnerable after a hit
    this.body.visible = !(p.blinkT > 0 && !dashing && Math.floor(this.t * 16) % 2 === 0);
    const hurt = p.hurtT > 0 ? p.hurtT / 0.3 : 0;
    this.mat.emissive.setRGB(hurt * 1.2, hurt * 0.1, hurt * 0.1);
    this.ring.rotation.y += dt;
    const fr = p.focusReady ? 1 : 0;
    this.focusRing.material.opacity += (fr * 0.9 - this.focusRing.material.opacity) * Math.min(1, dt * 20);
    this.focusRing.scale.setScalar(1 + Math.sin(this.t * 20) * 0.06);
    this.shield.visible = p.shieldUp;
    this.shield.material.opacity = 0.14 + Math.sin(this.t * 3) * 0.05;
    if (this.orb) {
      const a = this.body.rotation.y + 0.9;
      this.orb.position.set(Math.sin(a) * 0.32, 0.72 + Math.sin(this.t * 3) * 0.06, Math.cos(a) * 0.32);
      this.orb.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.body.rotation.y);
      this.orb.scale.setScalar(1 + p.shootAnim * 2);
    }
  }

  die() {
    this.dead = true;
    play(this, 'die', { once: true, fade: 0.1 });
    this.ring.visible = this.focusRing.visible = this.shield.visible = this.pointer.visible = false;
  }

  cheer() { this.current = null; play(this, 'emote-yes', { once: true, fade: 0.1 }); }
}

// ---------------------------------------------------------------- enemies
function batModel(tint) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), new THREE.MeshStandardMaterial({ color: '#3a2a5e', roughness: 0.6 }));
  body.scale.set(1, 0.9, 1.1);
  body.castShadow = true;
  g.add(body);
  const earMat = body.material;
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 4), earMat);
    ear.position.set(s * 0.1, 0.22, 0.02);
    g.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), glowMat('#ff5a7a', 3));
    eye.position.set(s * 0.08, 0.05, 0.19);
    g.add(eye);
  }
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0); wingShape.lineTo(0.5, 0.18); wingShape.lineTo(0.42, 0.02); wingShape.lineTo(0.34, -0.08); wingShape.lineTo(0.22, 0.0); wingShape.lineTo(0.12, -0.1); wingShape.lineTo(0, -0.04);
  const wingMat = new THREE.MeshStandardMaterial({ color: tint, emissive: tint, emissiveIntensity: 0.35, side: THREE.DoubleSide, roughness: 0.7 });
  const wings = [];
  for (const s of [-1, 1]) {
    const geo = new THREE.ShapeGeometry(wingShape).rotateX(-Math.PI / 2);
    if (s < 0) geo.scale(-1, 1, 1);
    const w = new THREE.Mesh(geo, wingMat);
    w.position.set(s * 0.12, 0.04, 0);
    w.castShadow = true;
    g.add(w);
    wings.push({ w, s });
  }
  return { obj: g, wings, mats: [body.material, wingMat] };
}

function slimeModel(tint) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.25, transparent: true, opacity: 0.88, emissive: tint, emissiveIntensity: 0.18 });
  const geo = new THREE.SphereGeometry(0.5, 20, 14);
  // flat bottom
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < -0.15) pos.setY(i, -0.15 + (pos.getY(i) + 0.15) * 0.2);
  geo.computeVertexNormals();
  geo.translate(0, 0.17, 0);
  const body = new THREE.Mesh(geo, mat);
  body.castShadow = true;
  g.add(body);
  const eyeW = new THREE.MeshStandardMaterial({ color: '#1b1b2a', roughness: 0.3 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), eyeW);
    eye.scale.set(1, 1.3, 0.6);
    eye.position.set(s * 0.16, 0.32, 0.42);
    g.add(eye);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), new THREE.MeshBasicMaterial({ color: '#fff' }));
    hl.position.set(s * 0.16 + 0.025, 0.36, 0.47);
    g.add(hl);
  }
  // a little star inside
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glowMat('#fff6b0', 2));
  star.position.set(0, 0.2, 0);
  g.add(star);
  return { obj: g, body, star, mats: [mat] };
}

function shroomModel(tint) {
  const g = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: '#efe6d8', roughness: 0.8 });
  const capMat = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.5, emissive: tint, emissiveIntensity: 0.15 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.42, 12), stemMat);
  stem.position.y = 0.21; stem.castShadow = true;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
  cap.scale.y = 0.75; cap.position.y = 0.38; cap.castShadow = true;
  g.add(stem, cap);
  const spot = new THREE.MeshStandardMaterial({ color: '#fff4c8', emissive: '#fff4c8', emissiveIntensity: 0.4 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, d = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), spot);
    d.position.set(Math.sin(a) * 0.27, 0.58, Math.cos(a) * 0.27); d.scale.y = 0.5; g.add(d);
  }
  const eyeM = new THREE.MeshStandardMaterial({ color: '#1b1b2a' });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), eyeM); e.position.set(s * 0.08, 0.27, 0.19); g.add(e); }
  return { obj: g, cap, mats: [capMat, stemMat] };
}

function spiderModel(tint) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.55 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), mat); body.position.set(0, 0.3, 0.08); body.castShadow = true;
  const abd = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), mat); abd.position.set(0, 0.36, -0.26); abd.scale.set(1, 0.85, 1.15); abd.castShadow = true;
  const mark = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), glowMat('#ff4f8b', 1.5)); mark.position.set(0, 0.6, -0.27); mark.scale.y = 0.4;
  g.add(body, abd, mark);
  for (const s of [-1, 1]) for (const k of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), glowMat('#ff3b5c', 3)); e.position.set(s * (k > 0 ? 0.06 : 0.11), 0.36 + (k > 0 ? 0.03 : 0), 0.25); g.add(e); }
  const legs = [];
  const legGeo = new THREE.CylinderGeometry(0.022, 0.016, 0.5, 5).translate(0, -0.25, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.14, 0.32, 0.12 - i * 0.1);
    const leg = new THREE.Mesh(legGeo, mat);
    leg.rotation.z = s * 2.2; leg.rotation.y = (i - 1.5) * 0.35 * s;
    pivot.add(leg); g.add(pivot); legs.push({ pivot, s, i });
  }
  return { obj: g, legs, mats: [mat] };
}

function wispModel(tint) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 2), glowMat('#ffc070', 1.6));
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.27, 1), new THREE.MeshStandardMaterial({ color: tint, emissive: tint, emissiveIntensity: 2, transparent: true, opacity: 0.55, roughness: 0.3 }));
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 10).rotateX(-Math.PI / 2).translate(0, 0, -0.32), new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(core, shell, tail);
  return { obj: g, shell, core, mats: [shell.material] };
}

function ghostModel(tint) {
  const g = new THREE.Group();
  const pts = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(Math.sin(t * Math.PI * 0.55) * 0.34 + (t > 0.85 ? (t - 0.85) * 0.6 : 0), 0.75 - t * 0.75)); }
  const mat = new THREE.MeshStandardMaterial({ color: tint, emissive: tint, emissiveIntensity: 0.5, transparent: true, opacity: 0.8, roughness: 0.4, side: THREE.DoubleSide });
  const geo = new THREE.LatheGeometry(pts, 20);
  // wavy hem
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0.05) { const a = Math.atan2(pos.getX(i), pos.getZ(i)); pos.setY(i, pos.getY(i) + Math.sin(a * 6) * 0.06); }
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, mat);
  g.add(body);
  const eyeM = new THREE.MeshBasicMaterial({ color: '#1a2040', transparent: true });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), eyeM); e.scale.set(1, 1.5, 0.6); e.position.set(s * 0.11, 0.5, 0.3); g.add(e); }
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), eyeM); mouth.scale.set(1.2, 0.8, 0.5); mouth.position.set(0, 0.36, 0.32); g.add(mouth);
  for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mat); arm.scale.set(0.7, 1.3, 0.7); arm.position.set(s * 0.36, 0.4, 0.05); arm.rotation.z = s * 0.6; g.add(arm); }
  return { obj: g, mats: [mat], fadeMats: [mat, eyeM] };
}

// a floating crystal with an orbiting ring
function prismModel(tint) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: tint, emissive: tint, emissiveIntensity: 0.6, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.88, flatShading: true });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mat);
  gem.scale.set(0.8, 1.45, 0.8);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glowMat('#ffffff', 3));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.025, 6, 30), glowMat(tint, 2));
  ring.rotation.x = Math.PI / 2.4;
  const bits = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), mat);
    const a = (i / 3) * Math.PI * 2; b.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55); b.scale.set(0.7, 1.4, 0.7);
    bits.add(b);
  }
  g.add(gem, core, ring, bits);
  return { obj: g, gem, ring, bits, core, mats: [mat] };
}

// a little fire devil: round body, horns, bat wings and a flame on its head
function impModel(tint) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.5, emissive: tint, emissiveIntensity: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: '#3a1410', roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), mat);
  body.scale.set(1, 1.05, 0.95);
  g.add(body);
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 8), dark);
    horn.position.set(s * 0.13, 0.25, 0.02); horn.rotation.z = -s * 0.4; g.add(horn);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), glowMat('#ffe14a', 3));
    eye.position.set(s * 0.09, 0.06, 0.22); eye.scale.set(1, 0.6, 0.6); g.add(eye);
  }
  const wingMat = new THREE.MeshStandardMaterial({ color: '#5a1a14', side: THREE.DoubleSide, roughness: 0.7, emissive: '#ff3a1a', emissiveIntensity: 0.2 });
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0); wingShape.lineTo(0.45, 0.18); wingShape.lineTo(0.38, 0.0); wingShape.lineTo(0.42, -0.12); wingShape.lineTo(0.2, -0.06); wingShape.lineTo(0, -0.1);
  const wingGeo = new THREE.ShapeGeometry(wingShape);
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    const m = new THREE.Mesh(wingGeo, wingMat); m.scale.x = s;
    w.add(m); w.position.set(s * 0.15, 0.06, -0.12);
    g.add(w); wings.push({ w, s });
  }
  const flame = new THREE.Group();
  flame.add(new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 10), glowMat('#ffb04a', 2.5)), new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff7a2f', transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })));
  flame.position.y = 0.34;
  g.add(flame);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.32, 6).rotateX(-Math.PI / 2.6), dark);
  tail.position.set(0, -0.12, -0.26); g.add(tail);
  return { obj: g, wings, flame, mats: [mat] };
}

// a lava slug: dark rocky shell over a glowing body
function magmaModel(tint) {
  const g = new THREE.Group();
  const glow = new THREE.MeshStandardMaterial({ color: tint, emissive: tint, emissiveIntensity: 1.2, roughness: 0.4 });
  const rock = new THREE.MeshStandardMaterial({ color: '#3a2622', roughness: 0.9, flatShading: true });
  const segs = [];
  for (let i = 0; i < 4; i++) {
    const r = 0.3 - i * 0.05;
    const seg = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), glow); b.scale.set(1, 0.7, 1);
    const shell = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.92, 0), rock); shell.position.y = r * 0.25; shell.scale.set(1, 0.65, 1);
    seg.add(b, shell);
    seg.position.set(0, r * 0.7, -i * 0.3);
    g.add(seg); segs.push(seg);
  }
  for (const s of [-1, 1]) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 5), rock); st.position.set(s * 0.1, 0.42, 0.14); st.rotation.x = 0.4; g.add(st);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), glowMat('#fff0a0', 3)); eye.position.set(s * 0.1, 0.52, 0.18); g.add(eye);
  }
  g.position.z = 0.35;
  const wrap = new THREE.Group(); wrap.add(g);
  return { obj: wrap, segs, mats: [glow], glow };
}

const PROCS = { shroom: shroomModel, spider: spiderModel, wisp: wispModel, ghost: ghostModel, prism: prismModel, imp: impModel, magma: magmaModel };

export class EnemyModel {
  constructor(e, scene) {
    this.e = e;
    this.group = new THREE.Group();
    this.inner = new THREE.Group();
    this.group.add(this.inner);
    const def = e.def;
    this.mats = [];
    if (def.proc === 'bat') {
      const b = batModel(def.tint);
      this.proc = b; this.inner.add(b.obj); this.mats = b.mats;
      b.obj.scale.setScalar(e.r / 0.32 * 1.1);
    } else if (def.proc === 'slime') {
      const s = slimeModel(def.tint);
      this.proc = s; this.inner.add(s.obj); this.mats = s.mats;
      s.obj.scale.setScalar(e.r / 0.42);
    } else if (PROCS[def.proc]) {
      const s = PROCS[def.proc](def.tint);
      this.proc = s; this.inner.add(s.obj); this.mats = s.mats;
      s.obj.scale.setScalar(e.height / (def.height || 1));
    } else {
      const mat = mats.chars.clone();
      mat.color.set(def.tint || '#ffffff');
      this.mats = [mat];
      const c = character(def.model, mat);
      c.obj.scale.setScalar(e.height / c.size.y);
      this.c = c; this.actions = c.actions; this.current = null;
      this.inner.add(c.obj);
      play(this, 'idle');
      if (e.type === 'archer') hold(c.obj, 'weapon-bow');
      if (e.type === 'raider') hold(c.obj, 'weapon-shooter');
      if (def.right) hold(c.obj, def.right);
      if (def.left) hold(c.obj, def.left, 'left');
      const ORBS = { caster: '#c26bff', starknight: '#9f6bff', healer: '#7fffb0', seraph: '#ffe9a0' };
      if (ORBS[e.type]) {
        this.orb = new THREE.Mesh(new THREE.IcosahedronGeometry(e.boss ? 0.3 : 0.12, 1), glowMat(ORBS[e.type], 3));
        this.inner.add(this.orb);
      }
      // the part-two bosses wear a floating crown of crystal or gold
      if (e.boss && (e.type === 'queen' || e.type === 'sovereign')) {
        const col = e.type === 'queen' ? '#e0b8ff' : '#ffd76a';
        const crown = new THREE.Group();
        const gm = glowMat(col, 1.6);
        crown.add(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 6, 28).rotateX(Math.PI / 2), gm));
        for (let k = 0; k < 7; k++) {
          const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), gm);
          const a = (k / 7) * Math.PI * 2;
          sp.position.set(Math.sin(a) * 0.5, 0.16 + (k % 2) * 0.1, Math.cos(a) * 0.5); sp.scale.set(0.6, 1.8, 0.6);
          crown.add(sp);
        }
        crown.position.y = e.height + 0.15;
        this.crown = crown;
        this.group.add(crown);
      }
    }
    for (const m of this.mats) { m.emissive = m.emissive || new THREE.Color(); this.baseEmissive = this.baseEmissive || []; this.baseEmissive.push(m.emissive.clone()); }
    if (e.elite || e.boss) {
      const col = e.boss ? '#ff3b5c' : AFFIX_COLORS[e.affix?.[0]] || '#c86bff';
      this.aura = new THREE.Mesh(new THREE.RingGeometry(e.r * 1.05, e.r * 1.3, 40).rotateX(-Math.PI / 2), addMat(col, 0.7));
      this.aura.position.y = 0.05;
      this.group.add(this.aura);
      if (e.elite) {
        const crown = new THREE.Group();
        const gold = glowMat('#ffcf4a', 1.2);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 10, 1, true), gold);
        crown.add(band);
        for (let k = 0; k < 5; k++) {
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 4), gold);
          const a = (k / 5) * Math.PI * 2;
          sp.position.set(Math.sin(a) * 0.13, 0.07, Math.cos(a) * 0.13);
          crown.add(sp);
        }
        crown.position.y = e.height + 0.15;
        this.crown = crown;
        this.group.add(crown);
      }
    }
    // bubble while an elite's barrier holds
    if (e.barrierMax) {
      this.bubble = new THREE.Mesh(new THREE.SphereGeometry(Math.max(e.r * 1.5, e.height * 0.62), 20, 14), new THREE.MeshBasicMaterial({ color: '#7fb8ff', transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
      this.bubble.position.y = e.height * 0.5;
      this.group.add(this.bubble);
    }
    // ice block for frozen enemies
    this.ice = new THREE.Mesh(new THREE.BoxGeometry(e.r * 2.2, e.height * 0.9 + 0.2, e.r * 2.2), new THREE.MeshStandardMaterial({ color: '#bfefff', transparent: true, opacity: 0.55, roughness: 0.05, emissive: '#5ac8ff', emissiveIntensity: 0.4 }));
    this.ice.position.y = (e.height * 0.9 + 0.2) / 2 + (e.fly ? 0.5 : 0);
    this.ice.visible = false;
    this.group.add(this.ice);
    // hp bar (billboard)
    this.bar = new THREE.Group();
    const w = e.boss ? 0 : Math.max(0.7, e.r * 2.2);
    this.barW = w;
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.06, 0.13), new THREE.MeshBasicMaterial({ color: '#1a1424', transparent: true, opacity: 0.8, depthWrite: false, depthTest: false }));
    this.fill = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.08), new THREE.MeshBasicMaterial({ color: e.elite ? '#d17bff' : '#ff5a5a', depthWrite: false, depthTest: false, transparent: true }));
    this.lag = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.08), new THREE.MeshBasicMaterial({ color: '#fff', depthWrite: false, depthTest: false, transparent: true, opacity: 0.8 }));
    bg.renderOrder = 20; this.lag.renderOrder = 21; this.fill.renderOrder = 22;
    this.bar.add(bg, this.lag, this.fill);
    this.bar.position.y = e.height + (e.fly ? 0.9 : 0.35) + (e.elite ? 0.2 : 0);
    this.bar.visible = false;
    this.lagV = 1;
    if (!e.boss) this.group.add(this.bar);
    // spawn ring
    this.spawnRing = new THREE.Mesh(new THREE.RingGeometry(0.2, e.r * 1.6, 32).rotateX(-Math.PI / 2), addMat('#b07bff', 0.8));
    this.spawnRing.position.y = 0.05;
    this.group.add(this.spawnRing);
    this.t = Math.random() * 10;
    this.dying = 0;
    scene.add(this.group);
  }

  update(dt, camera) {
    const e = this.e;
    this.t += dt;
    this.group.position.set(e.x, 0, e.z);
    // appearing
    if (e.spawnT > 0) {
      const k = 1 - Math.min(1, e.spawnT / 0.6);
      this.inner.scale.setScalar(Math.max(0.01, k));
      this.inner.position.y = (k - 1) * 0.6;
      this.spawnRing.visible = true;
      this.spawnRing.rotation.y += dt * 3;
      this.spawnRing.material.opacity = 0.8 * (1 - k * 0.5);
      return;
    }
    this.spawnRing.visible = false;
    this.inner.scale.setScalar(1);
    const frozen = e.freezeT > 0;
    this.ice.visible = frozen;
    // flash white when hit, blue while slowed, red-hot when burning
    const f = e.flash;
    this.mats.forEach((m, i) => {
      const b = this.baseEmissive[i];
      const fl = f * (e.boss ? 0.35 : 0.7);
      m.emissive.setRGB(b.r + fl, b.g + fl + (e.slowT > 0 ? 0.12 : 0), b.b + fl + (e.slowT > 0 ? 0.3 : 0));
      if (e.boss && e.phase === 2) { m.emissive.r += 0.12; m.emissive.b += 0.3; }
      if (e.boss && e.phase === 3) { m.emissive.r += 0.4; m.emissive.g += 0.25; }
    });
    let y = 0;
    const pk = e.def.proc;
    if (this.proc && pk === 'shroom') {
      const puff = e.castAnim > 0 ? Math.sin((1 - e.castAnim / 0.5) * Math.PI) : 0;
      const k = e.height / e.def.height;
      this.proc.obj.scale.set(k * (1 + puff * 0.25), k * (1 - puff * 0.2 + Math.sin(this.t * 5) * 0.03), k * (1 + puff * 0.25));
      turn(this.inner, e.face, dt, 6);
    } else if (this.proc && pk === 'spider') {
      const run = e.moving && !frozen ? 1 : 0.15;
      for (const L of this.proc.legs) L.pivot.rotation.x = Math.sin(this.t * 22 + L.i * 1.6 + (L.s > 0 ? 0 : Math.PI)) * 0.45 * run;
      y = Math.abs(Math.sin(this.t * 22)) * 0.03 * run;
      turn(this.inner, e.face, dt, 14);
    } else if (this.proc && pk === 'wisp') {
      const fuse = e.state === 'fuse';
      y = 0.7 + Math.sin(this.t * 5) * 0.1;
      const k = (e.height / e.def.height) * (fuse ? 1 + (1 - e.t / 0.8) * 0.6 : 1);
      this.proc.obj.scale.setScalar(k * (1 + Math.sin(this.t * 30) * (fuse ? 0.12 : 0.04)));
      this.proc.shell.material.emissiveIntensity = fuse && Math.sin(this.t * 40) > 0 ? 5 : 2;
      this.proc.shell.rotation.y += dt * 4;
      turn(this.inner, e.face, dt, 10);
    } else if (this.proc && pk === 'ghost') {
      let a = 0.8;
      if (e.state === 'fade') a = 0.8 * Math.max(0, e.t / 0.45);
      else if (e.state === 'hidden') a = 0;
      else if (e.state === 'appear') a = 0.8 * (1 - Math.max(0, e.t / 0.45));
      for (const m of this.proc.fadeMats) m.opacity = m === this.proc.fadeMats[0] ? a : Math.min(1, a * 1.25);
      this.group.visible = a > 0.02;
      y = 0.35 + Math.sin(this.t * 2.5) * 0.12;
      this.inner.rotation.z = Math.sin(this.t * 2) * 0.08;
      turn(this.inner, e.face, dt, 6);
    } else if (this.proc && pk === 'prism') {
      const aim = e.state === 'aim';
      y = 0.6 + Math.sin(this.t * 2.2) * 0.12;
      this.proc.gem.rotation.y += dt * (aim ? 6 : 1.2);
      this.proc.ring.rotation.z += dt * (aim ? 5 : 1.5);
      this.proc.bits.rotation.y -= dt * (aim ? 4 : 1);
      this.proc.core.scale.setScalar(aim ? 1.4 + Math.sin(this.t * 30) * 0.3 : 1);
      this.proc.mats[0].emissiveIntensity = aim ? 1.4 : 0.6;
      turn(this.inner, e.face, dt, 4);
    } else if (this.proc && pk === 'imp') {
      y = 0.8 + Math.sin(this.t * 5) * 0.12;
      const flap = frozen ? 0 : Math.sin(this.t * 24) * 0.8;
      for (const { w, s } of this.proc.wings) w.rotation.y = s * flap * 0.8;
      this.proc.flame.scale.setScalar(1 + Math.sin(this.t * 20) * 0.15);
      this.inner.rotation.z = Math.sin(this.t * 3) * 0.15;
      turn(this.inner, e.face, dt, 10);
    } else if (this.proc && pk === 'magma') {
      const run = e.moving && !frozen ? 1 : 0.3;
      this.proc.segs.forEach((sg, i) => { sg.scale.y = 1 + Math.sin(this.t * 6 * run - i * 0.9) * 0.12; sg.position.x = Math.sin(this.t * 3 - i * 0.8) * 0.04; });
      this.proc.glow.emissiveIntensity = 1 + Math.sin(this.t * 4) * 0.3;
      turn(this.inner, e.face, dt, 5);
    } else if (this.proc && pk === 'bat') {
      y = 0.75 + Math.sin(this.t * 4) * 0.08;
      const flap = frozen ? 0 : Math.sin(this.t * (e.burst > 0 ? 34 : 20)) * 0.7;
      for (const { w, s } of this.proc.wings) w.rotation.z = s * flap;
      turn(this.inner, e.face, dt, 10);
    } else if (this.proc) {
      // slime: hop with squash and stretch
      const hopK = e.hop > 0 ? Math.sin((1 - e.hop / 0.38) * Math.PI) : 0;
      y = hopK * 0.55;
      const sq = e.hop > 0 ? 1 + hopK * 0.18 : 1 - Math.max(0, Math.sin(this.t * 6)) * 0.06;
      this.proc.obj.scale.set((e.r / 0.42) / Math.sqrt(sq), (e.r / 0.42) * sq, (e.r / 0.42) / Math.sqrt(sq));
      this.proc.star.rotation.y += dt * 2;
      turn(this.inner, e.face, dt, 8);
    } else {
      const ai = e.def.ai;
      if (e.boss) {
        if (e.pattern === 'slam' && e.jump) y = Math.sin(e.jump * Math.PI) * 3.2;
        const charging = e.charging || (e.state === 'pattern' && e.pattern === 'charge' && e.state2 === 'go');
        const winding = e.state === 'pattern' && e.pattern === 'charge' && e.state2 === 'wind';
        if (charging) play(this, 'sprint', { speed: 1.8 });
        else if (winding || e.castAnim > 0 || e.throwAnim > 0 || e.swing > 0) {
          if (this.current !== 'attack-melee-right') play(this, 'attack-melee-right', { once: true, fade: 0.08, speed: 1.4 });
        } else if (e.moving) play(this, 'walk', { speed: 1.1 });
        else if (!(this.current === 'attack-melee-right' && this.actions[this.current].isRunning())) play(this, 'idle');
        if (e.swing) e.swing = Math.max(0, e.swing - dt);
        this.inner.rotation.x = charging ? 0.25 : 0;
      } else if (e.state === 'charge') play(this, 'sprint', { speed: 2 });
      else if (e.state === 'wind') play(this, 'idle', { speed: 3 });
      else if (e.state === 'stun') play(this, 'idle', { speed: 0.3 });
      else if (ai === 'shooter' && e.state === 'aim') play(this, 'holding-both-shoot', { once: true, speed: 1.2, fade: 0.08 });
      else if (e.throwAnim > 0 || e.castAnim > 0) { if (this.current !== 'attack-melee-right') play(this, 'attack-melee-right', { once: true, fade: 0.06, speed: 1.6 }); }
      else if (e.moving) play(this, 'walk', { speed: Math.max(0.6, e.speed * 0.55) });
      else if (!(this.actions[this.current]?.isRunning() && this.current === 'attack-melee-right')) play(this, 'idle');
      if (ai === 'turret') this.inner.position.y = 0;
      this.c.mixer.timeScale = frozen ? 0 : e.slowT > 0 ? 0.6 : 1;
      this.c.mixer.update(dt);
      turn(this.inner, e.face, dt, e.state === 'charge' ? 20 : 10);
      if (e.state === 'wind') this.inner.position.x = Math.sin(this.t * 60) * 0.03; else this.inner.position.x = 0;
      if (e.state === 'stun') this.inner.rotation.z = Math.sin(this.t * 8) * 0.12; else this.inner.rotation.z = 0;
    }
    this.inner.position.y = y;
    if (this.orb) {
      this.orb.position.set(Math.sin(this.t * 2) * 0.35 * (e.boss ? 2.4 : 1), e.height * 0.85 + Math.sin(this.t * 3) * 0.08, Math.cos(this.t * 2) * 0.35 * (e.boss ? 2.4 : 1));
      this.orb.scale.setScalar(1 + (e.castAnim || 0));
    }
    if (this.aura) { this.aura.rotation.y += dt * 1.5; this.aura.material.opacity = 0.5 + Math.sin(this.t * 4) * 0.2; }
    if (this.bubble) { this.bubble.visible = e.barrier > 0; this.bubble.material.opacity = 0.12 + (e.barrier / e.barrierMax) * 0.18 + Math.sin(this.t * 4) * 0.03; }
    if (this.crown) { this.crown.position.y = e.height + 0.15 + y + Math.sin(this.t * 3) * 0.04; this.crown.rotation.y += dt; }
    // hp bar
    const hp = Math.max(0, e.hp / e.maxHp);
    if (!e.boss) {
      this.bar.visible = hp < 1 || e.elite;
      this.bar.quaternion.copy(camera.quaternion);
      this.bar.position.y = e.height + (e.fly ? 0.95 : 0.35) + (e.elite ? 0.3 : 0) + (['slime', 'ghost'].includes(e.def.proc) ? y : 0);
      this.fill.scale.x = Math.max(0.001, hp);
      this.fill.position.x = -this.barW * (1 - hp) / 2;
      this.lagV += (hp - this.lagV) * Math.min(1, dt * (this.lagV > hp ? 3 : 20));
      this.lag.scale.x = Math.max(0.001, this.lagV);
      this.lag.position.x = -this.barW * (1 - this.lagV) / 2;
    }
  }

  // start the death animation; returns how long to keep the body
  die() {
    this.bar.visible = false;
    this.ice.visible = false;
    if (this.aura) this.aura.visible = false;
    if (this.bubble) this.bubble.visible = false;
    if (this.crown) this.crown.visible = false;
    for (const m of this.mats) m.emissive.setRGB(0, 0, 0);
    if (this.c) { this.current = null; play(this, 'die', { once: true, fade: 0.05, speed: 1.6 }); return this.e.boss ? 2.5 : 0.9; }
    return 0;
  }

  dyingUpdate(dt) {
    this.dying += dt;
    if (this.c) this.c.mixer.update(dt);
    const k = this.dying;
    if (k > 0.5) this.group.position.y = -(k - 0.5) * 0.8;
  }

  dispose(scene) {
    scene.remove(this.group);
    for (const m of this.mats) m.dispose();
  }
}
