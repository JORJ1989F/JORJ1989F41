// Lens and film: motion blur, glow, exposure, tone curve, wide-angle lens bend, sharpening.
import * as THREE from '../lib/three.module.min.js';
import { pass, pmat } from './gl.js';

const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
export class Post {
  constructor(r) {
    this.r = r; this.w = 0; this.h = 0; this.first = true;
    this.blur = pmat(`varying vec2 vUv; uniform sampler2D tC,tD; uniform mat4 uInv,uPrev; uniform float uK; uniform vec2 uR; uniform vec3 uCamD;
      void main(){ vec4 c=texture(tC,vUv); if(uK<=0.||c.a<.5){ gl_FragColor=c; return; } float z=texture(tD,vUv).r; vec4 p=uInv*vec4(vUv*2.-1.,z*2.-1.,1.); p/=p.w; vec4 q=uPrev*vec4(p.xyz+uCamD,1.); vec2 o=q.xy/q.w*.5+.5; vec2 v=(vUv-o)*uK; if(q.w<=0.)v=vec2(0); float l=length(v*uR); float mx=.045*uR.x; if(l>mx)v*=mx/l; if(l<1.){ gl_FragColor=c; return; }
      float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 s=c.rgb; float w=1.; for(int i=0;i<10;i++){ float t=(float(i)+j)/10.-.5; vec4 k=textureLod(tC,vUv+v*t,0.); float a=step(.5,k.a); s+=min(k.rgb,vec3(60.))*a; w+=a; } gl_FragColor=vec4(s/w,1.); }`,
      { tC: { value: null }, tD: { value: null }, uInv: { value: new THREE.Matrix4() }, uPrev: { value: new THREE.Matrix4() }, uK: { value: 0 }, uR: { value: new THREE.Vector2() }, uCamD: { value: new THREE.Vector3() } });
    this.down = pmat(`varying vec2 vUv; uniform sampler2D t; uniform vec2 s; uniform float f; void main(){ vec3 a=vec3(0); float w=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 c=max(textureLod(t,vUv+vec2(x,y)*s,0.).rgb,0.); c=min(c,vec3(120.)); float k=(2.-abs(float(x)))*(2.-abs(float(y))); if(f>.5)k/=1.+dot(c,vec3(.3)); a+=c*k; w+=k; } gl_FragColor=vec4(a/w,1.); }`, { t: { value: null }, s: { value: new THREE.Vector2() }, f: { value: 0 } });
    this.up = pmat(`varying vec2 vUv; uniform sampler2D t,b; uniform vec2 s; uniform float k; void main(){ vec3 a=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)a+=textureLod(t,vUv+vec2(x,y)*s,0.).rgb*(2.-abs(float(x)))*(2.-abs(float(y))); gl_FragColor=vec4(textureLod(b,vUv,0.).rgb+a/16.*k,1.); }`, { t: { value: null }, b: { value: null }, s: { value: new THREE.Vector2() }, k: { value: 1 } });
    this.adapt = pmat(`varying vec2 vUv; uniform sampler2D t,o; uniform float k; void main(){ float l=0.,w=0.; for(int y=0;y<6;y++)for(int x=0;x<10;x++){ vec2 u=(vec2(x,y)+.5)/vec2(10.,6.); vec3 c=textureLod(t,u,0.).rgb; float q=1.-.55*smoothstep(.55,1.,u.y); l+=log(max(dot(c,vec3(.2126,.7152,.0722)),1e-3))*q; w+=q; } l=exp(l/w); float p=texture(o,vec2(.5)).r; gl_FragColor=vec4(k>=1.||!(p>0.)?l:mix(p,l,k),0,0,1); }`, { t: { value: null }, o: { value: null }, k: { value: 1 } });
    this.fin = pmat(`varying vec2 vUv; uniform sampler2D tC,tB,tL; uniform vec2 uR,uSunS; uniform float uBend,uVig,uExp,uGlow,uFade,uSharp,uFlare,uWhite,uT,uAsp; 
      vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
      vec3 agx(vec3 v){ v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v; v=clamp((log2(max(v,1e-10))+12.47393)/(16.5),0.,1.); vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232; float l=dot(v,vec3(.2126,.7152,.0722)); v=pow(max(v,0.),vec3(1.22)); v=l*.0+mix(vec3(dot(v,vec3(.2126,.7152,.0722))),v,1.34); v=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v; return pow(clamp(v,0.,1.),vec3(2.2)); }
      vec3 S(vec2 u){ return textureLod(tC,u,0.).rgb; }
      void main(){ vec2 c=(vUv-.5)*vec2(uAsp,1.); float r2=dot(c,c); float lim=.25*(uAsp*uAsp+1.); vec2 u=vUv; if(uBend>0.){ float k=uBend; u=.5+(vUv-.5)*(1.+k*r2)/(1.+k*lim); }
        vec3 col=S(u); if(uSharp>0.){ vec2 px=1./uR; vec3 a=S(u+vec2(px.x,0)),b=S(u-vec2(px.x,0)),d=S(u+vec2(0,px.y)),e=S(u-vec2(0,px.y)); vec3 mn=min(col,min(min(a,b),min(d,e))),mx=max(col,max(max(a,b),max(d,e))); vec3 s=col+(col-(a+b+d+e)*.25)*uSharp; col=clamp(s,mn*.92,mx*1.06); }
        vec3 bl=texture(tB,u).rgb; col=mix(col,bl,uGlow);
        if(uFlare>0.){ vec2 q=(uSunS-.5)*vec2(uAsp,1.); vec2 f=c-q; float d=length(f); float an=atan(f.y,f.x); float st=pow(abs(cos(an*3.+.5)),90.)*exp(-d*3.4); col+=uFlare*vec3(1.,.93,.8)*(st*1.6+.10*exp(-d*2.6)); for(int i=1;i<4;i++){ vec2 g=c+q*(float(i)*.42-.2); float rr=.035+.028*float(i); col+=uFlare*mix(vec3(.25,.6,.3),vec3(.6,.3,.7),float(i)/3.)*.028*smoothstep(rr,rr*.86,length(g)); } }
        float L=texture(tL,vec2(.5)).r; float ex=uExp*.365/clamp(pow(max(L,.02),.66)*1.3,.2,2.6); col*=ex; col=mix(col,vec3(1.6),uWhite); vec3 t=aces(col*1.12); float g=dot(t,vec3(.2126,.7152,.0722)); t=mix(vec3(g),t,1.06); t*=mix(1.,smoothstep(1.55,.25,sqrt(r2/lim)*1.18),uVig); t=mix(t*12.92,1.055*pow(max(t,0.),vec3(1./2.4))-.055,step(.0031308,t)); t+=(fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(t*uFade,1.); }`,
      { tC: { value: null }, tB: { value: null }, tL: { value: null }, uR: { value: new THREE.Vector2() }, uSunS: { value: new THREE.Vector2() }, uBend: { value: 0 }, uVig: { value: 0.35 }, uExp: { value: 1 }, uGlow: { value: 0.045 }, uFade: { value: 1 }, uSharp: { value: 0.35 }, uFlare: { value: 0 }, uWhite: { value: 0 }, uT: { value: 0 }, uAsp: { value: 1.78 } });
    this.lum = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { ...HF, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })); this.li = 0;
    this.prevVP = new THREE.Matrix4(); this.prevPos = new THREE.Vector3(); this.vp = new THREE.Matrix4(); this.on = { blur: 1, glow: 1, flare: 1 };
  }
  size(w, h, samples) {
    w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); if (w === this.w && h === this.h && samples === this.samples) return; this.w = w; this.h = h; this.samples = samples; this.free();
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType) });
    this.tmp = new THREE.WebGLRenderTarget(w, h, HF); this.mips = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(8, a >> 1); b = Math.max(8, b >> 1); this.mips.push([new THREE.WebGLRenderTarget(a, b, HF), new THREE.WebGLRenderTarget(a, b, HF)]); } this.first = true;
  }
  free() { if (this.main) { this.main.depthTexture.dispose(); this.main.dispose(); this.tmp.dispose(); this.mips.forEach(m => m.forEach(x => x.dispose())); } }
  render(cam, dt, o, target = null) {
    const r = this.r, { blur, down, up, adapt, fin } = this; this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); let src = this.main.texture;
    if (this.on.blur && !this.first && !o.cut) {
      const u = blur.uniforms; u.tC.value = src; u.tD.value = this.main.depthTexture; const k = this._m || (this._m = new THREE.Matrix4()); u.uInv.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse); u.uPrev.value.copy(this.prevVP); u.uK.value = Math.min(1, 0.0019 / Math.max(dt, 0.004)); u.uR.value.set(this.w, this.h); pass(r, blur, this.tmp); src = this.tmp.texture;
    }
    this.prevVP.copy(this.vp);
    let s = src, w = this.w, h = this.h; for (let i = 0; i < 6; i++) { down.uniforms.t.value = s; down.uniforms.s.value.set(1 / w, 1 / h); down.uniforms.f.value = i === 0 ? 1 : 0; pass(r, down, this.mips[i][0]); s = this.mips[i][0].texture; w = this.mips[i][0].width; h = this.mips[i][0].height; }
    adapt.uniforms.t.value = this.mips[3][0].texture; adapt.uniforms.o.value = this.lum[this.li].texture; adapt.uniforms.k.value = this.first || o.cut ? 1 : 1 - Math.exp(-dt * 1.8); this.li ^= 1; pass(r, adapt, this.lum[this.li]);
    let t = this.mips[5][0].texture; for (let i = 4; i >= 0; i--) { const m = this.mips[i]; up.uniforms.t.value = t; up.uniforms.b.value = m[0].texture; up.uniforms.s.value.set(1 / this.mips[i + 1][0].width, 1 / this.mips[i + 1][0].height); up.uniforms.k.value = 1; pass(r, up, m[1]); t = m[1].texture; }
    const f = fin.uniforms; f.tC.value = src; f.tB.value = t; f.tL.value = this.lum[this.li].texture; f.uR.value.set(this.w, this.h); f.uAsp.value = this.w / this.h; f.uBend.value = o.bend || 0; f.uGlow.value = this.on.glow ? 0.011 : 0; f.uFlare.value = this.on.flare ? o.flare || 0 : 0; if (o.sun) f.uSunS.value.copy(o.sun); f.uFade.value = o.fade ?? 1; f.uWhite.value = o.white || 0; f.uExp.value = o.exp || 1; f.uT.value = (o.t || 0) % 97; f.uSharp.value = o.sharp ?? 0.35; f.uVig.value = o.vig ?? 0.4;
    pass(r, fin, target); this.first = false;
  }
}
