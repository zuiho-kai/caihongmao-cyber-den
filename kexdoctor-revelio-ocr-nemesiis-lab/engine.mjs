// Lab 98 Verified Simulation Engine & Apple M5 Max Empirical Telemetry
// All tests, builds, PyTorch MPS benchmarks & security audits run directly on Apple M5 Max (18 CPU / 40 GPU, macOS 27.0, Go 1.27.2, PyTorch 2.15.0 MPS, Node v24.21.0) on 2026-12-09.

export const KEXDOCTOR_DATA = {
  goPackagesPass: 28,
  leafTestsPass: 6479,
  leafTestsSkip: 2,
  leafTestsFail: 0,
  hostOpenSSH: "OpenSSH_10.3p1, LibreSSL 3.3.6",
  demoAssets: 21,
  demoFindings: 18,
  policies: [
    {
      id: "baseline",
      label: "baseline (默认迁移)",
      assets: 20,
      findings: 15,
      bySeverity: { critical: 1, high: 5, medium: 4, low: 3, info: 2 },
      codeFindings: 5,
      codeNote: "tls_classical.go / nginx.conf / ed448_probe.conf 报警；放行 tls_pq.go (X25519MLKEM768)",
    },
    {
      id: "cnsa-2.0",
      label: "cnsa-2.0 (NSA CNSA 2.0)",
      assets: 20,
      findings: 18,
      bySeverity: { critical: 1, high: 5, medium: 7, low: 3, info: 2 },
      codeFindings: 6,
      codeNote: "连带拦截 tls_pq.go 中的 X25519MLKEM768（要求 ML-KEM-1024 / SecP384r1MLKEM1024）",
    },
    {
      id: "kex-only",
      label: "kex-only (仅密钥交换)",
      assets: 20,
      findings: 12,
      bySeverity: { critical: 1, high: 5, medium: 4, low: 0, info: 2 },
      codeFindings: 5,
      codeNote: "仅查 RNDL 密钥交换；仍检出 /usr/bin/curl 链接 LibreSSL 3.3.6 缺 X25519MLKEM768",
    },
    {
      id: "nsa-2026-12",
      label: "nsa-2026-12 (2026-12 加速档)",
      assets: 20,
      findings: 18,
      bySeverity: { critical: 1, high: 5, medium: 6, low: 4, info: 2 },
      codeFindings: 6,
      codeNote: "对签名钥匙与对称加密同步升级警告，合计 18 条发现",
    },
  ],
  realFindings: [
    {
      id: "SSH-CFG-001",
      sev: "critical",
      title: "ssh configuration names curve448-sha512, which the installed ssh does not list",
      detail: "OpenSSH_10.3p1 拒绝 curve448-sha512 并直接终止解析（ssh -F 直接报错退出）",
    },
    {
      id: "SYS-TLS-001",
      sev: "medium",
      title: "curl at /usr/bin/curl uses LibreSSL 3.3.6, which has no X25519MLKEM768 TLS group",
      detail: "macOS 27.0 默认 /usr/bin/curl 仍绑 LibreSSL 3.3.6，而同机 OpenSSH 10.3p1 默认已把 mlkem768x25519-sha256 排首位",
    },
    {
      id: "HOST-HOME-BUG",
      sev: "bug",
      title: "clientconfig.go:316 ssh -G 未传 -F $HOME/.ssh/config 致隔离 HOME 误判",
      detail: "Go 解析器读 $HOME/.ssh/config，但 ssh -G 读 getpwuid()->pw_dir，把配置了 mlkem768x25519 的 Host pq-modern 误报为 prefers ecdh-sha2-nistp256",
    },
    {
      id: "CODE-CNSA-DIFF",
      sev: "info",
      title: "code 扫描器跨策略精确区分 X25519MLKEM768 (baseline 过 vs cnsa-2.0 拦)",
      detail: "tls_pq.go 在 baseline 零告警，在 cnsa-2.0 因 768 级非 1024 被报 CODE-KEX-001",
    },
  ],
  curvesTable: [
    { name: "P-256 / secp256r1", bits: "256-bit", n2: 128.0, n3: 85.3, pqSafe: false, note: "n/3 传闻下已降至 85.3-bit 危险区" },
    { name: "X25519 / Ed25519", bits: "256-bit", n2: 128.0, n3: 85.3, pqSafe: false, note: "安全曲线但同受 256-bit 与 Shor 制约" },
    { name: "NIST P-384", bits: "384-bit", n2: 192.0, n3: 128.0, pqSafe: false, note: "NSA 推荐，但非 SafeCurve 且参数选定曾受质疑" },
    { name: "Ed448 / X448 (Goldilocks)", bits: "448-bit", n2: 224.0, n3: 149.3, pqSafe: false, note: "p=2^448-2^224-1 实测 φ²-φ-1≡0 (mod p)；OpenSSH 默认不支持" },
    { name: "ML-KEM-768 + X25519", bits: "1184B pk", n2: 192.0, n3: 192.0, pqSafe: true, note: "macOS OpenSSH 10.3p1 默认首位；cnsa-2.0 不满足" },
    { name: "ML-KEM-1024 + P-384", bits: "1568B pk", n2: 256.0, n3: 256.0, pqSafe: true, note: "满足 CNSA 2.0，抗 Shor 算法与经典 n/3 风险" },
  ],
  goldilocksModCheck: 0,
};

