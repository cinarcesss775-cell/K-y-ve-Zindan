// Büyük dünya: 10 köy, maden, roket, uzay, uzaylılar (server.js ile aynı sayılar kullanılır)
import { Art, cached, pixelate, random } from './pixel.js';
import { heroSprite } from './kahraman.js';

export const WX = -330, WZ = 330, XMAX = 124; // anakaranın sınırları
export const VR = 26; // köy yarıçapı
// lv: köyün zorluğu (1 kolay ... 10 çok zor)
export const VILLAGES = [
  { id: 0, name: 'Çamlık', x: -170, z: -20, lv: 1 },
  { id: 1, name: 'Taşpınar', x: -130, z: 150, lv: 2 },
  { id: 2, name: 'Kavaklı', x: -20, z: 185, lv: 3 },
  { id: 3, name: 'Değirmen', x: 75, z: 190, lv: 4 },
  { id: 4, name: 'Sazlık', x: -255, z: 95, lv: 5 },
  { id: 5, name: 'Kayalık', x: -250, z: -130, lv: 6 },
  { id: 6, name: 'Dumanlı', x: -120, z: -205, lv: 7 },
  { id: 7, name: 'Yalçın', x: 5, z: -215, lv: 8 },
  { id: 8, name: 'Gölgeli', x: -225, z: 250, lv: 9 },
  { id: 9, name: 'Kuzeykale', x: -20, z: -290, lv: 10 },
];
export const FOUND_COST = 5000, SBASE_COST = 8000;
export const HOME_COST = { 2: 1500, 3: 3000, 4: 6000, 5: 10000 };
export const ARMY = {
  savasci: { name: 'Savaşçı', price: 150 },
  okcu: { name: 'Okçu', price: 200 },
  buyucu: { name: 'Büyücü', price: 300 },
};
export const armyCap = (hl) => 3 + 3 * hl;
// Maden: dünyanın sağ üst köşesi; içi ayrı bir yer
export const MINE_IN = { x: 98, z: -318 };
export const MINE = { x: 900, z: 0, hw: 19, hd: 13, rocket: { x: 900, z: -3 }, exit: { x: 900, z: 10.5 } };
export const SPACE = { x: 1500, z: 0, r: 140, pad: 18 };
export const ROCKETS = {
  maden: { name: 'Maden Roketi (eski)', price: 0, speed: 0, wait: 3 },
  tasiyici: { name: 'Taşıyıcı Roket', price: 800, speed: 2, wait: 2.5 },
  ay: { name: 'Ay Roketi', price: 2500, speed: 4, wait: 1.8 },
  yildiz: { name: 'Yıldız Roketi', price: 6000, speed: 7, wait: 1 },
};
export const SUITS = [
  { id: 'astro0', name: 'Standart Astronot', price: 0, armor: 0.15, main: '#e8ecf4', trim: '#ff7a1a' },
  { id: 'astro1', name: 'Mavi Astronot', price: 800, armor: 0.3, main: '#8fc3ff', trim: '#ffffff' },
  { id: 'astro2', name: 'Gümüş Astronot', price: 2000, armor: 0.45, main: '#c3c9d8', trim: '#6af0ff' },
  { id: 'astro3', name: 'Altın Astronot', price: 5000, armor: 0.6, main: '#f4c430', trim: '#ffffff' },
  { id: 'astro4', name: 'Kozmik Astronot', price: 10000, armor: 0.75, main: '#4b2a8a', trim: '#ff5ad6' },
];
export const suitById = (id) => SUITS.find((s) => s.id === id) || SUITS[0];
export const DUNGEON_BOSSES = ['Zindan Efendisi', 'Ejder Efendisi', 'Dev Efendi', 'Buz Efendisi', 'Derin Efendisi'];
export const DOOR = { x: 600, z: -26.5 };
// Yeni patron yerleri (sunucudakiyle aynı): yalnızca çizimdeki süs için
export const FAR_BOSSES = [
  { x: -290, z: -290 }, { x: -295, z: 295 }, { x: 60, z: 300 }, { x: -305, z: 0 }, { x: -150, z: -310 },
];
export const ISLAND_LAIRS = [[275, -255], [290, -205], [345, 247], [298, 203], [212, 160], [172, 118]];
// Haritada gösterilen patron yerleri (eski üç patron + uzak köşeler)
export const MAP_BOSSES = [[92, -92], [-92, -92], [-92, 92], ...FAR_BOSSES.map((b) => [b.x, b.z])];

