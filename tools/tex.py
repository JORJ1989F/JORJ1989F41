import numpy as np
from PIL import Image
from numba import njit,prange
import math
D='/home/claude/work/dl/';T=D+'hterr/addons/zylann.hterrain_demo/textures/ground/src/';Z=D+'dgreenheck-ez-tree-1.1.0/package/src/';R=D+'t3d/project/demo/assets/textures/';O='/home/claude/work/game/tex/'
S=1024
def L(p,m='RGB'): return Image.open(p).convert(m).resize((S,S),Image.LANCZOS)
def g(im): return np.asarray(im.convert('L'),float)/255
def nh(n,h): 
    a=np.asarray(n,float)[...,:3].copy();h=(h-h.min())/(h.max()-h.min()+1e-9);a[...,2]=h*255;return Image.fromarray(a.astype(np.uint8))
def norm(im,mean,con=1.0):
    a=(np.asarray(im,float)/255)**2.2;m=a.mean((0,1));a=(a/m-1)*con+1;a=np.clip(a*np.array(mean),0,1);return Image.fromarray((a**(1/2.2)*255).astype(np.uint8))
def nfromh(h,k):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;n=1/np.sqrt(dx*dx+dy*dy+1);return Image.fromarray(np.stack([(-dx*n*.5+.5)*255,(dy*n*.5+.5)*255,(n*.5+.5)*255],-1).astype(np.uint8))
def layer(i,alb,nr,h):
    alb.save(O+f'a{i}.jpg',quality=88);nh(nr,h).save(O+f'n{i}.jpg',quality=88,subsampling=0)
