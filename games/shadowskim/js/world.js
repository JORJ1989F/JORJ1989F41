// Terrain data: decoding the baked height maps and sampling them on the CPU.
// Everything here runs without a page, so the flight tests can use it too.
export const NEAR_N = 2048, FAR_N = 1024;

export function decodeHeights(bytes, n, q0, lo, step) {
  // bytes: grey pixels, n wide and 2n tall. Low bytes first, then high bytes.
  const q = new Uint16Array(n * n), h = new Float32Array(n * n), off = n * n;
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    const z = bytes[k] | (bytes[k + off] << 8), r = (z >> 1) ^ -(z & 1);
    const p = k === 0 ? q0 : j === 0 ? q[k - 1] : i === 0 ? q[k - n] : q[k - 1] + q[k - n] - q[k - n - 1];
    q[k] = p + r;
    h[k] = q[k] * step + lo;
  }
  return h;
}

const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

function bspline(d, n, u, v) {
  const x = u * n - 0.5, y = v * n - 0.5, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j;
  const f2 = f * f, f3 = f2 * f, g2 = g * g, g3 = g2 * g;
  const a0 = (1 - 3 * f + 3 * f2 - f3) / 6, a1 = (4 - 6 * f2 + 3 * f3) / 6, a2 = (1 + 3 * f + 3 * f2 - 3 * f3) / 6, a3 = f3 / 6;
  const b = [(1 - 3 * g + 3 * g2 - g3) / 6, (4 - 6 * g2 + 3 * g3) / 6, (1 + 3 * g + 3 * g2 - 3 * g3) / 6, g3 / 6];
  let s = 0; const m = n - 1;
  for (let q = 0; q < 4; q++) {
    const r = Math.min(m, Math.max(0, j - 1 + q)) * n;
    const c0 = Math.min(m, Math.max(0, i - 1)), c1 = Math.min(m, Math.max(0, i)), c2 = Math.min(m, Math.max(0, i + 1)), c3 = Math.min(m, Math.max(0, i + 2));
    s += b[q] * (a0 * d[r + c0] + a1 * d[r + c1] + a2 * d[r + c2] + a3 * d[r + c3]);
  }
  return s;
}

