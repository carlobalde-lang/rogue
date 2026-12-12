// ============================================================
// MOBILE / TOUCH QUALITY OF LIFE
// ============================================================
// - `touch-ui` body class so css/mobile.css can restyle screens for thumbs.
// - Touch wording in place of keyboard hints.
// - Optional vibration on hits and level-ups (Android; iOS ignores it).
// The floating joystick itself lives in 14-main.js, the zoomed-out world view
// for small screens in 00-utils.js (VIEW_ZOOM).

if (IS_MOBILE) document.body.classList.add('touch-ui');

(function touchHints() {
  if (!IS_MOBILE) return;
  const ps = document.getElementById('pause-subtitle');
  if (ps) ps.textContent = 'Tap RESUME to continue';
  const lh = document.getElementById('levelup-hint');
  if (lh) lh.textContent = 'Tap a card to choose';
})();

// --- Haptics -------------------------------------------------
let _haptics = prefGet('haptics', true);
let _lastHaptic = 0;
function hapticsAvailable() {
  return IS_MOBILE && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}
// Short buzz, rate-limited so a swarm of hits never becomes a constant rumble.
function hapticPulse(ms, minGapMs) {
  if (!_haptics || !hapticsAvailable()) return;
  const now = performance.now();
  if (now - _lastHaptic < (minGapMs || 220)) return;
  _lastHaptic = now;
  try { navigator.vibrate(Math.round(clamp(ms, 5, 80))); } catch (e) {}
}

(function initHapticsToggle() {
  const row = document.getElementById('pause-haptics-row');
  const box = document.getElementById('pause-haptics');
  if (!row || !box) return;
  if (!hapticsAvailable()) { row.style.display = 'none'; return; }
  const sync = () => {
    const lbl = box.closest('label');
    if (lbl) lbl.classList.toggle('checked', box.checked);
    _haptics = box.checked;
    prefSet('haptics', _haptics);
  };
  box.checked = _haptics;
  box.addEventListener('change', () => { sync(); if (box.checked) hapticPulse(25, 0); });
  sync();
})();

// --- Level-up tap guard ---------------------------------------
// The level-up screen pops up while the thumb is busy steering; a tap that
// lands in the first moments would pick a card the player never read.
const LEVELUP_TAP_GUARD_MS = 450;
function levelUpTapAllowed() {
  return !game || !game.levelUpShownAt || performance.now() - game.levelUpShownAt >= LEVELUP_TAP_GUARD_MS;
}
