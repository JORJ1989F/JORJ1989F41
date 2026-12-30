/* The picture side of ScreenKit (screen.js): upscalers, screens, colors, art styles and lens effects that lie over whatever canvas a game draws on.
   The menu that works them is options.js.
   Produced by Jack Orville Rose Jr.

   How it works: the game draws a small picture, the shader reads that canvas, rebuilds it at full size and shows it in the same place.
   The game's own canvas stays where it is, see-through, so clicks, keys and menus are not touched.

   Methods this file follows, written fresh for WebGL 2:
   - 2xSaI, Super 2xSaI and SuperEagle: the rules worked out by Derek Liauw Kie Fa (Kreed). Eagle: Dirk Stevens. EPX and Scale2x, Scale3x: Eric Johnston, Andrea Mazzoleni.
   - xBR: Hyllian. Copyright (C) 2011-2016 Hyllian. MIT licence, below.
   - FSR 1 (EASU and RCAS): Copyright (C) 2021 Advanced Micro Devices, Inc. MIT licence, below.
   - FXAA: Timothy Lottes, public description. The CRT, LCD, tape and colour effects are this file's own.
   MIT licence: Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE. */
(() => {
  'use strict';
  if (window.ScreenShaders) return;

  /* ================= the lists ================= */
  // id, name, what it does, how many times bigger one pass makes the picture (0: any size in one go)
  const HOW = [
    ['none', 'None', 'Plain stretch, soft', 0],
    ['nearest', 'Sharp pixels', 'Square blocks, nothing smoothed', 0], ['sharpbi', 'Sharp bilinear', 'Blocks with a hair of softening', 0], ['bicubic', 'Bicubic', 'Smooth and even', 0], ['lanczos', 'Lanczos', 'Crisper than bicubic', 0], ['jinc', 'Jinc', 'Round and film-like', 0], ['ddt', 'DDT', 'Follows diagonals', 0],
    ['scale2x', 'Scale2x (EPX)', 'Clean corners, no blur', 2], ['scale3x', 'Scale3x', 'The same rule in threes', 3], ['eagle', 'Eagle', 'Rounds corners off', 2],
    ['supereagle', 'SuperEagle', 'Bold, blended shapes', 2], ['sai', '2xSaI', 'Smooth lines, soft blends', 2], ['supersai', 'Super 2xSaI', 'The softest of the three', 2],
    ['hqx', 'HQx style', 'Smooth inside, sharp at edges', 0], ['xbr', 'xBR', 'Redraws edges as clean curves', 0], ['xbrsoft', 'xBR soft', 'The same with softer edges', 0], ['fsr', 'FSR', 'Best for 3D games', 0]
  ];
  const SCR = [
    ['none', 'None'], ['scan', 'Scanlines'], ['arcade', 'CRT arcade'], ['grille', 'CRT aperture grille'], ['pro', 'CRT studio monitor'], ['curved', 'CRT curved glass'], ['lottes', 'CRT glow'], ['slot', 'TV slot mask'],
    ['rf', 'TV antenna (composite)'], ['svideo', 'TV S-Video'], ['vhs', 'Video tape'], ['lcd', 'LCD grid'], ['dots', 'Dot matrix'], ['hand', 'Handheld, no backlight'], ['tone', 'Comic dots']
  ];
  const COL = [
    ['none', 'As made'], ['vivid', 'Vivid'], ['warm', 'Warm'], ['cool', 'Cool'], ['grey', 'Black and white'], ['sepia', 'Sepia'], ['pea', 'Pea green, 4 shades'], ['pocket', 'Pocket gray, 4 shades'], ['amber', 'Amber monitor'], ['phos', 'Green monitor'], ['visor', 'Red visor'],
    ['cga', '4 colors'], ['ega', '16 colors, PC'], ['c64', '16 colors, home computer'], ['nes', '54 colors, console'], ['bit8', '256 colors'], ['psx', '15-bit dither']
  ];
  const STYLE = [
    ['none', 'As made'], ['oil', 'Oil paint'], ['sketch', 'Pencil sketch'], ['ink', 'Ink drawing'], ['hatch', 'Crosshatch'], ['water', 'Watercolor'], ['neon', 'Neon edges'], ['emboss', 'Stamped metal'], ['blue', 'Blueprint'], ['news', 'Newspaper'], ['stitch', 'Cross-stitch'], ['brick', 'Toy bricks'], ['glass', 'Stained glass'], ['ascii', 'Text screen'], ['thermal', 'Heat camera'], ['nightcam', 'Night camera'], ['xray', 'X-ray'], ['holo', 'Hologram'], ['duo', 'Two-tone poster'], ['chalk', 'Chalkboard']
  ];

  /* ================= GLSL ================= */
  const VS = `#version 300 es
out vec2 v;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;v=p;gl_Position=vec4(p*2.-1.,0,1);}`;
  // T the picture, S its size, O the size being drawn. N(x,y) is the dot x to the right and y down.
  const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D T;uniform vec2 S,O,L;uniform float tm,K,M;in vec2 v;out vec4 o;
ivec2 C;vec4 P(ivec2 p){return texelFetch(T,clamp(p,ivec2(0),ivec2(S)-1),0);}
#define N(x,y) P(C+ivec2(x,-(y)))
float Y(vec4 c){return dot(c.rgb,vec3(.299,.587,.114));}
float Df(vec4 a,vec4 b){vec4 d=a-b;float y=Y(d);return abs(y)+.35*(abs(d.b-y)*.564+abs(d.r-y)*.713)+abs(d.a);}
bool E(vec4 a,vec4 b){return Df(a,b)<.05;}
bool X(vec4 a,vec4 b){return !E(a,b);}
vec4 H2(vec4 a,vec4 b){return (a+b)*.5;}vec4 Q4(vec4 a,vec4 b,vec4 c,vec4 d){return (a+b+c+d)*.25;}
int R(vec4 a,vec4 b,vec4 c,vec4 d){int x=0,y=0;if(E(a,c))x++;else if(E(b,c))y++;if(E(a,d))x++;else if(E(b,d))y++;return (x<=1?1:0)-(y<=1?1:0);}
`;
  const DBL = `ivec2 g=ivec2(gl_FragCoord.xy);C=g>>1;bool rt=(g.x&1)==1,dn=(g.y&1)==0;`;   // which quarter of the dot this is
  const F = {
    copy: `void main(){o=texture(T,v);}`,
    mip: `void main(){float l=log2(max(1.,max(S.x/O.x,S.y/O.y)));o=textureLod(T,v,max(0.,l-.35));}`,
    none: `void main(){o=texture(T,v);}`,
    nearest: `void main(){o=P(ivec2(v*S));}`,
    sharpbi: `void main(){vec2 r=max(vec2(1),O/S),p=v*S,f=fract(p)-.5;p=floor(p)+.5+sign(f)*max(vec2(0),abs(f)-(.5-.5/r))*r;o=texture(T,p/S);}`,
    bicubic: `vec4 w4(float x){float a=x*x,b=a*x;return vec4(-b+2.*a-x,3.*b-5.*a+2.,-3.*b+4.*a+x,b-a)*.5;}
void main(){vec2 p=v*S-.5,f=fract(p);C=ivec2(floor(p));vec4 a=w4(f.x),b=w4(f.y),c=vec4(0);for(int y=0;y<4;y++)for(int x=0;x<4;x++)c+=P(C+ivec2(x-1,y-1))*a[x]*b[y];vec4 q=P(C),r=P(C+ivec2(1,0)),s=P(C+ivec2(0,1)),t=P(C+1);o=clamp(c,min(min(q,r),min(s,t))-.06,max(max(q,r),max(s,t))+.06);}`,
    lanczos: `float w(float x){x=abs(x);if(x<1e-4)return 1.;if(x>=3.)return 0.;x*=3.14159265;return 3.*sin(x)*sin(x/3.)/(x*x);}
void main(){vec2 p=v*S-.5,f=fract(p);C=ivec2(floor(p));vec4 c=vec4(0);float n=0.;for(int y=-2;y<4;y++)for(int x=-2;x<4;x++){float k=w(float(x)-f.x)*w(float(y)-f.y);c+=P(C+ivec2(x,y))*k;n+=k;}vec4 q=P(C),r=P(C+ivec2(1,0)),s=P(C+ivec2(0,1)),t=P(C+1);o=clamp(c/n,min(min(q,r),min(s,t))-.04,max(max(q,r),max(s,t))+.04);}`,
    jinc: `float w(vec2 d){float r=length(d);if(r<1e-3)return .44*.82*9.8696;if(r>2.3)return 0.;return sin(r*.44*3.14159)*sin(r*.82*3.14159)/(r*r);}
void main(){vec2 p=v*S-.5,f=fract(p);C=ivec2(floor(p));vec4 c=vec4(0);float n=0.;for(int y=-1;y<3;y++)for(int x=-1;x<3;x++){float k=w(vec2(x,y)-f);c+=P(C+ivec2(x,y))*k;n+=k;}vec4 q=P(C),r=P(C+ivec2(1,0)),s=P(C+ivec2(0,1)),t=P(C+1);vec4 h=c/n;o=mix(h,clamp(h,min(min(q,r),min(s,t)),max(max(q,r),max(s,t))),.8);}`,
    ddt: `void main(){vec2 p=v*S-.5,f=fract(p);C=ivec2(floor(p));vec4 a=P(C),b=P(C+ivec2(1,0)),c=P(C+ivec2(0,1)),d=P(C+1);if(Df(a,d)<Df(b,c)){if(f.x>f.y)c=a+d-b;else b=a+d-c;}else{if(f.x+f.y<1.)d=b+c-a;else a=b+c-d;}o=mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}`,
    scale2x: `void main(){${DBL}vec4 e=N(0,0),u=N(0,dn?1:-1),w=N(0,dn?-1:1),h=N(rt?1:-1,0),q=N(rt?-1:1,0);o=E(u,h)&&X(u,q)&&X(h,w)?H2(u,h):e;}`,
    scale3x: `void main(){ivec2 g=ivec2(gl_FragCoord.xy);C=g/3;ivec2 s=g%3;int x=s.x-1,y=1-s.y;vec4 e=N(0,0),B=N(0,-1),D=N(-1,0),G=N(1,0),H=N(0,1);o=e;if(X(B,H)&&X(D,G)){
if(x!=0&&y!=0){vec4 h=N(x,0),u=N(0,y);if(E(h,u))o=h;}
else if(y!=0){vec4 u=N(0,y);if(E(D,u)&&X(e,N(1,y))||E(G,u)&&X(e,N(-1,y)))o=u;}
else if(x!=0){vec4 h=N(x,0);if(E(h,B)&&X(e,N(x,1))||E(h,H)&&X(e,N(x,-1)))o=h;}}}`,
    eagle: `void main(){${DBL}int x=rt?1:-1,y=dn?1:-1;vec4 e=N(0,0),h=N(x,0),u=N(0,y),d=N(x,y);o=E(h,d)&&E(u,d)?d:e;}`,
    sai: `void main(){${DBL}vec4 A=N(0,0),B=N(1,0),c=N(0,1),D=N(1,1);o=A;if(!rt&&!dn)return;
vec4 I=N(-1,-1),e=N(0,-1),f=N(1,-1),J=N(2,-1),G=N(-1,0),k=N(2,0),H=N(-1,1),l=N(2,1),m=N(-1,2),n=N(0,2),q=N(1,2),p=N(2,2);
bool ad=E(A,D),bc=E(B,c);
if(rt&&!dn){bool a=E(A,c)&&E(A,f)&&X(B,e)&&E(B,J),b=E(B,e)&&E(B,D)&&X(A,f)&&E(A,I);
 if(ad&&!bc)o=E(A,e)&&E(B,l)||a?A:H2(A,B);else if(bc&&!ad)o=E(B,f)&&E(A,H)||b?B:H2(A,B);else if(ad&&bc)o=E(A,B)?A:H2(A,B);else o=a?A:b?B:H2(A,B);}
else if(!rt){bool a=E(A,B)&&E(A,H)&&X(G,c)&&E(c,m),b=E(c,G)&&E(c,D)&&X(A,H)&&E(A,I);
 if(ad&&!bc)o=E(A,G)&&E(c,q)||a?A:H2(A,c);else if(bc&&!ad)o=E(c,H)&&E(A,f)||b?c:H2(A,c);else if(ad&&bc)o=E(A,B)?A:H2(A,c);else o=a?A:b?c:H2(A,c);}
else{if(ad&&!bc)o=A;else if(bc&&!ad)o=B;else if(ad&&bc){if(E(A,B))o=A;else{int r=R(A,B,G,e)-R(B,A,k,f)-R(B,A,H,n)+R(A,B,l,q);o=r>0?A:r<0?B:Q4(A,B,c,D);}}else o=Q4(A,B,c,D);}}`,
    supersai: `void main(){${DBL}vec4 b0=N(-1,-1),b1=N(0,-1),b2=N(1,-1),b3=N(2,-1),c4=N(-1,0),c5=N(0,0),c6=N(1,0),s2=N(2,0),c1=N(-1,1),c2=N(0,1),c3=N(1,1),s1=N(2,1),a0=N(-1,2),a1=N(0,2),a2=N(1,2),a3=N(2,2);
bool p=E(c2,c6),q=E(c5,c3);
if(rt){if(p&&!q)o=c2;else if(q&&!p)o=c5;else if(p&&q){int r=R(c6,c5,c1,a1)+R(c6,c5,c4,b1)+R(c6,c5,a2,s1)+R(c6,c5,b2,s2);o=r>0?c6:r<0?c5:H2(c5,c6);}
 else if(dn)o=E(c6,c3)&&E(c3,a1)&&X(c2,a2)&&X(c3,a0)?Q4(c3,c3,c3,c2):E(c5,c2)&&E(c2,a2)&&X(a1,c3)&&X(c2,a3)?Q4(c2,c2,c2,c3):H2(c2,c3);
 else o=E(c6,c3)&&E(c6,b1)&&X(c5,b2)&&X(c6,b0)?Q4(c6,c6,c6,c5):E(c5,c2)&&E(c5,b2)&&X(b1,c6)&&X(c5,b3)?Q4(c6,c5,c5,c5):H2(c5,c6);}
else if(dn)o=q&&!p&&E(c4,c5)&&X(c5,a2)||E(c5,c1)&&E(c6,c5)&&X(c4,c2)&&X(c5,a0)?H2(c2,c5):c2;
else o=p&&!q&&E(c1,c2)&&X(c2,b2)||E(c4,c2)&&E(c3,c2)&&X(c1,c5)&&X(c2,b0)?H2(c2,c5):c5;}`,
    supereagle: `void main(){${DBL}vec4 b1=N(0,-1),b2=N(1,-1),c4=N(-1,0),c5=N(0,0),c6=N(1,0),s2=N(2,0),c1=N(-1,1),c2=N(0,1),c3=N(1,1),s1=N(2,1),a1=N(0,2),a2=N(1,2);
bool p=E(c2,c6),q=E(c5,c3);vec4 ta,tb,ba,bb;
if(p&&!q){tb=ba=c2;ta=E(c1,c2)||E(c6,b2)?mix(c5,c2,.75):H2(c5,c6);bb=E(c6,s2)||E(c2,a1)?mix(c3,c2,.75):H2(c2,c3);}
else if(q&&!p){bb=ta=c5;tb=E(b1,c5)||E(c3,s1)?mix(c6,c5,.75):H2(c5,c6);ba=E(c3,a2)||E(c4,c5)?mix(c2,c5,.75):H2(c2,c3);}
else if(p&&q){int r=R(c6,c5,c1,a1)+R(c6,c5,c4,b1)+R(c6,c5,a2,s1)+R(c6,c5,b2,s2);if(r>0){tb=ba=c2;ta=bb=H2(c5,c6);}else if(r<0){bb=ta=c5;tb=ba=H2(c5,c6);}else{bb=ta=c5;tb=ba=c2;}}
else{vec4 m=H2(c2,c6),n=H2(c5,c3);bb=mix(c3,m,.25);ta=mix(c5,m,.25);ba=mix(c2,n,.25);tb=mix(c6,n,.25);}
o=dn?(rt?bb:ba):(rt?tb:ta);}`,
    hqx: `void main(){vec2 p=v*S-.5;C=ivec2(round(p));vec2 f=p-vec2(C);vec4 e=P(C),m=texture(T,v),s=vec4(0);float n=0.;
ivec2 z=ivec2(f.x<0.?-1:1,f.y<0.?-1:1);vec4 h=P(C+ivec2(z.x,0)),u=P(C+ivec2(0,z.y)),q=P(C+z);vec2 g=abs(f);
float cn=smoothstep(.62,.86,g.x+g.y)*(1.-smoothstep(.03,.12,Df(h,u)))*step(.05,Df(e,h))*(Df(e,q)<.05?.0:1.);e=mix(e,H2(h,u),cn);
vec4 a=Df(m,e)<.02?e:mix(m,e,.35);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec4 c=P(C+ivec2(x,y));vec2 d=vec2(x,y)-f;if(x==0&&y==0)c=e;float w=exp(-1.9*dot(d,d))*exp(-14.*Df(c,a));s+=c*w;n+=w;}o=s/max(n,1e-4);}`,
    xbr: `vec4 df(vec4 a,vec4 b){return abs(a-b);}vec4 eq(vec4 a,vec4 b){return step(df(a,b),vec4(.058));}vec4 nq(vec4 a,vec4 b){return 1.-eq(a,b);}
vec4 wd(vec4 a,vec4 b,vec4 c,vec4 d,vec4 e,vec4 f,vec4 g,vec4 h){return df(a,b)+df(a,c)+df(d,e)+df(d,f)+4.*df(g,h);}
float cd(vec4 a,vec4 b){vec4 d=abs(a-b);return d.r+d.g+d.b+d.a;}
void main(){vec2 q=v*S;C=ivec2(q);vec2 fp=fract(q);fp.y=1.-fp.y;vec4 e0=N(0,0),B=N(0,-1),D=N(-1,0),G=N(1,0),H=N(0,1);
vec4 b=vec4(Y(B),Y(D),Y(H),Y(G)),c=vec4(Y(N(1,-1)),Y(N(-1,-1)),Y(N(-1,1)),Y(N(1,1))),e=vec4(Y(e0)),d=b.yzwx,f=b.wxyz,g=c.zwxy,h=b.zwxy,i=c.wxyz;
vec4 i4=vec4(Y(N(2,1)),Y(N(1,-2)),Y(N(-2,-1)),Y(N(-1,2))),i5=vec4(Y(N(1,2)),Y(N(2,-1)),Y(N(-1,-2)),Y(N(-2,1))),h5=vec4(Y(N(0,2)),Y(N(2,0)),Y(N(0,-2)),Y(N(-2,0))),f4=h5.yzwx;
const vec4 Ao=vec4(1,-1,-1,1),Bo=vec4(1,1,-1,-1),Co=vec4(1.5,.5,-.5,.5),Bx=vec4(.5,2,-.5,-2),Cx=vec4(1,1,-.5,0),By=vec4(2,.5,-2,-.5),Cy=vec4(2,0,-1,.5);
vec4 fx=Ao*fp.y+Bo*fp.x,fl=Ao*fp.y+Bx*fp.x,fu=Ao*fp.y+By*fp.x;float s=max(O.x/S.x,1.),dl=SOFT/s;vec4 dL=vec4(.5,1,.5,1)*dl,dU=dL.yxwz;
vec4 i0=step(vec4(.004),df(e,f))*step(vec4(.004),df(e,h));
vec4 i1=i0*clamp(nq(f,b)*nq(f,c)+nq(h,d)*nq(h,g)+eq(e,i)*(nq(f,f4)*nq(f,i4)+nq(h,h5)*nq(h,i5))+eq(e,g)+eq(e,c),0.,1.);
vec4 il=step(vec4(.004),df(e,g))*step(vec4(.004),df(d,g)),iu=step(vec4(.004),df(e,c))*step(vec4(.004),df(b,c));
vec4 a45i=clamp((fx+dl-Co-.25)/(2.*dl),0.,1.),a45=clamp((fx+dl-Co)/(2.*dl),0.,1.),a30=clamp((fl+dL-Cx)/(2.*dL),0.,1.),a60=clamp((fu+dU-Cy)/(2.*dU),0.,1.);
vec4 w1=wd(e,c,g,i,h5,f4,h,f),w2=wd(h,d,i5,f,i4,b,e,i);vec4 ei=step(w1,w2)*i0,er=step(w1+.004,w2)*step(vec4(.5),i1);
vec4 el=step(2.*df(f,g),df(h,c))*il*er,eu=step(2.*df(h,c),df(f,g))*iu*er;
vec4 m=max(max(el*a30,eu*a60),max(er*a45,ei*a45i)),px=step(df(e,f),df(e,h));
vec4 r1=mix(e0,mix(H,G,px.x),m.x);r1=mix(r1,mix(B,D,px.z),m.z);vec4 r2=mix(e0,mix(G,B,px.y),m.y);r2=mix(r2,mix(D,H,px.w),m.w);
o=mix(r1,r2,step(cd(e0,r1),cd(e0,r2)));}`,
    fsr: `void st(inout vec2 d,inout float l,float w,float a,float b,float c,float e,float f){float x=max(abs(e-c),abs(c-b)),dx=e-b;x=clamp(abs(dx)/max(x,1e-5),0.,1.);d.x+=dx*w;l+=x*x*w;float y=max(abs(f-c),abs(c-a)),dy=f-a;y=clamp(abs(dy)/max(y,1e-5),0.,1.);d.y+=dy*w;l+=y*y*w;}
vec4 ac;float aw;void tp(vec2 f,vec2 d,vec2 l,float lb,float cl,vec4 c){vec2 q=vec2(f.x*d.x+f.y*d.y,f.y*d.x-f.x*d.y)*l;float d2=min(dot(q,q),cl),b=.4*d2-1.,a=lb*d2-1.;b*=b;a*=a;b=1.5625*b-.5625;ac+=c*b*a;aw+=b*a;}
void main(){vec2 p=v*S-.5,f=fract(p);C=ivec2(floor(p));vec4 b=P(C+ivec2(0,-1)),c=P(C+ivec2(1,-1)),e=P(C+ivec2(-1,0)),F=P(C),g=P(C+ivec2(1,0)),h=P(C+ivec2(2,0)),i=P(C+ivec2(-1,1)),j=P(C+ivec2(0,1)),k=P(C+ivec2(1,1)),l=P(C+ivec2(2,1)),n=P(C+ivec2(0,2)),q=P(C+ivec2(1,2));
vec2 d=vec2(0);float ln=0.;st(d,ln,(1.-f.x)*(1.-f.y),Y(b),Y(e),Y(F),Y(g),Y(j));st(d,ln,f.x*(1.-f.y),Y(c),Y(F),Y(g),Y(h),Y(k));st(d,ln,(1.-f.x)*f.y,Y(F),Y(i),Y(j),Y(k),Y(n));st(d,ln,f.x*f.y,Y(g),Y(j),Y(k),Y(l),Y(q));
float r=dot(d,d);bool z=r<1./32768.;d=z?vec2(1,0):d*inversesqrt(r);ln=ln*.5;ln*=ln;float s=1./max(abs(d.x),abs(d.y));vec2 l2=vec2(1.+(s-1.)*ln,1.-.5*ln);float lb=.5-.29*ln,cl=1./lb;ac=vec4(0);aw=0.;
tp(vec2(0,-1)-f,d,l2,lb,cl,b);tp(vec2(1,-1)-f,d,l2,lb,cl,c);tp(vec2(-1,1)-f,d,l2,lb,cl,i);tp(vec2(0,1)-f,d,l2,lb,cl,j);tp(-f,d,l2,lb,cl,F);tp(vec2(-1,0)-f,d,l2,lb,cl,e);tp(vec2(1,1)-f,d,l2,lb,cl,k);tp(vec2(2,1)-f,d,l2,lb,cl,l);tp(vec2(2,0)-f,d,l2,lb,cl,h);tp(vec2(1,0)-f,d,l2,lb,cl,g);tp(vec2(1,2)-f,d,l2,lb,cl,q);tp(vec2(0,2)-f,d,l2,lb,cl,n);
o=clamp(ac/aw,min(min(F,g),min(j,k)),max(max(F,g),max(j,k)));}`,
    fxaa: `void main(){vec2 r=1./S;C=ivec2(v*S);vec4 m=N(0,0);float a=Y(N(-1,-1)),b=Y(N(1,-1)),c=Y(N(-1,1)),d=Y(N(1,1)),e=Y(m),lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));o=m;if(hi-lo<max(.04,hi*.1))return;
