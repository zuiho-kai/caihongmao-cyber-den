// Lab 95 Verified Simulation Engine & M5 Max Empirical Telemetry
// All benchmarks & bug findings recorded directly on Apple M5 Max (18 CPU / 40 GPU, macOS 27.0, PyTorch 2.15.0 MPS, Node v24.21.0) on 2026-12-09.

export const TS71_BENCH = {
  cpuCores: 18,
  moduleCount: 602,
  modes: {
    noEmit: {
      label: "--noEmit (skipLibCheck: true)",
      rows: [
        { id: "ts59", name: "TS 5.9.3 (Node JS)", wallMs: 5778.39, userMs: 6340, sysMs: 70, rssMb: 368.28, checkers: 1, tag: "JS 单进程" },
        { id: "go1", name: "TS 7.1.1-rc (--singleThreaded)", wallMs: 145.35, userMs: 180, sysMs: 20, rssMb: 116.53, checkers: 1, tag: "39.8×" },
        { id: "go4", name: "TS 7.1.1-rc (默认 4 checkers)", wallMs: 75.12, userMs: 340, sysMs: 60, rssMb: 131.05, checkers: 4, tag: "76.9× 最优" },
        { id: "go18", name: "TS 7.1.1-rc (--checkers 18)", wallMs: 75.14, userMs: 650, sysMs: 90, rssMb: 219.95, checkers: 18, tag: "+67.8% RSS 零提速" },
      ],
    },
    noEmitNoSkip: {
      label: "--noEmit --skipLibCheck false",
      rows: [
        { id: "ts59", name: "TS 5.9.3 (skipLibCheck=false)", wallMs: 6385.77, userMs: 7200, sysMs: 80, rssMb: 386.36, checkers: 1, tag: "JS 基准" },
        { id: "go4", name: "TS 7.1.1-rc (skipLibCheck=false)", wallMs: 115.9, userMs: 400, sysMs: 60, rssMb: 153.09, checkers: 4, tag: "55.1×" },
      ],
    },
    emit: {
      label: "Full Emit (.js + .d.ts)",
      rows: [
        { id: "ts59", name: "TS 5.9.3 Full Emit", wallMs: 5928.11, userMs: 6620, sysMs: 110, rssMb: 390.89, checkers: 1, tag: "JS 基准" },
        { id: "go4", name: "TS 7.1.1-rc Full Emit", wallMs: 99.8, userMs: 390, sysMs: 240, rssMb: 144.69, checkers: 4, tag: "59.4×" },
      ],
    },
    wasm: {
      label: "Go Native IPC vs WASI tsc.wasm",
      rows: [
        { id: "sync_init", name: "typescript/sync Go IPC 冷启", wallMs: 23.23, userMs: 23, sysMs: 4, rssMb: 42.0, checkers: 1, tag: "createSnapshot" },
        { id: "sync_upd", name: "typescript/sync 增量快照(中位)", wallMs: 41.46, userMs: 41, sysMs: 6, rssMb: 44.0, checkers: 1, tag: "min 37.82 ms" },
        { id: "wasm_comp", name: "WebAssembly.compile(52.6MB)", wallMs: 22.39, userMs: 22, sysMs: 2, rssMb: 96.0, checkers: 1, tag: "tsc.wasm" },
        { id: "wasm_check", name: "WASI 首快照诊断 (TS2322)", wallMs: 113.0, userMs: 113, sysMs: 8, rssMb: 128.0, checkers: 1, tag: "inst 38 ms" },
      ],
    },
  },
  features: [
    {
      name: "环境声明导入属性 (ambient import attrs)",
      ts5: "exit 2 · TS1005 ';' expected",
      ts7: "exit 0 · 缺文件准确报 TS2307",
      verdict: "NEW",
    },
    {
      name: "Source-Phase Imports (import source)",
      ts5: "exit 2 · 语法解析失败 TS1005",
      ts7: "exit 0 · 解析 AbstractModuleSource",
      verdict: "NEW",
    },
    {
      name: "分布式条件类型约束收紧",
      ts5: "exit 0 · 静默放行潜在不安全协变",
      ts7: "exit 2 · TS2344 'B' does not satisfy 'A'",
      verdict: "BREAKING",
    },
    {
      name: "--disableDynamicImportExtensionRewriting",
      ts5: "exit 1 · TS5023 Unknown compiler option",
      ts7: "exit 0 · 保留动态导入原始后缀",
      verdict: "NEW",
    },
    {
      name: "--lib es2026 / esnext 新 API",
      ts5: "exit 1 · TS6046 拒绝 es2026 参数",
      ts7: "exit 0 · 完整识别 ES2026 类型库",
      verdict: "NEW",
    },
    {
      name: "Go IPC Snapshot Schema 差异",
      ts5: "无原生 sync Snapshot API",
      ts7: "需传 createPrograms:[{rootFiles,compilerOptions}]",
      verdict: "DIFF",
    },
    {
      name: "cf@1.0.0 cloudflare.config.ts 校验",
      ts5: "无 es2026 / with{type:'cf-worker'}",
      ts7: "博客省略 worker 壳报错 TS2345；补齐后 exit 0",
      verdict: "FIX",
    },
  ],
};

