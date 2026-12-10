// Lab 92 Engine: Splash Metal 4.0 + DFlash 2 × Rotated Fourier Surrogate & ZGCM-1.5 × Rust vs C Crypto × Sundown & 12:00 Radar

// ================= M1: incoai/splash Metal 4.0 GPU & C++20 Tests + DFlash 2 =================
export const SPLASH_ENGINE_COMPARE = [
  { name: "incoai/splash", stars: 3674, sizeKb: 20246, lang: "C++20 / ObjC++ / Metal 4.0", target: "Apple Silicon M3+ (macOS 26.4+)", highlight: "DFlash 2 平行草稿 + ANE FFN 混合 + 34 个专属 .metal 核" },
  { name: "jesdga95/basalt", stars: 4644, sizeKb: 53619, lang: "C++ / CUDA", target: "NVIDIA Blackwell (sm_120 / sm_121)", highlight: "NVFP4 + DGX/RTX Spark MoE + DSpark / MTP" },
  { name: "Niko1221/Strata", stars: 57917, sizeKb: 168355, lang: "C++ / Metal / SYCL / Spark", target: "Windows / Linux / Mac 跨消费级全平台", highlight: "ISTA-DASLab 量化包 + 一键桌面安装器" },
];

export const SPLASH_CPP_UNIT_TESTS = [
  { target: "engine-memory-plan", result: "PASS", detail: "弹性内存规划与水位线约束全绿" },
  { target: "kv-page-cache", result: "PASS", detail: "KV 块钉住与 6,000 次 pageReach 命中校验通过" },
  { target: "ragged-scheduler", result: "PASS", detail: "64 passed, 0 failed（不规则批处理抢占调度）" },
  { target: "draft-context-plan", result: "PASS", detail: "DFlash 草稿上下文压缩窗口计划通过" },
  { target: "lookup-proposals", result: "PASS", detail: "lookup_replay_fixture.txt 黄金回放全绿" },
  { target: "verify-budget", result: "PASS", detail: "投机验证预算与接纳阈值判定通过" },
  { target: "gguf-file", result: "PASS", detail: "GGUF 解析边界与越界防护全绿" },
  { target: "protocol", result: "PASS", detail: "protocol_golden.txt 原生协议契约全绿" },
  { target: "ane-ffn-calibration", result: "PASS", detail: "Apple Neural Engine FFN 分摊校准测试通过" },
  { target: "execution-plans", result: "PASS", detail: "CPU/Metal 执行计划与 B1-B4 内存界校验通过" },
  { target: "kernel-selection", result: "PASS", detail: "5,490 组 × 15 款 Apple 设备 (Apple9/10/11) 6 项全绿" },
  { target: "draft-vocabulary", result: "PASS", detail: "DFlash 草稿词表压缩映射通过" },
  { target: "ssd-readers", result: "PASS", detail: "SSD 流式读取器并发边界测试通过" },
  { target: "slot-file", result: "PASS", detail: "持久化槽位文件校验和破坏恢复测试通过" },
];

export const SPLASH_METAL4_BENCH = [
  { kernel: "gguf_rotate (bf16 Walsh-Hadamard 1024)", rows: 16, width: 4096, avgMs: 0.1440, effGbps: 1.82 },
  { kernel: "gguf_rotate (bf16 Walsh-Hadamard 1024)", rows: 512, width: 4096, avgMs: 0.2578, effGbps: 32.54 },
  { kernel: "gguf_rotate (bf16 Walsh-Hadamard 1024)", rows: 4096, width: 4096, avgMs: 0.5676, effGbps: 118.23 },
  { kernel: "short_convolution (bf16 4-tap DFlash2)", rows: 16, width: 4096, avgMs: 0.1310, effGbps: 2.00 },
  { kernel: "short_convolution (bf16 4-tap DFlash2)", rows: 512, width: 4096, avgMs: 0.2623, effGbps: 31.98 },
  { kernel: "short_convolution (bf16 4-tap DFlash2)", rows: 4096, width: 4096, avgMs: 0.8830, effGbps: 76.00 },
];

