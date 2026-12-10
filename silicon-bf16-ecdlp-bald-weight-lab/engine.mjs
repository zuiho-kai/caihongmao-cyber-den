// Pure computation & verified benchmark data module for Lab 79

export const M1_BENCH = {
  device: "Apple M5 Max (40 GPU cores, macOS 27.0, applegpu_g17s)",
  matmul4096: [
    { label: "Apple M2 (PyTorch MPS)", fp32: 2.25, fp16: 2.52, bf16: 1.25 },
    { label: "Intel Xe3 Core Ultra 7 (XPU)", fp32: 2.51, fp16: 15.07, bf16: 17.30 },
    { label: "Apple M5 Max (PyTorch 2.15 MPS)", fp32: 14.69, fp16: 62.35, bf16: 62.51 },
    { label: "Apple M5 Max (MLX 0.32.3)", fp32: 41.19, fp16: 57.85, bf16: 57.58 },
  ],
  pytorchWorkloads: [
    { name: "MatMul 4096×4096", unit: "TFLOPS", fp32: 14.69, fp16: 62.35, bf16: 62.51, fp32Ms: 9.35, fp16Ms: 2.20, bf16Ms: 2.20 },
    { name: "MLP Forward (256×2048)", unit: "iter/s", fp32: 715.7, fp16: 2892.9, bf16: 2795.3, fp32Ms: 1.40, fp16Ms: 0.35, bf16Ms: 0.36 },
    { name: "Attention (16×1024×1024)", unit: "ktok/s", fp32: 1280.1, fp16: 5429.5, bf16: 5423.7, fp32Ms: 12.80, fp16Ms: 3.02, bf16Ms: 3.02 },
    { name: "Train Step (16×1024×1024)", unit: "ktok/s", fp32: 110.9, fp16: 205.9, bf16: 205.4, fp32Ms: 147.79, fp16Ms: 79.59, bf16Ms: 79.78 },
  ],
  metalScalarVsMatrix: [
    { format: "FP32", scalarGflops: 6026.43, scalarMs: 182.45, mpsMatmulTflops: 14.69, mlxMatmulTflops: 41.19 },
    { format: "BF16", scalarGflops: 5810.49, scalarMs: 189.23, mpsMatmulTflops: 62.51, mlxMatmulTflops: 57.58 },
    { format: "FP16", scalarGflops: 5903.76, scalarMs: 186.24, mpsMatmulTflops: 62.35, mlxMatmulTflops: 57.85 },
  ],
};

export const ECDLP_BENCH = {
  round: 34599412,
  utcDate: "2026-12-07",
  runs: [
    { curve: "ecdlp-36", bits: 36, ms: 4, ops: 417792, rateM: 92.81, dHex: "0x0c5e4aa858" },
    { curve: "ss-36", bits: 36, ms: 4, ops: 491520, rateM: 99.36, dHex: "0x0f94629666" },
    { curve: "ecdlp-52", bits: 52, ms: 73, ops: 64356352, rateM: 871.50, dHex: "0x0feabf20eb2b08" },
    { curve: "ecdlp-64 (r1000000)", bits: 64, ms: 2058, ops: 2014961664, rateM: 978.70, dHex: "0xd461c9fbd19a7dd4" },
    { curve: "ecdlp-64 (live r34599412)", bits: 64, ms: 19196, ops: 19020824576, rateM: 990.87, dHex: "0x4eeb8cb60419e7ab" },
  ],
  curves: [
    { id: "ecdlp-52", fieldBits: 52, type: "prime" },
    { id: "ecdlp-64", fieldBits: 64, type: "prime" },
    { id: "Ed25519", fieldBits: 252, type: "prime" },
    { id: "P-256 / secp256k1", fieldBits: 256, type: "prime" },
    { id: "P-384", fieldBits: 384, type: "prime" },
    { id: "SS-128 (k=2 MOV)", fieldBits: 128, type: "pairing", nfsBits: 42 },
  ],
};

