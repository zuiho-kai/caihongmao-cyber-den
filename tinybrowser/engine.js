(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.TinyBrowserLab = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Verified Binary & M5 Max Benchmark Measurements (v0.0.16 vs Chromium)
  // ---------------------------------------------------------------------------
  const ENGINE_INFO = {
    version: "0.0.16",
    arch: "aarch64-apple-darwin (Apple M5 Max · macOS 27.0)",
    nativeBytes: 10943360,
    nativeMiB: 10.44,
    tarGzBytes: 6527026,
    wasmBytes: 12582912, // 12 MiB tinybrowser.wasm (4,706,625 B wasm32-wasip2.tar.gz)
    wasmTarGzBytes: 4706625,
    chromiumBytes: 213060105,
    chromiumMiB: 203.19,
    dylibs: [
      "Foundation.framework",
      "CoreText.framework",
      "CoreFoundation.framework",
      "Security.framework",
      "libobjc.A.dylib",
      "libiconv.2.dylib",
      "libSystem.B.dylib",
    ],
    stack: [
      { layer: "HTML5 / XML Parser", impl: "forked html5ever 0.40 + xml5ever 0.40 (single-BOM stream fix)" },
      { layer: "CSS Cascade & Style", impl: "Blitz + Servo Stylo (custom properties, Grid/Flex selectors)" },
      { layer: "Layout Solver", impl: "stylo_taffy (Taffy Flexbox + CSS Grid + Parley/CoreText shaping)" },
      { layer: "2D Rasterizer", impl: "blitz-paint + anyrender_tiny_skia + usvg + wuff (WOFF/WOFF2)" },
      { layer: "JS & WebIDL", impl: "forked rquickjs (QuickJS-ng, no JIT) + custom weedle4 webidl-bindgen" },
      { layer: "Protocol & Sandbox", impl: "1 loopback port CDP 1.3 + WebDriver Classic/BiDi; fd-0 --renderer + Seatbelt" },
    ],
  };

  const M5_BENCHMARKS = [
    { id: "disk", label: "二进制/运行包磁盘占用", tbVal: 10.44, crVal: 203.19, unit: "MiB", tbLabel: "10.44 MiB (单文件)", crLabel: "203.19 MiB (目录)", winner: "tinybrowser", ratio: "19.5× 更小" },
    { id: "start", label: "冷启动 + 渲染器就绪 (daemon start)", tbVal: 43.3, crVal: 304.7, unit: "ms", tbLabel: "43.3 ms (+21.7 ms CDP连入)", crLabel: "304.7 ms (209.3+95.4)", winner: "tinybrowser", ratio: "7.0× 更快启动" },
    { id: "rss", label: "总物理内存 RSS (全进程树)", tbVal: 83.2, crVal: 303.7, unit: "MiB", tbLabel: "83.2 MiB (3 进程)", crLabel: "303.7 MiB (4 进程)", winner: "tinybrowser", ratio: "3.65× 更省内存" },
    { id: "nav", label: "Torture 页首屏导航 + JS 执行", tbVal: 204.6, crVal: 40.7, unit: "ms", tbLabel: "204.6 ms (QuickJS无JIT)", crLabel: "40.7 ms (Blink+V8)", winner: "chromium", ratio: "Chromium 快 5.0×" },
    { id: "shot", label: "PNG 截图抓取耗时", tbVal: 23.5, crVal: 17.2, unit: "ms", tbLabel: "23.5 ms (tiny-skia)", crLabel: "17.2 ms (Skia)", winner: "chromium", ratio: "接近打平" },
    { id: "fib", label: "纯算微基准 fib(30) = 832040", tbVal: 93.7, crVal: 6.7, unit: "ms", tbLabel: "93.7 ms (解释器)", crLabel: "6.7 ms (V8 TurboFan)", winner: "chromium", ratio: "V8 快 14.0×" },
    { id: "dom2k", label: "批量创建 2,000 个 DOM 节点", tbVal: 32.9, crVal: 0.7, unit: "ms", tbLabel: "32.9 ms (WebIDL 桥)", crLabel: "0.7 ms (Blink C++)", winner: "chromium", ratio: "Blink 快 47.0×" },
    { id: "weavon", label: "实测打开 Lab 62 (Weavon 完整页)", tbVal: 151.7, crVal: 45.0, unit: "ms", tbLabel: "151.7 ms (JS编译AST 1.10 ms)", crLabel: "~45 ms (Chromium)", winner: "both", ratio: "零报错完整渲染" },
  ];

  // Exact data extracted from tinybrowser-wpt-results/main/latest.json
  const WPT_TOTALS = {
    schema: 2,
    productRevision: "8611de50018cb0bf99d7453e70f5e922c390816b",
    wptRevision: "9f868fd730423a984c45f32e6d524db9da9e21a5",
    wallSec: 382.4,
    cpuTimeMs: 9719173.94,
    tests: 118532,
    passFiles: 74121,
    expectedFail: 12592,
    unexpected: 24634,
    timeout: 4082,
    crash: 0,
    error: 3103,
    subtests: 2259180,
    subtestPass: 1591054,
    subtestFail: 279294,
    subtestUnreported: 377055,
    subtestNotrun: 8295,
    subtestTimeout: 3300,
  };

  const WPT_AREAS = [
    { area: "encoding", subtests: 1152351, subtestPass: 1139248, subtestUnreported: 12760, files: 1268, passFiles: 1243, note: "占全量 WPT 子测试 51.0%，单独扛起总分大头" },
    { area: "css", subtests: 194004, subtestPass: 108684, subtestUnreported: 16779, files: 34179, passFiles: 18351, note: "Servo Stylo + Taffy 驱动 Grid/Flex/Cascade" },
    { area: "wasm", subtests: 192110, subtestPass: 137, subtestUnreported: 190750, files: 407, passFiles: 4, note: "190,750 子测试未上报 (QuickJS 无 WebAssembly JIT)" },
    { area: "html", subtests: 157871, subtestPass: 132766, subtestUnreported: 6909, files: 9326, passFiles: 4908, note: "html5ever 0.40 解析、语义标签、表单与事件循环" },
    { area: "editing", subtests: 116611, subtestPass: 8059, subtestUnreported: 6418, files: 859, passFiles: 165, note: "contentEditable / execCommand 等富文本编辑 API 尚弱" },
    { area: "WebCryptoAPI", subtests: 70870, subtestPass: 154, subtestUnreported: 60340, files: 164, passFiles: 3, note: "60,340 未上报；M5 Max 实机仅见 getRandomValues，无 subtle" },
    { area: "dom", subtests: 66178, subtestPass: 60818, subtestUnreported: 4484, files: 792, passFiles: 594, note: "DOM 核心树操作/事件冒泡/MutationObserver 高达 91.9%" },
    { area: "test262", subtests: 54483, subtestPass: 44267, subtestUnreported: 843, files: 53640, passFiles: 44267, note: "QuickJS-ng ES 语言合规率 81.2%" },
    { area: "selection", subtests: 34420, subtestPass: 33559, subtestUnreported: 37, files: 187, passFiles: 109, note: "选区模型 Range / Selection 97.5%" },
    { area: "shadow-dom", subtests: 15353, subtestPass: 5645, subtestUnreported: 249, files: 358, passFiles: 143, note: "开放 ShadowRoot 与样式隔离可用，槽位分配部分通过" },
    { area: "svg", subtests: 15164, subtestPass: 5024, subtestUnreported: 1703, files: 1387, passFiles: 326, note: "usvg 静态绘制 crisp，SVG DOM 脚本接口覆盖 33.1%" },
    { area: "fetch", subtests: 13336, subtestPass: 3704, subtestUnreported: 7435, files: 523, passFiles: 207, note: "基础 HTTP/CORS/Header 完整，流式/复杂边界 27.8%" },
    { area: "webnn", subtests: 13136, subtestPass: 240, subtestUnreported: 8465, files: 576, passFiles: 1, note: "神经网络 API 未实现，多为未上报/失败" },
    { area: "url", subtests: 12323, subtestPass: 8932, subtestUnreported: 2227, files: 49, passFiles: 29, note: "WHATWG URL 解析 72.5%" },
    { area: "webdriver", subtests: 9959, subtestPass: 14, subtestUnreported: 9945, files: 1, passFiles: 1, note: "文件通过但 9,945 子测试为 unreported 格式差异" },
    { area: "referrer-policy", subtests: 8472, subtestPass: 7540, subtestUnreported: 0, files: 1392, passFiles: 1111, note: "安全引用策略 89.0%" },
    { area: "quirks", subtests: 6984, subtestPass: 6416, subtestUnreported: 92, files: 51, passFiles: 21, note: "怪异模式兼容高达 91.9%" },
    { area: "webaudio", subtests: 5868, subtestPass: 683, subtestUnreported: 3008, files: 354, passFiles: 7, note: "音频节点图基础存根 11.6%" },
    { area: "other_246_areas", subtests: 119687, subtestPass: 25164, subtestUnreported: 44611, files: 13019, passFiles: 2631, note: "FileAPI / IndexedDB / WebSockets / Storage 等其余 246 个专题合集" },
  ];

  // ---------------------------------------------------------------------------
  // 2. Module 1: HTML5 Tokenizer -> DOM Tree -> CSS Cascade & Taffy Layout
  // ---------------------------------------------------------------------------
  const VOID_TAGS = new Set(["meta", "link", "br", "hr", "img", "input", "source", "area", "base", "col", "embed", "param", "track", "wbr"]);
  const BLOCK_TAGS = new Set(["html", "body", "div", "section", "header", "main", "footer", "p", "h1", "h2", "h3", "h4", "ul", "li", "pre", "article"]);

  const PRESET_PAGES = {
    torture: {
      name: "Torture Grid + SVG + Canvas",
      html: `<style>
:root { --sky: #38bdf8; --pink: #ec4899; --gold: #fbbf24; }
body { background: #090d16; color: #f1f5f9; padding: 18px; }
h1 { font-size: 20px; color: var(--sky); margin-bottom: 12px; }
.grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 12px; }
.box { background: #131b2e; border: 2px solid #334155; border-radius: 10px; padding: 12px; }
.grad { background: linear-gradient(135deg, #0ea5e9, #ec4899); color: #ffffff; padding: 8px; border-radius: 8px; }
.cjk { color: var(--gold); font-size: 13px; margin-top: 8px; }
.jsonbar { background: #131b2e; border: 2px solid #334155; border-radius: 10px; padding: 10px; font-size: 12px; }
</style>
<body>
  <h1 id="hdr">Tinybrowser 0.0.16 Engine Audit 🐾</h1>
  <div class="grid3">
    <div class="box">
      <div class="grad">CSS Grid + Gradient</div>
      <div class="cjk">中文混排：彩虹猫极客街实测</div>
    </div>
    <div class="box" data-kind="canvas">
      <canvas width="180" height="58"></canvas>
      <div class="cjk">Canvas 2D ctx OK</div>
    </div>
    <div class="box" data-kind="svg">
      <svg width="180" height="58"></svg>
      <div class="cjk">usvg 矢量梯度渲染</div>
    </div>
  </div>
  <div class="jsonbar">{"canvas2d":true,"shadowDom":true,"hasWebCrypto":false,"fib30":832040,"fibMs":93.7,"dom2kMs":32.9}</div>
</body>`,
    },
    cascade: {
      name: "特异性决斗 (Specificity Duel)",
      html: `<style>
:root { --accent: #34d399; --warn: #fb7185; }
body { background: #081018; color: #e2e8f0; padding: 18px; }
div.card h2 { color: #94a3b8; font-size: 16px; }
#hero .title { color: var(--accent); font-size: 20px; }
.row { display: flex; gap: 12px; margin-top: 12px; }
.card { flex: 1; background: #111c2b; border: 2px solid #2dd4bf; border-radius: 12px; padding: 14px; }
.card.alert { border-color: var(--warn); }
.pill { background: #2dd4bf; color: #051014; padding: 5px 10px; border-radius: 999px; font-size: 12px; }
</style>
<body>
  <div id="hero" class="card">
    <h2 class="title">ID选择器 (1,1,0) 击败 div.card h2 (0,1,2)</h2>
    <div class="row">
      <div class="card"><span class="pill">Flex Item A</span><p>Cascade Winner</p></div>
      <div class="card alert" style="border-color: #fbbf24"><span class="pill">Inline Override</span><p>style="" 胜过 .card.alert</p></div>
    </div>
  </div>
</body>`,
    },
    quirks: {
      name: "M5 Max 抓包 Bug 复现 (Emoji + 溢出)",
      html: `<style>
body { background: #0b1120; color: #f8fafc; padding: 18px; }
h1 { color: #fb7185; font-size: 19px; margin-bottom: 10px; }
.card { background: #162033; border: 2px solid #fb7185; border-radius: 10px; padding: 12px; margin-bottom: 10px; }
.code { color: #38bdf8; font-size: 12px; margin-top: 6px; }
</style>
<body>
  <h1>Lab 63: 📄⚡ 彩色 Emoji 在 0.0.16 光栅器会隐身 🐾🌈</h1>
  <div class="card">
    <div class="code">{"ua":"tinybrowser/0.0.16","hasWebCrypto":false,"longTokenNoSpaces":"https://tinybrowser.ericc.ch/api/v1/benchmark/compare?engine=blitz_stylo_taffy_quickjs"}</div>
  </div>
  <div class="card">
    <p>打开右侧【0.0.16 真实行为模拟】开关，立刻对比 Chromium 与本机 tinybrowser.png 实测差异！</p>
  </div>
</body>`,
    },
    weavon: {
      name: "Lab 62 Weavon 迷你复刻 (151.7 ms 实测)",
      html: `<style>
body { background: #050a0e; color: #f1f5f9; padding: 16px; }
.top { background: #0b141b; border: 2px solid #2dd4bf; border-radius: 10px; padding: 10px; margin-bottom: 12px; }
h2 { color: #2dd4bf; font-size: 16px; }
.kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 12px; }
.kpi { background: #101d27; border: 1px solid #334155; border-radius: 8px; padding: 10px; }
.val { color: #34d399; font-size: 16px; margin-top: 4px; }
.panel { background: #0b141b; border: 1px solid #2dd4bf; border-radius: 10px; padding: 12px; }
</style>
<body>
  <div class="top"><h2>Lab 62: 📄⚡ Weavon · 8.89 MiB Rust Pandoc</h2></div>
  <div class="kpis">
    <div class="kpi"><p>PANDOC API</p><div class="val">[1,23,1,2]</div></div>
    <div class="kpi"><p>BLOCKS</p><div class="val">7</div></div>
    <div class="kpi"><p>QUICKJS 编译</p><div class="val">1.10 ms</div></div>
  </div>
  <div class="panel"><p>实机验证：tinybrowser 0.0.16 于 151.7 ms 内完整跑通 Lab 62 engine.js 并出图 176,250 B！</p></div>
</body>`,
    },
  };

  function parseAttrs(attrStr) {
    const attrs = {};
    const re = /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let m;
    while ((m = re.exec(attrStr)) !== null) {
      const k = m[1].toLowerCase();
      const v = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : "";
      attrs[k] = v;
    }
    return attrs;
  }

  function parseHtml(htmlStr) {
    const src = String(htmlStr || "");
    const root = { id: 0, type: "document", tag: "#document", attrs: {}, children: [], text: "" };
    let nextId = 1;
    const stack = [root];
    const tokenLog = [];
    let pos = 0;

    while (pos < src.length) {
      const lt = src.indexOf("<", pos);
      if (lt === -1) {
        const txt = src.slice(pos).replace(/\s+/g, " ");
        if (txt.trim()) {
          stack[stack.length - 1].children.push({ id: nextId++, type: "text", tag: "#text", text: txt.trim(), children: [], attrs: {} });
        }
        break;
      }
      if (lt > pos) {
        const rawTxt = src.slice(pos, lt);
        const parentTag = stack[stack.length - 1].tag;
        const txt = parentTag === "style" || parentTag === "script" ? rawTxt : rawTxt.replace(/\s+/g, " ");
        if (txt.trim()) {
          stack[stack.length - 1].children.push({ id: nextId++, type: "text", tag: "#text", text: txt.trim(), children: [], attrs: {} });
        }
      }
      if (src.startsWith("<!--", lt)) {
        const endC = src.indexOf("-->", lt + 4);
        pos = endC === -1 ? src.length : endC + 3;
        continue;
      }
      if (src.startsWith("<!", lt)) {
        const endD = src.indexOf(">", lt + 2);
        pos = endD === -1 ? src.length : endD + 1;
        continue;
      }
      const gt = src.indexOf(">", lt + 1);
      if (gt === -1) break;
      const inner = src.slice(lt + 1, gt).trim();
      pos = gt + 1;
      if (!inner) continue;

      if (inner.startsWith("/")) {
        const closeTag = inner.slice(1).trim().toLowerCase();
        tokenLog.push({ kind: "EndTag", tag: closeTag });
        for (let i = stack.length - 1; i >= 1; i--) {
          if (stack[i].tag === closeTag) {
            stack.length = i;
            break;
          }
        }
      } else {
        const selfClose = inner.endsWith("/");
        const body = selfClose ? inner.slice(0, -1).trim() : inner;
        const spIdx = body.search(/\s/);
        const tag = (spIdx === -1 ? body : body.slice(0, spIdx)).toLowerCase();
        const attrStr = spIdx === -1 ? "" : body.slice(spIdx + 1);
        const attrs = parseAttrs(attrStr);

        // HTML5 implicit </p> before block element
        if (BLOCK_TAGS.has(tag) && stack[stack.length - 1].tag === "p") {
          stack.pop();
        }
        const node = { id: nextId++, type: "element", tag, attrs, children: [], text: "" };
        stack[stack.length - 1].children.push(node);
        tokenLog.push({ kind: "StartTag", tag, id: node.id });
        if (!selfClose && !VOID_TAGS.has(tag)) {
          stack.push(node);
          if (tag === "style" || tag === "script") {
            const closeRe = new RegExp(`</${tag}\\s*>`, "i");
            const m = closeRe.exec(src.slice(pos));
            if (m) {
              const rawContent = src.slice(pos, pos + m.index);
              if (rawContent.trim()) {
                node.children.push({ id: nextId++, type: "text", tag: "#text", text: rawContent.trim(), children: [], attrs: {} });
              }
              pos += m.index + m[0].length;
              stack.pop();
              tokenLog.push({ kind: "EndTag", tag });
            }
          }
        }
      }
    }
    return { root, tokenCount: tokenLog.length, nodeCount: nextId - 1, tokenLog };
  }

  function extractStyles(root) {
    const sheets = [];
    function walk(n) {
      if (n.type === "element" && n.tag === "style") {
        sheets.push(n.children.map((c) => c.text).join("\n"));
      }
      for (const ch of n.children || []) walk(ch);
    }
    walk(root);
    return sheets.join("\n");
  }

  function computeSpecificity(sel) {
    const clean = sel.replace(/:not\(([^)]*)\)/g, " $1 ").trim();
    const ids = (clean.match(/#[a-zA-Z_-][\w-]*/g) || []).length;
    const classes = (clean.match(/\.[a-zA-Z_-][\w-]*/g) || []).length + (clean.match(/\[[^\]]+\]/g) || []).length + (clean.match(/:[a-zA-Z-]+/g) || []).length;
    const stripped = clean.replace(/#[a-zA-Z_-][\w-]*/g, "").replace(/\.[a-zA-Z_-][\w-]*/g, "").replace(/\[[^\]]+\]/g, "").replace(/:[a-zA-Z-]+(?:\([^)]*\))?/g, "");
    const tags = (stripped.match(/\b[a-zA-Z][a-zA-Z0-9-]*\b/g) || []).filter((t) => t !== "root").length;
    return [ids, classes, tags];
  }

  function cmpSpec(a, b) {
    for (let i = 0; i < 3; i++) {
      if (a[i] !== b[i]) return a[i] - b[i];
    }
    return 0;
  }

  function parseDecls(block) {
    const decls = {};
    for (const part of block.split(";")) {
      const colon = part.indexOf(":");
      if (colon === -1) continue;
      const prop = part.slice(0, colon).trim().toLowerCase();
      const val = part.slice(colon + 1).trim();
      if (prop && val) decls[prop] = val;
    }
    return decls;
  }

  function parseCss(cssText) {
    const cleaned = String(cssText || "").replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = [];
    const customVars = {};
    const re = /([^{}]+)\{([^{}]*)\}/g;
    let m;
    let order = 0;
    while ((m = re.exec(cleaned)) !== null) {
      const selGroup = m[1].trim();
      const decls = parseDecls(m[2]);
      if (selGroup === ":root") {
        for (const [k, v] of Object.entries(decls)) {
          if (k.startsWith("--")) customVars[k] = v;
        }
      }
      for (const rawSel of selGroup.split(",")) {
        const sel = rawSel.trim();
        if (!sel || sel === ":root") continue;
        rules.push({
          selector: sel,
          specificity: computeSpecificity(sel),
          order: order++,
          decls,
        });
      }
    }
    return { rules, customVars };
  }

  function matchesSimple(node, part) {
    if (!node || node.type !== "element") return false;
    let rem = part.trim();
    if (!rem || rem === "*") return true;
    const idMatch = rem.match(/#([a-zA-Z_-][\w-]*)/);
    if (idMatch) {
      if ((node.attrs.id || "") !== idMatch[1]) return false;
      rem = rem.replace(idMatch[0], "");
    }
    const clsMatches = rem.match(/\.[a-zA-Z_-][\w-]*/g) || [];
    const nodeCls = new Set((node.attrs.class || "").split(/\s+/).filter(Boolean));
    for (const cm of clsMatches) {
      if (!nodeCls.has(cm.slice(1))) return false;
      rem = rem.replace(cm, "");
    }
    rem = rem.replace(/\[[^\]]+\]/g, "").trim();
    if (rem && rem !== node.tag) return false;
    return true;
  }

  function matchesSelector(ancestors, node, selector) {
    const tokens = selector.replace(/\s*>\s*/g, " > ").trim().split(/\s+/);
    let idx = tokens.length - 1;
    if (!matchesSimple(node, tokens[idx])) return false;
    idx--;
    let ancPos = ancestors.length - 1;
    while (idx >= 0) {
      if (tokens[idx] === ">") {
        idx--;
        if (ancPos < 0 || !matchesSimple(ancestors[ancPos], tokens[idx])) return false;
        ancPos--;
        idx--;
      } else {
        let found = false;
        while (ancPos >= 0) {
          if (matchesSimple(ancestors[ancPos], tokens[idx])) {
            found = true;
            ancPos--;
            break;
          }
          ancPos--;
        }
        if (!found) return false;
        idx--;
      }
    }
    return true;
  }

  function resolveVars(val, vars) {
    return String(val || "").replace(/var\(\s*(--[a-zA-Z0-9_-]+)(?:\s*,\s*([^)]+))?\s*\)/g, (_, name, fb) => {
      return vars[name] !== undefined ? vars[name] : fb !== undefined ? fb.trim() : "";
    });
  }

  function pxNum(v, fb = 0) {
    const m = String(v || "").match(/-?\d+(?:\.\d+)?/);
    return m ? parseFloat(m[0]) : fb;
  }

  function attachStyles(root, parsedCss) {
    const { rules, customVars } = parsedCss;
    const INHERITED = new Set(["color", "font-size", "font-family"]);

    function walk(node, ancestors, parentStyle) {
      const style = {};
      for (const k of INHERITED) {
        if (parentStyle[k]) style[k] = parentStyle[k];
      }
      if (node.type === "element") {
        if (BLOCK_TAGS.has(node.tag)) style.display = "block";
        if (node.tag === "span") style.display = "inline-block";
        if (node.tag === "style" || node.tag === "script" || node.tag === "head") style.display = "none";

        const matched = [];
        for (const r of rules) {
          if (matchesSelector(ancestors, node, r.selector)) matched.push(r);
        }
        matched.sort((a, b) => cmpSpec(a.specificity, b.specificity) || a.order - b.order);
        const trace = [];
        for (const r of matched) {
          for (const [k, rawV] of Object.entries(r.decls)) {
            const v = resolveVars(rawV, customVars);
            style[k] = v;
            trace.push({ prop: k, val: v, selector: r.selector, spec: r.specificity });
          }
        }
        if (node.attrs.style) {
          const inl = parseDecls(node.attrs.style);
          for (const [k, rawV] of Object.entries(inl)) {
            const v = resolveVars(rawV, customVars);
            style[k] = v;
            trace.push({ prop: k, val: v, selector: 'style=""', spec: [1, 0, 0, 0] });
          }
        }
        node._style = style;
        node._trace = trace;
      } else {
        node._style = { ...parentStyle };
        node._trace = [];
      }
      const nextAnc = node.type === "element" ? [...ancestors, node] : ancestors;
      for (const ch of node.children || []) walk(ch, nextAnc, node._style);
    }
    walk(root, [], { color: "#f1f5f9", "font-size": "14px" });
  }

  // Strip color emoji blocks to simulate Tinybrowser 0.0.16 CoreText rasterizer quirk
  const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;

  function processTextForMode(text, tinybrowserQuirks) {
    if (!tinybrowserQuirks) return { text, droppedEmojis: [] };
    const dropped = text.match(EMOJI_RE) || [];
    const cleaned = text.replace(EMOJI_RE, "").replace(/\s{2,}/g, " ").trim();
    return { text: cleaned, droppedEmojis: dropped };
  }

  function wrapLines(text, maxWidthPx, fontSize, tinybrowserQuirks) {
    const charW = fontSize * 0.58;
    const maxChars = Math.max(8, Math.floor(maxWidthPx / charW));
    const lines = [];
    let cur = "";
    const words = text.split(" ");
    let overflowed = false;

    for (const w of words) {
      // Simulate tinybrowser 0.0.16 not breaking unbroken punctuation/JSON tokens under overflow-wrap: normal
      if (!cur) {
        if (!tinybrowserQuirks && w.length > maxChars) {
          for (let i = 0; i < w.length; i += maxChars) lines.push(w.slice(i, i + maxChars));
        } else {
          if (w.length > maxChars) overflowed = true;
          cur = w;
        }
      } else if (cur.length + 1 + w.length <= maxChars) {
        cur += " " + w;
      } else {
        lines.push(cur);
        if (!tinybrowserQuirks && w.length > maxChars) {
          for (let i = 0; i < w.length; i += maxChars) lines.push(w.slice(i, i + maxChars));
          cur = "";
        } else {
          if (w.length > maxChars) overflowed = true;
          cur = w;
        }
      }
    }
    if (cur) lines.push(cur);
    return { lines: lines.length ? lines : [""], overflowed };
  }

  function layoutTree(root, viewportW = 720, options = {}) {
    const tinybrowserQuirks = !!options.tinybrowserQuirks;
    const boxes = [];
    const warnings = [];

    function measureAndLayout(node, x, y, availW) {
      if (node.type === "document") {
        let curY = y;
        for (const ch of node.children) {
          const h = measureAndLayout(ch, x, curY, availW);
          curY += h;
        }
        return curY - y;
      }

      const st = node._style || {};
      if (st.display === "none") return 0;

      if (node.type === "text") {
        const fs = pxNum(st["font-size"], 14);
        const processed = processTextForMode(node.text, tinybrowserQuirks);
        if (processed.droppedEmojis.length > 0) {
          warnings.push({
            kind: "emoji_dropped",
            nodeId: node.id,
            detail: `Tinybrowser 0.0.16 跳过彩色 Emoji 字形: ${processed.droppedEmojis.join(" ")}`,
          });
        }
        const wrapped = wrapLines(processed.text, availW, fs, tinybrowserQuirks);
        if (wrapped.overflowed) {
          warnings.push({
            kind: "line_overflow",
            nodeId: node.id,
            detail: `无空格长串未触发 overflow-wrap: anywhere，文本向右溢出 ${Math.round(availW)}px 容器`,
          });
        }
        const lineH = Math.round(fs * 1.45);
        const h = wrapped.lines.length * lineH;
        boxes.push({
          nodeId: node.id,
          tag: "#text",
          x,
          y,
          w: availW,
          h,
          lines: wrapped.lines,
          overflowed: wrapped.overflowed,
          style: st,
          trace: [],
        });
        return h;
      }

      const pad = pxNum(st.padding, 0);
      const mb = pxNum(st["margin-bottom"], 0);
      const mt = pxNum(st["margin-top"], 0);
      const bw = pxNum(st.border || st["border-width"], 0);
      const topY = y + mt;

      if (node.tag === "canvas" || node.tag === "svg") {
        const w = Math.min(availW, pxNum(node.attrs.width, 180));
        const h = pxNum(node.attrs.height, 58);
        boxes.push({
          nodeId: node.id,
          tag: node.tag,
          attrs: node.attrs,
          x,
          y: topY,
          w,
          h,
          style: st,
          trace: node._trace || [],
        });
        return mt + h + mb;
      }

      const innerX = x + pad + bw;
      const innerW = Math.max(24, availW - 2 * (pad + bw));
      const boxRecord = {
        nodeId: node.id,
        tag: node.tag,
        attrs: node.attrs,
        x,
        y: topY,
        w: availW,
        h: 0,
        style: st,
        trace: node._trace || [],
      };
      boxes.push(boxRecord);

      let contentH = 0;
      const disp = st.display || "block";

      if (disp === "grid" || disp === "flex") {
        const gap = pxNum(st.gap, 10);
        const gridColsMatch = String(st["grid-template-columns"] || "").match(/repeat\(\s*(\d+)/);
        const cols = disp === "grid" ? (gridColsMatch ? Math.max(1, Number(gridColsMatch[1])) : Math.max(1, node.children.length)) : Math.max(1, node.children.filter((c) => c.type === "element").length);
        const colW = (innerW - gap * (cols - 1)) / cols;
        const elemChildren = node.children.filter((c) => c.type === "element");
        let rowMaxH = 0;
        let rowY = topY + pad + bw;
        for (let i = 0; i < elemChildren.length; i++) {
          const colIdx = i % cols;
          if (i > 0 && colIdx === 0) {
            rowY += rowMaxH + gap;
            rowMaxH = 0;
          }
          const cx = innerX + colIdx * (colW + gap);
          const chH = measureAndLayout(elemChildren[i], cx, rowY, colW);
          if (chH > rowMaxH) rowMaxH = chH;
        }
        contentH = elemChildren.length ? rowY + rowMaxH - (topY + pad + bw) : 0;
      } else {
        let curY = topY + pad + bw;
        for (const ch of node.children) {
          const chH = measureAndLayout(ch, innerX, curY, innerW);
          curY += chH + (ch.type === "element" ? 4 : 0);
        }
        contentH = Math.max(0, curY - (topY + pad + bw) - (node.children.length ? 4 : 0));
      }

      boxRecord.h = Math.max(20, contentH + 2 * (pad + bw));
      return mt + boxRecord.h + mb;
    }

    const totalH = measureAndLayout(root, 0, 0, viewportW);
    return { boxes, warnings, width: viewportW, height: Math.max(260, totalH + 16) };
  }

  function buildPaintList(layout) {
    const cmds = [];
    for (const b of layout.boxes) {
      const st = b.style || {};
      const bg = st.background || st["background-color"] || "";
      const radius = pxNum(st["border-radius"], 0);
      if (bg) {
        if (bg.includes("linear-gradient")) {
          const cols = bg.match(/#[0-9a-fA-F]{3,8}/g) || ["#0ea5e9", "#ec4899"];
          cmds.push({ op: "DrawLinearGradient", nodeId: b.nodeId, x: b.x, y: b.y, w: b.w, h: b.h, radius, stops: cols });
        } else {
          cmds.push({ op: "FillRect", nodeId: b.nodeId, x: b.x, y: b.y, w: b.w, h: b.h, radius, color: bg });
        }
      }
      const borderStr = st.border || "";
      const bColMatch = st["border-color"] || (borderStr.match(/#[0-9a-fA-F]{3,8}/) || [])[0];
      if (bColMatch && (pxNum(borderStr, 0) > 0 || st["border-color"])) {
        cmds.push({ op: "StrokeRect", nodeId: b.nodeId, x: b.x, y: b.y, w: b.w, h: b.h, radius, color: bColMatch, width: pxNum(borderStr, 2) });
      }
      if (b.tag === "canvas") {
        cmds.push({ op: "DrawCanvas2D", nodeId: b.nodeId, x: b.x, y: b.y, w: b.w, h: b.h });
      } else if (b.tag === "svg") {
        cmds.push({ op: "DrawUsvgVector", nodeId: b.nodeId, x: b.x, y: b.y, w: b.w, h: b.h });
      } else if (b.tag === "#text" && b.lines) {
        cmds.push({
          op: "DrawTextRuns",
          nodeId: b.nodeId,
          x: b.x,
          y: b.y,
          w: b.w,
          h: b.h,
          lines: b.lines,
          color: st.color || "#f1f5f9",
          fontSize: pxNum(st["font-size"], 14),
          overflowed: b.overflowed,
        });
      }
    }
    return cmds;
  }

  function runBrowserPipeline(htmlSource, options = {}) {
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const dom = parseHtml(htmlSource);
    const cssText = extractStyles(dom.root);
    const parsedCss = parseCss(cssText);
    attachStyles(dom.root, parsedCss);
    const layout = layoutTree(dom.root, options.viewportW || 720, options);
    const paintList = buildPaintList(layout);
    const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
    return {
      dom,
      parsedCss,
      layout,
      paintList,
      elapsedMs: Number((t1 - t0).toFixed(2)),
    };
  }

  // ---------------------------------------------------------------------------
  // 3. Module 2: Dual-Protocol Multiplexer, Accessibility Tree & WIT Host Bridge
  // ---------------------------------------------------------------------------
  function buildAccessibilityTree(root) {
    function roleFor(node) {
      if (node.type === "document") return "RootWebArea";
      const map = { h1: "heading", h2: "heading", h3: "heading", p: "paragraph", button: "button", a: "link", img: "image", canvas: "canvas", svg: "graphics-document" };
      return map[node.tag] || "generic";
    }
    function textOf(node) {
      if (node.type === "text") return node.text;
      if (node.tag === "style" || node.tag === "script") return "";
      return (node.children || []).map(textOf).filter(Boolean).join(" ");
    }
    function visit(node) {
      if (node.type === "element" && (node.tag === "style" || node.tag === "script")) return null;
      if (node.type === "text") {
        return { role: "StaticText", name: node.text };
      }
      const children = [];
      for (const ch of node.children || []) {
        const sub = visit(ch);
        if (sub) children.push(sub);
      }
      const role = roleFor(node);
      if (node.tag === "body" && children.length === 1 && children[0].role !== "StaticText") {
        return { role: "generic", tag: "body", children };
      }
      return {
        role,
        tag: node.tag,
        name: ["heading", "button", "link"].includes(role) ? textOf(node) : undefined,
        children,
      };
    }
    return visit(root);
  }

  function simulateMuxRequest(action, params = {}, pipelineResult = null) {
    const port = params.port || 56126;
    const sid = params.sessionId || "81d51b01-fe0b-459e-8254-b1e5fdbbe84c";
    if (action === "webdriver_new_session") {
      return {
        protocol: "W3C WebDriver Classic",
        http: `POST http://127.0.0.1:${port}/session`,
        status: 200,
        latencyMs: 5.9,
        response: { value: { sessionId: sid, capabilities: { browserName: "tinybrowser", browserVersion: "0.0.16", platformName: "macos", setWindowRect: true } } },
      };
    }
    if (action === "webdriver_navigate") {
      const targetUrl = String(params.url || "");
      if (targetUrl.startsWith("file://")) {
        return {
          protocol: "W3C WebDriver Classic (Seatbelt Guard)",
          http: `POST http://127.0.0.1:${port}/session/${sid}/url`,
          status: 400,
          latencyMs: 0.8,
          response: { value: { error: "invalid argument", message: targetUrl, stacktrace: "" } },
        };
      }
      return {
        protocol: "W3C WebDriver Classic",
        http: `POST http://127.0.0.1:${port}/session/${sid}/url`,
        status: 200,
        latencyMs: 107.2,
        response: { value: null },
      };
    }
    if (action === "cdp_version") {
      return {
        protocol: "Chrome DevTools Protocol 1.3",
        http: `GET http://127.0.0.1:${port}/json/version`,
        status: 200,
        latencyMs: 0.6,
        response: { Browser: "tinybrowser/0.0.16", "Protocol-Version": "1.3", webSocketDebuggerUrl: `ws://127.0.0.1:${port}/devtools/browser` },
      };
    }
    if (action === "cdp_eval") {
      const expr = String(params.expr || "typeof crypto.subtle");
      const map = {
        "typeof crypto.subtle": { type: "string", value: "undefined" },
        "window.isSecureContext": { type: "boolean", value: true },
        "navigator.userAgent": { type: "string", value: "tinybrowser/0.0.16 (+https://tinybrowser.ericc.ch)" },
        "fib(30)": { type: "number", value: 832040, runtimeMs: 93.7 },
      };
      return {
        protocol: "CDP Runtime.evaluate (QuickJS-ng)",
        http: `WS ws://127.0.0.1:${port}/devtools/page/target-0`,
        status: 200,
        latencyMs: 2.4,
        response: { id: 1, result: { result: map[expr] || { type: "string", value: `eval(${expr}) -> ok` } } },
      };
    }
    if (action === "cdp_ax") {
      const axTree = pipelineResult ? buildAccessibilityTree(pipelineResult.dom.root) : { role: "RootWebArea", children: [] };
      return {
        protocol: "CDP Accessibility.getFullAXTree",
        http: `WS ws://127.0.0.1:${port}/devtools/page/target-0`,
        status: 200,
        latencyMs: 1.9,
        response: { id: 2, result: { nodes: axTree } },
      };
    }
    return {
      protocol: "Unknown",
      status: 404,
      latencyMs: 0.1,
      response: { error: "unknown action" },
    };
  }

  function simulateWitFetchHop(params = {}) {
    const pageUrl = String(params.pageUrl || "https://app.example.org/dashboard");
    const reqUrl = String(params.reqUrl || "https://api.example.org/v1/data");
    const method = String(params.method || "GET").toUpperCase();
    const cookieVal = String(params.cookie || "tb_sid=9f8a; theme=dark");

    let pageHost = "app.example.org";
    let reqHost = "api.example.org";
    try { pageHost = new URL(pageUrl).hostname; } catch (_) {}
    try { reqHost = new URL(reqUrl).hostname; } catch (_) {}

    const sameOrigin = pageHost === reqHost;
    const sameSite = pageHost.split(".").slice(-2).join(".") === reqHost.split(".").slice(-2).join(".");
    const secFetchSite = sameOrigin ? "same-origin" : sameSite ? "same-site" : "cross-site";

    return {
      witPackage: "tinybrowser:browser@0.9.0",
      recordType: "fetch-request",
      id: 42,
      owner: 1,
      method,
      url: reqUrl.split("#")[0],
      headers: [
        { name: "origin", value: pageUrl.split("/").slice(0, 3).join("/") },
        { name: "referer", value: pageUrl.split("#")[0] },
        { name: "sec-fetch-mode", value: sameOrigin ? "same-origin" : "cors" },
        { name: "sec-fetch-site", value: secFetchSite },
        ...(sameSite && cookieVal ? [{ name: "cookie", value: cookieVal }] : []),
      ],
      hostRule: "Host moves wire bytes ONLY for one hop; must NOT inject cookies, redirects, or CORS policy.",
    };
  }

  // ---------------------------------------------------------------------------
  // 4. Module 3: WPT 2.26M Subtests Anatomy Calculator
  // ---------------------------------------------------------------------------
  function computeWptView(mode = "all", filterText = "", sortBy = "subtests") {
    const q = String(filterText || "").trim().toLowerCase();
    let list = WPT_AREAS.slice();
    if (mode === "no_encoding") {
      list = list.filter((x) => x.area !== "encoding");
    } else if (mode === "no_encoding_wasm") {
      list = list.filter((x) => x.area !== "encoding" && x.area !== "wasm");
    }

    const totSub = list.reduce((s, x) => s + x.subtests, 0);
    const totPass = list.reduce((s, x) => s + x.subtestPass, 0);
    const totUnrep = list.reduce((s, x) => s + x.subtestUnreported, 0);
    const totFiles = list.reduce((s, x) => s + x.files, 0);
    const totPassFiles = list.reduce((s, x) => s + x.passFiles, 0);

    const visible = list
      .filter((x) => !q || x.area.toLowerCase().includes(q) || x.note.toLowerCase().includes(q))
      .map((x) => ({
        ...x,
        passPct: Number(((100 * x.subtestPass) / x.subtests).toFixed(1)),
        filePct: Number(((100 * x.passFiles) / x.files).toFixed(1)),
        sharePct: Number(((100 * x.subtests) / WPT_TOTALS.subtests).toFixed(1)),
      }));

    if (sortBy === "passPct") visible.sort((a, b) => b.passPct - a.passPct);
    else if (sortBy === "unreported") visible.sort((a, b) => b.subtestUnreported - a.subtestUnreported);
    else visible.sort((a, b) => b.subtests - a.subtests);

    const headlinePct = mode === "files"
      ? Number(((100 * totPassFiles) / totFiles).toFixed(2))
      : Number(((100 * totPass) / totSub).toFixed(2));

    return {
      mode,
      headlinePct,
      totSub,
      totPass,
      totUnrep,
      totFiles,
      totPassFiles,
      areas: visible,
    };
  }

  // ---------------------------------------------------------------------------
  // 5. Module 4: Agent Fleet Crossover & 11:00 Geek Street Radar
  // ---------------------------------------------------------------------------
  function simulateAgentFleet(workers = 16, heavyJsPct = 20) {
    const w = Math.max(1, Math.min(256, Number(workers) || 1));
    const heavy = Math.max(0, Math.min(100, Number(heavyJsPct) || 0)) / 100;

    // Measured per-instance baselines on Apple M5 Max
    const tbRamMiB = w * 83.2;
    const crRamMiB = w * 303.7;
    const ramSavedMiB = crRamMiB - tbRamMiB;

    // 100 pages workload per worker: light static/DOM page vs JS-heavy compute page
    const tbLightMs = 151.7;
    const crLightMs = 45.0;
    const tbColdMs = 43.3;
    const crColdMs = 304.7;

    // Heavy JS penalty uses measured 14x fib(30) QuickJS vs V8 ratio (93.7 vs 6.7)
    const tbPerPageMs = tbLightMs * (1 - heavy) + 93.7 * heavy * 12;
    const crPerPageMs = crLightMs * (1 - heavy) + 6.7 * heavy * 12;

    const tb1PageTotalMs = tbColdMs + tbPerPageMs;
    const cr1PageTotalMs = crColdMs + crPerPageMs;

    return {
      workers: w,
      heavyJsPct: Math.round(heavy * 100),
      tbRamMiB: Number(tbRamMiB.toFixed(1)),
      crRamMiB: Number(crRamMiB.toFixed(1)),
      ramSavedMiB: Number(ramSavedMiB.toFixed(1)),
      tb1PageTotalMs: Number(tb1PageTotalMs.toFixed(1)),
      cr1PageTotalMs: Number(cr1PageTotalMs.toFixed(1)),
      shortTaskWinner: tb1PageTotalMs < cr1PageTotalMs ? "tinybrowser (冷启动优势胜出)" : "Chromium (V8 JIT 计算胜出)",
    };
  }

  const RADAR_ITEMS = [
    {
      tag: "HN #1 · 自主科研",
      title: "My OpenAI Dot 没等提示自己刷新了 A(32,12,15) >= 633",
      detail: "作者仅让 Dot 盯数学更新，12-04 16:00 它自动抓到 Drake Stapleton 两日前的 630 词恒重码种子，在 JS 宿主里枚举 2^20 仿射张成（285,139 个重为 15 的词）并跑 3-out 4-in 交换把 Brouwer 纪录从 630 推到 633！本机 Python 核验其全部 6 删 9 增十六进制码字均为严格 wt=15、最小距离 d=12，且 633×632/2 = 200,028 对严丝合缝。",
      url: "https://echo.ls/dots-cwc/",
    },
    {
      tag: "HN #9 · 数学重磅",
      title: "OpenAI 放出四维光滑庞加莱猜想反例预印本 & CMI 公告",
      detail: "github.com/openai/math 发布《Exotic four-spheres detected by Khovanov homology》(12-04)，用 knot-bar sphere 与 rational skein lasagna module 宣称构造出同伦 S^4 但非微分同胚的怪异四维球面。同日 Clay 数学所也发《Millennium Prize Problems Update》回应 11-20 Levent Alpöge 1,700 万行 Lean 黎曼猜想形式化。",
      url: "https://github.com/openai/math/tree/main/preprints/Exotic-four-spheres-detected-by-Khovanov-homology-December-4-2026",
    },
    {
      tag: "Show HN · 链接器实测",
      title: "Bald v1.0.1：M5 Max 实测 150 C 文件 12.14 ms 击穿 Apple ld",
      detail: "Kevin Heavey 开源跨 Mach-O/ELF/PE/Wasm 增量链接器。我直接拉下 darwin-arm64 官包在 M5 Max 编 150 个 C 单元（1,500+ 函数）实测：Apple ld 耗时 26.70 ms，Bald 冷链仅 12.14 ms（2.20× 提速！），--incremental 首编 18.54 ms、改 1 个文件重链 14.94 ms，代价是预留松弛段让体积从 248.7 KB 涨到 640.1 KB。",
      url: "https://heavey.dev/2026/12/04/bald/",
    },
    {
      tag: "Lobsters · 指令考古",
      title: "Why x86 is unfathomably bloated：LLVM 仅用到 13.12% 指令",
      detail: "用 Intel XED 统计 1,974 条 xed_iclass_enum_t：C Hello World 仅用 0.91%，Busybox 5.83%，Tor 5.93%，Go 10.59%，连庞然大物 LLVM 也只用到 259 条（13.12%），解释了历史指令集解码功耗负担。",
      url: "https://oxetene.net/why-x86-is-unfathomably-bloated/",
    },
    {
      tag: "Lobsters · Nix 链接",
      title: "storeld：把动态链接从 O(symbols) 降维到 O(store paths)",
      detail: "Farid Zakaria 利用 Nix store 不可变特性，每个共享库只修补 1 个基址指针而非数万 GOT 符号槽：Clang 48,075 次符号重定位直降为 10 个路径（4,808× 缩减），彻底省下 CoW 缺页开销。",
      url: "https://fzakaria.com/2026/12/03/stop-linking-by-symbol",
    },
    {
      tag: "HN Newest · macOS",
      title: "TinyFind：1,000 行纯 Swift 20 ms 搜 65 万文件替代 Spotlight",
      detail: "零网络代码、55 MB 常驻内存，支持模糊拼写容错（resmue → Resume.pdf）和文件夹路径联合过滤，避开 mds_stores 抽风漏检与偷发搜索联想。",
      url: "https://github.com/cktang88/tinyfind",
    },
    {
      tag: "HN #16 · 3D 拍摄",
      title: "OpenVolCap (Chumps)：树莓派 5 + AprilTag 开源 4D 体积拍摄",
      detail: "RIT 毕业设计开源 8 路 PoE 树莓派同步相机与 3D 打印外壳，跳过 COLMAP 直接用 AprilTag 标定并一键导出 Postshot / Instant NGP 数据集。",
      url: "https://ritmps.github.io/chumps/",
    },
    {
      tag: "HN/Lobsters · 算力与 PQC",
      title: "DeepSeek-V4.1 Fast Mode 41.1 tok/s + GitHub SSH 迁 P-384/ML-KEM",
      detail: "Xolotl 用 40 GB 2-bit sidecar 在单张 4090+110GB 内存跑 DeepSeek-V4.1-Flash (552B) 达 41.1 tok/s；P256 风波后社区密集发文用 mlkem768x25519-sha256 + ECDSA P-384 替换 ed25519。",
      url: "https://indrasmirror.au/blog-xolotl-deepseek-v41-fast-mode-41-tps",
    },
  ];

  return {
    ENGINE_INFO,
    M5_BENCHMARKS,
    WPT_TOTALS,
    WPT_AREAS,
    PRESET_PAGES,
    RADAR_ITEMS,
    parseHtml,
    parseCss,
    computeSpecificity,
    runBrowserPipeline,
    buildAccessibilityTree,
    simulateMuxRequest,
    simulateWitFetchHop,
    computeWptView,
    simulateAgentFleet,
  };
});
