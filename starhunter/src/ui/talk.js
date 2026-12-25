// Dialogue boxes, the boss cut-in and the ultimate cut-in.
import { SPEAKERS } from '../game/story.js';
import { HEROES, BOSSES } from '../game/data.js';
import { portrait } from '../render/portraits.js';
import keyart from '../assets/keyart.webp?inline';

const $ = (id) => document.getElementById(id);

export function createTalk(sfx) {
  const root = $('talk'), face = $('talkFace'), nameEl = $('talkName'), textEl = $('talkText');
  let lines = null, i = 0, shown = 0, timer = 0, done = null, heroId = 'ria', openedAt = 0;
  let cutDone = null, cutTimer = 0, ultTimer = 0;

  function type() {
    clearInterval(timer);
    const full = lines[i][1];
    shown = 0;
    textEl.textContent = '';
    timer = setInterval(() => {
      shown += 1;
      textEl.textContent = full.slice(0, shown);
      if (shown >= full.length) clearInterval(timer);
    }, 24);
  }
  function show() {
    const [who, , expr] = lines[i];
    const isHero = who === 'hero';
    const hero = HEROES.find((h) => h.id === heroId);
    const s = isHero ? hero : SPEAKERS[who];
    root.classList.toggle('right', isHero);
    root.style.setProperty('--c', s.color);
    face.src = portrait(isHero ? heroId : who, expr || 'open');
    face.classList.remove('pop'); void face.offsetWidth; face.classList.add('pop');
    nameEl.textContent = s.name;
    type();
  }
  function close() {
    clearInterval(timer);
    root.classList.add('hidden');
    lines = null;
    const d = done; done = null;
    d?.();
  }
  function next() {
    if (!lines) return false;
    if (performance.now() - openedAt < 250) return true;
    if (shown < lines[i][1].length) { clearInterval(timer); shown = lines[i][1].length; textEl.textContent = lines[i][1]; return true; }
    i++;
    if (i >= lines.length) close();
    else { sfx('click'); show(); }
    return true;
  }
  function endCut() {
    if (!cutDone) return false;
    clearTimeout(cutTimer);
    $('cutin').classList.add('hidden');
    const d = cutDone; cutDone = null;
    d();
    return true;
  }

  root.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.target.id !== 'talkSkip') next(); });
  $('talkSkip').onclick = () => { sfx('click'); close(); };
  $('cutin').addEventListener('pointerdown', (e) => { e.stopPropagation(); endCut(); });

  return {
    get open() { return !!lines || !!cutDone; },
    next: () => next() || endCut(),
    skip: () => { if (lines) close(); else endCut(); },
    // scenic: the tower painting behind the opening and the endings
    play(script, hero, scenic = false) {
      return new Promise((resolve) => {
        lines = script; heroId = hero; i = 0; done = resolve; openedAt = performance.now();
        root.style.backgroundImage = scenic ? `linear-gradient(180deg, transparent 55%, rgba(8, 14, 30, 0.55)), url("${keyart}")` : '';
        root.classList.remove('hidden');
        show();
      });
    },
    boss(type) {
      const b = BOSSES[type];
      return new Promise((resolve) => {
        const el = $('cutin');
        el.style.setProperty('--c', SPEAKERS[type].color);
        $('cutFace').src = portrait(type, 'angry');
        $('cutName').textContent = b.name;
        $('cutSub').textContent = b.title;
        el.classList.remove('hidden');
        cutDone = resolve;
        cutTimer = setTimeout(endCut, 1900);
      });
    },
    ult(hero) {
      const el = $('ultcut');
      clearTimeout(ultTimer);
      el.style.setProperty('--c', hero.color);
      $('ultFace').src = portrait(hero.id, 'angry');
      $('ultName').textContent = hero.ult.name;
      el.classList.add('hidden'); void el.offsetWidth; el.classList.remove('hidden');
      ultTimer = setTimeout(() => el.classList.add('hidden'), 1050);
    },
    reset() {
      clearInterval(timer); clearTimeout(cutTimer); clearTimeout(ultTimer);
      lines = null; done = null; cutDone = null;
      for (const id of ['talk', 'cutin', 'ultcut']) $(id).classList.add('hidden');
    },
  };
}
