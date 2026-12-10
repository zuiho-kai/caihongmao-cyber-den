// BetterSPICE x Cursed Circuits #7 — Pure-JS MNA + Newton-Raphson + Stefan-Boltzmann Lamp Engine
// Dual-runnable in Browser ES Module and Node.js

export const T_AMB = 300.0;
export const T_HOT = 2700.0;

export const BETTERSPICE_VERIFY_SUMMARY = {
  exactDevices: 22,
  exactCircuits: 462,
  exactAnalyses: 1029,
  approxDevices: 37,
  siteClaimCircuits: 455,
  siteClaimSignals: 4647,
  siteClaimPassed: 5767,
  devicesSample: [
    { device: "res", cls: "exact", circuits: 124, analyses: 270, worst: "op 34.48 nV, tran 1.080 %, ac 5.7e-3 dB" },
    { device: "cap", cls: "exact", circuits: 21, analyses: 52, worst: "op 25.69 nV, tran 11.499 %, ac 4.7e-3 dB" },
    { device: "diode", cls: "exact", circuits: 19, analyses: 38, worst: "op 346.7 pV, tran 0.062 %, ac 9.4e-6 dB" },
    { device: "nmos", cls: "exact", circuits: 56, analyses: 120, worst: "op 34.48 nV, tran 11.499 %, ac 3.2e-3 dB" },
    { device: "npn", cls: "exact", circuits: 21, analyses: 49, worst: "op 489.7 pV, tran 0.130 %, ac 5.7e-3 dB" },
    { device: "lamp", cls: "approximate", circuits: 1, analyses: 1, worst: "closed form P/V at rated V (±0.0001%)" },
    { device: "opamp", cls: "approximate", circuits: 1, analyses: 1, worst: "macro vs vendor/transistor ref" },
    { device: "ntc", cls: "approximate", circuits: 1, analyses: 1, worst: "closed form Steinhart/Beta (±0.03%)" },
  ],
};

export function createLampParams(vRated = 5.0, pRated = 0.357143, tau = 0.08) {
  const vr = Math.max(0.1, Number(vRated) || 5.0);
  const pr = Math.max(1e-4, Number(pRated) || 0.357143);
  const tConst = Math.max(1e-4, Number(tau) || 0.08);
  const rHot = (vr * vr) / pr;
  const kRad = pr / (Math.pow(T_HOT, 4) - Math.pow(T_AMB, 4));
  const r0 = rHot / Math.pow(T_HOT / T_AMB, 1.215);
  const cth = tConst * 4.0 * kRad * Math.pow(T_HOT, 3);
  return { vRated: vr, pRated: pr, tau: tConst, rHot, kRad, r0, cth };
}

export function lampR(lamp, T) {
  const Tc = Math.min(4000.0, Math.max(T_AMB * 0.5, T));
  const r = lamp.r0 * Math.pow(Tc / T_AMB, 1.215);
  const dRdT = (1.215 * r) / Tc;
  return { r, dRdT, T: Tc };
}

// BetterSPICE voltage-to-color mapping (-1 kV .. 0 V .. +1 kV perceptual log scale)
export function voltageToColor(v) {
  const a = Math.abs(v);
  if (a < 1e-4) return "#64748b";
  const norm = Math.min(1.0, Math.max(0.0, (Math.log10(a) + 3.0) / 6.0));
  if (v >= 0) {
    // 0 -> slate/emerald (#34d399) -> amber (#fbbf24) -> crimson (#fb7185)
    if (norm < 0.55) {
      const k = norm / 0.55;
      const r = Math.round(52 + k * (251 - 52));
      const g = Math.round(211 + k * (191 - 211));
      const b = Math.round(153 + k * (36 - 153));
      return `rgb(${r},${g},${b})`;
    }
    const k = (norm - 0.55) / 0.45;
    const r = Math.round(251);
    const g = Math.round(191 + k * (113 - 191));
    const b = Math.round(36 + k * (133 - 36));
    return `rgb(${r},${g},${b})`;
  }
  // negative: sky (#38bdf8) -> violet (#a78bfa) -> indigo (#6366f1)
  if (norm < 0.55) {
    const k = norm / 0.55;
    const r = Math.round(56 + k * (167 - 56));
    const g = Math.round(189 + k * (139 - 189));
    const b = Math.round(248 + k * (250 - 248));
    return `rgb(${r},${g},${b})`;
  }
  const k = (norm - 0.55) / 0.45;
  const r = Math.round(167 + k * (244 - 167));
  const g = Math.round(139 + k * (63 - 139));
  const b = Math.round(250 + k * (94 - 250));
  return `rgb(${r},${g},${b})`;
}

