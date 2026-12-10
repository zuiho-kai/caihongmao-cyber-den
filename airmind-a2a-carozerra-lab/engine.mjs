// Pure logic & verified measurement data for Lab 76:
// AirMind Zig+Metal GPU × a2a-gateway/mcpfs × Pioneer Carozerra .lkd × AArch64/Verus/C-Mem

export const AIRMIND_M5_BENCHMARKS = {
  device: "Apple M5 Max",
  workingSetGiB: 107.52,
  metalCompileMsCached: 4.47,
  metalCompileMsCold: 627.11,
  kernelsCompiled: 72,
  kernelsSpecialized: 33,
  kernelsFailed: 0,
  runs: [
    {
      id: "dequant_q4k",
      kernel: "k_dequant_to_f16 (FC_TYPE0=12)",
      shape: "6144 × 2048",
      timeMs: 0.0811,
      metricVal: 397.73,
      metricUnit: "GB/s (R+W)",
      maxErr: "0 (bit-exact FP16)",
      note: "Reads packed 144B Q4_K super-blocks once into coalesced FP16",
    },
    {
      id: "gemm_f16_sgm",
      kernel: "k_gemm_f16_sgm (simdgroup_half8x8)",
      shape: "256 × 6144 × 2048",
      timeMs: 0.5849,
      metricVal: 11.01,
      metricUnit: "TFLOPS",
      maxErr: "0",
      note: "Zero-barrier, zero-shmem prefill GEMM (2.62× M4's 4.2 TFLOPS comment)",
    },
    {
      id: "matvec_q4k_slc",
      kernel: "k_matvec_kquant (FC_TYPE0=12)",
      shape: "6144 × 2048 (7.08 MB SLC)",
      timeMs: 0.0216,
      metricVal: 328.14,
      metricUnit: "GB/s",
      maxErr: "0.0115362 (FP16 vs FP32)",
      note: "4-row/SG coalesced super-block dot product inside M5 Max cache",
    },
    {
      id: "matvec_q4k_dram",
      kernel: "k_matvec_kquant (8 rotating slabs)",
      shape: "16384 × 4096 (37.75 MB × 8 = 302 MB)",
      timeMs: 0.0950,
      metricVal: 397.49,
      metricUnit: "GB/s (cold DRAM)",
      maxErr: "verified",
      note: "Evades L2/SLC caching to measure sustained unified-memory bandwidth",
    },
    {
      id: "matvec_q8_slc",
      kernel: "k_matvec (FC_TYPE0=8)",
      shape: "6144 × 2048 (13.37 MB SLC)",
      timeMs: 0.0182,
      metricVal: 733.64,
      metricUnit: "GB/s (SLC-hot)",
      maxErr: "5.78e-8",
      note: "Q8_0 34B blocks hit machine-epsilon accuracy in unified cache",
    },
  ],
};

export const AIRMIND_PROFILES = {
  iq2_resident: {
    id: "iq2_resident",
    label: "UD-IQ2_XXS (16 GiB 常驻默认)",
    denseGiB: 1.94,
    residentMoEGiB: 8.66,
    sidecarGiB: 0.0,
    totalRamGiB: 10.6,
    prefillTokS: 260,
    baseDecodeTokS: 32.0,
    nvmeBandwidthGBs: 3.3,
    missPenaltyMsPerTok: 0,
    strategy: "全权重常驻统一内存，零 SSD I/O；依赖 Min-P 截断低比特尾噪",
  },
  iq2_smart: {
    id: "iq2_smart",
    label: "UD-IQ2_XXS --smart (Loop4-HC T=2)",
    denseGiB: 1.94,
    residentMoEGiB: 8.66,
    sidecarGiB: 0.035,
    totalRamGiB: 10.64,
    prefillTokS: 245,
    baseDecodeTokS: 18.5,
    nvmeBandwidthGBs: 3.3,
    missPenaltyMsPerTok: 0,
    strategy: "Prompt-Split 保留全速 Prefill，Decode 对 L12..27 做 T=2 深度循环",
  },
  iq4_stream: {
    id: "iq4_stream",
    label: "UD-IQ4_XS --iq4 (2-Slab GPU LRU + NVMe 流式)",
    denseGiB: 2.3,
    residentMoEGiB: 8.7,
    sidecarGiB: 0.035,
    totalRamGiB: 11.04,
    prefillTokS: 96,
    baseDecodeTokS: 17.5,
    nvmeBandwidthGBs: 3.3,
    missPenaltyMsPerTok: 18.0,
    strategy: "双 Slab ≤9 GiB 金属池 + 8 线程 F_NOCACHE pread 3.3 GB/s 热专家缓存",
  },
};

