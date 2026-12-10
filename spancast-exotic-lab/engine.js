/**
 * Lab 68 Pure-JS Audit & Computational Engine:
 *   - M1: Spancast-98M (arXiv:2612.05048) Grouped State Channel, Null-Key Attention & Parallel Tree Draft
 *   - M2: BloatTokenizer32K C++17 Curriculum Tokenizer vs Spancast-32K & Qwen3-151K Audit
 *   - M3: OpenAI Math (Dec 4, 2026) Exotic Four-Spheres (Knot-Bar Spheres, Polygon Monodromy & J(4,2n) Character Curve)
 *   - M4: Post-Quantum 4 KB Cookie Drop Cliff (Chromium) & GitHub SSH KEX Downgrade + 17:00 Geek Street Radar
 */

// ---------------------------------------------------------------------------
// 1. M1: Real Spancast-98M (step_72000.pt) Telemetry on Apple M5 Max
// ---------------------------------------------------------------------------

export const SPANCAST_AUDIT = {
  model: "Hoyant-Su/Spancast-98M",
  checkpoint: "step_72000.pt (394.4 MB · strict=True)",
  vocabSize: 32768,
  totalParams: 98581980,
  embParams: 25165824,
  backboneTotal: 73416156,
  gscParams: 41287680,
  nullKeyAndMemParams: 28558044,
  interfaceParams: 3570432,
  config: {
    layers: 6,
    width: 768,
    heads: 12,
    headDim: 64,
    gscGroupDim: 32,
    gscPrefixGroups: 96,
    gscDecoderGroups: 64,
    decoderHeads: 16,
    decoderCells: 2,
    stage0Depth: 4,
    stage1Depth: 2,
    stage2Depth: 2,
    draftCapacity: 32,
    ropeBase: 65536,
  },
  m5MaxTimingsMs: {
    cpuContext: 155.63,
    mpsContext: 73.22,
    cpuStage0: 13.46,
    cpuStage1: 9.02,
    promptTokens: 127,
  },
  mixLexSoftmax: [0.4715, 0.0289, 0.0777, 0.3962, 0.0257, 0.0],
  mixCtxSoftmax: [0.0, 0.0, 0.0, 0.0002, 0.6354, 0.3644],
  prefixLayers: [
    { layer: 0, gammaMean: 1.71, gammaMax: 1.946, tauMean: 1.2181, sRms: 1.0, alphaMixRms: 0.008 },
    { layer: 1, gammaMean: 1.7087, gammaMax: 1.9897, tauMean: 1.0087, sRms: 1.0, alphaMixRms: 0.0096 },
    { layer: 2, gammaMean: 1.7133, gammaMax: 2.1574, tauMean: 1.1062, sRms: 1.0, alphaMixRms: 0.0068 },
    { layer: 3, gammaMean: 1.6851, gammaMax: 1.964, tauMean: 1.1252, sRms: 1.0, alphaMixRms: 0.0073 },
    { layer: 4, gammaMean: 2.0464, gammaMax: 6.0452, tauMean: 1.1171, sRms: 1.0, alphaMixRms: 0.0071 },
    { layer: 5, gammaMean: 1.6988, gammaMax: 2.4807, tauMean: 1.1789, sRms: 1.0, alphaMixRms: 0.018 },
  ],
  draftPreview: " query_states.shape[-1] ** -0.5\n    logits = (query_states @ key_states.transpose(-1, -2))",
  draftTokens: [
    { tok: "Ġquery", s0Conf: 0.9605, s1Conf: 0.9157, s1Gate: 0.9245 },
    { tok: "_", s0Conf: 0.9917, s1Conf: 0.9995, s1Gate: 0.997 },
    { tok: "states", s0Conf: 0.9926, s1Conf: 0.9992, s1Gate: 0.9993 },
    { tok: ".", s0Conf: 0.995, s1Conf: 0.994, s1Gate: 0.9675 },
    { tok: "shape", s0Conf: 0.995, s1Conf: 0.9867, s1Gate: 0.988 },
    { tok: "[-", s0Conf: 0.9605, s1Conf: 0.9753, s1Gate: 0.9723 },
    { tok: "1", s0Conf: 0.9827, s1Conf: 0.9972, s1Gate: 0.9872 },
    { tok: "]", s0Conf: 0.9886, s1Conf: 0.999, s1Gate: 0.9588 },
    { tok: "Ġ**", s0Conf: 0.9606, s1Conf: 0.9617, s1Gate: 0.982 },
    { tok: "Ġ-", s0Conf: 0.9647, s1Conf: 0.9953, s1Gate: 0.9611 },
    { tok: "0", s0Conf: 0.9383, s1Conf: 0.9102, s1Gate: 0.9059 },
    { tok: ".", s0Conf: 0.9593, s1Conf: 0.9999, s1Gate: 0.9796 },
    { tok: "5", s0Conf: 0.9515, s1Conf: 0.983, s1Gate: 0.8586 },
    { tok: "ĊĠĠĠ", s0Conf: 0.9485, s1Conf: 0.99, s1Gate: 0.7443 },
    { tok: "Ġlogits", s0Conf: 0.6766, s1Conf: 0.668, s1Gate: 0.7476 },
  ],
  // Real 127-token trace: [idx, token, L0_null_prob, L5_null_prob]
  traceTokens: [
    [0, "def", 0.9956, 0.7757], [1, "Ġcompute", 0.9857, 0.735], [2, "_", 0.8836, 0.7586],
    [3, "null", 0.9481, 0.7164], [4, "_", 0.8633, 0.7474], [5, "key", 0.8587, 0.6984],
    [6, "_", 0.8688, 0.7374], [7, "attention", 0.9557, 0.6787], [8, "(", 0.8104, 0.5854],
    [9, "query", 0.9647, 0.5944], [10, "_", 0.8988, 0.6613], [11, "states", 0.9363, 0.5728],
    [12, ",", 0.8258, 0.4618], [13, "Ġkey", 0.863, 0.5065], [14, "_", 0.9047, 0.5195],
    [15, "states", 0.879, 0.482], [16, ",", 0.8099, 0.4302], [17, "Ġvalue", 0.8922, 0.5057],
    [18, "_", 0.8955, 0.4893], [19, "states", 0.8703, 0.4472], [20, ",", 0.812, 0.4238],
    [21, "Ġtau", 0.9619, 0.5834], [22, "_", 0.8781, 0.5321], [23, "gate", 0.9619, 0.5305],
    [24, "):", 0.7869, 0.5948], [25, "ĊĠĠĠ", 0.8393, 0.4786], [26, "Ġ\"\"\"", 0.8135, 0.5613],
    [27, "Ver", 0.9753, 0.7946], [28, "batim", 0.9535, 0.5403], [29, "Ġcopy", 0.9228, 0.5698],
    [30, "Ġshould", 0.8397, 0.521], [31, "Ġtrigger", 0.9059, 0.4479], [32, "Ġsh", 0.9317, 0.7613],
    [33, "arp", 0.9045, 0.5457], [34, "Ġattention", 0.8139, 0.5196], [35, ",", 0.8227, 0.3796],
    [36, "Ġwhile", 0.8939, 0.3594], [37, "Ġno", 0.9525, 0.4903], [38, "vel", 0.932, 0.4492],
    [39, "Ġtokens", 0.8361, 0.4984], [40, "Ġab", 0.9166, 0.8121], [41, "st", 0.9361, 0.8065],
    [42, "ain", 0.9336, 0.6726], [43, "Ġto", 0.7921, 0.4829], [44, "Ġnull", 0.8712, 0.4535],
    [45, "Ġkey", 0.8311, 0.4748], [46, ".\"\"\"", 0.7661, 0.5128], [47, "ĊĠĠĠ", 0.7705, 0.3639],
    [48, "Ġscale", 0.9499, 0.5292], [49, "_", 0.8698, 0.5365], [50, "factor", 0.9339, 0.5451],
    [51, "Ġ=", 0.8267, 0.4528], [52, "Ġquery", 0.9484, 0.375], [53, "_", 0.8868, 0.4254],
    [54, "states", 0.8809, 0.4398], [55, ".", 0.8461, 0.551], [56, "shape", 0.953, 0.6619],
    [57, "[-", 0.869, 0.544], [58, "1", 0.9361, 0.5334], [59, "]", 0.7531, 0.4595],
    [60, "Ġ**", 0.817, 0.4625], [61, "Ġ-", 0.8369, 0.4296], [62, "0", 0.8426, 0.5973],
    [63, ".", 0.8089, 0.679], [64, "5", 0.8932, 0.4638], [65, "ĊĠĠĠ", 0.716, 0.3006],
    [66, "Ġlogits", 0.9317, 0.4611], [67, "Ġ=", 0.8225, 0.4261], [68, "Ġ(", 0.864, 0.4473],
    [69, "query", 0.9245, 0.3838], [70, "_", 0.8831, 0.4157], [71, "states", 0.8612, 0.3803],
    [72, "Ġ@", 0.8426, 0.3895], [73, "Ġkey", 0.925, 0.3604], [74, "_", 0.8655, 0.4028],
    [75, "states", 0.8202, 0.3752], [76, ".", 0.8328, 0.502], [77, "transpose", 0.9521, 0.5666],
    [78, "(-", 0.8057, 0.4635], [79, "1", 0.8836, 0.4377], [80, ",", 0.7608, 0.4619],
    [81, "Ġ-", 0.7603, 0.4456], [82, "2", 0.8891, 0.4033], [83, "))", 0.7421, 0.4114],
    [84, "Ġ*", 0.8269, 0.3629], [85, "Ġscale", 0.9314, 0.4143], [86, "_", 0.8427, 0.4998],
    [87, "factor", 0.9207, 0.4047], [88, "Ġ-", 0.7819, 0.353], [89, "Ġtau", 0.9097, 0.4254],
    [90, "_", 0.8548, 0.4177], [91, "gate", 0.9125, 0.392], [92, "ĊĠĠĠ", 0.7482, 0.2939],
    [93, "Ġreturn", 0.8491, 0.3438], [94, "Ġlogits", 0.906, 0.452], [95, "Ċ", 0.7594, 0.5945],
    [96, "Ċ", 0.8186, 0.5635], [97, "def", 0.8379, 0.4306], [98, "Ġrun", 0.9634, 0.5695],
    [99, "_", 0.8445, 0.5105], [100, "null", 0.8736, 0.5076], [101, "_", 0.8199, 0.5093],
    [102, "key", 0.8398, 0.5076], [103, "_", 0.8268, 0.4877], [104, "verification", 0.8959, 0.5834],
    [105, "(", 0.7331, 0.4212], [106, "query", 0.9233, 0.3645], [107, "_", 0.8696, 0.3739],
    [108, "states", 0.8675, 0.3386], [109, ",", 0.7944, 0.2964], [110, "Ġkey", 0.8569, 0.341],
    [111, "_", 0.8673, 0.3312], [112, "states", 0.8349, 0.3394], [113, ",", 0.7869, 0.269],
    [114, "Ġvalue", 0.8578, 0.3516], [115, "_", 0.8603, 0.3602], [116, "states", 0.8294, 0.35],
    [117, ",", 0.7786, 0.3049], [118, "Ġtau", 0.9176, 0.3743], [119, "_", 0.8516, 0.3826],
    [120, "gate", 0.919, 0.3216], [121, "):", 0.7172, 0.4782], [122, "ĊĠĠĠ", 0.7404, 0.2766],
    [123, "Ġscale", 0.936, 0.3731], [124, "_", 0.8552, 0.3973], [125, "factor", 0.9197, 0.3972],
    [126, "Ġ=", 0.8173, 0.2799],
  ],
  h100Bench: [
    { target: "Gemma-3-27B", family: "Google Gemma", arItl: 21.06, tau: 10.31, spancastItl: 4.35, speedup: 4.84 },
    { target: "StarCoder2-15B", family: "BigCode StarCoder2", arItl: 12.11, tau: 9.02, spancastItl: 2.41, speedup: 5.02 },
    { target: "Yi-1.5-9B", family: "01.AI Yi", arItl: 7.62, tau: 9.17, spancastItl: 1.75, speedup: 4.35 },
    { target: "GLM-4-32B", family: "Zhipu GLM", arItl: 24.14, tau: 7.83, spancastItl: 5.33, speedup: 4.53 },
    { target: "Qwen2.5-32B", family: "Alibaba Qwen2.5", arItl: 24.26, tau: 6.88, spancastItl: 5.68, speedup: 4.27 },
    { target: "OpenCoder-8B", family: "OpenCoder", arItl: 6.02, tau: 8.15, spancastItl: 1.52, speedup: 3.96 },
    { target: "Falcon3-7B", family: "TII Falcon", arItl: 5.79, tau: 8.3, spancastItl: 1.5, speedup: 3.86 },
    { target: "Qwen3-14B", family: "Alibaba Qwen3", arItl: 11.03, tau: 7.17, spancastItl: 2.93, speedup: 3.76 },
    { target: "Llama-3.1-8B", family: "Meta Llama", arItl: 6.16, tau: 7.49, spancastItl: 1.64, speedup: 3.76 },
    { target: "Granite-3.3-8B", family: "IBM Granite", arItl: 6.94, tau: 8.12, spancastItl: 1.88, speedup: 3.69 },
    { target: "Muse-Glimmer-30B", family: "Meta Muse", arItl: 21.16, tau: 7.61, spancastItl: 5.8, speedup: 3.65 },
    { target: "EXAONE-3.5-7.8B", family: "LG EXAONE", arItl: 6.26, tau: 6.59, spancastItl: 1.79, speedup: 3.5 },
    { target: "Qwen3-8B", family: "Alibaba Qwen3", arItl: 6.61, tau: 6.98, spancastItl: 1.9, speedup: 3.48 },
    { target: "OLMo-2-7B", family: "AI2 OLMo", arItl: 6.03, tau: 6.79, spancastItl: 1.8, speedup: 3.35 },
    { target: "InternLM3-8B", family: "Shanghai AI Lab", arItl: 7.28, tau: 6.2, spancastItl: 2.17, speedup: 3.35 },
    { target: "SmolLM3-3B", family: "HuggingFace SmolLM", arItl: 3.36, tau: 8.17, spancastItl: 1.08, speedup: 3.11 },
    { target: "Phi-4-mini", family: "Microsoft Phi", arItl: 3.8, tau: 7.81, spancastItl: 1.3, speedup: 2.92 },
  ],
};

