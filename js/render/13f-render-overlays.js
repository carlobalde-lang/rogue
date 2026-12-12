// ============================================================
// RENDER LAYER: Cape, weather, fog and boss HP bars drawn over the scene
// (split from the former js/13-render.js; files 13a-13f load in order
// and share globals exactly as the single file did)
// ============================================================
// --- Dynamic cape: trapezoid cloth grid that billows like a flag ---
// The neck edge (narrow, attached to the player) is behind; the cloth widens
// towards the free tail edge that floats and waves in the wind.
// Dispatcher picks the look from the facing direction:
  //  â€¢ vertical/diagonal facing â†’ the wide billowing cloth behind the back
  //  â€¢ near-horizontal (left/right) â†’ the cape morphs into a soft diagonal
  //    ribbon flowing down
function drawCape(cx, cy) {
  if (!GFX.cape) return;
  const p = game.player;
  const cap = p.cape;
  if (!cap || !cap.grid || cap.grid.length < 2) return;
  // Interpolate cloth on the same timeline as the body and camera.
  const alpha = typeof game.renderAlpha === 'number' ? game.renderAlpha : 0;
  const rendered = cap.render;
  for (let j = 0; j < cap.W; j++) for (let i = 0; i < cap.L; i++) {
    const pt = cap.grid[j][i], out = rendered.grid[j][i];
    out.x = lerp(pt.renderPrevX, pt.x, alpha);
    out.y = lerp(pt.renderPrevY, pt.y, alpha);
  }
  const sideways = Math.abs(Math.cos(p.renderAngle));
  if (cap.ribbon === undefined) cap.ribbon = sideways > 0.9;
  else if (sideways > 0.94) cap.ribbon = true;
  else if (sideways < 0.86) cap.ribbon = false;
  if (cap.ribbon) drawCapeRibbon(cx, cy, rendered);
  else drawCapeCloth(cx, cy, rendered);
}

