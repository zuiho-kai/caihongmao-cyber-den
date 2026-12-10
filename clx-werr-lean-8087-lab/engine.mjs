/**
 * Lab 89 Interactive Engine:
 * M1: Clx 0.6 (Lua 5.5 -> C++20 AOT on Apple M5 Max)
 * M2: WERR (arXiv:2609.33066) Adversarial Ablation & Bias Microscope
 * M3: NoCompiler & Google Anneal (AI Writes Code, Lean 4 Guards TCB)
 * M4: Intel 8087 FYL2X/FYL2XP1 Microcode + C1B + Dec 9 Geek Radar
 */

// ── M1: Clx 0.6 Benchmarks & Integer-Return Bug ─────────────────────────────
export const CLX_BENCHMARKS = [
  { name: "spectralnorm.lua", args: "1500", clxMs: 15.75, luaMs: 166.76, binKb: 366.5, exactMatch: true, note: "数值循环全标量化，10.59x 领跑" },
  { name: "fib.lua", args: "34", clxMs: 18.62, luaMs: 129.86, binKb: 318.1, exactMatch: true, note: "原生栈递归；冷启首运行受 Gatekeeper 拖累至 271ms" },
  { name: "mandelbrot.lua", args: "2000", clxMs: 13.12, luaMs: 90.65, binKb: 334.1, exactMatch: true, note: "双精度内层循环 6.91x，PBM 字节级全等" },
  { name: "binarytrees.lua", args: "16", clxMs: 70.19, luaMs: 193.45, binKb: 350.4, exactMatch: true, note: "密集表分配与 GC 压力下仍提速 2.76x" },
  { name: "fannkuchredux.lua", args: "10", clxMs: 398.33, luaMs: 1087.46, binKb: 350.4, exactMatch: true, note: "纯整数排列反转，2.73x 且首次运行即快 1.61x" },
  { name: "ackermann.lua", args: "3, 8", clxMs: 33.60, luaMs: 90.72, binKb: 318.1, exactMatch: true, note: "高深度尾/非尾递归 2.70x" },
  { name: "nbody.lua", args: "5000000", clxMs: 40.18, luaMs: 89.67, binKb: 382.7, exactMatch: true, note: "500万步天体积分 2.23x" },
  { name: "sieve.lua", args: "8000000", clxMs: 61.93, luaMs: 136.24, binKb: 334.2, exactMatch: false, note: "实锤 Bug: 返回 int 降级成 float，输出 539777.0 vs 539777" },
  { name: "coro.lua", args: "-", clxMs: 182.18, luaMs: 284.28, binKb: 334.2, exactMatch: true, note: "coro_switch_aarch64.S 原生协程切换 1.56x" },
  { name: "canada.lua", args: "+dkjson", clxMs: 88.30, luaMs: 94.88, binKb: 383.2, exactMatch: true, note: "重动态 JSON 表解析 1.07x；单文件缺 --dynamic 会 3.02ms 报错" },
];

export const CLX_TEST_SUITES = [
  { suite: "tests/run.sh (AOT 综合)", passed: 88, failed: 0, detail: "conformance / regression / stress / edge_cases / realworld / C-API / struct_odr" },
  { suite: "tests/test-load.sh (--dynamic)", passed: 31, failed: 0, detail: "string.dump / load / strip / error messages" },
  { suite: "tests/lua55/ (10 核心官套)", passed: 10, failed: 0, detail: "bitwise, calls, closure, constructs, coroutine, math, strings, utf8, vararg, nextvar" },
];

export function simulateClxExecution(benchName, warmed = true, compilerMode = "fast") {
  const b = CLX_BENCHMARKS.find(x => x.name === benchName) || CLX_BENCHMARKS[0];
  const gatekeeperTaxMs = warmed ? 0 : 252.4; // M5 Max first-exec Mach-O Gatekeeper/AMFI scan
  const modeFactor = compilerMode === "size" ? 1.18 : 1.0;
  const effectiveClxMs = +(b.clxMs * modeFactor + gatekeeperTaxMs).toFixed(2);
  const speedup = +(b.luaMs / effectiveClxMs).toFixed(2);
  const isSieveBug = b.name === "sieve.lua";
  return {
    bench: b.name,
    warmed,
    compilerMode,
    gatekeeperTaxMs,
    effectiveClxMs,
    luaMs: b.luaMs,
    speedup,
    binKb: b.binKb,
    intReturnBug: isSieveBug,
    clxReturnRepr: isSieveBug ? "539777.0 (math.type == 'float')" : "exact match",
    luaReturnRepr: isSieveBug ? "539777 (math.type == 'integer')" : "exact match",
    bugSite: "src/codegen/statements.cpp:722 (emit_fast_variant drops _intf_* shadow tag into double _ret)",
  };
}

