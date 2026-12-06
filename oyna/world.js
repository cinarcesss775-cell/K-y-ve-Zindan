// Pixel dünya: zemin, köy, orman, nehir, extra zor bölgeleri, zindan, çarpışmalar
import { Art, cached, random, pixelate } from './pixel.js';
import { ISLAND, ISLANDS, DOCKS, paintIsland, palm, sign } from './ada.js';
import { VILLAGES, WX, WZ, MINE_IN, FAR_BOSSES, ISLAND_LAIRS, mineEntrance, grassTile, villageGround, islandImage } from './genis.js';

export const PX = 10; // 1 oyun birimi = 10 piksel
export const DUNGEON = { x: 600, z: 0, r: 26.5 };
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

export function resolve(x, z, radius = 0.45) {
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
export const waterDepth = (x, z) => (x > 140 ? 0 : Math.max(0, Math.min(9, (3.4 - riverDistance(x, z)) * 7)));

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
    // İlk üçü yeşil (anakara), son üçü turuncu (ada)
    const [dark, mid, light] = [['#2f5220', '#47732a', '#62933a'], ['#355a1c', '#558028', '#77a438'], ['#27481f', '#3c642a', '#548238'],
      ['#a3430f', '#d9651a', '#f58a2a'], ['#b0561a', '#e87d1c', '#ffa83a'], ['#8a3010', '#bc4a17', '#e06a22']][v % 6];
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
  bush: (v) => cached('bush' + (v || 0), () => {
    const a = new Art(16, 11);
    const [low, high] = v ? ['#b0561a', '#e87d1c'] : ['#3d6626', '#558730'];
    a.oval(5, 7, 5, 4, low).oval(11, 7, 5, 4, low).oval(8, 5, 5, 4, high);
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
export const SPRITES = Object.fromEntries(Object.entries(art).map(([name, build]) => [name, (v) => cached(`iri-${name}${v}`, () => pixelate(build(v)))]));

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
export const objects = []; // { img, x, z } - alt orta noktası (x, z)
export const torches = [];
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

// Köyün kuzeydoğu çıkışından limana giden yol
const ROAD = [[17, -17], [45, -19], [75, -12], [112, -10]];
function roadDistance(x, z) {
  let best = Infinity;
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [x1, z1] = ROAD[i], [x2, z2] = ROAD[i + 1];
    const t = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (z - z1) * (z2 - z1)) / ((x2 - x1) ** 2 + (z2 - z1) ** 2)));
    best = Math.min(best, Math.hypot(x - x1 - (x2 - x1) * t, z - z1 - (z2 - z1) * t));
  }
  return best;
}

function layoutSea() {
  put(sign(), 22, -20);
  put(sign(), 100, -13);
  const noise = random(53);
  const homes = [[282, -28], [308, -35], [332, -17], [332, 17], [308, 35], [282, 28]]; // patron meydanları boş kalır
  for (let i = 0; i < 420; i++) {
    const t = noise() * 6.283, d = Math.sqrt(noise()) * 50;
    const x = ISLAND.x + Math.cos(t) * d, z = ISLAND.z + Math.sin(t) * d;
    if (homes.some(([a, b]) => Math.hypot(x - a, z - b) < 10) || (x < 307 && Math.abs(z) < 6)) continue;
    if (d > 45) {
      if (i % 3) continue;
      put(palm(i % 2), x, z);
      circle(x, z - 0.3, 0.5);
    } else if (i % 5 === 0) {
      put(SPRITES.tree(3 + (i % 3)), x, z);
      circle(x, z - 0.3, 0.5);
    } else if (i % 11 === 0) {
      put(SPRITES.rock(3), x, z);
      circle(x, z - 0.5, 0.75);
    } else if (i % 2) put(SPRITES.bush(1), x, z);
  }
  put(SPRITES.torch(0), DOCKS[1].foot.x + 11, -3);
  put(SPRITES.torch(1), DOCKS[1].foot.x + 11, 3.5);
}

function layoutForest() {
  // Kıyı ve limana giden yol açık kalır
  const free = (x, z, pad) => x < 106 && roadDistance(x, z) > 4 && Math.hypot(x, z) > 27 && LAIRS.every(([a, b]) => Math.hypot(x - a, z - b) > 28) && riverDistance(x, z) > pad;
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

// ---------- Büyük dünya: köyler, uzak orman, maden, yeni adalar ----------
function layoutVillages() {
  const noise = random(612);
  for (const v of VILLAGES) {
    const door = Math.atan2(-v.x, -v.z); // girişi dünyanın ortasına bakar
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      if (Math.cos(a - door) > Math.cos(0.5)) continue;
      const x = v.x + Math.sin(a) * 16, z = v.z + Math.cos(a) * 16;
      put(SPRITES.house(i + v.id), x, z + 1.7);
      rect(x, z, 6.4, 3.4);
    }
    put(SPRITES.fountain(), v.x + 1, v.z + 3); circle(v.x + 1, v.z + 1.7, 2.7);
    if (v.lv >= 3) { put(SPRITES.tower(), v.x - 9, v.z - 3); circle(v.x - 9, v.z - 4, 1.2); }
    if (v.lv >= 6) { put(SPRITES.keep(), v.x + 8, v.z - 9); rect(v.x + 8, v.z - 10.5, 4.2, 3); }
    for (let i = 0; i < 7; i++) {
      const a = noise() * 6.283, r = 6 + noise() * 7, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r;
      put(SPRITES.barrel(), x, z + 0.3); circle(x, z, 0.45);
    }
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * Math.PI * 2;
      if (Math.cos(a - door) > Math.cos(0.3) || Math.cos(a - door - Math.PI) > Math.cos(0.3)) continue;
      const x = v.x + Math.sin(a) * 23, z = v.z + Math.cos(a) * 23;
      put(SPRITES.fence(), x, z + 0.4); circle(x, z, 0.65);
    }
    put(sign(), v.x + Math.sin(door) * 24, v.z + Math.cos(door) * 24 + 2);
    if (v.lv >= 5) for (const s of [-1, 1]) put(SPRITES.torch(s > 0 ? 1 : 0), v.x + Math.sin(door) * 24 + s * 3, v.z + Math.cos(door) * 24 + 3);
  }
}

