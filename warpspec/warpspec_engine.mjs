/**
 * Warpspec TLA+ Bit-Packed Model Engine, Compact Bucket Visited Set & GPU Warp Simulator
 * Grounded 1:1 on praveenperera/warpspec (pc_r2.rs, cset.rs, docs/benchmarks.md, gen-ewd998_n4-levels.txt).
 */

const MASK64 = 0xffffffffffffffffn;
const U16_MASK = 0xffffn;

export const PAXOS_RAW_MSGS = [["1b","r1","a1",-1,0,"aborted"],["1b","r1","a1",-1,0,"none"],["1b","r1","a1",-1,0,"prepared"],["1b","r1","a1",-1,1,"aborted"],["1b","r1","a1",-1,1,"none"],["1b","r1","a1",-1,1,"prepared"],["1b","r2","a1",-1,0,"aborted"],["1b","r2","a1",-1,0,"none"],["1b","r2","a1",-1,0,"prepared"],["1b","r2","a1",-1,1,"aborted"],["1b","r2","a1",-1,1,"none"],["1b","r2","a1",-1,1,"prepared"],["1b","r1","a1",0,0,"aborted"],["1b","r1","a1",0,0,"none"],["1b","r1","a1",0,0,"prepared"],["1b","r1","a1",0,1,"aborted"],["1b","r1","a1",0,1,"none"],["1b","r1","a1",0,1,"prepared"],["2b","r1","a1",0,null,"aborted"],["2b","r1","a1",0,null,"prepared"],["1b","r2","a1",0,0,"aborted"],["1b","r2","a1",0,0,"none"],["1b","r2","a1",0,0,"prepared"],["1b","r2","a1",0,1,"aborted"],["1b","r2","a1",0,1,"none"],["1b","r2","a1",0,1,"prepared"],["2b","r2","a1",0,null,"aborted"],["2b","r2","a1",0,null,"prepared"],["1b","r1","a1",1,0,"aborted"],["1b","r1","a1",1,0,"none"],["1b","r1","a1",1,0,"prepared"],["1b","r1","a1",1,1,"aborted"],["1b","r1","a1",1,1,"none"],["1b","r1","a1",1,1,"prepared"],["2b","r1","a1",1,null,"aborted"],["2b","r1","a1",1,null,"prepared"],["1b","r2","a1",1,0,"aborted"],["1b","r2","a1",1,0,"none"],["1b","r2","a1",1,0,"prepared"],["1b","r2","a1",1,1,"aborted"],["1b","r2","a1",1,1,"none"],["1b","r2","a1",1,1,"prepared"],["2b","r2","a1",1,null,"aborted"],["2b","r2","a1",1,null,"prepared"],["1b","r1","a2",-1,0,"aborted"],["1b","r1","a2",-1,0,"none"],["1b","r1","a2",-1,0,"prepared"],["1b","r1","a2",-1,1,"aborted"],["1b","r1","a2",-1,1,"none"],["1b","r1","a2",-1,1,"prepared"],["1b","r2","a2",-1,0,"aborted"],["1b","r2","a2",-1,0,"none"],["1b","r2","a2",-1,0,"prepared"],["1b","r2","a2",-1,1,"aborted"],["1b","r2","a2",-1,1,"none"],["1b","r2","a2",-1,1,"prepared"],["1b","r1","a2",0,0,"aborted"],["1b","r1","a2",0,0,"none"],["1b","r1","a2",0,0,"prepared"],["1b","r1","a2",0,1,"aborted"],["1b","r1","a2",0,1,"none"],["1b","r1","a2",0,1,"prepared"],["2b","r1","a2",0,null,"aborted"],["2b","r1","a2",0,null,"prepared"],["1b","r2","a2",0,0,"aborted"],["1b","r2","a2",0,0,"none"],["1b","r2","a2",0,0,"prepared"],["1b","r2","a2",0,1,"aborted"],["1b","r2","a2",0,1,"none"],["1b","r2","a2",0,1,"prepared"],["2b","r2","a2",0,null,"aborted"],["2b","r2","a2",0,null,"prepared"],["1b","r1","a2",1,0,"aborted"],["1b","r1","a2",1,0,"none"],["1b","r1","a2",1,0,"prepared"],["1b","r1","a2",1,1,"aborted"],["1b","r1","a2",1,1,"none"],["1b","r1","a2",1,1,"prepared"],["2b","r1","a2",1,null,"aborted"],["2b","r1","a2",1,null,"prepared"],["1b","r2","a2",1,0,"aborted"],["1b","r2","a2",1,0,"none"],["1b","r2","a2",1,0,"prepared"],["1b","r2","a2",1,1,"aborted"],["1b","r2","a2",1,1,"none"],["1b","r2","a2",1,1,"prepared"],["2b","r2","a2",1,null,"aborted"],["2b","r2","a2",1,null,"prepared"],["1b","r1","a3",-1,0,"aborted"],["1b","r1","a3",-1,0,"none"],["1b","r1","a3",-1,0,"prepared"],["1b","r1","a3",-1,1,"aborted"],["1b","r1","a3",-1,1,"none"],["1b","r1","a3",-1,1,"prepared"],["1b","r2","a3",-1,0,"aborted"],["1b","r2","a3",-1,0,"none"],["1b","r2","a3",-1,0,"prepared"],["1b","r2","a3",-1,1,"aborted"],["1b","r2","a3",-1,1,"none"],["1b","r2","a3",-1,1,"prepared"],["1b","r1","a3",0,0,"aborted"],["1b","r1","a3",0,0,"none"],["1b","r1","a3",0,0,"prepared"],["1b","r1","a3",0,1,"aborted"],["1b","r1","a3",0,1,"none"],["1b","r1","a3",0,1,"prepared"],["2b","r1","a3",0,null,"aborted"],["2b","r1","a3",0,null,"prepared"],["1b","r2","a3",0,0,"aborted"],["1b","r2","a3",0,0,"none"],["1b","r2","a3",0,0,"prepared"],["1b","r2","a3",0,1,"aborted"],["1b","r2","a3",0,1,"none"],["1b","r2","a3",0,1,"prepared"],["2b","r2","a3",0,null,"aborted"],["2b","r2","a3",0,null,"prepared"],["1b","r1","a3",1,0,"aborted"],["1b","r1","a3",1,0,"none"],["1b","r1","a3",1,0,"prepared"],["1b","r1","a3",1,1,"aborted"],["1b","r1","a3",1,1,"none"],["1b","r1","a3",1,1,"prepared"],["2b","r1","a3",1,null,"aborted"],["2b","r1","a3",1,null,"prepared"],["1b","r2","a3",1,0,"aborted"],["1b","r2","a3",1,0,"none"],["1b","r2","a3",1,0,"prepared"],["1b","r2","a3",1,1,"aborted"],["1b","r2","a3",1,1,"none"],["1b","r2","a3",1,1,"prepared"],["2b","r2","a3",1,null,"aborted"],["2b","r2","a3",1,null,"prepared"],["2a","r1","",0,null,"aborted"],["2a","r1","",0,null,"prepared"],["2a","r2","",0,null,"aborted"],["2a","r2","",0,null,"prepared"],["1a","r1","",1,null,""],["2a","r1","",1,null,"aborted"],["2a","r1","",1,null,"prepared"],["1a","r2","",1,null,""],["2a","r2","",1,null,"aborted"],["2a","r2","",1,null,"prepared"],["A","","",null,null,""],["C","","",null,null,""]];

