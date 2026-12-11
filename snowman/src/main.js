import { LEVELS } from './game/levels.js';
import { createGame, step, starsFor } from './game/sim.js';
import { HOLE_HP } from './game/world.js';
import { View } from './render/view.js';
import { Hud } from './ui/hud.js';
import * as audio from './audio.js';
import { progress } from './progress.js';
import './style.css';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const view = new View(canvas);
const hud = new Hud();

let index = 0;
let game = null;
let mode = 'menu'; // menu | play | result
let paused = false; // menu opened during a level
let resultTimer = 0;
let lastFreezeSfx = 0;
let litWarned = false;

// ---------------------------------------------------------------- input
const keys = new Set();
const pointer = { dragT: null, wheelT: null, hold: 0, stick: null };

function readInput() {
  let mx = 0, mz = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
  if (pointer.stick?.active) { mx += pointer.stick.x; mz += pointer.stick.y; }
  let sun = pointer.hold;
  if (keys.has('KeyQ')) sun += 1;
  if (keys.has('KeyE')) sun -= 1;
  if (sun) pointer.wheelT = null;
  let sunTarget = pointer.dragT ?? pointer.wheelT;
  if (pointer.wheelT != null && Math.abs(game.t - pointer.wheelT) < 0.005) pointer.wheelT = null;
  return { mx, mz, sun: Math.sign(sun), sunTarget: sun ? null : sunTarget };
}

addEventListener('keydown', (e) => {
  if (e.repeat && !['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'].includes(e.code) && !e.code.startsWith('Arrow')) return;
  audio.initAudio();
  keys.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (e.code === 'KeyR' && (mode === 'play' || mode === 'result')) startLevel(index);
  else if (e.code === 'Escape') {
    if (!$('confirm').classList.contains('hidden')) $('confirm').classList.add('hidden');
    else if (mode === 'play' && !paused) openMenu(true);
    else if (mode === 'menu' && paused) closeMenu();
    else if (mode === 'result') openMenu(false);
  } else if (e.code === 'Enter' && mode === 'result') $('res-next').click();
  else if (e.code === 'Enter' && mode === 'menu') $('btn-play').click();
  else if (e.code === 'KeyM') toggleSound();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); pointer.hold = 0; pointer.dragT = null; });

// sun dial: drag the sun along its arc
const dial = $('dial');
dial.addEventListener('pointerdown', (e) => {
  if (!game || game.mode !== 'free' || mode !== 'play') return;
  audio.initAudio();
  dial.setPointerCapture(e.pointerId);
  pointer.dragT = hud.dialTime(e.clientX, e.clientY);
});
dial.addEventListener('pointermove', (e) => { if (pointer.dragT != null) pointer.dragT = hud.dialTime(e.clientX, e.clientY); });
const endDrag = () => { pointer.dragT = null; };
dial.addEventListener('pointerup', endDrag);
dial.addEventListener('pointercancel', endDrag);
addEventListener('wheel', (e) => {
  if (mode !== 'play' || game.mode !== 'free') return;
  const base = pointer.wheelT ?? game.t;
  pointer.wheelT = Math.max(game.tMin, Math.min(game.tMax, base + Math.sign(e.deltaY) * 0.04));
}, { passive: true });

for (const [id, dir] of [['sun-left', 1], ['sun-right', -1]]) {
  const b = $(id);
  b.addEventListener('pointerdown', (e) => { audio.initAudio(); b.setPointerCapture(e.pointerId); pointer.hold = dir; b.classList.add('down'); });
  const up = () => { if (pointer.hold === dir) pointer.hold = 0; b.classList.remove('down'); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
}

// drag anywhere on the scene to walk (a joystick appears under a finger)
const stickEl = $('stick');
canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'play') return;
  audio.initAudio();
  canvas.setPointerCapture(e.pointerId);
  pointer.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0, active: true };
  if (e.pointerType !== 'mouse') {
    stickEl.style.left = `${e.clientX}px`; stickEl.style.top = `${e.clientY}px`;
    stickEl.classList.add('on');
  }
});
canvas.addEventListener('pointermove', (e) => {
  const s = pointer.stick;
  if (!s || s.id !== e.pointerId) return;
  let dx = (e.clientX - s.ox) / 50, dy = (e.clientY - s.oy) / 50;
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  s.x = len < 0.15 ? 0 : dx; s.y = len < 0.15 ? 0 : dy;
  stickEl.firstElementChild.style.transform = `translate(${dx * 36}px, ${dy * 36}px)`;
});
const endStick = (e) => {
  if (pointer.stick && pointer.stick.id === e.pointerId) pointer.stick = null;
  stickEl.classList.remove('on');
  stickEl.firstElementChild.style.transform = '';
};
canvas.addEventListener('pointerup', endStick);
canvas.addEventListener('pointercancel', endStick);

