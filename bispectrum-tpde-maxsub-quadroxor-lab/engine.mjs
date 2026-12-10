/**
 * Lab 90 Interactive Engine:
 * M1: geometric-intelligence/bispectrum v0.5.1 on Apple M5 Max (MPS vs CPU 1/8/16t + invert() TypeError audit)
 * M2: tpde2/tpde (ELF64 A64/X64 on macOS) + rustc 1.97.1 -Ztime-passes M5 Max profile
 * M3: Sequential -> Parallel Maximum Subarray Sum (Tropical Affine Monoid on M5 Max 1..18 threads)
 * M4: arXiv:2612.10752 (Quadro XOR Lean 4) Audit + 3-Scalar Cosine Baseline + Dec 9 10:00 Geek Radar
 */

// ── M1: Bispectrum v0.5.1 Benchmarks & Audit on Apple M5 Max ─────────────────
export const BISPECTRUM_M5MAX_BENCH = [
  {
    module: "CnonCn",
    group: "C_128",
    settings: "n=128",
    outSize: 128,
    cpu1Ms: 0.0156,
    cpu8Ms: 0.0158,
    cpu16Ms: 0.0155,
    mpsMs: 0.0855,
    m5ProCpu1Ms: 0.02,
    m5ProMpsMs: 0.08,
    h100InfMs: 0.12,
    mpsCpuMaxDiff: null,
    note: "小分组 DFT 仅需 15.6 µs，CPU L1 远快于 MPS 调度开销 (5.5×)",
  },
  {
    module: "TorusOnTorus",
    group: "C_32 × C_32",
    settings: "ns=(32,32)",
    outSize: 1024,
    cpu1Ms: 0.1055,
    cpu8Ms: 0.1597,
    cpu16Ms: 0.2227,
    mpsMs: 0.1498,
    m5ProCpu1Ms: 0.10,
    m5ProMpsMs: 0.07,
    h100InfMs: 0.07,
    mpsCpuMaxDiff: null,
    note: "16 线程反比单核慢 2.11×；且 forward() 拒绝 invert() 返回的 complex 张量",
  },
  {
    module: "DnonDn",
    group: "D_32 (|G|=64)",
    settings: "n=32",
    outSize: 245,
    cpu1Ms: 0.0903,
    cpu8Ms: 0.1256,
    cpu16Ms: 0.1574,
    mpsMs: 0.7002,
    m5ProCpu1Ms: 0.10,
    m5ProMpsMs: 0.30,
    h100InfMs: 0.48,
    mpsCpuMaxDiff: null,
    note: "二面体矩阵规约在 CPU 1 核达 90.3 µs，反超 MPS 7.75×",
  },
  {
    module: "SO2onDisk",
    group: "SO(2) × Disk",
    settings: "L=16",
    outSize: 76,
    cpu1Ms: 0.0308,
    cpu8Ms: 0.0315,
    cpu16Ms: 0.0315,
    mpsMs: 0.1714,
    m5ProCpu1Ms: 0.04,
    m5ProMpsMs: 0.69,
    h100InfMs: 0.21,
    mpsCpuMaxDiff: null,
    note: "Fourier-Bessel 预计算缓存命中极高，M5 Max CPU 30.8 µs 反超 MPS 5.56×",
  },
  {
    module: "SO3onS2",
    group: "SO(3) on S^2",
    settings: "lmax=16, 64×128",
    outSize: 426,
    cpu1Ms: 6.205,
    cpu8Ms: 2.287,
    cpu16Ms: 2.254,
    mpsMs: 0.6592,
    m5ProCpu1Ms: 5.75,
    m5ProMpsMs: 0.82,
    h100InfMs: 0.20,
    mpsCpuMaxDiff: 2.328e-9,
    note: "唯一由 MPS 压倒性胜出的球谐网格模组：比 CPU 1t 快 9.41×、比 16t 快 3.42×",
  },
  {
    module: "OctaonOcta",
    group: "Octahedral O",
    settings: "|O|=24",
    outSize: 172,
    cpu1Ms: 0.1063,
    cpu8Ms: 0.1066,
    cpu16Ms: 0.1051,
    mpsMs: 0.8773,
    m5ProCpu1Ms: 0.11,
    m5ProMpsMs: 0.41,
    h100InfMs: 0.60,
    mpsCpuMaxDiff: null,
    note: "24 阶八面体群 CG 收缩仅 105 µs，MPS GPU 反而多 8.3× 内核启动成本",
  },
];

