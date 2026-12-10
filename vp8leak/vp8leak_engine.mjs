// Pure ES module engine for Lab 41: WebP (VP8) vs JPEG Redaction Leakage Forensics
// Zero external dependencies; works identically in Node.js (unit tests) and browser.

// Standard JPEG Luminance Quantization Matrix (Annex K.1)
export const JPEG_STD_LUMA_Q = [
  16, 11, 10, 16, 24, 40, 51, 61,
  12, 12, 14, 19, 26, 58, 60, 55,
  14, 13, 16, 24, 40, 57, 69, 56,
  14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77,
  24, 35, 55, 64, 81, 104, 113, 92,
  49, 64, 78, 87, 103, 121, 120, 101,
  72, 92, 95, 98, 112, 100, 103, 99,
];

const COS_TABLE = (() => {
  const tbl = new Float64Array(64);
  for (let u = 0; u < 8; u++) {
    for (let x = 0; x < 8; x++) {
      tbl[u * 8 + x] = Math.cos(((2 * x + 1) * u * Math.PI) / 16);
    }
  }
  return tbl;
})();

export function scaleJpegQuantTable(quality) {
  const q = Math.max(1, Math.min(100, Math.round(quality)));
  const scale = q < 50 ? Math.floor(5000 / q) : 200 - 2 * q;
  const out = new Int32Array(64);
  for (let i = 0; i < 64; i++) {
    out[i] = Math.max(1, Math.min(255, Math.floor((JPEG_STD_LUMA_Q[i] * scale + 50) / 100)));
  }
  return out;
}

export function dct8x8(block64) {
  const tmp = new Float64Array(64);
  const coeff = new Float64Array(64);
  // 1D rows
  for (let r = 0; r < 8; r++) {
    for (let u = 0; u < 8; u++) {
      let sum = 0;
      for (let x = 0; x < 8; x++) {
        sum += (block64[r * 8 + x] - 128) * COS_TABLE[u * 8 + x];
      }
      const alpha = u === 0 ? Math.SQRT1_2 : 1;
      tmp[r * 8 + u] = 0.5 * alpha * sum;
    }
  }
  // 1D cols
  for (let c = 0; c < 8; c++) {
    for (let v = 0; v < 8; v++) {
      let sum = 0;
      for (let y = 0; y < 8; y++) {
        sum += tmp[y * 8 + c] * COS_TABLE[v * 8 + y];
      }
      const alpha = v === 0 ? Math.SQRT1_2 : 1;
      coeff[v * 8 + c] = 0.5 * alpha * sum;
    }
  }
  return coeff;
}

export function idct8x8(coeff64) {
  const tmp = new Float64Array(64);
  const out = new Uint8ClampedArray(64);
  for (let r = 0; r < 8; r++) {
    for (let x = 0; x < 8; x++) {
      let sum = 0;
      for (let u = 0; u < 8; u++) {
        const alpha = u === 0 ? Math.SQRT1_2 : 1;
        sum += alpha * coeff64[r * 8 + u] * COS_TABLE[u * 8 + x];
      }
      tmp[r * 8 + x] = 0.5 * sum;
    }
  }
  for (let c = 0; c < 8; c++) {
    for (let y = 0; y < 8; y++) {
      let sum = 0;
      for (let v = 0; v < 8; v++) {
        const alpha = v === 0 ? Math.SQRT1_2 : 1;
        sum += alpha * tmp[v * 8 + c] * COS_TABLE[v * 8 + y];
      }
      out[y * 8 + c] = Math.round(0.5 * sum + 128);
    }
  }
  return out;
}

/**
 * Pure block-wise JPEG encode/decode on an 8-bit grayscale WxH image (W,H multiples of 8).
 * Demonstrates exact block isolation: changing pixels inside block B never alters any pixel outside B.
 */
export function jpegRoundtripGray(pixels, width, height, quality = 50) {
  const qtbl = scaleJpegQuantTable(quality);
  const out = new Uint8ClampedArray(width * height);
  const blk = new Float64Array(64);
  for (let by = 0; by < height; by += 8) {
    for (let bx = 0; bx < width; bx += 8) {
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          const sx = Math.min(width - 1, bx + x);
          const sy = Math.min(height - 1, by + y);
          blk[y * 8 + x] = pixels[sy * width + sx];
        }
      }
      const c = dct8x8(blk);
      for (let i = 0; i < 64; i++) {
        const q = Math.round(c[i] / qtbl[i]);
        c[i] = q * qtbl[i];
      }
      const rec = idct8x8(c);
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          if (bx + x < width && by + y < height) {
            out[(by + y) * width + (bx + x)] = rec[y * 8 + x];
          }
        }
      }
    }
  }
  return out;
}

