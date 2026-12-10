// Buzzsaw (np-f5526fd2) exact mathematical, ring-buffer, x86-TSO, and benchmark engine.
// Grounded in kiranandcode/fastest-fizzbuzz:
//   - docs/np-design.md
//   - experiments/np-asm/np.S (sha256 f5526fd2b0f8f68f...)
//   - FizzBuzz/NpMachine/Statement.lean & Spec.lean
//   - experiments/nproducer/raw/compare-npf5.summary

export const CLS_TAB = [0, 3, 3, 1, 3, 2, 1, 3, 3, 1, 2, 3, 1, 3, 3]; // 0=FB, 1=Fizz, 2=Buzz, 3=Num
export const RHO_TAB = [0, 10, 5]; // rho(p) = 10*(p mod 3) mod 15
export const MAX_R = 4096;
export const TWO_64 = 1n << 64n;

export function specLine(n) {
  const num = typeof n === 'bigint' ? n : BigInt(n);
  const r = Number(num % 15n);
  const c = CLS_TAB[r];
  if (c === 0) return 'FizzBuzz\n';
  if (c === 1) return 'Fizz\n';
  if (c === 2) return 'Buzz\n';
  return `${num.toString()}\n`;
}

export function specRange(startNum, count) {
  let out = '';
  const start = typeof startNum === 'bigint' ? startNum : BigInt(startNum);
  for (let i = 0; i < count; i++) {
    out += specLine(start + BigInt(i));
  }
  return out;
}

export function digitsCount(p) {
  let x = BigInt(p);
  if (x <= 0n) return 1;
  let m = 0;
  while (x > 0n) {
    m++;
    x /= 10n;
  }
  return m;
}

export function defaultsForK(k) {
  const pub = k <= 1 ? 0 : k - 2;
  if (k <= 3) {
    return {
      modeLabel: k <= 2 ? 'small' : 'mid',
      s: 4,
      pipe: k === 3 ? 2 * 1024 * 1024 : 1024 * 1024,
      q: k <= 1 ? 0 : 2,
      pq: 1,
      iov: 16,
      burst: k === 3 ? 200 : 0,
      pub,
    };
  }
  return {
    modeLabel: 'burst',
    s: 5,
    pipe: 16 * 1024 * 1024,
    q: 1,
    pq: 0,
    iov: 8,
    burst: k < 10 ? 5800 : 2000,
    pub,
  };
}

export function roundUp4096(v) {
  return ((v + 4095) & ~4095) >>> 0;
}

export function computeNpConfig({
  k = 8,
  n = 100000000n,
  overrides = {},
  grantedPipeBytes = null,
} = {}) {
  const kk = Math.max(1, Math.min(64, Math.floor(k)));
  const def = defaultsForK(kk);
  const s = overrides.s ?? def.s;
  const pipeReq = overrides.pipe ?? def.pipe;
  let q = overrides.q ?? def.q;
  let pq = overrides.pq ?? def.pq;
  if (kk <= 1) {
    q = 0;
    pq = 1;
  }
  const iov = overrides.iov ?? def.iov;
  const burst = overrides.burst ?? def.burst;
  const pub = overrides.pub ?? def.pub;
  const nrend = kk - 1;
  const g = nrend * q + pq;

  const capBytes = grantedPipeBytes != null ? grantedPipeBytes : pipeReq;
  const lpb = 10 ** s; // B = 10^S
  const nfull = (lpb - 10) / 15;
  const minb = nfull * (8 * (s + 1) + 47);
  const slotBytes = Math.ceil((Math.floor(lpb / 15) + 1) * 199 / 4096) * 4096;

  if (g === 0) {
    return {
      exitCode: 2,
      error: 'G = 0 (no renderer or publisher batches per cycle)',
      k: kk, nrend, s, lpb, g, q, pq, iov, burst, pub, pipeReq, capBytes,
      nfull, minb, slotBytes, r: 0, ringBytes: 0, ringFits: false,
    };
  }

  const x = Math.ceil(capBytes / minb) + 2 * g + 3;
  const r = Math.ceil(x / (3 * g)) * (3 * g);
  const ringFits = r <= MAX_R;
  const ringBytes = r * slotBytes;
  const bigN = typeof n === 'bigint' ? n : BigInt(n);
  const nb = bigN / BigInt(lpb);
  const headLines = bigN < BigInt(lpb - 1) ? Number(bigN) : lpb - 1;

  return {
    exitCode: ringFits ? 0 : 4,
    error: ringFits ? null : `R=${r} > MAXR=${MAX_R} (pipe too large for ring)`,
    modeLabel: def.modeLabel,
    k: kk,
    nrend,
    s,
    lpb,
    g,
    q,
    pq,
    iov,
    burst,
    pub,
    pipeReq,
    capBytes,
    nfull,
    minb,
    slotBytes,
    r,
    ringBytes,
    ringFits,
    nb,
    headLines,
  };
}

