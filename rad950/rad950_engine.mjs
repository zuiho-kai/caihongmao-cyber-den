/**
 * RAD950 Protocol, Physical Layer & (184, 78) PEG LDPC Engine
 * Ported directly from urad950 (MIT) & docs/rad950-spec.md.
 */

export const K_BITS = 78;
export const M_CHECKS = 106;
export const N_BITS = 184;
export const MID_ROW = 53;
export const N_EDGES = 525;

export const N_SYMBOLS = 110;
export const N_SYNC_SYMS = 18;
export const N_DATA_SYMS = 92;
export const INTERLEAVE_STRIDE = 37;
export const SYMBOL_MS = 80;
export const RAMP_MS = 10;
export const DEFAULT_SPACING_HZ = 50;

export const S0 = [0, 3, 0, 1, 3, 2];
export const S1 = [3, 0, 3, 2, 0, 1];
export const S2 = [3, 1, 0, 2, 3, 0];
export const GRAY_ENCODE = [0, 1, 3, 2]; // dibit -> tone: 00->0, 01->1, 10->3, 11->2
export const GRAY_DECODE = [0, 1, 3, 2]; // tone -> dibit: 0->00, 1->01, 2->11, 3->10
export const SUBCHANNELS_HZ = [600, 825, 1050, 1275, 1500, 1725, 1950, 2175];

export const BANDS = {
  "10m": { name: "10 m", freqMHz: 28.078, secondary: [28.082, 28.120, 28.180], rdvMin: ":00–:04", pwrW: 2.78, harmDb: -42.4 },
  "12m": { name: "12 m", freqMHz: 24.919, secondary: [24.923], rdvMin: ":15–:19", pwrW: 2.18, harmDb: -29.0 },
  "15m": { name: "15 m", freqMHz: 21.078, secondary: [21.082], rdvMin: ":30–:34", pwrW: 1.06, harmDb: -28.0 },
  "17m": { name: "17 m", freqMHz: 18.104, secondary: [18.108], rdvMin: ":45–:49", pwrW: 1.16, harmDb: -14.0 },
};

export const CRC14_POLY = 0x2757;
export const GRID_UNKNOWN = 32400;
export const GRID_MAX = 32399;
export const CALLSIGN_MAX_RAW = 37 * 36 * 10 * 27 * 27 * 27 - 1; // 262,177,559

export const MSG_ROWS = [
  [17, 44, 79, 97], [6, 31, 66, 89], [28, 48, 59, 73], [11, 38, 56, 84], [24, 40, 91, 102], [4, 14, 22, 50],
  [61, 69, 81, 92], [2, 36, 64, 77], [8, 41, 52, 75], [13, 33, 70, 99], [27, 87, 96, 105], [3, 10, 46, 93], [19, 74, 83, 100],
  [34, 42, 58, 94], [16, 29, 39, 68], [21, 32, 62, 86], [23, 54, 65, 72], [49, 67, 78, 103], [7, 12, 63, 104],
  [47, 55, 90, 98], [5, 37, 95, 101], [15, 35, 82, 88], [1, 25, 30, 57], [43, 51, 71, 85], [20, 57, 76, 80], [0, 9, 18, 60],
  [26, 45, 49, 70], [20, 46, 53, 102], [62, 67, 83, 94], [0, 33, 39, 101], [4, 27, 34, 55], [13, 28, 66, 76],
  [12, 17, 54, 92], [30, 37, 47, 51], [11, 15, 32, 52], [7, 24, 35, 48], [64, 68, 71, 90], [2, 6, 60, 85], [40, 65, 79, 86],
  [10, 23, 29, 99], [21, 41, 81, 96], [3, 58, 91, 97], [16, 25, 42, 61], [8, 26, 84, 98], [1, 72, 88, 103],
  [5, 44, 77, 105], [19, 22, 38, 59], [9, 31, 45, 63], [18, 56, 75, 93], [43, 74, 80, 104], [50, 69, 73, 95], [14, 78, 87, 100],
  [36, 53, 89, 97], [25, 38, 44, 82], [12, 30, 73, 86], [9, 27, 68, 82], [59, 63, 88, 98], [2, 47, 70, 75],
  [4, 29, 36, 62], [33, 43, 65, 96], [14, 26, 58, 72], [17, 52, 67, 101], [32, 48, 92, 105], [7, 18, 42, 50], [16, 37, 66, 104],
  [21, 60, 78, 90], [31, 41, 54, 100], [11, 34, 45, 80], [10, 69, 79, 83], [1, 13, 55, 81], [8, 28, 71, 102],
  [5, 23, 61, 74], [39, 51, 77, 94], [24, 76, 84, 87], [40, 56, 89, 99], [15, 49, 57, 64], [3, 19, 95, 103], [0, 22, 66, 91],
];

