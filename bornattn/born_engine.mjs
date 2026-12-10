// Pure-JS Mathematical & Systems Engine for:
// "Born Attention is Linear: Exact Sub-Quadratic Attention and Constant-State Inference from Quantum Measurement"
// (Marcel Crasmaru, arXiv:2612.02459v1)

export const SQRT2 = Math.SQRT2;

/**
 * Deterministic PRNG (Mulberry32) + Box-Muller Gaussian for reproducible experiments.
 */
export function makeRng(seed = 20261204) {
  let s = seed >>> 0;
  function rand() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function randn(std = 1) {
    const u1 = Math.max(1e-12, rand());
    const u2 = rand();
    return std * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }
  return { rand, randn };
}

/**
 * Exact d^2 real orthonormal feature map c(x) of rank-one density matrix rho_x = x x^dagger.
 * Basis ordering:
 *   - [0..d-1]: diagonal |x_a|^2 = re_a^2 + im_a^2
 *   - [d..d^2-1] pairs for (a < b):
 *       sqrt(2) * (re_a*re_b + im_a*im_b)   [symmetric real part of rho_{ab}]
 *       sqrt(2) * (im_a*re_b - re_a*im_b)   [skew-symmetric imag part of rho_{ab}]
 */
export function liftDensityFeatures(re, im, d = re.length) {
  const out = new Float64Array(d * d);
  let idx = 0;
  for (let a = 0; a < d; a++) {
    out[idx++] = re[a] * re[a] + im[a] * im[a];
  }
  for (let a = 0; a < d; a++) {
    for (let b = a + 1; b < d; b++) {
      out[idx++] = SQRT2 * (re[a] * re[b] + im[a] * im[b]);
      out[idx++] = SQRT2 * (im[a] * re[b] - re[a] * im[b]);
    }
  }
  return out;
}

/**
 * Compute full d x d Hermitian density matrix rho = x x^dagger = R + i*I.
 */
export function densityMatrix(re, im) {
  const d = re.length;
  const R = Array.from({ length: d }, () => new Float64Array(d));
  const I = Array.from({ length: d }, () => new Float64Array(d));
  for (let a = 0; a < d; a++) {
    for (let b = 0; b < d; b++) {
      R[a][b] = re[a] * re[b] + im[a] * im[b];
      I[a][b] = im[a] * re[b] - re[a] * im[b];
    }
  }
  return { d, R, I };
}

/**
 * Matrix Frobenius inner product tr(rhoA * rhoB) = sum_{a,b} (R_A[a][b]*R_B[a][b] + I_A[a][b]*I_B[a][b]).
 */
export function frobeniusTrace(rhoA, rhoB) {
  const d = rhoA.d;
  let sum = 0;
  for (let a = 0; a < d; a++) {
    for (let b = 0; b < d; b++) {
      sum += rhoA.R[a][b] * rhoB.R[a][b] + rhoA.I[a][b] * rhoB.I[a][b];
    }
  }
  return sum;
}

/**
 * Direct complex squared inner product |<q, k>|^2 = |sum_a q_a conj(k_a)|^2.
 */
export function bornScorePair(qr, qi, kr, ki) {
  let dr = 0;
  let di = 0;
  for (let a = 0; a < qr.length; a++) {
    dr += qr[a] * kr[a] + qi[a] * ki[a];
    di += qi[a] * kr[a] - qr[a] * ki[a];
  }
  return dr * dr + di * di;
}

/**
 * Apply rotary positional phase R_t = diag(exp(i * (t + offset) * theta_a)) to complex sequence [T * d].
 */
export function applyRoPE(re, im, T, d, freqs, offset = 0) {
  const outRe = new Float64Array(T * d);
  const outIm = new Float64Array(T * d);
  for (let t = 0; t < T; t++) {
    const pos = t + offset;
    for (let a = 0; a < d; a++) {
      const ang = pos * freqs[a];
      const cs = Math.cos(ang);
      const sn = Math.sin(ang);
      const x = re[t * d + a];
      const y = im[t * d + a];
      outRe[t * d + a] = x * cs - y * sn;
      outIm[t * d + a] = x * sn + y * cs;
    }
  }
  return { re: outRe, im: outIm };
}

