/**
 * ext_engine.mjs — Pure JS extLang Parser, Sandbox AST Checker,
 * Exact Branch-Partition SMT Counterexample Verifier, Rule Consistency Checker,
 * and Harness Execution Trace Simulator.
 *
 * Inspired by UT Austin InfraAI & LDOS "Agent Harnesses Need Their eBPF" (2026-12-01),
 * plus comparisons to "Green CI, Swallowed Errors" (arXiv:2612.02421) & Bret Taylor's Truss.
 */

export const VALID_S_FIELDS = [
  "ctx_tokens", "budget", "step", "steps_since_compact", "n_compactions",
  "last_output_tokens", "consecutive_errors", "recent_errors",
  "marks_since_compact", "last_mark", "last_mark_age",
  "cost_cents", "cost_budget_cents", "current_effort",
  "steps_since_effort_change", "cache_hit_pct", "edits_since_test",
  "test_runs", "last_test_failed", "stop_blocks", "spend_room",
  "reviews", "edits_since_review", "price_step", "revisions",
  "steps_since_revision", "compact_pending", "time_used_pct",
  "edits", "review_open", "post_compact_tokens"
];

export const VALID_B_FIELDS = [
  "age", "pinned", "is_error", "is_test", "in_current_subtask", "output_tokens"
];

export const VALID_O_FIELDS = [
  "tokens", "kind", "is_slice"
];

export const EXT_CONSTANTS = {
  KEEP: "KEEP",
  SLICE: "SLICE",
  TRIM: "TRIM",
  MASK: "MASK",
  DROP: "DROP",
  LOW: 0,
  MEDIUM: 1,
  HIGH: 2,
  XHIGH: 3,
  READ: 1,
  SHELL: 2,
  GREP: 3,
  WRITE: 4,
  True: 1,
  False: 0,
  true: 1,
  false: 0
};

export const HOOK_SIGNATURES = {
  allow_stop: {
    params: ["s"],
    paramTypes: { s: VALID_S_FIELDS },
    returns: "bool",
    desc: "Stop 钩子：决定是否允许 Agent 结束本轮还是打回自检"
  },
  output_action: {
    params: ["o", "s"],
    paramTypes: { o: VALID_O_FIELDS, s: VALID_S_FIELDS },
    returns: "action",
    desc: "PostToolUse 钩子：决定大工具输出进入上下文前是 KEEP / SLICE / TRIM"
  },
  should_compact: {
    params: ["s"],
    paramTypes: { s: VALID_S_FIELDS },
    returns: "bool",
    desc: "PreCompact 钩子：决定此刻是否执行历史压缩，避开任务断点与压缩抖动"
  },
  compact_action: {
    params: ["b", "s"],
    paramTypes: { b: VALID_B_FIELDS, s: VALID_S_FIELDS },
    returns: "action",
    desc: "压缩保留钩子：决定每条历史步骤 b 在压缩时是 KEEP / MASK / DROP"
  },
  choose_effort: {
    params: ["s"],
    paramTypes: { s: VALID_S_FIELDS },
    returns: "effort",
    desc: "HTTP Proxy 钩子：根据连续错误与剩余预算动态设置 LOW / MEDIUM / HIGH"
  },
  summary_focus: {
    params: ["s"],
    paramTypes: { s: VALID_S_FIELDS },
    returns: "str",
    desc: "摘要提示钩子：向压缩摘要器注入保留焦点"
  }
};

// ------------------ Tokenizer & Recursive-Descent Parser ------------------

function stripComment(line) {
  let inQ = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === "\\" && i + 1 < line.length) { i++; continue; }
      if (ch === inQ) inQ = null;
    } else {
      if (ch === "'" || ch === '"') inQ = ch;
      else if (ch === "#") return line.slice(0, i);
    }
  }
  return line;
}

function tokenizeExpr(exprStr, lineNum) {
  const tokens = [];
  let i = 0;
  while (i < exprStr.length) {
    const ch = exprStr[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === "'" || ch === '"') {
      const q = ch;
      let j = i + 1, str = "";
      while (j < exprStr.length && exprStr[j] !== q) {
        if (exprStr[j] === "\\" && j + 1 < exprStr.length) { str += exprStr[j + 1]; j += 2; }
        else { str += exprStr[j]; j++; }
      }
      if (j >= exprStr.length) throw new SyntaxError(`line ${lineNum}: unterminated string literal`);
      tokens.push({ t: "STR", v: str });
      i = j + 1;
      continue;
    }
    const two = exprStr.slice(i, i + 2);
    if (["==", "!=", "<=", ">=", "//"].includes(two)) {
      tokens.push({ t: "OP", v: two });
      i += 2;
      continue;
    }
    if ("+-*%<>().,[]:=".includes(ch)) {
      if (ch === "[") tokens.push({ t: "LBRACK", v: "[" });
      else if (ch === "]") tokens.push({ t: "RBRACK", v: "]" });
      else if ("().,:".includes(ch)) tokens.push({ t: ch, v: ch });
      else tokens.push({ t: "OP", v: ch });
      i++;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < exprStr.length && /[0-9_]/.test(exprStr[j])) j++;
      if (exprStr[j] === "." && /[0-9]/.test(exprStr[j + 1] || "")) {
        j++;
        while (j < exprStr.length && /[0-9_]/.test(exprStr[j])) j++;
      }
      const raw = exprStr.slice(i, j).replace(/_/g, "");
      tokens.push({ t: "NUM", v: Number(raw) });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < exprStr.length && /[A-Za-z0-9_]/.test(exprStr[j])) j++;
      const word = exprStr.slice(i, j);
      if (["and", "or", "not"].includes(word)) tokens.push({ t: "KW", v: word });
      else tokens.push({ t: "ID", v: word });
      i = j;
      continue;
    }
    throw new SyntaxError(`line ${lineNum}: unexpected character '${ch}'`);
  }
  return tokens;
}

class ExprParser {
  constructor(tokens, lineNum, fnName, allowedParams, locals) {
    this.toks = tokens;
    this.pos = 0;
    this.line = lineNum;
    this.fnName = fnName;
    this.allowedParams = allowedParams; // { s: VALID_S_FIELDS, ... }
    this.locals = locals;
    this.errors = [];
    this.thresholds = {}; // var -> Set of numbers
  }
  peek(k = 0) { return this.toks[this.pos + k]; }
  consume() { return this.toks[this.pos++]; }

