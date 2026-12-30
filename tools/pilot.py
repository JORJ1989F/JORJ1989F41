# sculpts the pilot's head, helmet, goggles, gloves, boots and harness as distance fields, then meshes them
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification as fs
from scipy.ndimage import map_coordinates
mx,mn=np.maximum,np.minimum
def smin(a,b,k): h=mx(k-np.abs(a-b),0)/k;return mn(a,b)-h*h*k*.25
def smax(a,b,k): return -smin(-a,-b,k)
def ln(*v): return np.sqrt(sum(x*x for x in v))
def ell(x,y,z,c,r): X,Y,Z=(x-c[0])/r[0],(y-c[1])/r[1],(z-c[2])/r[2];k0=ln(X,Y,Z);k1=ln(X/r[0],Y/r[1],Z/r[2]);return k0*(k0-1)/(k1+1e-9)
def sph(x,y,z,c,r): return ln(x-c[0],y-c[1],z-c[2])-r
def cap(x,y,z,a,b,ra,rb=None):
    rb=ra if rb is None else rb;d=[b[i]-a[i] for i in range(3)];q=sum(v*v for v in d)+1e-12;t=np.clip(((x-a[0])*d[0]+(y-a[1])*d[1]+(z-a[2])*d[2])/q,0,1);return ln(x-a[0]-d[0]*t,y-a[1]-d[1]*t,z-a[2]-d[2]*t)-(ra+(rb-ra)*t)
def box(x,y,z,c,h,r=0): X,Y,Z=np.abs(x-c[0])-h[0]+r,np.abs(y-c[1])-h[1]+r,np.abs(z-c[2])-h[2]+r;return ln(mx(X,0),mx(Y,0),mx(Z,0))+mn(mx(X,mx(Y,Z)),0)-r
def rr2(a,b,ha,hb,r): X,Y=np.abs(a)-ha+r,np.abs(b)-hb+r;return ln(mx(X,0),mx(Y,0))+mn(mx(X,Y),0)-r
OUT=[]
def mesh(f,lo,hi,s,part,tgt,ao=None,xf=None,mir=False,ex=None):
    ax=[np.arange(lo[i],hi[i]+s,s) for i in range(3)];X,Y,Z=np.meshgrid(*ax,indexing='ij');V=f(X,Y,Z);v,t,_,_=marching_cubes(V,0,spacing=(s,)*3);v=v+np.array(lo)
    if len(t)>tgt:v,t=fs.simplify(v.astype(np.float32),t.astype(np.int32),target_count=tgt)
    e=s*.5;P=lambda dx,dy,dz:f(v[:,0]+dx,v[:,1]+dy,v[:,2]+dz);n=np.stack([P(e,0,0)-P(-e,0,0),P(0,e,0)-P(0,-e,0),P(0,0,e)-P(0,0,-e)],-1);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    g=ao or f;A=np.ones(len(v))
    for h in(.004,.011,.024,.045):q=v+n*h;A-=np.clip((h-g(q[:,0],q[:,1],q[:,2]))/h,0,1)*.30
    A=np.clip(A,.12,1);E=np.zeros(len(v)) if ex is None else np.clip(ex(v[:,0],v[:,1],v[:,2]),0,1)
    fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]);flip=(fn*n[t[:,0]]).sum(1)<0;t=t.copy();t[flip]=t[flip][:,::-1]
    sets=[(v,n,t)]
    if xf is not None:
        a=[xf(v),xf(v+n*1e-3)];nn=(a[1]-a[0])/1e-3;nn/=np.linalg.norm(nn,axis=1,keepdims=True);d=np.linalg.det(np.stack([xf(np.eye(3)[i:i+1]*1.)[0]-xf(np.zeros((1,3)))[0] for i in range(3)]));sets=[(a[0],nn,t if d>0 else t[:,::-1])]
    if mir:q,m,u=sets[0];k=np.array([-1,1,1]);sets.append((q*k,m*k,u[:,::-1]))
    for q,m,u in sets:OUT.append((q,m,u,part,A,E))
    print(part,'verts',len(v)*len(sets),'tris',len(t)*len(sets))
