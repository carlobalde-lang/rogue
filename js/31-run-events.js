// ============================================================
// MID-RUN EVENTS: special waves, champions and treasure
// ============================================================
// Every couple of minutes the run throws a named event at the player, with a
// banner at the top of the screen and a reward for dealing with it:
//   eclipse    ENCIRCLED: a ring of shadows closes in. Break it for a reward.
//   bloodmoon  BLOOD MOON: 30 s of faster waves; kills give double XP.
//   stampede   STAMPEDE: a dense herd of runners charges across one side.
//   gilded     GILDED SHADE: a harmless treasure shade flees. Catch it.
//   champion   a mini-boss with its own move set (charge, hex rings, blink).
// Events stop once the Shadow Sovereign rises, and never start while a
// biome Guardian is awake, so they never stack on top of a boss fight.
const RUN_EVENT_FIRST_MS = 180000;           // first event at 3:00, once the opening ramp is over
const RUN_EVENT_GAP_MS = [105000, 135000];   // then every ~2:00 (after the last one ends)
const RUN_EVENT_MINOR = ['eclipse', 'bloodmoon', 'stampede', 'gilded'];
const RUN_EVENT_CHAMPIONS = ['juggernaut', 'hexmother', 'twinwraith'];
const RUN_EVENT_CHAMPION_SLOTS = [1, 4, 7];  // the 2nd, 5th and 8th event are champions

const RUN_EVENT_INFO = {
  eclipse:    { title: 'ENCIRCLED', sub: 'Break the ring of shadows', color: '#b98cff', ms: 30000 },
  bloodmoon:  { title: 'BLOOD MOON', sub: 'Faster, fiercer hordes. +50% XP', color: '#ff5d6c', ms: 30000 },
  stampede:   { title: 'STAMPEDE', sub: 'A herd charges in. Get out of the way', color: '#ffb36b', ms: 14000 },
  gilded:     { title: 'GILDED SHADE', sub: 'Catch it before it escapes', color: '#ffd24d', ms: 14000 },
  juggernaut: { title: 'GLOOM JUGGERNAUT', sub: 'Champion: dodge its charge', color: '#ff9a3d', ms: 0 },
  hexmother:  { title: 'HEX MATRIARCH', sub: 'Champion: weave through the hex rings', color: '#e07bff', ms: 0 },
  twinwraith: { title: 'TWIN WRAITHS', sub: 'Champions: they blink to your side', color: '#7ff3ff', ms: 0 }
};

function runEventsState() {
  const g = game;
  if (!g.runEvents) {
    const deck = RUN_EVENT_MINOR.slice(), champs = RUN_EVENT_CHAMPIONS.slice();
    shuffleInPlace(deck); shuffleInPlace(champs);
    g.runEvents = { nextT: RUN_EVENT_FIRST_MS, active: null, count: 0, deck, champs, log: [], banner: null };
  }
  return g.runEvents;
}

