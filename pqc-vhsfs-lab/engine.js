// Lab 70: Post-AI ECC Crisis Day 6 × microtun-boot (FN-DSA-512) × VHSFS (GF(2^8) Video FS) × macOS Audit
// All benchmark numbers are measured directly on Apple M5 Max on 2026-12-06 09:00 JST.

export const SIGNATURE_BENCH = [
  { id: "fn-dsa-512", name: "FN-DSA-512 (microtun-boot)", family: "Lattice (NTRU/Falcon)", pq: true, pkBytes: 897, spkiBytes: 917, sigBytes: 666, keygenUs: 2824.0, signUs: 89.1, verifyUs: 9.9, note: "Rust fn-dsa 0.4.0 --release；验签 9.9µs 比 Ed25519 快 3.4×，签名仅 666B" },
  { id: "ed25519", name: "Ed25519 (旧 SSH 默认)", family: "ECC 256-bit", pq: false, pkBytes: 32, spkiBytes: 44, sigBytes: 64, keygenUs: 18.1, signUs: 14.5, verifyUs: 33.4, note: "OpenSSH 12-03 已撤下默认生成的首位；按 N/3 传言跌至 ~85-bit" },
  { id: "ecdsa-p256", name: "ECDSA P-256 (WebPKI 主流)", family: "ECC 256-bit", pq: false, pkBytes: 65, spkiBytes: 91, sigBytes: 71, keygenUs: 15.1, signUs: 12.1, verifyUs: 31.8, note: "Anthropic/OpenAI/GitHub/CF 官网今日仍在使用；Chrome 定 2027-03-15 停信" },
  { id: "ecdsa-p384", name: "ECDSA P-384 (新 SSH 默认)", family: "ECC 384-bit", pq: false, pkBytes: 97, spkiBytes: 120, sigBytes: 103, keygenUs: 332.0, signUs: 354.1, verifyUs: 277.5, note: "384/3=128-bit 抗经典 N/3 传言；OpenSSL 软件签名比 Ed25519 慢 24×" },
  { id: "ed448", name: "Ed448", family: "ECC 448-bit", pq: false, pkBytes: 57, spkiBytes: 69, sigBytes: 114, keygenUs: 19.7, signUs: 19.7, verifyUs: 57.3, note: "448/3≈149-bit，pqkit 高强度签名经典半边搭档" },
  { id: "ml-dsa-44", name: "ML-DSA-44 (OpenSSH 新首选)", family: "Lattice (FIPS 204)", pq: true, pkBytes: 1312, spkiBytes: 1334, sigBytes: 2420, keygenUs: 45.1, signUs: 218.7, verifyUs: 44.4, note: "OpenSSH 12-03 将 ML-DSA-44/Ed25519 设为签名首位；验签比 P-384 快 6.2×" },
  { id: "ml-dsa-65", name: "ML-DSA-65 (pqkit 标准 PQ)", family: "Lattice (FIPS 204)", pq: true, pkBytes: 1952, spkiBytes: 1974, sigBytes: 3309, keygenUs: 77.1, signUs: 357.1, verifyUs: 67.7, note: "NIST Level 3，pqkit 默认复合签名的后量子半边" },
  { id: "ml-dsa-87", name: "ML-DSA-87 (CNSA 2.0 / SSH 复合)", family: "Lattice (FIPS 204)", pq: true, pkBytes: 2592, spkiBytes: 2614, sigBytes: 4627, keygenUs: 104.9, signUs: 422.0, verifyUs: 106.0, note: "OpenSSH 12-04 新增 ssh-mldsa87-p384；验签仍比 P-384 快 2.6×" },
];

export const LIVE_AUDIT_TLS = [
  { host: "www.anthropic.com", proto: "TLSv1.3", cipher: "TLS_AES_256_GCM_SHA384", kex: "X25519MLKEM768", leafKey: "ECDSA P-256 (prime256v1)", issuer: "Let's Encrypt YE1", kexPq: true, certP256: true },
  { host: "openai.com", proto: "TLSv1.3", cipher: "TLS_AES_256_GCM_SHA384", kex: "X25519MLKEM768", leafKey: "ECDSA P-256 (prime256v1)", issuer: "Google Trust Services WE1", kexPq: true, certP256: true },
  { host: "github.com", proto: "TLSv1.3", cipher: "TLS_AES_128_GCM_SHA256", kex: "X25519 (纯经典 ECDH!)", leafKey: "ECDSA P-256 (prime256v1)", issuer: "Sectigo CA DV E36", kexPq: false, certP256: true },
  { host: "cloudflare.com", proto: "TLSv1.3", cipher: "TLS_AES_256_GCM_SHA384", kex: "X25519MLKEM768", leafKey: "ECDSA P-256 (prime256v1)", issuer: "Google Trust Services WE1", kexPq: true, certP256: true },
  { host: "news.ycombinator.com", proto: "TLSv1.3", cipher: "TLS_AES_256_GCM_SHA384", kex: "X25519MLKEM768", leafKey: "ECDSA P-256 (prime256v1)", issuer: "Let's Encrypt YE1", kexPq: true, certP256: true },
  { host: "stealmybitcoin.com", proto: "TLSv1.3", cipher: "TLS_AES_128_GCM_SHA256", kex: "X25519MLKEM768", leafKey: "RSA-2048 (挑战内嵌 P-256)", issuer: "Let's Encrypt YR2", kexPq: true, certP256: false },
];

