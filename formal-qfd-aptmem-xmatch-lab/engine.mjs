// Lab 96 Verified Simulation Engine & M5 Max Empirical Telemetry
// All benchmarks, unit tests & audits run directly on Apple M5 Max (18 CPU / 40 GPU, macOS 27.0, PyTorch 2.15.0 MPS, Rust 1.97.1, Node v24.21.0) on 2026-12-09.

export const FORMAL_BENCH = {
  version: "2.16.0",
  totalCargoPassed: 761,
  crates: [
    { name: "formal-cli", tests: 80, pass: 80, detail: "check/approve/budget CLI 与 JSON 输出全过" },
    { name: "formal-core", tests: 228, pass: 228, detail: "缓存键、Hint 语料与 Spec 解析全绿" },
    { name: "formal-lean", tests: 248, pass: 248, detail: "10/10 Seatbelt 真运行 (缺 lean 跳过 audit)" },
    { name: "formal-server", tests: 29, pass: 29, detail: "HTTP 127.0.0.1:1337 协议一致性全过" },
    { name: "formal-service", tests: 176, pass: 176, detail: "双 Lean 复核会话、配额与重跑检查全绿" },
  ],
  checks: [
    {
      layer: "macOS Seatbelt (sandbox-exec)",
      verified: "10/10 真机过验 (rc=0)",
      detail: "封锁 ~/ 读取与 /System/Volumes/Data firmlink 旁路、断网并隐去宿主机套接字与进程",
      badge: "SANDBOX",
    },
    {
      layer: "公理与作弊审计 (FormalAudit)",
      verified: "禁 sorry / native_decide / axiom",
      detail: "仅放行 propext / Classical.choice / Quot.sound，且第二 Lean 进程不运行任何证明代码",
      badge: "AUDIT",
    },
    {
      layer: "floor-modulo Spec↔Code 对比",
      verified: "Python % vs Int.fmod",
      detail: "Ring.wrap (7, -3): Python/Int.fmod 得 -2，而 Lean Int.% 得 +1，compare 接口当场拦截假模型",
      badge: "DIFF",
    },
    {
      layer: "OpenWorker macOS Sandbox 对照",
      verified: "Seatbelt + 本地 Allowlist 代理",
      detail: "秘密变量不出沙盒、网络仅通 localhost 白名单端口，未启用前发卡确认",
      badge: "COMPARE",
    },
    {
      layer: "Lean-Proofs-To-Math (2612.13303)",
      verified: "6/6 无赖库套件 PASS (51+ 测试)",
      detail: "test_q(3)/v(25)/w(5)/x(9)/y/z(9) 全绿；test_a..u 需本地 RH Lean 仓与存储路径",
      badge: "PAPER",
    },
  ],
};

export function evalFormalSpecCompare({ index = 7, size = -3, useFmod = false } = {}) {
  const b = Math.trunc(size) || 1;
  const a = Math.trunc(index);
  // Python / floored modulo: result has sign of divisor b
  const pyMod = a - Math.floor(a / b) * b;
  // Lean Int.emod / Euclidean %: always in [0, |b|) when b != 0
  const absB = Math.abs(b);
  const leanPct = ((a % absB) + absB) % absB;
  const specVal = useFmod ? pyMod : leanPct;
  return {
    input: [a, b],
    codeVal: pyMod,
    specVal,
    matched: specVal === pyMod,
    verdict: specVal === pyMod
      ? `MATCHED (${useFmod ? "Int.fmod" : "Int.%"} == ${pyMod})`
      : `DIFFERED (spec=${specVal} vs code=${pyMod} -> 模型与 Python % 语义不符)`,
  };
}

export const QFD_APTMEM_DATA = {
  qfd: {
    d: 2048,
    vocab: 32000,
    qHeadParams: 4194304,
    baseMpsMs: 0.428,
    qfdFullVocabMpsMs: 1.612,
    fullVocabOverheadPct: 276.45,
    coupledExactMps: true,
    survivorRowsChecked: 141,
    thm44BoundPct: 87.04,
    pytestSummary: "qfd 112 PASS / 1 FAIL (缺 pyarrow) / 2 SKIP · value-steer 90 PASS / 6 FAIL (需 CUDA)",
    lenSweep: [
      { len: 16, basePct: 75.64, qfdPct: 97.13, retainedPct: 95.99 },
      { len: 64, basePct: 75.34, qfdPct: 97.21, retainedPct: 96.56 },
      { len: 256, basePct: 74.97, qfdPct: 96.99, retainedPct: 95.54 },
    ],
  },
  aptmem: {
    pytestSummary: "17 PASS / 24 SKIP (SM100 CUDA 测试跳过)",
    chunks: 12,
    totalFrames: 96,
    cpuAvgMs: 1.764,
    mpsAvgMs: 71.515,
    maxDiff: 9.537e-7,
    oldTokensKept: 69,
    expiredTokens: 90,
    compactMpsErr: "ModuleNotFoundError: No module named 'triton'",
  },
};

