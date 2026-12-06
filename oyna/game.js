import { heroSprite, ANCHOR, monsterSprite, orbSprite, arrowSprite } from './sprites.js';
import { drawMonster, attackPhase, ATTACK } from './animasyon.js';
import { OUTFITS, outfitById } from './kiyafetler.js';
import { drawThrow } from './patron.js';
import { PX, DUNGEON, SPRITES, objects, torches, buildWorld, resolve, waterDepth } from './world.js';
import { K } from './pixel.js';
import { touch, pad, release } from './dokunmatik.js';
import { unlock, toggle, settings, play, music } from './ses.js';
import { DOCKS, SHIPS, SHIP_DECK, ISLAND, ISLANDS, shipById, shipSail, shipHull, pier, terrain } from './ada.js';
import {
  VILLAGES, VR, MINE_IN, MINE, SPACE, ROCKETS, SUITS, ARMY, FOUND_COST, SBASE_COST, DOOR, WX, WZ, MAP_BOSSES,
  astroSprite, rocketSprite, domeBase, doorSprite, mineGround, moonGround,
} from './genis.js';
// Uzayda kahraman astronot kıyafetiyle çizilir
const heroImg = (cls, wl, back, step, phase, outfit) => (String(outfit).startsWith('astro') ? astroSprite(cls, wl, back, step, phase, outfit) : heroSprite(cls, wl, back, step, phase, outfit));
// Doğrudan ekran tuvaline, "scale" kat büyütülerek çizilir. Konumlar iri piksele değil
// ekran pikseline yuvarlanır; böylece kamera yürürken titremez.
const $ = (id) => document.getElementById(id);
const COOLDOWN = { savasci: 0.6, buyucu: 0.8, okcu: 0.55 };
const WEAPON = { savasci: 'Kılıç', buyucu: 'Asa', okcu: 'Ok ve Yay' };
const NAMES = {
  kolay: ['Balçık (Kolay)', '#9dff9d'], orta: ['Goblin (Orta)', '#ffe066'],
  zor: ['Taş Golem (Zor)', '#ff8787'], zindan: ['İskelet', '#e8e2d0'], extra: ['', '#ff7ce8'],
  koylu: ['Köylü', '#ff9a6a'], dost: ['Asker', '#8dff8d'],
  ukolay: ['Uzaylı (Kolay)', '#9dff9d'], uorta: ['Uzaylı (Orta)', '#ffe066'], uzor: ['Uzaylı (Zor)', '#ff8787'],
};
const SEC_TINT = ['', '#c0302a', '#2aa84a', '#2a6ad0', '#8a2ad0'];

const screen = $('screen'), ctx = screen.getContext('2d');
const g = ctx;
const P = PX / K; // 1 oyun birimi kaç iri piksel
let scale = 9, viewW = 0, viewH = 0; // görünen alan (iri piksel)
function resize() {
  // Büyük ekranda fazla yakınlaşmasın: karakter küçük, görünen alan geniş kalsın
  // Telefon ekranı küçük olduğu için orada daha az yakınlaştırılır
  scale = Math.max(touch ? 3 : 5, Math.round(Math.min(innerWidth / 300, innerHeight / 160)));
  screen.width = innerWidth;
  screen.height = innerHeight;
  viewW = innerWidth / scale;
  viewH = innerHeight / scale;
}
addEventListener('resize', resize);
resize();
const world = buildWorld();