export function simulateAirMindMemory(profileId, systemRamGiB = 16, hitRatePct = 88, specAcceptPct = 35) {
  const p = AIRMIND_PROFILES[profileId] || AIRMIND_PROFILES.iq2_resident;
  const hit = Math.max(0, Math.min(100, hitRatePct)) / 100;
  const spec = Math.max(0, Math.min(70, specAcceptPct)) / 100;
  const kvGiB = 0.45;
  const totalWiredGiB = Number((p.totalRamGiB + kvGiB).toFixed(2));
  const headroomGiB = Number((systemRamGiB - totalWiredGiB).toFixed(2));
  const swapRisk = headroomGiB < 2.2 ? "HIGH_PRESSURE" : headroomGiB < 4.5 ? "TIGHT_OK" : "COMFORTABLE";

  // Effective decode speed: apply NVMe cache miss penalty on streaming mode, plus N-gram spec gain
  let decodeBase = p.baseDecodeTokS;
  if (p.id === "iq4_stream") {
    const missRatio = 1 - hit;
    const baseMs = 1000 / p.baseDecodeTokS;
    const extraMs = (missRatio / 0.12) * p.missPenaltyMsPerTok;
    decodeBase = 1000 / (baseMs + extraMs);
  }
  const effectiveDecodeTokS = Number((decodeBase * (1 + spec * 0.65)).toFixed(1));
  return {
    ...p,
    systemRamGiB,
    kvGiB,
    totalWiredGiB,
    headroomGiB,
    swapRisk,
    effectiveDecodeTokS,
  };
}

// Leviathan exact speculative rejection sampling (mirrors AirMind/src/sampler.zig)
export function simulateLeviathanVerify(logitsInput, draftIdx, opts = {}) {
  const temperature = opts.temperature ?? 0.7;
  const minP = opts.minP ?? 0.05;
  const topP = opts.topP ?? 0.95;
  const repeatPenalty = opts.repeatPenalty ?? 1.06;
  const seenRecent = opts.seenRecent ?? [];
  const uDraw = opts.uDraw ?? 0.42;

  const adjusted = logitsInput.map((item, idx) => {
    let val = item.logit;
    if (seenRecent.includes(idx) && repeatPenalty !== 1.0) {
      val = val > 0 ? val / repeatPenalty : val * repeatPenalty;
    }
    return { idx, label: item.label, logit: val };
  });

  if (temperature <= 0) {
    const sorted = [...adjusted].sort((a, b) => b.logit - a.logit);
    const best = sorted[0];
    return {
      mode: "GREEDY",
      accepted: best.idx === draftIdx,
      pDraft: best.idx === draftIdx ? 1.0 : 0.0,
      keptCount: 1,
      winner: best,
      candidates: sorted.map((c, i) => ({ ...c, prob: i === 0 ? 1 : 0, kept: i === 0 })),
    };
  }

  const sorted = [...adjusted].sort((a, b) => b.logit - a.logit);
  const maxLogit = sorted[0].logit;
  const invT = 1.0 / temperature;
  const exps = sorted.map((c) => Math.exp((c.logit - maxLogit) * invT));
  const sumExp = exps.reduce((a, b) => a + b, 0);
  const probs = sorted.map((c, i) => ({ ...c, prob: exps[i] / sumExp }));

  // Min-P filter
  const thresh = probs[0].prob * minP;
  let cutoff = probs.filter((c, i) => i === 0 || c.prob >= thresh).length;

  // Top-P nucleus truncation
  let cum = 0;
  let nucCut = cutoff;
  for (let i = 0; i < cutoff; i++) {
    cum += probs[i].prob;
    if (cum >= topP) {
      nucCut = i + 1;
      break;
    }
  }
  cutoff = nucCut;

  const kept = probs.slice(0, cutoff);
  const truncSum = kept.reduce((s, c) => s + c.prob, 0);
  const normalized = probs.map((c, i) => ({
    ...c,
    kept: i < cutoff,
    normProb: i < cutoff && truncSum > 0 ? c.prob / truncSum : 0,
  }));

  const draftCand = normalized.find((c) => c.idx === draftIdx);
  const pDraft = draftCand && draftCand.kept ? draftCand.normProb : 0;
  const accepted = pDraft > 0 && uDraw < pDraft;

  let residualWinner = normalized[0];
  if (!accepted) {
    const remSum = Math.max(1e-9, 1 - pDraft);
    const target = uDraw * remSum;
    let acc = 0;
    for (const c of normalized) {
      if (!c.kept || c.idx === draftIdx) continue;
      residualWinner = c;
      acc += c.normProb;
      if (target <= acc) break;
    }
  }

  return {
    mode: "STOCHASTIC",
    accepted,
    pDraft: Number(pDraft.toFixed(4)),
    keptCount: cutoff,
    winner: accepted ? draftCand : residualWinner,
    candidates: normalized,
  };
}