export const DFLASH2_PAPER_TABLES = {
  qwen35_4b: [
    { dataset: "GSM8K", mtp: 4.78, dflash: 4.99, dspark: 5.69, dflash2: 6.20 },
    { dataset: "MATH-500", mtp: 5.04, dflash: 5.42, dspark: 6.20, dflash2: 6.76 },
    { dataset: "HumanEval", mtp: 4.84, dflash: 5.43, dspark: 5.80, dflash2: 6.28 },
    { dataset: "MBPP", mtp: 4.16, dflash: 4.49, dspark: 4.96, dflash2: 5.41 },
    { dataset: "MT-Bench", mtp: 3.90, dflash: 4.26, dspark: 4.77, dflash2: 5.20 },
  ],
  recallCurve: [
    { pos: 0, recall1: 0.854, recall16: 0.995 },
    { pos: 1, recall1: 0.803, recall16: 0.973 },
    { pos: 2, recall1: 0.794, recall16: 0.948 },
    { pos: 3, recall1: 0.783, recall16: 0.926 },
    { pos: 4, recall1: 0.775, recall16: 0.908 },
    { pos: 5, recall1: 0.759, recall16: 0.894 },
    { pos: 6, recall1: 0.729, recall16: 0.878 },
  ],
};

// Simulate DFlash 2 parallel path selection & 2-tap short convolution acceptance length
export function simulateDFlash2Draft({ blockSize = 7, candK = 16, useShortConv = true, baseCycleMs = 8.4 }) {
  const n = Math.max(2, Math.min(7, blockSize));
  const convBonus = useShortConv ? 0.048 : 0.0; // recovers suffix decay (Table 2 / Fig 2)
  const kAlpha = candK === 1 ? 0.0 : candK === 4 ? 0.56 : 0.88; // selector bridges top-1 toward top-16 oracle
  const posProbs = [];
  let surv = 1.0;
  let expectedAccept = 1.0; // verifier bonus token
  for (let i = 0; i < n; i++) {
    const base = DFLASH2_PAPER_TABLES.recallCurve[i];
    const r1 = Math.min(0.99, base.recall1 + (i > 0 ? convBonus * (i / 6) : 0.005));
    const r16 = Math.min(0.998, base.recall16 + (i > 0 ? convBonus * 0.45 : 0));
    const pCond = r1 + kAlpha * (r16 - r1) * 0.52;
    surv *= pCond;
    expectedAccept += surv;
    posProbs.push({ pos: i, r1, r16, pCond, surv });
  }
  const overheadPct = (candK > 1 ? 0.6 : 0) + (useShortConv ? 0.7 : 0);
  const cycleMs = baseCycleMs * (1 + overheadPct / 100);
  const effectiveSpeedup = expectedAccept / (1 + overheadPct / 100);
  const decodeTokPerSec = (expectedAccept / cycleMs) * 1000;
  return { n, candK, useShortConv, posProbs, expectedAccept, overheadPct, cycleMs, effectiveSpeedup, decodeTokPerSec };
}

