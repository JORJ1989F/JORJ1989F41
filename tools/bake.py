import sys,json,time,os
import numpy as np
from lib import *
from scipy.ndimage import gaussian_filter as gf, zoom, map_coordinates, maximum_filter, minimum_filter
from PIL import Image
import maps
OUT='/home/claude/work/game/data/';PRE='/home/claude/ref/'
N=2048;M=1024
# sec: length, glide ratio, clearance above ground, half width of floor, wall slope, influence radius
L={}
L['couloir']=dict(ke=1.5,near=0.5,xtra=[(-1900,90),(-1700,230),(-1300,300),(-900,260),(-600,120),(-200,50),(400,20),(1200,0),(1700,0)],sp=3.,seed=11,ex=3080,valley=1090,zv=1750,peak=2950,back=2500,pk=3150,vb=1200,
  way=[(60,-1900),(30,-1750),(-40,-1450),(40,-1100),(140,-800),(60,-350),(-120,150),(-60,700),(80,1300),(60,1700)],
  sec=[(150,0,130,16,5,240),(330,1.02,34,15,5.5,260),(420,1.08,24,17,4.5,260),(300,1.25,20,30,2.2,300),(700,1.75,22,60,.55,300),(900,2.4,30,130,.3,380),(900,2.55,120,300,.15,500)],
  prof=[(-9000,2300),(-3400,2550),(-2500,2930),(-1950,2960),(-1700,2900),(-1180,2300),(-700,1960),(0,1640),(700,1320),(1250,1130),(1750,1080),(2300,1110),(2900,1400),(4200,2250),(9000,2400)],
  ridge=[(1000,0),(1300,60),(2000,220),(2600,180),(3000,90)],warp=330,band=[(2280,2860,3.6)],terr=(26,.75),K=2.0e-3,tal=(1.1,2.2),tree=(1950,130),lz=(60,1730),water=None,river=1)
L['crack']=dict(ke=1.9,near=0.35,xtra=[(-1750,60),(-1500,30),(-1200,22),(-1050,60),(-800,95),(-300,95),(0,60),(300,28),(700,10),(1300,0)],sp=3.,seed=23,ex=2150,valley=450,zv=1500,peak=2050,back=1500,pk=2250,vb=450,
  way=[(-260,-1750),(-250,-1600),(-190,-1200),(-60,-900),(70,-640),(-10,-420),(-110,-190),(-30,60),(90,300),(60,620),(-40,1000),(-60,1300)],
  sec=[(150,0,120,20,3,200),(560,2.0,17,60,.5,300),(960,1.62,16,12,3.6,150),(420,1.9,20,34,1.1,220),(640,2.35,34,90,.4,300),(900,2.6,120,260,.12,400)],
  prof=[(-9000,1500),(-3300,1700),(-2300,1980),(-1800,2080),(-1600,1980),(-1430,1780),(-900,1500),(-300,1120),(300,760),(800,540),(1150,452),(1420,436),(1560,424),(1900,330),(2500,300),(2850,420),(3300,900),(4500,1700),(9000,1600)],
  ridge=[(430,0),(520,40),(1100,150),(1700,200),(2100,120)],warp=300,band=[(1690,1990,3.0),(1040,1180,2.0)],terr=(30,.5),K=2.0e-3,tal=(.95,2.0),tree=(1720,110),lz=(-60,1330),water=420,river=0)
L['road']=dict(ke=2.2,near=0.3,xtra=[(-1950,60),(-1600,40),(-1000,25),(-300,22),(300,20),(900,5),(1650,0)],sp=3.,seed=37,ex=1800,valley=90,zv=1900,peak=1700,back=1150,pk=1700,vb=300,
  way=[(200,-1950),(190,-1800),(120,-1450),(40,-1150),(-40,-800),(-60,-420),(40,-50),(140,350),(120,800),(40,1300),(20,1650)],
  sec=[(150,0,130,22,3,200),(420,1.5,28,60,.5,300),(420,1.45,22,42,.5,300),(300,3.3,7,30,.35,260),(300,2.0,42,60,.6,300),(570,1.7,60,90,.5,400),(1500,2.6,130,260,.15,500)],
  prof=[(-9000,1000),(-3300,1150),(-2400,1420),(-1950,1660),(-1750,1420),(-1450,1080),(-1000,860),(-450,740),(-100,660),(150,420),(500,190),(1000,100),(1700,60),(2100,25),(2350,-40),(3000,-60),(3300,200),(3900,900),(9000,1200)],
  ridge=[(60,0),(200,60),(700,120),(1200,180),(1600,130)],warp=260,band=[(300,620,2.4),(1150,1480,2.6)],terr=(38,.35),K=1.4e-3,tal=(1.0,2.1),tree=(420,130),lz=(20,1640),water=8,river=1)
