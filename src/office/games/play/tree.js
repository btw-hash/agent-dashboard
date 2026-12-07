import { INK } from '../../engine/pixel.js';
import { catSprite } from '../../art/pets.js';
import { W, H, label, box, createFx } from './_px.js';

// Deck the tree: the office's Christmas tree close up, opened by tapping the tree while the
// office keeps Christmas. Every hook shows the colour its ball should be as a dotted ring; the
// blinking one is next. Pick that colour from the four balls on the right (or the arrow that
// stands for it), and it flies onto the hook. A wrong colour breaks on the branch and costs two
// seconds. With every ball on, the star goes on top and the lights come on. Three trees, each
// bigger and on its own clock; time running out ends the game.
// Score: 10 a ball, 50 a star, 5 a second left on the clock.
const CX = 96,
  // a tier of the tree: top y, height, half-width at the top and at the bottom; the office's
  // own tree at twice the size
  TIERS = [
    [38, 24, 4, 14],
    [56, 26, 8, 22],
    [76, 28, 12, 30],
    [98, 32, 16, 36],
  ],
  // where hooks can be: a share of the branch's half-width (left is minus) and a height
  SPOTS = [
    [0, 46],
    [-0.5, 54],
    [0.55, 59],
    [0.1, 67],
    [-0.6, 73],
    [0.65, 79],
    [-0.2, 89],
    [-0.75, 95],
    [0.35, 96],
    [0.8, 101],
    [-0.45, 115],
    [0.45, 117],
    [-0.85, 123],
    [0.05, 125],
    [0.85, 126],
  ],
  TREES = [
    { hooks: 8, time: 22 },
    { hooks: 12, time: 24 },
    { hooks: 15, time: 26 },
  ],
  // the four balls, and the arrow each one answers to
  BALL = [
    { key: 'left', col: '#e03131', hi: '#ff8f8f', name: 'RED' },
    { key: 'up', col: '#ffc21a', hi: '#fff0a8', name: 'GOLD' },
    { key: 'right', col: '#2f8cf0', hi: '#a8d4ff', name: 'BLUE' },
    { key: 'down', col: '#dfe6f2', hi: '#ffffff', name: 'SILVER' },
  ],
  // the four balls on the right, as a diamond like the d-pad
  PAD = [
    [170, 128],
    [194, 104],
    [218, 128],
    [194, 152],
  ],
  PR = 11,
  STAR_AT = [194, 128],
  BULB = ['#ff4b4b', '#ffd23f', '#7cff6b', '#39d3ff'];

// the half-width of the tree at height y: the widest tier that covers it
function halfAt(y) {
  let w = 0;
  TIERS.forEach(([t, h, a, b]) => {
    if (y >= t && y < t + h) w = Math.max(w, a + ((b - a) * (y - t)) / (h - 1));
  });
  return w;
}
function disc(c, cx, cy, r, col) {
  for (let dy = -r; dy <= r; dy++) {
    const hw = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.8));
    box(c, cx - hw, cy + dy, hw * 2 + 1, 1, col);
  }
}
function ball(c, x, y, b, r = 4) {
  x = Math.round(x);
  y = Math.round(y);
  disc(c, x, y, r + 1, INK);
  disc(c, x, y, r, b.col);
  box(c, x - Math.ceil(r / 2), y - Math.ceil(r / 2), 2, 2, b.hi);
  box(c, x - 1, y - r - 2, 3, 2, '#8b90a8');
}
function star(c, x, y, s, col) {
  x = Math.round(x);
  y = Math.round(y);
  const R = (a, b, w, h, k) => box(c, x + a * s, y + b * s, w * s, h * s, k);
  R(-1, -5, 3, 11, INK);
  R(-5, -1, 11, 3, INK);
  R(-3, -3, 7, 7, INK);
  R(0, -4, 1, 9, col);
  R(-4, 0, 9, 1, col);
  R(-2, -2, 5, 5, col);
  R(-1, -1, 1, 1, '#fff6c8');
}

