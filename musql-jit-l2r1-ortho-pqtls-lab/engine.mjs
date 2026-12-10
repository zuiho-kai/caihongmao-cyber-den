// Pure data & simulation engine for Lab 82:
// musql ARM64 JIT vs C SQLite × L2R1 Photonics & 2^40 Bug × OrthoCartridges BF16 × pytest-pqtls & Geek Radar

export const MUSQL_BUILD_COSTS = Object.freeze({
  rowsN: 100000,
  cSqlite: { version: "3.54.0", seedMs: 70.47, createIndexMs: 22.75, vacuumMs: 0, totalMs: 93.22 },
  musql: { seedMs: 166.14, createIndexMs: 31.77, vacuumMs: 30.01, totalMs: 227.92 },
  extraBuildMs: 134.70,
});

export const MUSQL_100K_BENCH = Object.freeze([
  { id: "minmax", name: "min/max whole table", cat: "meta", cUs: 2491.45, engUs: 0.76, boostUs: 1.13, rows: 1, note: "VACUUM 列段头直接保存 min/max 统计，O(segments) 跳过扫描" },
  { id: "filter2", name: "count(*) WHERE v > ? AND k <> ?", cat: "jit", cUs: 2558.00, engUs: 24.62, boostUs: 25.69, rows: 1, note: "ARM64 NEON 双条件算子融合 (CMGT + CMEQ + NOT + AND)" },
  { id: "count_all", name: "count(*) whole table", cat: "meta", cUs: 15.59, engUs: 0.17, boostUs: 0.43, rows: 1, note: "列段行数统计直接返回，170 ns 极速响应" },
  { id: "union_all", name: "UNION ALL compound", cat: "jit", cUs: 4230.30, engUs: 51.38, boostUs: 49.20, rows: 1, note: "复合子查询下推到列段过滤" },
  { id: "sum_filter", name: "sum(v) WHERE v > ?", cat: "jit", cUs: 1994.40, engUs: 24.79, boostUs: 25.56, rows: 1, note: "过滤+聚合在 JIT 机器码单遍寄存器内完成" },
  { id: "filter1", name: "count(*) WHERE v > ?", cat: "jit", cUs: 1769.90, engUs: 23.91, boostUs: 24.42, rows: 1, note: "单条件全表扫描 100k 行仅 23.91 µs" },
  { id: "having", name: "GROUP BY HAVING", cat: "agg", cUs: 8099.30, engUs: 114.92, boostUs: 110.52, rows: 10, note: "VDBE 原生聚合采集 + 排序探查" },
  { id: "groupby", name: "aggregate GROUP BY", cat: "agg", cUs: 9868.00, engUs: 164.65, boostUs: 170.30, rows: 10, note: "10 分组 count+sum 实测比 C SQLite 提速 59.93×" },
  { id: "orderby_lim", name: "ORDER BY v DESC LIMIT 20", cat: "sort", cUs: 2354.80, engUs: 91.01, boostUs: 88.26, rows: 20, note: "列段剪枝与原生 Top-K 排序" },
  { id: "sec_eq", name: "secondary-index eq", cat: "point", cUs: 2.60, engUs: 0.40, boostUs: 0.69, rows: 1, note: "二级索引等值命中" },
  { id: "rowid_pk", name: "rowid point lookup", cat: "point", cUs: 2.14, engUs: 0.36, boostUs: 0.64, rows: 1, note: "主键点查，engine 比 boost 省去 database/sql 接口装箱" },
  { id: "equi_join", name: "indexed equi-join", cat: "point", cUs: 4.58, engUs: 0.90, boostUs: 1.24, rows: 1, note: "t.sec 索引 + b.id 主键回表连接" },
  { id: "select_rows", name: "SELECT * WHERE k=3 (9905 rows)", cat: "scan", cUs: 2234.10, engUs: 908.62, boostUs: 852.37, rows: 9905, note: "大结果集物化出 Go Value 切片占主导，优势收敛至 2.46×" },
]);

