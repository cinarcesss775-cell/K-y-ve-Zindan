// Sesler burada üretilir; ses dosyası yoktur.
let ac = null, out = null, noise = null, crowd = null;
export const settings = { ses: localStorage.getItem('futbol-ses') !== 'kapali' };

export function unlock() {
  if (ac) return ac.resume();
  ac = new (window.AudioContext || window.webkitAudioContext)();
  out = ac.createGain();
  out.gain.value = settings.ses ? 0.8 : 0;
  const limiter = ac.createDynamicsCompressor();
  out.connect(limiter);
  limiter.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  // Arka planda hafif tribün uğultusu
  const source = ac.createBufferSource(), filter = ac.createBiquadFilter();
  crowd = ac.createGain();
  source.buffer = noise;
  source.loop = true;
  filter.type = 'bandpass';
  filter.frequency.value = 500;
  filter.Q.value = 0.6;
  crowd.gain.value = 0.12;
  source.connect(filter);
  filter.connect(crowd);
  crowd.connect(out);
  source.start();
}
export function toggle() {
  settings.ses = !settings.ses;
  localStorage.setItem('futbol-ses', settings.ses ? 'acik' : 'kapali');
  if (out) out.gain.value = settings.ses ? 0.8 : 0;
}

function envelope(at, length, volume) {
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(out);
  return gain;
}
function tone(freq, { at = 0, length = 0.12, type = 'square', volume = 0.3, to } = {}) {
  const start = ac.currentTime + at, o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (to) o.frequency.exponentialRampToValueAtTime(to, start + length);
  o.connect(envelope(start, length, volume));
  o.start(start);
  o.stop(start + length + 0.02);
}
function hiss({ at = 0, length = 0.15, volume = 0.3, freq = 1000, to, type = 'bandpass' } = {}) {
  const start = ac.currentTime + at, source = ac.createBufferSource(), filter = ac.createBiquadFilter();
  source.buffer = noise;
  filter.type = type;
  filter.frequency.setValueAtTime(freq, start);
  if (to) filter.frequency.exponentialRampToValueAtTime(to, start + length);
  source.connect(filter);
  filter.connect(envelope(start, length, volume));
  source.start(start);
  source.stop(start + length + 0.02);
}
const whistle = (at, length) => { tone(2300, { at, length, volume: 0.12 }); tone(2380, { at, length, volume: 0.12 }); };

// Top kaleye yaklaştıkça tribün coşar (0..1)
export function excite(level) {
  if (ac && crowd) crowd.gain.setTargetAtTime(0.1 + level * 0.28, ac.currentTime, 0.4);
}

export const SOUNDS = {
  vurus: () => { tone(190, { to: 60, length: 0.11, type: 'sine', volume: 1 }); hiss({ length: 0.07, volume: 0.9, freq: 1500 }); },
  dokunus: () => { tone(140, { to: 80, length: 0.06, type: 'sine', volume: 0.55 }); hiss({ length: 0.03, volume: 0.35, freq: 800 }); },
  tac: () => hiss({ length: 0.22, volume: 0.8, freq: 700, to: 2600 }),
  degis: () => { tone(520, { length: 0.07, type: 'triangle', volume: 0.45 }); tone(780, { at: 0.07, length: 0.1, type: 'triangle', volume: 0.45 }); },
  tik: () => tone(700, { length: 0.05, volume: 0.15 }),
  iska: () => { hiss({ length: 1.3, volume: 0.9, freq: 900, to: 300 }); tone(330, { to: 180, length: 0.8, type: 'triangle', volume: 0.2 }); },
  sut: () => { tone(130, { to: 40, length: 0.18, type: 'sine', volume: 0.9 }); hiss({ length: 0.12, volume: 0.6, freq: 900 }); },
  kay: () => hiss({ length: 0.45, volume: 0.5, freq: 2500, to: 600 }),
  carpma: () => { tone(110, { to: 50, length: 0.15, volume: 0.35 }); hiss({ length: 0.12, volume: 0.5, freq: 600 }); },
  cagri: () => { tone(660, { length: 0.1, type: 'triangle', volume: 0.35 }); tone(880, { at: 0.1, length: 0.14, type: 'triangle', volume: 0.35 }); },
  kurtaris: () => { hiss({ length: 0.12, volume: 0.7, freq: 500 }); hiss({ at: 0.1, length: 0.9, volume: 0.5, freq: 700, to: 1100 }); },
  direk: () => tone(900, { to: 700, length: 0.35, type: 'triangle', volume: 0.7 }),
  gol: () => {
    hiss({ length: 2.6, volume: 0.9, freq: 600, to: 1300 });
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.14, length: 0.22, volume: 0.18 }));
  },
  dudu: () => whistle(0, 0.4),
  duduk: () => whistle(0, 0.22),
  bitti: () => { whistle(0, 0.3); whistle(0.4, 0.3); whistle(0.8, 0.9); },
};
const last = {};
export function play(name) {
  if (!ac || !settings.ses || !SOUNDS[name]) return;
  const now = performance.now();
  if (now - (last[name] || 0) < 80) return;
  last[name] = now;
  SOUNDS[name]();
}
document.addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) ac.suspend();
  else ac.resume();
});