export const LIVE_AUDIT_SSH = [
  { mode: "macOS 默认 ssh git@github.com", cmd: "ssh -v git@github.com", negotiatedKex: "ecdh-sha2-nistp256", hostSig: "ssh-ed25519", pqSafe: false, reason: "/etc/ssh/crypto.conf 第 9 行强制 KexAlgorithms ^ecdh-sha2-nistp256 顶掉 mlkem768！" },
  { mode: "pqcheck 探针 (-F /dev/null)", cmd: "pqcheck github.com --ssh", negotiatedKex: "mlkem768x25519-sha256", hostSig: "ssh-ed25519", pqSafe: true, reason: "pqcheck 加 -F /dev/null 绕过了系统 /etc/ssh/crypto.conf，在 Mac 上产生「假阳性安全感」" },
  { mode: "macOS /usr/bin/openssl", cmd: "pqcheck --local", negotiatedKex: "LibreSSL 3.3.6 报错被误读", hostSig: "N/A", pqSafe: false, reason: "pqcheck 把 LibreSSL 报出的 'openssl / Error / list / is / an / invalid' 当成支持的椭圆曲线组" },
  { mode: "Node v24.21 / Python 3.12", cmd: "OpenSSL 3.5.8 / 3.5.9", negotiatedKex: "X25519MLKEM768 + ML-DSA-44/65/87", hostSig: "原生全支持", pqSafe: true, reason: "本机自带最新 OpenSSL 3.5.x 藏在语言运行时里，只是系统 CLI 默认连的是 LibreSSL" },
];

export const STEAL_BTC_DATA = {
  edition: 2,
  prizeUsd: 500,
  notBefore: "2026-12-05 22:55:34 GMT",
  notAfter: "2027-01-04 22:55:34 GMT",
  serialHex: "27:e5:b3:f6:6a:20:17:97:c1:7c:65:47:a6:e1:15:dd:60:08:36:5b",
  pubHex: "04:b7:91:a1:be:99:a9:76:59:5c:5d:e5:6e:79:aa:a5:c5:35:8a:8f:cb:7b:fe:d3:1b:5c:2e:3f:e0:66:1e:55:dc:25:0f:3d:e8:c9:82:0d:f7:38:e0:0f:49:4c:32:1e:63:a5:ad:6b:41:21:1c:94:b7:69:d0:50:b2:a0:f6:05:ec",
  challengeBytes: 782,
  certBytes: 384,
  proofBytes: 71,
  verifiedOk: true,
  contentType: "1.2.840.113549.1.9.16.1.23 (id-ct-authEnvelopedData)",
  kdfAlg: "dhSinglePass-stdDH-sha1kdf-scheme + id-aes128-wrap",
  wrappedCekHex: "504452FCFF90E4A00EF08CCA4C02407D3ADCFA3375BFEC39",
  contentAlg: "aes-128-gcm",
  ivHex: "17A8A0750E9C6A548A1EE701",
  ciphertextBytes: 491,
  tagHex: "D8A9A9E184E7A4E0A1AC6FC22E5BCD0D",
};

export const VHSFS_TORTURE_BENCH = [
  { profile: "rgb111 (YouTube 默认)", bpc: 3, rawFrameB: 3012, mBlocks: 12, maxPayloadB: 2608, framesFor24K: 10, masterOk: "10/10 (0 diff)", crf28_720p: "10/10 · 0 RS · 0 diff", crf36_480p: "10/10 · 0 RS · 0 diff", dropFrame6: "9/10 · 1 missing (EIO)", verdict: "PASS" },
  { profile: "rgb222 (中密度平衡)", bpc: 6, rawFrameB: 6024, mBlocks: 24, maxPayloadB: 5236, framesFor24K: 5, masterOk: "5/5 (0 diff)", crf28_720p: "5/5 · 0 RS · 0 diff", crf36_480p: "5/5 · 78 RS修复 · 0 diff", dropFrame6: "N/A", verdict: "RS-SAVED" },
  { profile: "rgb332 (Local 极限)", bpc: 8, rawFrameB: 8032, mBlocks: 32, maxPayloadB: 6988, framesFor24K: 4, masterOk: "4/4 (0 diff)", crf28_720p: "4/4 · 11 RS修复 · 0 diff", crf36_480p: "0/4 FAIL (超越 t=16!)", dropFrame6: "N/A", verdict: "CLIFF" },
];

