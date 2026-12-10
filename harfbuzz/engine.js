import { OTF_PACK } from './otf_pack.js';

export { OTF_PACK };

// ---------------------------------------------------------------------------
// 1. Unicode Character Database (UCD) & Bidi (UAX #9 subset)
// ---------------------------------------------------------------------------

const RIGHT_JOIN_ARABIC = new Set([
  0x0622, 0x0623, 0x0624, 0x0625, 0x0627, 0x0629, 0x062F, 0x0630,
  0x0631, 0x0632, 0x0648, 0x0649, 0x0698, 0x06C0, 0x06C1, 0x06D2, 0x06D3,
]);

const TRANSPARENT_CPS = new Set([
  0x064B, 0x064C, 0x064D, 0x064E, 0x064F, 0x0650, 0x0651, 0x0652,
  0x0670, 0x1E944, 0x1E945, 0x1E946, 0x1E947, 0x1E948, 0x1E949, 0x1E94A,
]);

export function getBidiClass(cp) {
  if (cp === 0x200C || cp === 0x200D) return 'BN';
  if (cp === 0x0020 || cp === 0x0009 || cp === 0x00A0) return 'WS';
  if (cp >= 0x0030 && cp <= 0x0039) return 'EN';
  if (cp >= 0x0660 && cp <= 0x0669) return 'AN';
  if (cp >= 0x06F0 && cp <= 0x06F9) return 'EN';
  if ((cp >= 0x0600 && cp <= 0x06FF) || (cp >= 0x0750 && cp <= 0x077F) || (cp >= 0x08A0 && cp <= 0x08FF)) return 'AL';
  if ((cp >= 0x1E900 && cp <= 0x1E94B) || (cp >= 0x0590 && cp <= 0x05FF)) return 'R';
  if ((cp >= 0x0041 && cp <= 0x005A) || (cp >= 0x0061 && cp <= 0x007A) ||
      (cp >= 0x0900 && cp <= 0x097F) || (cp >= 0x0E00 && cp <= 0x0E7F) ||
      (cp >= 0x3000 && cp <= 0x9FFF) || (cp >= 0xAC00 && cp <= 0xD7AF)) return 'L';
  if (cp >= 0x0900 && cp <= 0x097F) return 'L';
  if (cp === 0x002D || cp === 0x002F || cp === 0x002E || cp === 0x002C || cp === 0x003A) return 'CS';
  return 'ON';
}

const BIDI_MIRRORS = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<' };

export function getJoiningType(cp) {
  if (cp === 0x200D) return 'C'; // ZWJ
  if (cp === 0x200C) return 'U'; // ZWNJ breaks joining
  if (TRANSPARENT_CPS.has(cp)) return 'T';
  if (RIGHT_JOIN_ARABIC.has(cp)) return 'R';
  if ((cp >= 0x0621 && cp <= 0x064A && cp !== 0x0621) ||
      [0x067E, 0x0686, 0x06A9, 0x06AF, 0x06CC, 0x06BA].includes(cp)) return 'D';
  if (cp === 0x0621) return 'U'; // Hamza
  if (cp >= 0x1E900 && cp <= 0x1E943) return 'D'; // Adlam letters are all Dual-joining
  return 'U';
}

export function getScriptTag(cp) {
  if ((cp >= 0x0600 && cp <= 0x06FF) || (cp >= 0x0750 && cp <= 0x077F)) return 'arab';
  if (cp >= 0x1E900 && cp <= 0x1E95F) return 'adlm';
  if (cp >= 0x0900 && cp <= 0x097F) return 'deva';
  return 'latn';
}

