import { spr, inked, flip, tone, INK } from '../engine/pixel.js';

const petCache = new Map();
// HAT more rows on top of the sprite when the cat wears something: the sprite grows upward,
// so whoever draws it lifts it by the same amount (see hatLift)
const HAT = 6;
const hatLift = (wear) => (wear ? HAT : 0);
function catSprite(f, sit, fl, wear) {
  const k = 'cat' + f + sit + fl + (wear || '');
  let s = petCache.get(k);
  if (s) return s;
  const c = '#f08a3c',
    d = '#d9722a',
    top = hatLift(wear);
  let b = spr(18, 12 + top, (r) => {
    const R = (x, y, w, h, col) => r(x, y + top, w, h, col);
    body(R);
    // the hat is part of the cat: it moves with the head in every frame and turns with it
    if (wear === 'xmas') {
      // the head's left edge: sitting and walking hold it in different places
      const h = sit ? 9 : 11,
        red = '#e03131',
        shade = '#b3202a';
      R(h, -1, 6, 1, red);
      R(h, -2, 5, 1, red);
      R(h, -3, 4, 1, red);
      R(h - 1, -4, 3, 1, red);
      R(h + 4, -1, 2, 1, shade);
      R(h + 3, -2, 2, 1, shade);
      // the tip flops back, away from the face, and ends in a bobble
      R(h - 3, -5, 2, 2, '#fff');
      // the fur band sits low, over the ears
      R(h - 1, 0, 8, 2, '#fff');
      R(h - 1, 1, 8, 1, '#dfe3ee');
    }
  });
  function body(R) {
    if (sit) {
      R(4, 4, 8, 7, c);
      R(5, 3, 6, 2, c);
      R(9, 1, 6, 5, c);
      R(9, 0, 2, 2, c);
      R(13, 0, 2, 2, c);
      R(11, 3, 1, 1, INK);
      R(13, 3, 1, 1, INK);
      R(5, 10, 7, 1, d);
      R(1, 8 + (f % 2), 4, 2, d);
      R(4, 6, 3, 3, d);
    } else {
      R(3, 4, 10, 5, c);
      R(3, 4, 10, 1, tone(c, 0.25));
      R(11, 1, 6, 5, c);
      R(11, 0, 2, 2, c);
      R(15, 0, 2, 2, c);
      R(13, 3, 1, 1, INK);
      R(15, 3, 1, 1, INK);
      R(5, 6, 5, 1, d);
      const p = [
        [0, 2],
        [1, 1],
        [2, 0],
        [1, 1],
      ][f % 4];
      R(4, 9, 2, 3 - p[0], d);
      R(11, 9, 2, 3 - p[1], d);
      R(7, 9, 2, 3 - p[1], c);
      R(13, 9, 2, 3 - p[0], c);
      R(0, 2 + (f % 2), 2, 2, d);
      R(1, 3, 3, 2, d);
    }
  }
  if (fl) b = flip(b);
  s = inked(b);
  petCache.set(k, s);
  return s;
}
function gooseSprite(f, fl) {
  const k = 'goose' + f + fl;
  let s = petCache.get(k);
  if (s) return s;
  const w = '#f4f4f0';
  let b = spr(16, 17, (R) => {
    R(2, 7, 10, 6, w);
    R(1, 8, 2, 3, w);
    R(3, 7, 8, 1, '#fff');
    R(3, 12, 8, 1, '#c9c9c2');
    R(10, 2, 3, 7, w);
    R(10, 0, 5, 4, w);
    R(13, 1, 1, 1, INK);
    R(15, 2, 1, 2, '#ff8a3d');
    const p = f % 4;
    R(5 + (p === 1 ? 1 : 0), 13, 1, 3 - (p === 0 ? 1 : 0), '#ff8a3d');
    R(8 - (p === 3 ? 1 : 0), 13, 1, 3 - (p === 2 ? 1 : 0), '#ff8a3d');
    R(4, 16, 3, 1, '#ff8a3d');
    R(7, 16, 3, 1, '#ff8a3d');
  });
  if (fl) b = flip(b);
  s = inked(b);
  petCache.set(k, s);
  return s;
}

export { catSprite, gooseSprite, hatLift };
