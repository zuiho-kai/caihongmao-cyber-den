// fp_engine.mjs — Pure-JS 1:1 implementation of Russ Cox's `fp` / Zig PR #37793 (tiehuis/zig-fp)
// Grounded directly in fp.zig & pow10_f64.zig (Unrounded numbers, uscale carry-skip, Short, Parse, Fixed, Compact Pow10)

import {
  POW10_MIN,
  POW10_MAX,
  COMPACT_BLOCK_SIZE,
  COMPACT_CORRECTION_BITS,
  COMPACT_CORRECTION_BIAS,
  POW10_COMPACT,
  POW10_CORRECTIONS,
  POW10_FULL,
} from './pow10_f64_data.mjs';

export const MASK64 = (1n << 64n) - 1n;
export const MASK128 = (1n << 128n) - 1n;
export const POW10_U64 = Array.from({ length: 20 }, (_, i) => 10n ** BigInt(i));
export const MIN_NORMAL_EXP_F64 = -1022 - 63; // -1085
export const MAX_SUBNORMAL_EXP_F64 = 52 - (-1022); // 1074

// Mod-2^64 multiplicative inverses for Dragonbox/fp trimZeros
export const INV5 = 0xcccccccccccccccdn;
export const INV5P2 = 0x8f5c28f5c28f5c29n;
export const INV5P4 = 0xd288ce703afb7e91n;
export const INV5P8 = 0xc767074b22e90e21n;

export const ZIG_BENCHMARKS = [
  { label: 'f64 Shortest (ReleaseFast)', fpFmt: 14.49, fpParse: 16.50, stdFmt: 28.64, stdParse: 19.09, zmijFmt: 16.51 },
  { label: 'f64 Shortest (ReleaseSafe)', fpFmt: 18.08, fpParse: 19.67, stdFmt: 35.49, stdParse: 30.04, zmijFmt: 16.84 },
  { label: 'f64 Shortest (ReleaseSmall)', fpFmt: 19.84, fpParse: 45.38, stdFmt: 73.25, stdParse: 54.90, zmijFmt: 20.05 },
  { label: 'f64 Fixed p=10 (ReleaseFast)', fpFmt: 14.34, fpParse: 14.02, stdFmt: 31.76, stdParse: 16.93, zmijFmt: null },
  { label: 'f80 (ReleaseFast)', fpFmt: 131.49, fpParse: 129.79, stdFmt: 259.17, stdParse: 1193979.60, zmijFmt: null },
  { label: 'f128 (ReleaseFast)', fpFmt: 149.48, fpParse: 120.47, stdFmt: 220.73, stdParse: 1117267.61, zmijFmt: null },
];

export const ZIG_SIZE_DATA = {
  prDiff: { filesChanged: 20, insertions: 2777, deletions: 4465, mergeDate: '2026-12-02', pr: '#37793' },
  sizes: [
    { engine: 'fp (f64)', smallKiB: 10.6, fastKiB: 23.2 },
    { engine: 'std (Ryu/E-L f64)', smallKiB: 30.4, fastKiB: 45.4 },
    { engine: 'fp (f128)', smallKiB: 20.9, fastKiB: 24.4 },
    { engine: 'std (f128)', smallKiB: 30.8, fastKiB: 43.1 },
  ],
  tableBytes: {
    fullEntries: 696,
    fullBytes: 696 * 16,
    compactAnchorsBytes: POW10_COMPACT.length * 16,
    compactCorrBytes: POW10_CORRECTIONS.length * 4,
    compactTotalBytes: POW10_COMPACT.length * 16 + POW10_CORRECTIONS.length * 4,
  },
};

export function clz64(x) {
  if (x === 0n) return 64;
  return 64 - x.toString(2).length;
}

export function ctz64(x) {
  if (x === 0n) return 64;
  let c = 0;
  let v = x;
  while ((v & 1n) === 0n) {
    v >>= 1n;
    c++;
  }
  return c;
}

export function hex64(x) {
  return '0x' + (x & MASK64).toString(16).padStart(16, '0');
}

export function log10Pow2(x) {
  return Math.floor((x * 78913) / 262144);
}

export function log2Pow10(x) {
  return Math.floor((x * 108853) / 32768);
}

export function skewed(e) {
  return Math.floor((e * 631305 - 261663) / 2097152);
}

// ---------- IEEE-754 float64 Bit Helpers ----------

export function float64ToBits(f) {
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setFloat64(0, f, false);
  return view.getBigUint64(0, false);
}

export function bitsToFloat64(b) {
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setBigUint64(0, b & MASK64, false);
  return view.getFloat64(0, false);
}

