// A small pool of particles: drips, steam, sparkles, splashes, snow confetti.
import * as THREE from 'three';

const KINDS = {
  drip: { color: '#8fd4ff', size: 0.05, life: 0.6, grav: -6, spread: 0.3, up: 0.2, grow: 0 },
  steam: { color: '#ffffff', size: 0.09, life: 0.9, grav: 0.8, spread: 0.15, up: 0.6, grow: 1.6, fade: 0.6 },
  sparkle: { color: '#c8f0ff', size: 0.07, life: 0.8, grav: -2, spread: 2.2, up: 2.4, grow: -0.5 },
  splash: { color: '#5cc6ff', size: 0.08, life: 0.9, grav: -9, spread: 1.6, up: 3.6, grow: 0 },
  ice: { color: '#e6f8ff', size: 0.06, life: 0.5, grav: -3, spread: 0.9, up: 1.2, grow: 0 },
  confetti: { color: '#ffffff', size: 0.07, life: 2.2, grav: -1.2, spread: 2.6, up: 4.2, grow: 0 },
  dust: { color: '#d9c39a', size: 0.08, life: 0.6, grav: 0.4, spread: 0.8, up: 0.4, grow: 1 },
};
const PALETTE = ['#ffffff', '#bfe9ff', '#ffd84a', '#ff8fa3', '#9be37a'];

export class Particles {
  constructor(scene) {
    this.scene = scene;
    this.geo = new THREE.SphereGeometry(1, 8, 6);
    this.pool = [];
    this.live = [];
  }

  spawn(kind, x, y, z) {
    const k = KINDS[kind];
    let p = this.pool.pop();
    if (!p) {
      const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      p = { m };
    }
    if (this.live.length > 260) return;
    const color = kind === 'confetti' ? PALETTE[Math.floor(Math.random() * PALETTE.length)] : k.color;
    p.m.material.color.set(color);
    p.m.material.opacity = k.fade ?? 0.95;
    p.k = k; p.age = 0;
    p.m.position.set(x, y, z);
    const a = Math.random() * Math.PI * 2, r = Math.random() * k.spread;
    p.v = new THREE.Vector3(Math.cos(a) * r, k.up * (0.6 + Math.random() * 0.6), Math.sin(a) * r);
    p.m.scale.setScalar(k.size);
    this.scene.add(p.m);
    this.live.push(p);
  }

  burst(kind, x, z, n = 18, y = 0.4) {
    for (let i = 0; i < n; i++) this.spawn(kind, x, y, z);
  }

  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.age += dt;
      const t = p.age / p.k.life;
      if (t >= 1) {
        this.scene.remove(p.m);
        this.live.splice(i, 1);
        this.pool.push(p);
        continue;
      }
      p.v.y += p.k.grav * dt;
      p.m.position.addScaledVector(p.v, dt);
      if (p.m.position.y < 0.02 && p.k.grav < 0) { p.m.position.y = 0.02; p.v.multiplyScalar(0.3); }
      p.m.scale.setScalar(Math.max(0.005, p.k.size * (1 + p.k.grow * t)));
      p.m.material.opacity = (p.k.fade ?? 0.95) * (1 - t * t);
    }
  }

  clear() {
    for (const p of this.live) { this.scene.remove(p.m); this.pool.push(p); }
    this.live.length = 0;
  }
}
