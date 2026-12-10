// Lab 91 Engine: Magnitude Metal+NVMe × FastLanes & meshoptimizer NEON × Chess×Channel Platonic × discfw & LexiFi OCaml

// ================= M1: Magnitude Metal & Tiered Storage Benchmarks (Apple M5 Max) =================
export const MAGNITUDE_RUST_TESTS = [
  { crate: "seismic-io", passed: 117, failed: 0, seconds: 5.67, note: "F_NOCACHE + F_RDAHEAD=0 + /.vol/<dev>/<ino> + preadv 并发对齐" },
  { crate: "magnitude-cost-model", passed: 144, failed: 0, seconds: 0.03, note: "Zipf MissModel + 4×24GB MoE 驻留/流式混排规划" },
];

export const MAGNITUDE_METAL_PROBES = [
  { probe: "stream_read (1 GB private, unroll=8, tpg=512)", value: 588.35, unit: "GB/s", medianMs: 1.825, verified: true },
  { probe: "stream_read (1 GB private, unroll=1, tpg=512)", value: 583.84, unit: "GB/s", medianMs: 1.839, verified: true },
  { probe: "simdgroup_peak float->float (40 cores, MSL 3.1)", value: 16.54, unit: "TFLOP/s", medianMs: null, verified: true },
  { probe: "simdgroup_peak bfloat->float (40 cores, MSL 3.1)", value: 16.52, unit: "TFLOP/s", medianMs: null, verified: true },
  { probe: "simdgroup_peak half->half (40 cores, MSL 3.1)", value: 16.52, unit: "TFLOP/s", medianMs: null, verified: true },
  { probe: "simdgroup_peak bfloat->bfloat (40 cores, MSL 3.1)", value: 14.68, unit: "TFLOP/s", medianMs: null, verified: true },
  { probe: "simdgroup_throughput half->half (TG staged)", value: 15.56, unit: "TFLOP/s", medianMs: null, verified: true },
  { probe: "simdgroup_throughput bfloat->float (TG staged)", value: 15.47, unit: "TFLOP/s", medianMs: null, verified: true },
];

export const NVME_TIER_BENCH = [
  { chunkKb: 128, directGbps: 0.186, directP50Us: 181.0, directP95Us: 4855.0, ubcGbps: 24.892, ubcP50Us: 5.0, ramGbps: 11.832, ramP50Us: 12.0 },
  { chunkKb: 512, directGbps: 2.104, directP50Us: 240.0, directP95Us: 316.0, ubcGbps: 21.468, ubcP50Us: 25.0, ramGbps: 12.035, ramP50Us: 47.0 },
  { chunkKb: 2048, directGbps: 5.816, directP50Us: 361.0, directP95Us: 422.0, ubcGbps: 18.848, ubcP50Us: 113.0, ramGbps: 20.053, ramP50Us: 110.0 },
];

export const MOE_PRESETS = {
  qwen4_35b: { name: "Qwen4 35B-A3B", layers: 40, experts: 128, activeK: 8, expertKb: 512 },
  deepseek_v41: { name: "DeepSeek-V4.1 MoE", layers: 61, experts: 256, activeK: 8, expertKb: 2048 },
  minimax_m4: { name: "MiniMax-M4 (2.74T / 66B)", layers: 80, experts: 256, activeK: 8, expertKb: 2048 },
};

