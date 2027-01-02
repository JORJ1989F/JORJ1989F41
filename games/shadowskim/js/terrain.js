// The ground: height maps, baked sun shadows, level-of-detail mesh, and all rock, grass, scree, snow and water shading.
import * as THREE from '../lib/three.module.min.js';
import { G, TEXLIB, CHIP, mat, pass, pmat } from './gl.js';
import { NEAR_N, FAR_N, Bounds } from './world.js';
import { Horizon } from './horizon.js';

const PRE = /* glsl */`
varying vec2 vUv; uniform float uLay; uniform vec2 uExt;
float hq(vec2 p){ float e=max(abs(p.x),abs(p.y)); if(uLay<.5&&e<uHS.x*.49)return tl(uOcc,p/uHS.x+.5,2048.); if(uLay<1.5&&e<uHS.y*.49)return tla(uHF,p/uHS.y+.5,0.,1024.); return tla(uHF,p/uHS.z+.5,1.,1024.); }
void main(){ vec2 p=(vUv-.5)*uExt.x; float s=uExt.y; float h=uLay<.5?bs(uHN,vUv,2048.):bsa(uHF,vUv,uLay-1.,1024.);
  float a=uLay<.5?bs(uHN,vUv+vec2(1./2048.,0),2048.)-bs(uHN,vUv-vec2(1./2048.,0),2048.):bsa(uHF,vUv+vec2(1./1024.,0),uLay-1.,1024.)-bsa(uHF,vUv-vec2(1./1024.,0),uLay-1.,1024.);
  float b=uLay<.5?bs(uHN,vUv+vec2(0,1./2048.),2048.)-bs(uHN,vUv-vec2(0,1./2048.),2048.):bsa(uHF,vUv+vec2(0,1./1024.),uLay-1.,1024.)-bsa(uHF,vUv-vec2(0,1./1024.),uLay-1.,1024.);
  vec3 n=normalize(vec3(-a/(2.*s),1.,-b/(2.*s))); h=max(h,wl(p));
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
  vec3 Ng=cross(dx,dy); float gl=length(Ng); Ng=gl>1e-12?Ng/gl:N; if(dot(Ng,N)<0.)Ng=-Ng; vec3 rg=texture(uN2,vec2(p.x+p.z,p.y*1.2)/21.).rgb*.6+texture(uN2,vec2(p.x-p.z,p.y)/6.1).gbr*.4-.5; vec3 w=pow(abs(normalize(mix(N,Ng,.55)+rg*vec3(.95,.35,.95))),vec3(5.)); /* ragged joins between the three projections, not straight ones along the mesh */ w.y*=1.3; w/=w.x+w.y+w.z; vec4 big=texture(uN2,p.xz/610.); float bl=textureLod(uN2,p.xz/1900.,5.).r; vec3 q=p; q.y+=p.x*.07-p.z*.04;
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
  // stains and streaks: only the readings that count here are taken
  bool fa_=fw.x>.002,fb_=fw.y>.002;
  #define FACE(sx,sy,c) ((fa_?fw.x*texture(uN2,vec2(p.z/sx,p.y/sy)).c:0.)+(fb_?fw.y*texture(uN2,vec2(p.x/sx+.4,p.y/sy)).c:0.))
  #define FAR2(A,B) (wf<=0.?A:wf>=1.?B:mix(A,B,wf))
  float bd=textureLod(uN2,vec2(bl*.7,q.y/210.),1.).r; vec3 c=mix(cRock,cRock2,smoothstep(.3,.7,bd*.6+big.g*.45)); float steep=1.-smoothstep(.55,.85,N.y);
  if(uStyle.x*steep>.001){ float sn=FACE(230.,330.,r)*.6; if(sn>.1){ sn+=FAR2(FACE(47.,160.,r),FACE(790.,1300.,b))*.4; c=mix(c,cStain,uStyle.x*steep*smoothstep(.5,.72,sn)); } } c*=mix(vec3(.94,.98,1.05),vec3(1.07,1.,.90),clamp(wr,0.,1.));
  if(uStyle.w*steep>.001){ float dk=FAR2(FACE(61.,900.,r),FACE(870.,5200.,r))*.55; if(dk>.07){ dk+=FAR2(FACE(13.,420.,r),FACE(310.,2900.,g))*.45; c*=1.-uStyle.w*steep*smoothstep(.52,.74,dk)*.55; } }
  al=c*tn*mic*mix(1.,.74,wf); }

// loose stones: colour, slope and shade of a bed of rubble, seen with real depth
void stones(vec3 p,vec3 N,float d,vec3 dx,vec3 dy,out vec3 c,out vec3 g,out float ao,out float sh){ vec2 u=p.xz; vec2 a=dx.xz,b=dy.xz; float s=.0417; sh=1.; float pn=texture(uN2,u/330.+.6).b*6.; float pi=floor(pn),pf=smoothstep(.44,.56,fract(pn)); vec2 o1=fract(vec2(.37,.61)*pi),o2=fract(vec2(.37,.61)*(pi+1.));
  #ifdef POM
  float rf=1.-smoothstep(130.,300.,d); if(rf>.01){ vec3 V=normalize(uEye-p); vec2 od=pf>.5?o2:o1; float nv=max(dot(V,N),.2); vec3 sv=-(V-N*dot(V,N))/nv; float D=.85*rf,lo=log2(max(max(length(a),length(b))*s*2048.,1.));
    #define SH(P) textureLod(uRN,vec3((P)*s+od,2.),lo).z
    float t=0.,t0=0.,h1=1.-SH(u),h0=h1; for(int i=1;i<=10;i++){ if(t>=h1)break; t0=t; h0=h1; t=float(i)*.1; h1=1.-SH(u+sv.xz*(D*t)); } float e0=h0-t0,e1=t-h1; t=mix(t0,t,sat(e0/max(e0+e1,1e-4))); u+=sv.xz*(D*t);
    float sl=dot(uSun,N); if(sl>.02&&d<220.){ vec3 ss=(uSun-N*sl)/max(sl,.16); float oc=0.; for(int i=1;i<=4;i++){ float w=float(i)*.25; w*=w; oc=max(oc,(t-w*.8-1.+SH(u+ss.xz*(D*w*.8)))/(.05+w*.3)); } sh=1.-sat(oc*1.6)*rf*(1.-smoothstep(150.,220.,d)); } }
  #endif
  vec3 q,n; if(pf<=0.||pf>=1.){ vec2 o=u*s+(pf<=0.?o1:o2); q=rk(uRC,o,2.,a*s,b*s).rgb; n=rk(uRN,o,2.,a*s,b*s).rgb; } else { q=mix(rk(uRC,u*s+o1,2.,a*s,b*s).rgb,rk(uRC,u*s+o2,2.,a*s,b*s).rgb,pf); n=mix(rk(uRN,u*s+o1,2.,a*s,b*s).rgb,rk(uRN,u*s+o2,2.,a*s,b*s).rgb,pf); } c=vec3(q.r*2.)*mix(vec3(.95,.99,1.04),vec3(1.06,1.,.92),q.b); ao=q.g; g=vec3(n.x*2.-1.,0.,n.y*2.-1.);
  float wm=1.-smoothstep(300.,900.,d); { vec3 k=rk(uRC,u*.0093+.4,1.,a*.0093,b*.0093).rgb; c*=mix(1.,k.r*2.,.35); } float wn=1.-smoothstep(18.,70.,d); if(wn>0.){ float z=.21; vec3 e=rk(uRC,u*z+.3,2.,a*z,b*z).rgb,f=rk(uRN,u*z+.3,2.,a*z,b*z).rgb; c*=mix(1.,e.r*2.,.7*wn); g+=vec3(f.x*2.-1.,0.,f.y*2.-1.)*.7*wn; ao*=mix(1.,e.g,.5*wn); } }
float micro(float nl,float ao){ return mix(.3,1.,smoothstep(.0,.8,nl*.9+1.5*ao*ao-.2)); }`;

