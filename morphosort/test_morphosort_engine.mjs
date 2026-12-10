import assert from "node:assert/strict";
import {
  computeMonotonicityError,
  computeSortednessPct,
  computeDGMetrics,
  computeAggregation,
  createCellSimulation,
  runTraditionalWithFrozen,
  runMonteCarloSweep,
  findMicroDGCase,
  createChimeraPreset,
  create2DTissue,
  PLATONIC_DEBATE_NODES,
} from "./morphosort_engine.mjs";

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS ${passed}: ${name}`);
}

test("Monotonicity, Sortedness, and Delayed Gratification formula match Python ref", () => {
  assert.equal(computeMonotonicityError([1, 2, 3, 4]), 0);
  assert.equal(computeSortednessPct([1, 2, 3, 4]), 100);
  assert.equal(computeMonotonicityError([3, 1, 4, 2]), 2);

  // errHist goes: 4 -> 4 -> 6 (rise +2) -> 1 (drop -5) -> net gain 3, DG ratio = 3/2 = 1.5
  const dg = computeDGMetrics([4, 4, 6, 1]);
  assert.equal(dg.events.length, 1);
  assert.equal(dg.events[0].rise, 2);
  assert.equal(dg.events[0].drop, -5);
  assert.ok(Math.abs(dg.avgDG - 1.5) < 1e-9);
});

test("Cell-View Bubble sorts cleanly with 1 movable frozen cell while Immovable Selection bypasses walls", () => {
  const vals = [8, 3, 12, 1, 15, 6, 9, 4, 14, 2, 11, 5, 10, 7, 13, 16];
  const frz = Array(vals.length).fill(false);
  frz[4] = true; // frozen element at pos 4 (val 15)

  const simMov = createCellSimulation({
    values: vals,
    algotypes: "bubble",
    frozen: frz,
    immovable: false,
    seed: 77,
  });
  const sMov = simMov.runToCompletion(5000);
  assert.equal(sMov.finalErr, 0, `Expected 0 final error for 1 movable frozen bubble, got ${sMov.finalErr}`);

  // Immovable Selection vs Bubble with 2 frozen walls
  const frz2 = Array(vals.length).fill(false);
  frz2[3] = true;
  frz2[10] = true;
  const simSel = createCellSimulation({ values: vals, algotypes: "selection", frozen: frz2, immovable: true, seed: 88 });
  const sSel = simSel.runToCompletion(5000);
  assert.ok(sSel.finalErr <= 2, `Immovable selection should get <=2 errors for 2 frozen walls, got ${sSel.finalErr}`);
});

test("Monte Carlo sweep & Micro DG detour finder produce non-trivial Delayed Gratification", () => {
  const sweepMov = runMonteCarloSweep({ nCells: 30, trials: 15, immovable: false, seed: 2026 });
  assert.equal(sweepMov.length, 4);
  const f1 = sweepMov[1];
  assert.ok(f1.algos.bubble.cellErr < 0.2, `Movable bubble f=1 err should be ~0, got ${f1.algos.bubble.cellErr}`);
  assert.ok(sweepMov[3].algos.bubble.cellDG > 0.1);

  const microB = findMicroDGCase({ algotype: "bubble", immovable: false, startSeed: 1, n: 18 });
  assert.ok(microB.summary.dg.events.length >= 1, "Micro bubble case must exhibit >=1 DG detour event");
  assert.ok(microB.summary.snapshots.length > 10);

  const trad = runTraditionalWithFrozen([5, 3, 1, 4, 2], "bubble", [false, true, false, false, false], true);
  assert.ok(trad.finalErr >= 1);
});

test("Chimera aggregation peaks well above Control 0.50 and Cross-Purposes shows Bubble > Insertion", () => {
  const ctrl = createChimeraPreset("control", 72, 11).runToCompletion(15000);
  const mix = createChimeraPreset("bubble+selection", 72, 11).runToCompletion(15000);
  assert.ok(mix.peakAgg > ctrl.peakAgg + 0.08, `Expected mix peakAgg (${mix.peakAgg.toFixed(3)}) > ctrl (${ctrl.peakAgg.toFixed(3)})`);
  assert.ok(mix.finalSortedness > 95, `Same-direction chimera should sort cleanly, got ${mix.finalSortedness.toFixed(1)}%`);

  const tug = createChimeraPreset("bubble_vs_insertion", 60, 21).runToCompletion(12000);
  assert.ok(tug.finalSortedness > 60, `Bubble(+) should beat Insertion(-), sortedness=${tug.finalSortedness.toFixed(1)}%`);
  const agg = computeAggregation(["bubble", "bubble", "selection", "selection"]);
  assert.equal(agg.islands, 2);
  assert.equal(agg.maxCluster, 2);
});

test("2D Morphogenesis tissue heals gradient around scar & Platonic debate nodes intact", () => {
  const t = create2DTissue({ cols: 12, rows: 9, metric: "euclidean", defectMode: "scar", seed: 55 });
  const initialOrder = t.computeOrderPct();
  for (let i = 0; i < 60; i++) t.stepBatch(80);
  const healedOrder = t.computeOrderPct();
  assert.ok(healedOrder > initialOrder + 25 && healedOrder > 85, `2D tissue order ${initialOrder.toFixed(1)}% -> ${healedOrder.toFixed(1)}%`);
  const postGraft = t.transplantGraft();
  assert.ok(postGraft < healedOrder);
  assert.equal(PLATONIC_DEBATE_NODES.length, 4);
});

console.log(`\nALL ${passed}/${passed} TESTS PASSED!`);
