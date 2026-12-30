// Atmosphere, sun colour and ray-marched clouds, painted once per flight into a sky map.
import * as THREE from '../lib/three.module.min.js';
import { G, CHIP, mat, pass, pmat } from './gl.js';

const ATM = /* glsl */`
#define PI 3.14159265
const float Re=6371e3, Ra=6471e3; uniform vec3 uRy; const vec3 bO=vec3(.65,1.88,.085)*1e-6;
#define bR (uRy*1e-6)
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
varying vec2 vUv; uniform vec3 uS; uniform float uAlt,uBM,uCov,uBase,uThick,uSeed,uCirrus,uStorm; uniform vec3 uE; uniform sampler3D uN3; uniform sampler2D uN2;
float cov(vec2 p){ float a=textureLod(uN2,p/31000.+uSeed,1.).r*.52+textureLod(uN2,p/11500.-uSeed*1.7,2.5).r*.37+textureLod(uN2,p/4300.+uSeed*.7,4.).g*.11; float k=uCov*1.38; return smoothstep(1.-k,1.-k+.32,a); }
float cd(vec3 p,float hi){ float h=(p.y-uBase)/uThick; if(h<0.||h>1.)return 0.; float c=cov(p.xz); if(c<=.01)return 0.;
  // a flat base, a body that swells upward, and edges eaten into cauliflower
  float top=mix(.16,1.,c*c); float g=smoothstep(0.,.045,h)*smoothstep(top,top*.30,h);
  float n=textureLod(uN3,p*vec3(1.,1.1,1.)/4700.+uSeed,0.).r*.72+textureLod(uN3,p/1500.-uSeed,0.).r*.28; float d=clamp((n*g-(1.-c*.92))/(c*.92+.001)*1.6+(n-.5)*.24*g,0.,1.); if(d<=0.)return 0.;
  if(hi>.5){ float e=textureLod(uN3,p/980.+uSeed*2.,0.).g*.50+textureLod(uN3,p/330.,0.).g*.30+textureLod(uN3,p/115.,0.).g*.20; float er=mix(.34,.46,smoothstep(.05,.5,h))*(1.-.55*d); d=clamp((d-(1.-e)*er)/(1.-er),0.,1.);} return d*g; }
void main(){ float az=(vUv.x-.5)*2.*PI, el=vUv.y*vUv.y*(PI*.5+.12)-.12; vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el)); vec3 Tr; vec3 E=uE;
  vec3 L=atmo(d,uS,uAlt,uBM,Tr)*E;
  vec3 sunC=ext(odTo(vec3(0,Re+uAlt+2000.,0),uS,24),uBM)*E; float gap=uStorm*smoothstep(.35,.98,dot(normalize(d.xz+1e-4),normalize(uS.xz)));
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
          vec3 li=sunC*be*pf*3.3*pw+amb*(.60+.62*hh)*.95; float a2=exp(-sig*ds); S+=T*(1.-a2)*li; wsum+=T*(1.-a2); dist+=T*(1.-a2)*t; T*=a2; if(T<.01)break; } }
      if(wsum>.001){ dist/=wsum; float f=exp(-dist/42000.); float al=(1.-T); vec3 col=S/max(al,1e-3); col=mix(L*1.05,col,f); L=mix(L,col,al*smoothstep(.0,.035,d.y)); } } }
  if(uStorm>0.){ float g=mix(dot(L,vec3(.3,.55,.15)),dot(sunC,vec3(.3,.55,.15))*.032+.5,.93); vec2 cp=d.xz/(max(d.y,0.)+.16); float b=textureLod(uN2,cp*.21+uSeed,0.).r*.5+textureLod(uN2,cp*.63-uSeed,0.).g*.3+textureLod(uN2,cp*1.7,0.).b*.2; vec3 lid=mix(vec3(.50,.58,.70),vec3(.86,.93,1.02),smoothstep(.25,.75,b))*g*mix(.50,.30,smoothstep(0.,.6,d.y)); float open=gap*smoothstep(.20,.02,d.y+(b-.5)*.10); L=mix(L,mix(lid,L*1.15+sunC*.018,open),uStorm); }
  gl_FragColor=vec4(max(L,0.),1.); }`;
