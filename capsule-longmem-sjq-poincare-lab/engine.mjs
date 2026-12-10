// Lab 88 Pure JS Verification & Simulation Engine
// Verified on Apple M5 Max (18 CPU: 6P+12E, macOS) - 2026-12-08 12:00 JST

export const CAPSULE_DOCTOR_MATRIX = [
  { harness: "pi", expected: "1.5.2", installed: "1.5.2 (state ~/.pi/agent)", canReceive: true, status: "unverified", note: "JSONL 树分支会话，支持直接还原" },
  { harness: "dsh", expected: "0.2.2-rc.3", installed: "0.2.1-rc.2 (~/.dsh)", canReceive: true, status: "compatible-structural", note: "session.v4.jsonl.zstd + 插件注册" },
  { harness: "codex", expected: "0.135.0", installed: "0.163.0-alpha.11.1", canReceive: true, status: "compatible-structural", note: "rollout JSONL + exec_command / apply_patch" },
  { harness: "claude", expected: "2.1.332", installed: "2.1.339 (~/.claude)", canReceive: true, status: "compatible-structural", note: "transcript JSONL + Read / Write / Edit / Bash" },
  { harness: "antigravity", expected: "1.5.20", installed: "1.5.25 (~/.local/bin/agy)", canReceive: false, status: "unverified (仅导出)", note: "只读 transcript_full.jsonl，无官方导入写入口" },
];

export const OOZ_CRATE_TESTS = [
  { crate: "ooz (bin, 默认代理)", passed: 21, failed: 1, ignored: 1, note: "bridge.rs:167 Reqwest::new() 漏 .no_proxy() 致 127.0.0.1 报 502" },
  { crate: "ooz (bin, 无代理)", passed: 22, failed: 0, ignored: 1, note: "env -u http_proxy 后 fetch_checks_and_installs_both_bridges 转绿" },
  { crate: "ooz-bridge", passed: 8, failed: 0, ignored: 0, note: "sandbox relay & delivery PASS" },
  { crate: "ooz-daemon", passed: 11, failed: 0, ignored: 0, note: "graph lineage / alarm / ops PASS" },
  { crate: "ooz-proxy", passed: 18, failed: 0, ignored: 0, note: "budget / metering proxy PASS" },
  { crate: "ooz-store", passed: 7, failed: 0, ignored: 0, note: "6 unit + fork 原子写入校验 (a_failed_append_leaves_no_half_line)" },
  { crate: "ooz-types", passed: 11, failed: 0, ignored: 0, note: "ULID / schema / graph types PASS" },
];

export const CAPSULE_REAL_ROUNDTRIP = {
  archiveBytes: 9268,
  magic: "CAPSULE1",
  transferredObjects: 20,
  transferredBytes: 7104,
  auditShareExit: 1,
  personalPathFindings: 7,
  auditPlanes: ["image (×1)", "context (×2)", "message (×2)", "native (×2)"],
};

