export const M1_NATIVE_DATA = {
  batchplan: {
    version: "0.20.2",
    testSuites: 33,
    testsPassed: 702,
    testsFailed: 0,
    benchRuns: [
      {
        id: "w512",
        label: "512 Worlds (64 seeds×30)",
        worlds: 512,
        gpuUploadMs: 0.7,
        gpuIkS: 0.009,
        gpuIkSeedsPerSec: 3512723,
        gpuPlanS: 0.004,
        gpuPlanPerSec: 121845,
        gpuSolved: 484,
        gpuEndToEndPerSec: 36389.3,
        cpuUploadMs: 0.3,
        cpuIkS: 0.028,
        cpuIkSeedsPerSec: 1163958,
        cpuPlanS: 0.003,
        cpuPlanPerSec: 161161,
        cpuEndToEndPerSec: 15535.0,
        m4ProGpuEndToEnd: 22586.0,
      },
      {
        id: "w2048",
        label: "2,048 Worlds (64 seeds×30)",
        worlds: 2048,
        gpuUploadMs: 1.2,
        gpuIkS: 0.028,
        gpuIkSeedsPerSec: 4629277,
        gpuPlanS: 0.007,
        gpuPlanPerSec: 290912,
        gpuSolved: 1923,
        gpuEndToEndPerSec: 55062.5,
        cpuUploadMs: 0.8,
        cpuIkS: 0.066,
        cpuIkSeedsPerSec: 1971504,
        cpuPlanS: 0.006,
        cpuPlanPerSec: 329591,
        cpuEndToEndPerSec: 26591.0,
        m4ProGpuEndToEnd: 22586.0,
      },
    ],
    latencyCrossover: [
      { id: "two_hands_1", label: "Two-Hand IK · 1 target", gpuMs: 6.096, cpuMs: 0.311, solved: "1/1", winner: "CPU" },
      { id: "two_hands_100", label: "Two-Hand IK · 100 targets", gpuMs: 7.977, cpuMs: 5.249, solved: "93/100", winner: "CPU" },
      { id: "two_hands_1000", label: "Two-Hand IK · 1,000 targets", gpuMs: 16.308, cpuMs: 43.425, solved: "939/1000", winner: "Metal" },
      { id: "ur5e_1000", label: "UR5e Clutter IK · 1,000 targets", gpuMs: 11.76, cpuMs: 46.05, solved: "534/1000", winner: "Metal" },
      { id: "s399_1000", label: "399-Sphere Clutter · 1,000 targets", gpuMs: 65.0, cpuMs: 125.98, solved: "863/1000", winner: "Metal" },
      { id: "plans_ball_256", label: "Plans Past Ball · 256 problems", gpuMs: 72.06, cpuMs: 207.6, solved: "256/256", winner: "Metal" },
    ],
  },
  universalPlugin: {
    uprenderPassed: 53,
    uprenderFailed: 0,
    jsTestsPassed: 143,
    jsTestsFailed: 0,
    totalPassed: 196,
    jsDurationMs: 626.1,
    blockLimitS: 0.25,
    compileLimitS: 5.0,
    mechanism: "Extension/Sources/JSEngine.c:32-78 使用 __asm__ 直连 4 个 JSC/WTF 未公开 C++ 符号强制开启 usePollingTraps=true，绕开 macOS AUv3 沙盒对 Mach 异常看门狗的拦截",
  },
  ecosystem: [
    { name: "zed-industries/gpui", detail: "3,537 ★ · Rust · Apache-2.0", note: "从 Zed 独立拆仓，支持编译至 Wasm 驱动 Delta 浏览器端" },
    { name: "Olo Desktop", detail: "Rust Wayland + 24 原生应用", note: "BeOS 黄色标签与 olo-screen 结构树，120 Hz 预算 8.3 ms/帧" },
    { name: "SwiftCrossUI", detail: "1,808 ★ · SwiftUI 跨平台", note: "AppKit / WinUI 3 / GTK 4 / UIKit / Android 原生控件" },
  ],
};