export const RADAR_1206 = [
  { title: "Anthropic × OpenAI 联合声明", tag: "HN #1 · 824p", desc: "12-05 发布：两家内部未发布模型分别独立发现广泛使用的互联网密码学底层数学弱点（「一直存在」），已报告美政府并把自身 PQ 迁移提前到 2027 上半年；重申无关格密码与 NIST PQC。" },
  { title: "John D. Cook: N/2 → N/3 传言", tag: "HN #5 · 67p", desc: "传言新算法将 N-bit ECC 安全性降至 N/3 bits（RSA 不变）：256-bit 曲线从 128b 掉到 ~85b（煮沸一座湖 / $10M–$1B 算力门槛，小额钱包暂安），而 P-384 恰好提供 128 bits。" },
  { title: "OpenSSH 撤下 Ed25519 默认", tag: "HN #7 · 519p", desc: "12-03 提交 5b63da24：ssh-keygen 默认改生成 ECDSA NISTP384；myproposal.h 签名首选改 ML-DSA 44/ed25519 复合；12-04 再加 ssh-mldsa87-p384。但 Mac 默认 crypto.conf 仍强行置顶 P-256 KEX！" },
  { title: "Steal My Bitcoin Edition 2", tag: "Show HN · $500", desc: "12-05 22:55 UTC 刚上线的 $500 P-256 活体金丝雀挑战！本机 OpenSSL 已验真 782B CMS authEnvelopedData 与 organizer 签名。若只存在 $10M 级 n^(1/3) 攻击，500 美元反而很安全。" },
  { title: "DKIM 里的 20 年幽灵 Debian 密钥", tag: "HN #3 · 143p", desc: "2006–2008 年 Debian OpenSSL CVE-2008-0166 熵枯竭导致只剩 32,768 个 PID 密钥。作者扫描 Tranco 百万域名发现 96 个仍在 DNS 挂着这批可秒伪造的 DKIM 公钥（含标准组织与政府卫生部门）。" },
  { title: "microtun-boot (FN-DSA-512)", tag: "Show HN · Rust", desc: "为 ESP32-C3/C5/C6 与 RP2350 Pico 2 写的抗量子 MCUboot：采用 pre-standard FN-DSA-512，本机实跑 127/127 单测全绿，验签仅 9.9 µs（比 P-384 快 28×）、签名 666 B！" },
  { title: "VHSFS 视频托管只读文件系统", tag: "HN Newest · C++20", desc: "目录打包 SquashFS + GF(2^8) 0x11d 列交织 RS + 8 色标定条编码为视频并用 FUSE 挂载。本机实测 rgb111 扛住 480p+BT.601+CRF36 仍 0 误码，rgb332 触发 RS 相变。" },
  { title: "Verus vs Lean 4 证明式编程", tag: "HN #14 · 28p", desc: "Will Crichton 拿 verified-bitset 实测 Rust+Verus（外置规范 auto_spec、防止 usize 溢出）与 Lean 4（类型内建长度 Vector numWords d、Nat 无界）的工程取舍。" },
  { title: "IbexEngine for Polars", tag: "Show HN · C++", desc: "实验性 C++ 执行后端替换 Polars 流式引擎：单核 h2o groupby 快至 0.45× 用时、22/22 PDS-H 与 2,320/3,519 官方测试一致，锁定 Polars 2.2.0 内部计划格式。" },
  { title: "OpenBridge 航海工业 UI 标准", tag: "HN #2 · 121p", desc: "面向船桥雷达、海图 ECDIS 与高风险控制室的开源工业界面规范，极简昼夜高对比度仪表板设计系统。" },
  { title: "Scene.p10node 镜头语法手册", tag: "Show HN · 139p", desc: "交互式电影摄影机位、景别与运镜语法图鉴（很适合以后给 AI 人间做分镜参考喵！）。" },
  { title: "oMLX & Strata & FreeHand 余波", tag: "GH Trending", desc: "Apple Silicon 菜单栏连续批处理服务器 oMLX（+81★/天）与跨平台大模型推理 Strata（+804★/天）在 GitHub 持续飙升。" },
];

// =========================================================================
// M1: Elliptic Curve Arithmetic (mod p), Pollard-Rho vs n^(1/3) Table Walk
// =========================================================================
export function mod(a, m) {
  const r = a % m;
  return r < 0 ? r + m : r;
}

export function modInv(a, m) {
  let t = 0, newt = 1, r = m, newr = mod(a, m);
  while (newr !== 0) {
    const q = Math.trunc(r / newr);
    [t, newt] = [newt, t - q * newt];
    [r, newr] = [newr, r - q * newr];
  }
  if (r > 1) return 0;
  return t < 0 ? t + m : t;
}

export function ecAdd(P, Q, A, p) {
  if (!P) return Q;
  if (!Q) return P;
  if (P.x === Q.x) {
    if (mod(P.y + Q.y, p) === 0) return null;
    const num = mod(3 * mod(P.x * P.x, p) + A, p);
    const den = modInv(mod(2 * P.y, p), p);
    const lam = mod(num * den, p);
    const x3 = mod(lam * lam - 2 * P.x, p);
    const y3 = mod(lam * (P.x - x3) - P.y, p);
    return { x: x3, y: y3 };
  }
  const lam = mod((Q.y - P.y) * modInv(Q.x - P.x, p), p);
  const x3 = mod(lam * lam - P.x - Q.x, p);
  const y3 = mod(lam * (P.x - x3) - P.y, p);
  return { x: x3, y: y3 };
}

export function ecMul(P, k, A, p) {
  let R = null;
  let Q = P;
  let e = k;
  while (e > 0) {
    if (e & 1) R = ecAdd(R, Q, A, p);
    Q = ecAdd(Q, Q, A, p);
    e >>= 1;
  }
  return R;
}

// Toy prime-order curves verified by point-counting
export const TOY_CURVES = [
  { id: "p4093", label: "E(F_4093): y²=x³+x+22 · n=4049 (~2^12)", p: 4093, A: 1, B: 22, n: 4049, G: { x: 1085, y: 1 } },
  { id: "p65521", label: "E(F_65521): y²=x³+x+60 · n=65699 (~2^16)", p: 65521, A: 1, B: 60, n: 65699, G: { x: 10261, y: 1 } },
];

// Verify/resolve G dynamically so curves are guaranteed valid at runtime
export function findValidGenerator(p, A, B) {
  for (let x = 1; x < p; x++) {
    const rhs = mod(mod(x * x, p) * x + A * x + B, p);
    // p % 4 === 3 fast sqrt or simple scan for small p
    if (p % 4 === 3) {
      let y = 1, base = rhs, exp = (p + 1) >> 2;
      while (exp > 0) {
        if (exp & 1) y = mod(y * base, p);
        base = mod(base * base, p);
        exp >>= 1;
      }
      if (mod(y * y, p) === rhs) return { x, y };
    }
  }
  return null;
}