function shuffleInPlace(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

function nextRunEventId(st) {
  if (RUN_EVENT_CHAMPION_SLOTS.indexOf(st.count) !== -1) {
    if (st.champs.length === 0) { st.champs = shuffleInPlace(RUN_EVENT_CHAMPIONS.slice()); }
    return st.champs.shift();
  }
  if (st.deck.length === 0) st.deck = shuffleInPlace(RUN_EVENT_MINOR.slice());
  return st.deck.shift();
}

function runEventBlocked() {
  const g = game;
  if (g.runGoal && g.runGoal.bossSpawned) return true;
  for (const e of g.enemies) if (!e.dead && e.isGuardian) return true;
  return false;
}

// Called once per simulation step from update().
function updateRunEvents(dt) {
  const g = game;
  if (g.dev && g.dev.noRunEvents) return;
  const st = runEventsState();
  if (st.banner) { st.banner.t += dt; if (st.banner.t > st.banner.ms) st.banner = null; }
  if (st.active) { tickRunEvent(st.active, dt); return; }
  if (g.time < st.nextT) return;
  if (runEventBlocked()) { st.nextT = g.time + 8000; return; }
  startRunEvent(nextRunEventId(st));
}

function showRunEventBanner(title, sub, color, ms) {
  runEventsState().banner = { title, sub, color, t: 0, ms: ms || 3800 };
}

function startRunEvent(id) {
  const g = game, st = runEventsState(), info = RUN_EVENT_INFO[id];
  const ev = { id, t: 0, ms: info.ms, refs: [], done: false, rewarded: false };
  st.active = ev;
  st.count++;
  st.log.push({ id, at: Math.round(g.time / 1000) });
  showRunEventBanner(info.title, info.sub, info.color, 4200);
  if (typeof Sound !== 'undefined') Sound.play(RUN_EVENT_CHAMPIONS.indexOf(id) !== -1 ? 'bossWarn' : 'eliteWarn');
  if (window.runLog) runLog.addSpawnType('event-' + id);
  if (id === 'eclipse') startEclipse(ev);
  else if (id === 'stampede') startStampede(ev);
  else if (id === 'gilded') startGilded(ev);
  else if (id === 'bloodmoon') ev.bmStart = g.time;
  else startChampion(ev);
}

function endRunEvent(ev, outcome) {
  const g = game, st = runEventsState();
  ev.done = true;
  st.active = null;
  st.nextT = g.time + rand(RUN_EVENT_GAP_MS[0], RUN_EVENT_GAP_MS[1]);
  const last = st.log[st.log.length - 1];
  if (last && last.id === ev.id) { last.outcome = outcome; last.secs = Math.round(ev.t / 1000); }
}

function tickRunEvent(ev, dt) {
  const g = game;
  ev.t += dt;
  const alive = ev.refs.filter(e => !e.dead && e.hp > 0 && g.enemies.indexOf(e) !== -1);

  if (ev.id === 'bloodmoon') {
    // Waves arrive ~60% faster; fresh spawns are quicker and hit harder,
    // but are worth 50% more XP.
    g.waveTimer -= dt * 0.6;
    for (const e of g.enemies) {
      if (e._bloodMoon || e.dead || e._bornT < ev.bmStart || e.type !== 'normal') continue;
      e._bloodMoon = true;
      e.speed *= 1.2;
      e.damage *= 1.25;
      e.xp *= 1.5;
    }
    if (ev.t >= ev.ms) {
      endRunEvent(ev, 'survived');
      showRunEventBanner('DAWN', 'The blood moon sets', '#ffc2c8', 2600);
    }
    return;
  }

  if (ev.id === 'eclipse') {
    if (alive.length === 0) {
      runEventReward('ring', g.player.x, g.player.y);
      endRunEvent(ev, 'cleared');
      showRunEventBanner('RING BROKEN', 'Healed and rewarded', '#d9c2ff', 2600);
    } else if (ev.t >= ev.ms) {
      endRunEvent(ev, 'timeout');
    }
    return;
  }

  if (ev.id === 'stampede') {
    if (ev.t >= ev.ms) endRunEvent(ev, 'survived');
    return;
  }

  if (ev.id === 'gilded') {
    const shade = ev.refs[0];
    if (!shade || shade.dead || shade.hp <= 0) {
      // Reward is paid by the shade's own death hook (onRunEventKill).
      endRunEvent(ev, 'caught');
      return;
    }
    if (ev.t >= ev.ms) {
      // It escapes: vanish in a puff of gold.
      spawnParticles(shade.x, shade.y, '#ffd24d', 18, 6);
      const i = g.enemies.indexOf(shade);
      if (i !== -1) g.enemies.splice(i, 1);
      shade.dead = true;
      endRunEvent(ev, 'escaped');
      showRunEventBanner('IT ESCAPED', 'Faster next time', '#c9b26a', 2400);
    }
    return;
  }

  // Champions: the event lasts until every champion is down.
  if (alive.length === 0) {
    endRunEvent(ev, 'slain');
    showRunEventBanner('CHAMPION SLAIN', 'Its power flows into you', '#ffe9a8', 2800);
  }
}

// --- Event starts ---
function spawnRunEventEnemy(type, x, y) {
  const g = game, before = g.enemies.length;
  spawnEnemy(type);
  if (g.enemies.length === before) return null;
  const e = g.enemies[g.enemies.length - 1];
  if (x !== undefined) {
    if (!circleBlocked(x, y, Math.max(3, e.radius * 0.4))) { e.x = x; e.y = y; }
    e.prevX = e.x; e.prevY = e.y;
  }
  return e;
}

function startEclipse(ev) {
  const g = game, p = g.player;
  const n = Math.min(40, 20 + Math.floor(g.difficultyMult * 0.8));
  const r = Math.max(430, Math.min(VIEW_W, VIEW_H) * 0.5 + 60);
  for (let i = 0; i < n; i++) {
    const a = i * PI2 / n;
    const e = spawnRunEventEnemy(pickWaveType(), p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
    if (!e) continue;
    e.xp *= 1.25;
    ev.refs.push(e);
  }
}

function startStampede(ev) {
  const g = game, p = g.player;
  const n = Math.min(36, 18 + Math.floor(g.difficultyMult));
  const bias = { a: rand(0, PI2), spread: 0.35 };
  const type = playerBiome && playerBiome() === 'south' ? 'dunerunner' : 'runner';
  for (let i = 0; i < n; i++) queueSpawnEnemy(type, bias);
}

function startGilded(ev) {
  const g = game, p = g.player;
  const a = rand(0, PI2), d = 420;
  const e = spawnRunEventEnemy('gilded', p.x + Math.cos(a) * d, p.y + Math.sin(a) * d);
  if (!e) { ev.ms = 1; return; }
  e.xp = 1;                // pays out through its reward instead
  e.runEventReward = 'gilded';
  ev.refs.push(e);
}

function startChampion(ev) {
  const g = game, p = g.player;
  const count = ev.id === 'twinwraith' ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const a = rand(0, PI2), d = 520;
    const e = spawnRunEventEnemy(ev.id, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d);
    if (!e) continue;
    e.isChampion = true;
    e.runEventReward = 'champion';
    // Contact hits stay readable: never more than 18% of max HP per touch.
    e.damage = Math.min(e.damage, Math.max(14, p.maxHp * 0.18));
    e.aiT = rand(1200, 2200);
    ev.refs.push(e);
  }
  spawnParticles(p.x, p.y, RUN_EVENT_INFO[ev.id].color, 24, 7);
}

// --- Rewards ---
function runEventReward(kind, x, y) {
  const g = game, p = g.player;
  if (kind === 'ring') {
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.1);
    for (let i = 0; i < 4; i++) dropEssence(x + rand(-30, 30), y + rand(-30, 30), 2);
    maybeDropMagnet(x + 20, y, 1);
  } else if (kind === 'gilded') {
    for (let i = 0; i < 8; i++) dropEssence(x + rand(-25, 25), y + rand(-25, 25), 2);
    gainXp(Math.ceil(p.xpToLevel * 0.25));
    spawnFloatingText(x, y - 30, 'TREASURE!', '#ffd24d');
  } else if (kind === 'champion') {
    gainXp(Math.ceil(p.xpToLevel * 0.25));
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.1);
    for (let i = 0; i < 5; i++) dropEssence(x + rand(-25, 25), y + rand(-25, 25), 2);
    maybeDropMagnet(x, y + 20, 1);
  }
  spawnParticles(x, y, '#ffe9a8', 26, 7);
  if (typeof Sound !== 'undefined') Sound.play('recipe');
}

