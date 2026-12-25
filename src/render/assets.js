// Loads the Kenney models (CC0, www.kenney.nl) bundled under src/assets/kenney/.
// Models are inlined into the build, so the game still ships as one file.
// Each pack shares one colormap texture; tools/prepare-assets.mjs strips it from the models.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import modelPack from 'virtual:model-pack';

const MAP_FILES = import.meta.glob('../assets/kenney/*/colormap.png', { query: '?inline', import: 'default', eager: true });
const ANIM_SOURCE = 'character-zombie'; // holds the clips every character shares

const models = {};      // name -> { scene, animations, size }
const textures = {};    // pack -> texture
const images = {};      // pack -> HTMLImageElement
export const mats = {};
const geoCache = {};

// Unzips the model pack made by tools/model-pack.mjs into [pack, name, ArrayBuffer] entries.
async function readPack() {
  const bin = atob(modelPack);
  const gz = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) gz[i] = bin.charCodeAt(i);
  const buf = await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n = new DataView(buf).getUint32(0, true);
  const list = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  let at = 4 + n;
  return list.map(([pack, name, size]) => [pack, name, buf.slice(at, (at += size))]);
}

// Unpack a model's vertex data to separate plain arrays, which are quick to merge and to draw.
function plain(g) {
  const out = new THREE.BufferGeometry();
  for (const [k, src] of Object.entries(g.attributes)) {
    const size = src.itemSize, arr = k === 'skinIndex' ? new Uint8Array(src.count * size) : new Float32Array(src.count * size);
    for (let i = 0; i < src.count; i++) for (let j = 0; j < size; j++) arr[i * size + j] = src.getComponent(i, j);
    out.setAttribute(k, new THREE.BufferAttribute(arr, size));
  }
  if (g.index) out.setIndex(g.index);
  return out;
}

