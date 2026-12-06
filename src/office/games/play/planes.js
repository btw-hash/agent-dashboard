import { INK } from '../../engine/pixel.js';
import { SCENE_W as W, SCENE_H as H, label, box, makeLook, person, createFx } from './_px.js';

// Paper planes on the roof: the game that is on no list. One of our people stands at the
// parapet and throws planes across the street into the lit windows of the house opposite. Point
// where to throw (the dotted line is the first part of the flight), let go, and the wind does
// the rest: it changes with every plane and the windsock shows it. Ten planes. A lit window is
// 10 and more the higher it is; the one with somebody waving is 50.
const ROOF = 76,
  HAND = [21, 50],
  BX = 82,
  COLS = 3,
  ROWS = 5,
  WW = 9,
  WH = 8,
  GX = 3,
  GY = 4,
  WY = 12,
  G = 14,
  GUST = 9;
const wx = (c) => BX + 4 + c * (WW + GX),
  wy = (r) => WY + r * (WH + GY);

export default {
  size: [W, H],
  how: 'AIM AND LET GO',
  rules: [
    'Throw paper planes into the lit windows across the street.',
    'The wind bends the flight: the windsock shows where it blows.',
    'Ten planes. Higher windows pay more, a waving neighbour 50.',
  ],
  keys: '[MOUSE] aims · [CLICK] throws · or [ARROWS] and [SPACE]',
  touch: '[TAP] where to throw · or aim with the [D-PAD] and [THROW]',
  a: 'THROW',
  pad: true,
  start(api) {
    const fx = createFx();
    const L = makeLook(4242);
    const lit = new Map();
    let T = 0,
      left = 10,
      total = 0,
      streak = 0,
      wind = 0,
      aim = [70, 26],
      plane = null,
      trail = [],
      st = 'aim',
      wait = 0,
      pose = 'idle',
      poseT = 0,
      guest = null;

    const key = (c, r) => c + ':' + r;
    function light() {
      // three or four windows are lit at a time; they go dark after a while
      const want = 3 + (left < 5 ? 1 : 0);
      let guard = 0;
      while (lit.size < want && guard++ < 40) {
        const c = (Math.random() * COLS) | 0,
          r = (Math.random() * ROWS) | 0;
        if (!lit.has(key(c, r))) lit.set(key(c, r), { c, r, t: 7 + Math.random() * 6 });
      }
      if (!guest && Math.random() < 0.3) {
        const all = [...lit.values()];
        guest = all[(Math.random() * all.length) | 0];
      }
    }
    function nextWind() {
      wind = Math.round((Math.random() * 2 - 1) * (1.5 + (10 - left) * 0.25) * 10) / 10;
    }
    // where the plane goes for an aim point: the direction is the aim, the reach is the power
    function launch() {
      const dx = aim[0] - HAND[0],
        dy = aim[1] - HAND[1],
        d = Math.hypot(dx, dy) || 1,
        p = Math.max(34, Math.min(86, 30 + d * 0.75));
      return [(dx / d) * p, (dy / d) * p];
    }
    function path(n) {
      const [vx0, vy0] = launch();
      const pts = [];
      let x = HAND[0],
        y = HAND[1],
        vx = vx0,
        vy = vy0;
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 4; k++) {
          vx += wind * GUST * 0.025;
          vy += G * 0.025;
          x += vx * 0.025;
          y += vy * 0.025;
        }
        pts.push([x, y]);
      }
      return pts;
    }
    function toss() {
      if (st !== 'aim' || left <= 0) return;
      const [vx, vy] = launch();
      plane = { x: HAND[0], y: HAND[1], vx, vy };
      trail = [];
      left--;
      st = 'fly';
      pose = 'wave';
      poseT = 0.5;
    }
    function settle(hit, x, y) {
      plane = null;
      if (hit) {
        const pts = hit === guest ? 50 : 10 + (ROWS - 1 - hit.r) * 5 + streak * 5;
        total += pts;
        streak++;
        api.score(total);
        fx.burst(x, y, ['#ffd23f', '#fff', '#39d3ff'], 10, 40);
        fx.pop(x, y - 6, '+' + pts, hit === guest ? '#ff4fd8' : '#ffd23f');
        lit.delete(key(hit.c, hit.r));
        if (hit === guest) guest = null;
        pose = 'cheer';
        poseT = 1.1;
      } else {
        streak = 0;
        pose = 'palm';
        poseT = 0.9;
      }
      st = 'rest';
      wait = left ? 0.9 : 1.8;
    }
    function fly(dt) {
      const p = plane;
      p.vx += wind * GUST * dt;
      p.vy += G * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      trail.push([p.x, p.y]);
      if (trail.length > 9) trail.shift();
      if (p.x >= BX) {
        // over the house: the first lit window on the way takes the plane in
        const c = Math.floor((p.x - BX - 4) / (WW + GX)),
          r = Math.floor((p.y - WY) / (WH + GY)),
          inX = p.x - wx(c) >= 0 && p.x - wx(c) <= WW,
          inY = p.y - wy(r) >= 0 && p.y - wy(r) <= WH,
          w = c >= 0 && c < COLS && r >= 0 && r < ROWS && inX && inY ? lit.get(key(c, r)) : null;
        if (w) return settle(w, p.x, p.y);
      }
      if (p.y > H + 6 || p.x < -8 || p.x > W + 8 || p.y < -30) settle(null);
    }

    light();
    nextWind();
    api.score(0);
    return {
      state: () => ({ st, left, total, wind, aim: aim.slice(), lit: [...lit.values()], plane }),
      // for the checks: the window a throw at this point would end in, by the game's own flight
      predict(x, y) {
        const keep = aim;
        aim = [x, y];
        const hit = path(40).find((p) => {
          const c = Math.floor((p[0] - BX - 4) / (WW + GX)),
            r = Math.floor((p[1] - WY) / (WH + GY));
          return (
            p[0] >= BX &&
            lit.has(key(c, r)) &&
            p[0] - wx(c) >= 0 &&
            p[0] - wx(c) <= WW &&
            p[1] - wy(r) >= 0 &&
            p[1] - wy(r) <= WH
          );
        });
        aim = keep;
        return !!hit;
      },
      aimAt(x, y) {
        aim = [x, y];
      },
      move(x, y) {
        if (st !== 'aim') return;
        aim = [Math.max(HAND[0] + 8, Math.min(W - 2, x)), Math.max(2, Math.min(ROOF - 6, y))];
      },
      tap(x, y) {
        if (st !== 'aim') return;
        aim = [Math.max(HAND[0] + 8, Math.min(W - 2, x)), Math.max(2, Math.min(ROOF - 6, y))];
        toss();
      },
      key(k) {
        if (st !== 'aim') return;
        if (k === 'a') return toss();
        const d = { up: [0, -3], down: [0, 3], left: [-3, 0], right: [3, 0] }[k];
        if (d)
          aim = [
            Math.max(HAND[0] + 8, Math.min(W - 2, aim[0] + d[0])),
            Math.max(2, Math.min(ROOF - 6, aim[1] + d[1])),
          ];
      },
      tick(dt) {
        T += dt;
        fx.tick(dt);
        poseT = Math.max(0, poseT - dt);
        if (!poseT) pose = 'idle';
        lit.forEach((w, k) => {
          w.t -= dt;
          if (w.t <= 0 && st !== 'fly') {
            lit.delete(k);
            if (w === guest) guest = null;
          }
        });
        if (st === 'fly') fly(dt);
        else if (st === 'rest') {
          wait -= dt;
          if (wait <= 0) {
            if (left <= 0) return api.over(total);
            st = 'aim';
            nextWind();
            light();
          }
        } else light();
      },
      draw(c) {
        const [sx, sy] = fx.offset();
        c.setTransform(1, 0, 0, 1, sx, sy);
        const R = (x, y, w, h, col) => box(c, x, y, w, h, col);
        // the night over the city
        R(-4, -4, W + 8, 34, '#0a0e2c');
        R(-4, 30, W + 8, 26, '#161a4a');
        R(-4, 56, W + 8, 40, '#2a2260');
        for (let i = 0; i < 26; i++)
          if ((((T * 1.3) | 0) + i) % 5)
            R((i * 37 + 9) % 78, (i * 23 + 3) % 40, 1, 1, i % 6 ? '#aab6e8' : '#fff');
        R(56, 12, 9, 9, '#f6f1d0');
        R(59, 10, 8, 8, '#0a0e2c');
        // far roofs
        [
          [0, 52, 14],
          [16, 46, 10],
          [28, 55, 16],
          [46, 49, 9],
          [57, 58, 20],
        ].forEach((b, i) => {
          R(b[0], b[1], b[2], H - b[1], '#11143a');
          for (let y = b[1] + 3; y < 70; y += 5)
            for (let x = b[0] + 2; x < b[0] + b[2] - 2; x += 4)
              if ((x * 7 + y * 3 + i) % 5 === 0)
                R(x, y, 2, 2, (((T * 0.4) | 0) + x + y) % 9 ? '#ffd98a' : '#11143a');
        });
        // the house opposite
        R(BX - 1, 4, W - BX + 6, H, INK);
        R(BX, 5, W - BX + 5, H, '#5a3d4a');
        R(BX, 5, W - BX + 5, 2, '#7a5565');
        for (let y = 9; y < H; y += 6) R(BX, y, W - BX + 5, 1, '#4d3340');
        for (let r = 0; r < ROWS; r++)
          for (let k = 0; k < COLS; k++) {
            const w = lit.get(key(k, r)),
              x = wx(k),
              y = wy(r);
            R(x - 1, y - 1, WW + 2, WH + 2, INK);
            R(x, y, WW, WH, w ? (w.t < 2 && ((T * 6) | 0) % 2 ? '#c9a45c' : '#ffd98a') : '#1c2148');
            if (w) R(x, y, WW, 2, '#fff1c4');
            else R(x + 1, y + 1, 3, 2, '#2c3368');
            R(x + (WW >> 1), y, 1, WH, w ? '#b98f4a' : '#151a3c');
            if (w && w === guest) {
              // somebody at the window, waving
              R(x + 2, y + 2, 4, 3, '#f0c8a0');
              R(x + 2, y + 1, 4, 1, '#3a2a55');
              R(x + 1, y + 5, 6, 3, '#ff4fd8');
              R(x + 7, y + 2 + (((T * 5) | 0) % 2), 1, 3, '#f0c8a0');
            }
          }
        // the street between, far below
        R(74, 80, 8, H, '#070920');
        // our roof and its parapet
        R(-4, ROOF, 78, H - ROOF + 4, INK);
        R(-4, ROOF + 1, 77, H, '#3c4368');
        R(-4, ROOF + 1, 77, 2, '#565f8f');
        for (let x = 2; x < 72; x += 12) R(x, ROOF + 6, 8, 1, '#333a5c');
        R(66, ROOF - 9, 9, 10, INK);
        R(67, ROOF - 8, 7, 9, '#565f8f');
        R(66, ROOF - 10, 9, 2, '#7a84b8');
        // the windsock on its pole
        R(44, 34, 1, ROOF - 34, '#7a84b8');
        const lean = Math.max(-1, Math.min(1, wind / 2.2));
        for (let i = 0; i < 5; i++) {
          const fxp = Math.round(45 + lean * (i + 1) * 2.2 - (lean < 0 ? 1 : 0)),
            fy = 35 + Math.round((1 - Math.abs(lean)) * i * 1.6 + Math.sin(T * 6 + i) * 0.6);
          R(fxp, fy, 2, 3, i % 2 ? '#fff' : '#ff8a3d');
        }
        label(c, wind ? 'WIND' : 'CALM', 45, 27, '#aab6e8', 1, 'center');
        // one tick for a breeze, three for a gale, on the side it blows to
        for (let i = 0; i < Math.min(3, Math.ceil(Math.abs(wind) / 1.2)); i++) {
          const ax = wind > 0 ? 56 + i * 4 : 33 - i * 4;
          R(ax, 28, 1, 3, '#ffd23f');
          R(ax + (wind > 0 ? 1 : -1), 29, 1, 1, '#ffd23f');
        }
        // a stack of paper, and the thrower
        R(30, ROOF - 3, 8, 3, INK);
        R(31, ROOF - 3, 6, 2, '#f2ede2');
        person(
          c,
          L,
          pose,
          2,
          pose === 'idle' ? 0 : ((T * 6) | 0) % 2,
          14,
          ROOF + 1,
          (T * 1000) % 4200 < 140
        );
        // the aim: the first part of the flight
        if (st === 'aim') {
          path(5).forEach((p) => R(Math.round(p[0]), Math.round(p[1]), 1, 1, '#ffd23f'));
          const b = ((T * 3) | 0) % 2;
          R(Math.round(aim[0]) - 2, Math.round(aim[1]), 5, 1, b ? '#ffd23f' : '#fff');
          R(Math.round(aim[0]), Math.round(aim[1]) - 2, 1, 5, b ? '#ffd23f' : '#fff');
          plane0(R, HAND[0], HAND[1], 1);
        }
        if (plane) {
          trail.forEach(
            (p, i) => i % 3 === 0 && R(Math.round(p[0]), Math.round(p[1]), 1, 1, '#6f7ab8')
          );
          plane0(
            R,
            Math.round(plane.x),
            Math.round(plane.y),
            plane.vy > 12 ? 2 : plane.vy < -12 ? 0 : 1
          );
        }
        // planes left, as planes
        for (let i = 0; i < left; i++) plane0(R, 4 + i * 6, 4, 1, true);
        fx.draw(c);
        if (st === 'rest' && left <= 0) label(c, 'OUT OF PAPER', 38, 40, '#ffd23f', 1, 'center');
      },
    };
  },
};

// a paper plane seen from the side: nose to the right; tilt 0 up, 1 level, 2 down
function plane0(R, x, y, tilt, small) {
  if (small) {
    R(x, y + 1, 4, 1, '#f2ede2');
    R(x + 1, y, 2, 1, '#c8d3f5');
    return;
  }
  const d = tilt - 1;
  R(x - 4, y - 1 - d, 5, 3, INK);
  R(x - 1, y - 1, 5, 3, INK);
  R(x - 3, y - d, 3, 1, '#f2ede2');
  R(x, y, 3, 1, '#f2ede2');
  R(x - 2, y - 1 - d, 2, 1, '#c8d3f5');
  R(x + 3, y + d, 1, 1, '#fff');
}
