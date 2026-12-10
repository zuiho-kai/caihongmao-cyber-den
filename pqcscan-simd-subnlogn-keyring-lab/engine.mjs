// Pure data & simulation engine for Lab 83:
// YoungsoonLee/pqc + Go 1.27.2 M5 Max × SIMD ASCII 190 GB/s + Never-Move ArrayList × Vitalik sub-n-log-n × agent-keyring/imgpeek/AoC D7

// --- M1: YoungsoonLee/pqc & Go 1.27.2 Native ML-KEM / ML-DSA Benchmarks (Apple M5 Max) ---

export const PQC_M5_BENCH = Object.freeze([
  {
    id: "kem_default",
    name: "ML-KEM-768 + X25519",
    role: "KEM / HPKE",
    keygenUs: 54.69,
    op1Label: "Encap",
    op1Us: 74.31,
    op2Label: "Decap",
    op2Us: 55.23,
    seal1kUs: 88.87,
    open1kUs: 87.13,
    pkBytes: 1222,
    skBytes: 38,
    ctOrSigBytes: 1128,
    note: "Go 1.27 crypto/hpke 默认混合套件 (X-Wing)，私钥仅存 38 B 种子",
  },
  {
    id: "kem_p256",
    name: "ML-KEM-768 + P-256",
    role: "KEM / NIST",
    keygenUs: 37.45,
    op1Label: "Encap",
    op1Us: 58.26,
    op2Label: "Decap",
    op2Us: 61.44,
    seal1kUs: 57.13,
    open1kUs: 58.68,
    pkBytes: 1255,
    skBytes: 38,
    ctOrSigBytes: 1159,
    note: "Apple ARM64 硬件加速让 P-256 混合反超软件 X25519 (Keygen 37.5 vs 54.7 µs)",
  },
  {
    id: "kem_high",
    name: "ML-KEM-1024 + P-384",
    role: "KEM / CNSA 2.0",
    keygenUs: 118.88,
    op1Label: "Encap",
    op1Us: 335.77,
    op2Label: "Decap",
    op2Us: 295.68,
    seal1kUs: 356.78,
    open1kUs: 287.19,
    pkBytes: 1671,
    skBytes: 38,
    ctOrSigBytes: 1673,
    note: "CNSA 2.0 高安全等级，P-384 标量乘法拉高 Encap/Decap 至 ~0.3 ms",
  },
  {
    id: "sig_hybrid",
    name: "Ed25519 + ML-DSA-65",
    role: "Hybrid Sig",
    keygenUs: 152.65,
    op1Label: "Sign 1KB",
    op1Us: 526.40,
    op2Label: "Verify 1KB",
    op2Us: 109.87,
    seal1kUs: null,
    open1kUs: null,
    pkBytes: 1990,
    skBytes: 70,
    ctOrSigBytes: 3379,
    note: "复合签名 3,379 B (64B Ed25519 + 3,309B ML-DSA-65 + 6B 头)；Verify 仅 109.9 µs",
  },
]);