export const PAXOS_MSGS = PAXOS_RAW_MSGS.map((row, idx) => ({
  idx,
  type: ({ "1a": "phase1a", "1b": "phase1b", "2a": "phase2a", "2b": "phase2b", C: "Commit", A: "Abort" })[row[0]],
  ins: row[1] || null,
  acc: row[2] || null,
  bal: row[3],
  mbal: row[4],
  val: row[5] || null,
}));

export const EWD998_N4_LEVELS = [[1,1024,0.027],[2,6272,0.029],[3,33056,0.051],[4,128968,0.102],[5,378313,0.234],[6,898845,0.504],[7,1733710,0.882],[8,2754679,1.317],[9,3751538,1.734],[10,4647376,2.127],[11,5586256,2.595],[12,6763966,3.198],[13,8196862,3.905],[14,9673257,4.622],[15,10934035,5.186],[16,11828020,5.575],[17,12309014,5.793],[18,12395938,5.843],[19,12153366,5.76],[20,11663657,5.564],[21,11001467,5.303],[22,10222920,4.987],[23,9372818,4.627],[24,8488594,4.25],[25,7605179,3.857],[26,6757507,3.494],[27,5978482,3.149],[28,5292670,2.84],[29,4709363,2.58],[30,4222995,2.359],[31,3819114,2.174],[32,3480194,2.014],[33,3191717,1.88],[34,2943773,1.76],[35,2728952,1.655],[36,2540338,1.56],[37,2371177,1.478],[38,2216717,1.404],[39,2074670,1.32],[40,1943505,1.25],[41,1821681,1.179],[42,1707214,1.113],[43,1598109,1.052],[44,1493230,0.985],[45,1392748,0.937],[46,1298025,0.872],[47,1210952,0.821],[48,1132949,0.775],[49,1064410,0.739],[50,1004665,0.706],[51,952337,0.678],[52,906001,0.648],[53,865027,0.623],[54,829707,0.6],[55,800066,0.582],[56,774936,0.572],[57,752309,0.555],[58,730117,0.543],[59,706917,0.53],[60,682192,0.508],[61,656010,0.5],[62,628515,0.473],[63,599687,0.457],[64,569327,0.435],[65,537247,0.414],[66,503502,0.387],[67,468386,0.367],[68,432263,0.337],[69,395422,0.309],[70,358153,0.283],[71,321147,0.261],[72,285780,0.24],[73,253954,0.207],[74,227583,0.19],[75,207763,0.179],[76,194220,0.179],[77,185552,0.181],[78,179887,0.173],[79,175580,0.167],[80,171639,0.148],[81,167668,0.142],[82,163597,0.141],[83,159485,0.138],[84,155384,0.136],[85,151240,0.138],[86,146883,0.138],[87,142067,0.133],[88,136543,0.136],[89,130165,0.131],[90,122925,0.126],[91,114873,0.122],[92,106016,0.122],[93,96260,0.109],[94,85418,0.081],[95,73333,0.067],[96,60079,0.062],[97,46168,0.055],[98,32619,0.051],[99,20694,0.049],[100,11445,0.044],[101,5312,0.041],[102,1949,0.032],[103,499,0.018],[104,65,0.007]];