// Hooked from killEnemy() for every enemy that carries a reward tag.
function onRunEventKill(e) {
  if (!e.runEventReward) return;
  runEventReward(e.runEventReward, e.x, e.y);
}

// --- Behaviours (referenced by ENEMY_DEFS[...].ai) ---
// Each returns the steering vector for this frame, or null to keep the
// flow-field chase. `e.spdMult` is honoured by the movement code.

// Gloom Juggernaut: walks in, plants its feet, then charges in a straight line.
function runEventAiCharge(e, dt, vx, vy) {
  const p = game.player;
  e.aiT = (e.aiT === undefined ? 2000 : e.aiT) - dt;
  if (!e.aiMode) e.aiMode = 'walk';
  if (e.aiMode === 'walk') {
    e.spdMult = 1;
    if (e.aiT <= 0 && dist(e, p) < 520) {
      e.aiMode = 'wind'; e.aiT = 750;
      e.chargeA = angleTo(e, p);
      game.particles.push({ x: e.x, y: e.y, a: e.chargeA, len: 420, life: 750, maxLife: 750, type: 'custom', draw: drawChargeTelegraph, owner: e });
    }
    return null;
  }
  if (e.aiMode === 'wind') {
    e.spdMult = 0;
    e.faceA = e.chargeA;
    if (e.aiT <= 0) { e.aiMode = 'charge'; e.aiT = 650; addScreenShake(0.25); }
    return { vx: Math.cos(e.chargeA), vy: Math.sin(e.chargeA) };
  }
  // charge
  e.spdMult = 4.2;
  if (e.aiT <= 0 || (e.aiT < 520 && e.prevX !== undefined && Math.hypot(e.x - e.prevX, e.y - e.prevY) < 0.2)) {
    e.aiMode = 'walk'; e.aiT = rand(2600, 3600); e.spdMult = 1;
    spawnParticles(e.x, e.y, '#ff9a3d', 10, 5);
  }
  return { vx: Math.cos(e.chargeA), vy: Math.sin(e.chargeA) };
}