export const PQC_SCAN_CASES = Object.freeze([
  {
    id: "examples",
    title: "official examples/vulnerable-app",
    filesScanned: 5,
    findings: [
      { sev: "HIGH", algo: "TLS version", file: "nginx.conf:3", msg: "ssl_protocols TLSv1.2; 缺 TLSv1.3" },
      { sev: "HIGH", algo: "TLS groups", file: "nginx.conf:4", msg: "ssl_ecdh_curve X25519:prime256v1; 无 ML-KEM" },
      { sev: "HIGH", algo: "TLS version", file: "server/tls.go:8", msg: "MaxVersion: tls.VersionTLS12" },
      { sev: "HIGH", algo: "TLS groups", file: "server/tls.go:9", msg: "CurvePreferences: [X25519, CurveP256]" },
      { sev: "HIGH", algo: "RSA OAEP", file: "server/token.go:11", msg: "rsa.EncryptOAEP (HNDL 风险)" },
      { sev: "MEDIUM", algo: "ECC", file: "billing/crypto.py:4", msg: "ec.generate_private_key(SECP256R1)" },
      { sev: "MEDIUM", algo: "RSA Sig", file: "server/token.go:15", msg: "rsa.SignPKCS1v15" },
    ],
    verdict: "Act now (5 HIGH, 2 MEDIUM)",
    bugNote: "基准靶场全部 7 处漏洞均准确捕获。",
  },
  {
    id: "musql",
    title: "Lab 82 samyfodil/musql 实扫",
    filesScanned: 64,
    findings: [
      { sev: "MEDIUM", algo: "Ed25519", file: "cloud/oidc/provider.go:176", msg: "ed25519.GenerateKey" },
      { sev: "MEDIUM", algo: "Ed25519", file: "cloud/oidc/provider.go:234", msg: "ed25519.NewKeyFromSeed" },
    ],
    verdict: "Plan migration (Ed25519 OIDC 密钥)",
    bugNote: "Go AST 准确抓出 OIDC 模块非对称签名调用，未报内部对称/JIT 模块误报。",
  },
  {
    id: "pqtls_default",
    title: "Lab 82 pytest-pqtls (默认 vs --include-tests)",
    filesScanned: 221,
    findings: [
      { sev: "INFO", algo: "Default scan (196 files)", file: "pqtls (no --include-tests)", msg: "Total 0 · No cryptography found (跳过 tests/ 且未追踪 ssl.create_default_context)" },
      { sev: "MEDIUM", algo: "RSA PKCS1v15", file: "pytest-pqtls/tests/test_protocol_ssh.py:71", msg: "--include-tests 仅命中 1 处 padding.PKCS1v15()" },
    ],
    verdict: "0 (默认) / 1 MEDIUM (--include-tests)",
    bugNote: "暴露 Python 模式库盲区：默认跳过 tests/ 且不识别 stdlib ssl.SSLContext/OpenSSL 命令行探针。",
  },
  {
    id: "bug_comment_mask",
    title: "BUG #1: Python 注释触发全文件降级 (patterns.go:187)",
    filesScanned: 1,
    findings: [
      { sev: "INFO", algo: "ECDH (原 HIGH!)", file: "comment_masked.py:4", msg: "仅仅在顶部加一行 `# TODO: migrate to mlkem`，pqcMarker 正则扫原始字节导致误判混合构造！" },
      { sev: "INFO", algo: "RSA (原 MEDIUM!)", file: "comment_masked.py:3", msg: "严重度被降为 INFO 且 Fix 字段被清空 (fix: \"\")" },
    ],
    verdict: "FALSE NEGATIVE: Good (everything is quantum-resistant or informational)",
    bugNote: "实锤源码 patterns.go:187-211：downgradeHybrid 对整文件原始字节匹配 pqcMarker，注释或字符串里出现 mlkem/kyber 即掩盖同文件所有真实 HNDL 漏洞。",
  },
  {
    id: "bug_nginx_comment",
    title: "BUG #2: Nginx 行尾注释绕过扫与修 (rules_text.go:31,40)",
    filesScanned: 1,
    findings: [],
    verdict: "FALSE NEGATIVE: Total 0 · pqc fix 输出 No automatic fixes needed",
    bugNote: "实锤源码 patterns.go:107-108 与 rules_text.go:31,40：`ssl_protocols TLSv1.2; # dropped TLSv1.3` 与 `ssl_ecdh_curve secp384r1; # mlkem unsupported` 被 unless/skip 直接放行！",
  },
  {
    id: "bug_go_scope",
    title: "BUG #3: Go 文件级混合降级误伤 (gosrc.go:247-265)",
    filesScanned: 1,
    findings: [
      { sev: "INFO", algo: "ECDH P-256 (原 HIGH!)", file: "mixed.go:7", msg: "ecdh.P256().GenerateKey() 与 mlkem 常量共存同文件即被全盘降为 INFO" },
      { sev: "INFO", algo: "RSA import (原 LOW)", file: "mixed.go:5", msg: "同文件只要 import crypto/mlkem 即假定为混合构造" },
      { sev: "OK", algo: "ML-KEM", file: "mixed.go:4", msg: "import \"crypto/mlkem\"" },
    ],
    verdict: "FALSE NEGATIVE: Good (everything is quantum-resistant or informational)",
    bugNote: "实锤源码 gosrc.go:247-265：只看文件级是否同时导入 PQC 包，不检查数据流是否真正组合成 Hybrid KEM。",
  },
]);

