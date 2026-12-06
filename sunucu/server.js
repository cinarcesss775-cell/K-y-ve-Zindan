// Oyun sunucusu - ek paket gerektirmez: node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const zlib = require('zlib');

const PORT = Number(process.env.PORT) || 3002;
const SAVE_FILE = path.join(__dirname, 'kayitlar.json');
const PUBLIC = path.join(__dirname, 'public');

// ---------- Ayarlar ----------
const CLASSES = {
  savasci: { dmg: 20, cd: 0.6, range: 4, hp: 150 },
  buyucu: { dmg: 17, cd: 0.8, range: 17, hp: 100 },
  okcu: { dmg: 17, cd: 0.55, range: 21, hp: 115 },
};
const TIERS = {
  kolay: { hp: 35, dmg: 5, speed: 3, gold: 1, count: 16, r: [28, 48], respawn: 6 },
  orta: { hp: 100, dmg: 11, speed: 3.6, gold: 5, count: 14, r: [52, 70], respawn: 10 },
  zor: { hp: 260, dmg: 20, speed: 4, gold: 10, count: 12, r: [74, 92], respawn: 15 },
};
const BOSSES = [
  { kind: 'ejderha', name: 'Alev Ejderhası', x: 92, z: -92, hp: 2000, dmg: 34 },
  { kind: 'devgolem', name: 'Dağ Devi', x: -92, z: -92, hp: 2600, dmg: 30 },
  { kind: 'lord', name: 'Karanlık Lord', x: -92, z: 92, hp: 2300, dmg: 38 },
  // Turuncu adanın patronları
  { kind: 'yengec', name: 'Dev Yengeç', x: 282, z: -28, hp: 3500, dmg: 40, gold: 100 },
  { kind: 'korsan', name: 'Hayalet Korsan', x: 308, z: -35, hp: 4200, dmg: 44, gold: 120 },
  { kind: 'orumcek', name: 'Zehir Örümceği', x: 332, z: -17, hp: 4800, dmg: 46, gold: 140 },
  { kind: 'buzdevi', name: 'Buz Devi', x: 332, z: 17, hp: 5600, dmg: 50, gold: 160 },
  { kind: 'anka', name: 'Anka Kuşu', x: 308, z: 35, hp: 6500, dmg: 55, gold: 200 },
  { kind: 'ahtapot', name: 'Ahtapot Kral', x: 282, z: 28, hp: 8000, dmg: 60, gold: 300 },
];
// ---------- Deniz ve adalar (public/ada.js ile aynı olmalı) ----------
const ISLANDS = [
  { x: 300, z: 0, r: 52 },
  { x: 260, z: -230, r: 44 },
  { x: 320, z: 225, r: 44 },
  { x: 190, z: 140, r: 38 },
];
const ISLAND = ISLANDS[0];
const DOCKS = [
  { foot: { x: 119, z: -10 }, boat: { x: 128, z: -10 }, isl: -1 },
  { foot: { x: 242, z: 0 }, boat: { x: 233, z: 0 }, isl: 0 },
  ...ISLANDS.slice(1).map((s, i) => ({ foot: { x: s.x - s.r + 5, z: s.z }, boat: { x: s.x - s.r - 7, z: s.z }, isl: i + 1 })),
];
// İskele çevreleri güvenli bölgedir
const SAFES = [{ x: 248, z: 0, r: 12 }, ...DOCKS.slice(2).map((d) => ({ x: d.foot.x, z: d.foot.z, r: 12 }))];
const islandOf = (x, z) => ISLANDS.findIndex((s) => Math.hypot(x - s.x, z - s.z) < s.r + 6);
const SHIPS = { sandal: 100, yelkenli: 400, kalyon: 1200 };
// armor: gelen hasarın ne kadarının engellendiği
const OUTFITS = {
  baslangic: { price: 0, armor: 0 },
  kizil: { price: 50, armor: 0.1 },
  gece: { price: 120, armor: 0.2 },
  zumrut: { price: 200, armor: 0.3 },
  kral: { price: 500, armor: 0.45 },
  ejder: { price: 1000, armor: 0.6 },
};
// Extra zorların uzaktan saldırıları. radius: düştüğü yerde vurduğu alan, power: hasar çarpanı
const THROWS = {
  lord: { kind: 'orb', speed: 17, radius: 2.5, power: 0.8, every: 2.8 },
  ejderha: { kind: 'fire', speed: 20, radius: 3.5, power: 0.8, every: 3.2 },
  devgolem: { kind: 'rock', speed: 13, radius: 3.2, power: 1, every: 3.4 },
  yengec: { kind: 'bubble', speed: 12, radius: 3, power: 0.8, every: 3 },
  korsan: { kind: 'cannon', speed: 18, radius: 3.2, power: 1, every: 3.2 },
  orumcek: { kind: 'poison', speed: 16, radius: 3, power: 0.85, every: 2.6 },
  buzdevi: { kind: 'ice', speed: 17, radius: 3.4, power: 0.9, every: 3 },
  anka: { kind: 'sun', speed: 22, radius: 3.8, power: 0.85, every: 2.8 },
  ahtapot: { kind: 'ink', speed: 15, radius: 4.2, power: 0.9, every: 2.6 },
  ufo: { kind: 'sun', speed: 20, radius: 3.6, power: 0.85, every: 2.8 },
  beyin: { kind: 'orb', speed: 17, radius: 3.4, power: 0.9, every: 2.6 },
  robot: { kind: 'cannon', speed: 19, radius: 3.4, power: 1, every: 2.8 },
  bocek: { kind: 'poison', speed: 17, radius: 3.4, power: 0.9, every: 2.6 },
  goz: { kind: 'fire', speed: 22, radius: 3.8, power: 0.9, every: 2.4 },
};
const MAX_WEAPON = 30;
const MAX_PLAYERS = 30, MAX_ROOMS = 20;
const CODE_LETTERS = 'ABCDEFGHJKLMNPRSTUVYZ23456789'; // karışabilen harf ve rakamlar yok
const VIEW = 70; // köyde bundan uzaktaki yaratıklar gönderilmez (veri az gitsin)
const WORLD = 112, SAFE = 22;
const DUNGEON = { x: 600, z: 0, r: 27, max: 50 };