L['summit']=dict(ke=4,near=0.25,xtra=[(-3000,20),(-2700,-20),(-2200,-30),(-1500,20),(-900,50),(-300,40),(500,30),(1300,10),(2600,0)],sp=4.,seed=51,ex=4490,valley=1180,zv=2700,peak=4250,back=3300,pk=4300,vb=1500,
  way=[(-150,-3000),(-130,-2850),(0,-2450),(150,-2000),(80,-1450),(-140,-900),(-120,-300),(80,250),(160,800),(60,1400),(-40,2000),(-20,2600)],
  sec=[(150,0,150,14,3,220),(700,1.18,38,26,1.4,360),(800,1.55,30,50,.8,420),(900,1.8,22,60,.5,420),(900,1.72,20,60,.5,420),(900,2.0,26,90,.35,420),(1300,2.6,130,300,.12,600)],
  prof=[(-12000,3000),(-4400,3500),(-3400,4150),(-3000,4330),(-2700,4020),(-2100,3480),(-1300,3000),(-500,2560),(300,2110),(1100,1680),(1900,1300),(2400,1180),(2900,1150),(3400,1300),(4500,2300),(6500,3200),(12000,3300)],
  ridge=[(1150,0),(1400,80),(2400,260),(3500,420),(4300,300)],warp=420,band=[(3500,4200,1.8)],terr=(34,.3),K=2.2e-3,tal=(1.05,2.0),tree=(2150,160),lz=(-20,2660),water=None,river=1)
L['arch']=dict(ke=1.3,near=0.3,xtra=[(-1500,60),(-1200,40),(-900,70),(-600,90),(-300,80),(0,50),(500,20),(1100,0),(1500,0)],sp=2.5,seed=68,ex=1600,valley=120,zv=1600,peak=1450,back=1100,pk=1450,vb=200,
  way=[(160,-1500),(150,-1350),(90,-1000),(20,-760),(0,-520),(0,-300),(0,-60),(40,300),(60,700),(20,1150),(0,1500)],
  sec=[(150,0,140,30,4,200),(400,1.55,60,60,1.6,260),(330,1.85,60,36,3.0,220),(260,2.2,52,34,3.0,200),(360,2.0,42,60,.9,260),(420,2.0,50,90,.6,320),(1200,2.7,150,260,.2,420)],
  prof=[(-9000,900),(-3000,1000),(-2100,1340),(-1560,1430),(-1300,1300),(-900,1010),(-600,900),(-480,880),(-200,760),(200,520),(700,270),(1200,130),(1600,110),(2100,150),(2700,420),(3600,900),(9000,900)],
  ridge=[(110,0),(200,60),(600,130),(1000,200),(1450,160)],warp=200,band=[],terr=(24,.45),K=1.2e-3,tal=(1.4,3.4),tree=(2600,100),lz=(0,1480),water=None,river=1,karst=1)

def interp(P,x): P=np.array(P,float);return np.interp(x,P[:,0],P[:,1])
def line(c):
    W=catmull(c['way'],30);d=np.r_[0,np.cumsum(np.hypot(*np.diff(W,axis=0).T))]
    S=np.arange(0,d[-1],10.);px=np.interp(S,d,W[:,0]);pz=np.interp(S,d,W[:,1])
    s0=0;knots=[]
    for (l,g,cl,hw,wl,inf) in c['sec']:
        knots.append((s0+l*.5,g,cl,hw,wl,inf));s0+=l
    knots.append((s0,)+knots[-1][1:2]+(236,)+knots[-1][3:]);k=np.array(knots);gs=np.interp(S,k[1:,0],k[1:,1])
    drop=170*(1-np.exp(-S/70));sl=1/gs;sl=np.where(S<110,sl*ss(30,150,S),sl)
    f=(c['ex']-drop[-1]-(c['valley']+240))/np.sum(sl*10);print('  slope factor',round(float(f),2),'len',S[-1]);sl=sl*f
    alt=c['ex']-drop-np.cumsum(sl*10)
    get=lambda n:np.interp(S,k[:,0],k[:,n])
    cl=get(2);cl=np.where(S<60,np.interp(S,[0,6,14,30,60],[0,0,70,110,cl[6]]),cl)
    return dict(S=S,x=px,z=pz,alt=alt,g=alt-cl,hw=get(3),wall=get(4),inf=get(5),cl=cl)
