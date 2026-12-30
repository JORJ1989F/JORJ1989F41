// The second hundred maps are not stored as height maps. Each one is a recipe, and this works out the ground,
// the colours and everything built on it while the map loads. It runs without a page, so the flight tests use it too.
import { settle } from './country.js';
import { Terrain, NEAR_N, FAR_N, rng } from './world.js';
import { Kit } from './kit.js';
export const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// soft minimum and maximum
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);

export class Noise {
  constructor(seed) {
    const R = rng(seed * 7919 + 13), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    this.P = new Uint8Array(512); for (let i = 0; i < 512; i++) this.P[i] = p[i & 255]; this.X = new Float64Array(256); this.Y = new Float64Array(256); for (let i = 0; i < 256; i++) { const a = i / 256 * 6.283185307; this.X[i] = Math.cos(a) * 1.55; this.Y[i] = Math.sin(a) * 1.55; } this.dx = 0; this.dy = 0; this.f1 = 0; this.f2 = 0; this.id = 0; this.cx = 0; this.cy = 0;
  }
  n(x, y) { // smooth noise, about -1 to 1
    const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, P = this.P, X = this.X, Y = this.Y, a = P[i & 255], b = P[(i + 1) & 255], q = j & 255, r = (j + 1) & 255, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10);
    const A = P[a + q], B = P[b + q], C = P[a + r], D = P[b + r], s = X[A] * f + Y[A] * g, t = X[B] * (f - 1) + Y[B] * g, w = X[C] * f + Y[C] * (g - 1), z = X[D] * (f - 1) + Y[D] * (g - 1); const k = s + (t - s) * u; return k + (w + (z - w) * u - k) * v;
  }
  fbm(x, y, o = 5, g = 0.5) { let s = 0, a = 1, t = 0; for (let i = 0; i < o; i++) { s += a * this.n(x, y); t += a; a *= g; const X = x * 1.62 - y * 1.21; y = x * 1.21 + y * 1.62 + 5.3; x = X + 1.7; } return s / t; }
  ridge(x, y, o = 5, g = 0.5) { let s = 0, a = 1, t = 0, w = 1; for (let i = 0; i < o; i++) { let q = 1 - Math.abs(this.n(x, y)) * 1.25; q = q > 0 ? q * q : 0; s += a * q * w; w = q > 1 ? 1 : 0.25 + 0.75 * q; t += a; a *= g; const X = x * 1.62 - y * 1.21; y = x * 1.21 + y * 1.62 + 5.3; x = X + 1.7; } return s / t; }
  // hills whose flanks are smoother than their crests, like ground that water has worked on
  ero(x, y, o = 7, g = 0.5) { let s = 0, a = 1, t = 0, dx = 0, dy = 0; const e = 0.02; for (let i = 0; i < o; i++) { const v = this.n(x, y); if (i < 4) { dx += (this.n(x + e, y) - v) / e * a; dy += (this.n(x, y + e) - v) / e * a; } s += a * v / (1 + (dx * dx + dy * dy) * 0.55); t += a; a *= g; const X = x * 1.62 - y * 1.21, d = dx * 0.80 - dy * 0.60; dy = dx * 0.60 + dy * 0.80; dx = d; y = x * 1.21 + y * 1.62 + 5.3; x = X + 1.7; } return s / t; }
  // cells: distance to the nearest two centres
  cell(x, y, jit = 0.9) { const i = Math.floor(x), j = Math.floor(y), P = this.P; let a = 9, b = 9; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const h = P[P[(i + u) & 255] + ((j + v) & 255)], h2 = P[h + 57], X = i + u + 0.5 + (h / 255 - 0.5) * jit - x, Y = j + v + 0.5 + (h2 / 255 - 0.5) * jit - y, d = X * X + Y * Y; if (d < a) { b = a; a = d; this.id = h; this.cx = x + X; this.cy = y + Y; } else if (d < b) b = d; } this.f1 = Math.sqrt(a); this.f2 = Math.sqrt(b); return this.f1; }
}
// a round hole or hill, broken up by noise: returns the distance from its edge, negative inside
export const blob = (N, x, z, cx, cz, R, rough = 0.08, f = 3) => { const dx = x - cx, dz = z - cz, r = Math.hypot(dx, dz), l = r || 1, ux = dx / l, uz = dz / l; return r - R * (1 + rough * (N.n(ux * f + cx * 0.01, uz * f + cz * 0.013) + 0.5 * N.n(ux * f * 2.7 + 9, uz * f * 2.7 + cx * 0.01))); };
// steps with sloping risers: y in, y out
export const steps = (y, h, sharp = 0.75) => { const k = Math.floor(y / h), f = y / h - k; return (k + ss(sharp, 1, f)) * h; };
export const seg = (x, z, ax, az, bx, bz) => { const vx = bx - ax, vz = bz - az, t = cl(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz + 1e-9)); return Math.hypot(x - ax - vx * t, z - az - vz * t); };
export const path = (x, z, P) => { let b = 1e9; for (let i = 0; i < P.length - 1; i++) { const d = seg(x, z, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]); if (d < b) b = d; } return b; };
// craters of many sizes
export const craters = (N, x, z, s, depth, keep = 0.7) => { N.cell(x / s, z / s, 0.7); if (N.id / 255 > keep) return 0; const R = 0.16 + 0.22 * ((N.id * 37 & 255) / 255), r = N.f1 / R; if (r > 2.2) return 0; const k = R * s * depth; return r < 1 ? k * (r * r * 1.25 - 0.95) : k * 0.30 * Math.exp(-(r - 1) * 3.2); };

