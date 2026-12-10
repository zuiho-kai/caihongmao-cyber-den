/**
 * Cellgent Morphospace Engine (ES Module)
 * Faithful discrete-event implementation of:
 *   1. Zhang, Goldstein & Levin (2024), "Classical Sorting Algorithms as a Model of Morphogenesis", arXiv:2401.05375
 *   2. Zhang & Levin (2024), Cell_2D morphogenesis sorting (Cell2D.py)
 *   3. Levin (2026), "Ingressing Minds" & Quanta Magazine Platonic Space Hypothesis (2026-11-30)
 */

export const ALGO_META = {
  bubble: { id: "bubble", label: "Bubble", zh: "冒泡细胞", color: "#38bdf8", desc: "只看左右 ±1 邻居；无包袱死磕到底" },
  selection: { id: "selection", label: "Selection", zh: "选择细胞", color: "#fbbf24", desc: "持游标 idealPos 跨阵列探测并长跳换位" },
  insertion: { id: "insertion", label: "Insertion", zh: "插入细胞", color: "#a78bfa", desc: "扫描左前缀有序性；遇冻结障碍分段重置" },
};

export const PLATONIC_DEBATE_NODES = [
  {
    id: "platonic-rocks",
    speaker: "Michael Levin · 柏拉图空间“静态岩石”",
    role: "Tufts University · 2026 Philosophies",
    color: "#38bdf8",
    claim: "数学常数 (π, e)、分形几何与数论真理早已作为非物理秩序存在，物理宇宙只是把它们投影出来。",
    evidence: "不同计算基底、宇宙偶然之外，圆周率与质数分布处处等价。",
  },
  {
    id: "dynamic-attractors",
    speaker: "Michael Levin · 动态智能策略“涌入 (Ingressing)”",
    role: "Ingressing Minds · Platonic Space Hypothesis",
    color: "#fbbf24",
    claim: "柏拉图空间不止有静态几何，还包含多约束满足、延迟满足(DG)与细胞级形态发生策略。",
    evidence: "冒泡排序加障碍无需人为编码就涌现出先退后进的绕路策略；异种嵌合细胞无识别码却自发聚类。",
  },
  {
    id: "atavism-determinism",
    speaker: "Sara Walker · 工程确定论与返祖重编程",
    role: "Arizona State Univ. · Quanta 2026-11-30",
    color: "#fb7185",
    claim: "冒泡绕障并非从“宇宙之外”下载新魂，而是局部确定性规则在特定边界条件下的必然轨道。",
    evidence: "Xenobots 与无大脑行为源于演化写进基因组的古老调控回路（Atavism）或局部状态机相位流。",
  },
  {
    id: "empiricism-sole",
    speaker: "Ricard Solé · 实验测绘取代形而上假说",
    role: "UPF Complex Systems Lab · Quanta 2026-11-30",
    color: "#34d399",
    claim: "蜥蜴尾巴移植成脚趾之所以震撼，是因为多尺度集体决策的机理尚未测绘完，应追问哪些基因被重新表达。",
    evidence: "把极简算法当成实验生物体一样“打表探测未知能力”，才是最有价值的科学方法论。",
  },
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleWithRng(arr, rng) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Monotonicity error: count of adjacent inversions a[i] < a[i-1] (ascending target). */
export function computeMonotonicityError(values) {
  let err = 0;
  for (let i = 1; i < values.length; i++) {
    if (values[i] < values[i - 1]) err++;
  }
  return err;
}

/** Sortedness (%) matching Zhang & Levin (N - E) / N * 100. */
export function computeSortednessPct(values) {
  if (!values.length) return 100;
  return ((values.length - computeMonotonicityError(values)) / values.length) * 100;
}

export function dedupArray(arr) {
  const res = [];
  for (const x of arr) {
    if (res.length === 0 || res[res.length - 1] !== x) res.push(x);
  }
  return res;
}

/**
 * Delayed Gratification metrics matching analysis/delay_gratification_analysis.py:
 * When monotonicity error rises (d[i] > 0) and then drops (d[j] < 0),
 * DG ratio = -(d[j] + d[i]) / d[i] = (|drop| - rise) / rise.
 */
export function computeDGMetrics(errHist) {
  const compressed = [];
  for (let s = 0; s < errHist.length; s++) {
    if (compressed.length === 0 || compressed[compressed.length - 1].v !== errHist[s]) {
      compressed.push({ step: s, v: errHist[s] });
    }
  }
  if (compressed.length < 3) {
    return { avgDG: 0, maxDG: 0, events: [] };
  }
  const runs = [];
  let runStart = compressed[0].step;
  let runEnd = compressed[1].step;
  let curDelta = compressed[1].v - compressed[0].v;
  for (let i = 2; i < compressed.length; i++) {
    const dv = compressed[i].v - compressed[i - 1].v;
    if (curDelta * dv > 0) {
      curDelta += dv;
      runEnd = compressed[i].step;
    } else {
      runs.push({ startStep: runStart, endStep: runEnd, delta: curDelta });
      runStart = compressed[i - 1].step;
      runEnd = compressed[i].step;
      curDelta = dv;
    }
  }
  runs.push({ startStep: runStart, endStep: runEnd, delta: curDelta });

  const events = [];
  let sumDG = 0;
  let maxDG = -Infinity;
  const firstRise = runs.findIndex((r) => r.delta > 0);
  if (firstRise >= 0) {
    let i = firstRise;
    while (i < runs.length - 1) {
      const r1 = runs[i];
      const r2 = runs[i + 1];
      if (r2.delta > 0) break;
      const ratio = -(r2.delta + r1.delta) / r1.delta;
      events.push({
        startStep: r1.startStep,
        peakStep: r1.endStep,
        endStep: r2.endStep,
        rise: r1.delta,
        drop: r2.delta,
        netGain: -(r2.delta + r1.delta),
        ratio,
      });
      sumDG += ratio;
      if (ratio > maxDG) maxDG = ratio;
      i += 2;
    }
  }
  return {
    avgDG: events.length ? sumDG / events.length : 0,
    maxDG: events.length ? maxDG : 0,
    events,
  };
}

/**
 * Spatial aggregation metric matching cell_type_aggregation_analysis.py:
 * fraction of cells whose right neighbor shares the same label/algotype.
 */
export function computeAggregation(labels) {
  if (!labels.length) return { aggValue: 0, islands: 0, maxCluster: 0 };
  let matches = 0;
  let islands = 1;
  let curRun = 1;
  let maxCluster = 1;
  for (let i = 0; i < labels.length - 1; i++) {
    if (labels[i] === labels[i + 1]) {
      matches++;
      curRun++;
      if (curRun > maxCluster) maxCluster = curRun;
    } else {
      islands++;
      curRun = 1;
    }
  }
  return {
    aggValue: matches / labels.length,
    islands,
    maxCluster,
  };
}

function makeSnapshot(cells, step, lastMove, frozenBumps) {
  const values = cells.map((c) => c.value);
  const labels = cells.map((c) => c.label);
  const err = computeMonotonicityError(values);
  const agg = computeAggregation(labels);
  return {
    step,
    cells: cells.map((c) => ({ ...c })),
    values,
    err,
    sortedness: ((values.length - err) / values.length) * 100,
    aggValue: agg.aggValue,
    islands: agg.islands,
    maxCluster: agg.maxCluster,
    lastMove: lastMove ? { ...lastMove } : null,
    frozenBumps,
  };
}

/**
 * Create a Cell-View asynchronous sorting simulation with full snapshot rewind.
 */
export function createCellSimulation({
  values,
  algotypes,
  dirs,
  frozen,
  labels,
  immovable = false,
  seed = 101,
}) {
  const n = values.length;
  const rng = mulberry32(seed);
  const cells = values.map((v, i) => {
    const d = dirs ? dirs[i] : 1;
    const alg = Array.isArray(algotypes) ? algotypes[i] : algotypes || "bubble";
    const lbl = labels ? labels[i] : alg;
    return {
      id: i,
      value: v,
      algotype: alg,
      label: lbl,
      dir: d,
      frozen: frozen ? Boolean(frozen[i]) : false,
      idealPos: d === -1 ? n - 1 : 0,
      swaps: 0,
    };
  });

  let stepCount = 0;
  let idleStreak = 0;
  let frozenBumps = 0;
  let totalAttempts = 0;
  const snapshots = [makeSnapshot(cells, 0, null, 0)];

  function doSwap(i, j, actorAlg) {
    const tmp = cells[i];
    cells[i] = cells[j];
    cells[j] = tmp;
    cells[i].swaps++;
    cells[j].swaps++;
    stepCount++;
    idleStreak = 0;
    const snap = makeSnapshot(
      cells,
      stepCount,
      { from: i, to: j, actorAlg, movedVal: cells[j].value, otherVal: cells[i].value },
      frozenBumps
    );
    snapshots.push(snap);
    return snap;
  }

  function stepOneAttempt() {
    if (idleStreak > n * 120) return { done: true, swapped: false };
    totalAttempts++;
    const idx = Math.floor(rng() * n);
    const c = cells[idx];
    if (c.frozen) {
      idleStreak++;
      return { done: false, swapped: false };
    }
    const alg = c.algotype;
    const d = c.dir;

    if (alg === "bubble") {
      const checkRight = rng() < 0.5;
      const nbr = checkRight ? idx + 1 : idx - 1;
      if (nbr >= 0 && nbr < n) {
        if (cells[nbr].frozen && immovable) {
          frozenBumps++;
          idleStreak++;
          return { done: false, swapped: false, bumped: true };
        }
        const want =
          d === 1
            ? checkRight
              ? c.value > cells[nbr].value
              : c.value < cells[nbr].value
            : checkRight
              ? c.value < cells[nbr].value
              : c.value > cells[nbr].value;
        if (want) {
          const snap = doSwap(idx, nbr, "bubble");
          return { done: false, swapped: true, snap };
        }
      }
    } else if (alg === "selection") {
      const ip = c.idealPos;
      if (ip >= 0 && ip < n && ip !== idx) {
        if (cells[ip].frozen) {
          c.idealPos = d === -1 ? ip - 1 : ip + 1;
          frozenBumps++;
        } else {
          const advance = d === 1 ? c.value >= cells[ip].value : c.value <= cells[ip].value;
          if (advance) {
            c.idealPos = d === -1 ? ip - 1 : ip + 1;
          } else {
            const snap = doSwap(idx, ip, "selection");
            return { done: false, swapped: true, snap };
          }
        }
      }
    } else if (alg === "insertion") {
      let ok = true;
      if (d === 1) {
        let prev = -1e9;
        for (let k = 0; k < idx; k++) {
          if (cells[k].frozen) {
            prev = -1e9;
            continue;
          }
          if (cells[k].value < prev) {
            ok = false;
            break;
          }
          prev = cells[k].value;
        }
        if (ok && idx > 0) {
          if (cells[idx - 1].frozen && immovable) {
            frozenBumps++;
          } else if (c.value < cells[idx - 1].value) {
            const snap = doSwap(idx, idx - 1, "insertion");
            return { done: false, swapped: true, snap };
          }
        }
      } else {
        let prev = 1e9;
        for (let k = 0; k < idx; k++) {
          if (cells[k].frozen) {
            prev = 1e9;
            continue;
          }
          if (cells[k].value > prev) {
            ok = false;
            break;
          }
          prev = cells[k].value;
        }
        if (ok && idx > 0) {
          if (cells[idx - 1].frozen && immovable) {
            frozenBumps++;
          } else if (c.value > cells[idx - 1].value) {
            const snap = doSwap(idx, idx - 1, "insertion");
            return { done: false, swapped: true, snap };
          }
        }
      }
    }
    idleStreak++;
    return { done: idleStreak > n * 120, swapped: false };
  }

  function advanceSwaps(maxSwaps = 1, maxTries = 2500) {
    let made = 0;
    let tries = 0;
    let done = false;
    while (made < maxSwaps && tries < maxTries) {
      const r = stepOneAttempt();
      tries++;
      if (r.swapped) made++;
      if (r.done) {
        done = true;
        break;
      }
    }
    return { made, done, latest: snapshots[snapshots.length - 1] };
  }

  function runToCompletion(maxSwaps = 12000) {
    let tries = 0;
    while (stepCount < maxSwaps && tries < maxSwaps * 40) {
      const r = stepOneAttempt();
      tries++;
      if (r.done) break;
    }
    return getSummary();
  }

  function toggleFrozenAt(pos) {
    if (pos >= 0 && pos < n) {
      cells[pos].frozen = !cells[pos].frozen;
      idleStreak = 0;
      const snap = makeSnapshot(cells, stepCount, null, frozenBumps);
      snapshots[snapshots.length - 1] = snap;
      return snap;
    }
    return null;
  }

  function getSummary() {
    const errHist = snapshots.map((s) => s.err);
    const aggHist = snapshots.map((s) => s.aggValue);
    const dg = computeDGMetrics(errHist);
    const last = snapshots[snapshots.length - 1];
    return {
      snapshots,
      errHist,
      aggHist,
      dg,
      finalErr: last.err,
      finalSortedness: last.sortedness,
      peakAgg: Math.max(...aggHist),
      finalAgg: last.aggValue,
      totalSwaps: stepCount,
      frozenBumps,
      totalAttempts,
    };
  }

  return {
    n,
    cells,
    snapshots,
    stepOneAttempt,
    advanceSwaps,
    runToCompletion,
    toggleFrozenAt,
    getSummary,
  };
}

/**
 * Traditional top-down sorting counterparts under Movable vs Immovable frozen cells.
 */
export function runTraditionalWithFrozen(values, algotype, frozen, immovable = false) {
  const n = values.length;
  const arr = values.slice();
  const frz = frozen.slice();
  const errHist = [computeMonotonicityError(arr)];
  let swaps = 0;

  function swapIdx(i, j) {
    [arr[i], arr[j]] = [arr[j], arr[i]];
    [frz[i], frz[j]] = [frz[j], frz[i]];
    swaps++;
    errHist.push(computeMonotonicityError(arr));
  }

  if (algotype === "bubble") {
    for (let pass = 0; pass < n; pass++) {
      let moved = false;
      for (let j = 0; j < n - 1 - pass; j++) {
        if (frz[j]) continue; // top-down active cursor cannot move if frozen
        if (immovable && frz[j + 1]) continue;
        if (arr[j] > arr[j + 1]) {
          swapIdx(j, j + 1);
          moved = true;
        }
      }
      if (!moved) break;
    }
  } else if (algotype === "selection") {
    for (let i = 0; i < n - 1; i++) {
      if (frz[i] && immovable) continue;
      let minIdx = i;
      for (let j = i + 1; j < n; j++) {
        if (frz[j] && (immovable || !immovable)) {
          // A frozen cell fails to participate or blocks selection as a defective slot
          if (immovable) continue;
        }
        if (arr[j] < arr[minIdx]) minIdx = j;
      }
      if (minIdx !== i && !(immovable && (frz[i] || frz[minIdx]))) {
        if (!frz[i]) {
          swapIdx(i, minIdx);
        }
      }
    }
  } else if (algotype === "insertion") {
    for (let i = 1; i < n; i++) {
      if (frz[i]) continue;
      let j = i;
      while (j > 0) {
        if (immovable && frz[j - 1]) break;
        if (arr[j] < arr[j - 1]) {
          swapIdx(j, j - 1);
          j--;
        } else {
          break;
        }
      }
    }
  }

  return {
    values: arr,
    frozen: frz,
    errHist,
    dg: computeDGMetrics(errHist),
    finalErr: errHist[errHist.length - 1],
    finalSortedness: computeSortednessPct(arr),
    swaps,
  };
}

/**
 * Run fast Monte Carlo comparison across frozen counts 0..3 for M2 dashboard.
 */
export function runMonteCarloSweep({ nCells = 40, trials = 25, immovable = false, seed = 2026 } = {}) {
  const rng = mulberry32(seed);
  const frozenCounts = [0, 1, 2, 3];
  const algos = ["bubble", "selection", "insertion"];
  const results = [];

  for (const nf of frozenCounts) {
    const row = { frozenCount: nf, algos: {} };
    for (const algo of algos) {
      let cellErrSum = 0, cellDgSum = 0, tradErrSum = 0, tradDgSum = 0;
      for (let t = 0; t < trials; t++) {
        const base = shuffleWithRng(Array.from({ length: nCells }, (_, k) => k + 1), rng);
        const fIdx = shuffleWithRng(Array.from({ length: nCells }, (_, k) => k), rng).slice(0, nf);
        const frz = Array.from({ length: nCells }, (_, k) => fIdx.includes(k));
        const sim = createCellSimulation({
          values: base,
          algotypes: algo,
          frozen: frz,
          immovable,
          seed: Math.floor(rng() * 1e8) + 1,
        });
        const sum = sim.runToCompletion(8000);
        const trad = runTraditionalWithFrozen(base, algo, frz, immovable);
        cellErrSum += sum.finalErr;
        cellDgSum += sum.dg.avgDG;
        tradErrSum += trad.finalErr;
        tradDgSum += trad.dg.avgDG;
      }
      row.algos[algo] = {
        cellErr: cellErrSum / trials,
        cellDG: cellDgSum / trials,
        tradErr: tradErrSum / trials,
        tradDG: tradDgSum / trials,
      };
    }
    results.push(row);
  }
  return results;
}

/**
 * Search a crisp N=18 micro-scale Delayed Gratification detour case.
 */
export function findMicroDGCase({ algotype = "bubble", immovable = false, startSeed = 1, n = 18 } = {}) {
  let best = null;
  for (let s = startSeed; s < startSeed + 180; s++) {
    const rng = mulberry32(s);
    const values = shuffleWithRng(Array.from({ length: n }, (_, i) => i + 1), rng);
    const fSlots = shuffleWithRng(Array.from({ length: n - 4 }, (_, i) => i + 2), rng).slice(0, 2);
    const frozen = Array.from({ length: n }, (_, i) => fSlots.includes(i));
    const sim = createCellSimulation({ values, algotypes: algotype, frozen, immovable, seed: s * 31 + 7 });
    const summary = sim.runToCompletion(3000);
    const goodEvs = summary.dg.events.filter((e) => e.rise >= 1 && e.ratio >= 1.2);
    if (goodEvs.length > 0) {
      const score = goodEvs.reduce((acc, e) => acc + e.rise * e.ratio, 0) - summary.finalErr * 2;
      if (!best || score > best.score) {
        best = { score, seed: s, values, frozen, algotype, immovable, summary };
      }
      if (score >= 4.0 && summary.finalErr <= 1) break;
    }
  }
  if (!best) {
    const rng = mulberry32(startSeed);
    const values = shuffleWithRng(Array.from({ length: n }, (_, i) => i + 1), rng);
    const frozen = Array.from({ length: n }, (_, i) => i === 5 || i === 11);
    const sim = createCellSimulation({ values, algotypes: algotype, frozen, immovable, seed: startSeed });
    best = { score: 0, seed: startSeed, values, frozen, algotype, immovable, summary: sim.runToCompletion(3000) };
  }
  return best;
}

/**
 * Create Chimera simulation presets for M3 (Same-Goal Aggregation & Cross-Purposes Tug-of-War).
 */
export function createChimeraPreset(mode = "bubble+selection", nCells = 72, seed = 42) {
  const rng = mulberry32(seed);
  const cross = mode.includes("_vs_");
  let values;
  if (cross) {
    values = shuffleWithRng(Array.from({ length: nCells }, (_, i) => i + 1), rng);
  } else {
    // Multi-level values (like 0..9 in Zhang & Levin Fig 8D) allow clear spatial segregation islands
    const levels = 9;
    values = shuffleWithRng(Array.from({ length: nCells }, (_, i) => (i % levels) + 1), rng);
  }

  let algotypes = [];
  let dirs = [];
  let labels = [];
  const half = Math.floor(nCells / 2);

  if (mode === "control") {
    algotypes = Array(nCells).fill("bubble");
    dirs = Array(nCells).fill(1);
    labels = shuffleWithRng([...Array(half).fill("groupA"), ...Array(nCells - half).fill("groupB")], rng);
  } else if (mode === "bubble+selection") {
    algotypes = shuffleWithRng([...Array(half).fill("bubble"), ...Array(nCells - half).fill("selection")], rng);
    dirs = Array(nCells).fill(1);
    labels = algotypes.slice();
  } else if (mode === "bubble+insertion") {
    algotypes = shuffleWithRng([...Array(half).fill("bubble"), ...Array(nCells - half).fill("insertion")], rng);
    dirs = Array(nCells).fill(1);
    labels = algotypes.slice();
  } else if (mode === "selection+insertion") {
    algotypes = shuffleWithRng([...Array(half).fill("selection"), ...Array(nCells - half).fill("insertion")], rng);
    dirs = Array(nCells).fill(1);
    labels = algotypes.slice();
  } else if (mode === "all3") {
    const t = Math.floor(nCells / 3);
    algotypes = shuffleWithRng(
      [...Array(t).fill("bubble"), ...Array(t).fill("selection"), ...Array(nCells - 2 * t).fill("insertion")],
      rng
    );
    dirs = Array(nCells).fill(1);
    labels = algotypes.slice();
  } else if (mode === "bubble_vs_selection" || mode === "bubble_vs_insertion" || mode === "selection_vs_insertion") {
    const [a1, , a2] = mode.split("_");
    const pairs = shuffleWithRng(
      [
        ...Array(half).fill({ alg: a1, dir: 1, lbl: `${a1}+` }),
        ...Array(nCells - half).fill({ alg: a2, dir: -1, lbl: `${a2}-` }),
      ],
      rng
    );
    algotypes = pairs.map((p) => p.alg);
    dirs = pairs.map((p) => p.dir);
    labels = pairs.map((p) => p.lbl);
  } else {
    algotypes = shuffleWithRng([...Array(half).fill("bubble"), ...Array(nCells - half).fill("selection")], rng);
    dirs = Array(nCells).fill(1);
    labels = algotypes.slice();
  }

  return createCellSimulation({
    values,
    algotypes,
    dirs,
    labels,
    frozen: Array(nCells).fill(false),
    immovable: false,
    seed: seed * 17 + 3,
  });
}

/**
 * 2D Morphogenesis Cell Grid based on modules/Cell2D.py
 * Cells compare their values against closer vs farther spatial neighbors under a distance potential.
 */
export function create2DTissue({
  cols = 14,
  rows = 10,
  metric = "euclidean",
  defectMode = "scar",
  seed = 77,
} = {}) {
  const rng = mulberry32(seed);
  const n = cols * rows;
  const values = shuffleWithRng(Array.from({ length: n }, (_, i) => i / Math.max(1, n - 1)), rng);
  const frozen = Array(n).fill(false);

  if (defectMode === "scar") {
    const midR = Math.floor(rows / 2);
    for (let c = 3; c < cols - 3; c++) frozen[midR * cols + c] = true;
  } else if (defectMode === "implant") {
    // Place frozen boundary islands simulating partial graft barrier
    frozen[Math.floor(rows * 0.35) * cols + Math.floor(cols * 0.4)] = true;
    frozen[Math.floor(rows * 0.35) * cols + Math.floor(cols * 0.6)] = true;
    frozen[Math.floor(rows * 0.65) * cols + Math.floor(cols * 0.5)] = true;
  }

  function potential(c, r) {
    if (metric === "euclidean") return c * c + r * r;
    if (metric === "radial") {
      const dc = c - (cols - 1) / 2;
      const dr = r - (rows - 1) / 2;
      return dc * dc + dr * dr;
    }
    if (metric === "x") return c;
    return r;
  }

  const potentials = Array.from({ length: n }, (_, idx) => potential(idx % cols, Math.floor(idx / cols)));
  let swaps = 0;

  function computeOrderPct() {
    let checks = 0;
    let ok = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const dirs = [[1, 0], [0, 1], [1, 1], [-1, 1]];
        for (const [dc, dr] of dirs) {
          const nc = c + dc;
          const nr = r + dr;
          if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) {
            const j = nr * cols + nc;
            if (potentials[i] !== potentials[j]) {
              checks++;
              if ((potentials[i] < potentials[j] && values[i] <= values[j]) ||
                  (potentials[i] > potentials[j] && values[i] >= values[j])) {
                ok++;
              }
            }
          }
        }
      }
    }
    return checks ? (ok / checks) * 100 : 100;
  }

  function stepBatch(attempts = 60) {
    let made = 0;
    for (let a = 0; a < attempts; a++) {
      const i = Math.floor(rng() * n);
      if (frozen[i]) continue;
      const c = i % cols;
      const r = Math.floor(i / cols);
      const nbrs = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dc === 0 && dr === 0) continue;
          const nc = c + dc;
          const nr = r + dr;
          if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) {
            nbrs.push(nr * cols + nc);
          }
        }
      }
      const j = nbrs[Math.floor(rng() * nbrs.length)];
      if (frozen[j]) continue;
      const pi = potentials[i];
      const pj = potentials[j];
      if ((pj > pi && values[j] < values[i]) || (pj < pi && values[j] > values[i])) {
        [values[i], values[j]] = [values[j], values[i]];
        swaps++;
        made++;
      }
    }
    return { made, swaps, orderPct: computeOrderPct() };
  }

  function toggleFrozen(c, r) {
    if (c >= 0 && c < cols && r >= 0 && r < rows) {
      const idx = r * cols + c;
      frozen[idx] = !frozen[idx];
      return frozen[idx];
    }
    return false;
  }

  function transplantGraft() {
    // Mimic Levin's salamander tail-to-limb graft: inject scrambled high-value patch on corner
    for (let r = 1; r <= 3; r++) {
      for (let c = 1; c <= 3; c++) {
        values[r * cols + c] = 0.85 + rng() * 0.15;
      }
    }
    return computeOrderPct();
  }

  return {
    cols,
    rows,
    metric,
    values,
    frozen,
    potentials,
    get swaps() { return swaps; },
    computeOrderPct,
    stepBatch,
    toggleFrozen,
    transplantGraft,
  };
}