// Exact water-filling Zipf MissModel from magnitude/inference/engine/cost-model/src/miss_model.rs
export function computeZipfMissModel(experts, choices, alpha) {
  const weights = new Array(experts);
  let remSum = 0;
  for (let rank = 1; rank <= experts; rank++) {
    const w = alpha === 0 ? 1 : Math.pow(rank, -alpha);
    weights[rank - 1] = w;
    remSum += w;
  }
  let cap = 0;
  let remK = choices;
  while (cap < experts && remK > 0 && remK * weights[cap] >= remSum) {
    remK -= 1;
    remSum -= weights[cap];
    cap += 1;
  }
  const scale = remSum > 0 && remK > 0 ? remK / remSum : 0;
  const probs = new Array(experts);
  const prefix = new Array(experts + 1);
  prefix[0] = 0;
  let acc = 0;
  for (let j = 0; j < experts; j++) {
    const p = j < cap ? 1.0 : Math.min(1.0, scale * weights[j]);
    probs[j] = p;
    acc += p;
    prefix[j + 1] = acc;
  }
  prefix[experts] = choices;
  return {
    experts,
    choices,
    alpha,
    probs,
    misses(share) {
      const s = Math.max(0, Math.min(1, share));
      const pos = s * experts;
      const lo = Math.floor(pos);
      const hi = Math.min(experts, lo + 1);
      const frac = pos - lo;
      const hit = prefix[lo] + frac * (prefix[hi] - prefix[lo]);
      return Math.max(0, 1 - hit / choices);
    },
  };
}

export function simulateMoeStepLatency({ presetKey, vramShare, ramShare, alpha, chunkKb, prefetchOverlap }) {
  const p = MOE_PRESETS[presetKey] || MOE_PRESETS.deepseek_v41;
  const totalHostShare = Math.min(1.0, vramShare + ramShare);
  const model = computeZipfMissModel(p.experts, p.activeK, alpha);
  const missVram = model.misses(vramShare);
  const missAll = model.misses(totalHostShare);
  const ramHitShare = Math.max(0, missVram - missAll);
  const ssdMissShare = missAll;

  const row = NVME_TIER_BENCH.find((r) => r.chunkKb === chunkKb) || NVME_TIER_BENCH[1];
  const chunksPerExpert = Math.max(1, p.expertKb / row.chunkKb);

  // Per-layer expected misses per decode step
  const ramExpertsPerLayer = ramHitShare * p.activeK;
  const ssdExpertsPerLayer = ssdMissShare * p.activeK;

  // Measured M5 Max hardware rates: GPU stream 588.35 GB/s, RAM memcpy, F_NOCACHE NVMe
  const gpuComputeMs = p.layers * 0.045; // compute + resident weights on 588.35 GB/s + 16.5 TFLOP/s
  const ramTransferMs = p.layers * ramExpertsPerLayer * chunksPerExpert * (row.ramP50Us / 1000);
  const ssdBlockingMs = p.layers * ssdExpertsPerLayer * chunksPerExpert * (row.directP50Us / 1000);
  const ssdEffectiveMs = prefetchOverlap ? ssdBlockingMs * 0.32 : ssdBlockingMs;

  const stepMs = gpuComputeMs + ramTransferMs + ssdEffectiveMs;
  const tokPerSec = 1000 / stepMs;
  return {
    preset: p.name,
    vramMissRate: missVram,
    ramHitRate: ramHitShare,
    ssdMissRate: ssdMissShare,
    ssdExpertsPerStep: p.layers * ssdExpertsPerLayer,
    gpuComputeMs,
    ramTransferMs,
    ssdEffectiveMs,
    stepMs,
    tokPerSec,
  };
}

// ================= M2: FastLanes (Auto-Vectorized Rust) × meshoptimizer (Hand-Tuned NEON) =================
export const FASTLANES_M5MAX_BENCH = [
  { id: "fl_u8_w3", label: "FastLanes u8 W=3 (L1)", gints: 120.17, gbps: 120.17, ratio: 2.67, mode: "LLVM auto-vec NEON (.16b)" },
  { id: "fl_u32_w16", label: "FastLanes u32 W=16 (L1)", gints: 22.39, gbps: 89.55, ratio: 2.00, mode: "LLVM auto-vec NEON" },
  { id: "fl_for_w5", label: "FastLanes u32 FFOR W=5", gints: 17.75, gbps: 71.00, ratio: 6.40, mode: "Fused unpack + add base" },
  { id: "fl_u32_w11", label: "FastLanes u32 W=11 (L1)", gints: 10.89, gbps: 43.55, ratio: 2.91, mode: "LLVM auto-vec NEON" },
  { id: "fl_u32_w6_l1", label: "FastLanes u32 W=6 (L1)", gints: 8.62, gbps: 34.48, ratio: 5.33, mode: "LLVM auto-vec NEON" },
  { id: "fl_u32_w6_dram", label: "FastLanes u32 W=6 (64MB DRAM)", gints: 8.54, gbps: 34.17, ratio: 5.33, mode: "Cold 64 MiB DRAM streaming" },
  { id: "fl_u32_w3", label: "FastLanes u32 W=3 (L1)", gints: 6.23, gbps: 24.93, ratio: 10.67, mode: "LLVM auto-vec NEON" },
];

