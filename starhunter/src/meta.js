// Saved between runs: coins, talents, unlocked heroes, equipment, records, settings.
const KEY = 'starhunter-save-v1';
const fresh = () => ({ coins: 0, talents: {}, heroes: ['ria'], hero: 'ria', best: { room: 0, kills: 0, wins: 0 }, runs: 0,
  gear: { items: [], equip: {}, nextId: 1 }, lastMode: 'act1', seen: {},
  records: { act1: { room: 0, wins: 0 }, act2: { room: 0, wins: 0 }, endless: { room: 0, wins: 0 } },
  settings: { music: 0.6, sfx: 0.8, numbers: true, shake: true } });

export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d) {
      const f = fresh();
      const out = { ...f, ...d, best: { ...f.best, ...d.best }, settings: { ...f.settings, ...d.settings }, gear: { ...f.gear, ...d.gear }, seen: { ...d.seen } };
      // saves from before the modes existed: their records belong to part one
      out.records = { ...f.records, ...d.records };
      if (!d.records && d.best) out.records.act1 = { room: d.best.room || 0, wins: d.best.wins || 0 };
      return out;
    }
  } catch { /* ignore broken saves */ }
  return fresh();
}

export function save(d) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private mode */ }
}
