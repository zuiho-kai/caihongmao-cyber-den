export const QUANTUM_PQC_DATA = {
  paperId: "arXiv:2612.13694",
  authors: "Khattar, Zalcman, Ekerå, Babbush, Gidney (Dec 8, 2026)",
  toffolisPerWpa: 1.4e6,
  postKeyTimeS: { prior: 292.0, distributed21s: 21.0, slow100x: 2100.0 },
  fleetModes: [
    { id: "prior_1", label: "先验单机 (14 WPAs)", machines: 1, postKeyS: 292.0, network: "Single primed superconducting QPU" },
    { id: "cloned_13", label: "量子纠缠网络 (13 台)", machines: 13, postKeyS: 21.0, network: "Pre-priming entanglement, 1 WPA post-key" },
    { id: "indep_37", label: "经典联网机群 (37 台)", machines: 37, postKeyS: 21.0, network: "Ekerå multi-run lattice post-processing" },
    { id: "slow_100x", label: "慢时钟离子阱/中性原子 (100×)", machines: 37, postKeyS: 2100.0, network: "2,100s post-key latency" },
  ],
  chains: [
    { id: "btc", name: "Bitcoin (BTC)", intervalS: 600.0, poisson: true, paperPrior: "61.4%", paper21s: "96.6%" },
    { id: "ltc", name: "Litecoin (LTC)", intervalS: 150.0, poisson: true, paperPrior: "14.2%", paper21s: "87.0%" },
    { id: "zec", name: "Zcash (ZEC transparent)", intervalS: 75.0, poisson: true, paperPrior: "2.0%", paper21s: "75.7%" },
    { id: "doge", name: "Dogecoin (DOGE)", intervalS: 60.0, poisson: true, paperPrior: "0.8%", paper21s: "70.6%" },
    { id: "eth", name: "Ethereum (ETH 12s slot)", intervalS: 12.0, poisson: false, empPrior: 0.0, emp21s: 9.8, empSlow: 0.0 },
    { id: "drip", name: "Drone DRIP Ed25519 (600s)", intervalS: 600.0, poisson: true, paperPrior: "61.4%", paper21s: "96.6%" },
  ],
  goPqcBench: [
    { id: "x25519", label: "X25519 Keygen+ECDH", us: 387.35, pubB: 32, artB: 32, tag: "256b ECC (Quantum Broken)" },
    { id: "p256", label: "P-256 Keygen+ECDH", us: 177.44, pubB: 65, artB: 65, tag: "Chrome sunset watch (2027-03)" },
    { id: "p384", label: "P-384 Keygen+ECDH (CNSA 2.0)", us: 1520.71, pubB: 97, artB: 97, tag: "3.85× slower than ML-KEM-768" },
    { id: "mlkem768", label: "ML-KEM-768 Encap+Decap", us: 394.82, pubB: 1184, artB: 1088, tag: "Module-LWE (Zig/TLS default)" },
    { id: "mlkem1024", label: "ML-KEM-1024 Encap+Decap", us: 546.24, pubB: 1568, artB: 1568, tag: "CNSA 2.0 Target · 2.78× faster than P-384" },
    { id: "ed25519", label: "Ed25519 Sign+Verify", us: 111.97, pubB: 32, artB: 64, tag: "64B sig vs SLH-DSA 7,856B" },
  ],
  latchmap: {
    clangBuildSuccess: true,
    totalFiles: 95,
    passedFiles: 92,
    failedFiles: 3,
    totalTests: 1466,
    passedTests: 1459,
    failedTests: 7,
    supabaseIncluded: 7,
    supabaseDirectRetireYes: 2,
    supabaseDirectRetireNo: 5,
    pureQoinTps: 988,
    pureQoinP95S: 1.46,
  },
};

