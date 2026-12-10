// Procedural sound effects and a gentle music loop with the Web Audio API (no files).
export function createAudio() {
  let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  const settings = { sfx: true, music: true, sfxVol: 0.9, musicVol: 0.6 };
  try { Object.assign(settings, JSON.parse(localStorage.getItem('skyisle-audio') || '{}')); } catch { /* storage unavailable */ }
  const last = {};
  let musicTimer = null;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    comp.connect(master);
    sfxBus = ctx.createGain(); sfxBus.connect(comp);
    musicBus = ctx.createGain(); musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    apply();
    startMusic();
  }

  function apply() {
    if (!ctx) return;
    sfxBus.gain.value = settings.sfx ? settings.sfxVol : 0;
    musicBus.gain.value = settings.music ? settings.musicVol * 0.53 : 0;
    try { localStorage.setItem('skyisle-audio', JSON.stringify(settings)); } catch { /* ignore */ }
  }

  function tone({ type = 'sine', f = 440, f2, t = 0.2, v = 0.3, at = 0.005, delay = 0, bus = sfxBus, filter }) {
    const now = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, now);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + t);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(v, now + at);
    g.gain.exponentialRampToValueAtTime(0.0001, now + t);
    let node = o;
    if (filter) {
      const fl = ctx.createBiquadFilter();
      fl.type = filter.type || 'lowpass'; fl.frequency.value = filter.f; fl.Q.value = filter.q || 1;
      o.connect(fl); node = fl;
    }
    node.connect(g); g.connect(bus);
    o.start(now); o.stop(now + t + 0.05);
  }

  function noise({ t = 0.2, v = 0.3, f = 1000, f2, type = 'lowpass', q = 1, delay = 0, at = 0.005 }) {
    const now = ctx.currentTime + delay;
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    const fl = ctx.createBiquadFilter();
    fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f, now);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, now + t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(v, now + at);
    g.gain.exponentialRampToValueAtTime(0.0001, now + t);
    s.connect(fl); fl.connect(g); g.connect(sfxBus);
    s.start(now, Math.random() * 0.5); s.stop(now + t + 0.05);
  }

  const SOUNDS = {
    arrow: () => { noise({ t: 0.08, v: 0.12, f: 3000, f2: 900, type: 'bandpass', q: 2 }); tone({ type: 'triangle', f: 900, f2: 300, t: 0.06, v: 0.05 }); },
    hit: () => noise({ t: 0.05, v: 0.08, f: 1800, type: 'bandpass', q: 3 }),
    cannon: () => { tone({ type: 'sine', f: 140, f2: 40, t: 0.35, v: 0.45 }); noise({ t: 0.25, v: 0.3, f: 900, f2: 120 }); },
    boom: () => { noise({ t: 0.5, v: 0.35, f: 700, f2: 60 }); tone({ type: 'sine', f: 90, f2: 30, t: 0.45, v: 0.35 }); },
    frost: () => { [1320, 1760, 2349].forEach((f, i) => tone({ type: 'sine', f, t: 0.35, v: 0.06, delay: i * 0.03 })); noise({ t: 0.3, v: 0.06, f: 6000, type: 'highpass' }); },
    zap: () => { tone({ type: 'sawtooth', f: 1800, f2: 160, t: 0.18, v: 0.1, filter: { f: 3000 } }); noise({ t: 0.12, v: 0.1, f: 4000, type: 'bandpass', q: 1.5 }); },
    die: () => tone({ type: 'square', f: 520, f2: 160, t: 0.12, v: 0.06, filter: { f: 1800 } }),
    coin: () => { tone({ type: 'square', f: 1320, t: 0.07, v: 0.05, filter: { f: 4000 } }); tone({ type: 'square', f: 1760, t: 0.12, v: 0.05, delay: 0.06, filter: { f: 4000 } }); },
    build: () => { noise({ t: 0.2, v: 0.3, f: 500, f2: 120 }); tone({ type: 'triangle', f: 220, f2: 110, t: 0.2, v: 0.25 }); },
    upgrade: () => [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'triangle', f, t: 0.25, v: 0.12, delay: i * 0.06 })),
    sell: () => { tone({ type: 'square', f: 988, t: 0.08, v: 0.05, filter: { f: 3000 } }); tone({ type: 'square', f: 1319, t: 0.16, v: 0.05, delay: 0.07, filter: { f: 3000 } }); },
    leak: () => { tone({ type: 'sawtooth', f: 330, f2: 110, t: 0.4, v: 0.15, filter: { f: 1200 } }); tone({ type: 'sine', f: 660, f2: 220, t: 0.4, v: 0.1 }); },
    wave: () => [392, 523, 659].forEach((f, i) => tone({ type: 'sawtooth', f, t: 0.5, v: 0.07, delay: i * 0.12, filter: { f: 1600 }, at: 0.05 })),
    bossWave: () => [196, 185, 174, 165].forEach((f, i) => tone({ type: 'sawtooth', f, t: 0.6, v: 0.12, delay: i * 0.22, filter: { f: 900 }, at: 0.05 })),
    boss: () => { tone({ type: 'sawtooth', f: 110, f2: 55, t: 0.9, v: 0.2, filter: { f: 600 }, at: 0.08 }); noise({ t: 0.8, v: 0.15, f: 400, f2: 100, at: 0.1 }); },
    bossDie: () => { noise({ t: 1.2, v: 0.4, f: 900, f2: 50 }); [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ type: 'triangle', f, t: 0.4, v: 0.1, delay: 0.2 + i * 0.07 })); },
    clear: () => [784, 988, 1175].forEach((f, i) => tone({ type: 'triangle', f, t: 0.3, v: 0.08, delay: i * 0.08 })),
    meteorCast: () => tone({ type: 'sawtooth', f: 200, f2: 900, t: 0.8, v: 0.08, filter: { f: 1500 }, at: 0.3 }),
    meteor: () => { noise({ t: 1.4, v: 0.55, f: 1200, f2: 40 }); tone({ type: 'sine', f: 70, f2: 25, t: 1.0, v: 0.5 }); },
    land: () => { noise({ t: 0.6, v: 0.25, f: 300, f2: 90, at: 0.08 }); [330, 440, 554].forEach((f, i) => tone({ type: 'triangle', f, t: 0.35, v: 0.07, delay: 0.1 + i * 0.06 })); },
    card: () => { [659, 880, 1109, 1319].forEach((f, i) => tone({ type: 'sine', f, t: 0.5, v: 0.08, delay: i * 0.05 })); noise({ t: 0.4, v: 0.05, f: 7000, type: 'highpass', delay: 0.1 }); },
    draft: () => [523, 784].forEach((f, i) => tone({ type: 'triangle', f, t: 0.4, v: 0.08, delay: i * 0.1 })),
    shatter: () => { noise({ t: 0.25, v: 0.15, f: 5000, f2: 1500, type: 'bandpass', q: 2 }); [2093, 2637].forEach((f, i) => tone({ type: 'sine', f, t: 0.2, v: 0.05, delay: i * 0.03 })); },
    possess: () => { tone({ type: 'sawtooth', f: 160, f2: 640, t: 0.45, v: 0.09, filter: { f: 1800 }, at: 0.05 }); noise({ t: 0.4, v: 0.1, f: 600, f2: 3000, type: 'bandpass', q: 1 }); },
    unpossess: () => tone({ type: 'sawtooth', f: 640, f2: 160, t: 0.35, v: 0.07, filter: { f: 1500 } }),
    click: () => tone({ type: 'triangle', f: 660, t: 0.05, v: 0.08 }),
    error: () => tone({ type: 'square', f: 180, t: 0.12, v: 0.06, filter: { f: 900 } }),
    win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone({ type: 'triangle', f, t: 0.45, v: 0.12, delay: i * 0.13 })),
    pop: () => { noise({ t: 0.15, v: 0.12, f: 900, f2: 200 }); tone({ type: 'sine', f: 160, f2: 60, t: 0.15, v: 0.12 }); },
    beam: () => tone({ type: 'sawtooth', f: 880, f2: 1320, t: 0.12, v: 0.05, filter: { f: 2600 } }),
    shield: () => { [523, 784].forEach((f, i) => tone({ type: 'sine', f, f2: f * 1.5, t: 0.35, v: 0.06, delay: i * 0.05 })); },
    heal: () => [659, 880, 1047].forEach((f, i) => tone({ type: 'sine', f, t: 0.3, v: 0.05, delay: i * 0.06 })),
    jam: () => { noise({ t: 0.3, v: 0.18, f: 2500, f2: 600, type: 'bandpass', q: 4 }); tone({ type: 'square', f: 120, f2: 80, t: 0.25, v: 0.06, filter: { f: 900 } }); },
    pierce: () => { noise({ t: 0.35, v: 0.3, f: 5000, f2: 400, type: 'bandpass', q: 1.2 }); tone({ type: 'sawtooth', f: 1200, f2: 200, t: 0.3, v: 0.08, filter: { f: 3000 } }); },
    freeze: () => { [1568, 2093, 2637, 3136].forEach((f, i) => tone({ type: 'sine', f, t: 0.6, v: 0.06, delay: i * 0.04 })); noise({ t: 0.6, v: 0.15, f: 7000, f2: 2000, type: 'highpass' }); },
    thunder: () => { noise({ t: 1.0, v: 0.5, f: 3000, f2: 80 }); tone({ type: 'sawtooth', f: 90, f2: 40, t: 0.8, v: 0.2, filter: { f: 500 } }); },
    special: () => [392, 523, 784].forEach((f, i) => tone({ type: 'square', f, t: 0.18, v: 0.05, delay: i * 0.04, filter: { f: 2500 } })),
    achieve: () => [784, 988, 1175, 1568].forEach((f, i) => tone({ type: 'triangle', f, t: 0.5, v: 0.1, delay: i * 0.09 })),
    bossIntro: () => { tone({ type: 'sawtooth', f: 65, f2: 55, t: 1.8, v: 0.25, filter: { f: 400 }, at: 0.2 }); noise({ t: 1.5, v: 0.25, f: 300, f2: 80, at: 0.3 }); [131, 123, 110].forEach((f, i) => tone({ type: 'sawtooth', f, t: 0.5, v: 0.12, delay: 0.3 + i * 0.35, filter: { f: 700 } })); },
    summon: () => { tone({ type: 'sine', f: 220, f2: 880, t: 0.9, v: 0.1, at: 0.3 }); [1047, 1319, 1568, 2093].forEach((f, i) => tone({ type: 'triangle', f, t: 0.5, v: 0.08, delay: 0.8 + i * 0.07 })); },
    legend: () => { noise({ t: 1.2, v: 0.15, f: 6000, type: 'highpass', at: 0.2 }); [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => tone({ type: 'triangle', f, t: 0.7, v: 0.1, delay: 0.8 + i * 0.08 })); },
    levelUp: () => [659, 988, 1319].forEach((f, i) => tone({ type: 'square', f, t: 0.18, v: 0.05, delay: i * 0.05, filter: { f: 3500 } })),
    lose: () => [392, 349, 311, 262].forEach((f, i) => tone({ type: 'sawtooth', f, t: 0.6, v: 0.1, delay: i * 0.25, filter: { f: 1000 } })),
  };
  const GAP = { arrow: 0.05, hit: 0.04, die: 0.04, zap: 0.06, frost: 0.08, cannon: 0.06, boom: 0.06, coin: 0.05, shatter: 0.05, pop: 0.05, beam: 0.08, shield: 0.2, heal: 0.2, jam: 0.2 };

  function play(name) {
    if (!ctx || !settings.sfx) return;
    const now = ctx.currentTime;
    if (last[name] && now - last[name] < (GAP[name] || 0.02)) return;
    last[name] = now;
    try { SOUNDS[name]?.(); } catch { /* ignore audio errors */ }
  }

  // Simple pentatonic music: soft pad chords with a plucked melody.
  function startMusic() {
    if (musicTimer) return;
    const chords = [[220, 277, 330], [196, 247, 294], [175, 220, 262], [196, 247, 330]];
    const scale = [440, 494, 554, 659, 740, 880, 988];
    let bar = 0;
    const barLen = 3.2;
    const tick = () => {
      if (!ctx) return;
      const chord = chords[bar % chords.length];
      chord.forEach((f) => tone({ type: 'sine', f, t: barLen + 0.6, v: 0.05, at: 0.9, bus: musicBus }));
      tone({ type: 'triangle', f: chord[0] / 2, t: barLen, v: 0.06, at: 0.3, bus: musicBus });
      for (let i = 0; i < 8; i++) {
        if (Math.random() < 0.55) {
          const f = scale[Math.floor(Math.random() * scale.length)];
          tone({ type: 'triangle', f, t: 0.7, v: 0.035, delay: i * (barLen / 8), bus: musicBus });
        }
      }
      bar++;
    };
    tick();
    musicTimer = setInterval(tick, barLen * 1000);
  }

  return {
    init, play, settings,
    toggle(key) { settings[key] = !settings[key]; apply(); return settings[key]; },
    setVolume(key, v) { settings[key] = v; if (v > 0) settings[key === 'sfxVol' ? 'sfx' : 'music'] = true; apply(); },
  };
}
