// All sound is synthesised: punchy effects and a small looping score per chapter, faster for bosses.
let ctx = null, master = null, musicGain = null, sfxGain = null, comp = null, noiseBuf = null;
let musicVol = 0.5, sfxVol = 0.8, nextNote = 0, step = 0, track = null, wantTrack = null;
const last = {};
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4;
  comp.connect(ctx.destination);
  master = ctx.createGain(); master.gain.value = 0.9; master.connect(comp);
  musicGain = ctx.createGain(); musicGain.gain.value = musicVol * 0.32; musicGain.connect(master);
  sfxGain = ctx.createGain(); sfxGain.gain.value = sfxVol; sfxGain.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  nextNote = ctx.currentTime + 0.1;
}

export function setVolumes(music, fx) {
  musicVol = music; sfxVol = fx;
  if (!ctx) return;
  musicGain.gain.setTargetAtTime(music * 0.32, ctx.currentTime, 0.05);
  sfxGain.gain.setTargetAtTime(fx, ctx.currentTime, 0.05);
}

function tone(freq, t, dur, { type = 'sine', vol = 0.3, attack = 0.004, dest = sfxGain, slide = 0, detune = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}

function noise(t, dur, { vol = 0.3, freq = 1200, type = 'bandpass', q = 1, sweep = 0, dest = sfxGain } = {}) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  s.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}

// throttle so a crowd of hits stays a texture, not a wall
function gate(name, gap) {
  const t = ctx.currentTime;
  if (last[name] && t - last[name] < gap) return false;
  last[name] = t;
  return true;
}

