// Pure ES module for Lab 31: Hyperbolic Crochet & Negative Curvature Lab
// Zero DOM dependencies so Node tests and the browser share the exact math & physics.

export const CROCHET_PRESETS = {
  A: {
    id: 'A',
    name: 'A · 基础双曲面',
    en: 'Hyperbolic Plane (5 sc, inc 1)',
    ruleText: '5 针加 1 针 · 1:6 增针 (7/6 ≈ 1.167×/行)',
    mode: 'open',
    baseCount: 15,
    incEvery: 6,
    defaultRows: 5,
    stitchH: 0.86,
    stiffness: 0.10,
    jitter: 0.0,
    desc: 'Taimina 基础纸条替换款：每钩 5 针再加 1 针，边长按 (7/6)^r 稳步膨胀，平缓卷出马鞍波浪。'
  },
  B: {
    id: 'B',
    name: 'B · 卷曲双曲面',
    en: 'Curly Hyperbolic (3 sc, inc 1)',
    ruleText: '3 针加 1 针 · 1:4 增针 (5/4 = 1.250×/行)',
    mode: 'open',
    baseCount: 14,
    incEvery: 4,
    defaultRows: 5,
    stitchH: 0.86,
    stiffness: 0.11,
    jitter: 0.0,
    desc: '提高增针密度到 1:4：负曲率绝对值陡增，几行之后边缘便出现密集深邃的褶皱花边。'
  },
  C: {
    id: 'C',
    name: 'C · 伪球锥体',
    en: 'Pseudosphere Cone (1 in 3 Round)',
    ruleText: '闭环圆织 · 每 3 针加 1 针 (4/3 ≈ 1.333×/行)',
    mode: 'ring',
    baseCount: 9,
    incEvery: 3,
    defaultRows: 5,
    stitchH: 0.88,
    stiffness: 0.12,
    jitter: 0.0,
    desc: '双曲版的“圆锥”——伪球面（Pseudosphere）：绕圆环以固定比例 1:3 连续增针，形成向外舒展的喇叭鞍面。'
  },
  E: {
    id: 'E',
    name: 'E · 珊瑚礁狂飙环',
    en: 'Coral Ring (inc every stitch)',
    ruleText: '4 针起环 · 全针加倍 1:1 (2.000×/行)',
    mode: 'ring',
    baseCount: 6,
    incEvery: 1,
    defaultRows: 5,
    stitchH: 0.84,
    stiffness: 0.09,
    jitter: 0.02,
    desc: 'IFF 珊瑚礁核心公式：每针都加 1 针！针数按 6→12→24→48→96→192 指数爆炸，逼出层叠珊瑚褶群。'
  },
  F: {
    id: 'F',
    name: 'F · 双翼海带',
    en: 'Double Hyperbolic Kelp (Racetrack)',
    ruleText: '双向链骨跑道 · 两翼 1:2 + 两端 5 针拐角',
    mode: 'racetrack',
    baseCount: 16,
    incEvery: 2,
    defaultRows: 5,
    stitchH: 0.86,
    stiffness: 0.07,
    jitter: 0.03,
    desc: '沿起针链两侧跑道型来回钩织，两枚双曲面在中央脊柱粘连，长成自然垂坠的卷边海带！'
  },
  H: {
    id: 'H',
    name: 'H · 生物籽荚',
    en: 'Seed-Pod Decay (1/1→2/3→1/2→1/3)',
    ruleText: '逐行衰减增针：1/1 → 2/3 → 1/2 → 1/3 → 1/4',
    mode: 'seedpod',
    baseCount: 12,
    incEvery: 2,
    defaultRows: 5,
    stitchH: 0.85,
    stiffness: 0.14,
    jitter: 0.0,
    desc: '增针率随行数逐渐衰减：内芯剧烈膨胀，外缘渐渐平缓收束，模仿自然界卷曲合拢的籽荚与海绵。'
  },
  S: {
    id: 'S',
    name: 'S · 球面对比碗',
    en: 'Spherical Dome (K > 0 Control)',
    ruleText: '正曲率对照 · 减缓增针后收口 (5 价顶点 K > 0)',
    mode: 'sphere',
    baseCount: 10,
    incEvery: 3,
    defaultRows: 5,
    stitchH: 0.88,
    stiffness: 0.16,
    jitter: 0.0,
    desc: '反向实验：周长增长慢于 2πr 并逐步减针并拢，把 6 价网格降成 5 价（内角和 300° < 360°），表面弯成正曲率球冠！'
  }
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shouldIncrease(presetId, row, idx, nPrev, incEvery, rng, jitter) {
  if (jitter > 0 && rng() < jitter * 0.55) {
    return rng() < 0.65;
  }
  if (presetId === 'seedpod' || presetId === 'H') {
    if (row === 1) return true;
    if (row === 2) return idx % 3 !== 2;
    if (row === 3) return idx % 2 === 1;
    if (row === 4) return idx % 3 === 2;
    return idx % 4 === 3;
  }
  if (presetId === 'racetrack' || presetId === 'F') {
    // End tips of the racetrack oval get denser turns, flanks follow 1:incEvery
    const half = Math.floor(nPrev / 2);
    if (idx === 0 || idx === half) return true;
    return idx % Math.max(1, incEvery) === 0;
  }
  if (incEvery <= 0) return false;
  return idx % incEvery === incEvery - 1;
}

export function buildCrochetMesh(opts = {}) {
  const presetId = opts.preset || 'E';
  const preset = CROCHET_PRESETS[presetId] || CROCHET_PRESETS.E;
  const rows = Math.max(1, Math.min(7, opts.rows ?? preset.defaultRows));
  const mode = opts.mode || preset.mode;
  const stitchW = opts.stitchW ?? 1.0;
  const stitchH = opts.stitchH ?? preset.stitchH;
  const incEvery = opts.incEvery ?? preset.incEvery;
  const jitter = opts.jitter ?? preset.jitter;
  const stiffness = opts.stiffness ?? preset.stiffness;
  const baseCount = opts.baseCount ?? preset.baseCount;
  const seed = opts.seed ?? 20261201;
  const rng = mulberry32(seed);

  const closed = mode !== 'open';
  const nodes = [];
  const edges = [];
  const edgeSet = new Set();
  const tris = [];
  const rowLists = [];

  function addNode(x, y, z, r, c, isInc = false) {
    const idx = nodes.length;
    nodes.push({
      x, y, z,
      px: x, py: y, pz: z,
      r, c, isInc,
      valence: 0,
      K: 0,
      angleSum: 2 * Math.PI,
      isBoundary: false
    });
    return idx;
  }

  function addEdge(a, b, rest, kind) {
    if (a === b) return;
    const u = a < b ? a : b;
    const v = a < b ? b : a;
    const key = u * 100000 + v;
    if (edgeSet.has(key)) return;
    edgeSet.add(key);
    edges.push({ a: u, b: v, rest, kind });
  }

  // Row 0 initialization
  const r0 = [];
  if (mode === 'racetrack') {
    const L = Math.max(12, baseCount);
    for (let i = 0; i < L; i++) {
      const ang = (2 * Math.PI * i) / L;
      const rx = 2.6 * stitchW;
      const ry = 0.62 * stitchW;
      r0.push(addNode(rx * Math.cos(ang), ry * Math.sin(ang), 0, 0, i, false));
    }
    for (let i = 0; i < L; i++) {
      addEdge(r0[i], r0[(i + 1) % L], stitchW, 'row');
    }
    // Cross-braces along central chain spine so racetrack stays flat-spined
    const half = Math.floor(L / 2);
    for (let i = 1; i < half; i++) {
      const j = L - i;
      const dx = nodes[r0[j]].x - nodes[r0[i]].x;
      const dy = nodes[r0[j]].y - nodes[r0[i]].y;
      addEdge(r0[i], r0[j], Math.max(0.75 * stitchW, Math.hypot(dx, dy)), 'spine');
    }
  } else if (closed) {
    const n0 = Math.max(4, baseCount);
    const R0 = (n0 * stitchW) / (2 * Math.PI);
    for (let i = 0; i < n0; i++) {
      const ang = (2 * Math.PI * i) / n0;
      r0.push(addNode(R0 * Math.cos(ang), R0 * Math.sin(ang), 0, 0, i, false));
    }
    for (let i = 0; i < n0; i++) {
      addEdge(r0[i], r0[(i + 1) % n0], stitchW, 'row');
    }
  } else {
    const n0 = Math.max(6, baseCount);
    for (let i = 0; i < n0; i++) {
      r0.push(addNode((i - (n0 - 1) / 2) * stitchW, -0.8, 0, 0, i, false));
    }
    for (let i = 0; i < n0 - 1; i++) {
      addEdge(r0[i], r0[i + 1], stitchW, 'row');
    }
  }
  rowLists.push(r0);

  const diagRest = Math.hypot(0.5 * stitchW, stitchH);

  if (mode === 'sphere') {
    // True geodesic spherical dome built from pole outward:
    // circumference = 2*pi*R * sin(r * dTheta), so circumference grows SLOWER than 2*pi*r => K > 0 everywhere!
    const Rsph = 3.15 * stitchW;
    const dTheta = stitchH / Rsph;
    const latCount = [6, 11, 15, 17, 16, 13, 9];
    // Reset r0 to a 6-stitch ring near the north pole with an apex cap vertex
    nodes.length = 0;
    edges.length = 0;
    edgeSet.clear();
    tris.length = 0;
    rowLists.length = 0;

    const apex = addNode(0, 0, Rsph, 0, 0, false);
    const ring1 = [];
    const r1Theta = dTheta;
    const r1Rad = Rsph * Math.sin(r1Theta);
    const r1Z = Rsph * Math.cos(r1Theta);
    for (let i = 0; i < latCount[0]; i++) {
      const ang = (2 * Math.PI * i) / latCount[0];
      const idx = addNode(r1Rad * Math.cos(ang), r1Rad * Math.sin(ang), r1Z, 0, i, false);
      ring1.push(idx);
      addEdge(apex, idx, stitchH, 'post');
    }
    for (let i = 0; i < latCount[0]; i++) {
      const a = ring1[i], b = ring1[(i + 1) % latCount[0]];
      addEdge(a, b, stitchW, 'row');
      tris.push([apex, a, b]);
    }
    rowLists.push(ring1);

    for (let r = 1; r <= rows; r++) {
      const prev = rowLists[rowLists.length - 1];
      const m = prev.length;
      const n = latCount[Math.min(r, latCount.length - 1)];
      const theta = (r + 1) * dTheta;
      const rad = Math.max(0.4, Rsph * Math.sin(theta));
      const z = Rsph * Math.cos(theta);
      const curr = [];
      for (let j = 0; j < n; j++) {
        const ang = (2 * Math.PI * (j + (r % 2) * 0.5)) / n;
        curr.push(addNode(rad * Math.cos(ang), rad * Math.sin(ang), z, r, j, false));
      }
      for (let j = 0; j < n; j++) {
        addEdge(curr[j], curr[(j + 1) % n], stitchW, 'row');
      }
      // Greedy shortest-diagonal strip triangulation between closed rings prev (m) and curr (n)
      let ip = 0, ic = 0;
      while (ip < m || ic < n) {
        const p0 = prev[ip % m];
        const p1 = prev[(ip + 1) % m];
        const c0 = curr[ic % n];
        const c1 = curr[(ic + 1) % n];
        const canAdvP = ip < m;
        const canAdvC = ic < n;
        let advP = false;
        if (canAdvP && canAdvC) {
          const dP = Math.hypot(nodes[p1].x - nodes[c0].x, nodes[p1].y - nodes[c0].y, nodes[p1].z - nodes[c0].z);
          const dC = Math.hypot(nodes[p0].x - nodes[c1].x, nodes[p0].y - nodes[c1].y, nodes[p0].z - nodes[c1].z);
          advP = dP <= dC;
        } else {
          advP = canAdvP;
        }
        if (advP) {
          addEdge(p0, c0, stitchH, 'post');
          addEdge(p1, c0, diagRest, 'diag');
          tris.push([p0, p1, c0]);
          ip++;
        } else {
          addEdge(p0, c0, stitchH, 'post');
          addEdge(p0, c1, diagRest, 'diag');
          tris.push([p0, c1, c0]);
          ic++;
        }
      }
      rowLists.push(curr);
    }
  } else {
    for (let r = 1; r <= rows; r++) {
      const prev = rowLists[rowLists.length - 1];
      const m = prev.length;
      const curr = [];

    // Standard / Hyperbolic growth row
    const groups = [];
    for (let i = 0; i < m; i++) {
      const p = prev[i];
      const pn = nodes[p];
      const doInc = shouldIncrease(mode === 'seedpod' ? 'seedpod' : mode === 'racetrack' ? 'racetrack' : presetId, r, i, m, incEvery, rng, jitter);
      const cnt = doInc ? 2 : 1;
      const ch = [];

      let nx = 0, ny = 1, tx = 1, ty = 0;
      if (closed) {
        const len = Math.hypot(pn.x, pn.y) || 1;
        nx = pn.x / len;
        ny = pn.y / len;
        tx = -ny;
        ty = nx;
      }

      for (let k = 0; k < cnt; k++) {
        const off = cnt === 2 ? (k - 0.5) * 0.44 * stitchW : 0;
        const lobes = Math.min(7, 2 + r);
        const phase = closed ? (2 * Math.PI * i) / m : i * 0.55;
        const zJit = 0.28 * Math.sin(lobes * phase + r * 0.85 + k * 0.35) + (jitter > 0 ? (rng() - 0.5) * 0.22 : 0);
        const cidx = addNode(
          pn.x + nx * stitchH + tx * off,
          pn.y + ny * stitchH + ty * off,
          pn.z + zJit,
          r,
          curr.length,
          cnt === 2
        );
        curr.push(cidx);
        ch.push(cidx);
        addEdge(p, cidx, stitchH, 'post');
      }
      groups.push({ p, ch });
    }

    const nc = curr.length;
    const rowLimit = closed ? nc : nc - 1;
    for (let j = 0; j < rowLimit; j++) {
      addEdge(curr[j], curr[(j + 1) % nc], stitchW, 'row');
    }

    const gLimit = closed ? groups.length : groups.length - 1;
    for (let i = 0; i < gLimit; i++) {
      const g0 = groups[i];
      const g1 = groups[(i + 1) % groups.length];
      if (g0.ch.length === 2) {
        tris.push([g0.p, g0.ch[0], g0.ch[1]]);
      }
      const cLeft = g0.ch[g0.ch.length - 1];
      const cRight = g1.ch[0];
      if (r % 2 === 1) {
        addEdge(g0.p, cRight, diagRest, 'diag');
        tris.push([g0.p, g1.p, cRight]);
        tris.push([g0.p, cRight, cLeft]);
      } else {
        addEdge(g1.p, cLeft, diagRest, 'diag');
        tris.push([g0.p, g1.p, cLeft]);
        tris.push([g1.p, cRight, cLeft]);
      }
    }
    if (!closed) {
      const gLast = groups[groups.length - 1];
      if (gLast.ch.length === 2) {
        tris.push([gLast.p, gLast.ch[0], gLast.ch[1]]);
      }
    }
    rowLists.push(curr);
    }
  }

  // Build dihedral opposite pairs across interior edges for smooth bending stiffness
  const edgeTris = new Map();
  for (let i = 0; i < tris.length; i++) {
    const [a, b, c] = tris[i];
    const pairs = [[a, b, c], [b, c, a], [c, a, b]];
    for (const [u0, v0, opp] of pairs) {
      const u = u0 < v0 ? u0 : v0;
      const v = u0 < v0 ? v0 : u0;
      const key = u * 100000 + v;
      let list = edgeTris.get(key);
      if (!list) {
        list = [];
        edgeTris.set(key, list);
      }
      list.push(opp);
    }
  }

  const bendPairs = [];
  const boundarySet = new Set();
  for (const [key, opps] of edgeTris.entries()) {
    if (opps.length === 2) {
      bendPairs.push([opps[0], opps[1], stitchH * 1.66]);
    } else if (opps.length === 1) {
      const u = Math.floor(key / 100000);
      const v = key % 100000;
      boundarySet.add(u);
      boundarySet.add(v);
    }
  }

  // Adjacency for graph valence and geodesics
  const adj = Array.from({ length: nodes.length }, () => []);
  const adjSet = new Set();
  for (const [a, b, c] of tris) {
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const lo = u < v ? u : v;
      const hi = u < v ? v : u;
      const k = lo * 100000 + hi;
      if (!adjSet.has(k)) {
        adjSet.add(k);
        adj[u].push(v);
        adj[v].push(u);
      }
    }
  }
  for (let i = 0; i < nodes.length; i++) {
    nodes[i].valence = adj[i].length;
    nodes[i].isBoundary = boundarySet.has(i);
  }

  const mesh = {
    presetId,
    mode,
    closed,
    rows,
    stitchW,
    stitchH,
    stiffness,
    nodes,
    edges,
    tris,
    rowLists,
    bendPairs,
    adj,
    adjSet,
    visibleRowMax: rows,
    hookIdx: nodes.length - 1,
    metrics: null
  };

  stepCrochetPhysics(mesh, 180);
  computeMeshMetrics(mesh);
  return mesh;
}

