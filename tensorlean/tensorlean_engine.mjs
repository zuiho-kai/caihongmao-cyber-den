// TensorLean & RESOLVE GPU Kernel Verification Engine (Pure ES Module)
// Grounded in arXiv:2612.05654 (TensorLean), tensorlean_repo/*.lean,
// RiSE MSR RESOLVE (2026-12-03), and Qwen4-35B-A3B architecture receipts.

export const TENSORLEAN_EVAL_STATS = {
  totalKernelsCore: 143,       // FlashAttention-2/-3/-4 + DeepGEMM + Liger Kernel
  totalInstancesCore: 2078,    // PTX instances evaluated across the 3 core suites
  provedInstancesCore: 1180,
  buggyInstancesCore: 888,
  coreBugsCount: 66,
  compilerAndOtherBugs: 6,     // Triton (1) + TileLang (2) + TileOPs (3)
  totalBugsFound: 72,
  sourceLinesTotal: 151285,
  specLinesTotal: 10278,       // ~15:1 code-to-spec ratio across 72 formalized kernels / 9 ops
  assertionsTotal: 298,        // tensorlean_assert hints across FA-2/-3/-4 + DeepGEMM
  ptxParserTcbLoc: 1800,
  faForwardSourceLoc: 35852,   // 12 attention forward variants
  faForwardSpecLoc: 2291,
  faForwardSharedSpecLoc: 156,
  fa3MaxProofGoals: 31402,     // FlashAttention-3 Hopper forward (50 min)
  medianVerifyMin: 10,
};

export const CATEGORY_TOTALS = [
  { key: 'Memory access error', label: '越界/布局访存错 (Memory Access)', count: 42, color: '#fb7185' },
  { key: 'Numerical bug', label: '数值/溢出/NaN (Numerical)', count: 23, color: '#fbbf24' },
  { key: 'Data race', label: '并发数据竞争 (Data Race)', count: 13, color: '#38bdf8' },
  { key: 'Undefined behavior', label: '未定义行为 (UB)', count: 13, color: '#a78bfa' },
  { key: 'Uninitialized memory', label: '未初始化内存读取 (Uninit)', count: 10, color: '#f472b6' },
  { key: 'Incorrect algorithm implementation', label: '算法/条件实现错误 (Algorithm)', count: 8, color: '#f97316' },
  { key: 'Non-termination', label: '死锁/死循环不终止 (Non-Termination)', count: 4, color: '#ef4444' },
  { key: 'Miscompilation', label: '编译器误编译 (Miscompilation)', count: 2, color: '#34d399' },
];

export const LIBRARY_SUMMARY = [
  { lib: 'FlashAttention-4', arch: 'Blackwell SM100 / SM90 (CuTe DSL)', kernels: 12, bugs: 10 },
  { lib: 'FlashAttention-3', arch: 'Hopper SM90 (WGMMA + TMA)', kernels: 13, bugs: 14 },
  { lib: 'FlashAttention-2', arch: 'Ampere SM80 (mma.sync + cp.async)', kernels: 10, bugs: 19 },
  { lib: 'DeepGEMM', arch: 'Hopper/Blackwell FP8/FP4/BF16', kernels: 20, bugs: 8 },
  { lib: 'Liger Kernel', arch: 'Triton Production Ops (88 kernels)', kernels: 88, bugs: 15 },
  { lib: 'TileOPs', arch: 'Tile DSL Kernels', kernels: 3, bugs: 3 },
  { lib: 'TileLang', arch: 'Tile Compiler (sm_120)', kernels: 2, bugs: 2 },
  { lib: 'Triton', arch: 'MXFP Compiler Primitive', kernels: 1, bugs: 1 },
];

