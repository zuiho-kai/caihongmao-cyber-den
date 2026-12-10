(function (root) {
  const THINPACK_DATA = {
  "version": "0.3.1",
  "modules": [
    {
      "name": "assert",
      "builtins": [
        "assert",
        "assert/strict"
      ],
      "deps": [
        "util"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "cluster",
      "builtins": [
        "cluster"
      ],
      "deps": [
        "events",
        "net",
        "path",
        "process"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [
        "thinpack-child"
      ],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "constants",
      "builtins": [
        "constants"
      ],
      "deps": [],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "console",
      "builtins": [
        "console"
      ],
      "deps": [
        "util"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": true,
      "optional": false
    },
    {
      "name": "perf_hooks",
      "builtins": [
        "perf_hooks"
      ],
      "deps": [],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "process",
      "builtins": [
        "process"
      ],
      "deps": [],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": true,
      "optional": false
    },
    {
      "name": "timers",
      "builtins": [
        "timers",
        "timers/promises"
      ],
      "deps": [],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": true,
      "optional": false
    },
    {
      "name": "inspector",
      "builtins": [
        "inspector"
      ],
      "deps": [],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "module",
      "builtins": [
        "module"
      ],
      "deps": [
        "path"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "os",
      "builtins": [
        "os"
      ],
      "deps": [
        "process"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "path",
      "builtins": [
        "path",
        "path/posix",
        "path/win32"
      ],
      "deps": [
        "process"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "domain",
      "builtins": [
        "domain"
      ],
      "deps": [
        "events"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "events",
      "builtins": [
        "events"
      ],
      "deps": [
        "process"
      ],
      "optional_deps": [
        "async_hooks"
      ],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "net",
      "builtins": [
        "net"
      ],
      "deps": [
        "stream",
        "events"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "dgram",
      "builtins": [
        "dgram"
      ],
      "deps": [
        "events"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "diagnostics_channel",
      "builtins": [
        "diagnostics_channel"
      ],
      "deps": [],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "worker_threads",
      "builtins": [
        "worker_threads"
      ],
      "deps": [
        "events",
        "path"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "child_process",
      "builtins": [
        "child_process"
      ],
      "deps": [
        "events",
        "stream"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [
        "thinpack-child"
      ],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "tty",
      "builtins": [
        "tty"
      ],
      "deps": [
        "process"
      ],
      "optional_deps": [
        "readline"
      ],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "v8",
      "builtins": [
        "v8"
      ],
      "deps": [
        "buffer"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "vm",
      "builtins": [
        "vm"
      ],
      "deps": [],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "zlib",
      "builtins": [
        "zlib"
      ],
      "deps": [
        "buffer",
        "stream"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "crypto",
      "builtins": [
        "crypto"
      ],
      "deps": [
        "buffer",
        "stream"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "dns",
      "builtins": [
        "dns",
        "dns/promises"
      ],
      "deps": [],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "tls",
      "builtins": [
        "tls"
      ],
      "deps": [
        "stream",
        "net",
        "events"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "http",
      "builtins": [
        "http"
      ],
      "deps": [
        "stream",
        "net"
      ],
      "optional_deps": [
        "https",
        "crypto",
        "buffer"
      ],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "fetch",
      "builtins": [
        "thinpack/internal/undici"
      ],
      "deps": [
        "assert",
        "async_hooks",
        "buffer",
        "crypto",
        "diagnostics_channel",
        "events",
        "http",
        "net",
        "perf_hooks",
        "querystring",
        "stream",
        "tls",
        "url",
        "util",
        "worker_threads",
        "zlib"
      ],
      "optional_deps": [
        "http2",
        "sqlite"
      ],
      "globals": [
        "fetch",
        "Headers",
        "Request",
        "Response",
        "FormData",
        "WebSocket"
      ],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "https",
      "builtins": [
        "https"
      ],
      "deps": [
        "http",
        "tls"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "http2",
      "builtins": [
        "http2"
      ],
      "deps": [
        "stream",
        "net",
        "tls",
        "events",
        "buffer"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": true
    },
    {
      "name": "readline",
      "builtins": [
        "readline",
        "readline/promises"
      ],
      "deps": [
        "events"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "stream",
      "builtins": [
        "stream",
        "stream/consumers",
        "stream/promises",
        "stream/web"
      ],
      "deps": [
        "buffer",
        "events",
        "string_decoder",
        "util"
      ],
      "optional_deps": [
        "zlib"
      ],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "string_decoder",
      "builtins": [
        "string_decoder"
      ],
      "deps": [
        "buffer"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "fs",
      "builtins": [
        "fs",
        "fs/promises"
      ],
      "deps": [
        "buffer",
        "path",
        "events",
        "readline",
        "string_decoder",
        "stream",
        "timers",
        "util"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": true,
      "ambient": false,
      "optional": false
    },
    {
      "name": "querystring",
      "builtins": [
        "querystring"
      ],
      "deps": [
        "buffer"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "punycode",
      "builtins": [
        "punycode"
      ],
      "deps": [
        "process"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "async_hooks",
      "builtins": [
        "async_hooks"
      ],
      "deps": [],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "buffer",
      "builtins": [
        "buffer"
      ],
      "deps": [
        "process"
      ],
      "optional_deps": [
        "timers",
        "stream"
      ],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": true,
      "optional": false
    },
    {
      "name": "util",
      "builtins": [
        "util",
        "util/types"
      ],
      "deps": [],
      "optional_deps": [
        "buffer",
        "timers",
        "worker_threads"
      ],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "url",
      "builtins": [
        "url"
      ],
      "deps": [
        "process",
        "querystring"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": true,
      "optional": false
    },
    {
      "name": "sea",
      "builtins": [
        "sea"
      ],
      "deps": [
        "buffer"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "test",
      "builtins": [
        "test"
      ],
      "deps": [
        "async_hooks"
      ],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": false
    },
    {
      "name": "sqlite",
      "builtins": [
        "sqlite"
      ],
      "deps": [],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": false,
      "ambient": false,
      "optional": true
    },
    {
      "name": "ffi",
      "builtins": [
        "ffi"
      ],
      "deps": [],
      "optional_deps": [],
      "globals": [],
      "layers": [],
      "per_isolate": true,
      "ambient": false,
      "optional": false
    }
  ],
  "upstream_apps": [
    {
      "id": "hello",
      "name": "Hello World",
      "pkg": "hello.js",
      "thinpack_mib": 4.03,
      "thinpack_gz": 2.22,
      "bun_mib": 104.1,
      "bun_gz": null,
      "sea_mib": 143.7,
      "sea_gz": null,
      "cold_ms": null,
      "warm_ms": null,
      "sea_ms": null,
      "sea_runs": "ok",
      "baseline_bytes": 4230361,
      "baseline_gz": null,
      "files": 1,
      "caps": 7
    },
    {
      "id": "js-yaml",
      "name": "js-yaml 5.5.0",
      "pkg": "js-yaml@5.5.0",
      "thinpack_mib": 5.8,
      "thinpack_gz": 2.69,
      "bun_mib": 104.29,
      "bun_gz": 49.28,
      "sea_mib": 143.75,
      "sea_gz": 44.37,
      "cold_ms": 150,
      "warm_ms": 100,
      "sea_ms": null,
      "sea_runs": "fail",
      "baseline_bytes": 4767930,
      "baseline_gz": 2524170,
      "files": 10,
      "caps": 14
    },
    {
      "id": "terser",
      "name": "Terser 5.51.2",
      "pkg": "terser@5.51.2",
      "thinpack_mib": 6.06,
      "thinpack_gz": 2.91,
      "bun_mib": 105.38,
      "bun_gz": 49.48,
      "sea_mib": 144.94,
      "sea_gz": 44.57,
      "cold_ms": 226,
      "warm_ms": 145,
      "sea_ms": 35,
      "sea_runs": "ok",
      "baseline_bytes": 5056302,
      "baseline_gz": 2763330,
      "files": 37,
      "caps": 14
    },
    {
      "id": "eslint",
      "name": "ESLint 10.15.0",
      "pkg": "eslint@10.15.0",
      "thinpack_mib": 6.93,
      "thinpack_gz": 3.6,
      "bun_mib": 107.15,
      "bun_gz": 49.78,
      "sea_mib": 147.25,
      "sea_gz": 44.96,
      "cold_ms": 288,
      "warm_ms": 186,
      "sea_ms": 64,
      "sea_runs": "ver_only",
      "baseline_bytes": 6701904,
      "baseline_gz": 3842129,
      "files": 609,
      "caps": 19
    },
    {
      "id": "prettier",
      "name": "Prettier 3.10.1",
      "pkg": "prettier@3.10.1",
      "thinpack_mib": 7.41,
      "thinpack_gz": 4.14,
      "bun_mib": 110.04,
      "bun_gz": 50.85,
      "sea_mib": 143.57,
      "sea_gz": 44.32,
      "cold_ms": 235,
      "warm_ms": 155,
      "sea_ms": null,
      "sea_runs": "fail",
      "baseline_bytes": 7162187,
      "baseline_gz": 4375324,
      "files": 21,
      "caps": 20
    },
    {
      "id": "tsc",
      "name": "TypeScript 5.9.3 (tsc)",
      "pkg": "typescript@5.9.3",
      "thinpack_mib": 9.0,
      "thinpack_gz": 5.65,
      "bun_mib": 109.63,
      "bun_gz": 50.19,
      "sea_mib": 149.82,
      "sea_gz": 45.35,
      "cold_ms": 578,
      "warm_ms": 347,
      "sea_ms": 77,
      "sea_runs": "ver_only",
      "baseline_bytes": 6846258,
      "baseline_gz": 4069077,
      "files": 107,
      "caps": 18
    },
    {
      "id": "pi",
      "name": "pi-coding-agent 1.5.0",
      "pkg": "@earendil-works/pi-coding-agent@1.5.0",
      "thinpack_mib": 12.42,
      "thinpack_gz": 7.16,
      "bun_mib": 115.24,
      "bun_gz": 51.3,
      "sea_mib": 157.75,
      "sea_gz": 46.94,
      "cold_ms": 983,
      "warm_ms": 702,
      "sea_ms": null,
      "sea_runs": "fail",
      "baseline_bytes": 13195923,
      "baseline_gz": 8281215,
      "files": 2304,
      "caps": 35
    }
  ],
  "templates": {
    "linux_x64": {
      "qjs_core": 5.2,
      "qjs_all": 11.61,
      "v8_core": 45.82,
      "v8_all": 52.25
    },
    "macos_arm64": {
      "jsc_all": 7.54,
      "qjs_all": 9.43,
      "v8_all": 46.85,
      "cli_bin": 2.37
    }
  },
  "m5_bench": {
    "machine": "Apple M5 Max · macOS arm64 · thinpack v0.3.1 (全量预设模板) vs Node v24.21.0",
    "node_binary_mib": 116.47,
    "node_hello_warm_ms": 35.13,
    "hello": {
      "quickjs": {
        "mib": 9.43,
        "gzip_mib": 5.48,
        "cold_ms": 220.19,
        "warm_ms": 53.58,
        "payload_bytes": 220,
        "blob_bytes": 67,
        "stdout": "hello-thinpack:v26.13.1:darwin"
      },
      "jsc": {
        "mib": 7.54,
        "gzip_mib": 4.5,
        "cold_ms": 210.72,
        "warm_ms": 40.14,
        "payload_bytes": 216,
        "blob_bytes": 67,
        "stdout": "hello-thinpack:v26.13.1:darwin"
      },
      "v8": {
        "mib": 46.85,
        "gzip_mib": 18.73,
        "cold_ms": 388.29,
        "warm_ms": 31.97,
        "payload_bytes": 215,
        "blob_bytes": 67,
        "stdout": "hello-thinpack:v26.13.1:darwin"
      }
    },
    "ts_cli": {
      "qjs": {
        "runs_ms": [
          110.55,
          114.39,
          114.61,
          115.34,
          114.84
        ],
        "cold_ms": 110.55,
        "warm_median_ms": 114.72,
        "bytes": 9890151,
        "out": "{\"banner\":\"THINPACK-VFS-BANNER-OK\",\"erofsCode\":\"ENOENT\",\"seaAsset\":\"meow-from-sea-asset\",\"hashPrefix\":\"fc3cb971a813f40a\",\"computeMs\":32,\"execPath\":\"ts_inc_qjs\"}"
      },
      "jsc": {
        "runs_ms": [
          129.06,
          128.75,
          127.16,
          129.43,
          137.53
        ],
        "cold_ms": 129.06,
        "warm_median_ms": 129.09,
        "bytes": 7908003,
        "out": "{\"banner\":\"THINPACK-VFS-BANNER-OK\",\"erofsCode\":\"ENOENT\",\"seaAsset\":\"meow-from-sea-asset\",\"hashPrefix\":\"fc3cb971a813f40a\",\"computeMs\":38,\"execPath\":\"ts_inc_jsc\"}"
      },
      "v8": {
        "runs_ms": [
          54.9,
          57.24,
          55.44,
          55.47,
          55.17
        ],
        "cold_ms": 54.9,
        "warm_median_ms": 55.45,
        "bytes": 49129842,
        "out": "{\"banner\":\"THINPACK-VFS-BANNER-OK\",\"erofsCode\":\"ENOENT\",\"seaAsset\":\"meow-from-sea-asset\",\"hashPrefix\":\"fc3cb971a813f40a\",\"computeMs\":7,\"execPath\":\"ts_inc_v8\"}"
      }
    },
    "probes": {
      "cjs_run": "{\"txt\":\"CJS-AUTO-ASSET-OK\",\"writeErr\":\"EROFS: EROFS: read-only file system, open '/app/assets/banner.txt'\",\"relWalk\":\"CJS-AUTO-ASSET-OK\"} ",
      "enum_reject": "~/im-bridge/gemini/outings/2026-12-04/thinpack_bench/bad_enum.ts: 1:1: TypeScript enum is not supported in strip-only mode",
      "strict_reject": "~/im-bridge/gemini/outings/2026-12-04/thinpack_bench/dyn_bad.js: `require(...)` with a non-literal argument cannot be analyzed. Add required built-ins with `--with <module>`, and computed local files with `--include <path>` (relative to the project root).\n(--strict turns this warning into an error)",
      "fetch_unshadowed_count": 22,
      "fetch_shadowed_count": 7,
      "dyn_os_detected": true
    }
  },
  "gaps": [
    {
      "area": "JSC 后端 (macOS)",
      "limit": "ESM 走源码重写器 (thinpack-jsc-rewrite)：缺失具名导出返回 undefined；不支持 import attributes；SharedArrayBuffer 跨 worker 会拷贝且 Atomics.wait 抛错；无 Promise Hook 导致 AsyncLocalStorage 无法跨 await 传播。",
      "sev": "backend"
    },
    {
      "area": "TypeScript Strip-Only",
      "limit": "仅使用 SWC swc_ts_fast_strip 原地擦除类型（保行号）；禁止 enum、namespace、参数属性、import x = require()、export =、.tsx 及 node_modules 内 .ts；宿主机磁盘 .ts 抛 ERR_UNKNOWN_FILE_EXTENSION。",
      "sev": "ts"
    },
    {
      "area": "fetch / WebSocket 惰性陷阱",
      "limit": "引用未遮蔽全局 fetch 或 WebSocket 会打包整份 Node 原装 undici.js（132 KiB 模板 + 解压后 812 KiB 常驻 JS 堆）并拉起 16 项硬依赖（含 ambient 共 22 模块）；http2/sqlite 不在闭包内。",
      "sev": "size"
    },
    {
      "area": "QuickJS 16-bit 作用域上限",
      "limit": "QuickJS 字节码用 16 位编码词法作用域 ID，单函数内超过 65,535 个词法作用域（如超巨型 AJV 独立校验器）会在编译期报错，需切 --backend v8。",
      "sev": "engine"
    },
    {
      "area": "Crypto / TLS",
      "limit": "使用 RustCrypto + rustls（非 OpenSSL）：支持 RSA/PSS/EC P-256..521/Ed25519/X25519，拒绝 DSA/Ed448/X448/后量子密钥；getPeerCertificate 与自定义 checkServerIdentity 显式抛 ERR_NOT_IMPLEMENTED；Cipheriv 在 final() 一次吐出。",
      "sev": "crypto"
    },
    {
      "area": "Fail-Loud 原则",
      "limit": "决不返回伪造的假成功：N-API .node 插件不支持（走 node:ffi），不支持的 API 显式抛 ERR_NOT_IMPLEMENTED，/app/** 写入必抛 EROFS。",
      "sev": "core"
    }
  ]
};
  if (typeof module !== 'undefined' && module.exports) module.exports = THINPACK_DATA;
  else root.THINPACK_DATA = THINPACK_DATA;
})(typeof globalThis !== 'undefined' ? globalThis : this);
