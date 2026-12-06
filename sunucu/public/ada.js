// Deniz, iskeleler, turuncu ada, gemiler ve adanın 6 patronu
import { Art, cached } from './pixel.js';

export const SEA_START = 114; // anakaranın kıyısı
// Adalar (sunucudakiyle aynı olmalı). İlki turuncu ada; diğerleri sonradan eklendi.
export const ISLANDS = [
  { x: 300, z: 0, r: 52, theme: 'orange', name: 'Turuncu Ada' },
  { x: 260, z: -230, r: 44, theme: 'ice', name: 'Buz Adası' },
  { x: 320, z: 225, r: 44, theme: 'volcano', name: 'Volkan Adası' },
  { x: 190, z: 140, r: 38, theme: 'jungle', name: 'Zümrüt Adası' },
];
export const ISLAND = ISLANDS[0];
// foot: iskelede durulan yer, boat: geminin yanaştığı yer (sunucudakiyle aynı olmalı)
// isl: dock hangi adada (-1 anakara)
export const DOCKS = [
  { name: 'LİMAN', foot: { x: 119, z: -10 }, boat: { x: 128, z: -10 }, from: 108, to: 123, isl: -1 },
  { name: 'ADA İSKELESİ', foot: { x: 242, z: 0 }, boat: { x: 233, z: 0 }, from: 238, to: 251, isl: 0 },
  ...ISLANDS.slice(1).map((s, i) => ({ name: s.name.toLocaleUpperCase('tr'), foot: { x: s.x - s.r + 5, z: s.z }, boat: { x: s.x - s.r - 7, z: s.z }, isl: i + 1, nopier: true })),
];
export const SHIPS = [
  { id: 'sandal', name: 'Sandal', price: 100, speed: 11 },
  { id: 'yelkenli', name: 'Yelkenli', price: 400, speed: 15 },
  { id: 'kalyon', name: 'Kalyon', price: 1200, speed: 20 },
];
export const shipById = (id) => SHIPS.find((s) => s.id === id) || SHIPS[0];

// Yürürken karadan / iskeleden, yelken açmışken denizden çıkılamaz
// isl: yürürken hangi adada (-1 anakara)
export function terrain(x, z, sailing, isl = -1) {
  if (sailing) {
    x = Math.max(SEA_START + 3, Math.min(440, x));
    z = Math.max(-330, Math.min(330, z));
    for (const dock of DOCKS) {
      if (dock.nopier) continue;
      // İskelenin içinden geçilmez
      const mid = (dock.from + dock.to) / 2, half = (dock.to - dock.from) / 2 + 2;
      if (Math.abs(x - mid) < half && Math.abs(z - dock.foot.z) < 3.5) z = dock.foot.z + (z < dock.foot.z ? -3.5 : 3.5);
    }
    for (const s of ISLANDS) {
      const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz) || 1;
      if (d < s.r + 3) return { x: s.x + (dx / d) * (s.r + 3), z: s.z + (dz / d) * (s.r + 3) };
    }
    return { x, z };
  }
  if (isl < 0) {
    const dock = DOCKS[0];
    const onPier = x >= dock.from && x <= dock.to && Math.abs(z - dock.foot.z) < 2.4;
    if (onPier) return { x, z: Math.max(dock.foot.z - 1.5, Math.min(dock.foot.z + 1.5, z)) };
    return { x: Math.min(SEA_START - 1, x), z };
  }
  const s = ISLANDS[isl], dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz) || 1;
  if (isl === 0) {
    const dock = DOCKS[1];
    const onPier = x >= dock.from && x <= dock.to && Math.abs(z - dock.foot.z) < 2.4;
    if (onPier) return { x, z: Math.max(dock.foot.z - 1.5, Math.min(dock.foot.z + 1.5, z)) };
  }
  return d > s.r - 1.5 ? { x: s.x + (dx / d) * (s.r - 1.5), z: s.z + (dz / d) * (s.r - 1.5) } : { x, z };
}

