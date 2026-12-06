// Bütün sesler ve müzik burada üretilir (8 bit tarzı); ses dosyası yoktur.
let ac = null, effectsOut = null, musicOut = null, noise = null;
const read = (key) => localStorage.getItem(key) !== 'kapali';
export const settings = { ses: read('ses'), muzik: read('muzik') };

// Tarayıcılar sesi ancak bir tıklamadan sonra çalmaya izin verir
export function unlock(context) {
  if (ac && !context) return ac.resume();
  ac = context || new (window.AudioContext || window.webkitAudioContext)();
  const limiter = ac.createDynamicsCompressor();
  limiter.connect(ac.destination);
  effectsOut = ac.createGain();
  effectsOut.gain.value = settings.ses ? 1 : 0;
  effectsOut.connect(limiter);
  musicOut = ac.createGain();
  musicOut.gain.value = settings.muzik ? 0.16 : 0;
  musicOut.connect(limiter);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}

export function toggle(key) {
  settings[key] = !settings[key];
  localStorage.setItem(key, settings[key] ? 'acik' : 'kapali');
  if (ac) (key === 'ses' ? effectsOut : musicOut).gain.value = settings[key] ? (key === 'ses' ? 1 : 0.16) : 0;
}

function envelope(out, at, length, volume) {
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(out);
  return gain;
}
// Bir nota; "to" verilirse ses o frekansa doğru kayar
function tone(freq, { at = 0, length = 0.12, type = 'square', volume = 0.3, to, out = effectsOut } = {}) {
  const start = ac.currentTime + at, o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (to) o.frequency.exponentialRampToValueAtTime(to, start + length);
  o.connect(envelope(out, start, length, volume));
  o.start(start);
  o.stop(start + length + 0.02);
}
// Hışırtı / patlama
function hiss({ at = 0, length = 0.15, volume = 0.3, freq = 1500, to, type = 'bandpass' } = {}) {
  const start = ac.currentTime + at, source = ac.createBufferSource(), filter = ac.createBiquadFilter();
  source.buffer = noise;
  filter.type = type;
  filter.frequency.setValueAtTime(freq, start);
  if (to) filter.frequency.exponentialRampToValueAtTime(to, start + length);
  source.connect(filter);
  filter.connect(envelope(effectsOut, start, length, volume));
  source.start(start);
  source.stop(start + length + 0.02);
}
const melody = (notes, step, options) => notes.forEach((f, i) => tone(f, { ...options, at: i * step }));

export const SOUNDS = {
  savasci: () => hiss({ length: 0.14, volume: 1.4, freq: 600, to: 3500 }),
  buyucu: () => { tone(330, { to: 990, length: 0.22, type: 'sawtooth', volume: 0.18 }); tone(660, { to: 1320, length: 0.22, type: 'sine', volume: 0.25 }); },
  okcu: () => { tone(220, { to: 110, length: 0.08, type: 'triangle', volume: 0.5 }); hiss({ at: 0.02, length: 0.1, volume: 0.25, freq: 3000, to: 6000 }); },
  vur: () => { tone(160, { to: 60, length: 0.09, volume: 0.35 }); hiss({ length: 0.06, volume: 0.3, freq: 900 }); },
  olum: () => { tone(400, { to: 60, length: 0.3, volume: 0.2 }); hiss({ length: 0.25, volume: 0.25, freq: 1200, to: 200, type: 'lowpass' }); },
  aci: () => tone(220, { to: 80, length: 0.18, type: 'sawtooth', volume: 0.4 }),
  altin: () => { tone(988, { length: 0.08, volume: 0.2 }); tone(1319, { at: 0.07, length: 0.22, volume: 0.2 }); },
  guclendir: () => melody([523, 659, 784, 1047], 0.07, { length: 0.14, volume: 0.22 }),
  kiyafet: () => melody([784, 988, 1175], 0.06, { length: 0.1, type: 'triangle', volume: 0.4 }),
  tik: () => tone(700, { length: 0.05, volume: 0.2 }),
  zindan: () => melody([196, 147, 196, 294], 0.16, { length: 0.28, type: 'sawtooth', volume: 0.22 }),
  seviye: () => melody([523, 659, 784, 659, 1047], 0.09, { length: 0.16, volume: 0.2 }),
  zafer: () => melody([523, 523, 523, 659, 784, 659, 784, 1047], 0.15, { length: 0.3, volume: 0.25 }),
  yenildin: () => melody([392, 330, 262, 196], 0.2, { length: 0.35, type: 'triangle', volume: 0.5 }),
  orb: () => tone(500, { to: 120, length: 0.5, type: 'sawtooth', volume: 0.2 }),
  fire: () => hiss({ length: 0.7, volume: 0.8, freq: 300, to: 1800, type: 'lowpass' }),
  rock: () => tone(90, { to: 160, length: 0.35, type: 'triangle', volume: 0.55 }),
  patlama: () => { hiss({ length: 0.45, volume: 0.6, freq: 900, to: 80, type: 'lowpass' }); tone(100, { to: 35, length: 0.4, type: 'sine', volume: 0.6 }); },
  bubble: () => melody([300, 420, 560, 760], 0.07, { length: 0.09, type: 'sine', volume: 0.45 }),
  cannon: () => { hiss({ length: 0.35, volume: 0.9, freq: 500, to: 60, type: 'lowpass' }); tone(70, { to: 30, length: 0.35, type: 'sine', volume: 0.7 }); },
  poison: () => { tone(180, { to: 90, length: 0.4, type: 'sawtooth', volume: 0.22 }); hiss({ length: 0.4, volume: 0.35, freq: 4000, to: 1500 }); },
  ice: () => melody([1568, 2093, 1760, 2637], 0.05, { length: 0.16, type: 'triangle', volume: 0.3 }),
  sun: () => { hiss({ length: 0.6, volume: 0.8, freq: 500, to: 3000, type: 'lowpass' }); tone(700, { to: 1400, length: 0.4, type: 'sine', volume: 0.2 }); },
  ink: () => { tone(140, { to: 45, length: 0.55, type: 'sine', volume: 0.7 }); hiss({ length: 0.3, volume: 0.3, freq: 700, to: 200 }); },
  gemi: () => { tone(880, { length: 0.5, type: 'triangle', volume: 0.4 }); tone(880, { at: 0.28, length: 0.7, type: 'triangle', volume: 0.4 }); tone(120, { to: 90, length: 0.5, type: 'sawtooth', volume: 0.12 }); },
  dalga: () => hiss({ length: 0.7, volume: 0.35, freq: 400, to: 1400, type: 'lowpass' }),
  roket: () => { hiss({ length: 1.6, volume: 0.7, freq: 200, to: 2200, type: 'lowpass' }); tone(60, { to: 220, length: 1.6, type: 'sawtooth', volume: 0.3 }); },
  kapi: () => { tone(110, { to: 55, length: 0.7, type: 'sawtooth', volume: 0.4 }); melody([392, 523, 659, 784], 0.12, { length: 0.3, type: 'triangle', volume: 0.3 }); },
};