export function evalKexdoctorPolicy({ policyId = "baseline" } = {}) {
  const p = KEXDOCTOR_DATA.policies.find((x) => x.id === policyId) || KEXDOCTOR_DATA.policies[0];
  return {
    ...p,
    goldilocksIdentity: KEXDOCTOR_DATA.goldilocksModCheck,
    testsPass: KEXDOCTOR_DATA.leafTestsPass,
  };
}

export const HF_MPS_DATA = {
  torchVersion: "2.15.0",
  revelio: {
    autocastBehavior: "no-op silent pass (predictor.py:67 硬编码 torch.autocast('cuda'))",
    poolTokensVar: 1.0034,
    totalTokens: 4096,
    sparsityBench: [
      { targetPct: 100, activeTokens: 4096, activePct: 100.0, mixRefTokens: 4096, mixRefPct: 100.0, mpsMs: 22.775, speedup: 1.0, drift: 0.0 },
      { targetPct: 50, activeTokens: 2025, activePct: 49.44, mixRefTokens: 2849, mixRefPct: 69.56, mpsMs: 13.034, speedup: 1.75, drift: 0.0 },
      { targetPct: 30, activeTokens: 1225, activePct: 29.91, mixRefTokens: 2184, mixRefPct: 53.32, mpsMs: 8.775, speedup: 2.6, drift: 0.0 },
      { targetPct: 15, activeTokens: 625, activePct: 15.26, mixRefTokens: 1669, mixRefPct: 40.75, mpsMs: 6.398, speedup: 3.56, drift: 0.0 },
      { targetPct: 5, activeTokens: 196, activePct: 4.79, mixRefTokens: 1284, mixRefPct: 31.35, mpsMs: 5.342, speedup: 4.26, drift: 0.0 },
    ],
    philoxGpus: [
      { gpu: "NVIDIA A100-SXM4-40GB", grid: 864, stride: 884736, cpuMpsMaxDiff: 9.54e-7 },
      { gpu: "NVIDIA A40", grid: 504, stride: 516096, cpuMpsMaxDiff: 9.54e-7 },
      { gpu: "NVIDIA RTX PRO 6000 Blackwell", grid: 1128, stride: 1155072, cpuMpsMaxDiff: 9.54e-7 },
      { gpu: "NVIDIA GH200 120GB", grid: 1056, stride: 1081344, cpuMpsMaxDiff: 9.54e-7 },
    ],
    exactMatchingElems: 221184,
    totalElems1Mp: 524288,
    cosA100VsRtx: 0.422805,
    cosA100VsGh200: 0.422129,
  },
  notAllTeachers: {
    importCouplingNote: "overlap_core.py:31-39 把 transformers 与 torch 放同个 try 块，缺 transformers 时连带将 torch/F 置空为 None",
    regimes: [
      { name: "Same-Pipeline RL (在流形内)", ov4: 1.0, ov16: 1.0, ov64: 1.0, klPq: 0.0, note: "完全可到达，收敛至 0 散度" },
      { name: "Larger Off-Manifold (流形外)", ov4: 0.3229, ov16: 0.4023, ov64: 0.4499, klPq: 0.355, note: "存在不可消解投影下界 KL=0.3550" },
      { name: "egeo λ=1.2 (几何外推)", ov4: 0.9948, ov16: 1.0, ov64: 1.0, klPq: 0.0, note: "指数族 e-平坦，外推至 1.2 仍留流形上" },
      { name: "logmix w=0.5 (单域拟合)", ov4: 1.0, ov16: 1.0, ov64: 1.0, klPq: 0.0, note: "对数线性凸组合闭合于学生流形" },
      { name: "probmix w=0.5 (算术概率混合)", ov4: 0.6927, ov16: 0.7708, ov64: 0.8333, klPq: 0.0196, note: "概率空间线性混合弯离指数族流形 (KL=0.0196)" },
    ],
    vsSpecialists: [
      { method: "MOPD (分域路由)", klVsSpec: 0.1144, ov16VsSpec: 0.5521, note: "分域精准对接各专家教师，KL 最低" },
      { method: "GeoMix (无路由几何混合)", klVsSpec: 0.1654, ov16VsSpec: 0.457, note: "无路由强迫折中到中间点，专家重合跌至 0.457" },
      { method: "ProbMix (无路由概率混合)", klVsSpec: 0.1671, ov16VsSpec: 0.4694, note: "既折中又弯离流形，KL 最差 0.1671" },
    ],
  },
  groundtex: {
    passed: 5,
    total: 6,
    cases: [
      { name: "control_word_spaces", ok: true, idempotent: true, out: "\\begin{equation} \\mathcal{F}(x) = \\sum_{i=1}^n \\alpha_i x_i \\end{equation}" },
      { name: "eqnarray_rewrite", ok: true, idempotent: true, out: "$$\\begin{aligned}a & = & b \\\\ c & = & d\\end{aligned}$$" },
      { name: "multline_rewrite", ok: true, idempotent: true, out: "$$\\begin{gathered}x + y + z \\\\ = w\\end{gathered}$$" },
      { name: "equation_star", ok: true, idempotent: true, out: "$$\\int_0^1 t^2 \\, dt = \\frac{1}{3}$$" },
      { name: "nested_env_probe", ok: true, idempotent: true, out: "$$\\begin{aligned}a&=1\\\\b&=2\\end{aligned}$$" },
      { name: "label_without_brace", ok: false, idempotent: false, out: "ValueError: \\label without a brace group" },
    ],
  },
};

