// Ekran, kontroller ve bağlantı
import { Match, FIELD, TEAM } from './sim.js';
import { S, Q, paintPitch, playerSprite, drawBall, drawPost, drawCrossbar, drawFlag } from './cizim.js';
import { unlock, toggle, play, excite, settings } from './ses.js';

const $ = (id) => document.getElementById(id);
const screen_ = window.screen; // cihaz ekranı (aşağıdaki "screen" oyun tuvalidir)
const screen = $('screen'), g = screen.getContext('2d');
const map = $('map').getContext('2d');
const pitch = paintPitch();
const touch = matchMedia('(pointer: coarse)').matches;
if (touch) document.body.classList.add('touch');

let scale = 4;
function resize() {
  screen.width = innerWidth;
  screen.height = innerHeight;
  // Ekranda yaklaşık 60 metre genişlik görünsün
  scale = Math.max(2, Math.round(Math.min(innerWidth / (touch ? 250 : 300), innerHeight / 170)));
}
addEventListener('resize', resize);
resize();

// ---------- Menü ----------
let mode = 'solo', team = 0;
function choose() {
  for (const b of $('modes').children) b.classList.toggle('on', b.dataset.mode === mode);
  for (const b of $('teams').children) b.classList.toggle('on', Number(b.dataset.team) === team);
  $('code').style.display = mode === 'katil' ? 'block' : 'none';
  $('teams').style.display = mode === 'solo' ? 'none' : 'flex';
}
for (const b of $('modes').children) b.onclick = () => { mode = b.dataset.mode; choose(); };
for (const b of $('teams').children) b.onclick = () => { team = Number(b.dataset.team); choose(); };
const invited = new URLSearchParams(location.search).get('oda');
if (invited) { mode = 'katil'; $('code').value = invited.slice(0, 4).toUpperCase(); }
$('name').value = localStorage.getItem('futbol-ad') || '';
choose();

// ---------- Maç bağlantısı ----------
// game.kind: 'demo' (menü arkasında botlar), 'solo', 'online'
let game = null, view = null, previous = null, receivedAt = 0, interval = 66;

function startDemo() {
  const match = new Match();
  game = { kind: 'demo', match, you: -1 };
  view = match.snapshot();
}
startDemo();

function startSolo(name) {
  const match = new Match();
  match.join('ben', 0, name);
  game = { kind: 'solo', match, team: 0, you: match.clients.get('ben').player };
  view = match.snapshot();
}

