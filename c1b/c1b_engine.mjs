/**
 * c1b_engine.mjs
 * 1:1 exact BigInt port of solarkennedy/c1bhttpd core algorithms:
 *   - src/perm.rs: 4-round Feistel 48-bit keyed permutation (splitmix round)
 *   - src/table.rs: 128-byte (1024-bit) buckets, implicit high-bit addressing + 2-choice Cuckoo + backwards grow()
 *   - src/siphash.rs: SipHash-2-4 (RFC/paper reference-vector verified)
 *   - src/tcp.rs: Stateless SYN cookie gate, exact seq/ack blind-injection defense, dual sweep cursors & follow_moves
 *   - ARCHITECTURE.md: Measured benchmarks (DS923+ 1B & Core Ultra 9 275HX 1GbE) + link budget math
 */

export const BUCKET_BITS = 1024;
export const WORDS = 16; // 16 * 64 = 1024 bits = 128 bytes (2 cache lines)
export const MAX_SLOTS = 10;
export const COUNTY_BITS = 12;
export const AGE_BITS = 2;
export const FIXED_FRONT_BITS = COUNTY_BITS + AGE_BITS + 1; // 15 bits (county+1, age, alt)
export const MAX_COUNTY = (1 << COUNTY_BITS) - 2; // 4094
export const MAX_KICKS = 500;
export const DEAD_AGE = 3;
export const COOKIE_EPOCH_MS = 64000;
export const FULL_BUCKETS_1B = 104857600; // 104.9M buckets -> 12.5 GiB

export const MASK_64 = (1n << 64n) - 1n;
export const MASK_48 = (1n << 48n) - 1n;
export const MASK_32 = (1n << 32n) - 1n;
export const MASK_16 = (1n << 16n) - 1n;

export const u64 = (x) => BigInt.asUintN(64, x);
export const u32 = (x) => BigInt.asUintN(32, x);

export function rotl64(x, n) {
  const b = BigInt(n);
  const v = u64(x);
  return u64((v << b) | (v >> (64n - b)));
}

export function splitmix64(stateObj) {
  stateObj.s = u64(stateObj.s + 0x9e3779b97f4a7c15n);
  let z = stateObj.s;
  z = u64((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n);
  z = u64((z ^ (z >> 27n)) * 0x94d049bb133111ebn);
  return u64(z ^ (z >> 31n));
}

export const C1B_BENCHMARK_FACTS = {
  kernelTcpSockBytes: {
    tcpSock: 2368,
    socketInode: 832,
    openFile: 256,
    dentry: 192,
    epollEntry: 128,
    totalApprox: 4000,
    forOneBillionTB: 4.0,
  },
  recordBits: {
    tag: 22,
    whichBucket: 1,
    age: 2,
    county: 12,
    sndNxt: 32,
    rcvNxt: 32,
    total: 101,
    infoTheoreticalMinAddressBits: 19.5,
    actualAddressBits: 23,
  },
  measuredInMemory1B: {
    machine: "Synology DS923+ (Ryzen R1600, 32 GB RAM, 1 thread)",
    connectionsHeld: 1000000000,
    evicted: 0,
    processMemoryGiB: 12.51,
    bytesPerConnection: 13.4,
    tableFillPct: 95.4,
    connPerSec: 264000,
    fillMinutes: 62,
    randomLookupNs: 482,
    finalDoublingSec: 34.6,
    alertFullScanSec: 9.1,
    alert312kCountySec: 9.7,
    keepalivePassCpuSec: 46,
    keepaliveProbesPerSec: 1400000,
  },
  measuredReal1GbE: {
    machine: "Core Ultra 9 275HX laptop + Synology loadgen over 1GbE switch",
    clientsAttempted: 1020000000,
    connected: 1018637006,
    connectedPct: 99.87,
    timeTo1B: "3 hours, 5 minutes",
    newConnPerSec: 90000,
    serverMemoryGiB: 12.54,
    stillConnectedAfter17h: 1018566801,
    keepalives17h: 2090000000,
    droppedByMistake: 70205,
    droppedPct: 0.007,
    countyAlertSubscribers: 1018540,
  },
  cuckooMaxFillPct: {
    slots4: 95.8,
    slots5: 97.1,
    slots8: 98.8,
    slots9and10: 99.1,
    designTarget: 97.0,
  },
  sampleCounties: [
    { code: "OKC109", name: "Oklahoma County, OK", idx: 1234, color: "#38bdf8" },
    { code: "TXC201", name: "Harris County, TX", idx: 2048, color: "#34d399" },
    { code: "CAC037", name: "Los Angeles, CA", idx: 412, color: "#fbbf24" },
    { code: "NYC061", name: "New York County, NY", idx: 889, color: "#a78bfa" },
    { code: "FLC086", name: "Miami-Dade, FL", idx: 1510, color: "#fb7185" },
    { code: "KSC173", name: "Sedgwick County, KS", idx: 3001, color: "#f97316" },
  ],
};

export function parseIpv4Port(str) {
  const m = String(str || "")
    .trim()
    .match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3}):(\d{1,5})$/);
  if (!m) return null;
  const octets = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
  const port = Number(m[5]);
  if (octets.some((o) => o < 0 || o > 255) || port < 0 || port > 65535) return null;
  const ip =
    ((BigInt(octets[0]) << 24n) |
      (BigInt(octets[1]) << 16n) |
      (BigInt(octets[2]) << 8n) |
      BigInt(octets[3])) &
    MASK_32;
  return (ip << 16n) | BigInt(port);
}

