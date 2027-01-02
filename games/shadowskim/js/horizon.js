// Which ground is hidden behind nearer ground. Worked out from the lowest height of every patch, so nothing that could be seen is ever left out.
const N = 256, R0 = 16, Q = 1.12, K = 66, TAU = Math.PI * 2, LQ = Math.log(Q);

export class Horizon {
  constructor(bounds) { this.maps = bounds.maps; this.h = new Float32Array(N * K); this.st = new Int32Array(N).fill(-1); this.now = 0; this.r = new Float32Array(K + 1); for (let k = 0; k <= K; k++) this.r[k] = R0 * Q ** k; this.cs = new Float32Array((N + 1) * 2); for (let b = 0; b <= N; b++) { this.cs[b * 2] = Math.cos(b / N * TAU); this.cs[b * 2 + 1] = Math.sin(b / N * TAU); } }
  at(x, y, z) { this.ex = x; this.ey = y; this.ez = z; this.now++; }
  low(x0, z0, x1, z1) { // lowest ground in a rectangle
    const e = Math.max(-x0, x1, -z0, z1) * 2, s = Math.max(x1 - x0, z1 - z0) * 0.6; let m = 1e9;
    for (let q = 0; q < 3; q++) {
      const { E, L } = this.maps[q]; if (q < 2 && e >= E * 0.985) continue; if (e >= E) return -1e9;
      let l = 0; while (l < L.length - 1 && E / L[l][0] < s) l++; const n = L[l][0], lo = L[l][1], c = n / E, i0 = Math.max(0, Math.floor(x0 * c + n / 2 - 0.25)), i1 = Math.min(n - 1, Math.floor(x1 * c + n / 2 + 0.25)), j0 = Math.max(0, Math.floor(z0 * c + n / 2 - 0.25)), j1 = Math.min(n - 1, Math.floor(z1 * c + n / 2 + 0.25));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = lo[j * n + i]; if (v < m) m = v; }
      if (e < E * 0.93) break; // past this the two maps blend, so both count
    }
    return m;
  }
  bin(b) { // the skyline in one direction, step by step outward
    const { h, r, cs, ex, ey, ez } = this, ax = cs[b * 2], az = cs[b * 2 + 1], bx = cs[b * 2 + 2], bz = cs[b * 2 + 3]; let top = -1e9;
    for (let k = 0; k < K; k++) {
      const a = r[k], c = r[k + 1], g = c * 0.04 + 4; const x0 = Math.min(ax * a, bx * a, ax * c, bx * c) - g, x1 = Math.max(ax * a, bx * a, ax * c, bx * c) + g, z0 = Math.min(az * a, bz * a, az * c, bz * c) - g, z1 = Math.max(az * a, bz * a, az * c, bz * c) + g;
      const y = this.low(ex + x0, ez + z0, ex + x1, ez + z1) - 5 - ey, s = y > 0 ? y / a : y / c; if (s > top) top = s; h[b * K + k] = top;
    }
    this.st[b] = this.now;
  }
  // is this box wholly behind the ground in front of it?
  hides(x0, z0, x1, z1, top) {
    const { ex, ey, ez } = this, nx = Math.max(x0 - ex, 0, ex - x1), nz = Math.max(z0 - ez, 0, ez - z1), d = Math.sqrt(nx * nx + nz * nz); if (d < R0 * Q * Q) return false; const k = Math.min(K - 1, Math.floor(Math.log(d / R0) / LQ) - 1); if (k < 0) return false;
    const y = top - ey; let far = d; if (y < 0) { const fx = Math.max(ex - x0, x1 - ex), fz = Math.max(ez - z0, z1 - ez); far = Math.sqrt(fx * fx + fz * fz); } const s = y / far + 1e-4;
    const cx = (x0 + x1) / 2 - ex, cz = (z0 + z1) / 2 - ez, l = 1 / Math.sqrt(cx * cx + cz * cz), ux = cx * l, uz = cz * l; let lo = 0, hi = 0; for (let i = 0; i < 4; i++) { const px = (i & 1 ? x1 : x0) - ex, pz = (i & 2 ? z1 : z0) - ez, a = Math.atan2(ux * pz - uz * px, ux * px + uz * pz); if (a < lo) lo = a; if (a > hi) hi = a; }
    const c = Math.atan2(uz, ux), b0 = Math.floor((c + lo) / TAU * N), b1 = Math.floor((c + hi) / TAU * N); for (let b = b0; b <= b1; b++) { const q = ((b % N) + N) % N; if (this.st[q] !== this.now) this.bin(q); if (this.h[q * K + k] < s) return false; } return true;
  }
}