export function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

/**
 * Compute VP8-style 4x4/16x16 intra prediction block on a reconstructed grid.
 * mode: 'DC' | 'V' | 'H' | 'TM'
 * Demonstrates causal propagation from left (L), top (T), and top-left (TL) boundaries.
 */
export function vp8PredictBlock(rec, width, bx, by, size, mode) {
  const pred = new Int16Array(size * size);
  const hasTop = by > 0;
  const hasLeft = bx > 0;

  // Fetch boundary neighbors (default 127/129 per RFC 6386 Sec. 12.2/12.3)
  const top = new Int16Array(size);
  const left = new Int16Array(size);
  for (let i = 0; i < size; i++) {
    top[i] = hasTop ? rec[(by - 1) * width + (bx + i)] : 127;
    left[i] = hasLeft ? rec[(by + i) * width + (bx - 1)] : 129;
  }
  const tl = hasTop && hasLeft ? rec[(by - 1) * width + (bx - 1)] : (hasTop ? 129 : 127);

  if (mode === 'V') {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) pred[y * size + x] = top[x];
    }
  } else if (mode === 'H') {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) pred[y * size + x] = left[y];
    }
  } else if (mode === 'TM') {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        pred[y * size + x] = clampByte(left[y] + top[x] - tl);
      }
    }
  } else {
    // DC_PRED
    let sum = 0;
    let cnt = 0;
    if (hasTop) {
      for (let i = 0; i < size; i++) sum += top[i];
      cnt += size;
    }
    if (hasLeft) {
      for (let i = 0; i < size; i++) sum += left[i];
      cnt += size;
    }
    const dc = cnt > 0 ? Math.round(sum / cnt) : 128;
    pred.fill(dc);
  }
  return pred;
}

const COS4_TABLE = (() => {
  const tbl = new Float64Array(16);
  for (let u = 0; u < 4; u++) {
    for (let x = 0; x < 4; x++) {
      tbl[u * 4 + x] = Math.cos(((2 * x + 1) * u * Math.PI) / 8);
    }
  }
  return tbl;
})();

function quantizeBlock4x4Residual(res16, step) {
  // 2D 4x4 DCT -> scalar quantize -> 2D 4x4 IDCT (models real VP8 intra transform coupling)
  const tmp = new Float64Array(16);
  const coeff = new Float64Array(16);
  for (let r = 0; r < 4; r++) {
    for (let u = 0; u < 4; u++) {
      let s = 0;
      for (let x = 0; x < 4; x++) s += res16[r * 4 + x] * COS4_TABLE[u * 4 + x];
      tmp[r * 4 + u] = Math.sqrt(0.5) * (u === 0 ? Math.SQRT1_2 : 1) * s;
    }
  }
  for (let c = 0; c < 4; c++) {
    for (let v = 0; v < 4; v++) {
      let s = 0;
      for (let y = 0; y < 4; y++) s += tmp[y * 4 + c] * COS4_TABLE[v * 4 + y];
      const qVal = Math.sqrt(0.5) * (v === 0 ? Math.SQRT1_2 : 1) * s;
      // Quantize DCT coefficient (stronger on high frequencies)
      const qStep = step * (1 + 0.18 * (v + c));
      coeff[v * 4 + c] = Math.round(qVal / qStep) * qStep;
    }
  }
  const out = new Int16Array(16);
  for (let r = 0; r < 4; r++) {
    for (let x = 0; x < 4; x++) {
      let s = 0;
      for (let u = 0; u < 4; u++) {
        s += (u === 0 ? Math.SQRT1_2 : 1) * coeff[r * 4 + u] * COS4_TABLE[u * 4 + x];
      }
      tmp[r * 4 + x] = Math.sqrt(0.5) * s;
    }
  }
  for (let c = 0; c < 4; c++) {
    for (let y = 0; y < 4; y++) {
      let s = 0;
      for (let v = 0; v < 4; v++) {
        s += (v === 0 ? Math.SQRT1_2 : 1) * tmp[v * 4 + c] * COS4_TABLE[v * 4 + y];
      }
      out[y * 4 + c] = Math.round(Math.sqrt(0.5) * s);
    }
  }
  return out;
}

