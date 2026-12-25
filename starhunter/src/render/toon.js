// Anime look: banded cel shading with a rim light, ink outlines, and a small builder that
// bakes many coloured shapes into one mesh per body part (so a crowd stays cheap to draw).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const steps = new Uint8Array([140, 170, 222, 255]);
export const gradient = new THREE.DataTexture(steps, steps.length, 1, THREE.RedFormat);
gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
gradient.generateMipmaps = false;
gradient.needsUpdate = true;

function addRim(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    // characters never sink into a dark night: their own colour is the floor
    outgoingLight = max(outgoingLight, diffuseColor.rgb * 0.55);
    float rimK = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
    outgoingLight += (diffuseColor.rgb * 0.6 + 0.4) * smoothstep(0.62, 0.72, rimK) * 0.32 * clamp(normal.y + 0.7, 0.0, 1.0);
    #include <opaque_fragment>`);
}

export function toon(opts = {}, { rim = true } = {}) {
  const m = new THREE.MeshToonMaterial({ gradientMap: gradient, ...opts });
  if (rim) { m.onBeforeCompile = addRim; m.customProgramCacheKey = () => 'toon-rim'; }
  return m;
}

// ink outline: the back faces, pushed out along the normal by a fixed world width
const outlineCache = new Map();
export function outlineMat(width = 0.018, color = '#241a33') {
  const key = width + color;
  let m = outlineCache.get(key);
  if (m) return m;
  m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.outlineWidth = { value: width };
    shader.vertexShader = 'uniform float outlineWidth;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec3 oNormal = normal;
      #ifdef USE_INSTANCING
        oNormal = mat3(instanceMatrix) * oNormal;
      #endif
      #ifdef USE_SKINNING
        oNormal = objectNormal; // follows the bones
      #endif
      mvPosition.xyz += normalize(normalMatrix * oNormal) * outlineWidth;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  m.customProgramCacheKey = () => 'ink-outline';
  outlineCache.set(key, m);
  return m;
}

// geometry with welded vertices, so hard-edged shapes get a closed outline
const hullCache = new WeakMap();
export function hull(geo) {
  let h = hullCache.get(geo);
  if (h) return h;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geo.attributes.position.clone());
  if (geo.index) g.setIndex(geo.index.clone());
  h = mergeVertices(g, 1e-3);
  h.computeVertexNormals();
  hullCache.set(geo, h);
  return h;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _c = new THREE.Color();

export function placed(geo, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
  const sc = typeof s === 'number' ? [s, s, s] : s;
  _m.compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), _s.set(...sc));
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(_m);
  // a mirrored shape has its faces inside out: flip the winding back
  if (sc[0] * sc[1] * sc[2] < 0) {
    for (const name of Object.keys(g.attributes)) {
      const a = g.attributes[name], n = a.itemSize, arr = a.array;
      for (let i = 0; i < a.count; i += 3) for (let k = 0; k < n; k++) {
        const t = arr[(i + 1) * n + k]; arr[(i + 1) * n + k] = arr[(i + 2) * n + k]; arr[(i + 2) * n + k] = t;
      }
    }
  }
  return g;
}

function paint(geo, color, boost = 1) {
  for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  _c.set(color);
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r * boost; col[i * 3 + 1] = _c.g * boost; col[i * 3 + 2] = _c.b * boost; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

const TEMPLATE_TOON = toon({ vertexColors: true });
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });

// Collects shapes for one body part, then bakes them: a shaded mesh, its outline and a glowing mesh.
export class Part {
  constructor() { this.solid = []; this.glows = []; this.thin = []; }
  add(geo, color, xf) { this.solid.push(paint(placed(geo, xf), color)); return this; }
  glow(geo, color, xf, boost = 2.2) { this.glows.push(paint(placed(geo, xf), color, boost)); return this; }
  // flat shapes (wings, ribbons): drawn without an outline
  flat(geo, color, xf) { const g = paint(placed(geo, xf), color); this.thin.push(g); return this; }
  build(name, { outline = 0.016, position = [0, 0, 0] } = {}) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(...position);
    if (this.solid.length) {
      const geo = mergeGeometries(this.solid);
      const mesh = new THREE.Mesh(geo, TEMPLATE_TOON);
      mesh.userData.toon = true;
      mesh.castShadow = true;
      group.add(mesh);
      if (outline) { const o = new THREE.Mesh(hull(geo), outlineMat(outline)); o.userData.outline = true; group.add(o); }
    }
    if (this.thin.length) {
      const mesh = new THREE.Mesh(mergeGeometries(this.thin), TEMPLATE_TOON);
      mesh.userData.flat = true;
      mesh.castShadow = true;
      group.add(mesh);
    }
    if (this.glows.length) group.add(new THREE.Mesh(mergeGeometries(this.glows), GLOW));
    return group;
  }
}

