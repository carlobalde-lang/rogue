// Audio checks: hit/kill sounds, hit-stop sync and the voice limiter under a
// big crowd. Run: node tools/verify-audio.cjs
const path = require('path');
const assert = require('assert');
const root = path.resolve(__dirname, '..');
const { chromium, launchOptions } = require('./playwright.cjs');

(async () => {
  const browser = await chromium.launch(launchOptions({
    args: ['--autoplay-policy=no-user-gesture-required']
  }));
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('file:///' + root.replace(/\\/g, '/') + '/index.html');
  await page.click('#start-btn');
  await page.waitForFunction(() => game && game.running, { timeout: 60000 });
  await page.evaluate(() => { game.dev.godMode = true; setAutoLevelUp(true); });
  await page.waitForTimeout(800);

  // 1. A lethal hit plays the kill sound, never the plain hit on top of it;
  //    a non-lethal hit on an elite plays the heavy hit.
  const single = await page.evaluate(() => {
    const s = Sound.stats; for (const k in s.played) delete s.played[k];
    game.enemies.length = 0;
    spawnEnemy('normal');
    const e = game.enemies[game.enemies.length - 1];
    damageEnemy(e, e.hp + 10);
    const afterKill = { ...s.played };
    for (const k in s.played) delete s.played[k];
    spawnEnemy('elite');
    const el = game.enemies[game.enemies.length - 1];
    el.shield = 0;
    damageEnemy(el, 1);
    return { afterKill, afterHeavy: { ...s.played }, dead: e.dead };
  });
  assert(single.dead, 'test enemy should die');
  assert(single.afterKill.die === 1 && !single.afterKill.hit, 'lethal hit must play die only: ' + JSON.stringify(single.afterKill));
  assert(single.afterHeavy.hitHeavy === 1, 'elite hit must play hitHeavy: ' + JSON.stringify(single.afterHeavy));

  // 2. An elite kill freezes the action and the audio together: impact and
  //    shatter play, and the hit-stop filter clamps down during the freeze.
  await page.waitForTimeout(400);
  const stop = await page.evaluate(async () => {
    const s = Sound.stats; for (const k in s.played) delete s.played[k];
    const el = game.enemies.find(e => e.type === 'elite' && !e.dead);
    damageEnemy(el, el.hp + 10);
    const frozen = game.hitStop;
    await new Promise(r => setTimeout(r, 25));
    const cutoffDuring = Sound.hitStopCutoff;
    await new Promise(r => setTimeout(r, 600));
    return { frozen, cutoffDuring, cutoffAfter: Sound.hitStopCutoff, played: { ...s.played } };
  });
  assert(stop.frozen > 0, 'elite kill should start a hit-stop');
  assert(stop.played.dieElite === 1 && stop.played.impact === 1 && stop.played.shatter === 1,
    'elite kill must play dieElite + impact + shatter: ' + JSON.stringify(stop.played));
  assert(stop.cutoffDuring < 2000, 'mix must be muffled during the freeze: ' + stop.cutoffDuring);
  assert(stop.cutoffAfter > 15000, 'mix must open again after the freeze: ' + stop.cutoffAfter);

  // 3. Crowd stress: hundreds of enemies hit every frame for 4 s. The
  //    limiter must keep the number of ringing SFX bounded.
  const crowd = await page.evaluate(async () => {
    const s = Sound.stats;
    for (const k in s.played) delete s.played[k];
    for (const k in s.dropped) delete s.dropped[k];
    s.peakVoices = 0;
    for (let i = 0; i < 300; i++) spawnEnemy('normal');
    const t0 = performance.now();
    let calls = 0;
    while (performance.now() - t0 < 4000) {
      for (const e of game.enemies.slice(0, 120)) {
        if (!e.dead) { damageEnemy(e, Math.max(1, e.hp * 0.4)); calls++; }
      }
      if (game.enemies.filter(e => !e.dead).length < 150) for (let i = 0; i < 40; i++) spawnEnemy('normal');
      await new Promise(r => requestAnimationFrame(r));
    }
    return { calls, peak: s.peakVoices, played: { ...s.played }, dropped: { ...s.dropped } };
  });
  const perSec = k => (crowd.played[k] || 0) / 4;
  assert(crowd.calls > 2000, 'stress should hit thousands of times');
  assert(crowd.peak <= 26, 'ringing SFX must stay bounded, peak ' + crowd.peak);
  assert(perSec('hit') <= 19 && perSec('die') <= 15, 'per-sound rate must stay throttled');
  assert((crowd.played.die || 0) > 10, 'kills must still be heard in a crowd');

  assert.deepStrictEqual(errors, []);
  console.log(JSON.stringify({ single, stop, crowd }, null, 1));
  console.log('Audio checks passed');
  await browser.close();
})().catch(err => { console.error(err); process.exit(1); });
