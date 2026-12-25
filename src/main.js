// Entry point: wires the simulation, 3D view, UI, input and audio together.
import * as THREE from 'three';
import { createScene } from './render/scene.js';
import { loadAssets } from './render/assets.js';
import { buildIsland } from './render/island.js';
import { createEffects } from './render/effects.js';
import { createView } from './render/view.js';
import thumbs from './assets/thumbs.json'; // portraits, made by `npm run thumbs`
import { createHud, loadSettings, josa } from './ui/hud.js';
import { createAudio } from './audio.js';
import { Game } from './game/sim.js';
import { TOWER_ORDER, METEOR, POSSESS, ENEMIES } from './game/data.js';
import { worldToTile, inGrid, tileToWorld, Board, GRID_W, GRID_H } from './game/map.js';
import { progress, submitScore, topScores } from './progress.js';
import { stageOf } from './game/stages.js';

const canvas = document.getElementById('c');
await loadAssets().catch((err) => {
  document.querySelector('.load-text').textContent = '이 브라우저에서는 게임을 열 수 없어요. 브라우저를 최신으로 업데이트해 주세요.';
  throw err;
});
const ctx = createScene(canvas);
const island = buildIsland(ctx.scene);
const fx = createEffects(ctx.scene, ctx.camera, ctx.renderer, document.getElementById('overlay'));
const audio = createAudio();
const view = createView(ctx, island, fx, audio);

let game = null;
let runOpts = { mode: 'stage', stage: 1, map: 'meadow' };
let paused = false;
let speed = 1;
let placing = null;       // tower type, 'meteor', 'piece:<index>' or null
let pieceRot = 0;
let selected = null;
let pendingTile = null;   // touch: first tap previews, second tap confirms
let endShownFor = null;
let gameTime = 0;
let lastPointer = null;   // last mouse position, to refresh previews after rotating

const touchMode = ctx.mobile;
const placeHint = touchMode ? '설치할 칸을 탭하고, 한 번 더 탭하면 설치돼요' : '빈 땅을 클릭해 설치 · Shift를 누르면 계속 설치 · 우클릭이나 Esc로 취소';
const pieceHint = touchMode ? '붙일 곳을 탭하고 한 번 더 탭하면 놓여요 · 회전 버튼으로 돌리기' : '섬 가장자리에 붙여 놓으세요 · R로 회전 · 우클릭이나 Esc로 취소';

const PROBLEM = {
  void: '땅이 없는 곳이에요',
  special: '포털과 수정 바로 옆에는 지을 수 없어요',
  forest: '숲에는 지을 수 없어요',
  enemy: '적이 지나가는 중이에요',
  route: '길을 완전히 막을 수는 없어요',
  hero: '영웅이 서 있는 자리예요',
  taken: '이미 무언가 있는 자리예요',
};
const heroHint = touchMode ? '영웅을 내려놓을 칸을 탭하고, 한 번 더 탭하세요' : '영웅을 내려놓을 빈 땅을 클릭하세요 · Esc로 취소';

// ---------- UI handlers ----------
const hud = createHud(thumbs, {
  selectBuild(type) {
    audio.init();
    if (!game || game.possessed) return;
    if (placing === type) return cancelPlacing();
    if (game.gold < game.towerCost(type)) { audio.play('error'); hud.toast('골드가 부족해요', '', 1000); return; }
    setSelected(null);
    beginPlacing(type, placeHint);
  },
  selectPiece(i) {
    audio.init();
    if (placing === 'piece:' + i) return cancelPlacing();
    selectPiece(i);
  },
  rotate() { rotatePiece(); },
  meteor() {
    audio.init();
    if (!game || game.possessed) return;
    if (placing === 'meteor') return cancelPlacing();
    if (game.silenced()) { audio.play('error'); hud.toast('계약 때문에 이번 라운드에는 못 써요', '', 1300); return; }
    if (game.meteorCd > 0) { audio.play('error'); hud.toast(`유성은 ${Math.ceil(game.meteorCd)}초 뒤에 쓸 수 있어요`, '', 1200); return; }
    setSelected(null);
    beginPlacing('meteor', touchMode ? '유성을 떨어뜨릴 곳을 탭하세요' : '유성을 떨어뜨릴 곳을 클릭하세요 · Esc로 취소');
  },
  choose(i) {
    audio.init();
    if (!game || !game.draft) return;
    const o = game.draft.options[i];
    game.choose(i);
    if (i < 0) { audio.play('coin'); hud.toast('보상을 건너뛰었어요<small>+25 골드</small>', '', 1500); }
    if (o && o.kind === 'piece') {
      // Go straight into placing the new piece.
      selectPiece(game.pieces.length - 1);
    } else nextHint();
  },
  fever() { tryFever(); },
  contract(on) { audio.init(); audio.play(on ? 'possess' : 'click'); },
  reroll() { audio.init(); if (game && game.reroll()) audio.play('draft'); else audio.play('error'); },
  resume() { audio.init(); resumeRun(); },
  settle() { audio.init(); settleOld(); },
  possess() { tryPossess(); },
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
  start(sel) { audio.init(); abandon(); settleOld(); runOpts = sel; startGame(); },
  heroCard() {
    audio.init();
    if (!game || !game.hero || game.possessed) return;
    if (!game.hero.placed) { if (placing === 'hero') cancelPlacing(); else beginHeroPlacing(); return; }
    heroSkill();
  },
  heroSkill() { heroSkill(); },
  heroMove() { if (game && game.hero && game.hero.placed) beginHeroPlacing(); },
  error() { audio.init(); audio.play('error'); },
  levelUp() { audio.init(); audio.play('levelUp'); },
  summon(rarity) { audio.init(); audio.play(rarity === 'legendary' ? 'legend' : 'summon'); },
  restart() { abandon(); startGame(); },
  toMenu() {
    // The daily run can't be saved, so leaving it counts what was reached.
    if (game && game.mode === 'daily') abandon(); else if (game && game.state === 'playing') progress.saveRun(game);
    toMenu();
  },
  upgrade(path = 'a') { if (selected && !selected.isHero && path && game.upgrade(selected, path)) hud.setSelected(selected); else audio.play('error'); },
  special() { trySpecial(); },
  preview(map, region) { if (!game) { island.setTheme(region || 'grass'); view.attach(null, new Board(map)); resetCamera(); ctx.controls.autoRotate = true; } },
  audioSettings() {
    const a = audio.settings;
    return { sfx: a.sfxVol, music: a.musicVol, sfxOn: a.sfx, musicOn: a.music };
  },
  volume(key, v) {
    audio.init();
    audio.setVolume(key + 'Vol', v);
    if (v === 0 && audio.settings[key]) audio.toggle(key);
    syncAudioUi();
  },
  applySettings(s) { applySettings(s); },
  loadRanks() { return topScores(); },
  sell() { if (selected && !selected.isHero) { game.sell(selected); setSelected(null); } },
  mode(m) { if (selected) { selected.mode = m; hud.setSelected(selected); audio.play('click'); } },
  deselect() { setSelected(null); },
  click() { audio.init(); audio.play('click'); },
});

