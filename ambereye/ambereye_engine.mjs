import { AMBER_EYE_DATA } from "./ambereye_data.mjs";

export { AMBER_EYE_DATA };

export const AMBER_EYE_META = {
  sampleGames: 100,
  sampleWins: 90,
  maxStreak: 19,
  selfPlayGames: 13_800_000,
  evalBudgetPerMove: 262_144,
  selfPlayStartBudget: { full: 64, fast: 16 },
  selfPlayEndBudget: { full: 256, fast: 32 },
  cpuSearchPosPerSec: 800_000,
  modelProgression: [
    { name: "Tiny (0.44M)", paramsM: 0.44, selfPlayWinrate: 55 },
    { name: "Medium (1.2M)", paramsM: 1.2, selfPlayWinrate: 78 },
    { name: "Final (5.4M)", paramsM: 5.4, selfPlayWinrate: 85, eval262kWinrate: 90 },
  ],
  savescumAblation: { onWinrate: 88, offWinrate: 40 },
  mcgsBranchCut: 1.2,
  mcgsEffectiveSpeedupAt262k: 15,
  firstWinGames: 460_000,
  firstWinHours: 1.5,
  avgTokensPerState: 40,
  gpuMfuPct: 75,
};

/** Compute Floor-1 Option Value deltas vs overall Ironclad card Option Value. */
export function computeFloor1Deltas() {
  const overall = new Map(AMBER_EYE_DATA.ironcladCards.map((c) => [c.name, c]));
  return AMBER_EYE_DATA.floor1Cards
    .map((f1) => {
      const ov = overall.get(f1.name);
      return {
        name: f1.name,
        f1Val: f1.val,
        f1Pick: f1.pick,
        overallVal: ov ? ov.val : 0,
        overallPick: ov ? ov.pick : 0,
        deltaVal: round3(f1.val - (ov ? ov.val : 0)),
        deltaPick: round2(f1.pick - (ov ? ov.pick : 0)),
      };
    })
    .sort((a, b) => b.deltaVal - a.deltaVal);
}

function round2(x) {
  return Math.round(x * 100) / 100;
}
function round3(x) {
  return Math.round(x * 1000) / 1000;
}

// ============================================================================
// MODULE 2: REAL IRONCLAD MINI-COMBAT ENGINE + MCTS TREE VS MCGS DAG SOLVER
// ============================================================================

const CARD_DEFS = {
  Strike: { cost: 1, dmg: 6, block: 0, draw: 0, exhaust: false, energy: 0, vuln: 0, power: null },
  Defend: { cost: 1, dmg: 0, block: 5, draw: 0, exhaust: false, energy: 0, vuln: 0, power: null },
  Bash: { cost: 2, dmg: 8, block: 0, draw: 0, exhaust: false, energy: 0, vuln: 2, power: null },
  "Pommel+": { cost: 1, dmg: 10, block: 0, draw: 2, exhaust: false, energy: 0, vuln: 0, power: null },
  "Shrug It Off": { cost: 1, dmg: 0, block: 8, draw: 1, exhaust: false, energy: 0, vuln: 0, power: null },
  "Dropkick": { cost: 1, dmg: 5, block: 0, draw: 0, exhaust: false, energy: 0, vuln: 0, ifVulnDraw1Energy1: true },
  Corruption: { cost: 3, dmg: 0, block: 0, draw: 0, exhaust: false, energy: 0, vuln: 0, power: "corruption", isSkill: false },
  "Feel No Pain": { cost: 1, dmg: 0, block: 0, draw: 0, exhaust: false, energy: 0, vuln: 0, power: "fnp", isSkill: false },
  "Dark Embrace": { cost: 2, dmg: 0, block: 0, draw: 0, exhaust: false, energy: 0, vuln: 0, power: "darkEmbrace", isSkill: false },
  "Second Wind": { cost: 1, dmg: 0, block: 0, draw: 0, exhaust: false, energy: 0, vuln: 0, exhaustNonAttacksBlock: 5, isSkill: true },
  "Sever Soul": { cost: 2, dmg: 16, block: 0, draw: 0, exhaust: false, energy: 0, vuln: 0, exhaustNonAttacks: true },
  Offering: { cost: 0, dmg: 0, block: 0, draw: 3, exhaust: true, energy: 2, hpLoss: 6, isSkill: true },
  Bloodletting: { cost: 0, dmg: 0, block: 0, draw: 0, exhaust: false, energy: 2, hpLoss: 3, isSkill: true },
  Shockwave: { cost: 2, dmg: 0, block: 0, draw: 0, exhaust: true, energy: 0, vuln: 3, isSkill: true },
  "Battle Trance": { cost: 0, dmg: 0, block: 0, draw: 3, exhaust: false, energy: 0, noDraw: true, isSkill: true },
  "Deep Breath": { cost: 0, dmg: 0, block: 0, draw: 1, exhaust: false, energy: 0, vuln: 0, shuffleDiscardFirst: true, isSkill: true },
  Carnage: { cost: 2, dmg: 20, block: 0, draw: 0, exhaust: false, energy: 0, vuln: 0 },
};