const CP_NAMES = {
  0x0627: 'ALEF', 0x0628: 'BEH', 0x062A: 'TEH', 0x062B: 'THEH', 0x062C: 'JEEM',
  0x062D: 'HAH', 0x062E: 'KHAH', 0x062F: 'DAL', 0x0631: 'REH', 0x0632: 'ZAIN',
  0x0633: 'SEEN', 0x0634: 'SHEEN', 0x0635: 'SAD', 0x0639: 'AIN', 0x063A: 'GHAIN',
  0x0641: 'FEH', 0x0642: 'QAF', 0x0643: 'KAF', 0x0644: 'LAM', 0x0645: 'MEEM',
  0x0646: 'NOON', 0x0647: 'HEH', 0x0648: 'WAW', 0x064A: 'ARABIC YEH', 0x067E: 'PEH',
  0x0686: 'TCHEH', 0x0698: 'JEH', 0x06A9: 'KEHEH', 0x06AF: 'GAF', 0x06CC: 'FARSI YEH',
  0x06C1: 'HEH GOAL', 0x06D2: 'YEH BARREE', 0x200C: 'ZWNJ', 0x200D: 'ZWJ',
  0x0915: 'KA', 0x0916: 'KHA', 0x0917: 'GA', 0x0918: 'GHA', 0x091A: 'CA',
  0x091C: 'JA', 0x091F: 'TTA', 0x0921: 'DDA', 0x0924: 'TA', 0x0926: 'DA',
  0x0927: 'DHA', 0x0928: 'NA', 0x092A: 'PA', 0x092B: 'PHA', 0x092C: 'BA',
  0x092D: 'BHA', 0x092E: 'MA', 0x092F: 'YA', 0x0930: 'RA', 0x0932: 'LA',
  0x0935: 'VA', 0x0936: 'SHA', 0x0937: 'SSA', 0x0938: 'SA', 0x0939: 'HA',
  0x093C: 'NUKTA', 0x093E: 'VOWEL AA', 0x093F: 'VOWEL I (PRE)', 0x0940: 'VOWEL II',
  0x0941: 'VOWEL U', 0x0942: 'VOWEL UU', 0x0943: 'VOWEL R', 0x0947: 'VOWEL E',
  0x094B: 'VOWEL O', 0x094D: 'VIRAMA (H)', 0x32FF: 'SQUARE ERA REIWA',
  0x1E900: 'ADLAM CAP ALIF', 0x1E901: 'ADLAM CAP DAALI', 0x1E902: 'ADLAM CAP LAAM',
  0x1E903: 'ADLAM CAP MIIM', 0x1E906: 'ADLAM CAP BHE', 0x1E922: 'ADLAM alif',
  0x1E924: 'ADLAM laam', 0x1E925: 'ADLAM miim', 0x1E92A: 'ADLAM ra',
  0x1E92F: 'ADLAM pu', 0x1E923: 'ADLAM daali',
};

export function codepointLabel(ch) {
  const cp = ch.codePointAt(0);
  const hex = 'U+' + cp.toString(16).toUpperCase().padStart(4, '0');
  if (CP_NAMES[cp]) return `${hex} ${CP_NAMES[cp]}`;
  if (cp >= 0x1E900 && cp <= 0x1E95F) return `${hex} ADLAM`;
  if (cp >= 0x0900 && cp <= 0x097F) return `${hex} DEVA`;
  if (cp >= 0x0600 && cp <= 0x06FF) return `${hex} ARAB`;
  return `${hex} '${ch}'`;
}

