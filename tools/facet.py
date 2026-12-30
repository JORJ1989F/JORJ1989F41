import numpy as np, math
from numba import njit, prange
from scipy.ndimage import gaussian_filter as gf
from PIL import Image
O='/home/claude/work/game/tex/'
@njit(cache=True)
def hs(x,y,s):
    h=(x*374761393+y*668265263+s*1442695041)&0xffffffff;h=((h^(h>>13))*1274126177)&0xffffffff;return ((h^(h>>16))&0xffffffff)/4294967296.
@njit(parallel=True,cache=True)
def vn(N,F,s,O_):
    o=np.zeros((N,N),np.float64)
    for j in prange(N):
        for i in range(N):
            t=0.;a=1.;n=0.;f=F
            for q in range(O_):
                x=(i+.5)/N*f;y=(j+.5)/N*f;ix=int(x);iy=int(y);u=x-ix;v=y-iy;u=u*u*(3-2*u);v=v*v*(3-2*v)
                A=hs(ix%f,iy%f,s+q);B=hs((ix+1)%f,iy%f,s+q);C=hs(ix%f,(iy+1)%f,s+q);D=hs((ix+1)%f,(iy+1)%f,s+q)
                t+=a*((A+(B-A)*u)*(1-v)+(C+(D-C)*u)*v-.5);n+=a;a*=.5;f*=2
            o[j,i]=t/n*2
    return o
@njit(parallel=True,cache=True)
def facet(N,FX,FY,s,wx,wy,wa,tilt,jit):
    # nearest-cell planes: every block has its own height and its own tilt
    h=np.empty((N,N));e=np.empty((N,N));c=np.empty((N,N))
    for j in prange(N):
        for i in range(N):
            x=((i+.5)/N+wa*wx[j,i])*FX;y=((j+.5)/N+wa*wy[j,i])*FY;ix=math.floor(x);iy=math.floor(y);b=9.;b2=9.;hb=0.;id=0.
            for dy in(-1,0,1):
                for dx in(-1,0,1):
                    p=(ix+dx)%FX;q=(iy+dy)%FY;px=ix+dx+.5+jit*(hs(p,q,s)-.5);py=iy+dy+.5+jit*(hs(p,q,s+1)-.5);u=x-px;v=y-py
                    d=max(abs(u*1.0+v*.25),abs(v*1.05-u*.2))*.75+.25*math.sqrt(u*u+v*v)
                    if d<b:b2=b;b=d;hb=(hs(p,q,s+2)-.5)+tilt*((hs(p,q,s+3)-.5)*u*2+(hs(p,q,s+4)-.5)*v*2);id=hs(p,q,s+5)
                    elif d<b2:b2=d
            h[j,i]=hb;e[j,i]=b2-b;c[j,i]=id
    return h,e,c
