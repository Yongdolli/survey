// Boots the game, runs the loop, reads input and moves between screens.
import { loadAssets } from './render/assets.js';
import { createStage } from './render/stage.js';
import { createView } from './render/view.js';
import { Numbers } from './render/numbers.js';
import { Game } from './game/sim.js';
import { HEROES, TALENTS, CHAPTERS, AFFIXES, MODES, BOSSES } from './game/data.js';
import { addLoot, wornStats } from './game/gear.js';
import { ALL } from './game/skills.js';
import { createHud, showCards, hideCards, showShop, hideShop, ownedHtml, statsHtml, renderHeroes, renderTalents, renderModes, renderGear, lootHtml } from './ui/hud.js';
import { initAudio, sfx, setTrack, tickMusic, setVolumes } from './audio.js';
import { load, save } from './meta.js';
import { createTalk } from './ui/talk.js';
import { portrait } from './render/portraits.js';
import { prologue, CHAPTER_TALK, BOSS_TALK, ending, voice } from './game/story.js';

const $ = (id) => document.getElementById(id);
const touch = matchMedia('(pointer: coarse)').matches;
if (touch) document.body.classList.add('touch');

let stage, view, hud, numbers, talk, game = null;
let scenes = []; // story beats waiting for a quiet moment
let preview = 'ria';
let mode = 'loading'; // home | play | story | cards | shop | pause | door | result
const meta = load();
let hitstop = 0, cardDelay = 0, endTimer = 0, dashQueued = false, ultQueued = false, tipsShown = {};
let menuSpin = 0;

// ---------------------------------------------------------- input
const keys = new Set();
const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0, active: false };
addEventListener('keydown', (e) => {
  if (e.repeat) { if (['Space', 'ShiftLeft', 'ShiftRight'].includes(e.code)) e.preventDefault(); return; }
  initAudio();
  if (mode === 'story') {
    if (['Space', 'Enter'].includes(e.code)) { e.preventDefault(); talk.next(); }
    else if (e.code === 'Escape') talk.skip();
    return;
  }
  keys.add(e.code);
  if (['Space', 'ShiftLeft', 'ShiftRight'].includes(e.code)) { dashQueued = true; e.preventDefault(); }
  if (['KeyQ', 'KeyE', 'KeyF'].includes(e.code)) ultQueued = true;
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (mode === 'play') openPause();
    else if (mode === 'pause') closePause();
  }
  if (mode === 'cards' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
    const b = document.querySelectorAll('#cardrow .card')[+e.code.slice(-1) - 1];
    if (b && performance.now() - cardsOpenedAt > 350) b.click();
  }
  if (mode === 'home' && e.code === 'Enter') openModes();
  if (e.code === 'Escape' && mode === 'home') { $('modes').classList.add('hidden'); $('gear').classList.add('hidden'); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); stick.active = false; if (mode === 'play') openPause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') openPause(); });

const stickEl = $('stick'), knob = stickEl.querySelector('.knob');
addEventListener('pointerdown', (e) => {
  initAudio();
  if (mode !== 'play') return;
  if (e.target !== $('c')) return;
  if (stick.active && e.pointerId !== stick.id) { dashQueued = true; return; } // a second finger rolls
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  stick.id = e.pointerId; stick.active = true;
  stick.ox = e.clientX; stick.oy = e.clientY; stick.x = 0; stick.y = 0;
  if (e.pointerType !== 'mouse') {
    stickEl.classList.remove('hidden');
    stickEl.style.left = e.clientX + 'px'; stickEl.style.top = e.clientY + 'px';
    knob.style.transform = '';
  }
});
addEventListener('pointermove', (e) => {
  if (!stick.active || e.pointerId !== stick.id) return;
  const R = 50;
  let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy;
  const d = Math.hypot(dx, dy);
  // the stick follows a finger that strays far, so turning around is quick
  if (d > R * 1.6) { stick.ox = e.clientX - (dx / d) * R * 1.6; stick.oy = e.clientY - (dy / d) * R * 1.6; dx = e.clientX - stick.ox; dy = e.clientY - stick.oy; stickEl.style.left = stick.ox + 'px'; stickEl.style.top = stick.oy + 'px'; }
  const k = Math.min(1, Math.hypot(dx, dy) / R);
  const l = Math.hypot(dx, dy) || 1;
  stick.x = (dx / l) * k; stick.y = (dy / l) * k;
  if (Math.hypot(dx, dy) < 8) stick.x = stick.y = 0;
  const kx = (dx / l) * Math.min(R, l), ky = (dy / l) * Math.min(R, l);
  knob.style.transform = `translate(${kx}px, ${ky}px)`;
});
const endStick = (e) => {
  if (e.pointerId !== stick.id) return;
  stick.active = false; stick.id = null; stick.x = stick.y = 0;
  stickEl.classList.add('hidden');
};
addEventListener('pointerup', endStick);
addEventListener('pointercancel', endStick);
const dashBtn = $('dashBtn');
dashBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); initAudio(); dashQueued = true; dashBtn.classList.add('pressed'); });
const ultBtn = $('ultBtn');
ultBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); initAudio(); ultQueued = true; ultBtn.classList.add('pressed'); });
addEventListener('pointerup', () => { dashBtn.classList.remove('pressed'); ultBtn.classList.remove('pressed'); });
addEventListener('contextmenu', (e) => e.preventDefault());

