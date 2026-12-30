// Wingsuit and parachute flight. Plain numbers only, no page needed, so every line can be test-flown automatically.
const D = Math.PI / 180, clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const SUITS = [
  { id: 'orange', name: 'Ember', kind: 'All-round', area: 1.75, cd0: 0.099, k: 0.31, clA: 2.35, roll: 1.0, mass: 90, note: 'Even handling, honest stall' },
  { id: 'blue', name: 'Fjord', kind: 'Agile', area: 1.58, cd0: 0.104, k: 0.325, clA: 2.4, roll: 1.28, mass: 88, note: 'Fast roll, for tight cracks' },
  { id: 'yellow', name: 'Sulphur', kind: 'All-round', area: 1.75, cd0: 0.099, k: 0.31, clA: 2.35, roll: 1.05, mass: 90, note: 'Even handling, easy to spot' },
  { id: 'race', name: 'Red Line', kind: 'Speed', area: 1.66, cd0: 0.088, k: 0.345, clA: 2.3, roll: 0.95, mass: 97, note: 'Low drag, needs speed to turn' },
  { id: 'white', name: 'Firn', kind: 'Big wing', area: 2.05, cd0: 0.097, k: 0.275, clA: 2.3, roll: 0.78, mass: 90, note: 'Longest glide, slow roll' },
  { id: 'paisley', name: 'Kaleido', kind: 'Big wing', area: 2.0, cd0: 0.099, k: 0.28, clA: 2.3, roll: 0.82, mass: 90, note: 'Long glide, loud print' },
];
const n1 = (x) => { const i = Math.floor(x), f = x - i, h = v => { const s = Math.sin(v * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; }; const u = f * f * (3 - 2 * f); return h(i) * (1 - u) + h(i + 1) * u; };

export class Flyer {
  constructor(T, suit, opt = {}) { this.T = T; this.suit = suit; this.assist = opt.assist ?? 1; this.wind = opt.wind || 0; this.wdir = opt.wdir || [0.8, 0.6]; this.rough = opt.rough ?? 1; this.fun = opt.fun ? 1 : 0; this.sport = opt.sport || 'wing'; this.air_ = opt.air || null; this.reset(); }
  reset() {
    const m = this.T.meta; this.p = { x: m.ex[0], y: this.T.exitY + 1.0, z: m.ex[2] }; this.v = { x: 0, y: 0, z: 0 }; this.dir = { x: m.dir[0], z: m.dir[1] }; this.phase = 'stand'; this.t = 0; this.pt = 0;
    this.alpha = 8 * D; this.bank = 0; this.fill = 0.3; this.tuck = 0; this.brake = 0; this.s = { x: -m.dir[1], y: 0, z: m.dir[0] }; // right-hand side
    this.d = { x: m.dir[0], y: 0, z: m.dir[1] }; this.g = 1; this.stall = 0; this.dist = 0; this.maxV = 0; this.speed = 0; this.open = 0; this.flare = 1; this.tog = [0, 0]; this.yaw = Math.atan2(m.dir[0], m.dir[1]); this.swing = 0; this.pitchV = 0; this.rollCmd = 0; this.pitchCmd = 0; this.land = null; this.buffet = 0; this.turnRate = 0; this.fuel = 0.55; this.boost = 0; this.tr = null; this.spinR = 0; this.spinP = 0; this.curl = 0; this.lift = 0; this.hd = 0; this.att = 0; this.yv = 0; this.climb = 0;
  }
  jump(v) { if (this.phase !== 'stand') return; if (this.sport === 'sky') { this.phase = 'fly'; this.pt = 0; this.v = v ? { ...v } : { x: this.dir.x * 3, y: 0, z: this.dir.z * 3 }; return; } if (this.sport === 'para') { this.phase = 'canopy'; this.pt = 0; this.open = 1; this.v = { x: this.dir.x * 7.5, y: 1.4, z: this.dir.z * 7.5 }; return; } this.phase = 'fly'; this.pt = 0; this.v = { x: this.dir.x * 5, y: 1.2, z: this.dir.z * 5 }; }
  // start already in the air, for tests and wingmen
  launch(p, v) { Object.assign(this.p, p); Object.assign(this.v, v); this.phase = 'fly'; this.fill = 1; this.pt = 5; }
  pull() { if (this.phase !== 'fly' || this.pt < 1.5) return false; if (this.sport === 'sky') { this.phase = 'open'; this.pt = 0; this.open = 0; return true; } this.phase = 'open'; this.pt = 0; this.open = 0; this.yaw = Math.atan2(this.v.x, this.v.z); return true; }
  // barrel rolls and flips: L, R, F, B. The body turns, the line hardly moves.
  trick(k) { if (this.phase !== 'fly' || this.pt < 2.2 || this.tr) return false; const T = k === 'L' || k === 'R' ? 0.72 : 0.95; this.tr = { k, t: 0, T }; if (k === 'B') this.v.y += 5.5; if (k === 'F') { this.v.x *= 1.05; this.v.z *= 1.05; } return true; }
  gust(out) { const t = this.t, p = this.p, k = this.rough * (0.35 + this.wind * 0.16); out[0] = this.wdir[0] * this.wind + k * n1(p.x * 0.016 + t * 0.31) + k * 0.6 * n1(p.z * 0.05 + 40 + t); out[1] = k * 0.9 * n1(p.z * 0.018 + 9 + t * 0.27) + k * 0.5 * n1(p.x * 0.06 + 70 + t * 1.1); out[2] = this.wdir[1] * this.wind + k * n1(p.y * 0.02 + 20 + t * 0.23); return out; }
  step(dt, c) { // c: pitch -1 dive .. +1 pull, roll -1 left .. +1 right, tuck, brake
    const N = Math.max(1, Math.ceil(dt / 0.012)), h = dt / N; for (let i = 0; i < N; i++) { this.t += h; this.pt += h; if (this.phase === 'fly') this.sport === 'sky' ? this.fall(h, c) : this.fly(h, c); else if (this.phase === 'open' || this.phase === 'canopy') this.sport === 'para' ? this.glide(h, c) : this.canopy(h, c); }
  }
  fly(h, c) {
    const { p, v, suit: S } = this, w = this._w || (this._w = [0, 0, 0]); this.gust(w); const ax = v.x - w[0], ay = v.y - w[1], az = v.z - w[2]; const V = Math.hypot(ax, ay, az) + 1e-6; const d = this.d; d.x = ax / V; d.y = ay / V; d.z = az / V;
    // keep a steady right-hand side even when falling straight down
    let sx = -d.z, sz = d.x; const hl = Math.hypot(sx, sz); const s = this.s; const k = ss(0.04, 0.3, hl); if (hl > 1e-4) { sx /= hl; sz /= hl; } const q0 = s.x * d.x + s.y * d.y + s.z * d.z; s.x -= d.x * q0; s.y -= d.y * q0; s.z -= d.z * q0; s.x = lerp(s.x, sx, k); s.y = lerp(s.y, 0, k); s.z = lerp(s.z, sz, k); const sl = Math.hypot(s.x, s.y, s.z) + 1e-9; s.x /= sl; s.y /= sl; s.z /= sl;
    const ux = s.y * d.z - s.z * d.y, uy = s.z * d.x - s.x * d.z, uz = s.x * d.y - s.y * d.x;
    const rho = 1.225 * Math.exp(-p.y / 9200), qd = 0.5 * rho * V * V; const auth = clamp(qd / 620, 0.12, 1.25);
    const F = this.fun; const want = F && c.boost && this.fuel > 0.004 && this.pt > 1.6 ? 1 : 0; this.boost += (want - this.boost) * Math.min(1, h * (want ? 7 : 4)); if (want) this.fuel = Math.max(0, this.fuel - h / 3.4);
    if (this.tr) { const q = this.tr; q.t += h; const u = Math.min(1, q.t / q.T), e = u * u * (3 - 2 * u), side = q.k === 'L' ? -1 : q.k === 'R' ? 1 : 0; this.spinR = side * e * 2 * Math.PI; this.spinP = side ? 0 : (q.k === 'F' ? 1 : -1) * e * 2 * Math.PI; this.curl = Math.sin(Math.PI * u); if (side) { const a = side * 64 * Math.sin(2 * Math.PI * u) * h; v.x += s.x * a; v.y += s.y * a; v.z += s.z * a; } if (u >= 1) { this.tr = null; this.spinR = this.spinP = this.curl = 0; } }
    // suit fills with air in the first seconds
    this.fill += (ss(9, 25, V) * 0.72 + 0.28 - this.fill) * h * 3; this.tuck += ((c.tuck || 0) - this.tuck) * h * 5; this.brake += ((c.brake || 0) - this.brake) * h * 6;
    this.pitchCmd += (clamp(c.pitch, -1, 1) - this.pitchCmd) * Math.min(1, h * (F ? 13 : 9)); this.rollCmd += (clamp(c.roll, -1, 1) - this.rollCmd) * Math.min(1, h * (F ? 13 : 9)); const P = this.pitchCmd, R = this.rollCmd;
    const trim = 13.2 * D; let al = P >= 0 ? lerp(trim, 35 * D, P * P * 0.45 + P * 0.55) : lerp(trim, 1.6 * D, -P);
    if (this.assist > 0) { const cb = Math.max(0.32, Math.cos(this.bank)); al += this.assist * trim * 0.55 * (1 / cb - 1) * (P > -0.3 ? 1 : 0.3); if (this.assist >= 1) al = Math.min(al, 30.5 * D); }
    if (this.avoid) al = Math.max(al, lerp(trim, 29 * D, this.avoid));
    this.alpha += (al - this.alpha) * Math.min(1, h * (F ? 7.2 : 4.6) * auth); const a = this.alpha;
    const rr = 128 * D * S.roll * clamp(auth, 0.25, 1.1) * (1 + 0.15 * this.tuck) * (F ? 1.5 : 1);
    if (this.assist > 0) { const bt = R * (F ? 80 : 74) * D; let e = bt - this.bank; this.bank += clamp(e * (F ? 4.9 : 3.4) * S.roll, -rr, rr) * h; } else { this.bank += R * rr * h; if (Math.abs(this.bank) > Math.PI) this.bank -= Math.sign(this.bank) * 2 * Math.PI; }
    // lift and drag
    const as = 30.8 * D; let cl = S.clA * a; const lin = S.clA * as; if (a > as) cl = lin * lerp(1, 0.62, ss(as, as + 11 * D, a)); this.stall = ss(as - 1.5 * D, as + 5 * D, a) + ss(20, 13, V) * (this.pt > 4 ? 1 : 0); this.buffet = clamp(this.stall, 0, 1); if (this.stall > 0.4 && this.assist < 1) this.bank += Math.sin(this.t * 7.3) * h * 1.6 * this.stall;
    const area = S.area * this.fill * (1 - 0.34 * this.tuck); const cd = S.cd0 * (F ? 0.93 : 1) * (1 + 0.55 * (1 - this.fill)) * (1 + 0.12 * this.tuck) + S.k * (F ? 0.86 : 1) * cl * cl + 0.24 * this.brake + 0.35 * ss(as, as + 12 * D, a); cl *= 1 - 0.18 * this.brake;
    const L = qd * area * cl / S.mass, Dg = qd * area * cd / S.mass, cb = Math.cos(this.bank), sb = Math.sin(this.bank);
    const sk = F ? 1.22 : 1, bo = this.boost * 25 * clamp((118 - V) / 40, 0, 1), up = this.lift; const fx = L * (cb * ux + sb * sk * s.x) - (Dg - bo) * d.x, fy = L * (cb * uy + sb * s.y) - (Dg - bo) * d.y + up + this.boost * 2.4, fz = L * (cb * uz + sb * sk * s.z) - (Dg - bo) * d.z; this.g = lerp(this.g, Math.hypot(fx, fy, fz) / 9.81, Math.min(1, h * 12));
    const y0 = Math.atan2(v.x, v.z); v.x += fx * h; v.y += (fy - 9.81) * h; v.z += fz * h; p.x += v.x * h; p.y += v.y * h; p.z += v.z * h; let dy = Math.atan2(v.x, v.z) - y0; if (dy > Math.PI) dy -= 6.28318; if (dy < -Math.PI) dy += 6.28318; this.turnRate = dy / h;
    this.dist += Math.hypot(v.x, v.z) * h; this.speed = Math.hypot(v.x, v.y, v.z); this.air = V; if (this.speed > this.maxV) this.maxV = this.speed; this.LD = L / Math.max(Dg, 1e-3); this.gr = v.y < -0.5 ? Math.hypot(v.x, v.z) / -v.y : 9.9;
  }
  // rolls and flips: only the body turns
  spin(h) { const q = this.tr; if (!q) return; q.t += h; const u = Math.min(1, q.t / q.T), e = u * u * (3 - 2 * u), side = q.k === 'L' ? -1 : q.k === 'R' ? 1 : 0; this.spinR = side * e * 2 * Math.PI; this.spinP = side ? 0 : (q.k === 'F' ? 1 : -1) * e * 2 * Math.PI; this.curl = Math.sin(Math.PI * u); if (u >= 1) { this.tr = null; this.spinR = this.spinP = this.curl = 0; } }
  // free fall without a wing: flat on the air at 200 km/h, swept back to slide across the sky, or head down at twice that
  fall(h, c) {
    const { p, v } = this, w = this._w || (this._w = [0, 0, 0]); this.gust(w); const F = this.fun, k9 = Math.min(1, h * (F ? 11 : 7)); this.pitchCmd += (clamp(c.pitch, -1, 1) - this.pitchCmd) * k9; this.rollCmd += (clamp(c.roll, -1, 1) - this.rollCmd) * k9; this.tuck += ((c.tuck || 0) - this.tuck) * h * 5; this.brake += ((c.brake || 0) - this.brake) * h * 5; this.spin(h);
    const want = F && c.boost && this.fuel > 0.004 && this.pt > 1.6 ? 1 : 0; this.boost += (want - this.boost) * Math.min(1, h * (want ? 6 : 4)); if (want) this.fuel = Math.max(0, this.fuel - h / 3.4);
    const P = this.pitchCmd, R = this.rollCmd, hd = this.hd += (this.tuck - this.hd) * Math.min(1, h * 1.7), tr = Math.max(0, -P), bk = Math.max(0, P), thin = Math.sqrt(1.1 / (1.225 * Math.exp(-Math.max(p.y, -50) / 9200)));
    this.yv += (-R * (F ? 2.3 : 1.9) * (1 - 0.45 * hd) - this.yv) * Math.min(1, h * 5.5); this.yaw += this.yv * h; this.turnRate = -this.yv;
    const vt = (lerp(lerp(54, 46.5, this.brake), 94, hd) - tr * (1 - hd) * 8.5 + this.boost * 11) * thin, vh = (tr * (1 - 0.6 * hd) * 31 - bk * 11 * (1 - hd)) * (1 + 0.35 * this.boost) * Math.min(1.2, thin), grip = clamp(Math.abs(v.y) / 42, 0.1, 1.15);
    const ax = Math.sin(this.yaw) * vh + w[0], az = Math.cos(this.yaw) * vh + w[2], q = Math.min(1, h * 1.15 * grip); const vx0 = v.x, vz0 = v.z; v.x += (ax - v.x) * q; v.z += (az - v.z) * q; const vy = v.y - w[1] * 0.4, acc = 9.81 * (vy < 0 ? (vy / vt) * (vy / vt) : 0); v.y += (acc - 9.81) * h; this.g = lerp(this.g, Math.hypot(acc, (v.x - vx0) / h, (v.z - vz0) / h) / 9.81, Math.min(1, h * 6)); p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
    this.att += (lerp(tr * 0.40 - bk * 0.30, 1.32, hd) - this.att) * Math.min(1, h * 4.5); this.bank += (R * 0.52 * (1 - 0.6 * hd) - this.bank) * Math.min(1, h * 5); const V = Math.hypot(v.x, v.y, v.z) + 1e-6, d = this.d; d.x = v.x / V; d.y = v.y / V; d.z = v.z / V; this.s.x = -Math.cos(this.yaw); this.s.y = 0; this.s.z = Math.sin(this.yaw);
    this.fill = 1; this.stall = 0; this.buffet = clamp((V - 70) / 40, 0, 1) * 0.35; this.air = V; this.speed = V; if (V > this.maxV) this.maxV = V; this.dist += Math.hypot(v.x, v.z) * h; this.gr = Math.hypot(v.x, v.z) / Math.max(1, -v.y); this.lift = 0;
  }
  // under a paraglider: slow, quiet, and going wherever the air goes
  glide(h, c) {
    const { p, v } = this, w = this._w || (this._w = [0, 0, 0]); this.gust(w); this.open = 1; if (this.phase === 'open') this.phase = 'canopy'; const l = clamp(Math.max(-c.roll, 0) + Math.max(c.pitch, 0), 0, 1), r = clamp(Math.max(c.roll, 0) + Math.max(c.pitch, 0), 0, 1); this.tog[0] += (l - this.tog[0]) * h * 4.5; this.tog[1] += (r - this.tog[1]) * h * 4.5; const [tl, tr] = this.tog, both = Math.min(tl, tr), diff = tr - tl, F = this.fun; const want = F && c.boost && this.fuel > 0.004 ? 1 : 0; this.boost += (want - this.boost) * Math.min(1, h * 3); if (want) this.fuel = Math.max(0, this.fuel - h / 5); const bar = clamp(Math.max(-c.pitch, 0) + (c.tuck || 0), 0, 1);
    this.flare += ((both > 0.75 ? 0 : 1) - this.flare) * h * (both > 0.75 ? 0.6 : 0.5); const deep = ss(0.86, 1, both) * (1 - this.flare), low = clamp((6 - (p.y - this.T.h(p.x, p.z))) / 5, 0, 1); const bankT = (diff * 40 + clamp(c.roll, -1, 1) * 7) * D; this.bank += (bankT - this.bank) * Math.min(1, h * 1.7); const cb = Math.cos(this.bank);
    const fwd = (lerp(10.8, 6.6, both) + bar * 5.0 + this.boost * 7) / Math.sqrt(cb), sink = (lerp(1.12, 1.02, ss(0.1, 0.45, both)) + ss(0.5, 1, both) * 0.35 + bar * bar * 1.7 + this.boost * 0.6 + deep * 4.2) / Math.pow(cb, 1.6) - low * both * this.flare * 0.75 + (c.brake || 0) * 5.5;
    this.yaw -= Math.tan(this.bank) * 9.81 / Math.max(fwd, 6) * h * 1.0; this.turnRate = Math.tan(this.bank) * 9.81 / fwd; const up = this.air_ ? this.air_.up(p) : 0; this.lift = up; const tx = Math.sin(this.yaw) * fwd + w[0], tz = Math.cos(this.yaw) * fwd + w[2], ty = -sink + up + w[1] * 0.35; const k = Math.min(1, h * 1.5); v.x += (tx - v.x) * k; v.z += (tz - v.z) * k; v.y += (ty - v.y) * Math.min(1, h * 1.8); p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
    this.climb += (v.y - this.climb) * h * 1.6; this.g = lerp(this.g, 1 / cb + (ty - v.y) * 0.05, h * 4); this.dist += Math.hypot(v.x, v.z) * h; this.speed = Math.hypot(v.x, v.y, v.z); if (this.speed > this.maxV) this.maxV = this.speed; this.gr = v.y < -0.3 ? Math.hypot(v.x, v.z) / -v.y : 9.9; this.alpha += (8 * D - this.alpha) * h; this.buffet = clamp(Math.abs(up) * 0.05 + deep, 0, 0.6);
  }
  canopy(h, c) {
    const { p, v } = this; const w = this._w || (this._w = [0, 0, 0]); this.gust(w); this.open = Math.min(1, this.open + h / 2.6); const o = this.open; const infl = ss(0.22, 0.95, o);
    const l = clamp(Math.max(-c.roll, 0) + Math.max(c.pitch, 0), 0, 1), r = clamp(Math.max(c.roll, 0) + Math.max(c.pitch, 0), 0, 1); this.tog[0] += (l - this.tog[0]) * h * 5; this.tog[1] += (r - this.tog[1]) * h * 5; const [tl, tr] = this.tog; const both = Math.min(tl, tr), diff = tr - tl, front = Math.max(-c.pitch, 0);
    // toggles held deep trade speed for a short float, then it sinks
    this.flare += ((both > 0.6 ? 0 : 1) - this.flare) * h * (both > 0.6 ? 0.85 : 0.5); const lift = both * this.flare; const fwd = lerp(11.2, 4.6, both * (1.25 - 0.45 * this.flare)) + front * 5.5; const sink = lerp(4.6, 0.7, ss(0.25, 1, lift)) + (1 - this.flare) * both * 3.4 + front * 5 + Math.abs(diff) * 3.2;
    this.bank += (diff * 48 * D - this.bank) * h * 2.2; this.yaw -= Math.sin(this.bank) * (1.55) * h * infl; const tx = Math.sin(this.yaw) * fwd + w[0], tz = Math.cos(this.yaw) * fwd + w[2], ty = -sink + w[1] * 0.6; const sp0 = Math.hypot(v.x, v.y, v.z);
    if (infl < 1) { // opening: drag grows with the canopy
      const A = 0.8 + 21 * infl * infl; const rho = 1.225 * Math.exp(-p.y / 9200); const V = sp0 + 1e-6, a = Math.min(52, 0.5 * rho * V * V * A * 0.9 / 92); v.x -= v.x / V * a * h; v.y -= v.y / V * a * h + 9.81 * h * (1 - 0) ; v.z -= v.z / V * a * h; this.g = lerp(this.g, a / 9.81, h * 14); }
    const k = Math.min(1, h * 1.9 * infl * infl); v.x += (tx - v.x) * k; v.z += (tz - v.z) * k; v.y += (ty - v.y) * Math.min(1, h * 2.6 * infl * infl); if (infl >= 1) this.g = lerp(this.g, 1 + Math.abs(this.bank) * 0.5, h * 4); if (this.phase === 'open' && o >= 1) { this.phase = 'canopy'; this.pt = 0; }
    p.x += v.x * h; p.y += v.y * h; p.z += v.z * h; this.dist += Math.hypot(v.x, v.z) * h; this.speed = Math.hypot(v.x, v.y, v.z); this.gr = v.y < -0.3 ? Math.hypot(v.x, v.z) / -v.y : 9.9; this.alpha += (8 * D - this.alpha) * h;
  }
}

// ---- the flown line and an autopilot that follows it
export class Line {
  constructor(meta) { this.pt = meta.line.map(a => ({ x: a[0], y: a[1], z: a[2], g: a[3] })); this.alt = !!meta.alt; this.s = [0]; for (let i = 1; i < this.pt.length; i++) this.s.push(this.s[i - 1] + Math.hypot(this.pt[i].x - this.pt[i - 1].x, this.pt[i].z - this.pt[i - 1].z)); this.len = this.s[this.s.length - 1]; }
  at(s, o = {}) { s = clamp(s, 0, this.len - 0.01); let i = Math.min(this.pt.length - 2, Math.floor(s / this.len * (this.pt.length - 1))); while (i > 0 && this.s[i] > s) i--; while (i < this.pt.length - 2 && this.s[i + 1] < s) i++; const t = (s - this.s[i]) / (this.s[i + 1] - this.s[i]), a = this.pt[i], b = this.pt[i + 1]; o.x = lerp(a.x, b.x, t); o.y = lerp(a.y, b.y, t); o.z = lerp(a.z, b.z, t); o.g = lerp(a.g, b.g, t); return o; }
  near(p, hint = 0, span = 260) { let best = 1e18, bs = hint; for (let i = 0; i < this.pt.length - 1; i++) { if (this.s[i + 1] < hint - 40 || this.s[i] > hint + span) continue; const a = this.pt[i], b = this.pt[i + 1], vx = b.x - a.x, vz = b.z - a.z; const t = clamp(((p.x - a.x) * vx + (p.z - a.z) * vz) / (vx * vx + vz * vz), 0, 1); const e = (p.x - a.x - vx * t) ** 2 + (p.z - a.z - vz * t) ** 2; if (e < best) { best = e; bs = this.s[i] + t * (this.s[i + 1] - this.s[i]); } } return [bs, Math.sqrt(best)]; }
}
export class Auto {
  constructor(f, line, o = {}) { this.f = f; this.line = line; this.s = 0; this.off = o.off || 0; this.up = o.up || 0; this.clear = o.clear ?? 14; this.c = { pitch: 0, roll: 0, tuck: 0, brake: 0 }; this.track = o.track || null; }
  control(dt) {
    const { f, line, c } = this, p = f.p, v = f.v; const [s, e] = line.near(p, this.s); this.s = s; this.e = e; const hv = Math.hypot(v.x, v.z), look = clamp(hv * 1.25, 26, 95); const A = line.at(s + look), B = line.at(s + look + 14); const tx = B.x - A.x, tz = B.z - A.z, tl = Math.hypot(tx, tz) || 1; const gx = A.x - tz / tl * this.off, gz = A.z + tx / tl * this.off;
    // heading error, positive = target is to the right
    const dx = gx - p.x, dz = gz - p.z, dl = Math.hypot(dx, dz) || 1; const cr = (v.x * dz - v.z * dx) / (Math.max(hv, 1) * dl), dt2 = (v.x * dx + v.z * dz); let ang = Math.atan2(cr, dt2 / (Math.max(hv, 1) * dl)); const need = 2 * Math.sin(ang) * hv * hv / dl; const bank = Math.atan2(need, f.fun ? 11 : 9.0); c.roll = clamp(bank / ((f.fun ? 80 : 74) * D), -1, 1);
    // height: hold a clearance above the ground ahead
    let target; if (this.track) target = this.track(s + look); else { let g = -1e9; for (let q = 0.15; q <= 1.01; q += 0.17) { const L = line.at(s + look * q * 1.25); const y = (line.alt ? f.T.top(L.x - tz / tl * this.off, L.z + tx / tl * this.off) : f.T.h(L.x - tz / tl * this.off, L.z + tx / tl * this.off)) + this.clear + this.up; const lin = y + (1 - q) * 0; if (q > 0.8 || y > p.y + v.y * (look * q * 1.25) / Math.max(hv, 8) + 1) g = Math.max(g, y - 0 * lin); } target = line.alt ? Math.max(g, line.at(s + look).y + this.up) : g; }
    const gam = Math.atan2(v.y, Math.max(hv, 1)), des = Math.atan2(target - p.y, look); const err = des - gam; const lim = f.speed < 34 ? -0.05 : 1; const P = clamp(err * 3.6 + 0.02, -1, 1); c.pitch = Math.min(P, lim + (f.speed > 50 ? 0 : 0)); c.tuck = err < -0.35 && f.speed < 70 ? 0.6 : 0; c.brake = f.speed > 74 ? clamp((f.speed - 74) / 12, 0, 1) : 0; if (f.phase === 'fly' && f.pt < 2.2) { c.pitch = -0.4; c.tuck = 0; } return c;
  }
}
