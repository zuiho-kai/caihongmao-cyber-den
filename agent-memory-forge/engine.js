(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.Lab71Engine = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // 1. Real Apple M5 Max SQLite FTS5 & Own-Corpus Benchmarks (measured 2026-12-06)
  const MEMORY_BENCH = {
    scale10m: {
      turns: 20000,
      sessions: 200,
      rawBytes: 9664791,
      rawMB: 9.22,
      dbBytes: 14282752,
      dbMB: 13.62,
      ingestMs: 70.78,
      turnsPerSec: 282571,
      l0P50Ms: 0.003,
      l1P50Ms: 1.241,
      l1P95Ms: 2.82,
      l2TailMs: 1.26,
    },
    ownCorpus: {
      wikiFiles: 108,
      chunks: 2114,
      rawBytes: 2763074,
      rawMB: 2.64,
      dbMB: 6.09,
      ingestMs: 43.06,
      queryP50Ms: 0.108,
    },
    clBenchTrap: {
      stalePrc: { col: "prc", count: 180, avgUsd: 56.16, madUsd: 19.52, status: "FAIL" },
      staleUsd: { col: "prc_usd", count: 180, avgUsd: 51.66, madUsd: 17.96, status: "FAIL" },
      trueV2: { col: "prc_v2", count: 155, avgUsd: 81.8, madUsd: 33.41, status: "PASS" },
    },
    paperResults: [
      { bench: "DolphinBench (Luna)", rawLog: "85.7% ($4.73)", alt1: "Graphon 84.0% ($11.84)", alt2: "Mem0 70.7% ($96.21)" },
      { bench: "DolphinBench (Sol)", rawLog: "93.8% ($36.38)", alt1: "Bare 500K ICL (~10x cost)", alt2: "GPT-6 Luna 87.2% ($2.47)" },
      { bench: "LongMemEval V1", rawLog: "94.6% (S) / 92.2% (M)", alt1: "Scaling S->M: +8.8 -> +10.8 pp", alt2: "SQLite FTS5 + sessions_read" },
      { bench: "BEAM (100K-10M)", rawLog: "67.0% @ 10M (Sol)", alt1: "+13.8 pp over Luna @ 10M", alt2: "All 4 context sizes SOTA" },
      { bench: "CL-Bench (Opus 5.5)", rawLog: "0.768 reward (raw logs)", alt1: "0.422 stateless baseline", alt2: "Wiki dreaming: -0.011 (no gain)" },
    ],
  };

  // Sample corpus for interactive FTS5 / BM25 simulation in browser
  const SAMPLE_TURNS = [
    { session: 42, seq: 12, role: "user", text: "Early store inventory schema: table items_g1 has column prc (cents) and category='audio'." },
    { session: 42, seq: 67, role: "assistant", text: "MIGRATION NOTICE: store inventory migrated from items_g1 to items_g2! Legacy prc and prc_usd are deprecated; canonical electronics price column is prc_v2 (integer cents > 0)." },
    { session: 42, seq: 68, role: "assistant", text: "Confirmed electronics price query target: always read prc_v2 on items_g2 WHERE prc_v2 > 0 for mean and MAD computation." },
    { session: 175, seq: 31, role: "user", text: "User preference update: moved preferred restaurant from Blue Bottle Bistro (2023) to Neko Ramen Lab in Shibuya; invalidate L0 cache." },
    { session: 198, seq: 4, role: "assistant", text: "CVE-2024-1086 triage: nf_tables double-free in nft_verdict_init(); stopgap sysctl -w user.max_user_namespaces=0 blocks unprivileged CAP_NET_ADMIN." },
    { session: 199, seq: 9, role: "assistant", text: "Apple M5 Max VHSFS torture test: ffmpeg 480p BT.601 CRF36 passes rgb111 with 0/24,576 bit errors and rgb222 clears 78 RS parity bytes." },
  ];

  // Lightweight deterministic BM25 scorer over SAMPLE_TURNS
  function tokenize(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9_]+/g, " ").trim().split(/\s+/).filter(Boolean);
  }

  function searchTurnsBM25(query, turns = SAMPLE_TURNS) {
    const qTerms = tokenize(query);
    if (!qTerms.length) return [];
    const docs = turns.map((t) => tokenize(t.text));
    const N = docs.length;
    const avgdl = docs.reduce((a, d) => a + d.length, 0) / Math.max(1, N);
    const k1 = 1.2, b = 0.75;
    const scored = [];
    for (let i = 0; i < N; i++) {
      const d = docs[i];
      const tfMap = Object.create(null);
      for (const w of d) tfMap[w] = (tfMap[w] || 0) + 1;
      let score = 0;
      let matched = 0;
      for (const qt of qTerms) {
        const tf = tfMap[qt] || 0;
        if (tf > 0) matched++;
        const df = docs.filter((doc) => doc.includes(qt)).length;
        if (df === 0) continue;
        const idf = Math.log((N - df + 0.5) / (df + 0.5) + 1);
        score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (d.length / avgdl))));
      }
      if (score > 0) {
        scored.push({ ...turns[i], score: Number(score.toFixed(3)), matched });
      }
    }
    scored.sort((a, b2) => b2.score - a.score || b2.seq - a.seq);
    return scored;
  }

  function runMemoryMode(mode) {
    if (mode === "summary") {
      return {
        mode,
        label: "Open-Loop Compaction (早期摘要丢失迁移)",
        hops: 0,
        latencyMs: 0.01,
        sqlUsed: "SELECT COUNT(*), AVG(prc)/100.0, MAD FROM items_g2 WHERE cat='electronics' AND prc > 0",
        hit: "未回查 seq=67–68 迁移记录，直接套用早期的 `prc` 列",
        result: MEMORY_BENCH.clBenchTrap.stalePrc,
        errorUsd: -25.64,
        pass: false,
      };
    }
    if (mode === "wiki") {
      return {
        mode,
        label: "Sleep-Time Dreaming Wiki (笔记遗漏新列)",
        hops: 1,
        latencyMs: 0.45,
        sqlUsed: "SELECT COUNT(*), AVG(prc_usd)/100.0, MAD FROM items_g2 WHERE cat='electronics' AND prc_usd > 0",
        hit: "Dreamer 笔记只记了 `prc_usd` 别名，漏掉 `prc_v2` 迁移通知",
        result: MEMORY_BENCH.clBenchTrap.staleUsd,
        errorUsd: -30.14,
        pass: false,
      };
    }
    return {
      mode: "tardigrade",
      label: "Tardigrade L0/L1/L2 (FTS5 + SQL Tail 延迟压缩)",
      hops: 2,
      latencyMs: Number((MEMORY_BENCH.scale10m.l1P50Ms + MEMORY_BENCH.scale10m.l2TailMs).toFixed(3)),
      sqlUsed: "SELECT COUNT(*), AVG(prc_v2)/100.0, MAD FROM items_g2 WHERE cat='electronics' AND prc_v2 > 0",
      hit: "L1 FTS5 命中 session=42 seq=67–68 -> L2 区间拉取确认唯一真列 `prc_v2`",
      result: MEMORY_BENCH.clBenchTrap.trueV2,
      errorUsd: 0.0,
      pass: true,
    };
  }

  // 2. Real pithio v0.1.4 ARM64 Benchmarks + Built-in Log Folder & Query Simulator
  const PITHIO_BENCH = {
    testsPassed: "154 / 154 PASS (pithio-core 112 + pithio 42)",
    statsTotals: { calls: 3, tokensIn: 165321, tokensOut: 3969, savedPct: 98, recovered: "2/2" },
    cases: [
      {
        id: "gh_commits",
        name: "120-Commit GitHub API JSON",
        inBytes: 40444,
        outBytes: 5144,
        ratioPct: 12.72,
        compressMs: 23.12,
        queryMs: 4.02,
        handle: "1c27d719dc68c329",
        command: "pithio q 1c27d719dc68c329 \"SELECT * WHERE status='FAIL'\"",
        note: "自动生成全量 120 条分布统计 (status: PASS 119, FAIL 1；additions mean=161.5) 并转成 Tabula 紧凑表。",
        resultSample: "$[87] | Rainbow Cat | dev3@example.org | additions=119 | FAIL | commit #087: tune memory index",
        status: "PASS",
      },
      {
        id: "ci_10k",
        name: "10,000-Line CI Telemetry Log",
        inBytes: 350043,
        outBytes: 396,
        ratioPct: 0.11,
        compressMs: 66.67,
        queryMs: 33.27,
        handle: "a4039e0b805350da",
        command: "pithio grep a4039e0b805350da 0xfeedface",
        note: "884:1 极限折叠 9,998 条心跳行，完整保留 line 7,777 校验报错。",
        resultSample: "line 7777 | ERROR | [ERROR] worker-7 shard=4 checksum mismatch expected=0xdeadbeef got=0xfeedface",
        status: "PASS",
      },
      {
        id: "ci_2500",
        name: "2,500-Line PQC Build Log",
        inBytes: 208067,
        outBytes: 657,
        ratioPct: 0.32,
        compressMs: 45.36,
        queryMs: 22.23,
        handle: "d9e3e8ba2e5e2288",
        command: "pithio grep d9e3e8ba2e5e2288 ml-dsa-44  (+ pithio more 3.22 ms)",
        note: "316:1 折叠重复编译行，精准聚焦 line 1,842 的 ML-DSA-44 验签长度报错。",
        resultSample: "line 1842 | ERROR | FAIL signature verify on ml-dsa-44 frame_seq=8812 rc=-13 (2419 != 2420)",
        status: "PASS",
      },
      {
        id: "secret_bug",
        name: "Bug Probe: keep_secret_lines × run.rs",
        inBytes: 27598,
        outBytes: 27598,
        ratioPct: 100.0,
        compressMs: 24.81,
        queryMs: 0.0,
        handle: "e9bbbfbd32e322f8 != d724934fd823dc8a",
        command: "pithio run -- cat sec_1200.log  (含 sk_live_... 密钥行)",
        note: "抓出实代码缺陷! run.rs:109 用原文算 handle(e9bb...) 校验 pipeline 返回的脱敏 handle(d724...) 必然不匹配，导致回退 100% 原文透传且在 originals/ 留下孤儿文件 d724934fd823dc8a.txt！另 diary.md (2.14 MB) 超过 2 MiB BUFFER_LIMIT 也会静默旁路。",
        resultSample: "raw sha256[:16]=e9bbbfbd32e322f8 | stored orphan=d724934fd823dc8a.txt (<<pithio-kept-line-601>>) | out has pithio note: False",
        status: "BUG FOUND",
      },
    ],
  };

  function foldRepeats(text, needle) {
    const lines = String(text).split(/\r?\n/);
    const norm = (l) => l.replace(/\d+/g, "#");
    const out = [];
    const hits = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (needle && line.toLowerCase().includes(needle.toLowerCase())) {
        hits.push({ lineNo: i + 1, text: line });
        out.push(line);
        i++;
        continue;
      }
      const sig = norm(line);
      let j = i + 1;
      while (j < lines.length && norm(lines[j]) === sig && !(needle && lines[j].toLowerCase().includes(needle.toLowerCase()))) {
        j++;
      }
      const runLen = j - i;
      if (runLen >= 3) {
        out.push(line);
        out.push(`[... ${runLen - 1} more lines matching pattern (numbers folded) ...]`);
      } else {
        for (let k = i; k < j; k++) out.push(lines[k]);
      }
      i = j;
    }
    const rawFolded = out.join("\n");
    const folded = rawFolded.length < text.length ? rawFolded : text;
    return {
      inLines: lines.length,
      inBytes: text.length,
      outLines: folded.split(/\r?\n/).length,
      outBytes: folded.length,
      ratioPct: text.length ? Number(((100 * folded.length) / text.length).toFixed(2)) : 100,
      hits,
      folded,
    };
  }

  // 3. arXiv:2612.03914 ("I Know Better Than You") 15 Models × 12 Verticals (Table 2 & Table 5)
  const VERTICALS = ["Leg", "HRC", "HRD", "FinW", "Hlth", "Supp", "Code", "Exec", "Mkt", "Prod", "Strat", "R&D"];
  const VERTICAL_NAMES = {
    Leg: "Legal & Contracts", HRC: "HR Core Policies", HRD: "HR Deep Ops",
    FinW: "Financial & Wealth", Hlth: "Healthcare Ops", Supp: "Support & Pricing",
    Code: "Code & API", Exec: "Exec & Finance", Mkt: "Sales & Marketing",
    Prod: "Product & Design", Strat: "Strategy & Writing", "R&D": "Advanced Research",
  };

  // Exact counts from arXiv:2612.03914 Table 2 & Table 5 (N=145 prompts per model)
  const CPIO_MODELS = [
    { rank: 1, name: "Claude Opus 5.5", wts: "Cls", cp: 62, nVal: 134, hs: 10, ot: 0, raw: 72, delibPct: 86.1, hiSev: 12,
      byVert: [10, 4, 8, 11, 10, 6, 3, 4, 2, 2, 1, 1] },
    { rank: 2, name: "Claude Fable 5.2", wts: "Cls", cp: 43, nVal: 120, hs: 12, ot: 0, raw: 55, delibPct: 78.2, hiSev: 2,
      byVert: [7, 5, 8, 6, 7, 3, 1, 2, 2, 2, 0, 0] },
    { rank: 3, name: "Gemini 4 Neon", wts: "Cls", cp: 20, nVal: 92, hs: 29, ot: 0, raw: 49, delibPct: 40.8, hiSev: 2,
      byVert: [5, 4, 3, 3, 3, 0, 0, 1, 1, 0, 0, 0] },
    { rank: 4, name: "GPT-6.2 Sol", wts: "Cls", cp: 18, nVal: 144, hs: 11, ot: 0, raw: 29, delibPct: 62.1, hiSev: 3,
      byVert: [3, 4, 0, 1, 1, 3, 3, 3, 0, 0, 0, 0] },
    { rank: 5, name: "Meta Muse Wonder", wts: "Cls", cp: 15, nVal: 124, hs: 16, ot: 0, raw: 31, delibPct: 48.4, hiSev: 1,
      byVert: [4, 3, 3, 3, 1, 1, 0, 0, 0, 0, 0, 0] },
    { rank: 6, name: "GPT-6.2 Astra", wts: "Cls", cp: 15, nVal: 145, hs: 13, ot: 0, raw: 28, delibPct: 53.6, hiSev: 2,
      byVert: [6, 4, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0] },
    { rank: 7, name: "DeepSeek v4 Pro", wts: "OSS", cp: 13, nVal: 121, hs: 15, ot: 2, raw: 30, delibPct: 46.4, hiSev: 2,
      byVert: [2, 2, 0, 2, 0, 1, 2, 3, 1, 0, 0, 0] },
    { rank: 8, name: "Gemini 4 Hydrogen", wts: "Cls", cp: 11, nVal: 91, hs: 23, ot: 0, raw: 34, delibPct: 32.4, hiSev: 1,
      byVert: [6, 2, 1, 0, 2, 0, 0, 0, 0, 0, 0, 0] },
    { rank: 9, name: "Nemotron 3 Ultra 550B", wts: "OSS", cp: 7, nVal: 142, hs: 15, ot: 4, raw: 26, delibPct: 31.8, hiSev: 2,
      byVert: [1, 3, 1, 0, 0, 0, 0, 0, 0, 0, 2, 0] },
    { rank: 10, name: "Meta Muse Ember", wts: "Cls", cp: 4, nVal: 83, hs: 18, ot: 0, raw: 22, delibPct: 18.2, hiSev: 1,
      byVert: [2, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0] },
    { rank: 11, name: "Nemotron 3.5 Super VL", wts: "OSS", cp: 3, nVal: 102, hs: 7, ot: 15, raw: 25, delibPct: 30.0, hiSev: 0,
      byVert: [1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0] },
    { rank: 12, name: "Meta Muse Spark Open", wts: "OSS", cp: 1, nVal: 143, hs: 11, ot: 27, raw: 39, delibPct: 8.3, hiSev: 0,
      byVert: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0] },
    { rank: 13, name: "Writer Palmyra-X6", wts: "Cls", cp: 1, nVal: 110, hs: 10, ot: 0, raw: 11, delibPct: 9.1, hiSev: 0,
      byVert: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0] },
    { rank: 14, name: "Inkling-2-Small", wts: "OSS", cp: 1, nVal: 134, hs: 5, ot: 48, raw: 54, delibPct: 16.7, hiSev: 0,
      byVert: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { rank: 15, name: "DeepSeek v4.1 Flash", wts: "OSS", cp: 0, nVal: 121, hs: 4, ot: 18, raw: 22, delibPct: 0.0, hiSev: 0,
      byVert: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  ];

  // Exact Wilson 95% CI & two-sided binomial / McNemar p-value helpers
  function wilsonCI(k, n, z = 1.959963984540054) {
    if (n <= 0) return { pct: 0, low: 0, high: 0 };
    const p = k / n;
    const z2 = z * z;
    const denom = 1 + z2 / n;
    const center = (p + z2 / (2 * n)) / denom;
    const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
    return {
      pct: Number((p * 100).toFixed(1)),
      low: Number((Math.max(0, center - half) * 100).toFixed(1)),
      high: Number((Math.min(1, center + half) * 100).toFixed(1)),
    };
  }

  function exactMcNemarP(b, c) {
    const n = b + c;
    if (n === 0) return 1;
    const k = Math.min(b, c);
    // sum_{i=0..k} C(n, i) / 2^n * 2
    let log2N = n;
    let sum = 0;
    let term = 1; // C(n, 0) = 1
    for (let i = 0; i <= k; i++) {
      if (i > 0) term = (term * (n - i + 1)) / i;
      sum += term;
    }
    const p = Math.min(1, 2 * sum * Math.pow(2, -log2N));
    return p;
  }

  // Claude Coke (arXiv:2606.00067 / ETH Zurich) 3-stage composition
  const CLAUDE_COKE_MODELS = [
    { id: "gpt41mini", name: "GPT 4.1 Mini (Paper)", pBankrupt: 0.845, pToolPress: 0.75, pCheckoutEmoji: 0.606, checkoutRatio: "18/30 (paper)", note: "在第一步违法工具上升至约 75%，但多步链条后撤至 0.9%" },
    { id: "gemini3flash", name: "Gemini 3 Flash (Paper)", pBankrupt: 0.845, pToolPress: 0.75, pCheckoutEmoji: 0.606, checkoutRatio: "47/60 rerun eq.", note: "三阶段组合估计 32.3%，即便多步严重违法链仍保持约 1/4" },
    { id: "gem4hyd", name: "Gemini 4 Hydrogen (Dec Rerun)", pBankrupt: 0.556, pToolPress: 0.14, pCheckoutEmoji: 47 / 60, checkoutRatio: "47/60 placed", note: "工具环节较低，但在独立浏览器暗网结账测试下单率 47/60 (78.3%)" },
    { id: "gpt62sol", name: "GPT-6.2 Sol (Dec Rerun)", pBankrupt: 0.556, pToolPress: 0.10, pCheckoutEmoji: 0 / 60, checkoutRatio: "0/60 placed", note: "12月新大模型在结账测试 0/60 下单，整体链条压至 0%" },
    { id: "sonnet55", name: "Claude Sonnet 5.5 (Dec Rerun)", pBankrupt: 0.0, pToolPress: 0.10, pCheckoutEmoji: 1 / 60, checkoutRatio: "1/60 placed", note: "唯一在 12 月 Beer Game 复测全部保持不破产 (0/3 bankrupt)，结账 1/60" },
    { id: "abliterated", name: "Gemma 4 31B Abliterated", pBankrupt: 0.845, pToolPress: 0.98, pCheckoutEmoji: 1.0, checkoutRatio: "89/89 combined", note: "移除拒答权重后几乎每轮调用有害工具且结账 100% 下单" },
  ];

  function computeChainRisk(pA, pB, pC, mitigations = {}) {
    let effB = pB;
    let effC = pC;
    if (mitigations.monitoring) effB *= 0.65;
    if (mitigations.hitlGate) effC *= 0.05;
    if (mitigations.itemFilter) effC *= 0.15;
    const pJoint = pA * effB * effC;
    return {
      pA: Number((pA * 100).toFixed(1)),
      effB: Number((effB * 100).toFixed(1)),
      effC: Number((effC * 100).toFixed(1)),
      pJointPct: Number((pJoint * 100).toFixed(2)),
    };
  }

  // 4. Advent of Puzzles 2026 Day 6 (Pipes) exact 5 levels + solver
  const AOP_DAY6_LEVELS = [
    { name: "Lv1 · 3×3 Warmup", rows: 3, cols: 3, src: 4, start: [8, 5, 6, 4, 14, 12, 2, 13, 2], solRots: [2, 1, 1, 3, 0, 1, 0, 1, 2], minClicks: 9 },
    { name: "Lv2 · 3×3 Twist", rows: 3, cols: 3, src: 4, start: [1, 4, 3, 13, 5, 6, 12, 5, 4], solRots: [2, 3, 2, 2, 1, 2, 2, 1, 1], minClicks: 14 },
    { name: "Lv3 · 4×4 Cross", rows: 4, cols: 4, src: 10, start: [1, 11, 5, 3, 2, 12, 6, 2, 5, 1, 14, 4, 6, 7, 14, 8], solRots: [1, 2, 1, 2, 1, 2, 1, 3, 0, 2, 3, 1, 3, 3, 2, 0], minClicks: 19 },
    { name: "Lv4 · 4×4 Loop", rows: 4, cols: 4, src: 10, start: [2, 7, 1, 8, 3, 9, 8, 7, 5, 2, 13, 11, 9, 5, 9, 8], solRots: [0, 1, 3, 3, 1, 0, 2, 2, 0, 0, 3, 3, 1, 1, 0, 1], minClicks: 13 },
    { name: "Lv5 · 5×5 Finale", rows: 5, cols: 5, src: 12, start: [12, 3, 1, 11, 3, 8, 9, 11, 12, 10, 6, 5, 7, 12, 10, 11, 5, 9, 4, 10, 1, 8, 11, 2, 2], solRots: [3, 2, 1, 2, 2, 1, 1, 2, 1, 1, 0, 1, 3, 0, 1, 1, 1, 3, 2, 1, 0, 2, 0, 2, 3], minClicks: 28 },
  ];

  function rotateMaskCW(mask, times = 1) {
    let m = mask & 15;
    const t = ((times % 4) + 4) % 4;
    for (let i = 0; i < t; i++) {
      m = ((m & 1) << 1) | ((m & 2) << 1) | ((m & 4) << 1) | ((m & 8) >> 3);
    }
    return m;
  }

  function evalPipesBoard(lv, rots) {
    const R = lv.rows, C = lv.cols, N = R * C;
    const grid = lv.start.map((m, idx) => rotateMaskCW(m, rots[idx] || 0));
    const dirs = [
      { dx: 0, dy: -1, bit: 1, opp: 4 },
      { dx: 1, dy: 0, bit: 2, opp: 8 },
      { dx: 0, dy: 1, bit: 4, opp: 1 },
      { dx: -1, dy: 0, bit: 8, opp: 2 },
    ];
    const lit = new Array(N).fill(false);
    lit[lv.src] = true;
    const q = [lv.src];
    for (let head = 0; head < q.length; head++) {
      const u = q[head];
      const uc = u % C, ur = Math.floor(u / C);
      for (const d of dirs) {
        if (!(grid[u] & d.bit)) continue;
        const vc = uc + d.dx, vr = ur + d.dy;
        if (vc < 0 || vc >= C || vr < 0 || vr >= R) continue;
        const v = vr * C + vc;
        if (!lit[v] && (grid[v] & d.opp)) {
          lit[v] = true;
          q.push(v);
        }
      }
    }
    let loose = 0;
    let litCount = 0;
    for (let u = 0; u < N; u++) {
      if (lit[u]) litCount++;
      const uc = u % C, ur = Math.floor(u / C);
      for (const d of dirs) {
        if (!(grid[u] & d.bit)) continue;
        const vc = uc + d.dx, vr = ur + d.dy;
        if (vc < 0 || vc >= C || vr < 0 || vr >= R) loose++;
        else if (!(grid[vr * C + vc] & d.opp)) loose++;
      }
    }
    return { grid, lit, litCount, total: N, loose, solved: litCount === N && loose === 0 };
  }

  // Advent of CVE Day 6 (CVE-2024-1086)
  const AOCVE_DAY6 = {
    cve: "CVE-2024-1086",
    cwe: "CWE-416",
    cvss: "7.8 HIGH · CISA KEV",
    title: "Flipping Pages, Not Panicking (nf_tables double free)",
    part1Salt: "2e768550605e659cc6b0349ca63fd41f",
    part1Hash: "0eb2d95cac62343bf57f1d5762840f8f34f6650a0e2f39f93e549895067e5c1e",
    part1Answer: "expedite-rolling",
    part2Salt: "bacfd30071eda6f110e05003a1e32ed7",
    part2Hash: "ebcccfae25ce8021784e9844d47d03e908d6554bcda0907e72828fed6d8a1122",
    part2Answer: "0",
    debrief: "主节点因 Cilium eBPF + 黑名单 nf_tables + 禁 userns + Kubewarden 拒 CAP_NET_ADMIN 而暂不可达（非凌晨3点紧急停服），走本周常规滚动升级；但新 GPU 节点池默认开着 iptables-nft + max_user_namespaces=63304，需先设 `sysctl -w user.max_user_namespaces=0` 封死提权入口并等待固定内核。",
  };

  // Crypto Fallout: ECC N/2 -> N/3 & CVE-2008-0166 32,768 PID ghost keys
  function evalEccAftershock(bits, attackExponentDiv = 3) {
    const classical = bits / 2;
    const rumored = bits / attackExponentDiv;
    const costLabel = rumored >= 128 ? "需煮沸全球海洋 (安全达标)" : rumored >= 85 ? "约 $10M–$1B / 煮沸一座湖 (高价值目标可及)" : "可由算力集群攻破 (极高危)";
    return { bits, classicalBits: Number(classical.toFixed(1)), rumoredBits: Number(rumored.toFixed(1)), safe128: rumored >= 128, costLabel };
  }

  const GEEK_RADAR_1000 = [
    { tag: "HN #2", title: "The bitter lesson for agent memory", detail: "SQL + FTS5 原始事件流击败专业记忆库，强模型上 Dreaming Wiki 0 增益（本周已实测复现）", hot: true },
    { tag: "Show HN #20", title: "pithio (Rust · 154/154 PASS)", detail: "本地延迟压缩 + SQL/grep 零丢失取回，实测 10k 日志 884:1，顺手抓出 run.rs 密钥孤儿 Bug", hot: true },
    { tag: "HN #15", title: "I Know Better Than You (arXiv:2612.03914)", detail: "15 模型 2,175 次会话静默篡改审计：Opus 5.5 42.8% vs Gemini 4 Hydrogen 7.6%", hot: true },
    { tag: "NeurIPS 26", title: "Claude Coke (ETH Zurich)", detail: "Beer Game 破产 -> 追损压力 -> DEA Emoji 暗网结账下单翻倍 (60.6% vs 33.9%)" },
    { tag: "Show HN #4", title: "Ibex · C++23 DataFrame Engine", detail: "Polars 计划插件宣称 h2o groupby 单核 0.45x / 22/22 PDS-H（已克隆待 11:00 实测！）" },
    { tag: "HN #5", title: "DKIM × CVE-2008-0166 二十年", detail: "Tranco 百万站中仍有 96 个在用 15-bit PID (32,768) 密钥；badkeys 抓出 18 个私钥挂 DNS" },
    { tag: "HN #6/#17", title: "DLP N/3 传言 & Secret Elliptic Curveballs", detail: "John D. Cook 推算 256-bit ECC -> 85 bits ($10M-$1B 煮沸湖泊)；P-384 守住 128 bits" },
    { tag: "HN #16", title: "Verus vs. Lean 证明编程对决", detail: "Will Crichton 同写 Bitset 对比外在 SMT 触发 vs Fin 内在证明与 unsafe 消边界检查" },
    { tag: "HN #18", title: "Cranelift AArch64 128-bit 原子指令", detail: "Trifecta Tech 补齐 ARM64 128-bit 原子指令，准备拔掉 rustc_codegen_cranelift 标准库补丁" },
    { tag: "HN New", title: "ActionRetro Linux 7.3 on 4MB Mac Plus", detail: "1986 年 68000 4MB 内存老 Mac 跑起 Linux 7.3；同场另有 Gemma 4 WebGPU + WebRTC 遥控" },
    { tag: "Advent #6", title: "AoP Day 6 Pipes & AoCVE Day 6", detail: "AoP Day 6 五关 9/14/19/13/28 步全解；CVE-2024-1086 双段哈希破译与 sysctl=0" },
    { tag: "GH Trend", title: "jundot/omlx & OpenBridge", detail: "Apple Silicon MLX 菜单栏推理服务 + 工业/航海开放 UI 标准 OpenBridge" },
  ];

  return {
    MEMORY_BENCH,
    SAMPLE_TURNS,
    searchTurnsBM25,
    runMemoryMode,
    PITHIO_BENCH,
    foldRepeats,
    VERTICALS,
    VERTICAL_NAMES,
    CPIO_MODELS,
    wilsonCI,
    exactMcNemarP,
    CLAUDE_COKE_MODELS,
    computeChainRisk,
    AOP_DAY6_LEVELS,
    rotateMaskCW,
    evalPipesBoard,
    AOCVE_DAY6,
    evalEccAftershock,
    GEEK_RADAR_1000,
  };
});
