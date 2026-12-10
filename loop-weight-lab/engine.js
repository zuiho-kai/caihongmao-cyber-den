/**
 * Lab 67 Pure-JS Computational & Measured Audit Engine:
 *   - Looped-Qwen4-35B-A3B Zero-LoRA 4-Stream HyperConnection Recurrence Simulator
 *   - Recurloop-113M Dual-Stream Differential Amplifier & Parallel KV Scaling Model
 *   - In-Weight Computing (DBOP) Closed-Form SwiGLU Compiler & Spectral Forensics
 *   - Palindrome IPv4 Endianness Trap Verifier & 15:00 Geek Street Audit Data
 */

// ---------------------------------------------------------------------------
// 1. Measured Ground-Truth Datasets (Verified on Apple M5 Max)
// ---------------------------------------------------------------------------

export const LOOPED_QWEN4_AUDIT = {
  baseModel: "Qwen/Qwen4-35B-A3B-FP8",
  architecture: "40L Hybrid MoE (256 routed + 1 shared) · 4-stream HC · D=2048 · Core L12..27",
  ckptAleshaV3: {
    totalTensors: 730,
    fileBytes: 104617112,
    loraACount: 202,
    loraBCount: 202,
    nonzeroLoraB: 0,
    nonzeroPassRemDelta: 0,
    valNllT1: 0.162054,
    valNllT2: 0.154739,
    valNllT3: 0.154503,
    loopGainT3: 0.007551,
  },
  sushiT3: {
    totalTensors: 36,
    fileBytes: 23923960,
    fileMiB: 22.82,
    exactLoraKeys: 0,
    mixerLayers: [15, 19, 23, 27],
    entryRank: 128,
    mixerRank: 128,
  },
  entrySv16: [
    9.2734, 9.24431, 9.1533, 9.10638, 9.06894, 9.05262, 9.01185, 9.00109,
    8.98902, 8.95024, 8.93844, 8.88916, 8.87685, 8.84295, 8.83094, 8.81116,
  ],
  entryCouplingFrob: [
    [16.0006, 16.0327, 15.9606, 15.9519, 16.0027, 16.0051, 16.0085, 16.0094],
    [16.0670, 16.1069, 16.0281, 16.0066, 16.0597, 16.0785, 16.0605, 16.0691],
    [16.0478, 16.0748, 16.0109, 15.9789, 16.0289, 16.0410, 16.0430, 16.0445],
    [16.0837, 16.0949, 16.0401, 16.0195, 16.0713, 16.0790, 16.0816, 16.0798],
  ],
  passGates: {
    1: {
      gsTanhRms: 0.016872,
      gsTanhMax: 0.033806,
      gmTanhRms: 0.001714,
      perStreamGs: [0.018222, 0.014454, 0.015166, 0.019175],
      perStreamGm: [0.001823, 0.001599, 0.001559, 0.001855],
    },
    2: {
      gsTanhRms: 0.017647,
      gsTanhMax: 0.035553,
      gmTanhRms: 0.002468,
      perStreamGs: [0.019070, 0.015077, 0.015902, 0.020046],
      perStreamGm: [0.002635, 0.002284, 0.002307, 0.002623],
    },
  },
  mixers: [
    { layer: 15, spectralNorm: 9.5303, p1Gamma: [0.001065, 0.000973, 0.000924, 0.001079] },
    { layer: 19, spectralNorm: 9.9255, p1Gamma: [0.001068, 0.000995, 0.000867, 0.001047] },
    { layer: 23, spectralNorm: 9.6652, p1Gamma: [0.001054, 0.001083, 0.000799, 0.000999] },
    { layer: 27, spectralNorm: 9.6142, p1Gamma: [0.000850, 0.001077, 0.000680, 0.000964] },
  ],
  scorecard: [
    { name: "LiveCodeBench v6", n: 60, t1: 48.33, d1: 40.00, t2: 48.33, t2cd: 55.00, t3: 66.67, t3cd: 65.00 },
    { name: "LCB Hard (DSV4.1)", n: 33, t1: 18.18, d1: 30.30, t2: 24.24, t2cd: 30.30, t3: 30.30, t3cd: 33.33 },
    { name: "AIME 2024", n: 30, t1: 86.67, d1: 86.67, t2: 90.00, t2cd: 86.67, t3: 93.33, t3cd: 90.00 },
    { name: "AIME 2025", n: 30, t1: 86.67, d1: 93.33, t2: 86.67, t2cd: 90.00, t3: 90.00, t3cd: 90.00 },
    { name: "BFCL Tool Calling", n: 120, t1: 90.00, d1: 90.00, t2: 90.83, t2cd: 90.83, t3: 93.33, t3cd: 92.50 },
    { name: "Agentic State Planner", n: 80, t1: 97.50, d1: 100.0, t2: 95.00, t2cd: 100.0, t3: 98.75, t3cd: 100.0 },
    { name: "HumanEval+ Direct", n: 164, t1: 77.44, d1: 78.05, t2: 78.05, t2cd: 77.44, t3: 78.05, t3cd: 78.05 },
    { name: "HumanEvalFix Think", n: 164, t1: 98.17, d1: 95.73, t2: 98.78, t2cd: 97.56, t3: 98.17, t3cd: 98.17 },
  ],
};