function drawChargeTelegraph(ctx, pt, sx, sy, alpha) {
  const e = pt.owner;
  if (!e || e.dead || e.aiMode !== 'wind') return;
  const cx = sx + (e.x - pt.x), cy = sy + (e.y - pt.y);
  const prog = 1 - alpha;
  ctx.globalAlpha = 0.15 + 0.35 * prog;
  ctx.strokeStyle = '#ff9a3d';
  ctx.lineWidth = e.radius * 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(pt.a) * pt.len, cy + Math.sin(pt.a) * pt.len);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.globalAlpha = 1;
}

// Hex Matriarch: keeps her distance, fires rings of hex bolts, calls swarmlings.
function runEventAiHex(e, dt, vx, vy) {
  const g = game, p = g.player;
  e.aiT = (e.aiT === undefined ? 2000 : e.aiT) - dt;
  e.summonT = (e.summonT === undefined ? 6000 : e.summonT) - dt;
  if (e.aiT <= 0) {
    e.aiT = 2900;
    e.ringN = (e.ringN || 0) + 1;
    const n = 12, off = (e.ringN % 2) * (Math.PI / n);
    for (let i = 0; i < n; i++) {
      const a = off + i * PI2 / n;
      g.castProjectiles.push({
        x: e.x + Math.cos(a) * (e.radius + 6), y: e.y + Math.sin(a) * (e.radius + 6),
        vx: Math.cos(a) * 115, vy: Math.sin(a) * 115,
        dmg: Math.max(6, e.damage * 0.6), radius: 6, srcKind: e.kind,
        color: '#e07bff', dark: '#5b1f91', head: 'rgb(241,155,255)',
        ph: rand(0, PI2), life: 3200, maxLife: 3200, prevX: e.x, prevY: e.y
      });
    }
    Sound.play('shootAlt');
  }
  if (e.summonT <= 0) {
    e.summonT = 8500;
    for (let i = 0; i < 4; i++) {
      const a = i * PI2 / 4 + rand(-0.3, 0.3);
      spawnRunEventEnemy('swarmling', e.x + Math.cos(a) * (e.radius + 30), e.y + Math.sin(a) * (e.radius + 30));
    }
    spawnParticles(e.x, e.y, '#e07bff', 12, 5);
  }
  const d2 = dist2(e, p);
  if (d2 > 300 * 300) return null;
  if (d2 < 170 * 170) return { vx: -vx, vy: -vy };
  // Circle the player while in range.
  const a = angleTo(p, e) + Math.PI / 2;
  return { vx: Math.cos(a) * 0.6, vy: Math.sin(a) * 0.6 };
}

// Twin Wraiths: chase fast and blink next to the player every few seconds.
function runEventAiBlink(e, dt, vx, vy) {
  const p = game.player;
  e.aiT = (e.aiT === undefined ? 3000 : e.aiT) - dt;
  if (e.aiT <= 0 && dist(e, p) > 140) {
    e.aiT = rand(4200, 5600);
    const a = rand(0, PI2), d = 150;
    const nx = p.x + Math.cos(a) * d, ny = p.y + Math.sin(a) * d;
    if (!circleBlocked(nx, ny, Math.max(3, e.radius * 0.4))) {
      spawnParticles(e.x, e.y, '#7ff3ff', 12, 5);
      e.x = nx; e.y = ny; e.prevX = nx; e.prevY = ny;
      spawnParticles(nx, ny, '#7ff3ff', 12, 5);
      e.spdMult = 0.15; e.stunT = 450;   // brief pause after landing: a window to react
    }
  }
  if (e.stunT > 0) { e.stunT -= dt; if (e.stunT <= 0) e.spdMult = 1; }
  return null;
}

