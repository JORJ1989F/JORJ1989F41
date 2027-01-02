// Trees: a few modelled species, painted into view-angle cards at load, then placed by the hundred thousand.
import * as THREE from '../lib/three.module.min.js';
import { G, mat, COMMON } from './gl.js';
import { rng } from './world.js';

const AZ = 8, EL = 4, ELS = [0, 26, 52, 80].map(v => v * Math.PI / 180);

function card(out, base, dir, side, len, wid, droop, shade, segs = 2, uv = [0, 0, 1, 1]) {
  // bent strip of foliage that starts at base and follows dir
  const s = out.pos.length / 3; const n = new THREE.Vector3().crossVectors(side, dir).normalize(); if (n.y < 0) n.negate();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, p = base.clone().addScaledVector(dir, len * t); p.y -= droop * t * t * len;
    for (const k of [-1, 1]) { const q = p.clone().addScaledVector(side, k * wid * 0.5); out.pos.push(q.x, q.y, q.z); out.uv.push(uv[0] + (k * 0.5 + 0.5) * (uv[2] - uv[0]), uv[1] + t * (uv[3] - uv[1])); out.nor.push(n.x, n.y, n.z); out.ao.push(shade * (0.35 + 0.65 * t)); out.kind.push(0); }
  }
  for (let i = 0; i < segs; i++) { const a = s + i * 2; out.ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
}
function trunk(out, h, r0, r1, sides = 6, lean = 0) {
  const s = out.pos.length / 3; for (let j = 0; j <= 3; j++) for (let i = 0; i <= sides; i++) { const a = i / sides * 6.2832, t = j / 3, r = r0 + (r1 - r0) * t; out.pos.push(Math.cos(a) * r + lean * t * t, h * t, Math.sin(a) * r); out.nor.push(Math.cos(a), 0, Math.sin(a)); out.uv.push(i / sides * 2, t * h / 3); out.ao.push(0.6); out.kind.push(1); }
  for (let j = 0; j < 3; j++) for (let i = 0; i < sides; i++) { const a = s + j * (sides + 1) + i, b = a + 1, c = a + sides + 1, d = c + 1; out.ix.push(a, c, b, b, c, d); }
}
function conifer(seed, whorls, w0, slim, sparse) {
  const R = rng(seed), o = { pos: [], nor: [], uv: [], ao: [], kind: [], ix: [] }; trunk(o, 0.97, 0.013, 0.002, 6);
  for (let k = 0; k < whorls; k++) {
    const t = k / (whorls - 1), y = 0.07 + 0.885 * Math.pow(t, 0.93); const L = w0 * Math.pow(1 - t, slim) * (0.82 + 0.36 * R()) + 0.018; const n = Math.round(5 + 2.6 * (1 - t)); const a0 = R() * 6.28;
    for (let i = 0; i < n; i++) {
      if (R() < sparse) continue; const a = a0 + i / n * 6.2832 + (R() - 0.5) * 0.4; const up = 0.30 * t - 0.12 + (R() - 0.5) * 0.12; const d = new THREE.Vector3(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)); const s = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
      const l = L * (0.85 + 0.3 * R()); const roll = (R() - 0.5) * 0.5; const s1 = s.clone().multiplyScalar(Math.cos(0.42 + roll)).add(new THREE.Vector3(0, Math.sin(0.42 + roll), 0)), s2 = s.clone().multiplyScalar(Math.cos(-0.42 + roll)).add(new THREE.Vector3(0, Math.sin(-0.42 + roll), 0));
      const b = new THREE.Vector3(0, y, 0); card(o, b, d, s1, l, l * 0.78, 0.30 + 0.25 * (1 - t), 0.5 + 0.5 * t); card(o, b, d, s2, l, l * 0.78, 0.34 + 0.25 * (1 - t), 0.45 + 0.5 * t);
    }
  }
  for (let i = 0; i < 3; i++) { const a = i * 1.05; card(o, new THREE.Vector3(0, 0.90, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), 0.105, 0.05, 0, 1); }
  return o;
}
function broad(seed) {
  const R = rng(seed), o = { pos: [], nor: [], uv: [], ao: [], kind: [], ix: [] }; trunk(o, 0.62, 0.026, 0.008, 6, 0.03);
  const blobs = []; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 * 2.4, h = 0.36 + 0.5 * (i / 9), r = (0.23 - 0.2 * Math.abs(h - 0.55)) * (0.5 + 0.7 * R()); blobs.push([Math.cos(a) * r, h, Math.sin(a) * r, 0.17 + 0.09 * R()]); }
  for (const [x, y, z, r] of blobs) for (let i = 0; i < 30; i++) {
    const u = R() * 2 - 1, a = R() * 6.28, q = Math.sqrt(1 - u * u), n = new THREE.Vector3(q * Math.cos(a), u * 0.8 + 0.1, q * Math.sin(a)); const p = new THREE.Vector3(x, y, z).addScaledVector(n, r * (0.55 + 0.4 * R()));
    const d = n.clone().add(new THREE.Vector3(R() - 0.5, R() * 0.5 - 0.1, R() - 0.5)).normalize(); const s = new THREE.Vector3().crossVectors(d, new THREE.Vector3(R() - 0.5, R(), R() - 0.5)).normalize(); const L = 0.13 + 0.06 * R();
    card(o, p.addScaledVector(d, -L * 0.4), d, s, L, L * 0.95, 0.15, Math.min(1, 0.45 + 0.5 * (p.y - 0.25) + 0.3 * Math.max(0, n.y)), 1);
  }
  return o;
}
function geo(o, cy, cr) {
  const g = new THREE.BufferGeometry(); const n = o.nor.slice();
  for (let i = 0; i < o.kind.length; i++) if (!o.kind[i]) { // round the foliage normals so crowns shade as volumes
    const x = o.pos[i * 3], y = o.pos[i * 3 + 1] - cy, z = o.pos[i * 3 + 2], v = new THREE.Vector3(x, y * cr, z).normalize().multiplyScalar(1.5).add(new THREE.Vector3(n[i * 3], n[i * 3 + 1], n[i * 3 + 2])).normalize(); n[i * 3] = v.x; n[i * 3 + 1] = v.y; n[i * 3 + 2] = v.z; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2));
  g.setAttribute('aAk', new THREE.Float32BufferAttribute(o.ao.flatMap((a, i) => [a, o.kind[i]]), 2)); g.setIndex(o.ix); return g;
}

