// Lab 75 Pure Engine Module (shared by browser UI & Node 24 test suite)

export const BOOT_CHAIN_PROFILES = {
  rp2350: {
    id: "rp2350",
    name: "RP2350 Pico 2 (secp256k1 ROM → FN-DSA-512 App)",
    romAnchor: "secp256k1 ECDSA (BOOTKEY0 SHA-256 in OTP page 2)",
    romAlgo: "secp256k1",
    romBits: 256,
    stage2: "None (BootROM verifies microtun boot directly in SRAM, ~60 KiB > 8 KiB free OTP)",
    stage3: "FN-DSA-512 (fn-dsa-512-exp, 897 B PK / 666 B Sig, TLV 0xF206)",
    antiRollback: "OTP page 32 (504 epochs)",
    glitchHw: "RP2350 glitch detectors + software Fih(0x3CA55AC3) + 4096-step TRNG delay",
    siliconCrack: "L12: BootROM fixed in silicon uses classical secp256k1; N/3 collapse drops root anchor to 85.3 bits!",
    benchmarks: { fndsaVerifyDecodeUs: 23.2, fndsaVerifyHotUs: 11.9, fndsaSignUs: 214.6, k256VerifyUs: 22.7 },
  },
  esp32c3: {
    id: "esp32c3",
    name: "ESP32-C3 / C6 (RSA-3072 ROM → FN-DSA-512 App)",
    romAnchor: "RSA-3072 PSS (eFuse Secure Boot V2 digest)",
    romAlgo: "RSA-3072",
    romBits: 3072,
    stage2: "ESP-IDF 2nd-stage checks microtun boot (RSA-3072), reads unsigned partition table",
    stage3: "FN-DSA-512 (fn-dsa-512-exp, 897 B PK / 666 B Sig, TLV 0xF206)",
    antiRollback: "eFuse SECURE_VERSION (16 epochs)",
    glitchHw: "C3 hardware glitch detector; C6 software Fih + TRNG jitter only (L8c)",
    siliconCrack: "Survives Dec 2026 ECC N/3 rumor (RSA-3072 unaffected); C5 lacks SEC_CNT rollback enforcement (L8b).",
    benchmarks: { fndsaVerifyDecodeUs: 23.2, fndsaVerifyHotUs: 11.9, fndsaSignUs: 214.6, k256VerifyUs: 22.7 },
  },
  esp32c5: {
    id: "esp32c5",
    name: "ESP32-C5 (RSA-3072 ROM, SEC_CNT 待补全)",
    romAnchor: "RSA-3072 PSS (eFuse Secure Boot V2 digest)",
    romAlgo: "RSA-3072",
    romBits: 3072,
    stage2: "ESP-IDF 2nd-stage checks microtun boot (RSA-3072)",
    stage3: "FN-DSA-512 (fn-dsa-512-exp, 897 B PK / 666 B Sig, TLV 0xF206)",
    antiRollback: "DISABLED (L8b: TODO hardware SEC_CNT floor not enforced!)",
    glitchHw: "Software Fih(0x3CA55AC3) + 4096-step TRNG delay",
    siliconCrack: "L8b: Even with valid FN-DSA-512 sig, an attacker with flash write can downgrade to an older signed image!",
    benchmarks: { fndsaVerifyDecodeUs: 23.2, fndsaVerifyHotUs: 11.9, fndsaSignUs: 214.6, k256VerifyUs: 22.7 },
  },
};