export function decomposeBits64(b) {
  const u = b & MASK64;
  const sign = Number((u >> 63n) & 1n);
  const expRaw = Number((u >> 52n) & 0x7ffn);
  const fracRaw = u & ((1n << 52n) - 1n);
  const absU = u & ((1n << 63n) - 1n);
  let kind = 'normal';
  if (absU === 0n) kind = 'zero';
  else if (expRaw === 0x7ff) kind = fracRaw === 0n ? 'inf' : 'nan';
  else if (expRaw === 0) kind = 'subnormal';
  return { bits: u, sign, expRaw, fracRaw, kind, value: bitsToFloat64(u) };
}

export function unpack64(fOrBits) {
  const b = typeof fOrBits === 'bigint' ? (fOrBits & MASK64) : float64ToBits(fOrBits);
  const fracBits = b & ((1n << 52n) - 1n);
  let m = (fracBits << 11n) & MASK64;
  let e = Number((b >> 52n) & 0x7ffn);
  e += MIN_NORMAL_EXP_F64 - 1;
  if (e === MIN_NORMAL_EXP_F64 - 1) {
    e = MIN_NORMAL_EXP_F64;
    const s = clz64(m);
    m = (m << BigInt(s)) & MASK64;
    e -= s;
  } else {
    m |= 1n << 63n;
  }
  return { m, e };
}

export function pack64(n) {
  if ((n.m & (1n << 52n)) === 0n) {
    return n.m & MASK64;
  }
  const exp = n.e + 52 + 1023;
  if (exp >= 2047) {
    return 0x7ff0000000000000n;
  }
  const eb = BigInt(exp) << 52n;
  const mb = n.m & ((1n << 52n) - 1n);
  return eb | mb;
}

// ---------- Unrounded Numbers <x> ----------

export const Unrounded = {
  fromFloat(x) {
    // Only for pedagogical interactive display on modest floats
    const scaled = Math.floor(4 * x);
    const sticky = scaled !== 4 * x ? 1 : 0;
    return BigInt(scaled) | BigInt(sticky);
  },
  nudge(u, sigma) {
    return u + BigInt(sigma);
  },
  div(u, d) {
    const db = BigInt(d);
    return (u / db) | (u & 1n) | (u % db !== 0n ? 1n : 0n);
  },
  floor(u) {
    return u >> 2n;
  },
  roundHalfDown(u) {
    return (u + 1n) >> 2n;
  },
  round(u) {
    return (u + 1n + ((u >> 2n) & 1n)) >> 2n;
  },
  roundHalfUp(u) {
    return (u + 2n) >> 2n;
  },
  ceil(u) {
    return (u + 3n) >> 2n;
  },
  format(u) {
    const n = u >> 2n;
    const half = Number((u >> 1n) & 1n) * 5;
    const plus = (u & 1n) !== 0n ? '+' : '';
    return `⟨${n}.${half}${plus}⟩`;
  },
  bitsInfo(u) {
    return {
      raw: u,
      integer: u >> 2n,
      halfBit: Number((u >> 1n) & 1n),
      stickyBit: Number(u & 1n),
      str: Unrounded.format(u),
      roundings: {
        floor: Unrounded.floor(u),
        roundHalfDown: Unrounded.roundHalfDown(u),
        roundEven: Unrounded.round(u),
        roundHalfUp: Unrounded.roundHalfUp(u),
        ceil: Unrounded.ceil(u),
      },
    };
  },
};

// ---------- Compact & Full Pow10 Table ----------

