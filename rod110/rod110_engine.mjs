/**
 * rod110_engine.mjs
 * Mechanical Rule 110 Rod-Logic Knitting Computer Engine
 * Faithfully models Tim Hutton's MechanicalComputer (rule110_script.py, rule110_build123d.py)
 * and Anthony Zhang's composable push-pull rod logic primitives.
 */

export const RULES = {
  110: {
    id: 110,
    name: "Rule 110",
    formula: "(B ⊕ C) ∨ (¬A ∧ B)",
    desc: "图灵完备元胞自动机 · 33 个运动件 (22 杆 + 11 齿轮)",
    table: [0, 1, 1, 1, 0, 1, 1, 0], // index = (a<<2)|(b<<1)|c -> 000..111
    partsCount: { rods: 20, gears: 11, updaters: 2 },
  },
  30: {
    id: 30,
    name: "Rule 30",
    formula: "A ⊕ (B ∨ C)",
    desc: "混沌伪随机规则 · 替换核心齿轮组即可切换",
    table: [0, 1, 1, 1, 1, 0, 0, 0],
    partsCount: { rods: 16, gears: 8, updaters: 2 },
  },
  90: {
    id: 90,
    name: "Rule 90",
    formula: "A ⊕ C",
    desc: "谢尔宾斯基分形 · 极简异或门仅需 5 齿轮",
    table: [0, 1, 0, 1, 1, 0, 1, 0],
    partsCount: { rods: 10, gears: 5, updaters: 2 },
  },
  184: {
    id: 184,
    name: "Rule 184",
    formula: "(A ∧ ¬B) ∨ (B ∧ C)",
    desc: "单向交通流规则 · 粒子右移与拥堵相变",
    table: [0, 0, 0, 1, 1, 1, 0, 1],
    partsCount: { rods: 14, gears: 7, updaters: 2 },
  },
};

export const BUILD123D_PRESETS = {
  A: {
    label: "原型 A (粗齿大行程)",
    travel: 30,
    rod_thickness: 6,
    rack_teeth: 8,
    pinion_teeth: 12,
    clearance: 1.0,
    axle_radius: 3.0,
    min_thickness: 3.0,
  },
  B: {
    label: "原型 B (均衡中尺寸)",
    travel: 20,
    rod_thickness: 5,
    rack_teeth: 6,
    pinion_teeth: 10,
    clearance: 0.7,
    axle_radius: 2.0,
    min_thickness: 2.0,
  },
  C: {
    label: "原型 C (紧凑小行程)",
    travel: 15,
    rod_thickness: 4,
    rack_teeth: 6,
    pinion_teeth: 10,
    clearance: 0.5,
    axle_radius: 2.0,
    min_thickness: 2.0,
  },
};

export function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function applyBacklash(target, prev, slack) {
  if (slack <= 0) return target;
  const half = slack * 0.5;
  if (target > prev + half) return target - half;
  if (target < prev - half) return target + half;
  return prev;
}

export function createMechState() {
  return {
    a: 0,
    b: 0,
    c: 0,
    output1: 0,
    output2: 0,
    output4: 0,
    output5: 0,
    bc_or: 0,
    // backlash memory for gears/rods when slack > 0
    not_a: 1,
    not_b: 1,
    not_c: 1,
    f: 0.5,
    g: 0,
    h: 0,
    m: 0.5,
    p: 0,
    j: 0,
    output3: 0,
    q: 0,
    t: 0,
  };
}

/**
 * Step the mechanical rod-logic mechanism.
 * Supports Rule 110 (exact Tim Hutton chain), plus Rule 30 / 90 / 184 CPU swaps.
 * Options:
 *   - ruleId: 110 | 30 | 90 | 184
 *   - fault: 'none' | 'no_push_g' | 'no_pull_t' | 'no_pull_c'
 *   - backlash: number in [0, 0.25] (uncompensated tooth slack; 0 = Zhang anti-backlash)
 */