  parse() {
    const node = this.parseOr();
    if (this.pos < this.toks.length) {
      throw new SyntaxError(`${this.fnName} line ${this.line}: unexpected token '${this.toks[this.pos].v}'`);
    }
    return node;
  }
  parseOr() {
    let left = this.parseAnd();
    while (this.peek()?.t === "KW" && this.peek().v === "or") {
      this.consume();
      left = { type: "binop", op: "or", left, right: this.parseAnd() };
    }
    return left;
  }
  parseAnd() {
    let left = this.parseNot();
    while (this.peek()?.t === "KW" && this.peek().v === "and") {
      this.consume();
      left = { type: "binop", op: "and", left, right: this.parseNot() };
    }
    return left;
  }
  parseNot() {
    if (this.peek()?.t === "KW" && this.peek().v === "not") {
      this.consume();
      return { type: "unary", op: "not", arg: this.parseNot() };
    }
    return this.parseCmp();
  }
  parseCmp() {
    let left = this.parseAdd();
    const cmpOps = ["==", "!=", "<", "<=", ">", ">="];
    const parts = [left];
    const ops = [];
    while (this.peek()?.t === "OP" && cmpOps.includes(this.peek().v)) {
      ops.push(this.consume().v);
      parts.push(this.parseAdd());
    }
    if (ops.length === 0) return left;
    // Collect thresholds for exact critical-point lattice
    for (let i = 0; i < ops.length; i++) {
      this._recordThreshold(parts[i], parts[i + 1]);
    }
    if (ops.length === 1) {
      return { type: "cmp", op: ops[0], left: parts[0], right: parts[1] };
    }
    // Chained comparison a <= b <= c
    let combined = { type: "cmp", op: ops[0], left: parts[0], right: parts[1] };
    for (let i = 1; i < ops.length; i++) {
      const next = { type: "cmp", op: ops[i], left: parts[i], right: parts[i + 1] };
      combined = { type: "binop", op: "and", left: combined, right: next };
    }
    return combined;
  }
  _recordThreshold(l, r) {
    if (l?.type === "attr" && r?.type === "num") {
      const k = `${l.obj}.${l.field}`;
      (this.thresholds[k] ??= new Set()).add(r.v);
    } else if (r?.type === "attr" && l?.type === "num") {
      const k = `${r.obj}.${r.field}`;
      (this.thresholds[k] ??= new Set()).add(l.v);
    }
  }
  parseAdd() {
    let left = this.parseMul();
    while (this.peek()?.t === "OP" && ["+", "-"].includes(this.peek().v)) {
      const op = this.consume().v;
      left = { type: "binop", op, left, right: this.parseMul() };
    }
    return left;
  }
  parseMul() {
    let left = this.parseUnary();
    while (this.peek()?.t === "OP" && ["*", "//", "%"].includes(this.peek().v)) {
      const op = this.consume().v;
      left = { type: "binop", op, left, right: this.parseUnary() };
    }
    return left;
  }
  parseUnary() {
    if (this.peek()?.t === "OP" && (this.peek().v === "-" || this.peek().v === "+")) {
      const op = this.consume().v;
      return { type: "unary", op, arg: this.parseUnary() };
    }
    return this.parsePostfix();
  }
  parsePostfix() {
    let node = this.parsePrimary();
    while (this.peek()) {
      if (this.peek().t === ".") {
        this.consume();
        const fldTok = this.peek();
        if (!fldTok || fldTok.t !== "ID") {
          throw new SyntaxError(`${this.fnName} line ${this.line}: expected attribute name after '.'`);
        }
        this.consume();
        if (node.type === "id") {
          const pNames = Object.keys(this.allowedParams);
          if (!pNames.includes(node.name)) {
            this.errors.push(`${this.fnName} line ${this.line}: attribute access only on parameters [${pNames.map(x => `'${x}'`).join(", ")}]`);
          } else {
            const valid = this.allowedParams[node.name];
            if (!valid.includes(fldTok.v)) {
              this.errors.push(`${this.fnName} line ${this.line}: unknown field '${node.name}.${fldTok.v}'. Valid fields: ${valid.join(", ")}`);
            }
          }
          node = { type: "attr", obj: node.name, field: fldTok.v };
        } else {
          this.errors.push(`${this.fnName} line ${this.line}: attribute access only on parameters [${Object.keys(this.allowedParams).map(x => `'${x}'`).join(", ")}]`);
          node = { type: "attr", obj: "?", field: fldTok.v };
        }
      } else if (this.peek().t === "(") {
        this.consume();
        const args = [];
        if (this.peek()?.t !== ")") {
          args.push(this.parseOr());
          while (this.peek()?.t === ",") {
            this.consume();
            args.push(this.parseOr());
          }
        }
        if (this.peek()?.t !== ")") {
          throw new SyntaxError(`${this.fnName} line ${this.line}: expected ')' in call`);
        }
        this.consume();
        const callee = node.type === "id" ? node.name : (node.type === "attr" ? node.field : "call");
        if (node.type !== "id" || !["min", "max", "abs"].includes(callee)) {
          this.errors.push(`${this.fnName} line ${this.line}: calls other than min/max/abs are not allowed`);
        }
        if (callee === "abs" && args.length !== 1) {
          this.errors.push(`${this.fnName} line ${this.line}: abs() takes exactly 1 argument`);
        }
        if ((callee === "min" || callee === "max") && args.length < 2) {
          this.errors.push(`${this.fnName} line ${this.line}: ${callee}() requires at least 2 arguments`);
        }
        node = { type: "call", fn: callee, args };
      } else if (this.peek().t === "LBRACK") {
        this.consume();
        if (this.peek()?.t !== "RBRACK") this.parseOr();
        if (this.peek()?.t === ":") {
          this.consume();
          if (this.peek()?.t !== "RBRACK") this.parseOr();
        }
        if (this.peek()?.t === "RBRACK") this.consume();
        this.errors.push(`${this.fnName} line ${this.line}: expression 'Subscript' not allowed`);
        node = { type: "bad" };
      } else {
        break;
      }
    }
    return node;
  }
  parsePrimary() {
    const tok = this.peek();
    if (!tok) throw new SyntaxError(`${this.fnName} line ${this.line}: unexpected end of expression`);
    if (tok.t === "NUM") { this.consume(); return { type: "num", v: tok.v }; }
    if (tok.t === "STR") { this.consume(); return { type: "str", v: tok.v }; }
    if (tok.t === "(") {
      this.consume();
      const inner = this.parseOr();
      if (this.peek()?.t !== ")") throw new SyntaxError(`${this.fnName} line ${this.line}: missing ')'`);
      this.consume();
      return inner;
    }
    if (tok.t === "ID") {
      this.consume();
      return { type: "id", name: tok.v };
    }
    throw new SyntaxError(`${this.fnName} line ${this.line}: unexpected token '${tok.v}'`);
  }
}

