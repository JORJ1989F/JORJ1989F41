// The ground: height maps, baked sun shadows, level-of-detail mesh, and all rock, grass, scree, snow and water shading.
import * as THREE from '../lib/three.module.min.js';
import { G, TEXLIB, CHIP, mat, pass, pmat } from './gl.js';
import { NEAR_N, FAR_N, Bounds } from './world.js';

const PRE = /* glsl */`
varying vec2 vUv; uniform float uLay; uniform vec2 uExt;
float hq(vec2 p){ float e=max(abs(p.x),abs(p.y)); if(uLay<.5&&e<uHS.x*.49)return tl(uHN,p/uHS.x+.5,2048.); if(uLay<1.5&&e<uHS.y*.49)return tla(uHF,p/uHS.y+.5,0.,1024.); return tla(uHF,p/uHS.z+.5,1.,1024.); }
void main(){ vec2 p=(vUv-.5)*uExt.x; float s=uExt.y; float h=uLay<.5?bs(uHN,vUv,2048.):bsa(uHF,vUv,uLay-1.,1024.);
  float a=uLay<.5?bs(uHN,vUv+vec2(1./2048.,0),2048.)-bs(uHN,vUv-vec2(1./2048.,0),2048.):bsa(uHF,vUv+vec2(1./1024.,0),uLay-1.,1024.)-bsa(uHF,vUv-vec2(1./1024.,0),uLay-1.,1024.);
  float b=uLay<.5?bs(uHN,vUv+vec2(0,1./2048.),2048.)-bs(uHN,vUv-vec2(0,1./2048.),2048.):bsa(uHF,vUv+vec2(0,1./1024.),uLay-1.,1024.)-bsa(uHF,vUv-vec2(0,1./1024.),uLay-1.,1024.);
  vec3 n=normalize(vec3(-a/(2.*s),1.,-b/(2.*s))); h=max(h,uWater);
  // march toward the sun: how high above the ground does the shadow reach?
  vec2 d=normalize(uSun.xz); float te=uSun.y/length(uSun.xz); float t=s*1.2,m=-60.; for(int i=0;i<84;i++){ float q=hq(p+d*t)-te*t-h; m=max(m,q); t+=max(s*.9,t*.055); if(h+te*t>uExt.x*0.+5200.)break; }
  // open sky seen from here
  float v=0.; for(int k=0;k<10;k++){ float an=(float(k)+.5)*.6283185; vec2 e=vec2(cos(an),sin(an)); float mx=max(0.,-dot(n.xz,e)/n.y)*0.; float r=s*2.; for(int i=0;i<9;i++){ mx=max(mx,(hq(p+e*r)-h)/r); r*=1.75; } float si=mx/sqrt(1.+mx*mx); v+=1.-si*si*.55-si*.45; } v*=.1;
  gl_FragColor=vec4(n.x,n.z,clamp(m,-60.,6000.),v); }`;

