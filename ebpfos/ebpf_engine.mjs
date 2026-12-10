// Pure-JS Systems & Formal Verification Engine for:
// "eBPFOS: Turning All of Linux into Dynamically Composable eBPF Components"
// Grounded directly in github.com/eunomia-bpf/ebpfos (Linux 7.1.8, Lean 4 PaperClaims, verifier/results.csv, formal/Instances/Examples)

export const KERNEL_RUNGS = [
  {
    id: '01-minimal',
    label: '01 · minimal',
    defs: 22217,
    runningEbpf: 22216,
    nativeException: 1,
    verified: 15540,
    trusted: 6676,
    liveReplaceable: 20117,
    verifiedPct: 69.9,
    livePct: 90.5,
    note: '核心调度、页表、基础系统调用与最小 initramfs 闭环',
  },
  {
    id: '02-network',
    label: '02 · network',
    defs: 26867,
    runningEbpf: 26866,
    nativeException: 1,
    verified: 18794,
    trusted: 8072,
    liveReplaceable: 24327,
    verifiedPct: 70.0,
    livePct: 90.5,
    note: '加入完整 TCP/IPv4/Socket/Netfilter/virtio-net 协议栈',
  },
  {
    id: '03-filesystems',
    label: '03 · filesystems',
    defs: 30738,
    runningEbpf: 30737,
    nativeException: 1,
    verified: 20539,
    trusted: 10198,
    liveReplaceable: 28132,
    verifiedPct: 66.8,
    livePct: 91.5,
    note: '加入 VFS、ext4、pipefs、块设备与文件系统读写路径',
  },
  {
    id: '04-isolation',
    label: '04 · isolation',
    defs: 31692,
    runningEbpf: 31691,
    nativeException: 1,
    verified: 20980,
    trusted: 10711,
    liveReplaceable: 29094,
    verifiedPct: 66.2,
    livePct: 91.8,
    note: '全集：加入 cgroups v2、namespaces、seccomp 与隔离规则',
  },
];

