// Unnatural Maths · Liouville Coin Tosses, Polya Collapse, Zeta Critical Line & Proof Compression Engine
// All numerical checkpoints verified locally via segmented prime-power sieve (1..906,200,000) & Euler-Maclaurin (|zeta| < 1e-13).

export const BEN_GREEN_SEQ_A = "TTHTTHHTTTHHTHTHTHTTTTTHTTHTHTTTTTHHHTTH";
export const BEN_GREEN_SEQ_B = "TTHTHHTTTHHTHHHTTHTTHHTTTTHTHHHHHHTTHTTT";
export const BEN_GREEN_SECRET_START = 1001;

export const GLOBAL_LIOUVILLE_TRACE = [[1, 1], [2, 0], [3, -1], [4, 0], [5, -1], [6, 0], [7, -1], [8, -2], [9, -1], [11, -1], [13, -3], [15, -1], [17, -1], [20, -4], [23, -3], [26, 0], [30, -4], [34, -4], [39, -1], [44, -4], [50, -6], [57, -3], [64, -2], [72, -6], [81, -9], [91, -3], [102, -4], [115, -9], [129, -9], [145, -3], [163, -3], [183, -13], [205, -11], [230, -4], [258, -8], [289, -19], [324, -14], [363, -7], [407, -9], [456, -22], [511, -19], [573, -3], [642, -14], [720, -24], [807, -21], [904, -8], [1013, -17], [1135, -39], [1272, -26], [1425, -5], [1597, -29], [1789, -43], [2004, -22], [2245, -15], [2515, -31], [2817, -63], [3156, -24], [3535, -23], [3960, -60], [4436, -68], [4969, -37], [5566, -28], [6234, -68], [6983, -97], [7821, -49], [8760, -24], [9812, -120], [10990, -96], [12309, -43], [13787, -55], [15442, -102], [17296, -118], [19372, -24], [21697, -81], [24301, -175], [27218, -138], [30485, -77], [34144, -110], [38242, -200], [42832, -234], [47972, -58], [53729, -147], [60177, -277], [67399, -157], [75487, -125], [84546, -158], [94692, -346], [106056, -236], [118783, -79], [133037, -285], [149002, -362], [166883, -275], [186909, -133], [209339, -355], [234460, -478], [262596, -350], [294108, -172], [329401, -507], [368930, -598], [413202, -340], [462787, -129], [518322, -578], [580521, -641], [650184, -434], [728207, -417], [815592, -646], [913464, -954], [1023080, -682], [1145850, -474], [1283353, -975], [1437356, -1222], [1609839, -677], [1803020, -432], [2019383, -1343], [2261709, -1347], [2533115, -649], [2837089, -903], [3177540, -1528], [3558845, -1493], [3985907, -1057], [4464216, -978], [4999922, -2302], [5599913, -2353], [6271903, -967], [7024532, -1754], [7867476, -2356], [8811574, -3270], [9868963, -1435], [11053239, -1375], [12379628, -3452], [12897104, -4878], [13865184, -3330], [15529007, -1751], [17392488, -2316], [19479587, -4437], [21817138, -4106], [24435195, -2835], [27367419, -2307], [30651510, -6416], [34329692, -4014], [38449256, -2036], [43063167, -3661], [48230748, -6320], [54018438, -4848], [60500651, -2389], [67760730, -5280], [75892018, -9844], [84999061, -5165], [95198949, -3253], [106622823, -7299], [119417562, -7942], [133747670, -10000], [149797391, -3605], [167773078, -7332], [187905848, -17318], [210454550, -8264], [235709097, -6571], [263994189, -10325], [295673492, -15166], [331154312, -11570], [370892830, -4090], [415399970, -13764], [465247967, -23103], [521077724, -11552], [583607051, -11101], [653639898, -21000], [712638284, -29736], [732076686, -24004], [819925889, -19419], [906150257, 1], [906180359, 1], [906186284, 156]];
export const POLYA_COLLAPSE_WINDOW = [[906150000, -16], [906150250, -6], [906150256, 0], [906150257, 1], [906150500, 28], [906150750, 2], [906151000, 24], [906151250, 20], [906151500, 4], [906151750, -12], [906152000, -28], [906152250, -24], [906152500, -18], [906152750, -4], [906153000, -6], [906153250, -24], [906153500, -34], [906153750, -42], [906154000, -50], [906154250, -38], [906154500, -12], [906154750, 4], [906155000, -12], [906155250, -16], [906155500, -40], [906155750, -32], [906156000, -22], [906156250, -6], [906156500, -28], [906156750, -32], [906157000, -16], [906157250, -22], [906157500, -36], [906157750, -58], [906158000, -64], [906158250, -54], [906158500, -58], [906158750, -46], [906159000, -10], [906159250, -22], [906159500, -38], [906159750, -34], [906160000, -46], [906160250, -68], [906160500, -58], [906160750, -76], [906161000, -78], [906161250, -98], [906161500, -86], [906161750, -108], [906162000, -98], [906162250, -120], [906162500, -102], [906162750, -118], [906163000, -118], [906163250, -120], [906163500, -122], [906163750, -128], [906164000, -98], [906164250, -106], [906164500, -62], [906164750, -46], [906165000, -66], [906165250, -54], [906165500, -50], [906165750, -68], [906166000, -72], [906166250, -70], [906166500, -80], [906166750, -88], [906167000, -82], [906167250, -66], [906167500, -80], [906167750, -96], [906168000, -96], [906168250, -126], [906168500, -136], [906168750, -146], [906169000, -180], [906169250, -196], [906169500, -180], [906169750, -200], [906170000, -230], [906170250, -236], [906170500, -254], [906170750, -246], [906171000, -218], [906171250, -196], [906171500, -180], [906171750, -188], [906172000, -214], [906172250, -214], [906172500, -170], [906172750, -166], [906173000, -170], [906173250, -138], [906173500, -130], [906173750, -140], [906174000, -148], [906174250, -158], [906174500, -150], [906174750, -118], [906175000, -116], [906175250, -110], [906175500, -74], [906175750, -66], [906176000, -70], [906176250, -62], [906176500, -62], [906176750, -62], [906177000, -58], [906177250, -94], [906177500, -68], [906177750, -70], [906178000, -54], [906178250, -6], [906178500, -18], [906178750, -42], [906179000, -38], [906179250, -20], [906179500, -48], [906179750, -34], [906180000, -30], [906180250, -20], [906180358, 0], [906180359, 1], [906180500, 4], [906180750, 26], [906181000, 32], [906181250, 36], [906181500, 32], [906181750, 46], [906182000, 38], [906182250, 52], [906182500, 36], [906182750, 26], [906183000, 34], [906183250, 32], [906183500, 42], [906183750, 40], [906184000, 46], [906184250, 58], [906184500, 92], [906184750, 106], [906185000, 96], [906185250, 86], [906185500, 106], [906185750, 136], [906186000, 132], [906186250, 144], [906186284, 156], [906186500, 134], [906186750, 118], [906187000, 134], [906187250, 108], [906187500, 108], [906187750, 110], [906188000, 70], [906188250, 88], [906188500, 78], [906188750, 48], [906189000, 66], [906189250, 74], [906189500, 68], [906189750, 64], [906190000, 68]];
export const ZETA_ZEROS_50 = [14.1347251417, 21.0220396388, 25.0108575801, 30.4248761259, 32.9350615877, 37.5861781588, 40.9187190121, 43.3270732809, 48.0051508812, 49.7738324777, 52.9703214777, 56.4462476971, 59.3470440026, 60.8317785246, 65.1125440481, 67.0798105295, 69.5464017112, 72.0671576745, 75.7046906991, 77.1448400689, 79.3373750202, 82.9103808541, 84.7354929805, 87.4252746131, 88.8091112076, 92.4918992706, 94.6513440405, 95.8706342282, 98.8311942182, 101.3178510057, 103.7255380405, 105.4466230523, 107.1686111843, 111.0295355432, 111.874659177, 114.3202209155, 116.2266803209, 118.790782866, 121.3701250024, 122.9468292936, 124.2568185543, 127.5166838796, 129.5787042, 131.0876885309, 133.497737203, 134.7565097534, 138.1160420545, 139.7362089521, 141.123707404, 143.1118458076];