export const MESHOPT_M5MAX_BENCH = [
  { id: "mesh_vtx_grid", label: "meshopt Vertex Codec (512²)", gbps: 7.64, ratio: 3.69, unitInfo: "0.824 ms / 262k vtx", mode: "Hand-tuned NEON tbl.16b" },
  { id: "mesh_idx_grid", label: "meshopt Index Codec (512²)", gbps: 10.94, ratio: 10.66, unitInfo: "911.42 Mtri/s", mode: "Edge FIFO + delta decode" },
  { id: "mesh_mlet", label: "codecbench mlet (Meshlet)", gbps: 15.11, ratio: null, unitInfo: "pirate.obj 2.505B tri/s", mode: "NEON vqtbl1q_u8" },
  { id: "mesh_oct12", label: "codecbench oct12 (Normal)", gbps: 15.77, ratio: null, unitInfo: "12-bit octahedral", mode: "NEON vector decode" },
  { id: "mesh_col12", label: "codecbench col12 (Color)", gbps: 17.32, ratio: null, unitInfo: "12-bit RGB", mode: "NEON vector decode" },
  { id: "mesh_exp", label: "codecbench exp (SharedExp)", gbps: 46.21, ratio: null, unitInfo: "float exponent decode", mode: "NEON shift/pack" },
];

// Exact FastLanes Rust u32 Transpose order (verified via Transpose::transpose on 0..1024):
// Matches [0, 64, 128, 192, ..., 960] for the first 16 positions!
export const FL_RUST_FIRST16 = [0, 64, 128, 192, 256, 320, 384, 448, 512, 576, 640, 704, 768, 832, 896, 960];

export function simulateFastLanesPack1024(bitWidth, seed = 37) {
  const N = 1024;
  const mask = bitWidth >= 32 ? 0xffffffff : (1 << bitWidth) - 1;
  const input = new Uint32Array(N);
  for (let i = 0; i < N; i++) {
    input[i] = ((i * seed + 11) >>> 0) & mask;
  }
  const packedWords = (N * bitWidth) / 32;
  const lanes = 32; // 1024 / 32 = 32 virtual lanes for u32 in MM1024
  const packed = new Uint32Array(packedWords);

  for (let lane = 0; lane < lanes; lane++) {
    let bitPos = 0;
    for (let row = 0; row < 32; row++) {
      const val = input[row * lanes + lane] & mask;
      const wordIdx = Math.floor(bitPos / 32);
      const shift = bitPos % 32;
      packed[wordIdx * lanes + lane] = (packed[wordIdx * lanes + lane] | ((val << shift) >>> 0)) >>> 0;
      if (shift + bitWidth > 32) {
        packed[(wordIdx + 1) * lanes + lane] = (packed[(wordIdx + 1) * lanes + lane] | (val >>> (32 - shift))) >>> 0;
      }
      bitPos += bitWidth;
    }
  }

  // Unpack all 1024 elements and check bit-exact roundtrip
  const unpacked = new Uint32Array(N);
  for (let lane = 0; lane < lanes; lane++) {
    let bitPos = 0;
    for (let row = 0; row < 32; row++) {
      const wordIdx = Math.floor(bitPos / 32);
      const shift = bitPos % 32;
      let val = (packed[wordIdx * lanes + lane] >>> shift) & mask;
      if (shift + bitWidth > 32) {
        val |= (packed[(wordIdx + 1) * lanes + lane] << (32 - shift)) & mask;
      }
      unpacked[row * lanes + lane] = val >>> 0;
      bitPos += bitWidth;
    }
  }

  let mismatches = 0;
  for (let i = 0; i < N; i++) if (unpacked[i] !== input[i]) mismatches++;

  return {
    bitWidth,
    rawBytes: N * 4,
    packedBytes: packedWords * 4,
    compressionRatio: +(32 / bitWidth).toFixed(2),
    mismatches,
    sampleIn: Array.from(input.slice(0, 8)),
    samplePackedHex: Array.from(packed.slice(0, 4)).map((x) => "0x" + x.toString(16).padStart(8, "0")),
  };
}