export const SAMPLE_KERNEL_UNITS = [
  {
    id: 'getpgid',
    fn: '__x64_sys_getpgid',
    subsystem: 'kernel/sys.c',
    btfHash: '0x7a4f9c21',
    opsTable: 'syscall_table[121]',
    sourcePreview: `long __x64_sys_getpgid(const struct pt_regs *frame) {\n  return 63001; // scoped to cgroup\n}`,
    writesOwnedScalar: false,
    writesTypedPtr: false,
    hasInlineAsm: false,
    koperationCount: 0,
    hasUnboundedLoop: false,
    hasPrivateInlines: 1,
    bpfBackendEmittable: true,
    basePassesStockVerifier: true,
    needsOptionA: false,
    needsOptionE: false,
    needsOptionF: false,
    liveReplaceable: true,
    note: 'examples/hello: cgroup 内返回 63001，外部保持 0，回滚恢复 0',
  },
  {
    id: 'inet_accept',
    fn: 'inet_accept (fastpath)',
    subsystem: 'net/ipv4/af_inet.c',
    btfHash: '0x3b8e1104',
    opsTable: 'proto_ops->accept / sk->sk_data_ready',
    sourcePreview: `if (READ_ONCE(sk2->sk_data_ready) == sock_def_readable) {\n  WRITE_ONCE(sk2->sk_data_ready, rc_ready);\n  if (sk2->sk_state != TCP_ESTABLISHED) rc_ready(sk2);\n  else if (!rc_receive(sk2, c)) rc_detach(sk2);\n}`,
    writesOwnedScalar: true,
    writesTypedPtr: true,
    hasInlineAsm: false,
    koperationCount: 2,
    hasUnboundedLoop: false,
    hasPrivateInlines: 3,
    bpfBackendEmittable: true,
    basePassesStockVerifier: false,
    needsOptionA: true,
    needsOptionE: false,
    needsOptionF: true,
    liveReplaceable: true,
    note: 'Apache HTTP 13.45× / Unbound 11.6× 核心入口；需 Option F 所属对象标量访问 + Option A 故障处理加载通过 Verified',
  },
  {
    id: 'ttwu_wakelist',
    fn: 'ttwu_queue_wakelist',
    subsystem: 'kernel/sched/core.c',
    btfHash: '0x91d2a80e',
    opsTable: 'sched_wake_entry (direct call)',
    sourcePreview: `static bool ttwu_queue_wakelist(struct task_struct *p, int cpu, int wake_flags) {\n  /* Select direct activation & on_cpu wait path for PostgreSQL cgroup */\n  return false;\n}`,
    writesOwnedScalar: false,
    writesTypedPtr: false,
    hasInlineAsm: false,
    koperationCount: 0,
    hasUnboundedLoop: false,
    hasPrivateInlines: 0,
    bpfBackendEmittable: true,
    basePassesStockVerifier: true,
    needsOptionA: false,
    needsOptionE: false,
    needsOptionF: false,
    liveReplaceable: true,
    note: 'PostgreSQL pgbench 34,113.83 → 40,502.67 TPS (+18.7%)，仅对 postgres cgroup 返回 false',
  },
  {
    id: 'ext4_write',
    fn: 'ext4_buffered_write_iter',
    subsystem: 'fs/ext4/file.c',
    btfHash: '0xc4129b77',
    opsTable: 'ext4_file_operations->write_iter',
    sourcePreview: `ssize_t ext4_buffered_write_iter(struct kiocb *iocb, struct iov_iter *from) {\n  // loop over folio pages with folio_lock + BTF page state writes\n  while (iov_iter_count(from) > 0) { ... }\n}`,
    writesOwnedScalar: true,
    writesTypedPtr: true,
    hasInlineAsm: true,
    koperationCount: 4,
    hasUnboundedLoop: true,
    hasPrivateInlines: 6,
    bpfBackendEmittable: true,
    basePassesStockVerifier: false,
    needsOptionA: true,
    needsOptionE: true,
    needsOptionF: true,
    liveReplaceable: true,
    note: '完整上游 ext4 692 组件之一：需 Option E 源码循环进展契约才可升至 Verified，否则归入 Trusted eBPF',
  },
  {
    id: 'arch_entry',
    fn: 'entry_SYSCALL_64 / rep_movsb_kops',
    subsystem: 'arch/x86/entry/entry_64.S',
    btfHash: '0x00000001',
    opsTable: 'hardware IDT / MSR_LSTAR (unpatchable)',
    sourcePreview: `/* Single native exception in AOT image + KOperations */\nswapgs; movq %rsp, PER_CPU_VAR(cpu_tss_rw + TSS_sp2);`,
    writesOwnedScalar: false,
    writesTypedPtr: false,
    hasInlineAsm: true,
    koperationCount: 1,
    hasUnboundedLoop: false,
    hasPrivateInlines: 0,
    bpfBackendEmittable: false,
    basePassesStockVerifier: false,
    needsOptionA: false,
    needsOptionE: false,
    needsOptionF: false,
    liveReplaceable: false,
    note: '全镜像仅存 1 个原生例外体（硬件汇编入口 / 无法由 BPF backend 发射），其余 31,691 个函数全跑为 eBPF',
  },
];

/**
 * Evaluate the admission tier ("verified" | "trusted" | "native") and pipeline stages
 * for a kernel unit under the active compiler/verifier options.
 */
export function evaluateCompilationUnit(unit, opts = {}) {
  const {
    optionA = true, // stock fault-handled BTF load fallback
    optionE = true, // source loop progress contract (instead of budget guards)
    optionF = true, // owned-scalar type-level write authority
    enableKOpProof = true, // KOperation semantics proof sequence
  } = opts;

  if (!unit.bpfBackendEmittable) {
    return {
      tier: 'native',
      tierLabel: 'Native (Staged Exception)',
      liveReplaceable: false,
      reasons: ['LLVM BPF backend / JIT cannot emit privileged hardware entry; counted as the 1 native body.'],
      stages: [
        { name: 'Clang LTO IR', ok: true, detail: `${unit.subsystem} -> IR` },
        { name: 'BPF Backend Emit', ok: false, detail: 'Privileged entry / swapgs unemittable' },
        { name: 'In-Kernel Verifier', ok: false, detail: 'Skipped (Native machine body)' },
        { name: 'Entry Link', ok: false, detail: 'Hardware anchor (non-replaceable)' },
      ],
    };
  }

  const blockers = [];
  if (unit.needsOptionA && !optionA) blockers.push('Missing Option A (BTF fault-handled load)');
  if (unit.needsOptionE && !optionE) blockers.push('Unbounded loop without Option E progress contract');
  if (unit.needsOptionF && !optionF) blockers.push('Owned-scalar store rejected without Option F hybrid access');
  if (unit.hasInlineAsm && unit.koperationCount > 0 && !enableKOpProof) {
    blockers.push('Inline assembly KOperation lacks semantic proof sequence');
  }

  const verified = blockers.length === 0;
  return {
    tier: verified ? 'verified' : 'trusted',
    tierLabel: verified ? 'Verified eBPF' : 'Trusted eBPF',
    liveReplaceable: unit.liveReplaceable,
    reasons: verified
      ? [
          `Passed stock verifier + enabled generic rules (${[
            optionA && unit.needsOptionA ? 'Opt-A' : null,
            optionE && unit.needsOptionE ? 'Opt-E' : null,
            optionF && unit.needsOptionF ? 'Opt-F' : null,
            unit.koperationCount > 0 ? `${unit.koperationCount} KOp proofs` : null,
          ]
            .filter(Boolean)
            .join(', ') || 'stock rules'}).`,
        ]
      : blockers,
    stages: [
      { name: 'Clang LTO IR', ok: true, detail: `${unit.hasPrivateInlines} private inlines absorbed` },
      {
        name: 'MC Lift & BTF',
        ok: true,
        detail: `BTF ${unit.btfHash} · ${unit.koperationCount} KOp`,
      },
      {
        name: 'In-Kernel Verifier',
        ok: verified,
        detail: verified ? 'Admitted (Memory + Termination + Types)' : `Rejected -> Trusted tier (${blockers[0]})`,
      },
      {
        name: 'JIT & Entry Link',
        ok: true,
        detail: unit.liveReplaceable ? `Linked via ${unit.opsTable}` : 'AOT boot only',
      },
    ],
  };
}

