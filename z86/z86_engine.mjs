// z86_engine.mjs — Pure-JS 1:1 microarchitectural engine for nand2mario/z86
// Grounded directly in nand2mario/z86 RTL (z86_pkg.sv, rat.sv, rob.sv, rs_scheduler.sv, instruction_steer.sv)

export const Z86_PROFILES = {
  FULL: {
    id: 'FULL',
    label: 'Z86_PROFILE_FULL (ZCU104)',
    fpga: 'XCZU7EV (ZCU104)',
    decodeWidth: 3, // 4-1-1 (D0 complex + D1 + D2 simple)
    ildScanBytes: 16,
    renameLanes: 3,
    retireLanes: 3,
    wbLanes: 3,
    nr: 40, // ROB entries
    ns: 16, // RS entries
    nl: 16, // Load buffer
    nst: 12, // Store buffer
    sharedAgu: false,
    singleAlu: false,
    compactFpDiv: false,
    l1iKib: 16,
    l1dKib: 16,
    l2Kib: 512,
    l2Ways: 4,
    luts: 183627,
    lutPct: 79.7,
    cpuLutsK: 167.4,
    ffs: 62071,
    ramb36: 125,
    ramb36Max: 312,
    uram: 24,
    uramMax: 96,
    dsp: 23,
    fmaxMhz: 108.1,
    ocMhz: 150,
  },
  LITE: {
    id: 'LITE',
    label: 'Z86_PROFILE_LITE (Kria KV260)',
    fpga: 'XCK26 ($250 KV260)',
    decodeWidth: 1, // 1-decode / 2-issue
    ildScanBytes: 4,
    renameLanes: 1,
    retireLanes: 1,
    wbLanes: 2,
    nr: 16,
    ns: 8,
    nl: 4,
    nst: 4,
    sharedAgu: true,
    singleAlu: true,
    compactFpDiv: true,
    l1iKib: 8,
    l1dKib: 8,
    l2Kib: 256,
    l2Ways: 2,
    luts: 94513,
    lutPct: 80.7,
    cpuLutsK: 78.3,
    ffs: 46209,
    ramb36: 109,
    ramb36Max: 144,
    uram: 16,
    uramMax: 64,
    dsp: 20,
    fmaxMhz: 111.8,
    ocMhz: 150,
  },
  INORDER: {
    id: 'INORDER',
    label: 'z486 顺序对比机 (5-Stage Lockstep)',
    fpga: 'Cyclone V (MiSTer)',
    decodeWidth: 1,
    ildScanBytes: 4,
    renameLanes: 1,
    retireLanes: 1,
    wbLanes: 1,
    nr: 1,
    ns: 1,
    nl: 1,
    nst: 1,
    sharedAgu: true,
    singleAlu: true,
    compactFpDiv: true,
    l1iKib: 8,
    l1dKib: 8,
    l2Kib: 0,
    l2Ways: 0,
    luts: 21900,
    lutPct: 52.0,
    cpuLutsK: 21.9,
    ffs: 14200,
    ramb36: 18,
    ramb36Max: 100,
    uram: 0,
    uramMax: 0,
    dsp: 4,
    fmaxMhz: 85.0,
    ocMhz: 85,
  },
};

export const BENCHMARKS_DOS = [
  { name: 'ao486 (MiSTer)', clock: '90 MHz', type: 'In-Order 486SX', dbench: 43.6, pcplayer: null, doom: 21.0, quake: null, dmipsMhz: 0.19 },
  { name: 'z386 (MiSTer)', clock: '85 MHz', type: 'Microcoded 386', dbench: 34.0, pcplayer: null, doom: 23.0, quake: null, dmipsMhz: 0.23 },
  { name: 'z486 (MiSTer)', clock: '85 MHz', type: '5-Stage + 53b x87', dbench: 53.1, pcplayer: 15.8, doom: 31.3, quake: 6.8, dmipsMhz: 0.33 },
  { name: 'z486 XL (KV260)', clock: '100 MHz', type: 'In-Order + L2', dbench: 65.1, pcplayer: null, doom: 38.5, quake: 8.1, dmipsMhz: null },
  { name: 'TetriumSX (MiSTer)', clock: '69 MHz', type: 'High-IPC 486SX', dbench: 100.1, pcplayer: null, doom: 37.5, quake: null, dmipsMhz: null },
  { name: 'z86 LITE (KV260)', clock: '100 MHz', type: '1-dec/2-issue OoO', dbench: 66.1, pcplayer: 24.4, doom: 37.0, quake: 13.0, dmipsMhz: 0.52 },
  { name: 'z86 LITE (KV260)', clock: '150 MHz', type: '1-dec/2-issue OoO', dbench: 99.4, pcplayer: 36.4, doom: 54.8, quake: 19.3, dmipsMhz: 0.52 },
  { name: 'Intel Pentium 100', clock: '100 MHz', type: 'Real Silicon (P5)', dbench: 91.3, pcplayer: 27.5, doom: 54.2, quake: 23.0, dmipsMhz: null },
  { name: 'Intel Pentium 133', clock: '133 MHz', type: 'Real Silicon (P54C)', dbench: 101.2, pcplayer: 31.5, doom: 50.7, quake: 24.2, dmipsMhz: null },
  { name: 'z86 FULL (ZCU104)', clock: '100 MHz', type: '3-wide OoO P6', dbench: 99.8, pcplayer: 40.0, doom: 57.7, quake: 23.8, dmipsMhz: 1.03 },
  { name: 'Intel Pentium 166', clock: '166 MHz', type: 'Real Silicon (P54C)', dbench: 113.5, pcplayer: 34.8, doom: 65.3, quake: 28.1, dmipsMhz: null },
  { name: 'z86 FULL (ZCU104)', clock: '150 MHz', type: '3-wide OoO P6', dbench: 150.0, pcplayer: 59.8, doom: 84.8, quake: 35.2, dmipsMhz: 1.03 },
  { name: 'Pentium Pro 200', clock: '200 MHz', type: 'Real Silicon (P6)', dbench: 144.0, pcplayer: 60.1, doom: 71.2, quake: 41.9, dmipsMhz: null },
];

export const BENCHMARKS_OOO = [
  { name: 'z86 LITE (XCK26)', isa: 'IA-32 + 80b x87', width: '1-dec / 2-issue', luts: 78.3, mhz: '100–150', cmMhz: 1.70, effCoreMark: 255 },
  { name: 'z86 FULL (XCZU7EV)', isa: 'IA-32 + 80b x87', width: '3-wide (4-1-1)', luts: 167.4, mhz: '100–150', cmMhz: 2.56, effCoreMark: 383 },
  { name: 'SonicBOOM Small', isa: 'RV64GC + F/D', width: '1-wide', luts: 96, mhz: '50–75', cmMhz: 2.41, effCoreMark: 180 },
  { name: 'SonicBOOM Medium', isa: 'RV64GC + F/D', width: '2-wide', luts: 144, mhz: '50–75', cmMhz: 3.90, effCoreMark: 290 },
  { name: 'SonicBOOM Large', isa: 'RV64GC + F/D', width: '3-wide', luts: 238, mhz: '50–75', cmMhz: 4.95, effCoreMark: 375 },
  { name: 'OpenC910 (XuanTie)', isa: 'RV64GC(V) + F/D', width: '3-wide (12-stg)', luts: 670, mhz: '50–100', cmMhz: 6.00, effCoreMark: 710 },
];

