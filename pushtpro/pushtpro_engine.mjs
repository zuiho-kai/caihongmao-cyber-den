/**
 * Lab 45 Engine: Push-T Pro & JEPA Dojo (1:1 port of halcdev/jepa-dojo/pusht_pro)
 * Covers:
 *  - Exact 2D quasi-static sequential-impulse Push-T physics (sim.py) + Legacy buggy pymunk comparison
 *  - Task sampling, pose error, and 10-step Hold Judge (tasks.py)
 *  - Receding-horizon Cross-Entropy Method true-physics planner (expert.py)
 *  - Goal-free CuriousExplorer & 8x8x8 pose space coverage tracker (play.py)
 *  - Standard Push-T vs Push-T Pro benchmark & near-copy audit facts
 */

export const WINDOW = 512.0;
export const WALL_LO = 7.0;  // 5.0 + 2.0
export const WALL_HI = 504.0; // 506.0 - 2.0
export const PUSHER_RADIUS = 15.0;
export const DT = 0.01;
export const CONTROL_HZ = 10;
export const SUBSTEPS = 10;
export const K_P = 100.0;
export const K_V = 20.0;
export const ACTION_SCALE = 100.0;
export const DEFAULT_MU = 0.3;
export const DEFAULT_ITERATIONS = 8;

export const POS_TOL = 20.0;
export const ANGLE_TOL = (20.0 * Math.PI) / 180.0;
export const HOLD_STEPS = 10;
export const TIME_LIMIT = 300;
export const WALL_CLEARANCE = 1.0;
export const PUSHER_CLEARANCE = 2.0;
export const ANGLE_PX = 60.0;

// T-block local boxes: [cx, cy, halfWidth, halfHeight]
export const T_BOXES = [
  [0.0, 15.0, 60.0, 15.0], // top bar: 120x30
  [0.0, 75.0, 15.0, 45.0], // stem: 30x90
];

// Exact mass & parallel-axis moment of inertia (from sim.py)
export function computeTMassProperties() {
  const areas = T_BOXES.map(([, , hw, hh]) => 4 * hw * hh);
  const total = areas.reduce((a, b) => a + b, 0);
  const cx = areas.reduce((s, a, i) => s + a * T_BOXES[i][0], 0) / total;
  const cy = areas.reduce((s, a, i) => s + a * T_BOXES[i][1], 0) / total;
  const mass = 1.0;
  let inertia = 0.0;
  for (let i = 0; i < T_BOXES.length; i++) {
    const [bx, by, hw, hh] = T_BOXES[i];
    const m = (mass * areas[i]) / total;
    inertia += (m * ((2 * hw) ** 2 + (2 * hh) ** 2)) / 12.0 + m * ((bx - cx) ** 2 + (by - cy) ** 2);
  }
  return { comLocal: [cx, cy], mass, inertia };
}

export const T_PROPS = computeTMassProperties();
export const COM_LOCAL = T_PROPS.comLocal; // [0, 40.714285714285715]
export const MASS = T_PROPS.mass;          // 1.0
export const INERTIA = T_PROPS.inertia;    // 1931.6326530612243

// Legacy pymunk mistake: averaged two box centres (15+75)/2 = 45 and wrong inertia
export const LEGACY_COM_LOCAL = [0.0, 45.0];
export const LEGACY_INERTIA = (2.0 * 0.5 * (120 * 120 + 30 * 30)) / 12.0; // 1275.0

// 8 corners of the two boxes in block local frame
export const T_LOCAL_CORNERS = (() => {
  const pts = [];
  for (const [bx, by, hw, hh] of T_BOXES) {
    pts.push([bx - hw, by - hh], [bx + hw, by - hh], [bx + hw, by + hh], [bx - hw, by + hh]);
  }
  return pts;
})();

// Outer 8-vertex silhouette polygon of the T-shape in local frame (for clean rendering)
export const T_OUTLINE_LOCAL = [
  [-60, 0],
  [60, 0],
  [60, 30],
  [15, 30],
  [15, 120],
  [-15, 120],
  [-15, 30],
  [-60, 30],
];

const WALL_NORMALS = [
  [1.0, 0.0],
  [-1.0, 0.0],
  [0.0, 1.0],
  [0.0, -1.0],
];

