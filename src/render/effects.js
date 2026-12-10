// Visual effects: particles, rings, lightning, projectile meshes, floating text.
import * as THREE from 'three';

class Particles {
  constructor(scene, capacity, additive) {
    this.cap = capacity;
    this.n = 0;
    this.pos = new Float32Array(capacity * 3);
    this.vel = new Float32Array(capacity * 3);
    this.col = new Float32Array(capacity * 4);
    this.size = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.grav = new Float32Array(capacity);
    this.drag = new Float32Array(capacity);
    this.grow = new Float32Array(capacity);
    this.baseSize = new Float32Array(capacity);
    this.baseAlpha = new Float32Array(capacity);
    const geo = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.aPos);
    geo.setAttribute('pcolor', this.aCol);
    geo.setAttribute('psize', this.aSize);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { scale: { value: 600 } },
      vertexShader: `attribute vec4 pcolor; attribute float psize; uniform float scale; varying vec4 vColor;
        void main(){ vColor = pcolor; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = psize * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vColor; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.15, d); if (a <= 0.0) discard; gl_FragColor = vec4(vColor.rgb, vColor.a * a); }`,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 5 : 4;
    scene.add(this.points);
  }

  spawn(o) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    this.pos.set([o.x, o.y, o.z], i * 3);
    this.vel.set([o.vx || 0, o.vy || 0, o.vz || 0], i * 3);
    this.col.set([o.r, o.g, o.b, o.a ?? 1], i * 4);
    this.baseAlpha[i] = o.a ?? 1;
    this.baseSize[i] = o.size;
    this.size[i] = o.size;
    this.life[i] = this.maxLife[i] = o.life;
    this.grav[i] = o.gravity || 0;
    this.drag[i] = o.drag || 0;
    this.grow[i] = o.grow || 0;
  }

  update(dt) {
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.kill(i); continue; }
      const k = Math.max(0, 1 - this.drag[i] * dt);
      const v = i * 3;
      this.vel[v] *= k; this.vel[v + 1] = this.vel[v + 1] * k - this.grav[i] * dt; this.vel[v + 2] *= k;
      this.pos[v] += this.vel[v] * dt; this.pos[v + 1] += this.vel[v + 1] * dt; this.pos[v + 2] += this.vel[v + 2] * dt;
      const t = this.life[i] / this.maxLife[i];
      this.col[i * 4 + 3] = this.baseAlpha[i] * Math.min(1, t * 2.5);
      this.size[i] = this.baseSize[i] * (1 + this.grow[i] * (1 - t));
      i++;
    }
    this.aPos.needsUpdate = this.aCol.needsUpdate = this.aSize.needsUpdate = true;
    this.points.geometry.setDrawRange(0, this.n);
  }

  kill(i) {
    const j = --this.n;
    if (i === j) return;
    this.pos.copyWithin(i * 3, j * 3, j * 3 + 3);
    this.vel.copyWithin(i * 3, j * 3, j * 3 + 3);
    this.col.copyWithin(i * 4, j * 4, j * 4 + 4);
    for (const a of [this.size, this.life, this.maxLife, this.grav, this.drag, this.grow, this.baseSize, this.baseAlpha]) a[i] = a[j];
  }
}

const C = (hex, k = 1) => { const c = new THREE.Color(hex); return { r: c.r * k, g: c.g * k, b: c.b * k }; };

