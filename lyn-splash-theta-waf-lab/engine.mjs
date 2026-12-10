export const M1_LYN_SPLASH_DATA = {
  lyn: {
    version: "1.0.0",
    cargoSuites: 34,
    cargoPassed: 202,
    cargoFailed: 22,
    failedSuites: 7,
    corpusTotal: 119,
    corpusPassed: 77,
    corpusFailed: 3,
    corpusSkippedNativeGap: 39,
    blrCallsPerFibFrame: 14,
    benchmarks: [
      {
        id: "fib20",
        label: "fib(20) = 6,765 (21,891 递归帧)",
        evalMs: 13.71,
        vmMs: 10.72,
        craneliftMs: 750.91,
        slowdownVsVmX: 70.05,
        slowdownVsEvalX: 54.77,
        note: "Cranelift arm64 每帧发出 14 次 blr 装箱/拆箱/fuel 调用，30.6 万次间接调用拖垮 JIT",
      },
      {
        id: "fib23",
        label: "fib(23) = 28,657 (92,735 递归帧)",
        evalMs: 27.75,
        vmMs: 21.87,
        craneliftMs: 2991.4,
        slowdownVsVmX: 136.78,
        slowdownVsEvalX: 107.8,
        note: "129.8 万次 box/unbox FFI 往返导致 Cranelift 原生 JIT 反比字节码 VM 慢 136.8×",
      },
      {
        id: "for_loop",
        label: "for_range 循环 (%n~range)",
        evalMs: 8.5,
        vmMs: 8.2,
        craneliftMs: 8.6,
        slowdownVsVmX: 1.05,
        slowdownVsEvalX: 1.01,
        note: "含循环模块触发 wave1 特性回退：打印 bridging to interpreter eval 跳过 Cranelift 编译",
      },
    ],
    bugs: [
      { loc: "bench_fib28.s:18-106", tag: "136.8× JIT 退化", detail: "_fib 每层执行 14 次 blr 动态装箱/拆箱（连字面量 #2 都先 box 再 unbox），无寄存器原生整数快路径" },
      { loc: "ffi_sandbox.rs:212", tag: "macOS EINVAL (os error 22)", detail: "子进程 exec 前调 setrlimit(RLIMIT_AS) 在 XNU 内核直接返回 Invalid argument" },
      { loc: "polyglot.rs:1190", tag: "arm64 汇编语法崩溃", detail: "c_and_asm_eval_smoke 硬编码 x86_64 汇编指令在 Apple Silicon 组装失败" },
      { loc: "vendor.rs:367", tag: "Metal 宿主误断 Vulkan", detail: "VendorProbe 已探测 metal:true / vulkan:false，单测却强行断言所有机器必装 Vulkan ICD" },
      { loc: "zap_app.rs:18 & aot_hot.rs", tag: "9 处私仓路径 + 3 处 AOT 断链", detail: "写死作者本机 ../../../zap/app 目录，且 --build AOT 链接 liblyn.a 失败" },
    ],
  },
  splash: {
    cppObjectsCompiled: 111,
    macosMinFloor: "26.4",
    metalStd: "metal4.0",
    asanSuitesPassed: 5,
    raggedSchedulerTests: 64,
    systemScopeId: 3,
    gpuWakeSpinLatencyUs: 2.0,
    offlineMetalCliMissingInClt: true,
    asanSuites: [
      { id: "ragged", label: "ragged-scheduler-asan-ubsan", status: "64/64 PASS", detail: "Ragged 批调度与 prefill/decode 时间片公平性验证零内存越界" },
      { id: "kv_pool", label: "elastic-kv-pool-asan-ubsan", status: "PASS", detail: "弹性分页 KV 池（INT8/BF16/NVFP4）分配与回收 ASan+UBSan 全绿" },
      { id: "mem_plan", label: "engine-memory-plan-asan-ubsan", status: "PASS", detail: "统一内存预算规划与 StreamedMemoryPlan 零泄漏通过" },
      { id: "ane_cal", label: "ane-ffn-calibration-asan-ubsan", status: "PASS", detail: "_ANEClient / _ANEIOSurfaceObject 私有框架 arm64 类型签名与 FFN 校准全绿" },
      { id: "protocol", label: "protocol-asan-ubsan (golden)", status: "PASS", detail: "引擎与服务进程间 FD 传输及二进制黄金协议回归全绿" },
    ],
    simProfiles: [
      { id: "studio_flint", label: "Mac Studio · Flint", fgAloneTok: 53911, fgMixedTok: 53687, maxFirstTokMs: 336.34 },
      { id: "studio_18g_35b", label: "Studio 18G · Qwen 35B-A3B", fgAloneTok: 28391, fgMixedTok: 28079, maxFirstTokMs: 831.15 },
      { id: "studio_36g_q2", label: "Studio 36G · Flash-Next Q2", fgAloneTok: 14711, fgMixedTok: 13831, maxFirstTokMs: 3462.59 },
      { id: "m6_dense_27b", label: "Dense 27B (64K Prefill)", fgAloneTok: 4895, fgMixedTok: 4423, maxFirstTokMs: 6821.85 },
    ],
  },
};

