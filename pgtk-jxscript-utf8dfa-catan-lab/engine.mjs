// Pure data, verification, and simulation engine for Lab 85 (2026-12-08 09:00 JST)
// M1: freshtonic/pgtk (Pure Rust PostgreSQL 14-19 Parser & Type Checker)
// M2: jaxcore/jxscript (QuickJS-NG fork 99.996% Test262 & 5-Idiom ARM64 JIT Audit)
// M3: orlp "A Better UTF-8 Automaton" (32-bit Z3 Shift-DFA vs M5 Max NEON)
// M4: jvstokes/catan Custom Metal Kernels (M5 Max GPU) + 09:00 Geek Street Radar

// --- M1: freshtonic/pgtk Empirical Probes & Version Gate Simulation ---

export const PGTK_BENCH = Object.freeze({
  usPerQuery: 15.0,
  totalMs1000: 14.96,
  summary: "1,000 次递归 CTE 解析+PG17类型推导仅 14.96 ms (15.0 µs/次)",
  offlineTestsPassed: 238, // pgtk-catalog 111 + pgtk-sql 97 + pgtk-analyze 30 (excl. 1 live oracle test)
});

export const PGTK_PROBES = Object.freeze([
  {
    id: "recursive_cte",
    featured: true,
    label: "递归 CTE 类型推导",
    btnLabel: "WITH RECURSIVE",
    sql: "WITH RECURSIVE t(n) AS (VALUES (1) UNION ALL SELECT n+1 FROM t WHERE n < 10) SELECT sum(n) FROM t",
    minMajor: 14,
    minConstruct: "baseline PG14",
    status: "OK",
    resultShort: "cols=[sum:int8] params=[]",
    note: "无需真实数据库进程，15.0 µs 完成递归 CTE 自引用定型与 sum(int4)→int8 提升。",
  },
  {
    id: "param_infer",
    featured: true,
    label: "占位符 $n 参数反推",
    btnLabel: "$1/$2/$3 占位符",
    sql: "SELECT $1 + 1 AS a, sin($2) AS b, $3 || 'x' AS c",
    minMajor: 14,
    minConstruct: "baseline PG14",
    status: "OK",
    resultShort: "cols=[a:int4, b:float8, c:text] params=[int4, float8, text]",
    note: "从运算符与函数重载精准反推出 $1=int4, $2=float8, $3=text，等价服务器 Describe 消息。",
  },
  {
    id: "coalesce_promo",
    featured: false,
    label: "COALESCE 类型提升",
    sql: "SELECT COALESCE(NULL, 1, 2.5) AS promo, NULLIF(1, 2) AS nf",
    minMajor: 14,
    minConstruct: "baseline PG14",
    status: "OK",
    resultShort: "cols=[promo:numeric, nf:int4]",
    note: "严格执行 PG select_common_type 规则：unknown+int4+numeric 收敛为 numeric。",
  },
  {
    id: "pg16_unaliased_subq",
    featured: true,
    label: "PG16 免别名子查询",
    btnLabel: "PG16 免别名子查询",
    sql: "SELECT * FROM (SELECT 1 AS x)",
    minMajor: 16,
    minConstruct: "ParenQueryRef.alias",
    pgBelowMsg: "42601: subquery in FROM must have an alias",
    status: "OK",
    resultShort: "cols=[x:int4]",
    note: "TargetVersion 设为 PG14/15 时提前拦截报 42601，PG16+ 放行推导 cols=[x:int4]。",
  },
  {
    id: "pg17_json_table",
    featured: true,
    label: "PG17 JSON_TABLE",
    btnLabel: "PG17 JSON_TABLE",
    sql: "SELECT * FROM JSON_TABLE('{\"a\":1}', '$' COLUMNS (a int PATH '$.a')) AS jt",
    minMajor: 17,
    minConstruct: "SimpleTableRef::JsonTable",
    pgBelowMsg: "syntax error at or near \"JSON_TABLE\"",
    status: "OK",
    resultShort: "cols=[a:int4]",
    note: "解析并提取 JSON_TABLE COLUMNS 定义列类型 a:int4；对 PG<=16 准确报错拒绝。",
  },
  {
    id: "pg18_returning_old_new",
    featured: true,
    label: "PG18 RETURNING OLD/NEW 盲区",
    btnLabel: "PG18 RETURNING OLD/NEW",
    sql: "UPDATE pg_class SET relname = 'x' WHERE false RETURNING OLD.relname, NEW.relname",
    minMajor: 18,
    minConstruct: "PG18 implicit OLD/NEW RTE (vs RETURNING WITH)",
    status: "DIAG",
    resultShort: "42P01 missing FROM-clause entry for table \"old\"",
    note: "实测抓出边界：带显式 RETURNING WITH (OLD AS o) 报 UNSUPPORTED，而不写 WITH 直接用 PG18 默认 OLD/NEW 时 pgtk-analyze 尚未注入虚拟表而误报 42P01！",
  },
  {
    id: "pg19_alter_constraint",
    featured: false,
    label: "PG18/19 ALTER CONSTRAINT NOT ENFORCED",
    sql: "ALTER TABLE t ALTER CONSTRAINT c NOT ENFORCED",
    minMajor: 18,
    minConstruct: "AlterConstraintAttr::NotEnforced",
    status: "UTILITY",
    resultShort: "PARSE_OK (PG18+), UTILITY (untyped)",
    note: "紧跟最新 PG18/19 语法（Lobsters #12 刚讨论的 NOT ENFORCED），DDL 归为 UTILITY 语句放行。",
  },
  {
    id: "adr0002_bad_int",
    featured: true,
    label: "ADR-0002 818 已知分歧实锤",
    btnLabel: "ADR-0002 'abc'::int4",
    sql: "SELECT 'abc'::int4 AS bad_lit, 'not-a-date'::date AS bad_date",
    minMajor: 14,
    minConstruct: "baseline PG14",
    status: "OK",
    resultShort: "cols=[bad_lit:int4, bad_date:date] (默认放行!)",
    litErrShort: "22P02 invalid input syntax for type integer: \"abc\"",
    note: "README 提及的 818 条已知分歧主因：pgtk 默认不运行 int4in/date_in 输入解析器，仅当调用方传入 LiteralValidator 才拦截。",
  },
  {
    id: "typo_pg_class",
    featured: false,
    label: "系统表拼写纠错",
    sql: "SELECT relnmae FROM pg_class",
    minMajor: 14,
    minConstruct: "baseline PG14",
    status: "DIAG",
    resultShort: "42703 column \"relnmae\" does not exist (help: did you mean `relname`?)",
    note: "内置 PG17 system catalog 直接查 pg_class 全部列，通过编辑距离提示 `relname`。",
  },
]);