const VS = /* glsl */`
attribute vec4 aNode; varying vec3 vP; varying float vD; ${'' /* grid position in xy */}
uniform sampler2DArray uNrm,uRN; uniform float uDisp; uniform vec4 uLZ; uniform float uHc,uMf;
void main(){ vec2 g=position.xy; vec2 p=aNode.xy+g*aNode.z; float d=length(vec3(p.x-uEye.x,uHc,p.y-uEye.z)); float k=sat((d/aNode.w-uMf)/(1.-uMf));
  vec2 f=fract(g*GRID*.5)*2./GRID; p-=f*aNode.z*k; float y=ground(p); vec3 P=vec3(p.x,y,p.y); float wl_=wl(p); d=distance(uEye,vec3(p.x,max(y,wl_),p.y));
  if(d<760.&&uDisp>0.&&y>wl_){ vec4 a=infoL(p); vec3 N=normalize(vec3(a.x,sqrt(max(1.-a.x*a.x-a.y*a.y,.0004)),a.y)); float s=length(N.xz)/N.y; float rk=smoothstep(.75,1.35,s); if(rk>0.){ vec3 w=pow(abs(N),vec3(3.)); w/=w.x+w.y+w.z; vec3 q=P; q.y+=P.x*.07-P.z*.04; float sm=aNode.z/GRID*(1.+k)*max(1.,s*1.1); float L=clamp(log2(sm*14.),1.,10.); float pn=textureLod(uN2,vec2(P.x+P.z,P.y*1.3)/410.,0.).r*7.; vec2 o1=fract(vec2(.37,.61)*floor(pn)),o2=fract(vec2(.37,.61)*(floor(pn)+1.)); float pf=smoothstep(.35,.65,fract(pn));
      #define DH(u,l) mix(textureLod(uRN,vec3((u)*.0137+o1,l),L).z,textureLod(uRN,vec3((u)*.0137+o2,l),L).z,pf)
      float h=w.x*DH(q.zy,0.)+w.z*DH(q.xy+27.,0.)+w.y*DH(p,1.); P+=N*(h-.60)*6.*rk*uDisp*smoothstep(760.,420.,d)*smoothstep(5.,26.,distance(p,uLZ.xy))*smoothstep(9.,3.5,sm); } }
  P.y=max(P.y,wl_); vP=P; vD=d; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`;