export function evalLynBench({ benchId = "fib23" } = {}) {
  return M1_LYN_SPLASH_DATA.lyn.benchmarks.find((b) => b.id === benchId) || M1_LYN_SPLASH_DATA.lyn.benchmarks[1];
}

export function evalSplashSim({ simId = "studio_flint" } = {}) {
  const row = M1_LYN_SPLASH_DATA.splash.simProfiles.find((s) => s.id === simId) || M1_LYN_SPLASH_DATA.splash.simProfiles[0];
  const retentionPct = Number(((row.fgMixedTok / row.fgAloneTok) * 100).toFixed(2));
  return { ...row, retentionPct };
}

export const M2_SOLAR_THETA_BRAIN_DATA = {
  solarLeakage: {
    arxiv: "2612.13495",
    pytestPassed: 4,
    pytestSkipped: 3,
    vmdGlobalMs: 3.99,
    causal40OriginsMs: 108.88,
    honestWhiteNoiseRmse: 1.0425,
    causalVmdLag12Rmse: 1.216,
    regimes: [
      { id: "lag_1", label: "全序列 VMD · lag=1 (N=320 白噪声)", liveNoiseRmse: 0.78342, paperFullRmse: 0.774, honestRmse: 1.0425 },
      { id: "lag_6", label: "全序列 VMD · lag=6 (N=320 白噪声)", liveNoiseRmse: 0.25229, paperFullRmse: 0.151, honestRmse: 1.0425 },
      { id: "lag_12", label: "全序列 VMD · lag=12 (N=320 白噪声)", liveNoiseRmse: 0.18886, paperFullRmse: 0.011, honestRmse: 1.0425 },
      { id: "lag_24", label: "全序列 VMD · lag=24 (白噪声幻觉坍缩)", liveNoiseRmse: 0.19761, paperFullRmse: 0.0, honestRmse: 1.0425 },
      { id: "ssn_m1", label: "真实月度黑子 SSN (lead=1m, n=658)", liveNoiseRmse: 0.0, paperFullRmse: 0.0, honestRmse: 0.335, causalSsnRmse: 0.376 },
    ],
    smoothingShift: [
      { nominalH: 1, effectiveLead: -5, futureWeightPct: 54.17 },
      { nominalH: 3, effectiveLead: -3, futureWeightPct: 70.83 },
      { nominalH: 6, effectiveLead: 0, futureWeightPct: 95.83 },
      { nominalH: 7, effectiveLead: 1, futureWeightPct: 0.0 },
      { nominalH: 12, effectiveLead: 6, futureWeightPct: 0.0 },
    ],
  },
  thetaMps: {
    poolModels: "3.2M+",
    trainedModels: 50000,
    weightTokensTotal: "170B",
    paramsB: 3.0,
    domainNnAccPct: 94.0,
    batch2WindowMpsMs: 10.181,
    throughputMWeightsPerSec: 102.99,
    compressionRatio: 2.0,
    layers: [
      { id: "vit_s16_fc1", label: "ViT-S/16 MLP fc1 (1536×384)", rawWeights: 589824, thetaTokens: 3072, padPct: 25.0, llmWspTokens: 1179648, reductionX: 384.0 },
      { id: "llama_1b_proj", label: "Llama-3.2-1B Proj (2048×2048)", rawWeights: 4194304, thetaTokens: 16384, padPct: 0.0, llmWspTokens: 8388608, reductionX: 512.0 },
      { id: "odd_mlp_385", label: "非对齐 MLP (1024×385)", rawWeights: 394240, thetaTokens: 2048, padPct: 24.8, llmWspTokens: 788480, reductionX: 385.0 },
      { id: "conv_64x27", label: "窄 3×3×3 Conv (64×27)", rawWeights: 1728, thetaTokens: 64, padPct: 89.45, llmWspTokens: 3456, reductionX: 54.0 },
    ],
  },
  universalBrain: {
    pretrainHours: 113000,
    devices: 5,
    neuralBenchTasks: 74,
    sizesInYaml: ["xtiny (128d/6L)", "tiny (192d/12L)", "small (384d/12L)", "base (768d/12L)", "large (1024d/24L)", "huge (1280d/32L · YAML 未发隐藏档)"],
    findings: [
      "_no_triton.py:23-28 在 macOS 无 Triton 环境注入伪造 torchtitan.models.moe.kernels 模块规避导入崩溃",
      "checkpoints.py:118 on_device() 原地篡改实例 wrapped.__class__，破坏标准 pickle 序列化类标识",
      "checkpoints.py:89,98 直接索引 params[0].device 缺空参保护，且每子批强制 .to(x.device) 回传宿主机",
    ],
  },
};

