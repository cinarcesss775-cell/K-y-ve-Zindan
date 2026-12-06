// Pixel karakterler, yaratıklar ve efektler
import { Art, cached, pixelate } from './pixel.js';
import { ISLAND_MONSTERS } from './ada.js';
import { UZAY_MONSTERS } from './genis.js';

const STEEL2 = '#9fa3b3';

export { heroSprite, ANCHOR } from './kahraman.js';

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

const MONSTERS = { kolay: slime, orta: goblin, zor: brute, ejderha: dragon, devgolem: lavaGiant, lord: wraith, iskelet: skeleton, ...ISLAND_MONSTERS, ...UZAY_MONSTERS };
// Küçük yaratıklar daha çok küçültülür; kaybolan yüzler elle konur
const SHRINK = { kolay: 4, orta: 4, zor: 4, iskelet: 4, alien1: 4, alien2: 4 };
const FACES = {
  kolay: [[2, 3, 1, 1, '#17110c'], [4, 3, 1, 1, '#17110c']],
  orta: [[4, 3, 1, 1, '#1c1008'], [6, 3, 1, 1, '#1c1008']],
  iskelet: [[5, 3, 1, 1, '#ff2a2a'], [7, 3, 1, 1, '#ff2a2a']],
};
export const monsterSprite = (kind, frame) => cached(`m-${kind}${frame}`, () => {
  const img = pixelate(MONSTERS[kind](frame).canvas, SHRINK[kind]);
  const c = img.getContext('2d');
  for (const [x, y, w, h, color] of FACES[kind] || []) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  return img;
});

// ---------- Saldırı efektleri ----------
export const orbSprite = (frame) => cached('orb' + frame, () => {
  const a = new Art(6, 6);
  a.rect(1, 0, 4, 6, '#2f8fd0').rect(0, 1, 6, 4, '#2f8fd0');
  if (frame) a.rect(1, 1, 3, 1, '#a8f0ff').rect(4, 2, 1, 3, '#a8f0ff');
  else a.rect(1, 2, 1, 3, '#a8f0ff').rect(2, 4, 3, 1, '#a8f0ff');
  return a.rect(2, 2, 2, 2, '#ffffff').canvas;
});
// Ucu sağa bakar; oyunda döndürülür
export const arrowSprite = () => cached('arrow', () => {
  const a = new Art(11, 5);
  a.rect(2, 2, 6, 1, '#8a7436').rect(8, 1, 2, 3, '#8dff6a').rect(10, 2, 1, 1, '#8dff6a');
  a.rect(0, 0, 2, 2, '#63b838').rect(0, 3, 2, 2, '#63b838').rect(2, 1, 1, 3, '#3f7a28');
  return a.canvas;
});