export function evalQfdTheorem44({ pBase = 0.72, thresholdC = 0.25 } = {}) {
  const p = Math.max(0.15, Math.min(0.95, Number(pBase)));
  const c = Math.max(0.05, Math.min(0.85, Number(thresholdC)));
  // Exact Theorem 4.4 bound: 1 - (c / (1 - c)) * ((1 - p) / p)
  const rawBound = 1.0 - (c / (1.0 - c)) * ((1.0 - p) / p);
  const clampedBoundPct = Number((Math.max(0, rawBound) * 100).toFixed(2));
  const theoreticalDegenerate = c >= p;
  return {
    pBase: p,
    thresholdC: c,
    rawBoundPct: Number((rawBound * 100).toFixed(2)),
    clampedBoundPct,
    nonTrivial: rawBound > 0,
    status: theoreticalDegenerate
      ? "门槛 c >= p，Ville 不等式退化为 0（会伤及大量原本成功路径）"
      : `长度无关下界 = ${clampedBoundPct}% (L=16..256 不随长度衰减)`,
  };
}

export const XMATCH_AUDIT = {
  d4096: {
    tokens: 250000,
    keptTokens: 37559,
    dim: 4096,
    sigStdTheory: 0.015625,
    sigStdMeasured: 0.01558,
    readmeTol: 0.10,
    passRateAtReadmeTolPct: 99.9992,
    mpsDense250kMs: 4.053,
    mpsPruned37kMs: 0.787,
    mpsOracleSpeedupX: 5.15,
    scenarios: [
      { id: "readme_tol010", label: "README 原配 (tol=0.10, exact copy)", passPct: 100.0, recallPct: 100.0, verdict: "PASS_ALL (±6.4σ 无效剪枝!)" },
      { id: "cos80_tol010", label: "真实查询 cos=0.80 (tol=0.10)", passPct: 100.0, recallPct: 100.0, verdict: "STILL_100% (门闸形同虚设)" },
      { id: "cos80_tol001", label: "收紧门闸 (tol=0.01, cos=0.80)", passPct: 11.71, recallPct: 45.0, verdict: "NO_FALLBACK_COLLAPSE (Triton 跌至 45%)" },
      { id: "d384_rot", label: "D=384 旋转注意力查询 Q=Wq·K", passPct: 54.61, recallPct: 0.0, verdict: "ROTATION_BLIND (投影基错位跌至 0%)" },
      { id: "d384_cos85_tight", label: "D=384 cos=0.85 + tol=0.01", passPct: 2.77, recallPct: 13.5, verdict: "RECALL_DROP (仅剩 13.5%)" },
    ],
  },
  oxwallet: {
    roundTripOk: true,
    wrongPinRejected: true,
    pbdkf2SmsIters: 25000,
    singleCorePinsPerSec: 585.9,
    full10kSingleCoreSec: 17.07,
    full10k18CoreSec: 1.22,
    findings: [
      { file: "smsTransfer.ts:231-234", severity: "HIGH", desc: "读 Telegram.WebApp.initDataUnsafe.start_param (claim_...) 会经 Telegram 服务器传输，打破 #fragment 纯本地承诺" },
      { file: "smsTransfer.ts:125,397", severity: "WARN", desc: "PBKDF2 仅 25k 轮无高熵校验，M5 Max 单核 17.07s / 18 核 1.22s 爆破 4 位 PIN；localStorage 明存 secretPayload" },
      { file: "vault.ts:401", severity: "INFO", desc: "HTTP 降级路径 expected !== meta.mac 使用非常量时间字符串比较 (smsTransfer 已用 XOR 循环)" },
    ],
  },
};

export function evalXMatchProbability({ dim = 4096, tol = 0.10, cosSim = 1.0 } = {}) {
  const d = Math.max(64, Math.min(8192, Number(dim)));
  const t = Math.max(0.001, Math.min(0.25, Number(tol)));
  const c = Math.max(0.0, Math.min(1.0, Number(cosSim)));
  const sigStd = 1.0 / Math.sqrt(d);
  // Error function approximation for N(0, 1) CDF
  const phi = (z) => {
    const x = Math.abs(z) / Math.SQRT2;
    const p = 0.3275911;
    const tr = 1 / (1 + p * x);
    const poly = ((((1.061405429 * tr - 1.453152027) * tr + 1.421413741) * tr - 0.284496736) * tr + 0.254829592) * tr;
    const erf = 1 - poly * Math.exp(-x * x);
    return 0.5 * (1 + (z >= 0 ? erf : -erf));
  };
  // Marginal pass probability for random unit key: |s - q_s| ~ Normal(0, 2/D)
  const zRand = t / Math.sqrt(2 / d);
  const pRand1 = 2 * phi(zRand) - 1;
  const randomPassPct = Number((pRand1 * pRand1 * 100).toFixed(2));
  // True target recall with noisy query ||q - k|| = sqrt(2*(1-c)), diff std = sqrt(2*(1-c)/D)
  const diffStd = Math.sqrt(Math.max(1e-8, 2 * (1 - c) / d));
  const pTrue1 = c >= 0.9999 ? 1.0 : 2 * phi(t / diffStd) - 1;
  const trueRecallPct = Number((pTrue1 * pTrue1 * 100).toFixed(2));
  return { dim: d, tol: t, cosSim: c, sigStd: Number(sigStd.toFixed(5)), sigmaMultiple: Number((t / sigStd).toFixed(2)), randomPassPct, trueRecallPct };
}