export function stepCrochetPhysics(mesh, iterations = 12) {
  const { nodes, edges, bendPairs, stiffness, stitchW, adjSet } = mesh;
  const maxActiveRow = mesh.visibleRowMax ?? mesh.rows;
  const n = nodes.length;
  const bendK = Math.max(0.02, Math.min(0.24, stiffness));
  const repDist = stitchW * 0.78;
  const repDist2 = repDist * repDist;
  const cellSize = stitchW * 0.95;
  const invCell = 1 / cellSize;

  for (let it = 0; it < iterations; it++) {
    // Structural PBD edge constraints
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      const na = nodes[e.a];
      const nb = nodes[e.b];
      if (na.r > maxActiveRow || nb.r > maxActiveRow) continue;
      const dx = nb.x - na.x;
      const dy = nb.y - na.y;
      const dz = nb.z - na.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-8;
      const w = e.kind === 'spine' ? 0.25 : 0.46;
      const corr = (w * (d - e.rest)) / d;
      na.x += dx * corr;
      na.y += dy * corr;
      na.z += dz * corr;
      nb.x -= dx * corr;
      nb.y -= dy * corr;
      nb.z -= dz * corr;
    }

    // Dihedral / bending stiffness
    for (let i = 0; i < bendPairs.length; i++) {
      const [o1, o2, minD] = bendPairs[i];
      const na = nodes[o1];
      const nb = nodes[o2];
      if (na.r > maxActiveRow || nb.r > maxActiveRow) continue;
      const dx = nb.x - na.x;
      const dy = nb.y - na.y;
      const dz = nb.z - na.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-8;
      if (d < minD) {
        const corr = (bendK * (d - minD)) / d;
        na.x += dx * corr;
        na.y += dy * corr;
        na.z += dz * corr;
        nb.x -= dx * corr;
        nb.y -= dy * corr;
        nb.z -= dz * corr;
      }
    }

    // Soft spatial-hash self-repulsion every 4th iteration to avoid ruffle self-intersection
    if (it % 4 === 0 && n <= 1200) {
      const grid = new Map();
      for (let i = 0; i < n; i++) {
        const ni = nodes[i];
        if (ni.r > maxActiveRow) continue;
        const gx = Math.floor(ni.x * invCell);
        const gy = Math.floor(ni.y * invCell);
        const gz = Math.floor(ni.z * invCell);
        const h = ((gx * 73856093) ^ (gy * 19349663) ^ (gz * 83492791)) | 0;
        let bucket = grid.get(h);
        if (!bucket) {
          bucket = [];
          grid.set(h, bucket);
        }
        bucket.push(i);
      }

      for (let i = 0; i < n; i++) {
        const ni = nodes[i];
        if (ni.r > maxActiveRow) continue;
        const gx = Math.floor(ni.x * invCell);
        const gy = Math.floor(ni.y * invCell);
        const gz = Math.floor(ni.z * invCell);
        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            for (let oz = -1; oz <= 1; oz++) {
              const h = (((gx + ox) * 73856093) ^ ((gy + oy) * 19349663) ^ ((gz + oz) * 83492791)) | 0;
              const bucket = grid.get(h);
              if (!bucket) continue;
              for (let bi = 0; bi < bucket.length; bi++) {
                const j = bucket[bi];
                if (j <= i) continue;
                const key = i * 100000 + j;
                if (adjSet.has(key)) continue;
                const nj = nodes[j];
                const dx = nj.x - ni.x;
                const dy = nj.y - ni.y;
                const dz = nj.z - ni.z;
                const d2 = dx * dx + dy * dy + dz * dz;
                if (d2 > 1e-9 && d2 < repDist2) {
                  const d = Math.sqrt(d2);
                  const push = 0.16 * (repDist - d) / d;
                  ni.x -= dx * push;
                  ni.y -= dy * push;
                  ni.z -= dz * push;
                  nj.x += dx * push;
                  nj.y += dy * push;
                  nj.z += dz * push;
                }
              }
            }
          }
        }
      }
    }
  }

  // Re-center centroid so camera stays nicely framed
  let cx = 0, cy = 0, cz = 0, cnt = 0;
  for (let i = 0; i < n; i++) {
    if (nodes[i].r <= maxActiveRow) {
      cx += nodes[i].x;
      cy += nodes[i].y;
      cz += nodes[i].z;
      cnt++;
    }
  }
  if (cnt > 0) {
    cx /= cnt; cy /= cnt; cz /= cnt;
    for (let i = 0; i < n; i++) {
      nodes[i].x -= cx;
      nodes[i].y -= cy;
      nodes[i].z -= cz;
    }
  }
}