// Module 2: a2a-gateway vs mcpfs vs AirMind
export const AGENT_INFRA_COMPARISON = {
  a2aGateway: {
    name: "csa7mdm/a2a-gateway v0.2.0",
    transport: "HTTP/JSON-RPC + SSE + MCP 2.0 (/mcp)",
    binaryMiB: 3.0,
    agentBinaryMiB: 1.4,
    m5LiveRssMiB: 6.53,
    agentLiveRssMiB: 6.8,
    m5Rps300c10: 6949.1,
    m5P50Ms: 1.27,
    m5P99Ms: 3.3,
    m5Rps2000c32: 8329.1,
    e2MicroRps: 973.6,
    speedupVsE2: 7.14,
    testsClean: "5/5 PASS",
    testsWithHttpProxy: "1/5 PASS (4 FAIL: 502/503)",
    proxyBugSource: "src/router.rs:34 reqwest::Client::builder() missing .no_proxy()",
    piiLeakRows: "0 / 2300",
  },
  mcpfs: {
    name: "openai/mcpfs (vfs)",
    transport: "Linux FUSE / virtio-fs -> /tools/<name> Bash wrappers",
    testsClean: "47/47 PASS (5.04s)",
    testsWithHttpProxy: "43/47 PASS (4 FAIL: HTTP 502 Bad Gateway)",
    proxyBugSource: "vfs/src/http.rs:39 reqwest::Client::builder() missing .no_proxy()",
    wrapperMechanism: "tool.sh parses '# ' header lines for --help; maps --flag to JSON args",
  },
  airmind: {
    name: "fxsjy/AirMind",
    transport: "Zero-HTTP In-Process Zig Loop + Metal GPU",
    prefixRestoreMs: 54,
    builtInTools: 9,
    httpHopUs: 0,
  },
};