let pitchUp = 0;
export function sfx(name, arg = 0) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const r = 1 + (Math.random() - 0.5) * 0.08;
  switch (name) {
    case 'shoot': if (!gate(name, 0.05)) return; noise(t, 0.07, { vol: 0.12, freq: 2800 * r, q: 0.8, sweep: 0.4 }); tone(900 * r, t, 0.06, { type: 'triangle', vol: 0.05, slide: 0.5 }); break;
    case 'orb': if (!gate(name, 0.05)) return; tone(520 * r, t, 0.18, { type: 'sine', vol: 0.12, slide: 1.8 }); break;
    case 'gun': if (!gate(name, 0.04)) return; noise(t, 0.05, { vol: 0.14, freq: 1800 * r, q: 0.6 }); tone(220, t, 0.05, { type: 'square', vol: 0.04, slide: 0.5 }); break;
    case 'focus': tone(midi(84), t, 0.35, { type: 'triangle', vol: 0.18 }); tone(midi(91), t + 0.03, 0.35, { vol: 0.12 }); noise(t, 0.2, { vol: 0.25, freq: 3000, sweep: 0.3 }); break;
    case 'hit': if (!gate(name, 0.03)) return; tone(320 * r, t, 0.05, { type: 'square', vol: 0.05, slide: 0.6 }); noise(t, 0.04, { vol: 0.08, freq: 1600 }); break;
    case 'crit': if (!gate(name, 0.05)) return; tone(1200 * r, t, 0.09, { type: 'square', vol: 0.06, slide: 0.5 }); noise(t, 0.08, { vol: 0.14, freq: 4000 }); break;
    case 'kill': if (!gate(name, 0.04)) return; pitchUp = Math.min(12, arg); tone(midi(72 + pitchUp) * r, t, 0.12, { type: 'triangle', vol: 0.14, slide: 1.5 }); noise(t, 0.12, { vol: 0.12, freq: 900, sweep: 0.5 }); break;
    case 'boom': if (!gate(name, 0.06)) return; noise(t, 0.45, { vol: 0.45, freq: 700, type: 'lowpass', sweep: 0.15 }); tone(90, t, 0.35, { type: 'sine', vol: 0.35, slide: 0.4 }); break;
    case 'small-boom': if (!gate(name, 0.05)) return; noise(t, 0.2, { vol: 0.2, freq: 1100, type: 'lowpass', sweep: 0.3 }); break;
    case 'zap': if (!gate(name, 0.06)) return; noise(t, 0.12, { vol: 0.12, freq: 5000, q: 4, sweep: 0.5 }); tone(1600, t, 0.08, { type: 'sawtooth', vol: 0.03, slide: 0.4 }); break;
    case 'freeze': noise(t, 0.2, { vol: 0.12, freq: 7000, q: 6 }); tone(midi(100), t, 0.25, { vol: 0.05 }); break;
    case 'hurt': tone(160, t, 0.25, { type: 'sawtooth', vol: 0.18, slide: 0.5 }); noise(t, 0.2, { vol: 0.3, freq: 500, type: 'lowpass' }); break;
    case 'block': tone(midi(88), t, 0.3, { type: 'triangle', vol: 0.15 }); tone(midi(95), t, 0.3, { vol: 0.08 }); break;
    case 'dash': noise(t, 0.2, { vol: 0.2, freq: 900, q: 1.2, sweep: 3 }); break;
    case 'perfect': [79, 86, 91].forEach((n, i) => tone(midi(n), t + i * 0.04, 0.6, { type: 'triangle', vol: 0.12 })); noise(t, 0.4, { vol: 0.1, freq: 6000, q: 2, sweep: 0.5 }); break;
    case 'xp': if (!gate(name, 0.03)) return; tone(midi(84 + (arg % 12)) , t, 0.06, { type: 'sine', vol: 0.05 }); break;
    case 'coin': if (!gate(name, 0.04)) return; tone(midi(88), t, 0.05, { type: 'square', vol: 0.03 }); tone(midi(95), t + 0.04, 0.1, { type: 'square', vol: 0.03 }); break;
    case 'heal': [72, 76, 79, 84].forEach((n, i) => tone(midi(n), t + i * 0.05, 0.3, { type: 'sine', vol: 0.1 })); break;
    case 'levelup': [72, 76, 79, 84, 88].forEach((n, i) => tone(midi(n), t + i * 0.06, 0.5, { type: 'triangle', vol: 0.15 })); break;
    case 'card': tone(midi(84), t, 0.08, { type: 'triangle', vol: 0.12 }); tone(midi(91), t + 0.06, 0.25, { type: 'triangle', vol: 0.12 }); break;
    case 'hover': if (!gate(name, 0.05)) return; tone(midi(96), t, 0.03, { type: 'sine', vol: 0.04 }); break;
    case 'fusion': [72, 79, 84, 88, 91, 96].forEach((n, i) => tone(midi(n), t + i * 0.05, 0.8, { type: 'triangle', vol: 0.13 })); break;
    case 'clear': [76, 79, 84].forEach((n, i) => tone(midi(n), t + i * 0.08, 0.6, { type: 'triangle', vol: 0.15 })); tone(midi(60), t, 0.8, { type: 'triangle', vol: 0.15 }); break;
    case 'door': tone(midi(67), t, 0.4, { type: 'sine', vol: 0.12, slide: 2 }); noise(t, 0.5, { vol: 0.12, freq: 1500, sweep: 3 }); break;
    case 'boss': tone(midi(36), t, 1.6, { type: 'sawtooth', vol: 0.18 }); tone(midi(43), t + 0.2, 1.4, { type: 'sawtooth', vol: 0.12 }); noise(t, 1.2, { vol: 0.15, freq: 200, type: 'lowpass' }); break;
    case 'warn': if (!gate(name, 0.2)) return; tone(midi(81), t, 0.08, { type: 'square', vol: 0.04 }); tone(midi(81), t + 0.12, 0.08, { type: 'square', vol: 0.04 }); break;
    case 'laser': noise(t, 1.2, { vol: 0.15, freq: 1500, q: 3, sweep: 1.5 }); tone(110, t, 1.2, { type: 'sawtooth', vol: 0.06 }); break;
    case 'thud': if (!gate(name, 0.08)) return; noise(t, 0.25, { vol: 0.35, freq: 300, type: 'lowpass' }); tone(70, t, 0.2, { vol: 0.25, slide: 0.6 }); break;
    case 'pot': noise(t, 0.18, { vol: 0.25, freq: 2200, q: 1.5 }); tone(700 * r, t, 0.06, { type: 'triangle', vol: 0.08, slide: 0.6 }); break;
    case 'chest': [67, 72, 76, 79, 84].forEach((n, i) => tone(midi(n), t + i * 0.07, 0.5, { type: 'triangle', vol: 0.14 })); break;
    case 'buy': tone(midi(88), t, 0.08, { type: 'square', vol: 0.05 }); tone(midi(93), t + 0.07, 0.2, { type: 'square', vol: 0.05 }); break;
    case 'nope': tone(200, t, 0.15, { type: 'square', vol: 0.06, slide: 0.7 }); break;
    case 'combo': [0, 4, 7].forEach((n, i) => tone(midi(84 + n + Math.min(12, arg)), t + i * 0.04, 0.25, { type: 'square', vol: 0.04 })); break;
    case 'dead': [67, 63, 60, 55].forEach((n, i) => tone(midi(n), t + i * 0.18, 0.6, { type: 'triangle', vol: 0.16 })); break;
    case 'victory': [72, 76, 79, 84, 79, 84, 88, 91].forEach((n, i) => tone(midi(n), t + i * 0.11, 0.7, { type: 'triangle', vol: 0.15 })); break;
    case 'click': tone(880, t, 0.05, { type: 'triangle', vol: 0.1 }); break;
    case 'charge': tone(midi(91), t, 0.08, { type: 'sine', vol: 0.06 }); break;
    case 'ult': tone(midi(48), t, 0.9, { type: 'sawtooth', vol: 0.12, slide: 2 }); [72, 79, 84, 91, 96].forEach((n, i) => tone(midi(n), t + 0.1 + i * 0.05, 0.7, { type: 'triangle', vol: 0.13 })); noise(t, 0.7, { vol: 0.25, freq: 2500, sweep: 2.5 }); break;
    case 'ready': tone(midi(84), t, 0.15, { type: 'triangle', vol: 0.1 }); tone(midi(91), t + 0.08, 0.3, { type: 'triangle', vol: 0.1 }); break;
    case 'shieldhit': if (!gate(name, 0.06)) return; tone(midi(76), t, 0.08, { type: 'square', vol: 0.05 }); noise(t, 0.06, { vol: 0.1, freq: 3000, q: 3 }); break;
    case 'evade': noise(t, 0.15, { vol: 0.12, freq: 4000, q: 1, sweep: 2 }); tone(midi(88), t, 0.15, { type: 'sine', vol: 0.06 }); break;
    case 'puff': if (!gate(name, 0.15)) return; noise(t, 0.35, { vol: 0.12, freq: 600, type: 'lowpass', sweep: 0.6 }); break;
    case 'snipe': noise(t, 0.12, { vol: 0.22, freq: 2400, q: 0.7, sweep: 0.3 }); tone(1400, t, 0.1, { type: 'sawtooth', vol: 0.05, slide: 0.3 }); break;
    case 'ghost': tone(midi(70), t, 0.5, { type: 'sine', vol: 0.07, slide: 0.6 }); break;
    case 'healpulse': [79, 84].forEach((n, i) => tone(midi(n), t + i * 0.06, 0.3, { type: 'sine', vol: 0.06 })); break;
    case 'loot': [76, 83, 88, 95, 100].forEach((n, i) => tone(midi(n), t + i * 0.06, 0.6, { type: 'sine', vol: 0.12 })); noise(t, 0.5, { vol: 0.08, freq: 8000, q: 3, sweep: 0.6 }); break;
    case 'horn': tone(midi(45), t, 0.9, { type: 'sawtooth', vol: 0.14, slide: 1.05 }); tone(midi(52), t + 0.05, 0.8, { type: 'sawtooth', vol: 0.08 }); noise(t, 0.6, { vol: 0.1, freq: 300, type: 'lowpass' }); break;
    case 'spike': if (!gate(name, 0.1)) return; noise(t, 0.15, { vol: 0.16, freq: 5000, q: 2, sweep: 0.4 }); tone(midi(96) * r, t, 0.12, { type: 'triangle', vol: 0.04 }); break;
    case 'upgrade': [72, 79, 84, 91].forEach((n, i) => tone(midi(n), t + i * 0.05, 0.4, { type: 'square', vol: 0.05 })); break;
    case 'thunder': if (!gate(name, 0.08)) return; noise(t, 0.35, { vol: 0.3, freq: 2500, sweep: 0.2 }); tone(80, t, 0.3, { vol: 0.2, slide: 0.5 }); break;
  }
}