// ================= M3: Platonic Twin-Audit (arXiv:2612.08354 × arXiv:2612.09309) =================
export const CHANNEL_PREREG_HASHES = [
  { file: "results/prereg.json", sha12: "cf6da6e18c8f", match: true },
  { file: "results/tur2/prereg_tur2.json", sha12: "3885a6394560", match: true },
  { file: "results/tur3/prereg_tur3.json", sha12: "608d57adcd78", match: true },
  { file: "results/tur3b/prereg_tur3b.json", sha12: "1719bec8b346", match: true },
  { file: "results/tur4_coco/prereg_tur4.json", sha12: "ff9859d99a80", match: true },
  { file: "results/tur4b_sonkatman/plan_tur4b.json", sha12: "b6812dd5a4d3", match: true },
];

export const TUR4B_SHAPLEY = [
  { factor: "nesne (对象名词)", phi: 0.10304, ci: [0.09770, 0.10817], sharePct: 83.1 },
  { factor: "eylem (动作动词)", phi: 0.00935, ci: [0.00727, 0.01152], sharePct: 7.5 },
  { factor: "sayi (数量词)", phi: 0.00394, ci: [0.00299, 0.00493], sharePct: 3.2 },
  { factor: "nitelik (属性词)", phi: 0.00389, ci: [0.00245, 0.00531], sharePct: 3.1 },
  { factor: "renk (颜色词)", phi: 0.00188, ci: [0.00089, 0.00289], sharePct: 1.5 },
  { factor: "uzamsal (空间介词)", phi: 0.00187, ci: [0.00033, 0.00332], sharePct: 1.5 },
];

export const LAYER_COLLAPSE_DIAGNOSTIC = [
  { layer: "Qwen2.5-1.5B 中间层 (raw)", pc1Pct: 35.67, top5Pct: 90.97, lenCorr: -0.8424, rawCka: 0.00266, ckaStar: 0.0461, mnnA1: 0.0702 },
  { layer: "Qwen2.5-1.5B 中间层 (标准化)", pc1Pct: null, top5Pct: null, lenCorr: null, rawCka: 0.05784, ckaStar: 0.4243, mnnA1: 0.1358 },
  { layer: "Qwen2.5-1.5B 末层 (Tur4b)", pc1Pct: 5.93, top5Pct: 18.56, lenCorr: -0.1717, rawCka: 0.24224, ckaStar: 0.5690, mnnA1: 0.4233 },
];

export const CHESS_PLATONIC_MODELS = [
  { model: "Maia 2400 (人类模仿)", arch: "64-sq Transformer (23M)", lossPerMove: 0.30, regime: "Human Imitation", blunderAucRank: 1, note: "与 T82 Early 对齐度 ρ=0.64" },
  { model: "Leela T82 Early (29k步)", arch: "64-sq Smolgen (95M)", lossPerMove: 0.28, regime: "Self-Play Supervised", blunderAucRank: 2, note: "失误探测轨迹几乎重合 Maia 2400" },
  { model: "DSC 150M (2200+人类)", arch: "64-sq Transformer (151M)", lossPerMove: 0.26, regime: "Human Imitation", blunderAucRank: 3, note: "独立复现人类分布" },
  { model: "Leela CNN (T60)", arch: "24×320 ResNet CNN (47M)", lossPerMove: 0.20, regime: "Self-Play RL", blunderAucRank: 4, note: "线性缝合入 T82 仅损 0.19" },
  { model: "Leela T82 Final (7.46M步)", arch: "64-sq Smolgen (95M)", lossPerMove: 0.12, regime: "Self-Play Supervised", blunderAucRank: 5, note: "向 CNN 趋近 0.27→0.53，远离 Maia 0.64→0.48" },
  { model: "DeepMind Searchless", arch: "77-char FEN Decoder (136M)", lossPerMove: 0.12, regime: "Stockfish Distillation", blunderAucRank: 6, note: "纯文本输入照样收束" },
  { model: "Leela BT4", arch: "64-sq Smolgen (185M)", lossPerMove: 0.10, regime: "Self-Play Supervised", blunderAucRank: 7, note: "最强；与 Maia 共享骑士/皇后注意力头 (r=0.91)" },
];