// GitHub'daki sayfada oda sunucusu yoktur; odalar Render'daki sunucuda açılır
const SERVER = location.hostname.endsWith('github.io') ? 'https://ycc-koy-ve-zindan.onrender.com/futbol/' : '';
async function post(url, body) {
  const r = await fetch(SERVER + url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('Oda sunucusuna ulaşılamadı, biraz sonra tekrar dene');
  return r.json();
}

async function startOnline(name) {
  const code = $('code').value.trim().toUpperCase();
  if (mode === 'katil' && code.length !== 4) throw new Error('4 harfli oda kodunu yaz');
  const out = await post('join', { name, team, room: mode === 'yeni' ? 'YENI' : code });
  if (out.error) throw new Error(out.error);
  const source = new EventSource(`${SERVER}events?id=${out.id}&secret=${out.secret}`);
  const session = { kind: 'online', session: { id: out.id, secret: out.secret }, source, team: out.team, you: out.you, room: out.room };
  source.onmessage = (e) => {
    const data = JSON.parse(e.data);
    const now = performance.now();
    previous = view;
    interval = Math.min(150, Math.max(40, now - receivedAt));
    receivedAt = now;
    view = data;
    session.you = data.you;
    data.events.forEach(onEvent);
  };
  source.onerror = () => { leave(); $('error').textContent = 'Sunucuyla bağlantı koptu'; };
  game = session;
  previous = view = null;
}

$('play').onclick = async () => {
  unlock();
  const name = $('name').value.trim() || 'Sen';
  localStorage.setItem('futbol-ad', name);
  $('error').textContent = '';
  $('play').disabled = true;
  if (touch) fullScreen();
  if (mode !== 'solo') $('error').textContent = 'Bağlanıyor… (sunucu uyuyorsa bir dakika sürebilir)';
  try {
    if (mode === 'solo') startSolo(name);
    else await startOnline(name);
    $('error').textContent = '';
    $('menu').style.display = 'none';
    $('hud').style.display = 'block';
    $('roomline').style.display = game.room ? 'block' : 'none';
    $('room').textContent = game.room || '';
    document.activeElement?.blur();
  } catch (e) {
    $('error').textContent = e.name === 'TypeError' ? 'Sunucuya ulaşılamadı' : e.message;
  }
  $('play').disabled = false;
};

// Telefonda tam ekran ve yan görünüm (destekleyen tarayıcılarda)
async function fullScreen() {
  try {
    await document.documentElement.requestFullscreen();
    await screen_.orientation.lock('landscape');
  } catch { /* iPhone gibi desteklemeyen cihazlar */ }
}
function leave() {
  game?.source?.close();
  $('menu').style.display = 'flex';
  $('hud').style.display = 'none';
  $('end').style.display = 'none';
  keys.clear();
  charge = null;
  startDemo();
}
$('quit').onclick = leave;
$('tomenu').onclick = leave;
$('again').onclick = (e) => { e.target.blur(); act('again'); };
$('invite').onclick = async (e) => {
  e.target.blur();
  // Uygulamanın adresi yalnız bu bilgisayarda geçerlidir; orada yalnız kod gönderilir
  const app = SERVER && !location.hostname.endsWith('github.io');
  const link = app ? game.room : `${location.origin}${location.pathname}?oda=${game.room}`;
  try {
    await navigator.clipboard.writeText(link);
    banner(app ? 'Oda kodu kopyalandı' : 'Davet bağlantısı kopyalandı', 1.5);
  } catch { banner(`Oda kodu: ${game.room}`, 3); }
};
function soundLabel() { $('sound').textContent = `Ses: ${settings.ses ? 'Açık' : 'Kapalı'}`; }
$('sound').onclick = (e) => { toggle(); soundLabel(); e.target.blur(); };
soundLabel();

let bannerUntil = 0;
function banner(text, seconds) {
  $('banner').textContent = text;
  bannerUntil = performance.now() + seconds * 1000;
}
function onEvent(e) {
  if (game.kind === 'demo') return;
  play(e.t);
  if (e.t === 'gol') banner(`GOOOL! ${e.team ? 'KIRMIZI' : 'MAVİ'}`, 2.8);
  if (e.t === 'duduk') banner(e.label, 1.4);
  if (e.t === 'kurtaris') banner('KURTARIŞ!', 1);
}

// ---------- Kontroller ----------
const keys = new Set(), stick = { x: 0, y: 0 };
let sprintHeld = false;
const hasBall = () => !!view && game.you >= 0 && view.b[3] === game.you;

function act(name, power) {
  if (!game || game.kind === 'demo') return;
  if (game.kind === 'solo') game.match.action('ben', name, power);
  else post('input', { ...game.session, action: name, power }).catch(() => {});
}
// Pas, ara pas ve şut: basılı tuttukça güç dolar, bırakınca vurulur
const CHARGE_MS = 1000;
let charge = null; // { name, source, start }
const power = () => Math.min(1, (performance.now() - charge.start) / CHARGE_MS);
function press(name, source) {
  if (name !== 'shot' && name !== 'pass' && name !== 'through') return act(name);
  charge = { name, source, start: performance.now() };
}
function release(source) {
  if (charge?.source !== source) return;
  const { name } = charge, force = power();
  charge = null;
  if (hasBall()) act(name, force);
}
function input() {
  let x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  let y = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  if (stick.x || stick.y) { x = stick.x; y = stick.y; }
  return { mx: x, my: y, sprint: sprintHeld || keys.has('ShiftLeft') || keys.has('ShiftRight') };
}
const KEYMAP = { Space: () => press(hasBall() ? 'shot' : 'slide', 'Space'), KeyE: () => press(hasBall() ? 'pass' : 'call', 'KeyE'), KeyQ: () => press(hasBall() ? 'through' : 'switch', 'KeyQ') };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || !game || game.kind === 'demo') return;
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  keys.add(e.code);
  if (!e.repeat) KEYMAP[e.code]?.();
});
addEventListener('keyup', (e) => { keys.delete(e.code); release(e.code); });
addEventListener('blur', () => { keys.clear(); sprintHeld = false; stick.x = stick.y = 0; charge = null; });
addEventListener('contextmenu', (e) => e.preventDefault());