function buildGraph() {
  const counts = new Uint16Array(M_CHECKS);
  for (let c = 0; c < K_BITS; c++) {
    for (let k = 0; k < 4; k++) counts[MSG_ROWS[c][k]]++;
  }
  counts[0]++;
  counts[MID_ROW]++;
  counts[M_CHECKS - 1]++;
  for (let p = 1; p < M_CHECKS; p++) {
    counts[p - 1]++;
    counts[p]++;
  }
  const offsets = new Uint16Array(M_CHECKS + 1);
  for (let r = 0; r < M_CHECKS; r++) offsets[r + 1] = offsets[r] + counts[r];
  const cur = new Uint16Array(offsets.subarray(0, M_CHECKS));
  const cols = new Uint8Array(N_EDGES);

  for (let c = 0; c < K_BITS; c++) {
    for (let k = 0; k < 4; k++) {
      const r = MSG_ROWS[c][k];
      cols[cur[r]++] = c;
    }
  }
  for (const r of [0, MID_ROW, M_CHECKS - 1]) cols[cur[r]++] = K_BITS;
  for (let p = 1; p < M_CHECKS; p++) {
    const col = K_BITS + p;
    cols[cur[p - 1]++] = col;
    cols[cur[p]++] = col;
  }

  // Also precompute variable-to-check adjacency for Tanner graph visualization
  const varChecks = Array.from({ length: N_BITS }, () => []);
  for (let r = 0; r < M_CHECKS; r++) {
    for (let e = offsets[r]; e < offsets[r + 1]; e++) {
      varChecks[cols[e]].push(r);
    }
  }
  return { offsets, cols, varChecks };
}

export const GRAPH = buildGraph();

export function encodeCallsign(str) {
  const s = (str || "").trim().toUpperCase();
  if (!s.length || s.length > 6) return null;
  if (!/^[A-Z0-9]+$/.test(s)) return null;
  const len = s.length;
  const slots = [" ", " ", " ", " ", " ", " "];
  let placed = false;
  for (let dPos = Math.min(len, 3) - 1; dPos >= 1; dPos--) {
    const ch = s[dPos];
    if (ch >= "0" && ch <= "9" && len - 1 - dPos <= 3) {
      let allLetters = true;
      for (let i = dPos + 1; i < len; i++) {
        if (s[i] < "A" || s[i] > "Z") {
          allLetters = false;
          break;
        }
      }
      if (allLetters) {
        const shift = 2 - dPos;
        for (let i = 0; i < len; i++) slots[shift + i] = s[i];
        placed = true;
        break;
      }
    }
  }
  if (!placed) return null;

  const valC0 = (c) => (c === " " ? 0 : c >= "A" && c <= "Z" ? 1 + c.charCodeAt(0) - 65 : 27 + c.charCodeAt(0) - 48);
  const valC1 = (c) => (c >= "A" && c <= "Z" ? c.charCodeAt(0) - 65 : c >= "0" && c <= "9" ? 26 + c.charCodeAt(0) - 48 : -1);
  const valC2 = (c) => (c >= "0" && c <= "9" ? c.charCodeAt(0) - 48 : -1);
  const valSuf = (c) => (c === " " ? 0 : c >= "A" && c <= "Z" ? 1 + c.charCodeAt(0) - 65 : -1);

  const c0 = valC0(slots[0]);
  const c1 = valC1(slots[1]);
  const c2 = valC2(slots[2]);
  const c3 = valSuf(slots[3]);
  const c4 = valSuf(slots[4]);
  const c5 = valSuf(slots[5]);
  if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0 || c4 < 0 || c5 < 0) return null;
  return ((((c0 * 36 + c1) * 10 + c2) * 27 + c3) * 27 + c4) * 27 + c5;
}

