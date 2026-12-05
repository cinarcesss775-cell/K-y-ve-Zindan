// Pixel saha, kaleler, oyuncular ve top
import { FIELD } from './sim.js';

export const S = 5; // 1 metre = 5 iri piksel (yatay)
export const Q = 0.8; // derinlik basıklığı
const MARGIN = 9; // sahanın çevresi (m)

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// ---------- Saha ----------
export function paintPitch() {
  const w = (FIELD.w + MARGIN * 2) * S, h = Math.round((FIELD.h + MARGIN * 2) * S * Q);
  const c = canvas(w, h), g = c.getContext('2d');
  const X = (x) => Math.round((x + FIELD.w / 2 + MARGIN) * S);
  const Y = (y) => Math.round((y + FIELD.h / 2 + MARGIN) * S * Q);
  const rect = (x, y, rw, rh, color) => { g.fillStyle = color; g.fillRect(x, y, rw, rh); };
  rect(0, 0, w, h, '#2c6b2f');
  const HX = FIELD.w / 2, HY = FIELD.h / 2;
  for (let i = 0; i < 12; i++) rect(X(-HX + i * 7), Y(-HY), 7 * S, Y(HY) - Y(-HY), i % 2 ? '#3f9140' : '#489d47');
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5000; i++) rect(Math.floor(rnd() * w), Math.floor(rnd() * h), 1, 2, rnd() > 0.5 ? '#55a850' : '#357f37');

  const white = '#eef6ea';
  const line = (x1, y1, x2, y2) => rect(X(x1), Y(y1), Math.max(1, X(x2) - X(x1)), Math.max(1, Y(y2) - Y(y1)), white);
  const frame = (x1, y1, x2, y2) => { line(x1, y1, x2, y1); line(x1, y2, x2 + 0.2, y2); line(x1, y1, x1, y2); line(x2, y1, x2, y2); };
  frame(-HX, -HY, HX, HY);
  line(0, -HY, 0, HY);
  const arc = (cx, cy, r, from, to) => {
    for (let a = from; a <= to; a += 0.012) rect(X(cx + Math.cos(a) * r), Y(cy + Math.sin(a) * r), 1, 1, white);
  };
  arc(0, 0, 7, 0, Math.PI * 2);
  rect(X(0) - 1, Y(0) - 1, 3, 3, white);
  for (const s of [-1, 1]) {
    const boxX = HX - FIELD.box, smallX = HX - 4.5, spot = HX - 8.5;
    frame(Math.min(s * HX, s * boxX), -FIELD.boxHalf, Math.max(s * HX, s * boxX), FIELD.boxHalf);
    frame(Math.min(s * HX, s * smallX), -7, Math.max(s * HX, s * smallX), 7);
    rect(X(s * spot) - 1, Y(0) - 1, 3, 3, white);
    arc(s * spot, 0, 6, s > 0 ? Math.PI - 0.95 : -0.95, s > 0 ? Math.PI + 0.95 : 0.95);
    // Kale ağı
    const x1 = X(Math.min(s * HX, s * (HX + 2.5))), x2 = X(Math.max(s * HX, s * (HX + 2.5)));
    const y1 = Y(-FIELD.goal), y2 = Y(FIELD.goal);
    rect(x1, y1, x2 - x1, y2 - y1, '#1f4d24');
    for (let x = x1; x <= x2; x += 3) rect(x, y1, 1, y2 - y1, '#9fb7a0');
    for (let y = y1; y <= y2; y += 3) rect(x1, y, x2 - x1, 1, '#9fb7a0');
  }
  // Tribün: üstte ve altta seyirciler
  const crowd = ['#e63946', '#2a6fdb', '#ffd43b', '#f1f1f1', '#222831', '#ff8c42'];
  for (const [from, to] of [[0, Y(-HY - 3)], [Y(HY + 3), h]]) {
    rect(0, from, w, to - from, '#3a3a46');
    for (let y = from + 2; y < to - 4; y += 6) {
      for (let x = 1; x < w; x += 5) {
        rect(x + 1, y, 2, 2, '#e8b98f');
        rect(x, y + 2, 4, 3, crowd[Math.floor(rnd() * crowd.length)]);
      }
    }
  }
  // Reklam panoları
  for (const y of [Y(-HY - 3), Y(HY + 2)]) {
    for (let x = 0, i = 0; x < w; x += 34, i++) rect(x, y, 33, 5, ['#1d3557', '#9b2226', '#f4a261', '#2a9d8f'][i % 4]);
  }
  return { image: c, originX: -FIELD.w / 2 - MARGIN, originY: -FIELD.h / 2 - MARGIN };
}

// Direkler oyuncularla birlikte derinliğe göre çizilir
export function drawPost(g, x, y, far) {
  g.fillStyle = '#ffffff';
  g.fillRect(x - 1, y - 13, 2, 14);
  g.fillStyle = '#c9d3d6';
  g.fillRect(x, y - 13, 1, 14);
  if (far) g.fillRect(x - 1, y - 13, 2, 1);
}
export function drawCrossbar(g, x, y1, y2) {
  g.fillStyle = '#ffffff';
  g.fillRect(x - 1, y1 - 13, 2, y2 - y1);
}

// ---------- Oyuncular ----------
const KITS = [
  { shirt: '#2f6fe0', dark: '#1d49a0', shorts: '#ffffff', sock: '#2f6fe0' },
  { shirt: '#e0343f', dark: '#9c1c28', shorts: '#1d1d26', sock: '#e0343f' },
];
const KEEPER = [
  { shirt: '#ffcc22', dark: '#b88a00', shorts: '#222222', sock: '#ffcc22' },
  { shirt: '#35d07f', dark: '#1d8a50', shorts: '#222222', sock: '#35d07f' },
];
const SKIN = ['#f2c29b', '#c98d63', '#8d5a3b'];
const HAIR = ['#2b1b12', '#6b4423', '#d9a441', '#111111'];
const cache = new Map();