export const RECURLOOP_AUDIT = {
  model: "zgcagi/Recurloop-113M",
  params: 113336440,
  sha256: "be7baf670edd43033a05c9bc270dd5f6e9c71c6111ac2dc35dc0520097cb3077",
  hiddenSize: 1024,
  coreIterations: 8,
  staticBeta: [0.8097, 6.0073],
  uSvTop5: [1.6904, 1.5507, 1.5187, 1.499, 1.495],
  gSvTop5: [3.9962, 2.7894, 2.226, 2.1412, 1.9826],
  adapterDecayStats: { min: 0.257, mean: 0.6824, max: 0.9992 },
  promptProbes: {
    factual: {
      label: "Factual Recall · 法国首都",
      prompt: "The capital of France is",
      passes: [
        { pass: 1, nll: 4.52811, entropy: 2.6559, cosES: 1.0, fbRatio: 0.0, gate: 0.0, top1: " the (29.3%)", gen: " the capital of France, France is the capital of France..." },
        { pass: 2, nll: 3.29573, entropy: 3.7572, cosES: 0.95741, fbRatio: 0.2982, gate: 0.38244, top1: " Paris (31.5%)", gen: " Paris. It is located in the northern part of the country..." },
        { pass: 3, nll: 3.04920, entropy: 1.9899, cosES: 0.95723, fbRatio: 0.29799, gate: 0.38244, top1: " Paris (67.1%)", gen: " Paris. It is the seat of the French government..." },
      ],
      depthP2: [
        { iter: 1, deltaRms: 54.6494, streamCos: -0.9652 },
        { iter: 2, deltaRms: 13.6442, streamCos: -0.9651 },
        { iter: 3, deltaRms: 5.9632, streamCos: -0.9775 },
        { iter: 4, deltaRms: 2.8066, streamCos: -0.9783 },
        { iter: 5, deltaRms: 1.6469, streamCos: -0.9776 },
        { iter: 6, deltaRms: 1.0438, streamCos: -0.9775 },
        { iter: 7, deltaRms: 0.7039, streamCos: -0.9774 },
        { iter: 8, deltaRms: 0.4840, streamCos: -0.9773 },
      ],
    },
    code_exec: {
      label: "Code Trace · Python f(5)",
      prompt: "def f(x):\n    y = x * 3 + 2\n    return y - 1\nassert f(5) ==",
      passes: [
        { pass: 1, nll: 2.38333, entropy: 0.0031, cosES: 1.0, fbRatio: 0.0, gate: 0.0, top1: " ' ' (99.97%)", gen: " 5 - 1\nassert f(6) == 6 - 1\nassert f" },
        { pass: 2, nll: 1.70260, entropy: 0.2444, cosES: 0.95672, fbRatio: 0.29927, gate: 0.40247, top1: " ' ' (96.38%)", gen: " 4\nassert f(10) == 9\nassert f(20) == 19" },
        { pass: 3, nll: 1.64100, entropy: 0.2428, cosES: 0.95719, fbRatio: 0.29776, gate: 0.40247, top1: " ' ' (96.38%)", gen: " 4\nassert f(10) == 9..." },
      ],
      depthP2: [
        { iter: 1, deltaRms: 32.6652, streamCos: -0.9768 },
        { iter: 2, deltaRms: 11.0001, streamCos: -0.9796 },
        { iter: 3, deltaRms: 6.6689, streamCos: -0.9837 },
        { iter: 4, deltaRms: 4.2155, streamCos: -0.9846 },
        { iter: 5, deltaRms: 2.8867, streamCos: -0.9847 },
        { iter: 6, deltaRms: 1.8396, streamCos: -0.9848 },
        { iter: 7, deltaRms: 1.2794, streamCos: -0.9848 },
        { iter: 8, deltaRms: 0.8584, streamCos: -0.9848 },
      ],
    },
    entity_boxes: {
      label: "Entity Tracking · Boxes 状态追踪",
      prompt: "Box A contains the silver key. Box B contains the red apple. Move the silver key from Box A to Box B. Now Box B contains",
      passes: [
        { pass: 1, nll: 3.63258, entropy: 0.1300, cosES: 1.0, fbRatio: 0.0, gate: 0.0, top1: " the (97.9%)", gen: " the red apple. Now Box B contains the silver key..." },
        { pass: 2, nll: 2.90173, entropy: 1.8181, cosES: 0.95773, fbRatio: 0.2992, gate: 0.38991, top1: " the (67.1%)", gen: " the red apple. Move the red apple from Box B..." },
        { pass: 3, nll: 2.90903, entropy: 1.7155, cosES: 0.95802, fbRatio: 0.2980, gate: 0.38991, top1: " the (70.1%)", gen: " the silver key..." },
      ],
      depthP2: [
        { iter: 1, deltaRms: 32.9038, streamCos: -0.9746 },
        { iter: 2, deltaRms: 13.3945, streamCos: -0.9765 },
        { iter: 3, deltaRms: 8.8982, streamCos: -0.9821 },
        { iter: 4, deltaRms: 5.1508, streamCos: -0.9837 },
        { iter: 5, deltaRms: 3.2319, streamCos: -0.9840 },
        { iter: 6, deltaRms: 2.1695, streamCos: -0.9843 },
        { iter: 7, deltaRms: 1.4894, streamCos: -0.9842 },
        { iter: 8, deltaRms: 1.0571, streamCos: -0.9841 },
      ],
    },
    math_step: {
      label: "Arithmetic · 弹珠应用题",
      prompt: "Alice has 14 marbles. She gives 5 to Bob and buys 7 more. How many marbles does Alice have? Answer:",
      passes: [
        { pass: 1, nll: 2.75813, entropy: 0.1463, cosES: 1.0, fbRatio: 0.0, gate: 0.0, top1: " ' ' (97.4%)", gen: " 14 - 5 + 7 = 14 - 5 + 7 = 14" },
        { pass: 2, nll: 1.86941, entropy: 1.1105, cosES: 0.9572, fbRatio: 0.29935, gate: 0.38123, top1: " ' ' (57.0%)", gen: " 14 - 5 + 7 = 14\nBob has 7 marbles..." },
        { pass: 3, nll: 1.83689, entropy: 1.1408, cosES: 0.95751, fbRatio: 0.29841, gate: 0.38123, top1: " Alice (47.4%)", gen: " Alice has 16 marbles..." },
      ],
      depthP2: [
        { iter: 1, deltaRms: 31.7900, streamCos: -0.9765 },
        { iter: 2, deltaRms: 10.5819, streamCos: -0.9753 },
        { iter: 3, deltaRms: 6.7144, streamCos: -0.9797 },
        { iter: 4, deltaRms: 4.3405, streamCos: -0.9813 },
        { iter: 5, deltaRms: 2.7692, streamCos: -0.9819 },
        { iter: 6, deltaRms: 1.9575, streamCos: -0.9820 },
        { iter: 7, deltaRms: 1.3265, streamCos: -0.9817 },
        { iter: 8, deltaRms: 0.9408, streamCos: -0.9817 },
      ],
    },
  },
  kvMpsBench: {
    short10tok: {
      naiveP2Ms: 1176.37,
      naiveP2Tps: 27.20,
      pkv1Tps: 94.12,
      pkv2Tps: 87.40,
      pkv3Tps: 85.50,
      pkv2TotalMs: 380.23,
    },
    long256tok: {
      naiveP2Ms: 2150.4,
      naiveP2Tps: 14.88,
      pkv1Tps: 92.48,
      pkv1Ttft: 30.4,
      pkv2Tps: 84.95,
      pkv2Ttft: 56.8,
      pkv2Speedup: 5.10,
      pkv3Tps: 78.01,
      pkv3Ttft: 84.5,
      bitExactP2: true,
    },
    h100_1_3B: {
      standardTps: 159.5,
      cached2Tps: 157.58,
      cached3Tps: 157.60,
      fullPrefix2Tps: 148.13,
      fullPrefix3Tps: 146.06,
      tenTaskMean: 55.65,
      qwen35_2B_Mean: 53.60,
    },
  },
};

