export const M1_DS4_WEAVE_DATA = {
  ds4: {
    repo: "antirez/ds4 (DwarfStar)",
    device: "Apple M5 Max · 128.00 GiB Unified RAM · Metal 4 Tensor API",
    binariesBuilt: 5,
    binaryNames: ["ds4 (2.94 MB)", "ds4-server (3.30 MB)", "ds4-bench (2.88 MB)", "ds4-eval (3.05 MB)", "ds4-agent (3.20 MB)"],
    cpuUnitSuitesPassed: 20,
    cpuUnitSuitesTotal: 20,
    evalCasesValidated: 142,
    metalSuitesPassed: 8,
    metalSuitesTotal: 9,
    v41IndexerScalarMs: 5.95,
    v41IndexerRows4Ms: 2.58,
    v41IndexerBwGBs: 208.0,
    v41IndexerSpeedupX: 2.31,
    kernels: [
      {
        id: "v41_indexer",
        label: "DeepSeek V4.1 Indexer 4-Key Score (1,048,576 rows)",
        ms: 2.58,
        comparisons: 1048576,
        status: "PASS · 0 Bit Drift",
        verdict: "M5 Max Metal 4 实跑 104.8 万行：scalar 5.95 ms (90 GB/s) → rows4 2.58 ms (208 GB/s, 提速 2.31×)，与参考输出逐位一致",
      },
      {
        id: "mxfp4_moe",
        label: "MXFP4 Metal Fused MoE & 4,096 Half-LUT",
        ms: 223.64,
        comparisons: 4096,
        status: "PASS · Byte-Exact A/B",
        verdict: "4,096 组 E8M0/FP4 半精度查表逐位精确，gate/up 误差 0，mid max_abs=2.98e-8，16-row 尾裁剪与 scatter 全部 PASS",
      },
      {
        id: "q8_gemv_red",
        label: "Q8_0 GEMV Reference & Reduction (NSG=1..8)",
        ms: 1376.55,
        comparisons: 575232,
        status: "PASS · 0 Bit Diff",
        verdict: "Q8 Reduction 3,072 用例 (4,096 行) + Full Q8 GEMV 1,024 夹具 (571,136 数值) 实测 0 bit 差异，输入只读哨兵完好",
      },
      {
        id: "qwen4_moe_down",
        label: "Qwen4 MoE Mid/Down & HC-Down Prefill Tiles",
        ms: 5755.04,
        comparisons: 21074780,
        status: "PASS · 21.07M 零漂移",
        verdict: "HC-down 16 管线 92 夹具 + MoE Mid 111.96 万次对比 + MoE Down 1,650 夹具 1,995.5 万次对比全部 0 NaN 载荷差异",
      },
      {
        id: "qwen4_moe_half_bug",
        label: "Qwen4 MoE Half 源码锚点漂移 (实测捕获 FAIL)",
        ms: 825.0,
        comparisons: 0,
        status: "FAIL · Anchor Missing",
        verdict: "tests/test_metal_qwen4_moe_half.m:49 字符串切片锚点在 metal/moe.metal 演进后失配，直接报 source anchor missing/nonunique (exit 2)",
      },
    ],
    bugs: [
      {
        loc: "ds4 tests/test_metal_qwen4_moe_half.m:48-61",
        severity: "HIGH · Metal 单测锚点断裂",
        detail: "production_source() 靠硬编码字符串锚点切取 metal/moe.metal 拼装内核，主文件重构后直接触发 source anchor missing/nonunique 崩溃",
      },
      {
        loc: "ds4 ds4_server.c:6989-6993",
        severity: "HIGH · 本机跨域推理劫持",
        detail: "127.0.0.1:8000 默认无鉴权且 append_cors_headers 硬编码 Access-Control-Allow-Origin: * 与 Allow-Headers: *，任意恶意网页可跨域调用本机推理与会话状态",
      },
      {
        loc: "ds4 Makefile:1498",
        severity: "MEDIUM · 干净检出测试中断",
        detail: "make test 未像 dspark-verify-depth 那样检查 ds4flash.gguf 是否存在就强跑 ./ds4_test，阻断后续 test_layer_pack(97/97) 与 test_sampling 等 8 套纯单测",
      },
      {
        loc: "weave-os/router internal/architecture (go.mod)",
        severity: "MEDIUM · Go 1.27 导出格式失配",
        detail: "96/97 个 internal 包全绿，唯独 architecture 包 18 项 AST 棘轮测试因旧版 x/tools 仅支持 export data v4 而在 Go 1.27.2 (v5) 全部解码报错",
      },
    ],
  },
  weaveRouter: {
    repo: "weave-os/router",
    goVersion: "Go 1.27.2 darwin/arm64",
    okPackages: 96,
    failedPackages: 1,
    totalTestedPackages: 97,
    failedPkgName: "weave-os/router/internal/architecture",
    failedTestsCount: 18,
  },
};

