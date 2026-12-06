import { text, INK } from '../engine/pixel.js';
import { catSprite } from '../art/pets.js';

// The roof: the floor the lift reaches only after every quest is done. A night view over the
// city, the cat on the parapet, and a stack of paper on the table: tap it for the game that is
// on no list. With every secret found as well, the lights and the cup on the table are gold.
const NW = 320,
  NH = 180,
  FLOOR = 128,
  TABLE = [200, 138, 26, 12],
  HOT = [192, 120, 42, 40];
const FAR = [
  [0, 96, 26],
  [28, 84, 18],
  [48, 100, 30],
  [80, 78, 16],
  [98, 92, 28],
  [128, 104, 22],
  [152, 88, 20],
  [174, 98, 34],
  [210, 82, 22],
];

export function createRoof(office, host) {
  const cv = document.createElement('canvas');
  cv.className = 'bx-night bx-roof';
  cv.width = NW;
  cv.height = NH;
  cv.setAttribute('aria-label', 'The roof of the office at night. A stack of paper on the table.');
  host.append(cv);
  const nx = cv.getContext('2d');
  let gold = false,
    hot = false;

  function draw(T) {
    const R = (x, y, w, h, c) => {
      nx.fillStyle = c;
      nx.fillRect(x | 0, y | 0, w | 0, h | 0);
    };
    const B = (x, y, w, h, c) => {
      R(x - 1, y - 1, w + 2, h + 2, INK);
      R(x, y, w, h, c);
    };
    nx.imageSmoothingEnabled = false;
    const sk = nx.createLinearGradient(0, 0, 0, FLOOR);
    sk.addColorStop(0, '#070b24');
    sk.addColorStop(0.6, '#1b1f52');
    sk.addColorStop(1, '#4a3570');
    nx.fillStyle = sk;
    nx.fillRect(0, 0, NW, NH);
    for (let i = 0; i < 70; i++)
      if ((((T * 1.4) | 0) + i) % 6)
        R((i * 73 + 11) % NW, (i * 37 + 5) % 96, 1, 1, i % 7 ? '#c8d3f5' : '#fff');
    const sh = (T * 0.06) % 1;
    if (sh < 0.05) {
      const q = sh / 0.05;
      R(150 + q * 110, 12 + q * 34, 6, 1, '#fff');
      R(144 + q * 110, 10 + q * 34, 6, 1, 'rgba(255,255,255,.4)');
    }
    R(34, 10, 34, 34, 'rgba(246,241,208,.05)');
    R(38, 14, 26, 26, 'rgba(246,241,208,.07)');
    R(44, 20, 14, 14, gold ? '#ffd23f' : '#f6f1d0');
    R(49, 17, 12, 12, '#0b1030');
    for (let i = 0; i < 3; i++) {
      const x = ((T * (2.2 + i) + i * 150) % (NW + 90)) - 70,
        y = 30 + i * 18;
      R(x, y, 48, 5, 'rgba(70,80,150,.4)');
      R(x + 9, y - 3, 26, 4, 'rgba(70,80,150,.4)');
    }
    // the city: far roofs, a radio mast, and the house across the street
    FAR.forEach((b, i) => {
      R(b[0], b[1], b[2], FLOOR - b[1], i % 2 ? '#0e1236' : '#11163f');
      for (let y = b[1] + 4; y < FLOOR - 6; y += 6)
        for (let x = b[0] + 3; x < b[0] + b[2] - 3; x += 5)
          if ((x * 7 + y * 3 + i) % 4 === 0)
            R(x, y, 2, 3, (((T * 0.3) | 0) + x * 3 + y) % 11 ? '#ffd98a' : '#161b4a');
    });
    R(88, 40, 1, 38, '#3a4180');
    R(85, 52, 7, 1, '#3a4180');
    R(86, 62, 5, 1, '#3a4180');
    if (((T * 1.2) | 0) % 2) R(87, 38, 3, 3, '#ff4b4b');
    R(237, 26, 90, 160, INK);
    R(238, 27, 90, 160, '#5a3d4a');
    R(238, 27, 90, 3, '#7a5565');
    for (let y = 34; y < FLOOR; y += 7) R(238, y, 90, 1, '#4d3340');
    for (let r = 0; r < 5; r++)
      for (let k = 0; k < 4; k++) {
        const x = 246 + k * 19,
          y = 38 + r * 18,
          on = (k * 3 + r * 5 + ((T * 0.12) | 0)) % 4 !== 0;
        R(x - 1, y - 1, 13, 12, INK);
        R(x, y, 11, 10, on ? '#ffd98a' : '#1c2148');
        if (on) R(x, y, 11, 2, '#fff1c4');
        R(x + 5, y, 1, 10, on ? '#b98f4a' : '#151a3c');
        if (on && (k + r * 2) % 5 === 0) {
          R(x + 2, y + 3, 4, 3, '#3a2a55');
          R(x + 2, y + 6, 5, 4, '#3a2a55');
        }
      }
    // our roof
    R(0, FLOOR - 9, 232, 10, INK);
    R(0, FLOOR - 8, 231, 8, '#565f8f');
    R(0, FLOOR - 8, 231, 2, '#7a84b8');
    for (let x = 6; x < 228; x += 22) R(x, FLOOR - 5, 1, 5, '#48507a');
    R(0, FLOOR, NW, NH - FLOOR, '#2c3152');
    R(0, FLOOR, 232, 1, '#1d2140');
    for (let i = 0; i < 90; i++)
      R((i * 53 + 7) % 232, FLOOR + 3 + ((i * 29) % 46), 1, 1, i % 3 ? '#363c62' : '#454c78');
    R(232, FLOOR - 9, 6, NH, '#070920');
    // the hut the lift comes up in, with one more button than downstairs
    B(10, 64, 58, 64, '#3c4368');
    R(10, 64, 58, 3, '#565f8f');
    R(6, 60, 66, 5, INK);
    R(7, 61, 64, 3, '#7a84b8');
    B(24, 84, 30, 44, '#8b90a8');
    R(38, 84, 2, 44, '#5c627c');
    R(24, 84, 30, 2, '#aab0c8');
    B(58, 96, 6, 9, gold ? '#ffd23f' : '#ffb347');
    text(nx, 'R', 59, 98, INK);
    text(nx, 'ROOF', 31, 74, gold ? '#ffd23f' : '#c8d3f5');
    // the antenna and its dish
    R(96, 34, 2, FLOOR - 42, '#8b90a8');
    R(90, 46, 14, 1, '#8b90a8');
    R(92, 56, 10, 1, '#8b90a8');
    B(100, 76, 9, 7, '#c8d3f5');
    R(102, 78, 5, 3, '#8b90a8');
    if (((T * 1.6) | 0) % 2) {
      R(95, 31, 4, 4, '#ff4b4b');
      nx.fillStyle = 'rgba(255,75,75,.18)';
      nx.fillRect(91, 27, 12, 12);
    }
    // a string of lights from the hut to a pole by the table
    R(186, 92, 2, FLOOR - 100, '#8b90a8');
    for (let x = 70, i = 0; x <= 186; x += 8, i++) {
      const y = 72 + Math.round(Math.sin(((x - 70) / 116) * Math.PI) * 9 + ((x - 70) / 116) * 20);
      R(x, y, 1, 1, '#1d2140');
      R(x + 4, y + 1, 1, 1, '#1d2140');
      const c = gold ? '#ffd23f' : ['#ff4b4b', '#ffd23f', '#7cff6b', '#39d3ff'][i % 4];
      R(x - 1, y + 1, 2, 3, (((T * 2.5) | 0) + i) % 5 === 0 ? '#fff' : c);
    }
    // two deck chairs
    [
      [128, 146],
      [156, 149],
    ].forEach((d) => {
      R(d[0] - 1, d[1] + 3, 20, 5, INK);
      R(d[0], d[1] + 4, 18, 3, '#e03131');
      R(d[0] + 2, d[1] + 4, 3, 3, '#f2ede2');
      R(d[0] + 9, d[1] + 4, 3, 3, '#f2ede2');
      R(d[0] + 15, d[1] - 6, 5, 11, INK);
      R(d[0] + 16, d[1] - 5, 3, 9, '#e03131');
      R(d[0] + 1, d[1] + 8, 1, 4, '#8b90a8');
      R(d[0] + 16, d[1] + 8, 1, 4, '#8b90a8');
    });
    // the cat on the parapet, watching the street
    nx.drawImage(catSprite(((T * 2) | 0) % 2, true, false), 110, FLOOR - 20);
    // the table, the paper, and an arrow for whoever has not seen it yet
    const [tx, ty, tw, th] = TABLE;
    B(tx, ty, tw, 3, '#a8703f');
    R(tx, ty, tw, 1, '#c98a55');
    R(tx + 2, ty + 3, 2, th, INK);
    R(tx + tw - 4, ty + 3, 2, th, INK);
    B(tx + 3, ty - 5, 9, 4, '#f2ede2');
    R(tx + 3, ty - 3, 9, 1, '#c8d3f5');
    // a folded plane on top of the stack
    R(tx + 13, ty - 4, 9, 4, INK);
    R(tx + 14, ty - 3, 7, 1, '#f2ede2');
    R(tx + 16, ty - 2, 4, 1, '#c8d3f5');
    if (gold) {
      B(tx + tw - 7, ty - 7, 5, 6, '#ffd23f');
      R(tx + tw - 8, ty - 6, 1, 3, '#ffd23f');
      R(tx + tw - 2, ty - 6, 1, 3, '#ffd23f');
      R(tx + tw - 6, ty - 1, 3, 1, '#b98f4a');
    }
    const bob = ((T * 3) | 0) % 2;
    const ax = tx + 12,
      ay = ty - 16 - bob;
    R(ax - 4, ay - 1, 9, 5, INK);
    R(ax - 2, ay + 3, 5, 3, INK);
    R(ax - 1, ay + 5, 3, 2, INK);
    R(ax - 3, ay, 7, 3, hot ? '#fff' : '#ffd23f');
    R(ax - 1, ay + 3, 3, 2, hot ? '#fff' : '#ffd23f');
    R(ax, ay + 5, 1, 1, hot ? '#fff' : '#ffd23f');
    text(nx, 'PAPER PLANES', tx - 10, ty - 27 - bob, hot ? '#fff' : '#ffd23f');
    // one that somebody let go earlier
    const q = (T * 0.08) % 1;
    if (q < 0.5) {
      const px = 214 + q * 2 * 60,
        py = 120 - Math.sin(q * 2 * Math.PI) * 26 + q * 40;
      R(px - 3, py, 5, 1, '#f2ede2');
      R(px - 1, py - 1, 2, 1, '#c8d3f5');
    }
  }

  const at = (e) => {
    const r = cv.getBoundingClientRect(),
      s = Math.min(r.width / NW, r.height / NH),
      x = (e.clientX - r.left - (r.width - NW * s) / 2) / s,
      y = (e.clientY - r.top - (r.height - NH * s) / 2) / s;
    return x >= HOT[0] && x <= HOT[0] + HOT[2] && y >= HOT[1] && y <= HOT[1] + HOT[3];
  };
  cv.addEventListener('pointermove', (e) => {
    hot = at(e);
    cv.style.cursor = hot ? 'pointer' : '';
  });
  cv.addEventListener('pointerleave', () => {
    hot = false;
  });
  cv.addEventListener('click', (e) => at(e) && office.emit('planes'));

  return {
    frames: 0,
    gold(on) {
      gold = !!on;
    },
    frame(T) {
      this.frames++;
      draw(T);
    },
    // for the checks: where to tap for the game, as a share of the canvas
    hot: () => [(HOT[0] + HOT[2] / 2) / NW, (HOT[1] + HOT[3] / 2) / NH],
  };
}