export const BENCHMARKS = [
  { id: "ewd998_n4", name: "EWD998, N = 4", stateBits: 61, stateWords: 1, distinct: 248006200, generated: 2696907118, depth: 104, tlcSec: 401.5, cpuSec: 5.93, gpuSec: 0.121 },
  { id: "lm_n4c5", name: "LamportMutex, N = 4, c = 5", stateBits: 384, stateWords: 6, distinct: 561679480, generated: 4003020830, depth: 65, tlcSec: 1824.0, cpuSec: 16.55, gpuSec: 0.473 },
  { id: "pc_r2", name: "PaxosCommit, RM = 2, 4 acc", stateBits: 192, stateWords: 3, distinct: 21180165, generated: 299056063, depth: 34, tlcSec: 101.0, cpuSec: 0.717, gpuSec: 0.018 },
  { id: "pc_r3", name: "PaxosCommit, RM = 3, 3 acc", stateBits: 320, stateWords: 5, distinct: 1357590081, generated: 25802622634, depth: 41, tlcSec: 16800.0, cpuSec: 74.9, gpuSec: 3.65 },
  { id: "kvs_large", name: "KeyValueStore (SYMMETRY)", stateBits: 256, stateWords: 4, distinct: 594616815, generated: 13385471536, depth: 30, tlcSec: 26160.0, cpuSec: null, gpuSec: 3.93 },
  { id: "ewd998_p5", name: "EWD998, N = 4, pending <= 5", stateBits: 64, stateWords: 1, distinct: 2127805446, generated: 23823264566, depth: 136, tlcSec: null, cpuSec: null, gpuSec: 3.91 },
];

export const PC_INIT = [0n, 0n, 0x444444f0000n];
export const RM_NAMES = ["r1", "r2"];
export const ACC_NAMES = ["a1", "a2", "a3"];
export const MAJORITIES = [[0, 1], [0, 2], [1, 2]];
const RM_ENUM = ["aborted", "committed", "prepared", "working"];
const VAL_ENUM = ["aborted", "none", "prepared"];
const RM_CODE = { aborted: 0, committed: 1, prepared: 2, working: 3 };
const VAL_CODE = { aborted: 0, none: 1, prepared: 2 };

// Lookup table: message key -> index 0..143 matching pc_r2.rs exactly
const MSG_LOOKUP = new Map();
PAXOS_MSGS.forEach((m) => {
  const key = `${m.type}|${m.ins ?? ""}|${m.acc ?? ""}|${m.bal ?? ""}|${m.mbal ?? ""}|${m.val ?? ""}`;
  MSG_LOOKUP.set(key, m.idx);
});

export function msgIndex(spec) {
  const key = `${spec.type}|${spec.ins ?? ""}|${spec.acc ?? ""}|${spec.bal ?? ""}|${spec.mbal ?? ""}|${spec.val ?? ""}`;
  const idx = MSG_LOOKUP.get(key);
  if (idx === undefined) throw new Error(`Unknown PaxosCommit message: ${key}`);
  return idx;
}

export function formatPaxosMsg(m) {
  if (m.type === "Commit" || m.type === "Abort") return `[type |-> "${m.type}"]`;
  if (m.type === "phase1a") return `[bal |-> ${m.bal}, ins |-> ${m.ins}, type |-> "phase1a"]`;
  if (m.type === "phase2a") return `[bal |-> ${m.bal}, ins |-> ${m.ins}, type |-> "phase2a", val |-> "${m.val}"]`;
  if (m.type === "phase2b") return `[acc |-> ${m.acc}, bal |-> ${m.bal}, ins |-> ${m.ins}, type |-> "phase2b", val |-> "${m.val}"]`;
  return `[acc |-> ${m.acc}, bal |-> ${m.bal}, ins |-> ${m.ins}, mbal |-> ${m.mbal}, type |-> "phase1b", val |-> "${m.val}"]`;
}

/** splitmix64 finalizer (exact match to pc_r2.rs::fmix) */
export function fmix64(x) {
  x = BigInt.asUintN(64, x ^ (x >> 30n));
  x = BigInt.asUintN(64, x * 0xbf58476d1ce4e5b9n);
  x = BigInt.asUintN(64, x ^ (x >> 27n));
  x = BigInt.asUintN(64, x * 0x94d049bb133111ebn);
  return BigInt.asUintN(64, x ^ (x >> 31n));
}

/** 64-bit fingerprint of packed [u64; 3], never 0 */
export function fingerprintPaxos(s) {
  let h = 0x243f6a8885a308d3n;
  h = fmix64(h ^ s[0]);
  h = fmix64(h ^ s[1]);
  h = fmix64(h ^ s[2]);
  return h === 0n ? 1n : h;
}

export function hasMsg(s, idx) {
  const word = Math.floor(idx / 64);
  const bit = BigInt(idx % 64);
  return ((s[word] >> bit) & 1n) === 1n;
}

export function withMsg(s, idx) {
  const out = [s[0], s[1], s[2]];
  const word = Math.floor(idx / 64);
  const bit = BigInt(idx % 64);
  out[word] = BigInt.asUintN(64, out[word] | (1n << bit));
  return out;
}

export function toggleMsgBit(s, idx) {
  const out = [s[0], s[1], s[2]];
  const word = Math.floor(idx / 64);
  const bit = BigInt(idx % 64);
  out[word] = BigInt.asUintN(64, out[word] ^ (1n << bit));
  return out;
}

function getRmRaw(s, rIdx) {
  return Number((s[2] >> BigInt(16 + rIdx * 2)) & 3n);
}

