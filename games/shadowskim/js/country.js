// The countryside round a new map: farmyards, lanes that join them up, orchards and hay. Laid out only where no flight line comes low.
import { K } from './kit.js';
import { COL, roof } from './build.js';
import { tree } from './build2.js';
const { sin: S, cos: C, hypot: H, PI } = Math;
export function settle(T, k, rec, L, max = 30) {
  const E = T.E0, R = k.R, M = T.woodN, cut = E * .47, wet = Math.max(T.water, -1e4), cult = rec.cultH ?? T.cultH ?? -9000, big = k.solids.map(s => [(s.lo[0] + s.hi[0]) / 2, (s.lo[2] + s.hi[2]) / 2, H(s.hi[0] - s.lo[0], s.hi[2] - s.lo[2]) / 2]);
  const wood = (x, z) => T.wood[Math.min(M - 1, Math.max(0, Math.floor((z / E + .5) * M))) * M + Math.min(M - 1, Math.max(0, Math.floor((x / E + .5) * M)))], g = (x, z) => T.ground(x, z);
  const low = []; for (const l of L) { low.push([l.lz[0], l.lz[2], 150]); for (const p of l.line) if (p[1] - p[3] < 75) low.push([p[0], p[2], 60]); const q = l.line[l.line.length - 1]; for (let t = 0; t <= 1; t += .1) low.push([q[0] + (l.lz[0] - q[0]) * t, q[2] + (l.lz[2] - q[2]) * t, 80]); }
  const slope = (x, z, r) => { let a = 1e9, b = -1e9; for (let i = 0; i < 8; i++) { const h = g(x + S(i * .785) * r, z + C(i * .785) * r); a = Math.min(a, h); b = Math.max(b, h); } return b - a; };
  const ok = (x, z) => { const h = g(x, z); return h > wet + 3 && h < cult + 70 && wood(x, z) < 60 && slope(x, z, 26) < 5.5 && !big.some(b => H(b[0] - x, b[1] - z) < b[2] + 46) && !low.some(b => H(b[0] - x, b[1] - z) < b[2]) && !(rec.spec === 1 && T.spec?.(x, z) > 12); };
  const F = []; for (let q = 0; q < 1400 && F.length < max; q++) { const x = (R() - .5) * 2 * cut, z = (R() - .5) * 2 * cut; if (F.some(f => H(f[0] - x, f[1] - z) < 230) || !ok(x, z)) continue; F.push([x, z]); }
  const wall = [[.62, .58, .50], [.55, .50, .42], [.60, .30, .20], [.66, .65, .62], [.44, .37, .28]], rf = [[.36, .14, .075], [.30, .12, .07], [.17, .165, .17], [.24, .12, .08]], barn = [[.34, .07, .045], [.30, .22, .14], [.40, .39, .37], [.16, .20, .16]];
  for (const [x, z] of F) k.in(x, 0, z, R() * PI * 2, () => {
    const y = (a, b) => { const p = k.P([a, 0, b]); return g(p[0], p[2]) - .5; }, w = wall[R() * 5 | 0], r = rf[R() * 4 | 0], b = barn[R() * 4 | 0], bl = 20 + R() * 16; let h = y(0, 0);
    k.box(0, h, 0, 9, 6, 13, { col: w, k: K.brick - 2 + (R() < .5 ? 2 : 0), q: 3 }); roof(k, 0, h + 6, 0, 10.2, 14.2, 3.6, r); k.box(2.6, h + 7, 2.5, 1, 3.4, 1, { col: w, k: K.conc, s: 0 });
    h = y(26, 4); k.box(26, h, 4, 13, 6.5, bl, { col: b, k: K.wood, q: 7 }); roof(k, 26, h + 6.5, 4, 14, bl + 1, 4.4, rf[2 + (R() * 2 | 0)]); if (R() < .55) { h = y(12, 24); k.box(12, h, 24, 11, 4.2, 19, { col: b, k: K.wood, q: 5 }); roof(k, 12, h + 4.2, 24, 12, 20, 2.6, r); }
    if (R() < .4) for (let i = 0; i < 2; i++) { h = y(38, -10 + i * 7); k.cyl(38, h, -10 + i * 7, 2.9, 2.9, 13, { col: [.50, .52, .53], k: K.paint, n: 16 }); k.dome(38, h + 13, -10 + i * 7, 2.9, 1.8, { col: [.55, .56, .57], k: K.paint, n: 16, m: 4 }); }
    for (let i = 0; i < 4; i++) { const a = -14 - R() * 16, c = -20 + i * 13 + R() * 6; tree(k, a, y(a, c), c, 7 + R() * 5, { n: 2, col: (rec.cForest || [.02, .04, .012]).map(v => v * 2.4) }); } for (let i = 0; i < 7; i++) { const a = 44 + (i % 3) * 5 + R() * 2, c = 14 + (i / 3 | 0) * 6 + R() * 2; k.cyl(a, y(a, c) + 1.2, c - .7, .8, .8, 1.4, { col: [.50, .40, .17], k: K.wood, n: 10, pitch: PI / 2, s: 0 }); }
  });
  // lanes: each farm joins the nearest one already on the network
  const done = F.length ? [F[0]] : [], roads = []; const rest = F.slice(1); while (rest.length) { let b = null; for (const a of rest) for (const c of done) { const d = H(a[0] - c[0], a[1] - c[1]); if (!b || d < b.d) b = { d, a, c }; } rest.splice(rest.indexOf(b.a), 1); done.push(b.a); if (b.d > 1500) continue; const n = Math.max(3, Math.round(b.d / 36)), [x0, z0] = b.c, [x1, z1] = b.a, ux = (x1 - x0) / b.d, uz = (z1 - z0) / b.d, am = Math.min(70, b.d * .12) * (R() < .5 ? -1 : 1), ph = R() * 2; let P = []; for (let i = 0; i <= n; i++) { const t = i / n, o = S(t * PI) * am + S(t * PI * (2 + (ph | 0)) + ph) * S(t * PI) * am * .5, x = x0 + (x1 - x0) * t - uz * (o + 14), z = z0 + (z1 - z0) * t + ux * (o + 14), h = g(x, z); if (h < wet + 1.2 || P.length && Math.abs(h - P[P.length - 1][1]) > 11 || big.some(q => H(q[0] - x, q[1] - z) < q[2] + 5)) { if (P.length > 6) roads.push(P); P = []; continue; } P.push([x, h, z]); } if (P.length > 6) roads.push(P); }
  return roads;
}