export function simulateGatewayRequest(opts = {}) {
  const arch = opts.arch || "a2a_gateway";
  const contentType = opts.contentType || "application/json";
  const httpProxyEnabled = Boolean(opts.httpProxyEnabled);
  const bearerValid = opts.bearerValid ?? true;
  const payload = opts.payload || "Pioneer DEH-P7600MP zLKD version 3";

  if (arch === "airmind_inproc") {
    return {
      status: 200,
      verdict: "IN_PROCESS_EXEC",
      code: 0,
      latencyMs: 0.02,
      detail: "无 HTTP/JSON-RPC 序列化与本地回环代理绕行，直接通过 Zig 函数调用 Metal 引擎与 9 个内建工具。",
      telemetry: "N/A (local memory loop, 54 ms prefix restore)",
    };
  }

  if (arch === "mcpfs_fuse") {
    if (httpProxyEnabled) {
      return {
        status: 502,
        verdict: "PROXY_HIJACK_502",
        code: -1,
        latencyMs: 3.1,
        detail: "mcpfs/vfs/src/http.rs:39 未配置 .no_proxy()，streamable_http 回环请求被 HTTP_PROXY 劫持并报 HTTP 502 Bad Gateway！",
        telemetry: "VFS mount aborted at initialize",
      };
    }
    return {
      status: 200,
      verdict: "FUSE_TOOL_SH_OK",
      code: 0,
      latencyMs: 1.85,
      detail: `通过只读 FUSE /tools/clean_and_chunk --pretty 执行 Bash 包装脚本（tool.sh 头部注释自动生成 --help，严格 16 MiB SSE/Body 上限）。`,
      telemetry: "POSIX read-only mount (no telemetry PII)",
    };
  }

  // a2a-gateway
  if (!bearerValid) {
    return {
      status: 401,
      verdict: "AUTH_REJECTED_401",
      code: -32001,
      latencyMs: 0.08,
      detail: "Constant-time Bearer 鉴权失败，请求在边缘即被拦截。",
      telemetry: '{"status":401,"rpc_method":"SendMessage"}',
    };
  }
  const okMime = contentType === "application/json" || /^application\/[a-z0-9.+-]+\+json$/i.test(contentType);
  if (!okMime) {
    return {
      status: 200,
      verdict: "CSRF_BLOCKED_-32005",
      code: -32005,
      latencyMs: 0.06,
      detail: `触发边缘媒体类型 / CORS 简单请求防线：拒绝 ${contentType}，返回 JSON-RPC -32005 (CONTENT_TYPE_NOT_SUPPORTED)，未触达上游。`,
      telemetry: `{"route":"/agents/langextract","status":200,"rpc_method":"csrf_blocked","bytes_in":${payload.length}}`,
    };
  }
  if (httpProxyEnabled) {
    return {
      status: 502,
      verdict: "PROXY_HIJACK_502",
      code: -32603,
      latencyMs: 2.9,
      detail: "a2a-gateway/src/router.rs:34 的 reqwest::Client 未设 .no_proxy()，http://127.0.0.1 上游探活与转发被宿主机 HTTP_PROXY 截走（502/503）！",
      telemetry: '{"route":"/agents/langextract","status":502,"rpc_method":"SendMessage"}',
    };
  }
  return {
    status: 200,
    verdict: "PROXY_OK_200",
    code: 0,
    latencyMs: 1.27,
    detail: `M5 Max 实测直连吞吐 6,949.1 RPS (c=10) / 8,329.1 RPS (c=32)，Mizan 遥测仅记字节数 (${payload.length} B)，原文零落盘。`,
    telemetry: `{"ts_ms":1796541468562,"route":"/agents/langextract","tenant":"default","agent_id":"langextract","rpc_method":"SendMessage","status":200,"streaming":false,"latency_ms":1,"bytes_in":${payload.length},"bytes_out":544}`,
  };
}

// Module 3: Pioneer Carozerra .lkd reverse engineering across all 83 clips
export const LKD_CORPUS_AUDIT = {
  totalClips: 83,
  corruptClips: 0,
  generations: [
    { ver: 3, f1: 1, label: "Gen 1 (DEH-P7600MP 青色 OEL)", clips: 35, slots: "f2=6 Still (256×48×1f, 18) | f2=7 Movie (256×64×60f, 10) | f2=8 Meter (96×96×22f, 7)" },
    { ver: 4, f1: 2, label: "Gen 2 (高帧率单色/冷白 OEL)", clips: 24, slots: "f2=6 Still (128×33×1f, 5) | f2=7 Movie (128×33×149-150f, 7) | f2=8 Meter (64×66×30f, 8) | f2=9 BGV (128×33×29f, 4)" },
    { ver: 5, f1: 3, label: "Gen 3 (全彩 RGB OEL)", clips: 24, slots: "f2=1 ColorStill (192×48×1f, 10) | f2=2 ColorMovie (192×48×150f, 7) | f2=4 ColorBGV (192×48×50f, 7)" },
  ],
};