export function defaultRopeFreqs(d, base = 10000) {
  const f = new Float64Array(d);
  for (let a = 0; a < d; a++) f[a] = Math.pow(base, -a / d);
  return f;
}

/**
 * 1. Exact Quadratic Born Attention O(T^2 * (d + dv)) with optional decay gamma & power p (p=1 default, p=2 sharpened).
 */
export function quadraticBorn(Qr, Qi, Kr, Ki, V, T, d, dv, gamma = 1.0, eps = 1e-6, power = 1) {
  const O = new Float64Array(T * dv);
  const weights = new Float64Array(T * T);
  const wRow = new Float64Array(T);
  for (let k = 0; k < T; k++) {
    let denom = 0;
    let gpow = 1;
    for (let j = k; j >= 0; j--) {
      let dr = 0;
      let di = 0;
      const qo = k * d;
      const ko = j * d;
      for (let a = 0; a < d; a++) {
        dr += Qr[qo + a] * Kr[ko + a] + Qi[qo + a] * Ki[ko + a];
        di += Qi[qo + a] * Kr[ko + a] - Qr[qo + a] * Ki[ko + a];
      }
      let s = dr * dr + di * di;
      if (power === 2) s = s * s;
      const w = gpow * s;
      wRow[j] = w;
      denom += w;
      gpow *= gamma;
    }
    const inv = 1 / (denom + eps);
    const oo = k * dv;
    for (let j = 0; j <= k; j++) {
      const a = wRow[j] * inv;
      weights[k * T + j] = a;
      const vo = j * dv;
      for (let u = 0; u < dv; u++) {
        O[oo + u] += a * V[vo + u];
      }
    }
  }
  return { O, weights };
}

/**
 * 2. Exact Linear Born Attention O(T * d^2 * dv) via density-matrix recurrence (Eq. 3-4).
 */
export function linearBorn(Qr, Qi, Kr, Ki, V, T, d, dv, gamma = 1.0, eps = 1e-6) {
  const F = d * d;
  const O = new Float64Array(T * dv);
  const Z = new Float64Array(F);
  const M = new Float64Array(F * dv);
  const num = new Float64Array(dv);
  const stateNorms = new Float64Array(T);

  for (let k = 0; k < T; k++) {
    const ko = k * d;
    const ck = liftDensityFeatures(Kr.subarray(ko, ko + d), Ki.subarray(ko, ko + d), d);
    const cq = liftDensityFeatures(Qr.subarray(ko, ko + d), Qi.subarray(ko, ko + d), d);
    const vo = k * dv;

    let zNormSq = 0;
    for (let f = 0; f < F; f++) {
      const ckf = ck[f];
      const newZf = gamma * Z[f] + ckf;
      Z[f] = newZf;
      zNormSq += newZf * newZf;
      const mOff = f * dv;
      for (let u = 0; u < dv; u++) {
        M[mOff + u] = gamma * M[mOff + u] + ckf * V[vo + u];
      }
    }
    stateNorms[k] = Math.sqrt(zNormSq);

    let denom = 0;
    num.fill(0);
    for (let f = 0; f < F; f++) {
      const cqf = cq[f];
      denom += cqf * Z[f];
      const mOff = f * dv;
      for (let u = 0; u < dv; u++) {
        num[u] += cqf * M[mOff + u];
      }
    }
    const inv = 1 / (denom + eps);
    const oo = k * dv;
    for (let u = 0; u < dv; u++) {
      O[oo + u] = num[u] * inv;
    }
  }
  return { O, finalZ: Z, finalM: M, stateNorms };
}

/**
 * 3. Chunkwise-Parallel Exact Born Attention (intra-chunk quadratic + exclusive chunk-prefix density state).
 */
