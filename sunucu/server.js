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
// ---------- Deniz ve ada (public/ada.js ile aynı olmalı) ----------
const ISLAND = { x: 300, z: 0, r: 52 };
const ISLAND_SAFE = { x: 248, z: 0, r: 12 };
const DOCKS = [
  { foot: { x: 119, z: -10 }, boat: { x: 128, z: -10 } },
  { foot: { x: 242, z: 0 }, boat: { x: 233, z: 0 } },
];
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
};
const MAX_WEAPON = 30;
const MAX_PLAYERS = 30, MAX_ROOMS = 20;
const CODE_LETTERS = 'ABCDEFGHJKLMNPRSTUVYZ23456789'; // karışabilen harf ve rakamlar yok
const VIEW = 70; // köyde bundan uzaktaki yaratıklar gönderilmez (veri az gitsin)
const WORLD = 112, SAFE = 22;
const DUNGEON = { x: 600, z: 0, r: 27, max: 50 };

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
  saves[p.key] = { gold: p.gold, wl: p.wl, best: p.best, owned: p.owned, outfit: p.outfit, ships: p.ships, ship: p.ship };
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
  const room = { code, players: new Map(), monsters: new Map(), shots: [], dungeon: { level: 0, wait: 0, done: false }, empty: 0 };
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
  monsters.set(m.id, m);
  return m;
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
    addMonster({ tier: 'extra', kind: b.kind, name: b.name, x: b.x, z: b.z, hp: b.hp, dmg: b.dmg, speed: 4.2, gold: b.gold || 50, respawn: b.gold ? 90 : 60, dungeon: false });
  }
}

function send(p, event) {
  if (p.res) p.res.write(`data: ${JSON.stringify(event)}\n\n`);
}
const toast = (p, text) => send(p, { t: 'msg', text });

function teleport(p, x, z, inDungeon) {
  p.x = x; p.z = z; p.dungeon = inDungeon; p.sailing = false; p.tp++;
}
const toVillage = (p) => teleport(p, rand(-5, 5), rand(4, 10), false);