// ---------- Uzaylılar (her biri iki kare) ----------
function alien1(f) {
  const a = new Art(40, 44), s = f ? 1 : 0;
  const skin = '#7ee06a', dark = '#3f9a3a', light = '#b8ff9a';
  a.rect(14 - s, 34, 4, 7, dark).rect(22 + s, 34, 4, 7, dark).rect(11 - s, 40, 8, 3, skin).rect(21 + s, 40, 8, 3, skin);
  a.oval(20, 30, 8, 8, skin).oval(20, 31, 5, 5, light);
  a.path([[13, 28], [7, 34], [7 - s, 38]], skin, 3).path([[27, 28], [33, 34], [33 + s, 38]], skin, 3);
  a.oval(20, 15, 13, 12, skin).oval(17, 10, 6, 4, light);
  a.poly([[9, 12], [17, 15], [15, 21], [10, 17]], '#0c1a0c').poly([[31, 12], [23, 15], [25, 21], [30, 17]], '#0c1a0c');
  a.rect(12, 14, 2, 2, '#ffffff').rect(27, 14, 2, 2, '#ffffff').rect(18, 24, 4, 1, dark);
  a.path([[14, 5], [11, 2]], dark, 2).path([[26, 5], [29, 2]], dark, 2).oval(11, 2, 2, 2, '#ffe14a').oval(29, 2, 2, 2, '#ffe14a');
  return a;
}
function alien2(f) {
  const a = new Art(56, 54), s = f ? 3 : 0;
  const skin = '#a45ae0', dark = '#5a2a8a', light = '#d49cff';
  for (let i = 0; i < 5; i++) {
    const x = 10 + i * 9, d = (i % 2 ? 1 : -1) * (f ? -1 : 1);
    a.path([[x, 38], [x + d * 4, 45], [x - d * 2, 52]], i % 2 ? skin : dark, 5, 2);
  }
  for (const x of [15, 22, 34, 41]) a.poly([[x - 3, 15], [x, 3 + (x % 2) * 3], [x + 3, 15]], light);
  a.oval(28, 26, 18, 16, skin).oval(28, 31, 13, 8, dark).oval(24, 17, 6, 3, light);
  a.oval(28, 24, 8, 8, '#fff6b8').oval(28, 24, 3.5, 6, '#1a0a24').rect(27, 20, 2, 2, '#ffffff');
  for (const x of [13, 43]) a.oval(x, 24, 3, 3, '#fff6b8').rect(x, 23, 1, 3, '#1a0a24');
  a.path([[11, 28], [4, 33], [6, 40 + s]], skin, 4, 2).path([[45, 28], [52, 33], [50, 40 + s]], skin, 4, 2);
  a.rect(23, 36, 10, 2, '#20082e');
  for (let x = 24; x < 33; x += 3) a.rect(x, 36, 1, 3, '#f4f0e0');
  return a;
}
function alien3(f) {
  const a = new Art(72, 74), s = f ? 2 : 0;
  const metal = '#7d8396', dark = '#3a3f52', light = '#b6bdd2', red = '#ff3b3b', glow = '#6af0ff';
  for (const d of [-1, 1]) a.rect(36 + d * 10 - 5, 52, 10, 16 - (d > 0 ? s : 0), dark).rect(36 + d * 10 - 7, 66 - (d > 0 ? s : 0), 14, 6, metal);
  a.poly([[18, 26], [54, 26], [48, 56], [24, 56]], metal).rect(29, 31, 14, 18, dark).oval(36, 40, 4, 4, glow).rect(20, 28, 32, 3, light);
  for (const d of [-1, 1]) {
    a.path([[36 + d * 18, 28], [36 + d * 28, 40 + s], [36 + d * 28, 52 + s]], dark, 8, 6);
    a.rect(36 + d * 28 - 6, 50 + s, 12, 9, metal).rect(36 + d * 28 - 3, 57 + s, 6, 4, glow);
    a.oval(36 + d * 18, 26, 7, 5, light);
  }
  a.oval(36, 16, 12, 11, metal).rect(26, 12, 20, 6, '#10131c').rect(30, 13, 12, 3, red).rect(34, 0, 3, 6, dark).oval(35, 2, 2, 2, red);
  return a;
}
function ufo(f) {
  const a = new Art(124, 86), s = f ? 3 : 0;
  a.poly([[48, 54 + s], [76, 54 + s], [100, 84], [24, 84]], '#9dffb040');
  a.oval(62, 28, 24, 22, '#aef0ff').oval(62, 30, 18, 15, '#e6fbff').oval(62, 32, 8, 9, '#7ee06a');
  a.poly([[55, 31], [60, 33], [58, 37]], '#0c1a0c').poly([[69, 31], [64, 33], [66, 37]], '#0c1a0c');
  a.oval(62, 48, 56, 15, '#8d96ac').oval(62, 44, 56, 12, '#c3cbdd').oval(62, 54, 36, 6, '#5e667c');
  for (let i = 0; i < 7; i++) a.oval(14 + i * 16, 47 + (i % 2) * 1, 3, 3, (i + (f ? 1 : 0)) % 2 ? '#ffe14a' : '#ff5ad6');
  return a;
}
function beyin(f) {
  const a = new Art(108, 104), s = f ? 4 : 0;
  const pink = '#e87aa8', light = '#ffb0cf', dark = '#a8446e';
  for (let i = 0; i < 5; i++) {
    const x = 28 + i * 13, d = (i % 2 ? 1 : -1) * (f ? -1 : 1);
    a.path([[x, 60], [x + d * 7, 80], [x - d * 4, 98 + (i % 3) * 2]], dark, 6, 2);
  }
  a.oval(54, 36, 40, 30, pink).oval(54, 62, 28, 16, pink).oval(42, 26, 18, 10, light);
  for (const [x1, y1, x2, y2] of [[30, 30, 44, 20], [54, 14, 54, 34], [66, 22, 80, 34], [38, 46, 56, 52], [60, 50, 78, 46]]) a.path([[x1, y1], [(x1 + x2) / 2 + 3, (y1 + y2) / 2 - 4 + s / 2], [x2, y2]], dark, 2);
  for (const x of [38, 70]) a.oval(x, 66, 9, 9, '#fff6c0').oval(x, 67, 4, 5, '#1a0a24').rect(x - 1, 63, 2, 2, '#ffffff');
  a.rect(44, 80, 20, 3, '#40102a');
  return a;
}
function robot(f) {
  const a = new Art(116, 116), s = f ? 3 : 0;
  const steel = '#6d7488', dark = '#2d3142', light = '#aab2c8', red = '#ff3b3b', glow = '#6af0ff', gold = '#f2c14e';
  for (const d of [-1, 1]) a.rect(58 + d * 18 - 9, 74, 18, 28 - (d > 0 ? s : 0), dark).rect(58 + d * 18 - 12, 98 - (d > 0 ? s : 0), 24, 12, steel).rect(58 + d * 18 - 12, 98 - (d > 0 ? s : 0), 24, 2, light);
  a.poly([[26, 34], [90, 34], [80, 78], [36, 78]], steel).rect(40, 42, 36, 26, dark).rect(44, 46, 28, 18, '#1a1d2a').oval(58, 55, 8, 8, glow).oval(58, 55, 4, 4, '#ffffff');
  for (let x = 30; x < 86; x += 8) a.rect(x, 34, 4, 3, light);
  for (const d of [-1, 1]) {
    const X = (x) => 58 + d * x;
    a.oval(X(34), 34, 14, 11, light).rect(X(34) - 10, 20, 20, 8, dark);
    for (let i = 0; i < 3; i++) a.rect(X(34) - 8 + i * 6, 14, 4, 8, red).poly([[X(34) - 8 + i * 6, 14], [X(34) - 6 + i * 6, 8], [X(34) - 4 + i * 6, 14]], gold);
    a.path([[X(36), 42], [X(48), 62 + s], [X(46), 80 + s]], dark, 12, 9);
    a.rect(X(46) - 9, 78 + s, 18, 14, steel).rect(X(46) - 4, 90 + s, 8, 10, glow);
  }
  a.oval(58, 22, 16, 14, steel).rect(44, 18, 28, 8, '#10131c').rect(48, 20, 20, 4, red).rect(56, 2, 4, 8, dark).oval(58, 3, 3, 3, red);
  return a;
}
function bocek(f) {
  const a = new Art(124, 88), s = f ? 4 : 0;
  const shell = '#2f6bd6', dark = '#16336e', light = '#7fb0ff', spot = '#ffe14a';
  for (const d of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const lift = (i % 2 ? s : -s) / 2;
      a.path([[62 + d * 20, 40 + i * 9], [62 + d * (38 + i * 4), 34 + i * 12 - lift], [62 + d * (46 + i * 3), 66 + i * 6]], dark, 5, 2);
    }
    a.path([[62 + d * 8, 24], [62 + d * 18, 10], [62 + d * 8, 6]], light, 5, 2);
  }
  a.oval(62, 46, 36, 30, shell).oval(62, 40, 30, 22, light).oval(62, 50, 30, 22, shell);
  a.rect(61, 24, 2, 50, dark);
  for (const [x, y] of [[46, 40], [78, 40], [48, 58], [76, 58], [54, 48], [70, 48]]) a.oval(x, y, 4, 4, spot);
  a.oval(62, 20, 13, 11, dark).rect(54, 17, 5, 5, '#ff3b3b').rect(65, 17, 5, 5, '#ff3b3b').rect(60, 28, 4, 5, '#e8e0d0');
  return a;
}
function goz(f) {
  const a = new Art(104, 108), s = f ? 4 : 0;
  const white = '#f3f0e6', vein = '#d4403a', iris = '#7b3ff2', dark = '#2a1244';
  for (let i = 0; i < 5; i++) {
    const x = 24 + i * 14, d = (i % 2 ? 1 : -1) * (f ? -1 : 1);
    a.path([[x, 78], [x + d * 6, 92], [x - d * 3, 104]], vein, 5, 2);
  }
  a.oval(52, 50, 44, 40, white).oval(52, 50, 44, 40, white);
  for (const [x1, y1, x2, y2] of [[14, 44, 30, 50], [20, 70, 36, 62], [90, 44, 74, 50], [86, 72, 70, 62], [52, 14, 52, 26]]) a.path([[x1, y1], [(x1 + x2) / 2, (y1 + y2) / 2 + 3], [x2, y2]], vein, 2);
  a.oval(52 + (f ? 2 : -2), 52, 20, 20, iris).oval(52 + (f ? 2 : -2), 52, 11, 11, '#10042a').oval(46, 45, 4, 4, '#ffffff');
  a.rect(0, 20 + s, 6, 3, vein);
  return a;
}
export const UZAY_MONSTERS = { alien1, alien2, alien3, ufo, beyin, robot, bocek, goz };
export const ALIEN_KINDS = Object.keys(UZAY_MONSTERS);

