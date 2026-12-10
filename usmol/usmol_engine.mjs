// Pure JS/ESM engine for Lab 43: usmol & Morris Probabilistic Counters
// Faithfully models Tony Finch's C23 `usmol` (2026-12-02), Miklos Csuros (2009),
// Robert Morris (1978), and Redis 8-bit LFU (server.c).

export const C23_BENCHMARKS = [
  { N: 10,       mean: 10.0,       biasPct:  0.00, sd: 0.0,       rsePct:  0.00, min: 10,      max: 10 },
  { N: 100,      mean: 98.8,       biasPct: -1.24, sd: 19.1,      rsePct: 19.14, min: 64,      max: 176 },
  { N: 1000,     mean: 1001.0,     biasPct:  0.10, sd: 212.4,     rsePct: 21.24, min: 576,     max: 1664 },
  { N: 10000,    mean: 10030.1,    biasPct:  0.30, sd: 2072.9,    rsePct: 20.73, min: 5120,    max: 16384 },
  { N: 100000,   mean: 96092.2,    biasPct: -3.91, sd: 20389.0,   rsePct: 20.39, min: 57344,   max: 196608 },
  { N: 1000000,  mean: 1002373.1,  biasPct:  0.24, sd: 221933.7,  rsePct: 22.19, min: 524288,  max: 1703936 },
  { N: 10000000, mean: 10082058.2, biasPct:  0.82, sd: 2295944.5, rsePct: 22.96, min: 5767168, max: 23068672 },
];