export function pow10ScaledCompact(e) {
  if (e < POW10_MIN || e > POW10_MAX) {
    throw new RangeError(`pow10 index ${e} out of [${POW10_MIN}, ${POW10_MAX}]`);
  }
  const i = e - POW10_MIN;
  const base = Math.floor(i / COMPACT_BLOCK_SIZE);
  const off = i % COMPACT_BLOCK_SIZE;
  const a = POW10_COMPACT[base];
  if (off === 0) {
    return {
      pm: [a[0], a[1]],
      trace: { e, i, base, off, exactAnchor: true, anchor: a, mult: 1n, shift: 0, adj: 0n, hi: a[0], lo: a[1] },
    };
  }
  const anchorM = (a[0] << 64n) - a[1];
  const mult = off < POW10_U64.length
    ? POW10_U64[off]
    : POW10_U64[Math.floor(off / 2)] * POW10_U64[off - Math.floor(off / 2)];
  const prod = anchorM * mult;
  const bitLen = prod.toString(2).length;
  const shift = Math.max(0, bitLen - 128);
  let m = shift === 0
    ? (prod & MASK128)
    : (((prod + ((1n << BigInt(shift)) - 1n)) >> BigInt(shift)) & MASK128);

  const perWord = 32 / COMPACT_CORRECTION_BITS;
  const corrWord = POW10_CORRECTIONS[Math.floor(i / perWord)] >>> 0;
  const corrShift = (i % perWord) * COMPACT_CORRECTION_BITS;
  const code = BigInt((corrWord >>> corrShift) & ((1 << COMPACT_CORRECTION_BITS) - 1));
  const adj = code - COMPACT_CORRECTION_BIAS;
  if (adj !== 0n) {
    m = (m + adj) & MASK128;
    const lz = 128 - m.toString(2).length;
    if (lz > 0) m = (m << BigInt(lz)) & MASK128;
  }

  let hi = (m >> 64n) & MASK64;
  let lo = m & MASK64;
  if (lo !== 0n) {
    hi = (hi + 1n) & MASK64;
    lo = ((1n << 64n) - lo) & MASK64;
  }
  return {
    pm: [hi, lo],
    trace: { e, i, base, off, exactAnchor: false, anchor: a, mult, shift, code: Number(code), adj, hi, lo },
  };
}

export function pow10Scaled(e, useCompact = false) {
  if (e < POW10_MIN || e > POW10_MAX) {
    throw new RangeError(`pow10 index ${e} out of [${POW10_MIN}, ${POW10_MAX}]`);
  }
  if (!useCompact) return POW10_FULL[e - POW10_MIN];
  return pow10ScaledCompact(e).pm;
}

// ---------- Fast Unrounded Scaling (prescale + uscale) ----------

export function prescale(e, p, lp, useCompact = false) {
  return {
    e,
    p,
    lp,
    pm: pow10Scaled(p, useCompact),
    s: -(e + lp + 3),
  };
}

export function uscaleWithTrace(x, c) {
  const hiMid = x * c.pm[0];
  let hi = (hiMid >> 64n) & MASK64;
  const mid = hiMid & MASK64;
  let sticky = 1n;

  const sLow = c.s & 63;
  const guardMask = (1n << BigInt(sLow)) - 1n;
  const lowGuardZero = (hi & guardMask) === 0n;
  let mid2 = null;
  let borrow = 0n;

  if (lowGuardZero) {
    const mid2Lo = x * c.pm[1];
    mid2 = (mid2Lo >> 64n) & MASK64;
    const diff = (mid - mid2) & MASK64;
    sticky = diff > 1n ? 1n : 0n;
    if (mid < mid2) {
      borrow = 1n;
      hi = (hi - 1n) & MASK64;
    }
  }

  const shifted = c.s >= 64 ? 0n : (hi >> BigInt(c.s));
  const u = shifted | sticky;
  return {
    u,
    trace: {
      x,
      p: c.p,
      s: c.s,
      pmHi: c.pm[0],
      pmLo: c.pm[1],
      hiBeforeFix: (hiMid >> 64n) & MASK64,
      mid,
      guardMask,
      fastPathOmittedSecondMul: !lowGuardZero,
      mid2,
      borrow,
      hiAfterFix: hi,
      sticky,
      unroundedStr: Unrounded.format(u),
    },
  };
}

export function uscale(x, c) {
  return uscaleWithTrace(x, c).u;
}

// ---------- Helper: Digit Counting & Zero Trimming ----------

export function decimalDigitsU64(d) {
  if (d === 0n) return 1;
  const nd = log10Pow2(64 - clz64(d));
  return nd + (d >= POW10_U64[nd] ? 1 : 0);
}

export function trimZeros(d, p) {
  let x = d;
  let exp = p;
  if (x % 10n !== 0n) return { m: x, e: exp, trimmed: 0 };
  let trimmed = 0;
  const rotr64 = (val, k) => ((val >> BigInt(k)) | ((val << BigInt(64 - k)) & MASK64)) & MASK64;
  const check = (inv, k, limit) => {
    const prod = (x * inv) & MASK64;
    const rot = rotr64(prod, k);
    if (rot <= limit) {
      x = rot;
      exp += k;
      trimmed += k;
      return true;
    }
    return false;
  };
  if (!check(INV5, 1, MASK64 / 10n)) return { m: x, e: exp, trimmed };
  check(INV5P8, 8, MASK64 / 100000000n);
  check(INV5P4, 4, MASK64 / 10000n);
  check(INV5P2, 2, MASK64 / 100n);
  check(INV5, 1, MASK64 / 10n);
  return { m: x, e: exp, trimmed };
}

// ---------- Formatting Helpers ----------