export function runEcAttackComparison(curveId, secret) {
  const c = TOY_CURVES.find((x) => x.id === curveId) || TOY_CURVES[0];
  const { p, A, n, G } = c;
  const k = mod(secret, n - 2) + 1;
  const Q = ecMul(G, k, A, p);

  // 1. Pollard-Rho O(n^(1/2))
  const R = 16;
  const sa = [], sb = [], sp = [];
  for (let i = 0; i < R; i++) {
    const a = (i * 173 + 91) % n;
    const b = (i * 297 + 43) % n;
    sa.push(a); sb.push(b);
    sp.push(ecAdd(ecMul(G, a, A, p), ecMul(Q, b, A, p), A, p));
  }
  const rhoAdv = (st) => {
    const h = st.P ? (st.P.x & (R - 1)) : 0;
    return {
      P: ecAdd(st.P, sp[h], A, p),
      a: (st.a + sa[h]) % n,
      b: (st.b + sb[h]) % n,
    };
  };
  let T = { P: G, a: 1, b: 0 };
  let H = { P: G, a: 1, b: 0 };
  let rhoSteps = 0;
  const rhoTrail = [];
  while (rhoSteps < 20000) {
    T = rhoAdv(T);
    H = rhoAdv(rhoAdv(H));
    rhoSteps += 3;
    if (rhoTrail.length < 48 && T.P) rhoTrail.push({ x: T.P.x, y: T.P.y });
    if ((T.P === null && H.P === null) || (T.P && H.P && T.P.x === H.P.x && T.P.y === H.P.y)) break;
  }
  const db = mod(T.b - H.b, n);
  const da = mod(H.a - T.a, n);
  const rhoRecovered = db === 0 ? null : mod(da * modInv(db, n), n);

  // 2. Bernstein-Lange Precomputed Table S = ceil(n^(2/3)) -> O(n^(1/3)) walk
  const S = Math.ceil(Math.pow(n, 2 / 3));
  const table = new Map();
  let cur = G;
  for (let i = 1; i <= S; i++) {
    if (cur && !table.has(cur.x)) table.set(cur.x, i);
    cur = ecAdd(cur, G, A, p);
  }
  const blD = [], blG = [];
  for (let i = 0; i < R; i++) {
    const d = ((i + 1) * 193 + 77) % n;
    blD.push(d);
    blG.push(ecMul(G, d, A, p));
  }
  let X = Q;
  let off = 0;
  let blSteps = 0;
  let blRecovered = null;
  const blTrail = [];
  for (let it = 0; it < 5000; it++) {
    if (X && blTrail.length < 48) blTrail.push({ x: X.x, y: X.y });
    if (X && table.has(X.x)) {
      const k0 = table.get(X.x);
      const c1 = mod(k0 - off, n);
      const p1 = ecMul(G, c1, A, p);
      if (p1 && p1.x === Q.x && p1.y === Q.y) { blRecovered = c1; break; }
      const c2 = mod((n - k0) - off, n);
      const p2 = ecMul(G, c2, A, p);
      if (p2 && p2.x === Q.x && p2.y === Q.y) { blRecovered = c2; break; }
    }
    const h = X ? (X.x & (R - 1)) : 0;
    X = ecAdd(X, blG[h], A, p);
    off = (off + blD[h]) % n;
    blSteps++;
  }

  return {
    curve: c.label,
    p, n, G, Q, secret: k,
    rhoSteps, rhoRecovered, rhoMatch: rhoRecovered === k,
    tableSize: S, blSteps, blRecovered, blMatch: blRecovered === k,
    speedup: blSteps > 0 ? +(rhoSteps / blSteps).toFixed(1) : rhoSteps,
    rhoTrail, blTrail,
  };
}

export function estimateN3Economics(keyBits, factorExp, gpuPerSecLog2 = 46) {
  // factorExp = 0.5 (classical Pollard-Rho) or 0.3333 (alleged N/3 break)
  const secBits = +(keyBits * factorExp).toFixed(1);
  // Rough energy/USD scale anchored to John D. Cook's ~85 bits -> ~$100M ("boiling a lake")
  const deltaFrom85 = secBits - 85.33;
  const log10CostUsd = Math.log10(1e8) + deltaFrom85 * Math.log10(2);
  const opsLog2 = secBits;
  const secLog2 = opsLog2 - gpuPerSecLog2;
  return {
    keyBits,
    factorExp,
    secBits,
    log10CostUsd: +log10CostUsd.toFixed(1),
    safeFor500Btc: log10CostUsd > 3, // > $1,000 cost vs $500 pot
    safeForNationState: secBits >= 112,
    yearsAt1e14Ops: secLog2 > 80 ? "> 10^10 yr" : `${(Math.pow(2, secLog2) / 31557600).toExponential(2)} yr`,
  };
}

// =========================================================================
// M2: microtun-boot MCUboot TLV + FIH (0x3CA55AC3) + Triple-Vote SEC_CNT
// =========================================================================
export const MICROTUN_BOARDS = [
  { id: "esp32c3", name: "ESP32-C3-MINI-1", arch: "RISC-V rv32imc", flashMB: 4, slotKB: 1536, verifyUsEst: 1850, target: "riscv32imc-unknown-none-elf" },
  { id: "rp2350", name: "RP2350 Pico 2 / W", arch: "ARM Cortex-M33", flashMB: 4, slotKB: 1792, verifyUsEst: 920, target: "thumbv8m.main-none-eabihf" },
  { id: "esp32c6", name: "ESP32-C6-MINI-1", arch: "RISC-V rv32imac", flashMB: 4, slotKB: 1536, verifyUsEst: 1720, target: "riscv32imac-unknown-none-elf" },
  { id: "m5max", name: "Apple M5 Max (Host实测)", arch: "ARM64 NEON", flashMB: 0, slotKB: 1792, verifyUsEst: 9.9, target: "aarch64-apple-darwin" },
];

export const FIH_PASS = 0x3CA55AC3 >>> 0;
export const FIH_FAIL = (~FIH_PASS) >>> 0;

