// Pure computation & verified 2026-12-07 hardware/audit data module for Lab 80

export const ONEBIT_BENCH = {
  device: "Apple M5 Max (40 GPU cores, 16 CPU cores, Unified Memory)",
  h100Baseline: {
    wgmmaPeakPetaBitMac: 7.69, // results/microbench.csv & README: 7.69e15 bit-MAC/s
    mmaSyncPetaBitMac: 5.34,
    int8WgmmaPetaBitMac: 0.97,
    cudaPopcPetaBitMac: 0.13,
    top1_1e7_ms: 11.3068,     // results/engine.csv: M=5632, N=1e7, K=1024
    top1_1e7_pairsPerS: 4.9811e12,
    top1_1e8_ms: 107.7235,    // results/engine.csv: M=5632, N=1e8, K=1024
    top1_1e8_pairsPerS: 5.2282e12,
    cudaPopc_1e7_ms: 446.501, // results/popc_baseline.txt
    cudaPopc_1e7_pairsPerS: 1.261e11,
    avx512_104c_1e7_ms: 706.584, // results/baseline_cpu.csv: 104 Sapphire Rapids cores
    avx512_104c_pairsPerS: 7.97074e10,
  },
  m5MaxMeasured: {
    metalPeakMs: 1.299,
    metalPeakTeraBitMac: 103.324,
    search_M: 2048,
    search_N: 200000,
    search_K: 1024,
    metal1QMs: 31.688,
    metal1QGigaCmpPerS: 12.926,
    metal1QTeraBitOpsPerS: 13.236,
    neon16CMs: 66.676,
    neon16CGigaCmpPerS: 6.143,
    neon16CTeraBitOpsPerS: 6.291,
    crossCheckMismatches: 0,
    metal4QSpillMs: 276.293, // M=5632, N=200000 (128 query regs/thread caused register spill)
    metal4QGigaCmpPerS: 4.077,
    thermoVerifyMismatches: 0,
    tanimotoDivFreeMismatches: 0,
  },
  throughputBars: [
    { label: "H100 1-bit wgmma (N=1e8)", gCmpPerS: 5228.2, color: "#38bdf8", note: "5.23 T cmp/s · BGMMA.64x128x256.AND.POPC" },
    { label: "H100 CUDA core popc(a&b)", gCmpPerS: 126.1, color: "#60a5fa", note: "126.1 G cmp/s (40.7x slower than wgmma)" },
    { label: "Sapphire Rapids 104C AVX-512", gCmpPerS: 79.71, color: "#a78bfa", note: "79.7 G cmp/s · VPOPCNTDQ" },
    { label: "Apple M5 Max Metal (1Q/thread)", gCmpPerS: 12.93, color: "#34d399", note: "12.93 G cmp/s · 13.24 T bit-ops/s" },
    { label: "Apple M5 Max 16C NEON", gCmpPerS: 6.14, color: "#fbbf24", note: "6.14 G cmp/s · vcntq_u8 + veorq_u8" },
    { label: "Apple M5 Max Metal (4Q reg spill)", gCmpPerS: 4.08, color: "#fb7185", note: "4.08 G cmp/s · 128 query regs spill penalty" },
  ],
};