// --- Wide trapezoid cloth: the classic flag behind the back (vertical facing) ---
function drawCapeCloth(cx, cy, cap) {
  const { grid, L, W } = cap;

  // Fill the whole cloth as one smooth polygon along the outer boundary.
  ctx.beginPath();
  // left edge: neck -> tail
  for (let i = 0; i < L; i++) {
    const pt = grid[0][i];
    const sx = pt.x - cx, sy = pt.y - cy;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  }
  // tail edge: left -> right
  for (let j = 1; j < W; j++) {
    const pt = grid[j][L - 1];
    ctx.lineTo(pt.x - cx, pt.y - cy);
  }
  // right edge: tail -> neck
  for (let i = L - 2; i >= 0; i--) {
    const pt = grid[W - 1][i];
    ctx.lineTo(pt.x - cx, pt.y - cy);
  }
  // neck edge: right -> left (thin, hugs the player's back)
  for (let j = W - 2; j >= 0; j--) {
    const pt = grid[j][0];
    ctx.lineTo(pt.x - cx, pt.y - cy);
  }
  ctx.closePath();

  // Gradient along the cloth: dark deep-blue at the neck, lighter/translucent tail
  const nA = grid[0][0], tA = grid[0][L - 1];
  const grad = ctx.createLinearGradient(nA.x - cx, nA.y - cy, tA.x - cx, tA.y - cy);
  grad.addColorStop(0, 'rgba(12,40,90,0.95)');
  grad.addColorStop(0.45, 'rgba(24,80,160,0.9)');
  grad.addColorStop(1, 'rgba(40,140,230,0.35)');
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle fold lines along the length (vertical in cloth-wind direction) so it
  // reads as fabric rippling, not a flat silhouette.
  ctx.save();
  ctx.globalAlpha = 0.35;
  for (let j = 1; j < W - 1; j++) {
    ctx.strokeStyle = 'rgba(160,220,255,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < L; i++) {
      const pt = grid[j][i];
      const sx = pt.x - cx, sy = pt.y - cy;
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Colored border around the whole cloth perimeter
  ctx.save();
  // Outer stroke (soft glow)
  ctx.strokeStyle = 'rgba(255,215,80,0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(grid[0][0].x - cx, grid[0][0].y - cy);
  for (let i = 1; i < L; i++) ctx.lineTo(grid[0][i].x - cx, grid[0][i].y - cy);
  for (let j = 1; j < W; j++) ctx.lineTo(grid[j][L - 1].x - cx, grid[j][L - 1].y - cy);
  for (let i = L - 2; i >= 0; i--) ctx.lineTo(grid[W - 1][i].x - cx, grid[W - 1][i].y - cy);
  for (let j = W - 2; j > 0; j--) ctx.lineTo(grid[j][0].x - cx, grid[j][0].y - cy);
  ctx.closePath();
  ctx.stroke();
  // Inner crisp border
  ctx.strokeStyle = 'rgba(255,230,140,0.95)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

// --- Sideways facing (left/right): morph the cape into a soft diagonal ribbon
// that flows downward along the trailing side of the body. ---
function drawCapeRibbon(cx, cy, cap) {
  const { grid, L, W, NECK_W } = cap;

  // Centerline down the middle of the cloth
  const mid = [];
  for (let i = 0; i < L; i++) {
    const a0 = grid[0][i], a1 = grid[W - 1][i];
    mid.push({ x: (a0.x + a1.x) / 2, y: (a0.y + a1.y) / 2 });
  }
  // Downward droop that grows toward the tail â†’ reads as a diagonal line down
  const SAG = 11;
  for (let i = 0; i < L; i++) {
    const f = i / (L - 1);
    mid[i].y += SAG * f * f;
  }

  // Local tangent â†’ perpendicular so the ribbon keeps a consistent thickness
  const pxV = [], pyV = [];
  for (let i = 0; i < L; i++) {
    const prev = mid[Math.max(0, i - 1)], next = mid[Math.min(L - 1, i + 1)];
    const dx = next.x - prev.x, dy = next.y - prev.y;
    const d = Math.hypot(dx, dy) || 1;
    pxV.push(-dy / d); pyV.push(dx / d);
  }

  const left = [], right = [];
  for (let i = 0; i < L; i++) {
    const f = i / (L - 1);
    const hw = NECK_W * 0.5 + (2.6 - NECK_W * 0.5) * f;   // 5 â†’ 2.6: a thin line
    const ox = pxV[i] * hw, oy = pyV[i] * hw;
    left.push({ x: mid[i].x + ox - cx, y: mid[i].y + oy - cy });
    right.push({ x: mid[i].x - ox - cx, y: mid[i].y - oy - cy });
  }

  ctx.beginPath();
  for (let i = 0; i < L; i++) {
    if (i === 0) ctx.moveTo(left[i].x, left[i].y); else ctx.lineTo(left[i].x, left[i].y);
  }
  for (let i = L - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
  ctx.closePath();

  const grad = ctx.createLinearGradient(left[0].x, left[0].y, left[L - 1].x, left[L - 1].y);
  grad.addColorStop(0, 'rgba(12,40,90,0.95)');
  grad.addColorStop(0.55, 'rgba(24,80,160,0.9)');
  grad.addColorStop(1, 'rgba(40,140,230,0.45)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  // Center highlight along the ribbon
  ctx.strokeStyle = 'rgba(160,220,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < L; i++) {
    const m = { x: mid[i].x - cx, y: mid[i].y - cy };
    if (i === 0) ctx.moveTo(m.x, m.y); else ctx.lineTo(m.x, m.y);
  }
  ctx.stroke();

  // Soft outer glow + crisp inner border
  ctx.strokeStyle = 'rgba(255,215,80,0.3)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let i = 0; i < L; i++) {
    if (i === 0) ctx.moveTo(left[i].x, left[i].y); else ctx.lineTo(left[i].x, left[i].y);
  }
  for (let i = L - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,140,0.95)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

// --- Full-screen weather: tint + falling precipitation ---
// Every drop keeps its own random column, speed and length and falls in a
// continuous stream from above the screen to a random spot below it before
// wrapping, so the rain slides smoothly instead of snapping between frames.
function drawStormOverlay() {
  const g = game;
  if (!g.storm) return;
  const def = STORM_DEFS[g.storm.id];
  if (!def) return;

  // Tinted visibility: sandstorms blind, freezes chill
  ctx.fillStyle = g.storm.id === 'south'
    ? 'rgba(255,190,110,0.12)'
    : 'rgba(140,190,255,0.07)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (g.storm.id === 'south') {
    // Sandstorm: NOT rain. Short sandy dashes blow almost horizontally with
    // the wind, plus big translucent dust cells drifting across, so the desert
    // storm reads as airborne sand instead of falling streaks.
    const n = def.drops || 160;
    const margin = 80;
    const spanX = VIEW_W + margin * 2;
    const spanY = VIEW_H + margin * 2;
    const angle = def.windA || -0.06;
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const t = g.time;
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const h1 = (i * 2654435761 + 40503) % 65536;
      const h2 = (i * 40503 + 104729) % 65536;
      const x0 = (h1 / 65536) * spanX - margin;
      const y0 = (i % 23) * (spanY / 23) - 20;      // fixed rows of streaks
      const len = 7 + (h1 % 9);                     // short dashes
      const spd = 420 + (i * 37) % 360;             // fast sideways drift
      const phase = (h1 % 4096) / 4096;
      const along = (((t * 0.001 * spd + phase * spanX * 1.6) % (spanX * 1.6)) + spanX * 1.6) % (spanX * 1.6) - margin;
      const lx = x0 + ca * along, ly = y0 + sa * along + ((h2 % 60) / 60 - 0.5) * 10;
      ctx.strokeStyle = i % 5 === 0 ? 'rgba(255,214,140,0.50)' : 'rgba(230,170,95,0.28)';
      ctx.lineWidth = i % 4 === 0 ? 2 : 1;
      ctx.globalAlpha = 0.5 + (h2 % 50) / 100;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - ca * len, ly - sa * len);
      ctx.stroke();
    }
    // Drifting dust cells keep the air visibly thick between the dashes.
    ctx.fillStyle = 'rgba(255,200,120,0.09)';
    for (let i = 0; i < 9; i++) {
      const x = ((i * 97 + 11) % 100) / 100 * VIEW_W;
      const y = (i * 53 + t * 0.006 * (28 + (i % 5) * 9)) % (VIEW_H + 60) - 30;
      ctx.beginPath();
      ctx.ellipse(x, y, 30 + (i % 3) * 16, 12 + (i % 4) * 6, -0.06, 0, PI2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = 'butt';
    return;
  }

  const n = def.drops || 50;
  const margin = 60;
  const spanX = VIEW_W + margin * 2;
  const spanY = VIEW_H + margin * 2;
  const lean = Math.cos(def.windA) * 0.7;   // drops tilt with the wind
  ctx.lineCap = 'round';
  ctx.strokeStyle = def.streak;
  ctx.lineWidth = 1.5;
  const t = g.time;
  for (let i = 0; i < n; i++) {
    const h1 = (i * 2654435761 + 40503) % 65536;
    const h2 = (i * 40503 + 104729) % 65536;
    const x0 = (h1 / 65536) * spanX - margin;                 // random column
    const len = def.dropLen[0] + (h1 / 65536) * (def.dropLen[1] - def.dropLen[0]);
    const spd = def.speed[0] + (h2 / 65536) * (def.speed[1] - def.speed[0]);
    const phase = h2 / 65536;
    const y = (((t * 0.001 * spd + phase * spanY) % spanY) + spanY) % spanY - margin;
    ctx.globalAlpha = 0.35 + (h2 / 65536) * 0.4;
    ctx.beginPath();
    ctx.moveTo(x0 - lean * len * 0.5, y - len * 0.5);
    ctx.lineTo(x0 + lean * len * 0.5, y + len * 0.5);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
}

// --- Taiga gust: fast wind streaks sweeping across the screen while a gust
// shoves the player. Streaks slide continuously along the gust direction.
function drawGustOverlay() {
  const g = game;
  const gu = g.gust;
  if (!gu || gu.t <= 0) return;
  const inten = clamp(gu.t / gu.hold, 0, 1);
  const a = gu.a;
  const ca = Math.cos(a), sa = Math.sin(a);
  const span = Math.hypot(VIEW_W, VIEW_H) + 160;
  const t = g.time;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(218,235,255,0.55)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 22; i++) {
    const h1 = (i * 40503 + 104729) % 65536;
    const h2 = (i * 2654435761 + 7919) % 65536;
    const px = (h1 / 65536) * (VIEW_W + 200) - 100 + Math.cos(a + Math.PI / 2) * (h2 % 200 - 100);
    const py = (h2 / 65536) * (VIEW_H + 200) - 100 + Math.sin(a + Math.PI / 2) * (h1 % 200 - 100);
    const len = 40 + (h1 % 60);
    const spd = 300 + (h2 % 300);
    const off = (t * 0.001 * spd + (h2 % 1000) * 0.06) % span;
    ctx.globalAlpha = (0.25 + (h1 % 5) * 0.06) * inten;
    ctx.beginPath();
    ctx.moveTo(px - ca * off, py - sa * off);
    ctx.lineTo(px - ca * (off + len), py - sa * (off + len));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
}
// --- Progressive boss-spawn ring (drawn in drawStatues via spawnRingFor) ---

// Nota al margine: eliminata la funzione di edge-fade assieme alla nebbia.


// --- Swamp fog: soft banks of green mist anchored to the WORLD inside the
// south-west swamp wedge. Banks follow the slow fogBreathe lifecycle (fade in
// 5-10s, hold 15s, fade out 5-10s). Iteration covers the whole viewport plus
// a margin cell, so walking never makes banks pop: they ease past the screen
// edges via viewEdgeFade instead of blinking in/out.
function drawFogOverlay() {
  // Nebbia rimossa — gnarly: nessun banco viene più disegnato.
  return;
  const g = game;
  const camX = g.camera.x, camY = g.camera.y;
  const CELL = SWAMP_FOG_CELL * TILE;
  const x0 = Math.floor((camX - VIEW_W / 2) / CELL) - 1;
  const x1 = Math.floor((camX + VIEW_W / 2) / CELL) + 1;
  const y0 = Math.floor((camY - VIEW_H / 2) / CELL) - 1;
  const y1 = Math.floor((camY + VIEW_H / 2) / CELL) + 1;

  for (let ay = y0; ay <= y1; ay++) {
    for (let ax = x0; ax <= x1; ax++) {
      if (seed2(ax * 977 + 11, ay * 433 + 7) > 0.45) continue;
      const oX = (3 + seed2(ax * 977 + 3, ay * 433 + 1) * 8) * TILE;
      const oY = (3 + seed2(ax * 977 + 13, ay * 433 + 17) * 8) * TILE;
      const fx = ax * CELL + oX, fy = ay * CELL + oY;
      // Mist lives only in the south-west swamp wedge
      if (owningBiomeAt(fx, fy) !== 'southwest') continue;
      let R = (5 + seed2(ax * 977 + 5, ay * 433 + 11) * 5) * TILE;
      // Gentle living wobble so banks breathe but never drift with the player
      R *= 1 + 0.10 * Math.sin(g.time * 0.00010 + ax * 3.7 + ay * 1.3);

      const sx = fx - camX;
      const sy = fy - camY;
      if (sx < -R || sx > VIEW_W + R || sy < -R || sy > VIEW_H + R) continue;

      // Banks fade through their slow seeded lifecycle (fade in -> hold ->
      // fade out), softly easing at the screen edges — never by player moves.
      const vis = fogBreathe(ax * 977 + 23, ay * 433 + 29, g.time);
      const a = 0.30 * vis * viewEdgeFade(sx, sy, R);
      const grd = ctx.createRadialGradient(sx, sy, 0, sx, sy, R);
      grd.addColorStop(0, `rgba(115,165,150,${a.toFixed(3)})`);
      grd.addColorStop(1, 'rgba(115,165,150,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(sx, sy, R, 0, PI2);
      ctx.fill();
    }
  }
}

// --- Ambient fog: a mist present in EVERY biome that slowly fades in, holds
// and fades out (fogBreathe). Banks are anchored to fixed WORLD positions
// (seeded macro cells) and projected through the camera, so the fog never
// follows the player. Iteration covers the whole viewport plus a margin cell
// so banks on the screen edges never pop with movement.
const AMBIENT_FOG_CELL = 20;   // macro cell (tiles) anchoring ambient mist
function drawAmbientFog() {
  return; // nebbia rimossa — nessun banco ambientale viene disegnato
  const g = game;
  const camX = g.camera.x, camY = g.camera.y;
  const CELL = AMBIENT_FOG_CELL * TILE;
  const x0 = Math.floor((camX - VIEW_W / 2) / CELL) - 1;
  const x1 = Math.floor((camX + VIEW_W / 2) / CELL) + 1;
  const y0 = Math.floor((camY - VIEW_H / 2) / CELL) - 1;
  const y1 = Math.floor((camY + VIEW_H / 2) / CELL) + 1;
  const t = g.time;

  for (let ay = y0; ay <= y1; ay++) {
    for (let ax = x0; ax <= x1; ax++) {
      if (seed2(ax * 1777 + 33, ay * 1559 + 47) > 0.72) continue;
      const oX = (0.2 + seed2(ax * 1777 + 3, ay * 1559 + 1) * 0.6) * CELL;
      const oY = (0.2 + seed2(ax * 1777 + 13, ay * 1559 + 17) * 0.6) * CELL;
      const fx = ax * CELL + oX, fy = ay * CELL + oY;
      const phase = seed2(ax * 1777 + 9, ay * 1559 + 5) * 6.283;
      let R = (3 + seed2(ax * 1777 + 5, ay * 1559 + 11) * 4) * TILE;
      // Living wobble — banks breathe in place but never translate with you
      R *= 1 + 0.12 * Math.sin(t * 0.00008 + phase + ax + ay);

      const sx = fx - camX;
      const sy = fy - camY;
      if (sx < -R || sx > VIEW_W + R || sy < -R || sy > VIEW_H + R) continue;

      // Slow seeded lifecycle (fade in -> hold -> fade out) + soft edge ease
      const vis = fogBreathe(ax * 1777 + 77, ay * 1559 + 101, t);
      const a = 0.16 * vis * viewEdgeFade(sx, sy, R);
      const grd = ctx.createRadialGradient(sx, sy, 0, sx, sy, R);
      grd.addColorStop(0, `rgba(165,180,205,${a.toFixed(3)})`);
      grd.addColorStop(1, 'rgba(165,180,205,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(sx, sy, R, 0, PI2);
      ctx.fill();
    }
  }
}

// --- Top-centre boss bar while a WEDGE GUARDIAN defends its heart ---
function drawGuardianBossBar() {
  const g = game;
  if (!g.guardian) return;
  const boss = g.enemies.find(e => e.isGuardian && e.biomeId === g.guardian.biomeId);
  if (!boss) return;
  const w = 360, x = (VIEW_W - w) / 2, y = 16;
  const pct = clamp(boss.hp / boss.maxHp, 0, 1);
  const fill = pct > 0.5 ? '#b07cff' : pct > 0.25 ? '#d95fd0' : '#ff5050';
  ctx.fillStyle = 'rgba(5,5,12,0.65)';
  ctx.fillRect(x - 4, y - 4, w + 8, 18);
  ctx.strokeStyle = '#6a45a0';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 4, y - 4, w + 8, 18);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * pct, 10);
  ctx.font = 'bold 10px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const bDef = BIOME_DEFS[boss.biomeId];
  ctx.fillStyle = '#e0c8ff';
  ctx.fillText((boss.name || 'WEDGE GUARDIAN') + (bDef ? ' — ' + bDef.name.toUpperCase() : ''), x, y - 8);
  ctx.fillStyle = '#ffd24d';
  ctx.textAlign = 'right';
  ctx.fillText(Math.max(0, Math.ceil(boss.hp)) + ' HP', x + w, y - 8);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}