export function formatIpv4Port(addr48) {
  const v = BigInt(addr48) & MASK_48;
  const port = Number(v & MASK_16);
  const ip = Number((v >> 16n) & MASK_32);
  const a = (ip >>> 24) & 255;
  const b = (ip >>> 16) & 255;
  const c = (ip >>> 8) & 255;
  const d = ip & 255;
  return `${a}.${b}.${c}.${d}:${port}`;
}

/**
 * 4-round Feistel network over `bits` (even, 2..62), matching src/perm.rs
 */
function feistelRound(x, key) {
  let v = u64(x + key);
  v = u64(v ^ (v >> 30n));
  v = u64(v * 0xbf58476d1ce4e5b9n);
  v = u64(v ^ (v >> 27n));
  v = u64(v * 0x94d049bb133111ebn);
  return u64(v ^ (v >> 31n));
}

export class Perm {
  constructor(bits, keys) {
    if (bits % 2 !== 0 || bits < 2 || bits > 62) {
      throw new Error(`Perm bits must be even in 2..62, got ${bits}`);
    }
    this.bits = bits;
    this.half = bits / 2;
    this.keys = keys.map((k) => u64(k));
    this.mask = (1n << BigInt(this.half)) - 1n;
  }

  apply(x) {
    const h = BigInt(this.half);
    const m = this.mask;
    const vx = BigInt(x);
    let l = vx >> h;
    let r = vx & m;
    for (let i = 0; i < this.keys.length; i++) {
      const f = feistelRound(r, this.keys[i]) & m;
      const nextL = r;
      const nextR = l ^ f;
      l = nextL;
      r = nextR;
    }
    return (l << h) | r;
  }

  applyTrace(x) {
    const h = BigInt(this.half);
    const m = this.mask;
    const vx = BigInt(x);
    let l = vx >> h;
    let r = vx & m;
    const rounds = [{ step: 0, l, r, f: 0n, combined: (l << h) | r }];
    for (let i = 0; i < this.keys.length; i++) {
      const f = feistelRound(r, this.keys[i]) & m;
      const nextL = r;
      const nextR = l ^ f;
      l = nextL;
      r = nextR;
      rounds.push({ step: i + 1, l, r, f, combined: (l << h) | r });
    }
    return rounds;
  }

  invert(y) {
    const h = BigInt(this.half);
    const m = this.mask;
    const vy = BigInt(y);
    let l = vy >> h;
    let r = vy & m;
    for (let i = this.keys.length - 1; i >= 0; i--) {
      const f = feistelRound(l, this.keys[i]) & m;
      const nextL = r ^ f;
      const nextR = l;
      l = nextL;
      r = nextR;
    }
    return (l << h) | r;
  }
}

/**
 * Bucket layout & bijection locating logic, matching src/table.rs Layout
 */