// ============================================================================
// Module 2: Per-Scope Late Binding & Co-Running Views (cf. late_rules.c)
// ============================================================================

export const WORKLOAD_PROFILES = {
  apache: {
    id: 'apache',
    label: 'Apache 2.4 (cgroup:/web/apache)',
    variants: {
      native: { label: 'Native v7.1.8', metric: 18538.73, unit: 'req/s', p99Ms: 7.75, tier: 'native', deltaPct: 0 },
      fastpath_verified: { label: 'Verified HTTP Fastpath', metric: 249368.77, unit: 'req/s', p99Ms: 0.163, tier: 'verified', deltaPct: +1245.1 },
      ext4_upstream: { label: 'Upstream ext4 (692 comp)', metric: 18779.7, unit: 'req/s', p99Ms: 7.51, tier: 'trusted', deltaPct: +1.3 },
    },
  },
  nginx: {
    id: 'nginx',
    label: 'Nginx Neighbour (cgroup:/web/nginx)',
    variants: {
      native: { label: 'Native v7.1.8', metric: 7274.26, unit: 'req/s', p99Ms: 4.10, tier: 'native', deltaPct: 0 },
      verified_view: { label: 'Verified View (Case 5)', metric: 5084.03, unit: 'req/s', p99Ms: 5.80, tier: 'verified', deltaPct: -30.1 },
      per_req_spec: { label: 'Per-Request Byte Check', metric: 28850.0, unit: 'req/s', p99Ms: 0.92, tier: 'verified', deltaPct: +296.6 },
    },
  },
  postgres: {
    id: 'postgres',
    label: 'PostgreSQL 16.4 (cgroup:/db/pg)',
    variants: {
      native: { label: 'Native v7.1.8', metric: 34113.83, unit: 'TPS', p99Ms: 0.469, tier: 'native', deltaPct: 0 },
      wakeup_verified: { label: 'ttwu_queue_wakelist=false', metric: 40502.67, unit: 'TPS', p99Ms: 0.395, tier: 'verified', deltaPct: +18.7 },
      ext4_upstream: { label: 'Upstream ext4 (692 comp)', metric: 32135.2, unit: 'TPS', p99Ms: 0.502, tier: 'trusted', deltaPct: -5.8 },
    },
  },
  redis: {
    id: 'redis',
    label: 'Redis GET/SET (cgroup:/cache/redis)',
    variants: {
      native: { label: 'Native v7.1.8', metric: 100.0, unit: 'k ops/s', p99Ms: 2.75, tier: 'native', deltaPct: 0 },
      fastpath_compat: { label: 'Specialized GET Fastpath', metric: 250.0, unit: 'k ops/s', p99Ms: 0.71, tier: 'trusted', deltaPct: +150.0 },
      ext4_upstream: { label: 'Upstream ext4 (692 comp)', metric: 96.3, unit: 'k ops/s', p99Ms: 2.91, tier: 'trusted', deltaPct: -3.7 },
    },
  },
  agent_build: {
    id: 'agent_build',
    label: 'AI Agent Workspace (pid:4092)',
    variants: {
      native: { label: 'Native Map ID Alloc + mmap=4096', metric: 835.7, unit: 's (LLVM)', p99Ms: 4096, tier: 'native', deltaPct: 0 },
      agent_self_bpf: { label: 'Agent Self-Change BPF Map Alloc', metric: 794.8, unit: 's (LLVM)', p99Ms: 0, tier: 'verified', deltaPct: -4.9 },
    },
  },
};