export const MUSQL_JIT_MICROBENCH = Object.freeze([
  { bench: "FilterJITvsGo / scalar", baseLabel: "go_scalar", baseNs: 276547, jitLabel: "jit_scalar", jitNs: 27776, mbps: null },
  { bench: "FilterVectorvsGo", baseLabel: "go", baseNs: 296400, jitLabel: "jit_vector", jitNs: 86401, mbps: null },
  { bench: "ProgramFusion", baseLabel: "fused=false", baseNs: 241082, jitLabel: "fused=true", jitNs: 88265, mbps: 9063.61 },
  { bench: "ProgramRuns / arith-filter", baseLabel: "unfused", baseNs: 291190, jitLabel: "fused", jitNs: 117169, mbps: 6827.76 },
  { bench: "ProgramRuns / sum-expr", baseLabel: "unfused", baseNs: 168176, jitLabel: "fused", jitNs: 113846, mbps: 7027.03 },
  { bench: "ProgramRuns / and-or", baseLabel: "unfused", baseNs: 268788, jitLabel: "fused", jitNs: 156167, mbps: 5122.72 },
]);

export function analyzeMusqlQuery(queryId, api = "engine") {
  const row = MUSQL_100K_BENCH.find((r) => r.id === queryId) || MUSQL_100K_BENCH[0];
  const mUs = api === "boost" ? row.boostUs : row.engUs;
  const speedup = +(row.cUs / mUs).toFixed(2);
  const savedPerQueryMs = (row.cUs - mUs) / 1000;
  const breakevenQueries = savedPerQueryMs > 0
    ? Math.ceil(MUSQL_BUILD_COSTS.extraBuildMs / savedPerQueryMs)
    : Infinity;
  return {
    ...row,
    api,
    musqlUs: mUs,
    speedup,
    savedPerQueryUs: +(row.cUs - mUs).toFixed(2),
    breakevenQueries,
  };
}

// --- M2: L2R1 Fixed-Point AR(8) Bug Simulator + Real Measured Data ---

export const L2R1_WEIGHT_SCALE = 1 << 20; // 1,048,576

export const L2R1_REAL_MEASURED = Object.freeze({
  demoRawBytes: 9600,
  demoRows: [
    { predictor: "none", buggyBytes: 982, buggyRatio: 9.776, buggyPsnr: 22.075, fixedBytes: 982, fixedRatio: 9.776, fixedPsnr: 22.075, prevRatio: 16.725 },
    { predictor: "delta", buggyBytes: 752, buggyRatio: 12.766, buggyPsnr: 28.715, fixedBytes: 752, fixedRatio: 12.766, fixedPsnr: 28.715, prevRatio: 27.826 },
    { predictor: "ar8", buggyBytes: 2890, buggyRatio: 3.322, buggyPsnr: 9.904, fixedBytes: 662, fixedRatio: 14.502, fixedPsnr: 28.510, prevRatio: 53.333 },
    { predictor: "volterra", buggyBytes: 786, buggyRatio: 12.214, buggyPsnr: 24.227, fixedBytes: 786, fixedRatio: 12.214, fixedPsnr: 24.227, prevRatio: 37.647 },
  ],
  driftRows: [
    { predictor: "none", buggyBytes: 973, buggyRatio: 9.866, buggyPsnr: 35.768, fixedBytes: 973, fixedRatio: 9.866, fixedPsnr: 35.768 },
    { predictor: "delta", buggyBytes: 766, buggyRatio: 12.533, buggyPsnr: 40.918, fixedBytes: 766, fixedRatio: 12.533, fixedPsnr: 40.918 },
    { predictor: "ar8", buggyBytes: 4087, buggyRatio: 2.349, buggyPsnr: 27.092, fixedBytes: 666, fixedRatio: 14.414, fixedPsnr: 41.711 },
    { predictor: "volterra", buggyBytes: 773, buggyRatio: 12.419, buggyPsnr: 46.664, fixedBytes: 773, fixedRatio: 12.419, fixedPsnr: 46.664 },
  ],
  readouts: [
    { dataset: "Mackey-Glass", arch: "Coherent Multi-ADC", adcs: 192, mse: 0.000175, ratio: 3.4826, bytes: 1235, energyPj: 3236.17 },
    { dataset: "Mackey-Glass", arch: "Direct-Detection Multi-ADC", adcs: 64, mse: 0.005090, ratio: 1.9039, bytes: 2259, energyPj: 1081.50 },
    { dataset: "Mackey-Glass", arch: "All-Optical Weighting + Single-ADC", adcs: 1, mse: 0.003128, ratio: 2.1955, bytes: 1959, energyPj: 21.49 },
    { dataset: "Burst Telemetry", arch: "Coherent Multi-ADC", adcs: 192, mse: 0.005770, ratio: 1.8177, bytes: 1536, energyPj: 3236.17 },
    { dataset: "Burst Telemetry", arch: "Direct-Detection Multi-ADC", adcs: 64, mse: 0.011627, ratio: 1.5477, bytes: 1804, energyPj: 1081.50 },
    { dataset: "Burst Telemetry", arch: "All-Optical Weighting + Single-ADC", adcs: 1, mse: 0.011770, ratio: 1.5563, bytes: 1794, energyPj: 21.49 },
  ],
  yield100: {
    uncalibrated: { mseMean: 0.2622, ratioMean: 1.0721, bytesMean: 2622.24, yieldPct: 0.0 },
    calibrated: { mseMean: 0.00920, ratioMean: 1.6594, bytesMean: 1683.08, yieldPct: 88.0 },
  },
});