// ---------- Ada zemini (1 birim = 10 piksel, sonra küçültülür) ----------
export function paintIsland(noise) {
  const size = 1200, c = size / 2, a = new Art(size, size);
  const edge = (r, color) => {
    const points = [];
    for (let i = 0; i < 90; i++) {
      const t = (i / 90) * Math.PI * 2, k = r + Math.sin(t * 7) * 6 + Math.sin(t * 13 + 2) * 4;
      points.push([c + Math.cos(t) * k, c + Math.sin(t) * k]);
    }
    a.poly(points, color);
  };
  edge(552, '#5fb0c4'); // sığlık
  edge(535, '#e8c77e'); // kumsal
  edge(492, '#d9822b'); // turuncu çimen
  const speckle = (cx, cy, r, colors, n, w = 2, h = 2) => {
    for (let i = 0; i < n; i++) {
      const t = noise() * 6.283, d = Math.sqrt(noise()) * r;
      a.rect(cx + Math.cos(t) * d, cy + Math.sin(t) * d, w, h, colors[Math.floor(noise() * colors.length)]);
    }
  };
  for (let i = 0; i < 120; i++) {
    const t = noise() * 6.283, d = Math.sqrt(noise()) * 440;
    a.oval(c + Math.cos(t) * d, c + Math.sin(t) * d, 18 + noise() * 36, 12 + noise() * 26, noise() > 0.5 ? '#cf7624' : '#e29034');
  }
  speckle(c, c, 480, ['#f0a548', '#b8631c', '#c9701f'], 9000, 2, 5);
  speckle(c, c, 480, ['#ffe27a', '#fff3d0', '#c2401c'], 350, 3, 3);
  speckle(c, c, 530, ['#d9b66c', '#f3d894'], 600);
  // İskeleden içeri giden patika
  for (let x = 70; x < 600; x += 6) a.oval(x, c + Math.sin(x / 60) * 12, 18, 14, '#f0d08a');
  a.oval(c, c, 80, 60, '#f0d08a');
  return a.canvas;
}

export const pier = (length) => cached('iskele' + length, () => {
  const a = new Art(length, 14);
  a.rect(0, 1, length, 10, '#8a5f38').rect(0, 1, length, 1, '#b58656').rect(0, 11, length, 1, '#4a3220');
  for (let x = 3; x < length; x += 4) a.rect(x, 2, 1, 9, '#6a4527');
  for (let x = 2; x < length; x += 14) a.rect(x, 0, 3, 3, '#4a3220').rect(x, 10, 3, 4, '#4a3220');
  return a.canvas;
});

export const sign = () => cached('tabela', () => {
  const a = new Art(15, 15);
  a.rect(6, 6, 2, 9, '#5e432a').rect(1, 1, 11, 7, '#9a7043').rect(12, 3, 2, 3, '#9a7043').rect(14, 4, 1, 1, '#9a7043');
  a.rect(3, 4, 7, 1, '#3d2614').rect(8, 3, 1, 3, '#3d2614');
  return a.canvas;
});

export const palm = (v) => cached('palmiye' + v, () => {
  const a = new Art(19, 24), lean = v ? 2 : -2;
  a.path([[9, 23], [9 + lean / 2, 15], [9 + lean, 7]], '#7a5230', 3, 2);
  const top = 9 + lean;
  for (const [x, y] of [[-8, 4], [-7, -2], [0, -5], [7, -2], [8, 4]]) {
    a.path([[top, 7], [top + x * 0.5, 6 + y * 0.7], [top + x, 7 + y]], '#e8641e', 3, 1);
    a.path([[top, 6], [top + x * 0.5, 5 + y * 0.7]], '#ff9a3c', 1);
  }
  a.rect(top - 2, 8, 2, 2, '#5a3a20').rect(top + 1, 8, 2, 2, '#5a3a20');
  return a.canvas;
});