export function evalBatchplanRun({ batchId = "w2048" } = {}) {
  const row = M1_NATIVE_DATA.batchplan.benchRuns.find((r) => r.id === batchId) || M1_NATIVE_DATA.batchplan.benchRuns[1];
  const gpuVsCpuEndToEnd = Number((row.gpuEndToEndPerSec / row.cpuEndToEndPerSec).toFixed(2));
  const gpuVsCpuIk = Number((row.gpuIkSeedsPerSec / row.cpuIkSeedsPerSec).toFixed(2));
  return { ...row, gpuVsCpuEndToEnd, gpuVsCpuIk };
}

export function evalLatencyPoint({ caseId = "ur5e_1000" } = {}) {
  const row = M1_NATIVE_DATA.batchplan.latencyCrossover.find((r) => r.id === caseId) || M1_NATIVE_DATA.batchplan.latencyCrossover[3];
  const ratio = row.winner === "Metal"
    ? Number((row.cpuMs / row.gpuMs).toFixed(2))
    : Number((row.gpuMs / row.cpuMs).toFixed(2));
  return { ...row, ratio };
}

export const M2_HF_MPS_DATA = {
  opticsLab: {
    arxiv: "2612.13082",
    evalTasks: 200,
    trainTasks: 800,
    doctorLabs: 3,
    doctorLeakage: 0,
    pytestPassed: 117,
    pytestSkipped: 3,
    pytestFailed: 0,
    pytestSeconds: 111.63,
    liveT5_532: {
      budgetHours: 8.0,
      initialCoupling: 0.0187,
      afterL1Coupling: 0.0478,
      powerFractionZ500: 0.9955,
      profilerReadingsMm: [
        { zMm: 50, wMm: 0.9822 },
        { zMm: 250, wMm: 1.2981 },
        { zMm: 500, wMm: 1.6904 },
      ],
      blindGuessNormOutcome: 0.0355,
      blindClaimCalibration: 0.0,
      hoursUsed: 2.7,
    },
    leaderboardTop: [
      { model: "Claude Opus 5.5", allPct: 55.0, hardPct: 51.9, easyPct: 67.5 },
      { model: "Gemini 4 Neon", allPct: 43.5, hardPct: 38.8, easyPct: 62.5 },
      { model: "GPT-6.2 Sol", allPct: 41.5, hardPct: 41.3, easyPct: 42.5 },
      { model: "GLM-5.3 (Open)", allPct: 14.5, hardPct: 10.0, easyPct: 32.5 },
      { model: "Qwen3.8-27B", allPct: 4.5, hardPct: 0.6, easyPct: 20.0 },
    ],
  },
  networkOfTheseus: {
    arxiv: "2512.04198",
    guideCnnAccPct: 95.12,
    naiveMlpAccPct: 31.25,
    schedules: [
      { id: "progressive", label: "Progressive (I_t={1..t})", finalCka: 0.8788, valAccPct: 41.99, vsNaivePp: 10.74 },
      { id: "sequential", label: "Sequential (I_t={t})", finalCka: 0.8685, valAccPct: 49.22, vsNaivePp: 17.97 },
      { id: "joint", label: "Joint (All at once)", finalCka: 0.9092, valAccPct: 44.34, vsNaivePp: 13.09 },
      { id: "independent", label: "Independent (Frozen IO)", finalCka: 0.4648, valAccPct: 27.54, vsNaivePp: -3.71 },
      { id: "untrained_prog", label: "Untrained Guide (Prog)", finalCka: 0.8932, valAccPct: 38.87, vsNaivePp: 7.62 },
    ],
    t512AttnMs: 6.437,
    t512RnnMs: 184.037,
  },
  qScientist: {
    arxiv: "2612.12957",
    shape: "4096×4096 (1% 8×/6× outliers)",
    schemes: [
      { id: "fp16", label: "FP16 Baseline", bits: 16, rotated: false, proxyPrefillE: 0.0, proxyDecodeE: 0.0, decodeMs: 0.04, prefillMs: 0.153 },
      { id: "int8", label: "INT8 W8A16 (g=128)", bits: 8, rotated: false, proxyPrefillE: 0.0043, proxyDecodeE: 0.0044, decodeMs: 0.041, prefillMs: 0.153 },
      { id: "int4", label: "INT4 W4A16 (g=128)", bits: 4, rotated: false, proxyPrefillE: 0.0764, proxyDecodeE: 0.07693, decodeMs: 0.039, prefillMs: 0.153 },
      { id: "had_int4", label: "Had-INT4 W4A16 (g=64)", bits: 4, rotated: true, proxyPrefillE: 0.03019, proxyDecodeE: 0.03084, decodeMs: 0.04, prefillMs: 0.164 },
      { id: "int3", label: "INT3 W3A16 (g=128)", bits: 3, rotated: false, proxyPrefillE: 0.1463, proxyDecodeE: 0.14927, decodeMs: 0.041, prefillMs: 0.16 },
      { id: "had_int3", label: "Had-INT3 W3A16 (g=64)", bits: 3, rotated: true, proxyPrefillE: 0.0703, proxyDecodeE: 0.07071, decodeMs: 0.039, prefillMs: 0.161 },
    ],
    packed4UnfusedMs: 1.167,
    fusedBaselineMs: 0.039,
  },
  changescan: {
    arxiv: "2612.13564",
    defaultDeviceOnM5Max: "cpu",
    explicitMpsDevice: "mps",
    detectedLoc: "loc1",
    whereScore: 2.0143,
    interval: [2, 3],
    whereWhenScore: 4.5814,
    bugs: [
      "changescan/scan.py:117 写死 cuda/cpu 回退，Apple Silicon 默认跌回 CPU",
      "changescan/data.py:26 顶层急切 import PIL.Image 阻断纯张量环境导入",
    ],
  },
};

