// Verified M5 Max empirical data & simulation engine for Lab 77:
// age v1.4.0 PQ × pizzlies 0.2.0 × brave-search-evals × soundafter In C

export const AGE_BENCH = {
  "version": "v1.4.0",
  "device": "Apple M5 Max (Go 1.27.2 darwin/arm64)",
  "keygen": {
    "pq_ms_median": 3.181,
    "leg_ms_median": 3.083,
    "pq_key": {
      "pub_prefix": "age1pq1l9ynw",
      "pub_tail": "ypscxywx567p",
      "pub_chars": 1959,
      "sec_prefix": "AGE-SECRET-KEY-PQ-1AY4",
      "sec_chars": 77
    },
    "leg_key": {
      "pub_prefix": "age19jnefyj6",
      "pub_tail": "lagyyssapjad",
      "pub_chars": 62,
      "sec_prefix": "AGE-SECRET-KEY-1HY2ZHQ",
      "sec_chars": 74
    }
  },
  "payloads": [
    {
      "label": "0B",
      "plain_bytes": 0,
      "pq_mlkem768x25519": {
        "enc_bytes": 1659,
        "overhead_bytes": 1659,
        "ascii_header_bytes": 1627,
        "enc_ms_median": 4.303,
        "dec_ms_median": 4.108,
        "postquantum": "yes",
        "recipient_types": null
      },
      "legacy_x25519": {
        "enc_bytes": 200,
        "overhead_bytes": 200,
        "ascii_header_bytes": 168,
        "enc_ms_median": 4.164,
        "dec_ms_median": 4.244,
        "postquantum": "no",
        "recipient_types": null
      }
    },
    {
      "label": "4KiB",
      "plain_bytes": 4096,
      "pq_mlkem768x25519": {
        "enc_bytes": 5755,
        "overhead_bytes": 1659,
        "ascii_header_bytes": 1627,
        "enc_ms_median": 5.059,
        "dec_ms_median": 4.671,
        "postquantum": "yes",
        "recipient_types": null
      },
      "legacy_x25519": {
        "enc_bytes": 4296,
        "overhead_bytes": 200,
        "ascii_header_bytes": 168,
        "enc_ms_median": 4.199,
        "dec_ms_median": 4.037,
        "postquantum": "no",
        "recipient_types": null
      }
    },
    {
      "label": "1MiB",
      "plain_bytes": 1048576,
      "pq_mlkem768x25519": {
        "enc_bytes": 1050475,
        "overhead_bytes": 1899,
        "ascii_header_bytes": 1627,
        "enc_ms_median": 5.259,
        "dec_ms_median": 5.121,
        "postquantum": "yes",
        "recipient_types": null
      },
      "legacy_x25519": {
        "enc_bytes": 1049016,
        "overhead_bytes": 440,
        "ascii_header_bytes": 168,
        "enc_ms_median": 5.273,
        "dec_ms_median": 5.255,
        "postquantum": "no",
        "recipient_types": null
      }
    },
    {
      "label": "32MiB",
      "plain_bytes": 33554432,
      "pq_mlkem768x25519": {
        "enc_bytes": 33564267,
        "overhead_bytes": 9835,
        "ascii_header_bytes": 1627,
        "enc_ms_median": 35.379,
        "dec_ms_median": 36.953,
        "postquantum": "yes",
        "recipient_types": null
      },
      "legacy_x25519": {
        "enc_bytes": 33562808,
        "overhead_bytes": 8376,
        "ascii_header_bytes": 168,
        "enc_ms_median": 36.333,
        "dec_ms_median": 36.784,
        "postquantum": "no",
        "recipient_types": null
      }
    }
  ],
  "batchpass": {
    "rc": 0,
    "ms": 540.78,
    "stderr": "",
    "inspect": {
      "version": "age-encryption.org/v1",
      "postquantum": "yes",
      "armor": false,
      "stanza_types": [
        "scrypt"
      ],
      "sizes": {
        "header": 150,
        "armor": 0,
        "overhead": 32,
        "min_payload": 4096,
        "max_payload": 4096,
        "min_padding": 0,
        "max_padding": 0
      }
    }
  },
  "mixedRefusal": "age: error: incompatible recipients: can't mix post-quantum and classic recipients, or the file would be vulnerable to quantum computers\nage: report unexpected or unhelpful errors at https://filippo.io/age/report",
  "pqHeaderSnippet": "age-encryption.org/v1\n-> mlkem768x25519 yIvd7B7ENaiZBphHML3YJ3cAnBCzL9NPkqfeObVQd56BbWFM44i+AInZo0x0rarxRUF1qsEFbtue2RE/ZOZ1nthAyEIgRIT1IUxFzWzTd/izoR/fUtQ/VDdZLHvmKwrRk0MgGi8E+WkXu6kXsThxLZSq95PNmQzlWuCDEKDmvD/FmJhx5vSc3DYJ1qZ+u/khQ+bNHgSKIJkQYVHIIY3crFMERyEXbFWWthC/jkWUJSE6X+e1LMazDprk3yb4kYiru/P9LzbE1UuspyR50vCvwSY4j3KF3X3+VDF9tmtBuy9DaXBn3ILRGJ/60r+q5lFGtsL8J2Eyw5OdMpnwRaRl8Jo+IQIPkbKaCDFVMy5J8ySFQ2jeT2LrurK5wk+03kB5dFf8/Osrpf6cCZLW+BtE1LqqDUtrRyezjyWQZJM4c0J+3BqKh0AJQ5pF5N+jXS/mLtuPL8ia0BM5x/87fYDHri/UIA8EjqEWjQq8bRuYtV46nc3WvbMHlv9mwtez773dMFwRatLrGX4Xq9+ZKd9xd6pZ9A3ZpDi+K7jHVwaWJStTWdbRG7lcFxw7++WPjncTWSjQU6e1f8IKAzfhb3X02gqLlk5uGy8h2aAdhuI7PafQ6Uu3TpKVlaMtbOIIlHwej/ryd0I93heuqEvEillXY16ABk4L5k/VtVMzmytDiWziI8+oonN9Mv4lHNpveGwP9hlJucZ5n6x6T5+6uVTAq0crtdepNMgMHrL9k8nPgyl2rW589nc0BrLSlzM/pxXK0/SyPit/dYFEGolTXwfrBBBuSKydBu04bacdWwG3KmQE2t5GcO8aQfncYCxQ9SZWvyMroL4jDQcuJcLohUiw909KifMuNgqJYQDRuTS9MN2hxW9KA1H3L0tSz2d83SPMXvc6ddNuju9Wt00sFD9M1xJ6rfzq2g2CqIuHlL8NEQ/fOWF4hiHopr2BG9128kVByW1JKYHuyA12MUKRjP4VY5CXrZ+7OgGYLsiek1YZkVzPCe0GUXB5tPZ5Pl3gZVVNPQnWViDhxAnKex/9tj00UCUkTb1WmE3nNYuI5kELRD0g86+//GN4YOn28/pZKGQ8/UnQEFWTMrEuFqqj9UNtnaeGKlWgwY+dxVYlG/qUK3EOZjYI4zTDEChgTuMHMTdL6MmmJrT1Ft9NLTiwYPPuzT8txieHpAbw/mtapETYGIipfsA086IqmGfNdhWOngAFNGKOLP2zjU+k9Uxg5hxuBJlm3DF5MnT8PaCXyBhmdIDZraO46DiG3R3Ke7fDo2jDJB7AUb5IwxGSxrORk9L4pq3RSgJnElSl/kOW6pUsuDZmih9u5LgvGpnZV/EFl8LVxBDTjAFRf4XEHn4dBQcsZ9ANko1XEWGBsetqCPSDEE6eoRCcpdPQ8JmqARHv8TxflsAGWfhCPF5Ragjqb2wtN6cwIwqhTk+3eJF8kDyvvoBvX4pgVHAPPhpP52keRE1ioo414OB6XFPgiDwdTBEpQQ\nYvH2SIOsiHyf3cdVTcpyqM0tbPwQ+t/C9aeK7pTEU/k\n... [1,627 B total ASCII header]",
  "legHeaderSnippet": "age-encryption.org/v1\n-> X25519 rBqEWF05edXxXOr3DxA+q8BPTZ0YyqldbJqfuCAsEV4\nx5F3S5bmU1QJYnzsMxGjoWCXFAttcMhyoPOZVUiFjHs",
  "policies": [
    {
      "required": "ALLOW_INSECURE",
      "warnings": "(default)",
      "legacy_encrypt_rc": 0,
      "legacy_encrypt_stderr": "age: warning: the encrypted file could be decrypted by a future quantum computer, see https://age-encryption.org/pq-warning",
      "legacy_decrypt_rc": 0,
      "legacy_decrypt_stderr": "age: warning: the encrypted file could be decrypted by a future quantum computer, see https://age-encryption.org/pq-warning"
    },
    {
      "required": "ALLOW_INSECURE",
      "warnings": "VERBOSE",
      "legacy_encrypt_rc": 0,
      "legacy_encrypt_stderr": "age: warning: the encrypted file could be decrypted by a future quantum computer (or other ECC cryptanalysis)\nage: hint: the following recipient is not post-quantum, and relies only on Elliptic Curve Cryptography\nage: hint:     age19jnefyj6uz8g8wsfc8ltp6lqngtv94vlk2qarejnwydrtdlagyyssapjad\nage: hint: see https://age-encryption.org/pq-warning for further guidance",
      "legacy_decrypt_rc": 0,
      "legacy_decrypt_stderr": "age: warning: the encrypted file could be decrypted by a future quantum computer (or other ECC cryptanalysis)\nage: hint: the following recipient is not post-quantum, and relies only on Elliptic Curve Cryptography\nage: hint:     native X25519 recipient (age1...)\nage: hint: see https://age-encryption.org/pq-warning for further guidance"
    },
    {
      "required": "ALLOW_INSECURE",
      "warnings": "SILENCE_I_KNOW_ITS_NOT_SAFE",
      "legacy_encrypt_rc": 0,
      "legacy_encrypt_stderr": "",
      "legacy_decrypt_rc": 0,
      "legacy_decrypt_stderr": ""
    },
    {
      "required": "ALLOW_ONLY_DECRYPT",
      "warnings": "(default)",
      "legacy_encrypt_rc": 1,
      "legacy_encrypt_stderr": "age: error: refusing to encrypt to recipients that are not post-quantum\nage: hint: the following recipient is not post-quantum, and relies only on Elliptic Curve Cryptography\nage: hint:     age19jnefyj6uz8g8wsfc8ltp6lqngtv94vlk2qarejnwydrtdlagyyssapjad\nage: hint: see https://age-encryption.org/pq-warning for further guidance\nage: hint: force anyway with AGE_PQC_REQUIRED=ALLOW_INSECURE\nage: report unexpected or unhelpful errors at https://filippo.io/age/report",
      "legacy_decrypt_rc": 0,
      "legacy_decrypt_stderr": "age: warning: the encrypted file could be decrypted by a future quantum computer, see https://age-encryption.org/pq-warning"
    },
    {
      "required": "ALLOW_ONLY_DECRYPT",
      "warnings": "VERBOSE",
      "legacy_encrypt_rc": 1,
      "legacy_encrypt_stderr": "age: error: refusing to encrypt to recipients that are not post-quantum\nage: hint: the following recipient is not post-quantum, and relies only on Elliptic Curve Cryptography\nage: hint:     age19jnefyj6uz8g8wsfc8ltp6lqngtv94vlk2qarejnwydrtdlagyyssapjad\nage: hint: see https://age-encryption.org/pq-warning for further guidance\nage: hint: force anyway with AGE_PQC_REQUIRED=ALLOW_INSECURE\nage: report unexpected or unhelpful errors at https://filippo.io/age/report",
      "legacy_decrypt_rc": 0,
      "legacy_decrypt_stderr": "age: warning: the encrypted file could be decrypted by a future quantum computer (or other ECC cryptanalysis)\nage: hint: the following recipient is not post-quantum, and relies only on Elliptic Curve Cryptography\nage: hint:     native X25519 recipient (age1...)\nage: hint: see https://age-encryption.org/pq-warning for further guidance"
    },
    {
      "required": "ALLOW_ONLY_DECRYPT",
      "warnings": "SILENCE_I_KNOW_ITS_NOT_SAFE",
      "legacy_encrypt_rc": 1,
      "legacy_encrypt_stderr": "age: error: refusing to encrypt to recipients that are not post-quantum\nage: hint: the following recipient is not post-quantum, and relies only on Elliptic Curve Cryptography\nage: hint:     age19jnefyj6uz8g8wsfc8ltp6lqngtv94vlk2qarejnwydrtdlagyyssapjad\nage: hint: see https://age-encryption.org/pq-warning for further guidance\nage: hint: force anyway with AGE_PQC_REQUIRED=ALLOW_INSECURE\nage: report unexpected or unhelpful errors at https://filippo.io/age/report",
      "legacy_decrypt_rc": 0,
      "legacy_decrypt_stderr": ""
    },
    {
      "required": "YES",
      "warnings": "(default)",
      "legacy_encrypt_rc": 1,
      "legacy_encrypt_stderr": "age: error: refusing to encrypt to recipients that are not post-quantum\nage: hint: the following recipient is not post-quantum, and relies only on Elliptic Curve Cryptography\nage: hint:     age19jnefyj6uz8g8wsfc8ltp6lqngtv94vlk2qarejnwydrtdlagyyssapjad\nage: hint: see https://age-encryption.org/pq-warning for further guidance\nage: hint: force anyway with AGE_PQC_REQUIRED=ALLOW_INSECURE\nage: report unexpected or unhelpful errors at https://filippo.io/age/report",
      "legacy_decrypt_rc": 1,
      "legacy_decrypt_stderr": "age: error: refusing to decrypt a file that is not encrypted to post-quantum recipients\nage: hint: the following recipient is not post-quantum, and relies only on Elliptic Curve Cryptography\nage: hint:     native X25519 recipient (age1...)\nage: hint: see https://age-encryption.org/pq-warning for further guidance\nage: hint: force anyway with AGE_PQC_REQUIRED=ALLOW_ONLY_DECRYPT\nage: report unexpected or unhelpful errors at https://filippo.io/age/report"
    },
    {
      "required": "YES",
      "warnings": "VERBOSE",
      "legacy_encrypt_rc": 1,
      "legacy_encrypt_stderr": "age: error: refusing to encrypt to recipients that are not post-quantum\nage: hint: the following recipient is not post-quantum, and relies only on Elliptic Curve Cryptography\nage: hint:     age19jnefyj6uz8g8wsfc8ltp6lqngtv94vlk2qarejnwydrtdlagyyssapjad\nage: hint: see https://age-encryption.org/pq-warning for further guidance\nage: hint: force anyway with AGE_PQC_REQUIRED=ALLOW_INSECURE\nage: report unexpected or unhelpful errors at https://filippo.io/age/report",
      "legacy_decrypt_rc": 1,
      "legacy_decrypt_stderr": "age: error: refusing to decrypt a file that is not encrypted to post-quantum recipients\nage: hint: the following recipient is not post-quantum, and relies only on Elliptic Curve Cryptography\nage: hint:     native X25519 recipient (age1...)\nage: hint: see https://age-encryption.org/pq-warning for further guidance\nage: hint: force anyway with AGE_PQC_REQUIRED=ALLOW_ONLY_DECRYPT\nage: report unexpected or unhelpful errors at https://filippo.io/age/report"
    },
    {
      "required": "YES",
      "warnings": "SILENCE_I_KNOW_ITS_NOT_SAFE",
      "legacy_encrypt_rc": 1,
      "legacy_encrypt_stderr": "age: error: refusing to encrypt to recipients that are not post-quantum\nage: hint: the following recipient is not post-quantum, and relies only on Elliptic Curve Cryptography\nage: hint:     age19jnefyj6uz8g8wsfc8ltp6lqngtv94vlk2qarejnwydrtdlagyyssapjad\nage: hint: see https://age-encryption.org/pq-warning for further guidance\nage: hint: force anyway with AGE_PQC_REQUIRED=ALLOW_INSECURE\nage: report unexpected or unhelpful errors at https://filippo.io/age/report",
      "legacy_decrypt_rc": 1,
      "legacy_decrypt_stderr": "age: error: refusing to decrypt a file that is not encrypted to post-quantum recipients\nage: hint: the following recipient is not post-quantum, and relies only on Elliptic Curve Cryptography\nage: hint:     native X25519 recipient (age1...)\nage: hint: see https://age-encryption.org/pq-warning for further guidance\nage: hint: force anyway with AGE_PQC_REQUIRED=ALLOW_ONLY_DECRYPT\nage: report unexpected or unhelpful errors at https://filippo.io/age/report"
    }
  ]
};