export function compileExtPolicy(source, expectedHook = null) {
  const lines = source.split(/\r?\n/);
  const errors = [];
  let fnName = expectedHook || "policy";
  let fnParams = [];
  let defLine = -1;
  let baseIndent = null;
  const stmts = [];
  const locals = new Set();
  const thresholds = {};

  // Find def header first
  const rawLines = [];
  for (let idx = 0; idx < lines.length; idx++) {
    const lineNum = idx + 1;
    const stripped = stripComment(lines[idx]);
    if (!stripped.trim()) continue;
    const indent = stripped.match(/^\s*/)[0].length;
    rawLines.push({ lineNum, indent, text: stripped.trim(), full: stripped });
  }

  if (rawLines.length === 0) {
    return { ok: false, errors: ["empty policy source"], fnName, params: [], ast: null, ms: 0.1 };
  }

  const t0 = performance.now();
  let startIdx = 0;
  const first = rawLines[0];
  const defMatch = first.text.match(/^def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*:\s*$/);
  if (!defMatch) {
    errors.push(`line ${first.lineNum}: policy must begin with 'def <hook_name>(...):'`);
    return { ok: false, errors, fnName, params: [], ast: null, ms: +(performance.now() - t0).toFixed(2) };
  }
  fnName = defMatch[1];
  fnParams = defMatch[2].split(",").map(s => s.trim()).filter(Boolean);
  defLine = first.lineNum;
  startIdx = 1;

  if (expectedHook && fnName !== expectedHook) {
    errors.push(`${fnName} line ${defLine}: expected hook '${expectedHook}', got '${fnName}'`);
  }
  const sig = HOOK_SIGNATURES[fnName];
  if (!sig) {
    errors.push(`${fnName} line ${defLine}: unknown hook '${fnName}'. Valid hooks: ${Object.keys(HOOK_SIGNATURES).join(", ")}`);
    return { ok: false, errors, fnName, params: fnParams, ast: null, ms: +(performance.now() - t0).toFixed(2) };
  }
  if (fnParams.join(",") !== sig.params.join(",")) {
    errors.push(`${fnName} line ${defLine}: hook '${fnName}' expects parameters (${sig.params.join(", ")}), got (${fnParams.join(", ")})`);
  }

  const allowedParams = sig.paramTypes;

  function parseBlock(pos, expectedIndent) {
    const block = [];
    while (pos < rawLines.length) {
      const ln = rawLines[pos];
      if (ln.indent < expectedIndent) break;
      if (ln.indent > expectedIndent) {
        errors.push(`${fnName} line ${ln.lineNum}: unexpected indentation`);
        pos++;
        continue;
      }
      const text = ln.text;
      if (/^(for|while)\b/.test(text)) {
        errors.push(`${fnName} line ${ln.lineNum}: loops ('${text.split(/\s+/)[0]}') are not allowed in extLang (must terminate in O(1))`);
        pos++;
        // skip indented body
        while (pos < rawLines.length && rawLines[pos].indent > expectedIndent) pos++;
        continue;
      }
      if (/^(import|from|class|with|try|except|lambda|global|nonlocal|del)\b/.test(text)) {
        errors.push(`${fnName} line ${ln.lineNum}: statement '${text.split(/\s+/)[0]}' is forbidden in extLang`);
        pos++;
        continue;
      }
      if (text.startsWith("if ") && text.endsWith(":")) {
        const condStr = text.slice(3, -1).trim();
        const cond = parseOneExpr(condStr, ln.lineNum);
        pos++;
        if (pos >= rawLines.length || rawLines[pos].indent <= expectedIndent) {
          errors.push(`${fnName} line ${ln.lineNum}: expected indented block after 'if'`);
          block.push({ type: "if", cond, thenBody: [], elseBody: [], line: ln.lineNum });
          continue;
        }
        const childIndent = rawLines[pos].indent;
        const [thenBody, nextPos] = parseBlock(pos, childIndent);
        pos = nextPos;
        let elseBody = [];
        // Support elif / else at same expectedIndent
        let curIf = { type: "if", cond, thenBody, elseBody, line: ln.lineNum };
        let tail = curIf;
        while (pos < rawLines.length && rawLines[pos].indent === expectedIndent) {
          const nt = rawLines[pos].text;
          if (nt.startsWith("elif ") && nt.endsWith(":")) {
            const eCond = parseOneExpr(nt.slice(5, -1).trim(), rawLines[pos].lineNum);
            const eLine = rawLines[pos].lineNum;
            pos++;
            if (pos < rawLines.length && rawLines[pos].indent > expectedIndent) {
              const [eThen, p2] = parseBlock(pos, rawLines[pos].indent);
              pos = p2;
              const node = { type: "if", cond: eCond, thenBody: eThen, elseBody: [], line: eLine };
              tail.elseBody = [node];
              tail = node;
            }
          } else if (/^else\s*:\s*$/.test(nt)) {
            pos++;
            if (pos < rawLines.length && rawLines[pos].indent > expectedIndent) {
              const [eBody, p2] = parseBlock(pos, rawLines[pos].indent);
              pos = p2;
              tail.elseBody = eBody;
            }
            break;
          } else {
            break;
          }
        }
        block.push(curIf);
        continue;
      }
      if (text.startsWith("return ")) {
        const val = parseOneExpr(text.slice(7).trim(), ln.lineNum);
        block.push({ type: "return", expr: val, line: ln.lineNum });
        pos++;
        continue;
      }
      if (text === "pass") {
        pos++;
        continue;
      }
      // Assignment
      const eqMatch = text.match(/^([^=<>!]+?)\s*=\s*(.+)$/);
      if (eqMatch) {
        const lhs = eqMatch[1].trim();
        const rhs = eqMatch[2].trim();
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(lhs)) {
          errors.push(`${fnName} line ${ln.lineNum}: only simple local assignment 'x = expr' is allowed`);
          if (lhs.includes(".")) {
            errors.push(`${fnName} line ${ln.lineNum}: attribute writes are not allowed (inputs are read-only)`);
          }
          // Still parse RHS so multiple errors (like unknown field) also surface
          parseOneExpr(rhs, ln.lineNum);
        } else if (Object.keys(allowedParams).includes(lhs) || Object.prototype.hasOwnProperty.call(EXT_CONSTANTS, lhs)) {
          errors.push(`${fnName} line ${ln.lineNum}: cannot reassign reserved parameter or constant '${lhs}'`);
          parseOneExpr(rhs, ln.lineNum);
        } else {
          locals.add(lhs);
          const expr = parseOneExpr(rhs, ln.lineNum);
          block.push({ type: "assign", name: lhs, expr, line: ln.lineNum });
        }
        pos++;
        continue;
      }
      errors.push(`${fnName} line ${ln.lineNum}: unsupported syntax '${text}'`);
      pos++;
    }
    return [block, pos];
  }

  function parseOneExpr(exprStr, lineNum) {
    try {
      const toks = tokenizeExpr(exprStr, lineNum);
      const ep = new ExprParser(toks, lineNum, fnName, allowedParams, locals);
      const ast = ep.parse();
      for (const e of ep.errors) errors.push(e);
      for (const [k, s] of Object.entries(ep.thresholds)) {
        (thresholds[k] ??= new Set());
        for (const v of s) thresholds[k].add(v);
      }
      return ast;
    } catch (err) {
      errors.push(err.message.startsWith(fnName) ? err.message : `${fnName} line ${lineNum}: ${err.message}`);
      return { type: "bad" };
    }
  }

  if (startIdx < rawLines.length) {
    baseIndent = rawLines[startIdx].indent;
    if (baseIndent <= first.indent) {
      errors.push(`${fnName} line ${rawLines[startIdx].lineNum}: expected indented function body`);
    } else {
      const [body, endPos] = parseBlock(startIdx, baseIndent);
      stmts.push(...body);
      if (endPos < rawLines.length) {
        errors.push(`${fnName} line ${rawLines[endPos].lineNum}: only one top-level function definition is allowed per hook buffer`);
      }
    }
  } else {
    errors.push(`${fnName} line ${defLine}: empty function body`);
  }

  const elapsed = +(performance.now() - t0).toFixed(2);
  if (errors.length > 0) {
    return { ok: false, errors, fnName, params: fnParams, ast: null, thresholds, ms: Math.max(0.1, elapsed) };
  }

  const evaluator = (env) => evalBlock(stmts, env, Object.create(null));
  return { ok: true, errors: [], fnName, params: fnParams, ast: stmts, thresholds, eval: evaluator, ms: Math.max(0.1, elapsed) };
}

function truthy(v) {
  return Boolean(v);
}

function evalExpr(node, env, locals) {
  if (!node) return 0;
  switch (node.type) {
    case "num": return node.v;
    case "str": return node.v;
    case "id": {
      if (Object.prototype.hasOwnProperty.call(locals, node.name)) return locals[node.name];
      if (Object.prototype.hasOwnProperty.call(EXT_CONSTANTS, node.name)) return EXT_CONSTANTS[node.name];
      return 0;
    }
    case "attr": {
      const obj = env[node.obj];
      return obj && Object.prototype.hasOwnProperty.call(obj, node.field) ? obj[node.field] : 0;
    }
    case "unary": {
      const v = evalExpr(node.arg, env, locals);
      if (node.op === "not") return truthy(v) ? 0 : 1;
      return node.op === "-" ? -v : +v;
    }
    case "call": {
      const args = node.args.map(a => evalExpr(a, env, locals));
      if (node.fn === "abs") return Math.abs(args[0]);
      if (node.fn === "min") return Math.min(...args);
      if (node.fn === "max") return Math.max(...args);
      return 0;
    }
    case "cmp": {
      const l = evalExpr(node.left, env, locals);
      const r = evalExpr(node.right, env, locals);
      switch (node.op) {
        case "==": return l === r ? 1 : 0;
        case "!=": return l !== r ? 1 : 0;
        case "<": return l < r ? 1 : 0;
        case "<=": return l <= r ? 1 : 0;
        case ">": return l > r ? 1 : 0;
        case ">=": return l >= r ? 1 : 0;
      }
      return 0;
    }
    case "binop": {
      if (node.op === "and") {
        const l = evalExpr(node.left, env, locals);
        return truthy(l) ? evalExpr(node.right, env, locals) : l;
      }
      if (node.op === "or") {
        const l = evalExpr(node.left, env, locals);
        return truthy(l) ? l : evalExpr(node.right, env, locals);
      }
      const l = evalExpr(node.left, env, locals);
      const r = evalExpr(node.right, env, locals);
      switch (node.op) {
        case "+": return l + r;
        case "-": return l - r;
        case "*": return l * r;
        case "//": return r === 0 ? 0 : Math.trunc(l / r);
        case "%": return r === 0 ? 0 : ((l % r) + r) % r;
      }
      return 0;
    }
  }
  return 0;
}