function selectPiece(i) {
  if (!game || game.possessed || !game.pieces[i]) return;
  setSelected(null);
  pieceRot = 0;
  beginPlacing('piece:' + i, pieceHint);
  hud.setRotate(true);
}

function beginHeroPlacing() {
  if (!game || !game.hero) return;
  setSelected(null);
  beginPlacing('hero', game.hero.placed ? (touchMode ? '영웅이 달려갈 칸을 탭하세요' : '영웅이 달려갈 빈 땅을 클릭하세요 · Esc로 취소') : heroHint);
}

function tryFever() {
  audio.init();
  if (!game || paused || game.state !== 'playing' || game.startFever()) return;
  audio.play('error');
  if (game.feverT > 0 || game.draft) return;
  hud.toast(game.heat < 1 ? `열기 ${Math.floor(game.heat * 100)}%<small>적을 쓰러뜨리면 차올라요</small>` : '적이 나타나면 터뜨릴 수 있어요', '', 1200);
}

function heroSkill() {
  audio.init();
  if (!game || !game.hero || game.possessed) return;
  const H = game.hero;
  if (!H.placed) { beginHeroPlacing(); return; }
  if (game.silenced()) { audio.play('error'); hud.toast('계약 때문에 이번 라운드에는 못 써요', '', 1300); return; }
  if (H.skillCd > 0) { audio.play('error'); hud.toast(`${josa(H.def.skill.name, '은', '는')} ${Math.ceil(H.skillCd)}초 뒤에 쓸 수 있어요`, '', 1100); return; }
  if (!game.castHeroSkill()) audio.play('error');
}

function syncAudioUi() {
  hud.setSound(audio.settings.sfx || audio.settings.music);
}
syncAudioUi();

// Automatic quality: when frames stay slow, step down until they are smooth. The level that
// worked is remembered; the next visit starts one step above it, in case the slowness was a fluke.
const TIERS = ['high', 'good', 'mid', 'low', 'min'], TIER_KEY = 'skyisle-tier';
let autoTier = 0, slowFor = 0, settle = 1.5, settingsNow = {};
function useQuality(q) { ctx.setQuality(q); fx.resize(); }
function watchSpeed(raw) {
  if (settingsNow.quality !== 'auto' || autoTier >= TIERS.length - 1 || document.hidden || raw > 0.5) return;
  if (settle > 0) { settle -= raw; return; }
  slowFor = raw > 1 / 45 ? slowFor + raw : Math.max(0, slowFor - raw * 2);
  if (slowFor < 1.5) return;
  autoTier += raw > 1 / 20 ? 2 : 1;
  autoTier = Math.min(autoTier, TIERS.length - 1);
  slowFor = 0; settle = 1;
  useQuality(TIERS[autoTier]);
  try { localStorage.setItem(TIER_KEY, String(autoTier)); } catch { /* storage may be blocked */ }
}
function applySettings(s) {
  if (s.quality !== settingsNow.quality) {
    slowFor = 0; settle = 1.5; autoTier = 0;
    if (!settingsNow.quality) try { autoTier = Math.min(TIERS.length - 1, Math.max(0, (Number(localStorage.getItem(TIER_KEY)) || 0) - 1)); } catch { /* same */ }
    useQuality(s.quality === 'auto' ? TIERS[autoTier] : s.quality);
  }
  settingsNow = s;
  ctx.setShake(s.shake);
  view.setNumbers(s.numbers);
}
applySettings(loadSettings());

// Today's challenge: its island and starting blessing, read from a throwaway run.
{
  const probe = new Game({ mode: 'daily' });
  hud.setDaily({ map: probe.mapId, card: probe.dailyCard });
}

function setSelected(t) {
  selected = t;
  view.setSelected(t);
  hud.setSelected(t);
}

