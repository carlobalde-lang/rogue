// Verifies mid-run events, champions, the two new weapons and characters:
// every event starts and resolves, champions pay out, the gilded shade can
// escape, events pause while the Sovereign is up, and Starfall / Shadow
// Knives deal damage. Run: node tools/verify-run-events.cjs
const path = require('path');
const assert = require('assert');
const { chromium, launchOptions } = require('./playwright.cjs');
const root = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch(launchOptions());
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + (root.startsWith('/') ? '' : '/') + root.replace(/\\/g, '/') + '/index.html');
  await page.click('#start-btn');
  await page.waitForFunction(() => game && game.running);

  const r = await page.evaluate(() => {
    let seed = 7; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    Sound.stopMusic(); Sound.play = () => {}; setAutoLevelUp(true);
    const p = game.player;
    const step = ms => { for (let t = 0; t < ms; t += 1000 / 60) { game.running = true; game.paused = false; p.hp = p.maxHp; update(1000 / 60); } };
    const out = {};

    // Schedule: nothing before 3:00, an event right after.
    step(1000);
    out.beforeFirst = !(game.runEvents && game.runEvents.active);
    game.time = RUN_EVENT_FIRST_MS - 10; step(200);
    out.firstStarted = !!game.runEvents.active;
    game.runEvents.active = null;

    // Each event starts with its refs and ends on its own.
    out.events = {};
    for (const id of Object.keys(RUN_EVENT_INFO)) {
      game.enemies = []; game.runEvents.active = null;
      startRunEvent(id);
      const ev = game.runEvents.active;
      const refs = ev.refs.length;
      // Kill every event enemy (champions, ring, shade) to resolve it.
      for (const e of ev.refs.slice()) if (!e.dead) damageEnemy(e, 1e9);
      step(Math.max(ev.ms, 0) + 500);
      out.events[id] = { refs, ended: !game.runEvents.active, outcome: game.runEvents.log[game.runEvents.log.length - 1].outcome };
    }

    // Gilded shade escapes when left alone.
    game.enemies = []; game.runEvents.active = null;
    startRunEvent('gilded');
    const shade = game.runEvents.active.refs[0];
    shade.hp = shade.maxHp = 1e9;
    step(RUN_EVENT_INFO.gilded.ms + 300);
    out.shadeEscaped = game.runEvents.log[game.runEvents.log.length - 1].outcome === 'escaped' && game.enemies.indexOf(shade) === -1;

    // Champion kill pays shards and XP.
    game.enemies = []; game.runEvents.active = null;
    const xpBefore = p.xp + p.level * 1e6;
    startRunEvent('juggernaut');
    const champ = game.runEvents.active.refs[0];
    out.championTouchCapped = champ.damage <= Math.max(14, p.maxHp * 0.18);
    damageEnemy(champ, 1e9);
    out.championPaid = game.pickups.some(k => k.type === 'essence') && (p.xp + p.level * 1e6) > xpBefore;

    // Sovereign up: no new events.
    game.enemies = []; game.runEvents.active = null;
    game.runGoal = { bossSpawned: true, bossRef: null, won: false, summonT: 1e9 };
    game.runEvents.nextT = 0; step(300);
    out.blockedBySovereign = !game.runEvents.active;
    game.runGoal = null;

    // New weapons deal damage.
    out.weapons = {};
    for (const id of ['starfall', 'shadowKnives']) {
      game.enemies = []; game.projectiles = []; game.meteors = [];
      game.runEvents.nextT = 1e12;
      p.weapons = [{ id, level: 4, lastFired: 0 }];
      p.facingAngle = 0;
      for (let i = 0; i < 6; i++) {
        spawnEnemy('brute');
        const e = game.enemies[game.enemies.length - 1];
        e.x = p.x + 120 + i * 8; e.y = p.y + (i - 3) * 6; e.speed = 0; e.hp = e.maxHp = 1e6;
      }
      step(3500);
      out.weapons[id] = game.enemies.reduce((s, e) => s + (e.maxHp - e.hp), 0);
    }

    // New characters and hub gating.
    out.chars = META_CHARS.filter(c => c.id === 'vesper' || c.id === 'selene').map(c => c.startWeapon);
    out.hubGated = HUB_UNLOCK_WEAPONS.has('starfall') && HUB_UNLOCK_WEAPONS.has('shadowKnives');
    return out;
  });

  assert.ok(r.beforeFirst, 'no event before 3:00');
  assert.ok(r.firstStarted, 'first event starts at 3:00');
  for (const [id, e] of Object.entries(r.events)) assert.ok(e.ended, id + ' ended');
  assert.ok(r.events.eclipse.refs > 10 && r.events.eclipse.outcome === 'cleared', 'eclipse ring');
  assert.equal(r.events.twinwraith.refs, 2);
  for (const id of ['juggernaut', 'hexmother', 'twinwraith']) assert.equal(r.events[id].outcome, 'slain', id);
  assert.ok(r.shadeEscaped, 'gilded shade escapes');
  assert.ok(r.championTouchCapped && r.championPaid, 'champion reward');
  assert.ok(r.blockedBySovereign, 'no events during the Sovereign');
  assert.ok(r.weapons.starfall > 0 && r.weapons.shadowKnives > 0, 'new weapons deal damage');
  assert.deepEqual(r.chars, ['starfall', 'shadowKnives']);
  assert.ok(r.hubGated);
  assert.deepEqual(errors, []);
  console.log('verify-run-events OK ' + JSON.stringify({ events: r.events, weapons: r.weapons }));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
