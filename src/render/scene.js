// Renderer, camera, controls, lighting, sky and post-processing.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

export const SKY_TOP = new THREE.Color('#3d7fd6');
export const SKY_HORIZON = new THREE.Color('#ffd3a8');
const FOG = new THREE.Color('#f3cfb0');

export function createScene(canvas) {
  // manual: true while the game drives the camera itself (tower possession).
  const api = { manual: false, baseFov: 42 };
  const mobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(FOG, 110, 280);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 600);
  camera.position.set(-6, 36, 40);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0, 2);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 18;
  controls.maxDistance = 75;
  controls.minPolarAngle = 0.3;
  controls.maxPolarAngle = 1.2;
  controls.screenSpacePanning = false;
  controls.zoomSpeed = 0.9;
  controls.rotateSpeed = 0.6;
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  controls.update();

  // Sky dome with a vertical gradient and a soft sun glow.
  const sunDir = new THREE.Vector3(-0.55, 0.42, -0.72).normalize();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: SKY_TOP }, horizon: { value: SKY_HORIZON },
      bottom: { value: new THREE.Color('#4f8fe0') }, sun: { value: sunDir }, night: { value: 0 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; uniform vec3 sun; uniform float night; varying vec3 vDir;
      float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = h > 0.0 ? mix(horizon, top, pow(smoothstep(0.0, 0.75, h), 0.7)) : mix(horizon, bottom, smoothstep(0.0, -0.3, h));
        float s = max(dot(d, sun), 0.0);
        vec3 glowCol = mix(vec3(1.0, 0.8, 0.55), vec3(0.75, 0.85, 1.0), night);
        col += glowCol * pow(s, 24.0) * 0.6 + mix(vec3(1.0, 0.95, 0.8), vec3(0.9, 0.95, 1.0), night) * pow(s, 900.0) * 3.0;
        if (night > 0.01 && h > 0.0) {
          vec3 cell = floor(d * 180.0);
          float st = step(0.992, hash(cell));
          col += vec3(1.0, 0.97, 0.9) * st * night * smoothstep(0.0, 0.3, h) * 1.6;
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMat);
  sky.renderOrder = -10;
  scene.add(sky);

  // Lights: warm late-afternoon sun with soft shadows, cool sky fill.
  const hemi = new THREE.HemisphereLight('#bcd8ff', '#8a6a4a', 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffe2bf', 2.35);
  sun.position.set(28, 42, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  const sc = sun.shadow.camera;
  sc.left = -30; sc.right = 30; sc.top = 24; sc.bottom = -24; sc.near = 5; sc.far = 110;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  scene.add(sun);
  scene.add(sun.target);
  const rim = new THREE.DirectionalLight('#ffb38a', 0.6);
  rim.position.set(-30, 12, -30);
  scene.add(rim);

  // Post-processing: bloom for glowing magic, SMAA for clean edges.
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.4, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const smaa = mobile ? null : new SMAAPass();
  if (smaa) composer.addPass(smaa);

  // ---- Time of day: 0 afternoon, 0.5 sunset, 1 night ----
  const KEYS = {
    top: ['#2f79dc', '#4256a8', '#0d1838'],
    horizon: ['#cfe9ff', '#ff9468', '#3a3d7a'],
    bottom: ['#8cc3f5', '#6c69bd', '#16204a'],
    fog: ['#cfe5f7', '#e8a088', '#202a55'],
    sun: ['#fff0d2', '#ffaa70', '#a9bcff'],
    hemiSky: ['#bcd8ff', '#ffc6b0', '#5468b8'],
    hemiGround: ['#93a06a', '#7a4a4a', '#252645'],
  };
  const NUM = { sunI: [2.6, 2.0, 0.95], hemiI: [1.25, 1.05, 0.95], rimI: [0.6, 0.9, 0.35], exp: [1.05, 1.0, 1.0], sunY: [0.42, 0.12, 0.5], bloom: [0.42, 0.5, 0.62] };
  const ca = new THREE.Color(), cb = new THREE.Color();
  function pick(arr, k, out) {
    const t = k * 2, i = Math.min(1, Math.floor(t)), f = t - i;
    if (out) return out.copy(ca.set(arr[i])).lerp(cb.set(arr[i + 1]), f);
    return arr[i] + (arr[i + 1] - arr[i]) * f;
  }
  let tod = -1, todTarget = 0;
  function applyTime(k) {
    tod = k;
    pick(KEYS.top, k, skyMat.uniforms.top.value);
    pick(KEYS.horizon, k, skyMat.uniforms.horizon.value);
    pick(KEYS.bottom, k, skyMat.uniforms.bottom.value);
    pick(KEYS.fog, k, scene.fog.color);
    pick(KEYS.sun, k, sun.color);
    pick(KEYS.hemiSky, k, hemi.color);
    pick(KEYS.hemiGround, k, hemi.groundColor);
    sun.intensity = pick(NUM.sunI, k);
    hemi.intensity = pick(NUM.hemiI, k);
    rim.intensity = pick(NUM.rimI, k);
    renderer.toneMappingExposure = pick(NUM.exp, k);
    bloom.strength = pick(NUM.bloom, k);
    skyMat.uniforms.night.value = THREE.MathUtils.smoothstep(k, 0.55, 1);
    const sy = pick(NUM.sunY, k);
    skyMat.uniforms.sun.value.set(-0.55, sy, -0.72).normalize();
    document.documentElement.style.setProperty('--night', String(k));
  }
  function setTimeOfDay(k, instant = false) {
    todTarget = THREE.MathUtils.clamp(k, 0, 1);
    if (instant) applyTime(todTarget);
  }

  // ---- Quality ----
  // Each step costs clearly less than the one before. 'auto' in the settings walks down this list.
  const LEVELS = {
    high: { ratio: mobile ? 1.5 : 2, pixels: 3.2e6, shadow: mobile ? 1024 : 2048, bloom: true },
    good: { ratio: 1.25, pixels: 1.8e6, shadow: 1024, bloom: true },
    mid: { ratio: 1, pixels: 1.2e6, shadow: 1024, bloom: true, plainEdges: true },
    low: { ratio: 1, pixels: 0.9e6, shadow: 0, bloom: false, plainEdges: true },
    min: { ratio: 0.75, pixels: 0.5e6, shadow: 0, bloom: false, plainEdges: true },
  };
  let quality = 'high';
  function setQuality(q) {
    quality = q;
    const L = LEVELS[q];
    sun.castShadow = L.shadow > 0;
    if (L.shadow && sun.shadow.mapSize.x !== L.shadow) {
      sun.shadow.mapSize.set(L.shadow, L.shadow);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    bloom.enabled = L.bloom;
    resize();
  }

  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    // Large screens are drawn at a little under full sharpness instead of dropping frames.
    const L = LEVELS[quality];
    const ratio = Math.min(devicePixelRatio, L.ratio, Math.sqrt(L.pixels / (w * h)));
    if (smaa) smaa.enabled = !L.plainEdges && ratio < 1.6; // finer pixels hide the jaggies by themselves
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
    // The glow is blurry anyway: work it out at half the usual size.
    bloom.setSize(w * ratio * 0.5, h * ratio * 0.5);
    camera.aspect = w / h;
    // Pull the camera back a little on tall screens so the island fits.
    api.baseFov = w / h < 0.8 ? 58 : 42;
    if (!api.manual) camera.fov = api.baseFov;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize', resize);

  // Keep the camera target over the island.
  function clampTarget() {
    const t = controls.target;
    t.x = THREE.MathUtils.clamp(t.x, -16, 16);
    t.z = THREE.MathUtils.clamp(t.z, -12, 12);
    t.y = 0;
  }

  // Place the camera so that all the given ground points fit inside the part of the screen
  // the interface leaves free. margin: { l, r, t, b } as fractions of the canvas.
  const fitV = new THREE.Vector3();
  function frame(points, dir, margin) {
    if (!points.length) return;
    resize();
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of points) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    const target = new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const d = dir.clone().normalize();
    const L = -1 + margin.l * 2, R = 1 - margin.r * 2, T = 1 - margin.t * 2, B = -1 + margin.b * 2;
    let dist = 24;
    for (let pass = 0; pass < 40; pass++) {
      camera.position.copy(target).addScaledVector(d, dist);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const p of points) for (const y of [0, 2.6]) {
        fitV.set(p.x, y, p.z).project(camera);
        a0 = Math.min(a0, fitV.x); a1 = Math.max(a1, fitV.x); b0 = Math.min(b0, fitV.y); b1 = Math.max(b1, fitV.y);
      }
      // Slide so the island sits in the middle of the free area, then back off if it is too big.
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const fwd = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), right);
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
      target.addScaledVector(right, ((a0 + a1) / 2 - (L + R) / 2) * half * camera.aspect * 0.9);
      target.addScaledVector(fwd, ((b0 + b1) / 2 - (T + B) / 2) * half * 0.9 / Math.max(0.3, d.y));
      if (a1 - a0 > R - L || b1 - b0 > T - B) dist *= 1.03;
      else if (pass > 25) break;
      if (dist > 74) { dist = 74; break; }
    }
    controls.target.copy(target);
    clampTarget();
    camera.position.copy(controls.target).addScaledVector(d, dist);
    controls.update();
  }

  // Screen shake
  let shake = 0;
  const shakeOffset = new THREE.Vector3();
  let shakeScale = 1;
  function addShake(amount) { shake = Math.min(1.2, shake + amount * shakeScale); }

  // Compile an object's shaders for the off-screen buffer the game draws into.
  function precompile(obj) {
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(composer.readBuffer);
    renderer.compile(obj, camera, scene);
    renderer.setRenderTarget(prev);
  }

  renderer.shadowMap.autoUpdate = false;
  let tick = 0;
  function render(dt) {
    // Shadows are redrawn every other frame: half the cost, and too quick to notice.
    if (tick++ % 2 === 0) renderer.shadowMap.needsUpdate = true;
    if (Math.abs(todTarget - tod) > 0.001) applyTime(tod < 0 ? todTarget : tod + (todTarget - tod) * Math.min(1, dt * 0.8));
    if (!api.manual) {
      controls.update();
      clampTarget();
    }
    if (shake > 0.001) {
      shakeOffset.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      camera.position.add(shakeOffset);
      composer.render(dt);
      camera.position.sub(shakeOffset);
      shake *= Math.pow(0.002, dt);
    } else {
      composer.render(dt);
    }
  }

  Object.assign(api, {
    renderer, scene, camera, controls, composer, render, precompile, frame, addShake, mobile, sun, setTimeOfDay, setQuality,
    setShake(on) { shakeScale = on ? 1 : 0; },
  });
  // Live values: Object.assign would copy only what they are right now.
  Object.defineProperties(api, { timeOfDay: { get: () => Math.max(0, tod) }, quality: { get: () => quality } });
  return api;
}
