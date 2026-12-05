// Minik pikselli kahramanlar (7 piksel genişlik). Her harf bir piksel; renkler LOOKS tablosunda.
import { Art, cached } from './pixel.js';
import { outfitById } from './kiyafetler.js';

// H saç, h koyu saç, S ten, E göz, T üst, G süs, K etek, I iç etek, B çizme, b taban
const FRONT = [
  '.HHHHH.',
  'HHHHHHH',
  'HSESESH',
  'HSSSSSH',
  '.TTGTT.',
  '.STTTS.',
  '.KKIKK.',
];
const BACK = [
  '.HHHHH.',
  'HHHHHHH',
  'HHHhHHH',
  'HhHhHhH',
  '.ThhhT.',
  '.STTTS.',
  '.KKKKK.',
];
const IDLE = ['.B...B.', '.b...b.'];
// Yürüyüş: sağ ayak kalkık, bacaklar bitişik, sol ayak kalkık, bacaklar bitişik
const WALK = [
  ['.B...B.', '.b.....'],
  ['..B.B..', '..b.b..'],
  ['.B...B.', '.....b.'],
  ['..B.B..', '..b.b..'],
];

const BASE = { S: '#ffcfa8', E: '#2b1a2e' };
const LOOKS = {
  savasci: { ...BASE, H: '#f79ac0', h: '#d46f9c', T: '#d9dbe6', G: '#f2c14e', K: '#2c3c9c', I: '#f6edd5', B: '#c3c6d6', b: '#8a8ea6' },
  buyucu: { ...BASE, H: '#dcdae4', h: '#a9a5ba', E: '#c07a00', T: '#f6f3ec', G: '#3fdcff', K: '#3b7cbc', I: '#f6f3ec', B: '#25306e', b: '#c3c6d6' },
  okcu: { ...BASE, H: '#9c7250', h: '#6e4b33', E: '#35521f', T: '#5a8040', G: '#f0ead2', K: '#5a8040', I: '#f0ead2', B: '#7a4e2a', b: '#4a2d16' },
};

// Silah her zaman sağ elde (flip = false iken karakter sağa bakar)
// phase: 0 bekleme, 1 hazırlık, 2 vuruş, 3 geri toplama
function weapon(a, cls, tier, phase) {
  if (cls === 'savasci') {
    const blade = ['#eef2fa', '#7fe0ff', '#ff7f9e'][tier], gold = '#f2c14e';
    if (phase === 1) a.rect(10, 2, 1, 5, blade).rect(9, 7, 3, 1, gold).rect(10, 8, 1, 1, '#6a4428');
    else if (phase === 2) a.rect(12, 8, 5, 1, blade).rect(11, 7, 1, 3, gold);
    else if (phase === 3) a.rect(12, 10, 1, 1, blade).rect(13, 11, 1, 1, blade).rect(14, 12, 2, 1, blade).rect(11, 9, 2, 1, gold);
    else a.rect(11, 9, 1, 4, blade).rect(10, 8, 3, 1, gold);
  } else if (cls === 'buyucu') {
    const gem = ['#3fdcff', '#7dffc8', '#e06bff'][tier], rod = '#7a5aa8';
    if (phase === 1) a.rect(11, 2, 1, 8, rod).rect(10, 0, 3, 2, gem).rect(11, 0, 1, 1, '#ffffff');
    else if (phase === 2) a.rect(11, 8, 4, 1, rod).rect(14, 7, 3, 3, gem).rect(15, 8, 1, 1, '#ffffff').rect(17, 6, 1, 1, gem).rect(17, 10, 1, 1, gem);
    else if (phase === 3) a.rect(11, 8, 3, 1, rod).rect(14, 7, 2, 2, gem);
    else a.rect(11, 4, 1, 9, rod).rect(10, 2, 2, 2, gem);
  } else {
    const wood = ['#8a5a2c', '#6fe8a8', '#ff9a52'][tier], string = '#e8ecdd';
    const x = phase ? 13 : 11;
    a.rect(x, 5, 1, 1, wood).rect(x + 1, 6, 1, 1, wood).rect(x + 2, 7, 1, 3, wood).rect(x + 1, 10, 1, 1, wood).rect(x, 11, 1, 1, wood);
    if (phase === 1 || phase === 2) {
      // Kiriş geriye çekilmiş; 2. karede daha gergin ve ok hazır
      const pull = phase === 1 ? 12 : 11;
      a.rect(12, 6, 1, 1, string).rect(pull, 7, 1, 3, string).rect(12, 10, 1, 1, string);
      a.rect(pull + 1, 8, 4, 1, '#c9a060').rect(pull + 5, 8, 1, 1, '#9fffd0');
    } else {
      a.rect(x, 6, 1, 5, string);
    }
  }
}

