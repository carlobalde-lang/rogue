// ============================================================
// RENDER LAYER: Pickups, facing direction and the four player-character sprites
// (split from the former js/13-render.js; files 13a-13f load in order
// and share globals exactly as the single file did)
// ============================================================
// ============================================================
// RENDERING
// ============================================================

// Draw a horseshoe XP-magnet pickup: a red U open at the top with silver
// pole caps (mirroring the Magnet/🧲 icon), red glow and orbiting sparks.
function drawMagnetPickup(x, y, t) {
  const pulse = 1 + Math.sin(t * 0.006) * 0.12;
  const r = 10 * pulse;
  // Outer red glow
  if (GFX.glow) {
    const grd = ctx.createRadialGradient(x, y, 2, x, y, 30 * pulse);
    grd.addColorStop(0, 'rgba(255,70,90,0.30)');
    grd.addColorStop(0.5, 'rgba(255,50,70,0.12)');
    grd.addColorStop(1, 'rgba(255,50,70,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(x, y, 30 * pulse, 0, PI2);
    ctx.fill();
  }
  // Horseshoe body (a clean U, open at the top, like the Magnet icon)
  const leg = 7 * pulse;
  const top = 10 * pulse;
  const bot = 9 * pulse;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const uPath = () => {
    ctx.beginPath();
    ctx.moveTo(x - leg, y - top);
    ctx.quadraticCurveTo(x - leg, y + bot, x, y + bot);
    ctx.quadraticCurveTo(x + leg, y + bot, x + leg, y - top);
  };
  ctx.strokeStyle = '#a31322';   // dark rim so the U reads off the ground
  ctx.lineWidth = 8;
  uPath();
  ctx.stroke();
  ctx.strokeStyle = '#ff5566';
  ctx.lineWidth = 5;
  uPath();
  ctx.stroke();
  // Silver pole caps at the open tips
  for (const sgn of [-1, 1]) {
    const tx = x + sgn * leg, ty = y - top;
    ctx.fillStyle = '#f4f6f8';
    ctx.beginPath();
    ctx.arc(tx, ty, 3.1, 0, PI2);
    ctx.fill();
    ctx.fillStyle = '#c9d0d8';
    ctx.beginPath();
    ctx.arc(tx + sgn * 0.9, ty, 2.4, 0, PI2);
    ctx.fill();
  }
  // Sparks orbiting the horseshoe
  for (let i = 0; i < 3; i++) {
    const sa = t * 0.004 + i * (PI2 / 3);
    const so = r + 6 + Math.sin(t * 0.008 + i * 2) * 2;
    ctx.fillStyle = `rgba(255,120,140,${0.35 + 0.25 * Math.sin(t * 0.01 + i)})`;
    ctx.beginPath();
    ctx.arc(x + Math.cos(sa) * so, y + Math.sin(sa) * so, 1.2, 0, PI2);
    ctx.fill();
  }
  // Twinkling sparkle at the centre
  ctx.globalAlpha = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 0.012));
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y);
  ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
}

// ============================================================
// SHARED DIRECTION
// ============================================================

function getCharacterDirection(pl) {
  const speed = Math.hypot(pl.velX, pl.velY);

  if (speed > 0.4) {
    if (Math.abs(pl.velX) > Math.abs(pl.velY)) {
      return pl.velX > 0 ? 'RIGHT' : 'LEFT';
    } else {
      return pl.velY > 0 ? 'DOWN' : 'UP';
    }
  }

  const a = pl.renderAngle;

  if (Math.abs(Math.cos(a)) > Math.abs(Math.sin(a))) {
    return Math.cos(a) > 0 ? 'RIGHT' : 'LEFT';
  }

  return Math.sin(a) > 0 ? 'DOWN' : 'UP';
}


// ============================================================
// MAGE
// ============================================================

