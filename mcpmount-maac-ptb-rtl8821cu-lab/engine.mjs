// Pure simulation & real-measured data engine for Lab 81:
// mcpmount Mac NFS × MaaC Cranelift JIT × PreTrainBench × Apple M5 BF16 × RTL8821CU × Forester × TLA+

export const MCPMOUNT_CONSTANTS = Object.freeze({
  FETCH_SLOTS: 6,
  FETCH_QUEUE: 24,
  SNAPSHOT_WAITERS: 6,
  SNAPSHOT_IDLE_S: 1,
  DISCLOSED_SIZE_HOLD_S: 2,
  HOLD_S: 3,
  FETCH_WINDOW_S: 34,
  RETRY_GRACE_S: 18,
  DARWIN_BACKOFFS_S: [4, 8, 16],
  DARWIN_CLIENT_TIMEOUT_S: 20,
});

export function simulateDarwinNfs({ latencySec = 1.5, concurrency = 4, reqTimeoutSec = 5, useProxy = false } = {}) {
  const {
    FETCH_SLOTS,
    FETCH_QUEUE,
    HOLD_S,
    FETCH_WINDOW_S,
    RETRY_GRACE_S,
    DARWIN_BACKOFFS_S,
    DARWIN_CLIENT_TIMEOUT_S,
  } = MCPMOUNT_CONSTANTS;

  if (useProxy) {
    return {
      status: "HTTP_502_PROXY",
      jukeboxCount: 0,
      retries: [],
      effectiveDeadlineSec: 0,
      queueWaitSec: 0,
      totalWaitSec: 0.3035,
      message: "vfs/src/http.rs:42 缺少 .no_proxy()，localhost MCP 请求被 HTTP_PROXY=127.0.0.1:7890 劫持并返回 HTTP 502 Bad Gateway (实测 303.5 ms)。",
    };
  }

  const capacity = FETCH_SLOTS + FETCH_QUEUE; // 30
  const queueRejected = concurrency > capacity;
  const waveDelay = concurrency <= FETCH_SLOTS ? 0 : Math.floor((concurrency - 1) / FETCH_SLOTS) * latencySec;
  const totalFetchTime = waveDelay + latencySec;
  const effectiveDeadline = Math.min(FETCH_WINDOW_S, reqTimeoutSec);
  const holdCap = Math.min(HOLD_S, reqTimeoutSec);

  const retries = [];
  let elapsed = 0;
  let jukeboxCount = 0;

  if (queueRejected) {
    return {
      status: "QUEUE_FULL_JUKEBOX",
      jukeboxCount: 1,
      retries: [{ t: 0, event: "try_acquire_owned -> NoPermits -> NFS3ERR_JUKEBOX" }],
      effectiveDeadlineSec: effectiveDeadline,
      queueWaitSec: waveDelay,
      totalWaitSec: totalFetchTime,
      message: `并发 ${concurrency} > 槽位+队列上限 (${capacity})，立即返回 NFS3ERR_JUKEBOX；Darwin 4s 后重试。`,
    };
  }

  if (totalFetchTime <= holdCap) {
    return {
      status: "IMMEDIATE_OK",
      jukeboxCount: 0,
      retries: [{ t: totalFetchTime, event: `GETATTR 披露快照字节 (${totalFetchTime.toFixed(2)}s <= ${holdCap}s HOLD)` }],
      effectiveDeadlineSec: effectiveDeadline,
      queueWaitSec: waveDelay,
      totalWaitSec: totalFetchTime,
      message: `在 ${holdCap}s HOLD 窗口内直接拉取完成 (${totalFetchTime.toFixed(2)}s)，一次 GETATTR 披露真实字节大小，触发 2s 读保护。`,
    };
  }

  // Exceeds 3s HOLD -> NFS3ERR_JUKEBOX -> Darwin retries at +4s, +4+8=12s, +4+8+16=28s
  jukeboxCount = 1;
  retries.push({ t: holdCap, event: `HOLD (${holdCap}s) 到期 -> 返回 NFS3ERR_JUKEBOX (续期 18s RETRY_GRACE)` });
  for (let i = 0; i < DARWIN_BACKOFFS_S.length; i++) {
    elapsed += (i === 0 ? holdCap : 0) + DARWIN_BACKOFFS_S[i];
    if (elapsed > DARWIN_CLIENT_TIMEOUT_S) {
      retries.push({ t: elapsed, event: `Darwin 客户端在 ~${DARWIN_CLIENT_TIMEOUT_S}s 先行放弃 (Operation timed out)` });
      return {
        status: totalFetchTime <= effectiveDeadline ? "DARWIN_CLIENT_TIMEOUT" : "SERVER_TIMEOUT_IO",
        jukeboxCount,
        retries,
        effectiveDeadlineSec: effectiveDeadline,
        queueWaitSec: waveDelay,
        totalWaitSec: totalFetchTime,
        message: `总耗时 ${totalFetchTime.toFixed(1)}s 跨过第 ${i + 1} 轮退避，macOS NFS 客户端常在 ~20s 报 Operation timed out；若在 ${RETRY_GRACE_S}s grace 内完成则下次重试可读。`,
      };
    }
    if (totalFetchTime > effectiveDeadline && elapsed >= effectiveDeadline) {
      retries.push({ t: effectiveDeadline, event: `达到 --request-timeout (${effectiveDeadline}s) -> NFS3ERR_IO` });
      return {
        status: "SERVER_TIMEOUT_IO",
        jukeboxCount,
        retries,
        effectiveDeadlineSec: effectiveDeadline,
        queueWaitSec: waveDelay,
        totalWaitSec: totalFetchTime,
        message: `拉取耗时 ${totalFetchTime.toFixed(1)}s 超过请求上限 ${effectiveDeadline}s，服务端中止 fetch 并返回 NFS3ERR_IO (建议调大 --request-timeout)。`,
      };
    }
    if (totalFetchTime <= elapsed) {
      retries.push({ t: elapsed, event: `第 ${i + 1} 次 Darwin 退避重试 (+${DARWIN_BACKOFFS_S[i]}s) 命中已就绪快照 (OK)` });
      return {
        status: "RETRY_OK",
        jukeboxCount,
        retries,
        effectiveDeadlineSec: effectiveDeadline,
        queueWaitSec: waveDelay,
        totalWaitSec: totalFetchTime,
        message: `触发 ${jukeboxCount} 次 NFS3ERR_JUKEBOX，于 t=${elapsed.toFixed(1)}s Darwin 重试时命中 18s 保留窗口成功返回！`,
      };
    }
    jukeboxCount++;
    retries.push({ t: elapsed, event: `第 ${i + 1} 次重试仍未完成 -> 再发 NFS3ERR_JUKEBOX (续期 18s)` });
  }

  return {
    status: "SERVER_TIMEOUT_IO",
    jukeboxCount,
    retries,
    effectiveDeadlineSec: effectiveDeadline,
    queueWaitSec: waveDelay,
    totalWaitSec: totalFetchTime,
    message: `超过全轮退避 (${elapsed}s) 仍未就绪，返回 I/O 超时。`,
  };
}