function formatExponentStr(p) {
  const sign = p < 0 ? '-' : '';
  return 'e' + sign + Math.abs(p);
}

function formatScientificStr(m, e) {
  const digits = m.toString();
  const nd = digits.length;
  const exp = e + nd - 1;
  const body = nd > 1 ? `${digits[0]}.${digits.slice(1)}` : digits[0];
  return `${body}${formatExponentStr(exp)}`;
}

function formatDecimalStr(m, e) {
  const digits = m.toString();
  const nd = digits.length;
  const w = e + nd;
  if (w <= 0) {
    return '0.' + '0'.repeat(-w) + digits;
  } else if (w < nd) {
    return digits.slice(0, w) + '.' + digits.slice(w);
  } else {
    return digits + '0'.repeat(w - nd);
  }
}

export function formatHexF64(bits, precision = null, upper = false) {
  const u = bits & MASK64;
  const sign = (u >> 63n) !== 0n ? '-' : '';
  const absU = u & ((1n << 63n) - 1n);
  if (absU === 0n) {
    if (!precision) return `${sign}0x0p0`;
    return `${sign}0x0.${'0'.repeat(precision)}p0`;
  }
  const n = unpack64(u);
  let m = n.m >> (63n - 52n);
  let e = n.e + 63;
  const fracDigits = 13;
  if (precision !== null && precision < fracDigits) {
    const drop = 4 * (fracDigits - precision);
    const sticky = (m & ((1n << BigInt(drop - 2)) - 1n)) !== 0n ? 1n : 0n;
    const ur = (m >> BigInt(drop - 2)) | sticky;
    m = Unrounded.round(ur) << BigInt(drop);
    if ((m >> 53n) !== 0n) {
      m >>= 1n;
      e += 1;
    }
  }
  const ctzNibbles = Math.min(fracDigits, Math.floor(ctz64(m) / 4));
  m >>= BigInt(4 * ctzNibbles);
  const nd = fracDigits + 1 - ctzNibbles;
  let hex = m.toString(16).padStart(nd, '0');
  if (upper) hex = hex.toUpperCase();
  const trimmed = hex.slice(1);
  const fracLen = precision !== null ? precision : trimmed.length;
  let fracOut = trimmed;
  if (fracLen > trimmed.length) fracOut = trimmed + '0'.repeat(fracLen - trimmed.length);
  const dot = fracLen > 0 ? '.' + fracOut : '';
  return `${sign}0x${hex[0]}${dot}p${e}`;
}

// ---------- Shortest-Width Printing (Short) ----------

export function shortDecimal(fOrBits, useCompact = false) {
  const b = typeof fOrBits === 'bigint' ? (fOrBits & MASK64) : float64ToBits(fOrBits);
  const info = decomposeBits64(b);
  const signStr = info.sign ? '-' : '';
  if (info.kind === 'zero') {
    return { text: `${signStr}0`, sci: `${signStr}0e0`, m: 0n, e: 0, special: 'zero', info };
  }
  if (info.kind === 'inf') {
    return { text: `${signStr}inf`, sci: `${signStr}inf`, m: 0n, e: 0, special: 'inf', info };
  }
  if (info.kind === 'nan') {
    return { text: 'nan', sci: 'nan', m: 0n, e: 0, special: 'nan', info };
  }

  const n = unpack64(b);
  const mantissaZeroBits = 11;
  let z = mantissaZeroBits;
  let min;
  let p;
  let isSkewed = false;

  if (n.m === (1n << 63n) && n.e > MIN_NORMAL_EXP_F64) {
    isSkewed = true;
    p = -skewed(n.e + z);
    min = n.m - (1n << BigInt(z - 2));
  } else {
    if (n.e < MIN_NORMAL_EXP_F64) {
      z = mantissaZeroBits + (MIN_NORMAL_EXP_F64 - n.e);
    }
    p = -log10Pow2(n.e + z);
    min = n.m - (1n << BigInt(z - 1));
  }
  const max = n.m + (1n << BigInt(z - 1));
  const odd = Number((n.m >> BigInt(z)) & 1n);
  const pre = prescale(n.e, p, log2Pow10(p), useCompact);

  const rMin = uscaleWithTrace(min, pre);
  const rMax = uscaleWithTrace(max, pre);
  const dmin = Unrounded.ceil(Unrounded.nudge(rMin.u, odd));
  const dmax = Unrounded.floor(Unrounded.nudge(rMax.u, -odd));

  let rMid = null;
  let out;
  let decision = '';

  const dDiv10 = dmax / 10n;
  if (dDiv10 * 10n >= dmin) {
    const tz = trimZeros(dDiv10, -(p - 1));
    out = { m: tz.m, e: tz.e };
    decision = `multiple-of-10 (${dDiv10 * 10n} ∈ [${dmin}, ${dmax}]), trimmed ${tz.trimmed + 1} zero(s)`;
  } else if (dmin < dmax) {
    rMid = uscaleWithTrace(n.m, pre);
    const d = Unrounded.round(rMid.u);
    out = { m: d, e: -p };
    decision = `tie-break among ${Number(dmax - dmin + 1n)} candidates via 3rd uscale(m).round() -> ${d}`;
  } else {
    out = { m: dmin, e: -p };
    decision = `unique candidate in [${dmin}, ${dmax}] (2 uscale calls only!)`;
  }

  // Also compute exact neighbors f- and f+ for interval visualization
  const decSci = signStr + formatScientificStr(out.m, out.e);
  const decStd = signStr + formatDecimalStr(out.m, out.e);

  return {
    text: decStd,
    sci: decSci,
    m: out.m,
    e: out.e,
    info,
    unpacked: n,
    trace: {
      z,
      isSkewed,
      p,
      lp: pre.lp,
      s: pre.s,
      odd,
      min,
      max,
      pre,
      uMin: rMin.trace,
      uMax: rMax.trace,
      uMid: rMid ? rMid.trace : null,
      dmin,
      dmax,
      candidatesCount: Number(dmax - dmin + 1n),
      decision,
      uscaleCalls: rMid ? 3 : 2,
      fastPathsHit: [rMin.trace, rMax.trace, rMid?.trace].filter((t) => t && t.fastPathOmittedSecondMul).length,
    },
  };
}