# ---------- head, in head space: x side, u up, f face forward
def outer(x,u,f): return smin(ell(x,u,f,(0,.022,-.006),(.112,.124,.130)),box(x,u,f,(0,-.030,-.012),(.100,.050,.082),.045),.05)
def opening(x,u,f): return smax(smax(.034-f-.25*np.abs(u-.01)*(u<.01),u-.060-.10*np.abs(x),.012),smax(np.abs(x)-.082+.12*mx(.0-u,0),-u-.30,.01),.022)
def bottom(x,u,f): return -u-.082+.45*f+.0
def helmet(x,u,f):
    o=outer(x,u,f);d=smax(smax(o,-(o+.016),.004),-opening(x,u,f),.007);d=smax(d,bottom(x,u,f),.007)
    return d
def trim(x,u,f):
    o=outer(x,u,f);q=mx(np.abs(opening(x,u,f)+.001)-.0030,mx(np.abs(o+.006)-.0085,bottom(x,u,f)));w=mx(np.abs(bottom(x,u,f)+.001)-.0045,mx(np.abs(o+.006)-.0085,-opening(x,u,f)));return mn(q,w)-.0015
def skin(x,u,f):
    a=np.abs(x);d=ell(x,u,f,(0,.026,-.008),(.077,.092,.096));d=smin(d,cap(x,u,f,(0,-.042,.030),(0,-.086,.060),.053,.027),.045);d=smin(d,ell(a,u,f,(.038,-.026,.050),(.032,.036,.032)),.034)
    d=smin(d,cap(a,u,f,(.010,.030,.083),(.044,.026,.070),.0115),.020);d=smax(d,-sph(a,u,f,(.032,.008,.103),.0185),.014);d=smin(d,sph(a,u,f,(.031,.008,.077),.0125),.004)
    d=smin(d,cap(x,u,f,(0,.020,.088),(0,-.021,.1085),.0085,.0125),.012);d=smin(d,ell(a,u,f,(.0115,-.0265,.0985),(.0085,.0075,.0105)),.007);d=smax(d,-ell(a,u,f,(.0062,-.0335,.1035),(.0033,.0035,.0045)),.003)
    d=smin(d,cap(a,u,f,(0,-.0510,.0925),(.0215,-.0550,.0800),.0056,.0024),.008);d=smin(d,cap(a,u,f,(0,-.0618,.0900),(.0180,-.0588,.0790),.0066,.0026),.008);d=smax(d,-(cap(a,u,f,(0,-.0567,.0990),(.0230,-.0574,.0845),.0011)),.0022)
    d=smax(d,-cap(x,u,f,(0,-.038,.1020),(0,-.045,.1010),.0018),.005);d=smin(d,cap(a,u,f,(0,-.080,.070),(.012,-.084,.064),.0165),.022)
    d=smin(d,cap(x,u,f,(0,-.060,-.020),(0,-.165,-.040),.054,.060),.030);d=smax(d,-cap(a,u,f,(.026,-.100,.030),(.020,-.150,.020),.006),.016);return d