function setRm(s, rIdx, stateName) {
  const out = [s[0], s[1], s[2]];
  const shift = BigInt(16 + rIdx * 2);
  out[2] = BigInt.asUintN(64, (out[2] & ~(3n << shift)) | (BigInt(RM_CODE[stateName]) << shift));
  return out;
}

function getAccRaw(s, rIdx, aIdx) {
  const pairIdx = rIdx * 3 + aIdx;
  const bvShift = BigInt(20 + pairIdx * 4);
  const mShift = BigInt(44 + pairIdx);
  const balCode = Number((s[2] >> bvShift) & 3n);
  const valCode = Number((s[2] >> (bvShift + 2n)) & 3n);
  const mbal = Number((s[2] >> mShift) & 1n);
  return { bal: balCode - 1, val: VAL_ENUM[valCode] ?? "?", mbal };
}

function setAcc(s, rIdx, aIdx, mbal, bal, valName) {
  const out = [s[0], s[1], s[2]];
  const pairIdx = rIdx * 3 + aIdx;
  const bvShift = BigInt(20 + pairIdx * 4);
  const mShift = BigInt(44 + pairIdx);
  const balCode = BigInt(bal + 1);
  const valCode = BigInt(VAL_CODE[valName]);
  let w2 = out[2] & ~(0xfn << bvShift) & ~(1n << mShift);
  w2 |= ((balCode | (valCode << 2n)) << bvShift) | (BigInt(mbal) << mShift);
  out[2] = BigInt.asUintN(64, w2);
  return out;
}

export function decodePaxosState(s) {
  const rmState = {
    r1: RM_ENUM[getRmRaw(s, 0)],
    r2: RM_ENUM[getRmRaw(s, 1)],
  };
  const aState = { r1: {}, r2: {} };
  RM_NAMES.forEach((rn, rIdx) => {
    ACC_NAMES.forEach((an, aIdx) => {
      aState[rn][an] = getAccRaw(s, rIdx, aIdx);
    });
  });
  const msgs = [];
  for (let i = 0; i < 144; i++) {
    if (hasMsg(s, i)) msgs.push(PAXOS_MSGS[i]);
  }
  return {
    rmState,
    aState,
    msgs,
    wordsHex: s.map((w) => "0x" + BigInt.asUintN(64, w).toString(16).padStart(16, "0")),
    fingerprint: "0x" + fingerprintPaxos(s).toString(16).padStart(16, "0"),
  };
}

export function formatPaxosTla(s) {
  const d = decodePaxosState(s);
  const fmtAcc = (rn) => ACC_NAMES.map((an) => {
    const x = d.aState[rn][an];
    return `${an} :> [bal |-> ${x.bal}, mbal |-> ${x.mbal}, val |-> "${x.val}"]`;
  }).join(" @@ ");
  const msgStr = d.msgs.length === 0 ? "{}" : "{" + d.msgs.slice(0, 6).map(formatPaxosMsg).join(", ") + (d.msgs.length > 6 ? `, ... (+${d.msgs.length - 6})` : "") + "}";
  return `/\\ rmState = (r1 :> "${d.rmState.r1}" @@ r2 :> "${d.rmState.r2}")\n/\\ aState = (r1 :> (${fmtAcc("r1")}) @@ r2 :> (${fmtAcc("r2")}))\n/\\ msgs (${d.msgs.length}) = ${msgStr}`;
}

// Precompute exact message indices used by the 48 slots
const IDX_COMMIT = msgIndex({ type: "Commit" });
const IDX_ABORT = msgIndex({ type: "Abort" });
const IDX_P1A = RM_NAMES.map((ins) => msgIndex({ type: "phase1a", ins, bal: 1 }));
const IDX_P2A = RM_NAMES.map((ins) => ({
  0: {
    aborted: msgIndex({ type: "phase2a", ins, bal: 0, val: "aborted" }),
    prepared: msgIndex({ type: "phase2a", ins, bal: 0, val: "prepared" }),
  },
  1: {
    aborted: msgIndex({ type: "phase2a", ins, bal: 1, val: "aborted" }),
    prepared: msgIndex({ type: "phase2a", ins, bal: 1, val: "prepared" }),
  },
}));

// Precompute Phase1b candidates for (rIdx, aIdx) for ballot=1
const P1B_BY_RA = RM_NAMES.map((ins) =>
  ACC_NAMES.map((acc) =>
    PAXOS_MSGS.filter((m) => m.type === "phase1b" && m.ins === ins && m.acc === acc && m.mbal === 1)
  )
);

function findPhase2aForBallot1(s, rIdx, maj, mode) {
  const accs = mode === "bug_skip_majority" ? [maj[0]] : maj;
  const sets = accs.map((aIdx) => P1B_BY_RA[rIdx][aIdx].filter((m) => hasMsg(s, m.idx)));
  if (sets.some((arr) => arr.length === 0)) return null;
  if (mode === "bug_ignore_prev_bal") {
    // Deliberate Paxos flaw: leader forgets to pick highest-bal value and unconditionally proposes aborted!
    return "aborted";
  }
  let maxBal = -2;
  let chosen = "aborted";
  for (const arr of sets) {
    for (const m of arr) {
      if (m.bal > maxBal) {
        maxBal = m.bal;
        chosen = m.bal === -1 ? "aborted" : m.val;
      }
    }
  }
  return chosen;
}