def fixprof(c,ln):
    zs=ln['z'];z0,z1=zs[0],zs[-1];q=np.arange(z0+60,z1,60.);o=np.argsort(zs);g=np.interp(q,zs[o],ln['g'][o])+np.interp(q,*np.array(c['xtra'],float).T)
    ve=c['valley'];g=np.maximum(g,ve)
    top=c['ex']-25
    P=[p for p in c['prof'] if p[0]<z0-250]+[(z0-130,top-20),(z0-20,top)]+list(zip(q,g))+[p for p in c['prof'] if p[0]>z1+100]
    c['prof']=sorted(P);c['_x'],c['_z'],c['_s']=ln['x'],ln['z'],ln['S']
def macro(c,X,Z,lev):
    sd=c['seed'];w=c['warp']
    wx=fbm(X,Z,1/2600,3,sd+1);wz=fbm(X,Z,1/2200,3,sd+2)
    amp=ss(150,1800,np.abs(X))*.95+.08
    Zw=Z+w*wz*amp*1.6;Xw=X+w*wx
    h=interp(c['prof'],Zw)
    r=ridged(Xw,Zw,1/1500,5,sd+3,.48)
    DL,_=pathdist(X,Z,c['_x'],c['_z'],c['_s']);nr=mix(c.get('near',.18),1,ss(60,750,DL))
    h=h+interp(c['ridge'],h)*(r-.45)*2.4*nr
    # along-ridge height variation
    n1=fbm(X,Z,1/3300,3,sd+4);v=c['valley'];h=np.where(h>v+30,v+30+(h-v-30)*(1+.17*n1*ss(300,1500,np.abs(X))),h)
    # beyond the flown line the valley has proper walls on both sides, with ledges to jump from
    R=np.hypot(X,Z);c2=dict(kind='valley',seed=sd+500,valley=v,H=(c['peak']-v)*c.get('wallH',.82),ang=np.pi/2,off=-c['zv'],bend=330,floor=300,st=1.7,water=0,pk=c['pk'],vb=c['vb']);w2=maps.base(c2,X,Z,lev);h=mix(h,w2,ss(430,950,DL)*ss(5600,3800,R)*(0 if c.get('two') else 1))
    # surrounding ranges
    s=c['sp']*N/2
    q=ridged(X+900*wx,Z+900*wz,1/8200,6,sd+7,.5);b=fbm(X,Z,1/21000,3,sd+8)
    rng=c['vb']+(c['pk']-c['vb'])*np.clip(q*1.25-.12+.25*b,0,1.35)
    if c.get('karst'):
        f=fbm(Xw,Zw,1/2400 if lev==0 else 1/620,4,sd+9);t=ss(-.05,.18,f)
        rng=c['vb']+(c['pk']-c['vb'])*(.32+.35*b+.45*q*.7)*(.55+.45*t)
    # trunk valley stays open along x
    tv=np.exp(-((Z-c['zv'])/1500)**2)
    t=ss(s*.72,s*1.6,R)*(1-.8*tv*ss(s*3.5,s*1.2,R))
    return mix(h,rng,t).astype(np.float32)
def bandmap(h,c,X,Z):
    for (a,b,k) in c['band']:
        o=60*fbm(X,Z,1/900,3,c['seed']+40);x=h+o;mid=(a+b)/2;w=(b-a)/2
        # squeeze: steepen inside band, flatten above and below
        t=(x-mid)/w;y=np.where(np.abs(t)<1.6,np.tanh(t*k)/np.tanh(1.6*k)*1.6,t);f=ss(1.6,1.15,np.abs(t))
        h=h+(y-t)*w*.62*(0.35+.65*f)*(np.abs(t)<1.6)
    return h
def karst(h,c,X,Z,line_d):
    sd=c['seed'];f=fbm(X+60*fbm(X,Z,1/160,3,sd+61),Z,1/430,4,sd+60);cr=ridged(X,Z,1/210,3,sd+62)
    t=ss(-.03,.06,f+.12*(cr-.5));el=ss(300,800,h)
    up=el*(150+130*fbm(X,Z,1/900,2,sd+63))
    return h+up*(t-.45)
def carve(h,X,Z,ln,c):
    D,S=pathdist(X,Z,ln['x'],ln['z'],ln['S']);g=np.interp(S,ln['S'],ln['g']);hw=np.interp(S,ln['S'],ln['hw']);wl=np.interp(S,ln['S'],ln['wall']);inf=np.interp(S,ln['S'],ln['inf'])
    n=fbm(X,Z,1/70,4,c['seed']+80);n2=fbm(X,Z,1/22,3,c['seed']+81)
    hw=hw*(1+.35*n);e=np.maximum(D-hw,0)
    wallh=e*wl*(1+.5*n)+n2*np.minimum(e*.3,7)
    lo=g+wallh                      # nothing above this near the line
    k=ss(1,.55,D/inf)
    h2=np.minimum(h,mix(h,lo,k))
    # and no deeper than the floor right under the line
    fl=g-e*.75;k2=ss(1,.3,D/(hw+110))
    h2=np.maximum(h2,mix(h2,fl,k2))
    return h2,D,S
