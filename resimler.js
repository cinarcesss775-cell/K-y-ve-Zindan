// Oyundaki çizimler (oyun-2d/public dosyalarından üretildi)
const OYUN = {};
OYUN.pixel = (() => {
// Küçük pixel çizim araçları (yumuşatma yok, her şey tam piksel)
class Art {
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
const K = 3;

// Resmi küçültür: her k x k karede en çok bulunan renk seçilir
function pixelate(source, k = K) {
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
function cached(key, build) {
  if (!cache.has(key)) cache.set(key, build());
  return cache.get(key);
}

// Her seferinde aynı sonucu veren rastgele sayı üreteci
function random(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

return { Art, K, pixelate, cached, random };
})();
OYUN.kiyafetler = (() => {
// Kıyafet listesi. Fiyat ve koruma değerleri server.js içindeki OUTFITS ile aynı olmalı.
const OUTFITS = [
  { id: 'baslangic', name: 'Başlangıç Kıyafeti', price: 0, armor: 0 },
  { id: 'kizil', name: 'Kızıl Takım', price: 50, armor: 0.1, main: '#c0392b', trim: '#f1c40f' },
  { id: 'gece', name: 'Gece Takımı + Pelerin', price: 120, armor: 0.2, main: '#232946', trim: '#8ab6ff', cape: '#4a55a0' },
  { id: 'zumrut', name: 'Zümrüt Takım + Pelerin', price: 200, armor: 0.3, main: '#0f8a5f', trim: '#d8f3dc', cape: '#0b5d41' },
  { id: 'kral', name: 'Kral Takımı + Taç', price: 500, armor: 0.45, main: '#f4c430', trim: '#ffffff', cape: '#9b1c31', crown: true },
  { id: 'ejder', name: 'Ejderha Zırhı + Kanat', price: 1000, armor: 0.6, main: '#5b1a72', trim: '#ff7b00', wings: true, horns: true },
];
const outfitById = (id) => OUTFITS.find((o) => o.id === id) || OUTFITS[0];

return { OUTFITS, outfitById };
})();
OYUN.kahraman = (() => {
// Minik pikselli kahramanlar (7 piksel genişlik). Her harf bir piksel; renkler LOOKS tablosunda.
const { Art, cached } = OYUN.pixel;
const { outfitById } = OYUN.kiyafetler;

// H saç, h koyu saç, S ten, E göz, T üst, G süs, K etek, I iç etek, B çizme, b taban
const FRONT = [
  '.HHHHH.',
  'HHHHHHH',
  'HSESESH',
  'HSSSSSH',
  '.TTGTT.',
  '.STTTS.',
  '.KKIKK.',
];
const BACK = [
  '.HHHHH.',
  'HHHHHHH',
  'HHHhHHH',
  'HhHhHhH',
  '.ThhhT.',
  '.STTTS.',
  '.KKKKK.',
];
const IDLE = ['.B...B.', '.b...b.'];
// Yürüyüş: sağ ayak kalkık, bacaklar bitişik, sol ayak kalkık, bacaklar bitişik
const WALK = [
  ['.B...B.', '.b.....'],
  ['..B.B..', '..b.b..'],
  ['.B...B.', '.....b.'],
  ['..B.B..', '..b.b..'],
];

const BASE = { S: '#ffcfa8', E: '#2b1a2e' };
const LOOKS = {
  savasci: { ...BASE, H: '#f79ac0', h: '#d46f9c', T: '#d9dbe6', G: '#f2c14e', K: '#2c3c9c', I: '#f6edd5', B: '#c3c6d6', b: '#8a8ea6' },
  buyucu: { ...BASE, H: '#dcdae4', h: '#a9a5ba', E: '#c07a00', T: '#f6f3ec', G: '#3fdcff', K: '#3b7cbc', I: '#f6f3ec', B: '#25306e', b: '#c3c6d6' },
  okcu: { ...BASE, H: '#9c7250', h: '#6e4b33', E: '#35521f', T: '#5a8040', G: '#f0ead2', K: '#5a8040', I: '#f0ead2', B: '#7a4e2a', b: '#4a2d16' },
};

// Silah her zaman sağ elde (flip = false iken karakter sağa bakar)
// phase: 0 bekleme, 1 hazırlık, 2 vuruş, 3 geri toplama
function weapon(a, cls, tier, phase) {
  if (cls === 'savasci') {
    const blade = ['#eef2fa', '#7fe0ff', '#ff7f9e'][tier], gold = '#f2c14e';
    if (phase === 1) a.rect(10, 2, 1, 5, blade).rect(9, 7, 3, 1, gold).rect(10, 8, 1, 1, '#6a4428');
    else if (phase === 2) a.rect(12, 8, 5, 1, blade).rect(11, 7, 1, 3, gold);
    else if (phase === 3) a.rect(12, 10, 1, 1, blade).rect(13, 11, 1, 1, blade).rect(14, 12, 2, 1, blade).rect(11, 9, 2, 1, gold);
    else a.rect(11, 9, 1, 4, blade).rect(10, 8, 3, 1, gold);
  } else if (cls === 'buyucu') {
    const gem = ['#3fdcff', '#7dffc8', '#e06bff'][tier], rod = '#7a5aa8';
    if (phase === 1) a.rect(11, 2, 1, 8, rod).rect(10, 0, 3, 2, gem).rect(11, 0, 1, 1, '#ffffff');
    else if (phase === 2) a.rect(11, 8, 4, 1, rod).rect(14, 7, 3, 3, gem).rect(15, 8, 1, 1, '#ffffff').rect(17, 6, 1, 1, gem).rect(17, 10, 1, 1, gem);
    else if (phase === 3) a.rect(11, 8, 3, 1, rod).rect(14, 7, 2, 2, gem);
    else a.rect(11, 4, 1, 9, rod).rect(10, 2, 2, 2, gem);
  } else {
    const wood = ['#8a5a2c', '#6fe8a8', '#ff9a52'][tier], string = '#e8ecdd';
    const x = phase ? 13 : 11;
    a.rect(x, 5, 1, 1, wood).rect(x + 1, 6, 1, 1, wood).rect(x + 2, 7, 1, 3, wood).rect(x + 1, 10, 1, 1, wood).rect(x, 11, 1, 1, wood);
    if (phase === 1 || phase === 2) {
      // Kiriş geriye çekilmiş; 2. karede daha gergin ve ok hazır
      const pull = phase === 1 ? 12 : 11;
      a.rect(12, 6, 1, 1, string).rect(pull, 7, 1, 3, string).rect(12, 10, 1, 1, string);
      a.rect(pull + 1, 8, 4, 1, '#c9a060').rect(pull + 5, 8, 1, 1, '#9fffd0');
    } else {
      a.rect(x, 6, 1, 5, string);
    }
  }
}

const OX = 5, OY = 3; // gövdenin tuvaldeki yeri

function draw(cls, tier, back, step, phase, o) {
  const a = new Art(19, 13);
  // Kıyafet üstün, eteğin ve süslerin rengini değiştirir
  const L = o.main ? { ...LOOKS[cls], T: o.main, K: o.main, G: o.trim, I: o.trim } : LOOKS[cls];
  const body = back ? BACK : FRONT;
  const legs = step < 0 ? IDLE : WALK[step];
  // Yürürken bacaklar bitişince gövde yükselir; nefes alırken (step -2) bir piksel çöker
  const bob = step === -2 ? -1 : step % 2 === 1 ? 1 : 0;
  if (o.wings) {
    // Kanatlar yürürken ve nefes alırken çırpılır
    const up = step % 2 === 0 ? 0 : 1;
    for (const [x, d] of [[OX - 1, -1], [OX + 7, 1]]) {
      a.rect(x, OY + 3 - up, 1, 3, o.trim).rect(x + d, OY + 2 - up, 1, 3, o.trim).rect(x + 2 * d, OY + 1 - up, 1, 3, o.trim).rect(x + 3 * d, OY + 1 - up, 1, 1, o.trim);
    }
  }
  if (!o.main) {
    if (cls === 'buyucu') a.rect(OX, OY + 4 - bob, 7, 3, '#25306e');
    if (cls === 'okcu') a.rect(OX, OY + 4 - bob, 7, 3, '#42602f');
  } else if (o.cape && !back) {
    a.rect(OX - 1, OY + 4 - bob, 9, 3, o.cape).rect(OX - 1, OY + 7 - bob, 2, 1, o.cape).rect(OX + 6, OY + 7 - bob, 2, 1, o.cape);
  }
  if (cls === 'okcu') a.rect(OX, OY + 2 - bob, 1, 3, '#7a4e2a').rect(OX, OY + 1 - bob, 1, 1, '#9fd060');
  const put = (rows, top) => rows.forEach((row, y) => [...row].forEach((ch, x) => { if (L[ch]) a.rect(x + OX, y + top, 1, 1, L[ch]); }));
  put(legs, OY + body.length);
  // Gövde yükseldiğinde etekle bacak arasında boşluk kalmasın
  if (bob === 1) put([legs[0]], OY + body.length - 1);
  put(body, OY - bob);
  if (o.cape && back) a.rect(OX + 1, OY + 4 - bob, 5, 3, o.cape).rect(OX, OY + 6 - bob, 7, 2, o.cape);
  if (o.crown) a.rect(OX + 1, OY - bob, 5, 1, '#ffd83d').rect(OX + 1, OY - 1 - bob, 1, 1, '#ffd83d').rect(OX + 3, OY - 1 - bob, 1, 1, '#ffd83d').rect(OX + 5, OY - 1 - bob, 1, 1, '#ffd83d').rect(OX + 3, OY - bob, 1, 1, '#e03030');
  if (o.horns) a.rect(OX, OY - bob, 1, 1, o.trim).rect(OX - 1, OY - 2 - bob, 1, 2, o.trim).rect(OX + 6, OY - bob, 1, 1, o.trim).rect(OX + 7, OY - 2 - bob, 1, 2, o.trim);
  if (cls === 'savasci' && !back) a.rect(OX + 5, OY + 1 - bob, 1, 1, '#f2c14e');
  if (cls === 'buyucu' && back && !o.main) a.rect(OX + 2, OY + 5 - bob, 3, 2, '#25306e').rect(OX + 3, OY + 5 - bob, 1, 1, '#bfe9ff');
  if (cls === 'okcu' && back) a.rect(OX + 3, OY + 4 - bob, 1, 3, '#7a4e2a').rect(OX + 3, OY + 3 - bob, 1, 1, '#9fd060');
  weapon(a, cls, tier, phase);
  return a.canvas;
}

// Gövdenin ortası resmin soldan bu kadar pikselindedir (sağda silaha yer var)
const ANCHOR = OX + 3.5;
// step: -1 duruyor, -2 nefes, 0..3 yürüyüş karesi · phase: 0..3 saldırı karesi
function heroSprite(cls, weaponLevel, back = false, step = -1, phase = 0, outfit = 'baslangic') {
  const tier = weaponLevel >= 20 ? 2 : weaponLevel >= 10 ? 1 : 0;
  return cached(`h-${cls}${tier}${back}${step}${phase}${outfit}`, () => draw(cls, tier, back, step, phase, outfitById(outfit)));
}

return { ANCHOR, heroSprite };
})();
OYUN.sprites = (() => {
// Pixel karakterler, yaratıklar ve efektler
const { Art, cached, pixelate } = OYUN.pixel;

const STEEL2 = '#9fa3b3';



// ---------- Yaratıklar: her biri iki kare ----------
function slime(f) {
  const a = new Art(26, 22), s = f ? 1 : 0;
  a.oval(13, 14 + s, 11 + s, 7 - s, '#8ee04a').rect(3 - s, 15 + s, 20 + 2 * s, 5 - s, '#8ee04a');
  a.oval(13, 17, 10, 3, '#6fbf36').oval(12, 12 + s, 8, 4, '#a9f066');
  a.oval(18, 9 + s, 3, 1.5, '#efffb8').rect(21, 13 + s, 2, 3, '#efffb8').rect(5, 16, 2, 2, '#d4f98a').rect(9, 18, 1, 1, '#d4f98a');
  for (const x of [8, 15]) a.rect(x, 12 + s, 3, 4, '#17110c').rect(x + 1, 12 + s, 1, 1, '#ffffff');
  return a.outline('#2f5a16');
}
function goblin(f) {
  const a = new Art(40, 42), s = f ? 1 : 0;
  const skin = '#a8a566', dark = '#7c7848', cloth = '#b8a470', cloth2 = '#8c7950';
  a.rect(15 - s, 32, 3, 7, skin).rect(22 + s, 32, 3, 7, skin).rect(12 - s, 38, 7, 2, skin).rect(21 + s, 38, 7, 2, skin);
  a.poly([[13, 27], [27, 27], [27, 34], [22, 34], [20, 30], [18, 34], [13, 34]], cloth);
  a.poly([[13, 18], [27, 18], [26, 28], [14, 28]], cloth).rect(14, 26, 12, 2, cloth2).rect(19, 26, 3, 4, cloth2).path([[16, 18], [20, 25], [24, 18]], cloth2);
  a.path([[13, 20], [8, 26], [8 - s, 32]], skin, 3).path([[27, 20], [32, 26], [32 + s, 32]], skin, 3);
  for (const x of [6 - s, 31 + s]) for (let i = 0; i < 3; i++) a.rect(x + i * 2, 32, 1, 3, dark);
  a.poly([[12, 10], [0, 4], [4, 12], [12, 15]], skin).poly([[28, 10], [40, 4], [36, 12], [28, 15]], skin);
  a.path([[4, 7], [11, 12]], '#d08e72', 2).path([[36, 7], [29, 12]], '#d08e72', 2);
  a.oval(20, 12, 8, 8, skin);
  a.path([[14, 9], [19, 11]], dark, 2).path([[26, 9], [21, 11]], dark, 2);
  a.rect(15, 11, 3, 2, '#e8dcae').rect(22, 11, 3, 2, '#e8dcae').rect(16, 11, 1, 2, '#2a1808').rect(23, 11, 1, 2, '#2a1808');
  a.rect(19, 12, 2, 4, dark).rect(16, 17, 8, 1, '#4a2418').rect(17, 16, 1, 1, '#eee3bd').rect(22, 16, 1, 1, '#eee3bd');
  a.rect(16, 7, 8, 1, dark);
  for (let i = 0; i < 4; i++) a.rect(18 + i, 2 + (i % 2), 1, 3, '#3a2e1e');
  return a.outline();
}
function brute(f) {
  const a = new Art(64, 54), s = f ? 1 : 0;
  const hide = '#443c36', plate = '#6b3528', plate2 = '#8f4b36', bone = '#cdbd9e', iron = '#6a463c';
  a.path([[34, 36], [48, 40], [58, 38], [62, 32]], hide, 6, 1);
  for (const [x, y] of [[44, 36], [50, 36], [56, 35]]) a.poly([[x, y], [x + 2, y - 4], [x + 4, y]], bone);
  for (const [x, d] of [[22, -s], [40, s]]) {
    a.path([[x, 34], [x + (x < 30 ? -4 : 4), 42], [x + d, 49]], hide, 7, 5);
    for (let i = -1; i < 2; i++) a.rect(x + d + i * 3, 50, 2, 3, bone);
  }
  a.oval(31, 24, 15, 13, hide).oval(31, 32, 9, 6, hide);
  for (let i = 0; i < 3; i++) a.rect(23 + i, 25 + i * 4, 16 - 2 * i, 3, plate).rect(23 + i, 25 + i * 4, 16 - 2 * i, 1, plate2);
  for (const x of [24, 30, 36]) a.oval(x + 1, 35, 2.5, 2.5, bone).rect(x, 35, 1, 1, hide).rect(x + 2, 35, 1, 1, hide);
  for (const [x, dir] of [[17, -1], [45, 1]]) {
    a.oval(x, 17, 8, 7, plate).oval(x, 15, 6, 3, plate2);
    for (const k of [-4, 0, 4]) a.poly([[x + k - 2, 12], [x + k + dir * 4, 2 + Math.abs(k) / 2], [x + k + 2, 12]], bone);
  }
  a.path([[14, 22], [9, 31], [10, 39 + s]], hide, 7, 6).path([[48, 22], [53, 31], [52, 38 - s]], hide, 7, 6);
  a.oval(10, 41 + s, 4, 4, '#8e1c14').oval(52, 40 - s, 4, 4, '#8e1c14');
  for (let i = 0; i < 3; i++) a.rect(6 + i * 3, 45 + s, 2, 3, bone);
  for (let i = 0; i < 4; i++) a.rect(53 + (i % 2), 43 + i * 2 - s, 2, 2, STEEL2);
  a.oval(55, 49 - s, 4, 4, iron);
  for (const [dx, dy] of [[-6, 0], [6, 0], [0, -6], [0, 4], [-4, -4], [4, 4], [-4, 4], [4, -4]]) a.path([[55, 49 - s], [55 + dx, 49 + dy - s]], bone, 1);
  a.oval(55, 49 - s, 3, 3, iron);
  a.oval(31, 17, 8, 8, hide).oval(31, 21, 6, 5, plate);
  a.path([[25, 12], [18, 9], [16, 15], [20, 19]], bone, 4, 1).path([[37, 12], [44, 9], [46, 15], [42, 19]], bone, 4, 1);
  a.rect(26, 15, 3, 2, '#ff2a1a').rect(34, 15, 3, 2, '#ff2a1a');
  for (let x = 27; x < 36; x += 2) a.rect(x, 23, 1, 3, bone);
  return a.outline('#140c0a');
}
function dragon(f) {
  const a = new Art(120, 100), up = f ? 8 : 0;
  const body = '#33205f', dark = '#1d1138', bright = '#9a3cf0', web = '#5718b8', star = '#ead2ff';
  for (const s of [-1, 1]) {
    const X = (x) => 60 + s * x;
    a.poly([[X(10), 48], [X(30), 20 - up], [X(57), 6 + up], [X(55), 40 + up], [X(46), 34], [X(42), 56], [X(32), 46], [X(24), 66], [X(14), 56]], web);
    a.path([[X(10), 48], [X(30), 20 - up], [X(57), 6 + up]], dark, 4, 2);
    for (const [x, y] of [[55, 40 + up], [42, 56], [24, 66]]) a.path([[X(30), 20 - up], [X(x), y]], dark, 2, 1);
    for (const [x, y] of [[24, 34], [36, 30], [44, 24], [30, 48], [48, 18], [20, 52], [38, 42]]) a.rect(X(x), y, 2, 2, star);
  }
  a.path([[66, 70], [88, 82], [106, 78], [110, 64], [100, 58]], body, 10, 2);
  for (const [x, y] of [[76, 70], [86, 74], [96, 73], [105, 66]]) a.poly([[x, y + 4], [x + 3, y - 5], [x + 6, y + 4]], bright);
  for (const s of [-1, 1]) {
    a.path([[60 + s * 14, 62], [60 + s * 24, 76], [60 + s * 18, 92]], body, 10, 6);
    for (let i = -1; i < 2; i++) a.path([[60 + s * 18 + i * 4, 92], [60 + s * 18 + i * 6, 97]], star, 2, 1);
  }
  a.oval(60, 64, 19, 18, body);
  a.path([[60, 62], [60, 44], [60, 28]], body, 20, 12);
  for (let y = 30; y < 78; y += 5) {
    const w = 4 + (y - 30) / 8;
    a.path([[60 - w, y], [60, y + 4], [60 + w, y]], bright, 2);
  }
  a.oval(60, 26, 13, 11, body).poly([[52, 28], [68, 28], [64, 44], [56, 44]], body);
  for (const s of [-1, 1]) {
    a.path([[60 + s * 8, 18], [60 + s * 18, 8], [60 + s * 17, 0]], '#6b44b8', 4, 1);
    for (let i = 0; i < 3; i++) a.poly([[60 + s * 11, 22 + i * 5], [60 + s * (24 - i), 18 + i * 8], [60 + s * 9, 28 + i * 5]], bright);
    a.rect(s < 0 ? 51 : 65, 25, 4, 3, '#f3c8ff').rect(60 + s * 3 - 1, 38, 2, 2, bright).rect(60 + s * 4 - 1, 44, 2, 3, star);
  }
  return a.outline('#0e0620');
}
function lavaGiant(f) {
  const a = new Art(96, 100), s = f ? 2 : 0;
  const crust = '#33221e', shell = '#51382f', horn = '#6e5446', lava = '#ff5414', core = '#ffd6a0';
  for (const d of [-1, 1]) {
    const X = (x) => 48 + d * x;
    a.path([[X(9), 62], [X(18), 76], [X(12), 86], [X(17), 96]], shell, 9, 6);
    a.path([[X(10), 64], [X(17), 76], [X(13), 86]], lava, 2);
    for (let i = -1; i < 2; i++) a.path([[X(17), 94], [X(17) + i * 6, 99]], horn, 3, 1);
    // tırpanlar
    a.path([[X(10), 36], [X(28), 14 - s], [X(36), 8 - s]], shell, 7, 5).path([[X(36), 8 - s], [X(46), 16], [X(45), 34]], horn, 6, 1);
    a.path([[X(12), 34], [X(28), 15 - s]], lava, 1);
    // iki çift kol
    for (const [y, ex, ey, hx, hy] of [[38, 32, 40, 40, 34], [48, 26, 62, 36, 72]]) {
      a.path([[X(12), y], [X(ex), ey + s], [X(hx), hy + s]], crust, 8, 6).path([[X(13), y], [X(ex), ey + s], [X(hx), hy + s]], lava, 1);
      for (let i = -1; i < 2; i++) a.path([[X(hx), hy + s], [X(hx + 5 + i), hy + i * 4 + 6 + s]], horn, 3, 1);
      a.poly([[X(ex - 3), ey + s], [X(ex + 3), ey - 9 + s], [X(ex + 3), ey + 3 + s]], horn);
    }
  }
  a.poly([[30, 32], [66, 32], [56, 56], [54, 70], [42, 70], [40, 56]], crust);
  a.poly([[42, 62], [54, 62], [48, 88]], shell);
  a.path([[48, 40], [47, 52], [49, 66], [48, 82]], lava, 3, 1);
  for (let i = 0; i < 4; i++) a.path([[48, 42 + i * 8], [40 - (i < 2 ? 3 : 0), 37 + i * 8]], lava, 1).path([[48, 42 + i * 8], [56 + (i < 2 ? 3 : 0), 37 + i * 8]], lava, 1);
  for (let i = 0; i < 13; i++) {
    const t = -1.9 + (i / 12) * 3.8, r = 20 + (i % 2) * 6;
    a.path([[48 + Math.sin(t) * 9, 26 - Math.cos(t) * 9], [48 + Math.sin(t) * r, 26 - Math.cos(t) * r]], i % 2 ? horn : shell, 5, 1);
  }
  a.oval(48, 26, 13, 13, shell).oval(48, 26, 9, 9, '#190b08').oval(48, 26, 6, 6, lava).oval(48, 26, 2.5, 2.5, core);
  for (let i = 0; i < 10; i++) {
    const t = (i / 10) * Math.PI * 2;
    a.path([[48 + Math.cos(t) * 9, 26 + Math.sin(t) * 9], [48 + Math.cos(t) * 5, 26 + Math.sin(t) * 5]], '#e8c096', 2, 1);
  }
  return a.outline('#120806');
}
function wraith(f) {
  const a = new Art(76, 96), s = f ? 2 : 0;
  const veil = '#2d1a3e', shard = '#4d2d66', neon = '#c07aee', star = '#ffe8ff';
  for (let i = 0; i < 11; i++) {
    const x = 20 + i * 3.6, w = (i % 2 ? 6 : -6) * (f ? -1 : 1);
    a.path([[38 + (x - 38) * 0.5, 44], [x + w, 62], [x - w / 2, 76 + (i % 3) * 5], [x + w / 2, 86 + (i % 4) * 2]], i % 3 ? veil : shard, 6, 1);
  }
  a.poly([[22, 30], [54, 30], [46, 54], [40, 80], [34, 54]], veil);
  for (const d of [-1, 1]) {
    const X = (x) => 38 + d * x;
    a.path([[X(10), 30], [X(22), 18], [X(31), 21], [X(34), 12]], shard, 5, 1).path([[X(12), 34], [X(26), 36], [X(35), 28]], shard, 3, 1);
    a.path([[X(14), 34], [X(25), 48 + s], [X(31), 66 + s]], veil, 6, 3).path([[X(14), 34], [X(25), 48 + s], [X(31), 66 + s]], neon, 1);
    for (let i = -2; i < 3; i++) a.path([[X(31), 66 + s], [X(31) + i * 3, 76 + s + Math.abs(i)]], shard, 2, 1);
    a.path([[X(1), 52], [X(8), 40], [X(15), 32], [X(7), 26]], neon, 2);
    a.path([[X(8), 16], [X(15), 4]], shard, 4, 1);
  }
  a.path([[38, 46], [36, 60], [40, 70], [38, 80]], neon, 2, 1);
  a.oval(38, 19, 11, 13, shard).oval(38, 20, 8.5, 10, neon).oval(38, 20, 7, 8.5, '#000000');
  a.poly([[38, 32], [46, 41], [38, 52], [30, 41]], star).poly([[38, 35], [43, 41], [38, 49], [33, 41]], '#000000');
  for (const [x, y] of [[28, 38], [49, 42], [33, 58], [44, 63], [26, 70], [50, 74], [38, 66], [20, 46], [57, 52], [41, 55]]) a.rect(x, y + s, 1, 1, star);
  return a.outline('#c07aee66');
}
function skeleton(f) {
  const a = new Art(52, 58), s = f ? 1 : 0;
  const bone = '#d6cdb6', old = '#968d7e', dark = '#2c2a30', purple = '#4f2a72', red = '#ff2a2a';
  for (let i = 0; i < 8; i++) {
    const x = 17 + i * 2.6, w = (i % 2 ? 4 : -4) * (f ? -1 : 1);
    a.path([[26 + (x - 26) * 0.4, 33], [x + w + (x - 26) * 0.5, 44], [x + (x - 26) * 1.1, 52], [x + (x - 26) * 1.3 + w, 55]], purple, 4, 1);
  }
  for (const d of [-1, 1]) {
    const X = (x) => 26 + d * x;
    a.path([[X(8), 20], [X(18), 21], [X(22), 11 - s]], dark, 3).path([[X(8), 25], [X(14), 33], [X(21), 39 + s]], dark, 3);
    a.path([[X(18), 21], [X(22), 11 - s]], old, 3).path([[X(14), 33], [X(21), 39 + s]], old, 3);
    for (let i = -1; i < 2; i++) {
      a.path([[X(22), 11 - s], [X(22) + i * 3, 5 - s + Math.abs(i)]], bone, 1);
      a.path([[X(21), 39 + s], [X(21) + i * 3, 45 + s - Math.abs(i)]], bone, 1);
    }
    a.oval(X(9), 19, 4, 3, old).poly([[X(8), 18], [X(15), 13], [X(12), 20]], old);
  }
  a.poly([[18, 18], [34, 18], [29, 33], [23, 33]], dark);
  a.rect(25, 18, 2, 14, bone);
  for (let i = 0; i < 4; i++) a.path([[19 + i, 22 + i * 3], [22, 19 + i * 3], [30, 19 + i * 3], [33 - i, 22 + i * 3]], bone, 1);
  a.rect(20, 32, 12, 3, old).poly([[23, 34], [29, 34], [29, 46], [26, 50], [23, 46]], dark).rect(26, 35, 1, 12, red);
  for (let y = 37; y < 46; y += 3) a.rect(24, y, 5, 1, red);
  a.oval(26, 11, 5, 5.5, bone).poly([[23, 14], [29, 14], [26, 21]], bone);
  a.rect(23, 11, 2, 2, red).rect(27, 11, 2, 2, red).rect(25, 15, 2, 2, dark).poly([[25, 6], [26, 2], [28, 6]], bone);
  a.path([[22, 8], [16, 3], [11, 6], [11, 13], [15, 16]], bone, 4, 1).path([[30, 8], [36, 3], [41, 6], [41, 13], [37, 16]], bone, 4, 1);
  a.rect(15, 4, 1, 2, old).rect(12, 9, 2, 1, old).rect(36, 4, 1, 2, old).rect(39, 9, 2, 1, old);
  return a.outline();
}

const MONSTERS = { kolay: slime, orta: goblin, zor: brute, ejderha: dragon, devgolem: lavaGiant, lord: wraith, iskelet: skeleton };
// Küçük yaratıklar daha çok küçültülür; kaybolan yüzler elle konur
const SHRINK = { kolay: 4, orta: 4, zor: 4, iskelet: 4 };
const FACES = {
  kolay: [[2, 3, 1, 1, '#17110c'], [4, 3, 1, 1, '#17110c']],
  orta: [[4, 3, 1, 1, '#1c1008'], [6, 3, 1, 1, '#1c1008']],
  iskelet: [[5, 3, 1, 1, '#ff2a2a'], [7, 3, 1, 1, '#ff2a2a']],
};
const monsterSprite = (kind, frame) => cached(`m-${kind}${frame}`, () => {
  const img = pixelate(MONSTERS[kind](frame).canvas, SHRINK[kind]);
  const c = img.getContext('2d');
  for (const [x, y, w, h, color] of FACES[kind] || []) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  return img;
});

// ---------- Saldırı efektleri ----------
const orbSprite = (frame) => cached('orb' + frame, () => {
  const a = new Art(6, 6);
  a.rect(1, 0, 4, 6, '#2f8fd0').rect(0, 1, 6, 4, '#2f8fd0');
  if (frame) a.rect(1, 1, 3, 1, '#a8f0ff').rect(4, 2, 1, 3, '#a8f0ff');
  else a.rect(1, 2, 1, 3, '#a8f0ff').rect(2, 4, 3, 1, '#a8f0ff');
  return a.rect(2, 2, 2, 2, '#ffffff').canvas;
});
// Ucu sağa bakar; oyunda döndürülür
const arrowSprite = () => cached('arrow', () => {
  const a = new Art(11, 5);
  a.rect(2, 2, 6, 1, '#8a7436').rect(8, 1, 2, 3, '#8dff6a').rect(10, 2, 1, 1, '#8dff6a');
  a.rect(0, 0, 2, 2, '#63b838').rect(0, 3, 2, 2, '#63b838').rect(2, 1, 1, 3, '#3f7a28');
  return a.canvas;
});

return { heroSprite: OYUN.kahraman.heroSprite, ANCHOR: OYUN.kahraman.ANCHOR, monsterSprite, orbSprite, arrowSprite };
})();
OYUN.world = (() => {
// Pixel dünya: zemin, köy, orman, nehir, extra zor bölgeleri, zindan, çarpışmalar
const { Art, cached, random, pixelate } = OYUN.pixel;

const PX = 10; // 1 oyun birimi = 10 piksel
const DUNGEON = { x: 600, z: 0, r: 26.5 };
const LAIRS = [[92, -92], [-92, -92], [-92, 92]];
const rnd = random(7);
const between = (a, b) => a + rnd() * (b - a);

// ---------- Katı cisimler ----------
const solids = new Map();
const CELL = 8;
function register(s, x1, z1, x2, z2) {
  for (let i = Math.floor((x1 - 1) / CELL); i <= Math.floor((x2 + 1) / CELL); i++) {
    for (let j = Math.floor((z1 - 1) / CELL); j <= Math.floor((z2 + 1) / CELL); j++) {
      const key = i + ',' + j;
      if (!solids.has(key)) solids.set(key, []);
      solids.get(key).push(s);
    }
  }
}
const circle = (x, z, r) => register({ x, z, r }, x - r, z - r, x + r, z + r);
const rect = (x, z, w, d) => register({ x, z, hw: w / 2, hd: d / 2 }, x - w / 2, z - d / 2, x + w / 2, z + d / 2);

function resolve(x, z, radius = 0.45) {
  for (let pass = 0; pass < 3; pass++) {
    for (const s of solids.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) || []) {
      const dx = x - s.x, dz = z - s.z;
      if (s.r !== undefined) {
        const d = Math.hypot(dx, dz), min = s.r + radius;
        if (d < min && d > 0.001) { x = s.x + (dx / d) * min; z = s.z + (dz / d) * min; }
        continue;
      }
      const hw = s.hw + radius, hd = s.hd + radius;
      if (Math.abs(dx) >= hw || Math.abs(dz) >= hd) continue;
      if (hw - Math.abs(dx) < hd - Math.abs(dz)) x = s.x + Math.sign(dx || 1) * hw;
      else z = s.z + Math.sign(dz || 1) * hd;
    }
  }
  return { x, z };
}

// ---------- Nehir ----------
const RIVER = [[-45, 125], [-47, 88], [-36, 66], [-40, 50], [-18, 44], [4, 50], [26, 46], [34, 28], [52, 30], [68, 16], [92, 24], [125, 18]];
const riverPoints = [];
for (let i = 0; i < RIVER.length - 1; i++) {
  const [x1, z1] = RIVER[i], [x2, z2] = RIVER[i + 1];
  const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1));
  for (let k = 0; k < n; k++) riverPoints.push([x1 + ((x2 - x1) * k) / n, z1 + ((z2 - z1) * k) / n]);
}
const riverDistance = (x, z) => {
  let best = Infinity;
  for (const [px, pz] of riverPoints) best = Math.min(best, (px - x) ** 2 + (pz - z) ** 2);
  return Math.sqrt(best);
};
// Karakterin kaç piksel batacağı
const waterDepth = (x, z) => (x > 300 ? 0 : Math.max(0, Math.min(9, (3.4 - riverDistance(x, z)) * 7)));

// ---------- Nesne resimleri (alt orta noktadan yerleştirilir) ----------
const art = {
  house: (v) => cached('house' + v, () => {
    const a = new Art(44, 52);
    a.rect(6, 36, 32, 15, '#77746e');
    for (let y = 37; y < 50; y += 4) for (let x = 7 + (y % 8 ? 2 : 0); x < 36; x += 5) a.rect(x, y, 4, 3, (x + y) % 3 ? '#908d86' : '#a5a29a');
    a.rect(6, 28, 32, 9, '#e0d8c5');
    a.poly([[6, 28], [22, 8], [38, 28]], '#e0d8c5');
    const wood = '#4a3220';
    for (const x of [6, 16, 26, 36]) a.rect(x, x === 6 || x === 36 ? 27 : 17, 2, x === 6 || x === 36 ? 10 : 20, wood);
    a.rect(6, 27, 32, 2, wood).rect(6, 35, 32, 2, wood).rect(14, 18, 16, 2, wood);
    a.path([[7, 35], [15, 28]], wood).path([[36, 35], [28, 28]], wood);
    a.rect(19, 21, 6, 6, '#3d4b5c').rect(21, 21, 1, 6, wood);
    const thatch = v % 2 ? ['#cda558', '#a9833d'] : ['#bd9650', '#957236'];
    for (const s of [-1, 1]) {
      a.path([[22, 7], [22 + s * 20, 31]], thatch[0], 6).path([[22 + s * 1, 11], [22 + s * 18, 32]], thatch[1], 1);
      for (let i = 2; i < 18; i += 4) a.rect(22 + s * i - 1, 7 + i * 1.2, 2, 2, thatch[1]);
    }
    a.rect(19, 4, 6, 4, thatch[1]);
    a.rect(18, 39, 8, 12, '#5a3a22').rect(23, 45, 1, 2, '#e3b955');
    for (const x of [9, 30]) a.rect(x, 40, 5, 5, '#ffd98a').rect(x + 2, 40, 1, 5, wood);
    return a.outline().canvas;
  }),
  keep: () => cached('keep', () => {
    const a = new Art(52, 112);
    a.rect(7, 42, 38, 68, '#807d77');
    for (let y = 43; y < 108; y += 5) for (let x = 8 + (y % 10 ? 3 : 0); x < 42; x += 7) a.rect(x, y, 6, 4, (x * y) % 4 ? '#94918a' : '#a8a59d');
    a.rect(4, 32, 44, 12, '#4a3220');
    for (let x = 7; x < 44; x += 8) a.rect(x, 34, 5, 8, '#e0d8c5');
    a.poly([[0, 34], [26, 2], [52, 34]], '#c9a152');
    for (let y = 10; y < 34; y += 5) a.rect(26 - y * 0.75, y, y * 1.5, 1, '#9c7838');
    for (const y of [56, 74]) a.rect(23, y, 6, 10, '#2b2620');
    a.rect(19, 94, 14, 16, '#5a3a22').oval(26, 94, 7, 5, '#5a3a22').rect(25, 92, 1, 18, '#3d2614');
    return a.outline().canvas;
  }),
  tower: () => cached('tower', () => {
    const a = new Art(32, 64);
    a.rect(5, 24, 22, 36, '#85827c').oval(16, 60, 11, 3, '#85827c');
    for (let y = 28; y < 60; y += 6) a.rect(5, y, 22, 1, '#65625d');
    a.rect(7, 25, 3, 34, '#9d9a93').rect(13, 36, 4, 7, '#2b2620');
    a.poly([[1, 26], [16, 2], [31, 26]], '#c9a152');
    for (let y = 10; y < 26; y += 5) a.rect(16 - y * 0.55, y, y * 1.1, 1, '#9c7838');
    return a.outline().canvas;
  }),
  fountain: () => cached('fountain', () => {
    const a = new Art(64, 58);
    a.oval(32, 44, 30, 13, '#8d8070').oval(32, 41, 30, 12, '#b0a287').oval(32, 41, 25, 9, '#4f8f8a').oval(32, 40, 18, 6, '#62a8a2');
    for (let x = 6; x < 60; x += 8) a.rect(x, 49, 1, 5, '#6b604f');
    a.rect(28, 24, 8, 18, '#a39579').oval(32, 25, 15, 5, '#b8aa8e').oval(32, 23, 11, 3, '#8fd4d8');
    a.rect(30, 12, 4, 11, '#a39579').oval(32, 13, 8, 3, '#b8aa8e').oval(32, 12, 6, 1.5, '#8fd4d8');
    a.rect(31, 3, 2, 9, '#a39579').oval(32, 4, 2.5, 3, '#b8aa8e');
    for (const s of [-1, 1]) a.path([[32 + s * 14, 25], [32 + s * 18, 31], [32 + s * 19, 40]], '#c8f2f6').path([[32 + s * 7, 13], [32 + s * 10, 18], [32 + s * 10, 22]], '#c8f2f6');
    return a.outline().canvas;
  }),
  tree: (v) => cached('tree' + v, () => {
    const a = new Art(34, 42);
    const [dark, mid, light] = [['#2f5220', '#47732a', '#62933a'], ['#355a1c', '#558028', '#77a438'], ['#27481f', '#3c642a', '#548238']][v % 3];
    a.oval(17, 39, 9, 2.5, '#00000033').rect(15, 26, 5, 14, '#5e432a').rect(15, 26, 2, 14, '#785838');
    for (const [x, y, r] of [[10, 22, 9], [24, 22, 9], [17, 13, 12]]) a.oval(x, y, r, r * 0.85, dark);
    for (const [x, y, r] of [[10, 20, 7], [23, 19, 7], [16, 11, 9]]) a.oval(x, y, r, r * 0.8, mid);
    for (const [x, y, r] of [[8, 18, 3], [14, 8, 5], [23, 16, 3]]) a.oval(x, y, r, r * 0.8, light);
    return a.outline('#1c3014').canvas;
  }),
  rock: (v) => cached('rock' + v, () => {
    const a = new Art(20, 16);
    const [base, light] = [['#8c8a82', '#aaa89f'], ['#77746d', '#97948c'], ['#6f6a80', '#8f89a3'], ['#9c5236', '#bd6f4a']][v];
    a.poly([[2, 14], [1, 9], [6, 3], [12, 2], [18, 7], [19, 14]], base).poly([[6, 4], [12, 3], [14, 7], [7, 9]], light);
    return a.outline().canvas;
  }),
  bush: () => cached('bush', () => {
    const a = new Art(16, 11);
    a.oval(5, 7, 5, 4, '#3d6626').oval(11, 7, 5, 4, '#3d6626').oval(8, 5, 5, 4, '#558730');
    return a.outline('#23401a').canvas;
  }),
  fence: () => cached('fence', () => {
    const a = new Art(15, 14);
    a.rect(1, 2, 3, 11, '#7a6448').rect(11, 2, 3, 11, '#7a6448').rect(0, 5, 15, 2, '#977c58').rect(0, 9, 15, 2, '#977c58');
    return a.canvas;
  }),
  barrel: () => cached('barrel', () => {
    const a = new Art(10, 13);
    a.rect(1, 2, 8, 10, '#7a5230').oval(5, 2.5, 4, 2, '#97683e').rect(1, 4, 8, 1, '#3d3028').rect(1, 9, 8, 1, '#3d3028');
    return a.outline().canvas;
  }),
  mesa: (v) => cached('mesa' + v, () => {
    const h = [34, 48, 62][v], a = new Art(36, h + 6);
    a.poly([[2, h + 4], [7, 8], [29, 8], [34, h + 4]], '#9c4f33').poly([[3, h + 4], [8, 8], [14, 8], [11, h + 4]], '#b66440');
    a.oval(18, 8, 11, 4, '#c97d52');
    for (let y = 18; y < h; y += 11) a.rect(6, y, 24, 3, '#7d3a28').rect(6, y + 3, 24, 1, '#d08a5c');
    return a.outline().canvas;
  }),
  arch: (floors) => cached('arch' + floors, () => {
    const a = new Art(36, floors * 28 + 12), H = floors * 28 + 12;
    const stone = '#6e663a', dark = '#4d4828';
    if (!floors) a.rect(3, 3, 30, 9, dark).rect(8, 0, 10, 4, stone);
    for (let f = 0; f < floors; f++) {
      const y = H - (f + 1) * 28;
      a.rect(2, y + 8, 5, 20, stone).rect(29, y + 8, 5, 20, stone).rect(0, y, 36, 5, dark);
      for (let x = 6; x < 30; x++) a.rect(x, y + 5, 1, Math.max(2, 12 - 11 * Math.sqrt(Math.max(0, 1 - ((x - 18) / 12) ** 2))), stone);
    }
    a.rect(0, H - 6, 36, 6, dark);
    if (floors) a.path([[4, 2], [8, H * 0.35], [3, H * 0.6], [7, H - 8]], '#41672a', 3).oval(7, H * 0.35, 4, 3, '#4d7a30').oval(5, 6, 5, 3, '#4d7a30');
    return a.outline().canvas;
  }),
  crystalRock: (v) => cached('crock' + v, () => {
    const a = new Art(34, 42);
    a.poly([[2, 40], [1, 26], [8, 14], [22, 12], [32, 24], [33, 40]], '#6f6a80').poly([[8, 16], [21, 14], [24, 24], [10, 27]], '#8a849e').rect(4, 30, 26, 1, '#56526a');
    if (v) {
      for (const [x, h, w] of [[10, 12, 3], [17, 17, 4], [24, 10, 3]]) {
        a.poly([[x - w, 18], [x, 18 - h], [x + w, 18], [x, 22]], '#c648f5').poly([[x - w + 1, 18], [x, 20 - h], [x, 21]], '#f29bff');
      }
    }
    return a.outline().canvas;
  }),
  scaffold: () => cached('scaffold', () => {
    const a = new Art(44, 42);
    for (const x of [4, 36]) a.rect(x, 4, 4, 36, '#6a4226');
    a.rect(0, 14, 44, 4, '#8a5a34').rect(2, 5, 40, 2, '#8a5a34');
    for (const x of [18, 26]) a.rect(x, 16, 2, 24, '#8a5a34');
    for (let y = 21; y < 40; y += 5) a.rect(18, y, 10, 1, '#8a5a34');
    a.rect(6, 30, 10, 9, '#97683e').rect(6, 34, 10, 1, '#5a3a22').rect(30, 8, 8, 6, '#97683e');
    return a.outline().canvas;
  }),
  gate: () => cached('gate', () => {
    const a = new Art(80, 76);
    for (const [x, h] of [[8, 66], [24, 44], [56, 44], [72, 66]]) a.rect(x - 6, 74 - h, 12, h, '#dcb08a').rect(x - 6, 74 - h, 4, h, '#eec7a0').poly([[x - 7, 76 - h], [x, 60 - h], [x + 7, 76 - h]], '#b4623e');
    a.rect(24, 44, 32, 30, '#7a3624').oval(40, 56, 9, 11, '#3a1610').rect(31, 56, 18, 18, '#3a1610');
    return a.outline().canvas;
  }),
  torch: (f) => cached('torch' + f, () => {
    const a = new Art(14, 30);
    a.rect(4, 15, 6, 12, '#2d2a2c').rect(6, 12, 3, 17, '#6a4626').rect(3, 11, 8, 4, '#3a3438');
    a.poly([[2, 11], [4 + f * 2, 3], [6, 8], [8 - f, 0], [10, 7], [12 - f * 2, 4], [12, 11]], '#ff7a10');
    a.poly([[4, 11], [7, 4 + f * 2], [10, 11]], '#ffc933').rect(6, 8, 2, 3, '#fff2a8');
    return a.outline().canvas;
  }),
  banner: () => cached('banner', () => {
    const a = new Art(22, 34);
    a.poly([[1, 1], [21, 1], [21, 24], [11, 33], [1, 24]], '#14131a');
    a.oval(11, 13, 4, 5, '#d9b25f').rect(9, 16, 4, 7, '#d9b25f');
    a.path([[9, 10], [5, 6], [3, 11], [6, 15]], '#d9b25f', 2).path([[13, 10], [17, 6], [19, 11], [16, 15]], '#d9b25f', 2);
    a.rect(9, 12, 1, 2, '#14131a').rect(12, 12, 1, 2, '#14131a');
    return a.outline('#8a7350').canvas;
  }),
};
// Oyunda kullanılan iri pikselli halleri
const SPRITES = Object.fromEntries(Object.entries(art).map(([name, build]) => [name, (v) => cached(`iri-${name}${v}`, () => pixelate(build(v)))]));

// Ev küçültülmez; doğrudan iri pikselle çizilir (22 x 26)
SPRITES.house = (v) => cached('buyuk-ev' + v, () => {
  const a = new Art(22, 26);
  const [roof, shade] = v % 2 ? ['#d3ab5c', '#a9833d'] : ['#c29a52', '#957236'];
  const wall = '#e6ddc8', wood = '#4a3220';
  a.rect(2, 11, 18, 10, wall);
  for (let y = 1; y < 12; y++) {
    const half = Math.min(11, y + 1);
    a.rect(11 - half, y, half * 2, 1, y % 3 === 0 ? shade : roof);
    if (half > 3) a.rect(14 - half, y, (half - 3) * 2, 1, wall);
  }
  a.rect(9, 0, 4, 1, shade);
  a.rect(10, 4, 2, 7, wood).rect(6, 7, 10, 1, wood);
  a.rect(2, 11, 18, 1, wood).rect(2, 12, 1, 9, wood).rect(19, 12, 1, 9, wood);
  a.rect(2, 21, 18, 5, '#8d8a83');
  for (let x = 3; x < 19; x += 4) a.rect(x, 22, 2, 1, '#a8a59d').rect(x + 1, 24, 2, 1, '#74716a');
  a.rect(8, 15, 6, 11, '#6a4428').rect(9, 14, 4, 1, '#6a4428').rect(12, 21, 1, 1, '#f2c14e');
  for (const x of [4, 15]) a.rect(x, 14, 3, 4, '#ffd978').rect(x + 1, 14, 1, 4, wood);
  return a.canvas;
});

// ---------- Yerleştirme ----------
const objects = []; // { img, x, z } - alt orta noktası (x, z)
const torches = [];
const put = (img, x, z) => objects.push({ img, x, z });

function layoutVillage() {
  // Dış halka evler (güneyde giriş boş)
  for (let i = 1; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = Math.sin(a) * 18.5, z = Math.cos(a) * 18.5;
    put(SPRITES.house(i), x, z + 1.7);
    rect(x, z, 6.4, 3.4);
  }
  for (const [x, z] of [[-9, -2], [9, -6]]) { put(SPRITES.house(1), x, z + 1.7); rect(x, z, 6.4, 3.4); }
  put(SPRITES.keep(), 0, -5); rect(0, -6.5, 4.2, 3);
  put(SPRITES.tower(), -9, 6); circle(-9, 5, 1.2);
  put(SPRITES.fountain(), 7, 2.5); circle(7, 1.2, 2.7);
  for (let i = 0; i < 110; i++) {
    const a = (i / 110) * Math.PI * 2;
    if ([0, 2.356, -2.356].some((road) => Math.cos(a - road) > Math.cos(0.12))) continue;
    const x = Math.sin(a) * 23, z = Math.cos(a) * 23;
    put(SPRITES.fence(), x, z + 0.4);
    circle(x, z, 0.65);
  }
  for (const [x, z] of [[-13, 7], [-12, 8], [12.5, 7], [13.5, 6], [-14, -3], [14, -1], [-4, -10], [5, -11]]) {
    put(SPRITES.barrel(), x, z + 0.3);
    circle(x, z, 0.45);
  }
}

function layoutForest() {
  const free = (x, z, pad) => Math.hypot(x, z) > 27 && LAIRS.every(([a, b]) => Math.hypot(x - a, z - b) > 28) && riverDistance(x, z) > pad;
  for (let i = 0; i < 90; i++) {
    const cx = between(-114, 114), cz = between(-114, 114);
    for (let j = 0; j < 5; j++) {
      const x = cx + between(-7, 7), z = cz + between(-7, 7);
      if (!free(x, z, 5.5)) continue;
      put(SPRITES.tree(Math.floor(rnd() * 3)), x, z);
      circle(x, z - 0.3, 0.5);
    }
  }
  for (let i = 0; i < 900; i++) {
    const x = between(-116, 116), z = between(-116, 116);
    if (!free(x, z, 4.5)) continue;
    if (i % 6 === 0) { put(SPRITES.rock(i % 2), x, z); circle(x, z - 0.5, 0.75); }
    else put(SPRITES.bush(), x, z);
  }
  for (let i = 2; i < riverPoints.length; i += 4) {
    const [x, z] = riverPoints[i], [bx, bz] = riverPoints[i - 2];
    const len = Math.hypot(x - bx, z - bz) || 1;
    for (const s of [-1, 1]) {
      if (rnd() < 0.45) continue;
      const off = s * between(3.8, 4.8);
      put(SPRITES.rock(Math.floor(rnd() * 2)), x + ((z - bz) / len) * off, z - ((x - bx) / len) * off);
    }
  }
}

// Köye bakan taraf giriş olarak açık
function around(x, z, count, radius, fn) {
  const door = Math.atan2(-x, -z);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    if (Math.cos(a - door) > Math.cos(0.5)) continue;
    fn(x + Math.sin(a) * radius, z + Math.cos(a) * radius, i, Math.cos(a) > 0.35);
  }
}

function layoutLairs() {
  around(92, -92, 46, 21, (x, z, i, near) => { put(SPRITES.mesa(near ? 0 : 1 + (i % 2)), x, z + 1); circle(x, z, 1.6); });
  put(SPRITES.gate(), 105, -105); rect(105, -106, 8, 2);
  around(-92, -92, 36, 21, (x, z, i, near) => { put(SPRITES.arch(near ? 0 : i % 7 === 3 ? 1 : 2), x, z + 0.8); circle(x, z, 1.9); });
  around(-92, 92, 46, 21, (x, z, i, near) => { put(SPRITES.crystalRock(i % 4 === 1 ? 1 : 0), x, z + 1.2); circle(x, z, 1.6); });
  for (const [x, z] of [[-108, 88], [-103, 80], [-78, 104], [-92, 111]]) { put(SPRITES.scaffold(), x, z + 1); rect(x, z, 4.2, 1.6); }
}

function layoutDungeon() {
  const { x, z } = DUNGEON;
  for (const p of [-21, -7, 7, 21]) {
    torches.push({ x: x + p, z: z - 28 });
    for (const s of [-1, 1]) torches.push({ x: x + s * 28.6, z: z + p + 2 });
  }
  for (const p of [-14, 14]) put(SPRITES.banner(), x + p, z - 28);
}

// ---------- Zemin ----------
function paintWorld() {
  const size = 2400, half = 120;
  const a = new Art(size, size), c = a.c;
  const X = (x) => (x + half) * PX;
  const noise = random(31);
  const speckle = (cx, cz, r, colors, n) => {
    for (let i = 0; i < n; i++) {
      const t = noise() * 6.283, d = Math.sqrt(noise()) * r;
      a.rect(X(cx + Math.cos(t) * d), X(cz + Math.sin(t) * d), 2, 2, colors[Math.floor(noise() * colors.length)]);
    }
  };
  const disc = (cx, cz, r, color) => a.oval(X(cx), X(cz), r * PX, r * PX, color);
  a.rect(0, 0, size, size, '#659040');
  for (let i = 0; i < 260; i++) a.oval(noise() * size, noise() * size, 20 + noise() * 60, 15 + noise() * 40, noise() > 0.5 ? '#5f893b' : '#6c9845');
  for (let i = 0; i < 26000; i++) {
    const x = noise() * size, y = noise() * size;
    a.rect(x, y, 1, 3, noise() > 0.5 ? '#79a84c' : '#527a33');
    if (i % 60 === 0) a.rect(x, y, 2, 2, ['#fff2a8', '#ffffff', '#f7a8c0'][i % 3]);
  }
  // Nehir
  for (const [width, color] of [[4.4, '#6a6650'], [3.7, '#3d86a6'], [2.6, '#2f6f92']]) for (const [x, z] of riverPoints) disc(x, z, width, color);
  for (let i = 0; i < riverPoints.length; i += 3) a.rect(X(riverPoints[i][0] + noise() * 4 - 2), X(riverPoints[i][1] + noise() * 4 - 2), 5 + noise() * 8, 1, '#cdeefa');
  // Köy
  disc(0, 0, 23, '#6f8c43');
  c.strokeStyle = '#c6b594';
  c.lineWidth = 3 * PX;
  c.beginPath(); c.arc(X(0), X(0), 12.5 * PX, 0, 7); c.stroke();
  disc(0, 3, 5, '#c6b594');
  for (const r of [0, 2.356, -2.356]) for (let d = 11; d < 25; d += 0.5) disc(Math.sin(r) * d, Math.cos(r) * d, 1.3, '#c6b594');
  speckle(0, 3, 5, ['#b3a283', '#d6c7a8'], 400);
  for (let i = 0; i < 1400; i++) {
    const t = noise() * 6.283, d = 11.2 + noise() * 2.6;
    a.rect(X(Math.cos(t) * d), X(Math.sin(t) * d), 3, 2, noise() > 0.5 ? '#b3a283' : '#d6c7a8');
  }
  // Ejderha: kanyon
  disc(92, -92, 24, '#b97a52'); disc(92, -92, 14, '#d9a478'); speckle(92, -92, 24, ['#a5663f', '#e3b58c', '#8f523a'], 2600);
  c.strokeStyle = '#7d5b45';
  c.lineWidth = 3;
  for (const r of [13, 40, 67]) {
    c.beginPath();
    c.moveTo(X(92), X(-92) - r); c.lineTo(X(92) + r, X(-92)); c.lineTo(X(92), X(-92) + r); c.lineTo(X(92) - r, X(-92));
    c.closePath(); c.stroke();
  }
  a.rect(X(83), X(-92), 180, 3, '#7d5b45').rect(X(92), X(-101), 3, 180, '#7d5b45');
  // Dağ Devi: yıkık arena
  disc(-92, -92, 24, '#4d5430'); disc(-92, -92, 11, '#7a5b46'); speckle(-92, -92, 24, ['#3d4426', '#66703c', '#5c4a30'], 2600);
  // Karanlık Lord: kristal madeni
  disc(-92, 92, 24, '#56516c'); disc(-92, 92, 17, '#b58865'); speckle(-92, 92, 17, ['#a37653', '#c99c78'], 1800); speckle(-92, 92, 24, ['#d24bff', '#6b6684'], 160);
  return a.canvas;
}

function paintDungeon() {
  const size = 640, a = new Art(size, size), noise = random(99);
  const tones = ['#4b4742', '#534e49', '#433f3b', '#4f4a45'];
  const blocks = (x0, y0, w, h, bw, bh) => {
    a.rect(x0, y0, w, h, '#201e1d');
    for (let y = y0, row = 0; y < y0 + h; y += bh, row++) {
      let x = x0 - (row % 2) * (bw / 2);
      while (x < x0 + w) {
        const len = bw * (0.7 + noise() * 0.8);
        const left = Math.max(x0, x), right = Math.min(x0 + w, x + len);
        if (right - left > 2) {
          a.rect(left, y, right - left - 1, bh - 1, tones[Math.floor(noise() * 4)]);
          a.rect(left, y, right - left - 1, 1, '#6a645d');
        }
        x += len;
      }
    }
  };
  // 640 piksel = 64 birim; merkez (320, 320)
  a.rect(0, 0, size, size, '#14101c');
  for (let y = 30; y < 610; y += 20) for (let x = 30; x < 610; x += 20) {
    a.rect(x, y, 19, 19, ['#35312e', '#39342f', '#312d2b'][Math.floor(noise() * 3)]);
    if (noise() > 0.8) a.path([[x + 3, y + noise() * 16], [x + 9, y + 8], [x + 16, y + noise() * 16]], '#242120');
  }
  blocks(20, 0, 600, 46, 18, 9);
  blocks(10, 20, 26, 600, 14, 10);
  blocks(604, 20, 26, 600, 14, 10);
  blocks(20, 598, 600, 18, 18, 9);
  for (let x = 24; x < 610; x += 30) a.rect(x, 0, 14, 8, '#6a645d').rect(x, 598, 14, 5, '#6a645d');
  // Kemerli kapı
  a.rect(10, 300, 28, 50, '#050405').oval(24, 300, 14, 14, '#050405');
  return a.canvas;
}

function buildWorld() {
  layoutVillage();
  layoutForest();
  layoutLairs();
  layoutDungeon();
  objects.sort((a, b) => a.z - b.z);
  return { ground: pixelate(paintWorld()), groundOrigin: -120, dungeon: pixelate(paintDungeon()) };
}

return { PX, DUNGEON, resolve, waterDepth, SPRITES, objects, torches, buildWorld };
})();
OYUN.animasyon = (() => {
// Yaratık animasyonları: tek resmi parçalara bölüp oynatır (yürüme, vurma, nefes, hasar)

// Saldırı süresi (sn). İlk kısmı gerilme, sonrası atılma.
const ATTACK = 0.3;
const attackPhase = (t) => (t <= 0 ? 0 : t > 0.2 ? 1 : t > 0.08 ? 2 : 3);

const whites = new WeakMap();
// Hasar alınca yanıp sönen bembeyaz kopya
function white(img) {
  let out = whites.get(img);
  if (!out) {
    out = document.createElement('canvas');
    out.width = img.width;
    out.height = img.height;
    const c = out.getContext('2d');
    c.drawImage(img, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = '#fff';
    c.fillRect(0, 0, img.width, img.height);
    whites.set(img, out);
  }
  return out;
}

// x, y: ayak noktası. a: oyundaki canlı (walk, attack, hit, flip). sink: su altında kalan piksel
function drawMonster(g, img, kind, a, time, x, y, sink) {
  const w = img.width, h = img.height, id = a.data.id;
  const walking = a.walk > 0;
  const phase = attackPhase(a.attack);
  const beat = Math.floor(time * 8 + id) % 4;
  const breath = Math.floor(time * 2 + id * 0.7) % 2;
  const big = h > 20 ? 2 : 1;

  let dx = 0, dy = 0, wide = 1, tall = 1;
  // Vururken önce geri çekilir, sonra hedefe atılır
  if (phase) {
    const reach = (a.ranged ? [0, -1.5, 0.5, 0] : [0, -1.5, 3, 1])[phase] * big;
    dx += Math.sin(a.data.ry) * reach;
    dy += Math.cos(a.data.ry) * reach;
    wide = [1, 1.15, 0.88, 1][phase];
    tall = [1, 0.85, 1.14, 1][phase];
  }

  if (kind === 'kolay') {
    // Balçık zıplayarak yürür, dururken yayılıp toplanır
    if (walking) {
      const jump = Math.abs(Math.sin(time * 9 + id));
      dy -= jump * 3;
      wide *= 1.2 - jump * 0.35;
      tall *= 0.8 + jump * 0.4;
    } else if (!phase) {
      wide *= breath ? 1.12 : 1;
      tall *= breath ? 0.86 : 1;
    }
  } else if (kind === 'lord') {
    dy += Math.round(Math.sin(time * 2.5 + id) * 2) - 3;
    if (walking) dx += Math.sin(time * 6) * 1.5;
  } else if (kind === 'ejderha') {
    dy += Math.round(Math.sin(time * 3) * 2) - 2;
  }

  const picture = a.hit > 0.06 ? white(img) : img;
  g.save();
  if (sink) {
    g.beginPath();
    g.rect(x - w * 2, y - h * 3, w * 4, h * 3 + 1);
    g.clip();
  }
  g.translate(x + dx, y + 1 + dy + sink);
  g.scale((a.flip ? -1 : 1) * wide, tall);

  const legged = kind !== 'kolay' && kind !== 'lord' && kind !== 'ejderha';
  const left = -Math.round(w / 2);
  if (!legged) {
    g.drawImage(picture, left, -h);
  } else {
    // Alt kısım iki bacak olarak ayrı oynar; üst kısım onların üstüne çizilir
    const legs = Math.max(2, Math.round(h * 0.28)), half = Math.floor(w / 2), top = h - legs;
    const stride = walking ? beat : -1;
    const liftL = stride === 0 ? big : 0, liftR = stride === 2 ? big : 0;
    const dip = walking ? (stride % 2 ? 0 : 1) : breath;
    g.drawImage(picture, 0, top, half, legs, left, -legs - liftL, half, legs);
    g.drawImage(picture, half, top, w - half, legs, left + half, -legs - liftR, w - half, legs);
    g.drawImage(picture, 0, 0, w, top, left, -h + dip, w, top);
  }
  g.restore();

  // Pençe izi
  if (!a.ranged && (phase === 2 || phase === 3)) {
    const reach = w * 0.45 + 2;
    const cx = x + Math.sin(a.data.ry) * reach, cy = y - h * 0.35 + Math.cos(a.data.ry) * reach * 0.6;
    g.fillStyle = phase === 2 ? '#fff' : '#ffb0a0';
    for (let line = -1; line <= 1; line++) {
      for (let i = -2; i <= 2; i++) g.fillRect(Math.round(cx + line * 2 * big - i * big * 0.7), Math.round(cy + i * big), big, big);
    }
  }
}

return { ATTACK, attackPhase, drawMonster };
})();
OYUN.patron = (() => {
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
function drawThrow(g, e, from, to, P, snap) {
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

return { drawThrow };
})();
