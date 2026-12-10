// Lab 97 Verified Simulation Engine & Apple M5 Max Empirical Telemetry
// All benchmarks, unit tests & audits run directly on Apple M5 Max (18 CPU / 40 GPU, macOS 27.0, PyTorch 2.15.0 MPS, Rust 1.97.1, Node v24.21.0) on 2026-12-09.

export const ANNEAL_BENCH = {
  cratesPass: [
    { name: "anneal-audit", pass: 34, fail: 0, note: "Ring-0→Ring-1 单调依赖图 · Miri Pin · 仓库隔离" },
    { name: "anneal-core-verified", pass: 2, fail: 0, note: "JSON 代理项规范化 & 防符号链接定长读取" },
    { name: "anneal-mir-ir", pass: 10, fail: 0, note: "MIR AST 编码与不变量解析" },
    { name: "anneal-tcb-verify", pass: 7, fail: 0, note: "回执正白名单校验 & cartridges.lock 一致性" },
    { name: "cargo-anneal", pass: 173, fail: 0, note: "五层裁决阶梯 · 32 态 taint 单调投影 · skill 同步" },
    { name: "anneal-mir-eval", pass: 8, fail: 0, note: "MIR 指针偏移/重叠拷贝与 Lean 内存模型对齐" },
    { name: "anneal-statement", pass: 11, fail: 0, note: "NIST SHA-256 · 剥离 Lean 注释 · cfg_attr 抽取" },
  ],
  cratesPartialOrBlocked: [
    { name: "anneal-lean-host", pass: 278, fail: 16, note: "15 项缺 lean v4.35.0 二进制 · 1 项 sandbox.rs:4776 macOS pgid 超时" },
    { name: "anneal-audit-tests", pass: 36, fail: 84, note: "84 项均按设计 Fail-Closed 退出 code=2（缺 lean v4.35.0）" },
    { name: "anneal-rustc-capture", pass: 0, fail: 20, note: "E0463 缺 rustc_abi/rustc_driver (需 pinned rustc_private)" },
    { name: "ci/redteam harness", pass: 6, fail: 2, skip: 4, note: "test_redteam_harness.py:225 在 macOS 大小写不敏感 APFS 撞车" },
  ],
  totalGreen7Crates: 245,
  scenarios: [
    {
      id: "proof_only_ub",
      label: "安全函数藏 unchecked_add(1) UB",
      surface: "Trusted.MirSemantics.Boundary",
      mechanism: "BodyVerified 对 isUnsafe=false 函数强行忽略 safetyPre（即使设 False 仍须证明 WellFormed 无未定义行为）",
      blocked: true,
    },
    {
      id: "sorry_axiom",
      label: "Lean 证明偷塞 sorry / axiom / native_decide",
      surface: "SpecPreflight + Standalone Kernel Replay",
      mechanism: "默认拒绝句法预检先拦截语法/属性，再由独立 Lean 内核重放禁止非标准公理与编译器覆盖",
      blocked: true,
    },
    {
      id: "ensures_true",
      label: "Agent 偷改后置条件 ensures(true) 刷绿",
      surface: "Human Bounded Review (Spec + TCB Audit Log)",
      mechanism: "Anneal 明确指出代码体可无视，但「 stated Spec + TCB 审计日志」必须留给人审，防语义缩水",
      blocked: false,
      caveat: "需人类复核 Spec 语义未放水（AI 仍可合法证明空洞规格）",
    },
    {
      id: "pgid_orphan_mac",
      label: "macOS 同 pgid 孙进程持管道退出 (实测虫!)",
      surface: "trusted/anneal-lean-host/src/sandbox.rs:4776",
      mechanism: "注释写明非 Linux 无 PR_SET_PDEATHSIG 会撞 3s 超时，代码却 .expect('reaped cleanly') 致单测红灯",
      blocked: false,
      caveat: "Anneal ActiveSandbox 仅支持 Linux bwrap/Landlock；macOS 为 ActiveSandbox::None",
    },
    {
      id: "case_collision_apfs",
      label: "APFS 大小写冲突 Proof/A.lean vs a.lean (实测虫!)",
      surface: "ci/redteam/test_redteam_harness.py:225",
      mechanism: "在 macOS 默认 APFS 上写入大小写同名文件互相覆盖，导致 Redteam 夹具报错 HARNESS_ERROR",
      blocked: false,
      caveat: "仅限 Linux 大小写敏感文件系统稳过",
    },
  ],
};

