(function (root) {
  const WAX_DATA = {
  "wasmoo_summary": {
    "files": 46,
    "wat_lines": 25788,
    "wax_lines": 20158,
    "wasm_bytes": 177380,
    "compile_ok": 46,
    "roundtrip_ok": 46,
    "flags": "-D wasi=false -D effects=cps -D ocaml_version=5.3.0 -D oxcaml=false -D js_string_builtins=false",
    "wax_version": "0.3.1~dev"
  },
  "wasmoo": [
    {
      "name": "array",
      "wat_lines": 494,
      "wax_lines": 403,
      "saved_lines": 91,
      "pct": 18.4,
      "wasm_bytes": 4031,
      "has_cond": false,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "backtrace",
      "wat_lines": 82,
      "wax_lines": 93,
      "saved_lines": -11,
      "pct": -13.4,
      "wasm_bytes": 1097,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "bigarray",
      "wat_lines": 3195,
      "wax_lines": 2207,
      "saved_lines": 988,
      "pct": 30.9,
      "wasm_bytes": 19976,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "bigstring",
      "wat_lines": 626,
      "wax_lines": 438,
      "saved_lines": 188,
      "pct": 30.0,
      "wasm_bytes": 4735,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "blake2",
      "wat_lines": 177,
      "wax_lines": 139,
      "saved_lines": 38,
      "pct": 21.5,
      "wasm_bytes": 1491,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "compare",
      "wat_lines": 613,
      "wax_lines": 487,
      "saved_lines": 126,
      "pct": 20.6,
      "wasm_bytes": 4354,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "custom",
      "wat_lines": 154,
      "wax_lines": 134,
      "saved_lines": 20,
      "pct": 13.0,
      "wasm_bytes": 1539,
      "has_cond": false,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "domain",
      "wat_lines": 426,
      "wax_lines": 346,
      "saved_lines": 80,
      "pct": 18.8,
      "wasm_bytes": 4003,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "dynlink",
      "wat_lines": 108,
      "wax_lines": 104,
      "saved_lines": 4,
      "pct": 3.7,
      "wasm_bytes": 1040,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "effect-native",
      "wat_lines": 313,
      "wax_lines": 236,
      "saved_lines": 77,
      "pct": 24.6,
      "wasm_bytes": 8,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": true
    },
    {
      "name": "effect",
      "wat_lines": 975,
      "wax_lines": 738,
      "saved_lines": 237,
      "pct": 24.3,
      "wasm_bytes": 4507,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "fail",
      "wat_lines": 129,
      "wax_lines": 126,
      "saved_lines": 3,
      "pct": 2.3,
      "wasm_bytes": 1557,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "float",
      "wat_lines": 1290,
      "wax_lines": 923,
      "saved_lines": 367,
      "pct": 28.4,
      "wasm_bytes": 7388,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "float32",
      "wat_lines": 335,
      "wax_lines": 339,
      "saved_lines": -4,
      "pct": -1.2,
      "wasm_bytes": 4113,
      "has_cond": false,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "fs",
      "wat_lines": 891,
      "wax_lines": 770,
      "saved_lines": 121,
      "pct": 13.6,
      "wasm_bytes": 2391,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "gc",
      "wat_lines": 193,
      "wax_lines": 261,
      "saved_lines": -68,
      "pct": -35.2,
      "wasm_bytes": 2068,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "graphics",
      "wat_lines": 554,
      "wax_lines": 481,
      "saved_lines": 73,
      "pct": 13.2,
      "wasm_bytes": 6913,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "hash",
      "wat_lines": 376,
      "wax_lines": 262,
      "saved_lines": 114,
      "pct": 30.3,
      "wasm_bytes": 2627,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "int32",
      "wat_lines": 178,
      "wax_lines": 166,
      "saved_lines": 12,
      "pct": 6.7,
      "wasm_bytes": 2081,
      "has_cond": false,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "int64",
      "wat_lines": 329,
      "wax_lines": 282,
      "saved_lines": 47,
      "pct": 14.3,
      "wasm_bytes": 2945,
      "has_cond": false,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "ints",
      "wat_lines": 395,
      "wax_lines": 350,
      "saved_lines": 45,
      "pct": 11.4,
      "wasm_bytes": 2859,
      "has_cond": false,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "io",
      "wat_lines": 1652,
      "wax_lines": 1270,
      "saved_lines": 382,
      "pct": 23.1,
      "wasm_bytes": 9931,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "jslib",
      "wat_lines": 719,
      "wax_lines": 579,
      "saved_lines": 140,
      "pct": 19.5,
      "wasm_bytes": 7493,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "jslib_js_of_ocaml",
      "wat_lines": 56,
      "wax_lines": 56,
      "saved_lines": 0,
      "pct": 0.0,
      "wasm_bytes": 655,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "jsstring",
      "wat_lines": 296,
      "wax_lines": 209,
      "saved_lines": 87,
      "pct": 29.4,
      "wasm_bytes": 2318,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "lexing",
      "wat_lines": 395,
      "wax_lines": 224,
      "saved_lines": 171,
      "pct": 43.3,
      "wasm_bytes": 2493,
      "has_cond": false,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "marshal",
      "wat_lines": 1630,
      "wax_lines": 1230,
      "saved_lines": 400,
      "pct": 24.5,
      "wasm_bytes": 13710,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "md5",
      "wat_lines": 551,
      "wax_lines": 244,
      "saved_lines": 307,
      "pct": 55.7,
      "wasm_bytes": 3644,
      "has_cond": false,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "nat",
      "wat_lines": 852,
      "wax_lines": 644,
      "saved_lines": 208,
      "pct": 24.4,
      "wasm_bytes": 6779,
      "has_cond": false,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "obj",
      "wat_lines": 623,
      "wax_lines": 495,
      "saved_lines": 128,
      "pct": 20.5,
      "wasm_bytes": 5885,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "parsing",
      "wat_lines": 669,
      "wax_lines": 429,
      "saved_lines": 240,
      "pct": 35.9,
      "wasm_bytes": 4495,
      "has_cond": false,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "printexc",
      "wat_lines": 161,
      "wax_lines": 116,
      "saved_lines": 45,
      "pct": 28.0,
      "wasm_bytes": 1016,
      "has_cond": false,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "prng",
      "wat_lines": 80,
      "wax_lines": 56,
      "saved_lines": 24,
      "pct": 30.0,
      "wasm_bytes": 479,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "promise",
      "wat_lines": 42,
      "wax_lines": 44,
      "saved_lines": -2,
      "pct": -4.8,
      "wasm_bytes": 353,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "runtime_events",
      "wat_lines": 84,
      "wax_lines": 87,
      "saved_lines": -3,
      "pct": -3.6,
      "wasm_bytes": 977,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "stdlib",
      "wat_lines": 532,
      "wax_lines": 395,
      "saved_lines": 137,
      "pct": 25.8,
      "wasm_bytes": 3727,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "str",
      "wat_lines": 721,
      "wax_lines": 480,
      "saved_lines": 241,
      "pct": 33.4,
      "wasm_bytes": 4249,
      "has_cond": false,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "string",
      "wat_lines": 460,
      "wax_lines": 298,
      "saved_lines": 162,
      "pct": 35.2,
      "wasm_bytes": 3694,
      "has_cond": false,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "sync",
      "wat_lines": 138,
      "wax_lines": 131,
      "saved_lines": 7,
      "pct": 5.1,
      "wasm_bytes": 1448,
      "has_cond": false,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "sys",
      "wat_lines": 554,
      "wax_lines": 506,
      "saved_lines": 48,
      "pct": 8.7,
      "wasm_bytes": 3633,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "toplevel",
      "wat_lines": 304,
      "wax_lines": 248,
      "saved_lines": 56,
      "pct": 18.4,
      "wasm_bytes": 2357,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "unix",
      "wat_lines": 2668,
      "wax_lines": 2450,
      "saved_lines": 218,
      "pct": 8.2,
      "wasm_bytes": 11757,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "wasi_errors",
      "wat_lines": 86,
      "wax_lines": 86,
      "saved_lines": 0,
      "pct": 0.0,
      "wasm_bytes": 8,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": true
    },
    {
      "name": "wasi_memory",
      "wat_lines": 99,
      "wax_lines": 87,
      "saved_lines": 12,
      "pct": 12.1,
      "wasm_bytes": 8,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": true
    },
    {
      "name": "weak",
      "wat_lines": 388,
      "wax_lines": 326,
      "saved_lines": 62,
      "pct": 16.0,
      "wasm_bytes": 2846,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    },
    {
      "name": "zstd",
      "wat_lines": 195,
      "wax_lines": 183,
      "saved_lines": 12,
      "pct": 6.2,
      "wasm_bytes": 1702,
      "has_cond": true,
      "compile_ok": true,
      "roundtrip_ok": true,
      "rt_exact_wat": false
    }
  ],
  "presets": [
    {
      "id": "list_sum",
      "title": "WasmGC Linked List (sum)",
      "badge": "struct + null + while is",
      "desc": "递归 WasmGC 结构体链表与非空流类型收窄 (while l is &list)",
      "wax": "type list = { value: i32, next: &?list };\n\n#[export = \"make_node\"]\nfn make_node(v: i32, next: &?list) -> &list {\n    { value: v, next: next };\n}\n\n#[export = \"sum\"]\nfn sum(l: &?list) -> i32 {\n    let total: i32 = 0;\n    while l is &list {\n        total += l.value;\n        l = l.next;\n    }\n    total;\n}",
      "runner": {
        "fn": "sum",
        "label": "构造 WasmGC 链表 [10, 20, 30, 42] 并调用 sum(head)",
        "argsDesc": "head = make_node(10, make_node(20, make_node(30, make_node(42, null))))"
      }
    },
    {
      "id": "caml_string_equal",
      "title": "OCaml caml_string_equal",
      "badge": "array [mut i8] + ref.eq + : (i += 1)",
      "desc": "出自 wasm_of_ocaml 真实运行库 string.wat (460行→298行)",
      "wax": "type bytes = [mut i8];\n\n#[export = \"make_bytes\"]\nfn make_bytes(a: i32, b: i32, c: i32) -> &bytes {\n    [a, b, c];\n}\n\n#[export = \"bytes_equal\"]\nfn bytes_equal(p1: &eq, p2: &eq) -> i32 {\n    if p1 == p2 {\n        return 1;\n    }\n    let s1 = p1 as &bytes;\n    let s2 = p2 as &bytes;\n    let len = s1.length();\n    if len != s2.length() {\n        return 0;\n    }\n    let i = 0;\n    while i <s len : (i += 1) {\n        if s1[i] as i32_u != s2[i] as i32_u {\n            return 0;\n        }\n    }\n    1;\n}\n\n#[export = \"bytes_ptr_ne\"]\nfn bytes_ptr_ne(p1: &eq, p2: &eq) -> i32 {\n    if p1 != p2 {\n        return 1;\n    }\n    0;\n}",
      "runner": {
        "fn": "bytes_equal",
        "label": "实机比较 WasmGC [mut i8] 数组 \"cat\" vs \"cat\" 与 \"cow\"",
        "argsDesc": "make_bytes(99,97,116) vs (99,97,116) & (99,111,119)"
      }
    },
    {
      "id": "expr_match",
      "title": "Open Subtypes & match Ladder",
      "badge": "open struct + br_on_cast",
      "desc": "WasmGC 开放子类型继承 (..) 与 match 多路类型梯子反编译",
      "wax": "type expr = open { kind: i32 };\ntype lit : expr = { .., val: i32 };\ntype add : expr = { .., left: &expr, right: &expr };\n\n#[export = \"make_lit\"]\nfn make_lit(v: i32) -> &lit {\n    { kind: 1, val: v };\n}\n\n#[export = \"make_add\"]\nfn make_add(l: &expr, r: &expr) -> &add {\n    { kind: 2, left: l, right: r };\n}\n\n#[export = \"eval_expr\"]\nfn eval_expr(e: &?expr) -> i32 {\n    match e {\n        null => { return 0; }\n        l: &lit => { return l.val; }\n        a: &add => { return eval_expr(a.left) + eval_expr(a.right); }\n        _ => { return e.kind; }\n    }\n}",
      "runner": {
        "fn": "eval_expr",
        "label": "构造 AST Add(Lit(19), Add(Lit(20), Lit(3))) 并求值",
        "argsDesc": "eval_expr(make_add(make_lit(19), make_add(make_lit(20), make_lit(3))))"
      }
    },
    {
      "id": "tail_i31",
      "title": "Tail Calls & 31-bit i31ref",
      "badge": "become return_call + ref.i31",
      "desc": "Wasm 3.0 尾调用 (become -> return_call) 与零堆分配 31 位整数装箱",
      "wax": "#[export = \"fact_tail\"]\nfn fact_tail(n: i32, acc: i32) -> i32 {\n    if n <=s 1 {\n        return acc;\n    }\n    become fact_tail(n - 1, acc * n);\n}\n\n#[export = \"tag_i31\"]\nfn tag_i31(x: i32) -> &eq {\n    x as &i31;\n}\n\n#[export = \"untag_i31\"]\nfn untag_i31(x: &eq) -> i32 {\n    (x as &i31) as i32_s;\n}",
      "runner": {
        "fn": "fact_tail",
        "label": "尾递归计算 fact_tail(10, 1) 与 ref.i31(-7) 拆装箱",
        "argsDesc": "fact_tail(10, 1) -> 3628800, untag_i31(tag_i31(-7)) -> -7"
      }
    },
    {
      "id": "type_error_demo",
      "title": "Type Error Diagnostic",
      "badge": "compile error check",
      "desc": "展示 Wax 编译前静态类型检查与源码精准下划线定位",
      "wax": "#[export = \"add\"]\nfn add(x: i32, y: f64) -> i32 {\n    x + y;\n}",
      "runner": {
        "fn": "add",
        "label": "触发类型检查器拦截 i32 + f64",
        "argsDesc": "Error: This operator cannot be applied to operands of types i32 and f64."
      }
    }
  ],
  "branch_hint_bug": {
    "wat_single": "(@metadata.code.branch_hint \"\\00\")\n(if (result i32) (local.get 0)\n  (then (i32.const 1))\n  (else (i32.const 2)))",
    "wat_nested": "(module\n (func $f (export \"f\") (param $x i32) (result i32)\n  (@metadata.code.branch_hint \"\\01\")\n  (if (result i32)\n    (@metadata.code.branch_hint \"\\01\")\n    (if (result i32) (local.get $x)\n      (then (i32.const 1)) (else (i32.const 2)))\n    (then (i32.const 1))\n    (else (i32.const 2)))))",
    "bytes": [
      {
        "offset": 0,
        "hex": "00",
        "asm": "0 local blocks",
        "note": "函数体局部声明数 = 0"
      },
      {
        "offset": 1,
        "hex": "20 00",
        "asm": "local.get 0",
        "note": "wasm-tools 1.254.0 误把外层/内层两个 hint 都绑在这里！"
      },
      {
        "offset": 3,
        "hex": "04 7f",
        "asm": "if (result i32)  # inner",
        "note": "wax & binaryen 正确绑定内层 if 分支 (offset 3)"
      },
      {
        "offset": 5,
        "hex": "41 01",
        "asm": "i32.const 1",
        "note": "then 分支"
      },
      {
        "offset": 7,
        "hex": "05",
        "asm": "else",
        "note": "else 分支"
      },
      {
        "offset": 8,
        "hex": "41 02",
        "asm": "i32.const 2",
        "note": "else 值"
      },
      {
        "offset": 10,
        "hex": "0b",
        "asm": "end",
        "note": "内层 if 结束"
      },
      {
        "offset": 11,
        "hex": "04 7f",
        "asm": "if (result i32)  # outer",
        "note": "wax & binaryen 正确绑定外层 if 分支 (offset 11)"
      },
      {
        "offset": 13,
        "hex": "41 01",
        "asm": "i32.const 1",
        "note": "outer then"
      },
      {
        "offset": 15,
        "hex": "05",
        "asm": "else",
        "note": "outer else"
      },
      {
        "offset": 16,
        "hex": "41 02",
        "asm": "i32.const 2",
        "note": "outer else 值"
      },
      {
        "offset": 18,
        "hex": "0b",
        "asm": "end",
        "note": "外层 if 结束"
      },
      {
        "offset": 19,
        "hex": "0b",
        "asm": "end",
        "note": "函数结束"
      }
    ]
  },
  "string_wat_head": ";; Wasm_of_ocaml runtime support\n;; http://www.ocsigen.org/js_of_ocaml/\n;;\n;; This program is free software; you can redistribute it and/or modify\n;; it under the terms of the GNU Lesser General Public License as published by\n;; the Free Software Foundation, with linking exception;\n;; either version 2.1 of the License, or (at your option) any later version.\n;;\n;; This program is distributed in the hope that it will be useful,\n;; but WITHOUT ANY WARRANTY; without even the implied warranty of\n;; MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the\n;; GNU Lesser General Public License for more details.\n;;\n;; You should have received a copy of the GNU Lesser General Public License\n;; along with this program; if not, write to the Free Software\n;; Foundation, Inc., 59 Temple Place - Suite 330, Boston, MA 02111-1307, USA.\n\n(module\n   (import \"fail\" \"caml_bound_error\" (func $caml_bound_error))\n   (import \"fail\" \"caml_invalid_argument\"\n      (func $caml_invalid_argument (param $arg (ref eq))))\n\n   (type $bytes (array (mut i8)))\n\n   (export \"caml_bytes_equal\" (func $caml_string_equal))\n   (func $caml_string_equal (export \"caml_string_equal\")\n      (param $p1 (ref eq)) (param $p2 (ref eq)) (result (ref eq))\n      (local $s1 (ref $bytes)) (local $s2 (ref $bytes))\n      (local $len i32) (local $i i32)\n      (if (ref.eq (local.get $p1) (local.get $p2))\n         (then (return (ref.i31 (i32.const 1)))))\n      (local.set $s1 (ref.cast (ref $bytes) (local.get $p1)))\n      (local.set $s2 (ref.cast (ref $bytes) (local.get $p2)))\n      (local.set $len (array.len (local.get $s1)))\n      (if (i32.ne (local.get $len) (array.len (local.get $s2)))\n         (then (return (ref.i31 (i32.const 0)))))\n      (local.set $i (i32.const 0))\n      (loop $loop\n         (if (i32.lt_s (local.get $i) (local.get $len))\n            (then\n               (if (i32.ne (array.get_u $bytes (local.get $s1) (local.get $i))\n                           (array.get_u $bytes (local.get $s2) (local.get $i)))\n                  (then (return (ref.i31 (i32.const 0)))))\n               (local.set $i (i32.add (local.get $i) (i32.const 1)))\n               (br $loop))))\n      (ref.i31 (i32.const 1)))",
  "string_wax_head": "// Wasm_of_ocaml runtime support\n// http://www.ocsigen.org/js_of_ocaml/\n//\n// This program is free software; you can redistribute it and/or modify\n// it under the terms of the GNU Lesser General Public License as published by\n// the Free Software Foundation, with linking exception;\n// either version 2.1 of the License, or (at your option) any later version.\n//\n// This program is distributed in the hope that it will be useful,\n// but WITHOUT ANY WARRANTY; without even the implied warranty of\n// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the\n// GNU Lesser General Public License for more details.\n//\n// You should have received a copy of the GNU Lesser General Public License\n// along with this program; if not, write to the Free Software\n// Foundation, Inc., 59 Temple Place - Suite 330, Boston, MA 02111-1307, USA.\n\nimport \"fail\" {\n    fn caml_bound_error();\n    fn caml_invalid_argument(arg: &eq);\n}\n\ntype bytes = [mut i8];\n\n#[export]\n#[export = \"caml_bytes_equal\"]\nfn caml_string_equal(p1: &eq, p2: &eq) -> &eq {\n    if p1 == p2 {\n        return 1 as &i31;\n    }\n    let s1 = p1 as &bytes;\n    let s2 = p2 as &bytes;\n    let len = s1.length();\n    if len != s2.length() {\n        return 0 as &i31;\n    }\n    let i = 0;\n    while i <s len : (i += 1) {\n        if s1[i] as i32_u != s2[i] as i32_u {\n            return 0 as &i31;\n        }\n    }\n    1 as &i31;\n}",
  "roundtrip_divergences": [
    {
      "id": 1,
      "title": "Locals & Names 重编号",
      "faithful_keeps": false,
      "detail": "局部变量声明顺序重排、名称写入 name section，语义完全等价。"
    },
    {
      "id": 2,
      "title": "eq + eqz 融合为 !=",
      "faithful_keeps": true,
      "detail": "t.eq 后紧跟 i32.eqz 默认折叠为 a != b (重编译为单一 t.ne)；开启 --faithful 保留 !(a == b)。"
    },
    {
      "id": 3,
      "title": "扁平 br_on_cast_fail → match 梯子",
      "faithful_keeps": true,
      "detail": "手写 WasmGC 常用的扁平 br_on_cast_fail 链被恢复为 match，重编译输出嵌套 br_on_cast 梯子；--faithful 保留扁平链。"
    },
    {
      "id": 4,
      "title": "空洞 _ 上冗余 ref.cast 擦除",
      "faithful_keeps": true,
      "detail": "恒等或向上强制转换在简化阶段擦除；--faithful 保留原始 cast 指令流。"
    },
    {
      "id": 5,
      "title": "有类型 select 的显式标注",
      "faithful_keeps": false,
      "detail": "select (result t) 保留类型语义但简化打印。"
    },
    {
      "id": 6,
      "title": "同义指令拼写归并",
      "faithful_keeps": false,
      "detail": "如 i32.wrap_i64 + i64.extend_i32_s 与 i64.extend32_s 均统一拼作 (x as i32) as i64_s。"
    },
    {
      "id": 7,
      "title": "局部/块类型收紧 (Precision Tightening)",
      "faithful_keeps": false,
      "detail": "反编译器从赋初值推导更精确的子类型（如 &?T 收紧为 &T），重编译仍严格满足子类型格。"
    }
  ]
};
  if (typeof module !== 'undefined' && module.exports) module.exports = WAX_DATA;
  else root.WAX_DATA = WAX_DATA;
})(typeof globalThis !== 'undefined' ? globalThis : this);
