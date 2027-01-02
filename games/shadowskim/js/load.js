// Loading: images to pixels, texture sets, and one place at a time.
import * as THREE from '../lib/three.module.min.js';
import { G } from './gl.js';
import { setBody, setLods } from './pilot.js';
import { STORE } from './store.js';
import { greyPNG } from './png.js';
import { make } from './gen.js';
import { decodeHeights, Terrain, NEAR_N, FAR_N } from './world.js';
export const BASE = new URL('../', import.meta.url).href;

export async function pixels(url) {
  let b = url; if (typeof url === 'string') try { const res = await fetch(url); if (!res.ok) throw new Error('Could not load ' + url.split('/').pop() + ' (' + res.status + ')'); b = await res.blob(); } catch (e) { b = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error(/^Could/.test(e.message) ? e.message : 'Could not load ' + url.split('/').pop())); im.src = url; }); }
  const bm = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(bm.width, bm.height) : Object.assign(document.createElement('canvas'), { width: bm.width, height: bm.height });
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bm, 0, 0); const d = x.getImageData(0, 0, bm.width, bm.height); bm.close?.(); return d;
}
async function image(url, o = {}) {
  const res = await fetch(url); if (!res.ok) throw new Error('Could not load ' + url.split('/').pop()); const bm = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'flipY' });
  const t = new THREE.Texture(bm); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = o.aniso || 4; t.minFilter = THREE.LinearMipmapLinearFilter; if (o.srgb) t.colorSpace = THREE.SRGBColorSpace; if (o.clamp) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t;
}
async function stack(names, size, srgb, aniso) {
  const all = await Promise.all(names.map(n => pixels(BASE + 'tex/' + n))); const s0 = all[0].width, k = s0 / size, d = new Uint8Array(size * size * 4 * names.length);
  all.forEach((im, l) => { const o = l * size * size * 4; if (k === 1) d.set(im.data, o); else for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) for (let c = 0; c < 4; c++) { let s = 0; for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) s += im.data[((j * k + b) * s0 + i * k + a) * 4 + c]; d[o + (j * size + i) * 4 + c] = s / k / k; } });
  const t = new THREE.DataArrayTexture(d, size, size, names.length); Object.assign(t, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, anisotropy: aniso }); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