// view: 'on' | 'arka' | 'yan'; pose: 'dur' | 0..3 (koşu) | 'vur' | 'el'
function standing(kit, look, view, pose) {
  const c = canvas(13, 18), g = c.getContext('2d');
  const r = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const skin = SKIN[look % 3], hair = HAIR[(look * 7) % 4];
  const boots = '#15151a';
  const step = typeof pose === 'number' ? pose : -1;
  const bob = step === 1 || step === 3 ? -1 : 0;
  // Bacaklar
  if (view === 'yan') {
    const spread = step === 0 ? 2 : step === 2 ? -2 : 0;
    const back = pose === 'vur' ? -2 : -spread;
    const front = pose === 'vur' ? 3 : spread;
    for (const [offset, color] of [[back, kit.dark], [front, kit.sock]]) {
      const up = pose === 'vur' && offset > 0 ? 2 : 0;
      r(5 + offset, 13, 2, 1, skin);
      r(5 + offset + (up ? 1 : 0), 14 - up, 2, 2, color);
      r(5 + offset + (up ? 1 : 0), 16 - up, 3, 1, boots);
    }
  } else {
    for (const [x, lift] of [[4, step === 0 ? 2 : 0], [7, step === 2 ? 2 : pose === 'vur' ? 2 : 0]]) {
      r(x, 13, 2, 1, skin);
      r(x, 14, 2, 2 - lift, kit.sock);
      r(x, 16 - lift, 2, 1, boots);
    }
  }
  r(4, 11 + bob, 5, 2, kit.shorts);
  // Gövde ve kollar
  const wide = view === 'yan' ? 3 : 5, left = view === 'yan' ? 5 : 4;
  r(left, 7 + bob, wide, 4, kit.shirt);
  r(left, 10 + bob, wide, 1, kit.dark);
  const swing = step === 0 ? 1 : step === 2 ? -1 : 0;
  if (view === 'yan') {
    if (pose !== 'el') {
      r(6 - swing, 8 + bob, 1, 2, kit.dark);
      r(6 - swing * 2, 10 + bob, 1, 1, skin);
    }
  } else {
    r(3, 7 + bob + swing, 1, 3, kit.shirt);
    r(3, 10 + bob + swing, 1, 1, skin);
    if (pose !== 'el') {
      r(9, 7 + bob - swing, 1, 3, kit.shirt);
      r(9, 10 + bob - swing, 1, 1, skin);
    }
  }
  // Baş
  r(4, 2 + bob, 5, 5, skin);
  if (view === 'arka') r(4, 2 + bob, 5, 4, hair);
  else {
    r(4, 1 + bob, 5, 2, hair);
    r(4, 3 + bob, 1, 2, hair);
    if (view === 'on') {
      r(8, 3 + bob, 1, 2, hair);
      r(5, 4 + bob, 1, 1, '#20140e');
      r(7, 4 + bob, 1, 1, '#20140e');
    } else r(7, 4 + bob, 1, 1, '#20140e');
  }
  // Pas isterken kol havada
  if (pose === 'el') {
    r(9, 3, 2, 5, kit.shirt);
    r(10, 0, 2, 3, skin);
  }
  // Taç atarken iki kol başın üstünde
  if (pose === 'tac') {
    for (const x of [2, 9]) {
      r(x, 3, 2, 5, kit.shirt);
      r(x === 2 ? 3 : 8, 0, 2, 3, skin);
    }
  }
  return c;
}
// Yerde: kayma ve düşme
function lying(kit, look, fallen) {
  const c = canvas(18, 9), g = c.getContext('2d');
  const r = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const skin = SKIN[look % 3], hair = HAIR[(look * 7) % 4];
  r(1, fallen ? 3 : 0, 4, 4, skin);
  r(0, fallen ? 3 : 0, 2, 3, hair);
  r(5, 3, 5, 4, kit.shirt);
  r(5, 6, 5, 1, kit.dark);
  r(10, 3, 2, 4, kit.shorts);
  r(12, 5, 4, 2, kit.sock);
  r(16, 5, 2, 2, '#15151a');
  r(12, 3, 3, 1, skin);
  r(4, 7, 3, 1, skin);
  return c;
}
export function playerSprite(team, keeper, look, view, pose) {
  const key = `${team}${keeper ? 'k' : ''}${look}${view}${pose}`;
  if (!cache.has(key)) {
    const kit = (keeper ? KEEPER : KITS)[team];
    cache.set(key, pose === 'kay' ? lying(kit, look, false) : pose === 'dus' ? lying(kit, look, true) : standing(kit, look, view, pose));
  }
  return cache.get(key);
}

export function drawFlag(g, x, y, wave) {
  g.fillStyle = '#e8e8e8';
  g.fillRect(x, y - 10, 1, 11);
  g.fillStyle = '#ffd43b';
  g.fillRect(x + 1, y - 10, 4 + wave, 2);
  g.fillRect(x + 1, y - 8, 3 - wave, 2);
}

export function drawBall(g, x, y, z, spin) {
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(x - 2, y - 1, 4, 2);
  const top = y - 4 - Math.round(z * S * 0.7);
  const size = z > 2 ? 5 : 4, left = x - 2;
  g.fillStyle = '#ffffff';
  g.fillRect(left + 1, top, size - 2, size);
  g.fillRect(left, top + 1, size, size - 2);
  g.fillStyle = '#222';
  const dots = [[1, 1], [2, 1], [2, 2], [1, 2]][spin % 4];
  g.fillRect(left + dots[0], top + dots[1], 1, 1);
}