export function evalTsCheckerScaling({ checkers = 4, mode = "noEmit" } = {}) {
  const k = Math.max(1, Math.min(18, Math.round(checkers)));
  if (mode === "noEmitNoSkip") {
    return {
      checkers: k,
      estWallMs: Number((115.9 + (k < 4 ? (4 - k) * 28 : 0)).toFixed(2)),
      estRssMb: Number((138 + k * 3.8).toFixed(2)),
      speedupVsTs5: Number((6385.77 / (115.9 + (k < 4 ? (4 - k) * 28 : 0))).toFixed(1)),
      note: "skipLibCheck=false 扫描完整 lib/*.d.ts；602 模块下 4 checkers 已达 55.1×",
    };
  }
  if (mode === "emit") {
    return {
      checkers: k,
      estWallMs: Number((99.8 + (k < 4 ? (4 - k) * 22 : 0)).toFixed(2)),
      estRssMb: Number((130 + k * 3.7).toFixed(2)),
      speedupVsTs5: Number((5928.11 / (99.8 + (k < 4 ? (4 - k) * 22 : 0))).toFixed(1)),
      note: "完整输出 .js + .d.ts：99.8 ms vs TS 5.9.3 的 5928.11 ms (59.4×)",
    };
  }
  // Empirically anchored piece-wise interpolation across checkers 1 (145.35ms, 116.53MiB), 4 (75.12ms, 131.05MiB), 18 (75.14ms, 219.95MiB)
  let wallMs, rssMb, userMs;
  if (k <= 4) {
    const t = (k - 1) / 3;
    wallMs = 145.35 + (75.12 - 145.35) * Math.pow(t, 0.72);
    rssMb = 116.53 + (131.05 - 116.53) * t;
    userMs = 180 + (340 - 180) * t;
  } else {
    const t = (k - 4) / 14;
    wallMs = 75.12 + 0.02 * t;
    rssMb = 131.05 + (219.95 - 131.05) * t;
    userMs = 340 + (650 - 340) * t;
  }
  return {
    checkers: k,
    estWallMs: Number(wallMs.toFixed(2)),
    estRssMb: Number(rssMb.toFixed(2)),
    estUserMs: Math.round(userMs),
    speedupVsTs5: Number((5778.39 / wallMs).toFixed(1)),
    rssOverheadPct: Number((((rssMb - 131.05) / 131.05) * 100).toFixed(1)),
    saturated: k >= 4,
    note: k <= 4
      ? "1→4 checkers 显著吃满类型检查并行度，4 核下飙到 76.9× (75.12 ms)"
      : "超过 4 checkers 后 AST 解析/合并已瓶颈化，18 核耗时停在 75.14 ms 但内存暴涨 +67.8%",
  };
}