function beginPlacing(kind, hintText) {
  placing = kind;
  pendingTile = null;
  hud.setPlacing(kind);
  hud.setRotate(false);
  hud.hint(hintText);
  view.setPlacement(null);
  aim.visible = false;
  audio.play('click');
  if (lastPointer) refreshPreview(lastPointer);
}

function cancelPlacing() {
  placing = null;
  pendingTile = null;
  hud.setPlacing(null);
  hud.setRotate(false);
  view.setPlacement(null);
  aim.visible = false;
  nextHint();
}

function nextHint() {
  if (!game || game.state !== 'playing' || game.waveIndex >= 0 || game.draft) { hud.hint(''); return; }
  if (game.hero && !game.hero.placed) hud.hint('아래의 영웅 카드를 눌러 영웅을 섬에 내려놓으세요');
  else if (game.pieces.length) hud.hint('아래의 땅 조각을 골라 섬에 붙여 보세요');
  else if (!game.towers.length) hud.hint(touchMode ? '아래에서 포탑을 골라 길 옆 빈 땅에 세워 보세요' : '아래에서 포탑을 고르고 길 옆 빈 땅에 세워 보세요 (단축키 1~6)');
  else hud.hint('포탑으로 길을 막으면 적이 돌아가요 · 준비되면 라운드 시작');
}

function rotatePiece() {
  if (!placing || !placing.startsWith('piece:')) return;
  pieceRot = (pieceRot + 1) % 4;
  audio.play('click');
  if (pendingTile && pendingTile.piece) {
    const info = pieceInfo(pendingTile);
    pendingTile = info;
    view.setPlacement(info);
  } else if (lastPointer) refreshPreview(lastPointer);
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
  const board = game ? game.board : new Board(hud.menuSelection().map);
  const points = [];
  for (let r = 0; r < GRID_H; r++) for (let c = 0; c < GRID_W; c++) if (board.isLand(c, r)) points.push(tileToWorld(c, r));
  // On tall screens look along the island's long side so the whole map fits.
  if (portrait) ctx.frame(points, new THREE.Vector3(0.62, 0.78, 0.02), { l: 0.02, r: 0.02, t: 0.17, b: 0.2 });
  else ctx.frame(points, new THREE.Vector3(-0.07, 0.72, 0.7), { l: 0.05, r: 0.05, t: 0.14, b: 0.16 });
}

// Leaving a run for good still counts the rounds it beat.
function abandon() {
  if (!game || game.state !== 'playing') return;
  if (game.cleared > 0) { progress.commit(game); submitScore(game); }
  progress.clearRun();
}
function settleOld() {
  const r = progress.settleSavedRun();
  if (!r) return;
  submitScore(r.g);
  audio.play('coin');
  hud.toast(`이전 판을 정리했어요<small>코인 +${r.reward?.coins || 0}</small>`, '', 1800);
}
function resumeRun() {
  const g = progress.loadRun();
  if (!g) { hud.toast('저장된 판을 불러오지 못했어요', '', 1600); hud.show('menu'); return; }
  runOpts = { mode: g.mode, stage: g.stage, map: g.mapId, hard: g.hard };
  startGame(g);
}

function startGame(restored = null) {
  endPossessCamera(true);
  endCine(true);
  game = restored || new Game({ mode: runOpts.mode, stage: runOpts.stage, map: runOpts.map, hard: runOpts.hard, hero: progress.selectedHero(), unlocked: progress.unlockedSet(), perks: { ...progress.state.perks }, towers: progress.openTowers() });
  heroAsked = !!restored;
  saveIn = 2;
  island.setTheme(game.mode === 'stage' ? game.stageDef.region : regionOf(game.mapId));
  view.attach(game);
  audio.setMood(game.mode === 'stage' ? game.stageDef.region : regionOf(game.mapId));
  hud.attach(game, { tutorial: !restored && !progress.tutorialDone() && game.mode === 'stage' });
  hitStop = 0;
  menuOffset(false);
  bossSeen.clear();
  paused = false;
  speed = 1;
  gameTime = 0;
  endShownFor = null;
  hud.setSpeed(1);
  hud.setPaused(false);
  cancelPlacing();
  setSelected(null);
  hud.show(null);
  resetCamera();
  audio.play('draft');
  if (restored) hud.toast(`라운드 ${game.waveIndex + 2}부터 이어서 해요`, '', 1600);
}

// On wide screens, shift the menu's picture right so the island sits beside the command column.
function menuOffset(on) {
  const w = innerWidth, h = innerHeight;
  if (on && w > 760) ctx.camera.setViewOffset(w, h, -Math.min(260, w * 0.2), 0, w, h);
  else ctx.camera.clearViewOffset();
  ctx.camera.updateProjectionMatrix();
}
addEventListener('resize', () => menuOffset(!game));
addEventListener('visibilitychange', () => { if (document.hidden && game) progress.saveRun(game); });

function regionOf(map) {
  for (let n = 1; n <= 12; n++) if (stageOf(n).map === map) return stageOf(n).region;
  return 'grass';
}

function toMenu() {
  endPossessCamera(true);
  endCine(true);
  game = null;
  hud.show('menu');
  island.setTheme(hud.regionOfMap());
  view.attach(null, new Board(hud.menuSelection().map));
  ctx.setTimeOfDay(0.08);
  menuOffset(true);
  audio.setMood('menu');
  hud.attach(null);
  paused = false;
  cancelPlacing();
  resetCamera();
  ctx.controls.autoRotate = true;
  ctx.controls.autoRotateSpeed = 0.35;
}