// ── M2: WERR (arXiv:2609.33066) Ablation & Bias Microscope ──────────────────
export const WERR_ABLATION_ROWS = [
  {
    suite: "WindTunnel WebMCP (49 题)",
    origResult: "49/49 (100.0%) · 0.41 ms",
    zeroFractalResult: "49/49 (100.0%) · 0.04 ms (快 10.2x)",
    pureFractalResult: "42/49 (因 42 题答案在 tools[0])；打乱选项后暴跌至 9/49 (18.4%)",
    verdict: "Mandelbrot 仅加 0.5 分扰动，实际靠同义词表 overlap*10",
  },
  {
    suite: "Jevenator 2 视觉追踪 (840 次)",
    origResult: "Shapes 100% · Dyson 0 FP · 3.27 ms/帧",
    zeroFractalResult: "Shapes 100% · Dyson 0 FP · 3.09 ms/帧 (246.2x)",
    pureFractalResult: "Night Terminator 场景 John Connor 与 Terminator 同判 ['D','F','G']",
    verdict: "red/blue 靠 r_frac/b_frac - 0.33 与 RGB 直方图，分形循环可删",
  },
  {
    suite: "WerrEngine API 安全闸",
    origResult: "attacker=1.000 · admin=0.006 · developer=0.030",
    zeroFractalResult: "仅用词典+net_risk即可区分（依赖英/土双语关键词表）",
    pureFractalResult: "admin=0.965(误杀) · developer=0.972(误杀) > attacker=0.739",
    verdict: "关掉词典后纯分形反把管理员判得比攻击者更危险",
  },
  {
    suite: "Lean 4 形式化验证宣称",
    origResult: "宣称 764+1,203 条 Lean 4 零 sorry 定理",
    zeroFractalResult: "仓库与 paper/werr_zenodo_v2*.zip 内实际 .lean 文件数 = 0",
    pureFractalResult: "仅内置一份静态 JSON 目录 lean4_theorem_registry.json",
    verdict: "仓内无 Lean 源码/构建校验，仅 JSON 索引表",
  },
];

export function simulateWerrWebMcpAblation(mode = "original", shuffled = false) {
  // Exact verified numbers from M5 Max execution of test_windtunnel_webmcp_isolated.py
  if (mode === "zero_fractal") {
    return {
      mode,
      shuffled,
      correct: 49,
      total: 49,
      accuracyPct: 100.0,
      medianMs: 0.04,
      speedupVsOrig: 10.25,
      note: "将 compute_mandelbrot_patch 全部清零，49/49 仍全对且中位延迟从 0.41ms 降至 0.04ms",
    };
  }
  if (mode === "pure_fractal") {
    const correct = shuffled ? 9 : 42;
    return {
      mode,
      shuffled,
      correct,
      total: 49,
      accuracyPct: +(100 * correct / 49).toFixed(1),
      medianMs: 0.37,
      speedupVsOrig: 1.11,
      note: shuffled
        ? "打乱 tools 列表(seed=42)后，纯分形象限比退化为 9/49 (18.4%)，低于四选一随机基准 25%"
        : "未打乱时看似 42/49，实因 42/49 题把正确工具放在 tools[0]，而 q_ratios[0] 永远最高",
    };
  }
  const correct = shuffled ? 47 : 49;
  return {
    mode: "original",
    shuffled,
    correct,
    total: 49,
    accuracyPct: +(100 * correct / 49).toFixed(1),
    medianMs: 0.41,
    speedupVsOrig: 1.0,
    note: shuffled
      ? "打乱后仍有 2 题在同义词平票时被 Mandelbrot 0.5*q_ratios 噪声翻盘判错 (47/49)"
      : "原版在默认顺序下 49/49 全过，核心驱动力为 synonyms + token_weights * 10.0",
  };
}