// A character comes as a body and a head on the same skeleton: join them so it takes one draw.
function joinSkinned(root) {
  const parts = [];
  root.traverse((o) => { if (o.isSkinnedMesh) parts.push(o); });
  if (parts.length < 2) return;
  const [a] = parts;
  const same = parts.every((p) => p.parent === a.parent && p.matrix.equals(a.matrix) && p.bindMatrix.equals(a.bindMatrix)
    && p.skeleton.bones.length === a.skeleton.bones.length
    && p.skeleton.bones.every((b, i) => b === a.skeleton.bones[i] && p.skeleton.boneInverses[i].equals(a.skeleton.boneInverses[i])));
  if (!same) return;
  a.geometry = mergeGeometries(parts.map((p) => p.geometry));
  for (const p of parts.slice(1)) p.removeFromParent();
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function textureFrom(source) {
  const t = source instanceof HTMLCanvasElement ? new THREE.CanvasTexture(source) : new THREE.Texture(source);
  t.flipY = false;               // glTF UV convention
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// Copy of a pack's colormap with some palette colours moved to other hues.
function recolor(pack, fn) {
  const img = images[pack];
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  const col = new THREE.Color(), hsl = {};
  const px = new Uint32Array(d.data.buffer), done = new Map(); // the palette repeats a few colours many times
  for (let i = 0; i < d.data.length; i += 4) {
    const from = px[i >> 2];
    if (done.has(from)) { px[i >> 2] = done.get(from); continue; }
    done.set(from, from);
    col.setRGB(d.data[i] / 255, d.data[i + 1] / 255, d.data[i + 2] / 255);
    col.getHSL(hsl);
    const r = fn(hsl.h * 360, hsl.s, hsl.l);
    if (!r) continue;
    col.setHSL(r[0] / 360, r[1], r[2]);
    d.data[i] = col.r * 255; d.data[i + 1] = col.g * 255; d.data[i + 2] = col.b * 255;
    done.set(from, px[i >> 2]);
  }
  g.putImageData(d, 0, 0);
  return textureFrom(c);
}

export async function loadAssets() {
  for (const [path, url] of Object.entries(MAP_FILES)) {
    const pack = path.split('/').at(-2);
    images[pack] = await loadImage(url);
    textures[pack] = textureFrom(images[pack]);
  }
  const loader = new GLTFLoader();
  await Promise.all((await readPack()).map(async ([pack, name, data]) => {
    const gltf = await loader.parseAsync(data, '');
    const size = new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3());
    gltf.scene.traverse((o) => { if (o.isMesh) o.geometry = plain(o.geometry); });
    joinSkinned(gltf.scene);
    models[name] = { scene: gltf.scene, animations: gltf.animations, size, pack };
  }));
  for (const m of Object.values(models)) if (m.pack === 'chars') m.animations = models[ANIM_SOURCE].animations;

  // Matte materials: nothing in the kit is shiny, and this lighting is far cheaper per pixel.
  const std = (map, o = {}) => new THREE.MeshLambertMaterial({ map, ...o });
  mats.td = std(textures.td);
  mats.chars = std(textures.chars);
  // Tower palettes: frost turns the orange trim icy, cannon turns it brick red.
  const isOrange = (h, s) => (h <= 45 || h >= 345) && s > 0.35;
  const isPink = (h, s) => h >= 255 && h <= 330 && s > 0.3;
  mats.frost = std(recolor('td', (h, s, l) => (isOrange(h, s) ? [198, 0.62, Math.min(0.82, l + 0.12)] : isPink(h, s) ? [188, 0.85, Math.min(0.85, l + 0.1)] : null)));
  mats.cannon = std(recolor('td', (h, s, l) => (isOrange(h, s) ? [356, 0.62, l * 0.82] : null)));
  // The catapult's violet trim turns mossy green, the beacon's orange turns to gold.
  mats.mortar = std(recolor('td', (h, s, l) => (h >= 245 && h <= 300 && s > 0.25 ? [96, 0.38, l * 0.82] : null)));
  mats.beacon = std(recolor('td', (h, s, l) => (isOrange(h, s) ? [43, 0.85, Math.min(0.72, l + 0.06)] : null)));
  // Roads: the kit's dirt is a loud orange, so it becomes pale sand.
  mats.road = std(recolor('td', (h, s, l) => (isOrange(h, s) ? [36, 0.4, Math.min(0.8, l * 0.72 + 0.3)] : null)));
  mats.vein = std(textures.td, { emissive: '#ffffff', emissiveMap: textures.td, emissiveIntensity: 0.9 });
  // Autumn region: the kit's light greens (ground) turn to dry gold, the dark ones (trees) to red leaves.
  mats.autumn = std(recolor('td', (h, s, l) => (h >= 60 && h <= 170 && s > 0.18 ? (l >= 0.465 ? [50, 0.5, l * 0.96] : [6 + (l - 0.3) * 150, 0.72, l + 0.09]) : null)));
}

export function modelSize(name) { return models[name].size; }

// A static copy of a model with the given material.
export function piece(name, material = mats.td) {
  const obj = models[name].scene.clone(true);
  obj.traverse((o) => {
    if (o.isMesh) { o.material = material; o.castShadow = true; o.receiveShadow = true; }
  });
  return obj;
}

// One merged geometry for a model, for instancing.
export function geometry(name) {
  if (geoCache[name]) return geoCache[name];
  const scene = models[name].scene;
  scene.updateMatrixWorld(true);
  const parts = [];
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    parts.push(g.index ? g.toNonIndexed() : g);
  });
  geoCache[name] = mergeGeometries(parts);
  return geoCache[name];
}

// An animated character: its own skeleton, a mixer and named actions.
export function character(name, material) {
  const src = models[name];
  const obj = cloneSkinned(src.scene);
  obj.traverse((o) => {
    if (o.isMesh) { o.material = material; o.castShadow = true; o.frustumCulled = false; }
  });
  const mixer = new THREE.AnimationMixer(obj);
  const actions = {};
  for (const clip of src.animations) actions[clip.name] = mixer.clipAction(clip);
  return { obj, mixer, actions, size: src.size };
}

// A named part of a character (for example 'arm-right'), to hang gear on.
export function characterNode(obj, name) {
  let found = null;
  obj.traverse((o) => { if (!found && o.name === name) found = o; });
  return found;
}