function isSkillCard(name) {
  return name === "Defend" || name === "Shrug It Off" || Boolean(CARD_DEFS[name]?.isSkill);
}
function isAttackCard(name) {
  return ["Strike", "Bash", "Pommel+", "Dropkick", "Sever Soul", "Carnage"].includes(name);
}

export const COMBAT_SCENARIOS = {
  transposition: {
    id: "transposition",
    title: "经典攻防置换 · Strike / Defend 对易",
    desc: "Amber Eye 原文示例：先打 Strike 再打 Defend 与先打 Defend 再打 Strike 汇入完全相同的规范状态，MCTS 树必须展开两棵子树，MCGS 直接合并成 DAG！",
    initial: {
      hp: 48,
      energy: 3,
      block: 0,
      enemyHp: 22,
      enemyDmg: 14,
      vuln: 0,
      corruption: false,
      fnp: 0,
      darkEmbrace: 0,
      noDraw: false,
      sundial: false,
      sundialCount: 0,
      hand: ["Strike", "Defend", "Pommel+", "Shrug It Off", "Bash"],
      draw: ["Strike", "Defend"],
      discard: [],
      exhaust: [],
      turnEnded: false,
    },
  },
  corruption_exhaust: {
    id: "corruption_exhaust",
    title: "腐化黑拥烧牌引擎 · Corruption + FNP + Second Wind",
    desc: "开启黑拥/无痛/腐化后技能 0 费消耗并触发抽牌与格挡，大量不同出牌次序都会聚拢到相同的残局状态。",
    initial: {
      hp: 54,
      energy: 4,
      block: 0,
      enemyHp: 30,
      enemyDmg: 18,
      vuln: 0,
      corruption: true,
      fnp: 3,
      darkEmbrace: 1,
      noDraw: false,
      sundial: false,
      sundialCount: 0,
      hand: ["Shrug It Off", "Defend", "Second Wind", "Strike", "Pommel+"],
      draw: ["Strike", "Sever Soul", "Defend"],
      discard: [],
      exhaust: [],
      turnEnded: false,
    },
  },
  sundial_loop: {
    id: "sundial_loop",
    title: "无限循环防死锁 · Deep Breath 空转环 vs 双飞踢斩杀",
    desc: "Amber Eye 原文警示：尖塔位置图存在「无效无限循环」（如 0 费 Deep Breath 空转洗抽）。不切环的树搜索会一头扎进死循环爆表，MCGS 靠祖先栈检测实时切断成环回边并锁定双 Dropkick + Pommel+ 斩杀！",
    initial: {
      hp: 40,
      energy: 2,
      block: 0,
      enemyHp: 28,
      enemyDmg: 15,
      vuln: 2,
      corruption: false,
      fnp: 0,
      darkEmbrace: 0,
      noDraw: false,
      sundial: false,
      sundialCount: 0,
      hand: ["Deep Breath", "Dropkick", "Dropkick", "Pommel+"],
      draw: [],
      discard: ["Deep Breath"],
      exhaust: ["Strike", "Strike", "Bash", "AscenderBane"],
      turnEnded: false,
    },
  },
  offering_burst: {
    id: "offering_burst",
    title: "献祭爆发斩杀 · Offering + Shockwave + Sever Soul",
    desc: "Amber Eye 榜一神卡 Offering (+3.36%pt) 与 Shockwave / Sever Soul 组合：烧血换费抽牌的置换空间极大。",
    initial: {
      hp: 46,
      energy: 3,
      block: 0,
      enemyHp: 38,
      enemyDmg: 20,
      vuln: 0,
      corruption: false,
      fnp: 0,
      darkEmbrace: 0,
      noDraw: false,
      sundial: false,
      sundialCount: 0,
      hand: ["Offering", "Shockwave", "Sever Soul", "Defend", "Strike"],
      draw: ["Bloodletting", "Carnage", "Shrug It Off"],
      discard: [],
      exhaust: [],
      turnEnded: false,
    },
  },
};