// Grounds that are not grass and rock: 1 city, 2 sand, 3 moon dust, 4 cracked salt or ice, 5 concrete, 6 paving, 7 flooded terraces, 8 coloured bands
const SPECIAL = /* glsl */`
uniform vec4 uCity,uCity2; uniform vec3 uBand[5];
#if SPEC==1
float glow(float x){ return exp(-x*x); }
void special(vec3 p,vec3 V,vec3 N,float d,vec4 n1,vec4 n2,vec4 n3,float sw,float s,float rw,float sn,inout vec3 al,inout vec3 nr,inout float rough,inout float ao,inout float vis,inout vec3 em){
  float w=smoothstep(.03,.22,sw),park=smoothstep(.78,.70,sw); vec2 q=mat2(uCity2.x,-uCity2.y,uCity2.y,uCity2.x)*p.xz; vec2 cs=uCity.xy,h=(cs-uCity.z)*.5; vec2 id=floor(q/cs),f=(fract(q/cs)-.5)*cs,a=abs(f); vec2 fw=fwidth(q)+1e-4; float e=max(fw.x,fw.y); float in_=max(a.x-h.x,a.y-h.y); bool sx=a.x>h.x,sz=a.y>h.y;
  vec3 L=ambient(vec3(0.,1.,0.)); float DU=sat(uNight+smoothstep(.20,.05,uSun.y)*.75),EL=uNight>.5?1.:dot(L,vec3(.333))*2.4;
  vec3 pv=mix(vec3(.30,.29,.28),vec3(.22,.215,.21),n2.r)*mix(.9,1.08,step(.5,fract(q.x/3.))==step(.5,fract(q.y/3.))?1.:0.); pv*=1.-.25*smoothstep(.5,.8,n3.g); vec3 as=vec3(.060,.061,.065)*mix(.75,1.35,n3.r)*mix(.85,1.15,n2.g); vec3 c;
  if(in_<0.){ float ed=-in_; float walk=smoothstep(5.2+e,5.2-e,ed); vec3 yard=mix(vec3(.12,.118,.114),vec3(.19,.18,.17),n2.g); vec3 g=al; float pa=smoothstep(1.7+e,1.7,abs(abs(f.x*.8+f.y*.6)-6.+9.*(n2.r-.5))); g=mix(g,vec3(.34,.30,.24),pa*.9); c=mix(mix(yard,g,park),pv,walk); float cu=smoothstep(.35+e,.35,ed); c=mix(c,vec3(.36),cu*.6); }
  else { c=as; bool cross_=sx&&sz; float st=sx?cs.x*.5-a.x:cs.y*.5-a.y,lo=sx?q.y:q.x,sd=sx?sign(-f.x*(1.)):sign(f.y),W=uCity.z*.5; float side=sx?(fract(q.x/cs.x)<.5?1.:-1.):(fract(q.y/cs.y)<.5?-1.:1.); if(!cross_){ float en=sx?h.y-a.y:h.x-a.x; float cw=step(1.5,en)*step(en,5.)*step(.5,fract(st/1.1))*step(st,W-.6); float dl=smoothstep(.10+e,.10,abs(st-W*.5))*step(.5,fract(lo/8.))*step(6.,en); float cl=smoothstep(.10+e,.10,abs(st-.22))*step(6.,en); float sl=step(5.6,en)*step(en,6.2)*step(st,W-.4); float mk=max(max(cw*.8,dl),max(cl,sl*.8)); mk=mix(mk,.10,smoothstep(.4,1.6,e)); c=mix(c,mix(vec3(.62),vec3(.60,.42,.08),step(cl,mk)*step(mk,cl)*step(.5,cl)),mk*.75);
      // traffic, drawn on the road
      float ln=st<W*.5?W*.25:W*.72; float lane=st<W*.5?0.:1.; float rid=hash12((sx?vec2(floor(q.x/cs.x+.5),1.):vec2(floor(q.y/cs.y+.5),2.))+lane*7.+side*3.); float sp=side*mix(7.,14.,rid); float x=lo-uTime*sp,gap=17.; float k=floor(x/gap); float hr=hash12(vec2(k,rid*91.)); float cx=(fract(x/gap)-.5)*gap+(hr-.5)*7.; if(hr<.62){ vec2 b=vec2(abs(st-ln)-.95,abs(cx)-2.25); float cb=max(b.x,b.y); float sh=smoothstep(.55+e,0.,cb); c*=1.-.55*sh; float car=smoothstep(e,-e,cb); float h2=hash12(vec2(k+5.,rid*37.)); vec3 cc=h2<.25?vec3(.65):h2<.45?vec3(.03):h2<.6?vec3(.22,.23,.25):h2<.72?vec3(.45,.03,.03):h2<.84?vec3(.04,.12,.32):vec3(.60,.40,.03); float gls=step(abs(cx*side+.2),1.35)*step(.85,abs(cx*side+.2)); cc=mix(cc,vec3(.02,.025,.03),gls*step(b.x,-.12)); c=mix(c,cc,car); if(DU>0.){ float fr=cx*side; em+=(vec3(1.,.93,.78)*(glow((fr-2.2)*1.6)*1.6+smoothstep(0.,3.,fr-2.)*exp(-(fr-2.)*.16)*.35*step(2.,fr))+vec3(1.,.03,.01)*glow((fr+2.3)*2.)*1.2)*glow((st-ln)*.8)*DU*EL*w; } } } else { float cc=max(abs(cs.x*.5-a.x),abs(cs.y*.5-a.y)); c*=1.; } }
  { float fr=smoothstep(.10,.45,e/uCity.z); vec3 av=mix(vec3(.10,.098,.096),vec3(.24,.225,.205),smoothstep(.2,.8,n2.g*.6+n3.r*.4)); av=mix(av,al,park*.8); av=mix(av,vec3(.05,.075,.028),smoothstep(.55,.75,n2.r)*.5); c=mix(c,av,fr); }
  // street lamps make warm pools along the kerbs
  if(DU>0.){ float lo=sx?q.y:sz?q.x:(h.x-a.x<h.y-a.y?q.y:q.x); float k=abs(in_-1.); float pool=glow((fract(lo/26.)-.5)*2.6)*glow(k*.16); pool=mix(pool,.42*glow(k*.12),smoothstep(3.,12.,e)); em+=(c+.02)*vec3(1.,.60,.24)*pool*DU*EL*3.2*w*(1.-.0*park); }
  w*=1.-sn; al=mix(al,c,w); nr=normalize(mix(nr,N,w*(1.-park*step(in_,-5.2)))); rough=mix(rough,in_>0.?.55:.8,w); ao=mix(ao,1.,w); }
#elif SPEC==2
void special(vec3 p,vec3 V,vec3 N,float d,vec4 n1,vec4 n2,vec4 n3,float sw,float s,float rw,float sn,inout vec3 al,inout vec3 nr,inout float rough,inout float ao,inout float vis,inout vec3 em){
  float w=sw*(1.-rw)*(1.-sn); vec2 u=p.xz; vec3 c=mix(cGrass,cGrass2,smoothstep(.25,.75,n1.g*.6+n2.r*.4)); c*=mix(.93,1.06,n3.r); vec2 g=vec2(0); vec2 wd=normalize(vec2(.8,.6)); float l1=1.-smoothstep(18.,70.,d),l2=1.-smoothstep(120.,520.,d),l3=1.-smoothstep(900.,3500.,d); float a=dot(u,wd),b=dot(u,vec2(-wd.y,wd.x));
  if(l1>0.){ float q=a*13.+n3.g*9.+sin(b*1.1+n3.r*6.)*1.6; g+=wd*cos(q)*.30*l1; c*=1.+.07*sin(q)*l1; } if(l2>0.){ float q=a*1.55+n2.g*14.+sin(b*.21+n3.b*3.)*1.4; g+=wd*cos(q)*.13*l2; c*=1.+.03*sin(q+1.)*l2; } if(l3>0.){ float q=a*.21+n1.r*17.+sin(b*.03)*2.; g+=wd*cos(q)*.07*l3; } g*=mix(1.,.3,smoothstep(.35,.6,s)); al=mix(al,c,w); nr=normalize(mix(nr,normalize(N+vec3(g.x,0.,g.y)),w)); rough=mix(rough,.8,w); ao=mix(ao,1.,w); float gt=step(.9975,hash12(floor(u*22.)))*l1; em+=uSunC*gt*vis*.35*w; }
#elif SPEC==3
void crat(vec2 u,float S,float k,inout vec2 g,inout float c){ vec2 q=u/S,i=floor(q),f=fract(q); for(int y=0;y<2;y++)for(int x=0;x<2;x++){ vec2 o=vec2(x,y)-step(f,vec2(.5)); vec2 j=i+o; float h=hash12(j+S); if(h<.45)continue; vec2 v=f-o-(.5+.35*(vec2(hash12(j+3.),hash12(j+7.))-.5)); float R=.10+.26*pow(hash12(j+11.),2.),r=length(v)/R; if(r>1.8)continue; float sl=r<1.?r*1.5*smoothstep(1.,.85,r)-smoothstep(.85,1.,r)*.2:-.9*exp(-(r-1.)*4.); g-=normalize(v+1e-5)*sl*k; c*=1.+(r<1.?-.10:.10*exp(-(r-1.)*3.))*k; } }
void special(vec3 p,vec3 V,vec3 N,float d,vec4 n1,vec4 n2,vec4 n3,float sw,float s,float rw,float sn,inout vec3 al,inout vec3 nr,inout float rough,inout float ao,inout float vis,inout vec3 em){
  float w=sw*(1.-rw)*(1.-sn); vec2 u=p.xz,g=vec2(0); float c=1.; float l1=1.-smoothstep(900.,3600.,d),l2=1.-smoothstep(250.,900.,d),l3=1.-smoothstep(60.,240.,d),l4=1.-smoothstep(16.,60.,d); if(l1>0.)crat(u,96.,.55*l1,g,c); if(l2>0.)crat(u+40.,31.,.55*l2,g,c); if(l3>0.)crat(u+9.,9.3,.6*l3,g,c); if(l4>0.)crat(u+3.,2.7,.6*l4,g,c); vec3 k=mix(cGrass,cGrass2,smoothstep(.3,.72,n1.g*.55+n2.r*.45))*c*mix(.88,1.10,n3.r); if(l3>0.){ vec3 t=texture(uAlb,vec3(u*.33,1.)).rgb*2.; k*=mix(vec3(1.),t,.5*l3); vec2 m=texture(uNrm,vec3(u*.33,1.)).rg*2.-1.; g+=m*.6*l3; } al=mix(al,k,w); nr=normalize(mix(nr,normalize(N+vec3(g.x,0.,g.y)),w)); ao=mix(ao,1.,w); rough=1.; }
#elif SPEC==4
void special(vec3 p,vec3 V,vec3 N,float d,vec4 n1,vec4 n2,vec4 n3,float sw,float s,float rw,float sn,inout vec3 al,inout vec3 nr,inout float rough,inout float ao,inout float vis,inout vec3 em){
  float w=sw*(1.-rw)*(1.-sn); vec2 u=p.xz; vec3 c=mix(cGrass,cGrass2,smoothstep(.25,.75,n1.g*.6+n2.r*.4))*mix(1.06,1.14,n3.r); vec2 g=vec2(0); for(int L=0;L<2;L++){ float S=L==0?uCity.x:uCity.x*7.; float lf=1.-smoothstep(S*18.,S*70.,d); if(lf<=0.)continue; vec2 q=(u+(n3.rg-.5)*S*.7)/S,i=floor(q),f=fract(q); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); vec2 r=o+vec2(hash12(i+o),hash12(i+o+17.))-f; float e=dot(r,r); if(e<a){b=a;a=e;}else if(e<b)b=e; } float ed=sqrt(b)-sqrt(a); float r=smoothstep(.13,.0,ed)*lf; c=mix(c,cSoil,r*uCity.y*(L==0?1.:.7)); c*=1.+.10*(hash12(vec2(a,b))-.5)*0.; } float wet=smoothstep(.52,.72,n1.r*.6+n2.g*.4)*uCity.z; vec3 N2=normalize(N+vec3(n3.r-.5,0.,n3.g-.5)*.02); vec3 R=reflect(-V,N2); float F=.03+.97*pow(1.-max(dot(N2,V),0.),5.); al=mix(al,c,w); al=mix(al,al*.55,wet*w); em+=sky(normalize(vec3(R.x,abs(R.y)+.01,R.z)),1.5)*F*wet*w; nr=normalize(mix(nr,N,w*.8)); rough=mix(rough,.6,w); ao=mix(ao,1.,w); }
#elif SPEC==5
void special(vec3 p,vec3 V,vec3 N,float d,vec4 n1,vec4 n2,vec4 n3,float sw,float s,float rw,float sn,inout vec3 al,inout vec3 nr,inout float rough,inout float ao,inout float vis,inout vec3 em){
  float w=sw*(1.-sn)*(1.-rw); vec2 u=p.xz; float P=max(uCity.x,1.); vec2 f=abs(fract(u/P)-.5)*P; float e=max(fwidth(u.x),fwidth(u.y)); float jo=smoothstep(P*.5-.10-e,P*.5-.03,max(f.x,f.y))*(1.-smoothstep(.3,1.5,e)); vec3 c=cGrass*mix(.80,1.14,hash12(floor(u/P)+.5))*mix(.82,1.10,n2.r)*mix(.90,1.08,n3.g); c*=1.-.45*jo; c=mix(c,vec3(.05),smoothstep(.62,.80,n2.g)*.45); al=mix(al,c,w); nr=normalize(mix(nr,N,w)); rough=mix(rough,.65,w); ao=mix(ao,1.,w); }
#elif SPEC==6
void special(vec3 p,vec3 V,vec3 N,float d,vec4 n1,vec4 n2,vec4 n3,float sw,float s,float rw,float sn,inout vec3 al,inout vec3 nr,inout float rough,inout float ao,inout float vis,inout vec3 em){
  float w=smoothstep(.15,.6,sw+(n3.r-.5)*.4)*(1.-sn)*(1.-rw); vec2 u=p.xz; float P=max(uCity.x,1.); vec2 q=u/vec2(P*1.6,P); q.x+=.5*mod(floor(q.y),2.)+hash12(vec2(floor(q.y)))*.3; vec2 f=fract(q); float e=max(fwidth(q.x),fwidth(q.y)); float jo=max(smoothstep(.05+e*.5,.0,min(f.y,1.-f.y)),smoothstep(.035+e*.5,.0,min(f.x,1.-f.x)))*(1.-smoothstep(.2,.8,e)); vec3 c=cScree*mix(.78,1.18,mix(hash12(floor(q)),.5,smoothstep(.2,.8,e)))*mix(.85,1.1,n2.r)*mix(.9,1.08,n3.g); c=mix(c,cSoil,jo*.8); c=mix(c,cGrass*.8,smoothstep(.60,.78,n2.g+jo*.12)*.6); al=mix(al,c,w); nr=normalize(mix(nr,N,w*.8)); ao=mix(ao,1.,w); }
#elif SPEC==7
void special(vec3 p,vec3 V,vec3 N,float d,vec4 n1,vec4 n2,vec4 n3,float sw,float s,float rw,float sn,inout vec3 al,inout vec3 nr,inout float rough,inout float ao,inout float vis,inout vec3 em){
  float flat_=smoothstep(.16,.07,s)*sw*(1.-sn); float k=floor(p.y/uCity.x+.5); float h=hash12(vec2(k,floor(n1.r*9.))); float w=flat_*step(h,uCity.y); vec3 crop=mix(vec3(.06,.13,.022),vec3(.17,.20,.04),hash12(vec2(k,4.)+floor(n1.g*7.))); al=mix(al,crop*mix(.8,1.2,n3.r),flat_*.85); al=mix(al,cSoil*.9,smoothstep(.12,.35,s)*smoothstep(.9,.5,s)*sw*.6*(1.-rw)); vec3 N2=normalize(vec3((n3.r-.5)*.015,1.,(n3.g-.5)*.015)); vec3 R=reflect(-V,N2); float F=.03+.97*pow(1.-max(dot(N2,V),0.),5.); al=mix(al,vec3(.035,.045,.035),w*.9); nr=normalize(mix(nr,N2,w)); em+=(sky(normalize(vec3(R.x,abs(R.y)+.01,R.z)),1.)*F*(.9)+uSunC*vis*pow(max(dot(R,uSun),0.),1400.)*3.)*w; rough=mix(rough,.4,w); }
#elif SPEC==8
void special(vec3 p,vec3 V,vec3 N,float d,vec4 n1,vec4 n2,vec4 n3,float sw,float s,float rw,float sn,inout vec3 al,inout vec3 nr,inout float rough,inout float ao,inout float vis,inout vec3 em){
  float y=(p.y+(n1.r-.5)*uCity.y+(n2.r-.5)*uCity.y*.35+(n3.g-.5)*uCity.y*.06+p.x*.03)/uCity.x; float k=floor(y),f=y-k; int a=int(mod(k,5.)),b=int(mod(k+1.,5.)); vec3 c=mix(uBand[a],uBand[b],smoothstep(.72,1.,f)); float th=fract(y*6.3+n2.g*.5); c*=mix(.86,1.10,smoothstep(.2,.8,abs(th-.5)*2.)); float lu=dot(al,vec3(.333))/max(dot(mix(cGrass,cRock,rw),vec3(.333)),.02); al=mix(al,c*clamp(lu,.35,1.7),sw*(1.-sn)); }
#endif
`;
const FS = ROCK + /* glsl */`
varying vec3 vP; varying float vD; uniform sampler2D uMask,uRoad; uniform vec3 cGrass,cGrass2,cScree,cForest,cSoil; uniform vec4 uLv; uniform float uTreeR,uFields,uCultH,uLava,uFarW; uniform vec4 uLZ;
// water: long swells that run with the wind, chop on top, white crests when it blows, and a seabed that shows through the shallows
float swl(vec2 q,float t,float l){ return textureLod(uN2,vec2(q.x/46.-t*.030,q.y/118.),l).r*.55+textureLod(uN2,vec2(q.x/19.-t*.052,q.y/43.+.3),l).g*.30+textureLod(uN2,vec2(q.x/8.3-t*.08,q.y/15.+.7),l).b*.15; }
vec3 waterCol(vec3 p,vec3 V,float d,float depth,float vis,float sv){ vec2 u=p.xz; float t=uTime; vec2 n=vec2(0); n+=(texture(uN2,u/23.+t*vec2(.013,.021)).rb-.5)*.42; n+=(texture(uN2,u/71.-t*vec2(.008,.004)).br-.5)*.42; n+=(texture(uN2,u.yx/7.3+t*vec2(.05,.03)).rb-.5)*.45*(1.-smoothstep(60.,400.,d)); n+=(texture(uN2,u/2.7-t*vec2(.06,-.05)).rg-.5)*.35*(1.-smoothstep(14.,70.,d)); n+=(texture(uN2,u/310.+t*.001).rg-.5)*.25;
  float ws=length(uWind),open_=smoothstep(3.5,16.,depth)*step(3.,ws); vec2 wd=ws>.01?uWind/ws:vec2(.8,.6); float cap=0.; float near_w=1.-smoothstep(700.,2600.,d); if(open_*near_w>.01){ vec2 q=vec2(dot(u,wd),dot(u,vec2(-wd.y,wd.x))); q.x+=(textureLod(uN2,u/1300.,4.).r-.5)*70.; float l=max(0.,log2(d/260.)+1.),e=1.1+d*.004; float h0=swl(q,t,l),h1=swl(q+vec2(e,0.),t,l); n+=wd*clamp((h0-h1)/e,-1.,1.)*5.5*open_*near_w; float cr=smoothstep(.615,.70,h0)*smoothstep(3.5,9.,ws); cap=cr*smoothstep(.42,.66,texture(uN2,u/5.1+wd*t*.09).g*.6+texture(uN2,u/1.9).r*.4)*open_*near_w; }
  float str=mix(.19,.05,smoothstep(100.,2500.,d)); vec3 N=normalize(vec3(n.x*str,1.,n.y*str)); vec3 R=reflect(-V,N); R.y=abs(R.y)+.004; R=normalize(R); float F=.02+.98*pow(1.-max(dot(N,V),0.),5.); F=mix(F,F*.82,smoothstep(200.,3000.,d));
  vec3 rf=sky(R,2.); // the mountains mirrored in the water
  float q=6.; bool hit=false; for(int i=0;i<26;i++){ vec3 h=p+R*q; float g=occQ(h.xz); if(g>h.y){hit=true;break;} q+=max(5.,q*.17); if(h.y>4600.)break; }
  if(hit){ vec3 h=p+R*q; vec4 a=infoL(h.xz); vec3 Nn=normalize(vec3(a.x,sqrt(max(1.-a.x*a.x-a.y*a.y,.01)),a.y)); vec4 m=textureLod(uMask,h.xz/uHS.x+.5,2.); vec3 c=mix(mix(cGrass,cRock,smoothstep(.8,1.3,length(Nn.xz)/Nn.y)),cForest,m.r); float lt=max(dot(Nn,uSun),0.)*smoothstep(3.,-3.,a.z); c=c*(uSunC/PI*lt+sky(vec3(0,1,0),7.)*.7*a.w); if(occQ(h.xz)>groundQ(h.xz)+2.){ vec3 L_=ambient(vec3(0.,1.,0.)); c=mix(vec3(.30,.31,.32),cRock,.4)*(uSunC*.10+L_*.9); float du=sat(uNight+smoothstep(.20,.05,uSun.y)*.7); c+=vec3(1.,.70,.40)*du*(uNight>.5?.5:dot(L_,vec3(.8)))*step(.62,hash12(floor(vec2(h.x+h.z,h.y)/vec2(5.,4.)))); } rf=applyAir(c,h); }
  vec3 L_=uSunC/PI*vis*max(uSun.y,.05)+sky(vec3(0,1,0),7.)*.9; vec3 bed=mix(cScree,cSoil,.35)*mix(.75,1.2,texture(uN2,u/27.).g)*(1.+.55*smoothstep(.62,.78,texture(uN2,u/6.+t*.03).r+texture(uN2,u/4.3-t*.04).g-.5)*vis*exp(-depth*.35)); float path=depth*(1.+.6/max(V.y,.25)); vec3 k_=vec3(.46,.085,.062); vec3 body=bed*L_*exp(-k_*path*1.15)*.9+vec3(.010,.052,.066)*L_*(1.-exp(-k_*path*.9))*.55;
  float sp=pow(max(dot(normalize(V+uSun),N),0.),mix(420.,90.,smoothstep(100.,3000.,d))); vec3 c=mix(body,rf,F)+uSunC*sp*vis*mix(2.6,.8,smoothstep(100.,3000.,d))*F*6.;
  // foam: crests out at sea, and lines of surf that roll up the beach
  float sf=0.; if(depth<5.&&d<1800.){ float q=depth+(texture(uN2,u/33.).r-.5)*2.2; float ph=q*1.7+t*.55+texture(uN2,u/90.).g*7.; float li=pow(.5+.5*sin(ph),7.)*smoothstep(4.6,.6,q); float br=texture(uN2,u/7.5+t*vec2(.010,-.014)).r*.55+texture(uN2,u/2.3-t*.02).g*.45; sf=max(li*smoothstep(.40,.62,br+li*.10),smoothstep(.75,.0,depth)*smoothstep(.35,.6,br)); sf*=1.-smoothstep(700.,1800.,d); if(ws<2.)sf*=.4; } float fo=sat(max(cap*.85,sf)); return mix(c,vec3(.78,.82,.84)*L_*.95,fo*.88); }
` + SPECIAL + /* glsl */`
void main(){ vec3 p=vP; float wz=wl(p.xz); vec3 em=vec3(0); float d=distance(uEye,p); vec3 V=(uEye-p)/d; vec3 dx=dFdx(p),dy=dFdy(p); { float t0,a; if(seaRay(-V,d,t0,a)&&a>.992){ gl_FragColor=vec4(seaCol(-V,t0),1.); return; } }
  vec4 nf=info(p.xz); { float s0=length(nf.xy); // on a wall one map cell covers many metres of height, so read it from a wandering place: no straight seams, no stair-stepped shadow edges
    if(s0>.62){ vec2 wq=(texture(uN2,vec2(p.x+p.z,p.y*1.1)/29.).rg+texture(uN2,vec2(p.x-p.z,p.y*1.2)/8.3).gb-1.)*3.4; nf=mix(nf,info(p.xz+wq),smoothstep(.62,.80,s0)); } }
  vec3 N=normalize(vec3(nf.x,sqrt(max(1.-nf.x*nf.x-nf.y*nf.y,.0016)),nf.y)); float hb=p.y>wz+6.+d*.05?p.y:ground(p.xz); float s=length(N.xz)/N.y;
  vec2 lw=lvw(p.xz); float inN=1.-lw.x; vec3 m=vec3(0); vec4 n1=texture(uN2,p.xz/900.),n2=texture(uN2,p.xz/140.+.3); vec4 n3=texture(uN2,p.xz/31.);
  if(inN>0.)m=texture(uMask,p.xz/uHS.x+.5).rgb; if(inN<1.){ float tl=uLv.x+(n1.r-.5)*420.; vec3 o=vec3(smoothstep(tl+140.,tl-140.,p.y)*smoothstep(1.55,1.05,s)*smoothstep(uFarW,uFarW+.13,n1.g*.6+n2.r*.4),smoothstep(.45,.62,s)*smoothstep(1.,.8,s)*n2.r*smoothstep(uLv.x-500.,uLv.x,p.y),0.); m=mix(o,m,inN); }
  float rd=1.; if(inN>.5)rd=texture(uRoad,p.xz/uHS.x+.5).r*16.; else rd=16.;
  float csh=cloudShade(p.xz,p.y); float big=smoothstep(2.2,-2.2,nf.z); float tsh=big>0.?treeShade(p,N):1.; float vis=big*csh*tsh; if(vis>.01)vis*=pilotShade(p);
  // the river is flat, shallow and clear
  float river=m.b*smoothstep(.82,.93,m.b)*smoothstep(.16,.06,s);
  if(hb<wz-.02){ vec3 c=waterCol(vec3(p.x,wz,p.z),V,d,wz-hb,vis,nf.w); float foam=smoothstep(.9,.0,wz-hb)*smoothstep(.45,.7,texture(uN2,p.xz/9.+uTime*.02).r); c=mix(c,vec3(.5)*(uSunC*.2*vis+.4),foam*.5); gl_FragColor=vec4(applyAir(c,p),1.); return; }
  vec3 al,nr; float ht=.5; float rough=.9;
  // --- soft ground
  float wn=1.-smoothstep(30.,130.,d), wm=1.-smoothstep(250.,1100.,d); vec2 u=p.xz; vec2 ax=dx.xz,by=dy.xz;
  #define GS(s,l) textureGrad(uAlb,vec3(u*s,l),ax*s,by*s).rgb*2.
  #define GN(s,l) textureGrad(uNrm,vec3(u*s,l),ax*s,by*s).rgb
  // --- solid rock comes first, so whatever it hides completely need not be painted
  float hi=smoothstep(uLv.y-260.,uLv.y+160.,p.y+(n1.r-.5)*420.+(n2.r-.5)*260.); float sc=smoothstep(.28,.62,m.g+(n3.g-.45)*.35+(n2.r-.5)*.3); 
  float rl=smoothstep(uLv.y-160.,uLv.y+190.,p.y+(n2.r-.5)*260.); float th=mix(.98,.42,rl)+.28*smoothstep(uLv.x-60.,uLv.x-420.,p.y)-(n3.g-.45)*.5-(n2.g-.5)*.3; float rw=smoothstep(th-.10,th+.16,s)*(1.-sc*smoothstep(1.25,.95,s)); vec3 rn=N;
  gAo=1.; vec3 ra=vec3(0); float rh=.5,led=0.; if(rw>0.){ rock(p,N,d,dx,dy,ra,rn,rh); led=smoothstep(.5,.78,rn.y+(n3.r-.5)*.3)*uStyle.y*(1.-smoothstep(uLv.y-100.,uLv.y+250.,p.y)); }
  bool soft=rw<.999||led>0.||p.y>uLv.z-500.;
  #ifdef POM
  soft=soft||max(hi,sc)>.01;
  #endif
  vec3 gd=vec3(0),ga=vec3(0); float sAo=0.,sta=1.,sts=1.,ff=smoothstep(.25,.6,m.r+(n3.r-.5)*.3),mr=m.r; { float q=smoothstep(.04,.2,m.r)*(1.-smoothstep(500.,1800.,d)); m.r=sat(m.r+(n3.g-.5)*.35*q+(n2.b-.5)*.25*q); } al=vec3(0);
  if(soft){ ga=mix(cGrass,cGrass2,smoothstep(.3,.75,n1.g*.55+n2.r*.45)); { vec2 ur=vec2(u.x*.80-u.y*.60,u.x*.60+u.y*.80)*.0067,ar=vec2(ax.x*.80-ax.y*.60,ax.x*.60+ax.y*.80)*.0067,br=vec2(by.x*.80-by.y*.60,by.x*.60+by.y*.80)*.0067; vec3 g2=textureGrad(uAlb,vec3(ur,2.),ar,br).rgb*2.; ga*=mix(vec3(1.),mix(GS(.011,2.),g2,smoothstep(.34,.66,n2.b)),.55); } vec3 t; if(wm>0.){ ga*=mix(vec3(1.),GS(.052,3.),.75*wm); t=GN(.052,3.); gd.xz+=(t.xy*2.-1.)*.7*wm; } if(wn>0.){ ga*=mix(vec3(1.),GS(.31,2.),.8*wn); t=GN(.31,2.); gd.xz+=(t.xy*2.-1.)*.8*wn; }
  ga=mix(ga,cSoil*1.1,smoothstep(.55,.8,n2.g)*smoothstep(.25,.7,s)*.7);
  if(uFields>0.&&(inN>.5||MADEF>0)){ float fl=smoothstep(.2,.09,s)*smoothstep(uCultH+45.,uCultH+20.,p.y)*(1.-mr); if(fl>0.){ vec2 fp=u+(textureLod(uN2,u/2600.,5.).rg-.5)*420.; float rr=.32+hash12(floor(fp/vec2(900.)))*.2; fp=mat2(cos(rr),-sin(rr),sin(rr),cos(rr))*fp; vec2 cl=vec2(74.,132.);
  #ifdef MADE
  // small fields next to big ones: neighbours are joined two or four at a time
  fp.y+=hash12(vec2(floor(fp.x/(cl.x*2.)),3.))*264.; { float hb=hash12(floor(fp/(cl*2.))+31.); cl*=hb<.34?vec2(2.):hb<.56?vec2(2.,1.):hb<.74?vec2(1.,2.):vec2(1.); }
  #else
  fp.y+=hash12(floor(fp/cl).xx)*60.;
  #endif
  vec2 id=floor(fp/cl)+cl*.013; vec2 fr=fract(fp/cl); float r=hash12(id),r2=hash12(id+7.); vec2 e2=min(fr,1.-fr)*cl; float ed=min(e2.x,e2.y),fw=max(length(ax),length(by)); vec3 fc=r<.58?mix(vec3(.80,.98,.62),vec3(1.18,1.22,.72),r2):r<.8?vec3(1.55,1.4,.78):vec3(.62,.84,.5);
  #ifdef MADE
  { float rg=textureLod(uN2,u/7300.,3.).g; r=fract(r*.82+rg*.9); vec3 iv=1./max(cGrass,vec3(.02)); // each district grows its own mix
  fc=r<.38?mix(vec3(.80,.86,.84),vec3(1.06,1.00,.90),r2):r<.56?mix(vec3(1.75,1.36,1.02),vec3(2.15,1.66,1.20),r2):r<.70?mix(vec3(.60,.70,.62),vec3(.74,.84,.66),r2):r<.84?cSoil*mix(1.25,1.95,r2)*iv:r<.89&&rg>.5?vec3(1.62,1.46,.50):mix(vec3(1.12,1.10,.92),vec3(1.34,1.20,.94),r2);
  fc*=mix(.84,1.13,n2.g*.6+n3.r*.4); float trm=smoothstep(.7+fw*.5,.15,abs(abs(mod(fp.x,24.)-12.)-.95)); fc*=1.-.24*trm*step(.38,r)*(1.-smoothstep(150.,900.,d)); // wheel lines through the crop
  float hk=step(.26,hash12(id.yx+3.)),w=2.4+fw*.6; fc=mix(fc,cForest*1.5*iv,hk*smoothstep(w,w-.8-fw*.4,ed)*.85*min(1.,3.4/(2.2+fw)));
  // trees standing in the hedges, with their shadows beside them
  if(fw<9.){ bool vx=e2.x<e2.y; float lo=vx?fp.y:fp.x,E=floor((vx?fp.x+(fr.x<.5?-ed:ed):fp.y+(fr.y<.5?-ed:ed))+.5),sg=floor(lo/17.); vec2 hh=vec2(hash12(vec2(sg,E)),hash12(vec2(sg+9.,E))); if(hh.x>.40){ float R=mix(2.6,6.8,hh.y); vec2 c=vec2(vx?(fr.x<.5?e2.x:-e2.x):(fr.y<.5?e2.y:-e2.y),(fract(lo/17.)-.5)*17.+(hh.y-.5)*5.); vec2 sd=vec2(1.5,2.4); float t0=length(c),ts=length(c-sd*sign(c.x+.001)*.9); fc*=1.-.42*smoothstep(R+.8+fw,R-.6,ts); fc=mix(fc,cForest*mix(1.1,2.1,n3.g)*(.72+.5*smoothstep(-R,R,c.y+c.x))*iv,smoothstep(R+fw*.5,R-.9-fw*.5,t0)); } }
  // sheep and cattle in the pasture, round bales on the stubble
  if(fw<.45&&(r<.38||r>.38&&r<.56)){ vec2 q=fp/11.,qi=floor(q); float h=hash12(qi+id*3.); if(h>.86&&r2>.35){ vec2 c=(fract(q)-.5)*11.+(vec2(hash12(qi+2.),hash12(qi+5.))-.5)*6.; float R=r<.38?.62:.85,t0=length(c*(r<.38?vec2(1.,.62):vec2(1.)));  fc*=1.-.45*smoothstep(R+.7,R-.1,length(c-vec2(.55,.4))); fc=mix(fc,(r<.38?(hash12(id+13.)>.5?vec3(.62,.60,.55):vec3(.10,.07,.05)):vec3(.50,.39,.18))*iv,smoothstep(R+fw,R-fw,t0)); } }
  fc=mix(fc,vec3(1.02,.98,.86),smoothstep(26.,120.,fw)); fc=mix(vec3(1.),fc,.22+.78*smoothstep(15.,220.,d)); }
  #endif
 float mow=.5+.5*sin(fp.x*(r2>.5?.95:1.4)); fc*=mix(1.,.86+.28*smoothstep(.3,.7,mow),step(.35,r)*(1.-smoothstep(500.,1500.,d))); fc*=1.-.3*smoothstep(1.6,.4,ed); fc=mix(fc,vec3(1.05,1.08,.68),smoothstep(6e3,1.5e4,d)); ga*=mix(vec3(1.),fc,fl*uFields); } }
  #ifdef MADE
  ga=mix(vec3(dot(ga,vec3(.3,.55,.15))),ga,.80);
  #endif
  vec3 stc=vec3(1.),stg=vec3(0.); if(max(hi,sc)>.01)stones(p,N,d,dx,dy,stc,stg,sta,sts);
  if(hi>0.){ vec3 ha=mix(cScree,cRock2,.45)*mix(.86,1.08,n2.r)*stc; float k=hi*mix(.72,1.,smoothstep(.35,.6,n3.r)); ga=mix(ga,ha,k); gd=mix(gd,stg*1.1,k); sAo=k; }
  al=ga;
  // forest floor
  vec3 fa=cSoil*(wn>0.&&ff>0.?mix(vec3(1.),GS(.27,5.),wn):vec3(1.))*mix(.75,1.15,n2.r); fa=mix(fa,cGrass*.62,smoothstep(.45,.7,n3.r)*.75); al=mix(al,fa,ff*.92);
  // loose rock
  if(sc>0.){ vec3 sa=cScree*mix(.88,1.10,n1.r)*stc; sa*=mix(vec3(1.),mix(vec3(.55),vec3(.27,.33,.17),smoothstep(.45,.65,n2.g)*.8),smoothstep(uLv.x+60.,uLv.x-300.,p.y)); al=mix(al,sa,sc); gd=mix(gd,stg*1.1,sc); sAo=max(sAo,sc); }
  }
  float rAo=mix(1.,sta,sAo); vis*=mix(1.,sts,sAo); if(rw>0.){ float lowv=smoothstep(uLv.x+120.,uLv.x-260.,p.y);
  #ifdef MADE
  lowv*=sat(uStyle.y*1.6-.25);
  #endif
  ra*=mix(vec3(1.),mix(vec3(.50,.52,.43),vec3(.22,.29,.13),smoothstep(.42,.62,n2.r*.6+n3.g*.4)),lowv*.8); ra=mix(ra,ga*.72,led); float ms=smoothstep(.45,.75,n2.r*.6+n3.r*.4+rn.y*.25)*uStyle.z; ra=mix(ra,ra*vec3(.62,.72,.36)*1.2+cGrass*.18,ms*.8); float bw=smoothstep(.1,.9,rw+(rh-.5)*.7*step(rw,.999)); al=mix(al,ra,bw); rw=bw; rAo=mix(rAo,gAo,bw); vis*=mix(1.,gSh,bw); }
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
  #if SPEC>0
  { float sw=inN>0.?texture(uMask,p.xz/uHS.x+.5).a:SFAR; if(inN<1.)sw=mix(SFAR,sw,inN); if(sw>.01)special(p,V,N,d,n1,n2,n3,sw,s,rw,sn,al,nr,rough,rAo,vis,em); }
  #endif
  // light
  float farTree=0.; if(inN>.5&&vis>0.&&fz<1.&&(uShOn<.5||d>420.)){ float f2=texture(uMask,(p.xz+uSun.xz/max(uSun.y,.2)*13.)/uHS.x+.5).r; float cs=uShOn>.5?smoothstep(420.,680.,d):1.; vis*=1.-.72*smoothstep(.25,.7,f2)*cs*(1.-fz)*(1.-smoothstep(.0,.6,ff)*0.); }
  rAo=mix(rAo,1.,max(sn*.8,fz)); float cav=mix(1.,.8,ff*(1.-fz))*rAo; float nl=max(dot(nr,uSun),0.); nl*=mix(1.,micro(nl,rAo),step(rAo,.999)); float gl=smoothstep(-.06,.12,dot(N,uSun)); vec3 am=ambient(nr)*nf.w; vec3 bounce=uSunC/PI*al*(1.-nf.w*.75)*.20*max(uSun.y,.2)*csh*rAo; 
  vec3 c=al*(uSunC/PI*nl*gl*vis+am*cav+bounce); if(sn>.01){ c+=al*uSunC/PI*vis*sn*.10*(1.-nl); float gt=step(.9965,hash12(floor(u*14.)))*(1.-smoothstep(10.,60.,d)); c+=uSunC*gt*sn*vis*.6; }
  vec3 H=normalize(V+uSun); float a2=rough*rough; a2*=a2; float nh=max(dot(nr,H),0.); float D=a2/(PI*pow(nh*nh*(a2-1.)+1.,2.)); c+=uSunC*D*nl*vis*.04*.25/(max(dot(nr,V),.0)*.6+.4)*mix(.35,1.,wet);
  if(ff>0.||m.r>.1){ float tr=pow(sat(dot(-V,uSun)),4.); c+=al*uSunC*tr*.12*vis*fz; }
  // lava: a dark crust that splits along glowing cracks on the low ground of a live volcano
  if(uLava>0.&&inN>.3){ float fl=smoothstep(.62,.30,s)*smoothstep(95.,210.,distance(p.xz,uLZ.zw)+(n2.r-.5)*60.)*smoothstep(uCultH+190.,uCultH+30.,p.y+(n1.g-.5)*220.)*(1.-sn); if(fl>.01){ float lc=clamp(log2(max(d,60.)/60.),0.,6.); vec2 q=u+(textureLod(uN2,u/700.,3.).rg-.5)*190.; float w1=textureLod(uN2,q/760.+uTime*.0001,max(2.2,lc*.8)).r,w2=textureLod(uN2,q/290.-uTime*.0002,max(1.8,lc)).g,w3=texture(uN2,q/41.).b; float cr=min(abs(w1-.5)*7.,abs(w2-.52)*5.+.05)+(w3-.5)*.07; float pool=smoothstep(.56,.66,textureLod(uN2,u/1500.+.2,3.).b); float hot=smoothstep(.20,.0,cr)+pool*(.35+.65*smoothstep(.60,.40,w2)); hot=min(hot,1.15); float crust=smoothstep(.15,.75,fl); vec3 bs=vec3(.026,.023,.024)*(.5+1.1*w3)*(uSunC/PI*nl*vis+am*1.2); float pu=.82+.18*sin(uTime*.8+w1*30.); vec3 g=mix(vec3(.75,.035,.0),vec3(1.,.30,.025),smoothstep(.25,.95,hot)); g=mix(g,vec3(1.,.62,.16),smoothstep(1.02,1.15,hot)*.6); float lm=dot(uSunC,vec3(.333))*.16+dot(ambient(vec3(0.,1.,0.)),vec3(.333))*.9+.10; c=mix(c,bs,crust*.95); c+=(g*hot*hot*1.9+vec3(1.,.10,.01)*smoothstep(.75,.0,cr)*.10)*pu*lm*crust; } }
  gl_FragColor=vec4(applyAir(c+em,p),1.); }`;