// UAX #9 simplified Bidirectional resolver preserving logical<->visual mapping
export function resolveBidi(text, baseDirPref = 'auto') {
  const chars = [...text];
  const n = chars.length;
  const items = chars.map((ch, idx) => {
    const cp = ch.codePointAt(0);
    return { logicalIdx: idx, ch, cp, origClass: getBidiClass(cp), cls: getBidiClass(cp), level: 0 };
  });

  let baseLevel = 0;
  if (baseDirPref === 'rtl') baseLevel = 1;
  else if (baseDirPref === 'ltr') baseLevel = 0;
  else {
    for (const it of items) {
      if (it.cls === 'L') { baseLevel = 0; break; }
      if (it.cls === 'R' || it.cls === 'AL') { baseLevel = 1; break; }
    }
  }
  const baseDir = baseLevel % 2 === 1 ? 'RTL' : 'LTR';

  // W2/W4/W7 + N1/N2 neutral resolution -> assign levels directly per strong/weak run
  // 1) Resolve AL -> R after noting original AL for W2
  let lastStrongForW2 = baseDir === 'RTL' ? 'R' : 'L';
  for (const it of items) {
    if (it.origClass === 'AL' || it.origClass === 'R' || it.origClass === 'L') {
      lastStrongForW2 = it.origClass;
    }
    if (it.cls === 'AL') it.cls = 'R';
    else if (it.cls === 'EN' && lastStrongForW2 === 'AL') it.cls = 'AN';
  }
  // 2) W4/W5/W6 separators inside numbers
  for (let i = 0; i < n; i++) {
    if (items[i].cls === 'CS' && i > 0 && i + 1 < n &&
        (items[i - 1].cls === 'EN' || items[i - 1].cls === 'AN') &&
        items[i - 1].cls === items[i + 1].cls) {
      items[i].cls = items[i - 1].cls;
    }
  }
  // 3) N0 Bracket Pairs (UAX #9 BD16/N0): pair (), [], {}
  const openStack = [];
  const pairs = [];
  const OPEN_BRACKETS = { '(': ')', '[': ']', '{': '}' };
  const CLOSE_TO_OPEN = { ')': '(', ']': '[', '}': '{' };
  for (let i = 0; i < n; i++) {
    const ch = items[i].ch;
    if (OPEN_BRACKETS[ch]) openStack.push({ ch, i });
    else if (CLOSE_TO_OPEN[ch]) {
      for (let s = openStack.length - 1; s >= 0; s--) {
        if (openStack[s].ch === CLOSE_TO_OPEN[ch]) {
          pairs.push([openStack[s].i, i]);
          openStack.length = s;
          break;
        }
      }
    }
  }
  const embedStrong = baseLevel % 2 === 1 ? 'R' : 'L';
  const oppStrong = embedStrong === 'L' ? 'R' : 'L';
  for (const [oi, ci] of pairs) {
    let hasEmbed = false, hasOpp = false;
    for (let k = oi + 1; k < ci; k++) {
      const c = items[k].cls;
      if (c === embedStrong) hasEmbed = true;
      else if (c === oppStrong || c === 'EN' || c === 'AN') hasOpp = true;
    }
    if (hasEmbed) {
      items[oi].cls = embedStrong;
      items[ci].cls = embedStrong;
    } else if (hasOpp) {
      let prevStr = embedStrong;
      for (let k = oi - 1; k >= 0; k--) {
        const c = items[k].cls;
        if (c === 'L' || c === 'R') { prevStr = c; break; }
      }
      const chosen = prevStr === oppStrong ? oppStrong : embedStrong;
      items[oi].cls = chosen;
      items[ci].cls = chosen;
    }
  }

  // 4) N1/N2 Neutral resolution (EN/AN behave as R in N1)
  for (let i = 0; i < n; i++) {
    if (['ON', 'WS', 'BN', 'CS'].includes(items[i].cls)) {
      let prevStrong = embedStrong;
      for (let j = i - 1; j >= 0; j--) {
        const c = items[j].cls;
        if (c === 'L' || c === 'R' || c === 'EN' || c === 'AN') {
          prevStrong = c === 'L' ? 'L' : 'R';
          break;
        }
      }
      let nextStrong = embedStrong;
      for (let j = i + 1; j < n; j++) {
        const c = items[j].cls;
        if (c === 'L' || c === 'R' || c === 'EN' || c === 'AN') {
          nextStrong = c === 'L' ? 'L' : 'R';
          break;
        }
      }
      items[i].cls = prevStrong === nextStrong ? prevStrong : embedStrong;
    }
  }

  // 5) I1/I2 Embedding levels by contiguous run (never split EN/AN digits!)
  for (let i = 0; i < n; i++) {
    const c = items[i].cls;
    if (baseLevel % 2 === 0) {
      if (c === 'R') items[i].level = baseLevel + 1;
      else if (c === 'AN' || c === 'EN') {
        // Check surrounding resolved strong types of the whole number run
        let s = i; while (s > 0 && (items[s - 1].cls === 'EN' || items[s - 1].cls === 'AN')) s--;
        let e = i; while (e + 1 < n && (items[e + 1].cls === 'EN' || items[e + 1].cls === 'AN')) e++;
        const leftR = s > 0 && items[s - 1].cls === 'R';
        const rightR = e + 1 < n && items[e + 1].cls === 'R';
        items[i].level = (leftR && rightR) || c === 'AN' ? baseLevel + 2 : baseLevel;
      } else {
        items[i].level = baseLevel;
      }
    } else {
      if (c === 'L' || c === 'EN' || c === 'AN') items[i].level = baseLevel + 1;
      else items[i].level = baseLevel;
    }
    items[i].mirrored = (items[i].level % 2 === 1) && BIDI_MIRRORS[items[i].ch] ? BIDI_MIRRORS[items[i].ch] : items[i].ch;
  }

  // 5) UAX #9 L2 Reordering: reverse contiguous runs >= level from maxLevel down to 1
  const visual = items.map(x => ({ ...x }));
  const maxLvl = visual.reduce((m, x) => Math.max(m, x.level), 0);
  for (let lvl = maxLvl; lvl >= 1; lvl--) {
    let i = 0;
    while (i < visual.length) {
      if (visual[i].level >= lvl) {
        let j = i;
        while (j < visual.length && visual[j].level >= lvl) j++;
        const slice = visual.slice(i, j).reverse();
        visual.splice(i, j - i, ...slice);
        i = j;
      } else i++;
    }
  }

  // Group contiguous runs of same level & script
  const runs = [];
  for (const v of visual) {
    const dir = v.level % 2 === 1 ? 'RTL' : 'LTR';
    const script = getScriptTag(v.cp);
    const last = runs[runs.length - 1];
    if (last && last.level === v.level && last.script === script) {
      last.items.push(v);
    } else {
      runs.push({ level: v.level, dir, script, items: [v] });
    }
  }

  return { baseDir, baseLevel, logical: items, visual, runs };
}

// ---------------------------------------------------------------------------
// 2. Arabic / Adlam Cursive Joining Automaton + Real OTF Lookup
// ---------------------------------------------------------------------------

