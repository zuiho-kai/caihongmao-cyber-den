// Martinez-Rueda Segment Arrangement & Half-Edge Graph Faces Engine
// Coordinate frame: standard Cartesian (+x right, +y up).

const EPS = 1e-9;

export function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function pointKey(p, scale = 1e6) {
  return `${Math.round(p.x * scale)},${Math.round(p.y * scale)}`;
}

// Lior Sinai's snap_to_grid: checks if a snapped point already exists within 0.5 * step
// before rounding, preventing drift like 0.007812500005 -> 0.007813 when 0.007812 exists.
export class SnapGrid {
  constructor(step = 1e-5) {
    this.step = step;
    this.half = step * 0.5;
    this.points = [];
    this.stats = { snappedExisting: 0, roundedNew: 0, naiveDiffs: 0 };
  }

  snap(x, y) {
    const step = this.step;
    const half = this.half;
    for (let i = 0; i < this.points.length; i++) {
      const p = this.points[i];
      if (Math.abs(x - p.x) <= half && Math.abs(y - p.y) <= half) {
        const nx = Math.round(x / step) * step;
        const ny = Math.round(y / step) * step;
        if (Math.abs(nx - p.x) > step * 0.1 || Math.abs(ny - p.y) > step * 0.1) {
          this.stats.naiveDiffs++;
        }
        this.stats.snappedExisting++;
        return { x: p.x, y: p.y };
      }
    }
    const rx = Math.round(x / step) * step;
    const ry = Math.round(y / step) * step;
    // Normalize -0
    const pt = { x: rx === 0 ? 0 : rx, y: ry === 0 ? 0 : ry };
    this.points.push(pt);
    this.stats.roundedNew++;
    return pt;
  }

  seed(rings) {
    for (const ring of rings) {
      for (const p of ring) {
        this.snap(p.x, p.y);
      }
    }
  }
}

function cross(ax, ay, bx, by) {
  return ax * by - ay * bx;
}

// Computes exact intersection parameters along segment AB and CD.
// Returns array of { tA, tB, x, y }. Handles proper crossings, endpoint touches, and collinear overlap.
export function segmentIntersections(a, b, c, d) {
  const rx = b.x - a.x;
  const ry = b.y - a.y;
  const sx = d.x - c.x;
  const sy = d.y - c.y;
  const rxs = cross(rx, ry, sx, sy);
  const qpx = c.x - a.x;
  const qpy = c.y - a.y;
  const qpxr = cross(qpx, qpy, rx, ry);

  const rLen = Math.hypot(rx, ry);
  const sLen = Math.hypot(sx, sy);
  if (rLen < EPS || sLen < EPS) return [];

  if (Math.abs(rxs) < EPS * rLen * sLen) {
    // Parallel; check collinearity
    if (Math.abs(qpxr) > 1e-6 * rLen) return [];
    const rr = rx * rx + ry * ry;
    const ss = sx * sx + sy * sy;
    const t0 = (qpx * rx + qpy * ry) / rr;
    const t1 = ((d.x - a.x) * rx + (d.y - a.y) * ry) / rr;
    const u0 = (-qpx * sx - qpy * sy) / ss;
    const u1 = ((b.x - c.x) * sx + (b.y - c.y) * sy) / ss;
    const res = [];
    for (const [t, p] of [[t0, c], [t1, d]]) {
      if (t > 1e-8 && t < 1 - 1e-8) res.push({ tA: t, tB: null, x: p.x, y: p.y });
    }
    for (const [u, p] of [[u0, a], [u1, b]]) {
      if (u > 1e-8 && u < 1 - 1e-8) res.push({ tA: null, tB: u, x: p.x, y: p.y });
    }
    return res;
  }

  const t = cross(qpx, qpy, sx, sy) / rxs;
  const u = qpxr / rxs;
  const tol = 1e-8;
  if (t >= -tol && t <= 1 + tol && u >= -tol && u <= 1 + tol) {
    const ct = Math.max(0, Math.min(1, t));
    const cu = Math.max(0, Math.min(1, u));
    return [{
      tA: ct,
      tB: cu,
      x: a.x + ct * rx,
      y: a.y + ct * ry,
    }];
  }
  return [];
}

