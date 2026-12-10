// Pure-JS 1:1 implementation of the misa77 0.9.0 decompression formats (Light, Heavy, Entropy)
// plus Light-format compressor & step-by-step AArch64 NEON execution tracer.
// Reference spec & C++ kernels: welcome-to-the-sunny-side/misa77 (MIT License)

import { CODEBOOK_A, CODEBOOK_S, CODEBOOK_E } from "./misa77_codebooks.mjs";

export const FORMAT_LIGHT = 0;
export const FORMAT_HEAVY = 1;
export const FORMAT_ENTROPY = 2;

export const LIGHT_CONSTS = {
  smallLim: 32,
  hashtabLag: 32,
  disLim: 65536,
  minDis: 33,
  maxDis: 65568,
  minMatchLen: 4,
  maxMatchLen: 32,
  litLim: 7,
  literalSuffix: 32,
  redSlackNeon: 229, // 66 * 4 - 35 in aarch64.inc
};

export const HEAVY_CONSTS = {
  flagsA: 0x01,
  flagsS: 0x05,
  smallLim: 32,
  minDis: 33,
  literalSuffix: 32,
  decLiteralCopy: 16,
  maxSmallLen: 32,
  kGroup: 8,
};

export const ENTROPY_CONSTS = {
  flags: 0x02,
  prefixSize: 32,
  suffixSize: 48,
  rawSize: 80,
  smallLim: 128,
  blockSize: 1 << 18, // 262144
  cellSize: 1 << 12,  // 4096
  minDis: 32,
  initialDis: 32,
  maxStride: 32,
  payloadSplit: 12,
  maxCodeLen: 11,
  tableSize: 2048,
  firstNew: CODEBOOK_E.findIndex(([k]) => k === "N"),
  modeVanilla: 0,
  modeSub: 1,
  modeDelta: 2,
  modeSubDelta: 3,
  modeStored: 4,
};

// Measured locally on Apple M5 Max (single-thread, NEON assembly enabled, `misa bench -t 1` vs Python stdlib)
export const M5_MAX_INDEX_BENCH = {
  label: "Apple M5 Max 实测 · 5.29 MB 站点源码 (site/index.html)",
  rawBytes: 5293369,
  entries: [
    { name: "misa77 -1", cls: "light", compBytes: 2760831, ratio: 52.16, encMBs: 312, decMBs: 16913 },
    { name: "misa77 -2", cls: "light", compBytes: 2530242, ratio: 47.80, encMBs: 359, decMBs: 23105 },
    { name: "misa77 -3 ★", cls: "light", compBytes: 2484607, ratio: 46.94, encMBs: 157, decMBs: 23684 },
    { name: "misa77 -4", cls: "light", compBytes: 2314108, ratio: 43.72, encMBs: 106, decMBs: 21341 },
    { name: "misa77 -5", cls: "light", compBytes: 2181286, ratio: 41.21, encMBs: 22.5, decMBs: 18343 },
    { name: "misa77 -6", cls: "heavy", compBytes: 1818086, ratio: 34.35, encMBs: 5.43, decMBs: 15487 },
    { name: "misa77ec -11", cls: "entropy", compBytes: 1505789, ratio: 28.45, encMBs: 100, decMBs: 6924 },
    { name: "misa77ec -12", cls: "entropy", compBytes: 1399734, ratio: 26.44, encMBs: 18.5, decMBs: 7266 },
    { name: "misa77ec -13 ★", cls: "entropy", compBytes: 1353975, ratio: 25.58, encMBs: 5.52, decMBs: 6879 },
    { name: "zlib -9 (gzip)", cls: "ref", compBytes: 1899352, ratio: 35.88, encMBs: 60.0, decMBs: 1198.3 },
    { name: "bz2 -9", cls: "ref", compBytes: 1394163, ratio: 26.34, encMBs: 29.6, decMBs: 74.3 },
    { name: "lzma -6", cls: "ref", compBytes: 1284456, ratio: 24.27, encMBs: 6.8, decMBs: 159.2 },
  ],
};

// Official Intel i7-14650HX (@2.2GHz, Turbo off, pinned P-core) Silesia 212 MB benchmarks from README
export const INTEL_SILESIA_BENCH = {
  label: "Intel i7-14650HX (2.2GHz) · Silesia 212 MB (官方 README)",
  rawBytes: 211957760,
  entries: [
    { name: "misa77 -3 ★", cls: "light", compBytes: 90281695, ratio: 42.59, encMBs: 71.9, decMBs: 5909 },
    { name: "misa77 -6", cls: "heavy", compBytes: 68547139, ratio: 32.34, encMBs: 1.79, decMBs: 5334 },
    { name: "misa77ec -11", cls: "entropy", compBytes: 58034034, ratio: 27.38, encMBs: 33.1, decMBs: 2445 },
    { name: "misa77ec -13 ★", cls: "entropy", compBytes: 52607916, ratio: 24.82, encMBs: 1.39, decMBs: 2633 },
    { name: "lz4 1.11.0", cls: "ref", compBytes: 100298412, ratio: 47.32, encMBs: 383, decMBs: 2551 },
    { name: "lz4hc -12", cls: "ref", compBytes: 77258599, ratio: 36.45, encMBs: 7.80, decMBs: 2563 },
    { name: "zstd 1.5.7 -5", cls: "ref", compBytes: 62739496, ratio: 29.60, encMBs: 98.6, decMBs: 853 },
    { name: "zstd 1.5.7 -19", cls: "ref", compBytes: 52841070, ratio: 24.93, encMBs: 2.32, decMBs: 870 },
    { name: "libdeflate -12", cls: "ref", compBytes: 64668312, ratio: 30.51, encMBs: 3.08, decMBs: 599 },
    { name: "brotli -8", cls: "ref", compBytes: 57143812, ratio: 26.96, encMBs: 12.7, decMBs: 309 },
  ],
};