export function computeCurveMargin(fieldBits, model = "rho", opsPerSec = 1e9) {
  if (model === "mov128" || fieldBits === 128) {
    return {
      effBits: 42,
      expectedOpsExp: 42,
      note: "Supersingular k=2 Tate pairing reduces ECDLP to F_{p^2}* where Cado-NFS solves 128-bit in 43.5s (live Dec 7).",
    };
  }
  const effBits = model === "third" ? +(fieldBits / 3).toFixed(1) : +(fieldBits / 2).toFixed(1);
  const log10Ops = effBits * Math.log10(2);
  const log10Sec = log10Ops - Math.log10(Math.max(opsPerSec, 1));
  return {
    effBits,
    expectedOpsExp: effBits,
    log10Sec: +log10Sec.toFixed(2),
    note:
      model === "third"
        ? `Hypothetical N/3 scaling: ${fieldBits}-bit curve yields ${effBits}-bit work (P-384 retains 128 bits).`
        : `Classical Pollard rho N/2 scaling: ${fieldBits}-bit curve yields ${effBits}-bit work.`,
  };
}

// Zurich Cryptogram ("Jali", Urs Beat Roth, 2015) geometry + cipher verifier
export const JALI_PANEL1_FLIPPED =
  "SILVANI ET ALBANI TURICENSIUM IURIS CONSULTORUM IUSSU ILLAS FABULOSAS QUATTUOR MUNDI AETATES EX PRIMO P OVIDII NASONIS METAMORPHOSEON LIBRO HAURIENS SCRIPTURA CRYPTOGRAPHICA MAGNA CUM SAGACITATE EFFINXIT URSUS BEATUS RUBER ANNO DOMINI MMXV";

export const JALI_ALPHABET = [
  { letter: "A", out: "D21", in: "C12" }, { letter: "B", out: "D31", in: "C13" },
  { letter: "C", out: "D12", in: "C21" }, { letter: "D", out: "D32", in: "C23" },
  { letter: "E", out: "D42", in: "C24" }, { letter: "F", out: "D13", in: "C31" },
  { letter: "G", out: "D23", in: "C32" }, { letter: "H", out: "C21", in: "D12" },
  { letter: "I", out: "C31", in: "D13" }, { letter: "L", out: "C42", in: "D24" },
  { letter: "M", out: "C13", in: "D31" }, { letter: "N", out: "C23", in: "D32" },
  { letter: "O", out: "C43", in: "D34" }, { letter: "P", out: "C24", in: "D42" },
  { letter: "Q", out: "A21", in: "B12" }, { letter: "R", out: "A31", in: "B13" },
  { letter: "S", out: "A12", in: "B21" }, { letter: "T", out: "A32", in: "B23" },
  { letter: "U", out: "A42", in: "B24" }, { letter: "V", out: "A13", in: "B31" },
  { letter: "X", out: "B21", in: "A12" }, { letter: "Y", out: "B31", in: "A13" },
  { letter: "Z", out: "B12", in: "A21" },
];

export function jaliEncodeWord(word, view = "out") {
  const map = new Map(JALI_ALPHABET.map((e) => [e.letter, view === "in" ? e.in : e.out]));
  return word
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .split("")
    .map((ch) => map.get(ch) || `[${ch}]`);
}

// Enigma I minimal faithful rotor simulator (Rotors I, II, III + Reflector B)
const ENIGMA_ROTORS = {
  I: { wiring: "EKMFLGDQVZNTOWYHXUSPAIBRCJ", notch: "Q" },
  II: { wiring: "AJDKSIRUXBLHWTMCQGZNPYFVOE", notch: "E" },
  III: { wiring: "BDFHJLCPRTXVZNYEIWGAKMUSQO", notch: "V" },
};
const UKW_B = "YRUHQSLDPXNGOKMIEBFZCWVJAT";