export const ROCK = TEXLIB + /* glsl */`
#ifdef LQ
#define W0 .2
#else
#define W0 .04
#endif

uniform vec3 cRock,cRock2,cStain; uniform vec4 uStyle; // stain, ledge plants, moss, dark streaks
float gAo,gSh=1.;
vec4 rk(sampler2DArray t,vec2 u,float l,vec2 a,vec2 b){ return textureGrad(t,vec3(u,l),a,b); }
void rock(vec3 p,vec3 N,float d,vec3 dx,vec3 dy,out vec3 al,out vec3 nr,out float ht){
  vec3 Ng=cross(dx,dy); float gl=length(Ng); Ng=gl>1e-12?Ng/gl:N; if(dot(Ng,N)<0.)Ng=-Ng; vec3 w=pow(abs(normalize(mix(N,Ng,.75))),vec3(5.)); w.y*=1.3; w/=w.x+w.y+w.z; vec4 big=texture(uN2,p.xz/610.); float bl=textureLod(uN2,p.xz/1900.,5.).r; vec3 q=p; q.y+=p.x*.07-p.z*.04;
  float wn=1.-smoothstep(28.,110.,d), wm=1.-smoothstep(420.,1500.,d); vec3 g=vec3(0); float tn=1.,ao=1.,wr=.5; ht=.5;
  // one tile rarely repeats: every patch of wall reads the rock from a different place
  float pn=texture(uN2,vec2(p.x+p.z,p.y*1.3)/410.).r*7.; float pi=floor(pn),pf=smoothstep(.46,.54,fract(pn)); vec2 o1=fract(vec2(.37,.61)*pi),o2=fract(vec2(.37,.61)*(pi+1.));
  gSh=1.;
  #ifdef POM
  // look into the cracks: step the eye ray through the rock's own relief, then step back toward the sun for its shadows
  float rf=1.-smoothstep(260.,620.,d); if(rf>.01){ vec3 V=normalize(uEye-p); vec2 od=pf>.5?o2:o1; int ax_=w.x>w.y&&w.x>w.z?0:w.z>w.y?2:1; float w1=max(w.x,max(w.y,w.z)); rf*=smoothstep(.42,.62,w1);
    vec3 dn=N; float nv=max(dot(V,Ng),.22); vec3 sv=-(V-Ng*dot(V,Ng))/nv; float D=POMD*rf; float px=max(length(dx),length(dy)); float l1=log2(max(px*.0137*2048.,1.)),l2=log2(max(px*.071*2048.,1.));
    #define RUV(P) (ax_==0?(P).zy:ax_==2?(P).xy:(P).xz)
    #define RL (ax_==1?1.:0.)
    #define RO (ax_==2?.37:0.)
    #define RH(P) (textureLod(uRN,vec3(RUV(P)*.0137+RO+od,RL),l1).z*.70+textureLod(uRN,vec3(RUV(P)*.071+.21+RO,RL),l2).z*.30)
    float st=1./float(POM); float t=0.,t0=0.,h1=1.,h0=0.; h1=1.-RH(q); h0=h1; float j=hash12(gl_FragCoord.xy)*.0; for(int i=1;i<=POM;i++){ if(t>=h1)break; t0=t; h0=h1; t=float(i)*st; h1=1.-RH(q+sv*(D*t)); }
    float e0=h0-t0,e1=t-h1; t=mix(t0,t,sat(e0/max(e0+e1,1e-4))); q+=sv*(D*t); p+=sv*(D*t);
    float sl=dot(uSun,Ng); if(sl>.02&&d<420.){ vec3 ss=(uSun-Ng*sl)/max(sl,.16); float oc=0.; for(int i=1;i<=POMS;i++){ float u=float(i)/float(POMS); u*=u; float hh=1.-RH(q+ss*(D*u*.75)); oc=max(oc,(t-u*.75-hh)/(.05+u*.35)); } gSh=1.-.8*sat(oc*1.3)*rf*(1.-smoothstep(300.,420.,d)); } }
  #endif
  vec2 ux=q.zy,uz=q.xy,ut=p.xz; vec2 ax=dx.zy,bx=dy.zy,az=dx.xy,bz=dy.xy,at=dx.xz,bt=dy.xz; vec3 k=step(W0,w); vec3 ww=w*k; ww/=ww.x+ww.y+ww.z;
  #define RS(t,u,l,a,b) (pf<.01?rk(t,u+o1,l,a,b):pf>.99?rk(t,u+o2,l,a,b):mix(rk(t,u+o1,l,a,b),rk(t,u+o2,l,a,b),pf))
  #define LAY(s,S,kn,kc,ka,OFF) { vec3 c=vec3(0),h=vec3(0); vec3 n=vec3(0); if(k.x>.5){ c+=ww.x*S(uRC,ux*s+OFF,0.,ax*s,bx*s).rgb; vec3 t=S(uRN,ux*s+OFF,0.,ax*s,bx*s).rgb; n+=ww.x*vec3(0.,t.y*2.-1.,t.x*2.-1.); h.x+=ww.x*t.z; } if(k.z>.5){ c+=ww.z*S(uRC,uz*s+OFF+.37,0.,az*s,bz*s).rgb; vec3 t=S(uRN,uz*s+OFF+.37,0.,az*s,bz*s).rgb; n+=ww.z*vec3(t.x*2.-1.,t.y*2.-1.,0.); h.x+=ww.z*t.z; } if(k.y>.5){ c+=ww.y*S(uRC,ut*s+OFF,1.,at*s,bt*s).rgb; vec3 t=S(uRN,ut*s+OFF,1.,at*s,bt*s).rgb; n+=ww.y*vec3(t.x*2.-1.,0.,t.y*2.-1.); h.x+=ww.y*t.z; } g+=n*(kn); tn*=mix(1.,c.r*2.,kc); ao*=mix(1.,c.g,ka); wr+=(c.b-.5)*(kc); ht=mix(ht,h.x,.6*(kc)); }
  float wf=smoothstep(350.,2200.,d); if(wf<1.)LAY(.0137,RS,1.0-wf,.62-.62*wf,.80-.8*wf,0.)
  if(wf>0.)LAY(.0021,rk,.8*wf,.42*wf,.6*wf,.13)
  if(wm>0.)LAY(.071,rk,.85*wm,.5*wm,.62*wm,.21)
  vec3 mic=vec3(1.); if(wn>0.){ float s=.33; vec3 c=vec3(0),n=vec3(0); if(k.x>.5){ c+=ww.x*textureGrad(uAlb,vec3(ux*s,1.),ax*s,bx*s).rgb; vec2 t=textureGrad(uNrm,vec3(ux*s,1.),ax*s,bx*s).rg*2.-1.; n+=ww.x*vec3(0.,t.y,t.x); } if(k.z>.5){ c+=ww.z*textureGrad(uAlb,vec3(uz*s,1.),az*s,bz*s).rgb; vec2 t=textureGrad(uNrm,vec3(uz*s,1.),az*s,bz*s).rg*2.-1.; n+=ww.z*vec3(t.x,t.y,0.); } if(k.y>.5){ c+=ww.y*textureGrad(uAlb,vec3(ut*s,1.),at*s,bt*s).rgb; vec2 t=textureGrad(uNrm,vec3(ut*s,1.),at*s,bt*s).rg*2.-1.; n+=ww.y*vec3(t.x,0.,t.y); } mic=mix(vec3(1.),c*2.,.6*wn); g+=n*.6*wn; }
  float wx=1.-smoothstep(4.,15.,d); if(wx>0.){ int f_=w.x>w.y&&w.x>w.z?0:w.z>w.y?2:1; vec2 u=f_==0?q.zy:f_==2?q.xy:p.xz,a=f_==0?dx.zy:f_==2?dx.xy:dx.xz,b=f_==0?dy.zy:f_==2?dy.xy:dy.xz; float s=1.37; mic*=mix(vec3(1.),textureGrad(uAlb,vec3(u*s,1.),a*s,b*s).rgb*2.,.7*wx); vec2 t=textureGrad(uNrm,vec3(u*s,1.),a*s,b*s).rg*2.-1.; g+=(f_==0?vec3(0.,t.y,t.x):f_==2?vec3(t.x,t.y,0.):vec3(t.x,0.,t.y))*.6*wx; }
  nr=normalize(N+g); gAo=ao; vec2 fw=pow(abs(N.xz)+1e-3,vec2(4.)); fw/=fw.x+fw.y;
  #define FACE(sx,sy,c) (fw.x*texture(uN2,vec2(p.z/sx,p.y/sy)).c+fw.y*texture(uN2,vec2(p.x/sx+.4,p.y/sy)).c)
  float bd=textureLod(uN2,vec2(bl*.7,q.y/210.),1.).r; vec3 c=mix(cRock,cRock2,smoothstep(.3,.7,bd*.6+big.g*.45)); float steep=1.-smoothstep(.55,.85,N.y);
  float sn=FACE(230.,330.,r)*.6+mix(FACE(47.,160.,r),FACE(790.,1300.,b),wf)*.4; c=mix(c,cStain,uStyle.x*steep*smoothstep(.5,.72,sn)); c*=mix(vec3(.94,.98,1.05),vec3(1.07,1.,.90),clamp(wr,0.,1.));
  float dk=mix(FACE(61.,900.,r),FACE(870.,5200.,r),wf)*.55+mix(FACE(13.,420.,r),FACE(310.,2900.,g),wf)*.45; c*=1.-uStyle.w*steep*smoothstep(.52,.74,dk)*.55;
  al=c*tn*mic*mix(1.,.74,wf); }

// loose stones: colour, slope and shade of a bed of rubble, seen with real depth
void stones(vec3 p,vec3 N,float d,vec3 dx,vec3 dy,out vec3 c,out vec3 g,out float ao,out float sh){ vec2 u=p.xz; vec2 a=dx.xz,b=dy.xz; float s=.0417; sh=1.; float pn=texture(uN2,u/330.+.6).b*6.; float pi=floor(pn),pf=smoothstep(.44,.56,fract(pn)); vec2 o1=fract(vec2(.37,.61)*pi),o2=fract(vec2(.37,.61)*(pi+1.));
  #ifdef POM
  float rf=1.-smoothstep(130.,300.,d); if(rf>.01){ vec3 V=normalize(uEye-p); vec2 od=pf>.5?o2:o1; float nv=max(dot(V,N),.2); vec3 sv=-(V-N*dot(V,N))/nv; float D=.85*rf,lo=log2(max(max(length(a),length(b))*s*2048.,1.));
    #define SH(P) textureLod(uRN,vec3((P)*s+od,2.),lo).z
    float t=0.,t0=0.,h1=1.-SH(u),h0=h1; for(int i=1;i<=10;i++){ if(t>=h1)break; t0=t; h0=h1; t=float(i)*.1; h1=1.-SH(u+sv.xz*(D*t)); } float e0=h0-t0,e1=t-h1; t=mix(t0,t,sat(e0/max(e0+e1,1e-4))); u+=sv.xz*(D*t);
    float sl=dot(uSun,N); if(sl>.02&&d<220.){ vec3 ss=(uSun-N*sl)/max(sl,.16); float oc=0.; for(int i=1;i<=4;i++){ float w=float(i)*.25; w*=w; oc=max(oc,(t-w*.8-1.+SH(u+ss.xz*(D*w*.8)))/(.05+w*.3)); } sh=1.-sat(oc*1.6)*rf*(1.-smoothstep(150.,220.,d)); } }
  #endif
  vec3 q=mix(rk(uRC,u*s+o1,2.,a*s,b*s).rgb,rk(uRC,u*s+o2,2.,a*s,b*s).rgb,pf),n=mix(rk(uRN,u*s+o1,2.,a*s,b*s).rgb,rk(uRN,u*s+o2,2.,a*s,b*s).rgb,pf); c=vec3(q.r*2.)*mix(vec3(.95,.99,1.04),vec3(1.06,1.,.92),q.b); ao=q.g; g=vec3(n.x*2.-1.,0.,n.y*2.-1.);
  float wm=1.-smoothstep(300.,900.,d); { vec3 k=rk(uRC,u*.0093+.4,1.,a*.0093,b*.0093).rgb; c*=mix(1.,k.r*2.,.35); } float wn=1.-smoothstep(18.,70.,d); if(wn>0.){ float z=.21; vec3 e=rk(uRC,u*z+.3,2.,a*z,b*z).rgb,f=rk(uRN,u*z+.3,2.,a*z,b*z).rgb; c*=mix(1.,e.r*2.,.7*wn); g+=vec3(f.x*2.-1.,0.,f.y*2.-1.)*.7*wn; ao*=mix(1.,e.g,.5*wn); } }
float micro(float nl,float ao){ return mix(.3,1.,smoothstep(.0,.8,nl*.9+1.5*ao*ao-.2)); }`;

