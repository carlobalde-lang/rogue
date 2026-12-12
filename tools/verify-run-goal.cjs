// Verifies the run-structure changes: scaling caps, Revive gating, opening
// ramp, repeatable Guardians, the final boss / victory flow and focus-loss pause.
const path = require('path');
const { chromium, launchOptions } = require('./playwright.cjs');
const root = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch(launchOptions());
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + (root.startsWith('/') ? '' : '/') + root.replace(/\\/g, '/') + '/index.html');
  await page.click('#start-btn');
  await page.waitForFunction(() => game && game.running, { timeout: 60000 });
  const out = await page.evaluate(() => {
    const assert = (v, m) => { if (!v) throw new Error(m); };
    const g = game, p = g.player;
    Sound.play = () => {};
    g.dev.godMode = true;

    // --- Opening ramp
    g.time = 0; assert(Math.abs(openingRamp() - 0.30) < 1e-9, 'ramp should start at 0.30');
    g.time = 180000; assert(openingRamp() === 1, 'ramp should be full at 3:00');
    g.time = 0;

    // --- Weapon caps
    p.weapons = [{ id: 'magicBolt', level: WEAPON_MAX_LEVEL, lastFired: 0 }];
    for (let i = 0; i < 30; i++) {
      const c = generateChoices();
      assert(c.length === 3, 'always three cards');
      assert(!c.some(x => x.key === 'magicBolt'), 'no upgrade card for a max-level weapon');
    }
    p.weapons[0].evolution = 'Test';
    let saw = false;
    for (let i = 0; i < 60 && !saw; i++) saw = generateChoices().some(x => x.key === 'magicBolt');
    assert(saw, 'evolved weapons can level past 8');
    const st = getWeaponStats({ id: 'magicBolt', level: EVOLVED_MAX_LEVEL });
    p.cdMult = 0.01; clampPlayerStats(p);
    assert(p.cdMult === STAT_CAPS.minCdMult, 'cooldown multiplier floor');
    const fast = getWeaponStats({ id: 'magicBolt', level: 40 });
    assert(fast.rate >= WEAPON_DEFS.magicBolt.baseRate * 0.30 - 1e-9, 'weapon fire-rate floor');
    p.maxHp = 9999; p.hp = 9999; clampPlayerStats(p);
    assert(p.maxHp === STAT_CAPS.maxHp && p.hp === STAT_CAPS.maxHp, 'max HP cap');
    p.speed = p.baseSpeed * 10; clampPlayerStats(p);
    assert(Math.abs(p.speed - p.baseSpeed * STAT_CAPS.maxSpeedMult) < 1e-9, 'speed cap');

    // --- Passive pick cap
    p.passives = Array(PASSIVE_MAX_PICKS).fill(PASSIVE_DEFS.damage.name);
    for (let i = 0; i < 40; i++) assert(!generateChoices().some(x => x.key === 'damage'), 'passive pick cap');
    p.passives = [];

    // --- Revive hidden when charges are full (e.g. from Aegis)
    p.revives = 2;
    for (let i = 0; i < 60; i++) assert(!generateChoices().some(x => x.key === 'revive'), 'Revive must be hidden at 2 charges');
    p.revives = 0;

    // --- Repeatable Guardians
    const id = BIOME_IDS.find(b => BIOME_DEFS[b].weapon);
    meta.hearts = [id]; meta.heartClears = { [id]: 2 };
    assert(heartCleared(id) && !heartPurifiedThisRun(id), 'past purification keeps the portal but not the run state');
    assert(explorationTarget() !== null, 'objective still points at hearts');
    g.enemies = [];
    spawnGuardian(id);
    const gd = g.enemies.at(-1);
    assert(gd.tier === 2 && /ASCENDED/.test(gd.name), 'ascended guardian tier');
    const shardsBefore = g.essenceCollected || 0;
    completeHeart(id);
    assert(g.heartsPurified === 1, 'heart counted for the run goal');
    assert((g.essenceCollected || 0) >= shardsBefore + 40, 'repeat kill pays shards');
    assert(meta.heartClears[id] === 3, 'clear count persisted');

    // --- Final boss and victory
    g.heartsPurified = RUN_GOAL_HEARTS;
    updateRunGoal(16);
    const boss = g.runGoal.bossRef;
    assert(boss && boss.isFinalBoss, 'final boss spawns when the goal is met');
    // Survive the enemy-cap cull
    g.dev.enemyCap = 1; boss.x = p.x + 5000; update(16); g.dev.enemyCap = 800;
    assert(g.enemies.includes(boss), 'final boss is never culled');
    boss.hp = 0; boss.dead = true;
    updateRunGoal(16);
    assert(g.runGoal.won && g.gameOver, 'killing the Sovereign wins the run');
    assert(document.getElementById('gameover-title').textContent === 'VICTORY', 'victory title');
    return { ascendedHp: Math.round(gd.maxHp), bossHp: Math.round(boss.maxHp), victoryBonus: g.victoryBonus };
  });

  // --- Focus loss: fresh run, hold a key, blur the window
  await page.evaluate(() => { returnToMenu(); });
  await page.click('#start-btn');
  await page.waitForFunction(() => game && game.running && !game.paused, { timeout: 60000 });
  await page.keyboard.down('KeyD');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  const blur = await page.evaluate(() => ({ right: game.input.right, paused: game.paused }));
  await page.keyboard.up('KeyD');
  if (blur.right || !blur.paused) throw new Error('blur must clear input and pause: ' + JSON.stringify(blur));

  await browser.close();
  if (errors.length) throw new Error('Page errors: ' + errors.join(' | '));
  console.log('verify-run-goal OK', JSON.stringify(out));
})().catch(e => { console.error(e); process.exit(1); });
