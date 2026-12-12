// Drifting particles that set the mood of each chapter:
// fireflies and pollen in the forest, embers and dust in the canyon, snow in the citadel.
import * as THREE from 'three';

const N = 260;
const STYLES = [
  { color: '#fff3a0', color2: '#c8ff9a', size: 0.16, fall: -0.05, sway: 0.5, twinkle: 1, alpha: 0.95, additive: true },
  { color: '#ffb070', color2: '#ffe2b0', size: 0.12, fall: -0.35, sway: 0.7, twinkle: 0.6, alpha: 0.85, additive: true },
  { color: '#ffffff', color2: '#d8ecff', size: 0.14, fall: 0.9, sway: 0.6, twinkle: 0, alpha: 0.9, additive: false },
  // crystal motes rising in the caves
  { color: '#e0b8ff', color2: '#8fd8ff', size: 0.13, fall: -0.18, sway: 0.4, twinkle: 1, alpha: 0.95, additive: true },
  // ash and sparks over the volcano
  { color: '#ff8a3d', color2: '#ffd27a', size: 0.12, fall: -0.9, sway: 0.9, twinkle: 0.8, alpha: 0.95, additive: true },
  // golden stardust in the garden
  { color: '#ffe9a0', color2: '#bfd8ff', size: 0.15, fall: 0.25, sway: 0.5, twinkle: 1, alpha: 0.95, additive: true },
];

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Ambient {
  constructor(scene, W, H) {
    this.W = W; this.H = H;
    this.pos = new Float32Array(N * 3);
    this.seed = new Float32Array(N);
    const col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      this.seed[i] = Math.random() * 100;
      this.respawn(i, true);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.geo = geo;
    this.mat = new THREE.PointsMaterial({ size: 0.15, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true, fog: false });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    this.t = 0;
    this.setChapter(0);
  }

  respawn(i, anywhere) {
    const p = this.pos, k = i * 3;
    p[k] = -2 + Math.random() * (this.W + 4);
    p[k + 2] = -2 + Math.random() * (this.H + 4);
    const st = this.style;
    if (anywhere || !st) p[k + 1] = 0.2 + Math.random() * 5;
    else p[k + 1] = st.fall > 0 ? 5.2 + Math.random() * 0.5 : 0.1 + Math.random() * 0.4;
  }

  setChapter(ch) {
    const st = STYLES[ch] || STYLES[0];
    this.style = st;
    this.mat.size = st.size;
    this.mat.opacity = st.alpha;
    this.mat.blending = st.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.mat.needsUpdate = true;
    const c1 = new THREE.Color(st.color), c2 = new THREE.Color(st.color2), c = new THREE.Color();
    const col = this.geo.attributes.color.array;
    for (let i = 0; i < N; i++) {
      c.copy(c1).lerp(c2, Math.random());
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    this.base = col.slice();
    this.geo.attributes.color.needsUpdate = true;
    for (let i = 0; i < N; i++) this.respawn(i, true);
  }

  update(dt) {
    const st = this.style, p = this.pos;
    this.t += dt;
    const t = this.t;
    const col = this.geo.attributes.color.array, base = this.base;
    for (let i = 0; i < N; i++) {
      const k = i * 3, s = this.seed[i];
      p[k] += Math.sin(t * 0.7 + s) * st.sway * dt;
      p[k + 2] += Math.cos(t * 0.5 + s * 1.3) * st.sway * 0.6 * dt;
      p[k + 1] -= st.fall * (0.6 + (s % 1) * 0.8) * dt;
      if (p[k + 1] < 0 || p[k + 1] > 5.8) this.respawn(i, false);
      if (st.twinkle) {
        const f = 1 - st.twinkle * 0.5 * (1 + Math.sin(t * (1.5 + (s % 2)) + s * 7));
        col[k] = base[k] * f; col[k + 1] = base[k + 1] * f; col[k + 2] = base[k + 2] * f;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    if (st.twinkle) this.geo.attributes.color.needsUpdate = true;
  }
}
