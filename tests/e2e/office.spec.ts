import { test, expect, type Page } from '@playwright/test';

// The office on simulated agents, so the test does not depend on what runs on this machine.
// A first visit is met by the sign at the door; the tests that are not about it come as a
// visitor who has already chosen to look around.
async function open(page: Page, firstVisit = false) {
  const errors: string[] = [];
  if (!firstVisit)
    await page.addInitScript(() => {
      if (!localStorage.getItem('agent_office_quests'))
        localStorage.setItem(
          'agent_office_quests',
          JSON.stringify({ mode: 'free', done: {}, games: [], agent: '' })
        );
    });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/?sim&debug');
  await page.waitForFunction(() => (window as any).__office?.office.P.length > 0);
  return errors;
}
const office = (page: Page, fn: string) =>
  page.evaluate(`(() => { const o = window.__office; return ${fn}; })()`);

test('the office opens with people at desks and on a break', async ({ page }) => {
  const errors = await open(page);
  const s: any = await office(
    page,
    '({ n: o.office.P.length, seated: o.office.P.filter((p) => p.seat).length, mode: o.net.mode })'
  );
  expect(s.n).toBeGreaterThan(5);
  expect(s.seated).toBeGreaterThan(0);
  expect(s.seated).toBeLessThan(s.n);
  await expect(page.locator('#count')).toContainText('working');
  await expect(page.locator('#modeTag')).toBeVisible();
  await expect(page.locator('.brand .what')).toContainText('AI agent');
  // every button of the bar says what it does
  await page.hover('#simsBtn');
  await expect(page.locator('#hint')).toHaveText('Send anyone on a break wherever you like.');
  expect(await page.locator('#tools .btn:not([data-hint])').count()).toBe(0);
  await expect(page.locator('.sheet .made a')).toHaveAttribute('href', 'https://btwstudio.dev');
  // the canvas is painted, not blank
  const colours = await page.evaluate(() => {
    const d = (window as any).__office.office.base
      .getContext('2d')
      .getImageData(0, 0, 640, 360).data;
    const seen = new Set<number>();
    for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    return seen.size;
  });
  expect(colours).toBeGreaterThan(40);
  expect(errors).toEqual([]);
});

test('team list, agent card and TV mode', async ({ page }) => {
  const errors = await open(page);
  await page.click('#teamBtn');
  await page.locator('#list .who').first().click();
  await expect(page.locator('#card h3')).not.toBeEmpty();
  // the card says first what the person is
  await expect(page.locator('#cardKind')).toContainText('AI agent');
  await page.click('#cx');
  await expect(page.locator('#card')).toBeHidden();
  await page.click('#tvBtn');
  await expect(page.locator('#tvcap')).toBeVisible();
  await expect(page.locator('.bar')).toHaveCSS('opacity', '0');
  await page.keyboard.press('Escape');
  await expect(page.locator('#tvcap')).toBeHidden();
  expect(errors).toEqual([]);
});

test('a panel closes by its own button and by Escape, and one is open at a time', async ({
  page,
}) => {
  const errors = await open(page);
  const panels: [string, string][] = [
    ['#teamBtn', '#roster'],
    ['#gamesBtn', '.gamelist'],
    ['#simsBtn', '.simsbar'],
    ['#eventsBtn', '.evlist'],
  ];
  for (const [btn, sel] of panels) {
    await page.click(btn);
    await expect(page.locator(sel)).toBeVisible();
    await page.click(sel + ' .pclose');
    await expect(page.locator(sel)).toBeHidden();
    await page.click(btn);
    await page.keyboard.press('Escape');
    await expect(page.locator(sel)).toBeHidden();
  }
  await page.click('#gamesBtn');
  await page.click('#eventsBtn');
  await expect(page.locator('.gamelist')).toBeHidden();
  await expect(page.locator('.evlist')).toBeVisible();
  // the loud button is on screen on a phone too, not at the far end of a scrolling row
  await page.setViewportSize({ width: 390, height: 780 });
  await expect(page.locator('#connectBtn')).toBeInViewport();
  expect(errors).toEqual([]);
});

