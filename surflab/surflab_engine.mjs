// surflab_engine.mjs — Source / Quake Movement Physics & Surf Puppet Beam-Search Engine
// Grounded directly in Valve Source Engine SDK (gamemovement.cpp) & Andrew Healey's
// "The Math Behind Counter-Strike Surfing" (Nov 2026)

export const SURF_CONSTANTS = {
  GRAVITY: 800,           // sv_gravity (u/s^2)
  AIR_WISH_CAP: 30,       // AirAccelerate wishspeed cap (u/s)
  MAX_WALK_SPEED: 250,    // knife running wishspeed (u/s)
  MAX_VELOCITY: 3500,     // sv_maxvelocity per axis (u/s)
  WALKABLE_NORMAL_Z: 0.7, // cos(45.573 deg) = 0.7 threshold
  GROUND_FRICTION: 4.0,   // sv_friction
  STOP_SPEED: 100.0,      // sv_stopspeed
  GROUND_ACCEL: 5.5,      // sv_accelerate
  AIR_ACCEL: 150.0,       // classic surf server sv_airaccelerate (vanilla = 10..12)
  OVERBOUNCE: 1.0,        // ClipVelocity overbounce on slide
};

export function vec3(x = 0, y = 0, z = 0) {
  return { x, y, z };
}
export function add3(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}
export function sub3(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}
export function scale3(a, s) {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}
export function dot3(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}
export function len2D(v) {
  return Math.hypot(v.x, v.y);
}
export function len3(v) {
  return Math.hypot(v.x, v.y, v.z);
}
export function norm3(v) {
  const l = len3(v);
  return l > 1e-12 ? { x: v.x / l, y: v.y / l, z: v.z / l } : { x: 0, y: 0, z: 0 };
}

// =====================================================================
// 1. Source Engine Core Primitives: Accelerate, AirAccelerate, Friction, ClipVelocity
// =====================================================================

/**
 * Ground Accelerate (gamemovement.cpp: Accelerate)
 * Caps projection along wishdir to wishspeed, NOT total speed magnitude.
 */
export function groundAccelerate(vel, wishdir, wishspeed, accel, dt) {
  const currentspeed = dot3(vel, wishdir);
  const addspeed = wishspeed - currentspeed;
  if (addspeed <= 0) {
    return { vel: { ...vel }, currentspeed, addspeed: 0, accelspeed: 0 };
  }
  let accelspeed = accel * dt * wishspeed;
  if (accelspeed > addspeed) accelspeed = addspeed;
  return {
    vel: {
      x: vel.x + accelspeed * wishdir.x,
      y: vel.y + accelspeed * wishdir.y,
      z: vel.z + accelspeed * wishdir.z,
    },
    currentspeed,
    addspeed,
    accelspeed,
  };
}

/**
 * Ground Friction (gamemovement.cpp: Friction)
 */
export function applyFriction(vel, dt, friction = SURF_CONSTANTS.GROUND_FRICTION, stopspeed = SURF_CONSTANTS.STOP_SPEED) {
  const speed = len3(vel);
  if (speed < 0.1) return { x: 0, y: 0, z: 0 };
  const control = speed < stopspeed ? stopspeed : speed;
  const drop = control * friction * dt;
  let newspeed = speed - drop;
  if (newspeed < 0) newspeed = 0;
  const ratio = newspeed / speed;
  return { x: vel.x * ratio, y: vel.y * ratio, z: vel.z * ratio };
}

/**
 * AirAccelerate (gamemovement.cpp: AirAccelerate)
 * Critical twist: caps wishspd at 30 u/s, while acceleration gain rate still uses full wishspeed!
 */
export function airAccelerate(vel, wishdir, wishspeed = 250, accel = 150, dt = 1 / 66) {
  let wishspd = wishspeed;
  if (wishspd > SURF_CONSTANTS.AIR_WISH_CAP) {
    wishspd = SURF_CONSTANTS.AIR_WISH_CAP;
  }
  const currentspeed = dot3(vel, wishdir);
  const addspeed = wishspd - currentspeed;
  if (addspeed <= 0) {
    return { vel: { ...vel }, wishspd, currentspeed, addspeed: 0, accelspeed: 0 };
  }
  let accelspeed = accel * wishspeed * dt;
  if (accelspeed > addspeed) accelspeed = addspeed;
  return {
    vel: {
      x: vel.x + accelspeed * wishdir.x,
      y: vel.y + accelspeed * wishdir.y,
      z: vel.z + accelspeed * wishdir.z,
    },
    wishspd,
    currentspeed,
    addspeed,
    accelspeed,
  };
}