export class Layout {
  constructor(buckets, keyBits = 48) {
    const bBig = BigInt(buckets);
    const maxK = 1n << BigInt(keyBits);
    if (bBig <= 0n || bBig > maxK) {
      throw new Error(`Invalid bucket count ${buckets} for keyBits=${keyBits}`);
    }
    this.buckets = Number(buckets);
    this.bucketsBig = bBig;
    this.keyBits = keyBits;
    // range = ceil(2^keyBits / buckets)
    const range = (maxK + bBig - 1n) / bBig;
    const rMinus1 = range - 1n;
    const bitLen = rMinus1 === 0n ? 0 : rMinus1.toString(2).length;
    this.tagBits = Math.max(1, bitLen);
    this.frontBits = this.tagBits + FIXED_FRONT_BITS;
    const slotBits = this.frontBits + 64;
    this.slots = Math.min(Math.floor(BUCKET_BITS / slotBits), MAX_SLOTS);
    if (this.slots < 1) {
      throw new Error(`Table too small for keyBits=${keyBits}`);
    }
  }

  start(b) {
    const bBig = BigInt(b);
    const num = bBig << BigInt(this.keyBits);
    return (num + this.bucketsBig - 1n) / this.bucketsBig;
  }

  locate(h) {
    const hBig = BigInt(h);
    const bBig = (hBig * this.bucketsBig) >> BigInt(this.keyBits);
    const tag = hBig - this.start(bBig);
    return { bucket: Number(bBig), bucketBig: bBig, tag };
  }

  capacity() {
    return this.buckets * this.slots;
  }

  frontTotalBits() {
    return this.slots * this.frontBits;
  }

  backTotalBits() {
    return this.slots * 64;
  }

  paddingBits() {
    return BUCKET_BITS - this.frontTotalBits() - this.backTotalBits();
  }
}

function getBits(words, off, width) {
  const i = Math.floor(off / 64);
  const s = BigInt(off % 64);
  let v = words[i] >> s;
  if ((off % 64) + width > 64) {
    v |= words[i + 1] << (64n - s);
  }
  if (width === 64) return u64(v);
  return v & ((1n << BigInt(width)) - 1n);
}

function setBits(words, off, width, val) {
  const i = Math.floor(off / 64);
  const s = BigInt(off % 64);
  const v = BigInt(val);
  const mask = width === 64 ? MASK_64 : (1n << BigInt(width)) - 1n;
  words[i] = u64((words[i] & u64(~(mask << s))) | u64(v << s));
  if ((off % 64) + width > 64) {
    const hi = 64n - s;
    words[i + 1] = u64((words[i + 1] & u64(~(mask >> hi))) | u64(v >> hi));
  }
}

/**
 * Compact 128-byte-per-bucket 2-choice Cuckoo hash table with implicit addressing
 */
export class Table {
  constructor(buckets, seed = 0x51a7c1b48001n, keyBits = 48) {
    this.layout = new Layout(buckets, keyBits);
    this.buckets = Array.from({ length: buckets }, () => new BigUint64Array(WORDS));
    const sObj = { s: u64(BigInt(seed)) };
    const mkKeys = () => [
      splitmix64(sObj),
      splitmix64(sObj),
      splitmix64(sObj),
      splitmix64(sObj),
    ];
    this.perms = [new Perm(keyBits, mkKeys()), new Perm(keyBits, mkKeys())];
    this.rng = { s: splitmix64(sObj) };
    this.len = 0;
    this.moves = [];
    this.lastTrace = [];
  }

  front(b, slot) {
    const fw = this.layout.frontBits;
    const f = getBits(this.buckets[b], slot * fw, fw);
    return {
      countyPlus1: Number(f & ((1n << BigInt(COUNTY_BITS)) - 1n)),
      age: Number((f >> BigInt(COUNTY_BITS)) & ((1n << BigInt(AGE_BITS)) - 1n)),
      alt: Number((f >> BigInt(COUNTY_BITS + AGE_BITS)) & 1n),
      tag: f >> BigInt(FIXED_FRONT_BITS),
    };
  }

  setFront(b, slot, f) {
    const fw = this.layout.frontBits;
    const v =
      BigInt(f.countyPlus1) |
      (BigInt(f.age) << BigInt(COUNTY_BITS)) |
      (BigInt(f.alt) << BigInt(COUNTY_BITS + AGE_BITS)) |
      (BigInt(f.tag) << BigInt(FIXED_FRONT_BITS));
    setBits(this.buckets[b], slot * fw, fw, v);
  }

  backIndex(slot) {
    return WORDS - this.layout.slots + slot;
  }