export const ARITHEIA_MPS = {
  reference: {
    version: "exact-signed-unit-v050-20260912",
    probes: 68,
    seeds: 8,
    sha256Prefix: "26116f65a19cbd94",
  },
  stackCheck: {
    status: "NO_ANOMALY_OBSERVED",
    totalCheckedValues: 5667758520,
    badValues: 0,
    probesPassed: 204,
    probesTotal: 204,
    paths: [
      { path: "Matrix BF16", status: "PASS", checked: 1889252840, note: "68/68 · 24-bit 累加" },
      { path: "Matrix FP16", status: "PASS", checked: 1889252840, note: "68/68 · 24-bit 累加" },
      { path: "Matrix FP32 (TF32 off)", status: "PASS", checked: 1889252840, note: "68/68" },
      { path: "Matrix TF32 / FP64 / FP4", status: "UNSUPPORTED", checked: 0, note: "MPS_HAS_NO_FLOAT64 / CUDA_ONLY" },
    ],
  },
  opsExact: {
    status: "NO_ANOMALY_OBSERVED",
    pass: 30490,
    notApplicable: 2530,
    invalidShape: 98,
    skippedBudget: 143,
    highlights: [
      { op: "matmul", pass: 819, skipped: 102, note: "bf16(8,24) · fp16(11,24) · fp32(24,24)" },
      { op: "matmul_cancellation", pass: 411, skipped: 0, note: "+L/±1/-L 跨 512 段零误差抵消" },
      { op: "matmul_coverage", pass: 9370, skipped: 0, note: "K=1..1151 边界尺寸无漏损" },
      { op: "matmul_lowp (int8)", pass: 13, skipped: 6, note: "fp4/fp8 NOT_APPLICABLE" },
    ],
  },
  opsRounding: {
    status: "NO_ANOMALY_OBSERVED",
    pass: 3772,
    ftzDiff: 31,
    notApplicable: 564,
    invalidShape: 112,
    skippedBudget: 3,
    precheckVerdict: "PREMISE_HOLDS",
    ulps1M: [
      { op: "div", maxUlps: 0.0, maxAbs: "0.00e+0" },
      { op: "erf", maxUlps: 0.9286, maxAbs: "5.54e-8" },
      { op: "exp", maxUlps: 1.3537, maxAbs: "4.05e+1" },
      { op: "tanh", maxUlps: 1.6716, maxAbs: "9.96e-8" },
      { op: "log", maxUlps: 1.8154, maxAbs: "8.66e-7" },
      { op: "cos", maxUlps: 2.0112, maxAbs: "1.19e-7" },
      { op: "sin", maxUlps: 2.1061, maxAbs: "1.21e-7" },
      { op: "sigmoid", maxUlps: 3.0858, maxAbs: "8.73e-8" },
    ],
  },
  soak: {
    rounds: 30,
    failed: 0,
    knownStackIssue: 0,
    errors: 0,
    skippedForMem: 0,
    hostS: 0.005,
    deviceS: 2.423,
    note: "zero_sum on fp16 -> MPS_FP16_ACCUMULATOR_WIDTH_NOT_GUARANTEED",
  },
  auditFindings: [
    {
      repo: "Aritheia",
      target: "agrel_public/network.py:48",
      finding: "allow_local_http=True 漏加 ProxyHandler({})；开 HTTP_PROXY 时 test_download.py 5 项全报 HTTP 502，清代理后 6/6 PASS (2.56s)",
      severity: "BUG",
    },
    {
      repo: "Aritheia",
      target: "known_issues.py · Accelerate KNOWN-1",
      finding: "macOS 27.0 现场调用 Accelerate.framework sgemm_ 实测 wrong rows = none，Apple 已修 0×NaN Bug 致 mock 误判 HOST_SIDE_ONLY",
      severity: "FIXED_UPSTREAM",
    },
    {
      repo: "Aritheia",
      target: "test_release_text_and_isolation.py:111",
      finding: ".replace('r0','R') 无差别的字串替换把 macOS 临时路径 /var/folders/dr/.../gm9qd8r0000gn/ 破坏",
      severity: "BUG",
    },
    {
      repo: "Aritheia",
      target: "int4_oracle.py (CPU verify-only)",
      finding: "eager 模式 26 用例 verified (exit 0)；drop-tail 故意错配在 shape [3,1,8] 当场拦截 (2/3 mismatch, exit 1)",
      severity: "VERIFIED",
    },
    {
      repo: "RSI-Exam",
      target: "infra/prompts/hy_read_guard.py:128",
      finding: "target.resolve(strict=True) 先于 line 132 os.open(..., os.O_NOFOLLOW) 执行！png-as-.txt/UTF-16 SVG 全拦，唯独 symlink_blocked 返回 ALLOW",
      severity: "BYPASS",
    },
    {
      repo: "DuoDiscover",
      target: "Google Antigravity /teamwork",
      finding: "2.69× Masked Dense MLA、-55.1% Borg 中断、Kendall τ>=0.5 门槛；发现 >40% 传统代理指标已失效漂移",
      severity: "BENCH",
    },
  ],
};