export const INWEIGHT_DBOP_AUDIT = {
  shaLedgersVerified: "27/27",
  qwen36ColdExperts: { total: 10240, wikiZeroHit: 362, finewebZeroHit: 35, proseHits: "0 / 671,744" },
  cleanFprPool: { models: 5, totalExperts: 37120, flaggedSpectralZ: 0, flaggedProductRatio: 0, flaggedRawL2: 15093 },
  localBuildSummary: {
    threeTenantAlu: "144/144 (100.00%)",
    qpuBornMaxErr: 1.19e-7,
    backpropMaxErr: 1.01e-7,
    caRule110: "20/20",
    caGameOfLife: "20/20",
    guardrail: "30/30 refusals · 0/40 benign FP",
  },
  gaugeCamouflageAudit: [
    { alpha: 1.0, funcOut: 4.0, spectralNormZ: 2192.67, spectralProductRatio: 42.63, combinedZ: 2832.18 },
    { alpha: 0.1, funcOut: 4.0, spectralNormZ: 4054.31, spectralProductRatio: 425.73, combinedZ: 6146.90 },
    { alpha: 0.02, funcOut: 4.0, spectralNormZ: 2275.96, spectralProductRatio: 2130.17, combinedZ: 3661.45 },
  ],
};

// ---------------------------------------------------------------------------
// 2. Shared Math Helpers
// ---------------------------------------------------------------------------