/**
 * Compute exact Null-Key Attention weight split between the unit null-key and prefix keys.
 * Matches Spancast `triton_null_key_attn.py`: w_null = 1 / (1 + sum_m exp(gamma * sim_m - tau)).
 */
export function evalNullKeyGate({ cosineSim = 0.85, gamma = 6.045, tau = 1.2, numMatchingKeys = 1 } = {}) {
  const logit = gamma * cosineSim - tau;
  const keyMass = numMatchingKeys * Math.exp(logit);
  const denom = 1.0 + keyMass;
  return {
    logit,
    wNull: 1.0 / denom,
    wKeys: keyMass / denom,
  };
}

/**
 * Evaluate Null-Key abstention curve shifted by user threshold delta & sharpness multiplier.
 */
export function simulateNullKeyTrace(tauDelta = 0.0, gammaMult = 1.0) {
  const novelSlice = SPANCAST_AUDIT.traceTokens.slice(0, 35);
  const repeatSlice = SPANCAST_AUDIT.traceTokens.slice(97);
  const shiftProb = (p0) => {
    const clamped = Math.min(0.9995, Math.max(0.0005, p0));
    const logMass = Math.log((1.0 - clamped) / clamped);
    const adjusted = logMass * gammaMult - tauDelta;
    return 1.0 / (1.0 + Math.exp(adjusted));
  };
  const points = SPANCAST_AUDIT.traceTokens.map(([idx, tok, l0, l5]) => ({
    idx,
    tok,
    l0Null: shiftProb(l0),
    l5Null: shiftProb(l5),
  }));
  const avg = (arr, k) => arr.reduce((s, r) => s + r[k], 0) / Math.max(1, arr.length);
  return {
    points,
    novelAvgL0: avg(points.slice(0, novelSlice.length), "l0Null"),
    novelAvgL5: avg(points.slice(0, novelSlice.length), "l5Null"),
    repeatAvgL0: avg(points.slice(97), "l0Null"),
    repeatAvgL5: avg(points.slice(97), "l5Null"),
    repeatMinL5: Math.min(...points.slice(97).map((r) => r.l5Null)),
  };
}