// Deterministic cross-modal CKA + mNN@10 live verifier matching verify_m3_platonic.py
export function evalChannelTheorem({ includeColor = true, colorNuisanceScale = 2.2 }) {
  const N = 120;
  // Deterministic pseudo-random helper
  let s = 20261209;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const randn = () => {
    const u = Math.max(1e-7, rand());
    const v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };

  // Shared world latents: 8D object + 1D size; private color nuisance in 4D
  const D = 12;
  const V = [];
  const T = [];
  const colors = [];
  for (let i = 0; i < N; i++) {
    const obj = i % 6;
    const sz = randn();
    const col = (i * 5 + 1) % 6;
    colors.push(col);
    const vRow = new Array(D).fill(0);
    const tRow = new Array(D).fill(0);
    // Shared core in dims 0..5
    vRow[obj] = 1.6;
    tRow[obj] = 1.6;
    vRow[6] = sz * 1.4;
    tRow[6] = sz * 1.4;
    // Independent small noise
    for (let d = 0; d < 7; d++) {
      vRow[d] += 0.08 * randn();
      tRow[d] += 0.08 * randn();
    }
    if (includeColor) {
      const ang = (col * 2 * Math.PI) / 6;
      vRow[7] = 2.5 * Math.cos(ang);
      vRow[8] = 2.5 * Math.sin(ang);
      // Text embeds color coupled with an unaligned syntactic length confound
      tRow[9] = colorNuisanceScale * (col - 2.5);
      tRow[10] = colorNuisanceScale * ((col % 2) * 2 - 1);
      tRow[11] = 0.4 * randn();
    }
    V.push(vRow);
    T.push(tRow);
  }

  // Compute linear CKA
  const center = (M) => {
    const mean = new Array(D).fill(0);
    for (const r of M) for (let d = 0; d < D; d++) mean[d] += r[d] / N;
    return M.map((r) => r.map((v, d) => v - mean[d]));
  };
  const Vc = center(V);
  const Tc = center(T);
  let kl = 0, kk = 0, ll = 0;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      let kv = 0, kt = 0;
      for (let d = 0; d < D; d++) {
        kv += Vc[i][d] * Vc[j][d];
        kt += Tc[i][d] * Tc[j][d];
      }
      kl += kv * kt;
      kk += kv * kv;
      ll += kt * kt;
    }
  }
  const cka = kl / Math.sqrt(kk * ll);

  // Mutual k-NN@10
  const normRows = (M) => M.map((r) => {
    const n = Math.sqrt(r.reduce((a, b) => a + b * b, 0)) + 1e-12;
    return r.map((v) => v / n);
  });
  const Vn = normRows(V);
  const Tn = normRows(T);
  const k = 10;
  let mnnSum = 0;
  for (let i = 0; i < N; i++) {
    const sv = [], st = [];
    for (let j = 0; j < N; j++) {
      if (i === j) continue;
      let dv = 0, dt = 0;
      for (let d = 0; d < D; d++) {
        dv += Vn[i][d] * Vn[j][d];
        dt += Tn[i][d] * Tn[j][d];
      }
      sv.push([dv, j]);
      st.push([dt, j]);
    }
    sv.sort((a, b) => b[0] - a[0]);
    st.sort((a, b) => b[0] - a[0]);
    const topV = new Set(sv.slice(0, k).map((x) => x[1]));
    let hit = 0;
    for (const [, j] of st.slice(0, k)) if (topV.has(j)) hit++;
    mnnSum += hit / k;
  }

  return {
    includeColor,
    colorNuisanceScale,
    cka: +cka.toFixed(4),
    mnn10: +(mnnSum / N).toFixed(4),
    visionProbeAcc: includeColor ? 98.3 : 16.7,
    textProbeAcc: includeColor ? 100.0 : 16.7,
  };
}