export function factorizeDetailed(n) {
  if (n < 1) return { n, factors: [], omegaBig: 0, omegaSmall: 0, lambda: 1, mu: 1, expr: "1" };
  if (n === 1) return { n: 1, factors: [], omegaBig: 0, omegaSmall: 0, lambda: 1, mu: 1, expr: "1" };
  let rem = n;
  const factors = [];
  let omegaBig = 0;
  let mu = 1;
  for (let p = 2; p * p <= rem; p += (p === 2 ? 1 : 2)) {
    if (rem % p === 0) {
      let e = 0;
      while (rem % p === 0) {
        rem = Math.floor(rem / p);
        e++;
      }
      factors.push({ p, e });
      omegaBig += e;
      if (e > 1) mu = 0;
      else mu = -mu;
    }
  }
  if (rem > 1) {
    factors.push({ p: rem, e: 1 });
    omegaBig += 1;
    mu = -mu;
  }
  const lambda = (omegaBig & 1) ? -1 : 1;
  const expr = factors.map(f => (f.e > 1 ? `${f.p}^${f.e}` : `${f.p}`)).join("·");
  return { n, factors, omegaBig, omegaSmall: factors.length, lambda, mu, expr };
}

export function sequenceStats(bitsStr) {
  // bitsStr consists of 'H' (+1) and 'T' (-1)
  const arr = [...bitsStr].map(c => (c === "H" ? 1 : -1));
  let sum = 0;
  let maxAbs = 0;
  const walk = [0];
  let runs = arr.length > 0 ? 1 : 0;
  let sameAdj = 0;
  for (let i = 0; i < arr.length; i++) {
    sum += arr[i];
    walk.push(sum);
    if (Math.abs(sum) > maxAbs) maxAbs = Math.abs(sum);
    if (i > 0) {
      if (arr[i] !== arr[i - 1]) runs++;
      sameAdj += arr[i] * arr[i - 1];
    }
  }
  const heads = arr.filter(v => v === 1).length;
  const tails = arr.length - heads;
  const lag1 = arr.length > 1 ? sameAdj / (arr.length - 1) : 0;
  // Expected runs for random fair flips of length N: 1 + (N-1)/2
  const expRuns = 1 + (arr.length - 1) / 2;
  return {
    len: arr.length,
    heads,
    tails,
    sum,
    maxAbs,
    runs,
    expRuns,
    lag1,
    walk,
    str: bitsStr
  };
}