export const LKD_CLIPS = [
  {
    id: "movie1",
    file: "movie1.lkd",
    sprite: "lkd_movie1.png",
    title: "DEH-P7600MP 经典青光海岸飞跃 (movie1.lkd)",
    magic: "zLKD",
    version: 3,
    f1: 1,
    f2: 7,
    frameCount: 60,
    savedFrames: 60,
    width: 256,
    height: 64,
    tarMember: "LKD536",
    rawBytes: 220613,
    tarBytes: 2951168,
    palette: "Cyan OEL rgb(7,158,175) + (5,199,220) + (0,255,255) on Black",
    glowDefault: true,
  },
  {
    id: "dolphins",
    file: "alt_diverdolphins.lkd",
    sprite: "lkd_dolphins.png",
    title: "Gen2 潜水员与海豚群 149 帧长片 (alt_diverdolphins.lkd)",
    magic: "zLKD",
    version: 4,
    f1: 2,
    f2: 7,
    frameCount: 149,
    savedFrames: 60,
    width: 128,
    height: 33,
    tarMember: "LKD102",
    rawBytes: 189987,
    tarBytes: 1889792,
    palette: "Gen2 Cool Phosphor (245,240,240) / (185,168,168) / (130,105,105)",
    glowDefault: true,
  },
  {
    id: "meter",
    file: "alt_meter_li01.lkd",
    sprite: "lkd_meter.png",
    title: "Gen2 64×66 频谱电平表 (alt_meter_li01.lkd)",
    magic: "zLKD",
    version: 4,
    f1: 2,
    f2: 8,
    frameCount: 30,
    savedFrames: 30,
    width: 64,
    height: 66,
    tarMember: "LKD351",
    rawBytes: 224709,
    tarBytes: 381952,
    palette: "Gen2 垂直仪表 30 帧高精度抖动",
    glowDefault: true,
  },
  {
    id: "color",
    file: "color_01_nightcruising.lkd",
    sprite: "lkd_color.png",
    title: "Gen3 全彩夜巡机甲驾驶舱 (color_01_nightcruising.lkd)",
    magic: "zLKD",
    version: 5,
    f1: 3,
    f2: 2,
    frameCount: 150,
    savedFrames: 60,
    width: 192,
    height: 48,
    tarMember: "LKD496",
    rawBytes: 428190,
    tarBytes: 4151808,
    palette: "Full-Color RGB OEL (192×48×150f, f1=3, f2=2)",
    glowDefault: false,
  },
];

export function decodeLkdHeaderFields(version, f1, f2, frameCount, w, h) {
  const genMatch = f1 === version - 2;
  const slotMap = {
    3: { 6: "Still BGP", 7: "Movie", 8: "Level Meter" },
    4: { 6: "Alt Still BGP", 7: "Alt Movie", 8: "Alt Level Meter", 9: "Alt BGV Loop" },
    5: { 1: "Color Still", 2: "Color Movie", 4: "Color BGV Loop" },
  };
  const slotName = (slotMap[version] && slotMap[version][f2]) || `Unknown(${f2})`;
  const expectedBmpBytes = 54 + w * h * frameCount * 3;
  return {
    magic: "zLKD (7A 4C 4B 44)",
    version,
    generation: f1,
    genConsistent: genMatch,
    slotName,
    frameCount,
    frameSize: `${w}×${h}`,
    stripHeight: h * frameCount,
    expectedBmpMiB: Number((expectedBmpBytes / (1024 * 1024)).toFixed(2)),
  };
}