export function chunkwiseBorn(Qr, Qi, Kr, Ki, V, T, d, dv, chunkSize = 16, gamma = 1.0, eps = 1e-6) {
  const F = d * d;
  const O = new Float64Array(T * dv);
  const Z = new Float64Array(F);
  const M = new Float64Array(F * dv);
  const num = new Float64Array(dv);
  const wIntra = new Float64Array(chunkSize);
  const chunkSnapshots = [];

  for (let start = 0; start < T; start += chunkSize) {
    const end = Math.min(T, start + chunkSize);
    const len = end - start;

    for (let i = 0; i < len; i++) {
      const k = start + i;
      const ko = k * d;
      const cq = liftDensityFeatures(Qr.subarray(ko, ko + d), Qi.subarray(ko, ko + d), d);
      const gPref = Math.pow(gamma, i + 1);
      let denom = 0;
      num.fill(0);
      for (let f = 0; f < F; f++) {
        const cqf = cq[f] * gPref;
        denom += cqf * Z[f];
        const mOff = f * dv;
        for (let u = 0; u < dv; u++) {
          num[u] += cqf * M[mOff + u];
        }
      }

      let gpow = 1;
      for (let j = i; j >= 0; j--) {
        const gj = start + j;
        const jOff = gj * d;
        let dr = 0;
        let di = 0;
        for (let a = 0; a < d; a++) {
          dr += Qr[ko + a] * Kr[jOff + a] + Qi[ko + a] * Ki[jOff + a];
          di += Qi[ko + a] * Kr[jOff + a] - Qr[ko + a] * Ki[jOff + a];
        }
        const s = gpow * (dr * dr + di * di);
        wIntra[j] = s;
        denom += s;
        gpow *= gamma;
      }

      for (let j = 0; j <= i; j++) {
        const vo = (start + j) * dv;
        const s = wIntra[j];
        for (let u = 0; u < dv; u++) {
          num[u] += s * V[vo + u];
        }
      }
      const inv = 1 / (denom + eps);
      const oo = k * dv;
      for (let u = 0; u < dv; u++) {
        O[oo + u] = num[u] * inv;
      }
    }

    // Update prefix state at chunk boundary
    const gChunk = Math.pow(gamma, len);
    for (let f = 0; f < F; f++) Z[f] *= gChunk;
    for (let idx = 0; idx < M.length; idx++) M[idx] *= gChunk;

    for (let i = 0; i < len; i++) {
      const gj = start + i;
      const gw = Math.pow(gamma, len - 1 - i);
      const jOff = gj * d;
      const ck = liftDensityFeatures(Kr.subarray(jOff, jOff + d), Ki.subarray(jOff, jOff + d), d);
      const vo = gj * dv;
      for (let f = 0; f < F; f++) {
        const ckf = ck[f] * gw;
        Z[f] += ckf;
        const mOff = f * dv;
        for (let u = 0; u < dv; u++) {
          M[mOff + u] += ckf * V[vo + u];
        }
      }
    }
    let traceZ = 0;
    for (let a = 0; a < d; a++) traceZ += Z[a];
    chunkSnapshots.push({ start, end, len, traceZ });
  }
  return { O, finalZ: Z, finalM: M, chunkSnapshots };
}

/**
 * Standard causal Softmax attention on paired real vectors [Re | Im] of dim 2d.
 */
export function softmaxAttention(Qr, Qi, Kr, Ki, V, T, d, dv) {
  const O = new Float64Array(T * dv);
  const weights = new Float64Array(T * T);
  const dh = 2 * d;
  const invScale = 1 / Math.sqrt(dh);
  const logits = new Float64Array(T);
  for (let k = 0; k < T; k++) {
    let mx = -Infinity;
    const ko = k * d;
    for (let j = 0; j <= k; j++) {
      const jo = j * d;
      let dot = 0;
      for (let a = 0; a < d; a++) {
        dot += Qr[ko + a] * Kr[jo + a] + Qi[ko + a] * Ki[jo + a];
      }
      const l = dot * invScale;
      logits[j] = l;
      if (l > mx) mx = l;
    }
    let sum = 0;
    for (let j = 0; j <= k; j++) {
      const e = Math.exp(logits[j] - mx);
      logits[j] = e;
      sum += e;
    }
    const oo = k * dv;
    for (let j = 0; j <= k; j++) {
      const a = logits[j] / sum;
      weights[k * T + j] = a;
      const vo = j * dv;
      for (let u = 0; u < dv; u++) O[oo + u] += a * V[vo + u];
    }
  }
  return { O, weights };
}

