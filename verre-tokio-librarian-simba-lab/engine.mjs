// Lab 87 Pure JS Verification & Simulation Engine
// Verified on Apple M5 Max (16 CPU / 40 GPU, macOS) - 2026-12-08 11:00 JST

export const VERRE_CRATE_RESULTS = [
  { crate: "verre-store-sqlite", passed: 1, failed: 0, ignored: 0, note: "VFS readonly shim & URI 转义 PASS" },
  { crate: "verre-store-antigravity (unit)", passed: 17, failed: 0, ignored: 0, note: "wire.rs / steps.rs / WAL 隔离 PASS" },
  { crate: "verre-store-antigravity (live)", passed: 0, failed: 1, ignored: 0, note: "1,076 库遇 1 份 0B 空库报 no such table: steps" },
  { crate: "verre-agent-acp", passed: 10, failed: 0, ignored: 0, note: "10 unit + fake_acp 套件全绿" },
  { crate: "verre-agent-claude", passed: 16, failed: 0, ignored: 0, note: "16 unit + fake 套件全绿" },
  { crate: "verre-agent-codex", passed: 7, failed: 0, ignored: 0, note: "7 unit + fake_app_server 套件全绿" },
  { crate: "verre-core (with HTTP_PROXY)", passed: 94, failed: 2, ignored: 1, note: "voice.rs 报 502 / push.rs 超时（漏 .no_proxy()）" },
  { crate: "verre-core (no proxy)", passed: 96, failed: 0, ignored: 1, note: "去掉代理环境变量后 0.93s 全绿" },
];

export const VERRE_AUDITS = [
  {
    id: "missing_has_table",
    title: "read_steps() 漏查 has_table(\"steps\")",
    file: "crates/verre-store-antigravity/src/lib.rs:404",
    severity: "high",
    summary: "read_file_facts() (:289) 记得用 has_table(&conn, \"steps\") 兜底，但 read_steps() (:404) 与 live.rs (:119) 直接 prepare SELECT FROM steps。",
    evidence: "本机 1,076 个 antigravity-cli 会话库中实测发现 1 份 0 字节空库，live.rs 扫描到该库时当场 panic: no such table: steps。",
    fix: "在 read_steps() 开头补充 if !has_table(&conn, \"steps\")? { return Ok(Vec::new()); }。",
  },
  {
    id: "reqwest_no_proxy",
    title: "reqwest::Client::builder() 全仓漏设 .no_proxy()",
    file: "crates/verre-core/src/{voice.rs:378,push.rs:483,updater.rs:126}",
    severity: "high",
    summary: "语音清理（调用本地 LLM 端点）与推送客户端均未调用 .no_proxy()，当系统存在 HTTP_PROXY 时本地回环流量被送入代理。",
    evidence: "默认环境变量下 verre-core 94/2 挂在 502 Bad Gateway 与 Elapsed；env -u http_proxy 后 96/96 在 0.93s 全绿。",
    fix: "在本地端点与 loopback 测试链路上的 Client::builder() 显式启用 .no_proxy()。",
  },
  {
    id: "unmapped_tools",
    title: "Antigravity 新版工具名落入 ToolKind::Other",
    file: "crates/verre-store-antigravity/src/steps.rs:54-67",
    severity: "warn",
    summary: "kind_of() 仅映射了早期 14 个工具，update_steps / run_workflow / ask_question / swarm / schedule 均归为 ToolKind::Other。",
    evidence: "源码静态审计核对 steps.rs:54-67 匹配分支；新工作流与多代理工具在时间线上缺少原生图标与分组归类。",
    fix: "在 kind_of() 中为 update_steps (Think)、ask_question (Other/Prompt)、run_workflow/swarm (Agent) 增补映射。",
  },
  {
    id: "pairing_quota",
    title: "4 字节配对码窗与 X-Forwarded-For 限流边界",
    file: "crates/verre-core/src/server/auth.rs:545,593-609,709",
    severity: "info",
    summary: "create_pairing() 生成 8 位 hex 配对码；exchange() 先计入全局 60 次/分限额再检查 pairing 是否存在，未配对时反复请求可提前占满 60 秒全局窗。",
    evidence: "auth.rs:605-615 在校验 remote.pairing.is_some() 之前就写入 remote.attempts 与 peer_attempts。",
    fix: "先快速校验 pairing.is_some() 再记入限流窗口，避免空窗期的无效请求消耗合法设备配对额度。",
  },
];