export function batchOwner(j, config) {
  const { g, nrend, q } = config;
  const rem = j % g;
  if (rem < nrend * q) {
    const rendererIdx = rem % nrend;
    return { role: 'renderer', id: rendererIdx, label: `R${rendererIdx}` };
  }
  return { role: 'publisher', id: nrend, label: 'PUB' };
}

export function analyzeStampPlan(pInput, prevpInput, s = 4) {
  const p = BigInt(pInput);
  const prevp = prevpInput != null ? BigInt(prevpInput) : null;
  const lpb = BigInt(10 ** s);
  const m = digitsCount(p);
  const w = m + s;
  const rho = RHO_TAB[Number(p % 3n)];

  // Build 15-line offset table matching np.S .Lsb_tab
  let r = rho;
  let pos = 0;
  const lines15 = [];
  const off = [];
  const li = [];
  for (let i = 0; i < 15; i++) {
    const cls = CLS_TAB[r];
    if (cls === 3) {
      off.push(pos);
      li.push(i);
      lines15.push({ i, r, cls, text: 'NUM', offset: pos, len: w + 1 });
      pos += w + 1;
    } else if (cls === 0) {
      lines15.push({ i, r, cls, text: 'FizzBuzz', offset: pos, len: 9 });
      pos += 9;
    } else if (cls === 1) {
      lines15.push({ i, r, cls, text: 'Fizz', offset: pos, len: 5 });
      pos += 5;
    } else {
      lines15.push({ i, r, cls, text: 'Buzz', offset: pos, len: 5 });
      pos += 5;
    }
    r = (r + 1) % 15;
  }
  const f15 = pos; // 8*w + 47
  const nfull = (Number(lpb) - 10) / 15;
  const batchBytes = nfull * f15 + lines15.slice(0, 10).reduce((a, b) => a + b.len, 0);

  let sz = 1;
  if (m >= 8) sz = 8;
  else if (m >= 4) sz = 4;
  else if (m >= 2) sz = 2;

  const prevM = prevp != null ? digitsCount(prevp) : null;
  const prevW = prevM != null ? prevM + s : null;
  const prevRho = prevp != null ? RHO_TAB[Number(prevp % 3n)] : null;
  const canStamp = prevp != null && prevW === w && prevRho === rho;

  let passes = 0;
  let pass1 = null;
  let pass2 = null;
  if (canStamp) {
    const div10 = 10n ** BigInt(sz);
    const onePass = p / div10 === prevp / div10;
    const pStr = p.toString();
    if (onePass) {
      passes = 1;
      pass2 = {
        shift: m - sz,
        sz,
        bytes: pStr.slice(m - sz, m),
      };
    } else {
      passes = 2;
      pass1 = {
        shift: 0,
        sz,
        bytes: pStr.slice(0, sz),
      };
      pass2 = {
        shift: m - sz,
        sz,
        bytes: pStr.slice(m - sz, m),
      };
    }
  }

  const totalStores = canStamp
    ? passes * (nfull * 8 + li.filter((idx) => idx < 10).length)
    : Number(lpb);

  return {
    p,
    prevp,
    s,
    lpb: Number(lpb),
    m,
    w,
    rho,
    f15,
    nfull,
    batchBytes,
    lines15,
    off,
    li,
    sz,
    canStamp,
    mode: canStamp ? (passes === 1 ? 'stamp-1pass' : 'stamp-2pass') : 'full-render',
    passes,
    pass1,
    pass2,
    totalStores,
    totalStoresFull: Number(lpb),
  };
}

const textEncoder = new TextEncoder();

export function fullRenderBatchBytes(pInput, s = 4) {
  const p = BigInt(pInput);
  const lpb = 10 ** s;
  const start = p * BigInt(lpb);
  const str = specRange(start, lpb);
  return textEncoder.encode(str);
}