export const BENCHMARKS_LINUX = [
  { name: 'CoreMark 1.01 (-O2, CRC)', mhz100: 253.79, mhz150: 383.34, perMhz: '2.56 / MHz' },
  { name: 'CoreMark-PRO Overall (9/9)', mhz100: 65.31, mhz150: 98.04, perMhz: '0.65 / MHz' },
  { name: 'CoreMark-PRO Int / FP', mhz100: '67.08 / 63.17', mhz150: '101.20 / 94.24', perMhz: '0.67 / 0.63' },
  { name: 'Dhrystone 2.1 (DMIPS)', mhz100: 101.8, mhz150: 153.8, perMhz: '1.03 DMIPS/MHz' },
  { name: 'Whetstone (Double x87 MWIPS)', mhz100: 66.7, mhz150: 100.0, perMhz: '667 KWIPS/MHz' },
  { name: 'LINPACK (Double N=200 MFLOPS)', mhz100: 29.63, mhz150: 44.70, perMhz: '0.298 FLOP/clk' },
];

// Single-LUT-level modulo-40 ROB slot mapping directly from rtl/z86_pkg.sv:tag_mod40()
// 40 = 8 * 5 and 16 == 1 (mod 5), so (tag >> 3) mod 5 == sum of 4-bit nibbles mod 5
export function tagMod40(tag) {
  const t = tag & 0xffff;
  const s = ((t >>> 3) & 0xf) + ((t >>> 7) & 0xf) + ((t >>> 11) & 0xf) + ((t >>> 15) & 0x1);
  const m5 = s % 5;
  return (m5 << 3) | (t & 0x7);
}

// Store Address Buffer exact 16-byte line match from rtl/z86_pkg.sv:sb_sab_match()
export function sbSabMatch(sabEntries, targetLine) {
  for (const e of sabEntries) {
    if (!e || !e.valid) continue;
    if (e.line0 === targetLine || (e.crosses16b && (e.line0 + 1) === targetLine)) {
      return true;
    }
  }
  return false;
}

// =========================================================================
// M1: Authentic IA-32 Variable-Length ILD + 4-1-1 Steering (Stages 13-16)
// Mirrors rtl/fetch/ild.sv and rtl/issue/instruction_steer.sv
// =========================================================================
const PREFIX_BYTES = new Set([0x66, 0x67, 0xf0, 0xf2, 0xf3, 0x26, 0x2e, 0x36, 0x3e, 0x64, 0x65]);

export const DECODE_PRESETS = {
  falseDep: {
    id: 'falseDep',
    title: 'EAX 假依赖双链 (blog §1)',
    desc: 'Chain A 读缓存未命中 +1 回写，Chain B 复用 EAX 却与 A 完全独立。',
    bytes: [
      0x8b, 0x03,             // mov eax, [ebx]
      0x83, 0xc0, 0x01,       // add eax, 1
      0x89, 0x06,             // mov [esi], eax
      0x8b, 0x01,             // mov eax, [ecx]
      0x01, 0xd0,             // add eax, edx
      0x89, 0x07,             // mov [edi], eax
    ],
  },
  prefix411: {
    id: 'prefix411',
    title: '4-1-1 拥堵与长前缀重导向',
    desc: 'D1/D2 仅接单 µop 且 <=8B 且最多 1 个前缀（instruction_steer.sv PARTIAL=1）；多µop push 与多前缀长指令会连续退回 D0！',
    bytes: [
      0x89, 0xd8,                                                       // mov eax, ebx (2B, 1 uop -> C1 D0)
      0x50,                                                             // push eax (1B, 3 uops -> C1 D1 拒收退回 C2 D0!)
      0x66, 0xf0, 0x81, 0x84, 0x8b, 0x10, 0x00, 0x00, 0x00, 0x78, 0x56, // 66 f0 lock add word [sib+d32], imm16 (11B, 2 prefixes, 4 uops -> C2 D1 拒收退回 C3 D0!)
      0x40,                                                             // inc eax (1B, 1 uop -> C3 D1)
      0x01, 0xc8,                                                       // add eax, ecx (2B, 1 uop -> C3 D2)
    ],
  },
  msromCisc: {
    id: 'msromCisc',
    title: 'MSROM 宏展开 + x87 浮点流',
    desc: 'REP MOVSD 触发 MSROM 微码序列，紧随 FLD / FDIV / FXCH（0 周期栈指针换名）与 JNE！',
    bytes: [
      0xf3, 0xa5,                   // rep movsd (MSROM microcode, D0)
      0xd9, 0x00,                   // fld dword [eax] (x87 load, 2 uops -> D0)
      0xd8, 0xf1,                   // fdiv st0, st1 (Radix-128 3-DSP, 14c)
      0xd9, 0xc9,                   // fxch st1 (0-cycle RAT swap!)
      0x75, 0xf6,                   // jne -10 (macro-fused/simple JEU -> D1)
    ],
  },
};