export function enigmaStepAndEncrypt(char, state) {
  const c = char.toUpperCase();
  if (c < "A" || c > "Z") return { out: char, state, trace: null };
  let [l, m, r] = state.pos.slice();
  const rMidAtNotch = m === ENIGMA_ROTORS.II.notch.charCodeAt(0) - 65;
  const rRightAtNotch = r === ENIGMA_ROTORS.III.notch.charCodeAt(0) - 65;
  // Double stepping anomaly + normal right step
  if (rMidAtNotch) {
    l = (l + 1) % 26;
    m = (m + 1) % 26;
  } else if (rRightAtNotch) {
    m = (m + 1) % 26;
  }
  r = (r + 1) % 26;

  const fwd = (idx, wiring, off) => {
    const enter = (idx + off) % 26;
    const wired = wiring.charCodeAt(enter) - 65;
    return (wired - off + 26) % 26;
  };
  const rev = (idx, wiring, off) => {
    const enter = (idx + off) % 26;
    const target = String.fromCharCode(65 + enter);
    const wired = wiring.indexOf(target);
    return (wired - off + 26) % 26;
  };

  let x = c.charCodeAt(0) - 65;
  const xR1 = fwd(x, ENIGMA_ROTORS.III.wiring, r);
  const xM1 = fwd(xR1, ENIGMA_ROTORS.II.wiring, m);
  const xL1 = fwd(xM1, ENIGMA_ROTORS.I.wiring, l);
  const xU = UKW_B.charCodeAt(xL1) - 65;
  const xL2 = rev(xU, ENIGMA_ROTORS.I.wiring, l);
  const xM2 = rev(xL2, ENIGMA_ROTORS.II.wiring, m);
  const xR2 = rev(xM2, ENIGMA_ROTORS.III.wiring, r);

  const out = String.fromCharCode(65 + xR2);
  const nextState = { pos: [l, m, r] };
  const trace = {
    inChar: c,
    outChar: out,
    posLabel: nextState.pos.map((v) => String.fromCharCode(65 + v)).join(""),
    steps: [x, xR1, xM1, xL1, xU, xL2, xM2, xR2],
  };
  return { out, state: nextState, trace };
}

export const M3_BUILD_AUDIT = {
  baldBench: [
    { label: "Direct Linker (no driver, cold)", appleLdMs: 22.70, baldMs: 8.86, speedup: "2.56×", outBytesLd: 74312, outBytesBald: 90842 },
    { label: "Clang Driver + 201 .o (cold)", appleLdMs: 27.82, baldMs: 18.97, speedup: "1.47×", outBytesLd: 74312, outBytesBald: 90842 },
    { label: "1-File Edit Incremental Relink", appleLdMs: 29.04, baldMs: 18.34, speedup: "1.58×", outBytesLd: 74312, outBytesBald: 90841 },
  ],
  autotuneBench: [
    { kernel: "conv2d (256×256)", o0Ms: 91.57, o3Ms: 5.83, optNoO3LinkMs: 9.47, note: "emit_executable drops -O3 -> 1.62× slowdown vs -O3" },
    { kernel: "nbody", o0Ms: 63.71, o3Ms: 16.78, optNoO3LinkMs: 42.94, note: "emit_executable drops -O3 -> 2.56× slowdown vs -O3" },
    { kernel: "matrix_mult", o0Ms: 52.38, o3Ms: 22.54, optNoO3LinkMs: 56.06, note: "emit_executable drops -O3 -> 2.49× slower (worse than -O0!)" },
    { kernel: "matrix_transpose (512×512)", o0Ms: 84.06, o3Ms: 81.99, optNoO3LinkMs: 87.72, tiledMs: 14.99, note: "4 KiB strided st1.d stalls -O3; 16×16 tiling runs 5.47× faster" },
  ],
  tinygoInline: [
    { opt: "z", thresholdNoHint: "5", withHint: "Ignored (minsize)", effect: "None — clang -Oz bl_calls=4, minsize=6 overrides inlinehint=2" },
    { opt: "s", thresholdNoHint: "50", withHint: "325", effect: "Large — any callee costing 50..325 inlines (clang -Os bl_calls=0)" },
    { opt: "0", thresholdNoHint: "Inliner off", withHint: "—", effect: "None" },
    { opt: "1", thresholdNoHint: "225", withHint: "325", effect: "Small — only callees costing 225..325" },
    { opt: "2", thresholdNoHint: "225", withHint: "325", effect: "Small — only callees costing 225..325" },
  ],
};