export function evalQuantumCrypto({ fleetId = "cloned_13", chainId = "btc" } = {}) {
  const fleet = QUANTUM_PQC_DATA.fleetModes.find((f) => f.id === fleetId) || QUANTUM_PQC_DATA.fleetModes[1];
  const chain = QUANTUM_PQC_DATA.chains.find((c) => c.id === chainId) || QUANTUM_PQC_DATA.chains[0];
  let probPct = 0.0;
  if (chain.poisson) {
    probPct = Number((Math.exp(-fleet.postKeyS / chain.intervalS) * 100.0).toFixed(2));
  } else {
    probPct = fleet.postKeyS === 21.0 ? chain.emp21s : 0.0;
  }
  return {
    fleetId: fleet.id,
    fleetLabel: fleet.label,
    machines: fleet.machines,
    postKeyS: fleet.postKeyS,
    chainId: chain.id,
    chainName: chain.name,
    intervalS: chain.intervalS,
    probPct,
    detail: `${fleet.label} (${fleet.postKeyS}s) 在 ${chain.name} 命中率=${probPct}% | ${fleet.network}`,
  };
}

export function evalPqcLock({ schemeId = "mlkem1024" } = {}) {
  const s = QUANTUM_PQC_DATA.goPqcBench.find((x) => x.id === schemeId) || QUANTUM_PQC_DATA.goPqcBench[4];
  const p384Ratio = Number((1520.71 / s.us).toFixed(2));
  return { ...s, vsP384Speedup: p384Ratio };
}

export const HF_METAL_DATA = {
  f2edit: {
    unitPassed: 5,
    mpsMaxPool3dOk: true,
    mpsActiveFracPct: 14.58,
    mpsAttendMaxErr: 3.874e-7,
    bug: "f2edit/attention.py:24 写死 if q.is_cuda: 走 Flash，MPS 退化进 else 朴素矩阵乘法致使 100% 步变慢",
    longS768: [
      { k: 2, offlineKeys: 23047, winKeys: 16903, offlineMs: 5.52, fullMs: 41.21, edit15Ms: 7.83, speedup15: 0.71 },
      { k: 6, offlineKeys: 53767, winKeys: 16903, offlineMs: 7.88, fullMs: 34.36, edit15Ms: 6.34, speedup15: 1.24 },
      { k: 12, offlineKeys: 99847, winKeys: 16903, offlineMs: 14.58, fullMs: 34.74, edit15Ms: 6.33, speedup15: 2.30 },
      { k: 20, offlineKeys: 161287, winKeys: 16903, offlineMs: 25.16, fullMs: 41.08, edit15Ms: 10.08, speedup15: 2.50 },
    ],
  },
  casePaper: {
    grpoRawNonzeroGradPct: 13.8,
    caseBoundaryNonzeroGradPct: 99.4,
    effectiveGain: 7.2,
    graderDefaultPythonFail: 0.0,
    graderSysExePass: 1.0,
  },
  sampleAndFuseEmpty: true,
  shaderMetalM5Max: {
    device: "Apple M5 Max (40 GPU cores)",
    pixels: 4194304,
    levels: [
      { id: "l0_l6", label: "L0–L6 组合光影管道", ms: 1.166, metric: "3,596.53 MPix/s", errNote: "Matrix + Trig Warp + SmoothMin SDF + Sphere Diffuse" },
      { id: "l7_bit", label: "L7 Bitwise G-Buffer 打包", ms: 1.428, metric: "8-bit 0.00337 vs 5-bit 0.02753", errNote: "5-bit 量化误差放大 8.18×" },
      { id: "l8_deriv", label: "L8 屏幕差分 vs 解析导数", ms: 1.228, metric: "Forward 0.1231 vs Central 0.0406", errNote: "2×2 块单边有限差分比中心差分高 3.03×" },
      { id: "l9_fog", label: "L9 解析高度雾 vs 64 步进", ms: 1.015, metric: "1.015 ms vs 1.087 ms (1.07×)", errNote: "4.19M 像素纯 exp 下 ALU 饱和，mean_diff=6.12e-5" },
    ],
  },
};