// Gilded Shade: runs away from the player (reverse of the chase field).
function runEventAiFlee(e, dt, vx, vy) {
  const p = game.player;
  const d = dist(e, p);
  e.spdMult = d < 200 ? 1.25 : d > 520 ? 0.6 : 1;
  if (GFX.enemyFx) {
    e.fxT2 = (e.fxT2 || 0) - dt;
    if (e.fxT2 <= 0) { e.fxT2 = 120; spawnParticles(e.x, e.y, '#ffd24d', 1, 6); }
  }
  // Wobble so it doesn't run in a perfectly straight line.
  const w = Math.sin(game.time * 0.004 + (e.ph || 0)) * 0.5;
  const ax = -vx, ay = -vy;
  return { vx: ax - ay * w, vy: ay + ax * w };
}

// --- Banner (drawn on the canvas, under the top HUD) ---
function drawRunEventBanner() {
  const g = game;
  if (!g || !g.runEvents) return;
  const st = g.runEvents, b = st.banner, ev = st.active;
  const cx = VIEW_W / 2;
  // Below the top HUD block (bars, run goal, weapon slots).
  const y = Math.min(VIEW_H * 0.3, VIEW_W < 700 ? 176 : 200);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (b) {
    const k = b.t / b.ms;
    const a = k < 0.12 ? k / 0.12 : k > 0.8 ? (1 - k) / 0.2 : 1;
    const big = Math.max(18, Math.min(30, VIEW_W / 26));
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.font = 'bold ' + Math.round(big) + 'px "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillText(b.title, cx + 2, y + 2);
    ctx.fillStyle = b.color;
    ctx.fillText(b.title, cx, y);
    ctx.font = '13px "Segoe UI", sans-serif';
    ctx.fillStyle = '#e9e2f5';
    ctx.fillText(b.sub, cx, y + big * 0.85);
    ctx.globalAlpha = 1;
  }
  // Ongoing event: a slim status line with a timer or champion HP.
  if (ev && !(b && b.t < b.ms * 0.8)) {
    const info = RUN_EVENT_INFO[ev.id];
    const w = Math.min(260, VIEW_W - 60), x = cx - w / 2;
    let pct = 0, label = info.title;
    if (ev.ms > 0) pct = clamp(1 - ev.t / ev.ms, 0, 1);
    if (ev.id === 'eclipse') {
      const left = ev.refs.filter(e => !e.dead && e.hp > 0).length;
      label += ' · ' + left + ' left';
    }
    if (RUN_EVENT_CHAMPIONS.indexOf(ev.id) !== -1) {
      let hp = 0, max = 0;
      for (const e of ev.refs) { max += e.maxHp; if (!e.dead) hp += Math.max(0, e.hp); }
      pct = max > 0 ? hp / max : 0;
    }
    ctx.font = 'bold 11px "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 3, y - 12, w + 6, 24);
    ctx.fillStyle = info.color;
    ctx.fillText(label, cx, y - 3);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(x, y + 6, w, 4);
    ctx.fillStyle = info.color;
    ctx.fillRect(x, y + 6, w * pct, 4);
  }
  ctx.restore();
  // Blood moon: a thin red wash over the scene.
  if (ev && ev.id === 'bloodmoon') {
    ctx.save();
    ctx.globalAlpha = 0.08 + 0.03 * Math.sin(g.time * 0.003);
    ctx.fillStyle = '#ff1a33';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  }
}

// --- Look: give event enemies their own silhouettes in the shadow renderer ---
if (typeof SHADOW_PROFILES === 'object') {
  SHADOW_PROFILES.gilded = { width: .7, height: .9, arms: 3, eyes: 2, layered: true, flowing: true };
}
if (typeof SHADOW_TINTS === 'object') SHADOW_TINTS.gilded = '#c9a23a';
