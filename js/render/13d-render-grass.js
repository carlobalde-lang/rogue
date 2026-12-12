// ============================================================
// RENDER LAYER: Wind grass overlay and trample (grass trail) state
// (split from the former js/13-render.js; files 13a-13f load in order
// and share globals exactly as the single file did)
// ============================================================
// ============================================================
// WIND GRASS - animated grass overlay
// ============================================================
// The dark blades of every grass mat stay baked inside the chunk canvases;
// this pass re-draws the exact thin LIGHT blades the bake would have stamped
// (same per-tile seed and formula) and bends them with a slow travelling wind,
// so the only moving grass on screen is the very same grass the bake owns - no
// extra blades, no new tufts. Because the chunk bake skips its light pass
// (skipLight), each blade exists exactly once and simply leans as the wind
// passes.
//
// Cost model: per grass tile the light blades are cached once (a handful of
// numbers), then rebuilt every frame into per-type Path2D paths with the wind
// bend added to the tips. Screen-wide that is a few tens of thousands of segment
// ops and a handful of strokes - no sprites, no transforms, trivial cache memory.
// glint = brighter stem tint used while the wind folds a blade to its max:
// the low-sun light catching the leaned tips (light/shadow wave accent).
const GRASS_WIND_TYPES = [
  { id: 'icegrass',     dark: '#6f93b8', light: '#c2ddf5', glint: '#eef9ff', base: 15, vari: 10, lean: 5,  wind: [0.9, 0.1, 0.85] },
  { id: 'savgrass',     dark: '#7a5a20', light: '#9d752a', glint: '#d2a542', base: 18, vari: 12, lean: 6,  wind: [0.98, -0.2, 1.1] },
  { id: 'tallgrass',    dark: '#4c5a1e', light: '#6c8529', glint: '#a0c55a', base: 20, vari: 14, lean: 7,  wind: [1, 0, 0.9] },
  { id: 'thickgrass',   dark: '#2e5a22', light: '#4a8530', glint: '#86d66a', base: 24, vari: 14, lean: 6,  nL: 11, nD: 14, wind: [0.95, 0.1, 0.85] },
  { id: 'swampgrass',   dark: '#3a4020', light: '#50591f', glint: '#9fb54f', base: 26, vari: 14, lean: 7,  nL: 11, nD: 14, wind: [0.75, 0.25, 0.55] },
  { id: 'canyongrass',  dark: '#7a5738', light: '#a1764e', glint: '#c69260', base: 10, vari: 6,  lean: 4,  wind: [1, 0, 1.4] },
  { id: 'prairiegrass', dark: '#142a12', light: '#2a5224', glint: '#5c9445', base: 42, vari: 18, lean: 10, nL: 28, nD: 36, dw: 5, lw: 2.5, wind: [0.98, 0.2, 1.25] }
];
const GRASS_WIND_IDX = {};
for (let i = 0; i < GRASS_WIND_TYPES.length; i++) GRASS_WIND_IDX[GRASS_WIND_TYPES[i].id] = i;

// Wind strength (-1..1): one slow travelling wave sweeping toward +x (left to
// right on screen - a full wave crosses the 3.4k px screen in ~40s) plus two
// very low-frequency organic layers so neighbouring tiles are never in unison.
// t in ms.
// Player grass trail: radius and bend strength of each walk push. Read by the
// WG shader and the 2D fallback; the trail itself is fed by updatePlayer into
// game.grassPushes (x,y + z,w = directional force, decaying over ~1s).
const GRASS_PUSH_R = 12;
const GRASS_PUSH_STR = 0.8;

// Persistent trample mask: the player's walk leaves a permanent flattened path
// (direction + soft radial amount) that never springs back, unlike the live
// pushes above. Layout mirrors the animated blades: TRAMPLE_CELL world-px per
// mask texel, mask tiles of TRAMPLE_A x TRAMPLE_A cells cached as RGBA
// Uint8ClampedArray (R = amount, G/B = direction * amount, 255 in alpha).
// updatePlayer stamps it; the WG shader samples it as a texture (bilinear ->
// smooth path edges) and the 2D fallback reads the same cells per blade.
const TRAMPLE_CELL = 4;
const TRAMPLE_A = TILE / TRAMPLE_CELL;
const GRASS_TRAMPLE_R = 12;
const GRASS_TRAMPLE_STR = 1.0;
const TRAMPLE_TILE_LR = IS_MOBILE ? 512 : 2048;
const trampleTiles = new Map();
let trampleRev = 0;