export function evalRevelioSparsity({ targetPct = 15 } = {}) {
  const row = HF_MPS_DATA.revelio.sparsityBench.find((r) => r.targetPct === Number(targetPct)) || HF_MPS_DATA.revelio.sparsityBench[3];
  return row;
}

export const OCR_AUDIT_DATA = {
  rootPackagesPass: 28,
  acpPackagesPass: 11,
  core6PkgsLeafPass: 1848,
  core6PkgsSkip: 5,
  core6PkgsFail: 0,
  systemRulePatterns: 76,
  delegateRuleChars: 64198,
  scenarios: [
    {
      id: "sniffer_edge_objc",
      label: "EdgeObjC.m typedef 嗅探漏判 (实测虫!)",
      kind: "sniffer.go:159",
      status: "MISROUTED -> matlab.md",
      detail: "ViewObjC.m (// 开头) 命中 objc.md；但 EdgeObjC.m 以 typedef struct 开头不在 objcSniffPrefixes 列表内，被错按 MATLAB 规则审 (提醒禁 i/j 循环变量)",
      ok: false,
    },
    {
      id: "viewer_dns_rebind",
      label: "Host: evil.rebind.attacker DNS 重绑定拦截",
      kind: "viewer/hostguard.go:88",
      status: "HTTP 403 Forbidden (forbidden host)",
      detail: "实启 ocr viewer --open=never 并原生 socket 发包实测：非环回 Host 头直接拒绝 403 且带 CSP frame-ancestors 'none'",
      ok: true,
    },
    {
      id: "viewer_trailing_dot",
      label: "Host: localhost. (末尾点 FQDN) 拦截",
      kind: "viewer/hostguard.go:42",
      status: "HTTP 403 Forbidden (forbidden host)",
      detail: "末尾点域名未命中 isLoopbackHost，安全拦截 403",
      ok: true,
    },
    {
      id: "viewer_cross_port_origin",
      label: "Host: 127.0.0.1 + Origin: localhost:3000",
      kind: "viewer/hostguard.go",
      status: "HTTP 200 OK (依赖浏览器 CORS)",
      detail: "hostGuard 仅校 Host 而不校 Origin，127.0.0.2 与 ::1 均放行 200（同机多端口隔离靠浏览器 CORS，无 CSRF 变更端点）",
      ok: true,
    },
    {
      id: "vllm_slop_catch",
      label: "Show HN 竞品审伪: vllm-constrained-decoding-cookbook",
      kind: "benchmarks/run_benchmark.py:24-37",
      status: "100% 假基准 / Telegram 引流壳",
      detail: "无任何 import vllm 或 import xgrammar（仅 print 字符串），直接写死 vanilla_errors = 78 与 xgrammar_errors = 0 并打印 t.me/Snowden_book_bot",
      ok: false,
    },
  ],
  ruleRoutes: [
    { path: ".github/workflows/ci.yml", pattern: ".github/workflows/**/*.{yaml,yml}", rule: "github_workflows.md", note: "精确校验 pull_request_target / SHA pin" },
    { path: "src/mapper/UserMapper.xml", pattern: "**/*{mapper,dao}*.xml", rule: "mapper_dao_xml.md", note: "专查 MyBatis ${} SQL 注入" },
    { path: "apple/ViewObjC.m", pattern: "**/*.m (sniff=objc)", rule: "objc.md", note: "首行 // 触发内容嗅探改判 Objective-C" },
    { path: "apple/EdgeObjC.m", pattern: "**/*.m (未嗅探!)", rule: "matlab.md (误判)", note: "typedef 开头漏判为 MATLAB 规则" },
    { path: "src/handler.go", pattern: "**/*.go", rule: "go.md", note: "与 App.tsx / query.sql 等组成 64,198 字符委托包" },
  ],
};

