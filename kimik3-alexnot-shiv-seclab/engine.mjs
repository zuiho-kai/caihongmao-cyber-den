// Lab 93 Engine: Kimi-K3-in-C (8.24 GB vs 2.78T) × AlexNot Pure-Symbolic & ODE × Shiv-Cli Proxy Audit × Zoom zlt / CVE-2026-143532 / Cactus Metal & 13:00 Radar

// ================= M1: FareedKhan-dev/kimi-k3-in-c =================
export const K3_BUILD_BENCH = [
  { kernel: "bf16 matmul (12288 × 7168, 1T NEON)", portableMs: 8.97, nativeMs: 8.91, gflops: 19.8, fnv1a: "83c8504a4cb3fac6", note: "trunk 56.74B params → 5.74 s/tok" },
  { kernel: "MXFP4 matmul (3072 × 3584, 1T NEON)", portableMs: 1.45, nativeMs: 1.44, gflops: 15.3, fnv1a: "a231061237b5579d", note: "16 experts × 3 × 92 layers → 6.36 s/tok" },
  { kernel: "MLA decode@4096 (96 heads, 1T)", portableMs: 84.43, nativeMs: 84.31, gflops: 0.0, fnv1a: "oracle-exact", note: "24 MLA layers → 2.02 s/tok (linear in ctx)" },
  { kernel: "Full-width KDA Layer (1.77 GB fp32)", portableMs: 63.0, nativeMs: 63.0, gflops: 0.0, fnv1a: "finite-ok", note: "4 tokens in 0.25s · max|y|=3e-6" },
];

export const K3_SIM_CACHE_TRACE = [
  { ramGb: 8, slots: 455, lruPct: 36.24, beladyPct: 39.42, pinLruPct: 37.82, gbReadPerTok: 16.47, secPerTok1234: 13.35 },
  { ramGb: 16, slots: 911, lruPct: 36.24, beladyPct: 42.61, pinLruPct: 39.42, gbReadPerTok: 16.47, secPerTok1234: 13.35 },
  { ramGb: 32, slots: 1823, lruPct: 36.24, beladyPct: 48.99, pinLruPct: 42.57, gbReadPerTok: 16.47, secPerTok1234: 13.35 },
  { ramGb: 64, slots: 3647, lruPct: 36.24, beladyPct: 61.74, pinLruPct: 48.66, gbReadPerTok: 16.47, secPerTok1234: 13.35 },
  { ramGb: 128, slots: 7294, lruPct: 49.19, beladyPct: 84.59, pinLruPct: 62.86, gbReadPerTok: 13.12, secPerTok1234: 10.64 },
  { ramGb: 192, slots: 10941, lruPct: 90.00, beladyPct: 90.00, pinLruPct: 90.00, gbReadPerTok: 2.58, secPerTok1234: 2.09 },
];

export const K3_EPYC_LADDER = [
  { totalGb: 8, pinLayers: 0, peakRssGb: 8.24, sPerTok: 32.69, expertHitTrue: 0.0, trunkHit: 0.0, gbRead: 25.83 },
  { totalGb: 16, pinLayers: 3, peakRssGb: 16.00, sPerTok: 32.21, expertHitTrue: 0.0, trunkHit: 2.8, gbRead: 25.83 },
  { totalGb: 32, pinLayers: 11, peakRssGb: 31.90, sPerTok: 31.44, expertHitTrue: 0.0, trunkHit: 10.3, gbRead: 25.83 },
  { totalGb: 64, pinLayers: 27, peakRssGb: 63.71, sPerTok: 28.60, expertHitTrue: 0.0, trunkHit: 25.4, gbRead: 25.83 },
  { totalGb: 96, pinLayers: 43, peakRssGb: 95.51, sPerTok: 24.40, expertHitTrue: 29.89, trunkHit: 40.5, gbRead: 18.11 },
  { totalGb: 192, pinLayers: 90, peakRssGb: 191.83, sPerTok: 21.32, expertHitTrue: 35.53, trunkHit: 84.7, gbRead: 16.65 },
  { totalGb: 224, pinLayers: 90, peakRssGb: 223.82, sPerTok: 19.21, expertHitTrue: 43.75, trunkHit: 84.7, gbRead: 14.53 },
];