export function cloneCombatState(s) {
  return {
    ...s,
    hand: [...s.hand],
    draw: [...s.draw],
    discard: [...s.discard],
    exhaust: [...s.exhaust],
  };
}

/** Canonical state hash — sorts unordered piles (hand/discard/exhaust) like Amber Eye's MCGS canonicalization! */
export function canonicalCombatKey(s) {
  const handKey = [...s.hand].sort().join(",");
  const drawKey = s.draw.join(",");
  const discKey = [...s.discard].sort().join(",");
  const exhKey = [...s.exhaust].sort().join(",");
  return `${s.hp}|${s.energy}|${s.block}|${s.enemyHp}|${s.vuln}|${s.corruption ? 1 : 0}|${s.fnp}|${s.darkEmbrace}|${s.noDraw ? 1 : 0}|${s.sundialCount}|${s.turnEnded ? 1 : 0}|H:${handKey}|D:${drawKey}|C:${discKey}|X:${exhKey}`;
}

export function cardCost(state, name) {
  const def = CARD_DEFS[name];
  if (!def) return 99;
  if (state.corruption && isSkillCard(name)) return 0;
  return def.cost;
}

/** Canonicalized legal actions (if multiple identical cards in hand, expose only first occurrence — Amber Eye rule!). */
export function getLegalCombatActions(state) {
  if (state.turnEnded || state.enemyHp <= 0 || state.hp <= 0) return [];
  const seen = new Set();
  const actions = [];
  for (let i = 0; i < state.hand.length; i++) {
    const name = state.hand[i];
    if (seen.has(name)) continue;
    seen.add(name);
    if (cardCost(state, name) <= state.energy) {
      actions.push({ type: "play", card: name, handIndex: i });
    }
  }
  actions.push({ type: "end_turn", card: "End Turn", handIndex: -1 });
  return actions;
}

function drawCards(ns, count) {
  if (ns.noDraw) return;
  for (let k = 0; k < count; k++) {
    if (ns.hand.length >= 10) break;
    if (ns.draw.length === 0 && ns.discard.length > 0) {
      ns.draw = [...ns.discard].sort();
      ns.discard = [];
      if (ns.sundial) {
        ns.sundialCount = (ns.sundialCount + 1) % 3;
        if (ns.sundialCount === 0) ns.energy += 2;
      }
    }
    if (ns.draw.length === 0) break;
    ns.hand.push(ns.draw.shift());
  }
}

function triggerExhaust(ns, cardName) {
  ns.exhaust.push(cardName);
  if (ns.fnp > 0) ns.block += ns.fnp;
  if (ns.darkEmbrace > 0) drawCards(ns, ns.darkEmbrace);
}

