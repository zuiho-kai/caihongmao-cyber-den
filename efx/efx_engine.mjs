// EFX Need Not Exist (arXiv:2604.18216) — Exact Valuation, Brute-Force & Counterexample Engine
// Authors: Akrami, Mackenzie, Mayorov, Mehlhorn, Srinivas, Suzuki, Weidenbach (2026)

export const GOODS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'x', 'y'];
export const GOOD_TYPES = ['A', 'A', 'B', 'B', 'C', 'C', 'x', 'y'];

export const AGENTS = [
  { id: 'a', label: 'Alice (a)', own: 'A', others: ['B', 'C'], color: '#38bdf8', badge: '专属类型 A' },
  { id: 'b', label: 'Bob (b)',   own: 'B', others: ['A', 'C'], color: '#34d399', badge: '专属类型 B' },
  { id: 'c', label: 'Carol (c)', own: 'C', others: ['A', 'B'], color: '#fbbf24', badge: '专属类型 C' },
];

export function solveLambdaStar() {
  // Unique positive real root of 4z^4 + 4z^3 - 3z - 4 = 0 in (19/20, 1)
  let lo = 0.9;
  let hi = 1.0;
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi);
    const val = 4 * mid ** 4 + 4 * mid ** 3 - 3 * mid - 4;
    if (val < 0) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

export const LAMBDA_STAR = solveLambdaStar(); // ~0.957454515341
export const ETA_SUBADD = 2 ** (-1 / 6);    // ~0.890898718140
export const ALPHA_THM14 = 2 ** (-1 / 3);   // ~0.793700525984

export const THETAS = [
  (LAMBDA_STAR ** 2) / (2 * (1 + LAMBDA_STAR)),
  (LAMBDA_STAR ** -2) - 1,
  (1 - LAMBDA_STAR) / 2,
  (LAMBDA_STAR ** -1) - 1,
  (LAMBDA_STAR ** -2) - LAMBDA_STAR,
  LAMBDA_STAR + LAMBDA_STAR / (2 * (1 + LAMBDA_STAR)) - (LAMBDA_STAR ** -2),
];

export const MODES = {
  v: {
    id: 'v',
    name: 'v · 8物单调反例 (完整体)',
    shortName: '单调反例 v',
    summary: '保留第3.1节全部三元特例 (BCx / ACx / ABx = 7)：6,561 种全部分配中 EFX = 0。',
  },
  u: {
    id: 'u',
    name: 'u · 仅按最优两件套打分 (关闭特例)',
    shortName: '纯两件套 u',
    summary: '关闭三元特例 (全部按最优对子 1..6 估值)：恰好 24/6,561 个强迫 EFX (Ay | BCCx | AB)。',
  },
  subadditive: {
    id: 'subadditive',
    name: 'ṽ · 次加性几何缩放 (η = 2⁻¹/⁶)',
    shortName: '次加性 ṽ',
    summary: '令 ṽ(S) = η^(7−v(S)) ∈ [0.5, 1]：严格次加性且所有分配 α ≤ 2⁻¹/⁶ ≈ 0.8909。',
  },
  submodular: {
    id: 'submodular',
    name: 'w · 加权覆盖次模估值 (λ* ≈ 0.9575)',
    shortName: '次模覆盖 w',
    summary: '附录 A 6 组正权特征覆盖函数：满足边际递减次模性且所有分配 α ≤ λ* ≈ 0.9575。',
  },
};

function typesMask(mask) {
  let tm = 0; // bit 0:A, 1:B, 2:C, 3:x, 4:y
  if (mask & 0b00000011) tm |= 1;
  if (mask & 0b00001100) tm |= 2;
  if (mask & 0b00110000) tm |= 4;
  if (mask & 0b01000000) tm |= 8;
  if (mask & 0b10000000) tm |= 16;
  return tm;
}