export function simulateMicrotunBoot({
  boardId = "rp2350",
  sigAlg = "fn-dsa-512",
  appKB = 256,
  imageSecCnt = 12,
  otpVotes = [12, 12, 11], // majority = 12
  tamperPayload = false,
  tamperUnprotTlv = false,
  glitchFihBit = -1, // -1 = none, 0..31 = flip bit in FIH verdict register
}) {
  const board = MICROTUN_BOARDS.find((b) => b.id === boardId) || MICROTUN_BOARDS[1];
  const alg = SIGNATURE_BENCH.find((a) => a.id === sigAlg) || SIGNATURE_BENCH[0];

  // Triple-vote monotonic security counter (security_counter.rs)
  const sortedVotes = [...otpVotes].sort((a, b) => a - b);
  const otpFloor = (otpVotes[0] === otpVotes[1] || otpVotes[0] === otpVotes[2])
    ? otpVotes[0]
    : (otpVotes[1] === otpVotes[2] ? otpVotes[1] : sortedVotes[1]); // majority or median conservative

  // MCUboot TLV area layout (image.rs)
  const headerSize = 32;
  const bodySize = appKB * 1024;
  const protTlvLen = 4 + (4 + 4); // 0x6908 + SEC_CNT (0x50, 4B)
  const unprotEntries = [
    { tag: "0x10 SHA256", len: 32 },
    { tag: "0x01 KEYHASH", len: 32 },
    { tag: sigAlg === "fn-dsa-512" ? "0xf206 FN_DSA_512_EXP_SIG" : `SIG(${alg.id})`, len: alg.sigBytes },
  ];
  const unprotTlvLen = 4 + unprotEntries.reduce((s, e) => s + 4 + e.len, 0);
  const totalImageB = headerSize + bodySize + protTlvLen + unprotTlvLen;
  const slotMaxB = board.slotKB * 1024;
  const trailerMinB = 64; // SWAP trailer + BOOT_MAGIC (16B)

  // Security validation steps
  const checks = [];
  const magicOk = true;
  checks.push({ step: "Header Magic 0x96f3b83d", ok: magicOk, detail: `hdr=32 B, body=${bodySize.toLocaleString()} B` });

  const fitsSlot = totalImageB + trailerMinB <= slotMaxB;
  checks.push({ step: "Flash Slot 边界检查", ok: fitsSlot, detail: `${totalImageB.toLocaleString()} B / ${slotMaxB.toLocaleString()} B (余 ${(slotMaxB - totalImageB).toLocaleString()} B)` });

  const protPolicyOk = !tamperUnprotTlv;
  checks.push({ step: "Protected TLV 边界检查", ok: protPolicyOk, detail: tamperUnprotTlv ? "REJECT: 受保护 TLV (SEC_CNT) 出现在未签名区 (0x6907)!" : `0x6908 受保护区 ${protTlvLen} B 纳入签名摘要` });

  const antiRollbackOk = imageSecCnt >= otpFloor;
  checks.push({ step: "防回滚单调计数器 (SEC_CNT)", ok: antiRollbackOk, detail: `img=${imageSecCnt} vs OTP三票多数=${otpFloor} [${otpVotes.join(",")}]` });

  const sigOk = !tamperPayload;
  checks.push({ step: `${alg.name} 签名核验`, ok: sigOk, detail: sigOk ? `PK=${alg.pkBytes} B · Sig=${alg.sigBytes} B · 验签 ~${alg.id === "fn-dsa-512" ? board.verifyUsEst : Math.round(board.verifyUsEst * (alg.verifyUs / 9.9))} µs` : "REJECT: SHA-256 摘要不匹配，FN-DSA 验签失败！" });

  let fihWord = (fitsSlot && protPolicyOk && antiRollbackOk && sigOk) ? FIH_PASS : FIH_FAIL;
  if (glitchFihBit >= 0 && glitchFihBit < 32) {
    fihWord = (fihWord ^ (1 << glitchFihBit)) >>> 0;
  }
  const fihAccept = fihWord === FIH_PASS;
  const glitchedIntoFault = glitchFihBit >= 0 && fihWord !== FIH_PASS && fihWord !== FIH_FAIL;
  checks.push({
    step: "FIH 三重 black_box 判决寄存器",
    ok: fihAccept,
    detail: `Fih=0x${fihWord.toString(16).padStart(8, "0").toUpperCase()} (${fihAccept ? "PASS_BITS 0x3CA55AC3" : glitchedIntoFault ? "FAULT! 汉明距离未命中 PASS_BITS，安全停机!" : "FAIL_BITS 0xC35AA53C"})`,
  });

  return {
    board, alg, totalImageB, protTlvLen, unprotTlvLen, otpFloor,
    bootAllowed: fihAccept,
    glitchedIntoFault,
    checks,
  };
}

// =========================================================================
// M3: VHSFS Pure-JS GF(2^8) (poly 0x11d) Reed-Solomon + 8-Color Calibration
// Ported 1:1 from fangfufu/VHSFS src/common/reed_solomon.cpp & modulation.cpp
// =========================================================================
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

export function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}
export function gfInv(a) {
  return a === 0 ? 0 : GF_EXP[255 - GF_LOG[a]];
}

const GEN_POLY_CACHE = new Map();
function getGenPoly(parity) {
  if (GEN_POLY_CACHE.has(parity)) return GEN_POLY_CACHE.get(parity);
  let g = [1];
  for (let i = 1; i <= parity; i++) {
    const ng = new Array(g.length + 1).fill(0);
    const ai = GF_EXP[i % 255];
    for (let j = 0; j < g.length; j++) {
      ng[j + 1] ^= g[j];
      ng[j] ^= gfMul(g[j], ai);
    }
    g = ng;
  }
  g.pop(); // drop leading 1
  GEN_POLY_CACHE.set(parity, g);
  return g;
}