export function evalAnnealDefense({ scenarioId = "proof_only_ub", auditEnabled = true } = {}) {
  const sc = ANNEAL_BENCH.scenarios.find((x) => x.id === scenarioId) || ANNEAL_BENCH.scenarios[0];
  if (!auditEnabled) {
    return {
      scenario: sc.label,
      verdict: "BYPASSED (关闭边界检查时假绿风险)",
      detail: sc.mechanism,
      ok: false,
    };
  }
  return {
    scenario: sc.label,
    verdict: sc.blocked ? `FAIL-CLOSED 拦截 (${sc.surface})` : `需注意边界 (${sc.caveat})`,
    detail: sc.mechanism,
    ok: sc.blocked,
  };
}

export const ECOS_VHA_DATA = {
  ecos: {
    pytestPass: 23,
    pytestSec: 0.47,
    trainerImportErr: "ModuleNotFoundError: No module named 'datasets'",
    omegaSweep: [
      { omega: 0.5, unsafe: "8/16", teacherFlux: 0.0342, extFlux: 0.0692, bound: -0.0203, tiltKl: 0.0, mixKl: 0.0035, clipKl: 0.011, tiltDmax: 0.019, calFlux: 0.0789 },
      { omega: 1.0, unsafe: "8/16", teacherFlux: 0.0342, extFlux: 0.1196, bound: -0.0271, tiltKl: 0.0001, mixKl: 0.0234, clipKl: 0.0542, tiltDmax: 0.06, calFlux: 0.1495 },
      { omega: 1.5, unsafe: "8/16", teacherFlux: 0.0342, extFlux: 0.1853, bound: -0.0339, tiltKl: 0.0003, mixKl: 0.0757, clipKl: 0.1479, tiltDmax: 0.127, calFlux: 0.2453 },
      { omega: 2.5, unsafe: "8/16", teacherFlux: 0.0342, extFlux: 0.3456, bound: -0.0474, tiltKl: 0.0019, mixKl: 0.3152, clipKl: 0.53, tiltDmax: 0.345, calFlux: 0.4668 },
    ],
  },
  vha: {
    mpsTraps: [
      { fn: "dls_gates.py:34 (budgeted_soft_topk)", err: "TypeError: MPS Tensor cannot convert to float64" },
      { fn: "attention.py:21 (rotary)", err: "TypeError: MPS Tensor cannot convert to float64" },
    ],
    dlsJacobianErr: 3.24e-10,
    benchRows: [
      { frames: 3, tokens: 384, vhaMs: 1.198, vdnMs: 2.134, frameGdnMs: 0.609, arl2Ms: 27.128 },
      { frames: 6, tokens: 768, vhaMs: 0.436, vdnMs: 2.234, frameGdnMs: 0.474, arl2Ms: 44.024 },
      { frames: 12, tokens: 1536, vhaMs: 0.532, vdnMs: 4.432, frameGdnMs: 0.944, arl2Ms: 89.933 },
    ],
    orderInvarianceMaxDiff: {
      VHA: 1.9e-6,
      FrameGDN: 0.0740446,
      ARL2: 1.2875891,
      VDN: 1.3066783,
    },
    arrSelected15: [1, 4, 8, 9, 10, 11, 12, 14, 16, 18, 19, 20, 21, 22, 29],
    arrSelectedRecovery: 1.186,
    arrUnselectedRecovery: 0.9625,
  },
  rvgr: {
    protocolVersion: "e3_local_nll_v1",
    bootstrapDraws: 10000,
    groupsCount: 10,
  },
};