const TYPE_BIT = { A: 1, B: 2, C: 4, x: 8, y: 16 };

function evalU(agentIdx, mask) {
  if (mask === 0) return 0;
  let pop = 0;
  for (let k = 0; k < 8; k++) if (mask & (1 << k)) pop++;
  if (pop === 1) return 1;

  const ownIdx = agentIdx;
  const o1 = (agentIdx + 1) % 3;
  const o2 = (agentIdx + 2) % 3;
  const ownBit = 1 << ownIdx;
  const o1Bit = 1 << o1;
  const o2Bit = 1 << o2;
  const xBit = 8;
  const yBit = 16;
  const tm = typesMask(mask);

  // Best pair in S (since distinct goods of same type have identical type, only distinct-type pairs matter above 1)
  if ((tm & ownBit) && (tm & yBit)) return 6;
  if ((tm & o1Bit) && (tm & o2Bit)) return 5;
  if ((tm & ownBit) && (tm & xBit)) return 4;
  if ((tm & yBit) && ((tm & o1Bit) || (tm & o2Bit))) return 3;
  if ((tm & ownBit) && ((tm & o1Bit) || (tm & o2Bit))) return 2;
  return 1;
}

function evalV(agentIdx, mask) {
  if (mask === 0) return 0;
  const o1 = (agentIdx + 1) % 3;
  const o2 = (agentIdx + 2) % 3;
  const tm = typesMask(mask);
  const exc = (1 << o1) | (1 << o2) | 8; // UVx
  if ((tm & exc) === exc) return 7;
  return evalU(agentIdx, mask);
}

function evalW(agentIdx, mask) {
  if (mask === 0) return 0;
  const tm = typesMask(mask);
  const T = 1 << agentIdx;
  const U = 1 << ((agentIdx + 1) % 3);
  const V = 1 << ((agentIdx + 2) % 3);
  const X = 8;
  const Y = 16;
  const chi = (req) => ((tm & req) ? 1 : 0);
  return (
    THETAS[0] * (chi(T | U) + chi(T | V)) +
    THETAS[1] * chi(X) +
    THETAS[2] * (chi(T | U | X) + chi(T | V | X)) +
    THETAS[3] * chi(Y) +
    THETAS[4] * (chi(U | Y) + chi(V | Y)) +
    THETAS[5] * (chi(U | X | Y) + chi(V | X | Y))
  );
}

export const TABLES = {
  u: [0, 1, 2].map((i) => Float64Array.from({ length: 256 }, (_, m) => evalU(i, m))),
  v: [0, 1, 2].map((i) => Float64Array.from({ length: 256 }, (_, m) => evalV(i, m))),
  subadditive: [0, 1, 2].map((i) =>
    Float64Array.from({ length: 256 }, (_, m) => (m === 0 ? 0 : ETA_SUBADD ** (7 - evalV(i, m))))
  ),
  submodular: [0, 1, 2].map((i) => Float64Array.from({ length: 256 }, (_, m) => evalW(i, m))),
};

export function maskToLabel(mask) {
  if (mask === 0) return '∅';
  let s = '';
  for (let k = 0; k < 8; k++) if (mask & (1 << k)) s += GOOD_TYPES[k];
  return s;
}

export function maskToTokens(mask) {
  const out = [];
  for (let k = 0; k < 8; k++) if (mask & (1 << k)) out.push(GOODS[k]);
  return out;
}

export function evalBundle(mode, agentIdx, mask) {
  return TABLES[mode][agentIdx][mask];
}

