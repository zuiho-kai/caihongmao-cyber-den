// Pure-JS BigInt Cryptography & WebPKI Audit Engine for Lab 54:
// "BadKeys: WebPKI Weak-Key Hunting (eMudhra d=4, CompleteFTP Wiener, k-Reuse) & Dec 2026 PQC Emergency Lab"
// Zero external dependencies. Verified 1:1 against real eMudhra proof.zip X.509 certs & Node 24 OpenSSL 3.5.8.

export const CURVES = {
  secp384r1: {
    name: 'NIST P-384 (secp384r1)',
    bits: 384,
    hexLen: 96,
    p: 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffeffffffff0000000000000000ffffffffn,
    a: 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffeffffffff0000000000000000fffffffcn,
    b: 0xb3312fa7e23ee7e4988e056be3f82d19181d9c6efe8141120314088f5013875ac656398d8a2ed19d2a85c8edd3ec2aefn,
    n: 0xffffffffffffffffffffffffffffffffffffffffffffffffc7634d81f4372ddf581a0db248b0a77aecec196accc52973n,
    Gx: 0xaa87ca22be8b05378eb1c71ef320ad746e1d3b628ba79b9859f741e082542a385502f25dbf55296c3a545e3872760ab7n,
    Gy: 0x3617de4a96262c6f5d9e98bf9292dc29f8f41dbd289a147ce9da3113b5f0b8c00a60b1ce1d7e819d7a431d7c90ea0e5fn,
  },
  secp256r1: {
    name: 'NIST P-256 (prime256v1)',
    bits: 256,
    hexLen: 64,
    p: 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffffn,
    a: 0xffffffff00000001000000000000000000000000fffffffffffffffffffffffcn,
    b: 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604bn,
    n: 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n,
    Gx: 0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296n,
    Gy: 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5n,
  },
};

export const EMUDHRA_MESSAGE = 'We have a problem here - Wayne';
export const EMUDHRA_MSG_SHA384_HEX = '532ddd4891a3ee0b17c7aa931e3633c41d57c9fbe9a34b207973f754c2b3360262ca12d7939ddcc1d9b3b29944faa390';

export const BORINGSSL_VECTORS = [
  { id: 'BoringSSL-Wycheproof-d2', curve: 'secp384r1', actualD: 2, note: 'Google BoringSSL Wycheproof JWK 测试向量 (d=2)' },
  { id: 'BoringSSL-Wycheproof-d3', curve: 'secp384r1', actualD: 3, note: 'Google BoringSSL Wycheproof JWK 测试向量 (d=3)' },
];