export function decodeCallsign(raw) {
  if (raw < 0 || raw > CALLSIGN_MAX_RAW) return null;
  let v = raw >>> 0;
  const c5 = v % 27; v = Math.floor(v / 27);
  const c4 = v % 27; v = Math.floor(v / 27);
  const c3 = v % 27; v = Math.floor(v / 27);
  const c2 = v % 10; v = Math.floor(v / 10);
  const c1 = v % 36; v = Math.floor(v / 36);
  const c0 = v;

  const chC0 = (x) => (x === 0 ? " " : x <= 26 ? String.fromCharCode(64 + x) : String.fromCharCode(48 + x - 27));
  const chC1 = (x) => (x <= 25 ? String.fromCharCode(65 + x) : String.fromCharCode(48 + x - 26));
  const chSuf = (x) => (x === 0 ? " " : String.fromCharCode(64 + x));

  return [chC0(c0), chC1(c1), String.fromCharCode(48 + c2), chSuf(c3), chSuf(c4), chSuf(c5)].join("").trim();
}

export function encodeGrid4(g) {
  const s = (g || "").trim().toUpperCase();
  if (s.length !== 4) return null;
  const f0 = s.charCodeAt(0) - 65;
  const f1 = s.charCodeAt(1) - 65;
  const d0 = s.charCodeAt(2) - 48;
  const d1 = s.charCodeAt(3) - 48;
  if (f0 < 0 || f0 > 17 || f1 < 0 || f1 > 17 || d0 < 0 || d0 > 9 || d1 < 0 || d1 > 9) return null;
  return ((f0 * 18 + f1) * 10 + d0) * 10 + d1;
}

export function decodeGrid4(v) {
  if (v < 0 || v > GRID_MAX) return null;
  const d1 = v % 10;
  const d0 = Math.floor(v / 10) % 10;
  const f1 = Math.floor(v / 100) % 18;
  const f0 = Math.floor(v / 1800);
  return String.fromCharCode(65 + f0, 65 + f1, 48 + d0, 48 + d1);
}

export function gridToLatLon(grid) {
  const s = (grid || "").trim().toUpperCase();
  if (!/^[A-R]{2}[0-9]{2}$/.test(s)) return null;
  const f0 = s.charCodeAt(0) - 65;
  const f1 = s.charCodeAt(1) - 65;
  const d0 = s.charCodeAt(2) - 48;
  const d1 = s.charCodeAt(3) - 48;
  const lon = f0 * 20 + d0 * 2 - 180 + 1;
  const lat = f1 * 10 + d1 * 1 - 90 + 0.5;
  return { lat, lon };
}