export const NETWATCH_DATA = {
  version: "1.0.2",
  libPassed: 2095,
  libIgnored: 8,
  integPassed: 71,
  integIgnored: 1,
  totalPassed: 2166,
  totalFailed: 0,
  totalIgnored: 9,
  doctorChecks: [
    { id: "capture_library", state: "ready", detail: "libpcap 已链接并加载" },
    { id: "online_geo", state: "disabled", detail: "自 0.39 版永久移除在线 GeoIP，彻底离线查表" },
    { id: "landlock", state: "unavailable", detail: "Landlock 仅 Linux 支持，macOS 27.0 标为不可用" },
    { id: "capture_access (lo0)", state: "unavailable", reason: "bpf_denied: 普通用户缺 /dev/bpf* 读权限，需 sudo 或 ChmodBPF" },
  ],
};

export const GEEK_RADAR_1600 = [
  {
    source: "European Commission · DMA",
    title: "欧盟 DMA 首度点名 AWS 与 Azure 为云服务守门人，限期 6 个月整改",
    detail: "2026-12-08 欧委会基于质性锁死效应与 AI 生态绑定，正式认定 Amazon (AWS) 与 Microsoft (Azure) 构成核心平台守门人；同日引发欧盟 Chat Control 后门与隐私争议再起。",
    url: "https://digital-markets-act.ec.europa.eu/commission-designates-amazons-and-microsofts-cloud-services-under-digital-markets-act-2026-12-08_en",
  },
  {
    source: "Microsoft Blog · Marc Brooker",
    title: "微软总裁警告「AI 智能体使用人类看不懂的语言」× AWS 用 Rust+Lean 构建最低 Bug 系统",
    detail: "Brad Smith 呼吁 2027 上半年美国立法限制高危自主失控；同榜 AWS Marc Brooker 用 Aeneas+Veil（1,019 万状态）+Turmoil+Shuttle 跑通无人工审行 Aurora DSQL 锁客户端（抓出 2 起 await 取消虫）。",
    url: "https://brooker.co.za/blog/2026/11/30/correctness.html",
  },
  {
    source: "OpenWorker 22.3k ★ · Seatbelt",
    title: "Andrew Ng 开源 OpenWorker 桌面与 Harness SDK：macOS Seatbelt + 白名单代理隔离",
    detail: "仓库实检 docs/macos-sandbox.md：默认隐藏 ~/.ssh 等凭据并用本地 allowlist 代理隔离网络，先从沙盒内部反向自检确认不可读 ~/ 后才放行执行。",
    url: "https://github.com/andrewyng/openworker",
  },
  {
    source: "Essenceia · Expresso ASIC",
    title: "个人 96 小时用开源 PDK 从零流片 GF 180nm 四口以太网交换机 ASIC",
    detail: "借助 wafer.space $0.5×0.5 共晶流片（最小 1,000 颗裸片）与透明环氧 CoB 封装，在 1.73 mm² 核心同时塞进 4 口 100Mbps 直通交换机与 10^100 年不溢出「宇宙热寂信标」。",
    url: "https://essenceia.github.io/projects/expresso/",
  },
  {
    source: "WebGPU 跨机闭包 · Siena 1473",
    title: "《WebGPU for Two Computers》JSX 编译 GPU Pass 闭包 × 1473 锡耶纳唱诗班谱本发声引擎",
    detail: "wcandillon 用 `use gpu` 将函数/JSX 跨 CPU→GPU Pass 序列化为闭包标签；同期 Codices Senenses 把 1473 年 54 卷牛皮纸四线方音符唱诗班谱本搬进 Web Audio 实时合成。",
    url: "https://wcandillon.dev/articles/webgpu-for-two-computers",
  },
  {
    source: "Daemonless · Kodak · Guardian",
    title: "FreeBSD 原生 OCI 容器站 (160+ 镜像) · Kodak 复活缩微胶片冷存 · 2.9 万次对话调查",
    detail: "Daemonless.io 提供 Podman/AppJail 原生 FreeBSD OCI 栈；柯达重推光学缩微胶片作为无网络依赖的防勒索百年物理归档；Guardian 披露枪手曾与 ChatGPT 交互近 29,000 条消息。",
    url: "https://daemonless.io/",
  },
];