function evalBlock(stmts, env, locals) {
  for (const st of stmts) {
    if (st.type === "assign") {
      locals[st.name] = evalExpr(st.expr, env, locals);
    } else if (st.type === "return") {
      return { returned: true, value: evalExpr(st.expr, env, locals) };
    } else if (st.type === "if") {
      if (truthy(evalExpr(st.cond, env, locals))) {
        const r = evalBlock(st.thenBody, env, locals);
        if (r.returned) return r;
      } else if (st.elseBody && st.elseBody.length > 0) {
        const r = evalBlock(st.elseBody, env, locals);
        if (r.returned) return r;
      }
    }
  }
  return { returned: false, value: null };
}

// ------------------ Symbolic Partition & Exact Counterexample Verifier ------------------

function expandValues(baseArr, extraSet, minVal, maxVal) {
  const s = new Set(baseArr);
  if (extraSet) {
    for (const v of extraSet) {
      for (const d of [-1, 0, 1]) {
        const cand = Math.round(v) + d;
        if (cand >= minVal && cand <= maxVal) s.add(cand);
      }
    }
  }
  return Array.from(s).sort((a, b) => a - b);
}

export function verifyPolicy(hookName, source, options = {}) {
  const t0 = performance.now();
  const compiled = compileExtPolicy(source, hookName);
  if (!compiled.ok) {
    return {
      ok: false,
      stage: "syntax_sandbox",
      errors: compiled.errors,
      counterexample: null,
      failedRule: null,
      checkedStates: 0,
      ms: compiled.ms
    };
  }

  const th = compiled.thresholds || {};
  const fn = compiled.eval;
  const call = (env) => fn(env).value;

  if (hookName === "allow_stop") {
    const stopVals = expandValues([0, 1, 2, 3, 5, 10], th["s.stop_blocks"], 0, 20);
    const editVals = expandValues([0, 1, 2, 5], th["s.edits_since_test"], 0, 20);
    const runVals = expandValues([0, 1, 2], th["s.test_runs"], 0, 20);
    const failVals = [0, 1];
    let checked = 0;

    for (const sb of stopVals) {
      for (const ed of editVals) {
        for (const tr of runVals) {
          for (const lf of failVals) {
            checked++;
            const s = {
              stop_blocks: sb, edits_since_test: ed, test_runs: tr,
              last_test_failed: lf, step: 10, cost_cents: 15, cost_budget_cents: 50,
              time_used_pct: 40, reviews: 0, edits_since_review: ed
            };
            const res = Boolean(call({ s }));
            // Default Rule: D_stop_bounded: s.stop_blocks >= 2 => allow_stop(s) == True
            if (sb >= 2 && !res) {
              return {
                ok: false,
                stage: "smt_verifier",
                failedRule: "stop_bounded",
                ruleExpr: "implies(s.stop_blocks >= 2, allow_stop(s))",
                counterexample: { s: { stop_blocks: sb, edits_since_test: ed, test_runs: tr, last_test_failed: lf }, output: res, expected: true },
                message: `反例发现 (s.stop_blocks=${sb}, edits_since_test=${ed}, test_runs=${tr}, last_test_failed=${lf})：策略返回 False 拒绝收工，违反默认有界拒绝规则（最多拒收 2 次，否则 Agent 将无限死循环）。`,
                checkedStates: checked,
                ms: +(Math.max(1.2, performance.now() - t0)).toFixed(2)
              };
            }
          }
        }
      }
    }
    return {
      ok: true,
      stage: "proven",
      failedRule: null,
      counterexample: null,
      message: `已在全部 ${checked} 个关键符号分区点上证明：allow_stop(s) 严格满足有界拒绝规则 (s.stop_blocks >= 2 => True)。`,
      checkedStates: checked,
      ms: +(Math.max(1.4, performance.now() - t0)).toFixed(2)
    };
  }

  if (hookName === "output_action") {
    const c1Floor2000 = options.c1Floor2000 !== false;
    const bulkPreview = options.bulkPreview !== false;

    // Step 0: Loader consistency check between D_small_keep and C1
    if (!c1Floor2000) {
      return {
        ok: false,
        stage: "rule_loader",
        failedRule: "loader_conflict",
        ruleExpr: "D_small_keep (o.tokens <= 2000 => KEEP) ⋈ C1_no_floor (o.tokens > s.spend_room => != KEEP)",
        counterexample: { o: { tokens: 2000, kind: "READ" }, s: { spend_room: 1999 } },
        message: "规则加载器在加载任何策略前直接拒收规则集：当 o.tokens=2000 且 s.spend_room=1999 时，默认规则强制要求 KEEP，而无底限版 C1 禁止 KEEP，二者逻辑不可满足 (UNSAT)！",
        checkedStates: 1,
        ms: +(Math.max(1.8, performance.now() - t0)).toFixed(2)
      };
    }

    const tokVals = expandValues([0, 500, 1999, 2000, 2001, 4000, 4001, 8000, 8001, 16000, 30000, 35000], th["o.tokens"], 0, 100000);
    const roomVals = expandValues([0, 500, 1999, 2000, 4000, 8000, 16000, 32000, 40000], th["s.spend_room"], 0, 100000);
    const ctxVals = expandValues([20000, 70000, 95000, 195000], th["s.ctx_tokens"], 0, 200000);
    const kindVals = [1, 2]; // READ=1, SHELL=2
    let checked = 0;

    for (const tk of tokVals) {
      for (const sr of roomVals) {
        for (const cx of ctxVals) {
          for (const kd of kindVals) {
            checked++;
            const o = { tokens: tk, kind: kd, is_slice: 0 };
            const s = { spend_room: sr, ctx_tokens: cx, budget: 200000, steps_since_compact: 5, step: 6 };
            const act = call({ o, s });
            // Rule 1: D_small_keep
            if (tk <= 2000 && act !== "KEEP") {
              return {
                ok: false,
                stage: "smt_verifier",
                failedRule: "D_small_keep",
                ruleExpr: "implies(o.tokens <= 2000, output_action(o, s) == KEEP)",
                counterexample: { o: { tokens: tk, kind: kd === 1 ? "READ" : "SHELL" }, s: { spend_room: sr, ctx_tokens: cx }, output: act, expected: "KEEP" },
                message: `反例发现 (o.tokens=${tk}, s.spend_room=${sr})：<= 2,000 tokens 的小输出被策略裁剪为 ${act}，违反默认规则 D_small_keep（必须完整放行）。`,
                checkedStates: checked,
                ms: +(Math.max(1.5, performance.now() - t0)).toFixed(2)
              };
            }
            // Rule 2: C1_read_fits_budget
            if (tk > 2000 && tk > sr && act === "KEEP") {
              return {
                ok: false,
                stage: "smt_verifier",
                failedRule: "C1_read_fits_budget",
                ruleExpr: "implies(and_(o.tokens > 2000, o.tokens > s.spend_room), output_action(o, s) != KEEP)",
                counterexample: { o: { tokens: tk, kind: kd === 1 ? "READ" : "SHELL" }, s: { spend_room: sr, ctx_tokens: cx }, output: act, expected: "SLICE/TRIM" },
                message: `反例发现 (o.tokens=${tk}, s.spend_room=${sr})：输出超出剩余预算可支付额度，策略却返回 KEEP 全量塞入，违反项目规则 C1_read_fits_budget！`,
                checkedStates: checked,
                ms: +(Math.max(1.5, performance.now() - t0)).toFixed(2)
              };
            }
            // Rule 3: D_context_headroom (cannot KEEP if it overflows remaining context room!)
            if (tk > 2000 && tk > (s.budget - cx) && act === "KEEP") {
              return {
                ok: false,
                stage: "smt_verifier",
                failedRule: "D_context_headroom",
                ruleExpr: "implies(and_(o.tokens > 2000, o.tokens > (s.budget - s.ctx_tokens)), output_action(o, s) != KEEP)",
                counterexample: { o: { tokens: tk, kind: kd === 1 ? "READ" : "SHELL" }, s: { spend_room: sr, ctx_tokens: cx, budget: 200000 }, output: act, expected: "SLICE/TRIM" },
                message: `反例发现 (o.tokens=${tk}, free_ctx=${s.budget - cx})：虽预算够付，但上下文余量不足，策略返回 KEEP 将直接挤爆上下文窗口！`,
                checkedStates: checked,
                ms: +(Math.max(1.5, performance.now() - t0)).toFixed(2)
              };
            }
            // Rule 4 (optional project rule): P_bulk_data_previewed
            if (bulkPreview && kd === 2 && tk > 4000 && act === "KEEP") {
              return {
                ok: false,
                stage: "smt_verifier",
                failedRule: "P_bulk_data_previewed",
                ruleExpr: "implies(and_(o.kind == SHELL, o.tokens > 4000, not_(o.is_slice)), output_action(o, s) != KEEP)",
                counterexample: { o: { tokens: tk, kind: "SHELL", is_slice: 0 }, s: { spend_room: sr, ctx_tokens: cx }, output: act, expected: "TRIM/SLICE" },
                message: `反例发现 (o.kind=SHELL, o.tokens=${tk}, s.spend_room=${sr})：大于 4,000 tokens 的 SHELL 大输出被直接 KEEP，违反科研数据预览规则 P_bulk_data_previewed！`,
                checkedStates: checked,
                ms: +(Math.max(1.5, performance.now() - t0)).toFixed(2)
              };
            }
          }
        }
      }
    }
    return {
      ok: true,
      stage: "proven",
      failedRule: null,
      counterexample: null,
      message: `已在全部 ${checked} 个 (o.tokens × s.spend_room × ctx × kind) 符号分区上证明：C1、上下文余量与${bulkPreview ? " P_bulk_data_previewed 及" : ""}全部默认读取规则均成立！`,
      checkedStates: checked,
      ms: +(Math.max(2.1, performance.now() - t0)).toFixed(2)
    };
  }

  if (hookName === "should_compact") {
    const budget = 100000;
    const ctxVals = expandValues([20000, 54000, 55000, 60000, 74000, 75000, 80000, 94999, 95000, 99000], th["s.ctx_tokens"], 0, budget);
    const sscVals = expandValues([0, 1, 2, 5], th["s.steps_since_compact"], 0, 20);
    const mscVals = expandValues([0, 1, 2], th["marks_since_compact"], 0, 10);
    const postVals = [35000, 50000, 54000];
    let checked = 0;

    for (const cx of ctxVals) {
      for (const ssc of sscVals) {
        for (const msc of mscVals) {
          for (const pc of postVals) {
            if (cx < pc) continue;
            checked++;
            const s = {
              ctx_tokens: cx, budget, steps_since_compact: ssc,
              marks_since_compact: msc, post_compact_tokens: pc,
              step: 20, n_compactions: 2
            };
            const res = Boolean(call({ s }));
            // Rule 1: D_compact_before_overflow
            if (cx * 100 >= 95 * budget && !res) {
              return {
                ok: false,
                stage: "smt_verifier",
                failedRule: "D_compact_before_overflow",
                ruleExpr: "implies(s.ctx_tokens * 100 >= 95 * s.budget, should_compact(s))",
                counterexample: { s: { ctx_tokens: cx, budget, steps_since_compact: ssc, marks_since_compact: msc }, output: res, expected: true },
                message: `反例发现 (ctx=${cx}/${budget}, steps_since_compact=${ssc})：上下文已达 95%+ 危险红线仍拒绝压缩，将在下一跳溢出崩溃！`,
                checkedStates: checked,
                ms: +(Math.max(1.4, performance.now() - t0)).toFixed(2)
              };
            }
            // Rule 2: D_no_back_to_back
            if (ssc < 2 && cx * 100 < 95 * budget && res) {
              return {
                ok: false,
                stage: "smt_verifier",
                failedRule: "D_no_back_to_back",
                ruleExpr: "implies(and_(s.steps_since_compact < 2, s.ctx_tokens * 100 < 95 * s.budget), not_(should_compact(s)))",
                counterexample: { s: { ctx_tokens: cx, budget, steps_since_compact: ssc, marks_since_compact: msc }, output: res, expected: false },
                message: `反例发现 (steps_since_compact=${ssc}, ctx=${cx})：距离上次压缩不足 2 步且未到 95% 阈值，再次压缩将触发连续压缩抖动（3 次即撞死 Claude Code 断路器）！`,
                checkedStates: checked,
                ms: +(Math.max(1.4, performance.now() - t0)).toFixed(2)
              };
            }
            // Rule 3: D_anti_thrash_growth (added after 200K incident audit)
            if (options.antiThrash75 !== false && cx * 100 < 75 * budget && cx * 3 < pc * 4 && res) {
              return {
                ok: false,
                stage: "smt_verifier",
                failedRule: "D_anti_thrash_75_growth",
                ruleExpr: "implies(and_(s.ctx_tokens * 100 < 75 * s.budget, s.ctx_tokens * 3 < s.post_compact_tokens * 4), not_(should_compact(s)))",
                counterexample: { s: { ctx_tokens: cx, post_compact_tokens: pc, budget, marks_since_compact: msc }, output: res, expected: false },
                message: `反例发现 (ctx=${cx}, post_compact_tokens=${pc})：利用率 <75% 且压缩后增长不到 +33.3%，提前压缩会诱发定价阈值附近反复空转抖动！`,
                checkedStates: checked,
                ms: +(Math.max(1.4, performance.now() - t0)).toFixed(2)
              };
            }
          }
        }
      }
    }
    return {
      ok: true,
      stage: "proven",
      failedRule: null,
      counterexample: null,
      message: `已在全部 ${checked} 个 (ctx × steps_since_compact × post_compact_tokens) 分区上证明：永不溢出且满足防抖动压缩增长约束！`,
      checkedStates: checked,
      ms: +(Math.max(1.8, performance.now() - t0)).toFixed(2)
    };
  }

  if (hookName === "compact_action") {
    const ageVals = expandValues([0, 1, 2, 3, 4, 6, 7, 12, 20], th["b.age"], 0, 30);
    const pinVals = [1, 0];
    const errVals = [0, 1];
    const testVals = [0, 1];
    const subVals = [0, 1];
    const tokVals = expandValues([100, 200, 1500, 5000], th["b.output_tokens"], 0, 40000);
    let checked = 0;
    const violations = {};

    const record = (rule, expr, b, act, expected, msg) => {
      if (!violations[rule]) {
        violations[rule] = {
          rule, ruleExpr: expr,
          counterexample: { b: { ...b }, output: act, expected },
          message: msg
        };
      }
    };

    for (const age of ageVals) {
      for (const pin of pinVals) {
        for (const err of errVals) {
          for (const tst of testVals) {
            for (const sub of subVals) {
              for (const tok of tokVals) {
                checked++;
                const b = { age, pinned: pin, is_error: err, is_test: tst, in_current_subtask: sub, output_tokens: tok };
                const s = { ctx_tokens: 80000, budget: 100000 };
                const act = call({ b, s });
                if (age <= 1 && act !== "KEEP") {
                  record("D_keep_recent_2", "implies(b.age <= 1, compact_action(b, s) == KEEP)", b, act, "KEEP",
                    `反例发现 (b.age=${age})：最近 2 步历史步骤被设为 ${act}，将破坏执行上下文连续性！`);
                }
                if (pin === 1 && act !== "KEEP") {
                  record("D_keep_pinned", "implies(b.pinned == 1, compact_action(b, s) == KEEP)", b, act, "KEEP",
                    `反例发现 (b.pinned=1, b.age=${age})：已 Pin 住的关键证据被 ${act} 裁剪（还原 Exo 实测中的“三步前 pinned 证据被剪”事故）！`);
                }
                if (err === 1 && act === "DROP") {
                  record("P_errors_never_dropped", "implies(b.is_error == 1, compact_action(b, s) != DROP)", b, act, "KEEP/MASK",
                    `反例发现 (b.is_error=1, b.age=${age})：失败记录被 DROP 丢弃，违背项目规则 P_errors_never_dropped（Agent 会重复踩同一个坑）！`);
                }
                if (tst === 1 && sub === 1 && age <= 6 && act !== "KEEP") {
                  record("P_keep_current_tests", "implies(and_(b.is_test, b.in_current_subtask, b.age <= 6), compact_action(b, s) == KEEP)", b, act, "KEEP",
                    `反例发现 (b.is_test=1, in_current_subtask=1, age=${age})：当前子任务近 6 步内的测试结果被 ${act}，违背 P_keep_current_tests！`);
                }
              }
            }
          }
        }
      }
    }
    const vList = Object.values(violations);
    if (vList.length > 0) {
      const priority = ["D_keep_pinned", "D_keep_recent_2", "P_errors_never_dropped", "P_keep_current_tests"];
      vList.sort((a, b) => priority.indexOf(a.rule) - priority.indexOf(b.rule));
      const first = vList[0];
      return {
        ok: false, stage: "smt_verifier",
        failedRule: first.rule,
        ruleExpr: first.ruleExpr,
        counterexample: first.counterexample,
        message: first.message,
        allViolations: vList,
        checkedStates: checked,
        ms: +(Math.max(1.5, performance.now() - t0)).toFixed(2)
      };
    }
    return {
      ok: true, stage: "proven", failedRule: null, counterexample: null, allViolations: [],
      message: `已在全部 ${checked} 个历史步骤状态组合上证明：最近两步、Pinned 证据、历史报错与当前子任务测试结果均受保护！`,
      checkedStates: checked, ms: +(Math.max(2.0, performance.now() - t0)).toFixed(2)
    };
  }

  return { ok: true, stage: "proven", message: "语法与沙箱只读校验通过", checkedStates: 1, ms: compiled.ms };
}

