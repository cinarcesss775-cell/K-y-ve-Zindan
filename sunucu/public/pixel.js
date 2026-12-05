// Küçük pixel çizim araçları (yumuşatma yok, her şey tam piksel)
export class Art {
  constructor(w, h) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.w = w;
    this.canvas.height = this.h = h;
    this.c = this.canvas.getContext('2d');
  }
  rect(x, y, w, h, color) {
    this.c.fillStyle = color;
    this.c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    return this;
  }
  oval(cx, cy, rx, ry, color) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      const k = 1 - ((y + 0.5 - cy) / ry) ** 2;
      if (k <= 0) continue;
      const half = rx * Math.sqrt(k);
      const from = Math.round(cx - half), to = Math.round(cx + half);
      if (to > from) this.rect(from, y, to - from, 1, color);
    }
    return this;
  }
  poly(points, color) {
    const ys = points.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const cross = [];
      points.forEach(([x1, y1], i) => {
        const [x2, y2] = points[(i + 1) % points.length];
        const m = y + 0.5;
        if ((y1 <= m && y2 > m) || (y2 <= m && y1 > m)) cross.push(x1 + ((m - y1) / (y2 - y1)) * (x2 - x1));
      });
      cross.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cross.length; i += 2) {
        const from = Math.round(cross[i]), to = Math.round(cross[i + 1]);
        this.rect(from, y, to - from, 1, color);
      }
    }
    return this;
  }
  // Noktaları birleştiren çizgi; kalınlık başta w0, sonda w1
  path(points, color, w0 = 1, w1 = w0) {
    const parts = points.length - 1;
    for (let i = 0; i < parts; i++) {
      const [x1, y1] = points[i], [x2, y2] = points[i + 1];
      const n = Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))) || 1;
      for (let k = 0; k <= n; k++) {
        const t = k / n, w = Math.max(1, Math.round(w0 + (w1 - w0) * ((i + t) / parts)));
        this.rect(x1 + (x2 - x1) * t - w / 2, y1 + (y2 - y1) * t - w / 2, w, w, color);
      }
    }
    return this;
  }
  // İri piksel tarzında çerçeve çizilmiyor
  outline() {
    return this;
  }
}

// Bir iri pikselin kaç ince piksele karşılık geldiği
export const K = 3;

// Resmi küçültür: her k x k karede en çok bulunan renk seçilir
export function pixelate(source, k = K) {
  const w = source.width, h = source.height;
  const from = source.getContext('2d').getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.ceil(w / k));
  out.height = Math.max(1, Math.ceil(h / k));
  const c = out.getContext('2d');
  const image = c.createImageData(out.width, out.height);
  // Alt kenar hizalı kalsın diye satırlar alttan sayılır
  const top = out.height * k - h;
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const colors = [], counts = [];
      let solid = 0;
      for (let j = 0; j < k; j++) {
        const sy = y * k + j - top;
        for (let i = 0; i < k; i++) {
          const sx = x * k + i;
          if (sx >= w || sy < 0) continue;
          const n = (sy * w + sx) * 4;
          if (from[n + 3] < 100) continue;
          solid++;
          const color = (from[n] << 16) | (from[n + 1] << 8) | from[n + 2];
          const at = colors.indexOf(color);
          if (at < 0) { colors.push(color); counts.push(1); } else counts[at]++;
        }
      }
      if (solid < (k * k) / 3) continue;
      const color = colors[counts.indexOf(Math.max(...counts))];
      image.data.set([color >> 16, (color >> 8) & 255, color & 255, 255], (y * out.width + x) * 4);
    }
  }
  c.putImageData(image, 0, 0);
  return out;
}

const cache = new Map();
export function cached(key, build) {
  if (!cache.has(key)) cache.set(key, build());
  return cache.get(key);
}

// Her seferinde aynı sonucu veren rastgele sayı üreteci
export function random(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
