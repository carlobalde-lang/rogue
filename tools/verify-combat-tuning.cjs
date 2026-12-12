const fs = require('fs'), path = require('path'), assert = require('assert/strict');
// Fire Blast was retuned on purpose (Dec 2026: stronger first levels, see README).
const RETUNED = new Set(['fireBlast']);
const { chromium, launchOptions } = require('./playwright.cjs');
const root = path.resolve(__dirname, '..'), baselinePath = path.join(root, 'tools/fixtures/combat-tuning-before.json');
(async () => {
  const browser = await chromium.launch(launchOptions());
  try {
    const page = await browser.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('file:///' + path.join(root, 'index.html').replace(/\\/g, '/'));
    await page.click('#start-btn'); await page.waitForFunction(() => game && game.running);
    const result = await page.evaluate(() => {
      game.running = false; Sound.stopMusic(); Sound.play = () => {};
      const p = game.player; p.dmgMult = 1.3; p.cdMult = p.areaMult = 1;
      const weapons = [];
      for (const id of Object.keys(WEAPON_DEFS)) for (const level of [1, 6, 12]) weapons.push({ id, level, ...getWeaponStats({ id, level }) });
      const enemies = [];
      for (const dm of [1, 10, 25]) for (const [id, def] of Object.entries(ENEMY_DEFS)) enemies.push({ id, dm, hp: def.hp(dm) });
      game.difficultyMult = 10; game.enemies = [];
      spawnEnemy('normal'); const normal = game.enemies[0];
      spawnGuardian('north'); const guardian = game.enemies.find(e => e.isGuardian);
      const parentHP = ENEMY_DEFS.splitter.hp(10); const start = game.enemies.length;
      spawnSplitlings(p.x + 100, p.y + 100, parentHP, 3);
      const splitlings = game.enemies.slice(start).map(e => e.maxHp);
      const baseRates = Object.fromEntries(Object.entries(WEAPON_DEFS).map(([id, d]) => [id, d.baseRate]));
      return { baseRates, weapons, enemies, normalHP: normal.maxHp, guardianHP: guardian.maxHp, splitlings, parentHP };
    });
    assert.deepEqual(errors, []);
    if (process.argv.includes('--capture')) {
      fs.mkdirSync(path.dirname(baselinePath), { recursive: true });
      fs.writeFileSync(baselinePath, JSON.stringify(result, null, 2)); console.log('Captured previous weapon damage and enemy HP.');
    } else {
      const before = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
      for (let i = 0; i < result.weapons.length; i++) {
        const now = result.weapons[i], old = before.weapons.find(w => w.id === now.id && w.level === now.level);
        if (!old || RETUNED.has(now.id)) continue;   // weapons added or retuned after the fixture was captured
        assert.ok(Math.abs(now.dmg - old.dmg * 0.8) < 1e-8, now.id);
        for (const key of ['count', 'speed', 'area']) assert.equal(now[key], old[key], now.id + ':' + key);
        // v2 cooldown floor: 30% of the base interval, never under 90 ms.
        const base = result.baseRates[now.id];
        const floored = old.rate > 0 && base > 0 ? Math.max(old.rate, base * 0.30, 90) : old.rate;
        assert.equal(now.rate, floored, now.id + ':rate');
      }
      for (const now of result.enemies) { const old = before.enemies.find(e => e.id === now.id && e.dm === now.dm); if (old) assert.ok(Math.abs(now.hp - old.hp * 1.3) < 1e-8, now.id); }
      assert.ok(Math.abs(result.normalHP - before.normalHP * 1.3) < 1e-8);
      assert.ok(Math.abs(result.guardianHP - Math.ceil((before.guardianHP / 1.25) * 1.3 * 1.25)) <= 1);
      for (const hp of result.splitlings) assert.equal(hp, Math.floor(result.parentHP / 2));
      fs.writeFileSync(path.join(root, 'artifacts/combat-tuning-after.json'), JSON.stringify(result, null, 2));
      console.log(JSON.stringify({ weaponChecks: result.weapons.length, enemyHPChecks: result.enemies.length, guardianHP: result.guardianHP, splitlings: result.splitlings, errors, status: 'passed' }));
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
