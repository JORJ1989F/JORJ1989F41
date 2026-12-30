// Shared shader code and the uniforms that every material reads.
import * as THREE from '../lib/three.module.min.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export const G = {
  uTime: { value: 0 }, uSun: { value: V3(0, 1, 0) }, uSunC: { value: V3(1, 1, 1) },
  uSky: { value: null }, uAir: { value: new THREE.Vector4(2e-5, 0, 1200, 1) }, uHazeC: { value: V3(1, 1, 1) },
  uHN: { value: null }, uHF: { value: null }, uNN: { value: null }, uNF: { value: null },
  uHS: { value: new THREE.Vector4(6144, 12288, 65536, 0) }, uWater: { value: -1e5 }, uN2: { value: null },
  uShA: { value: null }, uShB: { value: null }, uMA: { value: new THREE.Matrix4() }, uMB: { value: new THREE.Matrix4() },
  uShOn: { value: 0 }, uPS: { value: null }, uPX: { value: V3(1, 0, 0) }, uPY: { value: V3(0, 1, 0) },
  uPP: { value: [V3(0, -1e6, 0), V3(0, -1e6, 0), V3(0, -1e6, 0), V3(0, -1e6, 0)] },
  uCloudS: { value: new THREE.Vector4(1 / 5200, 0.5, 0, 0) }, uAlb: { value: null }, uNrm: { value: null }, uRN: { value: null }, uRC: { value: null }, uAmb: { value: 1.42 },
  uSea: { value: new THREE.Vector4(0, 100, 0, 1) }, uSeaA: { value: 1 }, uNight: { value: 0 }, uFlash: { value: 0 }, uLava: { value: 0 },
  uDry: { value: new THREE.Vector4(0, 0, 0, 0) }, uOcc: { value: null }, uBR: { value: V3(6.6, 13.2, 27) }, uSpace: { value: 0 }, uAur: { value: 1 }, uPl: { value: new THREE.Vector4(0, 1, 0, 0) }, uPlA: { value: V3(1, 1, 1) }, uPlB: { value: V3(1, 1, 1) }, uPlR: { value: 0 },
  uBnc: { value: V3(0, 0, 0) }, uEye: { value: V3(0, 0, 0) }, uWind: { value: new THREE.Vector2(1, 0) }, uSunVis: { value: 1 },
};

export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler3D; precision highp sampler2DShadow;
uniform float uTime, uWater, uShOn, uAmb, uNight, uFlash, uSeaA, uSpace; uniform vec4 uSea, uDry; uniform vec3 uBR; uniform vec3 uBnc; uniform vec3 uSun, uSunC, uHazeC, uPX, uPY, uEye; uniform vec4 uAir, uHS, uCloudS; uniform vec2 uWind;
uniform sampler2D uSky, uHN, uNN, uN2, uPS, uOcc; uniform sampler2DArray uHF, uNF; uniform sampler2DShadow uShA, uShB; uniform mat4 uMA, uMB; uniform vec3 uPP[4];
#define PI 3.14159265
#define sat(x) clamp(x,0.,1.)
float hash12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void bsw(vec2 uv,float N,out vec4 c,out vec2 w){ vec2 p=uv*N-.5,i=floor(p),f=p-i,f2=f*f,f3=f2*f;
  vec2 w0=(1.-3.*f+3.*f2-f3)/6., w1=(4.-6.*f2+3.*f3)/6., w3=f3/6., g0=w0+w1, g1=1.-g0;
  c=vec4((i-.5+w1/g0)/N,(i+1.5+w3/g1)/N); w=g1; }