function drawTopDownMage(x, y, pl, time) {

  const moving = Math.hypot(pl.velX, pl.velY) > 0.4;
  const dir = getCharacterDirection(pl);

  const walkFrame = moving ? Math.floor(time / 110) % 4 : 0;
  const step = moving ? [0, -2, 0, 2][walkFrame] : 0;

  const bob = moving
    ? [0, -1, 0, 1][walkFrame]
    : Math.sin(time * 0.003) * 0.35;

  const attack = pl.attackPulse > 0.01;
  const attackFrame = attack
    ? Math.min(3, Math.floor((1 - pl.attackPulse) * 4))
    : 0;

  const px = v => Math.round(v);

  ctx.save();
  ctx.translate(px(x), px(y + bob));
  ctx.imageSmoothingEnabled = false;

  const OUTLINE = '#10152b';
  const PAL = pl.palette || {};

  const BLUE_DARK  = PAL.d1 || '#17255c';
  const BLUE_DEEP  = PAL.d2 || '#20357d';
  const BLUE       = PAL.m  || '#315dcc';
  const BLUE_LIGHT = PAL.l  || '#4e82ed';

  const GOLD_DARK  = '#9b6420';
  const GOLD       = '#dca437';
  const GOLD_LIGHT = '#ffd65c';

  const SKIN      = '#e8ad86';
  const SKIN_DARK = '#a96355';

  const WOOD      = '#70452f';
  const WOOD_LIGHT = '#a06a45';

  const MAGIC_DARK  = '#2186d8';
  const MAGIC       = '#55c9ff';
  const MAGIC_LIGHT = '#d8f8ff';


  // ----------------------------------------------------------
  // SHADOW
  // ----------------------------------------------------------

  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(1, 13, 13 + (moving ? 1 : 0), 5, 0, 0, PI2);
  ctx.fill();


  // ==========================================================
  // DOWN â€” FRONT CASTING POSE
  // ==========================================================

  if (dir === 'DOWN') {

    // Feet
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-9 + step, 8, 5, 7);
    ctx.fillRect(4 - step, 8, 5, 7);

    ctx.fillStyle = BLUE_DARK;
    ctx.fillRect(-8 + step, 9, 4, 5);
    ctx.fillRect(5 - step, 9, 4, 5);


    // Robe
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(-11, -4);
    ctx.lineTo(-9, -10);
    ctx.lineTo(-5, -13);
    ctx.lineTo(5, -13);
    ctx.lineTo(10, -9);
    ctx.lineTo(12, -3);
    ctx.lineTo(10, 9);
    ctx.lineTo(6, 13);
    ctx.lineTo(-7, 13);
    ctx.lineTo(-11, 8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = BLUE_DEEP;
    ctx.beginPath();
    ctx.moveTo(-9, -4);
    ctx.lineTo(-7, -8);
    ctx.lineTo(-3, -11);
    ctx.lineTo(4, -11);
    ctx.lineTo(8, -7);
    ctx.lineTo(9, -2);
    ctx.lineTo(8, 8);
    ctx.lineTo(5, 11);
    ctx.lineTo(-6, 11);
    ctx.lineTo(-9, 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = BLUE;
    ctx.fillRect(-6, -8, 5, 17);

    ctx.fillStyle = BLUE_LIGHT;
    ctx.fillRect(-5, -6, 2, 7);


    // Belt
    ctx.fillStyle = GOLD_DARK;
    ctx.fillRect(-7, 8, 14, 3);

    ctx.fillStyle = GOLD;
    ctx.fillRect(-6, 8, 12, 2);

    ctx.fillStyle = GOLD_LIGHT;
    ctx.fillRect(-2, 8, 4, 1);


    // Arms forward
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-12, -3, 5, 8);
    ctx.fillRect(7, -3, 5, 8);

    ctx.fillStyle = BLUE;
    ctx.fillRect(-11, -2, 4, 6);
    ctx.fillRect(7, -2, 4, 6);

    ctx.fillStyle = SKIN;
    ctx.fillRect(-9, 3, 3, 3);
    ctx.fillRect(8, 3, 3, 3);


    // Head
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-7, -13, 14, 10);

    ctx.fillStyle = SKIN;
    ctx.fillRect(-5, -9, 10, 7);
    ctx.fillRect(-4, -2, 8, 3);

    ctx.fillStyle = SKIN_DARK;
    ctx.fillRect(-4, 1, 8, 2);


    // Hat
    ctx.fillStyle = OUTLINE;

    ctx.fillRect(-13, -14, 26, 6);
    ctx.fillRect(-10, -16, 20, 3);

    ctx.beginPath();
    ctx.moveTo(-8, -15);
    ctx.lineTo(-5, -25);
    ctx.lineTo(0, -31);
    ctx.lineTo(6, -27);
    ctx.lineTo(7, -17);
    ctx.lineTo(10, -14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = BLUE_DEEP;

    ctx.beginPath();
    ctx.moveTo(-7, -15);
    ctx.lineTo(-4, -24);
    ctx.lineTo(0, -28);
    ctx.lineTo(5, -25);
    ctx.lineTo(6, -17);
    ctx.lineTo(9, -14);
    ctx.lineTo(-9, -14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = BLUE;
    ctx.fillRect(-5, -22, 4, 7);

    ctx.fillStyle = BLUE_LIGHT;
    ctx.fillRect(-4, -22, 2, 5);

    ctx.fillStyle = GOLD;
    ctx.fillRect(-7, -15, 14, 2);


    // Staff LEFT
    const sx = -15;

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx, 12);
    ctx.lineTo(sx - 2, -18);
    ctx.stroke();

    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, 12);
    ctx.lineTo(sx - 2, -18);
    ctx.stroke();

    // Crystal
    const cx = sx - 2;
    const cy = -20;

    ctx.fillStyle = MAGIC_DARK;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx + 5, cy);
    ctx.lineTo(cx, cy + 5);
    ctx.lineTo(cx - 5, cy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = MAGIC;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 4);
    ctx.lineTo(cx + 4, cy);
    ctx.lineTo(cx, cy + 4);
    ctx.lineTo(cx - 4, cy);
    ctx.closePath();
    ctx.fill();
  }


  // ==========================================================
  // UP â€” BACK / CLOAK POSE
  // ==========================================================

  else if (dir === 'UP') {

    // Feet
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-9 - step, 8, 5, 7);
    ctx.fillRect(4 + step, 8, 5, 7);

    ctx.fillStyle = BLUE_DARK;
    ctx.fillRect(-8 - step, 9, 4, 5);
    ctx.fillRect(5 + step, 9, 4, 5);


    // Wide back robe
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(-10, -7);
    ctx.lineTo(-7, -12);
    ctx.lineTo(7, -12);
    ctx.lineTo(10, -7);
    ctx.lineTo(11, 9);
    ctx.lineTo(6, 13);
    ctx.lineTo(-7, 13);
    ctx.lineTo(-11, 9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = BLUE_DEEP;
    ctx.beginPath();
    ctx.moveTo(-8, -7);
    ctx.lineTo(-5, -10);
    ctx.lineTo(5, -10);
    ctx.lineTo(8, -7);
    ctx.lineTo(9, 8);
    ctx.lineTo(5, 11);
    ctx.lineTo(-6, 11);
    ctx.lineTo(-9, 8);
    ctx.closePath();
    ctx.fill();

    // Back cloak stripe
    ctx.fillStyle = BLUE;
    ctx.fillRect(-2, -9, 4, 20);

    ctx.fillStyle = BLUE_LIGHT;
    ctx.fillRect(-2, -7, 1, 10);


    // Hood from behind
    ctx.fillStyle = OUTLINE;

    ctx.beginPath();
    ctx.moveTo(-9, -10);
    ctx.lineTo(-8, -20);
    ctx.lineTo(-3, -27);
    ctx.lineTo(3, -27);
    ctx.lineTo(8, -20);
    ctx.lineTo(9, -10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = BLUE_DEEP;

    ctx.beginPath();
    ctx.moveTo(-7, -11);
    ctx.lineTo(-6, -19);
    ctx.lineTo(-2, -24);
    ctx.lineTo(2, -24);
    ctx.lineTo(6, -19);
    ctx.lineTo(7, -11);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = BLUE_LIGHT;
    ctx.fillRect(-5, -19, 2, 7);


    // Staff behind
    const sx = 14;

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx, 13);
    ctx.lineTo(sx + 3, -18);
    ctx.stroke();

    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, 13);
    ctx.lineTo(sx + 3, -18);
    ctx.stroke();

    const cx = sx + 3;
    const cy = -20;

    ctx.fillStyle = MAGIC;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 4);
    ctx.lineTo(cx + 4, cy);
    ctx.lineTo(cx, cy + 4);
    ctx.lineTo(cx - 4, cy);
    ctx.closePath();
    ctx.fill();
  }


  // ==========================================================
  // LEFT â€” SIDE CASTING POSE
  // ==========================================================

  else if (dir === 'LEFT') {

    // Feet staggered
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-8 - step, 8, 6, 6);
    ctx.fillRect(3 + step, 9, 6, 5);

    ctx.fillStyle = BLUE_DARK;
    ctx.fillRect(-7 - step, 9, 5, 4);
    ctx.fillRect(4 + step, 10, 5, 3);


    // Body leaning LEFT
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.lineTo(-9, -11);
    ctx.lineTo(-3, -13);
    ctx.lineTo(7, -10);
    ctx.lineTo(10, -2);
    ctx.lineTo(7, 10);
    ctx.lineTo(2, 13);
    ctx.lineTo(-7, 10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = BLUE_DEEP;
    ctx.beginPath();
    ctx.moveTo(-8, -5);
    ctx.lineTo(-7, -9);
    ctx.lineTo(-2, -11);
    ctx.lineTo(5, -9);
    ctx.lineTo(8, -2);
    ctx.lineTo(5, 8);
    ctx.lineTo(1, 11);
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = BLUE;
    ctx.fillRect(-4, -8, 4, 17);

    ctx.fillStyle = BLUE_LIGHT;
    ctx.fillRect(-4, -6, 2, 7);


    // Arm reaching LEFT
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-13, -5, 6, 8);

    ctx.fillStyle = BLUE;
    ctx.fillRect(-12, -4, 5, 6);

    ctx.fillStyle = SKIN;
    ctx.fillRect(-14, -1, 4, 3);


    // Head shifted LEFT
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-9, -14, 14, 10);

    ctx.fillStyle = SKIN;
    ctx.fillRect(-8, -10, 8, 7);

    // Nose
    ctx.fillRect(-10, -7, 3, 3);

    ctx.fillStyle = SKIN_DARK;
    ctx.fillRect(-7, -2, 6, 2);


    // Hat leaning LEFT
    ctx.fillStyle = OUTLINE;

    ctx.fillRect(-14, -15, 25, 5);

    ctx.beginPath();
    ctx.moveTo(-10, -15);
    ctx.lineTo(-12, -22);
    ctx.lineTo(-8, -28);
    ctx.lineTo(-2, -31);
    ctx.lineTo(3, -27);
    ctx.lineTo(6, -17);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = BLUE_DEEP;

    ctx.beginPath();
    ctx.moveTo(-9, -15);
    ctx.lineTo(-10, -21);
    ctx.lineTo(-7, -26);
    ctx.lineTo(-2, -28);
    ctx.lineTo(2, -25);
    ctx.lineTo(5, -17);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = BLUE_LIGHT;
    ctx.fillRect(-8, -22, 2, 6);


    // Staff FORWARD
    const sx = -14;

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(sx, 12);
    ctx.lineTo(sx - 7, -19);
    ctx.stroke();

    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(sx, 12);
    ctx.lineTo(sx - 7, -19);
    ctx.stroke();

    const cx = sx - 7;
    const cy = -21;

    ctx.fillStyle = MAGIC;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx + 5, cy);
    ctx.lineTo(cx, cy + 5);
    ctx.lineTo(cx - 5, cy);
    ctx.closePath();
    ctx.fill();
  }


  // ==========================================================
  // RIGHT â€” SIDE CASTING POSE
  // ==========================================================

  else {

    // Feet staggered opposite
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-8 + step, 9, 6, 5);
    ctx.fillRect(3 - step, 8, 6, 6);

    ctx.fillStyle = BLUE_DARK;
    ctx.fillRect(-7 + step, 10, 5, 3);
    ctx.fillRect(4 - step, 9, 5, 4);


    // Body leaning RIGHT
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(-7, -10);
    ctx.lineTo(3, -13);
    ctx.lineTo(9, -11);
    ctx.lineTo(10, -6);
    ctx.lineTo(12, 0);
    ctx.lineTo(7, 10);
    ctx.lineTo(-2, 13);
    ctx.lineTo(-7, 10);
    ctx.lineTo(-10, -2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = BLUE_DEEP;
    ctx.beginPath();
    ctx.moveTo(-5, -9);
    ctx.lineTo(2, -11);
    ctx.lineTo(7, -9);
    ctx.lineTo(8, -5);
    ctx.lineTo(9, 0);
    ctx.lineTo(5, 8);
    ctx.lineTo(1, 11);
    ctx.lineTo(-6, 8);
    ctx.lineTo(-8, -2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = BLUE;
    ctx.fillRect(0, -8, 4, 17);

    ctx.fillStyle = BLUE_LIGHT;
    ctx.fillRect(2, -6, 2, 7);


    // Arm reaching RIGHT
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(7, -5, 6, 8);

    ctx.fillStyle = BLUE;
    ctx.fillRect(7, -4, 5, 6);

    ctx.fillStyle = SKIN;
    ctx.fillRect(10, -1, 4, 3);


    // Head shifted RIGHT
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-5, -14, 14, 10);

    ctx.fillStyle = SKIN;
    ctx.fillRect(0, -10, 8, 7);

    // Nose
    ctx.fillRect(6, -7, 3, 3);

    ctx.fillStyle = SKIN_DARK;
    ctx.fillRect(1, -2, 6, 2);


    // Hat leaning RIGHT
    ctx.fillStyle = OUTLINE;

    ctx.fillRect(-11, -15, 25, 5);

    ctx.beginPath();
    ctx.moveTo(-6, -17);
    ctx.lineTo(-3, -27);
    ctx.lineTo(2, -31);
    ctx.lineTo(8, -28);
    ctx.lineTo(12, -22);
    ctx.lineTo(10, -15);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = BLUE_DEEP;

    ctx.beginPath();
    ctx.moveTo(-5, -17);
    ctx.lineTo(-2, -26);
    ctx.lineTo(2, -28);
    ctx.lineTo(7, -26);
    ctx.lineTo(10, -21);
    ctx.lineTo(9, -16);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = BLUE_LIGHT;
    ctx.fillRect(4, -23, 2, 6);


    // Staff FORWARD
    const sx = 14;

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(sx, 12);
    ctx.lineTo(sx + 7, -19);
    ctx.stroke();

    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(sx, 12);
    ctx.lineTo(sx + 7, -19);
    ctx.stroke();

    const cx = sx + 7;
    const cy = -21;

    ctx.fillStyle = MAGIC;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx + 5, cy);
    ctx.lineTo(cx, cy + 5);
    ctx.lineTo(cx - 5, cy);
    ctx.closePath();
    ctx.fill();
  }


  // ==========================================================
  // MAGE ATTACK
  // ==========================================================

  if (attack) {

    const k = attackFrame / 3;

    let ax = 0;
    let ay = -20;

    if (dir === 'LEFT') {
      ax = -21;
      ay = -21;
    } else if (dir === 'RIGHT') {
      ax = 21;
      ay = -21;
    } else if (dir === 'UP') {
      ax = 17;
      ay = -20;
    } else {
      ax = -17;
      ay = -20;
    }

    ctx.globalAlpha = 0.35 + k * 0.65;

    ctx.fillStyle = MAGIC_DARK;
    ctx.beginPath();
    ctx.arc(ax, ay, 7 + k * 6, 0, PI2);
    ctx.fill();

    ctx.fillStyle = MAGIC;
    ctx.beginPath();
    ctx.arc(ax, ay, 4 + k * 4, 0, PI2);
    ctx.fill();

    ctx.fillStyle = MAGIC_LIGHT;
    ctx.beginPath();
    ctx.arc(ax - 1, ay - 1, 2, 0, PI2);
    ctx.fill();

    ctx.globalAlpha = 1;
  }

  ctx.restore();
}


