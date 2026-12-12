// ============================================================
// GRAPHICS FX: hit feedback (hit-stop, screen shake, shadow shards),
// additive light from player effects, the chunky pixel layer for
// projectiles/pickups/particles, biome-tinted vignette and film grain.
// Classic script sharing globals with the rest of the game.
// ============================================================

// --- Hit-stop & screen shake ------------------------------------------------
// Hit-stop freezes the simulation (not the renderer) for a few real-time ms on
// heavy kills. A short cooldown stops a chain of elite kills from stuttering.
let _lastHitStopAt = -1e9;
function addHitStop(ms) {
  if (!game || !game.running) return;
  const now = performance.now();
  if (ms < 80 && now - _lastHitStopAt < 220) return;
  _lastHitStopAt = now;
  game.hitStop = Math.max(game.hitStop || 0, ms);
  // Audio follows the freeze: impact now, muffled mix, shatter on release.
  if (typeof Sound !== 'undefined' && Sound.hitStop) Sound.hitStop(ms);
}

// Effect shake (explosions, big kills), separate from the hurt shake so the
// two can stack without one cancelling the other.
function addScreenShake(amount) {
  if (!game) return;
  game.fxShake = Math.min(1.6, Math.max(game.fxShake || 0, amount));
}

function updateFxShake(dt) {
  if (game && game.fxShake > 0) game.fxShake = Math.max(0, game.fxShake - dt * 0.0045);
}

// --- Death burst: torn slivers of darkness plus a fading eye mote ----------
function spawnShadowBurst(e) {
  if (!gfxCanSpawnParticles()) return;
  const big = e.type === 'boss' ? 3 : (e.type === 'elite' || e.type === 'warden') ? 2 : 1;
  const n = 5 + big * 3;
  const rim = e.color && /^#[0-9a-f]{3,6}$/i.test(e.color) ? e.color : '#9a8ac4';
  const reach = (e.radius || 12) * 0.6;
  for (let i = 0; i < n; i++) {
    const a = rand(0, PI2), s = rand(60, 150 + big * 50);
    game.particles.push({
      x: e.x + Math.cos(a) * reach, y: e.y + Math.sin(a) * reach,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20,
      size: rand(3, 5.5) * (0.8 + big * 0.25), rot: a, vr: rand(-7, 7),
      color: '#0c0a14', rim, life: rand(320, 560), maxLife: 560, type: 'shard'
    });
  }
  game.particles.push({
    x: e.x, y: e.y - (e.radius || 12) * 0.35, vx: 0, vy: -35,
    radius: 2.6 + big, color: '#efe6ff', life: 420, maxLife: 420, type: 'dot'
  });
}

function drawShardParticle(c, pt, sx, sy, alpha) {
  const k = 1 - alpha, s = pt.size * (0.55 + alpha * 0.45);
  c.save();
  c.translate(sx, sy);
  c.rotate(pt.rot + k * pt.vr);
  c.beginPath();
  c.moveTo(s * 1.5, 0); c.lineTo(0, -s * 0.55); c.lineTo(-s, 0); c.lineTo(0, s * 0.55);
  c.closePath();
  c.fillStyle = pt.color; c.fill();
  c.strokeStyle = pt.rim; c.lineWidth = 1; c.globalAlpha = alpha * 0.85; c.stroke();
  c.restore();
}

// --- Additive light from player effects ------------------------------------
// Projectiles, lightning and explosions punch holes in the darkness layer and
// add a faint coloured glow, so in the Ruins and at night the weapons light up
// the ground around them. Bounded count, cached radial sprites.
const FX_LIGHT_MAX = IS_MOBILE ? 12 : 28;
let _fxLights = [];
const _fxGlowCache = new Map();