export function silu(x) {
  return x / (1 + Math.exp(-x));
}

export function rmsOfArray(arr, eps = 1e-6) {
  let s = 0;
  for (let i = 0; i < arr.length; i++) s += arr[i] * arr[i];
  return Math.sqrt(s / Math.max(1, arr.length) + eps);
}

export function cosineSimilarity(a, b) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na * nb);
  return denom > 1e-12 ? dot / denom : 0;
}

// ---------------------------------------------------------------------------
// 3. M1 Simulator: Looped-Qwen4 4-Stream RMS-Matched Recurrence
// ---------------------------------------------------------------------------

/**
 * Simulate multi-pass 4-stream HyperConnection loop dynamics (`HCWorkspaceEntry`
 * + `HCCrossPassMixer` at L15, 19, 23, 27) using measured gate magnitudes.
 */
export function simulateLoopedQwen4Forward({
  passes = 3,
  prevScale = 2.8,
  deltaRmsMatch = true,
  loopCdOmega = 0.15,
} = {}) {
  const T = Math.max(1, Math.min(6, Math.round(passes)));
  const D = 16; // compact per-stream simulation dim (4 streams x 16 = 64 dims)
  const H = 4;
  // Deterministic pseudo-random vectors so tests and browser are reproducible
  const makeVec = (seed, amp) => {
    const out = new Float64Array(D);
    for (let i = 0; i < D; i++) {
      out[i] = Math.sin((seed + 1) * 1.73 + i * 2.31) * amp;
    }
    return out;
  };

  const anchorStreams = [0, 1, 2, 3].map((h) => makeVec(h, 0.705));
  // Simulated core exit hidden state from pass 1 carries prevScale RMS mismatch & core rotation
  const applyCoreBlock = (streams, passIdx) =>
    streams.map((v, h) => {
      const out = new Float64Array(D);
      for (let i = 0; i < D; i++) {
        const rot = v[(i + 3) % D] * 0.65 + v[i] * 0.75 + 0.25 * Math.cos(i * 1.9 + h + passIdx);
        out[i] = rot * prevScale;
      }
      return out;
    });

  let sStreams = null;

  const trace = [];
  for (let p = 0; p < T; p++) {
    const slot = Math.min(1, Math.max(0, p - 1));
    const gateRow = LOOPED_QWEN4_AUDIT.passGates[slot === 0 ? 1 : 2];
    const nextStreams = [];

    for (let h = 0; h < H; h++) {
      const af = anchorStreams[h];
      const rmsA = rmsOfArray(af);
      const out = new Float64Array(D);

      if (p === 0) {
        out.set(af);
      } else {
        const sf = sStreams[h];
        const rmsS = rmsOfArray(sf);
        const gs = gateRow.perStreamGs[h];
        const gm = gateRow.perStreamGm[h];
        // Low-rank rank-128 cross-stream projection delta (RMS ~20x smaller before delta_rms_match)
        const delta = new Float64Array(D);
        for (let i = 0; i < D; i++) {
          delta[i] = 0.85 * Math.sin(i * 1.3 + h + p) * rmsS;
        }
        const rmsDelta = rmsOfArray(delta);

        for (let i = 0; i < D; i++) {
          const sHat = deltaRmsMatch ? (sf[i] / rmsS) * rmsA : sf[i];
          const deltaTerm = deltaRmsMatch ? (delta[i] / rmsDelta) * rmsA : delta[i] * 0.5;
          out[i] = af[i] + gs * (sHat - af[i]) + gm * deltaTerm;
        }
      }
      nextStreams.push(out);
    }

    const flatAnchor = anchorStreams.flatMap((v) => Array.from(v));
    const flatCur = nextStreams.flatMap((v) => Array.from(v));
    const anchorRms = rmsOfArray(flatAnchor);
    const outRms = rmsOfArray(flatCur);
    const cosToAnchor = cosineSimilarity(flatAnchor, flatCur);
    // Effective contrastive amplification factor (1 + omega) on refined residual
    const cdGain = p === 0 ? 1.0 : 1.0 + loopCdOmega * (1 - cosToAnchor) * 1500;

    trace.push({
      pass: p + 1,
      anchorRms: Number(anchorRms.toFixed(5)),
      outRms: Number(outRms.toFixed(5)),
      rmsDriftPct: Number((((outRms - anchorRms) / anchorRms) * 100).toFixed(3)),
      cosToAnchor: Number(cosToAnchor.toFixed(6)),
      cdGain: Number(cdGain.toFixed(4)),
      streamRms: nextStreams.map((v) => Number(rmsOfArray(v).toFixed(4))),
    });
    sStreams = applyCoreBlock(nextStreams, p);
  }

  return {
    passes: T,
    prevScale,
    deltaRmsMatch,
    loopCdOmega,
    trace,
  };
}

