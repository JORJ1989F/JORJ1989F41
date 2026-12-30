// Atmosphere, sun colour and ray-marched clouds, painted once per flight into a sky map.
import * as THREE from '../lib/three.module.min.js';
import { G, pass, pmat } from './gl.js';

const ATM = /* glsl */`
#define PI 3.14159265
const float Re=6371e3, Ra=6471e3; const vec3 bR=vec3(5.8,13.5,33.1)*1e-6, bO=vec3(.65,1.88,.085)*1e-6;
vec2 sph(vec3 o,vec3 d,float r){ float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c; if(h<0.)return vec2(1e9,-1e9); h=sqrt(h); return vec2(-b-h,-b+h); }
vec3 dens(float h){ return vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25000.)/15000.)); }
vec3 ext(vec3 od,float bM){ return exp(-(bR*od.x+bM*1.11*od.y+bO*od.z)); }
vec3 odTo(vec3 p,vec3 s,int n){ float t=sph(p,s,Ra).y,ds=t/float(n); vec3 a=vec3(0); for(int i=0;i<n;i++){ vec3 q=p+s*(float(i)+.5)*ds; a+=dens(max(length(q)-Re,0.))*ds; } return a; }
vec3 atmo(vec3 d,vec3 s,float alt,float bM,out vec3 Tr){ vec3 o=vec3(0,Re+alt,0); d.y=max(d.y,-.004); d=normalize(d); vec2 g=sph(o,d,Re-50.); float t1=sph(o,d,Ra).y; if(g.x>0.&&g.x<1e8)t1=min(t1,g.x);
  float mu=dot(d,s),pR=3./(16.*PI)*(1.+mu*mu),gg=.78,pM=(1.-gg*gg)/(4.*PI*pow(1.+gg*gg-2.*gg*mu,1.5)); vec3 od=vec3(0),L=vec3(0); float tp=0.;
  for(int i=0;i<40;i++){ float f=(float(i)+1.)/40.; float t=t1*f*f; float ds=t-tp; vec3 p=o+d*(t-ds*.5); tp=t; vec3 q=dens(max(length(p)-Re,0.))*ds; od+=q;
    vec3 T=ext(od,bM); vec3 Ts=ext(odTo(p,s,8),bM); float up=.5+.5*dot(normalize(p),s);
    L+=T*(Ts*(bR*q.x*pR+bM*q.y*pM)+ (bR*q.x+bM*q.y)*.055*vec3(.75,.88,1.)*exp(-(bR*od.x)*.4)*smoothstep(-.12,.35,s.y)); }
  Tr=ext(od,bM); return L; }
`;
const FS = ATM + /* glsl */`
varying vec2 vUv; uniform vec3 uS; uniform float uAlt,uBM,uCov,uBase,uThick,uSeed,uCirrus; uniform sampler3D uN3; uniform sampler2D uN2;
float cov(vec2 p){ float a=textureLod(uN2,p/19000.+uSeed,0.).r*.62+textureLod(uN2,p/6400.-uSeed*1.7,0.).r*.38; return smoothstep(1.-uCov,1.-uCov+.42,a); }
float cd(vec3 p,float hi){ float h=(p.y-uBase)/uThick; if(h<0.||h>1.)return 0.; float c=cov(p.xz); if(c<=.01)return 0.;
  float top=mix(.25,1.,c); float g=smoothstep(0.,.07,h)*smoothstep(top,top*.45,h);
  float n=textureLod(uN3,p/3900.+uSeed,0.).r; float d=clamp((n*g-(1.-c*.88))/(c*.88+.001)*1.35+(n-.5)*.22*g,0.,1.); if(d<=0.)return 0.;
  if(hi>.5){ float e=textureLod(uN3,p/860.+uSeed*2.,0.).g*.55+textureLod(uN3,p/310.,0.).g*.30+textureLod(uN3,p/120.,0.).g*.15; float er=mix(.62,.38,h); d=clamp((d-(1.-e)*er)/(1.-er),0.,1.);} return d*g; }
void main(){ float az=(vUv.x-.5)*2.*PI, el=vUv.y*vUv.y*(PI*.5+.12)-.12; vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el)); vec3 Tr; const float E=20.;
  vec3 L=atmo(d,uS,uAlt,uBM,Tr)*E;
  vec3 sunC=ext(odTo(vec3(0,Re+uAlt+2000.,0),uS,24),uBM)*E;
  if(d.y>.004){
    // high thin cloud
    float tc=7000./(d.y+.03); vec2 cp=d.xz*tc; float ci=texture(uN2,cp*vec2(1./42000.,1./15000.)+uSeed).r*.6+texture(uN2,(cp+vec2(cp.y*.3,0.))*vec2(1./15000.,1./5200.)).g*.4; ci=smoothstep(.52,.95,ci)*uCirrus*smoothstep(.01,.12,d.y);
    float mu=dot(d,uS); vec3 cc=sunC*(.055+.10*pow(max(mu,0.),18.))+L*.6; L=mix(L,cc,ci*.6);
    // cumulus
    vec3 o=vec3(0,Re,0); vec2 a=sph(o,d,Re+uBase),b=sph(o,d,Re+uBase+uThick); float t0=a.y,t1=min(b.y,t0+9000.); if(t0<70000.){
      const int N=110; float ds=(t1-t0)/float(N); float j=.5+.5*(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5); float T=1.; vec3 S=vec3(0); float dist=0.,wsum=0.;
      vec3 amb=atmo(normalize(vec3(uS.x*.2,1.,uS.z*.2)),uS,uAlt,uBM,Tr)*E;
      float pf=mix((1.-.36)/(4.*PI*pow(1.36-1.2*mu,1.5)),(1.-.04)/(4.*PI*pow(1.04+.4*mu,1.5)),.42);
      for(int i=0;i<N;i++){ float t=t0+(float(i)+j)*ds; vec3 q=o+d*t; vec3 p=vec3(q.x,length(q)-Re,q.z); float r=cd(p,1.); if(r>.002){ float od=0.; float st=60.; vec3 lp=p; for(int k=0;k<6;k++){ lp+=uS*st; od+=cd(lp,k<2?1.:0.)*st; st*=1.7; }
          float sig=.030*r; float hh=(p.y-uBase)/uThick; float be=max(exp(-od*.034),.62*exp(-od*.0085)); float pw=1.-exp(-r*8.-.35);
          vec3 li=sunC*be*pf*3.3*pw+amb*(.45+.75*hh)*.95; float a2=exp(-sig*ds); S+=T*(1.-a2)*li; wsum+=T*(1.-a2); dist+=T*(1.-a2)*t; T*=a2; if(T<.01)break; } }
      if(wsum>.001){ dist/=wsum; float f=exp(-dist/42000.); float al=(1.-T); vec3 col=S/max(al,1e-3); col=mix(L*1.05,col,f); L=mix(L,col,al*smoothstep(.0,.035,d.y)); } } }
  gl_FragColor=vec4(max(L,0.),1.); }`;
