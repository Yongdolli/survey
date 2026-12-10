// Entry point: wires the simulation, 3D view, UI, input and audio together.
import * as THREE from 'three';
import { createScene } from './render/scene.js';
import { buildIsland } from './render/island.js';
import { createEffects } from './render/effects.js';
import { createView } from './render/view.js';
import { makeThumbnails } from './render/thumbs.js';
import { createHud } from './ui/hud.js';
import { createAudio } from './audio.js';
import { Game } from './game/sim.js';
import { TOWERS, TOWER_ORDER, METEOR } from './game/data.js';
import { worldToTile, inGrid, tileToWorld, MAP } from './game/map.js';

const canvas = document.getElementById('c');
const ctx = createScene(canvas);
const island = buildIsland(ctx.scene);
const fx = createEffects(ctx.scene, ctx.camera, ctx.renderer, document.getElementById('overlay'));
const audio = createAudio();
const view = createView(ctx, island, fx, audio);
const thumbs = makeThumbnails();

let game = null;
let difficulty = 'normal';
let paused = false;
let speed = 1;
let placing = null;       // tower type, 'meteor' or null
let selected = null;
let pendingTile = null;   // touch: first tap previews, second tap builds
let endShownFor = null;
let gameTime = 0;

const touchMode = ctx.mobile;
const placeHint = touchMode ? '설치할 칸을 탭하고, 한 번 더 탭하면 설치돼요' : '빈 땅을 클릭해 설치 · Shift를 누르면 계속 설치 · 우클릭이나 Esc로 취소';

// ---------- UI handlers ----------
const hud = createHud(thumbs, {
  selectBuild(type) {
    audio.init();
    if (!game) return;
    if (placing === type) return cancelPlacing();
    if (game.gold < TOWERS[type].levels[0].cost) { audio.play('error'); hud.toast('골드가 부족해요', '', 1000); return; }
    setSelected(null);
    placing = type;
    pendingTile = null;
    hud.setPlacing(type);
    hud.hint(placeHint);
    audio.play('click');
  },
  meteor() {
    audio.init();
    if (!game) return;
    if (placing === 'meteor') return cancelPlacing();
    if (game.meteorCd > 0) { audio.play('error'); hud.toast(`유성은 ${Math.ceil(game.meteorCd)}초 뒤에 쓸 수 있어요`, '', 1200); return; }
    setSelected(null);
    placing = 'meteor';
    pendingTile = null;
    hud.setPlacing('meteor');
    hud.hint(touchMode ? '유성을 떨어뜨릴 곳을 탭하세요' : '유성을 떨어뜨릴 곳을 클릭하세요 · Esc로 취소');
    audio.play('click');
  },
  nextWave() {
    audio.init();
    if (game && game.startNextWave(true)) hud.hint('');
  },
  speed() {
    speed = speed === 1 ? 2 : speed === 2 ? 3 : 1;
    hud.setSpeed(speed);
    audio.play('click');
  },
  pause() { setPaused(!paused); },
  sound() {
    audio.init();
    const on = audio.settings.sfx || audio.settings.music;
    if (on === audio.settings.sfx) audio.toggle('sfx');
    if (on === audio.settings.music) audio.toggle('music');
    syncAudioUi();
  },
  toggleAudio(key) { audio.init(); audio.toggle(key); syncAudioUi(); },
  start(d) { audio.init(); difficulty = d; startGame(); },
  restart() { startGame(); },
  toMenu() { toMenu(); },
  upgrade() { if (selected && game.upgrade(selected)) hud.setSelected(selected); else audio.play('error'); },
  sell() { if (selected) { game.sell(selected); setSelected(null); } },
  mode(m) { if (selected) { selected.mode = m; hud.setSelected(selected); audio.play('click'); } },
  deselect() { setSelected(null); },
  click() { audio.init(); audio.play('click'); },
});

function syncAudioUi() {
  hud.setSound(audio.settings.sfx || audio.settings.music);
  hud.setAudioOptions(audio.settings);
}
syncAudioUi();

function setSelected(t) {
  selected = t;
  view.setSelected(t);
  hud.setSelected(t);
}