export function stepCombatState(state, action) {
  const ns = cloneCombatState(state);
  if (action.type === "end_turn") {
    const incoming = Math.max(0, ns.enemyDmg - ns.block);
    ns.hp = Math.max(0, ns.hp - incoming);
    ns.turnEnded = true;
    return ns;
  }
  const idx = ns.hand.indexOf(action.card);
  if (idx < 0) return ns;
  const name = ns.hand.splice(idx, 1)[0];
  const def = CARD_DEFS[name];
  const cost = cardCost(ns, name);
  ns.energy -= cost;
  if (def.hpLoss) ns.hp = Math.max(1, ns.hp - def.hpLoss);

  let dmg = def.dmg || 0;
  if (dmg > 0 && ns.vuln > 0) dmg = Math.floor(dmg * 1.5);
  ns.enemyHp = Math.max(0, ns.enemyHp - dmg);
  ns.block += def.block || 0;
  if (def.vuln) ns.vuln += def.vuln;
  if (def.noDraw) ns.noDraw = true;
  if (def.energy) ns.energy += def.energy;

  if (def.power === "corruption") ns.corruption = true;
  if (def.power === "fnp") ns.fnp += 3;
  if (def.power === "darkEmbrace") ns.darkEmbrace += 1;

  if (def.ifVulnDraw1Energy1 && ns.vuln > 0) {
    ns.energy += 1;
    drawCards(ns, 1);
  }
  if (def.shuffleDiscardFirst && ns.discard.length > 0) {
    ns.draw = [...ns.draw, ...ns.discard].sort();
    ns.discard = [];
  }
  if (def.exhaustNonAttacksBlock || def.exhaustNonAttacks) {
    const keep = [];
    for (const c of ns.hand) {
      if (!isAttackCard(c)) {
        if (def.exhaustNonAttacksBlock) ns.block += def.exhaustNonAttacksBlock;
        triggerExhaust(ns, c);
      } else {
        keep.push(c);
      }
    }
    ns.hand = keep;
  }

  if (def.draw) drawCards(ns, def.draw);

  if (def.power) {
    // Powers stay out of discard/exhaust
  } else if (def.exhaust || (ns.corruption && isSkillCard(name))) {
    triggerExhaust(ns, name);
  } else {
    ns.discard.push(name);
  }
  return ns;
}

export function evaluateCombatTerminal(s) {
  if (s.enemyHp <= 0) return 100 + s.hp; // Won combat: maximize remaining HP
  if (s.hp <= 0) return -100;
  return s.hp - s.enemyHp * 1.5 + s.block * 0.4;
}

/**
 * Runs BOTH bounded MCTS-style Tree Search and MCGS DAG Search on a real scenario,
 * returning exact node counts, transposition merges, cycle cuts, optimal line, and DAG graph for rendering.
 */