// A fresh copy of a baked template with its own materials, so it can flash, fade and change face.
export function instantiate(template) {
  const obj = template.clone(true);
  const body = toon({ vertexColors: true });
  let flat = null, face = null;
  obj.traverse((o) => {
    if (!o.isMesh) return;
    if (o.userData.toon) o.material = body;
    else if (o.userData.flat) o.material = flat || (flat = toon({ vertexColors: true, side: THREE.DoubleSide }));
    else if (o.userData.face) o.material = face || (face = o.material.clone());
  });
  const mats = flat ? [body, flat] : [body];
  return { obj, mats, face, part: (n) => obj.getObjectByName(n) };
}

export const soft = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
export const cyl = (rt, rb, h, n = 12, open = false) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open);
export const cone = (r, h, n = 10) => new THREE.ConeGeometry(r, h, n);
export const cap = (r, len, n = 10) => new THREE.CapsuleGeometry(r, len, 4, n);
export const torus = (r, t, arc = Math.PI * 2, n = 28) => new THREE.TorusGeometry(r, t, 8, n, arc);
// a profile listed from the top down would turn inside out, so it is flipped
export const lathe = (pts, n = 18, start = 0, length = Math.PI * 2) => new THREE.LatheGeometry(
  (pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts).map(([x, y]) => new THREE.Vector2(x, y)), n, start, length);
export const gem = (r, detail = 0) => new THREE.OctahedronGeometry(r, detail);
export const rock = (r, detail = 0) => new THREE.DodecahedronGeometry(r, detail);

export function star(outer, inner, depth, points = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2, r = i % 2 ? inner : outer;
    s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r);
  }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: depth * 0.4, bevelThickness: depth * 0.4, bevelSegments: 2 }).translate(0, 0, -depth / 2);
}

export function shape(points) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y));
  return new THREE.ShapeGeometry(s);
}

// A tapered, flattened lock along a curve: hair, ribbons, tails, horns and flames.
// `from` is the centre the lock hugs, so its flat side faces outward.
export function lock(points, w0, { tip = 0.04, flat = 0.55, from = [0, 0, 0], n = 10, sides = 6, sharp = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const centre = new THREE.Vector3(...from);
  const pos = [], idx = [];
  const T = new THREE.Vector3(), O = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Vector3(), P = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    curve.getPoint(t, P);
    curve.getTangent(t, T);
    O.copy(P).sub(centre).normalize();
    S.crossVectors(T, O);
    if (S.lengthSq() < 1e-6) S.set(1, 0, 0);
    S.normalize();
    N.crossVectors(S, T).normalize();
    // fat in the upper middle, pointed at the end
    const body = sharp ? 1 - t : Math.pow(Math.max(0, 1 - Math.pow(t, 2.2)), 0.7);
    const w = w0 * (tip + (1 - tip) * body) * (0.72 + 0.28 * Math.min(1, t * 4));
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      pos.push(P.x + S.x * Math.cos(a) * w + N.x * Math.sin(a) * w * flat,
        P.y + S.y * Math.cos(a) * w + N.y * Math.sin(a) * w * flat,
        P.z + S.z * Math.cos(a) * w + N.z * Math.sin(a) * w * flat);
    }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < sides; k++) {
    const a = i * sides + k, b = i * sides + ((k + 1) % sides), c = a + sides, d = b + sides;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  // make sure the faces point outward
  g.computeVertexNormals();
  const na = g.attributes.normal, probe = Math.floor(n / 2) * sides;
  curve.getPoint(Math.floor(n / 2) / n, P);
  const outx = pos[probe * 3] - P.x, outy = pos[probe * 3 + 1] - P.y, outz = pos[probe * 3 + 2] - P.z;
  if (na.getX(probe) * outx + na.getY(probe) * outy + na.getZ(probe) * outz < 0) {
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}