// --- music: chord loops with bass, arpeggio and drums
const TRACKS = {
  forest: { bpm: 112, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], lead: 'triangle', swing: 0 },
  canyon: { bpm: 118, chords: [[52, 55, 59], [48, 52, 55], [50, 53, 57], [47, 50, 55]], lead: 'square', swing: 0 },
  frost: { bpm: 104, chords: [[50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]], lead: 'sine', swing: 0 },
  crystal: { bpm: 100, chords: [[54, 57, 61], [50, 54, 57], [52, 56, 59], [49, 52, 56]], lead: 'sine', swing: 0 },
  volcano: { bpm: 128, chords: [[45, 48, 52], [43, 46, 50], [41, 45, 48], [40, 44, 47]], lead: 'sawtooth', swing: 0 },
  garden: { bpm: 96, chords: [[53, 57, 60, 64], [50, 53, 57, 60], [46, 50, 53, 57], [48, 52, 55, 59]], lead: 'triangle', swing: 0 },
  final: { bpm: 152, chords: [[44, 47, 51], [44, 47, 51], [40, 44, 47], [42, 46, 49]], lead: 'sawtooth', boss: true },
  boss: { bpm: 140, chords: [[45, 48, 52], [45, 48, 52], [41, 45, 48], [43, 47, 50]], lead: 'sawtooth', boss: true },
  calm: { bpm: 84, chords: [[48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 53]], lead: 'sine', calm: true },
};
export function setTrack(name) { wantTrack = name; }