function readInput() {
  if (window.__sh.auto) return window.__sh.auto(game);
  let mx = 0, mz = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
  if (stick.active) { mx += stick.x; mz += stick.y; }
  const dash = dashQueued, ult = ultQueued;
  dashQueued = false; ultQueued = false;
  return { mx, mz, dash, ult };
}

// ---------------------------------------------------------- events -> sound, HUD
function pump(events) {
  const g = game;
  for (const ev of events) {
    view.handle(ev);
    switch (ev.type) {
      case 'shoot': sfx(ev.focus ? 'focus' : { nova: 'orb', mira: 'orb', rex: 'gun' }[g.hero.id] || 'shoot'); break;
      case 'ult': sfx('ult'); talk.ult(g.hero); hitstop = Math.max(hitstop, 0.3); break;
      case 'shieldblock': sfx('shieldhit'); tip('shield', '<b>방패병</b>은 앞에서 오는 화살을 막아요. 옆으로 돌거나 <b>집중 사격</b>으로 뚫어요', 4200); break;
      case 'evade': sfx('evade'); break;
      case 'puff': sfx('puff'); break;
      case 'snipe': sfx('snipe'); break;
      case 'ghost': sfx('ghost'); break;
      case 'healpulse': sfx('healpulse'); break;
      case 'thunder': sfx('thunder'); break;
      case 'barrierbreak': sfx('block'); break;
      case 'drain': hud.flash('hit', 0.08); break;
      case 'hitstop': hitstop = Math.max(hitstop, ev.t); break;
      case 'dmg': if (!ev.small) sfx(ev.crit || ev.focus ? 'crit' : 'hit'); break;
      case 'kill': sfx('kill', Math.min(12, g.combo)); break;
      case 'explode': sfx(ev.kind === 'spike' ? 'spike' : ['meteor', 'steam', 'slam', 'bomb', 'crystal'].includes(ev.kind) ? 'boom' : 'small-boom'); break;
      case 'wave': sfx('horn'); hud.toast(ev.n === ev.of ? '마지막 대군!' : `${ev.n}번째 대군`, ev.n === ev.of ? '대장이 나타났어요' : '또 몰려와요', 'boss'); break;
      case 'loot': sfx('loot'); hud.toast('장비 획득!', ev.src === 'boss' ? '보스가 장비를 떨어뜨렸어요' : '런이 끝나면 가방에 들어가요', 'shine'); break;
      case 'pull': sfx('laser'); break;
      case 'chain': sfx('zap'); break;
      case 'freeze': sfx('freeze'); break;
      case 'hurt': sfx('hurt'); hud.flash('hit', 0.15); break;
      case 'block': sfx('block'); break;
      case 'dash': sfx('dash'); tip('dash', '구르는 동안은 무적! 탄을 아슬아슬하게 스치면 <b>완벽 회피</b>예요'); break;
      case 'perfect': sfx('perfect'); hud.flash('perfect', 0.18); tip('perfect', '완벽 회피! 구르기가 바로 다시 차고 <b>집중 사격</b>이 준비돼요'); break;
      case 'focus': tip('focus', '<b>집중 사격!</b> 구르고 바로 멈추면 2.5배 피해로 꿰뚫어요', 4200); break;
      case 'xp': sfx('xp', g.level); break;
      case 'coin': sfx('coin'); break;
      case 'heal': sfx('heal'); break;
      case 'levelup': sfx('levelup'); cardDelay = 0.35; break;
      case 'clear':
        sfx('clear');
        if (g.kind === 'boss') {
          if (!g.won) {
            hud.toast('보스 처치!', CHAPTERS[g.chapter].name + ' 정복', 'boss');
            const b = g.C.boss;
            tell('down_' + b, [...BOSS_TALK[b].down, voice(g.hero.id, 'win')]);
          }
        }
        else if (g.kind === 'horde') hud.toast('대군 격퇴!', '골드 더미와 희귀 스킬', 'shine');
        else if (g.kind !== 'treasure' && g.kind !== 'spring' && g.kind !== 'shop') hud.toast('방 정리!', g.combo >= 10 ? `${g.combo} 연속 처치` : '');
        break;
      case 'doors': if (!g.won) { sfx('door'); tip('doors', '문 위의 표시를 보고 <b>다음 방을 골라</b> 걸어 들어가요', 4000); } break;
      case 'room': onRoom(); break;
      case 'boss': {
        sfx('boss'); setTrack(ev.e.type === 'sovereign' ? 'final' : 'boss');
        const b = ev.e.type;
        if (!window.__sh.nostory) scenes.push({ cut: b });
        tell('boss_' + b, [...BOSS_TALK[b].intro, voice(g.hero.id, 'ready')]);
        break;
      }
      case 'phase2': sfx('boss'); hud.toast(ev.third ? '최후의 발악!' : '분노!', ev.third ? '모든 패턴이 훨씬 빨라져요' : '패턴이 빨라져요', 'boss'); break;
      case 'bossmove': if (ev.pattern === 'laser') setTimeout(() => sfx('laser'), 1000); break;
      case 'blinkwarn': sfx('warn'); break;
      case 'thud': case 'slam': sfx('thud'); break;
      case 'pot': sfx('pot'); break;
      case 'chest': sfx('chest'); cardDelay = 0.5; break;
      case 'spring': hud.toast('샘물', '체력 40% 회복'); break;
      case 'shop': if (mode === 'play') openShop(); break;
      case 'buy': sfx('buy'); break;
      case 'combo': sfx('combo', ev.n / 5); break;
      case 'charge': sfx('charge'); break;
      case 'revive': sfx('levelup'); hud.toast('되살아났다!', '두 번째 기회'); break;
      case 'dead': sfx('dead'); setTrack(null); endTimer = 1.8; break;
      case 'victory': sfx('victory'); setTrack('calm'); hud.toast(g.mode === 'act2' ? '별의 정원 정복' : '탑 정복', `${BOSSES[g.C.boss].name}을(를) 물리쳤어요`, 'shine'); endTimer = 3;
        tell('end_' + g.mode, [...BOSS_TALK[g.C.boss].down, ...ending(g.hero.id, g.mode === 'act2')]);
        break;
      case 'door': break;
    }
  }
  events.length = 0;
}