export function simulatePgtkAnalysis(queryId, targetMajor = 17, literalValidatorOn = false) {
  const probe = PGTK_PROBES.find((p) => p.id === queryId) || PGTK_PROBES[0];
  if (probe.pgBelowMsg && targetMajor < probe.minMajor) {
    return {
      ...probe,
      finalStatus: "REJECTED_BY_TARGET_VERSION",
      finalDetail: `PostgreSQL ${targetMajor} error: ${probe.pgBelowMsg}`,
    };
  }
  if (probe.id === "adr0002_bad_int" && literalValidatorOn) {
    return {
      ...probe,
      finalStatus: "DIAG_BY_LITERAL_VALIDATOR",
      finalDetail: probe.litErrShort,
    };
  }
  return {
    ...probe,
    finalStatus: probe.status,
    finalDetail: probe.resultShort,
  };
}

// --- M2: JXScript Benchmark & JIT Audit Data ---

export const JX_OFFICIAL_BENCH = Object.freeze([
  { id: "constant-call", label: "constant-call (return 42)", jitOff: 63374250, jitOn: 71834479, ratio: 1.133, nativePerBatch: 1024000, coldUs: "3 / 10" },
  { id: "sum-64", label: "sum-64 (for i<64 s+=i)", jitOff: 1688637, jitOn: 32064257, ratio: 18.988, nativePerBatch: 65613, coldUs: "1 / 10" },
  { id: "property-read", label: "property-read (p.x+p.y)", jitOff: 45722527, jitOn: 63284101, ratio: 1.384, nativePerBatch: 1024000, coldUs: "1 / 8.5" },
  { id: "method-call", label: "method-call (p.total())", jitOff: 25297383, jitOn: 55193301, ratio: 2.182, nativePerBatch: 1024000, coldUs: "1 / 13.5" },
  { id: "latin1-encode", label: "latin1-encode (HTTP header)", jitOff: 290869, jitOn: 1262950, ratio: 4.342, nativePerBatch: 64000, coldUs: "11 / 18.5" },
]);