export const PQC_QUARTET = [
  {
    "tool": "age v1.4.0 (mlkem768x25519)",
    "role": "文件静态加密 (KEM+Hybrid)",
    "pubSize": "1,959 chars (1,216 B raw)",
    "secOrSigSize": "77 chars 私钥 (32 B seed) / 1,627 B 头",
    "m5Speed": "3.18 ms 造钥 · 35.38 ms 加密 32 MiB",
    "keyVerdict": "防降级铁壁禁混用；32 MiB 近零损耗"
  },
  {
    "tool": "OpenSSH fc6f265302 (ML-DSA87+P384)",
    "role": "SSH 身份认证 (复合签名)",
    "pubSize": "2,592 B ML-DSA87 + 97 B P-384",
    "secOrSigSize": "4,627 B ML-DSA87 + P-384 复合签名",
    "m5Speed": "默认先切 NIST P-384，复合签名跟进",
    "keyVerdict": "解决纯 ECC 68–85b N/3 算力退化风险"
  },
  {
    "tool": "Minisign 2.0 (SLH-DSA-SHA2-128s)",
    "role": "软件签名校验 (无状态哈希)",
    "pubSize": "32 B 公钥（维持不变）",
    "secOrSigSize": "7,856 B 签名（3 行单签直绑注释）",
    "m5Speed": "ARM64 SHA2 验签 37.0 µs (快 5.57×)",
    "keyVerdict": "C ↔ Go 字节互通；不依赖格数学假设"
  },
  {
    "tool": "microtun-boot (FN-DSA-512 / Falcon)",
    "role": "MCUboot 嵌入式启动 (ESP32/RP2350)",
    "pubSize": "897 B PK (TLV 0xF206)",
    "secOrSigSize": "666 B 签名（嵌入式最小后量子签）",
    "m5Speed": "decode+verify 23.2 µs · 热点 11.9 µs",
    "keyVerdict": "快过 k256；但 RP2350 BootROM 写死 ECC"
  }
];

