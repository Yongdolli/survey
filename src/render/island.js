// The floating island: terrain, path, decorations, water, clouds, portal and crystal.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAP, GRID_W, GRID_H, tileToWorld, rng } from '../game/map.js';
import { TILE } from '../game/data.js';

const A = 22.5, B = 16.5, N = 4.5;
export function islandRadius(theta, a = A, b = B) {
  const c = Math.abs(Math.cos(theta)) / a, s = Math.abs(Math.sin(theta)) / b;
  return Math.pow(Math.pow(c, N) + Math.pow(s, N), -1 / N);
}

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

export function makeTreeGeometry(kind) {
  const parts = [];
  if (kind === 'pine') {
    parts.push(colored(new THREE.CylinderGeometry(0.12, 0.18, 0.9, 6).translate(0, 0.45, 0), '#6b4426'));
    parts.push(colored(new THREE.ConeGeometry(0.95, 1.4, 7).translate(0, 1.3, 0), '#2f7d4a'));
    parts.push(colored(new THREE.ConeGeometry(0.72, 1.15, 7).translate(0, 1.95, 0), '#3a9257'));
    parts.push(colored(new THREE.ConeGeometry(0.45, 0.9, 7).translate(0, 2.55, 0), '#48a764'));
  } else {
    parts.push(colored(new THREE.CylinderGeometry(0.13, 0.2, 1.0, 6).translate(0, 0.5, 0), '#7a4c2a'));
    parts.push(colored(jitter(new THREE.IcosahedronGeometry(0.95, 0), 0.25, 3).translate(0, 1.55, 0), '#4f9e3f'));
    parts.push(colored(jitter(new THREE.IcosahedronGeometry(0.62, 0), 0.2, 5).translate(0.35, 2.2, 0.15), '#68b84b'));
  }
  return mergeGeometries(parts);
}