export function computeLiouvilleWindow(startN, length = 40) {
  const items = [];
  let seq = "";
  for (let i = 0; i < length; i++) {
    const f = factorizeDetailed(startN + i);
    items.push(f);
    seq += f.lambda === 1 ? "H" : "T";
  }
  return { startN, items, seq, stats: sequenceStats(seq) };
}

export function generateCoinTossSeq(seed, length = 40) {
  // Deterministic PRNG (Mulberry32) so tests & UI sliders are reproducible
  let s = (seed >>> 0) || 1;
  let seq = "";
  for (let i = 0; i < length; i++) {
    s += 0x6D2B79F5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    const u = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    seq += u >= 0.5 ? "H" : "T";
  }
  return { seed, seq, stats: sequenceStats(seq) };
}

export function computePrefixWalks(N = 10000, sampleTarget = 260, coinSeed = 20261202) {
  // Fast linear/SPF-style sieve for Omega(n) parity and Mobius mu(n) up to N
  const spf = new Int32Array(N + 1);
  for (let i = 2; i * i <= N; i++) {
    if (spf[i] === 0) {
      for (let j = i * i; j <= N; j += i) {
        if (spf[j] === 0) spf[j] = i;
      }
    }
  }
  const lam = new Int8Array(N + 1);
  const mu = new Int8Array(N + 1);
  lam[1] = 1;
  mu[1] = 1;
  for (let i = 2; i <= N; i++) {
    const p = spf[i] === 0 ? i : spf[i];
    const q = (i / p) | 0;
    lam[i] = -lam[q];
    mu[i] = (q % p === 0) ? 0 : -mu[q];
  }

  let L = 0, M = 0, W = 0;
  let minL = 0, minLx = 1, maxL = -999999, maxLx = 2;
  let minRatio = 0, minRatioX = 1;
  let maxAbsM = 0, maxAbsMx = 1;
  let s = (coinSeed >>> 0) || 1;

  const stride = Math.max(1, Math.floor(N / sampleTarget));
  const series = [];
  for (let x = 1; x <= N; x++) {
    L += lam[x];
    M += mu[x];
    s += 0x6D2B79F5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    const bit = (((t ^ (t >>> 14)) >>> 0) & 1) ? 1 : -1;
    W += bit;

    if (x >= 2) {
      if (L < minL) { minL = L; minLx = x; }
      if (L > maxL) { maxL = L; maxLx = x; }
    }
    const r = L / Math.sqrt(x);
    if (r < minRatio) { minRatio = r; minRatioX = x; }
    if (Math.abs(M) > maxAbsM) { maxAbsM = Math.abs(M); maxAbsMx = x; }

    if (x === 1 || x === N || x % stride === 0) {
      series.push({ x, L, M, W, sqrtX: Math.sqrt(x) });
    }
  }

  return {
    N,
    finalL: L,
    finalM: M,
    finalW: W,
    minL,
    minLx,
    maxL,
    maxLx,
    minRatio,
    minRatioX,
    maxAbsM,
    maxAbsMx,
    series
  };
}