/**
 * Exact simulation of formal/Instances/Examples/late_rules.c
 * Models outer binding resolution, per-cache memoization, workqueue inheritance,
 * epoch updates, quiescent point draining, and shared memory visibility.
 */
export class LateBindingEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.policyEpoch = 1;
    this.policyName = 'sample_rule (cgroup -> fastpath)';
    this.evaluations = 0;
    this.frees = 0;
    this.nextDecisionId = 1;
    this.sharedMemoryValue = 40;
    this.scopes = {
      A: {
        id: 'A',
        label: 'Scope A (cgroup:/apache)',
        sample: 0,
        cacheEpoch: 1,
        slotVersion: null, // null | 'v1' | 'v2'
        decision: null, // { id, epoch, version, refs }
      },
      B: {
        id: 'B',
        label: 'Scope B (cgroup:/postgres)',
        sample: 1,
        cacheEpoch: 1,
        slotVersion: null,
        decision: null,
      },
    };
    this.decisions = new Map(); // id -> { id, epoch, version, refs, origin }
    this.workQueue = []; // { wid, originScope, decisionId, version, inheritedDepth, status, result }
    this.nextWorkId = 1;
    this.log = ['Init: epoch=1, sharedMemory=40, zero cached slots.'];
  }

  _chooseVersion(scopeObj) {
    this.evaluations++;
    if (this.policyEpoch === 1) return scopeObj.sample % 2 === 0 ? 'v1' : 'v2';
    if (this.policyEpoch === 2) return scopeObj.sample % 2 === 0 ? 'v2' : 'v1';
    return 'v1'; // default fallback after rule removal
  }

  _retain(dec) {
    dec.refs++;
  }

  _release(decId) {
    const dec = this.decisions.get(decId);
    if (!dec) return;
    dec.refs--;
    if (dec.refs <= 0) {
      this.frees++;
      this.decisions.delete(decId);
      this.log.push(`GC: decision#${dec.id} (${dec.version}@e${dec.epoch}) refs=0 -> freed (total frees=${this.frees})`);
    }
  }

  invokeOuter(scopeKey) {
    const sc = this.scopes[scopeKey];
    let cacheHit = true;
    if (!sc.slotVersion) {
      cacheHit = false;
      const version = this._chooseVersion(sc);
      const dec = {
        id: this.nextDecisionId++,
        epoch: this.policyEpoch,
        version,
        refs: 1,
        origin: scopeKey,
      };
      this.decisions.set(dec.id, dec);
      sc.decision = dec;
      sc.slotVersion = version;
      sc.cacheEpoch = this.policyEpoch;
    }
    const delta = sc.slotVersion === 'v1' ? 1 : 2;
    const output = this.sharedMemoryValue + delta;
    this.log.push(
      `Call(${scopeKey}): ${cacheHit ? 'CACHE HIT' : 'RULE EVAL #'+this.evaluations} -> ${sc.slotVersion}@e${sc.cacheEpoch}, read(mem=${this.sharedMemoryValue})=${output}`
    );
    return { cacheHit, version: sc.slotVersion, output, evaluations: this.evaluations };
  }

  queueWork(scopeKey) {
    const sc = this.scopes[scopeKey];
    if (!sc.decision) {
      this.invokeOuter(scopeKey);
    }
    this._retain(sc.decision);
    const item = {
      wid: this.nextWorkId++,
      originScope: scopeKey,
      decisionId: sc.decision.id,
      version: sc.decision.version,
      epoch: sc.decision.epoch,
      inheritedDepth: 1,
      status: 'queued',
      result: null,
    };
    this.workQueue.push(item);
    this.log.push(
      `Queue work#${item.wid} from ${scopeKey}: captured ${item.version}@e${item.epoch} (decision#${item.decisionId} refs=${sc.decision.refs})`
    );
    return item;
  }

  advanceEpoch(newName = null) {
    this.policyEpoch++;
    this.policyName = newName || (this.policyEpoch === 2 ? 'updated_rule (swapped)' : `policy_v${this.policyEpoch}`);
    this.log.push(`Policy updated -> epoch=${this.policyEpoch} (${this.policyName}); active caches stay pinned until quiescent!`);
  }

  quiescent(scopeKey) {
    const sc = this.scopes[scopeKey];
    if (sc.cacheEpoch !== this.policyEpoch) {
      const oldId = sc.decision ? sc.decision.id : null;
      sc.slotVersion = null;
      sc.decision = null;
      sc.cacheEpoch = this.policyEpoch;
      this.log.push(`Quiescent(${scopeKey}): cache invalidated to epoch=${this.policyEpoch}${oldId ? `, releasing decision#${oldId}` : ''}`);
      if (oldId) this._release(oldId);
    }
  }

  mutateSharedMemory(newValue) {
    this.sharedMemoryValue = newValue;
    this.log.push(`Shared memory updated: mem=${newValue} (in-place! queued callbacks will read ${newValue}, NOT a stale snapshot)`);
  }

  runWorkItem(wid) {
    const item = this.workQueue.find((w) => w.wid === wid);
    if (!item || item.status === 'done') return null;
    const delta = item.version === 'v1' ? 1 : 2;
    item.result = this.sharedMemoryValue + delta;
    item.status = 'done';
    const decId = item.decisionId;
    this.log.push(
      `Run work#${item.wid}: kept captured ${item.version}@e${item.epoch} (no re-eval!), read current mem=${this.sharedMemoryValue} -> ${item.result}`
    );
    this._release(decId);
    return item;
  }
}