const VS = /* glsl */`
attribute vec4 aNode; varying vec3 vP; varying float vD; ${'' /* grid position in xy */}
uniform sampler2DArray uNrm,uRN; uniform float uDisp; uniform vec4 uLZ; uniform float uHc,uMf;
void main(){ vec2 g=position.xy; vec2 p=aNode.xy+g*aNode.z; float d=length(vec3(p.x-uEye.x,uHc,p.y-uEye.z)); float k=sat((d/aNode.w-uMf)/(1.-uMf));
  vec2 f=fract(g*GRID*.5)*2./GRID; p-=f*aNode.z*k; float y=ground(p); vec3 P=vec3(p.x,y,p.y); d=distance(uEye,vec3(p.x,max(y,uWater),p.y));
  if(d<760.&&uDisp>0.&&y>uWater){ vec4 a=infoL(p); vec3 N=normalize(vec3(a.x,sqrt(max(1.-a.x*a.x-a.y*a.y,.0004)),a.y)); float s=length(N.xz)/N.y; float rk=smoothstep(.75,1.35,s); if(rk>0.){ vec3 w=pow(abs(N),vec3(3.)); w/=w.x+w.y+w.z; vec3 q=P; q.y+=P.x*.07-P.z*.04; float sm=aNode.z/GRID*(1.+k)*max(1.,s*1.1); float L=clamp(log2(sm*14.),1.,10.); float pn=textureLod(uN2,vec2(P.x+P.z,P.y*1.3)/410.,0.).r*7.; vec2 o1=fract(vec2(.37,.61)*floor(pn)),o2=fract(vec2(.37,.61)*(floor(pn)+1.)); float pf=smoothstep(.35,.65,fract(pn));
      #define DH(u,l) mix(textureLod(uRN,vec3((u)*.0137+o1,l),L).z,textureLod(uRN,vec3((u)*.0137+o2,l),L).z,pf)
      float h=w.x*DH(q.zy,0.)+w.z*DH(q.xy+27.,0.)+w.y*DH(p,1.); P+=N*(h-.60)*6.*rk*uDisp*smoothstep(760.,420.,d)*smoothstep(5.,26.,distance(p,uLZ.xy))*smoothstep(9.,3.5,sm); } }
  P.y=max(P.y,uWater); vP=P; vD=d; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`;