export const EMUDHRA_VECTORS = [
  {
    id: 'EM-OV-TLS-CA-G3C',
    curve: 'secp384r1',
    subject: 'C=US, O=eMudhra Inc, CN=EM OV TLS CA - G3C',
    issuer: 'C=IN, O=eMudhra Technologies Limited, CN=emSign Root TLS CA - G3',
    validFrom: 'Apr 30 15:37:41 2025 GMT',
    validTo: 'Apr 28 18:30:00 2040 GMT',
    serial: '296926C227A3A1526392B19482A504',
    fingerprint256: 'CB:6E:15:16:5A:C8:02:E9:B3:F9:93:F1:6C:25:D4:1F:4E:81:C2:1E:BD:E7:1A:E1:B0:12:AC:00:BF:9C:7C:3F',
    actualD: 4,
    xHex: '138251cd52ac9298c1c8aad977321deb97e709bd0b4ca0aca55dc8ad51dcfc9d1589a1597e3a5120e1efd631c63e1835',
    yHex: 'cacae29869a62e1631e8a28181ab56616dc45d918abc09f3ab0e63cf792aa4dced7387be37bba569549f1c02b270ed67',
    sigHex: '3065023100b8b14f22fbba2f9bb8ff989a343c298bd575f2515ea8874dd6f4e5ee003462133bb6f25633fffe2ec0d816759dff76c2023044d206b4cde3dc2b1351ab4dc291fab959ff801be3b49d52e06dcc3804ab5485a61ea2eb4bec17c7206b3bb469b93ead',
    note: '最小私钥 d=4（仅 2 次倍点 2·(2G)），可签发任意网站 OV TLS 证书至 2040 年',
  },
  {
    id: 'EM-EV-TLS-CA-G3C',
    curve: 'secp384r1',
    subject: 'C=US, O=eMudhra Inc, CN=EM EV TLS CA - G3C',
    issuer: 'C=IN, O=eMudhra Technologies Limited, CN=emSign Root TLS CA - G3',
    validFrom: 'Apr 30 15:39:31 2025 GMT',
    validTo: 'Apr 28 18:30:00 2040 GMT',
    serial: '8009928A64107601AF05FA2F19F109',
    fingerprint256: '43:2E:C2:5F:0D:28:DE:90:06:D9:7B:F7:52:F1:7B:BB:2C:D4:1F:66:99:33:FC:B0:72:D9:A1:14:8D:02:61:F3',
    actualD: 56,
    xHex: '2d56e829a6fb82c64a4697d960af951e9067ae91f926d34306da48a8aaeb7869b6a67e6d27426e0442aa03b36e1988df',
    yHex: 'f636514ee1cf07f5ba4b3ff2a06645ae7d31d5866ad31aa3d246eb0b3177ee99cb7566c516ce74808a668f91f0c47fca',
    sigHex: '3065023100d9ce108223b92dc2f5df0641f0a23be6331b0d07e8c4ec895ce2275aaac286b83aa6fee425f88fee8e01a4860fdecc6a02302d1963101ba3c8c860cebf2a4b8b4d73d3671c2959f9b6d9065fad05d3f04b6c94aa115e6a1aaa107a2f294cad5b4b8f',
    note: '可签发最高信任等级 EV 绿标 TLS 证书（d=56，0x38）',
  },
  {
    id: 'EM-OV-CS-CA-G3B',
    curve: 'secp384r1',
    subject: 'C=NL, O=eMudhra BV, CN=EM OV CS CA - G3B',
    issuer: 'C=IN, O=eMudhra Technologies Limited, CN=emSign Root CS CA - G3',
    validFrom: 'Apr 30 16:08:27 2025 GMT',
    validTo: 'Apr 28 18:30:00 2040 GMT',
    serial: '7818933F8F85B4619A2B35FBA83D0A',
    fingerprint256: '9E:39:DE:28:81:27:3A:CC:22:5A:14:9C:72:BA:3E:0F:51:42:49:63:66:9A:B6:33:EE:1D:C7:DF:5D:B0:67:B4',
    actualD: 66,
    xHex: 'aabb0fb0666acfcf01fad52bfcfd4c2bf2cb3c3497de73950e5819b61fe695098741c8c491439b34a0431caffe5bf9b4',
    yHex: 'c1c8e8ae0001f9f4dc8ad82c59f3639e96cd6c3d4db0cefec26c3d62517b37761372743f8e8add77b10064f2abe5e050',
    sigHex: '30650231008db7947bc6b6982ac9899d96143231d17319bf391df0e12244cb7544d540c93be2369dd6fe281bba7ade0a54f528d3330230055291571c495caa73d7588da83f365f4da820360777413050989270e3e96db856251a664048bc01a74afcc99296d4a8',
    note: '代码签名中级 CA（Code Signing，d=66，0x42）',
  },
  {
    id: 'EM-EV-TLS-CA-G3B',
    curve: 'secp384r1',
    subject: 'C=NL, O=eMudhra BV, CN=EM EV TLS CA - G3B',
    issuer: 'C=IN, O=eMudhra Technologies Limited, CN=emSign Root TLS CA - G3',
    validFrom: 'Apr 30 16:03:31 2025 GMT',
    validTo: 'Apr 28 18:30:00 2040 GMT',
    serial: 'C7C41EFE92D825F05EAE841A4A82C1',
    fingerprint256: 'E7:56:8F:E6:E1:23:31:F4:FD:7D:E6:1D:A4:C7:55:9D:0F:8E:B1:92:A2:18:D4:74:1A:3B:A7:51:84:33:38:38',
    actualD: 115,
    xHex: '25dba85a64d397da0b1052e9ea546e487befea9c9d9d68a0c5eadcfeef75a69bb5d6fc01f42bfbca6eb40bcd64c0767e',
    yHex: '36ffd05d97a813c5aa0c6c9530e79cf5f0866468f13806420aa5c851840b1e252540e790e4b654c3852ed64af1e8657d',
    sigHex: '30660231009691ec22dd8e6575fca1c449f6d7cc0a97f5d5d9b0e94dee9dfb228017fc6845fe4b3ada6722bfbc925130b42cd84a41023100e5f2c8aa839f12a9b402c54819726f3cdb07878b57dc266b394d788bd6a13173d5690ebdca08e20836ec8cb5754b9588',
    note: '欧洲 eMudhra BV EV TLS 中级 CA（d=115，0x73）',
  },
  {
    id: 'EM-OV-TLS-CA-G3B',
    curve: 'secp384r1',
    subject: 'C=NL, O=eMudhra BV, CN=EM OV TLS CA - G3B',
    issuer: 'C=IN, O=eMudhra Technologies Limited, CN=emSign Root TLS CA - G3',
    validFrom: 'Apr 30 16:00:12 2025 GMT',
    validTo: 'Apr 28 18:30:00 2040 GMT',
    serial: '6CADA367FB1C100088120EA202D568',
    fingerprint256: '98:B8:96:62:5C:0C:23:0A:DE:EC:3E:B2:CF:6A:AD:50:01:EC:F9:15:6A:68:64:4E:82:37:4C:E5:83:3B:C2:5B',
    actualD: 155,
    xHex: '73897aa0eb3cfdca8b12402ffaf0abc4e1212baf8dee778ac9ee2d6db83fac280c5e05638ae7a2acd71c322a8e361cde',
    yHex: 'b9f69c4302b9dd8d73d1cc6caab2cc0aee4e216ce979dd518a4af4b626e5684cdd658037ed0c854e4cc12f4cf8646d0d',
    sigHex: '30650231009f14eedbdc32d1723ce5469fe09029e844bf9e76d6f220c2d37151b1e33e40b9749a5ba65f4faa67bf4dae99403e0fa8023007bb546767f0be7d07d0b6818568f890a60e5ba2a6bd3cb36b4932154560a8edb8ca597b438c0c62ed4b9d661b69a22d',
    note: '与 DV-TLS-G3B 相差刚好 1（155 vs 156），显露同批次截断生成痕迹',
  },
  {
    id: 'EM-DV-TLS-CA-G3B',
    curve: 'secp384r1',
    subject: 'C=NL, O=eMudhra BV, CN=EM DV TLS CA - G3B',
    issuer: 'C=IN, O=eMudhra Technologies Limited, CN=emSign Root TLS CA - G3',
    validFrom: 'Apr 30 15:54:08 2025 GMT',
    validTo: 'Apr 28 18:30:00 2040 GMT',
    serial: 'A4AEE678F23362B4C0E460B772F214',
    fingerprint256: '42:C4:AC:CD:12:C4:F5:95:97:92:5E:1A:08:A7:A9:01:02:60:85:43:80:93:08:D5:0E:C4:27:E1:18:BA:14:93',
    actualD: 156,
    xHex: 'e79ed9c04a9773c4735e51111da85ac2bd5e64ab374b80e12cbc2038ec1e4f0e3b812fc9859e1e67afb04e2f8bc97f74',
    yHex: '85ba65aa911ee8a4e45b62d5cc03d56be678b3c38cb4dc937ca2460e238453c892935d29d44f91e15606b63ccedab468',
    sigHex: '3066023100bb9a8dcb604f19ea953ebdb92e377a43e8016d79feda12c251da781927e3671dd9188298b0e1301bd6956a6f217c95e0023100afa81efce701d58c2ff799e06d09a89a614ab221ba45f5a6e446916fa57840e58f82f0c6dabaefea9263f8f88a361234',
    note: 'DV TLS 中级 CA（d=156，0x9c），8 张里签发量风险极广',
  },
  {
    id: 'EM-DV-TLS-CA-G3C',
    curve: 'secp384r1',
    subject: 'C=US, O=eMudhra Inc, CN=EM DV TLS CA - G3C',
    issuer: 'C=IN, O=eMudhra Technologies Limited, CN=emSign Root TLS CA - G3',
    validFrom: 'Apr 30 15:35:09 2025 GMT',
    validTo: 'Apr 28 18:30:00 2040 GMT',
    serial: '588B2E3C2BB8CDA13E1A1209254321',
    fingerprint256: '01:64:D7:CE:AE:5B:B9:09:C2:72:AF:15:1F:F4:4B:11:77:AE:9B:47:D9:42:4B:94:F1:D9:55:8C:30:93:4D:19',
    actualD: 230,
    xHex: '3a7a7862c8c44d324ddd69033a6782c0efeefe4055e68a123fa0371ba3bd9194514ee172a433e3630f02bd188037d9e5',
    yHex: '149f9b77db94a281df987b2fea888b74bdfe8fda4c1099ee6ca19566fe3ef0e5f6b09a556ccc8ba50561df1b2a441d01',
    sigHex: '3065023100ff7e920d8f24dc4313657139ab8d52e04628e3e202ccf174f1b6a402128282c834bfbf533a1c87824aa1c4249cad4e20023067d75d179713873606709546f5f0236f187acfe90aef64d787b71f0675a92a8c9d91ca935c63be421a9375cc2288472a',
    note: 'DV TLS US 中级 CA（d=230，0xe6）',
  },
  {
    id: 'EM-OV-CS-CA-G3C',
    curve: 'secp384r1',
    subject: 'C=US, O=eMudhra Inc, CN=EM OV CS CA - G3C',
    issuer: 'C=IN, O=eMudhra Technologies Limited, CN=emSign Root CS CA - G3',
    validFrom: 'Apr 30 16:38:40 2025 GMT',
    validTo: 'Apr 28 18:30:00 2040 GMT',
    serial: '544B7F922C31AE220A4A922916F6E6',
    fingerprint256: '4B:24:60:A4:66:F9:5F:D4:01:13:BC:DC:CA:2C:EB:29:B3:B0:93:92:1D:E4:54:74:DA:7D:F4:88:74:C6:30:B1',
    actualD: 237,
    xHex: 'b9f0e0634702a69ca6aadd443cfd62c41b9ba4b20924697d7974e7691a126fb96afb3e34c2fd3bc5f483061f265dc2a5',
    yHex: '8436347323510436b28f04f3862363067980e2503e02532d6546235a7165a259a1ef496f741b5fdee7787208e4b8faef',
    sigHex: '3065023048a53c6e22c6c725e93e2740723595933c05c133c34f74d41d84ce7adf17243df21f81d2e74f4e00e79259a94478a473023100e5a3879bfc45d397a9f78babe9bb8d01733cb2ad4e01696ac404690590ec79ac7c147a508c6af6a82d578aebdb57fbf1',
    note: '8 张 CA 中最晚一批签发（16:38 UTC，d=237，0xed）',
  },
];