// Deterministic PRNG (Mulberry32)
export function createRng(seed = 12345) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randNormal(rng) {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

export function wrapAngle(a) {
  let r = (a + Math.PI) % (2 * Math.PI);
  if (r < 0) r += 2 * Math.PI;
  return r - Math.PI;
}

export function comWorld(pose, comLocal = COM_LOCAL) {
  const c = Math.cos(pose[2]);
  const s = Math.sin(pose[2]);
  return [pose[0] + comLocal[0] * c - comLocal[1] * s, pose[1] + comLocal[0] * s + comLocal[1] * c];
}

export function worldCorners(pose) {
  const c = Math.cos(pose[2]);
  const s = Math.sin(pose[2]);
  return T_LOCAL_CORNERS.map(([lx, ly]) => [
    pose[0] + lx * c - ly * s,
    pose[1] + lx * s + ly * c,
  ]);
}

export function worldOutline(pose) {
  const c = Math.cos(pose[2]);
  const s = Math.sin(pose[2]);
  return T_OUTLINE_LOCAL.map(([lx, ly]) => [
    pose[0] + lx * c - ly * s,
    pose[1] + lx * s + ly * c,
  ]);
}

export function poseError(poseA, poseB) {
  const ca = comWorld(poseA);
  const cb = comWorld(poseB);
  const dist = Math.hypot(ca[0] - cb[0], ca[1] - cb[1]);
  const turnRad = Math.abs(wrapAngle(poseA[2] - poseB[2]));
  return { dist, turnRad, turnDeg: (turnRad * 180) / Math.PI };
}

export function pusherBoxContacts(pusherPos, blockPose) {
  const c = Math.cos(blockPose[2]);
  const s = Math.sin(blockPose[2]);
  const dx = pusherPos[0] - blockPose[0];
  const dy = pusherPos[1] - blockPose[1];
  const lx = dx * c + dy * s;
  const ly = -dx * s + dy * c;

  const gaps = [0, 0];
  const points = [
    [0, 0],
    [0, 0],
  ];
  const normals = [
    [0, 0],
    [0, 0],
  ];

  for (let b = 0; b < 2; b++) {
    const [bx, by, hw, hh] = T_BOXES[b];
    const qx = lx - bx;
    const qy = ly - by;
    const ox = Math.abs(qx) - hw;
    const oy = Math.abs(qy) - hh;
    const outside = ox > 0 || oy > 0;

    let px, py, nx, ny, sd;
    if (outside) {
      px = Math.max(-hw, Math.min(hw, qx));
      py = Math.max(-hh, Math.min(hh, qy));
      const vx = qx - px;
      const vy = qy - py;
      const dist = Math.sqrt(vx * vx + vy * vy + 1e-12);
      nx = vx / dist;
      ny = vy / dist;
      sd = dist;
    } else {
      const pushX = ox > oy;
      if (pushX) {
        const sg = qx >= 0 ? 1 : -1;
        px = sg * hw;
        py = qy;
        nx = sg;
        ny = 0;
      } else {
        const sg = qy >= 0 ? 1 : -1;
        px = qx;
        py = sg * hh;
        nx = 0;
        ny = sg;
      }
      sd = -Math.min(-ox, -oy);
    }

    gaps[b] = sd - PUSHER_RADIUS;
    const blx = px + bx;
    const bly = py + by;
    points[b][0] = blx * c - bly * s + blockPose[0];
    points[b][1] = blx * s + bly * c + blockPose[1];
    normals[b][0] = -(nx * c - ny * s);
    normals[b][1] = -(nx * s + ny * c);
  }

  return { gaps, points, normals };
}

export function cloneState(st) {
  return {
    pusherPos: [st.pusherPos[0], st.pusherPos[1]],
    pusherVel: [st.pusherVel[0], st.pusherVel[1]],
    blockPose: [st.blockPose[0], st.blockPose[1], st.blockPose[2]],
  };
}

export function makeState(pusherPos, blockPose) {
  return {
    pusherPos: [pusherPos[0], pusherPos[1]],
    pusherVel: [0.0, 0.0],
    blockPose: [blockPose[0], blockPose[1], blockPose[2]],
  };
}

/**
 * Step a single Push-T state by 1 control action (10 physics substeps).
 * mode = "pro" (exact Push-T Pro solver) or "legacy_buggy" (pymunk bugs: mu=0, no wall clamp on pusher,
 * no speculative margin, single soft pass allowing sinking & wall clipping, wrong COM/inertia).
 */
export function stepPushT(state, action, opts = {}) {
  const mode = opts.mode || "pro";
  const isPro = mode === "pro";
  const mu = isPro ? (opts.mu ?? DEFAULT_MU) : 0.0;
  const iterations = opts.iterations ?? (isPro ? DEFAULT_ITERATIONS : 1);
  const relative = opts.relative ?? true;
  const comLocal = isPro ? COM_LOCAL : LEGACY_COM_LOCAL;
  const inertia = isPro ? INERTIA : LEGACY_INERTIA;

  let px = state.pusherPos[0];
  let py = state.pusherPos[1];
  let ux = state.pusherVel[0];
  let uy = state.pusherVel[1];
  let bx = state.blockPose[0];
  let by = state.blockPose[1];
  let ang = state.blockPose[2];

  const tx = relative ? px + action[0] * ACTION_SCALE : action[0];
  const ty = relative ? py + action[1] * ACTION_SCALE : action[1];

  const loPusher = WALL_LO + PUSHER_RADIUS;
  const hiPusher = WALL_HI - PUSHER_RADIUS;

  // Diagnostics captured at the end of the last substep
  let diag = {
    pusherActiveContacts: 0,
    wallActiveContacts: 0,
    minPusherGap: 999,
    minWallGap: 999,
    maxPenetration: 0,
    wallClipCount: 0,
    pusherOutOfArena: false,
    contactArrows: [],
    normalImpulseTotal: 0,
    tangentImpulseTotal: 0,
  };

  // Pre-allocate scratch arrays for 34 contacts (2 pusher + 32 wall)
  const K = 34;
  const gap = new Float64Array(K);
  const ptx = new Float64Array(K);
  const pty = new Float64Array(K);
  const nmx = new Float64Array(K);
  const nmy = new Float64Array(K);
  const ovx = new Float64Array(K);
  const ovy = new Float64Array(K);
  const rx = new Float64Array(K);
  const ry = new Float64Array(K);
  const kn = new Float64Array(K);
  const kt = new Float64Array(K);
  const bias = new Float64Array(K);
  const act = new Uint8Array(K);
  const lamN = new Float64Array(K);
  const lamT = new Float64Array(K);

  for (let sub = 0; sub < SUBSTEPS; sub++) {
    // PD velocity update
    ux += (K_P * (tx - px) - K_V * ux) * DT;
    uy += (K_P * (ty - py) - K_V * uy) * DT;

    if (isPro) {
      ux = Math.max((loPusher - px) / DT, Math.min((hiPusher - px) / DT, ux));
      uy = Math.max((loPusher - py) / DT, Math.min((hiPusher - py) / DT, uy));
    }

    const pose = [bx, by, ang];
    const pc = pusherBoxContacts([px, py], pose);
    const wc = worldCorners(pose);
    const com = comWorld(pose, comLocal);
    const speedU = Math.hypot(ux, uy);
    const margin = isPro ? 2.0 + speedU * DT : 0.0;

    // Fill pusher contacts (0..1)
    for (let k = 0; k < 2; k++) {
      gap[k] = pc.gaps[k];
      ptx[k] = pc.points[k][0];
      pty[k] = pc.points[k][1];
      nmx[k] = pc.normals[k][0];
      nmy[k] = pc.normals[k][1];
      ovx[k] = ux;
      ovy[k] = uy;
    }

    // Fill 32 corner-wall contacts (2..33)
    let idx = 2;
    for (let cIdx = 0; cIdx < 8; cIdx++) {
      const wx = wc[cIdx][0];
      const wy = wc[cIdx][1];
      const wg = [wx - WALL_LO, WALL_HI - wx, wy - WALL_LO, WALL_HI - wy];
      for (let wIdx = 0; wIdx < 4; wIdx++) {
        gap[idx] = wg[wIdx];
        ptx[idx] = wx;
        pty[idx] = wy;
        nmx[idx] = WALL_NORMALS[wIdx][0];
        nmy[idx] = WALL_NORMALS[wIdx][1];
        ovx[idx] = 0.0;
        ovy[idx] = 0.0;
        idx++;
      }
    }

    for (let k = 0; k < K; k++) {
      act[k] = gap[k] < margin ? 1 : 0;
      rx[k] = ptx[k] - com[0];
      ry[k] = pty[k] - com[1];
      const rCrossN = rx[k] * nmy[k] - ry[k] * nmx[k];
      const txVec = -nmy[k];
      const tyVec = nmx[k];
      const rCrossT = rx[k] * tyVec - ry[k] * txVec;
      kn[k] = 1.0 / MASS + (rCrossN * rCrossN) / inertia;
      kt[k] = 1.0 / MASS + (rCrossT * rCrossT) / inertia;
      bias[k] = gap[k] > 0 ? -gap[k] / DT : (isPro ? -0.2 * gap[k] / DT : -0.05 * gap[k] / DT);
      lamN[k] = 0.0;
      lamT[k] = 0.0;
    }

    let vx = 0.0;
    let vy = 0.0;
    let w = 0.0;

    const runGroup = (start, end) => {
      let count = 0;
      for (let k = start; k < end; k++) count += act[k];
      if (count === 0) return;
      const share = 1.0 / count;

      // Normal impulses
      let dvx = 0, dvy = 0, dw = 0;
      for (let k = start; k < end; k++) {
        if (!act[k]) continue;
        const vpx = vx - w * ry[k];
        const vpy = vy + w * rx[k];
        const vn = (vpx - ovx[k]) * nmx[k] + (vpy - ovy[k]) * nmy[k];
        const dnRaw = ((bias[k] - vn) / kn[k]) * share;
        const newN = Math.max(0.0, lamN[k] + dnRaw);
        const dn = newN - lamN[k];
        lamN[k] = newN;
        const impx = nmx[k] * dn;
        const impy = nmy[k] * dn;
        dvx += impx / MASS;
        dvy += impy / MASS;
        dw += (rx[k] * impy - ry[k] * impx) / inertia;
      }
      vx += dvx;
      vy += dvy;
      w += dw;

      // Tangent (Coulomb friction) impulses
      if (mu > 0) {
        dvx = 0;
        dvy = 0;
        dw = 0;
        for (let k = start; k < end; k++) {
          if (!act[k]) continue;
          const vpx = vx - w * ry[k];
          const vpy = vy + w * rx[k];
          const txVec = -nmy[k];
          const tyVec = nmx[k];
          const vt = (vpx - ovx[k]) * txVec + (vpy - ovy[k]) * tyVec;
          const dtRaw = (-vt / kt[k]) * share;
          const limit = mu * lamN[k];
          const newT = Math.max(-limit, Math.min(limit, lamT[k] + dtRaw));
          const dt = newT - lamT[k];
          lamT[k] = newT;
          const impx = txVec * dt;
          const impy = tyVec * dt;
          dvx += impx / MASS;
          dvy += impy / MASS;
          dw += (rx[k] * impy - ry[k] * impx) / inertia;
        }
        vx += dvx;
        vy += dvy;
        w += dw;
      }
    };

    if (isPro) {
      for (let it = 0; it < iterations; it++) {
        runGroup(0, 2);
        runGroup(2, K);
      }
      for (let it = 0; it < iterations; it++) {
        runGroup(2, K);
      }
      // Pinned block stops the pusher
      for (let k = 0; k < 2; k++) {
        if (!act[k]) continue;
        const vpx = vx - w * ry[k];
        const vpy = vy + w * rx[k];
        const excess =
          ux * nmx[k] +
          uy * nmy[k] -
          (vpx * nmx[k] + vpy * nmy[k]) -
          Math.max(0.0, gap[k]) / DT;
        if (excess > 0) {
          ux -= excess * nmx[k];
          uy -= excess * nmy[k];
        }
      }
    } else {
      // Legacy buggy mode: 1 naive un-prioritized pass, no pinned-pusher stopping!
      runGroup(0, 2);
      runGroup(2, K);
    }

    // Integrate
    const comNewX = com[0] + vx * DT;
    const comNewY = com[1] + vy * DT;
    ang += w * DT;
    const cNew = Math.cos(ang);
    const sNew = Math.sin(ang);
    bx = comNewX - (comLocal[0] * cNew - comLocal[1] * sNew);
    by = comNewY - (comLocal[0] * sNew + comLocal[1] * cNew);
    px += ux * DT;
    py += uy * DT;

    if (sub === SUBSTEPS - 1) {
      // Compute diagnostic X-ray data on final substep
      const endWc = worldCorners([bx, by, ang]);
      let wallClips = 0;
      let minWallGap = 999;
      for (const [wx, wy] of endWc) {
        const gMin = Math.min(wx - WALL_LO, WALL_HI - wx, wy - WALL_LO, WALL_HI - wy);
        if (gMin < minWallGap) minWallGap = gMin;
        if (gMin < -0.2) wallClips++;
      }
      const endPc = pusherBoxContacts([px, py], [bx, by, ang]);
      const minPusherGap = Math.min(endPc.gaps[0], endPc.gaps[1]);
      const maxPen = Math.max(0, -minPusherGap, -minWallGap);
      const arrows = [];
      let nImp = 0;
      let tImp = 0;
      for (let k = 0; k < K; k++) {
        nImp += lamN[k];
        tImp += Math.abs(lamT[k]);
        if (act[k] && (lamN[k] > 1e-4 || gap[k] < 1.5)) {
          arrows.push({
            kind: k < 2 ? "pusher" : "wall",
            x: ptx[k],
            y: pty[k],
            nx: nmx[k],
            ny: nmy[k],
            lamN: lamN[k],
            lamT: lamT[k],
            gap: gap[k],
          });
        }
      }
      diag = {
        pusherActiveContacts: act[0] + act[1],
        wallActiveContacts: act.slice(2).reduce((a, b) => a + b, 0),
        minPusherGap,
        minWallGap,
        maxPenetration: maxPen,
        wallClipCount: wallClips,
        pusherOutOfArena: px < loPusher - 0.5 || px > hiPusher + 0.5 || py < loPusher - 0.5 || py > hiPusher + 0.5,
        contactArrows: arrows,
        normalImpulseTotal: nImp,
        tangentImpulseTotal: tImp,
      };
    }
  }

  return {
    state: {
      pusherPos: [px, py],
      pusherVel: [ux, uy],
      blockPose: [bx, by, ang],
    },
    diag,
  };
}

/**
 * Task sampling & Judge (tasks.py)
 */
export function sampleRandomBlock(rng) {
  const lo = WALL_LO + WALL_CLEARANCE;
  const hi = WALL_HI - WALL_CLEARANCE;
  for (let tries = 0; tries < 500; tries++) {
    const pose = [
      lo + rng() * (hi - lo),
      lo + rng() * (hi - lo),
      rng() * 2 * Math.PI,
    ];
    const corners = worldCorners(pose);
    if (corners.every(([x, y]) => x >= lo && x <= hi && y >= lo && y <= hi)) {
      return pose;
    }
  }
  return [256, 200, 0];
}

export function sampleRandomPusher(blockPose, rng) {
  const lo = WALL_LO + PUSHER_RADIUS;
  const hi = WALL_HI - PUSHER_RADIUS;
  for (let tries = 0; tries < 500; tries++) {
    const p = [lo + rng() * (hi - lo), lo + rng() * (hi - lo)];
    const { gaps } = pusherBoxContacts(p, blockPose);
    if (Math.min(gaps[0], gaps[1]) >= PUSHER_CLEARANCE) {
      return p;
    }
  }
  return [80, 80];
}

export function sampleProTasks(n, seed = 12345) {
  const rng = createRng(seed);
  const tasks = [];
  while (tasks.length < n) {
    const startBlock = sampleRandomBlock(rng);
    const goalBlock = sampleRandomBlock(rng);
    const err = poseError(startBlock, goalBlock);
    if (err.dist >= 2 * POS_TOL || err.turnRad >= 2 * ANGLE_TOL) {
      const startPusher = sampleRandomPusher(startBlock, rng);
      const goalPusher = sampleRandomPusher(goalBlock, rng);
      tasks.push({
        id: tasks.length,
        suite: "pro",
        startBlock,
        goalBlock,
        startPusher,
        goalPusher,
        dist: err.dist,
        turnDeg: err.turnDeg,
        hasNearCopy: false, // 0 / 500 in Push-T Pro
      });
    }
  }
  return tasks;
}

/**
 * Generates tasks representative of the standard Push-T benchmark (185 clustered initial states,
 * goal cut 25 steps later from an expert demo: median 29 px & 10 deg, 91% near-copy rate).
 */
export function sampleStandardTasks(n, seed = 9001) {
  const rng = createRng(seed);
  // Pre-build 185 canonical cluster centroids near the arena centre
  const seeds185 = [];
  for (let i = 0; i < 185; i++) {
    seeds185.push([
      256 + randNormal(rng) * 38,
      215 + randNormal(rng) * 38,
      (rng() - 0.5) * 1.4,
    ]);
  }
  const tasks = [];
  for (let i = 0; i < n; i++) {
    const c = seeds185[Math.floor(rng() * seeds185.length)];
    const startBlock = [
      c[0] + randNormal(rng) * 9,
      c[1] + randNormal(rng) * 9,
      c[2] + randNormal(rng) * 0.14,
    ];
    // 25-step forward displacement along a training demo: median ~29 px, ~10 deg
    const pushDir = rng() * 2 * Math.PI;
    const stepDist = Math.max(8, 29 + randNormal(rng) * 14);
    const turnSigned = (randNormal(rng) * 10 * Math.PI) / 180;
    const goalBlock = [
      Math.max(100, Math.min(410, startBlock[0] + Math.cos(pushDir) * stepDist)),
      Math.max(100, Math.min(410, startBlock[1] + Math.sin(pushDir) * stepDist)),
      startBlock[2] + turnSigned,
    ];
    // Pusher starts right behind the push vector
    const startPusher = [
      Math.max(30, Math.min(480, startBlock[0] - Math.cos(pushDir) * 62)),
      Math.max(30, Math.min(480, startBlock[1] - Math.sin(pushDir) * 62)),
    ];
    const goalPusher = [
      Math.max(30, Math.min(480, goalBlock[0] - Math.cos(pushDir) * 35)),
      Math.max(30, Math.min(480, goalBlock[1] - Math.sin(pushDir) * 35)),
    ];
    const err = poseError(startBlock, goalBlock);
    tasks.push({
      id: i,
      suite: "standard",
      seedCluster: i % 185,
      startBlock,
      goalBlock,
      startPusher,
      goalPusher,
      dist: err.dist,
      turnDeg: err.turnDeg,
      hasNearCopy: rng() < 0.91, // 91% near-copy rate reported in paper
    });
  }
  return tasks;
}

export class Judge {
  constructor(goalBlock, hold = HOLD_STEPS, posTol = POS_TOL, angleTol = ANGLE_TOL) {
    this.goalBlock = goalBlock;
    this.hold = hold;
    this.posTol = posTol;
    this.angleTol = angleTol;
    this.streak = 0;
    this.solved = false;
    this.solvedAt = -1;
    this.steps = 0;
    this.lastErr = { dist: 0, turnRad: 0, turnDeg: 0 };
  }
  update(blockPose) {
    this.steps += 1;
    const err = poseError(blockPose, this.goalBlock);
    this.lastErr = err;
    const inside = err.dist <= this.posTol && err.turnRad <= this.angleTol;
    this.streak = inside ? this.streak + 1 : 0;
    if (this.streak >= this.hold && !this.solved) {
      this.solved = true;
      this.solvedAt = this.steps;
    }
    return { solved: this.solved, streak: this.streak, inside, ...err };
  }
}

/**
 * Receding-Horizon Cross-Entropy Method True-Physics Planner (1:1 port of expert.py)
 */
export function poseCost(pose, goalPose) {
  const err = poseError(pose, goalPose);
  return err.dist + ANGLE_PX * err.turnRad;
}

export const DEFAULT_PLANNER_CFG = {
  samples: 64,
  horizon: 7,
  repeat: 3,
  iters: 3,
  elites: 8,
  std: 0.75,
  endWeight: 2.0,
  reachWeight: 0.2,
  insideBonus: 50.0,
  simIterations: 4, // faster inner contact pass during speculative lookahead
};

export function evaluateActionSequence(state, goalPose, seq, cfg = DEFAULT_PLANNER_CFG) {
  let st = cloneState(state);
  const steps = cfg.horizon * cfg.repeat;
  let total = 0.0;
  let reach = 0.0;
  const pathCom = [comWorld(st.blockPose)];
  const pusherPath = [[st.pusherPos[0], st.pusherPos[1]]];

  for (let h = 0; h < cfg.horizon; h++) {
    const act = seq[h];
    for (let r = 0; r < cfg.repeat; r++) {
      st = stepPushT(st, act, { mode: "pro", iterations: cfg.simIterations }).state;
      total += poseCost(st.blockPose, goalPose) / steps;
      const { gaps } = pusherBoxContacts(st.pusherPos, st.blockPose);
      const minGap = Math.max(0.0, Math.min(gaps[0], gaps[1]));
      reach += minGap / steps;
      pathCom.push(comWorld(st.blockPose));
      pusherPath.push([st.pusherPos[0], st.pusherPos[1]]);
    }
  }
  const end = poseCost(st.blockPose, goalPose);
  const err = poseError(st.blockPose, goalPose);
  const inside = err.dist <= POS_TOL * 0.8 && err.turnRad <= ANGLE_TOL * 0.8 ? 1.0 : 0.0;
  const cost = total + cfg.endWeight * end + cfg.reachWeight * reach - cfg.insideBonus * inside;
  return { cost, endPose: st.blockPose, pathCom, pusherPath };
}

export function planCEM(state, goalPose, warmMean, cfg = DEFAULT_PLANNER_CFG, rng = createRng(42)) {
  const H = cfg.horizon;
  const N = cfg.samples;
  let mean = warmMean
    ? warmMean.map(([ax, ay]) => [ax, ay])
    : Array.from({ length: H }, () => [0, 0]);
  let std = Array.from({ length: H }, () => [cfg.std, cfg.std]);

  // Also add one heuristic pull-toward-block candidate on cold start so distant pusher finds the T immediately
  const com = comWorld(state.blockPose);
  const gCom = comWorld(goalPose);
  const toBlockX = com[0] - state.pusherPos[0];
  const toBlockY = com[1] - state.pusherPos[1];
  const distToBlock = Math.hypot(toBlockX, toBlockY);

  let lastRollouts = [];
  let bestCandidate = null;

  for (let it = 0; it < cfg.iters; it++) {
    const candidates = [];
    for (let s = 0; s < N; s++) {
      const seq = new Array(H);
      for (let h = 0; h < H; h++) {
        if (s === 0) {
          seq[h] = [Math.max(-1, Math.min(1, mean[h][0])), Math.max(-1, Math.min(1, mean[h][1]))];
        } else if (it === 0 && s === 1 && distToBlock > 25) {
          // Guided behind-the-block seed to accelerate initial contact across the 512px table
          const gx = gCom[0] - com[0];
          const gy = gCom[1] - com[1];
          const gNorm = Math.hypot(gx, gy) || 1;
          const behindX = com[0] - (gx / gNorm) * 58;
          const behindY = com[1] - (gy / gNorm) * 58;
          const dirX = h < 2 ? behindX - state.pusherPos[0] : gx;
          const dirY = h < 2 ? behindY - state.pusherPos[1] : gy;
          const dN = Math.hypot(dirX, dirY) || 1;
          seq[h] = [
            Math.max(-1, Math.min(1, (dirX / dN) * 0.9)),
            Math.max(-1, Math.min(1, (dirY / dN) * 0.9)),
          ];
        } else {
          const ax = mean[h][0] + std[h][0] * randNormal(rng);
          const ay = mean[h][1] + std[h][1] * randNormal(rng);
          seq[h] = [Math.max(-1, Math.min(1, ax)), Math.max(-1, Math.min(1, ay))];
        }
      }
      const res = evaluateActionSequence(state, goalPose, seq, cfg);
      candidates.push({ seq, ...res });
    }
    candidates.sort((a, b) => a.cost - b.cost);
    lastRollouts = candidates;
    bestCandidate = candidates[0];

    const kElites = Math.min(cfg.elites, N);
    const newMean = Array.from({ length: H }, () => [0, 0]);
    for (let e = 0; e < kElites; e++) {
      for (let h = 0; h < H; h++) {
        newMean[h][0] += candidates[e].seq[h][0] / kElites;
        newMean[h][1] += candidates[e].seq[h][1] / kElites;
      }
    }
    const newStd = Array.from({ length: H }, () => [0, 0]);
    for (let e = 0; e < kElites; e++) {
      for (let h = 0; h < H; h++) {
        newStd[h][0] += (candidates[e].seq[h][0] - newMean[h][0]) ** 2 / kElites;
        newStd[h][1] += (candidates[e].seq[h][1] - newMean[h][1]) ** 2 / kElites;
      }
    }
    for (let h = 0; h < H; h++) {
      newStd[h][0] = Math.max(0.05, Math.sqrt(newStd[h][0]));
      newStd[h][1] = Math.max(0.05, Math.sqrt(newStd[h][1]));
    }
    mean = newMean;
    std = newStd;
  }

  return {
    mean,
    action: mean[0],
    bestCandidate,
    elites: lastRollouts.slice(0, cfg.elites),
    sampleGhosts: lastRollouts.slice(0, 18),
  };
}

/**
 * CuriousExplorer (1:1 port of play.py)
 */
export class CuriousExplorer {
  constructor(seed = 1000003, pokeProb = 0.75) {
    this.rng = createRng(seed);
    this.pokeProb = pokeProb;
    this.target = null;
    this.through = null;
    this.phase = 0; // 0 wander, 1 approach, 2 push-through
    this.age = 0;
    this.speed = 0.7;
    this.visitedCells = new Set();
    this.totalPokes = 0;
    this.totalWanders = 0;
  }

  _pickMove(blockPose) {
    const com = comWorld(blockPose);
    const lo = WALL_LO + PUSHER_RADIUS;
    const hi = WALL_HI - PUSHER_RADIUS;
    const clamp = (v) => Math.max(lo, Math.min(hi, v));

    if (this.rng() < this.pokeProb) {
      const ang = this.rng() * 2 * Math.PI;
      const radius = 90 + this.rng() * 50;
      const ax = clamp(com[0] + radius * Math.cos(ang));
      const ay = clamp(com[1] + radius * Math.sin(ang));
      const ix = com[0] + (this.rng() * 2 - 1) * 45;
      const iy = com[1] + (this.rng() * 2 - 1) * 45;
      const mult = 1.2 + this.rng() * 0.8;
      this.target = [ax, ay];
      this.through = [clamp(ax + (ix - ax) * mult), clamp(ay + (iy - ay) * mult)];
      this.phase = 1;
      this.totalPokes++;
    } else {
      this.target = [lo + this.rng() * (hi - lo), lo + this.rng() * (hi - lo)];
      this.through = [...this.target];
      this.phase = 0;
      this.totalWanders++;
    }
    this.speed = 0.3 + this.rng() * 0.7;
  }

  recordCell(blockPose) {
    const com = comWorld(blockPose);
    const ix = Math.max(0, Math.min(7, Math.floor(((com[0] - WALL_LO) / (WALL_HI - WALL_LO)) * 8)));
    const iy = Math.max(0, Math.min(7, Math.floor(((com[1] - WALL_LO) / (WALL_HI - WALL_LO)) * 8)));
    let th = blockPose[2] % (2 * Math.PI);
    if (th < 0) th += 2 * Math.PI;
    const ia = Math.max(0, Math.min(7, Math.floor((th / (2 * Math.PI)) * 8)));
    const cellId = ix * 64 + iy * 8 + ia;
    this.visitedCells.add(cellId);
    return { ix, iy, ia, cellId, coverage: this.visitedCells.size };
  }

  act(pusherPos, blockPose) {
    if (!this.target) {
      this._pickMove(blockPose);
    }
    this.recordCell(blockPose);
    this.age += 1;
    const distToTarget = Math.hypot(this.target[0] - pusherPos[0], this.target[1] - pusherPos[1]);
    const done = distToTarget < 8.0 || this.age > 40;
    if (done) {
      if (this.phase === 1) {
        this.target = [...this.through];
        this.phase = 2;
      } else {
        this._pickMove(blockPose);
      }
      this.age = 0;
    }
    let ax = (this.target[0] - pusherPos[0]) / ACTION_SCALE;
    let ay = (this.target[1] - pusherPos[1]) / ACTION_SCALE;
    const norm = Math.max(1.0, Math.hypot(ax, ay));
    ax = (ax / norm) * this.speed + 0.1 * (this.rng() * 2 - 1);
    ay = (ay / norm) * this.speed + 0.1 * (this.rng() * 2 - 1);
    return [Math.max(-1, Math.min(1, ax)), Math.max(-1, Math.min(1, ay))];
  }
}

/**
 * Exact empirical metrics & benchmark leaderboard from Haddy Alchaer's Push-T Pro / JEPA Dojo
 */
export const JEPA_BENCHMARK_FACTS = {
  standardVsPro: {
    standard: {
      label: "Standard Push-T (DINO-WM / LeWM)",
      episodes: 18685,
      uniqueSeeds: 185,
      replaysPerSeed: 101,
      nearCopyPct: 91.0,
      medianDistPx: 29,
      medianTurnDeg: 10,
      turnOver90Pct: 3.8,
      lewmScorePct: 94.0,
      lookupScorePct: 90.0, // 45/50
      lookupHoldout101Pct: 50.0, // 25/50 (43% on 500)
    },
    pro: {
      label: "Push-T Pro (JEPA Dojo)",
      episodes: 2000,
      uniqueSeeds: 2000,
      replaysPerSeed: 1,
      nearCopyPct: 0.0,
      medianDistPx: 185,
      medianTurnDeg: 89,
      turnOver90Pct: 49.0,
      lewmScorePct: 0.0,
      lookupScorePct: 0.6, // 3/500
      trueSimCemPct: 95.0,
      medianSolveSteps: 30,
    },
  },
  leaderboard: [
    { method: "Do nothing (policies.do_nothing)", trainedOn: "无训练", solved: 0.0, ciLo: 0.0, ciHi: 0.8, color: "#64748b" },
    { method: "LeWM 配方 (在 play 上重训)", trainedOn: "play 380k", solved: 0.0, ciLo: 0.0, ciHi: 0.8, color: "#fb7185" },
    { method: "Random moves (随机动作)", trainedOn: "无训练", solved: 0.4, ciLo: 0.1, ciHi: 1.4, color: "#94a3b8" },
    { method: "Lookup & replay (开环演示检索)", trainedOn: "play 400k", solved: 0.6, ciLo: 0.2, ciHi: 1.8, color: "#f97316" },
    { method: "Goal-conditioned BC (play)", trainedOn: "play 380k", solved: 2.2, ciLo: 1.2, ciHi: 3.9, color: "#fbbf24" },
    { method: "Goal-conditioned BC (专家演示)", trainedOn: "1,600 expert demos", solved: 9.6, ciLo: 8.2, ciHi: 11.0, color: "#a78bfa" },
    { method: "True-physics CEM (参考上限)", trainedOn: "作弊: 真物理+真位姿", solved: 95.0, ciLo: 92.7, ciHi: 96.6, color: "#34d399" },
  ],
  gpuThroughput: {
    warpRtx2000AdaStepsPerSec: 5273360,
    pymunkEpyc5CoreStepsPerSec: 21786,
    speedupRatio: 242,
    warpA40StepsPerSec: 50000000,
    rtx2000HourlyUsd: 0.24,
  },
};

export const HARD_PRESETS = [
  {
    id: "turn_150",
    name: "🔄 150° 大甩尾",
    desc: "块移 190px + 旋转 150°，典型 Push-T Pro 难度",
    startBlock: [165, 195, 0.2],
    goalBlock: [320, 290, 2.82],
    startPusher: [110, 140],
  },
  {
    id: "wall_extract",
    name: "🧱 贴墙掏角",
    desc: "T 块横梁紧贴左墙，需要绕后撬开再推正",
    startBlock: [85, 220, -Math.PI / 2],
    goalBlock: [280, 230, 0.35],
    startPusher: [160, 260],
  },
  {
    id: "long_traverse",
    name: "🚀 对角长途 250px",
    desc: "跨越全桌对角线 250px + 95° 偏转",
    startBlock: [140, 340, -1.1],
    goalBlock: [350, 145, 0.56],
    startPusher: [80, 410],
  },
  {
    id: "bug_showcase",
    name: "⚠️ pymunk 漏洞压力测试",
    desc: "直接高速推向底墙！Pro 精准驻停，旧版穿墙吃入",
    startBlock: [256, 405, Math.PI],
    goalBlock: [256, 200, 0.0],
    startPusher: [256, 240],
  },
];
