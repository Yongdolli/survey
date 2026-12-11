// Every sound is synthesised: a music-box tune, the sizzle of melting snow, chimes.
let ctx = null, master = null, musicGain = null, sfxGain = null, sizzle = null;
let musicOn = true, muted = false, nextNote = 0, step = 0;

// C major pentatonic music box, 8 bars.
const MEL = [76, 79, 81, 79, 76, 74, 72, 74, 76, 76, 74, -1, 72, 74, 76, 79,
  81, 84, 81, 79, 76, 79, 81, -1, 79, 76, 74, 72, 74, 76, 72, -1];
const BASS = [48, 55, 53, 55, 48, 55, 50, 55];
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
  musicGain = ctx.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
  sfxGain = ctx.createGain(); sfxGain.gain.value = 0.7; sfxGain.connect(master);
  // looping filtered noise for melting
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / 900));
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600;
  const g = ctx.createGain(); g.gain.value = 0;
  src.connect(hp); hp.connect(g); g.connect(sfxGain); src.start();
  sizzle = g;
  nextNote = ctx.currentTime + 0.1;
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.05);
}
export const isMuted = () => muted;
export function setMusic(on) { musicOn = on; }

function tone(freq, t, dur, { type = 'sine', vol = 0.3, attack = 0.005, dest = sfxGain, slide = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}

function noise(t, dur, { vol = 0.3, freq = 1200, type = 'bandpass', q = 1, sweep = 0 } = {}) {
  const len = Math.ceil(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); s.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfxGain); s.start(t);
}

export function sfx(name) {
  if (!ctx) return;
  const t = ctx.currentTime;
  switch (name) {
    case 'flake': [88, 91, 96].forEach((n, i) => tone(midi(n), t + i * 0.06, 0.4, { type: 'triangle', vol: 0.22 })); break;
    case 'freeze': noise(t, 0.12, { vol: 0.12, freq: 6000, q: 3 }); tone(midi(96), t, 0.15, { vol: 0.05 }); break;
    case 'thaw': noise(t, 0.2, { vol: 0.08, freq: 1500, sweep: 0.5 }); break;
    case 'splash': noise(t, 0.6, { vol: 0.5, freq: 900, type: 'lowpass', sweep: 0.3 }); tone(220, t, 0.3, { vol: 0.2, slide: 0.4 }); break;
    case 'door': tone(110, t, 0.5, { type: 'sawtooth', vol: 0.06, slide: 1.6 }); noise(t, 0.4, { vol: 0.08, freq: 400 }); break;
    case 'push': noise(t, 0.18, { vol: 0.25, freq: 250, type: 'lowpass' }); break;
    case 'raft': noise(t, 0.4, { vol: 0.3, freq: 700, type: 'lowpass', sweep: 0.4 }); tone(330, t + 0.05, 0.2, { vol: 0.1, slide: 0.6 }); break;
    case 'bump': tone(180, t, 0.1, { type: 'square', vol: 0.05, slide: 0.7 }); break;
    case 'tick': tone(1400, t, 0.03, { type: 'square', vol: 0.025 }); break;
    case 'click': tone(880, t, 0.06, { type: 'triangle', vol: 0.12 }); break;
    case 'win': [72, 76, 79, 84, 88].forEach((n, i) => tone(midi(n), t + i * 0.09, 0.6, { type: 'triangle', vol: 0.22 })); break;
    case 'lose': [72, 69, 65, 60].forEach((n, i) => tone(midi(n), t + i * 0.16, 0.5, { type: 'triangle', vol: 0.18 })); break;
    case 'star': tone(midi(91), t, 0.5, { type: 'triangle', vol: 0.2 }); tone(midi(96), t + 0.05, 0.5, { vol: 0.12 }); break;
  }
}

export function setSizzle(amount) {
  if (!ctx || !sizzle) return;
  sizzle.gain.setTargetAtTime(amount * 0.13, ctx.currentTime, 0.06);
}

// called every frame: schedules the music box a little ahead
export function tickMusic(fast = false) {
  if (!ctx || !musicOn) return;
  const beat = fast ? 0.19 : 0.25;
  while (nextNote < ctx.currentTime + 0.2) {
    const n = MEL[step % MEL.length];
    if (n > 0) {
      tone(midi(n), nextNote, 1.1, { type: 'sine', vol: 0.5, dest: musicGain });
      tone(midi(n + 12), nextNote, 0.4, { type: 'triangle', vol: 0.08, dest: musicGain });
    }
    if (step % 4 === 0) tone(midi(BASS[(step / 4) % BASS.length]), nextNote, 1.0, { type: 'triangle', vol: 0.35, dest: musicGain });
    nextNote += beat;
    step++;
  }
}