export function stampBatchBuffer(buf, pInput, prevpInput, s = 4) {
  const plan = analyzeStampPlan(pInput, prevpInput, s);
  if (!plan.canStamp) {
    return { buf: fullRenderBatchBytes(pInput, s), plan };
  }
  const out = new Uint8Array(buf);
  const applyPass = (pass) => {
    const stampBytes = textEncoder.encode(pass.bytes);
    for (let f = 0; f < plan.nfull; f++) {
      const base = f * plan.f15;
      for (let k = 0; k < 8; k++) {
        out.set(stampBytes, base + plan.off[k] + pass.shift);
      }
    }
    const tailBase = plan.nfull * plan.f15;
    for (let k = 0; k < 8; k++) {
      if (plan.li[k] >= 10) break;
      out.set(stampBytes, tailBase + plan.off[k] + pass.shift);
    }
  };
  if (plan.pass1) applyPass(plan.pass1);
  if (plan.pass2) applyPass(plan.pass2);
  return { buf: out, plan };
}

// ---------------------------------------------------------------------------
// x86-TSO + vmsplice Ring Simulator
// ---------------------------------------------------------------------------
export function createRingSim({
  k = 4,
  s = 3, // B=1000 lines (~4.8KB/batch) for crisp visual slots in UI
  q = 1,
  pq = 1,
  iov = 4,
  pipeBytes = 16384, // ~3.4 batches inside kernel pipe
  readerPeriod = 7,
  faultMode = 'safe', // 'safe' | 'bug_5d1decfb' | 'bug_weak_tso'
  ua0NearWrap = false,
} = {}) {
  const cfg = computeNpConfig({
    k,
    n: 1000000n,
    overrides: { s, q, pq, iov, pipe: pipeBytes },
    grantedPipeBytes: pipeBytes,
  });
  const R = cfg.r;
  const slots = Array.from({ length: R }, (_, idx) => {
    const owner = batchOwner(idx, cfg);
    const rho = RHO_TAB[(idx + 1) % 3];
    return {
      idx,
      owner,
      rho,
      seq: 0,        // published meta.seq in shared RAM
      ramBatchJ: null, // actual byte payload currently in RAM
      ramClean: true,  // whether RAM matches published seq
      prevp: null,
      w: 0,
      ends: 0n,
      inPipe: false,
      storePending: false,
    };
  });

  const threads = [];
  for (let r = 0; r < cfg.nrend; r++) {
    threads.push({
      id: r,
      label: `R${r}`,
      role: 'renderer',
      nextJ: findNextOwnedJ(0, 'renderer', r, cfg),
      storeBuf: [], // FIFO queue: { kind: 'slot'|'seq', slotIdx, batchJ }
      state: 'idle',
    });
  }

  const startUA = (faultMode === 'bug_5d1decfb' || ua0NearWrap)
    ? TWO_64 - BigInt(pipeBytes * 2) // 2 pipe-widths below 2^64 so wrap happens quickly!
    : 0n;

  return {
    cfg,
    faultMode,
    readerPeriod,
    tick: 0,
    slots,
    threads,
    uJ: 0,
    uA: startUA,
    startUA,
    uREL: 0,
    released: 0,
    pipeQueue: [], // { j, slotIdx, len, endA, snapshotRamJ }
    pipeUsed: 0,
    readerBytes: 0n,
    wrappedCount: 0,
    corruption: null,
    history: [],
    lastEvent: '初始化完成：等待渲染线程写入槽位与 Store Buffer。',
  };
}

function findNextOwnedJ(fromJ, role, id, cfg) {
  let j = fromJ;
  while (j < fromJ + cfg.g * 2) {
    const ow = batchOwner(j, cfg);
    if (ow.role === role && ow.id === id) return j;
    j++;
  }
  return fromJ;
}

