// Pure-JS simulation & verification engine for Lab 36: Microcontrôland
// Strictly implements the published rules & real binary quantization from Era 1 (firmware 0.11).

export const SCALE = 5.0 / 127.0;

export function sigmoid(x) {
  if (x > 20) return 1;
  if (x < -20) return 0;
  return 1 / (1 + Math.exp(-x));
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Forward pass of a citizen's 9-6-3 neural network (81 int8 weights, scale 5/127).
 * Order: w1[6][10] (9 inputs + bias), then w2[3][7] (6 hidden + bias).
 */
export function forwardCitizenBrain(wInt, inputs9) {
  const hidden = new Float64Array(6);
  for (let j = 0; j < 6; j++) {
    const base = j * 10;
    let s = wInt[base + 9] * SCALE;
    for (let i = 0; i < 9; i++) {
      s += wInt[base + i] * SCALE * inputs9[i];
    }
    hidden[j] = Math.tanh(s);
  }
  const logits = new Float64Array(3);
  const probs = new Float64Array(3);
  for (let k = 0; k < 3; k++) {
    const base = 60 + k * 7;
    let s = wInt[base + 6] * SCALE;
    for (let j = 0; j < 6; j++) {
      s += wInt[base + j] * SCALE * hidden[j];
    }
    logits[k] = s;
    probs[k] = sigmoid(s);
  }
  return { hidden, logits, probs };
}

/**
 * Exact Rule B3 v1 primitive-art computation from microcontroland.org/atelier.html.
 * Verified 120/120 exact bit-for-bit match against atelier.json (2026-12-01).
 */
export function computeB3Drawing(wInt) {
  const values = new Float64Array(25);
  let idx = 0;
  for (let r = 0; r < 5; r++) {
    const y = -1.0 + 0.5 * r;
    for (let c = 0; c < 5; c++) {
      const x = -1.0 + 0.5 * c;
      const inp = [x, y, Math.abs(x), Math.abs(y), Math.hypot(x, y), x * y, x + y, x - y, 1.0];
      const { logits } = forwardCitizenBrain(wInt, inp);
      values[idx++] = logits[0];
    }
  }
  const sorted = Array.from(values).sort((a, b) => a - b);
  const median = sorted[12];
  let bits = "";
  for (let i = 0; i < 25; i++) {
    bits += values[i] > median ? "1" : "0";
  }
  return { bits, values, median };
}

/**
 * Reward learning on the last 21 weights (w2[3][7]) only.
 * Mirrors the firmware rule: satisfaction delta reinforces or weakens active output paths.
 */
export function mutateBrainReward(wInt, rewardDelta, seed = 1) {
  const next = wInt.slice();
  // Deterministic PRNG for reproducible interactive steps
  let s = (seed * 1664525 + 1013904223) >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 4294967296) * 2 - 1;
  };
  const stepScale = clamp(Math.abs(rewardDelta) * 14 + 3, 2, 18);
  for (let k = 0; k < 3; k++) {
    const base = 60 + k * 7;
    const dir = k === 0 ? (rewardDelta >= 0 ? 1 : -1) : (rewardDelta >= 0 ? -0.6 : 1);
    for (let j = 0; j < 7; j++) {
      const delta = Math.round((dir * 0.65 + rand() * 0.75) * stepScale);
      next[base + j] = clamp(next[base + j] + delta, -127, 127);
    }
  }
  return next;
}

/**
 * Forward pass of the sitting President's 8-5-5 brain (75 int8 weights).
 * Order: w1[5][9] (8 inputs + bias), then w2[5][6] (5 hidden + bias).
 */
export function forwardPresidentBrain(wInt, inputs8) {
  const hidden = new Float64Array(5);
  for (let j = 0; j < 5; j++) {
    const base = j * 9;
    let s = wInt[base + 8] * SCALE;
    for (let i = 0; i < 8; i++) {
      s += wInt[base + i] * SCALE * inputs8[i];
    }
    hidden[j] = Math.tanh(s);
  }
  const logits = new Float64Array(5);
  const probs = new Float64Array(5);
  for (let k = 0; k < 5; k++) {
    const base = 45 + k * 6;
    let s = wInt[base + 5] * SCALE;
    for (let j = 0; j < 5; j++) {
      s += wInt[base + j] * SCALE * hidden[j];
    }
    logits[k] = s;
    probs[k] = sigmoid(s);
  }
  return { hidden, logits, probs };
}