export function evalOcrProbe({ scenarioId = "sniffer_edge_objc" } = {}) {
  return OCR_AUDIT_DATA.scenarios.find((s) => s.id === scenarioId) || OCR_AUDIT_DATA.scenarios[0];
}

export const NEMESIIS_PITLAG_DATA = {
  nemesiisScenarios: [
    {
      id: "1_stock_iis10_cve_2026_142748",
      label: "默认 IIS 10 + ASP.NET 4.x (CVE-2026-142748)",
      rce: true,
      blockedAt: "NONE — RCE 触发!",
      normPath: "/",
      smuggledColon: true,
      resolvedDisk: "Windows\\WinSxS\\x86_netfx4-aspnet_webadmin_...\\default.aspx",
      detail: "Gadget B (savedQuery 滞后指针) 偷渡 : 与 \\..\\.. -> Gadget A (>259 & : 触发 \\.. 手工回退漏判 \\...\\) -> Gadget C (WinSxS DCS\\x01 默认 VB + ” U+2028 逃逸 #ExternalSource 执行 Shared Sub New .cctor 写 X-Marker: hackedhacked)",
    },
    {
      id: "2_patched_savedQuery_dec8",
      label: "微软 12-08 补丁 (ACTION_BACKUP 同步回退 savedQuery)",
      rce: false,
      blockedAt: "ValidateInputIfRequiredByConfig (400)",
      normPath: "/:”,1).../default.aspx",
      smuggledColon: false,
      resolvedDisk: "-",
      detail: "savedQuery 正确随 dst 回退后，\\..\\.. 留在 Query String，Request.Path 保留冒号 ':' 当场触发 400 Invalid request path 拦截",
    },
    {
      id: "3_targetFramework_4_8_no_legacy",
      label: "关闭 LegacyPathHandling (targetFramework >= 4.6.2)",
      rce: false,
      blockedAt: "FileResolution (404)",
      normPath: "/",
      smuggledColon: true,
      resolvedDisk: "C:\\inetpub\\wwwroot\\:”,1)...\\...\\Windows\\WinSxS\\... (不存在)",
      detail: "非兼容模式下 '...' 不再折叠为 '..'，路径无法逃出 wwwroot 找到 WinSxS 里的 DCS\\x01 default.aspx",
    },
    {
      id: "4_ascii_double_quote_rejected",
      label: "将全角弯引号 ” (U+201D) 换成 ASCII 双引号 \"",
      rce: false,
      blockedAt: "HTTP.sys (400 Bad Request)",
      normPath: "-",
      smuggledColon: false,
      resolvedDisk: "-",
      detail: "Windows 文件名禁用 ASCII '\"' 与 '\\n'，只有 VB.NET 把全角/弯引号 ” “ 与 U+2028 行分隔符当成语法定界符才能穿透 HTTP.sys",
    },
    {
      id: "5_csharp_explicit_page",
      label: "目标页显式声明 Language=\"C#\"",
      rce: false,
      blockedAt: "PageCompiler (编译拒收)",
      normPath: "/",
      smuggledColon: true,
      resolvedDisk: "Windows\\WinSxS\\...\\default.aspx",
      detail: "C# 编译器不把 U+201C/U+201D 与 U+2028 视作字符串引号或换行，无法逃逸 #ExternalSource",
    },
  ],
  pitLag: {
    totalFilings: 356323,
    usFilings: 266086,
    krFilings: 90237,
    testsPassNoHolidays: 28,
    testsPassWithHolidays: 28,
    krQuarterlyDeadlineDayPct: 72.98,
    krKospiQuarterlyDeadlineDayPct: 80.84,
    krAfterCloseRangePct: "61.6% – 80.0%",
    simPanelRows: 4800,
    simTooEarlyPct: 57.65,
    simLs45dAnnPct: 27.14,
    simLsCleanAnnPct: 1.38,
    phantomAlphaRatio: 19.67,
    conventions: [
      { key: "kr_q_45d", label: "KR 季报 (44,552 份) · period end + 45 天", leakedPct: 75.72, medianEarlyDays: 1.0, unusedPct: 6.55 },
      { key: "kr_q_us_40d", label: "KR 季报误套 US 大盘 40 天规则", leakedPct: 98.6, medianEarlyDays: 6.0, unusedPct: 0.9 },
      { key: "kr_a_90d", label: "KR 年报 (23,265 份) · period end + 90 天", leakedPct: 29.95, medianEarlyDays: 1.0, unusedPct: 61.49 },
      { key: "us_10k_60d", label: "US 10-K (65,245 份) · period end + 60 天", leakedPct: 60.55, medianEarlyDays: 24.0, unusedPct: 33.62 },
      { key: "us_10k_legal", label: "US 10-K · 按规模法定截止日 (不含12b-25延期)", leakedPct: 23.13, medianEarlyDays: 13.0, unusedPct: 65.31 },
      { key: "next_trading", label: "pit_lag 规范：申报日/法定截止日 + 下一交易日", leakedPct: 0.0, medianEarlyDays: 0.0, unusedPct: 0.0 },
    ],
  },
};