// ============================================================================
// Module 3: Quiescent Epoch, Effect Ledger & Lean 4 Claim 4 Rollback Engine
// ============================================================================

export class EffectLedgerSimulator {
  constructor() {
    this.reset();
  }

  reset() {
    this.epoch = 1;
    this.sharedDataValue = 91; // Current shared state preserved across rollback (Claim 4)
    this.bindings = {
      'cg:/apache:inet_accept': 'v1 (native_accept)',
      'cg:/apache:tcp_close': 'v1 (native_close)',
      'cg:/pg:ttwu_queue': 'v1 (native_wake)',
      'cg:/redis:sk_data_ready': 'v1 (native_rx)',
    };
    this.retainedProviders = new Set([
      'v1 (native_accept)',
      'v1 (native_close)',
      'v1 (native_wake)',
      'v1 (native_rx)',
    ]);
    this.inFlight = [
      { tid: 'T1', scope: 'cg:/apache', key: 'cg:/apache:inet_accept', version: 'v1 (native_accept)', pc: 1, maxPc: 3 },
      { tid: 'T2', scope: 'cg:/pg', key: 'cg:/pg:ttwu_queue', version: 'v1 (native_wake)', pc: 2, maxPc: 3 },
    ];
    this.ledger = []; // applied episodes with inversePatch
    this.retiredVersions = [];
    this.status = 'Steady at Epoch 1. In-flight calls run undisturbed.';
  }

  stepThreads() {
    const finished = [];
    this.inFlight = this.inFlight
      .map((t) => ({ ...t, pc: t.pc + 1 }))
      .filter((t) => {
        if (t.pc > t.maxPc) {
          finished.push(t.tid);
          return false;
        }
        return true;
      });
    // Spawn fresh calls pinned to CURRENT bindings (whole-call version consistency)
    if (this.inFlight.length < 2) {
      this.inFlight.push({
        tid: `T${Math.floor(Math.random() * 89 + 10)}`,
        scope: 'cg:/apache',
        key: 'cg:/apache:inet_accept',
        version: this.bindings['cg:/apache:inet_accept'],
        pc: 0,
        maxPc: 3,
      });
    }
    this._reclaimUnpinned();
    this.status = finished.length
      ? `Quiescent check: ${finished.join(', ')} exited old frames; ref-count updated.`
      : `Stepped in-flight calls; old versions pinned while frames active.`;
    return this.getState();
  }

  _reclaimUnpinned() {
    const pinned = new Set([
      ...Object.values(this.bindings),
      ...this.inFlight.map((t) => t.version),
      // Claim 4 requires retained inverse providers!
      ...this.ledger.flatMap((ep) => ep.inverse.map((e) => e.oldVal)),
    ]);
    for (const v of [...this.retainedProviders]) {
      if (!pinned.has(v)) {
        this.retainedProviders.delete(v);
        this.retiredVersions.push(v);
      }
    }
  }