// ---------- Astronot: kahramanın üstüne miğfer ve tüp ----------
// Gövde 19x13 resimde (5,3) noktasında başlar; kafa 4 satır, gövde 3 satır
export const astroSprite = (cls, wl, back, step, phase, suitId) => cached(`astro-${cls}-${wl >= 20 ? 2 : wl >= 10 ? 1 : 0}-${back}-${step}-${phase}-${suitId}`, () => {
  const suit = suitById(suitId);
  const base = heroSprite(cls, wl, back, step, phase, 'baslangic');
  const a = new Art(base.width, base.height + 1);
  a.c.drawImage(base, 0, 1);
  const bob = step === -2 ? -1 : step % 2 === 1 ? 1 : 0;
  const top = 3 + 1 - bob; // gövdenin üstü
  // Beden: etek ve gövde satırları kıyafet rengine boyanır
  a.c.globalCompositeOperation = 'source-atop';
  a.c.fillStyle = suit.main;
  a.c.fillRect(5, top + 4, 7, 3);
  a.c.fillStyle = suit.trim;
  a.c.fillRect(5, top + 6, 7, 1);
  a.c.globalCompositeOperation = 'source-over';
  // Miğfer camı (kafanın çevresinde beyaz halka)
  const glass = '#d8f6ff', shine = '#ffffff';
  a.rect(5, top - 1, 7, 1, glass).rect(4, top, 1, 4, glass).rect(12, top, 1, 4, glass).rect(5, top + 4, 7, 1, suit.trim);
  a.rect(6, top, 2, 1, shine);
  if (back) a.rect(6, top + 4, 5, 3, suit.trim).rect(7, top + 5, 3, 1, suit.main); // oksijen tüpü
  else a.rect(8, top + 5, 1, 1, '#6af0ff');
  return a.canvas;
});