export function stepMechanism(a, b, c, prevState = createMechState(), opts = {}) {
  const ruleId = opts.ruleId ?? 110;
  const fault = opts.fault ?? "none";
  const backlash = opts.backlash ?? 0;

  const s = { ...prevState };
  const not_a = applyBacklash(1 - a, s.not_a, backlash);
  const not_b = applyBacklash(1 - b, s.not_b, backlash);
  const not_c = applyBacklash(1 - c, s.not_c, backlash);
  s.not_a = not_a;
  s.not_b = not_b;
  s.not_c = not_c;

  if (ruleId === 110) {
    // Exact equations from rule110_script.py lines 175-195
    const f = applyBacklash((c + not_b) / 2, s.f, backlash * 0.5);
    const m = applyBacklash((b + not_a) / 2, s.m, backlash * 0.5);
    const g = applyBacklash(f * 2 - 1, s.g, backlash);
    const h = applyBacklash(-g, s.h, backlash);
    const p = applyBacklash(m * 2 - 1, s.p, backlash);

    // output1 = c AND not_b (pushed forward by g, pulled back by c & not_b)
    let o1 = s.output1;
    if (fault !== "no_push_g") o1 = Math.max(g, o1);
    if (fault !== "no_pull_c") o1 = Math.min(Math.min(c, not_b), o1);
    else o1 = Math.min(not_b, o1);

    // output2 = not_c AND b (pushed forward by h, pulled back by not_c & b)
    let o2 = Math.max(h, s.output2);
    o2 = Math.min(Math.min(not_c, b), o2);

    // output3 = b XOR c
    const j = applyBacklash((o1 + o2) / 2, s.j, backlash * 0.5);
    const o3 = applyBacklash(j * 2, s.output3, backlash);

    // output4 = not_a AND b
    let o4 = Math.max(p, s.output4);
    o4 = Math.min(Math.min(b, not_a), o4);

    // output5 = output3 OR output4
    const q = applyBacklash((o3 + o4) / 2, s.q, backlash * 0.5);
    const t = applyBacklash(q * 2, s.t, backlash);
    let o5 = s.output5;
    if (fault !== "no_pull_t") o5 = Math.min(t, o5);
    o5 = Math.max(Math.max(o3, o4), o5);

    Object.assign(s, {
      a, b, c,
      f, m, g, h, p,
      output1: o1,
      output2: o2,
      j,
      output3: o3,
      output4: o4,
      q, t,
      output5: o5,
      ruleId,
    });
    return s;
  }

  if (ruleId === 30) {
    // A XOR (B OR C)
    const q = applyBacklash((b + c) / 2, s.q, backlash * 0.5);
    const t = applyBacklash(q * 2, s.t, backlash);
    let bc_or = fault === "no_pull_t" ? s.bc_or : Math.min(t, s.bc_or);
    bc_or = Math.max(Math.max(b, c), bc_or);
    const not_bc = 1 - bc_or;

    const f = applyBacklash((a + not_bc) / 2, s.f, backlash * 0.5);
    const g = applyBacklash(f * 2 - 1, s.g, backlash);
    const h = applyBacklash(-g, s.h, backlash);

    let o1 = fault === "no_push_g" ? s.output1 : Math.max(g, s.output1);
    o1 = Math.min(Math.min(a, not_bc), o1);
    let o2 = Math.max(h, s.output2);
    o2 = Math.min(Math.min(not_a, bc_or), o2);

    const j = applyBacklash((o1 + o2) / 2, s.j, backlash * 0.5);
    const o5 = applyBacklash(j * 2, s.output5, backlash);

    Object.assign(s, {
      a, b, c,
      f, m: 0, g, h, p: 0,
      bc_or,
      output1: o1,
      output2: o2,
      j,
      output3: bc_or,
      output4: 0,
      q, t,
      output5: o5,
      ruleId,
    });
    return s;
  }

  if (ruleId === 90) {
    // A XOR C
    const f = applyBacklash((a + not_c) / 2, s.f, backlash * 0.5);
    const g = applyBacklash(f * 2 - 1, s.g, backlash);
    const h = applyBacklash(-g, s.h, backlash);
    let o1 = fault === "no_push_g" ? s.output1 : Math.max(g, s.output1);
    o1 = Math.min(Math.min(a, not_c), o1);
    let o2 = Math.max(h, s.output2);
    o2 = Math.min(Math.min(not_a, c), o2);
    const j = applyBacklash((o1 + o2) / 2, s.j, backlash * 0.5);
    const o5 = applyBacklash(j * 2, s.output5, backlash);

    Object.assign(s, {
      a, b, c,
      f, m: 0, g, h, p: 0,
      output1: o1,
      output2: o2,
      j,
      output3: o5,
      output4: 0,
      q: 0, t: 0,
      output5: o5,
      ruleId,
    });
    return s;
  }

  // Rule 184: (A AND notB) OR (B AND C)
  const m = applyBacklash((a + not_b) / 2, s.m, backlash * 0.5);
  const p = applyBacklash(m * 2 - 1, s.p, backlash);
  let o1 = fault === "no_push_g" ? s.output1 : Math.max(p, s.output1);
  o1 = Math.min(Math.min(a, not_b), o1);

  const f = applyBacklash((b + c) / 2, s.f, backlash * 0.5);
  const g = applyBacklash(f * 2 - 1, s.g, backlash);
  let o2 = Math.max(g, s.output2);
  o2 = Math.min(Math.min(b, c), o2);

  const q = applyBacklash((o1 + o2) / 2, s.q, backlash * 0.5);
  const t = applyBacklash(q * 2, s.t, backlash);
  let o5 = fault === "no_pull_t" ? s.output5 : Math.min(t, s.output5);
  o5 = Math.max(Math.max(o1, o2), o5);

  Object.assign(s, {
    a, b, c,
    f, m, g, h: -g, p,
    output1: o1,
    output2: o2,
    j: 0,
    output3: o1,
    output4: o2,
    q, t,
    output5: o5,
    ruleId,
  });
  return s;
}