// ---------------------------------------------------------------- flow
function unlocked(i) { return i === 0 || progress.cleared(LEVELS[i - 1].id); }

function startLevel(i) {
  index = i;
  game = createGame(LEVELS[i]);
  view.load(game);
  hud.showLevel(game, i);
  mode = 'play'; paused = false; litWarned = false;
  clearTimeout(resultTimer); resultTimer = 0;
  $('menu').classList.add('hidden');
  $('result').classList.add('hidden');
  $('hud').classList.remove('hidden');
  hud.toast(LEVELS[i].tip, 6500);
}

function openMenu(pause) {
  paused = pause;
  if (!pause) {
    // show the next level as a living backdrop
    const i = Math.min(index, LEVELS.length - 1);
    game = createGame(LEVELS[i]);
    view.load(game);
    $('hud').classList.add('hidden');
  }
  mode = 'menu';
  $('result').classList.add('hidden');
  hud.hideToast();
  $('btn-play').textContent = pause ? '계속하기' : index === 0 && !progress.cleared(LEVELS[0].id) ? '시작하기' : `${index + 1}단계 하기`;
  hud.buildMenu(LEVELS, progress, index, (i) => { audio.initAudio(); audio.sfx('click'); startLevel(i); });
  $('menu').classList.remove('hidden');
}

function closeMenu() {
  $('menu').classList.add('hidden');
  mode = 'play'; paused = false;
}

$('btn-play').addEventListener('click', () => {
  audio.initAudio(); audio.sfx('click');
  if (paused) closeMenu(); else startLevel(index);
});
$('btn-restart').addEventListener('click', () => { audio.sfx('click'); startLevel(index); });
$('btn-menu').addEventListener('click', () => { audio.sfx('click'); openMenu(true); });
$('btn-sound').addEventListener('click', () => { audio.initAudio(); toggleSound(); });
$('res-retry').addEventListener('click', () => { audio.sfx('click'); startLevel(index); });
$('res-next').addEventListener('click', () => {
  audio.sfx('click');
  if (game.state === 'won' && index + 1 < LEVELS.length) startLevel(index + 1);
  else { if (game.state === 'won') index = 0; openMenu(false); }
});
$('btn-reset').addEventListener('click', () => $('confirm').classList.remove('hidden'));
$('confirm-no').addEventListener('click', () => $('confirm').classList.add('hidden'));
$('confirm-yes').addEventListener('click', () => {
  progress.reset(); index = 0;
  $('confirm').classList.add('hidden');
  openMenu(false);
});
const qualityBox = $('opt-quality');
qualityBox.checked = progress.quality === 'high';
qualityBox.addEventListener('change', () => {
  progress.quality = qualityBox.checked ? 'high' : 'low';
  view.setQuality(qualityBox.checked);
  onResize();
});

function toggleSound() {
  progress.muted = !progress.muted;
  audio.setMuted(progress.muted);
  $('sound-use').setAttribute('href', progress.muted ? '#i-mute' : '#i-sound');
}
audio.setMuted(progress.muted);
$('sound-use').setAttribute('href', progress.muted ? '#i-mute' : '#i-sound');

function finish() {
  const won = game.state === 'won';
  const stars = starsFor(game);
  let info, next;
  if (won) {
    const rec = progress.record(game.def.id, stars, game.time);
    const secs = game.time.toFixed(1);
    info = `걸린 시간 ${secs}초${rec.newBest ? ' · 최고 기록!' : ''}`;
    if (index + 1 >= LEVELS.length) info = `마지막 이글루까지 왔어요! ${info}`;
    next = index + 1 < LEVELS.length ? '다음 단계 <kbd>Enter</kbd>' : '처음 화면 <kbd>Enter</kbd>';
    if (stars) setTimeout(() => audio.sfx('star'), 300);
  } else {
    info = game.reason === 'water'
      ? '얼음 위에서 해를 돌리면 그늘이 비켜나 얼음이 녹아요. 건넌 다음에 돌리세요.'
      : '그늘에 선 채로 해를 돌려 보세요. 해가 낮을수록 그림자가 길어지고, 햇볕도 약해져요.';
    next = '단계 고르기 <kbd>Esc</kbd>';
  }
  mode = 'result';
  hud.hideToast();
  hud.showResult(game, stars, info, next);
}

