// The sky world: tile-based floating land, features, clouds, islets, portal and crystal.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GRID_W, GRID_H, tileToWorld, rng } from '../game/map.js';
import { TILE } from '../game/data.js';
import { bake } from './bake.js';
import { geometry, mats } from './assets.js';

function colored(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(color);
  const arr = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}

function jitter(geo, amount, seed) {
  const r = rng(seed);
  const pos = geo.attributes.position;
  const map = new Map();
  for (let i = 0; i < pos.count; i++) {
    const k = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    if (!map.has(k)) map.set(k, [(r() - 0.5) * amount, (r() - 0.5) * amount, (r() - 0.5) * amount]);
    const d = map.get(k);
    pos.setXYZ(i, pos.getX(i) + d[0], pos.getY(i) + d[1], pos.getZ(i) + d[2]);
  }
  geo.computeVertexNormals();
  return geo;
}

// Rocky underside chunk with a brown-to-slate gradient.
function makeRockGeometry(seed, height) {
  const g = jitter(new THREE.ConeGeometry(1.45, height, 6, 3).rotateX(Math.PI).translate(0, -height / 2 - 0.55, 0), 0.45, seed).toNonIndexed();
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c1 = new THREE.Color('#8b5a34'), c2 = new THREE.Color('#6d5d55'), c3 = new THREE.Color('#4b4a57'), tc = new THREE.Color();
  const r = rng(seed + 9);
  for (let i = 0; i < pos.count; i += 3) {
    const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const t = THREE.MathUtils.clamp((-0.55 - y) / height, 0, 1);
    tc.copy(c1).lerp(c2, Math.min(1, t * 2)).lerp(c3, Math.max(0, t * 2 - 1)).offsetHSL(0, 0, (r() - 0.5) * 0.05);
    for (let j = 0; j < 3; j++) col.set([tc.r, tc.g, tc.b], (i + j) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

export function buildIsland(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const vc = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const CAP = GRID_W * GRID_H;

  // ----- Land tiles (instanced Kenney tiles; route cells use the dirt tile) -----
  let theme = 'grass';
  const tileGeo = (name) => geometry(name).clone().scale(TILE, 1.4, TILE).translate(0, name.includes('dirt') ? -0.2 : -0.28, 0);
  const grassGeo = tileGeo('tile');
  const GEO = {
    grass: { grass: grassGeo, path: null, trees: null, stones: null },
    snow: { grass: tileGeo('snow-tile'), path: tileGeo('snow-tile-dirt'), trees: [geometry('snow-detail-tree'), geometry('snow-detail-tree-large')], stones: geometry('snow-detail-rocks') },
  };
  const grass = new THREE.InstancedMesh(grassGeo, mats.td, CAP);
  grass.receiveShadow = true;
  const pathGeo = tileGeo('tile-dirt');
  GEO.grass.path = pathGeo;
  const path = new THREE.InstancedMesh(pathGeo, mats.road, CAP);
  path.receiveShadow = true;
  const dirtGeo = new THREE.BoxGeometry(TILE * 0.995, 0.45, TILE * 0.995).translate(0, -0.5, 0);
  const dirt = new THREE.InstancedMesh(dirtGeo, new THREE.MeshLambertMaterial({ color: '#b87448', flatShading: true }), CAP);
  dirt.receiveShadow = true;
  const rockGeos = [makeRockGeometry(1, 2.4), makeRockGeometry(2, 3.6), makeRockGeometry(3, 5)];
  const rocks = rockGeos.map((g) => { return new THREE.InstancedMesh(g, vc, CAP); }); // under the island: nothing below to shade
  root.add(grass, path, dirt, ...rocks);

  // Feature dressing
  const swampGeo = new THREE.CircleGeometry(0.75, 10).rotateX(-Math.PI / 2);
  const swamp = new THREE.InstancedMesh(swampGeo, new THREE.MeshStandardMaterial({ color: '#4f6f3a', roughness: 0.15, metalness: 0.1, emissive: '#1b2a12', emissiveIntensity: 0.6 }), CAP * 2);
  const vein = new THREE.InstancedMesh(geometry('detail-crystal'), mats.vein, CAP * 3);
  const windGeo = new THREE.TorusGeometry(0.6, 0.05, 4, 20, Math.PI * 1.3).rotateX(-Math.PI / 2);
  const wind = new THREE.InstancedMesh(windGeo, new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0.8, depthWrite: false }), CAP * 2);
  const treeGeos = [geometry('detail-tree'), geometry('detail-tree-large')];
  const trees = treeGeos.map((g) => { const m = new THREE.InstancedMesh(g, mats.td, CAP * 3); m.castShadow = true; m.receiveShadow = true; return m; });
  GEO.grass.trees = treeGeos;
  GEO.grass.stones = geometry('detail-rocks');
  const stones = new THREE.InstancedMesh(geometry('detail-rocks'), mats.td, CAP);
  stones.castShadow = true; stones.receiveShadow = true;
  const blade = new THREE.ConeGeometry(0.06, 0.45, 3).translate(0, 0.22, 0);
  const tuftGeo = mergeGeometries([blade.clone().rotateZ(0.25), blade.clone().rotateZ(-0.25).translate(0.08, 0, 0), blade.clone().translate(0.04, 0.04, 0.06)]);
  const windTime = { value: 0 };
  const tuftMat = new THREE.MeshLambertMaterial({ color: '#4f9a3a', flatShading: true });
  tuftMat.onBeforeCompile = (sh) => {
    sh.uniforms.windTime = windTime;
    sh.vertexShader = 'uniform float windTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
      float sway = sin(windTime * 2.2 + ip.x * 0.45 + ip.z * 0.3) * 0.5 + sin(windTime * 3.7 + ip.x) * 0.2;
      transformed.x += sway * 0.22 * max(position.y, 0.0);
      transformed.z += sway * 0.1 * max(position.y, 0.0);`);
  };
  const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, CAP * 5);
  const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.09, 0), new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true, emissive: '#222' }), CAP * 2);
  root.add(swamp, vein, wind, ...trees, stones, tufts, flowers);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), eul = new THREE.Euler();
  const col = new THREE.Color();
  const fcol = ['#ffd84a', '#ff8fb1', '#ffffff', '#b99cff', '#ff9f5a'];
  const known = new Map(); // cell index -> rise start time
  let boardRef = null, version = -1, animating = false;

  function cellRand(i, k) { return rng(i * 97 + k * 13 + 5)(); }

  function rebuild(now) {
    const b = boardRef;
    const counts = { grass: 0, path: 0, rock: [0, 0, 0], swamp: 0, vein: 0, wind: 0, tree: [0, 0], tuft: 0, flower: 0, stone: 0 };
    animating = false;
    const onRoute = new Set((b.route || []).map((p) => b.idx(p.c, p.r)));
    for (let r = 0; r < GRID_H; r++) for (let c = 0; c < GRID_W; c++) {
      const i = b.idx(c, r);
      if (!b.land[i]) continue;
      if (!known.has(i)) known.set(i, boardRef.initial ? -10 : now);
      const k = Math.min(1, (now - known.get(i)) / 0.9);
      if (k < 1) animating = true;
      const rise = (1 - k) * (1 - k) * -7;
      const bob = k < 1 ? Math.sin(k * Math.PI) * 0.25 : 0;
      const { x, z } = tileToWorld(c, r);
      const y = rise + bob;
      const f = b.feat[i];
      m4.makeTranslation(x, y, z);
      const road = onRoute.has(i);
      col.set(f === 'swamp' ? '#b9c99a' : f === 'wind' ? '#e4fbff' : f === 'vein' ? '#efe2ff' : (c + r) % 2 ? '#ffffff' : theme === 'snow' ? '#eef3ff' : '#eef6ea');
      if (road) {
        path.setMatrixAt(counts.path, m4);
        path.setColorAt(counts.path++, col.set(theme === 'snow' ? ((c + r) % 2 ? '#dfe4ee' : '#d3d9e6') : (c + r) % 2 ? '#fff4dc' : '#f3e4c4'));
      } else {
        grass.setMatrixAt(counts.grass, m4);
        grass.setColorAt(counts.grass++, col);
      }
      dirt.setMatrixAt(counts.grass + counts.path - 1, m4);
      const v = Math.floor(cellRand(i, 1) * 3);
      q.setFromEuler(eul.set(0, Math.floor(cellRand(i, 2) * 6) * (Math.PI / 3), 0));
      sc.set(1, 0.8 + cellRand(i, 3) * 0.5, 1);
      rocks[v].setMatrixAt(counts.rock[v]++, m4.compose(pv.set(x, y, z), q, sc));

      if (f === 'forest') {
        const spots = [[-0.45, 0.4], [0.5, -0.3], [0.35, 0.55]];
        for (let t = 0; t < 3; t++) {
          const kind = t === 0 || cellRand(i, 10 + t) < 0.45 ? 1 : 0;
          q.setFromEuler(eul.set(0, cellRand(i, 12 + t) * 6.28, 0));
          sc.setScalar((kind ? 2.9 : 2.6) * (0.85 + cellRand(i, 14 + t) * 0.3));
          pv.set(x + spots[t][0] + (cellRand(i, 16 + t) - 0.5) * 0.25, y, z + spots[t][1] + (cellRand(i, 19 + t) - 0.5) * 0.25);
          trees[kind].setMatrixAt(counts.tree[kind]++, m4.compose(pv, q, sc));
        }
      } else if (f === 'swamp') {
        for (let t = 0; t < 2; t++) {
          sc.setScalar(t ? 0.55 : 0.9);
          swamp.setMatrixAt(counts.swamp++, m4.compose(pv.set(x + (t ? 0.45 : -0.2), y + 0.012 + t * 0.002, z + (t ? -0.45 : 0.15)), q.identity(), sc));
        }
      } else if (f === 'vein') {
        for (const [dx, dz, k] of [[0.6, -0.55, 3], [0.25, -0.75, 2.2], [0.78, -0.2, 2]]) {
          q.setFromEuler(eul.set((cellRand(i, 21) - 0.5) * 0.4, cellRand(i, 20 + k) * 6, (cellRand(i, 22) - 0.5) * 0.4));
          vein.setMatrixAt(counts.vein++, m4.compose(pv.set(x + dx, y, z + dz), q, sc.setScalar(k)));
        }
      } else if (f === 'wind') {
        for (let t = 0; t < 2; t++) {
          sc.setScalar(t ? 0.6 : 1);
          wind.setMatrixAt(counts.wind++, m4.compose(pv.set(x, y + 0.2 + t * 0.25, z), q.setFromEuler(eul.set(0, t * 2, 0)), sc));
        }
      }
      if (f !== 'forest' && !b.isSpecial(c, r) && !road) {
        if (!f && cellRand(i, 60) < 0.14) {
          const ex = (cellRand(i, 61) < 0.5 ? -1 : 1) * 0.65, ez = (cellRand(i, 62) - 0.5) * 1.3;
          q.setFromEuler(eul.set(0, cellRand(i, 63) * 6, 0));
          stones.setMatrixAt(counts.stone++, m4.compose(pv.set(x + ex, y, z + ez), q, sc.setScalar(1.6 + cellRand(i, 64) * 0.8)));
        }
        for (let t = 0; t < 2; t++) {
          const a = cellRand(i, 30 + t), d = cellRand(i, 40 + t);
          // Keep tufts toward tile edges so towers and enemies stand on clear ground.
          const ex = (a - 0.5) * 1.8, ez = (d - 0.5) * 1.8;
          if (Math.abs(ex) < 0.5 && Math.abs(ez) < 0.5) continue;
          q.setFromEuler(eul.set(0, a * 6, 0));
          sc.setScalar(0.7 + d * 0.6);
          tufts.setMatrixAt(counts.tuft++, m4.compose(pv.set(x + ex, y, z + ez), q, sc));
        }
        if (cellRand(i, 50) < 0.45) {
          const ex = (cellRand(i, 51) - 0.5) * 1.7, ez = (cellRand(i, 52) - 0.5) * 1.7;
          sc.setScalar(0.8 + cellRand(i, 53) * 0.5);
          flowers.setMatrixAt(counts.flower, m4.compose(pv.set(x + ex, y + 0.1, z + ez), q.identity(), sc));
          flowers.setColorAt(counts.flower++, col.set(fcol[Math.floor(cellRand(i, 54) * fcol.length)]));
        }
      }
    }
    grass.count = counts.grass;
    path.count = counts.path;
    dirt.count = counts.grass + counts.path;
    stones.count = counts.stone;
    stones.instanceMatrix.needsUpdate = true;
    path.instanceMatrix.needsUpdate = true;
    if (path.instanceColor) path.instanceColor.needsUpdate = true;
    rocks.forEach((m, k) => { m.count = counts.rock[k]; m.instanceMatrix.needsUpdate = true; });
    trees.forEach((m, k) => { m.count = counts.tree[k]; m.instanceMatrix.needsUpdate = true; });
    swamp.count = counts.swamp; vein.count = counts.vein; wind.count = counts.wind;
    tufts.count = theme === 'snow' ? 0 : counts.tuft; flowers.count = theme === 'grass' ? counts.flower : theme === 'autumn' ? Math.floor(counts.flower / 2) : 0;
    for (const m of [grass, dirt, swamp, vein, wind, tufts, flowers]) m.instanceMatrix.needsUpdate = true;
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
    if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
    for (const m of [grass, path, dirt, stones, ...rocks, ...trees, swamp, vein, wind, tufts, flowers]) { m.visible = m.count > 0; m.computeBoundingSphere(); }
  }

  function placeLandmarks(board) {
    portal.position.set(board.portalWorld.x - 0.6, 0, board.portalWorld.z);
    crystal.position.set(board.crystalWorld.x, 0, board.crystalWorld.z);
    api.crystalPos.copy(crystal.position).setY(2.6);
    api.portalPos.copy(portal.position).setY(2);
    // Waterfall pours from under the southern edge of the middle of the starting land.
    let best = null;
    for (let c = 7; c <= 11; c++) for (let r = GRID_H - 1; r >= 0; r--) {
      if (board.isLand(c, r)) { if (!best || r > best.r) best = { c, r }; break; }
    }
    if (best) {
      const w = tileToWorld(best.c, best.r);
      falls.position.set(w.x, 0, w.z + 1.02);
      falls.visible = true;
    } else falls.visible = false;
  }

  let lastNow = 0;
  function syncBoard(board, now) {
    lastNow = now;
    if (board !== boardRef) {
      boardRef = board;
      placeLandmarks(board);
      known.clear();
      board.initial = true;
      version = -1;
    }
    if (board.version !== version || animating) {
      rebuild(now);
      version = board.version;
      board.initial = false;
    }
  }

  // ----- Clouds: smooth puffs shaded by height, so they stay soft from every side -----
  const puff = (r, x, y, z) => new THREE.IcosahedronGeometry(r, 2).translate(x, y, z);
  const cloudGeos = [
    mergeGeometries([puff(2.2, 0, 0.3, 0), puff(1.7, 2.3, -0.2, 0.4), puff(1.5, -2.2, -0.3, -0.2), puff(1.2, 0.8, 1.3, -0.7), puff(1.1, 3.8, -0.6, 0), puff(0.9, -3.6, -0.7, 0.3)]),
    mergeGeometries([puff(1.9, 0, 0, 0), puff(1.4, 1.9, -0.1, -0.5), puff(1.6, -1.7, 0.3, 0.4), puff(1.0, -3.1, -0.4, 0)]),
  ];
  cloudGeos.forEach((g) => g.scale(1, 0.66, 1));
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: { lit: { value: new THREE.Color('#ffffff') }, shade: { value: new THREE.Color('#b9d3f2') }, haze: { value: new THREE.Color('#cfe5f7') }, sunDir: { value: new THREE.Vector3(0.5, 0.75, 0.4).normalize() } },
    vertexShader: `varying vec3 vN; varying float vD;
      void main(){
        mat4 m = modelMatrix * instanceMatrix;
        vN = normalize(mat3(m) * normal);
        vec4 mv = viewMatrix * m * vec4(position, 1.0);
        vD = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 lit; uniform vec3 shade; uniform vec3 haze; uniform vec3 sunDir; varying vec3 vN; varying float vD;
      void main(){
        float k = smoothstep(-0.55, 0.75, dot(normalize(vN), sunDir));
        vec3 col = mix(shade, lit, k);
        gl_FragColor = vec4(mix(col, haze, smoothstep(45.0, 170.0, vD) * 0.85), 1.0);
      }`,
  });
  const clouds = new THREE.Group();
  const cr = rng(31);
  const cloudList = [[], []];
  const placeCloud = (x, y, z, k, flat = 1) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    o.scale.set(k, k * flat, k);
    o.rotation.y = cr() * 6;
    o.updateMatrix();
    cloudList[cr() < 0.5 ? 0 : 1].push(o.matrix.clone());
  };
  // A ring of drifting clouds, and a broken sea of them far below.
  for (let i = 0; i < 20; i++) { const th = cr() * 6.283, rad = 58 + cr() * 60; placeCloud(Math.cos(th) * rad, -16 + cr() * 14, Math.sin(th) * rad, 1.4 + cr() * 1.8); }
  for (let i = 0; i < 46; i++) { const th = i * 2.4, rad = 10 + Math.sqrt(i / 46) * 110; placeCloud(Math.cos(th) * rad, -32 - cr() * 8, Math.sin(th) * rad, 2.6 + cr() * 2.6, 0.7); }
  cloudList.forEach((list, k) => {
    const m = new THREE.InstancedMesh(cloudGeos[k], cloudMat, list.length);
    list.forEach((mx, i) => m.setMatrixAt(i, mx));
    m.frustumCulled = false;
    clouds.add(m);
  });
  scene.add(clouds);

  // ----- Distant islets built from the same tiles, trees and rocks as the main island -----
  const islets = [];
  const ISLETS = [[-46, 2, -34, 2], [44, -5, -30, 3], [48, 3, 26, 2], [-50, -7, 24, 3], [4, 5, -56, 3], [70, -10, -4, 2], [-74, -4, -6, 2]];
  ISLETS.forEach(([x, y, z], i) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = i * 1.3;
    g.userData = { y, phase: i * 1.7 };
    islets.push(g);
    scene.add(g);
  });
  function buildIslets() {
    const kit = GEO[theme === 'snow' ? 'snow' : 'grass'];
    const surface = theme === 'autumn' ? mats.autumn : mats.td;
    islets.forEach((g, i) => {
      for (const m of g.children) m.geometry.dispose();
      g.clear();
      const r = rng(41 + i * 17), R = ISLETS[i][3];
      const top = [], under = [];
      const put = (geo, px, py, pz, k, rot = 0) => top.push(geo.clone().scale(k, k, k).rotateY(rot).translate(px, py, pz));
      for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
        const d = Math.hypot(a, b);
        if (d > R + 0.2 || (d > R - 0.6 && r() < 0.35)) continue;
        const px = a * TILE, pz = b * TILE;
        put(kit.grass, px, 0, pz, 1);
        under.push(rockGeos[Math.floor(r() * 3)].clone().scale(1, 0.5 + (R - d) * 0.75, 1).translate(px, 0, pz));
        const q = r();
        if (q < 0.45) { put(kit.trees[1], px + (r() - 0.5) * 0.8, 0, pz + (r() - 0.5) * 0.8, 3, r() * 6); if (r() < 0.6) put(kit.trees[0], px + 0.6, 0, pz - 0.5, 2.6, r() * 6); }
        else if (q < 0.6) put(kit.stones, px, 0, pz, 2.4, r() * 6);
      }
      // Some islets keep the ruin of an old watchtower.
      if (i % 3 === 1) { put(geometry('tower-round-bottom-a'), 0, 0, 0, 2); put(geometry('tower-round-top-a'), 0, 1.2, 0, 2, 0.5); }
      g.add(new THREE.Mesh(mergeGeometries(top), surface), new THREE.Mesh(mergeGeometries(under), vc));
      for (const u of [...top, ...under]) u.dispose();
    });
  }
  buildIslets();

  // ----- Enemy portal -----
  const portal = new THREE.Group();
  const stone = new THREE.MeshLambertMaterial({ color: '#6f6878', flatShading: true });
  const pillarG = jitter(new THREE.BoxGeometry(0.7, 4.0, 0.7, 1, 3, 1), 0.1, 51);
  const p1 = new THREE.Mesh(pillarG, stone); p1.position.set(0, 2.0, -1.6);
  const p2 = new THREE.Mesh(pillarG, stone); p2.position.set(0, 2.0, 1.6);
  const lintel = new THREE.Mesh(jitter(new THREE.BoxGeometry(0.9, 0.7, 4.3, 1, 1, 3), 0.1, 52), stone); lintel.position.y = 4.15;
  const arch = new THREE.Group();
  [p1, p2, lintel].forEach((m) => { m.castShadow = true; arch.add(m); });
  portal.add(bake(arch));
  const swirlMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float time; varying vec2 vUv;
      void main(){
        vec2 p = vUv - 0.5; p.y *= 0.9;
        float r = length(p) * 2.0; float a = atan(p.y, p.x);
        float sw = sin(a * 3.0 + r * 9.0 - time * 3.0) * 0.5 + 0.5;
        float mask = smoothstep(1.0, 0.75, r);
        vec3 col = mix(vec3(0.35, 0.05, 0.6), vec3(1.0, 0.45, 1.0), sw * (1.0 - r));
        gl_FragColor = vec4(col * 1.25 * mask, mask * (0.65 + sw * 0.35));
      }`,
  });
  const swirl = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 3.6), swirlMat);
  swirl.position.y = 1.95;
  swirl.rotation.y = Math.PI / 2;
  portal.add(swirl);
  const portalLight = new THREE.PointLight('#c45bff', 18, 12, 1.6);
  portalLight.position.set(1, 2.2, 0);
  portal.add(portalLight);
  root.add(portal);

  // ----- Sky crystal -----
  const crystal = new THREE.Group();
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#d9d2c3', flatShading: true, roughness: 0.8 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#e0b04a', metalness: 0.7, roughness: 0.35, flatShading: true });
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.45, 8), plinthMat); base1.position.y = 0.22;
  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 0.5, 8), plinthMat); base2.position.y = 0.67;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.07, 6, 24), goldMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.95;
  const plinth = new THREE.Group();
  [base1, base2, ring].forEach((m) => { m.castShadow = true; m.receiveShadow = true; plinth.add(m); });
  crystal.add(bake(plinth));
  const gemMat = new THREE.MeshStandardMaterial({ color: '#8fe9ff', emissive: '#2fc4ff', emissiveIntensity: 0.8, flatShading: true, roughness: 0.15, metalness: 0.1 });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0).scale(1, 1.9, 1), gemMat);
  gem.position.y = 2.6;
  gem.castShadow = true;
  crystal.add(gem);
  const shards = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const sh = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0).scale(1, 1.8, 1), gemMat);
    sh.position.set(Math.cos(a) * 1.3, Math.sin(i * 1.9) * 0.2, Math.sin(a) * 1.3);
    shards.add(sh);
  }
  crystal.add(bake(shards));
  const crystalLight = new THREE.PointLight('#5fd6ff', 22, 14, 1.5);
  crystalLight.position.y = 2.6;
  crystal.add(crystalLight);
  root.add(crystal);

  // ----- Waterfall spilling off the island into the clouds -----
  const falls = new THREE.Group();
  const fallMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float time; varying vec2 vUv;
      float n(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        float y = vUv.y;
        float streak = sin(vUv.x * 40.0 + n(vec2(floor(vUv.x * 40.0), 1.0)) * 6.0) * 0.5 + 0.5;
        float flow = fract(y * 3.0 + time * 1.6 + n(vec2(floor(vUv.x * 24.0), 2.0)));
        float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        float fade = smoothstep(0.0, 0.5, y);
        vec3 col = mix(vec3(0.55, 0.82, 1.0), vec3(1.0), smoothstep(0.55, 1.0, flow) * 0.8 + streak * 0.15);
        gl_FragColor = vec4(col, edge * fade * (0.55 + 0.3 * flow));
      }`,
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 24, 1, 1).translate(0, -12.3, 0), fallMat);
  falls.add(sheet);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.6), new THREE.MeshStandardMaterial({ color: '#8fd6ff', emissive: '#3a9ad6', emissiveIntensity: 0.4, roughness: 0.1 }));
  lip.position.set(0, -0.05, -0.25);
  falls.add(lip);
  root.add(falls);

  // ----- Birds circling the island -----
  const birds = [];
  const birdMat = new THREE.MeshStandardMaterial({ color: '#fff8ef', flatShading: true, side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -0.18), new THREE.Vector3(0, 0, 0.22), new THREE.Vector3(0.75, 0, 0)]);
  wingGeo.computeVertexNormals();
  const br = rng(77);
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group();
    const wl = new THREE.Object3D(), wr = new THREE.Object3D();
    wr.scale.x = -1;
    g.add(wl, wr);
    g.userData = { r: 18 + br() * 14, h: 7 + br() * 8, speed: (0.12 + br() * 0.08) * (i % 3 ? 1 : -1), phase: br() * 6.28, wl, wr };
    g.scale.setScalar(0.9 + br() * 0.5);
    birds.push(g);
  }
  const birdBodies = new THREE.InstancedMesh(new THREE.ConeGeometry(0.12, 0.6, 4).rotateX(Math.PI / 2), birdMat, birds.length);
  const birdWings = new THREE.InstancedMesh(wingGeo, birdMat, birds.length * 2);
  birdBodies.frustumCulled = birdWings.frustumCulled = false;
  scene.add(birdBodies, birdWings);

  // ----- Banners beside the crystal -----
  const flags = [];
  const poleMat = new THREE.MeshStandardMaterial({ color: '#6e4526', flatShading: true });
  const clothMat = new THREE.MeshStandardMaterial({ color: '#2f80ed', side: THREE.DoubleSide, flatShading: true, roughness: 0.8 });
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.2, 6).translate(0, 1.6, 0), poleMat);
    pole.castShadow = true;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshStandardMaterial({ color: '#e3b24b', metalness: 0.7, roughness: 0.3 }));
    knob.position.y = 3.25;
    const geo = new THREE.PlaneGeometry(1.1, 0.7, 10, 2).translate(0.55, 0, 0);
    const cloth = new THREE.Mesh(geo, clothMat);
    cloth.position.y = 2.75;
    cloth.castShadow = true;
    g.add(pole, knob, cloth);
    g.position.set(-0.75, 0, side * 0.82);
    g.userData = { cloth, base: geo.attributes.position.array.slice(), side };
    flags.push(g);
  }

  // Falling snow or leaves, depending on the region.
  const FALL = 260;
  const fallGeo = new THREE.BufferGeometry();
  const fallPos = new Float32Array(FALL * 3), fallVel = new Float32Array(FALL * 2);
  for (let i = 0; i < FALL; i++) {
    fallPos.set([(Math.random() - 0.5) * 50, Math.random() * 18, (Math.random() - 0.5) * 34], i * 3);
    fallVel.set([0.6 + Math.random(), Math.random() * 6.28], i * 2);
  }
  fallGeo.setAttribute('position', new THREE.BufferAttribute(fallPos, 3));
  const fallPts = new THREE.Points(fallGeo, new THREE.PointsMaterial({ size: 0.22, color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }));
  fallPts.visible = false;
  fallPts.frustumCulled = false;
  root.add(fallPts);

  const CLOUD_KEYS = { lit: ['#ffffff', '#ffd9c4', '#5f72b0'], shade: ['#b4d0f0', '#b48bb8', '#232f5e'], haze: ['#cfe5f7', '#e8a088', '#202a55'] };
  const tmpCol = new THREE.Color();
  let health = 1;
  function update(time, dt) {
    windTime.value = time;
    if (fallPts.visible) {
      const leaves = theme === 'autumn';
      for (let i = 0; i < FALL; i++) {
        const v = fallVel[i * 2], ph = fallVel[i * 2 + 1];
        fallPos[i * 3 + 1] -= v * dt * (leaves ? 1.1 : 1.6);
        fallPos[i * 3] += Math.sin(time * (leaves ? 1.6 : 0.8) + ph) * dt * (leaves ? 1.4 : 0.6) + dt * 0.5;
        if (fallPos[i * 3 + 1] < -6) { fallPos[i * 3 + 1] = 14 + Math.random() * 4; fallPos[i * 3] = (Math.random() - 0.5) * 50; }
        if (fallPos[i * 3] > 25) fallPos[i * 3] -= 50;
      }
      fallGeo.attributes.position.needsUpdate = true;
    }
    fallMat.uniforms.time.value = time;
    birds.forEach((b, i) => {
      const u = b.userData;
      const a = time * u.speed + u.phase;
      b.position.set(Math.cos(a) * u.r, u.h + Math.sin(time * 0.7 + u.phase) * 1.2, Math.sin(a) * u.r);
      b.rotation.y = -a + (u.speed > 0 ? Math.PI : 0);
      const f = Math.sin(time * 9 + u.phase) * 0.7;
      u.wl.rotation.z = f; u.wr.rotation.z = -f;
      b.updateMatrixWorld();
      birdBodies.setMatrixAt(i, b.matrixWorld);
      birdWings.setMatrixAt(i * 2, u.wl.matrixWorld);
      birdWings.setMatrixAt(i * 2 + 1, u.wr.matrixWorld);
    });
    birdBodies.instanceMatrix.needsUpdate = birdWings.instanceMatrix.needsUpdate = true;
    for (const f of flags) {
      const { cloth, base } = f.userData;
      const pos = cloth.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3];
        pos.array[i * 3 + 2] = base[i * 3 + 2] + Math.sin(time * 4 - x * 4 + f.userData.side) * 0.12 * x;
        pos.array[i * 3 + 1] = base[i * 3 + 1] - x * 0.05 * (1 + Math.sin(time * 2.3 + x));
      }
      pos.needsUpdate = true;
      cloth.geometry.computeVertexNormals();
    }
    swirlMat.uniforms.time.value = time;
    clouds.rotation.y += dt * 0.006;
    for (const g of islets) g.position.y = g.userData.y + Math.sin(time * 0.5 + g.userData.phase) * 0.6;
    gem.position.y = 2.6 + Math.sin(time * 1.6) * 0.2;
    gem.rotation.y += dt * 0.7;
    shards.rotation.y = -time * 0.9;
    shards.position.y = 2.5 + Math.sin(time * 2) * 0.25;
    const flicker = health < 0.35 ? 0.6 + Math.random() * 0.4 : 1;
    gemMat.emissiveIntensity = (0.25 + 0.55 * health) * flicker;
    crystalLight.intensity = (6 + 16 * health) * flicker;
    portalLight.intensity = 14 + Math.sin(time * 3) * 4;
    wind.rotation.y = 0;
    if (wind.count) wind.material.opacity = 0.5 + Math.sin(time * 4) * 0.3;
  }

  for (const f of flags) crystal.add(f);
  const api = {
    root, update, syncBoard,
    setCrystalHealth(h) { health = h; },
    crystalPos: new THREE.Vector3(),
    portalPos: new THREE.Vector3(),
    // Clouds follow the hour: white by day, peach at sunset, slate blue at night.
    setTime(k) {
      const t = Math.min(1.999, k * 2), i = Math.floor(t), f = t - i;
      const u = cloudMat.uniforms;
      for (const [name, set] of Object.entries(CLOUD_KEYS)) u[name].value.set(set[i]).lerp(tmpCol.set(set[i + 1]), f);
    },
    // Region look: grass (the kit as it is), autumn (recoloured leaves) or snow (snow tiles).
    setTheme(t) {
      if (t === theme) return;
      theme = t;
      const g = GEO[t === 'snow' ? 'snow' : 'grass'];
      const m = t === 'autumn' ? mats.autumn : mats.td;
      grass.geometry = g.grass; path.geometry = g.path; stones.geometry = g.stones;
      trees.forEach((tr, k) => { tr.geometry = g.trees[k]; tr.material = m; });
      grass.material = m; stones.material = m;
      buildIslets();
      tuftMat.color.set(t === 'autumn' ? '#c98a32' : '#4f9a3a');
      dirt.material.color.set(t === 'snow' ? '#9fb3c8' : '#b87448');
      fallPts.visible = t !== 'grass';
      fallPts.material.color.set(t === 'autumn' ? '#ff9a3a' : '#ffffff');
      fallPts.material.size = t === 'autumn' ? 0.32 : 0.22;
      version = -1;
      if (boardRef) syncBoard(boardRef, lastNow);
    },
  };
  return api;
}