export function stepRingSim(sim) {
  if (sim.corruption) return sim;
  sim.tick += 1;
  const { cfg, slots, threads } = sim;
  const R = cfg.r;
  const events = [];

  // 1. Reader drains 1 batch every `readerPeriod` ticks (finite reader speed so pipe buffers build up;
  //    even with a slow reader, safe mode must guarantee zero slot overwrite!)
  if (sim.pipeQueue.length > 0 && sim.tick % (sim.readerPeriod || 7) === 0) {
    const popped = sim.pipeQueue.shift();
    sim.pipeUsed -= popped.len;
    sim.readerBytes += BigInt(popped.len);
    const slot = slots[popped.slotIdx];
    // Verify at kernel read-time: vmsplice references the slot's LIVE pages!
    if (slot.ramBatchJ !== popped.j) {
      sim.corruption = {
        tick: sim.tick,
        batchJ: popped.j,
        slotIdx: popped.slotIdx,
        actualRamJ: slot.ramBatchJ,
        reason:
          sim.faultMode === 'bug_5d1decfb'
            ? `64-bit 回绕误判 (5d1decfb): ends+C <= A 在 A 跨过 2^64 时误放行槽位 #${popped.slotIdx}，管道里尚未读出的 batch ${popped.j} 页被 batch ${slot.ramBatchJ} 覆盖！`
            : `Store Buffer 乱序事故: slot #${popped.slotIdx} 的数据写仍在 FIFO 缓冲区未落地，Publisher 就已看到 seq 并 vmsplice 进管道 (读出 batch ${slot.ramBatchJ} 而非 ${popped.j})！`,
      };
      sim.lastEvent = sim.corruption.reason;
      return sim;
    }
    slot.inPipe = sim.pipeQueue.some((x) => x.slotIdx === popped.slotIdx);
    events.push(`Reader 读走 batch ${popped.j} (${popped.len} B)`);
  }

  // 2. Renderers execute: issue stores OR drain TSO store buffer
  for (const th of threads) {
    if (th.storeBuf.length > 0) {
      let entry = null;
      if (sim.faultMode === 'bug_weak_tso') {
        // Non-TSO reordering: `seq` bypasses pending `slot` writes and drains immediately!
        const seqIdx = th.storeBuf.findIndex((e) => e.kind === 'seq');
        if (seqIdx >= 0) {
          entry = th.storeBuf.splice(seqIdx, 1)[0];
        } else {
          const head = th.storeBuf[0];
          if ((head.stall || 0) > 0) {
            head.stall -= 1;
            th.state = 'drain';
            continue;
          }
          entry = th.storeBuf.shift();
        }
      } else {
        // Strict x86-TSO FIFO: oldest entry drains first; `seq` cannot pass `slot`!
        entry = th.storeBuf.shift();
      }
      const slot = slots[entry.slotIdx];
      if (entry.kind === 'slot') {
        slot.ramBatchJ = entry.batchJ;
        slot.prevp = entry.batchJ + 1;
        slot.w = digitsCount(entry.batchJ + 1) + cfg.s;
        slot.ramClean = true;
        slot.storePending = th.storeBuf.some((e) => e.slotIdx === entry.slotIdx);
        events.push(`${th.label} TSO Drain slot#${entry.slotIdx} data (j=${entry.batchJ})`);
      } else {
        slot.seq = entry.batchJ + 1;
        slot.storePending = th.storeBuf.some((e) => e.slotIdx === entry.slotIdx);
        events.push(`${th.label} TSO Drain seq=${slot.seq} -> slot#${entry.slotIdx}`);
      }
      th.state = 'drain';
      continue;
    }

    const j = th.nextJ;
    const sIdx = j % R;
    if (j >= R && sim.released < j - R + 1) {
      th.state = 'pause';
      continue;
    }
    const slot = slots[sIdx];
    slot.storePending = true;
    th.storeBuf.push({ kind: 'slot', slotIdx: sIdx, batchJ: j, stall: sim.faultMode === 'bug_weak_tso' ? 8 : 0 });
    th.storeBuf.push({ kind: 'seq', slotIdx: sIdx, batchJ: j, stall: 0 });
    th.nextJ = findNextOwnedJ(j + 1, 'renderer', th.id, cfg);
    th.state = 'render';
    events.push(`${th.label} 渲染 j=${j} -> TSO Buffer`);
  }

  // 3. Publisher gathers up to IOV ready batches and vmsplices into kernel pipe
  let gathered = 0;
  let pubBlocked = false;
  while (gathered < cfg.iov) {
    const jj = sim.uJ;
    const ow = batchOwner(jj, cfg);
    const sIdx = jj % R;
    const slot = slots[sIdx];
    const batchLen = cfg.minb + 200; // representative batch byte size
    if (sim.pipeUsed + batchLen > cfg.capBytes) {
      pubBlocked = true;
      break;
    }

    if (ow.role === 'publisher') {
      if (gathered > 0) break; // np.S: publisher renders own batch only at start of group
      if (jj >= R && sim.released < jj - R + 1) {
        pubBlocked = true;
        break;
      }
      slot.ramBatchJ = jj;
      slot.seq = jj + 1;
      slot.prevp = jj + 1;
      slot.w = digitsCount(jj + 1) + cfg.s;
    } else {
      if (slot.seq !== jj + 1) {
        if (gathered === 0) pubBlocked = true;
        break;
      }
    }

    const prevA = sim.uA;
    sim.uA = (sim.uA + BigInt(batchLen)) % TWO_64;
    if (sim.uA < prevA) sim.wrappedCount += 1;
    slot.ends = sim.uA;
    slot.inPipe = true;
    sim.pipeQueue.push({ j: jj, slotIdx: sIdx, len: batchLen, endA: sim.uA });
    sim.pipeUsed += batchLen;
    sim.uJ += 1;
    gathered += 1;
    events.push(`PUB vmsplice j=${jj} (slot#${sIdx})`);
  }

  // 4. Advance released cursor using np.S .Lp_rel_loop
  if (gathered > 0) {
    let rel = sim.uREL;
    const C = BigInt(cfg.capBytes);
    while (rel < sim.uJ) {
      const endVal = slots[rel % R].ends;
      let canRelease;
      if (sim.faultMode === 'bug_5d1decfb') {
        // The withdrawn candidate 5d1decfb used 64-bit wrapping (uint64_t)(ends + C) <= A!
        // When ends >= 2^64 - C and A hasn't wrapped yet, (ends + C) mod 2^64 becomes tiny <= A,
        // falsely releasing slots that are STILL live inside the kernel pipe!
        canRelease = ((endVal + C) % TWO_64) <= sim.uA;
      } else {
        // Fixed np-f5526fd2: wrapping subtraction (A - ends) mod 2^64 >= C
        const diff = (sim.uA - endVal + TWO_64) % TWO_64;
        canRelease = diff >= C;
      }
      if (!canRelease) break;
      rel += 1;
    }
    if (rel > sim.uREL) {
      events.push(`released ${sim.uREL} -> ${rel}`);
    }
    sim.uREL = rel;
    sim.released = rel;
  } else if (pubBlocked && events.length === 0) {
    events.push('PUB EAGAIN / wait PAUSE');
  }

  sim.lastEvent = events.slice(0, 3).join(' · ') || 'idle';
  return sim;
}