export function computeMeshMetrics(mesh) {
  const { nodes, edges, tris } = mesh;
  const maxActiveRow = mesh.visibleRowMax ?? mesh.rows;
  const angSum = new Float64Array(nodes.length);
  let totalArea = 0;
  let activeTris = 0;

  for (let i = 0; i < tris.length; i++) {
    const [a, b, c] = tris[i];
    const na = nodes[a], nb = nodes[b], nc = nodes[c];
    if (na.r > maxActiveRow || nb.r > maxActiveRow || nc.r > maxActiveRow) continue;
    activeTris++;

    const abx = nb.x - na.x, aby = nb.y - na.y, abz = nb.z - na.z;
    const acx = nc.x - na.x, acy = nc.y - na.y, acz = nc.z - na.z;
    const bcx = nc.x - nb.x, bcy = nc.y - nb.y, bcz = nc.z - nb.z;

    const lab = Math.sqrt(abx * abx + aby * aby + abz * abz) || 1e-9;
    const lac = Math.sqrt(acx * acx + acy * acy + acz * acz) || 1e-9;
    const lbc = Math.sqrt(bcx * bcx + bcy * bcy + bcz * bcz) || 1e-9;

    const crx = aby * acz - abz * acy;
    const cry = abz * acx - abx * acz;
    const crz = abx * acy - aby * acx;
    totalArea += 0.5 * Math.sqrt(crx * crx + cry * cry + crz * crz);

    const cosA = Math.max(-1, Math.min(1, (abx * acx + aby * acy + abz * acz) / (lab * lac)));
    const cosB = Math.max(-1, Math.min(1, (-abx * bcx - aby * bcy - abz * bcz) / (lab * lbc)));
    const cosC = Math.max(-1, Math.min(1, (acx * bcx + acy * bcy + acz * bcz) / (lac * lbc)));
    angSum[a] += Math.acos(cosA);
    angSum[b] += Math.acos(cosB);
    angSum[c] += Math.acos(cosC);
  }

  let kSum = 0;
  let kCount = 0;
  let negCount = 0;
  let posCount = 0;
  let kMin = Infinity;
  let kMax = -Infinity;
  let maxR = 0;
  let activeNodes = 0;

  for (let i = 0; i < nodes.length; i++) {
    const nd = nodes[i];
    if (nd.r > maxActiveRow) continue;
    activeNodes++;
    const rad = Math.sqrt(nd.x * nd.x + nd.y * nd.y + nd.z * nd.z);
    if (rad > maxR) maxR = rad;
    nd.angleSum = angSum[i];
    const kv = nd.isBoundary ? (Math.PI - angSum[i]) : (2 * Math.PI - angSum[i]);
    nd.K = kv;
    if (!nd.isBoundary && nd.r < maxActiveRow) {
      kSum += kv;
      kCount++;
      if (kv < -0.05) negCount++;
      else if (kv > 0.05) posCount++;
      if (kv < kMin) kMin = kv;
      if (kv > kMax) kMax = kv;
    }
  }

  let strainSum = 0;
  let edgeCnt = 0;
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    if (nodes[e.a].r > maxActiveRow || nodes[e.b].r > maxActiveRow) continue;
    const dx = nodes[e.b].x - nodes[e.a].x;
    const dy = nodes[e.b].y - nodes[e.a].y;
    const dz = nodes[e.b].z - nodes[e.a].z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    strainSum += Math.abs(d - e.rest) / e.rest;
    edgeCnt++;
  }

  const meanK = kCount > 0 ? kSum / kCount : 0;
  const meanStrain = edgeCnt > 0 ? strainSum / edgeCnt : 0;
  const hullDiskArea = Math.PI * Math.max(0.5, maxR) * Math.max(0.5, maxR);
  const packingGain = totalArea / hullDiskArea;

  mesh.metrics = {
    activeNodes,
    activeTris,
    edgeCnt,
    meanK,
    kCount,
    negCount,
    posCount,
    kMin: kCount > 0 ? kMin : 0,
    kMax: kCount > 0 ? kMax : 0,
    meanStrain,
    totalArea,
    maxR,
    packingGain,
    outerCount: mesh.rowLists[Math.min(maxActiveRow, mesh.rowLists.length - 1)]?.length || 0
  };
  return mesh.metrics;
}