const lastPlayed = {};
export function play(name) {
  if (!ac || !settings.ses) return;
  // Aynı anda onlarca vuruş gelirse ses patlamasın
  const now = performance.now();
  if (now - (lastPlayed[name] || 0) < 60) return;
  lastPlayed[name] = now;
  SOUNDS[name]?.();
}

// ---------- Müzik ----------
// Nota numaraları: 0 = La (220 Hz), her adım yarım ses. null = sus
const _ = null;
export const TRACKS = {
  koy: {
    beat: 0.24, lead: 'square', bass: 'triangle',
    notes: [3, _, 7, 10, 12, _, 10, 7, 8, _, 12, 15, 10, _, _, _, 3, _, 7, 10, 12, _, 15, 17, 15, 12, 10, 7, 8, _, _, _],
    low: [-9, -2, -4, -11, -9, -2, -4, -2],
  },
  zindan: {
    beat: 0.3, lead: 'triangle', bass: 'sawtooth',
    notes: [0, _, _, 3, _, 2, _, _, 0, _, _, -1, _, _, _, _, 0, _, 3, _, 7, _, 6, _, 3, _, 2, _, 0, _, _, _],
    low: [-24, -24, -23, -24, -24, -19, -23, -24],
  },
  patron: {
    beat: 0.17, lead: 'square', bass: 'sawtooth',
    notes: [0, 0, 12, 0, 11, 0, 8, 7, 0, 0, 12, 0, 14, 12, 11, 8, 1, 1, 13, 1, 12, 1, 8, 7, 6, 7, 8, 11, 12, _, 11, _],
    low: [-12, -12, -12, -12, -11, -11, -6, -5],
  },
  deniz: {
    beat: 0.28, lead: 'triangle', bass: 'triangle',
    notes: [7, _, 10, 14, _, 12, 10, _, 8, _, 12, 15, _, 14, 12, _, 7, _, 10, 14, _, 17, 15, _, 14, 12, 10, _, 7, _, _, _],
    low: [-14, -7, -12, -5, -14, -7, -9, -7],
  },
  uzay: {
    beat: 0.36, lead: 'sine', bass: 'triangle',
    notes: [12, _, _, 19, _, 17, _, _, 15, _, _, 12, _, 10, _, _, 12, _, _, 19, _, 22, _, _, 20, _, 19, _, 15, _, _, _],
    low: [-12, -12, -9, -7, -12, -12, -5, -7],
  },
  ada: {
    beat: 0.2, lead: 'square', bass: 'triangle',
    notes: [5, 8, 9, 12, _, 9, 8, 5, _, 3, 5, _, 8, 5, _, _, 5, 8, 9, 12, _, 15, 12, 9, 8, _, 9, 8, 5, _, _, _],
    low: [-19, -19, -14, -19, -19, -19, -12, -14],
  },
};
const pitch = (n) => 220 * 2 ** (n / 12);
let track = null, step = 0, nextAt = 0, timer = null;
function schedule() {
  if (!ac || !track) return;
  const t = TRACKS[track];
  if (nextAt < ac.currentTime) nextAt = ac.currentTime + 0.05;
  while (nextAt < ac.currentTime + 0.3) {
    const at = nextAt - ac.currentTime, note = t.notes[step % t.notes.length];
    if (note !== null) tone(pitch(note), { at, length: t.beat * 1.7, type: t.lead, volume: 0.22, out: musicOut });
    if (step % 4 === 0) tone(pitch(t.low[(step / 4) % t.low.length]), { at, length: t.beat * 3.6, type: t.bass, volume: 0.35, out: musicOut });
    step++;
    nextAt += t.beat;
  }
}
export function music(name) {
  if (name === track) return;
  track = name;
  step = 0;
  if (!timer) timer = setInterval(schedule, 100);
}
// Oyun arka plandayken ses sussun
document.addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) ac.suspend();
  else ac.resume();
});