function readU16LE(u8, p) {
  return u8[p] | (u8[p + 1] << 8);
}

function readU24LE(u8, p) {
  return u8[p] | (u8[p + 1] << 8) | (u8[p + 2] << 16);
}

function readU32LE(u8, p) {
  return (u8[p] | (u8[p + 1] << 8) | (u8[p + 2] << 16) | (u8[p + 3] << 24)) >>> 0;
}

function readU56LE(u8, p) {
  let lo = readU32LE(u8, p);
  let hi = u8[p + 4] | (u8[p + 5] << 8) | (u8[p + 6] << 16);
  return hi * 4294967296 + lo;
}

function readU64LE(u8, p) {
  let lo = readU32LE(u8, p);
  let hi = readU32LE(u8, p + 4);
  return hi * 4294967296 + lo;
}

function writeU16LE(u8, p, v) {
  u8[p] = v & 0xff;
  u8[p + 1] = (v >>> 8) & 0xff;
}

function writeU64LE(u8, p, v) {
  let lo = v >>> 0;
  let hi = Math.floor(v / 4294967296) >>> 0;
  u8[p] = lo & 0xff;
  u8[p + 1] = (lo >>> 8) & 0xff;
  u8[p + 2] = (lo >>> 16) & 0xff;
  u8[p + 3] = (lo >>> 24) & 0xff;
  u8[p + 4] = hi & 0xff;
  u8[p + 5] = (hi >>> 8) & 0xff;
  u8[p + 6] = (hi >>> 16) & 0xff;
  u8[p + 7] = (hi >>> 24) & 0xff;
}

export function parseContainer(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (
    u8.length >= 6 &&
    u8[0] === 0x4d &&
    u8[1] === 0x53 &&
    u8[2] === 0x41 &&
    u8[3] === 0x37
  ) {
    return {
      hasContainer: true,
      version: u8[4],
      cflags: u8[5],
      stream: u8.subarray(6),
    };
  }
  return { hasContainer: false, version: null, cflags: null, stream: u8 };
}

// =============================================================================
// 1. LIGHT FORMAT (Levels 1..5, flags = 0x00)
// =============================================================================
export function decodeLight(stream, trace = false) {
  const u8 = stream instanceof Uint8Array ? stream : new Uint8Array(stream);
  if (u8.length < 8) throw new Error("Light: stream shorter than 8-byte header");
  const originalSize = readU56LE(u8, 0);
  const flags = u8[7];
  if (flags !== 0x00) throw new Error(`Light: invalid flags 0x${flags.toString(16)}`);

  if (originalSize <= LIGHT_CONSTS.smallLim) {
    if (u8.length < 8 + originalSize) throw new Error("Light: truncated small stream");
    const output = u8.slice(8, 8 + originalSize);
    return {
      format: "light",
      flags,
      originalSize,
      smallMode: true,
      literalSuffixCnt: originalSize,
      output,
      steps: [],
      zones: { pf: 0, fast: 0, chk: 0, ext: 0 },
      controlBytes: 0,
      literalBytes: 0,
    };
  }

  if (u8.length < 16) throw new Error("Light: truncated non-small header");
  const literalSuffixCnt = readU64LE(u8, 8);
  if (
    literalSuffixCnt < LIGHT_CONSTS.literalSuffix ||
    literalSuffixCnt > u8.length - 16 ||
    literalSuffixCnt > originalSize
  ) {
    throw new Error(`Light: invalid literal_suffix_cnt=${literalSuffixCnt}`);
  }

  const dst = new Uint8Array(originalSize);
  const loopLimit = originalSize - literalSuffixCnt;
  let control = 16;
  let literals = u8.length - literalSuffixCnt;
  const suffixStart = literals;
  let out = 0;

  const prefixEnd = Math.min(LIGHT_CONSTS.maxDis, loopLimit);
  const red = loopLimit > LIGHT_CONSTS.redSlackNeon ? loopLimit - LIGHT_CONSTS.redSlackNeon : 0;

  const steps = trace ? [] : null;
  const zones = { pf: 0, fast: 0, chk: 0, ext: 0 };

  while (control < literals) {
    const ctrlAt = control;
    const token = u8[control];
    let litLen = token >>> 5;
    const matchCode = token & 0x1f;
    const matchLen = matchCode + LIGHT_CONSTS.minMatchLen - 1;
    const disSmall = readU16LE(u8, control + 1);
    const dis = disSmall + LIGHT_CONSTS.minDis;
    control += 3;

    let isExt = false;
    if (litLen === 7) {
      let extra = u8[control++];
      litLen += extra;
      if (extra > 25) isExt = true;
      if (extra === 255) {
        while (u8[control] === 255) {
          litLen += 255;
          control++;
          if (control >= literals) throw new Error("Light: control overran literals in extra len");
        }
        litLen += u8[control++];
      }
    }

    if (litLen > literals) throw new Error("Light: literal underflow");
    if (out + litLen + LIGHT_CONSTS.minMatchLen > loopLimit) {
      throw new Error("Light: sequence exceeds loop_limit");
    }

    // Determine which AArch64 NEON path handles this token
    let zone = "fast";
    if (isExt || out >= red) zone = isExt ? "ext" : "chk";
    else if (out < prefixEnd) zone = "pf";
    zones[zone]++;

    literals -= litLen;
    const litAt = literals;
    for (let i = 0; i < litLen; i++) dst[out + i] = u8[literals + i];
    out += litLen;

    if (dis > out) throw new Error(`Light: invalid distance d=${dis} > out=${out}`);
    // Note: misa77 guarantees dis >= 33 and max_match_len == 32, so match copy NEVER self-overlaps!
    for (let i = 0; i < matchLen; i++) dst[out + i] = dst[out - dis + i];

    if (steps) {
      steps.push({
        idx: steps.length,
        ctrlAt,
        ctrlBytes: control - ctrlAt,
        litAt,
        litLen,
        matchLen,
        dis,
        outBefore: out - litLen,
        outAfter: out + matchLen,
        zone,
      });
    }
    out += matchLen;
  }

  if (out !== loopLimit) {
    throw new Error(`Light: out=${out} != loopLimit=${loopLimit}`);
  }
  dst.set(u8.subarray(suffixStart, suffixStart + literalSuffixCnt), out);

  return {
    format: "light",
    flags,
    originalSize,
    smallMode: false,
    literalSuffixCnt,
    controlBytes: control - 16,
    literalBytes: suffixStart - literals,
    pincerGap: literals - control,
    suffixStart,
    zones,
    steps,
    output: dst,
  };
}