// Core BigInt math
export function mod(v, m) {
  const r = v % m;
  return r >= 0n ? r : r + m;
}

export function modPow(base, exp, m) {
  let res = 1n;
  let b = mod(base, m);
  let e = exp;
  while (e > 0n) {
    if (e & 1n) res = (res * b) % m;
    e >>= 1n;
    if (e > 0n) b = (b * b) % m;
  }
  return res;
}

export function modInv(v, m) {
  let a = mod(v, m);
  if (a === 0n) throw new Error('Zero has no modular inverse');
  let [r0, r1, t0, t1] = [m, a, 0n, 1n];
  while (r1 !== 0n) {
    const q = r0 / r1;
    [r0, r1] = [r1, r0 - q * r1];
    [t0, t1] = [t1, t0 - q * t1];
  }
  if (r0 !== 1n) throw new Error('Not coprime for modInv');
  return mod(t0, m);
}

export function isqrt(n) {
  if (n < 0n) throw new Error('Negative sqrt');
  if (n < 2n) return n;
  let x0 = n >> 1n;
  let x1 = (x0 + n / x0) >> 1n;
  while (x1 < x0) {
    x0 = x1;
    x1 = (x0 + n / x0) >> 1n;
  }
  return x0;
}

export function gcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b !== 0n) {
    [a, b] = [b, a % b];
  }
  return a;
}

