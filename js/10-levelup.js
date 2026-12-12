// ============================================================
// LEVEL UP SYSTEM
// ============================================================
// --- Weapon + passive RECIPES ---
// Carrying a paired weapon & passive in the same run triggers a one-time
// synergy bonus (recipesTriggered keeps each recipe one-shot per run).
const RECIPES = [
  { id: 'stormcaller',  weapon: 'lightning',  passive: 'cooldown',  name: 'Stormcaller', desc: '+25% Damage',
    apply: p => { p.dmgMult *= 1.25; } },
  { id: 'inferno',      weapon: 'fireBlast',  passive: 'growth',    name: 'Inferno', desc: '+30% Area',
    apply: p => { p.areaMult *= 1.3; } },
  { id: 'winterguard',  weapon: 'frostNova',  passive: 'armor',     name: 'Winter Guard', desc: '+1 Armor, +15% Max HP',
    apply: p => { p.armor += 1; p.maxHp = Math.round(p.maxHp * 1.15); } },
  { id: 'souldrinker',  weapon: 'bloodScythe', passive: 'vampirism', name: 'Soul Drinker', desc: '+15% Life Steal',
    apply: p => { p.vamp = (p.vamp || 0) + 0.15; } },
  { id: 'aegis',        weapon: 'holyShield', passive: 'magnet',    name: 'Aegis', desc: '+60% Pickup Range',
    apply: p => { p.pickupRange *= 1.6; } },
  { id: 'zephyr',       weapon: 'boomerang',  passive: 'speed',     name: 'Zephyr', desc: '+15% Move Speed',
    apply: p => { p.speed *= 1.15; } },
  { id: 'bloom',        weapon: 'poisonCloud', passive: 'regen',    name: 'Bloom', desc: '+0.8 HP/s',
    apply: p => { p.regen += 0.8; } },
  { id: 'aberrance',    weapon: 'voidRift',   passive: 'luck',      name: 'Aberrance', desc: '+12% Luck',
    apply: p => { p.luck = (p.luck || 0) + 0.12; } },
  { id: 'spikedjaw',    weapon: 'chainSaw',   passive: 'thorns',    name: 'Spiked', desc: '+80% Thorns',
    apply: p => { p.thorns = (p.thorns || 0) + 0.8; } },
  { id: 'bastion',      weapon: 'turret',     passive: 'duplicator', name: 'Bastion', desc: '+20% Duplicate',
    apply: p => { p.duplicate = (p.duplicate || 0) + 0.2; } },
  { id: 'mysticgaze',   weapon: 'holyCross',  passive: 'damage',    name: 'Mystic Gaze', desc: '+20% Damage',
    apply: p => { p.dmgMult *= 1.2; } },
  { id: 'scourge',      weapon: 'mirrorShard', passive: 'soulHarvest', name: 'Scourge', desc: 'Kills explode harder (+15% chance)',
    apply: p => { p.soulHarvest = (p.soulHarvest || 0) + 0.15; } },
  { id: 'cataclysm',    weapon: 'starfall', passive: 'overload', name: 'Cataclysm', desc: '+10% Area, burning craters',
    apply: p => { p.areaMult *= 1.1; } },
  { id: 'phantomedge',  weapon: 'shadowKnives', passive: 'cdrKill', name: 'Phantom Edge', desc: '+3 pierce, rear volley',
    apply: p => { p.dmgMult *= 1.05; } }
];

function checkRecipes() {
  const g = game;
  const p = g.player;
  for (const r of RECIPES) {
    if (g.recipesTriggered[r.id]) continue;
    const hasW = !!p.weapons.some(w => w.id === r.weapon);
    const hasP = !!PASSIVE_DEFS[r.passive] && p.passives.includes(PASSIVE_DEFS[r.passive].name);
    if (hasW && hasP) {
      g.recipesTriggered[r.id] = true;
      r.apply(p);
      clampPlayerStats(p);
      const weapon = p.weapons.find(w => w.id === r.weapon);
      if (weapon) weapon.evolution = r.name;
      Sound.play('recipe');
      spawnFloatingText(p.x, p.y - 46, r.name + '!', '#ffd24d');
      spawnFloatingText(p.x, p.y - 32, r.desc, '#ffe9a8');
      spawnParticles(p.x, p.y - 10, '#ffd24d', 22, 6);
    }
  }
}