// ================= M2: Rotated Fourier Surrogate (2612.00568v2) & ZGCM-1.5 (2612.09708) =================
export const RFS_EQ12_BENCH = [
  { sigma: 0.5, method: "STE (A=0)", recPct: 99.38, switchPct: 1.47, loss: 2.20 },
  { sigma: 0.5, method: "DSQ (alpha=2.5)", recPct: 98.38, switchPct: 2.45, loss: 5.66 },
  { sigma: 0.5, method: "RFS M=0 A=0.184 (k=10)", recPct: 99.99, switchPct: 0.13, loss: 0.03 },
  { sigma: 1.5, method: "STE (A=0)", recPct: 94.45, switchPct: 9.33, loss: 18.82 },
  { sigma: 1.5, method: "DSQ (alpha=2.5)", recPct: 91.51, switchPct: 13.55, loss: 27.96 },
  { sigma: 1.5, method: "RFS M=0 A=0.184 (k=10)", recPct: 99.78, switchPct: 0.54, loss: 0.78 },
  { sigma: 1.5, method: "RFS M=0 A=0.2206 (k=100)", recPct: 99.94, switchPct: 0.26, loss: 0.20 },
  { sigma: 3.0, method: "STE (A=0)", recPct: 82.47, switchPct: 18.55, loss: 58.38 },
  { sigma: 3.0, method: "DSQ (alpha=2.5)", recPct: 83.60, switchPct: 18.26, loss: 55.30 },
  { sigma: 3.0, method: "RFS M=0 A=0.184 (k=10)", recPct: 97.85, switchPct: 1.54, loss: 7.32 },
  { sigma: 3.0, method: "RFS M=0 A=0.2206 (k=100)", recPct: 99.77, switchPct: 0.34, loss: 0.83 },
  { sigma: 3.0, method: "RFS M=1 A=0.14 (2nd order)", recPct: 92.61, switchPct: 5.44, loss: 24.44 },
  { sigma: 3.0, method: "RFS M=3 A=0.12 (4th order)", recPct: 90.97, switchPct: 8.19, loss: 29.46 },
];

export const RFS_2BIT_MPS_BENCH = [
  { hadamard: false, method: "STE (A=0)", s0: 21.292, s100: 74.918, s200: 96.164, s300: 101.462, ms: 145.3 },
  { hadamard: false, method: "DSQ (a=3)", s0: 21.334, s100: 92.241, s200: 100.348, s300: 101.830, ms: 93.8 },
  { hadamard: false, method: "RFS (A=0.184)", s0: 21.240, s100: 23.885, s200: 30.541, s300: 37.539, ms: 94.6 },
  { hadamard: true, method: "STE (A=0)", s0: 9.575, s100: 3.510, s200: 4.929, s300: 5.573, ms: 100.5 },
  { hadamard: true, method: "DSQ (a=3)", s0: 9.590, s100: 3.709, s200: 4.647, s300: 5.332, ms: 106.9 },
  { hadamard: true, method: "RFS (A=0.184, k=10)", s0: 9.576, s100: 4.700, s200: 3.868, s300: 3.357, ms: 105.9 },
  { hadamard: true, method: "RFS_ILL (A=0.260 > 0.225)", s0: 9.577, s100: 5.816, s200: 5.728, s300: 5.955, ms: 114.2 },
];

export const ZGCM_BENCHMAXX_AUDIT = [
  { bench: "DeepSWE v1.1 (In-Dist)", base: 42.20, zgcm: 57.50, delta: "+15.30", kind: "ID" },
  { bench: "Terminal-Bench 2.1 (In-Dist)", base: 70.79, zgcm: 83.15, delta: "+12.36", kind: "ID" },
  { bench: "GDPval-AA v2 Elo (In-Dist)", base: 1427, zgcm: 1602, delta: "+175", kind: "ID" },
  { bench: "SkillsBench (In-Dist)", base: 38.38, zgcm: 51.82, delta: "+13.44", kind: "ID" },
  { bench: "OfficeQA-Pro V2 (OOD)", base: 33.33, zgcm: 43.33, delta: "+10.00", kind: "OOD-OK" },
  { bench: "SWE-bench Pro (OOD)", base: 53.60, zgcm: 59.10, delta: "+5.50", kind: "OOD-OK" },
  { bench: "TerminalWorld (OOD)", base: 51.03, zgcm: 46.04, delta: "-4.99", kind: "OOD-DROP" },
  { bench: "BankerTool Pass@1 (OOD)", base: 20.00, zgcm: 16.00, delta: "-4.00", kind: "OOD-DROP" },
  { bench: "APEX 1.0→1.1 Expert Shift", base: 0.0, zgcm: -12.87, delta: "-12.87", kind: "SHIFT-FAIL" },
];

