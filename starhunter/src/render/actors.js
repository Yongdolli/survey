// 3D models for the hero, enemies and bosses, with their animations.
import * as THREE from 'three';
import { DOT } from './fx.js';
import { AFFIXES } from '../game/data.js';
import { chibi } from './chibi.js';
import { Creature } from './creatures.js';
import { CustomModel, hasCustom } from './custom.js';

const AFFIX_COLORS = Object.fromEntries(Object.entries(AFFIXES).map(([k, v]) => [k, v.color]));

export const glowMat = (color, intensity = 2.2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
const addMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });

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
    this.c = makeFigure(hero.id);
    this.height = 1.4;
    this.c.obj.scale.setScalar(this.height);
    this.body = new THREE.Group();
    this.body.add(this.c.obj);
    this.group.add(this.body);
    this.throwT = 0; this.cheering = false;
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
    if (this.dead) { this.c.animate(dt, 'die'); return; }
    const dashing = p.dashT > 0;
    let mode = 'idle', k = 0;
    if (p.shootAnim > (this.lastShoot || 0) + 1e-4) this.throwT = 0;
    this.lastShoot = p.shootAnim;
    this.throwT += dt;
    if (this.cheering) mode = 'cheer';
    else if (dashing) mode = 'dash';
    else if (p.moving) mode = 'run';
    else if (p.shootAnim > 0) { mode = 'shoot'; k = Math.min(1, this.throwT * 5); }
    this.c.animate(dt, mode, { k, hurt: p.hurtT > 0 });
    turn(this.body, p.face, dt, dashing ? 30 : 14);
    this.pointer.rotation.y = this.body.rotation.y;
    // blink while invulnerable after a hit
    this.body.visible = !(p.blinkT > 0 && !dashing && Math.floor(this.t * 16) % 2 === 0);
    const hurt = p.hurtT > 0 ? p.hurtT / 0.3 : 0;
    for (const m of this.c.mats) m.emissive.setRGB(hurt * 0.9, hurt * 0.06, hurt * 0.06);
    this.ring.rotation.y += dt;
    const fr = p.focusReady ? 1 : 0;
    this.focusRing.material.opacity += (fr * 0.9 - this.focusRing.material.opacity) * Math.min(1, dt * 20);
    this.focusRing.scale.setScalar(1 + Math.sin(this.t * 20) * 0.06);
    this.shield.visible = p.shieldUp;
    this.shield.material.opacity = 0.14 + Math.sin(this.t * 3) * 0.05;
    if (this.orb) {
      const a = this.body.rotation.y + 0.9;
      this.orb.position.set(Math.sin(a) * 0.38, 1.05 + Math.sin(this.t * 3) * 0.06, Math.cos(a) * 0.38);
      this.orb.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.body.rotation.y);
      this.orb.scale.setScalar(1 + p.shootAnim * 2);
    }
  }

  die() {
    this.dead = true;
    this.body.visible = true;
    this.ring.visible = this.focusRing.visible = this.shield.visible = this.pointer.visible = false;
  }

  cheer() { this.cheering = true; this.body.rotation.y = 0; }
}

// ---------------------------------------------------------------- enemies
// which model each monster and boss uses; the rest are chibi characters of the same name
const CREATURES = {
  bat: ['bat'], slime: ['slime', { color: '#4fe0ae' }], slimelet: ['slime', { color: '#7af0c8' }], shroom: ['shroom'], spider: ['spider'],
  wisp: ['wisp'], ghost: ['ghost'], prism: ['prism'], imp: ['imp'], magma: ['magma'], turret: ['turret'],
  golemite: ['golem', { palette: 'golemite' }], golem: ['golem', { palette: 'golem' }], titan: ['golem', { palette: 'titan' }],
};
export function makeFigure(type) {
  if (hasCustom(type)) return new CustomModel(type);
  const c = CREATURES[type];
  return c ? new Creature(...c) : chibi(type);
}