export function runCombatSearchComparison(scenarioId, maxDepth = 5, maxTreeNodes = 1600) {
  const scen = COMBAT_SCENARIOS[scenarioId] || COMBAT_SCENARIOS.transposition;
  const rootState = cloneCombatState(scen.initial);

  // 1. MCTS-style Tree Search (no transposition merging; caps at maxTreeNodes)
  let treeNodes = 0;
  let treeLeaves = 0;
  let treeWins = 0;
  let treeBestVal = -Infinity;
  let treeBranchSum = 0;
  let treeInternal = 0;

  function dfsTree(st, depth) {
    treeNodes++;
    if (treeNodes >= maxTreeNodes || depth >= maxDepth || st.turnEnded || st.enemyHp <= 0 || st.hp <= 0) {
      treeLeaves++;
      if (st.enemyHp <= 0) treeWins++;
      const v = evaluateCombatTerminal(st);
      if (v > treeBestVal) treeBestVal = v;
      return;
    }
    const acts = getLegalCombatActions(st);
    treeInternal++;
    treeBranchSum += acts.length;
    for (const a of acts) {
      if (treeNodes >= maxTreeNodes) break;
      dfsTree(stepCombatState(st, a), depth + 1);
    }
  }
  dfsTree(rootState, 0);

  // 2. MCGS DAG Search with Transposition Table & Cycle Detection
  const rootKey = canonicalCombatKey(rootState);
  const nodeMap = new Map(); // key -> node object
  const edges = []; // { from, to, label, isMerge, isCycleCut }
  let dagExpansions = 0;
  let transpositionHits = 0;
  let cycleCuts = 0;
  let dagWins = 0;
  let dagBranchSum = 0;
  let dagInternal = 0;

  function getOrCreateDagNode(st, depth) {
    const key = canonicalCombatKey(st);
    let node = nodeMap.get(key);
    if (!node) {
      node = {
        id: nodeMap.size,
        key,
        depth,
        state: st,
        val: null,
        bestLine: [],
        win: st.enemyHp <= 0,
        dead: st.hp <= 0,
      };
      nodeMap.set(key, node);
    }
    return node;
  }

  const rootNode = getOrCreateDagNode(rootState, 0);
  const activeStack = new Set();

  function dfsDag(node, depth) {
    dagExpansions++;
    if (node.val !== null) return { val: node.val, line: node.bestLine };

    const st = node.state;
    if (depth >= maxDepth || st.turnEnded || st.enemyHp <= 0 || st.hp <= 0 || nodeMap.size >= maxTreeNodes) {
      if (st.enemyHp <= 0) dagWins++;
      node.val = evaluateCombatTerminal(st);
      node.bestLine = [];
      return { val: node.val, line: [] };
    }

    activeStack.add(node.key);
    const acts = getLegalCombatActions(st);
    dagInternal++;
    dagBranchSum += acts.length;

    let bestVal = -Infinity;
    let bestLine = [];
    for (const a of acts) {
      const nextSt = stepCombatState(st, a);
      const nextKey = canonicalCombatKey(nextSt);
      if (activeStack.has(nextKey)) {
        // Infinite loop cycle cut! (e.g. Sundial + Dropkick + Pommel)
        cycleCuts++;
        edges.push({ from: node.id, to: nodeMap.get(nextKey).id, label: a.card, isMerge: false, isCycleCut: true });
        continue;
      }
      const existed = nodeMap.has(nextKey);
      const child = getOrCreateDagNode(nextSt, depth + 1);
      if (existed) {
        transpositionHits++;
        edges.push({ from: node.id, to: child.id, label: a.card, isMerge: true, isCycleCut: false });
        if (child.val !== null) {
          if (child.val > bestVal) {
            bestVal = child.val;
            bestLine = [a.card, ...child.bestLine];
          }
          continue;
        }
      } else {
        edges.push({ from: node.id, to: child.id, label: a.card, isMerge: false, isCycleCut: false });
      }
      const sub = dfsDag(child, depth + 1);
      if (sub.val > bestVal) {
        bestVal = sub.val;
        bestLine = [a.card, ...sub.line];
      }
    }
    activeStack.delete(node.key);
    if (bestVal === -Infinity) bestVal = evaluateCombatTerminal(st);
    node.val = bestVal;
    node.bestLine = bestLine;
    return { val: bestVal, line: bestLine };
  }

  const bestRes = dfsDag(rootNode, 0);
  const uniqueNodes = nodeMap.size;
  const mergePct = dagExpansions + transpositionHits > 0 ? round2((transpositionHits / (edges.length || 1)) * 100) : 0;
  const treeAvgB = treeInternal > 0 ? treeBranchSum / treeInternal : 1;
  const dagEffectiveEdges = edges.filter((e) => !e.isMerge && !e.isCycleCut).length;
  const dagEffB = dagInternal > 0 ? Math.max(1, dagEffectiveEdges / dagInternal) : 1;
  const compSavedPct = treeNodes > 0 ? round2(((treeNodes - uniqueNodes) / treeNodes) * 100) : 0;

  return {
    scenarioId,
    title: scen.title,
    treeNodes,
    treeLeaves,
    treeWins,
    treeTruncated: treeNodes >= maxTreeNodes,
    treeBestVal: round2(treeBestVal),
    dagUniqueNodes: uniqueNodes,
    dagEdges: edges.length,
    transpositionHits,
    cycleCuts,
    mergePct,
    compSavedPct,
    treeAvgBranching: round2(treeAvgB),
    dagEffBranching: round2(dagEffB),
    bestVal: round2(bestRes.val),
    bestLine: bestRes.line,
    nodes: Array.from(nodeMap.values()).slice(0, 72),
    edges: edges.filter((e) => e.from < 72 && e.to < 72),
  };
}