function decodeOneX86(bytes, offset) {
  if (offset >= bytes.length) return null;
  let pos = offset;
  const prefixes = [];
  while (pos < bytes.length && PREFIX_BYTES.has(bytes[pos]) && prefixes.length < 4) {
    prefixes.push(bytes[pos]);
    pos++;
  }
  const hasOp16 = prefixes.includes(0x66);
  const hasRep = prefixes.includes(0xf2) || prefixes.includes(0xf3);
  const hasLock = prefixes.includes(0xf0);
  if (pos >= bytes.length) {
    return { offset, length: pos - offset, prefixes, opcodePos: pos - 1, opcode: bytes[pos - 1], asm: 'DB prefix', uops: ['NOP'], kind: 'bad', overlength: false };
  }
  const opPos = pos;
  const op = bytes[pos++];
  let asm = `OP_${op.toString(16).padStart(2, '0')}`;
  let uops = ['ALU'];
  let kind = 'simple';

  const reg32 = ['eax', 'ecx', 'edx', 'ebx', 'esp', 'ebp', 'esi', 'edi'];
  const modrmLen = (m) => {
    const mod = (m >> 6) & 3;
    const rm = m & 7;
    let extra = 0;
    if (mod !== 3 && rm === 4) extra += 1; // SIB
    if (mod === 1) extra += 1;
    else if (mod === 2 || (mod === 0 && rm === 5)) extra += 4;
    return extra;
  };
  const fmtRm = (m) => {
    const mod = (m >> 6) & 3;
    const rm = m & 7;
    if (mod === 3) return reg32[rm];
    if (rm === 4) return `[sib]`;
    if (mod === 0) return `[${reg32[rm]}]`;
    return `[${reg32[rm]}+d]`;
  };

  if (op === 0x8b && pos < bytes.length) {
    const m = bytes[pos++];
    pos += modrmLen(m);
    const r = (m >> 3) & 7;
    asm = `mov ${reg32[r]}, ${fmtRm(m)}`;
    uops = ['LD_READ'];
    kind = 'simple';
  } else if (op === 0x89 && pos < bytes.length) {
    const m = bytes[pos++];
    pos += modrmLen(m);
    const r = (m >> 3) & 7;
    if (((m >> 6) & 3) === 3) {
      asm = `mov ${reg32[m & 7]}, ${reg32[r]}`;
      uops = ['ALU_PASS'];
      kind = 'simple';
    } else {
      asm = `mov ${fmtRm(m)}, ${reg32[r]}`;
      uops = ['STA', 'STD'];
      kind = 'complex'; // store splits into STA + STD (2 uops in P6)
    }
  } else if (op === 0x83 && pos < bytes.length) {
    const m = bytes[pos++];
    pos += modrmLen(m);
    const imm = bytes[pos++] ?? 0;
    const opName = ((m >> 3) & 7) === 0 ? 'add' : 'alu';
    asm = `${opName} ${fmtRm(m)}, ${imm}`;
    uops = ((m >> 6) & 3) === 3 ? ['ALU'] : ['LD', 'ALU', 'STA', 'STD'];
    kind = uops.length === 1 ? 'simple' : 'complex';
  } else if (op === 0x81 && pos < bytes.length) {
    const m = bytes[pos++];
    pos += modrmLen(m);
    const immBytes = hasOp16 ? 2 : 4;
    pos += immBytes;
    const pStr = (hasLock ? 'lock ' : '') + (hasOp16 ? 'word ' : '');
    asm = `${pStr}add ${fmtRm(m)}, imm${immBytes * 8}`;
    uops = ((m >> 6) & 3) === 3 ? ['ALU'] : ['LD_RMW', 'ALU', 'STA', 'STD'];
    kind = 'complex';
  } else if (op === 0x01 && pos < bytes.length) {
    const m = bytes[pos++];
    pos += modrmLen(m);
    const r = (m >> 3) & 7;
    asm = `add ${fmtRm(m)}, ${reg32[r]}`;
    uops = ((m >> 6) & 3) === 3 ? ['ALU'] : ['LD', 'ALU', 'STA', 'STD'];
    kind = uops.length === 1 ? 'simple' : 'complex';
  } else if (op >= 0x40 && op <= 0x47) {
    asm = `inc ${reg32[op - 0x40]}`;
    uops = ['ALU_INC(OSZAP)'];
    kind = 'simple';
  } else if (op >= 0x50 && op <= 0x57) {
    asm = `push ${reg32[op - 0x50]}`;
    uops = ['ESP-4', 'STA', 'STD'];
    kind = 'complex';
  } else if (op === 0xa5) {
    asm = (hasRep ? 'rep ' : '') + 'movsd';
    uops = hasRep ? ['MSROM:REP_LOOP(4+ µops)'] : ['LD', 'STA', 'STD', 'ESI+4', 'EDI+4'];
    kind = 'msrom';
  } else if (op === 0xd9 && pos < bytes.length) {
    const m = bytes[pos++];
    if (m === 0xc9) {
      asm = 'fxch st1';
      uops = ['FP_STACK_RENAME(0c)'];
      kind = 'simple';
    } else {
      pos += modrmLen(m);
      asm = `fld ${fmtRm(m)}`;
      uops = ['LD_FP80', 'FP_PUSH'];
      kind = 'complex';
    }
  } else if (op === 0xd8 && pos < bytes.length) {
    const m = bytes[pos++];
    asm = m === 0xf1 ? 'fdiv st0, st1' : 'fpu_op';
    uops = ['FP_DIV_R128(14c)'];
    kind = 'simple';
  } else if (op === 0x75 && pos < bytes.length) {
    const rel = bytes[pos++];
    const srel = rel > 127 ? rel - 256 : rel;
    asm = `jne ${srel >= 0 ? '+' : ''}${srel}`;
    uops = ['JEU_BRCOND'];
    kind = 'simple';
  }

  const length = Math.min(pos, bytes.length) - offset;
  return {
    offset,
    length,
    prefixes,
    prefixCount: prefixes.length,
    opcodePos: opPos,
    opcode: op,
    asm,
    uops,
    kind,
    overlength: length > 15,
  };
}

export function decodeX86Stream(bytes, profileId = 'FULL') {
  const prof = Z86_PROFILES[profileId] || Z86_PROFILES.FULL;
  const insts = [];
  let off = 0;
  while (off < bytes.length) {
    const d = decodeOneX86(bytes, off);
    if (!d || d.length <= 0) break;
    insts.push(d);
    off += d.length;
  }

  // Simulate Stage 13 ILD marks + Stage 15/16 4-1-1 decoder steering cycles
  const cycles = [];
  let idx = 0;
  let cyc = 1;
  while (idx < insts.length) {
    const slots = [];
    const windowStart = insts[idx].offset;
    let bytesUsed = 0;
    const maxLanes = prof.decodeWidth;
    for (let lane = 0; lane < maxLanes && idx < insts.length; lane++) {
      const ins = insts[idx];
      if (bytesUsed + ins.length > prof.ildScanBytes && lane > 0) {
        slots.push({ lane: `D${lane}`, status: 'WINDOW_END', ins: null, reason: `超出 ${prof.ildScanBytes}B 取指窗` });
        break;
      }
      // instruction_steer.sv PARTIAL = (lane > 0):
      // D1/D2 reject: uops > 1, length > 8, or prefixCount > 1 (multi-prefix goes sequential on D0!)
      const isPartial = lane > 0;
      const simpleEligible = ins.uops.length === 1 && ins.length <= 8 && ins.prefixCount <= 1 && !ins.overlength;
      if (isPartial && !simpleEligible) {
        const reasons = [];
        if (ins.uops.length > 1) reasons.push(`${ins.uops.length} µops (>1)`);
        if (ins.length > 8) reasons.push(`${ins.length}B (>8B)`);
        if (ins.prefixCount > 1) reasons.push(`${ins.prefixCount} 前缀 (>1)`);
        slots.push({ lane: `D${lane}`, status: 'RESTEER_D0', ins, reason: `被 D${lane} 拒收 (${reasons.join(', ')}) → 退回下拍 D0` });
        break; // P6 in-order steering stalls remaining lanes behind rejected instruction
      }
      slots.push({
        lane: `D${lane}`,
        status: ins.kind === 'msrom' ? 'MSROM' : 'DECODED',
        ins,
        reason: lane === 0 ? `全能译码器 D0 (${ins.uops.length} µop)` : `简单译码器 D${lane} (1 µop, ≤8B)`,
      });
      bytesUsed += ins.length;
      idx++;
    }
    cycles.push({ cycle: cyc++, windowStart, bytesUsed, slots });
  }

  const totalUops = insts.reduce((s, x) => s + (x.kind === 'msrom' ? 4 : x.uops.length), 0);
  return {
    profile: prof.id,
    bytes,
    insts,
    cycles,
    totalInsts: insts.length,
    totalUops,
    decodeCycles: cycles.length,
    ipcDecode: cycles.length ? +(insts.length / cycles.length).toFixed(2) : 0,
  };
}

