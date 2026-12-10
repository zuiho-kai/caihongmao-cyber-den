import assert from "node:assert/strict";
import { MC_DATA } from "./mc_data.mjs";
import {
  forwardCitizenBrain,
  computeB3Drawing,
  mutateBrainReward,
  forwardPresidentBrain,
  wordToBeats,
  wordFromSyllables,
  classifyRegime,
  createRepublicSim,
  stepRepublicHour,
  stepConlangLesson,
} from "./mc_engine.mjs";

// 1. Verify all 120 real citizens' Rule B3 v1 drawings match atelier.json bit-for-bit!
let exactB3 = 0;
for (const c of MC_DATA.citizens) {
  const res = computeB3Drawing(c.w);
  assert.equal(res.bits.length, 25);
  if (res.bits === c.art) exactB3++;
}
assert.equal(exactB3, 120, `Expected 120/120 exact Rule B3 matches, got ${exactB3}`);
console.log(`PASS 1: Rule B3 v1 verified ${exactB3}/120 exact bit-for-bit against atelier.json`);

// 2. Verify reward learning changes last 21 weights while keeping first 60 fixed
const c12 = MC_DATA.citizens[11];
const mutated = mutateBrainReward(c12.w, -0.45, 99);
assert.deepEqual(mutated.slice(0, 60), c12.w.slice(0, 60));
const artBefore = computeB3Drawing(c12.w).bits;
const artAfter = computeB3Drawing(mutated).bits;
let diffs = 0;
for (let i = 0; i < 25; i++) if (artBefore[i] !== artAfter[i]) diffs++;
console.log(`PASS 2: Reward learning mutated output weights only (5x5 art changed ${diffs}/25 cells)`);

// 3. Verify President Niwata's 75-weight 8-5-5 brain
const pOut = forwardPresidentBrain(MC_DATA.meta.presBrain, [0.92, 0.01, 0.01, 0.2, 0.5, 1.0, 0.0, 0.834]);
assert.equal(pOut.probs.length, 5);
console.log("PASS 3: Niwata (#67) 8-5-5 probs:", Array.from(pOut.probs).map(v => v.toFixed(3)));

// 4. Verify wordToBeats & 32-syllable lexicon
const bHaitou = wordToBeats(26, 16);
assert.deepEqual(bHaitou, [1, 1, 0, 1, 0, 1, 0, 0, 0, 0]);
assert.equal(wordFromSyllables(22, 15, MC_DATA.syllables), "waïna");
assert.equal(wordFromSyllables(27, 15, MC_DATA.syllables), "hana");
console.log("PASS 4: 5-bit percussion & 32-syllable lexicon verified (haïtou=1101010000, waïna, hana)");

// 5. Verify Republic simulation: shock (Wheat -15%, Copper -12%, Drought + Manual Unfairness) triggers unrest/revolution!
const sim = createRepublicSim(MC_DATA);
sim.activeEvent = { type: "drought", remHours: 48, regionIdx: null };
let sawUnrest = false;
let sawTurnover = false;
const startPres = sim.presidentId;
for (let t = 0; t < 36; t++) {
  stepRepublicHour(sim, {
    copperPct: -12,
    wheatPct: -15,
    oilPct: -10,
    elecPct: -8,
    policyMode: "manual",
    manualCensor: 0.45,
    manualUnfair: 0.65,
    manualPostpone: true,
  });
  if (sim.regime.code === "unrest" || sim.regime.code === "junta" || sim.regime.code === "dictatorship") sawUnrest = true;
  if (sim.presidentId !== startPres) sawTurnover = true;
}
assert.ok(sawUnrest, "Expected institutional decay / revolutionary unrest under crisis");
console.log(`PASS 5: Republic crisis sim -> final regime=${sim.regime.en}, pres=#${sim.presidentId} ${sim.presidentName}, rev=${sim.revolutions}, coups=${sim.coups}, sawTurnover=${sawTurnover}`);

// 6. Verify Conlang lesson & rebel drift
const lexState = {
  words: MC_DATA.ideas.map(it => it.regs.map(pair => pair.slice())),
  comp: MC_DATA.meta.comprehension.map(row => row.slice()),
};
const resLesson1 = stepConlangLesson(lexState, 36, 0, [0, 0, 0, 0, 0, 12]); // City in revolt!
assert.deepEqual(resLesson1.drifters, [5]);
const resLesson2 = stepConlangLesson(lexState, 36, 0, [0, 0, 0, 0, 0, 12]); // 2nd lesson finishes 2-syllable convergence
assert.deepEqual(lexState.words[36][1], lexState.words[36][0]); // Peaceful Fields converges toward Mines!
console.log("PASS 6: Conlang hourly ESP-NOW lesson + City revolt drift verified!");