export function evalF2EditChunk({ chunkK = 20 } = {}) {
  const row = HF_METAL_DATA.f2edit.longS768.find((r) => r.k === Number(chunkK)) || HF_METAL_DATA.f2edit.longS768[3];
  return {
    ...row,
    speedup100: Number((row.offlineMs / row.fullMs).toFixed(2)),
    kvReductionRatio: Number((row.offlineKeys / row.winKeys).toFixed(2)),
  };
}

export function evalShaderLevel({ levelId = "l9_fog" } = {}) {
  return HF_METAL_DATA.shaderMetalM5Max.levels.find((l) => l.id === levelId) || HF_METAL_DATA.shaderMetalM5Max.levels[3];
}

export const SYS_ENGINES_DATA = {
  goLinux: {
    rootPass: 120,
    rootSkip: 3,
    rootFail: 0,
    rootTimeS: 148.875,
    jitPass: 8,
    jitTimeS: 11.662,
    mutantsAccepted: 244,
    mutantsRefused: 1756,
    benchPairs: [
      { id: "sha256", label: "sha256 (16 MiB hash)", interpMs: 1771.5, jitMs: 340.4, speedup: 5.20, source: "BenchmarkGuest" },
      { id: "sort", label: "sort (30k awk+sort)", interpMs: 33363.6, jitMs: 9814.4, speedup: 3.40, source: "TestGuestJITMatches" },
      { id: "clock", label: "clock (20k /proc/uptime)", interpMs: 2367.0, jitMs: 1380.3, speedup: 1.71, source: "BenchmarkGuest" },
      { id: "loop", label: "loop (100k shell count)", interpMs: 8704.6, jitMs: 5398.5, speedup: 1.61, source: "BenchmarkGuest" },
      { id: "file", label: "file (32 MiB dd+cat)", interpMs: 9.45, jitMs: 9.75, speedup: 0.97, source: "BenchmarkGuest" },
      { id: "awk", label: "awk (100k 动态字串拼接)", interpMs: 10744.9, jitMs: 31758.8, speedup: 0.34, source: "TestGuestJITMatches (反慢 2.96×)" },
    ],
  },
  plasmite: {
    libPass: 242,
    mainPass: 144,
    mainFail: 1,
    ttyBug: "src/main.rs:312 在 PTY 运行必败 (Human vs Json); 经管道 | cat 则 ok",
    modes: [
      { id: "fast_w1", label: "fast · 1 Writer (append)", msgsPerSec: 459849, msPerMsg: 0.0022, note: "449.1 MB/s (payload reused)" },
      { id: "fast_xproc", label: "fast · 1W->1R 跨进程 follow", msgsPerSec: 181818, msPerMsg: 0.0055, note: "p50 6.68ms · p95 8.74ms" },
      { id: "fast_w2", label: "fast · 2 Writers 文件锁竞争", msgsPerSec: 105647, msPerMsg: 0.0095, note: "比单写手降 2.60×" },
      { id: "fast_w4", label: "fast · 4 Writers 文件锁竞争", msgsPerSec: 47602, msPerMsg: 0.0210, note: "多写手文件锁串行化" },
      { id: "fast_w8", label: "fast · 8 Writers 文件锁竞争", msgsPerSec: 21893, msPerMsg: 0.0457, note: "较高峰摔 21.0×" },
      { id: "flush_w1", label: "flush (fsync) · 1 Writer", msgsPerSec: 12682, msPerMsg: 0.0788, note: "较 fast 暴跌 36.3×" },
      { id: "flush_xproc", label: "flush · 1W->1R 跨进程 follow", msgsPerSec: 10050, msPerMsg: 0.0995, note: "p95 延迟飙至 161.27 ms" },
      { id: "flush_w4", label: "flush · 4 Writers 跨进程", msgsPerSec: 2481, msPerMsg: 0.4031, note: "2.42 MB/s" },
    ],
  },
  colibri: { metalOkLines: 546, failures: 0, arch: "-mcpu=native -DCOLI_METAL" },
  nostromoBug: "process.go:29 写死 syscall.SysProcAttr{Pdeathsig} 致 macOS darwin/arm64 直接编译失败",
  rtkBug: { passed: 5098, failed: 1, ignored: 8, detail: "gain.rs:1387 is_terminal() 在 PTY 给标题拼 ANSI 重置码，击碎 gain.rs:2288 字面量断言" },
};