// ---------- Fixed-Width & Exact Arbitrary-Precision Printing ----------

export function fixedDecimal(fOrBits, precision = 6, mode = 'scientific', useCompact = false) {
  const b = typeof fOrBits === 'bigint' ? (fOrBits & MASK64) : float64ToBits(fOrBits);
  const info = decomposeBits64(b);
  const signStr = info.sign ? '-' : '';
  if (info.kind === 'zero') {
    if (mode === 'decimal') {
      return signStr + '0' + (precision > 0 ? '.' + '0'.repeat(precision) : '');
    }
    return signStr + '0' + (precision > 0 ? '.' + '0'.repeat(precision) : '') + 'e0';
  }
  if (info.kind === 'inf') return `${signStr}inf`;
  if (info.kind === 'nan') return 'nan';

  const n = unpack64(b);
  const e10Upper = -log10Pow2(-(n.e + 63));
  const nd = mode === 'scientific' ? precision + 1 : e10Upper + precision + 1;

  if (nd <= 0) {
    const d = { m: 0n, e: -precision };
    if (mode === 'decimal') {
      return signStr + '0' + (precision > 0 ? '.' + '0'.repeat(precision) : '');
    }
    return signStr + '0e0';
  }

  if (nd < 19) {
    let p = nd - 1 - log10Pow2(n.e + 63);
    let u = uscale(n.m, prescale(n.e, p, log2Pow10(p), useCompact));
    let res;
    if (Unrounded.round(u) >= POW10_U64[nd]) {
      res = { m: Unrounded.round(Unrounded.div(u, 10)), e: -(p - 1) };
    } else {
      if (mode === 'decimal') {
        while (p > precision) {
          u = Unrounded.div(u, 10);
          p -= 1;
        }
      }
      res = { m: Unrounded.round(u), e: -p };
    }
    const digits = res.m.toString().padStart(mode === 'scientific' ? nd : 1, '0');
    if (mode === 'scientific') {
      const exp = res.e + digits.length - 1;
      return signStr + (digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits[0]) + formatExponentStr(exp);
    }
    // decimal mode
    if (precision === 0) return signStr + digits;
    const padded = digits.padStart(precision + 1, '0');
    const split = padded.length - precision;
    return signStr + padded.slice(0, split) + '.' + padded.slice(split);
  }

  // Exact BigInt fallback for nd >= 19 (like 0.1 at 52 digits or 1e23 at 39 digits)
  return signStr + formatFixedExactBigInt(n, precision, mode);
}