export const JX_PERTURB_SCENARIOS = Object.freeze([
  {
    id: "sum_idiom",
    title: "命中模板: sum-64 标准累加",
    code: "function fSum64() { let s = 0; for (let i = 0; i < 64; ++i) s += i; return s; }",
    jitHit: true,
    kind: "JX_JIT_SUM_LITERAL",
    location: "quickjs.c:19074 (js_jit_match_sum) & jit/backend-macos.c:11",
    jxInterpOps: 1724138,
    jxJitOps: 25000000,
    node24Ops: 66666667,
    verdict: "精确命中 43..45 字节指纹 -> 发射 ARM64 5 指令 loop (add/cmp/b.lt/ret)，14.5× 提速。",
  },
  {
    id: "sum_step2",
    title: "扰动退回: 步长改为 i += 2",
    code: "function fSum64Step2() { let s = 0; for (let i = 0; i < 64; i += 2) s += i; return s; }",
    jitHit: false,
    kind: "INTERPRETER_FALLBACK",
    location: "quickjs.c:19113 (requires OP_post_inc or OP_inc+OP_dup)",
    jxInterpOps: 2597403,
    jxJitOps: 2469136,
    node24Ops: 100000000,
    verdict: "只因增量不是 ++i/i++，字节码长度与模板不符，JIT 当场零命中退回解释器（反跌至 0.95×）。",
  },
  {
    id: "const_i16",
    title: "常量超界: return 200 (>127)",
    code: "function fConst9() { return 200; } // vs return 42 (i8)",
    jitHit: false,
    kind: "INTERPRETER_FALLBACK",
    location: "quickjs.c:19397 (bc[0] == OP_push_i8 && len == 3)",
    jxInterpOps: 38461538,
    jxJitOps: 38461538,
    node24Ops: 500000000,
    verdict: "128..32767 在 QuickJS 编码为 OP_push_i16，不匹配 OP_push_i8，直接错过 JX_JIT_CONSTANT。",
  },
  {
    id: "class_method",
    title: "ES6 类方法: class Point.total()",
    code: "class ClsPoint { constructor(x,y){this.x=x;this.y=y;} total(){return this.x+this.y;} }",
    jitHit: false,
    kind: "INTERPRETER_FALLBACK",
    location: "quickjs.c:19206 (js_jit_own_field 仅查自有属性, 不走原型链)",
    jxInterpOps: 20408163,
    jxJitOps: 21739130,
    node24Ops: 333333333,
    verdict: "只有对象字面量自有方法 { total() { return this.x + this.y; } } 才能进 JIT；ES6 class 原型方法全退回解释器。",
  },
  {
    id: "latin1_loop",
    title: "Latin-1 HTTP Header 编码器",
    code: "function enc(str, out) { for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 255; return out; }",
    jitHit: true,
    kind: "JX_JIT_LATIN1",
    location: "quickjs.c:19300 (js_jit_match_latin1) & backend-macos.c:34",
    jxInterpOps: 410256,
    jxJitOps: 5333333,
    node24Ops: 12800000,
    verdict: "严守 new Array(str.length) + 未篡改 Array.prototype 守卫，ARM64 汇编 stp 直写 JSValue 槽位，实测提速 13.0×！",
  },
  {
    id: "jit_cap_8",
    title: "映射上限: JIT_MAX_LIVE_MAPPINGS = 8",
    code: "const fns = Array.from({length: 12}, (_, k) => new Function(`return ${k+1};`));",
    jitHit: false,
    kind: "CAP_EXHAUSTED",
    location: "quickjs.c:19069 (#define JIT_MAX_LIVE_MAPPINGS 8) & backend-macos.c:52",
    jxInterpOps: 32258065,
    jxJitOps: 38461538,
    node24Ops: 333333333,
    verdict: "每个 JIT 函数单独 mmap(MAP_JIT) 占一整页 16 KiB，第 9 个起达上限静默放弃编译！",
  },
]);