// Pure-JS Light Encoder (faithful to light_blitz_cimpl.h: hash6 + lookahead + backwards ext + Pincer layout)
export function encodeLight(rawBytes) {
  const src = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);
  const n = src.length;
  if (n <= LIGHT_CONSTS.smallLim) {
    const out = new Uint8Array(8 + n);
    writeU64LE(out, 0, n);
    out[7] = 0x00;
    out.set(src, 8);
    return { encoded: out, smallMode: true, tokenCount: 0 };
  }

  const maxCap = 16 + n + Math.floor(n / 255) + 64;
  const dst = new Uint8Array(maxCap);
  writeU64LE(dst, 0, n);
  dst[7] = 0x00;
  let dlpos = 16;
  let drpos = maxCap;

  const matchEndLimit = n - LIGHT_CONSTS.literalSuffix;
  const hashtab = new Int32Array(65536).fill(-1);
  let lit = 0;
  let pos = 0;
  let hpos = 0;
  let missRun = 0;
  let candPos = 0, candLen = 0, candLst = 0;
  let tokenCount = 0;

  function hash4(p) {
    const v = (src[p] | (src[p + 1] << 8) | (src[p + 2] << 16) | (src[p + 3] << 24)) >>> 0;
    return ((Math.imul(v, 0x9e3779b1) >>> 16) & 0xffff);
  }

  while (pos + LIGHT_CONSTS.maxMatchLen <= matchEndLimit) {
    while (pos >= hpos + LIGHT_CONSTS.hashtabLag + 8) {
      for (let i = 0; i < 8; i++) {
        hashtab[hash4(hpos + i)] = hpos + i;
      }
      hpos += 8;
    }

    let lst = 0;
    let matchLen = 0;
    if (pos > LIGHT_CONSTS.hashtabLag) {
      const cand = hashtab[hash4(pos)];
      if (cand >= 0) {
        const d = pos - cand;
        if (d >= LIGHT_CONSTS.minDis && d <= LIGHT_CONSTS.maxDis) {
          let l = 0;
          while (l < LIGHT_CONSTS.maxMatchLen && src[pos + l] === src[cand + l]) l++;
          if (l >= LIGHT_CONSTS.minMatchLen) {
            lst = cand;
            matchLen = l;
          }
        }
      }
    }

    const posSafeBound = pos;
    let accept = matchLen >= 9;
    const pend = pos - lit;
    const fire = pend + 1 >= 6;

    if (!accept) {
      if (fire) {
        if (candLen !== 0 && (matchLen < 4 || candPos + candLen >= pos + matchLen)) {
          pos = candPos;
          lst = candLst;
          matchLen = candLen;
        }
        accept = matchLen >= 4;
      } else if (matchLen >= 4 && (candLen === 0 || pos + matchLen >= candPos + candLen)) {
        candPos = pos;
        candLen = matchLen;
        candLst = lst;
      }
    }

    if (accept) {
      while (pos > lit && lst > 0 && matchLen < LIGHT_CONSTS.maxMatchLen && src[pos - 1] === src[lst - 1]) {
        pos--;
        lst--;
        matchLen++;
      }
      const normMatchLen = matchLen - LIGHT_CONSTS.minMatchLen + 1;
      let litLen = pos - lit;
      const lrem = Math.min(7, litLen);
      dst[dlpos++] = ((lrem << 5) | normMatchLen) & 0xff;
      litLen -= lrem;

      const dis = pos - lst;
      const dbytes = dis - LIGHT_CONSTS.minDis;
      writeU16LE(dst, dlpos, dbytes);
      dlpos += 2;

      if (lrem === 7) {
        while (litLen >= 255) {
          dst[dlpos++] = 255;
          litLen -= 255;
        }
        dst[dlpos++] = litLen;
      }

      const litCnt = pos - lit;
      if (litCnt > 0) {
        drpos -= litCnt;
        dst.set(src.subarray(lit, pos), drpos);
      }

      pos += matchLen;
      lit = pos;
      if (pos < posSafeBound) pos = posSafeBound;
      candLen = 0;
      missRun = 0;
      tokenCount++;
    } else {
      pos += 2 + (missRun >>> 6);
      missRun++;
    }
  }

  const litStreamLen = maxCap - drpos;
  if (litStreamLen > 0) {
    dst.copyWithin(dlpos, drpos, maxCap);
    dlpos += litStreamLen;
  }
  const literalSuffixCnt = n - lit;
  writeU64LE(dst, 8, literalSuffixCnt);
  dst.set(src.subarray(lit, n), dlpos);
  dlpos += literalSuffixCnt;

  return { encoded: dst.subarray(0, dlpos), smallMode: false, tokenCount };
}