#ifdef NOFL
// phones that cannot blend between height samples in hardware do it here
vec4 cub(float f){ float g=f*f,h=g*f; return vec4(1.-3.*f+3.*g-h,4.-6.*g+3.*h,1.+3.*f+3.*g-3.*h,h)/6.; }
float tl(sampler2D t,vec2 uv,float N){ vec2 p=uv*N-.5,i=floor(p),f=p-i; ivec2 a=clamp(ivec2(i),ivec2(0),ivec2(int(N)-1)),b=min(a+1,ivec2(int(N)-1)); return mix(mix(texelFetch(t,a,0).r,texelFetch(t,ivec2(b.x,a.y),0).r,f.x),mix(texelFetch(t,ivec2(a.x,b.y),0).r,texelFetch(t,b,0).r,f.x),f.y); }
float tla(sampler2DArray t,vec2 uv,float l,float N){ vec2 p=uv*N-.5,i=floor(p),f=p-i; int L=int(l+.5); ivec2 a=clamp(ivec2(i),ivec2(0),ivec2(int(N)-1)),b=min(a+1,ivec2(int(N)-1)); return mix(mix(texelFetch(t,ivec3(a,L),0).r,texelFetch(t,ivec3(b.x,a.y,L),0).r,f.x),mix(texelFetch(t,ivec3(a.x,b.y,L),0).r,texelFetch(t,ivec3(b,L),0).r,f.x),f.y); }
float bs(sampler2D t,vec2 uv,float N){ vec2 p=uv*N-.5,i=floor(p); vec4 a=cub(p.x-i.x),b=cub(p.y-i.y); float s=0.; ivec2 q=ivec2(i)-1,m=ivec2(int(N)-1); for(int y=0;y<4;y++)for(int x=0;x<4;x++)s+=a[x]*b[y]*texelFetch(t,clamp(q+ivec2(x,y),ivec2(0),m),0).r; return s; }
float bsa(sampler2DArray t,vec2 uv,float l,float N){ vec2 p=uv*N-.5,i=floor(p); vec4 a=cub(p.x-i.x),b=cub(p.y-i.y); float s=0.; int L=int(l+.5); ivec2 q=ivec2(i)-1,m=ivec2(int(N)-1); for(int y=0;y<4;y++)for(int x=0;x<4;x++)s+=a[x]*b[y]*texelFetch(t,ivec3(clamp(q+ivec2(x,y),ivec2(0),m),L),0).r; return s; }
#else
#define tl(t,uv,N) textureLod(t,uv,0.).r
#define tla(t,uv,l,N) textureLod(t,vec3(uv,l),0.).r
float bs(sampler2D t,vec2 uv,float N){ vec4 c; vec2 w; bsw(uv,N,c,w);
  return mix(mix(textureLod(t,c.xy,0.).r,textureLod(t,c.zy,0.).r,w.x),mix(textureLod(t,c.xw,0.).r,textureLod(t,c.zw,0.).r,w.x),w.y); }
float bsa(sampler2DArray t,vec2 uv,float l,float N){ vec4 c; vec2 w; bsw(uv,N,c,w);
  return mix(mix(textureLod(t,vec3(c.xy,l),0.).r,textureLod(t,vec3(c.zy,l),0.).r,w.x),mix(textureLod(t,vec3(c.xw,l),0.).r,textureLod(t,vec3(c.zw,l),0.).r,w.x),w.y); }
#endif
vec2 lvw(vec2 p){ float e=max(abs(p.x),abs(p.y)); return vec2(smoothstep(.93,.985,e/(uHS.x*.5)),smoothstep(.93,.985,e/(uHS.y*.5))); }
float ground(vec2 p){ vec2 w=lvw(p); float a=0.; if(w.x<1.)a=bs(uHN,p/uHS.x+.5,2048.); if(w.x<=0.)return a;
  float b=0.; if(w.y<1.)b=bsa(uHF,p/uHS.y+.5,0.,1024.); if(w.y>0.)b=mix(b,bsa(uHF,p/uHS.z+.5,1.,1024.),w.y); return mix(a,b,w.x); }
float groundQ(vec2 p){ vec2 w=lvw(p); return w.x<.5?tl(uHN,p/uHS.x+.5,2048.):w.y<.5?tla(uHF,p/uHS.y+.5,0.,1024.):tla(uHF,p/uHS.z+.5,1.,1024.); }
float occQ(vec2 p){ return max(abs(p.x),abs(p.y))<uHS.x*.49?tl(uOcc,p/uHS.x+.5,2048.):groundQ(p); }
// the sea, except where it has been held back
float wl(vec2 p){ return uDry.w>0.&&distance(p,uDry.xy)<uDry.z?-1e5:uWater; }
// nx, nz, shadow edge height above ground, sky visibility
vec4 info(vec2 p){ vec2 w=lvw(p); vec4 a=vec4(0); if(w.x<1.)a=texture(uNN,p/uHS.x+.5); if(w.x<=0.)return a;
  vec4 b=vec4(0); if(w.y<1.)b=texture(uNF,vec3(p/uHS.y+.5,0.)); if(w.y>0.)b=mix(b,texture(uNF,vec3(p/uHS.z+.5,1.)),w.y); return mix(a,b,w.x); }