function formatFixedExactBigInt(n, precision, mode) {
  const tz = ctz64(n.m);
  const mOdd = n.m >> BigInt(tz);
  const eEff = n.e + tz;
  // Exact value = mOdd * 2^eEff. Express as decimal string at exact precision.
  // First find exact decimal digits around the top
  let num = mOdd;
  let den = 1n;
  if (eEff >= 0) {
    num <<= BigInt(eEff);
  } else {
    den <<= BigInt(-eEff);
  }

  // Find floor(log10(num / den))
  const approxExp = Math.floor((num.toString(2).length - den.toString(2).length) * Math.log10(2));
  let exp10 = approxExp;
  const pow10Cmp = (k) => {
    if (k >= 0) return [num, den * (10n ** BigInt(k))];
    return [num * (10n ** BigInt(-k)), den];
  };
  while (true) {
    const [a, b] = pow10Cmp(exp10 + 1);
    if (a >= b) exp10 += 1;
    else break;
  }
  while (true) {
    const [a, b] = pow10Cmp(exp10);
    if (a < b) exp10 -= 1;
    else break;
  }

  const targetDigits = mode === 'scientific' ? precision + 1 : Math.max(0, exp10 + 1 + precision);
  if (targetDigits === 0) {
    return precision === 0 ? '0' : '0.' + '0'.repeat(precision);
  }

  // Scale so integer quotient gives targetDigits digits
  const shiftExp = targetDigits - 1 - exp10;
  let sNum = num;
  let sDen = den;
  if (shiftExp >= 0) sNum *= 10n ** BigInt(shiftExp);
  else sDen *= 10n ** BigInt(-shiftExp);

  let q = sNum / sDen;
  const rem = sNum % sDen;
  const cmp2 = rem * 2n;
  if (cmp2 > sDen || (cmp2 === sDen && (q & 1n) === 1n)) {
    q += 1n;
  }

  let s = q.toString();
  if (mode === 'scientific') {
    if (s.length > targetDigits) {
      exp10 += 1;
      s = s.slice(0, targetDigits);
    }
    const body = s.length > 1 ? `${s[0]}.${s.slice(1)}` : s[0];
    return `${body}${formatExponentStr(exp10)}`;
  }

  // decimal mode
  if (exp10 < 0) {
    const pad = s.padStart(precision, '0');
    if (pad.length > precision) {
      return pad.slice(0, pad.length - precision) + '.' + pad.slice(pad.length - precision);
    }
    return precision === 0 ? '0' : '0.' + pad;
  }
  const intLen = s.length - precision;
  if (precision === 0) return s;
  return s.slice(0, intLen) + '.' + s.slice(intLen);
}

// ---------- Unified Decimal & Hex Float Parsing ----------

function isDigitBase(c, base) {
  if (c >= '0' && c <= '9') return c.charCodeAt(0) - 48;
  if (base === 16) {
    if (c >= 'a' && c <= 'f') return c.charCodeAt(0) - 97 + 10;
    if (c >= 'A' && c <= 'F') return c.charCodeAt(0) - 65 + 10;
  }
  return -1;
}

export function parseNumberTokens(s, base, maxMantissaDigits, expChar) {
  let i = 0;
  let nManDigits = 0;
  let nFracDigits = 0;
  let m = 0n;
  let seenUnderscore = false;
  const baseBig = BigInt(base);

  const readDigits = () => {
    let digits = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === '_') {
        seenUnderscore = true;
        i++;
      } else {
        const dv = isDigitBase(ch, base);
        if (dv >= 0) {
          m = m * baseBig + BigInt(dv);
          digits++;
          i++;
        } else {
          break;
        }
      }
    }
    return digits;
  };

  nManDigits = readDigits();
  if (i < s.length && s[i] === '.') {
    i++;
    nFracDigits = readDigits();
  }
  const mantissaEnd = i;
  const nDigits = nManDigits + nFracDigits;
  if (nDigits === 0) return { error: 'InvalidCharacter' };

  let exp = 0;
  if (i + 1 < s.length && s[i].toLowerCase() === expChar) {
    i++;
    let sign = 1;
    if (s[i] === '+') i++;
    else if (s[i] === '-') {
      i++;
      sign = -1;
    }
    if (i >= s.length || (isDigitBase(s[i], 10) < 0 && s[i] !== '_')) {
      return { error: 'InvalidCharacter' };
    }
    while (i < s.length) {
      const ch = s[i];
      if (ch >= '0' && ch <= '9') {
        if (exp < 20000000) exp = 10 * exp + (ch.charCodeAt(0) - 48);
        i++;
      } else if (ch === '_') {
        seenUnderscore = true;
        i++;
      } else {
        break;
      }
    }
    exp *= sign;
  }

  if (i !== s.length) return { error: 'InvalidCharacter' };

  if (seenUnderscore) {
    for (let j = 0; j < s.length; j++) {
      if (s[j] !== '_') continue;
      if (j === 0 || j + 1 >= s.length) return { error: 'InvalidCharacter' };
      if (isDigitBase(s[j - 1], base) < 0 || isDigitBase(s[j + 1], base) < 0) {
        return { error: 'InvalidCharacter' };
      }
    }
  }

  const impliedExpMult = base === 16 ? 4 : 1;
  if (nDigits <= maxMantissaDigits) {
    return {
      m,
      e: exp - impliedExpMult * nFracDigits,
      trailingDigits: null,
      nDigits,
      nFracDigits,
    };
  }

  // Bounded mantissa for > 19 decimal / > 16 hex digits
  const bound = baseBig ** BigInt(maxMantissaDigits - 1);
  let m2 = 0n;
  let j = 0;
  let used = 0;
  while (j < s.length && m2 < bound) {
    const ch = s[j];
    if (ch === '_') {
      j++;
      continue;
    }
    const dv = isDigitBase(ch, base);
    if (dv >= 0) {
      m2 = m2 * baseBig + BigInt(dv);
      used++;
      j++;
    } else break;
  }
  let effExp = exp;
  if (m2 < bound && j < s.length && s[j] === '.') {
    let k = j + 1;
    let skip = 0;
    if (m2 === 0n) {
      while (k < s.length && (s[k] === '0' || s[k] === '_')) {
        if (s[k] === '0') skip++;
        k++;
      }
    }
    let fracUsed = 0;
    while (k < s.length && m2 < bound) {
      const ch = s[k];
      if (ch === '_') {
        k++;
        continue;
      }
      const dv = isDigitBase(ch, base);
      if (dv >= 0) {
        m2 = m2 * baseBig + BigInt(dv);
        fracUsed++;
        k++;
      } else break;
    }
    effExp -= impliedExpMult * (skip + fracUsed);
  } else {
    effExp += impliedExpMult * (nManDigits - used);
  }

  return {
    m: m2,
    e: effExp,
    trailingDigits: { mantissaStr: s.slice(0, mantissaEnd), e: exp, nDigits, nFracDigits },
    nDigits,
    nFracDigits,
  };
}