// =============================================================================
// 2. HEAVY FORMAT (Level 6, flags = 0x01 codebook_a | 0x05 codebook_s)
// =============================================================================
export function decodeHeavy(stream, trace = false) {
  const u8 = stream instanceof Uint8Array ? stream : new Uint8Array(stream);
  if (u8.length < 8) throw new Error("Heavy: stream < 8 bytes");
  const originalSize = readU56LE(u8, 0);
  const flags = u8[7];
  if (flags !== HEAVY_CONSTS.flagsA && flags !== HEAVY_CONSTS.flagsS) {
    throw new Error(`Heavy: invalid flags 0x${flags.toString(16)}`);
  }
  const cb = flags === HEAVY_CONSTS.flagsS ? CODEBOOK_S : CODEBOOK_A;

  if (originalSize <= HEAVY_CONSTS.smallLim) {
    if (u8.length < 8 + originalSize) throw new Error("Heavy: truncated small");
    return {
      format: "heavy",
      flags,
      codebookName: flags === HEAVY_CONSTS.flagsS ? "codebook_s" : "codebook_a",
      originalSize,
      smallMode: true,
      blocks: [],
      kindCounts: { L: 0, R: 0, S: 0, N: 0, F: 0 },
      bigCount: 0,
      steps: [],
      output: u8.slice(8, 8 + originalSize),
    };
  }

  const dst = new Uint8Array(originalSize);
  const outLim = originalSize - HEAVY_CONSTS.literalSuffix;
  let blockPos = 8;
  let out = 0;
  let repeatDis = null;

  const blocks = [];
  const kindCounts = { L: 0, R: 0, S: 0, N: 0, F: 0 };
  let bigCount = 0;
  const steps = trace ? [] : null;

  while (out < originalSize) {
    if (u8.length - blockPos < 9) throw new Error("Heavy: truncated block header");
    const tokCnt = readU24LE(u8, blockPos);
    const offCnt = readU24LE(u8, blockPos + 3);
    const litCnt = readU24LE(u8, blockPos + 6);
    if (u8.length - blockPos - 9 < tokCnt + offCnt + litCnt) {
      throw new Error("Heavy: block streams exceed input");
    }

    const cpStart = blockPos + 9;
    const cpEnd = cpStart + tokCnt;
    let op = cpEnd;
    const opEnd = op + offCnt;
    let lp = opEnd;
    const lpEnd = lp + litCnt;

    for (let idx = 0; idx < tokCnt; idx++) {
      const c = u8[cpStart + idx];
      const [k, lit, len] = cb[c];
      const ob = k === "S" ? 1 : k === "N" ? 2 : k === "F" ? 3 : 0;
      const isBig = lit > HEAVY_CONSTS.decLiteralCopy || len > HEAVY_CONSTS.maxSmallLen;
      kindCounts[k]++;
      if (isBig) bigCount++;

      if (lit > lpEnd - lp || ob > opEnd - op) throw new Error("Heavy: token stream overrun");
      if (out > outLim || lit + len > outLim - out) throw new Error("Heavy: token exceeds outLim");

      const outBefore = out;
      for (let i = 0; i < lit; i++) dst[out + i] = u8[lp + i];
      out += lit;
      lp += lit;

      let v = 0;
      if (ob > 0) {
        for (let i = 0; i < ob; i++) v |= u8[op + i] << (8 * i);
        op += ob;
        repeatDis = v + HEAVY_CONSTS.minDis;
      }

      if (len > 0) {
        if (repeatDis === null || repeatDis > out) {
          throw new Error(`Heavy: invalid match dis=${repeatDis} at out=${out}`);
        }
        for (let i = 0; i < len; i++) dst[out + i] = dst[out - repeatDis + i];
        out += len;
      }

      if (steps && steps.length < 300) {
        steps.push({
          idx: steps.length,
          block: blocks.length,
          cmd: c,
          kind: k,
          lit,
          len,
          ob,
          dis: len > 0 ? repeatDis : null,
          isBig,
          outBefore,
          outAfter: out,
        });
      }
    }

    if (lp > lpEnd || op !== opEnd) throw new Error("Heavy: stream cursor mismatch");
    const trailing = lpEnd - lp;
    if (trailing > originalSize - out) throw new Error("Heavy: trailing literals overrun");
    for (let i = 0; i < trailing; i++) dst[out + i] = u8[lp + i];
    out += trailing;

    blocks.push({
      blockIdx: blocks.length,
      tokCnt,
      offCnt,
      litCnt,
      trailing,
      outEnd: out,
    });
    blockPos = lpEnd;
  }

  if (blockPos !== u8.length) throw new Error("Heavy: leftover bytes after blocks");

  return {
    format: "heavy",
    flags,
    codebookName: flags === HEAVY_CONSTS.flagsS ? "codebook_s" : "codebook_a",
    originalSize,
    smallMode: false,
    blocks,
    kindCounts,
    bigCount,
    steps,
    output: dst,
  };
}