function tip(id, html, ms) {
  if (meta.runs >= 3 || tipsShown[id]) return;
  tipsShown[id] = true;
  hud.hint(html, ms);
}

function onRoom() {
  const g = game;
  const rest = ['treasure', 'spring', 'shop'].includes(g.kind);
  document.body.dataset.ch = g.chapter;
  setTrack(g.kind === 'boss' ? (g.C.boss === 'sovereign' ? 'final' : 'boss') : rest ? 'calm' : ['forest', 'canyon', 'frost', 'crystal', 'volcano', 'garden'][g.chapter]);
  if (g.room === 0) {
    if (g.mode !== 'endless') tell('land' + g.chapter, CHAPTER_TALK[g.chapter]);
    if (g.leg > 0 || g.mode !== 'act1') hud.toast(CHAPTERS[g.chapter].name, g.endless ? `무한의 탑 ${g.floor}층` : `${g.chapter + 1}장`);
  }
  else if (g.kind === 'horde') hud.toast('대군 습격!', '세 번 몰려와요 — 버티면 큰 보상', 'boss');
  else if (g.kind === 'elite') {
    const el = g.enemies.find((e) => e.elite) || g.pending.find((e) => e.elite);
    const names = el?.affix?.map((k) => AFFIXES[k].name).join(' · ');
    hud.toast('정예 출현!', names ? `${names} — 이기면 희귀 스킬 하나 더` : '이기면 희귀 스킬 하나 더', '');
  }
  else if (g.kind === 'treasure') hud.toast('보물 방', '상자를 열어 봐요', 'shine');
  else if (g.kind === 'shop') hud.toast('상점', '상인에게 다가가요');
  else if (g.kind === 'spring') hud.toast('샘', '샘물에 들어가면 회복');
}