// ---------------------------------------------------------------------------
// Authentic Repo Datasets (compare-npf5.summary & Blog 9950X/5950X plots)
// ---------------------------------------------------------------------------
export const AX102_COMPARE = [
  { k: 2, reader: 'splice30', ours: 70.5, min: 70.0, max: 70.9, david: 48.3, dMin: 46.0, dMax: 49.5, pass: true },
  { k: 3, reader: 'splice30', ours: 97.5, min: 94.1, max: 97.7, david: 66.1, dMin: 65.2, dMax: 68.5, pass: true },
  { k: 4, reader: 'splice30', ours: 86.0, min: 85.4, max: 86.3, david: 68.9, dMin: 66.3, dMax: 70.9, pass: true },
  { k: 6, reader: 'splice30', ours: 132.4, min: 131.4, max: 133.2, david: 89.0, dMin: 85.9, dMax: 89.4, pass: true },
  { k: 7, reader: 'splice30', ours: 155.2, min: 154.3, max: 158.8, david: 98.1, dMin: 96.4, dMax: 101.6, pass: true },
  { k: 8, reader: 'splice30', ours: 115.7, min: 114.9, max: 116.5, david: 101.0, dMin: 97.0, dMax: 101.3, pass: true },
  { k: 10, reader: 'splice30', ours: 147.5, min: 145.8, max: 148.7, david: 118.3, dMin: 106.0, dMax: 125.1, pass: true },
  { k: 12, reader: 'splice30', ours: 181.3, min: 176.9, max: 182.3, david: 156.8, dMin: 149.5, dMax: 159.1, pass: true },

  { k: 2, reader: 'pv16', ours: 69.3, min: 61.8, max: 70.2, david: 47.6, dMin: 46.9, dMax: 47.7, pass: true },
  { k: 3, reader: 'pv16', ours: 71.1, min: 70.0, max: 72.0, david: 64.6, dMin: 64.3, dMax: 65.3, pass: true },
  { k: 4, reader: 'pv16', ours: 86.6, min: 86.3, max: 87.1, david: 63.5, dMin: 60.7, dMax: 65.8, pass: true },
  { k: 6, reader: 'pv16', ours: 103.4, min: 103.2, max: 103.7, david: 84.5, dMin: 81.4, dMax: 89.2, pass: true },
  { k: 7, reader: 'pv16', ours: 103.7, min: 102.9, max: 104.8, david: 98.0, dMin: 91.2, dMax: 100.2, pass: true },
  { k: 8, reader: 'pv16', ours: 102.1, min: 101.3, max: 103.2, david: 96.2, dMin: 88.3, dMax: 97.5, pass: true },
  { k: 10, reader: 'pv16', ours: 101.3, min: 100.6, max: 102.9, david: 84.2, dMin: 73.0, dMax: 86.5, pass: true },
  { k: 12, reader: 'pv16', ours: 100.3, min: 99.8, max: 100.8, david: 72.8, dMin: 41.0, dMax: 77.2, pass: true },

  { k: 2, reader: 'pv30', ours: 72.6, min: 70.6, max: 72.9, david: 48.8, dMin: 47.8, dMax: 49.1, pass: true },
  { k: 3, reader: 'pv30', ours: 79.3, min: 78.9, max: 79.5, david: 67.5, dMin: 60.6, dMax: 68.3, pass: true },
  { k: 4, reader: 'pv30', ours: 86.5, min: 85.8, max: 86.9, david: 68.8, dMin: 67.5, dMax: 70.2, pass: true },
  { k: 6, reader: 'pv30', ours: 97.5, min: 97.4, max: 97.7, david: 81.3, dMin: 80.3, dMax: 83.2, pass: true },
  { k: 7, reader: 'pv30', ours: 97.5, min: 97.3, max: 98.3, david: 81.0, dMin: 78.7, dMax: 81.6, pass: true },
  { k: 8, reader: 'pv30', ours: 96.9, min: 96.6, max: 97.4, david: 76.7, dMin: 71.1, dMax: 78.7, pass: true },
  { k: 10, reader: 'pv30', ours: 98.0, min: 96.8, max: 98.5, david: 71.0, dMin: 69.0, dMax: 72.5, pass: true },
  { k: 12, reader: 'pv30', ours: 97.3, min: 96.6, max: 97.5, david: 85.0, dMin: 80.5, dMax: 88.7, pass: true },

  { k: 2, reader: 'splice16', ours: 65.8, min: 64.6, max: 66.1, david: 47.2, dMin: 43.2, dMax: 47.6, pass: true },
  { k: 3, reader: 'splice16', ours: 88.1, min: 86.7, max: 88.5, david: 63.9, dMin: 62.8, dMax: 64.9, pass: true },
  { k: 4, reader: 'splice16', ours: 86.0, min: 85.4, max: 86.5, david: 65.5, dMin: 64.0, dMax: 66.8, pass: true },
  { k: 6, reader: 'splice16', ours: 132.0, min: 131.6, max: 133.5, david: 80.8, dMin: 80.1, dMax: 86.0, pass: true },
  { k: 7, reader: 'splice16', ours: 157.7, min: 157.1, max: 158.3, david: 93.5, dMin: 90.3, dMax: 94.3, pass: true },
  { k: 8, reader: 'splice16', ours: 116.1, min: 115.1, max: 117.4, david: 92.4, dMin: 81.5, dMax: 93.2, pass: true },
  { k: 10, reader: 'splice16', ours: 149.8, min: 149.1, max: 150.7, david: 115.1, dMin: 101.4, dMax: 121.0, pass: true },
  { k: 12, reader: 'splice16', ours: 180.7, min: 177.6, max: 181.0, david: 174.0, dMin: 140.2, dMax: 181.4, pass: false },
];

