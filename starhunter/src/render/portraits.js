// Portraits for dialogue, cut-ins and the hero picker: snapshots of the same models.
import * as THREE from 'three';
import { makeFigure } from './actors.js';
import { Creature } from './creatures.js';
import { CustomModel, hasCustom } from './custom.js';

// painted portraits in src/assets/art win over model snapshots: `ria.png`, `ria-angry.png`, ...
const ART = Object.fromEntries(Object.entries(import.meta.glob('../assets/art/*.{png,webp,jpg}', { eager: true, query: '?inline', import: 'default' }))
  .map(([path, url]) => [path.split('/').at(-1).replace(/\.\w+$/, ''), url]));

const SIZE = 384;
const cache = new Map();
let renderer, scene, camera;

function setup() {
  const canvas = document.createElement('canvas');
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#e8f4ff', '#8a7a78', 1.5));
  const sun = new THREE.DirectionalLight('#fff4dc', 2.2);
  sun.position.set(-3, 5, 6);
  const rim = new THREE.DirectionalLight('#9fd8ff', 1.6);
  rim.position.set(4, 3, -4);
  scene.add(sun, rim);
  camera = new THREE.PerspectiveCamera(24, 1, 0.1, 40);
}

export function portrait(name, expr = 'open') {
  const art = ART[`${name}-${expr}`] || ART[name];
  if (art) return art;
  const key = name + '|' + expr;
  let url = cache.get(key);
  if (url) return url;
  if (!renderer) setup();
  const f = name === 'byeol' && !hasCustom('byeol') ? new Creature('byeol') : makeFigure(name);
  const holder = new THREE.Group();
  holder.add(f.obj);
  let y = 0.66, dist = 2.55;
  if (f instanceof Creature) {
    if (f.kind === 'byeol') { y = 0; dist = 2.4; holder.rotation.y = 0.18; }
    else { y = 0.62; dist = 3.7; holder.rotation.y = 0.35; }
  } else if (f instanceof CustomModel) {
    holder.rotation.y = 0.3;
    y = 0.52; dist = 3.1;
    f.lift = 0;
    f.animate(0.5, 'idle');
  } else {
    holder.rotation.y = 0.3;
    // settle into a pose, then pick the face
    for (let i = 0; i < 20; i++) { f.blink = 5; f.animate(0.05, expr === 'angry' ? 'wind' : expr === 'happy' ? 'cheer' : 'idle'); }
    f.obj.getObjectByName('body').position.y = 0;
    f.face(expr);
    if (expr === 'happy' || expr === 'angry') { dist = 2.9; y = 0.68; }
  }
  scene.add(holder);
  camera.position.set(0, y + dist * 0.06, dist);
  camera.lookAt(0, y, 0);
  renderer.render(scene, camera);
  url = renderer.domElement.toDataURL('image/png');
  scene.remove(holder);
  for (const m of f.mats) m.dispose();
  f.faceMat?.dispose();
  cache.set(key, url);
  return url;
}