export function greatCircleKm(gridA, gridB) {
  const a = gridToLatLon(gridA);
  const b = gridToLatLon(gridB);
  if (!a || !b) return 0;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function encodeSnrDb(snrDb) {
  const clamped = Math.max(-24, Math.min(7, Math.round(snrDb)));
  return (clamped + 24) & 0x1f;
}

export function decodeSnrDb(code) {
  return (code & 0x1f) - 24;
}

export function crc14U64(wBig) {
  let reg = 0x3fff;
  for (let i = 0; i < 64; i++) {
    const bit = Number((wBig >> BigInt(63 - i)) & 1n);
    const top = (reg >> 13) & 1;
    reg = (reg << 1) & 0x3fff;
    if ((bit ^ top) !== 0) reg ^= CRC14_POLY;
  }
  return reg;
}

export function packFrameU64(frame) {
  if (frame.type === "CQ") {
    const sRaw = BigInt(encodeCallsign(frame.sender) ?? 0) & 0x0fffffffn;
    const g = BigInt(frame.grid4Code ?? (frame.grid ? encodeGrid4(frame.grid) ?? GRID_UNKNOWN : GRID_UNKNOWN)) & 0x7fffn;
    const pwr = BigInt(frame.txPwr ?? 11) & 0x0fn;
    const res = BigInt(frame.reserved ?? (frame.suffix || 0)) & 0xffffn;
    return (sRaw << 35n) | (g << 20n) | (pwr << 16n) | res;
  } else {
    const sRaw = BigInt(encodeCallsign(frame.sender) ?? 0) & 0x0fffffffn;
    const rRaw = BigInt(encodeCallsign(frame.recipient) ?? 0) & 0x0fffffffn;
    const snr = BigInt(encodeSnrDb(frame.snrDb ?? -12)) & 0x1fn;
    const ack = frame.ack ? 1n : 0n;
    const res = frame.reserved ? 1n : 0n;
    return (1n << 63n) | (sRaw << 35n) | (rRaw << 7n) | (snr << 2n) | (ack << 1n) | res;
  }
}

export function unpackFrameU64(w) {
  const typ = Number((w >> 63n) & 1n);
  const sRaw = Number((w >> 35n) & 0x0fffffffn);
  const sender = decodeCallsign(sRaw);
  if (!sender) return null;
  if (typ === 0) {
    const grid4Code = Number((w >> 20n) & 0x7fffn);
    const txPwr = Number((w >> 16n) & 0x0fn);
    const reserved = Number(w & 0xffffn);
    return {
      type: "CQ",
      sender,
      grid4Code,
      grid: decodeGrid4(grid4Code) || "----",
      txPwr,
      txPwrDbm: txPwr > 0 ? (txPwr - 1) * 3 : null,
      suffix: reserved & 0x0f,
      reserved,
    };
  } else {
    const rRaw = Number((w >> 7n) & 0x0fffffffn);
    const recipient = decodeCallsign(rRaw);
    if (!recipient) return null;
    const snrDb = decodeSnrDb(Number((w >> 2n) & 0x1fn));
    const ack = ((w >> 1n) & 1n) !== 0n;
    const reserved = (w & 1n) !== 0n;
    return { type: "RX", sender, recipient, snrDb, ack, reserved };
  }
}

export function frameToBits78(frame) {
  const w = packFrameU64(frame);
  const crc = crc14U64(w);
  const bits = new Uint8Array(K_BITS);
  for (let i = 0; i < 64; i++) bits[i] = Number((w >> BigInt(63 - i)) & 1n);
  for (let i = 0; i < 14; i++) bits[64 + i] = (crc >> (13 - i)) & 1;
  return { bits, w, crc };
}

export function bits78ToFrame(bits) {
  let w = 0n;
  for (let i = 0; i < 64; i++) w = (w << 1n) | BigInt(bits[i] & 1);
  let rxCrc = 0;
  for (let i = 0; i < 14; i++) rxCrc = (rxCrc << 1) | (bits[64 + i] & 1);
  const calcCrc = crc14U64(w);
  if (calcCrc !== rxCrc) return null;
  const frame = unpackFrameU64(w);
  if (!frame) return null;
  return { frame, w, crc: rxCrc };
}

export function ldpcEncode(bits78) {
  const s = new Uint8Array(M_CHECKS);
  for (let c = 0; c < K_BITS; c++) {
    if (bits78[c] & 1) {
      const rows = MSG_ROWS[c];
      s[rows[0]] ^= 1;
      s[rows[1]] ^= 1;
      s[rows[2]] ^= 1;
      s[rows[3]] ^= 1;
    }
  }
  const cw = new Uint8Array(N_BITS);
  cw.set(bits78.subarray(0, K_BITS), 0);

  let p0 = 0;
  for (let r = 0; r < M_CHECKS; r++) p0 ^= s[r];
  cw[K_BITS] = p0;
  cw[K_BITS + 1] = s[0] ^ p0;
  for (let c = 2; c <= MID_ROW; c++) {
    cw[K_BITS + c] = s[c - 1] ^ cw[K_BITS + c - 1];
  }
  cw[K_BITS + MID_ROW + 1] = s[MID_ROW] ^ cw[K_BITS + MID_ROW] ^ p0;
  for (let c = MID_ROW + 2; c < M_CHECKS; c++) {
    cw[K_BITS + c] = s[c - 1] ^ cw[K_BITS + c - 1];
  }
  return cw;
}

export function countSatisfiedChecks(cw) {
  let sat = 0;
  const rowFailed = new Uint8Array(M_CHECKS);
  for (let r = 0; r < M_CHECKS; r++) {
    const start = GRAPH.offsets[r];
    const end = GRAPH.offsets[r + 1];
    let x = 0;
    for (let e = start; e < end; e++) x ^= cw[GRAPH.cols[e]] & 1;
    if (x === 0) sat++;
    else rowFailed[r] = 1;
  }
  return { sat, rowFailed, ok: sat === M_CHECKS };
}

export function bitsToHex(bits) {
  let out = "";
  for (let i = 0; i < bits.length; i += 4) {
    const nib = ((bits[i] || 0) << 3) | ((bits[i + 1] || 0) << 2) | ((bits[i + 2] || 0) << 1) | (bits[i + 3] || 0);
    out += nib.toString(16).toUpperCase();
  }
  return out;
}

export function interleaveIdx(codeBit) {
  return (codeBit * INTERLEAVE_STRIDE) % N_BITS;
}

export function dataSymPos(d) {
  return d < 12 ? 6 + d : 24 + (d - 12);
}

export function encodeTones(frame, useInterleaver = true) {
  const { bits, w, crc } = frameToBits78(frame);
  const cw = ldpcEncode(bits);
  const inter = new Uint8Array(N_BITS);
  if (useInterleaver) {
    for (let i = 0; i < N_BITS; i++) inter[interleaveIdx(i)] = cw[i];
  } else {
    inter.set(cw);
  }

  const tones = new Uint8Array(N_SYMBOLS);
  tones.set(S0, 0);
  tones.set(S1, 18);
  tones.set(S2, 104);
  for (let d = 0; d < N_DATA_SYMS; d++) {
    const b0 = inter[2 * d] & 1;
    const b1 = inter[2 * d + 1] & 1;
    tones[dataSymPos(d)] = GRAY_ENCODE[(b0 << 1) | b1];
  }
  return { tones, cw, inter, bits78: bits, w, crc };
}

/**
 * Normalized integer min-sum LDPC(184, 78) BP decoder (scale = 3/4), recording per-iteration state for UI inspection.
 * Convention: llr > 0 favors bit 0, llr < 0 favors bit 1.
 */
export function decodeBpStepwise(llrIn, maxIter = 35, trueCw = null) {
  const post = new Int16Array(N_BITS);
  const c2v = new Int16Array(N_EDGES);
  for (let i = 0; i < N_BITS; i++) post[i] = Math.max(-127, Math.min(127, Math.round(llrIn[i])));

  const history = [];
  const snapshot = (iter) => {
    const hard = new Uint8Array(N_BITS);
    let bitErrors = 0;
    for (let i = 0; i < N_BITS; i++) {
      hard[i] = post[i] < 0 ? 1 : 0;
      if (trueCw && hard[i] !== trueCw[i]) bitErrors++;
    }
    const { sat, rowFailed, ok } = countSatisfiedChecks(hard);
    history.push({
      iter,
      hard,
      post: new Int16Array(post),
      sat,
      failedChecks: M_CHECKS - sat,
      rowFailed,
      ok,
      bitErrors,
    });
    return { hard, ok };
  };

  for (let iter = 0; iter < maxIter; iter++) {
    const snap = snapshot(iter);
    if (snap.ok) {
      const unpacked = bits78ToFrame(snap.hard.subarray(0, K_BITS));
      return {
        decoded: unpacked ? unpacked.frame : null,
        crcValid: Boolean(unpacked),
        converged: true,
        iters: iter,
        history,
      };
    }

    const v2c = new Int16Array(8);
    for (let r = 0; r < M_CHECKS; r++) {
      const start = GRAPH.offsets[r];
      const end = GRAPH.offsets[r + 1];
      const deg = end - start;
      let signNeg = 0;
      let min1 = 32767;
      let min2 = 32767;
      let min1Idx = 0;

      for (let idx = 0; idx < deg; idx++) {
        const e = start + idx;
        const col = GRAPH.cols[e];
        const m = post[col] - c2v[e];
        v2c[idx] = m;
        if (m < 0) signNeg ^= 1;
        const am = Math.abs(m);
        if (am < min1) {
          min2 = min1;
          min1 = am;
          min1Idx = idx;
        } else if (am < min2) {
          min2 = am;
        }
      }

      for (let idx = 0; idx < deg; idx++) {
        const e = start + idx;
        const col = GRAPH.cols[e];
        const neg = signNeg ^ (v2c[idx] < 0 ? 1 : 0);
        const rawMag = idx === min1Idx ? min2 : min1;
        const mag = Math.min(96, (rawMag * 3 + 2) >> 2);
        const newC2v = neg ? -mag : mag;
        post[col] = Math.max(-2048, Math.min(2047, post[col] + (newC2v - c2v[e])));
        c2v[e] = newC2v;
      }
    }
  }

  const snap = snapshot(maxIter);
  const unpacked = snap.ok ? bits78ToFrame(snap.hard.subarray(0, K_BITS)) : null;
  return {
    decoded: unpacked ? unpacked.frame : null,
    crcValid: Boolean(unpacked),
    converged: snap.ok,
    iters: maxIter,
    history,
  };
}

/** Deterministic PRNG (Mulberry32) for reproducible Monte-Carlo & fading channel experiments */
export function makeRng(seed = 20261202) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussianPair(rng) {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  const r = Math.sqrt(-2 * Math.log(u1));
  const th = 2 * Math.PI * u2;
  return [r * Math.cos(th), r * Math.sin(th)];
}

/**
 * Simulate non-coherent 4-FSK AWGN + optional deep ionospheric fade burst + optional RAD950-60 5x stacking.
 * SNR is specified in the standard 2,500 Hz reference bandwidth (RAD950 processing gain = 2500 / 12.5 = 200 = +23.01 dB).
 */
export function simulateChannel({
  tones,
  snr2500Db = -16.5,
  useInterleaver = true,
  fadeDepthDb = 0,
  fadeStartSym = 40,
  fadeLenSyms = 18,
  repeats = 1, // 1 for RAD950 (10s), 5 for RAD950-60 (60s)
  seed = 1202,
}) {
  const rng = makeRng(seed);
  // Es/N0 = SNR_2500 + 10*log10(2500 / 12.5)
  // Note non-coherent 4-FSK matched-filter SNR per symbol: amp = sqrt(2 * Es/N0) with complex N(0,1) per orthogonal bin
  const esN0Linear = Math.pow(10, (snr2500Db + 10 * Math.log10(2500 / 12.5)) / 10);

  const symEnergies = Array.from({ length: N_SYMBOLS }, () => new Float64Array(4));
  const interLlrs = new Float64Array(N_BITS);
  const symbolFade = new Float64Array(N_SYMBOLS);

  for (let s = 0; s < N_SYMBOLS; s++) {
    let atten = 1.0;
    if (fadeDepthDb > 0 && s >= fadeStartSym && s < fadeStartSym + fadeLenSyms) {
      atten = Math.pow(10, -fadeDepthDb / 20);
    }
    symbolFade[s] = atten;
    const amp = Math.sqrt(esN0Linear) * atten;
    const txTone = tones[s];

    for (let rep = 0; rep < repeats; rep++) {
      const phase = rng() * 2 * Math.PI;
      for (let t = 0; t < 4; t++) {
        const [nr, ni] = gaussianPair(rng);
        // Complex noise variance = 1/2 per dimension -> E[|n|^2] = 1, matched signal energy = amp^2
        const sr = (t === txTone ? amp * Math.cos(phase) : 0) + nr * Math.SQRT1_2;
        const si = (t === txTone ? amp * Math.sin(phase) : 0) + ni * Math.SQRT1_2;
        symEnergies[s][t] += sr * sr + si * si;
      }
    }
  }

  // Convert 4-tone energy into log-domain soft dibit LLRs (scaled to match urad950 integer LLR range [-48, +48])
  const scale = 6.5 / Math.sqrt(repeats);
  for (let d = 0; d < N_DATA_SYMS; d++) {
    const pos = dataSymPos(d);
    const e = symEnergies[pos];
    const logE = [Math.log(e[0] + 1e-6), Math.log(e[1] + 1e-6), Math.log(e[2] + 1e-6), Math.log(e[3] + 1e-6)];
    // Gray mapping: tone 0=(0,0), tone 1=(0,1), tone 2=(1,1), tone 3=(1,0)
    // b0=0 -> tones 0,1 ; b0=1 -> tones 2,3
    // b1=0 -> tones 0,3 ; b1=1 -> tones 1,2
    const llr0 = (Math.max(logE[0], logE[1]) - Math.max(logE[2], logE[3])) * scale * 4;
    const llr1 = (Math.max(logE[0], logE[3]) - Math.max(logE[1], logE[2])) * scale * 4;
    interLlrs[2 * d] = Math.max(-48, Math.min(48, Math.round(llr0)));
    interLlrs[2 * d + 1] = Math.max(-48, Math.min(48, Math.round(llr1)));
  }

  const cwLlrs = new Int8Array(N_BITS);
  if (useInterleaver) {
    for (let i = 0; i < N_BITS; i++) cwLlrs[i] = interLlrs[interleaveIdx(i)];
  } else {
    for (let i = 0; i < N_BITS; i++) cwLlrs[i] = interLlrs[i];
  }

  return { cwLlrs, interLlrs, symEnergies, symbolFade };
}

export function frameToDisplayText(frame) {
  if (!frame) return "DECODE FAILED";
  if (frame.type === "CQ") {
    const suf = frame.suffix ? `-${frame.suffix}` : "";
    const grid = frame.grid && frame.grid !== "----" ? ` ${frame.grid}` : "";
    return `CQ ${frame.sender}${suf}${grid}`;
  }
  const tag = frame.ack ? "R+RX" : "RX";
  const sign = frame.snrDb >= 0 ? "+" : "";
  return `${tag} ${frame.recipient} de ${frame.sender} ${sign}${frame.snrDb} dB`;
}