export function tempToGlow(T) {
  if (T <= 550) return { css: "#334155", alpha: 0.08, label: "冷态暗丝" };
  if (T <= 1100) {
    const k = (T - 550) / 550;
    return {
      css: `rgb(${Math.round(120 + k * 119)},${Math.round(45 + k * 35)},${Math.round(35 + k * 10)})`,
      alpha: 0.15 + 0.25 * k,
      label: "暗红微热",
    };
  }
  if (T <= 1900) {
    const k = (T - 1100) / 800;
    return {
      css: `rgb(${Math.round(239 + k * 12)},${Math.round(80 + k * 111)},${Math.round(45 + k * 25)})`,
      alpha: 0.4 + 0.3 * k,
      label: "橙金白炽",
    };
  }
  const k = Math.min(1.0, (T - 1900) / 800);
  return {
    css: `rgb(255,${Math.round(191 + k * 56)},${Math.round(70 + k * 150)})`,
    alpha: 0.7 + 0.3 * k,
    label: "明亮白炽",
  };
}

// Generic dense LU solve for small N (in-place on Float64Array A[N*N], b[N])
export function solveDenseLinear(N, A, b) {
  const x = new Float64Array(N);
  for (let col = 0; col < N; col++) {
    let piv = col;
    let best = Math.abs(A[col * N + col]);
    for (let row = col + 1; row < N; row++) {
      const val = Math.abs(A[row * N + col]);
      if (val > best) {
        best = val;
        piv = row;
      }
    }
    if (best < 1e-30) {
      A[col * N + col] += 1e-12;
    }
    if (piv !== col) {
      for (let k = col; k < N; k++) {
        const tmp = A[col * N + k];
        A[col * N + k] = A[piv * N + k];
        A[piv * N + k] = tmp;
      }
      const tb = b[col];
      b[col] = b[piv];
      b[piv] = tb;
    }
    const diag = A[col * N + col];
    for (let row = col + 1; row < N; row++) {
      const f = A[row * N + col] / diag;
      if (f === 0) continue;
      for (let k = col + 1; k < N; k++) {
        A[row * N + k] -= f * A[col * N + k];
      }
      b[row] -= f * b[col];
    }
  }
  for (let row = N - 1; row >= 0; row--) {
    let s = b[row];
    for (let k = row + 1; k < N; k++) {
      s -= A[row * N + k] * x[k];
    }
    x[row] = s / A[row * N + row];
  }
  return x;
}

// 1A. DC V-I Curve of BetterSPICE Lamp (Newton-Raphson)
export function solveLampVI(lamp, iMaxMa = 85, stepMa = 1) {
  const pts = [];
  let T = T_AMB + 5.0;
  for (let ma = stepMa; ma <= iMaxMa + 1e-9; ma += stepMa) {
    const I = ma * 1e-3;
    for (let it = 0; it < 40; it++) {
      const { r, dRdT } = lampR(lamp, T);
      const f = lamp.kRad * (Math.pow(T, 4) - Math.pow(T_AMB, 4)) - I * I * r;
      const df = 4.0 * lamp.kRad * Math.pow(T, 3) - I * I * dRdT;
      let dT = -f / df;
      if (dT > 300) dT = 300;
      if (dT < -300) dT = -300;
      T = Math.min(4000, Math.max(T_AMB * 0.5, T + dT));
      if (Math.abs(dT) < 1e-9) break;
    }
    const { r } = lampR(lamp, T);
    pts.push({ iMa: ma, v: I * r, r, T, pMw: I * I * r * 1000 });
  }
  return pts;
}

// 1B. Cooldown Transient (70 mA -> 5 mA) with Coupled Trapezoidal Radiative ODE
export function solveLampCooldown(lamp, iHighMa = 70, iLowMa = 5, tHot = 0.8, tTotal = 1.5, dt = 0.002) {
  // Start from the exact DC operating point at iHighMa (just like bspice op -> tran)
  const dcPts = solveLampVI(lamp, iHighMa, 1);
  let T = dcPts.length ? dcPts[dcPts.length - 1].T : T_AMB;
  const Ih = iHighMa * 1e-3;
  const trace = [];
  const Il = iLowMa * 1e-3;
  let uPrev = T - T_AMB;
  let cqPrev = 0.0;
  const steps = Math.round(tTotal / dt);
  for (let k = 0; k <= steps; k++) {
    const t = k * dt;
    const I = t <= tHot ? Ih : Il;
    if (k > 0) {
      let u = uPrev;
      const gTrap = (2.0 * lamp.cth) / dt;
      for (let it = 0; it < 20; it++) {
        const Tk = Math.min(4000, Math.max(T_AMB * 0.5, T_AMB + u));
        const { r, dRdT } = lampR(lamp, Tk);
        const loss = lamp.kRad * (Math.pow(Tk, 4) - Math.pow(T_AMB, 4));
        const dLoss = 4.0 * lamp.kRad * Math.pow(Tk, 3);
        const pwr = I * I * r;
        const cq = gTrap * (u - uPrev) - cqPrev;
        const f = cq + loss - pwr;
        const df = gTrap + dLoss - I * I * dRdT;
        const du = Math.max(-300, Math.min(300, -f / df));
        u += du;
        if (Math.abs(du) < 1e-6) break;
      }
      const Tk = Math.min(4000, Math.max(T_AMB * 0.5, T_AMB + u));
      cqPrev = gTrap * (u - uPrev) - cqPrev;
      uPrev = u;
      T = Tk;
    }
    if (t >= tHot - 0.1) {
      const { r } = lampR(lamp, T);
      trace.push({ t, tRel: t - tHot, iMa: I * 1e3, vMv: I * r * 1e3, r, T });
    }
  }
  return trace;
}

