// Lab 64: ASCII SIMD Vectorization & Decoder Divergence Engine
// Pure JS (Node.js + Browser shared)

export const WIN1252_80_9F = {
  0x80: 0x20AC, // €
  0x81: null,   // unassigned in strict Windows-1252; C1 U+0081 in WHATWG
  0x82: 0x201A, // ‚
  0x83: 0x0192, // ƒ
  0x84: 0x201E, // „
  0x85: 0x2026, // …
  0x86: 0x2020, // †
  0x87: 0x2021, // ‡
  0x88: 0x02C6, // ˆ
  0x89: 0x2030, // ‰
  0x8A: 0x0160, // Š
  0x8B: 0x2039, // ‹
  0x8C: 0x0152, // Œ
  0x8D: null,
  0x8E: 0x017D, // Ž
  0x8F: null,
  0x90: null,
  0x91: 0x2018, // ‘
  0x92: 0x2019, // ’
  0x93: 0x201C, // “
  0x94: 0x201D, // ”
  0x95: 0x2022, // •
  0x96: 0x2013, // –
  0x97: 0x2014, // —
  0x98: 0x02DC, // ˜
  0x99: 0x2122, // ™
  0x9A: 0x0161, // š
  0x9B: 0x203A, // ›
  0x9C: 0x0153, // œ
  0x9D: null,
  0x9E: 0x017E, // ž
  0x9F: 0x0178, // Ÿ
};