function fxGlowSprite(color) {
  let cv = _fxGlowCache.get(color);
  if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  // Soft skirt plus a tighter bright core.
  const layer = (r, alpha) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, r);
    try { g.addColorStop(0, color); } catch (err) { g.addColorStop(0, '#ffffff'); }
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = alpha; c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  };
  layer(32, 0.65);
  layer(13, 0.35);
  if (_fxGlowCache.size > 48) _fxGlowCache.delete(_fxGlowCache.keys().next().value);
  _fxGlowCache.set(color, cv);
  return cv;
}

function collectFxLights(cx, cy, w, h) {
  const out = _fxLights; out.length = 0;
  if (!game || GFX.lightMode <= 0) return out;
  const g = game, ia = typeof g.renderAlpha === 'number' ? g.renderAlpha : 0;
  const push = (x, y, r, color, a) => {
    if (out.length >= FX_LIGHT_MAX || a <= 0.03) return;
    if (x < -r || y < -r || x > w + r || y > h + r) return;
    out.push({ x, y, r, color, a });
  };
  // Explosions first: they are the rarest and the most important.
  for (const pt of g.particles) {
    if (pt.type !== 'shockwave' && pt.type !== 'nova') continue;
    const life = clamp(pt.life / pt.maxLife, 0, 1), prog = 1 - life;
    const rr = pt.radius * Math.min(1, prog * (pt.type === 'nova' ? 1.6 : 1.4));
    push(pt.x - cx, pt.y - cy, Math.max(40, rr * 1.25), pt.type === 'nova' ? '#8fe9ff' : '#ff8a30', life);
  }
  for (const le of g.lightningEffects) {
    const a = le.life / le.maxLife;
    push((le.x1 + le.x2) / 2 - cx, (le.y1 + le.y2) / 2 - cy, 90, '#ffe27a', a);
    push(le.x2 - cx, le.y2 - cy, 60, '#ffe27a', a);
  }
  for (const pr of g.projectiles) {
    if (pr.delay > 0) continue;
    const x = (typeof pr.prevX === 'number' ? lerp(pr.prevX, pr.x, ia) : pr.x) - cx;
    const y = (typeof pr.prevY === 'number' ? lerp(pr.prevY, pr.y, ia) : pr.y) - cy;
    push(x, y, 30 + (pr.radius || 5) * 4, pr.color || '#ffffff', clamp(pr.life / pr.maxLife, 0, 1));
  }
  return out;
}

// Called by drawLighting after the static mask: carve the darkness.
function carveFxLights(L) {
  if (!_fxLights.length) return;
  L.globalCompositeOperation = 'destination-out';
  for (const l of _fxLights) drawLightHole(L, l.x, l.y, l.r, 0.6 * l.a);
  L.globalCompositeOperation = 'source-over';
}

// Called by render() after the darkness: faint additive colour.
function drawFxGlow() {
  if (!_fxLights.length || !GFX.glow) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const l of _fxLights) {
    ctx.globalAlpha = 0.22 * l.a;
    ctx.drawImage(fxGlowSprite(l.color), l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
  }
  ctx.restore();
}

// --- Pixel layer --------------------------------------------------------------
// Projectiles, pickups and particles are drawn into a half-resolution canvas
// and scaled back up with nearest-neighbour sampling, so the vector effects get
// the same chunky 2-px grain as the mage, trees and shadows. One clear and one
// blit per layer; skipped from quality level 2 down (level 3 also lowers the
// whole canvas resolution).
const PIXEL_FX = 2;
let _pixCv = null, _pixCtx = null, _pixSaved = null;

function beginPixelLayer(w, h) {
  if (GFX.level >= 2 || _pixSaved) return false;
  const pw = Math.ceil(w / PIXEL_FX), ph = Math.ceil(h / PIXEL_FX);
  if (!_pixCv) { _pixCv = document.createElement('canvas'); _pixCtx = _pixCv.getContext('2d'); }
  if (_pixCv.width !== pw || _pixCv.height !== ph) { _pixCv.width = pw; _pixCv.height = ph; }
  _pixCtx.setTransform(1, 0, 0, 1, 0, 0);
  _pixCtx.globalAlpha = 1;
  _pixCtx.globalCompositeOperation = 'source-over';
  _pixCtx.clearRect(0, 0, pw, ph);
  _pixCtx.setTransform(1 / PIXEL_FX, 0, 0, 1 / PIXEL_FX, 0, 0);
  _pixSaved = ctx;
  ctx = _pixCtx;
  return true;
}

