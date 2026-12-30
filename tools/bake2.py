import sys,os,json,time,heapq
from maps import *
from bake import enc,up,bandmap,terrace,OUT,PRE,M
from bake import N as NN
from scipy.ndimage import gaussian_filter as gf, map_coordinates, maximum_filter, minimum_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from PIL import Image
KE=dict(valley=1.,peak=.9,spires=1.,towers=.35,karst=.10,mesa=.25,sea=.7,caldera=.35)
def route(h,s,w,sl,riv):
    # cheapest road across the map: gentle ground, dry feet
    n=h.shape[0];f=128;q=n//f;H=h.reshape(f,q,f,q).mean((1,3));G=sl.reshape(f,q,f,q).mean((1,3));dx=s*q;C=1+(G/.10)**2+20*(G>.45)
    if w is not None:C=np.where(h.reshape(f,q,f,q).min((1,3))<w+2.5,1e4,C)
    C=C+7*(np.repeat(np.repeat(riv,2,0),2,1).reshape(f,q,f,q).max((1,3))>.3)
    C=C+3*np.maximum(H-np.percentile(H,8),0)/300;id=np.arange(f*f).reshape(f,f);r,c_,v=[],[],[]
    for dj,di in((0,1),(1,0),(1,1),(1,-1)):
        a=id[:f-dj,max(0,-di):f-max(0,di)];b=id[dj:,max(0,di):f+min(0,di)];d=np.hypot(dj,di);cc=(C.flat[a.ravel()]+C.flat[b.ravel()])*.5*d+np.abs(H.flat[a.ravel()]-H.flat[b.ravel()])/dx*6;r+=[a.ravel(),b.ravel()];c_+=[b.ravel(),a.ravel()];v+=[cc,cc]
    g=coo_matrix((np.concatenate(v),(np.concatenate(r),np.concatenate(c_))),shape=(f*f,f*f)).tocsr();best=None
    for A,B in((id[4:-4,0],id[4:-4,-1]),(id[0,4:-4],id[-1,4:-4])):
        src=A[np.argsort(C.flat[A]+H.flat[A]/60)[:3]];D,Pd=dijkstra(g,indices=src,return_predecessors=True)
        i,j=np.unravel_index(np.argmin(D[:,B]),(len(src),len(B)));e=D[i,B[j]]
        if best is None or e<best[0]:
            p=[B[j]]
            while p[-1]!=src[i]:p.append(Pd[i,p[-1]])
            best=(e,p)
    e,p=best
    if e/len(p)>7:return None
    j,i=np.unravel_index(np.array(p),(f,f));x=((i+.5)/f-.5)*n*s;z=((j+.5)/f-.5)*n*s;x=np.r_[x[0],gf(x[1:-1],1.6,mode='nearest'),x[-1]];z=np.r_[z[0],gf(z[1:-1],1.6,mode='nearest'),z[-1]];return list(zip(x[::2],z[::2]))