export function makeMulberry32(seed = 0x51a7c0de) {
  let a = seed >>> 0;
  return function nextFloat() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// SplitMix64 BigInt RNG for authentic 64-bit ffsll demonstration
export function splitmix64Step(stateBig) {
  let x = (stateBig + 0x9e3779b97f4a7c15n) & 0xffffffffffffffffn;
  let z = x;
  z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & 0xffffffffffffffffn;
  z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & 0xffffffffffffffffn;
  z = (z ^ (z >> 31n)) & 0xffffffffffffffffn;
  return { state: x, word: z };
}

// POSIX ffsll(long long r): 1-indexed position of lowest set bit, or 0 if r == 0.
export function ffs64(wordBig) {
  const w = wordBig & 0xffffffffffffffffn;
  if (w === 0n) return 0;
  let pos = 1;
  let tmp = w;
  while ((tmp & 1n) === 0n) {
    tmp >>= 1n;
    pos++;
  }
  return pos;
}

// POSIX ffs32(int r): 1-indexed position in lower 32 bits, or 0 if r == 0.
export function ffs32(u32) {
  const w = u32 >>> 0;
  if (w === 0) return 0;
  let pos = 1;
  let tmp = w;
  while ((tmp & 1) === 0) {
    tmp >>>= 1;
    pos++;
  }
  return pos;
}

export function usmolMeta(expBits = 5, sigBits = 3) {
  const totalBits = expBits + sigBits;
  const maxState = (1 << totalBits) - 1;
  const M = 1 << sigBits;
  const maxExp = (1 << expBits) - 1;
  const exactLimit = 2 * M - 1;
  const bytes = Math.ceil(totalBits / 8);
  const asymptoticRse = Math.sqrt(3 / (8 * M));
  const csurosUpperRse = Math.sqrt(1 / (2 * M));
  const maxSafeVal = unpackUsmolBig(maxState, expBits, sigBits);
  return {
    expBits,
    sigBits,
    totalBits,
    bytes,
    M,
    maxExp,
    maxState,
    exactLimit,
    asymptoticRse,
    csurosUpperRse,
    maxSafeVal,
  };
}

export function usmolExponent(approx, sigBits = 3) {
  return approx >> sigBits;
}

export function usmolMantissa(approx, sigBits = 3) {
  return approx & ((1 << sigBits) - 1);
}

// Exact BigInt unpack (handles >2^32 and >2^53 cleanly)
export function unpackUsmolBig(approx, expBits = 5, sigBits = 3) {
  const maxState = (1 << (expBits + sigBits)) - 1;
  const c = Math.max(0, Math.min(maxState, approx | 0));
  const M = 1 << sigBits;
  if (c < M) return BigInt(c);
  const e = BigInt((c >> sigBits) - 1);
  const m = BigInt((c & (M - 1)) | M);
  return m << e;
}

// Safe JS Number unpack (precise up to 2^53-1; accurate float beyond)
export function unpackUsmol(approx, expBits = 5, sigBits = 3) {
  return Number(unpackUsmolBig(approx, expBits, sigBits));
}

// Faithful reproduction of Tony Finch's original `uint32_t` shift bug for 5+3 when exp >= 30
export function unpackUsmolU32Bug(approx, sigBits = 3) {
  const M = 1 << sigBits;
  if (approx < M) return approx >>> 0;
  const e = (approx >> sigBits) - 1;
  const m = (approx & (M - 1)) | M;
  // In C on ARM64/x86: uint32_t m << e (for e in 0..31) wraps mod 2^32
  return ((m << e) >>> 0);
}

// Branchless bump matching Tony Finch's C23 code
export function bumpUsmolStep(approx, randWord64, {
  expBits = 5,
  sigBits = 3,
  saturate = true,
  use32BitFfs = false,
} = {}) {
  const maxState = (1 << (expBits + sigBits)) - 1;
  const e = usmolExponent(approx, sigBits);
  const z = use32BitFfs
    ? ffs32(Number(randWord64 & 0xffffffffn))
    : ffs64(randWord64);
  const inc = z >= e ? 1 : 0;
  if (saturate && approx >= maxState) {
    return { next: maxState, z, e, incremented: false, saturated: true, wrapped: false };
  }
  const rawNext = approx + inc;
  const wrapped = !saturate && rawNext > maxState;
  const next = wrapped ? (rawNext & maxState) : rawNext;
  return { next, z, e, incremented: inc === 1, saturated: false, wrapped };
}

// Exact geometric-skip simulation of N events for any (expBits, sigBits) usmol counter
// Uses negative-binomial / geometric waiting time so N = 10^10 runs in microseconds!
export function simulateUsmolFast(N, rng, {
  expBits = 5,
  sigBits = 3,
  saturate = true,
} = {}) {
  const meta = usmolMeta(expBits, sigBits);
  const M = meta.M;
  const maxState = meta.maxState;
  let state = 0;
  let rem = Number(N);

  // Fast exact phase (exp == 0 or exp == 1, probability 1)
  if (rem <= 2 * M) {
    return rem;
  }
  state = 2 * M;
  rem -= 2 * M;

  while (rem > 0) {
    if (saturate && state >= maxState) break;
    const e = state >> sigBits;
    // Probability of incrementing is 2^-(e - 1).
    // Expected wait is 2^(e - 1). Draw geometric wait time W ~ Geo(p).
    const p = Math.pow(2, -(e - 1));
    let wait;
    if (p >= 1e-12) {
      const u = Math.max(1e-16, rng());
      // Number of Bernoulli trials until first success (1-indexed)
      wait = Math.floor(Math.log(u) / Math.log(1 - p)) + 1;
    } else {
      // Exponential approximation for tiny p (p < 1e-12, e >= 41)
      const u = Math.max(1e-16, rng());
      wait = Math.floor(-Math.log(u) / p) + 1;
    }
    if (wait <= rem) {
      rem -= wait;
      if (state >= maxState) {
        if (saturate) break;
        state = 0;
      } else {
        state++;
      }
    } else {
      rem = 0;
    }
  }
  return state;
}

// Exact Markov Chain DP for usmol up to moderate N (e.g., N <= 4096)
export function exactMarkovUsmol(N, expBits = 5, sigBits = 3) {
  const meta = usmolMeta(expBits, sigBits);
  const nStates = meta.maxState + 1;
  let probs = new Float64Array(nStates);
  probs[0] = 1.0;

  for (let step = 0; step < N; step++) {
    const next = new Float64Array(nStates);
    for (let s = 0; s < nStates; s++) {
      const p = probs[s];
      if (p === 0) continue;
      const e = s >> sigBits;
      const pInc = e <= 1 ? 1.0 : Math.pow(2, -(e - 1));
      if (s === meta.maxState) {
        next[s] += p;
      } else {
        next[s + 1] += p * pInc;
        next[s] += p * (1.0 - pInc);
      }
    }
    probs = next;
  }

  let mean = 0;
  let m2 = 0;
  const dist = [];
  for (let s = 0; s < nStates; s++) {
    const p = probs[s];
    if (p <= 0) continue;
    const val = unpackUsmol(s, expBits, sigBits);
    mean += p * val;
    dist.push({ state: s, val, prob: p });
  }
  for (const d of dist) {
    m2 += d.prob * (d.val - mean) * (d.val - mean);
  }
  const sd = Math.sqrt(Math.max(0, m2));
  const rse = N > 0 ? sd / N : 0;
  return { N, mean, sd, rse, bias: mean - N, dist };
}

// Robert Morris (1978) base-b pure logarithmic counter:
// Increment probability when state = v is b^(-v).
// Unbiased estimator E[N] = (b^v - 1) / (b - 1).
export function unpackMorris(v, base = 2.0) {
  if (v <= 0) return 0;
  return (Math.pow(base, v) - 1.0) / (base - 1.0);
}

export function simulateMorrisFast(N, rng, base = 2.0, maxState = 255) {
  let v = 0;
  let rem = Number(N);
  while (rem > 0 && v < maxState) {
    const p = Math.pow(base, -v);
    if (p >= 1) {
      v++;
      rem--;
      continue;
    }
    const u = Math.max(1e-16, rng());
    const wait = p > 1e-9
      ? Math.floor(Math.log(u) / Math.log(1 - p)) + 1
      : Math.floor(-Math.log(u) / p) + 1;
    if (wait <= rem) {
      rem -= wait;
      v++;
    } else {
      rem = 0;
    }
  }
  return v;
}

// Redis 8-bit LFU (from Redis server.c LFULogIncr):
// Initial counter is LFU_INIT_VAL = 5.
// p = 1.0 / (max(0, counter - 5) * factor + 1)
export function simulateRedisLfuFast(N, rng, factor = 10, initVal = 5, maxState = 255) {
  let c = initVal;
  let rem = Number(N);
  while (rem > 0 && c < maxState) {
    const baseval = Math.max(0, c - 5);
    const invP = baseval * factor + 1;
    const p = 1.0 / invP;
    if (p >= 1) {
      c++;
      rem--;
      continue;
    }
    const u = Math.max(1e-16, rng());
    const wait = Math.floor(Math.log(u) / Math.log(1 - p)) + 1;
    if (wait <= rem) {
      rem -= wait;
      c++;
    } else {
      rem = 0;
    }
  }
  return c;
}

// Invert Redis LFU expected value: sum_{k=5}^{c-1} ( (k-5)*factor + 1 )
export function expectedRedisLfuHits(c, factor = 10, initVal = 5) {
  if (c <= initVal) return 0;
  let total = 0;
  for (let k = initVal; k < c; k++) {
    total += Math.max(0, k - 5) * factor + 1;
  }
  return total;
}

export function multiTrialCurve(Ns, trials, kind, opts = {}) {
  const rng = makeMulberry32(opts.seed || 20261203);
  return Ns.map((N) => {
    const vals = [];
    for (let t = 0; t < trials; t++) {
      if (kind === "usmol") {
        const s = simulateUsmolFast(N, rng, opts);
        vals.push(unpackUsmol(s, opts.expBits || 5, opts.sigBits || 3));
      } else if (kind === "morris") {
        const v = simulateMorrisFast(N, rng, opts.base || 2.0, 255);
        vals.push(unpackMorris(v, opts.base || 2.0));
      } else if (kind === "redis_lfu") {
        const c = simulateRedisLfuFast(N, rng, opts.factor ?? 10);
        vals.push(c);
      }
    }
    vals.sort((a, b) => a - b);
    const mean = vals.reduce((a, b) => a + b, 0) / trials;
    const varSum = vals.reduce((a, b) => a + (b - mean) * (b - mean), 0) / trials;
    const sd = Math.sqrt(varSum);
    return {
      N,
      mean,
      sd,
      rse: N > 0 ? sd / N : 0,
      p05: vals[Math.floor(trials * 0.05)],
      p50: vals[Math.floor(trials * 0.50)],
      p95: vals[Math.min(trials - 1, Math.floor(trials * 0.95))],
      min: vals[0],
      max: vals[trials - 1],
    };
  });
}