// 2A. Lightbulb + 10 ohm Attenuator (full coupled MNA + Trapezoidal transient)
export function solveBulbAttenuator(lamp, vinAmp = 5.0, freq = 1000, rFixed = 10.0, tStop = 0.35, dt = 2.5e-5) {
  const steps = Math.round(tStop / dt);
  const omega = 2.0 * Math.PI * freq;
  let uPrev = 0.0;
  let cqPrev = 0.0;
  const gTrap = (2.0 * lamp.cth) / dt;
  const gFixed = 1.0 / rFixed;

  const waveStart = tStop - 0.003;
  const waveform = [];
  const envStep = Math.max(1, Math.floor(steps / 160));
  const envelope = [];

  let voutMaxSS = 0.0;
  let vinMaxSS = 0.0;

  for (let k = 1; k <= steps; k++) {
    const t = k * dt;
    const vin = vinAmp * Math.sin(omega * t);
    let u = uPrev;
    // Newton solve for coupled node (Vout, u)
    // KCL at Vout: (Vout - vin)/R(T) + Vout/Rfixed = 0 => Vout = vin * gLamp / (gLamp + gFixed)
    // Thermal: Cth du/dt + kRad*(T^4 - Ta^4) - (vin - Vout)^2 * gLamp = 0
    for (let it = 0; it < 16; it++) {
      const Tk = Math.min(4000, Math.max(T_AMB * 0.5, T_AMB + u));
      const { r, dRdT } = lampR(lamp, Tk);
      const g = 1.0 / r;
      const dg = -dRdT / (r * r);
      const denom = g + gFixed;
      const vout = (vin * g) / denom;
      const vl = vin - vout;
      const dvl_dg = -vin * gFixed / (denom * denom);
      const pwr = vl * vl * g;
      const dp_du = (2.0 * vl * dvl_dg * g + vl * vl) * dg;
      const loss = lamp.kRad * (Math.pow(Tk, 4) - Math.pow(T_AMB, 4));
      const dLoss = 4.0 * lamp.kRad * Math.pow(Tk, 3);
      const cq = gTrap * (u - uPrev) - cqPrev;
      const f = cq + loss - pwr;
      const df = gTrap + dLoss - dp_du;
      const du = Math.max(-300, Math.min(300, -f / df));
      u += du;
      if (Math.abs(du) < 1e-6) break;
    }
    const Tk = Math.min(4000, Math.max(T_AMB * 0.5, T_AMB + u));
    const { r } = lampR(lamp, Tk);
    const g = 1.0 / r;
    const vout = (vin * g) / (g + gFixed);
    const vl = vin - vout;
    cqPrev = gTrap * (u - uPrev) - cqPrev;
    uPrev = u;

    if (k % envStep === 0 || k === steps) {
      envelope.push({ t, r, T: Tk, atten: (r + rFixed) / rFixed });
    }
    if (t >= waveStart) {
      waveform.push({ t, vin, vout, r, T: Tk });
      if (Math.abs(vout) > voutMaxSS) voutMaxSS = Math.abs(vout);
      if (Math.abs(vin) > vinMaxSS) vinMaxSS = Math.abs(vin);
    }
  }
  const rFinal = lampR(lamp, T_AMB + uPrev).r;
  return {
    vinPk: vinMaxSS || vinAmp,
    voutPk: voutMaxSS,
    atten: vinMaxSS / Math.max(1e-9, voutMaxSS),
    rFinal,
    TFinal: T_AMB + uPrev,
    waveform,
    envelope,
  };
}

// BetterSPICE Opamp helper equations (crates/bs-engine/src/devices/ics.rs)
function softplus(x) {
  if (x > 30) return x;
  if (x < -30) return Math.exp(x);
  return Math.log1p(Math.exp(x));
}
function smax(a, b, w) {
  const d = a - b;
  return 0.5 * (a + b + Math.sqrt(d * d + w * w));
}
function smin(a, b, w) {
  const d = a - b;
  return 0.5 * (a + b - Math.sqrt(d * d + w * w));
}
function sclamp(x, lo, hi, w) {
  const ww = Math.min(w, 0.25 * Math.max(0.01, hi - lo));
  return smin(smax(x, lo, ww), hi, ww);
}