const LIGHT = /* glsl */`
vec3 leafLight(vec3 al,vec3 n,vec3 V,float ao,float vis,float sv){ float nl=dot(n,uSun); float w=sat(nl*.72+.28); float tr=pow(sat(dot(-V,uSun)),3.)*.55+.12; vec3 c=al*uSunC/PI*vis*(w*w*mix(.45,1.,ao)+tr*ao*vec3(1.1,1.15,.5)*sat(.5-nl*.5)); c+=al*ambient(n)*sv*mix(.42,1.05,ao); c+=al*uSunC/PI*max(uSun.y,.15)*vis*mix(.10,.2,ao)*sat(1.1-n.y*.5); c+=uSunC*pow(max(dot(n,normalize(V+uSun)),0.),18.)*.012*vis*ao; return c; }
uniform float uAut; float gust(vec2 p){ vec2 q=p/190.-uWind*uTime*.021; return textureLod(uN2,q,1.).r*.7+textureLod(uN2,q*3.1,1.).g*.3; }
vec3 tint(vec3 a,float r,float sp){ vec3 g=sp<.5?mix(vec3(.42,.53,.55),vec3(.74,.76,.66),r):sp<1.5?mix(vec3(.82,.88,.60),vec3(1.12,1.0,.62),r):mix(vec3(.62,.76,.55),vec3(1.05,1.0,.62),r); a=mix(vec3(dot(a,vec3(.3,.6,.1))),a,.80); if(uAut>.5&&sp>.5&&r>.12){ float l=dot(a,vec3(.3,.6,.1)); vec3 c=r<.38?vec3(1.5,.26,.06):r<.68?vec3(1.75,.62,.09):r<.88?vec3(1.7,1.05,.14):vec3(.95,.90,.30); return mix(a*g,l*c*1.55,.88); } return a*g; }`;