// ---------------------------------------------------------------------------
// 2. M2: BloatTokenizer32K C++17 M5 Max Benchmark & Curriculum Vocab Audit
// ---------------------------------------------------------------------------

export const BLOAT_BENCH = {
  vocabSize: 32000,
  stages: [
    { name: "Bytes", range: [0, 256], count: 256, rejected: 0, ratio: 0.008, sample: ["<0x00>", "<0x0A>", "A"] },
    { name: "Special", range: [256, 272], count: 16, rejected: 0, ratio: 0.0005, sample: ["<|endoftext|>", "<|think|>", "<|tool_call|>"] },
    { name: "English", range: [272, 16136], count: 15864, rejected: 18015, ratio: 0.5, sample: [" individual's", " government's", " There's"] },
    { name: "Math", range: [16136, 19309], count: 3173, rejected: 5609, ratio: 0.1, sample: ["\\begin{equation*}", "\\begin{aligned}", "$\\displaystyle"] },
    { name: "Code", range: [19309, 32000], count: 12691, rejected: 29284, ratio: 0.4, sample: ["----(x64)", "http://www.apache.org/licenses/LICENSE-2.0", " java.lang"] },
  ],
  traits: {
    learnedTokens: 31728,
    newlineCrossingTokens: 2149,
    whitespaceOnlyTokens: 106,
    longTokensGe16: 1959,
    nonAsciiLearnedTokens: 0,
  },
  corpora: [
    {
      id: "cpp_engine",
      label: "C++17 引擎源码 (tokenizer.cpp)",
      bytes: 34300,
      bloatTokens: 7272,
      spancastTokens: 9616,
      qwenTokens: 8463,
      bloatFreshMBs: 16.69,
      bloatBatch4MBs: 32.55,
      bloatWarmMBs: 142.57,
    },
    {
      id: "py_spancast",
      label: "Python 模型架构 (model.py)",
      bytes: 37428,
      bloatTokens: 11346,
      spancastTokens: 13033,
      qwenTokens: 10557,
      bloatFreshMBs: 19.1,
      bloatBatch4MBs: 31.82,
      bloatWarmMBs: 184.22,
    },
    {
      id: "tex_4sphere",
      label: "拓扑论文 LaTeX (X-head.tex)",
      bytes: 19791,
      bloatTokens: 5277,
      spancastTokens: 5399,
      qwenTokens: 5001,
      bloatFreshMBs: 16.11,
      bloatBatch4MBs: 26.44,
      bloatWarmMBs: 127.62,
    },
    {
      id: "md_readme",
      label: "英文文档 Markdown (README.md)",
      bytes: 10107,
      bloatTokens: 2704,
      spancastTokens: 2864,
      qwenTokens: 2776,
      bloatFreshMBs: 14.91,
      bloatBatch4MBs: 16.92,
      bloatWarmMBs: 102.22,
    },
    {
      id: "zh_diary_100k",
      label: "中文+技术日记 (zh_diary_100k)",
      bytes: 100000,
      bloatTokens: 73108,
      spancastTokens: 46951,
      qwenTokens: 38771,
      bloatFreshMBs: 25.45,
      bloatBatch4MBs: 52.71,
      bloatWarmMBs: 210.67,
    },
  ],
};