export function evalSolarRegime({ regimeId = "lag_12" } = {}) {
  return M2_SOLAR_THETA_BRAIN_DATA.solarLeakage.regimes.find((r) => r.id === regimeId) || M2_SOLAR_THETA_BRAIN_DATA.solarLeakage.regimes[2];
}

export function evalThetaLayer({ layerId = "vit_s16_fc1" } = {}) {
  return M2_SOLAR_THETA_BRAIN_DATA.thetaMps.layers.find((l) => l.id === layerId) || M2_SOLAR_THETA_BRAIN_DATA.thetaMps.layers[0];
}

export const M3_SEC_AUDIT_DATA = {
  programmableTooltip: {
    shellInjectionVerified: true,
    urlParamInjectionVerified: true,
    requestedOctalMode: "0o777",
    observedUmaskMode: "0o755",
    injectedSampleUrl: "https://www.google.com/search?q=cats&safe=off&as_sitesearch=evil.example",
    bugs: [
      { id: "tip_cmd_inj", loc: "ExecuteTipConstructor.swift:29-32,118", severity: "CRITICAL", title: "沙盒外 /bin/bash 命令注入 + 0o777 权限", detail: "README 推荐 curl -v {input}，代码直接原样替换进 bash 脚本并经 NSUserUnixTask 在 App Sandbox 外执行" },
      { id: "tip_url_inj", loc: "URLTipConstructor.swift:13", severity: "MEDIUM", title: ".urlQueryAllowed 放行 &/= 参数注入", detail: "未对单参数值编码 & 与 =，选中文本可往搜索或内部系统模板注入额外查询参数" },
      { id: "tip_oob", loc: "BuiltInTipper.swift:31-33", severity: "HIGH", title: "尾部 --bundle-identifier 越界崩溃", detail: "args[idx + 1] 未检查数组末尾边界，传入孤立标志立即触发 Index out of range" },
      { id: "tip_regex_crash", loc: "BuiltInTipper.swift:87", severity: "MEDIUM", title: "非法用户正则 preconditionFailure 闪退", detail: "配置表含语法错误正则时直接触发 preconditionFailure 杀死整个常驻菜单栏进程" },
    ],
  },
  bizbooksMcp: {
    toolsCount: 16,
    cleartextRemoteBearerAllowed: true,
    sameOrigin302ForwardsBearer: true,
    crossOrigin302Bearer: "(stripped by Node undici)",
    impossibleDateAccepted: "2026-99-99",
    jsonRpcNullThrowsTypeError: true,
    jsonRpcRepliesFor4Inputs: 1,
  },
  cloudflareWafBypass: {
    sharedWorkerIpv6: "2a06:98c0:3600::103",
    freeReqPerDay: 100000,
    caseB1hRequests: 12000,
    caseBSucceeded: 250,
    controls: [
      { id: "ip_allowlist", label: "仅白名单 Cloudflare IP 段 (AWS SG)", stopsDirect: false, stopsCrossZone: false, verdict: "完全绕过：免费 Worker 同属 CF 出站网段" },
      { id: "aop_shared", label: "开启 AOP 但使用 Cloudflare 共享证书", stopsDirect: false, stopsCrossZone: false, verdict: "完全绕过：共享证书只证明来自 CF 网络而非你的账号" },
      { id: "upstream_zone", label: "边缘规则校验 cf.worker.upstream_zone", stopsDirect: false, stopsCrossZone: true, verdict: "仅挡跨 Zone 路由；攻击者直连源站域名仍可绕过" },
      { id: "secret_header", label: "边缘注入 Secret Header + 源站默认拒绝", stopsDirect: true, stopsCrossZone: false, verdict: "挡直连源站；若 Zone 内 IP 白名单放行共享 IP 仍需防跨区" },
      { id: "custom_mtls_aop", label: "自有证书 mTLS AOP + upstream_zone 规则", stopsDirect: true, stopsCrossZone: true, verdict: "双向封死：源站强制校验专属客户端证书并拦陌生 Worker" },
      { id: "cf_tunnel", label: "Cloudflare Tunnel 关公网入站 + 原点验 Access JWT", stopsDirect: true, stopsCrossZone: true, verdict: "根治：源站零公网监听端口，且应用层二次验签身份" },
    ],
  },
  heliosJavaBench: {
    nagleDelayedAckMs: 41,
    frameworks: [
      { id: "helios", name: "Helios 3.2.2", soakPerMin: 107434, cpuMs: 2.51, allocMiB: 2.08, faultsPassed: 4, jars: 9, jarMiB: 3.7 },
      { id: "lc4j", name: "LangChain4j 1.24.1", soakPerMin: 103924, cpuMs: 2.64, allocMiB: 3.22, faultsPassed: 1, jars: 14, jarMiB: 5.3 },
      { id: "adk", name: "Google ADK 1.16.0", soakPerMin: 61921, cpuMs: 5.11, allocMiB: 5.32, faultsPassed: 3, jars: 207, jarMiB: 194.2 },
      { id: "springai", name: "Spring AI 2.1.0", soakPerMin: 52582, cpuMs: 6.8, allocMiB: 8.03, faultsPassed: 3, jars: 57, jarMiB: 68.3 },
      { id: "lg4j", name: "LangGraph4j 1.9.11", soakPerMin: 36405, cpuMs: 10.4, allocMiB: 13.9, faultsPassed: 1, jars: 21, jarMiB: 6.1 },
      { id: "embabel", name: "Embabel 1.5.4", soakPerMin: 36367, cpuMs: 7.95, allocMiB: 12.0, faultsPassed: 1, jars: 128, jarMiB: 69.1 },
    ],
  },
};