GR=lambda x,f:ln(x*1.02,f+.012)
def gog(x,u,f): t=np.arctan2(x,f+.012);s=t*.108;r=GR(x,f);d=rr2(s,u-.012+.10*s*s*8,.080,.036,.027);d=smax(d,-(ln(s,(u+.032)*.85)-.0235),.010);return r-.1180-.03*(u-.012),d
def frame(x,u,f): r,d=gog(x,u,f);return smax(smax(np.abs(r+.004)-.013,d,.005),-(d+.0085),.004)
def lens(x,u,f): r,d=gog(x,u,f);return smax(np.abs(r-.0035)-.0018,d+.006,.002)
def foam(x,u,f): r,d=gog(x,u,f);return smax(smax(np.abs(r+.030)-.024,d+.004,.004),-(d+.016),.004)
def strap(x,u,f): o=outer(x,u,f);return mx(np.abs(o-.0015)-.0022,np.abs(u-.014-.10*(f-.05))-.0125)-.0012 + (f>.075)*.05
def chin(x,u,f): a=np.abs(x);d=cap(a,u,f,(.088,-.070,.018),(.046,-.098,.046),.0036);d=mn(d,cap(a,u,f,(.046,-.098,.046),(0,-.112,.058),.0038));d=mn(d,cap(a,u,f,(.092,-.055,-.030),(.066,-.090,.032),.0034));return smin(d,box(a,u,f,(.050,-.096,.045),(.010,.007,.007),.003),.004)
def camb(x,u,f): d=box(x,u,f,(0,.171,.010),(.0310,.0205,.0140),.0045);d=smin(d,ln(x-.012,u-.176)-.0105+mx(np.abs(f-.024)-.0045,0)*3,.0015);d=mx(d,-(mx(ln(x-.012,u-.176)-.0070,.027-f)));d=mn(d,box(x,u,f,(0,.148,.004),(.007,.009,.007),.002));return mn(d,box(x,u,f,(0,.1395,.002),(.020,.0045,.022),.003))
allh=lambda x,u,f:mn(mn(mn(helmet(x,u,f),skin(x,u,f)),mn(frame(x,u,f),strap(x,u,f))),mn(chin(x,u,f),foam(x,u,f)))
noL=allh
C=np.array([0,-.004,.668]);HX=lambda v:np.stack([v[:,0],-v[:,2]*1.0,v[:,1]],-1)*.985+C
stub=lambda x,u,f:np.clip((-.030-u)/.018,0,1)*np.clip((f+.005)/.03,0,1)
lips=lambda x,u,f:np.clip(1-np.abs(u+.0565)/.0125,0,1)*np.clip(1-np.abs(x)/.027,0,1)*np.clip((f-.078)/.006,0,1)
mesh(helmet,(-.13,-.12,-.15),(.13,.16,.14),.0026,1,15000,allh,HX)
mesh(trim,(-.13,-.12,-.15),(.13,.16,.14),.0024,8,6500,allh,HX)
mesh(skin,(-.10,-.20,-.12),(.10,.10,.13),.0019,2,26000,allh,HX,ex=lambda x,u,f:np.where(lips(x,u,f)>.12,.5+.5*np.clip(lips(x,u,f)*3,0,1),stub(x,u,f)*.45))
mesh(frame,(-.14,-.05,-.02),(.14,.07,.14),.0021,8,9000,allh,HX)
mesh(foam,(-.14,-.05,-.02),(.14,.07,.14),.0024,8,4000,allh,HX)
mesh(lens,(-.14,-.05,-.02),(.14,.07,.14),.0016,7,5000,None,HX)
mesh(strap,(-.14,-.03,-.15),(.14,.05,.10),.0024,8,6000,None,HX,ex=lambda x,u,f:np.ones_like(x)*.6)
mesh(chin,(-.11,-.13,-.05),(.11,-.03,.08),.0018,8,5000,None,HX)
mesh(camb,(-.05,.12,-.03),(.05,.20,.05),.0016,6,6000,None,HX)
# ---------- glove: x along the arm to the fingertips, z across the hand (thumb toward the head), y the back of the hand
def glove(x,y,z):
    d=box(x,y,z,(.040,0,0),(.046,.0150,.0400),.0145);d=smin(d,cap(x,y,z,(-.040,.001,0),(.004,.001,0),.0345,.030)*.92,.020)
    for i,(zz,L) in enumerate(((.0310,.070),(.0100,.080),(-.0108,.074),(-.0310,.058))):
        a=(.080,.001,zz);b=(.080+L*.50,-.006,zz*1.05);c=(.080+L*.92,-.024-.004*i,zz*1.02);q=smin(cap(x,y,z,a,b,.0118,.0108),cap(x,y,z,b,c,.0108,.0090),.004);d=smin(d,q,.0055);d=smin(d,sph(x,y,z,(.082,.0105,zz),.0098),.010)
    t=smin(cap(x,y,z,(.014,-.002,.030),(.050,-.012,.062),.0155,.0125),cap(x,y,z,(.050,-.012,.062),(.080,-.022,.066),.0122,.0100),.005);d=smin(d,t,.014)
    d=smin(d,mx(np.abs(ln(y-.001,z)-.0365)-.0022,np.abs(x+.030)-.010)-.001,.003);return d