/**
 * Analyze embedding-table memory footprint vs token inflation on chosen corpus & model width.
 */
export function evaluateTokenizerEconomics(corpusId = "cpp_engine", hiddenWidth = 2048) {
  const row = BLOAT_BENCH.corpora.find((c) => c.id === corpusId) || BLOAT_BENCH.corpora[0];
  const entries = [
    { name: "BloatTokenizer32K", vocab: 32000, tokens: row.bloatTokens },
    { name: "Spancast-32K", vocab: 32768, tokens: row.spancastTokens },
    { name: "Qwen3-151K", vocab: 151669, tokens: row.qwenTokens },
  ];
  return {
    corpus: row,
    rows: entries.map((e) => ({
      name: e.name,
      vocab: e.vocab,
      tokens: e.tokens,
      bytesPerTok: Number((row.bytes / e.tokens).toFixed(3)),
      embedMiB_fp16: Number(((e.vocab * hiddenWidth * 2) / (1024 * 1024)).toFixed(2)),
      relTokensVsQwen: Number((e.tokens / row.qwenTokens).toFixed(3)),
    })),
  };
}

// ---------------------------------------------------------------------------
// 3. M3: OpenAI Math Exotic Four-Spheres (Khovanov Homology, Dec 4 2026)
// ---------------------------------------------------------------------------

