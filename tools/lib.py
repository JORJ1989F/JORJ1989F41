import numpy as np, numba as nb, heapq, math
from numba import njit, prange
@njit(cache=True,inline='always')
def _h(ix,iy,s):
    h=(ix*374761393+iy*668265263+s*1442695041)&0xffffffff
    h=((h^(h>>13))*1274126177)&0xffffffff
    return (h^(h>>16))&0xffffffff
@njit(cache=True)
def gn(x,y,s):
    ix=int(math.floor(x));iy=int(math.floor(y));fx=x-ix;fy=y-iy
    u=fx*fx*fx*(fx*(fx*6-15)+10);v=fy*fy*fy*(fy*(fy*6-15)+10)
    def g(a,b,dx,dy):
        an=_h(a,b,s)*(6.283185307/4294967296.0);return math.cos(an)*dx+math.sin(an)*dy
    a=g(ix,iy,fx,fy);b=g(ix+1,iy,fx-1,fy);c=g(ix,iy+1,fx,fy-1);d=g(ix+1,iy+1,fx-1,fy-1)
    return 1.5*((a+(b-a)*u)+((c+(d-c)*u)-(a+(b-a)*u))*v)
@njit(cache=True)
def fbm1(x,y,o,s,g=0.5):
    a=1.;t=0.;n=0.
    for i in range(o):
        t+=a*gn(x,y,s+i*17);n+=a;a*=g;x,y=1.6*x+1.2*y,-1.2*x+1.6*y
    return t/n
@njit(cache=True)
def ridge1(x,y,o,s,g=0.5):
    a=1.;t=0.;n=0.;p=1.
    for i in range(o):
        v=1-abs(gn(x,y,s+i*31));v*=v
        t+=a*v*p;n+=a;p=min(1.,v*1.6);a*=g;x,y=1.6*x+1.2*y,-1.2*x+1.6*y
    return t/n
@njit(parallel=True,cache=True)
def fbm(X,Z,f,o,s,g=0.5):
    r=np.empty(X.shape,np.float32)
    for j in prange(X.shape[0]):
        for i in range(X.shape[1]): r[j,i]=fbm1(X[j,i]*f,Z[j,i]*f,o,s,g)
    return r
@njit(parallel=True,cache=True)
def ridged(X,Z,f,o,s,g=0.5):
    r=np.empty(X.shape,np.float32)
    for j in prange(X.shape[0]):
        for i in range(X.shape[1]): r[j,i]=ridge1(X[j,i]*f,Z[j,i]*f,o,s,g)
    return r
@njit(cache=True)
def pfill(h,eps,sink):
    H,W=h.shape;o=h.copy();done=np.zeros((H,W),np.bool_);q=[(0.0,0)];q.pop()
    for i in range(W):
        for j in (0,H-1):
            heapq.heappush(q,(np.float64(o[j,i]),j*W+i));done[j,i]=True
    for j in range(H):
        for i in (0,W-1):
            if not done[j,i]: heapq.heappush(q,(np.float64(o[j,i]),j*W+i));done[j,i]=True
    for j in range(H):
        for i in range(W):
            if sink[j,i] and not done[j,i]:
                heapq.heappush(q,(np.float64(o[j,i]),j*W+i));done[j,i]=True
    while q:
        v,k=heapq.heappop(q);j=k//W;i=k%W
        for dj in(-1,0,1):
            for di in(-1,0,1):
                a=j+dj;b=i+di
                if a<0 or b<0 or a>=H or b>=W or done[a,b]:continue
                done[a,b]=True
                if o[a,b]<v+eps:o[a,b]=v+eps
                heapq.heappush(q,(np.float64(o[a,b]),a*W+b))
    return o
@njit(cache=True)
def recv(h,dx,sink):
    H,W=h.shape;n=H*W;r=np.arange(n);L=np.ones(n,np.float32)
    for j in range(1,H-1):
        for i in range(1,W-1):
            k=j*W+i;b=0.
            if sink[j,i]:continue
            for dj in(-1,0,1):
                for di in(-1,0,1):
                    if dj==0 and di==0:continue
                    d=dx*(1.41421356 if dj and di else 1.);s=(h[j,i]-h[j+dj,i+di])/d
                    if s>b:b=s;r[k]=(j+dj)*W+i+di;L[k]=d
    return r,L