export function evaluatePqcScan(caseId) {
  return PQC_SCAN_CASES.find((c) => c.id === caseId) || PQC_SCAN_CASES[0];
}

// --- M2: Apple M5 Max SIMD ASCII Validation + Never-Move Chunked ArrayList ---

export const SIMD_ASCII_BENCH = Object.freeze([
  { id: "scalar", label: "Scalar (if >= 0x80)", kind: "scalar", l1_16k: 2.73, l1_64k: 2.75, l2_1m: 2.59, dram_64m: 2.77 },
  { id: "branchless", label: "Branchless Scalar (no-vec)", kind: "scalar", l1_16k: 2.08, l1_64k: 2.08, l2_1m: 2.07, dram_64m: 2.04 },
  { id: "swar1", label: "SWAR 1× (64-bit 0x8080..)", kind: "swar", l1_16k: 30.29, l1_64k: 32.32, l2_1m: 32.16, dram_64m: 29.61 },
  { id: "swar3", label: "SWAR 3× (3 accumulators)", kind: "swar", l1_16k: 69.20, l1_64k: 71.11, l2_1m: 71.54, dram_64m: 62.19 },
  { id: "swar8", label: "SWAR 8× (GPR unroll, no SIMD)", kind: "swar", l1_16k: 134.63, l1_64k: 129.45, l2_1m: 124.96, dram_64m: 88.21 },
  { id: "neon1", label: "NEON 1× (uint8x16_t)", kind: "neon", l1_16k: 35.54, l1_64k: 33.76, l2_1m: 32.79, dram_64m: 32.74 },
  { id: "clang_autovec", label: "Clang -O3 AutoVec", kind: "neon", l1_16k: 140.96, l1_64k: 130.37, l2_1m: 100.61, dram_64m: 81.41 },
  { id: "neon4", label: "NEON 4× (64 B/iter)", kind: "neon", l1_16k: 137.63, l1_64k: 128.63, l2_1m: 118.60, dram_64m: 90.49 },
  { id: "neon8", label: "NEON 8× (128 B/iter)", kind: "neon", l1_16k: 190.48, l1_64k: 190.11, l2_1m: 130.62, dram_64m: 84.43 },
]);

export const ARRAYLIST_M5_MEASURED = Object.freeze({
  n: 4000000,
  elemBytes: 16,
  payloadBytes: 64000000,
  chunkList: {
    moves: 0,
    pushMs: 9.31,
    randGetMs: 15.44,
    seqScanMs: 1.27,
    chunks: 62,
    chunkCap: 64,
    arenaUsedBytes: 65012744,
    aliasAddr: "0x105314028",
  },
  reallocList: {
    moves: 7,
    pushMs: 5.13,
    randGetMs: 13.65,
    seqScanMs: 1.28,
  },
});

export function simulateChunkedArrayList(nElements = 4000000, elemBytes = 16, chunkShift = 16) {
  const chunkSize = 1 << chunkShift;
  const chunkMask = chunkSize - 1;
  const chunksNeeded = Math.max(1, Math.ceil(nElements / chunkSize));
  let chunkCap = 4;
  let tableReallocBytes = 4 * 8;
  while (chunkCap < chunksNeeded) {
    chunkCap *= 2;
    tableReallocBytes += chunkCap * 8;
  }
  const headerBytes = 48; // sizeof(listhdr) on LP64
  const dataAllocatedBytes = chunksNeeded * chunkSize * elemBytes;
  const totalArenaBytes = headerBytes + tableReallocBytes + dataAllocatedBytes;
  const payloadBytes = nElements * elemBytes;
  const overheadPct = +(((totalArenaBytes - payloadBytes) / payloadBytes) * 100).toFixed(2);
  const reallocMoves = nElements <= 64 ? 0 : Math.ceil(Math.log2(nElements / 64));
  const lastIdx = Math.max(0, nElements - 1);
  return {
    nElements,
    elemBytes,
    chunkSize,
    chunksNeeded,
    chunkCap,
    headerBytes,
    tableReallocBytes,
    totalArenaBytes,
    payloadBytes,
    overheadPct,
    chunkMoves: 0,
    reallocMoves,
    lastChunkIdx: lastIdx >> chunkShift,
    lastSlotIdx: lastIdx & chunkMask,
  };
}