/**
 * Evaluate the full 8-row truth table by settling from 0->state->1->state (testing hysteresis neutrality).
 */
export function evaluateTruthTable(ruleId = 110, opts = {}) {
  const rows = [];
  let st = createMechState();
  // Cycle 000 -> 111 -> 000 and record settled outputs
  for (let pass = 0; pass < 2; pass++) {
    for (let idx = 0; idx < 8; idx++) {
      const a = (idx >> 2) & 1;
      const b = (idx >> 1) & 1;
      const c = idx & 1;
      // Settle for a few micro-steps (mimicking static_frames)
      for (let k = 0; k < 3; k++) {
        st = stepMechanism(a, b, c, st, { ruleId, ...opts });
      }
      if (pass === 1) {
        const expected = RULES[ruleId].table[idx];
        rows.push({
          idx,
          a, b, c,
          not_a: st.not_a,
          not_b: st.not_b,
          not_c: st.not_c,
          f: st.f,
          g: st.g,
          h: st.h,
          m: st.m,
          p: st.p,
          output1: st.output1,
          output2: st.output2,
          j: st.j,
          output3: st.output3,
          output4: st.output4,
          q: st.q,
          t: st.t,
          output5: st.output5,
          expected,
          match: Math.round(st.output5) === expected && Math.abs(st.output5 - expected) < 0.25,
        });
      }
    }
  }
  return rows;
}

/**
 * Generate continuous 3-bit cycle waveform (mirrors demo_3bit_cycle in rule110_script.py).
 */
export function simulate3BitCycle(ruleId = 110, opts = {}, transitionSteps = 20, staticSteps = 6) {
  const order = [0, 1, 2, 3, 4, 5, 6, 7, 0];
  let st = createMechState();
  const samples = [];
  let prevBits = [0, 0, 0];
  for (let seg = 0; seg < order.length; seg++) {
    const v = order[seg];
    const nextBits = [(v >> 2) & 1, (v >> 1) & 1, v & 1];
    for (let i = 0; i < transitionSteps; i++) {
      const u = i / Math.max(1, transitionSteps - 1);
      const a = prevBits[0] * (1 - u) + nextBits[0] * u;
      const b = prevBits[1] * (1 - u) + nextBits[1] * u;
      const c = prevBits[2] * (1 - u) + nextBits[2] * u;
      st = stepMechanism(a, b, c, st, { ruleId, ...opts });
      samples.push({ ...st, phase: "move", targetIdx: v });
    }
    if (seg < order.length - 1) {
      for (let i = 0; i < staticSteps; i++) {
        st = stepMechanism(nextBits[0], nextBits[1], nextBits[2], st, { ruleId, ...opts });
        samples.push({ ...st, phase: "hold", targetIdx: v });
      }
    }
    prevBits = nextBits;
  }
  return samples;
}

/**
 * Dual-Track Knitting Machine Carriage Simulator
 * Models:
 *   - pegs[0..N-1]: top main tape
 *   - tempPegs[0..N-1]: bottom temp tape (physically inverted: pos = 1 - val)
 *   - carriagePos: continuous peg index (sweeps back and forth between sweepMin and sweepMax)
 *   - Sensors A, B, C at [pos - 1, pos, pos + 1]
 *   - OutputActuator at pos (writes tempPegs[pos])
 *   - UpdaterLeft at pos - updaterOffset, UpdaterRight at pos + updaterOffset (copies tempPegs -> pegs)
 */