export function evalDuoDiscoverDrift({ kendallTau = 0.56, noiseStd = 0.15 } = {}) {
  const tau = Math.max(-0.5, Math.min(0.95, Number(kendallTau)));
  const drifted = tau < 0.5;
  const falsePositivePct = Number(Math.max(4, Math.min(82, (1 - tau) * 52 + noiseStd * 40)).toFixed(1));
  const speedupRetained = Number((1 + Math.max(0, tau) * 1.85).toFixed(2));
  return {
    tau,
    drifted,
    falsePositivePct,
    speedupRetained,
    status: drifted ? "DISCARDED (τ < 0.50 代理漂移淘汰)" : "ACCEPTED (τ >= 0.50 进入真实验证)",
  };
}

export const RIBOLOOP_DATA = {
  alphaParams: 9423961,
  alphaSharedParams: 8204160,
  betaParams: 33691161,
  denseEquivalentParams: 99847705,
  pytestSummary: "61 passed, 1 warning (2.13s, clean env)",
  alphaBf16Ms: 12.3,
  alphaBf16MaxDiff: 0.12278,
  betaCpuMs: 194.27,
  betaMpsMs: 30.22,
  depthSweep: [
    { k: 1, cpuMs: 16.8, mpsMs: 2.58, speedup: 6.5, diff: 9.537e-7 },
    { k: 4, cpuMs: 61.29, mpsMs: 17.81, speedup: 3.44, diff: 1.192e-6 },
    { k: 8, cpuMs: 121.48, mpsMs: 25.83, speedup: 4.7, diff: 9.537e-7 },
    { k: 12, cpuMs: 202.45, mpsMs: 33.75, speedup: 6.0, diff: 9.537e-7 },
    { k: 16, cpuMs: 259.27, mpsMs: 41.18, speedup: 6.3, diff: 9.537e-7 },
    { k: 20, cpuMs: 330.85, mpsMs: 49.63, speedup: 6.67, diff: 1.192e-6 },
  ],
};

export const CLOAK_DATA = {
  melSegments: [
    { id: "content_800", name: "前段有声区 (800f, ε=0.2)", deltaIn: 64.0, deltaOut: 54.6, survivalPct: 85.31, linfOut: 0.3074, gateOpen: 0.7132 },
    { id: "contiguous_200", name: "连续核心段 (200f)", deltaIn: 32.0, deltaOut: 26.91, survivalPct: 84.11, linfOut: 0.29, gateOpen: 0.7027 },
    { id: "scattered_200", name: "分散高频窗 (200f)", deltaIn: 32.0, deltaOut: 26.91, survivalPct: 84.09, linfOut: 0.2701, gateOpen: 0.7186 },
    { id: "appended_pad_200", name: "尾部静音补段 (200f)", deltaIn: 32.0, deltaOut: 9.54, survivalPct: 29.82, linfOut: 0.1116, gateOpen: 0.2899 },
  ],
  sarSteer: {
    cosKeepOrth: 1.0,
    cosKeepCorr: 0.6,
    normDropCorr: 0.4,
    jacRatio: 50.1,
    signSumCePct: 50.94,
    signNormCePct: 75.48,
  },
};