export class Terrain {
  constructor(meta, near, mid, far) {
    this.meta = meta; this.near = near; this.mid = mid; this.far = far;
    this.E0 = NEAR_N * meta.sp; this.E1 = FAR_N * meta.sp * 4; this.E2 = FAR_N * 64;
    this.water = meta.water ?? -1e5; this.wood = null; this.woodH = 0; if (meta.ex) this.setExit();
  }
  // the exit rock stands level with the highest ground just behind it
  setExit() {
    const [ex, , ez] = this.meta.ex, [dx, dz] = this.meta.dir; let y = -1e9;
    for (let a = this.meta.alt ? -12 : -34; a <= 0; a += 2) for (let b = -5; b <= 5; b += 2.5) y = Math.max(y, this.ground(ex + dx * a - dz * b, ez + dz * a + dx * b));
    this.exitY = y + 0.35;
  }
  // bare ground, no water surface
  ground(x, z) {
    const e = Math.max(Math.abs(x), Math.abs(z));
    const w0 = smooth(0.93, 0.985, e / (this.E0 / 2));
    const a = w0 < 1 ? bspline(this.near, NEAR_N, x / this.E0 + 0.5, z / this.E0 + 0.5) : 0;
    if (w0 <= 0) return a;
    const w1 = smooth(0.93, 0.985, e / (this.E1 / 2));
    let b = w1 < 1 ? bspline(this.mid, FAR_N, x / this.E1 + 0.5, z / this.E1 + 0.5) : 0;
    if (w1 > 0) b += (bspline(this.far, FAR_N, x / this.E2 + 0.5, z / this.E2 + 0.5) - b) * w1;
    return a + (b - a) * w0;
  }
  h(x, z) { return Math.max(this.ground(x, z), this.water); }
  // tops of the trees, from the forest map
  top(x, z) { const g = this.h(x, z); if (!this.wood) return g; const M = this.woodN, i = Math.floor((x / this.E0 + 0.5) * M), j = Math.floor((z / this.E0 + 0.5) * M); if (i < 1 || j < 1 || i > M - 2 || j > M - 2) return g; const w = this.wood, k = j * M + i; return Math.max(w[k], w[k - 1], w[k + 1], w[k - M], w[k + M]) > 46 ? g + this.woodH : g; }
  normal(x, z, out, s = 1.5) {
    const gx = (this.ground(x + s, z) - this.ground(x - s, z)) / (2 * s), gz = (this.ground(x, z + s) - this.ground(x, z - s)) / (2 * s);
    const l = 1 / Math.hypot(gx, 1, gz); out.x = -gx * l; out.y = l; out.z = -gz * l; return out;
  }
  // closest distance from a point to the ground, along a fan of directions
  clearance(p, dirs) {
    let best = p.y - this.h(p.x, p.z);
    for (const d of dirs) {
      let t = 0;
      for (let i = 0; i < 10; i++) {
        const y = p.y + d.y * t - this.h(p.x + d.x * t, p.z + d.z * t);
        if (y < 0.15) break;
        t += Math.max(0.3, y * 0.45);
        if (t > 80 || t > best) break;
      }
      if (t < best) best = t;
    }
    return best;
  }
  ray(o, d, max) {
    let t = 0;
    for (let i = 0; i < 200 && t < max; i++) {
      const y = o.y + d.y * t - this.h(o.x + d.x * t, o.z + d.z * t);
      if (y < 0) return t; t += Math.max(0.6, y * 0.4);
    }
    return max;
  }
}

// Min and max heights in coarse blocks, so the renderer can skip hidden ground.
export class Bounds {
  constructor(t) {
    this.maps = [[t.near, NEAR_N, t.E0], [t.mid, FAR_N, t.E1], [t.far, FAR_N, t.E2]].map(([d, n, E]) => {
      const L = []; let m = n >> 3, lo = new Float32Array(m * m).fill(1e9), hi = new Float32Array(m * m).fill(-1e9);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j >> 3) * m + (i >> 3), v = d[j * n + i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
      L.push([m, lo, hi]);
      while (m > 1) {
        const M = m >> 1, a = new Float32Array(M * M).fill(1e9), b = new Float32Array(M * M).fill(-1e9);
        for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const k = (j >> 1) * M + (i >> 1), q = j * m + i; if (lo[q] < a[k]) a[k] = lo[q]; if (hi[q] > b[k]) b[k] = hi[q]; }
        L.push([M, a, b]); m = M; lo = a; hi = b;
      }
      return { E, L };
    });
  }
  query(x, z, s, out) {
    const e = Math.max(Math.abs(x), Math.abs(z), Math.abs(x + s), Math.abs(z + s)) * 2;
    let A = 1e9, B = -1e9;
    for (let q = 0; q < 3; q++) {
      const { E, L } = this.maps[q], inn = Math.min(Math.abs(x + s / 2), Math.abs(z + s / 2)) * 0;
      if (q > 0 && e < this.maps[q - 1].E * 0.93) break;
      let l = 0; while (l < L.length - 1 && E / L[l][0] < s * 0.5) l++;
      const [m, lo, hi] = L[l], c = E / m;
      const i0 = Math.max(0, Math.floor((x + E / 2) / c)), i1 = Math.min(m - 1, Math.floor((x + s + E / 2) / c)), j0 = Math.max(0, Math.floor((z + E / 2) / c)), j1 = Math.min(m - 1, Math.floor((z + s + E / 2) / c));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * m + i; if (lo[k] < A) A = lo[k]; if (hi[k] > B) B = hi[k]; }
    }
    out[0] = A - 6; out[1] = B + 6;
  }
}

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