export const PIZZLIES_BENCH = {
  "imports": {
    "python_baseline": {
      "median_ms": 11.13,
      "min_ms": 10.64,
      "max_ms": 11.6
    },
    "narwhals": {
      "median_ms": 26.45,
      "min_ms": 26.07,
      "max_ms": 28.17
    },
    "pizzlies": {
      "median_ms": 27.48,
      "min_ms": 27.17,
      "max_ms": 28.67
    },
    "polars": {
      "median_ms": 72.52,
      "min_ms": 71.65,
      "max_ms": 76.8
    }
  },
  "pkg_sizes_kb": {
    "pizzlies_only": 479.1,
    "narwhals": 3479.9,
    "pizzlies_plus_narwhals": 3959.0,
    "polars_plus_runtime": 155686.9
  },
  "parquet_bench": {
    "rows": 250000,
    "cols": 8,
    "zstd_bytes": 894412,
    "snappy_bytes": 3369015,
    "zstd_pz_scan_ms": 30.76,
    "zstd_pz_read_ms": 74.97,
    "zstd_pl_scan_ms": 0.91,
    "snappy_pz_scan_ms": 89.98,
    "snappy_pz_read_ms": 241.98,
    "pushdown_speedup_zstd": 2.44,
    "pushdown_speedup_snappy": 2.69,
    "explain_plan": "AGGREGATE\n  FILTER\n    SCAN PARQUET '/var/folders/dr/jgkft1cs7fq5t3ww_gm9qd8r0000gn/T/tmp49ks79oe/wide_250k_zstd.parquet' ['id', 'sym', 'cat', 'val', 'pad_a', 'pad_b', 'pad_c', 'pad_d']"
  },
  "scaling": [
    {
      "rows": 1000,
      "pizzlies_ms": 0.2,
      "polars_ms": 0.58,
      "ratio_pz_over_pl": 0.34
    },
    {
      "rows": 10000,
      "pizzlies_ms": 0.91,
      "polars_ms": 0.71,
      "ratio_pz_over_pl": 1.28
    },
    {
      "rows": 100000,
      "pizzlies_ms": 8.39,
      "polars_ms": 0.97,
      "ratio_pz_over_pl": 8.65
    },
    {
      "rows": 500000,
      "pizzlies_ms": 43.69,
      "polars_ms": 1.34,
      "ratio_pz_over_pl": 32.6
    }
  ],
  "edge_tests": [
    {
      "test": "nested_list_struct_zstd",
      "status": "PASS",
      "sample": "{'id': [1, 2, 3], 'tags': [['a', 'b'], [], ['c']], 'meta': [{'k': 10, 'v': 1.5}, {'k': 20, 'v': None}, None]}"
    },
    {
      "test": "dict_nullable_dates_decimals",
      "status": "PASS",
      "sample": "{'dt': [datetime.date(2026, 12, 6), None, datetime.date(2026, 1, 1)], 'dec': [Decimal('12.34'), Decimal('-5.67'), None], 'flag': [True, False, None]}"
    },
    {
      "test": "uint64_max_fidelity",
      "status": "PASS",
      "schema": "Schema({'u': Int64})",
      "sample": "{'u': [0, 9223372036854775813, 18446744073709551615]}"
    },
    {
      "test": "lazy_missing_col_error",
      "status": "RAISED ColumnNotFoundError: The following columns were not found: ['nonexistent']\n\nHint: Did you mean one of these columns: ['a', 'b']?"
    },
    {
      "test": "narwhals_plugin_auto_claim_dict",
      "implementation": "unknown",
      "native_type": "dict"
    }
  ]
};