// Fast Jacobian Elliptic Curve Arithmetic (a = -3 mod p optimized)
export function jacDouble(P, curve) {
  if (!P || P[2] === 0n || P[1] === 0n) return null;
  const { p } = curve;
  const [X1, Y1, Z1] = P;
  const Z1Z1 = (Z1 * Z1) % p;
  const Y1Y1 = (Y1 * Y1) % p;
  const Y14 = (Y1Y1 * Y1Y1) % p;
  // Since a = p - 3, 3*X1^2 + a*Z1^4 = 3*(X1 - Z1^2)*(X1 + Z1^2)
  const M = (3n * mod((X1 - Z1Z1) * (X1 + Z1Z1), p)) % p;
  const S = (4n * X1 * Y1Y1) % p;
  const X3 = mod(M * M - 2n * S, p);
  const Y3 = mod(M * (S - X3) - 8n * Y14, p);
  const Z3 = (2n * Y1 * Z1) % p;
  return [X3, Y3, Z3];
}

export function jacAddAffine(P, Q, curve) {
  if (!Q) return P;
  if (!P || P[2] === 0n) return [Q[0], Q[1], 1n];
  const { p } = curve;
  const [X1, Y1, Z1] = P;
  const [x2, y2] = Q;
  const Z1Z1 = (Z1 * Z1) % p;
  const U2 = (x2 * Z1Z1) % p;
  const S2 = (y2 * Z1 * Z1Z1) % p;
  if (X1 === U2) {
    if (Y1 === S2) return jacDouble(P, curve);
    return null;
  }
  const H = mod(U2 - X1, p);
  const HH = (H * H) % p;
  const HHH = (H * HH) % p;
  const R = mod(S2 - Y1, p);
  const V = (X1 * HH) % p;
  const X3 = mod(R * R - HHH - 2n * V, p);
  const Y3 = mod(R * (V - X3) - Y1 * HHH, p);
  const Z3 = (Z1 * H) % p;
  return [X3, Y3, Z3];
}

export function jacAdd(P, Q, curve) {
  if (!P || P[2] === 0n) return Q;
  if (!Q || Q[2] === 0n) return P;
  if (Q[2] === 1n) return jacAddAffine(P, [Q[0], Q[1]], curve);
  const { p } = curve;
  const [X1, Y1, Z1] = P;
  const [X2, Y2, Z2] = Q;
  const Z1Z1 = (Z1 * Z1) % p;
  const Z2Z2 = (Z2 * Z2) % p;
  const U1 = (X1 * Z2Z2) % p;
  const U2 = (X2 * Z1Z1) % p;
  const S1 = (Y1 * Z2 * Z2Z2) % p;
  const S2 = (Y2 * Z1 * Z1Z1) % p;
  if (U1 === U2) {
    if (S1 === S2) return jacDouble(P, curve);
    return null;
  }
  const H = mod(U2 - U1, p);
  const R = mod(S2 - S1, p);
  const HH = (H * H) % p;
  const HHH = (H * HH) % p;
  const V = (U1 * HH) % p;
  const X3 = mod(R * R - HHH - 2n * V, p);
  const Y3 = mod(R * (V - X3) - S1 * HHH, p);
  const Z3 = (Z1 * Z2 % p) * H % p;
  return [X3, Y3, Z3];
}

export function jacToAffine(P, curve) {
  if (!P || P[2] === 0n) return null;
  const { p } = curve;
  const zInv = modInv(P[2], p);
  const zInv2 = (zInv * zInv) % p;
  const zInv3 = (zInv2 * zInv) % p;
  return [(P[0] * zInv2) % p, (P[1] * zInv3) % p];
}

// Montgomery batch affine conversion for Jacobian points (only 1 modInv total!)
export function batchJacToAffine(points, curve) {
  const { p } = curve;
  const n = points.length;
  const validIdx = [];
  for (let i = 0; i < n; i++) {
    if (points[i] && points[i][2] !== 0n) validIdx.push(i);
  }
  const res = new Array(n).fill(null);
  if (validIdx.length === 0) return res;

  const prefix = new Array(validIdx.length);
  let acc = 1n;
  for (let k = 0; k < validIdx.length; k++) {
    acc = (acc * points[validIdx[k]][2]) % p;
    prefix[k] = acc;
  }
  let invAcc = modInv(acc, p);
  for (let k = validIdx.length - 1; k >= 0; k--) {
    const idx = validIdx[k];
    const [X, Y, Z] = points[idx];
    const prev = k > 0 ? prefix[k - 1] : 1n;
    const zInv = (invAcc * prev) % p;
    invAcc = (invAcc * Z) % p;
    const zInv2 = (zInv * zInv) % p;
    const zInv3 = (zInv2 * zInv) % p;
    res[idx] = [(X * zInv2) % p, (Y * zInv3) % p];
  }
  return res;
}

export function ecMul(curveName, k, basePoint = null) {
  const curve = CURVES[curveName];
  const B = basePoint || [curve.Gx, curve.Gy];
  let scalar = mod(BigInt(k), curve.n);
  if (scalar === 0n) return null;
  let R = null;
  let Q = [B[0], B[1], 1n];
  while (scalar > 0n) {
    if (scalar & 1n) R = jacAdd(R, Q, curve);
    scalar >>= 1n;
    if (scalar > 0n) Q = jacDouble(Q, curve);
  }
  return jacToAffine(R, curve);
}

export function pointToHex(curveName, pt) {
  const len = CURVES[curveName].hexLen;
  return {
    xHex: pt[0].toString(16).padStart(len, '0'),
    yHex: pt[1].toString(16).padStart(len, '0'),
  };
}