export function evalDs4Kernel({ kernelId = "v41_indexer" } = {}) {
  return M1_DS4_WEAVE_DATA.ds4.kernels.find((k) => k.id === kernelId) || M1_DS4_WEAVE_DATA.ds4.kernels[0];
}

export const M2_SPANNER_FLOOR_FISHER_DATA = {
  spanner: {
    arxiv: "2611.41556",
    repo: "matthew-ritch/spanner",
    mpsMs: 150.2,
    pytestPassed: 59,
    eagerBug: "spanner/load.py:21 顶层 import pandas 被 spanner/__init__.py:21 急切拉起，致无 pandas 的纯 PyTorch MPS 环境连基础权重距离都无法导入",
    cases: [
      { id: "identical_clone", label: "同源原始权重 (Self)", yanaiGcd: 1.0, spannerDeg: 0.024, frobRel: 0.0, note: "自身子空间完全重合，Yanai 广义决定系数 GCD=1.0000" },
      { id: "swiglu_perm", label: "SwiGLU 2048 维隐藏神经元随机洗牌", yanaiGcd: 1.0, spannerDeg: 0.031, frobRel: 1.4139, note: "朴素 Frobenius 距离暴涨至 1.4139 误判为异源模型，Spanner 保持 D=0.031° 一眼识破同源换壳！" },
      { id: "lora_r16", label: "轻量 LoRA 微调 (rank=16)", yanaiGcd: 0.998331, spannerDeg: 2.341, frobRel: 0.0183, note: "低秩微调仅引入 2.341° 子空间偏转，清晰锁定父系血统" },
      { id: "sft_r64", label: "深度指令微调 (rank=64)", yanaiGcd: 0.734737, spannerDeg: 31.0, frobRel: 0.3271, note: "显著功能迁移呈平滑测地角增长 (31.0°)，满足伪度量三角不等式" },
      { id: "unrelated_init", label: "异源独立预训练模型 (Unrelated)", yanaiGcd: 0.124056, spannerDeg: 69.377, frobRel: 1.4144, note: "独立随机初始化模型近似正交 (69.38°)，与同源洗牌拉开 >2,200× 角度鸿沟" },
    ],
  },
  mindTheFloor: {
    arxiv: "2612.11940",
    repo: "MonishSoundarRaj/mind-the-floor",
    pytestPassed: 19,
    pytestSkipped: 5,
    sha256Verified: true,
    benchmarks: [
      { id: "kinetics_gebd", label: "Kinetics-GEBD 事件边界", floorScore: 78.2, sotaScore: 78.5, sharePct: 99.6, strategy: "不看画面盲打 9 个等距时间点", note: "盲猜 9 等分网格在 Avg F1 上拿走 99.6% 分数，直接追平强监督边界检测器" },
      { id: "anet_captions", label: "ActivityNet Captions 定位", floorScore: 34.6, sotaScore: 43.8, sharePct: 79.0, strategy: "不看画面永远返回整段视频 [0, 1]", note: "34.6 mIoU 击败对比表中 11/12 款开源 Video-LLM (作者实跑亦赢过 3/8 款)" },
      { id: "charades_sta", label: "Charades-STA 动作定位", floorScore: 38.4, sotaScore: 48.6, sharePct: 79.0, strategy: "固定猜测经验相对窗口 [0.22, 0.78]", note: "换用 TimeLens 重标标签后模型排名剧震 (Kendall τ_b 仅 0.16，剔除长度先验回升至 0.82)" },
      { id: "median_9_vtg", label: "9 大主流时序定位基准中位数", floorScore: 79.0, sotaScore: 100.0, sharePct: 79.0, strategy: "floorcheck 纯标注分布零视频下界", note: "主流视频时序基准中位数有 79% 分数根本不需要看视频画面 (15 基准全集亦达 47%)" },
    ],
  },
  riemannianFisher: {
    arxiv: "2612.09279",
    repo: "EduardoTerres/RiemannianFisherModelMerging",
    mpsMs: 2.353,
    pytestPassed: 9,
    pytestFailed: 11,
    methods: [
      { id: "euclid_uniform", label: "朴素欧氏均匀平均 (1/K Σ Rₖ)", orthErr: 6.5856, det: 0.0, manifoldLoss: 69.9233, note: "直接在线性空间相加正交矩阵，行列式坍缩为 0.0，正交性误差飙至 6.59" },
      { id: "euclid_fisher", label: "欧氏 Fisher 加权平均 (Σ Fₖ Rₖ)", orthErr: 5.4775, det: 0.0, manifoldLoss: 56.6726, note: "虽偏向高信息任务，但脱离 SO(64) 流形导致激活范数严重萎缩 (det=0.0)" },
      { id: "riem_uniform", label: "黎曼均匀测地线 exp(1/K Σ log Rₖ)", orthErr: 0.000009, det: 1.000005, manifoldLoss: 72.7254, note: "严格留在 SO(64) 流形 (orth_err=9e-6)，但无视各任务 Fisher 曲率差异导致主导任务失真" },
      { id: "riem_fisher", label: "Fisher 加权黎曼测地线 (OFT-Riemannian)", orthErr: 0.000007, det: 1.0, manifoldLoss: 61.3449, note: "在李代数切空间按 Fisher 曲率加权再指数映射回 SO(64)：det=1.000000，比均匀测地线降低 15.6% 流形损失" },
    ],
  },
};