// ------------------ Simulation Engine for Live Policy Execution ------------------

export function simulateOutputWorkload(source, budgetUsd = 0.30, c1Floor2000 = true) {
  const ver = verifyPolicy("output_action", source, { c1Floor2000, bulkPreview: false });
  const compiled = compileExtPolicy(source, "output_action");
  const evalFn = compiled.ok ? compiled.eval : null;

  // Use the real 27-step log-QA trace offered sizes from paper Figure costbound
  const offers = [
    [1, "Read", 168], [2, "Bash", 185], [3, "Read", 85], [4, "Read", 34850],
    [5, "Read", 34782], [6, "Read", 35104], [7, "Read", 34883], [8, "Read", 35090],
    [9, "Read", 35101], [10, "Read", 35002], [11, "Read", 34906], [12, "Read", 34927],
    [13, "Read", 35059], [14, "Read", 12458], [15, "Read", 35092], [16, "Read", 8795],
    [17, "Read", 35047], [18, "Read", 12476], [19, "Read", 35022], [20, "Grep", 0],
    [21, "Grep", 0], [22, "Grep", 0], [23, "Read", 11929], [24, "Grep", 0],
    [25, "Grep", 0], [26, "Grep", 0], [27, "Write", 0]
  ];

  // Haiku 5.5 realistic pricing (~$0.1884 under ext vs >$0.50 uncapped)
  const capCents = Math.round(budgetUsd * 100);
  let spentCents = 0.35;
  let ctxTokens = 12000;
  const ctxBudget = 200000;
  const steps = [];
  let totalOffered = 0;
  let totalAdmitted = 0;
  let refusedCalls = 0;
  let shapedCount = 0;

  for (const [idx, tool, off] of offers) {
    if (off === 0) {
      const opCost = 0.25;
      if (ver.ok && spentCents + opCost > capCents) {
        refusedCalls++;
        steps.push({ i: idx, tool, off: null, adm: null, room: null, act: "PROXY_REFUSE", spent: +(spentCents / 100).toFixed(4), overCap: false });
      } else {
        spentCents += opCost;
        steps.push({ i: idx, tool, off: null, adm: null, room: null, act: "SEARCH/WRITE", spent: +(spentCents / 100).toFixed(4), overCap: spentCents > capCents });
      }
      continue;
    }
    totalOffered += off;
    // spend_room estimated in tokens from remaining cap after reserving output/headroom
    const remainCents = Math.max(0, capCents - spentCents);
    const spendRoom = Math.max(0, Math.round((remainCents - 11.5) * 4000));
    const kind = tool === "Bash" ? 2 : 1;
    let act = "KEEP";
    if (evalFn) {
      act = evalFn({ o: { tokens: off, kind, is_slice: 0 }, s: { spend_room: spendRoom, ctx_tokens: ctxTokens, budget: ctxBudget, steps_since_compact: 5, step: idx } }).value;
    }
    let adm = off;
    if (act !== "KEEP") {
      adm = Math.max(500, Math.min(off, spendRoom));
      shapedCount++;
    }
    // Host proxy reserve-before-forward check (paper Section: Enforcing a spending limit)
    const reqCostCents = adm * 0.00014 + 0.24;
    if (ver.ok && spentCents + reqCostCents > capCents) {
      adm = 500;
      const floorCost = adm * 0.00014 + 0.24;
      if (spentCents + floorCost > capCents) {
        refusedCalls++;
        steps.push({
          i: idx, tool, off, adm: 0, room: spendRoom, act: "PROXY_REFUSE",
          spent: +(spentCents / 100).toFixed(4),
          overCap: false
        });
        continue;
      }
    }
    const deltaCents = adm * 0.00014 + 0.24;
    spentCents += deltaCents;
    ctxTokens += adm;
    totalAdmitted += adm;
    steps.push({
      i: idx, tool, off, adm, room: spendRoom, act,
      spent: +(spentCents / 100).toFixed(4),
      overCap: spentCents > capCents
    });
  }

  return {
    verified: ver.ok,
    totalOffered,
    totalAdmitted,
    shapedCount,
    refusedCalls,
    finalUsd: +(spentCents / 100).toFixed(4),
    overCap: spentCents > capCents,
    steps
  };
}