// ---------- Maden, roket, uzay üssü ----------
export const mineEntrance = () => cached('maden-giris', () => {
  const a = new Art(70, 58);
  a.poly([[0, 56], [8, 22], [24, 6], [40, 2], [56, 12], [70, 56]], '#6b6a72').poly([[8, 56], [14, 26], [26, 10], [32, 8], [24, 56]], '#85848d');
  a.poly([[36, 8], [52, 14], [66, 56], [44, 56]], '#55545c');
  for (const [x, y] of [[14, 40], [52, 34], [30, 16], [58, 46]]) a.oval(x, y, 3, 2, '#4a4950');
  a.rect(22, 30, 26, 26, '#120e0c').oval(35, 30, 13, 9, '#120e0c');
  for (const x of [20, 46]) a.rect(x, 28, 4, 28, '#6a4a28');
  a.rect(18, 24, 34, 5, '#8a5a34').rect(18, 24, 34, 1, '#b58656');
  a.rect(30, 14, 12, 6, '#c9a152').rect(32, 16, 8, 1, '#3d2614').rect(34, 18, 4, 1, '#3d2614');
  a.rect(12, 44, 6, 4, '#ffd978').rect(13, 42, 4, 2, '#3d2614');
  return a.canvas;
});
export const rocketSprite = (id, flame = 0) => cached(`roket-${id}-${flame}`, () => {
  const [body, shade, nose, fin] = { maden: ['#a4a0a0', '#7a7676', '#b8612a', '#8a4a22'], tasiyici: ['#f2f4f8', '#c3c8d6', '#2f6bd6', '#2f6bd6'], ay: ['#f6f6f6', '#c9cdd8', '#f4c430', '#c0392b'], yildiz: ['#2b2740', '#17142a', '#f4c430', '#7b3ff2'] }[id] || ['#ddd', '#aaa', '#c33', '#c33'];
  const a = new Art(20, 44);
  a.poly([[10, 0], [15, 11], [5, 11]], nose).rect(5, 11, 10, 20, body).rect(5, 11, 3, 20, shade).rect(5, 27, 10, 2, nose);
  a.oval(10, 17, 3, 3, '#6fd0ff').oval(9, 16, 1, 1, '#ffffff');
  a.poly([[5, 22], [0, 34], [5, 32]], fin).poly([[15, 22], [20, 34], [15, 32]], fin).rect(8, 31, 4, 3, '#444');
  if (id === 'yildiz') a.rect(9, 24, 2, 2, '#f4c430');
  if (flame) a.poly([[7, 34], [13, 34], [10, 43]], '#ff7a10').poly([[8, 34], [12, 34], [10, 40]], '#ffe14a');
  return a.canvas;
});
export const domeBase = (big = false) => cached('kubbe' + big, () => {
  const w = big ? 64 : 44, h = big ? 40 : 30, a = new Art(w, h);
  a.rect(2, h - 12, w - 4, 11, '#9aa3b8').rect(2, h - 12, w - 4, 2, '#d0d6e6').rect(2, h - 3, w - 4, 2, '#5e667c');
  a.oval(w / 2, h - 12, w / 2 - 4, h - 16, '#aef0ff').oval(w / 2, h - 11, w / 2 - 8, h - 22, '#e6fbff');
  a.rect(w / 2 - 4, h - 11, 8, 10, '#3a4258').rect(w / 2 - 3, h - 10, 6, 9, '#6af0ff');
  for (const x of [8, w - 12]) a.rect(x, h - 9, 4, 4, '#ffe14a');
  a.rect(w / 2 - 1, 0, 2, 8, '#5e667c').oval(w / 2, 1, 2, 2, '#ff3b3b');
  return a.canvas;
});
export const doorSprite = () => cached('zindan-kapi', () => {
  const a = new Art(40, 44);
  a.rect(0, 10, 40, 34, '#6e663a').oval(20, 12, 20, 12, '#6e663a');
  a.rect(5, 16, 30, 28, '#1b1030').oval(20, 16, 15, 11, '#1b1030');
  a.rect(8, 20, 24, 24, '#7a3ff2').oval(20, 20, 12, 8, '#7a3ff2').rect(12, 24, 16, 20, '#b98aff').oval(20, 24, 8, 6, '#b98aff').rect(17, 30, 6, 14, '#ffffff');
  for (const x of [0, 34]) a.rect(x, 6, 6, 38, '#4d4828');
  return a.canvas;
});