// ---------------------------------------------------------------- events from the rules
function handleEvents() {
  const P = game.player;
  for (const ev of game.events) {
    switch (ev.type) {
      case 'flake':
        audio.sfx('flake');
        view.particles.burst('sparkle', ev.x, ev.z, 26, 0.6);
        break;
      case 'freeze': case 'thaw': {
        const near = Math.hypot(ev.x - P.x, ev.z - P.z) < 5;
        if (near && performance.now() - lastFreezeSfx > 90) { audio.sfx(ev.type); lastFreezeSfx = performance.now(); }
        if (ev.type === 'freeze') view.particles.burst('ice', ev.x, ev.z, 6, 0.05);
        break;
      }
      case 'door': audio.sfx('door'); break;
      case 'push': audio.sfx('push'); view.particles.burst('dust', P.x, P.z, 6, 0.1); break;
      case 'raft': audio.sfx('raft'); view.particles.burst('splash', ev.x, ev.z, 20, 0); break;
      case 'hole':
        hud.toast(`눈이 <b>${HOLE_HP}%</b> 아래로 작아져야 구멍을 지날 수 있어요. 햇볕을 조금 쬐어 보세요.`, 4500);
        audio.sfx('bump');
        break;
      case 'win':
        audio.sfx('win');
        view.particles.burst('confetti', game.W.goal.x, game.W.goal.z, 60, 0.6);
        break;
      case 'lose':
        if (ev.reason === 'water') { audio.sfx('splash'); view.particles.burst('splash', P.x, P.z, 34, 0); }
        else audio.sfx('lose');
        view.shake = 0.15;
        break;
    }
  }
  if (!litWarned && P.lit > 0.5 && game.time > 0.5 && index === 0) {
    litWarned = true;
    hud.toast('앗, 햇빛! 눈이 녹고 있어요. <b>그림자</b> 안으로 돌아가세요.', 3500);
  }
}

// ---------------------------------------------------------------- sky follows the clock
let skyKey = '';
function paintSky(t) {
  const k = t.toFixed(3);
  if (k === skyKey) return;
  skyKey = k;
  const low = 1 - Math.sin(Math.PI * t);
  const mix = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v) * f));
  const rgb = (c) => `rgb(${c.join(',')})`;
  const top = mix([120, 200, 255], [255, 170, 140], low * 0.9);
  const bottom = mix([232, 246, 255], [255, 232, 210], low);
  const glow = mix([255, 240, 190], [255, 160, 110], low);
  const s = document.documentElement.style;
  s.setProperty('--sky1', rgb(top));
  s.setProperty('--sky2', rgb(bottom));
  s.setProperty('--glow', `rgba(${glow.join(',')},${0.55 + low * 0.3})`);
  s.setProperty('--sunx', `${(1 - t) * 100}%`);
}

// ---------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const secs = now / 1000;
  if (mode === 'play' && !paused) {
    step(game, readInput(), dt);
    handleEvents();
    if (game.state !== 'play' && !resultTimer) resultTimer = setTimeout(finish, game.state === 'won' ? 1300 : 1500);
  } else if (mode === 'menu' && !paused) {
    // backdrop: the sun sweeps back and forth, nobody melts
    step(game, { sunTarget: 0.5 - 0.42 * Math.cos(secs * 0.22) }, dt);
    game.player.hp = 100; game.state = 'play';
  }
  audio.setSizzle(mode === 'play' && !paused && game.state === 'play' ? game.player.lit : 0);
  audio.tickMusic();
  paintSky(game.t);
  view.update(game, dt, secs);
  hud.update(game);
  requestAnimationFrame(frame);
}

function onResize() {
  view.resize(innerWidth, innerHeight);
}
addEventListener('resize', onResize);

// start on the first level not yet cleared
index = Math.max(0, LEVELS.findIndex((L, i) => unlocked(i) && !progress.cleared(L.id)));
if (index < 0 || !unlocked(index)) index = 0;
view.setQuality(progress.quality === 'high');
openMenu(false);
onResize();
requestAnimationFrame(frame);