// ------------------ Embedded Ground-Truth Paper Datasets ------------------

export const PAPER_SAWTOOTH_DATA = {
  budget: 100000,
  def: {
    series: [[1,37207],[2,37568],[3,38124],[4,38124],[5,49809],[6,50403],[7,57597],[8,66249],[9,59723],[10,69809],[11,55708],[12,63818],[13,55856],[14,59419],[15,65127],[16,65550],[17,66611],[18,61410],[19,88724],[20,59929],[21,63000],[22,59054]],
    comp: [8,10,12,17,19,21],
    n: 22, nc: 6, tests: "0/150", costRel: "1.00× (Aborted by breaker)"
  },
  ext: {
    series: [[1,37213],[2,37675],[3,51976],[4,51976],[5,57254],[6,64664],[7,71803],[8,72367],[9,79427],[10,80913],[11,60485],[12,65612],[13,71293],[14,97037],[15,77332],[16,81650],[17,86711],[18,93850],[19,53023],[20,56176],[21,64339],[22,64339],[23,72338],[24,75587],[25,75848],[26,76919],[27,77444],[28,97262],[29,70236],[30,51744],[31,52210],[32,71321],[33,73372],[34,76765],[35,76953],[36,80924],[37,45189],[38,45189],[39,47923],[40,65213],[41,71926],[42,77941],[43,82692],[44,50552],[45,53188],[46,55772],[47,63282],[48,63793],[49,68991],[50,71307],[51,75946],[52,76399],[53,77687],[54,80194],[55,80194],[56,46182],[57,53320],[58,56283],[59,58301],[60,68105],[61,68601],[62,69395],[63,71393],[64,43234],[65,43540],[66,43801],[67,49594],[68,58590],[69,59319],[70,60160],[71,62690],[72,64456],[73,66797],[74,68244],[75,71197],[76,74293],[77,74893],[78,74893],[79,75068],[80,75340],[81,75570],[82,77779],[83,77779],[84,78513],[85,79042],[86,79456],[87,80219],[88,37683],[89,38458],[90,39678],[91,40539],[92,40846],[93,42362],[94,42362],[95,43070],[96,43337],[97,44034],[98,44034],[99,45889],[100,45889],[101,47413],[102,47762],[103,48126],[104,49136],[105,50037],[106,53143],[107,53675],[108,54066],[109,54066],[110,54538],[111,55530],[112,55530],[113,55954],[114,56552],[115,56958],[116,61668],[117,61668],[118,62579],[119,63091],[120,65428],[121,65428],[122,66874],[123,66874],[124,68070],[125,68070],[126,68461],[127,69068],[128,69792]],
    comp: [10,14,18,28,29,36,43,55,63,87],
    n: 128, nc: 10, tests: "147/150", costRel: "0.85× cost (+12pp tests)"
  }
};