vec2 q=vec2((a+b)-(c+d),(a+c)-(b+d));q.x=-q.x;q.y=-q.y;float k=max((a+b+c+d)*.03125,.0078);q=clamp(q/(min(abs(q.x),abs(q.y))+k),-8.,8.)*r;vec4 s=.5*(texture(T,v+q*(1./3.-.5))+texture(T,v+q*(2./3.-.5))),t=s*.5+.25*(texture(T,v-q*.5)+texture(T,v+q*.5));float l=Y(t);o=l<lo||l>hi?s:t;}`
  };
  F.xbrsoft = F.xbr;

  /* ---------- the last pass: sharpen, bend, screen, glow, colour ---------- */
  const TOOLS = `
#define PI 3.14159265

vec3 li(vec3 c){return c*c;}vec3 ga(vec3 c){return sqrt(max(c,0.));}
float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 yiq(vec3 c){return vec3(dot(c,vec3(.299,.587,.114)),dot(c,vec3(.596,-.274,-.322)),dot(c,vec3(.211,-.523,.312)));}
vec3 rgb(vec3 c){return vec3(c.x+.956*c.y+.621*c.z,c.x-.272*c.y-.647*c.z,c.x-1.106*c.y+1.703*c.z);}
vec3 mask(int t,float a){a*=MK;vec2 g=floor(gl_FragCoord.xy/M);if(t==0)return vec3(1);float x;
 if(t==1)x=mod(g.x,3.);else if(t==2){x=mod(g.x,3.);if(mod(g.y+(mod(floor(g.x/3.),2.)<1.?0.:2.),4.)<1.)return vec3(1.-a*.8);}else x=mod(g.x+mod(g.y,2.)*1.5,3.);
 vec3 m=x<1.?vec3(1,0,0):x<2.?vec3(0,1,0):vec3(0,0,1);return mix(vec3(1),m*1.9+.12,a);}
