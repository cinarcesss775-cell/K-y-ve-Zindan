// Kıyafet listesi. Fiyat ve koruma değerleri server.js içindeki OUTFITS ile aynı olmalı.
export const OUTFITS = [
  { id: 'baslangic', name: 'Başlangıç Kıyafeti', price: 0, armor: 0 },
  { id: 'kizil', name: 'Kızıl Takım', price: 50, armor: 0.1, main: '#c0392b', trim: '#f1c40f' },
  { id: 'gece', name: 'Gece Takımı + Pelerin', price: 120, armor: 0.2, main: '#232946', trim: '#8ab6ff', cape: '#4a55a0' },
  { id: 'zumrut', name: 'Zümrüt Takım + Pelerin', price: 200, armor: 0.3, main: '#0f8a5f', trim: '#d8f3dc', cape: '#0b5d41' },
  { id: 'kral', name: 'Kral Takımı + Taç', price: 500, armor: 0.45, main: '#f4c430', trim: '#ffffff', cape: '#9b1c31', crown: true },
  { id: 'ejder', name: 'Ejderha Zırhı + Kanat', price: 1000, armor: 0.6, main: '#5b1a72', trim: '#ff7b00', wings: true, horns: true },
];
export const outfitById = (id) => OUTFITS.find((o) => o.id === id) || OUTFITS[0];