// Winding number & even-odd point-in-polygon for a list of closed rings
export function pointWinding(px, py, rings) {
  let wn = 0;
  let crossings = 0;
  for (const ring of rings) {
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % n];
      if ((a.y <= py && b.y > py) || (b.y <= py && a.y > py)) {
        const xInt = a.x + ((py - a.y) * (b.x - a.x)) / (b.y - a.y);
        if (px < xInt) crossings++;
      }
      if (a.y <= py) {
        if (b.y > py && cross(b.x - a.x, b.y - a.y, px - a.x, py - a.y) > 0) wn++;
      } else {
        if (b.y <= py && cross(b.x - a.x, b.y - a.y, px - a.x, py - a.y) < 0) wn--;
      }
    }
  }
  return { insideEvenOdd: (crossings & 1) === 1, insideNonZero: wn !== 0, wn };
}

export function isInsideRings(px, py, rings, fillRule = 'EVEN_ODD') {
  if (!rings || rings.length === 0) return false;
  const w = pointWinding(px, py, rings);
  return fillRule === 'NON_ZERO' ? w.insideNonZero : w.insideEvenOdd;
}

function pointSegDist(px, py, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  if (l2 < 1e-18) return Math.hypot(px - a.x, py - a.y);
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2));
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

function canonicalOrder(a, b) {
  if (a.x < b.x - 1e-11 || (Math.abs(a.x - b.x) <= 1e-11 && a.y <= b.y)) {
    return [a, b];
  }
  return [b, a];
}