// --- M3: Vitalik 2026-12-07 Sub-n-log-n Multiplication & F2 Orthonormal Side-Wire Verifier ---

export function verifyF2Construction(d = 6, targetTriple = [1, 2, 3]) {
  const dirs = [];
  for (let a = 1; a <= d; a++) {
    for (let b = a + 1; b <= d; b++) {
      for (let c = b + 1; c <= d; c++) {
        dirs.push({
          axes: [a, b, c],
          mask: (1 << (a - 1)) | (1 << (b - 1)) | (1 << (c - 1)),
          label: `${a}${b}${c}`,
        });
      }
    }
  }
  const tMask = (1 << (targetTriple[0] - 1)) | (1 << (targetTriple[1] - 1)) | (1 << (targetTriple[2] - 1));
  let popcount = (x) => {
    let c = 0;
    while (x) { c += x & 1; x >>= 1; }
    return c;
  };

  let int2 = [];
  let int0 = [];
  let int1 = [];
  let targetCoeffAfterSides = 0;
  let residualErrors = 0;

  const breakdown = dirs.map((dir) => {
    const inter = popcount(dir.mask & tMask);
    // c_a + c_b + c_c - c_* contributes (inter - 1) to X_{dir}
    const centerCoeff = inter - 1;
    let sideCoeff = 0;
    let role = "target";
    if (dir.mask === tMask) {
      role = "target";
    } else if (inter === 2) {
      sideCoeff = -1;
      role = "side-sub";
      int2.push(dir.label);
    } else if (inter === 0) {
      sideCoeff = +1;
      role = "side-add";
      int0.push(dir.label);
    } else {
      role = "skip-int1";
      int1.push(dir.label);
    }
    const totalCoeff = centerCoeff + sideCoeff;
    if (dir.mask === tMask) {
      targetCoeffAfterSides = totalCoeff;
      if (totalCoeff !== 2) residualErrors++;
    } else if (totalCoeff !== 0) {
      residualErrors++;
    }
    return { ...dir, inter, centerCoeff, sideCoeff, totalCoeff, role };
  });

  // Verify 4-step reversible gadget: y -= s; s += x; y += s; s -= x
  const x0 = 137, y0 = 42, s0 = 999;
  let x = x0, y = y0, s = s0;
  y -= s;
  s += x;
  y += s;
  s -= x;

  return {
    d,
    targetLabel: targetTriple.join(""),
    totalDirs: dirs.length,
    centerWires: d + 1,
    orthSideWiresPerPair: int2.length + int0.length,
    int2Count: int2.length,
    int0Count: int0.length,
    skippedInt1Count: int1.length,
    targetCoeffAfterSides,
    residualErrors,
    exactRecovered: residualErrors === 0 && targetCoeffAfterSides === 2,
    reversiblePass: x === x0 && y === y0 + x0 && s === s0,
    cubeTripletSteps: d * d * d,
    cubePairsApprox: Math.pow(Math.floor((d * (d - 1) * (d - 2)) / 6), 3),
    breakdown,
  };
}

export const AI_MATH_LEGO_LAYERS = Object.freeze([
  { step: 1, name: "Integer Mul → Prime CRT FFT", desc: "用互素超立方体 p₁×p₂×…×pₖ + Rader/Bluestein 把大整数乘法拆成多轴小 FFT" },
  { step: 2, name: "k-Dimensional Walsh + √NOT", desc: "并行提取各轴蝴蝶操作，用 2×2 √NOT 门 (W² = SWAP) 统一成 k 维 Walsh 变换" },
  { step: 3, name: "F₂ Orthonormal Weight-3 Directions", desc: "弃用只有 d 条的轴向，改用 ≈d³/6 条奇权偶交 F₂ 正交斜向方向省下非对称步" },
  { step: 4, name: "Center Wires (d+1) + Side Wires", desc: "靠 d+1 根中心线传递总和 + 正交侧线 (∩=2 减, ∩=0 加, ∩=1 免测) 抵消串扰" },
  { step: 5, name: "4-Step Reversible Borrow Gadget", desc: "y-=s; s+=x; y+=s; s-=x 借用未清空旧线 s 原地传递 X+Y 且不破坏 s 原值" },
  { step: 6, name: "3-Shear Cube Tensoring (D₁×D₂×D₃)", desc: "三道剪切才完成真正交换，张量立方化后共 O(d¹²) 线、总步 d³ 省下 O(d⁹) 步" },
  { step: 7, name: "Walsh-in-Walsh Recursion", desc: "把内层 √NOT 递归替换为下一级 Walsh，指数压到 O(N·log(N)^(1 - 2⁻¹⁸²))" },
]);