// Exact RFS gradient formula Eq. (6) & (7) from arXiv:2612.00568v2
export function evalRfsSurrogate(x, A = 0.184, M = 0) {
  const xq = Math.round(x);
  let sum = 0;
  let bm = 0;
  for (let m = 0; m <= M; m++) {
    const k = 2 * m + 1;
    const sign = m % 2 === 0 ? 1 : -1;
    sum += (sign / k) * Math.cos(k * Math.PI * (x + xq));
    bm += Math.sin((k * Math.PI) / (2 * (M + 1))) / k;
  }
  const mod = A * Math.SQRT2 * Math.PI * sum;
  const denom = 1 + mod;
  const gRfs = Math.abs(denom) < 1e-4 ? (1 - mod) / (denom >= 0 ? 1e-4 : -1e-4) : (1 - mod) / denom;
  const limitA = 1 / (Math.SQRT2 * Math.PI * bm);
  const absBound = A * Math.SQRT2 * Math.PI * bm;
  const wellConditioned = absBound < 1.0;
  const kappa = wellConditioned ? (1 + absBound) / (1 - absBound) : Infinity;
  return { x, xq, gRfs, denom, limitA, wellConditioned, kappa };
}

// ================= M3: Pure Rust vs C / ARMv8 ASM Cryptography (M5 Max) =================
export const CRYPTO_M5MAX_BENCH = [
  { alg: "Rust aegis::Aegis256 (ARMv8 AES-CE)", kind: "Rust Intrinsics", gbps16k: 11.714, us16k: 1.40, gbps1m: 11.246, us1m: 93.24, asmInstrs: "vaeseq_u8 / aese.16b" },
  { alg: "C CommonCrypto CCCryptorGCM", kind: "Apple C + ASM", gbps16k: 9.261, us16k: 1.77, gbps1m: 10.369, us1m: 101.13, asmInstrs: "ARMv8 AES+PMULL ASM" },
  { alg: "RustCrypto aes-gcm (+aes_armv8 +polyval)", kind: "Rust Opt-in cfg", gbps16k: 2.542, us16k: 6.45, gbps1m: 2.494, us1m: 420.45, asmInstrs: "aese + pmull (cfg)" },
  { alg: "RustCrypto aes-gcm (+aes_armv8 only)", kind: "Rust Partial cfg", gbps16k: 0.988, us16k: 16.58, gbps1m: 0.981, us1m: 1068.94, asmInstrs: "aese + SW ghash" },
  { alg: "RustCrypto aes-gcm (Default Release)", kind: "Pure SW Fallback", gbps16k: 0.239, us16k: 68.46, gbps1m: 0.235, us1m: 4469.34, asmInstrs: "SW bitslice (慢43×!)" },
  { alg: "RustCrypto chacha20poly1305", kind: "Pure Rust ARX", gbps16k: 0.689, us16k: 23.78, gbps1m: 0.690, us1m: 1520.24, asmInstrs: "NEON vector ARX" },
  { alg: "Rust sha2 (default +asm feature)", kind: "Rust → .S ASM", gbps16k: 3.291, us16k: 4.98, gbps1m: 3.294, us1m: 318.31, asmInstrs: "sha2-asm sha256h.4s" },
  { alg: "C CommonCrypto CC_SHA256", kind: "Apple C + ASM", gbps16k: 3.212, us16k: 5.10, gbps1m: 3.284, us1m: 319.26, asmInstrs: "ARMv8 SHA2 CE" },
  { alg: "Rust sha2 (pure Rust, no asm)", kind: "True Pure Rust", gbps16k: 0.580, us16k: 28.27, gbps1m: 0.581, us1m: 1806.04, asmInstrs: "Scalar ALU (慢5.67×)" },
  { alg: "Rust blake3 (SIMD NEON)", kind: "Rust Tree-Hash", gbps16k: 2.482, us16k: 6.60, gbps1m: 2.480, us1m: 422.74, asmInstrs: "NEON / C intrinsics" },
  { alg: "Rust blake3 (pure, no NEON/C)", kind: "True Pure Rust", gbps16k: 2.453, us16k: 6.68, gbps1m: 2.455, us1m: 427.20, asmInstrs: "LLVM Auto-Vec NEON" },
];