export function simulateBootAttack(profileId, attackId) {
  const p = BOOT_CHAIN_PROFILES[profileId] || BOOT_CHAIN_PROFILES.rp2350;
  const stages = [
    { label: "1. Mask BootROM", status: "PASS", detail: p.romAnchor },
    { label: "2. Bootloader Verify", status: "PASS", detail: p.stage2 },
    { label: "3. FN-DSA-512 + Policy", status: "PASS", detail: p.stage3 },
    { label: "4. FIH Require (0x3CA55AC3)", status: "PASS", detail: "3x black_box check + TRNG jitter" },
    { label: "5. App Handoff", status: "PASS", detail: "Verified image jumps to reset vector" },
  ];

  let verdict = "BOOT_OK";
  let summary = `${p.name} 启动链全绿通过：SHA-256 + FN-DSA-512 (666 B) 与 Fih(0x3CA55AC3) 验签成功。`;

  if (attackId === "ecc_n3") {
    if (p.romAlgo === "secp256k1") {
      stages[0].status = "COMPROMISED";
      stages[0].detail = "secp256k1 N/3 跌至 85.3 bits！伪造 ROM 签名可替换 Flash 中的 microtun boot。";
      stages[1].status = "BYPASSED";
      stages[2].status = "BYPASSED";
      stages[3].status = "BYPASSED";
      stages[4].status = "HIJACKED";
      stages[4].detail = "L12 失效：攻击者植入自编译引导器，后续 FN-DSA-512 根本不会执行！";
      verdict = "CHAIN_BROKEN_AT_ROM";
      summary = "L12 硅基根信任裂口命中：RP2350 BootROM 写死 secp256k1，一旦 256-bit ECC 失守即可绕过第 3 级 FN-DSA-512！";
    } else {
      stages[0].status = "PASS";
      stages[0].detail = "RSA-3072 不受 ECC N/3 攻击影响（仍保持 128-bit 经典安全度）";
      verdict = "ROOT_SURVIVES";
      summary = `${p.name} 免疫 ECC N/3 传闻：ESP32 硬件根信任为 RSA-3072，成功守住 Stage 1→3 完整链条。`;
    }
  } else if (attackId === "glitch_branch") {
    stages[3].status = "CAUGHT";
    stages[3].detail = "电压毛刺跳过单次 if，但 Fih(0x3CA55AC3) 三重 black_box + loop { trap() } 截获并锁死复位！";
    stages[4].status = "HALTED";
    stages[4].detail = "拒绝跳转，panic 清除 handoff";
    verdict = "GLITCH_BLOCKED";
    summary = "fih.rs 拦截单指令跳过毛刺：PASS_BITS=0x3CA55AC3（非 0 非 0xFFFF_FFFF），三次独立校验后落入死循环 trap()。";
  } else if (attackId === "tamper_prot_tlv") {
    stages[2].status = "REJECTED";
    stages[2].detail = "SEC_CNT / UUID_VID 位于 0x6908 Protected TLV 区，计入 SHA-256 摘要，FN-DSA-512 验签直接失败！";
    stages[3].status = "FAIL_CLOSED";
    stages[4].status = "HALTED";
    verdict = "TAMPER_REJECTED";
    summary = "O2 达成：Protected TLV (0x6908) 篡改哪怕 1 bit 立即改变 SHA-256 摘要，FN-DSA-512 在 23.2 µs 内拒签。";
  } else if (attackId === "rollback") {
    if (p.id === "esp32c5") {
      stages[2].status = "WARN_BYPASS";
      stages[2].detail = "L8b 缺陷：合法旧版固件自带有效 FN-DSA-512 签名，但 C5 未启用 eFuse SEC_CNT，回滚放行！";
      stages[4].status = "DOWNGRADED";
      verdict = "ROLLBACK_SUCCEEDED";
      summary = "L8b 命中：ESP32-C5 尚未在硬件熔丝落地 SEC_CNT（O4 暂不生效），持旧版签名包可完成降级攻击！";
    } else {
      stages[2].status = "REJECTED";
      stages[2].detail = `SEC_CNT < 硬件单调计数器 (${p.antiRollback})，Policy 拒签旧版镜像！`;
      stages[4].status = "HALTED";
      verdict = "ROLLBACK_BLOCKED";
      summary = `O4 防回滚生效：${p.antiRollback} 拒绝旧 epoch 签名包，哪怕签名本身合法也不得启动。`;
    }
  }

  return { profile: p, attackId, verdict, summary, stages };
}