/**
 * Simulate VP8 lossy encode/decode on grayscale image (multiple of 16) to visualize
 * exact 4x4 transform + causal intra-prediction propagation + optional in-loop deblocking + optional global SNS QP shift.
 */
export function vp8SimulateGray(src, width, height, opts = {}) {
  const {
    baseStep = 14,
    blockSize = 16, // 16 or 4
    mode = 'TM',    // 'TM' | 'H' | 'V' | 'DC' | 'AUTO'
    deblock = true,
    globalSns = false,
  } = opts;

  const n = width * height;
  const rec = new Uint8ClampedArray(n);

  // Global SNS (Spatial Noise Shaping) & 4-Segment analysis pass:
  // Computes image-wide block variance histogram, shifting segment thresholds globally.
  let segStepShift = 0;
  let globalEnergy = 0;
  if (globalSns) {
    let varSum = 0;
    const cols = Math.floor(width / 16);
    const rows = Math.floor(height / 16);
    for (let mr = 0; mr < rows; mr++) {
      for (let mc = 0; mc < cols; mc++) {
        let sum = 0, sq = 0;
        for (let y = 0; y < 16; y++) {
          for (let x = 0; x < 16; x++) {
            const v = src[(mr * 16 + y) * width + (mc * 16 + x)];
            sum += v;
            sq += v * v;
          }
        }
        const mean = sum / 256;
        varSum += Math.max(0, sq / 256 - mean * mean);
      }
    }
    globalEnergy = varSum / Math.max(1, cols * rows);
    // Sensitivity quantization threshold modulated by full-frame SNS statistics
    segStepShift = ((Math.floor(globalEnergy * 10) % 5) - 2);
  }

  const chosenModes = [];
  const bs = blockSize === 4 ? 4 : 16;
  const modesList = mode === 'AUTO' ? ['DC', 'V', 'H', 'TM'] : [mode];

  for (let by = 0; by < height; by += bs) {
    for (let bx = 0; bx < width; bx += bs) {
      let localMean = 0;
      for (let y = 0; y < bs; y++) {
        for (let x = 0; x < bs; x++) {
          localMean += src[(by + y) * width + (bx + x)];
        }
      }
      localMean /= bs * bs;

      // In globalSns mode, per-macroblock quantizer depends on global SNS energy vs local contrast
      const step = globalSns
        ? Math.max(6, baseStep + segStepShift + (localMean > 180 ? 2 : -1) + (Math.round(globalEnergy) & 3))
        : baseStep;

      let bestMode = modesList[0];
      let bestCost = Infinity;
      let bestPred = null;

      for (const m of modesList) {
        const pred = vp8PredictBlock(rec, width, bx, by, bs, m);
        let cost = 0;
        for (let y = 0; y < bs; y++) {
          for (let x = 0; x < bs; x++) {
            const diff = src[(by + y) * width + (bx + x)] - pred[y * bs + x];
            cost += Math.abs(diff);
          }
        }
        if (cost < bestCost) {
          bestCost = cost;
          bestMode = m;
          bestPred = pred;
        }
      }

      chosenModes.push({ bx, by, mode: bestMode, step });
      // Transform residual in 4x4 subblocks (exact VP8 4x4 transform coupling)
      const subRes = new Float64Array(16);
      for (let sy = 0; sy < bs; sy += 4) {
        for (let sx = 0; sx < bs; sx += 4) {
          for (let y = 0; y < 4; y++) {
            for (let x = 0; x < 4; x++) {
              const gx = bx + sx + x;
              const gy = by + sy + y;
              subRes[y * 4 + x] = src[gy * width + gx] - bestPred[(sy + y) * bs + (sx + x)];
            }
          }
          const qRec = quantizeBlock4x4Residual(subRes, step);
          for (let y = 0; y < 4; y++) {
            for (let x = 0; x < 4; x++) {
              const gx = bx + sx + x;
              const gy = by + sy + y;
              rec[gy * width + gx] = clampByte(bestPred[(sy + y) * bs + (sx + x)] + qRec[y * 4 + x]);
            }
          }
        }
      }

      // Optional in-loop deblocking along left and top edges of current block
      // Notice: in VP8, deblocked border pixels can feed subsequent predictors AND leak across edge
      if (deblock) {
        if (bx > 0) {
          for (let y = 0; y < bs; y++) {
            const row = by + y;
            const p1 = rec[row * width + (bx - 2 >= 0 ? bx - 2 : bx - 1)];
            const p0 = rec[row * width + bx - 1];
            const q0 = rec[row * width + bx];
            const q1 = rec[row * width + (bx + 1 < width ? bx + 1 : bx)];
            const delta = Math.max(-4, Math.min(4, Math.round((3 * (q0 - p0) + (p1 - q1)) / 8)));
            rec[row * width + bx - 1] = clampByte(p0 + delta);
            rec[row * width + bx] = clampByte(q0 - delta);
          }
        }
        if (by > 0) {
          for (let x = 0; x < bs; x++) {
            const col = bx + x;
            const p1 = rec[(by - 2 >= 0 ? by - 2 : by - 1) * width + col];
            const p0 = rec[(by - 1) * width + col];
            const q0 = rec[by * width + col];
            const q1 = rec[(by + 1 < height ? by + 1 : by) * width + col];
            const delta = Math.max(-4, Math.min(4, Math.round((3 * (q0 - p0) + (p1 - q1)) / 8)));
            rec[(by - 1) * width + col] = clampByte(p0 + delta);
            rec[by * width + col] = clampByte(q0 - delta);
          }
        }
      }
    }
  }
  return { rec, chosenModes, globalEnergy };
}