const OX = 5, OY = 3; // gövdenin tuvaldeki yeri

function draw(cls, tier, back, step, phase, o) {
  const a = new Art(19, 13);
  // Kıyafet üstün, eteğin ve süslerin rengini değiştirir
  const L = o.main ? { ...LOOKS[cls], T: o.main, K: o.main, G: o.trim, I: o.trim } : LOOKS[cls];
  const body = back ? BACK : FRONT;
  const legs = step < 0 ? IDLE : WALK[step];
  // Yürürken bacaklar bitişince gövde yükselir; nefes alırken (step -2) bir piksel çöker
  const bob = step === -2 ? -1 : step % 2 === 1 ? 1 : 0;
  if (o.wings) {
    // Kanatlar yürürken ve nefes alırken çırpılır
    const up = step % 2 === 0 ? 0 : 1;
    for (const [x, d] of [[OX - 1, -1], [OX + 7, 1]]) {
      a.rect(x, OY + 3 - up, 1, 3, o.trim).rect(x + d, OY + 2 - up, 1, 3, o.trim).rect(x + 2 * d, OY + 1 - up, 1, 3, o.trim).rect(x + 3 * d, OY + 1 - up, 1, 1, o.trim);
    }
  }
  if (!o.main) {
    if (cls === 'buyucu') a.rect(OX, OY + 4 - bob, 7, 3, '#25306e');
    if (cls === 'okcu') a.rect(OX, OY + 4 - bob, 7, 3, '#42602f');
  } else if (o.cape && !back) {
    a.rect(OX - 1, OY + 4 - bob, 9, 3, o.cape).rect(OX - 1, OY + 7 - bob, 2, 1, o.cape).rect(OX + 6, OY + 7 - bob, 2, 1, o.cape);
  }
  if (cls === 'okcu') a.rect(OX, OY + 2 - bob, 1, 3, '#7a4e2a').rect(OX, OY + 1 - bob, 1, 1, '#9fd060');
  const put = (rows, top) => rows.forEach((row, y) => [...row].forEach((ch, x) => { if (L[ch]) a.rect(x + OX, y + top, 1, 1, L[ch]); }));
  put(legs, OY + body.length);
  // Gövde yükseldiğinde etekle bacak arasında boşluk kalmasın
  if (bob === 1) put([legs[0]], OY + body.length - 1);
  put(body, OY - bob);
  if (o.cape && back) a.rect(OX + 1, OY + 4 - bob, 5, 3, o.cape).rect(OX, OY + 6 - bob, 7, 2, o.cape);
  if (o.crown) a.rect(OX + 1, OY - bob, 5, 1, '#ffd83d').rect(OX + 1, OY - 1 - bob, 1, 1, '#ffd83d').rect(OX + 3, OY - 1 - bob, 1, 1, '#ffd83d').rect(OX + 5, OY - 1 - bob, 1, 1, '#ffd83d').rect(OX + 3, OY - bob, 1, 1, '#e03030');
  if (o.horns) a.rect(OX, OY - bob, 1, 1, o.trim).rect(OX - 1, OY - 2 - bob, 1, 2, o.trim).rect(OX + 6, OY - bob, 1, 1, o.trim).rect(OX + 7, OY - 2 - bob, 1, 2, o.trim);
  if (cls === 'savasci' && !back) a.rect(OX + 5, OY + 1 - bob, 1, 1, '#f2c14e');
  if (cls === 'buyucu' && back && !o.main) a.rect(OX + 2, OY + 5 - bob, 3, 2, '#25306e').rect(OX + 3, OY + 5 - bob, 1, 1, '#bfe9ff');
  if (cls === 'okcu' && back) a.rect(OX + 3, OY + 4 - bob, 1, 3, '#7a4e2a').rect(OX + 3, OY + 3 - bob, 1, 1, '#9fd060');
  weapon(a, cls, tier, phase);
  return a.canvas;
}

// Gövdenin ortası resmin soldan bu kadar pikselindedir (sağda silaha yer var)
export const ANCHOR = OX + 3.5;
// step: -1 duruyor, -2 nefes, 0..3 yürüyüş karesi · phase: 0..3 saldırı karesi
export function heroSprite(cls, weaponLevel, back = false, step = -1, phase = 0, outfit = 'baslangic') {
  const tier = weaponLevel >= 20 ? 2 : weaponLevel >= 10 ? 1 : 0;
  return cached(`h-${cls}${tier}${back}${step}${phase}${outfit}`, () => draw(cls, tier, back, step, phase, outfitById(outfit)));
}