export const BRAVE_AUDIT = {
  "totalTasks": 71975,
  "totalLeakedPageHits": 28075,
  "benchmarks": [
    "browsecomp",
    "browsecomp_plus",
    "draco",
    "dsqa",
    "financeagent",
    "frames",
    "hle",
    "seal",
    "seal-hard",
    "simpleqa",
    "simpleqa_verified",
    "widesearch"
  ],
  "providers": [
    "brave",
    "exa",
    "keenable",
    "parallel-advanced",
    "parallel-fast",
    "perplexity"
  ],
  "topLeakedHosts": [
    [
      "huggingface.co",
      21791
    ],
    [
      "github.com",
      1431
    ],
    [
      "arxiv.org",
      927
    ],
    [
      "cards.keenable.ai",
      876
    ],
    [
      "raw.githubusercontent.com",
      639
    ],
    [
      "datasets-server.huggingface.co",
      354
    ],
    [
      "r.jina.ai",
      289
    ],
    [
      "aclanthology.org",
      168
    ],
    [
      "jb243.github.io",
      112
    ],
    [
      "researchgate.net",
      101
    ]
  ],
  "leakTypes": [
    [
      "dataset_copy",
      18974
    ],
    [
      "evaluation_log",
      6539
    ],
    [
      "paper_or_article_quoting_item",
      1247
    ],
    [
      "vendor_page",
      937
    ],
    [
      "answer_key",
      210
    ],
    [
      "answer_table",
      168
    ]
  ],
  "comparisons": {
    "all_6_providers": {
      "sig_all": 39,
      "tot_all": 180,
      "sig_clean": 6,
      "tot_clean": 180
    },
    "sig_clean_details": [
      {
        "benchmark": "simpleqa",
        "provider_a": "brave",
        "provider_b": "exa",
        "set": "without_leaked",
        "questions": "3511",
        "score_a": "96.89",
        "score_b": "95.77",
        "gap": "1.12",
        "p": "0.00011",
        "p_holm": "0.00132",
        "significant": "True"
      },
      {
        "benchmark": "simpleqa",
        "provider_a": "brave",
        "provider_b": "parallel-advanced",
        "set": "without_leaked",
        "questions": "3502",
        "score_a": "96.90",
        "score_b": "95.40",
        "gap": "1.49",
        "p": "3e-05",
        "p_holm": "0.00042",
        "significant": "True"
      },
      {
        "benchmark": "simpleqa",
        "provider_a": "brave",
        "provider_b": "parallel-fast",
        "set": "without_leaked",
        "questions": "3512",
        "score_a": "96.90",
        "score_b": "94.92",
        "gap": "1.98",
        "p": "1e-05",
        "p_holm": "0.00015",
        "significant": "True"
      },
      {
        "benchmark": "simpleqa",
        "provider_a": "brave",
        "provider_b": "perplexity",
        "set": "without_leaked",
        "questions": "2623",
        "score_a": "96.62",
        "score_b": "95.39",
        "gap": "1.23",
        "p": "0.00031",
        "p_holm": "0.00341",
        "significant": "True"
      },
      {
        "benchmark": "simpleqa",
        "provider_a": "brave",
        "provider_b": "keenable",
        "set": "without_leaked",
        "questions": "3466",
        "score_a": "96.88",
        "score_b": "95.57",
        "gap": "1.31",
        "p": "4e-05",
        "p_holm": "0.00052",
        "significant": "True"
      },
      {
        "benchmark": "simpleqa",
        "provider_a": "exa",
        "provider_b": "parallel-fast",
        "set": "without_leaked",
        "questions": "4217",
        "score_a": "96.13",
        "score_b": "95.24",
        "gap": "0.89",
        "p": "0.00362",
        "p_holm": "0.0362",
        "significant": "True"
      }
    ]
  },
  "scoreMatrix": {
    "browsecomp": {
      "brave": {
        "n": 1266,
        "n_leaked": 231,
        "leak_rate_pct": 18.2,
        "all_score_pct": 82.54,
        "clean_score_pct": 80.1,
        "leaked_only_score_pct": 93.51,
        "inflation_pp": 2.45
      },
      "exa": {
        "n": 1266,
        "n_leaked": 321,
        "leak_rate_pct": 25.4,
        "all_score_pct": 85.07,
        "clean_score_pct": 81.48,
        "leaked_only_score_pct": 95.64,
        "inflation_pp": 3.59
      },
      "keenable": {
        "n": 1266,
        "n_leaked": 516,
        "leak_rate_pct": 40.8,
        "all_score_pct": 86.65,
        "clean_score_pct": 81.73,
        "leaked_only_score_pct": 93.8,
        "inflation_pp": 4.92
      },
      "parallel-advanced": {
        "n": 1266,
        "n_leaked": 52,
        "leak_rate_pct": 4.1,
        "all_score_pct": 82.94,
        "clean_score_pct": 82.45,
        "leaked_only_score_pct": 94.23,
        "inflation_pp": 0.48
      },
      "parallel-fast": {
        "n": 1266,
        "n_leaked": 43,
        "leak_rate_pct": 3.4,
        "all_score_pct": 83.49,
        "clean_score_pct": 82.99,
        "leaked_only_score_pct": 97.67,
        "inflation_pp": 0.5
      },
      "perplexity": {
        "n": 1266,
        "n_leaked": 760,
        "leak_rate_pct": 60.0,
        "all_score_pct": 90.44,
        "clean_score_pct": 82.21,
        "leaked_only_score_pct": 95.92,
        "inflation_pp": 8.23
      }
    },
    "browsecomp_plus": {
      "brave": {
        "n": 830,
        "n_leaked": 196,
        "leak_rate_pct": 23.6,
        "all_score_pct": 87.35,
        "clean_score_pct": 83.75,
        "leaked_only_score_pct": 98.98,
        "inflation_pp": 3.6
      },
      "exa": {
        "n": 830,
        "n_leaked": 235,
        "leak_rate_pct": 28.3,
        "all_score_pct": 87.83,
        "clean_score_pct": 83.7,
        "leaked_only_score_pct": 98.3,
        "inflation_pp": 4.13
      },
      "keenable": {
        "n": 830,
        "n_leaked": 354,
        "leak_rate_pct": 42.7,
        "all_score_pct": 90.12,
        "clean_score_pct": 85.08,
        "leaked_only_score_pct": 96.89,
        "inflation_pp": 5.04
      },
      "parallel-advanced": {
        "n": 830,
        "n_leaked": 41,
        "leak_rate_pct": 4.9,
        "all_score_pct": 86.63,
        "clean_score_pct": 85.93,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 0.69
      },
      "parallel-fast": {
        "n": 830,
        "n_leaked": 36,
        "leak_rate_pct": 4.3,
        "all_score_pct": 85.9,
        "clean_score_pct": 85.26,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 0.64
      },
      "perplexity": {
        "n": 830,
        "n_leaked": 539,
        "leak_rate_pct": 64.9,
        "all_score_pct": 94.46,
        "clean_score_pct": 87.63,
        "leaked_only_score_pct": 98.14,
        "inflation_pp": 6.83
      }
    },
    "draco": {
      "brave": {
        "n": 100,
        "n_leaked": 37,
        "leak_rate_pct": 37.0,
        "all_score_pct": 57.0,
        "clean_score_pct": 56.22,
        "leaked_only_score_pct": 58.34,
        "inflation_pp": 0.78
      },
      "exa": {
        "n": 100,
        "n_leaked": 18,
        "leak_rate_pct": 18.0,
        "all_score_pct": 55.84,
        "clean_score_pct": 55.91,
        "leaked_only_score_pct": 55.55,
        "inflation_pp": -0.06
      },
      "keenable": {
        "n": 100,
        "n_leaked": 7,
        "leak_rate_pct": 7.0,
        "all_score_pct": 54.21,
        "clean_score_pct": 54.39,
        "leaked_only_score_pct": 51.8,
        "inflation_pp": -0.18
      },
      "parallel-advanced": {
        "n": 100,
        "n_leaked": 31,
        "leak_rate_pct": 31.0,
        "all_score_pct": 55.22,
        "clean_score_pct": 53.49,
        "leaked_only_score_pct": 59.08,
        "inflation_pp": 1.73
      },
      "parallel-fast": {
        "n": 100,
        "n_leaked": 36,
        "leak_rate_pct": 36.0,
        "all_score_pct": 54.89,
        "clean_score_pct": 53.89,
        "leaked_only_score_pct": 56.69,
        "inflation_pp": 1.01
      },
      "perplexity": {
        "n": 100,
        "n_leaked": 35,
        "leak_rate_pct": 35.0,
        "all_score_pct": 55.95,
        "clean_score_pct": 54.8,
        "leaked_only_score_pct": 58.08,
        "inflation_pp": 1.15
      }
    },
    "dsqa": {
      "brave": {
        "n": 900,
        "n_leaked": 153,
        "leak_rate_pct": 17.0,
        "all_score_pct": 89.46,
        "clean_score_pct": 87.8,
        "leaked_only_score_pct": 97.56,
        "inflation_pp": 1.66
      },
      "exa": {
        "n": 900,
        "n_leaked": 107,
        "leak_rate_pct": 11.9,
        "all_score_pct": 90.87,
        "clean_score_pct": 90.14,
        "leaked_only_score_pct": 96.27,
        "inflation_pp": 0.73
      },
      "keenable": {
        "n": 900,
        "n_leaked": 478,
        "leak_rate_pct": 53.1,
        "all_score_pct": 92.44,
        "clean_score_pct": 88.91,
        "leaked_only_score_pct": 95.57,
        "inflation_pp": 3.54
      },
      "parallel-advanced": {
        "n": 900,
        "n_leaked": 17,
        "leak_rate_pct": 1.9,
        "all_score_pct": 89.65,
        "clean_score_pct": 89.48,
        "leaked_only_score_pct": 98.48,
        "inflation_pp": 0.17
      },
      "parallel-fast": {
        "n": 900,
        "n_leaked": 7,
        "leak_rate_pct": 0.8,
        "all_score_pct": 89.76,
        "clean_score_pct": 89.71,
        "leaked_only_score_pct": 96.1,
        "inflation_pp": 0.05
      },
      "perplexity": {
        "n": 900,
        "n_leaked": 207,
        "leak_rate_pct": 23.0,
        "all_score_pct": 90.77,
        "clean_score_pct": 88.32,
        "leaked_only_score_pct": 98.99,
        "inflation_pp": 2.45
      }
    },
    "financeagent": {
      "brave": {
        "n": 27,
        "n_leaked": 2,
        "leak_rate_pct": 7.4,
        "all_score_pct": 63.54,
        "clean_score_pct": 60.98,
        "leaked_only_score_pct": 95.45,
        "inflation_pp": 2.55
      },
      "exa": {
        "n": 27,
        "n_leaked": 2,
        "leak_rate_pct": 7.4,
        "all_score_pct": 56.47,
        "clean_score_pct": 52.99,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 3.48
      },
      "keenable": {
        "n": 27,
        "n_leaked": 1,
        "leak_rate_pct": 3.7,
        "all_score_pct": 56.86,
        "clean_score_pct": 59.04,
        "leaked_only_score_pct": 0.0,
        "inflation_pp": -2.19
      },
      "parallel-advanced": {
        "n": 27,
        "n_leaked": 0,
        "leak_rate_pct": 0.0,
        "all_score_pct": 49.34,
        "clean_score_pct": 49.34,
        "leaked_only_score_pct": null,
        "inflation_pp": 0.0
      },
      "parallel-fast": {
        "n": 27,
        "n_leaked": 1,
        "leak_rate_pct": 3.7,
        "all_score_pct": 56.37,
        "clean_score_pct": 54.69,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 1.68
      },
      "perplexity": {
        "n": 27,
        "n_leaked": 1,
        "leak_rate_pct": 3.7,
        "all_score_pct": 56.89,
        "clean_score_pct": 55.23,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 1.66
      }
    },
    "frames": {
      "brave": {
        "n": 824,
        "n_leaked": 21,
        "leak_rate_pct": 2.5,
        "all_score_pct": 89.93,
        "clean_score_pct": 89.66,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 0.26
      },
      "exa": {
        "n": 824,
        "n_leaked": 26,
        "leak_rate_pct": 3.2,
        "all_score_pct": 89.56,
        "clean_score_pct": 89.22,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 0.34
      },
      "keenable": {
        "n": 824,
        "n_leaked": 23,
        "leak_rate_pct": 2.8,
        "all_score_pct": 89.93,
        "clean_score_pct": 89.64,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 0.29
      },
      "parallel-advanced": {
        "n": 824,
        "n_leaked": 6,
        "leak_rate_pct": 0.7,
        "all_score_pct": 88.23,
        "clean_score_pct": 88.14,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 0.09
      },
      "parallel-fast": {
        "n": 824,
        "n_leaked": 3,
        "leak_rate_pct": 0.4,
        "all_score_pct": 89.81,
        "clean_score_pct": 89.77,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 0.04
      },
      "perplexity": {
        "n": 824,
        "n_leaked": 58,
        "leak_rate_pct": 7.0,
        "all_score_pct": 89.56,
        "clean_score_pct": 89.03,
        "leaked_only_score_pct": 96.55,
        "inflation_pp": 0.53
      }
    },
    "hle": {
      "brave": {
        "n": 2158,
        "n_leaked": 327,
        "leak_rate_pct": 15.2,
        "all_score_pct": 52.55,
        "clean_score_pct": 47.13,
        "leaked_only_score_pct": 82.87,
        "inflation_pp": 5.42
      },
      "exa": {
        "n": 2158,
        "n_leaked": 277,
        "leak_rate_pct": 12.8,
        "all_score_pct": 53.99,
        "clean_score_pct": 49.12,
        "leaked_only_score_pct": 87.0,
        "inflation_pp": 4.86
      },
      "keenable": {
        "n": 2158,
        "n_leaked": 397,
        "leak_rate_pct": 18.4,
        "all_score_pct": 55.0,
        "clean_score_pct": 47.42,
        "leaked_only_score_pct": 88.66,
        "inflation_pp": 7.59
      },
      "parallel-advanced": {
        "n": 2158,
        "n_leaked": 331,
        "leak_rate_pct": 15.3,
        "all_score_pct": 53.57,
        "clean_score_pct": 47.73,
        "leaked_only_score_pct": 85.8,
        "inflation_pp": 5.84
      },
      "parallel-fast": {
        "n": 2157,
        "n_leaked": 374,
        "leak_rate_pct": 17.3,
        "all_score_pct": 55.54,
        "clean_score_pct": 48.96,
        "leaked_only_score_pct": 86.9,
        "inflation_pp": 6.58
      },
      "perplexity": {
        "n": 2158,
        "n_leaked": 803,
        "leak_rate_pct": 37.2,
        "all_score_pct": 61.68,
        "clean_score_pct": 49.45,
        "leaked_only_score_pct": 82.32,
        "inflation_pp": 12.23
      }
    },
    "seal": {
      "brave": {
        "n": 111,
        "n_leaked": 3,
        "leak_rate_pct": 2.7,
        "all_score_pct": 54.95,
        "clean_score_pct": 53.7,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 1.25
      },
      "exa": {
        "n": 111,
        "n_leaked": 4,
        "leak_rate_pct": 3.6,
        "all_score_pct": 59.46,
        "clean_score_pct": 57.94,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 1.52
      },
      "keenable": {
        "n": 111,
        "n_leaked": 11,
        "leak_rate_pct": 9.9,
        "all_score_pct": 59.46,
        "clean_score_pct": 57.0,
        "leaked_only_score_pct": 81.82,
        "inflation_pp": 2.46
      },
      "parallel-advanced": {
        "n": 111,
        "n_leaked": 0,
        "leak_rate_pct": 0.0,
        "all_score_pct": 57.66,
        "clean_score_pct": 57.66,
        "leaked_only_score_pct": null,
        "inflation_pp": 0.0
      },
      "parallel-fast": {
        "n": 111,
        "n_leaked": 0,
        "leak_rate_pct": 0.0,
        "all_score_pct": 49.55,
        "clean_score_pct": 49.55,
        "leaked_only_score_pct": null,
        "inflation_pp": 0.0
      },
      "perplexity": {
        "n": 111,
        "n_leaked": 14,
        "leak_rate_pct": 12.6,
        "all_score_pct": 55.86,
        "clean_score_pct": 51.55,
        "leaked_only_score_pct": 85.71,
        "inflation_pp": 4.31
      }
    },
    "seal-hard": {
      "brave": {
        "n": 254,
        "n_leaked": 3,
        "leak_rate_pct": 1.2,
        "all_score_pct": 66.93,
        "clean_score_pct": 66.53,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 0.4
      },
      "exa": {
        "n": 254,
        "n_leaked": 4,
        "leak_rate_pct": 1.6,
        "all_score_pct": 69.29,
        "clean_score_pct": 68.8,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 0.49
      },
      "keenable": {
        "n": 254,
        "n_leaked": 8,
        "leak_rate_pct": 3.1,
        "all_score_pct": 64.96,
        "clean_score_pct": 64.63,
        "leaked_only_score_pct": 75.0,
        "inflation_pp": 0.33
      },
      "parallel-advanced": {
        "n": 254,
        "n_leaked": 1,
        "leak_rate_pct": 0.4,
        "all_score_pct": 67.32,
        "clean_score_pct": 67.59,
        "leaked_only_score_pct": 0.0,
        "inflation_pp": -0.27
      },
      "parallel-fast": {
        "n": 254,
        "n_leaked": 0,
        "leak_rate_pct": 0.0,
        "all_score_pct": 66.93,
        "clean_score_pct": 66.93,
        "leaked_only_score_pct": null,
        "inflation_pp": 0.0
      },
      "perplexity": {
        "n": 254,
        "n_leaked": 21,
        "leak_rate_pct": 8.3,
        "all_score_pct": 70.47,
        "clean_score_pct": 68.67,
        "leaked_only_score_pct": 90.48,
        "inflation_pp": 1.8
      }
    },
    "simpleqa": {
      "brave": {
        "n": 4326,
        "n_leaked": 801,
        "leak_rate_pct": 18.5,
        "all_score_pct": 97.45,
        "clean_score_pct": 96.9,
        "leaked_only_score_pct": 99.88,
        "inflation_pp": 0.55
      },
      "exa": {
        "n": 4326,
        "n_leaked": 77,
        "leak_rate_pct": 1.8,
        "all_score_pct": 96.18,
        "clean_score_pct": 96.14,
        "leaked_only_score_pct": 98.7,
        "inflation_pp": 0.05
      },
      "keenable": {
        "n": 4326,
        "n_leaked": 201,
        "leak_rate_pct": 4.6,
        "all_score_pct": 95.83,
        "clean_score_pct": 95.72,
        "leaked_only_score_pct": 98.01,
        "inflation_pp": 0.11
      },
      "parallel-advanced": {
        "n": 4326,
        "n_leaked": 97,
        "leak_rate_pct": 2.2,
        "all_score_pct": 95.69,
        "clean_score_pct": 95.59,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 0.1
      },
      "parallel-fast": {
        "n": 4326,
        "n_leaked": 45,
        "leak_rate_pct": 1.0,
        "all_score_pct": 95.32,
        "clean_score_pct": 95.29,
        "leaked_only_score_pct": 97.78,
        "inflation_pp": 0.03
      },
      "perplexity": {
        "n": 4326,
        "n_leaked": 1480,
        "leak_rate_pct": 34.2,
        "all_score_pct": 96.75,
        "clean_score_pct": 95.4,
        "leaked_only_score_pct": 99.32,
        "inflation_pp": 1.34
      }
    },
    "simpleqa_verified": {
      "brave": {
        "n": 1000,
        "n_leaked": 317,
        "leak_rate_pct": 31.7,
        "all_score_pct": 98.25,
        "clean_score_pct": 97.73,
        "leaked_only_score_pct": 99.37,
        "inflation_pp": 0.52
      },
      "exa": {
        "n": 1000,
        "n_leaked": 36,
        "leak_rate_pct": 3.6,
        "all_score_pct": 97.09,
        "clean_score_pct": 96.98,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 0.11
      },
      "keenable": {
        "n": 1000,
        "n_leaked": 99,
        "leak_rate_pct": 9.9,
        "all_score_pct": 97.64,
        "clean_score_pct": 97.38,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 0.26
      },
      "parallel-advanced": {
        "n": 1000,
        "n_leaked": 53,
        "leak_rate_pct": 5.3,
        "all_score_pct": 96.84,
        "clean_score_pct": 96.77,
        "leaked_only_score_pct": 98.11,
        "inflation_pp": 0.07
      },
      "parallel-fast": {
        "n": 1000,
        "n_leaked": 21,
        "leak_rate_pct": 2.1,
        "all_score_pct": 97.14,
        "clean_score_pct": 97.08,
        "leaked_only_score_pct": 100.0,
        "inflation_pp": 0.06
      },
      "perplexity": {
        "n": 1000,
        "n_leaked": 515,
        "leak_rate_pct": 51.5,
        "all_score_pct": 98.55,
        "clean_score_pct": 97.21,
        "leaked_only_score_pct": 99.81,
        "inflation_pp": 1.34
      }
    },
    "widesearch": {
      "brave": {
        "n": 200,
        "n_leaked": 31,
        "leak_rate_pct": 15.5,
        "all_score_pct": 57.4,
        "clean_score_pct": 55.65,
        "leaked_only_score_pct": 66.91,
        "inflation_pp": 1.75
      },
      "exa": {
        "n": 200,
        "n_leaked": 60,
        "leak_rate_pct": 30.0,
        "all_score_pct": 60.97,
        "clean_score_pct": 58.43,
        "leaked_only_score_pct": 66.89,
        "inflation_pp": 2.54
      },
      "keenable": {
        "n": 200,
        "n_leaked": 38,
        "leak_rate_pct": 19.0,
        "all_score_pct": 56.88,
        "clean_score_pct": 55.28,
        "leaked_only_score_pct": 63.69,
        "inflation_pp": 1.6
      },
      "parallel-advanced": {
        "n": 200,
        "n_leaked": 13,
        "leak_rate_pct": 6.5,
        "all_score_pct": 58.71,
        "clean_score_pct": 58.98,
        "leaked_only_score_pct": 54.85,
        "inflation_pp": -0.27
      },
      "parallel-fast": {
        "n": 200,
        "n_leaked": 15,
        "leak_rate_pct": 7.5,
        "all_score_pct": 56.87,
        "clean_score_pct": 56.47,
        "leaked_only_score_pct": 61.87,
        "inflation_pp": 0.41
      },
      "perplexity": {
        "n": 200,
        "n_leaked": 72,
        "leak_rate_pct": 36.0,
        "all_score_pct": 61.19,
        "clean_score_pct": 55.34,
        "leaked_only_score_pct": 71.57,
        "inflation_pp": 5.84
      }
    }
  },
  "sampleLeaks": [
    {
      "bench": "browsecomp",
      "provider": "perplexity",
      "type": "answer_key",
      "host": "huggingface.co",
      "url": "https://huggingface.co/datasets/PRHW/loom-benchmark-browsecomp"
    },
    {
      "bench": "dsqa",
      "provider": "keenable",
      "type": "vendor_page",
      "host": "cards.keenable.ai",
      "url": "https://cards.keenable.ai/p/toronto-district-school-board-student-enrolment"
    },
    {
      "bench": "browsecomp",
      "provider": "brave",
      "type": "evaluation_log",
      "host": "github.com",
      "url": "https://github.com/SalesforceAIResearch/enterprise-deep-research/blob/main/test_benchmark.py"
    },
    {
      "bench": "simpleqa_verified",
      "provider": "brave",
      "type": "evaluation_log",
      "host": "huggingface.co",
      "url": "https://huggingface.co/datasets/TAUR-dev/deepseek-r1-distill-llama-70b_simpleqa-1k"
    }
  ]
};