// 2B. Op-amp Rf=33 ohm + Lamp AGC Amplifier (5-unknown MNA + Newton + Trapezoidal)
export function solveBulbOpampAgc(lamp, vinAmp = 2.0, freq = 1000, rFeedback = 33.0, tStop = 0.35, dt = 2.5e-5) {
  const gain = 200000;
  const gbw = 5000000;
  const slew = 20000000;
  const rout = 0.2;
  const vpos = 15.0;
  const vneg = -15.0;
  const cpole = gain / (2 * Math.PI * gbw);
  const ilim = Math.max(slew * cpole, 1.05 * 15.0);
  const gRf = 1.0 / rFeedback;
  const gOut = 1.0 / rout;
  const gTrapTh = (2.0 * lamp.cth) / dt;
  const gTrapC = (2.0 * cpole) / dt;

  // Unknowns: x[0]=Vout, x[1]=Vfb, x[2]=Vpole, x[3]=u (T - T_AMB)
  let x = new Float64Array(4);
  let vpolePrev = 0.0, icpPrev = 0.0;
  let uPrev = 0.0, cqThPrev = 0.0;

  const steps = Math.round(tStop / dt);
  const omega = 2 * Math.PI * freq;
  const waveStart = tStop - 0.003;
  const waveform = [];
  let vinPk = 0, voutPk = 0;

  for (let k = 1; k <= steps; k++) {
    const t = k * dt;
    const vin = vinAmp * Math.sin(omega * t);
    const x0 = new Float64Array(x);

    for (let it = 0; it < 20; it++) {
      const vo = x[0], vfb = x[1], vp = x[2], u = x[3];
      const Tk = Math.min(4000, Math.max(T_AMB * 0.5, T_AMB + u));
      const { r, dRdT } = lampR(lamp, Tk);
      const gL = 1.0 / r;
      const dgL = -dRdT / (r * r);

      const vd = vin - vfb;
      const arg = (gain * vd) / ilim;
      const th = Math.tanh(arg);
      const drv = ilim * th;
      const ddrv_dvfb = -gain * (1 - th * th);

      const s = 0.01;
      const gcl = ilim / s;
      const over = s * softplus((vp - (vpos + 0.2)) / s) - s * softplus(((vneg - 0.2) - vp) / s);
      const dover_dvp = 1 / (1 + Math.exp(-(vp - (vpos + 0.2)) / s)) + 1 / (1 + Math.exp(-((vneg - 0.2) - vp) / s));
      const vt = sclamp(vp, vneg, vpos, 1e-3);
      const dvt_dvp = (sclamp(vp + 1e-5, vneg, vpos, 1e-3) - sclamp(vp - 1e-5, vneg, vpos, 1e-3)) / 2e-5;

      const icp = gTrapC * (vp - vpolePrev) - icpPrev;
      const loss = lamp.kRad * (Math.pow(Tk, 4) - Math.pow(T_AMB, 4));
      const dLoss = 4 * lamp.kRad * Math.pow(Tk, 3);
      const cthQ = gTrapTh * (u - uPrev) - cqThPrev;

      // Residuals F(x) = 0
      const F = new Float64Array(4);
      F[0] = gOut * (vo - vt) + gRf * (vo - vfb);
      F[1] = gRf * (vfb - vo) + gL * vfb;
      F[2] = vp - drv + gcl * over + icp;
      F[3] = cthQ + loss - vfb * vfb * gL;

      const J = new Float64Array(16);
      // Row 0
      J[0] = gOut + gRf; J[1] = -gRf; J[2] = -gOut * dvt_dvp;
      // Row 1
      J[4] = -gRf; J[5] = gRf + gL; J[7] = vfb * dgL;
      // Row 2
      J[9] = -ddrv_dvfb; J[10] = 1 + gcl * dover_dvp + gTrapC;
      // Row 3
      J[13] = -2 * vfb * gL; J[15] = gTrapTh + dLoss - vfb * vfb * dgL;

      const negF = new Float64Array([-F[0], -F[1], -F[2], -F[3]]);
      const dx = solveDenseLinear(4, J, negF);
      // Clamp u step
      if (dx[3] > 300) dx[3] = 300;
      if (dx[3] < -300) dx[3] = -300;
      for (let i = 0; i < 4; i++) x[i] += dx[i];
      if (Math.abs(dx[0]) < 1e-7 && Math.abs(dx[1]) < 1e-7 && Math.abs(dx[3]) < 1e-4) break;
    }

    icpPrev = gTrapC * (x[2] - vpolePrev) - icpPrev;
    vpolePrev = x[2];
    cqThPrev = gTrapTh * (x[3] - uPrev) - cqThPrev;
    uPrev = x[3];

    if (t >= waveStart) {
      const Tk = Math.min(4000, Math.max(T_AMB * 0.5, T_AMB + x[3]));
      const r = lampR(lamp, Tk).r;
      waveform.push({ t, vin, vout: x[0], vfb: x[1], r, T: Tk });
      if (Math.abs(vin) > vinPk) vinPk = Math.abs(vin);
      if (Math.abs(x[0]) > voutPk) voutPk = Math.abs(x[0]);
    }
    if (!Number.isFinite(x[0])) {
      x = x0;
      break;
    }
  }
  const rFinal = lampR(lamp, T_AMB + uPrev).r;
  return {
    vinPk: vinPk || vinAmp,
    voutPk,
    gain: voutPk / Math.max(1e-9, vinPk),
    rFinal,
    TFinal: T_AMB + uPrev,
    waveform,
  };
}