for (const [id, name] of [['bShot', 'shot'], ['bPass', 'pass'], ['bThrough', 'through'], ['bSlide', 'slide'], ['bCall', 'call'], ['bSwitch', 'switch']]) {
  $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); $(id).setPointerCapture(e.pointerId); press(name, id); });
  $(id).addEventListener('pointerup', () => release(id));
  $(id).addEventListener('pointercancel', () => { if (charge?.source === id) charge = null; });
}
$('bSprint').addEventListener('pointerdown', (e) => { e.preventDefault(); sprintHeld = true; $('bSprint').setPointerCapture(e.pointerId); $('bSprint').classList.add('down'); });
for (const type of ['pointerup', 'pointercancel']) $('bSprint').addEventListener(type, () => { sprintHeld = false; $('bSprint').classList.remove('down'); });

// Dokunmatik hareket çubuğu
function moveStick(e) {
  const box = $('stick').getBoundingClientRect();
  let x = (e.clientX - box.x - box.width / 2) / 45, y = (e.clientY - box.y - box.height / 2) / 45;
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  stick.x = len < 0.2 ? 0 : x;
  stick.y = len < 0.2 ? 0 : y;
  $('stick').firstElementChild.style.transform = `translate(${x * 34}px, ${y * 34}px)`;
}
$('stick').addEventListener('pointerdown', (e) => { $('stick').setPointerCapture(e.pointerId); moveStick(e); });
$('stick').addEventListener('pointermove', (e) => { if ($('stick').hasPointerCapture(e.pointerId)) moveStick(e); });
for (const type of ['pointerup', 'pointercancel']) {
  $('stick').addEventListener(type, () => { stick.x = stick.y = 0; $('stick').firstElementChild.style.transform = ''; });
}

setInterval(() => {
  if (game?.kind === 'online') post('input', { ...game.session, ...input() }).catch(() => {});
}, 60);

// Düğmeler topun sende olup olmadığına göre değişir
let shown = null;
function buttons() {
  const mine = hasBall();
  if (mine === shown) return;
  shown = mine;
  for (const id of ['bShot', 'bPass', 'bThrough']) $(id).style.display = mine ? '' : 'none';
  for (const id of ['bSlide', 'bCall', 'bSwitch']) $(id).style.display = mine ? 'none' : '';
}

// ---------- Çizim ----------
let camX = 0, camY = 0;
const anim = Array.from({ length: TEAM * 2 }, () => 0);
const snap = (v) => Math.round(v * scale) / scale;

function positions() {
  if (game.kind !== 'online' || !previous) return view;
  // İki durum arası yumuşatılır
  const t = Math.min(1, (performance.now() - receivedAt) / interval);
  const mix = (a, b) => (Math.abs(b - a) > 8 ? b : a + (b - a) * t);
  return {
    ...view,
    p: view.p.map((p, i) => [mix(previous.p[i][0], p[0]), mix(previous.p[i][1], p[1]), p[2], p[3], p[4]]),
    b: [mix(previous.b[0], view.b[0]), mix(previous.b[1], view.b[1]), mix(previous.b[2], view.b[2]), view.b[3]],
  };
}