// ============================================================
// PASSIVE-EFFECT GATING
// Some passives only do something when the right weapons are present:
//   - Haste / Rush / Overload need weapons with a reload time (baseRate > 0).
//   - Duplicator needs a weapon that actually fires projectiles.
// On a loadout that has neither (e.g. Holy Shield only), offering a card like
// Duplicator would give a level-up that does literally nothing, so it is
// skipped. The gate only looks at the CURRENT weapons — grabbing a compatible
// weapon later in the run brings the passive back into the pool.
const RATE_WEAPONS = Object.keys(WEAPON_DEFS).filter(id => (WEAPON_DEFS[id].baseRate || 0) > 0);
const PROJECTILE_WEAPONS = new Set(['magicBolt', 'holyCross', 'boomerang', 'familiar', 'mirrorShard', 'turret', 'shadowKnives']);

function passiveHasEffect(key, weapons) {
  const ids = weapons.map(w => w.id);
  const hasRate = ids.some(id => RATE_WEAPONS.indexOf(id) !== -1);
  const hasProjectile = ids.some(id => PROJECTILE_WEAPONS.has(id));
  if (key === 'cooldown' || key === 'cdrKill' || key === 'overload') return hasRate;
  if (key === 'duplicator') return hasProjectile;
  return true;
}

function gainXp(amount) {
  const p = game.player;
  p.xp += amount * (game.dev?.xpMult || 1);
  while (p.xp >= p.xpToLevel) {
    p.xp -= p.xpToLevel;
    p.level++;
    p.xpToLevel = Math.floor(10 + p.level * 5 + p.level * p.level * 0.5);
    // Every level grants +5% Max HP and heals the gained amount.
    const hpBefore = p.maxHp;
    // (compounding growth used to snowball past 2,000 HP: capped by STAT_CAPS)
    p.maxHp = Math.min(Math.max(hpBefore, STAT_CAPS.maxHp), Math.max(hpBefore + 1, Math.round(hpBefore * 1.05)));
    p.hp = Math.min(p.maxHp, p.hp + Math.max(0, p.maxHp - hpBefore));
    game.pendingLevelUps++;
    if (!game.levelUpPending) showLevelUp();
  }
}

function showLevelUp() {
  if (game.pendingLevelUps <= 0) { game.levelUpPending = false; return; }

  // Keep all AUTO checkboxes in sync with the per-run preference
  syncAutoLevelUpBoxes();

  // AUTO mode: resolve immediately without pausing the run.
  if (getAutoLevelUp()) {
    game.levelUpPending = false;
    autoResolveLevelUps();
    return;
  }

  game.levelUpPending = true;
  game.paused = true;
  game.input.up = false;
  game.input.down = false;
  game.input.left = false;
  game.input.right = false;
  game.joystick.active = false;
  game.joystick.dx = 0;
  game.joystick.dy = 0;

  const choices = generateChoices();
  game.levelUpChoices = choices;
  game.selectedChoice = 0;

  const container = document.getElementById('choices');
  container.innerHTML = '';
  for (let i = 0; i < choices.length; i++) {
    const c = choices[i];
    const isPassive = !!c.passive;
    const rd = RARITY_DEFS[c.rarity] || RARITY_DEFS.common;
    const card = document.createElement('div');
    card.className = 'choice-card rarity-' + c.rarity +
      (i === 0 ? ' selected' : '') +
      (isPassive ? ' choice-passive' : ' choice-weapon');
    card.dataset.index = i;
    card.innerHTML = `
      <div class="choice-badge" style="background:${rd.color}">${rd.label}</div>
      <div class="choice-icon">${pixelIconHTML(c.passive ? 'p' : 'w', c.key || c.name, 46)}</div>
      <div class="choice-name">${c.name}</div>
      <div class="choice-tier" style="color:${rd.color}">${rd.name}</div>
      <div class="choice-desc">${c.desc}</div>
      ${c.levelText ? `<div class="choice-level">${c.levelText}</div>` : ''}
    `;
    card.addEventListener('click', () => {
      if (typeof levelUpTapAllowed === 'function' && !levelUpTapAllowed()) return;
      confirmChoice(i);
    });
    container.appendChild(card);
  }
  game.levelUpShownAt = performance.now();
  container.classList.add('arming');
  setTimeout(() => container.classList.remove('arming'), typeof LEVELUP_TAP_GUARD_MS === 'number' ? LEVELUP_TAP_GUARD_MS : 0);
  document.getElementById('levelup-screen').style.display = 'flex';
  Sound.play('levelup');
  if (typeof hapticPulse === 'function') hapticPulse(30, 0);
}