export function joinCursiveText(text, opts = {}) {
  const { joining = true, brokenPersianYeh = false, fontKey = null } = opts;
  const chars = [...text];
  const meta = chars.map((ch, i) => {
    const cp = ch.codePointAt(0);
    return { i, ch, cp, jt: getJoiningType(cp), script: getScriptTag(cp) };
  });

  // Determine real pack
  const detectedScript = meta.find(m => m.script === 'adlm')?.script || 'arab';
  const packKey = fontKey || (detectedScript === 'adlm' ? 'adlam' : 'sfarabic');
  const pack = OTF_PACK[packKey];

  const glyphs = [];
  for (let idx = 0; idx < meta.length; idx++) {
    const m = meta[idx];
    if (m.cp === 0x200C || m.cp === 0x200D) {
      glyphs.push({
        logicalIdx: m.i, ch: m.ch, cp: m.cp, form: m.cp === 0x200C ? 'ZWNJ' : 'ZWJ',
        gid: null, adv: 0, path: '', hidden: true,
        note: m.cp === 0x200C ? '断连符 (U+200C): 强制阻断前后连写' : '强连符 (U+200D): 强制诱发连写',
      });
      continue;
    }

    // Find prev non-transparent joining char
    let prevJt = 'U';
    for (let j = idx - 1; j >= 0; j--) {
      if (meta[j].jt === 'T') continue;
      prevJt = meta[j].jt;
      break;
    }
    // Find next non-transparent joining char
    let nextJt = 'U';
    for (let j = idx + 1; j < meta.length; j++) {
      if (meta[j].jt === 'T') continue;
      nextJt = meta[j].jt;
      break;
    }

    const joinsPrev = joining && (m.jt === 'D' || m.jt === 'R') && (prevJt === 'D' || prevJt === 'C');
    const joinsNext = joining && (m.jt === 'D') && (nextJt === 'D' || nextJt === 'R' || nextJt === 'C');

    let form = 'isol';
    if (m.jt === 'D' || m.jt === 'R') {
      if (joinsPrev && joinsNext) form = 'medi';
      else if (joinsNext) form = 'init';
      else if (joinsPrev) form = 'fina';
      else form = 'isol';
    }

    // Simulate historical Windows 2000 broken Farsi Yeh (U+06CC) bug if requested
    let effectiveForm = form;
    let bugTriggered = false;
    if (brokenPersianYeh && m.cp === 0x06CC) {
      effectiveForm = 'isol';
      bugTriggered = true;
    }

    const baseGid = pack.cmap[m.cp] || null;
    let shapedGid = baseGid;
    if (baseGid && effectiveForm !== 'isol' && pack.forms[baseGid]?.[effectiveForm]) {
      shapedGid = pack.forms[baseGid][effectiveForm];
    }

    const gObj = shapedGid ? pack.glyphs[shapedGid] : null;
    glyphs.push({
      logicalIdx: m.i,
      ch: m.ch,
      cp: m.cp,
      jt: m.jt,
      form: effectiveForm,
      expectedForm: form,
      bugTriggered,
      baseGid,
      gid: shapedGid,
      adv: gObj ? gObj.adv : Math.round(pack.upm * 0.35),
      d: gObj ? gObj.d : '',
      upm: pack.upm,
    });
  }

  // Optional real OpenType rlig (e.g. Lam + Alef in SFArabic)
  if (joining && packKey === 'sfarabic') {
    for (let i = 0; i < glyphs.length - 1; i++) {
      const a = glyphs[i], b = glyphs[i + 1];
      if (!a.gid || !b.gid || a.hidden || b.hidden) continue;
      const ligKey = `rlig:${a.gid},${b.gid}`;
      if (pack.ligatures[ligKey]) {
        const ligGid = pack.ligatures[ligKey];
        const gObj = pack.glyphs[ligGid];
        glyphs.splice(i, 2, {
          logicalIdx: a.logicalIdx,
          mergedIndices: [a.logicalIdx, b.logicalIdx],
          ch: a.ch + b.ch,
          cp: a.cp,
          jt: 'LIG',
          form: 'rlig',
          expectedForm: 'rlig',
          bugTriggered: false,
          baseGid: a.baseGid,
          gid: ligGid,
          adv: gObj ? gObj.adv : a.adv + b.adv,
          d: gObj ? gObj.d : '',
          upm: pack.upm,
          ligRule: `${ligKey} -> GID ${ligGid}`,
        });
      }
    }
  }

  return { packName: pack.name, upm: pack.upm, glyphs };
}

// ---------------------------------------------------------------------------
// 3. Universal Shaping Engine (USE) / Indic Devanagari Cluster Shaper
// ---------------------------------------------------------------------------

export function classifyDevaChar(cp) {
  if (cp === 0x0930) return 'Ra';
  if (cp >= 0x0915 && cp <= 0x0939) return 'C';
  if (cp >= 0x0958 && cp <= 0x095F) return 'C';
  if (cp === 0x094D) return 'H'; // Virama / Halant
  if (cp === 0x093C) return 'N'; // Nukta
  if (cp === 0x093F) return 'VPre'; // Vowel Sign I (reorders before consonant base!)
  if ([0x0940, 0x093E, 0x0949, 0x094A, 0x094B, 0x094C].includes(cp)) return 'VPst';
  if ([0x0941, 0x0942, 0x0943, 0x0944].includes(cp)) return 'VBlw';
  if ([0x0945, 0x0946, 0x0947, 0x0948, 0x0901, 0x0902].includes(cp)) return 'VAbv';
  if (cp === 0x0903) return 'VPst';
  if (cp >= 0x0904 && cp <= 0x0914) return 'VInd'; // Independent vowel
  if (cp === 0x200D) return 'ZWJ';
  if (cp === 0x200C) return 'ZWNJ';
  return 'Other';
}