// Lightweight faithful JS port of WeightMCP parser (mirrors src/parser.ts behavior incl. audited edge cases)
export function parseWeightPromptAudit(rawPrompt) {
  const MAX_LEN = 4000;
  const MAX_DEPTH = 10;
  const input = (rawPrompt || "").slice(0, MAX_LEN);
  const len = input.length;
  const clampW = (v) => Math.round(Math.min(2.5, Math.max(0.1, Number.isFinite(v) ? v : 1.0)) * 100) / 100;
  const clampR = (v) => Math.round(Math.min(0.95, Math.max(0.05, Number.isFinite(v) ? v : 0.5)) * 100) / 100;
  const tier = (w) => (w <= 0.65 ? "Minimal" : w <= 0.94 ? "De-emphasized" : w <= 1.05 ? "Neutral" : w <= 1.25 ? "Emphasized" : w <= 1.5 ? "Dominant" : "Extreme");
  const isWs = (c) => c === 32 || c === 9 || c === 10 || c === 13 || c === 12 || c === 11 || c === 160;
  const isDig = (c) => c >= 48 && c <= 57;
  const isAlpha = (c) => (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
  const isIdent = (c) => isAlpha(c) || isDig(c) || c === 95 || c === 45;
  const isNegStart = (idx) => {
    if (idx + 2 >= len || input.charCodeAt(idx) !== 45 || input.charCodeAt(idx + 1) !== 45) return false;
    if (idx > 0 && !isWs(input.charCodeAt(idx - 1))) return false;
    const a = input.charCodeAt(idx + 2);
    return !isWs(a) && a !== 44 && a !== 45 && a !== 41 && a !== 93;
  };
  const norm = (s) => s.replace(/\s+/g, " ").trim().replace(/\s+([,;!?])/g, "$1").replace(/\s+\.(?!\d)/g, ".");
  const parseNum = (s) => {
    const t = s.trim();
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(t)) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  };
  const mkFrame = (kind, order) => ({
    kind, order, text: "", colonCount: 0, c1: -1, c2: -1, lastC: -1,
    hadBefore: false, hadSince: false, pWeights: [], pRefs: [],
  });
  const append = (f, t, mark) => { f.text += t; if (mark) f.hadSince = true; };

  let order = 0;
  const stack = [mkFrame("root", order++)];
  const locked = [];
  const blends = [];
  const negatives = [];
  const negSeen = new Set();
  const addNeg = (t) => {
    const n = norm(t);
    if (n && !negSeen.has(n.toLowerCase())) { negSeen.add(n.toLowerCase()); negatives.push(n); }
  };

  let inQuote = false, qBuf = "", excess = 0, maxDepth = 0;
  const unwind = (f, p) => {
    if (f.text) append(p, f.text, f.hadBefore || f.hadSince);
    p.pWeights.push(...f.pWeights);
    p.pRefs.push(...f.pRefs);
  };

  for (let i = 0; i < len; i++) {
    const code = input.charCodeAt(i);
    const cur = stack[stack.length - 1];
    if (inQuote) {
      if (code === 92 && i + 1 < len && "()[]\":\\".includes(input[i + 1])) { qBuf += input[++i]; continue; }
      if (code === 34) {
        inQuote = false;
        if (qBuf.trim()) { if (!locked.includes(qBuf)) locked.push(qBuf); append(cur, qBuf, true); }
        qBuf = ""; continue;
      }
      qBuf += input[i]; continue;
    }
    if (code === 92 && i + 1 < len && "()[]\":\\".includes(input[i + 1])) {
      append(cur, input[i + 1], !isWs(input.charCodeAt(i + 1)) && input[i + 1] !== ",");
      i++; continue;
    }
    if (code === 34) { inQuote = true; qBuf = ""; continue; }
    if (code === 40 || code === 91) {
      const ad = stack.length - 1;
      maxDepth = Math.max(maxDepth, ad + excess + 1);
      if (ad < MAX_DEPTH && excess === 0) stack.push(mkFrame(input[i], order++));
      else excess++;
      continue;
    }
    if (code === 41 || code === 93) {
      if (excess > 0) { excess--; continue; }
      if (stack.length <= 1) continue;
      const target = code === 41 ? "(" : "[";
      let mi = -1;
      for (let s = stack.length - 1; s >= 1; s--) if (stack[s].kind === target) { mi = s; break; }
      if (mi === -1) continue;
      while (stack.length - 1 > mi) unwind(stack.pop(), stack[stack.length - 1]);
      const f = stack.pop(), p = stack[stack.length - 1];
      if (f.kind === "[" && f.colonCount === 2) {
        const a = norm(f.text.slice(0, f.c1)), b = norm(f.text.slice(f.c1 + 1, f.c2)), r = parseNum(f.text.slice(f.c2 + 1));
        if (a && b && r !== null) {
          blends.push({ from: a, to: b, ratio: clampR(r) });
          append(p, `${a} / ${b}`, false);
          p.pWeights.push(...f.pWeights); p.pRefs.push(...f.pRefs);
          continue;
        }
      }
      let mult = f.kind === "(" ? 1.1 : 0.9, rawP = f.text, hasWord = f.hadBefore || f.hadSince, unc = f.colonCount > 0;
      if (f.kind === "(" && f.lastC !== -1) {
        const tn = parseNum(f.text.slice(f.lastC + 1));
        if (tn !== null) { mult = Math.max(0, tn); rawP = f.text.slice(0, f.lastC); hasWord = f.hadBefore; unc = f.colonCount > 1; }
      }
      const np = norm(rawP);
      if (unc && np) hasWord = true;
      for (const w of f.pWeights) { w.weight *= mult; p.pWeights.push(w); }
      for (const rf of f.pRefs) { rf.weight *= mult; p.pRefs.push(rf); }
      if (hasWord && np) p.pWeights.push({ phrase: np, weight: mult, order: f.order });
      if (rawP) append(p, rawP, false);
      continue;
    }
    if (code === 58 && stack.length > 1) {
      cur.colonCount++;
      if (cur.colonCount === 1) cur.c1 = cur.text.length;
      else if (cur.colonCount === 2) cur.c2 = cur.text.length;
      cur.hadBefore = cur.hadBefore || cur.hadSince; cur.hadSince = false; cur.lastC = cur.text.length;
      cur.text += ":"; continue;
    }
    if (code === 45 && isNegStart(i)) {
      const ad = stack.length - 1;
      const isNo = (input.slice(i + 2, i + 4).toLowerCase() === "no") && (i + 4 === len || isWs(input.charCodeAt(i + 4)));
      if (isNo) {
        let j = i + 4; while (j < len && isWs(input.charCodeAt(j))) j++;
        let ts = j;
        while (j < len) {
          const ch = input.charCodeAt(j);
          if (ad > 0 && (ch === 41 || ch === 93)) break;
          if (ch === 45 && isNegStart(j)) break;
          if (ch === 44) { addNeg(input.slice(ts, j)); j++; ts = j; continue; }
          j++;
        }
        addNeg(input.slice(ts, j)); i = j - 1; continue;
      }
      let j = i + 2;
      while (j < len && !isWs(input.charCodeAt(j)) && input.charCodeAt(j) !== 44 && !(ad > 0 && (input.charCodeAt(j) === 41 || input.charCodeAt(j) === 93))) j++;
      const st = input.slice(i + 2, j).trim();
      if (st && st.toLowerCase() !== "no") addNeg(st);
      i = j - 1; continue;
    }
    if (code === 64 && i + 1 < len && isAlpha(input.charCodeAt(i + 1))) {
      let j = i + 2; while (j < len && isIdent(input.charCodeAt(j))) j++;
      const ref = input.slice(i, j);
      let attr = "overall", end = j;
      if (j < len && input[j] === ":") {
        let k = j + 1; while (k < len && isIdent(input.charCodeAt(k))) k++;
        const cand = input.slice(j + 1, k).toLowerCase();
        if (["style", "subject", "comp", "lighting", "palette", "texture", "pose"].includes(cand)) { attr = cand; end = k; }
      }
      cur.pRefs.push({ ref, attribute: attr, weight: 1.0, order: order++ });
      append(cur, ref, false); i = end - 1; continue;
    }
    append(cur, input[i], !isWs(code) && code !== 44);
  }
  if (inQuote) append(stack[stack.length - 1], '"' + qBuf, true);
  while (stack.length > 1) unwind(stack.pop(), stack[stack.length - 1]);
  const root = stack[0];
  const weights = root.pWeights
    .map((w) => { const cw = clampW(w.weight); return { phrase: w.phrase, weight: cw, tier: tier(cw), order: w.order }; })
    .sort((a, b) => b.weight - a.weight || a.order - b.order)
    .map(({ phrase, weight, tier: t }) => ({ phrase, weight, tier: t }));
  const refs = root.pRefs.map((r) => { const cw = clampW(r.weight); return { ref: r.ref, attribute: r.attribute, weight: cw, tier: tier(cw) }; });
  return {
    clean_base_prompt: norm(root.text),
    weight_map: weights,
    locked_phrases: locked,
    blends,
    image_references: refs,
    negatives,
    meta: { input_length: rawPrompt.length, max_depth_seen: maxDepth, depth_capped: maxDepth > MAX_DEPTH },
  };
}