def terrace(h,c,X,Z,sl):
    B,a=c['terr'];n=18*fbm(X,Z,1/420,3,c['seed']+90)+2.5*fbm(X,Z,1/60,3,c['seed']+91)
    t=(h+n+.05*X+.03*Z)/B;f=t-np.floor(t);b=.62+.25*fbm(X,Z,1/300,2,c['seed']+92)
    g=np.where(f<b,f/b*.32,.32+(f-b)/(1-b)*.68)
    k=ss(.75,1.5,sl)*a
    return h+(g-f)*B*k
def up(h,n,k):
    # sample centre n/k region of grid h to n grid
    q=(np.arange(n)+.5-n/2)/k+M/2-.5
    a,b=np.meshgrid(q,q,indexing='ij');return map_coordinates(h,[a,b],order=3,mode='nearest').astype(np.float32)
def enc(h,lo,st,fn):
    q=np.clip(np.round((h-lo)/st),0,65535).astype(np.int64);p=np.zeros_like(q)
    # planar prediction left+up-upleft
    p[1:,1:]=q[1:,:-1]+q[:-1,1:]-q[:-1,:-1];p[0,1:]=q[0,:-1];p[1:,0]=q[:-1,0];p[0,0]=q[0,0]
    r=(q-p);z=np.where(r>=0,2*r,-2*r-1);z=z&0xffff
    im=np.vstack([(z&255),(z>>8)]).astype(np.uint8);Image.fromarray(im,'L').save(fn,optimize=True);return int(q[0,0])