export function filterCryptoBench(payload = "16k", filterMode = "all") {
  return CRYPTO_M5MAX_BENCH
    .filter((r) => {
      if (filterMode === "aead") return !r.alg.includes("sha2") && !r.alg.includes("SHA256") && !r.alg.includes("blake3");
      if (filterMode === "hash") return r.alg.includes("sha2") || r.alg.includes("SHA256") || r.alg.includes("blake3");
      return true;
    })
    .map((r) => ({
      ...r,
      gbps: payload === "1m" ? r.gbps1m : r.gbps16k,
      us: payload === "1m" ? r.us1m : r.us16k,
    }));
}

// ================= M4: marksmayo/sundown + 12:00 Geek Radar =================
export const SUNDOWN_TEST_SUITES = [
  { crate: "sundown-core (B01–B17 regressions)", passed: 21, failed: 0, ignored: 0, ms: 10 },
  { crate: "sundown-platform (macOS/X11/Win utils)", passed: 6, failed: 0, ignored: 0, ms: 2 },
  { crate: "sundown-platform hardware contract", passed: 1, failed: 0, ignored: 1, ms: 1 },
];

// Faithful port of sundown-core/src/color.rs Planck + CIE 1931 analytic fit
function piecewiseGaussian(x, mu, sigmaLow, sigmaHigh) {
  const sigma = x < mu ? sigmaLow : sigmaHigh;
  const t = (x - mu) / sigma;
  return Math.exp(-0.5 * t * t);
}

function cieXyz(nm) {
  const x = 1.056 * piecewiseGaussian(nm, 599.8, 37.9, 31.0)
          + 0.362 * piecewiseGaussian(nm, 442.0, 16.0, 26.7)
          - 0.065 * piecewiseGaussian(nm, 501.1, 20.4, 26.2);
  const y = 0.821 * piecewiseGaussian(nm, 568.8, 46.9, 40.5)
          + 0.286 * piecewiseGaussian(nm, 530.9, 16.3, 31.1);
  const z = 1.217 * piecewiseGaussian(nm, 437.0, 11.8, 36.0)
          + 0.681 * piecewiseGaussian(nm, 459.0, 26.0, 13.8);
  return [x, y, z];
}

function blackbodyLinearRgb(kelvin) {
  const C2 = 1.438776877e-2;
  let x = 0, y = 0, z = 0;
  for (let i = 0; i <= 80; i++) {
    const nm = 380 + 5 * i;
    const lam = nm * 1e-9;
    const p = 1 / (Math.pow(lam, 5) * (Math.exp(C2 / (lam * kelvin)) - 1));
    const [cx, cy, cz] = cieXyz(nm);
    x += p * cx; y += p * cy; z += p * cz;
  }
  return {
    r: 3.2406 * x - 1.5372 * y - 0.4986 * z,
    g: -0.9689 * x + 1.8758 * y + 0.0415 * z,
    b: 0.0557 * x - 0.2040 * y + 1.0570 * z,
  };
}

const NEUTRAL_6500 = blackbodyLinearRgb(6500);

export function sundownWhitepoint(kelvin) {
  const k = Math.max(1000, Math.min(10000, kelvin));
  const raw = blackbodyLinearRgb(k);
  const rel = {
    r: Math.max(0, raw.r / NEUTRAL_6500.r),
    g: Math.max(0, raw.g / NEUTRAL_6500.g),
    b: Math.max(0, raw.b / NEUTRAL_6500.b),
  };
  const mx = Math.max(rel.r, rel.g, rel.b, 1e-9);
  return { kelvin: k, r: rel.r / mx, g: rel.g / mx, b: rel.b / mx };
}