// Compute exact interpolated single/multi-cycle DFT and THD
export function computeSineMetrics(tArr, vArr, tStart) {
  const pairs = [];
  for (let i = 0; i < tArr.length; i++) {
    if (tArr[i] >= tStart) pairs.push([tArr[i], vArr[i]]);
  }
  const zc = [];
  for (let i = 1; i < pairs.length; i++) {
    if (pairs[i - 1][1] < 0 && pairs[i][1] >= 0) {
      const frac = -pairs[i - 1][1] / (pairs[i][1] - pairs[i - 1][1]);
      zc.push(pairs[i - 1][0] + frac * (pairs[i][0] - pairs[i - 1][0]));
    }
  }
  if (zc.length < 3) {
    let mn = Infinity, mx = -Infinity;
    for (const p of pairs) {
      if (p[1] < mn) mn = p[1];
      if (p[1] > mx) mx = p[1];
    }
    return { freq: 0, vpk: Math.max(Math.abs(mn), Math.abs(mx)), thdPct: 0, hDb: [], fundV: 0 };
  }
  const nCyc = zc.length - 1;
  const t0 = zc[0], t1 = zc[zc.length - 1];
  const freq = nCyc / (t1 - t0);
  const N = 1024;
  const samples = new Float64Array(N);
  let j = 0;
  let vpk = 0;
  for (let k = 0; k < N; k++) {
    const tk = t0 + ((t1 - t0) * k) / N;
    while (j + 1 < pairs.length && pairs[j + 1][0] < tk) j++;
    let v;
    if (j + 1 >= pairs.length) v = pairs[pairs.length - 1][1];
    else {
      const dt = pairs[j + 1][0] - pairs[j][0];
      const a = dt > 0 ? (tk - pairs[j][0]) / dt : 0;
      v = pairs[j][1] + a * (pairs[j + 1][1] - pairs[j][1]);
    }
    samples[k] = v;
    if (Math.abs(v) > vpk) vpk = Math.abs(v);
  }
  const mags = [];
  for (let h = 1; h <= 9; h++) {
    const bk = h * nCyc;
    let re = 0, im = 0;
    const step = (2 * Math.PI * bk) / N;
    for (let n = 0; n < N; n++) {
      re += samples[n] * Math.cos(step * n);
      im -= samples[n] * Math.sin(step * n);
    }
    mags.push((2 * Math.hypot(re, im)) / N);
  }
  const fund = Math.max(1e-12, mags[0]);
  let sumSq = 0;
  for (let i = 1; i < mags.length; i++) sumSq += mags[i] * mags[i];
  const thdPct = (100 * Math.sqrt(sumSq)) / fund;
  const hDb = mags.slice(0, 7).map((m) => 20 * Math.log10(Math.max(1e-12, m) / fund));
  return { freq, vpk, fundV: mags[0], thdPct, hDb };
}