  /**
   * Apply a scoped patch with Cordis-style inverse effects recorded in the ledger.
   * Rejects overlapping queued-format mismatches if overlapMode='neighbor-only'.
   */
  publishPatch(patchId, edits, options = {}) {
    const { overlapConflict = false, dropRetainedInverse = false } = options;
    if (overlapConflict) {
      this.status = `REFUSED (${patchId}): Neighbor-only queue check rejected — stopped producer v1 format unverified against ${edits[0].newVal} (expected=11, decoded=12)!`;
      return { ok: false, reason: this.status };
    }
    const before = { ...this.bindings };
    const inverse = edits.map((e) => ({ key: e.key, oldVal: before[e.key], restoreAction: `rebind(${e.key}, ${before[e.key]})` }));
    for (const e of edits) {
      this.bindings[e.key] = e.newVal;
      this.retainedProviders.add(e.newVal);
      if (!dropRetainedInverse) {
        this.retainedProviders.add(before[e.key]);
      }
    }
    if (dropRetainedInverse) {
      // Simulate unretained_return_impossible (Capabilities.lean)
      for (const inv of inverse) {
        const stillLive = Object.values(this.bindings).includes(inv.oldVal);
        if (!stillLive) this.retainedProviders.delete(inv.oldVal);
      }
    }
    this.epoch++;
    this.ledger.push({
      patchId,
      epoch: this.epoch,
      edits: edits.map((e) => ({ ...e })),
      inverse,
      status: 'active',
    });
    this.status = `Epoch ${this.epoch}: Committed ${patchId} (${edits.length} bindings). Existing in-flight threads finish on their captured version.`;
    return { ok: true, epoch: this.epoch };
  }

  /**
   * Claim 4 (atomic rollback) & Recovery.recovery_exactness:
   * Rolls back an earlier episode EVEN AFTER independent disjoint foreign patches ran on top!
   */
  rollbackEpisode(patchId) {
    const idx = this.ledger.findIndex((ep) => ep.patchId === patchId && ep.status === 'active');
    if (idx === -1) return { ok: false, reason: 'Episode not active or already rolled back.' };
    const ep = this.ledger[idx];

    // Check DisjointPatches against all subsequent active episodes
    const laterActive = this.ledger.slice(idx + 1).filter((l) => l.status === 'active');
    const ownKeys = new Set(ep.edits.map((e) => e.key));
    const collisions = [];
    for (const later of laterActive) {
      for (const le of later.edits) {
        if (ownKeys.has(le.key)) collisions.push(`${later.patchId} touched ${le.key}`);
      }
    }
    if (collisions.length > 0) {
      this.status = `ROLLBACK BLOCKED (Entangled): ${collisions.join('; ')} violates DisjointPatches!`;
      return { ok: false, reason: this.status };
    }

    // Check Capability retention premise (Capabilities.unretained_return_impossible)
    const missingProviders = ep.inverse.filter((inv) => !this.retainedProviders.has(inv.oldVal));
    if (missingProviders.length > 0) {
      this.status = `ROLLBACK IMPOSSIBLE (Capabilities.lean): ${missingProviders[0].oldVal} was retired instead of retained!`;
      return { ok: false, reason: this.status };
    }

    // Apply inversePatch while KEEPING later foreign patches and CURRENT sharedDataValue!
    for (const inv of ep.inverse) {
      this.bindings[inv.key] = inv.oldVal;
    }
    ep.status = 'rolled_back';
    this.epoch++;
    this._reclaimUnpinned();
    this.status = `Claim 4 Rollback OK at Epoch ${this.epoch}: ${patchId} reverted cleanly; ${laterActive.length} disjoint foreign patch(es) & sharedData=${this.sharedDataValue} preserved!`;
    return { ok: true, epoch: this.epoch, preservedForeign: laterActive.length, sharedDataValue: this.sharedDataValue };
  }

  getState() {
    return {
      epoch: this.epoch,
      sharedDataValue: this.sharedDataValue,
      bindings: { ...this.bindings },
      inFlight: this.inFlight.map((t) => ({ ...t })),
      retainedProviders: [...this.retainedProviders],
      retiredVersions: [...this.retiredVersions],
      ledger: this.ledger.map((e) => ({ ...e })),
      status: this.status,
    };
  }
}