  find(addr) {
    const a = BigInt(addr);
    for (let alt = 0; alt < 2; alt++) {
      const { bucket, tag } = this.layout.locate(this.perms[alt].apply(a));
      for (let slot = 0; slot < this.layout.slots; slot++) {
        const f = this.front(bucket, slot);
        if (f.countyPlus1 !== 0 && f.alt === alt && f.tag === tag) {
          return { bucket, slot, alt, tag };
        }
      }
    }
    return null;
  }

  recordAt(bucket, slot) {
    const f = this.front(bucket, slot);
    if (f.countyPlus1 === 0) return null;
    const h = this.layout.start(bucket) + f.tag;
    const back = this.buckets[bucket][this.backIndex(slot)];
    return {
      addr: this.perms[f.alt].invert(h),
      county: f.countyPlus1 - 1,
      age: f.age,
      alt: f.alt,
      tag: f.tag,
      sndNxt: Number(back & MASK_32),
      rcvNxt: Number((back >> 32n) & MASK_32),
    };
  }

  countyAt(bucket, slot) {
    const f = this.front(bucket, slot);
    return f.countyPlus1 === 0 ? null : f.countyPlus1 - 1;
  }

  setAgeAt(bucket, slot, age) {
    const f = this.front(bucket, slot);
    if (f.countyPlus1 === 0) return false;
    f.age = age & ((1 << AGE_BITS) - 1);
    this.setFront(bucket, slot, f);
    return true;
  }

  setAge(addr, age) {
    const loc = this.find(addr);
    if (!loc) return false;
    return this.setAgeAt(loc.bucket, loc.slot, age);
  }

  setSeq(addr, sndNxt, rcvNxt) {
    const loc = this.find(addr);
    if (!loc) return false;
    const i = this.backIndex(loc.slot);
    this.buckets[loc.bucket][i] = (BigInt(sndNxt >>> 0) | (BigInt(rcvNxt >>> 0) << 32n));
    return true;
  }

  write(b, slot, alt, tag, rec) {
    this.setFront(b, slot, {
      countyPlus1: rec.county + 1,
      age: rec.age ?? 0,
      alt,
      tag,
    });
    const i = this.backIndex(slot);
    this.buckets[b][i] = BigInt((rec.sndNxt ?? 0) >>> 0) | (BigInt((rec.rcvNxt ?? 0) >>> 0) << 32n);
  }

  freeSlot(b) {
    for (let s = 0; s < this.layout.slots; s++) {
      if (this.front(b, s).countyPlus1 === 0) return s;
    }
    return null;
  }

  get(addr) {
    const loc = this.find(addr);
    if (!loc) return null;
    return this.recordAt(loc.bucket, loc.slot);
  }

  wantsGrowth() {
    return this.len * 10 > this.layout.capacity() * 9;
  }

  insert(rec) {
    const origAddr = BigInt(rec.addr);
    if (origAddr >> BigInt(this.layout.keyBits) !== 0n) {
      throw new Error("addr exceeds keyBits");
    }
    if (rec.county < 0 || rec.county > MAX_COUNTY) {
      throw new Error("county out of range");
    }
    this.moves = [];
    this.lastTrace = [];
    if (this.find(origAddr)) {
      return { ok: false, error: "Exists" };
    }
    this.len += 1;
    let cur = {
      addr: origAddr,
      county: rec.county,
      age: rec.age ?? 0,
      sndNxt: rec.sndNxt ?? 1000,
      rcvNxt: rec.rcvNxt ?? 2000,
    };
    let curFrom = null;

    for (let kick = 0; kick < MAX_KICKS; kick++) {
      const homes = [
        this.layout.locate(this.perms[0].apply(cur.addr)),
        this.layout.locate(this.perms[1].apply(cur.addr)),
      ];
      for (let alt = 0; alt < 2; alt++) {
        const slot = this.freeSlot(homes[alt].bucket);
        if (slot !== null) {
          this.write(homes[alt].bucket, slot, alt, homes[alt].tag, cur);
          if (curFrom !== null && cur.addr !== origAddr && curFrom !== homes[alt].bucket) {
            this.moves.push({
              addr: cur.addr,
              county: cur.county,
              from: curFrom,
              to: homes[alt].bucket,
            });
          }
          this.lastTrace.push({
            step: kick,
            kind: "place",
            addr: cur.addr,
            homes: homes.map((h) => h.bucket),
            bucket: homes[alt].bucket,
            slot,
            alt,
          });
          return { ok: true, kicks: kick, bucket: homes[alt].bucket, slot, moves: this.moves, trace: this.lastTrace };
        }
      }
      // Both buckets full: kick a random slot
      const r = splitmix64(this.rng);
      const alt = Number(r & 1n);
      const slot = Number((r >> 1n) % BigInt(this.layout.slots));
      const { bucket, tag } = homes[alt];
      const victim = this.recordAt(bucket, slot);
      this.write(bucket, slot, alt, tag, cur);
      if (curFrom !== null && cur.addr !== origAddr && curFrom !== bucket) {
        this.moves.push({
          addr: cur.addr,
          county: cur.county,
          from: curFrom,
          to: bucket,
        });
      }
      this.lastTrace.push({
        step: kick,
        kind: "kick",
        addr: cur.addr,
        homes: homes.map((h) => h.bucket),
        bucket,
        slot,
        alt,
        victimAddr: victim.addr,
      });
      cur = victim;
      curFrom = bucket;
    }

    this.len -= 1;
    return { ok: false, error: "Full", displaced: cur, kicks: MAX_KICKS, trace: this.lastTrace };
  }

