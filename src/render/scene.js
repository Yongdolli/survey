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
      bottom: { value: new THREE.Color('#4f8fe0') }, sun: { value: sunDir },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; uniform vec3 sun; varying vec3 vDir;
      void main(){
        float h = vDir.y;
        vec3 col = h > 0.0 ? mix(horizon, top, pow(smoothstep(0.0, 0.75, h), 0.7)) : mix(horizon, bottom, smoothstep(0.0, -0.3, h));
        float s = max(dot(normalize(vDir), sun), 0.0);
        col += vec3(1.0, 0.8, 0.55) * pow(s, 24.0) * 0.6 + vec3(1.0, 0.95, 0.8) * pow(s, 900.0) * 3.0;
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
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.7, 0.45, 1.15);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const smaa = mobile ? null : new SMAAPass();
  if (smaa) composer.addPass(smaa);

  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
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

  // Screen shake
  let shake = 0;
  const shakeOffset = new THREE.Vector3();
  function addShake(amount) { shake = Math.min(1.2, shake + amount); }

  function render(dt) {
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

  Object.assign(api, { renderer, scene, camera, controls, composer, render, addShake, mobile, sun });
  return api;
}