// ---------- Gemiler: yelken arkada, gövde önde çizilir (kahraman ikisinin arasında) ----------
// deck: kahramanın ayağının su çizgisinden yüksekliği
export const SHIP_DECK = { sandal: 3, yelkenli: 6, kalyon: 9 };
export const shipSail = (id, frame) => cached(`yelken-${id}${frame}`, () => {
  const a = new Art(44, 42), puff = frame ? 1 : 0;
  if (id === 'sandal') {
    a.rect(32, 26, 1, 12, '#5e432a').poly([[33, 27], [39 + puff, 31], [33, 33]], '#f2ead8');
  } else if (id === 'yelkenli') {
    a.rect(21, 6, 2, 32, '#5e432a');
    a.poly([[23, 8], [34 + puff, 16], [37 + puff, 28], [23, 30]], '#f6efdd').poly([[23, 22], [37 + puff, 28], [23, 30]], '#dcd2ba');
    a.poly([[20, 10], [10 - puff, 28], [20, 28]], '#e8dfc8');
    a.poly([[23, 3], [31, 5 + puff], [23, 8]], '#e63946');
  } else {
    for (const [x, top, w] of [[13, 8, 7], [29, 4, 9]]) {
      a.rect(x, top, 2, 38 - top, '#4a3220');
      for (const [y, h] of [[top + 3, 9], [top + 14, 10]]) {
        a.poly([[x - w, y], [x + w + 2, y], [x + w + 3 + puff, y + h - 2], [x - w + 1 + puff, y + h]], '#f6efdd');
        a.rect(x - w + 2 + puff, y + h - 3, w * 2 - 1, 2, '#c8313c');
      }
      a.poly([[x + 2, top - 3], [x + 8, top - 1 + puff], [x + 2, top + 1]], '#241f2e');
    }
  }
  return a.canvas;
});
export const shipHull = (id) => cached('govde-' + id, () => {
  const a = new Art(44, 42);
  if (id === 'sandal') {
    a.poly([[11, 34], [34, 34], [30, 41], [15, 41]], '#8a5a34').rect(11, 34, 23, 1, '#c99058').rect(15, 38, 16, 1, '#5e3a20');
    a.path([[19, 36], [13, 42]], '#6a4527', 1).rect(11, 40, 3, 2, '#c99058');
  } else if (id === 'yelkenli') {
    a.poly([[5, 31], [39, 31], [42, 29], [36, 41], [11, 41]], '#7a4c2a').rect(5, 31, 34, 1, '#c99058');
    a.rect(9, 35, 30, 1, '#f2c14e').rect(11, 38, 25, 1, '#4a2c18');
  } else {
    a.poly([[1, 25], [10, 25], [10, 29], [40, 29], [43, 26], [38, 41], [7, 41]], '#5e3820');
    a.rect(1, 25, 9, 1, '#f2c14e').rect(10, 29, 31, 1, '#f2c14e').rect(5, 36, 35, 1, '#c99058').rect(2, 27, 3, 3, '#ffd978');
    for (let x = 12; x < 36; x += 7) a.rect(x, 32, 3, 3, '#1c1410').rect(x + 1, 33, 1, 1, '#8a8a92');
  }
  return a.canvas;
});

// ---------- Adanın patronları (her biri iki kare) ----------
const eyes = (a, x1, x2, y, color) => { for (const x of [x1, x2]) a.oval(x, y, 3, 3, color).rect(x - 1, y - 1, 2, 3, '#160a08'); };