export const EXOTIC_S4_DATA = {
  title: "Exotic four-spheres detected by Khovanov homology",
  seams: [
    { id: 0, kind: "product", legs: [3, 6, 5], euler: 3, h1O: "x" },
    { id: 1, kind: "product", legs: [8, 4, 7], euler: 1, h1O: "y" },
    { id: 2, kind: "product", legs: [9, 4, 5], euler: 1, h1O: "-2x - y" },
    { id: 3, kind: "product", legs: [0, 8, 9], euler: 1, h1O: "4x + y - 2b" },
    { id: 4, kind: "product", legs: [1, 2, 6], euler: 2, h1O: "b" },
    { id: 5, kind: "product", legs: [0, 2, 7], euler: 1, h1O: "-3x - y" },
    { id: 6, kind: "cable-2", legs: [0, 4, 10], euler: 1, h1O: "2b + 2x" },
    { id: 7, kind: "cable-2", legs: [1, 5, 11], euler: 2, h1O: "-2x" },
  ],
  bars: [
    { name: "03 (Knot Bar K(p_i1))", self1: "0:3,6 (2)", self2: "3:8,9 (1)", ext: "0:5 ~ 3:0 (1, +)", twistSum: 4 },
    { name: "12 (Knot Bar K(p_i2))", self1: "1:4,7 (1)", self2: "2:4,5 (0)", ext: "1:8 ~ 2:9 (1, -)", twistSum: 2 },
    { name: "45 (Product Bar)", self1: "4:1,6 (1)", self2: "5:0,7 (2)", ext: "4:2 ~ 5:2 (0, -)", twistSum: 3 },
    { name: "67 (Cable Bar)", self1: "—", self2: "—", ext: "6:0~7:5, 6:4~7:1, 6:10~7:11 (1, -)", twistSum: 3 },
  ],
  polygons: [
    { j: 0, interfaces: ["03", "06", "57", "05"], transitions: ["0_s", "6", "5_s", "0"], k: [2, 1, 2, 1], eps: [1, -1, 1, 1], note: "核心 skein lasagna 环面 C_0 (定理 1.1 独立幂次族)" },
    { j: 1, interfaces: ["13", "23"], transitions: ["3_s", "9", "2", "8"], k: [1, 2, 1, 2], eps: [1, 1, -1, 1], note: "经中点基变换 x_8, x_9 闭环" },
    { j: 2, interfaces: ["14", "17", "46"], transitions: ["1_s", "7", "4_s"], k: [1, 1, 1], eps: [1, -1, 1], note: "三步 T(1)^3 = -I 与单负号抵消" },
    { j: 3, interfaces: ["24", "25"], transitions: ["2_s", "5"], k: [0, 0], eps: [1, -1], note: "最短四边形回路 T(0)^2 = -I" },
  ],
};