export function shapeDevanagariUSE(text, opts = {}) {
  const { shaping = true } = opts;
  const pack = OTF_PACK.devanagari;
  const chars = [...text];
  const tokens = chars.map((ch, idx) => {
    const cp = ch.codePointAt(0);
    const cat = classifyDevaChar(cp);
    const gid = pack.cmap[cp] || null;
    return { logicalIdx: idx, ch, cp, cat, gid };
  });

  // Segment into USE Indic Consonant Syllable Clusters:
  // (Ra|C) N? (H (ZWJ|ZWNJ)? (Ra|C) N?)* (H | (VPre|VBlw|VAbv|VPst)*)
  const clusters = [];
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    if (t.cat === 'C' || t.cat === 'Ra') {
      const start = i;
      i++;
      if (i < tokens.length && tokens[i].cat === 'N') i++;
      while (i + 1 < tokens.length && tokens[i].cat === 'H' && ['C', 'Ra', 'ZWJ', 'ZWNJ'].includes(tokens[i + 1].cat)) {
        i++; // consume H
        if (i < tokens.length && (tokens[i].cat === 'ZWJ' || tokens[i].cat === 'ZWNJ')) i++;
        if (i < tokens.length && (tokens[i].cat === 'C' || tokens[i].cat === 'Ra')) {
          i++;
          if (i < tokens.length && tokens[i].cat === 'N') i++;
        } else break;
      }
      if (i < tokens.length && tokens[i].cat === 'H') i++;
      while (i < tokens.length && ['VPre', 'VBlw', 'VAbv', 'VPst'].includes(tokens[i].cat)) i++;
      clusters.push({ kind: 'syllable', items: tokens.slice(start, i) });
    } else {
      clusters.push({ kind: t.cat === 'VInd' ? 'vowel' : 'other', items: [t] });
      i++;
    }
  }

  const trace = [];
  const finalGlyphs = [];

  for (let ci = 0; ci < clusters.length; ci++) {
    const cl = clusters[ci];
    const items = cl.items.map(x => ({ ...x }));
    if (!shaping) {
      for (const it of items) {
        const gObj = it.gid ? pack.glyphs[it.gid] : null;
        finalGlyphs.push({
          clusterId: ci,
          logicalIndices: [it.logicalIdx],
          text: it.ch,
          gid: it.gid,
          adv: gObj ? gObj.adv : 900,
          d: gObj ? gObj.d : '',
          feature: 'raw',
          upm: pack.upm,
        });
      }
      continue;
    }

    const clTrace = { clusterId: ci, raw: items.map(x => x.ch).join(''), steps: [] };

    // Step A: Reordering (rphf: Ra + H at start of >2 token cluster moves to end as Reph; VPre ि moves before cluster base!)
    let hasReph = false;
    let working = items.map(x => ({ ...x }));
    if (working.length >= 3 && working[0].cat === 'Ra' && working[1].cat === 'H') {
      const raH = working.splice(0, 2);
      hasReph = true;
      clTrace.steps.push(`rphf 重排: 开头的 Ra+H (${raH.map(x => x.ch).join('')}) 提取为顶标 Reph，待基辅音合字后附着到尾部上方`);
    }

    // Move VPre (ि) before first consonant in cluster
    const vpreIdx = working.findIndex(x => x.cat === 'VPre');
    if (vpreIdx > 0) {
      const [vpre] = working.splice(vpreIdx, 1);
      working.unshift(vpre);
      clTrace.steps.push(`Indic 前置元音重排: U+093F ि 从第 ${vpreIdx + 1} 格越过基辅音移至簇首 (第 0 格)`);
    }

    // Step B: OpenType GSUB Substitutions using REAL Devanagari Sangam MN rules!
    // Apply pres / akhn / cjct / half longest-match over working gid sequence
    let gSeq = working.map(x => ({
      gid: x.gid,
      text: x.ch,
      logicalIndices: [x.logicalIdx],
      cat: x.cat,
      feature: 'cmap',
    }));

    const featuresOrder = ['akhn', 'pres', 'cjct', 'half', 'blwf', 'liga'];
    let changed = true;
    while (changed) {
      changed = false;
      for (const feat of featuresOrder) {
        for (let p = 0; p < gSeq.length; p++) {
          // Try length 4, 3, 2
          for (const len of [4, 3, 2]) {
            if (p + len > gSeq.length) continue;
            const sub = gSeq.slice(p, p + len);
            if (sub.some(s => !s.gid)) continue;
            const key = `${feat}:${sub.map(s => s.gid).join(',')}`;
            if (pack.ligatures[key]) {
              const outGid = pack.ligatures[key];
              const mergedText = sub.map(s => s.text).join('');
              const mergedIdx = sub.flatMap(s => s.logicalIndices);
              gSeq.splice(p, len, {
                gid: outGid,
                text: mergedText,
                logicalIndices: mergedIdx,
                cat: 'LIG',
                feature: feat,
                rule: `${key} → GID ${outGid}`,
              });
              clTrace.steps.push(`GSUB [${feat}]: ${mergedText} (${sub.map(s => s.gid).join('+')}) → GID ${outGid}`);
              changed = true;
              break;
            }
          }
          if (changed) break;
        }
        if (changed) break;
      }
    }

    if (hasReph) {
      const raGid = pack.cmap[0x0930], hGid = pack.cmap[0x094D];
      const rephKey = `rphf:${raGid},${hGid}`;
      const rephGid = pack.ligatures[rephKey] || 431;
      gSeq.push({
        gid: rephGid,
        text: 'र् (Reph)',
        logicalIndices: [items[0].logicalIdx, items[1].logicalIdx],
        cat: 'REPH',
        feature: 'rphf',
        rule: `${rephKey} → GID ${rephGid}`,
      });
      clTrace.steps.push(`GSUB [rphf]: र् → 零宽顶标 GID ${rephGid} (adv=0，叠落于基辅音之上)`);
    }

    for (const g of gSeq) {
      const gObj = g.gid ? pack.glyphs[g.gid] : null;
      finalGlyphs.push({
        clusterId: ci,
        logicalIndices: g.logicalIndices,
        text: g.text,
        gid: g.gid,
        adv: gObj ? gObj.adv : 850,
        d: gObj ? gObj.d : '',
        feature: g.feature,
        rule: g.rule || '',
        upm: pack.upm,
      });
    }
    trace.push(clTrace);
  }

  return {
    packName: pack.name,
    upm: pack.upm,
    inputCount: tokens.length,
    outputCount: finalGlyphs.length,
    clusters,
    trace,
    glyphs: finalGlyphs,
  };
}