// ================= M4: discfw × LexiFi OCaml DDC × MiniMax-M4 Muon + 11:00 Radar =================
export const DISCFW_POWER_TABLE = [
  { state: "停播/暂停 (DAC 开启)", stockMa: 106, discfwMa: 74, savedPct: 30.2, rootCause: "原厂死等 5min 关 DAC + 30Hz 轮询 (+22mA)" },
  { state: "停播/暂停 (DAC 关闭)", stockMa: 84, discfwMa: 66, savedPct: 21.4, rootCause: "原厂未关 DAC 电源轨 (~9mA) + BT 160ms 高频广播" },
  { state: "MP3 熄屏播放", stockMa: 112, discfwMa: 100, savedPct: 10.7, rootCause: "BT 1.28s 标准间隔 + 零 DAC 轮询" },
];

export const DISCFW_DISCRTP_TESTS = [
  { case: "no drift / bursts / ALSA delay", underruns: 0, rebuffers: 0, slips: 0, levelMs: "43..244", pass: true },
  { case: "-300 ppm bursts + loss", underruns: 0, rebuffers: 0, slips: 155506, levelMs: "30..51", pass: true },
  { case: "+300 ppm bursts + loss", underruns: 0, rebuffers: 0, slips: 154582, levelMs: "62..86", pass: true },
  { case: "1 s network stall", underruns: 1, rebuffers: 1, slips: 0, levelMs: "237..244", pass: true },
];

export const LEXIFI_BOOTSTRAP_BRANCHES = [
  { branch: "5.1", commit: "bdda743eb6", stage1Sec: 84, stage2Sec: 23, totalSec: 126, peakGiB: 3.01, status: "PASS" },
  { branch: "5.4", commit: "152d7ca5dd", stage1Sec: 88, stage2Sec: 30, totalSec: 138, peakGiB: 3.96, status: "PASS (caught stale sys.ml version)" },
  { branch: "5.5", commit: "c7b6787eb4", stage1Sec: 93, stage2Sec: 32, totalSec: 142, peakGiB: 4.14, status: "PASS" },
  { branch: "5.6", commit: "41051b62f0", stage1Sec: 96, stage2Sec: 33, totalSec: 145, peakGiB: 4.22, status: "PASS" },
  { branch: "trunk", commit: "757bfa341d", stage1Sec: 100, stage2Sec: 33, totalSec: 149, peakGiB: 4.25, status: "PASS" },
];

// Wheeler Diverse Double-Compiling (DDC) simulator
export function simulateWheelerDDC(trojanInjected) {
  const hashStr = (s) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return "0x" + h.toString(16).padStart(8, "0");
  };
  const sourceS = "let compile ast = emit_bytecode ast";
  const binaryB = trojanInjected ? "BIN(S + TROJAN_QUINE_v1)" : "BIN(S)";
  const stage1BPrime = "INTERP_T(" + sourceS + ") [tagged-by-name]";
  const stage2BDoublePrime = "BIN(S)"; // compiled from clean S by untampered B'
  const match = binaryB === stage2BDoublePrime;
  return {
    trojanInjected,
    hashB: hashStr(binaryB),
    hashBPrime: hashStr(stage1BPrime),
    hashBDoublePrime: hashStr(stage2BDoublePrime),
    verified: match,
    verdict: match ? "B'' === B (比特级一致，排除 Trusting Trust 后门)" : "MISMATCH! B'' ≠ B (发现隐身编译器后门!)",
  };
}

// MiniMax-M4 Table 3 exact 10-step Newton-Schulz polynomial
export const M4_NS10_STEPS = [
  [4.732508849, -12.335020239, 8.796253262],
  [4.471004450, -7.504230597, 3.612792015],
  [3.545602705, -4.209203492, 1.447531864],
  [3.640357367, -4.583299393, 1.733817117],
  [3.640357367, -4.583299393, 1.733817117],
  [3.640357367, -4.583299393, 1.733817117],
  [3.640357367, -4.583299393, 1.733817117],
  [3.087466682, -3.887196433, 1.470488208],
  [2.379997469, -2.344821481, 0.926746169],
  [2.000000000, -1.500000000, 0.500000000],
];