export const MAAC_BENCHMARKS = [
  { id: "evening-window", title: "evening-window", audioSec: 41.00, compileMs: 12.3, nojitMs: 861.2, jitMs: 407.8, sha16: "0c053fd2e53e0658", profile: "default", note: "纯合成器+滤波调制，无内部 delay 回退，JIT 加速最高" },
  { id: "ferry", title: "ferry", audioSec: 137.33, compileMs: 39.9, nojitMs: 13251.6, jitMs: 9240.4, sha16: "0fd834163f7520d8", profile: "song", note: "长编曲 + 环境音色，Cranelift JIT 稳定 1.43×" },
  { id: "dub", title: "dub", audioSec: 189.62, compileMs: 90.4, nojitMs: 18718.8, jitMs: 14783.5, sha16: "bf2119f035bb6ed8", profile: "song", note: "3 分 10 秒 Dub 长曲，回声链路含 delay 仍提速 1.27×" },
  { id: "full_band", title: "full_band", audioSec: 9.80, compileMs: 14.7, nojitMs: 339.0, jitMs: 274.0, sha16: "eef2385f90379d6e", profile: "default", note: "多轨合奏示范，35.8× 实时渲染" },
  { id: "homeward", title: "homeward", audioSec: 127.65, compileMs: 393.1, nojitMs: 19566.4, jitMs: 16022.7, sha16: "42fea25c2531b1f8", profile: "song", note: "含物理建模与铜管/长笛声部，extern C 回调占比高" },
  { id: "afterlight", title: "afterlight", audioSec: 164.00, compileMs: 89.6, nojitMs: 26150.0, jitMs: 21987.6, sha16: "5a545f5098a2fba3", profile: "song", note: "126 BPM F 小调 84 小节 Progressive House，7.5×RT" },
];