// =============================================================================
// 3. ENTROPY FORMAT (Levels 11..13, flags = 0x02)
// =============================================================================
const REVERSED_11 = (() => {
  const r = new Uint16Array(2048);
  for (let i = 0; i < 2048; i++) {
    let v = 0;
    for (let b = 0; b < 11; b++) v |= ((i >> b) & 1) << (10 - b);
    r[i] = v;
  }
  return r;
})();

export function parseHuffmanTable(src, offset) {
  if (offset >= src.length) throw new Error("Huffman: empty table");
  const kind = src[offset];
  const lens = new Uint8Array(256);
  let pos = offset + 1;

  if (kind === 0) {
    if (src.length - pos < 128) throw new Error("Huffman: truncated flat table");
    for (let a = 0; a < 128; a++) {
      const b = src[pos + a];
      lens[2 * a] = b & 15;
      lens[2 * a + 1] = b >>> 4;
    }
    pos += 128;
  } else if (kind === 1) {
    if (src.length - pos < 32) throw new Error("Huffman: truncated sparse bitmap");
    let present = 0;
    for (let k = 0; k < 32; k++) {
      let m = src[pos + k];
      while (m) {
        present++;
        m &= m - 1;
      }
    }
    const nibBytes = (present + 1) >>> 1;
    if (src.length - pos < 32 + nibBytes) throw new Error("Huffman: truncated sparse nibbles");
    const nibs = new Uint8Array(present);
    for (let i = 0; i < nibBytes; i++) {
      const b = src[pos + 32 + i];
      nibs[2 * i] = b & 15;
      if (2 * i + 1 < present) nibs[2 * i + 1] = b >>> 4;
    }
    let idx = 0;
    for (let k = 0; k < 32; k++) {
      let m = src[pos + k];
      for (let b = 0; b < 8; b++) {
        if ((m >>> b) & 1) lens[8 * k + b] = nibs[idx++];
      }
    }
    pos += 32 + nibBytes;
  } else {
    throw new Error(`Huffman: unknown table kind ${kind}`);
  }

  return { kind, tableBytes: pos - offset, lens };
}

export function buildHuffmanLUT(lens) {
  const table = new Uint16Array(2048);
  const byLen = Array.from({ length: 16 }, () => []);
  let used = 0;
  let totalSyms = 0;
  for (let a = 0; a < 256; a++) {
    const l = lens[a];
    if (l > 0) {
      if (l > 11) throw new Error(`Huffman: code len ${l} > 11`);
      byLen[l].push(a);
      used += 1 << (11 - l);
      totalSyms++;
    }
  }

  if (used !== 2048) {
    if (totalSyms === 1 && byLen[1].length === 1) {
      const entry = 1 | (byLen[1][0] << 8);
      table.fill(entry);
      return table;
    }
    throw new Error(`Huffman: incomplete code space used=${used}`);
  }

  let code = 0;
  let size = 1;
  for (let l = 1; l <= 11; l++) {
    table.copyWithin(size, 0, size);
    size *= 2;
    code <<= 1;
    const shift = 11 - l;
    for (const a of byLen[l]) {
      table[REVERSED_11[code] >>> shift] = l | (a << 8);
      code++;
    }
  }
  return table;
}