function layoutFar() {
  const noise = random(2027), bet = (a, b) => a + noise() * (b - a);
  const free = (x, z) => {
    if (x > 104 || x < WX + 2 || Math.abs(z) > WZ - 2) return false;
    if (Math.abs(x) <= 122 && Math.abs(z) <= 122) return false; // eski bölgenin ormanı ayrı yapılmıştı
    if (VILLAGES.some((v) => Math.hypot(x - v.x, z - v.z) < 34)) return false;
    if (FAR_BOSSES.some((b) => Math.hypot(x - b.x, z - b.z) < 26)) return false;
    return Math.hypot(x - MINE_IN.x, z - MINE_IN.z) > 20;
  };
  for (let i = 0; i < 900; i++) {
    const cx = bet(WX, 104), cz = bet(-WZ, WZ);
    for (let j = 0; j < 5; j++) {
      const x = cx + bet(-8, 8), z = cz + bet(-8, 8);
      if (!free(x, z)) continue;
      put(SPRITES.tree(Math.floor(noise() * 3)), x, z);
      circle(x, z - 0.3, 0.5);
    }
  }
  for (let i = 0; i < 4200; i++) {
    const x = bet(WX, 104), z = bet(-WZ, WZ);
    if (!free(x, z)) continue;
    if (i % 6 === 0) { put(SPRITES.rock(i % 2), x, z); circle(x, z - 0.5, 0.75); }
    else put(SPRITES.bush(), x, z);
  }
  // Uzak patronların etrafında taş halkası
  FAR_BOSSES.forEach((b, k) => around(b.x, b.z, 30, 17, (x, z, i) => {
    if (k % 2) { put(SPRITES.crystalRock(i % 3 === 0 ? 1 : 0), x, z + 1.2); circle(x, z, 1.6); }
    else { put(SPRITES.rock(1 + (i % 2)), x, z); circle(x, z - 0.5, 0.75); }
  }));
  // Maden girişi
  put(mineEntrance(), MINE_IN.x, MINE_IN.z); rect(MINE_IN.x, MINE_IN.z - 3, 12, 4);
  put(sign(), MINE_IN.x - 12, MINE_IN.z + 6);
  for (const s of [-1, 1]) put(SPRITES.torch(s > 0 ? 1 : 0), MINE_IN.x + s * 11, MINE_IN.z + 2);
}

function layoutIslands() {
  const noise = random(333);
  ISLANDS.slice(1).forEach((s, k) => {
    for (let i = 0; i < 260; i++) {
      const t = noise() * 6.283, d = Math.sqrt(noise()) * (s.r - 4);
      const x = s.x + Math.cos(t) * d, z = s.z + Math.sin(t) * d;
      if (ISLAND_LAIRS.some(([a, b]) => Math.hypot(x - a, z - b) < 12) || (x < s.x - s.r + 22 && Math.abs(z - s.z) < 6)) continue;
      if (s.theme === 'ice') {
        if (i % 4 === 0) { put(SPRITES.crystalRock(i % 8 === 0 ? 1 : 0), x, z + 1); circle(x, z, 1.4); }
        else if (i % 7 === 0) { put(SPRITES.rock(1), x, z); circle(x, z - 0.5, 0.75); }
      } else if (s.theme === 'volcano') {
        if (i % 4 === 0) { put(SPRITES.rock(3), x, z); circle(x, z - 0.5, 0.75); }
        else if (i % 9 === 0) { put(SPRITES.crystalRock(0), x, z + 1); circle(x, z, 1.4); }
      } else if (i % 3 === 0) { put(SPRITES.tree(i % 3), x, z); circle(x, z - 0.3, 0.5); }
      else if (i % 5 === 1) { put(palm(i % 2), x, z); circle(x, z - 0.3, 0.5); }
      else if (i % 2) put(SPRITES.bush(0), x, z);
    }
  });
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
  // Doğu kıyısı: kumsal ve deniz
  a.rect(X(108), 0, 6 * PX, size, '#e3c681');
  for (let y = 0; y < size; y += 12) a.oval(X(108), y, 8 + noise() * 12, 9, '#e3c681');
  a.rect(X(114), 0, size - X(114), size, '#2f78a8');
  for (let y = 0; y < size; y += 12) a.oval(X(114), y, 6 + noise() * 10, 9, '#5fb0c4');
  speckle(111, 0, 4, ['#cdb06c', '#f3dc9c'], 100);
  // Limana giden toprak yol
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [x1, z1] = ROAD[i], [x2, z2] = ROAD[i + 1];
    for (let t = 0; t <= 1; t += 0.5 / Math.hypot(x2 - x1, z2 - z1)) disc(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, 1.3, '#c6b594');
  }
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

export function buildWorld() {
  layoutVillage();
  layoutForest();
  layoutLairs();
  layoutDungeon();
  layoutSea();
  layoutVillages();
  layoutFar();
  layoutIslands();
  objects.sort((a, b) => a.z - b.z);
  return {
    ground: pixelate(paintWorld()), groundOrigin: -120, dungeon: pixelate(paintDungeon()), island: pixelate(paintIsland(random(77))),
    grass: grassTile(), villageGround: villageGround(),
    islands: ISLANDS.map((s, i) => (i ? islandImage(i, s.theme, s.r) : null)),
  };
}