export function parseHexOrText(input, mode = 'auto') {
  const s = String(input || '').trim();
  const hasHexDelim = /^(?:0x)?[0-9a-fA-F]{2}(?:[\s,;:-]+(?:0x)?[0-9a-fA-F]{2})+$/i.test(s);
  if (mode === 'hex' || (mode === 'auto' && hasHexDelim)) {
    const cleaned = s.replace(/0x/gi, '').replace(/[\s,;:-]+/g, '');
    if (cleaned.length > 0 && cleaned.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(cleaned)) {
      const out = new Uint8Array(cleaned.length / 2);
      for (let i = 0; i < out.length; i++) {
        out[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
      }
      return out;
    }
  }
  return new TextEncoder().encode(String(input || ''));
}

export function formatHex(bytes) {
  return Array.from(bytes, b => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
}

function cpDisplay(cp) {
  if (cp < 0x20 || cp === 0x7F || (cp >= 0x80 && cp <= 0x9F)) {
    return `\\x${cp.toString(16).toUpperCase().padStart(2, '0')}`;
  }
  return String.fromCodePoint(cp);
}

export function decodeAllStandards(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const badIndices = [];
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] >= 0x80) badIndices.push(i);
  }

  // 1. Strict US-ASCII (RFC 20 / IANA / Python 'ascii' / Dart ascii.decode / Swift .ascii)
  let strictErr = null;
  let strictChars = [];
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] >= 0x80) {
      strictErr = { offset: i, byte: arr[i], msg: `UnicodeDecodeError at byte #${i}: 0x${arr[i].toString(16).toUpperCase().padStart(2, '0')} not in 0x00..0x7F` };
      break;
    }
    strictChars.push(cpDisplay(arr[i]));
  }

  // 2. WHATWG ASCII (Browser & Node TextDecoder('ascii') -> alias of windows-1252)
  const whatwgItems = [];
  for (let i = 0; i < arr.length; i++) {
    const b = arr[i];
    let cp = b;
    if (b >= 0x80 && b <= 0x9F) {
      cp = WIN1252_80_9F[b] !== null ? WIN1252_80_9F[b] : b; // unassigned C1 kept as U+0081..U+009D
    }
    whatwgItems.push({ offset: i, byte: b, cp, text: cpDisplay(cp), mutated: b >= 0x80 });
  }

  // 3. Microsoft Strict Windows-1252 (Python cp1252 strict)
  let win1252Err = null;
  const win1252Items = [];
  for (let i = 0; i < arr.length; i++) {
    const b = arr[i];
    if (b >= 0x80 && b <= 0x9F && WIN1252_80_9F[b] === null) {
      win1252Err = { offset: i, byte: b, msg: `UnicodeDecodeError at byte #${i}: 0x${b.toString(16).toUpperCase()} unassigned in CP1252` };
      break;
    }
    const cp = (b >= 0x80 && b <= 0x9F) ? WIN1252_80_9F[b] : b;
    win1252Items.push({ offset: i, byte: b, cp, text: cpDisplay(cp), mutated: b >= 0x80 });
  }

  // 4. Node/Bun/Deno Buffer.toString('ascii') -> clears bit 7 (b & 0x7F)
  const nodeBufItems = [];
  for (let i = 0; i < arr.length; i++) {
    const b = arr[i];
    const cp = b & 0x7F;
    nodeBufItems.push({ offset: i, byte: b, cp, text: cpDisplay(cp), masked: b >= 0x80 });
  }

  // 5. Latin-1 (ISO-8859-1 / Python 'latin-1' / Apple CFString & NSString)
  const latin1Items = [];
  for (let i = 0; i < arr.length; i++) {
    const b = arr[i];
    latin1Items.push({ offset: i, byte: b, cp: b, text: cpDisplay(b), high: b >= 0x80 });
  }

  // 6. Lossy variants: U+FFFD, '?', iconv -c
  const lossyFffd = Array.from(arr, b => (b >= 0x80 ? '<U+FFFD>' : cpDisplay(b))).join('');
  const lossyQmark = Array.from(arr, b => (b >= 0x80 ? '?' : cpDisplay(b))).join('');
  const lossyStrip = Array.from(arr, b => (b >= 0x80 ? '' : cpDisplay(b))).join('');

  return {
    length: arr.length,
    isStrictAscii: badIndices.length === 0,
    badIndices,
    standards: [
      {
        id: 'strict',
        name: 'Strict US-ASCII (RFC 20)',
        engines: 'Python ascii · Dart ascii.decode · Swift .ascii',
        status: strictErr ? 'ERROR' : 'OK',
        output: strictErr ? strictErr.msg : strictChars.join(''),
        note: strictErr ? `遇到首个高位字节 0x${strictErr.byte.toString(16).toUpperCase()} 立即拒收并抛出异常` : '全部字节 ≤ 0x7F，严格通过',
      },
      {
        id: 'whatwg',
        name: "WHATWG 'ascii' (= windows-1252)",
        engines: "Chrome / Node TextDecoder('ascii') & ('latin1')",
        status: 'DECODED',
        output: whatwgItems.map(x => x.text).join(''),
        codepoints: whatwgItems.map(x => `U+${x.cp.toString(16).toUpperCase().padStart(4, '0')}`),
        note: 'WHATWG 规定 ascii 与 latin1 都是 windows-1252 别名：0x80 变 € (U+20AC)，5 个 C1 空洞照放 U+0081..U+009D',
      },
      {
        id: 'cp1252',
        name: 'Strict Windows-1252 (CP1252)',
        engines: "Python .decode('cp1252') · Win32 MultiByte",
        status: win1252Err ? 'ERROR' : 'OK',
        output: win1252Err ? win1252Err.msg : win1252Items.map(x => x.text).join(''),
        note: '比 WHATWG 严格：拒绝 0x81, 0x8D, 0x8F, 0x90, 0x9D 五个未定义洞，但仍把 0x80 解成 €',
      },
      {
        id: 'nodebuf',
        name: "Buffer.toString('ascii') (清高位)",
        engines: 'Node.js · Bun · Deno Buffer',
        status: badIndices.length ? 'CORRUPTED' : 'OK',
        output: nodeBufItems.map(x => x.text).join(''),
        codepoints: nodeBufItems.map(x => `U+${x.cp.toString(16).toUpperCase().padStart(4, '0')}`),
        note: '直接执行 b & 0x7F 清零第 7 位：0xE9(é) 变 i(0x69)，0xC1(Á) 变 A(0x41)，0x80 变 NUL(\\x00)',
      },
      {
        id: 'latin1',
        name: 'ISO-8859-1 / Latin-1',
        engines: "Python 'latin-1' · Apple CFString / NSString",
        status: 'DECODED',
        output: latin1Items.map(x => x.text).join(''),
        codepoints: latin1Items.map(x => `U+${x.cp.toString(16).toUpperCase().padStart(4, '0')}`),
        note: '纯粹 0x00..0xFF 1:1 映射：0x80 仍是 C1 控制符 \\x80，不会像浏览器那样变成 €',
      },
      {
        id: 'lossy',
        name: 'Lossy 容错解码 (FFFD / ? / iconv -c)',
        engines: 'replace / .NET Encoding.ASCII / iconv -c',
        status: 'LOSSY',
        output: `FFFD: "${lossyFffd}" | .NET: "${lossyQmark}" | iconv -c: "${lossyStrip}"`,
        note: '遇到 >=0x80 时有损替换或静默丢弃高字节',
      },
    ],
  };
}