vec4 infoL(vec2 p){ vec2 w=lvw(p); return w.x<.5?textureLod(uNN,p/uHS.x+.5,0.):w.y<.5?textureLod(uNF,vec3(p/uHS.y+.5,0.),0.):textureLod(uNF,vec3(p/uHS.z+.5,1.),0.); }
vec2 skyUV(vec3 d){ return vec2(atan(d.z,d.x)/(2.*PI)+.5, sqrt(sat((asin(clamp(d.y,-1.,1.))+.12)/(PI*.5+.12)))); }
vec3 sky(vec3 d,float l){ return textureLod(uSky,skyUV(d),l).rgb; }
float airI(float y0,float dy,float d,float H){ float k=dy/H; return exp(-(y0)/H)*(abs(k*d)<1e-3?d:(1.-exp(-k*d))/k); }
vec4 air(vec3 wp){ // rgb: light scattered in, a: used for transmittance luminance
  return vec4(0); }
vec3 haze(vec3 c,vec3 r,float d){
  float iM=airI(max(uEye.y-uAir.y,-200.),r.y,d,uAir.z)*uAir.x, iR=airI(uEye.y,r.y,d,8200.)*uAir.w;
  float fz=smoothstep(1.3e4,3.1e4,d); fz*=fz; iM*=1.+7.*fz; vec3 bR=uBR*1e-6*iR, od=bR+iM; vec3 T=exp(-od);
  vec3 hd=normalize(vec3(r.x,max(r.y,.015)*.6+.02,r.z)); vec3 hz=sky(hd,4.5);
  float mu=dot(r,uSun); float fw=.75+.9*pow(sat(mu*.5+.5),6.);
  vec3 S=(hz*mix(vec3(.72,.86,1.04),uHazeC*fw,vec3(iM/(iM+bR.g+1e-5)))); if(fz>.01)S=mix(S,sky(normalize(vec3(r.x,max(r.y,.007),r.z)),2.5),fz); return c*T+S*(1.-T); }
// a sheet of cloud lying in the valleys: seen from above it is a white sea with the peaks standing out of it
// big slow swells carry the shape; smaller billows only bend the light, so the edge stays smooth at a low angle
float seaL(vec2 p){ vec2 w=uTime*vec2(.0009,.0005); return uSea.x+((textureLod(uN2,p/8200.+w*.4,2.).r-.5)*230.+(textureLod(uN2,p/3700.-w,3.).g-.5)*90.)*uSeaA; }
#define SN(S,o,ch) textureLod(uN2,(o)/S,max(log2(cut*512./S),0.)).ch
float seaD(vec2 p,float cut){ vec2 w=uTime*vec2(1.7,1.); vec2 q=p+(textureLod(uN2,p/2600.+w*.0005,5.).gb-.5)*420.; float b=SN(2700.,q-w*1.5,g),c=SN(1050.,q+w,r),e=SN(410.,q-w*.7,b),f=SN(170.,p+w*.4,g); f=abs(f*2.-1.); b=smoothstep(.12,.88,b); c=smoothstep(.1,.9,c); e=mix(abs(e*2.-1.),e,.5); return (b*185.+c*92.*(.35+b)+e*46.*(.4+c)+f*16.-165.)*uSeaA; }
float seaH(vec2 p,float cut){ return seaL(p)+seaD(p,cut); }
bool seaRay(vec3 r,float d,out float t0,out float a){ t0=0.; a=0.; if(uSea.z<=0.)return false; float B=uSea.x-uSea.y,y=uEye.y,t1=d; float He=y<uSea.x+240.&&y>B?seaH(uEye.xz,12.):uSea.x-1e3;
  if(y<He&&y>B)t1=r.y<-1e-4?(B-y)/r.y:r.y>1e-4?(He-y)/r.y:1e6; else if(y<=B){ if(r.y<1e-4)return false; t0=(B-y)/r.y; t1=(uSea.x-y)/r.y; }
  else { if(r.y>-2e-4)return false; t0=max(0.,(uSea.x-y)/r.y); for(int i=0;i<4;i++)t0=max(0.,mix(t0,(mix(seaL((uEye+r*t0).xz),uSea.x,smoothstep(6e3,3e4,t0))-y)/r.y,.8)); float g=sat(-r.y*1.6-.02)*smoothstep(9e3,2e3,t0); if(g>.01){ float t=t0; for(int i=0;i<3;i++)t=mix(t,t0-seaD((uEye+r*t).xz,max(60.,t0*.03))*g/max(-r.y,.12),.7); t0=max(0.,t); } t1=(B-y)/r.y; }
  float path=min(d,t1)-t0; if(path<=0.)return false; vec2 hp=(uEye+r*t0).xz; float cv=smoothstep(.18,.42,textureLod(uN2,hp/9400.+.37,3.).b*.7+textureLod(uN2,hp/2300.+uTime*.0004,2.5).r*.3); a=1.-exp(-path*uSea.z*mix(.10,1.,cv)); return a>.003; }
