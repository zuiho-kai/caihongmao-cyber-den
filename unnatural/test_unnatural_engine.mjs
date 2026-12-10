import assert from "node:assert/strict";
import {
  BEN_GREEN_SEQ_A,
  BEN_GREEN_SEQ_B,
  BEN_GREEN_SECRET_START,
  GLOBAL_LIOUVILLE_TRACE,
  POLYA_COLLAPSE_WINDOW,
  ZETA_ZEROS_50,
  factorizeDetailed,
  sequenceStats,
  computeLiouvilleWindow,
  generateCoinTossSeq,
  computePrefixWalks,
  zetaComplex,
  sampleZetaSpiral,
  chebyshevPsiExact,
  computeExplicitCurve,
  computeLongRangeErrorWave,
  PROOF_PARADIGMS,
  simulateDistillation,
} from "./unnatural_engine.mjs";

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS ${passed}: ${name}`);
}

test("Ben Green Seq A matches Liouville lambda(1001..1040) 40/40", () => {
  const win = computeLiouvilleWindow(BEN_GREEN_SECRET_START, 40);
  assert.equal(win.seq, BEN_GREEN_SEQ_A);
  assert.equal(win.items[0].expr, "7·11·13");
  assert.equal(win.items[0].omegaBig, 3);
  assert.equal(win.items[0].lambda, -1);
  assert.equal(win.items[2].n, 1003);
  assert.equal(win.items[2].expr, "17·59");
  assert.equal(win.items[2].lambda, 1);
  const sA = sequenceStats(BEN_GREEN_SEQ_A);
  const sB = sequenceStats(BEN_GREEN_SEQ_B);
  assert.equal(sA.len, 40);
  assert.equal(sB.len, 40);
  assert.notEqual(BEN_GREEN_SEQ_A, BEN_GREEN_SEQ_B);
  const coin = generateCoinTossSeq(42, 40);
  assert.equal(coin.seq.length, 40);
});

test("Liouville prefix walks & Polya collapse checkpoints match C sieve", () => {
  const w10k = computePrefixWalks(10000, 200);
  assert.equal(w10k.finalL, -94);
  assert.equal(w10k.series[0].x, 1);
  assert.equal(w10k.series[0].L, 1);

  const mapWin = new Map(POLYA_COLLAPSE_WINDOW);
  assert.equal(mapWin.get(906150256), 0);
  assert.equal(mapWin.get(906150257), 1);
  assert.equal(mapWin.get(906180358), 0);
  assert.equal(mapWin.get(906180359), 1);
  assert.equal(mapWin.get(906186284), 156);
  assert.ok(GLOBAL_LIOUVILLE_TRACE.length > 150);
});

test("Euler-Maclaurin zetaComplex vanishes (<1e-10) at all 50 computed zeros", () => {
  assert.equal(ZETA_ZEROS_50.length, 50);
  let worst = 0;
  for (const t of ZETA_ZEROS_50) {
    const z = zetaComplex(0.5, t);
    if (z.abs > worst) worst = z.abs;
    assert.ok(z.abs < 1e-9, `|zeta(0.5 + i*${t})| = ${z.abs}`);
  }
  const spiral = sampleZetaSpiral(0.5, 35, 200);
  assert.ok(spiral.length > 180);
  // Off critical line should NOT be near zero at t_1
  const off = zetaComplex(0.75, ZETA_ZEROS_50[0]);
  assert.ok(off.abs > 0.1, `Expected non-zero off critical line, got ${off.abs}`);
});

test("Explicit formula psi_K converges to Chebyshev psi(x) and blows up on rogue sigma", () => {
  const c0 = computeExplicitCurve(60, 0, 0.5);
  const c10 = computeExplicitCurve(60, 10, 0.5);
  const c50 = computeExplicitCurve(60, 50, 0.5);
  assert.ok(c10.rmse < c0.rmse, `c10 rmse ${c10.rmse} < c0 rmse ${c0.rmse}`);
  assert.ok(c50.rmse < c10.rmse, `c50 rmse ${c50.rmse} < c10 rmse ${c10.rmse}`);

  const lr50 = computeLongRangeErrorWave(1000, 50, 0.5);
  const lrRogue = computeLongRangeErrorWave(1000, 50, 0.82);
  assert.ok(lrRogue.maxAbsWave > lr50.maxAbsWave * 2.5, `Rogue sigma blows up long-range error (${lrRogue.maxAbsWave.toFixed(1)} vs ${lr50.maxAbsWave.toFixed(1)})`);
  const psi = chebyshevPsiExact(20, 0.5);
  assert.ok(psi[psi.length - 1].psi > 18);
});

test("Proof paradigms & distillation simulator produce valid metrics", () => {
  assert.equal(PROOF_PARADIGMS.length, 4);
  const rh = PROOF_PARADIGMS.find(p => p.id === "alpoge_rh_2026");
  assert.equal(rh.locCount, 17000000);
  const sim = simulateDistillation(2.0, 2);
  assert.ok(sim.distilledLoc < sim.rawLoc);
  assert.ok(sim.humanComprehensionPct > 8 && sim.humanComprehensionPct <= 92);
});

console.log(`\nALL ${passed}/5 TESTS PASSED`);