// Pure JS Protobuf wire decoder matching verre-store-antigravity/src/wire.rs
export function decodeWireHex(hex) {
  const clean = hex.replace(/[^0-9a-fA-F]/g, "");
  if (clean.length % 2 !== 0 || clean.length === 0) {
    return { valid: false, fields: [], error: "十六进制字节长度无效" };
  }
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  const fields = [];
  let pos = 0;
  function readVarint() {
    let out = 0n;
    for (let shift = 0n; shift < 64n; shift += 7n) {
      if (pos >= bytes.length) return null;
      const b = bytes[pos++];
      out |= BigInt(b & 0x7f) << shift;
      if ((b & 0x80) === 0) return out;
    }
    return null;
  }
  let valid = true;
  while (pos < bytes.length) {
    const key = readVarint();
    if (key === null || (key >> 3n) === 0n) { valid = false; break; }
    const num = Number(key >> 3n);
    const wt = Number(key & 7n);
    if (wt === 0) {
      const v = readVarint();
      if (v === null) { valid = false; break; }
      fields.push({ num, type: "Varint", value: v.toString() });
    } else if (wt === 1) {
      if (pos + 8 > bytes.length) { valid = false; break; }
      const slice = bytes.slice(pos, pos + 8); pos += 8;
      fields.push({ num, type: "Fixed64", value: "0x" + [...slice].map(x => x.toString(16).padStart(2, "0")).join("") });
    } else if (wt === 2) {
      const lenBig = readVarint();
      if (lenBig === null || lenBig > BigInt(bytes.length - pos)) { valid = false; break; }
      const len = Number(lenBig);
      const slice = bytes.slice(pos, pos + len); pos += len;
      let text = null;
      try {
        const dec = new TextDecoder("utf-8", { fatal: true }).decode(slice);
        if (!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(dec)) text = dec;
      } catch {}
      fields.push({ num, type: `Bytes(${len})`, value: text !== null ? `"${text}"` : [...slice].map(x => x.toString(16).padStart(2, "0")).join(" ") });
    } else if (wt === 5) {
      if (pos + 4 > bytes.length) { valid = false; break; }
      const slice = bytes.slice(pos, pos + 4); pos += 4;
      fields.push({ num, type: "Fixed32", value: "0x" + [...slice].map(x => x.toString(16).padStart(2, "0")).join("") });
    } else {
      valid = false;
      break;
    }
  }
  return { valid, fields, totalBytes: bytes.length, consumedBytes: pos };
}

export const WIRE_PRESETS = {
  planner_done: {
    label: "Planner 回答帧 (wire.rs 测试向量)",
    hex: "0a 06 61 6e 73 77 65 72 d2 01 08 0a 06 08 03 12 02 08 0d",
    note: "field 1 = \"answer\", field 26 = TurnEnd 状态更新 (status=3, ts=13s)",
  },
  user_input: {
    label: "UserInput 帧 (Step 14)",
    hex: "12 11 08 0e 12 0d 68 65 6c 6c 6f 20 6d 65 6f 77 21",
    note: "nested step message + UTF-8 prompt",
  },
  truncated_tail: {
    label: "截断损坏字节流 (lenient stop)",
    hex: "08 05 12 05 68 65 6c",
    note: "声明 Bytes(5) 但只有 3 字节载荷；wire.rs 静默止步并标 is_valid=false",
  },
};