export function explainBundle(mode, agentIdx, mask) {
  if (mask === 0) return { value: 0, reason: '空包裹 ∅ → 0', features: [] };
  const own = AGENTS[agentIdx].own;
  const [o1, o2] = AGENTS[agentIdx].others;
  const tm = typesMask(mask);
  const vRaw = TABLES.v[agentIdx][mask];
  const uRaw = TABLES.u[agentIdx][mask];

  if (mode === 'u') {
    const mapDesc = {
      6: `含首选对子 ${own}y → 6`,
      5: `含互补对子 ${o1}${o2} → 5`,
      4: `含次选对子 ${own}x → 4`,
      3: `含他人与 y 对子 (${o1}y/${o2}y) → 3`,
      2: `含自己与他类对子 (${own}${o1}/${own}${o2}) → 2`,
      1: `仅单件或同型对子 / xy → 1`,
    };
    return { value: uRaw, reason: mapDesc[uRaw], features: [] };
  }
  if (mode === 'v') {
    if (vRaw === 7) {
      return { value: 7, reason: `触发三元特例 ${o1}${o2}x → 7（反例核心炸弹）`, features: [] };
    }
    return explainBundle('u', agentIdx, mask);
  }
  if (mode === 'subadditive') {
    const val = TABLES.subadditive[agentIdx][mask];
    return {
      value: val,
      reason: `v=${vRaw} → η^(7−${vRaw}) = ${val.toFixed(4)}`,
      features: [],
    };
  }
  // submodular weighted coverage
  const T = 1 << agentIdx;
  const U = 1 << ((agentIdx + 1) % 3);
  const V = 1 << ((agentIdx + 2) % 3);
  const X = 8;
  const Y = 16;
  const defs = [
    { label: `χ(${own}${o1})`, w: THETAS[0], hit: !!(tm & (T | U)) },
    { label: `χ(${own}${o2})`, w: THETAS[0], hit: !!(tm & (T | V)) },
    { label: `χ(x)`, w: THETAS[1], hit: !!(tm & X) },
    { label: `χ(${own}${o1}x)`, w: THETAS[2], hit: !!(tm & (T | U | X)) },
    { label: `χ(${own}${o2}x)`, w: THETAS[2], hit: !!(tm & (T | V | X)) },
    { label: `χ(y)`, w: THETAS[3], hit: !!(tm & Y) },
    { label: `χ(${o1}y)`, w: THETAS[4], hit: !!(tm & (U | Y)) },
    { label: `χ(${o2}y)`, w: THETAS[4], hit: !!(tm & (V | Y)) },
    { label: `χ(${o1}xy)`, w: THETAS[5], hit: !!(tm & (U | X | Y)) },
    { label: `χ(${o2}xy)`, w: THETAS[5], hit: !!(tm & (V | X | Y)) },
  ];
  const val = TABLES.submodular[agentIdx][mask];
  const hitCount = defs.filter((d) => d.hit).length;
  return {
    value: val,
    reason: `覆盖 ${hitCount}/10 组特征 → 权重和 ${val.toFixed(5)}`,
    features: defs,
  };
}

export function verifySubmodularityAllPairs() {
  const w0 = TABLES.submodular[0];
  let checked = 0;
  let violations = 0;
  let maxDrop = 0;
  for (let s = 0; s < 256; s++) {
    for (let t = 0; t < 256; t++) {
      if ((s & t) !== s) continue;
      for (let g = 0; g < 8; g++) {
        if (t & (1 << g)) continue;
        checked++;
        const mgS = w0[s | (1 << g)] - w0[s];
        const mgT = w0[t | (1 << g)] - w0[t];
        if (mgS + 1e-12 < mgT) violations++;
        if (mgS - mgT > maxDrop) maxDrop = mgS - mgT;
      }
    }
  }
  const allPos = THETAS.every((t) => t > 0);
  return { checked, violations, allPositiveWeights: allPos, maxDiminishingGap: maxDrop };
}

