// Particles, rings, lightning and other short-lived effects.
import * as THREE from 'three';

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export const DOT = dotTexture();

const add = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.sprites = [];
    this.free = [];
    this.items = []; // rings, flashes, bolts: { obj, t, life, update }
    this.chunkGeo = new THREE.BoxGeometry(1, 1, 1);
    this.ringGeo = new THREE.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2);
    this.discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  }

  sprite(color, x, y, z, { vx = 0, vy = 0, vz = 0, size = 0.3, life = 0.6, grav = 0, grow = 0, drag = 0, add: additive = true } = {}) {
    let s = this.free.pop();
    if (!s) {
      s = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, transparent: true, depthWrite: false }));
      s.userData = {};
    }
    s.material.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    s.material.color.set(color);
    s.material.opacity = 1;
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    Object.assign(s.userData, { vx, vy, vz, size, life, t: 0, grav, grow, drag });
    this.scene.add(s);
    this.sprites.push(s);
    return s;
  }

  burst(color, x, y, z, n = 12, { speed = 4, size = 0.25, life = 0.5, up = 2, grav = -6, add: a = true } = {}) {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, sp = speed * (0.4 + Math.random() * 0.8);
      this.sprite(color, x, y, z, { vx: Math.cos(ang) * sp, vz: Math.sin(ang) * sp, vy: up * (0.5 + Math.random()), size: size * (0.6 + Math.random() * 0.8), life: life * (0.6 + Math.random() * 0.8), grav, drag: 2, add: a });
    }
  }

  // solid little cubes that bounce on the floor (for deaths and broken pots)
  chunks(color, x, y, z, n = 8, size = 0.12) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
    for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(this.chunkGeo, m);
      c.scale.setScalar(size * (0.6 + Math.random() * 0.8));
      c.position.set(x, y, z);
      c.castShadow = true;
      const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 3;
      const v = new THREE.Vector3(Math.cos(a) * sp, 3 + Math.random() * 3, Math.sin(a) * sp);
      const spin = new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10);
      this.scene.add(c);
      this.items.push({ obj: c, t: 0, life: 1.1 + Math.random() * 0.4, update: (it, dt) => {
        v.y -= 16 * dt;
        c.position.addScaledVector(v, dt);
        if (c.position.y < c.scale.y / 2) { c.position.y = c.scale.y / 2; v.y = Math.abs(v.y) * 0.35; v.x *= 0.6; v.z *= 0.6; }
        c.rotation.x += spin.x * dt; c.rotation.y += spin.y * dt;
        if (it.t > it.life - 0.3) c.scale.multiplyScalar(0.85);
      }, dispose: () => m.dispose() });
    }
  }

  ring(color, x, z, r0, r1, life = 0.45, y = 0.06, opacity = 0.9) {
    const m = add(color, opacity);
    const ring = new THREE.Mesh(this.ringGeo, m);
    ring.position.set(x, y, z);
    this.scene.add(ring);
    this.items.push({ obj: ring, t: 0, life, update: (it) => {
      const k = it.t / it.life, e = 1 - Math.pow(1 - k, 3);
      ring.scale.setScalar(r0 + (r1 - r0) * e);
      m.opacity = opacity * (1 - k);
    }, dispose: () => m.dispose() });
  }

  flash(color, x, z, r, life = 0.25, y = 0.08) {
    const m = add(color, 0.8);
    const d = new THREE.Mesh(this.discGeo, m);
    d.position.set(x, y, z); d.scale.setScalar(r);
    this.scene.add(d);
    this.items.push({ obj: d, t: 0, life, update: (it) => { m.opacity = 0.8 * (1 - it.t / it.life); }, dispose: () => m.dispose() });
  }

  // a light pillar (level up, revive)
  pillar(color, x, z, life = 1.1, r = 0.7) {
    const m = add(color, 0.7);
    m.side = THREE.DoubleSide;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 6, 24, 1, true), m);
    c.position.set(x, 3, z);
    this.scene.add(c);
    this.items.push({ obj: c, t: 0, life, follow: true, update: (it) => {
      const k = it.t / it.life;
      c.scale.set(1 - k * 0.6, 1, 1 - k * 0.6);
      m.opacity = 0.7 * (1 - k);
    }, dispose: () => { m.dispose(); c.geometry.dispose(); } });
    return c;
  }

  // jagged lightning through a list of [x,z] points
  bolt(pts, color = '#ffe14a', y = 0.7) {
    const path = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const n = 5;
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const j = k === 0 ? 0 : 0.28;
        path.push(new THREE.Vector3(ax + (bx - ax) * t + (Math.random() - 0.5) * j, y + (Math.random() - 0.5) * j, az + (bz - az) * t + (Math.random() - 0.5) * j));
      }
    }
    const last = pts[pts.length - 1];
    path.push(new THREE.Vector3(last[0], y, last[1]));
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path, false, 'catmullrom', 0.1), path.length * 3, 0.045, 5, false);
    const m = add(color, 1);
    const tube = new THREE.Mesh(geo, m);
    this.scene.add(tube);
    this.items.push({ obj: tube, t: 0, life: 0.22, update: (it) => { m.opacity = 1 - it.t / it.life; }, dispose: () => { geo.dispose(); m.dispose(); } });
    for (const p of pts) this.burst(color, p[0], y, p[1], 4, { speed: 2, size: 0.25, life: 0.25, up: 1, grav: 0 });
  }

  // a ghost copy of an object that fades (dash afterimage)
  ghost(source, color = '#9fe8ff', life = 0.35) {
    const g = source.clone(true);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
    g.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = false; } });
    g.position.copy(source.getWorldPosition(new THREE.Vector3()));
    g.quaternion.copy(source.getWorldQuaternion(new THREE.Quaternion()));
    g.scale.copy(source.getWorldScale(new THREE.Vector3()));
    this.scene.add(g);
    this.items.push({ obj: g, t: 0, life, update: (it) => { m.opacity = 0.45 * (1 - it.t / it.life); }, dispose: () => m.dispose() });
  }

  update(dt) {
    for (let i = this.sprites.length - 1; i >= 0; i--) {
      const s = this.sprites[i], u = s.userData;
      u.t += dt;
      if (u.t >= u.life) { this.scene.remove(s); this.sprites.splice(i, 1); this.free.push(s); continue; }
      u.vy += u.grav * dt;
      const dr = Math.exp(-u.drag * dt);
      u.vx *= dr; u.vz *= dr;
      s.position.x += u.vx * dt; s.position.y += u.vy * dt; s.position.z += u.vz * dt;
      if (s.position.y < 0.05) { s.position.y = 0.05; u.vy = 0; }
      const k = u.t / u.life;
      s.scale.setScalar(Math.max(0.01, u.size * (1 + u.grow * k)));
      s.material.opacity = 1 - k * k;
    }
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      if (it.t >= it.life) { this.scene.remove(it.obj); it.dispose?.(); this.items.splice(i, 1); continue; }
      it.update(it, dt);
    }
  }

  clear() {
    for (const s of this.sprites) { this.scene.remove(s); this.free.push(s); }
    this.sprites.length = 0;
    for (const it of this.items) { this.scene.remove(it.obj); it.dispose?.(); }
    this.items.length = 0;
  }
}