export function evalGoLinuxWorkload({ workloadId = "sha256" } = {}) {
  return SYS_ENGINES_DATA.goLinux.benchPairs.find((w) => w.id === workloadId) || SYS_ENGINES_DATA.goLinux.benchPairs[0];
}

export function evalPlasmiteMode({ modeId = "fast_w1" } = {}) {
  return SYS_ENGINES_DATA.plasmite.modes.find((m) => m.id === modeId) || SYS_ENGINES_DATA.plasmite.modes[0];
}

export const SEC_PROBE_DATA = {
  python314Uuid7: {
    pythonVersion: "3.14.8",
    sameMsPairs: 11,
    allDelta1: true,
    counterBits: 42,
    randomBits: 32,
    searchSpace: 4294967296,
    hoursAt5500Rps: 216.92,
    awsS3BillUsd: 1717.99,
    samples: [
      "01a25d51-789c-7313-b53b-b52257d900f2",
      "01a25d51-789c-7313-b53b-b52392d105f3",
      "01a25d51-789c-7313-b53b-b5243c4b1f7f",
    ],
  },
  backblazePixel: {
    exfilUrlLen: 281,
    rawJsonBytes: 210,
    gzipB64Bytes: 228,
    attributeKey: "ata-file-details-name",
    endpoint: "https://px.ads.linkedin.com/wa/?medium=fetch&fmt=g",
  },
  incidents: [
    {
      id: "py314_uuid7",
      label: "Python 3.14 uuid.uuid7() IDOR",
      severity: "HIGH",
      impact: "42-bit 单调计数器严格 +1，仅余 32 random bits (4.29B)",
      costOrRisk: "S3 5,500 RPS 216.9h 扫光 + 受害者额外承担 $1,717.99 GET 账单",
      detail: "实测 Python 3.14.8 同毫秒 11 对连续 +1 (counter_42: 0c4f53bb522->523->524)。",
    },
    {
      id: "cisco_esa",
      label: "Cisco ESA CVE-2026-131530 (0-day)",
      severity: "CRITICAL",
      impact: "在野利用中！CWE-95 邮件头解析注入 -> 底层 root RCE",
      costOrRisk: "无任何 Workaround；集群共享 SSH 私钥可横向拿全集群 (<3.13.3-118)",
      detail: "cisco-sa-esa-code-inj-8zUTerfW；必须升 Anti-Spam >= 3.13.3-118 并重建集群/换密钥。",
    },
    {
      id: "ms_1326",
      label: "Microsoft 12月 1,326 漏洞 + Exchange 0-day",
      severity: "CRITICAL",
      impact: "105 Critical；CVE-2026-145693 OWA XSS 尚无补丁",
      costOrRisk: "Exchange 2016/2019 永不修复；Azure APIM (9.8) 凭证已遭偷窃需轮换 + iisbleed",
      detail: "临时复用 7 月日历缓解策略但会破坏日历打印与内嵌图；AI 使月均补丁飙至 ~1,269 CVEs。",
    },
    {
      id: "backblaze_pixel",
      label: "Backblaze B2 LinkedIn Pixel 外泄",
      severity: "MEDIUM",
      impact: "登录后 b2_browse_files2.htm 将用户私有文件路径发往广告像素",
      costOrRisk: "gzip + base64url 编码 JSON，含路径字段 ata-file-details-name",
      detail: "继 2021 年误插 Facebook 像素后第二次在同一处登录后页面泄出文件名元数据。",
    },
  ],
};

