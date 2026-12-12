// ============================================================
// RENDER LAYER: Animated terrain, heart statues, signposts, boss compass and portals
// (split from the former js/13-render.js; files 13a-13f load in order
// and share globals exactly as the single file did)
// ============================================================
var WATER_PULSE_PAL = {
  [HAZARD_WATER]: { patch: '125,195,205',   rip: '185,225,230', rip2: '210,240,242', glint: '225,248,248', breathe: '145,205,215' },
  [HAZARD_SWAMP]: { patch: '110,155,70',    rip: '165,190,100', rip2: '185,200,115', glint: '210,225,145', breathe: '135,165,85'  },
  [HAZARD_ICE]:   { patch: '140,200,235',   rip: '200,235,250', rip2: '215,242,255', glint: '235,248,255', breathe: '150,205,235' },
  [HAZARD_SNOW]:  { patch: '218,233,248',   rip: '233,244,255', rip2: '240,248,255', glint: '248,252,255', breathe: '213,228,248' }
};

function drawWaterMirrorPulse(sx, sy, hz, t, pal) {
  const wx = hz.x;
  const wy = hz.y;
  const time = t * 0.00032;

  // Several slow waves with different directions/frequencies.
  const w1 = Math.sin(wx * 0.050 + wy * 0.018 + time * 2.0);
  const w2 = Math.sin(wx * 0.027 - wy * 0.041 - time * 1.25);
  const w3 = Math.sin(wx * 0.073 + wy * 0.031 + time * 1.7);

  // Soft moving water patch
  const patch = (w1 + w2) * 0.5;
  if (patch > 0.25) {
    const alpha = 0.025 + (patch - 0.25) * 0.035;
    ctx.fillStyle = `rgba(${pal.patch},${alpha})`;
    ctx.fillRect(sx + 4 + w2 * 2, sy + 5 + w1 * 2, 8, 3);
  }

  // Small irregular ripple
  const ripple = Math.sin(wx * 0.085 + wy * 0.037 - time * 2.8);
  if (ripple > 0.62) {
    const alpha = (ripple - 0.62) * 0.13;
    ctx.fillStyle = `rgba(${pal.rip},${alpha})`;
    ctx.fillRect(sx + 5 + w1 * 2, sy + 11 + w2 * 2, 4 + Math.floor((ripple - 0.62) * 4), 1);
  }

  // Second small ripple
  const ripple2 = Math.sin(wx * 0.041 - wy * 0.067 + time * 1.9);
  if (ripple2 > 0.72) {
    ctx.fillStyle = `rgba(${pal.rip2},${(ripple2 - 0.72) * 0.11})`;
    ctx.fillRect(sx + 18 + w2 * 2, sy + 20 + w1, 3, 1);
  }

  // Moving specular glint (modulo kept in range so negative world coords on
  // the west/north sides never draw off the tile).
  const glint = Math.sin(wx * 0.019 + wy * 0.031 + time * 1.35);
  if (glint > 0.90) {
    ctx.fillStyle = `rgba(${pal.glint},0.20)`;
    const gx = sx + (((wx * 0.13 + t * 0.002) % (TILE - 3)) + (TILE - 3)) % (TILE - 3);
    const gy = sy + (((wy * 0.09 + Math.sin(time + wx) * 3) % (TILE - 2)) + (TILE - 2)) % (TILE - 2);
    ctx.fillRect(gx, gy, 2, 1);
    if (glint > 0.96) ctx.fillRect(gx + 3, gy, 2, 1);
  }

  // Very subtle breathing: almost invisible global shimmer.
  const breathe = 0.5 + 0.5 * Math.sin(wx * 0.018 + wy * 0.014 + time * 0.7);
  if (breathe > 0.78) {
    ctx.fillStyle = `rgba(${pal.breathe},${(breathe - 0.78) * 0.035})`;
    ctx.fillRect(sx + 8, sy + 26, 6, 1);
  }
}