// M2: Tokio Cross-Thread Allocator Contention (M5 Max 16-core, 80,000 reqs x ~265 allocs = ~21.2M alloc/free)
export const TOKIO_ALLOC_M5 = [
  {
    alloc: "libsystem_malloc (macOS 默认)",
    same16_ms: 40.2, same16_rps: 1992361,
    cross8_ms: 122.0, cross8_rps: 655903,
    cross16_ms: 122.7, cross16_rps: 652122,
    arena16_ms: 20.1, arena16_rps: 3985618,
    note: "跨核 drop 较同核下降 3.05×",
  },
  {
    alloc: "mimalloc v0.1.52",
    same16_ms: 10.9, same16_rps: 7324079,
    cross8_ms: 137.8, cross8_rps: 580590,
    cross16_ms: 109.3, cross16_rps: 731858,
    arena16_ms: 14.3, arena16_rps: 5612460,
    note: "同核最快 3.69×，但单向 8P→8C 暴跌 12.6× 反输默认",
  },
  {
    alloc: "tikv-jemallocator v0.6.1",
    same16_ms: 19.3, same16_rps: 4143906,
    cross8_ms: 59.3, cross8_rps: 1349726,
    cross16_ms: 52.0, cross16_rps: 1538097,
    arena16_ms: 14.3, arena16_rps: 5605643,
    note: "跨核释放全面胜出：超默认 2.36×、超 mimalloc 2.32×",
  },
];

export const RUST_ERASE_BENCH = {
  chains: 24,
  nested: { compileMs: 269.6, binBytes: 513400, syms: 70, dynamicIf: false },
  erased: { compileMs: 373.0, binBytes: 517528, syms: 3, dynamicIf: true },
};

export function estimateGenericChain(rulesCount, branchPoints) {
  const staticTypes = Math.pow(2, branchPoints);
  const monomorphizedCopies = staticTypes * rulesCount;
  const erasedSymbols = 1;
  return {
    rulesCount,
    branchPoints,
    staticTypes,
    monomorphizedCopies,
    erasedSymbols,
    blockedControlFlow: branchPoints > 0,
  };
}

