// ============================================================
// RUN GOAL: purify hearts or survive, then defeat the Shadow Sovereign
// ============================================================
// A run now has a shape. The final boss awakens as soon as EITHER
//   - RUN_GOAL_HEARTS biome hearts have been purified this run, or
//   - the clock reaches RUN_GOAL_TIME_MS.
// Killing it wins the run: victory screen + bonus Umbra Shards.
const RUN_GOAL_HEARTS = 3;
const RUN_GOAL_TIME_MS = 15 * 60000;
const FINAL_BOSS_HP_MULT = 10;   // bot tests at 15:00: 5x died in 12 s; 12x beat a face-tanking bot at 13% HP left
const FINAL_BOSS_SUMMON_MS = 9000;    // minion ring cadence

function runGoalState() {
  const g = game;
  if (!g.runGoal) g.runGoal = { bossSpawned: false, bossRef: null, won: false, summonT: FINAL_BOSS_SUMMON_MS };
  return g.runGoal;
}

function runGoalReady() {
  const g = game;
  return (g.heartsPurified || 0) >= RUN_GOAL_HEARTS || g.time >= RUN_GOAL_TIME_MS;
}

function spawnFinalBoss() {
  const g = game, rg = runGoalState();
  const before = g.enemies.length;
  spawnEnemy('boss');
  if (g.enemies.length === before) return;      // spawn refused (should not happen)
  const b = g.enemies[g.enemies.length - 1];
  b.hp *= FINAL_BOSS_HP_MULT; b.maxHp = b.hp;
  b.speed *= 0.75;    // slow and tanky: a fight you kite, not a burst check
  // Contact hits are capped at 15% of the player's max HP: with HP capped at
  // 500 the raw late-game boss formula (~245 per hit at 15:00) one-shot builds.
  b.damage = Math.min(b.damage, Math.max(20, g.player.maxHp * 0.15));
  b.radius = Math.max(b.radius, 56);
  b.xp = 0;
  b.name = 'SHADOW SOVEREIGN';
  b.kind = 'sovereign';
  b.isFinalBoss = true;
  b.glint = '#ff4d6d';
  b.aura = [255, 77, 109]; b.auraAlpha = 0.32; b.auraScale = 2.8;
  rg.bossSpawned = true;
  rg.bossRef = b;
  spawnFloatingText(g.player.x, g.player.y - 70, 'THE SHADOW SOVEREIGN RISES', '#ff6b81');
  spawnParticles(g.player.x, g.player.y, '#ff4d6d', 40, 9);
  if (typeof Sound !== 'undefined') Sound.play('bossWarn');
}

function updateRunGoal(dt) {
  const g = game, rg = runGoalState();
  if (rg.won) return;
  if (!rg.bossSpawned) {
    if (runGoalReady()) spawnFinalBoss();
    return;
  }
  const b = rg.bossRef;
  if (!b) return;
  if (b.dead || b.hp <= 0 || g.enemies.indexOf(b) === -1) {
    // Died (or was somehow removed): only a real kill wins the run.
    if (b.hp <= 0 || b.dead) winRun();
    else { rg.bossSpawned = false; rg.bossRef = null; }   // respawn next tick
    return;
  }
  // The Sovereign periodically calls a ring of shadows around itself.
  rg.summonT -= dt;
  if (rg.summonT <= 0) {
    rg.summonT = FINAL_BOSS_SUMMON_MS;
    for (let i = 0; i < 6; i++) {
      const a = i * PI2 / 6;
      const before = g.enemies.length;
      spawnEnemy('normal');
      if (g.enemies.length > before) {
        const m = g.enemies[g.enemies.length - 1];
        m.x = b.x + Math.cos(a) * (b.radius + 40);
        m.y = b.y + Math.sin(a) * (b.radius + 40);
        if (circleBlocked(m.x, m.y, m.radius)) { m.x = b.x; m.y = b.y; }
      }
    }
  }
}

function winRun() {
  const g = game, rg = runGoalState();
  if (rg.won || g.gameOver) return;
  rg.won = true;
  const hearts = g.heartsPurified || 0;
  const scale = typeof difficultyScale === 'function' ? difficultyScale() : 1;
  const bonus = Math.round((150 + 40 * hearts) * scale);
  g.essenceCollected = (g.essenceCollected || 0) + bonus;
  g.victoryBonus = bonus;
  endGame(true);
}

// HUD line under the HP/XP bars.
function updateRunGoalHud() {
  const el = document.getElementById('run-goal');
  if (!el || !game) return;
  const g = game, rg = runGoalState();
  let text;
  if (rg.bossSpawned && rg.bossRef) {
    const pct = Math.max(0, Math.ceil(rg.bossRef.hp / rg.bossRef.maxHp * 100));
    text = '👑 Defeat the Shadow Sovereign · ' + pct + '%';
  } else {
    const left = Math.max(0, RUN_GOAL_TIME_MS - g.time);
    text = '🎯 Purify hearts ' + Math.min(RUN_GOAL_HEARTS, g.heartsPurified || 0) + '/' + RUN_GOAL_HEARTS +
      ' or survive ' + formatTime(left) + ' to face the Sovereign';
  }
  if (el.textContent !== text) el.textContent = text;
}

// Bottom-centre HP bar for the final boss (canvas).
function drawFinalBossBar() {
  const g = game;
  if (!g || !g.runGoal || !g.runGoal.bossRef || g.runGoal.won) return;
  const b = g.runGoal.bossRef;
  const w = Math.min(420, VIEW_W - 40), x = (VIEW_W - w) / 2, y = VIEW_H - 34;
  const pct = clamp(b.hp / b.maxHp, 0, 1);
  ctx.fillStyle = 'rgba(5,5,12,0.7)';
  ctx.fillRect(x - 4, y - 4, w + 8, 18);
  ctx.strokeStyle = '#a0304a';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 4, y - 4, w + 8, 18);
  ctx.fillStyle = pct > 0.5 ? '#ff4d6d' : pct > 0.25 ? '#ff7a45' : '#ffd24d';
  ctx.fillRect(x, y, w * pct, 10);
  ctx.font = 'bold 11px "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd0d8';
  ctx.fillText('SHADOW SOVEREIGN', x, y - 10);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd24d';
  ctx.fillText(Math.max(0, Math.ceil(b.hp)) + ' HP', x + w, y - 10);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}
