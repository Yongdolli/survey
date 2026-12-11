// Stars and settings, kept in this browser only.
const KEY = 'melting-snowman-v1';

function read() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
const data = { stars: {}, best: {}, muted: false, quality: 'high', ...read() };

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage may be blocked */ }
}

export const progress = {
  stars: (id) => data.stars[id] || 0,
  best: (id) => data.best[id],
  cleared: (id) => (data.stars[id] || 0) > 0,
  totalStars: () => Object.values(data.stars).reduce((a, b) => a + b, 0),
  record(id, stars, time) {
    const prevStars = data.stars[id] || 0;
    data.stars[id] = Math.max(prevStars, stars);
    if (data.best[id] == null || time < data.best[id]) data.best[id] = time;
    save();
    return { newStars: data.stars[id] > prevStars, newBest: data.best[id] === time };
  },
  get muted() { return data.muted; },
  set muted(v) { data.muted = v; save(); },
  get quality() { return data.quality; },
  set quality(v) { data.quality = v; save(); },
  reset() { data.stars = {}; data.best = {}; save(); },
};