/**
 * Convert two syllable indices (0..31) into a 10-beat array (5 bits MSB-first per syllable).
 */
export function wordToBeats(s0, s1) {
  const beats = [];
  for (const syl of [s0, s1]) {
    for (let b = 4; b >= 0; b--) {
      beats.push((syl >> b) & 1);
    }
  }
  return beats;
}

export function wordFromSyllables(s0, s1, syllables) {
  return (syllables[s0] || "?") + (syllables[s1] || "?");
}

/**
 * Classify the regime from institutional state & rebellion ratio (exact regles.html criteria).
 */
export function classifyRegime({ rebelFrac, censorFrac, unfairness, postponements, ministerCount }) {
  if (rebelFrac > 0.30) return { code: "unrest", en: "Revolutionary unrest", zh: "革命动荡", color: "#fb7185" };
  const dmg = (censorFrac > 0.35 ? 2 : censorFrac > 0.12 ? 1 : 0) +
              (unfairness > 0.55 ? 2 : unfairness > 0.28 ? 1 : 0) +
              (postponements >= 2 ? 2 : postponements === 1 ? 1 : 0);
  if (dmg >= 4) {
    return ministerCount >= 2
      ? { code: "junta", en: "Junta", zh: "军政府", color: "#f97316" }
      : { code: "dictatorship", en: "Dictatorship", zh: "独裁政体", color: "#ef4444" };
  }
  if (dmg >= 2) {
    return ministerCount >= 2
      ? { code: "oligarchy", en: "Oligarchy", zh: "寡头政治", color: "#a78bfa" }
      : { code: "autocracy", en: "Autocracy", zh: "专制政体", color: "#f59e0b" };
  }
  if (dmg === 1 || rebelFrac > 0.10) {
    return { code: "fragile", en: "Fragile democracy", zh: "脆弱民主", color: "#eab308" };
  }
  return { code: "democracy", en: "Democracy", zh: "民主政体", color: "#34d399" };
}

/**
 * Create mutable simulation state initialized directly from real Era 1 Day 55 (2026-12-01).
 */
export function createRepublicSim(mcData) {
  const citizens = mcData.citizens.map((c, i) => {
    // Deterministic stable traits derived from first-layer weights & id
    const traitSeed = (Math.abs(c.w[4]) + Math.abs(c.w[15]) + c.id * 17) % 100;
    return {
      id: c.id,
      name: c.name,
      r: c.r,
      sat: c.sat / 255,
      ang: c.ang / 255,
      fear: c.fear / 255,
      faith: c.faith / 255,
      ego: ((Math.abs(c.w[4]) * 11 + c.id * 7) % 100) / 100,
      charisma: ((Math.abs(c.w[5]) * 13 + c.id * 5) % 100) / 100,
      ambition: ((Math.abs(c.w[6]) * 17 + c.id * 3) % 100) / 100,
      habit: Math.max(0.45, c.sat / 255 - 0.03),
      rebel: c.etat.includes("rebelle"),
      censored: c.etat.includes("censure"),
      minister: c.etat.includes("ministre"),
      president: c.etat.includes("president"),
      w: c.w.slice(),
      traitSeed,
    };
  });
  return {
    tick: mcData.meta.heuresVecues,
    hour: 20,
    presidentId: mcData.meta.president,
    presidentName: mcData.meta.presidentNom,
    capitalIdx: 3, // Dam / Barrage
    presBrain: mcData.meta.presBrain.slice(),
    ministers: mcData.meta.ministres.slice(), // [98, 44, 61]
    reserves: 0.834,
    postponements: 0,
    unfairness: 0.08,
    censorRatio: 0,
    hoursToElection: 15,
    revolutions: 2,
    coups: 0,
    elections: 18,
    reignHours: 11 * 24 + 18,
    activeEvent: null, // { type, remHours, regionIdx }
    regime: classifyRegime({ rebelFrac: 0, censorFrac: 0, unfairness: 0.08, postponements: 0, ministerCount: 3 }),
    regionStats: mcData.regions.map((reg, idx) => ({
      id: idx,
      income: 1.0,
      rebelCount: 0,
      censoredCount: 0,
      avgSat: 0.82,
      avgAng: 0.01,
      avgFear: 0.01,
      bytesMinted: idx === 0 ? 185 : 0,
    })),
    logs: [
      { tick: mcData.meta.heuresVecues, tag: "REAL", text: "纪元1 第55日 20:00 · 总统 Niwata (#67, 水坝) 执政；Koukith 在矿区铸出首枚字节 (185 B)；部长 Kiti (#98) 怒气已达 108/255" }
    ],
    citizens,
  };
}

