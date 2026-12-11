// Screen furniture: level card, snow meter, sun dial, toasts, menu and results.
import { clockText } from '../game/world.js';

const $ = (id) => document.getElementById(id);
const icon = (name, cls = '') => `<svg class="${cls}"><use href="#i-${name}"/></svg>`;
const R = 96, CX = 110, CY = 110;
const dialPoint = (t) => [CX + R * Math.cos(Math.PI * t), CY - R * Math.sin(Math.PI * t)];

export class Hud {
  constructor() {
    this.el = {
      hud: $('hud'), num: $('lv-num'), name: $('lv-name'), flakes: $('flakes'), hp: $('hp-bar'), hpNum: $('hp-num'),
      warn: $('melt-warn'), card: document.querySelector('.level-card'), bar: document.querySelector('.bar'),
      dial: $('dial'), sun: $('dial-sun'), clock: $('clock'), dmode: $('dial-mode'), range: $('dial-range'),
      left: $('sun-left'), right: $('sun-right'), toast: $('toast'),
    };
    this.toastTimer = 0;
    this.last = {};
  }

  showLevel(game, index) {
    const { def, W } = game;
    this.el.num.textContent = index + 1;
    this.el.name.textContent = def.name;
    this.el.flakes.innerHTML = W.flakes.map(() => icon('flake')).join('');
    this.el.card.classList.toggle('has-hole', W.holes.length > 0);
    const free = game.mode === 'free';
    this.el.dial.classList.toggle('locked', !free);
    this.el.left.disabled = !free; this.el.right.disabled = !free;
    this.el.dmode.textContent = free ? '해를 끌어서 돌리기' : game.mode === 'locked' ? '해가 멈춘 날' : '해가 저절로 움직여요';
    const [x0, y0] = dialPoint(game.tMin), [x1, y1] = dialPoint(game.tMax);
    this.el.range.setAttribute('d', `M${x0.toFixed(1)} ${y0.toFixed(1)} A${R} ${R} 0 0 0 ${x1.toFixed(1)} ${y1.toFixed(1)}`);
    this.last = {};
  }

  update(game) {
    const P = game.player, L = this.last;
    const hp = Math.max(0, Math.round(P.hp));
    if (L.hp !== hp) { this.el.hp.style.width = `${Math.max(0, P.hp)}%`; this.el.hpNum.textContent = `${hp}%`; L.hp = hp; }
    const hot = game.state === 'play' && P.lit > 0.05;
    if (L.hot !== hot) { this.el.bar.classList.toggle('hot', hot); this.el.warn.classList.toggle('on', hot); L.hot = hot; }
    if (L.flakes !== game.flakes) {
      [...this.el.flakes.children].forEach((s, i) => s.classList.toggle('got', i < game.flakes));
      L.flakes = game.flakes;
    }
    const t = Math.round(game.t * 1000) / 1000;
    if (L.t !== t) {
      const [x, y] = dialPoint(game.t);
      this.el.sun.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      this.el.clock.textContent = clockText(game.t);
      L.t = t;
    }
  }

  // pointer position over the dial -> time of day
  dialTime(clientX, clientY) {
    const svg = $('dial-svg');
    const pt = svg.createSVGPoint();
    pt.x = clientX; pt.y = clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    const a = Math.atan2(Math.max(0, CY - p.y), p.x - CX);
    return Math.max(0, Math.min(1, a / Math.PI));
  }

  toast(html, ms = 4200) {
    this.el.toast.innerHTML = html;
    this.el.toast.classList.add('on');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.remove('on'), ms);
  }
  hideToast() { clearTimeout(this.toastTimer); this.el.toast.classList.remove('on'); }

  buildMenu(levels, progress, current, onPick) {
    const wrap = $('levels');
    wrap.innerHTML = levels.map((L, i) => {
      const open = i === 0 || progress.cleared(levels[i - 1].id);
      const st = progress.stars(L.id);
      if (!open) return `<button class="lvl locked" disabled aria-label="${i + 1}단계 잠김">${icon('lock', 'lk')}<span class="nm">${i + 1}단계</span></button>`;
      return `<button class="lvl${i === current ? ' cur' : ''}" data-i="${i}" aria-label="${i + 1}단계 ${L.name}, 별 ${st}개">
        <span class="n">${i + 1}</span><span class="nm">${L.name}</span>
        <span class="st">${[0, 1, 2].map((k) => icon('star', k < st ? 'on' : '')).join('')}</span></button>`;
    }).join('');
    wrap.querySelectorAll('.lvl[data-i]').forEach((b) => b.addEventListener('click', () => onPick(+b.dataset.i)));
    const total = progress.totalStars();
    $('total-stars').innerHTML = `${icon('star')} ${total} / ${levels.length * 3}`;
  }

  showResult(game, stars, info, nextLabel) {
    const won = game.state === 'won';
    const title = won ? '이글루 도착!' : game.reason === 'water' ? '풍덩! 얼음이 녹았어요' : '녹아 버렸어요…';
    $('res-title').textContent = title;
    $('res-stars').innerHTML = won ? [0, 1, 2].map((k) => icon('star', k < stars ? 'on' : '')).join('') : '';
    $('res-stars').querySelectorAll('svg.on').forEach((s, k) => { s.style.animationDelay = `${0.15 + k * 0.22}s`; });
    const keep = game.def.keep ?? 50;
    const goals = [
      ['이글루에 도착', won, ''],
      ['눈송이 모두 모으기', game.flakes === game.W.flakes.length, `${game.flakes} / ${game.W.flakes.length}`],
      [`눈을 ${keep}% 넘게 지키기`, won && game.player.hp >= keep, `${Math.max(0, Math.round(game.player.hp))}%`],
    ];
    $('res-goals').innerHTML = goals.map(([label, ok, v]) => `<li class="${ok ? 'ok' : ''}">${icon('star')}<span>${label}</span><span>${v}</span></li>`).join('');
    $('res-msg').textContent = info;
    $('res-next').innerHTML = nextLabel;
    $('result').classList.remove('hidden');
  }
}