export function evalSpannerCase({ caseId = "swiglu_perm" } = {}) {
  return M2_SPANNER_FLOOR_FISHER_DATA.spanner.cases.find((c) => c.id === caseId) || M2_SPANNER_FLOOR_FISHER_DATA.spanner.cases[1];
}

export function evalVideoFloor({ benchId = "anet_captions" } = {}) {
  return M2_SPANNER_FLOOR_FISHER_DATA.mindTheFloor.benchmarks.find((b) => b.id === benchId) || M2_SPANNER_FLOOR_FISHER_DATA.mindTheFloor.benchmarks[1];
}

export function evalRiemannianMethod({ methodId = "riem_fisher" } = {}) {
  return M2_SPANNER_FLOOR_FISHER_DATA.riemannianFisher.methods.find((m) => m.id === methodId) || M2_SPANNER_FLOOR_FISHER_DATA.riemannianFisher.methods[3];
}

export const M3_ORJSON_GITLAB_SPONSORS_DATA = {
  orjson: {
    cves: ["CVE-2026-111182", "CVE-2026-111186", "CVE-2026-111189", "CVE-2026-120505", "CVE-2026-120506"],
    dailyDownloadsM: 8.0,
    directPkgs: 3000,
    indirectPkgs: 17000,
    unansweredDays: 103,
    changedRustFiles: 29,
    collisionHex: "0x19b19e5427af313f",
    victimKey: "admin",
    attackerKey: "group:tkim2bobgfja6gmln7n",
    vectors: [
      {
        id: "xxh3_jwt_cache",
        label: "KEY_MAP 64-bit xxh3 碰撞与跨请求 JWT 提权",
        preResult: "{'admin': True} (越权伪造成立!)",
        postResult: "{'group:tkim2bobgfja6gmln7n': True}",
        metric: "xxh3_64 均为 0x19b19e5427af313f",
        detail: "orjson src/deserialize/cache.rs:20 用无种子 xxh3_64 查 2048 槽全局缓存却不比对原字串！攻击者构造同哈希键即可把前序缓存的 'admin' 指鹿为马",
        fix: "meteorjson cache.rs:20 新增 if self.ptr.as_str() != Some(key_str) 退回新建 PyStrRef",
      },
      {
        id: "numpy_oob_write",
        label: "NumPy 浮点/日期数组序列化缓冲区越界写 RCE",
        preResult: "4B 二进制 vs 24B 文本 → 堆越界写!",
        postResult: "按 zmij::Buffer / itoap::MAX_LEN 精确预留",
        metric: "f32: 4B→24B (6.0×) | datetime64: 8B→40B (5.0×)",
        detail: "orjson 序列化 NumPy 数组时按元素二进制字节估算输出缓冲，遇到 -3.4028235e+38 等科学计数法或 RFC3339 时间戳直接写穿堆块触发代码执行",
        fix: "meteorjson serialize/numpy/array.rs:37 引入 FLOAT_MAX_LEN 与 checked reserve_minimum()?",
      },
      {
        id: "gitlab_hidden_pi",
        label: "GitLab 19.2+ 全实例隐藏 DOM Agent 提示词注入",
        preResult: "display:none 强推未固定 ref=HEAD 外链",
        postResult: "Nginx sub_filter 剥离 + !280416 整改中",
        metric: "10–11 月外链变动 12 次 · 0 管理开关",
        detail: "所有 GitLab 19.2+ 工单页暗藏 div.gl-hidden[data-testid='ai-context']，无视 Duo 开关指令 Agent 读取 gitlab.com 项目 34675721 的未锁定 HEAD 文件",
        fix: "自托管实例需在 gitlab.rb 配置 nginx sub_filter 过滤祈使句与 gitlab.com 原始链接",
      },
    ],
  },
  sponsorsSwap: {
    orgFeeRate: 0.06,
    personalFeeRate: 0.0,
    cases: [
      { id: "org_1000", label: "机构单次赞助 $1,000 (6% 费率)", donorPaid: 1060, expectedPayout: 1000, actualPayout: 60, githubKept: 1000, note: "GitHub 扣走赞助人 $1,060，却把 $60 手续费打给作者、把 $1,000 本金记作平台手续费吞掉！" },
      { id: "org_100", label: "机构单次赞助 $100 (6% 费率)", donorPaid: 106, expectedPayout: 100, actualPayout: 6, githubKept: 100, note: "2025-06 / 2025-07 两笔 $100 机构单次赞助均仅到账 $6.00 (恰好等于 6% 手续费字段)" },
      { id: "org_50", label: "机构单次赞助 $50 (6% 费率)", donorPaid: 53, expectedPayout: 50, actualPayout: 3, githubKept: 50, note: "2025-12-01 账单结算实证：Processed Amount 仅 $3.00，94% 捐款被反向划入平台费" },
      { id: "personal_4200", label: "个人单次赞助累计 $4,200 (0% 费率)", donorPaid: 4200, expectedPayout: 4200, actualPayout: 0, githubKept: 4200, note: "因个人赞助手续费为 0%，字段写反后作者实收 0% = $0.00，收据竟印出 Sponsorship: $0 / Fees: $200！" },
    ],
  },
};