export function parseDerEcdsaSig(sigHex) {
  const bytes = sigHex.match(/.{2}/g).map((b) => parseInt(b, 16));
  if (bytes[0] !== 0x30) throw new Error('Invalid DER sequence');
  let idx = 2;
  if (bytes[1] & 0x80) idx += bytes[1] & 0x7f;
  if (bytes[idx] !== 0x02) throw new Error('Expected integer r');
  const rLen = bytes[idx + 1];
  const rBytes = bytes.slice(idx + 2, idx + 2 + rLen);
  idx += 2 + rLen;
  if (bytes[idx] !== 0x02) throw new Error('Expected integer s');
  const sLen = bytes[idx + 1];
  const sBytes = bytes.slice(idx + 2, idx + 2 + sLen);
  const toBig = (arr) => BigInt('0x' + arr.map((x) => x.toString(16).padStart(2, '0')).join(''));
  return { r: toBig(rBytes), s: toBig(sBytes) };
}

export function ecdsaVerifyHash(curveName, pubPoint, zHexOrBig, sigHex) {
  const curve = CURVES[curveName];
  const { n } = curve;
  const { r, s } = parseDerEcdsaSig(sigHex);
  if (r <= 0n || r >= n || s <= 0n || s >= n) return false;
  const z = typeof zHexOrBig === 'bigint' ? zHexOrBig : BigInt('0x' + zHexOrBig);
  const w = modInv(s, n);
  const u1 = (z * w) % n;
  const u2 = (r * w) % n;
  const P1 = ecMul(curveName, u1);
  const P2 = ecMul(curveName, u2, pubPoint);
  const sum = jacToAffine(jacAdd(P1 ? [P1[0], P1[1], 1n] : null, P2 ? [P2[0], P2[1], 1n] : null, curve), curve);
  if (!sum) return false;
  return sum[0] % n === r;
}

// Baby-Step Giant-Step (Bleichenbacher / paranoid_crypto style) with Montgomery batching
export function bsgsCrack(curveName, targetPoint, bound = 65536) {
  const t0 = performance.now();
  const curve = CURVES[curveName];
  const { p } = curve;
  const m = Math.ceil(Math.sqrt(bound));
  const G = [curve.Gx, curve.Gy];

  // 1. Build Baby Steps: 0*G .. (m-1)*G in Jacobian, then batch convert
  const babyJac = new Array(m);
  babyJac[0] = null; // 0*G
  if (m > 1) babyJac[1] = [G[0], G[1], 1n];
  for (let i = 2; i < m; i++) {
    babyJac[i] = jacAddAffine(babyJac[i - 1], G, curve);
  }
  const babyAff = batchJacToAffine(babyJac, curve);
  const table = new Map();
  table.set('INF', 0);
  const babyPointsPreview = [];
  for (let i = 1; i < m; i++) {
    const pt = babyAff[i];
    if (!pt) continue;
    // Key by x-coord to halve checks (then disambiguate sign y vs p-y!)
    const key = pt[0].toString(16);
    if (!table.has(key)) table.set(key, i);
    if (i <= 24 || i === m - 1) {
      babyPointsPreview.push({ i, xTop16: pt[0].toString(16).padStart(curve.hexLen, '0').slice(0, 12), yParity: Number(pt[1] & 1n) });
    }
  }

  // 2. Compute Giant Step stride = -m*G
  const mG = ecMul(curveName, BigInt(m));
  const negMG = [mG[0], mod(p - mG[1], p)];

  // Check j = 0..maxJ in batches of 64 for ultra-fast affine x-lookup
  const maxJ = Math.ceil(bound / m) + 1;
  const batchSize = 64;
  let curJac = [targetPoint[0], targetPoint[1], 1n];
  let foundD = null;
  let matchedJ = null;
  let matchedI = null;
  const giantTrace = [];

  for (let jBase = 0; jBase <= maxJ && foundD === null; jBase += batchSize) {
    const chunk = [];
    const jNums = [];
    for (let b = 0; b < batchSize && jBase + b <= maxJ; b++) {
      chunk.push(curJac);
      jNums.push(jBase + b);
      curJac = jacAddAffine(curJac, negMG, curve);
    }
    const aff = batchJacToAffine(chunk, curve);
    for (let b = 0; b < aff.length; b++) {
      const j = jNums[b];
      const pt = aff[b];
      if (!pt) {
        // Hit point at infinity => target = j * m * G
        foundD = j * m;
        matchedJ = j;
        matchedI = 0;
        giantTrace.push({ j, xTop16: 'INFINITY (0)', hit: true });
        break;
      }
      const xKey = pt[0].toString(16);
      if (j < 12) {
        giantTrace.push({ j, xTop16: xKey.padStart(curve.hexLen, '0').slice(0, 12), hit: table.has(xKey) });
      }
      if (table.has(xKey)) {
        const i = table.get(xKey);
        const babyPt = babyAff[i];
        if (babyPt && babyPt[1] === pt[1]) {
          foundD = j * m + i;
          matchedJ = j;
          matchedI = i;
          if (j >= 12) giantTrace.push({ j, xTop16: xKey.padStart(curve.hexLen, '0').slice(0, 12), hit: true });
          break;
        }
      }
    }
  }

  const elapsedMs = performance.now() - t0;
  return {
    found: foundD !== null,
    d: foundD,
    m,
    bound,
    babyStepsCount: m,
    giantStepsCount: matchedJ !== null ? matchedJ + 1 : maxJ,
    totalOps: m + (matchedJ !== null ? matchedJ + 1 : maxJ),
    matchedI,
    matchedJ,
    babyPointsPreview,
    giantTrace,
    elapsedMs: Math.round(elapsedMs * 100) / 100,
  };
}