export class KnittingMachineSim {
  constructor(numPegs = 45, ruleId = 110, seedName = "single") {
    this.numPegs = numPegs;
    this.ruleId = ruleId;
    this.updaterOffset = 4;
    this.dualUpdaters = true; // toggle to false to demonstrate why 2 updaters are needed!
    this.sweepMin = 1; // sensorB ranges across [1..N-2], with over-travel margin for updaters
    this.sweepMax = numPegs - 2;
    this.activeMin = this.updaterOffset + 1; // indices cleanly cleared on both sweeps
    this.activeMax = numPegs - 1 - (this.updaterOffset + 1);
    this.reset(seedName, ruleId);
  }

  reset(seedName = this.seedName || "single", ruleId = this.ruleId) {
    this.seedName = seedName;
    this.ruleId = ruleId;
    this.pegs = new Array(this.numPegs).fill(0);
    const mid = Math.floor(this.numPegs / 2);

    if (seedName === "single") {
      // Right-ish single cell like mc_overview.png so Rule 110 triangle grows left
      const idx = Math.min(this.activeMax - 2, Math.floor(this.numPegs * 0.72));
      this.pegs[idx] = 1;
    } else if (seedName === "center") {
      this.pegs[mid] = 1;
    } else if (seedName === "glider") {
      // Rule 110 ether + glider seed inside active region
      const ether = [0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1];
      for (let i = this.activeMin; i <= this.activeMax; i++) {
        this.pegs[i] = ether[(i - this.activeMin) % ether.length];
      }
      // Perturb to spawn a glider
      const gAt = this.activeMin + 15;
      if (gAt + 5 <= this.activeMax) {
        this.pegs[gAt] = 1;
        this.pegs[gAt + 1] = 1;
        this.pegs[gAt + 2] = 0;
        this.pegs[gAt + 3] = 1;
      }
    } else if (seedName === "traffic") {
      // Alternating jam + free flow for Rule 184
      for (let i = this.activeMin; i <= this.activeMax; i++) {
        if (i < mid) this.pegs[i] = (i % 3 === 0) ? 1 : 0;
        else this.pegs[i] = (i % 4 !== 0) ? 1 : 0;
      }
    }

    this.tempPegs = [...this.pegs];
    this.mech = createMechState();
    this.passCount = 0;
    this.dir = 1; // +1 right, -1 left
    // Start slightly left of activeMin so UpdaterLeft/Right track cleanly
    this.travelMin = -this.updaterOffset;
    this.travelMax = this.numPegs - 1 + this.updaterOffset;
    this.carriagePos = this.travelMin;
    this.stitchedRows = [this.pegs.slice()]; // initial row 0
    this.currentRowStitches = new Array(this.numPegs).fill(null);
    this.lastEngagedPeg = null;
    this.events = [];
  }

  _peekPeg(arr, idx) {
    if (idx < 0 || idx >= this.numPegs) return 0;
    return arr[idx];
  }

  /**
   * Advance carriage by deltaPegs (e.g. 0.125 per animation frame, or 1.0 for 1-peg step).
   */
  step(deltaPegs = 0.25) {
    const prevPos = this.carriagePos;
    let nextPos = prevPos + this.dir * deltaPegs;
    let passCompleted = false;

    // Crossed integer peg centers? Process them in sweep order
    if (this.dir > 0) {
      const firstInt = Math.floor(prevPos + 1e-9) + 1;
      const lastInt = Math.floor(Math.min(nextPos, this.travelMax) + 1e-9);
      for (let p = firstInt; p <= lastInt; p++) {
        this._engageAtPeg(p);
      }
      if (nextPos >= this.travelMax) {
        nextPos = this.travelMax;
        passCompleted = true;
      }
    } else {
      const firstInt = Math.ceil(prevPos - 1e-9) - 1;
      const lastInt = Math.ceil(Math.max(nextPos, this.travelMin) - 1e-9);
      for (let p = firstInt; p >= lastInt; p--) {
        this._engageAtPeg(p);
      }
      if (nextPos <= this.travelMin) {
        nextPos = this.travelMin;
        passCompleted = true;
      }
    }

    this.carriagePos = nextPos;

    // Continuous smooth sensor interpolation for live rod/gear animation
    const cCenter = this.carriagePos;
    const sampleTape = (pos) => {
      const i0 = Math.floor(pos);
      const frac = pos - i0;
      const v0 = this._peekPeg(this.pegs, i0);
      const v1 = this._peekPeg(this.pegs, i0 + 1);
      // Diamond sensor reads value within +-0.5 around peg center, transitions smoothly between pegs
      const w = 0.5 - 0.5 * Math.cos(Math.PI * frac);
      return v0 * (1 - w) + v1 * w;
    };
    const a = sampleTape(cCenter - 1);
    const b = sampleTape(cCenter);
    const c = sampleTape(cCenter + 1);
    this.mech = stepMechanism(a, b, c, this.mech, { ruleId: this.ruleId });

    if (passCompleted) {
      // Commit finished knitted row
      this.stitchedRows.push(this.pegs.slice());
      if (this.stitchedRows.length > 26) this.stitchedRows.shift();
      this.currentRowStitches = new Array(this.numPegs).fill(null);
      this.passCount += 1;
      this.dir *= -1;
    }

    return passCompleted;
  }