// Convert input polygon rings (subject + clip) into split atomic segments with Martinez-Rueda
// filledAbove / filledBelow annotations.
// Each input shape item: { ring: [{x,y}, ...], closed: true/false }
export function computeArrangement(subjShapes, clipShapes, op = 'DIFF_1_2', fillRule = 'EVEN_ODD', options = {}) {
  const { keepDegenerate = false, snapStep = 1e-5 } = options;
  const grid = new SnapGrid(snapStep);

  const subjClosedRings = subjShapes.filter(s => s.closed !== false).map(s => s.ring);
  const clipClosedRings = clipShapes.filter(s => s.closed !== false).map(s => s.ring);
  grid.seed(subjShapes.map(s => s.ring));
  grid.seed(clipShapes.map(s => s.ring));

  const rawSegments = [];
  const pushShapes = (shapes, role) => {
    for (const s of shapes) {
      const r = s.ring;
      const count = s.closed === false ? r.length - 1 : r.length;
      for (let i = 0; i < count; i++) {
        const a = grid.snap(r[i].x, r[i].y);
        const b = grid.snap(r[(i + 1) % r.length].x, r[(i + 1) % r.length].y);
        if (dist2(a, b) > 1e-14) {
          rawSegments.push({ a, b, role, ts: [0, 1] });
        }
      }
    }
  };
  pushShapes(subjShapes, 'subj');
  pushShapes(clipShapes, 'clip');

  // Pairwise intersection splitting
  const interPoints = [];
  for (let i = 0; i < rawSegments.length; i++) {
    for (let j = i + 1; j < rawSegments.length; j++) {
      const s1 = rawSegments[i];
      const s2 = rawSegments[j];
      const hits = segmentIntersections(s1.a, s1.b, s2.a, s2.b);
      for (const h of hits) {
        const sp = grid.snap(h.x, h.y);
        if (h.tA !== null && h.tA > 1e-7 && h.tA < 1 - 1e-7) s1.ts.push(h.tA);
        if (h.tB !== null && h.tB > 1e-7 && h.tB < 1 - 1e-7) s2.ts.push(h.tB);
        if (s1.role !== s2.role || (h.tA !== null && h.tA > 1e-6 && h.tA < 1 - 1e-6)) {
          interPoints.push(sp);
        }
      }
    }
  }

  // Deduplicate atomic segments by snapped endpoint pair
  const atomicMap = new Map();
  for (const s of rawSegments) {
    const ts = [...s.ts].sort((u, v) => u - v);
    const cleanT = [ts[0]];
    for (let k = 1; k < ts.length; k++) {
      if (ts[k] - cleanT[cleanT.length - 1] > 1e-7) cleanT.push(ts[k]);
    }
    if (cleanT[cleanT.length - 1] < 1 - 1e-7) cleanT[cleanT.length - 1] = 1;
    const dx = s.b.x - s.a.x;
    const dy = s.b.y - s.a.y;
    for (let k = 0; k < cleanT.length - 1; k++) {
      const t0 = cleanT[k];
      const t1 = cleanT[k + 1];
      const p0 = grid.snap(s.a.x + t0 * dx, s.a.y + t0 * dy);
      const p1 = grid.snap(s.a.x + t1 * dx, s.a.y + t1 * dy);
      if (dist2(p0, p1) < 1e-12) continue;
      const [u, v] = canonicalOrder(p0, p1);
      const key = `${u.x.toFixed(5)},${u.y.toFixed(5)}|${v.x.toFixed(5)},${v.y.toFixed(5)}`;
      if (!atomicMap.has(key)) {
        atomicMap.set(key, { a: u, b: v, roles: new Set([s.role]) });
      } else {
        atomicMap.get(key).roles.add(s.role);
      }
    }
  }

  const allAtomic = [...atomicMap.values()];

  const evalOp = (inSubj, inClip) => {
    switch (op) {
      case 'UNION': return inSubj || inClip;
      case 'INTERSECTION': return inSubj && inClip;
      case 'DIFF_1_2': return inSubj && !inClip;
      case 'DIFF_2_1': return !inSubj && inClip;
      case 'XOR': return inSubj !== inClip;
      case 'SINGLE': return inSubj;
      default: return inSubj || inClip;
    }
  };

  // Compute safe probe distance for each segment and annotate filledAbove / filledBelow
  const annotated = [];
  const kept = [];
  for (const seg of allAtomic) {
    const mx = 0.5 * (seg.a.x + seg.b.x);
    const my = 0.5 * (seg.a.y + seg.b.y);
    const dx = seg.b.x - seg.a.x;
    const dy = seg.b.y - seg.a.y;
    const len = Math.hypot(dx, dy);
    // Canonical direction has dx > 0 (or dx === 0 and dy > 0).
    // Left normal (-dy, dx)/len points ABOVE (positive y) when dx > 0, and LEFT when vertical (dx===0).
    const nx = -dy / len;
    const ny = dx / len;

    let minOther = len * 0.45;
    for (const other of allAtomic) {
      if (other === seg) continue;
      const d = pointSegDist(mx, my, other.a, other.b);
      if (d > 1e-7 && d < minOther) minOther = d;
    }
    const probe = Math.max(1e-5, Math.min(0.08, minOther * 0.35));

    const ax = mx + nx * probe;
    const ay = my + ny * probe;
    const bx = mx - nx * probe;
    const by = my - ny * probe;

    const sAbove = isInsideRings(ax, ay, subjClosedRings, fillRule);
    const sBelow = isInsideRings(bx, by, subjClosedRings, fillRule);
    const cAbove = isInsideRings(ax, ay, clipClosedRings, fillRule);
    const cBelow = isInsideRings(bx, by, clipClosedRings, fillRule);

    const resAbove = evalOp(sAbove, cAbove);
    const resBelow = evalOp(sBelow, cBelow);
    const inResult = resAbove !== resBelow;
    const item = {
      a: seg.a,
      b: seg.b,
      dx,
      dy,
      len,
      roles: [...seg.roles],
      subjAbove: sAbove,
      subjBelow: sBelow,
      clipAbove: cAbove,
      clipBelow: cBelow,
      filledAbove: resAbove,
      filledBelow: resBelow,
      inResult,
    };
    annotated.push(item);
    if (inResult || keepDegenerate) {
      kept.push(item);
    }
  }

  // Build sweep-line sorted events (left-to-right, bottom-to-top)
  const vertexMap = new Map();
  for (const seg of annotated) {
    for (const pt of [seg.a, seg.b]) {
      const k = `${pt.x.toFixed(5)},${pt.y.toFixed(5)}`;
      if (!vertexMap.has(k)) vertexMap.set(k, { x: pt.x, y: pt.y, degree: 0 });
      vertexMap.get(k).degree++;
    }
  }
  const events = [...vertexMap.values()].sort((p, q) => (p.x !== q.x ? p.x - q.x : p.y - q.y));

  return {
    allSegments: annotated,
    resultSegments: kept,
    events,
    intersections: interPoints,
    snapStats: grid.stats,
  };
}

