// The hero: three snowballs, a carrot, a scarf and a woolly hat.
import * as THREE from 'three';
import { scaleOf } from '../game/world.js';

export function makeSnowman(tex) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const snow = new THREE.MeshStandardMaterial({ color: '#fbfdff', roughness: 0.75, emissive: '#ff7a3d', emissiveIntensity: 0 });
  const ball = (r, y) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), snow);
    m.position.y = y; m.castShadow = false; m.receiveShadow = true;
    body.add(m);
    return m;
  };
  ball(0.3, 0.27).scale.y = 0.92;
  ball(0.22, 0.62);
  const head = new THREE.Group();
  head.position.y = 0.9;
  body.add(head);
  const headBall = new THREE.Mesh(new THREE.SphereGeometry(0.165, 24, 18), snow);
  headBall.receiveShadow = true;
  head.add(headBall);
  const coal = new THREE.MeshStandardMaterial({ color: '#222831', roughness: 0.5 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), coal);
    eye.position.set(s * 0.06, 0.04, 0.145);
    head.add(eye);
  }
  for (let k = 0; k < 5; k++) {
    const a = -0.5 + k * 0.25;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 4), coal);
    dot.position.set(Math.sin(a) * 0.075, -0.055 - Math.cos(a * 1.4) * 0.02 + 0.02, 0.15);
    head.add(dot);
  }
  const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.2, 10), new THREE.MeshStandardMaterial({ color: '#ff8a2a', roughness: 0.6 }));
  carrot.rotation.x = Math.PI / 2;
  carrot.position.set(0, 0, 0.25);
  head.add(carrot);
  // hat
  const hatMat = new THREE.MeshStandardMaterial({ color: '#4f8ff7', roughness: 0.9 });
  const hat = new THREE.Group();
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), hatMat);
  cap.scale.y = 0.9;
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 8, 20), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }));
  brim.rotation.x = Math.PI / 2;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }));
  pom.position.y = 0.15;
  hat.add(cap, brim, pom);
  hat.position.y = 0.08;
  hat.rotation.z = 0.12;
  head.add(hat);
  // scarf
  const red = new THREE.MeshStandardMaterial({ color: '#ff5a5f', roughness: 0.9 });
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.045, 8, 20), red);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.78;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.03), red);
  tail.position.set(0.09, 0.68, 0.13);
  tail.rotation.z = 0.25;
  body.add(scarf, tail);
  // buttons and stick arms
  for (let k = 0; k < 2; k++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), coal);
    b.position.set(0, 0.56 + k * 0.12, 0.205 - k * 0.02);
    body.add(b);
  }
  const stick = new THREE.MeshStandardMaterial({ color: '#7a4e2d', roughness: 1 });
  const arms = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.19, 0.66, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.34, 6), stick);
    arm.position.y = 0.17;
    const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.1, 5), stick);
    finger.position.set(s * 0.03, 0.33, 0);
    finger.rotation.z = -s * 0.6;
    pivot.add(arm, finger);
    pivot.rotation.z = -s * 1.0;
    body.add(pivot);
    arms.push(pivot);
  }
  // soft contact shadow and the puddle it leaves when it melts away
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex.soft, transparent: true, depthWrite: false, opacity: 0.7 }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.012;
  root.add(blob);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.5, 28), new THREE.MeshStandardMaterial({ color: '#cdeeff', roughness: 0.1, transparent: true, opacity: 0.85 }));
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.y = 0.015;
  root.add(puddle);

  const st = { scale: 1, walk: 0, drip: 0, steam: 0, end: 0 };

  function reset() {
    st.scale = 1; st.walk = 0; st.end = 0;
    body.position.set(0, 0, 0); body.scale.setScalar(1); body.rotation.set(0, 0, 0);
    root.position.y = 0;
    puddle.scale.setScalar(0.001); puddle.visible = false;
    hat.position.set(0, 0.08, 0); hat.rotation.set(0, 0, 0.12);
    carrot.position.set(0, 0, 0.25);
    head.position.y = 0.9;
    blob.visible = true;
    root.visible = true;
    snow.emissiveIntensity = 0;
  }

  function update(game, dt, now, fx) {
    const P = game.player;
    root.position.x = P.x; root.position.z = P.z;
    const target = scaleOf(P.hp);
    st.scale += (target - st.scale) * Math.min(1, dt * 6);
    const s = st.scale;

    if (game.state === 'play') {
      st.walk += dt * (6 + 10 * P.moving);
      const sway = Math.sin(st.walk * 1.3) * 0.1 * P.moving;
      body.rotation.set(0, P.face, 0);
      body.rotation.z = sway;
      body.position.y = Math.abs(Math.sin(st.walk * 1.3)) * 0.05 * P.moving;
      body.scale.set(s, s * (0.94 + 0.06 * Math.cos(st.walk * 2.6)), s);
      for (let k = 0; k < 2; k++) arms[k].rotation.x = Math.sin(st.walk * 1.3 + k * Math.PI) * 0.5 * P.moving;
      // melting: warm glow, drips and steam while in the sun
      snow.emissiveIntensity = P.lit * (0.12 + Math.sin(now * 14) * 0.04);
      st.drip += dt * P.lit * 16;
      st.steam += dt * P.lit * 7;
      while (st.drip >= 1) {
        st.drip--;
        const a = Math.random() * Math.PI * 2;
        fx.spawn('drip', P.x + Math.cos(a) * 0.22 * s, 0.25 + Math.random() * 0.5 * s, P.z + Math.sin(a) * 0.22 * s);
      }
      while (st.steam >= 1) { st.steam--; fx.spawn('steam', P.x + (Math.random() - 0.5) * 0.3 * s, 0.9 * s, P.z + (Math.random() - 0.5) * 0.3 * s); }
      blob.scale.setScalar(0.9 * s);
      puddle.visible = false;
    } else if (game.state === 'lost' && game.reason === 'melt') {
      st.end = Math.min(1, st.end + dt * 0.8);
      const e = st.end;
      body.scale.set(s * (1 + e * 0.6), Math.max(0.03, s * (1 - e)), s * (1 + e * 0.6));
      snow.emissiveIntensity = 0;
      puddle.visible = true;
      puddle.scale.setScalar(0.2 + e * 0.9);
      if (e > 0.5) blob.visible = false;
      if (Math.random() < dt * 20 * (1 - e)) fx.spawn('steam', P.x, 0.4 * (1 - e), P.z);
    } else if (game.state === 'lost' && game.reason === 'water') {
      st.end = Math.min(1, st.end + dt * 1.2);
      root.position.y = -st.end * 1.1;
      body.rotation.z = Math.sin(now * 10) * 0.2 * (1 - st.end);
      blob.visible = false;
      if (st.end >= 1) root.visible = false;
    } else if (game.state === 'won') {
      st.end = Math.min(1, st.end + dt * 1.4);
      const G = game.W.goal;
      root.position.x = P.x + (G.x - P.x) * st.end;
      root.position.z = P.z + (G.z - P.z) * st.end;
      body.position.y = Math.abs(Math.sin(now * 12)) * 0.15 * (1 - st.end);
      body.scale.setScalar(s * (1 - st.end * 0.9));
      body.rotation.y += dt * 8;
      snow.emissiveIntensity = 0;
      if (st.end >= 1) root.visible = false;
    }
  }

  reset();
  return { root, reset, update };
}
