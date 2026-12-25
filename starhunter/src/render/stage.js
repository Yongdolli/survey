// Renderer, camera, lights, sky, bloom. The camera looks down the arena from the bottom edge.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { ARENA_W as W, ARENA_H as H } from '../game/data.js';

export function createStage(canvas) {
  const mobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#cfefff', 18, 42);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.3, 120);

  // sky: a gradient texture behind everything
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 4; skyCanvas.height = 256;
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = skyTex;

  const hemi = new THREE.HemisphereLight('#d8ecff', '#6a5a48', 1.25);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff4dc', 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  const sc = sun.shadow.camera;
  sc.left = -11; sc.right = 11; sc.top = 13; sc.bottom = -13; sc.near = 1; sc.far = 50;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  // the player carries a soft light so night rooms stay readable
  const glow = new THREE.PointLight('#ffe9c0', 0, 7, 1.6);
  scene.add(glow);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.45, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  // anime grade: richer colour, warm light in the highlights, cool shadows, soft vignette
  composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null }, sat: { value: 1.14 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float sat; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, sat);
        c += mix(vec3(-0.012, -0.004, 0.026), vec3(0.022, 0.01, -0.012), smoothstep(0.15, 0.85, l));
        vec2 d = vUv - 0.5;
        c *= 1.0 - smoothstep(0.32, 0.85, dot(d, d) * 1.7) * 0.32;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));

  let quality = 'high';
  try { quality = localStorage.getItem('sh-quality') || (mobile ? 'mid' : 'high'); } catch { quality = mobile ? 'mid' : 'high'; }
  function applyQuality() {
    const pr = quality === 'low' ? 1 : Math.min(devicePixelRatio, quality === 'mid' ? 1.5 : 2);
    renderer.setPixelRatio(pr);
    composer.setPixelRatio(pr);
    bloom.enabled = quality !== 'low';
    sun.castShadow = quality !== 'low';
    resize();
  }

  const api = {
    scene, camera, renderer, mobile, sun, glow,
    shake: 0, focusX: W / 2, focusZ: H - 3, zoom: 1, menuK: 0, kick: new THREE.Vector3(),
    get quality() { return quality; },
    setQuality(q) { quality = q; try { localStorage.setItem('sh-quality', q); } catch { /* storage blocked */ } applyQuality(); },
    addShake(k) { api.shake = Math.min(1.2, api.shake + k); },
    setChapter(C) {
      const g = skyCanvas.getContext('2d');
      const grad = g.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, C.sky[0]); grad.addColorStop(1, C.sky[1]);
      g.fillStyle = grad; g.fillRect(0, 0, 4, 256);
      skyTex.needsUpdate = true;
      scene.fog.color.set(C.fog);
      sun.color.set(C.light);
      const night = !!C.night;
      sun.intensity = night ? 1.25 : 2.4;
      hemi.intensity = night ? 0.85 : 1.25;
      hemi.color.set(night ? '#8f9cff' : '#d8ecff');
      hemi.groundColor.set(night ? '#2a2850' : '#6a5a48');
      glow.intensity = night ? 9 : 0;
      bloom.strength = night ? 0.6 : 0.42;
      renderer.toneMappingExposure = C.exposure || 1.0;
      if (C.hemi) { hemi.color.set(C.hemi[0]); hemi.groundColor.set(C.hemi[1]); }
    },
    // screen position of a world point, in CSS pixels
    project(x, y, z, out = { x: 0, y: 0, vis: true }) {
      v.set(x, y, z).project(camera);
      out.x = (v.x * 0.5 + 0.5) * size.w;
      out.y = (-v.y * 0.5 + 0.5) * size.h;
      out.vis = v.z < 1;
      return out;
    },
    update(dt, px, pz) {
      // follow the player up and down the arena; sideways only a little on narrow screens
      const aspect = size.w / size.h;
      const narrow = aspect < 0.8;
      const wantX = narrow ? W / 2 + (px - W / 2) * 0.35 : W / 2;
      api.focusX += (wantX - api.focusX) * Math.min(1, dt * 5);
      api.focusZ += (pz - api.focusZ) * Math.min(1, dt * 4);
      // how far back the camera sits so the arena width fits
      const fit = narrow ? 13.2 / aspect : aspect < 1.3 ? 15.5 : 17;
      const dist = Math.min(30, Math.max(14, fit)) * api.zoom;
      const pitch = 0.98 - 0.52 * api.menuK; // radians below the horizon; flatter on the title screen
      let fz = Math.min(narrow ? H - 4.6 : H - 3.4, Math.max(narrow ? 4.2 : 5.2, api.focusZ - (narrow ? 1.6 : 0.6)));
      let tx = api.focusX;
      // on the title screen the camera frames the hero up close
      const m = api.menuK;
      if (m > 0) { tx = tx + (px - (narrow ? 0 : 1.2) - tx) * m; fz = fz + (pz + (narrow ? 0.45 : 0.3) - fz) * m; }
      const tz = fz;
      api.shake = Math.max(0, api.shake - dt * 2.6);
      const s = api.shake * api.shake * 0.45;
      const sx = (Math.random() - 0.5) * s, sy = (Math.random() - 0.5) * s;
      api.kick.multiplyScalar(Math.exp(-dt * 12));
      camera.position.set(tx + sx + api.kick.x, Math.sin(pitch) * dist + sy, tz + Math.cos(pitch) * dist + api.kick.z);
      camera.lookAt(tx + sx * 0.5 + api.kick.x, 0.75 * api.menuK, tz + api.kick.z);
      scene.fog.near = dist * 0.85 + 4; scene.fog.far = dist * 1.6 + 22;
      sun.position.set(tx - 6, 18, tz + 8);
      sun.target.position.set(tx, 0, tz);
      glow.position.set(px, 2.2, pz);
    },
    render() { if (quality === 'low') renderer.render(scene, camera); else composer.render(); },
  };
  const v = new THREE.Vector3();
  const size = { w: 1, h: 1 };
  api.size = size;
  function resize() {
    size.w = innerWidth; size.h = innerHeight;
    renderer.setSize(size.w, size.h, false);
    composer.setSize(size.w, size.h);
    camera.aspect = size.w / size.h;
    camera.fov = size.w / size.h < 0.8 ? 46 : 40;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  applyQuality();
  return api;
}