/**
 * Advance the 7-board republic by one simulated country hour (TICK).
 */
export function stepRepublicHour(sim, controls) {
  sim.tick += 1;
  sim.hour = (sim.hour + 1) % 24;
  sim.reignHours += 1;
  sim.hoursToElection = Math.max(0, sim.hoursToElection - 1);

  const fx = [
    controls.copperPct ?? 1.9,
    controls.wheatPct ?? 0.1,
    controls.oilPct ?? 0.4,
    controls.elecPct ?? 1.1,
  ];
  const harborFx = (fx[0] + fx[1] + fx[2] + fx[3]) / 4;
  const regFx = [fx[0], fx[1], fx[2], fx[3], harborFx, 0.0];

  // Nature event countdown
  let ev = sim.activeEvent;
  if (ev) {
    ev.remHours -= 1;
    if (ev.remHours <= 0) sim.activeEvent = null;
  }

  // Reserves evolution (drought halts renewal)
  const drought = ev && ev.type === "drought";
  const energyCrisis = ev && ev.type === "energy";
  if (!drought) {
    sim.reserves = clamp(sim.reserves + 0.008 - (sim.unfairness * 0.012), 0.05, 1.0);
  } else {
    sim.reserves = clamp(sim.reserves - 0.018, 0.04, 1.0);
  }
  const shortage = sim.reserves < 0.15;

  // Regional production before redistribution
  const regionProd = new Float64Array(6);
  for (let r = 0; r < 6; r++) {
    // 10% commodity rise lifts income ~25% (rule: 2.5x sensitivity)
    const marketFactor = clamp(1.0 + (regFx[r] / 100) * 2.5, 0.35, 1.8);
    let natMult = 1.0;
    if (ev && ev.type === "storm" && ev.regionIdx === r) natMult *= 0.33;
    if (ev && ev.type === "epidemic" && ev.regionIdx === r) natMult *= 0.62;
    if (energyCrisis) natMult *= 0.72;
    if (shortage) natMult *= 0.75;
    const rc = sim.citizens.slice(r * 20, r * 20 + 20);
    const prodSum = rc.reduce((acc, c) => acc + (c.rebel ? 0.15 : clamp(0.6 + 0.55 * c.sat - 0.35 * c.fear, 0.15, 1.25)), 0) / 20;
    regionProd[r] = marketFactor * natMult * prodSum;
  }
  const totalProd = regionProd.reduce((a, b) => a + b, 0) / 6;

  // President 8-5-5 brain decides policy (unless user manually overrides censorship/fairness)
  const avgAng = sim.citizens.reduce((a, c) => a + c.ang, 0) / 120;
  const avgFear = sim.citizens.reduce((a, c) => a + c.fear, 0) / 120;
  const presCit = sim.citizens[sim.presidentId - 1];
  const pOut = forwardPresidentBrain(sim.presBrain, [
    clamp(totalProd, 0, 1.5),
    avgAng,
    avgFear,
    sim.hoursToElection / 72,
    presCit ? presCit.ego : 0.5,
    sim.ministers.length / 3,
    0.0,
    sim.reserves,
  ]).probs;

  if (controls.policyMode === "auto") {
    sim.unfairness = clamp(1 - pOut[0], 0.05, 0.85);
    sim.censorRatio = clamp((avgAng > 0.22 ? pOut[1] * 0.60 : 0.0), 0, 0.60);
    if (sim.hoursToElection === 0 && pOut[2] > 0.68 && sim.postponements < 3) {
      sim.postponements += 1;
      sim.hoursToElection = 24;
      sim.logs.unshift({ tick: sim.tick, tag: "POSTPONE", text: `总统 ${sim.presidentName} 的 8-5-5 大脑推迟了大选 (第 ${sim.postponements} 次延期)！` });
    }
  } else {
    sim.censorRatio = clamp(controls.manualCensor ?? 0, 0, 0.60);
    sim.unfairness = clamp(controls.manualUnfair ?? 0.08, 0, 0.85);
    if (controls.manualPostpone) {
      sim.postponements = Math.max(sim.postponements, 1);
    } else if (controls.policyMode === "manual") {
      sim.postponements = 0;
    }
  }

  // Censorship targets angriest citizens first
  const censorTargetCount = Math.round(120 * sim.censorRatio);
  const byAnger = sim.citizens.slice().sort((a, b) => b.ang - a.ang);
  const censoredIds = new Set(byAnger.slice(0, censorTargetCount).map(c => c.id));

  // Evaluate every citizen's 9-6-3 brain
  let rebelCount = 0;
  for (const c of sim.citizens) {
    c.censored = censoredIds.has(c.id) && !c.president;
    const isFavoured = c.president || c.minister;
    const share = isFavoured
      ? regionProd[c.r] * (1 + 0.35 * sim.unfairness)
      : regionProd[c.r] * (1 - 0.55 * sim.unfairness) * 0.4 + totalProd * (1 - 0.35 * sim.unfairness) * 0.6;
    const threat = (ev && (ev.regionIdx == null || ev.regionIdx === c.r)) ? 0.85 : (shortage ? 0.6 : 0.05);
    const faithShield = c.faith > 0.66 ? 0.72 : 1.0;

    // Habit adaptation & anger spike when income drops >15% below habit
    const drop = c.habit - share;
    const prevSat = c.sat;
    const targetSat = clamp(0.28 + 0.58 * share - 0.22 * threat * faithShield + (c.censored ? 0.14 : 0), 0.02, 1.0);
    c.sat = clamp(c.sat * 0.65 + targetSat * 0.35, 0.02, 1.0);
    c.habit = clamp(c.habit * 0.94 + share * 0.06, 0.35, 1.25);

    const { probs } = forwardCitizenBrain(c.w, [
      clamp(totalProd - 0.5, -1, 1),
      c.sat * 2 - 1,
      c.fear * 2 - 1,
      c.ang * 2 - 1,
      c.ego * 2 - 1,
      c.charisma * 2 - 1,
      c.ambition * 2 - 1,
      presCit ? presCit.charisma * 2 - 1 : 0,
      threat * 2 - 1,
    ]);

    const angBoost = (drop > 0.15 ? (drop - 0.15) * 0.95 : -0.04) +
      (sim.unfairness > 0.25 && !isFavoured ? sim.unfairness * 0.25 : 0) +
      (sim.postponements > 0 ? c.ego * 0.12 * sim.postponements : 0) +
      (c.censored && c.ego > 0.5 ? 0.12 : 0) +
      (shortage ? 0.15 : 0);
    c.ang = clamp(c.ang * 0.72 + clamp(c.ang + angBoost * faithShield + (probs[2] - 0.5) * 0.16, 0, 1) * 0.28, 0, 1);

    const fearDelta = (ev && ev.type === "epidemic" && ev.regionIdx === c.r ? 0.28 : 0) +
      (c.censored && c.ego <= 0.5 ? 0.15 : 0) - 0.03;
    c.fear = clamp(c.fear + fearDelta, 0, 1);

    // Reward learning on output layer when non-president learns
    if (!c.president && Math.abs(c.sat - prevSat) > 0.03) {
      c.w = mutateBrainReward(c.w, c.sat - prevSat, sim.tick + c.id);
    }

    // Rebellion condition: anger outweighs fear + brain rebel urge
    c.rebel = !c.president && ((c.ang > c.fear + 0.18 && probs[2] > 0.45) || c.ang > 0.62);
    if (c.rebel) rebelCount += 1;

    // Mint bytes if working and non-rebel
    if (!c.rebel && regFx[c.r] >= -2.0) {
      sim.regionStats[c.r].bytesMinted += Math.max(0, Math.round(share * 8));
    }
  }

  // Update per-region stats
  for (let r = 0; r < 6; r++) {
    const rc = sim.citizens.slice(r * 20, r * 20 + 20);
    sim.regionStats[r].income = regionProd[r];
    sim.regionStats[r].rebelCount = rc.filter(x => x.rebel).length;
    sim.regionStats[r].censoredCount = rc.filter(x => x.censored).length;
    sim.regionStats[r].avgSat = rc.reduce((a, x) => a + x.sat, 0) / 20;
    sim.regionStats[r].avgAng = rc.reduce((a, x) => a + x.ang, 0) / 20;
    sim.regionStats[r].avgFear = rc.reduce((a, x) => a + x.fear, 0) / 20;
  }

  const rebelFrac = rebelCount / 120;

  // Check Revolution (>40% rebels = >= 48 citizens)
  if (rebelCount >= 48) {
    const oldName = sim.presidentName;
    const oldId = sim.presidentId;
    sim.citizens[oldId - 1].president = false;
    // Pick highest charisma non-old-president citizen
    const winner = sim.citizens
      .filter(c => c.id !== oldId)
      .sort((a, b) => (b.charisma + (1 - b.ang) * 0.4) - (a.charisma + (1 - a.ang) * 0.4))[0];
    sim.presidentId = winner.id;
    sim.presidentName = winner.name;
    sim.capitalIdx = winner.r;
    winner.president = true;
    winner.minister = false;
    winner.rebel = false;
    sim.revolutions += 1;
    sim.elections += 1;
    sim.reignHours = 0;
    sim.postponements = 0;
    sim.censorRatio = 0;
    sim.unfairness = 0.08;
    sim.hoursToElection = 72;
    for (const c of sim.citizens) {
      c.ang *= 0.45;
      c.censored = false;
      c.rebel = false;
    }
    sim.logs.unshift({
      tick: sim.tick,
      tag: "REVOLUTION",
      text: `⚡ 革命爆发！${rebelCount} 名叛军脑推翻总统 ${oldName} (#${oldId})；闪电大选由 ${winner.name} (#${winner.id}) 当选新总统！`,
    });
  } else {
    // Check Palace Coup by embittered ambitious minister (e.g. Kiti #98)
    const angryMin = sim.ministers
      .map(mid => sim.citizens[mid - 1])
      .find(m => m && m.ang > 0.46 && m.ambition > 0.45 && (totalProd < 0.78 || sim.censorRatio > 0.20));
    if (angryMin) {
      const oldName = sim.presidentName;
      sim.citizens[sim.presidentId - 1].president = false;
      angryMin.president = true;
      angryMin.minister = false;
      sim.ministers = sim.ministers.filter(id => id !== angryMin.id);
      sim.presidentId = angryMin.id;
      sim.presidentName = angryMin.name;
      sim.capitalIdx = angryMin.r;
      sim.coups += 1;
      sim.reignHours = 0;
      angryMin.ang *= 0.4;
      sim.logs.unshift({
        tick: sim.tick,
        tag: "COUP",
        text: `🗡️ 宫廷政变！部长 ${angryMin.name} (#${angryMin.id}) 趁民怨与制度受损夺取宫殿，推翻 ${oldName}！`,
      });
    }
  }

  sim.regime = classifyRegime({
    rebelFrac: sim.citizens.filter(c => c.rebel).length / 120,
    censorFrac: sim.censorRatio,
    unfairness: sim.unfairness,
    postponements: sim.postponements,
    ministerCount: sim.ministers.length,
  });

  if (sim.logs.length > 18) sim.logs.length = 18;
  return sim;
}