export function popcount32(n) {
  let x = n >>> 0;
  x -= (x >>> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  x = (x + (x >>> 4)) & 0x0f0f0f0f;
  return ((x * 0x01010101) >>> 24) & 0xff;
}

/**
 * Compute thermometer encoding (5 levels 0..4 -> 4 bits per channel) and verify
 * exact equivalence: L1(qA, qB) == Hamming(thermo(qA), thermo(qB))
 */
export function verifyThermometerTile(channelsA, channelsB) {
  let l1 = 0;
  let hamming = 0;
  let popA = 0;
  let popB = 0;
  let popAnd = 0;
  for (let i = 0; i < channelsA.length; i++) {
    const va = Math.max(0, Math.min(4, channelsA[i] | 0));
    const vb = Math.max(0, Math.min(4, channelsB[i] | 0));
    l1 += Math.abs(va - vb);
    const ba = (1 << va) - 1;
    const bb = (1 << vb) - 1;
    popA += va;
    popB += vb;
    popAnd += popcount32(ba & bb);
    hamming += popcount32(ba ^ bb);
  }
  const hamViaAnd = popA + popB - 2 * popAnd;
  return { l1, hamming, hamViaAnd, popA, popB, popAnd, exactMatch: l1 === hamming && hamming === hamViaAnd };
}

/**
 * Division-free Tanimoto check: c / (|a| + |b| - c) >= num / den
 * Equivalent to: (num + den) * c >= num * (|a| + |b|)
 */
export function checkDivisionFreeTanimoto(popA, popB, popAnd, num, den) {
  const union = popA + popB - popAnd;
  const tanimoto = union > 0 ? popAnd / union : 1.0;
  const lhs = (num + den) * popAnd;
  const rhs = num * (popA + popB);
  const divFreePass = union > 0 ? lhs >= rhs : true;
  const exactPass = union > 0 ? popAnd * den >= num * union : true;
  return { tanimoto, lhs, rhs, divFreePass, exactPass, consistent: divFreePass === exactPass };
}

// =========================================================================
// M2: Rotated Fourier Surrogate (RFS, Meta AI arXiv:2612.00568)
// =========================================================================
export const RFS_ACRT = 1 / (Math.SQRT2 * Math.PI); // ~0.225079
export const RFS_AEXACT = (2 * Math.SQRT2) / (Math.PI * Math.PI); // ~0.286580

export const FP4_E2M1_LEVELS = [-6, -4, -3, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 3, 4, 6];

export function rfsRotatedTriangle(t, A = RFS_AEXACT, M = 0) {
  let sum = 0;
  for (let m = 0; m <= M; m++) {
    const sign = m % 2 === 0 ? 1 : -1;
    const denom = (2 * m + 1) * (2 * m + 1);
    sum += (sign / denom) * Math.sin((2 * m + 1) * Math.SQRT2 * Math.PI * t);
  }
  return -A * sum;
}

export function rfsExactTriangle(t) {
  const T = Math.SQRT2;
  const u = (((t - T / 4) / T) % 1 + 1) % 1;
  return (1 / (2 * Math.SQRT2)) * (1 - 4 * Math.abs(u - 0.5));
}

export function rfsGradInt(x, A = 0.1, M = 0) {
  const xq = Math.round(x);
  let s = 0;
  for (let m = 0; m <= M; m++) {
    const sign = m % 2 === 0 ? 1 : -1;
    s += (sign / (2 * m + 1)) * Math.cos((2 * m + 1) * Math.PI * (x + xq));
  }
  const k = Math.SQRT2 * Math.PI * A * s;
  const den = 1 + k;
  if (Math.abs(den) < 1e-9) return 0;
  return (1 - k) / den;
}

export function rfsCodebookStep(xOrig, codebook = FP4_E2M1_LEVELS, A = 0.15, M = 0) {
  let ci = codebook[0];
  let cNext = codebook[1];
  if (xOrig >= codebook[codebook.length - 1]) {
    ci = codebook[codebook.length - 2];
    cNext = codebook[codebook.length - 1];
  } else {
    for (let i = 0; i < codebook.length - 1; i++) {
      if (xOrig >= codebook[i] && xOrig <= codebook[i + 1]) {
        ci = codebook[i];
        cNext = codebook[i + 1];
        break;
      }
    }
  }
  const delta = cNext - ci;
  const xNorm = (xOrig - ci) / delta;
  const xqNorm = xOrig - ci >= cNext - xOrig ? 1 : 0;
  const xqOrig = ci + delta * xqNorm;
  let s = 0;
  for (let m = 0; m <= M; m++) {
    const sign = m % 2 === 0 ? 1 : -1;
    s += (sign / (2 * m + 1)) * Math.cos((2 * m + 1) * Math.PI * (xNorm + xqNorm));
  }
  const k = Math.SQRT2 * Math.PI * A * s;
  const g = Math.abs(1 + k) > 1e-9 ? (1 - k) / (1 + k) : 0;
  return { ci, cNext, delta, xNorm, xqNorm, xqOrig, g };
}

export function rfsKappaM0(A) {
  const prod = Math.SQRT2 * Math.PI * A;
  if (prod >= 1) return Infinity;
  return (1 + prod) / (1 - prod);
}

export const RFS_EQ12_BENCH = {
  adam_d128: [
    { method: "STE (A=0)", sig0: 93.12, sig15: 90.51, sig30: 87.46, sig50: 84.14, kappa: "1.00" },
    { method: "DSQ (k=3)", sig0: 93.12, sig15: 90.47, sig30: 86.95, sig50: 83.63, kappa: "soft-tanh" },
    { method: "RFS M=0 (A=0.10)", sig0: 93.12, sig15: 90.90, sig30: 87.50, sig50: 84.22, kappa: "2.56" },
    { method: "RFS M=0 (A=0.15)", sig0: 93.12, sig15: 90.47, sig30: 86.68, sig50: 83.32, kappa: "4.89" },
    { method: "RFS M=0 (A=0.20)", sig0: 93.12, sig15: 89.53, sig30: 86.05, sig50: 82.34, kappa: "16.48" },
    { method: "RFS M=1 (A=0.10)", sig0: 93.12, sig15: 90.66, sig30: 87.46, sig50: 83.87, kappa: "2nd-order" },
    { method: "RFS A_exact=0.2866 (极点越界)", sig0: 43.63, sig15: 42.34, sig30: 41.88, sig50: 41.84, kappa: "∞ (负梯度!)" },
  ],
  sgd_d128: [
    { method: "STE (A=0)", sig0: 96.93, sig15: 94.84, sig30: 92.95, sig45: 88.18 },
    { method: "RFS M=0 (A=0.10)", sig0: 96.93, sig15: 93.81, sig30: 91.37, sig45: 90.45 },
    { method: "RFS M=0 (A=0.15)", sig0: 96.93, sig15: 93.57, sig30: 89.02, sig45: 87.15 },
    { method: "RFS M=0 (A=0.20)", sig0: 89.12, sig15: 87.54, sig30: 84.49, sig45: 81.48 },
    { method: "RFS A_exact=0.2866 (极点越界)", sig0: 40.14, sig15: 39.82, sig30: 37.85, sig45: 35.41 },
  ],
};

// =========================================================================
// M3: Counter-Based Stateless GPU PRNG (Philox4x32-10 vs Threefry vs XORWOW vs RANDU)
// =========================================================================
export const GPURNG_BENCH = {
  monolithic: [
    { name: "XORWOW (单核寄存器态)", ms: 0.499, gu32PerS: 538.17, stateBytes: "20 B/thread (被编译器提入寄存器)", pi: "3.1414210", err: "1.72e-04" },
    { name: "Philox4x32-10 (显存计数)", ms: 1.188, gu32PerS: 225.97, stateBytes: "4 B/thread (寄存器缓存)", pi: "3.1418474", err: "2.55e-04" },
    { name: "Threefry4x32-20 (纯无状态 ARX)", ms: 1.289, gu32PerS: 208.31, stateBytes: "0 B (纯计算·无乘法)", pi: "3.1417103", err: "1.18e-04" },
    { name: "Philox4x32-10 (纯无状态 mulhi)", ms: 1.579, gu32PerS: 170.06, stateBytes: "0 B (纯计算·40x mulhi)", pi: "3.1415943", err: "1.64e-06" },
  ],
  multipass_1M_128steps: {
    philoxMs: 3.11,
    philoxStateMB: 0,
    xorwowMs: 8.20,
    xorwowStateMB: 20.0,
    speedup: 2.64,
    avalanchePhiloxPct: 49.80,
    avalancheLcgPct: 42.27,
    randuPlanesHit: 1000,
    randuTriplesTested: 1000,
  },
};

export function philox4x32_10(ctr, key) {
  let c0 = ctr[0] >>> 0, c1 = ctr[1] >>> 0, c2 = ctr[2] >>> 0, c3 = ctr[3] >>> 0;
  let k0 = key[0] >>> 0, k1 = key[1] >>> 0;
  for (let r = 0; r < 10; r++) {
    const p0 = BigInt(0xD2511F53) * BigInt(c0);
    const p1 = BigInt(0xCD9E8D57) * BigInt(c2);
    const hi0 = Number((p0 >> 32n) & 0xffffffffn) >>> 0;
    const lo0 = Number(p0 & 0xffffffffn) >>> 0;
    const hi1 = Number((p1 >> 32n) & 0xffffffffn) >>> 0;
    const lo1 = Number(p1 & 0xffffffffn) >>> 0;
    c0 = (hi1 ^ c1 ^ k0) >>> 0;
    c1 = lo1;
    c2 = (hi0 ^ c3 ^ k1) >>> 0;
    c3 = lo0;
    k0 = (k0 + 0x9E3779B9) >>> 0;
    k1 = (k1 + 0xBB67AE85) >>> 0;
  }
  return [c0, c1, c2, c3];
}

export function computeBitAvalanche(baseSeed, flipBitIdx) {
  const mask = (1 << (flipBitIdx % 32)) >>> 0;
  const wordIdx = Math.floor(flipBitIdx / 32) % 4;
  const ctrA = [baseSeed >>> 0, 0x12345678, 0x9abcdef0, 0x5555aaaa];
  const ctrB = ctrA.slice();
  ctrB[wordIdx] = (ctrB[wordIdx] ^ mask) >>> 0;
  const outA = philox4x32_10(ctrA, [0x1337beef, 0xcafebabe]);
  const outB = philox4x32_10(ctrB, [0x1337beef, 0xcafebabe]);
  let flips = 0;
  for (let i = 0; i < 4; i++) flips += popcount32(outA[i] ^ outB[i]);
  // LCG comparison (32-bit)
  const lcgA = (Math.imul(baseSeed >>> 0, 1664525) + 1013904223) >>> 0;
  const lcgB = (Math.imul((baseSeed ^ mask) >>> 0, 1664525) + 1013904223) >>> 0;
  const lcgFlips = popcount32(lcgA ^ lcgB);
  return {
    outA, outB, philoxFlips: flips, philoxPct: +(100 * flips / 128).toFixed(2),
    lcgA, lcgB, lcgFlips, lcgPct: +(100 * lcgFlips / 32).toFixed(2),
  };
}

export function generateRanduTriples(n = 300, seed = 1) {
  let s = seed >>> 0;
  const mod = 0x80000000;
  const next = () => {
    s = Number((BigInt(s) * 65539n) % BigInt(mod));
    return s / mod;
  };
  const pts = [];
  let planeHits = 0;
  for (let i = 0; i < n; i++) {
    const x = next(), y = next(), z = next();
    const ix = Math.round(x * mod), iy = Math.round(y * mod), iz = Math.round(z * mod);
    const rem = ((9n * BigInt(ix) - 6n * BigInt(iy) + BigInt(iz)) % BigInt(mod) + BigInt(mod)) % BigInt(mod);
    if (rem === 0n) planeHits++;
    pts.push([x, y, z]);
  }
  return { pts, planeHits, total: n };
}

// =========================================================================
// M4: Real Code Audits (open-mt7601u-fw × atlassian-status × libpanto) & Geek Radar
// =========================================================================
export const REPO_AUDITS = {
  mt7601u: {
    repo: "matu6968/open-mt7601u-fw",
    target: "MediaTek MT7601U USB WiFi (NDS32 N9, Little-Endian)",
    imageBytesLto: 32808,
    imageBytesNoLto: 35360,
    prevImageBytes: 52968,
    portabilityFindings: [
      {
        file: "include/mt7601u_runtime.h:177-179",
        issue: "MT7601U_LATE_BSS / MT7601U_GAP_BSS 无条件写入 ELF 段名 .late_bss / .gap_bss",
        detail: "macOS Clang (Mach-O) 编译宿主单测 firmware_test.c 时报错：Mach-O 要求 '段,节' 逗号分隔语法。加 #ifdef __ELF__ 即可无缝跨平台跑单测。",
      },
      {
        file: "src/fce.c:512 & src/log.c:161",
        issue: "__attribute__((section(\".portguard\"))) 与 section(\".events\") 同样未加 ELF 门控",
        detail: "在临时沙盒剥离三处 ELF 段属性后，log_test.c 冗余日志与 120 B 紧凑二进制证据解码全部在 macOS ARM64 Clang 一次编译通过。",
      },
      {
        file: "tools/check_production.py:29",
        issue: "链接器死代码剥离标志硬编码为 GNU ld 的 -Wl,--gc-sections",
        detail: "firmware_test.c 依赖死代码剥离丢弃 fce.c 里未测的 mt7601u_packet_receive 引用；macOS Apple ld 需改用 -Wl,-dead_strip，改完即 0 警告全绿退出。",
      },
    ],
  },
  atlassianStatus: {
    repo: "VovikP/atlassian-status",
    testsPassed: "44 / 44 (0.013s, Python stdlib)",
    atlassianTotal: 3906,
    providerTotal: 608,
    combinedTotal: 4514,
    negativeDurAtlassian: 11,
    negativeDurProvider: 19,
    lagCases: [
      {
        provider: "GitHub",
        host: "www.githubstatus.com",
        date: "2026-12-01",
        firstSeen: "02:48:00Z",
        declared: "18:47:18Z",
        lagLabel: "15 h 59 min",
        lagMin: 959,
        kind: "lag.py 实测延迟",
        title: "Intermittent Issues with Release Downloads",
      },
      {
        provider: "Atlassian Developer",
        host: "developer.status.atlassian.com",
        date: "2026-11-23",
        firstSeen: "14:25:00Z",
        declared: "16:08:23Z",
        lagLabel: "1 h 43 min",
        lagMin: 103,
        kind: "lag.py 实测延迟",
        title: "Authentication service degraded.",
      },
      {
        provider: "Atlassian Confluence / Jira",
        host: "confluence / jira-software",
        date: "2026-11-23",
        firstSeen: "14:25:00Z",
        declared: "15:19:45Z",
        lagLabel: "54 min",
        lagMin: 54,
        kind: "lag.py 实测延迟",
        title: "Authentication service degraded.",
      },
      {
        provider: "GitHub [Retroactive]",
        host: "www.githubstatus.com (6yk962mhlr3h)",
        date: "2026-10-13",
        firstSeen: "created/resolved=20:30Z",
        declared: "started_at=00:12:44Z (+1d)",
        lagLabel: "3 h 42 min 倒挂",
        lagMin: 222.7,
        kind: "resolved < started 异常",
        title: "[Retroactive] Actions workflow run logs delayed",
      },
      {
        provider: "Cloudflare",
        host: "www.cloudflarestatus.com",
        date: "数据集全量",
        firstSeen: "12 起 created != started",
        declared: "最大偏差 1,226.1 min",
        lagLabel: "20 h 26 min",
        lagMin: 1226.1,
        kind: "补录回溯偏差",
        title: "67 条记录中 12 条存在跨度 1 分钟以上的补录时间差",
      },
      {
        provider: "Atlassian Atlas",
        host: "atlas.status.atlassian.com (3yft7w9prjdg)",
        date: "历史库",
        firstSeen: "update 晚于 start",
        declared: "resolved 早于 started",
        lagLabel: "7,072.1 min (4.9 天)",
        lagMin: 7072.1,
        kind: "resolved < started 异常",
        title: "Forge Function Invocations outage impacting Smartlinks",
      },
    ],
  },
  libpanto: {
    repo: "libpanto/libpanto",
    lang: "Zig + Flat C99 ABI (panto.h)",
    note: "本机未安装 zig 编译器，本项仅作静态源码结构审计（未本地编测）",
    highlights: [
      "零拷贝借用解析 (panto_parse_bytes_borrowed) + 无损 CST：原样保留字段大小写、折叠空格与 multipart 前导/尾随字节，局部修改不破坏未改子树 DKIM 签名。",
      "src/headers.zig:42 与 src/parser.zig:294 防线：仅允许 \\r\\n 后接 SP/HTAB 的合法折叠以拦截 CRLF 头部注入，并阻断重复头 MIME 走私向量。",
      "DoS 硬上限 (src/parser.zig:36-41)：默认 max_depth=64、max_parts=10,000、max_headers_per_part=1,000、strict 行长 998 B、总字节 256 MiB。",
    ],
  },
};

export const RADAR_ITEMS_1000 = [
  {
    tag: "Show HN · 编译器",
    title: "ExoJIT：用 Python @jit 把 Exo 调度原语直降 xDSL MLIR → LLVM MCJIT",
    body: "2026-11-22 发布、今日登上 Show HN：省去手工导出 C/头文件与 FFI 胶水，Python @jit(optimize=...) 直接验证调度不变式并经 xDSL/llvmlite 编译出 AArch64 fadd.4s SIMD 机器码。",
    url: "https://xdsl.dev/blog/2026/11/22/exojit/",
  },
  {
    tag: "Show HN · 考古",
    title: "Webcadr：在浏览器 WASM 里原样冷启动 MIT AI Lab CADR Lisp 机",
    body: "完整实现 16-bit 宏指令微码级净室模拟器，不改一行原盘与微码直接启动 System 100.0 (microcode 323)，带 Space Cadet 锁键进入 Zetalisp 与 Zmacs。",
    url: "https://stass.github.io/webcadr/",
  },
  {
    tag: "HN 新帖 · 密码学",
    title: "Comparing Integers Obliviously：从姚氏百万富翁指数爆炸到 MPC 布尔电路",
    body: "elibaum 梳理安全多方计算中的整数比较瓶颈：姚氏原版需 O(2^k) 加密与传输，现代秘密分享 (如 ORQ) 靠按位布尔电路分解把开销压到线性比特深度。",
    url: "https://elibaum.com/2026/11/18/oblivious-cmp.html",
  },
  {
    tag: "HN 首页 · 安全研究",
    title: "Vectoral LLM 蜜罐网络：4 周诱捕 11,312 个 IP 发来的 426,832 次白嫖攻击",
    body: "伪装成未鉴权 LiteLLM/Ollama/vLLM 服务器后，捕获大量自动化密钥扫荡与越狱载荷（例如自称 GHOST-UNIT 的运营商 Root 覆写提示词）。",
    url: "https://vectoral.com/blog/llm-honeypot-network",
  },
  {
    tag: "HN 首页 · 硬件物理",
    title: "Force Chains：2,500 颗光弹性塑料圆盘应力链实时仿真沙盒",
    body: "复现 Steve Mould 的颗粒力链偏振光实验：把刚体边接触力转化为圆偏振/平面偏振双折射色彩，暗盘照样承压的拓扑拱结构一目了然。",
    url: "https://forcechains.jkool.dev/",
  },
  {
    tag: "Lobsters #1 & HN #4",
    title: "SQLite 的「最后一次人类发布」× 本地 27B 开源模型日常替代观察",
    body: "D. Richard Hipp 受访透露每天收到 10–40+ 份大量由 AI 生成的 Bug 报告；同期 Alec Potluri 分享用 Qwen3.8-27B 本地替代日常云端订阅的实操体验。",
    url: "https://hackernoon.com/the-last-human-release-of-sqlite",
  },
];