export function evalCfControl({ controlId = "aop_shared" } = {}) {
  return M3_SEC_AUDIT_DATA.cloudflareWafBypass.controls.find((c) => c.id === controlId) || M3_SEC_AUDIT_DATA.cloudflareWafBypass.controls[1];
}

export const M4_SYSTEMS_RADAR_DATA = {
  scenarios: [
    {
      id: "tpde_rustc",
      label: "rustc + TPDE 并行前端破局",
      headline: "串行 IR 下 13.3s → 13.1s (-1.5%) · 并行前端后 ripgrep -25.3% (5.226s)",
      metricA: "libwild 火焰图后端占比 24% → 1.2% (20×)，却因单线程前端喂队列空等仅省 0.2s",
      metricB: "4 项前端并行 PR 合入后：LLVM 5.739s (-18.0%)，TPDE 5.226s (-25.3%, 内存 -10.0% 至 445.9 MiB)",
      note: "火焰图按全线程工作量求和会掩盖串行木桶；Perfetto 时间轴才抓出前端 IR 排队真因",
    },
    {
      id: "linux_swap",
      label: "Linux 7.4 RAMpocalypse 内存分层",
      headline: "RAM 0.1 µs · zram/zswap 2–10 µs · NVMe 100 µs · 双开触发二次压缩陷阱",
      metricA: "16 GB 机器换出 6 GB 匿名页：2.8× 压缩仅占 2.14 GB RAM，留 13.86 GB 原生空间",
      metricB: "zram+磁盘 swap 存在冷页滞留 RAM 的 LRU 倒置；zswap 20% 池自动把冷页刷入 NVMe",
      note: "同时开启 zswap 与 zram 会导致页先被 zswap 压缩、淘汰后又被 zram 二次压缩 (~12.5 µs)",
    },
    {
      id: "doublezero",
      label: "DoubleZero 本地 BGP /32 隧道",
      headline: "AMS↔LAX 8,950 km 光纤极限 43.83 ms > 账本虚标 40 ms · 容器实测 1.29 ms",
      metricA: "BGP 在 vrf1 注入 9.210.180.110/32 最长前缀匹配走 doublezero0 GRE (MTU 1476)",
      metricB: "其余 9.210.180.0/23 流量仍走 eth0 普通公网路径；300/300 irtt 探针零丢包",
      note: "账本写 40ms 纯属占位标签——石英光纤折射率 1.468 下单程物理光速下界即需 43.83 ms",
    },
  ],
};