/**
 * Analyze pixel-level leakage between two RGBA buffers outside a redaction box (with margin).
 * Returns rich forensic stats + amplified 20x RGB diff RGBA buffer.
 */
export function analyzeRedactionDiff(rgbaA, rgbaB, width, height, box, margin = 0, amp = 20) {
  const x0 = Math.max(0, box.x - margin);
  const y0 = Math.max(0, box.y - margin);
  const x1 = Math.min(width, box.x + box.w + margin);
  const y1 = Math.min(height, box.y + box.h + margin);

  const diffRgba = new Uint8ClampedArray(width * height * 4);
  let totalOutside = 0;
  let leakedPixels = 0;
  let topLeftLeaked = 0;
  let aboveLeaked = 0;
  let leftLeaked = 0;
  let rightLeaked = 0;
  let belowLeaked = 0;
  let bottomRightLeaked = 0;
  let maxDiff = 0;
  let sumSq = 0;
  let maxDist = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const inRedaction = x >= x0 && x < x1 && y >= y0 && y < y1;
      if (inRedaction) {
        // Black redaction box marker
        diffRgba[idx] = 8;
        diffRgba[idx + 1] = 12;
        diffRgba[idx + 2] = 22;
        diffRgba[idx + 3] = 255;
        continue;
      }
      totalOutside++;
      const dr = Math.abs(rgbaA[idx] - rgbaB[idx]);
      const dg = Math.abs(rgbaA[idx + 1] - rgbaB[idx + 1]);
      const db = Math.abs(rgbaA[idx + 2] - rgbaB[idx + 2]);
      const md = dr > dg ? (dr > db ? dr : db) : (dg > db ? dg : db);

      if (md > 0) {
        leakedPixels++;
        if (md > maxDiff) maxDiff = md;
        sumSq += dr * dr + dg * dg + db * db;

        if (x < x0 && y < y0) topLeftLeaked++;
        if (y < y0) aboveLeaked++;
        if (x < x0) leftLeaked++;
        if (x >= x1) rightLeaked++;
        if (y >= y1) belowLeaked++;
        if (x >= x1 && y >= y1) bottomRightLeaked++;

        const dx = x < x0 ? x0 - x : (x >= x1 ? x - x1 + 1 : 0);
        const dy = y < y0 ? y0 - y : (y >= y1 ? y - y1 + 1 : 0);
        const dist = Math.hypot(dx, dy);
        if (dist > maxDist) maxDist = dist;

        // Heatmap amplification (cyan -> gold -> rose)
        const v = Math.min(255, md * amp);
        diffRgba[idx] = v;
        diffRgba[idx + 1] = Math.min(255, Math.round(v * 0.45 + dg * (amp * 0.4)));
        diffRgba[idx + 2] = Math.min(255, Math.round(v * 0.25 + db * (amp * 0.6)));
        diffRgba[idx + 3] = 255;
      } else {
        diffRgba[idx] = 4;
        diffRgba[idx + 1] = 7;
        diffRgba[idx + 2] = 14;
        diffRgba[idx + 3] = 255;
      }
    }
  }

  const rmse = totalOutside > 0 ? Math.sqrt(sumSq / (totalOutside * 3)) : 0;
  return {
    redactRect: { x0, y0, x1, y1 },
    totalOutside,
    leakedPixels,
    leakedRatio: totalOutside > 0 ? leakedPixels / totalOutside : 0,
    topLeftLeaked,
    aboveLeaked,
    leftLeaked,
    rightLeaked,
    belowLeaked,
    bottomRightLeaked,
    maxDiff,
    maxDist: Math.round(maxDist),
    rmse,
    diffRgba,
  };
}

