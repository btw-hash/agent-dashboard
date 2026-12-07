import './captions.css';
import { SPOT } from './world/plan.js';

// Subtitles. The office is a pantomime: a square over a head, a cheer, a walk to the sofa. A line
// in plain words appears over a person at the moment something changes for them, so a visitor who
// has never run an agent can read the scene. Two kinds: what the agent's work just did (a task
// came, it is done, it failed, the session began or ended), always shown; and what a person does
// on a break, shown one or two at a time. Pointing at a person shows their line at once.
const BREAK = {
  board: 'Planning at the board',
  server: 'Checking the servers',
  printer: 'Waiting for a printout',
  plant: 'Looking after the plant',
  scope: 'Looking through the telescope',
  tank: 'Watching the fish',
  arcA: 'Playing the arcade',
  arcB: 'Playing the arcade',
  sofaL: 'Resting on the sofa',
  sofaR: 'Resting on the sofa',
  foos: 'Playing foosball',
  tread: 'On the treadmill',
  bag: 'Hitting the bag',
  lift: 'Lifting weights',
  juke: 'Picking a song',
  slot: 'Playing the slots',
  poker: 'Playing poker',
  roul: 'At the roulette table',
  crystal: 'Asking the crystal ball',
  bj: 'Playing blackjack',
  esp: 'Making coffee',
  sipA: 'Coffee break',
  sipB: 'Coffee break',
  sipC: 'Coffee break',
  vend: 'Getting a snack',
  talkA: 'Small talk',
  talkB: 'Small talk',
  nap: 'Taking a nap',
};
const AT = new Map(Object.keys(BREAK).map((k) => [SPOT[k], BREAK[k]]));
const LOUD = 4.2,
  SOFT = 3.4,
  GAP = 4.5,
  AGAIN = 40;