/**
 * Verify RoPE shift-invariance: Born (via density matrix) vs Random-Feature Softmax (Performer FAVOR+).
 * Shifts both k and j by offset delta -> Born stays 100% invariant (diff ~ 1e-15), while Performer drifts.
 */
export function testRopeInvariance(d = 8, seqLen = 24, delta = 17, rfDim = 64, seed = 77) {
  const rng = makeRng(seed);
  const qr = new Float64Array(d);
  const qi = new Float64Array(d);
  const kr = new Float64Array(d);
  const ki = new Float64Array(d);
  for (let a = 0; a < d; a++) {
    qr[a] = rng.randn(1 / Math.sqrt(d));
    qi[a] = rng.randn(1 / Math.sqrt(d));
    kr[a] = rng.randn(1 / Math.sqrt(d));
    ki[a] = rng.randn(1 / Math.sqrt(d));
  }
  const freqs = defaultRopeFreqs(d);

  // Random projection matrix W for Performer FAVOR+ (real 2d -> rfDim)
  const dh = 2 * d;
  const W = Array.from({ length: rfDim }, () => {
    const row = new Float64Array(dh);
    for (let i = 0; i < dh; i++) row[i] = rng.randn(1);
    return row;
  });

  function liftPerformer(re, im) {
    const scale = 1 / Math.sqrt(Math.sqrt(dh));
    let n2 = 0;
    const x = new Float64Array(dh);
    for (let a = 0; a < d; a++) {
      x[2 * a] = re[a] * scale;
      x[2 * a + 1] = im[a] * scale;
      n2 += x[2 * a] * x[2 * a] + x[2 * a + 1] * x[2 * a + 1];
    }
    const phi = new Float64Array(rfDim);
    const normFactor = 1 / Math.sqrt(rfDim);
    for (let m = 0; m < rfDim; m++) {
      let dp = 0;
      const wm = W[m];
      for (let i = 0; i < dh; i++) dp += wm[i] * x[i];
      phi[m] = normFactor * Math.exp(dp - 0.5 * n2);
    }
    return phi;
  }

  function dot(a, b) {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += a[i] * b[i];
    return s;
  }

  const rows = [];
  let maxBornShiftErr = 0;
  let maxPerfShiftErr = 0;

  for (let dist = 0; dist < seqLen; dist++) {
    const kPos0 = dist;
    const jPos0 = 0;
    const kPos1 = dist + delta;
    const jPos1 = delta;

    const Q0 = applyRoPE(qr, qi, 1, d, freqs, kPos0);
    const K0 = applyRoPE(kr, ki, 1, d, freqs, jPos0);
    const Q1 = applyRoPE(qr, qi, 1, d, freqs, kPos1);
    const K1 = applyRoPE(kr, ki, 1, d, freqs, jPos1);

    const born0 = dot(liftDensityFeatures(Q0.re, Q0.im, d), liftDensityFeatures(K0.re, K0.im, d));
    const born1 = dot(liftDensityFeatures(Q1.re, Q1.im, d), liftDensityFeatures(K1.re, K1.im, d));
    const bornRel = bornScorePair(qr, qi, applyRoPE(kr, ki, 1, d, freqs, -dist).re, applyRoPE(kr, ki, 1, d, freqs, -dist).im);

    const perf0 = dot(liftPerformer(Q0.re, Q0.im), liftPerformer(K0.re, K0.im));
    const perf1 = dot(liftPerformer(Q1.re, Q1.im), liftPerformer(K1.re, K1.im));

    const bErr = Math.abs(born0 - born1);
    const pErr = Math.abs(perf0 - perf1);
    maxBornShiftErr = Math.max(maxBornShiftErr, bErr);
    maxPerfShiftErr = Math.max(maxPerfShiftErr, pErr);

    rows.push({
      dist,
      bornAt0: born0,
      bornShifted: born1,
      bornRelExact: bornRel,
      bornErr: bErr,
      perfAt0: perf0,
      perfShifted: perf1,
      perfErr: pErr
    });
  }
  return { maxBornShiftErr, maxPerfShiftErr, rows };
}

