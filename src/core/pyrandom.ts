/**
 * Python 3.12 random.Random for integer seeds that fit in 32 bits.
 * MT19937 init_genrand + getrandbits + Random.shuffle/sample/randrange.
 * Seeds used by the daily pipeline are kept in that range so this matches CPython.
 */

const N = 624;
const M = 397;
const MATRIX_A = 0x9908b0df;

export class PyRandom {
  private mt = new Uint32Array(N);
  private index = N;

  constructor(seed: number) {
    this.seed(seed);
  }

  /**
   * CPython 3.12 Random.seed(int): absolute value split into little-endian
   * uint32 chunks, then init_by_array. Seeds that fit in 32 bits are one chunk.
   */
  seed(seed: number): void {
    if (!Number.isSafeInteger(seed)) throw new Error("seed must be a safe integer");
    const n = seed < 0 ? -seed : seed;
    const key: number[] = [];
    if (n === 0) key.push(0);
    else {
      let rest = n;
      while (rest > 0) {
        key.push(rest >>> 0);
        rest = Math.floor(rest / 4294967296);
      }
    }
    this.initByArray(key);
  }

  private initGenrand(s: number): void {
    const mt = this.mt;
    mt[0] = s >>> 0;
    for (let i = 1; i < N; i++) {
      const prev = mt[i - 1]!;
      const mixed = (prev ^ (prev >>> 30)) >>> 0;
      mt[i] = (Math.imul(1812433253, mixed) + i) >>> 0;
    }
    this.index = N;
  }

  private initByArray(key: number[]): void {
    const mt = this.mt;
    const keyLength = key.length;
    this.initGenrand(19650218);
    let i = 1;
    let j = 0;
    for (let k = N > keyLength ? N : keyLength; k; k--) {
      const prev = mt[i - 1]!;
      const mixed = Math.imul((prev ^ (prev >>> 30)) >>> 0, 1664525) >>> 0;
      mt[i] = ((mt[i]! ^ mixed) + key[j]! + j) >>> 0;
      i++;
      j++;
      if (i >= N) {
        mt[0] = mt[N - 1]!;
        i = 1;
      }
      if (j >= keyLength) j = 0;
    }
    for (let k = N - 1; k; k--) {
      const prev = mt[i - 1]!;
      const mixed = Math.imul((prev ^ (prev >>> 30)) >>> 0, 1566083941) >>> 0;
      mt[i] = ((mt[i]! ^ mixed) - i) >>> 0;
      i++;
      if (i >= N) {
        mt[0] = mt[N - 1]!;
        i = 1;
      }
    }
    mt[0] = 0x80000000;
  }

  genrand(): number {
    const mt = this.mt;
    if (this.index >= N) {
      for (let kk = 0; kk < N - M; kk++) {
        const y = (mt[kk]! & 0x80000000) | (mt[kk + 1]! & 0x7fffffff);
        mt[kk] = (mt[kk + M]! ^ (y >>> 1) ^ (y & 1 ? MATRIX_A : 0)) >>> 0;
      }
      for (let kk = N - M; kk < N - 1; kk++) {
        const y = (mt[kk]! & 0x80000000) | (mt[kk + 1]! & 0x7fffffff);
        mt[kk] = (mt[kk + (M - N)]! ^ (y >>> 1) ^ (y & 1 ? MATRIX_A : 0)) >>> 0;
      }
      const y = (mt[N - 1]! & 0x80000000) | (mt[0]! & 0x7fffffff);
      mt[N - 1] = (mt[M - 1]! ^ (y >>> 1) ^ (y & 1 ? MATRIX_A : 0)) >>> 0;
      this.index = 0;
    }
    let y = mt[this.index++]!;
    y ^= y >>> 11;
    y = (y ^ ((y << 7) & 0x9d2c5680)) >>> 0;
    y = (y ^ ((y << 15) & 0xefc60000)) >>> 0;
    y ^= y >>> 18;
    return y >>> 0;
  }

  /** Python getrandbits for k in 1..32: top bits of the next uint32. */
  getrandbits(k: number): number {
    if (k <= 0) return 0;
    if (k > 32) throw new Error("getrandbits > 32 is not used by the generators");
    return this.genrand() >>> (32 - k);
  }

  randbelow(n: number): number {
    if (n <= 0) throw new Error("empty range");
    const bits = 32 - Math.clz32(n);
    let r = this.getrandbits(bits);
    while (r >= n) r = this.getrandbits(bits);
    return r;
  }

  randrange(start: number, stop?: number): number {
    if (stop === undefined) {
      if (start <= 0) throw new Error("empty range");
      return this.randbelow(start);
    }
    const width = stop - start;
    if (width <= 0) throw new Error("empty range");
    return start + this.randbelow(width);
  }

  randint(a: number, b: number): number {
    return this.randrange(a, b + 1);
  }

  choice<T>(seq: readonly T[]): T {
    if (!seq.length) throw new Error("Cannot choose from an empty sequence");
    return seq[this.randbelow(seq.length)]!;
  }

  shuffle<T>(x: T[]): void {
    for (let i = x.length - 1; i > 0; i--) {
      const j = this.randbelow(i + 1);
      const tmp = x[i]!;
      x[i] = x[j]!;
      x[j] = tmp;
    }
  }

  /** Python 3.12 Random.sample (no counts). */
  sample<T>(population: readonly T[], k: number): T[] {
    const n = population.length;
    if (k < 0 || k > n) throw new Error("Sample larger than population or is negative");
    const result: T[] = new Array(k);
    let setsize = 21;
    if (k > 5) {
      const log4 = Math.log(k * 3) / Math.log(4);
      setsize += 4 ** Math.ceil(log4);
    }
    if (n <= setsize) {
      const pool = population.slice();
      for (let i = 0; i < k; i++) {
        const j = this.randbelow(n - i);
        result[i] = pool[j]!;
        pool[j] = pool[n - i - 1]!;
      }
    } else {
      const selected = new Set<number>();
      for (let i = 0; i < k; i++) {
        let j = this.randbelow(n);
        while (selected.has(j)) j = this.randbelow(n);
        selected.add(j);
        result[i] = population[j]!;
      }
    }
    return result;
  }
}

/** Python 3 round-half-even for non-negative numbers. */
export function pyRound(x: number): number {
  const f = Math.floor(x);
  const diff = x - f;
  if (diff > 0.5) return f + 1;
  if (diff < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

export function pyRoundDigits(x: number, digits: number): number {
  const p = 10 ** digits;
  return pyRound(x * p) / p;
}