function kick(t) { tone(150, t, 0.18, { vol: 0.5, slide: 0.3, dest: musicGain }); }
function snare(t) { noise(t, 0.12, { vol: 0.25, freq: 1800, q: 0.7, dest: musicGain }); }
function hat(t, v = 0.08) { noise(t, 0.03, { vol: v, freq: 8000, type: 'highpass', dest: musicGain }); }

export function tickMusic() {
  if (!ctx) return;
  if (wantTrack !== track) { track = wantTrack; step = 0; nextNote = Math.max(nextNote, ctx.currentTime + 0.05); }
  if (!track || musicVol <= 0) { nextNote = ctx.currentTime + 0.05; return; }
  const T = TRACKS[track];
  const sixteenth = 60 / T.bpm / 4;
  while (nextNote < ctx.currentTime + 0.15) {
    const bar = Math.floor(step / 16) % T.chords.length, s16 = step % 16;
    const ch = T.chords[bar];
    const t = nextNote;
    if (T.calm) {
      if (s16 % 4 === 0) tone(midi(ch[(s16 / 4) % ch.length] + 24), t, 0.9, { type: 'sine', vol: 0.18, dest: musicGain });
      if (s16 === 0) ch.forEach((n) => tone(midi(n + 12), t, 2.4, { type: 'triangle', vol: 0.07, attack: 0.2, dest: musicGain }));
    } else {
      // bass on the beat, octave pops off it
      if (s16 % 4 === 0) tone(midi(ch[0] - 12), t, sixteenth * 3, { type: 'triangle', vol: 0.32, dest: musicGain });
      if (s16 % 4 === 2) tone(midi(ch[0]), t, sixteenth, { type: 'triangle', vol: 0.14, dest: musicGain });
      // arpeggio
      const arp = [0, 1, 2, 1, 0, 2, 1, 2];
      tone(midi(ch[arp[s16 % 8]] + 12 + (s16 >= 8 && bar % 2 ? 12 : 0)), t, sixteenth * 1.6, { type: T.lead, vol: T.lead === 'sawtooth' || T.lead === 'square' ? 0.035 : 0.08, dest: musicGain });
      // pad
      if (s16 === 0) ch.forEach((n) => tone(midi(n + 12), t, sixteenth * 15, { type: 'sine', vol: 0.05, attack: 0.15, dest: musicGain }));
      // drums
      if (s16 % 8 === 0 || (T.boss && s16 % 4 === 0)) kick(t);
      if (s16 % 8 === 4) snare(t);
      if (s16 % 2 === 0) hat(t, s16 % 4 === 2 ? 0.08 : 0.04);
    }
    nextNote += sixteenth;
    step++;
  }
}
