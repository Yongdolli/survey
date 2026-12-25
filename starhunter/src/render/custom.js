// Drop-in 3D models: put `<name>.glb` in src/assets/models and it replaces the built-in figure.
// Models are cel shaded like everything else. Ones with animation clips play them; ones without
// (image-to-3D output, for example) are bobbed, tilted and hopped as a whole.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, outlineMat, hull } from './toon.js';

const FILES = import.meta.glob('../assets/models/*.glb', { eager: true, query: '?inline', import: 'default' });
const FLIERS = new Set(['bat', 'wisp', 'ghost', 'imp', 'byeol']);
const models = new Map();
// slimmer drop-ins stand taller than the built-in figures so they read as well from above
const TALL = { ria: 1.3 };

export async function loadCustom() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(Object.entries(FILES).map(async ([path, url]) => {
    const name = path.split('/').at(-1).replace('.glb', '');
    try {
      const gltf = await loader.loadAsync(url);
      gltf.scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      // one unit tall unless TALL says otherwise (wide shapes are held to 1.8 across), feet on the ground, centred
      const scale = Math.min((TALL[name] || 1) / size.y, 1.8 / Math.max(size.x, size.z));
      models.set(name, { scene: gltf.scene, clips: gltf.animations, scale, offset: new THREE.Vector3(-mid.x, -box.min.y, -mid.z) });
    } catch (err) {
      console.warn(`custom model ${name} could not be read`, err);
    }
  }));
}

export const hasCustom = (name) => models.has(name);

// welded copy that keeps the bone weights, so a rigged model's outline has no gaps
const skinnedHulls = new WeakMap();
function skinnedHull(geo) {
  let h = skinnedHulls.get(geo);
  if (h) return h;
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'skinIndex', 'skinWeight']) g.setAttribute(name, geo.attributes[name].clone());
  if (geo.index) g.setIndex(geo.index.clone());
  h = mergeVertices(g, 1e-3);
  h.computeVertexNormals();
  skinnedHulls.set(geo, h);
  return h;
}

// clip names to look for, best match first
const CLIP = {
  idle: [/idle/i], run: [/run|walk/i], dash: [/dash|roll/i, /run/i], charge: [/charge|dash/i, /run/i],
  shoot: [/shoot|attack|throw/i], swing: [/swing|melee|attack/i], cast: [/cast|spell/i, /attack/i], wind: [/wind|charge/i, /attack/i],
  ult: [/ult/i, /attack/i], cheer: [/cheer|victory|dance|win/i, /ult/i], stun: [/stun|hit/i, /idle/i], die: [/die|death/i],
};
const findClip = (clips, mode) => {
  for (const re of CLIP[mode] || CLIP.idle) {
    const c = clips.find((x) => re.test(x.name));
    if (c) return c;
  }
  return null;
};

export class CustomModel {
  constructor(name) {
    const def = models.get(name);
    this.obj = new THREE.Group();
    const body = new THREE.Group();
    body.name = 'body';
    const fit = new THREE.Group();
    fit.scale.setScalar(def.scale);
    const copy = cloneRig(def.scene);
    copy.position.add(def.offset);
    fit.add(copy);
    body.add(fit);
    this.obj.add(body);
    this.body = body;
    this.mats = [];
    this.faceMat = null;
    const seen = new Map(), meshes = [];
    copy.traverse((o) => { if (o.isMesh) meshes.push(o); });
    // detailed painted models take only a hairline, or the ink buries the eyes and hair strands
    const width = meshes.some((o) => [o.material].flat().some((m) => m.map)) ? 0.006 : undefined;
    for (const o of meshes) {
      const convert = (src) => {
        let m = seen.get(src);
        if (!m) {
          m = toon({ map: src.map || null, color: src.color?.clone() || '#ffffff', vertexColors: !!o.geometry.attributes.color, side: src.side, transparent: src.transparent, alphaTest: src.alphaTest });
          if (src.map) m.color.multiplyScalar(1.3); // painted textures carry their own shade; lift them
          seen.set(src, m);
          this.mats.push(m);
        }
        return m;
      };
      o.material = Array.isArray(o.material) ? o.material.map(convert) : convert(o.material);
      o.castShadow = true;
      o.frustumCulled = false;
      // no ink round face decals: a thin smile would turn into a moustache
      if (/face/i.test(o.name) || /face/i.test(o.parent?.name || '')) continue;
      if (o.isSkinnedMesh) {
        const ink = new THREE.SkinnedMesh(skinnedHull(o.geometry), outlineMat(width));
        ink.frustumCulled = false;
        o.add(ink);
        ink.bind(o.skeleton, o.bindMatrix);
      } else o.add(new THREE.Mesh(hull(o.geometry), outlineMat(width)));
    }
    this.lift = FLIERS.has(name) ? 0.5 : 0;
    this.clips = def.clips;
    this.mixer = def.clips.length ? new THREE.AnimationMixer(copy) : null;
    this.t = Math.random() * 6;
    this.fall = 0;
    this.animate(0, 'idle');
  }

  face() {}

  play(mode) {
    const clip = findClip(this.clips, mode) || (mode === 'die' ? null : findClip(this.clips, 'idle') || this.clips[0]);
    if (!clip || clip === this.clip) return !!clip;
    const next = this.mixer.clipAction(clip).reset();
    next.setLoop(mode === 'die' ? THREE.LoopOnce : THREE.LoopRepeat);
    next.clampWhenFinished = mode === 'die';
    next.play();
    if (this.action) this.action.crossFadeTo(next, 0.15, false);
    this.clip = clip; this.action = next;
    return true;
  }

  animate(dt, mode = 'idle', { k = 0, speed = 1 } = {}) {
    this.t += dt;
    const b = this.body, t = this.t;
    b.position.set(0, this.lift + (this.lift ? Math.sin(t * 3) * 0.07 : 0), 0);
    b.rotation.set(0, 0, 0);
    b.scale.set(1, 1, 1);
    this.fall = mode === 'die' ? Math.min(1, this.fall + dt * 3) : 0;
    if (this.mixer) {
      const played = this.play(mode);
      this.mixer.update(dt * (mode === 'run' ? speed : 1));
      if (mode === 'die' && !played) b.rotation.x = -this.fall * 1.45;
      return;
    }
    const step = Math.sin(t * 11 * speed);
    if (mode === 'run' || mode === 'charge' || mode === 'dash') {
      b.position.y += Math.abs(step) * 0.07;
      b.rotation.x = mode === 'run' ? 0.12 : 0.35;
      b.rotation.z = step * 0.06;
    } else if (mode === 'shoot' || mode === 'cast' || mode === 'swing') {
      const hit = Math.sin(Math.min(1, k) * Math.PI);
      b.rotation.x = hit * 0.35;
      b.position.z = hit * 0.14;
    } else if (mode === 'wind') {
      b.rotation.x = -0.22;
      b.scale.set(1.06, 0.92, 1.06);
    } else if (mode === 'stun') {
      b.rotation.z = Math.sin(t * 4) * 0.16;
    } else if (mode === 'cheer') {
      b.position.y += Math.abs(Math.sin(t * 6)) * 0.18;
    } else if (mode === 'die') {
      b.rotation.x = -this.fall * 1.45;
    } else {
      b.scale.set(1 - Math.sin(t * 2.4) * 0.012, 1 + Math.sin(t * 2.4) * 0.018, 1 - Math.sin(t * 2.4) * 0.012);
    }
  }
}
