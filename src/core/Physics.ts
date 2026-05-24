/**
 * Physics constants for Tank Reforged.
 * All values in pixels-per-frame or milliseconds unless noted.
 * No Phaser dependency — pure data.
 */

// ---------------------------------------------------------------------------
// Movement speeds (pixels per frame at 60fps)
// ---------------------------------------------------------------------------

/** Player tank speed at fire level 0 (slow). */
export const PLAYER_MOVE_SPEED_SLOW = 1.5;

/** Player tank speed at fire level 1-2 (medium). */
export const PLAYER_MOVE_SPEED_MEDIUM = 2.0;

/** Enemy slow movement speed (basic tank). */
export const ENEMY_MOVE_SPEED_SLOW = 1.0;

/** Enemy fast movement speed (fast tank). */
export const ENEMY_MOVE_SPEED_FAST = 3.0;

// ---------------------------------------------------------------------------
// Bullet speeds (pixels per frame)
// ---------------------------------------------------------------------------

/** Bullet speed for fire level 0 (slow). */
export const BULLET_SPEED_SLOW = 3;

/** Bullet speed for fire level 1-2 (medium). */
export const BULLET_SPEED_MEDIUM = 4;

/** Bullet speed for fire level 3 (fast). */
export const BULLET_SPEED_FAST = 6;

// ---------------------------------------------------------------------------
// Ice physics (§3.2.12)
// ---------------------------------------------------------------------------

/** Deceleration factor per frame on ice (10% of current speed). */
export const ICE_DECELERATION = 0.1;

/** Minimum slide distance on ice in pixels. */
export const ICE_MIN_SLIDE = 8;

/** Maximum slide distance on ice in pixels. */
export const ICE_MAX_SLIDE = 24;

// ---------------------------------------------------------------------------
// Wall damage
// ---------------------------------------------------------------------------

/** Brick subcell damage per hit at fire level 0-2. */
export const BRICK_DAMAGE_PER_HIT = 1;

/** Total HP of a full 16×16 brick cell (4 subcells × 1 HP each). */
export const BRICK_TOTAL_HP = 4;

/** Steel damage per hit at max fire level (level 3). */
export const STEEL_DAMAGE_PER_HIT_MAX_FIRE = 2;

// ---------------------------------------------------------------------------
// Tank HP
// ---------------------------------------------------------------------------

/** Armor tank total HP. */
export const ARMOR_HP = 4;

// ---------------------------------------------------------------------------
// Power-up durations (milliseconds)
// ---------------------------------------------------------------------------

/** Helmet bonus invincibility duration. */
export const SHIELD_DURATION = 10_000;

/** Clock bonus freeze duration. */
export const FREEZE_DURATION = 8_000;

/** Shovel bonus base fortification duration. */
export const SHOVEL_DURATION = 15_000;

// ---------------------------------------------------------------------------
// Fire rates (frames between shots at 60fps)
// ---------------------------------------------------------------------------

/** Slow fire rate (basic enemy / player level 0). */
export const FIRE_RATE_SLOW = 60;

/** Medium fire rate (fast enemy / armor enemy). */
export const FIRE_RATE_MEDIUM = 45;

/** Fast fire rate (power enemy). */
export const FIRE_RATE_FAST = 30;