export function mat2Mul(A, B) {
  return [
    [A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]],
    [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]],
  ];
}

export function twistMatrix(k, eps = 1) {
  return [
    [eps * k, eps],
    [-eps, 0],
  ];
}

/**
 * Step through a polygon's boundary torus monodromy matrices up to `stepCount`.
 */
export function evalPolygonMonodromy(polyIdx = 0, stepCount = null) {
  const poly = EXOTIC_S4_DATA.polygons[polyIdx] || EXOTIC_S4_DATA.polygons[0];
  const limit = stepCount === null ? poly.k.length : Math.min(poly.k.length, Math.max(0, stepCount));
  let cur = [[1, 0], [0, 1]];
  let unsignedCur = [[1, 0], [0, 1]];
  const steps = [];
  for (let i = 0; i < poly.k.length; i++) {
    const M = twistMatrix(poly.k[i], poly.eps[i]);
    const U = twistMatrix(poly.k[i], 1);
    if (i < limit) {
      cur = mat2Mul(M, cur);
      unsignedCur = mat2Mul(U, unsignedCur);
    }
    steps.push({
      step: i + 1,
      transition: poly.transitions[i],
      k: poly.k[i],
      eps: poly.eps[i],
      stepMat: M,
    });
  }
  const isIdentity = cur[0][0] === 1 && cur[0][1] === 0 && cur[1][0] === 0 && cur[1][1] === 1;
  const unsignedNegId = unsignedCur[0][0] === -1 && unsignedCur[0][1] === 0 && unsignedCur[1][0] === 0 && unsignedCur[1][1] === -1;
  return { poly, limit, cur, unsignedCur, isIdentity, unsignedNegId, steps };
}

export function chebyshevS(j, s) {
  if (j === -1) return 0;
  if (j === 0) return 1;
  let a = 0;
  let b = 1;
  for (let i = 0; i < j; i++) {
    const nxt = s * b - a;
    a = b;
    b = nxt;
  }
  return b;
}

/**
 * Evaluate the satellite knot K(p) active braid-axis squared traces and J(4, 2n) curve limit.
 */