  _engageAtPeg(p) {
    // 1. Sensors A, B, C read main tape when inside [1 .. N-2]
    if (p >= 1 && p <= this.numPegs - 2) {
      const a = this.pegs[p - 1];
      const b = this.pegs[p];
      const c = this.pegs[p + 1];
      for (let k = 0; k < 3; k++) {
        this.mech = stepMechanism(a, b, c, this.mech, { ruleId: this.ruleId });
      }
      const out = Math.round(this.mech.output5);
      // OutputActuator pushes bottom temp tape peg
      this.tempPegs[p] = out;
      // Yarn selector stitches current main-tape value (before updater overwrites it!)
      this.currentRowStitches[p] = b;
      this.lastEngagedPeg = { p, a, b, c, out };
    }

    // 2. Updaters copy tempPegs -> pegs
    const leftIdx = p - this.updaterOffset;
    const rightIdx = p + this.updaterOffset;

    if (leftIdx >= 1 && leftIdx <= this.numPegs - 2) {
      // UpdaterLeft is ALWAYS present
      this.pegs[leftIdx] = this.tempPegs[leftIdx];
    }
    if (this.dualUpdaters && rightIdx >= 1 && rightIdx <= this.numPegs - 2) {
      // UpdaterRight is only active when dualUpdaters is enabled
      this.pegs[rightIdx] = this.tempPegs[rightIdx];
    }
  }

  stepOnePeg() {
    const startPass = this.passCount;
    for (let k = 0; k < 4; k++) {
      this.step(0.25);
      if (this.passCount !== startPass) break;
    }
  }

  stepFullPass() {
    const startPass = this.passCount;
    let guard = 0;
    while (this.passCount === startPass && guard < 1000) {
      this.step(0.5);
      guard++;
    }
  }
}

/**
 * Build123d / MJF Tolerance & Knitting Pitch Analyzer
 * Exact equations from rule110_build123d.py lines 70-95.
 */
export function analyzeBuild123d(params) {
  const travel = Number(params.travel);
  const rod_thickness = Number(params.rod_thickness);
  const rack_teeth = Number(params.rack_teeth);
  const pinion_teeth = Number(params.pinion_teeth);
  const clearance = Number(params.clearance);
  const axle_radius = Number(params.axle_radius);
  const min_thickness = Number(params.min_thickness);
  const mu = Number(params.mu ?? 0.12);

  const rack_pitch = travel / rack_teeth;
  const module = rack_pitch / Math.PI;
  const r_pitch = (module * pinion_teeth) / 2;
  const r_base = r_pitch * Math.cos((20 * Math.PI) / 180);
  const r_root = r_pitch - 1.25 * module;
  const r_outer = r_pitch + 1.0 * module;
  const axle_hole_radius = axle_radius + clearance;
  const wall_base = r_base - axle_hole_radius;
  const wall_root = r_root - axle_hole_radius;
  const axle_safe = wall_base >= min_thickness;
  const root_safe = wall_root >= min_thickness * 0.75;

  const peg_radius = travel / 2 - clearance;
  const sensor_diag = travel * 2;
  const peg_separation = sensor_diag;
  const knitting_pitch_ok = peg_separation <= 9.0;

  // Sensor diamond edge angle 45° -> normal force & friction cascade across 11 gears + 4 latch stages
  const jam_margin = travel / 2; // max peg drift before diamond hits wrong face
  const gear_stage_eff = Math.max(0.5, 1 - mu * 1.4);
  const cascade_eff = Math.pow(gear_stage_eff, 6); // longest signal path ~6 gear/rod couplings

  return {
    ...params,
    rack_pitch,
    module,
    r_pitch,
    r_base,
    r_root,
    r_outer,
    axle_hole_radius,
    wall_base,
    wall_root,
    axle_safe,
    root_safe,
    peg_radius,
    sensor_diag,
    peg_separation,
    knitting_pitch_ok,
    jam_margin,
    cascade_eff,
  };
}