export const BISPECTRUM_AUDIT_FINDINGS = [
  {
    area: "Pytest 套件 (M5 Max + torch 2.11)",
    status: "860 PASS / 46 SKIP / 3 ERR",
    detail: "46 项 CUDA 用例正常跳过；3 项 ERROR 均在 test_camera_ready_jobs.py:53，因 run_data_pareto_sweep.sh:35 硬编码读取 .venv/bin/activate",
  },
  {
    area: "macOS Wheel 依赖断点",
    status: "GAP (pyproject.toml:46)",
    detail: "torch-harmonics>=0.9 在 PyPI 仅发 manylinux x86_64 wheel；macOS ARM64 须从源码编译 0.8.0 sdist 才可跑通全部球谐测试",
  },
  {
    area: "CnonCn 无损逆向与相位对齐",
    status: "VERIFIED (1.51e-14)",
    detail: "平移不变误差 1.525e-12；invert() 返回带分数步字符相位的复数信号 (max_imag=2.575)，回代 forward 误差 2.81e-12，补回 1 个相位角后复原实信号误差 1.51e-14",
  },
  {
    area: "TorusOnTorus API 往返断裂",
    status: "ASYMMETRY BUG (torus_on_torus.py:182)",
    detail: "invert() 同样返回 complex128 张量，但 forward() 第 181-182 行显式抛 TypeError('f must be a real-valued tensor')，无法像 CnonCn 一样直接 forward(invert(b))",
  },
];

export function queryBispectrumDeviceRow(moduleName, backend = "cpu1") {
  const r = BISPECTRUM_M5MAX_BENCH.find(x => x.module === moduleName) || BISPECTRUM_M5MAX_BENCH[0];
  const map = { cpu1: r.cpu1Ms, cpu8: r.cpu8Ms, cpu16: r.cpu16Ms, mps: r.mpsMs };
  const selectedMs = map[backend] ?? r.cpu1Ms;
  const candidates = [["cpu1", r.cpu1Ms], ["cpu8", r.cpu8Ms], ["cpu16", r.cpu16Ms], ["mps", r.mpsMs]];
  const [bestBackend, bestMs] = candidates.reduce((a, b) => (b[1] < a[1] ? b : a));
  return {
    ...r,
    backend,
    selectedMs,
    bestBackend,
    bestMs,
    speedupVsBest: +(selectedMs / bestMs).toFixed(2),
    mpsOverCpu1Ratio: +(r.mpsMs / r.cpu1Ms).toFixed(2),
  };
}

// ── M2: TPDE Backend & rustc 1.97.1 M5 Max Pipeline Profile ──────────────────
export const RUSTC_M5MAX_PASSES = [
  { opt: "O0", zthreads: 1, wallMs: 224.7, totalS: 0.206, typeCheckS: 0.036, mirBorrowS: 0.065, codegenS: 0.037, linkS: 0.037, peakRssMb: 154 },
  { opt: "O0", zthreads: 4, wallMs: 158.9, totalS: 0.140, typeCheckS: 0.015, mirBorrowS: 0.022, codegenS: 0.037, linkS: 0.039, peakRssMb: 218 },
  { opt: "O0", zthreads: 8, wallMs: 158.1, totalS: 0.139, typeCheckS: 0.013, mirBorrowS: 0.016, codegenS: 0.041, linkS: 0.039, peakRssMb: 226 },
  { opt: "O2", zthreads: 1, wallMs: 807.7, totalS: 0.789, typeCheckS: 0.031, mirBorrowS: 0.066, codegenS: 0.072, linkS: 0.037, peakRssMb: 189 },
  { opt: "O2", zthreads: 4, wallMs: 761.2, totalS: 0.741, typeCheckS: 0.014, mirBorrowS: 0.022, codegenS: 0.070, linkS: 0.037, peakRssMb: 252 },
  { opt: "O2", zthreads: 8, wallMs: 759.9, totalS: 0.741, typeCheckS: 0.013, mirBorrowS: 0.015, codegenS: 0.071, linkS: 0.038, peakRssMb: 260 },
];

