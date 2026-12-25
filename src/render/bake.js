// Joins the many small meshes of a model into as few draws as possible.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const cache = new Map(); // key -> merged geometries in build order, shared by every copy of a model
const FLAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

// `moving` lists the nodes that are animated on their own: they stay separate, and everything
// else is merged into the nearest moving node (or the root), one mesh per material.
// Plain coloured materials (userData.flat) share one material with vertex colours.
// `key` must name the model's look: models built the same way reuse the same geometry.
export function bake(root, moving = [], key = null) {
  root.updateWorldMatrix(false, true);
  const keep = new Set([root, ...moving.filter(Boolean)]);
  const ownerOf = (o) => { let p = o.parent; while (p && !keep.has(p)) p = p.parent; return p; };
  const buckets = new Map([...keep].map((n) => [n, new Map()]));
  const moved = [];
  root.traverse((o) => {
    if (o === root) return;
    if (keep.has(o)) {
      const owner = ownerOf(o);
      moved.push({ o, owner, m: o.parent === owner ? null : new THREE.Matrix4().copy(owner.matrixWorld).invert().multiply(o.matrixWorld) });
      return;
    }
    if (!o.isMesh) return;
    const owner = ownerOf(o), flat = o.material.userData.flat;
    const id = `${flat ? 'flat' : o.material.uuid}|${o.castShadow}|${o.receiveShadow}`;
    const b = buckets.get(owner);
    if (!b.has(id)) b.set(id, { material: flat ? FLAT : o.material, flat, cast: o.castShadow, receive: o.receiveShadow, order: o.renderOrder, parts: [] });
    b.get(id).parts.push({ o, m: new THREE.Matrix4().copy(owner.matrixWorld).invert().multiply(o.matrixWorld) });
  });

  const ready = key && cache.get(key);
  const list = ready || [];
  let n = 0;
  const made = [];
  for (const [owner, b] of buckets) for (const g of b.values()) {
    if (!ready) list.push(merge(g));
    const mesh = new THREE.Mesh(list[n++], g.material);
    mesh.castShadow = g.cast; mesh.receiveShadow = g.receive; mesh.renderOrder = g.order;
    made.push([owner, mesh]);
  }
  if (key && !ready) cache.set(key, list);

  for (const node of keep) node.clear();
  for (const { o, owner, m } of moved) {
    if (m) m.decompose(o.position, o.quaternion, o.scale);
    owner.add(o);
  }
  for (const [owner, mesh] of made) owner.add(mesh);
  return root;
}

function merge({ parts, flat, material }) {
  const mapped = !!material.map;
  const geos = parts.map(({ o, m }) => {
    const src = o.geometry, g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', ...(mapped ? ['uv'] : [])]) g.setAttribute(k, src.attributes[k].clone());
    if (src.index) g.setIndex(src.index.clone());
    g.applyMatrix4(m);
    // A mirrored part would turn inside out: flip its triangles back.
    if (m.determinant() < 0 && g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } }
    if (flat) {
      const c = o.material.color, col = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < col.length; i += 3) { col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    return g;
  });
  const mixed = geos.some((g) => g.index) && geos.some((g) => !g.index);
  return mergeGeometries(mixed ? geos.map((g) => (g.index ? g.toNonIndexed() : g)) : geos);
}