  remove(addr) {
    const loc = this.find(addr);
    if (!loc) return null;
    const rec = this.recordAt(loc.bucket, loc.slot);
    this.setFront(loc.bucket, loc.slot, { countyPlus1: 0, age: 0, alt: 0, tag: 0n });
    this.len -= 1;
    return rec;
  }

  /**
   * Double bucket count in place from top bucket down to 0, zero rehashing.
   */
  grow() {
    const oldLayout = this.layout;
    const newLayout = new Layout(oldLayout.buckets * 2, oldLayout.keyBits);
    if (newLayout.slots < oldLayout.slots) {
      throw new Error("split bucket must fit in halves");
    }
    const extra = Array.from({ length: oldLayout.buckets }, () => new BigUint64Array(WORDS));
    this.buckets.push(...extra);

    const splits = [];
    for (let b = oldLayout.buckets - 1; b >= 0; b--) {
      const moving = [];
      this.layout = oldLayout;
      for (let slot = 0; slot < oldLayout.slots; slot++) {
        const f = this.front(b, slot);
        if (f.countyPlus1 !== 0) {
          moving.push({ alt: f.alt, rec: this.recordAt(b, slot) });
        }
      }
      this.buckets[b].fill(0n);
      this.layout = newLayout;
      for (const item of moving) {
        const { bucket: nb, tag } = newLayout.locate(this.perms[item.alt].apply(item.rec.addr));
        const slot = this.freeSlot(nb);
        if (slot === null) throw new Error("half of split bucket has no room");
        this.write(nb, slot, item.alt, tag, item.rec);
        if (splits.length < 32) {
          splits.push({ oldB: b, newB: nb, addr: item.rec.addr });
        }
      }
    }
    this.layout = newLayout;
    return {
      oldBuckets: oldLayout.buckets,
      newBuckets: newLayout.buckets,
      oldTagBits: oldLayout.tagBits,
      newTagBits: newLayout.tagBits,
      oldSlots: oldLayout.slots,
      newSlots: newLayout.slots,
      sampleSplits: splits,
    };
  }
}

/**
 * SipHash-2-4 matching src/siphash.rs
 */
function sipRound(v) {
  v[0] = u64(v[0] + v[1]);
  v[1] = rotl64(v[1], 13) ^ v[0];
  v[0] = rotl64(v[0], 32);
  v[2] = u64(v[2] + v[3]);
  v[3] = rotl64(v[3], 16) ^ v[2];
  v[0] = u64(v[0] + v[3]);
  v[3] = rotl64(v[3], 21) ^ v[0];
  v[2] = u64(v[2] + v[1]);
  v[1] = rotl64(v[1], 17) ^ v[2];
  v[2] = rotl64(v[2], 32);
}

function readLeU64(bytes, off) {
  let out = 0n;
  for (let i = 0; i < 8; i++) {
    out |= BigInt(bytes[off + i]) << BigInt(i * 8);
  }
  return out;
}