// a data file as plain bytes, one per pixel. The canvas is only the last resort.
async function bytes(url) { try { return await greyPNG(url); } catch (e) { if (/\(\d+\)$/.test(e.message)) throw e; const im = await pixels(url), n = im.width * im.height, d = new Uint8Array(n); for (let i = 0; i < n; i++) d[i] = im.data[i * 4]; return { width: im.width, height: im.height, data: d }; } }
export async function loadShared(q, prog) {
  const L = [0, 1, 2, 3, 4, 5]; let k = 0; const step = p => p.then(v => { prog(++k / 7); return v; });
  const body = bytes(BASE + 'data/pilot.png'), lods = fetch(BASE + 'data/pilot-lods.bin').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null); const [alb, nrm, n2, n3, pine, leaf, bark, blade, rn, rc] = await Promise.all([step(stack(L.map(i => `a${i}.jpg`), q.tex, true, q.aniso)), step(stack(L.map(i => `n${i}.jpg`), q.tex, false, q.aniso)), step(image(BASE + 'tex/n2d.png')), step(pixels(BASE + 'tex/n3d.png')), step(image(BASE + 'tex/pine.png', { srgb: true, clamp: true })), step(image(BASE + 'tex/leaf.png', { srgb: true, clamp: true })), step(image(BASE + 'tex/bark.jpg', { srgb: true })), image(BASE + 'tex/blade.png', { srgb: true, clamp: true }), stack(['r0n.jpg', 'r1n.jpg', 'r2n.jpg'], q.rock, false, q.aniso), stack(['r0c.jpg', 'r1c.jpg', 'r2c.jpg'], q.rock, false, q.aniso)]);
  G.uRN.value = rn; G.uRC.value = rc;
  G.uAlb.value = alb; G.uNrm.value = nrm; G.uN2.value = n2; const N = 64, v = new Uint8Array(N * N * N * 4);
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = ((Math.floor(z / 8) * 64 + y) * 512 + (z % 8) * 64 + x) * 4, o = (z * N * N + y * N + x) * 4; for (let c = 0; c < 4; c++) v[o + c] = n3.data[s + c]; }
  { const m = await body, n = m.width * m.height, o = new Uint8Array(m.data.subarray(0, n)); setBody(o.buffer); setLods(await lods); }
  const t3 = new THREE.Data3DTexture(v, N, N, N); Object.assign(t3, { format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, needsUpdate: true });
  return { alb, nrm, n2, n3: t3, pine, leaf, bark, blade };
}
// what changes when you pick another launch point
export const pick = l => ({ ex: l.ex, dir: l.dir, line: l.line, lz: l.lz, alt: l.alt ? 1 : 0, deck: l.deck || 0 });
export async function loadPlace(id, prog, place) {
  if (place?.gen) { let L = place.launches; if (!L) { const r = await fetch(BASE + 'data/w/' + id + '.json'); if (!r.ok) throw new Error('Could not load ' + id + '.json (' + r.status + ')'); L = await r.json(); } const g = await make(place, async f => { prog(f * 0.94); await new Promise(r => setTimeout(r, 0)); }, L); if (g.kit.lz) L[0].lz = [...g.kit.lz]; g.meta.launches = L; clear(g.T, g.mask, L); Object.assign(g.meta, pick(L[0])); prog(1); return { ...wrap(g.meta, g.T, g.mask), kit: g.kit }; }
  // one packed file per map: details, launch points, forest map, then three levels of heights
  const im = await bytes(STORE[id] ? '/_blob/' + STORE[id] : BASE + 'data/' + id + '.png'); prog(0.5); const W = im.width, B = im.data; const H = new Uint32Array(B.slice(0, 16).buffer); if (H[0] !== 0x4d534b31) throw new Error('Could not read ' + id);
  let o = W; const take = n => { const v = B.slice(o, o + n); o += Math.ceil(n / W) * W; return v; }, td = new TextDecoder(); const meta = JSON.parse(td.decode(take(H[1]))), more = JSON.parse(td.decode(take(H[2]))), jpg = take(H[3]); const h = B.subarray(o, o + W * NEAR_N * 2); o += W * NEAR_N * 2; const hm = new Uint8Array(FAR_N * FAR_N * 2), hf = new Uint8Array(FAR_N * FAR_N * 2); for (let j = 0; j < FAR_N * 2; j++) { hm.set(B.subarray(o + j * W, o + j * W + FAR_N), j * FAR_N); hf.set(B.subarray(o + j * W + FAR_N, o + (j + 1) * W), j * FAR_N); }
  const mask = await pixels(new Blob([jpg], { type: 'image/jpeg' })); prog(0.7);
  const st = Array.isArray(meta.st) ? meta.st : [meta.st, meta.st, meta.st]; meta.launches = more; Object.assign(meta, pick(more[0])); const T = new Terrain(meta, decodeHeights(h, NEAR_N, meta.q0[0], meta.lo, st[0]), decodeHeights(hm, FAR_N, meta.q0[1], meta.lo, st[1]), decodeHeights(hf, FAR_N, meta.q0[2], meta.lo, st[2])); prog(1);
  return wrap(meta, T, mask);
}
// no trees where people step off or land
function clear(T, mask, L) { const n = mask.width, E = T.E0, d = mask.data, c = E / n; for (const l of L) { const cut = (x, z, r, f) => { const i0 = Math.max(0, Math.floor(((x - r) / E + 0.5) * n)), i1 = Math.min(n - 1, Math.ceil(((x + r) / E + 0.5) * n)), j0 = Math.max(0, Math.floor(((z - r) / E + 0.5) * n)), j1 = Math.min(n - 1, Math.ceil(((z + r) / E + 0.5) * n)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = f((i + 0.5) * c - E / 2 - x, (j + 0.5) * c - E / 2 - z); if (k < 1) d[(j * n + i) * 4] *= Math.max(0, k); } }; cut(l.lz[0], l.lz[2], 120, (x, z) => (Math.hypot(x, z) - 72) / 34); const [dx, dz] = l.dir; if (!l.deck) cut(l.ex[0], l.ex[2], 90, (x, z) => { const u = x * dx + z * dz, v = Math.abs(-x * dz + z * dx); return Math.min((Math.hypot(x, z) - 26) / 8, u > -8 && u < 70 ? (v - 16) / 9 : 1); }); } }
function wrap(meta, T, mask) {
  const mt = new THREE.DataTexture(new Uint8Array(mask.data.buffer), mask.width, mask.height, THREE.RGBAFormat); mt.minFilter = THREE.LinearMipmapLinearFilter; mt.magFilter = THREE.LinearFilter; mt.generateMipmaps = true; mt.anisotropy = 4; mt.needsUpdate = true;
  { const n = mask.width, w = T.wood = new Uint8Array(n * n); for (let i = 0; i < n * n; i++) w[i] = mask.data[i * 4]; T.woodN = n; }
  // distance to the nearest road, for crisp tarmac edges at any range
  const R = 3072, E = T.E0, rd = new Uint8Array(R * R).fill(255); for (const road of meta.roads) for (let i = 0; i < road.length - 1; i++) { const [ax, , az] = road[i], [bx, , bz] = road[i + 1], P = 16; const i0 = Math.max(0, Math.floor(((Math.min(ax, bx) - P) / E + 0.5) * R)), i1 = Math.min(R - 1, Math.ceil(((Math.max(ax, bx) + P) / E + 0.5) * R)), j0 = Math.max(0, Math.floor(((Math.min(az, bz) - P) / E + 0.5) * R)), j1 = Math.min(R - 1, Math.ceil(((Math.max(az, bz) + P) / E + 0.5) * R)); const vx = bx - ax, vz = bz - az, vv = vx * vx + vz * vz + 1e-9; for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) { const x = ((q + 0.5) / R - 0.5) * E - ax, z = ((j + 0.5) / R - 0.5) * E - az; const t = Math.min(1, Math.max(0, (x * vx + z * vz) / vv)); const d = Math.hypot(x - vx * t, z - vz * t) / 16 * 255; if (d < rd[j * R + q]) rd[j * R + q] = d; } }
  const rt = new THREE.DataTexture(rd, R, R, THREE.RedFormat); rt.minFilter = rt.magFilter = THREE.LinearFilter; rt.needsUpdate = true;
  return { meta, T, mask, maskTex: mt, roadTex: rt };
}
