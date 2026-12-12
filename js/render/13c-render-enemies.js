// ============================================================
// RENDER LAYER: Materialized-shadow enemy bodies and cached radial sprites
// (split from the former js/13-render.js; files 13a-13f load in order
// and share globals exactly as the single file did)
// ============================================================
// ============================================================
// MATERIALIZED SHADOWS — enemy silhouettes (visual system)
// Every enemy is a compact "living shadow": a boiling silhouette whose
// outline shifts, creeps and flickers every frame, plus a per-kind body so
// the roster reads as distinct creatures. Helpers are shared, shapes are not.
// ============================================================

// Detail budget for the current enemy: 2 = full, 1 = trimmed, 0 = cheapest.
// Lowered for tiny/far enemies, huge crowds and reduced graphics quality —
// this is the single biggest per-enemy cost at high difficulty, so it must
// scale down instead of staying fixed while the swarm grows.
let _sdDet = 2;
function _lodN(n) {
  return _sdDet >= 2 ? n : (_sdDet === 1 ? Math.max(5, Math.round(n * 0.72)) : Math.max(4, Math.round(n * 0.5)));
}
function _chaik2(pts) {
  if (!pts || pts.length < 3) return pts;
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
    out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
  }
  return out;
}
function _traceRing(cx, cy, n, radFn, it) {
  let pts = [];
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n;
    const r = Math.max(1.2, radFn(a, i) || 1.2);
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  for (let k = 0; k < (it || 1); k++) pts = _chaik2(pts);
  return pts;
}
function _tracePath(pts) {
  if (!pts || pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}
function _fillPts(pts) { _tracePath(pts); ctx.fill(); }
function _strokePts(pts, col, w, alpha) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  _tracePath(pts);
  ctx.stroke();
  ctx.globalAlpha = 1;
}
function _faceAngle(e) {
  const p = typeof game !== 'undefined' && game.player ? game.player : null;
  if (e.faceA != null) return e.faceA;
  if (p) return Math.atan2(p.y - e.y, p.x - e.x);
  return 0;
}
function _eyes(sx, sy, R, t, eph, P, n, yoff, es, gap, xoff) {
  const count = Math.max(0, Math.round(n));
  if (!count) return;
  const ew = Math.max(1.4, R * 0.15 * (es || 1));
  const eh = Math.max(1.2, R * 0.10 * (es || 1));
  const bl = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.0032 + eph));   // blink
  ctx.fillStyle = P.glint;
  for (let i = 0; i < count; i++) {
    const off = count === 1 ? 0 : (i - (count - 1) / 2);
    const ex = sx + off * R * (gap || 0.42) + (xoff || 0) * R;
    const ey = sy + (yoff || 0) * R;
    ctx.fillRect(ex - ew / 2, ey - eh * bl / 2, ew, eh * bl);
  }
}
function _tendrils(sx, sy, R, t, eph, P, n, len, col, wMul, rotOff, swayAmp) {
  if (_sdDet < 1) return;
  const count = Math.max(0, Math.round(n));
  if (!count) return;
  ctx.strokeStyle = col || P.body;
  ctx.lineWidth = Math.max(1.2, R * 0.11 * (wMul || 1));
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const a = eph + i * (Math.PI * 2 / count) + (rotOff || 0) + t * 0.0003;
    const sw = Math.sin(t * 0.005 + i * 2.3) * R * (swayAmp || 0.2);
    const tip = R * (len || 1.2) * (1 + 0.1 * Math.sin(t * 0.003 + i * 1.7));
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * R * 0.45, sy + Math.sin(a) * R * 0.45);
    ctx.quadraticCurveTo(
      sx + Math.cos(a) * R * 0.8 + Math.cos(a + 1.4) * sw,
      sy + Math.sin(a) * R * 0.8 + Math.sin(a + 1.4) * sw,
      sx + Math.cos(a) * tip, sy + Math.sin(a) * tip);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}