export function shortestMeshPath(mesh, startIdx, endIdx) {
  const { nodes, adj } = mesh;
  const maxActiveRow = mesh.visibleRowMax ?? mesh.rows;
  const n = nodes.length;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const used = new Uint8Array(n);
  dist[startIdx] = 0;

  for (let step = 0; step < n; step++) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      if (!used[i] && nodes[i].r <= maxActiveRow && dist[i] < best) {
        best = dist[i];
        u = i;
      }
    }
    if (u === -1 || u === endIdx) break;
    used[u] = 1;
    const nu = nodes[u];
    const nbList = adj[u];
    for (let k = 0; k < nbList.length; k++) {
      const v = nbList[k];
      if (used[v] || nodes[v].r > maxActiveRow) continue;
      const nv = nodes[v];
      const w = Math.hypot(nv.x - nu.x, nv.y - nu.y, nv.z - nu.z);
      if (dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        prev[v] = u;
      }
    }
  }

  const path = [];
  let cur = endIdx;
  while (cur !== -1) {
    path.push(cur);
    if (cur === startIdx) break;
    cur = prev[cur];
  }
  path.reverse();
  return { path, length: dist[endIdx] };
}

function triAngleAt(nodes, v, u, w) {
  const nv = nodes[v], nu = nodes[u], nw = nodes[w];
  const ax = nu.x - nv.x, ay = nu.y - nv.y, az = nu.z - nv.z;
  const bx = nw.x - nv.x, by = nw.y - nv.y, bz = nw.z - nv.z;
  const la = Math.hypot(ax, ay, az) || 1;
  const lb = Math.hypot(bx, by, bz) || 1;
  return Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by + az * bz) / (la * lb))));
}