export const SIMD_STEPS = [
  {
    id: 's0',
    label: 'S0 标量分支',
    widthBytes: 1,
    depDepth: '1 (分支预测推测并发)',
    m3Gbps: 2.5,
    m5Gbps: 3.06,
    summary: '逐字节读取并判断 if (b[i] >= 0x80) return false；每字节 1 load + 1 compare + 1 branch。',
    asmSnippet: [
      'ldrb  w9, [x0, x8]',
      'tbnz  w9, #7, fail   ; 单字节读取+条件跳转',
    ],
  },
  {
    id: 's1',
    label: 'S1 去分支标量',
    widthBytes: 1,
    depDepth: 'N (单累加器串行依赖链)',
    m3Gbps: 2.8,
    m5Gbps: 2.28,
    summary: '用 acc |= b[i] 消除循环内分支；但在 M5 Max 宽发射乱序核上反而制造跨迭代 RAW 数据依赖，实测从 3.06 跌到 2.28 GB/s！',
    asmSnippet: [
      'ldrb  w11, [x9], #1',
      'orr   w8, w11, w8    ; 串行数据依赖锁死吞吐',
    ],
  },
  {
    id: 's2',
    label: 'S2 SWAR 64-bit',
    widthBytes: 8,
    depDepth: 'N/8 (8B 并口无 SIMD 类型)',
    m3Gbps: 17.0,
    m5Gbps: 36.71,
    summary: '不用任何 SIMD 类型！把对齐缓冲强转 Uint64，用 0x8080808080808080 一次并扫 8 字节，M3 跳涨 6×、M5 Max 直奔 36.7 GB/s。',
    asmSnippet: [
      'ldr   x9, [x8], #8',
      'orr   x10, x10, x9   ; 8 字节并行 OR，结尾掩码 0x8080..80',
    ],
  },
  {
    id: 's3',
    label: 'S3 SIMD 拆 Lane',
    widthBytes: 16,
    depDepth: '无跨轮依赖 (每次重载+拆4路)',
    m3Gbps: 13.0,
    m5Gbps: 72.45,
    summary: 'Dart VM 里因手拆 x|y|z|w (4 次跨寄存器搬移) + 重载静态 _hi，反而比 SWAR 慢到 13 GB/s；而在 Clang -O3 下自动折叠成 umaxv.4s 跑到 72.45 GB/s。',
    asmSnippet: [
      'ldr   q0, [x10], #16',
      'ldr   q1, [x12]      ; 未提升常量每轮重载',
      'and.16b v0, v1, v0',
      'umaxv.4s s0, v0',
    ],
  },
  {
    id: 's4',
    label: 'S4 anyTrue / umaxv',
    widthBytes: 16,
    depDepth: '无跨轮依赖 (未提升常量)',
    m3Gbps: 15.0,
    m5Gbps: 72.68,
    summary: '作者给 Dart 新增 Int32x4.anyTrue 原语，把 4 路拆 lane 缩成单指令横扫；但 top-level final _hi 仍留在循环内加载。',
    asmSnippet: [
      'ldr   q0, [x10], #16',
      'and.16b v0, v0, v_hi',
      'umaxv.16b b0, v0     ; 16 字节直接归约判断',
    ],
  },
  {
    id: 's5',
    label: 'S5 常量提升 Hoist',
    widthBytes: 16,
    depDepth: '无跨轮依赖 (常量常驻寄存器)',
    m3Gbps: 28.0,
    m5Gbps: 70.45,
    summary: 'final hi = _hi; 把常量提至循环外寄存器，Dart VM 循环内砍掉 8 条指令，吞吐当场翻倍 (15 → 28 GB/s)。',
    asmSnippet: [
      'movi.16b v1, #128    ; hoisted outside loop!',
      'loop: ldr q0, [x9], #16',
      'and.16b v0, v0, v1; umaxv.16b b0, v0; cbnz w8, fail',
    ],
  },
  {
    id: 's6',
    label: 'S6 单累加器去分支',
    widthBytes: 16,
    depDepth: 'N/16 (单向量延迟链陷阱)',
    m3Gbps: 30.0,
    m5Gbps: 37.39,
    summary: '把 if 分支移到循环外：Dart 上小涨到 30 GB/s，但在 M5 Max 上单寄存器 acc |= v[k] 触发 NEON orr.16b 2 周期延迟链，反跌回 37.39 GB/s！',
    asmSnippet: [
      'ldr   q1, [x9], #16',
      'orr.16b v0, v1, v0   ; 单寄存器环依赖锁死吞吐！',
    ],
  },
  {
    id: 's7',
    label: 'S7 展开 8× (128B)',
    widthBytes: 128,
    depDepth: 'Tree depth 3 / iter',
    m3Gbps: 53.0,
    m5Gbps: 76.40,
    summary: '每轮吃 8 个 16B 向量（恰等于 M5 Max 1 个 128B 缓存行），用平衡树 (t0|t1)|(t2|t3) 把树高从 7 压到 3；Dart 瞬间翻倍到 53 GB/s。',
    asmSnippet: [
      'ldp q1, q2, [x9, #-64] ... (×4)',
      'orr tree depth=3 -> acc',
    ],
  },
  {
    id: 's8',
    label: 'S8–S9 去边界与中断',
    widthBytes: 128,
    depDepth: 'Tree depth 3 / iter',
    m3Gbps: 82.0,
    m5Gbps: 149.34,
    summary: '消除安全语言 8 次隐式越界检查（+48%！）+ 去掉 VM 安全点中断检查（+5%）；对应 Rust chunks_exact(64) 无 unsafe 自动消界直冲 149.05 GB/s。',
    asmSnippet: [
      '; 消除 v[i+0..7] 共 8 次 cmp + b.hs 越界检查',
      '; Rust safe chunks_exact(64) 实测 149.05 GB/s',
    ],
  },
  {
    id: 's10',
    label: 'S10 原生向量 + 8 累加器',
    widthBytes: 128,
    depDepth: '1 (8 路彻底打断跨轮依赖)',
    m3Gbps: 114.0,
    m5Gbps: 213.89,
    summary: '原生向量零 View 开销 + 8 个独立 NEON 累加器 v0..v7 配 4 条 ldp 双加载填满 128B 缓存行：Dart M3/iPhone 15 Pro 达 114 GB/s，Apple M5 Max 飙出 213.89 GB/s（标量 69.9×）！',
    asmSnippet: [
      'ldp q16, q17, [x9, #-64] ; orr v7,v16,v7 ; orr v6,v17,v6',
      'ldp q16, q17, [x9, #-32] ; orr v5,v16,v5 ; orr v4,v17,v4',
      'ldp q16, q17, [x9]       ; orr v3,v16,v3 ; orr v2,v17,v2',
      'ldp q16, q17, [x9, #32]  ; orr v1,v16,v1 ; orr v0,v17,v0',
    ],
  },
];