// =========================================================================
// M2 & M3: Cycle-Accurate Tomasulo OoO Core (RAT + 40-ROB + 16-RS + MOB)
// Models: In-Order z486 vs z86 LITE vs z86 FULL + Partial-Reg + Fault/Branch
// =========================================================================
export const OOO_WORKLOADS = {
  falseDep: {
    id: 'falseDep',
    title: 'Chain A/B EAX 假依赖双链 (原文 §1)',
    desc: '前3条 EAX 遇 L1 未命中慢加载，后3条复用 EAX 却完全独立。顺序机堵死，z86 RAT 分配 ROB4..6 并行起飞！',
    uops: [
      { id: 1, asm: 'mov eax, [ebx]', kind: 'LD', dst: 'EAX', dstW: 32, srcA: 'EBX', srcAW: 32, srcB: null, lat: 10, port: 'P2', note: 'L1 未命中 (走 L2 10c)' },
      { id: 2, asm: 'add eax, 1', kind: 'ALU', dst: 'EAX', dstW: 32, srcA: 'EAX', srcAW: 32, srcB: null, lat: 1, port: 'P0', writesFlags: 'ALL', note: '真依赖 u1' },
      { id: 3, asm: 'mov [esi], eax', kind: 'ST', dst: null, srcA: 'ESI', srcAW: 32, srcB: 'EAX', srcBW: 32, lat: 2, port: 'P3', note: '真依赖 u2' },
      { id: 4, asm: 'mov eax, [ecx]', kind: 'LD', dst: 'EAX', dstW: 32, srcA: 'ECX', srcAW: 32, srcB: null, lat: 3, port: 'P2', note: '热缓存命中! 覆盖 EAX' },
      { id: 5, asm: 'add eax, edx', kind: 'ALU', dst: 'EAX', dstW: 32, srcA: 'EAX', srcAW: 32, srcB: 'EDX', srcBW: 32, lat: 1, port: 'P1', writesFlags: 'ALL', note: '独立 Chain B' },
      { id: 6, asm: 'mov [edi], eax', kind: 'ST', dst: null, srcA: 'EDI', srcAW: 32, srcB: 'EAX', srcBW: 32, lat: 2, port: 'P3', note: '可先完成, 在 ROB 等顺序退休' },
    ],
  },
  partialReg: {
    id: 'partialReg',
    title: '部分寄存器 AL/EAX + 裂开标志位 CF/OSZAP',
    desc: '验证 rat.sv 两绝活：1) spec_hi24_zero 消除 xor eax,eax → mov al,5 → add ebx,eax 的停顿；2) INC 只写 OSZAP 不阻塞 STC+ADC 读 CF！',
    uops: [
      { id: 1, asm: 'xor eax, eax', kind: 'ALU', dst: 'EAX', dstW: 32, srcA: null, srcB: null, lat: 1, port: 'P0', zextZero: true, writesFlags: 'ALL', note: '置零 EAX (hi24_zero=1)' },
      { id: 2, asm: 'mov al, [esi]', kind: 'LD', dst: 'EAX', dstW: 8, srcA: 'ESI', srcAW: 32, srcB: null, lat: 4, port: 'P2', zextZero: true, note: '写低8位 AL' },
      { id: 3, asm: 'add ebx, eax', kind: 'ALU', dst: 'EBX', dstW: 32, srcA: 'EBX', srcAW: 32, srcB: 'EAX', srcBW: 32, lat: 1, port: 'P1', writesFlags: 'ALL', note: '读完整32位 EAX!' },
      { id: 4, asm: 'stc', kind: 'ALU', dst: null, srcA: null, srcB: null, lat: 1, port: 'P0', writesFlags: 'CF', note: '只写 CF=1' },
      { id: 5, asm: 'inc ecx', kind: 'ALU', dst: 'ECX', dstW: 32, srcA: 'ECX', srcAW: 32, srcB: null, lat: 3, port: 'P0', writesFlags: 'OSZAP', note: '只改 OSZAP，保留 CF!' },
      { id: 6, asm: 'adc edx, 0', kind: 'ALU', dst: 'EDX', dstW: 32, srcA: 'EDX', srcAW: 32, srcB: null, readsFlags: 'CF', writesFlags: 'ALL', lat: 1, port: 'P1', note: '只读 CF，无需等 u5' },
    ],
  },
  specFault: {
    id: 'specFault',
    title: '推测执行越界 #PF + 精确回滚',
    desc: 'u1 加载触发缺页异常 #PF，但年轻指令 u4..u6 早已乱序算完躲在 ROB；u1 到达 ROB 头部 Stage 93 时精准拉响 rat_clear 清洗全部投机态！',
    uops: [
      { id: 1, asm: 'mov eax, [ebx] ; #PF!', kind: 'LD', dst: 'EAX', dstW: 32, srcA: 'EBX', srcAW: 32, lat: 8, port: 'P2', fault: '#PF(PageFault)', note: '第8拍触发缺页异常' },
      { id: 2, asm: 'add eax, 1', kind: 'ALU', dst: 'EAX', dstW: 32, srcA: 'EAX', srcAW: 32, lat: 1, port: 'P0', note: '卡在 RS 等 u1' },
      { id: 3, asm: 'mov [esi], eax', kind: 'ST', dst: null, srcA: 'ESI', srcAW: 32, srcB: 'EAX', srcBW: 32, lat: 2, port: 'P3', note: '卡在 RS 等 u2' },
      { id: 4, asm: 'mov ecx, [edx]', kind: 'LD', dst: 'ECX', dstW: 32, srcA: 'EDX', srcAW: 32, lat: 2, port: 'P2', note: '投机先跑完!' },
      { id: 5, asm: 'add ecx, 42', kind: 'ALU', dst: 'ECX', dstW: 32, srcA: 'ECX', srcAW: 32, lat: 1, port: 'P1', note: '投机写进 ROB5，不碰 RRF' },
      { id: 6, asm: 'mov [edi], ecx', kind: 'ST', dst: null, srcA: 'EDI', srcAW: 32, srcB: 'ECX', srcBW: 32, lat: 2, port: 'P3', note: '锁在 StoreQueue，禁止刷入缓存' },
    ],
  },
  branchMispred: {
    id: 'branchMispred',
    title: 'Gshare 预测失误 + BTB 回滚恢复',
    desc: '条件跳转 jne 预测 TAKEN 后投机执行路径 B (u3..u5)，JEU 在第 4 拍发现实际 NOT-TAKEN，引发 recovery_cutoff 截断重取！',
    uops: [
      { id: 1, asm: 'cmp esi, edi', kind: 'ALU', dst: null, srcA: 'ESI', srcAW: 32, srcB: 'EDI', srcBW: 32, lat: 2, port: 'P0', writesFlags: 'ALL', note: '计算比较标志' },
      { id: 2, asm: 'jne target (预测错)', kind: 'BR', dst: null, srcA: null, readsFlags: 'OSZAP', lat: 1, port: 'P1', mispredict: true, note: 'Stage 33 抓到预测错误!' },
      { id: 3, asm: 'mov eax, [ebx] (错路径)', kind: 'LD', dst: 'EAX', dstW: 32, srcA: 'EBX', srcAW: 32, lat: 3, port: 'P2', speculativeBad: true, note: '错路径投机加载' },
      { id: 4, asm: 'add eax, 99 (错路径)', kind: 'ALU', dst: 'EAX', dstW: 32, srcA: 'EAX', srcAW: 32, lat: 1, port: 'P0', speculativeBad: true, note: '错路径计算' },
      { id: 5, asm: 'mov [ecx], eax (错路径)', kind: 'ST', dst: null, srcA: 'ECX', srcAW: 32, srcB: 'EAX', srcBW: 32, lat: 2, port: 'P3', speculativeBad: true, note: '绝不能提交到内存' },
    ],
  },
};