export function evaluateLayoutMigration(mode) {
  if (mode === 'reorder') {
    return {
      option: 'Step 1 · Same fields, different offsets',
      mechanism: 'CO-RE Load-Time Relocation (libbpf)',
      runtimeOverhead: '0 instructions / 0 lookups',
      migrationEpochNeeded: false,
      detail: '编译器根据运行核 BTF 现场重定位字段偏移；结构体重排不触发迁移纪元，热路径零开销。',
    };
  }
  if (mode === 'add_field') {
    return {
      option: 'Step 2 · Added private/new fields',
      mechanism: 'Livepatch-Style Shadow Side Table',
      runtimeOverhead: 'Side-table lookup only in new-field touchers',
      migrationEpochNeeded: false,
      detail: '现有内存对象原位不动，新增字段存进按对象指针索引的影子侧表；旧版本和无关函数零开销。',
    };
  }
  if (mode === 'change_repr') {
    return {
      option: 'Step 3 · Changed width / representation',
      mechanism: 'Quiesce + BTF Migration Epoch (or Per-Object Version Tag)',
      runtimeOverhead: 'Epoch tag check while live objects drain; republished zero-check after drain',
      migrationEpochNeeded: true,
      detail: '全群体或按对象首次访问迁移（retained-fields / inplace-records 模型）；旧字段回滚保证当前数据不倒流。',
    };
  }
  return {
    option: 'Step 4 · Incompatible / Unowned Alias',
    mechanism: 'Static Link Refusal',
    runtimeOverhead: 'Refused before mutation',
    migrationEpochNeeded: false,
    detail: '无法安全迁回或破坏跨视图公共不变量，链接器拒绝加载，系统状态原封不动。',
  };
}

// ============================================================================
// Module 4: verifier/ IR Contract Audit & Real Benchmarks
// ============================================================================

export const VERIFIER_CORPUS_CSV = {
  corpus: {
    slots: 1196,
    defs: 103162,
    seconds: 388.63,
    checks: {
      typed_pointer_stores: { conditional: 39728, notApplicable: 13987, unresolved: 47205, violated: 2242 },
      write_authority: { conditional: 837, notApplicable: 77874, unresolved: 24451, violated: 0 },
      global_contracts: { conditional: 29159, notApplicable: 32597, unresolved: 34815, violated: 6591 },
      data_koperations: { conditional: 0, notApplicable: 88431, unresolved: 14731, violated: 0 },
      control_state_koperations: { conditional: 0, notApplicable: 97724, unresolved: 5438, violated: 0 },
    },
  },
  pairs: {
    slots: 83,
    matchedModules: 67,
    defs: 5669,
    seconds: 486.96,
    relativeEffects: {
      withinContract: 1861,
      affectedDiffers: 216,
      interfaceDiffers: 2382,
      unresolvedEffects: 1176,
      exportRemoved: 16,
      versionUnavailable: 17,
      internalClosureRemoved: 1,
    },
    violations: {
      global_contracts: 982,
      typed_pointer_stores: 12,
      write_authority: 4,
    },
  },
};

export const IR_AUDIT_SCENARIOS = [
  {
    id: 'clean_scalar',
    title: '① 合法纯标量快速路径 (ttwu_queue_wakelist)',
    code: `bool ttwu_queue_wakelist(task_struct *p, int cpu, int wake_flags) {\n  return false; // zero pointer stores, zero extra effects\n}`,
    forgedPointer: false,
    outOfAuthorityWrite: false,
    droppedUnlock: false,
    removedExport: false,
    hasAtomicKOp: false,
    leanBridge: 'Instances/EBPFOS/Scalar.lean (certified_entry_guarantees)',
  },
  {
    id: 'forged_ptr',
    title: '② 伪造指针强写入结构槽 (typed_pointer_stores: violated)',
    code: `void bad_store(struct sock *sk, uint64_t raw_addr) {\n  // store integer/wrong-pointee into struct proto *sk_prot slot\n  sk->sk_prot = (struct proto *)raw_addr;\n}`,
    forgedPointer: true,
    outOfAuthorityWrite: false,
    droppedUnlock: false,
    removedExport: false,
    hasAtomicKOp: false,
    leanBridge: 'Core/Bytes.lean + ExecutionBridge.safeStep',
  },
  {
    id: 'oob_write',
    title: '③ 越权写同伴私有字段 (write_authority: violated)',
    code: `void cross_write(struct net_ns *ns, int val) {\n  // original wrote only ns->count; new version mutates ns->owner_flags!\n  ns->owner_flags = val;\n}`,
    forgedPointer: false,
    outOfAuthorityWrite: true,
    droppedUnlock: false,
    removedExport: false,
    hasAtomicKOp: false,
    leanBridge: 'Core/ByteEffects.lean + ScopeCertificate',
  },
  {
    id: 'dropped_lock',
    title: '④ 删掉 spin_unlock / rcu_read_unlock (relative_effects: differs)',
    code: `int unsafe_path(struct sock *sk) {\n  lock_sock(sk);\n  if (fast_hit(sk)) return 0; // BUG: forgot release_sock(sk)!\n  release_sock(sk);\n  return 1;\n}`,
    forgedPointer: false,
    outOfAuthorityWrite: false,
    droppedUnlock: true,
    removedExport: false,
    hasAtomicKOp: false,
    leanBridge: 'Core/TwoVersion.lean (directed peer preservation)',
  },
  {
    id: 'removed_export',
    title: '⑤ 删掉旧导出符号破坏外部调用者 (original_export_removed)',
    code: `// Old v1 exported helper_v1_lookup(); v2 drops it while native caller still links it\nstatic int internal_only_lookup(void) { return 42; }`,
    forgedPointer: false,
    outOfAuthorityWrite: false,
    droppedUnlock: false,
    removedExport: true,
    hasAtomicKOp: false,
    leanBridge: 'Core/CallerContracts.lean + Capabilities.lean',
  },
  {
    id: 'atomic_cmpxchg',
    title: '⑥ 带原子 compare-exchange KOperation 的补丁',
    code: `u32 alloc_bpf_map_id(atomic_t *next_id) {\n  return atomic_inc_return(next_id); // lifted to Data KOperation\n}`,
    forgedPointer: false,
    outOfAuthorityWrite: false,
    droppedUnlock: false,
    removedExport: false,
    hasAtomicKOp: true,
    leanBridge: 'Core/DataKOperations.lean (CAS success/failure + frame)',
  },
];

