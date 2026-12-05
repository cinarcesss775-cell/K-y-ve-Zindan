// Telefon ve tabletler için: sol altta hareket çubuğu, sağ altta saldırı düğmesi
export const touch = matchMedia('(pointer: coarse)').matches;
export const pad = { x: 0, z: 0, attack: false };

const stick = document.getElementById('stick'), knob = stick.firstElementChild;
const hit = document.getElementById('hit');
let finger = null;

function move(e) {
  const box = stick.getBoundingClientRect(), r = box.width / 2;
  let dx = (e.clientX - box.left - r) / r, dz = (e.clientY - box.top - r) / r;
  const len = Math.hypot(dx, dz);
  if (len > 1) { dx /= len; dz /= len; }
  knob.style.transform = `translate(${dx * r * 0.6}px, ${dz * r * 0.6}px)`;
  // Ortaya yakın küçük oynamalar yürütmesin
  const walking = len > 0.25;
  pad.x = walking ? dx : 0;
  pad.z = walking ? dz : 0;
}
function releaseStick() {
  finger = null;
  pad.x = pad.z = 0;
  knob.style.transform = '';
}
export function release() {
  releaseStick();
  pad.attack = false;
}

stick.addEventListener('pointerdown', (e) => {
  finger = e.pointerId;
  stick.setPointerCapture(finger);
  move(e);
});
stick.addEventListener('pointermove', (e) => { if (e.pointerId === finger) move(e); });
for (const type of ['pointerup', 'pointercancel']) {
  stick.addEventListener(type, (e) => { if (e.pointerId === finger) releaseStick(); });
}
hit.addEventListener('pointerdown', (e) => {
  hit.setPointerCapture(e.pointerId);
  pad.attack = true;
});
for (const type of ['pointerup', 'pointercancel']) hit.addEventListener(type, () => (pad.attack = false));

if (touch) document.body.classList.add('dokunmatik');