export class Forest {
  constructor(renderer, tex, q) {
    this.r = renderer; this.q = q; this.tex = tex;
    this.species = [geo(conifer(5, 24, 0.215, 0.82, 0.03), 0.3, 0.35), geo(conifer(9, 20, 0.175, 0.7, 0.16), 0.35, 0.35), geo(broad(3), 0.45, 1)];
    this.half = [0.27, 0.23, 0.42]; // half width of each card, tree height is 1
    this.bakeCards();
  }
  bakeCards() {
    const F = this.q.card, W = F * AZ, H = F * EL, n = this.species.length; const o = { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: true };
    this.ca = new THREE.WebGLArrayRenderTarget(W, H, n, { ...o }); this.cn = new THREE.WebGLArrayRenderTarget(W, H, n, { ...o }); this.ca.texture.anisotropy = 4; this.r.initRenderTarget(this.ca); this.r.initRenderTarget(this.cn);
    const mk = (what) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uL: { value: null }, uB: { value: this.tex.bark }, uW: { value: what }, uV: { value: new THREE.Matrix4() } },
      vertexShader: 'attribute vec2 aAk; varying vec2 vU,vA; varying vec3 vN; void main(){ vU=uv; vA=aAk; vN=mat3(viewMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `precision highp float; varying vec2 vU,vA; varying vec3 vN; uniform sampler2D uL,uB; uniform float uW; void main(){ vec4 t=vec4(1); if(vA.y<.5){ t=texture(uL,vU); if(t.a<.42)discard; } else t=vec4(texture(uB,vU).rgb,1.); vec3 n=normalize(vN); if(!gl_FrontFacing&&vA.y>.5)n=-n; gl_FragColor=uW<.5?vec4(pow(t.rgb,vec3(1./2.2)),1.):vec4(n.xy*.5+.5,vA.x,1.); }` });
    const m0 = mk(0), m1 = mk(1), sc = new THREE.Scene(), me = new THREE.Mesh(this.species[0], m0); me.frustumCulled = false; sc.add(me);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 10); const r = this.r; const cc = new THREE.Color(); r.getClearColor(cc); const ca = r.getClearAlpha();
    for (let s = 0; s < n; s++) {
      me.geometry = this.species[s]; const h = this.half[s];
      for (const [rt, mm] of [[this.ca, m0], [this.cn, m1]]) {
        me.material = mm; mm.uniforms.uL.value = s < 2 ? this.tex.pine : this.tex.leaf; r.setClearColor(rt === this.ca ? (s < 2 ? 0x3c4a28 : 0x4a5a2c) : 0x8080a0, 0); rt.scissorTest = false; rt.viewport.set(0, 0, W, H); r.setRenderTarget(rt, s); r.clear(); rt.scissorTest = true; rt.texture.generateMipmaps = false;
        for (let e = 0; e < EL; e++) for (let a = 0; a < AZ; a++) {
          const az = a / AZ * 6.2832, el = ELS[e]; const d = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)); cam.position.copy(d).multiplyScalar(3).add(new THREE.Vector3(0, 0.5, 0)); cam.up.set(0, 1, 0); cam.lookAt(0, 0.5, 0);
          cam.left = -0.54; cam.right = 0.54; cam.top = 0.54; cam.bottom = -0.54; cam.updateProjectionMatrix();
          rt.viewport.set(a * F, e * F, F, F); rt.scissor.set(a * F, e * F, F, F); if (s === n - 1 && e === EL - 1 && a === AZ - 1) rt.texture.generateMipmaps = true; r.autoClear = false; r.setRenderTarget(rt, s); r.render(sc, cam); r.autoClear = true;
        }
      }
    }
    r.setClearColor(cc, ca); r.setRenderTarget(null); m0.dispose(); m1.dispose();
  }
  // Scatter trees over the map. T is the terrain, mask the baked forest density.
  async plant(T, place, mask, tick) {
    this.autumn = place.cForest[0] > place.cForest[1] * 1.3; const E = T.E0, C = 96, M = this.M = Math.floor(E / C), R = rng(place.seed * 1e6), gap = this.q.gap; this.C = C; this.E = E; const per = Math.floor(C / gap), cap = 520000; const d = new Float32Array(cap * 4); this.start = new Uint32Array(M * M + 1); let n = 0; const mt = mask.data, W = mask.width; const [w0, w1] = place.trees; const tmp = [];
    const [h0, h1] = place.treeH; this.tall = h1 * 0.5 + 2; this.top = new Float32Array(M * M); this.bot = new Float32Array(M * M); const off = -M * C / 2; this.off = off;
    for (let j = 0; j < M; j++) {
      for (let i = 0; i < M; i++) {
        this.start[j * M + i] = n; tmp.length = 0; let lo = 1e9, hi = -1e9;
        for (let b = 0; b < per; b++) for (let a = 0; a < per; a++) {
          const x = off + i * C + (a + 0.1 + 0.8 * R()) * gap, z = off + j * C + (b + 0.1 + 0.8 * R()) * gap; const px = Math.min(W - 1, Math.max(0, ((x / E + 0.5) * W) | 0)), pz = Math.min(W - 1, Math.max(0, ((z / E + 0.5) * W) | 0)); const f = mt[(pz * W + px) * 4] / 255; const r = R();
          if (f < 0.12 || r > f * 1.05) continue; tmp.push([x, z, f, R(), R()]);
        }
        for (let k = tmp.length - 1; k > 0; k--) { const q = (R() * (k + 1)) | 0; const t = tmp[k]; tmp[k] = tmp[q]; tmp[q] = t; }
        for (const [x, z, f, r, r2] of tmp) {
          if (n >= cap) break; const y = T.ground(x, z); if (y < T.water + 1) continue; const edge = 0.55 + 0.45 * Math.min(1, f * 1.3); const high = 1 - 0.5 * Math.min(1, Math.max(0, (y - place.levels[0] + 260) / 380)); const sp = r2 < w0 ? 0 : r2 < w0 + w1 ? 1 : 2; const h = (h0 + (h1 - h0) * r) * 0.88 * edge * high * (sp === 2 ? 0.72 : 1);
          d[n * 4] = x; d[n * 4 + 1] = y - 0.25; d[n * 4 + 2] = z; d[n * 4 + 3] = sp + Math.floor(h * 8) * 4 + 0.98 * R(); n++; if (y < lo) lo = y; if (y + h > hi) hi = y + h; }
        this.bot[j * M + i] = lo; this.top[j * M + i] = hi;
      }
      if (tick && j % 6 === 5) await tick(j / M);
    }
    this.start[M * M] = n; this.data = d.slice(0, n * 4); this.count = n; this.build();
  }
  build() {
    const quad = new THREE.PlaneGeometry(1, 1); const cap = this.q.trees; const mk = (n) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', quad.attributes.position); g.setIndex(quad.index); const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aT', a); g.instanceCount = 0; return g; };
    this.far = mk(cap); this.sha = mk(60000);
    const dec = `float hgt=floor(aT.w/4.)/8.; float sp=floor(mod(aT.w,4.)); float rn=fract(aT.w)/.98;`;
    const u = { uCA: { value: this.ca.texture }, uCN: { value: this.cn.texture }, uNear: { value: this.q.near }, uFar: { value: this.q.far }, uBark: { value: this.tex.bark }, uAut: { value: this.autumn ? 1 : 0 } }; this.u = u;
    this.fm = mat(`attribute vec4 aT; uniform float uNear,uFar; varying vec3 vU; varying vec4 vF; varying vec3 vR,vC,vO,vW; varying vec4 vS; 
      void main(){ ${dec} vec3 c=aT.xyz+vec3(0,hgt*.5,0); vec3 v=uEye-c; float d=length(v); v/=d; float kill=step(d,uNear)+step(uFar,d); float grow=1.+.35*smoothstep(uFar*.35,uFar,d); hgt*=grow; c.y=aT.y+hgt*.5;
      vec3 r=normalize(vec3(v.z,0.,-v.x)); vec3 u=cross(v,r); vec3 p=c+(r*position.x+u*position.y)*hgt*1.08; if(d<900.){ float up=position.y+.5; vec2 q=aT.xz/190.-uWind*uTime*.021; float gu=textureLod(uN2,q,1.).r*.7+textureLod(uN2,q*3.1,1.).g*.3; p.xz+=uWind*(smoothstep(.35,.7,gu)*.016+.004*sin(uTime*2.1+rn*40.))*up*up*hgt*(1.-smoothstep(500.,900.,d)); } float az=atan(v.z,v.x)/6.2831853+rn; float fa=floor(fract(az)*8.+.5); fa=mod(fa,8.); float el=asin(clamp(v.y,0.,1.))/1.396*3.; el=min(el,2.999); float e0=floor(el);
      vU=vec3(position.xy+.5,sp); vF=vec4(fa,e0,smoothstep(.2,.8,el-e0),rn); vR=r; vC=u; vO=v; vW=p; vec4 a=infoL(aT.xz); vS=vec4(smoothstep(hgt*.7,-hgt*.3,a.z)*cloudShade(aT.xz,aT.y),a.w,d,hgt);
      gl_Position=projectionMatrix*viewMatrix*vec4(p+v*min(hgt*.22,d*.3),1.); if(kill>.5)gl_Position=vec4(0,0,-9,1); }`,
      LIGHT + `uniform sampler2DArray uCA,uCN; varying vec3 vU; varying vec4 vF; varying vec3 vR,vC,vO,vW; varying vec4 vS; void main(){ vec2 q=clamp(vU.xy,.004,.996); vec2 a=(q+vec2(vF.x,vF.y))/vec2(8.,4.), b=(q+vec2(vF.x,min(vF.y+1.,3.)))/vec2(8.,4.); vec4 c=mix(texture(uCA,vec3(a,vU.z)),texture(uCA,vec3(b,vU.z)),vF.z); float al=c.a; vec2 ts=vec2(textureSize(uCA,0).xy); vec2 dx=dFdx(a*ts),dy=dFdy(a*ts); float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); al*=1.+lod*.28; float w=max(fwidth(al),.0001); al=sat((al-.42)/max(w,.12)+.5); if(al<.04)discard;
      vec3 nn=mix(texture(uCN,vec3(a,vU.z)),texture(uCN,vec3(b,vU.z)),vF.z).rgb; vec2 nx=nn.xy*2.-1.; vec3 n=normalize(vR*nx.x+vC*nx.y+vO*sqrt(max(.05,1.-dot(nx,nx)))); vec3 alb=pow(c.rgb/max(c.a,.3),vec3(2.2)); alb=tint(alb,vF.w,vU.z)*.44; float hh=vU.y; float ao=nn.z*mix(.35,1.05,smoothstep(.05,.75,hh)); float vis=vS.x; if(vis>.01){ vis*=pilotShade(vW); }
      vec3 o=leafLight(alb,n,normalize(uEye-vW),ao,vis,vS.y); gl_FragColor=vec4(applyAir(o,vW),al); }`, u, { alphaToCoverage: true });
    this.farMesh = new THREE.Mesh(this.far, this.fm); this.farMesh.frustumCulled = false; this.farMesh.renderOrder = 6;
    this.nearMesh = []; this.group = new THREE.Group(); this.group.add(this.farMesh);
    this.nm = [0, 1, 2].map(s => mat(`attribute vec4 aT; attribute vec2 aAk; varying vec2 vU,vA; varying vec3 vN,vW; varying vec4 vS; void main(){ ${dec} float an=rn*6.2831853; float c=cos(an),s=sin(an); mat3 R=mat3(c,0,s,0,1,0,-s,0,c); vec3 q=position; vec2 gq=aT.xz/190.-uWind*uTime*.021; float gu=smoothstep(.35,.7,textureLod(uN2,gq,1.).r*.7+textureLod(uN2,gq*3.1,1.).g*.3); float sw=sin(uTime*1.7+aT.x*.3+q.y*2.)*.008*q.y*q.y; vec3 p=R*q*hgt; p.xz+=sw*hgt+uWind*(gu*.016+.004*sin(uTime*2.1+rn*40.))*q.y*q.y*hgt; if(aAk.y<.5)p+=(.4+gu)*hgt*.0035*vec3(sin(uTime*7.+p.x*9.+rn*50.),sin(uTime*8.3+p.z*8.),cos(uTime*6.1+p.y*7.)); p+=aT.xyz; vN=R*normal; vU=uv; vA=aAk; vW=p; vec4 a=infoL(aT.xz); vS=vec4(smoothstep(hgt*.7,-hgt*.3,a.z)*cloudShade(aT.xz,aT.y),a.w,rn,q.y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      LIGHT + `uniform sampler2D uLf,uBark; varying vec2 vU,vA; varying vec3 vN,vW; varying vec4 vS; void main(){ vec3 V=normalize(uEye-vW); vec3 n=normalize(vN); vec3 alb; float al=1.; if(vA.y<.5){ vec4 t=texture(uLf,vU); al=sat((t.a-.4)/max(fwidth(t.a),.08)+.5); if(al<.04)discard; alb=tint(t.rgb,vS.z,${s}.)*.44; } else { alb=texture(uBark,vU).rgb*.6; if(!gl_FrontFacing)n=-n; } float vis=vS.x; float ao=vA.x*mix(.4,1.05,smoothstep(.0,.7,vS.w)); if(vis>.01)vis*=mix(1.,treeShade(vW,n),.75)*pilotShade(vW); vec3 c=leafLight(alb,n,V,ao,vis,vS.y); gl_FragColor=vec4(applyAir(c,vW),al); }`,
      { ...u, uLf: { value: s < 2 ? this.tex.pine : this.tex.leaf } }, { side: THREE.DoubleSide, alphaToCoverage: true }));
    this.nm.forEach((m, s) => { const g = new THREE.InstancedBufferGeometry(), b = this.species[s]; for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); g.setIndex(b.index); const a = new THREE.InstancedBufferAttribute(new Float32Array(600 * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aT', a); g.instanceCount = 0; const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 5; this.nearMesh.push(me); this.group.add(me); });
    // the same cards, turned to face the sun, throw the shadows
    this.sm = mat(`attribute vec4 aT; varying vec3 vU; void main(){ ${dec} vec3 c=aT.xyz+vec3(0,hgt*.5,0); vec3 v=uSun; vec3 r=normalize(vec3(v.z,0.,-v.x)); vec3 u=cross(v,r); vec3 p=c+(r*position.x+u*position.y)*hgt*1.08; float fa=mod(floor(fract(atan(v.z,v.x)/6.2831853+rn)*8.+.5),8.); float el=floor(clamp(asin(v.y)/1.396*3.+.5,0.,3.)); vU=vec3((vec2(position.xy+.5)+vec2(fa,el))/vec2(8.,4.),sp); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, `uniform sampler2DArray uCA; varying vec3 vU; void main(){ if(texture(uCA,vU).a<.4)discard; gl_FragColor=vec4(1); }`, u, { side: THREE.DoubleSide });
    this.shaMesh = new THREE.Mesh(this.sha, this.sm); this.shaMesh.frustumCulled = false; this.box = new THREE.Box3(); this.list = [];
  }
  update(fr, ex, ey, ez, sky) {
    const { M, C, off, data, start } = this, far = this.q.far, arr = this.far.attributes.aT.array, cap = arr.length / 4; let n = 0; const L = this.list; L.length = 0;
    const i0 = Math.max(0, Math.floor((ex - far - off) / C)), i1 = Math.min(M - 1, Math.floor((ex + far - off) / C)), j0 = Math.max(0, Math.floor((ez - far - off) / C)), j1 = Math.min(M - 1, Math.floor((ez + far - off) / C));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * M + i, a = start[k], c = start[k + 1] - a; if (!c) continue; const x = off + i * C, z = off + j * C; const dx = Math.max(x - ex, 0, ex - x - C), dz = Math.max(z - ez, 0, ez - z - C), dy = Math.max(this.bot[k] - ey, 0, ey - this.top[k]); const d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > far) continue; this.box.min.set(x - 6, this.bot[k], z - 6); this.box.max.set(x + C + 6, this.top[k], z + C + 6); if (!fr.intersectsBox(this.box) || sky && sky.hides(x - 6, z - 6, x + C + 6, z + C + 6, this.top[k] + this.tall)) continue; L.push([d, a, c]); }
    L.sort((a, b) => a[0] - b[0]);
    for (const [d, a, c] of L) { const f = d < far * 0.28 ? 1 : 1 - 0.62 * (d - far * 0.28) / (far * 0.72); const m = Math.min(cap - n, Math.ceil(c * f)); if (m <= 0) break; arr.set(data.subarray(a * 4, (a + m) * 4), n * 4); n += m; }
    const at = this.far.attributes.aT; at.clearUpdateRanges(); at.addUpdateRange(0, n * 4); at.needsUpdate = true; this.far.instanceCount = n;
    // full models close to the camera
    const near = this.q.near, cn = [0, 0, 0]; const a0 = Math.floor((ex - near - off) / C), a1 = Math.floor((ex + near - off) / C), b0 = Math.floor((ez - near - off) / C), b1 = Math.floor((ez + near - off) / C);
    for (let j = Math.max(0, b0); j <= Math.min(M - 1, b1); j++) for (let i = Math.max(0, a0); i <= Math.min(M - 1, a1); i++) { const k = j * M + i; for (let q = start[k]; q < start[k + 1]; q++) { const o = q * 4, w = data[o + 3], h = Math.floor(w / 4) / 8, dx = data[o] - ex, dy = data[o + 1] + h / 2 - ey, dz = data[o + 2] - ez; if (dx * dx + dy * dy + dz * dz > near * near) continue; const s = Math.floor(w % 4); if (cn[s] >= 600) continue; this.nearMesh[s].geometry.attributes.aT.array.set(data.subarray(o, o + 4), cn[s]++ * 4); } }
    this.nearMesh.forEach((m, s) => { m.geometry.instanceCount = cn[s]; m.visible = cn[s] > 0; m.geometry.attributes.aT.needsUpdate = true; }); this.n = n; this.nn = cn[0] + cn[1] + cn[2];
  }
  // the trees whose shadows can fall inside this shadow picture, and no others. m is the matrix of the eye in the sun, R half the picture's width
  shadowSet(x, y, z, rad, R, m) {
    const { M, C, off, data, start } = this, arr = this.sha.attributes.aT.array, cap = arr.length / 4, pad = this.tall * 2 + 3; let n = 0;
    for (let j = Math.max(0, Math.floor((z - rad - off) / C)); j <= Math.min(M - 1, Math.floor((z + rad - off) / C)); j++) for (let i = Math.max(0, Math.floor((x - rad - off) / C)); i <= Math.min(M - 1, Math.floor((x + rad - off) / C)); i++) {
      const k = j * M + i, a = start[k], c = Math.min(start[k + 1] - a, cap - n); if (c <= 0) continue; const h = (this.top[k] - this.bot[k]) / 2, dx = off + (i + 0.5) * C - x, dy = this.bot[k] + h - y, dz = off + (j + 0.5) * C - z;
      if (Math.abs(m[0] * dx + m[1] * dy + m[2] * dz) > R + pad + Math.abs(m[0]) * C / 2 + Math.abs(m[1]) * h + Math.abs(m[2]) * C / 2 || Math.abs(m[4] * dx + m[5] * dy + m[6] * dz) > R + pad + Math.abs(m[4]) * C / 2 + Math.abs(m[5]) * h + Math.abs(m[6]) * C / 2) continue;
      arr.set(data.subarray(a * 4, (a + c) * 4), n * 4); n += c;
    }
    const at = this.sha.attributes.aT; this.sha.instanceCount = n; at.clearUpdateRanges(); if (n) { at.addUpdateRange(0, n * 4); at.needsUpdate = true; }
  }
  // the nearest trunk to a point, if its branches reach there
  at(p) {
    const { M, C, off, data, start } = this, i = Math.floor((p.x - off) / C), j = Math.floor((p.z - off) / C); if (i < 0 || j < 0 || i >= M || j >= M || p.y > this.top[j * M + i] + 1) return null; let best = 9, r = null;
    for (let k = start[j * M + i]; k < start[j * M + i + 1]; k++) { const o = k * 4, w = data[o + 3], h = Math.floor(w / 4) / 8, s = Math.floor(w % 4), dy = p.y - data[o + 1]; if (dy < -1 || dy > h) continue; const d = Math.hypot(p.x - data[o], p.z - data[o + 2]), reach = (s < 2 ? .15 * h * (1 - dy / h) : .24 * h) + .5; if (d < reach && d < best) { best = d; r = { x: data[o], y: data[o + 1], z: data[o + 2], h, s }; } } return r;
  }
  // does a small sphere touch a tree? returns the tree height or 0
  hit(p, rad) {
    const { M, C, off, data, start } = this, i = Math.floor((p.x - off) / C), j = Math.floor((p.z - off) / C); if (i < 0 || j < 0 || i >= M || j >= M) return 0; if (p.y > this.top[j * M + i] + 1) return 0;
    for (let k = start[j * M + i]; k < start[j * M + i + 1]; k++) { const o = k * 4, w = data[o + 3], h = Math.floor(w / 4) / 8, s = Math.floor(w % 4), dy = p.y - data[o + 1]; if (dy < 0 || dy > h) continue; const t = dy / h; const r = s < 2 ? (s ? 0.13 : 0.16) * h * (1 - t) + 0.12 : t < 0.25 ? 0.25 : 0.26 * h * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.6) / 0.42, 2))); const dx = p.x - data[o], dz = p.z - data[o + 2]; if (dx * dx + dz * dz < (r * 0.8 + rad) ** 2) return h; } return 0;
  }
  dispose() { this.far.dispose(); this.sha.dispose(); this.fm.dispose(); this.sm.dispose(); this.nm.forEach(m => m.dispose()); this.nearMesh.forEach(m => m.geometry.dispose()); }
}