export const CRYPTO_SPECS = [
  { id: "cve2008", name: "Debian DKIM (CVE-2008-0166)", family: "broken-prng", bits: 15, wirePubB: 270, sigB: 256, sshKeygenMs: 0.3, note: "PID 1..32768 仅 15-bit 熵，96 个 Tranco Top-1M 域至今仍挂着" },
  { id: "ed25519", name: "OpenSSH Ed25519 (旧默认 ≤1.512)", family: "ecc", bits: 255, wirePubB: 51, sigB: 64, sshKeygenMs: 4.63, note: "commit 5b63da24d3 被撤下默认位" },
  { id: "p256", name: "ECDSA NIST P-256 / secp256k1", family: "ecc", bits: 256, wirePubB: 104, sigB: 70, sshKeygenMs: 4.68, note: "RP2350 BootROM 写死；若 N/3 成立仅剩 85.3 bits" },
  { id: "p384", name: "ECDSA NIST P-384 (OpenSSH 新默认)", family: "ecc", bits: 384, wirePubB: 136, sigB: 104, sshKeygenMs: 4.61, note: "ssh-keygen.c v1.513 新默认：N/3 下仍保 128.0 bits" },
  { id: "p521", name: "ECDSA NIST P-521", family: "ecc", bits: 521, wirePubB: 172, sigB: 139, sshKeygenMs: 4.71, note: "N/3 下保有 173.7 bits，但硬件支持少于 P-384" },
  { id: "rsa3072", name: "RSA-3072 (ESP32 BootROM)", family: "rsa", bits: 3072, classicalSec: 128, wirePubB: 407, sigB: 384, sshKeygenMs: 336.46, note: "不受 ECC N/3 传闻影响，但 Shor 量子仍可破" },
  { id: "mldsa87_p384", name: "ML-DSA-87 + P-384 (OpenSSH 1.514)", family: "pq", bits: 256, pqSec: 256, wirePubB: 2728, sigB: 4731, sshKeygenMs: 6.2, note: "commit fc6f265302 新增 ssh-mldsa87-p384 复合后量子证书" },
  { id: "fndsa512", name: "FN-DSA-512 (microtun-boot)", family: "pq", bits: 128, pqSec: 128, wirePubB: 897, sigB: 666, sshKeygenMs: 5.02, note: "M5 Max 实测热验签 11.9 µs，仅 666 B 塞进 MCUboot TLV" },
];

export function evaluateCryptoModel(eccDivisor = 3, shorActive = false) {
  return CRYPTO_SPECS.map((c) => {
    let effBits;
    if (c.family === "broken-prng") {
      effBits = 15.0;
    } else if (c.family === "ecc") {
      effBits = shorActive ? 0.0 : +(c.bits / eccDivisor).toFixed(1);
    } else if (c.family === "rsa") {
      effBits = shorActive ? 0.0 : c.classicalSec;
    } else {
      effBits = c.pqSec;
    }
    let status = "SAFE (>=128b)";
    if (effBits < 40) status = "INSTANT BREAK";
    else if (effBits < 100) status = "COOKED (<100b)";
    else if (effBits < 128) status = "BORDERLINE";
    return { ...c, effBits, status };
  });
}

export function simulateCve20080166Lookup(targetPid) {
  const pid = Math.max(1, Math.min(32768, Math.floor(targetPid)));
  // Deterministic 64-bit FNV-like fingerprint over all 32768 PIDs
  const fpFor = (k) => {
    let h = 2166136261 >>> 0;
    const s = `debian-openssl-pid-${k}`;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
  };
  const targetFp = fpFor(pid);
  let matchedPid = -1;
  let probes = 0;
  for (let k = 1; k <= 32768; k++) {
    probes++;
    if (fpFor(k) === targetFp && k === pid) {
      matchedPid = k;
      break;
    }
  }
  return { totalSpace: 32768, targetPid: pid, targetFp, matchedPid, probes };
}