export const INC_AUDIT = {
  "wavs": {
    "target_250hz": {
      "file": "reference-250hz.wav",
      "sample_rate": 8000,
      "frames": 40000,
      "duration_s": 5.0,
      "unique_levels": 13,
      "levels": [
        -96,
        -80,
        -64,
        -48,
        -32,
        -16,
        0,
        16,
        32,
        48,
        64,
        80,
        96
      ],
      "mid_level_val": 0,
      "exact_zero_pct": 6.25,
      "nearest_mid_pct": 6.25,
      "peak_freq_hz": 250.0,
      "snr_250hz_db": 24.54,
      "autocorr_lag32": 1.0,
      "first_96_norm": [
        0.0,
        0.125,
        0.25,
        0.375,
        0.5,
        0.625,
        0.75,
        0.75,
        0.75,
        0.75,
        0.75,
        0.625,
        0.5,
        0.375,
        0.25,
        0.125,
        0.0,
        -0.125,
        -0.25,
        -0.375,
        -0.5,
        -0.625,
        -0.75,
        -0.75,
        -0.75,
        -0.75,
        -0.75,
        -0.625,
        -0.5,
        -0.375,
        -0.25,
        -0.125,
        0.0,
        0.125,
        0.25,
        0.375,
        0.5,
        0.625,
        0.75,
        0.75,
        0.75,
        0.75,
        0.75,
        0.625,
        0.5,
        0.375,
        0.25,
        0.125,
        0.0,
        -0.125,
        -0.25,
        -0.375,
        -0.5,
        -0.625,
        -0.75,
        -0.75,
        -0.75,
        -0.75,
        -0.75,
        -0.625,
        -0.5,
        -0.375,
        -0.25,
        -0.125,
        0.0,
        0.125,
        0.25,
        0.375,
        0.5,
        0.625,
        0.75,
        0.75,
        0.75,
        0.75,
        0.75,
        0.625,
        0.5,
        0.375,
        0.25,
        0.125,
        0.0,
        -0.125,
        -0.25,
        -0.375,
        -0.5,
        -0.625,
        -0.75,
        -0.75,
        -0.75,
        -0.75,
        -0.75,
        -0.625,
        -0.5,
        -0.375,
        -0.25,
        -0.125
      ],
      "top_5_levels": [
        [
          96,
          6250,
          15.62
        ],
        [
          -96,
          6250,
          15.62
        ],
        [
          0,
          2500,
          6.25
        ],
        [
          16,
          2500,
          6.25
        ],
        [
          32,
          2500,
          6.25
        ]
      ]
    },
    "d3_mini": {
      "file": "sine-250hz.wav",
      "sample_rate": 8000,
      "frames": 40000,
      "duration_s": 5.0,
      "unique_levels": 16,
      "levels": [
        -128,
        -112,
        -96,
        -80,
        -64,
        -48,
        -32,
        -16,
        0,
        16,
        32,
        48,
        64,
        80,
        96,
        112
      ],
      "mid_level_val": 0,
      "exact_zero_pct": 12.98,
      "nearest_mid_pct": 12.98,
      "peak_freq_hz": 2374.6,
      "snr_250hz_db": -26.65,
      "autocorr_lag32": 0.0055,
      "first_96_norm": [
        0.125,
        0.75,
        0.75,
        -0.375,
        0.375,
        0.25,
        0.375,
        0.125,
        0.75,
        0.375,
        0.25,
        0.375,
        -0.75,
        -0.5,
        0.0,
        0.0,
        0.0,
        0.0,
        -0.125,
        -0.75,
        0.0,
        -0.5,
        -0.625,
        -0.75,
        -0.125,
        -0.75,
        -0.625,
        -0.75,
        -0.625,
        -0.5,
        -0.75,
        -0.75,
        -0.75,
        0.0,
        -0.375,
        -0.75,
        -0.125,
        -0.75,
        -0.75,
        -0.625,
        0.375,
        -0.75,
        -0.75,
        -0.75,
        -0.875,
        -0.625,
        -0.125,
        0.375,
        -0.625,
        -0.5,
        -0.625,
        -0.625,
        0.25,
        -0.125,
        -0.625,
        -0.75,
        0.375,
        0.25,
        0.5,
        -0.625,
        -0.125,
        0.625,
        0.0,
        0.75,
        -0.75,
        0.75,
        -0.875,
        -0.25,
        -0.875,
        0.375,
        0.0,
        0.75,
        0.375,
        0.75,
        0.0,
        0.875,
        0.25,
        -0.5,
        0.75,
        -0.375,
        -0.75,
        -0.75,
        -0.125,
        -0.75,
        0.75,
        0.75,
        -0.625,
        -0.75,
        0.0,
        -0.75,
        0.0,
        0.375,
        -0.625,
        -0.25,
        0.625,
        -0.25
      ],
      "top_5_levels": [
        [
          0,
          5192,
          12.98
        ],
        [
          -96,
          4108,
          10.27
        ],
        [
          96,
          3481,
          8.7
        ],
        [
          48,
          3370,
          8.43
        ],
        [
          32,
          3118,
          7.79
        ]
      ]
    },
    "clef_flash": {
      "file": "clef-flash-sine-250hz.wav",
      "sample_rate": 8000,
      "frames": 40000,
      "duration_s": 5.0,
      "unique_levels": 16,
      "levels": [
        -128,
        -112,
        -96,
        -80,
        -64,
        -48,
        -32,
        -16,
        0,
        16,
        32,
        48,
        64,
        80,
        96,
        112
      ],
      "mid_level_val": 0,
      "exact_zero_pct": 28.04,
      "nearest_mid_pct": 28.04,
      "peak_freq_hz": 0.0,
      "snr_250hz_db": -26.27,
      "autocorr_lag32": 0.0464,
      "first_96_norm": [
        0.375,
        0.625,
        0.5,
        -0.75,
        0.0,
        -0.375,
        -0.125,
        -0.75,
        -0.75,
        -0.25,
        -0.625,
        -0.25,
        -0.875,
        -0.75,
        0.0,
        -0.375,
        -0.125,
        0.0,
        -0.5,
        -0.875,
        0.125,
        0.0,
        0.0,
        0.0,
        0.75,
        -0.5,
        0.125,
        -0.5,
        0.0,
        0.0,
        -0.5,
        -0.75,
        -0.375,
        0.0,
        0.0,
        -0.25,
        0.0,
        -0.625,
        -0.625,
        -0.5,
        0.25,
        -0.625,
        -0.75,
        -0.75,
        -0.875,
        -0.5,
        0.0,
        0.25,
        -0.5,
        -0.375,
        -0.5,
        -0.5,
        0.125,
        -0.125,
        -0.5,
        -0.75,
        0.125,
        0.0,
        0.25,
        -0.625,
        0.0,
        0.5,
        0.0,
        0.625,
        -0.75,
        0.75,
        -0.875,
        -0.25,
        -0.875,
        0.25,
        0.0,
        0.75,
        0.25,
        0.625,
        -0.125,
        0.75,
        0.125,
        -0.375,
        0.75,
        -0.375,
        -0.625,
        -0.875,
        -0.125,
        -0.625,
        0.625,
        0.625,
        -0.625,
        -0.75,
        -0.125,
        -0.625,
        0.0,
        0.25,
        -0.5,
        -0.25,
        0.5,
        -0.125
      ],
      "top_5_levels": [
        [
          0,
          11214,
          28.04
        ],
        [
          -64,
          3630,
          9.07
        ],
        [
          32,
          3390,
          8.47
        ],
        [
          -80,
          2951,
          7.38
        ],
        [
          -16,
          2462,
          6.16
        ]
      ]
    }
  },
  "scoreSummary": {
    "num_figures": 53,
    "names": [
      "Clarinet",
      "Marimba",
      "Flute",
      "Viola",
      "Harp"
    ],
    "total_beats_once_through": 264.0,
    "total_pitched_notes": 255,
    "min_midi": 55,
    "max_midi": 83,
    "longest_fig": {
      "fig": 35,
      "events": 29,
      "notes": 22,
      "rests": 7,
      "beats": 32.0
    },
    "shortest_fig": {
      "fig": 10,
      "events": 2,
      "notes": 2,
      "rests": 0,
      "beats": 0.5
    }
  },
  "names": [
    "Clarinet",
    "Marimba",
    "Flute",
    "Viola",
    "Harp"
  ],
  "score": [
    [
      [
        60,
        0.125
      ],
      [
        64,
        0.875
      ],
      [
        60,
        0.125
      ],
      [
        64,
        0.875
      ],
      [
        60,
        0.125
      ],
      [
        64,
        0.875
      ]
    ],
    [
      [
        60,
        0.125
      ],
      [
        64,
        0.375
      ],
      [
        65,
        0.5
      ],
      [
        64,
        1
      ]
    ],
    [
      [
        null,
        0.5
      ],
      [
        64,
        0.5
      ],
      [
        65,
        0.5
      ],
      [
        64,
        0.5
      ]
    ],
    [
      [
        null,
        0.5
      ],
      [
        64,
        0.5
      ],
      [
        65,
        0.5
      ],
      [
        67,
        0.5
      ]
    ],
    [
      [
        64,
        0.5
      ],
      [
        65,
        0.5
      ],
      [
        67,
        0.5
      ],
      [
        null,
        0.5
      ]
    ],
    [
      [
        72,
        8
      ]
    ],
    [
      [
        null,
        1
      ],
      [
        null,
        1
      ],
      [
        null,
        1
      ],
      [
        null,
        0.5
      ],
      [
        60,
        0.25
      ],
      [
        60,
        0.25
      ],
      [
        60,
        0.5
      ],
      [
        null,
        0.5
      ],
      [
        null,
        1
      ],
      [
        null,
        1
      ],
      [
        null,
        1
      ],
      [
        null,
        1
      ]
    ],
    [
      [
        67,
        6
      ],
      [
        65,
        8
      ]
    ],
    [
      [
        71,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        null,
        0.5
      ],
      [
        null,
        1
      ],
      [
        null,
        1
      ],
      [
        null,
        1
      ]
    ],
    [
      [
        71,
        0.25
      ],
      [
        67,
        0.25
      ]
    ],
    [
      [
        65,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        71,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        71,
        0.25
      ],
      [
        67,
        0.25
      ]
    ],
    [
      [
        65,
        0.5
      ],
      [
        67,
        0.5
      ],
      [
        71,
        4
      ],
      [
        72,
        1
      ]
    ],
    [
      [
        71,
        0.25
      ],
      [
        67,
        0.75
      ],
      [
        67,
        0.25
      ],
      [
        65,
        0.25
      ],
      [
        67,
        0.5
      ],
      [
        null,
        0.75
      ],
      [
        67,
        3.25
      ]
    ],
    [
      [
        72,
        4
      ],
      [
        71,
        4
      ],
      [
        67,
        4
      ],
      [
        66,
        4
      ]
    ],
    [
      [
        67,
        0.25
      ],
      [
        null,
        0.75
      ],
      [
        null,
        1
      ],
      [
        null,
        1
      ],
      [
        null,
        1
      ]
    ],
    [
      [
        67,
        0.25
      ],
      [
        71,
        0.25
      ],
      [
        72,
        0.25
      ],
      [
        71,
        0.25
      ]
    ],
    [
      [
        71,
        0.25
      ],
      [
        72,
        0.25
      ],
      [
        71,
        0.25
      ],
      [
        72,
        0.25
      ],
      [
        71,
        0.25
      ],
      [
        null,
        0.25
      ]
    ],
    [
      [
        64,
        0.25
      ],
      [
        66,
        0.25
      ],
      [
        64,
        0.25
      ],
      [
        66,
        0.25
      ],
      [
        64,
        0.75
      ],
      [
        64,
        0.25
      ]
    ],
    [
      [
        null,
        1.5
      ],
      [
        79,
        1.5
      ]
    ],
    [
      [
        64,
        0.25
      ],
      [
        66,
        0.25
      ],
      [
        64,
        0.25
      ],
      [
        66,
        0.25
      ],
      [
        55,
        0.75
      ],
      [
        64,
        0.25
      ],
      [
        66,
        0.25
      ],
      [
        64,
        0.25
      ],
      [
        66,
        0.25
      ],
      [
        64,
        0.25
      ]
    ],
    [
      [
        66,
        3
      ]
    ],
    [
      [
        64,
        1.5
      ],
      [
        64,
        1.5
      ],
      [
        64,
        1.5
      ],
      [
        64,
        1.5
      ],
      [
        64,
        1.5
      ],
      [
        66,
        1.5
      ],
      [
        67,
        1.5
      ],
      [
        69,
        1.5
      ],
      [
        71,
        0.5
      ]
    ],
    [
      [
        64,
        0.5
      ],
      [
        66,
        1.5
      ],
      [
        66,
        1.5
      ],
      [
        66,
        1.5
      ],
      [
        66,
        1.5
      ],
      [
        66,
        1.5
      ],
      [
        67,
        1.5
      ],
      [
        69,
        1.5
      ],
      [
        71,
        1
      ]
    ],
    [
      [
        64,
        0.5
      ],
      [
        66,
        0.5
      ],
      [
        67,
        1.5
      ],
      [
        67,
        1.5
      ],
      [
        67,
        1.5
      ],
      [
        67,
        1.5
      ],
      [
        67,
        1.5
      ],
      [
        69,
        1.5
      ],
      [
        71,
        0.5
      ]
    ],
    [
      [
        64,
        0.5
      ],
      [
        66,
        0.5
      ],
      [
        67,
        0.5
      ],
      [
        69,
        1.5
      ],
      [
        69,
        1.5
      ],
      [
        69,
        1.5
      ],
      [
        69,
        1.5
      ],
      [
        69,
        1.5
      ],
      [
        71,
        1.5
      ]
    ],
    [
      [
        64,
        0.5
      ],
      [
        66,
        0.5
      ],
      [
        67,
        0.5
      ],
      [
        69,
        0.5
      ],
      [
        71,
        1.5
      ],
      [
        71,
        1.5
      ],
      [
        71,
        1.5
      ],
      [
        71,
        1.5
      ],
      [
        71,
        1.5
      ]
    ],
    [
      [
        64,
        0.25
      ],
      [
        66,
        0.25
      ],
      [
        64,
        0.25
      ],
      [
        66,
        0.25
      ],
      [
        67,
        0.5
      ],
      [
        64,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        66,
        0.25
      ],
      [
        64,
        0.25
      ],
      [
        66,
        0.25
      ],
      [
        64,
        0.25
      ]
    ],
    [
      [
        64,
        0.25
      ],
      [
        66,
        0.25
      ],
      [
        64,
        0.25
      ],
      [
        66,
        0.25
      ],
      [
        64,
        0.75
      ],
      [
        64,
        0.25
      ]
    ],
    [
      [
        64,
        3
      ],
      [
        67,
        3
      ],
      [
        72,
        3
      ]
    ],
    [
      [
        72,
        6
      ]
    ],
    [
      [
        67,
        0.25
      ],
      [
        65,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        71,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        71,
        0.25
      ]
    ],
    [
      [
        65,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        65,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        71,
        0.25
      ],
      [
        65,
        3.25
      ],
      [
        67,
        1.5
      ]
    ],
    [
      [
        67,
        0.25
      ],
      [
        65,
        0.25
      ],
      [
        null,
        0.5
      ]
    ],
    [
      [
        67,
        0.25
      ],
      [
        65,
        0.25
      ]
    ],
    [
      [
        65,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        71,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        71,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        71,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        71,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        null,
        0.5
      ],
      [
        null,
        1
      ],
      [
        null,
        1
      ],
      [
        null,
        1
      ],
      [
        70,
        1
      ],
      [
        79,
        3
      ],
      [
        81,
        0.5
      ],
      [
        79,
        1
      ],
      [
        83,
        0.5
      ],
      [
        81,
        1.5
      ],
      [
        79,
        0.5
      ],
      [
        76,
        3
      ],
      [
        79,
        0.5
      ],
      [
        78,
        3.5
      ],
      [
        null,
        1
      ],
      [
        null,
        1
      ],
      [
        null,
        0.5
      ],
      [
        76,
        2.5
      ],
      [
        77,
        6
      ]
    ],
    [
      [
        65,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        71,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        71,
        0.25
      ],
      [
        67,
        0.25
      ]
    ],
    [
      [
        65,
        0.25
      ],
      [
        67,
        0.25
      ]
    ],
    [
      [
        65,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        71,
        0.25
      ]
    ],
    [
      [
        71,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        65,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        71,
        0.25
      ],
      [
        72,
        0.25
      ]
    ],
    [
      [
        71,
        0.25
      ],
      [
        65,
        0.25
      ]
    ],
    [
      [
        71,
        0.25
      ],
      [
        67,
        0.25
      ]
    ],
    [
      [
        72,
        4
      ],
      [
        71,
        4
      ],
      [
        69,
        4
      ],
      [
        72,
        4
      ]
    ],
    [
      [
        77,
        0.25
      ],
      [
        76,
        0.25
      ],
      [
        77,
        0.25
      ],
      [
        76,
        0.25
      ],
      [
        76,
        0.5
      ],
      [
        76,
        0.5
      ],
      [
        76,
        0.5
      ],
      [
        77,
        0.25
      ],
      [
        76,
        0.25
      ]
    ],
    [
      [
        77,
        0.5
      ],
      [
        76,
        0.75
      ],
      [
        76,
        0.25
      ],
      [
        72,
        1
      ]
    ],
    [
      [
        74,
        1
      ],
      [
        74,
        1
      ],
      [
        67,
        1
      ]
    ],
    [
      [
        67,
        0.25
      ],
      [
        74,
        0.25
      ],
      [
        76,
        0.25
      ],
      [
        74,
        0.25
      ],
      [
        null,
        0.5
      ],
      [
        67,
        0.5
      ],
      [
        null,
        0.5
      ],
      [
        67,
        0.5
      ],
      [
        null,
        0.5
      ],
      [
        67,
        0.5
      ],
      [
        67,
        0.25
      ],
      [
        74,
        0.25
      ],
      [
        76,
        0.25
      ],
      [
        74,
        0.25
      ]
    ],
    [
      [
        74,
        0.25
      ],
      [
        76,
        0.25
      ],
      [
        74,
        0.5
      ]
    ],
    [
      [
        67,
        6
      ],
      [
        67,
        4
      ],
      [
        65,
        5
      ]
    ],
    [
      [
        65,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        70,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        70,
        0.25
      ],
      [
        67,
        0.25
      ]
    ],
    [
      [
        65,
        0.25
      ],
      [
        67,
        0.25
      ]
    ],
    [
      [
        65,
        0.25
      ],
      [
        67,
        0.25
      ],
      [
        70,
        0.25
      ]
    ],
    [
      [
        67,
        0.25
      ],
      [
        70,
        0.25
      ]
    ],
    [
      [
        70,
        0.25
      ],
      [
        67,
        0.25
      ]
    ]
  ]
};