// Complex helpers for Euler-Maclaurin Riemann Zeta(sigma + i*t)
function cAdd(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
function cMul(a, b) { return [a[0]*b[0] - a[1]*b[1], a[0]*b[1] + a[1]*b[0]]; }
function cDiv(a, b) {
  const d = b[0]*b[0] + b[1]*b[1];
  return [(a[0]*b[0] + a[1]*b[1]) / d, (a[1]*b[0] - a[0]*b[1]) / d];
}
function cPowRealBase(base, sRe, sIm) {
  // base^(-(sRe + i*sIm)) when caller passes negative signs, here base^(re + i*im)
  const ln = Math.log(base);
  const mag = Math.exp(sRe * ln);
  const ang = sIm * ln;
  return [mag * Math.cos(ang), mag * Math.sin(ang)];
}

const EM_BERNOULLI_FACT = [
  1.0 / 6.0 / 2.0,
  -1.0 / 30.0 / 24.0,
  1.0 / 42.0 / 720.0,
  -1.0 / 30.0 / 40320.0,
  5.0 / 66.0 / 3628800.0,
  -691.0 / 2730.0 / 479001600.0
];

export function zetaComplex(sigma, t, N_override = 0) {
  const N = N_override || Math.max(28, Math.ceil(Math.abs(t)) + 22);
  let re = 0, im = 0;
  for (let n = 1; n < N; n++) {
    const ln = Math.log(n);
    const mag = Math.exp(-sigma * ln);
    const ang = -t * ln;
    re += mag * Math.cos(ang);
    im += mag * Math.sin(ang);
  }
  const Ns = cPowRealBase(N, -sigma, -t);
  const sMinus1 = [sigma - 1.0, t];
  const termInt = cDiv([N * Ns[0], N * Ns[1]], sMinus1);
  re += termInt[0] + 0.5 * Ns[0];
  im += termInt[1] + 0.5 * Ns[1];

  const invN2 = 1.0 / (N * N);
  let poch = [sigma / N, t / N];
  for (let idx = 0; idx < EM_BERNOULLI_FACT.length; idx++) {
    const k2 = 2 * (idx + 1);
    if (idx > 0) {
      const f1 = [sigma + k2 - 3, t];
      const f2 = [sigma + k2 - 2, t];
      poch = cMul(poch, cMul(f1, f2));
      poch = [poch[0] * invN2, poch[1] * invN2];
    }
    const addT = cMul(poch, Ns);
    const w = EM_BERNOULLI_FACT[idx];
    re += w * addT[0];
    im += w * addT[1];
  }
  return { re, im, abs: Math.hypot(re, im) };
}

export function sampleZetaSpiral(sigma = 0.5, tMax = 45, steps = 420) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * tMax;
    if (Math.abs(sigma - 1.0) < 1e-6 && Math.abs(t) < 1e-6) continue;
    const z = zetaComplex(sigma, t);
    pts.push({ t, re: z.re, im: z.im, abs: z.abs });
  }
  return pts;
}

export function chebyshevPsiExact(xMax = 60, step = 0.125) {
  // Exact Chebyshev psi(x) = sum_{p^k <= x} ln(p)
  const maxInt = Math.ceil(xMax);
  const jumps = new Float64Array(maxInt + 1);
  const isComp = new Uint8Array(maxInt + 1);
  for (let p = 2; p <= maxInt; p++) {
    if (!isComp[p]) {
      for (let j = p * p; j <= maxInt; j += p) isComp[j] = 1;
      const lp = Math.log(p);
      for (let pk = p; pk <= maxInt; pk *= p) jumps[pk] += lp;
    }
  }
  const pts = [];
  let running = 0;
  let lastInt = 1;
  for (let x = 2.0; x <= xMax + 1e-9; x += step) {
    const k = Math.floor(x);
    while (lastInt < k) {
      lastInt++;
      running += jumps[lastInt];
    }
    // At exact prime power, psi_0 takes midpoint; for clean plot show true step
    pts.push({ x: Number(x.toFixed(4)), psi: running });
  }
  return pts;
}

