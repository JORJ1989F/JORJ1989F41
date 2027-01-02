// Keeps the picture as sharp as this device can draw it in time. Every change of sharpness makes all the picture buffers again, which costs
// a hitch, so it looks at a good stretch of frames first, closes in on the sharpest setting that keeps up, and then leaves it alone.
export class Pace {
  constructor() { this.known = false; this.skip = 6; this.clear(); this.good = 0; this.bad = 2; this.at = 0; this.wait = 15000; }
  clear() { this.n = 0; this.sum = 0; this.top = 0; }
  rest(k) { this.skip = Math.max(this.skip, k); this.clear(); }
  // another place or another window: what was learned no longer counts
  fresh() { this.good = 0; this.bad = 2; this.wait = 15000; this.rest(5); }
  // ms: how long the last frame took. Gives a new sharpness, or 0 to stay as it is
  next(ms, scale, want, slow, fast, now) {
    if (ms > 1500) { this.rest(3); return 0; } if (this.skip > 0) { this.skip -= ms > 120 ? 2 : 1; return 0; }
    this.n++; this.sum += ms; if (ms > this.top) this.top = ms; if (this.n < 3 || this.n < 6 && this.sum < 900 || this.sum < 550) return 0;
    this.known = true; const avg = (this.sum - this.top) / (this.n - 1); if (avg < slow && this.n < 30) return 0; this.clear(); // one slow frame on its own says nothing
    if (avg > slow) {
      if (scale <= 0.4) return 0; this.bad = Math.min(this.bad, scale); if (this.good >= scale - 0.02) this.good = 0; let s = this.good; // back to what worked
      if (!s) s = scale * Math.min(0.92, Math.max(0.6, Math.sqrt(want / avg))); this.at = now + 2500; this.skip = 3; return Math.max(0.4, s);
    }
    if (avg < fast && scale < 1) {
      this.good = Math.max(this.good, scale); if (now < this.at) return 0; const gap = this.bad - scale;
      if (this.bad > 1.5) { this.skip = 3; this.at = now + 1200; return Math.min(1, scale * 1.18); }
      if (gap > 0.05) { this.skip = 3; this.at = now + 1200; return scale + gap / 2; }
      this.bad = 2; this.at = now + this.wait; this.wait = Math.min(120000, this.wait * 2); // as sharp as it gets here. Ask again much later
    }
    return 0;
  }
}
