(function (root) {
  'use strict';

  // ---------- LEB128 & Binary Helpers ----------
  function uleb(n) {
    const out = [];
    let v = n >>> 0;
    do {
      let b = v & 0x7f;
      v >>>= 7;
      if (v !== 0) b |= 0x80;
      out.push(b);
    } while (v !== 0);
    return out;
  }

  function sleb(n) {
    const out = [];
    let v = n | 0;
    let more = true;
    while (more) {
      let b = v & 0x7f;
      v >>= 7;
      const signBit = (b & 0x40) !== 0;
      if ((v === 0 && !signBit) || (v === -1 && signBit)) {
        more = false;
      } else {
        b |= 0x80;
      }
      out.push(b);
    }
    return out;
  }

  function sleb64(n) {
    const out = [];
    let v = BigInt(n);
    while (true) {
      const b = Number(v & 0x7fn);
      v >>= 7n;
      const signBit = (b & 0x40) !== 0;
      if ((v === 0n && !signBit) || (v === -1n && signBit)) {
        out.push(b);
        break;
      }
      out.push(b | 0x80);
    }
    return out;
  }

  function readUleb(bytes, pos) {
    let res = 0, shift = 0, p = pos;
    while (p < bytes.length) {
      const b = bytes[p++];
      res |= (b & 0x7f) << shift;
      if ((b & 0x80) === 0) return [res >>> 0, p];
      shift += 7;
    }
    throw new Error('Unexpected EOF in uleb128');
  }

  function readSleb(bytes, pos) {
    let res = 0, shift = 0, p = pos, b = 0;
    while (p < bytes.length) {
      b = bytes[p++];
      res |= (b & 0x7f) << shift;
      shift += 7;
      if ((b & 0x80) === 0) break;
    }
    if (shift < 32 && (b & 0x40)) res |= (~0 << shift);
    return [res | 0, p];
  }

  function readHeapIdxOrAbs(bytes, pos) {
    // HeapType in binary is s33: negative 1-byte encodings 0x69..0x74, else non-negative typeidx
    const first = bytes[pos];
    if ((first & 0x40) !== 0 && (first & 0x80) === 0) {
      // Negative single-byte sleb (abstract heap type)
      return [{ kind: 'abs', code: first }, pos + 1];
    }
    const [val, next] = readSleb(bytes, pos);
    if (val < 0) return [{ kind: 'abs', code: first & 0x7f }, next];
    return [{ kind: 'idx', idx: val }, next];
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(str));
    const out = [];
    for (let i = 0; i < str.length; i++) out.push(str.charCodeAt(i) & 0xff);
    return out;
  }

  function bytesToStr(arr) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(new Uint8Array(arr));
    return String.fromCharCode(...arr);
  }

  function section(id, payload) {
    return [id, ...uleb(payload.length), ...payload];
  }

  function toHex(bytes) {
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(' ');
  }

  // ---------- Type Helpers ----------
  const ABS_HEAP_CODES = {
    noexn: 0x74, nofunc: 0x73, noextern: 0x72, none: 0x71,
    func: 0x70, extern: 0x6f, any: 0x6e, eq: 0x6d, i31: 0x6c,
    struct: 0x6b, array: 0x6a, exn: 0x69
  };
  const CODE_TO_ABS = Object.fromEntries(Object.entries(ABS_HEAP_CODES).map(([k, v]) => [v, k]));
  const NUM_CODES = { i32: 0x7f, i64: 0x7e, f32: 0x7d, f64: 0x7c, v128: 0x7b, i8: 0x78, i16: 0x77 };
  const CODE_TO_NUM = { 0x7f: 'i32', 0x7e: 'i64', 0x7d: 'f32', 0x7c: 'f64', 0x7b: 'v128', 0x78: 'i8', 0x77: 'i16' };

  function fmtTypeWax(t) {
    if (!t) return 'void';
    if (typeof t === 'string') return t;
    if (t.kind === 'ref') return (t.nullable ? '&?' : '&') + t.heap;
    return String(t);
  }

  function fmtTypeWat(t) {
    if (!t) return '';
    if (typeof t === 'string') return t;
    if (t.kind === 'ref') {
      const h = ABS_HEAP_CODES[t.heap] ? t.heap : '$' + t.heap;
      return t.nullable ? `(ref null ${h})` : `(ref ${h})`;
    }
    return String(t);
  }

  function sameType(a, b) {
    return fmtTypeWax(a) === fmtTypeWax(b);
  }

  function isRefType(t) {
    return t && typeof t === 'object' && t.kind === 'ref';
  }

  function isSubtype(sub, sup, typeDefs) {
    if (sameType(sub, sup)) return true;
    if (typeof sub === 'string' || typeof sup === 'string') return false;
    if (!isRefType(sub) || !isRefType(sup)) return false;
    if (sub.nullable && !sup.nullable) return false;
    return isHeapSubtype(sub.heap, sup.heap, typeDefs || {});
  }

  function isHeapSubtype(subH, supH, typeDefs) {
    if (subH === supH) return true;
    if (supH === 'any') return ['eq', 'i31', 'struct', 'array', 'none'].includes(subH) || Boolean(typeDefs[subH] && typeDefs[subH].kind !== 'func');
    if (supH === 'eq') return ['i31', 'struct', 'array', 'none'].includes(subH) || Boolean(typeDefs[subH] && (typeDefs[subH].kind === 'struct' || typeDefs[subH].kind === 'array'));
    if (supH === 'struct') return subH === 'none' || Boolean(typeDefs[subH] && typeDefs[subH].kind === 'struct');
    if (supH === 'array') return subH === 'none' || Boolean(typeDefs[subH] && typeDefs[subH].kind === 'array');
    if (supH === 'i31') return subH === 'none';
    if (supH === 'func') return subH === 'nofunc' || Boolean(typeDefs[subH] && typeDefs[subH].kind === 'func');
    if (supH === 'extern') return subH === 'noextern';
    if (supH === 'exn') return subH === 'noexn';
    if (subH === 'none') return supH !== 'func' && supH !== 'nofunc' && supH !== 'extern' && supH !== 'noextern' && supH !== 'exn' && supH !== 'noexn';
    if (subH === 'nofunc') return supH === 'func' || Boolean(typeDefs[supH] && typeDefs[supH].kind === 'func');
    if (subH === 'noextern') return supH === 'extern';
    if (subH === 'noexn') return supH === 'exn';
    // Check declared struct supertype chain
    let cur = typeDefs[subH];
    while (cur && cur.super) {
      if (cur.super === supH) return true;
      cur = typeDefs[cur.super];
    }
    return false;
  }

  // ---------- Wax Diagnostic Formatter ----------
  class WaxDiagError extends Error {
    constructor(message, line, col, len, source, hint) {
      super(message);
      this.name = 'WaxDiagError';
      this.line = line || 1;
      this.col = col || 1;
      this.len = len || 1;
      this.source = source || '';
      this.hint = hint || '';
    }
    format(filename = 'input.wax') {
      const lines = this.source.split('\n');
      const idx = Math.max(0, Math.min(lines.length - 1, this.line - 1));
      const lnStr = String(this.line);
      const pad = ' '.repeat(lnStr.length);
      const out = [`Error: ${this.message}`, ` ${pad}──➤ ${filename}:${this.line}:${this.col}`];
      if (idx > 0) out.push(` ${String(this.line - 1).padStart(lnStr.length)} │ ${lines[idx - 1]}`);
      out.push(` ${lnStr} │ ${lines[idx] || ''}`);
      out.push(` ${pad} · ${' '.repeat(Math.max(0, this.col - 1))}${'^'.repeat(Math.max(1, this.len))}`);
      if (idx + 1 < lines.length) out.push(` ${String(this.line + 1).padStart(lnStr.length)} │ ${lines[idx + 1]}`);
      if (this.hint) out.push(`Hint: ${this.hint}`);
      return out.join('\n');
    }
  }

  // ---------- Lexer ----------
  function tokenize(source) {
    const tokens = [];
    let i = 0, line = 1, col = 1;
    const n = source.length;
    const push = (type, val, l, c, len) => tokens.push({ type, val, line: l, col: c, len: len || String(val).length });

    while (i < n) {
      const ch = source[i];
      if (ch === '\n') { i++; line++; col = 1; continue; }
      if (ch === ' ' || ch === '\t' || ch === '\r') { i++; col++; continue; }
      if (ch === '/' && source[i + 1] === '/') {
        while (i < n && source[i] !== '\n') i++;
        continue;
      }
      if (ch === '/' && source[i + 1] === '*') {
        i += 2; col += 2;
        while (i < n && !(source[i] === '*' && source[i + 1] === '/')) {
          if (source[i] === '\n') { line++; col = 1; i++; } else { i++; col++; }
        }
        i += 2; col += 2;
        continue;
      }
      const sl = line, sc = col;
      if (ch === '#' && source[i + 1] === '[') {
        push('#[', '#[', sl, sc, 2); i += 2; col += 2; continue;
      }
      if (ch === '"' ) {
        let j = i + 1, s = '';
        while (j < n && source[j] !== '"') {
          if (source[j] === '\\' && j + 1 < n) { s += source[j + 1]; j += 2; }
          else { s += source[j]; j++; }
        }
        j++;
        push('STR', s, sl, sc, j - i);
        col += (j - i); i = j; continue;
      }
      if (ch === '&') {
        if (source[i + 1] === '?') { push('&?', '&?', sl, sc, 2); i += 2; col += 2; continue; }
        if (source[i + 1] === '&') { push('OP', '&&', sl, sc, 2); i += 2; col += 2; continue; }
        push('&', '&', sl, sc, 1); i++; col++; continue;
      }
      // Multi-char operators
      const two = source.slice(i, i + 2);
      const three = source.slice(i, i + 3);
      if (three === '<=s' || three === '<=u' || three === '>=s' || three === '>=u') {
        push('OP', three, sl, sc, 3); i += 3; col += 3; continue;
      }
      if (['..', '->', '=>', '==', '!=', '+=', '-=', '*=', '/=', '<s', '<u', '>s', '>u', '<=', '>=', '||'].includes(two)) {
        push(two === '..' || two === '->' || two === '=>' ? two : 'OP', two, sl, sc, 2);
        i += 2; col += 2; continue;
      }
      if ('{}()[];:,.+-*/%<>!='.includes(ch)) {
        const isOp = '+-*/%<>!='.includes(ch);
        push(isOp ? 'OP' : ch, ch, sl, sc, 1);
        i++; col++; continue;
      }
      if (ch === '\'' && /[a-zA-Z_]/.test(source[i + 1] || '')) {
        let j = i + 1;
        while (j < n && /[a-zA-Z0-9_']/.test(source[j])) j++;
        push('LABEL', source.slice(i, j), sl, sc, j - i);
        col += (j - i); i = j; continue;
      }
      if (/[0-9]/.test(ch)) {
        let j = i;
        if (source.slice(i, i + 2).toLowerCase() === '0x') {
          j += 2; while (j < n && /[0-9a-fA-F_]/.test(source[j])) j++;
          push('NUM', source.slice(i, j), sl, sc, j - i);
        } else {
          while (j < n && /[0-9_]/.test(source[j])) j++;
          let isFloat = false;
          if (source[j] === '.' && /[0-9]/.test(source[j + 1] || '')) {
            isFloat = true; j++; while (j < n && /[0-9_]/.test(source[j])) j++;
          }
          push(isFloat ? 'FLOAT' : 'NUM', source.slice(i, j).replace(/_/g, ''), sl, sc, j - i);
        }
        col += (j - i); i = j; continue;
      }
      if (/[a-zA-Z_]/.test(ch)) {
        let j = i;
        while (j < n && /[a-zA-Z0-9_']/.test(source[j])) j++;
        const word = source.slice(i, j);
        const kws = ['type', 'open', 'mut', 'fn', 'let', 'if', 'else', 'while', 'loop', 'return', 'become', 'match', 'null', 'is', 'as', 'br', 'br_if', 'rec', 'import', 'const'];
        push(kws.includes(word) ? word : 'ID', word, sl, sc, word.length);
        col += (j - i); i = j; continue;
      }
      throw new WaxDiagError(`Unexpected character '${ch}'`, sl, sc, 1, source);
    }
    push('EOF', '', line, col, 1);
    return tokens;
  }

  // ---------- Conditional Specialization Helper ----------
  function evalCondExpr(exprText, defines) {
    const txt = exprText.trim();
    if (!defines || Object.keys(defines).length === 0) return { resolved: false, raw: txt };
    const parseVal = v => {
      if (v === 'true') return true;
      if (v === 'false') return false;
      if (/^".*"$/.test(v)) return v.slice(1, -1);
      if (/^\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)$/.test(v)) {
        return v.replace(/[()\s]/g, '').split(',').map(Number);
      }
      return v;
    };
    const cmpVer = (a, b) => {
      const pa = String(a).split('.').map(Number);
      const pb = Array.isArray(b) ? b : String(b).split('.').map(Number);
      for (let i = 0; i < 3; i++) {
        if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
      }
      return 0;
    };
    const evalInner = s => {
      s = s.trim();
      if (s.startsWith('not(') && s.endsWith(')')) {
        const inner = evalInner(s.slice(4, -1));
        return inner.resolved ? { resolved: true, val: !inner.val } : inner;
      }
      if (s.startsWith('all(') && s.endsWith(')')) {
        const parts = splitTopArgs(s.slice(4, -1));
        let allRes = true, acc = true;
        for (const p of parts) {
          const r = evalInner(p);
          if (!r.resolved) { allRes = false; break; }
          acc = acc && r.val;
        }
        return allRes ? { resolved: true, val: acc } : { resolved: false, raw: s };
      }
      if (s.startsWith('any(') && s.endsWith(')')) {
        const parts = splitTopArgs(s.slice(4, -1));
        let allRes = true, acc = false;
        for (const p of parts) {
          const r = evalInner(p);
          if (!r.resolved) { allRes = false; break; }
          acc = acc || r.val;
        }
        return allRes ? { resolved: true, val: acc } : { resolved: false, raw: s };
      }
      const eqM = s.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*(=|!=|>=|<=|>|<)\s*(.+)$/);
      if (eqM) {
        const [, k, op, rhs] = eqM;
        if (!(k in defines)) return { resolved: false, raw: s };
        const lhsVal = defines[k], rhsVal = parseVal(rhs.trim());
        if (op === '=') return { resolved: true, val: lhsVal === rhsVal };
        if (op === '!=') return { resolved: true, val: lhsVal !== rhsVal };
        const d = cmpVer(lhsVal, rhsVal);
        if (op === '>=') return { resolved: true, val: d >= 0 };
        if (op === '<=') return { resolved: true, val: d <= 0 };
        if (op === '>') return { resolved: true, val: d > 0 };
        if (op === '<') return { resolved: true, val: d < 0 };
      }
      if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s)) {
        if (!(s in defines)) return { resolved: false, raw: s };
        return { resolved: true, val: Boolean(defines[s]) };
      }
      return { resolved: false, raw: s };
    };
    return evalInner(txt);
  }

  function splitTopArgs(s) {
    const out = []; let depth = 0, cur = '';
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '(') depth++;
      else if (c === ')') depth--;
      if (c === ',' && depth === 0) { out.push(cur); cur = ''; }
      else cur += c;
    }
    if (cur.trim()) out.push(cur);
    return out;
  }

  // ---------- Parser ----------
  function parseWax(source, defines) {
    const tokens = tokenize(source);
    let pos = 0;
    const peek = (k = 0) => tokens[Math.min(pos + k, tokens.length - 1)];
    const eat = (type, msg) => {
      const t = peek();
      if (t.type !== type) throw new WaxDiagError(msg || `Expecting '${type}', got '${t.val || t.type}'`, t.line, t.col, t.len, source);
      pos++; return t;
    };
    const match = (type) => { if (peek().type === type) { pos++; return tokens[pos - 1]; } return null; };

    function parseType() {
      const t = peek();
      if (t.type === '&' || t.type === '&?') {
        const nullable = t.type === '&?';
        pos++;
        const id = eat('ID', 'Expecting heap type after reference prefix');
        return { kind: 'ref', nullable, heap: id.val, line: t.line, col: t.col };
      }
      if (t.type === 'ID') {
        pos++;
        return t.val;
      }
      throw new WaxDiagError(`Expecting a type, got '${t.val}'`, t.line, t.col, t.len, source);
    }

    function parseAttrs() {
      const attrs = [];
      while (peek().type === '#[') {
        const start = eat('#[');
        if (peek().type === 'if') {
          pos++;
          eat('(', "Expecting '(' after #[if");
          let depth = 1, raw = '';
          while (depth > 0 && peek().type !== 'EOF') {
            const tk = tokens[pos++];
            if (tk.type === '(') depth++;
            else if (tk.type === ')') { depth--; if (depth === 0) break; }
            raw += (tk.type === 'STR' ? `"${tk.val}"` : tk.val) + (tk.type === ',' ? ', ' : '');
          }
          eat(']', "Expecting ']' after #[if(...)]");
          attrs.push({ kind: 'if', expr: raw.trim(), line: start.line, col: start.col });
        } else {
          const name = eat('ID', 'Expecting attribute name');
          let value = null;
          if (match('OP')) { // '='
            const s = eat('STR', 'Expecting string value for attribute');
            value = s.val;
          }
          eat(']', "Expecting ']'");
          attrs.push({ kind: name.val, value, line: start.line, col: start.col });
        }
      }
      return attrs;
    }

    function parseBlock() {
      eat('{', "Expecting '{'");
      const stmts = [];
      while (peek().type !== '}' && peek().type !== 'EOF') {
        stmts.push(parseStmt());
      }
      eat('}', "Expecting '}'");
      return stmts;
    }

    function parseStmt() {
      // Optional #[if(...)] on statement
      const attrs = parseAttrs();
      if (attrs.some(a => a.kind === 'if')) {
        const cond = attrs.find(a => a.kind === 'if');
        const inner = parseStmt();
        const res = evalCondExpr(cond.expr, defines);
        if (!res.resolved) {
          throw new WaxDiagError('Conditional annotations cannot be emitted to the WebAssembly binary format.', cond.line, cond.col, 4, source, 'Resolve conditionals with -D/--define (e.g. -D effects=cps).');
        }
        return res.val ? inner : { kind: 'nop', line: cond.line, col: cond.col };
      }

      const t = peek();
      if (t.type === 'let') {
        pos++;
        const id = eat('ID', 'Expecting local variable name');
        let typ = null;
        if (match(':')) typ = parseType();
        let init = null;
        if (peek().type === 'OP' && peek().val === '=') {
          pos++;
          init = parseExpr();
        }
        eat(';', "Expecting ';'");
        return { kind: 'let', name: id.val, type: typ, init, line: t.line, col: t.col, len: id.len };
      }
      if (t.type === 'return') {
        pos++;
        let val = null;
        if (peek().type !== ';') val = parseExpr();
        eat(';', "Expecting ';'");
        return { kind: 'return', value: val, line: t.line, col: t.col };
      }
      if (t.type === 'become') {
        pos++;
        const val = parseExpr();
        eat(';', "Expecting ';'");
        return { kind: 'become', value: val, line: t.line, col: t.col };
      }
      if (t.type === 'if') {
        pos++;
        const cond = parseExpr();
        const thenBody = parseBlock();
        let elseBody = null;
        if (match('else')) {
          elseBody = peek().type === 'if' ? [parseStmt()] : parseBlock();
        }
        return { kind: 'if', cond, thenBody, elseBody, line: t.line, col: t.col };
      }
      if (t.type === 'while') {
        pos++;
        const cond = parseExpr();
        let step = null;
        if (match(':')) {
          eat('(', "Expecting '(' around while continue-step");
          step = parseStepOrExpr();
          eat(')', "Expecting ')'");
        }
        const body = parseBlock();
        return { kind: 'while', cond, step, body, line: t.line, col: t.col };
      }
      if (t.type === 'match') {
        pos++;
        const scrut = parseExpr();
        eat('{', "Expecting '{' after match scrutinee");
        const arms = [];
        while (peek().type !== '}' && peek().type !== 'EOF') {
          const at = peek();
          let pat;
          if (match('null')) pat = { kind: 'null' };
          else if (at.type === 'ID' && at.val === '_') { pos++; pat = { kind: 'default' }; }
          else if (at.type === 'ID' && peek(1).type === ':') {
            pos++; eat(':');
            const rt = parseType();
            pat = { kind: 'cast', bind: at.val, type: rt };
          } else {
            const rt = parseType();
            pat = { kind: 'cast', bind: null, type: rt };
          }
          eat('=>', "Expecting '=>'");
          if (peek().type !== '{') {
            const bad = peek();
            throw new WaxDiagError('Expecting a block.', bad.line, bad.col, bad.len, source);
          }
          const body = parseBlock();
          arms.push({ pat, body, line: at.line, col: at.col });
        }
        eat('}', "Expecting '}'");
        return { kind: 'match', scrutinee: scrut, arms, line: t.line, col: t.col };
      }

      // Assignment or expression statement
      const expr = parseExpr();
      if (peek().type === 'OP' && ['=', '+=', '-=', '*='].includes(peek().val)) {
        const op = tokens[pos++];
        const rhs = parseExpr();
        eat(';', "Expecting ';'");
        return { kind: 'assign', op: op.val, target: expr, value: rhs, line: op.line, col: op.col };
      }
      eat(';', "Expecting ';'");
      return { kind: 'expr', expr, line: t.line, col: t.col };
    }

    function parseStepOrExpr() {
      const lhs = parseExpr();
      if (peek().type === 'OP' && ['=', '+=', '-=', '*='].includes(peek().val)) {
        const op = tokens[pos++];
        const rhs = parseExpr();
        return { kind: 'assign', op: op.val, target: lhs, value: rhs, line: op.line, col: op.col };
      }
      return { kind: 'expr', expr: lhs };
    }

    const PREC = {
      '||': 1, '&&': 2,
      '==': 3, '!=': 3, '<s': 3, '<=s': 3, '>s': 3, '>=s': 3, '<u': 3, '<=u': 3, '>u': 3, '>=u': 3, '<': 3, '<=': 3, '>': 3, '>=': 3,
      'is': 4,
      '+': 5, '-': 5,
      '*': 6, '/': 6, '%': 6,
      'as': 7
    };

    function parseExpr(minPrec = 0) {
      let left = parseUnary();
      while (true) {
        const t = peek();
        let op = null;
        if (t.type === 'OP' && PREC[t.val]) op = t.val;
        else if (t.type === 'is' || t.type === 'as') op = t.type;
        if (!op || PREC[op] < minPrec) break;
        pos++;
        if (op === 'is' || op === 'as') {
          const targetType = parseType();
          left = { kind: op, expr: left, targetType, line: t.line, col: t.col, len: t.len };
        } else {
          const right = parseExpr(PREC[op] + 1);
          left = { kind: 'binop', op, left, right, line: t.line, col: t.col, len: t.len };
        }
      }
      return left;
    }

    function parseUnary() {
      const t = peek();
      if (t.type === 'OP' && (t.val === '-' || t.val === '!')) {
        pos++;
        const operand = parseUnary();
        if (t.val === '-' && operand.kind === 'num') {
          return { kind: 'num', val: -operand.val, isFloat: operand.isFloat, line: t.line, col: t.col };
        }
        return { kind: 'unop', op: t.val, operand, line: t.line, col: t.col };
      }
      return parsePostfix();
    }

    function parsePostfix() {
      let expr = parsePrimary();
      while (true) {
        if (match('.')) {
          const field = eat('ID', 'Expecting field or method name');
          if (match('(')) {
            const args = [];
            while (peek().type !== ')') {
              args.push(parseExpr());
              if (!match(',')) break;
            }
            eat(')');
            expr = { kind: 'method', target: expr, name: field.val, args, line: field.line, col: field.col };
          } else {
            expr = { kind: 'field', target: expr, name: field.val, line: field.line, col: field.col };
          }
        } else if (match('[')) {
          const index = parseExpr();
          eat(']', "Expecting ']'");
          expr = { kind: 'index', target: expr, index, line: expr.line, col: expr.col };
        } else if (match('(')) {
          const args = [];
          while (peek().type !== ')') {
            args.push(parseExpr());
            if (!match(',')) break;
          }
          eat(')');
          expr = { kind: 'call', callee: expr, args, line: expr.line, col: expr.col };
        } else {
          break;
        }
      }
      return expr;
    }

    function parsePrimary() {
      const t = peek();
      if (t.type === 'NUM') {
        pos++;
        const v = t.val.startsWith('0x') || t.val.startsWith('0X') ? parseInt(t.val, 16) : parseInt(t.val, 10);
        return { kind: 'num', val: v, isFloat: false, line: t.line, col: t.col, len: t.len };
      }
      if (t.type === 'FLOAT') {
        pos++;
        return { kind: 'num', val: parseFloat(t.val), isFloat: true, line: t.line, col: t.col, len: t.len };
      }
      if (t.type === 'null') { pos++; return { kind: 'null', line: t.line, col: t.col }; }
      if (t.type === 'ID') { pos++; return { kind: 'var', name: t.val, line: t.line, col: t.col, len: t.len }; }
      if (t.type === '(') {
        pos++;
        const e = parseExpr();
        eat(')', "Expecting ')'");
        return e;
      }
      if (t.type === '{') {
        pos++;
        const fields = [];
        while (peek().type !== '}' && peek().type !== 'EOF') {
          const fn = eat('ID', 'Expecting struct field name');
          eat(':', "Expecting ':'");
          const fv = parseExpr();
          fields.push({ name: fn.val, value: fv });
          if (!match(',')) break;
        }
        eat('}', "Expecting '}'");
        return { kind: 'struct_lit', fields, line: t.line, col: t.col };
      }
      if (t.type === '[') {
        pos++;
        const items = [];
        if (peek().type !== ']') {
          const first = parseExpr();
          if (match(';')) {
            const count = parseExpr();
            eat(']', "Expecting ']'");
            return { kind: 'array_repeat', value: first, count, line: t.line, col: t.col };
          }
          items.push(first);
          while (match(',')) {
            if (peek().type === ']') break;
            items.push(parseExpr());
          }
        }
        eat(']', "Expecting ']'");
        return { kind: 'array_lit', items, line: t.line, col: t.col };
      }
      throw new WaxDiagError(`Unexpected token '${t.val || t.type}'`, t.line, t.col, t.len, source);
    }

    const types = [];
    const funcs = [];

    while (peek().type !== 'EOF') {
      const attrs = parseAttrs();
      if (attrs.some(a => a.kind === 'if')) {
        const cond = attrs.find(a => a.kind === 'if');
        const res = evalCondExpr(cond.expr, defines);
        if (!res.resolved) {
          throw new WaxDiagError('Conditional annotations cannot be emitted to the WebAssembly binary format.', cond.line, cond.col, 4, source, 'Resolve conditionals with -D/--define.');
        }
        if (!res.val) {
          // Skip next top-level item
          if (peek().type === 'type') { while (peek().type !== ';' && peek().type !== 'EOF') pos++; match(';'); }
          else if (peek().type === 'fn') { while (peek().type !== '{' && peek().type !== 'EOF') pos++; parseBlock(); }
          continue;
        }
      }

      if (match('type')) {
        const name = eat('ID', 'Expecting type name');
        let superName = null;
        if (match(':')) superName = eat('ID', 'Expecting supertype name').val;
        eat('OP', "Expecting '='");
        const isOpen = Boolean(match('open'));
        if (match('{')) {
          const fields = [];
          while (peek().type !== '}' && peek().type !== 'EOF') {
            if (match('..')) {
              if (!superName) throw new WaxDiagError("'..' requires a supertype ': <name>'", peek().line, peek().col, 2, source);
              fields.push({ spread: true });
            } else {
              const fn = eat('ID', 'Expecting field name');
              eat(':', "Expecting ':'");
              const mut = Boolean(match('mut'));
              const ft = parseType();
              fields.push({ name: fn.val, mut, type: ft });
            }
            if (!match(',')) break;
          }
          eat('}', "Expecting '}'");
          eat(';', "Expecting ';'");
          types.push({ kind: 'struct', name: name.val, open: isOpen, super: superName, fields, line: name.line });
        } else if (match('[')) {
          const mut = Boolean(match('mut'));
          const elem = parseType();
          eat(']', "Expecting ']'");
          eat(';', "Expecting ';'");
          types.push({ kind: 'array', name: name.val, open: isOpen, super: superName, mut, elem, line: name.line });
        } else {
          throw new WaxDiagError('Unsupported type body', peek().line, peek().col, peek().len, source);
        }
        continue;
      }

      if (match('fn')) {
        const name = eat('ID', 'Expecting function name');
        eat('(', "Expecting '('");
        const params = [];
        while (peek().type !== ')') {
          const pn = eat('ID', 'Expecting parameter name');
          eat(':', "Expecting ':'");
          const pt = parseType();
          params.push({ name: pn.val, type: pt });
          if (!match(',')) break;
        }
        eat(')', "Expecting ')'");
        let result = null;
        if (match('->')) result = parseType();
        const body = parseBlock();
        const exports = attrs.filter(a => a.kind === 'export').map(a => a.value || name.val);
        funcs.push({ name: name.val, params, result, body, exports, line: name.line });
        continue;
      }

      const bad = peek();
      throw new WaxDiagError(`Unexpected top-level token '${bad.val || bad.type}'`, bad.line, bad.col, bad.len, source);
    }

    return { types, funcs };
  }

  // ---------- Type Checker + Lowering to Stack/Wasm Binary ----------
  function compileWax(source, opts = {}) {
    const ast = parseWax(source, opts.defines || null);
    const typeDefs = {};
    const typeList = [];
    ast.types.forEach((td, idx) => {
      if (td.kind === 'struct') {
        const resolvedFields = [];
        for (const f of td.fields) {
          if (f.spread) {
            const sup = typeDefs[td.super];
            if (!sup || sup.kind !== 'struct') throw new WaxDiagError(`Unknown supertype '${td.super}'`, td.line, 1, 4, source);
            for (const sf of sup.fields) resolvedFields.push({ ...sf });
          } else {
            resolvedFields.push(f);
          }
        }
        td.fields = resolvedFields;
      }
      td.idx = idx;
      typeDefs[td.name] = td;
      typeList.push(td);
    });

    const funcMap = {};
    ast.funcs.forEach((fn, idx) => {
      fn.idx = idx;
      funcMap[fn.name] = fn;
    });

    function inferType(expr, env, expected) {
      switch (expr.kind) {
        case 'num':
          if (expr.isFloat) return 'f64';
          if (expected === 'i64' || expected === 'f64' || expected === 'f32') return expected;
          return 'i32';
        case 'null':
          if (expected && isRefType(expected) && expected.nullable) return expected;
          return { kind: 'ref', nullable: true, heap: 'none' };
        case 'var': {
          if (!(expr.name in env)) throw new WaxDiagError(`Unknown identifier '${expr.name}'`, expr.line, expr.col, expr.len, source);
          return env[expr.name];
        }
        case 'struct_lit': {
          let targetName = expected && isRefType(expected) ? expected.heap : null;
          if (!targetName || !typeDefs[targetName] || typeDefs[targetName].kind !== 'struct') {
            // Match by exact field names
            const fnames = expr.fields.map(f => f.name).join(',');
            const cand = typeList.find(td => td.kind === 'struct' && td.fields.map(f => f.name).join(',') === fnames);
            if (!cand) throw new WaxDiagError('Cannot infer struct type for literal', expr.line, expr.col, 1, source);
            targetName = cand.name;
          }
          const sd = typeDefs[targetName];
          expr._structType = targetName;
          for (let i = 0; i < sd.fields.length; i++) {
            const fdef = sd.fields[i];
            const fval = expr.fields.find(f => f.name === fdef.name);
            if (!fval) throw new WaxDiagError(`Missing field '${fdef.name}' in '${targetName}'`, expr.line, expr.col, 1, source);
            const ft = inferType(fval.value, env, fdef.type);
            if (!isSubtype(ft, fdef.type, typeDefs)) {
              throw new WaxDiagError(`Field '${fdef.name}' expects ${fmtTypeWax(fdef.type)}, got ${fmtTypeWax(ft)}`, expr.line, expr.col, 1, source);
            }
          }
          return { kind: 'ref', nullable: false, heap: targetName };
        }
        case 'array_lit': {
          if (!expected || !isRefType(expected) || !typeDefs[expected.heap] || typeDefs[expected.heap].kind !== 'array') {
            throw new WaxDiagError('Array literal requires an explicit array reference type', expr.line, expr.col, 1, source);
          }
          const ad = typeDefs[expected.heap];
          expr._arrayType = expected.heap;
          const elemExp = (ad.elem === 'i8' || ad.elem === 'i16') ? 'i32' : ad.elem;
          for (const it of expr.items) inferType(it, env, elemExp);
          return { kind: 'ref', nullable: false, heap: expected.heap };
        }
        case 'array_repeat': {
          if (!expected || !isRefType(expected) || !typeDefs[expected.heap]) {
            throw new WaxDiagError('Array literal requires an explicit array reference type', expr.line, expr.col, 1, source);
          }
          const ad = typeDefs[expected.heap];
          expr._arrayType = expected.heap;
          const elemExp = (ad.elem === 'i8' || ad.elem === 'i16') ? 'i32' : ad.elem;
          inferType(expr.value, env, elemExp);
          inferType(expr.count, env, 'i32');
          return { kind: 'ref', nullable: false, heap: expected.heap };
        }
        case 'field': {
          const ot = inferType(expr.target, env);
          if (!isRefType(ot) || !typeDefs[ot.heap] || typeDefs[ot.heap].kind !== 'struct') {
            throw new WaxDiagError(`Field access '.${expr.name}' on non-struct type ${fmtTypeWax(ot)}`, expr.line, expr.col, expr.name.length, source);
          }
          const sd = typeDefs[ot.heap];
          const fi = sd.fields.findIndex(f => f.name === expr.name);
          if (fi < 0) throw new WaxDiagError(`Struct '${sd.name}' has no field '${expr.name}'`, expr.line, expr.col, expr.name.length, source);
          expr._structType = sd.name;
          expr._fieldIdx = fi;
          return sd.fields[fi].type;
        }
        case 'method': {
          const ot = inferType(expr.target, env);
          if (expr.name === 'length' && isRefType(ot) && typeDefs[ot.heap] && typeDefs[ot.heap].kind === 'array') {
            return 'i32';
          }
          throw new WaxDiagError(`Unknown method '.${expr.name}()'`, expr.line, expr.col, expr.name.length, source);
        }
        case 'index': {
          const ot = inferType(expr.target, env);
          if (!isRefType(ot) || !typeDefs[ot.heap] || typeDefs[ot.heap].kind !== 'array') {
            throw new WaxDiagError(`Indexing on non-array type ${fmtTypeWax(ot)}`, expr.line, expr.col, 1, source);
          }
          const idxT = inferType(expr.index, env, 'i32');
          if (idxT !== 'i32') throw new WaxDiagError(`Array index must be i32, got ${fmtTypeWax(idxT)}`, expr.line, expr.col, 1, source);
          const ad = typeDefs[ot.heap];
          expr._arrayType = ad.name;
          expr._elemStorage = ad.elem;
          return ad.elem;
        }
        case 'is': {
          const ot = inferType(expr.expr, env);
          if (!isRefType(ot) || !isRefType(expr.targetType)) {
            throw new WaxDiagError(`'is' requires reference types`, expr.line, expr.col, 2, source);
          }
          return 'i32';
        }
        case 'as': {
          const srcT = inferType(expr.expr, env);
          if (expr.targetType === 'i32_u' || expr.targetType === 'i32_s') {
            expr._castMode = expr.targetType;
            if (isRefType(srcT) && srcT.heap === 'i31') return 'i32';
            if (srcT === 'i8' || srcT === 'i16' || srcT === 'i32') return 'i32';
            throw new WaxDiagError(`Cannot cast ${fmtTypeWax(srcT)} as ${expr.targetType}`, expr.line, expr.col, 2, source);
          }
          if (isRefType(expr.targetType)) {
            if (expr.targetType.heap === 'i31' && srcT === 'i32') {
              expr._castMode = 'i31_box';
              return expr.targetType;
            }
            if (isRefType(srcT)) {
              expr._castMode = 'ref_cast';
              return expr.targetType;
            }
          }
          throw new WaxDiagError(`Invalid cast from ${fmtTypeWax(srcT)} to ${fmtTypeWax(expr.targetType)}`, expr.line, expr.col, 2, source);
        }
        case 'unop': {
          const ot = inferType(expr.operand, env);
          if (expr.op === '!') {
            if (ot !== 'i32') throw new WaxDiagError(`'!' expects i32, got ${fmtTypeWax(ot)}`, expr.line, expr.col, 1, source);
            return 'i32';
          }
          return ot;
        }
        case 'binop': {
          const lt = inferType(expr.left, env);
          const rt = inferType(expr.right, env, typeof lt === 'string' && lt !== 'i8' && lt !== 'i16' ? lt : undefined);
          if (expr.op === '==' || expr.op === '!=') {
            if (isRefType(lt) && isRefType(rt)) { expr._opKind = 'ref'; return 'i32'; }
            if (lt === rt && (lt === 'i32' || lt === 'i64')) { expr._opKind = lt; return 'i32'; }
            throw new WaxDiagError(`Cannot compare ${fmtTypeWax(lt)} and ${fmtTypeWax(rt)}`, expr.line, expr.col, expr.len, source);
          }
          if (['<s', '<=s', '>s', '>=s', '<u', '<=u', '>u', '>=u', '<', '<=', '>', '>='].includes(expr.op)) {
            if (lt !== rt) throw new WaxDiagError(`Comparison operands mismatch: ${fmtTypeWax(lt)} vs ${fmtTypeWax(rt)}`, expr.line, expr.col, expr.len, source);
            expr._opKind = lt;
            return 'i32';
          }
          if (lt !== rt) {
            throw new WaxDiagError(`This operator cannot be applied to operands of types ${fmtTypeWax(lt)} and ${fmtTypeWax(rt)}.`, expr.line, expr.col, expr.len, source);
          }
          if (!['i32', 'i64', 'f32', 'f64'].includes(lt)) {
            throw new WaxDiagError(`Arithmetic operator '${expr.op}' cannot apply to ${fmtTypeWax(lt)}.`, expr.line, expr.col, expr.len, source);
          }
          expr._opKind = lt;
          return lt;
        }
        case 'call': {
          if (expr.callee.kind !== 'var' || !funcMap[expr.callee.name]) {
            throw new WaxDiagError(`Unknown function '${expr.callee.name || '?'}'`, expr.line, expr.col, 1, source);
          }
          const fn = funcMap[expr.callee.name];
          if (expr.args.length !== fn.params.length) {
            throw new WaxDiagError(`Function '${fn.name}' expects ${fn.params.length} args, got ${expr.args.length}`, expr.line, expr.col, 1, source);
          }
          for (let i = 0; i < fn.params.length; i++) {
            const at = inferType(expr.args[i], env, fn.params[i].type);
            if (!isSubtype(at, fn.params[i].type, typeDefs)) {
              throw new WaxDiagError(`Arg ${i + 1} of '${fn.name}' expects ${fmtTypeWax(fn.params[i].type)}, got ${fmtTypeWax(at)}`, expr.line, expr.col, 1, source);
            }
          }
          expr._funcIdx = fn.idx;
          return fn.result || 'void';
        }
      }
      throw new WaxDiagError(`Unsupported expression kind '${expr.kind}'`, expr.line || 1, expr.col || 1, 1, source);
    }

    // Type check & collect locals per function
    for (const fn of ast.funcs) {
      const env = {};
      const locals = [];
      const localIdx = {};
      fn.params.forEach((p, idx) => { env[p.name] = p.type; localIdx[p.name] = idx; });
      const allocLocal = (name, typ) => {
        const id = fn.params.length + locals.length;
        locals.push({ name, type: typ, idx: id });
        env[name] = typ;
        localIdx[name] = id;
        return id;
      };

      function checkBlock(stmts, curEnv, expectedRet) {
        const localEnv = { ...curEnv };
        let lastType = 'void';
        for (let i = 0; i < stmts.length; i++) {
          const st = stmts[i];
          const isTail = i === stmts.length - 1;
          if (st.kind === 'nop') continue;
          if (st.kind === 'let') {
            let t = st.type;
            if (st.init) {
              const it = inferType(st.init, localEnv, t);
              if (!t) t = it;
              else if (!isSubtype(it, t, typeDefs)) {
                throw new WaxDiagError(`Cannot assign ${fmtTypeWax(it)} to ${fmtTypeWax(t)}`, st.line, st.col, 3, source);
              }
            }
            if (!t) throw new WaxDiagError(`Local '${st.name}' requires type annotation`, st.line, st.col, st.len, source);
            st._localIdx = allocLocal(st.name, t);
            st._localType = t;
            localEnv[st.name] = t;
            lastType = 'void';
          } else if (st.kind === 'assign') {
            if (st.target.kind === 'var') {
              const vt = env[st.target.name] || localEnv[st.target.name];
              if (!vt) throw new WaxDiagError(`Unknown variable '${st.target.name}'`, st.line, st.col, 1, source);
              const rt = inferType(st.value, localEnv, vt);
              if (st.op === '=' && !isSubtype(rt, vt, typeDefs)) {
                throw new WaxDiagError(`Type mismatch in assignment to '${st.target.name}'`, st.line, st.col, 2, source);
              }
              st._targetIdx = localIdx[st.target.name];
            } else if (st.target.kind === 'field') {
              const ft = inferType(st.target, localEnv);
              const rt = inferType(st.value, localEnv, ft);
              if (!isSubtype(rt, ft, typeDefs)) throw new WaxDiagError('Field assignment type mismatch', st.line, st.col, 2, source);
            } else if (st.target.kind === 'index') {
              const et = inferType(st.target, localEnv);
              inferType(st.value, localEnv, et === 'i8' || et === 'i16' ? 'i32' : et);
            }
            lastType = 'void';
          } else if (st.kind === 'return') {
            if (st.value) {
              const rt = inferType(st.value, localEnv, fn.result);
              if (fn.result && !isSubtype(rt, fn.result, typeDefs)) {
                throw new WaxDiagError(`Return expects ${fmtTypeWax(fn.result)}, got ${fmtTypeWax(rt)}`, st.line, st.col, 6, source);
              }
            }
            lastType = 'void';
          } else if (st.kind === 'become') {
            const rt = inferType(st.value, localEnv, fn.result);
            if (st.value.kind !== 'call') throw new WaxDiagError(`'become' requires a function call`, st.line, st.col, 6, source);
            if (fn.result && !isSubtype(rt, fn.result, typeDefs)) {
              throw new WaxDiagError(`Tail call result expects ${fmtTypeWax(fn.result)}, got ${fmtTypeWax(rt)}`, st.line, st.col, 6, source);
            }
            lastType = 'void';
          } else if (st.kind === 'if') {
            inferType(st.cond, localEnv, 'i32');
            const thenEnv = { ...localEnv };
            if (st.cond.kind === 'is' && st.cond.expr.kind === 'var') {
              thenEnv[st.cond.expr.name] = st.cond.targetType;
            }
            checkBlock(st.thenBody, thenEnv, null);
            if (st.elseBody) checkBlock(st.elseBody, { ...localEnv }, null);
            lastType = 'void';
          } else if (st.kind === 'while') {
            inferType(st.cond, localEnv, 'i32');
            const bodyEnv = { ...localEnv };
            if (st.cond.kind === 'is' && st.cond.expr.kind === 'var') {
              bodyEnv[st.cond.expr.name] = st.cond.targetType;
            }
            checkBlock(st.body, bodyEnv, null);
            if (st.step) checkBlock([st.step], bodyEnv, null);
            lastType = 'void';
          } else if (st.kind === 'match') {
            const stype = inferType(st.scrutinee, localEnv);
            if (!isRefType(stype)) throw new WaxDiagError(`match scrutinee must be a reference, got ${fmtTypeWax(stype)}`, st.line, st.col, 5, source);
            st._scrutType = stype;
            for (const arm of st.arms) {
              const armEnv = { ...localEnv };
              if (arm.pat.kind === 'cast') {
                if (arm.pat.bind) {
                  arm._bindIdx = allocLocal(arm.pat.bind, arm.pat.type);
                  armEnv[arm.pat.bind] = arm.pat.type;
                }
              } else if (arm.pat.kind === 'default' && st.scrutinee.kind === 'var') {
                // Narrow out null if null arm handled earlier
                if (st.arms.some(a => a.pat.kind === 'null') && isRefType(stype)) {
                  armEnv[st.scrutinee.name] = { kind: 'ref', nullable: false, heap: stype.heap };
                }
              }
              checkBlock(arm.body, armEnv, null);
            }
            lastType = 'void';
          } else if (st.kind === 'expr') {
            const et = inferType(st.expr, localEnv, isTail ? expectedRet : undefined);
            st._exprType = et;
            lastType = isTail ? et : 'void';
          }
        }
        return lastType;
      }

      const bodyType = checkBlock(fn.body, env, fn.result);
      if (fn.result && bodyType !== 'void' && !isSubtype(bodyType, fn.result, typeDefs)) {
        throw new WaxDiagError(`Function '${fn.name}' must return ${fmtTypeWax(fn.result)}, got ${fmtTypeWax(bodyType)}`, fn.line, 1, 2, source);
      }
      fn._locals = locals;
      fn._localIdx = localIdx;
      fn._env = env;
    }

    // ---------- Emit Binary .wasm & WAT ----------
    const encHeapType = h => (h in ABS_HEAP_CODES) ? [ABS_HEAP_CODES[h]] : uleb(typeDefs[h].idx);
    const encStorageType = t => {
      if (typeof t === 'string') return [NUM_CODES[t]];
      if (t.kind === 'ref') return [t.nullable ? 0x63 : 0x64, ...encHeapType(t.heap)];
      throw new Error('Unknown storage type');
    };
    const encValType = encStorageType;

    // 1. Type Section (user composite types first, then unique function signatures)
    const typeEntries = [];
    for (const td of typeList) {
      let body;
      if (td.kind === 'struct') {
        body = [0x5f, ...uleb(td.fields.length)];
        for (const f of td.fields) {
          body.push(...encStorageType(f.type), f.mut ? 1 : 0);
        }
      } else if (td.kind === 'array') {
        body = [0x5e, ...encStorageType(td.elem), td.mut ? 1 : 0];
      }
      if (td.open || td.super) {
        const subHdr = td.open ? 0x50 : 0x4f;
        const supList = td.super ? [1, ...uleb(typeDefs[td.super].idx)] : [0];
        typeEntries.push([subHdr, ...supList, ...body]);
      } else {
        typeEntries.push(body);
      }
    }

    const funcTypeMap = new Map();
    const funcTypeIndices = [];
    for (const fn of ast.funcs) {
      const key = fn.params.map(p => fmtTypeWax(p.type)).join(',') + '->' + fmtTypeWax(fn.result);
      let tidx = funcTypeMap.get(key);
      if (tidx === undefined) {
        tidx = typeEntries.length;
        const pBytes = fn.params.flatMap(p => encValType(p.type));
        const rBytes = fn.result ? encValType(fn.result) : [];
        typeEntries.push([0x60, ...uleb(fn.params.length), ...pBytes, ...uleb(fn.result ? 1 : 0), ...rBytes]);
        funcTypeMap.set(key, tidx);
      }
      funcTypeIndices.push(tidx);
    }

    const typeSecPayload = [...uleb(typeEntries.length), ...typeEntries.flat()];
    const funcSecPayload = [...uleb(funcTypeIndices.length), ...funcTypeIndices.flatMap(x => uleb(x))];
    const exportList = [];
    for (const fn of ast.funcs) {
      for (const expName of fn.exports) {
        const nb = utf8Bytes(expName);
        exportList.push([...uleb(nb.length), ...nb, 0x00, ...uleb(fn.idx)]);
      }
    }
    const exportSecPayload = [...uleb(exportList.length), ...exportList.flat()];

    // Emit function bodies
    const codeBodies = [];
    const watFuncs = [];

    for (const fn of ast.funcs) {
      const code = [];
      const emitExpr = (e, labelStack) => {
        switch (e.kind) {
          case 'num':
            if (e.isFloat) {
              const buf = new ArrayBuffer(8);
              new DataView(buf).setFloat64(0, e.val, true);
              code.push(0x44, ...new Uint8Array(buf));
            } else {
              code.push(0x41, ...sleb(e.val));
            }
            return;
          case 'null':
            code.push(0xd0, ABS_HEAP_CODES.none);
            return;
          case 'var':
            code.push(0x20, ...uleb(fn._localIdx[e.name]));
            return;
          case 'struct_lit': {
            const sd = typeDefs[e._structType];
            for (const f of sd.fields) {
              const fv = e.fields.find(x => x.name === f.name);
              emitExpr(fv.value, labelStack);
            }
            code.push(0xfb, 0x00, ...uleb(sd.idx));
            return;
          }
          case 'array_lit': {
            const ad = typeDefs[e._arrayType];
            for (const it of e.items) emitExpr(it, labelStack);
            code.push(0xfb, 0x08, ...uleb(ad.idx), ...uleb(e.items.length));
            return;
          }
          case 'array_repeat': {
            const ad = typeDefs[e._arrayType];
            emitExpr(e.value, labelStack);
            emitExpr(e.count, labelStack);
            code.push(0xfb, 0x06, ...uleb(ad.idx));
            return;
          }
          case 'field': {
            const sd = typeDefs[e._structType];
            emitExpr(e.target, labelStack);
            code.push(0xfb, 0x02, ...uleb(sd.idx), ...uleb(e._fieldIdx));
            return;
          }
          case 'method': {
            emitExpr(e.target, labelStack);
            code.push(0xfb, 0x0f); // array.len
            return;
          }
          case 'index': {
            const ad = typeDefs[e._arrayType];
            emitExpr(e.target, labelStack);
            emitExpr(e.index, labelStack);
            if (e._elemStorage === 'i8' || e._elemStorage === 'i16') {
              code.push(0xfb, 0x0d, ...uleb(ad.idx)); // default array.get_u
            } else {
              code.push(0xfb, 0x0b, ...uleb(ad.idx));
            }
            return;
          }
          case 'is': {
            emitExpr(e.expr, labelStack);
            code.push(0xfb, e.targetType.nullable ? 0x15 : 0x14, ...encHeapType(e.targetType.heap));
            return;
          }
          case 'as': {
            if (e._castMode === 'i32_u') {
              if (e.expr.kind === 'index') {
                const ad = typeDefs[e.expr._arrayType];
                emitExpr(e.expr.target, labelStack);
                emitExpr(e.expr.index, labelStack);
                code.push(0xfb, 0x0d, ...uleb(ad.idx)); // array.get_u
              } else {
                emitExpr(e.expr, labelStack);
                if (e.expr.kind === 'as' && e.expr.targetType.heap === 'i31') code.push(0xfb, 0x1e);
              }
            } else if (e._castMode === 'i32_s') {
              if (e.expr.kind === 'index') {
                const ad = typeDefs[e.expr._arrayType];
                emitExpr(e.expr.target, labelStack);
                emitExpr(e.expr.index, labelStack);
                code.push(0xfb, 0x0c, ...uleb(ad.idx)); // array.get_s
              } else {
                emitExpr(e.expr, labelStack);
                code.push(0xfb, 0x1d); // i31.get_s
              }
            } else if (e._castMode === 'i31_box') {
              emitExpr(e.expr, labelStack);
              code.push(0xfb, 0x1c); // ref.i31
            } else {
              emitExpr(e.expr, labelStack);
              code.push(0xfb, e.targetType.nullable ? 0x17 : 0x16, ...encHeapType(e.targetType.heap));
            }
            return;
          }
          case 'unop': {
            emitExpr(e.operand, labelStack);
            if (e.op === '!') code.push(0x45); // i32.eqz
            return;
          }
          case 'binop': {
            emitExpr(e.left, labelStack);
            emitExpr(e.right, labelStack);
            const map = {
              'ref:==': [0xd3],
              'i32:+': [0x6a], 'i32:-': [0x6b], 'i32:*': [0x6c], 'i32:/': [0x6d], 'i32:%': [0x6f],
              'i32:==': [0x46], 'i32:!=': [0x47], 'i32:<s': [0x48], 'i32:<u': [0x49],
              'i32:>s': [0x4a], 'i32:>u': [0x4b], 'i32:<=s': [0x4c], 'i32:<=u': [0x4d],
              'i32:>=s': [0x4e], 'i32:>=u': [0x4f], 'i32:<': [0x48], 'i32:<=': [0x4c], 'i32:>': [0x4a], 'i32:>=': [0x4e]
            };
            if (e.op === '!=' && e._opKind === 'ref') {
              code.push(0xd3, 0x45);
            } else {
              const opBytes = map[`${e._opKind || 'i32'}:${e.op}`];
              if (!opBytes) throw new WaxDiagError(`Unsupported op '${e.op}'`, e.line, e.col, 1, source);
              code.push(...opBytes);
            }
            return;
          }
          case 'call': {
            for (const a of e.args) emitExpr(a, labelStack);
            code.push(0x10, ...uleb(e._funcIdx));
            return;
          }
        }
      };

      const emitStmts = (stmts, isFnRoot) => {
        for (let i = 0; i < stmts.length; i++) {
          const st = stmts[i];
          const isLast = isFnRoot && i === stmts.length - 1;
          if (st.kind === 'nop') continue;
          if (st.kind === 'let') {
            if (st.init) {
              emitExpr(st.init);
              code.push(0x21, ...uleb(st._localIdx));
            }
          } else if (st.kind === 'assign') {
            if (st.target.kind === 'var') {
              if (st.op === '=') {
                emitExpr(st.value);
              } else {
                code.push(0x20, ...uleb(st._targetIdx));
                emitExpr(st.value);
                code.push(st.op === '+=' ? 0x6a : st.op === '-=' ? 0x6b : 0x6c);
              }
              code.push(0x21, ...uleb(st._targetIdx));
            } else if (st.target.kind === 'field') {
              const sd = typeDefs[st.target._structType];
              emitExpr(st.target.target);
              emitExpr(st.value);
              code.push(0xfb, 0x05, ...uleb(sd.idx), ...uleb(st.target._fieldIdx));
            } else if (st.target.kind === 'index') {
              const ad = typeDefs[st.target._arrayType];
              emitExpr(st.target.target);
              emitExpr(st.target.index);
              emitExpr(st.value);
              code.push(0xfb, 0x0e, ...uleb(ad.idx));
            }
          } else if (st.kind === 'return') {
            if (st.value) emitExpr(st.value);
            code.push(0x0f);
          } else if (st.kind === 'become') {
            for (const a of st.value.args) emitExpr(a);
            code.push(0x12, ...uleb(st.value._funcIdx));
          } else if (st.kind === 'if') {
            emitExpr(st.cond);
            code.push(0x04, 0x40);
            emitStmts(st.thenBody, false);
            if (st.elseBody) {
              code.push(0x05);
              emitStmts(st.elseBody, false);
            }
            code.push(0x0b);
          } else if (st.kind === 'while') {
            code.push(0x03, 0x40); // loop void
            emitExpr(st.cond);
            code.push(0x04, 0x40); // if void
            emitStmts(st.body, false);
            if (st.step) emitStmts([st.step], false);
            code.push(0x0c, 0x01); // br 1 (back to loop)
            code.push(0x0b, 0x0b); // end if, end loop
          } else if (st.kind === 'match') {
            // Emit nested Wax br_on_cast / br_on_null ladder
            const nonDefault = st.arms.filter(a => a.pat.kind !== 'default');
            const defArm = st.arms.find(a => a.pat.kind === 'default');
            code.push(0x02, 0x40); // outer $default block
            // Open inner arm result blocks from outer-to-inner
            for (let k = nonDefault.length - 1; k >= 0; k--) {
              const arm = nonDefault[k];
              if (arm.pat.kind === 'null') {
                code.push(0x02, 0x40);
              } else {
                code.push(0x02, ...encValType(arm.pat.type));
              }
            }
            // Push scrutinee and thread br_on_null / br_on_cast chain
            emitExpr(st.scrutinee);
            for (let k = 0; k < nonDefault.length; k++) {
              const arm = nonDefault[k];
              if (arm.pat.kind === 'null') {
                code.push(0xd5, ...uleb(k)); // br_on_null k
              } else {
                const stNullable = st._scrutType.nullable ? 1 : 0;
                const dstNullable = arm.pat.type.nullable ? 2 : 0;
                code.push(0xfb, 0x18, stNullable | dstNullable, ...uleb(k),
                  ...encHeapType(st._scrutType.heap), ...encHeapType(arm.pat.type.heap));
              }
            }
            code.push(0x1a); // drop unmatched scrutinee
            code.push(0x0c, ...uleb(nonDefault.length)); // br $default
            // Close arm blocks inner-to-outer
            for (let k = 0; k < nonDefault.length; k++) {
              const arm = nonDefault[k];
              code.push(0x0b); // end $arm_k
              if (arm.pat.kind === 'cast' && arm._bindIdx !== undefined) {
                code.push(0x21, ...uleb(arm._bindIdx));
              } else if (arm.pat.kind === 'cast') {
                code.push(0x1a);
              }
              emitStmts(arm.body, false);
              if (k < nonDefault.length - 1) {
                // Ensure exit past outer blocks if arm didn't return
              }
            }
            code.push(0x0b); // end $default
            if (defArm) emitStmts(defArm.body, false);
          } else if (st.kind === 'expr') {
            emitExpr(st.expr);
            if (!isLast && st._exprType && st._exprType !== 'void') {
              code.push(0x1a); // drop non-tail expression value
            }
          }
        }
      };

      emitStmts(fn.body, true);
      code.push(0x0b); // end func

      // Encode local declarations grouped by type
      const localDeclGroups = [];
      for (const l of fn._locals) {
        const tb = encValType(l.type);
        const key = toHex(tb);
        if (localDeclGroups.length && localDeclGroups[localDeclGroups.length - 1].key === key) {
          localDeclGroups[localDeclGroups.length - 1].count++;
        } else {
          localDeclGroups.push({ key, count: 1, bytes: tb });
        }
      }
      const localsBytes = [...uleb(localDeclGroups.length), ...localDeclGroups.flatMap(g => [...uleb(g.count), ...g.bytes])];
      const fullBody = [...localsBytes, ...code];
      codeBodies.push([...uleb(fullBody.length), ...fullBody]);

      // Build human WAT for this func
      watFuncs.push(emitFuncWat(fn, typeDefs, opts.fold !== false));
    }

    // Build custom "name" section (subsections 1: funcs, 2: locals, 4: types, 10: fields)
    const nameSub = [];
    const fnNamesPayload = [...uleb(ast.funcs.length)];
    for (const fn of ast.funcs) {
      const nb = utf8Bytes(fn.name);
      fnNamesPayload.push(...uleb(fn.idx), ...uleb(nb.length), ...nb);
    }
    nameSub.push(0x01, ...uleb(fnNamesPayload.length), ...fnNamesPayload);

    const locNamesPayload = [...uleb(ast.funcs.length)];
    for (const fn of ast.funcs) {
      const allLocs = [...fn.params.map((p, i) => [i, p.name]), ...fn._locals.map(l => [l.idx, l.name])];
      locNamesPayload.push(...uleb(fn.idx), ...uleb(allLocs.length));
      for (const [li, ln] of allLocs) {
        const lb = utf8Bytes(ln);
        locNamesPayload.push(...uleb(li), ...uleb(lb.length), ...lb);
      }
    }
    nameSub.push(0x02, ...uleb(locNamesPayload.length), ...locNamesPayload);

    if (typeList.length) {
      const tNamesPayload = [...uleb(typeList.length)];
      for (const td of typeList) {
        const tb = utf8Bytes(td.name);
        tNamesPayload.push(...uleb(td.idx), ...uleb(tb.length), ...tb);
      }
      nameSub.push(0x04, ...uleb(tNamesPayload.length), ...tNamesPayload);

      const structTypes = typeList.filter(td => td.kind === 'struct');
      if (structTypes.length) {
        const fNamesPayload = [...uleb(structTypes.length)];
        for (const sd of structTypes) {
          fNamesPayload.push(...uleb(sd.idx), ...uleb(sd.fields.length));
          sd.fields.forEach((f, fi) => {
            const fb = utf8Bytes(f.name);
            fNamesPayload.push(...uleb(fi), ...uleb(fb.length), ...fb);
          });
        }
        nameSub.push(0x0a, ...uleb(fNamesPayload.length), ...fNamesPayload);
      }
    }

    const nameStr = utf8Bytes('name');
    const nameSecPayload = [...uleb(nameStr.length), ...nameStr, ...nameSub];

    const header = [0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00];
    const secType = typeEntries.length ? section(0x01, typeSecPayload) : [];
    const secFunc = ast.funcs.length ? section(0x03, funcSecPayload) : [];
    const secExp = exportList.length ? section(0x07, exportSecPayload) : [];
    const secCode = ast.funcs.length ? section(0x0a, [...uleb(codeBodies.length), ...codeBodies.flat()]) : [];
    const secName = section(0x00, nameSecPayload);

    const wasmBytes = new Uint8Array([...header, ...secType, ...secFunc, ...secExp, ...secCode, ...secName]);

    const watText = emitModuleWat(typeList, watFuncs);

    const sections = [
      { id: 'Header', offset: 0, size: 8, color: '#fbbf24', hex: toHex(header), desc: 'Magic (00 61 73 6d) + Version 1' },
      { id: 'Type (0x01)', offset: 8, size: secType.length, color: '#38bdf8', hex: toHex(secType), desc: `${typeEntries.length} types (${typeList.length} GC + ${typeEntries.length - typeList.length} fn sig)` },
      { id: 'Func (0x03)', offset: 8 + secType.length, size: secFunc.length, color: '#34d399', hex: toHex(secFunc), desc: `${ast.funcs.length} function indices` },
      { id: 'Export (0x07)', offset: 8 + secType.length + secFunc.length, size: secExp.length, color: '#a78bfa', hex: toHex(secExp), desc: `${exportList.length} exported symbols` },
      { id: 'Code (0x0A)', offset: 8 + secType.length + secFunc.length + secExp.length, size: secCode.length, color: '#fb7185', hex: toHex(secCode), desc: `${codeBodies.length} compiled WasmGC bodies` },
      { id: 'Name (0x00)', offset: 8 + secType.length + secFunc.length + secExp.length + secCode.length, size: secName.length, color: '#94a3b8', hex: toHex(secName), desc: 'Custom debug symbol name section' }
    ].filter(s => s.size > 0);

    return { wasm: wasmBytes, wat: watText, sections, ast, typeDefs };
  }

  // ---------- WAT Formatter ----------
  function emitModuleWat(typeList, watFuncs) {
    const lines = ['(module'];
    for (const td of typeList) {
      if (td.kind === 'struct') {
        const fs = td.fields.map(f => `(field $${f.name} ${f.mut ? `(mut ${fmtTypeWat(f.type)})` : fmtTypeWat(f.type)})`).join(' ');
        const inner = `(struct ${fs})`;
        if (td.open && !td.super) lines.push(`  (type $${td.name} (sub ${inner}))`);
        else if (td.super) lines.push(`  (type $${td.name} (sub ${td.open ? '' : 'final '}$${td.super} ${inner}))`);
        else lines.push(`  (type $${td.name} ${inner})`);
      } else if (td.kind === 'array') {
        lines.push(`  (type $${td.name} (array ${td.mut ? `(mut ${fmtTypeWat(td.elem)})` : fmtTypeWat(td.elem)}))`);
      }
    }
    if (typeList.length && watFuncs.length) lines.push('');
    for (const wf of watFuncs) lines.push(wf);
    lines.push(')');
    return lines.join('\n');
  }

  function emitFuncWat(fn, typeDefs, fold) {
    const exps = fn.exports.map(e => `(export "${e}")`).join(' ');
    const params = fn.params.map(p => `(param $${p.name} ${fmtTypeWat(p.type)})`).join(' ');
    const res = fn.result ? `(result ${fmtTypeWat(fn.result)})` : '';
    const hdr = [`  (func $${fn.name}`, exps, params, res].filter(Boolean).join(' ');
    const locs = fn._locals.length ? '    ' + fn._locals.map(l => `(local $${l.name} ${fmtTypeWat(l.type)})`).join(' ') : '';

    function fmtExprFold(e) {
      switch (e.kind) {
        case 'num': return e.isFloat ? `(f64.const ${e.val})` : `(i32.const ${e.val})`;
        case 'null': return `(ref.null none)`;
        case 'var': return `(local.get $${e.name})`;
        case 'struct_lit': {
          const sd = typeDefs[e._structType];
          const args = sd.fields.map(f => fmtExprFold(e.fields.find(x => x.name === f.name).value)).join(' ');
          return `(struct.new $${sd.name} ${args})`;
        }
        case 'array_lit': return `(array.new_fixed $${e._arrayType} ${e.items.length} ${e.items.map(fmtExprFold).join(' ')})`;
        case 'array_repeat': return `(array.new $${e._arrayType} ${fmtExprFold(e.value)} ${fmtExprFold(e.count)})`;
        case 'field': return `(struct.get $${e._structType} $${e.name} ${fmtExprFold(e.target)})`;
        case 'method': return `(array.len ${fmtExprFold(e.target)})`;
        case 'index': return `(array.get_u $${e._arrayType} ${fmtExprFold(e.target)} ${fmtExprFold(e.index)})`;
        case 'is': return `(ref.test ${fmtTypeWat(e.targetType)} ${fmtExprFold(e.expr)})`;
        case 'as':
          if (e._castMode === 'i32_u') return e.expr.kind === 'index' ? `(array.get_u $${e.expr._arrayType} ${fmtExprFold(e.expr.target)} ${fmtExprFold(e.expr.index)})` : `(i31.get_u ${fmtExprFold(e.expr)})`;
          if (e._castMode === 'i32_s') return e.expr.kind === 'index' ? `(array.get_s $${e.expr._arrayType} ${fmtExprFold(e.expr.target)} ${fmtExprFold(e.expr.index)})` : `(i31.get_s ${fmtExprFold(e.expr)})`;
          if (e._castMode === 'i31_box') return `(ref.i31 ${fmtExprFold(e.expr)})`;
          return `(ref.cast ${fmtTypeWat(e.targetType)} ${fmtExprFold(e.expr)})`;
        case 'unop': return `(i32.eqz ${fmtExprFold(e.operand)})`;
        case 'binop': {
          const opMap = {
            'ref:==': 'ref.eq', 'i32:+': 'i32.add', 'i32:-': 'i32.sub', 'i32:*': 'i32.mul',
            'i32:/': 'i32.div_s', 'i32:==': 'i32.eq', 'i32:!=': 'i32.ne',
            'i32:<s': 'i32.lt_s', 'i32:<u': 'i32.lt_u', 'i32:>s': 'i32.gt_s', 'i32:>u': 'i32.gt_u',
            'i32:<=s': 'i32.le_s', 'i32:<=u': 'i32.le_u', 'i32:>=s': 'i32.ge_s', 'i32:>=u': 'i32.ge_u',
            'i32:<': 'i32.lt_s', 'i32:<=': 'i32.le_s', 'i32:>': 'i32.gt_s', 'i32:>=': 'i32.ge_s'
          };
          if (e.op === '!=' && e._opKind === 'ref') return `(i32.eqz (ref.eq ${fmtExprFold(e.left)} ${fmtExprFold(e.right)}))`;
          const ins = opMap[`${e._opKind || 'i32'}:${e.op}`] || e.op;
          return `(${ins} ${fmtExprFold(e.left)} ${fmtExprFold(e.right)})`;
        }
        case 'call': return `(call $${e.callee.name}${e.args.length ? ' ' + e.args.map(fmtExprFold).join(' ') : ''})`;
      }
      return '';
    }

    function fmtExprFlat(e, ind) {
      const sp = ' '.repeat(ind);
      switch (e.kind) {
        case 'num': return [`${sp}${e.isFloat ? 'f64' : 'i32'}.const ${e.val}`];
        case 'null': return [`${sp}ref.null none`];
        case 'var': return [`${sp}local.get $${e.name}`];
        case 'struct_lit': {
          const sd = typeDefs[e._structType];
          return [...sd.fields.flatMap(f => fmtExprFlat(e.fields.find(x => x.name === f.name).value, ind)), `${sp}struct.new $${sd.name}`];
        }
        case 'array_lit': return [...e.items.flatMap(it => fmtExprFlat(it, ind)), `${sp}array.new_fixed $${e._arrayType} ${e.items.length}`];
        case 'array_repeat': return [...fmtExprFlat(e.value, ind), ...fmtExprFlat(e.count, ind), `${sp}array.new $${e._arrayType}`];
        case 'field': return [...fmtExprFlat(e.target, ind), `${sp}struct.get $${e._structType} $${e.name}`];
        case 'method': return [...fmtExprFlat(e.target, ind), `${sp}array.len`];
        case 'index': return [...fmtExprFlat(e.target, ind), ...fmtExprFlat(e.index, ind), `${sp}array.get_u $${e._arrayType}`];
        case 'is': return [...fmtExprFlat(e.expr, ind), `${sp}ref.test ${fmtTypeWat(e.targetType)}`];
        case 'as':
          if (e._castMode === 'i32_u') return e.expr.kind === 'index' ? [...fmtExprFlat(e.expr.target, ind), ...fmtExprFlat(e.expr.index, ind), `${sp}array.get_u $${e.expr._arrayType}`] : [...fmtExprFlat(e.expr, ind), `${sp}i31.get_u`];
          if (e._castMode === 'i32_s') return e.expr.kind === 'index' ? [...fmtExprFlat(e.expr.target, ind), ...fmtExprFlat(e.expr.index, ind), `${sp}array.get_s $${e.expr._arrayType}`] : [...fmtExprFlat(e.expr, ind), `${sp}i31.get_s`];
          if (e._castMode === 'i31_box') return [...fmtExprFlat(e.expr, ind), `${sp}ref.i31`];
          return [...fmtExprFlat(e.expr, ind), `${sp}ref.cast ${fmtTypeWat(e.targetType)}`];
        case 'unop': return [...fmtExprFlat(e.operand, ind), `${sp}i32.eqz`];
        case 'binop': {
          const opMap = {
            'ref:==': 'ref.eq', 'i32:+': 'i32.add', 'i32:-': 'i32.sub', 'i32:*': 'i32.mul',
            'i32:/': 'i32.div_s', 'i32:==': 'i32.eq', 'i32:!=': 'i32.ne',
            'i32:<s': 'i32.lt_s', 'i32:<u': 'i32.lt_u', 'i32:>s': 'i32.gt_s', 'i32:>u': 'i32.gt_u',
            'i32:<=s': 'i32.le_s', 'i32:<=u': 'i32.le_u', 'i32:>=s': 'i32.ge_s', 'i32:>=u': 'i32.ge_u',
            'i32:<': 'i32.lt_s', 'i32:<=': 'i32.le_s', 'i32:>': 'i32.gt_s', 'i32:>=': 'i32.ge_s'
          };
          const ins = opMap[`${e._opKind || 'i32'}:${e.op}`] || e.op;
          return [...fmtExprFlat(e.left, ind), ...fmtExprFlat(e.right, ind), `${sp}${ins}`];
        }
        case 'call': return [...e.args.flatMap(a => fmtExprFlat(a, ind)), `${sp}call $${e.callee.name}`];
      }
      return [];
    }

    function fmtStmts(stmts, ind, isRoot) {
      const sp = ' '.repeat(ind);
      const out = [];
      for (let i = 0; i < stmts.length; i++) {
        const st = stmts[i];
        const isLast = isRoot && i === stmts.length - 1;
        if (st.kind === 'nop') continue;
        if (st.kind === 'let' && st.init) {
          out.push(fold ? `${sp}(local.set $${st.name} ${fmtExprFold(st.init)})` : [...fmtExprFlat(st.init, ind), `${sp}local.set $${st.name}`].join('\n'));
        } else if (st.kind === 'assign' && st.target.kind === 'var') {
          const rhsExpr = st.op === '=' ? st.value : { kind: 'binop', op: st.op[0], _opKind: 'i32', left: st.target, right: st.value };
          out.push(fold ? `${sp}(local.set $${st.target.name} ${fmtExprFold(rhsExpr)})` : [...fmtExprFlat(rhsExpr, ind), `${sp}local.set $${st.target.name}`].join('\n'));
        } else if (st.kind === 'return') {
          if (fold) out.push(st.value ? `${sp}(return ${fmtExprFold(st.value)})` : `${sp}(return)`);
          else { if (st.value) out.push(...fmtExprFlat(st.value, ind)); out.push(`${sp}return`); }
        } else if (st.kind === 'become') {
          if (fold) out.push(`${sp}(return_call $${st.value.callee.name}${st.value.args.length ? ' ' + st.value.args.map(fmtExprFold).join(' ') : ''})`);
          else { for (const a of st.value.args) out.push(...fmtExprFlat(a, ind)); out.push(`${sp}return_call $${st.value.callee.name}`); }
        } else if (st.kind === 'if') {
          if (fold) {
            out.push(`${sp}(if ${fmtExprFold(st.cond)}`);
            out.push(`${sp}  (then\n${fmtStmts(st.thenBody, ind + 4, false)}\n${sp}  )`);
            if (st.elseBody) out.push(`${sp}  (else\n${fmtStmts(st.elseBody, ind + 4, false)}\n${sp}  )`);
            out.push(`${sp})`);
          } else {
            out.push(...fmtExprFlat(st.cond, ind), `${sp}if`, fmtStmts(st.thenBody, ind + 2, false));
            if (st.elseBody) out.push(`${sp}else`, fmtStmts(st.elseBody, ind + 2, false));
            out.push(`${sp}end`);
          }
        } else if (st.kind === 'while') {
          const inner = st.step ? [...st.body, st.step] : st.body;
          if (fold) {
            out.push(`${sp}(loop $loop`);
            out.push(`${sp}  (if ${fmtExprFold(st.cond)}`);
            out.push(`${sp}    (then\n${fmtStmts(inner, ind + 6, false)}\n${sp}      (br $loop))))`);
          } else {
            out.push(`${sp}loop $loop`, ...fmtExprFlat(st.cond, ind + 2), `${sp}  if`, fmtStmts(inner, ind + 4, false), `${sp}    br $loop`, `${sp}  end`, `${sp}end`);
          }
        } else if (st.kind === 'match') {
          const nonDef = st.arms.filter(a => a.pat.kind !== 'default');
          const defArm = st.arms.find(a => a.pat.kind === 'default');
          out.push(`${sp}(block $default`);
          let curInd = ind + 2;
          for (let k = nonDef.length - 1; k >= 0; k--) {
            const arm = nonDef[k];
            const spk = ' '.repeat(curInd);
            if (arm.pat.kind === 'cast' && arm.pat.bind) out.push(`${spk}(local.set $${arm.pat.bind}`);
            out.push(`${spk}  (block $arm_${k}${arm.pat.kind === 'cast' ? ` (result ${fmtTypeWat(arm.pat.type)})` : ''}`);
            curInd += 4;
          }
          const spIn = ' '.repeat(curInd);
          let chain = fmtExprFold(st.scrutinee);
          for (let k = 0; k < nonDef.length; k++) {
            const arm = nonDef[k];
            chain = arm.pat.kind === 'null'
              ? `(br_on_null $arm_${k} ${chain})`
              : `(br_on_cast $arm_${k} ${fmtTypeWat(st._scrutType)} ${fmtTypeWat(arm.pat.type)} ${chain})`;
          }
          out.push(`${spIn}(drop ${chain})`);
          out.push(`${spIn}(br $default)`);
          for (let k = 0; k < nonDef.length; k++) {
            curInd -= 4;
            const spk = ' '.repeat(curInd);
            out.push(`${spk}  )`);
            if (nonDef[k].pat.kind === 'cast' && nonDef[k].pat.bind) out.push(`${spk})`);
            out.push(fmtStmts(nonDef[k].body, curInd, false));
          }
          out.push(`${sp})`);
          if (defArm) out.push(fmtStmts(defArm.body, ind, false));
        } else if (st.kind === 'expr') {
          if (fold) out.push(isLast ? `${sp}${fmtExprFold(st.expr)}` : `${sp}(drop ${fmtExprFold(st.expr)})`);
          else { out.push(...fmtExprFlat(st.expr, ind)); if (!isLast) out.push(`${sp}drop`); }
        }
      }
      return out.filter(Boolean).join('\n');
    }

    const bodyStr = fmtStmts(fn.body, 4, true);
    return [hdr, locs, bodyStr, '  )'].filter(Boolean).join('\n');
  }

  // ---------- Binary .wasm Disassembler & 5-Pass Decompiler ----------
  function decodeWasmBinary(bytes) {
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (u8[0] !== 0x00 || u8[1] !== 0x61 || u8[2] !== 0x73 || u8[3] !== 0x6d) {
      throw new Error('Invalid Wasm magic header');
    }
    let pos = 8;
    const types = [];
    const funcTypeRefs = [];
    const exports = [];
    const bodies = [];
    const funcNames = {};
    const localNames = {};
    const typeNames = {};
    const fieldNames = {};

    const readValType = (p) => {
      const b = u8[p];
      if (CODE_TO_NUM[b]) return [CODE_TO_NUM[b], p + 1];
      if (b === 0x63 || b === 0x64) {
        const [ht, np] = readHeapIdxOrAbs(u8, p + 1);
        const hName = ht.kind === 'abs' ? (CODE_TO_ABS[ht.code] || `abs_${ht.code}`) : `t${ht.idx}`;
        return [{ kind: 'ref', nullable: b === 0x63, heap: hName }, np];
      }
      throw new Error(`Unsupported valtype 0x${b.toString(16)} at ${p}`);
    };

    const fmtHt = ht => ht.kind === 'abs' ? (CODE_TO_ABS[ht.code] || 'eq') : (typeNames[ht.idx] || `t${ht.idx}`);

    while (pos < u8.length) {
      const secId = u8[pos++];
      const [secLen, secStart] = readUleb(u8, pos);
      const secEnd = secStart + secLen;
      let p = secStart;
      if (secId === 1) {
        const [cnt, np] = readUleb(u8, p); p = np;
        for (let i = 0; i < cnt; i++) {
          let open = false, sup = null;
          if (u8[p] === 0x50 || u8[p] === 0x4f) {
            open = (u8[p] === 0x50); p++;
            const [sc, p1] = readUleb(u8, p); p = p1;
            if (sc > 0) { const [si, p2] = readUleb(u8, p); sup = si; p = p2; }
          }
          const tag = u8[p++];
          if (tag === 0x5f) {
            const [fc, p1] = readUleb(u8, p); p = p1;
            const fields = [];
            for (let f = 0; f < fc; f++) {
              const [ft, p2] = readValType(p); p = p2;
              const mut = u8[p++] === 1;
              fields.push({ type: ft, mut });
            }
            types.push({ kind: 'struct', open, super: sup, fields });
          } else if (tag === 0x5e) {
            const [et, p1] = readValType(p); p = p1;
            const mut = u8[p++] === 1;
            types.push({ kind: 'array', elem: et, mut });
          } else if (tag === 0x60) {
            const [pc, p1] = readUleb(u8, p); p = p1;
            const params = [];
            for (let k = 0; k < pc; k++) { const [pt, p2] = readValType(p); p = p2; params.push(pt); }
            const [rc, p3] = readUleb(u8, p); p = p3;
            const results = [];
            for (let k = 0; k < rc; k++) { const [rt, p4] = readValType(p); p = p4; results.push(rt); }
            types.push({ kind: 'func', params, results });
          } else {
            p = secEnd;
          }
        }
      } else if (secId === 3) {
        const [cnt, np] = readUleb(u8, p); p = np;
        for (let i = 0; i < cnt; i++) { const [ti, p1] = readUleb(u8, p); p = p1; funcTypeRefs.push(ti); }
      } else if (secId === 7) {
        const [cnt, np] = readUleb(u8, p); p = np;
        for (let i = 0; i < cnt; i++) {
          const [nl, p1] = readUleb(u8, p);
          const name = bytesToStr(u8.slice(p1, p1 + nl));
          p = p1 + nl;
          const kind = u8[p++];
          const [idx, p2] = readUleb(u8, p); p = p2;
          exports.push({ name, kind, idx });
        }
      } else if (secId === 10) {
        const [cnt, np] = readUleb(u8, p); p = np;
        for (let fi = 0; fi < cnt; fi++) {
          const [blen, bstart] = readUleb(u8, p);
          const bend = bstart + blen;
          let bp = bstart;
          const [lc, bp1] = readUleb(u8, bp); bp = bp1;
          const locals = [];
          for (let g = 0; g < lc; g++) {
            const [gc, bp2] = readUleb(u8, bp);
            const [lt, bp3] = readValType(bp2); bp = bp3;
            for (let k = 0; k < gc; k++) locals.push(lt);
          }
          const instrs = [];
          while (bp < bend) {
            const startOff = bp - bstart;
            const op = u8[bp++];
            const ins = decodeOneInstr(u8, op, bp, bstart, startOff);
            instrs.push(ins.node);
            bp = ins.next;
          }
          bodies.push({ locals, instrs, rawSize: blen });
          p = bend;
        }
      } else if (secId === 0) {
        const [nl, p1] = readUleb(u8, p);
        const sname = bytesToStr(u8.slice(p1, p1 + nl));
        p = p1 + nl;
        if (sname === 'name') {
          while (p < secEnd) {
            const subId = u8[p++];
            const [subLen, sStart] = readUleb(u8, p);
            const sEnd = sStart + subLen;
            let sp = sStart;
            if (subId === 1) {
              const [c, sp1] = readUleb(u8, sp); sp = sp1;
              for (let i = 0; i < c; i++) {
                const [fidx, sp2] = readUleb(u8, sp);
                const [fl, sp3] = readUleb(u8, sp2);
                funcNames[fidx] = bytesToStr(u8.slice(sp3, sp3 + fl));
                sp = sp3 + fl;
              }
            } else if (subId === 2) {
              const [fc, sp1] = readUleb(u8, sp); sp = sp1;
              for (let i = 0; i < fc; i++) {
                const [fidx, sp2] = readUleb(u8, sp);
                const [lc, sp3] = readUleb(u8, sp2); sp = sp3;
                localNames[fidx] = {};
                for (let j = 0; j < lc; j++) {
                  const [lidx, sp4] = readUleb(u8, sp);
                  const [ll, sp5] = readUleb(u8, sp4);
                  localNames[fidx][lidx] = bytesToStr(u8.slice(sp5, sp5 + ll));
                  sp = sp5 + ll;
                }
              }
            } else if (subId === 4) {
              const [tc, sp1] = readUleb(u8, sp); sp = sp1;
              for (let i = 0; i < tc; i++) {
                const [tidx, sp2] = readUleb(u8, sp);
                const [tl, sp3] = readUleb(u8, sp2);
                typeNames[tidx] = bytesToStr(u8.slice(sp3, sp3 + tl));
                sp = sp3 + tl;
              }
            } else if (subId === 10) {
              const [tc, sp1] = readUleb(u8, sp); sp = sp1;
              for (let i = 0; i < tc; i++) {
                const [tidx, sp2] = readUleb(u8, sp);
                const [fc, sp3] = readUleb(u8, sp2); sp = sp3;
                fieldNames[tidx] = {};
                for (let j = 0; j < fc; j++) {
                  const [fidx, sp4] = readUleb(u8, sp);
                  const [fl, sp5] = readUleb(u8, sp4);
                  fieldNames[tidx][fidx] = bytesToStr(u8.slice(sp5, sp5 + fl));
                  sp = sp5 + fl;
                }
              }
            }
            p = sEnd;
          }
        }
      }
      pos = secEnd;
    }

    function decodeOneInstr(u8, op, bp, bstart, startOff) {
      let node = { op: 'unknown', hex: '', off: startOff };
      let next = bp;
      const simple = {
        0x00: 'unreachable', 0x01: 'nop', 0x05: 'else', 0x0b: 'end', 0x0f: 'return',
        0x1a: 'drop', 0x1b: 'select', 0xd1: 'ref.is_null', 0xd3: 'ref.eq',
        0x45: 'i32.eqz', 0x46: 'i32.eq', 0x47: 'i32.ne', 0x48: 'i32.lt_s', 0x49: 'i32.lt_u',
        0x4a: 'i32.gt_s', 0x4b: 'i32.gt_u', 0x4c: 'i32.le_s', 0x4d: 'i32.le_u', 0x4e: 'i32.ge_s', 0x4f: 'i32.ge_u',
        0x6a: 'i32.add', 0x6b: 'i32.sub', 0x6c: 'i32.mul', 0x6d: 'i32.div_s', 0x6e: 'i32.div_u', 0x6f: 'i32.rem_s',
        0x71: 'i32.and', 0x72: 'i32.or', 0x73: 'i32.xor', 0x74: 'i32.shl', 0x75: 'i32.shr_s', 0x76: 'i32.shr_u'
      };
      if (simple[op]) {
        node = { op: simple[op], off: startOff };
      } else if (op === 0x02 || op === 0x03 || op === 0x04) {
        const mn = op === 0x02 ? 'block' : op === 0x03 ? 'loop' : 'if';
        const b = u8[next];
        if (b === 0x40) { next++; node = { op: mn, bt: 'void', off: startOff }; }
        else if (CODE_TO_NUM[b]) { next++; node = { op: mn, bt: CODE_TO_NUM[b], off: startOff }; }
        else if (b === 0x63 || b === 0x64) {
          const [ht, p1] = readHeapIdxOrAbs(u8, next + 1); next = p1;
          node = { op: mn, bt: { kind: 'ref', nullable: b === 0x63, heap: ht }, off: startOff };
        } else { next++; node = { op: mn, bt: 'void', off: startOff }; }
      } else if ([0x0c, 0x0d, 0x10, 0x12, 0x20, 0x21, 0x22, 0xd5, 0xd6].includes(op)) {
        const names = { 0x0c: 'br', 0x0d: 'br_if', 0x10: 'call', 0x12: 'return_call', 0x20: 'local.get', 0x21: 'local.set', 0x22: 'local.tee', 0xd5: 'br_on_null', 0xd6: 'br_on_non_null' };
        const [idx, p1] = readUleb(u8, next); next = p1;
        node = { op: names[op], idx, off: startOff };
      } else if (op === 0x41) {
        const [v, p1] = readSleb(u8, next); next = p1;
        node = { op: 'i32.const', val: v, off: startOff };
      } else if (op === 0x44) {
        const dv = new DataView(u8.buffer, u8.byteOffset + next, 8);
        next += 8;
        node = { op: 'f64.const', val: dv.getFloat64(0, true), off: startOff };
      } else if (op === 0xd0) {
        const [ht, p1] = readHeapIdxOrAbs(u8, next); next = p1;
        node = { op: 'ref.null', ht, off: startOff };
      } else if (op === 0xfb) {
        const sub = u8[next++];
        if (sub === 0x00 || sub === 0x06 || sub === 0x07 || sub === 0x0b || sub === 0x0c || sub === 0x0d || sub === 0x0e) {
          const names = { 0x00: 'struct.new', 0x06: 'array.new', 0x07: 'array.new_default', 0x0b: 'array.get', 0x0c: 'array.get_s', 0x0d: 'array.get_u', 0x0e: 'array.set' };
          const [t, p1] = readUleb(u8, next); next = p1;
          node = { op: names[sub], tidx: t, off: startOff };
        } else if (sub === 0x02 || sub === 0x05) {
          const [t, p1] = readUleb(u8, next);
          const [f, p2] = readUleb(u8, p1); next = p2;
          node = { op: sub === 0x02 ? 'struct.get' : 'struct.set', tidx: t, fidx: f, off: startOff };
        } else if (sub === 0x08) {
          const [t, p1] = readUleb(u8, next);
          const [n, p2] = readUleb(u8, p1); next = p2;
          node = { op: 'array.new_fixed', tidx: t, count: n, off: startOff };
        } else if (sub === 0x0f) {
          node = { op: 'array.len', off: startOff };
        } else if (sub >= 0x14 && sub <= 0x17) {
          const [ht, p1] = readHeapIdxOrAbs(u8, next); next = p1;
          const nullable = (sub === 0x15 || sub === 0x17);
          const isCast = (sub === 0x16 || sub === 0x17);
          node = { op: isCast ? 'ref.cast' : 'ref.test', nullable, ht, off: startOff };
        } else if (sub === 0x18 || sub === 0x19) {
          const flags = u8[next++];
          const [l, p1] = readUleb(u8, next);
          const [ht1, p2] = readHeapIdxOrAbs(u8, p1);
          const [ht2, p3] = readHeapIdxOrAbs(u8, p2); next = p3;
          node = { op: sub === 0x18 ? 'br_on_cast' : 'br_on_cast_fail', flags, l, ht1, ht2, off: startOff };
        } else if (sub === 0x1c || sub === 0x1d || sub === 0x1e) {
          node = { op: sub === 0x1c ? 'ref.i31' : sub === 0x1d ? 'i31.get_s' : 'i31.get_u', off: startOff };
        }
      }
      node.hex = toHex(u8.slice(bstart + startOff, next));
      return { node, next };
    }

    const funcs = funcTypeRefs.map((tidx, fi) => {
      const ftype = types[tidx] || { params: [], results: [] };
      const body = bodies[fi] || { locals: [], instrs: [] };
      const exps = exports.filter(e => e.kind === 0 && e.idx === fi).map(e => e.name);
      const name = funcNames[fi] || exps[0] || `f${fi}`;
      const lnames = {};
      const totalLocals = ftype.params.length + body.locals.length;
      for (let li = 0; li < totalLocals; li++) {
        lnames[li] = (localNames[fi] && localNames[fi][li]) || (li < ftype.params.length ? `p${li}` : `l${li}`);
      }
      return { idx: fi, name, exports: exps, params: ftype.params, results: ftype.results, locals: body.locals, lnames, instrs: body.instrs };
    });

    return { types, typeNames, fieldNames, funcs, fmtHt };
  }

  // ---------- 5-Pass Decompiler ----------
  function decompilePasses(wasmBytes, opts = {}) {
    const mod = decodeWasmBinary(wasmBytes);
    const faithful = Boolean(opts.faithful);
    const tName = idx => mod.typeNames[idx] || `t${idx}`;
    const fName = (tidx, fidx) => (mod.fieldNames[tidx] && mod.fieldNames[tidx][fidx]) || `f${fidx}`;
    const htName = ht => ht.kind === 'abs' ? (CODE_TO_ABS[ht.code] || 'eq') : tName(ht.idx);
    const fmtBt = bt => {
      if (bt === 'void') return 'void';
      if (typeof bt === 'string') return bt;
      return (bt.nullable ? '&?' : '&') + htName(bt.heap);
    };
    const fmtBtWat = bt => {
      if (bt === 'void') return '';
      if (typeof bt === 'string') return bt;
      const h = bt.heap.kind === 'abs' ? htName(bt.heap) : '$' + htName(bt.heap);
      return bt.nullable ? `(ref null ${h})` : `(ref ${h})`;
    };

    const typeHeaderWax = mod.types.map((td, idx) => {
      if (td.kind === 'func') return null;
      const nm = tName(idx);
      if (td.kind === 'struct') {
        let fields = td.fields.map((f, fi) => `${fName(idx, fi)}: ${f.mut ? 'mut ' : ''}${fmtHtOrVal(f.type)}`);
        const supTd = (td.super !== null && td.super !== undefined) ? mod.types[td.super] : null;
        if (supTd && supTd.kind === 'struct') {
          const supFields = supTd.fields.map((f, fi) => `${fName(td.super, fi)}: ${f.mut ? 'mut ' : ''}${fmtHtOrVal(f.type)}`);
          if (fields.length >= supFields.length && supFields.every((sf, k) => fields[k] === sf)) {
            fields = ['..', ...fields.slice(supFields.length)];
          }
        }
        const sup = td.super !== null && td.super !== undefined ? ` : ${tName(td.super)}` : '';
        return `type ${nm}${sup} = ${td.open ? 'open ' : ''}{ ${fields.join(', ')} };`;
      }
      if (td.kind === 'array') {
        return `type ${nm} = [${td.mut ? 'mut ' : ''}${fmtHtOrVal(td.elem)}];`;
      }
    }).filter(Boolean).join('\n');

    function fmtHtOrVal(t) {
      if (typeof t === 'string') return t;
      const h = t.heap.startsWith('t') && mod.typeNames[Number(t.heap.slice(1))] ? mod.typeNames[Number(t.heap.slice(1))] : t.heap;
      return (t.nullable ? '&?' : '&') + h;
    }

    function pass0Raw(fn) {
      return fn.instrs.slice(0, -1).map(ins => {
        const off = `0x${ins.off.toString(16).padStart(2, '0')}`;
        let arg = '';
        if (ins.val !== undefined) arg = ' ' + ins.val;
        else if (ins.idx !== undefined) {
          if (ins.op.startsWith('local.')) arg = ' $' + (fn.lnames[ins.idx] || ins.idx);
          else if (ins.op.includes('call')) arg = ' $' + (mod.funcs[ins.idx] ? mod.funcs[ins.idx].name : ins.idx);
          else arg = ' ' + ins.idx;
        } else if (ins.tidx !== undefined) {
          arg = ' $' + tName(ins.tidx) + (ins.fidx !== undefined ? ' $' + fName(ins.tidx, ins.fidx) : '') + (ins.count !== undefined ? ' ' + ins.count : '');
        } else if (ins.ht !== undefined) {
          arg = ` (ref ${ins.nullable ? 'null ' : ''}${htName(ins.ht)})`;
        } else if (ins.ht2 !== undefined) {
          arg = ` ${ins.l} (ref ${(ins.flags & 1) ? 'null ' : ''}${htName(ins.ht1)}) (ref ${(ins.flags & 2) ? 'null ' : ''}${htName(ins.ht2)})`;
        }
        return `${off} │ ${ins.hex.padEnd(16)} │ ${ins.op}${arg}`;
      }).join('\n');
    }

    // Build structured AST from binary instruction stream (Pass 1: from_wasm expression folding)
    function buildTree(fn) {
      const instrs = fn.instrs.slice(0, -1); // exclude trailing func end
      let idx = 0;

      function parseSeq(stopAtElse = false) {
        const stmts = [];
        const stack = [];
        let depth = 0;
        while (idx < instrs.length) {
          const ins = instrs[idx];
          if (ins.op === 'else' || ins.op === 'end') {
            idx++;
            while (stack.length) stmts.push({ kind: 'expr', expr: stack.pop() });
            return { stmts, stoppedBy: ins.op };
          }
          idx++;
          const pop = () => stack.pop() || { kind: 'hole' };
          if (ins.op === 'i32.const' || ins.op === 'f64.const') {
            stack.push({ kind: 'lit', val: ins.val });
          } else if (ins.op === 'ref.null') {
            stack.push({ kind: 'null' });
          } else if (ins.op === 'local.get') {
            stack.push({ kind: 'var', name: fn.lnames[ins.idx] || `l${ins.idx}` });
          } else if (ins.op === 'local.set') {
            const val = pop();
            while (stack.length) stmts.push({ kind: 'expr', expr: stack.pop() });
            stmts.push({ kind: 'set', name: fn.lnames[ins.idx] || `l${ins.idx}`, lidx: ins.idx, value: val });
          } else if (ins.op === 'drop') {
            const v = pop();
            if (v.kind !== 'hole') stmts.push({ kind: 'expr', expr: v });
          } else if (ins.op === 'ref.eq') {
            const b = pop(), a = pop();
            stack.push({ kind: 'binop', op: '==', left: a, right: b });
          } else if (ins.op === 'i32.eqz') {
            const a = pop();
            stack.push({ kind: 'eqz', expr: a });
          } else if (['i32.eq', 'i32.ne', 'i32.lt_s', 'i32.lt_u', 'i32.gt_s', 'i32.gt_u', 'i32.le_s', 'i32.le_u', 'i32.ge_s', 'i32.ge_u', 'i32.add', 'i32.sub', 'i32.mul', 'i32.div_s'].includes(ins.op)) {
            const opMap = {
              'i32.eq': '==', 'i32.ne': '!=', 'i32.lt_s': '<s', 'i32.lt_u': '<u', 'i32.gt_s': '>s', 'i32.gt_u': '>u',
              'i32.le_s': '<=s', 'i32.le_u': '<=u', 'i32.ge_s': '>=s', 'i32.ge_u': '>=u',
              'i32.add': '+', 'i32.sub': '-', 'i32.mul': '*', 'i32.div_s': '/'
            };
            const b = pop(), a = pop();
            stack.push({ kind: 'binop', op: opMap[ins.op], left: a, right: b });
          } else if (ins.op === 'struct.new') {
            const sd = mod.types[ins.tidx];
            const vals = [];
            for (let k = 0; k < sd.fields.length; k++) vals.unshift(pop());
            stack.push({ kind: 'struct_new', tname: tName(ins.tidx), tidx: ins.tidx, fields: vals.map((v, k) => ({ name: fName(ins.tidx, k), value: v })) });
          } else if (ins.op === 'struct.get') {
            const obj = pop();
            stack.push({ kind: 'field', target: obj, name: fName(ins.tidx, ins.fidx) });
          } else if (ins.op === 'array.new_fixed') {
            const items = [];
            for (let k = 0; k < ins.count; k++) items.unshift(pop());
            stack.push({ kind: 'array_fixed', items });
          } else if (ins.op === 'array.len') {
            const arr = pop();
            stack.push({ kind: 'method', target: arr, name: 'length' });
          } else if (ins.op === 'array.get_u' || ins.op === 'array.get_s' || ins.op === 'array.get') {
            const i = pop(), arr = pop();
            const suf = ins.op === 'array.get_u' ? 'i32_u' : ins.op === 'array.get_s' ? 'i32_s' : null;
            stack.push({ kind: 'index', target: arr, index: i, cast: suf });
          } else if (ins.op === 'ref.test') {
            const obj = pop();
            stack.push({ kind: 'is', expr: obj, targetType: (ins.nullable ? '&?' : '&') + htName(ins.ht) });
          } else if (ins.op === 'ref.cast') {
            const obj = pop();
            stack.push({ kind: 'as', expr: obj, targetType: (ins.nullable ? '&?' : '&') + htName(ins.ht), redundant: obj.kind === 'hole' });
          } else if (ins.op === 'ref.i31') {
            const v = pop();
            stack.push({ kind: 'as', expr: v, targetType: '&i31' });
          } else if (ins.op === 'i31.get_s' || ins.op === 'i31.get_u') {
            const v = pop();
            stack.push({ kind: 'as', expr: v, targetType: ins.op === 'i31.get_s' ? 'i32_s' : 'i32_u' });
          } else if (ins.op === 'call' || ins.op === 'return_call') {
            const callee = mod.funcs[ins.idx];
            const args = [];
            for (let k = 0; k < callee.params.length; k++) args.unshift(pop());
            const callNode = { kind: 'call', name: callee.name, args };
            if (ins.op === 'return_call') {
              while (stack.length) stmts.push({ kind: 'expr', expr: stack.pop() });
              stmts.push({ kind: 'become', value: callNode });
            } else if (callee.results.length > 0) {
              stack.push(callNode);
            } else {
              stmts.push({ kind: 'expr', expr: callNode });
            }
          } else if (ins.op === 'return') {
            const v = fn.results.length ? pop() : null;
            while (stack.length) stmts.push({ kind: 'expr', expr: stack.pop() });
            stmts.push({ kind: 'return', value: v });
          } else if (ins.op === 'br') {
            stmts.push({ kind: 'br', labelIdx: ins.idx });
          } else if (ins.op === 'br_on_null') {
            const v = pop();
            stack.push({ kind: 'br_on_null', l: ins.idx, expr: v });
          } else if (ins.op === 'br_on_cast') {
            const v = pop();
            stack.push({ kind: 'br_on_cast', l: ins.idx, dst: ((ins.flags & 2) ? '&?' : '&') + htName(ins.ht2), expr: v });
          } else if (ins.op === 'if') {
            const cond = pop();
            while (stack.length) stmts.push({ kind: 'expr', expr: stack.pop() });
            const tRes = parseSeq(true);
            let eStmts = null;
            if (tRes.stoppedBy === 'else') {
              const eRes = parseSeq(false);
              eStmts = eRes.stmts;
            }
            stmts.push({ kind: 'if', bt: ins.bt, cond, thenBody: tRes.stmts, elseBody: eStmts });
          } else if (ins.op === 'loop') {
            while (stack.length) stmts.push({ kind: 'expr', expr: stack.pop() });
            const bRes = parseSeq(false);
            stmts.push({ kind: 'loop', bt: ins.bt, body: bRes.stmts });
          } else if (ins.op === 'block') {
            while (stack.length) stmts.push({ kind: 'expr', expr: stack.pop() });
            const bRes = parseSeq(false);
            const blk = { kind: 'block', bt: ins.bt, body: bRes.stmts };
            if (ins.bt !== 'void') stack.push(blk);
            else stmts.push(blk);
          }
        }
        while (stack.length) stmts.push({ kind: 'expr', expr: stack.pop() });
        return { stmts, stoppedBy: 'eof' };
      }

      return parseSeq(false).stmts;
    }

    function applyPasses(stmts, maxPass) {
      let cur = JSON.parse(JSON.stringify(stmts));

      function transform(list) {
        let out = [];
        for (let i = 0; i < list.length; i++) {
          let st = list[i];
          if (st.kind === 'if') {
            st.thenBody = transform(st.thenBody);
            if (st.elseBody) st.elseBody = transform(st.elseBody);
          } else if (st.kind === 'loop') {
            st.body = transform(st.body);
            // Pass 2: recover_loops: loop { if cond { body; br 1 } } -> while cond { body }
            if (maxPass >= 2 && st.body.length === 1 && st.body[0].kind === 'if' && !st.body[0].elseBody) {
              const innerIf = st.body[0];
              const last = innerIf.thenBody[innerIf.thenBody.length - 1];
              if (last && last.kind === 'br' && last.labelIdx === 1) {
                const bodyWithoutBr = innerIf.thenBody.slice(0, -1);
                let step = null;
                // Check trailing i = i + 1 for : (i += 1) hoisting
                if (bodyWithoutBr.length > 0) {
                  const tail = bodyWithoutBr[bodyWithoutBr.length - 1];
                  if (tail.kind === 'set' && tail.value.kind === 'binop' && tail.value.op === '+' && tail.value.left.kind === 'var' && tail.value.left.name === tail.name && tail.value.right.kind === 'lit') {
                    step = { kind: 'step_add', name: tail.name, by: tail.value.right.val };
                    bodyWithoutBr.pop();
                  }
                }
                st = { kind: 'while', cond: innerIf.cond, step, body: bodyWithoutBr };
              }
            }
          } else if (st.kind === 'while') {
            st.body = transform(st.body);
          } else if (st.kind === 'block') {
            st.body = transform(st.body);
            // Pass 3: recover_match from Wax br_on_cast ladder
            if (maxPass >= 3) {
              const recovered = tryRecoverMatch(st);
              if (recovered) st = recovered;
            }
          }
          out.push(st);
        }

        // Pass 4: sink_let (first set becomes let) & idiom fold (!= from !(a == b))
        if (maxPass >= 4) {
          const seenLet = new Set();
          out = out.map(st => {
            if (st.kind === 'set' && !seenLet.has(st.name)) {
              seenLet.add(st.name);
              return { ...st, kind: 'let_decl' };
            }
            if (st.kind === 'set' && st.value.kind === 'binop' && st.value.op === '+' && st.value.left.kind === 'var' && st.value.left.name === st.name) {
              return { kind: 'add_assign', name: st.name, rhs: st.value.right };
            }
            return st;
          });
        }
        return out;
      }

      function tryRecoverMatch(blk) {
        // Detect outer block $default holding nested (set x (block $arm ...)) ladder
        const arms = [];
        let curStmts = blk.body;
        while (curStmts.length >= 1) {
          const first = curStmts[0];
          if (first.kind === 'set' && first.value.kind === 'block') {
            arms.unshift({ bind: first.name, body: curStmts.slice(1), inner: first.value.body });
            curStmts = first.value.body;
          } else if (first.kind === 'expr' && first.expr.kind === 'block') {
            arms.unshift({ bind: null, body: curStmts.slice(1), inner: first.expr.body });
            curStmts = first.expr.body;
          } else if (first.kind === 'block') {
            arms.unshift({ bind: null, body: curStmts.slice(1), inner: first.body });
            curStmts = first.body;
          } else {
            break;
          }
        }
        if (arms.length === 0) return null;
        // Innermost block holds br_on_cast / br_on_null chain
        const chainExpr = arms[0].inner.find(x => x.kind === 'expr');
        if (!chainExpr) return null;
        const pats = [];
        let scrut = chainExpr.expr;
        while (scrut && (scrut.kind === 'br_on_cast' || scrut.kind === 'br_on_null')) {
          pats.unshift(scrut.kind === 'br_on_null' ? { kind: 'null' } : { kind: 'cast', dst: scrut.dst });
          scrut = scrut.expr;
        }
        if (pats.length !== arms.length) return null;
        const matchArms = pats.map((p, i) => ({ pat: p, bind: arms[i].bind, body: arms[i].body }));
        return { kind: 'match', scrutinee: scrut, arms: matchArms };
      }

      return transform(cur);
    }

    function fmtExprWax(e, passLevel) {
      if (!e) return '';
      switch (e.kind) {
        case 'hole': return '_';
        case 'lit': return String(e.val);
        case 'null': return 'null';
        case 'var': return e.name;
        case 'struct_new': return `{ ${e.fields.map(f => `${f.name}: ${fmtExprWax(f.value, passLevel)}`).join(', ')} }`;
        case 'array_fixed': return `[${e.items.map(it => fmtExprWax(it, passLevel)).join(', ')}]`;
        case 'field': return `${fmtExprWax(e.target, passLevel)}.${e.name}`;
        case 'method': return `${fmtExprWax(e.target, passLevel)}.${e.name}()`;
        case 'index': {
          const base = `${fmtExprWax(e.target, passLevel)}[${fmtExprWax(e.index, passLevel)}]`;
          return e.cast ? `${base} as ${e.cast}` : base;
        }
        case 'is': return `${fmtExprWax(e.expr, passLevel)} is ${e.targetType}`;
        case 'as': {
          if (passLevel >= 4 && !faithful && e.redundant) return fmtExprWax(e.expr, passLevel);
          return `${fmtExprWax(e.expr, passLevel)} as ${e.targetType}`;
        }
        case 'eqz':
          if (passLevel >= 4 && !faithful && e.expr.kind === 'binop' && e.expr.op === '==') {
            return `${fmtExprWax(e.expr.left, passLevel)} != ${fmtExprWax(e.expr.right, passLevel)}`;
          }
          return `!(${fmtExprWax(e.expr, passLevel)})`;
        case 'binop': return `${fmtExprWax(e.left, passLevel)} ${e.op} ${fmtExprWax(e.right, passLevel)}`;
        case 'call': return `${e.name}(${e.args.map(a => fmtExprWax(a, passLevel)).join(', ')})`;
        case 'block': return `do { ... }`;
        case 'br_on_null': return `br_on_null(${fmtExprWax(e.expr, passLevel)})`;
        case 'br_on_cast': return `br_on_cast(${e.dst}, ${fmtExprWax(e.expr, passLevel)})`;
      }
      return '';
    }

    function fmtStmtsWax(stmts, ind, passLevel, fn) {
      const sp = ' '.repeat(ind);
      const lines = [];
      for (let i = 0; i < stmts.length; i++) {
        const st = stmts[i];
        const isLast = i === stmts.length - 1;
        if (st.kind === 'let_decl') lines.push(`${sp}let ${st.name} = ${fmtExprWax(st.value, passLevel)};`);
        else if (st.kind === 'set') lines.push(`${sp}${st.name} = ${fmtExprWax(st.value, passLevel)};`);
        else if (st.kind === 'add_assign') lines.push(`${sp}${st.name} += ${fmtExprWax(st.rhs, passLevel)};`);
        else if (st.kind === 'return') lines.push(st.value ? `${sp}return ${fmtExprWax(st.value, passLevel)};` : `${sp}return;`);
        else if (st.kind === 'become') lines.push(`${sp}become ${fmtExprWax(st.value, passLevel)};`);
        else if (st.kind === 'br') lines.push(`${sp}br 'L${st.labelIdx};`);
        else if (st.kind === 'if') {
          lines.push(`${sp}if ${fmtExprWax(st.cond, passLevel)} {`);
          lines.push(fmtStmtsWax(st.thenBody, ind + 4, passLevel, fn));
          if (st.elseBody) { lines.push(`${sp}} else {`); lines.push(fmtStmtsWax(st.elseBody, ind + 4, passLevel, fn)); }
          lines.push(`${sp}}`);
        } else if (st.kind === 'loop') {
          lines.push(`${sp}'loop: loop {`);
          lines.push(fmtStmtsWax(st.body, ind + 4, passLevel, fn));
          lines.push(`${sp}}`);
        } else if (st.kind === 'while') {
          const stepTxt = st.step ? ` : (${st.step.name} += ${st.step.by})` : '';
          lines.push(`${sp}while ${fmtExprWax(st.cond, passLevel)}${stepTxt} {`);
          lines.push(fmtStmtsWax(st.body, ind + 4, passLevel, fn));
          lines.push(`${sp}}`);
        } else if (st.kind === 'block') {
          lines.push(`${sp}do {`);
          lines.push(fmtStmtsWax(st.body, ind + 4, passLevel, fn));
          lines.push(`${sp}}`);
        } else if (st.kind === 'match') {
          lines.push(`${sp}match ${fmtExprWax(st.scrutinee, passLevel)} {`);
          for (const arm of st.arms) {
            const p = arm.pat.kind === 'null' ? 'null' : (arm.bind ? `${arm.bind}: ${arm.pat.dst}` : arm.pat.dst);
            lines.push(`${sp}    ${p} => {`);
            lines.push(fmtStmtsWax(arm.body, ind + 8, passLevel, fn));
            lines.push(`${sp}    }`);
          }
          // trailing statements in enclosing block after match become _ default
          const rest = stmts.slice(i + 1);
          if (rest.length) {
            lines.push(`${sp}    _ => {`);
            lines.push(fmtStmtsWax(rest, ind + 8, passLevel, fn));
            lines.push(`${sp}    }`);
            lines.push(`${sp}}`);
            break;
          }
          lines.push(`${sp}}`);
        } else if (st.kind === 'expr') {
          lines.push(`${sp}${fmtExprWax(st.expr, passLevel)};`);
        }
      }
      return lines.filter(Boolean).join('\n');
    }

    function renderFuncAtPass(fn, passLevel) {
      if (passLevel === 0) return pass0Raw(fn);
      const tree = buildTree(fn);
      const transformed = applyPasses(tree, passLevel);
      const exps = fn.exports.map(e => `#[export = "${e}"]\n`).join('');
      const params = fn.params.map((p, i) => `${fn.lnames[i]}: ${fmtHtOrVal(p)}`).join(', ');
      const res = fn.results.length ? ` -> ${fmtHtOrVal(fn.results[0])}` : '';
      let hoistedLocals = '';
      if (passLevel < 4) {
        const decls = fn.locals.map((lt, li) => `    let ${fn.lnames[fn.params.length + li]}: ${fmtHtOrVal(lt)};`);
        if (decls.length) hoistedLocals = decls.join('\n') + '\n';
      }
      const body = fmtStmtsWax(transformed, 4, passLevel, fn);
      return `${exps}fn ${fn.name}(${params})${res} {\n${hoistedLocals}${body}\n}`;
    }

    const passes = [0, 1, 2, 3, 4].map(p => ({
      pass: p,
      code: p === 0
        ? mod.funcs.map(fn => `; func $${fn.name}\n${renderFuncAtPass(fn, 0)}`).join('\n\n')
        : (typeHeaderWax ? typeHeaderWax + '\n\n' : '') + mod.funcs.map(fn => renderFuncAtPass(fn, p)).join('\n\n')
    }));

    return { mod, passes };
  }

  // ---------- Stack Machine Stepper (for M2 Live Operand Stack Trace) ----------
  function traceStackExecution(wasmBytes, funcName, initLocals) {
    const mod = decodeWasmBinary(wasmBytes);
    const fn = mod.funcs.find(f => f.name === funcName) || mod.funcs[0];
    if (!fn) return [];
    const instrs = fn.instrs;
    const locals = [...initLocals];
    while (locals.length < fn.params.length + fn.locals.length) locals.push(0);
    const stack = [];
    const frames = [];
    const ctrlStack = [];

    // Precompute matching end/else for blocks/ifs/loops
    const pairMap = {};
    const bstack = [];
    for (let i = 0; i < instrs.length; i++) {
      const op = instrs[i].op;
      if (op === 'block' || op === 'loop' || op === 'if') bstack.push({ idx: i, op });
      else if (op === 'else') { const top = bstack[bstack.length - 1]; top.elseIdx = i; }
      else if (op === 'end') {
        const top = bstack.pop();
        if (top) { pairMap[top.idx] = { end: i, elseIdx: top.elseIdx }; pairMap[i] = { start: top.idx, op: top.op }; }
      }
    }

    const fmtVal = v => {
      if (v === null) return 'null';
      if (typeof v === 'object' && v._tag) return v._tag;
      return String(v);
    };

    let pc = 0, steps = 0;
    while (pc < instrs.length && steps < 180) {
      const ins = instrs[pc];
      const before = stack.map(fmtVal);
      let nextPc = pc + 1;
      let note = '';

      if (ins.op === 'i32.const' || ins.op === 'f64.const') stack.push(ins.val);
      else if (ins.op === 'ref.null') stack.push(null);
      else if (ins.op === 'local.get') stack.push(locals[ins.idx]);
      else if (ins.op === 'local.set') { locals[ins.idx] = stack.pop(); note = `${fn.lnames[ins.idx]} ← ${fmtVal(locals[ins.idx])}`; }
      else if (ins.op === 'drop') stack.pop();
      else if (ins.op === 'ref.eq') { const b = stack.pop(), a = stack.pop(); stack.push(a === b ? 1 : 0); }
      else if (ins.op === 'i32.eqz') stack.push(stack.pop() === 0 ? 1 : 0);
      else if (ins.op === 'i32.eq') { const b = stack.pop(), a = stack.pop(); stack.push(a === b ? 1 : 0); }
      else if (ins.op === 'i32.ne') { const b = stack.pop(), a = stack.pop(); stack.push(a !== b ? 1 : 0); }
      else if (ins.op === 'i32.lt_s') { const b = stack.pop(), a = stack.pop(); stack.push((a | 0) < (b | 0) ? 1 : 0); }
      else if (ins.op === 'i32.le_s') { const b = stack.pop(), a = stack.pop(); stack.push((a | 0) <= (b | 0) ? 1 : 0); }
      else if (ins.op === 'i32.add') { const b = stack.pop(), a = stack.pop(); stack.push((a + b) | 0); }
      else if (ins.op === 'i32.sub') { const b = stack.pop(), a = stack.pop(); stack.push((a - b) | 0); }
      else if (ins.op === 'i32.mul') { const b = stack.pop(), a = stack.pop(); stack.push(Math.imul(a, b)); }
      else if (ins.op === 'ref.test') { const v = stack.pop(); stack.push(v !== null ? 1 : 0); }
      else if (ins.op === 'ref.cast') { /* keep typed ref */ }
      else if (ins.op === 'ref.i31') { const v = stack.pop(); stack.push({ _tag: `i31(${v})`, val: v }); }
      else if (ins.op === 'i31.get_s' || ins.op === 'i31.get_u') { const v = stack.pop(); stack.push(typeof v === 'object' ? v.val : v); }
      else if (ins.op === 'struct.get') {
        const obj = stack.pop();
        const val = obj && obj.fields ? obj.fields[ins.fidx] : 0;
        stack.push(val);
        note = `field[${ins.fidx}] → ${fmtVal(val)}`;
      } else if (ins.op === 'array.len') {
        const arr = stack.pop();
        const len = arr && arr.items ? arr.items.length : 0;
        stack.push(len);
        note = `len = ${len}`;
      } else if (ins.op === 'array.get_u' || ins.op === 'array.get_s') {
        const idx = stack.pop(), arr = stack.pop();
        const ch = arr && arr.items ? arr.items[idx] : 0;
        stack.push(ch);
        note = `[${idx}] → ${ch}`;
      } else if (ins.op === 'block' || ins.op === 'loop') {
        ctrlStack.push({ op: ins.op, start: pc, end: pairMap[pc].end });
      } else if (ins.op === 'if') {
        const c = stack.pop();
        ctrlStack.push({ op: 'if', start: pc, end: pairMap[pc].end });
        if (!c) nextPc = pairMap[pc].elseIdx !== undefined ? pairMap[pc].elseIdx + 1 : pairMap[pc].end;
        note = c ? 'branch: then' : 'branch: skip';
      } else if (ins.op === 'else') {
        const top = ctrlStack[ctrlStack.length - 1];
        if (top) nextPc = top.end;
      } else if (ins.op === 'end') {
        ctrlStack.pop();
        if (pc === instrs.length - 1) {
          frames.push({ step: steps++, pc, off: ins.off, op: 'func.end', stackBefore: before, stackAfter: stack.map(fmtVal), locals: locals.map((v, i) => `${fn.lnames[i]}=${fmtVal(v)}`), note: `return ${fmtVal(stack[stack.length - 1])}` });
          break;
        }
      } else if (ins.op === 'br') {
        const target = ctrlStack[ctrlStack.length - 1 - ins.idx];
        for (let k = 0; k < ins.idx; k++) ctrlStack.pop();
        if (target && target.op === 'loop') {
          nextPc = target.start + 1;
          note = 'jump ↺ loop';
        } else if (target) {
          nextPc = target.end + 1;
          ctrlStack.pop();
          note = 'jump → end';
        }
      } else if (ins.op === 'return') {
        frames.push({ step: steps++, pc, off: ins.off, op: 'return', stackBefore: before, stackAfter: stack.map(fmtVal), locals: locals.map((v, i) => `${fn.lnames[i]}=${fmtVal(v)}`), note: `early return ${fmtVal(stack[stack.length - 1])}` });
        break;
      }

      frames.push({
        step: steps++, pc, off: ins.off, op: ins.op + (ins.idx !== undefined ? ' $' + (fn.lnames[ins.idx] || ins.idx) : ins.val !== undefined ? ' ' + ins.val : ''),
        stackBefore: before,
        stackAfter: stack.map(fmtVal),
        locals: locals.map((v, i) => `${fn.lnames[i]}=${fmtVal(v)}`),
        note
      });
      pc = nextPc;
    }
    return frames;
  }

  // ---------- Branch-Hint Bug Simulator (UPSTREAM-wasm-tools-branch-hint.md) ----------
  function simulateBranchHint(tool, nested) {
    if (!nested) {
      return tool === 'wasm-tools'
        ? { valid: false, status: 'SILENT MISBIND', offsets: [1], target: 'local.get 0 (non-branch!)', detail: 'wasm-tools 1.254.0 把折叠 (@metadata.code.branch_hint) 错绑到首个条件操作数 local.get 0 (offset 1)，而非 if 分支操作码 (offset 3)。' }
        : { valid: true, status: 'OK (SPEC EXACT)', offsets: [3], target: 'if (result i32) at offset 3', detail: 'wax / binaryen 将前缀注解延后挂在折叠组头指令 if 上，精确命中 func_offset = 3。' };
    }
    return tool === 'wasm-tools'
      ? { valid: false, status: 'FALSE DUPLICATE REJECT', offsets: [1, 1], target: 'BOTH pinned to local.get 0 (offset 1)!', detail: 'wasm-tools 报错：error: @metadata.code.branch_hint annotation: duplicate annotation — 外层与内层 if 共享先导操作数 local.get $x，两者均撞在 offset 1！' }
      : { valid: true, status: 'OK (2 DISTINCT OFFSETS)', offsets: [3, 11], target: 'inner if @ 3, outer if @ 11', detail: 'wax / binaryen 将两个折叠注解分别挂到各自 if 操作码：offset 3 与 offset 11，顺利通过 spec 校验并在 wasmtime 返回 1。' };
  }

  const api = {
    compileWax,
    parseWax,
    decodeWasmBinary,
    decompilePasses,
    traceStackExecution,
    isSubtype,
    evalCondExpr,
    simulateBranchHint,
    fmtTypeWax,
    toHex
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WaxEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