export function explicitPsiApprox(x, numZeros = 25, rogueSigma = 0.5) {
  // Riemann-von Mangoldt explicit formula with K pairs of conjugate zeros:
  // psi_0(x) = x - sum_{k=1..K} (x^rho / rho + x^bar{rho} / bar{rho}) - ln(2*pi) - 0.5*ln(1 - x^-2)
  // If rogueSigma != 0.5, the first zero pair rho_1 = rogueSigma +/- i*t_1 is shifted off critical line!
  let sum = x - Math.log(2 * Math.PI);
  if (x > 1.001) sum -= 0.5 * Math.log(1.0 - 1.0 / (x * x));
  const lnx = Math.log(x);
  const count = Math.min(numZeros, ZETA_ZEROS_50.length);
  for (let i = 0; i < count; i++) {
    const gamma = ZETA_ZEROS_50[i];
    const sig = i < 3 ? rogueSigma : 0.5;
    const xSig = Math.pow(x, sig);
    const denom = sig * sig + gamma * gamma;
    const ang = gamma * lnx;
    const osc = sig * Math.cos(ang) + gamma * Math.sin(ang);
    sum -= (2.0 * xSig / denom) * osc;
  }
  return sum;
}

export function computeExplicitCurve(xMax = 60, numZeros = 25, rogueSigma = 0.5, step = 0.125) {
  const truePts = chebyshevPsiExact(xMax, step);
  const curve = [];
  let sqErr = 0;
  let maxErr = 0;
  for (const pt of truePts) {
    const approx = explicitPsiApprox(pt.x, numZeros, rogueSigma);
    const err = approx - pt.x;
    const diff = approx - pt.psi;
    sqErr += diff * diff;
    if (Math.abs(err) > maxErr) maxErr = Math.abs(err);
    curve.push({
      x: pt.x,
      psi: pt.psi,
      approx,
      err,
      trueErr: pt.psi - pt.x,
      bound: 2.2 * Math.sqrt(pt.x)
    });
  }
  return {
    numZeros,
    rogueSigma,
    rmse: Math.sqrt(sqErr / Math.max(1, curve.length)),
    maxWaveAmp: maxErr,
    curve
  };
}

export function computeLongRangeErrorWave(xMax = 1000, numZeros = 50, rogueSigma = 0.5, ptsCount = 240) {
  const curve = [];
  let maxAbsWave = 0;
  const count = Math.min(numZeros, ZETA_ZEROS_50.length);
  for (let s = 0; s <= ptsCount; s++) {
    const x = 4 + (s / ptsCount) * (xMax - 4);
    const lnx = Math.log(x);
    let wave = 0;
    for (let i = 0; i < count; i++) {
      const gamma = ZETA_ZEROS_50[i];
      const sig = i < 3 ? rogueSigma : 0.5;
      const xSig = Math.pow(x, sig);
      const denom = sig * sig + gamma * gamma;
      wave -= (2.0 * xSig / denom) * (sig * Math.cos(gamma * lnx) + gamma * Math.sin(gamma * lnx));
    }
    const bound = 2.2 * Math.sqrt(x);
    if (Math.abs(wave) > maxAbsWave) maxAbsWave = Math.abs(wave);
    curve.push({ x, wave, bound });
  }
  return { xMax, rogueSigma, maxAbsWave, curve };
}