def run(name):
    c=L[name];t0=time.time();sp=c['sp'];ln=line(c);fixprof(c,ln);sd=c['seed']
    print(name,'line len',ln['S'][-1],'end alt',round(ln['alt'][-1]),'valley',c['valley'])
    # far
    Xf,Zf=grid(M,64.);hf=macro(c,Xf,Zf,0);skf=hf<np.maximum(c['vb']+30,gf(hf,40)-.42*(c['pk']-c['vb'])*.5+70*fbm(Xf,Zf,1/2500,2,sd+12));hf=pfill(hf,.01,skf)
    U=np.zeros_like(hf)
    for i in range(14):
        spl(hf,64.,np.full_like(hf,c['K']*7.0),.45,U,np.full_like(hf,1.5),skf)
    hf+=60*(ridged(Xf,Zf,1/700,4,sd+20)-.4)*ss(c['vb'],c['pk'],hf)
    thermal(hf,64.,np.full_like(hf,1.3),6)
    # mid
    sm=sp*4;Xm,Zm=grid(M,sm);hm=macro(c,Xm,Zm,1)
    if c.get('karst'):hm=karst(hm,c,Xm,Zm,None)
    skm=(hm<c['valley']+45)|((np.maximum(np.abs(Xm),np.abs(Zm))>M*sm*.3)&(hm<np.maximum(c['vb']+30,gf(hm,60)-.2*(c['pk']-c['vb']))));hc,_,_=carve(hm,Xm,Zm,ln,c);hm=np.where(skm,hm,hc).astype(np.float32);hm=pfill(hm,.004,skm);U=np.zeros_like(hm);tal=c['tal'];T=tal[0]+(tal[1]-tal[0])*ss(-.25,.35,fbm(Xm,Zm,1/700,3,sd+30));away=ss(430,950,pathdist(Xm,Zm,c['_x'],c['_z'],c['_s'])[0]);T=mix(T,np.maximum(T,2.2+2.4*ss(-.25,.35,fbm(Xm,Zm,1/700,3,sd+31))),away).astype(np.float32)
    lakes=(hm<(c['water']-3 if c['water'] is not None else -1e9))
    for i in range(26):
        A=spl(hm,sm,np.where(lakes,0,c['K']*c['ke']*mix(1.,.30,away)).astype(np.float32),.45,U,T,skm|lakes)
        if i%6==5:thermal(hm,sm,T,2)
    hm=bandmap(hm,c,Xm,Zm)
    # blend mid -> far at edge
    e=np.maximum(np.abs(Xm),np.abs(Zm))/(M*sm/2);f=ss(.7,.97,e);F=map_coordinates(hf,[Zm/64+M/2-.5,Xm/64+M/2-.5],order=3);hm=mix(hm,F,f).astype(np.float32)
    if c.get('two'):
        import bake2
        c2=dict(id=name+'2',kind='valley',rock='lime',seed=sd+700,valley=c['valley'],H=(c['peak']-c['valley'])*(1.3 if name=='arch' else .98),ang=np.pi/2,off=-c['zv'],bend=260,floor=360,st=2.2 if name=='arch' else 1.7,sp=sp,tree=0,hi=0,snow=0,ret=1,pk=c['pk'],vb=c['vb'],terr=c['terr'])
        hn2,hm2,hf=bake2.run(c2);hm=mix(hm,hm2,ss(430,950,pathdist(Xm,Zm,c['_x'],c['_z'],c['_s'])[0])).astype(np.float32)
    # near
    X,Z=grid(N,sp);h=up(hm,N,4)
    gx,gz=grad(gf(h,3),sp);sl=np.hypot(gx,gz)
    a=ss(.25,1.1,sl)
    h=h+a*(46*(ridged(X,Z,1/330,5,sd+50,.52)-.42)+9*fbm(X,Z,1/70,4,sd+51))+(1-a)*(5*fbm(X,Z,1/160,4,sd+52))
    if c.get('arch_ridge') or name=='arch':
        # the wall that holds the arch: a high rock fin across the line at z=ARCHZ
        az=-430;w=np.abs(Z-az+16*fbm(X,Z,1/140,3,sd+70)+.00012*X*X);top=1126+44*fbm(X,Z,1/240,3,sd+71)-.00030*X*X
        fin=top-np.maximum(w-34,0)*(3.2+1.2*fbm(X,Z,1/90,3,sd+72));k=ss(1500,900,np.abs(X));h=np.maximum(h,mix(h,fin,k))
    h,D,S=carve(h.astype(np.float32),X,Z,ln,c)
    if name=='arch':
        # slot for the arch opening
        az=-430;o=np.abs(Z-az);wd=30+5*fbm(X,Z,1/40,3,sd+75);gfl=np.interp(S,ln['S'],ln['g']);k=(o<120)
        q=gfl+np.maximum(np.abs(X-c['ax'])-wd,0)*9 if 'ax' in c else gfl+np.maximum(D-wd,0)*9
        h=np.where(k&(D<140),np.where(D<wd+60,np.minimum(np.maximum(h,np.minimum(q,1118+30*fbm(X,Z,1/120,3,sd+71))),q),h),h)
    # exit rock: make a solid ledge under the pilot, with a clean drop
    exx,exz=ln['x'][0],ln['z'][0];dxn,dzn=ln['x'][3]-exx,ln['z'][3]-exz;q=np.hypot(dxn,dzn);dxn/=q;dzn/=q
    al=(X-exx)*dxn+(Z-exz)*dzn;la=-(X-exx)*dzn+(Z-exz)*dxn
    rg=c['ex']-1-np.maximum(-al-10,0)*.55-np.maximum(np.abs(la)-7,0)*(1.0+.5*fbm(X,Z,1/40,3,sd+77))+3*fbm(X,Z,1/18,3,sd+78)*ss(4,18,np.hypot(al,la))
    m=ss(3,-3,al-1+2.5*fbm(X,Z,1/14,2,sd+79));kk=ss(150,30,np.hypot(al,la))
    h=np.where(al<4,mix(h,np.maximum(h*1.0,rg),m*kk),h);cap=mix(1e5,rg+2,ss(90,30,np.hypot(al,la)));h=np.minimum(h,np.where(al<4,cap,1e5))
    h=h.astype(np.float32)
    # erosion
    n=700000 if name!='arch' else 260000
    dep=drops(h,n,sd,rad=2,life=80,er=.28 if name!='arch' else .15)
    gx,gz=grad(gf(h,1.2),sp);sl=np.hypot(gx,gz);h=terrace(h,c,X,Z,sl).astype(np.float32)
    gx,gz=grad(gf(h,2.5),sp);h=crag(h,X,Z,np.hypot(gx,gz),sd+300,c.get('crag',1.))
    dep+=drops(h,n//2,sd+5,rad=1,life=60,er=.22 if name!='arch' else .1)
    if c.get('two'):h=mix(h,hn2,ss(430,900,D)).astype(np.float32)
    # keep the flown corridor clear
    hi=np.interp(S,ln['S'],ln['g'])+2.5+np.maximum(D-np.interp(S,ln['S'],ln['hw'])*.55,0)*6
    h=np.where((D<140)&(S>30),np.minimum(h,hi),h).astype(np.float32)
    meta=dict(name=name,sp=sp,ex=[float(exx),0,float(exz)],dir=[float(dxn),float(dzn)],water=c['water'])
    # landing meadow
    lx,lz=c['lz'];r=np.hypot(X-lx,(Z-lz)*1.2);base=float(gf(h,8)[int(lz/sp+N/2),int(lx/sp+N/2)])
    base=min(base,c['valley']+14)
    if c['water'] is not None:base=max(base,c['water']+9)
    h=mix(h,base+(Z-lz)*-.012+.6*fbm(X,Z,1/60,3,sd+95),ss(400,140,r)).astype(np.float32)
    # river along the trunk valley
    rivm=np.zeros(h.shape,np.float32)
    if c['river'] and c['water'] is None:
        ext=sp*N/2;xs=np.linspace(-ext-50,ext+50,26);zz=lz+330+110*np.sin(xs/640.+sd)+50*np.sin(xs/233.+2*sd);W=catmull(list(zip(xs,zz)),24);d=np.r_[0,np.cumsum(np.hypot(*np.diff(W,axis=0).T))];q=np.arange(0,d[-1],8.);x=np.interp(q,d,W[:,0]);z=np.interp(q,d,W[:,1])
        y=map_coordinates(gf(h,5),[z/sp+N/2-.5,x/sp+N/2-.5],order=1,mode='nearest');y=np.minimum(y,c['valley']+30);y=gf(y,30,mode='nearest');y=y-(q-q.mean())*.004
        DD,SS_=pathdist(X,Z,x,z,q);yy=np.interp(SS_,q,y);wd=8+5*fbm(X,Z,1/90,2,sd+33)
        bed=yy-3.2+np.maximum(DD-wd,0)*.16;h=np.minimum(h,bed+np.maximum(DD-60,0)*.4+ss(130,330,DD)*4000).astype(np.float32);h=np.where(DD<wd,yy-3.2+.3*fbm(X,Z,1/9,2,sd+34),h).astype(np.float32);rivm=ss(3,-2,DD-wd);bar=ss(34,14,DD+14*fbm(X,Z,1/50,3,sd+35))
        meta['river']=[[round(float(a),1),round(float(b)-2.6,2),round(float(e),1)] for a,b,e in zip(x[::4],y[::4],z[::4])]
    else:bar=rivm
    # road(s)
    roads=[]
    def mkroad(P,grade=None,wid=3.4):
        nonlocal h
        W=catmull(P,20);d=np.r_[0,np.cumsum(np.hypot(*np.diff(W,axis=0).T))];q=np.arange(0,d[-1],6.);x=np.interp(q,d,W[:,0]);z=np.interp(q,d,W[:,1])
        y=map_coordinates(gf(h,2),[z/sp+N/2-.5,x/sp+N/2-.5],order=1,mode='nearest');y=gf(y,9 if grade is None else 5,mode='nearest')
        if c['water'] is not None:y=np.maximum(y,c['water']+2.2)
        DD,SS=pathdist(X,Z,x,z,q);yy=np.interp(SS,q,y)
        h=np.where(DD<34,mix(yy-.12,h,ss(wid+1.5,30 if grade is None else 17,DD)),h).astype(np.float32)
        roads.append([[round(float(a),2),round(float(b),2),round(float(e),2)] for a,b,e in zip(x,y,z)]);return DD
    rd=np.full(h.shape,1e9,np.float32)
    zv=c['lz'][1]+150 if c['water'] is None else c['lz'][1]+95
    if name=='road':zv=c['lz'][1]-240
    ext=sp*N/2-10;xs=np.linspace(-ext,ext,15);rz=[zv+(.35 if name=='crack' else 1)*(90*np.sin(x/500.+sd)+60*np.sin(x/270.))*float(ss(150,900,abs(x))) for x in xs]
    # follow gentle ground: pull road toward local low
    rd=np.minimum(rd,mkroad(list(zip(xs,rz))))
    if name=='road':
        i0=int(np.searchsorted(ln['S'],960));i1=int(np.searchsorted(ln['S'],1290));a=(ln['x'][i0],ln['z'][i0]);b=(ln['x'][i1],ln['z'][i1])
        P=[(a[0]+900,a[1]-420),(a[0]+620,a[1]-330),(a[0]+330,a[1]-250),(a[0]+110,a[1]-150),a,((a[0]+b[0])/2-4,(a[1]+b[1])/2),b,(b[0]+10,b[1]+45),(b[0]-40,b[1]+74),(b[0]-150,b[1]+60),(b[0]-330,b[1]+66),(b[0]-560,b[1]+100),(b[0]-680,b[1]+150),(b[0]-640,b[1]+215),(b[0]-420,b[1]+240),(b[0]-260,b[1]+290),(b[0]-250,b[1]+350),(b[0]-400,b[1]+400),(b[0]-620,b[1]+430),(b[0]-800,b[1]+520),(b[0]-760,b[1]+640),(b[0]-560,b[1]+720),(b[0]-400,b[1]+860)]
        rd=np.minimum(rd,mkroad(P,.12))
    meta['roads']=roads
    # masks at 1024
    hs=h.reshape(M,2,M,2).mean((1,3));Xs,Zs=grid(M,sp*2);sk0=np.zeros(hs.shape,bool) if c['water'] is None else hs<c['water'];fh=pfill(hs.astype(np.float32),.003,sk0);r,Ld=recv(fh,sp*2,sk0);A=area(r,order(r),(sp*2)**2).reshape(M,M)
    gx,gz=grad(gf(hs,1),sp*2);sl=np.hypot(gx,gz);flow=ss(np.log(6e3),np.log(4e5),np.log(A))
    cur=gf(hs,6)-hs
    tl=c['tree'][0]+c['tree'][1]*1.3*fbm(Xs,Zs,1/500,4,sd+100)-260*ss(.7,1.2,sl)
    f=ss(tl+c['tree'][1]*.7,tl-c['tree'][1]*.7,hs)*ss(1.35 if name!='arch' else 2.6,.75 if name!='arch' else 1.5,sl)
    clr=fbm(Xs,Zs,1/420,4,sd+101);flat=ss(.30,.10,gf(sl,4))*ss(c['valley']+260,c['valley']+60,hs)
    f*=ss(-.42,-.12,clr+.25*ss(.1,.4,sl));f*=1-flat*ss(-.35,.15,clr+.25)
    depo=gf(np.maximum(dep.reshape(M,2,M,2).mean((1,3)),0),1.5)
    scree=ss(.42,.6,sl)*ss(1.05,.8,sl)*ss(.0,.25,cur/8+.6*fbm(Xs,Zs,1/180,4,sd+102)+ss(.4,2.2,depo)*.8)*ss(c['valley']+150,c['valley']+500,hs)
    Dm,Sm=pathdist(Xs,Zs,ln['x'],ln['z'],ln['S'])
    if name in('couloir','crack'):
        q=ss(np.interp(Sm,ln['S'],ln['hw'])*1.05+5,np.interp(Sm,ln['S'],ln['hw'])*.6,Dm)*(ss(1700,1200,Sm) if name=='couloir' else ss(1950,1650,Sm)*ss(600,800,Sm))
        scree=np.maximum(scree,q*(1 if name=='couloir' else .6))
    # tree-free flying corridor
    g=np.interp(Sm,ln['S'],ln['cl'])
    f*=ss(9,24,Dm)+(1-ss(9,24,Dm))*ss(34,60,g)
    rds=rd.reshape(M,2,M,2).mean((1,3));f*=ss(7,14,rds)
    rl=np.hypot(Xs-lx,Zs-lz);f*=ss(150,230,rl+40*clr)
    f*=1-ss(.72,.95,flow)*.95;f*=1-ss(.3,.7,scree)
    if c['water'] is not None:f*=ss(c['water']+2,c['water']+6,hs)
    rv=rivm.reshape(M,2,M,2).mean((1,3));br=bar.reshape(M,2,M,2).mean((1,3));f*=1-ss(.05,.3,np.maximum(rv,br));scree=np.maximum(scree,br*.8*(1-rv));flow=np.maximum(np.minimum(flow,.8),rv)
    f*=.82+.35*fbm(Xs,Zs,1/60,3,sd+103)
    img=np.stack([np.clip(f,0,1),np.clip(scree,0,1),np.clip(flow,0,1)],-1)
    Image.fromarray((img*255).astype(np.uint8)).save(OUT+name+'_m.jpg',quality=84,subsampling=0)
    # houses: near the valley road, on gentle ground
    rng=np.random.default_rng(sd);H=[];cand=roads[0]
    vill=[(lx+(420 if name!='road' else 380),0),(lx-900,0),(lx+1500,0)]
    if name!='arch' or 1:
        for vi,(vx,_) in enumerate(vill):
            for t in range(420):
                p=cand[int(np.argmin([abs(q[0]-vx) for q in cand]))+int(rng.normal(0,13))] if 0 else cand[min(len(cand)-1,max(0,int(np.argmin([abs(q[0]-vx) for q in cand]))+int(rng.normal(0,15))))]
                off=rng.choice([-1,1])*rng.uniform(15,85);k=max(1,min(len(cand)-2,cand.index(p)));tx=cand[k+1][0]-cand[k-1][0];tz=cand[k+1][2]-cand[k-1][2];q=np.hypot(tx,tz);x=p[0]-tz/q*off;z=p[2]+tx/q*off
                if np.hypot(x-lx,z-lz)<190 or abs(x)>ext-80 or abs(z)>ext-80:continue
                i=int(x/sp/2+M/2);j=int(z/sp/2+M/2)
                if sl[j,i]>.42 or rds[j,i]<11 or br[j,i]>.05 or (c['water'] is not None and hs[j,i]<c['water']+4):continue
                if any(np.hypot(x-a[0],z-a[2])<24 for a in H):continue
                H.append([round(float(x),1),round(float(hs[j,i]),1),round(float(z),1),round(float(np.arctan2(tx,tz)+rng.choice([0,np.pi/2])+rng.normal(0,.1)),2),int(rng.integers(0,6))])
                if len(H)>=(vi+1)*(26 if name!='arch' else 12):break
    meta['houses']=H
    e=np.maximum(np.abs(X),np.abs(Z))/(N*sp/2);F=up(hm,N,4);h=mix(h,F,ss(.88,.995,e)).astype(np.float32)
    # push edits back into mid so both levels agree inside
    q=h.reshape(M//4*2,4,M//4*2,4).mean((1,3)) if 0 else h.reshape(512,4,512,4).mean((1,3));a=M//2-256;hm[a:a+512,a:a+512]=q
    q=hm.reshape(M,M);F=map_coordinates(gf(hm,64/sm/2),[Zf/sm+M/2-.5,Xf/sm+M/2-.5],order=1,mode='nearest');ins=np.maximum(np.abs(Xf),np.abs(Zf))<M*sm/2*.97;hf=np.where(ins,F,hf).astype(np.float32)
    lo=float(min(h.min(),hm.min(),hf.min()))-1;hi_=float(max(h.max(),hm.max(),hf.max()))+1;st=.08 if hi_-lo<5200 else (hi_-lo)/65000
    meta.update(lo=round(lo,3),st=st);lo=meta['lo']
    meta['q0']=[enc(h,lo,st,OUT+name+'_h.png'),enc(hm,lo,st*1,OUT+name+'_hm.png'),enc(hf,lo,st*1,OUT+name+'_hf.png')]
    ys=map_coordinates(h,[ln['z']/sp+N/2-.5,ln['x']/sp+N/2-.5],order=1)
    meta['line']=[[round(float(v),1) for v in t] for t in zip(ln['x'][::2],ln['alt'][::2],ln['z'][::2],ys[::2])]
    meta['ex'][1]=round(float(map_coordinates(h,[[exz/sp+N/2-.5],[exx/sp+N/2-.5]],order=1)[0]),2);meta['lz']=[lx,round(float(h[int(lz/sp+N/2),int(lx/sp+N/2)]),2),lz]
    meta['max']=[round(float(h.max())),round(float(hf.max()))]
    json.dump(meta,open(OUT+name+'.json','w'),separators=(',',':'));[os.remove(q) for q in ['/home/claude/work/maskraw/'+name+'.png'] if os.path.exists(q)]
    np.save('/home/claude/work/bake/'+name+'.npy',h)
    # preview
    def shade(H,s):
        sh=hillshade(H,s);return sh
    col=np.stack([np.full((M,M),.52)]*3,-1);gr=ss(.95,.5,sl)[...,None]*ss(c['tree'][0]+500,c['tree'][0]+100,hs)[...,None]
    col=mix(col,np.array([.42,.5,.25]),gr);col=mix(col,np.array([.8,.78,.72]),img[...,1:2]);col=mix(col,np.array([.12,.2,.1]),img[...,0:1])
    if c['water'] is not None:col=np.where((hs<c['water'])[...,None],np.array([.15,.3,.4]),col)
    im=col*(shade(hs,sp*2)[...,None]*1.25+.12);ip=lambda v:np.clip(((v)/(sp*2)+M/2).astype(int),0,M-1)
    im[ip(ln['z']),ip(ln['x'])]=[1,.2,.1]
    for hh in H:im[ip(np.array([hh[2]]))[0],ip(np.array([hh[0]]))[0]]=[1,1,0]
    a=np.clip(im,0,1)**.7;b=np.stack([shade(hm,sm)]*3,-1)[::2,::2];cc=np.stack([shade(hf,64.)]*3,-1)[::2,::2]
    pr=np.concatenate([a,np.concatenate([b,cc],0)],1);Image.fromarray((np.clip(pr,0,1)*255).astype(np.uint8)).save(PRE+'t_'+name+'.jpg',quality=88)
    clr_=ln['alt']-ys;print(' clear',[int(v) for v in clr_[::12]]);print(' exit',meta['ex'],'lz',meta['lz'],'houses',len(H),'time',round(time.time()-t0))
for _n in('couloir','summit','arch'):L[_n]['two']=1
if __name__=='__main__':
    for n in (sys.argv[1:] or L): run(n)