// ---------- Zindan ----------
const inDungeon = () => [...players.values()].filter((p) => p.dungeon && p.res);
function clearDungeon() {
  for (const m of monsters.values()) if (m.dungeon) monsters.delete(m.id);
  world.shots = world.shots.filter((s) => !s.dungeon);
}
// Her 10 seviyede iskeletler bir rütbe atlar
const RANKS = ['İskelet', 'Zehirli İskelet', 'Buz İskeleti', 'Alev İskeleti', 'Kan İskeleti'];
function spawnWave() {
  const L = dungeon.level;
  const rank = Math.floor((L - 1) / 10); // 0..4
  const boss = L % 10 === 0;
  // Her seviyede hem can hem hasar artar; can üstel büyüdüğü için ileriler çok daha serttir
  const hp = 40 * Math.pow(1.075, L - 1) + 12 * (L - 1);
  const dmg = 5 + 0.55 * (L - 1);
  const speed = Math.min(6.5, 3.2 + L * 0.07);
  const rate = 1.2 - L * 0.008; // iki vuruş arası (sn), giderek kısalır
  const wave = [];
  if (boss) {
    wave.push({
      tier: 'extra', kind: 'lord', name: `Zindan Efendisi (Seviye ${L})`,
      hp: 400 + 120 * L + 4 * L * L, dmg: 14 + 1.2 * L, speed,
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
    if (dungeon.level) { dungeon.level = 0; dungeon.done = false; clearDungeon(); }
    return;
  }
  if (!dungeon.level) { dungeon.level = 1; dungeon.wait = 3; dungeon.done = false; clearDungeon(); }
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
    toast(p, L === DUNGEON.max ? `ZİNDANI BİTİRDİN! +${reward} altın` : `Seviye ${L} tamam! +${reward} altın`);
  }
  if (L === DUNGEON.max) { dungeon.done = true; dungeon.wait = 8; }
  else { dungeon.level++; dungeon.wait = 4; }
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
    ? [...players.values()].filter((q) => q === p || (!q.dungeon && dist(q, m) < 25))
    : [p];
  if (m.gold) for (const q of winners) { q.gold += m.gold; store(q); toast(q, `+${m.gold} altın`); }
  if (m.dungeon) monsters.delete(m.id);
  else { m.dead = m.respawn; m.hp = 0; }
}

function attack(p, ry) {
  if (p.sailing) return;
  const c = CLASSES[p.cls];
  const now = Date.now() / 1000;
  if (now - p.lastAtk < c.cd - 0.05) return;
  p.lastAtk = now;
  p.swing++;
  if (Number.isFinite(ry)) p.ry = ry;

  const fx = Math.sin(p.ry), fz = Math.cos(p.ry);
  const near = [];
  for (const m of monsters.values()) {
    if (m.dead || m.dungeon !== p.dungeon) continue;
    const size = m.tier === 'extra' ? 2.5 : 0.5;
    const d = dist(p, m);
    if (d - size > c.range) continue;
    const facing = d < 0.1 ? 1 : ((m.x - p.x) * fx + (m.z - p.z) * fz) / d;
    near.push({ m, d, score: d - facing * 6, facing });
  }
  near.sort((a, b) => a.score - b.score);
  const first = near[0];
  if (first) p.ry = Math.atan2(first.m.x - p.x, first.m.z - p.z);

  const end = first
    ? { x: first.m.x, z: first.m.z }
    : { x: p.x + fx * c.range, z: p.z + fz * c.range };
  if (p.cls !== 'savasci') {
    for (const q of players.values()) {
      if (q.dungeon === p.dungeon) send(q, { t: 'shot', cls: p.cls, a: { x: p.x, z: p.z }, b: end });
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
  const n = Math.max(1, Math.round(amount * (1 - OUTFITS[p.outfit].armor)));
  p.hp -= n;
  send(p, { t: 'hurt', n });
  if (p.hp > 0) return;
  toast(p, 'Öldün! Köyde yeniden doğdun.');
  toVillage(p);
  p.hp = maxHp(p);
}

// Patron, hedefin o anki yerine atış yapar; kaçan kurtulur
function shoot(m, target) {
  const t = THROWS[m.kind];
  const time = 0.35 + dist(m, target) / t.speed;
  world.shots.push({ x: target.x, z: target.z, time, dmg: m.dmg * t.power, radius: t.radius, dungeon: m.dungeon });
  m.shootCd = t.every;
  m.cd = Math.max(m.cd, 0.8);
  m.ry = Math.atan2(target.x - m.x, target.z - m.z);
  for (const p of players.values()) {
    if (p.dungeon === m.dungeon) send(p, { t: 'boss', id: m.id, kind: t.kind, a: { x: m.x, z: m.z }, b: { x: target.x, z: target.z }, time, radius: t.radius });
  }
}

function updateShots(dt) {
  world.shots = world.shots.filter((s) => {
    s.time -= dt;
    if (s.time > 0) return true;
    for (const p of players.values()) {
      if (p.res && !p.sailing && p.dungeon === s.dungeon && dist(p, s) <= s.radius) hurt(p, s.dmg);
    }
    return false;
  });
}

// Köy ve ada iskelesi güvenli bölgedir
const safe = (p) => Math.hypot(p.x, p.z) <= SAFE || dist(p, ISLAND_SAFE) <= ISLAND_SAFE.r;

function updateMonsters(dt) {
  for (const m of monsters.values()) {
    if (m.dead) {
      m.dead -= dt;
      if (m.dead <= 0) { m.dead = 0; m.hp = m.max; m.x = m.hx; m.z = m.hz; m.target = null; }
      continue;
    }
    m.cd -= dt;
    m.shootCd -= dt;
    const boss = m.tier === 'extra';
    const sight = m.dungeon ? 100 : boss ? 18 : 12;
    const leash = m.dungeon ? 100 : boss ? 26 : 30;
    const valid = (p) => p && p.res && !p.sailing && p.dungeon === m.dungeon
      && (m.dungeon || (!safe(p) && Math.hypot(p.x - m.hx, p.z - m.hz) < leash));
    let target = players.get(m.target);
    if (!valid(target)) {
      target = null;
      let best = sight;
      for (const p of players.values()) {
        if (valid(p) && dist(p, m) < best) { best = dist(p, m); target = p; }
      }
      m.target = target ? target.id : null;
    }
    if (boss && target && m.shootCd <= 0 && dist(target, m) < 24) shoot(m, target);
    const reach = boss ? 4 : 1.8;
    const goal = target || { x: m.hx, z: m.hz };
    const d = dist(m, goal);
    if (d > (target ? reach : 0.5)) {
      const step = Math.min(d, m.speed * (target ? 1 : 0.6) * dt);
      m.x += ((goal.x - m.x) / d) * step;
      m.z += ((goal.z - m.z) / d) * step;
      m.ry = Math.atan2(goal.x - m.x, goal.z - m.z);
    } else if (target && m.cd <= 0) {
      m.cd = boss ? 1.6 : m.rate || 1.2;
      m.swing++;
      m.ry = Math.atan2(target.x - m.x, target.z - m.z);
      const tp = target.tp;
      hurt(target, m.dmg);
      if (target.tp !== tp) m.target = null; // öldü
    }
    // Yaratıklar denize giremez
    if (!m.dungeon) {
      if (m.hx < 180) m.x = Math.min(108, m.x);
      else {
        const far = dist(m, ISLAND);
        if (far > ISLAND.r - 4) {
          m.x = ISLAND.x + (m.x - ISLAND.x) * (ISLAND.r - 4) / far;
          m.z = ISLAND.z + (m.z - ISLAND.z) * (ISLAND.r - 4) / far;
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
  }
  const list = [...players.values()].filter((p) => p.res);
  for (const me of list) {
    send(me, {
      t: 'state',
      me: {
        x: r1(me.x), z: r1(me.z), tp: me.tp, hp: Math.ceil(me.hp), max: maxHp(me), gold: me.gold, wl: me.wl,
        dmg: damage(me), cost: me.wl < MAX_WEAPON ? upgradeCost(me.wl) : null,
        dungeon: me.dungeon, best: me.best, swing: me.swing, outfit: me.outfit, owned: me.owned,
        ships: me.ships, ship: me.ship, sailing: me.sailing,
      },
      players: list.filter((p) => p !== me && p.dungeon === me.dungeon).map((p) => ({
        id: p.id, name: p.name, cls: p.cls, x: r1(p.x), z: r1(p.z), ry: r1(p.ry),
        hp: Math.ceil(p.hp), max: maxHp(p), swing: p.swing, wl: p.wl, outfit: p.outfit, ship: p.sailing ? p.ship : '',
      })),
      monsters: [...monsters.values()].filter((m) => !m.dead && m.dungeon === me.dungeon && (m.dungeon || dist(me, m) < VIEW)).map((m) => ({
        id: m.id, kind: m.kind, tier: m.tier, name: m.name, x: r1(m.x), z: r1(m.z), ry: r1(m.ry), hp: Math.ceil(m.hp), max: m.max, swing: m.swing, rank: m.rank,
      })),
      dungeon: me.dungeon ? { level: dungeon.level, wait: Math.max(0, Math.ceil(dungeon.wait)), done: dungeon.done } : null,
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
    x: 0, z: 8, ry: 0, tp: 1, dungeon: false, lastAtk: 0, swing: 0, res: null,
  };
  toVillage(p);
  p.hp = maxHp(p);
  p.room = room;
  players.set(p.id, p);
  setTimeout(() => { if (!p.res) room.players.delete(p.id); }, 10000);
  return { id: p.id, secret: p.secret, room: room.code };
}

function act(p, b) {
  switch (b.t) {
    case 'move': {
      if (b.tp !== p.tp || !Number.isFinite(b.x) || !Number.isFinite(b.z)) return {};
      let { x, z } = b;
      if (p.dungeon) {
        x = Math.max(DUNGEON.x - DUNGEON.r, Math.min(DUNGEON.x + DUNGEON.r, x));
        z = Math.max(DUNGEON.z - DUNGEON.r, Math.min(DUNGEON.z + DUNGEON.r, z));
      } else if (p.sailing) {
        x = Math.max(115, Math.min(375, x));
        z = Math.max(-100, Math.min(100, z));
      } else {
        // Yürüyerek denize açılınamaz: anakara ile ada arasında geçiş yok
        x = p.x < 180 ? Math.max(-WORLD, Math.min(124, x)) : Math.max(237, Math.min(ISLAND.x + ISLAND.r, x));
        z = Math.max(-WORLD, Math.min(WORLD, z));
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
      if (p.dungeon) return {};
      if (p.sailing) {
        const dock = DOCKS.find((d) => dist(p, d.boat) < 17);
        if (!dock) return { msg: 'İnmek için bir iskeleye yanaş' };
        teleport(p, dock.foot.x, dock.foot.z, false);
        return {};
      }
      const dock = DOCKS.find((d) => dist(p, d.foot) < 8);
      if (!dock) return {};
      if (!p.ship) return { msg: 'Önce marketten bir gemi al' };
      teleport(p, dock.boat.x, dock.boat.z, false);
      p.sailing = true;
      return {};
    }
    case 'dungeon':
      if (p.dungeon) toVillage(p);
      else teleport(p, DUNGEON.x + rand(-4, 4), DUNGEON.z + 18, true);
      return {};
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
    req.on('close', () => { p.res = null; store(p); p.room.players.delete(p.id); zip?.destroy(); });
    return;
  }
  if (req.method === 'POST' && (url.pathname === '/join' || url.pathname === '/act')) {
    if (!String(req.headers['content-type']).startsWith('application/json')) { res.writeHead(415); return res.end(); }
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 2000) req.destroy(); });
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