vec4 crt(vec2 u,float hd,float bm,int mt,float ma,float bo){vec2 p=u*L;float y=p.y-.5,y0=floor(y),x0=floor(p.x-.5);vec3 s=vec3(0);float al=0.;
 for(int i=-1;i<3;i++){float dy=y-y0-float(i);vec3 c=vec3(0);float n=0.;for(int j=-1;j<3;j++){float dx=p.x-.5-x0-float(j),w=exp2(-hd*dx*dx);vec4 t=tx(vec2(x0+float(j)+.5,y0+float(i)+.5)/L);c+=li(t.rgb)*w;al=max(al,t.a);n+=w;}c/=n;s+=c*exp2(-mix(vec3(bm*SL),vec3(bm*SL*.32),sqrt(clamp(c,0.,1.)))*dy*dy);}
 return vec4(ga(s*mask(mt,ma)*bo*mix(1.,sqrt(SL),.9)),al);}
`;
  const S_ = {
    none: `return tx(u);`,
    scan: `vec4 c=tx(u);float w=.5-.5*cos(u.y*L.y*2.*PI);c.rgb*=mix(1.,mix(.5+.3*Y(c),1.3-.18*Y(c),w),min(SL,1.6));return c;`,
    arcade: `return crt(u,2.6,5.5,3,.3,1.04);`, grille: `return crt(u,3.4,4.6,1,.42,1.);`, pro: `return crt(u,4.6,8.5,1,.2,1.25);`, curved: `return crt(u,2.2,4.2,3,.32,.92);`, lottes: `return crt(u,1.5,5.,2,.3,1.03);`, slot: `return crt(u,2.,3.2,2,.45,.91);`,
    rf: `float al=tx(u).a,ln=floor(u.y*L.y),sy=(ln+.5)/L.y,fy=mix(sy,u.y,.65);vec3 a=vec3(0);float nY=0.,nC=0.;float x=u.x*L.x*2.;for(int i=-9;i<10;i++){float d=float(i)*.5,q=x+d;vec3 c=yiq(tx(vec2(q/(L.x*2.),fy)).rgb);float ph=PI*(q*.55+mod(ln,2.)+STILL*.5),sg=c.x+c.y*cos(ph)+c.z*sin(ph);float wy=exp(-d*d*.9),wc=exp(-d*d*.09);a.x+=sg*wy;nY+=wy;a.y+=sg*2.*cos(ph)*wc;a.z+=sg*2.*sin(ph)*wc;nC+=wc;}a.x/=nY;a.yz/=nC;vec3 r=rgb(vec3(a.x,a.yz*.92));r*=.93+.07*cos((u.y*L.y-.5)*2.*PI);return vec4(r,al);`,
    svideo: `vec4 e=tx(u);vec3 a=vec3(0);float n=0.;for(int i=-5;i<6;i++){float d=float(i)*.6,w=exp(-d*d*.16);a+=yiq(tx(u+vec2(d/L.x,0)).rgb)*w;n+=w;}a/=n;float y=(yiq(e.rgb).x*2.+yiq(tx(u+vec2(.35/L.x,0)).rgb).x+yiq(tx(u-vec2(.35/L.x,0)).rgb).x)*.25;vec3 r=rgb(vec3(y,a.yz*1.05));r*=.9+.14*(.5-.5*cos(u.y*L.y*2.*PI));return vec4(r,e.a);`,
    vhs: `float t=floor(tm*12.)*STILL,ln=floor(u.y*L.y);float j=(hs(vec2(ln,t))-.5)*.0011+sin(u.y*9.+tm*STILL*.9)*.0006;float bt=smoothstep(.045,.0,u.y);j+=bt*(hs(vec2(ln,t+3.))-.3)*.035;vec2 q=u+vec2(j,0);float al=tx(u).a;vec3 a=vec3(0);float n=0.;for(int i=-6;i<7;i++){float d=float(i)*.75,w=exp(-d*d*.07);a+=yiq(tx(q+vec2((d-1.6)/L.x,-.6/L.y)).rgb)*w;n+=w;}a/=n;float y=0.;for(int i=-1;i<2;i++)y+=yiq(tx(q+vec2(float(i)*.45/L.x,0)).rgb).x*(i==0?.5:.25);float ed=y-yiq(tx(q+vec2(1.3/L.x,0)).rgb).x;y+=ed*.35;vec3 r=rgb(vec3(y*.95+.025,a.yz*.86));r+=(hs(floor(gl_FragCoord.xy/(M*2.))+t)-.5)*.055+bt*(hs(vec2(floor(u.x*L.x*.25),ln+t))-.5)*.3;r*=.95+.05*cos(u.y*L.y*2.*PI);return vec4(r,al);`,
    lcd: `vec2 p=u*L,f=fract(p);vec4 c=tx((floor(p)+.5)/L);vec3 s=vec3(smoothstep(.55,.2,abs(f.x-.18)),smoothstep(.55,.2,abs(f.x-.5)),smoothstep(.55,.2,abs(f.x-.82)));float g=smoothstep(.0,.14,f.y)*smoothstep(1.,.86,f.y);c.rgb=ga(li(c.rgb)*mix(vec3(.55),vec3(1.55),s)*mix(.45,1.1,g));return c;`,
    dots: `vec2 p=u*L,f=fract(p)-.5;vec4 c=tx((floor(p)+.5)/L),b=tx((floor(p-vec2(.28,-.28))+.5)/L);float e=max(abs(f.x),abs(f.y)),d=smoothstep(.49,.41,e);vec3 bg=mix(vec3(.93),vec3(1),.5);c.rgb=mix(mix(bg,b.rgb,.22)*c.a,c.rgb,d);return c;`,
    hand: `vec2 p=u*L,f=fract(p);vec4 c=mix(tx(u),tx((floor(p)+.5)/L),.35);vec3 r=pow(max(c.rgb,0.),vec3(1.25));r=mat3(.82,.12,.1,.17,.72,.17,.01,.16,.73)*r;r=pow(r,vec3(.86))*.96;float g=min(smoothstep(0.,.18,f.x)*smoothstep(1.,.82,f.x),smoothstep(0.,.18,f.y)*smoothstep(1.,.82,f.y));c.rgb=r*mix(.8,1.05,g);return c;`,
    tone: `vec4 c=tx(u);vec3 r=vec3(1);float z=L.y*.9;for(int i=0;i<3;i++){float a=i==0?.26:i==1?1.31:.78;vec2 p=mat2(cos(a),-sin(a),sin(a),cos(a))*(u*vec2(O.x/O.y,1.)*z);vec2 q=fract(p)-.5;float n=1.-c[i],d=length(q),w=.09;r[i]-=smoothstep(sqrt(n)*.72+w,sqrt(n)*.72-w,d)*min(1.,n*3.);}c.rgb=mix(r,c.rgb*1.05,.5)*c.a;return c;`
  };
  const pal = a => `const vec3 p[${a.length}]=vec3[](${a.map(h => { const n = parseInt(h, 16); return 'vec3(' + [n >> 16, n >> 8 & 255, n & 255].map(x => (x / 255).toFixed(4)).join(',') + ')'; }).join(',')});vec3 q=c+(dt-.5)*.09;float b=9.;vec3 r=c;for(int i=0;i<${a.length};i++){vec3 d=(q-p[i])*vec3(.9,1.15,.75);float e=dot(d,d);if(e<b){b=e;r=p[i];}}return r;`;
  const NES = '7c7c7c 0000fc 0000bc 4428bc 940084 a80020 a81000 881400 503000 007800 006800 005800 004058 000000 bcbcbc 0078f8 0058f8 6844fc d800cc e40058 f83800 e45c10 ac7c00 00b800 00a800 00a844 008888 f8f8f8 3cbcfc 6888fc 9878f8 f878f8 f85898 f87858 fca044 f8b800 b8f818 58d854 58f898 00e8d8 787878 fcfcfc a4e4fc b8b8f8 d8b8f8 f8b8f8 f8a4c0 f0d0b0 fce0a8 f8d878 d8f878 b8f8b8 b8f8d8 00fcfc'.split(' ');
  const G_ = {
    none: `return c;`, vivid: `float y=dot(c,vec3(.299,.587,.114));c=mix(vec3(y),c,1.32);return (c-.5)*1.08+.51;`, warm: `return c*vec3(1.07,1.,.84)+vec3(.015,.005,0);`, cool: `return c*vec3(.88,.99,1.1);`,
    grey: `float y=dot(c,vec3(.299,.587,.114));return vec3((y-.5)*1.08+.5);`, sepia: `float y=dot(c,vec3(.299,.587,.114));return mix(vec3(.13,.07,.03),vec3(1.,.93,.78),y);`,
    pea: `float y=floor(clamp(pow(dot(c,vec3(.299,.587,.114)),.85)*3.+dt,0.,3.));return y<1.?vec3(.06,.22,.06):y<2.?vec3(.19,.38,.19):y<3.?vec3(.545,.675,.06):vec3(.608,.737,.06);`,
    pocket: `float y=floor(clamp(pow(dot(c,vec3(.299,.587,.114)),.85)*3.+dt,0.,3.));return mix(vec3(.11,.12,.1),vec3(.77,.8,.72),y/3.);`,
    amber: `float y=dot(c,vec3(.299,.587,.114));return vec3(1.,.69,.12)*pow(y,1.1)*1.12+vec3(.04,.018,0);`, phos: `float y=dot(c,vec3(.299,.587,.114));return vec3(.22,1.,.38)*pow(y,1.1)*1.06+vec3(0,.035,.01);`, visor: `float y=dot(c,vec3(.4,.45,.15));return vec3(pow(y,.95)*1.05,0,0);`,
    cga: pal(['000000', '55ffff', 'ff55ff', 'ffffff']), ega: pal('000000 0000aa 00aa00 00aaaa aa0000 aa00aa aa5500 aaaaaa 555555 5555ff 55ff55 55ffff ff5555 ff55ff ffff55 ffffff'.split(' ')), c64: pal('000000 ffffff 813338 75cec8 8e3c97 56ac4d 2e2c9b edf171 8e5029 553800 c46c71 4a4a4a 7b7b7b a9ff9f 706deb b2b2b2'.split(' ')), nes: pal(NES),
    bit8: `return floor(clamp(c,0.,1.)*vec3(7,7,3)+dt)/vec3(7,7,3);`, psx: `return floor(clamp(c,0.,1.)*31.+dt)/31.;`
  };
  /* the art styles: u is the place, c what is there */
  const STY = {
    oil: `vec3 m[4],q[4];for(int k=0;k<4;k++){m[k]=vec3(0);q[k]=vec3(0);}vec2 r=vec2(1.6)*M/O;for(int j=0;j<=4;j++)for(int i=0;i<=4;i++){vec2 d=vec2(i,j);vec3 a=tx(u+vec2(-d.x,-d.y)*r).rgb,b=tx(u+vec2(d.x,-d.y)*r).rgb,e=tx(u+d*r).rgb,f=tx(u+vec2(-d.x,d.y)*r).rgb;m[0]+=a;q[0]+=a*a;m[1]+=b;q[1]+=b*b;m[2]+=e;q[2]+=e*e;m[3]+=f;q[3]+=f*f;}float lo=1e9;vec3 z=c;for(int k=0;k<4;k++){m[k]/=25.;vec3 w=abs(q[k]/25.-m[k]*m[k]);float t=w.r+w.g+w.b;if(t<lo){lo=t;z=m[k];}}return z;`,
    sketch: `float e=ed(u,1.4);float g=hs(floor(gl_FragCoord.xy/M));float y=lm(c);return vec3(clamp(1.05-e*2.6-(1.-y)*.28*(.6+.8*g),0.,1.))*vec3(1.,.985,.95);`,
    ink: `float e=ed(u,1.2),y=lm(c);return vec3(clamp(1.-smoothstep(.12,.42,e),0.,1.)*(y<.22?.08:1.))*vec3(.98,.96,.9);`,
    hatch: `vec2 g=gl_FragCoord.xy/M;float y=lm(c),w=1.;if(y<.8&&mod(g.x+g.y,7.)<1.)w=.15;if(y<.58&&mod(g.x-g.y,7.)<1.)w=.15;if(y<.38&&mod(g.x+g.y-3.5,7.)<1.)w=.15;if(y<.2&&mod(g.x-g.y-3.5,7.)<1.)w=.15;return vec3(w)*vec3(1.,.98,.93);`,
    water: `vec2 r=vec2(3.)*M/O;vec2 w=vec2(hs(floor(u*O/M/5.)),hs(floor(u*O/M/5.)+7.))-.5;vec3 a=vec3(0);for(int i=0;i<8;i++){float t=float(i)*.785;a+=tx(u+(vec2(cos(t),sin(t))*1.3+w)*r).rgb;}a/=8.;a=floor(a*9.+.5)/9.;float e=ed(u,2.);return mix(a,vec3(1),.16)*(1.-e*.5)*(.95+.05*hs(floor(gl_FragCoord.xy/M/2.)));`,
    neon: `vec3 a=tx(u+vec2(M/O.x,0)*1.5).rgb-tx(u-vec2(M/O.x,0)*1.5).rgb,b=tx(u+vec2(0,M/O.y)*1.5).rgb-tx(u-vec2(0,M/O.y)*1.5).rgb;return clamp(sqrt(a*a+b*b)*2.6,0.,1.)*(.7+.6*c)+c*.08;`,
    emboss: `vec2 r=M/O*1.3;float a=lm(tx(u-r).rgb)-lm(tx(u+r).rgb);return clamp(vec3(.5+a*1.9)*mix(vec3(.72,.74,.78),c+.35,.25)*1.4,0.,1.);`,
    blue: `float e=ed(u,1.3);vec2 g=mod(gl_FragCoord.xy/M,24.);float l=g.x<1.||g.y<1.?.09:0.;return vec3(.05,.2,.46)+vec3(.8,.9,1.)*clamp(e*2.4,0.,1.)+l;`,
    news: `vec2 g=gl_FragCoord.xy/M;float a=.62;vec2 p=mat2(cos(a),-sin(a),sin(a),cos(a))*g/4.5;vec2 f=fract(p)-.5;float d=smoothstep(.09,-.09,length(f)-.68*sqrt(1.-lm(c)));return mix(vec3(.93,.9,.82),vec3(.1),d);`,
    stitch: `vec2 n=vec2(8.)*M,g=floor(gl_FragCoord.xy/n),f=fract(gl_FragCoord.xy/n);vec3 a=tx((g+.5)*n/O).rgb;float x=min(abs(f.x-f.y),abs(f.x+f.y-1.));return mix(vec3(.87,.84,.78)*.9,a*(1.12-x*1.1),smoothstep(.3,.2,x));`,
    brick: `vec2 n=vec2(14.)*M,g=floor(gl_FragCoord.xy/n),f=fract(gl_FragCoord.xy/n)-.5;vec3 a=tx((g+.5)*n/O).rgb;float d=length(f),b=smoothstep(.31,.28,d);float h=dot(normalize(f+1e-4),vec2(-.6,.8))*smoothstep(.2,.3,d)*b;float e=max(abs(f.x),abs(f.y));return a*(.86+.12*b+.42*h)*smoothstep(.5,.455,e)+.02;`,
    glass: `vec2 n=vec2(26.)*M,p=gl_FragCoord.xy/n,g=floor(p);float a=9.,b=9.;vec2 w=vec2(0);for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 q=g+vec2(i,j),z=q+vec2(hs(q),hs(q+31.));float d=length(z-p);if(d<a){b=a;a=d;w=z;}else if(d<b)b=d;}return tx(w*n/O).rgb*1.25*smoothstep(.02,.09,b-a);`,
    ascii: `vec2 n=vec2(6.,10.)*M,g=floor(gl_FragCoord.xy/n),f=floor(fract(gl_FragCoord.xy/n)*vec2(6.,10.));vec3 a=tx((g+.5)*n/O).rgb;float y=lm(a);float s=0.;if(f.x<5.&&f.y>1.&&f.y<9.){float h=hs(vec2(f.x,f.y)+floor(y*9.)*13.);s=step(h,y*1.05);if(y>.16&&f.x==2.)s=max(s,.7);if(y<.05)s=0.;}return a/max(max(a.r,max(a.g,a.b)),.2)*s;`,
    thermal: `float y=clamp(lm(c)*1.12,0.,1.);return clamp(vec3(smoothstep(.25,.65,y)+.35*smoothstep(.02,.22,y)*(1.-smoothstep(.22,.5,y)),smoothstep(.5,.9,y),smoothstep(0.,.25,y)*(1.-smoothstep(.35,.6,y))+smoothstep(.88,1.,y)),0.,1.);`,
    nightcam: `float y=pow(lm(c),.62);float n=hs(floor(gl_FragCoord.xy/M/1.5)+floor(tm*10.)*STILL);float d=length(v-.5);return vec3(.16,1.,.32)*(y*.95+n*.09)*(1.15-d*1.05);`,
    xray: `float y=1.-lm(c);return vec3(.75,.9,1.)*pow(y,1.5)*1.08;`,
    holo: `float y=lm(c);float s=.72+.28*sin(gl_FragCoord.y/M*1.4-tm*4.*STILL);return vec3(.2,.85,1.)*(y*1.15+.04+ed(u,1.4)*.8)*s;`,
    duo: `float y=smoothstep(.2,.75,lm(c));return mix(vec3(.1,.08,.35),vec3(1.,.78,.3),y);`,
    chalk: `float e=ed(u,1.5),n=hs(floor(gl_FragCoord.xy/M));return vec3(.13,.2,.17)+vec3(.95,.97,.9)*clamp(e*2.,0.,1.)*(.55+.6*n)+c*.12;`
  };
  // every number the last pass can take, with what it is when it does nothing
  const NUM = { sharp: 0, glow: 0, glowsize: 50, glowcut: 12, bend: 0, round: 0, scan: 100, mask: 100, bleed: 0, flick: 0,
    bright: 100, contrast: 100, gamma: 100, sat: 100, vib: 0, hue: 0, temp: 0, tint: 0, shadow: 0, light: 0, black: 0, steps: 0, blur: 0, vig: 0, grain: 0, grainsize: 1, fringe: 0, cvdamt: 100, eyes: 0, split: 0,
    tilt: 0, zoom: 100, panx: 0, pany: 0, crop: 0, wave: 0, swirl: 0, fish: 0, kalei: 0, mosaic: 0, glitch: 0, haze: 0, ghost3d: 0, spot: 0, styleamt: 100, dither: 50, outline: 0 };
  const PICK = { invert: false, flipx: false, flipy: false, turn: 0, cvd: 'off', style: 'none' };
  const TWO = ['blend', 'calm'];                                                                // these need the frame before
  const CVD = { protan: 'mat3(1.,.303,.303,0.,.697,-.176,0.,0.,.873)', deutan: 'mat3(1.,.262,.262,0.,.738,-.21,0.,0.,.948)', tritan: 'mat3(.965,0.,0.,-.332,1.,0.,.367,0.,1.)' };
  const live = set => { const on = {}; for (const k in NUM) if (set[k] !== undefined && set[k] !== NUM[k]) on[k] = 1; return on; };
  const last = (set, still) => {
    const on = live(set), has = k => k in on, scr = set.scr in S_ ? set.scr : 'none', col = set.col in G_ ? set.col : 'none', sty = set.style in STY ? set.style : '';
    const warp = [], P = k => 'p_' + k;
    if (has('zoom') || has('crop') || has('panx') || has('pany')) warp.push(`u=(u-.5)/(${has('zoom') ? 'p_zoom' : '1.'}*(1.+${has('crop') ? 'p_crop*2.' : '0.'}))+.5+vec2(${has('panx') ? '-p_panx' : '0.'},${has('pany') ? '-p_pany' : '0.'})*.5;`);
    if (has('tilt') || set.turn) warp.push(`{float a=${has('tilt') ? 'p_tilt*3.14159' : '0.'}+${(+set.turn || 0) / 180 * Math.PI + .000001};vec2 q=(u-.5)*vec2(O.x/O.y,1.);q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;${/90|270/.test(set.turn) ? 'q*=O.x/O.y;' : ''}u=q/vec2(O.x/O.y,1.)+.5;}`);
    if (set.flipx) warp.push('u.x=1.-u.x;'); if (set.flipy) warp.push('u.y=1.-u.y;');
    if (has('kalei')) warp.push('{vec2 q=(u-.5)*vec2(O.x/O.y,1.);float n=floor(p_kalei*100.+.5)+1.,a=atan(q.y,q.x),z=6.28318/n;a=abs(mod(a,z)-z*.5);q=vec2(cos(a),sin(a))*length(q);u=q/vec2(O.x/O.y,1.)+.5;u=abs(mod(u+1.,2.)-1.);}');
    if (has('fish')) warp.push('{vec2 q=u*2.-1.;float r=dot(q,q);q*=1.+p_fish*.55*(r-1.)*(p_fish>0.?1.:.6);u=q*.5+.5;}');
    if (has('swirl')) warp.push('{vec2 q=(u-.5)*vec2(O.x/O.y,1.);float r=length(q),a=p_swirl*4.*smoothstep(.75,0.,r);q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;u=q/vec2(O.x/O.y,1.)+.5;}');
    if (has('wave')) warp.push('u+=vec2(sin(u.y*13.+tm*1.7*STILL),cos(u.x*11.+tm*1.3*STILL))*.018*p_wave;');
    if (has('haze')) warp.push('u.x+=(sin(u.y*90.+tm*5.*STILL)+sin(u.y*47.-tm*3.*STILL))*.0022*p_haze*smoothstep(1.,.1,u.y);');
    if (has('glitch')) warp.push('{float t=floor(tm*5.)*STILL,b=floor(u.y*18.);float h=hs(vec2(b,t));if(h>1.-p_glitch*.3)u.x+=(hs(vec2(b+3.,t))-.5)*.09*p_glitch;}');
    if (has('mosaic')) warp.push('{vec2 n=O/(1.+p_mosaic*60.*M);u=(floor(u*n)+.5)/n;}');
    const LW = 'vec3(.299,.587,.114)';
    return HEAD + '#define STILL ' + (still ? '0.' : '1.') + '\n#define SL ' + (has('scan') ? 'p_scan' : '1.') + '\n#define MK ' + (has('mask') ? 'p_mask' : '1.') + '\n' + Object.keys(on).map(k => 'uniform float p_' + k + ';').join('') + TOOLS.replace('\n#define PI', `