// ---------------------------------------------------------- story
// queue a conversation; each one plays only the first time
function tell(id, lines) {
  if (window.__sh.nostory || meta.seen[id]) return;
  meta.seen[id] = true;
  save(meta);
  scenes.push({ lines, scenic: id === 'prologue' || id.startsWith('end_') });
}

function playScene() {
  const sc = scenes.shift();
  mode = 'story';
  stick.active = false; stick.id = null; stick.x = stick.y = 0; stickEl.classList.add('hidden');
  const g = game;
  const run = sc.cut ? talk.boss(sc.cut) : talk.play(sc.lines, g.hero.id, sc.scenic);
  run.then(() => {
    if (game !== g || mode !== 'story') return;
    mode = 'play';
    keys.clear(); dashQueued = ultQueued = false;
    if (!scenes.length) startTip();
  });
}

// ---------------------------------------------------------- flow
function applySettings() {
  const s = meta.settings;
  setVolumes(s.music, s.sfx);
  numbers.enabled = s.numbers;
}

function newGame(heroId, demo = false, runMode = 'act1') {
  game = new Game({ heroId, talents: demo ? {} : meta.talents, gear: demo ? null : wornStats(meta), mode: runMode });
  if (demo) { game.enemies = []; game.pending = []; game.p.face = 0.35; game.p.iframes = 0; }
  view.setGame(game);
  game.events.length = 0;
  document.body.dataset.ch = game.chapter;
}

function goHome() {
  mode = 'home';
  hideAll();
  talk.reset();
  scenes = [];
  $('home').classList.remove('hidden');
  hud.show(false);
  preview = meta.hero;
  newGame(meta.hero, true);
  stage.zoom = 0.4; stage.menuK = 1;
  setTrack('calm');
  renderHome();
}

function renderHome() {
  $('coins').textContent = meta.coins;
  const R = meta.records;
  $('best').textContent = R.act1.room ? [`1부 ${R.act1.wins ? `정복 ${R.act1.wins}회` : `${R.act1.room}번 방`}`, R.act2.room ? `2부 ${R.act2.wins ? `정복 ${R.act2.wins}회` : `${R.act2.room}번 방`}` : '', R.endless.room ? `무한의 탑 ${R.endless.room}층` : ''].filter(Boolean).join(' · ') : '여섯 개의 땅, 끝없는 탑. 끝까지 올라가 봐요!';
  const fresh = meta.gear.items.filter((q) => q.fresh).length;
  $('gearBtn').innerHTML = `장비${fresh ? `<i class="dot">${fresh}</i>` : ''}`;
  renderHeroes(meta, preview, (id) => {
    sfx('click');
    preview = id;
    if (meta.heroes.includes(id)) { meta.hero = id; save(meta); }
    newGame(id, true);
    renderHome();
  }, portrait);
}

function buyHero(id) {
  const h = HEROES.find((q) => q.id === id);
  if (meta.coins < h.cost) { sfx('nope'); return; }
  meta.coins -= h.cost; meta.heroes.push(id); meta.hero = id; save(meta);
  sfx('chest');
  renderHome();
}

function hideAll() {
  for (const id of ['home', 'cards', 'shop', 'pause', 'result', 'talents', 'settings', 'modes', 'gear']) $(id).classList.add('hidden');
}

function openModes() {
  sfx('click');
  renderModes(meta, (id) => { meta.lastMode = id; save(meta); startRun(id); });
  $('modes').classList.remove('hidden');
}

function openGear() {
  renderGear(meta, {
    save: () => save(meta),
    sfx,
    refresh: () => { $('coins').textContent = meta.coins; },
  });
  $('gear').classList.remove('hidden');
}