export function classifyJxIdiom(opts) {
  const { kind, step = 1, value = 42, ownProp = true, liveMappings = 0 } = opts;
  if (liveMappings >= 8) {
    return {
      matched: false,
      template: "NONE",
      reason: `liveMappings=${liveMappings} 已触及 JIT_MAX_LIVE_MAPPINGS=8 上限 (quickjs.c:19069)，拒绝继续 mmap(MAP_JIT)。`,
      asm: "(fallback to QuickJS bytecode interpreter)",
    };
  }
  if (kind === "constant") {
    const ok = Number.isInteger(value) && value >= -128 && value <= 127;
    return ok
      ? {
          matched: true,
          template: "JX_JIT_CONSTANT",
          reason: `字节码长度 3 且为 OP_push_i8 (${value}) + OP_return，编码进 ARM64 MOVZ/MOVN。`,
          asm: value < 0
            ? `0x${((0x12800000 | ((~value & 0xffff) << 5)) >>> 0).toString(16)}  // movn w0, #${~value & 0xffff}\n0xd65f03c0  // ret`
            : `0x${((0x52800000 | ((value & 0xffff) << 5)) >>> 0).toString(16)}  // movz w0, #${value}\n0xd65f03c0  // ret`,
        }
      : {
          matched: false,
          template: "NONE",
          reason: `常量 ${value} 超出 [-128, 127] (QuickJS 使用 OP_push_i16/i32)，js_jit_compile 仅认 OP_push_i8。`,
          asm: "(interpreter OP_push_i16 / OP_push_i32)",
        };
  }
  if (kind === "sum") {
    if (step !== 1) {
      return {
        matched: false,
        template: "NONE",
        reason: `步长 step=${step} != 1，不匹配 memcmp(bc, init/body) 字节码指纹 (quickjs.c:19090)。`,
        asm: "(interpreter loop)",
      };
    }
    const safeLimit = Math.min(Math.max(0, value), 65536);
    const overflowResume = value > 65536;
    return {
      matched: true,
      template: "JX_JIT_SUM_ARG",
      reason: overflowResume
        ? `命中 sum_loop；n=${value} > 65536 会溢出 int32，运行到 safe_limit=65536 (sum=2,147,450,880) 后无缝回写 var_buf 交解释器算成 float64。`
        : `命中 sum_loop；在 safe_limit=${safeLimit} 内以每次 64 步进入原生循环。`,
      asm: "0x0b010000  // add w0, w0, w1\n0x11000421  // add w1, w1, #1\n0x6b02003f  // cmp w1, w2\n0x54ffffab  // b.lt -12\n0xd65f03c0  // ret",
    };
  }
  if (kind === "method") {
    return ownProp
      ? {
          matched: true,
          template: "JX_JIT_METHOD",
          reason: "receiver 为普通对象且 method/x/y 均为自有数据属性 + JS_TAG_INT，执行 ldrsw+add。",
          asm: "0xb9800000  // ldrsw x0, [x0]\n0xb9800021  // ldrsw x1, [x1]\n0x8b010000  // add x0, x0, x1\n0xd65f03c0  // ret",
        }
      : {
          matched: false,
          template: "NONE",
          reason: "方法或字段挂在原型链 / ES6 class prototype 上，js_jit_own_field 仅查 obj->shape 自有属性，未命中。",
          asm: "(interpreter OP_call_method)",
        };
  }
  return {
    matched: true,
    template: "JX_JIT_LATIN1",
    reason: "仅当 out 为空洞快数组 (count==0, length==str.length<=16384) 且 Array.prototype 未被修改时命中。",
    asm: "0x39400004  // ldrb w4, [x0]\n0x8b030000  // add x0, x0, x3\n0xa8817c24  // stp x4, xzr, [x1], #16\n0x71000442  // subs w2, w2, #1\n0x54ffff81  // b.ne -16\n0xd65f03c0  // ret",
  };
}