const FS = ROCK + /* glsl */`
varying vec3 vP; varying float vD; uniform sampler2D uMask,uRoad; uniform vec3 cGrass,cGrass2,cScree,cForest,cSoil; uniform vec4 uLv; uniform float uTreeR,uFields,uCultH,uLava; uniform vec4 uLZ;
vec3 waterCol(vec3 p,vec3 V,float d,float depth,float vis,float sv){ vec2 u=p.xz; float t=uTime; vec2 n=vec2(0); n+=(texture(uN2,u/23.+t*vec2(.013,.021)).rb-.5)*.55; n+=(texture(uN2,u/71.-t*vec2(.008,.004)).br-.5)*.5; n+=(texture(uN2,u.yx/7.3+t*vec2(.05,.03)).rb-.5)*.4*(1.-smoothstep(60.,400.,d)); n+=(texture(uN2,u/310.+t*.001).rg-.5)*.25;
  float str=mix(.17,.05,smoothstep(100.,2500.,d)); vec3 N=normalize(vec3(n.x*str,1.,n.y*str)); vec3 R=reflect(-V,N); R.y=abs(R.y)+.004; R=normalize(R); float F=.02+.98*pow(1.-max(dot(N,V),0.),5.); F=mix(F,F*.82,smoothstep(200.,3000.,d));
  vec3 rf=sky(R,2.); // the mountains mirrored in the water
  float q=6.; bool hit=false; for(int i=0;i<26;i++){ vec3 h=p+R*q; float g=groundQ(h.xz); if(g>h.y){hit=true;break;} q+=max(5.,q*.17); if(h.y>4600.)break; }
  if(hit){ vec3 h=p+R*q; vec4 a=infoL(h.xz); vec3 Nn=normalize(vec3(a.x,sqrt(max(1.-a.x*a.x-a.y*a.y,.01)),a.y)); vec4 m=textureLod(uMask,h.xz/uHS.x+.5,2.); vec3 c=mix(mix(cGrass,cRock,smoothstep(.8,1.3,length(Nn.xz)/Nn.y)),cForest,m.r); float lt=max(dot(Nn,uSun),0.)*smoothstep(3.,-3.,a.z); c=c*(uSunC/PI*lt+sky(vec3(0,1,0),7.)*.7*a.w); rf=applyAir(c,h); }
  vec3 deep=vec3(.012,.05,.055)*(uSunC*.10*vis*max(uSun.y,0.)+sky(vec3(0,1,0),7.)*.9); vec3 shal=vec3(.10,.19,.14)*(uSunC*.18*vis+sky(vec3(0,1,0),7.)*.8); vec3 body=mix(shal,deep,1.-exp(-depth*.32));
  float sp=pow(max(dot(normalize(V+uSun),N),0.),mix(420.,90.,smoothstep(100.,3000.,d))); return mix(body,rf,F)+uSunC*sp*vis*mix(2.6,.8,smoothstep(100.,3000.,d))*F*6.; }
void main(){ vec3 p=vP; float d=distance(uEye,p); vec3 V=(uEye-p)/d; vec3 dx=dFdx(p),dy=dFdy(p); { float t0,a; if(seaRay(-V,d,t0,a)&&a>.992){ gl_FragColor=vec4(seaCol(-V,t0),1.); return; } }
  vec4 nf=info(p.xz); vec3 N=normalize(vec3(nf.x,sqrt(max(1.-nf.x*nf.x-nf.y*nf.y,.0016)),nf.y)); float hb=ground(p.xz); float s=length(N.xz)/N.y;
  vec2 lw=lvw(p.xz); float inN=1.-lw.x; vec3 m=vec3(0); vec4 n1=texture(uN2,p.xz/900.),n2=texture(uN2,p.xz/140.+.3); vec4 n3=texture(uN2,p.xz/31.);
  if(inN>0.)m=texture(uMask,p.xz/uHS.x+.5).rgb; if(inN<1.){ float tl=uLv.x+(n1.r-.5)*420.; vec3 o=vec3(smoothstep(tl+140.,tl-140.,p.y)*smoothstep(1.55,1.05,s)*smoothstep(.14,.30,n1.g*.6+n2.r*.4),smoothstep(.45,.62,s)*smoothstep(1.,.8,s)*n2.r*smoothstep(uLv.x-500.,uLv.x,p.y),0.); m=mix(o,m,inN); }
  float rd=1.; if(inN>.5)rd=texture(uRoad,p.xz/uHS.x+.5).r*16.; else rd=16.;
  float csh=cloudShade(p.xz,p.y); float big=smoothstep(2.2,-2.2,nf.z); float tsh=treeShade(p,N); float vis=big*csh*tsh; if(vis>.01)vis*=pilotShade(p);
  // the river is flat, shallow and clear
  float river=m.b*smoothstep(.82,.93,m.b)*smoothstep(.16,.06,s);
  if(hb<uWater-.02){ vec3 c=waterCol(vec3(p.x,uWater,p.z),V,d,uWater-hb,vis,nf.w); float foam=smoothstep(.9,.0,uWater-hb)*smoothstep(.45,.7,texture(uN2,p.xz/9.+uTime*.02).r); c=mix(c,vec3(.5)*(uSunC*.2*vis+.4),foam*.5); gl_FragColor=vec4(applyAir(c,p),1.); return; }
  vec3 al,nr; float ht=.5; float rough=.9;
  // --- soft ground
  float wn=1.-smoothstep(30.,130.,d), wm=1.-smoothstep(250.,1100.,d); vec2 u=p.xz; vec2 ax=dx.xz,by=dy.xz;
  #define GS(s,l) textureGrad(uAlb,vec3(u*s,l),ax*s,by*s).rgb*2.
  #define GN(s,l) textureGrad(uNrm,vec3(u*s,l),ax*s,by*s).rgb
  vec3 gd=vec3(0); vec3 ga=mix(cGrass,cGrass2,smoothstep(.3,.75,n1.g*.55+n2.r*.45)); ga*=mix(vec3(1.),GS(.011,2.),.55); vec3 t; if(wm>0.){ ga*=mix(vec3(1.),GS(.052,3.),.75*wm); t=GN(.052,3.); gd.xz+=(t.xy*2.-1.)*.7*wm; } if(wn>0.){ ga*=mix(vec3(1.),GS(.31,2.),.8*wn); t=GN(.31,2.); gd.xz+=(t.xy*2.-1.)*.8*wn; }
  ga=mix(ga,cSoil*1.1,smoothstep(.55,.8,n2.g)*smoothstep(.25,.7,s)*.7);
  if(uFields>0.&&inN>.5){ float fl=smoothstep(.2,.09,s)*smoothstep(uCultH+45.,uCultH+20.,p.y)*(1.-m.r); if(fl>0.){ vec2 fp=u+(textureLod(uN2,u/2600.,5.).rg-.5)*420.; float rr=.32+hash12(floor(fp/vec2(900.)))*.2; fp=mat2(cos(rr),-sin(rr),sin(rr),cos(rr))*fp; vec2 cl=vec2(74.,132.); vec2 id=floor(fp/cl); fp.y+=hash12(id.xx)*60.; id=floor(fp/cl); vec2 fr=fract(fp/cl); float r=hash12(id),r2=hash12(id+7.); float ed=min(min(fr.x,1.-fr.x)*cl.x,min(fr.y,1.-fr.y)*cl.y); vec3 fc=r<.58?mix(vec3(.80,.98,.62),vec3(1.18,1.22,.72),r2):r<.8?vec3(1.55,1.4,.78):vec3(.62,.84,.5); float mow=.5+.5*sin(fp.x*(r2>.5?.95:1.4)); fc*=mix(1.,.86+.28*smoothstep(.3,.7,mow),step(.35,r)*(1.-smoothstep(500.,1500.,d))); fc*=1.-.3*smoothstep(1.6,.4,ed); ga*=mix(vec3(1.),fc,fl*uFields); } }
  float hi=smoothstep(uLv.y-260.,uLv.y+160.,p.y+(n1.r-.5)*420.+(n2.r-.5)*260.); float sc=smoothstep(.28,.62,m.g+(n3.g-.45)*.35+(n2.r-.5)*.3); vec3 stc=vec3(1.),stg=vec3(0.); float sta=1.,sts=1.; if(max(hi,sc)>.01)stones(p,N,d,dx,dy,stc,stg,sta,sts);
  float sAo=0.; if(hi>0.){ vec3 ha=mix(cScree,cRock2,.45)*mix(.86,1.08,n2.r)*stc; float k=hi*mix(.72,1.,smoothstep(.35,.6,n3.r)); ga=mix(ga,ha,k); gd=mix(gd,stg*1.1,k); sAo=k; }
  al=ga; vec3 base=N; float gw=1.;
  // forest floor
  float ff=smoothstep(.25,.6,m.r+(n3.r-.5)*.3); { float q=smoothstep(.04,.2,m.r)*(1.-smoothstep(500.,1800.,d)); m.r=sat(m.r+(n3.g-.5)*.35*q+(n2.b-.5)*.25*q); } vec3 fa=cSoil*(wn>0.?mix(vec3(1.),GS(.27,5.),wn):vec3(1.))*mix(.75,1.15,n2.r); fa=mix(fa,cGrass*.62,smoothstep(.45,.7,n3.r)*.75); al=mix(al,fa,ff*.92);
  // loose rock
  if(sc>0.){ vec3 sa=cScree*mix(.88,1.10,n1.r)*stc; sa*=mix(vec3(1.),mix(vec3(.55),vec3(.27,.33,.17),smoothstep(.45,.65,n2.g)*.8),smoothstep(uLv.x+60.,uLv.x-300.,p.y)); al=mix(al,sa,sc); gd=mix(gd,stg*1.1,sc); sAo=max(sAo,sc); }
  // --- solid rock
  float rl=smoothstep(uLv.y-160.,uLv.y+190.,p.y+(n2.r-.5)*260.); float th=mix(.98,.42,rl)+.28*smoothstep(uLv.x-60.,uLv.x-420.,p.y)-(n3.g-.45)*.5-(n2.g-.5)*.3; float rw=smoothstep(th-.10,th+.16,s)*(1.-sc*smoothstep(1.25,.95,s)); vec3 rn=N;
  gAo=1.; float rAo=mix(1.,sta,sAo); vis*=mix(1.,sts,sAo); if(rw>0.){ vec3 ra; float rh; rock(p,N,d,dx,dy,ra,rn,rh); float led=smoothstep(.5,.78,rn.y+(n3.r-.5)*.3)*uStyle.y*(1.-smoothstep(uLv.y-100.,uLv.y+250.,p.y)); float lowv=smoothstep(uLv.x+120.,uLv.x-260.,p.y); ra*=mix(vec3(1.),mix(vec3(.50,.52,.43),vec3(.22,.29,.13),smoothstep(.42,.62,n2.r*.6+n3.g*.4)),lowv*.8); ra=mix(ra,ga*.72,led); float ms=smoothstep(.45,.75,n2.r*.6+n3.r*.4+rn.y*.25)*uStyle.z; ra=mix(ra,ra*vec3(.62,.72,.36)*1.2+cGrass*.18,ms*.8); float bw=smoothstep(.1,.9,rw+(rh-.5)*.7*step(rw,.999)); al=mix(al,ra,bw); rw=bw; rAo=mix(rAo,gAo,bw); vis*=mix(1.,gSh,bw); }
  nr=normalize(mix(normalize(N+gd*(N.y)),rn,rw));
  // --- snow
  float sn=0.; if(p.y>uLv.z-500.){ float sh=uLv.z+(n1.r-.5)*520.+(n2.r-.5)*230.-(N.z*uSun.z+N.x*uSun.x)*-170.; sn=smoothstep(sh-60.,sh+130.,p.y)*smoothstep(1.45,.85,s+(ht-.5)*.5+(n3.g-.5)*.8)*smoothstep(.2,.62,nr.y+.12); vec3 sa=vec3(.86,.89,.93)*mix(.93,1.03,n3.r); al=mix(al,sa,sn); nr=normalize(mix(nr,normalize(N+vec3(n3.r-.5,0.,n3.b-.5)*.22+gd*.15),sn*.85)); rough=mix(rough,.55,sn); }
  // --- far forest seen as one canopy
  float fz=smoothstep(uTreeR*.72,uTreeR*.98,d+(n3.r-.5)*200.)*smoothstep(.2,.55,m.r)*(1.-sn*.7); if(fz>0.){ float c1=texture(uN2,u/62.).g,c2=texture(uN2,u/23.).r; vec3 fc=cForest*mix(.55,1.35,c1*.5+c2*.5)*mix(.8,1.2,n2.r); vec2 e=vec2(texture(uN2,u/62.+vec2(.012,0)).g-c1,texture(uN2,u/62.+vec2(0,.012)).g-c1); al=mix(al,fc,fz); nr=normalize(mix(nr,normalize(N*1.1+vec3(-e.x,.25,-e.y)*2.6),fz)); rw*=1.-fz; }
  // wet rock and stream beds
  float wet=smoothstep(.55,.9,m.b)*(1.-river)*step(.5,inN); al*=1.-.45*wet*(1.-sn); rough=mix(rough,.35,wet*rw);
  // --- roads
  if(rd<7.){ float e=fwidth(rd)+.02; float as=smoothstep(3.25+e,3.25-e,rd); float gr=smoothstep(4.9,3.6,rd+(n3.r-.5)*2.); al=mix(al,cScree*.62,gr*.8); vec3 ac=vec3(.105,.105,.108)*mix(.85,1.2,n3.r)*(wn>0.?mix(vec3(1.),GS(.6,4.),.35*wn):vec3(1.)); ac=mix(ac,ac*.72,smoothstep(.35,.1,abs(rd-1.6))*.5); float ln=smoothstep(.09+e,.09,abs(rd-2.95)); ac=mix(ac,vec3(.62),ln*sat(1.-e*1.5)*.85); al=mix(al,ac,as); nr=normalize(mix(nr,N,max(as,gr*.5))); rough=mix(rough,.7,as); }
  if(river>0.){ vec3 c=waterCol(p,V,d,1.1+n3.r,vis,nf.w); vec2 rf=u/vec2(5.,5.); float w=smoothstep(.55,.8,texture(uN2,rf*.6+uTime*vec2(.09,.0)).r); c=mix(c,vec3(.75)*(uSunC*.16*vis+sky(vec3(0,1,0),7.)*.6),w*.45); c=mix(c,vec3(.10,.17,.16)*(uSunC*.2*vis+sky(vec3(0,1,0),7.)),.35); al=al; if(river>.5){ gl_FragColor=vec4(applyAir(c,p),1.); return; } }
  // light
  float farTree=0.; if(inN>.5){ float f2=texture(uMask,(p.xz+uSun.xz/max(uSun.y,.2)*13.)/uHS.x+.5).r; float cs=uShOn>.5?smoothstep(420.,680.,d):1.; vis*=1.-.72*smoothstep(.25,.7,f2)*cs*(1.-fz)*(1.-smoothstep(.0,.6,ff)*0.); }
  rAo=mix(rAo,1.,max(sn*.8,fz)); float cav=mix(1.,.8,ff*(1.-fz))*rAo; float nl=max(dot(nr,uSun),0.); nl*=mix(1.,micro(nl,rAo),step(rAo,.999)); float gl=smoothstep(-.06,.12,dot(N,uSun)); vec3 am=ambient(nr)*nf.w; vec3 bounce=uSunC/PI*al*(1.-nf.w*.75)*.20*max(uSun.y,.2)*csh*rAo; 
  vec3 c=al*(uSunC/PI*nl*gl*vis+am*cav+bounce); if(sn>.01){ c+=al*uSunC/PI*vis*sn*.10*(1.-nl); float gt=step(.9965,hash12(floor(u*14.)))*(1.-smoothstep(10.,60.,d)); c+=uSunC*gt*sn*vis*.6; }
  vec3 H=normalize(V+uSun); float a2=rough*rough; a2*=a2; float nh=max(dot(nr,H),0.); float D=a2/(PI*pow(nh*nh*(a2-1.)+1.,2.)); c+=uSunC*D*nl*vis*.04*.25/(max(dot(nr,V),.0)*.6+.4)*mix(.35,1.,wet);
  if(ff>0.||m.r>.1){ float tr=pow(sat(dot(-V,uSun)),4.); c+=al*uSunC*tr*.12*vis*fz; }
  // lava: a dark crust that splits along glowing cracks on the low ground of a live volcano
  if(uLava>0.&&inN>.3){ float fl=smoothstep(.62,.30,s)*smoothstep(95.,210.,distance(p.xz,uLZ.zw)+(n2.r-.5)*60.)*smoothstep(uCultH+190.,uCultH+30.,p.y+(n1.g-.5)*220.)*(1.-sn); if(fl>.01){ float lc=clamp(log2(max(d,60.)/60.),0.,6.); vec2 q=u+(textureLod(uN2,u/700.,3.).rg-.5)*190.; float w1=textureLod(uN2,q/760.+uTime*.0001,max(2.2,lc*.8)).r,w2=textureLod(uN2,q/290.-uTime*.0002,max(1.8,lc)).g,w3=texture(uN2,q/41.).b; float cr=min(abs(w1-.5)*7.,abs(w2-.52)*5.+.05)+(w3-.5)*.07; float pool=smoothstep(.56,.66,textureLod(uN2,u/1500.+.2,3.).b); float hot=smoothstep(.20,.0,cr)+pool*(.35+.65*smoothstep(.60,.40,w2)); hot=min(hot,1.15); float crust=smoothstep(.15,.75,fl); vec3 bs=vec3(.026,.023,.024)*(.5+1.1*w3)*(uSunC/PI*nl*vis+am*1.2); float pu=.82+.18*sin(uTime*.8+w1*30.); vec3 g=mix(vec3(.75,.035,.0),vec3(1.,.30,.025),smoothstep(.25,.95,hot)); g=mix(g,vec3(1.,.62,.16),smoothstep(1.02,1.15,hot)*.6); float lm=dot(uSunC,vec3(.333))*.16+dot(ambient(vec3(0.,1.,0.)),vec3(.333))*.9+.10; c=mix(c,bs,crust*.95); c+=(g*hot*hot*1.9+vec3(1.,.10,.01)*smoothstep(.75,.0,cr)*.10)*pu*lm*crust; } }
  gl_FragColor=vec4(applyAir(c,p),1.); }`;