function startRun(runMode = meta.lastMode || 'act1') {
  if (typeof runMode !== 'string' || !MODES[runMode]) runMode = 'act1';
  initAudio();
  sfx('click');
  hideAll();
  hud.reset();
  talk.reset();
  scenes = [];
  newGame(meta.hero, false, runMode);
  tipsShown = {};
  mode = 'play';
  hud.show(true);
  hitstop = 0; endTimer = 0; cardDelay = 0.4;
  if (runMode === 'act1') tell('prologue', prologue(meta.hero));
  onRoom();
  portrait(meta.hero, 'angry'); // ready for the first ultimate
  if (!scenes.length) startTip();
}
const startTip = () => tip('start', '<b>움직이면</b> 피하고, <b>멈추면</b> 가장 가까운 적을 자동으로 쏴요', 4500);

let cardsOpenedAt = 0;
function openCards() {
  const g = game;
  let reason = null, minRarity = null;
  if (g.extraCards.length) { const x = g.extraCards.shift(); reason = x.reason; minRarity = x.minRarity; }
  else g.pendingCards--;
  const titles = { chest: ['보물 상자!', '희귀 이상의 스킬 하나'], elite: ['정예 처치 보상', '희귀 이상의 스킬 하나'], start: ['출발 선물', '처음부터 스킬 하나'],
    horde: ['대군 격퇴 보상', '희귀 이상의 스킬 하나'], act2: ['상층의 축복', '높은 탑에 맞서도록 희귀 스킬 하나'] };
  const [title, sub] = reason ? titles[reason] : ['레벨 업!', `레벨 ${g.level - g.pendingCards} · 스킬 하나를 골라요`];
  let cards = g.cards(minRarity);
  if (!cards.length) return;
  mode = 'cards';
  stick.active = false; stickEl.classList.add('hidden');
  cardsOpenedAt = performance.now();
  const render = () => showCards({
    title, sub, cards, owned: g.owned, rerolls: g.rerolls,
    onPick: (sk) => {
      g.take(sk.id);
      pump(g.events);
      sfx(sk.rarity === 'fusion' ? 'fusion' : 'card');
      hideCards();
      mode = 'play';
      cardDelay = 0.25;
      if (sk.rarity === 'fusion') hud.toast(sk.name, '융합 완성', 'shine');
    },
    onReroll: () => {
      if (g.rerolls <= 0) return;
      g.rerolls--;
      cards = g.cards(minRarity);
      sfx('card');
      render();
    },
  });
  render();
  sfx('card');
}

function openShop() {
  mode = 'shop';
  stick.active = false; stickEl.classList.add('hidden');
  showShop(game, (i) => {
    if (game.buy(i)) { pump(game.events); } else sfx('nope');
  }, () => { hideShop(); mode = 'play'; sfx('click'); });
}

function openPause() {
  if (mode !== 'play') return;
  mode = 'pause';
  const g = game;
  $('pauseStats').innerHTML = statsHtml([
    [g.endless ? `${g.floor}층` : `${g.chapter + 1}-${g.room + 1}`, g.endless ? '무한의 탑' : '현재 방'], [g.level, '레벨'], [g.kills, '처치'], [`${Math.round(g.s.atk * g.s.atkMul)}`, '공격력'],
    [`${g.s.aps.toFixed(2)}/초`, '공격 속도'], [`${Math.round(g.s.crit * 100)}%`, '치명타'],
  ]);
  $('owned').innerHTML = ownedHtml(g.owned);
  $('pause').classList.remove('hidden');
}
function closePause() { $('pause').classList.add('hidden'); mode = 'play'; }