function measureIntrinsicPatch(mesh, activeTris, idxA, idxB, idxC) {
  const pAB = shortestMeshPath(mesh, idxA, idxB);
  const pBC = shortestMeshPath(mesh, idxB, idxC);
  const pCA = shortestMeshPath(mesh, idxC, idxA);
  if (pAB.path.length < 2 || pBC.path.length < 2 || pCA.path.length < 2) return null;

  const sAB = new Set(pAB.path.slice(1, -1));
  const sBC = new Set(pBC.path.slice(1, -1));
  const sCA = new Set(pCA.path.slice(1, -1));
  for (const v of sAB) if (sBC.has(v) || sCA.has(v) || v === idxC) return null;
  for (const v of sBC) if (sCA.has(v) || v === idxA) return null;
  for (const v of sCA) if (v === idxB) return null;

  const loopNodes = [...pAB.path.slice(0, -1), ...pBC.path.slice(0, -1), ...pCA.path.slice(0, -1)];
  const loopEdgeSet = new Set();
  for (let i = 0; i < loopNodes.length; i++) {
    const u = loopNodes[i], v = loopNodes[(i + 1) % loopNodes.length];
    loopEdgeSet.add(u < v ? `${u},${v}` : `${v},${u}`);
  }

  const edgeToTris = new Map();
  for (let ti = 0; ti < activeTris.length; ti++) {
    const [a, b, c] = activeTris[ti];
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const k = u < v ? `${u},${v}` : `${v},${u}`;
      let list = edgeToTris.get(k);
      if (!list) {
        list = [];
        edgeToTris.set(k, list);
      }
      list.push(ti);
    }
  }

  const visited = new Uint8Array(activeTris.length);
  const comps = [];
  for (let ti = 0; ti < activeTris.length; ti++) {
    if (visited[ti]) continue;
    const q = [ti];
    visited[ti] = 1;
    const comp = [];
    while (q.length) {
      const cur = q.shift();
      comp.push(cur);
      const [a, b, c] = activeTris[cur];
      for (const [u, v] of [[a, b], [b, c], [c, a]]) {
        const k = u < v ? `${u},${v}` : `${v},${u}`;
        if (loopEdgeSet.has(k)) continue;
        const nb = edgeToTris.get(k);
        for (let j = 0; j < nb.length; j++) {
          const nti = nb[j];
          if (!visited[nti]) {
            visited[nti] = 1;
            q.push(nti);
          }
        }
      }
    }
    const verts = new Set();
    for (const ci of comp) for (const v of activeTris[ci]) verts.add(v);
    if (verts.has(idxA) && verts.has(idxB) && verts.has(idxC)) {
      comps.push(comp);
    }
  }
  if (comps.length === 0) return null;
  comps.sort((a, b) => a.length - b.length);
  const inside = comps[0];
  if (inside.length > activeTris.length * 0.45) return null;

  const corners = [idxA, idxB, idxC];
  const angs = [0, 0, 0];
  for (const ti of inside) {
    const [a, b, c] = activeTris[ti];
    for (let ci = 0; ci < 3; ci++) {
      const target = corners[ci];
      if (a === target) angs[ci] += triAngleAt(mesh.nodes, a, b, c);
      else if (b === target) angs[ci] += triAngleAt(mesh.nodes, b, a, c);
      else if (c === target) angs[ci] += triAngleAt(mesh.nodes, c, a, b);
    }
  }
  const anglesDeg = angs.map(x => (x * 180) / Math.PI);
  const sumDeg = anglesDeg[0] + anglesDeg[1] + anglesDeg[2];
  return {
    verts: [idxA, idxB, idxC],
    paths: [pAB.path, pBC.path, pCA.path],
    insideTris: inside.map(idx => activeTris[idx]),
    anglesDeg,
    sumDeg,
    excessDeg: sumDeg - 180,
    nTris: inside.length
  };
}