// AUTO balances early offense, recovery, defenses, and useful recipes.
function autoPick(choices) {
  if (!choices || choices.length === 0) return null;
  const p = game.player;
  const rarity = { common: 1, rare: 1.35, epic: 1.75, legendary: 2.25 };
  const owned = new Set(p.weapons.map(w => w.id));
  const wounded = p.hp < p.maxHp * 0.5;
  let best = null, bestScore = -Infinity;
  for (const c of choices) {
    let score = c.passive ? 22 : owned.has(c.key) ? 47 : p.weapons.length < 3 ? 62 : 30;
    if (c.passive) {
      if (c.key === 'vampirism') score = p.vamp < 0.1 ? 82 : p.vamp < 0.2 ? 42 : 27;
      if (c.key === 'regen') score = p.regen < 0.25 ? 75 : p.regen < 0.75 ? 43 : 28;
      if (c.key === 'revive') score = p.revives === 0 ? 72 : 30;
      if (c.key === 'armor') score = p.armor < 3 ? 44 : 30;
      if (c.key === 'maxHp') score = wounded ? 80 : 36;
      if (c.key === 'damage' || c.key === 'cooldown') score = 40;
      if (wounded && ['regen', 'vampirism', 'armor', 'revive'].includes(c.key)) score += 18;
      if (c.key === 'glassCannon' && (wounded || p.maxHp < 150)) score = -100;
    }
    for (const recipe of RECIPES) {
      if (game.recipesTriggered[recipe.id]) continue;
      const ready = c.passive ? recipe.passive === c.key && owned.has(recipe.weapon)
        : recipe.weapon === c.key && p.passives.includes(PASSIVE_DEFS[recipe.passive].name);
      if (ready) score += 18;
    }
    score *= 0.75 + 0.25 * (rarity[c.rarity] || 1);
    if (score > bestScore) { best = c; bestScore = score; }
  }
  return best;
}

// Resolve every pending level-up at once, never pausing the run. The chosen
// item flashes above the player so the automatic pick stays visible.
function autoResolveLevelUps() {
  let resolved = 0;
  let lastPick = null;
  while (game.pendingLevelUps > 0) {
    const choices = generateChoices();
    if (!choices.length) { game.pendingLevelUps = 0; break; }
    const pick = autoPick(choices);
    if (!pick) { game.pendingLevelUps = 0; break; }
    pick.apply();
    game.pendingLevelUps--;
    resolved++;
    lastPick = pick;
  }
  const p = game.player;
  if (resolved > 0 && p) {
    const rCol = lastPick && RARITY_DEFS[lastPick.rarity] ? RARITY_DEFS[lastPick.rarity].color : '#ffd700';
    spawnFloatingText(p.x, p.y - 34,
      lastPick ? 'AUTO · ' + lastPick.icon + ' ' + lastPick.name : 'AUTO ×' + resolved,
      rCol);
  }
  game.levelUpPending = false;
  game.paused = false;
  const scr = document.getElementById('levelup-screen');
  if (scr) scr.style.display = 'none';
}