vec3 seaCol(vec3 r,float t0){ float B=uSea.x-uSea.y,y=uEye.y; vec3 p=uEye+r*t0,k; vec3 up=sky(vec3(0,1,0),7.),am=mix(vec3(dot(up,vec3(.25,.55,.2))),up,.5)*uAmb*.85; float mu=dot(r,uSun);
  if(y<=B)k=am*.36+uSunC*.012*max(uSun.y,.1); else if(t0<=0.)k=am*.62+uSunC*.055*max(uSun.y,.2)*(1.+2.*pow(sat(mu),6.))*smoothstep(-uSea.y,10.,y-uSea.x);
  else { float L=max(46.,t0*.016),e=L; float h=seaH(p.xz,L); vec3 g=vec3(h-seaH(p.xz+vec2(e,0),L),0.,h-seaH(p.xz+vec2(0,e),L))/e; vec3 nb=normalize(vec3(g.x*1.25,1.,g.z*1.25)); float nl=dot(nb,uSun); vec2 sd=normalize(uSun.xz); float te=uSun.y/max(length(uSun.xz),.1); float sh=smoothstep(34.,-26.,seaH(p.xz+sd*120.,L)-h-te*120.)*smoothstep(60.,-30.,seaL(p.xz+sd*420.)-seaL(p.xz)-te*420.+30.);
    float cut=max(4.,t0*.005),c2=cut; float fn=1.-smoothstep(900.,5200.,t0); vec2 w=uTime*vec2(1.7,1.); 
    #define SF(o) (abs(SN(170.,(o)+w*.4,g)*2.-1.)*13.+abs(SN(74.,(o)-w*.8,r)*2.-1.)*8.+SN(33.,(o)+w*.5,b)*4.)
    float f0=c2>40.?0.:SF(p.xz),fl=0.; if(fn>0.)fl=clamp((f0-SF(p.xz+sd*max(9.,c2*1.6)))/max(9.,c2*1.6),-1.,1.)*fn; float lt=pow(sat(nl*.60+.40),1.5)*mix(.56,1.,sh)*(1.+fl*.55); float cr=smoothstep(-40.,70.,h-uSea.x);
    k=uSunC/PI*lt*.74+am*mix(.72,1.,cr)*(.8+.2*nb.y)*(1.+fl*.12)+uSunC*.06*pow(sat(mu),9.)*(1.-sat(nl)); }
  return haze(k*(1.+uFlash*3.),r,t0); }
