export const LAB104_DATA = {
  id: 'erh-mtwifi-tabletop-lab',
  labNumber: 104,
  date: '2026-12-13',
  title: 'ERH Lean 重放 × mt_wifi 绕过 × TableTop-Beamer 实测',
  modules: [
    {
      key: 'erh',
      name: 'M1 · OpenAI ERH + abc Lean v4.34.1 双内核重放',
      totalModules: 2008,
      erhModules: 1081,
      abcModules: 927,
      leanLines: 199784,
      buildSec: 210,
      leancheckerSec: 192,
      lean4leanSec: 410,
      axioms: ['propext', 'Classical.choice', 'Quot.sound'],
    },
    {
      key: 'mtwifi',
      name: 'M2 · MediaTek mt_wifi 7.6.7.1 零密码 WPS 绕过',
      driverVersion: '7.6.7.1',
      firmware: 'GL-MT6000 4.11.4',
      wpsElementHex: 'dd 04 00 50 f2 04',
      impactedVendors: ['GL.iNet', 'ASUS', 'Xiaomi', 'TP-Link', 'Cudy'],
      mitigation: 'OpenWrt mt76 + hostapd',
    },
    {
      key: 'tabletop',
      name: 'M3 · TableTop-Beamer v2.2.1 Node 24 零安装实测',
      totalTests: 609,
      passed: 547,
      failed: 57,
      skipped: 5,
      durationMs: 60717.8,
      rootCauses: ['missing esbuild in ssr-stream-publisher.mjs', 'hardcoded "python" in xeno-ai-voice.mjs:1421'],
    },
  ],
};

export function simulateLeanReplay(includeAbc = true) {
  const erh = LAB104_DATA.modules[0];
  const modules = includeAbc ? erh.totalModules : erh.erhModules;
  const ratio = modules / erh.totalModules;
  return {
    modules,
    leancheckerSec: Math.round(erh.leancheckerSec * ratio),
    lean4leanSec: Math.round(erh.lean4leanSec * ratio),
    axiomsCount: erh.axioms.length,
    status: 'PASS',
  };
}

export function evaluateTableTopPassRate(installEsbuild = false, pythonSymlink = false) {
  const tt = LAB104_DATA.modules[2];
  let recovered = 0;
  if (installEsbuild) recovered += 42;
  if (pythonSymlink) recovered += 15;
  const passed = Math.min(tt.totalTests - tt.skipped, tt.passed + recovered);
  const failed = Math.max(0, tt.totalTests - tt.skipped - passed);
  return {
    total: tt.totalTests,
    passed,
    failed,
    skipped: tt.skipped,
    passRatePct: Number(((passed / tt.totalTests) * 100).toFixed(1)),
  };
}
