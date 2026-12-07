import './quests.css';
import { NODE, GAMES, DOORS, LIFT, bfs } from './world/plan.js';
import { nearNode } from './world/crowd.js';
import { INK, text } from './engine/pixel.js';
import { BADGE } from './details/ui.js';
import { hatLift } from './art/pets.js';

// Quests teach the office by doing. A main quest of six steps, led by the cat, shows what the
// place is; a handbook of side quests covers everything else a visitor can do; the secrets are
// the old achievements, which nothing points at. Whoever finishes the main quest and the
// handbook gets one more floor in the lift. All of it lives in this browser only.
const STORE = 'agent_office_quests';
// id, title, what the cat says ({n} is the visitor's own agent), and the same in a few words for a phone
const MAIN = [
  [
    'meet',
    'Meet the team',
    'Hi, boss. I run this place. Everyone you see is an AI agent at work. Tap one.',
    'Tap anyone. They are all AI agents.',
  ],
  [
    'hire',
    'Hire an agent of your own',
    'Now hire one yourself. Give it a name and it comes up in the lift.',
    'Name your own agent.',
  ],
  [
    'done',
    'See a task through',
    '{n} is at the desk and already working. Tell it the task is done.',
    'Tell {n} the task is done.',
  ],
  [
    'rest',
    'Send it on a break',
    'Confetti. Agents rest too: send {n} for a coffee.',
    'Send {n} for a coffee.',
  ],
  [
    'play',
    'Play something downstairs',
    'On a break they play. So can you: every machine down there works.',
    'Play any game downstairs.',
  ],
  [
    'door',
    'Open the door to real agents',
    'Last thing. See how real agents get in here.',
    'See how real agents get in.',
  ],
];
// id, title, where to look; what to light up when the visitor asks "show me":
// a button of the bar ('#id'), a spot in the office ([x, y]) or 'cat'
const door = (id) => {
  const d = DOORS.find((x) => x.id === id);
  return [d.x, d.y];
};
const SIDE = [
  ['cat', 'Find the cat', 'It walks where it wants', 'cat'],
  ['follow', 'Shadow someone', 'Open a card and press Follow', null],
  ['boss', 'Boss someone around', 'Boss mode, then a spot for them', '#simsBtn'],
  ['pizza', 'Order a pizza', 'Make a scene, then Pizza', '#eventsBtn'],
  ['party', 'Throw a party', 'Make a scene, then Party', '#eventsBtn'],
  ['dark', 'Cut the power', 'Make a scene, then Blackout', '#eventsBtn'],
  ['drill', 'Start a fire drill', 'Make a scene, then Fire drill', '#eventsBtn'],
  ['term', 'Open the terminal', 'Tap the server rack', door('terminal')],
  ['night', 'Look out at night', 'Tap the telescope', door('night')],
  ['mini', 'Print the office in 3D', 'Tap the 3D printer', door('mini')],
  ['clock', 'Change the time of day', 'Press the clock', '#clock'],
  ['classic', 'Visit the old office', 'Old office', '#classicBtn'],
  ['tv', 'Lean back', 'Just watch', '#tvBtn'],
  ['paper', 'Read the paper', 'Tap NEWS at the bottom', '.ticker em'],
  ['games5', 'Try five different games', 'Play, any five', '#gamesBtn'],
  ['record', 'Set a high score', 'Beat the table in any game', '#gamesBtn'],
  ['invite', 'Invite a friend', 'Copy a link to this office', null],
];
const SECRET = Object.keys(BADGE);
const SCENE = { pizza: 'pizza', party: 'party', dark: 'dark', drill: 'drill' };
const VIEW = { terminal: 'term', night: 'night', mini: 'mini' };
const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
  );
const cleanName = (s) =>
  String(s || '')
    .replace(/[^\p{L}\p{N} _-]/gu, '')
    .trim()
    .slice(0, 14);

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    if (s && typeof s === 'object') return { done: {}, games: [], ...s };
  } catch {
    // a private window or a broken record: start clean
  }
  return { mode: null, done: {}, games: [], agent: '', heard: false };
}