export const RYZEN_SERIES = {
  '9950x_splice': {
    title: 'Ryzen 9 9950X (Zen 5, Linux 7.0) · splice',
    peakOurs: 336,
    minOurs: 333.9,
    peakDavid: 324,
    maxDavid: 327.0,
    note: 'Core 8 跨出第一颗 CCD 后 David 出现剧烈波动 (下探 ~158 GB/s)，buzzsaw 全程稳定 326–336 GB/s。',
    points: [
      { k: 1, ours: 112, david: 110 }, { k: 2, ours: 232, david: 188 }, { k: 3, ours: 301, david: 241 },
      { k: 4, ours: 319, david: 281 }, { k: 5, ours: 328, david: 311 }, { k: 6, ours: 328, david: 324 },
      { k: 7, ours: 328, david: 320 }, { k: 8, ours: 328, david: 279 }, { k: 9, ours: 336, david: 266 },
      { k: 10, ours: 335, david: 270 }, { k: 11, ours: 326, david: 271 }, { k: 12, ours: 330, david: 271 },
      { k: 13, ours: 331, david: 261 }, { k: 14, ours: 330, david: 270 }, { k: 15, ours: 329, david: 267 },
    ],
  },
  '9950x_pvb2m': {
    title: 'Ryzen 9 9950X (Zen 5, Linux 7.0) · pv -B 2M',
    peakOurs: 338,
    minOurs: null,
    peakDavid: 323,
    maxDavid: null,
    note: '使用 David 自选最优指令 pv -B 2M：buzzsaw 在 9 核/15 核均冲上 338 GB/s 峰值；13 核 David 掉到 196 GB/s。',
    points: [
      { k: 1, ours: 118, david: 114 }, { k: 2, ours: 233, david: 193 }, { k: 3, ours: 303, david: 248 },
      { k: 4, ours: 318, david: 287 }, { k: 5, ours: 326, david: 316 }, { k: 6, ours: 326, david: 323 },
      { k: 7, ours: 326, david: 322 }, { k: 8, ours: 287, david: 269 }, { k: 9, ours: 338, david: 241 },
      { k: 10, ours: 337, david: 279 }, { k: 11, ours: 325, david: 285 }, { k: 12, ours: 327, david: 284 },
      { k: 13, ours: 275, david: 196 }, { k: 14, ours: 328, david: 281 }, { k: 15, ours: 338, david: 258 },
    ],
  },
  '5950x_pvb2m': {
    title: 'Ryzen 9 5950X (Zen 3 原赛平台) · pv -B 2M',
    peakOurs: 287,
    minOurs: null,
    peakDavid: 241,
    maxDavid: null,
    note: '原 Code Golf 裁判同款 5950X：buzzsaw 9 核跑出 287 GB/s，全面碾压人类 241 GB/s 纪录 (+19.1%)。',
    points: [
      { k: 1, ours: 74, david: 72 }, { k: 2, ours: 146, david: 123 }, { k: 3, ours: 207, david: 157 },
      { k: 4, ours: 252, david: 185 }, { k: 5, ours: 278, david: 206 }, { k: 6, ours: 262, david: 222 },
      { k: 7, ours: 278, david: 231 }, { k: 8, ours: 278, david: 235 }, { k: 9, ours: 287, david: 238 },
      { k: 10, ours: 255, david: 241 }, { k: 11, ours: 244, david: 240 }, { k: 12, ours: 249, david: 234 },
      { k: 13, ours: 248, david: 229 }, { k: 14, ours: 246, david: 222 }, { k: 15, ours: 241, david: 214 },
    ],
  },
};