export function auditAllocation(assignments, mode = 'v') {
  const valTable = TABLES[mode];
  const masks = [0, 0, 0];
  const charity = [];
  for (let k = 0; k < 8; k++) {
    const owner = assignments[k];
    if (owner === 0 || owner === 1 || owner === 2) {
      masks[owner] |= 1 << k;
    } else {
      charity.push(GOODS[k]);
    }
  }

  const values = [0, 1, 2].map((i) => valTable[i][masks[i]]);
  const checks = [];
  let isEFX = true;
  let isEF1 = true;
  let isEF2X = true;
  let minAlpha = 1.0;
  let worstViolation = null;

  for (let i = 0; i < 3; i++) {
    const ownVal = values[i];
    for (let j = 0; j < 3; j++) {
      if (i === j) continue;
      const mj = masks[j];
      const fullVal = valTable[i][mj];
      const perDrop = [];
      let worstRemVal = 0;
      let worstDropGood = null;
      let minRemVal = Infinity;
      let pairEF2X = true;

      if (mj !== 0) {
        for (let g = 0; g < 8; g++) {
          if (!(mj & (1 << g))) continue;
          const remMask = mj ^ (1 << g);
          const remVal = valTable[i][remMask];
          const violatesEFX = ownVal + 1e-12 < remVal;
          const ratio = remVal > 0 ? Math.min(1, ownVal / remVal) : 1;
          perDrop.push({
            goodIdx: g,
            good: GOODS[g],
            remMask,
            remLabel: maskToLabel(remMask),
            remVal,
            violatesEFX,
            ratio,
          });
          if (remVal > worstRemVal) {
            worstRemVal = remVal;
            worstDropGood = GOODS[g];
          }
          if (remVal < minRemVal) minRemVal = remVal;

          for (let g2 = g + 1; g2 < 8; g2++) {
            if (!(mj & (1 << g2))) continue;
            const rem2Val = valTable[i][remMask ^ (1 << g2)];
            if (ownVal + 1e-12 < rem2Val) pairEF2X = false;
          }
        }
      } else {
        minRemVal = 0;
      }

      const alphaIJ = worstRemVal > 0 ? Math.min(1, ownVal / worstRemVal) : 1;
      const efxOk = ownVal + 1e-12 >= worstRemVal;
      const ef1Ok = fullVal <= ownVal + 1e-12 || minRemVal <= ownVal + 1e-12;

      if (!efxOk) isEFX = false;
      if (!ef1Ok) isEF1 = false;
      if (!pairEF2X) isEF2X = false;
      if (alphaIJ < minAlpha) {
        minAlpha = alphaIJ;
        worstViolation = {
          i,
          j,
          agentI: AGENTS[i].id,
          agentJ: AGENTS[j].id,
          ownVal,
          worstRemVal,
          droppedGood: worstDropGood,
          alphaIJ,
        };
      }

      checks.push({
        i,
        j,
        ownVal,
        fullVal,
        worstRemVal,
        worstDropGood,
        alphaIJ,
        efxOk,
        ef1Ok,
        ef2xOk: pairEF2X,
        perDrop,
      });
    }
  }

  return {
    assignments: [...assignments],
    masks,
    labels: masks.map(maskToLabel),
    tokens: masks.map(maskToTokens),
    charity,
    values,
    explanations: [0, 1, 2].map((i) => explainBundle(mode, i, masks[i])),
    checks,
    isEFX,
    isEF1,
    isEF2X,
    minAlpha,
    worstViolation,
  };
}

