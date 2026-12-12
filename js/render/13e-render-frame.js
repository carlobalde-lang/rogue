// ============================================================
// RENDER LAYER: render(): the per-frame draw pass that composes every layer
// (split from the former js/13-render.js; files 13a-13f load in order
// and share globals exactly as the single file did)
// ============================================================
function render() {
  const g = game;
  // Interpolated camera: the sim advances in fixed 8.33ms steps, so rendering
  // at the raw camera pos makes the world scroll jump at that quantization on
  // high-refresh displays (speed pulsing). Blend between the pre-step snapshot
  // (g._rpCamX/Y) and the current sim position by ia (0..1) — the world scroll
  // is then fully continuous between simulation steps. (Named `ia`, not
  // `alpha`, to avoid shadowing the per-object alpha used down in the loops.)
  const ia = (typeof g.renderAlpha === 'number') ? g.renderAlpha : 0;
  const cam0x = (typeof g._rpCamX === 'number') ? g._rpCamX : g.camera.x;
  const cam0y = (typeof g._rpCamY === 'number') ? g._rpCamY : g.camera.y;
  let cx = lerp(cam0x, g.camera.x, ia);
  let cy = lerp(cam0y, g.camera.y, ia);
  // Damage-shock camera kick: a small decaying shake right after a hit so hits
  // register on screen even when damage numbers are hidden.
  const shk = (g.player.hurtShake || 0) * 5 + (g.fxShake || 0) * 4;
  if (shk > 0.01) {
    cx += Math.sin(g.time * 0.021) * shk;
    cy += Math.cos(g.time * 0.017) * shk;
  }
  const w = VIEW_W;
  const h = VIEW_H;
  { const rs = renderScale(); ctx.setTransform(rs, 0, 0, rs, 0, 0); }

  ctx.fillStyle = '#0d0d10';
  ctx.fillRect(0, 0, w, h);

  // --- Chunk tiles (procedural terrain) ---
  ensureChunksNear(g.player.x, g.player.y);
  preBakeChunks(g.player.x, g.player.y);
  const firstCx = Math.floor(cx / CHUNK_PX);
  const firstCy = Math.floor(cy / CHUNK_PX);
  const lastCx = Math.floor((cx + w) / CHUNK_PX);
  const lastCy = Math.floor((cy + h) / CHUNK_PX);
  for (let ccy = firstCy; ccy <= lastCy; ccy++) {
    for (let ccx = firstCx; ccx <= lastCx; ccx++) {
      const chk = getChunkCanvas(ccx, ccy);
      ctx.drawImage(chk, ccx * CHUNK_PX - cx, ccy * CHUNK_PX - cy, CHUNK_PX, CHUNK_PX);
    }
  }

  // --- Animated wind grass (baked blade cache, wave + sun glint) ---
  drawGrassWind(cx, cy, w, h, g.time);
  if(typeof drawScenery==='function')drawScenery(cx,cy,w,h);

  // --- Torches with flickering fire ---
  if (GFX.fire > 0) drawTorches(cx, cy, w, h);

  // --- Living hazard surfaces (lava bubbles, ripples, glints) ---
  drawTerrainAnimated(cx, cy, w, h);

  drawExploration(cx, cy, w, h);
  drawEvolutionZones(cx, cy);

  // --- Big canopy trees (world-space pass, over terrain/torches) ---
  drawTrees(cx, cy, w, h);

  // --- Biome ambient details (fireflies, leaves, snow, spores…) ---
  drawAmbientDetails(cx, cy, w, h);

  // --- Biome treasure chests ---
  drawStatues(cx, cy, w, h);

  // --- Spawn signposts: wooden signs toward the eight biome hearts ---
  drawSpawnSignposts(cx, cy, w, h);

  // --- Pickups ---
  for (const pk of g.pickups) {
    const sx = pk.x - cx;
    const sy = pk.y - cy;
    if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;
    if (pk.type === 'magnet') {
      drawMagnetPickup(sx, sy, g.time);
      continue;
    }
    // Umbra Shards: a violet sparkling soul, so it reads as special currency
    if (pk.type === 'essence') {
      const pulse = 1 + Math.sin(g.time * 0.006) * 0.18;
      const sz = pk.radius / 4;
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = '#e7c9ff';
      if (GFX.glow) {
        ctx.shadowColor = '#c86bff';
        ctx.shadowBlur = 12;
      }
      ctx.beginPath();
      ctx.moveTo(sx, sy - 6 * sz * pulse);
      ctx.quadraticCurveTo(sx + 2 * sz * pulse, sy - 2 * sz * pulse, sx + 6 * sz * pulse, sy);
      ctx.quadraticCurveTo(sx + 2 * sz * pulse, sy + 2 * sz * pulse, sx, sy + 6 * sz * pulse);
      ctx.quadraticCurveTo(sx - 2 * sz * pulse, sy + 2 * sz * pulse, sx - 6 * sz * pulse, sy);
      ctx.quadraticCurveTo(sx - 2 * sz * pulse, sy - 2 * sz * pulse, sx, sy - 6 * sz * pulse);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
      continue;
    }
    const pulse = 1 + Math.sin(g.time * 0.005) * 0.2;
    const sc = pk.radius / 5;           // scale factor from base 5
    const sz = Math.min(sc, 2.8);       // cap visual scale
    ctx.fillStyle = pk.color;
    // XP gems never fade; others keep life-based fade
    ctx.globalAlpha = pk.type === 'xp' ? 0.85 + 0.15 * pulse
                     : 0.6 + 0.4 * Math.min(1, pk.life / 2000);
    // Outer glow for large XP gems
    if (pk.type === 'xp' && pk.radius > 8) {
      ctx.globalAlpha *= 0.35;
      ctx.beginPath();
      ctx.arc(sx, sy, pk.radius * 2 * pulse, 0, PI2);
      ctx.fill();
      ctx.globalAlpha = pk.type === 'xp' ? 0.85 + 0.15 * pulse
                       : 0.6 + 0.4 * Math.min(1, pk.life / 2000);
    }
    ctx.beginPath();
    // Diamond shape
    ctx.moveTo(sx, sy - 5 * sz * pulse);
    ctx.lineTo(sx + 4 * sz * pulse, sy);
    ctx.lineTo(sx, sy + 5 * sz * pulse);
    ctx.lineTo(sx - 4 * sz * pulse, sy);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // --- Shield orbs ---
  for (const wpn of g.player.weapons) {
    if (wpn.id !== 'holyShield' || !wpn.orbs) continue;
    const pulse = 1 + Math.sin(g.time * 0.006) * 0.15;
    for (const orb of wpn.orbs) {
      const sx = orb.x - cx;
      const sy = orb.y - cy;
      // Outer soft glow
      if (GFX.glow) {
        const grd = ctx.createRadialGradient(sx, sy, 2, sx, sy, 22);
        grd.addColorStop(0, 'rgba(255,240,160,0.9)');
        grd.addColorStop(0.4, 'rgba(255,200,80,0.35)');
        grd.addColorStop(1, 'rgba(255,200,80,0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(sx, sy, 22, 0, PI2);
        ctx.fill();
      }
      // Spinning ring
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 12 * pulse, 5, g.time * 0.004, 0, PI2);
      ctx.stroke();
      // Core
      ctx.fillStyle = '#fff6d0';
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.arc(sx, sy, 6 * pulse, 0, PI2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // --- Familiar drones ---
  for (const wpn of g.player.weapons) {
    if (wpn.id !== 'familiar' || !wpn.drones) continue;
    for (const dr of wpn.drones) {
      if (dr.x === undefined) continue;
      const sx = dr.x - cx;
      const sy = dr.y - cy;
      const pulse = 1 + Math.sin(g.time * 0.01) * 0.12;
      if (GFX.glow) {
        const grd = ctx.createRadialGradient(sx, sy, 1, sx, sy, 20);
        grd.addColorStop(0, 'rgba(80,255,255,0.5)');
        grd.addColorStop(1, 'rgba(80,255,255,0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(sx, sy, 20, 0, PI2);
        ctx.fill();
      }
      // Hull + eye toward its current aim
      ctx.fillStyle = '#bff5ff';
      ctx.beginPath();
      ctx.arc(sx, sy, 6 * pulse, 0, PI2);
      ctx.fill();
      ctx.fillStyle = '#3a5a5a';
      ctx.beginPath();
      ctx.arc(sx + Math.cos(dr.aim || 0) * 3, sy + Math.sin(dr.aim || 0) * 3, 2.6, 0, PI2);
      ctx.fill();
      ctx.fillStyle = '#6ff';
      ctx.beginPath();
      ctx.arc(sx + Math.cos(dr.aim || 0) * 3.8, sy + Math.sin(dr.aim || 0) * 3.8, 1.4, 0, PI2);
      ctx.fill();
    }
  }

  // --- Enemies: Shadow Survivors visual system ---
  // Every enemy renders a distinct materialized-shadow silhouette via
  // drawShadowBody(): a boiling "living shadow" outline plus a per-kind body.
  // `e.kind` picks the archetype (runner, brute, caster, ...), `e.type`
  // dominates for boss/warden; unknown kinds fall back to the Shadowling.
  const t = g.time;

  function drawDepthEnemy(e) {
    if (e.dead) return;

    // Interpolated world position between the pre-step snapshot and now, so
    // enemies stay glued to the smooth terrain scroll instead of stepping at
    // the 8.33ms sim grid.
    const ex = (typeof e.prevX === 'number') ? lerp(e.prevX, e.x, ia) : e.x;
    const ey = (typeof e.prevY === 'number') ? lerp(e.prevY, e.y, ia) : e.y;
    const sx = ex - cx;
    const sy = ey - cy;
    if (sx < -70 || sx > w + 70 || sy < -70 || sy > h + 70) return;

    const R = e.radius;
    const eph = e.ph || 0;

    // LOD: tiny silhouettes, screen edges and huge crowds drop detail
    // (point count, smoothing passes, echo/deep/core/rim strokes and
    // decorative spikes/tendrils) — the biggest per-enemy cost in a swarm.
    let det = 2;
    const crowd = g.enemies.length;
    if (crowd > 240) det = 1;
    if (crowd > 420) det = 0;
    if (GFX.level >= 2) det = 0;
    else if (GFX.level === 1 && det > 1) det = 1;
    if (det > 0 && R < 7) det = 1;
    if (R < 5) det = 0;
    if (det > 0) {
      const ddx = sx - w * 0.5, ddy = sy - h * 0.5;
      const lim = (w * 0.45) * (w * 0.45);
      if (ddx * ddx + ddy * ddy > lim) det = 1;
    }
    if (e.type === 'boss') det = Math.max(det, 1);
    _sdDet = det;

    const [ar, ag, ab] = e.aura || [120, 0, 30];

    // Common shadow palette (per biome)
    const body = e.body || '#ff4d4d';
    const core = e.core || '#7a1a1a';
    const glint = e.glint || '#ff9e9e';
    const deep = e.deep || body;

    // Materialized shadow silhouette: each enemy kind draws its own shifting
    // body via the shared "living shadow" helpers inside drawShadowBody.
    drawShadowBody(ctx, e, sx, sy, R, t, eph, { body, core, glint, deep, aura: `${ar},${ag},${ab}` });

    // The living-shadow renderer flashes the actual silhouette on impact.

    // Frost overlay: briefly sluggish enemies glow cyan with a ring
    if (e.slowT > 0 && e.slowFactor !== undefined && e.slowFactor < 1) {
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = '#8ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, R + 5, 0, PI2);
      ctx.stroke();
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = '#8ff';
      ctx.beginPath();
      ctx.arc(sx, sy, R, 0, PI2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Shielded enemy: visible shield wedge always facing the player
    if (e.shield > 0) {
      const fA = e.faceA || 0;
      const half = Math.PI * 0.19;           // ~34° front arc
      const shR = R + 6;
      const shieldHp = clamp(e.shield / (e.maxShield || 1), 0.2, 1);
      ctx.strokeStyle = '#9fe8ff';
      ctx.lineWidth = 2 + 2.5 * shieldHp;
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.arc(sx, sy, shR, fA - half, fA + half);
      ctx.stroke();
      ctx.globalAlpha = 0.15 + 0.15 * shieldHp;
      ctx.fillStyle = '#9fe8ff';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.arc(sx, sy, shR, fA - half, fA + half);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // HP bar for elites, wardens and bosses
    if (e.type !== 'normal') {
      const barW = R * 2;
      const barH = 4;
      const barX = sx - barW / 2;
      const barY = sy - R * (e.type === 'boss' || e.type === 'warden' ? 1.95 : 1.65) - 10;
      ctx.fillStyle = '#300';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = e.type === 'boss' ? '#f0f' : e.type === 'warden' ? '#af6' : '#fa0';
      ctx.fillRect(barX, barY, barW * (e.hp / e.maxHp), barH);
    }

    ctx.globalAlpha = 1;
  }

  // --- Poison clouds (stationary DoT zones) ---
  for (const c of g.clouds) {
    const sx = c.x - cx;
    const sy = c.y - cy;
    if (sx < -c.radius || sx > w + c.radius || sy < -c.radius || sy > h + c.radius) continue;
    const alpha = clamp(c.life / c.maxLife, 0, 1);
    const pulse = 1 + 0.1 * Math.sin(g.time * 0.007 + c.x);
    const R = c.radius * pulse;
    if (GFX.glow) {
      const grd = ctx.createRadialGradient(sx, sy, R * 0.1, sx, sy, R);
      grd.addColorStop(0, `rgba(110,230,120,${0.34 * alpha})`);
      grd.addColorStop(0.6, `rgba(70,160,90,${0.22 * alpha})`);
      grd.addColorStop(1, 'rgba(70,160,90,0)');
      ctx.fillStyle = grd;
    } else {
      ctx.fillStyle = `rgba(110,230,120,${0.18 * alpha})`;
    }
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(sx, sy, R, 0, PI2);
    ctx.fill();
    // Rising blobs for texture
    for (let i = 0; i < 5; i++) {
      const ba = g.time * 0.0009 + i * 1.9;
      const br = R * (0.3 + 0.08 * ((i * 37) % 10) / 10) * (1 + 0.15 * Math.sin(g.time * 0.006 + i * 2));
      const bx = sx + Math.cos(ba) * R * 0.42;
      const by = sy + Math.sin(ba) * R * 0.42;
      ctx.fillStyle = `rgba(160,255,170,${0.16 * alpha})`;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, PI2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // --- Turrets (deployable defenses) ---
  for (const tt of g.turrets) {
    const sx = tt.x - cx;
    const sy = tt.y - cy;
    if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;
    const alpha = clamp(tt.life / tt.maxLife, 0, 1);
    // Spinning base glow
    ctx.globalAlpha = 0.22 * alpha;
    ctx.fillStyle = '#ffc078';
    ctx.beginPath();
    ctx.arc(sx, sy, 13, 0, PI2);
    ctx.fill();
    // Hull
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#5a4a2f';
    ctx.beginPath();
    ctx.arc(sx, sy, 8, 0, PI2);
    ctx.fill();
    ctx.fillStyle = '#8a7040';
    ctx.beginPath();
    ctx.arc(sx, sy, 5.5, 0, PI2);
    ctx.fill();
    // Barrel oriented to target
    ctx.strokeStyle = '#e0b877';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(tt.aim) * 12, sy + Math.sin(tt.aim) * 12);
    ctx.stroke();
    ctx.lineCap = 'butt';
    // Core
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.arc(sx, sy, 2.5, 0, PI2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // --- Void rifts (pulling gravity wells) ---
  for (const r of g.rifts) {
    const sx = r.x - cx;
    const sy = r.y - cy;
    if (sx < -r.radius || sx > w + r.radius || sy < -r.radius || sy > h + r.radius) continue;
    const alpha = clamp(r.life / r.maxLife, 0, 1);
    const pulse = 1 + 0.08 * Math.sin(g.time * 0.01 + r.x + r.y);
    const R = r.radius * pulse;
    if (GFX.glow) {
      const grd = ctx.createRadialGradient(sx, sy, R * 0.15, sx, sy, R);
      grd.addColorStop(0, `rgba(190,80,255,${0.4 * alpha})`);
      grd.addColorStop(0.5, `rgba(90,20,160,${0.28 * alpha})`);
      grd.addColorStop(1, 'rgba(20,0,40,0)');
      ctx.fillStyle = grd;
    } else {
      ctx.fillStyle = `rgba(120,50,200,${0.22 * alpha})`;
    }
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(sx, sy, R, 0, PI2);
    ctx.fill();
    // Swirling arms
    ctx.strokeStyle = `rgba(210,140,255,${0.35 * alpha})`;
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const a = g.time * 0.004 + i * 0.42 + k * 2.1;
        const rr = R * 0.25 + i * (R * 0.62 / 12);
        const bx = sx + Math.cos(a) * rr;
        const by = sy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(bx, by); else ctx.lineTo(bx, by);
      }
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(235,180,255,${0.8 * alpha})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 7 * pulse, 0, PI2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // --- Caster bolts (enemy projectiles): small animated shadow serpents ---
  for (const cp of g.castProjectiles) {
    const cpx = (typeof cp.prevX === 'number') ? lerp(cp.prevX, cp.x, ia) : cp.x;
    const cpy = (typeof cp.prevY === 'number') ? lerp(cp.prevY, cp.y, ia) : cp.y;
    const sx = cpx - cx;
    const sy = cpy - cy;
    if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;
    ctx.save(); ctx.strokeStyle = '#ffe1be'; ctx.lineWidth = 2;
    ctx.fillStyle = '#a52e49'; ctx.beginPath();
    ctx.moveTo(sx, sy - cp.radius - 4); ctx.lineTo(sx + cp.radius + 4, sy);
    ctx.lineTo(sx, sy + cp.radius + 4); ctx.lineTo(sx - cp.radius - 4, sy);
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    const alpha = Math.max(0.7, clamp(cp.life / cp.maxLife, 0, 1));
    const dir = Math.atan2(cp.vy || 0, cp.vx || 1);
    const ph = cp.ph != null ? cp.ph : 0;
    const segs = 6;
    const segLen = Math.max(2, cp.radius * 0.85);
    const amp = cp.radius * (0.55 + 0.18 * Math.sin(g.time * 0.011 + ph));
    const wave = g.time * 0.02 + ph;

    // Serpentine spine: undulating points trailing behind the head
    const pts = [];
    for (let k = 0; k <= segs; k++) {
      const back = k * segLen;
      const sw = Math.sin(back * 0.8 - wave) * amp;
      pts.push([
        sx - Math.cos(dir) * back + Math.cos(dir + Math.PI / 2) * sw,
        sy - Math.sin(dir) * back + Math.sin(dir + Math.PI / 2) * sw
      ]);
    }

    // Fading wake back toward where the bolt came from
    ctx.globalAlpha = alpha * 0.22;
    ctx.strokeStyle = cp.color;
    ctx.lineWidth = Math.max(1, cp.radius * 0.5);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cp.prevX != null ? cp.prevX - cx : sx, cp.prevY != null ? cp.prevY - cy : sy);
    ctx.lineTo(pts[segs][0], pts[segs][1]);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.globalAlpha = 1;

    // Soft glow at the head
    ctx.globalAlpha = alpha * 0.3;
    ctx.fillStyle = cp.head || cp.color;
    ctx.beginPath();
    ctx.arc(sx, sy, cp.radius * 1.6, 0, PI2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Segmented body: chunky scales tapering toward the tail
    for (let k = segs; k >= 0; k--) {
      const r = Math.max(1.3, cp.radius * (1.05 - k * 0.12));
      ctx.globalAlpha = alpha * (1 - k * 0.07);
      ctx.fillStyle = (k % 2) ? (cp.dark || cp.color) : cp.color;
      ctx.beginPath();
      ctx.arc(pts[k][0], pts[k][1], r, 0, PI2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Head: dart shape with a blinking eye, aimed along the fire direction
    const hx = pts[0][0];
    const hy = pts[0][1];
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(dir);
    ctx.fillStyle = cp.color;
    ctx.beginPath();
    ctx.moveTo(cp.radius * 2.0, 0);
    ctx.quadraticCurveTo(cp.radius * 0.6, -cp.radius * 0.75, -cp.radius * 0.5, -cp.radius * 0.4);
    ctx.lineTo(-cp.radius * 0.5, cp.radius * 0.4);
    ctx.quadraticCurveTo(cp.radius * 0.6, cp.radius * 0.75, cp.radius * 2.0, 0);
    ctx.closePath();
    ctx.fill();
    const bl = 0.5 + 0.5 * Math.abs(Math.sin(g.time * 0.004 + ph));
    ctx.fillStyle = cp.head || '#ffffff';
    ctx.fillRect(cp.radius * 0.9, -cp.radius * 0.13, cp.radius * 0.4, cp.radius * 0.26 * bl);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // --- Projectiles --- (pixel layer through the lightning pass)
  const pixShots = (g.projectiles.length > 0 || g.lightningEffects.length > 0) && beginPixelLayer(w, h);
  for (const pr of g.projectiles) {
    const prx = (typeof pr.prevX === 'number') ? lerp(pr.prevX, pr.x, ia) : pr.x;
    const pry = (typeof pr.prevY === 'number') ? lerp(pr.prevY, pr.y, ia) : pr.y;
    const sx = prx - cx;
    const sy = pry - cy;
    if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;
    if (pr.delay > 0) continue;   // Duplicator echo still waiting to fire
    const alpha = clamp(pr.life / pr.maxLife, 0, 1);
    if (alpha <= 0.02) continue;

    // Motion trail
    if (pr.trail) {
      ctx.globalAlpha = alpha * 0.25;
      ctx.strokeStyle = pr.color;
      ctx.lineWidth = pr.radius * 1.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(pr.prevX - cx, pr.prevY - cy);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }

    ctx.save();
    ctx.translate(sx, sy);

    if (pr.shape === 'bolt') {
      // Directional magic dart
      ctx.rotate(pr.rot);
      const r = pr.radius;
      // Outer glow
      ctx.globalAlpha = alpha * 0.35;
      ctx.fillStyle = '#2fae6c';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 3.2, r * 1.8, 0, 0, PI2);
      ctx.fill();
      // Body - elongated dart
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.moveTo(r * 2.8, 0);
      ctx.lineTo(-r * 2.2, -r * 0.9);
      ctx.quadraticCurveTo(-r * 2.8, 0, -r * 2.2, r * 0.9);
      ctx.closePath();
      ctx.fill();
      // Bright core
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(r * 1.2, 0, r * 0.7, 0, PI2);
      ctx.fill();
    } else if (pr.shape === 'cross') {
      // Spinning 4-point sparkle star
      ctx.rotate(pr.rot * 2);
      const r = pr.radius * 1.9;
      // Outer glow
      ctx.globalAlpha = alpha * 0.35;
      ctx.fillStyle = '#2fa8c9';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.6, 0, PI2);
      ctx.fill();
      // Star body (concave 4-point sparkle)
      ctx.globalAlpha = alpha;
      let grad = pr.color;
      if (GFX.glow) {
        grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.4);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.4, pr.color);
        grad.addColorStop(1, '#b9f6ff');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.4);
      ctx.quadraticCurveTo(0, 0, r * 1.4, 0);
      ctx.quadraticCurveTo(0, 0, 0, r * 1.4);
      ctx.quadraticCurveTo(0, 0, -r * 1.4, 0);
      ctx.quadraticCurveTo(0, 0, 0, -r * 1.4);
      ctx.closePath();
      ctx.fill();
      // Bright core
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, PI2);
      ctx.fill();
    } else if (pr.shape === 'dagger') {
      // Shadow Knives: a slim pale blade with a dark spine
      ctx.rotate(pr.rot);
      const r = pr.radius;
      ctx.globalAlpha = alpha * 0.3;
      ctx.fillStyle = '#8f7cff';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.6, r * 1.1, 0, 0, PI2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.moveTo(r * 2.6, 0);
      ctx.lineTo(-r * 0.6, -r * 0.7);
      ctx.lineTo(-r * 0.6, r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2a2040';
      ctx.fillRect(-r * 1.8, -r * 0.35, r * 1.2, r * 0.7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, -r * 0.12, r * 1.8, r * 0.24);
    } else if (pr.shape === 'shard') {
      // Jagged glass shard that spins as it travels
      ctx.rotate(pr.rot);
      const r = pr.radius;
      ctx.globalAlpha = alpha * 0.3;
      ctx.fillStyle = '#7fa8ff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 2, 0, PI2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.moveTo(r * 2, 0);
      ctx.lineTo(-r * 1.2, -r * 1.1);
      ctx.lineTo(-r * 0.6, r * 0.7);
      ctx.lineTo(r * 1.4, r * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(r * 0.5, 0, r * 0.5, 0, PI2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      // Default circle projectile (fires/blasts)
      ctx.globalAlpha = alpha * 0.4;
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius * 2.2, 0, PI2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius * 0.6, 0, PI2);
      ctx.fill();
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius, 0, PI2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // --- Lightning effects ---
  for (const le of g.lightningEffects) {
    const alpha = le.life / le.maxLife;
    const dx = le.x2 - le.x1;
    const dy = le.y2 - le.y1;
    const segments = 6;

    // Broad outer glow
    ctx.globalAlpha = alpha * 0.25;
    ctx.strokeStyle = '#ffd200';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(le.x1 - cx, le.y1 - cy);
    for (let s = 1; s < segments; s++) {
      const t = s / segments;
      ctx.lineTo(le.x1 + dx * t + rand(-15, 15) - cx, le.y1 + dy * t + rand(-15, 15) - cy);
    }
    ctx.lineTo(le.x2 - cx, le.y2 - cy);
    ctx.stroke();

    // Yellow bolt
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#ffe000';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(le.x1 - cx, le.y1 - cy);
    for (let s = 1; s < segments; s++) {
      const t = s / segments;
      ctx.lineTo(le.x1 + dx * t + rand(-12, 12) - cx, le.y1 + dy * t + rand(-12, 12) - cy);
    }
    ctx.lineTo(le.x2 - cx, le.y2 - cy);
    ctx.stroke();

    // White core bolt
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(le.x1 - cx, le.y1 - cy);
    for (let s = 1; s < segments; s++) {
      const t = s / segments;
      ctx.lineTo(le.x1 + dx * t + rand(-8, 8) - cx, le.y1 + dy * t + rand(-8, 8) - cy);
    }
    ctx.lineTo(le.x2 - cx, le.y2 - cy);
    ctx.stroke();

    // Impact flash at target
    ctx.globalAlpha = alpha * 0.9;
    ctx.fillStyle = '#ffe000';
    ctx.beginPath();
    ctx.arc(le.x2 - cx, le.y2 - cy, 10 * alpha + 3, 0, PI2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(le.x2 - cx, le.y2 - cy, 5 * alpha + 1.5, 0, PI2);
    ctx.fill();

    ctx.lineCap = 'butt';
    ctx.globalAlpha = 1;
  }
  if (pixShots) endPixelLayer();

  function drawDepthPlayer() {
  // --- Player (top-down pixel mage) ---
  const pl = g.player;
  const plx = (typeof g._rpPx === 'number') ? lerp(g._rpPx, pl.x, ia) : pl.x;
  const ply = (typeof g._rpPy === 'number') ? lerp(g._rpPy, pl.y, ia) : pl.y;
  const px = plx - cx, py = ply - cy;

  // Cape: behind the body, except when the camera sees the character's back
  // (moving straight up) â€” then it's drawn in FRONT so it visibly starts at
  // the neck and drapes over the back.
  const capeFront = Math.sin(pl.renderAngle) < -0.5;
  // Only the wizard (aeloria) wears the cape; the other characters keep
  // their own silhouettes (pyromancer hood, sentinel armor, assassin cloak).
  const mageOnly = !pl.charId || pl.charId === 'aeloria';
  // Fade the whole silhouette (cape + body) for the invulnerability blink and
  // while standing under a tree crown, so the tree reads as passing in front
  // of the player instead of the player stamping over it.
  let plAlpha = underTreeCanopy(plx, ply) ? 0.36 : 1;
  if (pl.invulnTimer > 0 && Math.floor(g.time / 80) % 2 === 0) {
    plAlpha = Math.min(plAlpha, 0.45);
  }

  if (!capeFront && mageOnly) {
    ctx.globalAlpha = plAlpha;
    drawCape(cx, cy);
    ctx.globalAlpha = 1;
  }

  // ---- Active XP magnet: expanding red pull rings ----
  if (g.xpMagnetTimer > 0) {
    const prog = 1 - g.xpMagnetTimer / MAGNET_ACTIVE_MS;
    for (let k = 0; k < 2; k++) {
      const ph = (prog + k * 0.5) % 1;
      const rr = 30 + ph * 320;
      ctx.strokeStyle = `rgba(255,80,100,${0.5 * (1 - ph * 0.85)})`;
      ctx.lineWidth = 3 * (1 - ph * 0.5);
      ctx.beginPath();
      ctx.arc(px, py, rr, 0, PI2);
      ctx.stroke();
    }
  }

  // ---- Chain saw: spinning serrated ring while the weapon is held ----
  for (const wpn of pl.weapons) {
    if (wpn.id !== 'chainSaw') continue;
    const st = getWeaponStats(wpn);
    // No pulse: the ring stays at its true hit radius (`st.area`) at all times,
    // so it never swells when another weapon (e.g. magic bullet) fires.
    const rR = st.area;
    const teeth = 18;
    const spikeLen = 16;

    // Thick blade ring (no transparent fill)
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = '#d3340e';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(px, py, rR, 0, PI2);
    ctx.stroke();
    // Hot inner edge
    ctx.strokeStyle = '#ffb066';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, py, rR, 0, PI2);
    ctx.stroke();

    // Protruding spike teeth (spinning triangles pointing outward)
    for (let i = 0; i < teeth; i++) {
      const ta = g.time * 0.02 + i * (PI2 / teeth);
      const bx = px + Math.cos(ta) * rR;
      const by = py + Math.sin(ta) * rR;
      const tx = px + Math.cos(ta) * (rR + spikeLen);
      const ty = py + Math.sin(ta) * (rR + spikeLen);
      const pdx = Math.cos(ta + Math.PI / 2);
      const pdy = Math.sin(ta + Math.PI / 2);
      const wHalf = 4.5;
      ctx.fillStyle = '#8c1f08';
      ctx.beginPath();
      ctx.moveTo(bx + pdx * wHalf, by + pdy * wHalf);
      ctx.lineTo(bx - pdx * wHalf, by - pdy * wHalf);
      ctx.lineTo(tx, ty);
      ctx.closePath();
      ctx.fill();
      // Speck of hot metal on each tip
      ctx.fillStyle = '#ffc98f';
      ctx.beginPath();
      ctx.arc(tx, ty, 1.4, 0, PI2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    break;
  }

  ctx.save(); ctx.strokeStyle = '#dde5c4'; ctx.lineWidth = 2; ctx.globalAlpha = 0.65;
  ctx.beginPath(); ctx.ellipse(px, py + 13, 17, 7, 0, 0, PI2); ctx.stroke(); ctx.restore();

  // Player: dispatches on the selected character's archetype.
  const charId = pl.charId || 'aeloria';
  ctx.globalAlpha = plAlpha;
  if (charId === 'rael') drawTopDownRael(px, py, pl, g.time);
  else if (charId === 'briga') drawTopDownBriga(px, py, pl, g.time);
  else if (charId === 'nyx') drawTopDownNix(px, py, pl, g.time);
  else drawTopDownMage(px, py, pl, g.time);
  ctx.globalAlpha = 1;

  // Cape in front of the character (back view) â€” wizard only.
  if (capeFront && mageOnly) {
    ctx.globalAlpha = plAlpha;
    drawCape(cx, cy);
    ctx.globalAlpha = 1;
  }

  }
  const actors = g.enemies.filter(e => !e.dead && e.x - cx > -100 && e.x - cx < w + 100 && e.y - cy > -100 && e.y - cy < h + 100)
    .map(e => ({ y: e.y, draw: () => drawDepthEnemy(e) }));
  for (const tree of visibleTreeLayers) actors.push({ y: tree.rootY, draw: () => drawTreeCanopy(tree) });
  actors.sort((a, b) => a.y - b.y);
  for (const actor of actors) actor.draw();
  // Match the original canopy effect: keep the tree opaque and show the
  // character's attenuated silhouette above it so movement stays readable.
  drawDepthPlayer();
  drawHostileSignals(cx, cy, w, h);

  // --- Particles --- (pixel layer)
  const pixParts = g.particles.length > 0 && beginPixelLayer(w, h);
  for (const pt of g.particles) {
    const pxx = pt.x - cx, pyy = pt.y - cy;
    if (pxx < -120 || pxx > w + 120 || pyy < -120 || pyy > h + 120) continue;
    const alpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.globalAlpha = alpha;
    if (pt.draw) {
      // Self-drawing effects (meteor telegraphs, champion charge lines)
      pt.draw(ctx, pt, pxx, pyy, alpha);
    } else if (pt.type === 'whip') {
      // Whip Chain: a chain of metal links that cracks out from the caster
      // toward the tip, drooping a little on the way.
      const prog = 1 - clamp(pt.life / pt.maxLife, 0, 1);   // 0 â†’ 1 as it plays
      const ext = Math.min(1, prog * 2.5);                  // fast snap-out
      const ex2 = pt.x + (pt.tx - pt.x) * ext;
      const ey2 = pt.y + (pt.ty - pt.y) * ext;
      const cxX = pt.x - cx, cyY = pt.y - cy;
      const eX = ex2 - cx, eY = ey2 - cy;
      const dx = eX - cxX, dy = eY - cyY;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const droop = (1 - ext) * 1.3 + 0.25;                 // sags while rolling out
      const links = Math.max(5, Math.floor(len / 12));
      for (let i = 0; i <= links; i++) {
        const t = i / links;
        const bul = Math.sin(t * Math.PI) * 5 * droop;
        const bx = cxX + dx * t + nx * bul;
        const by = cyY + dy * t + ny * bul;
        const s = 4.2 * (1 - t * 0.55) + 0.8;
        ctx.globalAlpha = alpha * (1 - t * 0.25);
        ctx.fillStyle = i % 2 === 0 ? '#57545c' : '#6d6a72';
        ctx.strokeStyle = '#2b2a2e';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bx, by, s, 0, PI2);
        ctx.fill();
        ctx.stroke();
        if (i % 3 === 1) {                                  // steel highlight
          ctx.fillStyle = '#c9b98a';
          ctx.beginPath();
          ctx.arc(bx - s * 0.25, by - s * 0.25, s * 0.32, 0, PI2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ffd176';
      ctx.beginPath();
      ctx.arc(eX, eY, 3.5, 0, PI2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (pt.type === 'arc') {
      // Blood Scythe slash: a fading arc in front of the player
      const cx2 = pt.x - cx;
      const cy2 = pt.y - cy;
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = '#f66';
      ctx.lineWidth = 10 * alpha;
      ctx.beginPath();
      ctx.arc(cx2, cy2, pt.radius, pt.a0, pt.a1);
      ctx.stroke();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3 * alpha;
      ctx.beginPath();
      ctx.arc(cx2, cy2, pt.radius * 0.85, pt.a0, pt.a1);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (pt.type === 'nova') {
      // Frost Nova: expanding icy ring
      const progress = 1 - pt.life / pt.maxLife;
      const currentRadius = pt.radius * Math.min(1, progress * 1.6);
      const cx2 = pt.x - cx;
      const cy2 = pt.y - cy;
      ctx.globalAlpha = alpha * 0.5;
      ctx.drawImage(_radialSprite('nova', 64, _NOVA_SPR), cx2 - currentRadius, cy2 - currentRadius, currentRadius * 2, currentRadius * 2);
      ctx.globalAlpha = alpha * 0.6;
      ctx.strokeStyle = '#9ff';
      ctx.lineWidth = 2 * alpha;
      ctx.beginPath();
      ctx.arc(cx2, cy2, currentRadius, 0, PI2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (pt.type === 'shockwave' && GFX.shockwaves) {
      const progress = 1 - pt.life / pt.maxLife;
      const currentRadius = pt.radius * Math.min(1, progress * 1.4);
      const cx2 = pt.x - cx;
      const cy2 = pt.y - cy;
      // Fire-filled area (radial sprite, bright centre fading to transparent)
      ctx.globalAlpha = alpha * 0.55;
      ctx.drawImage(_radialSprite('shock', 64, _SHOCK_SPR), cx2 - currentRadius, cy2 - currentRadius, currentRadius * 2, currentRadius * 2);
      // Outer ring
      ctx.globalAlpha = alpha * 0.6;
      ctx.strokeStyle = '#f80';
      ctx.lineWidth = 6 * alpha;
      ctx.beginPath();
      ctx.arc(cx2, cy2, currentRadius, 0, PI2);
      ctx.stroke();
      // Bright inner ring
      ctx.globalAlpha = alpha * 0.8;
      ctx.strokeStyle = '#ffa';
      ctx.lineWidth = 2 * alpha;
      ctx.beginPath();
      ctx.arc(cx2, cy2, Math.max(2, currentRadius * 0.55), 0, PI2);
      ctx.stroke();
    } else if (pt.type === 'shard') {
      drawShardParticle(ctx, pt, pxx, pyy, alpha);
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x - cx, pt.y - cy, pt.radius * alpha, 0, PI2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  if (pixParts) endPixelLayer();

  // --- Floating texts ---
  ctx.font = 'bold 14px Arial';
  ctx.textAlign = 'center';
  const dmgNums = showDmgNumbers();
  for (const ft of g.floatingTexts) {
    if (ft.kind === 'dmg' && !dmgNums) continue;   // damage toggle hides dealt
    const alpha = clamp(ft.life / ft.maxLife, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x - cx, ft.y - cy);
  }
  ctx.globalAlpha = 1;

  // --- Darkness + vignette ---
  if (GFX.lightMode > 0) {
    collectFxLights(cx, cy, w, h);
    drawLighting(cx, cy, w, h);
    drawFxGlow();
  } else {
    // Cheap flat darkness instead of the dynamic lighting layer (also tweened
    // across biome boundaries via smoothBiomeDarkColor)
    ctx.fillStyle = smoothBiomeDarkColor();
    ctx.fillRect(0, 0, w, h);
  }
  // Ambient sun/moon wash: a faint full-screen tint in the current biome's
  // light colour on top of the darkness, so cold wedges read moon-washed and
  // hot wedges read sun-drenched even in cheap-light mode. Blended smoothly
  // across the weight map so it never snaps in the blend ring.
  const ambWash = ambientTintBlend();
  if (ambWash) {
    const a = Math.min(0.08, 0.04 + ambWash.strength * 0.2);
    ctx.fillStyle = `rgba(${ambWash.r | 0},${ambWash.g | 0},${ambWash.b | 0},${a})`;
    ctx.fillRect(0, 0, w, h);
  }
  // Cached full-screen vignette (rebuilt only on resize)
  // Biome-tinted vignette at max quality (same cost as the plain one).
  if (!drawBiomeVignette(w, h)) ctx.drawImage(vignetteSprite(w, h), 0, 0, w, h);
  drawFilmGrain(w, h);

  // --- Damage-taken feedback: red edge vignette, bright when just hit ---
  // Drawn AFTER the world so it tints the whole screen but stays under the HUD.
  const hf = g.player.hurtFlash || 0;
  if (hf > 0.02) {
    const rg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.72);
    rg.addColorStop(0, 'rgba(200,10,20,0)');
    rg.addColorStop(1, `rgba(210,16,28,${0.62 * hf})`);
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
  }

  // --- Weather overlays (falling precipitation + taiga gust streaks) ---
  drawStormOverlay();
  drawGustOverlay();

  // Navigation is drawn above lighting, trees and weather, so it cannot be hidden.
  drawBossCompass(cx, cy, w, h);

  // --- Guardian boss bar (when a biome heart is being defended) ---
  drawGuardianBossBar();
  drawFinalBossBar();
  drawRunEventBanner();

  // --- Touch joystick (screen space: unaffected by the mobile world zoom) ---
  drawTouchJoystick(g);
}

// Floating touch stick, drawn in CSS pixels on top of the frame. Before the
// first touch of a run a faint ghost stick in the lower-left shows where to
// put the thumb.
function drawTouchJoystick(g) {
  const j = g.joystick;
  const showHint = IS_MOBILE && !g.touchUsed && !g.paused && g.time < 12000;
  if (!j.active && !showHint) return;
  const s = DPR * GFX.pixelScale;
  ctx.save();
  ctx.setTransform(s, 0, 0, s, 0, 0);
  if (j.active) {
    const r = j.maxRadius;
    const stickX = j.baseX + j.dx * r;
    const stickY = j.baseY + j.dy * r;
    ctx.fillStyle = 'rgba(8,12,22,0.28)';
    ctx.beginPath(); ctx.arc(j.baseX, j.baseY, r, 0, PI2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Direction wedge on the rim, brighter as the stick is pushed further.
    const mag = Math.hypot(j.dx, j.dy);
    if (mag > 0.05) {
      const a = Math.atan2(j.dy, j.dx);
      ctx.strokeStyle = `rgba(255,224,160,${(0.35 + 0.5 * mag).toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(j.baseX, j.baseY, r, a - 0.45, a + 0.45); ctx.stroke();
    }
    const kr = Math.max(18, r * 0.42);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(stickX, stickY, kr * 1.35, 0, PI2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath(); ctx.arc(stickX, stickY, kr, 0, PI2); ctx.fill();
  } else {
    const r = joystickRadius();
    const cssW = VIEW_W * VIEW_ZOOM, cssH = VIEW_H * VIEW_ZOOM;
    const x = Math.min(cssW * 0.25, 40 + r * 1.6), y = cssH - r - Math.max(70, cssH * 0.12);
    const pulse = 0.5 + 0.5 * Math.sin(g.time * 0.004);
    ctx.globalAlpha = 0.55 + 0.25 * pulse;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.arc(x, y, r, 0, PI2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(x + Math.sin(g.time * 0.003) * r * 0.45, y, r * 0.4, 0, PI2); ctx.fill();
    ctx.fillStyle = '#f1dfbb';
    ctx.font = 'bold 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
    ctx.fillText('Drag anywhere to move', x, y + r + 22);
  }
  ctx.restore();
}