// 3. Three-Way Wien-Bridge Oscillator MNA + Newton + Trapezoidal Solver
// Modes: 'unreg' (RF=25k, RG=10k), 'diode' (BetterSPICE official wien-bridge.bsc), 'bulb' (HP 200A RF+Lamp)
export function solveWienBridge(mode = "bulb", opts = {}) {
  const R1 = opts.rWien || 10000;
  const C1 = opts.cWien || 1.6e-8;
  const R2 = R1, C2 = C1;
  const g1 = 1 / R1, g2 = 1 / R2;

  const tauBulb = opts.tau || 0.01;
  const rFeedback = opts.rFeedback || 68.0;
  const vRated = opts.vRated || 5.0;
  const pRated = opts.pRated || 0.357143;
  const lamp = createLampParams(vRated, pRated, tauBulb);

  const rfUnreg = opts.rfUnreg || 25000;
  const rgUnreg = 10000;
  const rf1Diode = opts.rf1Diode || 15000;
  const rf2Diode = 10000;
  const rgDiode = 10000;

  const gain = 200000;
  const gbw = 3000000;
  const slew = 13000000;
  const rail = 1.5;
  const vpos = 12.0, vneg = -12.0;
  const hi = vpos - rail, lo = vneg + rail;
  const rout = mode === "bulb" ? 20.0 : 100.0;
  const gOut = 1 / rout;
  const cpole = gain / (2 * Math.PI * gbw);
  const ilim = Math.max(slew * cpole, 1.05 * 12.0);
  const wClamp = Math.min(0.25 * (hi - lo), Math.max(1e-3, 0.5 * rail));

  // Diode 1N4148 parameters from BetterSPICE examples/oscillators/wien-bridge.bsc
  const dIs = 2.52e-9, dN = 1.752, dVt = 0.025856 * dN, dCj0 = 4e-12;

  const dt = opts.dt || (mode === "bulb" ? 1e-5 : 4e-6);
  const tStop = opts.tStop || (mode === "bulb" ? Math.min(1.6, Math.max(0.45, tauBulb * 38)) : 0.06);
  const steps = Math.round(tStop / dt);

  // State layout:
  // 0: VINP, 1: VMID (between C1 & R1), 2: VOUT, 3: VINN, 4: VPOLE, 5: (diode VDMID | bulb u=T-Ta)
  const N = mode === "unreg" ? 5 : 6;
  const x = new Float64Array(N);
  // BetterSPICE ic = 0.5V on C1: C1 is from VINP to VMID
  x[1] = 0.5;
  x[0] = 0.0;

  // Integration states (trapezoidal): q_now = c_val * v, q_prev, cq_prev
  let qC1Prev = C1 * (x[0] - x[1]), cqC1Prev = 0;
  let qC2Prev = C2 * x[0], cqC2Prev = 0;
  let qCpPrev = cpole * x[4], cqCpPrev = 0;
  let qCdPrev = 0, cqCdPrev = 0;
  let uPrev = 0, cqThPrev = 0;

  const gC1 = (2 * C1) / dt;
  const gC2 = (2 * C2) / dt;
  const gCp = (2 * cpole) / dt;
  const gCd = (2 * 2 * dCj0) / dt;
  const gTh = (2 * lamp.cth) / dt;

  const tArr = [];
  const voutArr = [];
  const vinpArr = [];
  const rBulbArr = [];
  const envArr = [];
  const envStride = Math.max(1, Math.floor(steps / 220));

  let maxNewtonIters = 0;
  let lastSnapshot = null;
  let bMin = Infinity, bMax = -Infinity;

  for (let k = 1; k <= steps; k++) {
    const t = k * dt;
    let iters = 0;
    for (let it = 0; it < 25; it++) {
      iters = it + 1;
      const J = new Float64Array(N * N);
      const F = new Float64Array(N);

      const vinp = x[0], vmid = x[1], vout = x[2], vinn = x[3], vpole = x[4];

      // C1 (VINP <-> VMID): i = gC1*(vinp - vmid) - (gC1*(qC1Prev/C1) + cqC1Prev)
      const iC1 = gC1 * (vinp - vmid) - ((2 / dt) * qC1Prev + cqC1Prev);
      F[0] += iC1; F[1] -= iC1;
      J[0 * N + 0] += gC1; J[0 * N + 1] -= gC1;
      J[1 * N + 0] -= gC1; J[1 * N + 1] += gC1;

      // R1 (VMID <-> VOUT)
      const iR1 = g1 * (vmid - vout);
      F[1] += iR1; F[2] -= iR1;
      J[1 * N + 1] += g1; J[1 * N + 2] -= g1;
      J[2 * N + 1] -= g1; J[2 * N + 2] += g1;

      // R2 // C2 (VINP <-> GND)
      const iR2 = g2 * vinp;
      const iC2 = gC2 * vinp - ((2 / dt) * qC2Prev + cqC2Prev);
      F[0] += iR2 + iC2;
      J[0 * N + 0] += g2 + gC2;

      // Opamp
      const vd = vinp - vinn;
      const th = Math.tanh((gain * vd) / ilim);
      const drv = ilim * th;
      const ddrv = gain * (1 - th * th);
      const s = 0.01;
      const gcl = ilim / s;
      const over = s * softplus((vpole - (hi + 0.2)) / s) - s * softplus(((lo - 0.2) - vpole) / s);
      const dover = 1 / (1 + Math.exp(-(vpole - (hi + 0.2)) / s)) + 1 / (1 + Math.exp(-((lo - 0.2) - vpole) / s));
      const icp = gCp * vpole - ((2 / dt) * qCpPrev + cqCpPrev);
      F[4] += vpole - drv + gcl * over + icp;
      J[4 * N + 0] -= ddrv;
      J[4 * N + 3] += ddrv;
      J[4 * N + 4] += 1 + gcl * dover + gCp;

      const vt = sclamp(vpole, lo, hi, wClamp);
      const dvt = (sclamp(vpole + 1e-5, lo, hi, wClamp) - sclamp(vpole - 1e-5, lo, hi, wClamp)) / 2e-5;
      const iOutPin = gOut * (vout - vt);
      F[2] += iOutPin;
      J[2 * N + 2] += gOut;
      J[2 * N + 4] -= gOut * dvt;

      if (mode === "unreg") {
        const gRf = 1 / rfUnreg, gRg = 1 / rgUnreg;
        F[2] += gRf * (vout - vinn);
        J[2 * N + 2] += gRf; J[2 * N + 3] -= gRf;
        F[3] += gRf * (vinn - vout) + gRg * vinn;
        J[3 * N + 2] -= gRf; J[3 * N + 3] += gRf + gRg;
      } else if (mode === "diode") {
        const vdmid = x[5];
        const gRf1 = 1 / rf1Diode, gRf2 = 1 / rf2Diode, gRg = 1 / rgDiode;
        // RG (VINN -> GND), RF1 (VINN -> VDMID)
        F[3] += gRg * vinn + gRf1 * (vinn - vdmid);
        J[3 * N + 3] += gRg + gRf1; J[3 * N + 5] -= gRf1;
        // RF2 (VDMID -> VOUT)
        F[5] += gRf1 * (vdmid - vinn) + gRf2 * (vdmid - vout);
        J[5 * N + 3] -= gRf1; J[5 * N + 5] += gRf1 + gRf2; J[5 * N + 2] -= gRf2;
        F[2] += gRf2 * (vout - vdmid);
        J[2 * N + 5] -= gRf2; J[2 * N + 2] += gRf2;
        // Antiparallel D1/D2 across (VDMID, VOUT): v_d = vdmid - vout
        const vDrop = vdmid - vout;
        const vLim = Math.max(-5.0, Math.min(0.85, vDrop));
        const vLimN = Math.max(-5.0, Math.min(0.85, -vDrop));
        const e1 = Math.exp(vLim / dVt), e2 = Math.exp(vLimN / dVt);
        const iD = dIs * (e1 - 1) - dIs * (e2 - 1);
        const gD = (dIs / dVt) * (e1 + e2);
        const iCd = gCd * vDrop - ((2 / dt) * qCdPrev + cqCdPrev);
        F[5] += iD + iCd; F[2] -= iD + iCd;
        J[5 * N + 5] += gD + gCd; J[5 * N + 2] -= gD + gCd;
        J[2 * N + 5] -= gD + gCd; J[2 * N + 2] += gD + gCd;
      } else {
        // bulb mode: RF (VOUT <-> VINN), Lamp (VINN <-> GND), u = x[5]
        const u = x[5];
        const Tk = Math.min(4000, Math.max(T_AMB * 0.5, T_AMB + u));
        const { r, dRdT } = lampR(lamp, Tk);
        const gL = 1 / r, dgL = -dRdT / (r * r);
        const gRf = 1 / rFeedback;
        F[2] += gRf * (vout - vinn);
        J[2 * N + 2] += gRf; J[2 * N + 3] -= gRf;
        F[3] += gRf * (vinn - vout) + gL * vinn;
        J[3 * N + 2] -= gRf; J[3 * N + 3] += gRf + gL; J[3 * N + 5] += vinn * dgL;
        const loss = lamp.kRad * (Math.pow(Tk, 4) - Math.pow(T_AMB, 4));
        const dLoss = 4 * lamp.kRad * Math.pow(Tk, 3);
        const cqTh = gTh * u - ((2 / dt) * lamp.cth * uPrev + cqThPrev);
        F[5] += cqTh + loss - vinn * vinn * gL;
        J[5 * N + 3] -= 2 * vinn * gL;
        J[5 * N + 5] += gTh + dLoss - vinn * vinn * dgL;
      }

      if (k === steps && it === 0) {
        lastSnapshot = {
          N,
          labels:
            mode === "unreg"
              ? ["V(IN+)", "V(MID)", "V(OUT)", "V(IN-)", "V(POLE)"]
              : mode === "diode"
                ? ["V(IN+)", "V(MID)", "V(OUT)", "V(IN-)", "V(POLE)", "V(DMID)"]
                : ["V(IN+)", "V(MID)", "V(OUT)", "V(IN-)", "V(POLE)", "ΔT_lamp"],
          J: Array.from(J),
          F: Array.from(F),
          x: Array.from(x),
        };
      }

      const negF = new Float64Array(N);
      for (let i = 0; i < N; i++) negF[i] = -F[i];
      const dx = solveDenseLinear(N, J, negF);
      if (mode === "bulb") {
        if (dx[5] > 300) dx[5] = 300;
        if (dx[5] < -300) dx[5] = -300;
      } else if (mode === "diode") {
        // gentle damping for diode exponential steps
        const dv = Math.abs(dx[5] - dx[2]);
        if (dv > 0.25) {
          const sc = 0.25 / dv;
          for (let i = 0; i < N; i++) dx[i] *= sc;
        }
      }
      let maxD = 0;
      for (let i = 0; i < N; i++) {
        x[i] += dx[i];
        if (Math.abs(dx[i]) > maxD) maxD = Math.abs(dx[i]);
      }
      if (maxD < 1e-6) break;
    }
    if (iters > maxNewtonIters) maxNewtonIters = iters;

    const qC1 = C1 * (x[0] - x[1]);
    cqC1Prev = (2 / dt) * (qC1 - qC1Prev) - cqC1Prev;
    qC1Prev = qC1;

    const qC2 = C2 * x[0];
    cqC2Prev = (2 / dt) * (qC2 - qC2Prev) - cqC2Prev;
    qC2Prev = qC2;

    const qCp = cpole * x[4];
    cqCpPrev = (2 / dt) * (qCp - qCpPrev) - cqCpPrev;
    qCpPrev = qCp;

    if (mode === "diode") {
      const qCd = 2 * dCj0 * (x[5] - x[2]);
      cqCdPrev = (2 / dt) * (qCd - qCdPrev) - cqCdPrev;
      qCdPrev = qCd;
    } else if (mode === "bulb") {
      cqThPrev = (2 / dt) * lamp.cth * (x[5] - uPrev) - cqThPrev;
      uPrev = x[5];
    }

    const rNow = mode === "bulb" ? lampR(lamp, T_AMB + x[5]).r : 0;
    tArr.push(t);
    voutArr.push(x[2]);
    vinpArr.push(x[0]);
    if (mode === "bulb") rBulbArr.push(rNow);
    if (x[2] < bMin) bMin = x[2];
    if (x[2] > bMax) bMax = x[2];

    if (k % envStride === 0 || k === steps) {
      envArr.push({
        t,
        vout: x[2],
        vMin: Number.isFinite(bMin) ? bMin : x[2],
        vMax: Number.isFinite(bMax) ? bMax : x[2],
        rBulb: rNow,
        T: mode === "bulb" ? T_AMB + x[5] : T_AMB,
      });
      bMin = Infinity;
      bMax = -Infinity;
    }
  }

  const winStart = tStop - 0.012;
  const metrics = computeSineMetrics(tArr, voutArr, winStart);
  const ssWave = [];
  let rSum = 0, rCnt = 0, rMin = Infinity, rMax = -Infinity;
  for (let i = 0; i < tArr.length; i++) {
    if (tArr[i] >= tStop - 0.005) {
      ssWave.push({ t: tArr[i], vout: voutArr[i], vinp: vinpArr[i], rBulb: rBulbArr[i] || 0 });
    }
    if (mode === "bulb" && tArr[i] >= winStart) {
      const rb = rBulbArr[i];
      rSum += rb; rCnt++;
      if (rb < rMin) rMin = rb;
      if (rb > rMax) rMax = rb;
    }
  }
  const rMean = rCnt ? rSum / rCnt : 0;
  const rRipplePct = rMean ? (100 * (rMax - rMin)) / rMean : 0;

  return {
    mode,
    steps,
    tStop,
    dt,
    maxNewtonIters,
    metrics,
    rMean,
    rRipplePct,
    TFinal: mode === "bulb" ? T_AMB + uPrev : T_AMB,
    loopGain: mode === "bulb" ? 1 + rFeedback / Math.max(1e-6, rMean) : mode === "diode" ? 3.0 : 3.5,
    waveform: ssWave,
    envelope: envArr,
    lastSnapshot,
  };
}