export const TPDE_MACOS_AUDIT = [
  { target: "libtpde.a + tpde_test", status: "PASS", detail: "AppleClang 21 原生编出 154 KB 静态库 + 2.7 MB 测试器（关 LLVM/encodegen）" },
  { target: "codegen/*.tir --arch=a64", status: "11/11 PASS", detail: "全量 ARM64 降级编译仅耗时 29.38 ms（2.67 ms/文件含进程启动）" },
  { target: "codegen/*.tir --arch=x64", status: "11/11 PASS", detail: "同台交叉生成 ELF64 x86-64 目标文件" },
  { target: "macOS Mach-O 产线缺口", status: "BLOCKER", detail: "仅实现 AssemblerElf / ElfMapper；Apple ld 缺 --gc-sections；tpde-lli.cpp:131 标明 MachO 前缀未实现" },
];

export function simulateRustcTpdePipeline(frontendThreads = 1, backend = "llvm", cguCount = 16) {
  // Models the pipeline queueing discovered in TechnoPorg's Dec 8 post and confirmed on M5 Max:
  // Serial frontend (frontendThreads=1) starves parallel backend workers even when backend is 15x faster.
  const baseFrontendMs = 101.0; // type_check 36ms + MIR_borrow 65ms (from M5 Max Zthreads=1)
  const feScale = frontendThreads === 1 ? 1.0 : frontendThreads === 4 ? 0.366 : 0.287;
  const irGenMs = +(baseFrontendMs * feScale).toFixed(1);
  const perCguIrMs = +(irGenMs / cguCount).toFixed(2);
  const llvmWorkerMs = 128.0; // calibrated to 24%->1.2% flamegraph ratio vs ripgrep CGU balance
  const tpdeWorkerMs = backend === "tpde" ? +(llvmWorkerMs / 15.0).toFixed(1) : llvmWorkerMs;
  const linkMs = 38.0;
  // Pipelined wall time: frontend emits last CGU at irGenMs, then last backend worker finishes + link
  const workerWave = Math.max(irGenMs, Math.ceil(cguCount / Math.max(1, frontendThreads)) * (tpdeWorkerMs / cguCount * 2.5));
  const totalWallMs = +(Math.max(irGenMs + tpdeWorkerMs / cguCount * 1.8, workerWave) + linkMs).toFixed(1);
  const bottleneck = irGenMs > tpdeWorkerMs * 0.8 ? "前端串行 IR 生成卡死 (Backend 线程饿死)" : "后端 Codegen / 链接占主导";
  return {
    frontendThreads,
    backend,
    cguCount,
    irGenMs,
    perCguIrMs,
    backendPassMs: tpdeWorkerMs,
    linkMs,
    totalWallMs,
    bottleneck,
    m5MaxVerifiedSpeedup: frontendThreads >= 4 && backend === "llvm" ? 1.41 : (frontendThreads >= 4 && backend === "tpde" ? 1.79 : 1.0),
  };
}