function mobileGrassInterval() { return GFX.level >= 2 ? 120 : 80; }

function updateMobileGrassTrail(player, dt) {
  // No work while stationary or while animated grass is disabled.
  if (!GFX.grass || Math.hypot(player.velX, player.velY) < 20) return;
  player._grassTrailMs = (player._grassTrailMs || 0) + dt;
  if (player._grassTrailX === undefined) {
    player._grassTrailX = player.x; player._grassTrailY = player.y;
    player._grassTrailMs = mobileGrassInterval();
  }
  if (player._grassTrailMs < mobileGrassInterval()) return;
  const dx = player.x - player._grassTrailX, dy = player.y - player._grassTrailY;
  const distance = Math.hypot(dx, dy);
  if (distance < 3) return;
  player._grassTrailMs = 0;
  const tile = getTile(player.x, player.y);
  if (tile !== T_TALLGRASS && !BIOME_GRASS[owningBiomeAt(player.x, player.y)]) {
    player._grassTrailX = player.x; player._grassTrailY = player.y;
    return;
  }
  const speed = Math.hypot(player.velX, player.velY), strength = Math.min(1, speed / 180);
  // Short connected stamps keep a continuous trail. Teleports never draw a line.
  const count = distance > 128 ? 1 : Math.min(3, Math.ceil(distance / 12));
  for (let i = 1; i <= count; i++) {
    const fraction = i / count;
    trampleStamp(player._grassTrailX + dx * fraction, player._grassTrailY + dy * fraction,
      player.velX / speed, player.velY / speed, strength);
  }
  player._grassTrailX = player.x; player._grassTrailY = player.y;
}

function getTrampleTile(tx, ty) {
  const key = tx + ',' + ty;
  let t = trampleTiles.get(key);
  if (t) return t;
  t = new Uint8ClampedArray(TRAMPLE_A * TRAMPLE_A * 4);
  trampleTiles.set(key, t);
  if (trampleTiles.size > TRAMPLE_TILE_LR) {
    trampleTiles.delete(trampleTiles.keys().next().value);
  }
  return t;
}

// Soft footprint stamp: writes the max radial envelope of a step into the cell
// grid. A stronger/newer sample also wins the direction, so the trail follows
// the last movement across a spot while the softer outer flanks of earlier
// passes stay as a faint "sfumatura" of the path edge. Never decays.
function trampleStamp(wx, wy, dx, dy, amt) {
  const tt = getTile(wx, wy);
  if (tt !== T_FLOOR && tt !== T_TREE && tt !== T_TALLGRASS) return;
  if (ownHazardAt(wx, wy) !== HAZARD_NONE) return;
  const invR2 = 1 / (GRASS_TRAMPLE_R * GRASS_TRAMPLE_R);
  const cx0 = Math.floor((wx - GRASS_TRAMPLE_R) / TRAMPLE_CELL);
  const cx1 = Math.floor((wx + GRASS_TRAMPLE_R) / TRAMPLE_CELL);
  const cy0 = Math.floor((wy - GRASS_TRAMPLE_R) / TRAMPLE_CELL);
  const cy1 = Math.floor((wy + GRASS_TRAMPLE_R) / TRAMPLE_CELL);
  const gd = (dx + 1) * 0.5 * amt, bd = (dy + 1) * 0.5 * amt;
  for (let cy = cy0; cy <= cy1; cy++) {
    const ddy = cy * TRAMPLE_CELL + TRAMPLE_CELL * 0.5 - wy;
    const my = ((cy % TRAMPLE_A) + TRAMPLE_A) % TRAMPLE_A;
    const ty = Math.floor(cy / TRAMPLE_A);
    for (let cx = cx0; cx <= cx1; cx++) {
      const ddx = cx * TRAMPLE_CELL + TRAMPLE_CELL * 0.5 - wx;
      const w = Math.exp(-(ddx * ddx + ddy * ddy) * invR2) * amt;
      if (w < 0.02) continue;
      const mx = ((cx % TRAMPLE_A) + TRAMPLE_A) % TRAMPLE_A;
      const t = getTrampleTile(Math.floor(cx / TRAMPLE_A), ty);
      const oi = (my * TRAMPLE_A + mx) * 4;
      // A newer step wins when its falloff is within ~2% of the stored amount
      // (so byte rounding / tiny offsets can't freeze the direction), then its
      // own direction takes over: the path follows the latest movement.
      if (w + 0.02 >= t[oi] / 255) {
        t[oi] = w * 255;
        t[oi + 1] = gd * 255;
        t[oi + 2] = bd * 255;
        t[oi + 3] = 255;
      }
    }
  }
  trampleRev++;
}