// ---------- Picking ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3();
const aim = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff7a4a', transparent: true, opacity: 0.9, depthWrite: false }));
aim.scale.setScalar(METEOR.radius);
aim.position.y = 0.12;
aim.visible = false;
ctx.scene.add(aim);

function setRay(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, ctx.camera);
}

function pick(e) {
  setRay(e);
  // Towers first, so clicking the top of a tall tower selects it.
  if (game) {
    let best = null;
    for (const t of game.towers) {
      const o = view.towerObject(t);
      if (!o) continue;
      const hits = ray.intersectObject(o.holder, true);
      if (hits.length && (!best || hits[0].distance < best.d)) best = { t, d: hits[0].distance };
    }
    const ho = view.heroObject();
    if (game.hero && game.hero.placed && ho) {
      const hits = ray.intersectObject(ho.m.group, true);
      if (hits.length && (!best || hits[0].distance < best.d)) return { tower: game.hero, c: game.hero.c, r: game.hero.r, x: game.hero.x, z: game.hero.z };
    }
    if (best) return { tower: best.t, c: best.t.c, r: best.t.r, x: best.t.x, z: best.t.z };
  }
  if (!ray.ray.intersectPlane(ground, hit)) return null;
  const { c, r: row } = worldToTile(hit.x, hit.z);
  return { c, r: row, x: hit.x, z: hit.z, tower: game && inGrid(c, row) ? game.towerAt.get(game.key(c, row)) : null };
}

function placementInfo(p) {
  if (!p || !inGrid(p.c, p.r)) return null;
  if (placing === 'hero') {
    const problem = game.heroSpotProblem(p.c, p.r);
    return { c: p.c, r: p.r, hero: true, valid: !problem, problem };
  }
  const problem = game.placeProblem(p.c, p.r);
  const poor = game.gold < game.towerCost(placing);
  return { c: p.c, r: p.r, type: placing, valid: !problem && !poor, problem, poor };
}

function pieceInfo(p) {
  if (!p) return null;
  const piece = game.pieces[+placing.slice(6)];
  if (!piece) return null;
  const cells = game.board.pieceCells(piece, p.c, p.r, pieceRot);
  return { piece: true, c: p.c, r: p.r, cells, valid: game.board.canPlacePiece(piece, p.c, p.r, pieceRot) };
}

function refreshPreview(e) {
  if (!game || !placing) return;
  const p = pick(e);
  if (placing === 'meteor') {
    if (p) { aim.visible = true; aim.position.x = p.x; aim.position.z = p.z; }
  } else if (placing.startsWith('piece:')) view.setPlacement(pieceInfo(p));
  else view.setPlacement(placementInfo(p));
}

// ---------- Pointer input ----------
let down = null;
const active = new Set();
canvas.addEventListener('pointerdown', (e) => {
  audio.init();
  active.add(e.pointerId);
  down = active.size === 1 ? { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), button: e.button, moved: false, fired: false } : null;
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') lastPointer = { clientX: e.clientX, clientY: e.clientY };
  if (P.on) { possessPointerMove(e); return; }
  if (!game || e.pointerType !== 'mouse' || e.buttons) return;
  refreshPreview(e);
  if (!placing) {
    const p = pick(e);
    canvas.style.cursor = p && p.tower ? 'pointer' : '';
  } else canvas.style.cursor = 'crosshair';
});
function endPointer(e) {
  active.delete(e.pointerId);
  if (!down || !game) { down = null; return; }
  const d = down;
  down = null;
  const moved = d.moved || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8;
  const quick = performance.now() - d.t < 600;
  if (P.on) {
    if (!moved && d.button === 0 && !d.fired) possessFire(e);
    else if (!moved && d.button === 2) { P.cursor = { x: e.clientX, y: e.clientY }; trySpecial(); }
    return;
  }
  if (moved || !quick) return;
  if (d.button === 2) { cancelPlacing(); setSelected(null); return; }
  if (d.button !== 0) return;
  onTap(e);
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', (e) => { active.delete(e.pointerId); down = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function onTap(e) {
  if (game.state !== 'playing' || paused || game.draft) return;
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
  if (placing && placing.startsWith('piece:')) {
    const info = pieceInfo(p);
    if (!info) return;
    if (touchMode && (!pendingTile || pendingTile.c !== info.c || pendingTile.r !== info.r)) {
      pendingTile = info;
      view.setPlacement(info);
      if (!info.valid) audio.play('error');
      return;
    }
    if (!info.valid) { audio.play('error'); hud.toast('기존 섬에 맞닿은 빈 하늘에만 놓을 수 있어요', '', 1500); return; }
    const before = game.board.routeLen;
    if (game.placePiece(+placing.slice(6), info.c, info.r, pieceRot)) {
      const diff = game.board.routeLen - before;
      if (diff > 0) hud.toast(`길이 ${diff}칸 늘었어요`, '', 1500);
      cancelPlacing();
    }
    return;
  }
  if (placing === 'hero') {
    const info = placementInfo(p);
    if (!info) return;
    if (touchMode && (!pendingTile || pendingTile.c !== info.c || pendingTile.r !== info.r)) {
      pendingTile = info;
      view.setPlacement(info);
      if (!info.valid) { audio.play('error'); if (PROBLEM[info.problem]) hud.hint(PROBLEM[info.problem]); }
      else hud.hint('한 번 더 탭하면 영웅이 그리로 가요');
      return;
    }
    if (!info.valid) { audio.play('error'); if (PROBLEM[info.problem]) hud.toast(PROBLEM[info.problem], '', 1300); return; }
    if (game.placeHero(info.c, info.r)) { cancelPlacing(); audio.play(game.hero.moving ? 'click' : 'land'); }
    return;
  }
  if (placing) {
    const info = placementInfo(p);
    if (!info) return;
    if (touchMode && (!pendingTile || pendingTile.c !== info.c || pendingTile.r !== info.r)) {
      pendingTile = info;
      view.setPlacement(info);
      if (!info.valid) { audio.play('error'); if (info.problem && info.problem !== 'taken') hud.hint(PROBLEM[info.problem]); }
      else hud.hint('한 번 더 탭하면 설치돼요');
      return;
    }
    if (!info.valid) {
      audio.play('error');
      if (p.tower) { cancelPlacing(); setSelected(p.tower); return; }
      if (info.poor) hud.toast('골드가 부족해요', '', 1000);
      else if (PROBLEM[info.problem]) hud.toast(PROBLEM[info.problem], '', 1400);
      return;
    }
    const type = placing;
    const before = game.board.routeLen;
    const t = game.build(type, info.c, info.r);
    if (t) {
      const diff = game.board.routeLen - before;
      if (diff > 0) hud.toast(`적이 ${diff}칸 더 돌아가요`, '', 1300);
      const keep = e.shiftKey && game.gold >= game.towerCost(type);
      if (!keep) cancelPlacing(); else { pendingTile = null; view.setPlacement(placementInfo(p)); }
    }
    return;
  }
  if (p && p.tower) { setSelected(p.tower); audio.play('click'); }
  else if (selected && selected.isHero && p && inGrid(p.c, p.r) && !game.heroSpotProblem(p.c, p.r)) {
    // With the hero selected, tapping open ground sends it there.
    if (game.placeHero(p.c, p.r)) audio.play('click');
  } else if (selected) setSelected(null);
}