// --- M3: orlp "A Better UTF-8 Automaton" (32-bit Z3 Shift-DFA) ---

export const UTF8_ORLP_DFA_ACCEPT = 2;
export const UTF8_ORLP_DFA_SYNC = 16;
export const UTF8_ORLP_ERR_MASK = 0x4459a285;
export const UTF8_ORLP_PARTIAL_MASK = 0x92283845;

export const UTF8_ORLP_STATE_NAMES = Object.freeze({
  0: "3/4",
  2: "ACC",
  7: "1/3",
  9: "1/4",
  13: "1/2",
  15: "2/4",
  16: "SYNC",
  19: "ED",
  20: "F4",
  22: "E0",
  26: "F0",
  30: "2/3",
});

export function orlpWordForByte(b) {
  if (b <= 0x7f) return 0xcae2bb8a;
  if (b <= 0x8f) return 0xaef05f22;
  if (b <= 0x9f) return 0xbff05f22;
  if (b <= 0xbf) return 0xbf905f22;
  if (b <= 0xc1 || b >= 0xf5) return 0xc6318cbb;
  if (b <= 0xdf) return 0xcb8dc637;
  if (b === 0xe0) return 0xc6565dd9;
  if (b <= 0xec || b === 0xee || b === 0xef) return 0xc8c7771d;
  if (b === 0xed) return 0xc63318cc;
  if (b === 0xf0) return 0xcbbaeeeb;
  if (b <= 0xf3) return 0xc8c97725;
  return 0xc6546551; // 0xf4
}

export function orlpStep(s, b) {
  return orlpWordForByte(b) >>> (s & 31);
}

export function orlpIsError(s) {
  return !((UTF8_ORLP_ERR_MASK >>> (s & 31)) & 1);
}

export function orlpPartial(s) {
  return (UTF8_ORLP_PARTIAL_MASK >>> ((s + 12) & 31)) & 3;
}

export function traceOrlpUtf8(bytes) {
  let s = UTF8_ORLP_DFA_ACCEPT;
  const steps = [];
  let i = 0;
  for (; i < bytes.length; i++) {
    const b = bytes[i] & 0xff;
    const t = orlpStep(s, b);
    const err = orlpIsError(t);
    const sId = s & 31;
    const tId = t & 31;
    steps.push({
      idx: i,
      byteHex: b.toString(16).padStart(2, "0").toUpperCase(),
      fromId: sId,
      fromName: UTF8_ORLP_STATE_NAMES[sId] || `ERR(${sId})`,
      wordHex: (orlpWordForByte(b) >>> 0).toString(16).padStart(8, "0"),
      toId: tId,
      toName: err ? `ERR(${tId})` : UTF8_ORLP_STATE_NAMES[tId],
      error: err,
    });
    if (err) break;
    s = t;
  }
  const part = orlpPartial(s);
  const validUpTo = i - part;
  return {
    steps,
    consumedBytes: i,
    lastValidStateId: s & 31,
    lastValidStateName: UTF8_ORLP_STATE_NAMES[s & 31] || "ERR",
    partialBytes: part,
    validUpTo,
    isAllValid: i === bytes.length && part === 0,
  };
}

export function parseHexOrTextToBytes(input, mode = "auto") {
  const trimmed = input.trim();
  if (mode === "hex" || (mode === "auto" && /^([0-9a-fA-F]{2}[\s,;]*)+$/.test(trimmed))) {
    return trimmed
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map((h) => parseInt(h, 16) & 0xff);
  }
  return Array.from(new TextEncoder().encode(input));
}