export function exhaustiveScan(mode = 'v', charityGoodIdx = -1) {
  const valTable = TABLES[mode];
  const activeIndices = [];
  for (let k = 0; k < 8; k++) if (k !== charityGoodIdx) activeIndices.push(k);
  const total = 3 ** activeIndices.length;

  let efxCount = 0;
  let ef1Count = 0;
  let ef2xCount = 0;
  let maxAlpha = -1;
  let bestAssign = null;
  const uniqueShapes = new Map();
  const grid = new Float32Array(total);
  const efxFlags = new Uint8Array(total);
  const sizeStats = new Map();

  for (let code = 0; code < total; code++) {
    let tmp = code;
    const masks = [0, 0, 0];
    const counts = [0, 0, 0];
    const assign = new Int8Array(8).fill(-1);
    for (let pos = activeIndices.length - 1; pos >= 0; pos--) {
      const owner = tmp % 3;
      tmp = (tmp / 3) | 0;
      const gIdx = activeIndices[pos];
      assign[gIdx] = owner;
      masks[owner] |= 1 << gIdx;
      counts[owner]++;
    }

    let isEFX = true;
    let isEF1 = true;
    let isEF2X = true;
    let minAlpha = 1.0;

    for (let i = 0; i < 3; i++) {
      const vi = valTable[i][masks[i]];
      for (let j = 0; j < 3; j++) {
        if (i === j || masks[j] === 0) continue;
        const mj = masks[j];
        let existsEf1Drop = valTable[i][mj] <= vi + 1e-12;
        for (let g = 0; g < 8; g++) {
          if (!(mj & (1 << g))) continue;
          const rem = mj ^ (1 << g);
          const vDrop = valTable[i][rem];
          if (vDrop > 0) {
            const r = vi < vDrop ? vi / vDrop : 1.0;
            if (r < minAlpha) minAlpha = r;
          }
          if (vi + 1e-12 < vDrop) isEFX = false;
          if (vDrop <= vi + 1e-12) existsEf1Drop = true;
          if (isEF2X) {
            for (let g2 = g + 1; g2 < 8; g2++) {
              if (!(mj & (1 << g2))) continue;
              if (vi + 1e-12 < valTable[i][rem ^ (1 << g2)]) {
                isEF2X = false;
                break;
              }
            }
          }
        }
        if (!existsEf1Drop) isEF1 = false;
      }
    }

    grid[code] = minAlpha;
    if (isEFX) {
      efxCount++;
      efxFlags[code] = 1;
      const shape = masks.map(maskToLabel).join(' | ');
      if (!uniqueShapes.has(shape)) uniqueShapes.set(shape, Array.from(assign));
    }
    if (isEF1) ef1Count++;
    if (isEF2X) ef2xCount++;
    if (minAlpha > maxAlpha + 1e-12) {
      maxAlpha = minAlpha;
      bestAssign = Array.from(assign);
    }

    const pat = [...counts].sort((x, y) => x - y).join(',');
    const prev = sizeStats.get(pat) || { pattern: pat, count: 0, efx: 0, maxAlpha: 0 };
    prev.count++;
    if (isEFX) prev.efx++;
    if (minAlpha > prev.maxAlpha) prev.maxAlpha = minAlpha;
    sizeStats.set(pat, prev);
  }

  return {
    mode,
    charityGood: charityGoodIdx >= 0 ? GOODS[charityGoodIdx] : null,
    total,
    efxCount,
    ef1Count,
    ef2xCount,
    maxAlpha,
    bestAssign,
    sampleEFX: Array.from(uniqueShapes.entries()).map(([shape, assign]) => ({ shape, assign })),
    grid,
    efxFlags,
    sizeStats: Array.from(sizeStats.values()).sort((a, b) => b.maxAlpha - a.maxAlpha),
  };
}

export function analyzePlaceY(yTarget) {
  // Base configuration from Lemma 3.3:
  // Agent a gets {B1, C1, x} (BCx = 7), Agent b gets {A1, C2} (AC = 5), Agent c gets {A2, B2} (AB = 5)
  // yTarget in {0, 1, 2} places y into a, b, or c.
  const base = [1, 2, 0, 2, 0, 1, 0, yTarget];
  const audit = auditAllocation(base, 'v');
  return {
    yTarget,
    targetLabel: AGENTS[yTarget].label,
    audit,
    summary:
      yTarget === 0
        ? '把 y 放进 Alice 的 BCx → 形成 BCxy；拿掉 x 后剩 BCy，内含 By (=6 > Bob 自持 AC=5) 且含 Cy (=6 > Carol 自持 AB=5)，Bob 与 Carol 双双爆炸！'
        : yTarget === 1
        ? '把 y 放进 Bob 的 AC → 形成 ACy；拿掉 A 后剩 Cy (=6 > Carol 自持 AB=5)，Carol 当场违约！'
        : '把 y 放进 Carol 的 AB → 形成 ABy；拿掉 A 后剩 By (=6 > Bob 自持 AC=5)，Bob 当场违约！',
  };
}