export function installQuests(office, shell, net, stats, features) {
  const { P, CAT, cam, px } = office;
  const app = document.querySelector('#app');
  const $ = (s) => app.querySelector(s);
  const S = load();
  const fresh = S.mode === null;
  const save = () => {
    try {
      localStorage.setItem(STORE, JSON.stringify(S));
    } catch {
      // a private window: the quests live for this visit only
    }
  };
  // a friend's link carries the name of the friend's agent
  const guest = cleanName(new URLSearchParams(location.search).get('hi'));

  const ALL = MAIN.length + SIDE.length + SECRET.length;
  const has = (id) => !!S.done[id];
  const secrets = () => SECRET.filter((id) => stats.has(id)).length;
  const count = () => MAIN.concat(SIDE).filter((q) => has(q[0])).length + secrets();
  const step = () => MAIN.findIndex((q) => !has(q[0]));
  const earned = () => MAIN.concat(SIDE).every((q) => has(q[0]));
  const gold = () => earned() && secrets() === SECRET.length;
  const mine = () => P.find((p) => p.name === S.agent && p.agent && p.agent.source === 'reported');

  // ── the button in the bar ──────────────────────────────────────
  const btn = document.createElement('button');
  btn.className = 'btn';
  btn.id = 'questBtn';
  btn.dataset.hint = 'A first day at the office, and everything else there is to try.';
  $('#tools').insertBefore(btn, $('#teamBtn'));

  // ── the cat leads ──────────────────────────────────────────────
  const home = CAT.path;
  let mark = null,
    lead = null,
    meetWho = null;
  function leadTo(x, y) {
    const pts = bfs(nearNode(CAT.x, CAT.y), nearNode(x, y)).map((n) => NODE[n]);
    CAT.path = [[CAT.x, CAT.y], ...pts, [x, y, 1e9]];
    CAT.i = 0;
    CAT.wait = 0;
    // a guide does not stroll: the visitor is waiting
    CAT.pace = 48;
    lead = [x, y];
  }
  function leadOff() {
    if (!lead) return;
    lead = null;
    CAT.pace = 0;
    // back on patrol from the nearest point of the round
    let best = 0;
    home.forEach((p, i) => {
      if (
        Math.hypot(p[0] - CAT.x, p[1] - CAT.y) <
        Math.hypot(home[best][0] - CAT.x, home[best][1] - CAT.y)
      )
        best = i;
    });
    CAT.path = home;
    CAT.i = (best + home.length - 1) % home.length;
    CAT.wait = 0;
  }
  const laneY = (p) => (p.y < 150 ? 84 : 188);
  // where the cat waits for each step of the main quest
  function place(id) {
    if (id === 'meet') {
      // the nearest one at work, and the same one for as long as they stay at it
      const ok = (q) => q.seat && q.st === 'w' && !q.gone;
      if (!meetWho || !ok(meetWho))
        meetWho = P.filter(ok).sort(
          (a, b) => Math.hypot(a.x - CAT.x, a.y - CAT.y) - Math.hypot(b.x - CAT.x, b.y - CAT.y)
        )[0];
      const p = meetWho;
      return p ? [p.x + 12, laneY(p), p] : null;
    }
    if (id === 'hire' || id === 'door') return [LIFT[0] - 18, 84];
    if (id === 'done' || id === 'rest') {
      const p = mine();
      return p && p.seat ? [p.x + 12, laneY(p), p] : [LIFT[0] - 18, 84];
    }
    if (id === 'play') return [70, 188];
    return null;
  }
  function fly(x, y) {
    cam.touched = true;
    cam.frame(x, y - 10, 300, 170, true);
  }
  // light up where a quest happens: a button of the bar, a spot in the office, or the cat
  function show(where, secs = 9) {
    app.querySelectorAll('.qpulse').forEach((b) => b.classList.remove('qpulse'));
    mark = null;
    if (!where) return;
    if (typeof where === 'string' && where !== 'cat') {
      const b = $(where);
      if (!b) return;
      b.classList.add('qpulse');
      b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      setTimeout(() => b.classList.remove('qpulse'), secs * 1000);
      return;
    }
    mark = { where, until: performance.now() + secs * 1000 };
    const [x, y] = where === 'cat' ? [CAT.x, CAT.y] : where;
    fly(x, y);
  }
  office.glow.push((T) => {
    const bob = ((T * 3) | 0) % 2;
    const arrow = (x, y) => {
      px(x - 4, y - 9 - bob, 9, 5, INK);
      px(x - 2, y - 5 - bob, 5, 3, INK);
      px(x - 1, y - 3 - bob, 3, 2, INK);
      px(x - 3, y - 8 - bob, 7, 3, '#ffd23f');
      px(x - 1, y - 5 - bob, 3, 2, '#ffd23f');
      px(x, y - 3 - bob, 1, 1, '#ffd23f');
    };
    if (mark) {
      if (performance.now() > mark.until) mark = null;
      else if (mark.where === 'cat') arrow(Math.round(CAT.x), Math.round(CAT.y) - 14);
      else arrow(mark.where[0], mark.where[1] - 8);
    }
    // the cat has something to say
    if (lead && !track.hidden)
      arrow(Math.round(CAT.x) + (CAT.flip ? -3 : 3), Math.round(CAT.y) - 15 - hatLift(CAT.wear));
    // the first minute of a first visit: everything that opens something twinkles
    if (fresh && T < 70 && !shell.isTv()) {
      const spots = GAMES.map((m) => [m.x, m.y - 2]).concat(DOORS.map((d) => [d.x, d.y]));
      spots.forEach((s, i) => {
        const k = ((T * 2.2 + i * 0.37) % 2.4) | 0;
        if (k) return;
        px(s[0], s[1] - 2, 1, 5, '#fff');
        px(s[0] - 2, s[1], 5, 1, '#fff');
        px(s[0], s[1], 1, 1, '#ffd23f');
      });
    }
  });

  // ── the tracker: the cat's line and the one thing to press ─────
  const track = document.createElement('aside');
  track.className = 'qtrack panel ui';
  track.hidden = true;
  app.insertBefore(track, $('.bar'));
  let hiring = false,
    dayCard = false;
  function drawTrack() {
    const i = step();
    btn.innerHTML = 'Quests <i>' + count() + '/' + ALL + '</i>';
    if (dayCard) return;
    if (S.mode !== 'quest' || i < 0) {
      track.hidden = true;
      leadOff();
      return;
    }
    const q = MAIN[i],
      id = q[0],
      n = S.agent || 'your agent';
    const act =
      id === 'hire'
        ? hiring
          ? ''
          : '<input id="qName" value="' +
            esc(S.agent || 'Rookie') +
            '" maxlength="14" aria-label="Name your agent" /><button class="btn go" data-a="hire">HIRE</button>'
        : id === 'done'
          ? '<button class="btn go" data-s="done">Task done!</button>'
          : id === 'rest'
            ? '<button class="btn go" data-s="idle">Coffee break</button>'
            : id === 'play'
              ? '<button class="btn go" data-a="where">Show me the games</button>'
              : id === 'door'
                ? '<button class="btn go" data-a="where">Open the door</button>'
                : '<button class="btn" data-a="where">Show me</button>';
    track.innerHTML =
      '<div class="qtop"><h2>FIRST DAY ' +
      (i + 1) +
      '/' +
      MAIN.length +
      '</h2><span class="qpips">' +
      MAIN.map((m) => '<i class="' + (has(m[0]) ? 'on' : '') + '"></i>').join('') +
      '</span><button class="pclose" data-a="quit" aria-label="Stop the quest">&times;</button></div>' +
      '<p class="qsay"><b>THE CAT · ' +
      esc(q[1].toUpperCase()) +
      '</b><span class="qlong">' +
      esc(hiring && id === 'hire' ? n + ' is on the way up in the lift.' : q[2].replace('{n}', n)) +
      '</span><span class="qshort">' +
      esc(hiring && id === 'hire' ? n + ' is coming up.' : q[3].replace('{n}', n)) +
      '</span></p><div class="qact">' +
      act +
      '</div>';
    track.hidden = false;
    const at = place(id);
    if (at && (!lead || lead[0] !== at[0] || lead[1] !== at[1])) leadTo(at[0], at[1]);
  }
  async function signal(state) {
    if (!S.agent) return;
    const ok = await net.report(S.agent, state).catch(() => false);
    if (ok) office.emit('did', 'signal', state, S.agent);
    else shell.toast('The office server refused the event.', true);
  }
  track.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const id = (MAIN[step()] || [])[0];
    if (b.dataset.a === 'quit') {
      dayCard = false;
      S.mode = 'free';
      save();
      drawTrack();
      shell.toast('The quests wait under Quests in the bar.');
    } else if (b.dataset.a === 'hire') {
      const name = cleanName($('#qName').value) || 'Rookie';
      S.agent = name;
      hiring = true;
      save();
      signal('working');
      fly(LIFT[0], 84);
      drawTrack();
    } else if (b.dataset.s) signal(b.dataset.s);
    else if (b.dataset.a === 'where') {
      // the last two steps are a press away, so the button makes it: the list of games with
      // their marks in the office, and the sheet behind the loud button
      if (id === 'play') {
        if ($('#gamesBtn').getAttribute('aria-pressed') !== 'true') $('#gamesBtn').click();
        show('#gamesBtn');
      } else if (id === 'door') shell.connect();
      else {
        const at = place(id);
        if (at) show(at[2] ? [at[2].x, at[2].y - 14] : [at[0], at[1]]);
      }
    }
  });

  // ── counting ───────────────────────────────────────────────────
  const loud = () => S.mode === 'quest' || S.heard;
  function tick(id) {
    if (has(id)) return;
    const q = MAIN.concat(SIDE).find((x) => x[0] === id);
    if (!q) return;
    const wasMain = step() >= 0;
    S.done[id] = Date.now();
    save();
    if (loud()) shell.toast('Quest done: ' + q[1] + ' · ' + count() + '/' + ALL);
    if (wasMain && step() < 0) dayDone();
    if (earned() && !S.prize) unlock();
    drawTrack();
    if (!veil.hidden) drawLog();
  }
  function dayDone() {
    shell.news(
      'Day one done. The handbook under Quests has ' + SIDE.length + ' more things to try.'
    );
    if (features.events) features.events.run('party');
    if (S.mode !== 'quest') return;
    track.innerHTML =
      '<div class="qtop"><h2>DAY ONE DONE</h2><button class="pclose" data-a="quit" aria-label="Close">&times;</button></div>' +
      '<p class="qsay"><b>THE CAT</b>That is the office. There are ' +
      (ALL - count()) +
      ' more things to try, and a prize for doing them all.</p><div class="qact"><button class="btn go" data-a="log">Open the handbook</button></div>';
    S.mode = 'free';
    S.heard = true;
    save();
    leadOff();
    dayCard = true;
    setTimeout(() => {
      if (!dayCard) return;
      dayCard = false;
      track.hidden = true;
    }, 30000);
  }
  track.addEventListener('click', (e) => {
    if (e.target.dataset.a !== 'log') return;
    dayCard = false;
    track.hidden = true;
    openLog();
  });

  office.on('pick', (a) => {
    if (a === CAT) tick('cat');
    else if (a && !a.kind) tick('meet');
  });
  office.on('tv', (on) => on && tick('tv'));
  office.on('game', (m, n, rec) => rec && tick('record'));
  office.on('event', (type, p) => {
    if ((type !== 'join' && type !== 'arrive') || !p.agent || p.agent.source !== 'reported') return;
    // an agent hired from the Connect sheet counts as the visitor's own, too
    if (!S.agent) S.agent = p.name;
    if (p.name !== S.agent) return;
    save();
    // out of the lift is not hired yet: the step is done when the agent sits down
    if (type === 'arrive') {
      if (S.mode === 'quest' && !has('hire')) {
        hiring = true;
        drawTrack();
      }
      return;
    }
    hiring = false;
    tick('hire');
    drawTrack();
    if (S.mode === 'quest') fly(p.x, p.y);
  });
  office.on('did', (what, a, b) => {
    if (what === 'signal') {
      if (!S.agent) S.agent = b;
      if (b !== S.agent) return;
      if (a === 'done' && has('hire')) tick('done');
      if (a === 'idle' && has('hire')) tick('rest');
    } else if (what === 'scene') SCENE[a] && tick(SCENE[a]);
    else if (what === 'view') VIEW[a] && tick(VIEW[a]);
    else if (what === 'play') {
      tick('play');
      if (!S.games.includes(a)) {
        S.games.push(a);
        save();
      }
      if (S.games.length >= 5) tick('games5');
    } else if (what === 'door') tick('door');
    else tick(what);
  });
  office.on('badge', (id) => {
    if (loud()) shell.toast('Secret found: ' + BADGE[id][0] + ' · ' + count() + '/' + ALL);
    shell.news('Secret found: ' + BADGE[id][0] + '. ' + BADGE[id][1] + '.');
    drawTrack();
    if (!veil.hidden) drawLog();
  });

  // ── the prize ──────────────────────────────────────────────────
  // the button the lift did not have: lit beside its doors once the roof is open
  office.glow.push((T) => {
    if (!S.prize) return;
    const x = LIFT[0] + 22,
      on = ((T * 1.5) | 0) % 4 !== 0;
    // low on the frame, where the bar does not cover it
    px(x - 1, 33, 7, 9, INK);
    px(x, 34, 5, 7, on ? (gold() ? '#ffd23f' : '#ffb347') : '#8a5a1e');
    text(office.g, 'R', x + 1, 35, INK);
    if (on) {
      px(x - 3, 37, 1, 1, '#ffd23f');
      px(x + 7, 37, 1, 1, '#ffd23f');
      px(x + 2, 31, 1, 1, '#ffd23f');
    }
  });
  office.on('planes', () => {
    if (features.games)
      features.games.open({ name: 'Paper planes', room: 'Roof', n: 19, x: LIFT[0], y: 40 });
  });
  function unlock() {
    S.prize = true;
    save();
    shell.toast('The lift goes one floor higher now');
    shell.news('All quests done. The lift has a new button: R.');
    office.emit('prize', gold());
  }

  // ── the log ────────────────────────────────────────────────────
  const veil = document.createElement('div');
  veil.className = 'veil qveil';
  veil.hidden = true;
  app.appendChild(veil);
  function drawLog() {
    const i = step();
    const card = (q, ok, cls, hint) =>
      '<li class="' +
      (ok ? 'ok' : cls || '') +
      '"' +
      (ok || !hint ? '' : ' data-q="' + q[0] + '" role="button" tabindex="0"') +
      '><b>' +
      esc(q[1]) +
      '</b><small>' +
      esc(q[2]) +
      '</small></li>';
    const inviteOn = veil.dataset.invite === '1';
    veil.innerHTML =
      '<div class="sheet panel qlog" role="dialog" aria-label="Quests"><div class="row between"><h2>QUESTS ' +
      count() +
      '/' +
      ALL +
      '</h2><button class="btn" data-a="shut">Close</button></div>' +
      '<h3><span>MAIN QUEST · YOUR FIRST DAY</span><span>' +
      MAIN.filter((q) => has(q[0])).length +
      '/' +
      MAIN.length +
      '</span></h3><ol>' +
      MAIN.map((q, k) =>
        card([q[0], q[1], 'step ' + (k + 1)], has(q[0]), k === i ? 'now' : '', false)
      ).join('') +
      '</ol>' +
      (i >= 0 && S.mode !== 'quest'
        ? '<div class="row"><button class="btn go" data-a="start">' +
          (i ? 'Go on with the first day' : 'Start the first day') +
          '</button></div>'
        : '') +
      '<h3><span>HANDBOOK · THINGS TO TRY</span><span>' +
      SIDE.filter((q) => has(q[0])).length +
      '/' +
      SIDE.length +
      '</span></h3><ol>' +
      SIDE.map((q) => card(q, has(q[0]), '', true)).join('') +
      '</ol>' +
      (inviteOn
        ? '<div class="qinvite"><input id="qLink" readonly aria-label="Invite link" value="' +
          esc(link()) +
          '" /><button class="btn go" data-a="copy">Copy</button></div>'
        : '') +
      '<h3><span>SECRETS · NOTHING POINTS AT THESE</span><span>' +
      secrets() +
      '/' +
      SECRET.length +
      '</span></h3><ol>' +
      SECRET.map((id) =>
        stats.has(id)
          ? card([id, BADGE[id][0], BADGE[id][1]], true)
          : '<li class="hid"><b>???</b><small>not found yet</small></li>'
      ).join('') +
      '</ol><div class="qprize' +
      (S.prize ? ' open' : '') +
      '"><div>' +
      (S.prize
        ? 'THE LIFT GOES ONE FLOOR HIGHER<span>' +
          (gold()
            ? 'Every secret found too: the roof is gold tonight.'
            : 'Find every secret and the roof turns gold.') +
          '</span>'
        : 'PRIZE FOR THE MAIN QUEST AND THE HANDBOOK: ???<span>' +
          MAIN.concat(SIDE).filter((q) => !has(q[0])).length +
          ' to go. Tap a card to see where it is.</span>') +
      '</div>' +
      (S.prize ? '<button class="btn go" data-a="roof">Press R</button>' : '') +
      '</div><div class="row qfoot"><button class="btn" data-a="sign">Welcome sign</button><button class="btn" data-a="reset">Start over</button></div></div>';
  }
  const link = () =>
    location.origin + location.pathname + '?hi=' + encodeURIComponent(S.agent || 'Rookie');
  function openLog() {
    S.heard = true;
    save();
    veil.dataset.invite = '';
    drawLog();
    veil.hidden = false;
    office.emit('panel', 'quests');
  }
  const shut = () => {
    veil.hidden = true;
  };
  btn.onclick = openLog;
  office.on('tv', (on) => on && shut());
  document.addEventListener('keydown', (e) => e.key === 'Escape' && !veil.hidden && shut());
  function logClick(e) {
    const t = e.target;
    const a = t.dataset && t.dataset.a;
    if (t === veil || a === 'shut') return shut();
    if (a === 'start') {
      S.mode = 'quest';
      save();
      shut();
      return drawTrack();
    }
    if (a === 'sign') {
      shut();
      return sign(true);
    }
    if (a === 'roof') {
      shut();
      return office.emit('roof');
    }
    if (a === 'reset') {
      if (t.dataset.sure !== '1') {
        t.dataset.sure = '1';
        t.textContent = 'Sure? Press again';
        return;
      }
      S.done = {};
      S.games = [];
      S.prize = false;
      S.mode = 'free';
      save();
      office.emit('prize', null);
      drawTrack();
      return drawLog();
    }
    if (a === 'copy') {
      const el = $('#qLink');
      const ok = () => {
        t.textContent = 'Copied';
        tick('invite');
      };
      const manual = () => {
        el.select();
        try {
          if (document.execCommand('copy')) return ok();
        } catch {
          // fall through to the manual way
        }
        t.textContent = 'Select and copy';
        tick('invite');
      };
      try {
        navigator.clipboard.writeText(el.value).then(ok, manual);
      } catch {
        manual();
      }
      return;
    }
    const li = t.closest('li[data-q]');
    if (!li) return;
    const q = SIDE.find((x) => x[0] === li.dataset.q);
    if (q[0] === 'invite') {
      veil.dataset.invite = '1';
      drawLog();
      return $('#qLink').select();
    }
    shut();
    if (q[0] === 'follow') {
      const p = P.find((x) => !x.gone);
      if (p) {
        shell.pick(p, true);
        show('#fl');
      }
    } else show(q[3]);
    shell.toast(q[1] + ': ' + q[2].charAt(0).toLowerCase() + q[2].slice(1));
  }
  veil.addEventListener('click', logClick);
  veil.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('li[data-q]')) {
      e.preventDefault();
      logClick(e);
    }
  });

  // ── the sign at the door ───────────────────────────────────────
  const door0 = document.createElement('div');
  door0.className = 'qdoor ui';
  door0.hidden = true;
  app.appendChild(door0);
  function sign(again) {
    door0.innerHTML =
      '<div class="qsign panel" role="dialog" aria-label="Welcome"><em>WELCOME</em>' +
      (guest && !again
        ? '<p class="qfrom">' + esc(guest) + ' works here and asked you in.</p>'
        : '') +
      '<h2>EVERY PERSON HERE IS AN AI AGENT AT WORK</h2>' +
      '<p>They sit down and type while they work, and wander off for coffee when they rest.' +
      (net.mode === 'live' ? '' : ' The ones in this demo are made up.') +
      '</p><div class="qlegend"><span><i class="dot w"></i>working</span><span><i class="dot t"></i>thinking</span><span><i class="dot"></i>on a break</span></div>' +
      '<div class="qways">' +
      '<button class="btn go" data-w="quest"><b>START YOUR FIRST DAY</b><span>A two-minute quest. The cat shows you round and you hire an agent of your own.</span></button>' +
      '<button class="btn" data-w="free"><b>JUST LOOK AROUND</b><span>No tasks. Tap people and things to see what they do.</span></button>' +
      '<button class="btn" data-w="mine"><b>I HAVE AGENTS</b><span>See how to seat your real agents at these desks.</span></button>' +
      '</div></div>';
    door0.hidden = false;
  }
  door0.addEventListener('click', (e) => {
    const b = e.target.closest('[data-w]');
    // a tap past the sign is a wish to look around
    const w = b ? b.dataset.w : e.target === door0 ? 'free' : '';
    if (!w) return;
    door0.hidden = true;
    S.mode = w === 'quest' ? 'quest' : 'free';
    if (w === 'quest') S.heard = true;
    save();
    drawTrack();
    if (w === 'mine') shell.connect();
    if (w === 'free') shell.toast('Tap anyone to meet them. The quests wait under Quests.');
  });
  office.on('tv', (on) => on && (door0.hidden = true));
  office.on('net', (what) => {
    // the demo greets a first-time visitor; an office with a real server behind it does not
    if (what !== 'sim') return;
    if (fresh) setTimeout(() => S.mode === null && !shell.isTv() && sign(), 2900);
    // a friend's agent is already here when you come by the link
    if (guest) setTimeout(() => net.report(guest, 'working').catch(() => false), 1500);
  });

  // an agent hired on an earlier visit comes back to work
  office.on('net', (what) => {
    if (what === 'sim' && S.agent && has('hire'))
      setTimeout(() => net.report(S.agent, 'working').catch(() => false), 2200);
  });
  if (S.prize) setTimeout(() => office.emit('prize', gold()), 0);
  drawTrack();

  return {
    open: openLog,
    sign: () => sign(true),
    state: () => ({ ...S, count: count(), all: ALL, step: step(), earned: earned(), gold: gold() }),
    // for the checks: finish everything but the secrets
    finish() {
      MAIN.concat(SIDE).forEach((q) => tick(q[0]));
    },
    agent: mine,
    stickers: () => SIDE.filter((q) => has(q[0])).length,
  };
}