export const UTF8_M5_BENCH = Object.freeze([
  { algo: "1. Bjoern Hoehrmann DFA", asciiGbps: 4.10, cjkGbps: 2.83, mixGbps: 3.56, note: "256+108B 查表 · 状态严格串行" },
  { algo: "2. orlp Shift-DFA (1-way)", asciiGbps: 3.53, cjkGbps: 3.61, mixGbps: 3.67, note: "1 KiB u32 表 · 单步移位 lsr" },
  { algo: "3. orlp Shift-DFA (2-way ILP)", asciiGbps: 6.29, cjkGbps: 6.36, mixGbps: 6.38, note: "4B 重叠 + SYNC 同步 · CJK 2.25× vs BH" },
  { algo: "4. orlp 4-way + SWAR ASCII", asciiGbps: 111.06, cjkGbps: 5.19, mixGbps: 4.90, note: "64B 0x80 掩码快路径 · ASCII 飙 111 GB/s" },
  { algo: "5. ARM64 NEON Lemire SIMD", asciiGbps: 34.43, cjkGbps: 13.77, mixGbps: 14.70, note: "vqtbl1q_u8 向量查表 · CJK 仅慢 2.17× vs 2-way" },
]);

export const UTF8_PRESETS = Object.freeze([
  { id: "cjk_valid", label: "合法中文+Emoji", mode: "text", input: "彩虹猫🌈UTF8" },
  { id: "overlong_c0", label: "Overlong C0 AF (非法)", mode: "hex", input: "41 C0 AF 42" },
  { id: "overlong_e0", label: "Overlong E0 80 80 (非法)", mode: "hex", input: "E4 B8 AD E0 80 80" },
  { id: "surrogate_ed", label: "UTF-16 代理对 ED A0 80 (非法)", mode: "hex", input: "ED A0 80" },
  { id: "too_large_f4", label: "越界 >U+10FFFF F4 90 80 80", mode: "hex", input: "F4 90 80 80" },
  { id: "truncated_tail", label: "末尾截断 E4 B8 (测试 partial=2)", mode: "hex", input: "61 62 E4 B8" },
]);

// --- M4: jvstokes/catan Custom Metal Kernels + 09:00 Geek Street Radar ---

export const CATAN_METAL_BENCH = Object.freeze([
  { op: "LayerNorm ×4 (1 HexBlock)", impl: "Naive 3-Pass (f32)", wallMs: 1.843, gpuMs: 1.896, maxDiff: 0, speedup: 1.0 },
  { op: "LayerNorm ×4 (1 HexBlock)", impl: "catan Fused 1-Thread/Row (f32)", wallMs: 1.374, gpuMs: 1.224, maxDiff: 4.768e-7, speedup: 1.55 },
  { op: "LayerNorm ×4 (1 HexBlock)", impl: "catan Fused 1-Thread/Row (f16)", wallMs: 0.989, gpuMs: 0.830, maxDiff: 4.768e-7, speedup: 2.28 },
  { op: "NodeUpdate (54×4096×64)", impl: "Naive 144-Edge Expand+Reduce (f32)", wallMs: 1.467, gpuMs: 1.349, maxDiff: 0, speedup: 1.0 },
  { op: "NodeUpdate (54×4096×64)", impl: "catan Fused Neighbor+GELU (f32)", wallMs: 0.841, gpuMs: 0.699, maxDiff: 7.153e-7, speedup: 1.93 },
  { op: "NodeUpdate (54×4096×64)", impl: "catan Fused Neighbor+GELU (f16)", wallMs: 0.518, gpuMs: 0.375, maxDiff: 7.153e-7, speedup: 3.60 },
]);

export const CATAN_VECENV_M5 = Object.freeze([
  { envs: 1024, threads: 1, decPerSecK: 89.4, gamesPerSec: 79.7 },
  { envs: 1024, threads: 4, decPerSecK: 356.0, gamesPerSec: 317.5 },
  { envs: 4096, threads: 8, decPerSecK: 649.1, gamesPerSec: 572.6 },
  { envs: 4096, threads: 12, decPerSecK: 767.0, gamesPerSec: 676.7 },
  { envs: 8192, threads: 12, decPerSecK: 815.8, gamesPerSec: 708.1 },
  { envs: 16384, threads: 16, decPerSecK: 1156.0, gamesPerSec: 1013.9 },
]);