function isDecided(s, rIdx, valName, mode) {
  const ins = RM_NAMES[rIdx];
  const groups = mode === "bug_skip_majority" ? [[0], [1], [2]] : MAJORITIES;
  for (const b of [0, 1]) {
    for (const grp of groups) {
      if (grp.every((aIdx) => hasMsg(s, msgIndex({ type: "phase2b", ins, acc: ACC_NAMES[aIdx], bal: b, val: valName })))) {
        return true;
      }
    }
  }
  return false;
}

export const PAXOS_SLOT_META = [
  "RMPrepare(r1)", "RMChooseToAbort(r1)", "RMRcvCommitMsg(r1)", "RMRcvAbortMsg(r1)",
  "RMPrepare(r2)", "RMChooseToAbort(r2)", "RMRcvCommitMsg(r2)", "RMRcvAbortMsg(r2)",
  "Phase1a(1,r1)", "Phase2a(1,r1) {a1,a2}", "Phase2a(1,r1) {a1,a3}", "Phase2a(1,r1) {a2,a3}",
  "Phase1a(1,r2)", "Phase2a(1,r2) {a1,a2}", "Phase2a(1,r2) {a1,a3}", "Phase2a(1,r2) {a2,a3}",
  "Decide Commit", "Decide Abort",
  ...ACC_NAMES.flatMap((acc) => [
    `Phase1b(${acc}, r1, b1)`, `Phase1b(${acc}, r2, b1)`,
    `Phase2b(${acc}, r1, b0, abort)`, `Phase2b(${acc}, r1, b0, prep)`,
    `Phase2b(${acc}, r2, b0, abort)`, `Phase2b(${acc}, r2, b0, prep)`,
    `Phase2b(${acc}, r1, b1, abort)`, `Phase2b(${acc}, r1, b1, prep)`,
    `Phase2b(${acc}, r2, b1, abort)`, `Phase2b(${acc}, r2, b1, prep)`,
  ]),
];

/**
 * Computes the 48-bit enabled(s) bitmask and evaluates slot transitions cleanly.
 * Modes: "clean" | "bug_ignore_prev_bal" | "bug_skip_majority" | "bug_rm_unilateral"
 */
export function getEnabledPaxosMask(s, mode = "clean") {
  let m = 0n;
  // Slots 0..7: RM actions
  for (let rIdx = 0; rIdx < 2; rIdx++) {
    const base = rIdx * 4;
    const rm = getRmRaw(s, rIdx);
    if (rm === 3) { // working
      m |= (1n << BigInt(base + 0)) | (1n << BigInt(base + 1));
    }
    if (hasMsg(s, IDX_COMMIT) || (mode === "bug_rm_unilateral" && rm === 2)) {
      m |= 1n << BigInt(base + 2);
    }
    if (hasMsg(s, IDX_ABORT)) {
      m |= 1n << BigInt(base + 3);
    }
  }
  // Slots 8..15: Leader Phase1a & Phase2a
  for (let rIdx = 0; rIdx < 2; rIdx++) {
    const base = 8 + rIdx * 4;
    m |= 1n << BigInt(base + 0); // Phase1a(1, rm)
    const sentP2aB1 = hasMsg(s, IDX_P2A[rIdx][1].aborted) || hasMsg(s, IDX_P2A[rIdx][1].prepared);
    if (!sentP2aB1) {
      for (let mj = 0; mj < 3; mj++) {
        if (findPhase2aForBallot1(s, rIdx, MAJORITIES[mj], mode) !== null) {
          m |= 1n << BigInt(base + 1 + mj);
        }
      }
    }
  }
  // Slots 16..17: Decide Commit / Abort
  if (isDecided(s, 0, "prepared", mode) && isDecided(s, 1, "prepared", mode)) m |= 1n << 16n;
  if (isDecided(s, 0, "aborted", mode) || isDecided(s, 1, "aborted", mode)) m |= 1n << 17n;

  // Slots 18..47: Acceptor Phase1b (2 slots) & Phase2b (8 slots) per acceptor
  for (let aIdx = 0; aIdx < 3; aIdx++) {
    const base = 18 + aIdx * 10;
    for (let rIdx = 0; rIdx < 2; rIdx++) {
      const acc = getAccRaw(s, rIdx, aIdx);
      if (hasMsg(s, IDX_P1A[rIdx]) && (mode === "bug_ignore_mbal" || acc.mbal < 1)) {
        m |= 1n << BigInt(base + rIdx);
      }
    }
    let sub = 2;
    for (const b of [0, 1]) {
      for (let rIdx = 0; rIdx < 2; rIdx++) {
        const acc = getAccRaw(s, rIdx, aIdx);
        for (const vName of ["aborted", "prepared"]) {
          if (hasMsg(s, IDX_P2A[rIdx][b][vName]) && (mode === "bug_ignore_mbal" || acc.mbal <= b)) {
            m |= 1n << BigInt(base + sub);
          }
          sub++;
        }
      }
    }
  }
  return m;
}