mesh(glove,(-.06,-.06,-.06),(.18,.05,.09),.0021,4,16000,None,lambda v:v*np.array([1.,1,1])+np.array([.905,-.030,.318]),True)
# ---------- boot, toe pointing back in flight: x side, h up from the sole, l toward the toe
def boot(x,h,l):
    w=.046-.10*mx(l-.09,0)**1.0*.35-.006*np.exp(-((l-.045)/.03)**2);xx=x+.012*np.clip(l,0,.2)*5*.5
    sole=smax(smax(np.abs(xx)-w-.004,np.abs(h-.013)-.013,.006),smax(l-.196+2.2*(np.abs(xx)/.09)**2*.05,-l-.078+1.4*(np.abs(xx)/.09)**2*.05,.006),.012)
    tread=np.abs(((l/.0195)%1)-.5)*.0195-.0030;sole=mx(sole,-(mx(tread,h-.0045)))
    up=smin(cap(xx,h,l,(0,.044,.148),(0,.066,.070),.0385,.0440),cap(xx,h,l,(0,.066,.070),(0,.098,-.004),.0440,.0510),.03);up=smin(up,cap(xx,h,l,(0,.052,-.030),(0,.12,-.018),.0430,.0520),.03);up=smax(up,.018-h,.006);d=smin(up,sole,.006)
    for i in range(6):t=i/5;c=(.084+t*.050,.112-.050*t);L=.126-t*.104;H=.104-t*.022+.018*np.exp(-((t-.1)/.4)**2);d=smin(d,cap(np.abs(xx),h,l,(0,H+.0085,L),(.020,H-.004,L+.006),.0034),.003)
    d=smin(d,mx(np.abs(cap(xx,h,l,(0,.10,-.010),(0,.19,-.012),.056))-.004,np.abs(h-.148)-.012)-.002,.004);return smax(d,h-.165,.006)
AN=np.array([.318,-.020,-1.045])
def bx(v):
    a=.30;h=v[:,1]-.105;l=v[:,2];y=-(h*np.cos(a)+l*np.sin(a)) ;z=-(l*np.cos(a)-h*np.sin(a));return np.stack([v[:,0]+AN[0],y+AN[1],z+AN[2]],-1)
mesh(boot,(-.07,-.004,-.10),(.07,.18,.21),.0026,5,16000,None,bx,True,ex=lambda x,h,l:np.clip((.026-h)/.004,0,1))
# ---------- parachute container and harness; x side, y away from the back, z toward the head
def rig(x,y,z):
    a=np.abs(x);w=.142-.055*np.clip((z-.30)/.12,0,1)**2-.10*np.clip((-.09-z)/.1,0,1)**2;t=.088-.030*np.clip((-.02-z)/.12,0,1)**1.5-.022*np.clip((z-.30)/.12,0,1)
    b=smax(smax(a-w,np.abs(z-.135)-.275,.05),np.abs(y-.135)-t,.052);b=b-.006*np.cos(np.clip((z-.02)/.18,-1,1)*3.14)*(1-a/.16)
    for zc,dp in((.215,.010),(.225,.004)):b=smax(b,-(np.abs(z-zc-.10*a*a/.02*.02)-.0016),dp*.6+.002) if dp>.005 else b
    b=smax(b,-(mx(np.abs(a-.052)-.0011,.16-y)),.0035);b=smin(b,mx(mx(a-.036,np.abs(z-.255)-.052),np.abs(y-.205)-.010)-.004,.008);b=smin(b,mx(mx(a-.043,np.abs(z-.085)-.070),np.abs(y-.216)-.005)-.004,.007);b=smin(b,cap(a,y,z,(.030,.222,.024),(.046,.222,.024),.0042),.003)
    r=smin(cap(a,y,z,(.088,.142,.335),(.102,.112,.405),.024,.021),cap(a,y,z,(.102,.112,.405),(.106,.030,.455),.021,.016),.02);r=mx(r,-(np.abs(a-.098)-.0010+mx(.105-y,0)));b=smin(b,r,.022)
    b=smin(b,cap(a,y,z,(.118,.100,-.075),(.135,.050,-.110),.020,.012),.02);b=smin(b,cap(x,y,z,(.060,.100,-.140),(.118,.096,-.138),.015),.006);return b
