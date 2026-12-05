// Extra zorların uzaktan saldırıları: büyü topu, mor alev, kaya
const P_FLAME = ['#f0c8ff', '#c45cff', '#8a22e0', '#55109a'];
const SUN_FLAME = ['#fff2a8', '#ffc933', '#ff7a10', '#c8261c'];
// Havadan kavisle atılanlar: [dış renk, iç renk, ayrıntı, kavis yüksekliği]
const LOBS = {
  rock: ['#6a5c52', '#948578', '#3d332d', 26],
  cannon: ['#16161c', '#4a4a56', '#ff9a30', 14],
  poison: ['#3c8a14', '#9dff3c', '#e8ffb0', 18],
  ink: ['#14061c', '#42165a', '#9248b8', 22],
};
const BURSTS = {
  orb: ['#ffe8ff', '#c07aee'], fire: ['#f0c8ff', '#9a30f0'], rock: ['#b8a898', '#6a5c52'],
  bubble: ['#ffffff', '#7fd4f2'], cannon: ['#ffc933', '#5a5a64'], poison: ['#e8ffb0', '#5fc21c'],
  ice: ['#ffffff', '#7fd4f2'], sun: ['#fff2a8', '#ff6a10'], ink: ['#9248b8', '#14061c'],
};

// Piksel piksel dolu daire
function disc(g, x, y, r, color) {
  g.fillStyle = color;
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.round(Math.sqrt(r * r - dy * dy + r * 0.8));
    g.fillRect(x - half, y + dy, half * 2, 1);
  }
}

// e: { kind, age, time (uçuş süresi), radius }; from/to: ekrandaki başlangıç ve hedef; P: birim başına piksel
export function drawThrow(g, e, from, to, P, snap) {
  const t = Math.min(1, e.age / e.time);
  const at = (k, lift = 0) => ({
    x: snap(from.x + (to.x - from.x) * k),
    y: snap(from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * lift),
  });
  const radius = e.radius * P;

  if (t < 1) {
    // Yerde uyarı halkası: buradan kaç
    g.fillStyle = Math.floor(e.age * 10) % 2 ? '#ff4040' : '#ffb0a0';
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      g.fillRect(snap(to.x + Math.cos(a) * radius), snap(to.y + Math.sin(a) * radius * 0.7), 1, 1);
    }
    if (e.kind === 'orb') {
      for (let i = 4; i >= 1; i--) {
        const p = at(Math.max(0, t - i * 0.05));
        disc(g, p.x, p.y, Math.max(1, 4 - i), '#7a2ab8');
      }
      const p = at(t);
      disc(g, p.x, p.y, 5, '#c07aee');
      disc(g, p.x, p.y, 3, '#2d0a45');
      disc(g, p.x + (Math.floor(e.age * 14) % 2 ? 1 : -1), p.y - 1, 1, '#ffe8ff');
    } else if (e.kind === 'bubble') {
      for (let i = 3; i >= 0; i--) {
        const p = at(Math.max(0, t - i * 0.08));
        const wob = Math.round(Math.sin(e.age * 9 + i * 2) * 3);
        disc(g, p.x, p.y + wob, 5 - i, '#3d86c6');
        disc(g, p.x, p.y + wob, Math.max(1, 3 - i), '#bfeeff');
        g.fillStyle = '#fff';
        g.fillRect(p.x - 2, p.y + wob - 2, 1, 1);
      }
    } else if (e.kind === 'ice') {
      for (let i = 5; i >= 0; i--) {
        const p = at(Math.max(0, t - i * 0.04));
        disc(g, p.x, p.y, Math.max(1, 4 - Math.floor(i / 1.5)), i ? '#7fd4f2' : '#d8f6ff');
      }
      const p = at(t);
      g.fillStyle = '#ffffff';
      g.fillRect(p.x - 6, p.y, 13, 1);
      g.fillRect(p.x, p.y - 6, 1, 13);
    } else if (e.kind === 'fire' || e.kind === 'sun') {
      const flame = e.kind === 'sun' ? SUN_FLAME : P_FLAME;
      // Ağızdan hedefe uzanan alev: uçtaki parçalar daha büyük
      // Önce koyu dış kat, sonra içe doğru daha açık ve küçük katlar
      [[1, flame[3]], [0.75, flame[2]], [0.5, flame[1]], [0.2, flame[0]]].forEach(([size, color], layer) => {
        for (let i = 15; i >= 0; i--) {
          const k = t - i * 0.045;
          if (k < 0) continue;
          const p = at(k), wob = Math.sin(i * 2.4 + e.age * 25) * (1 + i * 0.25);
          const r = Math.round((2 + k * 3) * (1 - i / 22) * size);
          if (r < 1 || (layer === 3 && i % 3)) continue;
          disc(g, p.x + Math.round(wob), p.y + Math.round(Math.cos(i * 1.7 + e.age * 19) * 2), r, color);
        }
      });
    } else {
      const shade = at(t);
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.fillRect(shade.x - 3, shade.y - 1, 6, 3);
      const [outer, inner, detail, lift] = LOBS[e.kind];
      const p = at(t, lift);
      disc(g, p.x, p.y, 5, outer);
      disc(g, p.x - 1, p.y - 1, 3, inner);
      const spin = e.age * 12;
      g.fillStyle = detail;
      g.fillRect(p.x + Math.round(Math.cos(spin) * 3), p.y + Math.round(Math.sin(spin) * 3), 2, 2);
    }
    return;
  }

  // Patlama
  const k = Math.min(1, (e.age - e.time) / 0.35);
  const colors = BURSTS[e.kind];
  g.globalAlpha = 1 - k;
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4, far = radius * (0.3 + k * 0.8) * (i % 3 === 0 ? 0.5 : 1);
    const size = k < 0.5 ? 3 : 2;
    g.fillStyle = colors[i % 2];
    g.fillRect(snap(to.x + Math.cos(a) * far), snap(to.y + Math.sin(a) * far * 0.7 - (e.kind === 'fire' || e.kind === 'sun' ? k * 8 * (i % 2) : 0)), size, size);
  }
  g.globalAlpha = 1;
}