export const LEAN_PROOF_LAYERS = [
  {
    id: 'spec',
    title: 'Lane A · Spec 数学等价',
    file: 'FizzBuzz/Spec.lean',
    status: 'PROVED',
    summary: '定义 specPrefix n 与 IsStreamPrefix，证明 head + 15 行模版盖章与 ASCII 进位等价。',
    details: [
      '覆盖范围: n ∈ [0, 10^19 - 1]，含 head (1..B-1) 与尾部截断半批',
      'rho(p) = 10*(p mod 3) mod 15 ∈ {0, 10, 5}，由 3 | R 保证槽位模 15 布局永不变',
      '1-store 优化条件 p/10^sz == prevp/10^sz 与 2-store 全覆盖数学等价',
    ],
  },
  {
    id: 'protocol',
    title: 'Lane B · 协议与回绕',
    file: 'FizzBuzz/NpCompose/*',
    status: 'PROVED',
    summary: '抽象 N-thread 环形协议接 LinuxPipe，证明每条可到达轨迹上 64 位回绕释放安全。',
    details: [
      'L = 10^19 - 1 总输出约 1.32×10^20 B ≈ 7.16×2^64，必须用模 2^64 减法 (A - ends) >= C',
      '证明期间揪出候选版 5d1decfb 隐藏 Bug (ends + C <= A 在跨 2^64 时误释放仍在管道的页!)',
      '对所有 k ≤ 64、全部 NP_* 合法环境覆写与内核实际授予的 C 统一实例化',
    ],
  },
  {
    id: 'machine',
    title: 'Lane E · TSO 与 Linux',
    file: 'NpMachine/{Memory,Linux}.lean',
    status: 'TRUSTED',
    summary: '可信底座 (~1000 行 Lean)：FIFO Store Buffer、64B 原子性与 9 个系统调用。',
    details: [
      '9 个系统调用: getaffinity, setaffinity, fcntl, mmap, madvise, clone, vmsplice, exit, exit_group',
      '严格区分 vmsplice 的 pipe_lock 与普通 store：PAUSE/SYSCALL 不刷 Store Buffer，靠 TSO 保序',
      'Loader 处理 Linux 5.18+ kernelArgv 空参重写与 128 KiB argv/envp 栈布局',
    ],
  },
  {
    id: 'elf',
    title: 'Lane C · 851 指令 ELF',
    file: 'FizzBuzz/NpElf + check.sh',
    status: '851/851',
    summary: 'np-f5526fd2 逐字节解码进 Kraken ISA 并交 GNU as 2.46 零误差原址重装。',
    details: [
      'objdump 交叉核验: 851 行全部对齐、153 条跳转目标与条件码 0 差异 (含 2448+4743 负例)',
      '字节一致往返: 825 条 Kraken AT&T + 26 条扩展指令经 GNU as 2.46 重装 851/851 全等',
      '仅依赖标准三大公理: [propext, Classical.choice, Quot.sound]，零 sorry / native_decide',
    ],
  },
];