export function computeGeodesicTriangleOnMesh(mesh) {
  const maxR = mesh.visibleRowMax ?? mesh.rows;
  const outerRow = Math.max(2, Math.min(maxR, mesh.rowLists.length - 1));
  const outer = mesh.rowLists[outerRow];
  if (!outer || outer.length < 4 || maxR < 2) return null;

  const activeTris = mesh.tris.filter(
    ([a, b, c]) => mesh.nodes[a].r <= maxR && mesh.nodes[b].r <= maxR && mesh.nodes[c].r <= maxR
  );
  const isPos = (mesh.metrics?.meanK || 0) > 0.02;

  const innerRows = isPos
    ? [Math.max(0, outerRow - 2), Math.max(0, outerRow - 3)]
    : [Math.max(0, outerRow - 4), Math.max(0, outerRow - 3), Math.max(0, outerRow - 2)];

  let best = null;
  for (const ir of innerRows) {
    if (ir >= outerRow) continue;
    const inner = mesh.rowLists[ir];
    if (!inner || inner.length < 3) continue;
    const stepA = Math.max(1, Math.floor(inner.length / 5));
    for (let sA = 0; sA < inner.length; sA += stepA) {
      for (const span of [2, 3, 4, 5]) {
        if (span >= inner.length) continue;
        const sB = mesh.closed ? (sA + span) % inner.length : Math.min(inner.length - 1, sA + span);
        if (sA === sB) continue;
        for (const sh of [-3, -1, 0, 1, 3]) {
          const fC = (sA + span * 0.5) / inner.length;
          const sC = mesh.closed
            ? (Math.round(fC * outer.length) + sh + outer.length) % outer.length
            : Math.max(0, Math.min(outer.length - 1, Math.round(fC * (outer.length - 1)) + sh));
          const patch = measureIntrinsicPatch(mesh, activeTris, inner[sA], inner[sB], outer[sC]);
          if (!patch) continue;
          const minA = Math.min(...patch.anglesDeg);
          const maxA = Math.max(...patch.anglesDeg);
          if (minA < 18 || maxA > 135) continue;

          const signMatch = isPos
            ? (patch.sumDeg > 183 && patch.sumDeg < 290 ? 12 : 0)
            : (patch.sumDeg < 177 ? 12 : 0);
          const curvatureGain = isPos ? (patch.sumDeg - 180) * 0.22 : (180 - patch.sumDeg) * 0.35;
          const score = signMatch + Math.min(18, curvatureGain) + patch.nTris * 0.12 + minA * 0.05;
          if (!best || score > best.score) {
            best = { score, patch };
          }
        }
      }
    }
  }
  return best ? best.patch : null;
}

// ==================== MODULE 2: POINCARÉ DISK & {p,q} ENGINE ====================

function cAdd(a, b) { return { re: a.re + b.re, im: a.im + b.im }; }
function cSub(a, b) { return { re: a.re - b.re, im: a.im - b.im }; }
function cMul(a, b) { return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }; }
function cDiv(a, b) {
  const d = b.re * b.re + b.im * b.im || 1e-18;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
}
function cConj(a) { return { re: a.re, im: -a.im }; }
function cAbs2(a) { return a.re * a.re + a.im * a.im; }
function cAbs(a) { return Math.sqrt(a.re * a.re + a.im * a.im); }

export function mobiusTranslate(z, w) {
  // Maps w -> 0: (z - w) / (1 - conj(w) * z)
  const num = cSub(z, w);
  const den = cSub({ re: 1, im: 0 }, cMul(cConj(w), z));
  return cDiv(num, den);
}

export function mobiusInverseTranslate(z, w) {
  // Maps 0 -> w: (z + w) / (1 + conj(w) * z)
  const num = cAdd(z, w);
  const den = cAdd({ re: 1, im: 0 }, cMul(cConj(w), z));
  return cDiv(num, den);
}

export function hyperbolicDist(z1, z2) {
  const num = cSub(z1, z2);
  const den = cSub({ re: 1, im: 0 }, cMul(cConj(z1), z2));
  const r = Math.min(0.99999999, cAbs(cDiv(num, den)));
  return 2 * Math.atanh(r);
}

export function geodesicCircle(z1, z2) {
  // Returns { isLine, p1, p2, cx, cy, R, a1, a2, ccw } for geodesic arc inside unit disk
  const det = z1.re * z2.im - z1.im * z2.re;
  if (Math.abs(det) < 1e-6) {
    return { isLine: true, z1, z2 };
  }
  const r1 = (cAbs2(z1) + 1) * 0.5;
  const r2 = (cAbs2(z2) + 1) * 0.5;
  const cx = (r1 * z2.im - r2 * z1.im) / det;
  const cy = (z1.re * r2 - z2.re * r1) / det;
  const R = Math.sqrt(Math.max(1e-9, cx * cx + cy * cy - 1));
  const a1 = Math.atan2(z1.im - cy, z1.re - cx);
  const a2 = Math.atan2(z2.im - cy, z2.re - cx);
  let diff = a2 - a1;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return { isLine: false, cx, cy, R, a1, a2: a1 + diff, anticlockwise: diff < 0 };
}

export function fullGeodesicEndpoints(z1, z2) {
  // Endpoints on unit circle |z|=1 of the complete hyperbolic line through z1, z2
  const g = geodesicCircle(z1, z2);
  if (g.isLine) {
    const dx = z2.re - z1.re;
    const dy = z2.im - z1.im;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    return {
      isLine: true,
      e1: { re: -ux, im: -uy },
      e2: { re: ux, im: uy },
      arc: g
    };
  }
  const d = Math.hypot(g.cx, g.cy);
  const baseAng = Math.atan2(-g.cy, -g.cx);
  const cosAlpha = Math.max(-1, Math.min(1, (g.R * g.R + d * d - 1) / (2 * g.R * d)));
  const alpha = Math.acos(cosAlpha);
  const t1 = baseAng - alpha;
  const t2 = baseAng + alpha;
  return {
    isLine: false,
    cx: g.cx,
    cy: g.cy,
    R: g.R,
    e1: { re: g.cx + g.R * Math.cos(t1), im: g.cy + g.R * Math.sin(t1) },
    e2: { re: g.cx + g.R * Math.cos(t2), im: g.cy + g.R * Math.sin(t2) },
    t1,
    t2
  };
}

// SU(1,1) + optional conjugation element: z -> (a * z' + b) / (conj(b) * z' + conj(a))
function applyIso(el, z) {
  const zp = el.conj ? cConj(z) : z;
  const num = cAdd(cMul(el.a, zp), el.b);
  const den = cAdd(cMul(cConj(el.b), zp), cConj(el.a));
  return cDiv(num, den);
}

function composeIso(outer, inner) {
  // outer(inner(z))
  let ia = inner.a, ib = inner.b;
  if (outer.conj) {
    ia = cConj(ia);
    ib = cConj(ib);
  }
  const ibConj = cConj(ib);
  const iaConj = cConj(ia);
  const a = cAdd(cMul(outer.a, ia), cMul(outer.b, ibConj));
  const b = cAdd(cMul(outer.a, ib), cMul(outer.b, iaConj));
  // Normalize |a|^2 - |b|^2 = 1 for numerical hygiene
  const norm = Math.sqrt(Math.max(1e-12, cAbs2(a) - cAbs2(b)));
  return {
    conj: outer.conj !== inner.conj,
    a: { re: a.re / norm, im: a.im / norm },
    b: { re: b.re / norm, im: b.im / norm }
  };
}