// Replicates agent-capsule/src/harnesses/antigravity/dialect.ts + src/tool-dialects.ts
export function simulateAntigravityDialect(toolName, args, targetHarness = "codex") {
  const keys = Object.keys(args || {});
  const only = (...allowed) => keys.every(k => allowed.includes(k));
  const nonEmpty = (v) => typeof v === "string" && v.trim().length > 0;

  let normalized = null;
  if (toolName === "read_file") {
    if (only("Path") && nonEmpty(args.Path)) {
      normalized = {
        op: "read",
        args: { file_path: args.Path },
        audit: "Projected a CLI file read.",
      };
    } else {
      normalized = { reason: "The source CLI line window or byte offset requires a target-native read." };
    }
  } else if (toolName === "write_file") {
    if (only("Path", "Content", "Overwrite", "Append") && nonEmpty(args.Path) && typeof args.Content === "string"
        && args.Overwrite === true && (args.Append === undefined || args.Append === false)) {
      normalized = {
        op: "write",
        args: { file_path: args.Path, content: args.Content },
        audit: "Projected the CLI overwrite request.",
      };
    } else {
      normalized = { reason: "Create-only, append and artifact writes retain their CLI preconditions." };
    }
  } else if (toolName === "edit_file") {
    if (only("Path", "Target", "Replacement") && nonEmpty(args.Path) && typeof args.Target === "string"
        && args.Target.length > 0 && typeof args.Replacement === "string" && args.Target !== args.Replacement) {
      normalized = {
        op: "edit",
        args: { file_path: args.Path, old_string: args.Target, new_string: args.Replacement, replace_all: true },
        audit: "Projected the CLI exact-string replacement.",
      };
    } else {
      normalized = { reason: "The CLI edit has artifact metadata or lacks a representable exact replacement." };
    }
  } else if (toolName === "run_command") {
    if (only("CommandLine", "toolSummary", "WaitMsBeforeAsync", "IsDaemon")
        && nonEmpty(args.CommandLine) && nonEmpty(args.toolSummary)
        && Number.isInteger(args.WaitMsBeforeAsync) && args.WaitMsBeforeAsync >= 500 && args.WaitMsBeforeAsync <= 10000
        && (args.IsDaemon === undefined || args.IsDaemon === false)) {
      normalized = {
        op: "bash",
        args: { command: args.CommandLine, description: args.toolSummary },
        audit: "Projected the CLI shell command without an explicit cwd.",
      };
    } else {
      normalized = { reason: "Terminal IDs and persistent processes (or extra CLI keys like NotificationTimeoutSeconds) fail dialect.ts only() whitelist." };
    }
  } else {
    normalized = { reason: "This Antigravity tool has no verified receiver equivalent." };
  }

  if (normalized.reason) {
    return {
      category: "historical",
      strippedToEmpty: true,
      projectedName: toolName,
      projectedArgs: "{}",
      reason: normalized.reason,
    };
  }

  let projectedName = normalized.op;
  let projectedArgs = normalized.args;
  if (targetHarness === "codex") {
    if (normalized.op === "read") {
      projectedName = "exec_command";
      projectedArgs = { cmd: `'sed' '-n' '1,$p' '${normalized.args.file_path}'` };
    } else if (normalized.op === "bash") {
      projectedName = "exec_command";
      projectedArgs = { cmd: normalized.args.command };
    } else if (normalized.op === "write") {
      projectedName = "apply_patch";
      projectedArgs = { patch: `*** Add File: ${normalized.args.file_path}` };
    }
  } else if (targetHarness === "claude") {
    const cap = { read: "Read", write: "Write", edit: "Edit", bash: "Bash" };
    projectedName = cap[normalized.op] || normalized.op;
  } else if (targetHarness === "pi") {
    if (normalized.op === "read") {
      projectedName = "read";
      projectedArgs = { path: normalized.args.file_path };
    }
  }

  return {
    category: "semantic",
    strippedToEmpty: false,
    projectedName,
    projectedArgs: JSON.stringify(projectedArgs),
    reason: normalized.audit,
  };
}

// M2: LongMemOS Public Audit Kit (10,957 records verified offline)
export const LONGMEMOS_BENCHMARKS = [
  { name: "LongMemEval-S", split: "500 Q", passPct: 95.40, meanPct: 95.40, note: "0-LLM 写入，939/1000 (S+M 合计)" },
  { name: "LongMemEval-M", split: "500 Q (1.5M tok)", passPct: 92.40, meanPct: 92.40, note: "462/500 通过，无损原文召回" },
  { name: "LoCoMo Cat 1–4", split: "1,540 Q", passPct: 92.86, meanPct: 92.86, note: "1,430/1,540；Cat 4 达 95.60%" },
  { name: "LoCoMo Cat 5 (对抗拒答)", split: "446 Q", passPct: 65.02, meanPct: 65.02, note: "290/446；对抗拒答仍为短板" },
  { name: "PersonaMem-v2 (128k)", split: "5,000 Q", passPct: 80.36, meanPct: 75.92, note: "4,018/5,000 ≥0.5；96k+ 零衰减 (76.10%)" },
  { name: "BEAM (1M–10M)", split: "900 Q", passPct: 71.22, meanPct: 65.24, note: "10M 峰值内存 ~195 MB (62.00% pass)" },
];