export const WEIGHTMCP_PRESETS = [
  {
    id: "normal",
    label: "正常混合语法",
    prompt: '((dark castle:1.4)), [soft mist], [cyberpunk:brutalist:0.3], "Kodak Portra 400", (@img1:style:1.3) --no blurry, watermark',
    finding: "正常 O(n) 解析：1.54× Dominant 与 0.30 blend 准确抽出，4,000 字符纯开括号仅 0.158 ms。",
  },
  {
    id: "bug_no_greedy",
    label: "Defect #1/2: --no 根层贪吃",
    prompt: '--no blurry, watermark, (cyberpunk city:1.4), "Kodak Portra 400"',
    finding: "src/parser.ts:617 在 root 深度未遇 (--flag) 前不停止，把 (cyberpunk city:1.4) 和锁定引号全吞进 negatives！",
  },
  {
    id: "bug_blend_wrap",
    label: "Defect #3: 混色外包权重丢失",
    prompt: "([cat:dog:0.5]:1.3)",
    finding: "src/parser.ts:413 appendToFrame(parent, ..., false) 未标记 directWord，外层 :1.3 权重被静默丢弃！",
  },
  {
    id: "bug_interleave",
    label: "Defect #4: 交错括号丢 0.9×",
    prompt: "([hello)]",
    finding: "src/parser.ts:574 unwindFrameIntoParent 仅合并文字不保留 [ 的 0.9× 乘数，结果错算成 1.1× 而非 0.99×！",
  },
  {
    id: "bug_excess",
    label: "Defect #5: excessDepth 错吃闭括号",
    prompt: "(((((((((((a)",
    finding: "src/parser.ts:553 excessDepth>0 直接吃掉唯一 )，导致内层 10 层权重全部在 EOF 被展开清零！",
  },
];