export class TerrainGfx {
  constructor(renderer, T, place, tex, q) {
    this.r = renderer; this.T = T; this.bounds = new Bounds(T); this.skyline = new Horizon(this.bounds); this.grid = 32; this.K = q.lod;
    const ft = (d, n) => { const t = new THREE.DataTexture(d, n, n, THREE.RedFormat, THREE.FloatType); t.minFilter = t.magFilter = CHIP.nofl ? THREE.NearestFilter : THREE.LinearFilter; t.needsUpdate = true; return t; };
    this.hn = ft(T.near, NEAR_N); this.oc = T.kit ? ft(T.kit.shade, NEAR_N) : null;
    const two = new Float32Array(FAR_N * FAR_N * 2); two.set(T.mid); two.set(T.far, FAR_N * FAR_N);
    this.hf = new THREE.DataArrayTexture(two, FAR_N, FAR_N, 2); Object.assign(this.hf, { format: THREE.RedFormat, type: THREE.FloatType, minFilter: CHIP.nofl ? THREE.NearestFilter : THREE.LinearFilter, magFilter: CHIP.nofl ? THREE.NearestFilter : THREE.LinearFilter, needsUpdate: true });
    G.uHN.value = this.hn; G.uOcc.value = this.oc || this.hn; if (T.dry) G.uDry.value.set(T.dry[0], T.dry[1], T.dry[2], 1); else G.uDry.value.set(0, 0, 0, 0); G.uHF.value = this.hf; G.uHS.value.set(T.E0, T.E1, T.E2, 0); G.uWater.value = T.water;
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: 4 };
    this.nn = new THREE.WebGLRenderTarget(NEAR_N, NEAR_N, o); this.nf = new THREE.WebGLArrayRenderTarget(FAR_N, FAR_N, 2, o); renderer.initRenderTarget(this.nn); renderer.initRenderTarget(this.nf);
    this.pre = pmat(PRE, { uLay: { value: 0 }, uExt: { value: new THREE.Vector2() } }, true);
    const g = new THREE.InstancedBufferGeometry(), N = this.grid, v = [], ix = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) v.push(i / N, j / N, 0);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; if ((i + j) & 1) ix.push(a, c, b, b, c, d); else ix.push(a, c, d, a, d, b); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix);
    this.nodes = new Float32Array(4 * 1600); this.attr = new THREE.InstancedBufferAttribute(this.nodes, 4); this.attr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aNode', this.attr); this.geo = g;
    this.uniforms = { uMask: { value: tex.mask }, uRoad: { value: tex.road }, uDisp: { value: q.disp }, uTreeR: { value: 2500 }, uFields: { value: place.fields }, uFarW: { value: place.gen ? 0.86 - 0.62 * (place.farw ?? .4) : 0.16 }, uCultH: { value: place.cultH ?? T.cultH ?? -9000 }, uHc: { value: 0 }, uMf: { value: Math.min(0.97, 0.5 + 1.42 / q.lod) }, uLZ: { value: new THREE.Vector4(T.meta.ex[0], T.meta.ex[2], T.meta.lz[0], T.meta.lz[2]) },
      uLv: { value: new THREE.Vector4(...place.levels) }, uStyle: { value: new THREE.Vector4(...place.style) }, uCity: { value: new THREE.Vector4(...(place.city || [1, 1, 1, 1])) }, uCity2: { value: new THREE.Vector4(Math.cos(place.cityYaw || 0), Math.sin(place.cityYaw || 0), 0, 0) }, uBand: { value: (place.bands || [[.5, .5, .5], [.5, .5, .5], [.5, .5, .5], [.5, .5, .5], [.5, .5, .5]]).map(c => new THREE.Vector3(...c)) } };
    for (const k of ['cRock', 'cRock2', 'cStain', 'cGrass', 'cGrass2', 'cScree', 'cForest', 'cSoil']) this.uniforms[k] = { value: new THREE.Color().setRGB(...place[k]) };
    this.mat = mat(VS, FS, this.uniforms, { defines: { ...(place.gen ? { MADE: 1 } : {}), MADEF: place.gen ? 1 : 0, SPEC: place.spec || 0, SFAR: (place.sfar ?? 1).toFixed(2), GRID: N.toFixed(1), ...(q.lq ? { LQ: 1 } : { POM: q.pom, POMS: q.poms, POMD: '3.4' }) } });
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
    this.hc = this.uniforms.uHc.value = Math.max(0, this.ey - this.T.h(this.ex, this.ez)) * 0.8; this.skyline.at(this.ex, this.ey, this.ez); const L = 11, S = 65536; this.sel(-S / 2, -S / 2, S, L);
    this.geo.instanceCount = this.n; this.attr.needsUpdate = true; this.attr.clearUpdateRanges(); this.attr.addUpdateRange(0, this.n * 4);
  }
  hit(b, r) { const p = b, dx = Math.max(p.min.x - this.ex, 0, this.ex - p.max.x), dy = this.hc, dz = Math.max(p.min.z - this.ez, 0, this.ez - p.max.z); return dx * dx + dy * dy + dz * dz < r * r; }
  sel(x, z, s, l) {
    this.bounds.query(x, z, s, this.mm); const b = this.box; b.min.set(x, this.mm[0], z); b.max.set(x + s, Math.max(this.mm[1], this.T.water), z + s);
    if (!this.fr.intersectsBox(b)) return;
    if (l > 0 && this.hit(b, this.range[l - 1])) { const h = s / 2, i = this.ex > x + h ? h : 0, j = this.ez > z + h ? h : 0; /* nearest first, so what lies behind is never painted */ this.sel(x + i, z + j, h, l - 1); this.sel(x + h - i, z + j, h, l - 1); this.sel(x + i, z + h - j, h, l - 1); this.sel(x + h - i, z + h - j, h, l - 1); return; }
    if (this.skyline.hides(x, z, x + s, z + s, b.max.y)) return;
    if (this.n < 1600) { const k = this.n++ * 4, a = this.nodes; a[k] = x; a[k + 1] = z; a[k + 2] = s; a[k + 3] = this.range[l]; }
  }
  dispose() { this.hn.dispose(); this.oc?.dispose(); this.hf.dispose(); this.nn.dispose(); this.nf.dispose(); this.geo.dispose(); this.mat.dispose(); }
}