// Module 4: AArch64 128-bit Atomics, C Memory Management Survey (40 projects), Verus vs Lean, Radar
export const AARCH64_ATOMIC_MODES = {
  armv8_llsc: {
    id: "armv8_llsc",
    title: "ARMv8.0 Baseline LL/SC (Cranelift 0.138 默认目标)",
    loadAsm: [
      "ldaxp   x0, x1, [x8]     ; 128-bit Load-Acquire Exclusive Pair",
      "dmb     ish              ; 满足 WebAssembly SeqCst 语义补强",
    ],
    casAsm: [
      ".LBB_cas:",
      "  ldaxp   x4, x5, [x8]   ; 读当前 128-bit 并标记独占监视器",
      "  cmp     x4, x2         ; 比对低 64 位",
      "  ccmp    x5, x3, #0, eq ; 比对高 64 位",
      "  b.ne    .LBB_fail",
      "  stlxp   w9, x6, x7, [x8] ; Store-Release Exclusive Pair (w9=0 成功)",
      "  cbnz    w9, .LBB_cas   ; 若监视器被抢占或溢出写失活则重试",
      "  dmb     ish",
    ],
    pitfall: "Cranelift 踩坑：regalloc 若未给输出寄存器加 reg_early_def，会把基址寄存器 rn 覆写成 rt1/rt2/scratch；且独占区里绝不可插入栈溢出访存！",
  },
  apple_lse2: {
    id: "apple_lse2",
    title: "Apple M5 Max实编 (LSE + LSE2 实机 otool -tv 抓取)",
    loadAsm: [
      "_do_load:                ; clang -O2 atom128.c 实测反汇编",
      "  ldp     x0, x1, [x0]   ; LSE2 单次拷贝原子 16-byte 读，零独占循环",
      "  dmb     ishld          ; Acquire 内存屏障",
      "  ret",
    ],
    casAsm: [
      "_do_cas:                 ; clang -O2 atom128.c 实测反汇编",
      "  ldp     x4, x5, [x1]",
      "  mov     x0, x4",
      "  mov     x1, x5",
      "  caspal  x0, x1, x2, x3, [x9] ; 单条指令原子 128-bit CAS (Acquire-Release)!",
      "  eor     x9, x1, x5",
      "  eor     x10, x0, x4",
      "  orr     x9, x10, x9",
      "  cbnz    x9, 0x100000364",
      "  ldp     x0, x1, [x8]",
      "  ret",
    ],
    pitfall: "Apple Silicon 默认开启 LSE/LSE2，因此同份 C11 __uint128_t 原子代码无需额外编译旗标直接落成 ldp + caspal；通用 Linux ARMv8.0 仍需 ldaxp/stlxp 兜底。",
  },
};

export const C_MEM_SURVEY_40 = [
  { group: "纯 malloc/free (8/40 = 20%)", count: 8, pct: 20, color: "#38bdf8", projects: "SQLite (100% 手动), zlib, lz4, brotli, libdeflate, xz-utils, HAProxy, FreeRTOS" },
  { group: "主力 malloc + 混合 RC/Region (16/40 = 40%)", count: 16, pct: 40, color: "#34d399", projects: "curl (97/3 RC), Git (96/3 Reg), Redis (85/15 RC), Linux (82/18 Reg+__free), QEMU (81/19+g_autofree), zstd (81/19)" },
  { group: "主力 Region / Arena 内存域 (7/40 = 17.5%)", count: 7, pct: 17.5, color: "#a78bfa", projects: "pgvector (100% palloc), TimescaleDB (100%), Citus (99), httpd (97 apr_pool), nginx (92), Postgres (77), llama.cpp/ggml (65 Reg / 35 Man)" },
  { group: "自带 GC 垃圾回收器 (5/40 = 12.5%)", count: 5, pct: 12.5, color: "#fbbf24", projects: "Lua (99% GC), Emacs (70% GC), Julia (66% GC), Ruby (66% GC), OCaml (53% GC)" },
  { group: "主力引用计数 RC (3/40 = 7.5%)", count: 3, pct: 7.5, color: "#fb7185", projects: "CPython (82% RC / 17% Man / 2% GC), Perl (66/34), PHP (55/41/4)" },
  { group: "无堆微内核 (1/40 = 2.5%)", count: 1, pct: 2.5, color: "#94a3b8", projects: "seL4 (0% 动态堆分配)" },
];

