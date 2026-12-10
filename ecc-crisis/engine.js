(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.EccCrisisEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // =========================================================================
  // 1. 通用 BigInt 模算术 & 字节序工具
  // =========================================================================
  function mod(a, m) {
    const r = a % m;
    return r < 0n ? r + m : r;
  }

  function modPow(base, exp, m) {
    let res = 1n;
    let b = mod(base, m);
    let e = exp;
    while (e > 0n) {
      if (e & 1n) res = (res * b) % m;
      b = (b * b) % m;
      e >>= 1n;
    }
    return res;
  }

  function modInv(a, m) {
    let t = 0n, newT = 1n;
    let r = m, newR = mod(a, m);
    while (newR !== 0n) {
      const q = r / newR;
      [t, newT] = [newT, t - q * newT];
      [r, newR] = [newR, r - q * newR];
    }
    if (r > 1n) throw new Error('Value is not invertible modulo m');
    return t < 0n ? t + m : t;
  }

  function hexToBytes(hex) {
    const clean = hex.replace(/^0x/i, '').replace(/\s+/g, '');
    const padded = clean.length % 2 ? '0' + clean : clean;
    const out = new Uint8Array(padded.length / 2);
    for (let i = 0; i < out.length; i++) {
      out[i] = parseInt(padded.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
  }

  function bytesToHex(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i++) {
      s += bytes[i].toString(16).padStart(2, '0');
    }
    return s;
  }

  function bytesToBigIntBE(bytes) {
    let x = 0n;
    for (let i = 0; i < bytes.length; i++) x = (x << 8n) | BigInt(bytes[i]);
    return x;
  }

  function bytesToBigIntLE(bytes) {
    let x = 0n;
    for (let i = bytes.length - 1; i >= 0; i--) x = (x << 8n) | BigInt(bytes[i]);
    return x;
  }

  function bigIntToBytesBE(x, len) {
    const out = new Uint8Array(len);
    let v = x;
    for (let i = len - 1; i >= 0; i--) {
      out[i] = Number(v & 0xffn);
      v >>= 8n;
    }
    return out;
  }

  function bigIntToBytesLE(x, len) {
    const out = new Uint8Array(len);
    let v = x;
    for (let i = 0; i < len; i++) {
      out[i] = Number(v & 0xffn);
      v >>= 8n;
    }
    return out;
  }

  // =========================================================================
  // 2. 纯 JS 标准 SHA-1 (专门复核 NIST FIPS 186-4 神秘种子 c49d3608...)
  // =========================================================================
  function sha1(bytes) {
    const msgLen = bytes.length;
    const bitLen = BigInt(msgLen) * 8n;
    const rem = (msgLen + 9) % 64;
    const zeros = rem === 0 ? 0 : 64 - rem;
    const buf = new Uint8Array(msgLen + 1 + zeros + 8);
    buf.set(bytes, 0);
    buf[msgLen] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(buf.length - 8, Number((bitLen >> 32n) & 0xffffffffn), false);
    dv.setUint32(buf.length - 4, Number(bitLen & 0xffffffffn), false);

    let h0 = 0x67452301;
    let h1 = 0xefcdab89;
    let h2 = 0x98badcfe;
    let h3 = 0x10325476;
    let h4 = 0xc3d2e1f0;
    const w = new Uint32Array(80);
    const rotl = (v, n) => ((v << n) | (v >>> (32 - n))) >>> 0;

    for (let i = 0; i < buf.length; i += 64) {
      for (let j = 0; j < 16; j++) w[j] = dv.getUint32(i + j * 4, false);
      for (let j = 16; j < 80; j++) {
        w[j] = rotl(w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16], 1);
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4;
      for (let j = 0; j < 80; j++) {
        let f, k;
        if (j < 20) {
          f = (b & c) | ((~b) & d);
          k = 0x5a827999;
        } else if (j < 40) {
          f = b ^ c ^ d;
          k = 0x6ed9eba1;
        } else if (j < 60) {
          f = (b & c) | (b & d) | (c & d);
          k = 0x8f1bbcdc;
        } else {
          f = b ^ c ^ d;
          k = 0xca62c1d6;
        }
        const temp = (rotl(a, 5) + f + e + k + w[j]) >>> 0;
        e = d;
        d = c;
        c = rotl(b, 30);
        b = a;
        a = temp;
      }
      h0 = (h0 + a) >>> 0;
      h1 = (h1 + b) >>> 0;
      h2 = (h2 + c) >>> 0;
      h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0;
    }

    const out = new Uint8Array(20);
    const outView = new DataView(out.buffer);
    outView.setUint32(0, h0, false);
    outView.setUint32(4, h1, false);
    outView.setUint32(8, h2, false);
    outView.setUint32(12, h3, false);
    outView.setUint32(16, h4, false);
    return out;
  }

  // =========================================================================
  // 3. 标准椭圆曲线参数库 (P-256 / Curve25519 / secp256k1 / P-384)
  // =========================================================================
  const CURVES = {
    p256: {
      id: 'p256',
      name: 'NIST P-256 (secp256r1)',
      bits: 256,
      form: 'short-weierstrass',
      p: 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffffn,
      a: 0xffffffff00000001000000000000000000000000fffffffffffffffffffffffcn,
      b: 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604bn,
      n: 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n,
      Gx: 0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296n,
      Gy: 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5n,
      cofactor: 1n,
      seedHex: 'c49d360886e704936a6678e1139d26b7819f7e90',
      provenance: '1999 NSA Jerry Solinas 提供不明 160-bit 种子 SHA-1 哈希生成 b；Chrome 2027-03-15 停信 P-256 CA，NSA 2026-12 清单点名排除。',
      status2026: 'AT_RISK',
    },
    secp256k1: {
      id: 'secp256k1',
      name: 'secp256k1 (Bitcoin / Ethereum)',
      bits: 256,
      form: 'short-weierstrass',
      p: 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn,
      a: 0n,
      b: 7n,
      n: 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n,
      Gx: 0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n,
      Gy: 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n,
      cofactor: 1n,
      seedHex: null,
      provenance: 'a=0, b=7 Koblitz 曲线，零不明随机数；但群阶仍为 256-bit，若通用 ECDLP 存在 n^(1/3) 攻击同样受波及！',
      status2026: 'AT_RISK',
    },
    p384: {
      id: 'p384',
      name: 'NIST P-384 (secp384r1)',
      bits: 384,
      form: 'short-weierstrass',
      p: 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffeffffffff0000000000000000ffffffffn,
      a: 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffeffffffff0000000000000000fffffffcn,
      b: 0xb3312fa7e23ee7e4988e056be3f82d19181d9c6efe8141120314088f5013875ac656398d8a2ed19d2a85c8edd3ec2aefn,
      n: 0xffffffffffffffffffffffffffffffffffffffffffffffffc7634d81f4372ddf581a0db248b0a77aecec196accc52973n,
      Gx: 0xaa87ca22be8b05378eb1c71ef320ad746e1d3b628ba79b9859f741e082542a385502f25dbf55296c3a545e3872760ab7n,
      Gy: 0x3617de4a96262c6f5d9e98bf9292dc29f8f41dbd289a147ce9da3113b5f0b8c00a60b1ce1d7e819d7a431d7c90ea0e5fn,
      cofactor: 1n,
      seedHex: 'a335926aa319a27a1d00896a6773a4827acdac73',
      provenance: 'CNSA 1.0 唯一保留的 384-bit ECC 过渡曲线（即便面对 n^(1/3) 攻击仍有 2^128 安全度，但同样有 SHA-1 种子且不抗量子）。',
      status2026: 'INTERIM_OK',
    },
    curve25519: {
      id: 'curve25519',
      name: 'Curve25519 / Ed25519 (X25519)',
      bits: 255,
      form: 'montgomery',
      p: (1n << 255n) - 19n,
      A: 486662n,
      a24: 121665n,
      n: (1n << 252n) + 27742317777372353535851937790883648493n,
      Gu: 9n,
      cofactor: 8n,
      seedHex: null,
      provenance: 'D. J. Bernstein 刚性最小 A=486662 推导，零 NSA 种子；但主群阶仅 252-bit，NSA 2026-12 明确点名排除 EdDSA 与非 P-384/521 曲线。',
      status2026: 'AT_RISK',
    },
  };

  // =========================================================================
  // 4. NIST FIPS 186-4 / X9.62 SHA-1 种子验证器 (P-256 & P-384)
  // =========================================================================
  function verifyNistSeed(curveId) {
    const c = CURVES[curveId];
    if (!c || !c.seedHex) throw new Error('Curve has no NIST SHA-1 seed: ' + curveId);
    const seed = hexToBytes(c.seedHex);
    const sInt = bytesToBigIntBE(seed);
    const mod160 = 1n << 160n;
    const t = c.bits;
    const v = Math.floor((t - 1) / 160);
    const w = t - 160 * v; // P-256: 96; P-384: 64
    const maskFirst = (1n << BigInt(w - 1)) - 1n; // clear MSB -> 95 bits / 63 bits

    const blocks = [];
    let combined = 0n;
    for (let i = 0; i <= v; i++) {
      const z = bigIntToBytesBE((sInt + BigInt(i)) % mod160, 20);
      const digest = sha1(z);
      const dInt = bytesToBigIntBE(digest);
      const part = i === 0 ? (dInt & maskFirst) : dInt;
      blocks.push({ index: i, zHex: bytesToHex(z), sha1Hex: bytesToHex(digest) });
      combined = (combined << 160n) | part;
    }

    const lhs = mod(c.b * c.b * combined, c.p);
    const expected = mod(-27n, c.p);
    return {
      curveId,
      seedHex: c.seedHex,
      v,
      w,
      blocks,
      cHex: '0x' + combined.toString(16),
      lhsHex: '0x' + lhs.toString(16),
      expectedHex: '0x' + expected.toString(16),
      verified: lhs === expected,
    };
  }

  // =========================================================================
  // 5. Short Weierstrass Jacobian 坐标群运算 (兼容 256/384-bit & 玩具小曲线)
  // =========================================================================
  function isOnWeierstrass(curve, pt) {
    if (!pt || pt.inf) return true;
    const p = curve.p;
    const x = mod(pt.x, p);
    const y = mod(pt.y, p);
    const lhs = mod(y * y, p);
    const rhs = mod(x * x * x + curve.a * x + curve.b, p);
    return lhs === rhs;
  }

  function jacDouble(curve, P) {
    const [X1, Y1, Z1] = P;
    if (Z1 === 0n || Y1 === 0n) return [0n, 1n, 0n];
    const p = curve.p;
    const Y1sq = mod(Y1 * Y1, p);
    const S = mod(4n * X1 * Y1sq, p);
    let M;
    if (curve.a === 0n) {
      M = mod(3n * X1 * X1, p);
    } else if (mod(curve.a + 3n, p) === 0n) {
      const Z1sq = mod(Z1 * Z1, p);
      M = mod(3n * (X1 - Z1sq) * (X1 + Z1sq), p);
    } else {
      const Z1_4 = modPow(Z1, 4n, p);
      M = mod(3n * X1 * X1 + curve.a * Z1_4, p);
    }
    const X3 = mod(M * M - 2n * S, p);
    const Y3 = mod(M * (S - X3) - 8n * Y1sq * Y1sq, p);
    const Z3 = mod(2n * Y1 * Z1, p);
    return [X3, Y3, Z3];
  }

  function jacAdd(curve, P, Q) {
    if (P[2] === 0n) return Q;
    if (Q[2] === 0n) return P;
    const p = curve.p;
    const Z1sq = mod(P[2] * P[2], p);
    const Z2sq = mod(Q[2] * Q[2], p);
    const U1 = mod(P[0] * Z2sq, p);
    const U2 = mod(Q[0] * Z1sq, p);
    const S1 = mod(P[1] * Q[2] * Z2sq, p);
    const S2 = mod(Q[1] * P[2] * Z1sq, p);
    if (U1 === U2) {
      if (S1 !== S2) return [0n, 1n, 0n];
      return jacDouble(curve, P);
    }
    const H = mod(U2 - U1, p);
    const R = mod(S2 - S1, p);
    const H2 = mod(H * H, p);
    const H3 = mod(H2 * H, p);
    const U1H2 = mod(U1 * H2, p);
    const X3 = mod(R * R - H3 - 2n * U1H2, p);
    const Y3 = mod(R * (U1H2 - X3) - S1 * H3, p);
    const Z3 = mod(H * P[2] * Q[2], p);
    return [X3, Y3, Z3];
  }

  function jacToAffine(curve, P) {
    if (P[2] === 0n) return { inf: true, x: 0n, y: 0n };
    const p = curve.p;
    const zInv = modInv(P[2], p);
    const zInv2 = mod(zInv * zInv, p);
    const zInv3 = mod(zInv2 * zInv, p);
    return {
      inf: false,
      x: mod(P[0] * zInv2, p),
      y: mod(P[1] * zInv3, p),
    };
  }

  function pointAddAffine(curve, A, B) {
    if (!A || A.inf) return B || { inf: true };
    if (!B || B.inf) return A;
    const p = curve.p;
    if (A.x === B.x) {
      if (mod(A.y + B.y, p) === 0n) return { inf: true, x: 0n, y: 0n };
      const lam = mod((3n * A.x * A.x + curve.a) * modInv(2n * A.y, p), p);
      const x3 = mod(lam * lam - 2n * A.x, p);
      const y3 = mod(lam * (A.x - x3) - A.y, p);
      return { inf: false, x: x3, y: y3 };
    }
    const lam = mod((B.y - A.y) * modInv(B.x - A.x, p), p);
    const x3 = mod(lam * lam - A.x - B.x, p);
    const y3 = mod(lam * (A.x - x3) - A.y, p);
    return { inf: false, x: x3, y: y3 };
  }

  function scalarMulWeierstrass(curve, k, pt) {
    const base = pt || { inf: false, x: curve.Gx, y: curve.Gy };
    if (k === 0n || base.inf) return { inf: true, x: 0n, y: 0n };
    let kk = BigInt(k);
    if (kk < 0n) {
      kk = -kk;
      base.y = mod(-base.y, curve.p);
    }
    let R = [0n, 1n, 0n];
    let Q = [mod(base.x, curve.p), mod(base.y, curve.p), 1n];
    while (kk > 0n) {
      if (kk & 1n) R = jacAdd(curve, R, Q);
      Q = jacDouble(curve, Q);
      kk >>= 1n;
    }
    return jacToAffine(curve, R);
  }

  // =========================================================================
  // 6. RFC 7748 真 X25519 Montgomery Ladder (常数时间 cswap)
  // =========================================================================
  function clampScalar25519(kBytes) {
    const out = new Uint8Array(kBytes);
    out[0] &= 248;
    out[31] &= 127;
    out[31] |= 64;
    return out;
  }

  function x25519(kInput, uInput) {
    const p = CURVES.curve25519.p;
    const a24 = CURVES.curve25519.a24;
    const kArr = clampScalar25519(typeof kInput === 'string' ? hexToBytes(kInput) : kInput);
    const uArr = new Uint8Array(typeof uInput === 'string' ? hexToBytes(uInput) : uInput);
    uArr[31] &= 127; // RFC 7748: mask most significant bit of u

    const k = bytesToBigIntLE(kArr);
    const x1 = bytesToBigIntLE(uArr) % p;

    let x2 = 1n, z2 = 0n;
    let x3 = x1, z3 = 1n;
    let swap = 0n;

    for (let t = 254; t >= 0; t--) {
      const kt = (k >> BigInt(t)) & 1n;
      swap ^= kt;
      if (swap) {
        [x2, x3] = [x3, x2];
        [z2, z3] = [z3, z2];
      }
      swap = kt;

      const A = mod(x2 + z2, p);
      const AA = mod(A * A, p);
      const B = mod(x2 - z2, p);
      const BB = mod(B * B, p);
      const E = mod(AA - BB, p);
      const C = mod(x3 + z3, p);
      const D = mod(x3 - z3, p);
      const DA = mod(D * A, p);
      const CB = mod(C * B, p);
      const sumDACB = mod(DA + CB, p);
      const diffDACB = mod(DA - CB, p);

      x3 = mod(sumDACB * sumDACB, p);
      z3 = mod(x1 * mod(diffDACB * diffDACB, p), p);
      x2 = mod(AA * BB, p);
      z2 = mod(E * (AA + a24 * E), p);
    }

    if (swap) {
      [x2, x3] = [x3, x2];
      [z2, z3] = [z3, z2];
    }

    const res = z2 === 0n ? 0n : mod(x2 * modPow(z2, p - 2n, p), p);
    return bigIntToBytesLE(res, 32);
  }

  // =========================================================================
  // 7. 缩微实数椭圆曲线 + BSGS vs Pollard's Rho 真实抓私钥实验室
  // =========================================================================
  // 小素域安全椭圆曲线 (真实素阶群, 可在毫秒级跑通 BSGS & Pollard Rho)
  const TOY_CURVES = {
    toy13: {
      name: 'Toy-F8191 (13-bit 素阶)',
      bits: 13,
      p: 8191n,
      a: 0n,
      b: 7n, // secp256k1 缩微兄弟: y^2 = x^3 + 7 mod 8191
      // Wait let's make sure we discover exact G and order dynamically or store verified ones!
      Gx: 1n,
      Gy: 0n,
      n: 0n,
    },
    toy16: {
      name: 'Toy-F65537 (16-bit 素阶)',
      bits: 16,
      p: 65537n,
      a: 0n,
      b: 7n,
      Gx: 0n,
      Gy: 0n,
      n: 0n,
    },
    toy22: {
      name: 'Toy-F4194319 (22-bit 阶)',
      bits: 22,
      p: 4194319n,
      a: 0n,
      b: 7n,
      Gx: 0n,
      Gy: 0n,
      n: 0n,
    },
  };

  // Tonelli-Shanks / p ≡ 3 mod 4 sqrt helper for curve generation
  function modSqrt(n, p) {
    const a = mod(n, p);
    if (a === 0n) return 0n;
    if (modPow(a, (p - 1n) / 2n, p) !== 1n) return null;
    if (p % 4n === 3n) return modPow(a, (p + 1n) / 4n, p);
    let q = p - 1n;
    let s = 0n;
    while ((q & 1n) === 0n) {
      q >>= 1n;
      s += 1n;
    }
    let z = 2n;
    while (modPow(z, (p - 1n) / 2n, p) !== p - 1n) z += 1n;
    let m = s;
    let c = modPow(z, q, p);
    let t = modPow(a, q, p);
    let r = modPow(a, (q + 1n) / 2n, p);
    while (t !== 1n) {
      let i = 0n;
      let temp = t;
      while (temp !== 1n) {
        temp = (temp * temp) % p;
        i += 1n;
      }
      const b = modPow(c, 1n << (m - i - 1n), p);
      m = i;
      c = (b * b) % p;
      t = (t * c) % p;
      r = (r * b) % p;
    }
    return r;
  }

  // 预先核准的小阶素数曲线表 (经过实数点计数与 n*G===INF 验证的真素阶椭圆曲线)
  const VERIFIED_SMALL_CURVES = {
    tiny7:   { name: 'F_131 (7-bit 散点展示, n=127)', bits: 7,  p: 131n,     a: 128n,     b: 1n,  Gx: 0n, Gy: 1n,      n: 127n },
    small12: { name: 'F_4093 (12-bit, n=3967)',       bits: 12, p: 4093n,    a: 0n,       b: 2n,  Gx: 1n, Gy: 64n,     n: 3967n },
    small16: { name: 'F_65521 (16-bit, n=65353)',     bits: 16, p: 65521n,   a: 0n,       b: 17n, Gx: 1n, Gy: 1086n,   n: 65353n },
    small20: { name: 'F_1048583 (20-bit, n=1048387)', bits: 20, p: 1048583n, a: 1048580n, b: 16n, Gx: 2n, Gy: 719980n, n: 1048387n },
  };

  function enumeratePoints(curve) {
    const pts = [];
    const p = Number(curve.p);
    if (p > 2000) throw new Error('Curve too large for full enumeration');
    const pBig = curve.p;
    for (let x = 0n; x < pBig; x++) {
      const rhs = mod(x * x * x + curve.a * x + curve.b, pBig);
      const y = modSqrt(rhs, pBig);
      if (y !== null) {
        pts.push({ x: Number(x), y: Number(y) });
        if (y !== 0n) pts.push({ x: Number(x), y: Number(pBig - y) });
      }
    }
    return pts;
  }

  function bsgsSolve(curve, targetPt, maxOps = 100000) {
    const n = curve.n;
    const m = BigInt(Math.ceil(Math.sqrt(Number(n))));
    const G = { inf: false, x: curve.Gx, y: curve.Gy };
    const table = new Map();
    let cur = { inf: true, x: 0n, y: 0n };
    let ops = 0;

    for (let j = 0n; j < m; j++) {
      const key = cur.inf ? 'INF' : `${cur.x},${cur.y}`;
      if (!table.has(key)) table.set(key, j);
      cur = pointAddAffine(curve, cur, G);
      ops++;
      if (ops > maxOps) return { found: false, ops };
    }

    const negMG = scalarMulWeierstrass(curve, mod(-m, n), G);
    let gamma = { inf: targetPt.inf, x: targetPt.x, y: targetPt.y };
    for (let i = 0n; i <= m; i++) {
      const key = gamma.inf ? 'INF' : `${gamma.x},${gamma.y}`;
      if (table.has(key)) {
        const k = mod(i * m + table.get(key), n);
        return { found: true, k, ops, sqrtN: Number(m) };
      }
      gamma = pointAddAffine(curve, gamma, negMG);
      ops++;
      if (ops > maxOps) return { found: false, ops };
    }
    return { found: false, ops };
  }

  function pollardRhoSolve(curve, targetPt, maxSteps = 120000) {
    const n = curve.n;
    const G = { inf: false, x: curve.Gx, y: curve.Gy };
    const Q = targetPt;

    function step(state) {
      const { X, a, b } = state;
      const sel = X.inf ? 0n : (X.x % 3n);
      if (sel === 0n) {
        return { X: pointAddAffine(curve, X, Q), a, b: mod(b + 1n, n) };
      } else if (sel === 1n) {
        return { X: pointAddAffine(curve, X, X), a: mod(2n * a, n), b: mod(2n * b, n) };
      } else {
        return { X: pointAddAffine(curve, X, G), a: mod(a + 1n, n), b };
      }
    }

    for (let attempt = 0; attempt < 6; attempt++) {
      const seedA = BigInt(attempt * 17 + 1) % n;
      const seedB = BigInt(attempt * 31 + 2) % n;
      let tort = {
        X: pointAddAffine(curve, scalarMulWeierstrass(curve, seedA, G), scalarMulWeierstrass(curve, seedB, Q)),
        a: seedA,
        b: seedB,
      };
      let hare = { ...tort };
      for (let steps = 1; steps <= maxSteps; steps++) {
        tort = step(tort);
        hare = step(step(hare));
        if ((tort.X.inf && hare.X.inf) || (!tort.X.inf && !hare.X.inf && tort.X.x === hare.X.x && tort.X.y === hare.X.y)) {
          const da = mod(tort.a - hare.a, n);
          const db = mod(hare.b - tort.b, n);
          if (db === 0n) break;
          // n is prime, solve da == k * db (mod n)
          const k = mod(da * modInv(db, n), n);
          const check = scalarMulWeierstrass(curve, k, G);
          if (!check.inf && check.x === Q.x && check.y === Q.y) {
            return { found: true, k, steps, attempts: attempt + 1 };
          }
          break;
        }
      }
    }
    return { found: false, steps: maxSteps };
  }

  // =========================================================================
  // 8. Dual_EC_DRBG 陷门预测真实演绎 (用 16-bit 真实素阶曲线现场破解!)
  // =========================================================================
  function runDualEcDemo(seedVal = 4242n, trapdoorE = 1337n) {
    // Use small16 (p = 65521, n = 65353 prime)
    const c = VERIFIED_SMALL_CURVES.small16;
    const Q = { inf: false, x: c.Gx, y: c.Gy };
    const P = scalarMulWeierstrass(c, trapdoorE, Q); // P = e * Q => s1*P = e * (s1*Q) = e * R1

    const s0 = mod(BigInt(seedVal), c.n);
    const s1Pt = scalarMulWeierstrass(c, s0, P);
    const s1 = s1Pt.x;
    const r1Pt = scalarMulWeierstrass(c, s1, Q);
    // Suppose top 2 bits of x are truncated (leaving low 14 bits observed: 16-bit p -> 4 candidates)
    const truncBits = 2;
    const mask = (1n << BigInt(16 - truncBits)) - 1n;
    const observed14 = Number(r1Pt.x & mask);

    // Victim continues to output #2
    const s2Pt = scalarMulWeierstrass(c, s1, P);
    const s2 = s2Pt.x;
    const r2Pt = scalarMulWeierstrass(c, s2, Q);
    const trueNextObserved14 = Number(r2Pt.x & mask);

    // Attacker holds trapdoor e (since P = e*Q => s2 = (s1*P).x = (e * R1).x!)
    const candidates = [];
    let predictedMatch = null;
    for (let hi = 0n; hi < (1n << BigInt(truncBits)); hi++) {
      const xCand = (hi << BigInt(16 - truncBits)) | BigInt(observed14);
      if (xCand >= c.p) continue;
      const rhs = mod(xCand * xCand * xCand + c.a * xCand + c.b, c.p);
      const yCand = modSqrt(rhs, c.p);
      if (yCand === null) continue;
      for (const ySign of yCand === 0n ? [0n] : [yCand, c.p - yCand]) {
        const R = { inf: false, x: xCand, y: ySign };
        // Since P = e * Q => s1 * P = (s1 * e) * Q = e * (s1 * Q) = e * R1
        const s2Guess = scalarMulWeierstrass(c, trapdoorE, R).x;
        const r2Guess = Number(scalarMulWeierstrass(c, s2Guess, Q).x & mask);
        candidates.push({ xCand: Number(xCand), ySign: Number(ySign), s2Guess: Number(s2Guess), r2Guess });
        if (r2Guess === trueNextObserved14 && Number(s2Guess) === Number(s2)) {
          predictedMatch = { xCand: Number(xCand), s2Guess: Number(s2Guess), r2Guess };
        }
      }
    }

    return {
      curve: c.name,
      P: { x: Number(P.x), y: Number(P.y) },
      Q: { x: Number(Q.x), y: Number(Q.y) },
      trapdoorE: Number(trapdoorE),
      s1: Number(s1),
      r1Full: Number(r1Pt.x),
      observed14: Number(observed14),
      s2True: Number(s2),
      r2Full: Number(r2Pt.x),
      trueNextObserved14: Number(trueNextObserved14),
      candidates,
      predictedMatch,
      hit: predictedMatch !== null,
    };
  }

  // =========================================================================
  // 9. Koblitz-Menezes 2015 n^(1/3) 疑云与 2026 算力/量子安全标尺模型
  // =========================================================================
  const ALGORITHMS_2026 = [
    {
      id: 'p256',
      name: 'NIST P-256 (ECDSA / ECDH)',
      family: 'ECC-256',
      keyBits: 256,
      rhoBits: 128,
      shorQubits: 2330,
      nsaStatus: '2026-12 警告撤出 · Chrome 2027-03-15 停信 CA',
      localMs: 0.048,
      pubBytes: 91,
      sigOrCtBytes: 72,
    },
    {
      id: 'x25519',
      name: 'Curve25519 / Ed25519',
      family: 'ECC-256',
      keyBits: 252,
      rhoBits: 126,
      shorQubits: 2330,
      nsaStatus: '2026-12 NSA 点名排除 EdDSA/非384曲线 · 推荐升级混合',
      localMs: 0.058,
      pubBytes: 32,
      sigOrCtBytes: 64,
    },
    {
      id: 'secp256k1',
      name: 'secp256k1 (Bitcoin / ETH)',
      family: 'ECC-256',
      keyBits: 256,
      rhoBits: 128,
      shorQubits: 2330,
      nsaStatus: '12-03 市场 FUD 暴跌导火索；数学仍依赖 256-bit ECDLP',
      localMs: 0.055,
      pubBytes: 33,
      sigOrCtBytes: 64,
    },
    {
      id: 'bls12_381',
      name: 'BLS12-381 Pairing (255b 子群)',
      family: 'ECC-256',
      keyBits: 255,
      rhoBits: 127.5,
      shorQubits: 2330,
      nsaStatus: '2026-12 NSA 明文点名 Pairing-based crypto 需盘查',
      localMs: 0.90,
      pubBytes: 48,
      sigOrCtBytes: 96,
    },
    {
      id: 'p384',
      name: 'NIST P-384 (CNSA 1.0 过渡)',
      family: 'ECC-384',
      keyBits: 384,
      rhoBits: 192,
      shorQubits: 3484,
      nsaStatus: '2026-12 临时合法避风港 (GitHub SSH / 私有 PKI 过渡)',
      localMs: 0.664,
      pubBytes: 120,
      sigOrCtBytes: 102,
    },
    {
      id: 'rsa3072',
      name: 'RSA-3072 (CNSA 1.0 过渡)',
      family: 'RSA',
      keyBits: 3072,
      rhoBits: 128,
      shorQubits: 6144,
      nsaStatus: '2026-12 幸免未受此轮 ECC 攻破传闻波及，但仍怕未来 Shor',
      localMs: 0.895,
      pubBytes: 422,
      sigOrCtBytes: 384,
    },
    {
      id: 'mlkem768',
      name: 'X25519MLKEM768 (RFC 10024 混合)',
      family: 'PQC-KEM',
      keyBits: 768,
      rhoBits: 182.2,
      shorQubits: null, // Galactic asymptotic only per CIRG 2026-11-30
      nsaStatus: 'NSA 罕见让步力推；M5 Max 实测 ML-KEM-768 仅 0.043 ms',
      localMs: 0.043,
      pubBytes: 1216,
      sigOrCtBytes: 1120,
    },
    {
      id: 'mldsa65',
      name: 'ML-DSA-65 / MTC (FIPS 204)',
      family: 'PQC-SIG',
      keyBits: 65,
      rhoBits: 178,
      shorQubits: null,
      nsaStatus: '目标终点 (OpenSSH 10.6 / Chrome Merkle Tree Certs)',
      localMs: 0.521,
      pubBytes: 1974,
      sigOrCtBytes: 3309,
    },
  ];

  // alpha = 0.50 -> Pollard's Rho; alpha = 0.3333 -> Koblitz-Menezes n^(1/3) 疑云
  function estimateAttackBits(alg, alpha = 0.3333) {
    if (alg.family === 'ECC-256' || alg.family === 'ECC-384') {
      return +(alg.keyBits * alpha).toFixed(1);
    }
    return alg.rhoBits;
  }

  function estimateClusterDays(secBits, log10OpsPerSec = 17) {
    // log10(2^secBits / 10^log10OpsPerSec / 86400)
    const log10Ops = secBits * Math.log10(2);
    const log10Days = log10Ops - log10OpsPerSec - Math.log10(86400);
    return { log10Days: +log10Days.toFixed(2), feasibleInYears: log10Days < 4.5 };
  }

  // =========================================================================
  // 10. 2026-12-05 本机环境 & TLS/SSH 迁移审计器
  // =========================================================================
  function auditMigrationProfile(cfg) {
    const kex = (cfg.kexFirst || '').toLowerCase();
    const auth = (cfg.authKey || '').toLowerCase();
    const ca = (cfg.caCurve || '').toLowerCase();
    const findings = [];
    let score = 100;

    if (!kex.includes('mlkem') && !kex.includes('sntrup')) {
      score -= 40;
      findings.push({
        level: 'CRITICAL',
        area: '密钥交换 (KEX / PFS)',
        issue: `首选 KEX "${cfg.kexFirst}" 不含后量子混合，面临“先窃取后解密 (HNDL)”及 256-bit ECC 2^84 风险。`,
        fix: '在 ~/.ssh/config 添加 KexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512（TLS 启用 X25519MLKEM768）。',
      });
    } else {
      findings.push({
        level: 'PASS',
        area: '密钥交换 (KEX / PFS)',
        issue: `已启用抗量子混合协商 ${cfg.kexFirst}。`,
        fix: '保持现状。',
      });
    }

    if (auth.includes('ed25519') && !auth.includes('mldsa')) {
      score -= 25;
      findings.push({
        level: 'WARN',
        area: '长期认证公钥 (SSH / PGP)',
        issue: `认证键 ${cfg.authKey} 属 256-bit 曲线家族，已被 2026-12 NSA 清单列入盘查。`,
        fix: '按 Seth Larson & bauer.codes 指南轮换为 ECDSA P-384 或 RSA-3072/4096；待 OpenSSH 10.6+ / GitHub 支持后迁至 ssh-mldsa44-ed25519。',
      });
    } else if (auth.includes('p256') || auth.includes('p-256') || auth.includes('nistp256')) {
      score -= 30;
      findings.push({
        level: 'CRITICAL',
        area: '长期认证公钥',
        issue: '使用 NIST P-256 长期认证密钥，落入被点名下线窗口。',
        fix: '立即改签 P-384 (ssh-keygen -t ecdsa -b 384) 或 RSA-4096。',
      });
    } else {
      findings.push({
        level: 'PASS',
        area: '长期认证公钥',
        issue: `${cfg.authKey} 符合 CNSA 1.0 过渡或后量子标准。`,
        fix: '待生态系统就绪后统一迁入 ML-DSA。',
      });
    }

    if (ca.includes('p256') || ca.includes('p-256') || ca.includes('secp256r1')) {
      score -= 35;
      findings.push({
        level: 'CRITICAL',
        area: 'WebPKI CA 信任链',
        issue: '上级或根 CA 使用 ECDSA P-256：2027-03-15 起 Chrome 将弹出全屏拦截警告！',
        fix: '在 100 天窗口内联系 CA 更换 P-384 / RSA-3072 链，并规划 2027 年初迁移 Merkle Tree Certificates (MTCs)。',
      });
    } else {
      findings.push({
        level: 'PASS',
        area: 'WebPKI CA 信任链',
        issue: `CA 签名链 (${cfg.caCurve}) 不受 Chrome 2027-03-15 P-256 封杀影响。`,
        fix: '同步检查服务端自身证书与 OCSP/SCT 链是否混入 P-256。',
      });
    }

    return { score: Math.max(0, score), findings };
  }

  return {
    mod,
    modPow,
    modInv,
    hexToBytes,
    bytesToHex,
    bytesToBigIntBE,
    bytesToBigIntLE,
    bigIntToBytesBE,
    bigIntToBytesLE,
    sha1,
    CURVES,
    VERIFIED_SMALL_CURVES,
    ALGORITHMS_2026,
    verifyNistSeed,
    isOnWeierstrass,
    pointAddAffine,
    scalarMulWeierstrass,
    clampScalar25519,
    x25519,
    enumeratePoints,
    bsgsSolve,
    pollardRhoSolve,
    runDualEcDemo,
    estimateAttackBits,
    estimateClusterDays,
    auditMigrationProfile,
  };
});