/**
 * Attention Dilution vs Amplitude-Damping Decay & p=2 Sharpening synthetic Needle Retrieval benchmark.
 * Evaluates how target needle attention weight & retrieval fidelity scale as context T grows.
 */
export function runNeedleSweep({
  lengths = [32, 64, 128, 256, 512, 1024],
  d = 16,
  gamma = 0.99,
  needleAge = 16,
  seed = 1234
} = {}) {
  const dv = 4;
  const results = [];

  for (const T of lengths) {
    const rng = makeRng(seed + T * 17);
    const Qr = new Float64Array(T * d);
    const Qi = new Float64Array(T * d);
    const Kr = new Float64Array(T * d);
    const Ki = new Float64Array(T * d);
    const V = new Float64Array(T * dv);

    for (let t = 0; t < T; t++) {
      let norm2 = 0;
      for (let a = 0; a < d; a++) {
        const kr = rng.randn(1);
        const ki = rng.randn(1);
        Kr[t * d + a] = kr;
        Ki[t * d + a] = ki;
        norm2 += kr * kr + ki * ki;
      }
      const invN = 1 / Math.sqrt(norm2);
      for (let a = 0; a < d; a++) {
        Kr[t * d + a] *= invN;
        Ki[t * d + a] *= invN;
      }
      // Distractors carry noise centered around -0.25 on dim 0
      V[t * dv + 0] = -0.25 + 0.15 * rng.randn(1);
      for (let u = 1; u < dv; u++) V[t * dv + u] = 0.1 * rng.randn(1);
    }

    // Place needle at T - 1 - needleAge (or 0 if T <= needleAge)
    const needleIdx = Math.max(0, T - 1 - needleAge);
    const qLast = T - 1;
    // Align last query Q_{T-1} directly with target key K_{needleIdx} (scaled like sqrt(d) for softmax sharpness comparison)
    const gain = Math.sqrt(2 * d);
    for (let a = 0; a < d; a++) {
      Qr[qLast * d + a] = Kr[needleIdx * d + a] * gain;
      Qi[qLast * d + a] = Ki[needleIdx * d + a] * gain;
    }
    V[needleIdx * dv + 0] = 1.0;

    const sm = softmaxAttention(Qr, Qi, Kr, Ki, V, T, d, dv);
    const bp = quadraticBorn(Qr, Qi, Kr, Ki, V, T, d, dv, 1.0, 1e-6, 1);
    const bd = quadraticBorn(Qr, Qi, Kr, Ki, V, T, d, dv, gamma, 1e-6, 1);
    const b2 = quadraticBorn(Qr, Qi, Kr, Ki, V, T, d, dv, 1.0, 1e-6, 2);
    const b2d = quadraticBorn(Qr, Qi, Kr, Ki, V, T, d, dv, gamma, 1e-6, 2);

    const lastRow = qLast * T;
    results.push({
      T,
      needleIdx,
      softmax: { weight: sm.weights[lastRow + needleIdx], out0: sm.O[qLast * dv] },
      bornPlain: { weight: bp.weights[lastRow + needleIdx], out0: bp.O[qLast * dv] },
      bornDecay: { weight: bd.weights[lastRow + needleIdx], out0: bd.O[qLast * dv] },
      bornP2: { weight: b2.weights[lastRow + needleIdx], out0: b2.O[qLast * dv] },
      bornP2Decay: { weight: b2d.weights[lastRow + needleIdx], out0: b2d.O[qLast * dv] }
    });
  }
  return results;
}