function parseHexBinary(n) {
  const b = 64 - clz64(n.m);
  const p = Math.max(-0x8000, Math.min(0x8000, n.e));
  let e = Math.min(MAX_SUBNORMAL_EXP_F64, 53 - b - p);
  const shift = p + e + 2;
  let x;
  let exact;
  if (shift >= 0) {
    x = shift >= 64 ? 0n : ((n.m << BigInt(shift)) & MASK64);
    exact = shift >= 64 ? (n.m === 0n) : ((x >> BigInt(shift)) === n.m);
  } else {
    const r = -shift;
    x = r >= 64 ? 0n : (n.m >> BigInt(r));
    exact = r >= 64 ? (n.m === 0n) : ((x << BigInt(r)) === n.m);
  }
  let u = x | ((!exact || n.trailingDigits !== null) ? 1n : 0n);
  const s = u >= (4n << 53n) - 2n ? 1 : 0;
  if (s) u = (u >> 1n) | (u & 1n);
  e -= s;
  return { m: Unrounded.round(u), e: -e };
}

function parseDecimalFast(m, e) {
  const p = 53;
  const maxExp = 22; // min(19, floor(53 * log10(2)/log10(5))) = 22 -> capped at 19
  const intDigits = 15; // floor(53 * log10(2))
  if ((m >> 53n) !== 0n || e < -19 || e > 19 + intDigits) return null;
  let f = Number(m);
  let exp = e;
  if (exp > 19) {
    f *= Number(POW10_U64[exp - 19]);
    if (f > Number(POW10_U64[intDigits])) return null;
    exp = 19;
  }
  const scale = Number(POW10_U64[Math.abs(exp)]);
  return exp < 0 ? f / scale : f * scale;
}

function parseDecimalCore(m, e, useCompact = false) {
  if (m === 0n) return { bin: { m: 0n, e: 0 }, trace: { zero: true } };
  const b = 64 - clz64(m);
  const lp = log2Pow10(e);
  let eBin = Math.min(MAX_SUBNORMAL_EXP_F64, 53 - b - lp);
  const pre = prescale(eBin - (64 - b), e, lp, useCompact);
  if (pre.s >= 64) return { bin: { m: 0n, e: 0 }, trace: { underflowShift: true, pre } };
  const xShifted = (m << BigInt(64 - b)) & MASK64;
  const uRes = uscaleWithTrace(xShifted, pre);
  let u = uRes.u;
  const overflowBit = u >= (4n << 53n) - 2n ? 1 : 0;
  if (overflowBit) {
    u = (u >> 1n) | (u & 1n);
    eBin -= 1;
  }
  const roundedM = Unrounded.round(u);
  return {
    bin: { m: roundedM, e: -eBin },
    trace: { b, lp, eBinInit: eBin + overflowBit, eBinFinal: eBin, pre, uRes: uRes.trace, overflowBit, finalUnrounded: Unrounded.format(u), roundedM },
  };
}