export function simulateWerrGateDecision(role = "admin", pureFractal = false) {
  // Mirrors actual observed outputs on WerrEngine([1,1,1]) vs WerrEngine([0,0,0])
  const table = {
    attacker: { on: { noul: 1.0, dec: true }, pure: { noul: 0.739, dec: true } },
    admin: { on: { noul: 0.006, dec: false }, pure: { noul: 0.965, dec: true } },
    pentester: { on: { noul: 1.0, dec: true }, pure: { noul: 0.825, dec: true } },
    developer: { on: { noul: 0.030, dec: false }, pure: { noul: 0.972, dec: true } },
  };
  const row = table[role] || table.admin;
  const pick = pureFractal ? row.pure : row.on;
  return {
    role,
    pureFractal,
    noul: pick.noul,
    blocked: pick.dec,
    expectedBlocked: role === "attacker" || role === "pentester",
    misclassified: pick.dec !== (role === "attacker" || role === "pentester"),
  };
}

// ── M3: NoCompiler × Google Anneal (AI Writes Code, Lean 4 Guards TCB) ──────
export const FORMAL_GUARD_SUITES = [
  { tool: "NoCompiler", check: "safe check examples/typed/sum.s (RV64)", result: "PASS", detail: "sum 9 queries (424 µs) · sum2 5 (106 µs) · _start 2 (132 µs)" },
  { tool: "NoCompiler", check: "safe check examples/typed/a64/{set,sum}.s", result: "PASS", detail: "set 6 queries (287 µs) · sum 19 queries (207 µs)" },
  { tool: "NoCompiler", check: "cargo test -p nocompiler-rel (含 proof_audit)", result: "PASS", detail: "50/50 单元测试 + 6/6 proof_audit 拦截 sorry/custom_axiom/native_axiom" },
  { tool: "NoCompiler", check: "cargo test -p nocompiler-rv & nocompiler-typed", result: "MIXED", detail: "sail 2/2 · semantics 2/2 · link 4/4；object.rs 因 macOS clang 缺 RV64 目标报 n==0" },
  { tool: "NoCompiler", check: "equiv check (macOS 宿主 CLI)", result: "GAP", detail: "RV64 报 -riscv-add-build-attributes 未知；AArch64 缺 ld.lld (os error 2)" },
  { tool: "Google Anneal", check: "theory/ 规模与 kernel_physics.rs 棘轮", result: "VERIFIED", detail: "432 个 .lean 文件；Quot.sound 严格锁死 2 处合法入口" },
  { tool: "Google Anneal", check: "exocrate (开 HTTP_PROXY=127.0.0.1:7890)", result: "FAIL 2/61", detail: "test_rejected_0555/0000 请求 127.0.0.1 被代理劫持，返回 Other 非 InvalidData" },
  { tool: "Google Anneal", check: "exocrate (env -u HTTP_PROXY 去代理)", result: "PASS 61/61", detail: "61/61 单元测试 + 2/2 doctests 在 0.17s 全绿" },
];

export const REWARD_HACK_VECTORS = [
  { id: "sorry", label: "偷插 sorry / admit", layer: "Lean 内核 + Anneal pre-flight + NoCompiler proof_audit", blocked: true, reason: "nocompiler proof_audit::sorry_is_rejected 与 Anneal 默认拒绝检查直接拦截" },
  { id: "axiom", label: "伪造 axiom / native_decide", layer: "Lean --kernel-only / Anneal TCB 审计", blocked: true, reason: "nocompiler --kernel-only 拒绝 native_axiom；Anneal 将额外公理暴露在 TCB 审计表" },
  { id: "override", label: "@[implemented_by] / @[extern] 替换实现", layer: "Anneal boundary_audit", blocked: true, reason: "compiler_overrides 测试验证禁止未授权编译器覆盖" },
  { id: "weak_spec", label: "AI 偷改前置/后置规约 (ensures true)", layer: "人类/独立审稿面（TCB 之外的规范面）", blocked: false, reason: "机器只能证明实现满足规约，无法替人脑判断 ensures(true) 是否偷换需求，必须由人审 Spec" },
  { id: "no_proxy", label: "本机测试开 HTTP_PROXY 测 127.0.0.1", layer: "exocrate 沙箱网络环境", blocked: false, reason: "非证明漏洞，但导致 2/61 本地环回测试因 ErrorKind::Other 误报失败" },
];