// ============================================================
// RAEL â€” PYROMANCER
// ============================================================

function drawTopDownRael(x, y, pl, time) {

  const moving = Math.hypot(pl.velX, pl.velY) > 0.4;
  const dir = getCharacterDirection(pl);

  const walkFrame = moving ? Math.floor(time / 105) % 4 : 0;
  const step = moving ? [0, -2, 0, 2][walkFrame] : 0;

  const bob = moving
    ? [0, -1, 0, 1][walkFrame]
    : Math.sin(time * 0.003) * 0.35;

  const attack = pl.attackPulse > 0.01;
  const attackFrame = attack
    ? Math.min(3, Math.floor((1 - pl.attackPulse) * 4))
    : 0;

  const px = v => Math.round(v);

  ctx.save();
  ctx.translate(px(x), px(y + bob));
  ctx.imageSmoothingEnabled = false;

  const OUTLINE = '#17121a';
  const PAL = pl.palette || {};

  const RED_DARK  = PAL.d1 || '#641d25';
  const RED_DEEP  = PAL.d2 || '#8f292c';
  const RED       = PAL.m  || '#c63c30';
  const RED_LIGHT = PAL.l  || '#ef6040';

  const FIRE_DARK  = '#b82d18';
  const FIRE        = '#ff612e';
  const FIRE_LIGHT = '#ffd45a';

  const SKIN      = '#e3a17c';
  const SKIN_DARK = '#9d5c4e';

  const WOOD = '#70402b';


  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.44)';
  ctx.beginPath();
  ctx.ellipse(1, 13, 13 + (moving ? 1 : 0), 5, 0, 0, PI2);
  ctx.fill();


  // ==========================================================
  // DOWN â€” AGGRESSIVE FIRE CAST
  // ==========================================================

  if (dir === 'DOWN') {

    // Feet
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-9 + step, 8, 5, 7);
    ctx.fillRect(4 - step, 8, 5, 7);

    ctx.fillStyle = RED_DARK;
    ctx.fillRect(-8 + step, 9, 4, 5);
    ctx.fillRect(5 - step, 9, 4, 5);


    // Robe
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(-11, -5);
    ctx.lineTo(-8, -11);
    ctx.lineTo(-4, -14);
    ctx.lineTo(5, -13);
    ctx.lineTo(10, -8);
    ctx.lineTo(12, 0);
    ctx.lineTo(9, 10);
    ctx.lineTo(5, 13);
    ctx.lineTo(-7, 13);
    ctx.lineTo(-11, 8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = RED_DEEP;
    ctx.beginPath();
    ctx.moveTo(-9, -5);
    ctx.lineTo(-7, -9);
    ctx.lineTo(-3, -12);
    ctx.lineTo(4, -11);
    ctx.lineTo(8, -7);
    ctx.lineTo(9, 0);
    ctx.lineTo(7, 8);
    ctx.lineTo(4, 11);
    ctx.lineTo(-6, 11);
    ctx.lineTo(-9, 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = RED;
    ctx.fillRect(-5, -8, 4, 18);

    ctx.fillStyle = RED_LIGHT;
    ctx.fillRect(-4, -6, 2, 8);


    // Fire belt
    ctx.fillStyle = FIRE_DARK;
    ctx.fillRect(-7, 8, 14, 3);

    ctx.fillStyle = FIRE;
    ctx.fillRect(-6, 8, 12, 2);


    // Arms raised
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-12, -5, 5, 8);
    ctx.fillRect(7, -5, 5, 8);

    ctx.fillStyle = RED;
    ctx.fillRect(-11, -4, 4, 6);
    ctx.fillRect(7, -4, 4, 6);

    ctx.fillStyle = SKIN;
    ctx.fillRect(-10, -1, 3, 3);
    ctx.fillRect(9, -1, 3, 3);


    // Head
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-7, -14, 14, 10);

    ctx.fillStyle = SKIN;
    ctx.fillRect(-5, -10, 10, 7);
    ctx.fillRect(-4, -3, 8, 3);


    // Hood
    ctx.fillStyle = OUTLINE;

    ctx.beginPath();
    ctx.moveTo(-10, -13);
    ctx.lineTo(-7, -20);
    ctx.lineTo(-3, -24);
    ctx.lineTo(3, -24);
    ctx.lineTo(8, -20);
    ctx.lineTo(10, -13);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = RED_DEEP;

    ctx.beginPath();
    ctx.moveTo(-8, -14);
    ctx.lineTo(-6, -19);
    ctx.lineTo(-2, -22);
    ctx.lineTo(3, -22);
    ctx.lineTo(6, -19);
    ctx.lineTo(8, -14);
    ctx.closePath();
    ctx.fill();


    // Staff in front
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(13, 12);
    ctx.lineTo(17, -19);
    ctx.stroke();

    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(13, 12);
    ctx.lineTo(17, -19);
    ctx.stroke();

    // Fire
    ctx.fillStyle = FIRE_DARK;
    ctx.beginPath();
    ctx.moveTo(17, -14);
    ctx.lineTo(11, -18);
    ctx.lineTo(14, -24);
    ctx.lineTo(18, -30);
    ctx.lineTo(20, -23);
    ctx.lineTo(24, -27);
    ctx.lineTo(23, -18);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = FIRE;
    ctx.beginPath();
    ctx.moveTo(18, -16);
    ctx.lineTo(15, -20);
    ctx.lineTo(18, -26);
    ctx.lineTo(20, -20);
    ctx.lineTo(22, -23);
    ctx.lineTo(22, -18);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = FIRE_LIGHT;
    ctx.fillRect(18, -21, 3, 4);
  }


  // ==========================================================
  // UP â€” FLAME / CLOAK FROM BEHIND
  // ==========================================================

  else if (dir === 'UP') {

    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-9 - step, 8, 5, 7);
    ctx.fillRect(4 + step, 8, 5, 7);

    ctx.fillStyle = RED_DARK;
    ctx.fillRect(-8 - step, 9, 4, 5);
    ctx.fillRect(5 + step, 9, 4, 5);


    // Cloak
    ctx.fillStyle = OUTLINE;

    ctx.beginPath();
    ctx.moveTo(-10, -7);
    ctx.lineTo(-7, -13);
    ctx.lineTo(7, -13);
    ctx.lineTo(10, -7);
    ctx.lineTo(11, 10);
    ctx.lineTo(6, 13);
    ctx.lineTo(-7, 13);
    ctx.lineTo(-11, 9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = RED_DEEP;

    ctx.beginPath();
    ctx.moveTo(-8, -7);
    ctx.lineTo(-5, -11);
    ctx.lineTo(5, -11);
    ctx.lineTo(8, -7);
    ctx.lineTo(9, 9);
    ctx.lineTo(5, 11);
    ctx.lineTo(-6, 11);
    ctx.lineTo(-9, 8);
    ctx.closePath();
    ctx.fill();

    // Central fire rune
    ctx.fillStyle = FIRE;
    ctx.fillRect(-2, -6, 4, 12);

    ctx.fillStyle = FIRE_LIGHT;
    ctx.fillRect(-1, -4, 2, 5);


    // Hood back
    ctx.fillStyle = OUTLINE;

    ctx.beginPath();
    ctx.moveTo(-9, -10);
    ctx.lineTo(-8, -19);
    ctx.lineTo(-3, -26);
    ctx.lineTo(3, -26);
    ctx.lineTo(8, -19);
    ctx.lineTo(9, -10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = RED_DEEP;

    ctx.beginPath();
    ctx.moveTo(-7, -11);
    ctx.lineTo(-6, -18);
    ctx.lineTo(-2, -23);
    ctx.lineTo(2, -23);
    ctx.lineTo(6, -18);
    ctx.lineTo(7, -11);
    ctx.closePath();
    ctx.fill();


    // Staff behind right
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(14, 13);
    ctx.lineTo(18, -20);
    ctx.stroke();

    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(14, 13);
    ctx.lineTo(18, -20);
    ctx.stroke();

    ctx.fillStyle = FIRE;
    ctx.fillRect(15, -27, 7, 8);

    ctx.fillStyle = FIRE_LIGHT;
    ctx.fillRect(18, -25, 2, 4);
  }


  // ==========================================================
  // LEFT / RIGHT â€” LUNGING FIRE POSES
  // ==========================================================

  else {

    const right = dir === 'RIGHT';
    const s = right ? 1 : -1;

    // Feet
    ctx.fillStyle = OUTLINE;

    if (right) {
      ctx.fillRect(-8 + step, 9, 6, 5);
      ctx.fillRect(3 - step, 7, 6, 6);
    } else {
      ctx.fillRect(-8 - step, 7, 6, 6);
      ctx.fillRect(3 + step, 9, 6, 5);
    }

    ctx.fillStyle = RED_DARK;

    ctx.fillRect(-7 + s * step, 10, 5, 3);
    ctx.fillRect(4 - s * step, 8, 5, 4);


    // Leaning body
    ctx.fillStyle = OUTLINE;

    ctx.beginPath();

    if (right) {
      ctx.moveTo(-7, -10);
      ctx.lineTo(3, -14);
      ctx.lineTo(10, -9);
      ctx.lineTo(12, 0);
      ctx.lineTo(7, 10);
      ctx.lineTo(-2, 13);
      ctx.lineTo(-8, 7);
      ctx.lineTo(-10, -2);
    } else {
      ctx.moveTo(-10, -9);
      ctx.lineTo(-3, -14);
      ctx.lineTo(7, -10);
      ctx.lineTo(10, -2);
      ctx.lineTo(8, 7);
      ctx.lineTo(2, 13);
      ctx.lineTo(-7, 10);
      ctx.lineTo(-12, 0);
    }

    ctx.closePath();
    ctx.fill();


    ctx.fillStyle = RED_DEEP;

    ctx.beginPath();

    if (right) {
      ctx.moveTo(-5, -8);
      ctx.lineTo(3, -11);
      ctx.lineTo(8, -8);
      ctx.lineTo(9, 0);
      ctx.lineTo(5, 8);
      ctx.lineTo(-2, 10);
      ctx.lineTo(-7, 6);
      ctx.lineTo(-8, -2);
    } else {
      ctx.moveTo(-8, -7);
      ctx.lineTo(-3, -11);
      ctx.lineTo(5, -8);
      ctx.lineTo(8, -2);
      ctx.lineTo(6, 7);
      ctx.lineTo(1, 10);
      ctx.lineTo(-6, 7);
      ctx.lineTo(-9, 0);
    }

    ctx.closePath();
    ctx.fill();


    // Fire stripe
    ctx.fillStyle = FIRE;
    ctx.fillRect(-1, -8, 3, 17);


    // Head
    ctx.fillStyle = OUTLINE;

    if (right) {
      ctx.fillRect(-4, -14, 14, 10);

      ctx.fillStyle = SKIN;
      ctx.fillRect(1, -10, 8, 7);
      ctx.fillRect(7, -7, 3, 3);

    } else {
      ctx.fillRect(-10, -14, 14, 10);

      ctx.fillStyle = SKIN;
      ctx.fillRect(-9, -10, 8, 7);
      ctx.fillRect(-10, -7, 3, 3);
    }


    // Hood
    ctx.fillStyle = OUTLINE;

    if (right) {

      ctx.beginPath();
      ctx.moveTo(-8, -13);
      ctx.lineTo(-5, -21);
      ctx.lineTo(0, -26);
      ctx.lineTo(6, -25);
      ctx.lineTo(10, -18);
      ctx.lineTo(11, -13);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = RED_DEEP;

      ctx.beginPath();
      ctx.moveTo(-6, -14);
      ctx.lineTo(-3, -20);
      ctx.lineTo(1, -23);
      ctx.lineTo(5, -22);
      ctx.lineTo(8, -17);
      ctx.lineTo(9, -14);
      ctx.closePath();
      ctx.fill();

    } else {

      ctx.beginPath();
      ctx.moveTo(-11, -13);
      ctx.lineTo(-10, -18);
      ctx.lineTo(-6, -25);
      ctx.lineTo(0, -26);
      ctx.lineTo(5, -21);
      ctx.lineTo(8, -13);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = RED_DEEP;

      ctx.beginPath();
      ctx.moveTo(-9, -14);
      ctx.lineTo(-8, -17);
      ctx.lineTo(-5, -22);
      ctx.lineTo(-1, -23);
      ctx.lineTo(3, -20);
      ctx.lineTo(6, -14);
      ctx.closePath();
      ctx.fill();
    }


    // Forward arm
    ctx.fillStyle = OUTLINE;

    if (right) {
      ctx.fillRect(7, -5, 7, 7);

      ctx.fillStyle = RED;
      ctx.fillRect(8, -4, 6, 5);

    } else {
      ctx.fillRect(-14, -5, 7, 7);

      ctx.fillStyle = RED;
      ctx.fillRect(-14, -4, 6, 5);
    }


    // Staff thrust forward
    const sx = s * 14;

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(sx * 0.8, 11);
    ctx.lineTo(sx * 1.55, -20);
    ctx.stroke();

    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(sx * 0.8, 11);
    ctx.lineTo(sx * 1.55, -20);
    ctx.stroke();

    const fx = sx * 1.55;
    const fy = -22;

    ctx.fillStyle = FIRE_DARK;

    ctx.beginPath();
    ctx.moveTo(fx, fy + 6);
    ctx.lineTo(fx - s * 5, fy);
    ctx.lineTo(fx - s * 2, fy - 8);
    ctx.lineTo(fx + s * 1, fy - 13);
    ctx.lineTo(fx + s * 4, fy - 5);
    ctx.lineTo(fx + s * 7, fy - 8);
    ctx.lineTo(fx + s * 6, fy + 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = FIRE;
    ctx.fillRect(fx - 2, fy - 3, 5, 7);

    ctx.fillStyle = FIRE_LIGHT;
    ctx.fillRect(fx - 1, fy - 2, 2, 4);
  }


  // ----------------------------------------------------------
  // RAEL ATTACK
  // ----------------------------------------------------------

  if (attack) {

    const k = attackFrame / 3;

    let fx = 0;
    let fy = -20;

    if (dir === 'LEFT') {
      fx = -23;
      fy = -18;
    } else if (dir === 'RIGHT') {
      fx = 23;
      fy = -18;
    } else if (dir === 'UP') {
      fx = 18;
      fy = -22;
    } else {
      fx = 18;
      fy = -21;
    }

    ctx.globalAlpha = 0.35 + k * 0.65;

    ctx.fillStyle = FIRE_DARK;
    ctx.beginPath();
    ctx.arc(fx, fy, 8 + k * 8, 0, PI2);
    ctx.fill();

    ctx.fillStyle = FIRE;
    ctx.beginPath();
    ctx.arc(fx, fy, 5 + k * 5, 0, PI2);
    ctx.fill();

    ctx.fillStyle = FIRE_LIGHT;
    ctx.beginPath();
    ctx.arc(fx - 2, fy - 2, 2 + k * 2, 0, PI2);
    ctx.fill();

    ctx.globalAlpha = 1;
  }

  ctx.restore();
}


// ============================================================
// BRIGA â€” SENTINEL
// ============================================================

function drawTopDownBriga(x, y, pl, time) {

  const moving = Math.hypot(pl.velX, pl.velY) > 0.4;
  const dir = getCharacterDirection(pl);

  const walkFrame = moving ? Math.floor(time / 145) % 4 : 0;
  const step = moving ? [0, -2, 0, 2][walkFrame] : 0;

  const bob = moving
    ? [0, -1, 0, 1][walkFrame]
    : Math.sin(time * 0.003) * 0.15;

  const attack = pl.attackPulse > 0.01;
  const attackFrame = attack
    ? Math.min(3, Math.floor((1 - pl.attackPulse) * 4))
    : 0;

  const px = v => Math.round(v);

  ctx.save();
  ctx.translate(px(x), px(y + bob));
  ctx.imageSmoothingEnabled = false;

  const OUTLINE = '#141820';
  const PAL = pl.palette || {};

  const ARMOR_DARK  = PAL.d1 || '#303746';
  const ARMOR_DEEP  = PAL.d2 || '#475365';
  const ARMOR       = PAL.m  || '#697789';
  const ARMOR_LIGHT = PAL.l  || '#aab5c0';

  const GOLD_DARK  = '#70501d';
  const GOLD       = '#b98a2e';
  const GOLD_LIGHT = '#e1bd55';

  const SHIELD_DARK = '#253044';
  const SHIELD      = '#465a78';


  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.50)';
  ctx.beginPath();
  ctx.ellipse(1, 14, 15 + (moving ? 1 : 0), 5, 0, 0, PI2);
  ctx.fill();


  // ==========================================================
  // DOWN â€” SHIELD FRONT
  // ==========================================================

  if (dir === 'DOWN') {

    // Heavy boots
    ctx.fillStyle = OUTLINE;

    ctx.fillRect(-10 + step, 8, 6, 7);
    ctx.fillRect(4 - step, 8, 6, 7);

    ctx.fillStyle = ARMOR_DARK;

    ctx.fillRect(-9 + step, 9, 5, 5);
    ctx.fillRect(5 - step, 9, 5, 5);


    // Huge torso
    ctx.fillStyle = OUTLINE;

    ctx.beginPath();
    ctx.moveTo(-13, -6);
    ctx.lineTo(-11, -11);
    ctx.lineTo(-7, -14);
    ctx.lineTo(7, -14);
    ctx.lineTo(11, -10);
    ctx.lineTo(13, -4);
    ctx.lineTo(12, 9);
    ctx.lineTo(7, 14);
    ctx.lineTo(-8, 14);
    ctx.lineTo(-12, 9);
    ctx.closePath();
    ctx.fill();


    // Armor
    ctx.fillStyle = ARMOR_DEEP;

    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.lineTo(-7, -11);
    ctx.lineTo(7, -11);
    ctx.lineTo(10, -6);
    ctx.lineTo(9, 8);
    ctx.lineTo(5, 11);
    ctx.lineTo(-6, 11);
    ctx.lineTo(-9, 8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = ARMOR;
    ctx.fillRect(-5, -9, 5, 19);

    ctx.fillStyle = ARMOR_LIGHT;
    ctx.fillRect(-4, -8, 2, 9);


    // Chest emblem
    ctx.fillStyle = GOLD_DARK;
    ctx.fillRect(-3, -5, 7, 7);

    ctx.fillStyle = GOLD;
    ctx.fillRect(-2, -4, 5, 5);

    ctx.fillStyle = GOLD_LIGHT;
    ctx.fillRect(-1, -3, 3, 2);


    // Shoulders
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-14, -6, 6, 8);
    ctx.fillRect(8, -6, 6, 8);

    ctx.fillStyle = ARMOR;
    ctx.fillRect(-13, -5, 5, 6);
    ctx.fillRect(9, -5, 5, 6);


    // Helmet
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-8, -16, 16, 12);

    ctx.fillStyle = ARMOR_DEEP;
    ctx.fillRect(-6, -14, 12, 9);

    ctx.fillStyle = ARMOR;
    ctx.fillRect(-6, -16, 12, 4);

    ctx.fillStyle = ARMOR_LIGHT;
    ctx.fillRect(-4, -15, 3, 4);


    // Visor
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-6, -8, 12, 4);

    ctx.fillStyle = GOLD_LIGHT;
    ctx.fillRect(-4, -7, 2, 1);
    ctx.fillRect(2, -7, 2, 1);


    // Shield FRONT
    ctx.fillStyle = OUTLINE;

    ctx.beginPath();
    ctx.moveTo(-16, -4);
    ctx.lineTo(-8, -7);
    ctx.lineTo(-5, 4);
    ctx.lineTo(-10, 13);
    ctx.lineTo(-17, 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = SHIELD_DARK;

    ctx.beginPath();
    ctx.moveTo(-15, -3);
    ctx.lineTo(-9, -5);
    ctx.lineTo(-7, 4);
    ctx.lineTo(-11, 10);
    ctx.lineTo(-15, 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = SHIELD;
    ctx.fillRect(-12, 0, 4, 7);

    ctx.fillStyle = GOLD;
    ctx.fillRect(-11, 2, 2, 5);


    // Sword right
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(17, -10);
    ctx.stroke();

    ctx.strokeStyle = ARMOR_LIGHT;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(17, -10);
    ctx.stroke();
  }


  // ==========================================================
  // UP â€” ARMORED BACK
  // ==========================================================

  else if (dir === 'UP') {

    ctx.fillStyle = OUTLINE;

    ctx.fillRect(-10 - step, 8, 6, 7);
    ctx.fillRect(4 + step, 8, 6, 7);

    ctx.fillStyle = ARMOR_DARK;

    ctx.fillRect(-9 - step, 9, 5, 5);
    ctx.fillRect(5 + step, 9, 5, 5);


    // Wide back
    ctx.fillStyle = OUTLINE;

    ctx.beginPath();
    ctx.moveTo(-13, -7);
    ctx.lineTo(-10, -12);
    ctx.lineTo(10, -12);
    ctx.lineTo(13, -7);
    ctx.lineTo(12, 10);
    ctx.lineTo(7, 14);
    ctx.lineTo(-8, 14);
    ctx.lineTo(-12, 10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = ARMOR_DEEP;

    ctx.beginPath();
    ctx.moveTo(-10, -7);
    ctx.lineTo(-7, -10);
    ctx.lineTo(7, -10);
    ctx.lineTo(10, -7);
    ctx.lineTo(9, 9);
    ctx.lineTo(5, 11);
    ctx.lineTo(-6, 11);
    ctx.lineTo(-9, 9);
    ctx.closePath();
    ctx.fill();


    // Back plate
    ctx.fillStyle = ARMOR;
    ctx.fillRect(-5, -8, 10, 17);

    ctx.fillStyle = ARMOR_LIGHT;
    ctx.fillRect(-4, -7, 2, 11);


    // Helmet back
    ctx.fillStyle = OUTLINE;

    ctx.beginPath();
    ctx.moveTo(-9, -9);
    ctx.lineTo(-8, -17);
    ctx.lineTo(-4, -20);
    ctx.lineTo(4, -20);
    ctx.lineTo(8, -17);
    ctx.lineTo(9, -9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = ARMOR_DEEP;

    ctx.beginPath();
    ctx.moveTo(-7, -10);
    ctx.lineTo(-6, -16);
    ctx.lineTo(-3, -18);
    ctx.lineTo(3, -18);
    ctx.lineTo(6, -16);
    ctx.lineTo(7, -10);
    ctx.closePath();
    ctx.fill();


    // Shield on back
    ctx.fillStyle = OUTLINE;

    ctx.beginPath();
    ctx.moveTo(10, -4);
    ctx.lineTo(17, -7);
    ctx.lineTo(19, 5);
    ctx.lineTo(14, 12);
    ctx.lineTo(9, 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = SHIELD;
    ctx.fillRect(12, -2, 4, 10);


    // Sword behind
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(-10, 10);
    ctx.lineTo(-17, -11);
    ctx.stroke();

    ctx.strokeStyle = ARMOR_LIGHT;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(-10, 10);
    ctx.lineTo(-17, -11);
    ctx.stroke();
  }


  // ==========================================================
  // LEFT / RIGHT â€” SIDE TANK POSES
  // ==========================================================

  else {

    const right = dir === 'RIGHT';
    const s = right ? 1 : -1;

    // Staggered feet
    ctx.fillStyle = OUTLINE;

    if (right) {
      ctx.fillRect(-8 + step, 9, 7, 5);
      ctx.fillRect(3 - step, 7, 7, 7);
    } else {
      ctx.fillRect(-10 - step, 7, 7, 7);
      ctx.fillRect(1 + step, 9, 7, 5);
    }

    ctx.fillStyle = ARMOR_DARK;
    ctx.fillRect(-7 + s * step, 10, 5, 3);
    ctx.fillRect(4 - s * step, 8, 5, 5);


    // Side body
    ctx.fillStyle = OUTLINE;

    ctx.beginPath();

    if (right) {
      ctx.moveTo(-7, -11);
      ctx.lineTo(4, -14);
      ctx.lineTo(10, -8);
      ctx.lineTo(12, 2);
      ctx.lineTo(8, 11);
      ctx.lineTo(-3, 13);
      ctx.lineTo(-9, 7);
      ctx.lineTo(-10, -3);
    } else {
      ctx.moveTo(-10, -8);
      ctx.lineTo(-4, -14);
      ctx.lineTo(7, -11);
      ctx.lineTo(10, -3);
      ctx.lineTo(9, 7);
      ctx.lineTo(3, 13);
      ctx.lineTo(-8, 11);
      ctx.lineTo(-12, 2);
    }

    ctx.closePath();
    ctx.fill();


    ctx.fillStyle = ARMOR_DEEP;

    ctx.beginPath();

    if (right) {
      ctx.moveTo(-5, -9);
      ctx.lineTo(3, -11);
      ctx.lineTo(7, -7);
      ctx.lineTo(9, 1);
      ctx.lineTo(6, 8);
      ctx.lineTo(-2, 10);
      ctx.lineTo(-7, 6);
      ctx.lineTo(-8, -2);
    } else {
      ctx.moveTo(-8, -6);
      ctx.lineTo(-4, -11);
      ctx.lineTo(4, -9);
      ctx.lineTo(8, -2);
      ctx.lineTo(6, 7);
      ctx.lineTo(1, 10);
      ctx.lineTo(-6, 8);
      ctx.lineTo(-9, 1);
    }

    ctx.closePath();
    ctx.fill();


    // Side armor highlight
    ctx.fillStyle = ARMOR;
    ctx.fillRect(right ? 1 : -4, -8, 4, 17);

    ctx.fillStyle = ARMOR_LIGHT;
    ctx.fillRect(right ? 2 : -3, -7, 2, 8);


    // Head / helmet
    ctx.fillStyle = OUTLINE;

    if (right) {
      ctx.fillRect(-4, -15, 14, 11);

      ctx.fillStyle = ARMOR_DEEP;
      ctx.fillRect(0, -13, 9, 7);

      ctx.fillStyle = ARMOR_LIGHT;
      ctx.fillRect(2, -13, 3, 4);

      // visor
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(4, -8, 7, 3);

    } else {
      ctx.fillRect(-10, -15, 14, 11);

      ctx.fillStyle = ARMOR_DEEP;
      ctx.fillRect(-9, -13, 9, 7);

      ctx.fillStyle = ARMOR_LIGHT;
      ctx.fillRect(-7, -13, 3, 4);

      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-11, -8, 7, 3);
    }


    // Front shield
    const shieldX = right ? 15 : -15;

    ctx.fillStyle = OUTLINE;

    ctx.beginPath();
    ctx.moveTo(shieldX - s * 5, -5);
    ctx.lineTo(shieldX + s * 5, -7);
    ctx.lineTo(shieldX + s * 6, 6);
    ctx.lineTo(shieldX, 13);
    ctx.lineTo(shieldX - s * 6, 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = SHIELD;

    ctx.beginPath();
    ctx.moveTo(shieldX - s * 4, -4);
    ctx.lineTo(shieldX + s * 4, -5);
    ctx.lineTo(shieldX + s * 5, 5);
    ctx.lineTo(shieldX, 10);
    ctx.lineTo(shieldX - s * 5, 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = GOLD;
    ctx.fillRect(shieldX - 1, 0, 2, 7);


    // Sword behind
    const swordX = -s * 12;

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(swordX, 10);
    ctx.lineTo(swordX - s * 8, -10);
    ctx.stroke();

    ctx.strokeStyle = ARMOR_LIGHT;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(swordX, 10);
    ctx.lineTo(swordX - s * 8, -10);
    ctx.stroke();
  }


  // ----------------------------------------------------------
  // BRIGA ATTACK â€” HEAVY SWING
  // ----------------------------------------------------------

  if (attack) {

    const k = attackFrame / 3;

    ctx.globalAlpha = 0.25 + k * 0.75;
    ctx.strokeStyle = GOLD_LIGHT;
    ctx.lineWidth = 3;

    if (dir === 'DOWN') {

      ctx.beginPath();
      ctx.arc(0, 0, 17 + k * 7, -0.4, 1.8);
      ctx.stroke();

    } else if (dir === 'UP') {

      ctx.beginPath();
      ctx.arc(0, 0, 18 + k * 7, 1.4, 4.2);
      ctx.stroke();

    } else if (dir === 'LEFT') {

      ctx.beginPath();
      ctx.arc(0, 0, 18 + k * 7, 1.8, 4.5);
      ctx.stroke();

    } else {

      ctx.beginPath();
      ctx.arc(0, 0, 18 + k * 7, -1.3, 1.4);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
  }

  ctx.restore();
}


// ============================================================
// NIX â€” SHADOWBLADE
// ============================================================

function drawTopDownNix(x, y, pl, time) {

  const moving = Math.hypot(pl.velX, pl.velY) > 0.4;
  const dir = getCharacterDirection(pl);

  const walkFrame = moving ? Math.floor(time / 82) % 4 : 0;
  const step = moving ? [0, -2, 0, 2][walkFrame] : 0;

  const bob = moving
    ? [0, -1, 0, 1][walkFrame]
    : Math.sin(time * 0.004) * 0.4;

  const attack = pl.attackPulse > 0.01;
  const attackFrame = attack
    ? Math.min(3, Math.floor((1 - pl.attackPulse) * 4))
    : 0;

  const px = v => Math.round(v);

  ctx.save();
  ctx.translate(px(x), px(y + bob));
  ctx.imageSmoothingEnabled = false;

  const OUTLINE = '#0c0b15';
  const PAL = pl.palette || {};

  const SHADOW_DARK  = PAL.d1 || '#151225';
  const SHADOW_DEEP  = PAL.d2 || '#24183d';
  const SHADOW       = PAL.m  || '#3b2866';
  const SHADOW_LIGHT = PAL.l  || '#6946a0';

  const PURPLE       = '#9b59e8';
  const PURPLE_LIGHT = '#d7a4ff';

  const SKIN      = '#c88778';
  const SKIN_DARK = '#6d3d55';

  const STEEL      = '#667084';
  const STEEL_LIGHT = '#c4d0df';


  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(1, 13, 12 + (moving ? 1 : 0), 4, 0, 0, PI2);
  ctx.fill();


  // ==========================================================
  // DOWN â€” LOW TWO-BLADE STANCE
  // ==========================================================

  if (dir === 'DOWN') {

    // Feet wide
    ctx.fillStyle = OUTLINE;

    ctx.fillRect(-9 + step, 8, 5, 7);
    ctx.fillRect(4 - step, 8, 5, 7);

    ctx.fillStyle = SHADOW_DARK;

    ctx.fillRect(-8 + step, 9, 4, 5);
    ctx.fillRect(5 - step, 9, 4, 5);


    // Low body
    ctx.fillStyle = OUTLINE;

    ctx.beginPath();
    ctx.moveTo(-9, -5);
    ctx.lineTo(-7, -11);
    ctx.lineTo(-3, -13);
    ctx.lineTo(4, -13);
    ctx.lineTo(8, -9);
    ctx.lineTo(10, -2);
    ctx.lineTo(8, 9);
    ctx.lineTo(5, 12);
    ctx.lineTo(-5, 12);
    ctx.lineTo(-9, 8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = SHADOW_DEEP;

    ctx.beginPath();
    ctx.moveTo(-7, -5);
    ctx.lineTo(-5, -9);
    ctx.lineTo(-2, -11);
    ctx.lineTo(3, -11);
    ctx.lineTo(6, -8);
    ctx.lineTo(7, -2);
    ctx.lineTo(6, 8);
    ctx.lineTo(3, 10);
    ctx.lineTo(-4, 10);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = SHADOW;
    ctx.fillRect(-4, -8, 3, 17);

    ctx.fillStyle = SHADOW_LIGHT;
    ctx.fillRect(-3, -7, 1, 7);


    // Sash
    ctx.fillStyle = PURPLE;
    ctx.fillRect(-7, 4, 14, 2);

    ctx.fillRect(2, 5, 3, 7);


    // Arms spread
    ctx.fillStyle = OUTLINE;

    ctx.fillRect(-11, -3, 4, 8);
    ctx.fillRect(7, -3, 4, 8);

    ctx.fillStyle = SHADOW;

    ctx.fillRect(-10, -2, 3, 6);
    ctx.fillRect(7, -2, 3, 6);

    ctx.fillStyle = SKIN;

    ctx.fillRect(-9, 3, 3, 3);
    ctx.fillRect(8, 3, 3, 3);


    // Head
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-7, -14, 14, 10);

    ctx.fillStyle = SKIN_DARK;
    ctx.fillRect(-5, -10, 10, 7);

    ctx.fillStyle = SKIN;
    ctx.fillRect(-3, -8, 7, 4);


    // Mask
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-5, -6, 10, 3);

    ctx.fillStyle = PURPLE_LIGHT;
    ctx.fillRect(-3, -5, 2, 1);
    ctx.fillRect(2, -5, 2, 1);


    // Hood
    ctx.fillStyle = OUTLINE;

    ctx.beginPath();
    ctx.moveTo(-9, -13);
    ctx.lineTo(-7, -19);
    ctx.lineTo(-3, -23);
    ctx.lineTo(3, -23);
    ctx.lineTo(8, -19);
    ctx.lineTo(10, -13);
    ctx.lineTo(6, -10);
    ctx.lineTo(-6, -10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = SHADOW_DEEP;

    ctx.beginPath();
    ctx.moveTo(-7, -13);
    ctx.lineTo(-5, -18);
    ctx.lineTo(-2, -21);
    ctx.lineTo(3, -21);
    ctx.lineTo(6, -18);
    ctx.lineTo(8, -13);
    ctx.lineTo(5, -11);
    ctx.lineTo(-5, -11);
    ctx.closePath();
    ctx.fill();


    // LEFT DAGGER
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(-9, 8);
    ctx.lineTo(-18, -6);
    ctx.stroke();

    ctx.strokeStyle = STEEL_LIGHT;
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(-9, 8);
    ctx.lineTo(-18, -6);
    ctx.stroke();


    // RIGHT DAGGER
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(9, 8);
    ctx.lineTo(18, -6);
    ctx.stroke();

    ctx.strokeStyle = STEEL;
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(9, 8);
    ctx.lineTo(18, -6);
    ctx.stroke();


    // Guards
    ctx.strokeStyle = PURPLE;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-8, 3);

    ctx.moveTo(8, 3);
    ctx.lineTo(14, 0);
    ctx.stroke();
  }


  // ==========================================================
  // UP â€” CROUCHED BACK STANCE
  // ==========================================================

  else if (dir === 'UP') {

    // Feet
    ctx.fillStyle = OUTLINE;

    ctx.fillRect(-9 - step, 8, 5, 7);
    ctx.fillRect(4 + step, 8, 5, 7);

    ctx.fillStyle = SHADOW_DARK;

    ctx.fillRect(-8 - step, 9, 4, 5);
    ctx.fillRect(5 + step, 9, 4, 5);


    // Narrow back
    ctx.fillStyle = OUTLINE;

    ctx.beginPath();
    ctx.moveTo(-9, -6);
    ctx.lineTo(-6, -12);
    ctx.lineTo(5, -13);
    ctx.lineTo(9, -8);
    ctx.lineTo(8, 9);
    ctx.lineTo(4, 12);
    ctx.lineTo(-5, 12);
    ctx.lineTo(-9, 8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = SHADOW_DEEP;

    ctx.beginPath();
    ctx.moveTo(-7, -6);
    ctx.lineTo(-4, -10);
    ctx.lineTo(4, -11);
    ctx.lineTo(7, -7);
    ctx.lineTo(6, 8);
    ctx.lineTo(3, 10);
    ctx.lineTo(-4, 10);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();


    // Purple spine stripe
    ctx.fillStyle = PURPLE;
    ctx.fillRect(-1, -9, 3, 18);


    // Hood from back
    ctx.fillStyle = OUTLINE;

    ctx.beginPath();
    ctx.moveTo(-9, -10);
    ctx.lineTo(-7, -19);
    ctx.lineTo(-3, -24);
    ctx.lineTo(3, -24);
    ctx.lineTo(8, -19);
    ctx.lineTo(9, -10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = SHADOW_DEEP;

    ctx.beginPath();
    ctx.moveTo(-7, -11);
    ctx.lineTo(-5, -18);
    ctx.lineTo(-2, -22);
    ctx.lineTo(2, -22);
    ctx.lineTo(6, -18);
    ctx.lineTo(7, -11);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = SHADOW_LIGHT;
    ctx.fillRect(-5, -18, 2, 7);


    // Daggers raised behind
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(-8, 9);
    ctx.lineTo(-15, -8);

    ctx.moveTo(8, 9);
    ctx.lineTo(15, -8);

    ctx.stroke();

    ctx.strokeStyle = STEEL;
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(-8, 9);
    ctx.lineTo(-15, -8);

    ctx.moveTo(8, 9);
    ctx.lineTo(15, -8);

    ctx.stroke();

    // Cross guards
    ctx.strokeStyle = PURPLE;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(-15, -1);
    ctx.lineTo(-8, 1);

    ctx.moveTo(8, 1);
    ctx.lineTo(15, -1);
    ctx.stroke();
  }


  // ==========================================================
  // LEFT / RIGHT â€” LUNGING ASSASSIN POSES
  // ==========================================================

  else {

    const right = dir === 'RIGHT';
    const s = right ? 1 : -1;

    // Wide staggered stance
    ctx.fillStyle = OUTLINE;

    if (right) {
      ctx.fillRect(-8 + step, 9, 6, 5);
      ctx.fillRect(3 - step, 7, 6, 7);
    } else {
      ctx.fillRect(-9 - step, 7, 6, 7);
      ctx.fillRect(2 + step, 9, 6, 5);
    }

    ctx.fillStyle = SHADOW_DARK;
    ctx.fillRect(-7 + s * step, 10, 5, 3);
    ctx.fillRect(4 - s * step, 8, 5, 5);


    // Body leaning into attack
    ctx.fillStyle = OUTLINE;

    ctx.beginPath();

    if (right) {
      ctx.moveTo(-8, -7);
      ctx.lineTo(-4, -12);
      ctx.lineTo(5, -13);
      ctx.lineTo(9, -7);
      ctx.lineTo(10, 3);
      ctx.lineTo(5, 10);
      ctx.lineTo(-5, 11);
      ctx.lineTo(-10, 5);
    } else {
      ctx.moveTo(-9, -7);
      ctx.lineTo(-5, -13);
      ctx.lineTo(4, -12);
      ctx.lineTo(8, -7);
      ctx.lineTo(10, 5);
      ctx.lineTo(5, 11);
      ctx.lineTo(-5, 10);
      ctx.lineTo(-10, 3);
    }

    ctx.closePath();
    ctx.fill();


    ctx.fillStyle = SHADOW_DEEP;

    ctx.beginPath();

    if (right) {
      ctx.moveTo(-6, -6);
      ctx.lineTo(-3, -10);
      ctx.lineTo(4, -11);
      ctx.lineTo(7, -6);
      ctx.lineTo(8, 2);
      ctx.lineTo(4, 8);
      ctx.lineTo(-4, 9);
      ctx.lineTo(-8, 4);
    } else {
      ctx.moveTo(-7, -6);
      ctx.lineTo(-4, -11);
      ctx.lineTo(3, -10);
      ctx.lineTo(7, -6);
      ctx.lineTo(8, 4);
      ctx.lineTo(4, 9);
      ctx.lineTo(-4, 8);
      ctx.lineTo(-8, 2);
    }

    ctx.closePath();
    ctx.fill();


    // Sash
    ctx.fillStyle = PURPLE;

    if (right) {
      ctx.fillRect(-1, -8, 3, 16);
    } else {
      ctx.fillRect(-2, -8, 3, 16);
    }


    // --------------------------------------------------------
    // HEAD PROFILE
    // --------------------------------------------------------

    ctx.fillStyle = OUTLINE;

    if (right) {

      ctx.fillRect(-4, -15, 14, 11);

      ctx.fillStyle = SKIN_DARK;
      ctx.fillRect(0, -11, 9, 7);

      ctx.fillStyle = SKIN;
      ctx.fillRect(1, -9, 7, 5);

      // Nose
      ctx.fillRect(7, -7, 3, 3);

      // Mask
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(2, -7, 8, 3);

      // Eye
      ctx.fillStyle = PURPLE_LIGHT;
      ctx.fillRect(6, -6, 2, 1);

    } else {

      ctx.fillRect(-10, -15, 14, 11);

      ctx.fillStyle = SKIN_DARK;
      ctx.fillRect(-9, -11, 9, 7);

      ctx.fillStyle = SKIN;
      ctx.fillRect(-8, -9, 7, 5);

      // Nose
      ctx.fillRect(-10, -7, 3, 3);

      // Mask
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-10, -7, 8, 3);

      // Eye
      ctx.fillStyle = PURPLE_LIGHT;
      ctx.fillRect(-8, -6, 2, 1);
    }


    // --------------------------------------------------------
    // HOOD â€” DIFFERENT SHAPE PER SIDE
    // --------------------------------------------------------

    ctx.fillStyle = OUTLINE;

    if (right) {

      ctx.beginPath();
      ctx.moveTo(-8, -13);
      ctx.lineTo(-6, -20);
      ctx.lineTo(-1, -25);
      ctx.lineTo(5, -24);
      ctx.lineTo(9, -19);
      ctx.lineTo(11, -13);
      ctx.lineTo(6, -10);
      ctx.lineTo(-5, -10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = SHADOW_DEEP;

      ctx.beginPath();
      ctx.moveTo(-6, -13);
      ctx.lineTo(-4, -19);
      ctx.lineTo(0, -22);
      ctx.lineTo(4, -22);
      ctx.lineTo(7, -18);
      ctx.lineTo(9, -13);
      ctx.lineTo(5, -11);
      ctx.lineTo(-4, -11);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = SHADOW_LIGHT;
      ctx.fillRect(5, -19, 2, 6);

    } else {

      ctx.beginPath();
      ctx.moveTo(-11, -13);
      ctx.lineTo(-9, -19);
      ctx.lineTo(-5, -24);
      ctx.lineTo(1, -25);
      ctx.lineTo(6, -20);
      ctx.lineTo(8, -13);
      ctx.lineTo(5, -10);
      ctx.lineTo(-6, -10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = SHADOW_DEEP;

      ctx.beginPath();
      ctx.moveTo(-9, -13);
      ctx.lineTo(-7, -18);
      ctx.lineTo(-4, -22);
      ctx.lineTo(0, -22);
      ctx.lineTo(4, -19);
      ctx.lineTo(6, -13);
      ctx.lineTo(3, -11);
      ctx.lineTo(-5, -11);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = SHADOW_LIGHT;
      ctx.fillRect(-7, -19, 2, 6);
    }


    // --------------------------------------------------------
    // FRONT DAGGER â€” LONG DIAGONAL
    // --------------------------------------------------------

    const frontX = s * 10;

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(frontX, 8);
    ctx.lineTo(frontX + s * 12, -9);
    ctx.stroke();

    ctx.strokeStyle = STEEL_LIGHT;
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(frontX, 8);
    ctx.lineTo(frontX + s * 12, -9);
    ctx.stroke();


    // --------------------------------------------------------
    // BACK DAGGER â€” OPPOSITE ANGLE
    // --------------------------------------------------------

    const backX = -s * 8;

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(backX, 8);
    ctx.lineTo(backX - s * 7, -8);
    ctx.stroke();

    ctx.strokeStyle = STEEL;
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(backX, 8);
    ctx.lineTo(backX - s * 7, -8);
    ctx.stroke();


    // Guards
    ctx.strokeStyle = PURPLE;
    ctx.lineWidth = 2;

    ctx.beginPath();

    if (right) {
      ctx.moveTo(7, 1);
      ctx.lineTo(14, 3);

      ctx.moveTo(-11, 0);
      ctx.lineTo(-5, 2);
    } else {
      ctx.moveTo(-7, 1);
      ctx.lineTo(-14, 3);

      ctx.moveTo(11, 0);
      ctx.lineTo(5, 2);
    }

    ctx.stroke();
  }


  // ==========================================================
  // NIX ATTACK â€” DOUBLE SLASH
  // ==========================================================

  if (attack) {

    const k = attackFrame / 3;

    ctx.globalAlpha = 0.3 + k * 0.7;

    ctx.strokeStyle = PURPLE_LIGHT;
    ctx.lineWidth = 2;

    if (dir === 'DOWN') {

      ctx.beginPath();
      ctx.arc(0, 0, 15 + k * 9, 0.1, 1.5);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 15 + k * 9, 1.65, 3.0);
      ctx.stroke();

    } else if (dir === 'UP') {

      ctx.beginPath();
      ctx.arc(0, 0, 15 + k * 9, 3.2, 4.6);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 15 + k * 9, 4.8, 6.1);
      ctx.stroke();

    } else if (dir === 'LEFT') {

      ctx.beginPath();
      ctx.arc(0, 0, 17 + k * 9, 2.1, 4.4);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-5, -3);
      ctx.lineTo(-21 - k * 5, -12);
      ctx.stroke();

    } else {

      ctx.beginPath();
      ctx.arc(0, 0, 17 + k * 9, -1.3, 1.0);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(5, -3);
      ctx.lineTo(21 + k * 5, -12);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
  }


  // Shadow motes
  if (!moving && !attack) {

    for (let i = 0; i < 3; i++) {

      const a = -time * 0.001 + i * 2.1;
      const r = 14 + Math.sin(time * 0.002 + i) * 2;

      const mx = Math.cos(a) * r;
      const my = Math.sin(a) * r * 0.65;

      ctx.globalAlpha =
        0.2 + Math.sin(time * 0.004 + i) * 0.15;

      ctx.fillStyle = PURPLE;

      ctx.fillRect(
        Math.round(mx),
        Math.round(my),
        2,
        2
      );
    }

    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

// Continuous overlay animation shared by every water mirror (prairie lake,
// swamp pool, northern ice, taiga snow): a few slow crossing waves computed
// from WORLD coordinates so the effect never restarts at tile boundaries.
// Colors are tuned per biome via the palette map below.