const SUNFS = ATM + `varying vec2 vUv; uniform vec3 uS,uE; uniform float uAlt,uBM; void main(){ gl_FragColor=vec4(ext(odTo(vec3(0,Re+uAlt,0),uS,32),uBM)*uE,1.); }`;

export class Sky {
  constructor(r, n3) {
    this.r = r;
    this.rt = new THREE.WebGLRenderTarget(2048, 1024, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, wrapS: THREE.RepeatWrapping, depthBuffer: false });
    this.m = pmat(FS, { uS: G.uSun, uAlt: { value: 0 }, uBM: { value: 4e-6 }, uCov: { value: 0.4 }, uBase: { value: 1600 }, uThick: { value: 1300 }, uSeed: { value: 0.3 }, uCirrus: { value: 1 }, uStorm: { value: 0 }, uE: { value: new THREE.Vector3(20, 20, 20) }, uRy: { value: new THREE.Vector3(5.8, 13.5, 33.1) }, uN3: { value: n3 }, uN2: G.uN2 });
    this.sm = pmat(SUNFS, { uS: G.uSun, uE: { value: new THREE.Vector3(20, 20, 20) }, uRy: this.m.uniforms.uRy, uAlt: this.m.uniforms.uAlt, uBM: this.m.uniforms.uBM });
    this.srt = new THREE.WebGLRenderTarget(1, 1, { type: CHIP.half ? THREE.HalfFloatType : THREE.FloatType, depthBuffer: false });
    r.initRenderTarget(this.rt); G.uSky.value = this.rt.texture;
  }
  async bake(p, tick) {
    const u = this.m.uniforms; u.uAlt.value = p.alt; u.uBM.value = p.turb; u.uCov.value = p.cov; u.uBase.value = p.base; u.uThick.value = p.thick; u.uSeed.value = p.seed; u.uCirrus.value = p.cirrus; u.uStorm.value = p.storm || 0; { const E = p.E || (p.night ? [1.6, 1.95, 2.5] : [20, 20, 20]), y = p.ry || [5.8, 13.5, 33.1]; u.uE.value.set(...E); this.sm.uniforms.uE.value.set(...(p.Es || E)); u.uRy.value.set(...y); G.uBR.value.set(y[0] * 1.14, y[1] * 0.98, y[2] * 0.816); }
    const N = 16, W = 2048 / N; this.rt.texture.generateMipmaps = false;
    for (let i = 0; i < N; i++) {
      if (i === N - 1) this.rt.texture.generateMipmaps = true;
      this.rt.scissorTest = true; this.rt.scissor.set(i * W, 0, W, 1024); pass(this.r, this.m, this.rt); if (tick) await tick(i / N);
    }
    pass(this.r, this.sm, this.srt); let b = CHIP.half ? new Uint16Array(4) : new Float32Array(4); this.r.readRenderTargetPixels(this.srt, 0, 0, 1, 1, b); if (CHIP.half) b = [...b].map(v => THREE.DataUtils.fromHalfFloat(v));
    const k = p.sun ?? 1; G.uSunC.value.set(b[0] * k, b[1] * k, b[2] * k); this.r.setRenderTarget(null);
  }
}

