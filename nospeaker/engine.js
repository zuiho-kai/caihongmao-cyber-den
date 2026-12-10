(function (root) {
  const SAMPLE_RATE = 16000;
  const HOP_SEC = 0.010;
  const TOUCH_SCALE_NAMES = ["G5", "A5", "B5", "C6", "E6", "F6", "G6", "A6", "B6", "C7"];

  function noteToHz(note) {
    const names = { C: -9, "C#": -8, D: -7, "D#": -6, E: -5, F: -4, "F#": -3, G: -2, "G#": -1, A: 0, "A#": 1, B: 2 };
    const octave = parseInt(note.slice(-1), 10);
    const semi = names[note.slice(0, -1)];
    if (!Number.isFinite(octave) || semi === undefined) return 440;
    return 440 * Math.pow(2, (semi + (octave - 4) * 12) / 12);
  }

  function hzToNoteName(f) {
    if (!Number.isFinite(f) || f <= 0) return "-";
    const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    const midi = Math.round(69 + 12 * Math.log2(f / 440));
    return names[((midi % 12) + 12) % 12] + String(Math.floor(midi / 12) - 1);
  }

  function unpackFrame(f) {
    if (Array.isArray(f)) {
      return {
        f0: f[0],
        formants: [f[1], f[2], f[3]],
        amps: [f[4], f[5], f[6]],
        level: f[7],
        voiced: f[8] === 1,
      };
    }
    return f;
  }

  // Exact port of nospeaker.swift lpc(_ x: [Double], order p: Int)
  function lpc(x, order = 18) {
    const n = x.length;
    const r = new Float64Array(order + 1);
    for (let k = 0; k <= order; k++) {
      let s = 0;
      for (let i = k; i < n; i++) s += x[i] * x[i - k];
      r[k] = s;
    }
    const a = new Array(order + 1).fill(0);
    a[0] = 1;
    if (r[0] <= 1e-12) return { a, err: 0 };
    r[0] *= 1.0001;
    let e = r[0];
    const refl = [];
    for (let i = 1; i <= order; i++) {
      let acc = r[i];
      for (let j = 1; j < i; j++) acc += a[j] * r[i - j];
      const k = -acc / e;
      refl.push(k);
      const na = a.slice();
      for (let j = 1; j < i; j++) na[j] = a[j] + k * a[i - j];
      na[i] = k;
      for (let j = 0; j <= i; j++) a[j] = na[j];
      e *= 1 - k * k;
    }
    return { a, err: e, refl };
  }

  // Exact port of nospeaker.swift Durand-Kerner complex roots(_ a: [Double])
  function roots(a) {
    const p = a.length - 1;
    const z = [];
    for (let k = 0; k < p; k++) {
      const ang = (2 * Math.PI * k) / p + 0.4;
      z.push({ re: 0.9 * Math.cos(ang), im: 0.9 * Math.sin(ang) });
    }
    function poly(xRe, xIm) {
      let sRe = 1;
      let sIm = 0;
      for (let k = 1; k <= p; k++) {
        const nRe = sRe * xRe - sIm * xIm + a[k];
        const nIm = sRe * xIm + sIm * xRe;
        sRe = nRe;
        sIm = nIm;
      }
      return [sRe, sIm];
    }
    for (let iter = 0; iter < 300; iter++) {
      let moved = 0;
      for (let i = 0; i < p; i++) {
        let dRe = 1;
        let dIm = 0;
        for (let j = 0; j < p; j++) {
          if (j === i) continue;
          const diffRe = z[i].re - z[j].re;
          const diffIm = z[i].im - z[j].im;
          const ndRe = dRe * diffRe - dIm * diffIm;
          const ndIm = dRe * diffIm + dIm * diffRe;
          dRe = ndRe;
          dIm = ndIm;
        }
        if (dRe === 0 && dIm === 0) dRe = 1e-12;
        const [pRe, pIm] = poly(z[i].re, z[i].im);
        const denom = dRe * dRe + dIm * dIm;
        const stepRe = (pRe * dRe + pIm * dIm) / denom;
        const stepIm = (pIm * dRe - pRe * dIm) / denom;
        z[i].re -= stepRe;
        z[i].im -= stepIm;
        const delta = Math.abs(stepRe) + Math.abs(stepIm);
        if (delta > moved) moved = delta;
      }
      if (moved < 1e-10) break;
    }
    return z;
  }

  function evalLPCResponse(a, hz, sampleRate = SAMPLE_RATE) {
    const order = a.length - 1;
    const w = (2 * Math.PI * hz) / sampleRate;
    let re = 0;
    let im = 0;
    for (let k = 0; k <= order; k++) {
      re += a[k] * Math.cos(w * k);
      im -= a[k] * Math.sin(w * k);
    }
    return 1 / Math.max(Math.hypot(re, im), 1e-6);
  }

  function analyseSegment(seg, prevFormants = [500, 1500, 2500], sampleRate = SAMPLE_RATE, order = 18) {
    const win = seg.length;
    let sumSq = 0;
    let zc = 0;
    for (let k = 0; k < win; k++) {
      sumSq += seg[k] * seg[k];
      if (k > 0 && (seg[k] >= 0) !== (seg[k - 1] >= 0)) zc++;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, win));

    let bestLag = 0;
    let bestR = 0;
    const minLag = Math.floor(sampleRate / 300);
    const maxLag = Math.floor(sampleRate / 70);
    for (let lag = minLag; lag <= maxLag && lag < win - 40; lag++) {
      let s = 0, ea = 0, eb = 0;
      for (let k = 0; k < win - lag; k++) {
        s += seg[k] * seg[k + lag];
        ea += seg[k] * seg[k];
        eb += seg[k + lag] * seg[k + lag];
      }
      const r = s / Math.max(Math.sqrt(ea * eb), 1e-12);
      if (r > bestR) {
        bestR = r;
        bestLag = lag;
      }
    }
    const voiced = bestR > 0.35 && zc / win < 0.22;
    const f0 = voiced && bestLag > 0 ? sampleRate / bestLag : 110;

    const pe = new Float64Array(win);
    for (let k = 0; k < win; k++) {
      const ham = 0.54 - 0.46 * Math.cos((2 * Math.PI * k) / (win - 1));
      pe[k] = (seg[k] - 0.97 * (k > 0 ? seg[k - 1] : 0)) * ham;
    }

    const { a, err, refl } = lpc(pe, order);
    const rts = err > 0 ? roots(a) : [];
    const poleInfo = [];
    const cands = [];
    for (const z of rts) {
      const mag = Math.hypot(z.re, z.im);
      const hz = (Math.atan2(z.im, z.re) * sampleRate) / (2 * Math.PI);
      const bw = (-Math.log(Math.max(1e-9, mag)) * sampleRate) / Math.PI;
      const isFormantCand = z.im > 0 && hz > 150 && hz < 4200 && bw < 500;
      if (isFormantCand) cands.push(hz);
      poleInfo.push({ re: z.re, im: z.im, mag, hz, bw, isFormantCand });
    }

    function pick(lo, hi, near) {
      let best = null;
      let bestD = Infinity;
      for (const c of cands) {
        if (c >= lo && c <= hi) {
          const d = Math.abs(c - near);
          if (d < bestD) {
            bestD = d;
            best = c;
          }
        }
      }
      return best;
    }

    const formants = prevFormants.slice();
    const p1 = pick(200, 1000, prevFormants[0]);
    if (p1 !== null) formants[0] = p1;
    const p2 = pick(Math.max(formants[0] + 200, 650), 2700, prevFormants[1]);
    if (p2 !== null) formants[1] = p2;
    const p3 = pick(Math.max(formants[1] + 300, 1700), 3900, prevFormants[2]);
    if (p3 !== null) formants[2] = p3;

    const amps = err > 0 ? formants.map((hz) => evalLPCResponse(a, hz, sampleRate)) : [1, 0.5, 0.25];
    return { rms, zcr: zc / win, bestR, voiced, f0, pe, a, err, refl, roots: rts, poleInfo, cands, formants, amps };
  }

  function lpcEnvelope(a, maxHz = 5000, numPts = 200, sampleRate = SAMPLE_RATE) {
    const pts = [];
    for (let i = 0; i < numPts; i++) {
      const hz = (i / (numPts - 1)) * maxHz;
      const mag = evalLPCResponse(a, hz, sampleRate);
      pts.push({ hz, mag, db: 20 * Math.log10(Math.max(mag, 1e-4)) });
    }
    return pts;
  }

  function computeDFTLogMag(signal, maxHz = 5000, numPts = 200, sampleRate = SAMPLE_RATE) {
    const n = signal.length;
    const pts = [];
    for (let i = 0; i < numPts; i++) {
      const hz = (i / (numPts - 1)) * maxHz;
      const w = (2 * Math.PI * hz) / sampleRate;
      let re = 0;
      let im = 0;
      for (let k = 0; k < n; k++) {
        re += signal[k] * Math.cos(w * k);
        im -= signal[k] * Math.sin(w * k);
      }
      const mag = Math.hypot(re, im);
      pts.push({ hz, mag, db: 20 * Math.log10(Math.max(mag, 1e-4)) });
    }
    return pts;
  }

  function computeRadix2FFT(realInput) {
    let N = 1;
    while (N < realInput.length) N <<= 1;
    const re = new Float64Array(N);
    const im = new Float64Array(N);
    for (let i = 0; i < realInput.length; i++) re[i] = realInput[i];
    // Bit-reversal permutation
    let j = 0;
    for (let i = 1; i < N; i++) {
      let bit = N >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        const tr = re[i];
        re[i] = re[j];
        re[j] = tr;
      }
    }
    for (let len = 2; len <= N; len <<= 1) {
      const half = len >> 1;
      const ang = (-2 * Math.PI) / len;
      const wStepRe = Math.cos(ang);
      const wStepIm = Math.sin(ang);
      for (let i = 0; i < N; i += len) {
        let wRe = 1;
        let wIm = 0;
        for (let k = 0; k < half; k++) {
          const uRe = re[i + k];
          const uIm = im[i + k];
          const vRe = re[i + k + half] * wRe - im[i + k + half] * wIm;
          const vIm = re[i + k + half] * wIm + im[i + k + half] * wRe;
          re[i + k] = uRe + vRe;
          im[i + k] = uIm + vIm;
          re[i + k + half] = uRe - vRe;
          im[i + k + half] = uIm - vIm;
          const nwRe = wRe * wStepRe - wIm * wStepIm;
          wIm = wRe * wStepIm + wIm * wStepRe;
          wRe = nwRe;
        }
      }
    }
    const mags = new Float64Array(N >> 1);
    for (let k = 0; k < N >> 1; k++) {
      mags[k] = Math.hypot(re[k], im[k]) / (N / 2);
    }
    return { N, mags };
  }

  // Exact port of voiceTones(_ f: Frame) -> [(hz: Double, amp: Double)]
  function voiceTones(frame, mode = "2formant") {
    const f = unpackFrame(frame);
    if (mode === "3formant") {
      const w0 = f.amps[0];
      const w1 = f.amps[1] * 1.8;
      const w2 = (f.amps[2] || 0.2) * 1.4;
      const sum = Math.max(w0 + w1 + w2, 1e-9);
      return [
        { hz: f.formants[0], amp: w0 / sum },
        { hz: f.formants[1], amp: w1 / sum },
        { hz: f.formants[2], amp: w2 / sum },
      ];
    }
    const w0 = f.amps[0];
    const w1 = f.amps[1] * 1.8;
    const sum = Math.max(w0 + w1, 1e-9);
    return [
      { hz: f.formants[0], amp: w0 / sum },
      { hz: f.formants[1], amp: w1 / sum },
    ];
  }

  // Exact Apple MultitouchSupport dictionary emitted by play(_ tones, ms, level)
  function buildMTActuationDict(tones, ms, level) {
    const sum = Math.max(tones.reduce((acc, t) => acc + t.amp, 0), 0.0001);
    return {
      api: "MTActuationCreateFromDictionary -> MTActuationActuate",
      level: Math.min(1, Math.max(0, level)),
      rawSumBeforeNorm: Number(sum.toFixed(4)),
      dictionary: {
        BaseWaveform: {
          Type: "Gaussian",
          Amplitude: 0.0,
          DurationMS: Number(ms.toFixed(3)),
        },
        Tones: tones.map((t) => ({
          Type: "Sine",
          Amplitude: Number((t.amp / sum).toFixed(4)),
          DurationMS: Number(ms.toFixed(3)),
          DelayMS: 0.0,
          FrequencykHz: Number((t.hz / 1000).toFixed(4)),
        })),
      },
    };
  }

  // Approximate Force Touch glass mechanical response (100 Hz - 4000 Hz)
  function applyTrackpadGlassFilter(pcm, sr) {
    // 2nd-order biquad bandpass centered ~1200 Hz, plus high-pass ~110 Hz
    const out = new Float32Array(pcm.length);
    const f0 = 1350;
    const Q = 0.65;
    const w0 = (2 * Math.PI * f0) / sr;
    const alpha = Math.sin(w0) / (2 * Q);
    const b0 = alpha;
    const b1 = 0;
    const b2 = -alpha;
    const a0 = 1 + alpha;
    const a1 = -2 * Math.cos(w0);
    const a2 = 1 - alpha;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < pcm.length; i++) {
      const x0 = pcm[i];
      const y0 = (b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1; x1 = x0;
      y2 = y1; y1 = y0;
      out[i] = Math.max(-1, Math.min(1, y0 * 1.45));
    }
    return out;
  }

  // Deterministic PRNG for reproducible unvoiced fricative bursts / snares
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

  function synthesizeSpeechPCM(rawFrames, opts = {}) {
    const sr = opts.sampleRate || 24000;
    const mode = opts.mode || "2formant"; // '2formant' | '3formant' | 'continuous'
    const glassFilter = Boolean(opts.glassFilter);
    const frames = rawFrames.map(unpackFrame);
    const totalSec = frames.length * HOP_SEC;
    const nSamples = Math.max(1, Math.ceil(totalSec * sr));
    const pcm = new Float32Array(nSamples);
    const rng = mulberry32(20261204);

    if (mode === "continuous") {
      let ph1 = 0;
      let ph2 = 0;
      for (let i = 0; i < nSamples; i++) {
        const t = i / sr;
        const f = frames[Math.min(frames.length - 1, Math.floor(t / HOP_SEC))];
        if (f.level > 0) {
          if (f.voiced) {
            const tones = voiceTones(f, "2formant");
            ph1 += (2 * Math.PI * tones[0].hz) / sr;
            ph2 += (2 * Math.PI * tones[1].hz) / sr;
            pcm[i] = f.level * (tones[0].amp * Math.sin(ph1) + tones[1].amp * Math.sin(ph2)) * 0.7;
          } else {
            pcm[i] = f.level * 0.35 * (rng() * 2 - 1);
          }
        }
      }
      return {
        pcm: glassFilter ? applyTrackpadGlassFilter(pcm, sr) : pcm,
        sampleRate: sr,
        durationSec: totalSec,
        actuations: 0,
      };
    }

    let t = 0;
    let actuations = 0;
    while (t < totalSec) {
      const f = frames[Math.min(frames.length - 1, Math.floor(t / HOP_SEC))];
      let step = 0.005;
      if (f.level > 0) {
        let tones = [];
        let lvl = f.level;
        if (f.voiced) {
          step = 1 / f.f0;
          tones = voiceTones(f, mode);
        } else {
          step = 0.004;
          lvl = f.level * 0.7;
          tones = [0, 1, 2].map(() => ({ hz: 2700 + rng() * 1600, amp: 1 / 3 }));
        }
        actuations++;
        const i0 = Math.floor(t * sr);
        const i1 = Math.min(nSamples, Math.floor((t + step) * sr));
        for (let i = i0; i < i1; i++) {
          const tau = i / sr - t;
          let sum = 0;
          for (const tn of tones) sum += tn.amp * Math.sin(2 * Math.PI * tn.hz * tau);
          // Slight 0.25ms edge ramp to avoid harsh ADC Nyquist aliasing while keeping glottal discontinuity
          const edge = Math.min(1, tau / 0.00025);
          pcm[i] = lvl * sum * edge * 0.85;
        }
      }
      t += step;
    }
    return {
      pcm: glassFilter ? applyTrackpadGlassFilter(pcm, sr) : pcm,
      sampleRate: sr,
      durationSec: totalSec,
      actuations,
    };
  }

  function sweepFreqAt(t, seconds = 6) {
    return 100 * Math.pow(40, Math.min(1, Math.max(0, t / seconds)));
  }

  function synthesizeSweepPCM(seconds = 5, sr = 24000) {
    const nSamples = Math.ceil(seconds * sr);
    const pcm = new Float32Array(nSamples);
    let t = 0;
    let actuations = 0;
    while (t < seconds) {
      const f = sweepFreqAt(t, seconds);
      const seg = Math.max(1, Math.round(0.02 * f)) / f;
      const i0 = Math.floor(t * sr);
      const i1 = Math.min(nSamples, Math.floor((t + seg) * sr));
      for (let i = i0; i < i1; i++) {
        const tau = i / sr - t;
        pcm[i] = 0.65 * Math.sin(2 * Math.PI * f * tau);
      }
      actuations++;
      t += seg;
    }
    return { pcm, sampleRate: sr, durationSec: seconds, actuations };
  }

  const DEFAULT_KICK_P = "X.........X..x..";
  const DEFAULT_SNARE_P = "....X.......X...";
  const DEFAULT_HAT_P = "x.x.x.x.x.x.xxx.";
  const DEFAULT_BASS_R = "x.....x...x.....";
  const DEFAULT_BASS_HZ = [110.0, 87.31, 130.81, 98.0];

  function buildGrooveEvents(opts = {}) {
    const bpm = opts.bpm || 92.0;
    const bars = opts.bars || 4;
    const rapBar = opts.rapBar !== undefined ? opts.rapBar : 2;
    const kickP = opts.kickP || DEFAULT_KICK_P;
    const snareP = opts.snareP || DEFAULT_SNARE_P;
    const hatP = opts.hatP || DEFAULT_HAT_P;
    const bassR = opts.bassR || DEFAULT_BASS_R;
    const bassHz = opts.bassHz || DEFAULT_BASS_HZ;
    const rapFrames = (opts.rapFrames || []).map(unpackFrame);

    const s16 = 15 / bpm;
    const barLen = 16 * s16;
    const hits = [];
    for (let i = 0; i < bars * 16; i++) {
      const pat = [kickP, snareP, hatP];
      for (let k = 0; k < 3; k++) {
        const ch = pat[k][i % 16];
        if (ch && ch !== ".") {
          hits.push({ t: i * s16, kind: k, acc: ch === "X" ? 1.0 : 0.65 });
        }
      }
    }
    hits.sort((a, b) => a.t - b.t);

    const rapStart = rapBar * barLen;
    const end = bars * barLen;
    const rng = mulberry32(92092);
    let t = 0;
    let next = 0;
    let ringing = [];
    const framesOut = [];

    while (t < end) {
      while (next < hits.length && hits[next].t <= t + 0.0005) {
        ringing.push(hits[next]);
        next++;
      }
      ringing = ringing.filter((h) => t - h.t <= 0.2);
      const i16 = Math.floor(t / s16);
      let frame = null;
      if (t >= rapStart && rapFrames.length > 0) {
        const idx = Math.floor((t - rapStart) / HOP_SEC);
        if (idx < rapFrames.length) frame = rapFrames[idx];
      }
      const talking = Boolean(frame && frame.level > 0);
      const bass = bassHz[Math.floor(i16 / 16) % bassHz.length];
      let carrier = bass;
      if (frame && talking && frame.voiced) carrier = frame.f0;

      const tones = [];
      let step = 1 / carrier;
      if (frame && talking) {
        if (frame.voiced) {
          for (const v of voiceTones(frame, "2formant")) {
            tones.push({ hz: v.hz, amp: frame.level * v.amp, src: "voice" });
          }
        } else {
          step = 0.004;
          for (let k = 0; k < 2; k++) {
            tones.push({ hz: 2700 + rng() * 1600, amp: frame.level * 0.4, src: "unvoiced" });
          }
        }
      } else {
        const pos = i16 % 16;
        let lastHit = 0;
        for (let k = pos; k >= 0; k--) {
          if (bassR[k] !== ".") {
            lastHit = k;
            break;
          }
        }
        const age = t - (Math.floor(i16 / 16) * 16 + lastHit) * s16;
        const env = (age < 0.01 ? age / 0.01 : 1) * (0.25 + 0.75 * Math.exp(-age * 7));
        for (const [target, w] of [[880.0, 0.6], [1320.0, 0.4]]) {
          const snapped = Math.max(1, Math.round(target / bass)) * bass;
          tones.push({ hz: snapped, amp: 0.45 * env * w, src: "bass" });
        }
      }

      for (const h of ringing) {
        const age = t - h.t;
        const duck = talking ? [0.4, 0.25, 0.0][h.kind] : 1.0;
        if (h.kind === 0 && age < 0.14) {
          tones.push({
            hz: 150 + 850 * Math.exp(-age / 0.018),
            amp: duck * 0.9 * h.acc * 1.3 * Math.exp(-age / 0.05),
            src: "kick",
          });
        } else if (h.kind === 1 && age < 0.16) {
          const e = duck * 0.9 * h.acc * Math.exp(-age / 0.045);
          tones.push({ hz: 1300 + rng() * 2500, amp: e * 0.55, src: "snare" });
          tones.push({ hz: 1300 + rng() * 2500, amp: e * 0.45, src: "snare" });
        } else if (h.kind === 2 && age < 0.05 && duck > 0) {
          tones.push({ hz: 3951, amp: 0.9 * h.acc * 0.55 * Math.exp(-age / 0.012), src: "hat" });
        }
      }

      if (next < hits.length) {
        const dt = hits[next].t - t;
        if (dt > 0.0035 && dt < step) step = dt;
      }

      tones.sort((a, b) => b.amp - a.amp);
      const use = tones.slice(0, 6);
      const total = use.reduce((acc, item) => acc + item.amp, 0);
      if (total > 0.01) {
        framesOut.push({
          t,
          step,
          i16,
          bar: Math.floor(i16 / 16),
          talking,
          carrier,
          level: Math.min(1, total),
          tones: use,
          droppedCount: Math.max(0, tones.length - 6),
        });
      }
      t += step;
    }

    return { bpm, bars, rapBar, durationSec: end, actuations: framesOut.length, schedule: framesOut };
  }

  function synthesizeGroovePCM(opts = {}) {
    const sr = opts.sampleRate || 24000;
    const ev = buildGrooveEvents(opts);
    const nSamples = Math.ceil(ev.durationSec * sr);
    const pcm = new Float32Array(nSamples);
    for (const act of ev.schedule) {
      const i0 = Math.floor(act.t * sr);
      const i1 = Math.min(nSamples, Math.floor((act.t + act.step) * sr));
      const sum = Math.max(act.tones.reduce((a, b) => a + b.amp, 0), 1e-4);
      for (let i = i0; i < i1; i++) {
        const tau = i / sr - act.t;
        let s = 0;
        for (const tn of act.tones) {
          s += (tn.amp / sum) * Math.sin(2 * Math.PI * tn.hz * tau);
        }
        const edge = Math.min(1, tau / 0.00025);
        pcm[i] = act.level * s * edge * 0.8;
      }
    }
    return { ...ev, pcm, sampleRate: sr };
  }

  function touchCompute(x, y, size = 0.5, prevHz = null, age = 0) {
    const scaleHz = TOUCH_SCALE_NAMES.map(noteToHz);
    const idx = Math.min(scaleHz.length - 1, Math.max(0, Math.floor(x * scaleHz.length)));
    const target = scaleHz[idx];
    const base = prevHz !== null ? prevHz * Math.pow(target / prevHz, 0.3) : target;
    const depth = 0.05 + 0.45 * Math.max(0, Math.min(1, y));
    const f = base * Math.pow(2, (depth * Math.sin(2 * Math.PI * 6 * age)) / 12);
    const level = Math.min(1, Math.max(0.5, 0.3 + size * 0.8));
    return {
      idx,
      noteTarget: TOUCH_SCALE_NAMES[idx],
      noteNow: hzToNoteName(f),
      baseHz: base,
      hz: f,
      depthSemitones: depth,
      level,
    };
  }

  const api = {
    SAMPLE_RATE,
    HOP_SEC,
    TOUCH_SCALE_NAMES,
    DEFAULT_KICK_P,
    DEFAULT_SNARE_P,
    DEFAULT_HAT_P,
    DEFAULT_BASS_R,
    DEFAULT_BASS_HZ,
    noteToHz,
    hzToNoteName,
    unpackFrame,
    lpc,
    roots,
    evalLPCResponse,
    analyseSegment,
    lpcEnvelope,
    computeDFTLogMag,
    computeRadix2FFT,
    voiceTones,
    buildMTActuationDict,
    applyTrackpadGlassFilter,
    synthesizeSpeechPCM,
    sweepFreqAt,
    synthesizeSweepPCM,
    buildGrooveEvents,
    synthesizeGroovePCM,
    touchCompute,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NOSPEAKER_ENGINE = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