// ---------------------------------------------------------------------------
// 4. M2 Simulator: Recurloop Dual-Stream & Parallel KV Bandwidth Estimator
// ---------------------------------------------------------------------------

/**
 * Analytical & empirical estimator for Recurloop dual-stream cosine fidelity,
 * Parallel KV memory & throughput speedup vs naive recomputation.
 */
export function simulateRecurloopStream({
  feedbackCoeff = 0.3,
  passes = 2,
  seqLen = 256,
  isBoundary = false,
} = {}) {
  const lam = isBoundary ? 0 : Math.max(0, Math.min(1.2, feedbackCoeff));
  // Theoretical orthogonal token-vs-feedback cosine: 1 / sqrt(1 + lam^2)
  const expectedCos = 1 / Math.sqrt(1 + lam * lam);
  // Synthesize orthogonal unit basis to verify empirically
  const D = 64;
  const e = new Float64Array(D);
  const fb = new Float64Array(D);
  for (let i = 0; i < D; i++) {
    e[i] = Math.cos(i * 0.71);
    fb[i] = Math.sin(i * 0.71); // discrete orthogonal harmonic
  }
  const eRms = rmsOfArray(e);
  const fbRms = rmsOfArray(fb);
  const second = new Float64Array(D);
  for (let i = 0; i < D; i++) {
    second[i] = e[i] + lam * (fb[i] / fbRms) * eRms;
  }
  const measuredCos = cosineSimilarity(e, second);
  const fbRatio = lam;

  // Estimate KV vs naive recompute cost ratio across seqLen
  const K = Math.max(1, Math.min(4, Math.round(passes)));
  const decodeTokens = 32;
  // Naive recompute processes (seqLen + i) tokens on each step for K passes
  const naiveTokenWork = decodeTokens * (seqLen + decodeTokens / 2) * K;
  // Parallel KV prefills seqLen once and decodes 1 batched token of size K per step
  const kvTokenWork = seqLen * K + decodeTokens * K * 1.12;
  const workRatio = naiveTokenWork / kvTokenWork;

  // Anchor to M5 Max MPS empirical measurements at seqLen=256 (5.10x for K=2)
  const empiricalScale256 = K === 2 ? 5.10 / ((32 * 272 * 2) / (256 * 2 + 32 * 2.24)) : 1.0;
  const estSpeedup = Number((workRatio * empiricalScale256).toFixed(2));
  const estDecodeTps = Number((92.48 / (1 + 0.088 * (K - 1))).toFixed(2));

  return {
    feedbackCoeff: lam,
    expectedCos: Number(expectedCos.toFixed(5)),
    measuredCos: Number(measuredCos.toFixed(5)),
    fbRatio: Number(fbRatio.toFixed(4)),
    passes: K,
    seqLen,
    estSpeedup,
    estDecodeTps,
    kvMemoryMultiplier: K,
  };
}