function solveLinear9x9(A, b) {
  const n = 9;
  const M = A.map((row, i) => row.concat([b[i]]));
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
    }
    [M[col], M[piv]] = [M[piv], M[col]];
    const div = Math.abs(M[col][col]) < 1e-12 ? 1e-12 : M[col][col];
    for (let c = col; c <= n; c++) M[col][c] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col];
      if (f !== 0) {
        for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
      }
    }
  }
  return M.map((row) => row[n]);
}

function rintEven(x) {
  const f = Math.floor(x);
  const diff = x - f;
  if (diff > 0.5) return f + 1;
  if (diff < 0.5) return f;
  return (f & 1) === 0 ? f : f + 1;
}

function fitAr8Fixed(deltas) {
  if (deltas.length <= 8) return new Array(9).fill(0);
  const A = Array.from({ length: 9 }, () => new Array(9).fill(0));
  const b = new Array(9).fill(0);
  for (let idx = 8; idx < deltas.length; idx++) {
    const x = deltas.slice(idx - 8, idx).concat([1]);
    const y = deltas[idx];
    for (let r = 0; r < 9; r++) {
      b[r] += x[r] * y;
      for (let c = 0; c < 9; c++) A[r][c] += x[r] * x[c];
    }
  }
  for (let d = 0; d < 9; d++) A[d][d] += 1e-6;
  return solveLinear9x9(A, b).map((c) => rintEven(c * L2R1_WEIGHT_SCALE));
}

function predictAr8Exact(history, weights, buggy) {
  if (!history.length) return 0;
  const values = new Array(Math.max(0, 8 - history.length)).fill(0).concat(history.slice(-8));
  let total = 0;
  for (let i = 0; i < 8; i++) total += weights[i] * values[i];
  // Exact reproduction of l2r1_codec.py:248 bug vs fix:
  total += buggy ? weights[8] * L2R1_WEIGHT_SCALE : weights[8];
  const sign = total < 0 ? -1 : 1;
  const absTotal = Math.abs(total);
  let q = Math.floor(absTotal / L2R1_WEIGHT_SCALE);
  const rem = absTotal % L2R1_WEIGHT_SCALE;
  if (rem * 2 > L2R1_WEIGHT_SCALE || (rem * 2 === L2R1_WEIGHT_SCALE && (q & 1) === 1)) q += 1;
  return sign * q;
}

/**
 * Exact JS reproduction of L2R1 fixed-point AR(8) encoder + preview decoder (`l2r1_codec.py`).
 */