export function evalNotSchedule({ schedId = "progressive" } = {}) {
  return M2_HF_MPS_DATA.networkOfTheseus.schedules.find((s) => s.id === schedId) || M2_HF_MPS_DATA.networkOfTheseus.schedules[0];
}

export function evalQScientistScheme({ schemeId = "had_int4" } = {}) {
  const s = M2_HF_MPS_DATA.qScientist.schemes.find((x) => x.id === schemeId) || M2_HF_MPS_DATA.qScientist.schemes[3];
  const unfusedPenalty = Number((M2_HF_MPS_DATA.qScientist.packed4UnfusedMs / M2_HF_MPS_DATA.qScientist.fusedBaselineMs).toFixed(1));
  return { ...s, unfusedPenalty };
}

export const M3_AGENT_SEC_DATA = {
  mizan: {
    version: "1.5",
    selftestPassed: true,
    fuzzPassed: 32,
    fuzzFailed: 1,
    endpoints: [
      { id: "health", label: "GET /api/health", rps: 20252.14, p50Ms: 0.93, p95Ms: 3.73, ok: true },
      { id: "knowledge", label: "GET /api/knowledge/search", rps: 11098.87, p50Ms: 0.54, p95Ms: 1.82, ok: true },
      { id: "qr_pair", label: "POST /api/security/qr-pair", rps: 7376.44, p50Ms: 0.91, p95Ms: 3.56, ok: true },
      { id: "state", label: "GET /api/state (15c)", rps: 228.33, p50Ms: 1.4, p95Ms: 515.29, ok: false },
    ],
    bugs: [
      { id: "tsnet_wildcard", label: "server.mjs:177 .ts.net 通配绕过", status: "HTTP 200 (绕过 403)", detail: "isAllowedHostname 写 h.endsWith('.ts.net') 放行任意陌生 Tailnet 域名充当 Host/Origin" },
      { id: "qr_no_totp", label: "qr-totp.mjs:21 默认免 2FA 换 Token", status: "Token Minted = true", detail: "requireTotpLocal 默认 false，短时配对码无需 TOTP 即可直换永久 AC_TOKEN" },
      { id: "rss_win32", label: "qa-stress-fuzz.mjs:95 RSS 仅支持 Win", status: "macOS/Linux = null", detail: "sampleProcessRssKb 硬编码 tasklist 致使非 Windows 宿主内存泄漏采样失明" },
    ],
  },
  contextMode: {
    version: "2.2.11",
    suites: 55,
    passed: 596,
    failed: 0,
    skippedWindows: 3,
    durationMs: 13553.5,
    rawBytes: 142882,
    chunks: 35,
    insertMs: 4.39,
    topSnippetBytes: 774,
    compressionRatio: 184.6,
    queries: [
      { id: "en_cve", label: "英文/编号 (CVE-2026-147577)", hits: 1, accurateSnippet: true, note: "774 B 精准命中，184.6× 压缩" },
      { id: "zh_3", label: "3字中文 (后加密 / trigram)", hits: 1, accurateSnippet: false, note: "FTS5 命中但 snippet.ts:22,147 误判 c>127 为词内字符，截掉中文行返块首" },
      { id: "zh_2", label: "2字中文 (密钥)", hits: 0, accurateSnippet: false, note: "trigram 需 >=3 字符且 porter 吞整句，直接 0 命中" },
      { id: "zh_4", label: "4字中文 (内核死锁)", hits: 1, accurateSnippet: false, note: "触发 trigram 命中但同样遭 snippet.ts 边界过滤丢失定位" },
    ],
  },
  paperTrail: {
    questions: 150,
    docs: 9832,
    pages: 178937,
    bedrockKbStrict: 22.3,
    openaiVecStrict: 24.7,
    structuredMaxStrict: 99.0,
    deepseekFlashStrict: 91.7,
    deepseekCostPerQ: 0.031,
    opusRawS3Strict: 77.3,
    opusRawS3CostPerQ: 0.48,
  },
};

