// End-to-end: plays full games through the real UI (dist/index.html) with a random clicking bot.
// Usage: node build.js && node test/e2e.js [games] [screenshotDir]
const { chromium, devices } = require('playwright');
const path = require('path');
const GAMES = +process.argv[2] || 6;
const SHOTS = process.argv[3] || null;

const SETUPS = [
  { players: 8, roles: { werwolf: 2, raecher: 2, hexe: 1, seher: 1, jaeger: 1 } },
  { players: 10, roles: { werwolf: 2, amor: 1, doktor: 2, jaeger: 2, hexe: 1, prinz: 1 } },
  { players: 12, random: 'balanced' },
  { players: 9, random: 'chaos' },
  { players: 7, roles: { werwolf: 1, wolfsjunges: 1, verfluchter: 1, magd: 1, suendenbock: 1, gerber: 1 } },
  { players: 11, roles: { werwolf: 1, grosserwolf: 1, urwolf: 1, schwestern: 2, ritter: 1, baerenfuehrer: 1, fuchs: 1, pyromane: 1 } },
];

(async () => {
  const browser = await chromium.launch();
  let failures = 0;
  for (let g = 0; g < GAMES; g++) {
    const setup = SETUPS[g % SETUPS.length];
    const ctx = await browser.newContext({ ...devices['iPhone 13'] });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_/.test(m.text())) errors.push(m.text()); });
    page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
    await page.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await page.goto('file://' + path.resolve(__dirname, '../dist/index.html'));
    await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await page.reload();
    // turn off narration/sound side effects are harmless in headless; keep defaults.
    await page.click('[data-act=newGame]');
    for (let i = 0; i < setup.players; i++) {
      await page.click('[data-act=addPlayer]');
      await page.fill('#pname', 'P' + (i + 1));
      await page.click('[data-act=savePlayer]');
    }
    await page.click('[data-act=toRoles]');
    if (setup.random) {
      await page.click('[data-act=toggleRandom]');
      if (setup.random === 'chaos') await page.click('[data-act=mode][data-arg=chaos]');
    } else {
      // reset default werwolf count to 0 first
      while (await page.locator('[data-act=dec][data-arg=werwolf]:not([disabled])').count()) await page.click('[data-act=dec][data-arg=werwolf]');
      for (const [id, n] of Object.entries(setup.roles)) {
        const step = id === 'schwestern' ? 2 : id === 'brueder' ? 3 : 1;
        for (let k = 0; k < n; k += step) await page.click(`[data-act=inc][data-arg=${id}]`);
      }
    }
    await page.click('[data-act=startGame]');
    let steps = 0, over = false, kinds = {};
    while (steps < 3000) {
      const st = await page.evaluate(() => WW.UI.state.step && JSON.parse(JSON.stringify(WW.UI.state.step)));
      if (!st) { errors.push('no step'); break; }
      kinds[st.kind] = (kinds[st.kind] || 0) + 1;
      if (SHOTS && kinds[st.kind] <= 2) await page.screenshot({ path: `${SHOTS}/e2e-g${g}-${steps}-${st.kind}.png` });
      if (st.kind === 'gameOver') { over = st; break; }
      if (await page.locator('[data-act=ungate]').count()) { await page.click('[data-act=ungate]'); }
      if (st.kind === 'choose') {
        if (st.skipLabel && Math.random() < 0.15) { await page.click('[data-act=skip]'); }
        else if (st.players) {
          const ids = await page.$$eval('[data-act=pick]:not([disabled])', els => els.map(e => e.dataset.arg));
          const min = st.players.min == null ? 1 : st.players.min, max = st.players.max == null ? 1 : st.players.max;
          const n = Math.min(ids.length, min + Math.floor(Math.random() * (max - min + 1)));
          ids.sort(() => Math.random() - .5);
          for (const id of ids.slice(0, n)) await page.click(`[data-act=pick][data-arg="${id}"]`);
          if (await page.locator('[data-act=confirm]:not([disabled])').count()) await page.click('[data-act=confirm]');
          else await page.click('[data-act=skip]');
        } else {
          const ids = await page.$$eval('[data-act=pickBtn]:not([disabled])', els => els.map(e => e.dataset.arg));
          if (ids.length) { await page.click(`[data-act=pickBtn][data-arg="${ids[Math.floor(Math.random() * ids.length)]}"]`); await page.click('[data-act=confirm]'); }
          else await page.click('[data-act=skip]');
        }
      } else {
        await page.locator('.btn-primary[data-act=answer]').last().click();
      }
      const now = await page.evaluate(() => WW.UI.state.step && WW.UI.state.step.id);
      if (now === st.id) { errors.push('stuck at step ' + st.id + ' ' + st.kind + ' ' + st.title); break; }
      steps++;
    }
    const ok = over && errors.length === 0;
    if (!ok) failures++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} game ${g} (${setup.players} Spieler, ${setup.random || 'manuell'}): ${steps} Schritte, Sieger ${over && over.winnerTeam}`, errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
  await browser.close();
  console.log(failures ? failures + ' fehlgeschlagen' : 'alle bestanden');
  process.exit(failures ? 1 : 0);
})();