export const RADAR_ITEMS = [
  {
    tag: "HN #1 · 734p / 279c",
    title: "Tencent HYMath × 形式化数学推理搜索热议",
    body: "HN 279 条讨论把 LLM+Lean4 拆成三件套（猜想生成器 LLM + 规则裁判 Lean + MCTS/启发式搜索架），同场附 Nicky Case《AlexNot2026》与 Don Knuth 斯坦福《Claude 与 TAOCP》演讲。",
    url: "https://news.ycombinator.com/item?id=50784883",
  },
  {
    tag: "HN #10 · 636p",
    title: "LLM UI Smells & How to Avoid Them",
    body: "原作者 taylorfinley 的自查清单一夜爆火：删掉空洞大写等宽眉题（01 // ACTIVE）、假脉冲绿点、渐变紫罗兰大光斑、上下文泄漏和推销腔文案——本页 Lab 79 严格照此去 AI 味排版。",
    url: "https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb",
  },
  {
    tag: "HN #14 · 55p",
    title: "Vectoral LLM Honeypot Network：四周 42.6 万次扫描",
    body: "11,312 个 IP 叩击伪装 LiteLLM/vLLM/Ollama 蜜罐：76.5% 为资产探针，单客户端连发 6,408 次「17×19 → ROUTER_OK 323」验明真身，另有 GHOST-UNIT 越狱与 .env 窃密。",
    url: "https://vectoral.com/blog/llm-honeypot-network",
  },
  {
    tag: "HN #25 & HF 2612.03907",
    title: "22MB Mirage VLM × Recurloop 1.3B 双流循环架构",
    body: "Cactus Mirage 将 51.3M 参数压进 2-bit 22 MB，Galaxy S26 NPU 74 ms 端到端出描述/OCR/框/掩码；Recurloop 用非对称双流 1.3B 在 Entities 状态追踪飙到 24.1%（vs 标准 4.9%）。",
    url: "https://cactuscompute.com/blog/mirage",
  },
  {
    tag: "Show HN #13 · 1B Checkboxes",
    title: "One Billion Checkboxes：单 Go 进程 128 MiB MMAP 共享盘",
    body: "32,768×32,768 活格网（1,073,741,824 格）用纯 Go (CGO_ENABLED=0) + 128 MiB MAP_SHARED bitset + 1.33 MiB mipmap，零锁 atomic.Uint64 位操作 + WebGL2 SDF，GC p99 仅 0.11 ms。",
    url: "https://obc.wtz.nz/",
  },
  {
    tag: "HN Newest · 实测对比",
    title: "Qwen4 (56.8B MoE) vs Sol 6.2：9 项真实办公与代码长程评测",
    body: "M5 Pro 64GB Ollama MLX 跑出 69.6 tok/s、产物 8/9 全过 Python 验收，但因 thinking: high 长考螺旋超时 2 题（总耗时 91m vs Sol 21m），揭示本地模型「思考超时比做错更致命」。",
    url: "https://thuva4.com/blog/local-llms-for-day-to-day-work-1-qwen4-vs-sol6-2/",
  },
];