export function auditIrScenario(sc) {
  const results = {
    typed_pointer_stores: sc.forgedPointer ? 'violated' : 'conditional',
    write_authority: sc.outOfAuthorityWrite ? 'violated' : 'conditional',
    global_contracts: sc.removedExport ? 'violated' : 'conditional',
    relative_effects: sc.droppedUnlock ? 'affected_effects_differ' : 'differential_effects_within_contract',
    data_koperations: sc.hasAtomicKOp ? 'unresolved (needs ISA-to-model cert)' : 'not-applicable',
  };
  const admitted =
    results.typed_pointer_stores !== 'violated' &&
    results.write_authority !== 'violated' &&
    results.global_contracts !== 'violated' &&
    results.relative_effects !== 'affected_effects_differ';
  return {
    admitted,
    verdict: admitted
      ? sc.hasAtomicKOp
        ? 'CONDITIONAL (Needs KOp Certificate)'
        : 'DISCHARGED / ADMITTED'
      : 'REFUSED (Contract Violation)',
    results,
  };
}

export const REAL_BENCHMARKS = [
  { name: 'Apache HTTP (solo fastpath)', metric: '13.45×', sub: '18,539 → 249,369 req/s · p99 7.75 → 0.163 ms', tier: 'Verified', color: '#34d399', bar: 96 },
  { name: 'BIND DNS over TCP (vs nginx)', metric: '14.0×', sub: 'Co-located cohort: 11.12× (847 → 9,420 qps)', tier: 'Verified', color: '#38bdf8', bar: 100 },
  { name: 'Unbound DNS over TCP', metric: '11.6×', sub: 'Verified fastpath · 3× lower mean latency solo', tier: 'Verified', color: '#38bdf8', bar: 83 },
  { name: 'Apache HTTP (beside nginx)', metric: '11.04×', sub: '5-pair median: 5,440 → 59,250 req/s', tier: 'Verified', color: '#34d399', bar: 79 },
  { name: 'Per-Request Byte-Check (nginx)', metric: '+296.6%', sub: '994,872 responses inside single nginx process', tier: 'Verified', color: '#a78bfa', bar: 45 },
  { name: 'Memcached GET', metric: '2.9×', sub: 'Verified in-kernel fast path', tier: 'Verified', color: '#fbbf24', bar: 29 },
  { name: 'Redis GET', metric: '2.5×', sub: 'p99 2.6–2.9 ms → 0.58–0.85 ms', tier: 'Trusted/Compat', color: '#fbbf24', bar: 25 },
  { name: 'PostgreSQL ttwu_wakelist', metric: '+18.7%', sub: '34,113.83 → 40,502.67 TPS · avg 0.469 → 0.395 ms', tier: 'Verified', color: '#34d399', bar: 20 },
  { name: 'Agent Self-Change (LLVM build)', metric: '-40.9 s', sub: 'BPF map ID alloc (-4.9%); kernel -1.57 s; npm +19.2 s', tier: 'Verified', color: '#a78bfa', bar: 18 },
  { name: 'Whole-Linux AOT eBPF Overhead', metric: '1.014–1.142×', sub: 'Redis GET 1.014×, Compilation 1.030×, PG 1.058×, Nginx 1.142×', tier: 'Whole-AOT', color: '#fb7185', bar: 15 },
];
