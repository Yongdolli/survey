// Renders small portrait images of towers, enemies and heroes for the UI, using the real models.
// Runs in tools/bake-thumbs.mjs, not in the game.
import * as THREE from 'three';
import { buildTower, buildEnemy, buildHero } from './models.js';
import { TOWER_ORDER } from '../game/data.js';
import { HERO_ORDER } from '../game/heroes.js';

export function makeThumbnails() {
  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  } catch {
    return { tower: {}, enemy: {}, hero: {} };
  }
  renderer.setSize(size, size, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#dfeaff', '#7a5a3a', 1.6));
  const sun = new THREE.DirectionalLight('#fff0dc', 2.6);
  sun.position.set(3, 6, 4);
  scene.add(sun);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);

  function shot(obj, height, yaw = -0.6) {
    obj.rotation.y = yaw;
    scene.add(obj);
    const d = height * 2.25 + 1.2;
    cam.position.set(0, height * 0.75 + d * 0.32, d);
    cam.lookAt(0, height * 0.48, 0);
    renderer.render(scene, cam);
    const url = canvas.toDataURL('image/webp', 0.9);
    scene.remove(obj);
    return url;
  }

  const tower = {};
  const towerShot = (type, level, branch, ultimate = false) => {
    const p = buildTower(type, level, branch, ultimate);
    if (p.head) p.head.rotation.y = 0.9;
    const box = new THREE.Box3().setFromObject(p.group);
    return shot(p.group, box.max.y);
  };
  for (const type of TOWER_ORDER) {
    tower[type] = towerShot(type, 1);
    // Portraits of the tier-3 and tier-4 looks of each path, keyed like "arrow:a" and "arrow:a:u".
    for (const b of ['a', 'b']) {
      tower[`${type}:${b}`] = towerShot(type, 2, b);
      tower[`${type}:${b}:u`] = towerShot(type, 2, b, true);
    }
  }
  const enemy = {};
  for (const type of ['goblin', 'wolf', 'golem', 'bat', 'ogre', 'king', 'slime', 'slimelet', 'shaman', 'healer', 'saboteur', 'golden', 'titan', 'overlord', 'charger', 'phantom', 'carrier', 'skyfort']) {
    const m = buildEnemy(type);
    if (type === 'bat') m.body.position.y = 0.5;
    if (type === 'carrier' || type === 'skyfort') m.body.position.y = 0.2;
    if (m.mixer) { m.actions.walk.stop(); m.actions.idle.play(); m.mixer.update(0.3); }
    enemy[type] = shot(m.group, type === 'skyfort' ? 3 : type === 'carrier' ? 1.3 : Math.max(1, m.height), 0.5);
  }
  const hero = {};
  for (const id of HERO_ORDER) {
    const m = buildHero(id);
    m.ring.visible = false;
    m.mixer.update(0.4);
    hero[id] = shot(m.group, m.height * 0.82, 0.45);
  }
  renderer.dispose();
  renderer.forceContextLoss?.();
  return { tower, enemy, hero };
}