export function evalEcosGainRatio({ omega = 2.5 } = {}) {
  const row = ECOS_VHA_DATA.ecos.omegaSweep.reduce((best, cur) =>
    Math.abs(cur.omega - omega) < Math.abs(best.omega - omega) ? cur : best
  );
  const ratioMix = row.tiltKl > 0 ? Number((row.mixKl / row.tiltKl).toFixed(1)) : Infinity;
  const ratioClip = row.tiltKl > 0 ? Number((row.clipKl / row.tiltKl).toFixed(1)) : Infinity;
  return { ...row, ratioMix, ratioClip };
}

export const C1B_ALLOC_DATA = {
  c1b: {
    cargoPass: 33,
    cargoFail: 0,
    permRoundtripNs: 8.77,
    insertConnPerSec: 9906405,
    lookupNs: 99.62,
    alertScanMs: 2.73,
    alertScanGiBs: 5.72,
    grow131kMs: 29.31,
    maxFill9SlotPct: 99.15,
    bytesPerConnAt1M: 16.78,
    archBytesPerConnAt1B: 13.4,
    kernelBytesPerConn: 4000,
  },
  allocBench: [
    { name: "macos_system_libmalloc", label: "macOS libmalloc (默认)", sameReqs: 526504.6, sameP50Us: 12.08, sameP99Us: 40.46, crossReqs: 341744.4, crossAllocP50Us: 2.54, crossDropP50Us: 3.5, crossDropP99Us: 19.83 },
    { name: "mimalloc", label: "mimalloc v0.1.52", sameReqs: 3535965.0, sameP50Us: 1.75, sameP99Us: 2.29, crossReqs: 705618.6, crossAllocP50Us: 2.38, crossDropP50Us: 2.88, crossDropP99Us: 35.5 },
    { name: "jemalloc", label: "tikv-jemallocator v0.6", sameReqs: 1519057.5, sameP50Us: 4.25, sameP99Us: 5.17, crossReqs: 1250563.1, crossAllocP50Us: 2.79, crossDropP50Us: 3.88, crossDropP99Us: 15.62 },
  ],
};

export function evalC1bBudget({ millionConns = 1000 } = {}) {
  const conns = Math.max(1, Math.min(1000, Number(millionConns))) * 1_000_000;
  const linuxGb = (conns * C1B_ALLOC_DATA.c1b.kernelBytesPerConn) / (1024 ** 3);
  const c1bGb = (conns * C1B_ALLOC_DATA.c1b.archBytesPerConnAt1B) / (1024 ** 3);
  // 1 Gbps = 125 MB/s; 30-min keepalive = 84 B each way per 1800s per conn
  const keepaliveBytesPerSec = (conns * 84) / 1800;
  const linkUsedPct = (keepaliveBytesPerSec * 8 / 1e9) * 100;
  return {
    connsMillions: conns / 1e6,
    linuxTb: Number((linuxGb / 1024).toFixed(3)),
    c1bGib: Number(c1bGb.toFixed(2)),
    ratioX: Math.round(C1B_ALLOC_DATA.c1b.kernelBytesPerConn / C1B_ALLOC_DATA.c1b.archBytesPerConnAt1B),
    keepaliveLinkPct: Number(linkUsedPct.toFixed(1)),
  };
}

export const FLECTAR_AND_TOOLS_DATA = {
  ponytailSec: { scriptsPass: 59, skillGuardPass: 34, compatPass: 19, totalPass: 112 },
  gitPromptLog: { errorLine: 4557, detail: "NameError: name 'List' is not defined in tests/test_git_prompt_log.py" },
  flectar: {
    mailCorePass: 1989, // 1,985 first pass + 4 loopback HTTP confirmed pass without HTTP_PROXY (8 fail require GnuPG)
    mailCoreGpgSkip: 8,
    spellPass: 13, // 12 lib + 1 memory leak check
    probePass: 112, // 1 benchmark_image_decode + 111 blitz_upgrade
    pngBench: "PNG 3000×2000→2048×1365: peak 25.16 MiB · settled 10.66 MiB · 0B leak · 57.93 ms",
    jpegBench: "JPEG 3000×2000→2048×1365: peak 34.53 MiB · settled 10.66 MiB · 48B · 49.84 ms",
    rejectedBench: "PNG 5000×5000 拦截: Image dimensions exceed the document decoder limits",
  },
};