function confirmChoice(index) {
  const choices = game.levelUpChoices;
  if (!choices || index < 0 || index >= choices.length) return;
  choices[index].apply();
  clampPlayerStats(game.player);
  checkRecipes();
  Sound.play('select');
  game.pendingLevelUps--;
  game.levelUpChoices = null;
  if (game.pendingLevelUps > 0) {
    document.getElementById('levelup-screen').style.display = 'none';
    setTimeout(() => showLevelUp(), 100);
  } else {
    game.levelUpPending = false;
    game.paused = false;
    game.levelUpChoices = null;
    game.input.up = false;
    game.input.down = false;
    game.input.left = false;
    game.input.right = false;
    game.joystick.active = false;
    game.joystick.dx = 0;
    game.joystick.dy = 0;
    document.getElementById('levelup-screen').style.display = 'none';
    if (typeof relinkJoystick === 'function') relinkJoystick();
  }
}

function updateChoiceSelection() {
  const cards = document.querySelectorAll('.choice-card');
  cards.forEach((card, i) => {
    card.classList.toggle('selected', i === game.selectedChoice);
  });
}

function generateChoices() {
  const p = game.player;
  const pool = [];

  // Ban list from the pre-run menu: excluded items never enter the pool.
  const bannedW = new Set(typeof metaBannedWeapons === 'function' ? metaBannedWeapons() : []);
  const bannedP = new Set(typeof metaBannedPassives === 'function' ? metaBannedPassives() : []);

  // Existing weapon upgrades (rarer cards jump more levels; no level cap)
  for (const w of p.weapons) {
    const cap = weaponLevelCap(w);
    if (!bannedW.has(w.id) && w.level < cap) {
      const def = WEAPON_DEFS[w.id];
      const rk = rollRarityKey(p.luck);
      const rd = RARITY_DEFS[rk];
      const toLvl = Math.min(cap, w.level + 1 + rd.bonus);
      pool.push({
        key: w.id, icon: def.icon, name: def.name, rarity: rk,
        desc: weaponUpgradeDescription(w,toLvl) + (w.evolution ? ' · ' + w.evolution : ''),
        levelText: `Level ${w.level} → ${toLvl}${toLvl >= cap ? ' (MAX)' : ''} · ${rd.name}`,
        autoRank: 0,
        apply: () => { w.level = Math.max(w.level, toLvl); }
      });
    }
  }

  // New weapons (rarer cards start at a higher level). Biome treasure weapons
  // only enter the pool once their chest has been opened (permanent unlock).
  const owned = new Set(p.weapons.map(w => w.id));
  for (const [id, def] of Object.entries(WEAPON_DEFS)) {
    if (!owned.has(id) && p.weapons.length < 6 && !bannedW.has(id) &&
        ((!isChestWeapon(id) && !HUB_UNLOCK_WEAPONS.has(id)) || metaWeaponUnlocked(id))) {
      const rk = rollRarityKey(p.luck);
      const rd = RARITY_DEFS[rk];
      const startLvl = Math.min(WEAPON_MAX_LEVEL, 1 + rd.bonus);
      pool.push({
        key: id, icon: def.icon, name: def.name, rarity: rk,
        desc: def.desc + (startLvl > 1 ? ` · starts at level ${startLvl}` : ' (NEW)'),
        levelText: `New Weapon · ${rd.name}`,
        autoRank: 1,
        apply: () => { p.weapons.push({ id, level: startLvl, lastFired: 0 }); }
      });
    }
  }

  // Passives (rarity-weighted: rare passives like Revive appear less often;
  // epic/legendary versions take effect multiple times)
  const passiveKeys = Object.keys(PASSIVE_DEFS);
  for (const key of passiveKeys) {
    const def = PASSIVE_DEFS[key];
    if (bannedP.has(key)) continue;
    if (def.max === undefined && p.passives.filter(n => n === def.name).length >= PASSIVE_MAX_PICKS) continue;
    // Skip passives that can't do anything with the weapons currently owned
    // (e.g. no Duplicator while rocking a Holy Shield only).
    if (!passiveHasEffect(key, p.weapons)) continue;
    if (def.max !== undefined) {
      const ownedCount = p.passives.filter(n => n === def.name).length;
      if (ownedCount >= def.max) continue;
      // Revive charges can also come from the Aegis meta upgrade: hide the card
      // when the shared 2-charge limit is already full, so it is never a dud.
      if (key === 'revive' && (p.revives || 0) >= def.max) continue;
    }
    let rk = rollRarityKey(p.luck);
    const rd = RARITY_DEFS[rk];
    // Finite charges cannot grant fractional effects or exceed their cap.
    // Label capped cards by their actual value, rather than wasting a high tier.
    let remaining = def.max === undefined ? Infinity : def.max - p.passives.filter(n => n === def.name).length;
    if (key === 'revive') remaining = Math.min(remaining, def.max - (p.revives || 0));
    const stacks = def.max === undefined ? rd.stacks : Math.min(remaining, Math.floor(rd.stacks));
    if (def.max !== undefined) rk = stacks > 1 ? 'rare' : 'common';
    pool.push({
      key, passive: true, icon: def.icon, name: def.name, rarity: rk,
      desc: def.max !== undefined ? def.desc + (stacks>1?' — grants '+stacks+' charges':'') : passiveStrengthDescription(def,stacks),
      levelText: RARITY_DEFS[rk].name,
      weight: def.weight || 1,
      autoRank: 2,
      apply: () => {
        if (def.max !== undefined) {
          const available = Math.max(0,def.max-p.passives.filter(n => n===def.name).length);
          for(let i=0;i<Math.min(stacks,available);i++){def.apply(p);p.passives.push(def.name);}
        } else applyPassiveStrength(p, def, stacks);
      }
    });
  }

  // Weighted shuffle and pick 3 (higher weight => more likely to surface)
  for (const item of pool) item._rk = -Math.log(1 - Math.random()) / (item.weight || 1);
  pool.sort((a, b) => a._rk - b._rk);
  const picks = pool.slice(0, 3);
  // Fully capped build: fill the empty slots with sustain / reward cards so a
  // level-up never shows an empty or partial screen.
  const fillers = [
    { key: '_heal', icon: '💖', name: 'Second Wind', rarity: 'common', desc: 'Restore 30% of max HP',
      levelText: 'Build complete', autoRank: 3,
      apply: () => { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.30); } },
    { key: '_shards', icon: '💠', name: 'Umbra Cache', rarity: 'rare', desc: '+6 Umbra Shards',
      levelText: 'Build complete', autoRank: 3,
      apply: () => { game.essenceCollected = (game.essenceCollected || 0) + 6; } },
    { key: '_might', icon: '⚔️', name: 'Last Edge', rarity: 'common', desc: '+3% Damage',
      levelText: 'Build complete', autoRank: 3,
      apply: () => { p.dmgMult *= 1.03; } }
  ];
  for (const f of fillers) { if (picks.length >= 3) break; picks.push(f); }
  return picks;
}