export function siphash24(key, bytes) {
  const k0 = u64(key[0]);
  const k1 = u64(key[1]);
  const v = [
    k0 ^ 0x736f6d6570736575n,
    k1 ^ 0x646f72616e646f6dn,
    k0 ^ 0x6c7967656e657261n,
    k1 ^ 0x7465646279746573n,
  ];
  const fullChunks = Math.floor(bytes.length / 8);
  for (let c = 0; c < fullChunks; c++) {
    const m = readLeU64(bytes, c * 8);
    v[3] ^= m;
    sipRound(v);
    sipRound(v);
    v[0] ^= m;
  }
  const last = new Uint8Array(8);
  const remStart = fullChunks * 8;
  for (let i = remStart; i < bytes.length; i++) {
    last[i - remStart] = bytes[i];
  }
  last[7] = bytes.length & 0xff;
  const m = readLeU64(last, 0);
  v[3] ^= m;
  sipRound(v);
  sipRound(v);
  v[0] ^= m;
  v[2] ^= 0xffn;
  for (let i = 0; i < 4; i++) {
    sipRound(v);
  }
  return u64(v[0] ^ v[1] ^ v[2] ^ v[3]);
}

export function computeSynCookie(cookieKey, addr48, clientIsn, epoch) {
  const m = new Uint8Array(20);
  const a = BigInt(addr48);
  for (let i = 0; i < 8; i++) m[i] = Number((a >> BigInt(i * 8)) & 0xffn);
  const c = BigInt(clientIsn >>> 0);
  for (let i = 0; i < 4; i++) m[8 + i] = Number((c >> BigInt(i * 8)) & 0xffn);
  const e = BigInt(epoch);
  for (let i = 0; i < 8; i++) m[12 + i] = Number((e >> BigInt(i * 8)) & 0xffn);
  return Number(siphash24(cookieKey, m) & MASK_32);
}

/**
 * Interactive Mini-Server simulating src/tcp.rs stateless handshake, exact-match defense & dual cursors
 */
export class C1bMiniServer {
  constructor({ buckets = 64, keyBits = 48, seed = 0xc1b2026n } = {}) {
    this.table = new Table(buckets, seed, keyBits);
    this.cookieKey = [0x0123456789abcdefn, 0xfedcba9876543210n];
    this.busy = new Map();
    this.keepalivePos = 0;
    this.fanouts = [];
    this.stats = {
      synsStateless: 0,
      synFloodDropped: 0,
      accepted: 0,
      resetsSent: 0,
      bareAcks: 0,
      keepalivesSent: 0,
      expired: 0,
      alertsSent: 0,
      movedAheadSkipped: 0,
      movedBehindOwed: 0,
    };
  }

  cookie(addr, clientIsn, epoch) {
    return computeSynCookie(this.cookieKey, addr, clientIsn, epoch);
  }

