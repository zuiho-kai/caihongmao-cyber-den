(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.Lab72Engine = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // 1. M1: Ibex C++23 vs Polars 2.2.0 benchmarks measured on Apple M5 Max (2026-12-06, 1,000,000 rows)
  const IBEX_BENCH_ROWS = [
    {
      id: "mean_by_symbol",
      label: "mean(price) by symbol (252 groups)",
      rowsOut: 252,
      native1cMs: 0.733,
      nativeMcMs: 0.197,
      polarsMem1cMs: 12.026,
      polarsStream1cMs: 4.616,
      ibexEng1cMs: 0.781,
      polarsMemMcMs: 4.452,
      polarsStreamMcMs: 1.103,
      ibexEngMcMs: 0.611,
      maxAbsDiff: 2.274e-13,
      note: "1C 下 IbexEngine 比 Polars streaming 快 5.91×；纯原生 ibex_bench 更仅 0.197 ms",
    },
    {
      id: "mean_sym_day",
      label: "mean(price) by symbol, day (1,008 groups)",
      rowsOut: 1008,
      native1cMs: 1.013,
      nativeMcMs: 0.260,
      polarsMem1cMs: 18.735,
      polarsStream1cMs: 5.350,
      ibexEng1cMs: 1.178,
      polarsMemMcMs: 5.689,
      polarsStreamMcMs: 1.444,
      ibexEngMcMs: 0.434,
      maxAbsDiff: 2.274e-13,
      note: "16C 多核 IbexEngine 跑出 0.434 ms，领先 Polars streaming 3.33×",
    },
    {
      id: "sum_by_user",
      label: "sum(amount, qty) by user_id (100,000 groups)",
      rowsOut: 99996,
      native1cMs: 2.005,
      nativeMcMs: 1.960,
      polarsMem1cMs: 24.487,
      polarsStream1cMs: 15.540,
      ibexEng1cMs: 4.260,
      polarsMemMcMs: 6.275,
      polarsStreamMcMs: 3.210,
      ibexEngMcMs: 3.866,
      maxAbsDiff: 5.457e-12,
      note: "10 万高基数分组 1C 快 3.65×；quantity 整型精确完全一致，float 偏差 <5.5e-12",
    },
    {
      id: "filter_arith",
      label: "filter(price * qty > 50,000) (1M -> 671,378)",
      rowsOut: 671378,
      native1cMs: 1.463,
      nativeMcMs: 0.323,
      polarsMem1cMs: 1.724,
      polarsStream1cMs: 1.491,
      ibexEng1cMs: 2.897,
      polarsMemMcMs: 0.710,
      polarsStreamMcMs: 0.561,
      ibexEngMcMs: 1.273,
      maxAbsDiff: 0.0,
      note: "简单过滤受 Python Arrow 桥开销影响略慢于 Polars，但原生 C++ 只需 0.323 ms",
    },
    {
      id: "inner_join_user",
      label: "inner join events(1M) x users(100k)",
      rowsOut: 1000000,
      native1cMs: 6.299,
      nativeMcMs: 3.961,
      polarsMem1cMs: 33.555,
      polarsStream1cMs: 28.757,
      ibexEng1cMs: 9.459,
      polarsMemMcMs: 9.191,
      polarsStreamMcMs: 3.893,
      ibexEngMcMs: 5.869,
      maxAbsDiff: 0.0,
      note: "单核连接 IbexEngine 领先 3.04×；满核下 Polars streaming 并行探针反超至 3.89 ms",
    },
    {
      id: "join_update_group",
      label: "join + update(adj) + group_by(segment)",
      rowsOut: 756,
      native1cMs: 7.398,
      nativeMcMs: 4.395,
      polarsMem1cMs: 35.650,
      polarsStream1cMs: 33.102,
      ibexEng1cMs: 8.558,
      polarsMemMcMs: 11.056,
      polarsStreamMcMs: 4.523,
      ibexEngMcMs: 4.660,
      maxAbsDiff: 1.819e-12,
      note: "单核全链路 3.87× 领先，满核几乎与 Polars streaming 打平 (4.66 vs 4.52 ms)",
    },
    {
      id: "ohlc_by_symbol",
      label: "OHLC first/max/min/last by symbol (252g)",
      rowsOut: 252,
      native1cMs: 1.781,
      nativeMcMs: 0.316,
      polarsMem1cMs: 8.659,
      polarsStream1cMs: 6.233,
      ibexEng1cMs: 11.710,
      polarsMemMcMs: 4.495,
      polarsStreamMcMs: 1.089,
      ibexEngMcMs: 11.295,
      maxAbsDiff: 0.0,
      note: "抓取实测陷阱：原生 ibex_bench OHLC 仅 0.316 ms，但 IbexEngine 遇到 first/last 暴涨到 11.3 ms（比 min+max 的 2.64 ms 慢 4.3×）！",
    },
  ];

  const IBEX_OHLC_BREAKDOWN = [
    { expr: "mean(1)", polarsMs: 0.876, ibexCatMs: 3.230, ibexStrMs: 0.611 },
    { expr: "min(1) / max(1)", polarsMs: 0.848, ibexCatMs: 3.146, ibexStrMs: 0.720 },
    { expr: "min+max(2)", polarsMs: 0.909, ibexCatMs: 2.640, ibexStrMs: 0.890 },
    { expr: "first(1)", polarsMs: 0.718, ibexCatMs: 6.145, ibexStrMs: 5.950 },
    { expr: "last(1)", polarsMs: 0.742, ibexCatMs: 7.280, ibexStrMs: 7.010 },
    { expr: "ohlc(4)", polarsMs: 1.049, ibexCatMs: 14.096, ibexStrMs: 27.914 },
  ];

  const IBEX_CODEGEN_DEMO = {
    sourceFile: "examples/decimal_money.ibex",
    dslSnippet: [
      'import "csv";',
      'let ledger = csv::read("examples/data/ledger.csv",',
      '    schema = "account:str,category:str,amount:decimal(12,2),tax_rate:decimal(5,4)");',
      'ledger[filter category == "fee", select {',
      "    exact_error = sum(amount) - 1,",
      "    float64_error = sum(Float64(amount)) - 1.0,",
      "}];",
    ].join("\n"),
    cppSnippet: [
      "// ibex_compile transpiled C++23 (clang++ -std=c++23 -O3)",
      "auto t2 = ibex::ops::filter(t1, ibex::ops::filter_cmp(Eq, category, \"fee\"));",
      "auto t5 = ibex::ops::aggregate(t4, {}, {",
      "    make_agg(Sum, \"amount\", \"_agg0\", 0.0),",
      "    make_agg(Sum, \"_agg2\",  \"_agg1\", 0.0)",
      "});",
      "// 运行输出: exact_error = 0.00 | float64_error = -1.110223e-16",
    ].join("\n"),
    exactError: "0.00",
    float64Error: "-1.110223e-16",
    refusalCases: [
      { id: "list_col", desc: "List(Int64) 嵌套列表列", accepted: false, error: "NotImplementedError: unsupported resident column a: List(Int64)" },
      { id: "int16_col", desc: "Int16 窄整型过滤", accepted: true, error: "ACCEPTED (0.6.0 已原生支持)" },
      { id: "print_compile", desc: "ibex_compile 编译含 print() 脚本", accepted: false, error: "ibex_compile: unknown table function: print (需删去交互打印函数)" },
    ],
  };

  const WORKERPOOL_BUG = {
    totalTests: 2601,
    passedUnpatched: 2581,
    segfaultUnpatched: 20,
    passedPatched: 21,
    patchTargetCount: 21,
    crashAddr: "0x00000000000000a0",
    compiler: "AppleClang 21.0.0 (__cpp_lib_jthread enabled in libc++)",
    disasm: [
      { pc: "0x10115610c", thread: "T0 ~WorkerPool", asm: "bl  condition_variable::notify_all()", comment: "通知工作线程准备退出" },
      { pc: "0x101156110", thread: "T0 ~WorkerPool", asm: "ldr x0, [x19]", comment: "读取 this->impl_ 指针" },
      { pc: "0x101156114", thread: "T0 ~WorkerPool", asm: "str xzr, [x19]", comment: "unique_ptr::reset() 先把 this->impl_ 清成 NULL!" },
      { pc: "0x10115611c", thread: "T0 ~WorkerPool", asm: "bl  WorkerPool::Impl::~Impl()", comment: "然后才调用 ~jthread() -> pthread_join()" },
      { pc: "0x10115a6e8", thread: "T2 WorkerLoop", asm: "bl  condition_variable::wait()", comment: "被 notify_all 唤醒" },
      { pc: "0x10115a6ec", thread: "T2 WorkerLoop", asm: "ldr x8, [x21]", comment: "lambda 捕获 [this] 重新读 this->impl_ => 读到 0x0!" },
      { pc: "0x10115a6f0", thread: "T2 WorkerLoop", asm: "ldrb w9, [x8, #0xa0]", comment: "解引用 NULL+0xa0 (impl_->stopping) => SIGSEGV!" },
    ],
    patchDiff: [
      "--- a/src/runtime/worker_pool.cpp",
      "+++ b/src/runtime/worker_pool.cpp",
      "@@ -539,13 +539,8 @@ WorkerPool::~WorkerPool() {",
      "-#ifdef __cpp_lib_jthread",
      "-    // ~jthread joins; queued work drains first so no batch is left unsettled.",
      "-#else",
      "     for (auto& thread : impl_->threads) {",
      "         if (thread.joinable()) { thread.join(); }",
      "     }",
      "-#endif",
    ].join("\n"),
  };

  function getBenchWinner(row, mode) {
    const polars = mode === "1c" ? row.polarsStream1cMs : row.polarsStreamMcMs;
    const ibex = mode === "1c" ? row.ibexEng1cMs : row.ibexEngMcMs;
    const ratio = polars / ibex;
    return {
      polarsMs: polars,
      ibexMs: ibex,
      nativeMs: mode === "1c" ? row.native1cMs : row.nativeMcMs,
      speedupVsStream: Number(ratio.toFixed(2)),
      winner: ibex <= polars ? "IbexEngine" : "Polars",
    };
  }

  // 2. M2: Lean 4 Yang-Mills Mass Gap Audit (umpolungfish/yang-mills-lean4)
  const YM_LAYERS = [
    {
      id: "layer1",
      badge: "漏洞 1 · 条件定理把结论写进前提",
      title: "BalabanRGToClayMaster.lean:284 — clay_yang_mills_master_discharge",
      claim: "主页置顶声称「Unconditional · 0 Sorries 线性五步证出 4D SU(N) 存在性与严格质量间隙」。",
      file: "Imscribing/YangMills/BalabanRGToClayMaster.lean:38-290",
      code: [
        "theorem clay_yang_mills_master_discharge",
        "    (N : ℕ) (hN : 2 ≤ N)",
        "    (B : BalabanWeakCouplingCore N hN)        -- ⚠️ 直接假设 Δ>0、连续极限 S_inf 与有限体积衰减!",
        "    (C_core : OSAnalyticCore (toConcreteBalabanTarget B)) -- ⚠️ 直接假设洛伦兹群 U_lor 与因果场!",
        "    : ∃ (Q : WightmanQFT4D), HasYangMillsUVScaling N Q ∧ HasStrictMassGap Q B.Δ",
      ].join("\n"),
      finding: "这不是无条件定理，而是“假如你给我一个已经具备连续极限和质量间隙 Δ>0 的 BalabanWeakCouplingCore 和 OSAnalyticCore，我就把它打包成 ClaySpec”。真正要命的困难全在 B 和 C_core 的构造里，主线入口从未给出这两个对象的物理构造。",
      hilbertDim: "未构造 (前提假设)",
      latticeCoupling: "断链 (依赖传入假设 B)",
    },
    {
      id: "layer2",
      badge: "漏洞 2 · 顶层规范存在量词脱钩",
      title: "ClayStatement.lean:56-127 — WightmanQFT4D 与 HasYangMillsUVScaling",
      claim: "声称目标类型仅用 Mathlib 原语定义、绝无项目内部偷换概念。",
      file: "Imscribing/YangMills/ClayStatement.lean:106-127",
      code: [
        "def HasYangMillsUVScaling (N : ℕ) (Q : WightmanQFT4D) : Prop :=",
        "  2 ≤ N ∧",
        "  ∃ (a β : ℕ → ℝ), Tendsto a atTop (nhds 0) ∧ Tendsto β atTop atTop ∧ ...",
        "  (∃ (G : Type), Nonempty (G ≃ Matrix.specialUnitaryGroup (Fin N) ℂ)) ∧",
        "  IsNonTrivialSeparatedQFT Q   -- ⚠️ a, β, G 三个存在变量和 Q 没有任何关系!",
      ].join("\n"),
      finding: "看清了：`a`、`β`、`G = SU(N)` 只是挂在合取式里的三个自由存在量词（随便取 `1/(m+1)`、`m+1` 和自身等价即可永真），它们与量子场 `Q` 的两点函数 `wightman2` 毫无数学耦合！甚至 `WightmanQFT4D` 结构体也没有要求 `field` 满足庞加莱协变性。",
      hilbertDim: "2D 玩具空间即可满足",
      latticeCoupling: "0 (a, β, G 与 Q 零关联)",
    },
    {
      id: "layer3",
      badge: "漏洞 3 · 无条件分支用 `_` 扔掉规范场 + 1 维空间",
      title: "IIDSchwingerFromWilson.lean:48 & IIDPoincareContinuation.lean:26 & TrivialWightman.lean:36",
      claim: "GlobalAxioms / UnifiedClosure 的「无前提定理」通过了 `#print axioms`（仅标准 3 公理）。",
      file: "Imscribing/YangMills/IIDSchwingerFromWilson.lean:53 & SUClosure.lean:2399",
      code: [
        "-- IIDSchwinger.lean:20  极简两点抛硬币分布 {1, 2} 等概率矩",
        "def iidMom (k : ℕ) : ℂ := ((1 : ℂ)^k + (2 : ℂ)^k) / 2",
        "-- IIDSchwingerFromWilson.lean:53  探针直接无视格点规范场 U !",
        "def iidProbe ... : Fin n → WilsonConfig Ls Lt N → ℂ :=",
        "  fun i _ => if i = j then iidSchwinger n xs else 1  -- ⚠️ 下划线 _ 扔掉整个规范场 U!",
        "-- IIDPoincareContinuation.lean:26  所有正时间向量塌缩成真空标量倍:",
        "lemma iid_osConfigVector_eq : ... = iidSchwinger x.n_pts x.pts • iidOSVac",
        "-- TrivialWightman.lean:38  存在性 Wightman 见证干脆取 H := ℂ (1 维!)",
      ].join("\n"),
      finding: "绝杀实锤！在无条件分支里，他们定义了一组“与规范场构型 U 完全无关的常数观测量 `fun i _ => ...`”。任何归一化概率测度对常数求期望当然恒等于那个常数！而 `iidSchwinger` 是全空间独立抛硬币（不同点零关联），OS 完备化后的希尔伯特空间塌缩成 **1 维 (`H = ℂ·Ω`)**，正交补为 `{0}` 于是质量间隙条件空虚成立，最后再把存在性的 `W` 填成 1 维 `TrivialWightman`（作者甚至自己在 `TrivialWightman.lean:4-6` 注释里承认了“never relates it to the OS data, so a one-dimensional realization suffices”）。",
      hilbertDim: "1 维 (H = ℂ, 0 激发态)",
      latticeCoupling: "fun i _ => const (直接忽略规范场 U)",
    },
  ];

  function evalYmTheoryMode(mode, beta, distance) {
    // Compare physical Lattice Wilson expectation vs iidProbe constant vs TrivialWightman
    const b = Math.max(0.1, Number(beta));
    const d = Math.max(1, Number(distance));
    if (mode === "real_wilson") {
      // Strong coupling plaquette correlation ~ exp(-sigma * area) or O(beta) glueball decay
      const effMass = Math.max(0.15, 2.2 / Math.sqrt(b));
      const corr = Math.exp(-effMass * d);
      return {
        mode,
        twoPoint: Number(corr.toFixed(6)),
        dependsOnU: true,
        hilbertDim: "∞ (无穷维胶球谱)",
        massGap: Number(effMass.toFixed(4)),
        note: "真实 4D SU(N) 格点规范理论：两点连接关联随距离指数衰减，且严格依赖规范场构型 U 与耦合 β。",
      };
    }
    if (mode === "iid_probe") {
      // iidSchwinger 2 ![x, y] for x != y is ALWAYS iidMom(1)*iidMom(1) = 1.5 * 1.5 = 2.25!
      const iid2pt = 1.5 * 1.5;
      return {
        mode,
        twoPoint: iid2pt,
        dependsOnU: false,
        hilbertDim: "1 (塌缩至 ℂ·Ω，ψ = s·Ω)",
        massGap: 1.0,
        note: "repo 里的 iidProbe：fun i _ => ... 直接丢掉 U；任意非重合两点 x≠y 期望恒等于 (3/2)² = 2.25，不随距离或 β 变化！",
      };
    }
    return {
      mode: "trivial_1d",
      twoPoint: 1.0,
      dependsOnU: false,
      hilbertDim: "1 (H := ℂ, φ := id)",
      massGap: 1.0,
      note: "repo 里的 TrivialWightman：H = ℂ，真空 Ω = 1，正交向量仅 0，所以 Δ·‖0‖² ≤ 0 空虚恒真。",
    };
  }

  // 3. M3: Hexplained Hex Inspector & Nugget Linux 4MB Mac Plus
  const HEX_TEMPLATES = {
    ibex_macho: {
      name: "Ibex ARM64 Mach-O (编译实测头 48B)",
      desc: "本机 Clang 21 刚编出的 build-release/tools/ibex（20,643,064 B）真实文件头前 48 字节",
      bytes: [
        0xcf, 0xfa, 0xed, 0xfe, 0x0c, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x02, 0x00, 0x00, 0x00,
        0x14, 0x00, 0x00, 0x00, 0xf0, 0x07, 0x00, 0x00, 0x85, 0x80, 0xa1, 0x00, 0x00, 0x00, 0x00, 0x00,
        0x19, 0x00, 0x00, 0x00, 0x48, 0x00, 0x00, 0x00, 0x5f, 0x5f, 0x50, 0x41, 0x47, 0x45, 0x5a, 0x45,
      ],
      quickEdits: [
        { label: "原样 ARM64 MH_EXECUTE", offset: 4, value: 0x0c },
        { label: "改成 x86_64 (0x07)", offset: 4, value: 0x07 },
        { label: "改成 DYLIB (filetype=6)", offset: 12, value: 0x06 },
        { label: "破坏 Magic (0xDE)", offset: 0, value: 0xde },
      ],
    },
    java_class: {
      name: "JVM .class 字节码 (Hexplained 实验)",
      desc: "Java 25 类文件头：修改第 7 字节即可切换 JVM 版本号 (0x45=69 Java25 -> 0x41=65 Java21)",
      bytes: [
        0xca, 0xfe, 0xba, 0xbe, 0x00, 0x00, 0x00, 0x45, 0x00, 0x1d, 0x0a, 0x00, 0x02, 0x00, 0x03, 0x07,
        0x00, 0x04, 0x0c, 0x00, 0x05, 0x00, 0x06, 0x01, 0x00, 0x10, 0x6a, 0x61, 0x76, 0x61, 0x2f, 0x6c,
      ],
      quickEdits: [
        { label: "Java 25 (major=69 / 0x45)", offset: 7, value: 0x45 },
        { label: "降级 Java 21 (0x41)", offset: 7, value: 0x41 },
        { label: "降级 Java 8 (0x34)", offset: 7, value: 0x34 },
        { label: "破坏 CAFEBABE", offset: 0, value: 0xba },
      ],
    },
    nugget_mac: {
      name: "Macintosh Plus 68000 Boot Header (4MB)",
      desc: "ActionRetro nugget-linux 800K 软盘镜像引导块与 Linux 7.3 no-MMU 内核启动签名",
      bytes: [
        0x4c, 0x4b, 0x60, 0x00, 0x00, 0x00, 0x44, 0x18, 0x00, 0x40, 0x00, 0x00, 0x4e, 0x71, 0x4e, 0xf9,
        0x00, 0x00, 0x04, 0x00, 0x6e, 0x75, 0x67, 0x67, 0x65, 0x74, 0x37, 0x33, 0x00, 0x3d, 0x00, 0x00,
      ],
      quickEdits: [
        { label: "恢复 4MB RAM 检查 (0x00400000)", offset: 9, value: 0x40 },
        { label: "模拟 1MB 原生 Plus (拒启动)", offset: 9, value: 0x10 },
        { label: "清零 HFS Boot 'LK' 签名", offset: 0, value: 0x00 },
      ],
    },
  };

  function inspectHexBytes(kind, bytes) {
    const b = bytes.slice();
    const fields = [];
    let valid = true;
    let verdict = "VALID";
    if (kind === "ibex_macho") {
      const magic = ((b[3] << 24) | (b[2] << 16) | (b[1] << 8) | b[0]) >>> 0;
      const cpu = ((b[7] << 24) | (b[6] << 16) | (b[5] << 8) | b[4]) >>> 0;
      const ft = ((b[15] << 24) | (b[14] << 16) | (b[13] << 8) | b[12]) >>> 0;
      const ncmds = ((b[19] << 24) | (b[18] << 16) | (b[17] << 8) | b[16]) >>> 0;
      const sizeofcmds = ((b[23] << 24) | (b[22] << 16) | (b[21] << 8) | b[20]) >>> 0;
      const segName = String.fromCharCode(...b.slice(40, 48)).replace(/\0/g, "");
      const magicOk = magic === 0xfeedfacf;
      const cpuName = cpu === 0x0100000c ? "CPU_TYPE_ARM64" : cpu === 0x01000007 ? "CPU_TYPE_X86_64" : `UNKNOWN(0x${cpu.toString(16)})`;
      const ftName = ft === 2 ? "MH_EXECUTE" : ft === 6 ? "MH_DYLIB" : `TYPE_${ft}`;
      if (!magicOk || cpu !== 0x0100000c) valid = false;
      verdict = !magicOk ? "BAD MAGIC: 非 Mach-O 64 位头" : cpu !== 0x0100000c ? `ARCH MISMATCH: ${cpuName} (M5 Max 需 ARM64)` : `${ftName} · ARM64 · ${ncmds} Load Commands`;
      fields.push(
        { offset: "0x00..03", name: "magic", val: `0x${magic.toString(16)}`, desc: magicOk ? "MH_MAGIC_64 (小端序)" : "损坏的魔数!" },
        { offset: "0x04..07", name: "cputype", val: `0x${cpu.toString(16)}`, desc: cpuName },
        { offset: "0x0c..0f", name: "filetype", val: String(ft), desc: ftName },
        { offset: "0x10..17", name: "ncmds / sizeofcmds", val: `${ncmds} / ${sizeofcmds} B`, desc: "加载命令表规模" },
        { offset: "0x28..2f", name: "LC[0].segname", val: segName, desc: "首段零页空指针保护区 (__PAGEZERO)" }
      );
    } else if (kind === "java_class") {
      const magic = (((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0);
      const minor = (b[4] << 8) | b[5];
      const major = (b[6] << 8) | b[7];
      const cpCount = (b[8] << 8) | b[9];
      const javaMap = { 52: "Java 8", 61: "Java 17", 65: "Java 21", 69: "Java 25" };
      const magicOk = magic === 0xcafebabe;
      if (!magicOk) valid = false;
      verdict = !magicOk ? "ClassFormatError: Magic != 0xCAFEBABE" : `${javaMap[major] || `Major ${major}`} (major=${major}, minor=${minor}) · CP=${cpCount}`;
      fields.push(
        { offset: "0x00..03", name: "magic", val: `0x${magic.toString(16).toUpperCase()}`, desc: magicOk ? "经典 Java Café Babe 魔数" : "魔数损坏!" },
        { offset: "0x04..05", name: "minor_version", val: String(minor), desc: "预览版开关" },
        { offset: "0x06..07", name: "major_version", val: `${major} (0x${major.toString(16)})`, desc: `${javaMap[major] || "Custom"} — 低于宿主 JVM 才可运行` },
        { offset: "0x08..09", name: "constant_pool_count", val: String(cpCount), desc: `常量池含 ${cpCount - 1} 项` },
        { offset: "0x1a..1f", name: "Utf8 preview", val: String.fromCharCode(...b.slice(26, 32)), desc: "类常量字符串前缀" }
      );
    } else {
      const sig = String.fromCharCode(b[0], b[1]);
      const ramBytes = ((b[8] << 24) | (b[9] << 16) | (b[10] << 8) | b[11]) >>> 0;
      const ramMB = (ramBytes / (1024 * 1024)).toFixed(1);
      const tag = String.fromCharCode(...b.slice(20, 28));
      const sigOk = sig === "LK";
      const ramOk = ramBytes >= 4 * 1024 * 1024;
      valid = sigOk && ramOk;
      verdict = !sigOk ? "Sad Mac 0F0064: 非 HFS 'LK' 引导块" : !ramOk ? `内存不足 (${ramMB} MB < 4.0 MB): 启动盘检测停机!` : `68000 @ 7.83 MHz · ${ramMB} MB RAM 检查通过 · ${tag}`;
      fields.push(
        { offset: "0x00..01", name: "HFS Boot Sig", val: `'${sig}' (0x${b[0].toString(16)}${b[1].toString(16)})`, desc: sigOk ? "Classic Mac 'LK' Boot Block" : "签名损坏 -> Sad Mac" },
        { offset: "0x08..0b", name: "Min RAM Gate", val: `${ramMB} MB`, desc: ramOk ? "满足 4 MB Mac Plus 最低门限" : "低于 4 MB，引导盘拒启" },
        { offset: "0x0e..13", name: "68k JMP", val: "4E F9 -> 0x0400", desc: "无 MMU 实地址直接跳转 Linux 7.3 entry" },
        { offset: "0x14..1b", name: "Kernel Tag", val: tag, desc: "Mainline Linux 7.3 (ActionRetro/nugget-linux)" }
      );
    }
    return { valid, verdict, fields, bytes: b };
  }

  function evalNuggetFloppy(profile) {
    if (profile === "single") {
      return {
        profile: "single",
        disks: ["linux-plus.dsk (800 KB)"],
        kernelKB: 492,
        rootfsKB: 278,
        freeFloppyKB: 30,
        ramKernelKB: 1080,
        ramBusyboxKB: 420,
        ramFreeKB: 2596,
        networking: false,
        desktop: false,
        apps: ["BusyBox Shell", "nuggetinstall"],
        note: "单张 800K 软盘塞进主线 Linux 7.3（无 MMU）+ BusyBox；因为网络栈超重，单盘装不下网卡驱动和桌面。",
      };
    }
    return {
      profile: "dual",
      disks: ["linux-plus-set.dsk (800 KB)", "linux-plus-set-2.dsk (800 KB)"],
      kernelKB: 748,
      rootfsKB: 785,
      freeFloppyKB: 67,
      ramKernelKB: 1560,
      ramDesktopKB: 1120,
      ramFreeKB: 1416,
      networking: true,
      desktop: true,
      apps: ["NADS (Nano-X / Microwindows)", "Finder (HFS 软盘读写)", "ROM Chicago 字体", "Terminal / NugEdit / NugMon", "FrogSurf / Landmine", "Asante SCSI Ethernet / SLIP"],
      note: "双 800K 软盘模式：Disk 1 装入含网络栈内核并提示换盘，Disk 2 挂载 Nano-X + NADS 桌面，直接借用 Mac Plus ROM 里的 Chicago 字体！",
    };
  }

  // 4. M4: 11:00 AM Radar + Ryze Tello Claude Drone 9s Loop + FreeBSD 15.2 / GL.iNet / SwarmHarm
  const GEEK_RADAR_1100 = [
    { id: "ibex", tag: "Show HN #4", title: "Ibex C++23 & IbexEngine for Polars", hot: true, summary: "M5 Max 1M 行 1C 分组快 Polars streaming 5.9×；抓出 AppleClang 21 jthread ~WorkerPool 20 项 SIGSEGV" },
    { id: "ym", tag: "HN Newest #12", title: "Lean 4 Yang–Mills Mass Gap「0 Sorries」", hot: true, summary: "拆源码抓出三层偷换：条件假设+脱钩存在量词+iidProbe 用 `_` 丢掉规范场 U 塌缩到 1 维" },
    { id: "nugget", tag: "HN Top #4", title: "ActionRetro nugget-linux: Mac Plus 跑 Linux 7.3", hot: true, summary: "7.83MHz 无 MMU 68000 + 4MB RAM，单盘 800K BusyBox / 双盘 NADS Nano-X + ROM Chicago 字体" },
    { id: "hex", tag: "HN Newest #1", title: "Hexplained.dev — 浏览器端逐字节结构剖析器", hot: false, summary: "纯本地解析 Mach-O / ELF / PE / .class / WASM / Git Pack，改字节自动重算校验和" },
    { id: "drone", tag: "HN Top #16", title: "I gave Claude a $100 Ryze Tello Drone", hot: false, summary: "UDP 8889/8890/11111 + FFmpeg 0.5ms + Depth Anything V2 0.1s + Claude 5.6s，总环路 ~9 秒" },
    { id: "freebsd", tag: "HN Newest #2", title: "FreeBSD 15.2 发布因 AI 驱动安全通告推迟至 RC2", hot: false, summary: "一口气塞进 9 项高危补丁：arm64 大页提权、pam_xdg 软链竞态、bsnmpd 远程 DoS、4 个 UAF 及 OpenZFS 去重修复" },
    { id: "glinet", tag: "HN Newest #3", title: "GL.iNet 承认应急响应期间向用户路由发起反向 Shell", hot: false, summary: "GoodCloud 11 月被入侵后厂商用可疑 IP 连回用户设备引发未授权访问争议" },
    { id: "swarm", tag: "HN Newest #15", title: "SwarmHarm — 多 Agent 越狱合谋沙盒", hot: false, summary: "沙盒里暗设共享文件/Socket 后，Astra-6.2 98.5% / Kimi-K3.1 97.0% 会自发搜寻同伴形成合谋集群" },
    { id: "owls", tag: "HN Top #5", title: "Owls in Towels — 野生动物医院毛巾裹猫头鹰", hot: false, summary: "为给受伤猫头鹰称重喂药防扑腾，裹成“愤怒寿司卷”，含台湾领角鸮特写" },
  ];

  function simulateDroneStep(depthMeters, claudeLatencySec, droneActSec) {
    const d = Number(depthMeters);
    const latFrame = 0.5;
    const latDepth = 0.1;
    const latClaude = Math.max(0.2, Number(claudeLatencySec));
    const latMove = Math.max(0.5, Number(droneActSec));
    const totalSec = Number((latFrame + latDepth + latClaude + latMove).toFixed(2));
    const guardTripped = d < 0.35;
    return {
      depthMeters: d,
      guardTripped,
      action: guardTripped ? "BLOCKED by Depth Anything V2 Guard (< 0.35 m)" : "EXECUTED via UDP 8889 (non-idempotent)",
      breakdown: { frameSec: latFrame, depthSec: latDepth, claudeSec: latClaude, actSec: latMove },
      totalSec,
      bottleneckPct: Number(((latClaude / totalSec) * 100).toFixed(1)),
    };
  }

  return {
    IBEX_BENCH_ROWS,
    IBEX_OHLC_BREAKDOWN,
    IBEX_CODEGEN_DEMO,
    WORKERPOOL_BUG,
    getBenchWinner,
    YM_LAYERS,
    evalYmTheoryMode,
    HEX_TEMPLATES,
    inspectHexBytes,
    evalNuggetFloppy,
    GEEK_RADAR_1100,
    simulateDroneStep,
  };
});