mesh(rig,(-.18,.0,-.19),(.18,.26,.48),.0036,3,26000,None,None,False,ex=lambda x,y,z:np.clip(1-np.abs(np.abs(x)-.075)/.010,0,1)*(y>.14)*(z<.20)*(z>-.02))
# the body under the straps, the same shape the suit is cut to
TZ=[-.30,-.16,-.04,.06,.18,.30,.40,.47,.52];TW=[.150,.170,.160,.146,.160,.178,.172,.120,.070];TF=[.100,.112,.098,.092,.108,.122,.108,.080,.055]
def bodyF(x,z): w=np.interp(z,TZ,TW);f=np.interp(z,TZ,TF);return f*np.sqrt(mx(1-(np.abs(x)/w)**2.4,0.))
def web(x,y,z):
    a=np.abs(x);s=(-y-bodyF(x,z)-.0045)*.8;t=np.abs(s)-.0022
    def band(ax,az,bx,bz,h): dx,dz=bx-ax,bz-az;q=dx*dx+dz*dz;k=np.clip(((a-ax)*dx+(z-az)*dz)/q,0,1);return ln(a-ax-dx*k,z-az-dz*k)-h
    m=mn(mn(band(.104,.455,.098,.25,.022),band(.098,.25,.092,.02,.022)),mn(band(.092,.02,.118,-.10,.022),band(.118,-.10,.142,-.20,.021)));c=band(0,.245,.1,.245,.0125);d=smax(t,mn(m,c),.0025)
    d=mn(d,mx(np.abs(s-.0035)-.004,mn(rr2(a-.050,z-.245,.014,.017,.004),rr2(a-.092,z-.015,.027,.012,.004)))-.001);d=smin(d,mx(mx(np.abs(a-.098)-.017,np.abs(z-.165)-.036),np.abs(s-.010)-.010)-.003,.006);return mx(d,y+.004)
mesh(web,(-.19,-.17,-.24),(.19,.0,.48),.0024,9,22000,None,None,False,ex=lambda x,y,z:np.clip(1-np.abs(np.abs(x)-.098)/.02,0,1)*(np.abs(z-.165)<.038)*(-y-bodyF(x,z)>.012))
q=np.concatenate([o[0] for o in OUT]);n=np.concatenate([o[1] for o in OUT]);p=np.concatenate([np.full(len(o[0]),o[3]) for o in OUT]);A=np.concatenate([o[4] for o in OUT]);E=np.concatenate([o[5] for o in OUT]);I=[];b=0
for o in OUT:I.append(o[2]+b);b+=len(o[0])
I=np.concatenate(I).astype(np.uint32);nv=len(q);assert np.abs(q).max()<1.6
head=np.array([nv,I.size],np.uint32).tobytes();body=np.round(q*20000).astype(np.int16).tobytes();body+=b'\0'*((-len(body))%4);nn=np.concatenate([np.round(n*127).astype(np.int8),np.zeros((nv,1),np.int8)],1).tobytes();at=np.stack([p,A*255,E*255,p*0],-1).round().astype(np.uint8).tobytes()
from PIL import Image
raw=head+body+nn+at+I.tobytes();B_=np.frombuffer(raw,np.uint8);W=2048;Hh=-(-len(B_)//W);im=np.zeros(W*Hh,np.uint8);im[:len(B_)]=B_;Image.fromarray(im.reshape(Hh,W),'L').save('/home/claude/work/game/data/pilot.png',optimize=True)
import os;print('total',nv,'verts',I.size//3,'tris',len(raw)/1e6,'MB raw',os.path.getsize('/home/claude/work/game/data/pilot.png')/1e6,'MB')