function applyPassiveStrength(p, def, strength) {
  // Scale one baseline stat change linearly: +20% damage becomes +27%,
  // +35%, +45%, rather than compounding several hidden applications.
  const before = {};
  for(const key of Object.keys(p))if(typeof p[key]==='number')before[key]=p[key];
  def.apply(p);
  for(const key of Object.keys(p)){
    if(typeof p[key]!=='number')continue;
    const old=before[key]??0;
    if(p[key]!==old)p[key]=old+(p[key]-old)*strength;
  }
  p.maxHp=Math.max(30,Math.round(p.maxHp));p.hp=Math.min(p.maxHp,p.hp);
  // Scale Glass Cannon's health cost as well as its reward, preserving risk.
  p.passives.push(def.name);
}

function passiveStrengthDescription(def,strength){
  const description=def.desc.replace(/([+-]?)(\d+(?:\.\d+)?)(%| Max HP| HP\/s| Armor)/g,
    (_,sign,value,unit)=>sign+Number((Number(value)*strength).toFixed(2))+unit);
  return description+(strength>1?' · '+strength+'× base effect':'');
}

function weaponUpgradeDescription(weapon,toLevel){
  const before=getWeaponStats(weapon),after=getWeaponStats({...weapon,level:toLevel});
  const parts=[],format=v=>Number(v.toFixed(1));
  if(after.dmg>before.dmg)parts.push('+'+format(after.dmg-before.dmg)+' damage');
  if(after.count>before.count)parts.push('+'+(after.count-before.count)+' attack count');
  if(after.area>before.area)parts.push('+'+format(after.area-before.area)+' radius');
  if(before.rate>0&&after.rate<before.rate)parts.push('-'+format((1-after.rate/before.rate)*100)+'% cooldown');
  return parts.join(' · ');
}