export function simulateL2r1Codec({ driftSlope = 0.0015, coarseStep = 4, buggy = true } = {}) {
  const N = 1200;
  const qStep = 0.005;
  const quant = new Array(N);
  const syms = new Array(N);
  for (let t = 0; t < N; t++) {
    let v = 0.65 * Math.sin((2 * Math.PI * t) / 93) + 0.18 * Math.sin((2 * Math.PI * t) / 17) + driftSlope * t;
    if (t >= 410 && t < 432) v += ((t - 410) / 22) * 0.7;
    if (t >= 432 && t < 454) v += ((453 - t) / 22) * 0.7;
    const sym = rintEven(v / qStep);
    syms[t] = sym;
    quant[t] = sym * qStep;
  }

  const deltas = [];
  for (let i = 1; i < N; i++) deltas.push(syms[i] - syms[i - 1]);
  const weights = fitAr8Fixed(deltas);

  const preview = new Array(N);
  preview[0] = quant[0];
  let currSym = syms[0];
  const history = [];
  let sumAbsCoarse = 0;
  let escapeCount = 0;
  let maxPredictionErrSym = 0;
  let sqErrSum = 0;

  for (let i = 0; i < deltas.length; i++) {
    const trueDelta = deltas[i];
    const pred = predictAr8Exact(history, weights, buggy);
    const residual = trueDelta - pred;
    const coarseResidual = coarseStep * rintEven(residual / coarseStep);
    const baseDelta = pred + coarseResidual;
    sumAbsCoarse += Math.abs(coarseResidual);
    if (Math.abs(coarseResidual) * 2 > 254) escapeCount += 1;
    maxPredictionErrSym = Math.max(maxPredictionErrSym, Math.abs(residual));
    currSym += baseDelta;
    preview[i + 1] = currSym * qStep;
    const d = quant[i + 1] - preview[i + 1];
    sqErrSum += d * d;
    history.push(baseDelta);
    if (history.length > 8) history.shift();
  }

  const mse = sqErrSum / N;
  const minQ = Math.min(...quant);
  const maxQ = Math.max(...quant);
  const peak = Math.max(1e-12, maxQ - minQ);
  const psnrDb = mse === 0 ? 99 : 10 * Math.log10((peak * peak) / mse);

  return {
    buggy,
    driftSlope,
    biasScaled: weights[8],
    effectiveBiasTerm: buggy ? weights[8] * L2R1_WEIGHT_SCALE : weights[8],
    effectiveBiasSymbols: buggy ? weights[8] : +(weights[8] / L2R1_WEIGHT_SCALE).toFixed(4),
    psnrDb: +psnrDb.toFixed(2),
    maxPredictionErrSym,
    meanAbsCoarseSym: +(sumAbsCoarse / deltas.length).toFixed(2),
    escapeCount,
    quant,
    preview,
  };
}

// --- M3: OrthoCartridges Scaling & BF16 Truncation Data ---

export const ORTHO_SCALING_TSV = Object.freeze([
  { N: 1, regime: "frozen_0doc", pct: 20.00, toks: 165 },
  { N: 1, regime: "oracle_rag", pct: 60.00, toks: 1061 },
  { N: 1, regime: "cart_stack_natural", pct: 80.00, toks: 165 },
  { N: 2, regime: "frozen_0doc", pct: 19.23, toks: 176 },
  { N: 2, regime: "oracle_rag", pct: 69.23, toks: 1284 },
  { N: 2, regime: "cart_stack_natural", pct: 57.69, toks: 176 },
  { N: 2, regime: "cart_stack_output_gs", pct: 73.08, toks: 176 },
  { N: 2, regime: "cart_routed_bank", pct: 84.62, toks: 176 },
  { N: 4, regime: "frozen_0doc", pct: 34.00, toks: 175 },
  { N: 4, regime: "oracle_rag", pct: 72.00, toks: 1350 },
  { N: 4, regime: "cart_stack_natural", pct: 60.00, toks: 175 },
  { N: 4, regime: "cart_stack_output_gs", pct: 66.00, toks: 175 },
  { N: 4, regime: "cart_routed_bank", pct: 82.00, toks: 175 },
  { N: 8, regime: "frozen_0doc", pct: 34.69, toks: 169 },
  { N: 8, regime: "prompt_full_N", pct: 44.90, toks: 6178 },
  { N: 8, regime: "oracle_rag", pct: 69.39, toks: 1307 },
  { N: 8, regime: "cart_stack_natural", pct: 10.20, toks: 169 },
  { N: 8, regime: "cart_stack_output_gs", pct: 46.94, toks: 169 },
  { N: 8, regime: "cart_routed_bank", pct: 75.51, toks: 169 },
]);

export const ORTHO_BF16_MEASURED = Object.freeze({
  natural: { meanCos: 0.049610, maxCos: 0.241697, label: "自然训练叠加 (无正交)" },
  gsFp32: { meanCos: 2.463e-8, maxCos: 1.470e-7, label: "FP32 QR 输出子空间投影" },
  gsBf16: { meanCos: 4.044e-5, maxCos: 1.870e-4, label: "转存 torch.bfloat16 (7-bit 尾数截断)" },
  repoTsvSample: [
    { pair: "quantaflux+cryptonode", natMean: 0.014591, natMax: 0.114745, gsMean: 0.000001 },
    { pair: "chronoforge+cryptonode", natMean: 0.015424, natMax: 0.096013, gsMean: 0.000001 },
    { pair: "chronoforge+quantaflux", natMean: 0.013089, natMax: 0.083498, gsMean: 0.000001 },
    { pair: "glyphloom+quantaflux", natMean: 0.015911, natMax: 0.068258, gsMean: 0.000001 },
  ],
  pypiBase40: [
    { regime: "oracle_rag", pass: 19, pct: 47.50, tok: 886 },
    { regime: "2pkg_full", pass: 17, pct: 42.50, tok: 1293 },
    { regime: "sft_routed", pass: 17, pct: 42.50, tok: 189 },
    { regime: "kl_routed", pass: 15, pct: 37.50, tok: 189 },
    { regime: "sft_stack", pass: 14, pct: 35.00, tok: 189 },
    { regime: "gs_stack", pass: 13, pct: 32.50, tok: 189 },
    { regime: "frozen", pass: 5, pct: 12.50, tok: 189 },
  ],
  pypiQwen3: [
    { regime: "oracle_rag", pass: 32, pct: 80.00, tok: 886 },
    { regime: "2pkg_full", pass: 32, pct: 80.00, tok: 1293 },
    { regime: "kl_routed", pass: 26, pct: 65.00, tok: 189 },
    { regime: "sft_routed", pass: 25, pct: 62.50, tok: 189 },
    { regime: "gs_stack", pass: 24, pct: 60.00, tok: 189 },
    { regime: "frozen", pass: 9, pct: 22.50, tok: 189 },
  ],
});