  handleSegment(seg, nowMs) {
    const addr = BigInt(seg.addr);
    const epoch = Math.floor(nowMs / COOKIE_EPOCH_MS);
    const existing = this.table.get(addr);

    if (existing) {
      if (seg.rst) {
        if ((seg.seq >>> 0) === existing.rcvNxt) {
          this.table.remove(addr);
          this.busy.delete(addr.toString());
          return { action: "RST_ACCEPTED_DROP", tableBytesDelta: 0, connCount: this.table.len };
        }
        this.stats.bareAcks++;
        return {
          action: "BLIND_RST_REJECTED_BARE_ACK",
          replyFlags: "ACK",
          seq: existing.sndNxt,
          ack: existing.rcvNxt,
          tableBytesDelta: 0,
        };
      }
      if (!seg.ackFlag) {
        return { action: "IGNORED_NO_ACK", tableBytesDelta: 0 };
      }
      if ((seg.ack >>> 0) === existing.sndNxt && existing.age !== 0) {
        this.table.setAge(addr, 0);
      }
      if ((seg.seq >>> 0) !== existing.rcvNxt || (seg.ack >>> 0) !== existing.sndNxt) {
        this.stats.bareAcks++;
        return {
          action: "EXACT_MATCH_MISMATCH_BARE_ACK",
          replyFlags: "ACK",
          seq: existing.sndNxt,
          ack: existing.rcvNxt,
          tableBytesDelta: 0,
        };
      }
      if (seg.fin) {
        this.table.remove(addr);
        this.busy.delete(addr.toString());
        return { action: "FIN_CLOSE", replyFlags: "FIN|ACK", tableBytesDelta: 0 };
      }
      return { action: "IDLE_KEEPALIVE_ACKED", tableBytesDelta: 0 };
    }

    // Unknown connection: stateless gate
    if (seg.rst) return { action: "UNKNOWN_RST_IGNORED", tableBytesDelta: 0 };
    if (seg.syn && !seg.ackFlag) {
      const iss = this.cookie(addr, seg.seq >>> 0, epoch);
      this.stats.synsStateless++;
      return {
        action: "STATELESS_SYN_ACK",
        replyFlags: "SYN|ACK",
        iss,
        ack: ((seg.seq >>> 0) + 1) >>> 0,
        tableBytesDelta: 0,
      };
    }
    if (!seg.ackFlag) {
      return { action: "UNKNOWN_NON_ACK_RST", replyFlags: "RST|ACK", tableBytesDelta: 0 };
    }
    const clientIsn = ((seg.seq >>> 0) - 1) >>> 0;
    const iss = ((seg.ack >>> 0) - 1) >>> 0;
    const valid =
      iss === this.cookie(addr, clientIsn, epoch) ||
      (epoch > 0 && iss === this.cookie(addr, clientIsn, epoch - 1));
    if (!valid) {
      this.stats.synFloodDropped++;
      this.stats.resetsSent++;
      return { action: "INVALID_COOKIE_RST", replyFlags: "RST", tableBytesDelta: 0 };
    }
    if (!seg.payload || seg.payload.length === 0) {
      return { action: "BARE_HANDSHAKE_ACK_NO_ALLOC", tableBytesDelta: 0 };
    }
    const rcvNxt = ((seg.seq >>> 0) + seg.payload.length) >>> 0;
    const rec = {
      addr,
      county: seg.county ?? 1234,
      age: 0,
      sndNxt: seg.ack >>> 0,
      rcvNxt,
    };
    const ins = this.table.insert(rec);
    if (!ins.ok) {
      return { action: "TABLE_FULL", tableBytesDelta: 0 };
    }
    this.stats.accepted++;
    this._followMoves(ins.moves);
    return {
      action: "COOKIE_VERIFIED_SUBSCRIBED",
      replyFlags: "PSH|ACK",
      bucket: ins.bucket,
      slot: ins.slot,
      kicks: ins.kicks,
      tableBytesDelta: 12.625,
      hello: "HTTP/1.1 200 OK\\r\\nContent-Type: text/event-stream",
    };
  }

  _followMoves(moves) {
    for (const m of moves) {
      const key = m.addr.toString();
      if (m.from < this.keepalivePos && m.to >= this.keepalivePos) {
        const rec = this.table.get(m.addr);
        if (rec && rec.age > 0) this.table.setAge(m.addr, rec.age - 1);
      }
      for (const f of this.fanouts) {
        if (!f.counties.has(m.county)) continue;
        if (m.from >= f.pos && m.to < f.pos) {
          if (f.sentAhead.has(key)) {
            f.sentAhead.delete(key);
          } else {
            this.stats.movedBehindOwed++;
            this.stats.alertsSent++;
            f.deliveredAddrs.push(key);
          }
        } else if (m.from < f.pos && m.to >= f.pos) {
          f.sentAhead.add(key);
        }
      }
    }
  }

  sweepKeepaliveBuckets(count, silentDropAddrSet = new Set()) {
    const buckets = this.table.layout.buckets;
    const events = [];
    for (let i = 0; i < count; i++) {
      const b = this.keepalivePos;
      this.keepalivePos = (b + 1) % buckets;
      for (let slot = 0; slot < this.table.layout.slots; slot++) {
        const rec = this.table.recordAt(b, slot);
        if (!rec) continue;
        if (rec.age >= DEAD_AGE) {
          this.table.remove(rec.addr);
          this.stats.expired++;
          events.push({ bucket: b, slot, addr: rec.addr, kind: "EXPIRED_DELETED", oldAge: rec.age });
          continue;
        }
        const isSilent = silentDropAddrSet.has(rec.addr.toString());
        if (rec.age >= 1) {
          this.stats.keepalivesSent++;
          if (!isSilent) {
            this.table.setAgeAt(b, slot, 0);
            events.push({ bucket: b, slot, addr: rec.addr, kind: "PROBE_ACKED_RESET_0", oldAge: rec.age });
          } else {
            this.table.setAgeAt(b, slot, rec.age + 1);
            events.push({ bucket: b, slot, addr: rec.addr, kind: "PROBE_SILENT_AGE_UP", oldAge: rec.age, newAge: rec.age + 1 });
          }
        } else {
          this.table.setAgeAt(b, slot, rec.age + 1);
          events.push({ bucket: b, slot, addr: rec.addr, kind: "AGE_0_TO_1", oldAge: 0, newAge: 1 });
        }
      }
    }
    return events;
  }