export function decodeHuffmanStream(src, start, size, plainSize, captureSample = false) {
  const { kind, tableBytes, lens } = parseHuffmanTable(src, start);
  const lut = buildHuffmanLUT(lens);
  const payloadStart = start + tableBytes;
  const payloadEnd = start + size;
  const split = ENTROPY_CONSTS.payloadSplit;
  const sizeFields = (split - 1) * 2;
  if (payloadEnd - payloadStart < sizeFields) throw new Error("Huffman: truncated split sizes");
  const fieldsPos = payloadEnd - sizeFields;

  const p = new Int32Array(split);
  const strEnd = new Int32Array(split);
  const bits = new BigUint64Array(split);
  const MASK64 = 0xffffffffffffffffn;
  const MARKER = 1n << 63n;

  function load64(idx) {
    let v = 0n;
    const lim = Math.min(8, payloadEnd - idx);
    for (let i = 0; i < lim; i++) {
      v |= BigInt(src[idx + i]) << BigInt(8 * i);
    }
    return v;
  }

  function clz64(val) {
    if (val === 0n) return 64;
    return 64 - val.toString(2).length;
  }

  let at = payloadStart;
  for (let k = 0; k < split; k++) {
    p[k] = at;
    bits[k] = (load64(at) | MARKER) & MASK64;
    if (k + 1 < split) {
      const sz = readU16LE(src, fieldsPos + 2 * k);
      if (sz > fieldsPos - at) throw new Error("Huffman: split size exceeds payload");
      at += sz;
    }
    strEnd[k] = k + 1 < split ? at : fieldsPos;
  }

  const out = new Uint8Array(plainSize);
  const sampleEvents = captureSample ? [] : null;
  let j = 0;

  while (j < plainSize) {
    const k = j % split;
    const e = lut[Number(bits[k] & 2047n)];
    const len = e & 63;
    const sym = e >>> 8;
    const prevBits = bits[k];
    bits[k] >>= BigInt(len);
    out[plainSize - 1 - j] = sym;

    if (sampleEvents && sampleEvents.length < 36) {
      sampleEvents.push({
        j,
        streamIdx: k,
        outPos: plainSize - 1 - j,
        len,
        sym,
        bitsHex: prevBits.toString(16).padStart(16, "0"),
        clzAfter: clz64(bits[k]),
      });
    }

    // Exact match to `huffman_decoder.h` marker-bit clz refill every symbol (or round)
    const lz = clz64(bits[k]);
    p[k] += lz >>> 3;
    if (p[k] > payloadEnd) throw new Error("Huffman: bitstring pointer past end");
    bits[k] = ((load64(p[k]) | MARKER) >> BigInt(lz & 7)) & MASK64;
    j++;
  }

  for (let k = 0; k < split; k++) {
    const usedLast = clz64(bits[k]) !== 0 ? 1 : 0;
    if (p[k] + usedLast !== strEnd[k]) {
      throw new Error(`Huffman: bitstring ${k} ended at ${p[k] + usedLast}, expected ${strEnd[k]}`);
    }
  }

  return {
    out,
    meta: {
      tableKind: kind === 0 ? "flat" : "sparse",
      tableBytes,
      activeSymbols: lens.reduce((acc, v) => acc + (v > 0 ? 1 : 0), 0),
      splitSizes: Array.from({ length: split }, (_, k) =>
        strEnd[k] - (k === 0 ? payloadStart : strEnd[k - 1])
      ),
      lens: Array.from(lens),
      sampleEvents,
    },
  };
}

function checkFlagsCount(buf, bits, expectedOnes) {
  const bytes = Math.ceil(bits / 8);
  if ((bits & 7) !== 0 && (buf[bytes - 1] >>> (bits & 7)) !== 0) return false;
  let ones = 0;
  for (let i = 0; i < bytes; i++) {
    let v = buf[i];
    while (v) {
      ones++;
      v &= v - 1;
    }
  }
  return ones === expectedOnes;
}