c=Image.open(R+'rock023_alb_ht.png');cn=Image.open(R+'rock023_nrm_rgh.png')
layer(0,norm(c.convert('RGB'),(.5,.5,.5),1.15),cn.convert('RGB'),np.asarray(c.getchannel('A'),float))
r=L(T+'rocks07/Rocks07_col.png');layer(1,norm(r,(.5,.5,.5),1.0),L(T+'rocks07/Rocks07_nrm.jpg'),g(L(T+'rocks07/Rocks07_disp.jpg')))
G=Image.open(R+'ground037_alb_ht.png');Gn=Image.open(R+'ground037_nrm_rgh.png')
layer(2,norm(G.convert('RGB'),(.5,.5,.5),1.0),Gn.convert('RGB'),np.asarray(G.getchannel('A'),float))
layer(3,norm(L(T+'grass/grass_albedo.png'),(.5,.5,.5),1.0),L(T+'grass/grass_normal.png'),g(L(T+'grass/grass_depth.png')))
# gravel: small tiled rubble mixed with sand grain
q=r.resize((S//4,S//4),Image.LANCZOS);t=Image.new('RGB',(S,S))
rot=[q,q.rotate(90),q.rotate(180),q.rotate(270)]
qh=L(T+'rocks07/Rocks07_disp.jpg').convert('L').resize((S//4,S//4),Image.LANCZOS);th=Image.new('L',(S,S));qt=L(T+'rocks07/Rocks07_nrm.jpg').resize((S//4,S//4),Image.LANCZOS)
for a in range(4):
    for b in range(4): t.paste(q,(a*S//4,b*S//4));th.paste(qh,(a*S//4,b*S//4))
s=np.asarray(norm(L(T+'sand/sand_albedo.png'),(.5,.5,.5),1.6),float);tt=np.asarray(norm(t,(.5,.5,.5),1.25),float)
lum=tt.mean(-1,keepdims=True);tt=lum*.8+tt*.2;mx=Image.fromarray(np.clip(tt*.65+s*.35,0,255).astype(np.uint8));H=np.asarray(th,float)/255
layer(4,mx,nfromh(H,7.),H)
layer(5,norm(L(T+'leaves/leaves_albedo.png'),(.5,.5,.5),.9),L(T+'leaves/leaves_normal.png'),g(L(T+'leaves/leaves_depth.png')))
# foliage cards
for n,f in(('pine','pine_color.png'),('leaf','ash_color.png')):
    im=Image.open(Z+'lib/assets/leaves/'+f).convert('RGBA').resize((512,512),Image.LANCZOS);a=np.asarray(im,float).copy();al=a[...,3:]/255
    from scipy.ndimage import distance_transform_edt as edt
    m=al[...,0]>.5;ix=edt(~m,return_distances=False,return_indices=True);rgb=a[...,:3][ix[0],ix[1]]
    Image.fromarray(np.dstack([rgb,a[...,3]]).astype(np.uint8)).save(O+n+'.png',optimize=True)
im=Image.open(D+'hterr/addons/zylann.hterrain_demo/textures/grass/grass_billboard.png').convert('RGBA').resize((256,256),Image.LANCZOS);im.save(O+'blade.png',optimize=True)
L(Z+'lib/assets/bark/pine_color_1k.jpg').resize((256,256),Image.LANCZOS).save(O+'bark.jpg',quality=85)
# --- noise
@njit(cache=True)
def hs(x,y,z,s):
    h=(x*374761393+y*668265263+z*2147483647+s*1442695041)&0xffffffff;h=((h^(h>>13))*1274126177)&0xffffffff;return ((h^(h>>16))&0xffffffff)/4294967296.
@njit(parallel=True,cache=True)
def worley(N,F,s):
    o=np.empty((N,N,N),np.float32)
    for k in prange(N):
        for j in range(N):
            for i in range(N):
                x=(i+.5)/N*F;y=(j+.5)/N*F;z=(k+.5)/N*F;a=int(x);b=int(y);c=int(z);m=9.
                for dz in(-1,0,1):
                    for dy in(-1,0,1):
                        for dx in(-1,0,1):
                            p=(a+dx)%F;q=(b+dy)%F;r=(c+dz)%F
                            u=a+dx+hs(p,q,r,s)-x;v=b+dy+hs(p,q,r,s+7)-y;w=c+dz+hs(p,q,r,s+13)-z
                            d=u*u+v*v+w*w
                            if d<m:m=d
                o[k,j,i]=1-min(1.,math.sqrt(m))
    return o
@njit(parallel=True,cache=True)
def perlin(N,F,s):
    o=np.empty((N,N,N),np.float32)
    for k in prange(N):
        for j in range(N):
            for i in range(N):
                x=(i+.5)/N*F;y=(j+.5)/N*F;z=(k+.5)/N*F;a=int(x);b=int(y);c=int(z);fx=x-a;fy=y-b;fz=z-c
                t=0.
                for dz in(0,1):
                    for dy in(0,1):
                        for dx in(0,1):
                            p=(a+dx)%F;q=(b+dy)%F;r=(c+dz)%F
                            th=hs(p,q,r,s)*6.2832;ph=hs(p,q,r,s+5)*2-1;sq=math.sqrt(1-ph*ph)
                            gr=(fx-dx)*math.cos(th)*sq+(fy-dy)*math.sin(th)*sq+(fz-dz)*ph
                            wx=fx if dx else 1-fx;wy=fy if dy else 1-fy;wz=fz if dz else 1-fz
                            t+=gr*wx**3*(wx*(wx*6-15)+10)*wy**3*(wy*(wy*6-15)+10)*wz**3*(wz*(wz*6-15)+10)
                o[k,j,i]=t
    return o
N=64
p=perlin(N,4,1)+.5*perlin(N,8,2)+.25*perlin(N,16,3);p=np.clip(p*.9+.5,0,1)
w=.625*worley(N,4,11)+.25*worley(N,8,12)+.125*worley(N,16,13)
pw=np.clip((p-(w-1))/(1-(w-1)),0,1);pw=(pw-pw.min())/(pw.max()-pw.min())
w2=.5*worley(N,8,21)+.3*worley(N,16,22)+.2*worley(N,24,23);w2=(w2-w2.min())/(w2.max()-w2.min())
A=np.zeros((512,512,3),np.uint8)
for k in range(64):
    y,x=(k//8)*64,(k%8)*64;A[y:y+64,x:x+64,0]=pw[k]*255;A[y:y+64,x:x+64,1]=w2[k]*255;A[y:y+64,x:x+64,2]=p[k]*255
Image.fromarray(A).save(O+'n3d.png',optimize=True)
@njit(parallel=True,cache=True)
def tile2(N,F,O_,s,rid):
    o=np.empty((N,N),np.float32)
    for j in prange(N):
        for i in range(N):
            t=0.;a=1.;n=0.;f=F
            for q in range(O_):
                x=(i+.5)/N*f;y=(j+.5)/N*f;ax=int(x);ay=int(y);fx=x-ax;fy=y-ay;v=0.
                for dy in(0,1):
                    for dx in(0,1):
                        an=hs((ax+dx)%f,(ay+dy)%f,q,s)*6.2832;wx=fx if dx else 1-fx;wy=fy if dy else 1-fy
                        v+=(math.cos(an)*(fx-dx)+math.sin(an)*(fy-dy))*wx**3*(wx*(wx*6-15)+10)*wy**3*(wy*(wy*6-15)+10)
                v*=1.5
                if rid:v=(1-abs(v)*2)
                t+=a*v;n+=a;a*=.5;f*=2
            o[j,i]=t/n
    return o
def nz(a,lo=.5,hi=99.5):
    l,h=np.percentile(a,[lo,hi]);return np.clip((a-l)/(h-l),0,1)
B=np.stack([nz(tile2(512,4,7,1,False)),nz(tile2(512,8,6,2,True)),nz(tile2(512,32,4,3,False))],-1)
Image.fromarray((B*255).astype(np.uint8)).save(O+'n2d.png',optimize=True)
