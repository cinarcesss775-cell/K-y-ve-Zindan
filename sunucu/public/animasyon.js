// Yaratık animasyonları: tek resmi parçalara bölüp oynatır (yürüme, vurma, nefes, hasar)

// Saldırı süresi (sn). İlk kısmı gerilme, sonrası atılma.
export const ATTACK = 0.3;
export const attackPhase = (t) => (t <= 0 ? 0 : t > 0.2 ? 1 : t > 0.08 ? 2 : 3);

const whites = new WeakMap();
// Hasar alınca yanıp sönen bembeyaz kopya
function white(img) {
  let out = whites.get(img);
  if (!out) {
    out = document.createElement('canvas');
    out.width = img.width;
    out.height = img.height;
    const c = out.getContext('2d');
    c.drawImage(img, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = '#fff';
    c.fillRect(0, 0, img.width, img.height);
    whites.set(img, out);
  }
  return out;
}

// x, y: ayak noktası. a: oyundaki canlı (walk, attack, hit, flip). sink: su altında kalan piksel
export function drawMonster(g, img, kind, a, time, x, y, sink) {
  const w = img.width, h = img.height, id = a.data.id;
  const walking = a.walk > 0;
  const phase = attackPhase(a.attack);
  const beat = Math.floor(time * 8 + id) % 4;
  const breath = Math.floor(time * 2 + id * 0.7) % 2;
  const big = h > 20 ? 2 : 1;

  let dx = 0, dy = 0, wide = 1, tall = 1;
  // Vururken önce geri çekilir, sonra hedefe atılır
  if (phase) {
    const reach = (a.ranged ? [0, -1.5, 0.5, 0] : [0, -1.5, 3, 1])[phase] * big;
    dx += Math.sin(a.data.ry) * reach;
    dy += Math.cos(a.data.ry) * reach;
    wide = [1, 1.15, 0.88, 1][phase];
    tall = [1, 0.85, 1.14, 1][phase];
  }

  if (kind === 'kolay') {
    // Balçık zıplayarak yürür, dururken yayılıp toplanır
    if (walking) {
      const jump = Math.abs(Math.sin(time * 9 + id));
      dy -= jump * 3;
      wide *= 1.2 - jump * 0.35;
      tall *= 0.8 + jump * 0.4;
    } else if (!phase) {
      wide *= breath ? 1.12 : 1;
      tall *= breath ? 0.86 : 1;
    }
  } else if (kind === 'lord') {
    dy += Math.round(Math.sin(time * 2.5 + id) * 2) - 3;
    if (walking) dx += Math.sin(time * 6) * 1.5;
  } else if (kind === 'ufo' || kind === 'goz' || kind === 'beyin') {
    dy += Math.round(Math.sin(time * 2.2 + id) * 2) - 3;
  } else if (kind === 'ejderha' || kind === 'anka') {
    dy += Math.round(Math.sin(time * 3) * 2) - 2;
  } else if (kind === 'ahtapot') {
    // Kollarını açıp kapatarak nefes alır
    wide *= 1 + Math.sin(time * 3 + id) * 0.05;
    tall *= 1 - Math.sin(time * 3 + id) * 0.05;
  } else if (kind === 'yengec' && walking) {
    dx += Math.sin(time * 10) * 2; // yan yan sekerek yürür
  }

  const picture = a.hit > 0.06 ? white(img) : img;
  g.save();
  if (sink) {
    g.beginPath();
    g.rect(x - w * 2, y - h * 3, w * 4, h * 3 + 1);
    g.clip();
  }
  g.translate(x + dx, y + 1 + dy + sink);
  g.scale((a.flip ? -1 : 1) * wide, tall);

  const legged = !['kolay', 'lord', 'ejderha', 'anka', 'ahtapot', 'ufo', 'goz', 'beyin', 'alien2'].includes(kind);
  const left = -Math.round(w / 2);
  if (!legged) {
    g.drawImage(picture, left, -h);
  } else {
    // Alt kısım iki bacak olarak ayrı oynar; üst kısım onların üstüne çizilir
    const legs = Math.max(2, Math.round(h * 0.28)), half = Math.floor(w / 2), top = h - legs;
    const stride = walking ? beat : -1;
    const liftL = stride === 0 ? big : 0, liftR = stride === 2 ? big : 0;
    const dip = walking ? (stride % 2 ? 0 : 1) : breath;
    g.drawImage(picture, 0, top, half, legs, left, -legs - liftL, half, legs);
    g.drawImage(picture, half, top, w - half, legs, left + half, -legs - liftR, w - half, legs);
    g.drawImage(picture, 0, 0, w, top, left, -h + dip, w, top);
  }
  g.restore();

  // Pençe izi
  if (!a.ranged && (phase === 2 || phase === 3)) {
    const reach = w * 0.45 + 2;
    const cx = x + Math.sin(a.data.ry) * reach, cy = y - h * 0.35 + Math.cos(a.data.ry) * reach * 0.6;
    g.fillStyle = phase === 2 ? '#fff' : '#ffb0a0';
    for (let line = -1; line <= 1; line++) {
      for (let i = -2; i <= 2; i++) g.fillRect(Math.round(cx + line * 2 * big - i * big * 0.7), Math.round(cy + i * big), big, big);
    }
  }
}