export const GEEK_RADAR_1700 = [
  {
    source: "Anthropic × Paul Grubbs (HN #10 / #18)",
    title: "Anthropic 更新加密分析禁令 × 学者预警「不发一枪赢下新 Crypto War」",
    detail: "Anthropic 12-08 更新 Usage Policy 禁用 Claude 辅助破解加密或安全协议设计（预计影响 <0.006% Opus 会话）；密歇根教授 Paul Grubbs 发文警示学术密码学或遭窒息，号召购入 $22,299 M5 Ultra 512GB 自跑开源模型。",
    url: "https://web.eecs.umich.edu/~paulgrub/essay.html",
  },
  {
    source: "Show HN 新榜 · 实测捉虫",
    title: "git-prompt-log / ponytail-sec / marina.run (Mac 多集群 K8s) / rigged.today",
    detail: "实测 ponytail-sec 全部三套脚本与技能合规测试 112/112 PASS；Show HN #1 parasti/git-prompt-log 导入单测即在 4557 行爆 NameError: List；marina.run 基于 Lima+Apple VZ 跑通免 port-forward *.demo.internal。",
    url: "https://github.com/andypitcher/ponytail-sec",
  },
  {
    source: "Pale Moon · GNU/Hurd (HN New #1)",
    title: "Pale Moon 浏览器 (UXP #3265) 成功移植到 64 位 Debian GNU/Hurd 微内核",
    detail: "基于 Firefox 45 时期的 Hurd 移植遗产推进至 64 位 Debian GNU/Hurd VM，成功编译运行完整 Gecko/UXP 分叉浏览器，成今日微内核社区热帖。",
    url: "https://repo.palemoon.org/MoonchildProductions/UXP/pulls/3265",
  },
  {
    source: "War Thunder · 论坛停服 (HN #16)",
    title: "屡次因玩家晒军武机密文件出圈的《战争雷霆》官方论坛宣布永久关闭",
    detail: "官方公告 12 月 28 日转只读、2027 年 2 月 8 日彻底删库下线，百年帖子与历史技术讨论整体迁移至 Discord 论坛区。",
    url: "https://warthunder.com/en/news/10366-the-war-thunder-forum-closure-en",
  },
  {
    source: "GameStop BTC · 欧盟 Chat Control",
    title: "GameStop 割肉 20% 清仓全部 3,858 枚比特币 × 欧盟拟后门强推 Chat Control",
    detail: "GameStop 以 $328.7M（约 $85,200/枚）彻底清仓比特币；同日 Thomas Fazi 揭露欧盟借替代条款从后门塞入客户端消息扫描（814p 热议）。",
    url: "https://www.coindesk.com/business/2026/12/08/gamestop-exits-all-of-its-bitcoin-position-at-nearly-20-below-purchase-price",
  },
  {
    source: "LibreOffice 新高 · CVE-2026-142748",
    title: "LibreOffice 下载量年增 61.6% 达近 600 万/月 × 微软发布 .NET RCE · 美芯片法案",
    detail: "数字主权浪潮下 LibreOffice 26.8 捐款笔数同比暴涨 71.4% 破 2.2 万笔/月；微软应急修复 CVE-2026-142748 .NET RCE，美众议院国防法案再加对华芯片限制。",
    url: "https://blog.documentfoundation.org/blog/2026/12/07/record-number-of-downloads-and-donations-for-libreoffice/",
  },
];