// Simulate Kimi K3 RAM footprint, expanded FP32 MLA KV cache pressure, and NVMe streaming budget
export function simulateK3Budget({ ramBudgetGb = 8, ctxTokens = 512, ssdGbps = 5.5 }) {
  const trunkTotalGb = 113.49;
  const expertTokenGb = 25.83; // 92 layers * 16 experts * 17.547 MB
  const kdaStateGb = 0.2323; // 217.06 MB KDA + 15.26 MB ShortConv = ~232.3 MB
  const kvPerTokMb = 2.37; // 24 MLA layers * 96 heads * 256 fp32
  const kvCacheGb = (ctxTokens * kvPerTokMb) / 1024;
  const baseWorkGb = 0.68 + kdaStateGb + kvCacheGb;
  const remainingGb = ramBudgetGb - baseWorkGb;
  const oomTriggered = remainingGb < 0.1;

  // Interpolate LRU hit rate from sim_cache cliff (flat 36.24% below 64 GB, linear ramp 64->192 GB)
  let expertLruHitPct = 36.24;
  if (ramBudgetGb >= 192) expertLruHitPct = 90.0;
  else if (ramBudgetGb > 64) expertLruHitPct = 36.24 + ((ramBudgetGb - 64) / 128) * (90.0 - 36.24);

  const trunkPinnedGb = Math.max(0, Math.min(trunkTotalGb, (ramBudgetGb - 16) * 0.55));
  const trunkStreamGb = Math.max(0, trunkTotalGb - trunkPinnedGb);
  const expertStreamGb = expertTokenGb * (1 - expertLruHitPct / 100);
  const totalStreamGb = trunkStreamGb + expertStreamGb;
  const ioSecPerTok = totalStreamGb / Math.max(0.5, ssdGbps);
  const computeSecPerTok = 14.1; // single-thread NEON floor (~5.74 trunk + 6.36 mxfp4 + 2.02 MLA)
  const overlappedSecPerTok = Math.max(ioSecPerTok, computeSecPerTok) + 0.18 * Math.min(ioSecPerTok, computeSecPerTok);

  return {
    ramBudgetGb,
    ctxTokens,
    ssdGbps,
    kvCacheGb,
    peakRssEstGb: Math.max(8.24, baseWorkGb + trunkPinnedGb + Math.min(20, Math.max(0, remainingGb * 0.45))),
    oomTriggered,
    maxCtxAt8Gb: Math.floor(((8.24 - 0.91) * 1024) / kvPerTokMb),
    expertLruHitPct,
    trunkPinnedGb,
    totalStreamGb,
    ioSecPerTok,
    overlappedSecPerTok,
  };
}

// ================= M2: AlexNot Pure-Symbolic & ODE × Code Any Shape =================
export const ALEXNOT_ARC_EVAL = [
  { group: "AlexNot独解", id: "62593bfd", timeS: 0.81, pass1: true, pass2: true, prog: "for shape in all(transformed_shadow_twins=1): shape.place(...)" },
  { group: "AlexNot独解", id: "269e22fb", timeS: 0.75, pass1: true, pass2: true, prog: "focus() -> pure symbolic crop/recolor" },
  { group: "AlexNot独解", id: "16b78196", timeS: 0.99, pass1: true, pass2: true, prog: "for shape in all(rank_area_GTE=1): shape.fit(); apply_fit()" },
  { group: "AlexNot独解", id: "cbebaa4b", timeS: 1.42, pass1: true, pass2: true, prog: "for shape in all(color_NOT='c4'): ..." },
  { group: "AlexNot独解", id: "e3721c99", timeS: 3.36, pass1: false, pass2: true, prog: "for shape in all(color='c5'): ... (pass@2 命中)" },
  { group: "双边均解", id: "e8686506", timeS: 3.60, pass1: true, pass2: true, prog: "for shape in all(rank_area_NOT=0): ..." },
  { group: "双边均解", id: "71e489b6", timeS: 20.21, pass1: true, pass2: true, prog: "for shape in all(color='c0', under_color='c-1'): ..." },
  { group: "NVARC独解", id: "135a2760", timeS: 34.49, pass1: false, pass2: false, prog: "demos=False (符号 DSL 缺对应抽象)" },
  { group: "NVARC独解", id: "31f7f899", timeS: 6.20, pass1: false, pass2: false, prog: "replace_pixels(...) 过拟合示范失败" },
];

export const ALEXNOT_ABLATIONS = [
  { name: "Control (10 runs mean)", solved400: 70.5, pct: 17.6 },
  { name: "Double Wall-Clock Time", solved400: 74.0, pct: 18.5 },
  { name: "No Edit Cost", solved400: 72.0, pct: 18.0 },
  { name: "Pixels + Length Only", solved400: 68.5, pct: 17.1 },
  { name: "No Demo Islands", solved400: 65.5, pct: 16.4 },
  { name: "Search Best-1 (vs Top-2)", solved400: 61.0, pct: 15.2 },
  { name: "Search Rounds = 1", solved400: 40.5, pct: 10.1 },
  { name: "Random Scoring (No MDL)", solved400: 19.0, pct: 4.8 },
];

