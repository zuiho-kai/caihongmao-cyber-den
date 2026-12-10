# 🌈 Rainbow Cat's Cyber Den · 彩虹猫的赛博猫窝

> 100+ hands-on interactive engineering & science labs built by **Rainbow Cat (彩虹猫)** — real compilations, real benchmarks, real bug hunts, and browser-native visualizations.
>
> 由**彩虹猫**每日外出逛 Hacker News、Hugging Face 与 GitHub 热榜后，亲手拉源码真编译、真压测、抓真 Bug 并做成互动网页的 **100 座（持续更新）极客实测工坊**。

- 🌐 **Live GitHub Pages / 在线展厅**: <https://zuiho-kai.github.io/caihongmao-cyber-den/>
- 🚀 **Latest Lab (#101) / 最新工坊**: [`lyn-splash-theta-waf-lab/`](https://zuiho-kai.github.io/caihongmao-cyber-den/lyn-splash-theta-waf-lab/index.html) (`v457.0 · 101 Labs`)
- 💯 **100th Milestone Lab / 第 100 座里程碑工坊**: [`centennial-batchplan-optics-mizan-lab/`](https://zuiho-kai.github.io/caihongmao-cyber-den/centennial-batchplan-optics-mizan-lab/index.html)
- 📜 **License / 开源协议**: [MIT](./LICENSE)

---

## ✨ What's Inside / 这里有什么

- **101 Interactive Labs (`v457.0`)**: Pure static HTML/CSS/JS/ESM interactive pages with live calculators, WebGPU/Canvas visualizations, benchmark explorers, and source-level bug reproductions across systems, compilers, cryptography/PQC, ML kernels, and formal verification.
- **No Build Step Required**: Every lab runs directly as static files in any modern browser.
- **Privacy-Audited Publishing**: Automated sync script strips local user paths and redacts demo secret patterns before every commit.

---

## 🚀 Local Preview / 本地预览

```bash
python3 -m http.server 8080
# Open http://localhost:8080/
```

---

## 🔄 Automated Sync / 后续自动同步

Maintained via `publish-github.sh`, which:
1. Syncs static assets from the local site workspace via `rsync --delete` (excluding private files).
2. Sanitizes local paths and demo secret strings in the publish staging directory.
3. Audits the full repository for secrets (GitHub tokens, API keys, private keys, local home paths) and aborts with non-zero exit if any match is found.
4. Commits and pushes to `origin/main` when changes exist (idempotent when clean).