export function buildExtendedInstance(nAgents, alpha = 1.0) {
  const n = Math.max(3, Math.min(10, Math.floor(nAgents)));
  const k = n - 3;
  const m = 8 + k;
  const L = Math.floor(7 / alpha) + 1;
  const agents = ['a', 'b', ...Array.from({ length: k + 1 }, (_, i) => (k === 0 ? 'c' : `c${i + 1}`))];
  const luxuryGoods = Array.from({ length: k }, (_, i) => `h${i + 1}`);
  const goods = [...GOODS, ...luxuryGoods];
  return {
    n,
    m,
    k,
    L,
    alpha,
    agents,
    luxuryGoods,
    goods,
    proofChain:
      k === 0
        ? '基础核 n=3, m=8：无奢侈品 H，直接由第 3.1 节触发 0/6,561 绝杀。'
        : `将原第 3 位玩家 c 复制为 ${k + 1} 位等价替身 (${agents.slice(2).join(', ')})，并新增 ${k} 件仅替身认账的奢侈品 H={${luxuryGoods.join(', ')}} (每件单价 L=${L} > v_c(G)/α=${(7 / alpha).toFixed(2)})。由鸽巢原理至少 1 名替身 c_t* 分不到任何 H，从而所有持有 H 的替身只能独占单件 H（若多拿一件 G 物品，删去那件后仍≥L 立刻触发 c_t* 嫉妒）；最终剩余恰好 3 名核心玩家共享 8 件核心物品 G，完美归约回 0 解内核！`,
  };
}

export const APPROX_BARRIERS = [
  {
    id: 'general',
    label: '一般单调估值 (Monotone)',
    lower: 0.0,
    upper: 0.0,
    detail: '把 {1..7} 映射为 L^k：可令任何 α > 0 均无解 (任意不可近似)',
    status: '已封死',
  },
  {
    id: 'subadditive',
    label: '单调次加性 (Subadditive)',
    lower: 0.5,
    upper: ETA_SUBADD,
    detail: '已知普遍存在 1/2-EFX；本文定理 4.1 给出 8 物上界 η = 2^(-1/6) ≈ 0.8909',
    status: '区间 [0.500, 0.891]',
  },
  {
    id: 'submodular',
    label: '单调次模 / 加权覆盖 (Submodular)',
    lower: 0.5,
    upper: LAMBDA_STAR,
    detail: '定理 4.2 用 6 组正权特征覆盖逼出上界 λ* ≈ 0.9575 (4z⁴+4z³−3z−4=0 唯一正根)',
    status: '区间 [0.500, 0.957]',
  },
  {
    id: 'thm14',
    label: '3人特解：1 次加性 + 2 单调 (Thm 1.4)',
    lower: ALPHA_THM14,
    upper: 1.0,
    detail: '前 2 人可获精确 1.0-EFX，仅 1 名次加性玩家承担 2^(-1/3) ≈ 0.7937 折损',
    status: '正突破 0.794 + 1.0',
  },
  {
    id: 'additive3',
    label: '加性估值 (Additive, n≤3)',
    lower: 1.0,
    upper: 1.0,
    detail: 'Chaudhury–Garg–Mehlhorn (2020) 已证 3 人加性恒存在 EFX；n≥4 仍为最大悬案',
    status: '恒成立 1.0',
  },
];