export function simulatePipeline(bytes, stepId = 's10', unalignedOffset = 0) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const n = arr.length;
  const off = Math.max(0, Math.min(15, unalignedOffset | 0));

  let firstBad = -1;
  for (let i = 0; i < n; i++) {
    if (arr[i] >= 0x80) {
      firstBad = i;
      break;
    }
  }

  let align = 1;
  if (stepId === 's2') align = 8;
  else if (['s3', 's4', 's5', 's6'].includes(stepId)) align = 16;
  else if (['s7', 's8', 's10'].includes(stepId)) align = stepId === 's10' ? 16 : 16;

  const headCount = stepId === 's10' || align === 1 || n < align ? 0 : Math.min(n, (-off) & (align - 1));
  const remAfterHead = n - headCount;
  const vectorWidth = (stepId === 's0' || stepId === 's1') ? 1 : (stepId === 's2' ? 8 : 16);
  const fullVectors = Math.floor(remAfterHead / vectorWidth);
  const tailStart = headCount + fullVectors * vectorWidth;
  const tailCount = n - tailStart;

  const blocks = [];
  for (let v = 0; v < fullVectors; v++) {
    const start = headCount + v * vectorWidth;
    const slice = arr.slice(start, start + vectorWidth);
    let orAll = 0;
    const badOffsets = [];
    for (let j = 0; j < slice.length; j++) {
      orAll |= slice[j];
      if (slice[j] >= 0x80) badOffsets.push(start + j);
    }
    const maskedHex = Array.from(slice, b => (b & 0x80).toString(16).toUpperCase().padStart(2, '0')).join('');
    blocks.push({
      vecIndex: v,
      accLane: ['s7', 's8', 's10'].includes(stepId) ? `v${v % 8}` : 'acc0',
      start,
      end: start + vectorWidth - 1,
      orHex: '0x' + orAll.toString(16).toUpperCase().padStart(2, '0'),
      highBitTripped: (orAll & 0x80) !== 0,
      badOffsets,
      maskedPreview: maskedHex.slice(0, 16) + (maskedHex.length > 16 ? '…' : ''),
    });
  }

  // Compute simulated op counts for this step on n bytes
  const iterVecs = ['s7', 's8', 's10'].includes(stepId) ? Math.ceil(fullVectors / 8) : fullVectors;
  const loads = headCount + tailCount + (stepId === 's10' ? Math.ceil(fullVectors / 2) : fullVectors);
  const branches = (stepId === 's0' ? n : (['s3', 's4', 's5'].includes(stepId) ? fullVectors + headCount + tailCount : 1));
  const boundsChecks = stepId === 's7' ? fullVectors : (['s8', 's10'].includes(stepId) ? 0 : (stepId === 's0' || stepId === 's1' ? n : fullVectors));

  const meta = SIMD_STEPS.find(s => s.id === stepId) || SIMD_STEPS[9];

  return {
    step: meta,
    length: n,
    offsetInBytes: stepId === 's10' ? 0 : off,
    isAscii: firstBad === -1,
    firstBad,
    headCount,
    fullVectors,
    tailStart,
    tailCount,
    blocks,
    metrics: {
      loads,
      loopIters: iterVecs + headCount + tailCount,
      branches,
      boundsChecks,
      cacheLines128B: Math.ceil((n + off) / 128),
    },
  };
}