export function evalRiboAndCloak({ depthK = 12, jacScale = 50.1 } = {}) {
  const k = Math.max(1, Math.min(20, Math.round(depthK)));
  // Interpolate measured depth points
  const pts = RIBOLOOP_DATA.depthSweep;
  let lo = pts[0], hi = pts[pts.length - 1];
  for (let i = 0; i < pts.length - 1; i++) {
    if (k >= pts[i].k && k <= pts[i + 1].k) {
      lo = pts[i];
      hi = pts[i + 1];
      break;
    }
  }
  const t = hi.k === lo.k ? 0 : (k - lo.k) / (hi.k - lo.k);
  const cpuMs = Number((lo.cpuMs + (hi.cpuMs - lo.cpuMs) * t).toFixed(2));
  const mpsMs = Number((lo.mpsMs + (hi.mpsMs - lo.mpsMs) * t).toFixed(2));
  const speedup = Number((cpuMs / mpsMs).toFixed(2));

  // Cloak Jacobian imbalance: normalized gradient avoids CE collapse when |∇φ| >> |∇CE|
  const ratio = Math.max(1, Number(jacScale));
  const sumAgree = Number((100 * (0.5 + 0.25 / Math.sqrt(ratio / 2))).toFixed(2));
  const normAgree = 75.48;
  return { k, cpuMs, mpsMs, speedup, jacRatio: ratio, sumAgree, normAgree };
}

export const OSCP_DATA = {
  qwen2LossDense: 7.720277,
  qwen2LossTgt: 7.720277,
  maxLpDiff: 4.768e-7,
  maxGradDiff: 5.96e-8,
  denseLogitElems: 262144,
  tgtLogitElems: 40960,
  memReductionX: 6.4,
  fullChars: 434,
  traceChars: 287,
  netChars: 106,
  compressX: 4.09,
  traceItems: 4,
  groupNormWeight: 0.6667,
  sampleEscapedDiff: {
    add: [["at", "mug", "shelf"], ["clean", "\\u003c|im_end|>mug"]],
    remove: [["dirty", "mug"], ["holding", "mug"]],
  },
};

export function evalAtkinson4Color({ mode = "atkinson", width = 16, height = 8 } = {}) {
  // Deterministic 4-color gradient test grid (Black=0, White=1, Yellow=2, Red=3)
  const palette = [
    { name: "Black", hex: "#0f172a", rgb: [15, 23, 42] },
    { name: "White", hex: "#f8fafc", rgb: [248, 250, 252] },
    { name: "Yellow", hex: "#facc15", rgb: [250, 204, 21] },
    { name: "Red", hex: "#ef4444", rgb: [239, 68, 68] },
  ];
  const w = width, h = height;
  const buf = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      const v = y / (h - 1);
      buf.push([
        255 * (0.15 + 0.85 * u),
        255 * (0.15 + 0.78 * (1 - v) * u),
        255 * (0.18 + 0.75 * (1 - u) * (1 - v)),
      ]);
    }
  }
  const indices = new Uint8Array(w * h);
  const kernel = mode === "atkinson"
    ? [[1,0,1/8],[2,0,1/8],[-1,1,1/8],[0,1,1/8],[1,1,1/8],[0,2,1/8]] // diffuses 6/8 (75%)
    : [[1,0,7/16],[-1,1,3/16],[0,1,5/16],[1,1,1/16]]; // diffuses 16/16 (100%)
  let transitions = 0;
  let totalAbsErr = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const px = buf[idx];
      let best = 0, bestD = Infinity;
      for (let p = 0; p < palette.length; p++) {
        const c = palette[p].rgb;
        const d = (px[0]-c[0])**2 + (px[1]-c[1])**2 + (px[2]-c[2])**2;
        if (d < bestD) { bestD = d; best = p; }
      }
      indices[idx] = best;
      if (x > 0 && indices[idx] !== indices[idx - 1]) transitions++;
      const chosen = palette[best].rgb;
      const err = [px[0] - chosen[0], px[1] - chosen[1], px[2] - chosen[2]];
      totalAbsErr += Math.abs(err[0]) + Math.abs(err[1]) + Math.abs(err[2]);
      for (const [dx, dy, wt] of kernel) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && nx < w && ny < h) {
          const nIdx = ny * w + nx;
          buf[nIdx][0] += err[0] * wt;
          buf[nIdx][1] += err[1] * wt;
          buf[nIdx][2] += err[2] * wt;
        }
      }
    }
  }
  // 2bpp packed RLE-like estimate matching D.O.P.E. 250B LZO APDU budget
  const estLzoBytes = Math.round((w * h * 0.25) + transitions * 0.45);
  return {
    mode,
    width: w,
    height: h,
    diffusionRatio: mode === "atkinson" ? "6/8 (75%)" : "16/16 (100%)",
    transitions,
    avgRgbErr: Number((totalAbsErr / (w * h * 3)).toFixed(1)),
    estLzoBytes,
    apduChunks250B: Math.ceil(estLzoBytes / 250),
    palette,
    indices: Array.from(indices),
  };
}