const NONE = -1e5;
export async function make(rec, tick, lines) {
  const sp = rec.sp || 2.5, meta = { sp, water: rec.water ?? NONE, roads: rec.roads || [], houses: rec.houses || [], launches: [], ex: null }, q = { N: new Noise(rec.seed || 1), M: new Noise((rec.seed || 1) + 50), R: rng((rec.seed || 1) * 31 + 7), rec }; const H = rec.ground(q);
  const E0 = NEAR_N * sp, E1 = FAR_N * sp * 4, E2 = FAR_N * 64, near = new Float32Array(NEAR_N * NEAR_N), mid = new Float32Array(FAR_N * FAR_N), far = new Float32Array(FAR_N * FAR_N); let t0 = Date.now(); const rest = async f => { if (tick && Date.now() - t0 > 60) { await tick(f); t0 = Date.now(); } };
  for (let j = 0, k = 0; j < NEAR_N; j++) { const z = (j + 0.5) * sp - E0 / 2; for (let i = 0; i < NEAR_N; i++, k++) near[k] = H((i + 0.5) * sp - E0 / 2, z); if ((j & 31) === 0) await rest(j / NEAR_N * 0.6); }
  const outer = async (d, E, In, src, n, f0) => { const c = E / FAR_N; for (let j = 0, k = 0; j < FAR_N; j++) { const z = (j + 0.5) * c - E / 2; for (let i = 0; i < FAR_N; i++, k++) { const x = (i + 0.5) * c - E / 2; if (Math.max(Math.abs(x), Math.abs(z)) < In * 0.44) { const a = Math.min(n - 1, Math.max(0, Math.floor((x / In + 0.5) * n))), b = Math.min(n - 1, Math.max(0, Math.floor((z / In + 0.5) * n))); d[k] = src[b * n + a]; } else d[k] = H(x, z); } if ((j & 31) === 0) await rest(f0 + j / FAR_N * 0.15); } };
  await outer(mid, E1, E0, near, NEAR_N, 0.6); await outer(far, E2, E1, mid, FAR_N, 0.75); const T = new Terrain(meta, near, mid, far); T.rec = rec; T.dry = rec.dry || null; if (rec.dry) { const [cx, cz, r] = rec.dry, r2 = r * r; T.h = (x, z) => { const g = T.ground(x, z); return (x - cx) * (x - cx) + (z - cz) * (z - cz) < r2 ? g : Math.max(g, T.water); }; }
  // where forest, loose stone, rivers and special ground lie
  const M = 1024, mask = new Uint8Array(M * M * 4), o = [0, 0, 0, 1], c = E0 / M, W = rec.mask ? rec.mask(q, T) : null, st = NEAR_N / M; T.wood = new Uint8Array(M * M); T.woodN = M; T.woodH = rec.treeH?.[1] || 0;
  for (let j = 0, k = 0; j < M; j++) { for (let i = 0; i < M; i++, k++) { const a = Math.min(NEAR_N - 2, i * st + 1), b = Math.min(NEAR_N - 2, j * st + 1), p = b * NEAR_N + a, h = near[p], s = Math.hypot(near[p + 1] - near[p - 1], near[p + NEAR_N] - near[p - NEAR_N]) / (2 * sp); o[0] = o[1] = o[2] = 0; o[3] = rec.spec ? 1 : 0; if (W) W((i + 0.5) * c - E0 / 2, (j + 0.5) * c - E0 / 2, h, s, o); const e = k * 4; mask[e] = T.wood[k] = cl(o[0]) * 255; mask[e + 1] = cl(o[1]) * 255; mask[e + 2] = cl(o[2]) * 255; mask[e + 3] = cl(o[3]) * 255; } if ((j & 31) === 0) await rest(0.9); }
  const kit = new Kit(T, (rec.seed || 1) * 101 + 3, rec); kit.dry = !tick; if (rec.build) rec.build(kit, q); if ((rec.fields || 0) > 0 && rec.cultH == null) { const a = []; for (let i = 0; i < near.length; i += 4999) a.push(near[i]); a.sort((x, y) => x - y); T.cultH = Math.max(a[Math.floor(a.length * .5)], T.water + 4) + 45; } T.spec = (x, z) => { const i = Math.floor((x / E0 + .5) * M), j = Math.floor((z / E0 + .5) * M); return i < 0 || j < 0 || i >= M || j >= M ? 0 : mask[(j * M + i) * 4 + 3]; };
  if (lines && rec.fields > 0) { const r = settle(T, kit, rec, lines); meta.roads = [...meta.roads, ...r]; } T.sol = kit; T.kit = kit; kit.finish(); // trees do not grow inside buildings
  { const occ = kit.occ; for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k++) { const p = Math.min(NEAR_N - 1, j * st) * NEAR_N + Math.min(NEAR_N - 1, i * st); if (occ[p] > near[p] + 0.5 && T.wood[k]) { T.wood[k] = 0; mask[k * 4] = 0; } } }
  const base = T.top.bind(T); T.top = (x, z) => { const g = base(x, z); const a = Math.floor((x / E0 + 0.5) * NEAR_N), b = Math.floor((z / E0 + 0.5) * NEAR_N); return a < 0 || b < 0 || a >= NEAR_N || b >= NEAR_N ? g : Math.max(g, kit.occ[b * NEAR_N + a]); };
  T.setExit = function () { const m = this.meta; if (m.deck) { this.exitY = m.ex[1]; return; } Terrain.prototype.setExit.call(this); };
  return { meta, T, mask: { data: mask, width: M, height: M }, kit };
}
