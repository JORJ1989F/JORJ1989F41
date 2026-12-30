// What happens after the rock wins: the tumble, the dust, the slow motion and the cameras.
import * as THREE from '../lib/three.module.min.js';
import { Rag } from './rag.js';
import { BIT } from './bits.js';
const cl = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, V = () => new THREE.Vector3();
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
// what the ground is made of at a point, and how it feels to land on
export function surface(g, x, y, z, ny) {
  const P = g.place, L = P.levels, T = g.T, M = g.E.pd.mask, n = M.width, i = Math.floor((x / T.E0 + .5) * n), j = Math.floor((z / T.E0 + .5) * n), k = i >= 0 && j >= 0 && i < n && j < n ? (j * n + i) * 4 : -1, wood = k < 0 ? 0 : M.data[k], loose = k < 0 ? 0 : M.data[k + 1];
  if (y > L[2] - 40 && ny > .58) return { id: 'snow', mu: .26, soft: .8 }; if (ny < .70) return { id: 'rock', mu: .58, soft: 0 }; if (loose > 105 || y > L[1]) return { id: 'scree', mu: .78, soft: .35 }; if (wood > 80) return { id: 'forest', mu: .95, soft: .55 }; return { id: 'grass', mu: .85, soft: .5 };
}
export class Crash {
  constructor(g) {
    this.g = g; const T = g.T, E = g.E, pr = E.props, ledge = p => p.y > T.exitY - 46 && Math.hypot(p.x - T.meta.ex[0], p.z - T.meta.ex[2]) < 34 ? pr.exitField(p.x, p.y, p.z) : 9;
    this.world = { get water() { return T.dry && Math.hypot(g.f.p.x - T.dry[0], g.f.p.z - T.dry[1]) < T.dry[2] ? -1e5 : T.water; }, ground: (x, z) => T.ground(x, z), normal: (x, z, o) => T.normal(x, z, o, .55), kind: (x, y, z, ny) => surface(g, x, y, z, ny), tree: p => E.forest.at(p), solid: p => { let d = ledge(p); if (pr.arch && Math.abs(p.z - pr.arch.z) < 70 && Math.abs(p.x - pr.arch.cx) < 116 && p.y < pr.arch.top + 30) d = Math.min(d, pr.arch.f(p.x, p.y, p.z)); for (const s of pr.solids) { const r = Math.hypot(p.x - s[0], p.z - s[1]); if (r < s[2] + 3 && p.y < s[3] + 2) d = Math.min(d, Math.max(r - s[2], p.y - s[3])); } return T.sol ? Math.min(d, T.sol.sd(p.x, p.y, p.z, 6)) : d; } };
    this.rag = new Rag(this.world); this.look = V(); this.cam = V(); this.a = V(); this.b = V(); this.shake = 0;
  }
  // kind: what was hit. soft: a landing that ends in a roll
  begin(kind, soft) {
    const g = this.g, f = g.f, R = this.rag, sp = f.speed; this.kind = kind; this.soft = soft; this.sideK = 0; this.real = 0; this.slow = 0; this.done = false; this.rest = 0; this.dip = 0; this.rt = 0; this.begun = 0; if (this.lag) this.lag.copy(R.com); R.calm = R.time = R.hits = R.path = R.up = 0; R.events.length = 0; R.g0 = null; R.sunk = 0; R.rope = null; R.leaf = -9;
    const s = f.s, spin = this.a.set(s.x, s.y, s.z).multiplyScalar(-(soft ? 2.2 : 1.2 + sp * .05)); this.b.set(f.v.x, f.v.y, f.v.z); spin.addScaledVector(this.b.normalize(), (Math.random() - .5) * (soft ? 1 : 5) + f.rollCmd * 3); R.start(g.P, f, { spin });
    if (kind === 'treed') { R.rope = { p: R.x[1].clone().add(new THREE.Vector3(0, 1.7, 0)), l: 1.6 }; for (const v of R.v) v.multiplyScalar(.45); this.leaves(R.x[1], 40, 6, f.v); }
    this.cam.copy(g.E.cam.position); this.look.copy(R.com); (this.lag || (this.lag = V())).copy(R.com); this.from = Math.atan2(this.cam.x - R.com.x, this.cam.z - R.com.z); this.top = f.maxV; this.head = g.camId === 'helmet' || g.camId === 'selfie' ? (soft ? 0 : 1.0) : 0;
    if (!soft) { g.snd.crash(cl(sp / 45, .3, 1), surface(g, f.p.x, f.p.y, f.p.z, .8).id); g.input?.rumble(1, 1, 450); this.shake = 1; }
    if (kind === 'tree') this.leaves(R.x[1], 70, sp, f.v); R.events.push({ kind: kind === 'water' ? 'splash' : 'hit', p: R.com.clone(), s: soft ? 4 : Math.max(8, sp * .55), n: this.normal(R.com), v: this.b.set(f.v.x, f.v.y, f.v.z).clone(), first: 1 }); this.effects();
  }
  normal(p) { const o = { x: 0, y: 1, z: 0 }; if (p.y < this.world.water + 1.5) return o; if (this.g.T.sol && this.g.T.sol.sd(p.x, p.y, p.z, 4) < 1.4) return { ...this.g.wallN(p) }; return this.g.T.normal(p.x, p.z, o, .8); }
  colors(id) { const P = this.g.place; return id === 'snow' ? [[.86, .89, .95], [.75, .80, .90]] : id === 'grass' ? [mul(P.cGrass, 1.5), mul(P.cGrass2, 1.2), mul(P.cSoil, 1.6), mul(P.cSoil, 1.1)] : id === 'forest' ? [mul(P.cSoil, 1.5), mul(P.cForest, 3), mul(P.cSoil, .9)] : id === 'scree' ? [mul(P.cScree, .6), mul(P.cScree, .4)] : [mul(P.cRock, .55), mul(P.cRock2, .6), mul(P.cRock, .38)]; }
  leaves(p, n, sp, v) { const g = this.g, P = g.place, c = P.cForest, gold = P.trees[1] > .5; g.bits.burst(BIT.leaf, p, n, { x: 0, y: .3, z: 0 }, 2 + sp * .10, 1.2, 4.5, .10, gold ? [[.5, .28, .03], [.6, .38, .05]] : [mul(c, 4), mul(c, 2.6), mul(P.cGrass, 1.5)], v, 1.6, 9); }
  effects() {
    const g = this.g, R = this.rag, B = g.bits, S = g.smoke; for (const e of R.events) {
      if (e.kind === 'splash') { const s = cl(e.s / 40, .15, 1), W = [[.75, .86, .92], [.55, .72, .80]]; B.burst(BIT.drop, e.p, 40 + 110 * s, { x: 0, y: 1.1, z: 0 }, 3 + 11 * s, .55, 1.9, .075, W, e.v, .35, 0); B.burst(BIT.drop, e.p, 60 * s, { x: 0, y: .25, z: 0 }, 5 + 9 * s, 1, 1.5, .05, W, e.v, .8, 0); for (let i = 0; i < 4 + 9 * s; i++) { const a = Math.random() * 6.28, r = Math.random() * 1.6; S.add(e.p.x + Math.cos(a) * r + e.v.x * .01 * i, this.world.water + .3 + Math.random() * 2.2 * s, e.p.z + Math.sin(a) * r + e.v.z * .01 * i, .8 + Math.random() * .8, .6 + 1.1 * s, 2.0, [.92, .95, .97], .42); } g.snd.splash(s); this.shake = Math.max(this.shake, .5 * s); continue; }
      if (e.kind === 'leaves') { this.leaves(e.p, cl(3 + e.s * .35, 3, 16) | 0, e.s, e.v); if (g.place.levels[2] < e.p.y + 500) S.add(e.p.x, e.p.y, e.p.z, 1.5, 1.4, 1.6, [.93, .95, .98]); g.snd.rustle(cl(e.s / 30, .1, 1)); continue; }
      const id = e.n && R.n[e.part]?.s === 'wood' ? 'wood' : R.n[e.part ?? 0]?.s || surface(g, e.p.x, e.p.y, e.p.z, e.n.y).id, s = cl(e.s / 26, .06, 1), kind = id === 'wood' ? 'forest' : id, cols = this.colors(kind), pale = kind === 'snow' ? [.93, .95, .99] : cols[0].map(c => cl(c * 1.1 + .16, 0, .9));
      B.burst(BIT.rock, e.p, (kind === 'snow' ? 70 : 60) * s + 4, e.n, 2.5 + 9 * s, .75, 2.6, kind === 'snow' ? .055 : kind === 'rock' ? .05 : .04, cols, e.v, .25, 12); if (kind === 'grass' || kind === 'forest') B.burst(BIT.leaf, e.p, 26 * s + 2, e.n, 2 + 5 * s, .9, 2.6, .055, cols, e.v, 1.4, 9);
      const n = Math.round(1 + 11 * s); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random() * (.4 + 1.8 * s); S.add(e.p.x + Math.cos(a) * r + e.v.x * .03 * i / n * 4, e.p.y + .2 + Math.random() * .9 * s, e.p.z + Math.sin(a) * r + e.v.z * .03 * i / n * 4, 1.3 + 2.2 * Math.random() * (.4 + s), .55 + 1.35 * s, 2.4, pale, .62); }
      if (kind === 'rock' && e.s > 9 && Math.random() < .7) B.burst(BIT.spark, e.p, 10 * s + 3, e.n, 7, .8, .5, .016, [[1, .62, .22], [1, .8, .4]], e.v, 1.2, 0); if (!e.first) g.snd.hit(s, kind); this.shake = Math.max(this.shake, s * .8); g.input?.rumble(cl(s * 1.3, 0, 1), s, 90 + 160 * s); if (e.s > 13 && !this.soft) this.dip = Math.max(this.dip, .22);
    } R.events.length = 0;
  }
  // how fast the world runs: a held breath at the impact, then back up to speed
  get pace() { if (this.soft) return 1; const t = this.real; const k = t < .5 ? .13 : lerp(.13, 1, ss(.5, 1.9, t)); return this.dip > 0 ? Math.min(k, .38) : k; }
  tick(dt) {
    const g = this.g, R = this.rag, k = this.pace, h = dt * k; this.real += dt; this.dip -= dt; if (!R.still) { R.weary = Math.max(1, 1 + (R.time - 4) * .35); R.step(h); this.effects(); } this.shake *= Math.exp(-dt * 4.5);
    // sliding on: a trail of dust
    const sp = R.speed; this.tr = (this.tr || 0) + h; if (this.tr > .06 && sp > 3 && R.n[0].on > 0) { this.tr = 0; const id = R.n[0].s, c = this.colors(id === 'wood' || !id ? 'grass' : id)[0].map(v => cl(v * .8 + .14, 0, .92)); g.smoke.add(R.x[0].x, R.x[0].y, R.x[0].z, 1.5 + Math.random(), .5 + sp * .03, 2.2, id === 'snow' ? [.93, .95, .99] : c); g.bits.burst(BIT.rock, R.x[0], 2, { x: 0, y: .6, z: 0 }, 1.5 + sp * .1, .7, 1.4, .05, this.colors(id === 'wood' || !id ? 'grass' : id), R.v[0], .3, 9); g.snd.scrape(cl(sp / 25, 0, 1)); }
    // rest, then get up if there is level ground to stand on
    const flat = R.g0 || this.world.normal(R.com.x, R.com.z, this.nn || (this.nn = {})).y > .76 && !R.wet && !R.rope; if (!R.up && R.calm > (this.soft ? .25 : .9) && flat) { R.up = 1e-4; if (!this.soft) g.snd.breath(); } if (R.up > 7.5) R.still = 1;
    if (!this.done && (R.up > (this.soft ? .9 : 1.0) || !flat && R.calm > 1.1 || R.time > 15 || R.com.y < g.T.meta.lz[1] - 900)) this.done = true; return h;
  }
  view(dt, cut) {
    const g = this.g, R = this.rag, c = g.E.cam, T = g.T, com = R.com, sp = R.speed; let bend = .1; if (cut) { this.look.copy(com); this.cam.copy(com); this.cam.x += Math.sin(this.from) * 6; this.cam.z += Math.cos(this.from) * 6; this.cam.y += 2; }
    const n = s => Math.sin(g.E.time * s + this.real * s) * .6 + Math.sin(this.real * s * 1.7 + 1.3) * .4, sh = this.shake * (g.opt.shake ? 1 : 0);
    if (this.real < this.head && !cut) { const q = R.k[2]; this.a.set(0, .10, .13).applyQuaternion(q).add(R.x[2]); this.b.set(0, -1, .25).normalize().applyQuaternion(q); c.position.copy(this.a); const gy = T.h(c.position.x, c.position.z) + .12; if (c.position.y < gy) c.position.y = gy; c.up.set(0, 0, 1).applyQuaternion(q); c.near = .06; c.fov = 100; this.b.add(c.position); c.lookAt(this.b); g.P.u.uHide.value = 1; this.was = 1; return { bend: .4, cut: false }; }
    g.P.u.uHide.value = 0; let was = cut; if (this.was) { this.was = 0; was = true; this.cam.copy(com); this.cam.x += Math.sin(this.from) * 6; this.cam.z += Math.cos(this.from) * 6; this.cam.y += 2.5; this.look.copy(com); }
    this.look.lerp(com, 1 - Math.exp(-dt * 10)); if (this.look.distanceTo(com) > 2.5) this.look.lerp(com, .3); this.from += dt * (.22 + .1 * Math.sin(this.real * .4)); const D = lerp(3.1, 4.5, ss(0, 2.4, this.real)) + cl(sp * .04, 0, 1.6) - 1.2 * ss(0, 2, R.up); let x = com.x + Math.sin(this.from) * D, z = com.z + Math.cos(this.from) * D, y = com.y + 1.5 + cl(sp * .03, 0, 1.4); if (g.E.forest.at(this.a.set(x, y, z)) || g.E.forest.at(this.cam)) { this.from += dt * 1.7; } let g0 = T.h(x, z) + .8; if (y < g0) y = g0; for (let i = 1; i < 5; i++) { const t = i / 5, gy = T.h(lerp(com.x, x, t), lerp(com.z, z, t)) + .35, need = com.y + (gy - com.y) / t; if (gy > lerp(com.y, y, t) && need < y + 14) y = Math.max(y, need); }
    this.b.set(x, y, z).sub(com); const off = this.off || (this.off = V()); if (was || !this.begun) { off.copy(this.cam).sub(com); if (off.length() > 11 || was) off.copy(this.b); this.begun = 1; } else off.lerp(this.b, 1 - Math.exp(-dt * 3.2)); if (!was) this.lag = (this.lag || (this.lag = V())).lerp(com, 1 - Math.exp(-dt * (9 + sp * .5))); else this.lag = (this.lag || V()).copy(com); this.cam.copy(this.lag).add(off); g0 = T.h(this.cam.x, this.cam.z) + .55; if (this.cam.y < g0) this.cam.y = g0; const far = this.cam.distanceTo(com); if (far > 12) this.cam.lerp(com, 1 - 12 / far); g0 = T.h(this.cam.x, this.cam.z) + .4; if (this.cam.y < g0) this.cam.y = g0;
    c.position.copy(this.cam); c.position.x += n(41) * .07 * sh; c.position.y += n(47) * .09 * sh; c.up.set(0, 1, 0); c.near = .2; const fov = 56 - 8 * (1 - ss(0, 1.6, this.real)) * (this.soft ? 0 : 1); c.fov = was ? fov : lerp(c.fov, fov, Math.min(1, dt * 4)); this.a.copy(this.look); this.a.y += .15 + n(37) * .06 * sh; c.lookAt(this.a); this.sideK = lerp(this.sideK || 0, g.shown && innerWidth >= 900 && c.aspect > 1.2 ? 1 : 0, Math.min(1, dt * 3)); if (this.sideK > .01) c.rotateY(-.20 * this.sideK); c.rotateZ(n(33) * .02 * sh); return { bend, cut: was };
  }
}