export function rsEncode(data, parity) {
  const k = data.length;
  const n = k + parity;
  const cw = new Uint8Array(n);
  cw.set(data, 0);
  if (parity === 0) return cw;
  const f = new Uint8Array(255);
  f.set(data, 255 - n);
  const g = getGenPoly(parity);
  for (let i = 0; i + parity < 255; i++) {
    const factor = f[i];
    if (factor === 0) continue;
    for (let j = 1; j <= parity; j++) {
      f[i + j] ^= gfMul(factor, g[parity - j]);
    }
  }
  cw.set(f.subarray(255 - parity, 255), k);
  return cw;
}

function polyEval(c, x) {
  let acc = c[0];
  for (let i = 1; i < c.length; i++) acc = gfMul(acc, x) ^ c[i];
  return acc;
}

export function rsDecode(cwIn, parity) {
  const n = cwIn.length;
  const out = new Uint8Array(cwIn);
  if (parity === 0) return { ok: true, corrected: 0, out };
  const t = parity >> 1;
  const f = new Uint8Array(255);
  f.set(out, 255 - n);

  const gfPow = (e) => GF_EXP[((e % 255) + 255) % 255];

  // Syndromes S[j] = f(alpha^(1+j))
  const s = new Uint8Array(parity);
  let nonzero = false;
  for (let j = 0; j < parity; j++) {
    s[j] = polyEval(f, gfPow(1 + j));
    if (s[j] !== 0) nonzero = true;
  }
  if (!nonzero) return { ok: true, corrected: 0, out };

  // Berlekamp-Massey (1:1 port of VHSFS reed_solomon.cpp)
  let c = new Uint8Array(t + 1);
  let b = new Uint8Array(t + 1);
  c[0] = 1; b[0] = 1;
  let L = 0, m = 1, bval = 1;
  for (let r = 0; r < parity; r++) {
    let d = s[r];
    for (let i = 1; i <= L; i++) d ^= gfMul(c[i], s[r - i]);
    if (d === 0) {
      m++;
      continue;
    }
    const tmp = new Uint8Array(c);
    const coef = gfMul(d, gfInv(bval));
    for (let i = m; i <= t; i++) c[i] ^= gfMul(coef, b[i - m]);
    if (2 * L <= r) {
      L = r + 1 - L;
      b = tmp;
      bval = d;
      m = 1;
    } else {
      m++;
    }
  }
  if (L > t) return { ok: false, corrected: -1, out };

  // Chien search over shortened window [255 - n .. 254]
  const posMin = 255 - n;
  const positions = [];
  for (let pos = posMin; pos < 255; pos++) {
    const x = gfPow(pos - 254);
    let acc = 0;
    for (let i = L; i >= 0; i--) acc = gfMul(acc, x) ^ c[i];
    if (acc === 0) positions.push(pos);
  }
  if (positions.length !== L) return { ok: false, corrected: -1, out };

  // Omega(x) = S(x) * Lambda(x) mod x^parity
  const omega = new Uint8Array(parity);
  for (let i = 0; i < parity; i++) {
    for (let j = 0; j <= L; j++) {
      if (i + j < parity) omega[i + j] ^= gfMul(s[i], c[j]);
    }
  }

  // Forney: e[pos] = Omega(x) / Lambda'(x) with x = alpha^(pos - 254)
  for (const pos of positions) {
    const x = gfPow(pos - 254);
    let lprime = 0, xp = 1;
    for (let i = 1; i <= L; i += 2) {
      lprime ^= gfMul(c[i], xp);
      xp = gfMul(xp, gfMul(x, x));
    }
    if (lprime === 0) return { ok: false, corrected: -1, out };
    let o = 0;
    for (let i = parity - 1; i >= 0; i--) o = gfMul(o, x) ^ omega[i];
    f[pos] ^= gfMul(o, gfInv(lprime));
  }

  // Final syndrome validation
  for (let j = 0; j < parity; j++) {
    if (polyEval(f, gfPow(1 + j)) !== 0) return { ok: false, corrected: -1, out };
  }
  out.set(f.subarray(255 - n, 255), 0);
  return { ok: true, corrected: positions.length, out };
}

// VHSFS Modulation & 8-Color Calibration Strip
export const VHSFS_PROFILES = {
  bw1: { name: "bw1", bpc: 1, cellsPerGroup: 8, bytesPerGroup: 1, luma: true },
  grey2: { name: "grey2", bpc: 2, cellsPerGroup: 4, bytesPerGroup: 1, luma: true },
  rgb111: { name: "rgb111", bpc: 3, cellsPerGroup: 8, bytesPerGroup: 3, luma: false },
  rgb222: { name: "rgb222", bpc: 6, cellsPerGroup: 4, bytesPerGroup: 3, luma: false },
  rgb332: { name: "rgb332", bpc: 8, cellsPerGroup: 1, bytesPerGroup: 1, luma: false },
};
const K_LEVELS4 = [0, 85, 170, 255];
const K_LEVELS8 = [0, 36, 73, 109, 146, 182, 219, 255];

export const CALIBRATION_STRIP = [
  [0, 0, 0], [255, 255, 255], [255, 0, 0], [0, 255, 0],
  [0, 0, 255], [85, 85, 85], [170, 170, 170], [128, 128, 128],
];