// Unified high-level buffer shaper used by M1
export function shapeBuffer(text, opts = {}) {
  const { joining = true, shaping = true, brokenPersianYeh = false, baseDir = 'auto' } = opts;
  const bidi = resolveBidi(text, baseDir);
  const chars = [...text];
  const hasDeva = chars.some(c => getScriptTag(c.codePointAt(0)) === 'deva');
  const hasAdlam = chars.some(c => getScriptTag(c.codePointAt(0)) === 'adlm');
  const hasArab = chars.some(c => getScriptTag(c.codePointAt(0)) === 'arab');

  if (hasDeva && !hasArab && !hasAdlam) {
    const deva = shapeDevanagariUSE(text, { shaping });
    return { mode: 'deva', bidi, ...deva };
  }
  if ((hasArab || hasAdlam) && !chars.some(c => getBidiClass(c.codePointAt(0)) === 'L')) {
    const cur = joinCursiveText(text, { joining, brokenPersianYeh });
    return {
      mode: hasAdlam ? 'adlm' : 'arab',
      bidi,
      packName: cur.packName,
      upm: cur.upm,
      inputCount: chars.length,
      outputCount: cur.glyphs.filter(g => !g.hidden).length,
      glyphs: cur.glyphs,
    };
  }
  // Mixed BiDi run-by-run shaping
  const outRuns = bidi.runs.map(r => {
    const runText = r.items.map(x => x.mirrored).join('');
    if (r.script === 'arab' || r.script === 'adlm') {
      const cur = joinCursiveText(runText, { joining, brokenPersianYeh });
      return { ...r, packName: cur.packName, upm: cur.upm, glyphs: cur.glyphs };
    }
    if (r.script === 'deva') {
      const dev = shapeDevanagariUSE(runText, { shaping });
      return { ...r, packName: dev.packName, upm: dev.upm, glyphs: dev.glyphs };
    }
    return {
      ...r,
      packName: 'Latin/Digits',
      upm: 1000,
      glyphs: r.items.map(x => ({ logicalIdx: x.logicalIdx, ch: x.mirrored, cp: x.cp, form: 'ltr', adv: 600 })),
    };
  });
  return { mode: 'mixed', bidi, shapedRuns: outRuns, inputCount: chars.length };
}

// ---------------------------------------------------------------------------
// 4. Terminal Grid Simulator: wcwidth vs DEC Mode 2027 vs HarfBuzz/Emacs 2D CLI
// ---------------------------------------------------------------------------

export function wcwidth(cp) {
  if (cp === 0 || cp === 0x200C || cp === 0x200D) return 0;
  // Combining marks (Devanagari virama + vowel signs + Arabic harakat + variation selectors)
  if ((cp >= 0x0300 && cp <= 0x036F) ||
      (cp >= 0x093C && cp <= 0x094D && cp !== 0x093E && cp !== 0x093F && cp !== 0x0940) ||
      [0x0901, 0x0902, 0x0941, 0x0942, 0x0943, 0x0945, 0x0947, 0x0948, 0x094D].includes(cp) ||
      (cp >= 0x064B && cp <= 0x065F) || (cp >= 0xFE00 && cp <= 0xFE0F)) {
    return 0;
  }
  // Wide CJK / Emoji
  if ((cp >= 0x1F300 && cp <= 0x1FAFF) || (cp >= 0x4E00 && cp <= 0x9FFF) ||
      (cp >= 0x3040 && cp <= 0x30FF) || cp === 0x32FF) {
    return 2;
  }
  return 1;
}