export function createEffects(scene, camera, renderer, overlay) {
  const glowP = new Particles(scene, 4000, true);
  const softP = new Particles(scene, 2500, false);
  const rand = (a = 1) => (Math.random() - 0.5) * 2 * a;

  function burst(sys, p, n, o) {
    for (let i = 0; i < n; i++) {
      const sp = o.speed * (0.4 + Math.random() * 0.6);
      const th = Math.random() * Math.PI * 2;
      const up = o.up ?? 0.6;
      const col = Math.random() < 0.5 || !o.color2 ? o.color : o.color2;
      sys.spawn({
        x: p.x + rand(o.spread || 0), y: p.y + rand((o.spread || 0) * 0.5), z: p.z + rand(o.spread || 0),
        vx: Math.cos(th) * sp, vy: (Math.random() * up + (o.upBias || 0)) * sp, vz: Math.sin(th) * sp,
        ...col, a: o.alpha ?? 1, size: o.size * (0.6 + Math.random() * 0.8),
        life: o.life * (0.6 + Math.random() * 0.6), gravity: o.gravity ?? 0, drag: o.drag ?? 2, grow: o.grow || 0,
      });
    }
  }

  // ---- Rings (shockwaves, frost pulses, warnings) ----
  const rings = [];
  const ringGeo = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2);
  function ring(p, radius, color, life = 0.5, opts = {}) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(p.x, (p.y || 0) + 0.12, p.z);
    m.renderOrder = 6;
    scene.add(m);
    rings.push({ m, radius, life, max: life, from: opts.from ?? 0.2, hold: opts.hold });
    return m;
  }

  // ---- Lightning (instanced thin boxes) ----
  const boltCap = 600;
  const bolts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.4, 4.2), toneMapped: true }), boltCap);
  bolts.frustumCulled = false;
  bolts.count = 0;
  scene.add(bolts);
  const segs = [];
  const tmpM = new THREE.Matrix4(), tq = new THREE.Quaternion(), tv = new THREE.Vector3(), ts = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
  function lightning(points, opts = {}) {
    const life = opts.life ?? 0.2, sparks = opts.sparks ?? true;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      const steps = opts.steps ?? 7;
      let prev = new THREE.Vector3(a.x, a.y, a.z);
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const jit = s === steps ? 0 : (opts.jitter ?? 0.45);
        const cur = new THREE.Vector3(a.x + (b.x - a.x) * t + rand(jit), a.y + (b.y - a.y) * t + rand(jit), a.z + (b.z - a.z) * t + rand(jit));
        segs.push({ a: prev, b: cur, life, max: life, w: opts.width ?? 0.09 });
        prev = cur;
      }
      if (sparks) glowSpark(b, '#e7a6ff', 10);
    }
  }
  function glowSpark(p, color, n = 8, speed = 4) {
    burst(glowP, p, n, { color: C(color, 2), speed, size: 0.25, life: 0.35, up: 1, upBias: -0.3 });
  }

  // ---- Projectile meshes ----
  const projMeshes = new Map();
  const arrowGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.8, 4).rotateX(Math.PI / 2);
  const arrowMat = new THREE.MeshStandardMaterial({ color: '#5a3b22', emissive: '#ffcf7a', emissiveIntensity: 0.4 });
  const shellGeo = new THREE.SphereGeometry(0.22, 8, 6);
  const shellMat = new THREE.MeshStandardMaterial({ color: '#2b2b30', metalness: 0.5, roughness: 0.4, emissive: '#ff7b2b', emissiveIntensity: 0.3 });
  function addProjectile(p) {
    const m = new THREE.Mesh(p.kind === 'arrow' ? arrowGeo : shellGeo, p.kind === 'arrow' ? arrowMat : shellMat);
    m.castShadow = true;
    m.position.set(p.pos.x, p.pos.y, p.pos.z);
    scene.add(m);
    projMeshes.set(p.id, { m, p, last: m.position.clone() });
  }
  function syncProjectiles(list) {
    const alive = new Set(list.map((p) => p.id));
    for (const [id, o] of projMeshes) {
      if (!alive.has(id)) { scene.remove(o.m); projMeshes.delete(id); }
    }
    for (const p of list) {
      const o = projMeshes.get(p.id);
      if (!o) continue;
      o.last.copy(o.m.position);
      o.m.position.set(p.pos.x, p.pos.y, p.pos.z);
      tv.subVectors(o.m.position, o.last);
      if (tv.lengthSq() > 1e-6) o.m.quaternion.setFromUnitVectors(up, tv.normalize());
      if (p.kind === 'shell' && Math.random() < 0.7) {
        softP.spawn({ x: p.pos.x, y: p.pos.y, z: p.pos.z, vx: rand(0.3), vy: 0.4, vz: rand(0.3), ...C('#d9d4cc'), a: 0.5, size: 0.35, life: 0.5, drag: 1, grow: 1.5 });
      } else if (p.kind === 'arrow' && Math.random() < 0.5) {
        glowP.spawn({ x: p.pos.x, y: p.pos.y, z: p.pos.z, ...C('#ffd89a', 1.2), a: 0.5, size: 0.12, life: 0.15 });
      }
    }
  }

  // ---- Meteors ----
  const meteors = [];
  const meteorGeo = new THREE.DodecahedronGeometry(0.9, 0);
  const meteorMat = new THREE.MeshStandardMaterial({ color: '#4a2a1a', emissive: '#ff5a1a', emissiveIntensity: 2.2, flatShading: true });
  function meteor(m) {
    const warn = ring({ x: m.x, y: 0, z: m.z }, 4.6, '#ff5a3a', m.t, { from: 1, hold: true });
    const rock = new THREE.Mesh(meteorGeo, meteorMat);
    scene.add(rock);
    meteors.push({ m, warn, rock, t: m.t, max: m.t });
  }

  // ---- Floating text ----
  const texts = [];
  const tp = new THREE.Vector3();
  function floatText(p, str, cls) {
    const el = document.createElement('div');
    el.className = 'ftext ' + (cls || '');
    el.textContent = str;
    overlay.appendChild(el);
    texts.push({ el, p: new THREE.Vector3(p.x, p.y, p.z), life: 1.1, max: 1.1 });
  }

  function resize() {
    const h = renderer.domElement.height;
    const s = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    glowP.mat.uniforms.scale.value = s;
    softP.mat.uniforms.scale.value = s;
  }
  resize();
  addEventListener('resize', () => setTimeout(resize, 0));

  function update(dt, onMeteorLanded) {
    glowP.update(dt);
    softP.update(dt);

    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      const t = 1 - Math.max(0, r.life) / r.max;
      if (r.hold) {
        r.m.scale.setScalar(r.radius * (0.92 + Math.sin(t * 40) * 0.04));
        r.m.material.opacity = 0.5 + t * 0.5;
      } else {
        const s = r.radius * (r.from + (1 - r.from) * (1 - Math.pow(1 - t, 3)));
        r.m.scale.setScalar(s);
        r.m.material.opacity = 1 - t;
      }
      if (r.life <= 0) { scene.remove(r.m); r.m.material.dispose(); rings.splice(i, 1); }
    }

    let n = 0;
    for (let i = segs.length - 1; i >= 0; i--) {
      const s = segs[i];
      s.life -= dt;
      if (s.life <= 0) { segs.splice(i, 1); continue; }
      if (n >= boltCap) continue;
      const w = s.w * (s.life / s.max) + 0.02;
      tv.subVectors(s.b, s.a);
      const len = tv.length();
      tq.setFromUnitVectors(up, tv.normalize());
      ts.set(w, w, len);
      tv.addVectors(s.a, s.b).multiplyScalar(0.5);
      bolts.setMatrixAt(n++, tmpM.compose(tv, tq, ts));
    }
    bolts.count = n;
    bolts.instanceMatrix.needsUpdate = true;

    for (let i = meteors.length - 1; i >= 0; i--) {
      const o = meteors[i];
      o.t -= dt;
      const k = 1 - Math.max(0, o.t) / o.max;
      const h = 34 * (1 - k * k);
      o.rock.position.set(o.m.x - 10 * (1 - k), h, o.m.z - 6 * (1 - k));
      o.rock.rotation.x += dt * 4; o.rock.rotation.y += dt * 3;
      for (let j = 0; j < 5; j++) {
        glowP.spawn({ x: o.rock.position.x + rand(0.5), y: o.rock.position.y + rand(0.5), z: o.rock.position.z + rand(0.5), vx: rand(1), vy: 2, vz: rand(1), ...C(j % 2 ? '#ff7a2a' : '#ffd25a', 2), size: 0.9, life: 0.45, drag: 2, grow: 0.5 });
      }
      if (o.t <= 0) {
        scene.remove(o.rock);
        meteors.splice(i, 1);
        onMeteorLanded?.();
      }
    }

    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i];
      t.life -= dt;
      t.p.y += dt * 1.6;
      tp.copy(t.p).project(camera);
      const x = (tp.x * 0.5 + 0.5) * overlay.clientWidth, y = (-tp.y * 0.5 + 0.5) * overlay.clientHeight;
      t.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      t.el.style.opacity = Math.min(1, t.life / t.max * 2.5);
      if (t.life <= 0 || tp.z > 1) { t.el.remove(); texts.splice(i, 1); }
    }
  }

  function clear() {
    for (const [, o] of projMeshes) scene.remove(o.m);
    projMeshes.clear();
    for (const r of rings) scene.remove(r.m);
    rings.length = 0;
    segs.length = 0;
    for (const o of meteors) scene.remove(o.rock);
    meteors.length = 0;
    for (const t of texts) t.el.remove();
    texts.length = 0;
    glowP.n = softP.n = 0;
  }

  return { glowP, softP, burst, ring, lightning, glowSpark, addProjectile, syncProjectiles, meteor, floatText, update, clear, C, rand };
}