// Baseline: Naive Segment Chaining (fails when >2 segments meet at a vertex!)
export function naiveSegmentChaining(segments) {
  const openChains = [];
  const closedLoops = [];
  const faults = [];
  const key = (p) => `${p.x.toFixed(5)},${p.y.toFixed(5)}`;

  // Degree analysis first for clear diagnostics
  const deg = new Map();
  const ptByKey = new Map();
  for (const s of segments) {
    const ka = key(s.a), kb = key(s.b);
    deg.set(ka, (deg.get(ka) || 0) + 1);
    deg.set(kb, (deg.get(kb) || 0) + 1);
    ptByKey.set(ka, s.a);
    ptByKey.set(kb, s.b);
  }
  const branchVertices = [];
  for (const [k, d] of deg.entries()) {
    if (d !== 2) branchVertices.push({ ...ptByKey.get(k), degree: d });
  }

  for (const seg of segments) {
    let segAdded = false;
    let firstIdx = -1;
    for (let i = 0; i < openChains.length; i++) {
      const ch = openChains[i];
      const head = ch[0];
      const tail = ch[ch.length - 1];
      const ka = key(seg.a), kb = key(seg.b);
      const kh = key(head), kt = key(tail);

      if (ka === kt || kb === kt || ka === kh || kb === kh) {
        if (!segAdded) {
          if (ka === kt) ch.push(seg.b);
          else if (kb === kt) ch.push(seg.a);
          else if (ka === kh) ch.unshift(seg.b);
          else if (kb === kh) ch.unshift(seg.a);
          segAdded = true;
          firstIdx = i;
        } else {
          // Combine two open chains
          const ch1 = openChains[firstIdx];
          const ch2 = openChains[i];
          const c1Head = key(ch1[0]), c1Tail = key(ch1[ch1.length - 1]);
          const c2Head = key(ch2[0]), c2Tail = key(ch2[ch2.length - 1]);
          let merged = null;
          if (c1Tail === c2Head) merged = [...ch1, ...ch2.slice(1)];
          else if (c1Tail === c2Tail) merged = [...ch1, ...ch2.slice(0, -1).reverse()];
          else if (c1Head === c2Tail) merged = [...ch2, ...ch1.slice(1)];
          else if (c1Head === c2Head) merged = [...ch2.slice(1).reverse(), ...ch1];
          if (merged) {
            openChains[firstIdx] = merged;
            openChains.splice(i, 1);
          }
          break;
        }
      }
    }
    if (!segAdded) {
      openChains.push([seg.a, seg.b]);
    } else {
      const ch = openChains[firstIdx];
      if (ch.length >= 3 && key(ch[0]) === key(ch[ch.length - 1])) {
        closedLoops.push(ch.slice(0, -1));
        openChains.splice(firstIdx, 1);
      }
    }
  }

  // Check if any loop self-intersects or if open chains remain
  for (const ch of openChains) {
    faults.push(`未闭合残链 (${ch.length} 顶点)`);
  }
  for (const bv of branchVertices) {
    faults.push(`顶点 (${bv.x.toFixed(2)}, ${bv.y.toFixed(2)}) 度数=${bv.degree} ≠ 2`);
  }

  return {
    closedLoops,
    openChains,
    branchVertices,
    failed: openChains.length > 0 || branchVertices.some(v => v.degree > 2 || v.degree === 1),
    faults,
  };
}

export function signedArea(pts) {
  let sum = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    sum += a.x * b.y - a.y * b.x;
  }
  return 0.5 * sum;
}