// ---------- Tower possession ----------
const P = {
  on: false, tower: null, yaw: 0, pitch: -0.42, blend: 0, leaving: false,
  savedPos: new THREE.Vector3(), savedTarget: new THREE.Vector3(),
  cursor: { x: innerWidth / 2, y: innerHeight / 2 }, holdStart: 0, turn: 0, aimPoint: null, aimEnemy: null,
};
const reachRing = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 128).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb062', transparent: true, opacity: 0.35, depthWrite: false }));
reachRing.position.y = 0.1;
reachRing.visible = false;
ctx.scene.add(reachRing);
const xhair = document.getElementById('xhair');

function tryPossess() {
  audio.init();
  if (!game || !selected) return;
  if (game.possessCd > 0) { audio.play('error'); hud.toast(`${Math.ceil(game.possessCd)}초 뒤에 다시 탈 수 있어요`, '', 1200); return; }
  if (game.possess(selected)) {
    // possess event starts the camera on the next frame
  } else audio.play('error');
}

function startPossessCamera(t) {
  cancelPlacing();
  const tw = t;
  setSelected(null);
  P.on = true; P.tower = tw; P.blend = 0; P.leaving = false; P.turn = 0;
  P.savedPos.copy(ctx.camera.position);
  P.savedTarget.copy(ctx.controls.target);
  ctx.controls.enabled = false;
  ctx.controls.autoRotate = false;
  ctx.manual = true;
  // Face the nearest enemy, or else the stretch of route closest to the tower.
  let tx = game.board.portalWorld.x, tz = game.board.portalWorld.z, bd = Infinity;
  for (const e of game.enemies) {
    const d = Math.hypot(e.pos.x - tw.x, e.pos.z - tw.z);
    if (d < bd) { bd = d; tx = e.pos.x; tz = e.pos.z; }
  }
  if (bd === Infinity) {
    let sx = 0, sz = 0, n = 0;
    for (const c of game.board.route) {
      const w = tileToWorld(c.c, c.r);
      if (Math.hypot(w.x - tw.x, w.z - tw.z) < game.stats(tw).range * 1.5) { sx += w.x; sz += w.z; n++; }
    }
    if (n) { tx = sx / n; tz = sz / n; }
  }
  P.yaw = Math.atan2(tx - tw.x, tz - tw.z);
  P.pitch = -0.42;
  P.cursor = { x: innerWidth / 2, y: innerHeight * 0.55 };
  const r = game.rideReach(tw);
  reachRing.scale.set(r, 1, r);
  reachRing.position.x = tw.x; reachRing.position.z = tw.z;
  reachRing.visible = true;
  hud.setPossess(true, touchMode ? '탭해서 쏘기 · 드래그로 둘러보기 · 왼쪽 위 버튼으로 특수기' : '클릭해서 쏘기 (누르고 있으면 연사) · 우클릭이나 E로 특수기 · 드래그나 A/D로 둘러보기 · Esc로 내리기');
  canvas.style.cursor = touchMode ? '' : 'none';
  audio.play('possess');
}

function endPossessCamera(instant = false) {
  if (!P.on) return;
  reachRing.visible = false;
  hud.setPossess(false);
  canvas.style.cursor = '';
  xhair.classList.remove('show');
  if (instant || !game) {
    P.on = false; P.leaving = false;
    ctx.manual = false;
    ctx.controls.enabled = true;
    ctx.camera.fov = ctx.baseFov;
    ctx.camera.updateProjectionMatrix();
    return;
  }
  P.leaving = true;
  audio.play('unpossess');
}