export function kangarooEstimates(bound) {
  const sqrtB = Math.sqrt(bound);
  return {
    bound,
    bruteAvgOps: Math.round(bound / 2),
    bsgsOps: Math.ceil(2 * sqrtB),
    bsgsMemEntries: Math.ceil(sqrtB),
    kangarooExpectedOps: Math.round(2.0 * sqrtB),
    kangarooMemEntries: 32, // distinguished points only
  };
}

// ============================================================
// M2: RSA CompleteFTP Swap + Wiener Continued Fractions + Fermat
// ============================================================

const SMALL_PRIMES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n, 43n, 47n, 53n, 59n, 61n, 67n, 71n, 73n, 79n, 83n, 89n, 97n];

export function isProbablePrime(n) {
  if (n < 2n) return false;
  for (const sp of SMALL_PRIMES) {
    if (n === sp) return true;
    if (n % sp === 0n) return false;
  }
  let d = n - 1n;
  let r = 0;
  while ((d & 1n) === 0n) {
    d >>= 1n;
    r++;
  }
  const bases = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
  for (const a of bases) {
    if (a >= n) continue;
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    let composite = true;
    for (let i = 1; i < r; i++) {
      x = (x * x) % n;
      if (x === n - 1n) {
        composite = false;
        break;
      }
    }
    if (composite) return false;
  }
  return true;
}

// Deterministic PRNG for reproducible tests + random option for UI
function makeRng(seed) {
  let s = BigInt(seed || Date.now()) & 0xffffffffffffffffn;
  if (s === 0n) s = 0x9e3779b97f4a7c15n;
  return () => {
    s ^= s << 13n;
    s &= 0xffffffffffffffffn;
    s ^= s >> 7n;
    s ^= s << 17n;
    s &= 0xffffffffffffffffn;
    return s;
  };
}

export function randomBitsBigInt(bits, rng) {
  let val = 0n;
  let left = bits;
  while (left > 0) {
    const chunk = Math.min(32, left);
    const r = rng() & ((1n << BigInt(chunk)) - 1n);
    val = (val << BigInt(chunk)) | r;
    left -= chunk;
  }
  // Set top bit & lowest bit (odd)
  val |= 1n << BigInt(bits - 1);
  val |= 1n;
  return val;
}

export function nextPrime(start) {
  let cand = start | 1n;
  while (!isProbablePrime(cand)) cand += 2n;
  return cand;
}

export function generateRsaCase(mode = 'completeftp_swap', totalBits = 256, seed = 20261204) {
  const rng = makeRng(seed);
  const halfBits = Math.floor(totalBits / 2);
  let p = nextPrime(randomBitsBigInt(halfBits, rng));
  let q;
  if (mode === 'fermat_close') {
    // q within ~2^14 of p so Fermat finishes quickly
    const gap = ((rng() & 0x3fffn) | 0x200n) * 2n;
    q = nextPrime(p + gap);
  } else {
    do {
      q = nextPrime(randomBitsBigInt(totalBits - halfBits, rng));
    } while (q === p || (p > q ? p - q : q - p) < (1n << BigInt(halfBits - 4)));
    // Ensure Wiener safety range q < p < 2q
    if (p < q) [p, q] = [q, p];
  }
  const N = p * q;
  const phi = (p - 1n) * (q - 1n);

  let e, d, desc;
  if (mode === 'completeftp_swap') {
    // Hanno Boeck discovery: CompleteFTP Linux accidentally set private d = 65537, making e giant!
    d = 65537n;
    while (gcd(d, phi) !== 1n) d += 2n;
    e = modInv(d, phi);
    desc = 'CompleteFTP 公私倒错：d 被误设成 65537，导致公钥指数 e 变成巨型随机数';
  } else if (mode === 'wiener_small_d') {
    const boundBits = Math.max(12, Math.floor(totalBits / 4) - 4);
    d = randomBitsBigInt(boundBits, rng);
    while (gcd(d, phi) !== 1n) d += 2n;
    e = modInv(d, phi);
    desc = `Wiener 小私钥陷阱：d 仅 ${d.toString(2).length} bit (< ⅓ N^¼)`;
  } else if (mode === 'fermat_close') {
    e = 65537n;
    while (gcd(e, phi) !== 1n) e += 2n;
    d = modInv(e, phi);
    desc = `Fermat 邻近素数：|p − q| = ${(p > q ? p - q : q - p).toString()}`;
  } else {
    e = 65537n;
    while (gcd(e, phi) !== 1n) e += 2n;
    d = modInv(e, phi);
    desc = '正常安全 RSA：标准 e=65537，全长随机大 d，随机隔离 p, q';
  }

  return { mode, totalBits, N, e, d, p, q, phi, desc };
}