// Real measured benchmarks on Apple M5 Max (18 cores, 128 GiB, L1D=128 KiB, L2=16 MiB, CacheLine=128 B)
// Plus author's M3 Air / iPhone 15 Pro / Haswell i5-4670K reference points
export const BENCH_DATA = {
  sizes: ['4K', '16K', '64K', '128K', '256K', '1M', '4M', '16M', '64M'],
  sizeBytes: [4096, 16384, 65536, 131072, 262144, 1048576, 4194304, 16777216, 67108864],
  cNeonM5Max: {
    s0_scal:  [2.13, 3.02, 3.05, 3.06, 3.04, 3.05, 2.94, 3.02, 2.95],
    s1_nobrn: [2.24, 2.28, 2.28, 2.28, 2.28, 2.27, 2.18, 2.27, 2.27],
    s2_swar:  [34.17, 36.17, 36.49, 36.68, 36.71, 36.71, 34.65, 35.26, 35.46],
    s3_lane:  [57.05, 68.90, 72.45, 72.06, 71.62, 71.95, 69.29, 69.81, 69.20],
    s4_anyT:  [58.14, 68.56, 71.78, 72.68, 71.99, 71.64, 69.15, 72.38, 71.62],
    s5_hoist: [57.86, 68.30, 69.73, 69.59, 70.45, 67.46, 66.72, 69.51, 70.23],
    s6_acc:   [44.79, 40.17, 37.39, 37.16, 36.81, 36.05, 36.25, 36.65, 36.74],
    s7_unr8:  [122.70, 87.80, 76.40, 74.87, 74.14, 72.18, 73.54, 72.57, 72.90],
    clangO3:  [174.34, 157.07, 149.34, 148.33, 144.77, 139.10, 124.48, 111.43, 103.15],
    s10_8acc: [203.09, 210.74, 213.89, 213.89, 147.37, 139.14, 122.53, 112.92, 101.39],
  },
  runtimesM5Max: {
    // 4K, 64K, 1M, 16M exact measurements
    labels: ['4K', '64K', '1M', '16M'],
    c_8acc:         [203.09, 213.89, 139.14, 112.92],
    node_simdutf:   [115.72, 175.17, 141.37, 115.16],
    rust_unroll8:   [179.04, 148.82, 138.90, 116.87],
    rust_stdlib:    [21.51, 36.58, 36.66, 36.60],
    node_u32_x4:    [19.21, 21.38, 21.54, 21.43],
    node_big64:     [4.28, 4.41, 4.61, 5.31],
    rust_iter_any:  [4.55, 4.59, 4.58, 4.57],
    node_scalar:    [2.99, 3.06, 3.06, 3.03],
  },
  crossChips: [
    { chip: 'Apple M5 Max (C NEON 8acc)', peak64K: 213.89, dram64M: 101.39, swar: 36.68, scalar: 3.06, note: '128 KiB L1D · 16 MiB L2 · 128B line' },
    { chip: 'Apple M5 Max (Node simdutf)', peak64K: 175.17, dram64M: 115.16, swar: 21.54, scalar: 3.06, note: 'node:buffer isAscii (C++/NEON)' },
    { chip: 'Apple M3 Air (Dart 3.14 S10)', peak64K: 114.0, dram64M: 70.0, swar: 17.0, scalar: 2.5, note: '原作者 Dart VM AOT 实测' },
    { chip: 'iPhone 15 Pro (Flutter S10)', peak64K: 114.0, dram64M: 68.0, swar: 16.5, scalar: 2.4, note: 'A17 Pro 移动端并肩 M3 Air' },
    { chip: 'Intel i5-4670K (Haswell S10)', peak64K: 40.0, dram64M: 21.0, swar: 11.0, scalar: 1.9, note: '2013 x86 SSE2/AVX2 21× 提升' },
  ],
};