function parseDecimalExactBigInt(td, lo, hi) {
  const cleanDigits = td.mantissaStr.replace(/[^0-9]/g, '');
  const dBig = BigInt(cleanDigits);
  const p = td.e - td.nFracDigits;
  // Compare dBig * 10^p against halfway = (2*lo.m + 1) * 2^(lo.e - 1)
  const midM = 2n * lo.m + 1n;
  const midE = lo.e - 1;
  let lhs = dBig;
  let rhs = midM;
  if (p >= 0) lhs *= 10n ** BigInt(p);
  else rhs *= 10n ** BigInt(-p);
  if (midE >= 0) rhs <<= BigInt(midE);
  else lhs <<= BigInt(-midE);

  let outcome;
  let winner;
  if (lhs > rhs) {
    winner = hi;
    outcome = 'V > halfway -> round UP to hi';
  } else if (lhs < rhs) {
    winner = lo;
    outcome = 'V < halfway -> round DOWN to lo';
  } else {
    winner = (lo.m & 1n) !== 0n ? hi : lo;
    outcome = `EXACT HALFWAY TIE -> round-to-even (${(lo.m & 1n) !== 0n ? 'odd lo.m -> hi' : 'even lo.m -> lo'})`;
  }
  return { winner, outcome, dBig, p, midM, midE };
}

export function parseFloat64WithTrace(input, useCompact = false) {
  const s = String(input).trim();
  if (!s.length) return { error: 'InvalidCharacter' };
  const isNeg = s[0] === '-';
  const signMask = isNeg ? (1n << 63n) : 0n;
  const i = (s[0] === '-' || s[0] === '+') ? 1 : 0;
  const body = s.slice(i);

  // Hex float
  if (body.length >= 2 && body[0] === '0' && (body[1] === 'x' || body[1] === 'X')) {
    const n = parseNumberTokens(body.slice(2), 16, 16, 'p');
    if (n.error) return { error: n.error };
    const bin = parseHexBinary(n);
    const bits = signMask | pack64(bin);
    return { bits, value: bitsToFloat64(bits), path: 'hex', parsed: n, bin };
  }

  // Inf / NaN
  const lower = body.toLowerCase();
  if (lower === 'inf' || lower === 'infinity') {
    const bits = signMask | 0x7ff0000000000000n;
    return { bits, value: bitsToFloat64(bits), path: 'special-inf' };
  }
  if (lower === 'nan') {
    const bits = signMask | 0x7ff8000000000000n;
    return { bits, value: bitsToFloat64(bits), path: 'special-nan' };
  }

  const n = parseNumberTokens(body, 10, 19, 'e');
  if (n.error) return { error: n.error };

  const maxExp10 = 309;
  const minExp10 = -345;
  if (n.m === 0n || n.e <= minExp10) {
    const bits = signMask;
    return { bits, value: bitsToFloat64(bits), path: 'underflow-zero', parsed: n };
  }
  if (n.e >= maxExp10) {
    const bits = signMask | 0x7ff0000000000000n;
    return { bits, value: bitsToFloat64(bits), path: 'overflow-inf', parsed: n };
  }

  let fastFloatVal = null;
  if (n.trailingDigits === null) {
    fastFloatVal = parseDecimalFast(n.m, n.e);
  }

  const loRes = parseDecimalCore(n.m, n.e, useCompact);
  let finalBin = loRes.bin;
  let exactTie = null;
  let path = fastFloatVal !== null ? 'fast-float (also verified via uscale)' : 'uscale-19d';

  if (n.trailingDigits !== null) {
    const hiRes = parseDecimalCore(n.m + 1n, n.e, useCompact);
    if (loRes.bin.m !== hiRes.bin.m || loRes.bin.e !== hiRes.bin.e) {
      exactTie = parseDecimalExactBigInt(n.trailingDigits, loRes.bin, hiRes.bin);
      finalBin = exactTie.winner;
      path = 'bigint-tiebreak (lo != hi)';
    } else {
      path = 'uscale-bounded (lo == hi, skipped BigInt!)';
    }
  }

  const bits = signMask | pack64(finalBin);
  return {
    bits,
    value: bitsToFloat64(bits),
    path,
    parsed: n,
    loRes,
    exactTie,
    fastFloatMatch: fastFloatVal !== null ? (signMask | float64ToBits(fastFloatVal)) === bits : null,
  };
}