export const GEEK_RADAR_0900 = Object.freeze([
  {
    tag: "密码学地震 · 331p / 123c",
    title: "P-256 29 岁讣告 &「Post-AI Standards」风波",
    summary:
      "int08h 刊出《P-256, Workhorse Elliptic Curve, Dies at 29》与事件时间线：11/30 OpenAI 禁 AI 攻克密码学、12/02 五巨头联合声明且 Matthew Prince 称应叫「Post-AI」、12/03 Schneier 称从可靠来源闻悉 P-256 已遭 little-b 攻破、Chrome 定于 2027-03-15 吊销 P-256 CA，OpenSSH 也将默认密钥改为 P-384。",
    url: "https://www.int08h.com/post/p-256-obituary/",
  },
  {
    tag: "Linux 内核双雷 · CVSS 7.8 / 9.1",
    title: "TCP 端口劫持 CVE-2026-143532 & 21 年 IPv6 防火墙绕过",
    summary:
      "CVE-2026-143532：v4.11 起 sk_reuseport_match 缓存快捷键遗漏比对 IPV6_V6ONLY 与 SO_BINDTODEVICE，非特权进程先绑 [::]:P (V6ONLY) 再绑双栈 [::]:P 即可抢走 0.0.0.0:P 新连接；CVE-2026-139281：ANSSI 发现自 2006 年 2.6.15 潜伏 21 年的 nf_conntrack_reasm.c u8 偏移回绕绕过状态防火墙。",
    url: "https://agus.red/writeups/tcp-port-hijack/",
  },
  {
    tag: "Web 安全 · $75,000 赏金",
    title: "www.google.com Formbox SSTI → GC Token → Eval RCE",
    summary:
      "Simon Koeck 在 services.google.com/fb/ 发现表单错页按 Django 模板编译输入，经 {% render_csp %} 二次无转义渲染后沿 pathlib.Path.iterdir.gi_frame.f_globals.sys.modules 潜入内存，再借 gc.get_objects() 翻出 Datastore OAuth token 写入带 eval() 的自删表单完成 RCE。",
    url: "https://simonkoeck.com/writeups/google-formbox-django-template-rce",
  },
  {
    tag: "NeurIPS 2026 · 智能体记忆安全",
    title: "arXiv:2612.06851 异步智能体投毒 & agent-librarian",
    summary:
      "恶意模型在干净评测有害率 <5%，却往正常回复埋入隐蔽标记，借记忆演化自动沉淀进长期记忆，召回时自触发后门飙至 ~90%；同日 arXiv:2612.07331 追踪越狱被拒后「怀疑神经回路」残留导致的过度拒答，Show HN agent-librarian 则主打记忆溯源与过期修剪。",
    url: "https://arxiv.org/abs/2612.06851",
  },
  {
    tag: "前端 / WASM / ASR · 693p / 298p / 202p",
    title: "FF7 Materia-UI × Wasmdroid (Android 17) × Cohere Transcribe 2",
    summary:
      "FF7 魔晶石菜单 React 组件库 Materia-UI 登顶 HN #1；Wasmdroid 在浏览器标签页内借 WASM unikernel 跑起 Android 17；Cohere 开源 Apache 2.0 语音识别 Transcribe 2 (2B, 英文 WER 4.39%) 与 450M Nano (5.22%)。",
    url: "https://cohere.com/blog/transcribe-2",
  },
  {
    tag: "Rust / 天文 · 16p / 22p",
    title: "Tokio 跨线程分配器锁争用 × NASA Roman 望远镜首图",
    summary:
      "dial9-rs 实测 Tokio work-stealing 跨线程 drop 小对象让 glibc malloc 吃掉 ~60% CPU 采样，改两行 tikv-jemallocator 后 p50 降超半、p99 降 40%；NASA 同步公开 Nancy Grace Roman 空间望远镜首批巡天图像（猎户座星云、银河中心与遥远星系团）。",
    url: "https://dial9-rs.github.io/blog/allocator-contention-in-a-tokio-service/",
  },
]);