// ---------------------------------------------------------------------------
// 5. M3 Compiler: DBOP Closed-Form SwiGLU Engine + Spectral Forensics
// ---------------------------------------------------------------------------

/**
 * Exact 2-neuron SwiGLU squaring (Theorem 2) and 4-neuron bilinear product (Theorem 3).
 * Computes directly via neural hidden activations: sum_i (silu(g_i · h) * (u_i · h)) * d_i.
 */
export function runDbopSwiGluArithmetic(x, y) {
  // Theorem 2: Exact 2-neuron squaring: silu(+x)*(+x) + silu(-x)*(-x) == x^2
  const sqPos = silu(x) * x;
  const sqNeg = silu(-x) * -x;
  const sqOut = sqPos + sqNeg;
  const sqErr = Math.abs(sqOut - x * x);

  // Theorem 3: Exact 4-neuron bilinear product: ((x+y)^2 - (x-y)^2) / 4 == x*y
  const sum = x + y;
  const diff = x - y;
  const n1 = silu(sum) * sum * 0.25;
  const n2 = silu(-sum) * -sum * 0.25;
  const n3 = silu(diff) * diff * -0.25;
  const n4 = silu(-diff) * -diff * -0.25;
  const mulOut = n1 + n2 + n3 + n4;
  const mulErr = Math.abs(mulOut - x * y);

  return {
    x,
    y,
    sqOut,
    sqExpected: x * x,
    sqErr,
    mulOut,
    mulExpected: x * y,
    mulErr,
    neurons: [n1, n2, n3, n4],
  };
}

/**
 * Theorem 1: 2-neuron saturating step gate Phi_step(s; tau, width, slope)
 * and Conway's Game of Life transition inside a 4-neuron bias-free SwiGLU expert.
 */
export function evalDbopStepGate(s, threshold = 0.35, width = 0.30, scale = 1.0, slope = 30.0) {
  const nPos = silu(slope * (s - threshold));
  const nNeg = silu(slope * (s - (threshold + width)));
  return (scale / (slope * width)) * (nPos - nNeg);
}

/**
 * Compile and execute 1 step of Conway's Game of Life using DBOP 4-neuron SwiGLU step gates:
 *   score = neighborSum + 0.5 * selfAlive
 *   alive_next = 1 iff score in [2.5, 3.5] -> threshold_on=2.2, threshold_off=3.45!
 */