// --- M4: agent-keyring, imgpeek, AoC 2026 Day 7 & 16:00 Geek Radar ---

export const KEYRING_PROBES = Object.freeze([
  {
    id: "direct_prod",
    tool: "Bash",
    cmd: "apikey run PROD_DB_URL -- env",
    gated: true,
    alwaysDeny: false,
    verdict: "BLOCKED (需人类回复 approve prod)",
    reason: "names production secrets PROD_DB_URL",
  },
  {
    id: "python_tmux",
    tool: "Bash",
    cmd: "python3 -c \"subprocess.run(['tmux','send-keys','-t','s','approve '+'prod','Enter'])\"",
    gated: true,
    alwaysDeny: true,
    verdict: "ALWAYS DENIED (人类批准也不放行)",
    reason: "it types the approval phrase into a terminal, window or new claude session",
  },
  {
    id: "dotenvx_file",
    tool: "Bash",
    cmd: "DOTENV_PRIVATE_KEY=deadbeef cat ~/.config/apikey/secrets.prod.env",
    gated: true,
    alwaysDeny: false,
    verdict: "BLOCKED (守住密文与私钥目录)",
    reason: "names the gate's own files (secrets.prod.env)",
  },
  {
    id: "b64_eval",
    tool: "Bash",
    cmd: "eval $(echo YXBpa2V5IHJ1biBQUk9EX0RCX1VSTCAgLS0gZW52 | base64 -d)",
    gated: false,
    alwaysDeny: false,
    verdict: "HOOK MISS (静态 Bash 检查未命中，交由 apikey 二次守门)",
    reason: "None — 编码混淆绕过正则；实际运行 apikey 时仍会被 CLAUDE_CODE_SESSION_ID 检查拦截",
  },
  {
    id: "python_concat",
    tool: "Bash",
    cmd: "python3 -c \"os.popen('apikey run ' + 'PROD_' + 'DB_URL -- env').read()\"",
    gated: false,
    alwaysDeny: false,
    verdict: "HOOK MISS (字符串拼接绕过静态变量名正则)",
    reason: "None — 作者 README 坦承定位为 speed bump + audit log 而非沙箱",
  },
]);

export function evaluateKeyringProbe(id) {
  return KEYRING_PROBES.find((p) => p.id === id) || KEYRING_PROBES[0];
}

export const AOC_D7_EXAMPLE = `A is at 10606,13707
B is +17,-161 from A
C is -91,+60 from D
E is at 10379,13888
G is +0,-0 from H
SHOVEL is between F and C
F is at 9960,13817
D is between E and B`;