function crab(f) {
  const a = new Art(110, 78), s = f ? 3 : 0;
  const shell = '#c8332a', light = '#ee5b3e', dark = '#8a1c1c', belly = '#f2b18a';
  for (const d of [-1, 1]) {
    const X = (x) => 55 + d * x;
    for (let i = 0; i < 3; i++) a.path([[X(24), 50 + i * 4], [X(38 + i * 3), 52 + i * 6 - s], [X(40 + i * 5), 70 + i * 3 - s * (i % 2)]], dark, 6, 2);
    a.path([[X(22), 42], [X(38), 36 - s], [X(40), 24 - s]], shell, 9, 7);
    a.oval(X(40), 17 - s, 13, 12, light).oval(X(40), 20 - s, 11, 8, shell);
    a.poly([[X(36), 10 - s], [X(40), 1], [X(46), 8 - s]], light).poly([[X(33), 14 - s], [X(29), 3 + s], [X(37), 9 - s]], shell);
    a.path([[X(9), 32], [X(13), 18]], dark, 4);
  }
  a.oval(55, 48, 30, 21, shell).oval(55, 42, 24, 12, light).oval(55, 60, 22, 8, belly);
  for (const [x, y] of [[40, 40], [68, 38], [52, 34], [74, 50], [36, 52]]) a.oval(x, y, 2.5, 2, dark);
  eyes(a, 42, 68, 17, '#fff4d0');
  a.rect(46, 56, 18, 3, dark);
  for (let x = 47; x < 64; x += 4) a.rect(x, 56, 2, 4, '#fff4d0');
  return a;
}
function pirate(f) {
  const a = new Art(84, 100), s = f ? 2 : 0;
  const skin = '#8fd8b8', coat = '#243a5e', coat2 = '#34548a', gold = '#f2c14e', black = '#14131a';
  for (const d of [-1, 1]) a.rect(42 + d * 10 - 5, 74, 10, 20, '#1c2438').rect(42 + d * 10 - 7, 90, 14, 8, black);
  a.poly([[24, 38], [60, 38], [68 + s, 82], [52, 74], [42, 82], [32, 74], [16 - s, 82]], coat);
  a.rect(36, 40, 12, 28, '#b8313c').rect(24, 64, 36, 5, black).rect(38, 63, 8, 7, gold);
  for (let y = 44; y < 62; y += 6) a.rect(32, y, 2, 2, gold).rect(50, y, 2, 2, gold);
  a.path([[26, 42], [14, 54], [12, 66 + s]], coat2, 9, 7).path([[58, 42], [70, 50], [72, 40 - s]], coat2, 9, 7);
  a.path([[72, 38 - s], [74, 10 - s], [80, 4 - s]], '#d8dce6', 5, 1).rect(67, 38 - s, 12, 3, gold);
  a.path([[12, 68 + s], [8, 74 + s], [12, 80 + s], [17, 76 + s]], '#c9ccd6', 3);
  a.oval(42, 28, 13, 13, skin).poly([[30, 30], [54, 30], [50, 50], [42, 56], [34, 50]], '#e8e8e0');
  a.rect(33, 24, 7, 6, black).path([[28, 20], [56, 30]], black, 1).rect(46, 24, 5, 4, '#ff3b3b');
  a.poly([[18, 18], [42, 0], [66, 18]], black).rect(16, 16, 52, 4, black).rect(18, 15, 48, 1, gold);
  a.oval(42, 10, 4, 4, '#f4f0e0').rect(40, 9, 1, 2, black).rect(43, 9, 1, 2, black);
  a.rect(37, 38, 10, 2, black);
  return a;
}
function spider(f) {
  const a = new Art(112, 80), s = f ? 4 : 0;
  const body = '#2a1a2e', hair = '#4a2e52', toxic = '#9dff3c', mark = '#e8641e';
  for (const d of [-1, 1]) {
    const X = (x) => 56 + d * x;
    for (let i = 0; i < 4; i++) {
      const lift = (i % 2 ? s : -s) + s / 2;
      a.path([[X(14), 40 + i * 4], [X(30 + i * 7), 12 + i * 11 - lift], [X(40 + i * 5), 52 + i * 8 - lift / 2]], hair, 6, 2);
    }
  }
  a.oval(56, 32, 22, 21, body).oval(56, 28, 17, 14, hair);
  a.poly([[48, 20], [64, 20], [56, 31]], mark).poly([[48, 44], [64, 44], [56, 33]], mark);
  a.oval(56, 56, 17, 13, body);
  for (const [x, y, r] of [[49, 54, 4], [63, 54, 4], [45, 49, 2], [67, 49, 2], [53, 48, 2], [59, 48, 2]]) a.oval(x, y, r, r, toxic).rect(x - 1, y - 1, 1, 2, '#0c1404');
  for (const d of [-1, 1]) a.path([[56 + d * 6, 64], [56 + d * 10, 72], [56 + d * 4, 78 - s / 2]], '#e8e0d0', 4, 1);
  a.rect(55, 70 + s, 2, 5, toxic);
  return a;
}
function frost(f) {
  const a = new Art(96, 100), s = f ? 2 : 0;
  const ice = '#7fd4f2', light = '#d8f6ff', deep = '#3a86b8', dark = '#1d4a72';
  for (const d of [-1, 1]) {
    const X = (x) => 48 + d * x;
    a.rect(X(13) - 8, 70, 16, 24, deep).rect(X(13) - 10, 90, 20, 8, dark).rect(X(13) - 6, 72, 4, 18, ice);
    a.path([[X(20), 36], [X(34), 50 + s], [X(36), 68 + s]], deep, 12, 10);
    a.oval(X(36), 74 + s, 10, 10, ice).oval(X(34), 71 + s, 4, 4, light);
    for (const [x, y, h] of [[24, 30, 24], [34, 38, 18], [15, 22, 18]]) a.poly([[X(x - 6), y], [X(x + 4), y - h], [X(x + 7), y + 2]], light).poly([[X(x), y], [X(x + 4), y - h], [X(x + 7), y + 2]], ice);
  }
  a.poly([[22, 32], [74, 32], [64, 74], [32, 74]], ice).poly([[28, 36], [48, 36], [40, 66], [34, 66]], light);
  a.path([[48, 34], [56, 48], [46, 56], [54, 72]], dark, 2);
  a.oval(48, 24, 14, 14, deep).poly([[36, 18], [60, 18], [56, 36], [40, 36]], ice);
  for (const x of [38, 54]) a.poly([[x - 4, 14], [x + 2, 0], [x + 5, 14]], light);
  a.rect(39, 22, 6, 4, '#ffffff').rect(51, 22, 6, 4, '#ffffff').rect(41, 23, 2, 2, dark).rect(53, 23, 2, 2, dark);
  a.rect(40, 31, 16, 3, dark);
  for (let x = 42; x < 55; x += 4) a.rect(x, 31, 2, 4, light);
  return a;
}
function phoenix(f) {
  const a = new Art(120, 96), up = f ? 14 : 0;
  const red = '#d9261c', orange = '#ff7a10', yellow = '#ffc933', white = '#fff2a8';
  for (const d of [-1, 1]) {
    const X = (x) => 60 + d * x;
    a.poly([[X(8), 40], [X(28), 18 - up / 2], [X(58), 4 + up], [X(52), 30 + up], [X(58), 40 + up], [X(42), 40 + up / 2], [X(44), 54], [X(28), 50], [X(10), 56]], red);
    a.poly([[X(10), 42], [X(28), 24 - up / 2], [X(50), 14 + up], [X(40), 34 + up / 2], [X(30), 42], [X(12), 52]], orange);
    a.poly([[X(12), 44], [X(26), 32 - up / 3], [X(38), 24 + up / 2], [X(24), 42]], yellow);
  }
  for (const [x, y] of [[-14, 90], [0, 96], [14, 90]]) a.path([[60, 58], [60 + x / 2, 76], [60 + x + (f ? 4 : -4), y]], red, 9, 2).path([[60, 58], [60 + x / 2, 74]], yellow, 3);
  a.oval(60, 48, 15, 19, orange).oval(60, 52, 9, 12, yellow).oval(60, 54, 4, 6, white);
  a.oval(60, 26, 11, 11, orange);
  for (const [x, y] of [[-8, 6], [0, 0], [8, 6]]) a.poly([[56 + x / 2, 18], [60 + x, y], [64 + x / 2, 18]], x ? red : yellow);
  eyes(a, 55, 65, 24, white);
  a.poly([[55, 29], [65, 29], [60, 41]], '#8a5a10').poly([[57, 29], [63, 29], [60, 36]], yellow);
  return a;
}
function kraken(f) {
  const a = new Art(124, 108), s = f ? 5 : 0;
  const skin = '#6a2a8a', light = '#9248b8', dark = '#42165a', sucker = '#f2a8d8';
  for (const d of [-1, 1]) {
    const X = (x) => 62 + d * x;
    for (let i = 0; i < 4; i++) {
      const wave = (i % 2 ? s : -s);
      const points = [[X(10 + i * 5), 66], [X(22 + i * 9), 78 + i * 3 + wave], [X(30 + i * 9), 100 - i * 4], [X(44 + i * 5), 94 - i * 9 + wave]];
      a.path(points, i % 2 ? skin : dark, 12, 3);
      for (let k = 0; k < 3; k++) a.rect(points[k][0], points[k][1] + 2, 3, 3, sucker);
    }
  }
  a.oval(62, 38, 32, 37, skin).oval(56, 28, 22, 22, light).oval(62, 66, 26, 13, skin);
  for (const [x, y, r] of [[78, 20, 4], [70, 10, 3], [40, 24, 3], [84, 36, 3], [52, 12, 2]]) a.oval(x, y, r, r, dark);
  // Taç
  a.poly([[44, 6], [48, 0], [55, 5], [62, 0], [69, 5], [76, 0], [80, 6], [78, 11], [46, 11]], '#f2c14e');
  for (const d of [-1, 1]) {
    a.oval(62 + d * 14, 52, 9, 9, '#fff2a8').rect(62 + d * 14 - 2, 46, 4, 13, '#14061c');
    a.path([[62 + d * 4, 40], [62 + d * 24, 36]], dark, 4);
  }
  a.oval(62, 70, 8, 5, '#14061c').rect(58, 66, 2, 4, '#fff').rect(64, 66, 2, 4, '#fff');
  return a;
}
export const ISLAND_MONSTERS = { yengec: crab, korsan: pirate, orumcek: spider, buzdevi: frost, anka: phoenix, ahtapot: kraken };