// ---------- Zindan rütbe renkleri ----------
const RANK_COLORS = ['', '#6dff6d', '#6dc8ff', '#ffa530', '#ff4040'];
const tints = new Map();
function tinted(img, rank) {
  if (!rank) return img;
  let byRank = tints.get(img);
  if (!byRank) tints.set(img, (byRank = []));
  if (!byRank[rank]) {
    const out = document.createElement('canvas');
    out.width = img.width;
    out.height = img.height;
    const c = out.getContext('2d');
    c.drawImage(img, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha = 0.5;
    c.fillStyle = RANK_COLORS[rank];
    c.fillRect(0, 0, img.width, img.height);
    byRank[rank] = out;
  }
  return byRank[rank];
}

// ---------- Karakter seçme ----------
let chosen = 'savasci';
for (const card of document.querySelectorAll('.card')) {
  const preview = card.querySelector('canvas');
  card.onclick = () => {
    chosen = card.dataset.cls;
    document.querySelectorAll('.card').forEach((c) => c.classList.toggle('on', c === card));
  };
}
$('name').value = localStorage.getItem('isim') || '';

// Menüdeki karakterler yürür; seçili olan arada bir saldırır
function animateCards(time) {
  for (const card of document.querySelectorAll('.card')) {
    const preview = card.querySelector('canvas'), c = preview.getContext('2d');
    const swing = card.classList.contains('on') ? time % 2 : 1;
    const phase = swing < ATTACK ? attackPhase(ATTACK - swing) : 0;
    const step = card.classList.contains('on') && !phase ? Math.floor(time * 7) % 4 : -1;
    c.clearRect(0, 0, preview.width, preview.height);
    c.drawImage(heroSprite(card.dataset.cls, 1, false, step, phase), 0, 0);
  }
}

// ---------- Bağlantı ----------
let session = null, myClass = null, state = null, me = null, lastTp = -1;
const my = { x: 0, z: 8, heading: 0, back: false, flip: false, moving: false, attack: 0 };
const actors = new Map();
const effects = [];

// ---------- Odalar ----------
// Oda kodu ile oynanınca internet sunucusuna bağlanılır
const ONLINE = 'https://ycc-koy-ve-zindan.onrender.com';
const onlineBase = location.origin === ONLINE ? '' : ONLINE;
let server = ''; // '' = sayfanın kendi sunucusu
let mode = 'normal', roomCode = '';
const HINTS = {
  normal: location.origin === ONLINE ? 'Herkese açık köy' : 'Odasız oyun',
  yeni: 'Sana bir oda kodu verilir; arkadaşların o kodla katılır',
  katil: 'Arkadaşının verdiği 4 harfli kodu yaz',
};
function setMode(next) {
  mode = next;
  for (const b of document.querySelectorAll('.mode')) b.classList.toggle('on', b.dataset.mode === next);
  $('code').style.display = next === 'katil' ? 'block' : 'none';
  $('modehint').textContent = HINTS[next];
}
for (const b of document.querySelectorAll('.mode')) b.onclick = () => setMode(b.dataset.mode);
// Davet bağlantısıyla gelindiyse kod hazır olsun
const invited = new URLSearchParams(location.search).get('oda');
if (invited) $('code').value = invited.slice(0, 4).toUpperCase();
setMode(invited ? 'katil' : 'normal');
$('invite').onclick = async (e) => {
  e.target.blur();
  const link = `${ONLINE}/?oda=${roomCode}`;
  try {
    if (touch && navigator.share) await navigator.share({ title: 'Köy ve Zindan', text: `Oda kodu: ${roomCode}`, url: link });
    else {
      await navigator.clipboard.writeText(link);
      toast('Davet bağlantısı kopyalandı');
    }
  } catch { toast(`Oda kodu: ${roomCode}`); }
};

async function post(url, body) {
  const r = await fetch(server + url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
}
async function action(body) {
  if (!session) return;
  const out = await post('/act', { ...session, ...body });
  if (out.msg) toast(out.msg);
}

$('start').onclick = async () => {
  unlock();
  let uid = localStorage.getItem('uid');
  if (!uid) {
    uid = Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('uid', uid);
  }
  const name = $('name').value.trim();
  localStorage.setItem('isim', name);
  $('start').disabled = true;
  try {
    saveSlot = saveName(chosen, name || 'Kahraman');
    const save = JSON.parse(localStorage.getItem(saveSlot) || 'null');
    const code = $('code').value.trim().toUpperCase();
    if (mode === 'katil' && code.length !== 4) throw new Error('4 harfli oda kodunu yaz');
    server = mode === 'normal' ? '' : onlineBase;
    // Uyuyan internet sunucusu ilk istekte geç cevap verir
    $('start').textContent = server ? 'Bağlanıyor... (1 dk sürebilir)' : 'Bağlanıyor...';
    const room = mode === 'yeni' ? 'YENI' : mode === 'katil' ? code : '';
    const out = await post('/join', { uid, name, cls: chosen, save, room });
    if (out.error) throw new Error(out.error);
    session = { id: out.id, secret: out.secret };
    roomCode = out.room || '';
    $('roomline').style.display = roomCode ? 'block' : 'none';
    $('room').textContent = roomCode;
    if (roomCode) toast(`Oda kodu: ${roomCode}`);
    myClass = chosen;
  } catch (e) {
    $('start').disabled = false;
    $('start').textContent = 'Oyuna Başla';
    return toast('Bağlanılamadı: ' + (e.name === 'TypeError' ? 'internet sunucusuna ulaşılamadı' : e.message));
  }
  const source = new EventSource(`${server}/events?id=${session.id}&secret=${session.secret}`);
  source.onmessage = (e) => onEvent(JSON.parse(e.data));
  source.onerror = () => {
    source.close();
    $('lost').style.display = 'flex';
    music(null);
  };
  $('menu').style.display = 'none';
  $('hud').style.display = 'block';
  document.activeElement?.blur();
};

// Hareket yönünden sprite yönünü bul
function face(a, dx, dz) {
  if (Math.abs(dz) > Math.abs(dx)) a.back = dz < 0;
  else { a.back = false; a.flip = dx < 0; }
}

// İnternetteki sunucudan gelen imzalı kayıt, karakter başına saklanır
const saveName = (cls, name) => `kayit|${cls}|${name.toLocaleLowerCase('tr')}`;
let saveSlot = null;
function onEvent(ev) {
  if (ev.t === 'save') return localStorage.setItem(saveSlot, JSON.stringify({ data: ev.data, sig: ev.sig }));
  if (ev.t === 'msg') {
    if (ev.text.includes('BİTİRDİN') || ev.text.includes('işgal')) play('zafer');
    else if (ev.text.includes('tamam!') || ev.text.includes('bitti!')) play('seviye');
    else if (ev.text.startsWith('Öldün')) play('yenildin');
    else if (/\+\d+ altın/.test(ev.text)) play('altin');
    return toast(ev.text);
  }
  if (ev.t === 'hurt') {
    play('aci');
    $('flash').style.opacity = 0.45;
    setTimeout(() => ($('flash').style.opacity = 0), 120);
    return;
  }
  if (ev.t === 'launch') return play('roket');
  if (ev.t === 'dmg') play('vur');
  if (ev.t === 'dmg') return effects.push({ type: 'number', x: ev.x + Math.random() - 0.5, z: ev.z, n: ev.n, age: 0, life: 0.7 });
  if (ev.t === 'boss') {
    play(ev.kind);
    setTimeout(() => play('patlama'), ev.time * 1000);
    const a = actors.get('m' + ev.id);
    if (a) { a.attack = ATTACK; a.ranged = true; }
    // Atışın çıktığı yükseklik (ağız / el)
    const high = { orb: 18, fire: 22, rock: 24, bubble: 14, cannon: 14, poison: 10, ice: 24, sun: 22, ink: 18 }[ev.kind];
    return effects.push({ type: 'throw', kind: ev.kind, a: ev.a, b: ev.b, radius: ev.radius, time: ev.time, high, age: 0, life: ev.time + 0.35 });
  }
  if (ev.t === 'shot') return effects.push({ type: ev.cls, a: ev.a, b: ev.b, age: 0, life: ev.cls === 'buyucu' ? 0.3 : 0.22 });

  // Silah, kıyafet ve zindan değişince sesi çalınır
  if (me) {
    if (ev.me.wl > me.wl) play('guclendir');
    if (ev.me.outfit !== me.outfit) play('kiyafet');
    if (ev.me.dungeon && !me.dungeon) play('zindan');
    if (ev.me.sailing !== me.sailing) play('gemi');
    if (ev.me.ships.length > me.ships.length) play('guclendir');
    if (ev.me.vill.length > me.vill.length || (ev.me.home && !me.home)) play('zafer');
    if (ev.dungeon?.door && !state?.dungeon?.door) play('kapi');
  }
  state = ev;
  me = ev.me;
  if (me.tp !== lastTp) {
    lastTp = me.tp;
    my.x = me.x;
    my.z = me.z;
    keys.clear();
  }
  const seen = new Set();
  const upsert = (key, data) => {
    let a = actors.get(key);
    if (!a) actors.set(key, (a = { x: data.x, z: data.z, back: false, flip: false, attack: 0, hit: 0, walk: 0, swing: data.swing, hp: data.hp }));
    if (data.swing !== a.swing) {
      a.swing = data.swing;
      a.attack = ATTACK;
      a.ranged = false;
      if (data.cls === 'savasci') effects.push({ type: 'slash', who: a, heading: data.ry, age: -0.1, life: 0.18 });
    }
    // Sunucudaki yeri değiştiyse yürüyordur
    if (a.data && Math.hypot(data.x - a.data.x, data.z - a.data.z) > 0.05) a.walk = 0.2;
    if (data.hp < a.hp) a.hit = 0.12;
    a.hp = data.hp;
    a.data = data;
    seen.add(key);
  };
  for (const p of ev.players) upsert('p' + p.id, p);
  for (const m of ev.monsters) upsert('m' + m.id, m);
  for (const [key, a] of actors) {
    if (seen.has(key)) continue;
    // Az önce vurulmuş bir yaratık yok olduysa dağılarak ölür
    if (key[0] === 'm' && a.hit > -0.4) {
      effects.push({ type: 'poof', x: a.x, z: a.z, size: a.height || 8, age: 0, life: 0.45 });
      play('olum');
    }
    actors.delete(key);
  }
  updateHud();
}

// ---------- Arayüz ----------
function toast(text) {
  const d = document.createElement('div');
  d.textContent = text;
  $('toasts').appendChild(d);
  while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
  setTimeout(() => d.remove(), 2800);
}
function updateHud() {
  $('hpfill').style.width = (me.hp / me.max) * 100 + '%';
  $('hptext').textContent = `${me.hp} / ${me.max}`;
  $('gold').textContent = me.gold;
  $('weapon').textContent = `${WEAPON[myClass]} Sv.${me.wl} (hasar ${me.dmg})`;
  $('armor').textContent = '%' + Math.round(outfitById(me.outfit).armor * 100);
  $('online').textContent = state.online;
  const d = state.dungeon;
  $('dungeon').style.display = d ? 'block' : 'none';
  if (d) {
    $('dungeon').textContent = d.door ? `BÖLÜM ${d.sec} / 5 BİTTİ! Kuzey duvardaki kapıdan geç ↑`
      : d.done ? `Zindan bitti! ${d.wait} sn sonra köye dönülüyor`
      : `ZİNDAN  Bölüm ${d.sec} / 5  ·  Seviye ${d.level} / 50` + (d.wait ? `  ·  ${d.wait} sn` : `  ·  kalan yaratık: ${state.monsters.length}`);
  }
  const boss = state.monsters.find((m) => m.tier === 'extra' && (d || Math.hypot(m.x - my.x, m.z - my.z) < 24));
  $('boss').style.display = boss ? 'block' : 'none';
  music(boss ? 'patron' : d ? 'zindan' : me.zone === 'space' ? 'uzay' : me.zone === 'mine' ? 'zindan' : me.sailing ? 'deniz' : me.isl >= 0 ? 'ada' : 'koy');
  // İskele yakınında gemi düğmesi çıkar
  const dock = !d && !me.zone && DOCKS.find((k) => (me.sailing || k.isl === me.isl) && Math.hypot(my.x - (me.sailing ? k.boat.x : k.foot.x), my.z - (me.sailing ? k.boat.z : k.foot.z)) < (me.sailing ? 16 : 7));
  $('sailbtn').style.display = dock ? 'block' : 'none';
  $('sailbtn').textContent = me.sailing ? 'Gemiden in (E)' : 'Gemiye bin (E)';
  // Madene girme, roketle uçma
  let use = '';
  if (!d && !me.launch) {
    if (me.zone === 'mine') use = Math.hypot(my.x - MINE.rocket.x, my.z - MINE.rocket.z) < 7 ? 'Rokete bin (E)' : Math.hypot(my.x - MINE.exit.x, my.z - MINE.exit.z) < 5 ? 'Madenden çık (E)' : '';
    else if (me.zone === 'space') use = me.pad && Math.hypot(my.x - me.pad.x, my.z - me.pad.z) < 8 ? "Rokete bin · Dünya'ya dön (E)" : '';
    else if (!me.sailing && me.isl < 0 && Math.hypot(my.x - MINE_IN.x, my.z - MINE_IN.z) < 9) use = 'Madene gir (E)';
  }
  $('usebtn').style.display = use ? 'block' : 'none';
  $('usebtn').textContent = use;
  $('spacebtn').style.display = me.zone === 'space' ? 'block' : 'none';
  $('shopbtn').style.display = me.zone === 'space' ? 'none' : 'block';
  $('dungeonbtn').style.display = me.zone && !me.dungeon ? 'none' : 'block';
  $('launch').style.display = me.launch ? 'block' : 'none';
  if (me.launch) $('launch').textContent = `🚀 ${me.launch}`;
  if ($('spaceshop').style.display === 'block') renderSpace();
  if ($('mapbox').style.display === 'block') drawMap();
  if (boss) {
    $('bossname').textContent = `${boss.name} — ${boss.hp} / ${boss.max}`;
    $('bossfill').style.width = (boss.hp / boss.max) * 100 + '%';
  }
  if ($('shop').style.display === 'block') renderShop();
}
function renderShop() {
  $('shopgold').textContent = me.gold;
  $('upgradetext').textContent = `${WEAPON[myClass]} seviye ${me.wl} · hasar ${me.dmg}`;
  $('upgrade').textContent = me.cost === null ? 'En yüksek seviye' : `Güçlendir (${me.cost} altın)`;
  $('upgrade').disabled = me.cost === null || me.gold < me.cost;
  renderOutfits();
  renderShips();
  renderVillage();
}
// ---------- Köy ve ordu (market içinde) ----------
const armyButtons = new Map();
function renderVillage() {
  const box = $('villagebox');
  if (!box.firstChild) {
    box.innerHTML = `<div class="note" id="vtext"></div>
      <div class="row"><span id="vfoundtext" class="note"></span><button id="vfound"></button></div>
      <div class="row"><span id="vuptext" class="note"></span><button id="vup"></button></div>
      <div id="armyrows"></div>`;
    $('vfound').onclick = (e) => { e.target.blur(); action({ t: 'found' }); };
    $('vup').onclick = (e) => { e.target.blur(); action({ t: 'hup' }); };
    for (const [id, u] of Object.entries(ARMY)) {
      const row = document.createElement('div');
      row.className = 'row outfit';
      const picture = document.createElement('canvas');
      picture.width = 19; picture.height = 13;
      picture.getContext('2d').drawImage(heroSprite(id, 1, false, -1, 0, 'zumrut'), 0, 0);
      const label = document.createElement('span');
      const button = document.createElement('button');
      button.onclick = () => { button.blur(); action({ t: 'army', item: id }); };
      row.append(picture, label, button);
      $('armyrows').append(row);
      armyButtons.set(id, { label, button, name: u.name, price: u.price });
    }
  }
  const total = me.army.savasci + me.army.okcu + me.army.buyucu;
  $('vtext').textContent = `Köyün: ${me.home ? `Seviye ${me.hl}/5` : 'yok'} · İşgal ettiğin köy: ${me.vill.length}/10 · Ordu: ${total}/${me.cap}`;
  $('vfoundtext').textContent = me.home ? 'Köyün kuruldu' : 'Bulunduğun yere köy kur. Köylerden, patron yuvalarından ve kıyıdan uzak, açık bir yer seç. Köy olmadan köyleri işgal edemez, ordu alamazsın.';
  $('vfound').textContent = me.home ? 'Kuruldu' : `Köy kur (${FOUND_COST} altın)`;
  $('vfound').disabled = !!me.home || me.gold < FOUND_COST;
  $('vuptext').textContent = me.home ? `Gelişince ordu sınırı artar, askerler güçlenir, gelir artar` : 'Önce köyünü kur';
  $('vup').textContent = me.hcost === null ? 'En yüksek seviye' : `Geliştir → Sv.${me.hl + 1} (${me.hcost} altın)`;
  $('vup').disabled = !me.home || me.hcost === null || me.gold < me.hcost;
  for (const [id, a] of armyButtons) {
    a.label.textContent = `${a.name} · ${me.army[id]} kişi`;
    const label = `${a.price} altın`;
    if (a.button.textContent !== label) a.button.textContent = label;
    a.button.disabled = !me.home || me.gold < a.price || total >= me.cap;
  }
}
// ---------- Uzay Marketi ----------
const suitButtons = new Map(), rocketButtons = new Map();
function renderSpace() {
  $('spacegold').textContent = me.gold;
  if (!suitButtons.size) {
    for (const s of SUITS) {
      const row = document.createElement('div');
      row.className = 'row outfit';
      const picture = document.createElement('canvas');
      picture.width = 19; picture.height = 14;
      picture.getContext('2d').drawImage(astroSprite(myClass, 1, false, -1, 0, s.id), 0, 0);
      const label = document.createElement('span');
      label.textContent = `${s.name} · koruma %${Math.round(s.armor * 100)}`;
      const button = document.createElement('button');
      button.onclick = () => { button.blur(); action({ t: 'buysuit', item: s.id }); };
      row.append(picture, label, button);
      $('suits').append(row);
      suitButtons.set(s.id, button);
    }
    for (const [id, r] of Object.entries(ROCKETS)) {
      const row = document.createElement('div');
      row.className = 'row outfit';
      const picture = document.createElement('canvas');
      picture.width = 20; picture.height = 44;
      picture.style.height = '44px'; picture.style.width = '20px';
      picture.getContext('2d').drawImage(rocketSprite(id), 0, 0);
      const label = document.createElement('span');
      label.textContent = `${r.name} · hız +${r.speed} · kalkış ${r.wait} sn`;
      const button = document.createElement('button');
      button.onclick = () => { button.blur(); action({ t: 'buyrocket', item: id }); };
      row.append(picture, label, button);
      $('rockets').append(row);
      rocketButtons.set(id, button);
    }
  }
  for (const s of SUITS) {
    const button = suitButtons.get(s.id), owned = me.suits.includes(s.id), worn = me.suit === s.id;
    const label = worn ? 'Giyiliyor' : owned ? 'Giy' : `${s.price} altın`;
    if (button.textContent !== label) button.textContent = label;
    button.disabled = worn || (!owned && me.gold < s.price);
  }
  for (const [id, r] of Object.entries(ROCKETS)) {
    const button = rocketButtons.get(id), owned = me.rockets.includes(id), used = me.rocket === id;
    const label = used ? 'Seçili' : owned ? 'Seç' : `${r.price} altın`;
    if (button.textContent !== label) button.textContent = label;
    button.disabled = used || (!owned && me.gold < r.price);
  }
  $('placebtn').textContent = me.pad ? 'Roketi al' : 'Roketi yere koy';
  $('placebtn').disabled = !me.pad && !me.rocket;
  const near = me.pad && Math.hypot(my.x - me.pad.x, my.z - me.pad.z) < 8;
  $('boardbtn').disabled = !near;
  $('sbasetext').textContent = me.sbase ? 'Uzay yerleşken kuruldu' : 'İstasyondan uzağa yerleşke kur: güvenli, gelir getirir';
  $('sbasebtn').textContent = me.sbase ? 'Kuruldu' : `Yerleşke kur (${SBASE_COST} altın)`;
  $('sbasebtn').disabled = !!me.sbase || me.gold < SBASE_COST;
}
function toggleSpaceShop() {
  const open = $('spaceshop').style.display !== 'block';
  $('spaceshop').style.display = open ? 'block' : 'none';
  if (open && me) renderSpace();
}
$('spacebtn').onclick = (e) => { toggleSpaceShop(); e.target.blur(); };
$('closespace').onclick = toggleSpaceShop;
$('placebtn').onclick = (e) => { e.target.blur(); action({ t: 'place' }); };
$('boardbtn').onclick = (e) => { e.target.blur(); action({ t: 'use' }); };
$('sbasebtn').onclick = (e) => { e.target.blur(); action({ t: 'sfound' }); };
$('usebtn').onclick = (e) => { e.target.blur(); action({ t: 'use' }); };

// ---------- Harita ----------
const THEME_COLOR = { orange: '#d9822b', ice: '#dff3fa', volcano: '#4a3a3a', jungle: '#2f8a3a' };
function drawMap() {
  const c = $('map').getContext('2d'), W = 400, H = 340, k = 0.5, X = (x) => (x + 340) * k, Z = (z) => (z + 340) * k;
  c.imageSmoothingEnabled = false;
  c.fillStyle = '#2f78a8'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#6a9a45'; c.fillRect(X(WX), Z(-WZ), (114 - WX) * k, WZ * 2 * k);
  c.fillStyle = '#e3c681'; c.fillRect(X(108), Z(-WZ), 6 * k, WZ * 2 * k);
  for (const s of ISLANDS) { c.fillStyle = THEME_COLOR[s.theme]; c.beginPath(); c.arc(X(s.x), Z(s.z), s.r * k, 0, 7); c.fill(); }
  c.fillStyle = '#c6b594'; c.beginPath(); c.arc(X(0), Z(0), 22 * k, 0, 7); c.fill();
  c.fillStyle = '#b5179e';
  for (const [x, z] of MAP_BOSSES) c.fillRect(X(x) - 3, Z(z) - 3, 6, 6);
  for (const v of VILLAGES) {
    const owner = state.owners[v.id];
    c.fillStyle = !owner ? '#9a9a9a' : state.me?.vill?.includes(v.id) ? '#3ddc6a' : '#e63946';
    c.beginPath(); c.arc(X(v.x), Z(v.z), 5, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.font = '9px monospace'; c.textAlign = 'center';
    c.fillText(v.name, X(v.x), Z(v.z) - 7);
  }
  c.fillStyle = '#ffd43b'; c.fillRect(X(MINE_IN.x) - 4, Z(MINE_IN.z) - 4, 8, 8);
  c.fillStyle = '#fff'; c.font = '9px monospace'; c.fillText('MADEN', X(MINE_IN.x) - 14, Z(MINE_IN.z) + 14);
  if (me.home) { c.fillStyle = '#5fd3ff'; c.fillRect(X(me.home.x) - 4, Z(me.home.z) - 4, 8, 8); c.fillStyle = '#fff'; c.fillText('KÖYÜM', X(me.home.x), Z(me.home.z) + 14); }
  if (!me.zone && !me.dungeon && Math.floor(performance.now() / 400) % 2) { c.fillStyle = '#fff'; c.beginPath(); c.arc(X(my.x), Z(my.z), 4, 0, 7); c.fill(); c.strokeStyle = '#000'; c.stroke(); }
  $('maplegend').innerHTML = '<span style="color:#9a9a9a">●</span> köy · <span style="color:#3ddc6a">●</span> senin işgalin · <span style="color:#e63946">●</span> başkasının · <span style="color:#b5179e">■</span> patron · <span style="color:#ffd43b">■</span> maden (sağ üst) · <span style="color:#5fd3ff">■</span> köyün'
    + (me.dungeon ? '<br>Şu an zindandasın' : me.zone ? `<br>Şu an ${me.zone === 'space' ? 'uzaydasın' : 'madendesin'}` : '');
}
function toggleMap() {
  const open = $('mapbox').style.display !== 'block';
  $('mapbox').style.display = open ? 'block' : 'none';
  if (open && me) drawMap();
}
$('mapbtn').onclick = (e) => { toggleMap(); e.target.blur(); };
$('closemap').onclick = toggleMap;
const shipButtons = new Map();
function renderShips() {
  if (!shipButtons.size) {
    for (const s of SHIPS) {
      const row = document.createElement('div');
      row.className = 'row outfit';
      const picture = document.createElement('canvas');
      picture.width = 44;
      picture.height = 42;
      const c = picture.getContext('2d');
      c.drawImage(shipSail(s.id, 0), 0, 0);
      c.drawImage(shipHull(s.id), 0, 0);
      const label = document.createElement('span');
      label.textContent = `${s.name} · hız ${s.speed}`;
      const button = document.createElement('button');
      button.onclick = () => { button.blur(); action({ t: 'buyship', item: s.id }); };
      row.append(picture, label, button);
      $('ships').append(row);
      shipButtons.set(s.id, button);
    }
  }
  for (const s of SHIPS) {
    const button = shipButtons.get(s.id);
    const owned = me.ships.includes(s.id), used = me.ship === s.id;
    const label = used ? 'Seçili' : owned ? 'Seç' : `${s.price} altın`;
    if (button.textContent !== label) button.textContent = label;
    button.disabled = used || me.sailing || (!owned && me.gold < s.price);
  }
}
$('sailbtn').onclick = (e) => { action({ t: 'sail' }); e.target.blur(); };
// Satırlar bir kez kurulur, sonra yalnızca yazıları güncellenir (yoksa tıklama kaçar)
const outfitButtons = new Map();
function renderOutfits() {
  if (!outfitButtons.size) {
    for (const o of OUTFITS) {
      const row = document.createElement('div');
      row.className = 'row outfit';
      const picture = document.createElement('canvas');
      picture.width = 19;
      picture.height = 13;
      picture.getContext('2d').drawImage(heroSprite(myClass, 1, false, -1, 0, o.id), 0, 0);
      const label = document.createElement('span');
      label.textContent = `${o.name} · koruma %${Math.round(o.armor * 100)}`;
      const button = document.createElement('button');
      button.onclick = () => { button.blur(); action({ t: 'outfit', item: o.id }); };
      row.append(picture, label, button);
      $('outfits').append(row);
      outfitButtons.set(o.id, button);
    }
  }
  for (const o of OUTFITS) {
    const button = outfitButtons.get(o.id);
    const owned = me.owned.includes(o.id), worn = me.outfit === o.id;
    const label = worn ? 'Giyiliyor' : owned ? 'Giy' : `${o.price} altın`;
    if (button.textContent !== label) button.textContent = label;
    button.disabled = worn || (!owned && me.gold < o.price);
  }
}
function toggleShop() {
  const open = $('shop').style.display !== 'block';
  $('shop').style.display = open ? 'block' : 'none';
  if (open && me) renderShop();
}
// ---------- Ses düğmeleri ----------
function soundLabels() {
  $('soundbtn').textContent = `Ses: ${settings.ses ? 'Açık' : 'Kapalı'}`;
  $('musicbtn').textContent = `Müzik: ${settings.muzik ? 'Açık' : 'Kapalı'}`;
}
function flip(key) { toggle(key); soundLabels(); }
$('soundbtn').onclick = (e) => { flip('ses'); e.target.blur(); };
$('musicbtn').onclick = (e) => { flip('muzik'); e.target.blur(); };
soundLabels();
addEventListener('click', (e) => { if (e.target.closest('button, .card') && e.target.id !== 'hit') play('tik'); });

$('upgrade').onclick = () => action({ t: 'upgrade' });
$('shopbtn').onclick = (e) => { toggleShop(); e.target.blur(); };
$('closeshop').onclick = toggleShop;
$('dungeonbtn').onclick = (e) => { action({ t: 'dungeon' }); e.target.blur(); };

// ---------- Kontroller ----------
const keys = new Set();
let attackHeld = false, nextAttack = 0;
addEventListener('keydown', (e) => {
  if (!session || e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyZ') action({ t: 'dungeon' });
  if (e.code === 'KeyB') toggleShop();
  if (e.code === 'KeyE') action({ t: 'use' });
  if (e.code === 'KeyH') toggleMap();
  if (e.code === 'KeyM') flip('ses');
  if (e.code === 'KeyN') flip('muzik');
  if (e.code === 'Escape') {
    if ($('shop').style.display === 'block') toggleShop();
    if ($('spaceshop').style.display === 'block') toggleSpaceShop();
    if ($('mapbox').style.display === 'block') toggleMap();
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); attackHeld = false; release(); });
// Fareyle ekrana tıklamak saldırır; dokunmatikte ayrı düğme var
screen.addEventListener('pointerdown', (e) => { if (e.button === 0 && e.pointerType === 'mouse') attackHeld = true; });
addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') attackHeld = false; });
addEventListener('contextmenu', (e) => e.preventDefault());

let sending = false;
setInterval(async () => {
  if (!session || !me || sending) return;
  sending = true;
  try { await action({ t: 'move', x: my.x, z: my.z, ry: my.heading, tp: lastTp }); } catch {}
  sending = false;
}, 70);

// ---------- Güncelleme ----------
let waveTimer = 0;
function update(dt) {
  let f = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  let s = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  if (pad.x || pad.z) { s = pad.x; f = pad.z; }
  if (me.launch) { f = 0; s = 0; }
  my.moving = f !== 0 || s !== 0;
  if (my.moving) {
    const len = Math.hypot(s, f);
    const bonus = me.zone === 'space' ? Math.max(0, ...me.rockets.map((id) => ROCKETS[id].speed)) : 0;
    const speed = me.sailing ? shipById(me.ship).speed : 8 + bonus;
    my.x += (s / len) * speed * dt;
    my.z += (f / len) * speed * dt;
    my.heading = Math.atan2(s, f);
    face(my, s, f);
    if (me.dungeon) {
      my.x = Math.max(DUNGEON.x - DUNGEON.r, Math.min(DUNGEON.x + DUNGEON.r, my.x));
      my.z = Math.max(DUNGEON.z - DUNGEON.r, Math.min(DUNGEON.z + DUNGEON.r, my.z));
    } else if (me.zone === 'mine') {
      my.x = Math.max(MINE.x - MINE.hw + 1, Math.min(MINE.x + MINE.hw - 1, my.x));
      my.z = Math.max(MINE.z - MINE.hd + 1, Math.min(MINE.z + MINE.hd - 1, my.z));
    } else if (me.zone === 'space') {
      const far = Math.hypot(my.x - SPACE.x, my.z - SPACE.z), max = SPACE.r - 3;
      if (far > max) { my.x = SPACE.x + (my.x - SPACE.x) * max / far; my.z = SPACE.z + (my.z - SPACE.z) * max / far; }
    } else {
      const solid = me.sailing ? my : resolve(Math.max(WX, my.x), Math.max(-WZ, Math.min(WZ, my.z)));
      const free = terrain(solid.x, solid.z, me.sailing, me.isl);
      my.x = free.x;
      my.z = free.z;
    }
  }
  my.attack -= dt;
  nextAttack -= dt;
  // Yelken açınca dalga sesi
  if (me.sailing && my.moving && (waveTimer -= dt) <= 0) { waveTimer = 0.9; play('dalga'); }
  if (!me.sailing && (attackHeld || pad.attack || keys.has('Space')) && nextAttack <= 0) {
    nextAttack = COOLDOWN[myClass];
    my.attack = ATTACK;
    play(myClass);
    let best = 22;
    for (const m of state.monsters) {
      if (m.ally || m.nt) continue;
      const d = Math.hypot(m.x - my.x, m.z - my.z);
      if (d < best) { best = d; my.heading = Math.atan2(m.x - my.x, m.z - my.z); }
    }
    face(my, Math.sin(my.heading), Math.cos(my.heading));
    if (myClass === 'savasci') effects.push({ type: 'slash', who: my, heading: my.heading, age: -0.1, life: 0.18 });
    action({ t: 'attack', ry: my.heading });
  }
  const smooth = Math.min(1, dt * 12);
  for (const a of actors.values()) {
    const d = a.data, dx = d.x - a.x, dz = d.z - a.z;
    a.walk -= dt;
    a.moving = a.walk > 0;
    if (Math.hypot(dx, dz) > 12) { a.x = d.x; a.z = d.z; }
    else { a.x += dx * smooth; a.z += dz * smooth; }
    if (d.cls) face(a, Math.sin(d.ry), Math.cos(d.ry));
    else if (Math.abs(Math.sin(d.ry)) > 0.2) a.flip = Math.sin(d.ry) < 0;
    a.attack -= dt;
    a.hit -= dt;
  }
}

// ---------- Çizim ----------
let camX = 0, camY = 0;
const snap = (v) => Math.round(v * scale) / scale;
const sx = (x) => snap(x * P) - camX;
const sy = (z) => snap(z * P) - camY;

function shadow(x, y, r) {
  g.fillStyle = 'rgba(0,0,0,.28)';
  g.fillRect(x - r, y - 1, r * 2, 2);
  g.fillRect(x - r + 1, y - 2, r * 2 - 2, 4);
}
// Alt orta noktadan çizer; sink kadar alt kısım su altında kalır
function sprite(img, x, y, flip = false, sink = 0, anchor = Math.round(img.width / 2)) {
  const h = img.height - Math.round(sink);
  g.save();
  g.translate(x, y - h);
  if (flip) g.scale(-1, 1);
  g.drawImage(img, 0, 0, img.width, h, -anchor, 0, img.width, h);
  g.restore();
}
// Gemi: dalgada sallanır, giderken arkasında köpük bırakır
function shipDraw(a, ship, cls, wl, time, outfit) {
  const phase = a === my ? 0 : a.data.id;
  const bob = Math.round(Math.sin(time * 2.6 + phase));
  const x = sx(a.x), y = sy(a.z) + bob;
  const flip = a.flip;
  if (a.moving) {
    const back = flip ? 1 : -1;
    for (let i = 0; i < 9; i++) {
      const k = (time * 2.2 + i / 9) % 1;
      g.fillStyle = `rgba(235,250,255,${1 - k})`;
      const wx = x + back * (12 + k * 22), wy = sy(a.z) + (i % 2 ? 1 : -1) * (1 + k * 6);
      g.fillRect(snap(wx), snap(wy), k < 0.5 ? 3 : 2, 1);
    }
  }
  g.fillStyle = 'rgba(210,240,255,.6)';
  const ripple = Math.floor(time * 3) % 2;
  g.fillRect(x - 17 - ripple, sy(a.z) + 2, 34 + ripple * 2, 1);
  sprite(shipSail(ship, Math.floor(time * 3 + phase) % 2), x, y + 3, flip, 0, 22);
  sprite(heroSprite(cls, wl, false, -1, 0, outfit), x, y + 4 - SHIP_DECK[ship], flip, 0, ANCHOR);
  sprite(shipHull(ship), x, y + 3, flip, 0, 22);
}
// Deniz, dalgalar, ada ve iskeleler
function seaDraw(time) {
  const left = Math.max(0, sx(120));
  if (left >= viewW + 1) return drawPiers();
  g.fillStyle = '#2f78a8';
  g.fillRect(left, 0, viewW + 1 - left, viewH + 1);
  // Dalgacıklar dünyaya sabit bir ızgarada kayar
  const step = 22;
  for (let row = Math.floor(camY / step) - 1; row * step < camY + viewH; row++) {
    for (let col = Math.floor(camX / step) - 1; col * step < camX + viewW; col++) {
      const seed = ((row * 31 + col * 17) % 11 + 11) % 11;
      const x = snap(col * step + (row % 2) * 11 + Math.sin(time * 0.9 + seed) * 4) - camX;
      const y = snap(row * step + seed) - camY;
      if (x < left) continue;
      g.fillStyle = Math.sin(time * 1.8 + seed * 1.3) > 0.2 ? '#7fc4dd' : '#3f8cba';
      g.fillRect(x, y, 5, 1);
      g.fillRect(x + 2, y - 1, 2, 1);
    }
  }
  ISLANDS.forEach((s, i) => {
    const img = i ? world.islands[i] : world.island, half = img.width / 2;
    if (sx(s.x) + half < 0 || sx(s.x) - half > viewW || sy(s.z) + half < 0 || sy(s.z) - half > viewH) return;
    g.drawImage(img, sx(s.x) - half, sy(s.z) - half);
  });
  drawPiers();
}
function drawPiers() {
  for (const dock of DOCKS) {
    if (dock.nopier) continue;
    const img = pier(Math.round((dock.to - dock.from) * P));
    g.drawImage(img, sx(dock.from), sy(dock.foot.z) - 7);
  }
}

function heroDraw(a, cls, wl, time, outfit) {
  let x = sx(a.x), y = sy(a.z);
  const sink = me.dungeon ? 0 : Math.round(waterDepth(a.x, a.z) / 4);
  const phase = attackPhase(a.attack);
  const step = a.moving ? Math.floor(time * 8) % 4 : !phase && Math.floor(time * 1.6) % 2 ? -2 : -1;
  const img = heroImg(cls, wl, a.back, step, phase, outfit);
  // Vururken hedefe doğru atılır (yakıncı) ya da geri teper (menzilli)
  const push = [0, -1, cls === 'savasci' ? 2 : -1, 0][phase];
  const heading = a === my ? my.heading : a.data.ry;
  x += snap(Math.sin(heading) * push);
  y += snap(Math.cos(heading) * push);
  if (!sink) shadow(x, y, 3);
  sprite(img, x, y + 1, a.flip, sink ? sink + 1 : 0, ANCHOR);
  if (sink) { g.fillStyle = '#cdeefa'; g.fillRect(x - 4, y, 8, 1); }
}

// Dünya zemini: sonsuz çimen + eski bölge + köy zeminleri + deniz
let grassPattern = null;
function worldGround(time) {
  grassPattern = grassPattern || g.createPattern(world.grass, 'repeat');
  g.save();
  g.translate(-camX, -camY);
  g.fillStyle = grassPattern;
  g.fillRect(camX, camY, viewW + 1, viewH + 1);
  g.restore();
  // Dünyanın dışı karanlık kalır
  g.fillStyle = '#26331a';
  const l = sx(WX), t = sy(-WZ), b = sy(WZ);
  if (l > 0) g.fillRect(0, 0, l, viewH + 1);
  if (t > 0) g.fillRect(0, 0, viewW + 1, t);
  if (b < viewH) g.fillRect(0, b, viewW + 1, viewH - b + 1);
  // Doğu kıyısı: eski zeminin dışında kalan kısımlar için
  g.fillStyle = '#e3c681';
  g.fillRect(sx(108), 0, Math.round(6 * P), viewH + 1);
  g.fillStyle = '#2f78a8';
  g.fillRect(sx(114), 0, viewW + 1, viewH + 1);
  g.drawImage(world.ground, sx(world.groundOrigin), sy(world.groundOrigin));
  const vg = world.villageGround, hw = vg.width / 2, hh = vg.height / 2;
  const disc = (x, z) => { if (sx(x) > -hw && sx(x) < viewW + hw && sy(z) > -hh && sy(z) < viewH + hh) g.drawImage(vg, sx(x) - hw, sy(z) - hh); };
  for (const v of VILLAGES) disc(v.x, v.z);
  if (state) for (const h of state.homes) disc(h.x, h.z);
  seaDraw(time);
}
// Uzay: yıldızlar ve ay yüzeyi
function spaceDraw(time) {
  const step = 26;
  for (let row = Math.floor(camY / step) - 1; row * step < camY + viewH; row++) {
    for (let col = Math.floor(camX / step) - 1; col * step < camX + viewW; col++) {
      const h = (Math.imul(col, 73856093) ^ Math.imul(row, 19349663)) >>> 0;
      if (h % 3) continue;
      const x = col * step + ((h >> 3) % step) - camX, y = row * step + ((h >> 9) % step) - camY;
      g.fillStyle = Math.sin(time * 2 + (h % 7)) > 0.3 ? '#ffffff' : '#8a93c8';
      g.fillRect(Math.round(x), Math.round(y), 1 + ((h >> 5) % 9 === 0), 1 + ((h >> 5) % 9 === 0));
    }
  }
  // Gökyüzünde küçük Dünya
  const ex = viewW * 0.14, ey = viewH * 0.2;
  g.fillStyle = '#2f78a8'; g.beginPath(); g.arc(ex, ey, 14, 0, 7); g.fill();
  g.fillStyle = '#4f9a3a'; g.fillRect(ex - 8, ey - 6, 7, 5); g.fillRect(ex + 1, ey + 1, 8, 5); g.fillRect(ex - 3, ey + 7, 5, 3);
  const img = moonGround(), half = img.width / 2;
  g.drawImage(img, sx(SPACE.x) - half, sy(SPACE.z) - half);
}
// Köy bayrakları ve oyuncuların kendi köyleri
function addWorldExtras(list, time) {
  if (!state) return;
  const flag = (x, z, color) => list.push({ z: z + 1, draw: () => {
    const X = sx(x), Y = sy(z);
    g.fillStyle = '#4a3220'; g.fillRect(X, Y - 20, 1, 20);
    g.fillStyle = color; g.fillRect(X + 1, Y - 20, 8 + (Math.floor(time * 4) % 2), 5); g.fillRect(X + 1, Y - 15, 6, 1);
  } });
  for (const v of VILLAGES) if (state.owners[v.id]) flag(v.x, v.z + 6, me.vill.includes(v.id) ? '#3ddc6a' : '#e63946');
  for (const h of state.homes) {
    if (Math.hypot(h.x - my.x, h.z - my.z) > 90) continue;
    const mine = me.home && h.x === me.home.x && h.z === me.home.z, n = Math.min(8, 3 + h.hl);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.5;
      if (Math.cos(a) > 0.8) continue; // giriş güneyde
      const x = h.x + Math.sin(a) * 13, z = h.z + Math.cos(a) * 13 + 1.7;
      list.push({ z, draw: () => sprite(SPRITES.house(i), sx(x), sy(z)) });
    }
    list.push({ z: h.z + 3, draw: () => sprite(SPRITES.fountain(), sx(h.x + 1), sy(h.z + 3)) });
    if (h.hl >= 2) list.push({ z: h.z - 3, draw: () => sprite(SPRITES.tower(), sx(h.x - 8), sy(h.z - 3)) });
    if (h.hl >= 3) list.push({ z: h.z - 8, draw: () => sprite(SPRITES.keep(), sx(h.x + 7), sy(h.z - 8)) });
    flag(h.x - 3, h.z + 5, mine ? '#5fd3ff' : '#f2c14e');
  }
}

function draw(time) {
  // Kamera tam ekran pikseline oturur; karakter ekranda hiç kıpırdamaz
  camX = (Math.round(my.x * P * scale) - Math.floor(screen.width / 2)) / scale;
  camY = (Math.round(my.z * P * scale) - Math.floor(screen.height / 2)) / scale - 3;
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.imageSmoothingEnabled = false;
  const zone = me?.zone || '';
  const inDungeon = me?.dungeon;
  g.fillStyle = inDungeon ? '#14101c' : zone === 'space' ? '#04050c' : zone === 'mine' ? '#1b1512' : '#4f7632';
  g.fillRect(0, 0, viewW + 1, viewH + 1);
  if (inDungeon) {
    g.drawImage(world.dungeon, sx(DUNGEON.x) - Math.round(320 / K), sy(DUNGEON.z) - Math.round(320 / K));
    const tint = SEC_TINT[(state?.dungeon?.sec || 1) - 1];
    if (tint) {
      g.globalAlpha = 0.2;
      g.fillStyle = tint;
      g.fillRect(sx(DUNGEON.x) - 108, sy(DUNGEON.z) - 108, 216, 216);
      g.globalAlpha = 1;
    }
  } else if (zone === 'mine') {
    const img = mineGround();
    g.drawImage(img, sx(MINE.x) - Math.round(img.width / 2), sy(MINE.z) - Math.round(img.height / 2));
  } else if (zone === 'space') {
    spaceDraw(time);
  } else {
    worldGround(time);
  }

  // Her şey ayak noktasına göre sıralanıp arkadan öne çizilir
  const list = [];
  if (!zone && !inDungeon) addWorldExtras(list, time);
  if (zone === 'mine') {
    const r = MINE.rocket;
    list.push({ z: r.z, draw: () => sprite(rocketSprite('maden'), sx(r.x), sy(r.z) + 2) });
  }
  if (zone === 'space' && state) {
    list.push({ z: SPACE.z - 6, draw: () => sprite(domeBase(true), sx(SPACE.x), sy(SPACE.z - 6)) });
    for (const b of state.bases) list.push({ z: b.z, draw: () => sprite(domeBase(false), sx(b.x), sy(b.z)) });
    for (const p of state.pads) list.push({ z: p.z, draw: () => sprite(rocketSprite(p.id), sx(p.x), sy(p.z) + 2) });
  }
  if (inDungeon && state?.dungeon?.door) {
    const pulse = Math.floor(time * 4) % 2;
    list.push({ z: DOOR.z, draw: () => {
      g.fillStyle = pulse ? '#b98aff55' : '#7a3ff255';
      g.fillRect(sx(DOOR.x) - 22, sy(DOOR.z) - 12, 44, 18);
      sprite(doorSprite(), sx(DOOR.x), sy(DOOR.z) + 4);
    } });
  }
  for (const o of objects) {
    const x = sx(o.x), y = sy(o.z);
    if (x < -20 || x > viewW + 20 || y < -4 || y > viewH + 44) continue;
    list.push({ z: o.z, draw: () => sprite(o.img, x, y) });
  }
  if (inDungeon) {
    for (const t of torches) list.push({ z: t.z, draw: () => sprite(SPRITES.torch(Math.floor(time * 8 + t.x) % 2), sx(t.x), sy(t.z)) });
  }
  if (session && me) {
    list.push({ z: my.z, draw: () => (me.sailing ? shipDraw(my, me.ship, myClass, me.wl, time, me.outfit) : heroDraw(my, myClass, me.wl, time, zone === 'space' ? me.suit : me.outfit)) });
    for (const a of actors.values()) {
      const d = a.data;
      if (d.cls) {
        list.push({ z: a.z, draw: () => (d.ship ? shipDraw(a, d.ship, d.cls, d.wl, time, d.outfit) : heroDraw(a, d.cls, d.wl, time, d.outfit)) });
        continue;
      }
      list.push({
        z: a.z,
        draw: () => {
          const floating = ['lord', 'iskelet', 'ejderha', 'anka', 'ahtapot', 'ufo', 'goz', 'beyin', 'alien2'].includes(d.kind);
          const speed = d.kind === 'ejderha' ? (a.walk > 0 ? 5 : 2.5) : a.walk > 0 ? 6 : 2;
          const img = tinted(monsterSprite(d.kind, Math.floor(time * speed + d.id) % 2), d.rank);
          const sink = inDungeon || floating ? 0 : Math.round(Math.min(waterDepth(a.x, a.z), d.kind === 'kolay' ? 5 : 9) / K);
          const x = sx(a.x) + (a.hit > 0 ? Math.floor(time * 40) % 2 : 0);
          if (!sink) shadow(x, sy(a.z), img.width * 0.28);
          a.height = img.height;
          // Büyük yaratık karakterimizin önünü kapatıyorsa yarı saydam çizilir
          const behind = (a.z - my.z) * P;
          const covers = img.height > 20 && behind > 0 && behind < img.height && Math.abs(a.x - my.x) * P < img.width / 2;
          if (covers) g.globalAlpha = 0.45;
          drawMonster(g, img, d.kind, a, time, x, sy(a.z), sink);
          g.globalAlpha = 1;
        },
      });
    }
  }
  list.sort((p, q) => p.z - q.z).forEach((o) => o.draw());

  // Saldırı efektleri
  for (const e of effects) {
    if (e.age < 0) continue;
    const t = Math.min(1, e.age / e.life);
    if (e.type === 'buyucu' || e.type === 'okcu') {
      const x = sx(e.a.x + (e.b.x - e.a.x) * t), y = sy(e.a.z + (e.b.z - e.a.z) * t) - 4;
      g.save();
      g.translate(x, y);
      if (e.type === 'okcu') g.rotate(Math.atan2(e.b.z - e.a.z, e.b.x - e.a.x));
      const img = e.type === 'okcu' ? arrowSprite() : orbSprite(Math.floor(time * 14) % 2);
      g.drawImage(img, -Math.round(img.width / 2), -Math.round(img.height / 2));
      g.restore();
    } else if (e.type === 'slash') {
      const base = Math.atan2(Math.cos(e.heading), Math.sin(e.heading));
      g.fillStyle = `rgba(255,255,255,${1 - t})`;
      for (let i = 0; i <= 6 * Math.min(1, t * 2); i++) {
        const angle = base - 1.2 + i * 0.4;
        g.fillRect(snap(sx(e.who.x) + Math.cos(angle) * (7 + t * 3)), snap(sy(e.who.z) - 4 + Math.sin(angle) * (7 + t * 3)), 2, 2);
      }
    } else if (e.type === 'throw') {
      drawThrow(g, e, { x: sx(e.a.x), y: sy(e.a.z) - e.high }, { x: sx(e.b.x), y: sy(e.b.z) - 2 }, P, snap);
    } else if (e.type === 'poof') {
      g.fillStyle = `rgba(240,235,220,${1 - t})`;
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2, far = 2 + t * e.size * 0.8, size = t < 0.5 ? 2 : 1;
        g.fillRect(snap(sx(e.x) + Math.cos(angle) * far), snap(sy(e.z) - e.size * 0.4 + Math.sin(angle) * far), size, size);
      }
    }
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  labels();
}

// İsimler ve can barları büyük tuvale çizilir ki net okunsun
function text(value, x, y, color, size = 13) {
  ctx.font = `bold ${size}px monospace`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#000';
  ctx.strokeText(value, x, y);
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}
function bar(x, y, ratio) {
  ctx.fillStyle = '#200';
  ctx.fillRect(x - 24, y, 48, 6);
  ctx.fillStyle = '#ff3b3b';
  ctx.fillRect(x - 23, y + 1, 46 * Math.max(0, ratio), 4);
}
function labels() {
  if (!session || !me) return;
  const place = (value, x, z, up, color = '#ffe9a8') => text(value, sx(x) * scale, (sy(z) - up) * scale, color, 12);
  if (me.zone === 'mine') {
    place('ESKİ ROKET', MINE.rocket.x, MINE.rocket.z, 46, '#b8f0ff');
    place('ÇIKIŞ', MINE.exit.x, MINE.exit.z, 4);
  } else if (me.zone === 'space') {
    place('UZAY İSTASYONU', SPACE.x, SPACE.z - 6, 38, '#b8f0ff');
    for (const b of state.bases) place('Uzay yerleşkesi', b.x, b.z, 32, '#b8f0ff');
    for (const p of state.pads) place(ROCKETS[p.id]?.name || 'Roket', p.x, p.z, 48, '#ffe9a8');
  } else if (!me.dungeon) {
    place('LİMAN →', 22, -20, 17);
    for (const dock of DOCKS) place(dock.name, dock.foot.x, dock.foot.z, 20);
    place('MADEN ↑', MINE_IN.x, MINE_IN.z, 62, '#ffd43b');
    for (const v of VILLAGES) {
      if (Math.hypot(v.x - my.x, v.z - my.z) > 120) continue;
      const owner = state.owners[v.id];
      place(owner ? `${v.name} (${owner})` : `${v.name} · Sv.${v.lv}`, v.x, v.z, 16, !owner ? '#ffe9a8' : me.vill.includes(v.id) ? '#8dff8d' : '#ff9a9a');
    }
    for (const h of state.homes) if (Math.hypot(h.x - my.x, h.z - my.z) < 120) place(`${h.name}'in köyü · Sv.${h.hl}`, h.x, h.z, 16, '#8fe3ff');
  }
  for (const a of actors.values()) {
    const d = a.data;
    const x = sx(a.x) * scale, y = (sy(a.z) - (d.cls ? (d.ship ? 11 + SHIP_DECK[d.ship] * 2 : 11) : (a.height || 8) + 1)) * scale;
    if (x < -50 || x > screen.width + 50 || y < -30 || y > screen.height + 30) continue;
    if (d.cls && d.tier) {
      // Köylüler ve askerler
      text(d.name, x, y - 8, d.ally ? '#8dff8d' : d.nt ? '#ffe9a8' : '#ff9a6a', 11);
      if (d.hp < d.max || d.ally) bar(x, y - 4, d.hp / d.max);
    } else if (d.cls) {
      text(d.name, x, y - 8, '#fff');
      bar(x, y - 4, d.hp / d.max);
    } else {
      const [name, color] = NAMES[d.tier];
      const own = d.tier === 'extra' || d.tier === 'zindan';
      text(own ? d.name.split(' (')[0] : name, x, y - 8, d.rank ? RANK_COLORS[d.rank] : color, 12);
      if (d.hp < d.max) bar(x, y - 4, d.hp / d.max);
    }
  }
  for (const e of effects) {
    if (e.type === 'number') text(String(e.n), sx(e.x) * scale, (sy(e.z) - 8 - e.age * 8) * scale, '#ffd43b', 16);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  if (me) update(dt);
  else animateCards(now / 1000);
  for (let i = effects.length - 1; i >= 0; i--) {
    effects[i].age += dt;
    if (effects[i].age >= effects[i].life) effects.splice(i, 1);
  }
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