vec3 cloudSea(vec3 c,vec3 r,float d){ float t0,a; return seaRay(r,d,t0,a)?mix(c,seaCol(r,t0),a):c; }
vec3 applyAir(vec3 c,vec3 wp){ vec3 v=wp-uEye; float d=length(v); vec3 r=v/max(d,1e-3); return cloudSea(haze(c,r,d),r,d); }
float cloudShade(vec2 p,float y){ vec2 q=p+uSun.xz/max(uSun.y,.15)*(3600.-y); float n=texture(uN2,q*uCloudS.x+uCloudS.zw).r*.72+texture(uN2,q*uCloudS.x*3.1-uCloudS.zw).r*.28; float s=mix(1.,.38,smoothstep(uCloudS.y+.04,uCloudS.y+.18,n)); if(uSea.z>0.)s*=mix(1.,uSea.w,smoothstep(uSea.x-10.,uSea.x-110.,y)); return s; }
float pcf(sampler2DShadow s,vec3 c,float t){ float v=0.; v+=texture(s,c); v+=texture(s,c+vec3(t,t*.5,0)); v+=texture(s,c+vec3(-t*.5,t,0)); v+=texture(s,c+vec3(-t,-t*.5,0)); v+=texture(s,c+vec3(t*.5,-t,0)); return v*.2; }
float treeShade(vec3 p,vec3 n){ if(uShOn<.5)return 1.; vec3 q=p+n*.25; vec3 a=(uMA*vec4(q,1.)).xyz; vec2 e=abs(a.xy-.5); float m=max(e.x,e.y);
  if(m<.49&&a.z<1.){ float v=pcf(uShA,vec3(a.xy,a.z-.0006),1./2048.); return mix(v,1.,smoothstep(.44,.49,m)*0.); }
  vec3 b=(uMB*vec4(p+n*.8,1.)).xyz; e=abs(b.xy-.5); m=max(e.x,e.y); if(m<.49&&b.z<1.)return mix(pcf(uShB,vec3(b.xy,b.z-.001),.8/2048.),1.,smoothstep(.42,.49,m)); return 1.; }
float pilotShade(vec3 p){ float s=1.; for(int i=0;i<4;i++){ vec3 d=p-uPP[i]; float t=-dot(d,uSun); if(t<.4)continue; vec2 q=vec2(dot(d,uPX),dot(d,uPY))/3.6; vec2 e=abs(q); if(max(e.x,e.y)>.5)continue;
  float l=log2(max(t*.0093/3.6*256.,1.)); float a=textureLod(uPS,(clamp(q+.5,.02,.98)+vec2(i&1,i>>1))*.5,l).r; s*=1.-a*.93*(1.-smoothstep(120.,420.,t)); } return s; }
// sunlight reaching a point that may be above the ground
float sunBig(vec3 p){ vec4 a=infoL(p.xz); float up=p.y-groundQ(p.xz); return smoothstep(2.+up*.01,-2.-up*.01,a.z-up); }
vec3 ambient(vec3 n){ vec3 a=sky(normalize(vec3(n.x,max(n.y,.05)+.25,n.z)),7.); a=mix(vec3(dot(a,vec3(.25,.55,.2)))*vec3(1.04,1.,.95),a,.42); return a*uAmb*(1.+uFlash*5.)+uBnc*sat(.5-n.y*.55)*(1.+.35*dot(normalize(n.xz+1e-4),normalize(-uSun.xz+1e-4))); }
`;

// Ground textures: each layer is stored grey-centred so places can tint it.
export const TEXLIB = /* glsl */`
uniform sampler2DArray uAlb, uNrm, uRN, uRC;
vec3 T3(vec2 u,float l){ return texture(uAlb,vec3(u,l)).rgb*2.; }
vec3 N3(vec2 u,float l){ vec3 t=texture(uNrm,vec3(u,l)).rgb; return vec3(t.xy*2.-1.,t.z); }
`;

// set before anything is drawn, when the graphics chip cannot filter exact height maps
export const CHIP = { nofl: false };
const head = () => (CHIP.nofl ? '#define NOFL 1\n' : '') + COMMON;
export function mat(vs, fs, uniforms = {}, opt = {}) {
  return new THREE.ShaderMaterial({ vertexShader: head() + vs, fragmentShader: head() + fs, uniforms: { ...G, ...uniforms }, ...opt });
}

// Full-screen pass helper
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam = new THREE.Camera(); const scn = new THREE.Scene(); const mesh = new THREE.Mesh(tri); mesh.frustumCulled = false; scn.add(mesh);
export const FSV = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,1.,1.); }';
export function pass(renderer, material, target, layer = 0) { mesh.material = material; renderer.setRenderTarget(target, layer); renderer.render(scn, cam); }
export function pmat(fs, uniforms = {}, common = false, opt = {}) {
  return new THREE.ShaderMaterial({ vertexShader: FSV, fragmentShader: (common ? head() : 'precision highp float; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler3D;\n') + fs, uniforms: common ? { ...G, ...uniforms } : uniforms, depthTest: false, depthWrite: false, ...opt });
}
