// Floating damage numbers and short labels, drawn as DOM text over the canvas.
export class Numbers {
  constructor(layer, stage) {
    this.layer = layer;
    this.stage = stage;
    this.items = [];
    this.free = [];
    this.pt = { x: 0, y: 0, vis: true };
    this.enabled = true;
  }

  add(text, x, y, z, { color = '#fff', size = 1, crit = false, life = 0.75, rise = 1.4, cls = '' } = {}) {
    if (!this.enabled && !cls) return;
    if (this.items.length > 70) this.remove(0);
    let el = this.free.pop();
    if (!el) { el = document.createElement('div'); this.layer.appendChild(el); }
    el.className = 'num' + (crit ? ' crit' : '') + (cls ? ' ' + cls : '');
    el.textContent = text;
    el.style.color = color;
    el.style.setProperty('--s', size);
    el.style.display = '';
    const jitter = (Math.random() - 0.5) * 0.5;
    this.items.push({ el, x: x + jitter, y, z: z + (Math.random() - 0.5) * 0.2, t: 0, life, rise, vx: jitter * 0.8 });
  }

  remove(i) {
    const it = this.items[i];
    it.el.style.display = 'none';
    this.free.push(it.el);
    this.items.splice(i, 1);
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      if (it.t >= it.life) { this.remove(i); continue; }
      const k = it.t / it.life;
      const yy = it.y + it.rise * (1 - Math.pow(1 - k, 3));
      const p = this.stage.project(it.x + it.vx * k, yy, it.z, this.pt);
      const pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.7 : k < 0.25 ? 1.3 - ((k - 0.12) / 0.13) * 0.3 : 1;
      it.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%) scale(${(pop * (k > 0.7 ? 1 - (k - 0.7) * 1.5 : 1)).toFixed(3)})`;
      it.el.style.opacity = k > 0.7 ? String(1 - (k - 0.7) / 0.3) : '1';
    }
  }

  clear() { while (this.items.length) this.remove(0); }
}