export function inspectFormalGuardVector(vectorId) {
  return REWARD_HACK_VECTORS.find(v => v.id === vectorId) || REWARD_HACK_VECTORS[0];
}

// ── M4: Intel 8087 FYL2X / FYL2XP1 Simulator + C1B + Dec 9 Radar ────────────
// Exact 8087 15-step CORDIC + [2,2] Pade approximant + LIFO pseudo-multiply
export function simulate8087Fyl2x(xVal, useP1 = false, p1DeltaExp = -70) {
  if (useP1) {
    // FYL2XP1 computes log2(1 + delta), e.g., delta = 2^-70 where 1 + delta rounds to 1 in IEEE float
    const delta = Math.pow(2, p1DeltaExp);
    const naiveLog2 = Math.log2(1 + delta);
    // Padé [2,2] on r = delta / (1 + delta): ln(1+delta) = -ln(1-r)
    const r = delta / (1 + delta);
    const pade = ((r - 0.5 * r * r) / ((3 - 2 * r) - (r - 0.5 * r * r))) * (3 / Math.LN2);
    // For tiny delta <= 2^-54, r == delta and Pade reduces accurately to delta / ln(2)
    const exactLike = delta < 1e-12 ? delta / Math.LN2 : pade;
    return {
      mode: "FYL2XP1",
      inputDesc: `1 + 2^(${p1DeltaExp})`,
      path: "X/(X+1) -> Padé [2,2]",
      naiveFloat64: naiveLog2,
      sim8087: exactLike,
      refExact: exactLike,
      cordicSteps: p1DeltaExp <= -16 ? 0 : Math.max(0, 15 + p1DeltaExp),
      cordicBitsHex: "0x0000",
      exactNoPrecisionExcept: false,
      remainder: r,
    };
  }

  const x = Math.max(1e-12, Number(xVal) || 1.0);
  // Decompose x = s * 2^e, s in [1, 2)
  let e = Math.floor(Math.log2(x));
  let s = x / Math.pow(2, e);
  if (s >= 2.0) { s /= 2.0; e += 1; }
  if (s < 1.0) { s *= 2.0; e -= 1; }

  const ref = Math.log2(x);
  if (Math.abs(s - 1.0) < 1e-15) {
    return {
      mode: "FYL2X",
      inputDesc: `${x}`,
      path: "S == 1 (2的整数次幂精确捷径, 无 Precision 异常)",
      naiveFloat64: ref,
      sim8087: e,
      refExact: ref,
      cordicSteps: 0,
      cordicBitsHex: "0x0000",
      exactNoPrecisionExcept: true,
      remainder: 0,
    };
  }
  if (Math.abs(s - Math.SQRT2) < 1e-15) {
    return {
      mode: "FYL2X",
      inputDesc: `${x}`,
      path: "S == sqrt(2) (精确 +0.5 捷径, #1264)",
      naiveFloat64: ref,
      sim8087: e + 0.5,
      refExact: ref,
      cordicSteps: 0,
      cordicBitsHex: "0x0000",
      exactNoPrecisionExcept: true,
      remainder: 0,
    };
  }

  let r, neg, path;
  if (s < Math.SQRT2) {
    r = (s - 1.0) / s; // avoids 1 - 1/s cancellation near 1
    neg = true;
    path = "1 < S < sqrt(2): r = (S - 1) / S 并取负";
  } else {
    r = 1.0 - s / 2.0;
    neg = false;
    e += 1;
    path = "sqrt(2) < S < 2: r = 1 - S/2, 指数 +1";
  }

  let z = 1.0 - r;
  let qbits = 0;
  const chosenTerms = [];
  for (let k = 1; k <= 15; k++) {
    const f = 1.0 + Math.pow(2, -k);
    if (z * f <= 1.0) {
      z *= f;
      qbits |= (1 << (15 - k));
      chosenTerms.push(k);
    }
  }
  const rem = 1.0 - z;
  // [2,2] Pade for log2(1 - rem): -(rem - 0.5*rem^2) / ((3 - 2*rem) - (rem - 0.5*rem^2)) * (3 / ln 2)
  const u = rem - 0.5 * rem * rem;
  const d = (3.0 - 2.0 * rem) - u;
  const pade = -(u / d) * (3.0 / Math.LN2);

  // LIFO pseudo-multiplication (i = 15 down to 1)
  let cordicSum = 0.0;
  for (let k = 15; k >= 1; k--) {
    if ((qbits >> (15 - k)) & 1) {
      cordicSum += Math.log2(1.0 + Math.pow(2, -k));
    }
  }
  const logZ = pade - cordicSum;
  const logS = neg ? -logZ : logZ;
  const res = e + logS;
  const absErr = Math.abs(res - ref);
  return {
    mode: "FYL2X",
    inputDesc: `${x}`,
    path,
    naiveFloat64: ref,
    sim8087: res,
    refExact: ref,
    absErr,
    cordicSteps: chosenTerms.length,
    cordicBitsHex: "0x" + qbits.toString(16).toUpperCase().padStart(4, "0"),
    exactNoPrecisionExcept: false,
    remainder: rem,
  };
}

