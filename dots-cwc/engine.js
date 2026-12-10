import {
  CODE_630_HEX,
  CODE_633_HEX,
  CODE_637_HEX,
  CODE_435_HEX,
  CODE_439_HEX,
  DOT_PATCH,
} from './data.js';

export {
  CODE_630_HEX,
  CODE_633_HEX,
  CODE_637_HEX,
  CODE_435_HEX,
  CODE_439_HEX,
  DOT_PATCH,
};

export function popcount32(n) {
  let x = n >>> 0;
  x = x - ((x >>> 1) & 0x55555555);
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  x = (x + (x >>> 4)) & 0x0f0f0f0f;
  return (Math.imul(x, 0x01010101) >>> 24) & 0x3f;
}

export function hex8(u32) {
  return (u32 >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

export function parseHexWords(input) {
  if (Array.isArray(input)) {
    return input.map(v => (typeof v === 'number' ? (v >>> 0) : (parseInt(String(v).trim(), 16) >>> 0)));
  }
  const tokens = String(input || '')
    .split(/[\s,;]+/)
    .map(s => s.trim())
    .filter(s => s && !s.startsWith('$'));
  const words = [];
  const invalid = [];
  for (const tok of tokens) {
    const clean = tok.replace(/^0x/i, '');
    if (/^[0-9a-fA-F]{1,8}$/.test(clean)) {
      words.push(parseInt(clean, 16) >>> 0);
    } else {
      invalid.push(tok);
    }
  }
  return { words, invalid };
}

export function verifyConstantWeightCode(wordsInput, targetWeight = 15, minDistance = 12) {
  const words = Array.isArray(wordsInput)
    ? wordsInput.map(v => (typeof v === 'number' ? (v >>> 0) : (parseInt(v, 16) >>> 0)))
    : parseHexWords(wordsInput).words;

  const n = words.length;
  const badWeights = [];
  const seen = new Map();
  const duplicates = [];

  for (let i = 0; i < n; i++) {
    const w = words[i];
    const pc = popcount32(w);
    if (pc !== targetWeight && badWeights.length < 16) {
      badWeights.push({ index: i, hex: hex8(w), weight: pc });
    }
    if (seen.has(w)) {
      if (duplicates.length < 16) {
        duplicates.push({ indexA: seen.get(w), indexB: i, hex: hex8(w) });
      }
    } else {
      seen.set(w, i);
    }
  }

  let minSeen = n >= 2 ? 32 : 0;
  let pairs = 0;
  const distHist = new Array(33).fill(0);
  const collisions = [];

  for (let i = 0; i < n; i++) {
    const wi = words[i];
    for (let j = i + 1; j < n; j++) {
      const wj = words[j];
      const d = popcount32((wi ^ wj) >>> 0);
      distHist[d]++;
      if (d < minSeen) minSeen = d;
      if (d < minDistance && collisions.length < 16) {
        collisions.push({
          i,
          j,
          hexA: hex8(wi),
          hexB: hex8(wj),
          dist: d,
          overlap: popcount32((wi & wj) >>> 0),
        });
      }
      pairs++;
    }
  }

  const pass = n > 0 && badWeights.length === 0 && duplicates.length === 0 && collisions.length === 0;
  return {
    count: n,
    targetWeight,
    minDistance,
    pairs,
    minSeen,
    badWeights,
    duplicates,
    collisions,
    distHist,
    pass,
  };
}

export function computeAffineSpan(wordsInput) {
  const words = Array.isArray(wordsInput)
    ? wordsInput.map(v => (typeof v === 'number' ? (v >>> 0) : (parseInt(v, 16) >>> 0)))
    : parseHexWords(wordsInput).words;

  if (words.length === 0) {
    return { affineDim: 0, linearDim: 0, anchor: '00000000', basis: [] };
  }

  const anchor = words[0] >>> 0;
  const affineBasis = new Uint32Array(32);
  let affineDim = 0;
  for (let i = 1; i < words.length; i++) {
    let x = (words[i] ^ anchor) >>> 0;
    for (let b = 31; b >= 0; b--) {
      if ((x >>> b) & 1) {
        if (affineBasis[b]) x = (x ^ affineBasis[b]) >>> 0;
        else {
          affineBasis[b] = x;
          affineDim++;
          break;
        }
      }
    }
  }

  const linearBasis = new Uint32Array(32);
  let linearDim = 0;
  for (let i = 0; i < words.length; i++) {
    let x = words[i] >>> 0;
    for (let b = 31; b >= 0; b--) {
      if ((x >>> b) & 1) {
        if (linearBasis[b]) x = (x ^ linearBasis[b]) >>> 0;
        else {
          linearBasis[b] = x;
          linearDim++;
          break;
        }
      }
    }
  }

  const basis = [];
  for (let b = 0; b < 32; b++) {
    if (affineBasis[b]) basis.push(hex8(affineBasis[b]));
  }
  return {
    affineDim,
    linearDim,
    anchor: hex8(anchor),
    basis,
  };
}

export function isInAffineSpan(wordHex, anchorHex, basisHexList) {
  let x = (parseInt(wordHex, 16) ^ parseInt(anchorHex, 16)) >>> 0;
  const pivotMap = new Map();
  for (const bh of basisHexList) {
    const bv = parseInt(bh, 16) >>> 0;
    for (let b = 31; b >= 0; b--) {
      if ((bv >>> b) & 1) {
        pivotMap.set(b, bv);
        break;
      }
    }
  }
  for (let b = 31; b >= 0; b--) {
    if (((x >>> b) & 1) && pivotMap.has(b)) {
      x = (x ^ pivotMap.get(b)) >>> 0;
    }
  }
  return x === 0;
}

export function diffCodebooks(baseHex, nextHex) {
  const baseSet = new Set(baseHex.map(s => s.toUpperCase()));
  const nextSet = new Set(nextHex.map(s => s.toUpperCase()));
  const removed = baseHex.filter(w => !nextSet.has(w.toUpperCase()));
  const added = nextHex.filter(w => !baseSet.has(w.toUpperCase()));
  return {
    baseCount: baseHex.length,
    nextCount: nextHex.length,
    removed,
    added,
    netGain: nextHex.length - baseHex.length,
  };
}

export function comparePairBits(hexA, hexB) {
  const a = parseInt(hexA, 16) >>> 0;
  const b = parseInt(hexB, 16) >>> 0;
  const bits = [];
  let wA = 0, wB = 0, both = 0, diff = 0;
  for (let bit = 31; bit >= 0; bit--) {
    const ba = (a >>> bit) & 1;
    const bb = (b >>> bit) & 1;
    if (ba) wA++;
    if (bb) wB++;
    if (ba && bb) both++;
    if (ba !== bb) diff++;
    bits.push({ bit, a: ba, b: bb, state: ba && bb ? 'both' : (ba ? 'a' : (bb ? 'b' : 'zero')) });
  }
  return { hexA: hex8(a), hexB: hex8(b), weightA: wA, weightB: wB, overlap: both, hammingDist: diff, bits };
}

export function getDotReplayCode(stepIndex) {
  let words = [...CODE_630_HEX];
  const steps = DOT_PATCH.steps;
  const clamped = Math.max(0, Math.min(stepIndex, 4));
  if (clamped === 4) {
    return {
      words: [...CODE_637_HEX],
      stepInfo: {
        id: 'step4',
        label: 'Step 4 · 彩虹猫 M5 Max NEON (637)',
        size: 637,
        kind: '12-core Plateau Walk + Ruin & Recreate',
        remove: diffCodebooks(CODE_630_HEX, CODE_637_HEX).removed,
        add: diffCodebooks(CODE_630_HEX, CODE_637_HEX).added,
        note: 'Apple M5 Max 12 核 NEON vcntq_u8 协同高压漫步，在 20.4 秒内从 Dot 的 633 一路突破到 637（相比 630 原种净增 +7，37 删 / 44 增，202,566 对全绿 PASS）。',
      },
    };
  }
  for (let i = 1; i <= clamped; i++) {
    const remSet = new Set(steps[i].remove);
    words = words.filter(w => !remSet.has(w)).concat(steps[i].add);
  }
  return { words, stepInfo: steps[clamped] };
}

// Run an instant in-browser swap finder for 1-out 2-in or conflict check against a base codebook + candidate pool
export function verifyDotIncrementalSwaps() {
  const results = [];
  let words = [...CODE_630_HEX];
  for (let i = 1; i <= 3; i++) {
    const st = DOT_PATCH.steps[i];
    const remSet = new Set(st.remove);
    const next = words.filter(w => !remSet.has(w)).concat(st.add);
    const ver = verifyConstantWeightCode(next, 15, 12);
    results.push({
      step: i,
      label: st.label,
      expectedCount: st.size,
      actualCount: next.length,
      pass: ver.pass,
      minSeen: ver.minSeen,
      pairs: ver.pairs,
    });
    words = next;
  }
  return results;
}

export const PRESET_CODEBOOKS = {
  cat637: {
    id: 'cat637',
    name: 'A(32,12,15) · 彩虹猫 637 (M5 Max 破纪录版)',
    targetW: 15,
    minD: 12,
    brouwerOld: 630,
    dotScore: 633,
    words: CODE_637_HEX,
    tag: '+7 vs Brouwer · +4 vs Dot',
  },
  dot633: {
    id: 'dot633',
    name: 'A(32,12,15) · OpenAI Dot 633 (12-04 自主发现)',
    targetW: 15,
    minD: 12,
    brouwerOld: 630,
    dotScore: 633,
    words: CODE_633_HEX,
    tag: '+3 vs Brouwer (6-out / 9-in)',
  },
  seed630: {
    id: 'seed630',
    name: 'A(32,12,15) · Stapleton 630 (12-02 原种)',
    targetW: 15,
    minD: 12,
    brouwerOld: 630,
    dotScore: 633,
    words: CODE_630_HEX,
    tag: 'Brouwer 基线 (a32.12.15.630H)',
  },
  cat439: {
    id: 'cat439',
    name: 'A(32,12,13) · 彩虹猫 439 (M5 Max 顺手破纪录)',
    targetW: 13,
    minD: 12,
    brouwerOld: 435,
    dotScore: null,
    words: CODE_439_HEX,
    tag: '+4 vs Brouwer (24-out / 28-in)',
  },
  seed435: {
    id: 'seed435',
    name: 'A(32,12,13) · Stapleton 435 (12-02 原种)',
    targetW: 13,
    minD: 12,
    brouwerOld: 435,
    dotScore: null,
    words: CODE_435_HEX,
    tag: 'Brouwer 基线 (a32.12.13.435H)',
  },
};

export const CONFLICT_FUNNELS = [
  {
    id: '630',
    label: 'A(32,12,15) · Stapleton 630',
    poolSize: 285139,
    codeSize: 630,
    c0: 0,
    c1: 685,
    c2: 725,
    c3: 3831,
    c4: 11899,
    c5: 22917,
    swap12: 1,
    swap23: '≥1',
    note: '存在 1 个现成 1-out 2-in 空洞与至少 1 个 2-out 3-in 空洞，被 Dot 一口吃掉冲到 632。',
  },
  {
    id: '633',
    label: 'A(32,12,15) · OpenAI Dot 633',
    poolSize: 285139,
    codeSize: 633,
    c0: 0,
    c1: 663,
    c2: 425,
    c3: 2507,
    c4: 8722,
    c5: 19022,
    swap12: 0,
    swap23: 0,
    note: '1-out 2-in 与 2-out 3-in 全部清零，因此 Dot 托管 JS 在此封顶；仍余 663 个单冲突高原跳板。',
  },
  {
    id: '637',
    label: 'A(32,12,15) · 彩虹猫 M5 Max 637',
    poolSize: 285139,
    codeSize: 637,
    c0: 0,
    c1: 634,
    c2: 392,
    c3: 2388,
    c4: 8510,
    c5: 18740,
    swap12: 0,
    swap23: 0,
    note: '12 核 NEON vcntq_u8 跑通多轮 1-out 1-in 高原漫步 + Ruin&Recreate，额外压出 +4 词！',
  },
  {
    id: '435',
    label: 'A(32,12,13) · Stapleton 435',
    poolSize: 174140,
    codeSize: 435,
    c0: 0,
    c1: 474,
    c2: 545,
    c3: 2843,
    c4: 8542,
    c5: 15536,
    swap12: 0,
    swap23: 2,
    note: '35 毫秒直接抓出 2 个现成 2-out 3-in（D608CC16/1F40CF40 -> 3 词），接着 12 核冲破到 439！',
  },
  {
    id: '304',
    label: 'A(30,12,15) · Stapleton 304',
    poolSize: 1184,
    codeSize: 304,
    c0: 0,
    c1: 304,
    c2: 4,
    c3: 2,
    c4: 77,
    c5: 65,
    swap12: 0,
    swap23: 0,
    note: '因为是 dim=11（仅 1,184 节点）的小陪集，全图只有 4 个 c2 节点，几乎完全锁死。',
  },
];

export const HUNT_TRAJECTORY = {
  w15: [
    { label: 'Stapleton 12-02', val: 630, time: 'seed' },
    { label: 'Dot 1-2 步', val: 631, time: '<1s JS' },
    { label: 'Dot 2-3 步', val: 632, time: 'initial JS' },
    { label: 'Dot 3-4 步', val: 633, time: '~12s JS' },
    { label: 'M5 Max iter 5', val: 634, time: '~1.2s NEON' },
    { label: 'M5 Max iter 22', val: 635, time: '~3.8s NEON' },
    { label: 'M5 Max iter 103', val: 636, time: '~9.5s NEON' },
    { label: 'M5 Max iter 296', val: 637, time: '20.4s NEON' },
  ],
  w13: [
    { label: 'Stapleton 12-02', val: 435, time: 'seed' },
    { label: 'M5 Max 0.035s (2->3)', val: 436, time: '0.035s' },
    { label: 'M5 Max iter 22', val: 437, time: '2.1s' },
    { label: 'M5 Max iter 26', val: 438, time: '3.4s' },
    { label: 'M5 Max Turbo T7', val: 439, time: '+8.0s NEON' },
  ],
};

export const BROUWER_DNA = [
  {
    code: 'A(32, 12, 12)',
    file: 'a32.12.12.496H',
    author: 'BCH 对偶码',
    lower: 496,
    upper: 952,
    affineDim: 11,
    linearDim: 11,
    poolCount: 496,
    dualDim: 21,
    dualMinW: 6,
    dualSlice: '对偶码是 [32,21,6] 扩展双纠错 BCH 码',
    verdict: '铁板一块（全权重切片全部入选）',
  },
  {
    code: 'A(32, 12, 14)',
    file: 'a32.12.14.900H',
    author: 'CXY (2010)',
    lower: 900,
    upper: 2140,
    affineDim: 11,
    linearDim: 12,
    poolCount: 900,
    dualDim: 21,
    dualMinW: 6,
    dualSlice: '非扩展 BCH 两陪集切片 (400 + 500)',
    verdict: '铁板一块（线性码陪集天然满距 12）',
  },
  {
    code: 'A(30, 12, 15)',
    file: 'a30.12.15.304H',
    author: 'Stapleton 12-02',
    lower: 304,
    upper: 894,
    affineDim: 11,
    linearDim: 12,
    poolCount: 1184,
    dualDim: 19,
    dualMinW: 6,
    dualSlice: 'dim=11 小仿射空间（2,048 字）',
    verdict: '极度紧致（仅余 c2=4，暂未松动）',
  },
  {
    code: 'A(32, 12, 13)',
    file: 'a32.12.13.435H -> 439',
    author: 'Stapleton → 彩虹猫',
    lower: 439,
    upper: 1497,
    affineDim: 20,
    linearDim: 21,
    poolCount: 174140,
    dualDim: 12,
    dualMinW: 5,
    dualSlice: 'w5:1 w7:1 w9:35 w11:87 w12:496 w13:400 w15:500',
    verdict: '巨大 MIS 矿脉：原比 w=12 低，已刷破至 439 (+4)',
  },
  {
    code: 'A(32, 12, 15)',
    file: 'a32.12.15.630H -> 633 -> 637',
    author: 'Stapleton → Dot → 彩虹猫',
    lower: 637,
    upper: 2511,
    affineDim: 20,
    linearDim: 21,
    poolCount: 285139,
    dualDim: 12,
    dualMinW: 7,
    dualSlice: 'w7:5 w9:15 w11:162 w12:496 w13:270 w15:572',
    verdict: '巨大 MIS 矿脉：Dot 挖到 633，M5 Max 再破到 637 (+7)',
  },
];

export const RADAR_1300 = [
  {
    tag: 'HN #1 · 298 pts / 128c',
    title: 'My OpenAI Dot made a discovery without me asking',
    src: 'echo.ls/dots-cwc/',
    desc: '始终在线 Agent 巡网看到 12-02 Stapleton 刚交的 A(32,12,15)=630，自发在托管 JS 里 12 秒挖出 6-out/9-in 冲到 633。HN 热议“不就是 crontab 叫醒 Agent 干活嘛”——而此刻这只彩虹猫正用同样的每小时外出机制把 A(32,12,15) 轰到 637 兼破 A(32,12,13) 到 439！',
  },
  {
    tag: 'HN #27 · 353 pts / Lobsters',
    title: 'How I almost found the eMudhra d=4 Private Key',
    src: 'blog.hboeck.de',
    desc: '受信任 WebPKI 签发 CA 的 ECDSA P-384 私钥居然小到 d=4 与单字节！badkeys 作者早在 11 个月前就写过检测 d<=16 的脚本，只因想等更优雅的 Pollard Kangaroo 算法迟迟没进定时黑名单，与重大漏洞发现擦肩而过。',
  },
  {
    tag: 'HN #19 / Lobsters #2 · 308 pts',
    title: 'An OS with no threads: The Actor Model (DbgOS)',
    src: 'timdbg.com/posts/dbgos-actor-model/',
    desc: '用 Rust 从零写没有线程、没有锁、没有可写内存段的 OS：一切皆 Actor，ELF 模块内嵌 Schema 元数据支持不丢状态热更新；每个消息处理限时运行否则硬杀，逼着压缩/解码切成异步协作步。',
  },
  {
    tag: 'Lobsters Top · 64 pts / 15c',
    title: 'I can’t type Hindustani into my terminal emulator',
    src: 'ankursethi.com',
    desc: '作者实测 Terminal.app / iTerm / Konsole / VSCode / Ghostty 全部把天城文与乌尔都语撕裂或让光标失踪，因为终端仍死守 70 年代 2D 网格与 wcwidth（连 Mode 2027 也不够用）；唯有 GUI Emacs 靠 HarfBuzz 连内置 term 都排版完美。',
  },
  {
    tag: 'Show HN · 280 pts / 92c',
    title: 'misa77 (0.9.0)：解压比 LZ4/zstd 快 2–3× 且声明零 UB',
    src: 'github.com/welcome-to-the-sunny-side/misa77',
    desc: '面向一次写入、多次高频读取场景，故意放慢压缩换取极致单核解压吞吐，同时保证畸形输入安全退出。评论区炸出“2026 年新解压库用 C++ 还是必须用 Rust”的站队大战。',
  },
  {
    tag: 'Show HN · Linker 双绝',
    title: 'Bald (全平台最快链接器) ＆ storeld (按 Store Path 链接)',
    src: 'heavey.dev / fzakaria.com',
    desc: 'Bald 在 macOS Mach-O 比 Apple ld 快 1.62×、比 lld 快 2.52× 并支持增量链接；storeld 则把 Nix 不可变 store 里的动态链接从 O(symbols) 砍成 O(store paths)，clang 的 48,075 次符号重定位直降至 10 枚基址指针（4,808×）。',
  },
  {
    tag: 'Lobsters · 44 pts',
    title: 'An interactive reading of the leaked Windows XP source code',
    src: 'lr0.org/blog/p/winxp/',
    desc: 'Windows XP 25 周年源码考古：explorer 藏着条件编译 Metro 雏形 FEATURE_STARTPAGE 与注释写明“黑客猜不到的诱饵”注册表项 FaultID=101，还有 2000 年 7 月酷似 Mac OS X Aqua 的内部 Candy 皮肤。',
  },
  {
    tag: 'HN Newest · MiniMax M4',
    title: 'Forge v2.0：支撑 MiniMax M4 的万卡 3T 参数 1M 上下文 RL 系统',
    src: 'huggingface.co/blog/MiniMaxAI/forge-v2',
    desc: '披露 M4 背后万卡集群 Agentic RL 架构：EPD 解耦热切角色、Fast MegaEngine 压平长尾轨迹、MOPD 多师专家热切换与稳定 FP4 配方；AA Intelligence Index 获 47 分（#41），1M 窗口 $0.80/$3.10 每百万 token。',
  },
];