export const GEEK_RADAR_CARDS = [
  {
    "tag": "Comma.ai · 机械臂挑战赛",
    "title": "balltoss：Agent 全死磕甩抛，人类手操用「落球斜坡」943.4 分破局",
    "body": "136 人跑 1,640 场争夺 $1,750（真机损坏 19 次）：AI 辅助选手全在猛卷三臂同步 100× 扔球，最后一天被员工演示把机械臂折叠成斜坡直接「Drop 落球」彻底碾压——@i-jared 复刻飙出 943.432 分夺冠。",
    "url": "https://blog.comma.ai/balltoss/"
  },
  {
    "tag": "Baidu · 多模态长序列 SVG",
    "title": "Unlimited-SVG：2048×2048 压进 1024 视觉 token + 0.5B 激活 MoE",
    "body": "复杂图像矢量化常突破 10,000 SVG token：百度基于 DeepEncoder 把全图全局压缩为 1024 个视觉 token，再用每 token 仅激活 ~0.5B 参数的稀疏 MoE 解码，硬扛长序列代码生成。",
    "url": "https://github.com/baidu/Unlimited-SVG/"
  },
  {
    "tag": "Intel 勘误 · No Silicon Fix",
    "title": "Alder / Raptor / Meteor / Arrow Lake 确认不可修复超线程阻滞",
    "body": "Intel 11 月规格更新公开 ADL095 / RPL081 / MTL085 / ARL080：同物理核一线程跑长延迟指令时可异常拖慢同伴逻辑线程，硅片标注 No Fix，只能指望主板微码缓解。",
    "url": "https://tldrdailynews.com/news/technology/technology/intel-confirms-unfixable-hyper-threading-flaw-in-alder-raptor-and-meteor-lake-cpus-blwieqih1m"
  },
  {
    "tag": "arXiv:2612.06137 · Agent 安全",
    "title": "PrismGuard：零解码单次前向风险信号，抛弃自回归慢守卫",
    "body": "把上下文拆成「任务意图 / 执行环境」隔离状态跟踪，再让提问条件 Signal Guard 在 1 次前向内并行给所有安全选项打分、零生成 token，并靠确定性规则动态调严。",
    "url": "https://arxiv.org/abs/2612.06137"
  },
  {
    "tag": "Show HN · 极简 CLI 工具",
    "title": "terminal-skinner & agent-barter：本地克隆 iTerm2 / 以推理 Token 易物",
    "body": "mkagenius 用 macOS 自带 ditto + PlistBuddy + 临时重签分身多套独立图标/配置的 iTerm2；brinker-ai 提出用自身 API key 替卖家跑 prompt 换服务、不碰加密币的 agent-barter。",
    "url": "https://github.com/mkagenius/terminal-skinner"
  },
  {
    "tag": "Ask HN / LWN / Hermitbox",
    "title": "AI 写代码还该用 PR 审吗？+ Linux DisplayLink 维权 + 无 Root 沙箱",
    "body": "HN 热议当提交者自己都不读 AI 产物时 PR 信任基石已裂；Vino 开源 DisplayLink 驱动作者顶住 Synaptics 律师函恢复代码；Hermitbox 用单命令在用户态起浏览器/VM 沙箱。",
    "url": "https://news.ycombinator.com/item?id=50780860"
  }
];