export const NPS_SNIPPETS = [
  {
    id: 'tso_wait',
    title: '.Lrd_wait & .Lrd_done · x86-TSO 无锁发布',
    lines: 'np.S L510–519, L649–653',
    code: `/* 等待 released >= j - R + 1 */
    movq 96(%rsp), %rcx
    subq pR(%rip), %rcx     /* j - R */
    jb .Lrd_free            /* j < R 放行 */
    incq %rcx
.Lrd_wait:
    cmpq %rcx, released(%rip)
    jae .Lrd_free
    pause
    jmp .Lrd_wait
/* 先写数据后写 seq，TSO FIFO 无需 fence */
    movq %rax, 32(%rbp)     /* prevp */
    movq %rax, 0(%rbp)      /* seq = p */`,
    explain: '因为 x86-TSO 保证同核 store buffer 按 FIFO 排出到全局内存，Publisher 一旦读到 seq == j+1，槽内全部前序字节必定已可见。',
  },
  {
    id: 'wrap64',
    title: '.Lp_rel_loop · 挽救 5d1decfb 的 64 位回绕减法',
    lines: 'np.S L997–1019 (修复 5d1decfb)',
    code: `/* while rel < j && A - ends >= C */
.Lp_rel_loop:
    cmpq %r12, %rbx
    jae .Lp_rel_store
    movq %rbx, %rax
    xorl %edx, %edx
    movq pR(%rip), %rcx
    divq %rcx
    leaq ends(%rip), %rcx
    movq (%rcx,%rdx,8), %rcx /* ends */
    movq uA(%rip), %rax
    subq %rcx, %rax          /* mod 2^64 */
    cmpq pC(%rip), %rax
    jb .Lp_rel_store
    incq %rbx
    jmp .Lp_rel_loop`,
    explain: '当输出接近 L=10^19-1 行 (~1.32×10^20 B) 时，64 位字节偏移 A 会回绕 7 次！旧版写 ends+C <= A 会在跨界时误放行仍在管道里的页；subq 无符号模减完美抗回绕。',
  },
  {
    id: 'stamp',
    title: 'stamp_batch · 1-store vs 2-store 模版盖章',
    lines: 'np.S L783–820',
    code: `/* sz = max {8, 4, 2, 1} <= m */
    movq F+112(%rsp), %rax   /* p */
    movq (%rsi,%r14,8), %rcx /* 10^sz */
    xorl %edx, %edx
    divq %rcx
    movq %rax, %r15          /* p/10^sz */
    movq F+128(%rsp), %rax
    movq 32(%rax), %rax      /* prevp */
    xorl %edx, %edx
    divq %rcx
    cmpq %rax, %r15
    je .Lsb_one              /* 只写 1 趟 */
    xorl %edi, %edi
    call stamp_pass          /* Pass 1 */
.Lsb_one:
    movq F+136(%rsp), %rdi
    subq %r14, %rdi
    call stamp_pass          /* Pass 2 */`,
    explain: '只要同一槽位上次的模板宽度 w 与相位 rho 相同，就不用重画 Fizz/Buzz/换行，甚至多数时候连高位前缀也不变，每 15 行只需 8 条定长 mov 指令改写数字低位！',
  },
  {
    id: 'admit',
    title: 'admit · 非阻塞 vmsplice 与局部推进',
    lines: 'np.S L1025–1068',
    code: `.Lad_call:
    movl $278, %eax         /* vmsplice */
    movl $1, %edi           /* stdout */
    movl $2, %r10d          /* NONBLOCK */
    syscall
    testq %rax, %rax
    jg .Lad_adv             /* 推进 iov */
    cmpq $-11, %rax         /* -EAGAIN */
    je .Lad_back            /* pause 退避 */
    cmpq $-4, %rax          /* -EINTR */
    je .Lad_call
    movl $1, %edi
    jmp exit_group`,
    explain: '用 SPLICE_F_NONBLOCK 避免 Publisher 在内核 pipe_lock 上死等阻塞；若管道满 (-EAGAIN) 或只吃了一部分 (short admission)，按 NP_BURST 自旋 pause 退避再重入。',
  },
];