// Simplified solar elevation matching NOAA equation structure (handles polar day/night without NaN)
export function sundownSolarState({ latitudeDeg = 35.68, hourLocal = 21.5, dayOfYear = 343, nightKelvin = 2700 }) {
  const declDeg = 23.44 * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
  const lat = (latitudeDeg * Math.PI) / 180;
  const decl = (declDeg * Math.PI) / 180;
  const hourAngle = ((hourLocal - 12) * 15 * Math.PI) / 180;
  const cosZ = Math.max(-1, Math.min(1, Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(hourAngle)));
  const elevDeg = 90 - (Math.acos(cosZ) * 180) / Math.PI;
  // Transition across [-6 deg, +3 deg]
  const tRaw = (3.0 - elevDeg) / 9.0;
  const t = Math.max(0, Math.min(1, tRaw));
  const mDay = 1e6 / 6500;
  const mNight = 1e6 / Math.max(1200, Math.min(6500, nightKelvin));
  const curKelvin = Math.round(1e6 / (mDay + (mNight - mDay) * t));
  const wp = sundownWhitepoint(curKelvin);
  const polarMode = Math.abs(latitudeDeg) >= 66.5 && (elevDeg > 0 && hourLocal === 0 ? "Polar Day" : null);
  return { latitudeDeg, hourLocal, elevDeg, transition: t, curKelvin, wp, polarMode };
}

export const GEEK_RADAR_1200 = [
  {
    src: "HN #1 · 880p / 441c",
    title: "Google DeepMind 发布 Nano Banana 3：精准图层级图像编辑",
    body: "支持把任意画面拆分为可编辑图层并隔离单一物体做多轮局部修改，原生输出透明底图与最高 8K 放大，今日已同步接入 Gemini App、AI Studio、Flow 及 Adobe / Figma。",
    url: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/nano-banana-3/",
  },
  {
    src: "HN #6 · 334p / 122c",
    title: "OpenRouter《State of AI, 2026》：3.1Q Token 账本与 Agent 拐点",
    body: "2026 年 11 月单周流量达 250T tokens（对比上年同周 5.4T）；Agentic API 占比从 2025-12 的 19% 飙至 79%（占消费 54%），单次平均请求 86.2K tokens 是人类 3.5K 的 24×，未缓存输入贵 8×、输出贵 28×。",
    url: "https://openrouter.ai/state-of-ai/2026",
  },
  {
    src: "HN Newest · iwhalen",
    title: "Blitzrank + 轻量决策模型 Jev 1.14：速度暴涨 23×",
    body: "在 MS MARCO/TREC 5 大检索集实测，将重排主力从 GPT-6 luna（39m45s / $2.07 / nDCG 0.6139）换成 Jev 1.14 boolean 决策模型，延迟压到 1m42s、成本降到 $0.746，nDCG@10 反升到 0.6177。",
    url: "https://iwhalen.com/decisions-blitzrank/",
  },
  {
    src: "HF #10 · 2612.00324",
    title: "Wav2Nano：157 KB / 31,459 参的端侧语音情绪蒸馏",
    body: "参数仅为 WavLM 教师的万分之一，10 秒 16kHz 音频仅需 0.840 GFLOPs（1/429），Apple M3 单核中位 19.52 ms；重加权唤醒/支配损失后在 CREMA-D 区分开心/愤怒 AUC 从 0.40 跃至 0.707。",
    url: "https://arxiv.org/abs/2612.00324",
  },
  {
    src: "HN Newest · seg6",
    title: "《Linux Keyring 不知道谁在问》：D-Bus 密钥库全裸争议",
    body: "解锁桌面后同一用户下任何恶意 postinstall 脚本或 npm 包仅凭 4 行 secretstorage 即可经 D-Bus 遍历读取 Chromium Cookie 密钥、gh 与 git 凭据；上游以“会话总线同级”为由拒绝认 CVE。",
    url: "https://seg6.space/posts/linux-keyring/",
  },
  {
    src: "HN Newest · Show HN",
    title: "Perplexity PII-Trace & Antigravity Remote 原生端工具",
    body: "Perplexity 公开端侧发出前敏感 PII 拦截模型 PII-Trace；同时 Show HN 冒出面向 Google Antigravity 的原生 Android 客户端（WebViewSessionPool 热切换、WarmResumeOverlay 离线缓存、严格 *.google.com 隔离）。",
    url: "https://github.com/Happenmass/antigravity-remote",
  },
];