export function evalSatelliteCurve(primeP = 5, epsS = 1e-5) {
  const p = Math.max(5, Math.floor(primeP));
  const n = 2 * p;
  const genus = n - 1;
  const activeTraces = [];
  const seen = new Set();
  for (let k = 1; k < p; k++) {
    const val = 2 + 2 * Math.cos((2 * Math.PI * k) / p);
    const key = val.toFixed(6);
    if (!seen.has(key)) {
      seen.add(key);
      activeTraces.push({ k, squaredTrace: Number(val.toFixed(6)) });
    }
  }
  const sVal = 2 + epsS;
  const sn1 = chebyshevS(n - 1, sVal);
  const sn2 = chebyshevS(n - 2, sVal);
  const ln = (1 - sn2 / sn1) / epsS;
  const disc = (1 + 2 * ln) ** 2 - 4 * ln;
  const ySmall = ((1 + 2 * ln) - Math.sqrt(disc)) / 2;
  const tSmall = 1 / ySmall;
  const c2Numeric = tSmall + 2 - epsS / (tSmall * tSmall * (tSmall - 2));
  const c2Exact = 4 - 1 / (2 * n);
  return {
    p,
    n,
    genus,
    activeTraces,
    reducibleTrace: 4,
    c2Numeric: Number(c2Numeric.toFixed(6)),
    c2Exact: Number(c2Exact.toFixed(6)),
    c2Err: Math.abs(c2Numeric - c2Exact),
  };
}

/**
 * Evaluate PGL_2 squared trace t(G) = tr(G)^2 / det(G) and verify lambda-scaling invariance.
 */
export function evalSquaredTracePGL2({ a = 2, b = 1, c = 1, d = 1, lambda = -3.7, jPairs = 3 } = {}) {
  const det = a * d - b * c;
  if (Math.abs(det) < 1e-12) return { valid: false, error: "det(G) 不能为 0" };
  const tr = a + d;
  const t = (tr * tr) / det;
  const sa = lambda * a, sb = lambda * b, sc = lambda * c, sd = lambda * d;
  const sDet = sa * sd - sb * sc;
  const sTr = sa + sd;
  const tScaled = (sTr * sTr) / sDet;
  const powers = Array.from({ length: Math.min(8, Math.max(1, jPairs) + 1) }, (_, j) => ({
    j,
    powerVal: Number(Math.pow(t, j).toPrecision(6)),
  }));
  return { valid: true, det, tr, t, tScaled, absDiff: Math.abs(t - tScaled), powers };
}

// ---------------------------------------------------------------------------
// 4. M4: Post-Quantum 4 KB Cliff (Chromium + SSH) & 17:00 Geek Street Radar
// ---------------------------------------------------------------------------