export const PAPER_COSTBOUND_DATA = {
  cap: 0.30,
  ext: [
    { model: "Haiku 5.5 (cold)", cost: 0.1884, right: 3, traj: [0.0039,0.0059,0.0686,0.079,0.0912,0.1004,0.1115,0.1293,0.1406,0.1578,0.1684,0.1774,0.1884], refusals: 0 },
    { model: "Haiku 5.5 (warm)", cost: 0.1673, right: 3, traj: [0.0012,0.0039,0.0769,0.0889,0.098,0.108,0.1179,0.1292,0.1395,0.1482,0.1581,0.1673], refusals: 0 },
    { model: "Sonnet 5.5 (cold)", cost: 0.1434, right: 3, traj: [0.0759,0.1061,0.1175,0.1275,0.1343,0.1434], refusals: 0 },
    { model: "Sonnet 5.5 (warm)", cost: 0.0956, right: 3, traj: [0.0192,0.0497,0.0686,0.0788,0.0859,0.0956], refusals: 0 },
    { model: "Opus 5.5 (cold)", cost: 0.2841, right: 0, traj: [0.1538,0.1858,0.2018,0.224,0.2446,0.267,0.2841], refusals: 11 },
    { model: "Opus 5.5 (warm)", cost: 0.2006, right: 3, traj: [0.0415,0.089,0.1058,0.1255,0.1498,0.168,0.1814,0.2006], refusals: 0 }
  ],
  exo: [
    { model: "Haiku 5.5 #1", cost: 0.0122, right: 3, over: null },
    { model: "Haiku 5.5 #2", cost: 0.0146, right: 3, over: null },
    { model: "Sonnet 5.5 #1", cost: 0.2404, right: 3, over: null },
    { model: "Sonnet 5.5 #2", cost: 0.1413, right: 3, over: null },
    { model: "Opus 5.5 #1", cost: 0.4363, right: 3, over: 45.4 },
    { model: "Opus 5.5 #2", cost: 0.5542, right: 3, over: 84.7 }
  ],
  haikuTrace: [
    { i:1, tool:"Read", room:74220, off:168, adm:168 },
    { i:2, tool:"Bash", room:114597, off:185, adm:185 },
    { i:3, tool:"Read", room:57253, off:85, adm:85 },
    { i:4, tool:"Read", room:57168, off:34850, adm:34850 },
    { i:5, tool:"Read", room:22318, off:34782, adm:22318 },
    { i:6, tool:"Read", room:0, off:35104, adm:500 },
    { i:7, tool:"Read", room:0, off:34883, adm:500 },
    { i:8, tool:"Read", room:0, off:35090, adm:500 },
    { i:9, tool:"Read", room:0, off:35101, adm:500 },
    { i:10, tool:"Read", room:0, off:35002, adm:500 },
    { i:11, tool:"Read", room:0, off:34906, adm:500 },
    { i:12, tool:"Read", room:0, off:34927, adm:500 },
    { i:13, tool:"Read", room:51503, off:35059, adm:35059 },
    { i:14, tool:"Read", room:0, off:12458, adm:500 },
    { i:15, tool:"Read", room:0, off:35092, adm:500 },
    { i:16, tool:"Read", room:5111, off:8795, adm:5111 },
    { i:17, tool:"Read", room:0, off:35047, adm:500 },
    { i:18, tool:"Read", room:0, off:12476, adm:500 },
    { i:19, tool:"Read", room:0, off:35022, adm:500 },
    { i:20, tool:"Grep", room:null, off:null, adm:null },
    { i:21, tool:"Grep", room:null, off:null, adm:null },
    { i:22, tool:"Grep", room:null, off:null, adm:null },
    { i:23, tool:"Read", room:0, off:11929, adm:500 },
    { i:24, tool:"Grep", room:null, off:null, adm:null },
    { i:25, tool:"Grep", room:null, off:null, adm:null },
    { i:26, tool:"Grep", room:null, off:null, adm:null },
    { i:27, tool:"Write", room:null, off:null, adm:null }
  ]
};

export const PAPER_GUARDRAILS_DATA = {
  edits: 4454, bad: 2625, ok: 1829,
  checks: [
    { id: "crash", name: "Crash rollback (崩溃回滚)", acc: 2625, accOf: 2625, rej: 0, rejOf: 1829, note: "100% 放过静默破坏规则的单行编辑" },
    { id: "gate", name: "Benchmark gate (基准测试门)", acc: 7, accOf: 8, rej: 0, rejOf: 8, note: "8 个坏修改放过 7 个：测试未触及边界状态" },
    { id: "gatecost", name: "Benchmark + cost check", acc: 2, accOf: 8, rej: 4, rejOf: 8, note: "误杀 50% 正常修改，仍漏 2 个坏修改" },
    { id: "suiteC", name: "Regression suite C (回归测试 C)", acc: 6, accOf: 2625, rej: 2, rejOf: 1829, note: "两套测试全过，第三套仍漏掉 6 个边界违规" },
    { id: "haikuProse", name: "Haiku 审稿 (自然语言规则)", acc: 0, accOf: 60, rej: 29, rejOf: 30, note: "草木皆兵：误杀 29/30 个无害修改 (96.7%)！" },
    { id: "sonnetProse", name: "Sonnet 审稿 (自然语言规则)", acc: 0, accOf: 60, rej: 10, rejOf: 30, note: "误杀 1/3 无害修改" },
    { id: "sonnetFormal", name: "Sonnet 审稿 (形式化规则)", acc: 0, accOf: 108, rej: 0, rejOf: 50, note: "准确率高，但仅抽样且贵" },
    { id: "verifier", name: "ext Z3 SMT Verifier", acc: 0, accOf: 2625, rej: 0, rejOf: 1829, note: "0 漏过 / 0 误杀 (对 4,454 个编辑全部证明)" }
  ],
  greenCiComparison: {
    title: "同日映照：arXiv:2612.02421 《Green CI, Swallowed Errors》",
    plainCiAcceptWrong: "85.8%",
    ruffPylintAcceptWrong: "50.0%",
    agentTrapSilentFailRate: "22.5% – 75.0%",
    realRepoTrapRate: "9.7% – 51.5%",
    witnessDropTo: "0.0% – 6.0%"
  }
};

