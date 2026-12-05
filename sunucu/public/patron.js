// Extra zorların uzaktan saldırıları: büyü topu, mor alev, kaya
const P_FLAME = ['#f0c8ff', '#c45cff', '#8a22e0', '#55109a'];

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
    } else if (e.kind === 'fire') {
      // Ağızdan hedefe uzanan alev: uçtaki parçalar daha büyük
      // Önce koyu dış kat, sonra içe doğru daha açık ve küçük katlar
      [[1, P_FLAME[3]], [0.75, P_FLAME[2]], [0.5, P_FLAME[1]], [0.2, P_FLAME[0]]].forEach(([size, color], layer) => {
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
      const p = at(t, 26);
      disc(g, p.x, p.y, 5, '#6a5c52');
      disc(g, p.x - 1, p.y - 1, 3, '#948578');
      const spin = e.age * 12;
      g.fillStyle = '#3d332d';
      g.fillRect(p.x + Math.round(Math.cos(spin) * 3), p.y + Math.round(Math.sin(spin) * 3), 2, 2);
    }
    return;
  }

  // Patlama
  const k = Math.min(1, (e.age - e.time) / 0.35);
  const colors = { orb: ['#ffe8ff', '#c07aee'], fire: ['#f0c8ff', '#9a30f0'], rock: ['#b8a898', '#6a5c52'] }[e.kind];
  g.globalAlpha = 1 - k;
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4, far = radius * (0.3 + k * 0.8) * (i % 3 === 0 ? 0.5 : 1);
    const size = k < 0.5 ? 3 : 2;
    g.fillStyle = colors[i % 2];
    g.fillRect(snap(to.x + Math.cos(a) * far), snap(to.y + Math.sin(a) * far * 0.7 - (e.kind === 'fire' ? k * 8 * (i % 2) : 0)), size, size);
  }
  g.globalAlpha = 1;
}