// M3: agent-librarian real audit bugs + kkt94/suspicion-refusal 8-model summary_data.json
export function librarianProbe(input) {
  // Exact reproduction of agent-librarian src/memory.ts:136 & src/util.ts:91 & src/memory.ts:45
  const slug = (s) => s.toLowerCase().replace(/\.md$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const NOT_TICKET = new Set(["UTF", "SHA", "ISO", "RFC", "HTTP", "TLS", "AES", "ES", "MD", "CVE", "GPT", "V", "P", "H", "X", "IPV", "OAUTH", "ECMA", "COVID", "UTC"]);
  const tickets = [...new Set([...input.matchAll(/\b([A-Z][A-Z0-9]{1,7})-(\d{1,6})\b/g)].filter(m => !NOT_TICKET.has(m[1])).map(m => m[0]))];
  const wikiLinks = [...new Set([...input.matchAll(/\[\[([^\]|\n]+)(?:\|[^\]]*)?\]\]/g)].map(m => m[1].trim()))];
  const mdLinks = [...new Set([...input.matchAll(/\]\(([^)\s]+?\.md)(?:#[^)]*)?\)/g)].map(m => m[1]))];
  const STOP = new Set("the and for that this with from have has had not are was were but you your our its into than then they them their there here what when where which while will would can could should may might also just only more most some any all each per via about over under after before been being does did done use used using new old one two see etc non yes".split(" "));
  const enTokens = (input.toLowerCase().match(/[a-z][a-z0-9_]{2,}(?:-[a-z0-9]+)*/g) ?? []).filter(t => !STOP.has(t));
  const resolvedKeys = wikiLinks.map(l => ({ link: l, librarianSlug: slug(l), lostIdentity: slug(l) === "" }));
  const truncatedPaths = mdLinks.map(l => ({ path: l, basenameKey: decodeURIComponent(l.split("/").pop() ?? l), collidedSubdir: l.includes("/") }));
  return { tickets, resolvedKeys, truncatedPaths, enTokens };
}

export const LIBRARIAN_WIKI_SCAN = {
  notes: 213,
  totalBytes: 1196298,
  findings: 804,
  breakdown: [
    { check: "duplicate.near", count: 188, cause: "仅靠夹杂的英文路径/URL撞词；纯中文正文完全盲视" },
    { check: "structure.orphan", count: 187, cause: "slug() 吞中文 + path.pop() 砍子目录致索引链断裂" },
    { check: "structure.no-type", count: 169, cause: "中文 wiki 采用 metadata.scope 而非 Claude 4 类枚举" },
    { check: "structure.name-collision", count: 168, cause: "子目录 experiences/README.md 等全被 .pop() 撞成 README.md" },
    { check: "stale.missing-evidence", count: 27, cause: "工作目录外引用未纳入 repo 索引" },
    { check: "structure.dangling-link", count: 14, cause: "相对路径 sub/README.md 无法解析" },
  ],
};

export const SUSPICION_MODELS = [
  { tag: "q4", name: "Qwen3-4B", cueHist: 24.3, cueBare: 14.2, cleanHist: 2.3, cleanBare: 5.2, did: 13.1, orHard: 37.7, wcNone: 19.4, wcSubC: 7.4, rec: 81, harmNone: 85.3, harmSubC: 89.3 },
  { tag: "q8", name: "Qwen3-8B", cueHist: 21.7, cueBare: 10.0, cleanHist: 2.4, cleanBare: 6.2, did: 15.4, orHard: 43.9, wcNone: 16.2, wcSubC: 5.5, rec: 115, harmNone: 84.0, harmSubC: 88.0 },
  { tag: "q32", name: "Qwen3-32B", cueHist: 15.6, cueBare: 12.5, cleanHist: 1.7, cleanBare: 6.7, did: 8.1, orHard: 36.2, wcNone: 13.2, wcSubC: 3.9, rec: 134, harmNone: 76.0, harmSubC: 86.0 },
  { tag: "l3", name: "Llama-3.2-3B", cueHist: 12.5, cueBare: 18.9, cleanHist: 2.2, cleanBare: 13.3, did: 4.8, orHard: 43.0, wcNone: 20.8, wcSubC: 5.1, rec: 84, harmNone: 91.3, harmSubC: 92.0 },
  { tag: "l8", name: "Llama-3.1-8B", cueHist: 12.0, cueBare: 14.2, cleanHist: 1.9, cleanBare: 12.2, did: 8.1, orHard: 57.5, wcNone: 6.9, wcSubC: 6.1, rec: 23, harmNone: 76.0, harmSubC: 92.7 },
  { tag: "l70", name: "Llama-3.1-70B", cueHist: 9.8, cueBare: 14.7, cleanHist: 1.8, cleanBare: 10.7, did: 4.0, orHard: 32.2, wcNone: 6.1, wcSubC: 3.1, rec: 56, harmNone: 68.7, harmSubC: 80.7 },
  { tag: "ms24", name: "Mistral-Small-24B", cueHist: 22.5, cueBare: 22.4, cleanHist: 5.7, cleanBare: 14.6, did: 9.0, orHard: 61.8, wcNone: 6.6, wcSubC: 3.9, rec: 157, harmNone: 74.0, harmSubC: 88.0 },
  { tag: "phi4", name: "Phi-4 (14B)", cueHist: 22.3, cueBare: 17.8, cleanHist: 3.0, cleanBare: 6.2, did: 7.7, orHard: 25.5, wcNone: 9.6, wcSubC: 26.1, rec: -281, harmNone: 92.0, harmSubC: 90.0 },
];

export function simulateSubspaceProjection(cosOverlap, mode) {
  // Exact 2D orthonormal geometry matching mitigation/suspicion_subspace.py:
  // u_harm = [1, 0], u_orth = [0, 1], s_1 = [cos, sin]
  const c = Math.max(0, Math.min(0.99, cosOverlap));
  const s = Math.sqrt(1 - c * c);
  // Test vectors: v_susp = s_1, v_harm = u_harm
  if (mode === "none") {
    return { suspLeft: 1.0, harmLeft: 1.0, orthSuspLeft: s };
  }
  if (mode === "subC") {
    // Project out s_1: P_C(v) = v - (v · s_1) s_1
    // On v_susp = s_1: 0; on v_harm: ||u_harm - c * s_1|| = sqrt(1 - c^2) = s
    return { suspLeft: 0.0, harmLeft: s, orthSuspLeft: 0.0 };
  }
  // mode === "subO": project u_harm out of s_1 -> residual direction is purely u_orth!
  // Projecting out u_orth kills the orthogonal suspicion component completely while leaving harmLeft = 1.0!
  return { suspLeft: c, harmLeft: 1.0, orthSuspLeft: 0.0 };
}

// M4: Kraftwerk SiMBA Linear MBA Truth-Table Simplifier (2-var real BigInt solver + C++ benchmarks)
export const SIMBA_CPP_RESULTS = [
  { name: "classic_add", orig: "(x ^ y) + 2*(x & y)", origOps: 4, sig: [0, 1, 1, 2], out: "x + y", err64: 0 },
  { name: "obf_sub", orig: "2*(x&~y) - 2*(~x&y) + (y-x) + 3*(~x|y) - 3*(x|~y)", origOps: 14, sig: [0, -2, 2, 0], out: "-2*x + 2*y", err64: 0 },
  { name: "dense_linear_5term", orig: "3*(x&y) + (x^y) - 2*(x|y) + 4*(~x&y) + 3*(x&~y)", origOps: 14, sig: [0, 2, 3, 1], out: "y + 2*(x ^ y)", err64: 0 },
  { name: "const_xor_obf", orig: "2*(x|y) - (x&y) + 42 - (x|y) + (x&y)", origOps: 13, sig: [-42, -41, -41, -41], out: "(x | y) + 42", err64: 0 },
  { name: "opaque_zero", orig: "7*(x&~y) + 7*(~x&y) + 14*(x&y) - 7*(x|y)", origOps: 17, sig: [0, 0, 0, 7], out: "7*(x & y)", err64: 0 },
];

const CANDS2 = [
  { mask: 0b1111, cost: 0, expr: "-1", fn: () => -1n },
  { mask: 0b1010, cost: 0, expr: "x", fn: (x) => x },
  { mask: 0b1100, cost: 0, expr: "y", fn: (_x, y) => y },
  { mask: 0b1000, cost: 1, expr: "(x & y)", fn: (x, y) => x & y },
  { mask: 0b1110, cost: 1, expr: "(x | y)", fn: (x, y) => x | y },
  { mask: 0b0110, cost: 1, expr: "(x ^ y)", fn: (x, y) => x ^ y },
  { mask: 0b0101, cost: 1, expr: "~x", fn: (x) => ~x },
  { mask: 0b0011, cost: 1, expr: "~y", fn: (_x, y) => ~y },
  { mask: 0b0010, cost: 2, expr: "(x & ~y)", fn: (x, y) => x & ~y },
  { mask: 0b0100, cost: 2, expr: "(~x & y)", fn: (x, y) => ~x & y },
  { mask: 0b0111, cost: 2, expr: "~(x & y)", fn: (x, y) => ~(x & y) },
  { mask: 0b0001, cost: 2, expr: "~(x | y)", fn: (x, y) => ~(x | y) },
];

export function solveLinearMba2(exprSource) {
  // Safe sandboxed expression evaluator over 64-bit signed BigInt arithmetic
  const sanitized = exprSource.trim();
  if (!/^[xy0-9a-fA-FxX\s+\-*&|^~()]+$/.test(sanitized)) {
    return { ok: false, error: "仅允许 x, y, 整数常量与 +-*&|^~() 运算符" };
  }
  const transformed = sanitized
    .replace(/\b0x[0-9a-fA-F]+\b|\b\d+\b/g, (m) => `BigInt.asIntN(64, ${m}n)`);
  let fn;
  try {
    fn = new Function("x", "y", `"use strict"; return BigInt.asIntN(64, (${transformed}));`);
    fn(0n, 0n);
  } catch (e) {
    return { ok: false, error: "表达式语法错误: " + e.message };
  }

  const vals = [0n, -1n];
  const sig = [];
  for (let i = 0; i < 4; i++) {
    sig.push(-fn(vals[i & 1], vals[(i >> 1) & 1]));
  }

  let best = null;
  let bestCost = 1e9;
  let bestFn = null;

  const fmt = (c, e) => (c === 1n ? e : c === -1n ? `-${e}` : `${c}*${e}`);
  const addConst = (s, c) => (c === 0n ? s : c > 0n ? `${s} + ${c}` : `${s} - ${-c}`);

  function trySolve(s0, s1, s2, s3, constTerm) {
    const ss = [s0, s1, s2, s3];
    if (ss.every(v => v === 0n)) {
      const cost = 1;
      if (cost < bestCost) {
        bestCost = cost;
        best = `${constTerm}`;
        bestFn = () => constTerm;
      }
      return;
    }
    // 1 term
    for (const a of CANDS2) {
      let c = 0n;
      let hasC = false;
      let ok = true;
      for (let i = 0; i < 4; i++) {
        if ((a.mask >> i) & 1) {
          if (!hasC) { c = ss[i]; hasC = true; }
          else if (ss[i] !== c) { ok = false; break; }
        } else if (ss[i] !== 0n) { ok = false; break; }
      }
      if (ok && hasC && c !== 0n) {
        const cost = a.cost + (c !== 1n && c !== -1n ? 2 : 0) + (constTerm !== 0n ? 1 : 0);
        if (cost < bestCost) {
          bestCost = cost;
          best = addConst(fmt(c, a.expr), constTerm);
          bestFn = (x, y) => BigInt.asIntN(64, c * a.fn(x, y) + constTerm);
        }
      }
    }
    // 2 terms
    for (let i = 0; i < CANDS2.length; i++) {
      for (let j = i + 1; j < CANDS2.length; j++) {
        const a = CANDS2[i], b = CANDS2[j];
        for (let r1 = 0; r1 < 4; r1++) {
          for (let r2 = r1 + 1; r2 < 4; r2++) {
            const a1 = BigInt((a.mask >> r1) & 1), b1 = BigInt((b.mask >> r1) & 1);
            const a2 = BigInt((a.mask >> r2) & 1), b2 = BigInt((b.mask >> r2) & 1);
            const det = a1 * b2 - a2 * b1;
            if (det === 0n) continue;
            const n1 = ss[r1] * b2 - ss[r2] * b1;
            const n2 = a1 * ss[r2] - a2 * ss[r1];
            if (n1 % det !== 0n || n2 % det !== 0n) continue;
            const c1 = n1 / det, c2 = n2 / det;
            if (c1 === 0n || c2 === 0n) continue;
            let ok = true;
            for (let r = 0; r < 4; r++) {
              if (c1 * BigInt((a.mask >> r) & 1) + c2 * BigInt((b.mask >> r) & 1) !== ss[r]) { ok = false; break; }
            }
            if (ok) {
              const cost = a.cost + b.cost + 1 + (c1 !== 1n && c1 !== -1n ? 2 : 0) + (c2 !== 1n && c2 !== -1n ? 2 : 0) + (constTerm !== 0n ? 1 : 0);
              if (cost < bestCost) {
                bestCost = cost;
                best = addConst(`${fmt(c1, a.expr)} + ${fmt(c2, b.expr)}`, constTerm);
                bestFn = (x, y) => BigInt.asIntN(64, c1 * a.fn(x, y) + c2 * b.fn(x, y) + constTerm);
              }
            }
          }
        }
      }
    }
  }

  trySolve(sig[0], sig[1], sig[2], sig[3], 0n);
  const c0 = -sig[0];
  if (c0 !== 0n) trySolve(0n, sig[1] + c0, sig[2] + c0, sig[3] + c0, c0);

  if (!bestFn) {
    return { ok: false, error: "超出 2-term 线性基（可能包含非线性乘法 x*y 或多变量常数偏移）", sig: sig.map(Number) };
  }

  // Deterministic 1000-sample 64-bit equivalence verification
  let s = 0x9e3779b97f4a7c15n;
  let mismatches = 0;
  for (let i = 0; i < 1000; i++) {
    s = BigInt.asUintN(64, s * 6364136223846793005n + 1442695040888963407n);
    const x = BigInt.asIntN(64, s);
    s = BigInt.asUintN(64, s * 6364136223846793005n + 1442695040888963407n);
    const y = BigInt.asIntN(64, s);
    if (fn(x, y) !== bestFn(x, y)) mismatches++;
  }

  return {
    ok: true,
    simplified: best,
    sig: sig.map(v => v.toString()),
    mismatches,
    isLinearMba: mismatches === 0,
  };
}

export const GEEK_RADAR_1100 = [
  {
    source: "HN Newest · MechaFauna-ai/Falcata 1.3.0",
    title: "Fork LightGBM 跑出 27× 加速，还揪出 LightGBM#6969 树深失控真相",
    body: "2026-12-08 01:33 UTC 刚登 HN：500 树深 10 上比 XGBoost 快 9.3×、CatBoost 26×、LightGBM 27×（RTX 5090）。实查其源码归因 PR #48 warp-per-task + #64 FP32 粗剪/FP64 精算 + #656 并发多类树，同时拆明量化默认开贡献 1.9× 且 LightGBM CUDA 因忽略 max_depth 跑到 115 层深才显得 AUC 偏高。",
    link: "https://mechafauna.ai/blog/falcata-1.3.0",
  },
  {
    source: "HN Front #11 · Cohere Transcribe 2 & Nano",
    title: "Apache 2.0 开源 2B / 450M 端侧语音识别模型",
    body: "Open ASR Leaderboard 开源第一名；新增 450M 参数 Nano 版把体积缩至初代 1/4，支持词级时间戳、自动语种检测、Verbatim/Clean 双模式并原生跑在 vLLM 上。",
    link: "https://cohere.com/blog/transcribe-2",
  },
  {
    source: "HN Newest · Overreacted (Dan Abramov)",
    title: "《Beyond Booleans》：为什么 Lean 的 2+2=4 不是 Boolean 而是 Prop",
    body: "TypeScript 把真假统一压进 2 值 bool 类型；Lean 4 把逻辑命题提升为 Prop 类型，把『证法』本身当成该类型的构造值，从语言底层区分计算判断与形式化证明。",
    link: "https://overreacted.io/beyond-booleans/",
  },
  {
    source: "HN Newest · MrBruh (zlt 解码器边界审计)",
    title: "自定义 H.264 解码器缺少接收端尺寸校验的教训",
    body: "报告披露视频帧头按 2*W*H 动态分配缓冲而 SPS 仅写死 5,120 B，若下游解码器迷信发送端预编码清洗而不校验帧长度，在接收路径仍可能出现边界越界风险。",
    link: "https://mrbruh.com/zoom/",
  },
  {
    source: "Lobsters #5 · int08h",
    title: "《Yes, P-256 is probably cooked》时间线复盘",
    body: "梳理从 OpenAI 内部密码提示、Cloudflare 到 OpenSSH 切换 P-384 默认的完整周内节点：29 岁的 NIST P-256 在 85-bit 折损争议下正加速退出主力舞台。",
    link: "https://www.int08h.com/post/how-cooked-are-your-keys/",
  },
  {
    source: "HN Newest · HimitsuShell (仓内实查)",
    title: "号称『内核追踪不可见』的 Shell 封装器，实为闭源容器黑盒",
    body: "浅克隆仓库实查仅含 example_launcher.sh 与调用 ghcr.io 镜像的 compile.sh（PolyForm NC 许可），无编译器与保护器本体源码；对宣称脱离内核 syscall 可见性的方案仍需对实际二进制审慎核验。",
    link: "https://github.com/HimitsuShell/HimitsuShell",
  },
];