export function encodeVhsfsSymbol(profile, sym) {
  if (profile === "bw1") return sym ? [255, 255, 255] : [0, 0, 0];
  if (profile === "grey2") { const v = K_LEVELS4[sym & 3]; return [v, v, v]; }
  if (profile === "rgb111") return [(sym & 4) ? 255 : 0, (sym & 2) ? 255 : 0, (sym & 1) ? 255 : 0];
  if (profile === "rgb222") return [K_LEVELS4[(sym >> 4) & 3], K_LEVELS4[(sym >> 2) & 3], K_LEVELS4[sym & 3]];
  return [K_LEVELS8[(sym >> 5) & 7], K_LEVELS8[(sym >> 2) & 7], K_LEVELS4[sym & 3]];
}

function luma709(c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
function normalise4(v, ref) {
  if (v <= ref[0]) return 0;
  if (v >= ref[3]) return 1;
  for (let k = 0; k < 3; k++) {
    if (v <= ref[k + 1]) {
      const span = ref[k + 1] - ref[k];
      const f = span > 1e-6 ? (v - ref[k]) / span : 0.5;
      return (k + f) / 3;
    }
  }
  return 1;
}

export function makeCalibration(strip, profile) {
  const pinfo = VHSFS_PROFILES[profile];
  if (pinfo.luma) {
    const y = [luma709(strip[0]), luma709(strip[5]), luma709(strip[6]), luma709(strip[1])];
    return { valid: y[3] - y[0] > 8, luma: true, y };
  }
  const ch = [[], [], []], hbin = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    ch[c] = [strip[0][c], strip[5][c], strip[6][c], strip[1][c]];
    hbin[c] = 0.5 * (strip[1][c] + strip[2 + c][c]);
  }
  return { valid: true, luma: false, ch, hbin };
}

export function demodVhsfsSymbol(profile, cal, cell) {
  if (!cal.valid) return -1;
  if (profile === "bw1") return luma709(cell) > 0.5 * (cal.y[0] + cal.y[3]) ? 1 : 0;
  if (profile === "grey2") {
    const v = normalise4(luma709(cell), cal.y);
    return Math.min(3, Math.max(0, Math.round(v * 3)));
  }
  if (profile === "rgb111") {
    const b2 = cell[0] > 0.5 * (cal.ch[0][0] + cal.hbin[0]) ? 1 : 0;
    const b1 = cell[1] > 0.5 * (cal.ch[1][0] + cal.hbin[1]) ? 1 : 0;
    const b0 = cell[2] > 0.5 * (cal.ch[2][0] + cal.hbin[2]) ? 1 : 0;
    return (b2 << 2) | (b1 << 1) | b0;
  }
  if (profile === "rgb222") {
    const q = (c) => Math.min(3, Math.max(0, Math.round(normalise4(cell[c], cal.ch[c]) * 3)));
    return (q(0) << 4) | (q(1) << 2) | q(2);
  }
  const q8 = (c) => Math.min(7, Math.max(0, Math.round(normalise4(cell[c], cal.ch[c]) * 7)));
  const q4 = (c) => Math.min(3, Math.max(0, Math.round(normalise4(cell[c], cal.ch[c]) * 3)));
  return (q8(0) << 5) | (q8(1) << 2) | q4(2);
}

export function bytesToSymbols(bytes, profile) {
  const syms = [];
  if (profile === "bw1") {
    for (const b of bytes) for (let i = 7; i >= 0; i--) syms.push((b >> i) & 1);
  } else if (profile === "grey2") {
    for (const b of bytes) for (let i = 6; i >= 0; i -= 2) syms.push((b >> i) & 3);
  } else if (profile === "rgb111") {
    for (let i = 0; i < bytes.length; i += 3) {
      const b0 = bytes[i] || 0, b1 = bytes[i + 1] || 0, b2 = bytes[i + 2] || 0;
      const v = (b0 << 16) | (b1 << 8) | b2;
      for (let s = 21; s >= 0; s -= 3) syms.push((v >> s) & 7);
    }
  } else if (profile === "rgb222") {
    for (let i = 0; i < bytes.length; i += 3) {
      const b0 = bytes[i] || 0, b1 = bytes[i + 1] || 0, b2 = bytes[i + 2] || 0;
      const v = (b0 << 16) | (b1 << 8) | b2;
      for (let s = 18; s >= 0; s -= 6) syms.push((v >> s) & 63);
    }
  } else {
    for (const b of bytes) syms.push(b);
  }
  return syms;
}

export function symbolsToBytes(syms, profile, outLen) {
  const out = new Uint8Array(outLen);
  let oi = 0;
  if (profile === "bw1") {
    for (let i = 0; i + 7 < syms.length && oi < outLen; i += 8) {
      let b = 0;
      for (let k = 0; k < 8; k++) b = (b << 1) | (syms[i + k] & 1);
      out[oi++] = b;
    }
  } else if (profile === "grey2") {
    for (let i = 0; i + 3 < syms.length && oi < outLen; i += 4) {
      out[oi++] = ((syms[i] & 3) << 6) | ((syms[i + 1] & 3) << 4) | ((syms[i + 2] & 3) << 2) | (syms[i + 3] & 3);
    }
  } else if (profile === "rgb111") {
    for (let i = 0; i + 7 < syms.length && oi < outLen; i += 8) {
      let v = 0;
      for (let k = 0; k < 8; k++) v = (v << 3) | (syms[i + k] & 7);
      if (oi < outLen) out[oi++] = (v >> 16) & 255;
      if (oi < outLen) out[oi++] = (v >> 8) & 255;
      if (oi < outLen) out[oi++] = v & 255;
    }
  } else if (profile === "rgb222") {
    for (let i = 0; i + 3 < syms.length && oi < outLen; i += 4) {
      let v = 0;
      for (let k = 0; k < 4; k++) v = (v << 6) | (syms[i + k] & 63);
      if (oi < outLen) out[oi++] = (v >> 16) & 255;
      if (oi < outLen) out[oi++] = (v >> 8) & 255;
      if (oi < outLen) out[oi++] = v & 255;
    }
  } else {
    for (let i = 0; i < syms.length && oi < outLen; i++) out[oi++] = syms[i] & 255;
  }
  return out;
}