function cancelPlacing() {
  placing = null;
  pendingTile = null;
  hud.setPlacing(null);
  view.setPlacement(null);
  aim.visible = false;
  hud.hint(game && game.state === 'playing' && game.waveIndex < 0 ? (game.towers.length ? '준비되면 위쪽의 웨이브 시작을 누르세요' : firstHint()) : '');
}

function firstHint() {
  return touchMode ? '아래에서 포탑을 골라 길 옆 빈 땅에 세워 보세요' : '아래에서 포탑을 고르고 길 옆 빈 땅에 세워 보세요 (단축키 1~4)';
}

function setPaused(p) {
  if (!game || game.state !== 'playing') return;
  paused = p;
  hud.setPaused(p);
  hud.show(p ? 'pause' : null);
  audio.play('click');
}

function resetCamera() {
  ctx.controls.autoRotate = false;
  const portrait = innerWidth / innerHeight < 0.8;
  // On tall screens look along the island's long side so the whole map fits.
  if (portrait) ctx.camera.position.set(44, 50, 2);
  else ctx.camera.position.set(-4, 34, 38);
  ctx.controls.target.set(portrait ? 1 : 0, 0, portrait ? 0 : 1.5);
  ctx.controls.update();
}

function startGame() {
  game = new Game(difficulty);
  view.attach(game);
  hud.attach(game);
  paused = false;
  speed = 1;
  gameTime = 0;
  endShownFor = null;
  hud.setSpeed(1);
  hud.setPaused(false);
  cancelPlacing();
  setSelected(null);
  resetCamera();
  hud.show(null);
  hud.hint(firstHint());
}

function toMenu() {
  game = null;
  view.attach(null);
  paused = false;
  cancelPlacing();
  hud.show('menu');
  ctx.controls.autoRotate = true;
  ctx.controls.autoRotateSpeed = 0.35;
}

// ---------- Input ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3();
const aim = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff7a4a', transparent: true, opacity: 0.9, depthWrite: false }));
aim.scale.setScalar(METEOR.radius);
aim.position.y = 0.12;
aim.visible = false;
ctx.scene.add(aim);

function pick(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, ctx.camera);
  // Towers first, so clicking the top of a tall tower selects it.
  if (game) {
    let best = null;
    for (const t of game.towers) {
      const o = view.towerObject(t);
      if (!o) continue;
      const hits = ray.intersectObject(o.holder, true);
      if (hits.length && (!best || hits[0].distance < best.d)) best = { t, d: hits[0].distance };
    }
    if (best) return { tower: best.t, c: best.t.c, r: best.t.r, x: best.t.x, z: best.t.z };
  }
  if (!ray.ray.intersectPlane(ground, hit)) return null;
  const { c, r: row } = worldToTile(hit.x, hit.z);
  return { c, r: row, x: hit.x, z: hit.z, tower: game ? game.towerAt.get(MAP.key(c, row)) : null };
}

function placementInfo(p) {
  if (!p || !inGrid(p.c, p.r)) return null;
  const valid = game.canPlace(p.c, p.r) && game.gold >= TOWERS[placing].levels[0].cost;
  return { c: p.c, r: p.r, type: placing, valid };
}