export function skyDome() {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const m = mat('varying vec3 vD; uniform mat4 uIP; void main(){ vec4 p=uIP*vec4(position.xy,1.,1.); vD=p.xyz/p.w; gl_Position=vec4(position.xy,.9999999,1.); }',
    `varying vec3 vD;
    float hs(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
    // stars, a faint band of milky way, and curtains of green light
    vec3 stars(vec3 d){ vec3 o=vec3(0); vec3 a=abs(d); vec3 q=a.y>a.x&&a.y>a.z?vec3(d.xz/a.y,1.+step(0.,d.y)):a.x>a.z?vec3(d.zy/a.x,3.+step(0.,d.x)):vec3(d.xy/a.z,5.+step(0.,d.z)); for(int l=0;l<2;l++){ float S=l==0?70.:150.; vec2 u=q.xy*S,i=floor(u),f=fract(u)-.5; float h=hs(vec3(i,q.z+float(l)*9.)); if(h>.86){ vec2 c=vec2(hs(vec3(i,q.z+20.)),hs(vec3(i,q.z+40.)))-.5; float e=length(f-c*.7); float b=pow((h-.86)/.14,5.)*(l==0?3.2:1.2)+.10; float tw=.75+.25*sin(uTime*(2.+h*7.)+h*90.); o+=mix(vec3(.75,.85,1.2),vec3(1.2,.95,.75),hs(vec3(i,q.z+60.)))*b*tw*smoothstep(l==0?.11:.15,.0,e); } }
      vec3 ax=normalize(vec3(.55,.42,.72)); float mw=exp(-pow(dot(d,ax)*3.4,2.)); vec2 mu=vec2(atan(d.z,d.x),d.y*1.3); float n=textureLod(uN2,mu*.33,0.).r*.6+textureLod(uN2,mu*1.1,0.).g*.4; o+=vec3(.55,.62,.95)*mw*smoothstep(.25,.95,n)*.055; return o; }
    vec3 aurora(vec3 d){ if(d.y<.03)return vec3(0); vec3 o=vec3(0); float j=hash12(gl_FragCoord.xy+fract(uTime)*61.); for(int i=0;i<24;i++){ float h=1.+(float(i)+j)*.034; vec2 p=d.xz/(d.y+.10)*h; vec2 w=p*.32+vec2(uTime*.006,0.); w+=(textureLod(uN2,p*.045+uTime*.0011,0.).rg-.5)*1.9; float n=textureLod(uN2,vec2(w.x*.17,w.y*.05),0.).r*.65+textureLod(uN2,vec2(w.x*.41+.3,w.y*.11-uTime*.002),0.).g*.35; float c=pow(sat(1.-abs(n-.52)*7.5),3.2); float ray=.55+.75*textureLod(uN2,vec2(w.x*2.3+n*2.,.2+uTime*.003),1.).r; float f=(float(i)+j)/24.; o+=mix(mix(vec3(.10,1.,.42),vec3(.05,.85,.75),smoothstep(.1,.5,f)),vec3(.75,.16,.95),smoothstep(.45,1.,f))*c*ray*exp(-f*1.6); } return o*.070*smoothstep(.03,.16,d.y)*(.55+.45*smoothstep(.95,.3,d.y)); }
    uniform vec4 uPl; uniform vec3 uPlA,uPlB; uniform float uPlR,uAur;
    // another world in the sky, with its night side and, if it has one, a ring
    vec4 planet(vec3 d){ if(uPl.w<=0.)return vec4(0); vec3 c=uPl.xyz,X=normalize(cross(c,vec3(.25,1.,.1))),Y=cross(X,c); float k=dot(d,c); if(k<0.)return vec4(0); vec2 q=vec2(dot(d,X),dot(d,Y))/k/uPl.w; float r=length(q); vec4 o=vec4(0); vec3 Ls=normalize(vec3(dot(uSun,X),dot(uSun,Y),-dot(uSun,c)+.35)); float e=.012; float a=smoothstep(1.,1.-e,r); if(a>0.){ vec3 n=vec3(q,sqrt(max(0.,1.-r*r))); float la=n.y*1.02+n.x*.18; float t=textureLod(uN2,vec2(n.x*.06+uPl.x,la*.55),0.).r*.6+textureLod(uN2,vec2(n.x*.25,la*1.7+.3),0.).g*.4; vec3 cc=mix(uPlA,uPlB,smoothstep(.3,.7,t+.12*sin(la*17.))); float l=smoothstep(-.08,.55,dot(n,Ls)); cc*=l*(.55+.45*n.z)+.012; if(uPlR>0.){ float rr=abs(n.y-n.x*.1)*1.; cc*=1.-.5*smoothstep(.05,.0,abs(n.y*3.-.35)); } o=vec4(cc,a); o.rgb+=uPlA*.25*pow(1.-n.z,3.)*l; }
      if(uPlR>0.){ vec2 g=vec2(q.x+q.y*.32,(q.y-q.x*.18)*3.6); float R=length(g); float b=smoothstep(1.35,1.42,R)*smoothstep(2.35,2.28,R); float s=textureLod(uN2,vec2(R*.9,.37),0.).r*.7+textureLod(uN2,vec2(R*4.1,.71),1.).g*.3; b*=smoothstep(.25,.6,s)*.85*(1.-.8*smoothstep(.03,.0,abs(R-1.95))); if((q.y-q.x*.18)>0.)b*=1.-a; vec3 rc=mix(uPlB,uPlA,s)*.9; o=vec4(mix(o.rgb,rc,b),max(o.a,b)); } return o; }
    void main(){ vec3 d=normalize(vD); vec2 uv=skyUV(d);
      vec2 tx=vec2(.8/2048.,.8/1024.); vec3 c=(textureLod(uSky,uv,0.).rgb*2.+textureLod(uSky,uv+tx,0.).rgb+textureLod(uSky,uv-tx,0.).rgb+textureLod(uSky,uv+vec2(tx.x,-tx.y),0.).rgb+textureLod(uSky,uv+vec2(-tx.x,tx.y),0.).rgb)/6.; float m=dot(d,uSun);
      if(uNight>0.){ float lum=dot(c,vec3(.33)); float clr=smoothstep(.9,.18,lum); c+=(stars(d)*clr*smoothstep(-.01,.12,d.y)+aurora(d)*mix(.35,1.,clr)*uAur)*uNight; float mr=acos(clamp(m,-1.,1.)); vec3 X=normalize(cross(uSun,vec3(0,1,0))),Y=cross(X,uSun); vec2 mq=vec2(dot(d,X),dot(d,Y))/.0125; float ml=length(mq); c+=vec3(1.,.97,.9)*(smoothstep(1.,.93,ml)*(5.5-3.*smoothstep(.35,.7,textureLod(uN2,mq*.11+.2,0.).r))+exp(-mr*26.)*.22+exp(-mr*6.)*.05); }
      else { if(uSpace>0.)c+=stars(d)*uSpace*1.4; c+=uSunC*(smoothstep(.99994,.99998,m)*40.+pow(max(m,0.),1800.)*.35+pow(max(m,0.),220.)*.05)*(1.-uSpace*.0); }
      { vec4 pl=planet(d); if(pl.a>0.){ vec3 h=sky(vec3(d.x,max(d.y,.02),d.z),2.); float sc=uSpace>.5?2.4:dot(uSunC,vec3(.333))*.16; c=mix(c,pl.rgb*sc+h*(1.-uSpace)*.75,pl.a*smoothstep(-.02,.06,d.y)); } }
      c*=1.+uFlash*(2.5+2.*textureLod(uN2,d.xz/(d.y+.3)*.3,0.).r);
      gl_FragColor=vec4(min(cloudSea(c,d,9e4),vec3(900.)),1.); }`, { uIP: { value: new THREE.Matrix4() } }, { depthWrite: false, depthFunc: THREE.LessEqualDepth });
  const s = new THREE.Mesh(g, m); s.frustumCulled = false; s.renderOrder = 50;
  s.onBeforeRender = (r, sc, cam) => { const e = cam.matrixWorld.clone(); e.setPosition(0, 0, 0); m.uniforms.uIP.value.copy(e).multiply(cam.projectionMatrixInverse); };
  return s;
}