def run(c):
    t0=time.time();sd=c['seed'];v0=c['valley'];H=c['H'];kind=c['kind'];sp=c.get('sp',3. if H<2000 else 3.5);w=c.get('water',0. if kind=='sea' else None);sty=c;name=c['id']
    c.setdefault('band',[]);c.setdefault('terr',(28,.4));ke=KE[kind]*c.get('ke',1.);vb=c.get('vb',v0+H*.15);pk=c.get('pk',v0+H*1.15);wl=-1e9 if w is None else w
    Xf,Zf=grid(M,64.);hf=base(c,Xf,Zf,0).astype(np.float32);skf=(hf<np.maximum(vb+30,gf(hf,40)-.2*(pk-vb)+70*fbm(Xf,Zf,1/2500,2,sd+12)))|(hf<wl);hf=pfill(hf,.01,skf);U=np.zeros_like(hf)
    if kind not in('mesa','karst'):
        for i in range(12):spl(hf,64.,np.where(skf,0,1.3e-2*min(ke,1.)).astype(np.float32),.45,U,np.full_like(hf,1.5),skf)
        hf+=60*(ridged(Xf,Zf,1/700,4,sd+20)-.4)*ss(max(vb,wl),pk,hf);thermal(hf,64.,np.full_like(hf,1.3),6)
    sm=sp*4;Xm,Zm=grid(M,sm);hm=base(c,Xm,Zm,1).astype(np.float32);steep={'valley':(1.2,2.8),'peak':(1.2,2.8),'spires':(1.3,3.2),'towers':(3.,6.),'karst':(4.,8.),'mesa':(2.5,5.),'sea':(1.7,4.4),'caldera':(2.3,4.8)}[kind]
    if kind!='karst':
        skm=(hm<v0+25)|(hm<wl+1)|((np.maximum(np.abs(Xm),np.abs(Zm))>M*sm*.3)&(hm<np.maximum(vb+30,gf(hm,60)-.1*(pk-vb))));h0_=hm.copy();hm=pfill(hm,.004,skm);dp=gf(np.minimum(hm-h0_,110),1.);U=np.zeros_like(hm);T=(steep[0]+(steep[1]-steep[0])*ss(-.25,.35,fbm(Xm,Zm,1/700,3,sd+30))).astype(np.float32)
        for i in range(18):
            spl(hm,sm,np.where(skm,0,2.4e-3*ke).astype(np.float32),.45,U,T,skm)
            if i%6==5:thermal(hm,sm,T,2)
    if kind!='karst':hm=hm-dp*.5+ss(1,14,dp)*(9*fbm(Xm,Zm,1/260,4,sd+45)+5*fbm(Xm,Zm,1/90,3,sd+46))
    hm=bandmap(hm,c,Xm,Zm);e=np.maximum(np.abs(Xm),np.abs(Zm))/(M*sm/2);F=map_coordinates(hf,[Zm/64+M/2-.5,Xm/64+M/2-.5],order=3);hm=mix(hm,F,ss(.7,.97,e)).astype(np.float32)
    X,Z=grid(NN,sp);h=up(hm,NN,4);gx,gz=grad(gf(h,3),sp);sl=np.hypot(gx,gz);a=ss(.3,1.1,sl);rug=c.get('rug',1.)*(.5 if kind in('mesa','karst') else 1.);land=ss(wl-2,wl+12,h) if w is not None else 1.
    h=h+land*(a*rug*(42*(ridged(X,Z,1/330,5,sd+50,.52)-.42)+9*fbm(X,Z,1/70,4,sd+51))+(1-a)*(4*fbm(X,Z,1/170,4,sd+52)+1.2*fbm(X,Z,1/45,3,sd+53)));h=h.astype(np.float32)
    n=int(420000*min(1.,.35+ke*.65));dep=drops(h,n,sd,rad=2,life=70,er=.26*min(1,.4+ke*.6));gx,gz=grad(gf(h,1.2),sp);sl=np.hypot(gx,gz);h=terrace(h,c,X,Z,sl).astype(np.float32)
    gx,gz=grad(gf(h,2.5),sp);h=crag(h,X,Z,np.hypot(gx,gz),sd+300,c.get('crag',1.)*(1. if kind!='karst' else .7));dep+=drops(h,n//2,sd+5,rad=1,life=50,er=.2)
    if c.get('ret'):return h,hm,hf
    if w is not None:h=np.where(np.abs(h-w)<.5,w+.5*np.sign(h-w+1e-3),h).astype(np.float32)
    meta=dict(name=name,sp=sp,water=w);hs=h.reshape(M,2,M,2).mean((1,3));Xs,Zs=grid(M,sp*2);gx,gz=grad(gf(hs,1),sp*2);sl=np.hypot(gx,gz)
    # water that runs
    sk0=np.zeros(hs.shape,bool) if w is None else hs<w;fh=pfill(hs.astype(np.float32),.003,sk0);r,Ld=recv(fh,sp*2,sk0);A=area(r,order(r),(sp*2)**2).reshape(M,M);flow=ss(np.log(6e3),np.log(4e5),np.log(A));riv=np.zeros(hs.shape,np.float32)
    if not c.get('dry') and kind not in('sea','karst','caldera') and (w is None or kind=='valley'):
        big=(A>(2.2e6 if kind!='mesa' else 3.5e6)).astype(np.float32);d=gf(big,1.5)*3.;riv=ss(.35,.75,d).astype(np.float32);cv=up2(gf(np.maximum(hs-fh,0)*0+big*3.4,2.),NN);h=(h-np.minimum(cv*1.6,2.4)).astype(np.float32);hs=h.reshape(M,2,M,2).mean((1,3))
    roads=[];rd=np.full(h.shape,1e9,np.float32)
    if not c.get('noroad'):
        P_=route(h,sp,w,np.repeat(np.repeat(sl,2,0),2,1),riv)
        if P_ is not None:
            W=catmull(P_,20);d=np.r_[0,np.cumsum(np.hypot(*np.diff(W,axis=0).T))];q=np.arange(0,d[-1],6.);x=np.interp(q,d,W[:,0]);z=np.interp(q,d,W[:,1]);y=map_coordinates(gf(h,3),[z/sp+NN/2-.5,x/sp+NN/2-.5],order=1,mode='nearest');y=gf(y,9,mode='nearest')
            if w is not None:y=np.maximum(y,w+2.2)
            DD,SS=pathdist(X,Z,x,z,q);yy=np.interp(SS,q,y);h=np.where(DD<34,mix(yy-.12,h,ss(5.,26,DD)),h).astype(np.float32);roads.append([[round(float(a),2),round(float(b),2),round(float(e),2)] for a,b,e in zip(x,y,z)]);rd=DD
    meta['roads']=roads;hs=h.reshape(M,2,M,2).mean((1,3));gx,gz=grad(gf(hs,1),sp*2);sl=np.hypot(gx,gz);cur=gf(hs,6)-hs;tree=c['tree'];tw=130.
    tl=tree+tw*1.3*fbm(Xs,Zs,1/500,4,sd+100)-200*ss(.7,1.2,sl);ks=kind=='karst' or c.get('jungle');f=ss(tl+90,tl-90,hs)*ss(2.6 if ks else 1.35,1.5 if ks else .75,sl);clr=fbm(Xs,Zs,1/420,4,sd+101);flat=ss(.30,.10,gf(sl,4));lowl=ss(v0+260,v0+60,hs) if kind!='mesa' or not c.get('buttes') else 1.
    dens=c.get('dens',.16 if c['rock'] in('red','tan','iceland') or c.get('dry') else 1.)
    if dens<1:f*=ss(.10,.42,clr+.35*fbm(Xs,Zs,1/90,3,sd+110)+(dens-.16)*.8+.3*ss(.4,.9,flow)*(kind=='mesa'));f*=.55
    else:f*=ss(-.42,-.12,clr+.25*ss(.1,.4,sl));f*=1-flat*lowl*ss(-.35,.15,clr+.25)*(0 if kind=='karst' and w is None else 1)*(.5 if c.get('jungle') else 1)
    depo=gf(np.maximum(dep.reshape(M,2,M,2).mean((1,3)),0),1.5);hi=ss(v0+H*.08,v0+H*.3,hs);scree=ss(.40,.6,sl)*ss(1.05,.8,sl)*ss(.0,.25,cur/8+.6*fbm(Xs,Zs,1/180,4,sd+102)+ss(.4,2.2,depo)*.8)*(hi if kind not in('towers','mesa') else ss(v0+20,v0+120,hs))*(.35 if ks else 1)
    if kind=='towers':scree=np.maximum(scree,ss(.42,.6,sl)*ss(1.1,.85,sl)*ss(tree-250,tree+50,hs))
    if kind=='mesa':scree=np.maximum(scree,ss(.36,.55,sl)*ss(1.1,.8,sl)*.9)
    rds=rd.reshape(M,2,M,2).mean((1,3));f*=ss(7,14,rds);f*=1-ss(.72,.95,flow)*.9*(dens>=1);f*=1-ss(.3,.7,scree)*(.6 if ks else 1)
    if w is not None:f*=ss(w+2,w+7,hs);scree=np.maximum(scree,ss(w+4.5,w+1,hs)*(hs>w-6)*.9)
    f*=1-ss(.05,.3,maximum_filter(riv,5));scree=np.maximum(scree,(gf(maximum_filter(riv,7),1.5)>.3)*.75*(1-riv));flow=np.maximum(np.minimum(flow*(.2 if c.get('dry') or kind=='karst' else 1.),.8),riv);f*=.82+.35*fbm(Xs,Zs,1/60,3,sd+103)
    img=np.stack([np.clip(f,0,1),np.clip(scree,0,1),np.clip(flow,0,1)],-1);Image.fromarray((img*255).astype(np.uint8)).save(OUT+name+'_m.jpg',quality=78,subsampling=0)
    rng=np.random.default_rng(sd);HH=[];ext=sp*NN/2
    if roads and not c.get('nohouse'):
        cand=roads[0];ok=[k for k in range(20,len(cand)-20) if sl[int(cand[k][2]/sp/2+M/2)%M,int(cand[k][0]/sp/2+M/2)%M]<.16];ok=ok or [len(cand)//2]
        for vi in range(3):
            kc=ok[int(len(ok)*(vi+.5)/3)]
            for t in range(400):
                k=int(np.clip(kc+rng.normal(0,14),2,len(cand)-3));p=cand[k];tx=cand[k+1][0]-cand[k-1][0];tz=cand[k+1][2]-cand[k-1][2];q=np.hypot(tx,tz)+1e-6;off=rng.choice([-1,1])*rng.uniform(15,85);x=p[0]-tz/q*off;z=p[2]+tx/q*off
                if abs(x)>ext-90 or abs(z)>ext-90:continue
                i=int(x/sp/2+M/2);j=int(z/sp/2+M/2)
                if sl[j,i]>.42 or rds[j,i]<11 or riv[max(0,j-3):j+4,max(0,i-3):i+4].max()>.1 or(w is not None and hs[j,i]<w+4) or any(np.hypot(x-a[0],z-a[2])<24 for a in HH):continue
                HH.append([round(float(x),1),round(float(hs[j,i]),1),round(float(z),1),round(float(np.arctan2(tx,tz)+rng.choice([0,np.pi/2])+rng.normal(0,.1)),2),int(rng.integers(0,6))])
                if len(HH)>=(vi+1)*c.get('houses',20):break
    meta['houses']=HH;e=np.maximum(np.abs(X),np.abs(Z))/(NN*sp/2);F=up(hm,NN,4);h=mix(h,F,ss(.90,.995,e)).astype(np.float32)
    q=h.reshape(512,4,512,4).mean((1,3));a=M//2-256;hm[a:a+512,a:a+512]=q;F=map_coordinates(gf(hm,64/sm/2),[Zf/sm+M/2-.5,Xf/sm+M/2-.5],order=1,mode='nearest');ins=np.maximum(np.abs(Xf),np.abs(Zf))<M*sm/2*.97;hf=np.where(ins,F,hf).astype(np.float32)
    lo=round(float(min(h.min(),hm.min(),hf.min()))-1,2);st=[.13,.5,2.];meta.update(lo=lo,st=st);meta['q0']=[enc(h,lo,st[0],OUT+name+'_h.png'),enc(hm,lo,st[1],OUT+name+'_hm.png'),enc(hf,lo,st[2],OUT+name+'_hf.png')];meta['max']=[round(float(h.max())),round(float(hf.max()))]
    json.dump(meta,open(OUT+name+'.json','w'),separators=(',',':'));[os.remove(q) for q in ['/home/claude/work/maskraw/'+name+'.png'] if os.path.exists(q)]
    col=np.stack([np.full((M,M),.52)]*3,-1);gr=ss(.95,.5,sl)[...,None]*ss(c['hi']+200,c['hi']-200,hs)[...,None];col=mix(col,np.array([.42,.5,.25]),gr);col=mix(col,np.array([.8,.78,.72]),img[...,1:2]);col=mix(col,np.array([.12,.2,.1]),img[...,0:1]);col=mix(col,np.array([.95,.96,1.]),(ss(c['snow']-60,c['snow']+130,hs)*ss(1.4,.8,sl))[...,None]);col=mix(col,np.array([.2,.4,.6]),riv[...,None])
    if w is not None:col=np.where((hs<w)[...,None],np.array([.15,.3,.4]),col)
    im=col*(hillshade(hs,sp*2)[...,None]*1.25+.12);im[rds<6]=[.9,.3,.2];a=np.clip(im,0,1)**.7;b=np.stack([hillshade(hm,sm)]*3,-1)[::2,::2];cc=np.stack([hillshade(hf,64.)]*3,-1)[::2,::2]
    pr=np.concatenate([a,np.concatenate([b,cc],0)],1);Image.fromarray((np.clip(pr,0,1)*255).astype(np.uint8)).save(PRE+'t_'+name+'.jpg',quality=88);print(name,'range',round(float(h.min())),round(float(h.max())),'roads',len(roads),'houses',len(HH),'slope>1.5 %.3f'%float((sl>1.5).mean()),'time',round(time.time()-t0),flush=True)
def up2(a,n): return np.repeat(np.repeat(a,2,0),2,1)
if __name__=='__main__':
    ids=sys.argv[1:]
    for c in N:
        if not ids or c['id'] in ids:run(c)