const eye = new THREE.Vector3(), look = new THREE.Vector3(), tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
const ease = (k) => k * k * (3 - 2 * k);
function updatePossessCamera(dt) {
  if (!P.on) return;
  P.blend = THREE.MathUtils.clamp(P.blend + (P.leaving ? -dt : dt) / 0.45, 0, 1);
  const tw = P.tower;
  // Turning: keys, on-screen buttons, or the mouse resting at a screen edge.
  let turn = P.turn;
  if (!touchMode && !P.leaving && !down) {
    const ex = P.cursor.x / innerWidth;
    if (ex < 0.04) turn -= 1; else if (ex > 0.96) turn += 1;
  }
  P.yaw -= turn * dt * 1.6;
  const mp = view.muzzleWorld(tw);
  eye.set(tw.x, mp.y + 2.3, tw.z);
  eye.x -= Math.sin(P.yaw) * 0.9; eye.z -= Math.cos(P.yaw) * 0.9;
  look.set(Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), Math.cos(P.yaw) * Math.cos(P.pitch)).add(eye);
  const k = ease(P.blend);
  ctx.camera.position.lerpVectors(P.savedPos, eye, k);
  tmpA.lerpVectors(P.savedTarget, look, k);
  ctx.camera.lookAt(tmpA);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.baseFov, 62, k);
  ctx.camera.updateProjectionMatrix();
  if (P.leaving && P.blend <= 0) {
    P.on = false; P.leaving = false;
    ctx.camera.position.copy(P.savedPos);
    ctx.controls.target.copy(P.savedTarget);
    ctx.camera.fov = ctx.baseFov;
    ctx.camera.updateProjectionMatrix();
    ctx.manual = false;
    ctx.controls.enabled = true;
    ctx.controls.update();
    return;
  }
  if (P.leaving) return;
  // Aim: the enemy closest to the crosshair on screen wins, otherwise the ground point.
  resolveAim();
  if (P.aimPoint) tw.aim = { x: P.aimPoint.x, z: P.aimPoint.z };
  xhair.style.transform = `translate(${P.cursor.x}px, ${P.cursor.y}px)`;
  xhair.classList.toggle('show', P.blend > 0.6);
  // Hold to keep firing (mouse).
  if (down && down.button === 0 && !down.moved && performance.now() - down.t > 180) {
    if (possessFire(null, true)) down.fired = true;
  }
}

function resolveAim() {
  const r = canvas.getBoundingClientRect();
  let best = null, bd = touchMode ? 90 : 70;
  const v = tmpB;
  for (const e of game.enemies) {
    if (!game.canHit(P.tower, e)) continue;
    v.set(e.pos.x, e.pos.y + 0.7, e.pos.z).project(ctx.camera);
    if (v.z > 1) continue;
    const sx = r.left + (v.x * 0.5 + 0.5) * r.width, sy = r.top + (-v.y * 0.5 + 0.5) * r.height;
    const d = Math.hypot(sx - P.cursor.x, sy - P.cursor.y);
    if (d < bd) { bd = d; best = e; }
  }
  P.aimEnemy = best;
  if (best) P.aimPoint = { x: best.pos.x, z: best.pos.z };
  else {
    setRay({ clientX: P.cursor.x, clientY: P.cursor.y });
    P.aimPoint = ray.ray.intersectPlane(ground, hit) ? { x: hit.x, z: hit.z } : null;
  }
  const far = P.aimPoint && Math.hypot(P.aimPoint.x - P.tower.x, P.aimPoint.z - P.tower.z) > game.rideReach(P.tower);
  xhair.classList.toggle('lock', !!best && !far);
  xhair.classList.toggle('far', !P.aimPoint || far);
}

function possessPointerMove(e) {
  if (e.pointerType === 'mouse' || (down && !down.moved)) P.cursor = { x: e.clientX, y: e.clientY };
  if (!down) return;
  const dx = e.clientX - down.lx, dy = e.clientY - down.ly;
  if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true;
  if (down.moved && !down.fired) {
    P.yaw -= dx * 0.0055;
    P.pitch = THREE.MathUtils.clamp(P.pitch + dy * 0.004, -1.1, -0.12);
  }
  down.lx = e.clientX; down.ly = e.clientY;
}

function possessFire(e, silent = false) {
  if (!game || !game.possessed || paused || P.leaving || P.blend < 0.6) return false;
  if (e) { P.cursor = { x: e.clientX, y: e.clientY }; resolveAim(); }
  if (!P.aimPoint) return false;
  if (P.tower.manualCd > 0) return false;
  const ok = game.manualFire({ x: P.aimPoint.x, z: P.aimPoint.z, enemy: P.aimEnemy });
  if (ok) { xhair.classList.remove('kick'); void xhair.offsetWidth; xhair.classList.add('kick'); }
  return ok || silent;
}

function trySpecial() {
  if (!game || !game.possessed || paused || P.leaving || P.blend < 0.6) return;
  resolveAim();
  const t = P.tower;
  // With nothing under the crosshair, aim straight ahead.
  const aimAt = P.aimPoint || { x: t.x + Math.sin(P.yaw) * 6, z: t.z + Math.cos(P.yaw) * 6 };
  if (!game.manualSpecial(aimAt)) audio.play('error');
}