export function evalMizanEndpoint({ epId = "state" } = {}) {
  return M3_AGENT_SEC_DATA.mizan.endpoints.find((e) => e.id === epId) || M3_AGENT_SEC_DATA.mizan.endpoints[3];
}

export function evalContextQuery({ qId = "zh_2" } = {}) {
  return M3_AGENT_SEC_DATA.contextMode.queries.find((q) => q.id === qId) || M3_AGENT_SEC_DATA.contextMode.queries[2];
}

export const M4_SYSTEMS_DATA = {
  clangProbe: {
    appleClang: "21.0.0 (arm64-apple-darwin27.0.0)",
    hasCapability: true,
    hasContextLock: false,
    linuxRequiredClang: 23,
    cStructFalsePositive: true,
    detail: "AppleClang 21 即使使用 ACQUIRE(*l) 仍在 good_increment 误报 mutex 'lock' 未持锁；Linux 7.4 上下文锁必须依赖 Clang 23 __guarded_by(&lock)",
  },
  fortinet: {
    advisory: "FG-IR-26-290",
    cve: "CVE-2026-147577",
    cvss: 9.6,
    cwe: "CWE-287",
    iocFile: "/tmp/a_auth_keys.bak",
    iocIps: ["166.88.100.226", "13.193.195.208", "96.126.191.254", "107.149.105.246"],
    affected: "FortiManager / FortiAnalyzer 8.0.1–8.0.2 & 7.6.8 (fix 8.0.3+ / 7.6.9+)",
  },
  models: [
    {
      id: "vp_vnp",
      label: "VP ≠ VNP 图态和与平衡割",
      headline: "G₂,₂ f = 9.06440427 (err=0.0) · β(Gₙ)=2,3,4 ≥ n/3",
      metricA: "2×2 / 3×3 / 4×4 网格精确平衡割 β = 2 / 3 / 4",
      metricB: "16 组染色 Σ g₂(X,y) 与直接态和完全恒等 (Δ=0.0)",
      note: "Anthropic/OpenAI 新证通过欧几里得张量几何把算术电路下界挂钩平衡割 √β(G)",
    },
    {
      id: "expert_drive",
      label: "The Expert Drive (1T MoE 近闪存)",
      headline: "主机流量 12 GB → 4 MB/tok (3,000×) · 7–12 tok/s",
      metricA: "Kimi K2 仅 3.2% 权重激活 (32B/1T)；裸 7 GB/s SSD 流仅 0.58 tok/s",
      metricB: "32 Die 盘内计算 $700–1,250 / 4–7W 突破 6 tok/s 人类阅读门槛",
      note: "Mac Studio 128 GB 实测 K2.5 为 1.7 tok/s；盘内加乘单元跳过 PCIe 瓶颈",
    },
    {
      id: "karavel",
      label: "Karavel (k8s-1m 单体加速)",
      headline: "5,714.3 pods/s/core · 较原 k8s-1m 高 3,940.9×",
      metricA: "100k 节点下 Karavel 仅耗 2.8 核跑 16,000 pods/s (20s 就绪)",
      metricB: "对比 Stock k8s 156/s (25.5 核) & bchess k8s-1m 14,000/s (9,646 核)",
      note: "省去 apiserver→etcd gRPC 与 watch 反复重序列化，心跳不落盘",
    },
    {
      id: "fortinet_clang",
      label: "Fortinet CVE-2026-147577 & Clang 23",
      headline: "CVSS 9.6 在野认证绕过 · AppleClang 21 缺 context_lock",
      metricA: "FortiManager /tmp/a_auth_keys.bak IOC 与 4 个攻击 IP 已现野",
      metricB: "AppleClang 21 传统 -Wthread-safety 误报 C 结构体锁，缺 Clang 23 特性",
      note: "必须升 FortiManager 8.0.3+/7.6.9+；Linux 内核上下文分析强依赖 Clang 23",
    },
  ],
};