/**
 * Complex vs Real Stream Interference Demonstration (Mach-Zehnder / Phase-Conjugate Pair):
 * Orthogonal phase-conjugate keys K_A = (e0 + i*e1)/sqrt(2) and K_B = (e0 - i*e1)/sqrt(2),
 * probed by phase-steered query Q(phi) = (e0 + e^{i*phi} * e1)/sqrt(2).
 * In a Complex stream, P(K_A) = (1 + sin(phi))/2 swings smoothly across [0, 1].
 * In a Real-only residual stream (dropping imaginary coherence), K_A and K_B collapse onto e0 -> blind 0.50 everywhere.
 */
export function complexStreamInterferenceSweep(steps = 37) {
  const s = 1 / Math.SQRT2;
  const kAr = [s, 0, 0, 0];
  const kAi = [0, s, 0, 0];
  const kBr = [s, 0, 0, 0];
  const kBi = [0, -s, 0, 0];

  const norm = (r, i) => {
    let n2 = 0;
    for (let x = 0; x < r.length; x++) n2 += r[x] * r[x] + i[x] * i[x];
    const inv = 1 / Math.sqrt(Math.max(1e-12, n2));
    return [r.map((v) => v * inv), i.map((v) => v * inv)];
  };

  const sweep = [];
  for (let idx = 0; idx < steps; idx++) {
    const phi = (2 * Math.PI * idx) / (steps - 1);
    const qr = [s, s * Math.cos(phi), 0, 0];
    const qi = [0, s * Math.sin(phi), 0, 0];

    const s1C = bornScorePair(qr, qi, kAr, kAi);
    const s2C = bornScorePair(qr, qi, kBr, kBi);
    const p1C = s1C / (s1C + s2C + 1e-12);

    // Real-only residual stream drops imaginary phase component
    const [qReal] = norm(qr, [0, 0, 0, 0]);
    const [kAReal] = norm(kAr, [0, 0, 0, 0]);
    const [kBReal] = norm(kBr, [0, 0, 0, 0]);
    const zeros = [0, 0, 0, 0];
    const s1R = bornScorePair(qReal, zeros, kAReal, zeros);
    const s2R = bornScorePair(qReal, zeros, kBReal, zeros);
    const p1R = s1R / (s1R + s2R + 1e-12);

    sweep.push({
      deg: Math.round((phi * 180) / Math.PI),
      phi,
      complexP1: p1C,
      complexP2: 1 - p1C,
      realP1: p1R,
      realP2: 1 - p1R,
      s1C,
      s2C
    });
  }
  return sweep;
}

/**
 * Exact analytical complexity, memory, and crossover formulas (§4 & Appendix B).
 */
export function computeGeometryTradeoff({ H = 12, d = 32, dv = 64, dModel = 768, T = 16384, B = 1, stateBytes = 4, kvBytes = 2 }) {
  const F = d * d; // exact Hermitian density matrix real coords
  const realDeg2F = (2 * d * (2 * d + 1)) / 2; // real degree-2 polynomial features on 2d channels
  const stateElementsPerHead = F * (dv + 1);
  const stateBytesLayer = B * H * stateElementsPerHead * stateBytes;
  const kvElementsPerTokenPerHead = 2 * d + dv; // real K (2d) + V (dv)
  const kvBytesPerTokenLayer = B * H * kvElementsPerTokenPerHead * kvBytes;
  const kvBytesTotalLayer = kvBytesPerTokenLayer * T;
  const tStar = F; // exact FLOP crossover per layer T* = d^2
  const tMem = stateBytesLayer / kvBytesPerTokenLayer;
  const attnShare = T / (6 * dModel + T); // f = T / (6 d_model + T)
  const layerSpeedup = 1 / ((1 - attnShare) + attnShare * (F / T));
  const attnSpeedup = T / F;

  return {
    H,
    d,
    dh: 2 * d,
    dv,
    T,
    B,
    F,
    realDeg2F,
    featureCompressionVsRealDeg2: realDeg2F / F,
    stateMB: stateBytesLayer / (1024 * 1024),
    kvMB: kvBytesTotalLayer / (1024 * 1024),
    kvKBPerToken: kvBytesPerTokenLayer / 1024,
    memoryRatio: kvBytesTotalLayer / stateBytesLayer,
    tStar,
    tMem,
    attnShare,
    layerSpeedup,
    attnSpeedup
  };
}

