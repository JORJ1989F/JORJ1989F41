# fifty more places: one shape function per kind of country, and one line of settings per place
import numpy as np
from lib import *
def rot(X,Z,a): c,s=np.cos(a),np.sin(a);return X*c+Z*s,-X*s+Z*c
def I(x,xs,ys): return np.interp(x,xs,ys)
def base(c,X,Z,lev):
    sd=c['seed'];k=c['kind'];v0=c['valley'];H=c['H'];R=np.hypot(X,Z);W=c.get('w',1.)
    wx=fbm(X,Z,1/2600,4,sd+1);wz=fbm(X,Z,1/2600,4,sd+2);w2=fbm(X,Z,1/700,4,sd+3);w3=fbm(X,Z,1/700,4,sd+4)
    pk=c.get('pk',v0+H*1.15);vb=c.get('vb',v0+H*.15)
    q=ridged(X+900*wx,Z+900*wz,1/c.get('rs',8200),6,sd+7,.5);b=fbm(X,Z,1/21000,3,sd+8);rng=vb+(pk-vb)*np.clip(q*1.25-.12+.25*b,0,1.35)
    if k=='valley':
        u,v=rot(X,Z,c['ang']);u=u+c.get('bend',700)*wx*1.6+150*w2+c.get('off',0);v=v+300*wz
        tw=c.get('open',1.)
        fl=c.get('floor',230)*(1+.7*fbm(v*0+v,v*0,1/2300,2,sd+11));d=np.maximum(np.abs(u)-fl,0)+90*w3*ss(80,400,np.abs(u));d=np.maximum(d,0)
        sh=1+.32*fbm(u*0+np.sign(u)*4000,v,1/1900,3,sd+12)
        st=c.get('st',1.);p=I(d/(tw*(1.0+.25*w2)),[0,110,330,330+300/st,1050,1900,3600,6000],[0,.05,.24,.72,.86,1.0,.95,.8])*H*sh
        r=ridged(u+300*wx,v+300*wz,1/1500,5,sd+3,.5)
        cut=ridged(u*.35,v,1/1100,4,sd+13,.5);p=p-H*.30*ss(.55,.95,cut)*ss(150,700,d)*c.get('cuts',1.)
        h=v0+p+(r-.42)*H*.62*ss(450,1700,d)+(0 if 'water' in c else .013*np.clip(v,-9000,9000))
        if c.get('shelf'):
            fan=ss(.02,.16,fbm(X,Z,1/780,3,sd+30)+c.get('fan',0.));h=h-38*ss(60,0,d)*(1-fan)+fan*ss(140,20,d)*(5+.03*np.maximum(fl-np.abs(u),0)*0)
        t=ss(5200,9500,R)*(1-.85*np.exp(-(u/900)**2)*ss(26000,9000,R));return mix(h,rng,t)
    if k=='peak':
        x0,z0=c.get('at',(0,0));dx,dz=X-x0+200*w2+260*wx,Z-z0+200*w3+260*wz;r=np.hypot(dx,dz)+1e-3;a=np.arctan2(dz,dx);n=c.get('arms',4)
        arm=.5+.5*np.cos(n*a+2.2*fbm(dx/r*900,dz/r*900,1/900,2,sd+14)*2+c['ang']);edge=c.get('R0',1900)*(.60+.72*arm**1.3);d=edge-r+90*w3;d=np.maximum(d,0);st=c.get('st',1.8);cut=ridged(dx*.8,dz*.8,1/900,4,sd+13,.5)
        p=I(d,[0,110,330,330+300/st,1050,1900,3600],[0,.05,.23,.66,.78,.88,.92])*(1+.22*fbm(dx/r*1600,dz/r*1600,1/900,3,sd+12))-.28*ss(.55,.95,cut)*ss(150,700,d);r1=ridged(X+300*wx,Z+300*wz,1/1300,5,sd+3,.52)
        h=v0+H*p+(r1-.42)*H*.55*ss(380,1300,d)+H*.30*np.exp(-(r/520)**2)+60*(fbm(X,Z,1/1500,3,sd+15)+.2)
        f=ss(3600,7800,R);return mix(h,rng,f)
    if k=='spires':
        u,v=rot(X,Z,c['ang']);u=u+420*wx+130*w2;v=v+300*wz;a=ridged(u,v*.42,1/c.get('ws',1500),5,sd+3,.52);s2=ridged(u,v,1/520,4,sd+16,.55)
        p=np.clip(a*1.55-.36,0,1.25);p=p**1.15;tow=ss(.42,.72,a)*(s2-.35)*.55;h=v0+H*(p*.86+tow)+60*w3
        u2=np.abs(u+c.get('off',0)+300*wz);h=mix(v0+80+.1*u2,h,ss(180,900,u2))+.012*np.clip(v,-9000,9000);f=ss(5200,9800,R);return mix(h,rng,f)
    if k=='towers' or k=='karst':
        g=np.random.default_rng(sd);n=c.get('n',14 if k=='towers' else 70);Rm=c.get('Rm',2300);r=np.hypot(X+300*wx,Z+300*wz)
        b0=v0+H*c.get('ped',.42)*np.exp(-(r/2300)**2)*(1+.25*w2)+(H*.10*(fbm(X,Z,1/1400,4,sd+17)+.3) if 'water' not in c else 34*(fbm(X,Z,1/900,3,sd+17)-.12))
        x=X+70*w2+18*fbm(X,Z,1/170,3,sd+18);z=Z+70*w3+18*fbm(X,Z,1/170,3,sd+19);h=b0.astype(np.float64)
        P=[];tr=0
        while len(P)<n and tr<4000:
            tr+=1;a=g.uniform(0,6.283);q_=Rm*np.sqrt(g.uniform(.0,1));px,pz=q_*np.cos(a),q_*np.sin(a);sz=g.uniform(*c.get('sz',(130,300) if k=='towers' else (45,130)))
            if all(np.hypot(px-o[0],pz-o[1])>(sz+o[2])*c.get('gap',1.12) for o in P):P.append((px,pz,sz))
        for px,pz,sz in P:
            hh=H*g.uniform(.45,.95) if k=='towers' else H*g.uniform(.42,.85);an=g.uniform(0,3.14);el=g.uniform(1,1.9);m=(np.abs(X-px)<2600)&(np.abs(Z-pz)<2600)
            if not m.any():continue
            dx,dz=x[m]-px,z[m]-pz;u=(dx*np.cos(an)+dz*np.sin(an))/el;v=-dx*np.sin(an)+dz*np.cos(an);d=(np.abs(u)**2.6+np.abs(v)**2.6)**(1/2.6)-sz*(1+.22*np.sin(3*np.arctan2(v,u)+an))
            top=v0+H*c.get('ped',.42)*np.exp(-((px*px+pz*pz)**.5/2300)**2)+hh-np.maximum(d+sz,0)*.18;sl=c.get('wall',4.6);skirt=min(260,hh*.42) if k=='towers' else 30
            t=np.where(d<0,top,np.where(d*sl<hh-skirt,top-d*sl,np.maximum(top-(hh-skirt)-(d-(hh-skirt)/sl)*.72,0)));h[m]=np.maximum(h[m],t)
        f=ss(3300,6800,R);
        if k=='karst':
            fr=fbm(X+300*wx,Z+300*wz,1/900,4,sd+9);rng=vb+(pk-vb)*(ss(-.02,.16,fr)*(.5+.5*q)+.12*(b+.5))
        return mix(h,rng,f)
    if k=='mesa':
        nx,nz=X+420*wx+90*w2,Z+420*wz+90*w3;s=c.get('cs',3000);n1=np.abs(fbm(nx,nz,1/s,2,sd+20,.35))*s*.62;n2=np.abs(fbm(nx,nz,1/(s*.42),2,sd+21,.35))*s*.30+160;d=np.minimum(n1,n2)/c.get('open',1.)
        d=d+26*fbm(X,Z,1/130,4,sd+22);d=np.maximum(d,0);p=I(d,[0,95,190,275,360,470,550,630,1230],[0,.02,.20,.27,.52,.58,.60,.93,1.0])
        if c.get('buttes'):p=I(d,[0,60,260,365,420,1200],[0,.02,.28,.93,.97,1.])
        top=1+.10*fbm(X,Z,1/3000,3,sd+23)
        h=v0+H*p*top+ss(500,1100,d)*70*(fbm(X,Z,1/500,4,sd+24)+.2)
        if c.get('buttes'):h=np.where(d>450,h,h);lo=ss(-.05,.12,fbm(X+300*wx,Z+300*wz,1/2300,3,sd+25));h=mix(v0+H*.05+50*(w2+.3),h,lo)
        return h
    if k=='sea':
        u,v=rot(X,Z,c['ang']);L=c.get('land',.0)+fbm(X+300*wx,Z+300*wz,1/c.get('ls',4200),5,sd+26,.48)*1.1
        if c.get('isle',1):L=L+.42*np.exp(-(R/2500)**2)-.30*ss(3500,9000,R)
        else:L=L+.00030*(u+300)*np.exp(-(R/9000)**2)+.12*np.tanh(u/9000)
        g_=ridged(X+400*wx,Z+400*wz,1/1900,5,sd+3,.52);e=L*c.get('ls',4200)*.42
        hi=H*np.clip(.50+(g_-.4)*1.25+.2*w2,.12,1.25);cl=ss(-10,c.get('cw',150),e+40*w3)
        low=8+.035*np.maximum(e,0)+4*w2;sh=ss(.02,.20,fbm(X,Z,1/1500,3,sd+27)+c.get('shore',.0));inn=ss(20,520,e-230*sh)
        land=mix(low,hi,np.maximum(cl*(1-sh),inn));return np.where(e<0,np.maximum(-90,-4+e*.22),np.maximum(land*ss(-1,40,e),2.5*ss(0,20,e)))+v0
    if k=='caldera':
        dx,dz=X+240*w2+300*wx,Z+240*w3+300*wz;r=np.hypot(dx,dz)*(1+.10*np.sin(3*np.arctan2(dz,dx)+c['ang']));a=np.arctan2(dz,dx);R0=c.get('R0',1500);lip=1+.22*fbm(np.cos(a)*1500,np.sin(a)*1500,1/1300,3,sd+28)-c.get('gap',.55)*np.exp(-((np.angle(np.exp(1j*(a-c['ang'])))/.38)**2))
        p=I(r/R0,[0,.78,.89,.985,1.04,1.25,1.8,3.2,6],[0,.015,.12,.84,1.0,.90,.55,.12,.0]);h=v0+H*p*lip+40*fbm(X,Z,1/600,4,sd+29)*ss(.7,1.2,r/R0)
        if c.get('ocean'):h=np.minimum(h,v0+H*I(r/R0,[0,1.1,1.5,2.1,2.6],[9,9,.45,.06,-.12])+30*w2)
        if c.get('shelf'):fan=ss(.0,.14,fbm(X,Z,1/700,3,sd+30)-.25*ss(.62,.3,r/R0));h=np.where(r/R0<.86,np.maximum(h-45*ss(.80,.66,r/R0),(c['water']+4+3*w2)*fan+(h-45)*(1-fan)),h)
        if c.get('cone'):rc=np.hypot(X-c['cone'][0],Z-c['cone'][1]);h=np.maximum(h,v0+H*c['cone'][2]-np.abs(rc-90)*.62+20*w2)
        o=np.where(r/R0<1.1,v0,v0+c.get('out',0));f=ss(3.4,6.,r/R0);return mix(h,rng if not c.get('ocean') else np.full_like(h,-90),f)+(o-v0)*ss(1.1,2.2,r/R0)