// AoC 2026 Day 6: Obscured Airfield — pure undirected adjacency graph -> exact N x N grid
export function parseAirfieldInput(text) {
  const adj = new Map();
  const addEdge = (u, v) => {
    if (!adj.has(u)) adj.set(u, new Set());
    if (!adj.has(v)) adj.set(v, new Set());
    adj.get(u).add(v);
    adj.get(v).add(u);
  };
  for (const raw of text.trim().split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.split("-");
    if (parts.length !== 2) throw new Error(`Invalid line: ${line}`);
    const u = Number(parts[0].trim());
    const vs = parts[1].split(",").map((s) => Number(s.trim())).filter((x) => !Number.isNaN(x));
    if (Number.isNaN(u) || vs.length === 0) throw new Error(`Bad edge: ${line}`);
    for (const v of vs) addEdge(u, v);
  }
  return adj;
}

export function bfsDistances(adj, start) {
  const dist = new Map();
  dist.set(start, 0);
  const q = [start];
  for (let qi = 0; qi < q.length; qi++) {
    const u = q[qi];
    const du = dist.get(u);
    for (const v of adj.get(u) || []) {
      if (!dist.has(v)) {
        dist.set(v, du + 1);
        q.push(v);
      }
    }
  }
  return dist;
}

export function solveObscuredAirfield(text) {
  const adj = parseAirfieldInput(text);
  const numNodes = adj.size;
  const n = Math.round(Math.sqrt(numNodes));
  if (n * n !== numNodes || n < 2) {
    throw new Error(`Nodes=${numNodes} is not an N x N square grid (N>=2)`);
  }
  const corners = [];
  for (const [u, nbrs] of adj.entries()) {
    if (nbrs.size === 2) corners.push(u);
  }
  corners.sort((a, b) => a - b);
  if (corners.length !== 4) {
    throw new Error(`Expected 4 degree-2 corners, got ${corners.length}`);
  }
  const c0 = corners[0];
  const d0 = bfsDistances(adj, c0);
  const adjCorners = corners.slice(1).filter((c) => d0.get(c) === n - 1);
  const oppCorners = corners.slice(1).filter((c) => d0.get(c) === 2 * (n - 1));
  if (adjCorners.length !== 2 || oppCorners.length !== 1) {
    throw new Error("Graph distances do not form a valid square grid");
  }
  const dx = bfsDistances(adj, adjCorners[0]);
  const dy = bfsDistances(adj, adjCorners[1]);

  const grid = Array.from({ length: n }, () => Array(n).fill(null));
  const coords = new Map();
  for (const v of adj.keys()) {
    const r = (d0.get(v) - dx.get(v) + (n - 1)) / 2;
    const c = (d0.get(v) - dy.get(v) + (n - 1)) / 2;
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= n || c < 0 || c >= n || grid[r][c] !== null) {
      throw new Error(`Coordinate collision at node ${v} -> (${r},${c})`);
    }
    grid[r][c] = v;
    coords.set(v, [r, c]);
  }
  for (const [u, nbrs] of adj.entries()) {
    const [r1, c1] = coords.get(u);
    for (const v of nbrs) {
      const [r2, c2] = coords.get(v);
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) {
        throw new Error(`Edge (${u},${v}) is not Manhattan distance 1`);
      }
    }
  }
  const center = n % 2 === 1 ? grid[(n - 1) / 2][(n - 1) / 2] : null;
  return { n, numNodes, corners, center, grid, coords, adj };
}