let down = null;
const active = new Set();
canvas.addEventListener('pointerdown', (e) => {
  audio.init();
  active.add(e.pointerId);
  down = active.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), button: e.button } : null;
});
canvas.addEventListener('pointermove', (e) => {
  if (!game || e.pointerType !== 'mouse' || e.buttons) return;
  const p = pick(e);
  if (placing === 'meteor') {
    if (p) { aim.visible = true; aim.position.x = p.x; aim.position.z = p.z; }
  } else if (placing) {
    view.setPlacement(placementInfo(p));
  }
  canvas.style.cursor = placing ? 'crosshair' : p && p.tower ? 'pointer' : '';
});
function endPointer(e) {
  active.delete(e.pointerId);
  if (!down || !game) { down = null; return; }
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  const quick = performance.now() - down.t < 600;
  const btn = down.button;
  down = null;
  if (moved > 8 || !quick) return;
  if (btn === 2) { cancelPlacing(); setSelected(null); return; }
  if (btn !== 0) return;
  onTap(e);
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', (e) => { active.delete(e.pointerId); down = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function onTap(e) {
  if (game.state !== 'playing' || paused) return;
  const p = pick(e);
  if (placing === 'meteor') {
    if (!p) return;
    if (touchMode && (!pendingTile || Math.hypot(pendingTile.x - p.x, pendingTile.z - p.z) > 2.5)) {
      pendingTile = p; aim.visible = true; aim.position.x = p.x; aim.position.z = p.z;
      hud.hint('한 번 더 탭하면 유성이 떨어져요');
      return;
    }
    if (game.castMeteor(p.x, p.z)) cancelPlacing();
    return;
  }
  if (placing) {
    const info = placementInfo(p);
    if (!info) return;
    if (touchMode && (!pendingTile || pendingTile.c !== info.c || pendingTile.r !== info.r)) {
      pendingTile = info;
      view.setPlacement(info);
      if (!info.valid) audio.play('error');
      return;
    }
    if (!info.valid) { audio.play('error'); if (p.tower) { cancelPlacing(); setSelected(p.tower); } return; }
    const type = placing;
    const t = game.build(type, info.c, info.r);
    if (t) {
      const keep = e.shiftKey && game.gold >= TOWERS[type].levels[0].cost;
      if (!keep) cancelPlacing(); else { pendingTile = null; view.setPlacement(placementInfo(p)); }
      if (game.waveIndex < 0) hud.hint('준비되면 위쪽의 웨이브 시작을 누르세요');
    }
    return;
  }
  if (p && p.tower) { setSelected(p.tower); audio.play('click'); }
  else if (selected) setSelected(null);
}

addEventListener('keydown', (e) => {
  if (!game || e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') {
    if (placing) cancelPlacing();
    else if (selected) setSelected(null);
    else setPaused(!paused);
    return;
  }
  if (k === ' ') { e.preventDefault(); setPaused(!paused); return; }
  if (paused || game.state !== 'playing') return;
  const idx = ['1', '2', '3', '4'].indexOf(k);
  if (idx >= 0) document.querySelector(`.card[data-type="${TOWER_ORDER[idx]}"]`).click();
  else if (k === 'q') document.querySelector('.card.skill').click();
  else if (k === 'f') document.getElementById('speedBtn').click();
  else if (k === 'n') document.getElementById('nextBtn').click();
  else if (k === 'u' && selected) document.getElementById('pUp').click();
  else if (k === 'x' && selected) document.getElementById('pSell').click();
});

// ---------- Main loop ----------
let last = performance.now();
let time = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;

  let vdt = dt;
  if (game) {
    const playing = game.state === 'playing';
    vdt = paused ? 0 : dt * (playing ? speed : 1);
    if (playing && !paused) game.update(vdt);
    gameTime += vdt;
    hud.handleEvents(game.events);
    view.update(vdt, gameTime);
    game.events.length = 0;
    if (selected && !game.towers.includes(selected)) setSelected(null);
    if (game.state !== 'playing' && endShownFor !== game) {
      endShownFor = game;
      cancelPlacing();
      setSelected(null);
      audio.play(game.state === 'won' ? 'win' : 'lose');
      const g = game;
      setTimeout(() => { if (game === g) hud.showEnd(g); }, 1600);
    }
    hud.update();
  }
  fx.update(vdt, () => {});
  island.update(time, dt);
  ctx.render(dt);
}

// Boot: show the menu once the first frame is ready.
toMenu();
requestAnimationFrame((t) => {
  last = t;
  frame(t);
  setTimeout(() => document.getElementById('loading').classList.add('done'), 150);
});

// Expose a tiny hook for automated checks.
window.__skyisle = {
  get game() { return game; }, start: (d = 'normal') => { difficulty = d; startGame(); },
  tileToWorld, ctx,
  screenOf(c, r, y = 0) {
    const w = tileToWorld(c, r);
    const v = new THREE.Vector3(w.x, y, w.z).project(ctx.camera);
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + (v.x * 0.5 + 0.5) * rect.width, y: rect.top + (-v.y * 0.5 + 0.5) * rect.height };
  },
};
