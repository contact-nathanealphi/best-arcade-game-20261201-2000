// VOIDBLOOM tuning constants. Every gameplay number lives here so the whole
// game can be rebalanced from one file.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// The playable arena is the full screen minus a glowing border frame.
export const ARENA = {
  left: 26,
  top: 86,
  right: VIEW_WIDTH - 26,
  bottom: VIEW_HEIGHT - 26,
};

export const PLAYER = {
  radius: 15,
  speed: 345,
  accel: 2600,
  fireInterval: 0.115,
  bulletSpeed: 780,
  bulletRadius: 5,
  startLives: 3,
  maxLives: 5,
  invulnerableSeconds: 2.0,
  dashSpeed: 980,
  dashSeconds: 0.16,
  dashCooldown: 1.15,
  spreadSeconds: 12,
};

export const COMBO = {
  windowSeconds: 3.0,
  killsPerTier: 6,
  maxMultiplier: 8,
};

export const POWERUP = {
  dropChance: 0.13,
  lifeChance: 0.012,
  radius: 13,
  lifetimeSeconds: 9,
  driftSpeed: 26,
};

export const COLORS = {
  backgroundDeep: '#070312',
  backgroundEdge: '#0d0620',
  arenaLine: '#3b2a6e',
  arenaGlow: '#7a5cff',
  playerCore: '#5ff2c8',
  playerPetal: '#ff6ec7',
  playerBullet: '#ffe95e',
  enemyBullet: '#ff5470',
  chaser: '#ff3d81',
  splitter: '#ff9f43',
  weaver: '#b388ff',
  shooter: '#ff5470',
  boss: '#ff2e63',
  bossCore: '#ffd166',
  textMain: '#f4f1ff',
  textDim: '#a79fd0',
  scoreGold: '#ffd166',
  comboAmber: '#ffb347',
  lifeHeart: '#ff5e7a',
  shieldCyan: '#57e6ff',
  powerSpread: '#ffe95e',
  powerBomb: '#ff8a5c',
  powerLife: '#ff5e7a',
};

export const FONT_STACK = '"Segoe UI", "Trebuchet MS", Arial, sans-serif';