export class TerrainGfx {
  constructor(renderer, T, place, tex, q) {
    this.r = renderer; this.T = T; this.bounds = new Bounds(T); this.grid = 32; this.K = q.lod;
    const ft = (d, n) => { const t = new THREE.DataTexture(d, n, n, THREE.RedFormat, THREE.FloatType); t.minFilter = t.magFilter = CHIP.nofl ? THREE.NearestFilter : THREE.LinearFilter; t.needsUpdate = true; return t; };
    this.hn = ft(T.near, NEAR_N);
    const two = new Float32Array(FAR_N * FAR_N * 2); two.set(T.mid); two.set(T.far, FAR_N * FAR_N);
    this.hf = new THREE.DataArrayTexture(two, FAR_N, FAR_N, 2); Object.assign(this.hf, { format: THREE.RedFormat, type: THREE.FloatType, minFilter: CHIP.nofl ? THREE.NearestFilter : THREE.LinearFilter, magFilter: CHIP.nofl ? THREE.NearestFilter : THREE.LinearFilter, needsUpdate: true });
    G.uHN.value = this.hn; G.uHF.value = this.hf; G.uHS.value.set(T.E0, T.E1, T.E2, 0); G.uWater.value = T.water;
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: 4 };
    this.nn = new THREE.WebGLRenderTarget(NEAR_N, NEAR_N, o); this.nf = new THREE.WebGLArrayRenderTarget(FAR_N, FAR_N, 2, o); renderer.initRenderTarget(this.nn); renderer.initRenderTarget(this.nf);
    this.pre = pmat(PRE, { uLay: { value: 0 }, uExt: { value: new THREE.Vector2() } }, true);
    const g = new THREE.InstancedBufferGeometry(), N = this.grid, v = [], ix = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) v.push(i / N, j / N, 0);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; if ((i + j) & 1) ix.push(a, c, b, b, c, d); else ix.push(a, c, d, a, d, b); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix);
    this.nodes = new Float32Array(4 * 1600); this.attr = new THREE.InstancedBufferAttribute(this.nodes, 4); this.attr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aNode', this.attr); this.geo = g;
    this.uniforms = { uMask: { value: tex.mask }, uRoad: { value: tex.road }, uDisp: { value: q.disp }, uTreeR: { value: 2500 }, uFields: { value: place.fields }, uCultH: { value: place.cultH }, uHc: { value: 0 }, uMf: { value: Math.min(0.97, 0.5 + 1.42 / q.lod) }, uLZ: { value: new THREE.Vector4(T.meta.ex[0], T.meta.ex[2], T.meta.lz[0], T.meta.lz[2]) },
      uLv: { value: new THREE.Vector4(...place.levels) }, uStyle: { value: new THREE.Vector4(...place.style) } };
    for (const k of ['cRock', 'cRock2', 'cStain', 'cGrass', 'cGrass2', 'cScree', 'cForest', 'cSoil']) this.uniforms[k] = { value: new THREE.Color().setRGB(...place[k]) };
    this.mat = mat(VS, FS, this.uniforms, { defines: { GRID: N.toFixed(1), ...(q.lq ? { LQ: 1 } : { POM: q.pom, POMS: q.poms, POMD: '3.4' }) } });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10;
    this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.box = new THREE.Box3(); this.mm = [0, 0];
    this.range = []; for (let l = 0; l < 12; l++) this.range.push(32 * this.K * 2 ** l);
  }
  async precompute(tick) {
    const u = this.pre.uniforms, T = this.T; const run = async (rt, lay, ext, n, target) => {
      u.uLay.value = lay; u.uExt.value.set(ext, ext / n); const K = 6, W = Math.ceil(n / K); rt.texture.generateMipmaps = false; rt.scissorTest = true;
      for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { if (i === K - 1 && j === K - 1 && target >= 0) rt.texture.generateMipmaps = true; rt.scissor.set(i * W, j * W, W, W); pass(this.r, this.pre, rt, Math.max(0, lay - 1)); if (tick && i % 3 === 2) await tick(); }
    };
    await run(this.nn, 0, T.E0, NEAR_N, 1); await run(this.nf, 1, T.E1, FAR_N, -1); await run(this.nf, 2, T.E2, FAR_N, 1);
    G.uNN.value = this.nn.texture; G.uNF.value = this.nf.texture; this.r.setRenderTarget(null);
  }
  update(cam) {
    this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.pm);
    this.n = 0; const e = cam.matrixWorld.elements; this.ex = e[12]; this.ey = e[13]; this.ez = e[14];
    this.hc = this.uniforms.uHc.value = Math.max(0, this.ey - this.T.h(this.ex, this.ez)) * 0.8; const L = 11, S = 65536; this.sel(-S / 2, -S / 2, S, L);
    this.geo.instanceCount = this.n; this.attr.needsUpdate = true; this.attr.clearUpdateRanges(); this.attr.addUpdateRange(0, this.n * 4);
  }
  hit(b, r) { const p = b, dx = Math.max(p.min.x - this.ex, 0, this.ex - p.max.x), dy = this.hc, dz = Math.max(p.min.z - this.ez, 0, this.ez - p.max.z); return dx * dx + dy * dy + dz * dz < r * r; }
  sel(x, z, s, l) {
    this.bounds.query(x, z, s, this.mm); const b = this.box; b.min.set(x, this.mm[0], z); b.max.set(x + s, Math.max(this.mm[1], this.T.water), z + s);
    if (!this.fr.intersectsBox(b)) return;
    if (l > 0 && this.hit(b, this.range[l - 1])) { const h = s / 2; this.sel(x, z, h, l - 1); this.sel(x + h, z, h, l - 1); this.sel(x, z + h, h, l - 1); this.sel(x + h, z + h, h, l - 1); return; }
    if (this.n < 1600) { const k = this.n++ * 4, a = this.nodes; a[k] = x; a[k + 1] = z; a[k + 2] = s; a[k + 3] = this.range[l]; }
  }
  dispose() { this.hn.dispose(); this.hf.dispose(); this.nn.dispose(); this.nf.dispose(); this.geo.dispose(); this.mat.dispose(); }
}