export function evalNemesiisChain({ scenarioId = "1_stock_iis10_cve_2026_142748" } = {}) {
  return NEMESIIS_PITLAG_DATA.nemesiisScenarios.find((x) => x.id === scenarioId) || NEMESIIS_PITLAG_DATA.nemesiisScenarios[0];
}

export function evalPitLagPanel({ conventionKey = "kr_q_45d" } = {}) {
  return NEMESIIS_PITLAG_DATA.pitLag.conventions.find((c) => c.key === conventionKey) || NEMESIIS_PITLAG_DATA.pitLag.conventions[0];
}

export const GEEK_RADAR_1800 = [
  {
    source: "Lobsters #6 · web / performance",
    title: "Delaney Gillilan《致 Web 框架作者公开信》：Datastar Go 69 MB / 30k RPS 对决 Remix 2.1 GB",
    detail: "同测 100 万商品 StarMaster 商城：Datastar/Go 4,268 LOC、容器 18.8 MB、单核 30,000 RPS、1024 并发 LCP <200ms；Remix/Node 9,206 LOC、内存飙 2.1 GB、512 并发即超时崩溃；引用 Chrome Soft Navigations 字段证实 SPA 落地页良率仅 47%/23%（MPA 73%/60%）。",
    url: "https://open-letter-web-devs.stardustdb.com/",
  },
  {
    source: "HN Newest · MIT AeroAstro (PNAS)",
    title: "MIT 用 NASA TEMPO 卫星从太空实测 AI 数据中心氮氧化物排放：Colossus 2 峰值 1,250 kg/hr",
    detail: "MIT 航空航天系分析 2025-08 至 2026-08 每小时卫星光谱，量化 SpaceX Colossus 2 燃气轮机均值 870 kg/hr NOx（峰值 1,250 kg/hr），达加装脱硝装置预期值的 19×（2026-07 时 69 台轮机中仅 14 台装有 SCR）。",
    url: "https://news.mit.edu/2026/data-centers-can-produce-pollution-detectable-from-space-1208",
  },
  {
    source: "HN Newest · Local AI (185 GPUs)",
    title: "MiniCPM5-15B-A2.5B 端侧 IMO 宣称 × GreenCube Local AI Index 首期实测榜",
    detail: "OpenBMB 发布 15B 总参 / 2.5B 激活 MoE（BF16 30.0 GB）；GreenCube 实测 185 块显卡与 10 台家用机（377 模型）：RTX 5090 跑 Llama2-7B Q4 290 tok/s、Qwen4 35B-A3B 24.7 登顶家用智能榜、16 GB 无独显本 2B 模型跑 14–18 tok/s。",
    url: "https://greencube.app/local-ai-index",
  },
  {
    source: "Lobsters #1 · Systems Languages",
    title: "Mihalis Tsoukalos《Zig、C、Rust 与 Go：各自何时出场》",
    detail: "曾写三篇“Zig 胜出”的作者给出四语言决策树：嵌入 C/MCU 用 C；解析不可信网络/加密字节流必选 Rust（无 GC 且防 UAF）；高并发 HTTP/DB 与 CLI 用 Go（GOOS=linux GOARCH=arm64 零 cgo 静态编译）；Zig 0.17 已删 @cImport() 且未到 1.0，适合控制每字节内存与调 C ABI。",
    url: "https://www.mtsoukalos.eu/2026/12/zig-c-rust-and-go-which-one-for-which-job/",
  },
  {
    source: "HN Newest & #22 · Events & macOS",
    title: "40C3 混沌通信大会时刻表出炉 × WSM v0.2.6（Windows Subsystem for macOS）",
    detail: "CCC 第 40 届大会（12 月 27–30 日）Fahrplan 日程上线；GitHub 热门 mxhm11cr/WSM（201 源码+PPM 夹具）把 macOS Tahoe 应用通过后台运行时与桌面窗口集成跑在 Windows x64/ARM64 上。",
    url: "https://github.com/mxhm11cr/WSM",
  },
  {
    source: "HN #28 & #29 · Crypto & GPU Math",
    title: "John D. Cook《Ed448 黄金比例素数》× FragCoord《Shader 数学十重境界》",
    detail: "Ed448 模素数 p = 2^448 - 2^224 - 1 正好满足黄金分割多项式 φ²-φ-1≡0 (φ=2^224)，既是 SafeCurve 又比 P-384 快且避开 NSA 参数质疑；同日 HN 热传十层着色器代数梯度进阶指南。",
    url: "https://www.johndcook.com/blog/2026/12/06/ed448/",
  },
];
