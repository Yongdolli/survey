// Loads the Kenney models (CC0, www.kenney.nl) bundled under src/assets/kenney/.
// Models are inlined into the build, so the game still ships as one file.
// Each pack shares one colormap texture; tools/prepare-assets.mjs strips it from the models.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MODEL_FILES = import.meta.glob('../assets/kenney/*/*.glb', { query: '?inline', import: 'default', eager: true });
const MAP_FILES = import.meta.glob('../assets/kenney/*/colormap.png', { query: '?inline', import: 'default', eager: true });

const models = {};      // name -> { scene, animations, size }
const textures = {};    // pack -> texture
const images = {};      // pack -> HTMLImageElement
export const mats = {};
const geoCache = {};

function dataUrlToBuffer(url) {
  const b64 = url.slice(url.indexOf(',') + 1);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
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
  for (let i = 0; i < d.data.length; i += 4) {
    col.setRGB(d.data[i] / 255, d.data[i + 1] / 255, d.data[i + 2] / 255);
    col.getHSL(hsl);
    const r = fn(hsl.h * 360, hsl.s, hsl.l);
    if (!r) continue;
    col.setHSL(r[0] / 360, r[1], r[2]);
    d.data[i] = col.r * 255; d.data[i + 1] = col.g * 255; d.data[i + 2] = col.b * 255;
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
  await Promise.all(Object.entries(MODEL_FILES).map(async ([path, url]) => {
    const name = path.split('/').at(-1).replace('.glb', '');
    const gltf = await loader.parseAsync(dataUrlToBuffer(url), '');
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const size = box.getSize(new THREE.Vector3());
    models[name] = { scene: gltf.scene, animations: gltf.animations, size, box, pack: path.split('/').at(-2) };
  }));

  const std = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.78, metalness: 0, ...o });
  mats.td = std(textures.td);
  mats.chars = std(textures.chars, { roughness: 0.7 });
  // Frost palette for the snow chapter's crystals and trim.
  const isOrange = (h, s) => (h <= 45 || h >= 345) && s > 0.35;
  const isPink = (h, s) => h >= 255 && h <= 330 && s > 0.3;
  mats.frost = std(recolor('td', (h, s, l) => (isOrange(h, s) ? [198, 0.62, Math.min(0.82, l + 0.12)] : isPink(h, s) ? [188, 0.85, Math.min(0.85, l + 0.1)] : null)));
  // Autumn region: the kit's greens turn to orange and red leaves.
  // Canyon floor: grass turns to warm sand.
  mats.sand = std(recolor('td', (h, s, l) => (h >= 60 && h <= 170 && s > 0.18 ? [34, 0.38, Math.min(0.8, l * 1.12 + 0.05)] : null)));
  mats.autumn = std(recolor('td', (h, s, l) => (h >= 60 && h <= 170 && s > 0.18 ? [12 + (l * 60) % 30, Math.min(0.85, s * 1.15 + 0.1), Math.min(0.7, l * 1.02)] : null)));
  const green = (h, s) => h >= 60 && h <= 170 && s > 0.18;
  // part two: violet crystal caves, black basalt round the volcano, pale starlit stone in the garden
  mats.crystal = std(recolor('td', (h, s, l) => (green(h, s) ? [266 + (l * 40) % 18, Math.min(0.55, s * 0.6 + 0.12), Math.min(0.56, l * 0.76)] : isOrange(h, s) ? [300, 0.6, Math.min(0.75, l + 0.05)] : null)));
  mats.basalt = std(recolor('td', (h, s, l) => (green(h, s) ? [14, 0.16, Math.min(0.4, l * 0.48)] : (s < 0.15 && l > 0.3) ? [18, 0.12, l * 0.55] : null)));
  mats.celestial = std(recolor('td', (h, s, l) => (green(h, s) ? [218 + (l * 50) % 22, Math.min(0.5, s * 0.65 + 0.12), Math.min(0.74, l * 0.98 + 0.04)] : isOrange(h, s) ? [46, 0.85, Math.min(0.75, l + 0.08)] : null)));
}

export function modelSize(name) { return models[name].size; }
export function modelBox(name) { return models[name].box; }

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