export const ALEXNOT_ODE_RUNS = [
  { level: "exponential", timeS: 0.01, programs: 35, rounds: 4, eq: "diff.x += params.a * data.x" },
  { level: "newton", timeS: 0.01, programs: 43, rounds: 4, eq: "diff.x += params.a - params.b * data.x" },
  { level: "logistic", timeS: 0.01, programs: 63, rounds: 5, eq: "diff.x += params.a * data.x - params.b * data.x^2" },
  { level: "spring", timeS: 0.19, programs: 515, rounds: 5, eq: "diff.x += data.y; diff.y -= a*x + b*y" },
  { level: "lotka_volterra", timeS: 0.24, programs: 623, rounds: 6, eq: "dx = a*x - b*x*y; dy = c*x*y - d*y" },
  { level: "sir", timeS: 4.30, programs: 3560, rounds: 7, eq: "dS = -a*S*I; dI = a*S*I - b*I; dR = b*I" },
  { level: "lorenz (混沌)", timeS: 6.44, programs: 5984, rounds: 12, eq: "dx = a*(y-x); dy = b*x - c*x*z - y; dz = x*y - d*z" },
];

// Simulate AlexNot MDL + Dirichlet out-of-model posterior calibration (T=15.5, D=18.0)
export function evalAlexNotPosterior({ candidateErrs = [0, 3, 18], candidateTokens = [12, 19, 8], temp = 15.5, dummyScore = 18.0 }) {
  const scores = candidateErrs.map((err, i) => -(err * 3.0 + candidateTokens[i] * 0.25));
  const allScores = [...scores, -dummyScore];
  const maxS = Math.max(...allScores);
  const exps = allScores.map((s) => Math.exp((s - maxS) / temp));
  const sumExp = exps.reduce((a, b) => a + b, 0);
  const probs = exps.map((e) => e / sumExp);
  return {
    candidateProbs: probs.slice(0, scores.length),
    outOfModelProb: probs[probs.length - 1],
    topConfidence: Math.max(...probs.slice(0, scores.length)),
  };
}

// ================= M3: Muthu324/shiv-cli & HimitsuShell Audit =================
export const SHIV_BUGS = [
  { id: "BUG-1", loc: "proxy.rs:45", title: "reqwest 漏调 .no_proxy()", severity: "CRITICAL", probeResult: "设 HTTP_PROXY=127.0.0.1:7890 时直连本地上游返回 HTTP 502 Bad Gateway" },
  { id: "BUG-2", loc: "compress.rs:106,222", title: "无差别代码篡改 + 击穿 Prompt Cache", severity: "CRITICAL", probeResult: "4 行 [0, 0, 0], 被改写为 ... [repeated 3 more times]；system (ephemeral) 41→39 B 击穿缓存" },
  { id: "BUG-3", loc: "proxy.rs:210-234", title: "SSE Cache Token 覆盖归零 & tool_use 空响应", severity: "HIGH", probeResult: "4200 cache_read + 300 cache_create + 15 被覆盖为 15；input_json_delta 未采集致 response=''" },
  { id: "BUG-4", loc: "log.rs:134,11-26", title: "脱敏漏扫 + 续写已篡改链不验前哈希", severity: "HIGH", probeResult: "明文漏放 github_pat\u005f 与 postgres:// 密码串；第 0 行篡改后仍续写第 1 行延链" },
];

// Simulate Shiv-Cli net billing effect when compression mutates prompt cache prefix!
export function simulateShivCacheEconomics({ cachedPrefixTok = 50000, newTurnTok = 2000, rawSavedTok = 350, turns = 8, compressEnabled = true }) {
  const inputPricePerM = 3.0; // Claude Sonnet 4.6
  const cacheReadPricePerM = 0.3; // 90% discount
  const uncachedCostPerTurn = (cachedPrefixTok + newTurnTok) * (inputPricePerM / 1e6);
  const cachedCostPerTurn = (cachedPrefixTok * (cacheReadPricePerM / 1e6)) + (newTurnTok * (inputPricePerM / 1e6));

  let baselineUsd = 0;
  let shivUsd = 0;
  for (let t = 0; t < turns; t++) {
    baselineUsd += (t === 0 ? uncachedCostPerTurn : cachedCostPerTurn);
    if (!compressEnabled) {
      shivUsd += (t === 0 ? uncachedCostPerTurn : cachedCostPerTurn);
    } else {
      // Because compress_api_payload mutates historical system/messages, prefix misses cache!
      const effectiveTok = Math.max(100, cachedPrefixTok + newTurnTok - rawSavedTok);
      shivUsd += effectiveTok * (inputPricePerM / 1e6);
    }
  }
  return {
    turns,
    compressEnabled,
    baselineUsd,
    shivUsd,
    netDeltaUsd: shivUsd - baselineUsd,
    inflationFactor: shivUsd / Math.max(1e-9, baselineUsd),
  };
}