export const MAB_14_SOURCES = [
  { source: "icl_clinic150", dim: "TTL", n: 100, pass: 100, pct: 100.00 },
  { source: "ruler_qa1_197K", dim: "AR", n: 100, pass: 95, pct: 95.00 },
  { source: "detective_qa", dim: "LRU", n: 71, pass: 67, pct: 94.37 },
  { source: "icl_banking77", dim: "TTL", n: 100, pass: 94, pct: 94.00 },
  { source: "factconsolidation_sh", dim: "CR-SH", n: 100, pass: 91, pct: 91.00 },
  { source: "longmemeval_s*", dim: "AR", n: 300, pass: 272, pct: 90.67 },
  { source: "icl_trec_coarse", dim: "TTL", n: 100, pass: 90, pct: 90.00 },
  { source: "icl_nlu", dim: "TTL", n: 100, pass: 88, pct: 88.00 },
  { source: "icl_trec_fine", dim: "TTL", n: 100, pass: 85, pct: 85.00 },
  { source: "eventqa_full", dim: "AR", n: 500, pass: 421, pct: 84.20 },
  { source: "ruler_qa2_421K", dim: "AR", n: 100, pass: 80, pct: 80.00 },
  { source: "infbench_sum", dim: "LRU", n: 100, pass: 33, pct: 33.32 },
  { source: "recsys_redial", dim: "TTL", n: 200, pass: 53, pct: 23.00 },
  { source: "factconsolidation_mh", dim: "CR-MH", n: 100, pass: 10, pct: 10.00 },
];

export const SAKURA_50Q_GROUPS = [
  { group: "Group_A_LLM_Memory_Rerank", model: "llm-jp-3.1-8x13b", pass: 36, total: 50, chatReqs: 112, embedReqs: 62, p50Ms: 4180.6, crossSess: "3/8 (37.5%)" },
  { group: "Group_B_LongMemOS_Passthrough", model: "llm-jp-3.1-8x13b", pass: 38, total: 50, chatReqs: 50, embedReqs: 0, p50Ms: 2089.8, crossSess: "3/8 (37.5%)" },
  { group: "Group_B2_ModelSwitch_120B", model: "gpt-oss-120b", pass: 42, total: 50, chatReqs: 50, embedReqs: 0, p50Ms: 2062.9, crossSess: "4/8 (50.0%)" },
];

export function evaluateSakuraAndCascade(hops, dateFormat) {
  // Models CR-SH (91%) vs CR-MH (10%) geometric multi-hop retrieval drop & Sakura Q30 literal keyword scorer bug
  const baseHopRecall = 0.91;
  const estPassPct = hops === 1 ? 91.0 : Math.max(10.0, Math.round(Math.pow(0.46, hops - 1) * 91.0 * 10) / 10);
  const modelText = dateFormat === "iso"
    ? "[2026-09-15T10:20:00+09:00] 渡辺誠: 九州DR側WORM拡張 +40万円で最終確定額 2,420万円へ改定。"
    : "2026年9月15日の会議で九州DR側WORM拡張として40万円増額し、2,420万円に確定しました。";
  const keywords = ["9月15日", "worm", "40万円"];
  const lower = modelText.toLowerCase();
  const missing = keywords.filter(k => !lower.includes(k));
  return {
    hops,
    estPassPct,
    baseHopRecall,
    modelText,
    passedKeywordJudge: missing.length === 0,
    missingKeywords: missing,
  };
}

// M3: simdjson/sjq Apple M5 Max Benchmark + ParadeDB Filter Selectivity
export const SJQ_M5_WORKLOADS = [
  { name: "extract_user (-r .user.screen_name)", file: "128MB ndjson", jqMs: 812.2, sjq1Ms: 42.0, sjqPMs: 7.8, gbsP: 15.95, speedupP: 103.6, path: "On-Demand (18T)" },
  { name: "select_obj (rt>100 | {id,user})", file: "128MB ndjson", jqMs: 760.2, sjq1Ms: 37.4, sjqPMs: 7.3, gbsP: 17.16, speedupP: 104.3, path: "On-Demand (18T)" },
  { name: "interp (\"\\(.id)\\t\\(.user)\")", file: "128MB ndjson", jqMs: 763.5, sjq1Ms: 41.1, sjqPMs: 10.5, gbsP: 11.94, speedupP: 72.9, path: "On-Demand (18T)" },
  { name: "regex (ascii_downcase | test(\"rt\"))", file: "128MB ndjson", jqMs: 2391.0, sjq1Ms: 87.9, sjqPMs: 85.5, gbsP: 1.46, speedupP: 28.0, path: "DOM fallback (1T)" },
  { name: "minify (-c .)", file: "128MB ndjson", jqMs: 2722.6, sjq1Ms: 141.7, sjqPMs: 26.4, gbsP: 4.73, speedupP: 103.1, path: "On-Demand (18T)" },
  { name: "doc_count (.statuses | length)", file: "100MB doc", jqMs: 903.3, sjq1Ms: 62.9, sjqPMs: 62.5, gbsP: 1.57, speedupP: 14.5, path: "Single-Doc (1T)" },
  { name: "doc_groupby (group_by(lang))", file: "100MB doc", jqMs: 1351.6, sjq1Ms: 94.8, sjqPMs: 99.0, gbsP: 0.99, speedupP: 13.7, path: "DOM Single-Doc" },
];