B=dict( # rock, soil, plants and air for each kind of country
 lime=dict(cRock=[.414,.392,.361],cRock2=[.33,.316,.3],cStain=[.54,.37,.22],cGrass=[.0748,.104,.0317],cGrass2=[.1284,.143,.0516],cScree=[.407,.39,.362],cForest=[.0158,.0302,.0101],cSoil=[.075,.06,.036],style=[.5,.5,.12,.75],trees=[.78,.2,.02],treeH=[15,27],roof=0,haze=2.0e-5,turb=3.2e-6),
 grey=dict(cRock=[.313,.305,.289],cRock2=[.217,.215,.206],cStain=[.38,.27,.16],cGrass=[.0681,.1156,.0293],cGrass2=[.1136,.1501,.0463],cScree=[.334,.325,.306],cForest=[.0144,.0317,.0094],cSoil=[.07,.056,.034],style=[.3,.7,.3,.9],trees=[.7,.1,.2],treeH=[14,26],roof=0,haze=2.4e-5,turb=3.4e-6),
 gneiss=dict(cRock=[.234,.226,.215],cRock2=[.158,.155,.153],cStain=[.25,.2,.13],cGrass=[.081,.0883,.0276],cGrass2=[.1365,.1073,.0408],cScree=[.243,.237,.226],cForest=[.0225,.0403,.0108],cSoil=[.085,.058,.03],style=[.12,.55,.8,.8],trees=[.35,.05,.6],treeH=[6,13],roof=1,haze=1.9e-5,turb=2.4e-6),
 granite=dict(cRock=[.40,.385,.36],cRock2=[.31,.30,.285],cStain=[.45,.34,.2],cGrass=[.095,.105,.038],cGrass2=[.17,.15,.065],cScree=[.36,.345,.32],cForest=[.0172,.030,.0115],cSoil=[.10,.075,.045],style=[.35,.3,.08,1.0],trees=[.72,.26,.02],treeH=[18,34],roof=0,haze=1.8e-5,turb=2.6e-6),
 high=dict(cRock=[.302,.282,.255],cRock2=[.199,.191,.183],cStain=[.40,.255,.14],cGrass=[.0864,.1047,.0352],cGrass2=[.1428,.1318,.0551],cScree=[.303,.285,.265],cForest=[.0173,.031,.0101],cSoil=[.085,.066,.04],style=[.45,.3,.12,.7],trees=[.6,.38,.02],treeH=[12,22],roof=0,haze=1.7e-5,turb=1.7e-6),
 red=dict(cRock=[.43,.205,.108],cRock2=[.50,.30,.18],cStain=[.24,.10,.055],cGrass=[.17,.145,.075],cGrass2=[.23,.18,.10],cScree=[.42,.215,.12],cForest=[.045,.055,.024],cSoil=[.33,.16,.085],style=[.55,.05,0,.9],trees=[.05,.15,.8],treeH=[3,6],roof=2,haze=1.7e-5,turb=3.4e-6),
 tan=dict(cRock=[.48,.385,.27],cRock2=[.39,.29,.195],cStain=[.34,.19,.10],cGrass=[.19,.165,.09],cGrass2=[.26,.21,.12],cScree=[.45,.36,.25],cForest=[.05,.058,.026],cSoil=[.36,.27,.17],style=[.45,.05,0,.75],trees=[.05,.1,.85],treeH=[3,6],roof=2,haze=2.6e-5,turb=4.6e-6),
 basalt=dict(cRock=[.105,.098,.092],cRock2=[.075,.072,.07],cStain=[.21,.105,.06],cGrass=[.062,.115,.026],cGrass2=[.105,.155,.038],cScree=[.10,.093,.087],cForest=[.0145,.036,.0095],cSoil=[.05,.036,.024],style=[.3,1.1,.75,.5],trees=[.05,.02,.93],treeH=[6,12],roof=1,haze=2.4e-5,turb=3.4e-6),
 iceland=dict(cRock=[.12,.11,.10],cRock2=[.085,.08,.077],cStain=[.24,.13,.075],cGrass=[.105,.125,.035],cGrass2=[.165,.16,.05],cScree=[.115,.107,.10],cForest=[.03,.045,.014],cSoil=[.06,.045,.03],style=[.4,.9,.9,.45],trees=[.02,0,.98],treeH=[2.5,5],roof=1,haze=1.6e-5,turb=2.0e-6),
 karst=dict(cRock=[.369,.355,.331],cRock2=[.255,.25,.236],cStain=[.52,.33,.17],cGrass=[.0506,.0908,.0264],cGrass2=[.0883,.1248,.0408],cScree=[.344,.332,.31],cForest=[.0187,.0418,.0115],cSoil=[.07,.055,.03],style=[.35,1.0,.35,1.0],trees=[.12,.03,.85],treeH=[8,17],roof=2,haze=5.6e-5,turb=5.6e-6),
 orange=dict(cRock=[.42,.31,.215],cRock2=[.30,.245,.19],cStain=[.50,.26,.12],cGrass=[.105,.10,.04],cGrass2=[.18,.14,.06],cScree=[.36,.29,.22],cForest=[.024,.034,.013],cSoil=[.11,.08,.05],style=[.5,.2,.05,.7],trees=[.5,.1,.4],treeH=[9,17],roof=0,haze=1.5e-5,turb=1.6e-6),
 fall=dict(cRock=[.30,.285,.262],cRock2=[.215,.207,.197],cStain=[.38,.26,.15],cGrass=[.16,.115,.035],cGrass2=[.24,.145,.045],cScree=[.32,.305,.28],cForest=[.075,.058,.013],cSoil=[.10,.065,.035],style=[.35,.5,.35,.8],trees=[.38,.42,.2],treeH=[13,23],roof=0,haze=2.4e-5,turb=3.0e-6),
)
def P(id,name,region,kind,rock,blurb,valley,H,ang=0.,seed=0,tree=None,hi=None,snow=None,**k): return dict(id=id,name=name,region=region,kind=kind,rock=rock,blurb=blurb,valley=valley,H=H,ang=ang,seed=seed,tree=tree,hi=hi,snow=snow,**k)
N=[
P('ironwall','Iron Wall','Bernese front, Switzerland','valley','grey','Twelve hundred meters of layered limestone over a flat green valley.',820,1750,.0,101,1850,2300,3000,floor=330,st=1.6,band=[(1300,1750,2.6)],terr=(42,.7)),
P('blackfjord','Black Fjord','Sunnmore coast, Norway','valley','gneiss','Wet black walls drop straight into cold water.',0,1350,.7,102,480,1050,1650,floor=430,st=1.9,water=0,terr=(30,.3),shelf=1),
P('granitecathedral','Granite Cathedral','Sierra Nevada, California','valley','granite','Clean pale granite, tall pines and one long meadow.',1210,1250,1.57,103,2500,2750,3900,floor=420,st=2.4,terr=(60,.08),crag=.55,cuts=.6),
P('larchgold','Golden Larches','Engadine, Switzerland','valley','fall','October forest burning yellow under grey rock.',1650,1350,.4,104,2350,2650,3050,floor=300,st=1.3),
P('troll','Troll Teeth','Romsdal, Norway','valley','gneiss','A jagged skyline and the highest wall in the north.',60,1700,2.3,105,500,1150,1650,floor=260,st=2.0,rug=1.5,terr=(34,.3)),
P('greenstep','Green Staircase','Vercors, France','valley','lime','Forest, cliff, forest, cliff, all the way down.',620,1250,1.1,106,1950,2300,3600,floor=350,st=1.3,band=[(900,1100,3.),(1300,1480,3.)],terr=(80,.75)),
P('bluelake','Blue Lake Wall','Upper Austria','valley','lime','Two cliffs facing each other across a deep blue lake.',510,1400,.25,107,1650,2050,3400,floor=460,st=1.7,water=508,shelf=1),
P('icevalley','Glacier Door','Mont Blanc range, France','valley','high','Ice above, hot rock below, larches at the bottom.',1060,2300,.9,108,2050,2450,2950,floor=280,st=1.5,rug=1.4),
P('cedar','Cedar Gorge','Taurus Mountains, Turkey','valley','tan','Dry gold cliffs with dark cedars clinging to the ledges.',540,1350,2.0,109,1850,2300,4000,floor=190,st=1.8,terr=(46,.6)),
P('maple','Maple Notch','White Mountains, New Hampshire','valley','fall','Low mountains on fire with autumn color.',330,1080,.55,110,1300,1450,2600,floor=380,st=2.6,terr=(30,.2),crag=.8),
P('emerald','Emerald Trough','Fiordland, New Zealand','valley','gneiss','Rainforest to the snow line, waterfalls all year.',10,1650,1.9,111,1050,1450,1900,floor=380,st=1.9,water=6,shelf=1,mossy=1),
P('sawtooth','Sawtooth Alley','Julian Alps, Slovenia','valley','lime','A narrow lane between two rows of white teeth.',780,1650,2.75,112,1750,2150,3200,floor=200,st=1.7,rug=1.5),
P('lonehorn','Lone Horn','Pennine Alps, Switzerland','peak','high','One perfect pyramid with a launch on every side.',1620,2450,.6,121,2250,2650,3150,arms=4,R0=2000),
P('whitetooth','White Tooth','Cordillera Blanca, Peru','peak','high','Snow flutes and thin air, then golden grass.',3050,2350,1.9,122,3600,4150,4550,arms=5,R0=1800),
P('sugar','Sugar Cones','Guanabara Bay, Brazil','towers','granite','Smooth granite domes over jungle and beaches.',4,760,.2,123,900,1200,4000,n=9,sz=(190,360),ped=.04,wall=3.4,Rm=2100,terr=(60,.05),crag=.4,jungle=1,water=3,vb=-60,pk=420,rs=5200),
P('thunder','Thunder Peak','Canadian Rockies, Alberta','peak','grey','Striped cliffs stacked like a wedding cake.',1480,1700,2.6,124,2150,2500,3100,arms=5,R0=1900,terr=(70,.85)),
P('sentinel','The Sentinel','Karakoram, Pakistan','peak','orange','A golden tower where the glaciers meet.',3350,2500,1.2,125,3450,4000,4900,arms=3,R0=1500,crag=.8),
P('olivepeak','Olive Mountain','Crete, Greece','peak','tan','Warm bare rock, olive groves and a line of blue sea.',6,1500,.9,126,900,1500,4000,arms=5,R0=2100,water=2,vb=-160,pk=900),
P('threesisters','Three Sisters','Sesto Dolomites, Italy','towers','lime','Three blunt towers standing in their own gravel.',1750,1250,.0,131,2100,2350,3400,n=7,sz=(170,300),ped=.45),
P('organpipes','Organ Pipes','Brenta Dolomites, Italy','towers','lime','A crowd of thin towers with gaps you can fly.',1450,1500,.0,132,1950,2250,3400,n=20,sz=(80,190),ped=.42),
P('needles','Needle Garden','Black Hills, South Dakota','towers','granite','Rounded granite spires in deep pine forest.',1250,850,.0,133,2600,2900,4000,n=34,sz=(50,130),ped=.40,terr=(30,.05)),
P('citadel','The Citadel','Kyrgyz Ala-Too','towers','orange','A ring of orange walls around one high meadow.',2550,1500,.0,134,2900,3300,4000,n=11,sz=(200,340),ped=.30,gap=1.2),
P('oldmen','The Old Men','Aragon, Spain','towers','red','Rust-red conglomerate towers as round as thumbs.',620,850,.0,135,1700,2200,4000,n=18,sz=(90,210),ped=.35,terr=(22,.35),grove=1),
P('stonewood','Stone Forest','Tsaranoro, Madagascar','towers','granite','Bald domes over yellow savanna and rice fields.',850,1050,.0,136,1300,2600,5000,n=12,sz=(170,330),ped=.25,terr=(60,.05),crag=.5,dry=1),
P('floating','Floating Pillars','Zhangjiajie, China','karst','karst','Hundreds of sandstone pillars with trees on top.',380,900,.0,141,2600,2700,5000,n=90,sz=(35,85),ped=.35,wall=7.),
P('dragonbay','Dragon Bay','Quang Ninh, Vietnam','karst','karst','Limestone islands rising out of flat green water.',4,680,.0,142,2600,2700,5000,n=60,sz=(70,190),ped=.0,wall=3.8,water=1.5,pk=420,vb=-50),
P('moonriver','Moon River','Guangxi, China','karst','karst','Steep green cones around a winding river.',150,780,.0,143,2600,2700,5000,n=55,sz=(80,190),ped=.05,wall=3.2),
P('tsingy','Grey Blades','Western Madagascar','karst','grey','Sharp grey limestone over dry woodland.',220,820,.0,144,2600,2700,5000,n=48,sz=(60,170),ped=.30,wall=6.,dry=1),
P('redcanyon','Red Canyon','Colorado Plateau, Arizona','mesa','red','A mile of red steps down to a brown river.',780,1300,.0,151,3000,4000,5000,cs=3200,terr=(85,.9)),
P('moab','Copper Rim','Canyon country, Utah','mesa','red','Smooth copper walls and a jeep track far below.',1220,1400,.0,152,3000,4000,5000,cs=2600,terr=(120,.8),open=1.3,dry=1),
P('monument','Lonely Buttes','Navajo desert','mesa','red','Flat-topped towers far apart on an empty plain.',1580,1000,.0,153,3000,4000,5000,cs=2300,buttes=1,terr=(90,.7),open=1.0,dry=1),
P('goldgorge','Gold Gorge','High Atlas, Morocco','mesa','tan','A crooked gorge with palms along the water.',1050,1300,.0,154,1250,4000,5000,cs=2400,terr=(50,.7),open=.95),
P('tableland','Lost Tableland','Gran Sabana, Venezuela','mesa','karst','Jungle below, jungle above, and a wall between.',880,1150,.0,155,3500,4000,5000,cs=3600,buttes=1,terr=(70,.6),open=1.3,jungle=1),
P('wadi','Sand River','Wadi Rum, Jordan','mesa','red','Sandstone islands in a sea of pink sand.',900,1000,.0,156,1000,4000,5000,cs=2100,buttes=1,terr=(40,.4),open=.95,dry=1),
P('whitecanyon','White Canyon','Verdon, France','mesa','lime','Pale limestone, scrub oak and a turquoise river.',480,1750,.0,157,2600,3000,5000,cs=3150,terr=(60,.8),open=1.02,green=1),
P('greencliffs','Green Ramparts','Na Pali, Hawaii','sea','basalt','Knife-edged green ridges falling into the surf.',0,1150,.3,161,1200,1500,5000,isle=0,cw=420,rug=1.4,jungle=1),
P('hornisland','Horn Island','Senja, Norway','sea','gneiss','Dark horns standing in the sea under a low sun.',0,900,1.4,162,160,500,900,isle=1,ls=3600,cw=260,rug=1.3),
P('basaltsea','Bird Cliffs','Faroe Islands','sea','iceland','Grass to the very edge, then nothing until the waves.',0,960,2.2,163,40,900,1500,isle=1,ls=4800,cw=90,terr=(36,.8)),
P('chalkcoast','Chalk Coast','Zakynthos, Greece','sea','lime','White cliffs over water too blue to be real.',0,800,2.8,164,700,1200,5000,isle=0,cw=80,terr=(40,.4),dry=1),
P('sevenstacks','Seven Stacks','Isle of Skye, Scotland','sea','iceland','Green slopes, black crags and loose sea stacks.',0,1180,.9,165,120,700,1100,isle=0,ls=3300,cw=90,terr=(30,.5)),
P('coralhorn','Coral Horn','Bora Bora, French Polynesia','sea','basalt','A black tooth in the middle of a lagoon.',0,980,.0,166,1200,1500,5000,isle=1,ls=3000,cw=360,rug=1.5,jungle=1),
P('firering','Ring of Fire','East Java, Indonesia','caldera','basalt','A crater wall, a sand sea and a smoking cone.',1950,950,.5,171,2500,3100,5000,R0=1700,cone=(300,-200,.55),dry=1),
P('craterlake','Crater Lake Rim','Cascade Range, Oregon','caldera','iceland','A round blue lake far down inside an old volcano.',1700,1080,2.2,172,2500,2650,2900,R0=1800,water=1712,cone=(-500,300,.38),shelf=1),
P('ashvalley','Ash Valley','Landmannalaugar, Iceland','caldera','iceland','Rust, black and moss green, with snow in the gullies.',560,880,4.0,173,200,900,1350,R0=1500,colour=1),
P('sunkenring','Sunken Ring','Santorini, Greece','caldera','basalt','Banded cliffs around a drowned volcano.',4,900,1.2,174,60,1500,5000,R0=1900,water=0,terr=(40,.8),ocean=1,vb=-80,pk=200,dry=1,shelf=1),
P('windtowers','Wind Towers','Southern Patagonia, Chile','spires','orange','Three granite spikes and wind you can lean on.',620,1950,.3,181,1050,1500,1950,ws=1500),
P('cathedrals','Ice Cathedrals','Alaska Range','spires','high','Knife ridges hung with ice above a wide glacier valley.',1050,2100,1.0,182,1150,1500,2050,ws=1700),
P('rakaposhi','Apricot Valley','Hunza, Pakistan','spires','orange','Seven-thousanders above terraces of apricot trees.',2250,2450,1.7,183,3150,3600,4200,ws=1900),
P('aiguille','Red Needles','Chamonix, France','spires','orange','Sharp granite, sharp shadows, sharp turns.',1080,1950,2.4,184,2000,2300,2900,ws=1300),
P('bugaboo','Hound Teeth','Purcell Mountains, Canada','spires','granite','Pale spires poking through old ice.',1350,1500,.8,185,2150,2350,2750,ws=1400),
]
N2=[
P('eigershade','North Shade','Bernese Oberland, Switzerland','valley','high','A black north wall that never sees the sun, and a railway meadow below.',930,2100,.15,201,1850,2350,2900,floor=340,st=1.9,rug=1.3,terr=(38,.6)),
P('lauterwall','Seventy Falls','Lauterbrunnen, Switzerland','valley','grey','A flat green trench between two gray walls, with a village in the middle.',800,1200,.5,202,1900,2300,3000,floor=390,st=2.4,terr=(50,.4)),
P('gorgeblue','Gorge Blue','Gorges du Verdon, France','valley','lime','Milky water at the foot of a pale, dry gorge.',470,1300,1.35,203,1500,1900,3600,floor=200,st=2.4,water=470,shelf=1,terr=(46,.7),crag=.9),
P('kjerag','Boulder Fjord','Lysefjord, Norway','valley','granite','Smooth granite straight down to the fjord.',0,1240,2.55,204,560,850,1500,floor=360,st=2.5,water=0,shelf=1,terr=(60,.1),crag=.6),
P('hardanger','Orchard Fjord','Hardanger, Norway','valley','gneiss','Fruit trees by the water, glacier on the plateau.',0,1420,1.1,205,820,1100,1450,floor=420,st=1.7,water=0,shelf=1),
P('dolovalley','Rose Garden','South Tyrol, Italy','valley','lime','Rock that glows pink at dusk above a wine valley.',700,1900,.75,206,1950,2300,3300,floor=380,st=1.6,rug=1.5,pink=1),
P('trento','Bridge Wall','Trentino, Italy','valley','lime','A clean yellow face, a big scree fan, a sleepy town.',230,1250,2.2,207,1700,2100,3500,floor=420,st=2.1,terr=(40,.6)),
P('squamish','Rain Coast','Howe Sound, British Columbia','valley','granite','Dark firs, gray slabs and salt water.',0,1150,.35,208,1350,1650,2100,floor=430,st=2.0,water=0,shelf=1,terr=(60,.1),crag=.6),
P('zionish','Virgin Canyon','Zion country, Utah','valley','red','Red and white walls over a green ribbon of cottonwoods.',1230,1060,1.75,209,2300,3500,5000,floor=170,st=2.8,terr=(90,.7),cuts=.7,grove=1),
P('wadihigh','Honey Canyon','Hajar Mountains, Oman','valley','tan','Bare honey-colored rock with a palm oasis below.',420,1450,2.9,210,1200,3000,5000,floor=170,st=2.0,terr=(55,.7),dry=1),
P('altai','Falcon Valley','Altai, Mongolia','valley','orange','Dry golden steppe under rust-colored mountains.',1750,1350,.95,211,2350,2700,3300,floor=420,st=1.4,dry=1),
P('tianshan','Heaven Valley','Tian Shan, Kazakhstan','valley','high','Blue spruce on one side, bare rock on the other.',1650,1900,2.45,212,2750,3100,3500,floor=300,st=1.5,rug=1.3),
P('patagonvalley','Condor Valley','Aysen, Chile','valley','basalt','Southern beech, black cliffs and a wind that never stops.',310,1450,1.55,213,1100,1400,1800,floor=350,st=1.8,mossy=1),
P('lofotwall','Midnight Wall','Lofoten, Norway','valley','gneiss','Black teeth over green water and red cabins.',0,1150,2.05,214,260,560,900,floor=460,st=2.0,water=0,shelf=1,rug=1.5),
P('appalach','Laurel Gap','Blue Ridge, North Carolina','valley','fall','Soft old mountains with one hard edge.',420,1120,.25,215,1700,2000,3600,floor=330,st=2.4,terr=(34,.4),crag=.7),
P('kingtable','King Table','Drakensberg, South Africa','valley','basalt','A green wall three kilometers long and a thousand meters high.',1650,1250,.65,216,1900,2700,4500,floor=420,st=2.3,terr=(70,.8),grassy=1),
P('matterfour','Four Corners Peak','High Valais, Switzerland','peak','high','Four ridges, four faces, one very small summit.',1750,2300,.0,221,2250,2650,3100,arms=4,R0=1900),
P('fitztower','Storm Needle','Los Glaciares, Argentina','peak','orange','A wall of golden granite the wind has scrubbed clean.',650,2050,.8,222,1150,1500,2000,arms=3,R0=1500,crag=.8),
P('robson','King Mountain','Canadian Rockies','peak','grey','Layer cake limestone with ice for frosting.',1000,2350,1.6,223,2000,2350,2850,arms=5,R0=2000,terr=(80,.85)),
P('kinabalu','Borneo Crown','Sabah, Malaysia','peak','granite','Bare granite horns poking out of cloud forest.',1450,1900,2.4,224,3000,3300,5200,arms=5,R0=1900,terr=(60,.1),crag=.5,jungle=1),
P('ararat','Lone Fire Mountain','Eastern Turkey','peak','basalt','An old volcano standing alone on a brown plain.',1500,2100,.4,225,2000,2500,3300,arms=6,R0=2300,dry=1),
P('stetind','Anvil Peak','Nordland, Norway','peak','granite','A blunt gray anvil rising straight out of the sea.',2,1250,1.9,226,380,700,1100,arms=3,R0=1350,water=0,vb=-90,pk=1000,rs=5200,terr=(60,.15)),
P('cadinis','Little Gnomes','Cadini Group, Italy','towers','lime','A crooked crowd of small towers, close together.',1650,1300,.0,231,2050,2300,3300,n=26,sz=(70,160),ped=.44),
P('meteora','Hanging Monks','Thessaly, Greece','towers','tan','Round sandstone pillars above an old town.',260,720,.0,232,1500,2500,5000,n=24,sz=(80,190),ped=.18,terr=(60,.1),crag=.5,grove=1),
P('trango','Nameless Towers','Baltistan, Pakistan','towers','orange','The biggest walls on Earth, with ice at their feet.',3900,1950,.0,233,3500,4000,4900,n=8,sz=(170,300),ped=.30,wall=5.4,crag=.7),
P('torcal','Giant Chimneys','Cappadocia, Turkey','towers','tan','Soft cream cones and columns in a dry valley.',1050,640,.0,234,1700,3000,5000,n=46,sz=(50,120),ped=.22,wall=3.6,terr=(40,.3),dry=1),
P('spitz','Saxon Spires','Elbe Sandstone, Germany','towers','grey','Dark sandstone chimneys standing in beech woods.',160,620,.0,235,1500,2000,3500,n=40,sz=(60,150),ped=.18,wall=5.6),
P('arches','Copper Giants','Colorado Plateau, Utah','towers','red','Copper-red fins and towers on open slickrock.',1280,820,.0,236,2600,3500,5000,n=16,sz=(110,240),ped=.22,terr=(100,.7),dry=1),
P('sevenbrides','Seven Brides','Musandam, Oman','towers','tan','Desert towers with their feet in the sea.',4,900,.0,237,900,2500,5000,n=14,sz=(140,300),ped=.02,wall=3.8,water=2,vb=-60,pk=700,rs=5200,dry=1),
P('phangnga','James Lagoon','Phang Nga, Thailand','karst','karst','Overgrown limestone islands in warm green water.',4,600,.0,241,2600,2700,5000,n=48,sz=(60,170),ped=.0,wall=4.6,water=1.5,pk=380,vb=-50),
P('guilin','Paper Mountains','Li River, China','karst','karst','A sea of steep green hills fading into mist.',140,720,.0,242,2600,2700,5000,n=70,sz=(70,160),ped=.04,wall=3.4),
P('vinales','Tobacco Hills','Pinar del Rio, Cuba','karst','karst','Round green domes over red tobacco fields.',110,860,.0,243,2600,2700,5000,n=34,sz=(120,260),ped=.03,wall=4.8),
P('stoneforest','Fin Forest','Yunnan, China','karst','grey','Thousands of gray fins packed like teeth.',1700,640,.0,244,2900,3200,5000,n=110,sz=(35,90),ped=.20,wall=6.5),
P('puertorico','Coffee Karst','Arecibo, Puerto Rico','karst','karst','Haystack hills and sinkholes under wet forest.',190,640,.0,245,2600,2700,5000,n=62,sz=(80,180),ped=.10,wall=3.2),
P('fishriver','Fish Canyon','Southern Namibia','mesa','tan','A huge empty canyon in the oldest desert.',420,1500,.0,251,1200,4000,5000,cs=3000,terr=(60,.85),open=1.0,dry=1),
P('copper','Copper Canyon','Chihuahua, Mexico','mesa','orange','Pine on the rim, cactus at the bottom.',900,1550,.0,252,2600,3500,5000,cs=3300,terr=(70,.6),open=1.15,green=1),
P('blackcanyon','Painted Wall','Gunnison, Colorado','mesa','gneiss','Black rock with pink stripes, and barely any light.',1750,1100,.0,253,3000,3500,4500,cs=2800,terr=(40,.2),open=1.0,green=1),
P('blyde','Three Rondavels','Mpumalanga, South Africa','mesa','fall','Round grassy huts of rock above a green canyon.',620,1500,.0,354,2200,3000,5000,cs=3300,terr=(70,.6),open=1.15,green=1),
P('simien','Baboon Edge','Simien Mountains, Ethiopia','mesa','basalt','A torn green plateau with a drop you feel in your stomach.',2100,1500,.0,255,3300,4000,5000,cs=3000,terr=(60,.7),open=1.15,grassy=1),
P('valleysun','Valley of the Sun','Navajo country, Arizona','mesa','red','Lonely red blocks and very long shadows.',1520,1050,.0,256,3000,4000,5000,cs=2500,buttes=1,terr=(110,.7),open=1.0,dry=1),
P('auyan','Angel Mesa','Canaima, Venezuela','mesa','karst','Clouds on the mesa, jungle on the floor, waterfalls between.',520,1350,.0,257,3500,4000,5000,cs=3300,buttes=1,terr=(90,.6),open=1.15,jungle=1),
P('cliffsmoher','Atlantic Edge','County Clare, Ireland','sea','iceland','Flat fields that simply stop, and the ocean booming below.',0,1320,.6,261,40,900,2500,isle=0,ls=4600,shore=.10,cw=80,terr=(30,.9)),
P('madeira','Garden Cliffs','Madeira, Portugal','sea','basalt','Banana terraces on impossible slopes.',0,1150,1.7,262,1300,1700,5000,isle=1,ls=4000,cw=240,rug=1.4,jungle=1),
P('stkilda','Edge of the World','Outer Hebrides, Scotland','sea','gneiss','The last islands before America, loud with birds.',0,820,2.6,263,20,700,1500,isle=1,ls=3000,cw=100,rug=1.3),
P('sardinia','Moon Coast','Sardinia, Italy','sea','lime','White limestone, juniper and a sea like glass.',0,1020,.2,264,700,1200,5000,isle=0,ls=4200,shore=.10,cw=90,terr=(44,.5),dry=1),
P('molokai','Long Green Wall','Molokai, Hawaii','sea','basalt','The tallest sea cliffs anywhere, folded like a curtain.',0,1180,1.2,265,1300,1600,5000,isle=0,ls=5200,cw=300,rug=1.6,jungle=1),
P('reunion','Pitons Bowl','Reunion Island','caldera','basalt','A green bowl with walls a thousand meters high.',950,1250,1.0,271,2100,2600,5000,R0=1850,jungle=1,cone=(200,200,.45)),
P('ngoro','Lion Crater','Northern Tanzania','caldera','basalt','A ring of cliffs around a whole savanna.',1700,820,2.9,272,2600,3000,5000,R0=2000,dry=1),
P('denaliwall','White Fangs','Alaska Range','spires','high','Ice faces, black ridges and no trees at all.',900,2350,.6,281,700,1150,1700,ws=1800),
P('kirkjufell','Arctic Teeth','East Greenland','spires','gneiss','Dark spires over a cold gray valley, far from anyone.',0,1500,1.5,282,20,420,900,ws=1500,rug=1.3),
]
N=N+N2
assert len(N)==100 and len({c['id'] for c in N})==100 and len({c['seed'] for c in N})==100 and len({c['name'] for c in N})==100,len(N)
