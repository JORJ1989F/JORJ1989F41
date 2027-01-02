// Puts one place on screen: loads it, lights it, and draws every frame.
import * as THREE from '../lib/three.module.min.js';
import { G, CHIP } from './gl.js';
import { Sky, skyDome } from './sky.js';
import { TerrainGfx } from './terrain.js';
import { Forest } from './forest.js';
import { Post } from './post.js';
import { loadShared, loadPlace, pick } from './load.js';
import { sunVec, lightOf, SKIES } from './places.js';
import { Props } from './props.js';
import { Cover } from './cover.js';
import { Life } from './life.js';
import { Struct } from './struct.js';
import { PILOTS } from './pilot.js';

export const QUALITY = {
  low: { name: 'Light', lq: 1, lod: 3.2, disp: 0.8, tex: 512, rock: 1024, aniso: 2, card: 96, gap: 6.4, trees: 60000, near: 34, far: 1500, msaa: 2, shadow: 1024, cover: 0.3, maxPx: 2.1e6 },
  mid: { name: 'Standard', pom: 9, poms: 4, lod: 3.7, disp: 1, tex: 1024, rock: 1024, aniso: 4, card: 160, gap: 5.2, trees: 130000, near: 48, far: 2300, msaa: 4, shadow: 2048, cover: 0.6, maxPx: 3.7e6 },
  high: { name: 'High', pom: 14, poms: 6, lod: 4.6, disp: 1, tex: 1024, rock: 2048, aniso: 8, card: 224, gap: 4.7, trees: 230000, near: 64, far: 3200, msaa: 4, shadow: 2048, cover: 1, maxPx: 8.3e6 },
};
const breathe = () => new Promise(r => setTimeout(r, 0));