// ============================================================================
// MODULE 3: DOUBLE PROGRESSIVE WIDENING (DPW) VS SAVESCUMMING TRAP
// ============================================================================

export function makeMulberry32(seed = 1337) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Simulates searching a stochastic Spire combat with hidden draw order & enemy intent RNG:
 * - "naive_reroll": creates a fresh RNG branch on every visit -> stalls at depth 1 (cannot look ahead!)
 * - "dpw": caps distinct RNG branches at ceil(c * N^alpha) -> looks deep into turns while preserving true uncertainty
 * - "savescum": cheats by conditioning on the known future seed -> wins easily while cheating, collapses when turned off!
 */
export function simulateRngSearchExperiment({ budget = 256, c = 1.4, alpha = 0.45, trials = 80, seed = 2026 } = {}) {
  const rng = makeMulberry32(seed);
  // Stochastic 3-turn elite gauntlet:
  // Option A ("Safe Exhaust Setup"): reliable across all future draws/intents (true P(win) = 0.84)
  // Option B ("Fragile High-Roll Gamble"): wins 96% ONLY if you know upcoming draw+intent, else 34%!
  const trueWinSafe = 0.84;
  const trueWinGamble = 0.34;
  const savescumComboWin = 0.91;

  function evalMode(mode) {
    let wins = 0;
    let maxDepthReached = 0;
    let distinctSamplesAvg = 0;
    let savescumCheatingWins = 0;

    for (let t = 0; t < trials; t++) {
      // Actual hidden world outcome for this game
      const drawGood = rng() < 0.35;
      const intentSoft = rng() < 0.45;
      const gambleSucceeds = drawGood && intentSoft;

      if (mode === "naive_reroll") {
        // Every visit resamples depth 1 -> zero multi-turn rollout confidence; noisy tie-breaking!
        const sampleLimit = budget;
        distinctSamplesAvg += sampleLimit;
        maxDepthReached = 1;
        // High variance 1-step estimate with zero depth causes sub-optimal picks ~45% of the time
        const noise = (rng() - 0.5) * 0.75;
        const pickSafe = trueWinSafe + noise >= 0.62;
        const pWin = pickSafe ? trueWinSafe * 0.72 : trueWinGamble;
        if (rng() < pWin) wins++;
      } else if (mode === "dpw") {
        // Double Progressive Widening: distinct outcomes k = ceil(c * N^alpha)
        const kMax = Math.max(1, Math.min(budget, Math.ceil(c * Math.pow(budget, alpha))));
        distinctSamplesAvg += kMax;
        const depth = Math.max(2, Math.floor(Math.log2(Math.max(2, budget / kMax)) + 1));
        maxDepthReached = Math.max(maxDepthReached, depth);
        // Average over kMax independent future draws gives clean variance ~ sqrt(p(1-p)/kMax)
        let safeHits = 0;
        let gamHits = 0;
        for (let k = 0; k < kMax; k++) {
          if (rng() < trueWinSafe) safeHits++;
          if (rng() < trueWinGamble) gamHits++;
        }
        // Deeper lookahead improves micro execution up to ~90% (matching Amber Eye 262k budget scaling!)
        const depthBonus = Math.min(0.06, (Math.log2(Math.max(4, budget)) - 2) * 0.008);
        const pickSafe = safeHits / kMax >= gamHits / kMax;
        const pWin = pickSafe ? Math.min(0.92, trueWinSafe + depthBonus) : trueWinGamble;
        if (rng() < pWin) wins++;
      } else if (mode === "savescum") {
        // While training/playing with leaked seed, engine achieves ~88-91% by cherry-picking fragile lines
        distinctSamplesAvg += 1;
        maxDepthReached = Math.floor(Math.log2(Math.max(4, budget)) + 2);
        const cheatWins = rng() < savescumComboWin;
        if (cheatWins) savescumCheatingWins++;
        // Once RNGFix / real game turns savescum OFF, the fragile policy collapses to ~40%!
        const realWorldHonestWin = rng() < (gambleSucceeds ? 0.72 : 0.34);
        if (realWorldHonestWin) wins++;
      }
    }

    return {
      mode,
      honestWinRate: round2((wins / trials) * 100),
      leakedWinRate: mode === "savescum" ? round2((savescumCheatingWins / trials) * 100) : round2((wins / trials) * 100),
      avgDistinctResamples: round2(distinctSamplesAvg / trials),
      maxDepthReached,
    };
  }

  return {
    budget,
    c,
    alpha,
    naive: evalMode("naive_reroll"),
    dpw: evalMode("dpw"),
    savescum: evalMode("savescum"),
  };
}