export function installCaptions(office) {
  const box = document.querySelector('#tags');
  const live = new Map(),
    seen = new WeakMap();
  let now = 0,
    rest = 0;

  const still = (p) => !p.errand && !p.force && !p.leaving;
  // what a person is doing right now, for the pointer
  function doing(p) {
    if (p.leaving) return ['Session over. Going home.', 'i'];
    if (!still(p)) return null;
    if (p.once && p.once.pose === 'cheer') return ['Task done!', 'ok'];
    if (p.once && p.once.pose === 'palm') return ['Hit an error. Trying again.', 'err'];
    if (p.seat) return p.st === 't' ? ['Thinking it over', 't'] : ['Working on a task', 'w'];
    if (p.st !== 'i') return ['Got a task. Going to the desk.', 'w'];
    if (p.state === 'stay' && AT.has(p.spot)) return [AT.get(p.spot), 'i'];
    return ['On a break', 'i'];
  }
  function onScreen(p) {
    const [x, y] = office.cam.toScreen(...office.headOf(p));
    return x > 30 && y > 30 && x < box.clientWidth - 30 && y < box.clientHeight;
  }
  function drop(p) {
    const c = live.get(p);
    if (!c) return;
    live.delete(p);
    c.el.classList.add('out');
    setTimeout(() => c.el.remove(), 260);
  }
  function show(p, text, kind, how) {
    if (p.gone || office.names === 'pips') return false;
    let c = live.get(p);
    if (how === 'soft') {
      if (c || now < rest || live.size >= 2 || !onScreen(p)) return false;
      // two lines side by side read as one
      for (const q of live.keys())
        if (Math.abs(q.x - p.x) < 100 && Math.abs(q.y - p.y) < 30) return false;
      rest = now + GAP;
    } else if (how === 'loud' && !c && live.size >= 4) {
      const old = [...live].find(([, v]) => v.how !== 'loud') || [...live][0];
      drop(old[0]);
    }
    if (!c) {
      c = { el: document.createElement('div') };
      // hidden until the next frame gives it a place: a line sent from outside the frame would
      // otherwise flash in the corner
      c.el.style.visibility = 'hidden';
      box.appendChild(c.el);
      live.set(p, c);
    }
    c.how = how;
    c.until = now + (how === 'loud' ? LOUD : how === 'soft' ? SOFT : 0.25);
    if (c.kind !== kind) c.el.className = 'cap ' + (c.kind = kind);
    if (c.text !== text) {
      c.el.textContent = c.text = text;
    }
    return true;
  }

  office.on('event', (type, p) => {
    if (!p || !office.P.includes(p)) return;
    if (type === 'cheer') show(p, 'Task done!', 'ok', 'loud');
    else if (type === 'palm') {
      show(p, 'Hit an error. Trying again.', 'err', 'loud');
      // the retry is not a new task
      const s = seen.get(p);
      if (s) s.mute = now + 8;
    } else if (type === 'arrive') show(p, 'New agent. Just started.', 'w', 'loud');
    else if (type === 'leave') show(p, 'Session over. Going home.', 'i', 'loud');
  });

  office.onFrame.push((T) => {
    now = T;
    for (const p of office.P) {
      let s = seen.get(p);
      if (!s) {
        seen.set(p, (s = { st: p.st, spot: p.spot, said: -AGAIN }));
        continue;
      }
      if (p.gone) continue;
      if (s.st !== p.st) {
        const c = live.get(p),
          busy = c && c.how === 'loud';
        if (!still(p)) {
          // an event or the way home has the floor
        } else if (s.st === 'i') {
          if (!(T < s.mute)) show(p, 'Got a task', 'w', 'loud');
        } else if (p.st === 'i') {
          // after "Task done!" the walk to the sofa needs no words
          if (!busy) show(p, 'No task for now. On a break.', 'i', 'loud');
        } else if (
          p.st === 't' &&
          p.seat &&
          T - s.said > AGAIN &&
          show(p, 'Thinking it over', 't', 'soft')
        )
          s.said = T;
        s.st = p.st;
      }
      const at = p.roam && p.state === 'stay' && still(p) && p.st === 'i' ? p.spot : null;
      if (at !== s.spot) {
        s.spot = at;
        if (at && AT.has(at) && T - s.said > AGAIN && show(p, AT.get(at), 'i', 'soft')) s.said = T;
      }
    }
    const h = office.hov;
    if (h && office.P.includes(h)) {
      const c = live.get(h),
        d = (!c || c.how === 'hover') && doing(h);
      if (d) show(h, d[0], d[1], 'hover');
    }
    if (!live.size) return;
    // the bar and the quest panel lie over the top of the office: a line that would end up
    // under one of them goes under the person's feet instead
    const edge = box.getBoundingClientRect(),
      covers = [...document.querySelectorAll('.bar, .qtrack')]
        .filter((e) => !e.hidden)
        .map((e) => e.getBoundingClientRect())
        .filter((r) => r.width && r.height),
      covered = (l, t, w, h) =>
        covers.some(
          (r) =>
            l + edge.left < r.right &&
            l + w + edge.left > r.left &&
            t + edge.top < r.bottom &&
            t + h + edge.top > r.top
        );
    const wide = box.clientWidth,
      placed = [];
    for (const [p, c] of live) {
      if (p.gone || T > c.until || office.names === 'pips') {
        drop(p);
        continue;
      }
      // a soft line is about a place: it goes when the person walks on
      if (c.how === 'soft' && c.kind === 'i' && !(p.state === 'stay' && still(p))) {
        drop(p);
        continue;
      }
      // measured every frame: the bold face may arrive after the first line is on
      c.w = c.el.offsetWidth;
      c.h = c.el.offsetHeight;
      const [x, y] = office.cam.toScreen(p.x, office.headOf(p)[1] - 2),
        half = c.w / 2 + 3,
        cx = Math.max(half, Math.min(wide - half, x));
      // its foot stands on the name tag when there is one, and on a line already placed here
      let foot = y - (p.el && !p.el.hidden ? p.el.offsetHeight + 3 : 0);
      for (let pass = 0; pass < 2; pass++)
        for (const q of placed)
          if (
            Math.abs(q.cx - cx) < (q.w + c.w) / 2 + 4 &&
            foot > q.foot - q.h - 8 &&
            foot - c.h - 8 < q.foot
          )
            foot = q.foot - q.h - 9;
      const feet = office.cam.toScreen(p.x, p.y)[1] + 4,
        under =
          covered(cx - c.w / 2, foot - c.h - 4, c.w, c.h) &&
          !covered(cx - c.w / 2, feet + 4, c.w, c.h);
      if (under) foot = feet;
      placed.push({ cx, w: c.w, h: c.h, foot: under ? foot + c.h + 8 : foot });
      c.el.classList.toggle('under', under);
      c.el.style.visibility = '';
      c.el.style.left = cx + 'px';
      c.el.style.top = foot + 'px';
      c.el.style.setProperty('--tail', Math.max(8 - c.w / 2, Math.min(c.w / 2 - 8, x - cx)) + 'px');
    }
  });

  return {
    // for the checks
    state: () => [...live].map(([p, c]) => ({ name: p.name, text: c.text, how: c.how })),
    doing,
  };
}