export function evalOrjsonVector({ vectorId = "xxh3_jwt_cache" } = {}) {
  return M3_ORJSON_GITLAB_SPONSORS_DATA.orjson.vectors.find((v) => v.id === vectorId) || M3_ORJSON_GITLAB_SPONSORS_DATA.orjson.vectors[0];
}

export function evalSponsorsCase({ caseId = "org_1000" } = {}) {
  return M3_ORJSON_GITLAB_SPONSORS_DATA.sponsorsSwap.cases.find((c) => c.id === caseId) || M3_ORJSON_GITLAB_SPONSORS_DATA.sponsorsSwap.cases[0];
}

export const M4_HEBREW_LLMUTILS_VSTE_DATA = {
  hebrew: {
    repo: "benjoffe/fast-world-calendars",
    addMonthsBenjoffeErrors: 0,
    addMonthsIcuErrors: 84,
    addMonthsTotalCases: 16384,
    algorithms: [
      { id: "hebrew_benjoffe_32bit", label: "Ben Joffe 无分支 32-bit 希伯来历", nsPerDate: 17.67, mDatesPerSec: 56.59, arm64Bytes: 832, fullInt32: true, note: "全 int32 范围 100% 精确、0 查表、ARM64 机器码仅 832 B (比 ICU 小 4.25×，比 glibc 公历还快 1.74×)；add_months 16,384 例 0 错误" },
      { id: "hebrew_shapir", label: "Shapir 有理逼近希伯来历", nsPerDate: 16.327, mDatesPerSec: 61.25, arm64Bytes: 1792, fullInt32: false, note: "窄区间微快，但依赖月份跳号编码且机器码体积为 Ben Joffe 的 2.15×，大范围年份溢出" },
      { id: "hebrew_libhdate", label: "libhdate 传统希伯来历库", nsPerDate: 22.681, mDatesPerSec: 44.09, arm64Bytes: 2148, fullInt32: false, note: "含分支与传统月份偏移，吞吐 44.09M/s，ARM64 代码体积 2,148 B" },
      { id: "hebrew_icu", label: "Unicode ICU 希伯来历引擎", nsPerDate: 27.431, mDatesPerSec: 36.46, arm64Bytes: 3532, fullInt32: false, note: "27.43 ns/date (慢 1.55×)，代码膨胀至 3,532 B，且实测 add_months 在 16,384 用例中爆出 84 处闰月错误！" },
      { id: "hebrew_reingold_dershowitz", label: "Reingold-Dershowitz《历法计算》", nsPerDate: 36.313, mDatesPerSec: 27.54, arm64Bytes: 3420, fullInt32: true, note: "经典浮点/64 位历法教材基准，36.31 ns/date，比 Ben Joffe 32-bit 慢 2.05×" },
      { id: "hebrew_hdate", label: "GNU/Debian hdate 实现", nsPerDate: 39.665, mDatesPerSec: 25.21, arm64Bytes: 5950, fullInt32: false, note: "39.67 ns/date (慢 2.24×)，ARM64 机器码高达 5,950 B (膨胀 7.15×)" },
      { id: "greg_hinnant_libcxx", label: "[对照] Howard Hinnant 公历 (libc++)", nsPerDate: 11.755, mDatesPerSec: 85.07, arm64Bytes: 320, fullInt32: true, note: "C++20 chrono 标准公历算法 (400 年周期 vs 希伯来历 689,472 年周期 + 4 类新年推迟规则)" },
      { id: "greg_glibc", label: "[对照] GNU glibc 公历转换", nsPerDate: 30.739, mDatesPerSec: 32.53, arm64Bytes: 1120, fullInt32: true, note: "30.74 ns/date — 证实无分支希伯来历 (17.67 ns) 甚至显著快于主流系统 C 库的公历实现！" },
    ],
  },
  rustShowHnAudit: {
    llmutilsPassed: 70,
    llmutilsSuites: 33,
    vstePassed: 1,
    findings: [
      {
        id: "llmutils_array_drop",
        target: "Fohlen/llmutils 0.7.0 (src/sse.rs:29)",
        verdict: "JSON 数组静默吞包 (rc=0, stdout='')",
        detail: "open_stream() 仅判断 starts_with('{')，收到合法 JSON 数组 '[{\"choices\":...}]' 时误判成 SSE 流并静默丢弃全部内容且返回退出码 0",
      },
      {
        id: "llmutils_multiline_sse",
        target: "Fohlen/llmutils 0.7.0 (src/sse.rs:59,76)",
        verdict: "W3C 多行 data: SSE 直接崩溃 (rc=1)",
        detail: "for_each_sse_event() 未按空行拼接连续 data: 帧，实测两行合法 SSE JSON 当场报错 EOF while parsing a value at line 1 column 21",
      },
      {
        id: "vste_neg_zero",
        target: "hyperion-zero-vste 0.2.0 (crypto_integrity.rs:18)",
        verdict: "-0.0f32 == +0.0f32 却验签失败!",
        detail: "直接将 IEEE-754 原始字节送入 SHA-256 而未归并符号零，实测 m_pos == m_neg 为 true，但 manifest.verify(&m_neg) 返回 false",
      },
      {
        id: "vste_unkeyed_forgery",
        target: "hyperion-zero-vste 0.2.0 (manifest.rs:19 & simd_engine.rs:6)",
        verdict: "无密钥 SHA-256 伪装签名 + 0 SIMD 指令",
        detail: "所谓 Enclave secure_signature 仅是无密钥明文 SHA-256，篡改矩阵为 999.0 后调 seal() 即可重签通过；SimdMatrixEngine 实为 15 行双层标量循环",
      },
    ],
  },
};

