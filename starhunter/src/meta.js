// Saved between runs: coins, talents, unlocked heroes, records, settings.
const KEY = 'starhunter-save-v1';
const fresh = () => ({ coins: 0, talents: {}, heroes: ['ria'], hero: 'ria', best: { room: 0, kills: 0, wins: 0 }, runs: 0,
  settings: { music: 0.6, sfx: 0.8, numbers: true, shake: true } });

export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d) { const f = fresh(); return { ...f, ...d, best: { ...f.best, ...d.best }, settings: { ...f.settings, ...d.settings } }; }
  } catch { /* ignore broken saves */ }
  return fresh();
}

export function save(d) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private mode */ }
}