// Interactive helper for M4 radar card: "1.1.1.1 is a palindrome" (nmrs WireGuard endianness bug)
export function simulateIpEndian(ipStr) {
  const parts = String(ipStr || '').trim().split('.').map(Number);
  if (parts.length !== 4 || parts.some(p => !Number.isInteger(p) || p < 0 || p > 255)) {
    return { valid: false, error: '请输入合法 IPv4（如 1.1.1.1 或 10.2.0.1）' };
  }
  const [a, b, c, d] = parts;
  const hostU32 = ((a << 24) | (b << 16) | (c << 8) | d) >>> 0;
  const leBytes = [d, c, b, a]; // little-endian memory layout of host-order u32
  const nmReadIp = leBytes.join('.');
  const isPalindrome = a === d && b === c;
  const neU32 = ((d << 24) | (c << 16) | (b << 8) | a) >>> 0; // on LE machine: u32::from_ne_bytes(octets)
  return {
    valid: true,
    inputIp: `${a}.${b}.${c}.${d}`,
    hostU32Hex: '0x' + hostU32.toString(16).toUpperCase().padStart(8, '0'),
    leMemBytes: leBytes.map(x => x.toString(16).toUpperCase().padStart(2, '0')).join(' '),
    nmReadIp,
    isPalindrome,
    bugHidden: isPalindrome,
    fixedNeHex: '0x' + neU32.toString(16).toUpperCase().padStart(8, '0'),
  };
}