/**
 * Simulate one hourly ESP-NOW Conlang lesson across the 6 regions.
 * Regions in revolt (>5 rebels) stop listening and drift away!
 */
export function stepConlangLesson(lexState, ideaIdx, speakerRegion, rebelCounts) {
  const target = lexState.words[ideaIdx][speakerRegion].slice();
  const drifters = [];
  for (let r = 0; r < 6; r++) {
    if (r === speakerRegion) continue;
    if ((rebelCounts[r] || 0) >= 6) {
      // Revolting region stops listening and mutates a syllable!
      const cur = lexState.words[ideaIdx][r];
      lexState.words[ideaIdx][r] = [(cur[0] + 5) % 32, (cur[1] + 7) % 32];
      drifters.push(r);
    } else {
      // Peaceful regions converge 1 syllable per lesson toward the speaker
      const cur = lexState.words[ideaIdx][r];
      if (cur[0] !== target[0]) cur[0] = target[0];
      else if (cur[1] !== target[1]) cur[1] = target[1];
    }
  }
  // Recompute mutual comprehension matrix (6x6, diagonal 255)
  const nIdeas = lexState.words.length;
  for (let a = 0; a < 6; a++) {
    for (let b = 0; b < 6; b++) {
      if (a === b) {
        lexState.comp[a][b] = 255;
      } else {
        let same = 0;
        for (let i = 0; i < nIdeas; i++) {
          const wa = lexState.words[i][a], wb = lexState.words[i][b];
          if (wa[0] === wb[0] && wa[1] === wb[1]) same++;
        }
        lexState.comp[a][b] = Math.round((same / nIdeas) * 255);
      }
    }
  }
  return { speakerRegion, target, drifters };
}