export function evalSecIncident({ incId = "py314_uuid7" } = {}) {
  return SEC_PROBE_DATA.incidents.find((x) => x.id === incId) || SEC_PROBE_DATA.incidents[0];
}

export const GEEK_RADAR_0900 = [
  {
    source: "HN #8 · UK AISI",
    title: "Kimi K3.1 Pro 在新网络靶场追平 Claude Mythos 5",
    detail: "Doing Life 靶场 3/10 通关（约 $42/次且零拒答）vs Mythos 5 2/10，DL Advanced 1/10；更难的 Zero Energy 仅 GPT-6 / GPT-6.2 Astra 通关；同日 Dario Amodei 诉讼披露 500 万本 LibGen 下载争议。",
    url: "https://www.aisi.gov.uk/blog/kimi-k3-1-pro-performs-comparably-to-claude-mythos-5-on-our-new-cyber-ranges",
  },
  {
    source: "HN #12 / Lobsters #1–#2",
    title: "Neovim 0.13 协程与多光标 × Elm《Proofs for Free》",
    detail: "Nvim 0.13 落地 vim.async 无色结构化并发、CmdAtom 语义多光标 (Q/zq) 与 dir.lua 取代 netrw；Evan Czaplicki 梳理静态类型+ADT+不可变+受管副作用带来的四项免费安全证明。",
    url: "https://neovim.io/news/release-0.13/",
  },
  {
    source: "HN #15 · OpenAI / Google",
    title: "OpenAI 公布单次请求实耗水电 × Google AI Ultra 进编码代理",
    detail: "2026-07 实测单次查询中位仅 0.33 Wh / 数据中心 0.002 mL (+电网 0.91 mL)，均值被 Codex 长任务拉高至 2.9 Wh / ~12 mL；3→7 月单位能耗降 27%。",
    url: "https://openai.com/index/how-much-water-and-electricity-does-ai-use/",
  },
  {
    source: "HN #11 / #18 / #13",
    title: "Zed GPUI 独立开源仓库 (Apache-2.0) × SwiftCrossUI × Olo",
    detail: "Zed 把支撑 Delta（含 WASM 浏览器端）的 GPU 渲染框架 GPUI 拆出独立仓库与 gpui.rs，Nathan Sobo 点出 Opus 4.5 后代理写 Rust 不再卡借用检查；BeOS 风 Olo 桌面与 SwiftCrossUI 同台热议。",
    url: "https://zed.dev/blog/gpui-own-repository",
  },
  {
    source: "HN Newest #1 / #5 / #22",
    title: "安全四重暴击：Cisco ESA 在野 RCE · MS 1,326 漏洞 · HashiCorp 停服",
    detail: "Cisco Secure Email Gateway CVE-2026-131530 无绕过在野 root RCE；HashiCorp 因未授权访问紧急暂停 HCP Terraform 云服务（前有 12 仓库 CI bot 失窃）；Backblaze 再次把文件名送给广告像素。",
    url: "https://sec.cloudapps.cisco.com/security/center/content/CiscoSecurityAdvisory/cisco-sa-esa-code-inj-8zUTerfW",
  },
  {
    source: "GH Trending / Show HN",
    title: "Agent Swarm 基础设施大爆发：Plasmite × Orca × Go-Linux × PureQoin",
    detail: "StablyAI Orca 单日暴涨 +3,020★ 编排多编码代理池，Plasmite mmap 环流单机 459k msg/s，go-linux 把带边界证明 JIT 的真内核装进纯 Go，PureQoin 靠双盲 Go/Python/Rust 实现查出 33 处协议勘误并达 988 TPS。",
    url: "https://github.com/sandover/plasmite",
  },
];