export const SAT_BENCHMARKS = [
  { m: 6, vars: '6,084', clausesInit: '189,735', clausesRed: '43,813', solver: 'SPASS-SAT', time: '0.53 s', mem: '44 MB', result: 'UNSAT (恒存在 EFX)' },
  { m: 7, vars: '24,384', clausesInit: '2,596,677', clausesRed: '680,779 (核 82,417)', solver: 'SPASS-SAT / CaDiCaL', time: '30 h / 26 h', mem: '35 GB / 37 GB DRAT', result: 'UNSAT · Lean4+DRAT-trim 认证' },
  { m: 8, vars: '97,920', clausesInit: '29,202,318', clausesRed: '8,138,126', solver: 'CaDiCaL / SPASS-SAT', time: '3 h / 20 h', mem: 'EPYC 9754 128核 2TB', result: 'SAT · 发现首个 3人8物反例！' },
];

export const PRESETS = {
  forced_u: {
    name: '强迫唯一型 Ay | BCCx | AB',
    assign: [0, 2, 1, 2, 1, 1, 1, 0], // a:{A1,y}, b:{B1,C1,C2,x}, c:{A2,B2}
    desc: '第3.1节公式(4)：在仅两件套 u 下是唯一强迫 EFX (a=6, b=5, c=5)；打开特例 v 后 b 删去 C 剩 BCx=7 > a 的 Ay=6，当场击穿！',
  },
  submodular_peak: {
    name: '次模峰值 BCx | AAC | By',
    assign: [1, 1, 0, 2, 0, 1, 0, 2], // a:{B1,C1,x}, b:{A1,A2,C2}, c:{B2,y}
    desc: '加权覆盖次模估值 w 全场最高近似比 α = λ* ≈ 0.957455：c 自持 By=t/λ*，删掉 a 的 B1 后剩 Cx=t/λ*²，比值恰好卡在 λ*！',
  },
  subadditive_peak: {
    name: '次加性峰值 AABB | Cx | Cy',
    assign: [0, 0, 0, 0, 1, 2, 1, 2], // a:{A1,A2,B1,B2}, b:{C1,x}, c:{C2,y}
    desc: '次加性缩放 ṽ 下最高近似比 η = 2⁻¹/⁶ ≈ 0.890899：Bob 拿 Cx(v=1) 看 Alice 删 A1 剩 ABB(v=2) 与 Carol 拿 Cy(v=6) 看删 A1 剩 ABB(v=2) 不嫉妒，仅差一步 η！',
  },
  lockout_trap: {
    name: '互锁陷阱 BCx | AC | ABy (y 落 c)',
    assign: [1, 2, 0, 2, 0, 1, 0, 2], // a:{B1,C1,x}, b:{A1,C2}, c:{A2,B2,y}
    desc: '引理3.3演示：Alice 拿走异常三件套 BCx(=7)，迫使 Bob=AC(=5) 与 Carol=AB(=5)，剩余 y 丢给 Carol 成 ABy，删 A 剩 By(=6) 令 Bob 爆嫉妒！',
  },
  charity_drop_x: {
    name: '公益抽走 x → 7物重生 AAB | BC | Cy',
    assign: [0, 0, 0, 1, 1, 2, -1, 2], // a:{A1,A2,B1}, b:{B2,C1}, c:{C2,y}, charity:{x}
    desc: '把 x 留作未分配公益池（余 7 件）：立刻涌现 96 种 7 物 EFX 分配，如 AAB(2) | BC(2) | Cy(6)！',
  },
  charity_drop_y: {
    name: '公益抽走 y → 7物重生 AA | BB | CCx',
    assign: [0, 0, 1, 1, 2, 2, 2, -1], // a:{A1,A2}, b:{B1,B2}, c:{C1,C2,x}, charity:{y}
    desc: '把 y 留作公益池（余 7 件）：每人领回自己同型对子（a=AA, b=BB, c=CCx），单调 v 下完美 EFX！',
  },
};