export function segmentGraphemes(text) {
  const cps = [...text];
  const clusters = [];
  let i = 0;
  while (i < cps.length) {
    let cur = cps[i];
    i++;
    while (i < cps.length) {
      const next = cps[i];
      const ncp = next.codePointAt(0);
      const prevArr = [...cur];
      const prevCp = prevArr[prevArr.length - 1].codePointAt(0);
      // Extend on ZWJ (and char after ZWJ), ZWNJ, variation selector, or Indic/combining mark
      if (prevCp === 0x200D) { cur += next; i++; continue; }
      if (ncp === 0x200D || (ncp >= 0xFE00 && ncp <= 0xFE0F) ||
          (ncp >= 0x093C && ncp <= 0x094D) || (ncp >= 0x0901 && ncp <= 0x0903) ||
          (ncp >= 0x0300 && ncp <= 0x036F) || (ncp >= 0x064B && ncp <= 0x065F)) {
        cur += next; i++; continue;
      }
      break;
    }
    clusters.push(cur);
  }
  return clusters;
}

export function simulateTerminal(text, mode = 'wcwidth', backspaces = 0) {
  const rawCps = [...text];
  let appBuf = rawCps.slice();
  // Shell (like fish/zsh) deletes 1 grapheme on Backspace in smart mode or 1 codepoint in naive mode
  const graphemesBefore = segmentGraphemes(text);

  if (mode === 'wcwidth') {
    // Classic 70s grid: shell tracks cursor by grapheme or byte while terminal renders codepoint wcwidth!
    // Each backspace deletes 1 codepoint in terminal buffer OR deletes 1 grapheme in readline -> desync!
    const shellRemainingGraphemes = Math.max(0, graphemesBefore.length - backspaces);
    const shellText = graphemesBefore.slice(0, shellRemainingGraphemes).join('');
    const termRemainingCps = Math.max(0, rawCps.length - backspaces);
    const termCps = rawCps.slice(0, termRemainingCps);

    const cells = [];
    let col = 0;
    let garbledCount = 0;
    for (let idx = 0; idx < termCps.length; idx++) {
      const ch = termCps[idx];
      const cp = ch.codePointAt(0);
      const w = wcwidth(cp);
      const isBrokenMark = (w === 0 && cp !== 0x200D && cp !== 0x200C) || cp === 0x093F || cp === 0x094D;
      if (isBrokenMark) garbledCount++;
      if (cp === 0x200D) {
        // ZWJ ignored -> emoji sequence splits into multiple wide cells!
        garbledCount++;
      }
      cells.push({
        col,
        cols: Math.max(1, w),
        display: w === 0 && cp !== 0x200D && cp !== 0x200C ? '◌' + ch : (cp === 0x200D ? '⟨ZWJ⟩' : ch),
        broken: isBrokenMark || cp === 0x200D,
        cpHex: 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'),
      });
      col += Math.max(1, w === 0 && cp !== 0x200D ? 1 : w);
    }

    const shellCols = [...shellText].reduce((s, c) => s + Math.max(0, wcwidth(c.codePointAt(0))), 0);
    const termCols = col;
    const desync = Math.abs(termCols - shellCols) + (backspaces > 0 && rawCps.length !== graphemesBefore.length ? backspaces : 0);

    return {
      mode,
      title: '1970s wcwidth() 固定网格 (Terminal.app / iTerm2 / VSCode)',
      cells,
      visualCols: termCols,
      cursorCol: shellCols,
      desyncCells: desync,
      garbledMarks: garbledCount,
      ctlShaped: false,
      verdict: desync > 0 || garbledCount > 0 ? 'BROKEN: 光标脱节 + CTL 裂解' : 'BASIC',
    };
  }

  if (mode === 'mode2027') {
    // Ghostty DEC Mode 2027: Grapheme clusters stay synchronized, Backspace deletes 1 grapheme cleanly!
    const rem = graphemesBefore.slice(0, Math.max(0, graphemesBefore.length - backspaces));
    const cells = [];
    let col = 0;
    let ctlFail = 0;
    for (const g of rem) {
      const cps = [...g].map(c => c.codePointAt(0));
      const hasDevaOrArab = cps.some(cp => (cp >= 0x0900 && cp <= 0x097F) || (cp >= 0x0600 && cp <= 0x06FF));
      const isEmoji = cps.some(cp => cp >= 0x1F300 && cp <= 0x1FAFF);
      const w = isEmoji ? 2 : (hasDevaOrArab ? cps.filter(cp => wcwidth(cp) > 0).length : Math.max(1, wcwidth(cps[0])));
      if (hasDevaOrArab) ctlFail++;
      cells.push({
        col,
        cols: Math.max(1, w),
        display: g,
        broken: false,
        unshapedCTL: hasDevaOrArab,
        cpHex: cps.map(c => 'U+' + c.toString(16).toUpperCase().padStart(4, '0')).join('+'),
      });
      col += Math.max(1, w);
    }
    return {
      mode,
      title: 'Ghostty DEC Mode 2027 (Grapheme Clustering)',
      cells,
      visualCols: col,
      cursorCol: col,
      desyncCells: 0,
      garbledMarks: 0,
      unshapedClusters: ctlFail,
      ctlShaped: false,
      verdict: ctlFail > 0 ? 'SYNC OK, NO CTL: 光标不飘了，但天城体/阿拉伯语仍未塑形' : 'SYNC OK',
    };
  }

  // Emacs / HarfBuzz 2D CLI Mode
  const rem = graphemesBefore.slice(0, Math.max(0, graphemesBefore.length - backspaces));
  const remText = rem.join('');
  const bidi = resolveBidi(remText, 'auto');
  const cells = [];
  let col = 0;
  for (const r of bidi.runs) {
    const seg = r.items.map(x => x.mirrored).join('');
    if (r.script === 'deva') {
      const sh = shapeDevanagariUSE(seg, { shaping: true });
      for (const g of sh.glyphs) {
        const w = g.adv === 0 ? 0 : (g.adv > 1300 ? 2 : 1);
        cells.push({ col, cols: Math.max(1, w), display: g.text, gid: g.gid, feature: g.feature, shaped: true });
        col += Math.max(1, w);
      }
    } else if (r.script === 'arab' || r.script === 'adlm') {
      const cur = joinCursiveText(seg, { joining: true });
      for (const g of cur.glyphs) {
        if (g.hidden) continue;
        cells.push({ col, cols: 1, display: g.ch, gid: g.gid, feature: g.form, shaped: true });
        col += 1;
      }
    } else {
      for (const g of segmentGraphemes(seg)) {
        const w = g.codePointAt(0) >= 0x1F300 ? 2 : Math.max(1, wcwidth(g.codePointAt(0)));
        cells.push({ col, cols: w, display: g, shaped: true });
        col += w;
      }
    }
  }
  return {
    mode,
    title: 'Emacs / HarfBuzz 2D Shaped Terminal',
    cells,
    visualCols: col,
    cursorCol: col,
    desyncCells: 0,
    garbledMarks: 0,
    unshapedClusters: 0,
    ctlShaped: true,
    verdict: 'FULL CTL + BIDI + SYNC: 完好渲染且光标同步',
  };
}