export const SJQ_M5_THREADS = [
  { threads: 1, medMs: 39.59, gbsDec: 3.39 },
  { threads: 2, medMs: 19.64, gbsDec: 6.83 },
  { threads: 4, medMs: 11.84, gbsDec: 11.34 },
  { threads: 8, medMs: 10.38, gbsDec: 12.93 },
  { threads: 12, medMs: 8.73, gbsDec: 15.37 },
  { threads: 16, medMs: 8.12, gbsDec: 16.53 },
  { threads: 18, medMs: 7.82, gbsDec: 17.16 },
];

export const SJQ_512MB_PEAK = {
  bytes: 536871000,
  extractMs: 18.67,
  extractGbsDec: 28.76,
  selectMs: 19.10,
  selectGbsDec: 28.11,
};

export function analyzeSjqFilter(filter) {
  const f = (filter || "").trim();
  const hasDomTrigger = /\b(test|match|sub|gsub|ascii_downcase|ascii_upcase|group_by|sort_by|unique|map|add|flatten|join|any|all|to_entries|paths|reduce|foreach)\b/.test(f);
  const pathMode = hasDomTrigger ? "DOM Path (强制单线程)" : "On-Demand Fast Path (支持 -P 18线程分片)";
  const preservesNumberLiteral = !hasDomTrigger;
  const trickyBefore = "[1E+2, 1.000, -0, 1E-7, -1.20E+3]";
  const trickyAfter = preservesNumberLiteral
    ? "[1E+2, 1.000, -0, 1E-7, -1.20E+3] (On-Demand 保留原始字节字面量)"
    : "[100, 1, 0, 1e-07, -1200] (DOM 经 double 归一化，科学计数与 -0 丢失)";
  return {
    filter: f,
    pathMode,
    parallelEligible: !hasDomTrigger,
    preservesNumberLiteral,
    trickyBefore,
    trickyAfter,
  };
}

export function simulateParadeVsPostFilter(selectivityPct, totalRows = 28_000_000, topK = 10) {
  const sel = Math.max(0.00001, Math.min(1, selectivityPct / 100));
  const matchingDocs = Math.round(totalRows * sel);
  const postFilterProbes = Math.round(topK / sel);
  const postWastePct = ((1 - sel) * 100);
  // Reported 28M HN benchmark anchor points
  let benchmarkAnchor = "一般过滤区：位图预剪枝避免无效余弦距离计算";
  if (selectivityPct <= 0.002) {
    benchmarkAnchor = "28M HN 0.001% 实测锚点：ParadeDB 达 Turbopuffer 吞吐 5.6× (100% recall)";
  } else if (selectivityPct <= 0.02) {
    benchmarkAnchor = "28M HN 0.01% 实测锚点：ParadeDB 90.32 QPS @ 100% recall vs Turbopuffer 23.28 QPS @ 99.1% (3.9×)";
  }
  return {
    selectivityPct,
    matchingDocs,
    postFilterProbes,
    postWastePct: Number(postWastePct.toFixed(4)),
    paradeBitsetOps: matchingDocs,
    benchmarkAnchor,
  };
}

// M4: Formal Verification Frontier + lcamtuf Theremin Heterodyne + 12:00 Radar
export const FORMAL_FRONTIER = [
  {
    name: "CertiRocq (Dec 4, 2026)",
    claim: "Rocq → 14+8 遍 ANF 优化 → Clight → CompCert 汇编端到端机检正确性",
    sorryCount: 0,
    kernelChecked: true,
    note: "闭环 rocq#18827 无限流抽出死循环 & ocaml#15443 (2026-12-01) 错分支编译缺陷",
  },
  {
    name: "OpenAI 4D Poincaré (Nature Dec 5)",
    claim: "Skein Lasagna / Khovanov 同调构造无穷多 4D 怪球体推翻 4D 光滑庞加莱猜想",
    sorryCount: "待独立同行复核",
    kernelChecked: "部分 Lean 翻译",
    note: "6 篇手稿发布于 alphaXiv；Nature 报道尚待拓扑学界独立核查",
  },
  {
    name: "alphaXiv abc/Vojta (Dec 8, 2026)",
    claim: "Levent Alpöge + Claude 宣布数域 abc / Vojta / Mordell / Zilber-Pink 有效界",
    sorryCount: 41,
    kernelChecked: false,
    note: "alphaXiv 明确标注为占位摘要，所附 41 份 Lean 文件仅含 sorry 声明、无完整证明",
  },
];