export default {
  size: [W, H],
  how: 'MATCH THE COLOURS',
  rules: [
    'Hang a ball on the blinking hook, in the colour its ring shows.',
    'A wrong colour breaks and costs two seconds.',
    'All balls on, then the star. Three trees, each on the clock.',
  ],
  keys: '[ARROWS] pick a colour · [SPACE] the star',
  touch: '[TAP] a ball on the right · [STAR] at the end',
  pad: true,
  // the round button shows up only when the star is ready: all game long it would read as START
  a: '',
  start(api) {
    const fx = createFx();
    let tree = 0,
      hooks = [],
      cur = 0,
      left = 0,
      score = 0,
      phase = 'deck',
      wait = 0,
      starY = 0,
      lit = 0,
      T = 0,
      pressed = -1,
      pressT = 0;
    const flying = [];

    function setTree(n) {
      tree = n;
      const spec = TREES[n],
        // a spread of hooks over the whole tree: every tier gets its share
        order = SPOTS.map((s, i) => [i, (i * 7919 + n * 104729) % 97]).sort((a, b) => a[1] - b[1]),
        pick = order.slice(0, spec.hooks).map((o) => SPOTS[o[0]]);
      pick.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      let last = -1;
      hooks = pick.map(([f, y]) => {
        let k;
        do k = (Math.random() * 4) | 0;
        while (k === last && Math.random() < 0.7);
        last = k;
        return { x: CX + Math.round(f * (halfAt(y) - 6)), y, want: k, on: false, swing: 0 };
      });
      cur = 0;
      left = spec.time;
      phase = 'deck';
      starY = 0;
      lit = 0;
      if (api.button) api.button('');
    }
    setTree(0);
    api.score(0);

    function choose(k) {
      if (phase !== 'deck' || cur >= hooks.length) return;
      pressed = k;
      pressT = 0.14;
      const h = hooks[cur];
      flying.push({ k, x0: PAD[k][0], y0: PAD[k][1], h, t: 0, wrong: k !== h.want });
      if (k === h.want) cur++;
    }
    function land(f) {
      const h = f.h;
      if (f.wrong) {
        left = Math.max(0, left - 2);
        fx.shake(3);
        fx.burst(h.x, h.y, [BALL[f.k].col, BALL[f.k].hi, '#ffffff'], 10, 60);
        fx.pop(h.x, h.y - 10, '-2 S', '#ff8f8f');
        return;
      }
      h.on = true;
      h.swing = 1;
      score += 10;
      api.score(score);
      fx.burst(h.x, h.y, [BALL[f.k].col, '#fff'], 4, 26);
      if (hooks.every((q) => q.on)) {
        phase = 'star';
        if (api.button) api.button('STAR');
        fx.pop(CX, 30, 'NOW THE STAR', '#ffd23f');
      }
    }
    function crown() {
      if (phase !== 'star') return;
      phase = 'fly';
      starY = 0.001;
      if (api.button) api.button('');
    }

    return {
      // for the checks: what the screen is asking for right now
      state: () => ({
        tree,
        phase,
        want: cur < hooks.length ? hooks[cur].want : -1,
        keyFor: cur < hooks.length ? BALL[hooks[cur].want].key : null,
        hook: cur < hooks.length ? [hooks[cur].x, hooks[cur].y] : null,
        pad: PAD.slice(),
        star: STAR_AT.slice(),
        hooks: hooks.length,
        on: hooks.filter((h) => h.on).length,
        left,
        score,
      }),
      key(k) {
        if (k === 'a') return crown();
        const i = BALL.findIndex((b) => b.key === k);
        if (i >= 0) choose(i);
      },
      tap(x, y) {
        if (phase === 'star') {
          // the star waits in the middle of the diamond, and the tree takes it too
          if (Math.hypot(x - STAR_AT[0], y - STAR_AT[1]) < 16 || Math.abs(x - CX) < 40) crown();
          return;
        }
        let best = -1,
          d = PR + 6;
        PAD.forEach(([px, py], i) => {
          const q = Math.hypot(x - px, y - py);
          if (q < d) {
            d = q;
            best = i;
          }
        });
        if (best >= 0) choose(best);
      },
      tick(dt) {
        T += dt;
        fx.tick(dt);
        pressT = Math.max(0, pressT - dt);
        for (let i = flying.length - 1; i >= 0; i--) {
          const f = flying[i];
          f.t += dt / 0.24;
          if (f.t >= 1) {
            flying.splice(i, 1);
            land(f);
          }
        }
        hooks.forEach((h) => (h.swing = Math.max(0, h.swing - dt * 1.2)));
        if (phase === 'deck' || phase === 'star') {
          left = Math.max(0, left - dt);
          if (left <= 0) {
            phase = 'out';
            if (api.button) api.button('');
            wait = 1.6;
            fx.shake(4);
          }
        } else if (phase === 'fly') {
          starY = Math.min(1, starY + dt / 0.45);
          if (starY >= 1) {
            phase = 'lit';
            wait = 2;
            const bonus = 50 + Math.ceil(left) * 5;
            score += bonus;
            api.score(score);
            fx.burst(CX, 22, ['#ffd23f', '#fff6c8', '#ff4b4b', '#7cff6b', '#39d3ff'], 24, 90);
            fx.pop(CX, 12, '+' + bonus, '#ffd23f');
          }
        } else if (phase === 'lit') {
          lit = Math.min(1, lit + dt * 2);
          wait -= dt;
          if (wait <= 0) {
            if (tree + 1 < TREES.length) setTree(tree + 1);
            else {
              phase = 'end';
              wait = 0.2;
            }
          }
        }
        if (phase === 'out' || phase === 'end') {
          wait -= dt;
          if (wait <= 0) api.over(score);
        }
      },
      draw(c) {
        const [ox, oy] = fx.offset();
        c.save();
        c.translate(ox, oy);
        // the hall wall in the evening, the window with snow, the floor
        box(c, 0, 0, W, H, '#232a4a');
        for (let x = 0; x < 150; x += 12) box(c, x, 0, 1, 140, '#262e52');
        box(c, 10, 14, 34, 30, INK);
        box(c, 12, 16, 30, 26, '#2b3a6e');
        box(c, 26, 16, 1, 26, '#e8e2d4');
        box(c, 12, 28, 30, 1, '#e8e2d4');
        for (let i = 0; i < 6; i++)
          box(c, 14 + ((i * 11 + ((T * 4) | 0)) % 26), 18 + ((i * 7 + T * 9) % 22), 1, 1, '#fff');
        box(c, 0, 140, 150, 40, '#7a5a3a');
        for (let x = 0; x < 150; x += 16) box(c, x, 140, 1, 40, '#6a4c30');
        box(c, 0, 140, 150, 1, '#946c46');
        // the tree: an ink edge first, then the branches, lightest on top of each tier
        box(c, CX - 3, 128, 6, 8, '#6e4526');
        box(c, CX - 11, 133, 22, 13, INK);
        box(c, CX - 10, 134, 20, 11, '#b23a3a');
        box(c, CX - 10, 134, 20, 2, '#d9534f');
        TIERS.forEach(([t, h, a, b]) => {
          for (let r = 0; r < h; r++) {
            const hw = Math.round(a + ((b - a) * r) / (h - 1)) + 1;
            box(c, CX - hw, t + r - 1, hw * 2, 3, INK);
          }
        });
        for (let i = TIERS.length - 1; i >= 0; i--) {
          const [t, h, a, b] = TIERS[i];
          for (let r = 0; r < h; r++) {
            const hw = Math.round(a + ((b - a) * r) / (h - 1));
            box(
              c,
              CX - hw,
              t + r,
              hw * 2,
              1,
              r < 2 ? '#4fae6b' : r >= h - 3 ? '#256b3c' : '#2f7a47'
            );
          }
        }
        // tinsel
        for (let k = -18; k <= 18; k += 4)
          box(c, CX + k, 84 + Math.round((k + 18) / 6), 2, 1, '#ffe9a8');
        for (let k = -28; k <= 28; k += 4)
          box(c, CX + k, 108 + Math.round((k + 28) / 7), 2, 1, '#ffe9a8');
        // the lights, once the star is up
        if (lit > 0)
          hooks.forEach((h, i) => {
            const on = (((T * 4) | 0) + i) % 3;
            box(
              c,
              CX + Math.round(((i * 37) % 50) - 25) * (halfAt(h.y + 4) / 36),
              h.y + 4,
              2,
              2,
              on ? BULB[i % 4] : '#fff'
            );
          });
        // hooks: an empty ball in the colour they want; the next one blinks and has an arrow
        hooks.forEach((h, i) => {
          if (h.on) {
            const sw = Math.round(Math.sin(T * 10) * h.swing * 2);
            box(c, h.x, h.y - 7, 1, 2, '#c9ccd8');
            ball(c, h.x + sw, h.y, BALL[h.want]);
            return;
          }
          const now = i === cur && phase === 'deck',
            col = BALL[h.want].col;
          // an empty ball: a dark hollow with a full ring in the colour it wants; the next one
          // has a white ring around it that blinks
          box(c, h.x, h.y - 7, 1, 2, '#c9ccd8');
          disc(c, h.x, h.y, 6, now && ((T * 4) | 0) % 2 ? '#ffffff' : INK);
          disc(c, h.x, h.y, 5, col);
          disc(c, h.x, h.y, 3, '#14301f');
          if (now) {
            const by = h.y - 14 + Math.round(Math.sin(T * 8));
            box(c, h.x - 2, by, 5, 1, '#fff');
            box(c, h.x - 1, by + 1, 3, 1, '#fff');
            box(c, h.x, by + 2, 1, 1, '#fff');
          }
        });
        // the star: in the middle of the diamond while it waits, then on its way up
        if (phase === 'fly' || phase === 'lit' || phase === 'end') {
          const t = phase === 'fly' ? starY : 1,
            x = STAR_AT[0] + (CX - STAR_AT[0]) * t,
            y = STAR_AT[1] + (26 - STAR_AT[1]) * t - Math.sin(t * Math.PI) * 30;
          star(c, x, y, 2, '#ffd23f');
          if (lit > 0.5 && ((T * 3) | 0) % 2) box(c, CX - 1, 23, 2, 1, '#fff');
        }
        // the cat by the pot, in its hat
        c.drawImage(catSprite(((T * 2) | 0) % 2, true, true, 'xmas'), CX + 14, 122);
        // balls on their way to the tree
        flying.forEach((f) => {
          const t = f.t,
            x = f.x0 + (f.h.x - f.x0) * t,
            y = f.y0 + (f.h.y - f.y0) * t - Math.sin(t * Math.PI) * 18;
          ball(c, x, y, BALL[f.k]);
        });
        // the panel: which tree, the clock, the score
        box(c, 150, 0, W - 150, H, '#161a2c');
        box(c, 150, 0, 1, H, INK);
        label(c, 'TREE ' + (tree + 1) + ' OF ' + TREES.length, 194, 8, '#ffd23f', 1, 'center');
        const full = TREES[tree].time,
          bw = 70,
          fill = Math.round((bw * left) / full);
        box(c, 158, 20, bw + 2, 7, INK);
        box(c, 159, 21, fill, 5, left < 5 && ((T * 4) | 0) % 2 ? '#ff4b4b' : '#7cff6b');
        label(c, Math.ceil(left) + ' S', 194, 31, '#c8d3f5', 1, 'center');
        label(c, 'SCORE', 194, 46, '#8b90a8', 1, 'center');
        label(c, score, 194, 54, '#ffffff', 2, 'center');
        label(
          c,
          hooks.filter((h) => h.on).length + ' OF ' + hooks.length + ' BALLS',
          194,
          72,
          '#8b90a8',
          1,
          'center'
        );
        // the four balls; the one the hook wants is not marked: reading the ring is the game
        PAD.forEach(([x, y], i) => {
          const b = BALL[i],
            down = pressed === i && pressT > 0;
          disc(c, x, y + (down ? 1 : 0), PR + 2, INK);
          disc(c, x, y + (down ? 1 : 0), PR, phase === 'deck' ? b.col : '#3a3f5c');
          if (phase === 'deck') box(c, x - 5, y - 5 + (down ? 1 : 0), 3, 3, b.hi);
          box(c, x - 2, y - PR - 3, 5, 3, '#8b90a8');
        });
        if (phase === 'star') {
          const pulse = ((T * 3) | 0) % 2;
          star(c, STAR_AT[0], STAR_AT[1], 2, pulse ? '#ffd23f' : '#fff0a8');
          label(c, 'TAP THE STAR', 194, 170, '#ffd23f', 1, 'center');
        } else label(c, 'PICK A COLOUR', 194, 170, '#8b90a8', 1, 'center');
        if (phase === 'out') {
          box(c, 30, 70, 132, 28, INK);
          box(c, 32, 72, 128, 24, '#c0392b');
          label(c, "TIME'S UP", 96, 79, '#fff', 2, 'center');
        }
        fx.draw(c);
        c.restore();
      },
    };
  },
};