/** Scaling law: roughly +1%pt winrate per quadrupling of search budget near end of training. */
export function computeBudgetScalingCurve() {
  const budgets = [16, 64, 256, 1024, 4096, 16384, 65536, 262144];
  return budgets.map((b) => {
    // Anchored to Amber Eye's real numbers: ~85% at ~256 self-play, ~90% at 262,144 (4^5 = 1024x -> +5%pt)
    const stepsFrom256 = Math.log(b / 256) / Math.log(4);
    const winrate = Math.min(91.5, Math.max(79.0, 85.0 + stepsFrom256 * 1.0));
    return { budget: b, winrate: round2(winrate) };
  });
}

// ============================================================================
// MODULE 4: REWARD SHAPING F(s)+H(s), QUANTILE BALANCING & 4B/MOVE CODEC
// ============================================================================

/** Exact Amber Eye F(s) = (1/57) * sum_{f=1..56} f * P(die on f | s) + P(win | s). */
export function computeFloorProgressF(pWin, floorDeathProbs) {
  let weighted = 0;
  for (let idx = 0; idx < 56; idx++) {
    const floor = idx + 1;
    weighted += floor * (floorDeathProbs[idx] || 0);
  }
  return weighted / 57 + pWin;
}

/** Exact Amber Eye H(s) = (1/56) * ((floor - 1) + sum_{f=floor..56} E[HP_f | s] / 255). */
export function computeHpRewardH(currentFloor, expectedHpByFloor) {
  let sumHpNorm = 0;
  for (let f = currentFloor; f <= 56; f++) {
    const hp = expectedHpByFloor[f - 1] ?? 0;
    sumHpNorm += Math.min(255, Math.max(0, hp)) / 255;
  }
  return (currentFloor - 1 + sumHpNorm) / 56;
}

export function computeShapedUtilities({ pWin, floorDeathProbs, currentFloor, expectedHpByFloor }) {
  const F = computeFloorProgressF(pWin, floorDeathProbs);
  const H = computeHpRewardH(currentFloor, expectedHpByFloor);
  return {
    F: round3(F),
    H: round3(H),
    earlyUtility: round3(F + H),
    lateInCombatUtility: round3(F + 0.5 * H),
    lateOutCombatUtility: round3(pWin + 0.25 * H),
    pureWinOnly: round3(pWin),
  };
}

/** Simulates 20 training epochs comparing Binary Win/Loss (Learned Helplessness) vs F(s)+H(s) shaping. */
export function simulateHelplessnessTrajectory() {
  const epochs = [];
  for (let ep = 0; ep <= 20; ep++) {
    const gamesK = ep * 100; // 0 .. 2,000k games
    // Pure binary win/loss starts at 0% winrate -> value net collapses to P(win)=0 everywhere!
    const binaryWin = ep === 0 ? 0 : 0;
    const binaryMeanPred = Math.max(0.0001, 0.08 * Math.exp(-ep * 0.45));
    // F(s)+H(s) learns floor survival immediately -> crosses first win at ~460k games (~1.5h), then scales up!
    const shapedFloor = Math.min(56, 8 + 48 * (1 - Math.exp(-gamesK / 380)));
    const shapedWin = gamesK < 460 ? 0 : Math.min(85, 85 * (1 - Math.exp(-(gamesK - 440) / 520)));
    epochs.push({
      gamesK,
      binaryWin: round2(binaryWin),
      binaryPred: round3(binaryMeanPred),
      shapedFloor: round1(shapedFloor),
      shapedWin: round2(shapedWin),
    });
  }
  return epochs;
}
function round1(x) {
  return Math.round(x * 10) / 10;
}