export function wienerAttack(N, e, maxSteps = 200) {
  const t0 = performance.now();
  let num = e;
  let den = N;
  let kPrev = 0n, kCurr = 1n;
  let dPrev = 1n, dCurr = 0n;
  const trace = [];
  let result = null;

  for (let step = 0; step < maxSteps && den !== 0n; step++) {
    const q = num / den;
    const rem = num % den;
    const kNext = q * kCurr + kPrev;
    const dNext = q * dCurr + dPrev;
    kPrev = kCurr; kCurr = kNext;
    dPrev = dCurr; dCurr = dNext;

    let status = 'skip';
    let phiCand = null;
    if (kCurr > 0n && dCurr > 0n && (e * dCurr - 1n) % kCurr === 0n) {
      phiCand = (e * dCurr - 1n) / kCurr;
      // Solve x^2 - (N - phi + 1)*x + N = 0
      const s = N - phiCand + 1n;
      const disc = s * s - 4n * N;
      if (disc >= 0n) {
        const root = isqrt(disc);
        if (root * root === disc && ((s + root) & 1n) === 0n) {
          const p = (s + root) >> 1n;
          const qFac = (s - root) >> 1n;
          if (p > 1n && qFac > 1n && p * qFac === N) {
            status = 'HIT!';
            trace.push({ step, a: q.toString(), k: kCurr.toString(), d: dCurr.toString(), status });
            // Verify with encryption/decryption roundtrip
            const testMsg = 0x434154n; // "CAT"
            const cipher = modPow(testMsg, e, N);
            const decrypted = modPow(cipher, dCurr, N);
            result = {
              cracked: true,
              convergentIndex: step,
              d: dCurr,
              k: kCurr,
              p,
              q: qFac,
              phi: phiCand,
              verifiedRoundtrip: decrypted === testMsg,
              trace,
              elapsedMs: Math.round((performance.now() - t0) * 100) / 100,
            };
            break;
          }
        }
      }
      status = 'divides, non-square Δ';
    }
    if (step < 24) {
      trace.push({ step, a: q.toString(), k: kCurr.toString(), d: dCurr.toString(), status });
    }
    num = den;
    den = rem;
  }

  return result || {
    cracked: false,
    convergentIndex: null,
    trace,
    elapsedMs: Math.round((performance.now() - t0) * 100) / 100,
  };
}

export function fermatFactor(N, maxSteps = 100000) {
  const t0 = performance.now();
  if ((N & 1n) === 0n) {
    return { cracked: true, steps: 0, p: 2n, q: N / 2n, trace: [], elapsedMs: 0 };
  }
  let a = isqrt(N);
  if (a * a < N) a += 1n;
  const trace = [];
  for (let step = 0; step < maxSteps; step++) {
    const b2 = a * a - N;
    const b = isqrt(b2);
    const hit = b * b === b2;
    if (step < 10 || hit) {
      trace.push({ step, aHex: a.toString(16).slice(0, 14) + '…', b2Top: b2.toString(16).slice(0, 14), hit });
    }
    if (hit) {
      const p = a + b;
      const q = a - b;
      return {
        cracked: true,
        steps: step + 1,
        p,
        q,
        a,
        b,
        trace,
        elapsedMs: Math.round((performance.now() - t0) * 100) / 100,
      };
    }
    a += 1n;
  }
  return { cracked: false, steps: maxSteps, trace, elapsedMs: Math.round((performance.now() - t0) * 100) / 100 };
}

// ============================================================
// M3: ECDSA Nonce k-Reuse Private Key Recovery + Audit + 1.1.1.1 Palindrome
// ============================================================

export function ecdsaSignRaw(curveName, d, z, k) {
  const curve = CURVES[curveName];
  const { n } = curve;
  const kG = ecMul(curveName, k);
  const r = mod(kG[0], n);
  if (r === 0n) throw new Error('r == 0');
  const kInv = modInv(k, n);
  const s = mod(kInv * (BigInt(z) + r * BigInt(d)), n);
  if (s === 0n) throw new Error('s == 0');
  return { r, s };
}

export function recoverKeyFromReusedK(curveName, r, s1, z1, s2, z2) {
  const { n } = CURVES[curveName];
  const sDiff = mod(BigInt(s1) - BigInt(s2), n);
  if (sDiff === 0n) return { cracked: false, reason: 's1 == s2 (signatures identical or same digest)' };
  const zDiff = mod(BigInt(z1) - BigInt(z2), n);
  const kRecovered = mod(zDiff * modInv(sDiff, n), n);
  const dRecovered = mod((BigInt(s1) * kRecovered - BigInt(z1)) * modInv(BigInt(r), n), n);
  const Q = ecMul(curveName, dRecovered);
  return {
    cracked: true,
    kRecovered,
    dRecovered,
    Q,
  };
}

export function simulatePalindromeDns(ipStr) {
  const parts = ipStr.trim().split('.').map((x) => Number(x));
  if (parts.length !== 4 || parts.some((x) => !Number.isInteger(x) || x < 0 || x > 255)) {
    return { valid: false, error: '请输入合法的 IPv4 地址，例如 10.2.0.1 或 1.1.1.1' };
  }
  // Rust std `u32::from(Ipv4Addr)` packs octets in big-endian value: (a<<24)|(b<<16)|(c<<8)|d
  const hostU32 = ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
  // On little-endian x86_64/arm64, writing u32 to D-Bus/memory puts LSB first: [d, c, b, a]
  const leBytes = [parts[3], parts[2], parts[1], parts[0]];
  const nmReadBuggy = leBytes.join('.');
  const isPalindrome = nmReadBuggy === parts.join('.');
  // Fix: `u32::from_ne_bytes(server.octets())` puts bytes [a, b, c, d] in memory!
  const fixedU32 = ((parts[3] << 24) | (parts[2] << 16) | (parts[1] << 8) | parts[0]) >>> 0;
  return {
    valid: true,
    input: parts.join('.'),
    octetsHex: parts.map((x) => x.toString(16).padStart(2, '0').toUpperCase()),
    hostU32Hex: '0x' + hostU32.toString(16).padStart(8, '0').toUpperCase(),
    leBytesHex: leBytes.map((x) => x.toString(16).padStart(2, '0').toUpperCase()),
    nmReadBuggy,
    isPalindrome,
    fixedU32Hex: '0x' + fixedU32.toString(16).padStart(8, '0').toUpperCase(),
    nmReadFixed: parts.join('.'),
  };
}

