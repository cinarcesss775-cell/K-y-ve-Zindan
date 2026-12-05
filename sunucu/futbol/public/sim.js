// Maçın bütün kuralları. Tek başına oynarken tarayıcıda, odada oynarken sunucuda çalışır.
// Saha metre cinsindendir; (0,0) orta nokta. Mavi (0) sağa, kırmızı (1) sola hücum eder.
export const FIELD = { w: 84, h: 54, goal: 3.8, bar: 2.8, box: 12, boxHalf: 15 };
export const TEAM = 5; // takımdaki oyuncu sayısı
export const MATCH_TIME = 240;
const HX = FIELD.w / 2, HY = FIELD.h / 2;
const GRAVITY = 20, FRICTION = 0.8;
const RUN = 7, SPRINT = 9.8;

// Kaleci, iki savunma, orta saha, forvet: mavi takıma göre (kırmızı için aynalanır)
const SHAPE = [
  ['gk', -39.5, 0],
  ['df', -25, -12], ['df', -25, 12],
  ['mf', -13, -4],
  ['fw', -3, 7],
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const side = (team) => (team ? -1 : 1); // hücum yönü

export class Match {
  constructor(random = Math.random) {
    this.rnd = random;
    this.clients = new Map(); // id -> { player, team, name, mx, my, sprint }
    this.events = [];
    this.players = [];
    for (let team = 0; team < 2; team++) {
      SHAPE.forEach(([role, x, y], num) => {
        this.players.push({ id: team * TEAM + num, team, num, role, bx: x * side(team), by: y * side(team), human: null });
      });
    }
    this.reset();
  }

  reset() {
    this.score = [0, 0];
    this.time = MATCH_TIME;
    this.over = false;
    this.saved = [false, false]; // kalecinin son isabetli şutu tutup tutmadığı
    this.kickoff(0);
  }

  kickoff(team) {
    for (const p of this.players) {
      Object.assign(p, {
        x: Math.min(-1, p.bx * side(p.team)) * side(p.team), y: p.by, vx: 0, vy: 0, dir: p.team ? Math.PI : 0,
        slide: 0, down: 0, kick: 0, call: 0, dive: 0, diveY: 0, cool: 0, think: 0, hold: 0,
      });
    }
    this.ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, target: null, spot: null, shot: null, skip: {} };
    // Başlama vuruşu: o takımda insan varsa onun oyuncusu başlar
    const human = [...this.clients.values()].find((c) => c.team === team);
    const starter = human ? this.players[human.player] : this.players[team * TEAM + 4];
    starter.x = -0.8 * side(team);
    starter.y = 0;
    this.give(starter);
    this.freeze = 1.2;
    this.goalWait = 0;
    this.set = null;
    this.box = null;
    this.events.push({ t: 'dudu' });
  }

  // ---------- İnsan oyuncular ----------
  join(id, team, name) {
    const free = [4, 3, 2, 1, 0].map((n) => this.players[team * TEAM + n]).find((p) => p.human === null);
    if (!free) return false;
    free.human = id;
    this.clients.set(id, { player: free.id, team, name, mx: 0, my: 0, sprint: false });
    // Maçın başındaysa topu bu oyuncu alsın
    if (this.freeze > 0 && this.ball.owner !== null && this.players[this.ball.owner].team === team && !this.players[this.ball.owner].human) {
      const old = this.players[this.ball.owner];
      [old.x, old.y, free.x, free.y] = [free.x, free.y, old.x, old.y];
      this.give(free);
    }
    return true;
  }
  leave(id) {
    const c = this.clients.get(id);
    if (c) this.players[c.player].human = null;
    this.clients.delete(id);
  }
  input(id, mx, my, sprint) {
    const c = this.clients.get(id);
    if (!c) return;
    const len = Math.hypot(mx, my);
    c.mx = len > 1 ? mx / len : mx || 0;
    c.my = len > 1 ? my / len : my || 0;
    c.sprint = !!sprint;
  }
  // force: tuşa basılı tutma gücü (0..1)
  action(id, name, power) {
    const force = Number.isFinite(power) ? clamp(power, 0, 1) : undefined;
    const c = this.clients.get(id);
    if (!c) return;
    if (name === 'again') { if (this.over) this.reset(); return; }
    if (this.over || this.goalWait) return;
    const p = this.players[c.player];
    if (name === 'switch') {
      if (this.set?.player !== p.id) this.switchPlayer(p);
      return;
    }
    if (p.down > 0 || p.slide > 0) return;
    if (this.set) {
      // Duran top: kullanan vuruşunu yapar, diğerleri yalnız pas isteyebilir
      if (this.set.player === p.id) {
        if (!this.set.ready) return;
        if (name === 'pass' || name === 'through' || name === 'shot') this.takeSet(p, name, force);
      } else if (name === 'call') this.askPass(p);
      return;
    }
    if (this.ball.owner === p.id) {
      if (this.freeze > 0 && name === 'shot') return;
      this.freeze = 0;
      if (name === 'pass') this.pass(p, this.passTarget(p, force), force);
      else if (name === 'through') this.through(p, force);
      else if (name === 'shot') this.shoot(p, c.my, force);
    } else if (name === 'slide') this.slide(p);
    else if (name === 'call') this.askPass(p);
  }
  askPass(p) {
    p.call = 1.6;
    this.events.push({ t: 'cagri', id: p.id });
  }
  // Topa en yakın takım arkadaşının yerine geç
  switchPlayer(p) {
    const b = this.ball;
    if (b.owner === p.id) return;
    const to = this.players
      .filter((q) => q.team === p.team && q !== p && q.role !== 'gk' && q.human === null && q.down <= 0)
      .sort((x, y) => dist(x, b) - dist(y, b))[0];
    if (!to) return;
    this.follow(p, to);
    this.events.push({ t: 'degis', id: to.id });
  }

  // ---------- Duran toplar: taç, korner, kale vuruşu ----------
  takeSet(p, name, force) {
    const { type } = this.set, b = this.ball, way = side(p.team);
    const far = name !== 'pass';
    this.set = null;
    const mates = this.mates(p).filter((q) => q.role !== 'gk');
    const asking = mates.find((q) => q.call > 0);
    if (type === 'tac') {
      // Elle atılır: kısa taç en yakına, uzun taç ileridekine
      const forward = mates.filter((q) => dist(p, q) < 22).sort((x, y) => y.x * way + this.openness(y) - (x.x * way + this.openness(x)))[0];
      let to = (far ? asking || forward : null) || this.nearest(p), spot = to;
      // Basılı tutma süresi taçın ne kadar uzağa gideceğini belirler
      if (force !== undefined && !(far && asking)) {
        if (far) {
          spot = this.towards(p, forward || to, 6 + 18 * force);
          to = this.closest(mates, spot) || to;
        } else spot = to = this.passTarget(p, force);
      }
      const tx = clamp(spot.x, -HX + 1, HX - 1), ty = clamp(spot.y, -HY + 1.5, HY - 1.5);
      const time = clamp(Math.hypot(tx - p.x, ty - p.y) / 17, 0.45, 1.3);
      this.release(p, (tx - p.x) / time, (ty - p.y) / time, (GRAVITY * time) / 2 - 2.4 / time);
      b.z = 2.4;
      b.target = to.id;
      b.spot = { x: tx, y: ty };
      this.follow(p, to);
      this.events.push({ t: 'tac' });
      return;
    }
    if (!far) return this.pass(p, this.passTarget(p, force), force);
    if (force !== undefined && !asking) {
      // Kornerde ceza sahasına, kale vuruşunda ileriye; uzaklık basılı tutma süresine göre
      const aim = type === 'korner' ? { x: (HX - 8) * way, y: 0 } : { x: p.x + way * 40, y: p.y };
      const spot = this.towards(p, aim, type === 'korner' ? 10 + 30 * force : 15 + 40 * force);
      this.loft(p, this.closest(mates, spot) || this.nearest(p), spot.x, spot.y);
    } else if (type === 'korner') {
      // Ceza sahasına orta
      const goal = { x: HX * way, y: 0 };
      const to = asking || mates.filter((q) => dist(q, goal) < 15).sort((x, y) => this.openness(y) - this.openness(x))[0] || this.nearest(p);
      this.loft(p, to, to.x, to.y);
    } else {
      const to = asking || mates.filter((q) => (q.x - p.x) * way > 14 && dist(p, q) < 44).sort((x, y) => this.openness(y) - this.openness(x))[0] || this.nearest(p);
      this.loft(p, to, to.x, to.y);
    }
  }
  // Top kalecideyken (kale vuruşu dahil) korunan ceza sahası: { takım, hangi uçta }
  keeperBox() {
    const id = this.set ? (this.set.type === 'kale' ? this.set.player : null) : this.ball.owner;
    const p = id === null ? null : this.players[id];
    if (!p || p.role !== 'gk') return null;
    const end = -side(p.team);
    // Kaleci topla kendi sahasından çıktıysa koruma kalkar
    if (!this.set && (p.x * end < HX - FIELD.box || Math.abs(p.y) > FIELD.boxHalf)) return null;
    return { team: p.team, end };
  }
  // Rakipler giremez; içeride kalanlar en yakın kenardan koşarak çıkar (ışınlanmadan)
  clearBox(before, dt) {
    if (!this.box) return;
    const { team, end } = this.box, edge = HX - FIELD.box - 0.6, half = FIELD.boxHalf + 0.6;
    const inX = (x) => x * end > edge, inY = (y) => Math.abs(y) < half;
    for (const q of this.players) {
      if (q.team === team || !inX(q.x) || !inY(q.y)) continue;
      const was = before[q.id];
      q.slide = 0;
      if (!inX(was.x)) q.x = was.x;
      else if (!inY(was.y)) q.y = was.y;
      else {
        const deep = was.x * end - edge, wide = half - Math.abs(was.y), step = 12 * dt;
        q.x = was.x;
        q.y = was.y;
        if (deep < wide) q.x -= end * Math.min(step, deep + 0.01);
        else q.y += (Math.sign(was.y) || 1) * Math.min(step, wide + 0.01);
        q.dir = Math.atan2(q.y - was.y, q.x - was.x);
        q.vx = (q.x - was.x) / dt;
        q.vy = (q.y - was.y) / dt;
      }
    }
  }
  stepSet(dt) {
    const s = this.set, taker = this.players[s.player], b = this.ball;
    this.box = this.keeperBox();
    const before = this.players.map((p) => ({ x: p.x, y: p.y }));
    s.age += dt;
    if (s.ready) s.wait -= dt;
    const chasers = [[], []];
    for (const p of this.players) {
      if (p === taker) {
        p.kick -= dt;
        p.call -= dt;
        if (!s.ready) {
          // Topun başına koşarak gider
          const dx = s.x - p.x, dy = s.y - p.y, d = Math.hypot(dx, dy);
          if (d < 0.5 || s.age > 5) this.ready(taker);
          else {
            const v = Math.min(SPRINT * 1.1, d / dt);
            p.vx = (dx / d) * v;
            p.vy = (dy / d) * v;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.dir = Math.atan2(dy, dx);
          }
        } else {
          p.vx = p.vy = 0;
          // Yön tuşlarıyla yalnızca döner
          const c = p.human === null ? null : this.clients.get(p.human);
          if (c && (c.mx || c.my)) p.dir = Math.atan2(c.my, c.mx);
        }
        continue;
      }
      this.movePlayer(p, dt, chasers[p.team]);
      // Herkes yerini alır, rakip topun dibinden uzaklaşır
      const spot = s.spots[p.id];
      if (spot && p.human === null) {
        this.run(p, spot.x, spot.y, SPRINT);
        p.x += p.vx * dt * 0.3;
        p.y += p.vy * dt * 0.3;
      }
      if (p.team === taker.team) continue;
      const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
      if (d < 5) {
        const nx = d > 0.1 ? dx / d : -Math.sign(s.x || 1), ny = d > 0.1 ? dy / d : -Math.sign(s.y || 1);
        const push = Math.min(5 - d, 12 * dt);
        p.x = clamp(p.x + nx * push, -HX, HX);
        p.y = clamp(p.y + ny * push, -HY, HY);
      }
    }
    this.separate();
    this.clearBox(before, dt);
    if (!this.set.ready) return;
    taker.x = s.x;
    taker.y = s.y;
    this.holdBall(taker);
    // Bot kısa süre sonra kullanır; oyuncu çok beklerse kendiliğinden atılır
    if (s.wait <= 0) this.takeSet(taker, s.type === 'tac' ? (this.rnd() < 0.5 ? 'pass' : 'through') : s.type === 'korner' ? (this.rnd() < 0.8 ? 'through' : 'pass') : this.rnd() < 0.5 ? 'pass' : 'through');
  }
  // Kullanacak oyuncu topun başına geldi
  ready(p) {
    const s = this.set;
    p.x = s.x;
    p.y = s.y;
    p.vx = p.vy = 0;
    // Sahanın içine döner
    p.dir = Math.atan2(-s.y, s.type === 'kale' ? side(p.team) * 40 : -s.x * 0.4);
    s.ready = true;
    s.wait = p.human === null ? (s.type === 'korner' ? 1.6 : 1) : 8;
    this.give(p);
    this.holdBall(p);
  }
  holdBall(taker) {
    const b = this.ball, s = this.set;
    b.ex = b.ey = b.vx = b.vy = b.vz = 0;
    if (s.type === 'tac') {
      // Top başının üstünde ve çizginin içinde
      b.x = taker.x;
      b.y = taker.y - Math.sign(taker.y) * 0.15;
      b.z = 2.4;
    } else {
      // Top hep sahanın içinde durur
      b.x = clamp(s.x + (s.type === 'kale' ? side(taker.team) : -Math.sign(s.x) * 0.6), -HX + 0.4, HX - 0.4);
      b.y = clamp(s.y - Math.sign(s.y) * 0.4, -HY + 0.4, HY - 0.4);
      b.z = 0;
    }
  }
  // ---------- Topla yapılanlar ----------
  give(p) {
    const b = this.ball;
    const fromX = b.x, fromY = b.y;
    b.ex = b.ey = 0;
    b.owner = p.id;
    this.touch = p.team;
    b.fromShot = false;
    b.target = null;
    b.spot = null;
    b.shot = null;
    b.z = 0;
    p.hold = 0;
    p.call = 0;
    this.carry(p);
    // Top yeni sahibine sıçramadan, kayarak gelir
    if (Math.hypot(fromX - b.x, fromY - b.y) < 3.5) {
      b.ex = fromX - b.x;
      b.ey = fromY - b.y;
      b.x = fromX;
      b.y = fromY;
    }
  }
  carry(p) {
    const b = this.ball;
    b.x = p.x + Math.cos(p.dir) * 0.9 + (b.ex || 0);
    b.y = p.y + Math.sin(p.dir) * 0.9 + (b.ey || 0);
    b.vx = p.vx;
    b.vy = p.vy;
    b.vz = 0;
  }
  release(p, vx, vy, vz) {
    const b = this.ball;
    Object.assign(b, { owner: null, vx, vy, vz, z: 0.2, target: null, spot: null, shot: null, fromShot: false });
    this.touch = p.team;
    b.skip = { [p.id]: 0.45 };
    p.kick = 0.3;
    p.dir = Math.atan2(vy, vx);
    this.events.push({ t: 'vurus', id: p.id });
  }
  mates(p) {
    return this.players.filter((q) => q.team === p.team && q !== p && q.down <= 0);
  }
  nearest(p) {
    return this.mates(p).sort((a, b) => dist(a, p) - dist(b, p))[0];
  }
  // Kısa basınca en yakın arkadaş, uzun bastıkça daha uzaktaki
  passTarget(p, force) {
    if (force === undefined || force < 0.2) return this.nearest(p);
    const list = this.mates(p).filter((q) => q.role !== 'gk').sort((a, b) => dist(a, p) - dist(b, p));
    return list[Math.round(clamp((force - 0.2) / 0.7, 0, 1) * (list.length - 1))] || this.nearest(p);
  }
  // p'den hedef yönünde d metre ilerideki nokta
  towards(p, aim, d) {
    const dx = aim.x - p.x, dy = aim.y - p.y, len = Math.hypot(dx, dy) || 1;
    return { x: p.x + (dx / len) * d, y: p.y + (dy / len) * d };
  }
  closest(list, spot) {
    return [...list].sort((a, b) => dist(a, spot) - dist(b, spot))[0];
  }
  // Pas atan insan, topu attığı oyuncuya geçer
  follow(from, to) {
    if (from.human === null || to.human !== null) return;
    const c = this.clients.get(from.human);
    to.human = from.human;
    from.human = null;
    c.player = to.id;
  }
  pass(p, to, force = 0) {
    if (!to) return;
    const lead = Math.min(0.8, dist(p, to) / 28);
    const tx = to.x + to.vx * lead, ty = to.y + to.vy * lead;
    const d = Math.hypot(tx - p.x, ty - p.y) || 1;
    const speed = Math.min(40, (7 + d * 0.95) * (1 + 0.3 * force));
    this.release(p, ((tx - p.x) / d) * speed, ((ty - p.y) / d) * speed, 0);
    this.ball.target = to.id;
    this.follow(p, to);
  }
  // Havadan pas
  loft(p, to, tx, ty) {
    tx = clamp(tx, -HX + 2, HX - 2);
    ty = clamp(ty, -HY + 2, HY - 2);
    const d = Math.hypot(tx - p.x, ty - p.y);
    const time = clamp(d / 19, 0.7, 1.8);
    this.release(p, (tx - p.x) / time, (ty - p.y) / time, (GRAVITY * time) / 2);
    this.ball.target = to.id;
    this.ball.spot = { x: tx, y: ty };
    this.follow(p, to);
  }
  // Ara pas: ileride koşan arkadaşın önüne havadan
  through(p, force) {
    const way = side(p.team);
    const mates = this.mates(p).filter((q) => q.role !== 'gk');
    const asking = mates.find((q) => q.call > 0);
    if (force !== undefined && !asking) {
      // Top, basılı tuttuğun kadar uzağa; ilerideki arkadaşın yönüne
      const d = 9 + 37 * force;
      const front = mates.filter((q) => (q.x - p.x) * way > 1);
      const near = front.sort((a, b) => Math.abs(dist(p, a) + 7 - d) - Math.abs(dist(p, b) + 7 - d))[0];
      const spot = this.towards(p, near ? { x: near.x + way * 7, y: near.y } : { x: p.x + way * 10, y: p.y }, d);
      const to = this.closest(mates, spot);
      if (to) this.loft(p, to, spot.x, spot.y);
      return;
    }
    const ahead = mates.filter((q) => (q.x - p.x) * way > 3 && dist(p, q) < 36);
    const to = asking || ahead.sort((a, b) => this.openness(b) + b.x * way * 0.35 - (this.openness(a) + a.x * way * 0.35))[0] || this.nearest(p);
    if (to) this.loft(p, to, to.x + way * 7, to.y);
  }
  // 0.65 normal şut; 0.85'in üstü fazla yüklenmiş demektir ve top dışarı gider
  shoot(p, aim = 0, force = 0.65) {
    const wild = force > 0.85;
    const way = side(p.team), goalX = HX * way;
    const keeper = this.players[(1 - p.team) * TEAM];
    const d = Math.hypot(goalX - p.x, p.y);
    // Yön tuşu basılıysa o köşeye, değilse kalecinin olmadığı köşeye
    const corner = Math.abs(aim) > 0.3 ? Math.sign(aim) : keeper.y > 0 ? -1 : 1;
    const error = (this.rnd() - 0.5) * (0.6 + d * 0.09);
    const ty = wild ? corner * (FIELD.goal + 2 + this.rnd() * 3) : corner * (FIELD.goal - 1.1) + error;
    const dx = goalX - p.x, dy = ty - p.y, len = Math.hypot(dx, dy) || 1;
    const speed = wild ? 40 : 20 + 20 * force;
    this.release(p, (dx / len) * speed, (dy / len) * speed, wild ? 8 + this.rnd() * 2 : 2 + this.rnd() * 2.5);
    this.ball.fromShot = true;
    this.events.push({ t: 'sut', id: p.id });
    this.judge(p);
  }
  // Şut atılınca kalecinin ne yapacağına karar verilir: iki isabetli şuttan en az biri kurtarılır
  judge(p) {
    const b = this.ball, team = 1 - p.team, keeper = this.players[team * TEAM];
    const goalX = HX * side(p.team);
    if (Math.abs(goalX - p.x) > 36 || keeper.down > 0) return;
    const crossY = b.y + (b.vy / b.vx) * (goalX - b.x);
    if (!Number.isFinite(crossY) || Math.abs(crossY) > FIELD.goal + 0.3) return; // kaleyi bulmayan şut
    const save = !this.saved[team] || this.rnd() < 0.35;
    this.saved[team] = save;
    // Kalecinin topu karşılayacağı çizgi
    let lineX = keeper.x;
    if ((lineX - b.x) * side(p.team) < 1) lineX = b.x + side(p.team) * 1;
    lineX = clamp(lineX, -HX + 0.5, HX - 0.5);
    const y = b.y + (b.vy / b.vx) * (lineX - b.x);
    const time = Math.max(0.05, (lineX - b.x) / b.vx);
    keeper.dive = time + 0.55;
    keeper.diveY = Math.sign(y - keeper.y) || 1;
    b.shot = { team, save, lineX, y, time };
  }
  slide(p) {
    if (p.cool > 0) return;
    p.slide = 0.5;
    p.cool = 1.5;
    this.events.push({ t: 'kay', id: p.id });
  }

  // ---------- Her adım ----------
  step(dt) {
    if (this.over) return;
    if (this.goalWait) {
      this.goalWait -= dt;
      this.moveBall(dt);
      if (this.goalWait <= 0) this.kickoff(this.conceded);
      return;
    }
    if (this.freeze > 0) this.freeze -= dt;
    else {
      this.time -= dt;
      if (this.time <= 0) {
        this.time = 0;
        this.over = true;
        this.events.push({ t: 'bitti' });
        return;
      }
    }
    const b = this.ball;
    if (this.set) return this.stepSet(dt);
    this.box = this.keeperBox();
    const before = this.players.map((p) => ({ x: p.x, y: p.y }));
    const chasers = [0, 1].map((team) => this.players
      .filter((p) => p.team === team && p.role !== 'gk' && p.human === null && p.down <= 0)
      .sort((p, q) => dist(p, b) - dist(q, b)).slice(0, this.box && this.box.team !== team ? 0 : 2));
    for (const p of this.players) this.movePlayer(p, dt, chasers[p.team]);
    this.separate();
    this.clearBox(before, dt);
    if (b.owner !== null) {
      const owner = this.players[b.owner];
      owner.hold += dt;
      const fade = Math.exp(-dt * 14);
      b.ex *= fade;
      b.ey *= fade;
      const wasX = b.x, wasY = b.y;
      this.carry(owner);
      // Oyuncu aniden dönünce top ayağının etrafından yuvarlanır, sıçramaz
      const moved = Math.hypot(b.x - wasX, b.y - wasY), most = 22 * dt;
      if (moved > most) {
        const back = 1 - most / moved;
        const dx = (wasX - b.x) * back, dy = (wasY - b.y) * back;
        b.ex += dx; b.ey += dy; b.x += dx; b.y += dy;
      }
      // Korumadaki kaleciden top alınamaz
      if (!this.box) this.challenge(owner, dt);
      if (b.owner !== null) this.bounds();
    } else {
      this.moveBall(dt);
      this.keeperSave(dt);
      this.collect(dt);
      this.bounds();
    }
  }

  movePlayer(p, dt, chasers) {
    p.kick -= dt;
    p.call -= dt;
    p.cool -= dt;
    p.dive -= dt;
    if (p.down > 0) { p.down -= dt; p.vx = p.vy = 0; return; }
    if (p.slide > 0) {
      p.slide -= dt;
      const speed = p.slide > 0.12 ? 13 : 3;
      p.vx = Math.cos(p.dir) * speed;
      p.vy = Math.sin(p.dir) * speed;
    } else if (this.freeze > 0) {
      p.vx = p.vy = 0;
    } else if (p.human !== null && !(p.role === 'gk' && this.ball.shot?.team === p.team)) this.control(p);
    else this.think(p, dt, chasers);
    p.x = clamp(p.x + p.vx * dt, -HX - 2, HX + 2);
    p.y = clamp(p.y + p.vy * dt, -HY - 2, HY + 2);
    if (p.slide <= 0 && Math.hypot(p.vx, p.vy) > 0.5) p.dir = Math.atan2(p.vy, p.vx);
  }

  control(p) {
    const c = this.clients.get(p.human), b = this.ball;
    let { mx, my } = c;
    // Pas sana geliyorsa ve bir şeye basmıyorsan topa kendin koşarsın
    if (!mx && !my && b.target === p.id) {
      const goal = b.spot || b;
      const d = Math.hypot(goal.x - p.x, goal.y - p.y);
      if (d > 0.4) { mx = (goal.x - p.x) / d; my = (goal.y - p.y) / d; }
    }
    const speed = (c.sprint ? SPRINT : RUN) * (b.owner === p.id ? 0.93 : 1);
    p.vx = mx * speed;
    p.vy = my * speed;
  }

  run(p, x, y, speed) {
    const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
    if (d < 0.6) { p.vx = p.vy = 0; return; }
    const v = Math.min(speed, d * 3);
    p.vx = (dx / d) * v;
    p.vy = (dy / d) * v;
  }
  openness(p) {
    let near = 30;
    for (const q of this.players) if (q.team !== p.team) near = Math.min(near, dist(p, q));
    return near;
  }
  // Pas yolunda rakip var mı
  blocked(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy || 1;
    return this.players.some((q) => {
      if (q.team === a.team) return false;
      const t = ((q.x - a.x) * dx + (q.y - a.y) * dy) / len;
      return t > 0.08 && t < 0.95 && Math.hypot(a.x + dx * t - q.x, a.y + dy * t - q.y) < 2;
    });
  }

  think(p, dt, chasers) {
    const b = this.ball, way = side(p.team);
    const owner = b.owner === null ? null : this.players[b.owner];
    p.think -= dt;
    if (owner === p) return this.attack(p);
    if (p.role === 'gk') return this.keeper(p);
    // Pas ona atıldıysa topa gider
    if (b.target === p.id) return this.run(p, (b.spot || b).x, (b.spot || b).y, SPRINT);
    if (chasers.includes(p) && (!owner || owner.team !== p.team)) {
      const first = chasers[0] === p;
      if (owner) {
        // İkinci adam topu tutanla kale arasına girer
        const tx = first ? b.x : owner.x - way * 6, ty = first ? b.y : owner.y * 0.8;
        this.run(p, tx, ty, first ? SPRINT * 0.86 : RUN);
        if (first && dist(p, owner) < 3 && p.cool <= 0 && this.rnd() < dt * 0.22) {
          p.dir = Math.atan2(owner.y - p.y, owner.x - p.x);
          this.slide(p);
        }
      } else if (first) this.run(p, b.x + b.vx * 0.25, b.y + b.vy * 0.25, SPRINT * 0.92);
      else this.run(p, b.x, b.y, RUN);
      return;
    }
    // Dizilişi koru; top neredeyse takım oraya kayar
    const push = owner ? (owner.team === p.team ? 15 : -4) : 2;
    let x = p.bx + b.x * 0.62 + way * push;
    let y = p.by + (b.y - p.by) * 0.22;
    if (p.role === 'df') x = way * Math.min(way * x, 12);
    if (p.role === 'fw' && owner?.team === p.team) x += way * 8;
    x = clamp(x, -HX + 6, HX - 6);
    // Rakip kalecideyken ceza sahasının dışında bekler
    if (this.box && this.box.team !== p.team) x = this.box.end * Math.min(this.box.end * x, HX - FIELD.box - 2);
    this.run(p, x, clamp(y, -HY + 2, HY - 2), RUN * 0.95);
  }

  attack(p) {
    const way = side(p.team), goal = { x: HX * way, y: 0 };
    const toGoal = dist(p, goal);
    // Pas isteyen takım arkadaşına yarım saniyede topu atar
    const asking = this.mates(p).find((q) => q.call > 0);
    if (asking && p.hold > 0.35) {
      if (this.blocked(p, asking) || dist(p, asking) > 22) this.loft(p, asking, asking.x + asking.vx * 0.9, asking.y + asking.vy * 0.9);
      else this.pass(p, asking);
      return;
    }
    if (p.role === 'gk') {
      p.vx = p.vy = 0;
      p.dir = way > 0 ? 0 : Math.PI;
      if (p.hold > 1.8) {
        const to = this.mates(p).filter((q) => q.role !== 'fw' && q.role !== 'gk').sort((a, b) => this.openness(b) - this.openness(a))[0];
        if (to) this.loft(p, to, to.x, to.y);
      }
      return;
    }
    if (p.think <= 0) {
      p.think = 0.25;
      if (toGoal < 25 && Math.abs(p.y) < 18 && this.rnd() < (toGoal < 16 ? 0.8 : 0.35)) return this.shoot(p);
      const pressed = this.openness(p) < 3.2;
      if (p.hold > 0.4 && (pressed ? this.rnd() < 0.75 : this.rnd() < 0.18)) {
        const options = this.mates(p)
          .filter((q) => q.role !== 'gk' && dist(p, q) > 6 && dist(p, q) < 30 && !this.blocked(p, q))
          .map((q) => ({ q, score: (q.x - p.x) * way + this.openness(q) * 2 }))
          .sort((a, b) => b.score - a.score);
        if (options[0]) return this.pass(p, options[0].q);
      }
    }
    // Kaleye doğru sürer, önündeki rakipten yana kaçar
    let dx = goal.x - p.x, dy = -p.y * 0.6;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    for (const q of this.players) {
      if (q.team === p.team) continue;
      const d = dist(p, q);
      if (d < 5 && (q.x - p.x) * way > 0) dy += (p.y > q.y ? 1 : -1) * (5 - d) * 0.25;
    }
    if (Math.abs(p.y) > HY - 4) dy = -Math.sign(p.y);
    const l = Math.hypot(dx, dy) || 1;
    const speed = toGoal < 6 ? 2 : this.openness(p) > 7 ? SPRINT * 0.85 : RUN * 0.9;
    p.vx = (dx / l) * speed;
    p.vy = (dy / l) * speed;
  }

  keeper(p) {
    const b = this.ball, way = side(p.team), line = -HX * way;
    if (b.shot && b.shot.team === p.team) {
      // Kurtaracaksa topun geleceği yere uçar, kaçıracaksa geç ve eksik kalır
      const s = b.shot;
      const y = s.save ? s.y : s.y - Math.sign(s.y - p.y || 1) * 2.4;
      const t = Math.max(0.05, s.time);
      p.vx = clamp((s.lineX - p.x) / t, -14, 14);
      p.vy = clamp((y - p.y) / t, -22, 22);
      return;
    }
    if (p.dive > 0) { p.vx = p.vy = 0; return; }
    const inBox = Math.abs(b.x - line) < FIELD.box && Math.abs(b.y) < FIELD.boxHalf;
    if (b.owner === null && inBox && Math.hypot(b.vx, b.vy) < 14) return this.run(p, b.x, b.y, SPRINT);
    const out = clamp(Math.abs(b.x - line) * 0.12, 1.2, 6);
    this.run(p, line + way * out, clamp(b.y * 0.28, -3.4, 3.4), RUN);
  }

  keeperSave(dt) {
    const b = this.ball, s = b.shot;
    if (!s) return;
    s.time -= dt;
    if (s.time < -0.6 || Math.hypot(b.vx, b.vy) < 8) { b.shot = null; return; }
    const keeper = this.players[s.team * TEAM];
    const reached = b.vx > 0 ? b.x >= s.lineX : b.x <= s.lineX;
    if (!reached) return;
    if (!s.save) { s.passed = true; return; }
    // Yetişemediyse topun yanına ışınlanmaz
    if (Math.hypot(keeper.x - s.lineX, keeper.y - b.y) > 2.5) { b.shot = null; return; }
    keeper.x = s.lineX;
    keeper.y = clamp(b.y, -HY, HY);
    keeper.vx = keeper.vy = 0;
    keeper.dir = s.team ? Math.PI : 0;
    // Köşeye giden şutların bir kısmını tutamaz, kornere çeler
    if (Math.abs(b.y) > 1.6 && this.rnd() < 0.45) {
      Object.assign(b, { shot: null, fromShot: false, vx: -side(s.team) * 6, vy: Math.sign(b.y) * 18, vz: 4, skip: { [keeper.id]: 0.8 } });
      this.touch = s.team;
      keeper.dive = 0.5;
      this.events.push({ t: 'kurtaris', id: keeper.id });
      return;
    }
    this.give(keeper);
    keeper.dive = 0.5;
    this.events.push({ t: 'kurtaris', id: keeper.id });
  }

  // Topu süren oyuncudan top alma
  challenge(owner, dt) {
    const b = this.ball;
    for (const q of this.players) {
      if (q.team === owner.team || q.down > 0) continue;
      if (q.slide > 0.1 && (dist(q, owner) < 1.7 || dist(q, b) < 1.5)) {
        // Kayarak müdahale: rakip düşer, top ileri seker
        owner.down = 1.1;
        owner.slide = 0;
        b.owner = null;
        this.touch = q.team;
        b.vx = Math.cos(q.dir) * 9;
        b.vy = Math.sin(q.dir) * 9;
        b.skip = { [owner.id]: 1.2 };
        this.events.push({ t: 'carpma', id: owner.id });
        return;
      }
      // Ayakta müdahale
      if (owner.role !== 'gk' && owner.hold > 0.7 && dist(q, b) < 0.9 && this.rnd() < dt * 0.7) {
        this.give(q);
        b.skip = {};
        this.events.push({ t: 'vurus', id: q.id });
        return;
      }
    }
  }

  moveBall(dt) {
    const b = this.ball;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (b.z > 0) b.vz -= GRAVITY * dt;
    else {
      // Yere değdi: top asla çimin altına inmez
      b.z = 0;
      if (b.vz < -4) {
        // Seker
        b.vz = -b.vz * 0.45;
        b.vx *= 0.8;
        b.vy *= 0.8;
        b.z = 0.01;
      } else if (b.vz > 0) b.z = b.vz * dt; // yerden havalanıyor
      else {
        b.vz = 0;
        const keep = Math.exp(-FRICTION * dt);
        b.vx *= keep;
        b.vy *= keep;
      }
    }
    // Gol ağında dur
    if (Math.abs(b.x) > HX + 2.2 && Math.abs(b.y) < FIELD.goal + 0.3) {
      b.x = Math.sign(b.x) * (HX + 2.2);
      b.vx = b.vy = 0;
    }
  }

  collect(dt) {
    const b = this.ball;
    for (const id in b.skip) if ((b.skip[id] -= dt) <= 0) delete b.skip[id];
    let best = null, near = Infinity;
    for (const p of this.players) {
      if (p.down > 0 || b.skip[p.id]) continue;
      const keeper = p.role === 'gk';
      // Atılan şutu kaleciyle ilgili karar belirler
      if (keeper && b.shot && b.shot.team === p.team) continue;
      const reach = keeper ? 1.5 : p.slide > 0 ? 1.3 : b.target !== null && p.team !== this.touch ? 0.8 : 1;
      const height = keeper ? 2.6 : 1.7;
      const d = dist(p, b);
      if (d < reach && b.z < height && d < near) { best = p; near = d; }
    }
    if (!best) return;
    // Sert şut savunmacıya çarpıp seker
    if (b.shot && best.role !== 'gk' && best.team === b.shot.team && Math.hypot(b.vx, b.vy) > 20) {
      b.vx *= -0.25;
      b.vy = b.vy * 0.3 + (this.rnd() - 0.5) * 8;
      b.shot = null;
      this.touch = best.team;
      b.skip = { [best.id]: 0.5 };
      this.events.push({ t: 'vurus', id: best.id });
      return;
    }
    this.give(best);
  }

  bounds() {
    const b = this.ball;
    const owner = b.owner === null ? null : this.players[b.owner];
    // Gole topun yeri bakılır; auta ise top ayaktayken oyuncunun yeri (ayağındaki top çizgiyi azıcık geçebilir)
    const scored = Math.abs(b.x) > HX && Math.abs(b.y) < FIELD.goal && b.z < FIELD.bar;
    const at = owner || b;
    if (scored) {
      const end = Math.sign(b.x), attacking = end > 0 ? 0 : 1;
      this.score[attacking]++;
      this.conceded = 1 - attacking;
      this.goalWait = 3;
      if (owner) { b.vx = end * 6; b.vy = 0; b.owner = null; }
      b.shot = null;
      this.events.push({ t: 'gol', team: attacking });
    } else if (Math.abs(at.x) > HX) {
      const end = Math.sign(at.x);
      const attacking = end > 0 ? 0 : 1; // bu kaleye hücum eden takım
      if (!owner && Math.abs(b.y) < FIELD.goal + 0.4 && b.z < FIELD.bar + 0.4) {
        // Direkten döndü
        b.x = end * (HX - 0.2);
        b.vx *= -0.55;
        b.shot = null;
        this.events.push({ t: 'direk' });
        return;
      }
      if (b.fromShot) this.events.push({ t: 'iska' });
      // Savunan takımdan çıktıysa korner, hücumdan çıktıysa kale vuruşu
      if (this.touch === 1 - attacking) this.restart('korner', attacking, end * (HX - 0.3), Math.sign(at.y || 1) * (HY - 0.3));
      else this.restart('kale', 1 - attacking, end * (HX - 5), 0);
    } else if (Math.abs(at.y) > HY) {
      this.restart('tac', 1 - this.touch, clamp(at.x, -HX + 1.5, HX - 1.5), Math.sign(at.y) * HY);
    }
  }
  restart(type, team, x, y) {
    const near = (a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y);
    for (const q of this.players) q.vx = q.vy = q.down = q.slide = q.dive = q.kick = 0;
    const p = this.players.filter((q) => q.team === team && (type === 'kale' ? q.role === 'gk' : q.role !== 'gk')).sort(near)[0];
    // Takımda insan varsa vuruşu o kullanır
    const human = this.players.filter((q) => q.team === team && q.human !== null).sort(near)[0];
    if (human && p.human === null) this.follow(human, p);
    const spots = {};
    const others = (t) => this.players.filter((q) => q.team === t && q !== p && q.role !== 'gk');
    if (type === 'tac') {
      // İki arkadaş pas almaya yaklaşır
      const inward = -Math.sign(y);
      others(team).sort(near).slice(0, 2).forEach((q, i) => {
        spots[q.id] = { x: clamp(x + (i ? -7 : 7) * side(team), -HX + 2, HX - 2), y: y + inward * (6 + i * 4) };
      });
    } else if (type === 'korner') {
      // Hücumcular ceza sahasına, savunmacılar yanlarına koşar
      const end = Math.sign(x);
      const places = [[5, -3], [7, 3], [10, -1], [13, 6]];
      const attackers = others(team), defenders = others(1 - team);
      places.forEach(([back, wide], i) => {
        if (attackers[i]) spots[attackers[i].id] = { x: end * (HX - back), y: wide };
        if (defenders[i]) spots[defenders[i].id] = { x: end * (HX - back + 1.5), y: wide + 0.6 };
      });
    }
    // Top yerde bekler, kullanacak oyuncu yanına koşar
    this.set = { type, player: p.id, x, y, spots, age: 0, wait: 0, ready: false };
    Object.assign(this.ball, { owner: null, x, y, z: 0, vx: 0, vy: 0, vz: 0, ex: 0, ey: 0, target: null, spot: null, shot: null, fromShot: false, skip: {} });
    this.touch = team;
    const names = { tac: 'TAÇ', korner: 'KORNER', kale: 'KALE VURUŞU' };
    this.events.push({ t: 'duduk', label: `${names[type]} · ${team ? 'KIRMIZI' : 'MAVİ'}` });
  }

  separate() {
    const list = this.players;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (a.slide > 0 || b.slide > 0 || a.down > 0 || b.down > 0) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d >= 1.2 || d < 0.001) continue;
        const push = (1.2 - d) / 2;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
      }
    }
  }

  // Ekrana gönderilecek durum
  snapshot() {
    const r = (v) => Math.round(v * 100) / 100;
    const b = this.ball;
    const names = {};
    for (const c of this.clients.values()) names[c.player] = c.name;
    const events = this.events;
    this.events = [];
    return {
      p: this.players.map((p) => [
        r(p.x), r(p.y), r(p.dir), r(Math.hypot(p.vx, p.vy)),
        this.set?.ready && this.set.type === 'tac' && this.set.player === p.id ? 't' : p.down > 0 ? 'd' : p.slide > 0 ? 's' : p.role === 'gk' && p.dive > 0 ? (p.diveY > 0 ? 'u' : 'v') : p.kick > 0 ? 'k' : p.call > 0 ? 'c' : '',
      ]),
      b: [r(b.x), r(b.y), r(b.z), b.owner],
      set: this.set?.type || '', score: this.score, time: Math.ceil(this.time), over: this.over, goal: this.goalWait > 0, names, events,
    };
  }
}