export function decodeEntropy(stream, trace = false) {
  const u8 = stream instanceof Uint8Array ? stream : new Uint8Array(stream);
  if (u8.length < 8) throw new Error("Entropy: stream < 8 bytes");
  const originalSize = readU56LE(u8, 0);
  const flags = u8[7];
  if (flags !== ENTROPY_CONSTS.flags) {
    throw new Error(`Entropy: invalid flags 0x${flags.toString(16)}`);
  }

  if (originalSize <= ENTROPY_CONSTS.smallLim) {
    if (u8.length < 8 + originalSize) throw new Error("Entropy: truncated small");
    return {
      format: "entropy",
      flags,
      originalSize,
      smallMode: true,
      blocks: [],
      output: u8.slice(8, 8 + originalSize),
    };
  }

  if (u8.length < 8 + ENTROPY_CONSTS.rawSize) throw new Error("Entropy: missing raw prefix/suffix");
  const pend = u8.length - ENTROPY_CONSTS.rawSize;
  const dst = new Uint8Array(originalSize);
  dst.set(u8.subarray(pend, pend + ENTROPY_CONSTS.prefixSize), 0);

  let p = 8;
  let out = ENTROPY_CONSTS.prefixSize;
  const bodyEnd = originalSize - ENTROPY_CONSTS.suffixSize;
  let r0 = -ENTROPY_CONSTS.initialDis;
  const blocks = [];
  const STREAM_NAMES = ["s_cmd", "s_lit", "s_o1", "s_o2l", "s_o2h", "s_o3l", "s_o3m", "s_o3h", "s_f1", "s_f2"];

  while (out < bodyEnd) {
    const len =
      Math.min((Math.floor(out / ENTROPY_CONSTS.blockSize) + 1) * ENTROPY_CONSTS.blockSize, bodyEnd) - out;
    if (p >= pend) throw new Error("Entropy: unexpected block EOF");

    const mode = u8[p];
    if (mode & ENTROPY_CONSTS.modeStored) {
      if (mode !== ENTROPY_CONSTS.modeStored || pend - p < 1 + len) {
        throw new Error("Entropy: invalid stored block");
      }
      dst.set(u8.subarray(p + 1, p + 1 + len), out);
      blocks.push({ blockIdx: blocks.length, mode, modeName: "STORED", len, streams: [] });
      p += 1 + len;
      out += len;
      continue;
    }

    if (pend - p < 18) throw new Error("Entropy: truncated coded block header");
    const cmdCnt = readU24LE(u8, p + 1);
    const litCnt = readU24LE(u8, p + 4);
    const o1Cnt = readU24LE(u8, p + 7);
    const o2Cnt = readU24LE(u8, p + 10);
    const o3Cnt = readU24LE(u8, p + 13);
    const coded = readU16LE(u8, p + 16);
    p += 18;

    const wideCnt = o2Cnt + o3Cnt;
    const offCnt = o1Cnt + wideCnt;
    if (
      cmdCnt < 1 ||
      cmdCnt > len ||
      litCnt > len ||
      offCnt > cmdCnt ||
      3 * offCnt > len ||
      mode > ENTROPY_CONSTS.modeSubDelta ||
      (coded >>> 10) !== 0
    ) {
      throw new Error(`Entropy: malformed coded header mode=${mode} cmd=${cmdCnt}`);
    }

    const bs = out;
    const be = bs + len;
    let strides = null;
    if (mode & ENTROPY_CONSTS.modeDelta) {
      const cells = Math.floor((be - 1) / ENTROPY_CONSTS.cellSize) - Math.floor(bs / ENTROPY_CONSTS.cellSize) + 1;
      if (pend - p < cells) throw new Error("Entropy: truncated strides");
      strides = Array.from(u8.subarray(p, p + cells));
      for (const s of strides) {
        if (s > ENTROPY_CONSTS.maxStride) throw new Error(`Entropy: invalid stride ${s}`);
      }
      p += cells;
    }

    const plainSizes = [
      cmdCnt,
      litCnt,
      o1Cnt,
      o2Cnt,
      o2Cnt,
      o3Cnt,
      o3Cnt,
      o3Cnt,
      Math.ceil(offCnt / 8),
      Math.ceil(wideCnt / 8),
    ];

    const storedSizes = plainSizes.slice();
    for (let s = 0; s < 10; s++) {
      if ((coded >>> s) & 1) {
        if (plainSizes[s] === 0 || pend - p < 3) throw new Error("Entropy: invalid coded stream size");
        storedSizes[s] = readU24LE(u8, p);
        p += 3;
      }
    }

    const decodedStreams = [];
    const streamDetails = [];
    for (let s = 0; s < 10; s++) {
      if (pend - p < storedSizes[s]) throw new Error(`Entropy: stream ${s} truncated`);
      const isHuf = Boolean((coded >>> s) & 1);
      if (isHuf) {
        const res = decodeHuffmanStream(u8, p, storedSizes[s], plainSizes[s], trace && blocks.length === 0 && s <= 1);
        decodedStreams.push(res.out);
        streamDetails.push({
          name: STREAM_NAMES[s],
          plainBytes: plainSizes[s],
          storedBytes: storedSizes[s],
          huffman: true,
          meta: res.meta,
        });
      } else {
        decodedStreams.push(u8.subarray(p, p + storedSizes[s]));
        streamDetails.push({
          name: STREAM_NAMES[s],
          plainBytes: plainSizes[s],
          storedBytes: storedSizes[s],
          huffman: false,
          meta: null,
        });
      }
      p += storedSizes[s];
    }

    if (!checkFlagsCount(decodedStreams[8], offCnt, wideCnt)) {
      throw new Error("Entropy: s_f1 popcount mismatch");
    }
    if (!checkFlagsCount(decodedStreams[9], wideCnt, o3Cnt)) {
      throw new Error("Entropy: s_f2 popcount mismatch");
    }

    const sCmd = decodedStreams[0];
    let nCount = 0;
    for (let i = 0; i < cmdCnt; i++) {
      if (sCmd[i] >= ENTROPY_CONSTS.firstNew) nCount++;
    }
    if (nCount !== offCnt) throw new Error(`Entropy: N-cmds=${nCount} != offCnt=${offCnt}`);

    // Merge 10-plane offsets (s_o1, s_o2l/h, s_o3l/m/h, s_f1, s_f2) -> negated distances
    const three = new Uint32Array(o3Cnt);
    for (let i = 0; i < o3Cnt; i++) {
      three[i] = decodedStreams[5][i] | (decodedStreams[6][i] << 8) | (decodedStreams[7][i] << 16);
    }
    const wide = new Uint32Array(wideCnt);
    let taken = 0;
    for (let i = 0; i < wideCnt; i++) {
      const bit = (decodedStreams[9][i >>> 3] >>> (i & 7)) & 1;
      const narrow = decodedStreams[3][i - taken] | (decodedStreams[4][i - taken] << 8);
      wide[i] = bit ? three[taken] : narrow;
      taken += bit;
    }
    const offNeg = new Int32Array(offCnt);
    taken = 0;
    for (let i = 0; i < offCnt; i++) {
      const bit = (decodedStreams[8][i >>> 3] >>> (i & 7)) & 1;
      const narrow = decodedStreams[2][i - taken];
      const v = bit ? wide[taken] : narrow;
      taken += bit;
      offNeg[i] = -(v + ENTROPY_CONSTS.minDis);
    }

    // Run commands (with optional SUB mode)
    const sLit = decodedStreams[1];
    const isSub = Boolean(mode & ENTROPY_CONSTS.modeSub);
    let lp = 0;
    let offIdx = 0;
    let curOut = out;
    const blockOutEnd = out + len;
    const cmdTrace = trace && blocks.length === 0 ? [] : null;

    for (let ci = 0; ci < cmdCnt; ci++) {
      if (curOut >= blockOutEnd) throw new Error("Entropy: command past block end");
      const c = sCmd[ci];
      const [kind, litLen, matchLen] = CODEBOOK_E[c];
      const r0Start = r0;

      for (let i = 0; i < litLen; i++) {
        let val = sLit[lp + i];
        if (isSub) val = (val + dst[curOut + i + r0Start]) & 0xff;
        dst[curOut + i] = val;
      }
      lp += litLen;

      if (c >= ENTROPY_CONSTS.firstNew) {
        r0 = offNeg[offIdx++];
      }
      const matchPos = curOut + litLen;
      if (matchLen > 0) {
        if (matchPos + r0 < 0) throw new Error("Entropy: match before dst[0]");
        for (let i = 0; i < matchLen; i++) {
          dst[matchPos + i] = dst[matchPos + i + r0];
        }
      }
      if (cmdTrace && cmdTrace.length < 180) {
        cmdTrace.push({
          ci,
          c,
          kind,
          litLen,
          matchLen,
          dis: -r0,
          subUsed: isSub && litLen > 0,
          outBefore: curOut,
          outAfter: curOut + litLen + matchLen,
        });
      }
      curOut += litLen + matchLen;
    }

    if (curOut !== blockOutEnd || lp !== litCnt) {
      throw new Error(`Entropy: block end mismatch curOut=${curOut} vs ${blockOutEnd}, lp=${lp} vs ${litCnt}`);
    }

    // Reverse DELTA encoding per 4 KiB cell
    if (strides) {
      const c0 = Math.floor(bs / ENTROPY_CONSTS.cellSize);
      for (let c = c0; c * ENTROPY_CONSTS.cellSize < be; c++) {
        const stride = strides[c - c0];
        if (stride === 0) continue;
        const b = Math.max(bs, c * ENTROPY_CONSTS.cellSize);
        const e = Math.min(be, (c + 1) * ENTROPY_CONSTS.cellSize);
        for (let i = b; i < e; i++) {
          dst[i] = (dst[i] + dst[i - stride]) & 0xff;
        }
      }
    }

    const modeNames = ["VANILLA", "SUB", "DELTA", "SUB+DELTA"];
    blocks.push({
      blockIdx: blocks.length,
      mode,
      modeName: modeNames[mode] || `MODE_${mode}`,
      len,
      cmdCnt,
      litCnt,
      o1Cnt,
      o2Cnt,
      o3Cnt,
      codedMask: coded,
      strides,
      streams: streamDetails,
      offSample: Array.from(offNeg.subarray(0, Math.min(32, offNeg.length)), (x) => -x),
      cmdTrace,
    });
    out += len;
  }

  if (p !== pend) throw new Error(`Entropy: cursor ${p} != pend ${pend}`);
  dst.set(u8.subarray(u8.length - ENTROPY_CONSTS.suffixSize), bodyEnd);

  return {
    format: "entropy",
    flags,
    originalSize,
    smallMode: false,
    prefixBytes: dst.slice(0, ENTROPY_CONSTS.prefixSize),
    suffixBytes: dst.slice(originalSize - ENTROPY_CONSTS.suffixSize),
    blocks,
    output: dst,
  };
}

export function decompressAuto(bytes, trace = false) {
  const parsed = parseContainer(bytes);
  const s = parsed.stream;
  if (s.length < 8) throw new Error("Stream shorter than 8 bytes");
  const fmt = s[7] & 0x03;
  let res;
  if (fmt === FORMAT_LIGHT) res = decodeLight(s, trace);
  else if (fmt === FORMAT_HEAVY) res = decodeHeavy(s, trace);
  else if (fmt === FORMAT_ENTROPY) res = decodeEntropy(s, trace);
  else throw new Error(`Invalid format id=${fmt}`);
  res.container = parsed.hasContainer ? { version: parsed.version, cflags: parsed.cflags } : null;
  res.compressedBytes = bytes.length;
  return res;
}