function endRun() {
  const g = game;
  mode = 'result';
  hud.show(false);
  const earned = g.coinsEarned();
  meta.coins += earned;
  meta.runs++;
  const reached = g.floor;
  const rec = meta.records[g.mode];
  const newBest = reached > rec.room;
  if (newBest) rec.room = reached;
  if (g.won) { rec.wins++; meta.best.wins++; }
  if (reached > meta.best.room) meta.best.room = reached;
  meta.best.kills = Math.max(meta.best.kills, g.kills);
  const loot = addLoot(meta, g.loot);
  meta.coins += loot.coins;
  save(meta);
  $('resultTitle').textContent = g.won ? (g.mode === 'act2' ? '별의 정원 정복!' : '탑 정복!') : '쓰러졌어요';
  $('resultTitle').className = g.won ? 'win' : '';
  const unlocked = g.won && g.mode === 'act1' && rec.wins === 1;
  $('resultSub').textContent = g.won ? (g.mode === 'act2' ? '여섯 개의 땅을 모두 지나 별의 군주를 물리쳤어요' : '세 층을 모두 올라 별을 되찾았어요')
    : g.endless ? `무한의 탑 ${reached}층 · ${CHAPTERS[g.chapter].name}에서${newBest ? ' · 최고 기록!' : ''}` : `${CHAPTERS[g.chapter].name} ${g.room + 1}번 방에서`;
  const mins = Math.floor(g.time / 60), secs = Math.floor(g.time % 60);
  $('resultStats').innerHTML = statsHtml([[g.endless ? `${reached}층` : `${reached}/30`, g.endless ? '도달한 층' : '도달한 방'], [g.level, '레벨'], [g.kills, '처치'], [g.bossesBeaten, '보스'], [`${mins}:${String(secs).padStart(2, '0')}`, '시간']]);
  const next = HEROES.find((h) => !meta.heroes.includes(h.id));
  $('earned').innerHTML = `<span class="g-ico"></span>+${earned + loot.coins} 코인` + (loot.coins ? `<small> (가방이 가득 차 약한 장비를 분해했어요)</small>` : '')
    + (unlocked ? `<div class="unlock">2부 · 별의 상층과 무한의 탑이 열렸어요!</div>` : '')
    + (next && meta.coins >= next.cost ? `<div class="unlock">새 영웅 ${next.name}을(를) 데려올 수 있어요!</div>` : '');
  $('resultLoot').innerHTML = lootHtml(loot.got);
  $('resultSkills').innerHTML = ownedHtml(g.owned);
  $('result').classList.remove('hidden');
}

// buttons
$('startBtn').onclick = () => { const b = $('startBtn').dataset.buy; if (b) buyHero(b); else openModes(); };
$('gearBtn').onclick = () => { sfx('click'); openGear(); };
$('gearClose').onclick = () => { sfx('click'); $('gear').classList.add('hidden'); renderHome(); };
$('modesClose').onclick = () => { sfx('click'); $('modes').classList.add('hidden'); };
$('pauseBtn').onclick = () => { sfx('click'); openPause(); };
$('resumeBtn').onclick = () => { sfx('click'); closePause(); };
$('quitBtn').onclick = () => { sfx('click'); $('pause').classList.add('hidden'); game.state = 'dead'; endRun(); };
$('againBtn').onclick = () => startRun(game?.mode || meta.lastMode);
$('homeBtn').onclick = () => { sfx('click'); goHome(); };
$('talentBtn').onclick = () => { sfx('click'); openTalents(); };
$('talentClose').onclick = () => { sfx('click'); $('talents').classList.add('hidden'); renderHome(); };
function openTalents() {
  renderTalents(meta, (id) => {
    const t = TALENTS.find((q) => q.id === id);
    const lv = meta.talents[id] || 0;
    const cost = t.cost(lv);
    if (lv >= t.max || meta.coins < cost) { sfx('nope'); return; }
    meta.coins -= cost; meta.talents[id] = lv + 1; save(meta);
    sfx('buy');
    openTalents();
  });
  $('talents').classList.remove('hidden');
}
let settingsFrom = null;
function openSettings(from) {
  settingsFrom = from;
  const s = meta.settings;
  $('setMusic').value = s.music; $('setSfx').value = s.sfx; $('setNumbers').checked = s.numbers; $('setShake').checked = s.shake;
  document.querySelectorAll('#setQuality button').forEach((b) => b.classList.toggle('on', b.dataset.q === stage.quality));
  $('settings').classList.remove('hidden');
}
$('settingsBtn').onclick = () => { sfx('click'); openSettings('home'); };
$('pauseSettings').onclick = () => { sfx('click'); openSettings('pause'); };
$('settingsClose').onclick = () => { sfx('click'); $('settings').classList.add('hidden'); };
$('setMusic').oninput = (e) => { meta.settings.music = +e.target.value; applySettings(); save(meta); };
$('setSfx').oninput = (e) => { meta.settings.sfx = +e.target.value; applySettings(); save(meta); sfx('coin'); };
$('setNumbers').onchange = (e) => { meta.settings.numbers = e.target.checked; applySettings(); save(meta); };
$('setShake').onchange = (e) => { meta.settings.shake = e.target.checked; save(meta); };
document.querySelectorAll('#setQuality button').forEach((b) => { b.onclick = () => { stage.setQuality(b.dataset.q); openSettings(settingsFrom); }; });
for (const id of ['startBtn', 'againBtn']) $(id).addEventListener('pointerenter', () => sfx('hover'));