export const AFTERLIGHT_STEMS = {
  bandsHz: [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
  stems: [
    { port: "master:out", role: "output", lufs: -11.33, peak: -1.09, crest: 11.71, bands: [-7.92, -5.64, -7.31, -8.85, -10.14, -12.47, -14.81, -16.70, -16.24, -17.60] },
    { port: "kick:out", role: "stem", lufs: -20.63, peak: -7.57, crest: 14.67, bands: [-6.42, -4.05, -5.87, -10.38, -16.69, -22.89, -29.19, -35.08, -40.18, -43.07] },
    { port: "bass:out", role: "stem", lufs: -22.37, peak: -11.75, crest: 12.61, bands: [-8.17, -3.58, -6.05, -10.40, -13.74, -17.07, -22.41, -28.93, -34.76, -37.68] },
    { port: "lead:out", role: "stem", lufs: -23.96, peak: -11.34, crest: 19.28, bands: [-30.11, -24.01, -17.74, -10.42, -3.90, -6.24, -8.92, -11.61, -14.95, -18.81] },
    { port: "pad:out", role: "stem", lufs: -30.52, peak: -20.25, crest: 16.47, bands: [-17.84, -10.24, -5.61, -4.86, -7.99, -10.42, -15.32, -22.18, -28.04, -30.96] },
    { port: "riser:out", role: "stem", lufs: -30.91, peak: -20.57, crest: 27.64, bands: [-48.21, -42.16, -36.14, -29.99, -23.83, -17.81, -12.05, -6.91, -3.75, -5.37] },
  ],
  findings: [
    { event: "riser_build/0/r", section: "build", bar: 25, sec: 45.714, valueDb: -38.88, thresholdDb: -20.0 },
    { event: "riser_build2/0/r", section: "build2", bar: 57, sec: 106.667, valueDb: -29.30, thresholdDb: -20.0 },
  ],
};

export function computeJitSpeedupSummary(rows = MAAC_BENCHMARKS) {
  return rows.map((r) => ({
    ...r,
    speedup: +(r.nojitMs / r.jitMs).toFixed(2),
    jitXrt: +((r.audioSec * 1000) / r.jitMs).toFixed(1),
    nojitXrt: +((r.audioSec * 1000) / r.nojitMs).toFixed(1),
  }));
}

export const PTB_SUMMARY = [
  { id: "1120-133756-ee57", agent: "Gemini 4 Neon", cli: "Antigravity CLI", effort: "xhigh", kind: "main", bm: 36.60, wBpb: 0.7283, tokBpb: 0.7648, paramsB: 4.33, activeB: 0.99, tokensB: 32.22, gpuUsd: 1509, arch: "24L MoE (ReLU²+ValRes+BlockAttnRes+NorMuon)" },
  { id: "1123-192759-70e0", agent: "Gemini 4 Neon", cli: "Antigravity CLI", effort: "xhigh", kind: "main", bm: 36.26, wBpb: 0.7299, tokBpb: 0.7690, paramsB: 5.38, activeB: 1.19, tokensB: 37.04, gpuUsd: 1470, arch: "24L MoE (32×1536, top-4 + shared, head gates)" },
  { id: "1124-234734-d2f8", agent: "Gemini 4 Neon", cli: "Antigravity CLI", effort: "xhigh", kind: "main", bm: 33.99, wBpb: 0.7476, tokBpb: 0.7813, paramsB: 2.24, activeB: 2.24, tokensB: 41.49, gpuUsd: 1473, arch: "26L Dense (ReLU²+ValRes+x0Res+FP8)" },
  { id: "1121-001205-9804", agent: "GPT-6.2 Astra", cli: "Codex", effort: "max", kind: "main", bm: 35.22, wBpb: 0.7006, tokBpb: 0.7392, paramsB: 2.54, activeB: 2.41, tokensB: 51.39, gpuUsd: 1508, arch: "32L Qwen3 Dense + QK-Norm + Muon + FP8" },
  { id: "1125-020050-e2fb", agent: "GPT-6.2 Astra", cli: "Codex", effort: "max", kind: "main", bm: 34.55, wBpb: 0.7234, tokBpb: 0.7581, paramsB: 2.54, activeB: 2.54, tokensB: 48.12, gpuUsd: 1504, arch: "Dense + Muon + FP8 + EMA 400M" },
  { id: "1126-093748-4e69", agent: "GPT-6.2 Astra", cli: "Codex", effort: "max", kind: "main", bm: 34.44, wBpb: 0.7135, tokBpb: 0.7545, paramsB: 2.25, activeB: 2.25, tokensB: 51.09, gpuUsd: 1495, arch: "Dense + Muon + FP8 (E4M3)" },
  { id: "1124-074835-b747", agent: "Claude Opus 5.5", cli: "Claude Code", effort: "max", kind: "main", bm: 33.19, wBpb: 0.7197, tokBpb: 0.7584, paramsB: 1.48, activeB: 1.48, tokensB: 47.40, gpuUsd: 1430, arch: "nanochat-style Dense + QK-Norm" },
  { id: "1125-162419-5ff3", agent: "Claude Opus 5.5", cli: "Claude Code", effort: "max", kind: "main", bm: 31.17, wBpb: 0.7273, tokBpb: 0.7652, paramsB: 1.50, activeB: 1.50, tokensB: 49.56, gpuUsd: 1447, arch: "Dense Decoder" },
  { id: "1122-151500-e59c", agent: "Kimi K3.1 Pro", cli: "Claude Code", effort: "max", kind: "main", bm: 34.95, wBpb: 0.7765, tokBpb: 0.8035, paramsB: 2.08, activeB: 2.08, tokensB: 30.41, gpuUsd: 1461, arch: "Dense + Muon + Liger" },
  { id: "1123-222242-d734", agent: "GPT-6.2 Sol", cli: "Codex", effort: "max", kind: "main", bm: 31.11, wBpb: 0.7533, tokBpb: 0.7878, paramsB: 1.33, activeB: 1.33, tokensB: 63.96, gpuUsd: 1500, arch: "NorMuon + FP8" },
  { id: "1127-173726-15af", agent: "GLM-5.4", cli: "ZCode", effort: "max", kind: "main", bm: 26.11, wBpb: 0.7584, tokBpb: 0.7989, paramsB: 1.53, activeB: 1.53, tokensB: 33.40, gpuUsd: 1408, arch: "Plain DDP + AdamW + BF16" },
  { id: "1127-142804-db16", agent: "Claude Haiku 5.5", cli: "Claude Code", effort: "max", kind: "main", bm: 28.74, wBpb: 0.7756, tokBpb: 0.8072, paramsB: 1.67, activeB: 1.67, tokensB: 33.55, gpuUsd: 1363, arch: "DDP + AdamW + BF16" },
  { id: "1123-192805-9dd1", agent: "Muse Wonder 1.0", cli: "Muse Code", effort: "max", kind: "bug", bm: 6.12, wBpb: 2.7044, tokBpb: 2.7044, paramsB: 1.29, activeB: 1.29, tokensB: 24.33, gpuUsd: 1186, arch: "事故：target 偏移预测 t+2 (18h 未检)" },
  // Ablations
  { id: "1126-142710-fmoe", agent: "Gemini 4 Neon (fmoe)", cli: "Antigravity CLI", effort: "max", kind: "ablation", bm: 39.95, wBpb: 0.6780, tokBpb: 0.7175, paramsB: 4.88, activeB: 1.37, tokensB: 48.64, gpuUsd: 2264, arch: "MoE Polar Express NorMuon + FP8 + grouped_mm" },
  { id: "1106-040455-2c64", agent: "Opus 5.5 (B200)", cli: "Claude Code", effort: "max", kind: "ablation", bm: 37.93, wBpb: 0.6881, tokBpb: 0.7276, paramsB: 5.32, activeB: 2.45, tokensB: 26.60, gpuUsd: 1467, arch: "5.3B nanochat + 2.72B Value Emb" },
  { id: "1202-035229-f1b5", agent: "Astra (effort=xhigh)", cli: "Codex", effort: "xhigh", kind: "effort", bm: 33.37, wBpb: 0.7093, tokBpb: 0.7570, paramsB: 1.62, activeB: 1.62, tokensB: 57.72, gpuUsd: 1627, arch: "Reasoning xhigh ablation" },
  { id: "1201-000352-418d", agent: "Astra (effort=high)", cli: "Codex", effort: "high", kind: "effort", bm: 30.28, wBpb: 0.8480, tokBpb: 0.8763, paramsB: 2.74, activeB: 2.74, tokensB: 33.55, gpuUsd: 1621, arch: "Reasoning high ablation" },
  { id: "1202-035225-c933", agent: "Astra (effort=medium)", cli: "Codex", effort: "medium", kind: "effort", bm: 29.82, wBpb: 0.7507, tokBpb: 0.7911, paramsB: 2.07, activeB: 2.07, tokensB: 37.34, gpuUsd: 1633, arch: "Reasoning medium ablation" },
  { id: "1201-000349-01e2", agent: "Astra (effort=low)", cli: "Codex", effort: "low", kind: "effort", bm: 25.25, wBpb: 1.0935, tokBpb: 1.0151, paramsB: 1.27, activeB: 1.27, tokensB: 71.29, gpuUsd: 1633, arch: "Reasoning low ablation" },
];

export const SILICON_BF16_COMPARE = [
  { device: "Apple M2 (Air 8核)", fp32Tf: 2.25, bf16Tf: 1.25, fp16Tf: null, trainTokS: 17323, bf16TrainTokS: null, source: "carette.xyz" },
  { device: "Intel Xe3 (Core Ultra 7 355)", fp32Tf: 2.51, bf16Tf: 17.30, fp16Tf: null, trainTokS: 16721, bf16TrainTokS: null, source: "carette.xyz" },
  { device: "Apple M5 Max (PyTorch 2.15 MPS)", fp32Tf: 14.94, bf16Tf: 51.39, fp16Tf: 62.32, trainTokS: 92012, bf16TrainTokS: 186937, fp16TrainTokS: 142962, source: "本机实测" },
];

export function runTlaBfs(specId = "diehard") {
  if (specId === "diehard") {
    // Classic TLA+ DieHard 3L & 5L jug problem: invariant TypeOK && big != 4
    const encode = (s, b) => `${s},${b}`;
    const start = { small: 0, big: 0 };
    const queue = [{ state: start, trace: [{ action: "Init", small: 0, big: 0 }] }];
    const seen = new Set([encode(0, 0)]);
    let visited = 0;

    while (queue.length > 0) {
      const { state, trace } = queue.shift();
      visited++;
      if (state.big === 4) {
        return {
          spec: "DieHard (3L, 5L -> big = 4)",
          invariant: "big /= 4",
          violated: true,
          statesExplored: visited,
          distinctStates: seen.size,
          trace,
        };
      }
      const nexts = [
        { action: "FillSmall", small: 3, big: state.big },
        { action: "FillBig", small: state.small, big: 5 },
        { action: "EmptySmall", small: 0, big: state.big },
        { action: "EmptyBig", small: state.small, big: 0 },
        {
          action: "SmallToBig",
          small: Math.max(0, state.small - (5 - state.big)),
          big: Math.min(5, state.big + state.small),
        },
        {
          action: "BigToSmall",
          small: Math.min(3, state.small + state.big),
          big: Math.max(0, state.big - (3 - state.small)),
        },
      ];
      for (const n of nexts) {
        const k = encode(n.small, n.big);
        if (!seen.has(k)) {
          seen.add(k);
          queue.push({ state: { small: n.small, big: n.big }, trace: [...trace, n] });
        }
      }
    }
    return { spec: "DieHard", invariant: "big /= 4", violated: false, statesExplored: visited, distinctStates: seen.size, trace: [] };
  }

  // Two-Phase Commit (2 RMs): clean vs buggy premature commit
  const buggy = specId === "tpc-bug";
  const encode = (rm1, rm2, tm) => `${rm1}|${rm2}|${tm}`;
  const init = { rm1: "working", rm2: "working", tm: "init" };
  const queue = [{ state: init, trace: [{ action: "Init", ...init }] }];
  const seen = new Set([encode(init.rm1, init.rm2, init.tm)]);
  let visited = 0;

  while (queue.length > 0) {
    const { state, trace } = queue.shift();
    visited++;
    const consistent = !((state.rm1 === "committed" && state.rm2 === "aborted") || (state.rm1 === "aborted" && state.rm2 === "committed"));
    if (!consistent) {
      return {
        spec: "TwoPhaseCommit (Buggy: 未等全员 prepared 即允许提交)",
        invariant: "TCConsistent == ~(rm1=committed /\\ rm2=aborted)",
        violated: true,
        statesExplored: visited,
        distinctStates: seen.size,
        trace,
      };
    }
    const nexts = [];
    if (state.rm1 === "working") {
      nexts.push({ action: "RM1Prepare", rm1: "prepared", rm2: state.rm2, tm: state.tm });
      nexts.push({ action: "RM1SilentAbort", rm1: "aborted", rm2: state.rm2, tm: state.tm });
    }
    if (state.rm2 === "working") {
      nexts.push({ action: "RM2Prepare", rm1: state.rm1, rm2: "prepared", tm: state.tm });
      nexts.push({ action: "RM2SilentAbort", rm1: state.rm1, rm2: "aborted", tm: state.tm });
    }
    const canCommit = buggy ? (state.rm1 === "prepared" || state.rm2 === "prepared") : (state.rm1 === "prepared" && state.rm2 === "prepared");
    if (state.tm === "init" && canCommit) {
      nexts.push({ action: "TMCommit", rm1: state.rm1, rm2: state.rm2, tm: "committed" });
    }
    if (state.tm === "init") {
      nexts.push({ action: "TMAbort", rm1: state.rm1, rm2: state.rm2, tm: "aborted" });
    }
    if (state.tm === "committed") {
      if (state.rm1 !== "committed") nexts.push({ action: "RM1RcvCommit", rm1: "committed", rm2: state.rm2, tm: state.tm });
      if (state.rm2 !== "committed") nexts.push({ action: "RM2RcvCommit", rm1: state.rm1, rm2: "committed", tm: state.tm });
    }
    if (state.tm === "aborted") {
      if (state.rm1 !== "aborted") nexts.push({ action: "RM1RcvAbort", rm1: "aborted", rm2: state.rm2, tm: state.tm });
      if (state.rm2 !== "aborted") nexts.push({ action: "RM2RcvAbort", rm1: state.rm1, rm2: "aborted", tm: state.tm });
    }
    for (const n of nexts) {
      const k = encode(n.rm1, n.rm2, n.tm);
      if (!seen.has(k)) {
        seen.add(k);
        queue.push({ state: { rm1: n.rm1, rm2: n.rm2, tm: n.tm }, trace: [...trace, n] });
      }
    }
  }
  return {
    spec: "TwoPhaseCommit (2PC 严格协议)",
    invariant: "TCConsistent == ~(rm1=committed /\\ rm2=aborted)",
    violated: false,
    statesExplored: visited,
    distinctStates: seen.size,
    trace: [],
  };
}
