// Mobile controls + small-screen layout checks (touch emulation via CDP).
// Run: node tools/verify-mobile-controls.cjs
const assert = require('assert');
const path = require('path');
const { chromium, launchOptions } = require('./playwright.cjs');
const root = path.resolve(__dirname, '..');
const url = 'file:///' + root.replace(/\\/g, '/').replace(/^\//, '') + '/index.html';

async function open(browser, vp, touch) {
  const page = await browser.newPage({ viewport: vp, hasTouch: touch, isMobile: touch });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(url);
  await page.click('#start-btn');
  await page.waitForFunction(() => game && game.running);
  await page.evaluate(() => { game.dev.godMode = true; });
  return { page, errors, cdp: touch ? await page.context().newCDPSession(page) : null };
}
const touch = (cdp, type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });

(async () => {
  const browser = await chromium.launch(launchOptions());
  try {
    // --- Desktop: no zoom, no touch UI ---
    {
      const { page, errors } = await open(browser, { width: 1280, height: 720 }, false);
      const r = await page.evaluate(() => ({ z: VIEW_ZOOM, w: VIEW_W, touchUi: document.body.classList.contains('touch-ui') }));
      assert.strictEqual(r.z, 1, 'desktop must not zoom'); assert.strictEqual(r.w, 1280); assert(!r.touchUi);
      assert.deepStrictEqual(errors, []);
      await page.close();
    }
    // --- Phone portrait ---
    const { page, errors, cdp } = await open(browser, { width: 390, height: 844 }, true);
    const z = await page.evaluate(() => ({ z: VIEW_ZOOM, w: VIEW_W, h: VIEW_H, mobile: IS_MOBILE }));
    assert(z.mobile, 'expected touch mode');
    assert(z.z < 1 && z.w >= 470, 'small phone should see a wider world: ' + JSON.stringify(z));

    // Joystick: press, push right past the rim, then reverse a short way.
    const joy = () => page.evaluate(() => ({ ...game.joystick }));
    await touch(cdp, 'touchStart', [{ x: 120, y: 650, id: 1 }]);
    await touch(cdp, 'touchMove', [{ x: 300, y: 650, id: 1 }]);
    let j = await joy();
    assert(j.active && j.dx > 0.99, 'full right expected: ' + j.dx);
    assert(j.baseX > 120, 'base should follow the thumb past the rim');
    // Reversing direction takes only ~one radius of travel now.
    await touch(cdp, 'touchMove', [{ x: j.baseX - j.maxRadius * 0.5, y: 650, id: 1 }]);
    j = await joy();
    assert(j.dx < -0.4, 'stick should point left after a short reverse swipe: ' + j.dx);
    // Small wobble inside the deadzone = no movement.
    const bx = j.baseX;
    await touch(cdp, 'touchMove', [{ x: bx + 3, y: 650, id: 1 }]);
    assert.strictEqual((await joy()).dx, 0, 'deadzone');
    // A second finger must not steal the stick.
    await touch(cdp, 'touchStart', [{ x: bx + 3, y: 650, id: 1 }, { x: 330, y: 300, id: 2 }]);
    j = await joy();
    assert(Math.abs(j.baseX - bx) < 1, 'second finger stole the joystick');
    // Lifting the steering thumb hands the stick to the remaining finger.
    await touch(cdp, 'touchEnd', [{ x: bx + 3, y: 650, id: 1 }]);
    j = await joy();
    assert(j.active && Math.abs(j.baseX - 330) < 1, 'stick should pass to the finger still down');
    await touch(cdp, 'touchEnd', [{ x: 330, y: 300, id: 2 }]);
    assert(!(await joy()).active, 'stick released');
    // Movement actually happens.
    const x0 = await page.evaluate(() => game.player.x);
    await touch(cdp, 'touchStart', [{ x: 120, y: 650, id: 3 }]);
    await touch(cdp, 'touchMove', [{ x: 220, y: 650, id: 3 }]);
    await page.waitForTimeout(500);
    const x1 = await page.evaluate(() => game.player.x);
    await touch(cdp, 'touchEnd', [{ x: 220, y: 650, id: 3 }]);
    assert(x1 > x0 + 20, 'player should walk right: ' + (x1 - x0));

    // Level-up: a tap right after the screen opens is ignored, a later one picks.
    await page.evaluate(() => { game.pendingLevelUps = 1; showLevelUp(); });
    await page.evaluate(() => document.querySelector('.choice-card').click());
    assert(await page.evaluate(() => game.levelUpPending), 'early tap must not pick a card');
    await page.waitForTimeout(500);
    await page.tap('.choice-card');
    assert(!(await page.evaluate(() => game.levelUpPending)), 'tap after the guard should pick');

    // Layout: every level-up card and the RESUME button are on screen.
    await page.evaluate(() => { game.pendingLevelUps = 1; showLevelUp(); });
    const offscreen = await page.evaluate(() => [...document.querySelectorAll('.choice-card')]
      .filter(c => { const r = c.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 1; }).length);
    assert.strictEqual(offscreen, 0, 'level-up card wider than the screen');
    await page.waitForTimeout(500);
    await page.tap('.choice-card');
    await page.tap('#pause-btn');
    const resume = await page.evaluate(() => { const r = document.getElementById('resume-btn').getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top >= 0; });
    assert(resume, 'RESUME must be visible without scrolling');
    await page.tap('#resume-btn');
    assert(!(await page.evaluate(() => game.paused)), 'resume');
    assert.deepStrictEqual(errors, []);
    await page.close();

    // --- Phone landscape: pause buttons and level-up fit on one screen ---
    {
      const { page, errors } = await open(browser, { width: 844, height: 390 }, true);
      await page.evaluate(() => { game.pendingLevelUps = 1; showLevelUp(); });
      const fits = await page.evaluate(() => [...document.querySelectorAll('.choice-card')]
        .every(c => { const r = c.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; }));
      assert(fits, 'landscape level-up cards must fit the screen');
      await page.waitForTimeout(500);
      await page.tap('.choice-card');
      await page.tap('#pause-btn');
      const btns = await page.evaluate(() => ['resume-btn', 'leave-hub-btn'].every(id => {
        const r = document.getElementById(id).getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0 && r.right <= innerWidth;
      }));
      assert(btns, 'landscape pause buttons must be on screen');
      assert.deepStrictEqual(errors, []);
      await page.close();
    }
    console.log('verify-mobile-controls: OK');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