export function pointInPoly(pt, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    // If on boundary vertex, treat carefully; caller handles shared vertices separately
    const intersect = ((yi > pt.y) !== (yj > pt.y)) &&
      (pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function interiorSamplePoint(poly) {
  // Centroid works for convex; for concave, test midpoint of ear or horizontal ray midpoints
  let cx = 0, cy = 0;
  for (const p of poly) { cx += p.x; cy += p.y; }
  cx /= poly.length; cy /= poly.length;
  if (pointInPoly({ x: cx, y: cy }, poly)) return { x: cx, y: cy };
  // Scanline slice at midpoint y of an edge
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const my = 0.5 * (a.y + b.y);
    const xs = [];
    for (let k = 0; k < poly.length; k++) {
      const p = poly[k], q = poly[(k + 1) % poly.length];
      if ((p.y <= my && q.y > my) || (q.y <= my && p.y > my)) {
        xs.push(p.x + ((my - p.y) * (q.x - p.x)) / (q.y - p.y));
      }
    }
    xs.sort((u, v) => u - v);
    if (xs.length >= 2) {
      const cand = { x: 0.5 * (xs[0] + xs[1]), y: my };
      if (pointInPoly(cand, poly)) return cand;
    }
  }
  return poly[0];
}

// Lior Sinai's O(E) Graph Faces Computation + Is hole? + MERGE_FACES / SPLIT_FACES
export function computeGraphFaces(segments) {
  const key = (p) => `${p.x.toFixed(5)},${p.y.toFixed(5)}`;
  const edgeKey = (u, v) => `${key(u)}->${key(v)}`;

  const nodes = new Map(); // nodeKey -> { pt, halfEdges: [] }
  const segLookup = new Map();

  for (const seg of segments) {
    const ka = key(seg.a), kb = key(seg.b);
    if (ka === kb) continue;
    if (!nodes.has(ka)) nodes.set(ka, { key: ka, pt: seg.a, halfEdges: [] });
    if (!nodes.has(kb)) nodes.set(kb, { key: kb, pt: seg.b, halfEdges: [] });

    const fwd = { from: seg.a, to: seg.b, fromKey: ka, toKey: kb, seg, angle: Math.atan2(seg.b.y - seg.a.y, seg.b.x - seg.a.x) };
    const rev = { from: seg.b, to: seg.a, fromKey: kb, toKey: ka, seg, angle: Math.atan2(seg.a.y - seg.b.y, seg.a.x - seg.b.x) };
    nodes.get(ka).halfEdges.push(fwd);
    nodes.get(kb).halfEdges.push(rev);
    segLookup.set(edgeKey(seg.a, seg.b), seg);
    segLookup.set(edgeKey(seg.b, seg.a), seg);
  }

  // Sort half-edges clockwise around each node (descending atan2)
  for (const node of nodes.values()) {
    node.halfEdges.sort((e1, e2) => e2.angle - e1.angle);
  }

  // Map Connections: connections[(e_{i+1}.to, node)] = e_i
  const connections = new Map();
  const halfEdgeByKey = new Map();
  for (const node of nodes.values()) {
    const hes = node.halfEdges;
    const m = hes.length;
    for (let i = 0; i < m; i++) {
      const eCurr = hes[i];
      const eNext = hes[(i + 1) % m];
      const incomingKey = `${eNext.toKey}->${node.key}`;
      connections.set(incomingKey, eCurr);
      halfEdgeByKey.set(`${eCurr.fromKey}->${eCurr.toKey}`, eCurr);
    }
  }

  // Walk Connections
  const visited = new Set();
  const rawFaces = [];
  for (const startKey of connections.keys()) {
    if (visited.has(startKey)) continue;
    let currKey = startKey;
    const chain = [];
    let guard = 0;
    while (!visited.has(currKey) && guard++ < 50000) {
      visited.add(currKey);
      const he = halfEdgeByKey.get(currKey);
      chain.push(he);
      const nxtHe = connections.get(currKey);
      currKey = `${nxtHe.fromKey}->${nxtHe.toKey}`;
    }
    if (chain.length > 0) {
      const pts = chain.map(he => he.from);
      const area = signedArea(pts);
      const isDegenerate = Math.abs(area) < 1e-7;
      const isCCW = area > 0;

      // Is hole? Majority vote over boundary edges (edges with filledAbove !== filledBelow).
      // Dangling spikes/antennas (filledAbove === filledBelow) are non-boundary and do not vote.
      let fillVotes = 0;
      let holeVotes = 0;
      const edgeVotes = [];
      for (const he of chain) {
        const dx = he.to.x - he.from.x;
        if (Math.abs(dx) < 1e-10) continue;
        const ab = he.seg.filledAbove;
        const bl = he.seg.filledBelow;
        if (ab === bl) continue;
        const filledInner = isCCW
          ? (dx > 0 ? ab : bl)
          : (dx > 0 ? bl : ab);
        if (filledInner) fillVotes++;
        else holeVotes++;
        edgeVotes.push({ from: he.from, to: he.to, dx, filledInner });
      }
      // Fallback for all-vertical (shouldn't happen with nonzero area)
      const isHole = isDegenerate ? false : (holeVotes > fillVotes);
      const vertexKeys = new Set(chain.map(he => he.fromKey));
      rawFaces.push({
        id: rawFaces.length,
        chain,
        pts,
        area,
        absArea: Math.abs(area),
        isCCW,
        isExterior: !isDegenerate && isCCW,
        isInterior: !isDegenerate && !isCCW,
        isDegenerate,
        isHole,
        fillVotes,
        holeVotes,
        edgeVotes,
        vertexKeys,
      });
    }
  }

  // MERGE_FACES
  const mergePolys = rawFaces
    .filter(f => f.isExterior && !f.isHole)
    .map(f => ({ faceId: f.id, pts: f.pts, area: f.absArea, holes: [], face: f }));
  const mergeHoles = rawFaces
    .filter(f => f.isInterior && f.isHole)
    .map(f => ({ faceId: f.id, pts: f.pts, area: f.absArea, face: f }));

  // Match each hole to smallest containing parent polygon
  const sortedMergePolys = [...mergePolys].sort((a, b) => a.area - b.area);
  for (const h of mergeHoles) {
    const sample = interiorSamplePoint(h.pts);
    for (const p of sortedMergePolys) {
      if (p.area > h.area && pointInPoly(sample, p.pts)) {
        p.holes.push(h);
        break;
      }
    }
  }

  // SPLIT_FACES with recursive frontier pass tracking!
  const exteriorSeeds = rawFaces.filter(f => f.isExterior && !f.isHole);
  const frontierPts = new Set();
  for (const ef of exteriorSeeds) {
    for (const vk of ef.vertexKeys) frontierPts.add(vk);
  }

  const interiorFill = rawFaces.filter(f => f.isInterior && !f.isHole);
  const interiorHole = rawFaces.filter(f => f.isInterior && f.isHole);

  const selectedFill = [];
  const remainingFill = new Set(interiorFill);
  const splitPasses = [];

  let changed = true;
  let passNum = 1;
  while (changed && passNum <= 32) {
    changed = false;
    const newlyAdded = [];
    for (const f of [...remainingFill]) {
      let touches = false;
      for (const vk of f.vertexKeys) {
        if (frontierPts.has(vk)) { touches = true; break; }
      }
      if (touches) {
        newlyAdded.push(f);
        remainingFill.delete(f);
        changed = true;
      }
    }
    if (newlyAdded.length > 0) {
      for (const f of newlyAdded) {
        for (const vk of f.vertexKeys) frontierPts.add(vk);
        selectedFill.push({
          faceId: f.id,
          pts: [...f.pts].reverse(), // reversed to CCW convention
          area: f.absArea,
          pass: passNum,
          holes: [],
          face: f,
        });
      }
      splitPasses.push({ pass: passNum, faceIds: newlyAdded.map(f => f.id) });
      passNum++;
    }
  }

  // Holes in SPLIT_FACES: interior holes NOT touching the final exterior frontier
  const splitHoles = [];
  for (const h of interiorHole) {
    let touches = false;
    for (const vk of h.vertexKeys) {
      if (frontierPts.has(vk)) { touches = true; break; }
    }
    if (!touches) {
      splitHoles.push({ faceId: h.id, pts: h.pts, area: h.absArea, face: h });
    }
  }
  const sortedSplitPolys = [...selectedFill].sort((a, b) => a.area - b.area);
  for (const h of splitHoles) {
    const sample = interiorSamplePoint(h.pts);
    for (const p of sortedSplitPolys) {
      if (p.area > h.area && pointInPoly(sample, p.pts)) {
        p.holes.push(h);
        break;
      }
    }
  }

  // Double-area invariant check
  const extAreaSum = rawFaces.filter(f => f.isExterior).reduce((s, f) => s + f.absArea, 0);
  const intAreaSum = rawFaces.filter(f => f.isInterior).reduce((s, f) => s + f.absArea, 0);

  return {
    nodes,
    connections,
    rawFaces,
    degenerateFaces: rawFaces.filter(f => f.isDegenerate),
    merge: { polygons: mergePolys, holes: mergeHoles },
    split: { polygons: selectedFill, holes: splitHoles, passes: splitPasses },
    doubleAreaCheck: { extAreaSum, intAreaSum, totalGraphFacesArea: extAreaSum + intAreaSum },
  };
}

// =========================================================================
// Preset Generators (matching Lior Sinai's blog diagrams faithfully)
// =========================================================================

export function makeSpiralStarPreset(offsetX = 0, offsetY = 0) {
  // Archimedean spiral ribbon + 5-pointed star
  const outer = [];
  const inner = [];
  const N = 84;
  const maxTheta = 4.65 * Math.PI;
  const a = 0.68;
  const width = 2.1;
  for (let i = 0; i <= N; i++) {
    const th = (i / N) * maxTheta;
    const r = a * th + 1.0;
    const rOut = r + width * 0.5;
    const rIn = Math.max(0.25, r - width * 0.5);
    outer.push({ x: rOut * Math.cos(th), y: rOut * Math.sin(th) });
    inner.push({ x: rIn * Math.cos(th), y: rIn * Math.sin(th) });
  }
  const spiral = [...outer, ...inner.reverse()];

  const star = [];
  const R1 = 15.8;
  const R2 = 6.2;
  for (let k = 0; k < 10; k++) {
    const ang = Math.PI / 2 + (k * Math.PI) / 5;
    const rad = k % 2 === 0 ? R1 : R2;
    star.push({ x: offsetX + rad * Math.cos(ang), y: offsetY + rad * Math.sin(ang) });
  }
  return {
    subj: [{ ring: spiral, closed: true }],
    clip: [{ ring: star, closed: true }],
  };
}

export function makeImproperPreset(kind = 'bowtie') {
  if (kind === 'antennas') {
    // Left panel of improper.png: filled triangle + two zero-area antenna lines at apex
    return {
      subj: [
        { ring: [{ x: -5, y: -4 }, { x: 5, y: -4 }, { x: 0, y: 2 }], closed: true },
        { ring: [{ x: -4.2, y: 6.2 }, { x: 0, y: 2 }, { x: 4.2, y: 6.2 }], closed: false },
      ],
      clip: [],
      op: 'SINGLE',
      keepDegenerate: true,
    };
  }
  if (kind === 'bowtie') {
    // Middle panel of improper.png: hourglass / self-touching bowtie
    return {
      subj: [
        { ring: [{ x: -3.6, y: -5 }, { x: 3.6, y: -5 }, { x: 0, y: -0.6 }, { x: 4.4, y: 2.5 }, { x: 1.5, y: 6.2 }, { x: -4.2, y: 4.5 }, { x: 0, y: -0.6 }], closed: true },
      ],
      clip: [],
      op: 'SINGLE',
      keepDegenerate: true,
    };
  }
  // Right panel of improper.png: triangle with crossing chord / stray segment
  return {
    subj: [
      { ring: [{ x: -4.8, y: 3.6 }, { x: -0.6, y: -5.4 }, { x: 5.0, y: 5.4 }], closed: true },
      { ring: [{ x: -2.5, y: 4.2 }, { x: 5.8, y: -3.2 }], closed: false },
    ],
    clip: [],
    op: 'SINGLE',
    keepDegenerate: true,
  };
}

export function makeFaceSelectionCase(caseIdx = 2) {
  // Exact 4 cases from Lior Sinai's face_selection.png:
  // Outer triangle: (1,1), (9,1), (5,6) (recentered around (5,3.5))
  const subj = [{ ring: [{ x: 1, y: 1 }, { x: 9, y: 1 }, { x: 5, y: 6 }], closed: true }];
  let clip;
  if (caseIdx === 1) {
    // Crosses outer boundary -> 1 concave polygon
    clip = [{ ring: [{ x: 1.2, y: 4.0 }, { x: 5.0, y: 4.0 }, { x: 3.0, y: 2.0 }], closed: true }];
  } else if (caseIdx === 2) {
    // Touches left edge at (3, 3.5) -> SPLIT gives pinched concave keyhole; MERGE gives outer + explicit hole
    clip = [{ ring: [{ x: 3.0, y: 3.5 }, { x: 6.0, y: 3.5 }, { x: 5.0, y: 2.0 }], closed: true }];
  } else if (caseIdx === 3) {
    // Touches all 3 edges: (3, 3.5), (7, 3.5), (5, 1) -> SPLIT gives 3 triangles; MERGE gives outer + hole
    clip = [{ ring: [{ x: 3.0, y: 3.5 }, { x: 7.0, y: 3.5 }, { x: 5.0, y: 1.0 }], closed: true }];
  } else {
    // Strictly inside -> both give outer + explicit hole
    clip = [{ ring: [{ x: 4.0, y: 3.5 }, { x: 6.0, y: 3.5 }, { x: 5.0, y: 2.0 }], closed: true }];
  }
  return { subj, clip, op: 'DIFF_1_2' };
}

// Expanding Frontier cascade (from split_faces_expanding_frontier.png, depth k=3..6)
// Constructs a sequence y1 (annulus outer), y2, y3, ... each touching previous along frontier!
export function makeExpandingFrontier(depth = 4) {
  // Base big frame y1: outer (0,6)-(10,6)-(5,1), hole (2,5)-(8,5)-(5,1)
  const subj = [
    { ring: [{ x: 0, y: 6 }, { x: 10, y: 6 }, { x: 5, y: 1 }], closed: true },
  ];
  const clip = [
    { ring: [{ x: 2, y: 5 }, { x: 8, y: 5 }, { x: 5, y: 1 }], closed: true },
  ];

  // Now create cascade inside the hollow triangle (2,5)-(8,5)-(5,1):
  // Wait: to keep each triangle distinct in the union while sharing ONLY a pinch vertex with the prior layer,
  // alternate pointing UP and DOWN touching at apex vertices!
  // y2 touches y1 hole top at (5,5) with base at y=4.05: (3.5, 4.05)-(6.5, 4.05)-(5, 5)
  // y3 touches y2 base midpoint (5, 4.05) pointing down to (5, 3.10) or inverted!
  const yTop = 5.0;
  const yBot = 1.6;
  const span = yTop - yBot;
  const stepH = span / depth;
  const cascadePolys = [];
  for (let i = 0; i < depth; i++) {
    const ya = yTop - i * stepH;
    const yb = ya - stepH;
    // Inner hole half-width at y is 3 * (y - 1) / 4; stay safely inside (56% of width)
    const holeHalfWAtYb = 3.0 * (yb - 1.0) / 4.0;
    const hw = Math.max(0.18, holeHalfWAtYb * 0.62);
    const tri = [
      { x: 5 - hw, y: yb },
      { x: 5 + hw, y: yb },
      { x: 5, y: ya },
    ];
    cascadePolys.push(tri);
  }
  return { subj, clip, cascadePolys };
}

export function buildFrontierArrangement(depth = 4) {
  const { subj, clip, cascadePolys } = makeExpandingFrontier(depth);
  // First compute y1 = subj - clip
  const frameArr = computeArrangement(subj, clip, 'DIFF_1_2', 'EVEN_ODD');
  // Then union all cascadePolys (since they touch at single vertices (5, ya), they have no overlapping edges!)
  const allSegs = [...frameArr.resultSegments];
  const grid = new SnapGrid(1e-5);
  for (const s of allSegs) { grid.snap(s.a.x, s.a.y); grid.snap(s.b.x, s.b.y); }
  for (const tri of cascadePolys) {
    const triArr = computeArrangement([{ ring: tri, closed: true }], [], 'SINGLE', 'EVEN_ODD');
    for (const s of triArr.resultSegments) {
      allSegs.push(s);
    }
  }
  const faces = computeGraphFaces(allSegs);
  return { allSegs, faces, cascadeCount: cascadePolys.length };
}