export function evaluateOrthoMode({ nCarts = 8, mode = "gs_bf16" } = {}) {
  const n = [1, 2, 4, 8].includes(nCarts) ? nCarts : 8;
  const findReg = (reg) => ORTHO_SCALING_TSV.find((r) => r.N === n && r.regime === reg);
  const nat = findReg("cart_stack_natural");
  const gs = findReg("cart_stack_output_gs") || nat;
  const routed = findReg("cart_routed_bank") || nat;
  const oracle = findReg("oracle_rag");
  const bf16Drift = mode === "gs_bf16" ? ORTHO_BF16_MEASURED.gsBf16 : mode === "gs_fp32" ? ORTHO_BF16_MEASURED.gsFp32 : ORTHO_BF16_MEASURED.natural;
  return {
    n,
    mode,
    naturalPct: nat.pct,
    gsPct: gs.pct,
    routedPct: routed.pct,
    oraclePct: oracle.pct,
    cartTok: nat.toks,
    oracleTok: oracle.toks,
    meanCos: bf16Drift.meanCos,
    maxCos: bf16Drift.maxCos,
    label: bf16Drift.label,
  };
}

// --- M4: pytest-pqtls Evidence Gate + Pelican Ride ASCII Raymarcher ---

export const PQTLS_EVIDENCE_MATRIX = Object.freeze({
  source_finding: {
    title: "Source Finding (静态 AST 发现)",
    proves: "被扫描本地检出目录内存在目标 HTTP/TLS/加密调用模式（如 test_fixture.py:79 httpx.get，test_drift.py:74 hashlib.sha256）。",
    cannotProve: "无法证明运行时是否真正路由注册、是否经过负载均衡其他 TLS 段落、或消化函数是否用于安全目的（标记 purpose_unresolved）。",
    realOutput: `{ "source_files": { ".py": 20 }, "findings": [ { "file": "test_fixture.py", "line": 79, "framework": "httpx", "declaration": "get" } ], "crypto_inventory": { "api": "hashlib.sha256", "use": "unknown", "reason": "purpose_unresolved" } }`,
  },
  hybrid_probe: {
    title: "Hybrid Endpoint Probe (在线握手探测)",
    proves: "向配置源点发起的证书已验证 TLS 1.3 握手中，服务端从探测报价里选定了 X25519MLKEM768 混合密钥交换。",
    cannotProve: "不证明真实业务客户端行为、不代表 LB 后全量节点、也不覆盖证书签名算法或应用层 HTTP 语义。",
    realOutput: `pytest-pqtls offline core: 319 passed, 16 skipped in 3.05s (11 suites).\n7 suites skipped/errored in current macOS env due to missing trustme / httpx / cryptography.`,
  },
  limitations_gate: {
    title: "LIMITATIONS.md 合规边界原则",
    proves: "明确区分「源码发现 / 环回探针 / 客户端夹具 / 漂移基线 / NGINX 计数」各自可证明与仍需独立证据的边界。",
    cannotProve: "不替云厂商控制台或生产多跳链路开白条；PR 门禁失败若缺基线则保留候选 SARIF 而不静默放行。",
    realOutput: `Discovery adapters: FastAPI, Flask, Django, Java/Kotlin Spring, Requests, HTTPX.\nMac collector note: Rust collector live check ran on Linux x86-64; offline Python scan runs on 3.10+.`,
  },
});

const PELICAN_RAMP = " .:-=+*#%@";