// ── M3: Parallel Maximum Subarray Sum (Tropical Semiring Monoid on M5 Max) ───
export const MAXSUB_M5MAX_BENCH = [
  { id: "scalar_kadane_1t", label: "Scalar Kadane (1T)", threads: 1, ms: 67.499, gbps: 5.93, speedup: 1.00, note: "顺序循环依赖链，单核 5.93 GB/s" },
  { id: "pure_monoid_1t", label: "Pure Monoid (1T)", threads: 1, ms: 70.604, gbps: 5.67, speedup: 0.96, note: "每元素都做 4 元组幺半群合并，单核略慢 4.6%" },
  { id: "neon_2way_monoid_1t", label: "NEON 2-Way (1T)", threads: 1, ms: 67.962, gbps: 5.89, speedup: 0.99, note: "同线程 2 路 int64x2_t 受单核发射/带宽上限锁死" },
  { id: "ilp_4way_monoid_1t", label: "ILP 4-Way (1T)", threads: 1, ms: 67.609, gbps: 5.92, speedup: 1.00, note: "单核 4 路拆解虽无数据依赖，仍卡在单核取指上限" },
  { id: "parallel_monoid_2t", label: "Parallel Monoid (2T)", threads: 2, ms: 35.540, gbps: 11.25, speedup: 1.90, note: "跨核近线性 1.90× 扩展" },
  { id: "parallel_monoid_4t", label: "Parallel Monoid (4T)", threads: 4, ms: 18.134, gbps: 22.06, speedup: 3.72, note: "4 P-core 3.72×" },
  { id: "parallel_monoid_8t", label: "Parallel Monoid (8T)", threads: 8, ms: 9.528, gbps: 41.98, speedup: 7.08, note: "跨 P+E 簇 7.08×" },
  { id: "parallel_monoid_12t", label: "Parallel Monoid (12T)", threads: 12, ms: 6.383, gbps: 62.67, speedup: 10.57, note: "12 线程 62.67 GB/s" },
  { id: "parallel_monoid_16t", label: "Parallel Monoid (16T)", threads: 16, ms: 4.973, gbps: 80.44, speedup: 13.57, note: "实测峰值！80.44 GB/s (13.57×)" },
  { id: "parallel_monoid_18t", label: "Parallel Monoid (18T)", threads: 18, ms: 7.897, gbps: 50.65, speedup: 8.55, note: "异构 6P+12E 等分切片触发 E 核长尾拖累 (-37%)" },
];

const NEG_INF = -1e12;

export function monoidIdentity() {
  return { a: 0, c: NEG_INF, b: NEG_INF, d: NEG_INF };
}

export function combineMonoid(L, R) {
  return {
    a: L.a + R.a,
    c: Math.max(R.c, L.c + R.a),
    b: Math.max(L.b, L.a + R.b),
    d: Math.max(L.d, R.d, L.c + R.b),
  };
}

export function reduceParallelMonoid(arr) {
  if (!arr || arr.length === 0) return { result: monoidIdentity(), trace: [] };
  const leaves = arr.map(x => ({ a: x, c: x, b: x, d: x }));
  const levels = [leaves.map(m => ({ ...m }))];
  let cur = leaves;
  while (cur.length > 1) {
    const next = [];
    for (let i = 0; i < cur.length; i += 2) {
      if (i + 1 < cur.length) {
        next.push(combineMonoid(cur[i], cur[i + 1]));
      } else {
        next.push(cur[i]);
      }
    }
    levels.push(next);
    cur = next;
  }
  return { result: cur[0], levels };
}

export function checkKadaneTraps() {
  const star = (s, x) => Math.max(s, 0) + x;
  const nonAssocLhs = star(star(3, -5), 0); // 0
  const nonAssocRhs = star(3, star(-5, 0)); // 3
  const negArr = [-5, -2, -9];
  const nonEmptyAns = reduceParallelMonoid(negArr).result.d; // -2
  const emptyZeroTrap = 0; // if identity initialized to (0,0,0,0)
  const i32Wrap = ((-(2 ** 31) - 5) << 0); // +2147483643
  return {
    nonAssocLhs,
    nonAssocRhs,
    nonAssocViolated: nonAssocLhs !== nonAssocRhs,
    nonEmptyAns,
    emptyZeroTrap,
    i32Wrap,
  };
}