function draw(now, dt) {
  const time = now / 1000;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#2c6b2f';
  g.fillRect(0, 0, screen.width, screen.height);
  if (!view) return;
  const state = positions();
  const [bx, by, bz, owner] = state.b;
  const you = game.you >= 0 ? state.p[game.you] : null;
  const viewW = screen.width / scale, viewH = screen.height / scale;
  // Kamera top ile senin arana bakar
  let fx = bx, fy = by;
  if (you) {
    fx = you[0] + Math.max(-viewW / S / 3, Math.min(viewW / S / 3, (bx - you[0]) * 0.5));
    fy = you[1] + Math.max(-viewH / S / 3, Math.min(viewH / S / 3, (by - you[1]) * 0.5));
  }
  const follow = Math.min(1, dt * 7);
  const clampCam = (v, size, view_) => (size <= view_ ? (size - view_) / 2 : Math.max(0, Math.min(size - view_, v)));
  const tx = clampCam((fx - pitch.originX) * S - viewW / 2, pitch.image.width, viewW);
  const ty = clampCam((fy - pitch.originY) * S * Q - viewH / 2, pitch.image.height, viewH);
  camX += (tx - camX) * follow;
  camY += (ty - camY) * follow;
  const sx = (x) => snap((x - pitch.originX) * S - camX);
  const sy = (y) => snap((y - pitch.originY) * S * Q - camY);

  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.imageSmoothingEnabled = false;
  g.drawImage(pitch.image, -snap(camX), -snap(camY));

  const calling = state.p.map((p) => p[4] === 'c');
  const myTeam = game.team;
  const iHaveBall = game.you >= 0 && owner === game.you;

  const list = [];
  state.p.forEach(([x, y, dir, speed, flag], i) => {
    anim[i] += dt * speed * 1.25;
    list.push({
      y,
      draw() {
        const side = i < TEAM ? 0 : 1, keeper = i % TEAM === 0;
        const px = sx(x), py = sy(y);
        const cos = Math.cos(dir), sin = Math.sin(dir);
        const facing = Math.abs(cos) > 0.6 ? 'yan' : sin > 0 ? 'on' : 'arka';
        const flip = facing === 'yan' && cos < 0;
        g.fillStyle = 'rgba(0,0,0,.25)';
        g.fillRect(px - 4, py - 1, 8, 2);
        // Seni ve pas isteyeni gösteren halka
        if (i === game.you) ring(px, py, 7, '#ffe14d');
        if (iHaveBall && calling[i] && side === myTeam) {
          ring(px, py, 8 + (Math.floor(time * 8) % 2) * 2, '#ffffff');
          g.fillStyle = 'rgba(255,240,90,.45)';
          g.fillRect(px - 7, py - 20, 14, 21);
        }
        if (flag === 's' || flag === 'd' || flag === 'u' || flag === 'v') {
          const sprite = playerSprite(side, keeper, i % TEAM, 'yan', flag === 'd' ? 'dus' : 'kay');
          g.save();
          g.translate(px, py);
          if (flag === 'u' || flag === 'v') {
            // Kaleci uçuşu: yana yatıp havalanır
            g.translate(0, -5);
            g.rotate(flag === 'u' ? -Math.PI / 2 : Math.PI / 2);
          } else if (cos > 0) g.scale(-1, 1); // ayaklar gittiği yöne
          g.drawImage(sprite, -9, -7);
          g.restore();
          if (flag === 's' && speed > 5) {
            g.fillStyle = 'rgba(225,210,170,.8)';
            for (let k = 0; k < 4; k++) g.fillRect(snap(px - cos * (9 + k * 3)), snap(py - sin * (6 + k * 2) - (k % 2)), 2, 1);
          }
          return;
        }
        const pose = flag === 't' ? 'tac' : flag === 'c' ? 'el' : flag === 'k' ? 'vur' : speed > 0.8 ? Math.floor(anim[i]) % 4 : 'dur';
        const sprite = playerSprite(side, keeper, i % TEAM, facing, pose);
        g.save();
        g.translate(px, py);
        if (flip) g.scale(-1, 1);
        g.drawImage(sprite, -7, -17);
        g.restore();
      },
    });
  });
  list.push({ y: by + 0.05, draw: () => drawBall(g, sx(bx), sy(by), bz, Math.floor((bx + by) * 3) & 3) });
  for (const s of [-1, 1]) {
    const x = s * FIELD.w / 2;
    list.push({ y: -FIELD.goal, draw: () => drawPost(g, sx(x), sy(-FIELD.goal), true) });
    list.push({ y: FIELD.goal, draw: () => { drawCrossbar(g, sx(x), sy(-FIELD.goal), sy(FIELD.goal)); drawPost(g, sx(x), sy(FIELD.goal)); } });
  }
  for (const x of [-FIELD.w / 2, FIELD.w / 2]) {
    for (const y of [-FIELD.h / 2, FIELD.h / 2]) list.push({ y, draw: () => drawFlag(g, sx(x), sy(y), Math.floor(time * 4) % 2) });
  }
  list.sort((a, b) => a.y - b.y).forEach((o) => o.draw());

  // Pas isteyen için büyük ok
  if (iHaveBall) {
    state.p.forEach(([x, y], i) => {
      if (!calling[i] || (i < TEAM ? 0 : 1) !== myTeam || i === game.you) return;
      let px = sx(x), py = sy(y) - 24 - (Math.floor(time * 6) % 2) * 2;
      // Ekran dışındaysa kenarda gösterilir
      px = Math.max(6, Math.min(viewW - 6, px));
      py = Math.max(16, Math.min(viewH - 8, py));
      g.fillStyle = '#ffe14d';
      for (let k = 0; k < 6; k++) g.fillRect(px - 5 + k, py + k, 11 - k * 2, 1);
      g.fillRect(px - 2, py - 5, 4, 5);
    });
  }

  // İsimler
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (game.kind !== 'demo') {
    for (const [i, name] of Object.entries(state.names)) {
      const [x, y] = state.p[i];
      label(Number(i) === game.you ? `▼ ${name}` : name, sx(x) * scale, (sy(y) - 19) * scale, Number(i) === game.you ? '#ffe14d' : '#fff');
    }
  }
  drawPower(state, sx, sy);
  drawMap(state);
}
// Oyuncunun başının üstünde güç çubuğu
function drawPower(state, sx, sy) {
  if (charge && !hasBall()) charge = null;
  if (!charge) return;
  const [x, y] = state.p[game.you];
  const force = power(), w = 70, left = sx(x) * scale - w / 2, top = (sy(y) - 19) * scale - 26; // adın hemen üstü
  g.fillStyle = '#000c';
  g.fillRect(left - 3, top - 3, w + 6, 14);
  // Şutta kırmızı bölge: top dışarı gider
  if (charge.name === 'shot') {
    g.fillStyle = '#6b1f1f';
    g.fillRect(left + w * 0.85, top, w * 0.15, 8);
  }
  g.fillStyle = charge.name === 'shot' && force > 0.85 ? '#ff3b3b' : force > 0.5 ? '#ffd43b' : '#7ee05a';
  g.fillRect(left, top, w * force, 8);
}
function ring(x, y, r, color) {
  g.fillStyle = color;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    g.fillRect(snap(x + Math.cos(a) * r), snap(y + Math.sin(a) * r * 0.5), 1, 1);
  }
}
function label(text, x, y, color) {
  g.font = 'bold 13px monospace';
  g.textAlign = 'center';
  g.lineWidth = 4;
  g.strokeStyle = '#000';
  g.strokeText(text, x, y);
  g.fillStyle = color;
  g.fillText(text, x, y);
}
function drawMap(state) {
  if (game.kind === 'demo') return;
  map.clearRect(0, 0, 160, 104);
  const mx = (x) => 80 + (x / FIELD.w) * 154, my = (y) => 52 + (y / FIELD.h) * 98;
  map.strokeStyle = '#fff6';
  map.strokeRect(3, 3, 154, 98);
  map.fillStyle = '#fff6';
  map.fillRect(80, 3, 1, 98);
  state.p.forEach(([x, y], i) => {
    map.fillStyle = i === game.you ? '#ffe14d' : i < TEAM ? '#6aa6ff' : '#ff6a72';
    map.fillRect(mx(x) - 2, my(y) - 2, 5, 5);
  });
  map.fillStyle = '#fff';
  map.fillRect(mx(state.b[0]) - 1, my(state.b[1]) - 1, 3, 3);
}