export function evalM4System({ sysId = "tpde_rustc" } = {}) {
  return M4_SYSTEMS_RADAR_DATA.scenarios.find((s) => s.id === sysId) || M4_SYSTEMS_RADAR_DATA.scenarios[0];
}

export const GEEK_RADAR_1300 = [
  {
    source: "HN Newest · Dec 10 03:56",
    title: "Neuralink 获美国 FDA 批准启动首项脑机接口关键性临床试验 (Link Pivotal Study)",
    detail: "Neuralink 宣布拿到 FDA IDE 关键临床许可，从早期可行性迈入注册级人体植入临床评估阶段。",
    url: "https://neuralink.com/updates/neuralink-receives-fda-approval-to-launch-link-pivotal-study/",
  },
  {
    source: "HN Newest · Dec 10 03:52",
    title: "Santa Fe WOOF：单张消费级/T4 GPU 跑 333 米超高分辨率 WRF 区域天气预报",
    detail: "基于 HRRR 边界驱动 1km→333m 双层嵌套网格，在圣达菲复杂山地风雪预测上反超官方 3km HRRR。",
    url: "https://christopherren.substack.com/p/a-local-gpu-to-table-high-resolution",
  },
  {
    source: "HN #4 · 458p/233c",
    title: "奥克兰全学区教室加装空气净化器后，学生缺勤率显著下降",
    detail: "真实自然实验追踪显示改善教室颗粒物与通风指标直接降低了儿童呼吸道病假缺勤。",
    url: "https://oaklandside.org/2026/12/04/after-oakland-installed-classroom-air-purifiers-kids-missed-less-school/",
  },
  {
    source: "Lobsters #5 · RetroBSD",
    title: "2026 年在 1999 款 HP Jornada 680 (133MHz SH-3 / 16MB RAM) 上安装 NetBSD 11.1",
    detail: "交叉编译定制精简内核装入 CF 卡，在掌上电脑复活现代 NetBSD 11.1 用户态与串口终端。",
    url: "https://journal.bsd.cafe/2026/12/09/installing-netbsd-11-1-on-a-hp-jornada-680-in-2026/",
  },
  {
    source: "HN #3 · 504p/168c",
    title: "Weight Space Labs 发布 Theta：首个在 5 万个开源模型权重上直接预训练的 3B 基础模型",
    detail: "按每神经元 256 权重切片与 LAPE 位置编码做 2× cVAE 压缩，10 步潜空间微调把 ResNet-50 拉回 67.4%。",
    url: "https://weightspacelabs.ai/theta/",
  },
  {
    source: "HN Newest · FT & NBC",
    title: "微软总裁呼吁像核能一样监管前沿 AI × Apollo 警告英伟达动荡或冲击 AI 资本热潮",
    detail: "Brad Smith 提出核安全级基础设施护栏建议；同日金融时报披露华尔街对算力资本支出波动的预警。",
    url: "https://www.nbcnews.com/tech/security/microsoft-president-calls-regulating-ai-nuclear-technology-rcna613498",
  },
];