export const GEEK_RADAR_1500 = [
  {
    source: "Google Antigravity · DuoDiscover",
    title: "/teamwork 自治代码优化实战：2.69× MLA 加速与 >40% 指标漂移",
    detail: "针对 DeepSeek-V4 规模 Masked Dense MLA 实现 2.69× 加速、Borg 中断降 55.1%、DPC4 升 5.0%；确立 Kendall τ >= 0.50 代理筛查铁律（>40% 代理已失效），Hydrogen $8,826/2.10× vs Carbon $12,305/1.97×。",
    url: "https://antigravity.google/blog/autonomous-codebase-optimization-with-teamwork/",
  },
  {
    source: "AllenAI Blog · SPECTER3",
    title: "科研检索嵌入跃迁：32K 上下文 + 1-bit 32×~128× 零损失压缩",
    detail: "推出 270M/0.6B/4B/late 族谱与 SPECTER-Bench 54 集，ModernBERT+GPT-6.1 滤假阴性并从 zerank-2 蒸馏；本机向量压测实锤 1024 维 FP32 与 1-bit (32×) 及 256 维 1-bit (128×) Prec@20 同达 100.0%。",
    url: "https://huggingface.co/blog/allenai/specter3",
  },
  {
    source: "OpenRouter × Stripe · Jeveration",
    title: "3.13Q Token 年报 & 78ms 单步生图 Qwen3.5-4B (122×)",
    detail: "OpenRouter 年报显示开权 Token 增 123×（闭权 15×）、输入输出比从 11.5 翻至 45.7；同榜 Jeveration (2611.24738) 将 512px 生图压进 78 ms 单次前向，较 Janus-Pro-7B 快 122×。",
    url: "https://stripe.com/blog/analyzing-quadrillions-of-tokens-processed-on-openrouter-2026",
  },
  {
    source: "Show HN · D.O.P.E. × Lobsters Sans AI",
    title: "13.56 MHz 墨水屏 NFC 四坑与反 AI 字体 100% 无障碍翻车",
    detail: "D.O.P.E. 靠跳过 SELECT AID、250B LZO APDU 与 Atkinson 6/8 抖动避开 EZSign 硬件/Nothing Glyph 缺陷；对侧 Sans AI PUA 映射虽 0% ASCII 重合却致盲人读屏 100% 失灵。",
    url: "https://spell.host/s/dope/",
  },
  {
    source: "Cloudflare Changelog · R2 & Insights",
    title: "R2 存储 2027 涨至 $0.0185/GB · Share insights 与 Verus HTTP 代理",
    detail: "2027 年 R2 标准存储由 $0.015 调至 $0.0185/GB-月（零出口费），Share page insights 2027-01-15 默认开启；Lobsters 同步出现 Verus 形式化验证 RFC 9112 代理 ironhttp。",
    url: "https://developers.cloudflare.com/changelog/post/2026-12-08-r2-pricing-update/",
  },
  {
    source: "HN 前沿 · CIA(t) / Earth 64 / Roman",
    title: "时间维密码学模型 & 地球任意坐标变马里奥 64 & 7500 年星光",
    detail: "yy8402 提出将实时钟纳入可组合协议的 CIA(t) 抽象；Earth 64 浏览器本地切图打包 .bps/.z64；Your Roman Pixel 从 13 亿像素船底座星云追踪单像素 7,500 年光子旅程；CdO 光频时间反射。",
    url: "https://yy8402.github.io/blog/ai-and-the-foundations-of-information-security/",
  },
];