export class Z86CoreSim {
  constructor(workloadId = 'falseDep', profileId = 'FULL', opts = {}) {
    this.workloadId = workloadId;
    this.profileId = profileId;
    this.opts = {
      enableZeroElision: opts.enableZeroElision !== false, // rat.sv spec_hi24_zero
      splitFlags: opts.splitFlags !== false,               // rat.sv split CF vs OSZAP
      l1MissPenalty: opts.l1MissPenalty ?? null,
    };
    this.reset();
  }

  reset() {
    const wl = OOO_WORKLOADS[this.workloadId] || OOO_WORKLOADS.falseDep;
    this.prof = Z86_PROFILES[this.profileId] || Z86_PROFILES.FULL;
    this.cycle = 0;
    this.done = false;
    this.recovered = false;
    this.haltReason = null;

    // Architectural & Speculative Register Alias Table (RAT)
    this.rrf = { EAX: '0x0000_0000', EBX: '0x1000_0000', ECX: '0x2000_0000', EDX: '0x0000_0010', ESI: '0x3000_0000', EDI: '0x4000_0000', CF: '0', OSZAP: '0' };
    this.rat = {
      EAX: { inRob: false, tag: null, width: 32, hi24Zero: false },
      EBX: { inRob: false, tag: null, width: 32, hi24Zero: false },
      ECX: { inRob: false, tag: null, width: 32, hi24Zero: false },
      EDX: { inRob: false, tag: null, width: 32, hi24Zero: false },
      ESI: { inRob: false, tag: null, width: 32, hi24Zero: false },
      EDI: { inRob: false, tag: null, width: 32, hi24Zero: false },
      CF: { inRob: false, tag: null },
      OSZAP: { inRob: false, tag: null },
    };

    this.rob = [];      // allocated ROB slots
    this.rs = [];       // active RS entries with rs_scheduler age
    this.priorityStart = 0;
    this.queue = wl.uops.map((u, idx) => ({
      ...u,
      lat: (u.id === 1 && u.kind === 'LD' && this.opts.l1MissPenalty != null) ? this.opts.l1MissPenalty : u.lat,
      seq: idx + 1,
      tag: 0x0010 + idx,
      robSlot: tagMod40(0x0010 + idx),
      state: 'FETCH', // FETCH -> ROB/RS -> EXEC -> WB -> RETIRED / FLUSHED
      deps: [],
      stallReason: null,
      execRem: 0,
      rsAge: 0,
      issueCycle: null,
      execStartCycle: null,
      wbCycle: null,
      retireCycle: null,
      assignedPort: null,
      portBusyRem: 0,
    }));
    this.nextFetchIdx = 0;
    this.events = [];
    this.timeline = [];
    this.stats = {
      retired: 0,
      flushed: 0,
      partialRegStalls: 0,
      flagFalseStalls: 0,
      oooOutOfOrderCompletions: 0,
      seniorStoresCommitted: 0,
    };
  }

  _resolvePort(u) {
    if (this.prof.id === 'INORDER') return 'INORDER_PIPE';
    if (this.prof.singleAlu && (u.port === 'P1' || u.port === 'P0')) return 'P0';
    if (this.prof.sharedAgu && (u.port === 'P2' || u.port === 'P3')) return 'P2';
    return u.port;
  }

  _canReadReg(reg, reqWidth) {
    const m = this.rat[reg];
    if (!m || !m.inRob) return { ok: true, depTag: null, reason: null };
    if (reqWidth > m.width) {
      if (this.opts.enableZeroElision && m.hi24Zero) {
        return { ok: true, depTag: m.tag, reason: null, zeroPromoted: true };
      }
      return { ok: false, depTag: m.tag, reason: `Partial-Reg Stall (${reg} 仅写 ${m.width}b, 需 ${reqWidth}b)` };
    }
    return { ok: true, depTag: m.tag, reason: null };
  }

  _canReadFlags(kind) {
    if (!kind) return { ok: true, depTags: [] };
    const tags = [];
    if (this.opts.splitFlags) {
      if (kind === 'CF' || kind === 'ALL') {
        if (this.rat.CF.inRob) tags.push(this.rat.CF.tag);
      }
      if (kind === 'OSZAP' || kind === 'ALL') {
        if (this.rat.OSZAP.inRob) tags.push(this.rat.OSZAP.tag);
      }
    } else {
      // Unified EFLAGS causes false stall on CF<->OSZAP
      if (this.rat.CF.inRob) tags.push(this.rat.CF.tag);
      if (this.rat.OSZAP.inRob && !tags.includes(this.rat.OSZAP.tag)) tags.push(this.rat.OSZAP.tag);
    }
    return { ok: true, depTags: tags };
  }