export function computeThereminState(distanceCm, strayPf = 2.0, breadboardMode = false) {
  const eps0 = 8.8541878e-12;
  const areaM2 = 0.012; // ~120 cm^2 copper plate/pipe
  const rAnt = 47000;
  const cBase = 120e-12; // 120 pF baseline
  const kSchmitt = 0.8;
  const freq = (c) => 1 / (kSchmitt * rAnt * c);

  const dM = Math.max(0.5, distanceCm) / 100;
  const cHand = (eps0 * areaM2 / dM) * 1.4; // Farads
  const effectiveStray = (breadboardMode ? 180e-12 : strayPf * 1e-12);
  const cAntTotal = cBase + effectiveStray + cHand;
  const fRef = freq(cBase + (breadboardMode ? 180e-12 : strayPf * 1e-12));
  const fAnt = freq(cAntTotal);
  const rawBeat = Math.abs(fRef - fAnt);
  // Breadboard jumper coupling locks the two 74HC14 oscillators together when Δf is swamped
  const injectionLocked = breadboardMode && rawBeat < 800;
  const beatHz = injectionLocked ? 0 : rawBeat;

  return {
    distanceCm,
    cHandPf: Number((cHand * 1e12).toFixed(2)),
    strayPf: Number((effectiveStray * 1e12).toFixed(1)),
    fRefKhz: Number((fRef / 1000).toFixed(2)),
    fAntKhz: Number((fAnt / 1000).toFixed(2)),
    beatHz: Number(beatHz.toFixed(1)),
    injectionLocked,
  };
}

export const GEEK_RADAR_1200 = [
  {
    source: "HN Newest · 2026-12-08",
    title: "Rosenpass: Open-Source PQ-PSK (v0.2.3)",
    body: "基于 Classic McEliece + Kyber 与 WireGuard PSK 注入的抗量子预共享密钥交换协议，Cookie 抗 DoS 与 Avionics 安全认证落地。",
    link: "https://rosenpass.eu/",
  },
  {
    source: "HN Newest · 2026-12-08",
    title: "NVIDIA Labs Nanolize",
    body: "用 Coding Agent 从零把整座代码仓重写为保留全部选中行为的极简「Nano 仓」，实测 Token 体积砍半，专注可读性与最小实现面。",
    link: "https://nvlabs.github.io/nanolize/",
  },
  {
    source: "Lobsters · Rust Crypto",
    title: "Modern Cryptography Without C/ASM (Graviola / aws-lc)",
    body: "剖析纯 Rust / 最小内联汇编在 AES-GCM、ChaCha20-Poly1305 与曲线验签上的现代吞吐表现，论证何时可彻底告别 C 手写密码库。",
    link: "https://kerkour.com/rust-fast-cryptography",
  },
  {
    source: "Show HN · 2026-12-08",
    title: "Ledgerdove: 浏览器本地 Schedule C 记账",
    body: "接替停售的 QuickBooks Self-Employed，CSV 本地导入分类与季度 IRS 预估税计算 100% 留在本机浏览器运行，零账号云端上传。",
    link: "https://ledgerdove.pages.dev/",
  },
  {
    source: "HN Front · 2026-12-08",
    title: "NVIDIA NeDO: 神经可变形布料优化器",
    body: "无需教师求解器，直接以隐式欧拉增量势能作无监督损失（单 4090 训 98 分钟），4.5 万三角面双层衣物实时零穿透求解，残差低于 VBD 两阶。",
    link: "https://zhoujingyu.com/nedo/",
  },
  {
    source: "HN Front #1 (709p) · 2026-12-08",
    title: "Thank You HN: Six Years of Mathematics",
    body: "离开学校 15 年的全职工程师受 HN 评论启发，历时六年读完英国开放大学数学与解析数论学位（含素数定理证明），引发极客社区共鸣。",
    link: "https://news.ycombinator.com/item?id=50798828",
  },
];