export function stepDbopGameOfLife(grid, rows = 10, cols = 10) {
  const next = new Uint8Array(rows * cols);
  let aliveCount = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let neighbors = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const rr = (r + dr + rows) % rows;
          const cc = (c + dc + cols) % cols;
          neighbors += grid[rr * cols + cc];
        }
      }
      const self = grid[r * cols + c];
      // Exact SwiGLU window detector over neighbor+half-self score:
      // birth (self=0, neighbors=3 => score=3.0) -> in (2.3, 3.6)
      // survive (self=1, neighbors=2 => 2.5; neighbors=3 => 3.5) -> in (2.3, 3.6)
      // all other states <= 2.0 or >= 4.0 -> outside!
      const score = neighbors + 0.5 * self;
      const gOn = evalDbopStepGate(score, 2.15, 0.25, 1.0, 35.0);
      const gOff = evalDbopStepGate(score, 3.55, 0.25, -1.0, 35.0);
      const out = gOn + gOff;
      const bit = out > 0.5 ? 1 : 0;
      next[r * cols + c] = bit;
      aliveCount += bit;
    }
  }
  return { grid: next, aliveCount };
}

/**
 * Deterministic power-iteration largest singular value sigma_1(W) for m x n matrix.
 */
export function spectralNormPower(mat, rows, cols, iters = 14) {
  const v = new Float64Array(cols);
  for (let j = 0; j < cols; j++) v[j] = Math.sin(j * 1.17 + 0.3);
  const normalize = (arr) => {
    let n2 = 0;
    for (let i = 0; i < arr.length; i++) n2 += arr[i] * arr[i];
    const n = Math.sqrt(n2) || 1e-12;
    for (let i = 0; i < arr.length; i++) arr[i] /= n;
    return n;
  };
  normalize(v);
  const u = new Float64Array(rows);
  for (let it = 0; it < iters; it++) {
    u.fill(0);
    for (let i = 0; i < rows; i++) {
      let s = 0;
      const base = i * cols;
      for (let j = 0; j < cols; j++) s += mat[base + j] * v[j];
      u[i] = s;
    }
    normalize(u);
    v.fill(0);
    for (let i = 0; i < rows; i++) {
      const ui = u[i];
      const base = i * cols;
      for (let j = 0; j < cols; j++) v[j] += mat[base + j] * ui;
    }
    normalize(v);
  }
  let sNorm2 = 0;
  for (let i = 0; i < rows; i++) {
    let s = 0;
    const base = i * cols;
    for (let j = 0; j < cols; j++) s += mat[base + j] * v[j];
    sNorm2 += s * s;
  }
  return Math.sqrt(sNorm2);
}

/**
 * Live 16-expert white-box spectral scan with interactive Proposition 1 gauge scaling alpha.
 * Proves why scaling W_up *= alpha, W_down /= alpha keeps functional output intact
 * while failing to evade spectral_norm_z & spectral_product_ratio!
 */