export const PQC_CLIFF_DATA = {
  chromiumMeasuredCutoff: [
    { nvBytes: 64, headerBytes: 65, accepted: true, docLen: 65, label: "Classic HMAC-SHA256" },
    { nvBytes: 512, headerBytes: 513, accepted: true, docLen: 513, label: "Standard JWT" },
    { nvBytes: 2420, headerBytes: 2421, accepted: true, docLen: 2421, label: "Raw ML-DSA-44 Sig" },
    { nvBytes: 4094, headerBytes: 4095, accepted: true, docLen: 4095, label: "Chrome Threshold -2B" },
    { nvBytes: 4095, headerBytes: 4096, accepted: true, docLen: 4096, label: "Chrome Threshold -1B" },
    { nvBytes: 4096, headerBytes: 4097, accepted: true, docLen: 4097, label: "Chrome Exact Max (4096)" },
    { nvBytes: 4097, headerBytes: 4098, accepted: false, docLen: 0, label: "Overflow +1B -> SILENT DROP" },
    { nvBytes: 4682, headerBytes: 4683, accepted: false, docLen: 0, label: "Hybrid ML-DSA Session -> SILENT DROP" },
  ],
  fipsSchemes: [
    { id: "mldsa44", name: "FIPS 204 ML-DSA-44", pkBytes: 1312, sigBytes: 2420 },
    { id: "mldsa65", name: "FIPS 204 ML-DSA-65", pkBytes: 1952, sigBytes: 3309 },
    { id: "mldsa87", name: "FIPS 204 ML-DSA-87", pkBytes: 2592, sigBytes: 4627 },
  ],
  sshProbeMac: {
    defaultConfigOrder: [
      "ecdh-sha2-nistp256",
      "mlkem768x25519-sha256",
      "sntrup761x25519-sha512",
      "curve25519-sha256",
    ],
    defaultNegotiated: "ecdh-sha2-nistp256",
    explicitPqcNegotiated: "mlkem768x25519-sha256",
    hostKey: "ssh-ed25519",
  },
  radar1700: [
    { rank: "HN #5", title: "OpenAI: Smooth 4D Poincaré Conjecture Disproved", tag: "4-Manifold", detail: "构造无限族 knot-bar 球面 X_i，证明每次把柄分解必含 1-handle 与 3-handle，单环面平行对线性独立。" },
    { rank: "HN #6", title: "OpenAI 矩阵乘法论文顺手攻破布尔电路下界", tag: "Complexity", detail: "突破自 1970 年代以来的线性门消除天花板，首次证得超越线性的布尔电路下界。" },
    { rank: "HN New #21", title: "BloatTokenizer32K: 32K 词表打出 100K 代码压缩", tag: "C++17 BPE", detail: "本机实测 C++ 源码达 4.717 B/tok 反超 Qwen3-151K，但零中文合并导致中文日记跌至 1.368 B/tok。" },
    { rank: "HF Daily", title: "Spancast: 非 Transformer 并发代码草稿架构", tag: "98M Spec", detail: "M5 Max 实跑 step_72000.pt：GSC 单位球流 s_rms=1.0，Null-Key 在重复代码处降为 0.27，一次吐 32 token。" },
    { rank: "HN New #24", title: "混合 ML-DSA Session Cookie 达 4,682 B 撞死 4 KB 上限", tag: "PQC Web", detail: "Chromium-1248 实测 name+val=4096 过线、4097 与 4682 静默丢弃；Chrome 配置签名转用 ML-DSA+P-256。" },
    { rank: "Lobsters #1", title: "Post-Quantum GitHub SSH (mlkem768x25519-sha256)", tag: "SSH / TLS", detail: "本机 ssh -G github.com 实测默认竟把 ecdh-nistp256 排首位，显式配置才升至 mlkem768x25519。" },
    { rank: "HN New #10", title: "Qwen4-35B-A3B 在 RTX 3060 12GB 狂飙 71 tok/s", tag: "Local AI", detail: "UD-IQ2_XXS + 2800 MiB MoE 缓存 + MTP n=1 + SSD n-gram 懒加载，262K-1M 上下文首次实用。" },
    { rank: "Show HN #1", title: "SDF World: Rust + WebGPU 可编辑流式 3D 场", tag: "WebGPU", detail: "仅存距离场的 clipmap 流式世界，支持实时球/管雕刻、光影与第一人称物理漫游。" },
    { rank: "HN #28/#23", title: "Rust 游戏转向 C# 重写 & DbgOS 无线程 Actor 内核", tag: "Systems", detail: "Facepunch 宣布 Rust 引擎转 C#；TimDbg 用 Rust 写无锁无线程消息邮箱内核，热更零丢状态。" },
    { rank: "HF / Show", title: "IPE 视频逆物理引擎 & OpenVolCap 树莓派体积摄影", tag: "3D / Sim", detail: "反事实中训练分离材质先验与运动似然；8 台 PoE Pi 5 零 COLMAP 自动标定人像体积光场。" },
  ],
};

/**
 * Compute hybrid ML-DSA cookie wire size after Base64 + JSON session wrapper vs Chrome 4096 B limit.
 */
export function evalPqcCookieBudget({
  schemeId = "mldsa65",
  includeClassicHybrid = true,
  includePubKey = false,
  payloadBytes = 128,
  cookieName = "pqc_sess",
  useBase64 = true,
} = {}) {
  const scheme = PQC_CLIFF_DATA.fipsSchemes.find((s) => s.id === schemeId) || PQC_CLIFF_DATA.fipsSchemes[1];
  const classicSig = includeClassicHybrid ? 64 : 0; // Ed25519 / P-256 signature
  const pkPart = includePubKey ? scheme.pkBytes : 0;
  const rawBytes = scheme.sigBytes + classicSig + pkPart + Math.max(0, payloadBytes);
  const encodedValLen = useBase64 ? Math.ceil(rawBytes / 3) * 4 : rawBytes * 2;
  const totalNameVal = cookieName.length + encodedValLen;
  const acceptedByChrome = totalNameVal <= 4096;
  return {
    scheme: scheme.name,
    rawBytes,
    encodedValLen,
    totalNameVal,
    deltaVs4096: totalNameVal - 4096,
    acceptedByChrome,
  };
}