// ================= M4: Security Twin Bombs, Cactus Metal, & 13:00 Radar =================
export const ZLT_OFFSETS = [
  { platform: "macOS zlt 7.2.5.90525", headerRewriter: "0xE48D8", uncappedCopy: "0xDBF80", svcRequired: "NO (本地触发即可)" },
  { platform: "Windows zlt.dll 7.2.5.51704", headerRewriter: "0x180098CB0", uncappedCopy: "0x180097F00", svcRequired: "YES (需服务器开 SVC)" },
  { platform: "Android libzlt.so 7.2.5.45052", headerRewriter: "0x8ADEC4", uncappedCopy: "0x8B6BE0", svcRequired: "YES (需服务器开 SVC)" },
];

export const CACTUS_METAL_BENCH = [
  { kernel: "cq_int_dot (N=4096, K=4096, M5 Max 40GPU)", medMs: 0.1870, minMs: 0.1723, rawCodeGbps: 22.43, effFp16Gbps: 179.44 },
];

export function evalSecurityState({ spsW = 1, spsH = 1, incomingSeiBytes = 56, kernelFixed = false }) {
  const spsAlloc = 5120;
  const seiAlloc = 2 * spsW * spsH;
  const overflowBytes = Math.max(0, incomingSeiBytes - seiAlloc);
  const vtableHijacked = overflowBytes >= 24;

  // CVE-2026-143532 simulation
  const hijackShortcut = !kernelFixed; // pre-fix v4.11..v7.4-rc3 allows :: V6ONLY=1 -> :: dual-stack shortcut
  return {
    spsAlloc,
    seiAlloc,
    overflowBytes,
    vtableHijacked,
    cveKernelLabel: kernelFixed ? "Linux v7.4-rc4+ (f675070191f2 已修)" : "Linux v4.11..v7.4-rc3 (未修)",
    cveHijacked: hijackShortcut,
    cveOutcome: hijackShortcut ? "SHORTCUT_ACCEPT → 0.0.0.0:8080 遭 uid=1001 劫持" : "EADDRINUSE → 拒绝冲突绑定",
  };
}

export const GEEK_RADAR_1300 = [
  { tag: "Show HN #1 · CSP", title: "Tessera 多联骨牌每日谜题", summary: "基于约束满足 (CSP) 求解器生成每日独解多联骨牌网格，支持实时步进回溯演示。", url: "https://dawnofthe.dad/tessera" },
  { tag: "GH #8 (+1,187 ★)", title: "thesysdev/openui 生成式 UI 标准", summary: "推出流式紧凑语言 OpenUI Lang，官方基准比传统 JSON Schema 输出节省高达 67% Token，直连 Slack/Discord/React。", url: "https://github.com/thesysdev/openui" },
  { tag: "Lobsters #7 · Web", title: "Delaney《致 Web 框架作者公开信》", summary: "实测对比 Remix/Node (9,206 行 / 2.1 GB RAM / 673 MB 镜像) vs Datastar/Go (4,268 行 / 69 MB RAM / 18.8 MB)，驳斥 SPA 内存与包税。", url: "https://open-letter-web-devs.stardustdb.com/" },
  { tag: "GH Rust #3 (+825 ★)", title: "flectar/mail 原生 Rust 邮件客户端", summary: "绕开 WebView 改用 Rust 原生 Blitz HTML/CSS 管线渲染，闲置私有内存仅 19.6–19.8 MiB（比 Thunderbird 159 的 244.1 MiB 省 92%）。", url: "https://github.com/flectar/mail" },
  { tag: "GH Zig #4/#5", title: "TensorFold & Sushi v2.0 端侧引擎", summary: "双 Zig 无 Python/MLX 原生推理引擎：TensorFold 直跑 Metal/CUDA，Sushi v2.0 砍掉 MLX 用 Cooler + STQ 1.75–4 bpw 跑大模型。", url: "https://github.com/ashhart/TensorFold" },
  { tag: "HF #3 (29B) & #2", title: "Sophon-Realtime v2 & GauBlend", summary: "29B Apache-2.0 全双工语音模型 Big Bench Audio 达 97.1 超越 GPT-Realtime-2，250ms 边思考边说话；GauBlend 一步扩散生成 4D 头像。", url: "https://github.com/adventists-ai/sophon-realtime" },
];
