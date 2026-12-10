(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.WeavonLab = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Real M5 Max Measured Benchmarks & Upstream Reference Baseline (v0.2.0)
  // ---------------------------------------------------------------------------
  const BINARY_INFO = {
    version: "0.2.0",
    pandocApiVersion: [1, 23, 1, 2],
    pandocTarget: "Pandoc 3.13",
    arch: "aarch64-apple-darwin (Apple M5 Max)",
    binaryBytes: 9321696,
    binaryMiB: 8.89,
    sha256: "76cddc936ee2322db24deaa939bdbf3ec38a56aa266f95455fce0292e1be6b4c",
    dylibs: ["/usr/lib/libSystem.B.dylib"],
    inputFormats: 54,
    outputFormats: 83,
    workspaceCrates: 47,
    highlightSyntaxes: 195,
    parityPassed: 65891,
    parityTotal: 65937,
    parityPct: 99.93,
  };

  const BENCHMARKS = [
    {
      id: "md_html_1mb",
      label: "1 MiB Markdown -> HTML (+highlight)",
      m5MedianMs: 76.69,
      m5MinMs: 75.27,
      m5MaxMs: 81.35,
      m5MaxRssMiB: 37.38,
      m5PeakFootprintMiB: 32.48,
      upstreamWeavonMs: 62.61,
      upstreamPandocMs: 2300.0,
      note: "本机实测 1,048,576 B Markdown 全流程含 195 种语法高亮；上游同档 Pandoc 3.13 参考耗时 2,300 ms。",
    },
    {
      id: "md_html_nohl_1mb",
      label: "1 MiB Markdown -> HTML (--no-highlight)",
      m5MedianMs: 56.63,
      m5MinMs: 55.29,
      m5MaxMs: 57.13,
      m5MaxRssMiB: null,
      m5PeakFootprintMiB: null,
      upstreamWeavonMs: null,
      upstreamPandocMs: null,
      note: "关闭代码高亮后吞吐 18.5 MB/s。",
    },
    {
      id: "md_json_1mb",
      label: "1 MiB Markdown -> Pandoc JSON AST",
      m5MedianMs: 38.02,
      m5MinMs: 37.64,
      m5MaxMs: 41.58,
      m5MaxRssMiB: null,
      m5PeakFootprintMiB: null,
      upstreamWeavonMs: 28.51,
      upstreamPandocMs: 763.0,
      note: "输出完整 [1, 23, 1, 2] AST，吞吐约 27.6 MB/s。",
    },
    {
      id: "json_html_1mb",
      label: "1 MiB JSON AST -> HTML",
      m5MedianMs: 62.63,
      m5MinMs: 59.77,
      m5MaxMs: 67.04,
      m5MaxRssMiB: null,
      m5PeakFootprintMiB: null,
      upstreamWeavonMs: 13.95,
      upstreamPandocMs: 247.4,
      note: "本机测试文档含高频 Rust 代码块与表格高亮，反映真实渲染成本。",
    },
    {
      id: "json_latex_1mb",
      label: "1 MiB JSON AST -> LaTeX",
      m5MedianMs: 49.36,
      m5MinMs: 48.85,
      m5MaxMs: 51.45,
      m5MaxRssMiB: null,
      m5PeakFootprintMiB: null,
      upstreamWeavonMs: 14.41,
      upstreamPandocMs: 220.3,
      note: "无外部进程纯 Rust AST->LaTeX 序列化。",
    },
    {
      id: "html_json_1mb",
      label: "1 MiB HTML -> Pandoc JSON AST",
      m5MedianMs: 49.29,
      m5MinMs: 47.07,
      m5MaxMs: 49.92,
      m5MaxRssMiB: null,
      m5PeakFootprintMiB: null,
      upstreamWeavonMs: 19.53,
      upstreamPandocMs: 807.3,
      note: "weavon-tagsoup 无 Panic 流式标签分词器。",
    },
    {
      id: "json_json_1mb",
      label: "1 MiB JSON AST -> JSON AST",
      m5MedianMs: 27.20,
      m5MinMs: 23.86,
      m5MaxMs: 30.87,
      m5MaxRssMiB: null,
      m5PeakFootprintMiB: null,
      upstreamWeavonMs: 7.87,
      upstreamPandocMs: 129.9,
      note: "AST 解析与重序列化基线（含进程冷启动）。",
    },
    {
      id: "pdf_334p_200kb",
      label: "200 KiB Markdown -> 334 页 Tagged PDF 1.7 (零 TeX)",
      m5MedianMs: 108.86,
      m5MinMs: 102.49,
      m5MaxMs: 108.86,
      m5MaxRssMiB: 38.77,
      m5PeakFootprintMiB: 33.94,
      upstreamWeavonMs: null,
      upstreamPandocMs: null,
      note: "输出 3,510,054 B（334 页含 Arimo/Cousine 子集字体 + /StructTreeRoot），峰值内存仅 33.94 MiB！",
    },
    {
      id: "pdf_1mb_guard",
      label: "1 MiB Markdown -> PDF 页数安全护栏 (rc=43)",
      m5MedianMs: 280.45,
      m5MinMs: 280.45,
      m5MaxMs: 280.45,
      m5MaxRssMiB: null,
      m5PeakFootprintMiB: null,
      upstreamWeavonMs: null,
      upstreamPandocMs: null,
      note: "排完超 1,000 页后安全熔断退出 rc=43：Error producing PDF. The document needs more than 1000 pages.",
    },
  ];

  const REDTEAM_FINDINGS = [
    {
      id: "cjk_silent",
      severity: "WARN",
      title: "内置单二进制未含 CJK 字体包，默认返回 rc=0 但汉字变 `?`",
      evidence:
        "实测 8.89 MiB 单文件只嵌 Arimo + Cousine。转换中文文档 `--pdf-engine=embedded` 时退出码仍为 0，页面流写入 `<0001>` (`U+003F = ?`)；必须加 `--diagnostics=json` 才会报 `W_PDF_GLYPH_MISSING` 并提示 `weavon setup --fonts cjk`。",
    },
    {
      id: "html_xss",
      severity: "AUDIT",
      title: "HTML Writer 与 Pandoc 一样不做 XSS 清洗",
      evidence:
        "实测 `&lt;script&gt;alert(1)&lt;/script&gt;` 原样穿透进 `-t html` 输出，即便打开 `--sandbox` 也只限制文件与网络 IO，不清洗裸 HTML 标签。",
    },
    {
      id: "pdf_page_cap",
      severity: "GUARD",
      title: "内置 PDF 引擎设 1,000 页与嵌套深度安全熔断",
      evidence:
        "1 MiB 重复压力测试文档触发 `rc=43 (needs more than 1000 pages)` in 280.45 ms；5,000 层 `> ` 嵌套引用块则平稳收口 `rc=0` 不爆栈。",
    },
    {
      id: "clean_room",
      severity: "INFO",
      title: "AI 重度协作 + Pandoc 黑盒神谕，非严格洁净室",
      evidence:
        "仓库文档明言大量使用 AI 编码工具，以 Pandoc 3.13 黑盒测试神谕对齐 65,891 / 65,937 用例（99.93%），剥离所有 GPL 资产改用 MIT/Apache-2.0。",
    },
  ];

  const GEEK_STREET_1000 = [
    {
      tag: "Advent of CVE Day 05",
      badge: "200/200 ⭐⭐",
      title: "Heartbleed (CVE-2014-0160) · ssl/t1_lib.c 越界读通关",
      summary:
        "10 点整刚解锁即实机通关（10/48 ★ · 1000 pts · 5 连胜）：Part 1 锁定 `memcpy(bp, pl, payload)` 未校验 `s->s3->rrec.length`；Part 2 选定 OpenSSL 1.0.1g 补丁 `1 + 2 + payload + 16 > s->s3->rrec.length`。",
      url: "https://adventofcve.com/",
    },
    {
      tag: "HN #25 · Crypto",
      badge: "345 pts",
      title: "How I almost found the eMudhra d=4 Private Key (Hanno Böck)",
      summary:
        "WebPKI CA eMudhra 竟签出私钥 `d=4` 与单字节 P-384 证书！`badkeys` 作者只差一步写进黑名单，还顺手抓出 CompleteFTP 把 RSA `e=65537` 和 `d` 写反的奇案。",
      url: "https://blog.hboeck.de/archives/910-How-I-almost-found-the-eMudhra-d4-Private-Key.html",
    },
    {
      tag: "Lobste.rs Top · Rust",
      badge: "Byte-Order Bug",
      title: "1.1.1.1 is a palindrome · 藏了 7 个月的回文 IP 字节序 Bug",
      summary:
        "Pop!_OS 网络库 `nmrs` 用 `u32::from(Ipv4Addr)` 传给 NetworkManager D-Bus，小端序把 `10.2.0.1` 翻成 `1.0.2.10`——但单测写的 `8.8.8.8` 和 `1.1.1.1` 正反读一模一样，竟绿了 7 个月！",
      url: "https://cachebag.sh/journal/palindrome/",
    },
    {
      tag: "HN #9 · Theory CS",
      badge: "Complexity",
      title: "OpenAI 矩阵乘法 ω=9/4 论文小字顺手证出元素互异性超线性下界",
      summary:
        "论文主线研究算术电路矩阵乘法指数 `9/4`，独立学者 Or Zamir 与 Ryan Williams 在小字里发现它顺带给布尔电路 Element Distinctness 证出了 `n(log n)^a`——自 70 年代以来的首个非平凡超线性电路下界。",
      url: "https://www.newscientist.com/article/2602472-openai-solved-a-huge-problem-in-computer-science-and-didnt-even-notice/",
    },
    {
      tag: "HN #12 · Retro 6502",
      badge: "99 pts",
      title: "LEST: LLM 用 6502 汇编为未改装 Commodore 64 手搓 3D 第一人称游戏",
      summary:
        "用字符模式替代位图、上下垂直镜像减半计算量、上一帧提示二分角点射线、投射墙缝与硬件精灵遮挡戳，在 1 MHz 6510 CPU 上跑出流畅第一人称 3D。",
      url: "https://github.com/needlestack/lest-c64",
    },
    {
      tag: "Show HN #3 · Physics",
      badge: "Polariscope",
      title: "Force Chains · 聚碳酸酯圆盘光弹双折射应力链模拟器",
      summary:
        "圆偏振光 (λ/4) 滤除暗十字伪影，拖出未受力的暗盘破坏拱桥力学平衡，实时观察颗粒介质中的力链传播。",
      url: "https://forcechains.jkool.dev/",
    },
  ];

  // ---------------------------------------------------------------------------
  // 2. Sample Documents for Interactive Playgrounds
  // ---------------------------------------------------------------------------
  const SAMPLE_DOC_V1 = `---
title: "Weavon 0.2.0 Verification"
author: "Rainbow Cat"
date: "2026-12-05"
---

# Embedded PDF 1.7 Without TeX

Let us verify inline math $E = mc^2$ and block Gaussian integral:

$$\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}$$

## Sample Table & Code

| Engine | Runtime | Size (MB) | Parity |
| --- | --- | ---: | ---: |
| Pandoc 3.13 | Haskell GHC | ~130 | 100.0% |
| Weavon 0.2.0 | Safe Rust | 8.89 | 99.93% |

\`\`\`rust
fn heartbeat_ok(payload: usize, rec_len: usize) -> bool {
    1 + 2 + payload + 16 <= rec_len
}
\`\`\`

> Contact admin@example.com with token ghp\u005fDEMO_REDACTED_PLACEHOLDER_00000000 or IP 10.2.0.1.`;

  const SAMPLE_DOC_V2 = `---
title: "Weavon 0.2.0 Verification"
author: "Rainbow Cat"
date: "2026-12-05"
---

# Embedded PDF 1.7 Without TeX

Let us verify inline math $E = mc^2$ and block Gaussian integral:

$$\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}$$

## Sample Table & Updated Code

| Engine | Runtime | Size (MiB) | Parity |
| --- | --- | ---: | ---: |
| Pandoc 3.13 | Haskell GHC | ~130 | 100.0% |
| Weavon 0.2.0 | Safe Rust | 8.89 | 99.93% |

\`\`\`rust
fn heartbeat_ok(payload: usize, rec_len: usize) -> bool {
    1 + 2 + payload + 16 <= rec_len
}
\`\`\`

> Deployed on M5 Max (38.77 MiB RSS, 108.86 ms for 334 pages).`;

  const SAMPLE_CJK_DOC = `---
title: "CJK & LaTeX Diagnostic Probe"
author: "Rainbow Cat"
---

# 彩虹猫中文与公式测试

你好世界，这是一段测试文本。

$$x + \\alpha = 1$$`;

  // ---------------------------------------------------------------------------
  // 3. Markdown -> Pandoc 3.13 JSON AST Compiler ([1, 23, 1, 2])
  // ---------------------------------------------------------------------------
  function slugify(str) {
    return str
      .toLowerCase()
      .replace(/[^a-z0-9\s_-]/g, "")
      .trim()
      .replace(/\s+/g, "-") || "section";
  }

  function parseInlines(text) {
    const out = [];
    let i = 0;

    function pushStr(s) {
      if (!s) return;
      const parts = s.split(/( +)/);
      for (const p of parts) {
        if (!p) continue;
        if (/^ +$/.test(p)) {
          out.push({ t: "Space" });
        } else {
          out.push({ t: "Str", c: p });
        }
      }
    }

    while (i < text.length) {
      // Display math $$...$$ inline inside paragraph
      if (text.startsWith("$$", i)) {
        const end = text.indexOf("$$", i + 2);
        if (end !== -1) {
          out.push({ t: "Math", c: [{ t: "DisplayMath" }, text.slice(i + 2, end)] });
          i = end + 2;
          continue;
        }
      }
      // Inline math $...$
      if (text[i] === "$" && text[i + 1] !== "$") {
        const end = text.indexOf("$", i + 1);
        if (end !== -1 && end > i + 1 && !text.slice(i + 1, end).includes("\n")) {
          out.push({ t: "Math", c: [{ t: "InlineMath" }, text.slice(i + 1, end)] });
          i = end + 1;
          continue;
        }
      }
      // Inline code `...`
      if (text[i] === "`") {
        const end = text.indexOf("`", i + 1);
        if (end !== -1) {
          out.push({ t: "Code", c: [["", [], []], text.slice(i + 1, end)] });
          i = end + 1;
          continue;
        }
      }
      // Link [label](url)
      if (text[i] === "[") {
        const closeB = text.indexOf("]", i + 1);
        if (closeB !== -1 && text[closeB + 1] === "(") {
          const closeP = text.indexOf(")", closeB + 2);
          if (closeP !== -1) {
            const label = text.slice(i + 1, closeB);
            const url = text.slice(closeB + 2, closeP);
            out.push({ t: "Link", c: [["", [], []], parseInlines(label), [url, ""]] });
            i = closeP + 1;
            continue;
          }
        }
      }
      // Strong **...**
      if (text.startsWith("**", i)) {
        const end = text.indexOf("**", i + 2);
        if (end !== -1) {
          out.push({ t: "Strong", c: parseInlines(text.slice(i + 2, end)) });
          i = end + 2;
          continue;
        }
      }
      // Strikeout ~~...~~
      if (text.startsWith("~~", i)) {
        const end = text.indexOf("~~", i + 2);
        if (end !== -1) {
          out.push({ t: "Strikeout", c: parseInlines(text.slice(i + 2, end)) });
          i = end + 2;
          continue;
        }
      }
      // Emph *...*
      if (text[i] === "*" && text[i + 1] !== "*") {
        const end = text.indexOf("*", i + 1);
        if (end !== -1 && end > i + 1) {
          out.push({ t: "Emph", c: parseInlines(text.slice(i + 1, end)) });
          i = end + 1;
          continue;
        }
      }
      // Subscript ~...~
      if (text[i] === "~" && text[i + 1] !== "~") {
        const end = text.indexOf("~", i + 1);
        if (end !== -1 && end > i + 1 && !text.slice(i + 1, end).includes(" ")) {
          out.push({ t: "Subscript", c: parseInlines(text.slice(i + 1, end)) });
          i = end + 1;
          continue;
        }
      }
      // Superscript ^...^
      if (text[i] === "^") {
        const end = text.indexOf("^", i + 1);
        if (end !== -1 && end > i + 1 && !text.slice(i + 1, end).includes(" ")) {
          out.push({ t: "Superscript", c: parseInlines(text.slice(i + 1, end)) });
          i = end + 1;
          continue;
        }
      }

      // Accumulate plain char
      let next = i + 1;
      while (
        next < text.length &&
        !"$`[*~^".includes(text[next])
      ) {
        next++;
      }
      pushStr(text.slice(i, next));
      i = next;
    }

    return out;
  }

  function inlinesToPlain(inlines) {
    return (inlines || [])
      .map((n) => {
        if (!n) return "";
        if (n.t === "Str") return n.c;
        if (n.t === "Space" || n.t === "SoftBreak") return " ";
        if (n.t === "LineBreak") return "\n";
        if (n.t === "Code") return n.c[1];
        if (n.t === "Math") return n.c[1];
        if (n.t === "Link") return inlinesToPlain(n.c[1]);
        if (Array.isArray(n.c)) return inlinesToPlain(n.c);
        return "";
      })
      .join("");
  }

  function parseMarkdownToAst(src) {
    const lines = String(src || "").replace(/\r\n/g, "\n").split("\n");
    let idx = 0;
    const meta = {};

    // Parse YAML frontmatter
    if (lines[0] === "---") {
      let endIdx = -1;
      for (let j = 1; j < lines.length; j++) {
        if (lines[j] === "---") {
          endIdx = j;
          break;
        }
      }
      if (endIdx !== -1) {
        for (let j = 1; j < endIdx; j++) {
          const m = lines[j].match(/^([A-Za-z0-9_-]+)\s*:\s*(.+)$/);
          if (m) {
            const val = m[2].trim().replace(/^["']|["']$/g, "");
            meta[m[1]] = { t: "MetaInlines", c: parseInlines(val) };
          }
        }
        idx = endIdx + 1;
      }
    }

    const blocks = [];
    while (idx < lines.length) {
      const line = lines[idx];
      if (!line.trim()) {
        idx++;
        continue;
      }

      // Fenced code block ```lang
      const fenceMatch = line.match(/^```([A-Za-z0-9_-]*)\s*$/);
      if (fenceMatch) {
        const lang = fenceMatch[1] || "";
        const codeLines = [];
        idx++;
        while (idx < lines.length && !lines[idx].startsWith("```")) {
          codeLines.push(lines[idx]);
          idx++;
        }
        idx++; // consume closing ```
        blocks.push({
          t: "CodeBlock",
          c: [["", lang ? [lang] : [], []], codeLines.join("\n")],
        });
        continue;
      }

      // Heading # ...
      const hMatch = line.match(/^(#{1,6})\s+(.+)$/);
      if (hMatch) {
        const level = hMatch[1].length;
        const inlines = parseInlines(hMatch[2].trim());
        const id = slugify(inlinesToPlain(inlines));
        blocks.push({ t: "Header", c: [level, [id, [], []], inlines] });
        idx++;
        continue;
      }

      // Standalone display math $$...$$
      if (line.trim().startsWith("$$") && line.trim().endsWith("$$") && line.trim().length > 4) {
        const expr = line.trim().slice(2, -2).trim();
        blocks.push({
          t: "Para",
          c: [{ t: "Math", c: [{ t: "DisplayMath" }, expr] }],
        });
        idx++;
        continue;
      }

      // GFM pipe table
      if (
        line.trim().startsWith("|") &&
        idx + 1 < lines.length &&
        /^\s*\|[\s:|-]+\|\s*$/.test(lines[idx + 1])
      ) {
        const parseRow = (r) =>
          r
            .trim()
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map((cell) => cell.trim());
        const headers = parseRow(line);
        const alignRaw = parseRow(lines[idx + 1]);
        const aligns = alignRaw.map((a) => {
          if (a.startsWith(":") && a.endsWith(":")) return { t: "AlignCenter" };
          if (a.endsWith(":")) return { t: "AlignRight" };
          if (a.startsWith(":")) return { t: "AlignLeft" };
          return { t: "AlignDefault" };
        });
        idx += 2;
        const bodyRows = [];
        while (idx < lines.length && lines[idx].trim().startsWith("|")) {
          bodyRows.push(parseRow(lines[idx]));
          idx++;
        }
        const mkCell = (txt) => [
          ["", [], []],
          { t: "AlignDefault" },
          1,
          1,
          [{ t: "Plain", c: parseInlines(txt) }],
        ];
        blocks.push({
          t: "Table",
          c: [
            ["", [], []],
            [null, []],
            aligns.map((al) => [al, { t: "ColWidthDefault" }]),
            [["", [], []], [[["", [], []], headers.map(mkCell)]]],
            [[["", [], []], 0, [], bodyRows.map((row) => [["", [], []], row.map(mkCell)])]],
            [["", [], []], []],
          ],
        });
        continue;
      }

      // BlockQuote > ...
      if (line.startsWith(">")) {
        const qLines = [];
        while (idx < lines.length && lines[idx].startsWith(">")) {
          qLines.push(lines[idx].replace(/^>\s?/, ""));
          idx++;
        }
        const inner = parseMarkdownToAst(qLines.join("\n"));
        blocks.push({ t: "BlockQuote", c: inner.blocks });
        continue;
      }

      // Unordered list - ...
      if (/^[-*]\s+/.test(line)) {
        const items = [];
        while (idx < lines.length && /^[-*]\s+/.test(lines[idx])) {
          items.push([{ t: "Plain", c: parseInlines(lines[idx].replace(/^[-*]\s+/, "")) }]);
          idx++;
        }
        blocks.push({ t: "BulletList", c: items });
        continue;
      }

      // Paragraph
      const pLines = [];
      while (
        idx < lines.length &&
        lines[idx].trim() &&
        !/^(#{1,6}\s|```|>|[-*]\s|\|)/.test(lines[idx]) &&
        !(lines[idx].trim().startsWith("$$") && lines[idx].trim().endsWith("$$"))
      ) {
        pLines.push(lines[idx].trim());
        idx++;
      }
      blocks.push({ t: "Para", c: parseInlines(pLines.join(" ")) });
    }

    return {
      "pandoc-api-version": [1, 23, 1, 2],
      meta,
      blocks,
    };
  }

  // ---------------------------------------------------------------------------
  // 4. Deterministic Redactor & AST Filter Sandbox
  // ---------------------------------------------------------------------------
  const REDACT_RULES = [
    { name: "GitHub Token", re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g },
    { name: "AWS Key", re: /\bAKIA[0-9A-Z]{16}\b/g },
    { name: "JWT", re: /\beyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\b/g },
    { name: "Email", re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
    { name: "SSN", re: /\b\d{3}-\d{2}-\d{4}\b/g },
    { name: "IPv4", re: /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g },
    { name: "Phone", re: /\+\d{1,3}[-.\s]\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g },
  ];

  function redactText(text) {
    let out = String(text || "");
    const counts = {};
    let total = 0;
    for (const rule of REDACT_RULES) {
      let hits = 0;
      out = out.replace(rule.re, () => {
        hits++;
        total++;
        return "[REDACTED]";
      });
      if (hits > 0) counts[rule.name] = hits;
    }
    return { text: out, counts, total };
  }

  function cloneAst(ast) {
    return JSON.parse(JSON.stringify(ast));
  }

  function mapInlines(inlines, fn) {
    const res = [];
    for (const node of inlines) {
      const mapped = fn(node);
      if (Array.isArray(mapped)) {
        res.push(...mapped);
      } else if (mapped) {
        if (mapped.t === "Strong" || mapped.t === "Emph" || mapped.t === "Strikeout" || mapped.t === "Subscript" || mapped.t === "Superscript") {
          mapped.c = mapInlines(mapped.c, fn);
        } else if (mapped.t === "Link") {
          mapped.c[1] = mapInlines(mapped.c[1], fn);
        }
        res.push(mapped);
      }
    }
    return res;
  }

  function applyAstFilter(ast, filterId) {
    const out = cloneAst(ast);
    let touched = 0;
    if (!filterId || filterId === "none") return { ast: out, touched: 0 };

    function walkBlocks(blks) {
      const next = [];
      for (const b of blks) {
        if (filterId === "drop_quotes" && b.t === "BlockQuote") {
          touched++;
          continue;
        }
        if (filterId === "shift_headings" && b.t === "Header") {
          b.c[0] = Math.min(6, b.c[0] + 1);
          touched++;
        }
        if (b.t === "Header") {
          b.c[2] = mapInlines(b.c[2], inlineFn);
        } else if (b.t === "Para" || b.t === "Plain") {
          b.c = mapInlines(b.c, inlineFn);
        } else if (b.t === "BlockQuote") {
          b.c = walkBlocks(b.c);
        } else if (b.t === "BulletList") {
          b.c = b.c.map((item) => walkBlocks(item));
        } else if (b.t === "Table") {
          const hRows = b.c[3][1];
          for (const hr of hRows) {
            for (const cell of hr[1]) cell[4] = walkBlocks(cell[4]);
          }
          const bRows = b.c[4][0][3];
          for (const br of bRows) {
            for (const cell of br[1]) cell[4] = walkBlocks(cell[4]);
          }
        }
        next.push(b);
      }
      return next;
    }

    function inlineFn(n) {
      if (filterId === "upper_weavon" && n.t === "Str" && n.c === "Weavon") {
        touched++;
        return { t: "Strong", c: [{ t: "Str", c: "WEAVON-RUST" }] };
      }
      if (filterId === "redact_pii" && (n.t === "Str" || n.t === "Code")) {
        const s = n.t === "Str" ? n.c : n.c[1];
        const r = redactText(s);
        if (r.total > 0) {
          touched += r.total;
          if (n.t === "Str") return { t: "Str", c: r.text };
          return { t: "Code", c: [n.c[0], r.text] };
        }
      }
      return n;
    }

    out.blocks = walkBlocks(out.blocks);
    return { ast: out, touched };
  }

  // ---------------------------------------------------------------------------
  // 5. Multi-Format AST Writers (HTML5, LaTeX, Typst, GFM)
  // ---------------------------------------------------------------------------
  function escHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function renderInlines(inlines, fmt) {
    return (inlines || [])
      .map((n) => {
        switch (n.t) {
          case "Str":
            return fmt === "html" ? escHtml(n.c) : n.c;
          case "Space":
          case "SoftBreak":
            return " ";
          case "LineBreak":
            return fmt === "html" ? "<br />\n" : "\n";
          case "Strong": {
            const inner = renderInlines(n.c, fmt);
            if (fmt === "html") return `<strong>${inner}</strong>`;
            if (fmt === "latex") return `\\textbf{${inner}}`;
            if (fmt === "typst") return `*${inner}*`;
            return `**${inner}**`;
          }
          case "Emph": {
            const inner = renderInlines(n.c, fmt);
            if (fmt === "html") return `<em>${inner}</em>`;
            if (fmt === "latex") return `\\emph{${inner}}`;
            if (fmt === "typst") return `_${inner}_`;
            return `*${inner}*`;
          }
          case "Strikeout": {
            const inner = renderInlines(n.c, fmt);
            if (fmt === "html") return `<del>${inner}</del>`;
            if (fmt === "latex") return `\\st{${inner}}`;
            if (fmt === "typst") return `#strike[${inner}]`;
            return `~~${inner}~~`;
          }
          case "Subscript": {
            const inner = renderInlines(n.c, fmt);
            if (fmt === "html") return `<sub>${inner}</sub>`;
            if (fmt === "latex") return `\\textsubscript{${inner}}`;
            if (fmt === "typst") return `#sub[${inner}]`;
            return `~${inner}~`;
          }
          case "Superscript": {
            const inner = renderInlines(n.c, fmt);
            if (fmt === "html") return `<sup>${inner}</sup>`;
            if (fmt === "latex") return `\\textsuperscript{${inner}}`;
            if (fmt === "typst") return `#super[${inner}]`;
            return `^${inner}^`;
          }
          case "Code": {
            const txt = n.c[1];
            if (fmt === "html") return `<code>${escHtml(txt)}</code>`;
            if (fmt === "latex") return `\\texttt{${txt}}`;
            return "`" + txt + "`";
          }
          case "Math": {
            const isDisp = n.c[0].t === "DisplayMath";
            const tex = n.c[1];
            if (fmt === "html") {
              return isDisp
                ? `<span class="math display">\\[${escHtml(tex)}\\]</span>`
                : `<span class="math inline">\\(${escHtml(tex)}\\)</span>`;
            }
            if (fmt === "typst") {
              return isDisp ? `$ ${tex} $` : `$${tex}$`;
            }
            return isDisp ? `$$${tex}$$` : `$${tex}$`;
          }
          case "Link": {
            const label = renderInlines(n.c[1], fmt);
            const url = n.c[2][0];
            if (fmt === "html") return `<a href="${escHtml(url)}">${label}</a>`;
            if (fmt === "latex") return `\\href{${url}}{${label}}`;
            if (fmt === "typst") return `#link("${url}")[${label}]`;
            return `[${label}](${url})`;
          }
          default:
            return "";
        }
      })
      .join("");
  }

  function renderAst(ast, fmt) {
    if (fmt === "json") return JSON.stringify(ast, null, 2);

    function renderBlocks(blks) {
      return (blks || [])
        .map((b) => {
          switch (b.t) {
            case "Header": {
              const lvl = b.c[0];
              const id = b.c[1][0];
              const txt = renderInlines(b.c[2], fmt);
              if (fmt === "html") return `<h${lvl} id="${escHtml(id)}">${txt}</h${lvl}>`;
              if (fmt === "latex") {
                const cmd = ["section", "subsection", "subsubsection", "paragraph", "subparagraph", "subparagraph"][lvl - 1] || "section";
                return `\\${cmd}{${txt}}\\label{${id}}`;
              }
              if (fmt === "typst") return `${"=".repeat(lvl)} ${txt} <${id}>`;
              return `${"#".repeat(lvl)} ${txt}`;
            }
            case "Plain":
              return renderInlines(b.c, fmt);
            case "Para": {
              const txt = renderInlines(b.c, fmt);
              return fmt === "html" ? `<p>${txt}</p>` : txt;
            }
            case "CodeBlock": {
              const lang = (b.c[0][1] && b.c[0][1][0]) || "";
              const code = b.c[1];
              if (fmt === "html") return `<pre><code class="language-${escHtml(lang)}">${escHtml(code)}</code></pre>`;
              if (fmt === "latex") return `\\begin{verbatim}\n${code}\n\\end{verbatim}`;
              return "```" + lang + "\n" + code + "\n```";
            }
            case "BlockQuote": {
              const inner = renderBlocks(b.c);
              if (fmt === "html") return `<blockquote>\n${inner}\n</blockquote>`;
              if (fmt === "latex") return `\\begin{quote}\n${inner}\n\\end{quote}`;
              if (fmt === "typst") return `#quote(block: true)[\n${inner}\n]`;
              return inner.split("\n").map((l) => `> ${l}`).join("\n");
            }
            case "BulletList": {
              const items = b.c;
              if (fmt === "html") {
                return "<ul>\n" + items.map((it) => `  <li>${renderBlocks(it)}</li>`).join("\n") + "\n</ul>";
              }
              if (fmt === "latex") {
                return "\\begin{itemize}\n" + items.map((it) => `  \\item ${renderBlocks(it)}`).join("\n") + "\n\\end{itemize}";
              }
              return items.map((it) => `- ${renderBlocks(it)}`).join("\n");
            }
            case "Table": {
              const aligns = b.c[2].map((col) => col[0].t);
              const headerCells = b.c[3][1][0][1].map((cell) => renderBlocks(cell[4]));
              const bodyRows = b.c[4][0][3].map((r) => r[1].map((cell) => renderBlocks(cell[4])));
              if (fmt === "html") {
                const th = "<tr>" + headerCells.map((c) => `<th>${c}</th>`).join("") + "</tr>";
                const trs = bodyRows.map((r) => "<tr>" + r.map((c) => `<td>${c}</td>`).join("") + "</tr>").join("\n");
                return `<table>\n<thead>${th}</thead>\n<tbody>\n${trs}\n</tbody>\n</table>`;
              }
              if (fmt === "latex") {
                const spec = aligns.map((a) => (a === "AlignRight" ? "r" : a === "AlignCenter" ? "c" : "l")).join("");
                const rows = [headerCells.join(" & ") + " \\\\ \\midrule"]
                  .concat(bodyRows.map((r) => r.join(" & ") + " \\\\"))
                  .join("\n");
                return `\\begin{tabular}{${spec}}\n\\toprule\n${rows}\n\\bottomrule\n\\end{tabular}`;
              }
              if (fmt === "typst") {
                const cols = aligns.length;
                const flat = headerCells.concat(...bodyRows).map((c) => `[${c}]`).join(", ");
                return `#table(\n  columns: ${cols},\n  ${flat}\n)`;
              }
              const sep = "| " + aligns.map((a) => (a === "AlignRight" ? "---:" : a === "AlignCenter" ? ":---:" : "---")).join(" | ") + " |";
              const hdr = "| " + headerCells.join(" | ") + " |";
              const bdy = bodyRows.map((r) => "| " + r.join(" | ") + " |").join("\n");
              return [hdr, sep, bdy].join("\n");
            }
            default:
              return "";
          }
        })
        .join("\n\n");
    }

    return renderBlocks(ast.blocks);
  }

  // ---------------------------------------------------------------------------
  // 6. Pure-JS Tagged Binary %PDF-1.7 Builder (--pdf-engine=embedded)
  // ---------------------------------------------------------------------------
  function pdfEscape(str) {
    return String(str).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  }

  function sanitizePdfGlyphs(str, allowCjkPack) {
    const missing = new Set();
    let mapped = "";
    for (const ch of String(str)) {
      const cp = ch.codePointAt(0);
      if (cp >= 0x20 && cp <= 0x7e) {
        mapped += ch;
      } else if (ch === "\n" || ch === "\t") {
        mapped += " ";
      } else if (ch === "—") {
        mapped += "--";
      } else if (ch === "–") {
        mapped += "-";
      } else {
        missing.add("U+" + cp.toString(16).toUpperCase().padStart(4, "0"));
        mapped += allowCjkPack ? `[${ch}]` : "?";
      }
    }
    return { text: mapped, missing: Array.from(missing) };
  }

  function buildEmbeddedPdf(ast, opts) {
    const options = Object.assign({ ua1: true, allowCjkPack: false }, opts || {});
    const missingGlyphs = new Set();
    const ops = [];
    const structNodes = [];
    let y = 740;
    const left = 64;
    let mcid = 0;

    function addTextLine(tag, text, size, fontKey, rgb, indent, shear) {
      if (y < 70) return;
      const san = sanitizePdfGlyphs(text, options.allowCjkPack);
      for (const g of san.missing) missingGlyphs.add(g);
      const id = mcid++;
      structNodes.push({ id, tag, preview: san.text });
      ops.push(`/${tag} <</MCID ${id}>> BDC`);
      if (shear) {
        ops.push(`BT ${rgb} rg 1 0 0.21 1 ${(left + (indent || 0)).toFixed(2)} ${y.toFixed(2)} Tm /${fontKey} ${size} Tf (${pdfEscape(san.text)}) Tj ET`);
      } else {
        ops.push(`BT ${rgb} rg ${(left + (indent || 0)).toFixed(2)} ${y.toFixed(2)} Td /${fontKey} ${size} Tf (${pdfEscape(san.text)}) Tj ET`);
      }
      ops.push("EMC");
      y -= size * 1.48;
    }

    function wrapLines(s, maxChars) {
      const words = String(s).split(/\s+/).filter(Boolean);
      const lines = [];
      let cur = "";
      for (const w of words) {
        if ((cur + " " + w).trim().length > maxChars) {
          if (cur) lines.push(cur);
          cur = w;
        } else {
          cur = cur ? cur + " " + w : w;
        }
      }
      if (cur) lines.push(cur);
      return lines.length ? lines : [""];
    }

    for (const b of ast.blocks) {
      if (b.t === "Header") {
        const lvl = b.c[0];
        const sz = lvl === 1 ? 18 : lvl === 2 ? 14 : 12;
        const tag = "H" + Math.min(3, lvl);
        for (const line of wrapLines(inlinesToPlain(b.c[2]), 54)) {
          addTextLine(tag, line, sz, "F2", "0.06 0.08 0.12", 0, false);
        }
        y -= 4;
      } else if (b.t === "Para" || b.t === "Plain") {
        const hasMath = b.c.some((n) => n.t === "Math");
        const isOnlyDisplayMath = b.c.length === 1 && b.c[0].t === "Math" && b.c[0].c[0].t === "DisplayMath";
        if (isOnlyDisplayMath) {
          addTextLine("Formula", b.c[0].c[1], 11, "F1", "0.18 0.12 0.38", 72, true);
        } else {
          const plain = inlinesToPlain(b.c);
          for (const line of wrapLines(plain, 74)) {
            addTextLine(hasMath ? "Formula" : "P", line, 10.5, "F1", "0.10 0.10 0.14", 0, false);
          }
        }
        y -= 3;
      } else if (b.t === "CodeBlock") {
        const lines = b.c[1].split("\n");
        for (const cl of lines.slice(0, 8)) {
          addTextLine("Code", cl.slice(0, 76), 9.5, "F3", "0.12 0.25 0.35", 12, false);
        }
        y -= 4;
      } else if (b.t === "BlockQuote") {
        for (const inner of b.c) {
          const plain = inlinesToPlain(inner.c || []);
          for (const line of wrapLines(plain, 68)) {
            addTextLine("BlockQuote", "| " + line, 10, "F1", "0.35 0.35 0.42", 14, false);
          }
        }
        y -= 3;
      } else if (b.t === "BulletList") {
        for (const item of b.c) {
          const plain = item.map((x) => inlinesToPlain(x.c || [])).join(" ");
          addTextLine("LI", "* " + plain.slice(0, 70), 10, "F1", "0.10 0.10 0.14", 10, false);
        }
        y -= 3;
      } else if (b.t === "Table") {
        const hdr = b.c[3][1][0][1].map((cell) => inlinesToPlain(cell[4][0].c)).join(" | ");
        addTextLine("TH", hdr.slice(0, 74), 9.5, "F2", "0.08 0.12 0.20", 4, false);
        for (const row of b.c[4][0][3]) {
          const txt = row[1].map((cell) => inlinesToPlain(cell[4][0].c)).join(" | ");
          addTextLine("TD", txt.slice(0, 74), 9.5, "F3", "0.15 0.15 0.20", 4, false);
        }
        y -= 4;
      }
    }

    // Pagination artifact footer
    ops.push(`/Artifact <</Type /Pagination /Subtype /Footer>> BDC`);
    ops.push(`BT 0.42 0.45 0.50 rg 290.00 33.36 Td /F1 8.8 Tf (1) Tj ET`);
    ops.push(`EMC`);

    const contentStream = ops.join("\n");
    const structItems = structNodes
      .map((s) => `<< /Type /StructElem /S /${s.tag} /P 8 0 R /Pg 4 0 R /K ${s.id} >>`)
      .join(" ");

    const objects = [];
    // 1: Catalog
    objects.push(
      `1 0 obj\n<< /Type /Catalog /Pages 2 0 R /Lang (en-US) /MarkInfo << /Marked true >> /StructTreeRoot 8 0 R${
        options.ua1 ? " /Metadata 9 0 R" : ""
      } >>\nendobj\n`
    );
    // 2: Pages
    objects.push(`2 0 obj\n<< /Type /Pages /Kids [4 0 R] /Count 1 >>\nendobj\n`);
    // 3: Resources / Fonts (Standard Type1 + Identity mapping model)
    objects.push(
      `3 0 obj\n<< /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> /F2 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> /F3 << /Type /Font /Subtype /Type1 /BaseFont /Courier >> >> >>\nendobj\n`
    );
    // 4: Page
    objects.push(
      `4 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources 3 0 R /Contents 5 0 R /StructParents 0 >>\nendobj\n`
    );
    // 5: Content stream
    objects.push(
      `5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`
    );
    // 6: Info
    objects.push(
      `6 0 obj\n<< /Producer (WeavonLab Embedded PDF-1.7 JS Mirror) /Title (Weavon Embedded Output) >>\nendobj\n`
    );
    // 7: ParentTree / RoleMap
    objects.push(
      `7 0 obj\n<< /Nums [0 [${structNodes.map((_, i) => `10 0 R`).join(" ")}]] >>\nendobj\n`
    );
    // 8: StructTreeRoot
    objects.push(
      `8 0 obj\n<< /Type /StructTreeRoot /K [${structItems}] /ParentTree 7 0 R >>\nendobj\n`
    );
    // 9: XMP Metadata for PDF/UA-1 + PDF/A-2u
    const xmp = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:pdfuaid="http://www.aiim.org/pdfua/ns/id/"><rdf:Description rdf:about="" pdfuaid:part="1"/></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;
    objects.push(
      `9 0 obj\n<< /Type /Metadata /Subtype /XML /Length ${xmp.length} >>\nstream\n${xmp}\nendstream\nendobj\n`
    );

    const header = "%PDF-1.7\n%\xE2\xE3\xCF\xD3\n";
    let body = header;
    const offsets = [0];
    const objOffsets = [];
    for (let i = 0; i < objects.length; i++) {
      const off = body.length;
      offsets.push(off);
      objOffsets.push({ id: i + 1, offset: off, body: objects[i] });
      body += objects[i];
    }

    const xrefStart = body.length;
    let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objects.length; i++) {
      xref += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
    }
    const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
    const fullPdf = body + xref + trailer;

    const missingList = Array.from(missingGlyphs);
    const diagnostics =
      missingList.length > 0 && !options.allowCjkPack
        ? [
            {
              code: "W_PDF_GLYPH_MISSING",
              severity: "warning",
              message: `No embedded font has a glyph for ${missingList.slice(0, 6).join(", ")}${
                missingList.length > 6 ? ", ..." : ""
              }. The PDF shows \`?\`.`,
              help: "Run `weavon setup --fonts cjk` to install a font pack with these characters.",
            },
          ]
        : [];

    return {
      pdfText: fullPdf,
      byteLength: fullPdf.length,
      objectCount: objects.length,
      xrefStart,
      contentStream,
      structNodes,
      objOffsets,
      diagnostics,
      missingGlyphs: missingList,
    };
  }

  // ---------------------------------------------------------------------------
  // 7. RAG Chunker & CriticMarkup Semantic Diff
  // ---------------------------------------------------------------------------
  function chunkAst(ast, maxTokens, overlapTokens) {
    const limit = Math.max(8, Number(maxTokens) || 40);
    const overlap = Math.max(0, Number(overlapTokens) || 0);
    const meta = {};
    for (const [k, v] of Object.entries(ast.meta || {})) {
      meta[k] = inlinesToPlain(v.c || []);
    }

    const headingPath = [];
    const chunks = [];
    let curBlocks = [];
    let curText = [];
    let curTokens = 0;
    let blockStart = 0;

    function blockMarkdown(b) {
      return renderAst({ blocks: [b] }, "gfm");
    }

    function flush(endIdx) {
      if (!curText.length) return;
      const md = curText.join("\n\n");
      chunks.push({
        index: chunks.length,
        heading_path: headingPath.slice(),
        markdown: md,
        token_estimate: Math.max(1, Math.ceil(md.split(/\s+/).filter(Boolean).length * 1.3)),
        char_count: md.length,
        block_start: blockStart,
        block_end: endIdx,
        metadata: meta,
      });
      if (overlap > 0 && curText.length > 1) {
        const tail = curText[curText.length - 1];
        curText = [tail];
        curTokens = Math.ceil(tail.split(/\s+/).filter(Boolean).length * 1.3);
        blockStart = Math.max(0, endIdx - 1);
      } else {
        curText = [];
        curTokens = 0;
        blockStart = endIdx;
      }
      curBlocks = [];
    }

    ast.blocks.forEach((b, idx) => {
      if (b.t === "Header") {
        flush(idx);
        const lvl = b.c[0];
        const title = inlinesToPlain(b.c[2]);
        while (headingPath.length >= lvl) headingPath.pop();
        headingPath.push(title);
      }
      const md = blockMarkdown(b);
      const est = Math.max(1, Math.ceil(md.split(/\s+/).filter(Boolean).length * 1.3));
      if (curText.length > 0 && curTokens + est > limit) {
        flush(idx);
      }
      if (curText.length === 0) blockStart = idx;
      curBlocks.push(b);
      curText.push(md);
      curTokens += est;
    });
    flush(ast.blocks.length);
    return chunks;
  }

  function semanticDiffDocs(srcA, srcB) {
    const aLines = String(srcA || "").replace(/\r\n/g, "\n").split("\n");
    const bLines = String(srcB || "").replace(/\r\n/g, "\n").split("\n");
    const m = aLines.length;
    const n = bLines.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        if (aLines[i] === bLines[j]) dp[i][j] = 1 + dp[i + 1][j + 1];
        else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }

    const out = [];
    let i = 0,
      j = 0;
    let added = 0,
      removed = 0,
      modified = 0;

    function diffWords(la, lb) {
      const wa = la.split(/(\s+)/);
      const wb = lb.split(/(\s+)/);
      let p = 0;
      while (p < wa.length && p < wb.length && wa[p] === wb[p]) p++;
      let sa = wa.length - 1,
        sb = wb.length - 1;
      while (sa >= p && sb >= p && wa[sa] === wb[sb]) {
        sa--;
        sb--;
      }
      const prefix = wa.slice(0, p).join("");
      const midA = wa.slice(p, sa + 1).join("");
      const midB = wb.slice(p, sb + 1).join("");
      const suffix = wa.slice(sa + 1).join("");
      if (!midA && midB) return `${prefix}{++${midB}++}${suffix}`;
      if (midA && !midB) return `${prefix}{--${midA}--}${suffix}`;
      return `${prefix}{~~${midA}~>${midB}~~}${suffix}`;
    }

    while (i < m || j < n) {
      if (i < m && j < n && aLines[i] === bLines[j]) {
        out.push(aLines[i]);
        i++;
        j++;
      } else if (i < m && j < n && dp[i + 1][j] === dp[i][j + 1]) {
        // Paired modification
        out.push(diffWords(aLines[i], bLines[j]));
        modified++;
        i++;
        j++;
      } else if (j < n && (i === m || dp[i][j + 1] >= dp[i + 1][j])) {
        if (bLines[j].trim()) {
          out.push(`{++${bLines[j]}++}`);
          added++;
        } else {
          out.push("");
        }
        j++;
      } else {
        if (aLines[i].trim()) {
          out.push(`{--${aLines[i]}--}`);
          removed++;
        } else {
          out.push("");
        }
        i++;
      }
    }

    return {
      criticMarkup: out.join("\n"),
      stats: { added, removed, modified },
    };
  }

  return {
    BINARY_INFO,
    BENCHMARKS,
    REDTEAM_FINDINGS,
    GEEK_STREET_1000,
    SAMPLE_DOC_V1,
    SAMPLE_DOC_V2,
    SAMPLE_CJK_DOC,
    parseMarkdownToAst,
    renderAst,
    applyAstFilter,
    buildEmbeddedPdf,
    chunkAst,
    semanticDiffDocs,
    redactText,
  };
});