test('a game opens in the cabinet, plays and keeps its score', async ({ page }) => {
  const errors = await open(page);
  await page.click('#gamesBtn');
  await expect(page.locator('.gamelist .gm')).toHaveCount(18);
  await page.locator('.gamelist .gm', { hasText: 'Snake' }).click();
  await expect(page.locator('#cabT')).toHaveText('SNAKE');
  // the start screen says how to play, in three lines, and what to press
  await expect(page.locator('#slate li')).toHaveCount(3);
  await expect(page.locator('#slate li').first()).toHaveText('Eat the bugs to grow.');
  await expect(page.locator('#slate kbd')).toHaveText(['ARROWS']);
  await page.click('#go');
  // straight into the wall
  await expect(page.locator('#slate')).toContainText('GAME OVER', { timeout: 15000 });
  const stored = await page.evaluate(() => localStorage.getItem('agent_office_scores'));
  expect(JSON.parse(stored!).Snake).toHaveLength(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.cabveil')).toBeHidden();
  expect(errors).toEqual([]);
});

test('an agent reported from outside walks in and sits down', async ({ page }) => {
  const errors = await open(page);
  await page.click('#connectBtn');
  // the demo has no agents of its own, so the sheet opens on the way that needs none
  await expect(page.locator('.whotab[aria-selected="true"]')).toHaveText('No agents yet');
  await page.click('.whotab[data-role="cc"]');
  await expect(page.locator('#c1')).toBeVisible();
  await expect(page.locator('#tryName')).toBeHidden();
  await page.click('.whotab[data-role="none"]');
  await page.fill('#tryName', 'smoke-bot');
  await page.click('.st[data-s="working"]');
  await expect(page.locator('#tryMsg')).toContainText('smoke-bot');
  await page.click('#shX');
  await page.waitForFunction(
    () => (window as any).__office.office.P.some((p: any) => p.name === 'smoke-bot' && p.seat),
    null,
    { timeout: 30000 }
  );
  // a line over its head says in plain words what just happened to it
  await office(page, "o.net.report('smoke-bot', 'done')");
  await page.waitForFunction(() =>
    (window as any).__office.captions
      .state()
      .some((c: any) => c.name === 'smoke-bot' && c.text === 'Task done!')
  );
  await expect(page.locator('.cap', { hasText: 'Task done!' }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  const errors = await open(page);
  const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  expect(over).toBe(false);
  // no button of the bar is off the edge
  const off = await page.evaluate(
    () =>
      [...document.querySelectorAll('#tools .btn')].filter((b) => {
        const r = b.getBoundingClientRect();
        return r.left < 0 || r.right > innerWidth;
      }).length
  );
  expect(off).toBe(0);
  await expect(page.locator('#draghint')).toBeVisible();
  await page.click('#gamesBtn');
  await page.locator('.gamelist .gm', { hasText: 'Reaction test' }).click();
  const box = await page.locator('.cab').boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(391);
  expect(box!.y + box!.height).toBeLessThanOrEqual(781);
  expect(errors).toEqual([]);
});

test('the sign at the door offers three ways, and the quest counts what a visitor does', async ({
  page,
}) => {
  const errors = await open(page, true);
  await expect(page.locator('.qsign')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.qways .btn')).toHaveCount(3);
  await page.click('.qways [data-w="quest"]');
  await expect(page.locator('.qtrack h2')).toHaveText('FIRST DAY 1/6');
  // the cat leaves its round to show the way
  expect(await office(page, 'o.office.CAT.path.length')).not.toBe(10);
  // a tap on somebody at a desk is the first step
  const at: any = await office(
    page,
    '(() => { const p = o.office.P.find((q) => q.seat && !q.gone), s = o.office.cam.toScreen(p.x, p.y - 8), r = document.querySelector("#cv").getBoundingClientRect(); return [r.left + s[0], r.top + s[1]]; })()'
  );
  await page.mouse.click(at[0], at[1]);
  await expect(page.locator('.qtrack h2')).toHaveText('FIRST DAY 2/6');
  await page.click('#cx');
  await page.fill('#qName', 'quest-bot');
  await page.click('.qtrack [data-a="hire"]');
  // hired when it has sat down, not when it steps out of the lift
  await expect(page.locator('.qtrack h2')).toHaveText('FIRST DAY 3/6', { timeout: 30000 });
  await page.click('#questBtn');
  await expect(page.locator('.qlog li')).toHaveCount(29);
  await expect(page.locator('.qlog li.ok')).not.toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.qveil')).toBeHidden();
  // the quest can be put away, and the choice is remembered
  await page.click('.qtrack [data-a="quit"]');
  await expect(page.locator('.qtrack')).toBeHidden();
  await page.reload();
  await page.waitForFunction(() => (window as any).__office?.office.P.length > 0);
  await page.waitForTimeout(4000);
  await expect(page.locator('.qsign')).toBeHidden();
  expect(errors).toEqual([]);
});

test('every quest done adds a floor to the lift, with a game that is on no list', async ({
  page,
}) => {
  const errors = await open(page);
  expect(await office(page, 'o.office.DOORS.some((d) => d.id === "roof")')).toBe(false);
  await page.evaluate(() => (window as any).__office.quests.finish());
  expect(await office(page, 'o.office.DOORS.some((d) => d.id === "roof")')).toBe(true);
  await page.click('#questBtn');
  await page.click('.qlog [data-a="roof"]');
  await expect(page.locator('.bx-roof')).toBeVisible({ timeout: 10000 });
  // the view opens like an iris from the lift: the table is in reach once it is fully open
  await page.waitForTimeout(900);
  const at: any = await office(
    page,
    '(() => { const c = document.querySelector(".bx-roof").getBoundingClientRect(), h = o.bonus.state().roofHot, s = Math.min(c.width / 320, c.height / 180); return [c.left + (c.width - 320 * s) / 2 + h[0] * 320 * s, c.top + (c.height - 180 * s) / 2 + h[1] * 180 * s]; })()'
  );
  await page.mouse.click(at[0], at[1]);
  await expect(page.locator('#cabT')).toHaveText('PAPER PLANES');
  await expect(page.locator('#cabR')).toContainText('19/18');
  // the list downstairs still has eighteen, and this one is not among them
  expect(await office(page, 'o.office.GAMES.map((g) => g.name)')).not.toContain('Paper planes');
  expect(await office(page, 'o.office.GAMES.length')).toBe(18);
  await page.click('#go');
  await page.waitForFunction(() => !!(window as any).__office.games.peek());
  // Escape closes the game and leaves the roof, a second one leaves the roof
  await page.keyboard.press('Escape');
  await expect(page.locator('.cabveil')).toBeHidden();
  await expect(page.locator('.bx-roof')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.bx-roof')).toBeHidden();
  expect(errors).toEqual([]);
});

test('a fire drill takes everyone, whoever was walking to a desk or asleep included', async ({
  page,
}) => {
  // out and back takes about half a minute by itself
  test.setTimeout(120000);
  const errors = await open(page);
  // night: somebody is asleep on the sofa, and people are on their way to desks all the time
  await page.evaluate(() => (window as any).__office.office.setHour(2));
  await page.waitForTimeout(6000);
  const all = await office(page, 'o.office.P.length');
  expect(await office(page, 'o.events.run("drill")')).not.toBe(false);
  await page.waitForFunction(() => (window as any).__office.events.phase() === 'empty', null, {
    timeout: 40000,
  });
  expect(await office(page, 'o.office.P.filter((p) => !p.gone).map((p) => p.name)')).toEqual([]);
  expect(await office(page, 'o.office.P.length')).toBe(all);
  // and they all come back by the lift
  await page.waitForFunction(() => !(window as any).__office.events.busy(), null, {
    timeout: 60000,
  });
  expect(await office(page, 'o.office.P.filter((p) => p.gone || p.hold).length')).toBe(0);
  expect(errors).toEqual([]);
});