// 4. Advent of Code 2026 Day 5: Rhythmic Factory (Fancy Microwave BFS)
export function solveAoC2026Day5(buttons = ["9", "*9", "/2", "1->9", "oct", "bksp"], maxPresses = 3) {
  const reached = new Map([[0, []]]);
  let frontier = [0];
  for (let step = 1; step <= maxPresses; step++) {
    const nf = [];
    for (const x of frontier) {
      const path = reached.get(x);
      for (const b of buttons) {
        let y;
        if (b === "oct") {
          y = parseInt(x.toString(8), 10);
        } else if (b === "bksp") {
          y = Math.floor(x / 10);
        } else if (b.startsWith("*")) {
          y = x * Number(b.slice(1));
        } else if (b.startsWith("/")) {
          y = Math.floor(x / Number(b.slice(1)));
        } else if (b.includes("->")) {
          const [a, c] = b.split("->");
          y = Number(String(x).split(a).join(c));
        } else {
          y = x === 0 ? Number(b) : Number(String(x) + b);
        }
        if (Number.isFinite(y) && !reached.has(y)) {
          reached.set(y, [...path, b]);
          nf.push(y);
        }
      }
    }
    frontier = nf;
  }
  const entries = [...reached.entries()].sort((a, b) => a[0] - b[0]).map(([val, path]) => ({ val, path }));
  const sum = entries.reduce((acc, e) => acc + e.val, 0);
  return { count: entries.length, sum, entries };
}