def make(name,N,octs,seed,vert,strata,rel):
    wx=vn(N,3,seed+90,8)+.42*vn(N,14,seed+92,6);wy=vn(N,3,seed+91,8)+.42*vn(N,14,seed+93,6);H=np.zeros((N,N));tone=np.zeros((N,N));crack=np.ones((N,N))
    for k,(fx,fy,amp,tl) in enumerate(octs):
        h,e,c=facet(N,fx,fy,seed+k*11,wx,wy,.06/(1+k*.55),tl,.92);gate=np.clip(.75+vn(N,5+k*2,seed+60+k,3)*1.3,.15,1.25)
        H+=h*amp*gate;tone+=(c-.5)*amp*1.1;w=.020*(1+k*.3);cg=np.clip(.1+vn(N,4+k*3,seed+160+k,4)*2.4,0,1);crack*=1-[.8,.6,.35,.12,0][k]*np.clip(1-e/w,0,1)**1.3*cg
    y=(np.arange(N)+.5)[:,None]/N
    if strata: # bedding: harder and softer layers
        b=vn(N,1,seed+70,1)*0;p=y+.012*wx+.02*wy;lay=np.zeros((N,N))
        for f,a in((7,1.),(17,.6),(43,.35),(97,.18)):
            id_=np.floor(p*f);r=np.vectorize(lambda q:hs(int(q)%f,3,seed+f))(np.unique(id_));m=dict(zip(np.unique(id_),r));lay+=a*(np.interp(id_.ravel(),list(m.keys()),list(m.values())).reshape(N,N)-.5)
            fr=p*f-id_;crack*=1-.13*a**.5*np.clip(1-np.minimum(fr,1-fr)/.05,0,1)*np.clip(.6+vn(N,9,seed+f,4)*2.2-.35,0,1)
        H+=lay*strata;tone+=lay*.25
    H+=vn(N,5,seed+35,8)*.9+vn(N,24,seed+33,6)*.30+vn(N,90,seed+34,4)*.09
    H-=(1-crack)*.16
    if vert: # water-worn vertical grooves
        a=vn(N,1,seed+5,1)*0
        g=np.zeros((N,N))
        xs=(np.arange(N)+.5)/N
        base=vn(N,16,seed+44,5);g=np.repeat(base.mean(0,keepdims=True),N,0)*3+vn(N,30,seed+45,3)*.15;H+=g*vert
    H=(H-H.mean())/H.std()
    H=.72*H+.28*gf(H,.8,mode='wrap')
    gx=(np.roll(H,-1,1)-np.roll(H,1,1))*.5*N/1024*rel;gy=(np.roll(H,-1,0)-np.roll(H,1,0))*.5*N/1024*rel
    gx=np.tanh(gx/2.6)*2.6;gy=np.tanh(gy/2.6)*2.6;n=1/np.sqrt(gx*gx+gy*gy+1);nx,ny=-gx*n,-gy*n
    ao=np.ones((N,N))
    for s,k in((3,.55),(9,.42),(26,.34),(70,.22)):
        s=s*N/2048;ao*=np.clip(1-k*np.clip((gf(H,s,mode='wrap')-H)*1.05+.12,0,1.3),.12,1)
    ao*=.35+.65*crack;ao=np.clip(ao/np.percentile(ao,86),0,1)
    edge=np.clip((H-gf(H,2.2*N/2048,mode='wrap'))*1.6,0,1)
    t=tone-gf(tone,200,mode='wrap')*.5;t=t/(t.std()+1e-9)*.06+vn(N,7,seed+80,6)*.16+vn(N,60,seed+81,4)*.10+edge*.16;t=.5*(1+t);t*=.72+.28*np.clip(ao*1.25,0,1)
    warm=np.clip(.5+vn(N,4,seed+82,5)*.55+(tone/(tone.std()+1e-9))*.07,0,1);hh=np.clip((H+2.6)/5.2,0,1)
    f=lambda *a:Image.fromarray((np.clip(np.stack(a,-1),0,1)*255+.5).astype(np.uint8)[::-1])
    f(nx*.5+.5,-ny*.5+.5,hh).save(O+name+'n.jpg',quality=86,subsampling=0);f(t,ao,warm).save(O+name+'c.jpg',quality=86,subsampling=0)
    L=np.array([.55,.55,.63]);sh=np.clip(nx*L[0]-(ny)*-L[1]*-1+n*L[2],0,1);im=t*2*.5*(sh*1.5*(.35+.65*ao)+.22*ao);return np.clip(im,0,1)**.4545
if __name__=='__main__':
    N=2048
    a=make('r0',N,[(4,5,1.0,2.0),(9,12,.70,2.0),(20,26,.46,1.9),(45,58,.28,1.9),(97,125,.11,1.6)],7,.16,.10,20)
    b=make('r1',N,[(4,4,1.0,2.2),(9,9,.66,2.1),(20,21,.44,2.0),(45,43,.27,1.9),(101,97,.11,1.6)],31,0,0,20)
    Image.fromarray((np.concatenate([a,b],1)*255).astype(np.uint8)).resize((2048,1024),Image.LANCZOS).save('/home/claude/ref/fac.jpg',quality=90)