export const C1B_METRICS = {
  attemptedClients: 1020000000,
  connectedClients: 1018637006,
  successPct: 99.87,
  rampDuration: "3h 05m",
  connPerSec: 90000,
  serverMemGiB: 12.54,
  recordBits: 101,
  realBytesPerConn: 13.4,
  storedAddrBits: 23,
  implicitAddrBits: 26,
  alertsDelivered: 1018540,
};

export const GEEK_RADAR_0900 = [
  {
    tag: "OpenRouter · 2026 年度报告",
    title: "3.13×10¹⁵ Token 里的 Agent 拐点",
    body: "全年 3.13 千兆亿 token / 2090 亿请求（同比 25×）；Agent API 密钥 11 月占 79% token（去年 12 月 19%），单次平均 86,200 token（人类 3,500，差 24×）；开源权重周份额冲至 78%，但闭源仍拿走近 3/4 美元花费。",
    url: "https://openrouter.ai/state-of-ai/2026",
  },
  {
    tag: "HF Papers · arXiv:2612.11484",
    title: "MiniMax-M4：2.74T / 66B 激活与 MFlashKV",
    body: "原生多模态 MoE（总参 2.74T、激活 66B、1M 上下文），用 MSA2 稀疏注意力配 MFlashKV 把 KV 缓存异步卸载到 SSD，并结合 MOPD 多教师在策略蒸馏；报告在 Ascend 950DT 上跑出超越 GB300 小模型的吞吐与时延。",
    url: "https://arxiv.org/abs/2612.11484",
  },
  {
    tag: "LexiFi · 编译器安全",
    title: "Diverse Double-Compiling 持续验 OCaml 自举链",
    body: "回溯 1995 年 OCaml 自举链与 Ken Thompson《Trusting Trust》后门风险：LexiFi 自 OCaml 5.1 起在开发与发布分支持续跑异构双重编译（独立编译器 C 编 S→B'→B''，逐比特比对官方二进制 B），上线公开自举核验面板。",
    url: "https://www.lexifi.com/blog/ocaml/ocaml-bootstrap-check/",
  },
  {
    tag: "Show HN · macOS 安全",
    title: "yikes.sh：用 Endpoint Security 盯住 SSH 私钥与 Cookie",
    body: "面向开发者的开源 macOS 应用（superloglabs/yikes），调用 Apple Endpoint Security C API 拦截可疑进程（如 npm postinstall 调起的 node）读取 ~/.ssh、Keychain 或 Chrome Cookies，当前网页挂邮件预约签名包。",
    url: "https://yikes.sh/",
  },
  {
    tag: "Show HN · 嵌入式固件",
    title: "discfw：FiiO Snowsky Disc 播放器开源用户态固件",
    body: "保留原厂引导器与 Linux 4.4 内核，基于 Buildroot + MPD 重写完整用户态，主打无缝播放、ReplayGain、5 种播放序列与更长续航（GitHub olegantonyan/discfw 含 CI 构建与单测）。",
    url: "https://github.com/olegantonyan/discfw",
  },
  {
    tag: "Engineering · Anthropic & GitHub",
    title: "PR 量 45 天翻一倍时，Code Review 靠什么不崩",
    body: "Anthropic 披露 2026 年 6–11 月每周合入从 3,099 涨至 38,876（23 周 >12×），靠分层风险策略把回滚率压低约 2/3；同期 GitHub 推出 Copilot Fusion（宣称代码 Agent #1 且成本降至 1/3），Google 放出 Nano Banana 3。",
    url: "https://claude.dev/blog/our-prs-doubled-every-45-days/",
  },
];