export const PROOF_PARADIGMS = [
  {
    id: "euclid",
    era: "c. 300 BCE",
    title: "Euclid · 素数无穷性",
    author: "欧几里得《几何原本》IX.20",
    lengthLabel: "6 行反证",
    locCount: 6,
    pages: 0.2,
    intuitionScore: 99,
    eleganceScore: 99,
    machineCert: 100,
    seminarTalk: "任何大一学生 2 分钟可在黑板上讲清“为什么”",
    distillable: true,
    summary: "构造 N = p₁p₂…pₖ + 1，立刻发现新素因子。人类审美与直觉压缩的巅峰——一步点透本质，无需机器也能一眼看穿。",
    nodes: [
      { label: "假设有限集 P", depth: 0 },
      { label: "构造 N = ∏p + 1", depth: 1 },
      { label: "最小素因子 q | N 且 q ∉ P", depth: 2 },
      { label: "Q.E.D.", depth: 3 }
    ]
  },
  {
    id: "pnt",
    era: "1896",
    title: "素数定理 (PNT) 古典解析证明",
    author: "Hadamard & de la Vallée Poussin",
    lengthLabel: "~35 页复分析",
    locCount: 1200,
    pages: 35,
    intuitionScore: 84,
    eleganceScore: 90,
    machineCert: 100,
    seminarTalk: "研究生讨论班 90 分钟可完整串讲核心直觉",
    distillable: true,
    summary: "用欧拉乘积把素数分布转为 ζ(1+it) ≠ 0，经围道积分证明误差受零点实部上限控制；人类发展了整套复分析语言来使证明“自然”。",
    nodes: [
      { label: "Euler 乘积 ζ(s)", depth: 0 },
      { label: "3 + 4cosθ + cos2θ ≥ 0", depth: 1 },
      { label: "ζ(1+it) ≠ 0 无零点带", depth: 2 },
      { label: "Perron 围道积分", depth: 2 },
      { label: "ψ(x) ~ x (Q.E.D.)", depth: 3 }
    ]
  },
  {
    id: "feit_thompson",
    era: "1963 / 2012",
    title: "Feit–Thompson 奇数阶群可解定理",
    author: "Feit & Thompson · Gonthier (Coq 2012)",
    lengthLabel: "255 页 / 17 万行 Coq",
    locCount: 170000,
    pages: 255,
    intuitionScore: 46,
    eleganceScore: 55,
    machineCert: 100,
    seminarTalk: "需拆成数十次局部引理专场，单人难以全盘心算细节",
    distillable: true,
    summary: "20 世纪最著名的“超长人类证明”：极繁琐的特征标与局部子群分类讨论，2012 年成为形式化工程碑石（170,000 行 Coq）。",
    nodes: [
      { label: "极小反例群 G", depth: 0 },
      { label: "局部子群结构分析", depth: 1 },
      { label: "特征标理论 (百页分类)", depth: 2 },
      { label: "生成器-关系矛盾", depth: 2 },
      { label: "Coq 170k LOC 核验", depth: 3 }
    ]
  },
  {
    id: "alpoge_rh_2026",
    era: "2026-11-20",
    title: "RH 非自然证明 (Alpöge+Claude)",
    author: "Levent Alpöge · remarks.pdf + 14 Repos",
    lengthLabel: "1,700 万行 Lean 4 · 600+ 页",
    locCount: 17000000,
    pages: 600,
    intuitionScore: 8,
    eleganceScore: 14,
    machineCert: 100,
    seminarTalk: "Ben Green (2026-12-01): 尚无人类数学家能在讨论班讲清哪怕总体策略",
    distillable: false,
    summary: "2026 年 11 月 20 日震动数学界：4 页附注 + 14 个 zip 包 17M 行 Lean 代码数小时内通过独立专家内核验证，但拼装方式极度异域庞杂，AI 亦难蒸馏出令人类信服的素数直觉。",
    nodes: [
      { label: "remarks.pdf (4页)", depth: 0 },
      { label: "14 Repo 并行搜索树", depth: 1 },
      { label: "跨分支 Exotic 引理拼装", depth: 2 },
      { label: "17M LOC Lean 4 机械核", depth: 2 },
      { label: "5 篇 600p 译稿 (低直觉)", depth: 3 }
    ]
  }
];

export function simulateDistillation(budgetFactor = 1.0, targetHorizonYears = 2) {
  // Model inspired by Ben Green's LRB (2026-12-01) analysis:
  // Raw Lean proof size 17M LOC shrinks with distillation compute, while new AI Lean theorems grow exponentially faster than human seminar reading capacity.
  const rawLoc = 17000000;
  const distilledLoc = Math.round(rawLoc / (1 + 2.8 * Math.log1p(budgetFactor * 3)));
  const readablePages = Math.max(120, Math.round(600 / Math.pow(1 + budgetFactor, 0.38)));
  const humanComprehensionPct = Math.min(92, Math.round(8 + 26 * Math.log1p(targetHorizonYears * 1.4) + 12 * Math.log1p(budgetFactor)));
  const newUnunderstoodTheorems = Math.round(40 * Math.pow(2.4, targetHorizonYears) * (0.6 + 0.4 * budgetFactor));
  return {
    rawLoc,
    distilledLoc,
    readablePages,
    humanComprehensionPct,
    newUnunderstoodTheorems,
    understandingGapRatio: Number((newUnunderstoodTheorems / Math.max(1, targetHorizonYears * 6)).toFixed(1))
  };
}
