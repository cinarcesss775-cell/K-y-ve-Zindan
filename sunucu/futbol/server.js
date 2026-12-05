// Oda sunucusu - ek paket gerektirmez: node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const zlib = require('zlib');
const { pathToFileURL } = require('url');

const PORT = Number(process.env.PORT) || 3003;
const PUBLIC = path.join(__dirname, 'public');
const MAX_ROOMS = 15;
const LETTERS = 'ABCDEFGHJKLMNPRSTUVYZ23456789';
const STEP = 1 / 60, SEND_EVERY = 4; // 60 adım/sn hesap, 15 durum/sn gönderim

let Match;
const rooms = new Map();
let nextId = 1;

function newCode() {
  let code;
  do code = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  while (rooms.has(code));
  return code;
}
function findClient(id) {
  for (const room of rooms.values()) {
    const client = room.clients.get(id);
    if (client) return { room, client };
  }
  return null;
}
function remove(room, id) {
  room.clients.delete(id);
  room.match.leave(id);
}

function join(body) {
  const team = body.team === 1 ? 1 : 0;
  const name = String(body.name || '').replace(/[<>]/g, '').trim().slice(0, 12) || 'Oyuncu';
  const wanted = String(body.room || '').trim().toUpperCase();
  let room;
  if (wanted === 'YENI') {
    if (rooms.size >= MAX_ROOMS) return { error: 'Çok fazla oda açık, biraz sonra dene' };
    room = { code: newCode(), match: new Match(), clients: new Map(), empty: 0 };
    rooms.set(room.code, room);
  } else {
    room = rooms.get(wanted);
    if (!room) return { error: 'Bu kodda bir oda yok' };
  }
  const id = nextId++;
  if (!room.match.join(id, team, name)) return { error: 'Bu takım dolu, diğer takımı seç' };
  const client = { id, secret: crypto.randomBytes(16).toString('hex'), res: null };
  room.clients.set(id, client);
  setTimeout(() => { if (!client.res) remove(room, id); }, 10000);
  return { id, secret: client.secret, room: room.code, team, you: room.match.clients.get(id).player };
}

function handleInput(body) {
  const found = findClient(body.id);
  if (!found || found.client.secret !== body.secret) return { error: 'Bağlantı koptu' };
  const { match } = found.room;
  if (typeof body.action === 'string') match.action(body.id, body.action, body.power);
  else match.input(body.id, Number(body.mx) || 0, Number(body.my) || 0, body.sprint);
  return {};
}

let tick = 0, last = Date.now(), owed = 0;
function loop() {
  const now = Date.now();
  owed = Math.min(0.25, owed + (now - last) / 1000);
  last = now;
  while (owed >= STEP) {
    owed -= STEP;
    tick++;
    for (const room of rooms.values()) {
      if (!room.clients.size) {
        room.empty += STEP;
        if (room.empty > 60) rooms.delete(room.code);
        continue;
      }
      room.empty = 0;
      room.match.step(STEP);
      if (tick % SEND_EVERY) continue;
      const state = room.match.snapshot();
      for (const client of room.clients.values()) {
        client.res?.write(`data: ${JSON.stringify({ ...state, you: room.match.clients.get(client.id).player })}\n\n`);
      }
    }
  }
}

const TYPES = { '.js': 'text/javascript', '.json': 'application/json', '.html': 'text/html', '.png': 'image/png' };

// route: istek yolu ("/", "/join" ...). cross: başka siteden (GitHub sayfası) gelen isteklere izin ver
function handle(req, res, url, route = url.pathname, cross = false) {
  if (cross) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '7200' });
      return res.end();
    }
  }
  if (req.method === 'GET' && route === '/events') {
    const found = findClient(Number(url.searchParams.get('id')));
    if (!found || found.client.secret !== url.searchParams.get('secret') || found.client.res) { res.writeHead(403); return res.end(); }
    const { room, client } = found;
    const headers = { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' };
    const zip = String(req.headers['accept-encoding']).includes('gzip') ? zlib.createGzip() : null;
    if (zip) headers['Content-Encoding'] = 'gzip';
    res.writeHead(200, headers);
    if (zip) {
      zip.pipe(res);
      zip.on('error', () => res.destroy());
      client.res = { write(text) { zip.write(text); zip.flush(zlib.constants.Z_SYNC_FLUSH); } };
    } else client.res = res;
    req.on('close', () => { client.res = null; remove(room, client.id); zip?.destroy(); });
    return;
  }
  if (req.method === 'POST' && (route === '/join' || route === '/input')) {
    if (!String(req.headers['content-type']).startsWith('application/json')) { res.writeHead(415); return res.end(); }
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 1000) req.destroy(); });
    req.on('end', () => {
      let out;
      try {
        const body = JSON.parse(data);
        if (!Match) out = { error: 'Sunucu açılıyor, birazdan tekrar dene' };
        else out = route === '/join' ? join(body) : handleInput(body);
      } catch { out = { error: 'Hatalı istek' }; }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(out));
    });
    return;
  }
  const file = route === '/' ? 'index.html' : route.slice(1);
  if (!fs.readdirSync(PUBLIC).includes(file)) { res.writeHead(404); return res.end('Bulunamadı'); }
  const type = TYPES[path.extname(file)] || 'text/plain';
  res.writeHead(200, { 'Content-Type': type === 'image/png' ? type : `${type}; charset=utf-8`, 'Cache-Control': 'no-cache' });
  fs.createReadStream(path.join(PUBLIC, file)).pipe(res);
}

function start() {
  return import(pathToFileURL(path.join(PUBLIC, 'sim.js'))).then((sim) => {
    Match = sim.Match;
    last = Date.now();
    setInterval(loop, 1000 / 60);
  });
}

// Başka bir sunucunun içinden çağrılır (internette /futbol adresi)
module.exports = {
  start,
  handle(req, res, url) {
    if (url.pathname === '/futbol') {
      res.writeHead(301, { Location: `/futbol/${url.search}` });
      return res.end();
    }
    handle(req, res, url, url.pathname.slice('/futbol'.length), true);
  },
};

// Tek başına çalıştırıldığında (OYUNU_BASLAT.bat)
if (require.main === module) start().then(() => {
  http.createServer((req, res) => handle(req, res, new URL(req.url, 'http://x'))).listen(PORT, () => {
    console.log(`\nYÇC Futbol hazır!  Bu bilgisayarda:  http://localhost:${PORT}`);
    for (const list of Object.values(os.networkInterfaces())) {
      for (const n of list) {
        if (n.family === 'IPv4' && !n.internal) console.log(`Aynı Wi-Fi'daki arkadaşların:  http://${n.address}:${PORT}`);
      }
    }
    console.log('\nOyunu kapatmak için bu pencereyi kapat.\n');
  });
});