/**
 * Given a redacted target buffer (inside redactRect is ignored / blacked out),
 * rank candidate RGBA buffers strictly by pixel residual OUTSIDE the redaction box.
 */
export function runTemplateOracleAttack(targetRgba, candidates, width, height, box, margin) {
  const results = candidates.map((cand) => {
    const stats = analyzeRedactionDiff(targetRgba, cand.rgba, width, height, box, margin, 20);
    return {
      label: cand.label,
      leakedPixels: stats.leakedPixels,
      rmse: stats.rmse,
      maxDiff: stats.maxDiff,
      diffRgba: stats.diffRgba,
      exactOutsideMatch: stats.leakedPixels === 0,
    };
  });
  results.sort((a, b) => a.rmse - b.rmse || a.leakedPixels - b.leakedPixels);
  const zeroMatches = results.filter((r) => r.exactOutsideMatch);
  return {
    results,
    decisiveWinner: zeroMatches.length === 1 ? zeroMatches[0].label : null,
    isTie: zeroMatches.length > 1,
    zeroMatchCount: zeroMatches.length,
  };
}

export const REDACTION_SAFETY_MATRIX = [
  {
    id: 'lossy_webp',
    name: 'Lossy WebP (VP8) + 黑框转 PNG',
    intraScope: '全帧 16×16/4×4 预测链 + 环路去块 + 全局 SNS 分段',
    safeMargin: '❌ 无安全边距（可扩散至整图）',
    verdict: 'UNSAFE',
    color: '#fb7185',
    detail: '即使外扩 32~64px 黑框并另存为无损 PNG，被涂掉的内容仍会在黑框外留下数千到数万个像素级残差涟漪；若存在已知模板或同源图对照可 100% 反推命中。',
  },
  {
    id: 'jpeg_narrow',
    name: 'JPEG (4:2:0) + 仅外扩 2px 黑框',
    intraScope: '仅限当前 8×8 Y 块 / 16×16 Chroma 宏块',
    safeMargin: '⚠️ 不足！跨越边界的块仍漏出边缘',
    verdict: 'RISKY',
    color: '#fbbf24',
    detail: '2px 边距无法包住敏感文字最外圈所处的 8×8 DCT 块（色度为 16×16），会在黑框外紧贴边沿的 1~7px 处露出振铃残差。',
  },
  {
    id: 'jpeg_safe',
    name: 'JPEG + 外扩 ≥ 16px (灰度 ≥ 8px) 黑框',
    intraScope: '严格锁定在 8×8 / 16×16 独立块内',
    safeMargin: '✅ 8px (Y) / 16px (4:2:0) 即信息论零泄露',
    verdict: 'SAFE_MARGIN',
    color: '#34d399',
    detail: 'Baseline 与 Progressive JPEG 的每个 8×8 DCT 块系数彼此独立量化，跨过 16px（整宏块对齐）后外部像素绝对零改变。',
  },
  {
    id: 'lossless_webp',
    name: 'WebP Lossless (VP8L) / PNG 打码',
    intraScope: '无损精确像素编码（未留原始裁切尾字节前提下）',
    safeMargin: '✅ 0px（前提：使用新画布重编码导出，防 aCropalypse）',
    verdict: 'SAFE',
    color: '#38bdf8',
    detail: 'VP8L 无损格式不会产生压缩扩散；但仍需警惕旧图截断式就地覆写导致的 PNG aCropalypse (CVE-2023-21036) 尾部残余文件数据泄露。',
  },
  {
    id: 'reencode_sanitize',
    name: '已拿到有损 WebP 时：防关联无害化重采样',
    intraScope: '全图重绘 / 轻微尺度重采样 / 受控像素重置',
    safeMargin: '✅ 从源头换用无损截图 + 销毁原版有损文件',
    verdict: 'MITIGATED',
    color: '#a78bfa',
    detail: '若源图已是有损 WebP 且外围可能与同模板/未打码版本对照，仅加黑框不保险；最可靠做法是重新在无损原图上打码，或对整图重新渲染文本并丢弃原 WebP。',
  },
];