  step() {
    if (this.done) return this.snapshot();
    this.cycle++;
    const cycEvents = [];

    // 1. Stage 91-93: In-Order Retirement & Precise Fault/Recovery
    let retiredThisCycle = 0;
    while (retiredThisCycle < this.prof.retireLanes) {
      const oldest = this.rob[0];
      if (!oldest) break;
      if (oldest.state !== 'WB') break;
      if (oldest.fault) {
        // Precise #PF at ROB head (Stage 93): flush all younger entries, rat_clear!
        oldest.state = 'FAULT_TRAP';
        oldest.retireCycle = this.cycle;
        this.rob.shift();
        let flushedCount = 0;
        for (const younger of this.rob) {
          younger.state = 'FLUSHED';
          flushedCount++;
          this.stats.flushed++;
        }
        this.rob = [];
        this.rs = [];
        for (const k of Object.keys(this.rat)) {
          this.rat[k] = { inRob: false, tag: null, width: 32, hi24Zero: false };
        }
        this.recovered = true;
        this.done = true;
        this.haltReason = `Stage 93 精准捕获 ${oldest.fault} (ROB#${oldest.seq}) → rat_clear 清洗 ${flushedCount} 条投机 µop`;
        cycEvents.push(this.haltReason);
        break;
      }

      // Normal commit in program order -> RRF + senior store release
      oldest.state = 'RETIRED';
      oldest.retireCycle = this.cycle;
      this.rob.shift();
      retiredThisCycle++;
      this.stats.retired++;
      if (oldest.kind === 'ST') this.stats.seniorStoresCommitted++;
      if (oldest.dst) {
        this.rrf[oldest.dst] = `ROB#${oldest.seq}`;
        if (this.rat[oldest.dst]?.tag === oldest.tag) {
          this.rat[oldest.dst] = { inRob: false, tag: null, width: 32, hi24Zero: oldest.zextZero && this.opts.enableZeroElision };
        }
      }
      if (oldest.writesFlags) {
        if (oldest.writesFlags === 'CF' || oldest.writesFlags === 'ALL') {
          this.rrf.CF = `ROB#${oldest.seq}`;
          if (this.rat.CF.tag === oldest.tag) this.rat.CF = { inRob: false, tag: null };
        }
        if (oldest.writesFlags === 'OSZAP' || oldest.writesFlags === 'ALL') {
          this.rrf.OSZAP = `ROB#${oldest.seq}`;
          if (this.rat.OSZAP.tag === oldest.tag) this.rat.OSZAP = { inRob: false, tag: null };
        }
      }
      cycEvents.push(`Retire u${oldest.seq} (${oldest.asm})`);
    }
    if (this.done) {
      this._recordCycle(cycEvents);
      return this.snapshot();
    }

    // 2. Stage 33+/81-83: Advance Execution & Writeback Broadcast (WB_LANES)
    const wbReady = [];
    for (const u of this.rob) {
      if (u.state === 'EXEC') {
        if (u.portBusyRem > 0) u.portBusyRem--;
        u.execRem--;
        if (u.execRem <= 0) wbReady.push(u);
      }
    }
    // Arbitrate up to WB_LANES writeback buses (oldest first)
    wbReady.sort((a, b) => a.seq - b.seq);
    const wbNow = wbReady.slice(0, this.prof.wbLanes);
    for (const u of wbNow) {
      u.state = 'WB';
      u.wbCycle = this.cycle;
      // Check if an older ROB entry hasn't finished yet -> true OoO completion!
      if (this.rob.some((o) => o.seq < u.seq && o.state !== 'WB' && o.state !== 'RETIRED')) {
        this.stats.oooOutOfOrderCompletions++;
      }
      cycEvents.push(`WB u${u.seq} (${u.assignedPort}) → ROB[0x${u.robSlot.toString(16)}]`);

      // Branch misprediction detected at execution writeback (JEU Stage 33/83)
      if (u.mispredict) {
        let flushedCount = 0;
        const keep = [];
        for (const r of this.rob) {
          if (r.seq > u.seq) {
            r.state = 'FLUSHED';
            flushedCount++;
            this.stats.flushed++;
          } else {
            keep.push(r);
          }
        }
        this.rob = keep;
        this.rs = this.rs.filter((e) => e.seq <= u.seq);
        // Restore RAT to checkpoint at branch u
        for (const k of Object.keys(this.rat)) {
          if (this.rat[k].tag && this.rat[k].tag > u.tag) {
            this.rat[k] = { inRob: false, tag: null, width: 32, hi24Zero: false };
          }
        }
        this.nextFetchIdx = this.queue.length; // redirect halted wrong path
        this.recovered = true;
        cycEvents.push(`JEU 抓到分支预测失误 u${u.seq}! recovery_cutoff 截断并冲刷 ${flushedCount} 条错路径 µop`);
      }
    }

    // 3. Stage 31-32: RS Age-Ordered Selection (rs_scheduler.sv)
    const portsBusy = new Set(this.rob.filter((u) => u.state === 'EXEC' && u.portBusyRem > 0).map((u) => u.assignedPort));
    const readyByPort = {};
    for (const u of this.rs) {
      // Check if all dependencies have reached WB or RETIRED
      const depsClear = u.deps.every((depTag) => {
        const prod = this.queue.find((q) => q.tag === depTag);
        return !prod || prod.state === 'WB' || prod.state === 'RETIRED';
      });
      u.ready = depsClear;
      if (depsClear) {
        const p = this._resolvePort(u);
        if (!readyByPort[p]) readyByPort[p] = [];
        readyByPort[p].push(u);
      }
    }

    // In-order machine blocks dispatch if any instruction is currently executing!
    const inOrderBlocked = this.prof.id === 'INORDER' && this.rob.some((r) => r.state === 'EXEC');
    if (!inOrderBlocked) {
      const toDispatch = [];
      for (const [port, list] of Object.entries(readyByPort)) {
        if (portsBusy.has(port)) continue;
        // rs_scheduler.sv: highest saturating age (0..8), tie-break circular from priorityStart
        list.sort((a, b) => b.rsAge - a.rsAge || ((a.rsSlot - this.priorityStart + this.prof.ns) % this.prof.ns) - ((b.rsSlot - this.priorityStart + this.prof.ns) % this.prof.ns));
        toDispatch.push({ entry: list[0], port });
      }
      for (const { entry, port } of toDispatch) {
        this.rs = this.rs.filter((x) => x !== entry);
        entry.state = 'EXEC';
        entry.assignedPort = port;
        entry.execStartCycle = this.cycle;
        entry.execRem = entry.lat;
        entry.portBusyRem = this.prof.id === 'INORDER' ? entry.lat : 1;
        this.priorityStart = ((entry.rsSlot >> 2) * 4) % this.prof.ns;
        cycEvents.push(`Dispatch u${entry.seq} → ${port} (age=${entry.rsAge}, lat=${entry.lat}c)`);
      }
    }

    // 4. Stage 21-22: RAT Rename & ROB/RS Allocation (up to renameLanes)
    let admittedThisCycle = 0;
    while (admittedThisCycle < this.prof.renameLanes && this.nextFetchIdx < this.queue.length) {
      if (this.rob.length >= this.prof.nr || this.rs.length >= this.prof.ns) break;
      if (this.prof.id === 'INORDER' && this.rob.length >= 1) break;
      const u = this.queue[this.nextFetchIdx];

      // Check RAT partial-reg stall & deps
      const deps = [];
      let stall = null;
      if (u.srcA) {
        const rA = this._canReadReg(u.srcA, u.srcAW || 32);
        if (!rA.ok) stall = rA.reason;
        else if (rA.depTag) deps.push(rA.depTag);
      }
      if (!stall && u.srcB) {
        const rB = this._canReadReg(u.srcB, u.srcBW || 32);
        if (!rB.ok) stall = rB.reason;
        else if (rB.depTag && !deps.includes(rB.depTag)) deps.push(rB.depTag);
      }
      if (!stall && u.readsFlags) {
        const rF = this._canReadFlags(u.readsFlags);
        if (!this.opts.splitFlags && this.rat.OSZAP.inRob && u.readsFlags === 'CF') {
          this.stats.flagFalseStalls++;
        }
        for (const dt of rF.depTags) {
          if (!deps.includes(dt)) deps.push(dt);
        }
      }

      if (stall) {
        u.stallReason = stall;
        this.stats.partialRegStalls++;
        cycEvents.push(`RAT Stall u${u.seq}: ${stall}`);
        break; // In-order front end stalls behind partial-reg hazard until producer retires!
      }

      // Admit to ROB & RS!
      u.stallReason = null;
      u.state = 'RS';
      u.deps = deps;
      u.issueCycle = this.cycle;
      u.rsSlot = this.rs.length;
      u.rsAge = 0;

      // Update saturating age on existing RS residents (rs_scheduler.sv: age <= age < 8 ? age + 1 : 8)
      for (const resident of this.rs) {
        if (resident.rsAge < 8) resident.rsAge++;
      }

      // Update RAT mapping for destination & flags
      if (u.dst) {
        const prevZero = this.rat[u.dst]?.hi24Zero || false;
        const canPromote = this.opts.enableZeroElision && u.zextZero && (u.dstW === 32 || prevZero);
        this.rat[u.dst] = {
          inRob: true,
          tag: u.tag,
          width: canPromote ? 32 : (u.dstW || 32),
          hi24Zero: !!(u.zextZero && (u.dstW === 32 || prevZero)),
        };
      }
      if (u.writesFlags) {
        if (u.writesFlags === 'CF' || u.writesFlags === 'ALL') {
          this.rat.CF = { inRob: true, tag: u.tag };
        }
        if (u.writesFlags === 'OSZAP' || u.writesFlags === 'ALL') {
          this.rat.OSZAP = { inRob: true, tag: u.tag };
        }
      }

      this.rob.push(u);
      this.rs.push(u);
      this.nextFetchIdx++;
      admittedThisCycle++;
      cycEvents.push(`Rename u${u.seq} → ROB${u.robSlot} (deps=[${deps.map((t) => 'u' + (t - 0x0010 + 1)).join(',')}])`);
    }

    if (this.nextFetchIdx >= this.queue.length && this.rob.length === 0 && !this.done) {
      this.done = true;
      this.haltReason = `全部 ${this.stats.retired} 条 µop 退休完成 (总耗时 ${this.cycle} 拍, IPC=${(this.stats.retired / this.cycle).toFixed(2)})`;
    }
    this._recordCycle(cycEvents);
    return this.snapshot();
  }