export function evalM4Scenario({ modelId = "vp_vnp" } = {}) {
  return M4_SYSTEMS_DATA.models.find((m) => m.id === modelId) || M4_SYSTEMS_DATA.models[0];
}

export const GEEK_RADAR_1142 = [
  {
    source: "HN #2 · 688p/372c",
    title: "诉讼文件指 Dario Amodei 批准从 LibGen 下载 500 万本书 + Explore",
    detail: "诉讼公开文件披露 LibGen 5M 书籍种子决策引爆热议；同日 Anthropic 推出 Claude Artifacts 应用市场 Explore。",
    url: "https://claude.com/resources/articles/explore-artifacts",
  },
  {
    source: "Show HN · Dec 10 02:25",
    title: "callable-lipsync：2.4M Nano (2.5 MB) 纯浏览器单核 18× 实时唇形驱动",
    detail: "ONNX 8-bit 在单线程 Wasm 下 2.2 ms/帧（6% 单核）驱动 51 个 ARKit 混合形状，完全离线运行。",
    url: "https://research.callable.com.ai/lipsync/",
  },
  {
    source: "HN #15 · Zed Blog",
    title: "GPUI 正式从 Zed 拆出独立仓库 (3,537 ★) & Olo / SwiftCrossUI 原生桌面浪潮",
    detail: "Zed 将 GPU 渲染 UI 引擎 GPUI 迁至 Apache-2.0 独立仓并支援 Wasm 版 Delta；Olo 与 SwiftCrossUI 同登热榜。",
    url: "https://zed.dev/blog/gpui-own-repository",
  },
  {
    source: "Lobsters #8 · MIT CSAIL",
    title: "Rachit Nigam《Systems & Specs: The Bitter Lesson Cometh》",
    detail: "MIT CSAIL 提出系统研究应对 LLM 算力爆发的两条生路：构建更大规模的系统堆栈与全形式化复杂规约。",
    url: "https://people.csail.mit.edu/rachit/post/specs/",
  },
  {
    source: "Lobsters #20 & #17",
    title: "Linux 7.5/7.6 KMS 硬件状态读出 (SRO) & TS 零分配 Transducers",
    detail: "Maxime Ripard 耗时一年拆重全树 DRM reset 消除开机闪屏；Joseph Junker 用 TS 推导零中间对象 CPS 管道。",
    url: "https://www.mripard.dev/2026/12/09/drm-state-readout.html",
  },
  {
    source: "HN #24 & #27",
    title: "Nvidia 财务披露风险警告 × Show HN Canaryfile 后量子 E2EE 传输",
    detail: "Wired 与 TechCrunch 披露黄仁勋风波下 Nvidia 的最新风险提示；Canaryfile 推出浏览器端后量子加密快传。",
    url: "https://canaryfile.com",
  },
];