function endPixelLayer() {
  if (!_pixSaved) return;
  ctx = _pixSaved;
  _pixSaved = null;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(_pixCv, 0, 0, _pixCv.width * PIXEL_FX, _pixCv.height * PIXEL_FX);
  ctx.restore();
}

// --- Biome-tinted vignette and film grain (max quality only) --------------
// The tint is baked INTO the cached vignette (black edge + a breath of the
// biome colour), so it replaces the plain vignette blit at no per-frame cost;
// the sprite is only rebuilt when the eased colour crosses a coarse step.
let _vigTint = null, _vigTintKey = '', _vigTintCv = null;

function hexToRgbSafe(hex) {
  return /^#[0-9a-f]{6}$/i.test(hex || '') ? hexRgb(hex) : [138, 144, 166];
}

function drawBiomeVignette(w, h) {
  if (!game || !GFX.glow) return false;
  const def = BIOME_DEFS[playerBiome()] || BIOME_DEFS.core;
  const target = hexToRgbSafe(def.color);
  if (!_vigTint) _vigTint = target.slice();
  for (let i = 0; i < 3; i++) _vigTint[i] += (target[i] - _vigTint[i]) * 0.02;
  const key = _vigTint.map(v => Math.round(v / 16) * 16).join(',') + '|' + Math.round(w) + 'x' + Math.round(h);
  if (key !== _vigTintKey || !_vigTintCv) {
    if (!_vigTintCv) _vigTintCv = document.createElement('canvas');
    _vigTintCv.width = Math.max(1, Math.round(w)); _vigTintCv.height = Math.max(1, Math.round(h));
    const c = _vigTintCv.getContext('2d'), rgb = key.split('|')[0];
    const tint = c.createRadialGradient(w / 2, h / 2, w * 0.26, w / 2, h / 2, w * 0.72);
    tint.addColorStop(0, `rgba(${rgb},0)`);
    tint.addColorStop(1, `rgba(${rgb},0.16)`);
    c.fillStyle = tint; c.fillRect(0, 0, w, h);
    const dark = c.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.7);
    dark.addColorStop(0, 'rgba(0,0,0,0)');
    dark.addColorStop(1, 'rgba(0,0,0,0.4)');
    c.fillStyle = dark; c.fillRect(0, 0, w, h);
    _vigTintKey = key;
  }
  ctx.drawImage(_vigTintCv, 0, 0, w, h);
  return true;
}

// Sparse light/dark specks on a transparent tile, filled as a pattern with a
// random offset each frame: one source-over pass, desktop max quality only.
let _grainCv = null, _grainPat = null, _grainCtxRef = null;
function drawFilmGrain(w, h) {
  if (!game || GFX.level !== 0 || IS_MOBILE) return;
  if (!_grainCv) {
    _grainCv = document.createElement('canvas'); _grainCv.width = _grainCv.height = 128;
    const c = _grainCv.getContext('2d'), img = c.createImageData(128, 128), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = Math.random();
      if (r < 0.14) { d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = 40; }
      else if (r < 0.28) { d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = 55; }
    }
    c.putImageData(img, 0, 0);
  }
  if (!_grainPat || _grainCtxRef !== ctx) { _grainPat = ctx.createPattern(_grainCv, 'repeat'); _grainCtxRef = ctx; }
  const ox = (Math.random() * 128) | 0, oy = (Math.random() * 128) | 0;
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.translate(-ox, -oy);
  ctx.fillStyle = _grainPat;
  ctx.fillRect(ox, oy, w, h);
  ctx.restore();
}