export function buildIsland(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const vc = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });

  // ----- Grass top -----
  const shape = new THREE.Shape();
  const SEG = 120;
  for (let i = 0; i <= SEG; i++) {
    const th = (i / SEG) * Math.PI * 2;
    const r = islandRadius(th);
    const x = Math.cos(th) * r, y = Math.sin(th) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  const depth = 1.4, bevel = 0.35;
  const topGeo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: 0.45, bevelSegments: 2, curveSegments: 4 });
  topGeo.rotateX(-Math.PI / 2);
  topGeo.translate(0, -(depth + bevel), 0);
  const top = new THREE.Mesh(topGeo, [
    new THREE.MeshStandardMaterial({ color: '#6cb24c', roughness: 0.95, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: '#8a5a36', roughness: 1, flatShading: true }),
  ]);
  top.receiveShadow = true;
  root.add(top);

  // ----- Rocky underside: an inverted mountain shaped like the island -----
  const under = new THREE.ConeGeometry(1, 16, 64, 8, true);
  under.rotateX(Math.PI);
  under.translate(0, -8 - 1.6, 0);
  {
    const pos = under.attributes.position;
    const r = rng(11);
    const noise = new Map();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const rad = Math.hypot(x, z);
      const th = Math.atan2(z, x);
      const k = `${th.toFixed(2)},${y.toFixed(2)}`;
      if (!noise.has(k)) noise.set(k, [r(), r()]);
      const [n1, n2] = noise.get(k);
      const edge = islandRadius(th) + 0.4;
      const depthT = (-1.6 - y) / 16; // 0 at top, 1 at tip
      const shrink = rad * (1 - 0.12 * Math.sin(depthT * 3.1)) * (0.92 + n1 * 0.16);
      const top0 = y > -1.7;
      pos.setXYZ(i, Math.cos(th) * edge * (top0 ? rad : shrink), y + (top0 ? 0 : (n2 - 0.5) * 1.2), Math.sin(th) * edge * (top0 ? rad : shrink));
    }
    const g = under.toNonIndexed();
    const p2 = g.attributes.position;
    const col = new Float32Array(p2.count * 3);
    const c1 = new THREE.Color('#8b5a34'), c2 = new THREE.Color('#6d5d55'), c3 = new THREE.Color('#4b4a57');
    const tmpC = new THREE.Color();
    for (let i = 0; i < p2.count; i += 3) {
      const y = (p2.getY(i) + p2.getY(i + 1) + p2.getY(i + 2)) / 3;
      const t = THREE.MathUtils.clamp((-1.6 - y) / 14, 0, 1);
      tmpC.copy(c1).lerp(c2, Math.min(1, t * 2)).lerp(c3, Math.max(0, t * 2 - 1));
      // Horizontal strata bands
      const band = Math.sin(y * 2.3) * 0.05;
      tmpC.offsetHSL(0, 0, band + (r() - 0.5) * 0.04);
      for (let j = 0; j < 3; j++) col.set([tmpC.r, tmpC.g, tmpC.b], (i + j) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    const underside = new THREE.Mesh(g, vc);
    underside.castShadow = true;
    root.add(underside);
  }

  // Hanging rocks under the island
  const hang = new THREE.Group();
  const rr = rng(21);
  for (let i = 0; i < 10; i++) {
    const th = rr() * Math.PI * 2, d = 0.4 + rr() * 0.5;
    const rad = islandRadius(th) * d;
    const h = 2 + rr() * 4;
    const g = jitter(new THREE.ConeGeometry(0.6 + rr() * 0.8, h, 6), 0.3, i + 40).rotateX(Math.PI);
    const m = new THREE.Mesh(colored(g, '#5b5257'), vc);
    m.position.set(Math.cos(th) * rad, -3 - (1 - d) * 6 - h / 2, Math.sin(th) * rad);
    hang.add(m);
  }
  root.add(hang);

  // ----- Tile plates: soft checker on buildable tiles, dirt on the path -----
  const plateGeo = new THREE.BoxGeometry(TILE * 0.96, 0.08, TILE * 0.96);
  const buildable = [], path = [];
  for (let r = 0; r < GRID_H; r++) for (let c = 0; c < GRID_W; c++) {
    if (MAP.pathTiles.has(MAP.key(c, r))) path.push([c, r]);
    else if (MAP.isBuildable(c, r)) buildable.push([c, r]);
  }
  const plates = new THREE.InstancedMesh(plateGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), buildable.length);
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  buildable.forEach(([c, r], i) => {
    const { x, z } = tileToWorld(c, r);
    m4.makeTranslation(x, -0.02, z);
    plates.setMatrixAt(i, m4);
    col.set((c + r) % 2 ? '#79c157' : '#71b84f');
    plates.setColorAt(i, col);
  });
  plates.receiveShadow = true;
  root.add(plates);

  const pathGeo = new THREE.BoxGeometry(TILE, 0.14, TILE);
  const pathMesh = new THREE.InstancedMesh(pathGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), path.length + 2);
  const pr = rng(3);
  path.forEach(([c, r], i) => {
    const { x, z } = tileToWorld(c, r);
    m4.makeTranslation(x, -0.02, z);
    pathMesh.setMatrixAt(i, m4);
    col.set('#d8b07a').offsetHSL(0, 0, (pr() - 0.5) * 0.06);
    pathMesh.setColorAt(i, col);
  });
  // Path continues off the island edge toward the portal.
  const s = tileToWorld(0, 2);
  [1, 2].forEach((k, j) => {
    m4.makeTranslation(s.x - TILE * k, -0.02, s.z);
    pathMesh.setMatrixAt(path.length + j, m4);
    pathMesh.setColorAt(path.length + j, col.set('#cfa772'));
  });
  pathMesh.receiveShadow = true;
  root.add(pathMesh);

  // Pebbles along path edges
  const pebbleGeo = jitter(new THREE.DodecahedronGeometry(0.16, 0), 0.06, 9);
  const pebbles = new THREE.InstancedMesh(pebbleGeo, new THREE.MeshStandardMaterial({ color: '#b9ad9c', flatShading: true, roughness: 1 }), 260);
  let pn = 0;
  const q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), eul = new THREE.Euler();
  for (const [c, r] of path) {
    const { x, z } = tileToWorld(c, r);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (MAP.pathTiles.has(MAP.key(c + dc, r + dr))) continue;
      for (let k = 0; k < 3 && pn < 260; k++) {
        const along = (pr() - 0.5) * TILE * 0.9;
        pv.set(x + dc * TILE * 0.5 + (dr ? along : 0), 0.04, z + dr * TILE * 0.5 + (dc ? along : 0));
        q.setFromEuler(eul.set(pr() * 3, pr() * 3, pr() * 3));
        const s2 = 0.6 + pr() * 0.9;
        sc.set(s2, s2 * 0.7, s2);
        pebbles.setMatrixAt(pn++, m4.compose(pv, q, sc));
      }
    }
  }
  pebbles.count = pn;
  pebbles.castShadow = true;
  root.add(pebbles);

  // ----- Trees and rocks on blocked tiles and around the rim -----
  const treeSpots = [], rockSpots = [];
  const dr2 = rng(5);
  for (const d of MAP.decor) {
    const { x, z } = tileToWorld(d.c, d.r);
    (d.kind === 'tree' ? treeSpots : rockSpots).push({ x: x + (dr2() - 0.5) * 0.6, z: z + (dr2() - 0.5) * 0.6, s: 0.85 + dr2() * 0.5 });
  }
  // Rim decorations outside the grid
  for (let i = 0; i < 46; i++) {
    const th = dr2() * Math.PI * 2;
    const rad = islandRadius(th) - 1.2 - dr2() * 1.8;
    const x = Math.cos(th) * rad, z = Math.sin(th) * rad;
    if (Math.abs(x) < 18.6 && Math.abs(z) < 12.6) continue;
    if (Math.abs(z - s.z) < 2.6 && x < -17) continue;     // keep portal road clear
    if (Math.hypot(x - 19.4, z - 5) < 3.4) continue;        // crystal
    if (Math.hypot(x + 19.6, z - 6) < 3.2) continue;        // pond
    (dr2() < 0.75 ? treeSpots : rockSpots).push({ x, z, s: 0.8 + dr2() * 0.6 });
  }
  const treeGeos = [makeTreeGeometry('round'), makeTreeGeometry('pine')];
  treeGeos.forEach((geo, gi) => {
    const spots = treeSpots.filter((_, i) => i % 2 === gi);
    const im = new THREE.InstancedMesh(geo, vc, spots.length);
    spots.forEach((p, i) => {
      q.setFromEuler(eul.set(0, dr2() * 6.28, 0));
      sc.setScalar(p.s);
      im.setMatrixAt(i, m4.compose(pv.set(p.x, 0, p.z), q, sc));
    });
    im.castShadow = true;
    im.receiveShadow = true;
    root.add(im);
  });
  const rockGeo = colored(jitter(new THREE.DodecahedronGeometry(0.7, 0), 0.35, 13), '#9a958f');
  const rocks = new THREE.InstancedMesh(rockGeo, vc, rockSpots.length * 2);
  let rn = 0;
  for (const p of rockSpots) {
    for (let k = 0; k < 2; k++) {
      q.setFromEuler(eul.set(dr2(), dr2() * 6, dr2()));
      const s3 = p.s * (k ? 0.55 : 1);
      sc.set(s3, s3 * 0.75, s3);
      rocks.setMatrixAt(rn++, m4.compose(pv.set(p.x + k * 0.7, 0.15 * s3, p.z + k * 0.4), q, sc));
    }
  }
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  root.add(rocks);

  // Grass tufts and flowers
  const blade = new THREE.ConeGeometry(0.06, 0.45, 3).translate(0, 0.22, 0);
  const tuftGeo = mergeGeometries([blade.clone().rotateZ(0.25), blade.clone().rotateZ(-0.25).translate(0.08, 0, 0), blade.clone().translate(0.04, 0.04, 0.06)]);
  const tufts = new THREE.InstancedMesh(tuftGeo, new THREE.MeshStandardMaterial({ color: '#4f9a3a', flatShading: true }), 520);
  const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.09, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, emissive: '#222', roughness: 0.6 }), 180);
  const fcol = ['#ffd84a', '#ff8fb1', '#ffffff', '#b99cff', '#ff9f5a'];
  let tn = 0, fn = 0;
  for (let i = 0; i < 2000 && (tn < 520 || fn < 180); i++) {
    const th = dr2() * Math.PI * 2;
    const rad = Math.sqrt(dr2()) * (islandRadius(th) - 0.8);
    const x = Math.cos(th) * rad, z = Math.sin(th) * rad;
    const t = { c: Math.round(x / TILE + (GRID_W - 1) / 2), r: Math.round(z / TILE + (GRID_H - 1) / 2) };
    if (MAP.pathTiles.has(MAP.key(t.c, t.r))) continue;
    if (Math.abs(z - s.z) < 1.2 && x < -17) continue;
    if (Math.hypot(x + 19.6, z - 6) < 2.0) continue;
    if (tn < 520) {
      q.setFromEuler(eul.set(0, dr2() * 6, 0));
      sc.setScalar(0.7 + dr2() * 0.8);
      tufts.setMatrixAt(tn++, m4.compose(pv.set(x, 0, z), q, sc));
    } else if (fn < 180) {
      sc.setScalar(0.8 + dr2() * 0.6);
      flowers.setMatrixAt(fn, m4.compose(pv.set(x, 0.12, z), q.identity(), sc));
      flowers.setColorAt(fn++, col.set(fcol[Math.floor(dr2() * fcol.length)]));
    }
  }
  tufts.count = tn; flowers.count = fn;
  root.add(tufts, flowers);

  // ----- Pond and waterfall on the west rim -----
  const pond = new THREE.Mesh(new THREE.CircleGeometry(1.9, 24), new THREE.MeshStandardMaterial({ color: '#4fb8e8', roughness: 0.1, metalness: 0.1, emissive: '#0b4f73', emissiveIntensity: 0.4 }));
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(-19.6, 0.03, 6);
  root.add(pond);
  const pondRim = new THREE.InstancedMesh(rockGeo, vc, 12);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    if (Math.cos(a) < -0.6) { pondRim.setMatrixAt(i, m4.makeScale(0, 0, 0)); continue; }
    sc.setScalar(0.45 + (i % 3) * 0.12);
    pondRim.setMatrixAt(i, m4.compose(pv.set(-19.6 + Math.cos(a) * 2.1, 0.08, 6 + Math.sin(a) * 2.1), q.setFromEuler(eul.set(i, i * 2, 0)), sc));
  }
  root.add(pondRim);

  const waterMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float time; varying vec2 vUv;
      void main(){
        float stripes = sin(vUv.x * 40.0 + sin(vUv.x * 13.0) * 2.0) * 0.5 + 0.5;
        float flow = fract(vUv.y * 3.0 + time * 1.6 + stripes * 0.3);
        vec3 col = mix(vec3(0.45, 0.8, 1.0), vec3(1.0), smoothstep(0.6, 1.0, flow) * 0.7 + stripes * 0.15);
        float edge = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
        float fade = smoothstep(0.0, 0.5, vUv.y);
        gl_FragColor = vec4(col * 1.25, 0.85 * edge * fade);
      }`,
  });
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 20, 1, 1), waterMat);
  const edgeX = -islandRadius(Math.PI - 0.28) * Math.cos(0.28) - 0.25;
  fall.position.set(edgeX - 0.35, -10, 6);
  fall.rotation.y = Math.PI / 2;
  root.add(fall);
  const stream = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.4), new THREE.MeshStandardMaterial({ color: '#5cc3ef', roughness: 0.1, emissive: '#0b4f73', emissiveIntensity: 0.4 }));
  stream.rotation.x = -Math.PI / 2;
  stream.position.set(edgeX + 0.9, 0.025, 6);
  root.add(stream);

  // ----- Clouds -----
  const cloudGeo = mergeGeometries([
    new THREE.IcosahedronGeometry(2.2, 1),
    new THREE.IcosahedronGeometry(1.7, 1).translate(2.2, -0.3, 0.4),
    new THREE.IcosahedronGeometry(1.5, 1).translate(-2.1, -0.4, -0.2),
    new THREE.IcosahedronGeometry(1.2, 1).translate(0.6, 0.9, -1.0),
  ]);
  cloudGeo.scale(1, 0.62, 1);
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff1e6', emissiveIntensity: 0.18, flatShading: true, roughness: 1 });
  const clouds = new THREE.Group();
  const cr = rng(31);
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(cloudGeo, cloudMat);
    const th = cr() * Math.PI * 2;
    const rad = 48 + cr() * 70;
    const low = i < 10;
    m.position.set(Math.cos(th) * rad, low ? -18 - cr() * 10 : -14 + cr() * 14, Math.sin(th) * rad);
    m.scale.setScalar(1.2 + cr() * 2.4);
    m.rotation.y = cr() * 6;
    clouds.add(m);
  }
  // A soft cloud sea far below
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(cloudGeo, cloudMat);
    const th = (i / 18) * Math.PI * 2 + cr();
    const rad = 8 + cr() * 26;
    m.position.set(Math.cos(th) * rad, -24 - cr() * 6, Math.sin(th) * rad);
    m.scale.set(3 + cr() * 2, 1.5 + cr(), 3 + cr() * 2);
    clouds.add(m);
  }
  scene.add(clouds);

  // ----- Small floating islets -----
  const islets = [];
  const ir = rng(41);
  const isletSpots = [[-40, 4, -26], [38, -2, -22], [34, 6, 30], [-44, -5, 24], [6, 10, -52]];
  for (const [x, y, z] of isletSpots) {
    const g = new THREE.Group();
    const s2 = 0.18 + ir() * 0.12;
    const topG = new THREE.CylinderGeometry(1, 0.94, 0.5, 9).scale(A * s2, 1, B * s2 * 1.1);
    const t = new THREE.Mesh(topG, new THREE.MeshStandardMaterial({ color: '#6cb24c', flatShading: true }));
    const u = new THREE.Mesh(colored(jitter(new THREE.ConeGeometry(1, 5, 9, 2).rotateX(Math.PI).scale(A * s2, 1, B * s2 * 1.1).translate(0, -2.75, 0), 0.6, ir() * 100), '#7a5a46'), vc);
    g.add(t, u);
    const tree = new THREE.Mesh(treeGeos[ir() < 0.5 ? 0 : 1], vc);
    tree.position.set(ir() - 0.5, 0.25, ir() - 0.5);
    tree.scale.setScalar(1.2);
    g.add(tree);
    g.position.set(x, y, z);
    g.userData = { y, phase: ir() * 6 };
    islets.push(g);
    scene.add(g);
  }

  // ----- Enemy portal -----
  const portal = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: '#6f6878', flatShading: true, roughness: 0.9 });
  const pillarG = jitter(new THREE.BoxGeometry(0.8, 4.2, 0.8, 1, 3, 1), 0.12, 51);
  const p1 = new THREE.Mesh(pillarG, stone); p1.position.set(0, 2.1, -1.9);
  const p2 = new THREE.Mesh(pillarG, stone); p2.position.set(0, 2.1, 1.9);
  const lintel = new THREE.Mesh(jitter(new THREE.BoxGeometry(1.0, 0.8, 5.0, 1, 1, 3), 0.12, 52), stone); lintel.position.y = 4.4;
  [p1, p2, lintel].forEach((m) => { m.castShadow = true; portal.add(m); });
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
        gl_FragColor = vec4(col * 2.2 * mask, mask * (0.65 + sw * 0.35));
      }`,
  });
  const swirl = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.8), swirlMat);
  swirl.position.y = 2.05;
  swirl.rotation.y = Math.PI / 2;
  portal.add(swirl);
  const portalLight = new THREE.PointLight('#c45bff', 18, 12, 1.6);
  portalLight.position.set(1, 2.2, 0);
  portal.add(portalLight);
  portal.position.set(MAP.start.x + 0.4, 0, MAP.start.z);
  root.add(portal);

  // ----- Sky crystal -----
  const crystal = new THREE.Group();
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#d9d2c3', flatShading: true, roughness: 0.8 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#e0b04a', metalness: 0.7, roughness: 0.35, flatShading: true });
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.95, 0.5, 8), plinthMat); base1.position.y = 0.25;
  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 0.6, 8), plinthMat); base2.position.y = 0.8;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.09, 6, 24), goldMat); ring.rotation.x = Math.PI / 2; ring.position.y = 1.12;
  [base1, base2, ring].forEach((m) => { m.castShadow = true; m.receiveShadow = true; crystal.add(m); });
  const gemMat = new THREE.MeshStandardMaterial({ color: '#8fe9ff', emissive: '#2fc4ff', emissiveIntensity: 2.4, flatShading: true, roughness: 0.15, metalness: 0.1 });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0).scale(1, 1.9, 1), gemMat);
  gem.position.y = 3.1;
  gem.castShadow = true;
  crystal.add(gem);
  const shards = [];
  for (let i = 0; i < 4; i++) {
    const sh = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0).scale(1, 1.8, 1), gemMat);
    crystal.add(sh);
    shards.push(sh);
  }
  const crystalLight = new THREE.PointLight('#5fd6ff', 30, 16, 1.5);
  crystalLight.position.y = 3;
  crystal.add(crystalLight);
  crystal.position.set(MAP.crystal.x + 2.3, 0, MAP.crystal.z);
  root.add(crystal);

  let health = 1;
  function setCrystalHealth(h) { health = h; }

  function update(time, dt) {
    waterMat.uniforms.time.value = time;
    swirlMat.uniforms.time.value = time;
    clouds.rotation.y += dt * 0.004;
    for (const g of islets) g.position.y = g.userData.y + Math.sin(time * 0.5 + g.userData.phase) * 0.6;
    gem.position.y = 3.1 + Math.sin(time * 1.6) * 0.22;
    gem.rotation.y += dt * 0.7;
    shards.forEach((sh, i) => {
      const a = time * 0.9 + (i / shards.length) * Math.PI * 2;
      sh.position.set(Math.cos(a) * 1.7, 3.0 + Math.sin(time * 2 + i) * 0.35, Math.sin(a) * 1.7);
      sh.rotation.y += dt * 2;
    });
    const flicker = health < 0.35 ? 0.6 + Math.random() * 0.4 : 1;
    gemMat.emissiveIntensity = (0.5 + 1.2 * health) * flicker;
    crystalLight.intensity = (6 + 16 * health) * flicker;
    portalLight.intensity = 14 + Math.sin(time * 3) * 4;
  }

  return {
    root, update, setCrystalHealth,
    crystalPos: crystal.position.clone().setY(3),
    portalPos: portal.position.clone().setY(2),
  };
}