// ---------- Büyük dünya (public/genis.js ile aynı olmalı) ----------
const WX = -330, WZ = 330, XMAX = 124, VR = 26;
const VILLAGES = [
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
const FOUND_COST = 5000, SBASE_COST = 8000;
const HOME_COST = { 2: 1500, 3: 3000, 4: 6000, 5: 10000 };
const ARMY = {
  savasci: { name: 'Savaşçı', price: 150, hp: 170, dmg: 13, speed: 5, range: 0, cd: 0.9 },
  okcu: { name: 'Okçu', price: 200, hp: 100, dmg: 12, speed: 5, range: 15, cd: 1 },
  buyucu: { name: 'Büyücü', price: 300, hp: 110, dmg: 16, speed: 4.6, range: 12, cd: 1.2 },
};
const armyCap = (hl) => 3 + 3 * hl;
// Köylüler: sınıf başına can, hasar, menzil (0 = yakın dövüş)
const NPCS = {
  savasci: { hp: 130, dmg: 11, speed: 3.9, range: 0, rate: 1.1 },
  okcu: { hp: 85, dmg: 9, speed: 3.6, range: 14, rate: 1.5 },
  buyucu: { hp: 80, dmg: 14, speed: 3.4, range: 11, rate: 1.8 },
};
const NPC_NAMES = { savasci: 'Köylü Savaşçı', okcu: 'Köylü Okçu', buyucu: 'Köylü Büyücü' };
const NPC_OUTFITS = ['kizil', 'gece', 'kral', 'ejder', 'gece'];
const MINE_IN = { x: 98, z: -318 };
const MINE = { x: 900, z: 0, hw: 19, hd: 13, rocket: { x: 900, z: -3 }, exit: { x: 900, z: 10.5 } };
const SPACE = { x: 1500, z: 0, r: 140, pad: 18 };
const ROCKETS = { maden: { price: 0, wait: 3 }, tasiyici: { price: 800, wait: 2.5 }, ay: { price: 2500, wait: 1.8 }, yildiz: { price: 6000, wait: 1 } };
const SUITS = {
  astro0: { price: 0, armor: 0.15 }, astro1: { price: 800, armor: 0.3 }, astro2: { price: 2000, armor: 0.45 },
  astro3: { price: 5000, armor: 0.6 }, astro4: { price: 10000, armor: 0.75 },
};
const DOOR = { x: 600, z: -26.5 };
const SEC_BOSS = ['lord', 'ejderha', 'devgolem', 'buzdevi', 'ahtapot'];
const SEC_NAME = ['Zindan Efendisi', 'Ejder Efendisi', 'Dev Efendi', 'Buz Efendisi', 'Derin Efendisi'];
const OLD_LAIRS = [[92, -92], [-92, -92], [-92, 92]];
// Dünyanın uzak köşelerindeki yeni patronlar ve yeni adaların patronları (rank: renk tonu)
const EXTRA_BOSSES = [
  { kind: 'buzdevi', name: 'Kış Devi', x: -290, z: -290, hp: 7000, dmg: 52, gold: 220, rank: 2 },
  { kind: 'yengec', name: 'Çöl Kralı', x: -295, z: 295, hp: 6500, dmg: 48, gold: 200, rank: 3 },
  { kind: 'orumcek', name: 'Gece Örümceği', x: 60, z: 300, hp: 7500, dmg: 54, gold: 240, rank: 4 },
  { kind: 'korsan', name: 'Batık Kaptan', x: -305, z: 0, hp: 8000, dmg: 58, gold: 260, rank: 1 },
  { kind: 'anka', name: 'Kül Ankası', x: -150, z: -310, hp: 9000, dmg: 62, gold: 300, rank: 2 },
  { kind: 'buzdevi', name: 'Kutup Devi', x: 275, z: -255, hp: 9000, dmg: 64, gold: 400, rank: 2 },
  { kind: 'yengec', name: 'Kar Yengeci', x: 290, z: -205, hp: 8200, dmg: 60, gold: 360, rank: 2 },
  { kind: 'anka', name: 'Lav Ankası', x: 345, z: 247, hp: 10500, dmg: 70, gold: 480, rank: 4 },
  { kind: 'korsan', name: 'Kızıl Korsan', x: 298, z: 203, hp: 9800, dmg: 68, gold: 440, rank: 4 },
  { kind: 'orumcek', name: 'Orman Anası', x: 212, z: 160, hp: 9500, dmg: 66, gold: 420, rank: 1 },
  { kind: 'ahtapot', name: 'Bataklık Kralı', x: 172, z: 118, hp: 11000, dmg: 72, gold: 500, rank: 1 },
];
const SPACE_TIERS = {
  ukolay: { kind: 'alien1', hp: 60, dmg: 9, speed: 3.4, gold: 4, count: 18, r: [28, 52], respawn: 6 },
  uorta: { kind: 'alien2', hp: 170, dmg: 17, speed: 3.9, gold: 12, count: 16, r: [56, 86], respawn: 10 },
  uzor: { kind: 'alien3', hp: 430, dmg: 30, speed: 4.3, gold: 26, count: 14, r: [92, 126], respawn: 15 },
};
const SPACE_BOSSES = [
  { kind: 'ufo', name: 'Ana Gemi', ang: 0.3, r: 108, hp: 12000, dmg: 70, gold: 500 },
  { kind: 'beyin', name: 'Dev Beyin', ang: 1.9, r: 112, hp: 14000, dmg: 74, gold: 600 },
  { kind: 'robot', name: 'Savaş Robotu', ang: 3.3, r: 104, hp: 16000, dmg: 78, gold: 700 },
  { kind: 'bocek', name: 'Kozmik Böcek', ang: 4.4, r: 114, hp: 18000, dmg: 82, gold: 800 },
  { kind: 'goz', name: 'Kara Delik Gözü', ang: 5.5, r: 110, hp: 22000, dmg: 90, gold: 1000 },
];
const zoneOf = (e) => (e.dungeon ? 'dungeon' : e.zone || '');

const upgradeCost = (lvl) => Math.round(15 * Math.pow(lvl, 1.4));
const maxHp = (p) => CLASSES[p.cls].hp + 14 * (p.wl - 1);
const damage = (p) => Math.round(CLASSES[p.cls].dmg * (1 + 0.38 * (p.wl - 1)));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const rand = (a, b) => a + Math.random() * (b - a);

// ---------- Kayıt ----------
// İnternetteki sunucunun diski silinebildiği için kayıt, imzalı olarak oyuncuda da saklanır
const SAVE_SECRET = typeof process === 'undefined' ? '' : process.env.KAYIT_ANAHTARI || '';
const sign = (key, data) => crypto.createHmac('sha256', SAVE_SECRET).update(key + '\n' + data).digest('hex');
// İmzası tutmayan (elle değiştirilmiş) kayıt kabul edilmez
function restore(key, copy) {
  if (!SAVE_SECRET || typeof copy?.data !== 'string' || typeof copy.sig !== 'string') return null;
  const right = Buffer.from(sign(key, copy.data)), given = Buffer.from(copy.sig);
  if (right.length !== given.length || !crypto.timingSafeEqual(right, given)) return null;
  return JSON.parse(copy.data);
}
let saves = {};
try { saves = JSON.parse(fs.readFileSync(SAVE_FILE, 'utf8')); } catch {}
let dirty = false;
function store(p) {
  saves[p.key] = {
    gold: p.gold, wl: p.wl, best: p.best, owned: p.owned, outfit: p.outfit, ships: p.ships, ship: p.ship,
    home: p.home, hl: p.hl, vill: p.vill, army: p.army, rockets: p.rockets, rocket: p.rocket, suits: p.suits, suit: p.suit,
    dsec: p.dsec, chain: p.chain, sbase: p.sbase,
  };
  dirty = true;
  if (SAVE_SECRET) {
    const data = JSON.stringify(saves[p.key]);
    send(p, { t: 'save', data, sig: sign(p.key, data) });
  }
}
function flush() {
  if (!dirty) return;
  dirty = false;
  fs.writeFile(SAVE_FILE, JSON.stringify(saves), (e) => { if (e) console.error('Kayıt hatası:', e.message); });
}
setInterval(flush, 3000);

// ---------- Dünya ----------
// Her odanın kendi oyuncuları, yaratıkları ve zindanı var. '' kodlu oda herkese açık köy.
const rooms = new Map();
let world, players, monsters, dungeon; // şu an üzerinde işlem yapılan oda
let nextId = 1;
function use(room) {
  world = room;
  ({ players, monsters, dungeon } = room);
}
function createRoom(code) {
  const room = { code, players: new Map(), monsters: new Map(), shots: [], dungeon: { level: 0, wait: 0, done: false, sec: 1, door: false }, owners: {}, empty: 0 };
  rooms.set(code, room);
  use(room);
  populate();
  return room;
}
function newCode() {
  let code;
  do code = Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join('');
  while (rooms.has(code));
  return code;
}
// Oyuncuyu bulur ve işlemler onun odasında yapılsın diye o odayı seçer
function findPlayer(id) {
  for (const room of rooms.values()) {
    const p = room.players.get(id);
    if (p) { use(room); return p; }
  }
  return null;
}
const allPlayers = () => [...rooms.values()].flatMap((room) => [...room.players.values()]);

function addMonster(m) {
  m.id = nextId++;
  m.max = m.hp;
  m.hx = m.x; m.hz = m.z;
  m.cd = 0; m.shootCd = 1.5; m.dead = 0; m.ry = rand(0, 6.28); m.swing = m.swing || 0;
  if (m.isl === undefined) m.isl = -1;
  monsters.set(m.id, m);
  return m;
}
function addNpc(v, cls, x, z) {
  const base = NPCS[cls], mult = 1 + 0.45 * (v.lv - 1);
  return addMonster({
    tier: 'koylu', kind: cls, cls, wl: 1, outfit: NPC_OUTFITS[v.id % 5], name: NPC_NAMES[cls], village: v.id, x, z,
    hp: Math.round(base.hp * mult), dmg: Math.round(base.dmg * mult), speed: base.speed, range: base.range, rate: base.rate,
    gold: 6 + 4 * v.lv, respawn: 1e9, dungeon: false, sight: 15, leash: 40,
  });
}
function addAlly(p, cls) {
  const U = ARMY[cls], mult = 1 + 0.3 * (p.hl - 1);
  return addMonster({
    tier: 'dost', kind: cls, cls, wl: 1 + (p.hl - 1) * 5, outfit: 'zumrut', name: `${p.name} - ${U.name}`, ally: p.id,
    x: p.home.x + rand(-4, 4), z: p.home.z + rand(2, 6), hp: Math.round(U.hp * mult), dmg: Math.round(U.dmg * mult),
    speed: U.speed, range: U.range, rate: U.cd, gold: 0, respawn: 20, dungeon: false,
  });
}
// Köy büyüyünce askerlerin canı ve hasarı da artar
function refreshAllies(p) {
  const mult = 1 + 0.3 * (p.hl - 1);
  for (const a of monsters.values()) {
    if (a.ally !== p.id) continue;
    const U = ARMY[a.cls];
    a.max = a.hp = Math.round(U.hp * mult);
    a.dmg = Math.round(U.dmg * mult);
    a.wl = 1 + (p.hl - 1) * 5;
  }
}
function populate() {
  for (const [tier, t] of Object.entries(TIERS)) {
    for (let i = 0; i < t.count; i++) {
      const a = (i / t.count) * Math.PI * 2 + rand(-0.15, 0.15);
      const r = rand(t.r[0], t.r[1]);
      addMonster({ tier, kind: tier, x: Math.cos(a) * r, z: Math.sin(a) * r, hp: t.hp, dmg: t.dmg, speed: t.speed, gold: t.gold, respawn: t.respawn, dungeon: false });
    }
  }
  for (const b of BOSSES) {
    addMonster({ tier: 'extra', kind: b.kind, name: b.name, x: b.x, z: b.z, hp: b.hp, dmg: b.dmg, speed: 4.2, gold: b.gold || 50, respawn: b.gold ? 90 : 60, dungeon: false, isl: islandOf(b.x, b.z) });
  }
  populateWorld();
}
// Büyük dünya: yeni patronlar, uzak yaratıklar, köy halkı ve uzay
function populateWorld() {
  for (const b of EXTRA_BOSSES) {
    addMonster({ tier: 'extra', kind: b.kind, name: b.name, x: b.x, z: b.z, hp: b.hp, dmg: b.dmg, speed: 4.4, gold: b.gold, respawn: 100, dungeon: false, rank: b.rank, isl: islandOf(b.x, b.z) });
  }
  // Köylerden, yuvalardan ve madenden uzak yerlere güçlü yaratıklar
  const far = [];
  for (let tries = 0; far.length < 110 && tries < 4000; tries++) {
    const x = rand(WX + 12, 104), z = rand(-WZ + 12, WZ - 12);
    if (Math.hypot(x, z) < 105) continue;
    if (VILLAGES.some((v) => Math.hypot(x - v.x, z - v.z) < 48)) continue;
    if ([...OLD_LAIRS, ...EXTRA_BOSSES.filter((b) => b.x < 150).map((b) => [b.x, b.z]), [MINE_IN.x, MINE_IN.z]].some(([a, b]) => Math.hypot(x - a, z - b) < 40)) continue;
    far.push([x, z]);
  }
  far.forEach(([x, z], i) => {
    const hard = i % 3 === 0, t = TIERS[hard ? 'zor' : 'orta'];
    addMonster({ tier: hard ? 'zor' : 'orta', kind: hard ? 'zor' : 'orta', x, z, hp: Math.round(t.hp * 1.9), dmg: Math.round(t.dmg * 1.5), speed: t.speed, gold: t.gold * 2, respawn: t.respawn, dungeon: false });
  });
  // Köy halkı: köyün içinde ve etrafında
  for (const v of VILLAGES) {
    const inside = ['savasci', 'savasci', 'savasci', 'savasci', 'okcu', 'okcu', 'okcu', 'buyucu', 'buyucu'];
    inside.forEach((cls, i) => {
      const a = (i / inside.length) * Math.PI * 2 + rand(-0.2, 0.2), r = rand(4, 11);
      addNpc(v, cls, v.x + Math.cos(a) * r, v.z + Math.sin(a) * r);
    });
    ['savasci', 'savasci', 'savasci', 'okcu', 'okcu'].forEach((cls, i) => {
      const a = (i / 5) * Math.PI * 2 + rand(-0.3, 0.3), r = rand(30, 40);
      addNpc(v, cls, v.x + Math.cos(a) * r, v.z + Math.sin(a) * r);
    });
  }
  // Uzay: uzaylılar ve patronları
  for (const [tier, t] of Object.entries(SPACE_TIERS)) {
    for (let i = 0; i < t.count; i++) {
      const a = (i / t.count) * Math.PI * 2 + rand(-0.15, 0.15), r = rand(t.r[0], t.r[1]);
      addMonster({ tier, kind: t.kind, zone: 'space', x: SPACE.x + Math.cos(a) * r, z: SPACE.z + Math.sin(a) * r, hp: t.hp, dmg: t.dmg, speed: t.speed, gold: t.gold, respawn: t.respawn, dungeon: false });
    }
  }
  for (const b of SPACE_BOSSES) {
    addMonster({ tier: 'extra', kind: b.kind, name: b.name, zone: 'space', x: SPACE.x + Math.cos(b.ang) * b.r, z: SPACE.z + Math.sin(b.ang) * b.r, hp: b.hp, dmg: b.dmg, speed: 4.6, gold: b.gold, respawn: 120, dungeon: false });
  }
}

function send(p, event) {
  if (p.res) p.res.write(`data: ${JSON.stringify(event)}\n\n`);
}
const toast = (p, text) => send(p, { t: 'msg', text });

// zone: '' dünya, 'mine' maden, 'space' uzay · isl: hangi adada (-1 anakara)
function teleport(p, x, z, inDungeon, zone = '', isl = -1) {
  p.x = x; p.z = z; p.dungeon = inDungeon; p.zone = zone; p.isl = isl; p.sailing = false; p.launch = null; p.tp++;
}
// Kendi köyün varsa orada, yoksa baştaki köyde yeniden doğarsın
const toVillage = (p) => (p.home ? teleport(p, p.home.x + rand(-3, 3), p.home.z + rand(3, 7), false) : teleport(p, rand(-5, 5), rand(4, 10), false));
const toSpacePad = (p) => teleport(p, SPACE.x + rand(-3, 3), SPACE.z + rand(3, 8), false, 'space');
const respawn = (p) => (p.zone === 'space' ? toSpacePad(p) : toVillage(p));

// Roket: geri sayımdan sonra uzaya ya da dünyaya götürür
function startLaunch(p, to) {
  const wait = ROCKETS[p.rocket || 'maden'].wait;
  p.launch = { t: wait, to };
  send(p, { t: 'launch', time: wait });
  toast(p, 'Roket kalkıyor...');
}
function finishLaunch(p) {
  const to = p.launch.to;
  p.launch = null;
  if (to === 'space') {
    toSpacePad(p);
    toast(p, 'Uzaydasın! Astronot kıyafetin giyildi');
  } else {
    p.pad = null;
    teleport(p, MINE_IN.x + rand(-2, 2), MINE_IN.z + 8, false);
    toast(p, 'Dünyaya döndün');
  }
}

// Köyü işgal et: halkı kalkar, köy oyuncunun olur
function captureVillage(id, p, silent) {
  const V = VILLAGES[id];
  world.owners[id] = { name: p.name, key: p.key };
  for (const e of [...monsters.values()]) if (e.village === id) monsters.delete(e.id);
  if (silent) return;
  if (!p.vill.includes(id)) p.vill.push(id);
  const reward = 500 + 250 * V.lv;
  p.gold += reward;
  store(p);
  for (const q of players.values()) toast(q, q === p ? `${V.name} köyünü işgal ettin! +${reward} altın` : `${p.name}, ${V.name} köyünü işgal etti!`);
}
function villageCheck(id, p) {
  if (world.owners[id]) return;
  for (const e of monsters.values()) if (e.village === id && !e.dead) return;
  captureVillage(id, p, false);
}

// ---------- Zindan ----------
const inDungeon = () => [...players.values()].filter((p) => p.dungeon && p.res);
function clearDungeon() {
  for (const m of monsters.values()) if (m.dungeon) monsters.delete(m.id);
  world.shots = world.shots.filter((s) => s.zone !== 'dungeon');
}
// Her 10 seviyede iskeletler bir rütbe atlar
const RANKS = ['İskelet', 'Zehirli İskelet', 'Buz İskeleti', 'Alev İskeleti', 'Kan İskeleti'];
function spawnWave() {
  const L = dungeon.level, S = dungeon.sec || 1;
  const rank = Math.floor((L - 1) / 10); // 0..4
  const boss = L % 10 === 0;
  // Sonraki bölümler daha serttir
  const hpMul = 1 + 0.9 * (S - 1), dmgMul = 1 + 0.6 * (S - 1);
  // Her seviyede hem can hem hasar artar; can üstel büyüdüğü için ileriler çok daha serttir
  const hp = (40 * Math.pow(1.075, L - 1) + 12 * (L - 1)) * hpMul;
  const dmg = (5 + 0.55 * (L - 1)) * dmgMul;
  const speed = Math.min(6.5, 3.2 + L * 0.07 + 0.2 * (S - 1));
  const rate = Math.max(0.5, 1.2 - L * 0.008 - 0.05 * (S - 1)); // iki vuruş arası (sn), giderek kısalır
  const wave = [];
  if (boss) {
    wave.push({
      tier: 'extra', kind: SEC_BOSS[S - 1], name: `${SEC_NAME[S - 1]} (Seviye ${L})`,
      hp: (400 + 120 * L + 4 * L * L) * hpMul, dmg: (14 + 1.2 * L) * dmgMul, speed,
    });
  }
  // Patron seviyelerinde 20'den sonra yanında iskeletler de gelir
  const count = boss ? Math.floor(L / 10) - 1 : Math.min(3 + Math.floor((L - 1) / 4), 10);
  // 11. seviyeden sonra bazıları iskelet yerine taş golem: ağır ama çok dayanıklı
  const golems = boss ? 0 : rank;
  for (let i = 0; i < count; i++) {
    wave.push(i < golems
      ? { tier: 'zindan', kind: 'zor', name: 'Zindan Golemi', hp: hp * 2.2, dmg: dmg * 1.5, speed: speed * 0.75 }
      : { tier: 'zindan', kind: 'iskelet', name: RANKS[rank], rank, hp, dmg, speed });
  }
  wave.forEach((m, i) => {
    const a = Math.PI + (i + 0.5) / wave.length * Math.PI; // oyuncuların karşı tarafı
    addMonster({
      ...m, hp: Math.round(m.hp), dmg: Math.round(m.dmg), rate,
      x: DUNGEON.x + Math.cos(a) * 18, z: DUNGEON.z + Math.sin(a) * 18,
      gold: 0, respawn: 0, dungeon: true,
    });
  });
}
function updateDungeon(dt) {
  const inside = inDungeon();
  if (!inside.length) {
    if (dungeon.level) { dungeon.level = 0; dungeon.done = false; dungeon.door = false; clearDungeon(); }
    return;
  }
  if (!dungeon.level) {
    dungeon.level = 1; dungeon.wait = 3; dungeon.done = false; dungeon.door = false; clearDungeon();
    dungeon.sec = Math.min(5, Math.max(1, inside[0].dsec || 1)); // en son açtığın bölümden başlarsın
    for (const p of inside) toast(p, `Bölüm ${dungeon.sec} / 5`);
  }
  // Bölüm bitince kuzey duvarda kapı açılır; kapıdan geçen herkes sonraki bölüme gider
  if (dungeon.door) {
    if (inside.some((p) => dist(p, DOOR) < 3.5)) {
      dungeon.sec++; dungeon.level = 1; dungeon.wait = 4; dungeon.door = false;
      clearDungeon();
      for (const p of inside) { teleport(p, DUNGEON.x + rand(-4, 4), DUNGEON.z + 18, true); toast(p, `Bölüm ${dungeon.sec} / 5 başladı!`); }
    }
    return;
  }
  if (dungeon.wait > 0) {
    dungeon.wait -= dt;
    if (dungeon.wait <= 0) {
      if (dungeon.done) { inside.forEach(toVillage); dungeon.level = 0; dungeon.done = false; }
      else spawnWave();
    }
    return;
  }
  if ([...monsters.values()].some((m) => m.dungeon)) return;
  const L = dungeon.level;
  const reward = L === DUNGEON.max ? 500 : 50;
  for (const p of inside) {
    p.gold += reward;
    p.best = Math.max(p.best, L);
    p.hp = Math.min(maxHp(p), p.hp + maxHp(p) * 0.25);
    store(p);
    toast(p, L === DUNGEON.max ? `Bölüm ${dungeon.sec} bitti! +${reward} altın` : `Seviye ${L} tamam! +${reward} altın`);
  }
  if (L === DUNGEON.max && dungeon.sec < 5) {
    dungeon.door = true;
    for (const p of inside) {
      p.dsec = Math.max(p.dsec, dungeon.sec + 1);
      store(p);
      toast(p, 'KAPI AÇILDI! Kuzey duvardaki kapıdan geç');
    }
  } else if (L === DUNGEON.max) {
    // 5 bölüm de bitti: büyük ödül (ilk kez)
    for (const p of inside) {
      if (!p.chain) { p.chain = true; p.gold += 10000; toast(p, 'ZİNDANI BİTİRDİN! 5 bölümün hepsi tamam: +10000 altın'); }
      else toast(p, 'ZİNDANI BİTİRDİN!');
      store(p);
    }
    dungeon.done = true; dungeon.wait = 8;
  } else { dungeon.level++; dungeon.wait = 4; }
}

// ---------- Savaş ----------
function hit(p, m, amount) {
  if (m.dead) return;
  m.hp -= amount;
  m.target = p.id;
  send(p, { t: 'dmg', x: m.x, z: m.z, n: amount });
  if (m.hp > 0) return;
  // Extra zor yaratıkta yakındaki herkes ödül alır
  const winners = m.tier === 'extra' && !m.dungeon
    ? [...players.values()].filter((q) => q === p || (zoneOf(q) === zoneOf(m) && dist(q, m) < 25))
    : [p];
  if (m.gold) for (const q of winners) { q.gold += m.gold; store(q); toast(q, `+${m.gold} altın`); }
  if (m.dungeon) monsters.delete(m.id);
  else {
    m.dead = m.respawn; m.hp = 0;
    if (m.village !== undefined) villageCheck(m.village, p);
  }
}

function attack(p, ry) {
  if (p.sailing || p.launch) return;
  const c = CLASSES[p.cls];
  const now = Date.now() / 1000;
  if (now - p.lastAtk < c.cd - 0.05) return;
  p.lastAtk = now;
  p.swing++;
  if (Number.isFinite(ry)) p.ry = ry;

  const fx = Math.sin(p.ry), fz = Math.cos(p.ry);
  const near = [];
  let warn = false;
  for (const m of monsters.values()) {
    if (m.dead || m.ally !== undefined || zoneOf(m) !== zoneOf(p)) continue;
    const size = m.tier === 'extra' ? 2.5 : 0.5;
    const d = dist(p, m);
    if (d - size > c.range) continue;
    // Köylülere ancak kendi köyü olan saldırabilir
    if (m.village !== undefined && !p.home) { warn = true; continue; }
    const facing = d < 0.1 ? 1 : ((m.x - p.x) * fx + (m.z - p.z) * fz) / d;
    near.push({ m, d, score: d - facing * 6, facing });
  }
  if (warn && !near.length && now - (p.warnAt || 0) > 4) {
    p.warnAt = now;
    toast(p, `Köyü işgal etmek için önce kendi köyünü kurmalısın (${FOUND_COST} altın)`);
  }
  near.sort((a, b) => a.score - b.score);
  const first = near[0];
  if (first) p.ry = Math.atan2(first.m.x - p.x, first.m.z - p.z);

  const end = first
    ? { x: first.m.x, z: first.m.z }
    : { x: p.x + fx * c.range, z: p.z + fz * c.range };
  if (p.cls !== 'savasci') {
    for (const q of players.values()) {
      if (zoneOf(q) === zoneOf(p)) send(q, { t: 'shot', cls: p.cls, a: { x: p.x, z: p.z }, b: end });
    }
  }
  if (!first) return;
  const amount = damage(p);
  hit(p, first.m, amount);
  for (const n of near.slice(1)) {
    // Savaşçı önündekilerin hepsine, büyücü patlama alanındakilere vurur
    if (p.cls === 'savasci' && n.facing > 0.3) hit(p, n.m, amount);
    if (p.cls === 'buyucu' && dist(n.m, first.m) < 4) hit(p, n.m, Math.round(amount * 0.6));
  }
}

// Yaratığın verdiği hasar; kıyafet bir kısmını engeller
function hurt(p, amount) {
  const armor = p.zone === 'space' ? SUITS[p.suit].armor : OUTFITS[p.outfit].armor;
  const n = Math.max(1, Math.round(amount * (1 - armor)));
  p.hp -= n;
  send(p, { t: 'hurt', n });
  if (p.hp > 0) return;
  toast(p, p.zone === 'space' ? 'Öldün! Uzay istasyonunda yeniden doğdun.' : 'Öldün! Köyde yeniden doğdun.');
  respawn(p);
  p.hp = maxHp(p);
}
// Hasar bir oyuncuya ya da askere gidebilir
function harm(target, amount) {
  if (target.ally === undefined) return hurt(target, amount);
  if (target.dead) return;
  target.hp -= amount;
  if (target.hp <= 0) { target.hp = 0; target.dead = target.respawn; target.target = null; }
}

// Patron, hedefin o anki yerine atış yapar; kaçan kurtulur
function shoot(m, target) {
  const t = THROWS[m.kind];
  const time = 0.35 + dist(m, target) / t.speed;
  world.shots.push({ x: target.x, z: target.z, time, dmg: m.dmg * t.power, radius: t.radius, zone: zoneOf(m) });
  m.shootCd = t.every;
  m.cd = Math.max(m.cd, 0.8);
  m.ry = Math.atan2(target.x - m.x, target.z - m.z);
  for (const p of players.values()) {
    if (zoneOf(p) === zoneOf(m)) send(p,{ t: 'boss', id: m.id, kind: t.kind, a: { x: m.x, z: m.z }, b: { x: target.x, z: target.z }, time, radius: t.radius });
  }
}

function updateShots(dt) {
  world.shots = world.shots.filter((s) => {
    s.time -= dt;
    if (s.time > 0) return true;
    for (const p of players.values()) {
      if (p.res && !p.sailing && zoneOf(p) === s.zone && dist(p, s) <= s.radius) hurt(p, s.dmg);
    }
    return false;
  });
}

// Güvenli bölgeler: baştaki köy, iskeleler, kendi köyün, işgal ettiğin köyler, uzay istasyonu ve yerleşkesi
function safe(p) {
  const zone = p.zone || '';
  if (zone === 'space') return dist(p, SPACE) <= SPACE.pad || (!!p.sbase && dist(p, p.sbase) <= 14);
  if (zone) return true;
  if (Math.hypot(p.x, p.z) <= SAFE) return true;
  if (SAFES.some((s) => dist(p, s) <= s.r)) return true;
  if (p.home && dist(p, p.home) <= 22) return true;
  return p.vill.some((id) => dist(p, VILLAGES[id]) <= VR);
}

// Asker: sahibini izler, yakındaki düşmanlara saldırır
function updateAlly(m, dt) {
  const owner = players.get(m.ally);
  if (!owner) { monsters.delete(m.id); return; }
  m.cd -= dt;
  const near = m.range ? m.range * 0.8 : 1.8;
  const here = owner.res && !owner.zone && !owner.dungeon && !owner.sailing && owner.isl < 0 && dist(owner, m) < 80;
  let t = monsters.get(m.target);
  if (!t || t.dead || t.ally !== undefined || zoneOf(t) !== '' || t.isl !== -1 || dist(t, m) > 30) { t = null; m.target = null; }
  if (!t && here) {
    let best = 17;
    for (const e of monsters.values()) {
      if (e.dead || e.ally !== undefined || zoneOf(e) !== '' || e.isl !== -1) continue;
      const d = dist(e, m);
      if (d < best) { best = d; t = e; }
    }
    m.target = t ? t.id : null;
  }
  const goal = t || (here ? owner : { x: m.hx, z: m.hz });
  const d = dist(m, goal);
  if (d > (t ? near : here ? 5 : 0.5)) {
    const step = Math.min(d, m.speed * (!t && d > 14 ? 1.7 : 1) * dt);
    m.x += ((goal.x - m.x) / d) * step;
    m.z += ((goal.z - m.z) / d) * step;
    m.ry = Math.atan2(goal.x - m.x, goal.z - m.z);
  }
  if (t && m.cd <= 0 && d <= (m.range || 2.2)) {
    m.cd = m.rate;
    m.swing++;
    m.ry = Math.atan2(t.x - m.x, t.z - m.z);
    if (m.range) for (const q of players.values()) if (!zoneOf(q)) send(q, { t: 'shot', cls: m.cls, a: { x: m.x, z: m.z }, b: { x: t.x, z: t.z } });
    hit(owner, t, m.dmg);
  }
  m.x = Math.max(WX, Math.min(108, m.x));
  m.z = Math.max(-WZ, Math.min(WZ, m.z));
  if (!t && d < 1 && m.hp < m.max) m.hp = Math.min(m.max, m.hp + m.max * 0.1 * dt);
}

function updateMonsters(dt) {
  const allies = [...monsters.values()].filter((a) => a.ally !== undefined && !a.dead);
  for (const m of monsters.values()) {
    if (m.dead) {
      m.dead -= dt;
      if (m.dead <= 0) { m.dead = 0; m.hp = m.max; m.x = m.hx; m.z = m.hz; m.target = null; }
      continue;
    }
    if (m.ally !== undefined) { updateAlly(m, dt); continue; }
    m.cd -= dt;
    m.shootCd -= dt;
    const boss = m.tier === 'extra';
    const sight = m.sight || (m.dungeon ? 100 : boss ? 18 : 12);
    const leash = m.leash || (m.dungeon ? 100 : boss ? 26 : 30);
    const zone = zoneOf(m);
    // Köylüler kendi köyü olmayan oyunculara dokunmaz
    const valid = (p) => p && p.res && !p.sailing && zoneOf(p) === zone
      && (m.dungeon || (!safe(p) && Math.hypot(p.x - m.hx, p.z - m.hz) < leash))
      && (m.village === undefined || p.home);
    const okAlly = (a) => a && !a.dead && zone === '' && Math.hypot(a.x - m.hx, a.z - m.hz) < leash;
    const ok = (q) => q && (q.ally !== undefined ? okAlly(q) : valid(q));
    let target = players.get(m.target) || monsters.get(m.target);
    if (!ok(target)) {
      target = null;
      let best = sight;
      for (const p of players.values()) {
        if (valid(p) && dist(p, m) < best) { best = dist(p, m); target = p; }
      }
      for (const a of allies) {
        if (okAlly(a) && dist(a, m) < best) { best = dist(a, m); target = a; }
      }
      m.target = target ? target.id : null;
    }
    if (boss && target && m.shootCd <= 0 && dist(target, m) < 24) shoot(m, target);
    const reach = m.range ? m.range * 0.8 : boss ? 4 : 1.8;
    const goal = target || { x: m.hx, z: m.hz };
    const d = dist(m, goal);
    if (d > (target ? reach : 0.5)) {
      const step = Math.min(d, m.speed * (target ? 1 : 0.6) * dt);
      m.x += ((goal.x - m.x) / d) * step;
      m.z += ((goal.z - m.z) / d) * step;
      m.ry = Math.atan2(goal.x - m.x, goal.z - m.z);
    }
    if (target && m.cd <= 0 && d <= (m.range || reach) + 0.05) {
      m.cd = boss ? 1.6 : m.rate || 1.2;
      m.swing++;
      m.ry = Math.atan2(target.x - m.x, target.z - m.z);
      if (m.range) for (const q of players.values()) if (q.res && zoneOf(q) === zone) send(q, { t: 'shot', cls: m.cls, a: { x: m.x, z: m.z }, b: { x: target.x, z: target.z } });
      const tp = target.tp;
      harm(target, m.dmg);
      if (target.tp !== tp || target.dead) m.target = null; // öldü
    }
    // Yaratıklar denize giremez
    if (m.zone === 'space') {
      const far = dist(m, SPACE);
      if (far > SPACE.r - 6) {
        m.x = SPACE.x + (m.x - SPACE.x) * (SPACE.r - 6) / far;
        m.z = SPACE.z + (m.z - SPACE.z) * (SPACE.r - 6) / far;
      }
    } else if (!m.dungeon) {
      if (m.isl < 0) m.x = Math.min(108, m.x);
      else {
        const S = ISLANDS[m.isl], far = dist(m, S);
        if (far > S.r - 4) {
          m.x = S.x + (m.x - S.x) * (S.r - 4) / far;
          m.z = S.z + (m.z - S.z) * (S.r - 4) / far;
        }
      }
    }
    if (!target && !m.dungeon && d < 1) m.hp = Math.min(m.max, m.hp + m.max * 0.2 * dt);
  }
}

// ---------- Döngü ----------
const TICK = 1 / 15;
const r1 = (n) => Math.round(n * 10) / 10;
function tickRoom() {
  updateDungeon(TICK);
  updateMonsters(TICK);
  updateShots(TICK);
  for (const p of players.values()) {
    const rest = !p.dungeon && safe(p);
    p.hp = Math.min(maxHp(p), p.hp + maxHp(p) * (rest ? 0.2 : 0.008) * TICK);
    // Fırlatma geri sayımı
    if (p.launch && (p.launch.t -= TICK) <= 0) finishLaunch(p);
    // Köy, işgal edilen köyler ve uzay yerleşkesi dakikada bir gelir getirir
    if (p.res && (p.inc += TICK) >= 60) {
      p.inc = 0;
      const income = (p.home ? p.hl * 5 : 0) + p.vill.length * 10 + (p.sbase ? 20 : 0);
      if (income) { p.gold += income; store(p); toast(p, `Köy geliri: +${income} altın`); }
    }
  }
  const list = [...players.values()].filter((p) => p.res);
  const homes = list.filter((p) => p.home).map((p) => ({ x: p.home.x, z: p.home.z, hl: p.hl, name: p.name }));
  const owners = Object.fromEntries(Object.entries(world.owners).map(([id, o]) => [id, o.name]));
  for (const me of list) {
    const myZone = zoneOf(me);
    send(me, {
      t: 'state',
      me: {
        x: r1(me.x), z: r1(me.z), tp: me.tp, hp: Math.ceil(me.hp), max: maxHp(me), gold: me.gold, wl: me.wl,
        dmg: damage(me), cost: me.wl < MAX_WEAPON ? upgradeCost(me.wl) : null,
        dungeon: me.dungeon, best: me.best, swing: me.swing, outfit: me.outfit, owned: me.owned,
        ships: me.ships, ship: me.ship, sailing: me.sailing,
        zone: myZone, isl: me.isl, home: me.home, hl: me.hl, hcost: me.hl < 5 ? HOME_COST[me.hl + 1] : null, cap: armyCap(me.hl),
        army: me.army, vill: me.vill, rockets: me.rockets, rocket: me.rocket, suits: me.suits, suit: me.suit,
        pad: me.pad, sbase: me.sbase, chain: me.chain, dsec: me.dsec, launch: me.launch ? Math.ceil(me.launch.t) : 0,
      },
      players: list.filter((p) => p !== me && zoneOf(p) === myZone).map((p) => ({
        id: p.id, name: p.name, cls: p.cls, x: r1(p.x), z: r1(p.z), ry: r1(p.ry),
        hp: Math.ceil(p.hp), max: maxHp(p), swing: p.swing, wl: p.wl, outfit: p.zone === 'space' ? p.suit : p.outfit, ship: p.sailing ? p.ship : '',
      })),
      monsters: [...monsters.values()].filter((m) => !m.dead && zoneOf(m) === myZone && (m.dungeon || dist(me, m) < VIEW)).map((m) => {
        const o = { id: m.id, kind: m.kind, tier: m.tier, name: m.name, x: r1(m.x), z: r1(m.z), ry: r1(m.ry), hp: Math.ceil(m.hp), max: m.max, swing: m.swing, rank: m.rank };
        if (m.cls) {
          o.cls = m.cls; o.wl = m.wl; o.outfit = m.outfit;
          o.ally = m.ally !== undefined ? 1 : 0;
          o.nt = m.village !== undefined && !me.home ? 1 : 0;
        }
        return o;
      }),
      dungeon: me.dungeon ? { level: dungeon.level, wait: Math.max(0, Math.ceil(dungeon.wait)), done: dungeon.done, sec: dungeon.sec, door: dungeon.door } : null,
      homes,
      owners,
      pads: myZone === 'space' ? list.filter((p) => p.pad && p.zone === 'space').map((p) => ({ x: p.pad.x, z: p.pad.z, id: p.pad.id })) : [],
      bases: myZone === 'space' ? list.filter((p) => p.sbase).map((p) => ({ x: p.sbase.x, z: p.sbase.z })) : [],
      online: list.length,
    });
  }
}
setInterval(() => {
  for (const room of rooms.values()) {
    // Boş oda dondurulur; kod verilmiş oda 5 dakika boş kalırsa silinir
    if (!room.players.size) {
      room.empty += TICK;
      if (room.code && room.empty > 300) rooms.delete(room.code);
      continue;
    }
    room.empty = 0;
    use(room);
    tickRoom();
  }
}, TICK * 1000);

createRoom('');

// ---------- İstekler ----------
function join(body) {
  const cls = body.cls;
  if (!Object.hasOwn(CLASSES, cls)) return { error: 'Sınıf seçilmedi' };
  const name = String(body.name || '').replace(/[<>]/g, '').trim().slice(0, 16) || 'Kahraman';
  const key = `${String(body.uid || '').slice(0, 40)}|${name.toLocaleLowerCase('tr')}|${cls}`;
  // Aynı karakter tekrar girerse eskisini çıkar
  for (const room of rooms.values()) {
    for (const old of room.players.values()) if (old.key === key) { old.res?.end(); room.players.delete(old.id); }
  }
  if (allPlayers().length >= MAX_PLAYERS) return { error: 'Sunucu dolu, biraz sonra dene' };
  const wanted = String(body.room || '').trim().toUpperCase();
  let room;
  if (wanted === 'YENI') {
    if (rooms.size > MAX_ROOMS) return { error: 'Çok fazla oda açık, biraz sonra dene' };
    room = createRoom(newCode());
  } else {
    room = rooms.get(wanted);
    if (!room) return { error: 'Bu kodda bir oda yok' };
  }
  use(room);
  const s = Object.hasOwn(saves, key) ? saves[key] : restore(key, body.save) || {};
  const owned = Array.isArray(s.owned) ? s.owned.filter((id) => Object.hasOwn(OUTFITS, id)) : [];
  if (!owned.includes('baslangic')) owned.unshift('baslangic');
  const ships = Array.isArray(s.ships) ? s.ships.filter((id) => Object.hasOwn(SHIPS, id)) : [];
  const p = {
    ships, ship: ships.includes(s.ship) ? s.ship : ships[0] || '', sailing: false,
    owned, outfit: owned.includes(s.outfit) ? s.outfit : 'baslangic',
    id: nextId++, secret: crypto.randomBytes(16).toString('hex'), key, name, cls,
    gold: s.gold || 0, wl: s.wl || 1, best: s.best || 0,
    x: 0, z: 8, ry: 0, tp: 1, dungeon: false, zone: '', isl: -1, lastAtk: 0, swing: 0, res: null,
    inc: 0, launch: null, pad: null, warnAt: 0,
  };
  // Köy, ordu, uzay bilgileri (eski kayıtlarda yoktur)
  const num = (v) => Number.isFinite(v);
  p.home = s.home && num(s.home.x) && num(s.home.z) ? { x: s.home.x, z: s.home.z } : null;
  p.hl = p.home ? Math.max(1, Math.min(5, Math.floor(s.hl) || 1)) : 1;
  p.army = { savasci: 0, okcu: 0, buyucu: 0 };
  if (p.home && s.army) for (const k of Object.keys(p.army)) p.army[k] = Math.max(0, Math.min(40, Math.floor(s.army[k]) || 0));
  p.vill = [];
  for (const id of Array.isArray(s.vill) ? s.vill : []) {
    // Başkası işgal ettiyse bu odada geçerli sayılmaz
    if (Number.isInteger(id) && VILLAGES[id] && (!world.owners[id] || world.owners[id].key === key) && !p.vill.includes(id)) p.vill.push(id);
  }
  p.rockets = Array.isArray(s.rockets) ? s.rockets.filter((id) => Object.hasOwn(ROCKETS, id)) : [];
  p.rocket = p.rockets.includes(s.rocket) ? s.rocket : p.rockets[0] || '';
  p.suits = Array.isArray(s.suits) ? s.suits.filter((id) => Object.hasOwn(SUITS, id)) : [];
  if (!p.suits.includes('astro0')) p.suits.unshift('astro0');
  p.suit = p.suits.includes(s.suit) ? s.suit : 'astro0';
  p.dsec = Math.max(1, Math.min(5, Math.floor(s.dsec) || 1));
  p.chain = !!s.chain;
  p.sbase = s.sbase && num(s.sbase.x) && num(s.sbase.z) ? { x: s.sbase.x, z: s.sbase.z } : null;
  toVillage(p);
  p.hp = maxHp(p);
  p.room = room;
  players.set(p.id, p);
  for (const id of p.vill) captureVillage(id, p, true);
  if (p.home) for (const k of Object.keys(p.army)) for (let i = 0; i < p.army[k]; i++) addAlly(p, k);
  setTimeout(() => { if (!p.res) room.players.delete(p.id); }, 10000);
  return { id: p.id, secret: p.secret, room: room.code };
}

function act(p, b) {
  switch (b.t) {
    case 'move': {
      if (b.tp !== p.tp || !Number.isFinite(b.x) || !Number.isFinite(b.z)) return {};
      if (p.launch) return {};
      let { x, z } = b;
      if (p.dungeon) {
        x = Math.max(DUNGEON.x - DUNGEON.r, Math.min(DUNGEON.x + DUNGEON.r, x));
        z = Math.max(DUNGEON.z - DUNGEON.r, Math.min(DUNGEON.z + DUNGEON.r, z));
      } else if (p.zone === 'mine') {
        x = Math.max(MINE.x - MINE.hw + 1, Math.min(MINE.x + MINE.hw - 1, x));
        z = Math.max(MINE.z - MINE.hd + 1, Math.min(MINE.z + MINE.hd - 1, z));
      } else if (p.zone === 'space') {
        const far = Math.hypot(x - SPACE.x, z - SPACE.z), max = SPACE.r - 3;
        if (far > max) { x = SPACE.x + (x - SPACE.x) * max / far; z = SPACE.z + (z - SPACE.z) * max / far; }
      } else if (p.sailing) {
        x = Math.max(115, Math.min(440, x));
        z = Math.max(-WZ, Math.min(WZ, z));
      } else if (p.isl >= 0) {
        // Yürüyerek denize açılınamaz: anakara ile ada arasında geçiş yok
        const S = ISLANDS[p.isl], far = Math.hypot(x - S.x, z - S.z);
        if (far > S.r) { x = S.x + (x - S.x) * S.r / far; z = S.z + (z - S.z) * S.r / far; }
        if (p.isl === 0) x = Math.max(237, x);
      } else {
        x = Math.max(WX, Math.min(XMAX, x));
        z = Math.max(-WZ, Math.min(WZ, z));
      }
      p.x = x; p.z = z;
      if (Number.isFinite(b.ry)) p.ry = b.ry;
      return {};
    }
    case 'attack':
      attack(p, b.ry);
      return {};
    case 'upgrade': {
      if (p.wl >= MAX_WEAPON) return { msg: 'Silahın en yüksek seviyede' };
      const cost = upgradeCost(p.wl);
      if (p.gold < cost) return { msg: `Altın yetmiyor (${cost} gerekli)` };
      p.gold -= cost; p.wl++; p.hp = maxHp(p); store(p);
      return { msg: `Silahın ${p.wl}. seviye oldu!` };
    }
    case 'outfit': {
      // İstekteki "id" oyuncu numarası olduğu için kıyafet "item" ile gelir
      if (!Object.hasOwn(OUTFITS, b.item)) return {};
      if (!p.owned.includes(b.item)) {
        const { price } = OUTFITS[b.item];
        if (p.gold < price) return { msg: `Altın yetmiyor (${price} gerekli)` };
        p.gold -= price;
        p.owned.push(b.item);
      }
      p.outfit = b.item;
      store(p);
      return { msg: 'Kıyafet giyildi' };
    }
    case 'buyship': {
      if (!Object.hasOwn(SHIPS, b.item)) return {};
      if (p.sailing) return { msg: 'Gemideyken değiştiremezsin' };
      const had = p.ships.includes(b.item);
      if (!had) {
        if (p.gold < SHIPS[b.item]) return { msg: `Altın yetmiyor (${SHIPS[b.item]} gerekli)` };
        p.gold -= SHIPS[b.item];
        p.ships.push(b.item);
      }
      p.ship = b.item;
      store(p);
      return { msg: had ? 'Gemi seçildi' : 'Gemin hazır! Doğudaki limana git' };
    }
    case 'sail': {
      if (p.dungeon || p.zone) return {};
      if (p.sailing) {
        const dock = DOCKS.find((d) => dist(p, d.boat) < 17);
        if (!dock) return { msg: 'İnmek için bir iskeleye yanaş' };
        teleport(p, dock.foot.x, dock.foot.z, false, '', dock.isl);
        return {};
      }
      const dock = DOCKS.find((d) => d.isl === p.isl && dist(p, d.foot) < 8);
      if (!dock) return {};
      if (!p.ship) return { msg: 'Önce marketten bir gemi al' };
      teleport(p, dock.boat.x, dock.boat.z, false);
      p.sailing = true;
      return {};
    }
    case 'dungeon':
      if (p.zone) return { msg: 'Önce buradan ayrıl' };
      if (p.dungeon) toVillage(p);
      else if (p.sailing) return { msg: 'Önce gemiden in' };
      else teleport(p, DUNGEON.x + rand(-4, 4), DUNGEON.z + 18, true);
      return {};
    // E tuşu: bulunduğun yere göre gemi, maden, roket
    case 'use': {
      if (p.dungeon || p.launch) return {};
      if (p.zone === 'mine') {
        if (dist(p, MINE.rocket) < 7) {
          if (!p.rockets.includes('maden')) {
            p.rockets.push('maden');
            if (!p.rocket) p.rocket = 'maden';
            store(p);
            toast(p, 'Madende eski bir roket buldun!');
          }
          startLaunch(p, 'space');
          return {};
        }
        if (dist(p, MINE.exit) < 5) { teleport(p, MINE_IN.x + rand(-2, 2), MINE_IN.z + 8, false); return {}; }
        return { msg: 'Rokete ya da merdivene yaklaş' };
      }
      if (p.zone === 'space') {
        if (p.pad && dist(p, p.pad) < 8) { startLaunch(p, 'earth'); return {}; }
        return { msg: p.pad ? 'Roketine yaklaş' : 'Önce Uzay Marketi\'nden bir roket al ve yere koy' };
      }
      if (!p.sailing && p.isl < 0 && dist(p, MINE_IN) < 9) {
        teleport(p, MINE.x + rand(-2, 2), MINE.z + 8, false, 'mine');
        return { msg: 'Madene girdin. Eski rokete yaklaş ve E tuşuna bas' };
      }
      return act(p, { ...b, t: 'sail' });
    }
    // ---------- Köy ve ordu ----------
    case 'found': {
      if (p.home) return { msg: 'Zaten bir köyün var' };
      if (p.zone || p.dungeon || p.sailing || p.isl >= 0) return { msg: 'Köy ancak anakarada kurulur' };
      if (p.gold < FOUND_COST) return { msg: `Altın yetmiyor (${FOUND_COST} gerekli)` };
      const blocked = Math.hypot(p.x, p.z) < 55 || p.x > 100 || p.x < WX + 25 || Math.abs(p.z) > WZ - 25
        || VILLAGES.some((v) => Math.hypot(p.x - v.x, p.z - v.z) < 65)
        || [...OLD_LAIRS, ...EXTRA_BOSSES.filter((e) => e.x < 150).map((e) => [e.x, e.z]), [MINE_IN.x, MINE_IN.z]].some(([a, c]) => Math.hypot(p.x - a, p.z - c) < 45)
        || [...players.values()].some((q) => q.home && dist(p, q.home) < 45);
      if (blocked) return { msg: 'Burada köy kurulamaz: köylerden, patron yuvalarından, madenden ve kıyıdan uzak, açık bir yer seç' };
      p.gold -= FOUND_COST;
      p.home = { x: r1(p.x), z: r1(p.z) };
      p.hl = 1;
      store(p);
      return { msg: 'Köyünü kurdun! Artık köyleri işgal edebilir ve ordu kurabilirsin' };
    }
    case 'hup': {
      if (!p.home) return { msg: 'Önce köyünü kur' };
      if (p.hl >= 5) return { msg: 'Köyün en yüksek seviyede' };
      const cost = HOME_COST[p.hl + 1];
      if (p.gold < cost) return { msg: `Altın yetmiyor (${cost} gerekli)` };
      p.gold -= cost;
      p.hl++;
      refreshAllies(p);
      store(p);
      return { msg: `Köyün ${p.hl}. seviye oldu! Ordu sınırı ${armyCap(p.hl)}` };
    }
    case 'army': {
      if (!Object.hasOwn(ARMY, b.item)) return {};
      if (!p.home) return { msg: 'Ordu kurmak için önce kendi köyünü kurmalısın' };
      const total = p.army.savasci + p.army.okcu + p.army.buyucu;
      if (total >= armyCap(p.hl)) return { msg: `Ordu dolu (${armyCap(p.hl)}). Köyünü geliştir` };
      const price = ARMY[b.item].price;
      if (p.gold < price) return { msg: `Altın yetmiyor (${price} gerekli)` };
      p.gold -= price;
      p.army[b.item]++;
      addAlly(p, b.item);
      store(p);
      return { msg: `${ARMY[b.item].name} orduna katıldı` };
    }
    // ---------- Uzay ----------
    case 'buyrocket': {
      if (p.zone !== 'space') return {};
      if (!Object.hasOwn(ROCKETS, b.item)) return {};
      const had = p.rockets.includes(b.item);
      if (!had) {
        if (p.gold < ROCKETS[b.item].price) return { msg: `Altın yetmiyor (${ROCKETS[b.item].price} gerekli)` };
        p.gold -= ROCKETS[b.item].price;
        p.rockets.push(b.item);
      }
      p.rocket = b.item;
      if (p.pad) p.pad.id = b.item;
      store(p);
      return { msg: had ? 'Roket seçildi' : 'Roketin hazır! "Roketi yere koy" düğmesine bas' };
    }
    case 'place': {
      if (p.zone !== 'space') return {};
      if (p.pad) { p.pad = null; return { msg: 'Roketi aldın' }; }
      if (!p.rocket) return { msg: 'Önce bir roket al' };
      p.pad = { x: r1(p.x + 2.5), z: r1(p.z), id: p.rocket };
      return { msg: 'Roketi yere koydun. Yanına gidip "Rokete bin" de' };
    }
    case 'buysuit': {
      if (p.zone !== 'space') return {};
      if (!Object.hasOwn(SUITS, b.item)) return {};
      if (!p.suits.includes(b.item)) {
        if (p.gold < SUITS[b.item].price) return { msg: `Altın yetmiyor (${SUITS[b.item].price} gerekli)` };
        p.gold -= SUITS[b.item].price;
        p.suits.push(b.item);
      }
      p.suit = b.item;
      store(p);
      return { msg: 'Astronot kıyafeti giyildi' };
    }
    case 'sfound': {
      if (p.zone !== 'space') return {};
      if (p.sbase) return { msg: 'Uzayda zaten yerleşken var' };
      if (p.gold < SBASE_COST) return { msg: `Altın yetmiyor (${SBASE_COST} gerekli)` };
      if (dist(p, SPACE) < 32) return { msg: 'İstasyondan biraz uzağa kur' };
      p.gold -= SBASE_COST;
      p.sbase = { x: r1(p.x), z: r1(p.z) };
      store(p);
      return { msg: 'Uzay yerleşkeni kurdun!' };
    }
    default:
      return {};
  }
}

// public klasöründeki oyun dosyaları
const FILES = Object.fromEntries(fs.readdirSync(PUBLIC).map((f) => ['/' + f, f]));
FILES['/'] = 'index.html';

let futbol = null;
try { futbol = require('./futbol/server.js'); futbol.start(); } catch (e) { console.error('Futbol açılamadı:', e.message); }
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (futbol && (url.pathname === '/futbol' || url.pathname.startsWith('/futbol/'))) return futbol.handle(req, res, url);
  // İnternet sunucusuna telefon uygulaması ve .exe de başka adresten bağlanır
  if (SAVE_SECRET) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '7200' });
      return res.end();
    }
  }
  if (req.method === 'GET' && url.pathname === '/events') {
    const p = findPlayer(Number(url.searchParams.get('id')));
    if (!p || p.secret !== url.searchParams.get('secret') || p.res) { res.writeHead(403); return res.end(); }
    const headers = { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' };
    // Durum bilgisi saniyede 15 kez gittiği için sıkıştırılır
    const zip = String(req.headers['accept-encoding']).includes('gzip') ? zlib.createGzip() : null;
    if (zip) headers['Content-Encoding'] = 'gzip';
    res.writeHead(200, headers);
    if (zip) {
      zip.pipe(res);
      zip.on('error', () => res.destroy());
      p.res = {
        write(text) { zip.write(text); zip.flush(zlib.constants.Z_SYNC_FLUSH); },
        end() { zip.end(); },
      };
    } else p.res = res;
    req.on('close', () => {
      p.res = null; store(p); p.room.players.delete(p.id); zip?.destroy();
      for (const m of [...p.room.monsters.values()]) if (m.ally === p.id) p.room.monsters.delete(m.id);
    });
    return;
  }
  if (req.method === 'POST' && (url.pathname === '/join' || url.pathname === '/act')) {
    if (!String(req.headers['content-type']).startsWith('application/json')) { res.writeHead(415); return res.end(); }
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 9000) req.destroy(); });
    req.on('end', () => {
      let out;
      try {
        const body = JSON.parse(data);
        if (url.pathname === '/join') out = join(body);
        else {
          const p = findPlayer(body.id);
          out = p && p.secret === body.secret ? act(p, body) : { error: 'Bağlantı koptu' };
        }
      } catch { out = { error: 'Hatalı istek' }; }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(out));
    });
    return;
  }
  const file = Object.hasOwn(FILES, url.pathname) ? FILES[url.pathname] : null;
  if (!file) { res.writeHead(404); return res.end('Bulunamadı'); }
  res.writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  fs.createReadStream(path.join(PUBLIC, file)).pipe(res);
});

server.listen(PORT, () => {
  console.log(`\nOyun hazır!  Bu bilgisayarda:  http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const n of list) {
      if (n.family === 'IPv4' && !n.internal) console.log(`Aynı Wi-Fi'daki arkadaşların:  http://${n.address}:${PORT}`);
    }
  }
  console.log('\nOyunu kapatmak için bu pencereyi kapat.\n');
});