export class Engine {
  constructor(canvas, qname) {
    this.canvas = canvas; this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: !!window.__keep });
    const r = this.r; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false; r.shadowMap.enabled = false; r.setPixelRatio(1);
    const gl = r.getContext(); if (!gl.getExtension('EXT_color_buffer_float')) gl.getExtension('EXT_color_buffer_half_float'); CHIP.nofl = !gl.getExtension('OES_texture_float_linear'); CHIP.half = !gl.getExtension('EXT_color_buffer_float');
    this.setQuality(qname); this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(72, 16 / 9, 0.12, 90000); this.scene.matrixWorldAutoUpdate = true;
    this.post = new Post(r); this.scale = 1; this.time = 0; this.dome = skyDome(); this.scene.add(this.dome); this.casters = new THREE.Scene();
    this.shCam = [new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 7000), new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 7000)]; this.shR = [130, 640]; this.shC = [null, null]; this.shSet = null;
    this.makeShadow(); this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.pilots = []; this.view = {};
    // small shadow atlas for the pilots themselves
    this.ps = new THREE.WebGLRenderTarget(512, 512, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false, format: THREE.RedFormat }); r.initRenderTarget(this.ps); G.uPS.value = this.ps.texture; this.psCam = new THREE.OrthographicCamera(-1.8, 1.8, 1.8, -1.8, 0.1, 40); this.psMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }); this.psScene = new THREE.Scene();
  }
  setQuality(n) { this.qname = n; this.q = QUALITY[n]; }
  makeShadow() {
    this.sh = [0, 1].map(() => { const n = this.q.shadow; const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; return new THREE.WebGLRenderTarget(n, n, { depthTexture: d, format: THREE.RedFormat, generateMipmaps: false }); });
    G.uShA.value = this.sh[0].depthTexture; G.uShB.value = this.sh[1].depthTexture;
  }
  async shared(prog) { if (this.lib) return; this.lib = await loadShared(this.q, prog); this.sky = new Sky(this.r, this.lib.n3); }
  async load(place, light, say) {
    const step = (t, f) => { say(t, f); return breathe(); }; await step('Loading rock and grass', 0.02); await this.shared(f => say('Loading rock and grass', 0.02 + f * 0.2));
    const s = sunVec(place, light); G.uSun.value.set(...s).normalize(); const K = this.K = SKIES[lightOf(place, light)]; this.kind = lightOf(place, light);
    if (!this.pd || this.pd.id !== place.id) { this.unload(); const d = await loadPlace(place.id, f => say(place.gen ? 'Building the world' : 'Reading the mountain', 0.22 + f * 0.2), place); d.id = place.id; d.T.woodH = place.treeH[1]; this.pd = d; await step('Shaping the ground', 0.44); this.place = place; this.T = d.T; this.tg = new TerrainGfx(this.r, d.T, place, { mask: d.maskTex, road: d.roadTex }, this.q); this.scene.add(this.tg.mesh); this.fresh = true; } else this.fresh = false;
    G.uAir.value.set(place.haze * 1.55 * K.air * (place.gen && (K.el ?? 20) < 10 && !K.own ? 1.5 : 1), d_base(this.T, place), place.hazeH, 1.55 * (K.ray || 1)); G.uHazeC.value.set(...(K.haze || [1, 1, 1.02])); G.uCloudS.value.set(1 / 5200, K.storm ? 0.9 : 0.66 - Math.min(0.62, place.cov + (K.cov || 0)) * 0.16, place.seed, place.seed * 0.7); G.uNight.value = K.night || 0; G.uFlash.value = 0; G.uAmb.value = 1.42 * (K.amb || 1); G.uLava.value = place.lava || 0; G.uSpace.value = K.space || 0; G.uAur.value = K.aur ?? 1; { const P = place.planet, w = G.uPl.value; if (P && (K.space || K.own || !K.storm)) { const a = P.az * Math.PI / 180, e = P.el * Math.PI / 180; w.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e), P.size); G.uPlA.value.set(...P.a); G.uPlB.value.set(...P.b); G.uPlR.value = P.ring ? 1 : 0; } else w.set(0, 1, 0, 0); } this.setSea();
    await step('Casting the mountain shadows', 0.5); await this.tg.precompute(breathe);
    await step('Painting the sky', 0.6); await this.sky.bake({ alt: this.T.meta.ex[1] * 0.75, turb: place.turb * (K.turb || 1), cov: Math.max(0.08, place.cov + (K.cov || 0)), storm: K.storm, night: K.night, sun: K.sun, E: K.E, Es: K.Es, ry: K.ry, base: place.base, thick: place.thick, seed: place.seed, cirrus: place.cirrus * (K.cirrus ?? 1) }, f => { say('Painting the sky', 0.6 + f * 0.14); return breathe(); });
    if (this.fresh) {
      await step('Growing the forest', 0.75); this.forest = new Forest(this.r, this.lib, this.q); await this.forest.plant(this.T, place, this.pd.mask, f => { say('Growing the forest', 0.75 + f * 0.15); return breathe(); }); this.scene.add(this.forest.group); this.casters.add(this.forest.shaMesh); this.tg.uniforms.uTreeR.value = this.q.far;
      await step('Building the village', 0.92); this.props = new Props(this, place, this.pd); this.scene.add(this.props.group); this.casters.add(this.props.cast); this.cover = new Cover(this, place); this.scene.add(this.cover.group); await step('Filling the rivers', 0.96); this.life = new Life(this, place, this.pd); this.scene.add(this.life.group); if (this.pd.kit) { await step('Raising the towers', 0.97); this.struct = new Struct(this, place, this.pd); this.scene.add(this.struct.group); this.casters.add(this.struct.cast); }
    } else this.props.relight?.(light);
    this.shC = [null, null]; this.shSet = null; this.post.first = true; await step('Checking the wind', 0.98);
  }
  unload() { if (!this.pd) return; this.scene.remove(this.tg.mesh, this.forest.group, this.props.group, this.cover.group, this.life.group); this.life.dispose(); if (this.struct) { this.scene.remove(this.struct.group); this.casters.remove(this.struct.cast); this.struct.dispose(); this.struct = null; } this.casters.remove(this.forest.shaMesh, this.props.cast); this.tg.dispose(); this.forest.dispose(); this.props.dispose(); this.cover.dispose(); this.pd.maskTex.dispose(); this.pd.roadTex.dispose(); this.pd = null; }
  // the cloud sheet lies between the ledge and the landing, wherever you start
  setSea() { const m = this.T.meta, k = this.K.sea, y0 = m.lz[1], y1 = this.T.exitY; if (!k) return void G.uSea.value.set(0, 100, 0, 1); const top = Math.min(y1 - 70, y0 + Math.max(k[0] < 0.3 ? 70 : 240, (y1 - y0) * k[0])); G.uSea.value.set(top, k[1], k[2], k[3]); G.uSeaA.value = k[4] ?? 1; }
  // nothing between here and the sun, neither ground nor anything built
  clearSun(p) { const S = G.uSun.value; if (this.T.ray(p, S, 5000) < 5000) return false; const k = this.T.sol; if (k) for (let t = 2, i = 0; t < 1500 && i < 60; i++) { const d = k.sd(p.x + S.x * t, p.y + S.y * t, p.z + S.z * t, 46); if (d < 0.2) return false; t += Math.max(1.5, d); } return true; }
  // stand somewhere else on the same mountain
  launch(i) { const m = this.T.meta, l = typeof i === 'object' ? i : m.launches[i] || m.launches[0]; Object.assign(m, pick(l)); this.T.setExit(); this.tg.uniforms.uLZ.value.set(m.ex[0], m.ex[2], m.lz[0], m.lz[2]); G.uAir.value.y = d_base(this.T); this.setSea(); this.props.setLaunch(); this.shC = [null, null]; this.shSet = null; this.post.first = true; }
  resize(w, h) { this.vw = w; this.vh = h; }
  shadows(ex, ey, ez, fx, fz) {
    const S = G.uSun.value, y = this.T.sol ? Math.max(this.T.h(ex, ez), ey - 500) : this.T.h(ex, ez); G.uShOn.value = this.T.sol || ey - y < 900 ? 1 : 0; if (!G.uShOn.value) return; let did = false;
    for (let i = 0; i < 2; i++) {
      const R = this.shR[i], cx = ex + fx * R * 0.55, cz = ez + fz * R * 0.55, c = this.shC[i]; if (c && Math.hypot(c.x - cx, c.z - cz) < R * (i ? 0.16 : 0.10) && Math.abs(c.y - y) < R * 0.5) continue; if (did && c) continue;
      const cy = this.T.sol && this.T.sol.sd(ex, ey, ez, 90) < 46 ? ey - R * 0.45 : Math.min(this.T.h(cx, cz), ey); this.shC[i] = { x: cx, y, z: cz }; if (!this.shSet || Math.hypot(this.shSet.x - cx, this.shSet.z - cz) > 60) { this.shSet = { x: cx, z: cz }; this.forest.shadowSet(cx, cz, 760); }
      const cam = this.shCam[i]; cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R; cam.position.set(cx + S.x * 3000, cy + S.y * 3000, cz + S.z * 3000); cam.up.set(0, 1, 0); cam.lookAt(cx, cy, cz); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      const m = (i ? G.uMB : G.uMA).value; m.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); this.r.setRenderTarget(this.sh[i]); this.r.clear(); this.r.render(this.casters, cam); did = true;
    }
  }
  pilotShadow() {
    const S = G.uSun.value, X = G.uPX.value.set(S.z, 0, -S.x).normalize(), Y = G.uPY.value.crossVectors(S, X); const r = this.r; let any = false; this.ps.texture.generateMipmaps = false; r.setRenderTarget(this.ps); this.ps.scissorTest = false; r.setClearColor(0, 1); r.clear();
    for (let i = 0; i < 4; i++) { const p = this.pilots[i], c = G.uPP.value[i]; if (!p || !p.group.visible) { c.set(0, -1e6, 0); continue; } c.copy(p.pos); any = true; const cam = this.psCam; const m = this.pm.makeBasis(X, Y, S).setPosition(c.x + S.x * 15, c.y + S.y * 15, c.z + S.z * 15); cam.matrixAutoUpdate = false; cam.matrix.copy(m); cam.matrixWorld.copy(m); cam.matrixWorldInverse.copy(m).invert(); cam.matrixWorldAutoUpdate = false; this.ps.viewport.set((i & 1) * 256, (i >> 1) * 256, 256, 256); r.setRenderTarget(this.ps); r.autoClear = false; p.castShadow(r, cam); r.autoClear = true; }
    this.ps.texture.generateMipmaps = true; this.ps.viewport.set(0, 0, 512, 512); r.autoClear = false; r.setRenderTarget(this.ps); this.psScene.overrideMaterial = null; r.render(this.psScene, this.psCam); r.autoClear = true; r.setRenderTarget(null);
  }
  // light that comes back up: sunlight off the ground in the ground's own colour, and at night the lamps of a town below
  glow(x, y, z) {
    const p = this.place, K = this.K, L = p.levels || [0, 0, 1e5], b = G.uBnc.value, C = G.uSunC.value, S = G.uSun.value, g = this.T.h(x, z), up = Math.max(0, y - g), wet = g < this.T.water + 1, sn = !wet && g > (L[2] ?? 1e5) + 60;
    const a = wet ? [.05, .10, .13] : sn ? [.80, .84, .92] : [0, 1, 2].map(i => ((p.cGrass?.[i] ?? .1) + (p.cGrass2?.[i] ?? .1) + (p.cScree?.[i] ?? .3) * 1.4 + (p.cRock?.[i] ?? .3) * .6) / 4 * 1.25), k = .16 * Math.max(S.y, .10), t = K.night && p.town ? p.town * Math.exp(-up / 320) * .05 : 0, f = 1 - Math.exp(-(this.dtl || .016) * 2.5);
    b.x += (C.x * k * a[0] + t - b.x) * f; b.y += (C.y * k * a[1] + t * .60 - b.y) * f; b.z += (C.z * k * a[2] + t * .30 - b.z) * f;
  }
  frame(dt, o = {}) {
    this.dtl = dt; this.post.on.ao = this.q.lod > 3.5 ? 1 : 0;
    const r = this.r, cam = this.cam; r.info.reset(); this.time += dt; G.uTime.value = this.time; G.uCloudS.value.z += dt * 0.0009; const px = Math.min(this.vw * this.vh, 8.3e6), w = this.vw * this.scale, h = this.vh * this.scale;
    if (this.canvas.width !== this.vw || this.canvas.height !== this.vh) r.setSize(this.vw, this.vh, false); this.post.size(w, h, this.q.msaa); cam.aspect = this.vw / this.vh; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const e = cam.matrixWorld.elements; G.uEye.value.set(e[12], e[13], e[14]);
    this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.pm); const fl = Math.hypot(e[8], e[10]) + 1e-6; this.shadows(e[12], e[13], e[14], -e[8] / fl, -e[10] / fl); this.pilotShadow(); for (const p of PILOTS) p.detail(Math.max(0.01, Math.hypot(p.pos.x - e[12], p.pos.y - e[13], p.pos.z - e[14]) - 1.25) * 2 / cam.projectionMatrix.elements[5] / h);
    this.tg.update(cam); this.forest.update(this.fr, e[12], e[13], e[14], this.tg.skyline); this.props.update(dt, cam, o); this.cover.update(cam); this.life.update(dt, cam, this.snd, this.calm); this.struct?.update(dt);
    this.glow(e[12], e[13], e[14]); r.setRenderTarget(this.post.main); r.setClearColor(0, 1); r.clear(); r.render(this.scene, cam);
    // is the sun in frame and unblocked?
    const S = G.uSun.value, v = this._v || (this._v = new THREE.Vector3()), s2 = this._s || (this._s = new THREE.Vector2()); v.set(e[12] + S.x * 1e4, e[13] + S.y * 1e4, e[14] + S.z * 1e4).project(cam); let fl2 = 0; if (v.z < 1 && Math.abs(v.x) < 1.25 && Math.abs(v.y) < 1.25 && this.clearSun(G.uEye.value)) fl2 = 1; if (v.z >= 1) this.fl = 0; this.fl = (this.fl || 0) + (fl2 - (this.fl || 0)) * Math.min(1, dt * 7); s2.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
    this.post.render(cam, dt, { flare: this.fl * (this.K.night ? 0.05 : 0.5), sun: s2, ray: v.z < 1 ? Math.max(0, 1 - Math.max(0, Math.max(Math.abs(v.x), Math.abs(v.y)) - 0.9) * 1.6) * (this.K.night ? 0.25 : this.K.storm ? 0.7 : 1) : 0, exp: this.K.exp || 1, grade: this.K.grade, cs: this.K.night ? 0 : this.K.storm ? .08 : .42, t: this.time, ...o });
  }
}
function d_base(T, p) { return T.meta.lz[1]; }