export const RADAR_1200 = [
  {
    tag: '数学/CS双炸',
    title: 'OpenAI 预印本宣称证伪四维光滑庞加莱猜想；9/4 矩阵乘法论文竟无意解出 50 年电路下界',
    source: 'github.com/openai/math · New Scientist',
    detail: '12 月 4 日推上 openai/math 的预印本用 knot-bar sphere 与有理 skein lasagna module 构造异种四维球面 S^4（声称推翻 SPC4）；同日 New Scientist 爆出其“矩阵乘法指数 9/4”AI 论文顺手证出元素相异性布尔电路首个超线性下界 n(log n)^a，MIT Ryan Williams 称该洞自 70 年代起无人能破。',
  },
  {
    tag: '官方回应',
    title: 'Clay 数学研究所发布《Millennium Prize Problems Update》回应黎曼猜想 Lean 证明',
    source: 'claymath.org · 12/04',
    detail: 'CMI 正式点名 11 月 20 日 Levent Alpöge 的 1,700 万行形式化黎曼猜想证明与 9 月 Navier-Stokes 进展，强调千禧年大奖评定标准除机器验证外仍需人类数学共同体长期消化与严格理解。',
  },
  {
    tag: '形式化',
    title: 'José Valim 发布 Lynx：在 Elixir / Erlang 代码里直接内嵌 Lean 4 证明',
    source: 'Dashbit Blog · 12/01–12/05',
    detail: '直接在 ExUnit 中写 laws 与 ~LEAN""" 块，将真实 Erlang/Elixir 函数自动翻译成 Lean 核验证明：已验证 Erlang JSON 往返一致性、Elixir Task 不遗留邮箱残留消息，并抓出 Elixir 类型系统漏洞。',
  },
  {
    tag: 'AI 黑魔法',
    title: '零梯度把游戏引擎、光线追踪与量子模拟器直接编译进 MoE 模型的「冷门专家」权重',
    source: 'arXiv:2612.04520 · inweight.pages.dev',
    detail: 'DBOP 方法在 Qwen3.6-35B-A3B 仅改写 2–48 / 10,240 个校准零命中路由专家（注意力与 >98.8% 权重 bit-identical），正常文本 0/671,744 次误触发；特定正交路由信标一触发即执行 3 关游戏（76/80 状态转移精确）或光追（18.3 dB）。',
  },
  {
    tag: '端序盲区',
    title: '1.1.1.1 is a palindrome：回文测试掩盖 Pop!_OS 网络库 7 个月端序 Bug',
    source: 'cachebag.sh · Lobsters',
    detail: 'nmrs 把 u32::from(Ipv4Addr)（主机序）直接喂给期待网络序字节数组的 NetworkManager：1.1.1.1 与 8.8.8.8 字节反过来还是自己，直到 WireGuard 导入 10.2.0.1 变成 1.0.2.10 才东窗事发，改用 u32::from_ne_bytes(octets()) 根治。',
  },
  {
    tag: 'PQC 实扫',
    title: 'AreWePostQuantum 实扫 16,559 个站点：AI 公司 92% 已就绪，GitHub / Amazon 仍在裸奔',
    source: 'arewepostquantum.com · Grok PQC',
    detail: '全网 75% 已协商 X25519MLKEM768（OpenAI/Google/X/Discord 全绿），但 GitHub (41 F, x25519)、Wikipedia (43 F)、Amazon (47 F)、Netflix (40 F) 仍无 PQC 密钥交换；Grok Build 顺势推出 $1,000 PQC 迁移补贴。',
  },
  {
    tag: '浏览器套娃',
    title: 'Tinybrowser-in-Browser：19 MB tinybrowser.wasm 通过 /api/hop 直接在网页里画网页',
    source: 'tinybrowser.ericc.ch · HN #7',
    detail: '继昨天本机实跑 tinybrowser v0.0.16 后，作者放出的浏览器内 WASM 版今天冲上 HN #7（27 pts）：每个像素由 tinybrowser.wasm 自绘而非 iframe，HN 网友实测 Acid3 拿到 67/100。',
  },
  {
    tag: '安全 & 版权',
    title: 'YouTube 正式将纯 AI 生成音乐踢出订阅版税分成；G.Skill 官网疑遭劫持投毒',
    source: 'YouTube Blog · PCMag · HN Newest',
    detail: 'YouTube 宣布推出歌唱声线 likeness 侵权扫描并把 100% AI 曲目排除在订阅分成之外（把钱留给人类音乐人）；硬件厂商 G.Skill 官网今晨出现恶意软件劫持警报。',
  },
];