// ============================================================
// M4: Dec 2026 PQC Emergency Matrix (Measured on OpenSSL 3.5.8 / RFC 10024)
// ============================================================

export const PQC_ALGORITHMS = [
  {
    id: 'x25519',
    name: 'X25519 (Classic ECDH)',
    category: 'Key Exchange',
    spkiBytes: 44,
    wireShareBytes: 32,
    ctOrSigBytes: 32,
    clientHelloEstBytes: 340,
    aiEccRisk: 'HIGH WARNING (NSA 12-03 预警：疑似 AI 发现经典椭圆曲线弱点)',
    quantumSafe: false,
    statusDec2026: '逐步退出单独使用；降级迁移至 X25519MLKEM768',
  },
  {
    id: 'p256',
    name: 'NIST P-256 (ECDSA / ECDH)',
    category: 'ECC 256-bit',
    spkiBytes: 91,
    wireShareBytes: 65,
    ctOrSigBytes: 71,
    clientHelloEstBytes: 375,
    aiEccRisk: 'HIGH WARNING (Valsorda 解读指向 256-bit 曲线风险)',
    quantumSafe: false,
    statusDec2026: 'NSA 应急清单建议移出核心系统，优先过渡',
  },
  {
    id: 'p384',
    name: 'NIST P-384 (CNSA 1.0 暂避港)',
    category: 'ECC 384-bit',
    spkiBytes: 120,
    wireShareBytes: 97,
    ctOrSigBytes: 103,
    clientHelloEstBytes: 410,
    aiEccRisk: 'MODERATE (NSA CNSA 1.0 暂留避风港，非 PQC 终解)',
    quantumSafe: false,
    statusDec2026: '短期缓冲可用；需检查类似 eMudhra d=4 的生成质量！',
  },
  {
    id: 'rsa3072',
    name: 'RSA-3072 (CNSA 1.0 暂避港)',
    category: 'RSA',
    spkiBytes: 422,
    wireShareBytes: 384,
    ctOrSigBytes: 384,
    clientHelloEstBytes: 690,
    aiEccRisk: 'LOW-MED (暂未见 256-bit 曲线类新代数警告，仍需防弱质数/小 d)',
    quantumSafe: false,
    statusDec2026: 'NSA 允许短期过渡，但受 Shor 量子算法威胁',
  },
  {
    id: 'mlkem768',
    name: 'ML-KEM-768 (FIPS 203)',
    category: 'Pure PQC KEM',
    spkiBytes: 1206,
    wireShareBytes: 1184,
    ctOrSigBytes: 1088,
    clientHelloEstBytes: 1492,
    aiEccRisk: 'SAFE (Anthropic 格纸仅加速更大维度，未击穿 ML-KEM 参数)',
    quantumSafe: true,
    statusDec2026: 'OpenSSL 3.5.8 原生实测：SPKI 1206B / 密文 1088B',
  },
  {
    id: 'x25519mlkem768',
    name: 'X25519MLKEM768 (RFC 10024 混合)',
    category: 'Hybrid PQC KEM',
    spkiBytes: 1250,
    wireShareBytes: 1216,
    ctOrSigBytes: 1120,
    clientHelloEstBytes: 1524,
    aiEccRisk: 'HYBRID GUARD (双保险：任一方未破即安全，NSA 罕见批准)',
    quantumSafe: true,
    statusDec2026: '2026-12 全网推荐默认：Tailscale v1.106 / Cloudflare / OpenSSH 10.1+',
  },
  {
    id: 'mldsa65',
    name: 'ML-DSA-65 (FIPS 204 签名)',
    category: 'Pure PQC Signature',
    spkiBytes: 1974,
    wireShareBytes: 1952,
    ctOrSigBytes: 3309,
    clientHelloEstBytes: 3610,
    aiEccRisk: 'SAFE (抗量子及已知经典格归约)',
    quantumSafe: true,
    statusDec2026: 'OpenSSL 3.5.8 实测签名膨胀至 3,309 B（传统 P-256 的 46×）',
  },
];

export const TIMELINE_DEC_2026 = [
  { date: '2026-10-17', title: 'Wayne 实破 eMudhra 8 张中级 CA', detail: '用 paranoid_crypto (BSGS) 从 CCADB 抓出 d=4..237 单字节 P-384 私钥；Chrome/Mozilla/Microsoft/Apple 五日内紧急拉黑。' },
  { date: '2026-12-01', title: '8 家云与 AI 巨头联署 + SHA-256 38 步碰撞', detail: 'Amazon/Anthropic/Apple/Cloudflare/Google/Microsoft/OpenAI/Oracle 联署推进 PQC；IACR 2026/2913 首现标准 IV 38 步碰撞。' },
  { date: '2026-12-02', title: 'NSA & CISA 发布《Immediate Actions Push Toward PQC》', detail: '罕见披露“前沿 SI 模型向美国政府披露了影响现役密码学的数学发现”，Filippo Valsorda 破译核心：256-bit 椭圆曲线警报！' },
  { date: '2026-12-03', title: 'Hanno Böck 复盘《差一点抓到 d=4》& WireGuard v2', detail: 'WireGuard 作者呼吁先加 256-bit 离线 PSK；Tailscale v1.106 与 Cloudflare 公布 PQC 路线；Latacora 更新 12 月指南。' },
];