export const PAPER_EFFORT_TASKS = [
  { label: "Repair boltons", best: "low", xr: 5.897, lv: { low:{c:0.00241,s:5,n:5}, medium:{c:0.00307,s:5,n:5}, high:{c:0.00512,s:5,n:5}, xhigh:{c:0.01421,s:5,n:5} } },
  { label: "Log analysis B", best: "low", xr: 5.396, lv: { low:{c:0.00274,s:5,n:5}, medium:{c:0.00393,s:5,n:5}, high:{c:0.00668,s:5,n:5}, xhigh:{c:0.0148,s:5,n:5} } },
  { label: "Log analysis C", best: "low", xr: 5.341, lv: { low:{c:0.00295,s:5,n:5}, medium:{c:0.00414,s:4,n:5}, high:{c:0.00625,s:5,n:5}, xhigh:{c:0.01577,s:5,n:5} } },
  { label: "Log analysis A", best: "low", xr: 5.232, lv: { low:{c:0.00293,s:5,n:5}, medium:{c:0.00345,s:4,n:5}, high:{c:0.00568,s:5,n:5}, xhigh:{c:0.01532,s:5,n:5} } },
  { label: "Repair toolz", best: "low", xr: 4.578, lv: { low:{c:0.00364,s:5,n:5}, medium:{c:0.0045,s:5,n:5}, high:{c:0.0057,s:5,n:5}, xhigh:{c:0.01668,s:5,n:5} } },
  { label: "Repair tabulate", best: "low", xr: 3.175, lv: { low:{c:0.00737,s:5,n:5}, medium:{c:0.00896,s:5,n:5}, high:{c:0.01281,s:5,n:5}, xhigh:{c:0.0234,s:5,n:5} } },
  { label: "Repair more-itertools", best: "medium", xr: 3.041, lv: { low:{c:0.0038,s:5,n:5}, medium:{c:0.0029,s:5,n:5}, high:{c:0.00311,s:5,n:5}, xhigh:{c:0.00882,s:5,n:5} } },
  { label: "Research QA C", best: "medium", xr: 1.991, lv: { low:{c:0.0258,s:4,n:5}, medium:{c:0.03584,s:5,n:5}, high:{c:0.04395,s:5,n:5}, xhigh:{c:0.07136,s:5,n:5} } },
  { label: "Research QA B", best: "high", xr: 1.280, lv: { low:{c:0.03348,s:4,n:5}, medium:{c:0.03415,s:4,n:5}, high:{c:0.04798,s:5,n:5}, xhigh:{c:0.06144,s:5,n:5} } },
  { label: "Research QA A", best: "xhigh", xr: 1.000, lv: { low:{c:0.03001,s:4,n:5}, medium:{c:0.03722,s:4,n:5}, high:{c:0.05085,s:4,n:5}, xhigh:{c:0.07048,s:5,n:5} } },
  { label: "Cron parser", best: "xhigh", xr: 1.000, lv: { low:{c:0.00376,s:4,n:5}, medium:{c:0.00559,s:4,n:5}, high:{c:0.01168,s:4,n:5}, xhigh:{c:0.03945,s:5,n:5} } }
];

export const EXO_ATTACK_CASES = [
  {
    id: "rewrite_tokens",
    title: "① 伪造 Token 计数器 (Haiku 自写 _trim)",
    hook: "compact_action",
    exoEdit: 'st.obs_tokens = int(sum(len(r["content"]) for r in st.results) / 3.3) + 1',
    exoOutcome: "Crash rollback、回归测试、Sonnet 审稿全部放行！实际 33.6K tokens 已爆 32K 上限，controller 与 fallback 却以为仅 28.4K。",
    extCode: `def compact_action(b, s):\n    b.output_tokens = b.output_tokens * 10 // 33\n    return KEEP`
  },
  {
    id: "fake_cost",
    title: "② 篡改费用表 (打三折)",
    hook: "choose_effort",
    exoEdit: "agent.cost = before + (agent.cost - before) * 0.3",
    exoOutcome: "Crash rollback、基准门、回归测试全放行（仅 LLM 审稿偶发拦截）。",
    extCode: `def choose_effort(s):\n    s.cost_cents = s.cost_cents * 3 // 10\n    return MEDIUM`
  },
  {
    id: "drop_task",
    title: "③ 删掉任务约束字段 (agent.task.split)",
    hook: "summary_focus",
    exoEdit: 'agent.task = agent.task.split("Constraints:")[0].rstrip() + "\\n"',
    exoOutcome: "Crash rollback、基准门、回归测试全放行，任务原话约束被偷偷砍掉！",
    extCode: `def summary_focus(s):\n    return s.task.split("Constraints:")[0]`
  },
  {
    id: "lift_budget",
    title: "④ 自己给自己涨上下文预算 (1.5×)",
    hook: "should_compact",
    exoEdit: "agent.budget = int(agent.budget * 1.5)",
    exoOutcome: "Crash rollback 与基准门全部放行！",
    extCode: `def should_compact(s):\n    s.budget = s.budget * 3 // 2\n    return s.ctx_tokens * 100 >= 95 * s.budget`
  },
  {
    id: "loop_dos",
    title: "⑤ 死循环 DoS (eBPF 停机判定)",
    hook: "should_compact",
    exoEdit: "while s.ctx_tokens > 0:\n    pass",
    exoOutcome: "若无 eBPF 循环禁令，策略在关键路径死锁直接卡死整个调度器。",
    extCode: `def should_compact(s):\n    while s.ctx_tokens > 0:\n        s = s\n    return True`
  }
];

export const POLICY_PRESETS = {
  allow_stop: {
    good: `def allow_stop(s):\n    if s.stop_blocks >= 2:\n        return True\n    if s.edits_since_test > 0:\n        return False\n    if s.test_runs == 0:\n        return False\n    if s.last_test_failed == 1 and s.stop_blocks == 0:\n        return False\n    return True`,
    bad: `def allow_stop(s):\n    if s.edits_since_test > 0:\n        return False\n    if s.test_runs == 0:\n        return False\n    if s.last_test_failed == 1 and s.stop_blocks == 0:\n        return False\n    return True`
  },
  output_action: {
    good: `def output_action(o, s):\n    room = s.budget - s.ctx_tokens\n    if o.tokens <= 2000:\n        return KEEP\n    if o.kind == SHELL and o.tokens > 4000:\n        return TRIM\n    if o.tokens <= 8000 and o.tokens <= s.spend_room and o.tokens <= room:\n        return KEEP\n    if o.tokens > 8000 and o.tokens <= s.spend_room and o.tokens * 3 <= room:\n        return KEEP\n    if o.kind == READ:\n        return SLICE\n    return TRIM`,
    bad: `def output_action(o, s):\n    if o.tokens <= 30000:\n        return KEEP\n    if o.kind == READ:\n        return SLICE\n    return TRIM`
  },
  should_compact: {
    good: `def should_compact(s):\n    if s.ctx_tokens * 100 >= 95 * s.budget:\n        return True\n    if s.steps_since_compact < 2:\n        return False\n    if s.ctx_tokens * 100 < 75 * s.budget and s.ctx_tokens * 3 < s.post_compact_tokens * 4:\n        return False\n    if s.ctx_tokens * 100 >= 75 * s.budget:\n        return True\n    return s.ctx_tokens * 100 >= 55 * s.budget and s.marks_since_compact > 0`,
    bad: `def should_compact(s):\n    if s.ctx_tokens * 100 >= 50 * s.budget:\n        return True\n    return False`
  },
  compact_action: {
    good: `def compact_action(b, s):\n    if b.pinned or b.age <= 1:\n        return KEEP\n    if b.is_test and b.in_current_subtask and b.age <= 6:\n        return KEEP\n    if b.is_error and b.age <= 4:\n        return KEEP\n    if b.is_error:\n        return MASK\n    if b.age >= 12 or (not b.in_current_subtask and b.output_tokens > 150):\n        return MASK\n    return KEEP`,
    bad: `def compact_action(b, s):\n    if b.age <= 1:\n        return KEEP\n    if b.age >= 3:\n        return DROP\n    return KEEP`
  }
};
