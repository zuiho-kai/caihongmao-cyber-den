import assert from 'node:assert/strict';
import {
  specLine,
  specRange,
  computeNpConfig,
  analyzeStampPlan,
  fullRenderBatchBytes,
  stampBatchBuffer,
  createRingSim,
  stepRingSim,
  AX102_COMPARE,
  RYZEN_SERIES,
} from './buzzsaw_engine.mjs';

// 1. Spec FizzBuzz basics
assert.equal(specLine(1), '1\n');
assert.equal(specLine(3), 'Fizz\n');
assert.equal(specLine(5), 'Buzz\n');
assert.equal(specLine(15), 'FizzBuzz\n');

// 2. Config solver matches Statement.lean & np-design.md
const c1 = computeNpConfig({ k: 1, n: 1000000n });
assert.equal(c1.exitCode, 0);
assert.equal(c1.q, 0);
assert.equal(c1.pq, 1);
assert.equal(c1.g, 1);
assert.equal(c1.r % (3 * c1.g), 0);

const c12 = computeNpConfig({ k: 12, n: 100000000n });
assert.equal(c12.exitCode, 0);
assert.equal(c12.s, 5);
assert.equal(c12.burst, 2000);
assert.equal(c12.g, 11);
assert.equal(c12.pub, 10); // second-highest CPU of 0..11
assert.equal(c12.r % 33, 0);

const cOverflow = computeNpConfig({
  k: 12,
  n: 100000000n,
  overrides: { s: 3, pipe: 1 << 30, q: 1, pq: 0 },
  grantedPipeBytes: 1 << 30,
});
assert.equal(cOverflow.exitCode, 4);
assert.equal(cOverflow.ringFits, false);

function eqBytes(a, b) {
  return Buffer.from(a).compare(Buffer.from(b)) === 0;
}

// 3. Stamp equivalence: 1-pass, 2-pass, and width-boundary fallback (exact byte identity!)
const buf100 = fullRenderBatchBytes(100, 3);
const res103 = stampBatchBuffer(buf100, 103, 100, 3);
assert.equal(res103.plan.mode, 'stamp-1pass');
assert.ok(eqBytes(res103.buf, fullRenderBatchBytes(103, 3)));

// p=100 -> p=202 (202%3=1, m=3, sz=2): 100/100=1 != 202/100=2 => 2-pass stamp!
const res202 = stampBatchBuffer(buf100, 202, 100, 3);
assert.equal(res202.plan.mode, 'stamp-2pass');
assert.ok(eqBytes(res202.buf, fullRenderBatchBytes(202, 3)));

// Large 9-digit prefix (m=9, sz=8)
const pBig1 = 123456789n;
const pBig2 = 123456792n; // +3 -> same mod 3, same /10^8 -> 1-pass!
const pBig4 = 423456789n; // same mod 3, diff top digit -> 2-pass!
const planBig1 = analyzeStampPlan(pBig2, pBig1, 4);
assert.equal(planBig1.sz, 8);
assert.equal(planBig1.mode, 'stamp-1pass');
const planBig2 = analyzeStampPlan(pBig4, pBig1, 4);
assert.equal(planBig2.mode, 'stamp-2pass');
const bufBig = fullRenderBatchBytes(pBig1, 3);
assert.ok(eqBytes(stampBatchBuffer(bufBig, pBig2, pBig1, 3).buf, fullRenderBatchBytes(pBig2, 3)));
assert.ok(eqBytes(stampBatchBuffer(bufBig, pBig4, pBig1, 3).buf, fullRenderBatchBytes(pBig4, 3)));

// 4. Ring simulator: safe across 2^64 wrap vs 5d1decfb bug vs weak TSO bug
const simSafe = createRingSim({ k: 4, s: 3, q: 1, pq: 1, iov: 4, pipeBytes: 14000, faultMode: 'safe', ua0NearWrap: true });
for (let t = 0; t < 80; t++) stepRingSim(simSafe);
assert.equal(simSafe.corruption, null);
assert.ok(simSafe.wrappedCount >= 1, 'safe sim must cross 2^64 boundary cleanly');

const simWrapBug = createRingSim({ k: 4, s: 3, q: 1, pq: 1, iov: 4, pipeBytes: 14000, faultMode: 'bug_5d1decfb' });
for (let t = 0; t < 120; t++) {
  stepRingSim(simWrapBug);
  if (simWrapBug.corruption) break;
}
assert.ok(simWrapBug.corruption !== null, '5d1decfb bug must be caught on 2^64 wrap');

const simTsoBug = createRingSim({ k: 4, s: 3, q: 1, pq: 1, iov: 4, pipeBytes: 14000, faultMode: 'bug_weak_tso' });
for (let t = 0; t < 120; t++) {
  stepRingSim(simTsoBug);
  if (simTsoBug.corruption) break;
}
assert.ok(simTsoBug.corruption !== null, 'weak TSO reorder bug must be caught');

// 5. Dataset sanity
assert.equal(AX102_COMPARE.length, 32);
assert.equal(RYZEN_SERIES['9950x_splice'].peakOurs, 336);
assert.equal(RYZEN_SERIES['9950x_pvb2m'].peakOurs, 338);
assert.equal(RYZEN_SERIES['5950x_pvb2m'].peakOurs, 287);

console.log('ALL BUZZSAW ENGINE TESTS PASSED (6/6 groups)');
