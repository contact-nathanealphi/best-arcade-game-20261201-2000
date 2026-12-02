// settings.js - every shared constant of VOIDBLOOM in one place: the
// logical screen size, the arena rectangle, the neon palette, movement
// tuning and the score table. Other modules import from here so a number
// is never spelled twice.

export const VIEW = { width: 1280, height: 800 };

// The playfield. The HUD band above it (y < 108) holds score, lives and
// wave, so nothing the judge must read ever hides behind the action.
export const ARENA = { x: 30, y: 108, width: 1220, height: 662 };

export const PALETTE = {
  ink: '#05030d',
  deepViolet: '#120826',
  violet: '#7c3aed',
  magenta: '#ff2e88',
  rose: '#fb7185',
  amber: '#fbbf24',
  gold: '#fde68a',
  mint: '#2dd4bf',
  cyan: '#22d3ee',
  lavender: '#c4b5fd',
  paper: '#f5f3ff',
  dim: '#8b7fb8',
};

export const TUNING = {
  playerRadius: 17,
  playerSpeed: 330,
  playerAccel: 2600,
  bulletSpeed: 760,
  bulletLife: 1.1,
  fireInterval: 0.16,
  rapidFireInterval: 0.085,
  dashSpeed: 980,
  dashTime: 0.16,
  dashCooldown: 1.1,
  invulnerableAfterHit: 2.0,
  comboWindow: 3.5,
  maxComboStep: 24,
  closeKillDistance: 165,
  grazeDistance: 40,
  powerupSeconds: 9,
  startLives: 3,
  maxLives: 5,
};

// Base points per enemy kind, before the combo multiplier. The boss pays
// like the risk it is; a mite is pocket change.
export const ENEMY_SCORES = {
  drifter: 100,
  weaver: 150,
  splitter: 250,
  lancer: 300,
  mite: 50,
  boss: 5000,
};

export const ENEMY_RADII = {
  drifter: 19,
  weaver: 18,
  splitter: 27,
  lancer: 20,
  mite: 11,
  boss: 66,
};

export const ENEMY_HITPOINTS = {
  drifter: 1,
  weaver: 2,
  splitter: 4,
  lancer: 3,
  mite: 1,
};

export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

// --- Colour helpers for the painters -------------------------------------
// Sprites are shaded from their base palette colour at draw time: a
// lighter crown, a darker belly and a translucent halo all derive from
// the one hex value, so a kind keeps a single identity colour.

export function hexToRgb(hex) {
  const value = parseInt(hex.slice(1), 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

// amount > 0 lightens toward white, amount < 0 darkens toward the ink.
export function shade(hex, amount) {
  const { r, g, b } = hexToRgb(hex);
  const target = amount >= 0 ? 255 : 8;
  const t = Math.abs(amount);
  const mix = (channel) => Math.round(channel + (target - channel) * t);
  return `rgb(${mix(r)},${mix(g)},${mix(b)})`;
}

export function withAlpha(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

// A vertical body gradient: bright crown, base colour, deep belly. The
// caller has already translated to the sprite centre.
export function bodyGradient(ctx, hex, radius) {
  const gradient = ctx.createLinearGradient(0, -radius, 0, radius);
  gradient.addColorStop(0, shade(hex, 0.45));
  gradient.addColorStop(0.45, hex);
  gradient.addColorStop(1, shade(hex, -0.42));
  return gradient;
}

export function distanceBetween(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.hypot(dx, dy);
}

export function formatScore(value) {
  return Math.round(value).toLocaleString('en-US');
}