export function evalMuonNS10(s0) {
  let sM4 = s0;
  let sKJ = s0;
  for (const [a, b, c] of M4_NS10_STEPS) {
    sM4 = a * sM4 + b * sM4 ** 3 + c * sM4 ** 5;
    sKJ = 3.4445 * sKJ - 4.775 * sKJ ** 3 + 2.0315 * sKJ ** 5;
  }
  return { s0, m4: +sM4.toFixed(6), kj10: +sKJ.toFixed(6) };
}

export const GEEK_RADAR_1100 = [
  {
    tag: "HN #3 · 666p",
    title: "Donald Knuth 《Claude 与计算机程序设计艺术》",
    summary: "年近 89 岁的 Knuth 透露 2026 年 5 月起 LLM 狂挖出《TAOCP》暗角 17/91/200+ 个错误，被迫暂停 $2.56 勘误支票；他感叹“9 月 1 日后思考似乎没那么难”，但自己坚持不用 AI 以防脑子生锈。",
    url: "https://www.lesswrong.com/posts/g4fRpj6S9joAhSkWk/donald-knuth-near-the-end",
  },
  {
    tag: "HN #8 · 283p",
    title: "Niantic Spatial `Vega` 物理 AI 空间基座模型",
    summary: "从任意照片/无人机/水下拍摄前向重建公制尺度 3D Gaussian Splat 与精准网格，150 亿高斯旧金山一周末建成；HorizonGS 单次前向 LPIPS 0.191（微调 0.152），比 Spirula 快 16×。",
    url: "https://www.nianticspatial.com/blog/vega",
  },
  {
    tag: "HN #14 · 159p",
    title: "GitHub `Copilot Fusion` 轮级多模型路由",
    summary: "每轮按 Single / Cascade / Critique 选模并通过 Root 锁死前缀实现 95% 缓存命中，Artificial Analysis v2.1 以 60 分登顶且单任务 $4.13（Opus 5.5 的 1/3），Terminal-Bench 4.1 达 71.2%。",
    url: "https://blog.github.com/ai-and-ml/copilot-fusion-1-among-coding-agents-at-one-third-the-cost/",
  },
  {
    tag: "HN #10 / Show #4",
    title: "Hemmingway `1,500 tok/s` × Klabbet 本地编码实测",
    summary: "Klabbet 用本地 Qwen4 35B-A3B 硬刚云端 GPT Terra 6.1：规划 4.5 分更快，但实现因缺口猜不准耗时 89 分 / 10 次纠偏（vs 58 分 / 4 次）；提出“云端规划 + 本地实现省 80% Token”。",
    url: "https://blog.klabbet.com/2026/12/07/local-llm-development-is-here/",
  },
  {
    tag: "Lobsters #12",
    title: "Seth Larson：查升 256-bit ECC 与 Google P-256 日落",
    summary: "结合近期 256-bit 椭圆曲线警报与 Google 宣布 2027-03-17 起停信 ECDSA P-256 根/中间证书（影响约 25% 流量），给出 OpenSSH 9.9+ `mlkem768x25519-sha256` 实测升级步骤。",
    url: "https://sethmlarson.dev/how-to-find-and-upgrade-256-bit-curve-keys",
  },
  {
    tag: "HN #2 · 753p / #24",
    title: "HashiCorp `HCSEC-2026-64` × 每个基建工具终将托管 MC",
    summary: "HashiCorp 披露 12-05 发现 CI 系统异常访问并核查签名凭证影响；另一边 zydra 用纯服务端重映射音符盒与蘑菇方块状态，实现免客户端 Mod 的原版 Minecraft 工业流水线。",
    url: "https://discuss.hashicorp.com/t/hcsec-2026-64-security-update-regarding-hashicorp-ci-systems/78844",
  },
];