  runToEnd(maxCycles = 120) {
    while (!this.done && this.cycle < maxCycles) this.step();
    return this.snapshot();
  }

  _recordCycle(cycEvents) {
    this.events.push({ cycle: this.cycle, logs: cycEvents });
    this.timeline.push({
      cycle: this.cycle,
      states: this.queue.map((u) => ({ seq: u.seq, state: u.state, port: u.assignedPort })),
    });
  }

  snapshot() {
    return {
      cycle: this.cycle,
      done: this.done,
      recovered: this.recovered,
      haltReason: this.haltReason,
      profile: this.prof,
      rat: structuredClone(this.rat),
      rrf: structuredClone(this.rrf),
      rob: this.rob.map((u) => ({ seq: u.seq, asm: u.asm, tag: u.tag, robSlot: u.robSlot, state: u.state, assignedPort: u.assignedPort, execRem: u.execRem, fault: u.fault })),
      rs: this.rs.map((u) => ({ seq: u.seq, asm: u.asm, rsAge: u.rsAge, ready: u.ready, deps: u.deps })),
      queue: this.queue.map((u) => ({ ...u })),
      events: this.events.slice(-8),
      timeline: this.timeline,
      stats: { ...this.stats, ipc: this.cycle ? +(this.stats.retired / this.cycle).toFixed(2) : 0 },
    };
  }
}

// =========================================================================
// M3: z86-dbg Live On-Chip Debugger (BUFGCE freeze + AXI4 drain, 470 LUTs)
// =========================================================================
export function evalZ86DbgCommand(cmdStr, simSnap) {
  const cmd = cmdStr.trim().toLowerCase();
  const top = simSnap || new Z86CoreSim('falseDep', 'FULL').runToEnd(6);
  const active = top.rob.length ? top.rob[0] : top.queue[top.queue.length - 1];
  const ipHex = (0xc0104000 + (active ? active.seq * 4 : 0)).toString(16);

  if (cmd === 'z86-dbg halt' || cmd === 'halt') {
    return [
      `[z86-dbg] AXI4 drain: 0 in-flight DRAM bursts -> bus idle`,
      `[z86-dbg] BUFGCE root clock gated in 1 cycle (470 LUTs / 0.2% ZCU104, 0ps critical-path penalty)`,
      `HALTED at CS:EIP = 0008:${ipHex} (cycle ${top.cycle}, ROB used ${top.rob.length}/${top.profile.nr})`,
    ];
  }
  if (cmd === 'z86-dbg regs' || cmd === 'regs') {
    return [
      `EAX=${top.rrf.EAX}  EBX=${top.rrf.EBX}  ECX=${top.rrf.ECX}  EDX=${top.rrf.EDX}`,
      `ESI=${top.rrf.ESI}  EDI=${top.rrf.EDI}  EIP=0x${ipHex}  EFLAGS=0x00000246 (CF=${top.rrf.CF}, OSZAP=${top.rrf.OSZAP})`,
      `CR0=0x80000011 (PE+PG)  CR3=0x01a40000  CS=0x0008 (32-bit flat)`,
    ];
  }
  if (cmd === 'z86-dbg pipe' || cmd === 'pipe') {
    return [
      `IFU: stream_buf=32/48B  BTB=2048x4w  Gshare=8192x11b  Stall=0`,
      `ROB: used=${top.rob.length}/${top.profile.nr}  RS=${top.rs.length}/${top.profile.ns}  L1D=16K VIPT  L2=512K URAM`,
      `Active ROB head: ${top.rob.length ? `u${top.rob[0].seq} [${top.rob[0].state}] ${top.rob[0].asm}` : 'IDLE (all retired)'}`,
    ];
  }
  if (cmd.startsWith('z86-dbg trace') || cmd.startsWith('trace')) {
    const lines = top.queue.slice(-6).map((u) => {
      const st = u.state === 'RETIRED' ? 'RET' : u.state === 'FLUSHED' ? 'FLS' : u.state;
      return `  [slot=0x${u.robSlot.toString(16).padStart(2, '0')}] 0008:${(0xc0104000 + u.seq * 4).toString(16)}  ${st.padEnd(7)} ${u.asm}`;
    });
    return [`[512-entry BRAM retire ring]`, ...lines];
  }
  if (cmd.startsWith('z86-dbg bp') || cmd.startsWith('bp')) {
    return [`HW Breakpoint #0 armed at CS:EIP = 0008:fe546654 (exact stage-93 retire match)`];
  }
  if (cmd.startsWith('z86-dbg watchdog') || cmd.startsWith('watchdog')) {
    return [`Watchdog armed: threshold=50,000,000 cycles, ign_hlt=1 (catches live VGA.DLL BTB deadlock)`];
  }
  return [
    `可用命令: z86-dbg halt | z86-dbg regs | z86-dbg pipe | z86-dbg trace 32 | z86-dbg bp 0 0008:fe546654 | z86-dbg watchdog 50000000`,
  ];
}