  publishAlert(counties, label) {
    this.fanouts.push({
      counties: new Set(counties),
      label,
      pos: 0,
      sentAhead: new Set(),
      deliveredAddrs: [],
    });
  }

  advanceAlertsBuckets(maxBuckets) {
    const buckets = this.table.layout.buckets;
    const slots = this.table.layout.slots;
    const deliveries = [];
    let scanned = 0;
    while (this.fanouts.length > 0 && scanned < maxBuckets) {
      const f = this.fanouts[0];
      if (f.pos >= buckets) {
        this.fanouts.shift();
        continue;
      }
      const b = f.pos;
      f.pos += 1;
      scanned += 1;
      for (let slot = 0; slot < slots; slot++) {
        const c = this.table.countyAt(b, slot);
        if (c === null || !f.counties.has(c)) continue;
        const rec = this.table.recordAt(b, slot);
        const key = rec.addr.toString();
        if (f.sentAhead.has(key)) {
          f.sentAhead.delete(key);
          this.stats.movedAheadSkipped++;
        } else {
          this.stats.alertsSent++;
          f.deliveredAddrs.push(key);
          deliveries.push({ bucket: b, slot, addr: rec.addr, county: c, label: f.label });
        }
      }
    }
    return deliveries;
  }
}

/**
 * 1GbE link budget math matching ARCHITECTURE.md section 8
 */
export function computeLinkBudget({
  clients = 1_000_000_000,
  avgSessionHours = 6,
  keepaliveIntervalMin = 30,
  linkMbps = 1000,
}) {
  const linkBps = linkMbps * 1e6;
  const keepaliveRate = clients / (keepaliveIntervalMin * 60); // probes/s (one probe every 30m)
  const keepaliveOutMbps = (keepaliveRate * 84 * 8) / 1e6;
  const keepaliveInMbps = (keepaliveRate * 84 * 8) / 1e6;

  const hasChurn = Number.isFinite(avgSessionHours) && avgSessionHours > 0;
  const reconnectRate = hasChurn ? clients / (avgSessionHours * 3600) : 0;
  const reconnectOutMbps = (reconnectRate * 285 * 8) / 1e6;
  const reconnectInMbps = (reconnectRate * 370 * 8) / 1e6;

  const totalInMbps = keepaliveInMbps + reconnectInMbps;
  const remainingOutNoChurnMbps = Math.max(0, linkMbps - keepaliveOutMbps);
  const remainingOutMbps = Math.max(0, linkMbps - keepaliveOutMbps - reconnectOutMbps);
  const pureIdleAlertRatePerSec = (remainingOutNoChurnMbps * 1e6) / (474 * 8);
  const alertRatePerSec = (remainingOutMbps * 1e6) / (474 * 8);
  const time1MAlertsSec = alertRatePerSec > 0 ? 1_000_000 / alertRatePerSec : Infinity;
  const timeFullBroadcastMin = alertRatePerSec > 0 ? clients / alertRatePerSec / 60 : Infinity;

  // Approximate vanished clients fraction: dead cleanup ~ 45-60 min out of session lifetime
  const deadCleanHours = (keepaliveIntervalMin * 1.75) / 60;
  const vanishedFractionPct = hasChurn ? (deadCleanHours / (avgSessionHours + deadCleanHours)) * 100 : 0;

  return {
    linkBps,
    keepaliveRate,
    keepaliveOutPct: (keepaliveOutMbps / linkMbps) * 100,
    keepaliveInPct: (keepaliveInMbps / linkMbps) * 100,
    reconnectRate,
    reconnectInPct: (reconnectInMbps / linkMbps) * 100,
    reconnectOutPct: (reconnectOutMbps / linkMbps) * 100,
    totalInPct: (totalInMbps / linkMbps) * 100,
    remainingOutNoChurnPct: (remainingOutNoChurnMbps / linkMbps) * 100,
    remainingOutPct: (remainingOutMbps / linkMbps) * 100,
    pureIdleAlertRatePerSec,
    alertRatePerSec,
    time1MAlertsSec,
    timeFullBroadcastMin,
    vanishedFractionPct,
    inboundSaturated: totalInMbps > linkMbps,
  };
}