/**
 * ClipVelocity (gamemovement.cpp: ClipVelocity)
 * Removes component pointing into the ramp normal.
 */
export function clipVelocity(vel, normal, overbounce = SURF_CONSTANTS.OVERBOUNCE) {
  const backoff = dot3(vel, normal) * overbounce;
  return {
    vel: {
      x: vel.x - normal.x * backoff,
      y: vel.y - normal.y * backoff,
      z: vel.z - normal.z * backoff,
    },
    backoff,
  };
}

/**
 * Per-axis clamp for sv_maxvelocity = 3500 (explains 3500 vs 4950 vs 6062)
 */
export function clampPerAxisMaxVelocity(vel, maxVel = SURF_CONSTANTS.MAX_VELOCITY) {
  return {
    x: Math.max(-maxVel, Math.min(maxVel, vel.x)),
    y: Math.max(-maxVel, Math.min(maxVel, vel.y)),
    z: Math.max(-maxVel, Math.min(maxVel, vel.z)),
  };
}

export function isWalkableNormal(normal) {
  return normal.z >= SURF_CONSTANTS.WALKABLE_NORMAL_Z;
}

// =====================================================================
// 2. Mode 1: Strafe Mechanics Comparative Simulation
// =====================================================================

/**
 * Simulate 3 trajectories over N seconds at given tickrate & strafe style:
 *   - 'hold_d_static': airborne at 250 u/s forward, holding D without turning camera
 *   - 'ground_turn':   running at 250 u/s, swinging camera with D held (friction drags back!)
 *   - 'air_strafe':    airborne at 250 u/s, swinging camera smoothly to keep wishdir ~perp to vel
 */
export function simulateStrafeComparison({
  tickRate = 66,
  durationSec = 2.6,
  airAccel = 150,
  turnRateDegPerSec = 95,
  initialSpeed = 250,
  strafeKey = 1, // +1 = D (right), -1 = A (left)
  optimalSync = true,
} = {}) {
  const dt = 1 / tickRate;
  const steps = Math.round(durationSec * tickRate);

  const runCase = (mode) => {
    let pos = { x: 0, y: 0, z: 0 };
    let vel = { x: initialSpeed, y: 0, z: 0 };
    let yaw = 0; // radians, 0 = +X
    const history = [];

    for (let i = 0; i <= steps; i++) {
      const fwd = { x: Math.cos(yaw), y: Math.sin(yaw), z: 0 };
      const right = { x: Math.sin(yaw), y: -Math.cos(yaw), z: 0 };
      let wishdir;
      let activeStrafe = strafeKey;

      if (mode === 'hold_d_static') {
        wishdir = { x: 0, y: -1, z: 0 }; // static camera yaw=0, pressing D
      } else if (mode === 'ground_turn') {
        // Ground run: turn 35 deg over 0.45s then straighten out (shows bulge above 250 then friction pull back)
        const t = i * dt;
        const turnSign = t < 0.65 ? -1 : 0;
        if (turnSign !== 0) yaw += turnSign * (75 * Math.PI / 180) * dt;
        const rVec = { x: Math.sin(yaw), y: -Math.cos(yaw), z: 0 };
        const fVec = { x: Math.cos(yaw), y: Math.sin(yaw), z: 0 };
        wishdir = t < 0.65 ? norm3(add3(scale3(fVec, 0.8), scale3(rVec, 0.6))) : fVec;
      } else {
        // Air strafe: either optimal sync (keeps wishdir just inside 30 u/s edge for max speed gain, flipping A/D smoothly)
        // or fixed manual mouse sweep rate
        if (optimalSync) {
          // Flip left/right every ~0.65s (classic zig-zag air strafe!)
          const phase = Math.floor((i * dt) / 0.65) % 2;
          activeStrafe = phase === 0 ? 1 : -1;
          const vAngle = Math.atan2(vel.y, vel.x);
          const spd = Math.max(len2D(vel), 1);
          // Optimal wish angle off velocity vector satisfies cos(phi) ≈ (30 - acc/2) / spd -> slightly forward of 90 deg
          const cosOpt = Math.min(0.95, 14.0 / spd);
          const phi = Math.acos(cosOpt); // just under 90 deg!
          // If strafe = +1 (D), right = yaw - PI/2 -> want wishAngle = vAngle - phi => yaw = vAngle - phi + PI/2
          // If strafe = -1 (A), left  = yaw + PI/2 -> want wishAngle = vAngle + phi => yaw = vAngle + phi - PI/2
          const wishAngle = activeStrafe > 0 ? vAngle - phi : vAngle + phi;
          yaw = activeStrafe > 0 ? wishAngle + Math.PI / 2 : wishAngle - Math.PI / 2;
          wishdir = { x: Math.cos(wishAngle), y: Math.sin(wishAngle), z: 0 };
        } else {
          const rVec = { x: Math.sin(yaw), y: -Math.cos(yaw), z: 0 };
          wishdir = scale3(rVec, strafeKey);
        }
      }

      const speed = len2D(vel);
      const proj = dot3(vel, wishdir);
      history.push({
        t: i * dt,
        x: pos.x,
        y: pos.y,
        vx: vel.x,
        vy: vel.y,
        speed,
        yaw,
        wishdir,
        fwd: { x: Math.cos(yaw), y: Math.sin(yaw), z: 0 },
        currentspeed: proj,
        activeStrafe,
      });

      if (i === steps) break;

      if (mode === 'ground_turn') {
        vel = applyFriction(vel, dt);
        vel = groundAccelerate(vel, wishdir, 250, SURF_CONSTANTS.GROUND_ACCEL, dt).vel;
      } else if (mode === 'hold_d_static') {
        vel = airAccelerate(vel, wishdir, 250, airAccel, dt).vel;
      } else {
        if (!optimalSync) {
          yaw -= strafeKey * (turnRateDegPerSec * Math.PI / 180) * dt;
        }
        vel = airAccelerate(vel, wishdir, 250, airAccel, dt).vel;
      }

      pos = add3(pos, scale3(vel, dt));
    }
    return history;
  };

  return {
    tickRate,
    dt,
    holdDStatic: runCase('hold_d_static'),
    groundTurn: runCase('ground_turn'),
    airStrafe: runCase('air_strafe'),
  };
}