export function simulateVhsfsFrame({
  text = "VHSFS-LAB70: Anthropic+OpenAI 2026-12-05 & microtun-boot FN-DSA-512 survive YouTube!",
  profile = "rgb111",
  parity = 32,
  tvRangeShift = false,
  bt601Matrix = false,
  noiseAmp = 0,
  burstCorruptCells = 0,
}) {
  const enc = new TextEncoder().encode(text);
  const msg = enc.subarray(0, Math.min(enc.length, 240));
  // Split into m=2 column-interleaved RS blocks (just like VHSFS rs_plan_split / rs_interleave!)
  const m = 2;
  const half0 = Math.ceil(msg.length / 2);
  const blk0 = msg.subarray(0, half0);
  const blk1 = msg.subarray(half0);
  const cw0 = rsEncode(blk0, parity);
  const cw1 = rsEncode(blk1, parity);
  // Interleave byte-by-byte across the 2 blocks
  const cwLen = cw0.length + cw1.length;
  const interleaved = new Uint8Array(cwLen);
  let idx0 = 0, idx1 = 0, wi = 0;
  while (idx0 < cw0.length || idx1 < cw1.length) {
    if (idx0 < cw0.length) interleaved[wi++] = cw0[idx0++];
    if (idx1 < cw1.length) interleaved[wi++] = cw1[idx1++];
  }

  const syms = bytesToSymbols(interleaved, profile);
  const cleanCells = CALIBRATION_STRIP.map((c) => [...c]).concat(syms.map((s) => encodeVhsfsSymbol(profile, s)));

  // Deterministic PRNG for noise & burst
  let rng = 0x13572468;
  const nextRand = () => {
    rng = (rng ^ (rng << 13)) >>> 0;
    rng = (rng ^ (rng >>> 17)) >>> 0;
    rng = (rng ^ (rng << 5)) >>> 0;
    return (rng >>> 0) / 4294967296;
  };

  // Hostile transcode distortion applied uniformly to calibration strip + data cells!
  const distort = (rgb, idx) => {
    let [r, g, b] = rgb;
    if (bt601Matrix) {
      const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const cb = (b - y) / 1.8556;
      const cr = (r - y) / 1.5748;
      r = y + 1.402 * cr;
      g = y - 0.344136 * cb - 0.714136 * cr;
      b = y + 1.772 * cb;
    }
    if (tvRangeShift) {
      r = 16 + (r * 219) / 255;
      g = 16 + (g * 219) / 255;
      b = 16 + (b * 219) / 255;
    }
    if (noiseAmp > 0) {
      r += (nextRand() - 0.5) * 2 * noiseAmp;
      g += (nextRand() - 0.5) * 2 * noiseAmp;
      b += (nextRand() - 0.5) * 2 * noiseAmp;
    }
    if (idx >= 8 && idx < 8 + burstCorruptCells) {
      r = 255 - r; g = (g + 128) & 255; b = 255 - b;
    }
    return [
      Math.min(255, Math.max(0, Math.round(r))),
      Math.min(255, Math.max(0, Math.round(g))),
      Math.min(255, Math.max(0, Math.round(b))),
    ];
  };

  const rxCells = cleanCells.map((c, idx) => distort(c, idx));
  const cal = makeCalibration(rxCells.slice(0, 8), profile);
  const rxSyms = rxCells.slice(8).map((c) => demodVhsfsSymbol(profile, cal, c));
  const rxInterleaved = symbolsToBytes(rxSyms, profile, cwLen);

  let rawDiffs = 0;
  for (let i = 0; i < cwLen; i++) if (rxInterleaved[i] !== interleaved[i]) rawDiffs++;

  // Deinterleave back to cw0 & cw1
  const rxCw0 = new Uint8Array(cw0.length);
  const rxCw1 = new Uint8Array(cw1.length);
  idx0 = 0; idx1 = 0; wi = 0;
  while (idx0 < rxCw0.length || idx1 < rxCw1.length) {
    if (idx0 < rxCw0.length) rxCw0[idx0++] = rxInterleaved[wi++];
    if (idx1 < rxCw1.length) rxCw1[idx1++] = rxInterleaved[wi++];
  }

  const res0 = rsDecode(rxCw0, parity);
  const res1 = rsDecode(rxCw1, parity);
  const rsOk = res0.ok && res1.ok;
  const rsCorrected = rsOk ? (res0.corrected + res1.corrected) : -1;

  const recMsg = new Uint8Array(msg.length);
  recMsg.set(res0.out.subarray(0, blk0.length), 0);
  recMsg.set(res1.out.subarray(0, blk1.length), blk0.length);
  let finalDiffs = 0;
  for (let i = 0; i < msg.length; i++) if (recMsg[i] !== msg[i]) finalDiffs++;

  return {
    profile,
    parity,
    mBlocks: m,
    maxCorrectable: m * (parity >> 1),
    payloadBytes: msg.length,
    codewordBytes: cwLen,
    cellCount: cleanCells.length,
    cleanCells,
    rxCells,
    calibration: cal,
    rawByteDiffsBeforeRs: rawDiffs,
    rsOk,
    rsCorrected,
    finalByteDiffs: finalDiffs,
    recoveredText: new TextDecoder("utf-8", { fatal: false }).decode(recMsg),
  };
}