#define PI`).replace('vec3 li(vec3 c)', `vec4 t0(vec2 u){vec4 c=texture(T,u);return any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1)))?vec4(0,0,0,c.a):c;}
vec4 tx(vec2 u){${has('fringe') ? 'vec2 d=(u-.5)*.012*p_fringe;vec4 a=t0(u);a.r=t0(u+d).r;a.b=t0(u-d).b;' : 'vec4 a=t0(u);'}${has('ghost3d') ? 'vec4 g3=t0(u+vec2(.012*p_ghost3d,0.)),h3=t0(u-vec2(.012*p_ghost3d,0.));a.r=dot(g3.rgb,vec3(.299,.587,.114));a.gb=h3.gb;' : ''}${has('blur') ? 'vec2 z=p_blur*9.*M/O;for(int i=0;i<8;i++){float q=float(i)*.785;a+=t0(u+vec2(cos(q),sin(q))*z)+t0(u+vec2(cos(q+.4),sin(q+.4))*z*.5);}a/=17.;' : ''}return a;}
float lm(vec3 c){return dot(c,${LW});}
float ed(vec2 u,float z){vec2 r=z*M/O;float a=lm(tx(u+vec2(-r.x,r.y)).rgb),b=lm(tx(u+vec2(0,r.y)).rgb),c=lm(tx(u+r).rgb),d=lm(tx(u-vec2(r.x,0)).rgb),e=lm(tx(u+vec2(r.x,0)).rgb),f=lm(tx(u-r).rgb),g=lm(tx(u-vec2(0,r.y)).rgb),h=lm(tx(u+vec2(r.x,-r.y)).rgb);vec2 q=vec2(c+2.*e+h-a-2.*d-f,a+2.*b+c-f-2.*g-h);return length(q)*.7;}
vec3 li(vec3 c)`) + `
vec4 scr(vec2 u){${S_[scr]}}vec3 col(vec3 c,float dt){${G_[col]}}
${sty ? `vec3 sty(vec2 u,vec3 c){${STY[sty]}}` : ''}
void main(){vec2 u=v;float ed_=1.;
${has('bend') || has('round') ? `{vec2 q=u*2.-1.;${has('bend') ? 'q*=1.+p_bend*.1*vec2(q.y*q.y,q.x*q.x*1.25);' : ''}u=q*.5+.5;vec2 asp=vec2(O.x/O.y,1.);vec2 a=abs(q)*asp;float r=.012+${has('bend') ? 'p_bend*.05' : '0.'}+${has('round') ? 'p_round*.5' : '0.'};vec2 d=max(a-(asp-r),0.);ed_=smoothstep(r,r-.012,length(d));}` : ''}
${warp.join('\n')}
vec4 a=tx(u),raw=texture(T,v);
${has('sharp') ? 'if(p_sharp>0.){vec2 r=vec2(1)/O;vec4 b=tx(u+vec2(0,r.y)),d=tx(u-vec2(r.x,0)),f=tx(u+vec2(r.x,0)),h=tx(u-vec2(0,r.y));vec3 mn=min(min(b.rgb,d.rgb),min(f.rgb,h.rgb)),mx=max(max(b.rgb,d.rgb),max(f.rgb,h.rgb)),hm=min(mn,a.rgb)/(4.*mx+1e-4),hx=(1.-max(mx,a.rgb))/(4.*mn-4.-1e-4),lb=max(-hm,hx);float l=max(-.1875,min(max(max(lb.r,lb.g),lb.b),0.))*p_sharp;a.rgb=(l*(b.rgb+d.rgb+f.rgb+h.rgb)+a.rgb)/(4.*l+1.);}' : ''}
vec4 c=${scr === 'none' ? 'a' : 'mix(a,scr(u),K)'};
${has('bleed') ? 'c.r=max(c.r,mix(c.r,(tx(u+vec2(3.*M/O.x,0.)).r+tx(u-vec2(3.*M/O.x,0.)).r+tx(u+vec2(6.*M/O.x,0.)).r)*.36,p_bleed));' : ''}
${has('flick') ? 'c.rgb*=1.-p_flick*.09*(.5+.5*sin(tm*9.*STILL+u.y*3.))-p_flick*.05*step(.97,fract(u.y*.7-tm*.13*STILL));' : ''}
${has('glow') ? `{float b=log2(S.y/L.y)+${has('glowsize') ? '(p_glowsize-.5)*3.' : '0.'};vec3 g=textureLod(T,u,b+1.6).rgb*.4+textureLod(T,u,b+2.6).rgb*.35+textureLod(T,u,b+3.8).rgb*.25;float ct=${has('glowcut') ? 'p_glowcut' : '.12'};g=max(g-ct,0.)/max(1.-ct,.1);c.rgb=1.-(1.-clamp(c.rgb,0.,1.))*(1.-min(g*p_glow,1.));}` : ''}
${sty ? `c.rgb=mix(c.rgb,sty(u,c.rgb),${has('styleamt') ? 'p_styleamt' : '1.'});c.a=max(c.a,a.a);` : ''}
${has('outline') ? 'c.rgb*=1.-smoothstep(.1,.45,ed(u,1.2))*p_outline;' : ''}
vec3 h=c.a>.004?c.rgb/max(c.a,.004):c.rgb;
${has('bright') ? 'h*=p_bright;' : ''}${has('contrast') ? 'h=(h-.5)*p_contrast+.5;' : ''}${has('black') ? 'h=(h-p_black*.25)/(1.-p_black*.25);' : ''}h=max(h,0.);
${has('gamma') ? 'h=pow(h,vec3(1./max(p_gamma,.05)));' : ''}${has('shadow') ? 'h+=p_shadow*.45*(1.-smoothstep(0.,.5,lm(h)))*(p_shadow>0.?1.-h:h);' : ''}${has('light') ? 'h+=p_light*.4*smoothstep(.5,1.,lm(h))*(p_light>0.?1.-h:h);' : ''}
${has('temp') ? 'h*=vec3(1.+p_temp*.28,1.+p_temp*.03,1.-p_temp*.32);' : ''}${has('tint') ? 'h*=vec3(1.+p_tint*.14,1.-p_tint*.2,1.+p_tint*.14);' : ''}${has('sat') ? 'h=mix(vec3(lm(h)),h,p_sat);' : ''}${has('vib') ? '{float s=max(h.r,max(h.g,h.b))-min(h.r,min(h.g,h.b));h=mix(vec3(lm(h)),h,1.+p_vib*(1.-s));}' : ''}
${has('hue') ? '{float a=p_hue*3.14159265;vec3 q=vec3(.57735);h=h*cos(a)+cross(q,h)*sin(a)+q*dot(q,h)*(1.-cos(a));}' : ''}${has('eyes') ? 'h*=mix(vec3(1.),vec3(1.,.82,.52),p_eyes);' : ''}
${set.cvd in CVD ? `h=mix(h,${CVD[set.cvd]}*h,${has('cvdamt') ? 'p_cvdamt' : '1.'});` : ''}${has('steps') ? '{float n=max(2.,26.-p_steps*24.);h=floor(clamp(h,0.,1.)*(n-1.)+.5)/(n-1.);}' : ''}${set.invert ? 'h=1.-clamp(h,0.,1.);' : ''}
ivec2 bq=ivec2(floor(u*L))&3;const float by[16]=float[](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);float dt=(by[bq.y*4+bq.x]+.5)/16.;${has('dither') ? 'dt=mix(.5,dt,p_dither*2.);' : ''}
${col === 'none' ? '' : 'h=mix(h,col(clamp(h,0.,1.),dt),K);'}
c.rgb=clamp(h,0.,1.)*(c.a>.004?c.a:1.);
${has('grain') ? `c.rgb+=(hs(floor(gl_FragCoord.xy/(M*${has('grainsize') ? '(p_grainsize*100.)' : '1.'}))+floor(tm*14.)*STILL)-.5)*p_grain*.42*c.a;` : ''}
${has('vig') ? '{vec2 q=v*2.-1.;c.rgb*=1.-p_vig*.55*smoothstep(.25,1.7,dot(q,q));}' : ''}
${has('spot') ? '{vec2 q=(v-.5)*vec2(O.x/O.y,1.);c.rgb*=mix(1.,smoothstep(.62,.18,length(q)),p_spot);c.a=max(c.a,p_spot);}' : ''}
${has('bend') || has('round') ? 'c.rgb*=ed_;c.a=max(c.a,1.-ed_);' : ''}${has('bend') ? '{vec2 q=v*2.-1.;c.rgb*=1.-p_bend*.11*dot(q,q);}' : ''}
${has('split') ? 'if(v.x<p_split)c=raw;if(abs(v.x-p_split)<M/O.x*1.2)c=vec4(1.);' : ''}
o=clamp(c,0.,1.);}`;
  };
  const MIX = HEAD + `uniform sampler2D B;uniform float p_blend,p_calm;void main(){vec4 a=texture(T,v),b=texture(B,v);vec4 c=mix(a,b,p_blend*.88);if(p_calm>0.){float m=mix(.5,.035,p_calm);c.rgb=b.rgb+clamp(c.rgb-b.rgb,vec3(-m),vec3(m));}o=c;}`;

  /* ================= one lens for each canvas ================= */
  window.ScreenLists = { HOW, SCR, COL, STYLE, NUM, PICK, TWO };
  window.ScreenShaders = kit => {
    const set = kit.set, { raf, wait, unwait, every, unevery } = kit, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lenses = new Map(); let on = false, forced = false, rule = null, page = null, bad = '', seen = 0;
    const shots = [], shoot = () => { const l = [...lenses.values()].sort((a, b) => b.cv.width * b.cv.height - a.cv.width * a.cv.height); if (!l.length) return; for (const f of shots.splice(0)) try { f(l[0]); } catch (e) { console.warn('ScreenKit picture:', e.message); } };
    const need2 = () => { const h = HOW.find(x => x[0] === set.how) || HOW[0]; return h; };

    class Lens {
      constructor(src) {
        this.src = src; this.kind = kit.kinds.get(src) || '2d'; this.tex = {}; this.prog = {}; this.ok = false; this.dirty = true; this.w = this.h = 0;
        this.host = document.createElement('screen-lens'); this.host.setAttribute('aria-hidden', 'true'); this.cv = document.createElement('canvas'); this.cv.style.cssText = 'display:block;pointer-events:none;box-sizing:border-box';
        this.host.attachShadow({ mode: 'open' }).append(this.cv);
        const g0 = HTMLCanvasElement.prototype.getContext; const gl = this.gl = g0.call(this.cv, 'webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
        if (!gl) { bad = 'This browser cannot run shaders here (WebGL 2 is off).'; return; }
        gl.__lens = true; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); this.fb = gl.createFramebuffer(); gl.bindVertexArray(gl.createVertexArray());
        this.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.drop(); lenses.delete(src); });
      }
      program(key, make) {
        if (this.prog[key]) return this.prog[key]; const gl = this.gl, sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, VS), b = sh(gl.FRAGMENT_SHADER, make());
        gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error('Shader ' + key + ': ' + (gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p))); bad = 'The ' + key + ' shader does not run on this graphics chip.'; this.prog[key] = key === 'copy' ? null : this.program('copy', () => HEAD + F.copy); return this.prog[key]; }
        const u = {}; for (const n of ['T', 'B', 'S', 'O', 'L', 'tm', 'K', 'M']) u[n] = gl.getUniformLocation(p, n); u.at = n => n in u ? u[n] : u[n] = gl.getUniformLocation(p, n); return this.prog[key] = { p, u };
      }
      texture(k, w, h) {
        const gl = this.gl; let t = this.tex[k]; if (!t) { t = this.tex[k] = { t: gl.createTexture(), w: 0, h: 0 }; }
        gl.bindTexture(gl.TEXTURE_2D, t.t);
        if (w && (t.w !== w || t.h !== h)) { t.w = w; t.h = h; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
      }
      grab() {                                                                                   // read the game's canvas while its picture is still there
        const gl = this.gl, s = this.src; if (!gl || !s.width || !s.height) return false; const t = this.texture('in');
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, s); } catch (e) { if (e.name === 'SecurityError') { bad = 'This game draws pictures from another site, so shaders cannot read it.'; this.dead = true; } return false; }
        t.w = s.width; t.h = s.height; return this.got = true;
      }
      pass(key, make, from, to, w, h, extra) {
        const gl = this.gl, p = this.program(key, make); if (!p) return; gl.useProgram(p.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, from.t);
        if (to) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to.t, 0); } else gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, w, h); gl.uniform1i(p.u.T, 0); gl.uniform2f(p.u.S, from.w, from.h); gl.uniform2f(p.u.O, w, h); if (extra) for (const k in extra) { const l = p.u.at(k), x = extra[k]; if (l) x.length ? gl.uniform2f(l, x[0], x[1]) : gl.uniform1f(l, x); }
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      raw() {                                                                                   // the picture as the game drew it, put on this lens for a moment to be copied
        const gl = this.gl, t = this.tex.in; this.cv.width = t.w; this.cv.height = t.h; this.pass('copy', () => HEAD + F.copy, t, null, t.w, t.h); this.dirty = true; return this.cv;
      }
      draw(now) {
        if (!this.got || this.dead || !this.cw) return; const gl = this.gl, s = this.src, max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        // the size shown: the canvas's own shape, as many dots as the detail setting asks for
        const d = kit.dens(), fitK = Math.min(this.cw * d / s.width, this.ch * d / s.height), lim = Math.min(1, 3840 / Math.max(s.width * fitK, 1), max / Math.max(s.width, s.height) / fitK);
        const stretch = this.fitting === 'fill'; const W = Math.max(8, Math.round((stretch ? this.cw * d : s.width * fitK) * lim)), Hh = Math.max(8, Math.round((stretch ? this.ch * d : s.height * fitK) * lim));
        if (this.cv.width !== W || this.cv.height !== Hh) { this.cv.width = W; this.cv.height = Hh; }
        let cur = this.tex.in; const small = set.up ? Math.max(kit.min, Hh / set.up) : 0;
        if (small && cur.h > small * 1.3) {                                                      // a game that keeps its own size is brought down to the size asked for first
          const h = Math.round(small), w = Math.max(8, Math.round(W * h / Hh)); gl.bindTexture(gl.TEXTURE_2D, cur.t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const t = this.texture('low', w, h); this.pass('mip', () => HEAD + F.mip, cur, t, w, h); cur = t;
        }
        if (set.aa) { const t = this.texture('aa', cur.w, cur.h); this.pass('fxaa', () => HEAD + F.fxaa, cur, t, cur.w, cur.h); cur = t; }
        const base = [cur.w, cur.h], how = need2(); let n = 0;
        if (set.up && how[0] !== 'none') {
          if (how[3]) while (cur.h < Hh * .92 && n < 4 && cur.w * how[3] <= max) { const f = how[3], t = this.texture('x' + n++, cur.w * f, cur.h * f); this.pass(how[0], () => HEAD + F[how[0]], cur, t, t.w, t.h); cur = t; }
          else if (cur.h < Hh) { const t = this.texture('x0', W, Hh); this.pass(how[0], () => HEAD.replace('precision highp int;', 'precision highp int;\n#define SOFT ' + (how[0] === 'xbrsoft' ? '1.9' : '.8') + '\n') + F[how[0]], cur, t, W, Hh); cur = t; }
        }
        this.from = base; this.to = [W, Hh];
        // the lines of a TV or the cells of an LCD need three dots each to be seen
        let lh = set.lines ? +set.lines : set.up ? base[1] : 240; const M = Math.max(1, Math.round(d / Math.max(.5, kit.shell ? kit.shell.k() * (kit.shell.doc.defaultView.devicePixelRatio || 1) : 1))); lh = Math.min(lh, Hh / ((set.lines ? 2 : 3) * Math.min(2, M))); const lw = lh * W / Hh;
        if (set.glow || cur.h > Hh * 1.4) { gl.bindTexture(gl.TEXTURE_2D, cur.t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
        const on = live(set), key = 'last ' + [set.scr, set.col, set.style, set.turn, set.flipx, set.flipy, set.invert, set.cvd, ...Object.keys(on)].join(' '), nums = { L: [lw, lh], tm: now / 1000 % 600, K: (set.k === undefined ? 100 : set.k) / 100, M }; for (const k in on) nums['p_' + k] = set[k] / 100;
        const mixed = Math.max(set.blend || 0, set.ghosts || 0), two = mixed || set.calm; let out = null; if (two) { this.flip = !this.flip; out = this.texture('sum', W, Hh); }
        this.pass(key, () => last(set, still), cur, out, W, Hh, nums);
        if (two) {
          const a = this.texture(this.flip ? 'was1' : 'was2', W, Hh), b = this.texture(this.flip ? 'was2' : 'was1', W, Hh), p = this.program('mix', () => MIX); gl.useProgram(p.p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b.t); gl.uniform1i(p.u.B, 1);
          this.pass('mix', () => MIX, out, a, W, Hh, { p_blend: mixed / 100, p_calm: (set.calm || 0) / 100 }); this.pass('copy', () => HEAD + F.copy, a, null, W, Hh);
        }
        if (!this.ok) { this.ok = true; this.src.setAttribute('data-lens', ''); }
      }
      place() {                                                                                  // same spot, same shape, same layer as the game's canvas
        const s = this.src, st = getComputedStyle(s), p = s.parentNode; if (!p) return false; const pos = st.position, loose = pos === 'static', ps = p.nodeType === 1 ? getComputedStyle(p).display : 'block', row = /flex|grid/.test(ps);
        const w = s.offsetWidth, h = s.offsetHeight; if (!w || !h || st.display === 'none' || st.visibility === 'hidden') { this.host.style.display = 'none'; this.cw = 0; return true; }
        const bw = parseFloat(st.borderLeftWidth) + parseFloat(st.borderRightWidth) + parseFloat(st.paddingLeft) + parseFloat(st.paddingRight), bh = parseFloat(st.borderTopWidth) + parseFloat(st.borderBottomWidth) + parseFloat(st.paddingTop) + parseFloat(st.paddingBottom);
        this.cw = w - bw; this.ch = h - bh; this.fitting = st.objectFit || 'fill'; const flow = loose && !row, first = loose && row;
        if (this.host.parentNode !== p || (first ? p.firstChild !== this.host : s.previousSibling !== this.host)) p.insertBefore(this.host, first ? p.firstChild : s);
        const z = loose ? '' : `z-index:${st.zIndex};`, hs = flow ? 'all:initial;display:flow-root;width:0;height:0;overflow:visible;pointer-events:none;' : `all:initial;display:block;position:${pos === 'fixed' ? 'fixed' : 'absolute'};left:0;top:0;width:0;height:0;overflow:visible;pointer-events:none;${z}`;
        if (this.hs !== hs) this.host.style.cssText = this.hs = hs; else if (this.host.style.display === 'none') this.host.style.display = flow ? 'flow-root' : 'block';
        const x = s.offsetLeft - (flow ? this.host.offsetLeft : 0), y = s.offsetTop - (flow ? this.host.offsetTop : 0);
        const cs = `display:block;pointer-events:none;box-sizing:border-box;width:${w}px;height:${h}px;margin:${y}px 0 0 ${x}px;border:solid transparent;border-width:${st.borderTopWidth} ${st.borderRightWidth} ${st.borderBottomWidth} ${st.borderLeftWidth};padding:${st.padding};object-fit:${st.objectFit};object-position:${st.objectPosition};border-radius:${st.borderRadius};transform:${st.transform};transform-origin:${st.transformOrigin};filter:${st.filter};clip-path:${st.clipPath};mix-blend-mode:${st.mixBlendMode};image-rendering:${st.imageRendering};${s.style.opacity ? 'opacity:' + s.style.opacity + ';' : ''}`;
        if (this.cs !== cs) this.cv.style.cssText = this.cs = cs; this.dirty = true; return true;
      }
      drop() { this.host.remove(); this.src.removeAttribute('data-lens'); if (this.gl) { const x = this.gl.getExtension('WEBGL_lose_context'); if (x && !this.gl.isContextLost()) x.loseContext(); this.gl = null; } this.got = this.ok = false; }
    }

    /* ---------- which canvases, and when ---------- */
    const area = c => c.offsetWidth * c.offsetHeight;
    function look() {
      if (!on) return; seen = performance.now(); const room = innerWidth * innerHeight, all = [...document.querySelectorAll('canvas')].filter(c => area(c) > room * .16 && c.width > 15 && c.height > 15).sort((a, b) => area(b) - area(a)).slice(0, 4);
      for (const [c, l] of lenses) if (!all.includes(c) || !c.isConnected) { l.drop(); lenses.delete(c); }
      for (const c of all) { let l = lenses.get(c); if (!l) { l = new Lens(c); if (!l.gl) continue; lenses.set(c, l); } if (kit.kinds.get(c)) l.kind = kit.kinds.get(c); l.place(); }
      overlay();
    }
    // a 3D canvas forgets its picture once it has been shown, so it is read at the end of the very task that drew it
    let queued = false; const due = new Set();
    const mark = gl => { if (!on || gl.__lens || gl.__off) return; const l = lenses.get(gl.canvas); if (!l) return; due.add(l); if (!queued) { queued = true; queueMicrotask(() => { queued = false; const now = performance.now(); for (const x of due) if (x.grab() && !(set.halfrate && (x.half = !x.half))) x.draw(now); due.clear(); if (shots.length) shoot(); }); } };
    const hook = () => { kit.GL.tap(); kit.GL.mark = mark; };
    let odd = false; function frame(now) {
      if (!on) return; if (now - seen > 600) look();
      const moving = !still && (set.scr === 'vhs' || set.wave || set.haze || set.glitch || set.grain || set.flick || /nightcam|holo/.test(set.style)); if (set.halfrate && (odd = !odd)) { wait(() => raf(frame), 0); return; }
      for (const l of lenses.values()) { if (l.kind !== 'gl') { if (kit.held() && l.got ? l.dirty || moving : l.grab()) l.draw(now); } else if (l.dirty || moving) l.draw(now); l.dirty = false; if (l.src.style.transform !== l.tf) { l.tf = l.src.style.transform; l.place(); } }
      wait(() => raf(frame), 0);                                                           // asked for after the game has asked, so the game draws first
    }

    /* ---------- games that draw with the page itself get the screens and colours as a sheet over the page ---------- */
    const CSSCOL = { vivid: 'saturate(1.35) contrast(1.06)', warm: 'sepia(.25) saturate(1.2)', cool: 'hue-rotate(-8deg) saturate(.95) brightness(.98)', grey: 'grayscale(1) contrast(1.08)', sepia: 'sepia(.85)', pea: 'grayscale(1) sepia(1) hue-rotate(45deg) saturate(2.4) brightness(.8)', pocket: 'grayscale(1) contrast(.85)', amber: 'grayscale(1) sepia(1) saturate(4) hue-rotate(-12deg)', phos: 'grayscale(1) sepia(1) hue-rotate(70deg) saturate(4)', visor: 'grayscale(1) sepia(1) hue-rotate(-50deg) saturate(7) brightness(.8)', psx: 'contrast(1.04)', bit8: 'contrast(1.12)', ega: 'contrast(1.35) saturate(1.4)', c64: 'saturate(.75)', nes: 'contrast(1.12) saturate(1.2)', cga: 'contrast(1.4) saturate(1.8)' };
    function overlay() {
      const want = on && !lenses.size && !kit.inner && document.body && (set.scr !== 'none' || set.col !== 'none' || set.bend) && !document.querySelector('iframe[data-screenkit-inner]');
      if (!want) { if (page) { page.remove(); page = null; } return; }
      if (!page) { page = document.createElement('screen-sheet'); page.setAttribute('aria-hidden', 'true'); } const f = document.fullscreenElement; const home = f && !/^(CANVAS|VIDEO|IFRAME)$/.test(f.tagName) ? f : document.documentElement; if (page.parentNode !== home) home.append(page);
      const line = 4, k = set.k / 100, crt = /arcade|grille|pro|curved|lottes|slot|scan|rf|svideo|vhs/.test(set.scr), grid = /lcd|dots|hand/.test(set.scr), bg = [];
      if (crt) { bg.push(`repeating-linear-gradient(0deg,rgba(0,0,0,${.32 * k}) 0 ${line / 2}px,transparent ${line / 2}px ${line}px)`); if (!/scan|rf|svideo|vhs/.test(set.scr)) bg.push(`repeating-linear-gradient(90deg,rgba(255,0,0,${.07 * k}) 0 1px,rgba(0,255,0,${.07 * k}) 1px 2px,rgba(0,0,255,${.07 * k}) 2px 3px)`); }
      if (grid) bg.push(`repeating-linear-gradient(0deg,rgba(0,0,0,${.22 * k}) 0 1px,transparent 1px 4px)`, `repeating-linear-gradient(90deg,rgba(0,0,0,${.22 * k}) 0 1px,transparent 1px 4px)`);
      if (set.scr === 'tone') bg.push(`radial-gradient(circle at 2px 2px,rgba(0,0,0,${.3 * k}) 1px,transparent 1.6px) 0 0/5px 5px`);
      if (set.bend || set.scr === 'curved') bg.push(`radial-gradient(ellipse at center,transparent 60%,rgba(0,0,0,${.5 * Math.max(set.bend / 100, .35)}) 120%)`);
      const c = CSSCOL[set.col]; page.style.cssText = `all:initial;position:fixed;inset:0;display:block;pointer-events:none;z-index:2147483500;${bg.length ? 'background:' + bg.join(',') + ';' : ''}${c ? `-webkit-backdrop-filter:${c};backdrop-filter:${c};` : ''}`;
    }

    function start() { if (on) return; on = true; hook(); if (!rule) { rule = document.createElement('style'); rule.textContent = 'canvas[data-lens]{opacity:0!important}'; } (document.head || document.documentElement).append(rule); look(); raf(frame); }
    function stop() { on = false; kit.GL.mark = null; for (const l of lenses.values()) l.drop(); lenses.clear(); if (page) { page.remove(); page = null; } if (rule) rule.remove(); }
    document.addEventListener('fullscreenchange', () => { if (on) look(); });

    const state = () => { const l = [...lenses.values()].filter(x => x.from).sort((a, b) => b.to[0] * b.to[1] - a.to[0] * a.to[1])[0]; return { on, bad, from: l && l.from, to: l && l.to, count: lenses.size }; };
    return { apply() { bad = ''; if (kit.lit() || forced) { start(); look(); for (const l of lenses.values()) l.dirty = true; } else stop(); overlay(); }, look, start, stop, force(v) { forced = v; this.apply(); }, saw() { if (on) wait(look, 0); }, state, lenses, snap: f => { shots.push(f); if ([...lenses.values()].some(l => l.kind !== 'gl')) raf(() => raf(() => { if (shots.length) shoot(); })); } };
  };
})();