// =====================================================================
// 3. Mode 2: 0.7 Normal Threshold, ClipVelocity & Tickrate Hold Limit
// =====================================================================

/**
 * Exact theoretical & simulated maximum holdable ramp angle vs tickrate.
 * When pushing into a ramp of angle theta from horizontal (normal = (-sin(theta), 0, cos(theta))),
 * each tick gravity injects -g*dt along Z, while AirAccelerate injects up to min(accel*250*dt, 30)
 * horizontally into the ramp. ClipVelocity removes normal component, yielding:
 *   dvz_net = -g * dt * sin^2(theta) + push * sin(theta) * cos(theta)
 * Setting dvz_net = 0 gives cot(theta) = g * dt / push => tan(theta_max) = (push * tickRate) / g.
 * With push = 30 u/s and g = 800 u/s^2:
 *   66 tick  => atan(30 * 66 / 800)  = 68.00 deg
 *   100 tick => atan(30 * 100 / 800) = 75.07 deg
 *   128 tick => atan(30 * 128 / 800) = 78.23 deg
 */
export function simulateRampHold({
  angleDeg = 60,
  tickRate = 66,
  airAccel = 150,
  gravity = SURF_CONSTANTS.GRAVITY,
  pushIntoRamp = true,
  forwardSpeed = 650,
  durationSec = 1.6,
} = {}) {
  const dt = 1 / tickRate;
  const steps = Math.round(durationSec * tickRate);
  const theta = (angleDeg * Math.PI) / 180;
  // Ramp lies on left side facing right+up: normal = (+sin(theta), 0, +cos(theta))
  // To push INTO ramp (left, -X), wishdir = (-1, 0, 0).
  const normal = { x: Math.sin(theta), y: 0, z: Math.cos(theta) };
  const walkable = isWalkableNormal(normal);

  let pos = { x: 0, y: 0, z: 0 };
  let vel = { x: 0, y: forwardSpeed, z: 0 };
  const wishdir = pushIntoRamp ? { x: -1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };

  const samples = [];
  let maxSinkDist = 0;

  for (let i = 0; i <= steps; i++) {
    samples.push({
      t: i * dt,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      vx: vel.x,
      vy: vel.y,
      vz: vel.z,
      speed: len3(vel),
    });
    if (i === steps) break;

    if (walkable) {
      // On walkable floor (< 45.57 deg), friction holds you; no surf falling
      vel = applyFriction(vel, dt);
      const res = groundAccelerate(vel, { x: 0, y: 1, z: 0 }, 250, SURF_CONSTANTS.GROUND_ACCEL, dt);
      vel = res.vel;
      vel.z = 0;
    } else {
      // 1) Half gravity (Source applies StartGravity + FinishGravity = full g*dt per tick)
      vel.z -= gravity * 0.5 * dt;
      // 2) AirAccelerate toward ramp (-X)
      const aa = airAccelerate(vel, wishdir, 250, airAccel, dt);
      vel = aa.vel;
      // 3) ClipVelocity against ramp plane if moving into it (dot(vel, normal) < 0)
      if (dot3(vel, normal) < 0) {
        vel = clipVelocity(vel, normal, 1.0).vel;
      }
      // 4) Second half gravity + re-clip if sliding on face
      vel.z -= gravity * 0.5 * dt;
      if (dot3(vel, normal) < 0) {
        vel = clipVelocity(vel, normal, 1.0).vel;
      }
    }

    pos = add3(pos, scale3(vel, dt));
    // Project pos back onto ramp surface x*sin(theta) + z*cos(theta) = 0 if clamped
    const signedDist = dot3(pos, normal);
    if (signedDist < 0) {
      pos = sub3(pos, scale3(normal, signedDist));
    }
    if (-pos.z > maxSinkDist) maxSinkDist = -pos.z;
  }

  const pushPerTick = Math.min(airAccel * 250 * dt, SURF_CONSTANTS.AIR_WISH_CAP);
  const theoreticalMaxDeg = (Math.atan((pushPerTick * tickRate) / gravity) * 180) / Math.PI;

  const endSample = samples[samples.length - 1];
  return {
    angleDeg,
    tickRate,
    normal,
    walkable,
    pushPerTick,
    theoreticalMaxDeg,
    netVzEnd: endSample.vz,
    endZ: endSample.z,
    endSpeed: endSample.speed,
    holding: walkable || endSample.vz >= -2.0,
    samples,
  };
}