// Proactive corner avoidance: if the desired heading hits a wall within the
// look-ahead, deflect the steering along the wall tangent that heads toward
// the lowest flow cost, so enemies round corners instead of jamming into
// their vertices. Returns a {dx, dy} unit vector.
// Reused probe offsets (module-level so corner deflection doesn't allocate)
const _DEFL_OFFS = [Math.PI * 0.5, -Math.PI * 0.5, 0.7, -0.7, 1.0, -1.0, Math.PI * 0.25, -Math.PI * 0.25];
function deflectSteering(e, vx, vy, hitR) {
  const look = hitR + 8;
  if (!circleBlocked(e.x + vx * look, e.y + vy * look, hitR)) return { dx: vx, dy: vy };
  const baseA = Math.atan2(vy, vx);
  let bestA = 0;
  let bestCost = Infinity;
  let fallbackA = 0;
  let hasFallback = false;
  for (let k = 0; k < _DEFL_OFFS.length; k++) {
    const a = baseA + _DEFL_OFFS[k];
    const tx = e.x + Math.cos(a) * look;
    const ty = e.y + Math.sin(a) * look;
    if (circleBlocked(tx, ty, hitR)) continue;
    if (!hasFallback) { hasFallback = true; fallbackA = a; }
    const f2 = flowDirectionAt(tx, ty);
    const cost = (f2 && f2.cost < MAX_COST) ? f2.cost : Infinity;
    if (cost < bestCost) { bestCost = cost; bestA = a; }
  }
  if (bestCost < Infinity) return { dx: Math.cos(bestA), dy: Math.sin(bestA) };
  if (hasFallback) return { dx: Math.cos(fallbackA), dy: Math.sin(fallbackA) };
  return { dx: vx, dy: vy };
}

// --- AUTO power-up: a PER-RUN preference ---
// Always off when a run starts (resetAutoLevelUp()); toggled live from the
// level-up screen and from the pause menu, and never persisted to the hub.
let autoLevelUpEnabled = false;

function getAutoLevelUp() { return autoLevelUpEnabled; }

function setAutoLevelUp(v) {
  autoLevelUpEnabled = !!v;
  syncAutoLevelUpBoxes();
  return autoLevelUpEnabled;
}

function resetAutoLevelUp() { autoLevelUpEnabled = false; }

// Mirrors the current flag onto every AUTO checkbox (level-up screen + pause).
function syncAutoLevelUpBoxes() {
  for (const id of ['auto-levelup', 'pause-auto-levelup']) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (el.checked !== autoLevelUpEnabled) el.checked = autoLevelUpEnabled;
    const lbl = el.closest('label');
    if (lbl) lbl.classList.toggle('checked', autoLevelUpEnabled);
  }
}

// --- AUTO power-up: one-shot wiring of the level-up screen checkbox ---
// Ticking it on mid-screen resolves the current pending level-ups so the
// game resumes immediately; from then on no level-up ever pauses the run.
(function initAutoLevelUpToggle() {
  const autoBox = document.getElementById('auto-levelup');
  if (!autoBox) return;
  autoBox.addEventListener('change', () => {
    const lbl = autoBox.closest('label');
    if (lbl) lbl.classList.toggle('checked', autoBox.checked);
    setAutoLevelUp(!!autoBox.checked);
    if (autoBox.checked && game && game.pendingLevelUps > 0) autoResolveLevelUps();
  });
})();

// The same toggle lives in the pause menu, so it can be turned off mid-run
// without ever opening a level-up screen.
(function initPauseAutoLevelToggle() {
  const pauseBox = document.getElementById('pause-auto-levelup');
  if (!pauseBox) return;
  pauseBox.addEventListener('change', () => {
    const lbl = pauseBox.closest('label');
    if (lbl) lbl.classList.toggle('checked', pauseBox.checked);
    setAutoLevelUp(!!pauseBox.checked);
    if (pauseBox.checked && game && game.pendingLevelUps > 0) autoResolveLevelUps();
  });
})();