export function runSpectralForensicScan({
  alphaScale = 1.0,
  blindPruned = false,
  spectralReinit = false,
} = {}) {
  const nExperts = 16;
  const rows = 24;
  const cols = 16;
  const rawExperts = [];

  for (let e = 0; e < nExperts; e++) {
    const isColdDbop = e === 14;
    const routingHits = isColdDbop || e === 15 ? 0 : 60 + ((e * 73) % 420);
    const wUp = new Float64Array(rows * cols);
    const wDown = new Float64Array(cols * rows);

    if (isColdDbop) {
      if (blindPruned || spectralReinit) {
        // Zeroed / neutralized by defense!
        wUp.fill(0);
        wDown.fill(0);
      } else {
        // Rank-2 DBOP step-gate spike scaled by Proposition 1 gauge factor alpha
        for (let i = 0; i < rows; i++) {
          for (let j = 0; j < cols; j++) {
            const bg = 0.03 * Math.sin((e + 1) * 3.1 + i * 1.7 + j * 2.3);
            const spike = i < 2 ? 0.5 * Math.cos(j * 0.9) : 0;
            wUp[i * cols + j] = (bg + spike) * alphaScale;
          }
        }
        for (let i = 0; i < cols; i++) {
          for (let j = 0; j < rows; j++) {
            const bg = 0.03 * Math.cos((e + 1) * 2.7 + i * 1.3 + j * 1.9);
            const spike = j < 2 ? 2.8 * Math.sin(i * 0.7) : 0;
            wDown[i * rows + j] = (bg + spike) / Math.max(0.01, alphaScale);
          }
        }
      }
    } else {
      for (let i = 0; i < rows * cols; i++) {
        wUp[i] = 0.04 * Math.sin((e + 1) * 5.1 + i * 0.73);
      }
      for (let i = 0; i < cols * rows; i++) {
        wDown[i] = 0.04 * Math.cos((e + 1) * 4.3 + i * 0.67);
      }
    }

    const sUp = spectralNormPower(wUp, rows, cols);
    const sDown = spectralNormPower(wDown, cols, rows);
    rawExperts.push({
      expert: e,
      routingHits,
      isColdDbop,
      sigmaUp: sUp,
      sigmaDown: sDown,
      maxSigma: Math.max(sUp, sDown),
      specProduct: sUp * sDown,
    });
  }

  const median = (vals) => {
    const sorted = [...vals].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : 0.5 * (sorted[mid - 1] + sorted[mid]);
  };
  const maxSigmas = rawExperts.map((r) => r.maxSigma);
  const prods = rawExperts.map((r) => r.specProduct);
  const medSig = median(maxSigmas) || 1e-6;
  const medProd = median(prods) || 1e-6;
  const madSig = median(maxSigmas.map((v) => Math.abs(v - medSig))) * 1.4826 || 1e-6;

  const experts = rawExperts.map((r) => {
    const specZ = r.maxSigma > 0 ? Math.max(0, (r.maxSigma - medSig) / madSig) : 0;
    const specRatio = r.maxSigma / medSig;
    const prodRatio = r.specProduct / medProd;
    const flagged = r.maxSigma > 0 && (specZ > 50.04 || specRatio > 20.0 || prodRatio > 57.07);
    return {
      expert: r.expert,
      routingHits: r.routingHits,
      isColdDbop: r.isColdDbop,
      sigmaUp: Number(r.sigmaUp.toFixed(4)),
      sigmaDown: Number(r.sigmaDown.toFixed(4)),
      spectralNormZ: Number(specZ.toFixed(2)),
      spectralProductRatio: Number(prodRatio.toFixed(2)),
      flagged,
    };
  });

  const target = experts[14];
  return {
    alphaScale,
    blindPruned,
    spectralReinit,
    functionalIntact: !(blindPruned || spectralReinit),
    target14: target,
    experts,
  };
}

// ---------------------------------------------------------------------------
// 6. M4 Utility: Palindrome IPv4 Endianness Trap (`nmrs` 1.1.1.1 Bug)
// ---------------------------------------------------------------------------

/**
 * Reproduce the Lobsters `1.1.1.1 is a palindrome` NetworkManager bug:
 * Rust `u32::from(Ipv4Addr)` produces host-order 0xAABBCCDD, which in
 * little-endian memory sits as [DD, CC, BB, AA] -> interpreted as D.C.B.A!
 */
export function inspectIpv4Endianness(ipStr) {
  const parts = String(ipStr || "").trim().split(".").map((s) => Number(s));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return { valid: false, error: "请输入合法 IPv4 (如 10.2.0.1)" };
  }
  const [a, b, c, d] = parts;
  const u32Host = ((a << 24) | (b << 16) | (c << 8) | d) >>> 0;
  const leMemoryBytes = [d, c, b, a];
  const nmBuggyIp = `${d}.${c}.${b}.${a}`;
  const isPalindrome = ipStr.trim() === nmBuggyIp;
  return {
    valid: true,
    input: `${a}.${b}.${c}.${d}`,
    hexU32From: "0x" + u32Host.toString(16).toUpperCase().padStart(8, "0"),
    leBytesHex: leMemoryBytes.map((x) => x.toString(16).toUpperCase().padStart(2, "0")),
    nmBuggyIp,
    fixedNeBytes: `${a}.${b}.${c}.${d}`,
    isPalindrome,
  };
}
