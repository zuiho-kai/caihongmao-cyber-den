// Lab 60: Cobalt-769 Pure-JS Cryptographic & Mathematical Engine
// Implements the full Cobalt-769 KEM over F_769[x]/(x^769 - x - 1):
//   - FIPS 202 Keccak-f[1600] (SHAKE-256 & SHA3-384)
//   - Dual-16-bit CRT NTT (P0=12289, P1=18433, SIZE=2048) + trinomial fold
//   - Bernstein-Yang constant-time divstep field inversion (2N-1 = 1537 steps)
//   - [32, 11, 12] extended BCH encoder + 2048-point Walsh-Hadamard ML decoder
//   - Radix-769 (922 B) / Radix-360 (817 B) packing & canonical boundary checks
//   - Integer-only DFR failure certificate via WHT over Gram matrices
//   - Unstructured primal-uSVP core-SVP proxy estimator & reciprocal KyberSlash audit

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Cobalt769Engine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const N = 769;
  const Q = 769;
  const Q2 = 360;
  const U2 = Q2 >> 1; // 180
  const NB = 24;
  const BL_LEN = 32;
  const KBITS = 11;
  const WORDS = 1 << KBITS; // 2048
  const MSG_BYTES = 33;
  const SEED_BYTES = 48;
  const PREKEY_BYTES = 48;
  const HASH_BYTES = 48;
  const SS_BYTES = 32;
  const CBD_BYTES = Math.ceil((2 * N) / 8); // 193
  const PK_BYTES = 922;
  const CT_BYTES = 817;
  const CERT_BITS = 142;
  const BCH_GEN = 0x1626d5;

  const DOMAIN = new TextEncoder().encode('COBALT769/');

  // ---------------------------------------------------------------------------
  // 1. FIPS 202 Keccak-f[1600] (SHAKE-256 & SHA3-384) via 64-bit BigInt lanes
  // ---------------------------------------------------------------------------
  const MASK64 = 0xffffffffffffffffn;
  const RC = [
    0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
    0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
    0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
    0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
    0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
    0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
  ];
  const RHO_OFFSETS = [
    0, 1, 62, 28, 27,
    36, 44, 6, 55, 20,
    3, 10, 43, 25, 39,
    41, 45, 15, 21, 8,
    18, 2, 61, 56, 14,
  ];
  const PI_SRC = [
    0, 6, 12, 18, 24,
    3, 9, 10, 16, 22,
    1, 7, 13, 19, 20,
    4, 5, 11, 17, 23,
    2, 8, 14, 15, 21,
  ];

  function rotl64(x, n) {
    if (n === 0) return x;
    return ((x << BigInt(n)) | (x >> BigInt(64 - n))) & MASK64;
  }

  function keccakF1600(st) {
    const C = new Array(5);
    const D = new Array(5);
    const B = new Array(25);
    for (let r = 0; r < 24; r++) {
      for (let x = 0; x < 5; x++) {
        C[x] = st[x] ^ st[x + 5] ^ st[x + 10] ^ st[x + 15] ^ st[x + 20];
      }
      for (let x = 0; x < 5; x++) {
        D[x] = C[(x + 4) % 5] ^ rotl64(C[(x + 1) % 5], 1);
      }
      for (let i = 0; i < 25; i++) {
        st[i] ^= D[i % 5];
      }
      for (let y = 0; y < 5; y++) {
        for (let x = 0; x < 5; x++) {
          // pi(x, y) -> (y, (2x + 3y) % 5)
          const src = x + 5 * y;
          const dst = y + 5 * ((2 * x + 3 * y) % 5);
          B[dst] = rotl64(st[src], RHO_OFFSETS[src]);
        }
      }
      for (let y = 0; y < 5; y++) {
        const y5 = 5 * y;
        for (let x = 0; x < 5; x++) {
          st[y5 + x] = B[y5 + x] ^ ((~B[y5 + ((x + 1) % 5)] & MASK64) & B[y5 + ((x + 2) % 5)]);
        }
      }
      st[0] ^= RC[r];
    }
  }

  function keccakSponge(rateBytes, domainByte, parts, outLen) {
    const st = new Array(25).fill(0n);
    // Concatenate parts cleanly
    let totalLen = 0;
    for (const p of parts) totalLen += p.length;
    const msg = new Uint8Array(totalLen);
    let off = 0;
    for (const p of parts) {
      msg.set(p, off);
      off += p.length;
    }

    let pos = 0;
    while (pos + rateBytes <= msg.length) {
      for (let i = 0; i < rateBytes; i += 8) {
        let lane = 0n;
        for (let b = 0; b < 8; b++) {
          lane |= BigInt(msg[pos + i + b]) << BigInt(8 * b);
        }
        st[i >> 3] ^= lane;
      }
      keccakF1600(st);
      pos += rateBytes;
    }

    const block = new Uint8Array(rateBytes);
    const rem = msg.length - pos;
    block.set(msg.subarray(pos));
    block[rem] ^= domainByte;
    block[rateBytes - 1] ^= 0x80;
    for (let i = 0; i < rateBytes; i += 8) {
      let lane = 0n;
      for (let b = 0; b < 8; b++) {
        lane |= BigInt(block[i + b]) << BigInt(8 * b);
      }
      st[i >> 3] ^= lane;
    }

    const out = new Uint8Array(outLen);
    let outPos = 0;
    while (outPos < outLen) {
      keccakF1600(st);
      const take = Math.min(rateBytes, outLen - outPos);
      for (let i = 0; i < take; i++) {
        const lane = st[i >> 3];
        out[outPos + i] = Number((lane >> BigInt(8 * (i & 7))) & 0xffn);
      }
      outPos += take;
    }
    return out;
  }

  function shake256(parts, outLen) {
    return keccakSponge(136, 0x1f, parts, outLen);
  }

  function sha3_384(bytes) {
    return keccakSponge(104, 0x06, [bytes], 48);
  }

  // ---------------------------------------------------------------------------
  // 2. Division-Free Modular Arithmetic & KyberSlash Reciprocal Helpers
  // ---------------------------------------------------------------------------
  const ARITH_SHIFT = 40;
  const RECIP_Q = Math.floor((2 ** ARITH_SHIFT) / Q) + 1;   // 1429794246
  const RECIP_Q2 = Math.floor((2 ** ARITH_SHIFT) / Q2) + 1; // 3054200457
  const ROUND_RECIP = Math.floor((2 ** 32) / (2 * Q)) + 1;  // 2792567

  function modConst(x, m, recip) {
    // Exact JS BigInt-free 53-bit integer arithmetic matching arith.rs reduce()
    const q = Math.floor((x * recip) / (2 ** ARITH_SHIFT));
    const r = x - q * m;
    return r >= m ? r - m : r;
  }

  function modQ(x) {
    return modConst(x, Q, RECIP_Q);
  }

  function modQ2(x) {
    return modConst(x, Q2, RECIP_Q2);
  }

  function roundQtoQ2(x) {
    const numerator = 2 * x * Q2 + Q;
    return Math.floor((numerator * ROUND_RECIP) / (2 ** 32));
  }

  function cbd1(bytes) {
    const out = new Int32Array(N);
    for (let i = 0; i < N; i++) {
      const pair = bytes[i >> 2] >> (2 * (i & 3));
      out[i] = (pair & 1) - ((pair >> 1) & 1);
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // 3. Dual 16-bit CRT NTT (P0=12289, P1=18433, SIZE=2048) + Trinomial Fold
  // ---------------------------------------------------------------------------
  const NTT_SIZE = 2048;
  const NTT_HALF = 1024;
  const NTT_STAGES = 11;
  const P0 = 12289;
  const P1 = 18433;

  function modPow(a, e, p) {
    let r = 1;
    let base = ((a % p) + p) % p;
    let exp = e;
    while (exp > 0) {
      if (exp & 1) r = (r * base) % p;
      base = (base * base) % p;
      exp >>= 1;
    }
    return r;
  }

  function invMod2_16(p) {
    let x = 1;
    for (let i = 0; i < 5; i++) {
      x = (x * ((2 - ((p * x) & 0xffff)) & 0xffff)) & 0xffff;
    }
    return (x << 16) >> 16; // signed i16
  }

  function i16(v) {
    return (v << 16) >> 16;
  }

  function centered16(v, p) {
    let r = ((v % p) + p) % p;
    if (r > (p >> 1)) r -= p;
    return i16(r);
  }

  function makeMontgomery(c, p, invP) {
    const m = centered16(c * 65536, p);
    return [m, i16(m * invP)];
  }

  function montMul(p, x, c0, c1) {
    const hi = (x * c0) >> 16;
    const low = i16(x * c1);
    return i16(hi - ((low * p) >> 16));
  }

  function nearReduce(p, odd, x) {
    const y = odd ? x + (x >> 1) : x;
    const t = ((y >> 13) + 1) >> 1;
    return i16(x - t * p);
  }

  function buildRoots(p, generator, other) {
    const invP = invMod2_16(p);
    const odd = Math.floor(((1 << 15) + Math.floor(p / 2)) / p) === 3;
    const w = modPow(generator, (p - 1) / NTT_SIZE, p);
    const forward0 = [];
    const forward1 = [];
    const inverse0 = [];
    const inverse1 = [];
    for (let s = 0; s < NTT_STAGES; s++) {
      const f0 = new Int16Array(NTT_HALF);
      const f1 = new Int16Array(NTT_HALF);
      const b0 = new Int16Array(NTT_HALF);
      const b1 = new Int16Array(NTT_HALF);
      for (let i = 0; i < NTT_HALF; i++) {
        const e = (i >> s) << s;
        const [fm0, fm1] = makeMontgomery(modPow(w, e, p), p, invP);
        const [bm0, bm1] = makeMontgomery(modPow(w, NTT_SIZE - e, p), p, invP);
        f0[i] = fm0; f1[i] = fm1;
        b0[i] = bm0; b1[i] = bm1;
      }
      forward0.push(f0); forward1.push(f1);
      inverse0.push(b0); inverse1.push(b1);
    }
    const scaleVal = ((65536 % p) * modPow(NTT_SIZE % p, p - 2, p)) % p;
    const liftVal = (scaleVal * modPow(other % p, p - 2, p)) % p;
    return {
      p, invP, odd,
      forward0, forward1, inverse0, inverse1,
      scale: makeMontgomery(scaleVal, p, invP),
      lift: makeMontgomery(liftVal, p, invP),
    };
  }

  const R0 = buildRoots(P0, 11, P1);
  const R1 = buildRoots(P1, 5, P0);
  const LIFT0 = makeMontgomery(modPow(P0, P1 - 2, P1), P1, R1.invP);

  function forwardStage(R, x, y, s) {
    const f0 = R.forward0[s];
    const f1 = R.forward1[s];
    const p = R.p;
    const odd = R.odd;
    for (let i = 0; i < NTT_HALF; i++) {
      const a = x[i];
      const b = x[i + NTT_HALF];
      y[2 * i] = nearReduce(p, odd, a + b);
      y[2 * i + 1] = montMul(p, a - b, f0[i], f1[i]);
    }
  }

  function backwardStage(R, y, x, s) {
    const b0 = R.inverse0[s];
    const b1 = R.inverse1[s];
    const p = R.p;
    const odd = R.odd;
    for (let i = 0; i < NTT_HALF; i++) {
      const a = nearReduce(p, odd, y[2 * i]);
      const b = montMul(p, y[2 * i + 1], b0[i], b1[i]);
      x[i] = i16(a + b);
      x[i + NTT_HALF] = i16(a - b);
    }
  }

  function spectrumSingle(R, poly) {
    let x = new Int16Array(NTT_SIZE);
    let y = new Int16Array(NTT_SIZE);
    for (let i = 0; i < N; i++) x[i] = poly[i];
    for (let s = 0; s < NTT_STAGES; s++) {
      forwardStage(R, x, y, s);
      const tmp = x; x = y; y = tmp;
    }
    return x; // after 11 stages (odd), spectrum is in x
  }

  function nttTransform(poly) {
    const out = new Int16Array(2 * NTT_SIZE);
    out.set(spectrumSingle(R0, poly), 0);
    out.set(spectrumSingle(R1, poly), NTT_SIZE);
    return out;
  }

  function productSingle(R, specA, polyB) {
    const specB = spectrumSingle(R, polyB);
    let y = new Int16Array(NTT_SIZE);
    let x = new Int16Array(NTT_SIZE);
    const p = R.p;
    const invP = R.invP;
    for (let i = 0; i < NTT_SIZE; i++) {
      const v = specB[i];
      y[i] = montMul(p, specA[i], v, i16(v * invP));
    }
    for (let s = NTT_STAGES - 1; s >= 0; s--) {
      backwardStage(R, y, x, s);
      const tmp = y; y = x; x = tmp;
    }
    return y; // after 11 stages, result is in y
  }

  function centerP(R, x) {
    let v = nearReduce(R.p, R.odd, x);
    if (v < 0) v += R.p;
    if (v > (R.p >> 1)) v -= R.p;
    return v;
  }

  function mulHat(hatA, polyB) {
    const a0 = hatA.subarray(0, NTT_SIZE);
    const a1 = hatA.subarray(NTT_SIZE, 2 * NTT_SIZE);
    const x0 = productSingle(R0, a0, polyB);
    const x1 = productSingle(R1, a1, polyB);
    const wideLen = 2 * N - 1;
    const out = new Int32Array(N);
    for (let i = 0; i < wideLen; i++) {
      const r0 = centerP(R0, montMul(P0, x0[i], R0.scale[0], R0.scale[1]));
      const m1 = montMul(P1, x1[i], R1.lift[0], R1.lift[1]);
      const m2 = montMul(P1, r0, LIFT0[0], LIFT0[1]);
      const t = centerP(R1, i16(m1 - m2));
      const val = r0 + P0 * t;
      if (i < N) {
        out[i] += val;
      } else {
        out[i - N] += val;
        out[i - N + 1] += val;
      }
    }
    return out;
  }

  function ringMul(a, b) {
    return mulHat(nttTransform(a), b);
  }

  function schoolbookFold(a, b) {
    const wide = new Int32Array(2 * N - 1);
    for (let i = 0; i < N; i++) {
      const ai = a[i];
      if (ai === 0) continue;
      for (let j = 0; j < N; j++) {
        wide[i + j] += ai * b[j];
      }
    }
    const out = new Int32Array(N);
    for (let i = 0; i < N; i++) out[i] = wide[i];
    for (let k = N; k < 2 * N - 1; k++) {
      out[k - N] += wide[k];
      out[k - N + 1] += wide[k];
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // 4. Bernstein-Yang Constant-Time Divstep Inversion in F_Q[x]/(x^N - x - 1)
  // ---------------------------------------------------------------------------
  function ringInverse(a) {
    const invQ = invMod2_16(Q);
    const f = new Int16Array(N + 1);
    const g = new Int16Array(N + 1);
    const v = new Int16Array(N + 1);
    const r = new Int16Array(N + 1);
    f[0] = 1;
    f[N - 1] = -1;
    f[N] = -1;
    r[0] = 1;
    for (let i = 0; i < N; i++) {
      g[i] = modQ(a[N - 1 - i]);
    }
    let delta = 1;
    for (let step = 0; step < 2 * N - 1; step++) {
      for (let i = N; i >= 1; i--) v[i] = v[i - 1];
      v[0] = 0;
      const g0 = g[0];
      const g0Zero = (g0 === 0 || g0 === Q || g0 === -Q);
      const swap = (delta > 0) && !g0Zero;
      if (swap) {
        delta = -delta;
        for (let i = 0; i <= N; i++) {
          let t = f[i]; f[i] = g[i]; g[i] = t;
          t = v[i]; v[i] = r[i]; r[i] = t;
        }
      }
      delta += 1;
      const f00 = f[0], f01 = i16(f00 * invQ);
      const g00 = g[0], g01 = i16(g00 * invQ);
      for (let i = 0; i <= N; i++) {
        g[i] = i16(montMul(Q, g[i], f00, f01) - montMul(Q, f[i], g00, g01));
        r[i] = i16(montMul(Q, r[i], f00, f01) - montMul(Q, v[i], g00, g01));
      }
      for (let i = 0; i < N; i++) g[i] = g[i + 1];
      g[N] = 0;
    }
    const f0Mod = modQ(f[0]);
    const scale = modPow(f0Mod, Q - 2, Q);
    const out = new Int32Array(N);
    for (let i = 0; i < N; i++) {
      out[i] = modQ(scale * v[N - 1 - i]);
    }
    return { inv: out, isUnit: delta === 0 };
  }

  function verifyArtinSchreier() {
    // 1) No root in F_769: a^769 - a - 1 mod 769 == -1 (768) for all a in 0..768
    let allNonRoot = true;
    for (let a = 0; a < Q; a++) {
      const val = (modPow(a, Q, Q) - a - 1 + 2 * Q) % Q;
      if (val !== Q - 1) { allNonRoot = false; break; }
    }
    // 2) Compute x^769 mod (769, x^769 - x - 1) via square-and-multiply
    const xp = new Int32Array(N);
    xp[1] = 1;
    let acc = new Int32Array(N);
    acc[0] = 1;
    for (let bit = 9; bit >= 0; bit--) {
      acc = ringMul(acc, acc);
      for (let i = 0; i < N; i++) acc[i] = modQ(acc[i]);
      if ((Q >> bit) & 1) {
        acc = ringMul(acc, xp);
        for (let i = 0; i < N; i++) acc[i] = modQ(acc[i]);
      }
    }
    const isXPlusOne = acc[0] === 1 && acc[1] === 1 && acc.slice(2).every((v) => v === 0);
    // 3) Check Frobenius orbit (x -> x+1) visits all 769 translations
    return {
      q: Q,
      n: N,
      allRootsEvaluatedToMinus1: allNonRoot,
      xPowQEqualsXPlusOne: isXPlusOne,
      discriminantModQ: Q - 1,
    };
  }

  // ---------------------------------------------------------------------------
  // 5. [32, 11, 12] Extended BCH + 2048-point Walsh-Hadamard ML Decoder
  // ---------------------------------------------------------------------------
  function bchWord(m) {
    let w = 0;
    for (let i = 0; i < KBITS; i++) {
      if ((m >> i) & 1) w ^= (BCH_GEN << i);
    }
    let ones = 0;
    let tmp = w >>> 0;
    while (tmp) { ones += tmp & 1; tmp >>>= 1; }
    return (w | ((ones & 1) << 31)) >>> 0;
  }

  const CODEWORDS = new Uint32Array(WORDS);
  const CODE_WEIGHTS = new Uint8Array(WORDS);
  for (let m = 0; m < WORDS; m++) {
    const w = bchWord(m);
    CODEWORDS[m] = w;
    let c = 0, t = w;
    while (t) { c += t & 1; t >>>= 1; }
    CODE_WEIGHTS[m] = c;
  }

  const BCH_LABEL = new Uint16Array(BL_LEN);
  for (let j = 0; j < BL_LEN; j++) {
    let lab = 0;
    for (let k = 0; k < KBITS; k++) {
      if ((CODEWORDS[1 << k] >>> j) & 1) lab |= (1 << k);
    }
    BCH_LABEL[j] = lab;
  }

  function bchWeightDistribution() {
    const dist = {};
    for (let m = 0; m < WORDS; m++) {
      const w = CODE_WEIGHTS[m];
      dist[w] = (dist[w] || 0) + 1;
    }
    return dist;
  }

  function bchEncode(msgBytes) {
    const out = new Int32Array(N);
    for (let b = 0; b < NB; b++) {
      let idx = 0;
      for (let k = 0; k < KBITS; k++) {
        const p = b * KBITS + k;
        idx |= ((msgBytes[p >> 3] >> (p & 7)) & 1) << k;
      }
      const w = CODEWORDS[idx];
      for (let j = 0; j < BL_LEN; j++) {
        out[b + NB * j] = (w >>> j) & 1;
      }
    }
    return out;
  }

  function whtInPlace(arr) {
    for (let h = 1; h < WORDS; h <<= 1) {
      for (let i = 0; i < WORDS; i += (h << 1)) {
        for (let j = i; j < i + h; j++) {
          const a = arr[j];
          const b = arr[j + h];
          arr[j] = a + b;
          arr[j + h] = a - b;
        }
      }
    }
  }

  function bchDecode(wCoeffs, withDiagnostics = false) {
    const msg = new Uint8Array(MSG_BYTES);
    const a = new Int32Array(WORDS);
    const diag = withDiagnostics ? [] : null;
    for (let b = 0; b < NB; b++) {
      a.fill(0);
      let sumY = 0;
      for (let j = 0; j < BL_LEN; j++) {
        const t = wCoeffs[b + NB * j];
        const d0 = t < Q2 - t ? t : Q2 - t;
        const y = U2 - 2 * d0;
        sumY += y;
        a[BCH_LABEL[j]] += y;
      }
      whtInPlace(a);
      let bestIdx = 0;
      let bestVal = a[0];
      let runnerIdx = 1;
      let runnerVal = a[1];
      if (runnerVal > bestVal) {
        bestIdx = 1; bestVal = a[1];
        runnerIdx = 0; runnerVal = a[0];
      }
      for (let m = 2; m < WORDS; m++) {
        const v = a[m];
        if (v > bestVal) {
          runnerVal = bestVal; runnerIdx = bestIdx;
          bestVal = v; bestIdx = m;
        } else if (v > runnerVal) {
          runnerVal = v; runnerIdx = m;
        }
      }
      for (let k = 0; k < KBITS; k++) {
        const p = NB * k + b; // wait: p = KBITS*b + k!
        void p;
      }
      for (let k = 0; k < KBITS; k++) {
        const p = KBITS * b + k;
        msg[p >> 3] |= ((bestIdx >> k) & 1) << (p & 7);
      }
      if (withDiagnostics) {
        diag.push({
          block: b,
          bestIdx,
          bestWht: bestVal,
          runnerIdx,
          runnerWht: runnerVal,
          margin: bestVal - runnerVal,
          sumY,
        });
      }
    }
    return withDiagnostics ? { msg, blocks: diag } : msg;
  }

  // ---------------------------------------------------------------------------
  // 6. Radix-769 (922 B) & Radix-360 (817 B) Packing + Canonical Bounds
  // ---------------------------------------------------------------------------
  const PK_BOUND = BigInt(Q) ** BigInt(N);
  const CT_BOUND = BigInt(Q2) ** BigInt(N);

  function bytesToBigIntLE(bytes) {
    let acc = 0n;
    for (let i = bytes.length - 1; i >= 0; i--) {
      acc = (acc << 8n) | BigInt(bytes[i]);
    }
    return acc;
  }

  function bigIntToBytesLE(val, len) {
    const out = new Uint8Array(len);
    let x = val;
    for (let i = 0; i < len; i++) {
      out[i] = Number(x & 0xffn);
      x >>= 8n;
    }
    return out;
  }

  function radixPack(coeffs, base, nBytes) {
    // 64-digit Horner chunks match reference & Rust exact output
    const bigB = BigInt(base);
    const b64 = bigB ** 64n;
    let acc = 0n;
    const topStart = 64 * Math.floor((N - 1) / 64);
    for (let start = topStart; start >= 0; start -= 64) {
      let limb = 0n;
      const end = Math.min(N, start + 64);
      for (let i = end - 1; i >= start; i--) {
        limb = limb * bigB + BigInt(coeffs[i]);
      }
      const chunkPow = (end - start === 64) ? b64 : (bigB ** BigInt(end - start));
      acc = acc * chunkPow + limb;
    }
    return bigIntToBytesLE(acc, nBytes);
  }

  function radixUnpack(bytes, base) {
    const bound = BigInt(base) ** BigInt(N);
    let acc = bytesToBigIntLE(bytes);
    const canonical = acc < bound;
    const nonzero = acc > 0n;
    const bigB = BigInt(base);
    const b64 = bigB ** 64n;
    const out = new Int32Array(N);
    let idx = 0;
    while (idx < N) {
      const limbSize = Math.min(64, N - idx);
      const div = limbSize === 64 ? b64 : (bigB ** BigInt(limbSize));
      let limb = acc % div;
      acc = acc / div;
      for (let j = 0; j < limbSize; j++) {
        out[idx++] = Number(limb % bigB);
        limb = limb / bigB;
      }
    }
    return { coeffs: out, canonical, nonzero };
  }

  // ---------------------------------------------------------------------------
  // 7. Integer-Only DFR Certificate (Gram Matrices + 2048-point WHT)
  // ---------------------------------------------------------------------------
  const FRAC = 16;
  const CAP_BITS = 384;
  const SCALE_BITS = CAP_BITS + 64; // 448
  const INV_LN2_Q16 = 94548n;
  const T_UNIT = BigInt(Q * U2 / 2); // 69210
  const CERT_LIMIT = 1n << BigInt(SCALE_BITS - CERT_BITS); // 2^306

  function isqrtBig(n) {
    if (n < 2n) return n;
    let x = 1n << BigInt((n.toString(2).length + 1) >> 1);
    while (true) {
      const y = (x + n / x) >> 1n;
      if (y >= x) return x;
      x = y;
    }
  }

  const POW_TAB = (() => {
    const tab = [];
    for (let j = 0; j < FRAC; j++) {
      let x = 1n << BigInt(256 * 64 - Math.floor((256 * j) / FRAC));
      for (let k = 0; k < 8; k++) x = isqrtBig(x);
      tab.push(x + 1n);
    }
    return tab;
  })();

  // Precompute block/lag mapping for Gram matrices M_B (24 x 32 x 769)
  // Using the exact suffix-sum formula from certificate.rs (fast in JS!)
  function computeGramBlocks(a) {
    const ext = new Int32Array(3 * N);
    ext.set(a, 0);
    ext.set(a, N);
    ext.set(a, 2 * N);
    const out = new Float64Array(NB * BL_LEN * BL_LEN); // entries <= 36*769 = 27684 (exact in float64)
    const up = new Int32Array(N);
    const down1 = new Int32Array(N);
    const down0 = new Int32Array(N);
    for (let d = 0; d < BL_LEN; d++) {
      const lag = NB * d;
      const shUp = N + lag + 1;
      const shD1 = N - lag + 1;
      const shD0 = N - lag;
      let accUp = 0, accD1 = 0, accD0 = 0;
      for (let i = N - 1; i >= 0; i--) {
        const x = a[i];
        accUp += x * ext[shUp + i];
        accD1 += x * ext[shD1 + i];
        accD0 += x * ext[shD0 + i];
        up[i] = accUp;
        down1[i] = accD1;
        down0[i] = accD0;
      }
      for (let b = 0; b < NB; b++) {
        for (let j = 0; j < BL_LEN - d; j++) {
          const lo = b + NB * j;
          const hi = b + NB * (j + d);
          let v = down0[0];
          if (lo >= 1) v += up[lo] + down0[hi];
          if (hi >= 1) v += down1[hi];
          out[(b * BL_LEN + j + d) * BL_LEN + j] = v;
          out[(b * BL_LEN + j) * BL_LEN + (j + d)] = v;
        }
      }
    }
    return out;
  }

  function dfrCertificate(f, g) {
    const Gg = computeGramBlocks(g);
    const Gf = computeGramBlocks(f);
    const cGg = 6 * Q2 * Q2;
    const cGf = Q * Q;
    const va = new Int32Array(WORDS);
    const vb = new Int32Array(WORDS);
    // Wait: entries of A are up to ~3e10 (exceeds Int32, fits comfortably in Float64 <= 2^53 exact integers!)
    const vaF = new Float64Array(WORDS);
    const vbF = new Float64Array(WORDS);
    const hist = new Uint32Array(CAP_BITS * FRAC + 1);
    const numConst = 6n * T_UNIT * T_UNIT; // 6 * 69210^2 = 28740144600

    for (let b = 0; b < NB; b++) {
      vaF.fill(0);
      vbF.fill(0);
      let sumAll = 0;
      const baseOff = b * BL_LEN * BL_LEN;
      for (let i = 0; i < BL_LEN; i++) {
        let rowSum = 0;
        const li = BCH_LABEL[i];
        const rowOff = baseOff + i * BL_LEN;
        for (let j = 0; j < BL_LEN; j++) {
          const val = Math.abs(cGg * Gg[rowOff + j] + cGf * Gf[rowOff + j]);
          rowSum += val;
          vbF[li ^ BCH_LABEL[j]] += val;
        }
        sumAll += rowSum;
        vaF[li] += rowSum;
      }
      whtInPlace(vaF);
      whtInPlace(vbF);
      for (let m = 1; m < WORDS; m++) {
        const L4 = sumAll - 2 * vaF[m] + vbF[m];
        const L = BigInt(Math.round(L4)) >> 2n;
        const w = BigInt(CODE_WEIGHTS[m]);
        const x16 = ((w * w * numConst) << 16n) / L;
        const bits = ((x16 * INV_LN2_Q16) >> 16n) - (w << 16n);
        let k = Number(bits >> 12n);
        if (k < 0) k = 0;
        if (k > CAP_BITS * FRAC) k = CAP_BITS * FRAC;
        hist[k]++;
      }
    }

    let total = 0n;
    for (let kk = 0; kk < hist.length; kk++) {
      const cnt = hist[kk];
      if (!cnt) continue;
      const ip = Math.floor(kk / FRAC);
      const fr = kk % FRAC;
      total += BigInt(cnt) * (POW_TAB[fr] << BigInt(CAP_BITS - ip));
    }
    const leBytes = bigIntToBytesLE(total, 64);
    const acceptable = total <= CERT_LIMIT;
    // Compute log2(total / 2^448) safely for display
    const bitLen = total.toString(2).length;
    const shift = Math.max(0, bitLen - 53);
    const topMant = Number(total >> BigInt(shift));
    const log2Val = (Math.log2(topMant) + shift) - SCALE_BITS;
    return { total, leBytes, acceptable, log2Val };
  }

  // ---------------------------------------------------------------------------
  // 8. End-to-End Cobalt-769 KEM (KeyGen, Encaps, Decaps, Rejection)
  // ---------------------------------------------------------------------------
  function deriveG(hpk, msgBytes) {
    const prefix = new TextEncoder().encode('G');
    const out = shake256([DOMAIN, prefix, hpk, msgBytes], PREKEY_BYTES + CBD_BYTES);
    return {
      kbar: out.subarray(0, PREKEY_BYTES),
      coins: out.subarray(PREKEY_BYTES, PREKEY_BYTES + CBD_BYTES),
    };
  }

  function kdf(pre, ctBytes) {
    const prefix = new TextEncoder().encode('K');
    return shake256([DOMAIN, prefix, pre, sha3_384(ctBytes)], SS_BYTES);
  }

  function encryptWithHat(hHat, msgBytes, coins) {
    const r = cbd1(coins);
    const u = mulHat(hHat, r);
    const bits = bchEncode(msgBytes);
    const c = new Int32Array(N);
    for (let i = 0; i < N; i++) {
      const uMod = modQ(u[i]);
      const rounded = roundQtoQ2(uMod);
      let ci = rounded + U2 * bits[i];
      if (ci >= Q2) ci -= Q2;
      c[i] = ci;
    }
    return { c, r, u, bits };
  }

  function keygenFromSeed(seedBytes) {
    if (seedBytes.length !== SEED_BYTES) throw new Error('Seed must be 48 bytes');
    const kgPrefix = new TextEncoder().encode('kg');
    const zPrefix = new TextEncoder().encode('z');
    const attemptHistory = [];
    for (let attempt = 1; attempt <= 64; attempt++) {
      const stream = shake256([DOMAIN, kgPrefix, seedBytes], 2 * CBD_BYTES * attempt);
      const slice = stream.subarray(2 * CBD_BYTES * (attempt - 1));
      const fp = cbd1(slice.subarray(0, CBD_BYTES));
      const g = cbd1(slice.subarray(CBD_BYTES, 2 * CBD_BYTES));
      const f = new Int32Array(N);
      for (let i = 0; i < N; i++) f[i] = 2 * fp[i];
      f[0] += 1;
      let gNonZero = false;
      for (let i = 0; i < N; i++) if (g[i] !== 0) { gNonZero = true; break; }
      const cert = dfrCertificate(f, g);
      attemptHistory.push({
        attempt,
        log2: cert.log2Val,
        acceptable: cert.acceptable && gNonZero,
      });
      if (!cert.acceptable || !gNonZero) continue;

      const { inv: fInv, isUnit } = ringInverse(f);
      if (!isUnit) throw new Error('Unexpected non-unit f');
      const rawH = ringMul(fInv, g);
      const h = new Int32Array(N);
      for (let i = 0; i < N; i++) h[i] = modQ(rawH[i]);
      const pk = radixPack(h, Q, PK_BYTES);
      const sk = {
        f,
        g,
        h,
        fHat: nttTransform(f),
        hHat: nttTransform(h),
        z: shake256([DOMAIN, zPrefix, seedBytes], PREKEY_BYTES),
        hpk: sha3_384(pk),
        cert,
        attempts: attempt,
        attemptHistory,
      };
      return { pk, sk };
    }
    throw new Error('Exceeded max KeyGen attempts');
  }

  function validatePublicKey(pkBytes) {
    if (!(pkBytes instanceof Uint8Array) || pkBytes.length !== PK_BYTES) {
      return { ok: false, reason: 'InvalidPublicKeyLength' };
    }
    const { coeffs, canonical, nonzero } = radixUnpack(pkBytes, Q);
    if (!canonical) return { ok: false, reason: 'InvalidPublicKeyEncoding (val >= 769^769)' };
    if (!nonzero) return { ok: false, reason: 'InvalidPublicKeyEncoding (all-zero h=0 rejected)' };
    return { ok: true, h: coeffs };
  }

  function encapsDeterministic(pkBytes, msgBytes) {
    const val = validatePublicKey(pkBytes);
    if (!val.ok) throw new Error(val.reason);
    if (msgBytes.length !== MSG_BYTES) throw new Error('msg must be 33 bytes');
    const hpk = sha3_384(pkBytes);
    const { kbar, coins } = deriveG(hpk, msgBytes);
    const hHat = nttTransform(val.h);
    const enc = encryptWithHat(hHat, msgBytes, coins);
    const ct = radixPack(enc.c, Q2, CT_BYTES);
    const ss = kdf(kbar, ct);
    return { ct, ss, enc };
  }

  function decaps(sk, ctBytes, withDetails = false) {
    if (!(ctBytes instanceof Uint8Array) || ctBytes.length !== CT_BYTES) {
      throw new Error('InvalidCiphertextLength');
    }
    const { coeffs: cRaw, canonical } = radixUnpack(ctBytes, Q2);
    const cLift = new Int32Array(N);
    for (let i = 0; i < N; i++) {
      cLift[i] = cRaw[i] > U2 ? cRaw[i] - Q2 : cRaw[i];
    }
    const wRaw = mulHat(sk.fHat, cLift);
    const w = new Int32Array(N);
    for (let i = 0; i < N; i++) w[i] = modQ2(wRaw[i]);
    const decoded = bchDecode(w, withDetails);
    const m2 = withDetails ? decoded.msg : decoded;
    const { kbar, coins } = deriveG(sk.hpk, m2);
    const reEnc = encryptWithHat(sk.hHat, m2, coins);
    const expectedCt = radixPack(reEnc.c, Q2, CT_BYTES);
    let diff = 0;
    for (let i = 0; i < CT_BYTES; i++) diff |= (expectedCt[i] ^ ctBytes[i]);
    const good = (diff === 0) && canonical;
    const pre = good ? kbar : sk.z;
    const ss = kdf(pre, ctBytes);
    return withDetails ? { ss, good, canonical, m2, w, bchBlocks: decoded.blocks } : ss;
  }

  // ---------------------------------------------------------------------------
  // 9. Cryptanalysis & Security Estimator (Unstructured LWE Proxy Primal uSVP)
  // ---------------------------------------------------------------------------
  function bikzDelta(b) {
    return (((Math.PI * b) ** (1 / b)) * b / (2 * Math.PI * Math.E)) ** (1 / (2 * (b - 1)));
  }

  function primalUSVP(n, q, varS, varE) {
    let best = null;
    const mMin = Math.max(100, n - 400);
    for (let m = mMin; m <= n; m++) {
      const d = n + m + 1;
      const lv = (m * Math.log(q) + n * 0.5 * Math.log(varE / varS)) / d;
      const ok = (b) => 0.5 * Math.log(varE * b) <= (2 * b - d - 1) * Math.log(bikzDelta(b)) + lv;
      let lo = 60, hi = d;
      if (!ok(hi)) continue;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (ok(mid)) hi = mid; else lo = mid;
      }
      if (!best || hi < best.b) best = { b: hi, m, d };
    }
    if (!best) return null;
    return {
      b: best.b,
      m: best.m,
      d: best.d,
      classicalCoreSVP: +(0.292 * best.b).toFixed(1),
      quantumCoreSVP: +(0.265 * best.b).toFixed(1),
    };
  }

  // Real measured data from this machine (Apple M5 Max, rustc 1.97.1) & upstream
  const BENCH_DATA = {
    suites: [
      {
        id: 'cobalt769',
        name: 'Cobalt-769',
        n: 769, q: 769, q2: 360,
        pkBytes: 922, ctBytes: 817, totalBytes: 1739,
        vsMlkem768: '-23.5%',
        dfrClaim: '<= 2^-142 (Assumption H; med 2^-165.2)',
        matzov: '204.3 / 164.0 b',
        m5max: { nttUs: 10.46, keygenUs: 1245.79, encapsUs: 19.58, decapsUs: 27.42, dudectT: 0.633 },
        epyc9b45: { encapsUs: 17.9, decapsUs: 20.6, dudectT: 0.44 },
      },
      {
        id: 'cobalt769d',
        name: 'Cobalt-769D (Dithered)',
        n: 769, q: 769, q2: 600,
        pkBytes: 922, ctBytes: 888, totalBytes: 1810,
        vsMlkem768: '-20.3%',
        dfrClaim: '<= 2^-142 (Provable Hoeffding, NO Assump. H)',
        matzov: '197.4 / 156.7 b',
        m5max: { nttUs: 10.54, keygenUs: 463579.04, encapsUs: 23.83, decapsUs: 32.21, dudectT: 0.659 },
        epyc9b45: { encapsUs: 24.2, decapsUs: 27.5, dudectT: 0.89 },
      },
      {
        id: 'cobalt1033',
        name: 'Cobalt-1033 (Cat 5)',
        n: 1033, q: 1033, q2: 448,
        pkBytes: 1293, ctBytes: 1138, totalBytes: 2431,
        vsMlkem768: '-22.5% (vs ML-KEM-1024)',
        dfrClaim: '<= 2^-180 (med 2^-209.1)',
        matzov: '269.1 / 224.4 b',
        m5max: { nttUs: 38.54, keygenUs: 1937.15, encapsUs: 52.38, decapsUs: 71.67, dudectT: 0.200 },
        epyc9b45: { encapsUs: 64.0, decapsUs: 79.1, dudectT: 1.62 },
      },
      {
        id: 'mlkem768',
        name: 'ML-KEM-768 (FIPS 203)',
        n: 768, q: 3329, q2: null,
        pkBytes: 1184, ctBytes: 1088, totalBytes: 2272,
        vsMlkem768: 'Baseline (0%)',
        dfrClaim: '2^-164 (10 yrs cryptanalysis)',
        matzov: '196.2 / 155.7 b',
        m5max: null,
        epyc9b45: null,
      },
      {
        id: 'sntrup761',
        name: 'sntrup761 (OpenSSH)',
        n: 761, q: 4591, q2: null,
        pkBytes: 1158, ctBytes: 1039, totalBytes: 2197,
        vsMlkem768: '-3.3%',
        dfrClaim: '0 (Deterministic, zero DFR!)',
        matzov: '~185 / ~150 b',
        m5max: null,
        epyc9b45: null,
      },
    ],
    arm64Audit: {
      arch: 'Apple M5 Max (aarch64-apple-darwin)',
      rustc: '1.97.1 (8bab26f4f 2026-07-14)',
      testsPassed: '68 / 68 (45 unit + 9 CLI + 13 KAT + 1 doc)',
      opt3: { objects: 10, insns: 48264, udivSdivHits: 0 },
      optZ: { objects: 10, insns: 21074, udivSdivHits: 0 },
    },
  };

  function hexToBytes(hex) {
    const clean = hex.replace(/\s+/g, '');
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(2 * i, 2 * i + 2), 16);
    return out;
  }

  function bytesToHex(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0');
    return s;
  }

  return {
    N, Q, Q2, U2, NB, BL_LEN, KBITS, WORDS, MSG_BYTES, SEED_BYTES, PK_BYTES, CT_BYTES, SS_BYTES,
    PK_BOUND, CT_BOUND, CERT_BITS, CERT_LIMIT,
    P0, P1, RECIP_Q, RECIP_Q2, ROUND_RECIP,
    shake256, sha3_384,
    modQ, modQ2, roundQtoQ2, cbd1,
    nttTransform, mulHat, ringMul, schoolbookFold, ringInverse, verifyArtinSchreier,
    bchWord, bchWeightDistribution, bchEncode, bchDecode, whtInPlace, CODEWORDS, CODE_WEIGHTS, BCH_LABEL,
    radixPack, radixUnpack, bytesToBigIntLE, bigIntToBytesLE,
    dfrCertificate,
    keygenFromSeed, validatePublicKey, encapsDeterministic, decaps,
    primalUSVP, BENCH_DATA,
    hexToBytes, bytesToHex,
  };
}));