export function stepPaxosSlot(s, slot, mode = "clean") {
  if (slot < 8) {
    const rIdx = slot >> 2;
    const op = slot & 3;
    const ins = RM_NAMES[rIdx];
    if (op === 0) return withMsg(setRm(s, rIdx, "prepared"), IDX_P2A[rIdx][0].prepared);
    if (op === 1) return withMsg(setRm(s, rIdx, "aborted"), IDX_P2A[rIdx][0].aborted);
    if (op === 2) return setRm(s, rIdx, "committed");
    return setRm(s, rIdx, "aborted");
  }
  if (slot < 16) {
    const rIdx = (slot - 8) >> 2;
    const op = (slot - 8) & 3;
    if (op === 0) return withMsg(s, IDX_P1A[rIdx]);
    const valName = findPhase2aForBallot1(s, rIdx, MAJORITIES[op - 1], mode);
    if (!valName) return null;
    return withMsg(s, IDX_P2A[rIdx][1][valName]);
  }
  if (slot === 16) return withMsg(s, IDX_COMMIT);
  if (slot === 17) return withMsg(s, IDX_ABORT);

  const rel = slot - 18;
  const aIdx = Math.floor(rel / 10);
  const sub = rel % 10;
  const accName = ACC_NAMES[aIdx];
  if (sub < 2) {
    const rIdx = sub;
    const acc = getAccRaw(s, rIdx, aIdx);
    const ns = setAcc(s, rIdx, aIdx, 1, acc.bal, acc.val);
    return withMsg(ns, msgIndex({ type: "phase1b", ins: RM_NAMES[rIdx], acc: accName, mbal: 1, bal: acc.bal, val: acc.val }));
  }
  const p2 = sub - 2;
  const b = p2 >> 2;
  const rIdx = (p2 >> 1) & 1;
  const vName = (p2 & 1) === 0 ? "aborted" : "prepared";
  const ns = setAcc(s, rIdx, aIdx, b, b, vName);
  return withMsg(ns, msgIndex({ type: "phase2b", ins: RM_NAMES[rIdx], acc: accName, bal: b, val: vName }));
}

export function checkPaxosSafety(s) {
  const r1 = RM_ENUM[getRmRaw(s, 0)];
  const r2 = RM_ENUM[getRmRaw(s, 1)];
  if ((r1 === "committed" && r2 === "aborted") || (r1 === "aborted" && r2 === "committed")) {
    return { ok: false, invariant: "TCConsistency", reason: `Split-brain: r1=${r1} while r2=${r2}!` };
  }
  return { ok: true };
}

export function expandPaxosState(s, mode = "clean") {
  const mask = getEnabledPaxosMask(s, mode);
  const out = [];
  let b = mask;
  while (b !== 0n) {
    const lsb = b & -b;
    const slot = lsb.toString(2).length - 1;
    b ^= lsb;
    const next = stepPaxosSlot(s, slot, mode);
    if (next) out.push({ slot, action: PAXOS_SLOT_META[slot], state: next });
  }
  return out;
}

/**
 * Bounded level-synchronous BFS on PaxosCommit (no parent pointers in frontier,
 * replays shortest trace cleanly upon invariant violation, matching host/src/trace.rs).
 */
export function runPaxosBfs({ mode = "clean", maxStates = 6000, maxDepth = 14, pruneRedundantP1a = false } = {}) {
  const t0 = performance.now();
  const seen = new Map();
  const parents = [];
  const initFp = fingerprintPaxos(PC_INIT);
  seen.set(initFp, 0);
  parents.push({ state: PC_INIT, parent: -1, action: "Initial predicate", slot: -1 });

  let frontier = [0];
  const levelCounts = [1];
  let generated = 1;
  let violation = null;
  let trace = [];

  for (let depth = 0; depth < maxDepth && frontier.length > 0 && !violation; depth++) {
    const nextFrontier = [];
    for (const id of frontier) {
      const cur = parents[id].state;
      const succs = expandPaxosState(cur, mode);
      for (const { slot, action, state } of succs) {
        if (pruneRedundantP1a && (slot === 8 || slot === 12) && !hasMsg(cur, IDX_COMMIT)) {
          // Focus Phase1a(bal=1) search after ballot-0 Commit appears so deep ballot-1 split-brain stays tractable in browser JS
          continue;
        }
        generated++;
        const fp = fingerprintPaxos(state);
        if (!seen.has(fp)) {
          const childId = parents.length;
          seen.set(fp, childId);
          parents.push({ state, parent: id, action, slot });
          nextFrontier.push(childId);
          const check = checkPaxosSafety(state);
          if (!check.ok) {
            violation = check;
            // Reconstruct shortest counterexample trace
            let curId = childId;
            while (curId !== -1) {
              const node = parents[curId];
              trace.push({
                step: 0,
                action: node.action,
                slot: node.slot,
                state: node.state,
                decoded: decodePaxosState(node.state),
                tla: formatPaxosTla(node.state),
              });
              curId = node.parent;
            }
            trace.reverse();
            trace.forEach((t, i) => (t.step = i + 1));
            break;
          }
          if (seen.size >= maxStates) break;
        }
      }
      if (violation || seen.size >= maxStates) break;
    }
    if (nextFrontier.length > 0) levelCounts.push(nextFrontier.length);
    frontier = nextFrontier;
    if (seen.size >= maxStates) break;
  }

  return {
    mode,
    distinct: seen.size,
    generated,
    depth: levelCounts.length - 1,
    levelCounts,
    violation,
    trace,
    elapsedMs: Number((performance.now() - t0).toFixed(2)),
    truncated: !violation && frontier.length > 0,
  };
}

/**
 * Exhaustive bit-packed DieHard Water Jugs model (TLC reference parity).
 * State packed into 1 u64 word: big in bits 0..7, small in bits 8..15.
 */
