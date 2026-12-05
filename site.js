// Sayfadaki canlı pixel çizimler: oyunun kendi çizim kodunu kullanır
const { heroSprite, ANCHOR, monsterSprite } = OYUN.sprites;
const { PX, objects, buildWorld } = OYUN.world;
const { K } = OYUN.pixel;
const { drawMonster, attackPhase, ATTACK } = OYUN.animasyon;
const { drawThrow } = OYUN.patron;
const { OUTFITS } = OYUN.kiyafetler;

const P = PX / K;
const world = buildWorld();
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Üstteki köy manzarası ----------
const koy = document.getElementById('koy');
const walkers = [
  { cls: 'savasci', z: 5, from: -9, span: 18, speed: 3, offset: 0 },
  { cls: 'buyucu', z: 8, from: -11, span: 22, speed: 2.4, offset: 9 },
  { cls: 'okcu', z: 11, from: -8, span: 16, speed: 2.7, offset: 20 },
];

function drawVillage(time) {
  const scale = koy.clientWidth < 700 ? 3 : 4;
  const w = Math.ceil(koy.clientWidth / scale), h = Math.ceil(koy.clientHeight / scale);
  if (koy.width !== w || koy.height !== h) { koy.width = w; koy.height = h; }
  const g = koy.getContext('2d');
  g.imageSmoothingEnabled = false;
  const camX = Math.round(-w / 2), camY = Math.round(2 * P - h * 0.4);
  const sx = (x) => Math.round(x * P) - camX, sy = (z) => Math.round(z * P) - camY;
  g.fillStyle = '#4f7632';
  g.fillRect(0, 0, w, h);
  g.drawImage(world.ground, sx(world.groundOrigin), sy(world.groundOrigin));
  const list = objects.map((o) => ({ z: o.z, img: o.img, x: sx(o.x), y: sy(o.z) }))
    .filter((o) => o.x > -30 && o.x < w + 30 && o.y > -5 && o.y < h + 50);
  for (const walker of walkers) {
    // Bir uçtan diğerine gidip gelir
    const way = (time * walker.speed + walker.offset) % (walker.span * 2);
    const right = way < walker.span;
    const x = walker.from + (right ? way : walker.span * 2 - way);
    const img = heroSprite(walker.cls, 1, false, Math.floor(time * 8) % 4, 0);
    list.push({ z: walker.z, img, x: sx(x), y: sy(walker.z), flip: !right, anchor: ANCHOR });
  }
  for (const o of list.sort((a, b) => a.z - b.z)) {
    g.save();
    g.translate(o.x, o.y - o.img.height);
    if (o.flip) g.scale(-1, 1);
    g.drawImage(o.img, -(o.anchor ?? Math.round(o.img.width / 2)), 0);
    g.restore();
  }
}

// ---------- Kahraman kartları: yürür, sonra saldırır ----------
function drawHeroes(time) {
  document.querySelectorAll('.kahraman').forEach((canvas, i) => {
    const g = canvas.getContext('2d');
    const t = (time + i * 0.5) % 2.4;
    const attacking = t > 2.4 - ATTACK;
    const phase = attacking ? attackPhase(2.4 - t) : 0;
    const step = attacking ? -1 : Math.floor(time * 7) % 4;
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(heroSprite(canvas.dataset.sinif, 1, false, step, phase), 0, 0);
  });
}

// ---------- Patron kartları: saldırılarını gösterir ----------
function drawBosses(time) {
  document.querySelectorAll('.patron').forEach((canvas, i) => {
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, canvas.width, canvas.height);
    const kind = canvas.dataset.tur, fly = 1, cycle = 2.4;
    const t = (time + i * 0.7) % cycle;
    const img = monsterSprite(kind, Math.floor(time * 2.5) % 2);
    const actor = { walk: 0, attack: t < ATTACK ? ATTACK - t : 0, hit: 0, ranged: true, flip: false, data: { id: i, ry: Math.PI / 2 } };
    drawMonster(g, img, kind, actor, time, 24, 46, 0);
    g.drawImage(heroSprite('savasci', 1, false, -1, 0), 70, 34);
    if (t < fly + 0.35) {
      const effect = { kind: canvas.dataset.atis, age: t, time: fly, radius: 2.6 };
      drawThrow(g, effect, { x: 30, y: 24 }, { x: 78, y: 44 }, P, Math.round);
    }
  });
}

// ---------- Kıyafetler ----------
for (const outfit of OUTFITS) {
  const card = document.createElement('article');
  const canvas = document.createElement('canvas');
  canvas.width = 19;
  canvas.height = 13;
  canvas.getContext('2d').drawImage(heroSprite('savasci', 1, false, -1, 0, outfit.id), 0, 0);
  const name = document.createElement('b');
  name.textContent = outfit.name;
  const info = document.createElement('span');
  info.textContent = `${outfit.price ? outfit.price + ' altın' : 'bedava'} · koruma %${Math.round(outfit.armor * 100)}`;
  card.append(canvas, name, info);
  document.getElementById('kiyafetler').append(card);
}

function frame(now) {
  const time = now / 1000;
  drawVillage(time);
  drawHeroes(time);
  drawBosses(time);
  if (!still) requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (still) addEventListener('resize', () => requestAnimationFrame(frame));