@njit(cache=True)
def order(r):
    n=r.size;c=np.zeros(n+1,np.int64)
    for k in range(n):c[r[k]+1]+=1
    for k in range(n):c[k+1]+=c[k]
    don=np.empty(n,np.int64);p=c.copy()
    for k in range(n):don[p[r[k]]]=k;p[r[k]]+=1
    st=np.empty(n,np.int64);m=0;q=np.empty(n,np.int64);t=0
    for k in range(n):
        if r[k]==k:
            q[0]=k;t=1
            while t:
                t-=1;a=q[t];st[m]=a;m+=1
                for e in range(c[a],c[a+1]):
                    if don[e]!=a:q[t]=don[e];t+=1
    return st
@njit(cache=True)
def area(r,st,cell):
    A=np.full(r.size,cell,np.float32)
    for m in range(r.size-1,-1,-1):
        k=st[m]
        if r[k]!=k:A[r[k]]+=A[k]
    return A
@njit(cache=True)
def spl(h,dx,Kdt,m,U,maxs,sink):
    H,W=h.shape;r,L=recv(h,dx,sink);st=order(r);A=area(r,st,dx*dx);f=h.ravel()
    Uf=U.ravel();Kf=Kdt.ravel();Mf=maxs.ravel()
    for q in range(f.size):
        k=st[q];e=r[k]
        if e!=k:
            c=Kf[k]*A[k]**m/L[k];v=(f[k]+Uf[k]+c*f[e])/(1+c)
            lim=f[e]+Mf[k]*L[k]
            f[k]=min(v,lim)
    return A.reshape(H,W)
@njit(cache=True)
def drops(h,N,seed,cap=4.,er=.3,dep=.3,inert=.08,ev=.015,grav=4.,life=90,rad=2,hard=None):
    np.random.seed(seed);H,W=h.shape;D=np.zeros((H,W),np.float32)
    ws=[];tot=0.
    for a in range(-rad,rad+1):
        for b in range(-rad,rad+1):
            w=rad+.5-math.sqrt(a*a+b*b)
            if w>0:ws.append((a,b,w));tot+=w
    for n in range(N):
        x=np.random.random()*(W-8)+4;y=np.random.random()*(H-8)+4;dx=dy=0.;sp=1.;wa=1.;sd=0.
        for it in range(life):
            i=int(x);j=int(y);u=x-i;v=y-j
            a=h[j,i];b=h[j,i+1];c=h[j+1,i];d=h[j+1,i+1]
            gx=(b-a)*(1-v)+(d-c)*v;gy=(c-a)*(1-u)+(d-b)*u;hh=a*(1-u)*(1-v)+b*u*(1-v)+c*(1-u)*v+d*u*v
            dx=dx*inert-gx*(1-inert);dy=dy*inert-gy*(1-inert);l=math.sqrt(dx*dx+dy*dy)
            if l<1e-6:break
            dx/=l;dy/=l;x+=dx;y+=dy
            if x<4 or y<4 or x>W-5 or y>H-5:break
            I=int(x);J=int(y);U=x-I;V=y-J
            nh=h[J,I]*(1-U)*(1-V)+h[J,I+1]*U*(1-V)+h[J+1,I]*(1-U)*V+h[J+1,I+1]*U*V;dh=nh-hh
            c0=max(-dh,.02)*sp*wa*cap
            if sd>c0 or dh>0:
                q=min(dh,sd) if dh>0 else (sd-c0)*dep
                sd-=q;D[j,i]+=q
                h[j,i]+=q*(1-u)*(1-v);h[j,i+1]+=q*u*(1-v);h[j+1,i]+=q*(1-u)*v;h[j+1,i+1]+=q*u*v
            else:
                q=min((c0-sd)*er,-dh);sd+=q
                for (p,r,w) in ws:h[j+p,i+r]-=q*w/tot
                D[j,i]-=q
            sp=math.sqrt(max(sp*sp-dh*grav*.1,0.));wa*=1-ev
    return D
