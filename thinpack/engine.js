(function (root) {
  const FNV_OFFSET = 0xcbf29ce484222325n;
  const FNV_PRIME = 0x00000100000001b3n;
  const U64_MASK = (1n << 64n) - 1n;
  const MAGIC_STR = "THINPACK";
  const FORMAT_VERSION = 6;

  // Approximate per-module footprint weight (KiB) when --rebuild links QuickJS crates/node/*
  const MODULE_WEIGHT_KIB = {
    fetch: 380,
    crypto: 820,
    tls: 640,
    http2: 520,
    http: 310,
    https: 95,
    net: 240,
    stream: 290,
    zlib: 340,
    fs: 360,
    sqlite: 920,
    ffi: 210,
    worker_threads: 280,
    child_process: 240,
    cluster: 140,
    vm: 190,
    inspector: 160,
    dns: 180,
    dgram: 150,
    test: 160,
    readline: 110,
    assert: 75,
    util: 140,
    url: 115,
    buffer: 145,
    events: 65,
    path: 48,
    os: 72,
    tty: 55,
    v8: 60,
    module: 95,
    process: 90,
    timers: 45,
    console: 50,
    querystring: 38,
    punycode: 42,
    string_decoder: 32,
    async_hooks: 68,
    diagnostics_channel: 44,
    perf_hooks: 52,
    constants: 24,
    domain: 36,
    sea: 30,
  };

  function capabilitiesHash(names) {
    const sorted = [...new Set(names)].sort();
    let hash = FNV_OFFSET;
    const enc = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;
    for (const name of sorted) {
      const str = name + "\n";
      const bytes = enc ? enc.encode(str) : Buffer.from(str, "utf8");
      for (const b of bytes) {
        hash ^= BigInt(b);
        hash = (hash * FNV_PRIME) & U64_MASK;
      }
    }
    const leBytes = new Uint8Array(8);
    let tmp = hash;
    for (let i = 0; i < 8; i++) {
      leBytes[i] = Number(tmp & 0xffn);
      tmp >>= 8n;
    }
    const leHex = Array.from(leBytes, (b) => b.toString(16).padStart(2, "0")).join("");
    const beHex = "0x" + hash.toString(16).padStart(16, "0");
    return { hash, beHex, leHex, sorted };
  }

  function buildModuleMaps(modules) {
    const byName = new Map();
    const byBuiltin = new Map();
    const byGlobal = new Map();
    for (const m of modules) {
      byName.set(m.name, m);
      for (const b of m.builtins) {
        byBuiltin.set(b, m.name);
        byBuiltin.set("node:" + b, m.name);
      }
      for (const g of m.globals || []) {
        byGlobal.set(g, m.name);
      }
    }
    return { byName, byBuiltin, byGlobal };
  }

  function computeClosure(modules, roots, withList = [], withoutList = []) {
    const { byName } = buildModuleMaps(modules);
    const ambient = new Set(modules.filter((m) => m.ambient).map((m) => m.name));
    const withoutSet = new Set(withoutList);
    const warnings = [];

    const initialSeeds = new Set([...ambient, ...roots, ...withList]);
    for (const w of withoutSet) {
      if (ambient.has(w)) {
        warnings.push(`--without ${w}: ambient 模块常驻每个模板，无法被移除`);
      } else {
        initialSeeds.delete(w);
      }
    }

    const included = new Set();
    const parentOf = new Map();
    const pending = [];
    for (const s of initialSeeds) {
      if (!byName.has(s)) {
        warnings.push(`未知能力模块: ${s}`);
        continue;
      }
      pending.push({ name: s, via: roots.includes(s) ? "direct" : ambient.has(s) ? "ambient" : "with" });
    }

    while (pending.length > 0) {
      const { name, via } = pending.pop();
      const mod = byName.get(name);
      if (!mod) continue;
      if (!ambient.has(name) && withoutSet.has(name) && via === "transitive") {
        // Explicit --without drops even transitive link unless forced, warn about fail-loud
        warnings.push(`--without ${name}: 被主动剥离，调用对应依赖路径时将抛出 ERR_NOT_IMPLEMENTED`);
        continue;
      }
      if (included.has(name)) continue;
      included.add(name);
      if (!parentOf.has(name)) parentOf.set(name, via);
      for (const dep of mod.deps || []) {
        if (!included.has(dep)) {
          pending.push({ name: dep, via: name });
        }
      }
    }

    const activeModules = modules.filter((m) => included.has(m.name));
    const layers = new Set();
    const optionalCut = [];
    for (const m of activeModules) {
      for (const l of m.layers || []) layers.add(l);
      for (const opt of m.optional_deps || []) {
        if (!included.has(opt)) {
          optionalCut.push({ from: m.name, missing: opt });
        }
      }
    }

    const activeNames = activeModules.map((m) => m.name);
    const { beHex, leHex } = capabilitiesHash(activeNames);

    // Estimate template size on Linux x86_64 matching benchmarks.md (5.20 MiB Core -> 11.61 MiB All)
    const totalWeight = modules.reduce((s, m) => s + (MODULE_WEIGHT_KIB[m.name] || 50), 0);
    const activeWeight = activeModules.reduce((s, m) => s + (MODULE_WEIGHT_KIB[m.name] || 50), 0);
    const ratio = totalWeight > 0 ? activeWeight / totalWeight : 0;
    const estQjsMib = +(5.20 + ratio * (11.61 - 5.20)).toFixed(2);
    const estQjsGzipMib = +(2.22 + ratio * (5.51 - 2.22)).toFixed(2);
    const estV8Mib = +(45.82 + ratio * (52.25 - 45.82)).toFixed(2);

    return {
      activeModules,
      activeNames,
      ambientNames: [...ambient],
      layers: [...layers],
      parentOf: Object.fromEntries(parentOf),
      optionalCut,
      warnings,
      hashBeHex: beHex,
      hashLeHex: leHex,
      estQjsMib,
      estQjsGzipMib,
      estV8Mib,
      totalCatalog: modules.length,
    };
  }

  // Stage 01 + 02: Strip TypeScript (preserve line counts!) + Oxc-style AST-lite capability & VFS scan
  function analyzeAndStripSource(code, filename = "cli.ts", options = {}, modules = []) {
    const ext = (filename.split(".").pop() || "").toLowerCase();
    const isTs = ["ts", "mts", "cts"].includes(ext);
    const isTsx = ext === "tsx";
    const strict = Boolean(options.strict);
    const errors = [];
    const warnings = [];
    const strippedLines = [];

    if (filename.includes("node_modules/") && (isTs || isTsx)) {
      errors.push({
        line: 1,
        code: "ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING",
        msg: "TypeScript under node_modules is not type-stripped; ship dependency as JavaScript",
      });
    }
    if (isTsx) {
      errors.push({
        line: 1,
        code: "ERR_UNSUPPORTED_TSX",
        msg: "TypeScript JSX (.tsx) is not supported; compile to JavaScript before packing",
      });
    }

    const lines = code.split("\n");
    let inInterfaceOrType = false;
    let braceDepth = 0;

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const ln = i + 1;
      const trimmed = raw.trim();

      if (isTs) {
        if (/^(export\s+)?(const\s+)?enum\s+[A-Za-z_$]/.test(trimmed)) {
          errors.push({
            line: ln,
            code: "ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX",
            msg: `${filename}: ${ln}:1: TypeScript enum is not supported in strip-only mode`,
          });
        }
        if (/^(export\s+)?(namespace|module)\s+[A-Za-z_$]/.test(trimmed) && !trimmed.includes("module.exports")) {
          errors.push({
            line: ln,
            code: "ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX",
            msg: `${filename}: ${ln}:1: TypeScript namespace is not supported in strip-only mode`,
          });
        }
        if (/^import\s+\w+\s*=\s*require\(/.test(trimmed) || /^export\s*=/.test(trimmed)) {
          errors.push({
            line: ln,
            code: "ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX",
            msg: `${filename}: ${ln}:1: TS import=/export= syntax is not supported in strip-only mode`,
          });
        }
        if (/^(export\s+)?interface\s+\w+/.test(trimmed)) {
          inInterfaceOrType = true;
          braceDepth = (raw.match(/\{/g) || []).length - (raw.match(/\}/g) || []).length;
          strippedLines.push(" ".repeat(raw.length));
          if (braceDepth <= 0) inInterfaceOrType = false;
          continue;
        }
        if (inInterfaceOrType) {
          braceDepth += (raw.match(/\{/g) || []).length - (raw.match(/\}/g) || []).length;
          strippedLines.push(" ".repeat(raw.length));
          if (braceDepth <= 0) inInterfaceOrType = false;
          continue;
        }
        if (/^(export\s+)?type\s+\w+/.test(trimmed)) {
          strippedLines.push(" ".repeat(raw.length));
          continue;
        }
        if (/^import\s+type\s+/.test(trimmed)) {
          strippedLines.push(" ".repeat(raw.length));
          continue;
        }
        // In-place blanking of `: Type` annotations (preserving line breaks & offsets!)
        let out = raw;
        out = out.replace(/(:\s*[A-Za-z_$][\w.<>\[\]|&\s{}]*(?=\s*[=,;)]))|(\s+as\s+(?:unknown|any|string|number|boolean|\{[^}]+\}))/g, (m) =>
          " ".repeat(m.length)
        );
        strippedLines.push(out);
      } else {
        strippedLines.push(raw);
      }
    }

    const strippedCode = strippedLines.join("\n");
    const { byBuiltin, byGlobal } = buildModuleMaps(modules);

    // Strip comments for import/global analysis while preserving line numbers
    const scanLines = strippedCode.split("\n").map((l) => l.replace(/\/\/.*$/, ""));
    const scanText = scanLines.join("\n");

    const directCapabilities = new Set();
    const capabilityReasons = [];
    const relativeImports = [];
    const staticAssets = [];
    const dynamicDirs = [];
    const tryOptionalBuiltins = new Set();

    // Detect simple try-depth
    const tryLineSet = new Set();
    let tryBrace = 0;
    let inTry = false;
    for (let i = 0; i < scanLines.length; i++) {
      const l = scanLines[i];
      if (/\btry\s*\{/.test(l)) {
        inTry = true;
        tryBrace = (l.match(/\{/g) || []).length - (l.match(/\}/g) || []).length;
        tryLineSet.add(i + 1);
      } else if (inTry) {
        tryLineSet.add(i + 1);
        tryBrace += (l.match(/\{/g) || []).length - (l.match(/\}/g) || []).length;
        if (tryBrace <= 0 || /\bcatch\b/.test(l)) inTry = false;
      }
    }

    // 1. Static imports & requires
    const importRe = /(?:^|\s)(?:import\s+(?:[^'"]*\s+from\s+)?|export\s+[^'"]*\s+from\s+)['"]([^'"]+)['"]|(?:\brequire\s*\(\s*['"]([^'"]+)['"]\s*\))|(?:\bimport\s*\(\s*['"]([^'"]+)['"]\s*\))/gm;
    let m;
    while ((m = importRe.exec(scanText)) !== null) {
      const spec = m[1] || m[2] || m[3];
      const lineNo = scanText.slice(0, m.index).split("\n").length;
      if (spec.startsWith(".") || spec.startsWith("/")) {
        relativeImports.push({ spec, line: lineNo });
      } else if (byBuiltin.has(spec)) {
        const modName = byBuiltin.get(spec);
        directCapabilities.add(modName);
        if (tryLineSet.has(lineNo)) tryOptionalBuiltins.add(modName);
        capabilityReasons.push({ module: modName, source: spec, line: lineNo, guarded: tryLineSet.has(lineNo) });
      }
    }

    // 2. Dynamic require(`...`) and computed require(var)
    const dynTplRe = /\brequire\s*\(\s*`([^`]+)`\s*\)/g;
    while ((m = dynTplRe.exec(scanText)) !== null) {
      const tpl = m[1];
      const lineNo = scanText.slice(0, m.index).split("\n").length;
      const prefixMatch = tpl.match(/^(\.\/[^$]*\/)\$\{[^}]+\}(\.[A-Za-z0-9_-]+)?$/);
      if (prefixMatch) {
        dynamicDirs.push({
          dir: prefixMatch[1],
          extFilter: prefixMatch[2] || "(all JS)",
          line: lineNo,
          status: "matched_prefix",
        });
      } else {
        const msg = `${filename}:${lineNo}: computed template require(\`${tpl}\`) prefix/suffix could not be bounded`;
        if (strict) errors.push({ line: lineNo, code: "ERR_STRICT_DYNAMIC_REQUIRE", msg });
        else warnings.push(msg);
      }
    }

    const dynVarRe = /\brequire\s*\(\s*([A-Za-z_$][\w$.]*)\s*\)/g;
    while ((m = dynVarRe.exec(scanText)) !== null) {
      const expr = m[1];
      const lineNo = scanText.slice(0, m.index).split("\n").length;
      const msg = `${filename}:${lineNo}: \`require(${expr})\` with a non-literal argument cannot be analyzed (--strict turns this warning into an error)`;
      if (strict) errors.push({ line: lineNo, code: "ERR_STRICT_DYNAMIC_REQUIRE", msg });
      else warnings.push(msg);
    }

    // 3. Static __dirname readFileSync / readFile / createReadStream / readdirSync
    const dirReadRe = /fs(?:\.promises)?\.(readFileSync|readFile|createReadStream|readdirSync|readdir)\s*\(\s*path\.(?:join|resolve)\s*\(\s*__dirname\s*,\s*([^)]+)\)/g;
    while ((m = dirReadRe.exec(scanText)) !== null) {
      const api = m[1];
      const arg = m[2].trim();
      const lineNo = scanText.slice(0, m.index).split("\n").length;
      const strMatch = arg.match(/^['"]([^'"]+)['"]$/);
      if (strMatch) {
        staticAssets.push({ api, path: "/app/" + strMatch[1].replace(/^\.\//, ""), line: lineNo, mode: "literal" });
      } else if (/^[A-Za-z_$][\w$]*\.[A-Za-z_$][\w$]*$/.test(arg)) {
        staticAssets.push({ api, path: `via ${arg}`, line: lineNo, mode: "member_const" });
      } else {
        warnings.push(`${filename}:${lineNo}: ${api}(path.join(__dirname, ${arg})) 需要 --include`);
      }
    }

    // 4. Unshadowed globals check (fetch, Headers, Request, Response, FormData, WebSocket)
    // Collect locally shadowed names in functions or module scope
    const shadowedGlobals = new Set();
    const declRe = /(?:const|let|var|function)\s+([A-Za-z_$][\w$]*)/g;
    while ((m = declRe.exec(scanText)) !== null) {
      if (byGlobal.has(m[1])) shadowedGlobals.add(m[1]);
    }
    for (const [gName, modName] of byGlobal.entries()) {
      const refRe = new RegExp(`(?<!\\.)\\b${gName}\\b`, "g");
      let foundRef = false;
      let refLine = 0;
      let rm;
      while ((rm = refRe.exec(scanText)) !== null) {
        const lineNo = scanText.slice(0, rm.index).split("\n").length;
        const lineText = scanLines[lineNo - 1] || "";
        // Skip declaration sites themselves
        if (new RegExp(`(?:const|let|var|function)\\s+${gName}\\b`).test(lineText)) continue;
        foundRef = true;
        refLine = lineNo;
        break;
      }
      if (foundRef) {
        if (shadowedGlobals.has(gName)) {
          capabilityReasons.push({ module: modName, source: `global ${gName} (shadowed)`, line: refLine, shadowed: true });
        } else {
          directCapabilities.add(modName);
          capabilityReasons.push({ module: modName, source: `global ${gName} (unshadowed)`, line: refLine, shadowed: false });
        }
      }
    }

    return {
      filename,
      isTs,
      strippedCode,
      errors,
      warnings,
      directCapabilities: [...directCapabilities],
      capabilityReasons,
      relativeImports,
      staticAssets,
      dynamicDirs,
      tryOptionalBuiltins: [...tryOptionalBuiltins],
    };
  }

  // Stage 3: 1:1 reproduction of crates/thinpack-vfs/src/lib.rs Vfs::key()
  function vfsResolve(inputPath, packedFiles, dirs, opts = {}) {
    const steps = [];
    let effective = inputPath;
    if (opts.viaPathJoin) {
      // Simulate Node path.posix.normalize folding BEFORE hitting Vfs::key()!
      const parts = [];
      for (const seg of inputPath.split("/")) {
        if (!seg || seg === ".") continue;
        if (seg === "..") parts.pop();
        else parts.push(seg);
      }
      effective = (inputPath.startsWith("/") ? "/" : "") + parts.join("/");
      if (effective !== inputPath) {
        steps.push({ phase: "path.join() JS 预折叠", detail: `${inputPath} -> ${effective}` });
      }
    }

    if (!effective.startsWith("/app")) {
      steps.push({ phase: "Mount Split", detail: `路径不在 /app 虚拟根下，转交宿主机文件系统 (${opts.write ? "允许写" : "读配置"})` });
      return { mount: "host", resolved: effective, ok: true, code: "HOST_PASSTHROUGH", steps };
    }

    const rel = effective.slice(4).replace(/^\/+/, "");
    const rawSegments = rel ? rel.split("/") : [];
    const resolved = ["/app"];

    for (let i = 0; i < rawSegments.length; i++) {
      const seg = rawSegments[i];
      if (!seg || seg === ".") continue;
      if (seg === "..") {
        if (resolved.length === 1) {
          steps.push({ phase: "ParentDir 检查", detail: "试图用 .. 逃逸 /app 根挂载，Vfs::key() 返回 None" });
          return { mount: "vfs", resolved: null, ok: false, code: "ENOENT", steps };
        }
        const popped = resolved.pop();
        steps.push({ phase: "ParentDir 回退", detail: `离开已进入目录 ${popped} -> ${resolved.join("/")}` });
        continue;
      }
      resolved.push(seg);
      const curPath = resolved.join("/");
      const hasMore = i + 1 < rawSegments.length;
      if (hasMore && !dirs.has(curPath)) {
        steps.push({
          phase: "目录存在性拦截",
          detail: `经过中间段 ${curPath}，但它不在 VFS 目录表中（不允许凭空穿越不存在目录），直接返回 None`,
        });
        return { mount: "vfs", resolved: null, ok: false, code: "ENOENT", steps };
      }
      steps.push({ phase: "Walk 下钻", detail: `进入 ${curPath}` });
    }

    const finalPath = resolved.join("/");
    const existsFile = packedFiles.has(finalPath);
    const existsDir = dirs.has(finalPath);

    if (opts.write) {
      if (existsFile || existsDir) {
        steps.push({ phase: "只读保护触发", detail: `${finalPath} 在只读 payload 挂载内，写入拒绝并返回 EROFS` });
        return { mount: "vfs", resolved: finalPath, ok: false, code: "EROFS", steps };
      }
      steps.push({ phase: "写入查找", detail: `${finalPath} 在只读挂载中不存在（实测 v0.3.1 抛 ENOENT/EROFS）` });
      return { mount: "vfs", resolved: finalPath, ok: false, code: "ENOENT", steps };
    }

    if (existsFile) {
      steps.push({ phase: "Payload 零拷贝切片", detail: `命中文件 ${finalPath} (${packedFiles.get(finalPath).length} B)` });
      return { mount: "vfs", resolved: finalPath, ok: true, code: "OK_FILE", content: packedFiles.get(finalPath), steps };
    }
    if (existsDir) {
      steps.push({ phase: "目录 Stat", detail: `命中虚拟目录 ${finalPath}` });
      return { mount: "vfs", resolved: finalPath, ok: true, code: "OK_DIR", steps };
    }
    steps.push({ phase: "未打包路径", detail: `${finalPath} 不在 Manifest 文件表中` });
    return { mount: "vfs", resolved: finalPath, ok: false, code: "ENOENT", steps };
  }

  // Stage 4: Format v6 binary builder & trailer parser (crates/thinpack-pack/src/lib.rs)
  function buildFormatV6Binary(opts) {
    const enc = new TextEncoder();
    const runtimeStubLen = opts.runtimeStubLen || 64;
    const entry = opts.entry || "/app/cli.ts";
    const version = opts.version || "0.3.1";
    const backend = opts.backend || "quickjs";
    const caps = [...(opts.capabilities || ["buffer", "console", "process", "timers", "url"])].sort();
    const { hash: capHash } = capabilitiesHash(caps);
    const files = opts.files || [{ path: entry, data: "console.log('hi');\n" }];
    const assets = opts.assets || [];

    const chunks = [];
    const pushU32 = (arr, v) => {
      arr.push(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff);
    };
    const pushU64Big = (arr, big) => {
      let t = BigInt(big);
      for (let i = 0; i < 8; i++) {
        arr.push(Number(t & 0xffn));
        t >>= 8n;
      }
    };
    const pushStr = (arr, s) => {
      const b = enc.encode(s);
      pushU32(arr, b.length);
      for (const x of b) arr.push(x);
    };
    // Manifest v6 uses u16 string length prefix? Check real manifest raw bytes from dyn_probe!
    // Look at real raw manifest from our dump earlier:
    // b"\x04\x00\x00\x00" (file_count=4 u32)
    // b"\x0e\x00\x00\x00" (cap_count=14 u32)
    // b"\r\x00/app/index.js" -> u16 length (0x000d = 13) + string bytes!!
    const pushManifestStr = (arr, s) => {
      const b = enc.encode(s);
      arr.push(b.length & 0xff, (b.length >>> 8) & 0xff);
      for (const x of b) arr.push(x);
    };

    const blob = [];
    const fileRecords = [];
    for (const f of files) {
      const b = enc.encode(f.data);
      fileRecords.push({ path: f.path, offset: blob.length, length: b.length });
      for (const x of b) blob.push(x);
    }
    const assetRecords = [];
    for (const a of assets) {
      const b = enc.encode(a.data);
      assetRecords.push({ key: a.key, offset: blob.length, length: b.length });
      for (const x of b) blob.push(x);
    }

    const man = [];
    pushU32(man, fileRecords.length);
    pushU32(man, caps.length);
    pushManifestStr(man, entry);
    pushManifestStr(man, version);
    pushManifestStr(man, backend);
    pushU64Big(man, capHash);
    for (const c of caps) pushManifestStr(man, c);
    pushU32(man, 0); // conditions = 0
    for (const r of fileRecords) {
      pushManifestStr(man, r.path);
      pushU64Big(man, BigInt(r.offset));
      pushU32(man, r.length);
    }
    pushU32(man, 0); // format overrides = 0
    pushU32(man, assetRecords.length);
    for (const a of assetRecords) {
      pushManifestStr(man, a.key);
      pushU64Big(man, BigInt(a.offset));
      pushU32(man, a.length);
    }

    // Payload framing: [compression=0 None] [man_len u32] [man] [blob_len u32] [blob]
    const payload = [0];
    pushU32(payload, man.length);
    for (const x of man) payload.push(x);
    pushU32(payload, blob.length);
    for (const x of blob) payload.push(x);

    // Build full binary stub: Mach-O/ELF stub + 8B zero align + payload + 24B trailer
    const bin = [];
    const hdr = enc.encode(`\xcf\xfa\xed\xfe_THINPACK_${backend.toUpperCase()}_TEMPLATE_STUB_`);
    for (let i = 0; i < runtimeStubLen; i++) bin.push(hdr[i % hdr.length]);
    const rtEnd = bin.length;
    while (bin.length % 8 !== 0) bin.push(0);
    const padEnd = bin.length;
    for (const x of payload) bin.push(x);
    const payloadEnd = bin.length;

    // 24-byte Trailer: [payload_len u64] [MAGIC "THINPACK" u64] [FORMAT_VERSION=6 u32] [reserved=0 u32]
    pushU64Big(bin, BigInt(payload.length));
    for (const ch of MAGIC_STR) bin.push(ch.charCodeAt(0));
    pushU32(bin, FORMAT_VERSION);
    pushU32(bin, 0);

    const bytes = new Uint8Array(bin);
    const segments = [
      { id: "runtime", label: "Runtime Template Stub", start: 0, end: rtEnd, color: "#38bdf8", desc: `已按能力闭包裁剪后的 ${backend} 原生可执行体` },
      { id: "pad", label: "8B Align Pad", start: rtEnd, end: padEnd, color: "#64748b", desc: "按 8 字节边界补齐零填充" },
      { id: "p_hdr", label: "Compression + ManifestLen", start: padEnd, end: padEnd + 5, color: "#fbbf24", desc: `压缩标志 (0=None / 1=Brotli) + 4B Manifest 长度 (${man.length} B)` },
      { id: "manifest", label: "Manifest v6 元数据", start: padEnd + 5, end: padEnd + 5 + man.length, color: "#34d399", desc: `含入口、引擎、FNV-1a capabilities_hash、${caps.length} 项能力及 /app 文件索引` },
      { id: "blob", label: "Blob 数据块", start: padEnd + 5 + man.length, end: payloadEnd, color: "#a78bfa", desc: `4B 长度头 + ${blob.length} B 源代码与资产零拷贝切片池` },
      { id: "trailer", label: "24B Trailer 尾标", start: payloadEnd, end: bytes.length, color: "#fb7185", desc: `payload_len (${payload.length}) + MAGIC "THINPACK" + version=${FORMAT_VERSION} + reserved` },
    ];
    return { bytes, segments, manifestLen: man.length, blobLen: blob.length, payloadLen: payload.length, capHashHex: "0x" + capHash.toString(16).padStart(16, "0") };
  }

  function decodeFormatV6Trailer(bytes) {
    if (bytes.length < 24) throw new Error("Binary shorter than 24B trailer");
    const tOff = bytes.length - 24;
    const readU32 = (o) => (bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16) | (bytes[o + 3] << 24)) >>> 0;
    const readU64 = (o) => {
      let v = 0n;
      for (let i = 7; i >= 0; i--) v = (v << 8n) | BigInt(bytes[o + i]);
      return v;
    };
    const payloadLen = Number(readU64(tOff));
    const magic = String.fromCharCode(...bytes.slice(tOff + 8, tOff + 16));
    const version = readU32(tOff + 16);
    const reserved = readU32(tOff + 20);
    if (magic !== MAGIC_STR) throw new Error(`Invalid MAGIC: ${magic}`);
    const pStart = tOff - payloadLen;
    if (pStart < 0) throw new Error("Payload offset underflow");
    const compression = bytes[pStart];
    const manifestLen = readU32(pStart + 1);
    const mStart = pStart + 5;
    const blobLen = readU32(mStart + manifestLen);

    // Parse manifest header fields
    const dec = new TextDecoder();
    let idx = mStart;
    const mU32 = () => { const v = readU32(idx); idx += 4; return v; };
    const mU64 = () => { const v = readU64(idx); idx += 8; return v; };
    const mStr = () => {
      const n = bytes[idx] | (bytes[idx + 1] << 8);
      idx += 2;
      const s = dec.decode(bytes.slice(idx, idx + n));
      idx += n;
      return s;
    };
    const fileCount = mU32();
    const capCount = mU32();
    const entry = mStr();
    const tpVersion = mStr();
    const backend = mStr();
    const capHash = "0x" + mU64().toString(16).padStart(16, "0");
    const caps = [];
    for (let i = 0; i < capCount; i++) caps.push(mStr());

    return {
      magic,
      version,
      reserved,
      payloadLen,
      compression: compression === 1 ? "Brotli" : "None",
      manifestLen,
      blobLen,
      fileCount,
      capCount,
      entry,
      tpVersion,
      backend,
      capHash,
      caps,
    };
  }

  const API = {
    capabilitiesHash,
    computeClosure,
    analyzeAndStripSource,
    vfsResolve,
    buildFormatV6Binary,
    decodeFormatV6Trailer,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else root.THINPACK_ENGINE = API;
})(typeof globalThis !== "undefined" ? globalThis : this);