export function buildPoincareTiling(p, q, maxTiles = 260) {
  const geomType = (p - 2) * (q - 2);
  if (geomType <= 4) {
    return { p, q, geomType, kind: geomType < 4 ? 'spherical' : 'euclidean', tiles: [] };
  }
  const ap = Math.PI / p;
  const aq = Math.PI / q;
  const rv = Math.sqrt(Math.cos(ap + aq) / Math.cos(ap - aq));

  const baseVerts = [];
  for (let k = 0; k < p; k++) {
    const ang = -ap + k * (2 * ap);
    baseVerts.push({ re: rv * Math.cos(ang), im: rv * Math.sin(ang) });
  }

  // Exact circle-inversion generators across each of the p sides of central polygon
  const edgeGens = [];
  for (let k = 0; k < p; k++) {
    const z1 = baseVerts[k];
    const z2 = baseVerts[(k + 1) % p];
    const det = z1.re * z2.im - z1.im * z2.re;
    const r1 = (cAbs2(z1) + 1) * 0.5;
    const r2 = (cAbs2(z2) + 1) * 0.5;
    const cx = (r1 * z2.im - r2 * z1.im) / det;
    const cy = (z1.re * r2 - z2.re * r1) / det;
    const rho = Math.sqrt(cx * cx + cy * cy - 1);
    // Reflection across orthogonal circle (C, rho): (-i*C/rho)*conj(z) + (i/rho)
    edgeGens.push({
      conj: true,
      a: { re: cy / rho, im: -cx / rho },
      b: { re: 0, im: 1 / rho }
    });
  }

  const id = { conj: false, a: { re: 1, im: 0 }, b: { re: 0, im: 0 } };
  const visited = new Set();
  const tiles = [];
  const queue = [{ iso: id, depth: 0 }];

  function keyOf(z) {
    return `${Math.round(z.re * 20000)},${Math.round(z.im * 20000)}`;
  }

  visited.add(keyOf({ re: 0, im: 0 }));

  while (queue.length > 0 && tiles.length < maxTiles) {
    const cur = queue.shift();
    const center = applyIso(cur.iso, { re: 0, im: 0 });
    const verts = baseVerts.map(v => applyIso(cur.iso, v));
    tiles.push({
      depth: cur.depth,
      parity: cur.iso.conj ? 1 : 0,
      center,
      verts
    });
    if (cur.depth >= 4 && tiles.length >= 90) continue;

    for (let k = 0; k < p; k++) {
      const nextIso = composeIso(cur.iso, edgeGens[k]);
      const nc = applyIso(nextIso, { re: 0, im: 0 });
      if (cAbs(nc) > 0.992) continue;
      const key = keyOf(nc);
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push({ iso: nextIso, depth: cur.depth + 1 });
    }
  }

  const coshR = 1 / Math.tan(ap) / Math.tan(aq);
  const tileRadiusH = Math.acosh(coshR);
  const tileArea = Math.PI * (p - 2 - (2 * p) / q);

  return {
    p, q, geomType,
    kind: 'hyperbolic',
    rv,
    tileRadiusH,
    tileArea,
    tiles
  };
}

export function analyzeUltraparallels(lineA, lineB, ptP) {
  // Move ptP to origin via Mobius translation w = ptP -> all geodesics through P become straight diameters!
  const a0 = mobiusTranslate(lineA, ptP);
  const b0 = mobiusTranslate(lineB, ptP);
  const L = fullGeodesicEndpoints(a0, b0);

  let dPerp = 0;
  let perpFoot0 = { re: 0, im: 0 };
  if (L.isLine) {
    dPerp = 0;
  } else {
    const cDist = Math.hypot(L.cx, L.cy);
    const closestRad = Math.max(0, cDist - L.R);
    dPerp = 2 * Math.atanh(Math.min(0.999999, closestRad));
    const ux = L.cx / (cDist || 1), uy = L.cy / (cDist || 1);
    perpFoot0 = { re: ux * closestRad, im: uy * closestRad };
  }

  const angleParallelism = 2 * Math.atan(Math.exp(-dPerp));
  const perpFoot = mobiusInverseTranslate(perpFoot0, ptP);
  const e1 = mobiusInverseTranslate(L.e1, ptP);
  const e2 = mobiusInverseTranslate(L.e2, ptP);

  // Also sample a fan of ultraparallel lines through origin (outside limiting angle cone)
  const midAng = Math.atan2(perpFoot0.im, perpFoot0.re);
  const limitHalfCone = angleParallelism;
  const ultraCone = Math.max(0.05, Math.PI / 2 - limitHalfCone);
  const ultraparallels = [];
  for (let s = -2; s <= 2; s++) {
    if (s === 0) continue;
    // Perpendicular to perp ray is midAng + PI/2; ultraparallels sweep +/- around midAng + PI/2
    const ang = midAng + Math.PI / 2 + (s / 2.4) * ultraCone;
    const uEnd1 = mobiusInverseTranslate({ re: Math.cos(ang), im: Math.sin(ang) }, ptP);
    const uEnd2 = mobiusInverseTranslate({ re: -Math.cos(ang), im: -Math.sin(ang) }, ptP);
    ultraparallels.push([uEnd1, uEnd2]);
  }

  return {
    dPerp,
    angleParallelismDeg: (angleParallelism * 180) / Math.PI,
    perpFoot,
    limitingTargets: [e1, e2],
    ultraparallels
  };
}

export function analyzeHyperbolicTriangle(A, B, C) {
  function vertexAngle(V, P, Q) {
    const p = mobiusTranslate(P, V);
    const q = mobiusTranslate(Q, V);
    const ap = Math.atan2(p.im, p.re);
    const aq = Math.atan2(q.im, q.re);
    let diff = Math.abs(ap - aq);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    return diff;
  }
  const alpha = vertexAngle(A, B, C);
  const beta = vertexAngle(B, A, C);
  const gamma = vertexAngle(C, A, B);
  const sumRad = alpha + beta + gamma;
  return {
    anglesDeg: [(alpha * 180) / Math.PI, (beta * 180) / Math.PI, (gamma * 180) / Math.PI],
    sumDeg: (sumRad * 180) / Math.PI,
    area: Math.max(0, Math.PI - sumRad),
    sidesH: [hyperbolicDist(B, C), hyperbolicDist(A, C), hyperbolicDist(A, B)]
  };
}