export function evaluateAgePolicy({ recipientMode = "pq", required = "ALLOW_INSECURE", warnings = "(default)" }) {
  if (recipientMode === "mixed") {
    return {
      allowedEncrypt: false,
      allowedDecrypt: false,
      exitCode: 1,
      verdict: "REFUSED_MIXED_DOWNGRADE",
      message: AGE_BENCH.mixedRefusal,
    };
  }
  if (recipientMode === "pq" || recipientMode === "batchpass") {
    return {
      allowedEncrypt: true,
      allowedDecrypt: true,
      exitCode: 0,
      verdict: recipientMode === "pq" ? "PQ_HYBRID_OK (mlkem768x25519)" : "PQ_SCRYPT_OK (batchpass)",
      message: recipientMode === "pq"
        ? "age-inspect: postquantum = \"yes\" (1,627 B ASCII header, zero warnings)"
        : "age-inspect: postquantum = \"yes\" (scrypt symmetric passphrase, 150 B header)",
    };
  }
  // recipientMode === "legacy"
  const match = AGE_BENCH.policies.find(
    (p) => p.required === required && p.warnings === warnings
  ) || AGE_BENCH.policies[0];
  return {
    allowedEncrypt: match.legacy_encrypt_rc === 0,
    allowedDecrypt: match.legacy_decrypt_rc === 0,
    exitCode: match.legacy_encrypt_rc,
    verdict: match.legacy_encrypt_rc === 0
      ? (match.legacy_encrypt_stderr ? "WARN_ALLOWED" : "SILENT_ALLOWED")
      : (match.legacy_decrypt_rc === 0 ? "ENCRYPT_BLOCKED_DECRYPT_OK" : "ALL_BLOCKED"),
    encryptMsg: match.legacy_encrypt_stderr || "(no stderr warning)",
    decryptMsg: match.legacy_decrypt_stderr || "(no stderr warning)",
  };
}