// =====================================================================
// 4. Mode 3: 3D Surf Course + Manual Surfing + 120-Puppet Beam Search
// =====================================================================

/**
 * Create a self-contained 3-ramp + trigger_push surf course along +Y axis.
 * Each ramp is a symmetric V-prism (left wing + right wing) defined in world units:
 *   yStart..yEnd, center xCenter, apex topZ, sideSlopeDeg, halfWidth
 */
export function buildSurfCourse() {
  return {
    name: 'surf_catnip_utopia',
    startPos: { x: -135, y: 20, z: 540 },
    startVel: { x: 0, y: 260, z: -20 },
    startYaw: Math.PI / 2, // looking along +Y
    goalPos: { x: 140, y: 3980, z: 420 },
    goalRadius: 210,
    deathZ: -260,
    ramps: [
      // Ramp 1: straight downward drop (left wing active as player starts on left side x < 0)
      {
        id: 'R1',
        label: 'Starter Drop (56°)',
        y0: 0, y1: 1180,
        xCenter: 0,
        topZ0: 560, topZ1: 310,
        slopeDeg: 56,
        halfWidth: 280,
        color: '#38bdf8',
      },
      // Ramp 2: offset right + steeper (60 deg)
      {
        id: 'R2',
        label: 'Mid Transfer (60°)',
        y0: 1360, y1: 2580,
        xCenter: 200,
        topZ0: 470, topZ1: 240,
        slopeDeg: 60,
        halfWidth: 280,
        color: '#a78bfa',
      },
      // Ramp 3: booster exit surf toward launch goal
      {
        id: 'R3',
        label: 'Booster Finale (63°)',
        y0: 2920, y1: 4050,
        xCenter: 140,
        topZ0: 380, topZ1: 460,
        slopeDeg: 63,
        halfWidth: 310,
        color: '#34d399',
      },
    ],
    // Orange trigger_push booster box between R2 and R3 (260 -> ~1599 u/s!)
    boosters: [
      {
        id: 'B1',
        label: 'trigger_push (+2600 u/s²)',
        x0: 20, x1: 380,
        y0: 2520, y1: 2920,
        z0: -20, z1: 520,
        pushVec: { x: -110, y: 2700, z: 1050 },
      },
    ],
  };
}