function grassWindBend(wx, wy, t, wd, wsp) {
  wd = wd || [1, 0]; wsp = wsp || 1;
  const ps = wx * 0.998 + wy * 0.063;            // shared crest axis: all types
  const pp = wy * 0.998 - wx * 0.063;            // synchronised wavefronts
  const wave = Math.sin(ps * 0.0030 - t * 0.00075);
  const ripp = Math.sin(ps * 0.0058 - t * 0.00030 + Math.sin(pp * 0.0055) * 1.7) * 0.5;
  const sway = Math.cos(ps * 0.0014 - t * 0.00018 + pp * 0.002) * 0.6;
  const osc = wave * 0.50 + ripp * 0.34 + sway * 0.16;
  return clamp(0.55 + osc * 0.45, 0, 1);           // global phase: synced for all types
}

// The per-tile mat hash, exactly as stampBiomeGrass computes it (from the chunk
// cell index rather than the flat tile coords) so the animated blades are the
// same blades the chunk bake would have stamped.
function tileMatSeed(tx, ty) {
  const lx = ((tx % CHUNK) + CHUNK) % CHUNK;
  const ly = ((ty % CHUNK) + CHUNK) % CHUNK;
  const cx = (tx - lx) / CHUNK, cy = (ty - ly) / CHUNK;
  return seed2(cx * CHUNK + lx * 57 + 3, cy * CHUNK + ly * 41 + 11);
}