export function runDieHardBfs(bigCap = 5, smallCap = 3, goal = 4) {
  const t0 = performance.now();
  const pack = (b, s) => BigInt((b & 0xff) | ((s & 0xff) << 8));
  const unpack = (w) => [Number(w & 0xffn), Number((w >> 8n) & 0xffn)];
  const init = pack(0, 0);
  const seen = new Map([[init, 0]]);
  const nodes = [{ state: init, parent: -1, action: "Initial predicate", slot: -1 }];
  let frontier = [0];
  const levelCounts = [1];
  let generated = 1;
  let violation = null;
  let trace = [];

  const actions = [
    ["FillBigJug", (b, s) => [bigCap, s]],
    ["FillSmallJug", (b, s) => [b, smallCap]],
    ["EmptyBigJug", (b, s) => [0, s]],
    ["EmptySmallJug", (b, s) => [b, 0]],
    ["SmallToBig", (b, s) => { const mv = Math.min(s, bigCap - b); return [b + mv, s - mv]; }],
    ["BigToSmall", (b, s) => { const mv = Math.min(b, smallCap - s); return [b - mv, s + mv]; }],
  ];

  for (let d = 0; d < 64 && frontier.length > 0 && !violation; d++) {
    const next = [];
    for (const id of frontier) {
      const [b, s] = unpack(nodes[id].state);
      for (let slot = 0; slot < actions.length; slot++) {
        const [name, fn] = actions[slot];
        const [nb, ns] = fn(b, s);
        const w = pack(nb, ns);
        generated++;
        if (!seen.has(w)) {
          const cid = nodes.length;
          seen.set(w, cid);
          nodes.push({ state: w, parent: id, action: name, slot });
          next.push(cid);
          if (nb === goal || ns === goal) {
            violation = { ok: false, invariant: "NotSolved", reason: `Goal reached: big=${nb}, small=${ns} (matches goal=${goal})` };
            let cur = cid;
            while (cur !== -1) {
              const nd = nodes[cur];
              const [cb, cs] = unpack(nd.state);
              trace.push({
                step: 0,
                action: nd.action,
                slot: nd.slot,
                state: [nd.state],
                vars: { big: cb, small: cs },
                tla: `/\\ big = ${cb}\n/\\ small = ${cs}`,
              });
              cur = nd.parent;
            }
            trace.reverse();
            trace.forEach((t, i) => (t.step = i + 1));
            break;
          }
        }
      }
      if (violation) break;
    }
    if (next.length > 0) levelCounts.push(next.length);
    frontier = next;
  }

  return {
    distinct: seen.size,
    generated,
    depth: levelCounts.length - 1,
    levelCounts,
    violation,
    trace,
    elapsedMs: Number((performance.now() - t0).toFixed(2)),
  };
}

/**
 * 1:1 port of model/cset.rs: lock-free 64-byte bucket compact visited set with lossless key recovery.
 */
export class Geo {
  static MAX_D = 7n;
  static MIN_NB = 16n;
  static WIDE_BITS = 40;
  static WIDE_NB = 1n << 28n;

  constructor(nb) {
    this.nb = BigInt(nb);
    const k = this.nb.toString(2).length - 1;
    this.rbits = this.nb >= Geo.WIDE_NB ? Geo.WIDE_BITS - 4 : 64 - k;
    this.wbits = this.rbits + 4;
    this.per = Math.floor((7 * 64 + 56) / this.wbits);
    this.remMask = this.rbits >= 64 ? MASK64 : (1n << BigInt(this.rbits)) - 1n;
    this.entryMask = this.wbits >= 64 ? MASK64 : (1n << BigInt(this.wbits)) - 1n;
  }

  static mix(x) {
    x = BigInt.asUintN(64, x ^ (x >> 33n));
    x = BigInt.asUintN(64, x * 0xff51afd7ed558ccdn);
    x = BigInt.asUintN(64, x ^ (x >> 33n));
    x = BigInt.asUintN(64, x * 0xc4ceb9fe1a85ec53n);
    return BigInt.asUintN(64, x ^ (x >> 33n));
  }

  home(fp) {
    return ((fp >> 32n) * this.nb) >> 32n;
  }

  rem(fp) {
    return fp & this.remMask;
  }

  offset(rem) {
    return 1n + (((Geo.mix(rem) >> 32n) * (this.nb - 1n)) >> 32n);
  }

  step(h, d) {
    const j = h + d;
    return j >= this.nb ? j - this.nb : j;
  }

  back(h, d) {
    return h >= d ? h - d : h + this.nb - d;
  }

  alt(h1, rem) {
    return this.step(h1, this.offset(rem));
  }

  static entry(rem, c, d) {
    return (rem << 4n) | (BigInt(c) << 3n) | BigInt(d);
  }

  key(j, e) {
    const jB = BigInt(j);
    const rem = e >> 4n;
    const c = (e >> 3n) & 1n;
    const d = e & Geo.MAX_D;
    const h = this.back(jB, d);
    const h1 = c === 0n ? h : this.back(h, this.offset(rem));
    const num = h1 << 32n;
    const t = (num + this.nb - 1n) / this.nb; // div_ceil
    const lo = t << 32n;
    return BigInt.asUintN(64, lo + ((BigInt.asUintN(64, rem - lo)) & this.remMask));
  }

  bytes() {
    return Number(this.nb) * 64;
  }
}

export class CompactTable {
  constructor(nb = 16) {
    this.geo = new Geo(nb);
    this.nbNum = Number(nb);
    // Each bucket: 8 x BigInt words (64 bytes), count in bits 56..63 of word 7
    this.buckets = Array.from({ length: this.nbNum }, () => new Array(8).fill(0n));
    this.count = 0;
  }