// Animated surface effects on hazard tiles (drawn above the baked floor but
// below units), so lava bubbles and the unified water shimmer feel alive.
function drawTerrainAnimated(cx, cy, w, h) {
  const g = game;
  const firstCx = Math.floor(cx / CHUNK_PX) - 1;
  const firstCy = Math.floor(cy / CHUNK_PX) - 1;
  const lastCx = Math.floor((cx + w) / CHUNK_PX) + 1;
  const lastCy = Math.floor((cy + h) / CHUNK_PX) + 1;
  for (let ccy = firstCy; ccy <= lastCy; ccy++) {
    for (let ccx = firstCx; ccx <= lastCx; ccx++) {
      const list = getChunkHazards(ccx, ccy);
      for (const hz of list) {
        const sx = hz.x - cx, sy = hz.y - cy;
        if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;
        const t = g.time;
        if (hz.type === HAZARD_LAVA) {
          const b1 = (t * 0.02 + hz.ph) % 100;
          ctx.fillStyle = 'rgba(255,170,50,0.55)';
          ctx.beginPath();
          ctx.arc(sx + Math.sin(t * 0.004 + hz.ph) * 5, sy - b1 * 0.06, 2.2, 0, PI2);
          ctx.fill();
          const b2 = (t * 0.013 + hz.ph * 3) % 100;
          ctx.fillStyle = 'rgba(255,120,30,0.4)';
          ctx.beginPath();
          ctx.arc(sx - Math.sin(t * 0.005 + hz.ph * 7) * 4, sy - b2 * 0.07, 1.6, 0, PI2);
          ctx.fill();
        } else if (hz.type === HAZARD_WATER || hz.type === HAZARD_SWAMP ||
                   hz.type === HAZARD_ICE || hz.type === HAZARD_SNOW) {
          // Same continuous world-coord water animation for every mirror,
          // tinted per biome.
          drawWaterMirrorPulse(sx, sy, hz, t, WATER_PULSE_PAL[hz.type] || WATER_PULSE_PAL[HAZARD_WATER]);
        }
      }
    }
  }
}