/**
 * Pure-text <pre> 3D wireframe + SDF-shaded bicycle & pelican silhouette inspired by chetaslua/pelican-ride.
 */
export function renderPelicanAsciiFrame(angleRad = 0.45, cols = 58, rows = 20) {
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(" "));
  const zbuf = Array.from({ length: rows }, () => new Array(cols).fill(1e9));
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  const plot = (x, y, z, ch, shade = 0.7) => {
    // Rotate around Y axis and apply mild perspective
    const rx = x * cosA - z * sinA;
    const rz = x * sinA + z * cosA + 4.4;
    if (rz <= 0.5) return;
    const scale = 2.6 / rz;
    const sx = Math.round(cols * 0.5 + rx * scale * 13.5);
    const sy = Math.round(rows * 0.56 - y * scale * 6.5);
    if (sx < 0 || sx >= cols || sy < 0 || sy >= rows) return;
    if (rz < zbuf[sy][sx]) {
      zbuf[sy][sx] = rz;
      grid[sy][sx] = ch || PELICAN_RAMP[Math.min(PELICAN_RAMP.length - 1, Math.max(1, Math.round(shade * (PELICAN_RAMP.length - 1))))];
    }
  };

  const drawSeg = (x0, y0, z0, x1, y1, z1, steps, ch) => {
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      plot(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t, ch);
    }
  };

  // Ground scrolling dashes
  for (let gx = -2.4; gx <= 2.4; gx += 0.22) {
    plot(gx, -1.05, 0, Math.round((gx + angleRad) * 3) % 2 === 0 ? "_" : ".");
  }

  // Two wheels (torus ring approximation)
  for (const wx of [-1.05, 1.05]) {
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      const x = wx + 0.52 * Math.cos(a);
      const y = -0.52 + 0.52 * Math.sin(a);
      const slopeCh = Math.abs(Math.sin(a)) > 0.75 ? "-" : Math.abs(Math.cos(a)) > 0.75 ? "|" : (Math.cos(a) * Math.sin(a) > 0 ? "\\" : "/");
      plot(x, y, 0, slopeCh);
      if (k % 7 === 0) drawSeg(wx, -0.52, 0, x, y, 0, 5, "+");
    }
  }

  // Bike diamond frame + handlebar + fork
  drawSeg(-1.05, -0.52, 0, -0.15, -0.45, 0, 14, "=");
  drawSeg(-1.05, -0.52, 0, -0.35, 0.28, 0, 14, "/");
  drawSeg(-0.35, 0.28, 0, 0.72, 0.34, 0, 16, "-");
  drawSeg(0.72, 0.34, 0, 1.05, -0.52, 0, 14, "\\");
  drawSeg(-0.15, -0.45, 0, 0.72, 0.34, 0, 14, "/");
  drawSeg(0.72, 0.34, 0, 0.65, 0.62, 0.25, 8, "/");
  drawSeg(0.72, 0.34, 0, 0.65, 0.62, -0.25, 8, "/");

  // Pelican body ellipsoid + wing + neck + long beak + throat pouch
  for (let iy = -4; iy <= 4; iy++) {
    for (let ix = -6; ix <= 6; ix++) {
      const u = ix / 6, v = iy / 4;
      if (u * u + v * v <= 1) {
        const z = Math.sqrt(Math.max(0, 1 - u * u - v * v)) * 0.35;
        const shade = 0.45 + 0.45 * (1 - u * u) + 0.1 * v;
        plot(-0.22 + u * 0.58, 0.68 + v * 0.30, z, null, shade);
        plot(-0.22 + u * 0.58, 0.68 + v * 0.30, -z, null, shade * 0.75);
      }
    }
  }
  // Neck & head
  drawSeg(0.22, 0.85, 0, 0.46, 1.32, 0, 10, "#");
  plot(0.48, 1.38, 0.10, "o");
  // Long Pelican Beak & Pouch (distinctive signature!)
  drawSeg(0.54, 1.38, 0, 1.48, 1.18, 0, 16, ">");
  drawSeg(0.52, 1.24, 0.08, 1.35, 1.16, 0, 12, "U");
  // Pedaling legs (IK phase driven by angleRad)
  const pedalX = -0.15 + 0.22 * Math.cos(angleRad * 2.5);
  const pedalY = -0.45 + 0.22 * Math.sin(angleRad * 2.5);
  drawSeg(-0.18, 0.42, 0.12, pedalX, pedalY, 0.14, 10, "|");

  return grid.map((r) => r.join("")).join("\n");
}