function _spikes(sx, sy, R, t, eph, P, n, len, col, baseA, span) {
  if (_sdDet < 1) return;
  const count = Math.max(0, Math.round(n));
  if (!count) return;
  ctx.strokeStyle = col || P.core;
  ctx.lineWidth = Math.max(1.4, R * 0.05);
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const frac = count === 1 ? 0.5 : i / (count - 1);
    const a = (baseA || -Math.PI * 0.8) + frac * (span || Math.PI * 1.6);
    const wob = Math.sin(t * 0.012 + i * 1.9 + eph) * 0.07;
    const L = R * (len || 0.3) * (1 + 0.16 * Math.sin(t * 0.008 + i * 2.1));
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * R * 0.88, sy + Math.sin(a) * R * 0.88);
    ctx.lineTo(sx + Math.cos(a + wob) * (R * 0.88 + L), sy + Math.sin(a + wob) * (R * 0.88 + L));
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}
// The shared "living shadow" body: a boiling ring with an inner shifting core
// and a creeping outline + smoky echo rim. Tuned per enemy via `o`.
function _livingMass(sx, sy, R, t, eph, P, o) {
  const o2 = Object.assign({
    n: 12, amp: 0.08, f1: 3, f2: 5, r0: 1, coreR: 0.5,
    it: 1, echo: true, rim: true, pulseR: 0.002
  }, o || {});
  const n = _lodN(o2.n);
  const chi = _sdDet >= 1 ? o2.it : 0;
  const amp = o2.amp * (1 + 0.22 * Math.sin(t * o2.pulseR + eph));
  const bodyR = (a, i) =>
    R * o2.r0 * (1 + amp * Math.sin(a * o2.f1 + eph * 1.7 + t * 0.004)
      + amp * 0.5 * Math.cos(a * o2.f2 - eph * 2.3 - t * 0.003 + 1.4));
  if (GFX.enemyFx && o2.echo && _sdDet >= 2) {
    _strokePts(_traceRing(sx, sy, n,
      a => R * o2.r0 * (1.12 + 0.05 * Math.cos(t * 0.005 + eph)), 1),
      'rgb(' + P.aura + ')', Math.max(1, R * 0.08), 0.26);
  }
  ctx.fillStyle = P.body;
  const pts = _traceRing(sx, sy, n, bodyR, chi);
  _fillPts(pts);
  if (P.deep && _sdDet > 0) {
    // Dark crease hugging the silhouette edge = materialized depth
    ctx.strokeStyle = P.deep;
    ctx.lineWidth = Math.max(1, R * 0.22);
    ctx.globalAlpha = 0.55;
    _tracePath(_traceRing(sx, sy, n, (a, i) => bodyR(a, i) * 0.9, 0));
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (_sdDet > 0) {
    ctx.fillStyle = P.core;
    _fillPts(_traceRing(sx, sy, n,
      a => R * o2.r0 * o2.coreR * (1 + o2.amp * 1.6 * Math.sin(a * o2.f1 - eph * 1.7 + t * 0.003 + 2.4)),
      chi));
    if (o2.rim) _strokePts(pts, P.core, Math.max(1, R * 0.08), 0.9);
  }
  return pts;
}
// One distinct silhouette per enemy kind. Palette flows in via `P`
// ({body, core, glint, aura}) so the roster keeps its biome colours.
function drawShadowBody(ctx, e, sx, sy, R, t, eph, P) {
  const kind = e.kind || e.type;

  // ------------------------------------------------------------
  // BOSS & GUARDIAN — the Tyrant of Shadows
  // ------------------------------------------------------------
  if (e.type === 'boss') {
    const pulse = 1 + 0.06 * Math.sin(t * 0.003 + eph);
    _livingMass(sx, sy, R * pulse, t, eph, P, { n: 16, amp: 0.10, f1: 3, f2: 6, r0: 1.02, coreR: 0.5, it: 1, echo: true });
    for (const ux of [-0.62, 0, 0.62]) {
      const hx = sx + ux * R;
      const sway = Math.sin(t * 0.003 + ux * 4 + eph) * 0.12;
      const lean = ux * (0.3 + 0.1 * Math.cos(t * 0.005 + eph));
      const hornL = R * (1.25 + 0.1 * Math.sin(t * 0.006 + ux + eph)) * pulse;
      ctx.fillStyle = P.core;
      ctx.beginPath();
      ctx.moveTo(hx - R * 0.16, sy - R * 0.5);
      ctx.quadraticCurveTo(hx + lean * R, sy - R * 1.05, hx + ux * R * 0.5 + sway * R, sy - hornL);
      ctx.lineTo(hx + R * 0.07, sy - R * 0.55);
      ctx.closePath();
      ctx.fill();
    }
    _tendrils(sx, sy, R * 1.15, t, eph, P, 9, 0.55, P.body, 1, Math.PI, 0.16);
    const thr = 1 + 0.16 * Math.sin(t * 0.003 + eph);
    ctx.fillStyle = P.glint;
    ctx.beginPath();
    ctx.arc(sx, sy + R * 0.12, R * 0.22 * thr, 0, Math.PI * 2);
    ctx.fill();
    _eyes(sx, sy, R, t, eph, P, 2, -0.18, 1.15, 0.5);
    if (GFX.enemyFx) {
      ctx.fillStyle = P.body;
      const count = kind === 'guardian' ? 8 : 6;
      for (let i = 0; i < count; i++) {
        const a = eph + t * 0.0005 + i * (Math.PI * 2 / count);
        const fd = R * (1.28 + 0.14 * Math.sin(t * 0.002 + i));
        const fx2 = sx + Math.cos(a) * fd;
        const fy2 = sy + Math.sin(a) * fd;
        const s = 2 + R * 0.05 * (kind === 'guardian' ? 0.7 : 1);
        ctx.save();
        ctx.translate(fx2, fy2);
        ctx.rotate(a + t * 0.003);
        ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
        ctx.restore();
      }
    }
    if (kind === 'guardian') {
      const gr = R * (1.15 + 0.05 * Math.sin(t * 0.004 + eph));
      ctx.strokeStyle = 'rgba(' + P.aura + ',0.6)';
      ctx.lineWidth = Math.max(1.5, R * 0.03);
      ctx.beginPath();
      ctx.arc(sx, sy - R * 0.1, gr, 0, Math.PI * 2);
      ctx.stroke();
    }
    return;
  }

  // ------------------------------------------------------------
  // WARDEN — crowned colossus
  // ------------------------------------------------------------
  if (e.type === 'warden' || kind === 'warden') {
    const pulse = 1 + 0.05 * Math.sin(t * 0.0025 + eph);
    _livingMass(sx, sy, R * pulse, t, eph, P, { n: 12, amp: 0.06, f1: 2, f2: 4, r0: 1.05, coreR: 0.4, it: 1, echo: true });
    ctx.fillStyle = P.core;
    for (const ud of [-0.72, 0.72]) {
      const syy = sy - R * 0.3 + Math.sin(t * 0.003 + eph) * R * 0.02;
      ctx.beginPath();
      ctx.arc(sx + ud * R, syy, R * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    _spikes(sx, sy, R, t, eph, P, 7, 0.42, 'rgba(255,215,120,0.95)', -Math.PI * 0.8, Math.PI * 1.6);
    const ch = 1 + 0.18 * Math.sin(t * 0.004 + eph);
    ctx.fillStyle = P.glint;
    ctx.beginPath();
    ctx.arc(sx, sy + R * 0.16, R * 0.16 * ch, 0, Math.PI * 2);
    ctx.fill();
    _eyes(sx, sy, R, t, eph, P, 2, -0.32, 0.9, 0.6);
    return;
  }

  // ------------------------------------------------------------
  // SHADOWLING — the common wandering wisp
  // ------------------------------------------------------------
  if (kind === 'normal' || kind === 'shadowling') {
    _livingMass(sx, sy, R, t, eph, P, { n: 11, amp: 0.09, f1: 3, f2: 4, r0: 0.92, coreR: 0.45, it: 1 });
    _tendrils(sx, sy, R, t, eph, P, 2, 1.05, P.core, 1, Math.PI, 0.12);
    _eyes(sx, sy, R, t, eph, P, 2, -0.16, 1, 0.44);
    return;
  }

  // ------------------------------------------------------------
  // SWARMLING — tiny boiling pin-cushion
  // ------------------------------------------------------------
  if (kind === 'swarmling') {
    _livingMass(sx, sy, R, t, eph, P, { n: 10, amp: 0.14, f1: 5, f2: 7, r0: 1.0, coreR: 0.5, it: 1, echo: false });
    _spikes(sx, sy, R, t, eph, P, 8, 0.28, P.body, 0, Math.PI * 2);
    _eyes(sx, sy, R, t, eph, P, 1, 0, 1.4, 0, 0);
    return;
  }

  // ------------------------------------------------------------
  // RUNNER — arrow of darkness (blade skeleton)
  // ------------------------------------------------------------
  if (kind === 'runner') {
    const ang = _faceAngle(e);
    ctx.save();
    ctx.translate(sx, sy + Math.sin(t * 0.009 + eph) * R * 0.05);
    ctx.rotate(ang);
    const bladeR = (a) => {
      const xF = Math.cos(a);
      const len = 1 + xF * 0.85;
      const wid = 1 - Math.abs(xF) * 0.6;
      return R * Math.max(0.28, len * wid * 0.92) * (1 + 0.12 * Math.sin(a * 6 + t * 0.012 + eph));
    };
    ctx.fillStyle = P.body;
    _fillPts(_traceRing(0, 0, 10, bladeR, 1));
    ctx.fillStyle = P.core;
    _fillPts(_traceRing(0, 0, 10, a => bladeR(a) * 0.55, 1));
    ctx.strokeStyle = P.core;
    ctx.lineWidth = Math.max(1.5, R * 0.09);
    ctx.lineCap = 'round';
    for (const sgn of [-1, 1]) {
      const wy = Math.sin(t * 0.008 + sgn * 1.7 + eph) * R * 0.5;
      const tip2 = R * 1.7 * (1 + 0.16 * Math.sin(t * 0.005 + eph));
      ctx.beginPath();
      ctx.moveTo(-R * 0.55, 0);
      ctx.quadraticCurveTo(-R * 1.35, wy * 0.45, -tip2, wy);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    _eyes(0, 0, R, t, eph, P, 1, -0.05, 1.1, 0, 0.82);
    ctx.restore();
    return;
  }

  // ------------------------------------------------------------
  // DUNE RUNNER — swept sand whisp
  // ------------------------------------------------------------
  if (kind === 'dunerunner') {
    const ang = _faceAngle(e);
    ctx.save();
    ctx.translate(sx, sy + Math.sin(t * 0.008 + eph) * R * 0.05);
    ctx.rotate(ang);
    const bladeR = (a) => {
      const xF = Math.cos(a);
      const len = 1 + xF * 0.9;
      const wid = 1 - Math.abs(xF) * 0.5;
      return R * Math.max(0.3, len * wid * 0.95) * (1 + 0.1 * Math.sin(a * 5 - t * 0.01 + eph));
    };
    ctx.fillStyle = P.body;
    _fillPts(_traceRing(0, 0, 11, bladeR, 1));
    ctx.fillStyle = P.core;
    _fillPts(_traceRing(0, 0, 11, a => bladeR(a) * 0.5, 1));
    ctx.strokeStyle = P.core;
    ctx.lineWidth = Math.max(1.4, R * 0.06);
    ctx.lineCap = 'round';
    for (const sgn of [-1, 1]) {
      const wy = Math.sin(t * 0.01 + eph) * R * 0.35;
      ctx.beginPath();
      ctx.moveTo(R * 0.1, 0);
      ctx.quadraticCurveTo(-R * 0.2, sgn * R * 0.9, -R * 0.7, sgn * R * 0.55 + wy * 0.2);
      ctx.stroke();
    }
    if (GFX.enemyFx) {
      ctx.fillStyle = P.glint;
      for (let i = 0; i < 3; i++) {
        const tt = (t * 0.004 + eph + i * 1.3) % 1;
        const tr = R * (0.9 + tt * 1.1);
        const ty = Math.sin(tt * 9 + i * 2) * R * 0.4;
        ctx.globalAlpha = 0.35 * (1 - tt);
        ctx.fillRect(-tr, ty, Math.max(1.5, R * 0.07), Math.max(1.5, R * 0.07));
      }
      ctx.globalAlpha = 1;
    }
    ctx.lineCap = 'butt';
    _eyes(0, 0, R, t, eph, P, 1, -0.05, 1.1, 0, 0.8);
    ctx.restore();
    return;
  }

  // ------------------------------------------------------------
  // PINE WRAITH — tall, thin, dripping needles of shadow
  // ------------------------------------------------------------
  if (kind === 'pinewraith') {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(1, 1.5);
    _livingMass(0, 0, R, t, eph, P, { n: 9, amp: 0.12, f1: 2, f2: 5, r0: 0.62, coreR: 0.45, it: 1, echo: false });
    ctx.restore();
    ctx.strokeStyle = P.body;
    ctx.lineWidth = Math.max(1.2, R * 0.06);
    ctx.lineCap = 'round';
    for (const sgn of [-1, 1]) {
      const wY = Math.sin(t * 0.004 + eph + sgn) * R * 0.3;
      ctx.beginPath();
      ctx.moveTo(sx + sgn * R * 0.35, sy - R * 0.15);
      ctx.quadraticCurveTo(sx + sgn * R * 0.95, sy + R * 0.35, sx + sgn * R * 0.7, sy + R * 0.95 + wY);
      ctx.stroke();
    }
    if (GFX.enemyFx) {
      ctx.fillStyle = P.glint;
      for (let i = 0; i < 4; i++) {
        const tt = (t * 0.002 + eph * 0.7 + i * 0.31) % 1;
        ctx.globalAlpha = 0.5 * (1 - tt);
        ctx.fillRect(sx + Math.sin(tt * 8 + i * 3) * R * 0.5, sy - R * (0.4 + tt * 1.4), 1.5, 1.5);
      }
      ctx.globalAlpha = 1;
    }
    ctx.lineCap = 'butt';
    _eyes(sx, sy - R * 0.35, R, t, eph, P, 2, 0, 0.7, 0.5);
    return;
  }

  // ------------------------------------------------------------
  // FROSTLING — living crystal shard
  // ------------------------------------------------------------
  if (kind === 'frostling') {
    const rot = t * 0.0002 + eph * 0.5;
    const jag = [
      [1.3, 0.72, 0.55, 0.9, 1.32, 0.7, 0.52, 0.86],
      [1.25, 0.8, 0.6, 1.0, 1.18, 0.75, 0.68, 0.92]
    ];
    const set = jag[Math.floor(eph) % 2];
    const crysR = (a, i) => set[i % set.length] * R * 0.92 * (1 + 0.06 * Math.sin(a * 4 + t * 0.006 + eph));
    ctx.fillStyle = P.body;
    _fillPts(_traceRing(sx, sy, 8, crysR, 0));
    ctx.strokeStyle = P.glint;
    ctx.lineWidth = Math.max(1, R * 0.04);
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 8; i++) {
      const a = rot + i * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * R * 0.15, sy + Math.sin(a) * R * 0.15);
      ctx.lineTo(sx + Math.cos(a) * set[i] * R * 0.9, sy + Math.sin(a) * set[i] * R * 0.9);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    _spikes(sx, sy, R, t, eph, P, 8, 0.3, P.glint, 0, Math.PI * 2);
    _eyes(sx, sy, R, t, eph, P, 2, -0.1, 0.8, 0.45);
    return;
  }

  // ------------------------------------------------------------
  // RIVER WISP — flowing water ghost
  // ------------------------------------------------------------
  if (kind === 'riverwisp') {
    _livingMass(sx, sy, R, t, eph, P, { n: 11, amp: 0.13, f1: 2, f2: 3, r0: 0.95, coreR: 0.4, it: 1 });
    const ang = _faceAngle(e);
    ctx.strokeStyle = P.body;
    ctx.lineWidth = Math.max(1.5, R * 0.12);
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = ang + Math.PI + (i - 1) * 0.55 + Math.sin(t * 0.003 + eph + i) * 0.12;
      const wY = Math.sin(t * 0.006 + i * 1.9 + eph) * R * 0.65;
      const tip3 = R * (1.6 + 0.2 * Math.sin(t * 0.004 + i + eph));
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * R * 0.4, sy + Math.sin(a) * R * 0.4);
      ctx.quadraticCurveTo(
        sx + Math.cos(a) * R * 1.0 + Math.cos(a + 1.3) * wY * 0.6,
        sy + Math.sin(a) * R * 1.0 + Math.sin(a + 1.3) * wY * 0.6,
        sx + Math.cos(a) * tip3 + Math.cos(a + 1.3) * wY,
        sy + Math.sin(a) * tip3 + Math.sin(a + 1.3) * wY);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    _eyes(sx, sy, R, t, eph, P, 2, -0.15, 0.9, 0.46);
    return;
  }

  // ------------------------------------------------------------
  // BRUTE — heavy wide beast
  // ------------------------------------------------------------
  if (kind === 'brute') {
    const gulp = e.gulp || 0;
    const pulse = 1 + 0.045 * Math.sin(t * 0.0025 + eph) + 0.16 * gulp * Math.abs(Math.sin(t * 0.02 + eph));
    _livingMass(sx, sy, R * pulse, t, eph, P, { n: 13, amp: 0.05, f1: 2, f2: 5, r0: 1.15, coreR: 0.4, it: 1, echo: true });
    const open = Math.max(0.5 + 0.5 * Math.sin(t * 0.0025 + eph), gulp * 0.85);
    ctx.fillStyle = P.core;
    ctx.beginPath();
    ctx.ellipse(sx + Math.sin(t * 0.002 + eph) * R * 0.05, sy + R * 0.2,
      R * (0.34 + 0.1 * open), R * (0.24 + 0.16 * open), 0, 0, Math.PI * 2);
    ctx.fill();
    _eyes(sx, sy, R, t, eph, P, 2, -0.4, 1.1, 0.55);
    return;
  }

  // ------------------------------------------------------------
  // CANYON GOLEM — blocky rock colossus
  // ------------------------------------------------------------
  if (kind === 'canyongolem') {
    const rot = t * 0.00008 + eph * 0.2;
    const fac = [1.5, 0.62, 0.42, 0.8, 1.45, 0.6, 0.4, 0.78, 1.52, 0.66, 0.46, 0.84];
    const rockR = (a, i) => fac[i % fac.length] * R * 0.85;
    ctx.fillStyle = P.body;
    _fillPts(_traceRing(sx, sy, 12, rockR, 0));
    ctx.strokeStyle = P.core;
    ctx.lineWidth = Math.max(1.2, R * 0.035);
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 6; i++) {
      const a = rot + i * Math.PI / 3;
      const jr = R * (0.85 + 0.12 * Math.sin(t * 0.004 + i));
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * R * 0.5, sy + Math.sin(a) * R * 0.5);
      ctx.lineTo(sx + Math.cos(a + 0.35) * jr, sy + Math.sin(a + 0.35) * jr);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    _eyes(sx, sy, R, t, eph, P, 2, -0.28, 0.7, 0.62);
    return;
  }

  // ------------------------------------------------------------
  // SHIELDED — angular slab facing the player
  // ------------------------------------------------------------
  if (kind === 'shielded') {
    const ang = _faceAngle(e);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang);
    const kite = (a) => {
      const xF = Math.cos(a);
      const yF = Math.sin(a);
      const front = xF > 0 ? 1 + xF * 0.55 : 1 - Math.abs(xF) * 0.3;
      const wid = Math.max(0.35, 0.85 - Math.abs(yF) * 0.3);
      return R * front * wid * (1 + 0.06 * Math.sin(a * 3 + t * 0.006 + eph));
    };
    ctx.fillStyle = P.body;
    _fillPts(_traceRing(0, 0, 9, kite, 1));
    ctx.fillStyle = P.core;
    ctx.beginPath();
    ctx.arc(R * 0.12, 0, R * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.glint;
    for (const sgn of [-1, 1]) {
      const j = Math.sin(t * 0.01 + eph + sgn) * R * 0.02;
      ctx.fillRect(R * 0.45, sgn * R * 0.45 + j, R * 0.08, R * 0.08);
      ctx.fillRect(-R * 0.5, sgn * R * 0.5 + j, R * 0.08, R * 0.08);
    }
    _eyes(0, 0, R, t, eph, P, 2, -0.15, 0.9, 0.6, 0.35);
    ctx.restore();
    return;
  }

  // ------------------------------------------------------------
  // SPLITTER — two twinned lobes
  // ------------------------------------------------------------
  if (kind === 'splitter') {
    const trem = Math.max(0, 1 - e.hp / (e.maxHp || 1));
    const sh = trem * R * 0.16 * Math.sin(t * 0.03 + eph * 3);
    const wobL = Math.sin(t * 0.006 + eph) * R * 0.12 * (1 + trem);
    _livingMass(sx - R * 0.45 + wobL * 0.5 + sh, sy, R * 0.62, t, eph, P, { n: 10, amp: 0.1, f1: 3, f2: 5, r0: 1, coreR: 0.5, it: 1, echo: false });
    _livingMass(sx + R * 0.45 - wobL * 0.5 - sh, sy, R * 0.62, t, eph + 1.3, P, { n: 10, amp: 0.1, f1: 3, f2: 5, r0: 1, coreR: 0.5, it: 1, echo: false });
    ctx.strokeStyle = P.core;
    ctx.lineWidth = Math.max(1.5, R * 0.07);
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 0.008 + eph);
    ctx.beginPath();
    ctx.moveTo(sx - R * 0.12, sy - R * 0.3);
    ctx.lineTo(sx + R * 0.06, sy - R * 0.1 + Math.sin(t * 0.01 + eph) * R * 0.06);
    ctx.lineTo(sx - R * 0.04, sy + R * 0.12);
    ctx.lineTo(sx + R * 0.1, sy + R * 0.3);
    ctx.stroke();
    ctx.globalAlpha = 1;
    _eyes(sx - R * 0.42, sy + R * 0.08, R * 0.6, t, eph, P, 1, 0, 1, 0, 0);
    _eyes(sx + R * 0.48, sy + R * 0.08, R * 0.6, t, eph, P, 1, 0, 1, 0, 0);
    return;
  }

  // ------------------------------------------------------------
  // CASTER — hooded watcher with a cowl
  // ------------------------------------------------------------
  if (kind === 'caster') {
    if (GFX.enemyFx) {
      const hr = R * 1.5 * (1 + 0.06 * Math.sin(t * 0.004 + eph));
      ctx.strokeStyle = 'rgba(' + P.aura + ',0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, hr, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(1, 1.35);
    const hoodR = (a) => R * (0.92 - 0.42 * Math.abs(Math.cos(a))) * (1 + 0.07 * Math.sin(a * 2 + t * 0.004 + eph));
    ctx.fillStyle = P.body;
    _fillPts(_traceRing(0, 0, 10, hoodR, 1));
    ctx.fillStyle = P.core;
    _fillPts(_traceRing(0, 0, 10, a => hoodR(a) * 0.55, 1));
    ctx.restore();
    _spikes(sx, sy - R * 0.3, R, t, eph, P, 6, 0.8, P.core, -Math.PI * 0.85, Math.PI * 1.7);
    _eyes(sx, sy - R * 0.15, R, t, eph, P, 1, 0, 1.3, 0, 0);
    return;
  }

  // ------------------------------------------------------------
  // SCORCHER — rising flame
  // ------------------------------------------------------------
  if (kind === 'scorcher') {
    _livingMass(sx, sy, R, t, eph, P, { n: 12, amp: 0.16, f1: 4, f2: 8, r0: 1.0, coreR: 0.5, it: 1, echo: false, pulseR: 0.004 });
    const fr = R * 0.55 * (1 + 0.18 * Math.sin(t * 0.01 + eph));
    ctx.fillStyle = P.core;
    ctx.beginPath();
    ctx.moveTo(sx - fr * 0.5, sy - R * 0.45);
    ctx.quadraticCurveTo(sx - fr * 0.25, sy - R * 1.15,
      sx + Math.sin(t * 0.011 + eph) * fr * 0.3, sy - R * (1.35 + 0.15 * Math.sin(t * 0.013 + eph)));
    ctx.quadraticCurveTo(sx + fr * 0.3, sy - R * 0.9, sx + fr * 0.55, sy - R * 0.4);
    ctx.closePath();
    ctx.fill();
    if (GFX.enemyFx) {
      ctx.fillStyle = P.glint;
      for (let i = 0; i < 4; i++) {
        const tt = (t * 0.005 + eph + i * 0.37) % 1;
        ctx.globalAlpha = 0.6 * (1 - tt);
        ctx.fillRect(sx + Math.sin(tt * 6 + i * 2.7 + eph) * R * 0.7, sy - R * (0.2 + tt * 1.5),
          Math.max(1.4, R * 0.06), Math.max(1.4, R * 0.06));
      }
      ctx.globalAlpha = 1;
    }
    _eyes(sx, sy + R * 0.25, R, t, eph, P, 2, 0, 0.9, 0.6);
    return;
  }

  // ------------------------------------------------------------
  // DRYAD SEER — tree with a branch crown
  // ------------------------------------------------------------
  if (kind === 'dryadseer') {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(1, 1.25);
    _livingMass(0, 0, R * 0.7, t, eph, P, { n: 10, amp: 0.08, f1: 2, f2: 5, r0: 1, coreR: 0.45, it: 1, echo: false });
    ctx.restore();
    _spikes(sx, sy - R * 0.15, R, t, eph, P, 9, 0.75, P.core, -Math.PI * 0.95, Math.PI * 1.9);
    _eyes(sx, sy - R * 0.05, R, t, eph, P, 1, 0, 1.2, 0, 0);
    return;
  }

  // ------------------------------------------------------------
  // BOG HAUNT — bloated bubbling mass
  // ------------------------------------------------------------
  if (kind === 'boghaunt') {
    _livingMass(sx, sy, R, t, eph, P, { n: 12, amp: 0.08, f1: 2, f2: 3, r0: 1.05, coreR: 0.35, it: 1, echo: true });
    ctx.fillStyle = P.core;
    for (let i = 0; i < 5; i++) {
      const ba = eph + i * 1.26;
      const bx = sx + Math.cos(ba) * R * 0.55;
      const by = sy + Math.sin(ba) * R * 0.55 + Math.sin(t * 0.004 + i * 2) * R * 0.06;
      ctx.beginPath();
      ctx.arc(bx, by, R * (0.12 + 0.04 * Math.sin(t * 0.006 + i)), 0, Math.PI * 2);
      ctx.fill();
    }
    _tendrils(sx, sy, R, t, eph, P, 3, 0.6, P.core, 1, Math.PI, 0.08);
    _eyes(sx, sy, R, t, eph, P, 2, -0.25, 0.8, 0.55);
    return;
  }

  // ------------------------------------------------------------
  // LEECHER — serpent with a pulsing maw
  // ------------------------------------------------------------
  if (kind === 'leecher') {
    const ang = _faceAngle(e);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang);
    const worm = (a) => {
      const xF = Math.cos(a);
      const front = xF > 0 ? 1 + xF * 0.45 : 1 - Math.abs(xF) * 0.55;
      const wid = Math.max(0.34, 0.8 - Math.abs(Math.sin(a)) * 0.25);
      return R * front * wid * (1 + 0.09 * Math.sin(a * 3 + t * 0.008 + eph));
    };
    ctx.fillStyle = P.body;
    _fillPts(_traceRing(0, 0, 11, worm, 1));
    _spikes(0, 0, R, t, eph, P, 5, 0.4, P.core, -Math.PI * 0.6, Math.PI * 0.9);
    const open = 0.5 + 0.5 * Math.sin(t * 0.004 + eph);
    ctx.fillStyle = P.core;
    ctx.beginPath();
    ctx.ellipse(R * 0.35, 0, R * 0.26 + open * R * 0.1, R * 0.12 + open * R * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    _eyes(0, 0, R, t, eph, P, 2, -0.1, 0.8, 0.4, 0.15);
    ctx.restore();
    return;
  }

  // ------------------------------------------------------------
  // ELITE — shadow knight
  // ------------------------------------------------------------
  if (kind === 'elite') {
    const pulse = 1 + 0.05 * Math.sin(t * 0.0035 + eph);
    _livingMass(sx, sy, R * pulse, t, eph, P, { n: 14, amp: 0.09, f1: 3, f2: 6, r0: 1.0, coreR: 0.45, it: 1, echo: true });
    for (const sgn of [-1, 1]) {
      const wob = Math.sin(t * 0.009 + eph + sgn) * R * 0.05;
      ctx.fillStyle = P.core;
      ctx.beginPath();
      ctx.moveTo(sx + sgn * R * 0.3, sy - R * 0.5);
      ctx.lineTo(sx + sgn * R * 1.15, sy - R * 0.75 + wob);
      ctx.lineTo(sx + sgn * R * 0.8, sy);
      ctx.closePath();
      ctx.fill();
    }
    _eyes(sx, sy - R * 0.1, R, t, eph, P, 1, 0, 1.4, 0, 0);
    return;
  }

  // ------------------------------------------------------------
  // FALLBACK — any unlisted kind gets the shadowling body
  // ------------------------------------------------------------
  _livingMass(sx, sy, R, t, eph, P, { n: 11, amp: 0.09, f1: 3, f2: 4, r0: 0.92, coreR: 0.45, it: 1 });
  _eyes(sx, sy, R, t, eph, P, 2, -0.16, 1, 0.44);
}

// ------------------------------------------------------------
// Cached radial sprites: full-gradient glows (nova/shockwave bursts,
// torch and lava light pools, flame flame) drawn once into small offscreen
// canvases and re-blitted, so per-frame createRadialGradient churn is zero.
// ------------------------------------------------------------
const _rSpr = Object.create(null);
function _radialSprite(key, size, stops) {
  let can = _rSpr[key];
  if (can) return can;
  can = document.createElement('canvas');
  can.width = can.height = size;
  const c = can.getContext('2d');
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  _rSpr[key] = can;
  return can;
}
// Pre-baked nova/shockwave glow sprite (centre α 1, transparent rim scaled by
// globalAlpha at draw time)
const _NOVA_SPR = [['0', 'rgba(220,250,255,0.9)'], ['0.5', 'rgba(140,225,255,0.35)'], ['1', 'rgba(110,200,255,0)']];
const _SHOCK_SPR = [['0', 'rgba(255,200,60,0.9)'], ['0.35', 'rgba(255,100,20,0.7)'], ['0.7', 'rgba(255,50,0,0.3)'], ['1', 'rgba(255,30,0,0)']];

// Cached full-screen vignette (rebuilt only when the viewport size changes)
let _vigCan = null, _vigW = 0, _vigH = 0;
function vignetteSprite(w, h) {
  if (_vigCan && _vigW === w && _vigH === h) return _vigCan;
  _vigCan = document.createElement('canvas');
  _vigCan.width = Math.max(1, Math.round(w));
  _vigCan.height = Math.max(1, Math.round(h));
  const c = _vigCan.getContext('2d');
  const g = c.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.7);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.4)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  _vigW = w;
  _vigH = h;
  return _vigCan;
}