// ---------- Zemin resimleri ----------
// Anakaranın dışına uzanan çimen parçası (60 x 60 birim; döşenir)
export const grassTile = () => cached('cimen', () => {
  const noise = random(401), a = new Art(600, 600);
  a.rect(0, 0, 600, 600, '#659040');
  for (let i = 0; i < 70; i++) a.oval(noise() * 600, noise() * 600, 20 + noise() * 50, 15 + noise() * 35, noise() > 0.5 ? '#5f893b' : '#6c9845');
  for (let i = 0; i < 3500; i++) {
    const x = noise() * 600, y = noise() * 600;
    a.rect(x, y, 1, 3, noise() > 0.5 ? '#79a84c' : '#527a33');
    if (i % 60 === 0) a.rect(x, y, 2, 2, ['#fff2a8', '#ffffff', '#f7a8c0'][i % 3]);
  }
  return pixelate(a.canvas);
});
// Köy zemini (yarıçap 26)
export const villageGround = () => cached('koy-zemin', () => {
  const noise = random(87), size = 540, c = size / 2, a = new Art(size, size);
  a.oval(c, c, 262, 262, '#7d9a4c').oval(c, c, 238, 238, '#6f8c43');
  a.oval(c, c + 20, 70, 56, '#c6b594');
  for (let i = 0; i < 700; i++) {
    const t = noise() * 6.283, d = Math.sqrt(noise()) * 230;
    a.rect(c + Math.cos(t) * d, c + Math.sin(t) * d, 3, 2, noise() > 0.5 ? '#b3a283' : '#d6c7a8');
  }
  for (const r of [0, 2.1, 4.2]) for (let d = 40; d < 255; d += 5) a.oval(c + Math.sin(r) * d, c + Math.cos(r) * d, 13, 13, '#c6b594');
  return pixelate(a.canvas);
});
// Maden içi
export const mineGround = () => cached('maden-ic', () => {
  const noise = random(55), w = 440, h = 320, a = new Art(w, h);
  a.rect(0, 0, w, h, '#1b1512');
  a.rect(20, 20, w - 40, h - 40, '#3a2f29');
  for (let i = 0; i < 900; i++) a.rect(24 + noise() * (w - 50), 24 + noise() * (h - 50), 3, 2, ['#2c231f', '#463a33', '#34292a'][i % 3]);
  for (let i = 0; i < 12; i++) a.oval(40 + noise() * (w - 80), 40 + noise() * (h - 80), 6 + noise() * 8, 4 + noise() * 6, '#2a211d');
  for (const [x, y, col] of [[40, 40, '#c648f5'], [w - 44, 44, '#48d8f5'], [44, h - 44, '#48f58b'], [w - 50, h - 46, '#f5c548']]) {
    a.poly([[x - 6, y + 8], [x, y - 12], [x + 6, y + 8]], col).poly([[x - 12, y + 10], [x - 8, y - 2], [x - 3, y + 10]], col);
  }
  // Raylar
  a.rect(60, h / 2 + 30, w - 120, 3, '#6a4a2a').rect(60, h / 2 + 40, w - 120, 3, '#6a4a2a');
  for (let x = 66; x < w - 60; x += 14) a.rect(x, h / 2 + 28, 3, 18, '#4a3220');
  // Çıkış merdiveni
  a.rect(w / 2 - 18, h - 70, 36, 22, '#8a5a34');
  for (let y = h - 68; y < h - 50; y += 6) a.rect(w / 2 - 18, y, 36, 2, '#4a3220');
  return pixelate(a.canvas);
});
// Ay yüzeyi: uzay bölgesi (yarıçap 140)
export const moonGround = () => cached('ay-zemin', () => {
  const noise = random(913), R = SPACE.r * 10, size = R * 2 + 40, c = size / 2, a = new Art(size, size);
  a.oval(c, c, R + 14, R + 14, '#4a4c58').oval(c, c, R, R, '#8a8d9b');
  for (let i = 0; i < 260; i++) {
    const t = noise() * 6.283, d = Math.sqrt(noise()) * (R - 60), r = 14 + noise() * 52;
    const x = c + Math.cos(t) * d, y = c + Math.sin(t) * d;
    a.oval(x, y, r, r * 0.8, '#6f7280').oval(x + 2, y + 3, r * 0.8, r * 0.62, '#9a9dab');
  }
  for (let i = 0; i < 9000; i++) {
    const t = noise() * 6.283, d = Math.sqrt(noise()) * (R - 10);
    a.rect(c + Math.cos(t) * d, c + Math.sin(t) * d, 2, 2, ['#a2a5b3', '#7a7d8b', '#b4b7c4'][i % 3]);
  }
  a.oval(c, c, SPACE.pad * 10 + 10, SPACE.pad * 10 + 10, '#5e6272').oval(c, c, SPACE.pad * 10, SPACE.pad * 10, '#767a8a');
  for (let r = 40; r < SPACE.pad * 10; r += 55) for (let i = 0; i < 40; i++) a.rect(c + Math.cos((i / 40) * 6.283) * r, c + Math.sin((i / 40) * 6.283) * r, 4, 3, '#ffe14a');
  return pixelate(a.canvas);
});
// Yeni adalar için zemin (tema renkleri)
const THEMES = {
  orange: { shallow: '#5fb0c4', sand: '#e8c77e', grass: '#d9822b', blots: ['#cf7624', '#e29034'], spk: ['#f0a548', '#b8631c', '#c9701f'], dots: ['#ffe27a', '#fff3d0', '#c2401c'], path: '#f0d08a' },
  ice: { shallow: '#9fe0ee', sand: '#dff3fa', grass: '#eaf6fb', blots: ['#d4ecf5', '#f6fcff'], spk: ['#ffffff', '#cfe8f3', '#bfdcec'], dots: ['#9fd8ee', '#ffffff', '#7cc2e0'], path: '#c0dced' },
  volcano: { shallow: '#6b5560', sand: '#3a3030', grass: '#4a3a3a', blots: ['#3b2c2c', '#554040'], spk: ['#2c2222', '#5c4646', '#6a5050'], dots: ['#ff5a14', '#ffb03a', '#ff2a14'], path: '#7a5a4a' },
  jungle: { shallow: '#5fb0c4', sand: '#e8d79a', grass: '#2f8a3a', blots: ['#287a32', '#3a9a46'], spk: ['#237030', '#43a652', '#1f6a2c'], dots: ['#fff27a', '#ff7aa8', '#ffffff'], path: '#c8b070' },
};
export function paintIslandThemed(noise, theme, r) {
  const T = THEMES[theme], R = r * 10, size = 2 * R + 160, c = size / 2, a = new Art(size, size);
  const edge = (rad, color) => {
    const points = [];
    for (let i = 0; i < 90; i++) {
      const t = (i / 90) * Math.PI * 2, k = rad + Math.sin(t * 7) * 6 + Math.sin(t * 13 + 2) * 4;
      points.push([c + Math.cos(t) * k, c + Math.sin(t) * k]);
    }
    a.poly(points, color);
  };
  edge(R + 32, T.shallow);
  edge(R + 15, T.sand);
  edge(R - 28, T.grass);
  const speckle = (cx, cy, rad, colors, n, w = 2, h = 2) => {
    for (let i = 0; i < n; i++) {
      const t = noise() * 6.283, d = Math.sqrt(noise()) * rad;
      a.rect(cx + Math.cos(t) * d, cy + Math.sin(t) * d, w, h, colors[Math.floor(noise() * colors.length)]);
    }
  };
  for (let i = 0; i < 90; i++) {
    const t = noise() * 6.283, d = Math.sqrt(noise()) * (R - 80);
    a.oval(c + Math.cos(t) * d, c + Math.sin(t) * d, 18 + noise() * 30, 12 + noise() * 22, T.blots[Math.floor(noise() * 2)]);
  }
  if (theme === 'volcano') for (let i = 0; i < 14; i++) {
    const t = noise() * 6.283, d = Math.sqrt(noise()) * (R - 120), x = c + Math.cos(t) * d, y = c + Math.sin(t) * d, w = 14 + noise() * 26;
    a.oval(x, y, w + 4, w * 0.7 + 4, '#2c1818').oval(x, y, w, w * 0.7, '#ff5a14').oval(x, y, w * 0.6, w * 0.4, '#ffb03a');
  }
  speckle(c, c, R - 40, T.spk, 6500, 2, 5);
  speckle(c, c, R - 40, T.dots, 260, 3, 3);
  speckle(c, c, R + 10, [T.sand, '#ffffff55'], 450);
  for (let x = c - R - 10; x < c; x += 6) a.oval(x, c + Math.sin(x / 60) * 12, 18, 14, T.path);
  a.oval(c, c, 70, 52, T.path);
  return a.canvas;
}
export const islandImage = (index, theme, r) => cached('ada' + index, () => pixelate(paintIslandThemed(random(77 + index), theme, r)));