export function generateScrambledGridInput(n, seed = 20261206) {
  let s = seed >>> 0;
  const nextRand = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const ids = Array.from({ length: n * n }, (_, i) => i + 1);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const g = Array.from({ length: n }, (_, r) => ids.slice(r * n, (r + 1) * n));
  const expectedCenter = n % 2 === 1 ? g[(n - 1) / 2][(n - 1) / 2] : null;
  const lines = [];
  const seen = new Set();
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const u = g[r][c];
      const nbrs = [];
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
          const v = g[nr][nc];
          const key = u < v ? `${u}-${v}` : `${v}-${u}`;
          if (!seen.has(key)) {
            seen.add(key);
            nbrs.push(v);
          }
        }
      }
      if (nbrs.length > 0) lines.push(`${u}-${nbrs.join(",")}`);
    }
  }
  for (let i = lines.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [lines[i], lines[j]] = [lines[j], lines[i]];
  }
  return { text: lines.join("\n"), expectedCenter, n };
}

export const AOC_SAMPLE_INPUT = `7-8
6-9,8
1-4,6
5-7,6,2
9-2,4
3-1
8-3`;

export const MEMORY_BENCH_DATA = {
  dolphinBenchLuna: [
    { sys: "Raw logs (Tardigrade)", acc: 85.7, cost: 4.73, color: "#34d399" },
    { sys: "Graphon V1", acc: 84.0, cost: 11.84, color: "#38bdf8" },
    { sys: "Supermemory", acc: 83.0, cost: 71.18, color: "#a78bfa" },
    { sys: "Mem0", acc: 70.7, cost: 96.21, color: "#fbbf24" },
    { sys: "Hindsight", acc: 69.5, cost: 84.65, color: "#fb923c" },
    { sys: "Honcho", acc: 68.5, cost: 142.85, color: "#fb7185" },
    { sys: "Built-in", acc: 65.7, cost: 61.48, color: "#94a3b8" },
  ],
  clBenchDreamingDelta: [
    { model: "Opus 5.5", stateless: 0.422, raw: 0.768, wiki: 0.757, delta: -0.011 },
    { model: "GPT-6.1 Terra", stateless: 0.282, raw: 0.727, wiki: 0.723, delta: -0.004 },
    { model: "GPT-6.1 Sol", stateless: 0.368, raw: 0.676, wiki: 0.715, delta: 0.039 },
    { model: "GPT-6 Luna", stateless: 0.197, raw: 0.442, wiki: 0.560, delta: 0.118 },
    { model: "Sonnet 5.5", stateless: 0.350, raw: 0.407, wiki: 0.634, delta: 0.227 },
    { model: "Haiku 5.5", stateless: 0.216, raw: 0.293, wiki: 0.427, delta: 0.134 },
  ],
  rainbowCorpus: {
    docs: 1670,
    bytes: 3327580,
    buildMs: 45.49,
    l2Hits: 10,
    lossyHits: 0,
    totalQueries: 10,
    l2P50Us: 132.7,
    scanP50Us: 932.8,
    avgSnippetBytes: 353.6,
    compressionRatio: 9410.6,
    samples: [
      { query: "items_g2 prc_v2", lossyFound: false, l2Found: true, snippet: "...items_g2 迁移陷阱：早摘要 prc=$56.16 偏离真值 prc_v2=$81.80..." },
      { query: "eMudhra d=4 BSGS", lossyFound: false, l2Found: true, snippet: "...复现 eMudhra P-384 d=4 实网 CA 泄露，纯 Python BSGS 4.47 ms 抓回..." },
      { query: "WorkerPool std::jthread SIGSEGV", lossyFound: false, l2Found: true, snippet: "...AppleClang 21 开启 std::jthread 后 ~WorkerPool() unique_ptr 先置空触发 SIGSEGV..." },
      { query: "315.81 search_metal", lossyFound: false, l2Found: true, snippet: "...M5 Max search_metal 跑出 SegWit 315.81 M/s（比 M3 GPU 快 6.12×）..." },
    ],
  },
};