/**
 * Query surface collision against any V-ramp wing at player center pos.
 * Player radius = 16 units.
 */
export function collideCourse(pos, vel, course) {
  const playerRadius = 16;
  let onRamp = null;
  let newPos = { ...pos };
  let newVel = { ...vel };

  for (const r of course.ramps) {
    if (newPos.y < r.y0 - 8 || newPos.y > r.y1 + 8) continue;
    const t = Math.max(0, Math.min(1, (newPos.y - r.y0) / (r.y1 - r.y0)));
    const topZ = r.topZ0 + (r.topZ1 - r.topZ0) * t;
    const dx = newPos.x - r.xCenter;
    if (Math.abs(dx) > r.halfWidth + playerRadius) continue;

    const side = dx <= 0 ? -1 : 1; // left wing (-1) or right wing (+1)
    const theta = (r.slopeDeg * Math.PI) / 180;
    const tanT = Math.tan(theta);
    // Wing plane passes through (xCenter, y, topZ), sloping down at angle theta:
    // z_surface(x) = topZ - |dx| * tan(theta)
    // Outward normal of left wing (dx < 0) points (-sin(theta), 0, +cos(theta))?
    // Wait: z = topZ + dx * tanT (for dx <= 0), so z - dx * tanT = topZ => normal = (-tanT, 0, 1) normalized = (-sin(theta), 0, cos(theta)).
    // Plus small longitudinal slope if topZ1 != topZ0:
    const dyLen = r.y1 - r.y0;
    const dzSlope = (r.topZ1 - r.topZ0) / dyLen;
    const rawN = {
      x: side * Math.sin(theta),
      y: -dzSlope * Math.cos(theta),
      z: Math.cos(theta),
    };
    const normal = norm3(rawN);

    const zSurf = topZ - Math.abs(dx) * tanT;
    const dist = (newPos.z - zSurf) * normal.z; // perpendicular distance above plane
    // Only collide if player is near the surface (within [-48, +playerRadius]) and above bottom edge
    const bottomZ = topZ - r.halfWidth * tanT;
    if (newPos.z >= bottomZ - 24 && dist < playerRadius && dist > -52) {
      if (dot3(newVel, normal) < 0) {
        newVel = clipVelocity(newVel, normal, 1.0).vel;
      }
      if (dist < playerRadius) {
        const pushOut = playerRadius - dist;
        newPos = add3(newPos, scale3(normal, pushOut));
      }
      onRamp = { ramp: r, side, normal };
    }
  }

  let inBooster = false;
  for (const b of course.boosters) {
    if (
      newPos.x >= b.x0 && newPos.x <= b.x1 &&
      newPos.y >= b.y0 && newPos.y <= b.y1 &&
      newPos.z >= b.z0 && newPos.z <= b.z1
    ) {
      inBooster = b;
    }
  }

  return { pos: newPos, vel: newVel, onRamp, inBooster };
}

/**
 * Step a single player/puppet state by one tick (dt)
 * input: { strafe: -1 | 0 | 1, turnRateRad: number, brake?: boolean }
 */