export const VERUS_VS_LEAN = [
  { dim: "领域参数化", verus: "field `domain: usize` + 封闭 `wf()` / `wf_padding()`", lean: "依赖类型 `Bitset (d : Nat)` 携带 `Vector UInt64 (numWords d)`" },
  { dim: "整数溢出防线", verus: "`(d+63)/64` 会溢出，且缺 `div_ceil` 规格，必须手写 `d/64 + if d%64!=0`", lean: "`Nat` 无界自然数，`(d + 63) / 64` 零溢出" },
  { dim: "证明发动机", verus: "Z3 SMT 自动求解（黑盒报 `postcondition not satisfied` 难调试）", lean: "交互式策略 `fun_induction ... <;> grind`（随时可见 Goal）" },
  { dim: "抽象税与工程落点", verus: "更贴生产 Rust 性能/编译器，近期软件验证落地首选", lean: "规格与实现同语最优雅，系统级手动内存尚偏实验" },
];

export const GEEK_RADAR_CARDS = [
  {
    tag: "HF Papers #3 · arXiv:2612.03907",
    title: "Recurloop Transformer：非对称双流“差分放大器”深度循环",
    body: "单流跨 token 反馈会让 token 与历史互踩。Recurloop 保留纯净 token 流 + 门控 RMS 重缩放反馈流（历史放大 2.2×），1.3B 同 FLOP 下 GSM8K +13.6、状态追踪 Boxes 从 4.9% 飙到 24.1%（~5×），4K 前缀并行解码快 108.6×。",
    url: "https://huggingface.co/papers/2612.03907",
  },
  {
    tag: "LLVM 2026 · Farid Zakaria (Meta/Google)",
    title: "Huge Binaries：淘汰旧 large，推出“渐进式大代码模型”",
    body: "二进制 .text 超 2 GiB 后 small 重定位溢出、TLS 缺 64 位形式且旧 -mcmodel=large 微基准掉速 >20%。新设计（Tolkien code-model）用多 GOT + Linker Thunks + 节降级让常规路径零开销。",
    url: "https://fzakaria.com/2026/12/05/huge-binaries-one-code-model-to-rule-them-all",
  },
  {
    tag: "Darling · Mac/Retrocomputing",
    title: "Darling 跑通 Steam (CEF) on x86-64 & ARM64 + 前进 Mac OS 9",
    body: "随着 CEF 多进程与 GPU 渲染跑通、Finder/System Preferences 与 Apple WebKit 接入，Darling 已能启动 Steam、VLC、Cuphead、帝国时代 II，并宣布向 PowerPC 与 Mac OS 9 经典时代进发。",
    url: "https://blog.darlinghq.org/2026/12/03/steam-webkit-and-the-road-to-mac-os-9",
  },
  {
    tag: "Ben Krasnow · 硬件极客",
    title: "自制双光子显微扫镜 (Two-Photon Mesoscope) + 浏览器直控",
    body: "1064nm 飞秒激光 + XY2-100 振镜 + Teensy 3.2 驱动 PMT 采集，通过 Web Serial 在浏览器里直接扫描清澈鱼/蛙/植物 3D 体素并做轴向反卷积。",
    url: "https://github.com/benkrasnow/Two_photon_mesoscope",
  },
  {
    tag: "PQC 行业拉扯 · netmeister / polyproto",
    title: "Secret Elliptic Curveballs：NSA/AI 实验室秘而不宣引发恐慌",
    body: "行业普遍从 RSA3K 可暂充替身反推：问题极可能是 n^(1/3) 级别针对 P-256/Curve25519 的算法突破而非全能 CRQC；polyproto 与 Confidential AI 同步发布迁移评估（Enclave 内存对称加密免疫 HNDL，传输与固件需升级）。",
    url: "https://www.netmeister.org/blog/curveballs.html",
  },
  {
    tag: "Linux 内核硬件版权战 · Phoronix",
    title: "Vino 驱动开发者硬刚 Synaptics 对 DisplayLink 的法律威胁",
    body: "刚出现在 HN Newest / Phoronix 的内核邮件列表焦点：开源开发者拒绝对 Synaptics 撤回逆向 DisplayLink USB 显示驱动，引发驱动工程合规与洁净室边界热议。",
    url: "https://www.phoronix.com/news/Vino-Driver-Redacted-Back",
  },
];