// ── M4: arXiv:2612.10752 (Quadro XOR) Audit + Cosine Baseline + Radar ─────────
export const LEAN4_XOR_WITNESSES = {
  XOR: { cxNum: -9, cyNum: 66, sNum: 5, den: 64, exactIters: [7, 8, 8, 5], bits: [0, 1, 1, 0] },
  XNOR: { cxNum: -9, cyNum: 3, sNum: 35, den: 64, exactIters: [8, 6, 7, 8], bits: [1, 0, 0, 1] },
  AND: { cxNum: -108, cyNum: -69, sNum: 44, den: 64, exactIters: [1, 1, 1, 8], bits: [0, 0, 0, 1] },
  OR: { cxNum: -50, cyNum: -30, sNum: 40, den: 64, exactIters: [1, 8, 8, 8], bits: [0, 1, 1, 1] },
  NAND: { cxNum: 6, cyNum: 55, sNum: 16, den: 64, exactIters: [8, 8, 8, 1], bits: [1, 1, 1, 0] },
};

export const QUADRO_NOISY_BENCH = [
  { method: "linear_perceptron_1969", label: "1969 仿射感知机 (x1+x2>-1)", paramsBytes: 16, s0: 75.00, s15: 75.00, s25: 74.80, s35: 73.17 },
  { method: "seeded_prng_8b", label: "SplitMix64 哈希 (seed=17)", paramsBytes: 8, s0: 100.00, s15: 49.87, s25: 48.98, s35: 50.23 },
  { method: "lean4_h7_witness_r2", label: "Lean4 H=7 见证 (cx=-9/64,s=5/64)", paramsBytes: 3, s0: 100.00, s15: 82.56, s25: 74.61, s35: 71.67 },
  { method: "fns_quadro_fp32_16b", label: "论文 R=256 平滑 Quadro (+tau)", paramsBytes: 16, s0: 100.00, s15: 95.49, s25: 91.61, s35: 86.55 },
  { method: "cosine_3scalar", label: "对照组: 3标量 cos(π/2·(x1+x2))>0", paramsBytes: 12, s0: 100.00, s15: 100.00, s25: 99.58, s35: 95.59 },
  { method: "abs_bump_1scalar", label: "对照组: 1标量 |x1+x2|<1.0", paramsBytes: 4, s0: 100.00, s15: 100.00, s25: 99.72, s35: 96.70 },
  { method: "mlp_2_2_1_fp32", label: "2-2-1 MLP (1 隐藏层)", paramsBytes: 36, s0: 100.00, s15: 100.00, s25: 99.72, s35: 96.70 },
];

export function evalQuadroExactH7(cxNum, cyNum, sNum, x1Sign, x2Sign, den = 64, H = 7) {
  const cr = (cxNum + x1Sign * sNum) / den;
  const ci = (cyNum + x2Sign * sNum) / den;
  let zr = 0, zi = 0;
  for (let k = 1; k <= H; k++) {
    const nr = zr * zr - zi * zi + cr;
    const ni = 2 * zr * zi + ci;
    zr = nr; zi = ni;
    if (zr * zr + zi * zi > 4.0) return k;
  }
  return H + 1;
}

export function evalBoundaryProbe(modelType, x1, x2) {
  if (modelType === "lean4_h7") {
    const w = LEAN4_XOR_WITNESSES.XOR;
    const cr = w.cxNum / w.den + (w.sNum / w.den) * x1;
    const ci = w.cyNum / w.den + (w.sNum / w.den) * x2;
    let zr = 0, zi = 0;
    for (let k = 1; k <= 7; k++) {
      const nr = zr * zr - zi * zi + cr;
      const ni = 2 * zr * zi + ci;
      zr = nr; zi = ni;
      if (zr * zr + zi * zi > 4.0) return { score: k / 8.0, pred: 0 };
    }
    return { score: 1.0, pred: 1 };
  }
  if (modelType === "quadro_r256") {
    const cx = -1.217, cy = 0.3177, s = 0.0532, tau = 0.20062;
    const cr = cx + s * x1, ci = cy + s * x2;
    let zr = 0, zi = 0;
    const R2 = 256 * 256, lnR = Math.log(256);
    for (let k = 1; k <= 64; k++) {
      const nr = zr * zr - zi * zi + cr;
      const ni = 2 * zr * zi + ci;
      const r2 = nr * nr + ni * ni;
      if (r2 > R2) {
        const nu = Math.max(0, Math.min(1, (k + 1 - Math.log2(Math.max(0.5 * Math.log(r2) / lnR, 1e-12))) / 64));
        return { score: nu, pred: nu >= tau ? 1 : 0 };
      }
      zr = nr; zi = ni;
    }
    return { score: 1.0, pred: 1 };
  }
  if (modelType === "cosine_3scalar") {
    const val = Math.cos(0.5 * Math.PI * (x1 + x2));
    return { score: (val + 1) * 0.5, pred: val > 0 ? 1 : 0 };
  }
  // 1969 affine perceptron x1 + x2 > -1
  const z = x1 + x2 + 1.0;
  return { score: z > 0 ? 1 : 0, pred: z > 0 ? 1 : 0 };
}