export function evalHebrewAlg({ algId = "hebrew_benjoffe_32bit" } = {}) {
  return M4_HEBREW_LLMUTILS_VSTE_DATA.hebrew.algorithms.find((a) => a.id === algId) || M4_HEBREW_LLMUTILS_VSTE_DATA.hebrew.algorithms[0];
}

export function evalRustFinding({ findingId = "llmutils_array_drop" } = {}) {
  return M4_HEBREW_LLMUTILS_VSTE_DATA.rustShowHnAudit.findings.find((f) => f.id === findingId) || M4_HEBREW_LLMUTILS_VSTE_DATA.rustShowHnAudit.findings[0];
}

export const GEEK_RADAR_0900 = [
  {
    source: "HN #2 / Lobsters #1 · 1,070p",
    title: "Cloudflare 被迫从比利时撤出 1.1.1.1 公共 DNS 解析器",
    detail: "比利时法院要求在递归解析层按域名实施广泛封锁且连带刑事/高额罚金责任，Cloudflare 拒绝破坏 DNS 中立性与隐私边界而关闭当地直连服务。",
    url: "https://blog.cloudflare.com/1111-withdrawal-from-belgium/",
  },
  {
    source: "HN Newest · Blacklight 审计",
    title: "500 篇已发表科学论文被抓获将伪随机数生成器输出充当真实实验测量数据",
    detail: "扫描超百万篇论文原始数据发现 500 篇直接吻合 np.random.seed(42) (精确到小数点后 14 位) 或 MATLAB 默认 randn() 序列，含高引 Nature 论文且 0 篇撤稿。",
    url: "https://blacklight.science/posts/papers-report-rng-data/",
  },
  {
    source: "Lobsters #7 · Black Hat Europe",
    title: "《God Mode at the Border》：尼日利亚、斯里兰卡等 6 国边境护照与签证系统 API 漏洞披露",
    detail: "Eaton 历时一年负责任披露修复多国出入境后台越权漏洞，曾可读写全球政要名流通关档案与签发状态，现已全部修复脱敏公开。",
    url: "https://eaton-works.com/2026/12/10/god-mode-at-the-border/",
  },
  {
    source: "Show HN · Wattlas 卫星核查",
    title: "《Phantom Megawatts》：全美 1,267 座数据中心园区环评许可 vs 宣传算力审计",
    detail: "42% (551 座) 尚未拿到场地许可；25 座宣称兆瓦数超出物理环评上限 3× 以上（纸面 16.9 GW vs 物理上限 2.5 GW，密苏里 Project Spade 虚标达 48.9×）。",
    url: "https://wattlas.io/reports/phantom-mw-2026/",
  },
  {
    source: "Lobsters #8 & #14 · Formal & PQC",
    title: "José Valim 用 9.5 万行 Lean 4 证明 Elixir v1.21 集合论类型 150 条定律 & 后量子 MLS 体积实测",
    detail: "Lynx 形式化证明顺手揪出 Elixir/Erlang/Hex 十余处隐藏 Bug；同档实测千人加密群升级 ML-KEM+ML-DSA 后 MLS 入群状态从 294 KB 暴涨至 6.3 MB (21.4×)。",
    url: "https://dashbit.co/blog/formal-verification-of-elixir-set-theoretic-types",
  },
  {
    source: "HN #3 / #8 / #22 · Frontier AI",
    title: "DeepMind 发布 AlphaFold Kinome 细胞激酶组图谱 · Qwen-SVG 开源 · Zyphra ZAYA1.5-8B 扩散解码",
    detail: "AlphaFold Kinome 绘出细胞内部激酶信号网；ZAYA1.5-8B-Diffusion (1.3B 激活) 单次前向自投机解码提速 2.1×，SWE-bench Verified 达 61.1%。",
    url: "https://deepmind.google/blog/alphafold-kinome-mapping-the-internal-wiring-of-the-cell/",
  },
];