export function stepSurfPhysics(state, input, course, {
  tickRate = 66,
  airAccel = 150,
  gravity = SURF_CONSTANTS.GRAVITY,
  maxVel = SURF_CONSTANTS.MAX_VELOCITY,
} = {}) {
  const dt = 1 / tickRate;
  let { pos, vel, yaw } = state;

  yaw += (input.turnRateRad || 0) * dt;

  // Wish vector from yaw + strafe key (+1 = D/right, -1 = A/left)
  const fwd = { x: Math.cos(yaw), y: Math.sin(yaw), z: 0 };
  const right = { x: Math.sin(yaw), y: -Math.cos(yaw), z: 0 };
  let wishdir = { x: 0, y: 0, z: 0 };
  if (input.strafe) {
    wishdir = scale3(right, input.strafe);
  } else if (input.forward) {
    wishdir = fwd;
  }
  if (input.brake) {
    wishdir = scale3(fwd, -1);
  }

  // Gravity half-step 1
  vel = { ...vel, z: vel.z - 0.5 * gravity * dt };

  // AirAccelerate if wishdir nonzero
  if (len3(wishdir) > 0.1) {
    vel = airAccelerate(vel, norm3(wishdir), 250, airAccel, dt).vel;
  }

  // Integrate & collide (2 substeps for crisp high-speed slide)
  const sub = 2;
  let onRamp = null;
  let inBooster = null;
  for (let s = 0; s < sub; s++) {
    pos = add3(pos, scale3(vel, dt / sub));
    const col = collideCourse(pos, vel, course);
    pos = col.pos;
    vel = col.vel;
    if (col.onRamp) onRamp = col.onRamp;
    if (col.inBooster) inBooster = col.inBooster;
  }

  if (inBooster) {
    vel = add3(vel, scale3(inBooster.pushVec, dt));
  }

  // Gravity half-step 2 + final clip
  vel = { ...vel, z: vel.z - 0.5 * gravity * dt };
  if (onRamp && dot3(vel, onRamp.normal) < 0) {
    vel = clipVelocity(vel, onRamp.normal, 1.0).vel;
  }

  vel = clampPerAxisMaxVelocity(vel, maxVel);

  const distToGoal = Math.hypot(
    pos.x - course.goalPos.x,
    pos.y - course.goalPos.y,
    pos.z - course.goalPos.z
  );
  const reachedGoal = distToGoal <= course.goalRadius || pos.y >= course.goalPos.y;
  const dead = pos.z < course.deathZ;

  return {
    pos,
    vel,
    yaw,
    onRamp,
    inBooster,
    speed: len3(vel),
    horizSpeed: len2D(vel),
    distToGoal,
    reachedGoal,
    dead,
  };
}

/**
 * Healeycodes' Puppet Beam Search:
 * Runs batches of virtual puppets across horizons, deduplicating by 3D spatial grid cells,
 * scoring with:
 *   goal = -distance_to_go + 2 * horizontal_speed + speed_along_route + 0.2 * (z + speed^2 / 1600)
 */
export function runPuppetBeamSearch(course, {
  tickRate = 66,
  beamWidth = 20,
  branchFactor = 7,
  segmentTicks = 16,
  maxSegments = 34,
  cellSize = 95,
} = {}) {
  let beam = [{
    pos: { ...course.startPos },
    vel: { ...course.startVel },
    yaw: course.startYaw,
    score: 0,
    path: [{ pos: { ...course.startPos }, speed: len3(course.startVel), onRamp: null }],
    reachedGoal: false,
    dead: false,
  }];

  // Candidate input maneuvers over a 16-tick (~0.24s) burst
  const actions = [
    { strafe: 1, turnRateRad: -1.65, label: 'D+Right' },
    { strafe: 1, turnRateRad: -0.65, label: 'D+SoftR' },
    { strafe: 1, turnRateRad: 0.0, label: 'D-Hold' },
    { strafe: 0, turnRateRad: 0.0, label: 'Coast' },
    { strafe: -1, turnRateRad: 0.0, label: 'A-Hold' },
    { strafe: -1, turnRateRad: 0.65, label: 'A+SoftL' },
    { strafe: -1, turnRateRad: 1.65, label: 'A+Left' },
  ].slice(0, branchFactor);

  const allGhostPaths = [];
  let winner = null;
  let totalTries = 0;
  let deadCount = 0;

  for (let seg = 0; seg < maxSegments; seg++) {
    const candidates = [];
    for (const node of beam) {
      if (node.reachedGoal) {
        candidates.push(node);
        continue;
      }
      for (const act of actions) {
        totalTries++;
        let st = { pos: { ...node.pos }, vel: { ...node.vel }, yaw: node.yaw };
        const segPts = [];
        let dead = false;
        let reached = false;
        for (let k = 0; k < segmentTicks; k++) {
          st = stepSurfPhysics(st, act, course, { tickRate });
          if (k % 4 === 3 || st.reachedGoal || st.dead) {
            segPts.push({ pos: { ...st.pos }, speed: st.speed, onRamp: st.onRamp ? st.onRamp.ramp.id : null });
          }
          if (st.dead) { dead = true; break; }
          if (st.reachedGoal) { reached = true; break; }
        }
        if (dead) {
          deadCount++;
          if (allGhostPaths.length < 120) {
            allGhostPaths.push({ dead: true, reached: false, pts: [...node.path, ...segPts] });
          }
          continue;
        }
        const toGoal = norm3(sub3(course.goalPos, st.pos));
        const speedAlongRoute = dot3(st.vel, toGoal);
        const speed = len3(st.vel);
        const horiz = len2D(st.vel);
        const dist = len3(sub3(course.goalPos, st.pos));
        const score = -dist + 2.0 * horiz + speedAlongRoute + 0.2 * (st.pos.z + (speed * speed) / 1600) + (reached ? 50000 : 0);

        const child = {
          pos: st.pos,
          vel: st.vel,
          yaw: st.yaw,
          score,
          path: [...node.path, ...segPts],
          reachedGoal: reached,
          dead: false,
        };
        candidates.push(child);
        if (reached && (!winner || child.path.length < winner.path.length)) {
          winner = child;
        }
      }
    }

    // Spatial grid deduplication: keep only the best puppet in each 3D grid cell!
    const grid = new Map();
    for (const c of candidates) {
      const gx = Math.floor(c.pos.x / cellSize);
      const gy = Math.floor(c.pos.y / cellSize);
      const gz = Math.floor(c.pos.z / cellSize);
      const key = `${gx},${gy},${gz}`;
      const prev = grid.get(key);
      if (!prev || c.score > prev.score) {
        grid.set(key, c);
      }
    }
    const deduped = [...grid.values()].sort((a, b) => b.score - a.score);
    beam = deduped.slice(0, beamWidth);

    // Save a few representative live trajectories for visualization
    for (let i = 0; i < Math.min(4, beam.length) && allGhostPaths.length < 120; i++) {
      allGhostPaths.push({ dead: false, reached: beam[i].reachedGoal, pts: beam[i].path });
    }
    if (beam.length === 0) break;
    if (winner && seg >= 12) break;
  }

  const best = winner || beam[0];
  return {
    totalTries,
    deadCount,
    survivors: beam.length,
    reachedGoal: Boolean(best && best.reachedGoal),
    best,
    ghostPaths: allGhostPaths,
  };
}