  bucketCount(j) {
    return Number(this.buckets[j][7] >> 56n);
  }

  has(fp) {
    const g = this.geo;
    const rem = g.rem(fp);
    const h1 = g.home(fp);
    const h2 = g.alt(h1, rem);
    for (let c = 0n; c < 2n; c++) {
      const h = c === 0n ? h1 : h2;
      for (let d = 0n; d <= Geo.MAX_D; d++) {
        const j = Number(g.step(h, d));
        const w = this.buckets[j];
        const n = Math.min(Number(w[7] >> 56n), g.per);
        const want = Geo.entry(rem, c, d);
        for (let i = 0; i < n; i++) {
          const p = i * g.wbits;
          const lo = Math.floor(p / 64);
          const sh = BigInt(p % 64);
          let v = w[lo] >> sh;
          if ((p % 64) + g.wbits > 64) {
            v |= w[lo + 1] << BigInt(64 - (p % 64));
          }
          if ((v & g.entryMask) === want) return true;
        }
        if (Number(w[7] >> 56n) < g.per) break;
      }
    }
    return false;
  }

  add(fp) {
    if (this.has(fp)) return { inserted: false, duplicate: true };
    const g = this.geo;
    const rem = g.rem(fp);
    const h1 = g.home(fp);
    const h2 = g.alt(h1, rem);
    const first = this.bucketCount(Number(h2)) < this.bucketCount(Number(h1)) ? 1 : 0;
    for (let d = 0; d <= 7; d++) {
      for (let k = 0; k < 2; k++) {
        const c = first ^ k;
        const j = Number(g.step(c === 0 ? h1 : h2, BigInt(d)));
        const curN = this.bucketCount(j);
        if (curN < g.per) {
          const e = Geo.entry(rem, c, d);
          const p = curN * g.wbits;
          const lo = Math.floor(p / 64);
          const sh = BigInt(p % 64);
          this.buckets[j][lo] = BigInt.asUintN(64, this.buckets[j][lo] | (e << sh));
          if ((p % 64) + g.wbits > 64) {
            this.buckets[j][lo + 1] = BigInt.asUintN(64, this.buckets[j][lo + 1] | (e >> BigInt(64 - (p % 64))));
          }
          this.buckets[j][7] = BigInt.asUintN(64, (this.buckets[j][7] & ~(0xffn << 56n)) | (BigInt(curN + 1) << 56n));
          this.count++;
          return { inserted: true, bucket: j, slot: curN, h1: Number(h1), h2: Number(h2), c, d, rem, entry: e };
        }
      }
    }
    return { inserted: false, full: true };
  }

  extractBucket(j) {
    const g = this.geo;
    const w = this.buckets[j];
    const n = Math.min(this.bucketCount(j), g.per);
    const out = [];
    for (let i = 0; i < n; i++) {
      const p = i * g.wbits;
      const lo = Math.floor(p / 64);
      const sh = BigInt(p % 64);
      let v = w[lo] >> sh;
      if ((p % 64) + g.wbits > 64) {
        v |= w[lo + 1] << BigInt(64 - (p % 64));
      }
      const e = v & g.entryMask;
      out.push({ slot: i, entry: e, rem: e >> 4n, c: Number((e >> 3n) & 1n), d: Number(e & 7n), recoveredKey: g.key(j, e) });
    }
    return out;
  }
}

export function birthdayCollisionProb(nStates) {
  // 1 - exp(-n^2 / 2^65) from docs/architecture.md
  const n = Number(nStates);
  if (n <= 1) return 0;
  const x = (n * n) / Math.pow(2, 65);
  return 1 - Math.exp(-x);
}

export function simulateWarp(mode = "mask_loop", cycle = 0) {
  // 32 GPU threads in one warp processing frontier states with enabled masks
  const lanes = [];
  let activeCount = 0;
  let stallCount = 0;
  for (let t = 0; t < 32; t++) {
    // deterministic pseudo-state branch pattern per lane
    const actionCount = 1 + ((t * 7 + cycle * 3) % 6);
    const chosenSlot = (t * 11 + cycle * 5) % 28;
    if (mode === "inline") {
      // --inline: 28 action branches each duplicate hash+CAS, blowing I-cache (~95% stall, <4/32 active)
      const isActive = ((t + cycle * 5) % 9) === (chosenSlot % 9);
      const phase = isActive ? "EMIT_CAS" : "ICACHE_STALL";
      if (isActive) activeCount++;
      else stallCount++;
      lanes.push({ lane: t, phase, slot: chosenSlot, actionCount, stalled: !isActive });
    } else {
      // mask_loop: Phase 1 computes enabled(), Phase 2 iterates b &= b - 1 into ONE shared Sink::emit()
      const stepIdx = cycle % 8;
      const done = stepIdx >= actionCount;
      const phase = stepIdx === 0 ? "ENABLED_MASK" : done ? "BARRIER_SYNC" : "SINGLE_EMIT_CAS";
      if (!done) activeCount++;
      lanes.push({ lane: t, phase, slot: (chosenSlot + stepIdx) % 48, actionCount, stalled: false });
    }
  }
  return {
    mode,
    cycle,
    activeCount,
    stallCount,
    utilizationPct: Number(((activeCount / 32) * 100).toFixed(1)),
    lanes,
  };
}