export const TENSORLEAN_72_BUGS = [
  {
    "id": 1,
    "lib": "FlashAttention-4",
    "issues": [
      "#3165"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3165",
    "cats": [
      "Memory access error"
    ],
    "desc": "flash_attn_varlen_func with a paged KV cache whose page table has no column crashes with an illegal memory access (SM90)"
  },
  {
    "id": 2,
    "lib": "FlashAttention-4",
    "issues": [
      "#3166"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3166",
    "cats": [
      "Numerical bug",
      "Memory access error",
      "Undefined behavior"
    ],
    "desc": "Paged KV cache with page_table.shape[1] * page_size >= 2**31 crashes with an illegal memory access (SM90): the forward kernel's key count overflows 32 bits"
  },
  {
    "id": 3,
    "lib": "FlashAttention-4",
    "issues": [
      "#3195",
      "#3196"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3195",
    "cats": [
      "Data race"
    ],
    "desc": "compute_block_sparsity: data race on reduction_buffer can drop blocks with unmasked keys"
  },
  {
    "id": 4,
    "lib": "FlashAttention-4",
    "issues": [
      "#3197"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3197",
    "cats": [
      "Undefined behavior"
    ],
    "desc": "SM100 backward and MLA forward initialize mbarriers from every lane of a warp (mbarrier_init without elect_one)"
  },
  {
    "id": 5,
    "lib": "FlashAttention-4",
    "issues": [
      "#3208"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/pull/3208",
    "cats": [
      "Data race"
    ],
    "desc": "Latent data race in the sparse MLA backward's dKGemmKernel (SM100): missing tcgen05.wait::ld before the accumulator is released to the MMA warp"
  },
  {
    "id": 6,
    "lib": "FlashAttention-4",
    "issues": [
      "#3258"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/pull/3258",
    "cats": [
      "Incorrect algorithm implementation"
    ],
    "desc": "Dangling mbarrier.arrive.expect_tx on pipeline_q full barrier at load-warp exit in FlashAttentionForwardSm100"
  },
  {
    "id": 7,
    "lib": "FlashAttention-4",
    "issues": [
      "#3260"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3260",
    "cats": [
      "Memory access error"
    ],
    "desc": "dQdQvGemmKernelH64 (SM100): missing fence.proxy.async.shared::cta between cp.async loads of sK/sV and tcgen05.mma"
  },
  {
    "id": 8,
    "lib": "FlashAttention-4",
    "issues": [
      "#3261"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3261",
    "cats": [
      "Data race"
    ],
    "desc": "Latent TMEM data race in FlashAttentionForwardSm100: epilogue releases TMEM O to the MMA warp without tcgen05.wait::ld"
  },
  {
    "id": 9,
    "lib": "FlashAttention-4",
    "issues": [
      "#3262"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3262",
    "cats": [
      "Data race"
    ],
    "desc": "Latent TMEM data race in FlashAttentionMLAForward1CtaSm100: correction_rescale releases O after tcgen05.st without tcgen05.wait::st"
  },
  {
    "id": 10,
    "lib": "FlashAttention-4",
    "issues": [
      "#3264"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3264",
    "cats": [
      "Non-termination",
      "Undefined behavior"
    ],
    "desc": "Nested barrier.cluster.arrive/wait in 2-CTA FlashAttentionMLAForwardSm100 and FlashAttentionSparseMLABackwardSm100"
  },
  {
    "id": 11,
    "lib": "FlashAttention-3",
    "issues": [
      "#3014",
      "#3015"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3014",
    "cats": [
      "Memory access error"
    ],
    "desc": "Silent data corruption of KV cache in flash_attn_with_kvcache with non-interleaved rotary (head dim not 64/96/128/192/256)"
  },
  {
    "id": 12,
    "lib": "FlashAttention-3",
    "issues": [
      "#3104",
      "#3105"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3104",
    "cats": [
      "Uninitialized memory",
      "Memory access error",
      "Data race"
    ],
    "desc": "Cross-CTA data race and incorrect output and softmax_lse in split-KV flash_attn_varlen_func with seqused_q but no cu_seqlens_q"
  },
  {
    "id": 13,
    "lib": "FlashAttention-3",
    "issues": [
      "#3136",
      "#3137"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3136",
    "cats": [
      "Uninitialized memory"
    ],
    "desc": "flash_attn_with_kvcache does not append the new keys that no query attends to"
  },
  {
    "id": 14,
    "lib": "FlashAttention-3",
    "issues": [
      "#3138"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3138",
    "cats": [
      "Memory access error"
    ],
    "desc": "flash_attn_combine crashes with \"misaligned address\" on out_partial / out views that pass its checks"
  },
  {
    "id": 15,
    "lib": "FlashAttention-3",
    "issues": [
      "#3142"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3142",
    "cats": [
      "Memory access error"
    ],
    "desc": "flash_attn_with_kvcache with an empty page table silently out-of-bound reads, and returns a wrong result"
  },
  {
    "id": 16,
    "lib": "FlashAttention-3",
    "issues": [
      "#3151",
      "#3152"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3151",
    "cats": [
      "Memory access error",
      "Undefined behavior"
    ],
    "desc": "Backward: int overflow in the fp32 accumulators' strides, sizes and block offsets (illegal memory access at batch 2 × 32 heads × 512K tokens)"
  },
  {
    "id": 17,
    "lib": "FlashAttention-3",
    "issues": [
      "#3184"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3184",
    "cats": [
      "Undefined behavior"
    ],
    "desc": "prepare_varlen_num_blocks_kernel divides by zero when no batch has a key"
  },
  {
    "id": 18,
    "lib": "FlashAttention-3",
    "issues": [
      "#3192"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3192",
    "cats": [
      "Undefined behavior"
    ],
    "desc": "Combine: int overflow in ceil_div(seqlen * num_heads, kBlockM) leaves out and softmax_lse unwritten, with no error"
  },
  {
    "id": 19,
    "lib": "FlashAttention-3",
    "issues": [
      "#3193"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3193",
    "cats": [
      "Non-termination"
    ],
    "desc": "Latent deadlock in the Hopper forward kernel: missing __syncwarp() after the producer warp's barrier_O.wait"
  },
  {
    "id": 20,
    "lib": "FlashAttention-3",
    "issues": [
      "#3194"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3194",
    "cats": [
      "Uninitialized memory",
      "Undefined behavior"
    ],
    "desc": "flash_attn_combine silently returns without writing out or softmax_lse when its kernel fails to launch (e.g. batch size > 65535)"
  },
  {
    "id": 21,
    "lib": "FlashAttention-3",
    "issues": [
      "#3236",
      "#3237"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3236",
    "cats": [
      "Incorrect algorithm implementation",
      "Uninitialized memory"
    ],
    "desc": "Backward ignores seqused_q and seqused_k when cu_seqlens_q and cu_seqlens_k are not given: wrong dQ, NaN dK and dV"
  },
  {
    "id": 22,
    "lib": "FlashAttention-3",
    "issues": [
      "#3243"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3243",
    "cats": [
      "Uninitialized memory"
    ],
    "desc": "Standalone flash_attn_combine returns immediately without writing out or softmax_lse when num_splits == 1"
  },
  {
    "id": 23,
    "lib": "FlashAttention-3",
    "issues": [
      "#3269"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3269",
    "cats": [
      "Numerical bug",
      "Memory access error",
      "Undefined behavior"
    ],
    "desc": "Paged KV cache signed 32-bit int overflow in seqlen_k and ceil_div(seqlen_k, kBlockN) near 2^31 tokens"
  },
  {
    "id": 24,
    "lib": "FlashAttention-3",
    "issues": [
      "#3270"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/pull/3270",
    "cats": [
      "Memory access error",
      "Undefined behavior"
    ],
    "desc": "32-bit int overflow in stride_LSE, stride_LSE_log2, and stride_dPsum batch strides (h * seqlen_q >= 2^31) causes out-of-bounds reads and writes"
  },
  {
    "id": 25,
    "lib": "FlashAttention-2",
    "issues": [
      "#3001"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/pull/3001",
    "cats": [
      "Incorrect algorithm implementation",
      "Numerical bug"
    ],
    "desc": "Incorrect softmax_lse of causal ALiBi attention in flash_fwd_kernel and flash_fwd_splitkv_kernel"
  },
  {
    "id": 26,
    "lib": "FlashAttention-2",
    "issues": [
      "#3004"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/pull/3004",
    "cats": [
      "Uninitialized memory",
      "Memory access error"
    ],
    "desc": "Memory corruption and incorrect softmax_lse when flash_fwd_splitkv_kernel early returns"
  },
  {
    "id": 27,
    "lib": "FlashAttention-2",
    "issues": [
      "#3039",
      "#3040"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3039",
    "cats": [
      "Memory access error"
    ],
    "desc": "Incorrect softmax_lse from flash_attn_varlen_func in GQA decoding with paged KV"
  },
  {
    "id": 28,
    "lib": "FlashAttention-2",
    "issues": [
      "#3075"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3075",
    "cats": [
      "Memory access error"
    ],
    "desc": "flash_attn_with_kvcache: wrong output with cache_leftpad and no cache_seqlens (even-MN kernels attend past each sequence's end)"
  },
  {
    "id": 29,
    "lib": "FlashAttention-2",
    "issues": [
      "#3096"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3096",
    "cats": [
      "Numerical bug",
      "Memory access error"
    ],
    "desc": "32-bit offsets overflow: the LSE, the split-KV accumulators, the split-KV key/value step, the combine kernel's rows"
  },
  {
    "id": 30,
    "lib": "FlashAttention-2",
    "issues": [
      "#3097"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3097",
    "cats": [
      "Memory access error"
    ],
    "desc": "flash_attn_with_kvcache: the length of cache_batch_idx is not checked"
  },
  {
    "id": 31,
    "lib": "FlashAttention-2",
    "issues": [
      "#3162"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3162",
    "cats": [
      "Numerical bug",
      "Memory access error"
    ],
    "desc": "32-bit offsets of softmax_d and softmax_lse overflow in the backward kernels and the forward kernel"
  },
  {
    "id": 32,
    "lib": "FlashAttention-2",
    "issues": [
      "#3190"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3190",
    "cats": [
      "Memory access error"
    ],
    "desc": "The split-KV combine kernel stores softmax_lse past its end when b * h * seqlen_q is not a multiple of its block size"
  },
  {
    "id": 33,
    "lib": "FlashAttention-2",
    "issues": [
      "#3191"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3191",
    "cats": [
      "Numerical bug"
    ],
    "desc": "out is NaN and softmax_lse is inf in rows with a masked key when softmax_scale is not positive or is below ~8.15e-39"
  },
  {
    "id": 34,
    "lib": "FlashAttention-2",
    "issues": [
      "#3238"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3238",
    "cats": [
      "Memory access error",
      "Undefined behavior"
    ],
    "desc": "32-bit int row-stride backward steps and dQaccum / dKVaccum strides overflow in flash_bwd_kernel.h and flash_bwd_preprocess_kernel.h"
  },
  {
    "id": 35,
    "lib": "FlashAttention-2",
    "issues": [
      "#3239"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3239",
    "cats": [
      "Uninitialized memory"
    ],
    "desc": "flash_attn_with_kvcache silently fails to append new K/V rows outside the query attention window"
  },
  {
    "id": 36,
    "lib": "FlashAttention-2",
    "issues": [
      "#3245"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3245",
    "cats": [
      "Uninitialized memory",
      "Memory access error",
      "Undefined behavior"
    ],
    "desc": "32-bit int row offsets, copy/write bounds, LSE strides, and launch grid overflow in flash_fwd_splitkv_combine_kernel"
  },
  {
    "id": 37,
    "lib": "FlashAttention-2",
    "issues": [
      "#3246"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3246",
    "cats": [
      "Memory access error"
    ],
    "desc": "flash_attn_varlen_func reads block_table out of bounds and falls back to unpaged mode on a 0-column block_table"
  },
  {
    "id": 38,
    "lib": "FlashAttention-2",
    "issues": [
      "#3257"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3257",
    "cats": [
      "Incorrect algorithm implementation",
      "Memory access error"
    ],
    "desc": "flash_attn_with_kvcache checks seqlen_q <= seqlen_k instead of seqlen_knew <= seqlen_k, rejecting valid GQA decode and missing oversized k_new"
  },
  {
    "id": 39,
    "lib": "FlashAttention-2",
    "issues": [
      "#3259"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3259",
    "cats": [
      "Memory access error"
    ],
    "desc": "Unpaged flash_attn_with_kvcache accesses out of bounds when cache_seqlens exceeds the KV-cache length"
  },
  {
    "id": 40,
    "lib": "FlashAttention-2",
    "issues": [
      "#3266"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3266",
    "cats": [
      "Numerical bug",
      "Memory access error",
      "Undefined behavior"
    ],
    "desc": "Paged KV cache signed 32-bit int overflow in seqlen_k and ceil_div"
  },
  {
    "id": 41,
    "lib": "FlashAttention-2",
    "issues": [
      "#3267"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3267",
    "cats": [
      "Incorrect algorithm implementation"
    ],
    "desc": "Forward attention launches an invalid grid.x == 0 kernel instead of returning an empty tensor when seqlen_q == 0"
  },
  {
    "id": 42,
    "lib": "FlashAttention-2",
    "issues": [
      "#3278"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3278",
    "cats": [
      "Incorrect algorithm implementation",
      "Uninitialized memory"
    ],
    "desc": "Backward attention fails to handle seqlen_k == 0 when seqlen_q > 0"
  },
  {
    "id": 43,
    "lib": "FlashAttention-2",
    "issues": [
      "#3279"
    ],
    "url": "https://github.com/Dao-AILab/flash-attention/issues/3279",
    "cats": [
      "Memory access error",
      "Undefined behavior"
    ],
    "desc": "head_dim == 0 bypasses host checks and crashes the backward kernel with an illegal memory access"
  },
  {
    "id": 44,
    "lib": "DeepGEMM",
    "issues": [
      "#476",
      "#477"
    ],
    "url": "https://github.com/deepseek-ai/DeepGEMM/issues/476",
    "cats": [
      "Incorrect algorithm implementation"
    ],
    "desc": "SM90 fp8_einsum(\"bhr,hdr->bhd\", a, b, d, c) silently drops c and returns a @ b.T"
  },
  {
    "id": 45,
    "lib": "DeepGEMM",
    "issues": [
      "#490"
    ],
    "url": "https://github.com/deepseek-ai/DeepGEMM/issues/490",
    "cats": [
      "Numerical bug",
      "Memory access error"
    ],
    "desc": "32-bit scale indices wrap in pack_fp32_into_ue8m0 (reads) and transpose_fp32 (writes)"
  },
  {
    "id": 46,
    "lib": "DeepGEMM",
    "issues": [
      "#514",
      "#515"
    ],
    "url": "https://github.com/deepseek-ai/DeepGEMM/issues/514",
    "cats": [
      "Memory access error",
      "Data race"
    ],
    "desc": "SM90 masked grouped GEMMs write a group's partial last M block into the next group's rows, racing with that group's stores (wrong d when M is not a multiple of BLOCK_M)"
  },
  {
    "id": 47,
    "lib": "DeepGEMM",
    "issues": [
      "#518"
    ],
    "url": "https://github.com/deepseek-ai/DeepGEMM/issues/518",
    "cats": [
      "Memory access error"
    ],
    "desc": "smxx_layout kernels (transpose_fp32, transpose_and_pack_fp32_into_ue8m0, pack_fp32_into_ue8m0) crash with CUDA_ERROR_MISALIGNED_ADDRESS on valid contiguous scale-factor slices whose data_ptr() is not 16-byte aligned"
  },
  {
    "id": 48,
    "lib": "DeepGEMM",
    "issues": [
      "#524"
    ],
    "url": "https://github.com/deepseek-ai/DeepGEMM/issues/524",
    "cats": [
      "Memory access error"
    ],
    "desc": "SM90 fp8_fp4_mqa_logits reads up to 12 bytes past kv_sf when seq_len_kv % 4 != 0"
  },
  {
    "id": 49,
    "lib": "DeepGEMM",
    "issues": [
      "#528"
    ],
    "url": "https://github.com/deepseek-ai/DeepGEMM/issues/528",
    "cats": [
      "Data race"
    ],
    "desc": "Latent data race in SM100 MQA logits: zero-split tasks issue tcgen05.cp without tcgen05.commit"
  },
  {
    "id": 50,
    "lib": "DeepGEMM",
    "issues": [
      "#530"
    ],
    "url": "https://github.com/deepseek-ai/DeepGEMM/issues/530",
    "cats": [
      "Memory access error"
    ],
    "desc": "SM90 fp8_fp4_paged_mqa_logits and metadata kernels read out of bounds when all context_lens == 0"
  },
  {
    "id": 51,
    "lib": "DeepGEMM",
    "issues": [
      "#532"
    ],
    "url": "https://github.com/deepseek-ai/DeepGEMM/pull/532",
    "cats": [
      "Numerical bug",
      "Memory access error",
      "Data race"
    ],
    "desc": "32-bit unsigned index overflow on sqr_sum in SM90/SM100 tf32_hc_prenorm_gemm when num_splits * m > 2^32"
  },
  {
    "id": 52,
    "lib": "Triton",
    "issues": [
      "#12226"
    ],
    "url": "https://github.com/triton-lang/triton/pull/12226",
    "cats": [
      "Numerical bug"
    ],
    "desc": "FP16 underflow and overflow of E8M0 scales in _upcast_from_mxfp"
  },
  {
    "id": 53,
    "lib": "TileLang",
    "issues": [
      "#2699",
      "#2700"
    ],
    "url": "https://github.com/tile-ai/tilelang/issues/2699",
    "cats": [
      "Data race",
      "Miscompilation"
    ],
    "desc": "ThreadSync missed st.bulk, causing a data race and wrong result in chunk_intra_token_parallel kernel on Blackwell (sm_120)"
  },
  {
    "id": 54,
    "lib": "TileLang",
    "issues": [
      "#2703"
    ],
    "url": "https://github.com/tile-ai/tilelang/issues/2703",
    "cats": [
      "Data race",
      "Miscompilation"
    ],
    "desc": "ThreadSync missed st.bulk, causing a data race and wrong result in deepseek_nsa_mean_pooling_fwd kernel from TileOPs on Blackwell (sm_120)"
  },
  {
    "id": 55,
    "lib": "Liger Kernel",
    "issues": [
      "#1525"
    ],
    "url": "https://github.com/linkedin/Liger-Kernel/pull/1525",
    "cats": [
      "Incorrect algorithm implementation",
      "Numerical bug"
    ],
    "desc": "RuntimeError on rows wider than 65536 and NaN in _softmax_multi_block_forward_kernel"
  },
  {
    "id": 56,
    "lib": "Liger Kernel",
    "issues": [
      "#1570"
    ],
    "url": "https://github.com/linkedin/Liger-Kernel/issues/1570",
    "cats": [
      "Numerical bug",
      "Memory access error"
    ],
    "desc": "Experimental embedding kernels overflow int32 row offsets (illegal memory access past 2^31 output elements)"
  },
  {
    "id": 57,
    "lib": "Liger Kernel",
    "issues": [
      "#1573"
    ],
    "url": "https://github.com/linkedin/Liger-Kernel/issues/1573",
    "cats": [
      "Numerical bug",
      "Memory access error",
      "Non-termination"
    ],
    "desc": "Row loops for i in range(0, n_cols, BLOCK_SIZE) wrap their int32 counter when n_cols is just below 2^31 (non-terminating loop and illegal memory access)"
  },
  {
    "id": 58,
    "lib": "Liger Kernel",
    "issues": [
      "#1658"
    ],
    "url": "https://github.com/linkedin/Liger-Kernel/issues/1658",
    "cats": [
      "Numerical bug",
      "Uninitialized memory",
      "Memory access error"
    ],
    "desc": "_l2_swizzle in mlp.py counts tiles in int32 (wrong tile mapping when S or hidden_dim is within a block of 2^31)"
  },
  {
    "id": 59,
    "lib": "Liger Kernel",
    "issues": [
      "#1659"
    ],
    "url": "https://github.com/linkedin/Liger-Kernel/issues/1659",
    "cats": [
      "Numerical bug",
      "Memory access error"
    ],
    "desc": "Multi-token attention mask kernels overflow int32 batch offsets (batch_id * stride_b) past 2^31"
  },
  {
    "id": 60,
    "lib": "Liger Kernel",
    "issues": [
      "#1660"
    ],
    "url": "https://github.com/linkedin/Liger-Kernel/issues/1660",
    "cats": [
      "Numerical bug"
    ],
    "desc": "Cross entropy, fused CE+TVD and GRPO's log-softmax return NaN when a row's first block of logits is all -inf"
  },
  {
    "id": 61,
    "lib": "Liger Kernel",
    "issues": [
      "#1661"
    ],
    "url": "https://github.com/linkedin/Liger-Kernel/issues/1661",
    "cats": [
      "Numerical bug"
    ],
    "desc": "Vocab-parallel CE treats every target of the rank whose shard crosses 2^31 as off-rank (vocab_start + n_cols wraps in int32)"
  },
  {
    "id": 62,
    "lib": "Liger Kernel",
    "issues": [
      "#1692"
    ],
    "url": "https://github.com/linkedin/Liger-Kernel/issues/1692",
    "cats": [
      "Numerical bug",
      "Memory access error"
    ],
    "desc": "GroupNorm kernels overflow int32 sample offsets (batch_idx * X_row_stride) past 2^31 elements"
  },
  {
    "id": 63,
    "lib": "Liger Kernel",
    "issues": [
      "#1693"
    ],
    "url": "https://github.com/linkedin/Liger-Kernel/issues/1693",
    "cats": [
      "Numerical bug",
      "Memory access error"
    ],
    "desc": "Qwen2-VL M-RoPE kernel overflows int32 cos/sin section offset (bs * sl * hd) at 2^31 elements"
  },
  {
    "id": 64,
    "lib": "Liger Kernel",
    "issues": [
      "#1727"
    ],
    "url": "https://github.com/linkedin/Liger-Kernel/issues/1727",
    "cats": [
      "Numerical bug",
      "Memory access error"
    ],
    "desc": "Experimental mm_int8int2 matmul kernel overflows int32 row offsets past 2^31 elements"
  },
  {
    "id": 65,
    "lib": "Liger Kernel",
    "issues": [
      "#1728"
    ],
    "url": "https://github.com/linkedin/Liger-Kernel/issues/1728",
    "cats": [
      "Memory access error"
    ],
    "desc": "Fused neighborhood attention and mask kernels overflow int32 batch, head, and row offsets past 2^31"
  },
  {
    "id": 66,
    "lib": "Liger Kernel",
    "issues": [
      "#1729"
    ],
    "url": "https://github.com/linkedin/Liger-Kernel/issues/1729",
    "cats": [
      "Memory access error"
    ],
    "desc": "mHC Sinkhorn forward and backward kernels overflow int32 pid * stride_hn offsets past 2^31"
  },
  {
    "id": 67,
    "lib": "Liger Kernel",
    "issues": [
      "#1730"
    ],
    "url": "https://github.com/linkedin/Liger-Kernel/issues/1730",
    "cats": [
      "Numerical bug",
      "Memory access error"
    ],
    "desc": "_triton_rope overflows int32 batch offset (sl * cos_row_stride) when cos_bs > 1"
  },
  {
    "id": 68,
    "lib": "Liger Kernel",
    "issues": [
      "#1731"
    ],
    "url": "https://github.com/linkedin/Liger-Kernel/issues/1731",
    "cats": [
      "Numerical bug",
      "Memory access error",
      "Non-termination"
    ],
    "desc": "Fused MoE kernels overflow int32 token/expert strides and loop bounds in fused_moe_kernels.py"
  },
  {
    "id": 69,
    "lib": "Liger Kernel",
    "issues": [
      "#1733"
    ],
    "url": "https://github.com/linkedin/Liger-Kernel/issues/1733",
    "cats": [
      "Numerical bug",
      "Memory access error"
    ],
    "desc": "_attn_res_fwd_kernel and _attn_res_bwd_kernel overflow int32 block offsets (i * n_tokens) past 2^31"
  },
  {
    "id": 70,
    "lib": "TileOPs",
    "issues": [
      "#1584"
    ],
    "url": "https://github.com/tile-ai/TileOPs/issues/1584",
    "cats": [
      "Data race"
    ],
    "desc": "MHCPostKernel: shared-memory write-write race due to wrong stride in x_out_shared indexing"
  },
  {
    "id": 71,
    "lib": "TileOPs",
    "issues": [
      "#1727",
      "#1728"
    ],
    "url": "https://github.com/tile-ai/TileOPs/issues/1727",
    "cats": [
      "Data race"
    ],
    "desc": "BatchNormFwdTrainKernel: intra-block global memory read-write race caused by missing barrier"
  },
  {
    "id": 72,
    "lib": "TileOPs",
    "issues": [
      "#1729",
      "#1730"
    ],
    "url": "https://github.com/tile-ai/TileOPs/issues/1729",
    "cats": [
      "Data race"
    ],
    "desc": "EngramGateConvBwdKernel: inter-block global memory read-write race"
  }
];

export function query72Bugs({ lib = 'ALL', cat = 'ALL', search = '' } = {}) {
  const q = search.trim().toLowerCase();
  return TENSORLEAN_72_BUGS.filter((b) => {
    if (lib !== 'ALL' && b.lib !== lib) return false;
    if (cat !== 'ALL' && !b.cats.includes(cat)) return false;
    if (q) {
      const hay = `${b.lib} ${b.issues.join(' ')} ${b.cats.join(' ')} ${b.desc}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

// =========================================================================
// M1: PTX Happens-Before Graph, Race/Deadlock Detection, & Push/Pull Value
// =========================================================================
export const HB_SCENARIOS = {
  fa4_3195: {
    id: 'fa4_3195',
    title: 'FA4 #3195 · compute_block_sparsity 共享归约竞争',
    arch: 'SM90 / SM100 · CuTe DSL',
    refIssue: 'Dao-AILab/flash-attention #3195 (17,760 次随机测试未复现)',
    bugKind: 'Data race (未同步读写 shared reduction_buffer)',
    fixLabel: '在共享归约写后插 bar.sync 0',
    lanes: ['Warp 0 (T0..31)', 'Warp 1 (T32..63)'],
    build(fixed) {
      const events = [
        { id: 'w0_ld', lane: 0, step: 0, op: 'ld.global.u32 %r1, [mask_0]', kind: 'R', addr: 'mask[0]', val: 'unmasked=1' },
        { id: 'w0_st', lane: 0, step: 1, op: 'st.shared.u32 [red_buf+0], %r1', kind: 'W', addr: 's_red[0]', val: 'bit0 := 1' },
        { id: 'w1_ld0', lane: 1, step: 0, op: 'ld.global.u32 %r2, [mask_1]', kind: 'R', addr: 'mask[1]', val: 'unmasked=1' },
        { id: 'w1_st', lane: 1, step: 1, op: 'st.shared.u32 [red_buf+0], %r2', kind: 'W', addr: 's_red[0]', val: 'bit1 := 1' },
      ];
      const po = [['w0_ld', 'w0_st'], ['w1_ld0', 'w1_st']];
      const sync = [];
      if (fixed) {
        events.push(
          { id: 'w0_arr', lane: 0, step: 2, op: 'bar.sync 0 (arrive)', kind: 'ARRIVE', addr: 'bar0', val: 'push(s_red[0])' },
          { id: 'w1_arr', lane: 1, step: 2, op: 'bar.sync 0 (arrive)', kind: 'ARRIVE', addr: 'bar0', val: 'push(s_red[1])' },
          { id: 'w0_wait', lane: 0, step: 3, op: 'bar.sync 0 (wait)', kind: 'WAIT', addr: 'bar0', val: 'pull(all)' },
          { id: 'w1_wait', lane: 1, step: 3, op: 'bar.sync 0 (wait)', kind: 'WAIT', addr: 'bar0', val: 'pull(all)' },
          { id: 'w0_rd', lane: 0, step: 4, op: 'ld.shared.u32 %r3, [red_buf+0]', kind: 'R', addr: 's_red[0]', val: 'bit0' },
        );
        events[1].op = 'st.shared.u32 [red_buf+0], %r1';
        events[3].addr = 's_red[1]';
        events[3].op = 'st.shared.u32 [red_buf+4], %r2';
        events.push({ id: 'w0_rd1', lane: 0, step: 5, op: 'ld.shared.u32 %r4, [red_buf+4]', kind: 'R', addr: 's_red[1]', val: 'bit1' });
        po.push(['w0_st', 'w0_arr'], ['w0_arr', 'w0_wait'], ['w0_wait', 'w0_rd'], ['w0_rd', 'w0_rd1'], ['w1_st', 'w1_arr'], ['w1_arr', 'w1_wait']);
        sync.push(['w0_arr', 'w1_wait'], ['w1_arr', 'w0_wait']);
      } else {
        events.push(
          { id: 'w0_rd', lane: 0, step: 2, op: 'ld.shared.u32 %r3, [red_buf+0]', kind: 'R', addr: 's_red[0]', val: 'RACING!' },
        );
        po.push(['w0_st', 'w0_rd']);
      }
      return { events, po, sync };
    },
  },
  fa4_3261: {
    id: 'fa4_3261',
    title: 'FA4 #3261 · Sm100 Epilogue 缺失 tcgen05.wait::ld',
    arch: 'Blackwell SM100 · TMEM Async',
    refIssue: 'Dao-AILab/flash-attention #3261 (Latent TMEM Data Race)',
    bugKind: 'Data race (Epilogue 未等 TMEM 读取完就释放给 MMA Warp)',
    fixLabel: '在 mbarrier.arrive 前插入 tcgen05.wait::ld',
    lanes: ['MMA Warp (Producer)', 'Epilogue Warp (Consumer)'],
    build(fixed) {
      const events = [
        { id: 'm_mma', lane: 0, step: 0, op: 'tcgen05.mma [tmem_O], sQ, sK', kind: 'W', addr: 'TMEM[O]', val: 'acc_0' },
        { id: 'm_arr', lane: 0, step: 1, op: 'tcgen05.commit [mbar_epi]', kind: 'ARRIVE', addr: 'mbar_epi', val: 'push(TMEM[O])' },
        { id: 'e_wait', lane: 1, step: 1, op: 'mbarrier.try_wait [mbar_epi]', kind: 'WAIT', addr: 'mbar_epi', val: 'pull(TMEM[O])' },
        { id: 'e_ld', lane: 1, step: 2, op: 'tcgen05.ld.sync.aligned %r, [tmem_O]', kind: 'R', addr: 'TMEM[O]', val: 'read acc_0' },
      ];
      const po = [['m_mma', 'm_arr'], ['e_wait', 'e_ld']];
      const sync = [['m_arr', 'e_wait']];
      if (fixed) {
        events.push(
          { id: 'e_wld', lane: 1, step: 3, op: 'tcgen05.wait::ld.sync.aligned', kind: 'SYNC', addr: 'tmem_pipe', val: 'drain ld' },
          { id: 'e_rel', lane: 1, step: 4, op: 'mbarrier.arrive [mbar_free]', kind: 'ARRIVE', addr: 'mbar_free', val: 'release TMEM' },
          { id: 'm_wait2', lane: 0, step: 4, op: 'mbarrier.try_wait [mbar_free]', kind: 'WAIT', addr: 'mbar_free', val: 'tmem ready' },
          { id: 'm_mma2', lane: 0, step: 5, op: 'tcgen05.mma [tmem_O], sQ2, sK2', kind: 'W', addr: 'TMEM[O]', val: 'acc_1' },
        );
        po.push(['e_ld', 'e_wld'], ['e_wld', 'e_rel'], ['m_arr', 'm_wait2'], ['m_wait2', 'm_mma2']);
        sync.push(['e_rel', 'm_wait2']);
      } else {
        events.push(
          { id: 'e_rel', lane: 1, step: 3, op: 'mbarrier.arrive [mbar_free] (早放行!)', kind: 'ARRIVE', addr: 'mbar_free', val: 'ld 仍在途!' },
          { id: 'm_wait2', lane: 0, step: 3, op: 'mbarrier.try_wait [mbar_free]', kind: 'WAIT', addr: 'mbar_free', val: 'early reuse' },
          { id: 'm_mma2', lane: 0, step: 4, op: 'tcgen05.mma [tmem_O] (覆写!)', kind: 'W', addr: 'TMEM[O]', val: 'acc_1' },
        );
        // Without tcgen05.wait::ld, e_ld async read is NOT ordered before e_rel!
        // Model async ld completion separately so e_ld conflicts with m_mma2!
        events.push({ id: 'e_ld_async', lane: 1, step: 4, op: 'tmem_ld_retire (未 wait::ld)', kind: 'R', addr: 'TMEM[O]', val: 'CORRUPT!' });
        po.push(['e_ld', 'e_rel'], ['e_ld', 'e_ld_async'], ['m_arr', 'm_wait2'], ['m_wait2', 'm_mma2']);
        sync.push(['e_rel', 'm_wait2']);
      }
      return { events, po, sync };
    },
  },
  fa4_3264: {
    id: 'fa4_3264',
    title: 'FA4 #3264 · 2-CTA 嵌套 cluster 屏障死锁',
    arch: 'Blackwell SM100 · 2-CTA Cluster',
    refIssue: 'Dao-AILab/flash-attention #3264 (Non-termination / UB)',
    bugKind: 'Non-termination (2-CTA barrier.cluster.arrive/wait 嵌套环路)',
    fixLabel: '拆除嵌套并改用单层顺序 cluster arrive/wait',
    lanes: ['CTA 0 (Cluster Rank 0)', 'CTA 1 (Cluster Rank 1)'],
    build(fixed) {
      if (fixed) {
        const events = [
          { id: 'c0_st', lane: 0, step: 0, op: 'st.shared [s0], tile_0', kind: 'W', addr: 's_cluster[0]', val: 'tile_0' },
          { id: 'c1_st', lane: 1, step: 0, op: 'st.shared [s1], tile_1', kind: 'W', addr: 's_cluster[1]', val: 'tile_1' },
          { id: 'c0_a1', lane: 0, step: 1, op: 'barrier.cluster.arrive.aligned', kind: 'ARRIVE', addr: 'cluster_b0', val: 'push(s0)' },
          { id: 'c1_a1', lane: 1, step: 1, op: 'barrier.cluster.arrive.aligned', kind: 'ARRIVE', addr: 'cluster_b0', val: 'push(s1)' },
          { id: 'c0_w1', lane: 0, step: 2, op: 'barrier.cluster.wait.aligned', kind: 'WAIT', addr: 'cluster_b0', val: 'pull(s1)' },
          { id: 'c1_w1', lane: 1, step: 2, op: 'barrier.cluster.wait.aligned', kind: 'WAIT', addr: 'cluster_b0', val: 'pull(s0)' },
          { id: 'c0_ld', lane: 0, step: 3, op: 'ld.shared.cluster %r, [s1]', kind: 'R', addr: 's_cluster[1]', val: 'tile_1' },
          { id: 'c1_ld', lane: 1, step: 3, op: 'ld.shared.cluster %r, [s0]', kind: 'R', addr: 's_cluster[0]', val: 'tile_0' },
        ];
        const po = [['c0_st','c0_a1'],['c0_a1','c0_w1'],['c0_w1','c0_ld'],['c1_st','c1_a1'],['c1_a1','c1_w1'],['c1_w1','c1_ld']];
        const sync = [['c0_a1','c1_w1'],['c1_a1','c0_w1']];
        return { events, po, sync };
      }
      const events = [
        { id: 'c0_a_outer', lane: 0, step: 0, op: 'barrier.cluster.arrive (外层)', kind: 'ARRIVE', addr: 'outer', val: 'split phase' },
        { id: 'c0_w_inner', lane: 0, step: 1, op: 'barrier.cluster.wait (内层嵌套!)', kind: 'WAIT', addr: 'inner', val: 'DEADLOCK' },
        { id: 'c0_a_inner', lane: 0, step: 2, op: 'barrier.cluster.arrive (内层)', kind: 'ARRIVE', addr: 'inner', val: 'unreachable' },
        { id: 'c1_w_outer', lane: 1, step: 1, op: 'barrier.cluster.wait (外层)', kind: 'WAIT', addr: 'outer', val: 'wait outer' },
        { id: 'c1_a_inner', lane: 1, step: 2, op: 'barrier.cluster.arrive (内层)', kind: 'ARRIVE', addr: 'inner', val: 'blocked!' },
        { id: 'c1_w_inner', lane: 1, step: 3, op: 'barrier.cluster.wait (内层)', kind: 'WAIT', addr: 'inner', val: 'DEADLOCK' },
      ];
      const po = [['c0_a_outer','c0_w_inner'],['c0_w_inner','c0_a_inner'],['c1_w_outer','c1_a_inner'],['c1_a_inner','c1_w_inner']];
      // Cycle: c0_w_inner waits on c1_a_inner, while c1_w_outer/inner cannot proceed before c0_a_inner or phase flips -> cycle!
      const sync = [['c0_a_outer','c1_w_outer'],['c1_a_inner','c0_w_inner'],['c0_a_inner','c1_w_inner']];
      // Explicitly represent cyclic dependency caused by nested cluster barrier reversal:
      sync.push(['c1_w_outer', 'c0_w_inner']); // Hardware cluster scoreboard cannot complete inner wait before outer completes
      po.push(['c0_w_inner', 'c1_w_outer']);   // Mutual circular block
      return { events, po, sync };
    },
  },
  deepgemm_528: {
    id: 'deepgemm_528',
    title: 'DeepGEMM #528 · SM100 zero-split 遗漏 tcgen05.commit',
    arch: 'Blackwell SM100 · DeepGEMM MQA Logits',
    refIssue: 'deepseek-ai/DeepGEMM #528 (Data race)',
    bugKind: 'Data race (zero-split 路径发 tcgen05.cp 却没配 tcgen05.commit)',
    fixLabel: '在 zero-split 分支补齐 tcgen05.commit',
    lanes: ['TMA / Copy Warp', 'MMA / Consumer Warp'],
    build(fixed) {
      const events = [
        { id: 't_cp', lane: 0, step: 0, op: 'tcgen05.cp.async [tmem_K], sK', kind: 'W', addr: 'TMEM[K]', val: 'K_tile' },
        { id: 'm_mma', lane: 1, step: 2, op: 'tcgen05.mma sQ, [tmem_K]', kind: 'R', addr: 'TMEM[K]', val: fixed ? 'K_tile' : 'RACING!' },
      ];
      const po = [];
      const sync = [];
      if (fixed) {
        events.splice(1, 0,
          { id: 't_cmt', lane: 0, step: 1, op: 'tcgen05.commit [mbar_k]', kind: 'ARRIVE', addr: 'mbar_k', val: 'push(TMEM[K])' },
          { id: 'm_w', lane: 1, step: 1, op: 'mbarrier.try_wait [mbar_k]', kind: 'WAIT', addr: 'mbar_k', val: 'pull(TMEM[K])' },
        );
        po.push(['t_cp', 't_cmt'], ['m_w', 'm_mma']);
        sync.push(['t_cmt', 'm_w']);
      } else {
        events.splice(1, 0,
          { id: 't_skip', lane: 0, step: 1, op: 'branch zero_split -> skip commit!', kind: 'SYNC', addr: 'noop', val: 'no commit' },
          { id: 'm_w', lane: 1, step: 1, op: 'mbarrier.try_wait [mbar_k] (旧期次)', kind: 'WAIT', addr: 'mbar_k', val: 'stale phase' },
        );
        po.push(['t_cp', 't_skip'], ['m_w', 'm_mma']);
      }
      return { events, po, sync };
    },
  },
  mqa_pipe_clean: {
    id: 'mqa_pipe_clean',
    title: 'FA3 / MqaPipeModel · 3-Stage 生产-消费无竞争流水线',
    arch: 'Hopper SM90 · TMA + WGMMA (MqaPipeModel.lean)',
    refIssue: 'TensorLean Reconstruct/DlfDrf/MqaPipeModel.lean (Verified DLF+DRF)',
    bugKind: 'Clean Reference (Push/Pull 闭环解析所有共享内存读取)',
    fixLabel: '已通过无竞争与死锁自由证明 (切换仅演示反例对比)',
    lanes: ['Producer Warp (TMA)', 'Consumer Warpgroup (WGMMA)'],
    build(fixed) {
      const events = [
        { id: 'p_tma0', lane: 0, step: 0, op: 'cp.async.bulk.tensor sK[0], gK[0]', kind: 'W', addr: 'sK[0]', val: 'K_blk_0' },
        { id: 'p_arr0', lane: 0, step: 1, op: 'mbarrier.arrive.expect_tx [full[0]]', kind: 'ARRIVE', addr: 'full[0]', val: 'push(sK[0])' },
        { id: 'c_w0', lane: 1, step: 1, op: 'mbarrier.try_wait [full[0]]', kind: 'WAIT', addr: 'full[0]', val: 'pull(sK[0])' },
        { id: 'c_mma0', lane: 1, step: 2, op: 'wgmma.mma_async S, sQ, sK[0]', kind: 'R', addr: 'sK[0]', val: 'K_blk_0' },
        { id: 'c_rel0', lane: 1, step: 3, op: 'wgmma.commit + arrive [empty[0]]', kind: 'ARRIVE', addr: 'empty[0]', val: 'free(sK[0])' },
        { id: 'p_w0', lane: 0, step: 3, op: 'mbarrier.try_wait [empty[0]]', kind: 'WAIT', addr: 'empty[0]', val: 'wait(empty[0])' },
        { id: 'p_tma3', lane: 0, step: 4, op: 'cp.async.bulk.tensor sK[0], gK[3]', kind: 'W', addr: 'sK[0]', val: 'K_blk_3' },
      ];
      const po = [['p_tma0','p_arr0'],['p_arr0','p_w0'],['p_w0','p_tma3'],['c_w0','c_mma0'],['c_mma0','c_rel0']];
      const sync = fixed ? [['p_arr0','c_w0'],['c_rel0','p_w0']] : [['p_arr0','c_w0']];
      return { events, po, sync };
    },
  },
};

export function analyzeHappensBefore(scenarioId = 'fa4_3195', fixed = false) {
  const sc = HB_SCENARIOS[scenarioId] || HB_SCENARIOS.fa4_3195;
  const { events, po, sync } = sc.build(Boolean(fixed));
  const idToIdx = new Map(events.map((e, i) => [e.id, i]));
  const n = events.length;
  const adj = Array.from({ length: n }, () => Array(n).fill(false));
  const allEdges = [];

  for (const [u, v] of po) {
    const iu = idToIdx.get(u);
    const iv = idToIdx.get(v);
    if (iu !== undefined && iv !== undefined) {
      adj[iu][iv] = true;
      allEdges.push({ from: u, to: v, kind: 'po' });
    }
  }
  for (const [u, v] of sync) {
    const iu = idToIdx.get(u);
    const iv = idToIdx.get(v);
    if (iu !== undefined && iv !== undefined) {
      adj[iu][iv] = true;
      allEdges.push({ from: u, to: v, kind: 'sync' });
    }
  }

  // Transitive closure (Floyd-Warshall over small symbolic event graph)
  const reach = adj.map((row) => row.slice());
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < n; i++) {
      if (!reach[i][k]) continue;
      for (let j = 0; j < n; j++) {
        if (reach[k][j]) reach[i][j] = true;
      }
    }
  }

  // Deadlock / cycle detection: any event reachable from itself
  const cycleNodes = [];
  for (let i = 0; i < n; i++) {
    if (reach[i][i]) cycleNodes.push(events[i].id);
  }
  const hasDeadlock = cycleNodes.length > 0;

  // Data-race detection: unordered pair accessing same addr with at least one 'W'
  const races = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = events[i];
      const b = events[j];
      if (a.addr !== b.addr) continue;
      if (a.kind !== 'W' && b.kind !== 'W') continue;
      if (!['W', 'R'].includes(a.kind) || !['W', 'R'].includes(b.kind)) continue;
      if (!reach[i][j] && !reach[j][i]) {
        races.push({
          a: a.id,
          b: b.id,
          addr: a.addr,
          reason: `未存在 HB 偏序: (${a.op}) ∥ (${b.op})`,
        });
      }
    }
  }

  // Push/Pull last-write resolution for every Read when DRF & DLF
  const resolutions = [];
  for (let r = 0; r < n; r++) {
    const ev = events[r];
    if (ev.kind !== 'R') continue;
    const writers = [];
    for (let w = 0; w < n; w++) {
      if (events[w].kind === 'W' && events[w].addr === ev.addr && reach[w][r]) {
        writers.push(w);
      }
    }
    // Keep maximal writers (no later writer w2 with reach[w1][w2] and reach[w2][r])
    const lastWriters = writers.filter((w1) => !writers.some((w2) => w2 !== w1 && reach[w1][w2]));
    const competing = races.some((rc) => rc.a === ev.id || rc.b === ev.id);
    resolutions.push({
      readId: ev.id,
      addr: ev.addr,
      resolved: !hasDeadlock && !competing && lastWriters.length <= 1,
      lastWriteId: lastWriters.length === 1 ? events[lastWriters[0]].id : (lastWriters.length > 1 ? 'AMBIGUOUS' : 'INIT_MEM'),
      symbolicVal: competing ? 'UNORDERED_RACE' : (lastWriters.length === 1 ? events[lastWriters[0]].val : `mem0[${ev.addr}]`),
    });
  }

  return {
    scenarioId: sc.id,
    title: sc.title,
    arch: sc.arch,
    refIssue: sc.refIssue,
    bugKind: sc.bugKind,
    fixLabel: sc.fixLabel,
    fixed: Boolean(fixed),
    lanes: sc.lanes,
    events,
    edges: allEdges,
    hasDeadlock,
    cycleNodes,
    races,
    raceFree: races.length === 0,
    terminates: !hasDeadlock,
    reducibleToSequential: races.length === 0 && !hasDeadlock,
    resolutions,
  };
}

// =========================================================================
// M2: Semiring Loop Invariants, DeepGEMM MQA Scheduler, FastDivmodV2, Int32
// =========================================================================
export function runSemiringSoftmax({
  scores = [2.4, -1.2, 4.1, 0.5, 3.8, -0.7, 5.2, 1.1],
  values = [1.0, 0.4, 2.5, -0.8, 1.9, 0.3, -1.4, 0.9],
  validLen = 8,
  blockSize = 2,
  bugMode = 'none', // 'none' | 'fa2_3075_tail_leak' | 'liger_1660_neginf_first'
} = {}) {
  const L = scores.length;
  const effLen = Math.max(1, Math.min(L, validLen));

  // Reference exact spec_math over valid keys [0, effLen)
  let refMax = -Infinity;
  for (let j = 0; j < effLen; j++) {
    if (scores[j] > refMax) refMax = scores[j];
  }
  let refEll = 0;
  let refNum = 0;
  for (let j = 0; j < effLen; j++) {
    const w = Math.exp(scores[j] - refMax);
    refEll += w;
    refNum += w * values[j];
  }
  const refOut = refNum / refEll;

  // Tiled online softmax recurrence: f_{k+1} = a_k ⊗ f_k ⊕ b_k
  const numBlocks = Math.ceil(L / blockSize);
  let m = -Infinity;
  let ell = 0;
  let outAcc = 0;
  const steps = [];

  for (let k = 0; k < numBlocks; k++) {
    const start = k * blockSize;
    const end = Math.min(L, start + blockSize);
    let blockMax = -Infinity;
    const blockIndices = [];
    for (let j = start; j < end; j++) {
      const isMasked = bugMode === 'fa2_3075_tail_leak' ? false : j >= effLen;
      const effS = bugMode === 'liger_1660_neginf_first' && k === 0 ? -Infinity : (isMasked ? -Infinity : scores[j]);
      if (effS > blockMax) blockMax = effS;
      blockIndices.push({ j, effS, masked: isMasked });
    }

    const mNext = Math.max(m, blockMax);
    // Notice (-Inf) - (-Inf) = NaN in IEEE-754 if unguarded! (Liger #1660)
    const alpha = m === -Infinity && mNext === -Infinity
      ? (bugMode === 'liger_1660_neginf_first' ? NaN : 0)
      : (m === -Infinity ? 0 : Math.exp(m - mNext));

    let bEll = 0;
    let bO = 0;
    for (const item of blockIndices) {
      if (item.effS === -Infinity && mNext === -Infinity) {
        if (bugMode === 'liger_1660_neginf_first') {
          bEll += NaN;
          bO += NaN;
        }
      } else if (item.effS > -Infinity) {
        const w = Math.exp(item.effS - mNext);
        bEll += w;
        bO += w * values[item.j];
      }
    }

    const ellNext = alpha * ell + bEll;
    const outNext = alpha * outAcc + bO;

    // Closed-form invariant check over covered valid prefix
    const coverEnd = bugMode === 'fa2_3075_tail_leak' ? end : Math.min(end, effLen);
    let closedMax = -Infinity;
    for (let j = 0; j < coverEnd; j++) {
      const s = bugMode === 'liger_1660_neginf_first' && j < blockSize ? -Infinity : scores[j];
      if (s > closedMax) closedMax = s;
    }
    let closedEll = 0;
    let closedO = 0;
    for (let j = 0; j < coverEnd; j++) {
      const s = bugMode === 'liger_1660_neginf_first' && j < blockSize ? -Infinity : scores[j];
      if (s > -Infinity) {
        const w = Math.exp(s - closedMax);
        closedEll += w;
        closedO += w * values[j];
      }
    }

    const invErr = Number.isNaN(ellNext) || Number.isNaN(outNext)
      ? Infinity
      : Math.max(Math.abs(ellNext - closedEll), Math.abs(outNext - closedO));

    steps.push({
      k,
      range: `[${start}..${end - 1}]`,
      mPrev: m,
      mNext,
      alpha,
      bEll,
      ellNext,
      outNext,
      closedEll,
      closedO,
      invHolds: invErr < 1e-11,
      invErr,
    });

    m = mNext;
    ell = ellNext;
    outAcc = outNext;
  }

  const kernelOut = outAcc / ell;
  const algebraicErr = Number.isNaN(kernelOut) ? Infinity : Math.abs(kernelOut - refOut);
  const proved = algebraicErr < 1e-11 && steps.every((s) => s.invHolds);

  return {
    refOut,
    kernelOut,
    algebraicErr,
    proved,
    bugMode,
    validLen: effLen,
    blockSize,
    steps,
  };
}

export function runMqaScheduler({
  lens = [620, 210, 930, 350, 490],
  blockKv = 64,
  splitKv = 4,
  numSms = 4,
  injectBug = false,
} = {}) {
  const tasks = [];
  const numKvPerQ = lens.map((l) => Math.ceil(l / blockKv));
  for (let q = 0; q < lens.length; q++) {
    const nkv = numKvPerQ[q];
    const count = Math.max(1, Math.ceil(nkv / splitKv));
    for (let c = 0; c < count; c++) {
      tasks.push({ q, kv: c * splitKv, numKv: nkv, lenQ: lens[q] });
    }
  }

  // Partition tasks evenly across SMs (mimicking DeepGEMM meta[0..S])
  const total = tasks.length;
  const meta = [];
  for (let sm = 0; sm <= numSms; sm++) {
    const idx = Math.floor((sm * total) / numSms);
    if (idx < total) {
      meta.push([tasks[idx].q, tasks[idx].kv]);
    } else {
      meta.push([lens.length, 0]);
    }
  }

  // Trace each CTA's while-loop and check the 3 tensorlean_assert invariants
  const trace = [];
  for (let sm = 0; sm < numSms; sm++) {
    const startIdx = Math.floor((sm * total) / numSms);
    const endIdx = Math.floor(((sm + 1) * total) / numSms);
    const [endQ, endKv] = meta[sm + 1];
    for (let idx = startIdx; idx < endIdx; idx++) {
      const t = tasks[idx];
      let kvVal = t.kv;
      if (injectBug && sm === 2 && idx === startIdx) {
        // Simulate off-by-one unaligned split / stale num_kv bug
        kvVal = t.kv + 1;
      }
      const inv1 = t.q < endQ || (t.q === endQ && kvVal < endKv);
      const inv2 = t.numKv === Math.ceil(t.lenQ / blockKv);
      const inv3 = (kvVal % splitKv === 0) && (kvVal === 0 || kvVal < t.numKv);
      trace.push({
        sm,
        q: t.q,
        kv: kvVal,
        lenQ: t.lenQ,
        numKv: t.numKv,
        endPair: [endQ, endKv],
        inv1,
        inv2,
        inv3,
        allHold: inv1 && inv2 && inv3,
      });
    }
  }

  return {
    lens,
    blockKv,
    splitKv,
    numSms,
    numKvPerQ,
    totalTasks: total,
    meta,
    trace,
    allInvariantsHold: trace.every((r) => r.allHold),
  };
}

export function computeFastDivmodParams(divisor) {
  const d = Math.floor(Number(divisor));
  if (!(d >= 1 && d <= 0x7fffffff)) {
    throw new Error('divisor must be in [1, 2^31 - 1]');
  }
  if (d === 1) {
    return { divisor: 1, multiplier: 0, shift1: 0, shift2: 0 };
  }
  let l = 0;
  while ((1n << BigInt(l)) < BigInt(d)) l++;
  const pow2l = 1n << BigInt(l);
  const dBig = BigInt(d);
  const mBig = ((1n << 32n) * (pow2l - dBig)) / dBig + 1n;
  return {
    divisor: d,
    multiplier: Number(mBig),
    shift1: 1,
    shift2: Math.max(0, l - 1),
  };
}

export function verifyFastDivmodV2(divisor, testDividends = null, breakEncoding = false) {
  const params = computeFastDivmodParams(divisor);
  const dBig = BigInt(params.divisor);
  const mBig = BigInt(params.multiplier);
  const s1 = BigInt(params.shift1);
  const s2 = BigInt(params.shift2);
  const encodedDivisor = breakEncoding ? params.divisor + 1 : params.divisor;

  const probes = testDividends || [
    0, 1, params.divisor - 1, params.divisor, params.divisor + 1,
    2 * params.divisor - 1, 2 * params.divisor,
    65535, 65536, 1048576, 0x3fffffff, 0x7ffffffe, 0x7fffffff,
  ].filter((v) => v >= 0);

  let allMatch = true;
  const rows = probes.map((n) => {
    const nBig = BigInt(n);
    const high = (nBig * mBig) >> 32n;
    const qFast = (((nBig - high) >> s1) + high) >> s2;
    const remFast = nBig - qFast * BigInt(encodedDivisor);
    const qExact = nBig / dBig;
    const remExact = nBig % dBig;
    const ok = qFast === qExact && remFast === remExact;
    if (!ok) allMatch = false;
    return {
      n,
      qFast: Number(qFast),
      qExact: Number(qExact),
      remFast: Number(remFast),
      remExact: Number(remExact),
      ok,
    };
  });

  return {
    ...params,
    encodedDivisor,
    encodingContractHolds: encodedDivisor === params.divisor,
    divmodContractHolds: allMatch,
    rows,
  };
}

export function simulateInt32Overflow({ batch = 2, heads = 32, seqlen = 65536, headDim = 512 } = {}) {
  const exactOffset = BigInt(batch) * BigInt(heads) * BigInt(seqlen) * BigInt(headDim);
  const maxI32 = 2147483647n;
  const wrappedI32 = Number(BigInt.asIntN(32, exactOffset));
  const overflowed = exactOffset > maxI32;
  return {
    exactOffset: exactOffset.toString(),
    maxI32: maxI32.toString(),
    wrappedI32,
    overflowed,
    severity: overflowed ? (wrappedI32 < 0 ? 'NEGATIVE_OOB_CRASH' : 'SILENT_WRAP_ALIAS') : 'SAFE_INT32',
  };
}

// =========================================================================
// M3: Spec/Numerics/Round.lean + StandardModel.lean + Real Float32 Pitfalls
// =========================================================================
export const FLOAT_FORMATS = {
  fp32: { id: 'fp32', name: 'IEEE-754 FP32', p: 24, emin: -126 },
  fp16: { id: 'fp16', name: 'IEEE-754 FP16', p: 11, emin: -14 },
  bf16: { id: 'bf16', name: 'BFloat16 (BF16)', p: 8, emin: -126 },
  fp8_e4m3: { id: 'fp8_e4m3', name: 'FP8 E4M3', p: 4, emin: -6 },
};

export function roundEven(y) {
  const f = Math.floor(y);
  const r = y - f;
  if (r < 0.5) return f;
  if (r > 0.5) return f + 1;
  return f % 2 === 0 ? f : f + 1;
}

export function ulp(p, emin, x) {
  const ax = Math.abs(x);
  const log2Floor = ax === 0 ? emin : Math.floor(Math.log2(ax));
  const exp = Math.max(log2Floor, emin) - (p - 1);
  return Math.pow(2, exp);
}

export function roundTo(p, emin, x) {
  if (!Number.isFinite(x)) return x;
  if (x === 0) return 0;
  const u = ulp(p, emin, x);
  return u * roundEven(x / u);
}

export function standardModelStepBound(p, emin, x) {
  const uRel = Math.pow(2, -p);
  const eta = Math.pow(2, emin - p);
  return uRel * Math.abs(x) + eta;
}

function f32BitsHex(v) {
  const buf = new ArrayBuffer(4);
  const dv = new DataView(buf);
  dv.setFloat32(0, v, false);
  return '0x' + dv.getUint32(0, false).toString(16).padStart(8, '0');
}

export function runSoftmaxCeBug(logits = [9, -9, -9], target = 0) {
  const n = logits.length;
  const t = Math.max(0, Math.min(n - 1, target));
  const f32 = Math.fround;

  // 1. Exact Float64 reference (log-sum-exp stabilized)
  const max64 = Math.max(...logits);
  const exps64 = logits.map((z) => Math.exp(z - max64));
  const sum64 = exps64.reduce((a, b) => a + b, 0);
  const probs64 = exps64.map((e) => e / sum64);
  const gradRef = probs64.map((p, i) => (i === t ? p - 1 : p));

  // 2. Standard naive PyTorch/JAX Float32 grad: exp(z - max) / sum(exp(z - max)) - one_hot
  const z32 = logits.map((v) => f32(v));
  const max32 = Math.max(...z32);
  const exps32 = z32.map((z) => f32(Math.exp(f32(z - max32))));
  let sum32 = f32(0);
  for (const e of exps32) sum32 = f32(sum32 + e);
  const probs32 = exps32.map((e) => f32(e / sum32));
  const gradNaive = probs32.map((p, i) => f32(i === t ? f32(p - f32(1)) : p));

  // 3. DeepMind arXiv:2610.31642 fixed Float32 grad:
  // d = z - z[t], m = -logsumexp(delete(d, t)), g = exp(d - softplus(-m)), g[t] = -exp(-softplus(m))
  const zt = z32[t];
  const d32 = z32.map((z) => f32(z - zt));
  const others = d32.filter((_, i) => i !== t);
  const maxOther = Math.max(...others);
  let sumOtherExp = f32(0);
  for (const v of others) sumOtherExp = f32(sumOtherExp + f32(Math.exp(f32(v - maxOther))));
  const lseOther = f32(maxOther + f32(Math.log(sumOtherExp)));
  const m32 = f32(-lseOther);
  const softplus = (x) => (x > 20 ? x : f32(Math.log1p(f32(Math.exp(x)))));
  const spNegM = softplus(f32(-m32));
  const spPosM = softplus(m32);
  const gradFixed = d32.map((dv, i) => (i === t ? f32(-f32(Math.exp(f32(-spPosM)))) : f32(Math.exp(f32(dv - spNegM)))));

  const absErrNaive = Math.abs(gradNaive[t] - gradRef[t]);
  const relErrNaive = gradRef[t] !== 0 ? absErrNaive / Math.abs(gradRef[t]) : 0;
  const absErrFixed = Math.abs(gradFixed[t] - gradRef[t]);
  const relErrFixed = gradRef[t] !== 0 ? absErrFixed / Math.abs(gradRef[t]) : 0;

  return {
    logits: z32,
    target: t,
    gradRef,
    gradNaive,
    gradFixed,
    targetBitsNaive: f32BitsHex(gradNaive[t]),
    targetBitsFixed: f32BitsHex(gradFixed[t]),
    absErrNaive,
    relErrNaive,
    absErrFixed,
    relErrFixed,
  };
}

export function runResolveFloatPitfalls() {
  // 1. Mirage #793/#840: sentinel -50000 collision
  const scores = [-50000, -50001, -49999];
  const mirageMask = scores.map((s) => (s <= -50000 ? -Infinity : s));
  // 2. LUCE #1026: argmax skipping NaN & returning -1
  const logitsWithNan = [1.2, NaN, 0.8];
  let torchArgmax = 0;
  for (let i = 0; i < logitsWithNan.length; i++) {
    if (Number.isNaN(logitsWithNan[i])) { torchArgmax = i; break; }
    if (logitsWithNan[i] > logitsWithNan[torchArgmax]) torchArgmax = i;
  }
  let luceIdx = -1;
  let luceBest = -Infinity;
  for (let i = 0; i < logitsWithNan.length; i++) {
    if (logitsWithNan[i] > luceBest) { luceBest = logitsWithNan[i]; luceIdx = i; }
  }
  const allNan = [NaN, -Infinity, NaN];
  let luceAllNanIdx = -1;
  let luceAllNanBest = -Infinity;
  for (let i = 0; i < allNan.length; i++) {
    if (allNan[i] > luceAllNanBest) { luceAllNanBest = allNan[i]; luceAllNanIdx = i; }
  }
  // 3. Mirage #840: pre-norm sum overflow in FP16
  const fp16Huge = [40000, 40000];
  const fp16Sum = roundTo(11, -14, fp16Huge[0] + fp16Huge[1]); // > 65504 -> overflows if clamped, or Inf in real IEEE FP16
  const fp16InfOverflow = Math.abs(fp16Sum) > 65504;

  return {
    mirageSentinel: {
      input: scores,
      maskedByBug: mirageMask,
      falseMaskAtMinus50000: mirageMask[0] === -Infinity,
    },
    luceArgmax: {
      logitsWithNan,
      pytorchWinner: torchArgmax,
      luceBugWinner: luceIdx,
      allNanWinner: luceAllNanIdx,
    },
    mirageOverflow: {
      inputs: fp16Huge,
      rawSum: fp16Sum,
      exceedsFp16Max: fp16InfOverflow,
    },
  };
}

export function propagateRoundoffTree({ formatId = 'bf16', vecLen = 128, scale = 1.5, seed = 42 } = {}) {
  const fmt = FLOAT_FORMATS[formatId] || FLOAT_FORMATS.bf16;
  const u = Math.pow(2, -fmt.p);
  const eta = Math.pow(2, fmt.emin - fmt.p);

  // Deterministic PRNG
  let s = seed >>> 0;
  const nextRand = () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return (s / 4294967296) * 2 - 1;
  };

  let maxObservedErr = 0;
  let maxTheoryBound = 0;
  let sampleReal = 0;
  let sampleFloat = 0;

  for (let trial = 0; trial < 200; trial++) {
    let realAcc = 0;
    let fltAcc = 0;
    let gammaBound = 0; // Inductive round-off bound via StandardModel.lean
    for (let i = 0; i < vecLen; i++) {
      const x = nextRand() * scale;
      const y = nextRand() * scale;
      const rx = roundTo(fmt.p, fmt.emin, x);
      const ry = roundTo(fmt.p, fmt.emin, y);
      const prodReal = rx * ry;
      const prodFlt = roundTo(fmt.p, fmt.emin, prodReal);
      const mulErr = u * Math.abs(prodReal) + eta;

      realAcc += prodReal;
      const nextSumRaw = fltAcc + prodFlt;
      fltAcc = roundTo(fmt.p, fmt.emin, nextSumRaw);
      const addErr = u * (Math.abs(realAcc) + gammaBound + mulErr) + eta;
      gammaBound = (1 + u) * gammaBound + mulErr + addErr;
    }
    const obs = Math.abs(fltAcc - realAcc);
    if (obs > maxObservedErr) maxObservedErr = obs;
    if (gammaBound > maxTheoryBound) maxTheoryBound = gammaBound;
    if (trial === 0) { sampleReal = realAcc; sampleFloat = fltAcc; }
  }

  return {
    format: fmt,
    vecLen,
    scale,
    uRel: u,
    etaSubnormal: eta,
    sampleReal,
    sampleFloat,
    maxObservedErr,
    maxTheoryBound,
    triangleHolds: maxObservedErr <= maxTheoryBound,
  };
}

// =========================================================================
// M4: TensorLean vs RESOLVE Comparison & Qwen4-35B-A3B Quantized Roofline
// =========================================================================
export const PARADIGM_COMPARE = [
  {
    dim: '验证对象',
    tensorlean: '编译后的 PTX 汇编 (CUDA / CuTe / Triton / TileLang)',
    resolve: 'GPU 实跑 SASS 二进制 + 单线程缩减版 CUDA',
  },
  {
    dim: '并发处理',
    tensorlean: '符号 Happens-Before DAG -> Push/Pull 归约成串行',
    resolve: 'NVBit 插随机延迟实跑测确定性 (88s/kernel)，再由 Agent 降并发',
  },
  {
    dim: '参数范围',
    tensorlean: '全输入全形状符号化证明 (捕获 34 个特定形状 Bug)',
    resolve: '固定部署形状 + 批大小 (按实际模型切片验证)',
  },
  {
    dim: '浮点处理',
    tensorlean: '三角不等式: 实数代数零误差 + 线性舍入误差归纳上界 ε',
    resolve: '主体按实数证明等价；关键分支/argmax 按精确 IEEE-754 浮点证明',
  },
  {
    dim: '规格规模',
    tensorlean: '数学与布局解耦，平均 15:1 源码-规格比 (151K -> 10.3K)',
    resolve: '双方向校验：参考实现自洽 + 函数唯一性紧致定理',
  },
  {
    dim: '代表战果',
    tensorlean: '143 核 / 2,078 实例：1,180 证通 + 72 个生产 Bug',
    resolve: 'Mirage / LUCE / FlashMoE 三大 Mega-kernel：6 PR 已合 4',
  },
];

export function computeQwen4Roofline({ quantMode = 'q4_k_m', seqLen = 2048, bwGBs = 936 } = {}) {
  // Verified from mostlyquantized.com Issue 03 (Qwen4-35B-A3B 882 GGUF tensors)
  const kvF16MB = (seqLen * 20 * 1024) / 1e6; // 20 KiB/tok F16 QSA KV = 41.94 MB @ L=2048
  const gdnStateMB = 131.9; // O(1) F32 state R+W across 30 GDN layers
  const pleAdapterMB = 12.0; // Layer-1 PLE adapter (plus 1.41 KB NVMe Engram lookup)
  let hcMB, moeMB, attnWeightsMB, lmHeadMB, label;

  if (quantMode === 'bf16') {
    label = '全量 BF16 (111.1 GB)';
    hcMB = 687.4;
    moeMB = 2900.0; // 8/256 active experts in BF16 (~1.45B params * 2B)
    attnWeightsMB = 1650.0;
    lmHeadMB = 1018.0; // 248,320 * 2048 * 2B
  } else if (quantMode === 'surgical_q8') {
    label = 'Q4_K_M + 手术刀 Q8_0 HC (省 315.8 MB/tok)';
    hcMB = 687.4 - 315.8; // 371.6 MB (hc_inject kept BF16, hc_down/up Q8_0)
    moeMB = 769.9;
    attnWeightsMB = 850.1;
    lmHeadMB = 417.2;
  } else {
    label = '默认 Q4_K_M (56.83B -> 3.32B 活跃)';
    hcMB = 687.4;
    moeMB = 769.9;
    attnWeightsMB = 850.1;
    lmHeadMB = 417.2;
  }

  const attnTotalMB = attnWeightsMB + gdnStateMB + kvF16MB;
  const pleNvmeKB = 1.41; // 16 hashed rows * 88 B off NVMe (0 VRAM)
  const totalDRAM_MB = hcMB + moeMB + attnTotalMB + pleAdapterMB + lmHeadMB;
  const gflopPerTok = 6.65;
  const arithmeticIntensity = gflopPerTok / (totalDRAM_MB / 1000);
  const solTokPerSec = (bwGBs * 1000) / totalDRAM_MB;

  return {
    label,
    quantMode,
    seqLen,
    bwGBs,
    slices: [
      { name: '03 3:1 混合注意力 (30 GDN + 10 QSA + 状态/KV)', mb: attnTotalMB, color: '#34d399' },
      { name: '02 256 专家 MoE (8/256 活跃 + 共享 + 路由)', mb: moeMB, color: '#38bdf8' },
      { name: '01 4 路残差 HC (0.98% 参数 BF16)', mb: hcMB, color: '#fb7185' },
      { name: '05 非绑定 LM Head (248,320 Q6_K) + MTP', mb: lmHeadMB, color: '#fbbf24' },
      { name: '04 Layer-1 PLE 适配器 (1.41 KB NVMe 0 VRAM)', mb: pleAdapterMB, color: '#a78bfa' },
    ],
    pleNvmeKB,
    kvF16MB,
    totalDRAM_MB,
    hcSharePct: (hcMB / totalDRAM_MB) * 100,
    arithmeticIntensity,
    solTokPerSec,
  };
}
