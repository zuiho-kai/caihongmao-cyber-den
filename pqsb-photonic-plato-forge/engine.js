(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.Lab73Engine = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // 1. M1: PQSB (EspressoSystems/PQSB) measured & estimated figures on Apple M5 Max vs M3 GPU & RTX 5090
  const PQSB_RATES = [
    { id: "rtx5090", label: "RTX 5090 CUDA", segwitMs: 4050.0, legacyNonceMs: 4340.0, legacySubMs: 595.0, source: "published (BENCHMARKS.md)" },
    { id: "m5max_metal", label: "Apple M5 Max Metal GPU", segwitMs: 315.81, legacyNonceMs: 309.44, legacySubMs: 69.07, source: "measured live 2026-12-06" },
    { id: "m5max_armsha", label: "Apple M5 Max ARM-SHA CPU", segwitMs: 119.92, legacyNonceMs: 83.89, legacySubMs: 20.97, source: "measured live 2026-12-06" },
    { id: "m3_metal", label: "MacBook M3 10C Metal GPU", segwitMs: 51.6, legacyNonceMs: 53.3, legacySubMs: 12.0, source: "published (BENCHMARKS.md)" },
    { id: "xeon4", label: "4× Xeon AVX-512 + SHA", segwitMs: 42.1, legacyNonceMs: 33.4, legacySubMs: 6.8, source: "published (BENCHMARKS.md)" },
  ];

  const PQSB_SEGWIT_LEVELS = [
    { level: 64, pos: 9, commits: 79, pins: 4, scriptBytes: 1985, ops: 201, triesPow: 15.79, m5Sec: 0.0002, m3Text: "<1 s", rtxText: "<1 s", note: "M5 Max 实测 Level 72 同脚本结构，0.03s 出解" },
    { level: 72, pos: 9, commits: 79, pins: 4, scriptBytes: 1985, ops: 201, triesPow: 23.79, m5Sec: 0.047, m3Text: "<1 s", rtxText: "<1 s", note: "M5 Max Metal 实签 4,194,304 次仅 0.03s (total 0.10s)，libbitcoinconsensus=True" },
    { level: 80, pos: 9, commits: 79, pins: 4, scriptBytes: 1985, ops: 201, triesPow: 31.79, m5Sec: 12.0, m3Text: "73 s", rtxText: "<1 s", note: "标准 P2WSH 中继 (1060 vB)，M5 Max 从 M3 的 73s 压到 12s (6.12×)" },
    { level: 87, pos: 8, commits: 88, pins: 6, scriptBytes: 2176, ops: 201, triesPow: 37.79, m5Sec: 780.0, m3Text: "77 min", rtxText: "59 s", note: "6 个钉子把伪造排列从 120 压到 2，M5 Max 约 13 min" },
    { level: 88, pos: 9, commits: 79, pins: 4, scriptBytes: 1985, ops: 201, triesPow: 39.79, m5Sec: 3000.0, m3Text: "5.2 h", rtxText: "4 min", note: "已在比特币主网区块 978,542 实际花费（1060 vB，libbitcoinconsensus 通过）" },
    { level: 95, pos: 8, commits: 88, pins: 6, scriptBytes: 2176, ops: 201, triesPow: 45.79, m5Sec: 192240.0, m3Text: "14 d", rtxText: "4.2 h", note: "P2WSH 上限附近最高档，M5 Max 预计 53.4 h" },
  ];

  const PQSB_LEGACY_LEVELS = [
    { level: 92, D: "57,57,57,57", scriptBytes: 9987, ops: 199, triesPow: 19.80, m5Sec: 0.01, m3Text: "<1 s", rtxText: "<1 s", note: "测试与低工作量演示档" },
    { level: 100, D: "56,57,57,57", scriptBytes: 9987, ops: 199, triesPow: 26.11, m5Sec: 0.3, m3Text: "1 s", rtxText: "<1 s", note: "M5 Max 1 秒内出解" },
    { level: 108, D: "56,56,57,57", scriptBytes: 9987, ops: 199, triesPow: 27.25, m5Sec: 1.0, m3Text: "7 s", rtxText: "<1 s", note: "M5 Max 预期 1 s" },
    { level: 116, D: "56,56,56,57", scriptBytes: 9987, ops: 199, triesPow: 28.05, m5Sec: 2.0, m3Text: "14 s", rtxText: "<1 s", note: "M5 Max 预期 2 s" },
    { level: 124, D: "56,56,56,56", scriptBytes: 9987, ops: 199, triesPow: 28.71, m5Sec: 4.0, m3Text: "24 s", rtxText: "<1 s", note: "主网区块 978,560 已花费！M5 Max 实签 1.68s (146.6M nonce + 66.5M subset)" },
    { level: 132, D: "55,56,56,56", scriptBytes: 10000, ops: 199, triesPow: 35.15, m5Sec: 120.0, m3Text: "12 min", rtxText: "9 s", note: "132-bit 古典伪造抗性，M5 Max 预期 2 min" },
    { level: 140, D: "56,56,55,55", scriptBytes: 9995, ops: 198, triesPow: 41.27, m5Sec: 10440.0, m3Text: "17 h", rtxText: "14 min", note: "接近 10,000B 脚本上限，M5 Max 预期 2.9 h" },
  ];

  const EMUDHRA_KEYS = [
    { d: 1, label: "d = 1 (Generator G)", qx: "aa87ca22be8b05378eb1c71ef320ad746e1d3b628ba79b9859f741e082542a38...", spki16: "8c2eb3e0b8d6cc2a", origin: "基准生成元" },
    { d: 2, label: "d = 2 (BoringSSL JWK)", qx: "08d999057ba3d2d969260045c55b97f089025959a6f434d651d207d19fb96e9e...", spki16: "a92a5efad5fe699f", origin: "Google BoringSSL 测试向量" },
    { d: 3, label: "d = 3 (BoringSSL JWK)", qx: "077a41d4606ffa1464793c7e5fdc7d98cb9d3910202dcd06bea4f240d3566da6...", spki16: "66a492e408a8e7bc", origin: "Google BoringSSL 测试向量" },
    { d: 4, label: "d = 4 (eMudhra 实网中级 CA)", qx: "138251cd52ac9298c1c8aad977321deb97e709bd0b4ca0aca55dc8ad51dcfc9d...", spki16: "ea5397c853863a1f", origin: "2026-10 Chrome CRLSet 吊销 · paranoid_crypto BSGS 抓获" },
    { d: 255, label: "d = 255 (1-byte 边界)", qx: "913ee585ac49138778366888055f6e18874e4ba0f45c6c0d9cdc23c662401ae2...", spki16: "58e0ea50d0563423", origin: "badkeys 事后补齐的单字节黑名单上界" },
  ];

  function bsgsSteps(boundBits) {
    const M = Math.pow(2, boundBits);
    const m = Math.ceil(Math.sqrt(M));
    return { boundBits, searchSpace: M, tableSize: m, babySteps: m, maxGiantSteps: m, totalGroupOps: 2 * m };
  }

  // 2. M2: Photonic Reservoir Compressor audit (real runs on Apple M5 Max 2026-12-06)
  const PHOTONIC_BENCH = {
    mackey: {
      label: "Mackey-Glass 混沌序列 (4000 步, raw rANS = 3,434 B)",
      rawBytes: 3434,
      rows: [
        { method: "Photonic Intensity-Only (|a|², N=64)", bytes: 1654, ratio: 2.076, mse: 5.086e-3, tag: "退化", note: "按 ARCHITECTURE.md §3.2 仅取 |a|² 光强，弱激励下丢失符号，100% 退化为盲 Delta" },
        { method: "Delta + 12-bit rANS (盲差分基线)", bytes: 1654, ratio: 2.076, mse: 5.086e-3, tag: "基线", note: "无任何物理/神经模型，直接前向一阶差分" },
        { method: "Zstandard -19 (raw int16)", bytes: 2573, ratio: 1.335, mse: null, tag: "通用", note: "通用 LZ 压缩对连续波形预测极差" },
        { method: "LZMA (raw int16)", bytes: 2124, ratio: 1.617, mse: null, tag: "通用", note: "比 Zstd 好但仍远不如预测编码" },
        { method: "Photonic Coherent (3N=192, hw=True)", bytes: 861, ratio: 3.988, mse: 1.830e-4, tag: "悖论", note: "35dB 噪声+8-bit ADC 压低 MSE (2.92e-4→1.83e-4)，却把信息熵从 3.051 拉高到 3.127 b/s" },
        { method: "Photonic Coherent (3N=192, Ideal)", bytes: 842, ratio: 4.078, mse: 2.918e-4, tag: "偷跑", note: "sim_reservoir.py 实测偷用 Re(a), Im(a), |a|² 相干全特征（需 3 倍均衡相干接收机）" },
        { method: "Linear AR(8) + 12-bit rANS", bytes: 790, ratio: 4.347, mse: 8.380e-5, tag: "胜出", note: "8 个线性抽头最小二乘完胜所有尺寸光子储备池（省 43–107 字节）" },
        { method: "Digital ESN (tanh, N=64) + rANS", bytes: 783, ratio: 4.386, mse: 7.492e-4, tag: "最优", note: "数字 tanh 回声状态网络在压缩率上略胜 AR(8)" },
      ],
    },
    rf64: {
      label: "64-QAM / RRC + Saleh/Rapp 非线性功放 + 多径 (3000 步, raw rANS = 2,386 B)",
      rawBytes: 2386,
      rows: [
        { method: "Photonic Intensity-Only (|a|², N=64)", bytes: 1831, ratio: 1.303, mse: 2.580e-2, tag: "退化", note: "同样 100% 退化为盲 Delta" },
        { method: "Delta + 12-bit rANS", bytes: 1831, ratio: 1.303, mse: 2.580e-2, tag: "基线", note: "盲一阶差分" },
        { method: "Zstandard -19 (raw int16)", bytes: 2083, ratio: 1.145, mse: null, tag: "通用", note: "几乎压缩不动" },
        { method: "LZMA (raw int16)", bytes: 1940, ratio: 1.230, mse: null, tag: "通用", note: "通用压缩天花板" },
        { method: "Photonic Coherent (3N=192, Ideal)", bytes: 942, ratio: 2.533, mse: 6.472e-4, tag: "偷跑", note: "靠 Re/Im 相干正交分量才接近 AR(8)" },
        { method: "Linear AR(8) + 12-bit rANS", bytes: 928, ratio: 2.571, mse: 6.120e-4, tag: "胜出", note: "在非线性功放场景依然打赢光子储备池" },
        { method: "Digital ESN (tanh, N=64) + rANS", bytes: 920, ratio: 2.593, mse: 5.837e-4, tag: "最优", note: "本项最佳无损字节数" },
      ],
    },
    lorenz: {
      label: "Lorenz 混沌吸引子 3D ODE (4000 步, raw rANS = 2,994 B)",
      rawBytes: 2994,
      rows: [
        { method: "Photonic Intensity-Only (|a|², N=64)", bytes: 1555, ratio: 1.925, mse: 2.591e-3, tag: "退化", note: "三组实验全部与 Delta 完全重合，无一例外" },
        { method: "Delta + 12-bit rANS", bytes: 1555, ratio: 1.925, mse: 2.591e-3, tag: "基线", note: "盲差分" },
        { method: "Zstandard -19 (raw int16)", bytes: 2334, ratio: 1.283, mse: null, tag: "通用", note: "通用压缩" },
        { method: "LZMA (raw int16)", bytes: 1744, ratio: 1.717, mse: null, tag: "通用", note: "通用压缩" },
        { method: "Photonic Coherent (3N=192, Ideal)", bytes: 653, ratio: 4.585, mse: 7.558e-5, tag: "持平", note: "勉强追平 AR(8)（多 1 B）" },
        { method: "Linear AR(8) + 12-bit rANS", bytes: 652, ratio: 4.592, mse: 4.078e-5, tag: "强基线", note: "线性回归在短步长上极强" },
        { method: "Digital ESN (tanh, N=64) + rANS", bytes: 533, ratio: 5.617, mse: 2.855e-5, tag: "碾压", note: "真正的强非线性记忆显现：比 AR(8) 和光子储备池少 119–120 字节！" },
      ],
    },
  };

  const PHOTONIC_ENERGY = [
    { name: "8-bit ADC (10 GSa/s × 3N 路)", pj: 16.666667, share: 79.36, color: "#fb7185" },
    { name: "Modulator 调制驱动", pj: 1.666667, share: 7.94, color: "#fbbf24" },
    { name: "12-bit rANS 数字编码后端", pj: 1.666667, share: 7.94, color: "#a78bfa" },
    { name: "激光器电光效率 (20% WPE)", pj: 0.833333, share: 3.97, color: "#38bdf8" },
    { name: "Ge 光电探测器 / TIA", pj: 0.166667, share: 0.79, color: "#22d3ee" },
    { name: "SiN 光子微环核心本体", pj: 0.000460, share: 0.0022, color: "#34d399" },
  ];

  function simulateIntensityCollapse(inputScale, bias) {
    // Shows why |a|^2 at weak input_scale=0.05 without DC optical bias folds +u and -u together
    const pts = [];
    for (let u = -1.0; u <= 1.001; u += 0.1) {
      const aRe = bias + inputScale * u;
      const aIm = 0.25 * inputScale * u;
      const intensity = aRe * aRe + aIm * aIm;
      pts.push({ u: Number(u.toFixed(2)), aRe: Number(aRe.toFixed(4)), intensity: Number(intensity.toFixed(6)) });
    }
    const pos = pts.find((p) => p.u === 1.0).intensity;
    const neg = pts.find((p) => p.u === -1.0).intensity;
    const asym = Math.abs(pos - neg) / Math.max(pos + neg, 1e-12);
    return { pts, signSeparability: asym };
  }

  // 3. M3: Plato's Key (Hazy Research) + Junie K2V1 500K Context
  const PLATOS_PCA_CURVE = [
    { k: 16, relAccPct: 4, localCosine: 0.9941 },
    { k: 64, relAccPct: 38, localCosine: 0.9985 },
    { k: 128, relAccPct: 58, localCosine: 0.9991 },
    { k: 256, relAccPct: 74, localCosine: 0.9991 },
    { k: 512, relAccPct: 87, localCosine: 0.9991 },
  ];

  function k2v1MemoryBudget(ctxK) {
    // Inkling-2-Mini 26.4B-A3.4B UD-Q3_K_XL (~12.7 GiB weights)
    // Stock Q8 KV scales linearly (~16+ GiB at 500K); Junie K2V1 keeps ~2-bit compressed KV in VRAM (~25% of Q8) + 300KiB/layer prefetch
    const weightsGiB = 12.7;
    const q8KvGiB = (ctxK / 500) * 8.4; // >8 GiB at 500K per blog
    const stockTotalGiB = weightsGiB + q8KvGiB + 1.8; // + prefill attention mask / buffers
    const k2v1VramGiB = weightsGiB + q8KvGiB * 0.25 + 0.7; // fits in 15.5 GiB at 500K (~14.8@32K, 15.2@384K, 15.5@500K)
    const clampedK2V1 = Math.min(15.55, 14.7 + (ctxK / 500) * 0.8);
    return {
      ctxK,
      stockVramGiB: Number(stockTotalGiB.toFixed(2)),
      k2v1VramGiB: Number(clampedK2V1.toFixed(2)),
      ramOffloadGiB: Number(q8KvGiB.toFixed(2)),
      fits16Gb: clampedK2V1 <= 16.0,
      stockFits16Gb: stockTotalGiB <= 16.0,
      stockFits24Gb: stockTotalGiB <= 24.0,
    };
  }

  // 4. M4: 12:00 Geek Street Radar
  const RADAR_ITEMS = [
    {
      hot: true,
      tag: "HN NEWEST · ARC-AGI",
      title: "ARC Prize 2026：符号建模元年 (91.25% / 72.56%)",
      body: "Yi-Chia Chen 以 91.25% 夺 ARC-AGI-2 冠军（两独立 Agent 写代码验证+第三裁决）；Tufa Labs 靠自建游戏模拟器夺 ARC-AGI-3 第一 (72.56%)；76M 参数循环 Transformer Looped mdlARC 刷到 35.69%。",
    },
    {
      hot: true,
      tag: "LOBSTERS · CRYPTO",
      title: "eMudhra d=4 P-384 私钥泄露复盘 (badkeys)",
      body: "Hanno Böck 披露：他早已写出 d≤16 测试脚本却想用 Kangaroo 算法迟迟未入黑名单，反而是 Wayne 受其 issue 启发用 Google paranoid_crypto 的 BSGS 在 CCADB 里一枪抓出中级 CA d=4！",
    },
    {
      hot: true,
      tag: "LOBSTERS · HARDWARE",
      title: "二手 5G 路由器自带“带我姓氏的 Tailscale 后门”",
      body: "Telstra 5G Modem 2 (MT6890) 到货即连入陌生人 tailnet 当出口节点暴露整个内网，节点名被买家询价次日改成了买家姓氏，固件里还藏着全网卡监听的免密 root shell！作者连夜移植 Linux 6.12。",
    },
    {
      hot: false,
      tag: "HN NEWEST · SECURITY",
      title: "LLCrawler 11 月假爬虫普查：59% 在扫 .env",
      body: "5,543 次自称 GPTBot/ClaudeBot/Googlebot 的请求中 35% IP 伪造、59% 直接探测 /.env 与 /.git/config；95 个假爬虫 IP 来自 GCP，有单机轮换 10 个爬虫假名。",
    },
    {
      hot: false,
      tag: "HN NEWEST · PQC",
      title: "PqSniff：路由器单文件嗅探家庭后量子协商率",
      body: "轻量 Rust 工具用内核 BPF 只截 TLS ClientHello/ServerHello 与 QUIC RFC 9001 初始包，实时统计每台设备是否真正协商了 X25519MLKEM768。",
    },
    {
      hot: false,
      tag: "HN TOP · SHOW HN",
      title: "Bebox 单进程全栈运行时 & The After Math 随笔",
      body: "bebox.run 把 TLS、网关、嵌入式库与多语言句柄塞进单二进制；Xianbang Wang 借数学竞赛回忆探讨 AI 攻克前沿数学后人类数学家的去向。",
    },
  ];

  return {
    PQSB_RATES,
    PQSB_SEGWIT_LEVELS,
    PQSB_LEGACY_LEVELS,
    EMUDHRA_KEYS,
    bsgsSteps,
    PHOTONIC_BENCH,
    PHOTONIC_ENERGY,
    simulateIntensityCollapse,
    PLATOS_PCA_CURVE,
    k2v1MemoryBudget,
    RADAR_ITEMS,
  };
});