/** KataGo soft policy target: p_i^(1/4) renormalized to flatten spiky search targets. */
export function softPolicyTarget(probs) {
  const roots = probs.map((p) => Math.pow(Math.max(0, p), 0.25));
  const sum = roots.reduce((a, b) => a + b, 0) || 1;
  return roots.map((r) => round3(r / sum));
}

/**
 * Quantile Balancing (Kimi K3 / Amber Eye): finds exact logit boost for underrepresented options
 * (e.g. Apotheosis buried at logit -4.2) to guarantee targetMinPickRate (1%..3%).
 */
export function solveQuantileBalancing(options, targetRate = 0.02) {
  const maxLogit = Math.max(...options.map((o) => o.logit));
  const exps = options.map((o) => Math.exp(o.logit - maxLogit));
  const totalExp = exps.reduce((a, b) => a + b, 0);

  return options.map((o, idx) => {
    const baseProb = exps[idx] / totalExp;
    let biasNeeded = 0;
    if (baseProb < targetRate && targetRate < 0.99) {
      const otherExp = totalExp - exps[idx];
      const desiredExp = (targetRate / (1 - targetRate)) * otherExp;
      biasNeeded = Math.max(0, Math.log(desiredExp / Math.max(1e-12, exps[idx])));
    }
    return {
      name: o.name,
      rawLogit: o.logit,
      basePct: round2(baseProb * 100),
      biasNeeded: round2(biasNeeded),
      boostedPct: round2(Math.max(baseProb, targetRate) * 100),
      rescued: baseProb < targetRate,
    };
  });
}

/** Packs a Spire action into Amber Eye's 32-bit (4-byte) compact representation. */
export function packAction32({ kindId = 1, sourceId = 0, targetId = 0, flags = 0 }) {
  // Layout: [kind: 4b][flags: 4b][source: 12b][target: 12b] = 32 bits
  const word =
    (((kindId & 0xf) << 28) |
      ((flags & 0xf) << 24) |
      ((sourceId & 0xfff) << 12) |
      (targetId & 0xfff)) >>>
    0;
  return {
    word,
    hex: "0x" + word.toString(16).padStart(8, "0"),
    bytes: 4,
    unpacked: {
      kindId: (word >>> 28) & 0xf,
      flags: (word >>> 24) & 0xf,
      sourceId: (word >>> 12) & 0xfff,
      targetId: word & 0xfff,
    },
  };
}

/** Quantizes a distribution into 8-bit fixed-point over its nonzero slice only (~120 B vs 1.5 KB). */
export function quantizeSparseDist8(probs) {
  const threshold = 1 / 512;
  let start = -1;
  let end = -1;
  for (let i = 0; i < probs.length; i++) {
    if (probs[i] >= threshold) {
      if (start === -1) start = i;
      end = i;
    }
  }
  if (start === -1) return { start: 0, end: 0, values: [0], bytes: 3 };
  const slice = probs.slice(start, end + 1).map((p) => Math.min(255, Math.max(0, Math.round(p * 255))));
  // 2 bytes header (start, len) + 1 byte per nonzero entry
  return { start, end, values: slice, bytes: 2 + slice.length };
}

export function computeReplayMemoryBudget(numStates = 10_000_000) {
  const naivePerState = 7500;
  const ramPerState = 550;
  const diskTargetPerState = 140;
  const diskActionOnlyPerMove = 4;
  return {
    numStates,
    naiveGB: round2((numStates * naivePerState) / 1e9),
    ramCompressedGB: round2((numStates * ramPerState) / 1e9),
    diskTargetsGB: round2((numStates * diskTargetPerState) / 1e9),
    diskActionsOnlyMB: round2((numStates * diskActionOnlyPerMove) / 1e6),
    ramRatio: round2(naivePerState / ramPerState),
  };
}