export const GEEK_RADAR_1000 = [
  {
    tag: "HN #3 & #15 · 密码学政策交锋",
    title: "Anthropic 密码分析护栏上线 vs 密歇根教授公开抗议",
    body: "12-02 NSA 催急迁 PQC 并传 12-04 要求实验室暂停公开破密；12-08 Claude 正式在 Opus 5.5 / Fable 5.2 / Mythos 5.2 上线加密分析拦截（称仅影响 <0.006% 会话），UMich 密码学者 Paul Grubbs 发文《Un cri de Cœur chiffré》警告封锁学术工具适得其反。",
    url: "https://web.eecs.umich.edu/~paulgrub/essay.html",
  },
  {
    tag: "HN #6 · OpenRouter 年报",
    title: "《State of AI, 2026》：年吞吐飙至 3.13×10¹⁵ Token（暴涨 25×）",
    body: "OpenRouter 年消耗从去年 127T 暴涨 25 倍至 3.13 千万亿 Token（总花费 9×）；2026 年 11 月末周处理 250T Token，自 9 月 28 日起几乎每周都在跑完去年全年的量。",
    url: "https://openrouter.ai/state-of-ai/2026",
  },
  {
    tag: "HN #2 · Google DeepMind",
    title: "Nano Banana 3 正式发布（807+ 赞 / 397 评论）",
    body: "Google 推出新一代图像生成与精修模型 Nano Banana 3，主打单物体选中重绘而其余场景纹丝不动、原生透明底图与多轮对话角色一致性。",
    url: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/nano-banana-3/",
  },
  {
    tag: "HF #12 · MiniMax-M4 论文",
    title: "MiniMax-M4（arXiv:2612.11484）：2.74T 总参 / 66B 激活 MoE",
    body: "原生多模态 MoE 与 1M 上下文，靠 MSA2 稀疏注意力 + MFlashKV 跑时直把 KV 卸往 SSD、再以多教师在策略蒸馏 (MOPD) 合并多集群 RL 专才，称 Ascend 950DT 吞吐延迟反超 GB300 上更小开源模型。",
    url: "https://arxiv.org/abs/2612.11484",
  },
  {
    tag: "HF #3 · arXiv:2612.00324",
    title: "Wav2Nano：157 KB 端侧语音情绪模型（计算量降 429×）",
    body: "从 WavLM 蒸馏出参数少万倍的 157 KB 模型，10 秒语音仅需 0.840 vs 360.624 GFLOPs，单核 Apple M3 仅 19.52 ms；不改架构只调损失权重就把 CREMA-D 喜怒区分 AUC 从 0.40 拉到 0.707。",
    url: "https://arxiv.org/abs/2612.00324",
  },
  {
    tag: "HN #13 / #14 / Show HN",
    title: "IPinfo 2026 · Cloudflare CLI 1.0 GA · Hemmingway 1,500 tok/s",
    body: "2026-02 起 AWS+微软+Google 持有的 IPv4 总量正式超过美军；Cloudflare 发布原生 JSON 输出的 cf 1.0（2,900+ API 命令供 Coding Agent 调）；Show HN Hemmingway 宣称 Qwen4 35B 达 1,500 tok/s。",
    url: "https://developers.cloudflare.com/changelog/post/2026-12-08-general-availability/",
  },
];