// =====================================================================
// 5. Mode 4: Curved Ramp Velocity Loss & Per-Axis Speed Cube
// =====================================================================

/**
 * Simulate turning a fixed total angle (e.g., 90 deg) across `segments` ramp pieces
 * vs pure smooth ideal curve (N -> inf). Demonstrates why curved ramps bleed speed
 * via repeated ClipVelocity() projections!
 */
export function simulateCurvedRampLoss({
  entrySpeed = 1200,
  totalTurnDeg = 90,
  segments = 8,
  rampSlopeDeg = 55,
} = {}) {
  const totalRad = (totalTurnDeg * Math.PI) / 180;
  const stepAngle = totalRad / segments;
  const theta = (rampSlopeDeg * Math.PI) / 180;

  let v = { x: 0, y: entrySpeed, z: 0 };
  const stages = [{ seg: 0, headingDeg: 0, speed: entrySpeed, retainedPct: 100 }];

  for (let s = 1; s <= segments; s++) {
    // At segment s, the ramp turns by stepAngle around Z axis:
    // Segment wall direction rotates from heading (s-1)*stepAngle to s*stepAngle.
    const heading = s * stepAngle;
    // Normal of ramp facing inward/upward perpendicular to heading:
    // tangent dir = (-sin(heading), cos(heading), 0)
    // outward horizontal normal = (cos(heading), sin(heading), 0)
    const normal = {
      x: Math.cos(heading) * Math.sin(theta),
      y: Math.sin(heading) * Math.sin(theta),
      z: Math.cos(theta),
    };
    if (dot3(v, normal) < 0) {
      v = clipVelocity(v, normal, 1.0).vel;
    } else {
      // Even when turning outward, player's inward clip / air redirect trims cos(stepAngle)
      // along the ramp chord. Keep true vector projection against next ramp wall:
      const tDir = { x: -Math.sin(heading), y: Math.cos(heading), z: 0 };
      const dotT = dot3(v, tDir);
      v = scale3(tDir, dotT);
    }
    const spd = len3(v);
    stages.push({
      seg: s,
      headingDeg: (heading * 180) / Math.PI,
      speed: spd,
      retainedPct: (spd / entrySpeed) * 100,
    });
  }
  return {
    entrySpeed,
    finalSpeed: len3(v),
    retainedPct: (len3(v) / entrySpeed) * 100,
    lostSpeed: entrySpeed - len3(v),
    stages,
  };
}