// ---------------------------------------------------------------------------
// 5. AoC 2026 Day 4 ("Perilous Pier") Solver & BCP47 vs POSIX Parser (M4)
// ---------------------------------------------------------------------------

export function solvePerilousPierLine(barcode) {
  const s = barcode.trim();
  const n = s.length;
  if (!n) return { barcode: s, period: 0, pattern: '', slots: [] };
  for (let k = 1; k <= n; k++) {
    let ok = true;
    const pat = new Array(k).fill('r');
    const locked = new Array(k).fill(null);
    for (let r = 0; r < k; r++) {
      let seen = null;
      for (let i = r; i < n; i += k) {
        const ch = s[i];
        if (ch !== '?') {
          if (seen === null) seen = ch;
          else if (seen !== ch) { ok = false; break; }
        }
      }
      if (!ok) break;
      if (seen !== null) { pat[r] = seen; locked[r] = seen; }
    }
    if (ok) {
      return {
        barcode: s,
        period: k,
        pattern: pat.join(''),
        reconstructed: Array.from({ length: n }, (_, i) => pat[i % k]).join(''),
        slots: pat.map((c, idx) => ({ rem: idx, color: c, fixed: locked[idx] !== null })),
      };
    }
  }
  return { barcode: s, period: n, pattern: s, reconstructed: s, slots: [] };
}

export function solvePerilousPierBatch(multiline) {
  const lines = multiline.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const items = lines.map(solvePerilousPierLine);
  const total = items.reduce((s, it) => s + it.period, 0);
  return { total, count: items.length, items };
}

export function compareLanguageVsLocale(tag) {
  const clean = tag.trim();
  const isBcp47 = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(clean);
  const isPosix = /^[a-z]{2,3}_[A-Z]{2}(\.[a-zA-Z0-9-]+)?$/.test(clean);
  return {
    input: clean,
    validBcp47HtmlLang: isBcp47,
    validPosixOgpLocale: isPosix,
    explanation: isBcp47
      ? 'BCP 47 只许连字符 `-` (HYPHEN-MINUS %x2D)，用于 <html lang="..."> 标注文本语言。'
      : isPosix
      ? 'POSIX ISO/IEC 15897 规范（被 Facebook Open Graph og:locale 沿用）使用下划线 `_`，涵盖数字小数点与日期格式。'
      : '格式不符合标准 BCP 47 或 POSIX Locale 规则。',
  };
}