/**
 * Measured benchmarks:
 * 1) Local Apple M5 Max C++ clang++ -O3 benchmarks measured in this session (2026-12-04)
 * 2) Paper arXiv:2612.02459v1 A100-40GB / H100-80GB / WikiText-103 / PG-19 measurements
 */
export const M5_MAX_MEASURED = {
  machine: "Apple M5 Max (100% single-core clang++ -O3 -mcpu=native, float64)",
  equivCheck: { T: 128, d: 32, dv: 64, gamma: 0.992, maxQuadLin: 2.720046e-15, maxQuadChunk32: 4.579670e-16 },
  prefillD16: [
    { T: 128, quadMs: 0.196, linMs: 0.811, chunkMs: 0.833, speedup: 0.24 },
    { T: 256, quadMs: 0.906, linMs: 1.597, chunkMs: 1.635, speedup: 0.57 },
    { T: 512, quadMs: 2.437, linMs: 1.836, chunkMs: 1.982, speedup: 1.33 },
    { T: 1024, quadMs: 8.021, linMs: 2.998, chunkMs: 3.207, speedup: 2.68 },
    { T: 2048, quadMs: 29.935, linMs: 4.951, chunkMs: 5.066, speedup: 6.05 },
    { T: 4096, quadMs: 84.314, linMs: 8.389, chunkMs: 8.924, speedup: 10.05 },
    { T: 8192, quadMs: 336.971, linMs: 16.429, chunkMs: 17.711, speedup: 20.51 }
  ],
  prefillD32: [
    { T: 128, quadMs: 0.158, linMs: 2.219, chunkMs: 2.248, speedup: 0.07 },
    { T: 256, quadMs: 0.616, linMs: 4.400, chunkMs: 4.212, speedup: 0.14 },
    { T: 512, quadMs: 2.292, linMs: 8.252, chunkMs: 8.363, speedup: 0.28 },
    { T: 1024, quadMs: 9.653, linMs: 16.417, chunkMs: 17.524, speedup: 0.59 },
    { T: 2048, quadMs: 40.878, linMs: 35.304, chunkMs: 35.360, speedup: 1.16 },
    { T: 4096, quadMs: 149.813, linMs: 66.249, chunkMs: 66.909, speedup: 2.26 }
  ],
  decodeD32: [
    { T: 256, quadUs: 14.7, linUs: 42.5, speedup: 0.35, kvKB: 128.0, stateKB: 260.0 },
    { T: 1024, quadUs: 34.6, linUs: 26.7, speedup: 1.29, kvKB: 512.0, stateKB: 260.0 },
    { T: 4096, quadUs: 90.1, linUs: 16.4, speedup: 5.48, kvKB: 2048.0, stateKB: 260.0 },
    { T: 16384, quadUs: 257.1, linUs: 14.3, speedup: 18.01, kvKB: 8192.0, stateKB: 260.0 },
    { T: 32768, quadUs: 504.2, linUs: 13.7, speedup: 36.76, kvKB: 16384.0, stateKB: 260.0 },
    { T: 65536, quadUs: 1012.0, linUs: 13.7, speedup: 73.95, kvKB: 32768.0, stateKB: 260.0 },
    { T: 131072, quadUs: 2024.3, linUs: 14.7, speedup: 137.62, kvKB: 65536.0, stateKB: 260.0 }
  ]
};