// =========================================================================
// M4: 86-bit Internal x87 Packet Codec & Radix-128 3-DSP FDIV
// Exact BigInt port of rtl/z86_pkg.sv:fp_unpack_ext80 / fp_pack_ext80
// =========================================================================
export function doubleToExt80(val) {
  if (Number.isNaN(val)) return 0x7fffc000000000000000n;
  if (val === 0) return Object.is(val, -0) ? (1n << 79n) : 0n;
  const buf = new ArrayBuffer(8);
  const dv = new DataView(buf);
  dv.setFloat64(0, val, false);
  const u64 = dv.getBigUint64(0, false);
  const sign = (u64 >> 63n) & 1n;
  const exp11 = (u64 >> 52n) & 0x7ffn;
  const frac52 = u64 & ((1n << 52n) - 1n);

  if (exp11 === 0x7ffn) {
    // Inf
    return (sign << 79n) | (0x7fffn << 64n) | (1n << 63n);
  }
  if (exp11 === 0n) {
    // Subnormal double -> normalize into 80-bit normal!
    let m = frac52;
    let e = 1 - 1023 + 16383 - 52;
    while ((m & (1n << 63n)) === 0n && m !== 0n) {
      m <<= 1n;
      e--;
    }
    const exp15 = BigInt(e) & 0x7fffn;
    return (sign << 79n) | (exp15 << 64n) | m;
  }
  const exp15 = exp11 - 1023n + 16383n;
  const m64 = (1n << 63n) | (frac52 << 11n); // Explicit J-bit = 1 at bit 63
  return (sign << 79n) | (exp15 << 64n) | m64;
}

export function fpUnpackExt80(ext80) {
  const v = BigInt(ext80) & ((1n << 80n) - 1n);
  const exp15 = (v >> 64n) & 0x7fffn;
  const m64 = v & ((1n << 64n) - 1n);
  const sign = Number((v >> 79n) & 1n);
  const exp17 = exp15 === 0n ? 0n : exp15 === 0x7fffn ? 0x1ffffn : exp15 + 0x0c000n;
  const dtype = Number((m64 >> 61n) & 0x7n); // {overflow=0, J-bit=m64[63], quiet=m64[62], m64[61]}
  const data = (m64 & ((1n << 61n) - 1n)) << 3n; // 3 TRUNC67 guard bits in [2:0]

  let fpClass = 'special';
  if ((dtype & 0x8) !== 0) fpClass = 'special';
  else if (exp17 === 0n && m64 === 0n) fpClass = 'zero';
  else if (exp17 >= 0x0c001n && exp17 <= 0x13ffen && (dtype & 0x4) !== 0) fpClass = 'normal';

  return {
    ext80Hex: '0x' + v.toString(16).padStart(20, '0'),
    sign,
    exp15: Number(exp15),
    exp17: Number(exp17),
    exp17Hex: '0x' + exp17.toString(16).padStart(5, '0'),
    dtype,
    jBit: (dtype >> 2) & 1,
    quietBit: (dtype >> 1) & 1,
    guard3: Number(data & 7n),
    dataHex: '0x' + data.toString(16).padStart(16, '0'),
    fpClass,
  };
}

export function fpPackExt80(pkt) {
  const sign = BigInt(pkt.sign ? 1 : 0);
  const exp17 = BigInt(pkt.exp17);
  const dtype = BigInt(pkt.dtype & 0x7);
  const data = BigInt(pkt.dataHex);
  const exp15 = exp17 === 0n ? 0n : exp17 === 0x1ffffn ? 0x7fffn : (exp17 - 0x0c000n) & 0x7fffn;
  return (sign << 79n) | (exp15 << 64n) | (dtype << 61n) | ((data >> 3n) & ((1n << 61n) - 1n));
}

export function simulateRadix128Fdiv(profileId = 'FULL') {
  // FULL: 3 FPGA DSP48E2 blocks retire 7 quotient bits/cycle (setup 2c + 10 iter + 1 round = 13c vs PPro 38c)
  // LITE: compact Radix-2 (1 bit/cycle) -> ~71 cycles
  const bitsPerClk = profileId === 'LITE' ? 1 : 7;
  const totalBits = 68;
  const steps = [];
  let retired = 0;
  let clk = 1;
  steps.push({ clk: clk++, phase: 'PRE_NORM', bits: 0, note: '指数对齐 + 非规约/零值检测' });
  steps.push({ clk: clk++, phase: 'RECIP_LUT', bits: 0, note: 'DSP 乘法倒数初值猜测' });
  while (retired < totalBits) {
    retired = Math.min(totalBits, retired + bitsPerClk);
    steps.push({ clk: clk++, phase: bitsPerClk === 7 ? 'RADIX128_3DSP' : 'RADIX2_COMPACT', bits: retired, note: `退位 +${bitsPerClk}b (${retired}/${totalBits}b)` });
  }
  steps.push({ clk: clk++, phase: 'ROUND_TRUNC67', bits: totalBits, note: '3-bit guard 舍入回写 86-bit 包' });
  return {
    profileId,
    bitsPerClk,
    z86Cycles: steps.length,
    pproCycles: 38,
    speedupVsPPro: +(38 / steps.length).toFixed(2),
    steps,
  };
}