export class EnemyModel {
  constructor(e, scene) {
    this.e = e;
    this.group = new THREE.Group();
    this.inner = new THREE.Group();
    this.group.add(this.inner);
    const figure = makeFigure(e.type);
    this.figure = figure;
    this.mats = figure.mats;
    this.creature = figure instanceof Creature;
    let scale = e.height * 1.05;
    if (this.creature) {
      const k = figure.kind;
      if (k === 'bat') scale = e.r / 0.32 * 1.2;
      else if (k === 'slime') scale = e.r / 0.42;
      else if (k === 'golem') scale = e.height / 1.08;
      else scale = e.height / (e.def.height || 1);
    }
    figure.base = scale;
    figure.obj.scale.setScalar(scale);
    this.inner.add(figure.obj);
    this.baseEmissive = this.mats.map((m) => m.emissive.clone());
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
    const figure = this.figure;
    // flash white when hit, blue while slowed, red-hot when burning
    const f = e.flash;
    this.mats.forEach((m, i) => {
      const b = this.baseEmissive[i];
      const fl = f * (e.boss ? 0.3 : 0.65);
      m.emissive.setRGB(b.r + fl, b.g + fl + (e.slowT > 0 ? 0.12 : 0), b.b + fl + (e.slowT > 0 ? 0.3 : 0));
      if (e.boss && e.phase === 2) { m.emissive.r += 0.12; m.emissive.b += 0.3; }
      if (e.boss && e.phase === 3) { m.emissive.r += 0.4; m.emissive.g += 0.25; }
    });
    const ai = e.def.ai;
    let mode = 'idle', k = 0, y = 0;
    const charging = e.boss ? e.charging || (e.state === 'pattern' && e.pattern === 'charge' && e.state2 === 'go') : e.state === 'charge';
    const winding = e.boss ? e.state === 'pattern' && e.pattern === 'charge' && e.state2 === 'wind' : e.state === 'wind';
    const attacking = e.throwAnim > 0 || e.castAnim > 0 || e.swing > 0;
    if (attacking && !this.attacking) this.swingT = 0;
    this.attacking = attacking;
    if (this.swingT !== undefined) this.swingT += dt;
    if (e.boss && e.pattern === 'slam' && e.jump) y = Math.sin(e.jump * Math.PI) * 3.2;
    if (e.state === 'stun') mode = 'stun';
    else if (charging) mode = 'charge';
    else if (winding) mode = 'wind';
    else if (ai === 'shooter' && e.state === 'aim') { mode = 'shoot'; k = 0; }
    else if (attacking) {
      k = Math.min(1, this.swingT * 2.6);
      mode = e.castAnim > 0 && !(e.swing > 0) ? 'cast' : ai === 'shooter' || ai === 'sniper' || ai === 'bomber' ? 'shoot' : 'swing';
    } else if (e.moving) mode = 'run';
    if (e.swing) e.swing = Math.max(0, e.swing - dt);
    const tdt = frozen ? 0 : e.slowT > 0 ? dt * 0.6 : dt;
    if (this.creature) {
      y += figure.animate(tdt, this.t, { e, frozen, mode, k });
      if (figure.hidden !== undefined) this.group.visible = !figure.hidden;
    } else {
      figure.animate(tdt, mode, { k, speed: Math.min(1.4, Math.max(0.6, e.speed * 0.5)), hurt: e.flash > 0.4 });
    }
    turn(this.inner, e.face, dt, charging ? 20 : this.creature ? figure.turnRate : 10);
    this.inner.position.x = winding ? Math.sin(this.t * 60) * 0.03 : 0;
    this.inner.position.y = y;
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
    if (!this.creature || this.figure.kind === 'golem') return this.e.boss ? 2.5 : 0.9;
    return 0;
  }

  dyingUpdate(dt) {
    this.dying += dt;
    if (!this.creature) this.figure.animate(dt, 'die');
    else this.inner.rotation.x = -Math.min(1.45, this.dying * 4);
    const k = this.dying;
    if (k > 0.55) this.group.position.y = -(k - 0.55) * 0.9;
  }

  dispose(scene) {
    scene.remove(this.group);
    for (const m of this.mats) m.dispose();
    this.figure.faceMat?.dispose();
  }
}