const SUNFS = ATM + `varying vec2 vUv; uniform vec3 uS; uniform float uAlt,uBM; void main(){ gl_FragColor=vec4(ext(odTo(vec3(0,Re+uAlt,0),uS,32),uBM)*20.,1.); }`;

export class Sky {
  constructor(r, n3) {
    this.r = r;
    this.rt = new THREE.WebGLRenderTarget(2048, 1024, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, wrapS: THREE.RepeatWrapping, depthBuffer: false });
    this.m = pmat(FS, { uS: G.uSun, uAlt: { value: 0 }, uBM: { value: 4e-6 }, uCov: { value: 0.4 }, uBase: { value: 1600 }, uThick: { value: 1300 }, uSeed: { value: 0.3 }, uCirrus: { value: 1 }, uN3: { value: n3 }, uN2: G.uN2 });
    this.sm = pmat(SUNFS, { uS: G.uSun, uAlt: this.m.uniforms.uAlt, uBM: this.m.uniforms.uBM });
    this.srt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false });
    r.initRenderTarget(this.rt); G.uSky.value = this.rt.texture;
  }
  async bake(p, tick) {
    const u = this.m.uniforms; u.uAlt.value = p.alt; u.uBM.value = p.turb; u.uCov.value = p.cov; u.uBase.value = p.base; u.uThick.value = p.thick; u.uSeed.value = p.seed; u.uCirrus.value = p.cirrus;
    const N = 16, W = 2048 / N; this.rt.texture.generateMipmaps = false;
    for (let i = 0; i < N; i++) {
      if (i === N - 1) this.rt.texture.generateMipmaps = true;
      this.rt.scissorTest = true; this.rt.scissor.set(i * W, 0, W, 1024); pass(this.r, this.m, this.rt); if (tick) await tick(i / N);
    }
    pass(this.r, this.sm, this.srt); const b = new Float32Array(4); this.r.readRenderTargetPixels(this.srt, 0, 0, 1, 1, b);
    G.uSunC.value.set(b[0], b[1], b[2]); this.r.setRenderTarget(null);
  }
}

export function skyDome() {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const m = new THREE.ShaderMaterial({
    uniforms: { ...G, uIP: { value: new THREE.Matrix4() } }, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    vertexShader: 'varying vec3 vD; uniform mat4 uIP; void main(){ vec4 p=uIP*vec4(position.xy,1.,1.); vD=p.xyz/p.w; gl_Position=vec4(position.xy,.9999999,1.); }',
    fragmentShader: `precision highp float; varying vec3 vD; uniform sampler2D uSky; uniform vec3 uSun,uSunC; void main(){ vec3 d=normalize(vD); vec2 uv=vec2(atan(d.z,d.x)/6.2831853+.5,sqrt(clamp((asin(clamp(d.y,-1.,1.))+.12)/(1.5707963+.12),0.,1.)));
      vec2 tx=vec2(.8/2048.,.8/1024.); vec3 c=(textureLod(uSky,uv,0.).rgb*2.+textureLod(uSky,uv+tx,0.).rgb+textureLod(uSky,uv-tx,0.).rgb+textureLod(uSky,uv+vec2(tx.x,-tx.y),0.).rgb+textureLod(uSky,uv+vec2(-tx.x,tx.y),0.).rgb)/6.; float m=dot(d,uSun); float cl=clamp(1.-(dot(c,vec3(.33))-2.2)*.0,0.,1.); c+=uSunC*(smoothstep(.99994,.99998,m)*40.+pow(max(m,0.),1800.)*.35+pow(max(m,0.),220.)*.05)*cl; gl_FragColor=vec4(min(c,vec3(900.)),1.); }`,
  });
  const s = new THREE.Mesh(g, m); s.frustumCulled = false; s.renderOrder = 50;
  s.onBeforeRender = (r, sc, cam) => { const e = cam.matrixWorld.clone(); e.setPosition(0, 0, 0); m.uniforms.uIP.value.copy(e).multiply(cam.projectionMatrixInverse); };
  return s;
}