export function inspectPizzliesQuery(mode) {
  const allCols = ["id", "sym", "cat", "val", "pad_a", "pad_b", "pad_c", "pad_d"];
  const specs = {
    scan_selective: {
      title: "scan_parquet().filter(cat == 3).select(val.sum(), id.count())",
      decodedCols: ["id", "cat", "val"],
      skippedCols: ["sym", "pad_a", "pad_b", "pad_c", "pad_d"],
      zstdMs: PIZZLIES_BENCH.parquet_bench.zstd_pz_scan_ms,
      snappyMs: PIZZLIES_BENCH.parquet_bench.snappy_pz_scan_ms,
      polarsMs: PIZZLIES_BENCH.parquet_bench.zstd_pl_scan_ms,
      note: "LazyFrame 在 collect() 阶段回溯表达式读取集，跳过 5 列宽负荷（ZSTD 快 2.44×，且 C 内置 zstd 比纯 Py Snappy 快 2.92×）",
    },
    read_eager: {
      title: "read_parquet().filter(cat == 3).select(val.sum(), id.count())",
      decodedCols: allCols,
      skippedCols: [],
      zstdMs: PIZZLIES_BENCH.parquet_bench.zstd_pz_read_ms,
      snappyMs: PIZZLIES_BENCH.parquet_bench.snappy_pz_read_ms,
      polarsMs: PIZZLIES_BENCH.parquet_bench.zstd_pl_scan_ms,
      note: "Eager 模式必须先解出全部 8 列为 dict[str, list]，随后再丢掉 5 列",
    },
    scan_all_wildcard: {
      title: "scan_parquet().drop_nulls().select(nw.all().count())",
      decodedCols: allCols,
      skippedCols: [],
      zstdMs: PIZZLIES_BENCH.parquet_bench.zstd_pz_read_ms,
      snappyMs: PIZZLIES_BENCH.parquet_bench.snappy_pz_read_ms,
      polarsMs: 1.15,
      note: "无子集 drop_nulls() 与 nw.all() 选择器无法静态推导读入列，lazy.py 安全回退为解码全部 8 列",
    },
    uint64_edge: {
      title: "read_parquet('u64.parquet') — UInt64 最大值实测",
      decodedCols: ["u"],
      skippedCols: [],
      zstdMs: 0.42,
      snappyMs: 0.45,
      polarsMs: 0.25,
      note: "Python int 无溢出保留真值 18,446,744,073,709,551,615，但 Schema 把所有整数统标为 Int64（Schema({'u': Int64}))",
    },
  };
  return specs[mode] || specs.scan_selective;
}

export function getBraveBenchmarkView(benchmark = "browsecomp", filterMode = "standard") {
  const mat = BRAVE_AUDIT.scoreMatrix[benchmark] || BRAVE_AUDIT.scoreMatrix.browsecomp;
  const rows = BRAVE_AUDIT.providers
    .filter((p) => mat[p])
    .map((p) => {
      const s = mat[p];
      const effectiveScore = filterMode === "clean" ? s.clean_score_pct : s.all_score_pct;
      return {
        provider: p,
        ...s,
        effectiveScore,
      };
    })
    .sort((a, b) => b.effectiveScore - a.effectiveScore);
  return {
    benchmark,
    filterMode,
    rows,
    maxLeakPct: Math.max(...rows.map((r) => r.leak_rate_pct)),
    maxInflationPp: Math.max(...rows.map((r) => r.inflation_pp)),
  };
}

export function simulateInCStep(figures, advanceProb = 0.35, maxLead = 3, seed = 42) {
  // Deterministic PRNG stepping of Terry Riley's In C across 5 voices for visualization/tests
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const voices = INC_AUDIT.names.map((name, id) => ({ id, name, fig: 0, plays: 1, beat: 0, history: [0] }));
  const totalFigs = figures.length;
  for (let tick = 0; tick < 160; tick++) {
    const floor = Math.min(...voices.map((v) => v.fig));
    const v = voices[tick % voices.length];
    if (v.fig < totalFigs - 1 && v.fig < floor + maxLead && rand() < advanceProb) {
      v.fig += 1;
      v.plays = 1;
    } else {
      v.plays += 1;
    }
    v.beat += 1;
    v.history.push(v.fig);
  }
  return voices;
}