// Biome treasure chests: a golden chest floats at the heart of each climate
// wedge; the lid lifts open as the player stands on it, and the biome's
// signature weapon glows above as a colored gem.
// Weapon colors may be 3-digit hex shorthand (e.g. '#8ff'); expand them to an
// rgba() string so alpha-aware gradients stay valid.
function hexToRgba(hex, a) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function drawStatues(cx, cy, w, h) {
  const g = game;
  const t = g.time;
  const iconSize = 72;
  for (const id of BIOME_IDS) {
    const def = BIOME_DEFS[id];
    if (!def.weapon) continue;
    const pos = chestPos(id);
    const sx = pos.x - cx, sy = pos.y - cy;
    if (sx < -90 || sx > w + 90 || sy < -110 || sy > h + 90) continue;
    const opened = heartCleared(id);
    const gA = g.guardian && g.guardian.biomeId === id;   // this heart is mid-fight
    const wDef = WEAPON_DEFS[def.weapon];
    const ph = BIOME_IDS.indexOf(id) * 13;

    // Coloured aura in the weapon's own hue so the treasure reads through the
    // darkness; a GUARDIAN-awakened heart glows angry red instead.
    const glowR = opened ? 30 : 42;
    const glow = ctx.createRadialGradient(sx, sy - 8, 2, sx, sy - 8, glowR);
    if (gA) {
      glow.addColorStop(0, 'rgba(255,80,60,0.5)');
    } else {
      glow.addColorStop(0, opened
        ? 'rgba(210,180,255,0.14)'
        : hexToRgba(wDef.color, 0.38 + 0.1 * Math.sin(t * 0.005 + ph)));
    }
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy - 8, glowR, 0, PI2);
    ctx.fill();

    // Dim light beam above a sealed statue — a beacon that reveals the
    // treasure from far away as you explore the wedge.
    if (!opened && !gA) {
      const dp = Math.hypot(pos.x - g.player.x, pos.y - g.player.y);
      if (dp < 1100) {
        const ba = clamp(1.2 - dp / 1100, 0, 1) * 0.3;
        const beamH = 120;
        const beam = ctx.createLinearGradient(sx, sy - 30, sx, sy - 30 - beamH);
        beam.addColorStop(0, hexToRgba(wDef.color, ba));
        beam.addColorStop(1, hexToRgba(wDef.color, 0));
        ctx.fillStyle = beam;
        ctx.fillRect(sx - 2.5, sy - 30 - beamH, 5, beamH);
      }
    }

    // Progressive awaken ring: an arc that fills as THIS heart's own 30s
    // countdown winds down, then pulses "ready" — approach the statue to
    // actually spawn the boss and unlock the weapon. The countdown only runs
    // within 600px of the statue and resets if the player walks farther away.
    if (!opened && !gA) {
      const hpt = (g.heartTimers && g.heartTimers[id] != null)
        ? g.heartTimers[id] : HEART_WAKE_MS;
      const p = clamp(1 - hpt / HEART_WAKE_MS, 0, 1);
      const rr = 46 + Math.sin(t * 0.005 + ph) * 2;
      ctx.strokeStyle = 'rgba(120,220,255,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy - 14, rr, -Math.PI / 2, -Math.PI / 2 + PI2 * p);
      ctx.stroke();
      if (p >= 1) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 0.008 + ph);
        ctx.strokeStyle = `rgba(120,220,255,${(0.35 + 0.45 * pulse).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy - 14, rr + 8 + pulse * 5, 0, PI2);
        ctx.stroke();
      }
      // Wake countdown: seconds until this guardian may awaken and you can
      // fight it to unlock the weapon. Ticks from 30 down to "ready".
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = p < 1
        ? 'rgba(150,225,255,0.9)'
        : `rgba(120,225,255,${(0.6 + 0.4 * pulse).toFixed(2)})`;
      ctx.fillText(p < 1
        ? Math.max(1, Math.ceil(hpt / 1000)) + 's'
        : '\u2022 READY',
        sx, sy + 40);
    }

    // Ground shadow + pedestal slab anchoring the floating statue
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 6, 22, 6, 0, 0, PI2);
    ctx.fill();
    ctx.fillStyle = opened ? '#2a2320' : '#3d3f4a';
    ctx.fillRect(sx - 14, sy + 2, 28, 4);
    ctx.fillStyle = opened ? '#35302c' : '#565b6b';
    ctx.fillRect(sx - 14, sy + 6, 28, 3);
    ctx.fillStyle = opened ? '#1b1816' : '#22242d';
    ctx.fillRect(sx - 14, sy - 1, 28, 3);

    // Cleared heart: a swirling warp portal instead of the statue.
    if (opened) {
      drawPortal(sx, sy - 14 + Math.sin(t * 0.002 + ph) * 3, t, ph);
      // Charge ring while the player stands on the portal
      const wc = clamp((g.warpCharges[id] || 0) / WARP_CHARGE_MS, 0, 1);
      if (wc > 0 && wc < 1) {
        ctx.strokeStyle = '#ffd24d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy - 14, 42, -Math.PI / 2, -Math.PI / 2 + PI2 * wc);
        ctx.stroke();
      }
      continue;
    }

    // The biome weapon as a big floating pixel-art statue
    const bobY = sy - 18 + Math.sin(t * 0.002 + ph) * 4;
    const tilt = Math.sin(t * 0.0009 + ph) * 0.06;
    const img = pixelIconImage('w', def.weapon);
    ctx.save();
    ctx.translate(sx, bobY);
    ctx.rotate(tilt);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -iconSize / 2, -iconSize / 2, iconSize, iconSize);
    } else {
      // Fallback while the pixel icon decodes: a glowing weapon-coloured gem
      ctx.fillStyle = wDef.color;
      ctx.beginPath();
      ctx.moveTo(0, -iconSize * 0.3);
      ctx.lineTo(iconSize * 0.25, 0);
      ctx.lineTo(0, iconSize * 0.3);
      ctx.lineTo(-iconSize * 0.25, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = true;
    ctx.restore();

    // A guardian-marked heart throbs red on its awakened seal
    if (gA) {
      const pr = 30 + Math.sin(t * 0.008 + ph) * 3;
      ctx.strokeStyle = 'rgba(255,80,60,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy - 14, pr, t * 0.004 + ph, t * 0.004 + ph + PI2);
      ctx.stroke();
    }

    // Idle sparkles on a sealed statue
    if (!gA && Math.sin(t * 0.003 + ph) > 0.45) {
      ctx.fillStyle = 'rgba(255,240,190,0.7)';
      ctx.fillRect(sx + 10 + Math.sin(t * 0.005 + ph * 2) * 5, sy - 26, 2, 2);
    }
  }

  // RUINS SPAWN ring: the starting heart is BIOME_CORE which carries no weapon,
  // so the cleared-weapon loop above never draws a portal on it. Once any warp
  // is unlocked the spawn becomes a real portal too — same ring, same charge
  // arc, standing on it (after stepping off) re-opens the menu.
  let anyWarpR = false;
  for (const sid of BIOME_IDS) {
    if (BIOME_DEFS[sid].weapon && heartCleared(sid)) { anyWarpR = true; break; }
  }
  if (anyWarpR) {
    const spoX = 8 * TILE + TILE / 2, spoY = 8 * TILE + TILE / 2;
    // Convert world -> screen like every other world-space draw: missing this
    // subtraction used to pin the ring to the viewport, so it "followed" the
    // player around the screen instead of sitting on the ruins floor.
    const spsx = spoX - cx, spsy = spoY - cy;
    if (Math.abs(spsx) < w + 90 && Math.abs(spsy) < h + 90) {
      const phS = seed2(8, 8) * PI2;
      // Ground shadow + pedestal slab anchoring the ring to the floor
      ctx.fillStyle = 'rgba(0,0,0,0.30)';
      ctx.beginPath();
      ctx.ellipse(spsx, spsy + 8, 22, 6, 0, 0, PI2);
      ctx.fill();
      ctx.fillStyle = '#2a2320';
      ctx.fillRect(spsx - 14, spsy + 4, 28, 4);
      ctx.fillStyle = '#35302c';
      ctx.fillRect(spsx - 14, spsy + 8, 28, 3);
      ctx.fillStyle = '#1b1816';
      ctx.fillRect(spsx - 14, spsy + 1, 28, 3);
      // Portal resting on the ground, gentle breathe only
      drawPortal(spsx, spsy + Math.sin(t * 0.002 + phS) * 2, t, phS);
      const wcS = clamp((g.warpCharges.spawn || 0) / WARP_CHARGE_MS, 0, 1);
      if (wcS > 0 && wcS < 1) {
        ctx.strokeStyle = '#ffd24d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(spsx, spsy, 42, -Math.PI / 2, -Math.PI / 2 + PI2 * wcS);
        ctx.stroke();
      }
    }
  }
}

// ============================================================
// SPAWN SIGNPOSTS — wooden signs to the eight biome hearts
// ============================================================
// Eight wooden signs ring the ruins spawn. Each is labelled with a climate and
// points outward along that wedge's sector centre (north = screen up) — the
// heading you follow to reach its heart, where a Guardian sleeps over the
// sealed biome weapon. The arrow turns gold once that heart has been purified.
function drawSpawnSignposts(cx, cy, w, h) {
  const g = game;
  const t = g.time;
  const SX = 8 * TILE + TILE / 2;
  const SY = 8 * TILE + TILE / 2;
  const R = 92;
  const boardH = 16;
  const halfH = boardH / 2;
  for (let k = 0; k < 8; k++) {
    const id = BIOME_IDS[k];
    const def = BIOME_DEFS[id];
    if (!def.weapon) continue;
    const ca = -Math.PI / 2 + k * Math.PI / 4;   // wedge centre angle
    const dx = Math.cos(ca), dy = Math.sin(ca);
    const bx = SX + dx * R - cx;
    const by = SY + dy * R - cy;

    // Board sized to its name: a cleared biome reserves a left-hand zone for
    // the gold check so long names like "FROZEN GRASS" never collide with it.
    ctx.font = 'bold 9px "Segoe UI", sans-serif';
    const name = def.name.toUpperCase();
    const textW = ctx.measureText(name).width;
    const cleared = heartCleared(id);
    const checkZone = cleared ? 14 : 0;
    const boardW = Math.ceil(textW) + checkZone + 12;
    const halfW = boardW / 2;
    const textCx = bx + checkZone / 2;
    if (bx < -boardW || bx > w + boardW || by < -60 || by > h + 60) continue;

    // Ground shadow + post
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(bx, by + halfH + 6, 9, 3.5, 0, 0, PI2);
    ctx.fill();
    ctx.fillStyle = '#33251a';
    ctx.fillRect(bx - 2, by, 4, halfH + 8);
    ctx.fillStyle = '#573d26';
    ctx.fillRect(bx - 1, by, 2, halfH + 8);

    // Board
    ctx.fillStyle = '#3a2a1c';
    ctx.fillRect(bx - halfW - 1, by - halfH - 1, boardW + 2, boardH + 2);
    ctx.fillStyle = '#8a6238';
    ctx.fillRect(bx - halfW, by - halfH, boardW, boardH);
    ctx.fillStyle = 'rgba(255,232,190,0.20)';
    ctx.fillRect(bx - halfW, by - halfH, boardW, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(bx - halfW, by + halfH - 2, boardW, 2);

    // Biome name (with a dark drop shadow for legibility); shifted right to
    // clear the reserved check zone on cleared boards.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#241a10';
    ctx.fillText(name, textCx + 0.5, by + 1.5);
    ctx.fillStyle = '#f3e6c8';
    ctx.fillText(name, textCx, by + 1);

    // Purified biome: a gold check mark on the board's left edge
    if (cleared) {
      const qx = bx - halfW + 9, qy = by + 1;
      ctx.save();
      ctx.strokeStyle = '#ffd24d';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(qx - 3.5, qy);
      ctx.lineTo(qx - 1, qy + 3);
      ctx.lineTo(qx + 4, qy - 3.5);
      ctx.stroke();
      ctx.restore();
    }

    // Outward arrow, tinted with the biome colour (gold once purified)
    const off = (Math.abs(dx) > 0.5 ? halfW : halfH) + 9;
    const ax2 = bx + dx * off, ay2 = by + dy * off;
    ctx.save();
    ctx.translate(ax2, ay2);
    ctx.rotate(ca);
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 0.004 + k * 1.7);
    ctx.fillStyle = cleared ? '#ffd24d' : def.color;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-5, -6.5);
    ctx.lineTo(-5, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

// ============================================================
// BOSS COMPASS — a large corona with edge arrows to the nearest hearts
// ============================================================
// A big translucent corona is drawn around the player, its rim marking the
// eight climate wedges (tinted per biome, dimmed once purified). The two nearest
// biome hearts have labeled arrows at the screen edge, with the closest larger.
// A nearby unfinished shrine has a distinct gold marker (1 tile = 1 m). The rim is
// a fixed compass (north = up); the arrows use the true bearing from the
// player, so they stay correct wherever you wander.
function compassEdgeTips(targets,px,py,w,h){
  const tips=[];
  for(const target of targets){
    const dx=Math.cos(target.ca),dy=Math.sin(target.ca),inset=6;let distance=Infinity;
    if(dx>1e-6)distance=Math.min(distance,(w-inset-px)/dx);
    else if(dx<-1e-6)distance=Math.min(distance,(inset-px)/dx);
    if(dy>1e-6)distance=Math.min(distance,(h-inset-py)/dy);
    else if(dy<-1e-6)distance=Math.min(distance,(inset-py)/dy);
    if(!Number.isFinite(distance)||distance<0)distance=0;
    let x=px+dx*distance,y=py+dy*distance;
    const collides=(cx,cy)=>tips.some(p=>Math.hypot(p.x-cx,p.y-cy)<54);
    if(collides(x,y)){
      const vertical=x<=inset+1||x>=w-inset-1,baseX=x,baseY=y;let found=false;
      for(let step=1;step<=6&&!found;step++)for(const sign of [1,-1]){
        const nextX=vertical?baseX:Math.max(inset,Math.min(w-inset,baseX+sign*step*60));
        const nextY=vertical?Math.max(inset,Math.min(h-inset,baseY+sign*step*60)):baseY;
        if(!collides(nextX,nextY)){x=nextX;y=nextY;found=true;break;}
      }
    }
    tips.push({x,y});
  }
  return tips;
}

function drawBossCompass(cx, cy, w, h) {
  const g = game;
  const t = g.time;
  const ia = (typeof g.renderAlpha === 'number') ? g.renderAlpha : 0;
  const plx = (typeof g._rpPx === 'number') ? lerp(g._rpPx, g.player.x, ia) : g.player.x;
  const ply = (typeof g._rpPy === 'number') ? lerp(g._rpPy, g.player.y, ia) : g.player.y;
  const px = plx - cx, py = ply - cy;

  // All biome hearts are geographic destinations, including purified ones.
  const all = [];
  for (let k = 0; k < 8; k++) {
    const id = BIOME_IDS[k];
    const def = BIOME_DEFS[id];
    if (!def.weapon) continue;
    const pos = chestPos(id);
    const dx = pos.x - plx, dy = pos.y - ply;
    all.push({
      id, def,
      sa: -Math.PI / 2 + k * Math.PI / 4,   // fixed compass heading of the wedge
      ca: Math.atan2(dy, dx),               // true bearing from the player
      cleared: heartCleared(id),
      d: Math.hypot(dx, dy)
    });
  }
  // The compass describes geography, including already purified biomes.
  const targets = all.slice().sort((a, b) => a.d - b.d).slice(0,2);
  if(typeof nearbyShrineTargets==='function'){
    const nearby=nearbyShrineTargets(plx,ply)[0];
    if(nearby)targets.push({id:'shrine:'+nearby.id,shrine:true,d:nearby.d,def:{name:'Shrine',color:'#edd397'},ca:Math.atan2(nearby.event.y-ply,nearby.event.x-plx)});
  }

  const R = Math.min(w, h) * 0.46;         // a big corona, near the screen edge
  const pulse = 0.5 + 0.5 * Math.sin(t * 0.004);

  ctx.save();

  // Corona rim + fixed wedge ticks.
  ctx.globalAlpha = 0.30;
  ctx.strokeStyle = 'rgba(225,228,238,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py, R, 0, PI2); ctx.stroke();
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 3;
  for (const e of all) {
    const c = Math.cos(e.sa), s = Math.sin(e.sa);
    ctx.strokeStyle = e.cleared ? 'rgba(120,122,132,0.5)' : e.def.color;
    ctx.beginPath();
    ctx.moveTo(px + c * (R - 16), py + s * (R - 16));
    ctx.lineTo(px + c * R, py + s * R);
    ctx.stroke();
  }

  // Two biome bearings, plus the nearest optional shrine within 1200 pixels.
  const labelRects=[];
  const n = targets.length;
  const edgeTips=compassEdgeTips(targets,px,py,w,h);
  for (let i = n - 1; i >= 0; i--) {
    const e = targets[i];
    const dx = Math.cos(e.ca), dy = Math.sin(e.ca);
    const primary = i === 0;
    const shrine = !!e.shrine;
    const L = shrine ? 24 : primary ? 46 : 32;            // arrow length, tip toward the edge
    const W = shrine ? 10 : primary ? 17 : 12;            // arrow half-width

    // Secondary markers slide along the edge when bearings overlap.
    const tipx=edgeTips[i].x,tipy=edgeTips[i].y;
    const ax = tipx - dx * L, ay = tipy - dy * L;

    // Guide line from the corona out to the arrow.
    ctx.globalAlpha = primary ? 0.35 : 0.18;
    ctx.strokeStyle = e.def.color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + dx * R, py + dy * R);
    ctx.lineTo(ax, ay);
    ctx.stroke();

    // The arrow itself.
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(e.ca);
    ctx.globalAlpha = primary ? (0.7 + 0.3 * pulse) : 0.5;
    ctx.fillStyle = e.def.color;
    ctx.beginPath();
    if(shrine){
      ctx.moveTo(L,0);ctx.lineTo(L*.5,-W);ctx.lineTo(0,0);ctx.lineTo(L*.5,W);
    }else{
      ctx.moveTo(0,-W);ctx.lineTo(L,0);ctx.lineTo(0,W);ctx.lineTo(L*.4,0);
    }
    ctx.closePath();ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Every destination is labeled; keep boxes apart when bearings are close.
    {
      const txt = e.def.name.toUpperCase() + '  ' + Math.round(e.d / TILE) + 'm';
      ctx.font = 'bold 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(txt).width + 16;
      let lx = tipx - dx * (L + 22);
      let ly = tipy - dy * (L + 22);
      lx = Math.max(tw / 2 + 8, Math.min(w - tw / 2 - 8, lx));
      ly = Math.max(12, Math.min(h - 12, ly));
      const overlaps=(x,y)=>labelRects.some(r=>Math.abs(x-r.x)<(tw+r.w)/2+6&&Math.abs(y-r.y)<25);
      if(overlaps(lx,ly)){
        const originalY=ly;let placed=false;
        for(let step=1;step<=8&&!placed;step++)for(const sign of [1,-1]){
          const candidate=Math.max(12,Math.min(h-12,originalY+sign*step*26));
          if(!overlaps(lx,candidate)){ly=candidate;placed=true;break;}
        }
      }
      labelRects.push({x:lx,y:ly,w:tw});
      ctx.globalAlpha = primary ? 0.95 : 0.85;
      ctx.fillStyle = 'rgba(10,12,18,0.78)';
      ctx.fillRect(lx - tw / 2, ly - 10, tw, 20);
      ctx.strokeStyle = e.def.color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lx - tw / 2, ly - 10, tw, 20);
      ctx.fillStyle = e.def.color;
      ctx.fillText(txt, lx, ly + 0.5);
    }
  }

  ctx.restore();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

// Swirling purple-gold warp portal rendered at a cleared heart.
function drawPortal(sx, sy, t, ph) {
  const k = t * 0.003 + ph;
  ctx.save();
  // soft under-glow
  const grd = ctx.createRadialGradient(sx, sy, 2, sx, sy, 54);
  grd.addColorStop(0, 'rgba(180,120,255,0.35)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.arc(sx, sy, 54, 0, PI2);
  ctx.fill();
  // spinning rings (gold + violet counter-rotate)
  for (let ring = 0; ring < 2; ring++) {
    const a = ring === 0 ? k : -k * 1.3;
    ctx.strokeStyle = ring === 0 ? 'rgba(255,210,110,0.65)' : 'rgba(190,120,255,0.5)';
    ctx.lineWidth = ring === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 34 - ring * 6, 26 - ring * 4, a, 0, PI2);
    ctx.stroke();
  }
  // center vortex
  const vg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 20);
  vg.addColorStop(0, 'rgba(255,235,170,0.9)');
  vg.addColorStop(0.6, 'rgba(150,90,255,0.45)');
  vg.addColorStop(1, 'rgba(90,40,180,0)');
  ctx.fillStyle = vg;
  ctx.beginPath();
  ctx.arc(sx, sy, 20 + Math.sin(t * 0.006 + ph) * 3, 0, PI2);
  ctx.fill();
  ctx.restore();
}