// ---------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const realDt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const dt = Math.min(0.05, realDt);
  tickMusic();
  if (!game) return;
  const g = game;
  let viewDt = 0;
  if (mode === 'play') {
    if (hitstop > 0) { hitstop -= realDt; }
    else {
      g.update(dt, readInput());
      pump(g.events);
      viewDt = dt * (g.slow > 0 ? g.slowK : 1);
    }
    if (g.state === 'door' && mode === 'play') {
      mode = 'door';
      sfx('door');
      $('fade').classList.add('on');
      setTimeout(() => {
        g.goThrough();
        pump(g.events);
        stage.focusZ = g.p.z;
        $('fade').classList.remove('on');
        mode = 'play';
        cardDelay = 0.4;
      }, 320);
    }
    if (mode === 'play' && g.state !== 'dead' && scenes.length) playScene();
    if (mode === 'play' && g.state === 'play' && (g.pendingCards > 0 || g.extraCards.length)) {
      cardDelay -= realDt;
      if (cardDelay <= 0) openCards();
    }
    if (endTimer > 0) {
      endTimer -= realDt;
      viewDt = viewDt || dt * 0.5;
      if (endTimer <= 0) endRun();
    }
    if (g.state === 'dead') viewDt = dt * 0.6;
    hud.update(g, realDt, view);
  } else if (mode === 'home') {
    menuSpin += realDt;
    g.p.face = -0.1 + Math.sin(menuSpin * 0.6) * 0.3;
    viewDt = dt;
    stage.zoom += (0.4 - stage.zoom) * Math.min(1, realDt * 3);
    stage.menuK += (1 - stage.menuK) * Math.min(1, realDt * 3);
  } else if (mode === 'result') {
    viewDt = dt * 0.5;
  } else if (mode === 'story') {
    g.p.moving = false;
    viewDt = dt;
  }
  if (mode !== 'home') { const zt = window.__sh.zoom ?? (g.kind === 'boss' ? 1.02 + (g.boss?.height || 3) * 0.042 : g.kind === 'horde' ? 1.06 : 1); stage.zoom += (zt - stage.zoom) * Math.min(1, realDt * 2.5); stage.menuK += (0 - stage.menuK) * Math.min(1, realDt * 2.5); }
  if (!meta.settings.shake) stage.shake = 0;
  view.update(viewDt, realDt);
  stage.render();
}

// ---------------------------------------------------------- boot
(async function boot() {
  await loadAssets();
  stage = createStage($('c'));
  numbers = new Numbers($('nums'), stage);
  view = createView(stage, numbers);
  hud = createHud();
  talk = createTalk(sfx);
  hud.onUltReady = () => { if (mode === 'play') { sfx('ready'); tip('ult', touch ? '<b>필살기 준비!</b> 오른쪽 아래 빛나는 별 버튼을 눌러요' : '<b>필살기 준비!</b> Q 키를 눌러 써요', 4000); } };
  applySettings();
  goHome();
  $('loading').style.opacity = '0';
  setTimeout(() => $('loading').remove(), 400);
  requestAnimationFrame(frame);
})();

// for automated checks
window.__sh = { get game() { return game; }, get mode() { return mode; }, startRun, openCards: () => openCards(), meta, ALL,
  calls() { stage.setQuality("low"); return new Promise((r) => setTimeout(() => r(stage.renderer.info.render.calls), 300)); },
  jump(leg, room, kind) { game.leg = leg; game.chapter = game.chapterAt(leg); game.room = room - 1; game.enterRoom(kind); pump(game.events); stage.focusZ = game.p.z; },
  openGear: () => openGear(), openModes: () => openModes(), save: () => save(meta) };