for (const [id, dir] of [['pzLeft', -1], ['pzRight', 1]]) {
  const b = document.getElementById(id);
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); P.turn = dir; });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { if (P.turn === dir) P.turn = 0; });
}
document.getElementById('pzExit').addEventListener('click', () => { if (game) game.unpossess(); });

// ---------- Keyboard ----------
const held = new Set();
addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  held.delete(k);
  if (P.on) P.turn = (held.has('a') || held.has('arrowleft') ? -1 : 0) + (held.has('d') || held.has('arrowright') ? 1 : 0);
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && hud.sheetOpen()) { hud.closeSheet(); return; }
  if (!game || hud.sheetOpen()) return;
  const k = e.key.toLowerCase();
  if (P.on && ['a', 'd', 'arrowleft', 'arrowright'].includes(k)) {
    held.add(k);
    P.turn = (held.has('a') || held.has('arrowleft') ? -1 : 0) + (held.has('d') || held.has('arrowright') ? 1 : 0);
    e.preventDefault();
    return;
  }
  if (e.repeat) return;
  if (k === ' ') { e.preventDefault(); setPaused(!paused); return; }
  if (game.draft && hud.draftOpen()) {
    const i = ['1', '2', '3'].indexOf(k);
    if (i >= 0 && game.draft.options[i]) document.querySelector(`[data-opt="${i}"]`).click();
    else if (k === 'c' && game.draft.contract) document.getElementById('contract').click();
    return;
  }
  if (k === 'escape') {
    if (game.possessed) game.unpossess();
    else if (placing) cancelPlacing();
    else if (selected) setSelected(null);
    else setPaused(!paused);
    return;
  }
  if (paused || game.state !== 'playing') return;
  if (k === 'g') { tryFever(); return; }
  if (game.possessed) { if (k === 't') game.unpossess(); else if (k === 'e') trySpecial(); return; }
  const idx = ['1', '2', '3', '4', '5', '6'].indexOf(k);
  const pidx = ['7', '8', '9'].indexOf(k);
  if (idx >= 0) { if (game.openTowers.includes(TOWER_ORDER[idx])) document.querySelector(`.card[data-type="${TOWER_ORDER[idx]}"]`).click(); }
  else if (pidx >= 0) { if (game.pieces[pidx]) selectPiece(pidx); }
  else if (k === 'r') rotatePiece();
  else if (k === 't' && selected) tryPossess();
  else if (k === 'q') document.querySelector('.card.skill').click();
  else if (k === 'f') document.getElementById('speedBtn').click();
  else if (k === 'n') document.getElementById('nextBtn').click();
  else if (k === 'u' && selected && !selected.isHero) { const path = game.bestPath(selected); if (path && game.upgrade(selected, path)) hud.setSelected(selected); else audio.play('error'); }
  else if (k === 'x' && selected && !selected.isHero) document.getElementById('pSell').click();
  else if (k === 'h') heroSkill();
  else if (k === 'm' && game.hero) { if (game.hero.placed) beginHeroPlacing(); else heroSkill(); }
});

// ---------- Main loop ----------
let last = performance.now();
let time = 0;
let warm = true; // still compiling models in the background
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000;
  const dt = Math.min(0.05, raw);
  last = now;
  time += dt;

  let vdt = dt;
  if (game) {
    const playing = game.state === 'playing';
    // Possession slows the world down; the possession timer runs on real time.
    let slow = game.possessed ? POSSESS.timeScale : 1;
    // Hit-stop: a heartbeat of near-freeze on the biggest blows.
    if (hitStop > 0) { hitStop -= dt; slow *= 0.06; }
    if (cine.on) slow *= cine.k > 0.5 ? 0.25 : 1;
    vdt = paused ? 0 : dt * (playing ? speed * slow : 1);
    if (!paused) game.tickPossess(dt);
    if (playing && !paused) game.update(vdt);
    gameTime += vdt;
    for (const ev of game.events) {
      if (ev.t === 'spawn' && ev.enemy.def.boss && !bossSeen.has(ev.enemy.wave)) {
        bossSeen.add(ev.enemy.wave);
        hud.bossIntro(ev.enemy.type);
        audio.play('bossIntro');
        if (!game.possessed) startCine(ev.enemy);
        audio.setMood('boss');
      } else if (ev.t === 'death' && ev.enemy.def.boss) { hitStop = Math.max(hitStop, 0.14); ctx.addShake(0.9); if (!game.enemies.some((e) => e.def.boss && e.alive)) audio.setMood(null); }
      else if (ev.t === 'meteorImpact' && !ev.meteor.small) hitStop = Math.max(hitStop, 0.07);
      else if (ev.t === 'special') hitStop = Math.max(hitStop, 0.09);
      else if (ev.t === 'possess') { endCine(false); startPossessCamera(ev.tower); }
      else if (ev.t === 'unpossess') endPossessCamera();
      else if (ev.t === 'tooFar') hud.toast('너무 멀어요', '', 700);
      else if (ev.t === 'draft' && placing) cancelPlacing();
      else if (ev.t === 'draft') audio.play('draft');
    }
    hud.handleEvents(game.events);
    view.update(vdt, gameTime);
    game.events.length = 0;
    if (selected && !selected.isHero && !game.towers.includes(selected)) setSelected(null);
    // Once the opening reward is picked, go straight to dropping the hero in.
    if (!heroAsked && game.hero && !game.hero.placed && !game.draft && !placing && game.state === 'playing' && !paused) { heroAsked = true; beginHeroPlacing(); }
    if (placing && placing.startsWith('piece:') && !game.pieces[+placing.slice(6)]) cancelPlacing();
    if (game.state !== 'playing' && endShownFor !== game) {
      endShownFor = game;
      cancelPlacing();
      setSelected(null);
      audio.play(game.state === 'won' ? 'win' : 'lose');
      const g = game;
      const result = progress.commit(g);
      progress.clearRun();
      audio.setMood(null);
      submitScore(g);
      setTimeout(() => { if (game === g) { hud.showEnd(g, result); if (result.earned.length) audio.play('achieve'); } }, 1600);
    }
    // Runs are saved between rounds, so closing the tab costs at most one round.
    saveIn -= dt;
    if (saveIn <= 0 && !paused) { saveIn = 2; progress.saveRun(game); }
    // Optional: call the next round as soon as nothing is waiting for the player.
    if (settingsNow.auto && !paused && game.waveIndex >= 0 && game.countdown != null && game.countdown < 15 && !placing && !selected && !game.draft && !game.pieces.length && !hud.sheetOpen()) game.startNextWave(true);
    hud.update();
    ctx.setTimeOfDay(dayPhase(game));
  }
  if (warm) warm = view.warmNext(); else watchSpeed(raw);
  island.setTime(ctx.timeOfDay);
  updateCine(dt);
  updatePossessCamera(dt);
  fx.update(vdt, () => {});
  island.update(time, dt);
  ctx.render(dt);
}

