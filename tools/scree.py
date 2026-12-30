import numpy as np,math
from numba import njit,prange
from facet import vn,hs,gf,Image,O
@njit(parallel=True,cache=True)
def stones(N,F,s,pr,asp):
    H=np.full((N,N),-1.);T=np.zeros((N,N));W=np.zeros((N,N))
    for j in prange(N):
        for i in range(N):
            x=(i+.5)/N*F;y=(j+.5)/N*F;ix=int(x);iy=int(y);b=-1.
            for dy in(-1,0,1):
                for dx in(-1,0,1):
                    p=(ix+dx)%F;q=(iy+dy)%F
                    if hs(p,q,s)>pr:continue
                    r=.36+.34*hs(p,q,s+1);u=x-(ix+dx+.5+.8*(hs(p,q,s+2)-.5));v=y-(iy+dy+.5+.8*(hs(p,q,s+3)-.5))
                    a=hs(p,q,s+4)*6.283;c=math.cos(a);e=math.sin(a);u,v=(u*c+v*e)/r,(-u*e+v*c)/r*(1+asp*hs(p,q,s+5))
                    d=0.
                    for k in range(6):
                        an=k*1.0472+.8*(hs(p+k*7,q,s+6)-.5);d=max(d,(u*math.cos(an)+v*math.sin(an))/(.72+.34*hs(p,q+k*5,s+7)))
                    if d>1:continue
                    z=r*(min(1.,(1-d)*(2.+2.5*hs(p,q,s+8)))*.62+.30*((hs(p,q,s+9)-.5)*u+(hs(p,q,s+10)-.5)*v)+.25*hs(p,q,s+11))
                    if z>b:b=z;H[j,i]=z;T[j,i]=hs(p,q,s+12);W[j,i]=hs(p,q,s+13)
    return H,T,W
def make(N=2048,TILE=24.):
    H=vn(N,60,5,5)*.05+vn(N,8,9,4)*.12;tone=vn(N,50,6,5)*.5;warm=vn(N,20,8,4)*.4;und=vn(N,3,12,4)*.55
    for F,pr,s in((330,1.,1),(190,.9,31),(105,.75,61),(60,.55,91),(33,.34,121),(18,.2,151),(9,.10,181)):
        z,t,w=stones(N,F,s*13,pr,.7);sz=TILE/F;k=np.clip(.5+vn(N,4+F//30,s+7,3)*1.4,0,1);k=1. if F>150 else k
        z=np.where(z>-.5,z*sz*(1 if F>40 else .85)-(1-k)*sz*1.2+np.minimum(gf(H,N/F*.3,mode='wrap'),H+sz*.4)-sz*.12,-9);m=z>H;H=np.where(m,z,H);tone=np.where(m,(t-.5)*1.1,tone);warm=np.where(m,(w-.5),warm)
    rough=vn(N,120,77,4)*.03;H=H+rough;px=TILE/N
    h=.75*H+.25*gf(H,.8,mode='wrap');gx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*px)*.55;gy=(np.roll(h,-1,0)-np.roll(h,1,0))/(2*px)*.55
    gx=np.tanh(gx/2.2)*2.2;gy=np.tanh(gy/2.2)*2.2;n=1/np.sqrt(gx*gx+gy*gy+1);nx,ny=-gx*n,-gy*n
    ao=np.ones((N,N))
    for s,k in((3,.5),(9,.5),(26,.45),(70,.3)):ao*=np.clip(1-k*np.clip((gf(H,s,mode='wrap')-H)/(s*px)*1.3+.05,0,1.4),.1,1)
    ao=np.clip(ao/np.percentile(ao,84),0,1)
    t=.5+tone*.24+vn(N,70,81,4)*.07;t*=.78+.22*np.clip(ao*1.2,0,1);wm=np.clip(.5+warm*.6,0,1);lo,hi=np.percentile(H,.3),np.percentile(H,99.8);hh=np.clip((H-lo)/(hi-lo),0,1);print('height range m',hi-lo,'mean',hh.mean())
    f=lambda *a:Image.fromarray((np.clip(np.stack(a,-1),0,1)*255+.5).astype(np.uint8)[::-1])
    f(nx*.5+.5,-ny*.5+.5,hh).save(O+'r2n.jpg',quality=84,subsampling=0);f(t,ao,wm).save(O+'r2c.jpg',quality=84,subsampling=0)
    L=np.array([.55,.55,.63]);sh=np.clip(nx*L[0]+ny*L[1]+n*L[2],0,1);im=t*(sh*1.5*(.35+.65*ao)+.22*ao);Image.fromarray((np.clip(im,0,1)**.4545*255).astype(np.uint8)).save('/home/claude/ref/scr.jpg',quality=88)
make()