// ==================== MODULE 3: GROWTH & CURVATURE LAWS ====================

export function computeGrowthAnalysis(incEvery = 4, stitchH = 0.86, baseN = 8, maxRow = 12) {
  const alpha = incEvery <= 0 ? 1 : 1 + 1 / incEvery;
  const R = alpha > 1 ? stitchH / Math.log(alpha) : Infinity;
  const K = Number.isFinite(R) ? -1 / (R * R) : 0;

  const series = [];
  for (let r = 0; r <= maxRow; r++) {
    const s = r * stitchH;
    const crochetN = baseN * Math.pow(alpha, r);
    const euclidL = 2 * Math.PI * (s + (baseN / (2 * Math.PI)));
    const sphereR = 4.2;
    const sphereL = 2 * Math.PI * sphereR * Math.sin(Math.min(Math.PI, (s + 0.6) / sphereR));
    const hypL = Number.isFinite(R)
      ? baseN * Math.exp(s / R) // pure exponential ring match
      : baseN;
    series.push({
      r,
      s,
      crochetN,
      euclidL,
      sphereL: Math.max(0, sphereL),
      hypL,
      hypSinh: Number.isFinite(R) ? 2 * Math.PI * R * Math.sinh((s + R * Math.asinh(baseN / (2 * Math.PI * R))) / R) : euclidL
    });
  }

  return {
    incEvery,
    alpha,
    R,
    K,
    row12Multiplier: Math.pow(alpha, maxRow),
    series
  };
}

// ==================== MODULE 4: RIEMANNIAN GEODESIC DEVIATION ODE ====================

export function solveMongeGeodesics(surfaceType = 'saddle', kappa = 0.85, tMax = 2.6, dt = 0.025) {
  // Surface z = f(x, y)
  function evalDeriv(x, y) {
    if (surfaceType === 'flat') {
      return { z: 0, fx: 0, fy: 0, fxx: 0, fxy: 0, fyy: 0, K: 0 };
    }
    if (surfaceType === 'sphere') {
      // Parabolic spherical dome cap z = -0.5 * k * (x^2 + y^2) (K > 0 everywhere)
      const k = kappa * 0.72;
      const fx = -k * x, fy = -k * y;
      const denom = 1 + fx * fx + fy * fy;
      return {
        z: -0.5 * k * (x * x + y * y) + 0.65,
        fx, fy, fxx: -k, fxy: 0, fyy: -k,
        K: (k * k) / (denom * denom)
      };
    }
    // Hyperbolic saddle z = 0.5 * kappa * (x^2 - y^2)
    const fx = kappa * x, fy = -kappa * y;
    const denom = 1 + fx * fx + fy * fy;
    return {
      z: 0.5 * kappa * (x * x - y * y),
      fx, fy, fxx: kappa, fxy: 0, fyy: -kappa,
      K: -(kappa * kappa) / (denom * denom)
    };
  }

  function accel(x, y, vx, vy) {
    const d = evalDeriv(x, y);
    const denom = 1 + d.fx * d.fx + d.fy * d.fy;
    const second = d.fxx * vx * vx + 2 * d.fxy * vx * vy + d.fyy * vy * vy;
    return {
      ax: (-d.fx * second) / denom,
      ay: (-d.fy * second) / denom
    };
  }

  function integrateRay(x0, y0, vx0, vy0) {
    let x = x0, y = y0, vx = vx0, vy = vy0;
    const pts = [];
    const steps = Math.round(tMax / dt);
    for (let i = 0; i <= steps; i++) {
      const d = evalDeriv(x, y);
      pts.push({ x, y, z: d.z, K: d.K, t: i * dt });
      if (Math.hypot(x, y) > 2.25) break;
      // RK4
      const a1 = accel(x, y, vx, vy);
      const k1x = vx, k1y = vy, k1vx = a1.ax, k1vy = a1.ay;

      const x2 = x + 0.5 * dt * k1x, y2 = y + 0.5 * dt * k1y;
      const vx2 = vx + 0.5 * dt * k1vx, vy2 = vy + 0.5 * dt * k1vy;
      const a2 = accel(x2, y2, vx2, vy2);
      const k2x = vx2, k2y = vy2, k2vx = a2.ax, k2vy = a2.ay;

      const x3 = x + 0.5 * dt * k2x, y3 = y + 0.5 * dt * k2y;
      const vx3 = vx + 0.5 * dt * k2vx, vy3 = vy + 0.5 * dt * k2vy;
      const a3 = accel(x3, y3, vx3, vy3);
      const k3x = vx3, k3y = vy3, k3vx = a3.ax, k3vy = a3.ay;

      const x4 = x + dt * k3x, y4 = y + dt * k3y;
      const vx4 = vx + dt * k3vx, vy4 = vy + dt * k3vy;
      const a4 = accel(x4, y4, vx4, vy4);
      const k4x = vx4, k4y = vy4, k4vx = a4.ax, k4vy = a4.ay;

      x += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
      y += (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
      vx += (dt / 6) * (k1vx + 2 * k2vx + 2 * k3vx + k4vx);
      vy += (dt / 6) * (k1vy + 2 * k2vy + 2 * k3vy + k4vy);
    }
    return pts;
  }

  // Launch 5 initially parallel rays (perpendicular to x = -1.25)
  const rays = [];
  const yOffsets = [-0.46, -0.23, 0.0, 0.23, 0.46];
  for (const y0 of yOffsets) {
    // Normalize initial tangent vector on surface so speed = 1.0
    const d0 = evalDeriv(-1.25, y0);
    const speed3D = Math.sqrt(1 + d0.fx * d0.fx);
    rays.push(integrateRay(-1.25, y0, 1.0 / speed3D, 0.0));
  }

  // Measure outer separation growth from start to end
  const rTop = rays[0];
  const rBot = rays[rays.length - 1];
  const startGap = Math.hypot(
    rTop[0].x - rBot[0].x,
    rTop[0].y - rBot[0].y,
    rTop[0].z - rBot[0].z
  );
  const endIdx = Math.min(rTop.length, rBot.length) - 1;
  const endGap = Math.hypot(
    rTop[endIdx].x - rBot[endIdx].x,
    rTop[endIdx].y - rBot[endIdx].y,
    rTop[endIdx].z - rBot[endIdx].z
  );

  return {
    surfaceType,
    kappa,
    centerK: evalDeriv(0, 0).K,
    rays,
    startGap,
    endGap,
    gapRatio: endGap / (startGap || 1)
  };
}