// The light blades of one grass tile - same seed, same counts and geometry as
// drawPropTile's grassMat light pass. Returns null where the bake lays no grass
// (walls, hazards, desert/canyon gaps).
const grassLightCache = new Map();
// Big enough to hold every visible tile (a 3.4k x 1.3k screen spans ~4600 tiles)
// plus scroll slack, so a steady view never evicts its own blades.
// Must exceed the worst-case tile count in view at DPR2 (6880/D32*2542/32
// ≈ 17.6k plus 3-ring margin ≈ 20k) or the LR will thrash and re-bake the
// whole visible set every frame (that was the real 150 ms cost, not the 2D stroke).
const GRASS_WIND_LR = 30000;
function bakeGrassLight(tx, ty) {
  const wx = tx * TILE + TILE * 0.5, wy = ty * TILE + TILE * 0.5;
  if(isBiomeArena(wx,wy)|| (typeof scenerySpot==='function'&&scenerySpot(wx,wy)))return null;
  const tt = getTile(wx, wy);
  if (tt !== T_FLOOR && tt !== T_TREE && tt !== T_TALLGRASS) return null;
  if (ownHazardAt(wx, wy) !== HAZARD_NONE) return null;
  const gr = tileMatSeed(tx, ty);
  let gi, hgt;
  if (tt === T_TALLGRASS) {
    gi = GRASS_WIND_IDX.prairiegrass; hgt = 1;
  } else {
    const bm = owningBiomeAt(wx, wy);
    const gtype = BIOME_GRASS[bm];
    if (gtype === undefined) return null;        // desert stays still
    const temp = BIOME_TEMP[bm] || 0.6;
    if (gr >= (temp === 0.9 ? 0.07 : grassDensity(temp)) * (typeof grassPatchFactor==='function'?grassPatchFactor(tx,ty):1)) return null;
    gi = GRASS_WIND_IDX[gtype];
    if (gi === undefined) return null;           // no animated light pass for it
    hgt = temp === 0.9 ? 1 : grassHeight(temp);
  }
  const gt = GRASS_WIND_TYPES[gi];
  const rh = (k) => {
    const v = Math.sin(gr * 43758.5453 + k * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  };
  const lines = [], dlines = [];
  if (gi === GRASS_WIND_IDX.canyongrass) {
    // Isolated dry clumps: 3 absolute-size blades per clump, 1-2 clumps per tile
    // (mirror of drawPropTile's canyongrass branch).
    const cl = 1 + (rh(3) > 0.62 ? 1 : 0);
    for (let k = 0; k < cl; k++) {
      const cxx = 16 + (rh(4 + k * 5) - 0.5) * 22;
      const cyy = 7 + rh(8 + k * 7) * (TILE - 14);
      for (let i = 0; i < 3; i++) {
        lines.push({
          gx: cxx + (rh(37 + i + k * 23) - 0.5) * 8,
          grt: cyy,
          gh: 5 + rh(47 + i + k * 11) * 4,
          le: (rh(43 + i + k * 31) - 0.5) * 5
        });
      }
      for (let i = 0; i < 4; i++) {
        dlines.push({
          gx: cxx + (rh(11 + i + k * 13) - 0.5) * 10,
          grt: cyy,
          gh: 7 + rh(19 + i + k * 17) * 6,
          le: (rh(29 + i + k * 9) - 0.5) * 4
        });
      }
    }
  } else {
    const vs = 0.6 + gr * 0.8;                 // same size variation as the bake
    const nL = gt.nL || 10;
    for (let i = 0; i < nL; i++) {
      lines.push({
        gx: 16 + (rh(i + 41) - 0.5) * 34,      // root x inside the tile
        grt: rh(i + 59) * TILE,                // root depth (anywhere in tile)
        gh: (gt.base * 0.72 + rh(i + 53) * gt.vari) * vs * hgt,
        le: (rh(i + 67) - 0.5) * gt.lean * 0.7 // baked static lean
      });
    }
    const nD = gt.nD || 12;
    for (let i = 0; i < nD; i++) {
      dlines.push({
        gx: 16 + (rh(i + 1) - 0.5) * 34,
        grt: rh(i + 47) * TILE,
        gh: (gt.base + rh(i + 20) * gt.vari) * vs * hgt,
        le: (rh(i + 31) - 0.5) * gt.lean
      });
    }
  }
  // Compact: one flat Float32Array [gx,grt,gh,le, ...] keeps the cache small
  // (~200B/tile) and the per-frame rebuild loop linear without object reads.
  const d = new Float32Array(lines.length * 4);
  for (let i = 0; i < lines.length; i++) {
    const o = i * 4;
    d[o] = lines[i].gx; d[o + 1] = lines[i].grt; d[o + 2] = lines[i].gh; d[o + 3] = lines[i].le;
  }
  const dd = new Float32Array(dlines.length * 4);
  for (let i = 0; i < dlines.length; i++) {
    const o = i * 4;
    dd[o] = dlines[i].gx; dd[o + 1] = dlines[i].grt; dd[o + 2] = dlines[i].gh; dd[o + 3] = dlines[i].le;
  }
  return { gi, d, dd };
}

// Rebuild the cached light blades into per-type paths, bent by the wind (tips
// shift proportionally to their height, like a strand leaning). Each grass type
// gets two strokes: a normal one plus a "glint" one - blades folded far enough
// that their tip leans over catch a brighter tint, sweeping over the field as
// the wave crest passes (light/shadow accent).
const GRASS_GLINT_PX = 3;   // min tip displacement (px) before a blade glints
function drawGrassWind(cx, cy, w, h, t) {
  if (!GFX.grass) return;
  if (typeof WG !== 'undefined' && WG.ok) {
    wgRender(cx, cy, w, h, t);
    ctx.drawImage(WG.canvas, 0, 0, w, h);
    return;
  }
  const firstTx = Math.floor(cx / TILE) - 1, firstTy = Math.floor(cy / TILE) - 1;
  const lastTx = Math.floor((cx + w) / TILE) + 1, lastTy = Math.floor((cy + h) / TILE) + 1;
  const paths = new Map();
  for (let ty = firstTy; ty <= lastTy; ty++) {
    for (let tx = firstTx; tx <= lastTx; tx++) {
      if (GFX.level >= 2 && ((tx + ty) & 1)) continue;   // half density on weak machines
      const key = tx + ',' + ty;
      let ent = grassLightCache.get(key);
      if (ent === undefined) {
        ent = bakeGrassLight(tx, ty);
        grassLightCache.set(key, ent);
        if (grassLightCache.size > GRASS_WIND_LR) {
          grassLightCache.delete(grassLightCache.keys().next().value);
        }
      }
      if (!ent) continue;
      const wind = GRASS_WIND_TYPES[ent.gi].wind || [1, 0, 1];
      const bend = grassWindBend((tx & ~1) * TILE + TILE * 0.5 + 16, (ty & ~1) * TILE + TILE * 0.5 + 16, t, wind, wind[2]);
      const lit = bend <= 0.45 ? 0 : bend >= 0.75 ? 1 : ((bend - 0.45) / 0.3) * ((bend - 0.45) / 0.3) * (3 - 2 * ((bend - 0.45) / 0.3));
      const gust = 0.8 + 0.2 * Math.min(1.6, Math.max(0.4, wind[2]));
      const k = bend * 0.6 * (1 + lit * 1.6) * gust, fold = 1 - bend * 0.2;
      const wl = Math.sqrt(wind[0] * wind[0] + wind[1] * wind[1]) || 1;
      const lx = wind[0] / wl, ly = wind[1] / wl;
      const gP = typeof game !== 'undefined' && game && game.grassPushes ? game.grassPushes : null;
      let pvx = 0, pvy = 0;
      if (gP && gP.length) {
        const cx0 = tx * TILE + TILE * 0.5, cy0 = ty * TILE + TILE * 0.5;
        const invR2 = 1 / (GRASS_PUSH_R * GRASS_PUSH_R);
        for (let i = 0; i < gP.length && i < 40; i++) {
          const dx = cx0 - gP[i].x, dy = cy0 - gP[i].y;
          const w = Math.exp(-(dx * dx + dy * dy) * invR2);
          pvx += gP[i].z * w; pvy += gP[i].w * w;
        }
        pvx *= GRASS_PUSH_STR; pvy *= GRASS_PUSH_STR;
      }
      const ox = tx * TILE - cx, oy = ty * TILE - cy;
      const d = ent.d;
      // Persistent trample cells for this tile, when the walk ever flattened it.
      const tt = trampleTiles.get(tx + ',' + ty);
      for (let j = 0; j < d.length; j += 4) {
        const gx = d[j], grt = d[j + 1], gh = d[j + 2], le = d[j + 3];
        // Per-blade shade bucket (stable per blade, roughly balanced 0..4). Uses the
        // local blade geometry as a cheap, deterministic spread.
        const bkt = ((((gx | 0) * 7 + (grt | 0) * 13 + (gh | 0) * 31) % GRASS_TINT_LEVELS.length) + GRASS_TINT_LEVELS.length) % GRASS_TINT_LEVELS.length;
        const key = ent.gi * 11 + bkt * 2;
        let pn = paths.get(key);
        let pl = paths.get(key + 1);
        if (!pn) { pn = new Path2D(); paths.set(key, pn); }
        if (!pl) { pl = new Path2D(); paths.set(key + 1, pl); }
        const wx0 = ox + gx + (le + k * gh) * lx, wy0 = oy + grt - gh * fold + (le + k * gh) * ly;
        // Same mask the WG shader samples: R=amount, G/B=direction*amount.
        let tpx = 0, tpy = 0;
        if (tt) {
          const cix = (gx / TRAMPLE_CELL) | 0;
          const ciy = (grt / TRAMPLE_CELL) | 0;
          if (cix < TRAMPLE_A && ciy < TRAMPLE_A) {
            const oi = (ciy * TRAMPLE_A + cix) * 4;
            const a = tt[oi] / 255;
            if (a > 0) {
              tpx = (tt[oi + 1] / 255 * 2 - a) * GRASS_TRAMPLE_STR;
              tpy = (tt[oi + 2] / 255 * 2 - a) * GRASS_TRAMPLE_STR;
            }
          }
        }
        let txx = wx0 + (pvx + tpx) * gh, tyy = wy0 + (pvy + tpy) * gh - Math.hypot(pvx + tpx, pvy + tpy) * gh * 0.08;
        const len0 = Math.hypot(wx0 - ox - gx, wy0 - oy - grt);
        const len1 = Math.hypot(txx - ox - gx, tyy - oy - grt);
        if (len1 > len0 && len0 > 0.5) { txx = ox + gx + (txx - ox - gx) * len0 / len1; tyy = oy + grt + (tyy - oy - grt) * len0 / len1; }
        if (lit > 0.5) {
          pl.moveTo(ox + gx, oy + grt);
          pl.lineTo(txx, tyy);
        } else {
          pn.moveTo(ox + gx, oy + grt);
          pn.lineTo(txx, tyy);
        }
      }
    }
  }
  for (const entry of paths) {
    const key = entry[0];
    const gi = (key / 11) | 0;
    const glint = key & 1;
    const bkt = ((key >> 1) % GRASS_TINT_LEVELS.length) % GRASS_TINT_LEVELS.length;
    ctx.lineWidth = (GRASS_WIND_TYPES[gi].lw || 1) * (glint ? 1.25 : 1);
    ctx.strokeStyle = tintHex(
      GRASS_WIND_TYPES[gi][glint ? 'glint' : 'light'],
      GRASS_TINT_LEVELS[bkt]
    );
    ctx.stroke(entry[1]);
  }
}