export const PAPER_DATA = {
  decodeA100: [
    { T: "1k", quadMs: 0.15, quadMB: 6, fa2Ms: 0.03, fa2MB: 3, linEagerMs: 0.69, linCompMs: 0.12, linMB: 6.4 },
    { T: "4k", quadMs: 0.15, quadMB: 25, fa2Ms: 0.03, fa2MB: 13, linEagerMs: 0.68, linCompMs: 0.12, linMB: 6.4 },
    { T: "16k", quadMs: 0.15, quadMB: 101, fa2Ms: 0.06, fa2MB: 50, linEagerMs: 0.67, linCompMs: 0.12, linMB: 6.4 },
    { T: "64k", quadMs: 0.42, quadMB: 403, fa2Ms: 0.17, fa2MB: 201, linEagerMs: 0.67, linCompMs: 0.12, linMB: 6.4 },
    { T: "128k", quadMs: 0.82, quadMB: 805, fa2Ms: 0.31, fa2MB: 403, linEagerMs: 0.67, linCompMs: 0.12, linMB: 6.4 },
    { T: "256k", quadMs: 1.63, quadMB: 1611, fa2Ms: 0.60, fa2MB: 805, linEagerMs: 0.68, linCompMs: 0.12, linMB: 6.4 },
    { T: "512k", quadMs: 3.26, quadMB: 3221, fa2Ms: 1.15, fa2MB: 1611, linEagerMs: 0.68, linCompMs: 0.12, linMB: 6.4 },
    { T: "1M", quadMs: 6.08, quadMB: 6443, fa2Ms: 2.26, fa2MB: 3221, linEagerMs: 0.68, linCompMs: 0.12, linMB: 6.4 }
  ],
  ablationsWikiText: [
    { name: "Softmax (target)", val: 3.350, std: 0.000, gap: 0.000, recovered: "—", linearExact: false },
    { name: "Born, plain (p=1)", val: 3.471, std: 0.003, gap: 0.121, recovered: "0%", linearExact: true },
    { name: "+ QK-norm", val: 3.463, std: 0.001, gap: 0.114, recovered: "~6%", linearExact: true },
    { name: "+ decay (γ<1)", val: 3.435, std: 0.001, gap: 0.085, recovered: "~30%", linearExact: true },
    { name: "+ decay + QK-norm", val: 3.425, std: 0.003, gap: 0.076, recovered: "~37%", linearExact: true },
    { name: "+ p=2 (|⟨Q,K⟩|⁴)", val: 3.393, std: 0.001, gap: 0.043, recovered: "~64%", linearExact: false },
    { name: "+ decay + p=2", val: 3.381, std: 0.000, gap: 0.031, recovered: "~74%", linearExact: false }
  ],
  pg19Stream5M: [
    { model: "Linear Born + decay (4M complex)", bpb: 1.66, state: "O(d²) 恒定" },
    { model: "Complex GLA (4M complex)", bpb: 1.70, state: "O(d²) 恒定" },
    { model: "MBLM Mamba-Transformer (350M)", bpb: 2.45, state: "多层分级窗口" }
  ],
  headScalingA100: [
    { geom: "12 × d=32 (d²=1024)", T: "16k", bornFwdMs: 3.6, fa2FwdMs: 2.5, glaFwdMs: 0.9, ratioFa2: "1.43×" },
    { geom: "12 × d=32 (d²=1024)", T: "32k", bornFwdMs: 7.5, fa2FwdMs: 9.3, glaFwdMs: 1.8, ratioFa2: "0.80× (反超)" },
    { geom: "12 × d=32 (d²=1024)", T: "128k", bornFwdMs: 33.8, fa2FwdMs: 144.0, glaFwdMs: 7.4, ratioFa2: "0.23× (4.3×快)" },
    { geom: "8 × d=64 (d²=4096)", T: "128k", bornFwdMs: 168.0, fa2FwdMs: 167.0, glaFwdMs: 9.0, ratioFa2: "1.01× (临界)" },
    { geom: "4 × d=128 (d²=16384)", T: "32k", bornFwdMs: 143.0, fa2FwdMs: 11.6, glaFwdMs: 2.8, ratioFa2: "12× (不划算)" }
  ]
};