@njit(cache=True)
def thermal(h,dx,tan,it,rate=.25):
    H,W=h.shape
    for n in range(it):
        for j in range(1,H-1):
            for i in range(1,W-1):
                b=0.;bj=j;bi=i;bd=1.
                for dj in(-1,0,1):
                    for di in(-1,0,1):
                        if dj==0 and di==0:continue
                        d=dx*(1.41421356 if dj and di else 1.);e=(h[j,i]-h[j+dj,i+di])-tan[j,i]*d
                        if e>b:b=e;bj=j+dj;bi=i+di
                if b>0:h[j,i]-=b*rate;h[bj,bi]+=b*rate
@njit(parallel=True,cache=True)
def pathdist(X,Z,px,pz,ps):
    D=np.empty(X.shape,np.float32);S=np.empty(X.shape,np.float32)
    for j in prange(X.shape[0]):
        for i in range(X.shape[1]):
            b=1e18;s=0.
            x=X[j,i];z=Z[j,i]
            for k in range(px.size-1):
                ax=px[k];az=pz[k];vx=px[k+1]-ax;vz=pz[k+1]-az
                t=((x-ax)*vx+(z-az)*vz)/(vx*vx+vz*vz+1e-9);t=0. if t<0 else 1. if t>1 else t
                q=(x-ax-vx*t)**2+(z-az-vz*t)**2
                if q<b:b=q;s=ps[k]+t*(ps[k+1]-ps[k])
            D[j,i]=math.sqrt(b);S[j,i]=s
    return D,S
def grid(N,s):
    a=((np.arange(N)+.5-N/2)*s).astype(np.float64);return np.meshgrid(a,a)
def ss(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def mix(a,b,t): return a+(b-a)*t
def catmull(P,n=24):
    P=np.asarray(P,float);Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]);o=[]
    for k in range(1,len(Q)-2):
        for t in np.arange(n)/n:
            a,b,c,d=Q[k-1:k+3];o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    o.append(P[-1]);return np.array(o)
def grad(h,s): gz,gx=np.gradient(h,s);return gx,gz
def hillshade(h,s,az=315,al=40):
    gx,gz=grad(h,s);n=1/np.sqrt(gx*gx+gz*gz+1);a=np.radians(az);e=np.radians(al)
    lx,lz,ly=np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e)
    return np.clip((-gx*lx-gz*lz+ly)*n,0,1)

@njit(parallel=True,cache=True)
def planes(X,Z,f,s,tilt):
    # broken rock: nearest-block planes, each with its own height and tilt; second output is the distance to the block's edge
    r=np.empty(X.shape,np.float32);e=np.empty(X.shape,np.float32)
    for j in prange(X.shape[0]):
        for i in range(X.shape[1]):
            x=X[j,i]*f;y=Z[j,i]*f;ix=int(math.floor(x));iy=int(math.floor(y));b=9.;b2=9.;h=0.
            for a in(-1,0,1):
                for c in(-1,0,1):
                    p=ix+a;q=iy+c;u=x-(p+.5+.9*(_h(p,q,s)/4294967296.-.5));v=y-(q+.5+.9*(_h(p,q,s+1)/4294967296.-.5))
                    d=max(abs(u+v*.3),abs(v-u*.25))*.7+.3*math.sqrt(u*u+v*v)
                    if d<b:b2=b;b=d;h=(_h(p,q,s+2)/4294967296.-.5)+tilt*((_h(p,q,s+3)/4294967296.-.5)*u*2+(_h(p,q,s+4)/4294967296.-.5)*v*2)
                    elif d<b2:b2=d
            r[j,i]=h;e[j,i]=b2-b
    return r,e
def crag(h,X,Z,sl,seed,amt=1.):
    wx=fbm(X,Z,1/95,4,seed+1);wz=fbm(X,Z,1/95,4,seed+2);k=ss(.38,.85,sl)*(.45+.55*ss(-.3,.35,fbm(X,Z,1/380,3,seed+3)))*amt;o=np.zeros_like(h)
    for q,(l,a,t,w) in enumerate(((78,9.,1.9,26),(34,5.,1.9,11),(16,2.6,1.7,5),(8,1.3,1.3,2))):
        r,e=planes((X+w*wx).astype(np.float64),(Z+w*wz).astype(np.float64),1/l,seed+7*q,t);o+=a*r-a*.16*np.clip(1-e/.10,0,1)
    return (h+o*k).astype(np.float32)