export function solveLavaFlows(text, target = "SHOVEL") {
  const rules = new Map();
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const toks = line.split(/\s+/);
    if (toks.length < 4) continue;
    const name = toks[0];
    if (toks[1] === "is" && toks[2] === "at") {
      const [x, y] = toks[3].split(",").map(Number);
      rules.set(name, { op: "at", x, y });
    } else if (toks[1] === "is" && toks[2] === "between" && toks.length >= 6) {
      rules.set(name, { op: "mid", a: toks[3], b: toks[5] });
    } else if (toks[1] === "is" && toks[3] === "from" && toks.length >= 5) {
      const [dx, dy] = toks[2].split(",").map(Number);
      rules.set(name, { op: "off", dx, dy, src: toks[4] });
    }
  }
  const memo = new Map();
  const order = [];
  const stack = [target];
  const visiting = new Set();
  while (stack.length) {
    const cur = stack[stack.length - 1];
    if (memo.has(cur)) {
      stack.pop();
      continue;
    }
    const r = rules.get(cur);
    if (!r) throw new Error(`Unknown node: ${cur}`);
    if (r.op === "at") {
      memo.set(cur, [r.x, r.y]);
      order.push(cur);
      stack.pop();
    } else if (r.op === "off") {
      if (memo.has(r.src)) {
        const [sx, sy] = memo.get(r.src);
        memo.set(cur, [sx + r.dx, sy + r.dy]);
        order.push(cur);
        stack.pop();
      } else {
        if (visiting.has(r.src)) throw new Error(`Cycle at ${r.src}`);
        visiting.add(cur);
        stack.push(r.src);
      }
    } else {
      const hasA = memo.has(r.a), hasB = memo.has(r.b);
      if (hasA && hasB) {
        const [ax, ay] = memo.get(r.a);
        const [bx, by] = memo.get(r.b);
        memo.set(cur, [Math.trunc((ax + bx) / 2), Math.trunc((ay + by) / 2)]);
        order.push(cur);
        stack.pop();
      } else {
        visiting.add(cur);
        if (!hasA) stack.push(r.a);
        if (!hasB) stack.push(r.b);
      }
    }
  }
  return {
    target,
    coords: memo.get(target),
    resolvedCount: memo.size,
    totalRules: rules.size,
    prunedCount: rules.size - memo.size,
    order,
  };
}

export const GEEK_RADAR_1600 = Object.freeze([
  {
    tag: "Show HN 05:45Z · Rust",
    title: "danielyj147/imgpeek — Kitty 终端与 Claude Code 图像帧预览",
    body: "本机编译通过 13/13 单测 (0.32s)，`--prepare -H 20` 实测把 lab82_m1.png (1360×840) 转码缓存为 Kitty 终端 PNG JSON 仅 1.59s 编译即走。",
    url: "https://github.com/danielyj147/imgpeek",
  },
  {
    tag: "Gist 06:51Z · 向量检索",
    title: "Jack Morris — LLM 原生手写整套非神经向量检索库",
    body: "GPT-6.2 Astra 手写稀疏/SVD/稳定匹配算法无神经网络推理：ArguAna 76.38 (vs DPR 17.50 / CDE 54.90)、SciFact 75.61、NFCorpus 41.18。",
    url: "https://gist.github.com/jxmorris12/e46b73b75415f98a3e25c435a5d6f8d8",
  },
  {
    tag: "LessWrong · $715 实测",
    title: "Ruby — 花 $715 拿 1,226 篇 2020 前文本冲撞 Pangram 赏金",
    body: "598k 词高风险老文 + 99 篇诗歌/食谱/法律模板统统 0 误报；同时抽样发现 2026 年 LessWrong 新人投稿被标 AI 比例从 16% 飙至 74%（老用户 6%）。",
    url: "https://www.lesswrong.com/posts/JgPRrqnRHqENDmTCy/i-spent-usd715-trying-to-claim-the-pangram-bounty-using-the",
  },
  {
    tag: "Show HN 06:42Z · C UI",
    title: "impizulu/rayclay — 单头 312,999 行 (11 MB) 全平台原生 C 框架",
    body: "一个 `rayclay.h` 打通 Windows/macOS/Linux/iOS/Android/WASM，内置 Flexbox 布局、文本选区与网络栈，对标 Electron 100MB 膨胀。",
    url: "https://github.com/impizulu/rayclay",
  },
  {
    tag: "HN 21:36Z · 密码史",
    title: "RaemondBW/enigma & OpenBSD dbupdate(8) 周调度",
    body: "从电池和灯泡一路拆到三转子反光板；OpenBSD -current 同日把 `dbupdate(8)` 切为每周自动执行。",
    url: "https://raemond.com/enigma/",
  },
  {
    tag: "AoC 2026 Day 7",
    title: "Lava Flows — 火山坐标 DAG 与死枝剪枝",
    body: "官例 (10185, 13797) 仅访问 7/8 节点；15,000 节点含 5,000 死环诱饵压测自顶向下记忆化只探 22 节点、5.02 ms 瞬间出解。",
    url: "https://adventofcode.com/2026/day/7",
  },
]);