function hud() {
  if (!view || game.kind === 'demo') return;
  $('s0').textContent = view.score[0];
  $('s1').textContent = view.score[1];
  $('clock').textContent = `${Math.floor(view.time / 60)}:${String(view.time % 60).padStart(2, '0')}`;
  if (performance.now() > bannerUntil) $('banner').textContent = '';
  $('end').style.display = view.over ? 'flex' : 'none';
  if (view.over) {
    const [a, b] = view.score;
    const mine = view.score[game.team], other = view.score[1 - game.team];
    $('result').textContent = `${mine > other ? 'KAZANDIN!' : mine < other ? 'KAYBETTİN' : 'BERABERE'}  ${a} - ${b}`;
  }
  buttons();
}

// Top sürerken ayak sesi, kaleye yaklaşınca tribün
let touchWait = 0;
function matchSounds(dt) {
  if (!view || game.kind === 'demo') return excite(0);
  const [bx, by, , owner] = view.b;
  excite(view.over ? 0 : Math.max(0, (Math.abs(bx) - 20) / 22) * (Math.abs(by) < 18 ? 1 : 0.5));
  if ((touchWait -= dt) > 0 || owner === null || view.set || view.p[owner][3] < 2) return;
  touchWait = view.p[owner][3] > 8 ? 0.24 : 0.34;
  if (owner === game.you) play('dokunus');
}
addEventListener('click', (e) => { if (e.target.closest('#menu button, #corner button, #end button')) { unlock(); play('tik'); } });

let last = performance.now(), left = 0;
const STEP = 1 / 60;
function frame(now) {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  if (game.match) {
    const m = game.match;
    if (game.kind === 'solo') {
      const i = input();
      m.input('ben', i.mx, i.my, i.sprint);
    }
    left += dt;
    while (left >= STEP) { m.step(STEP); left -= STEP; }
    view = m.snapshot();
    if (game.kind === 'solo') game.you = m.clients.get('ben').player;
    else if (view.over) m.reset();
    view.events.forEach(onEvent);
  }
  matchSounds(dt);
  hud();
  draw(now, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