// Afternoon at the start, sunset mid-run, night for the last boss. Endless cycles every 20 waves.
function dayPhase(g) {
  const w = Math.max(0, g.waveIndex + (g.spawners.length || g.enemies.length ? 0.5 : 0));
  if (g.totalWaves === Infinity) return 0.5 - 0.5 * Math.cos((w / 20) * Math.PI * 2);
  return Math.min(1, w / (g.totalWaves - 1));
}

// ---------- Boss cut-in ----------
// The camera swings over to the boss as it comes out of the portal, then back.
let hitStop = 0;
let heroAsked = false;
let saveIn = 2;
const bossSeen = new Set();
const cine = { on: false, t: 0, enemy: null, k: 0, pos: new THREE.Vector3(), target: new THREE.Vector3() };
const CINE_IN = 0.6, CINE_HOLD = 1.5, CINE_OUT = 0.7;
function startCine(enemy) {
  if (cine.on) return;
  cine.on = true; cine.t = 0; cine.enemy = enemy; cine.k = 0;
  document.body.classList.add('cine');
  cine.pos.copy(ctx.camera.position);
  cine.target.copy(ctx.controls.target);
  ctx.manual = true;
  ctx.controls.enabled = false;
  ctx.controls.autoRotate = false;
}
function endCine(instant) {
  if (!cine.on) return;
  cine.on = false;
  document.body.classList.remove('cine');
  if (instant || P.on) {
    if (!P.on) { ctx.camera.position.copy(cine.pos); ctx.controls.target.copy(cine.target); }
  } else { ctx.camera.position.copy(cine.pos); ctx.controls.target.copy(cine.target); }
  if (!P.on) { ctx.manual = false; ctx.controls.enabled = true; ctx.controls.update(); }
}
const cineEye = new THREE.Vector3(), cineLook = new THREE.Vector3();
function updateCine(dt) {
  if (!cine.on) return;
  cine.t += dt;
  const T = cine.t;
  const k = T < CINE_IN ? ease(T / CINE_IN) : T < CINE_IN + CINE_HOLD ? 1 : ease(Math.max(0, 1 - (T - CINE_IN - CINE_HOLD) / CINE_OUT));
  cine.k = k;
  const e = cine.enemy;
  const bx = e.pos.x, bz = e.pos.z;
  // A low three-quarter view in front of the boss, looking back at it.
  const dir = new THREE.Vector3(cine.pos.x - bx, 0, cine.pos.z - bz).normalize().multiplyScalar(0.75);
  dir.x += e.dir.x; dir.z += e.dir.z;
  dir.normalize();
  const far = 11 + e.def.size * 1.3;
  cineEye.set(bx + dir.x * far, e.pos.y + 5.5, bz + dir.z * far);
  cineLook.set(bx, e.pos.y + 1.4, bz);
  ctx.camera.position.lerpVectors(cine.pos, cineEye, k);
  const tg = new THREE.Vector3().lerpVectors(cine.target, cineLook, k);
  ctx.camera.lookAt(tg);
  if (T >= CINE_IN + CINE_HOLD + CINE_OUT) endCine(false);
}

// Boot: show the menu once the first frame is ready.
toMenu();
requestAnimationFrame((t) => {
  last = t;
  frame(t);
  setTimeout(() => { const l = document.getElementById('loading'); l.classList.add('done'); setTimeout(() => l.remove(), 700); }, 150);
});

// Expose a tiny hook for automated checks.
window.__skyisle = {
  get game() { return game; },
  start: (o = {}) => { runOpts = { mode: 'stage', stage: 1, map: 'meadow', ...o }; startGame(); },
  hud, progress, cine,
  tileToWorld, ctx, possessState: P,
  screenOf(c, r, y = 0) {
    const w = tileToWorld(c, r);
    const v = new THREE.Vector3(w.x, y, w.z).project(ctx.camera);
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + (v.x * 0.5 + 0.5) * rect.width, y: rect.top + (-v.y * 0.5 + 0.5) * rect.height };
  },
};
