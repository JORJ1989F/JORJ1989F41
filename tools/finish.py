# names the launch points, clears trees where people stand and land, and writes the place list for the game
import json,os,shutil,sys,math
import numpy as np
from PIL import Image
from maps import N,B,ss
from lib import mix
G='/home/claude/work/';D=os.environ.get('GAME',G+'game')+'/data/';NEED=int(os.environ.get('NEED','20'));HAND=dict(couloir=(3080,27),crack=(2150,26),road=(1800,13),summit=(4490,24),arch=(1600,17));TIME=dict(couloir=75,crack=75,road=84,summit=102,arch=69)
A1='Raven Goat Chimney Pulpit Echo Frost Falcon Hermit Broken Crooked Silent Upper Lower Black Pale Rusty Split Hanging Leaning Hidden Windy Shepherd Miller Smuggler Lantern Marmot Juniper Thistle Copper Iron Morning Evening Far Lost Twin Narrow Swallow Candle Anvil Hollow'.split()
A2='Step Ledge Nose Corner Balcony Shelf Edge Prow Gate Notch Rib Slab Perch Block Shoulder Tooth'.split()
def names(sd,n):
    g=np.random.default_rng(sd);a=g.permutation(len(A1));b=np.concatenate([g.permutation(len(A2)) for _ in range(3)]);return [A1[a[i]]+' '+A2[b[i]] for i in range(n)]
def launches(id,sd,hand=None):
    L=json.load(open(G+'launch/'+id+'.json'));o=[]
    if hand:o.append(dict(name='The Classic Line',ex=hand['ex'],dir=hand['dir'],lz=hand['lz'],drop=round(hand['ex'][1]-hand['lz'][1]),len=(len(hand['line'])-1)*20,time=TIME[id],low=30,line=hand['line']))
    for l,n in zip(L,names(sd,len(L))):
        l=dict(l);l['name']=n;l['alt']=1;o.append(l)
    return o[:20]
def clear(id,sp,L):
    raw=G+'maskraw/'+id+'.png'
    if not os.path.exists(raw):Image.open(D+id+'_m.jpg').convert('RGB').save(raw)
    m=np.asarray(Image.open(raw)).astype(np.float32);n=m.shape[0];a=((np.arange(n)+.5)/n-.5)*2048*sp;X,Z=np.meshgrid(a,a);k=np.ones((n,n),np.float32)
    for l in L:
        x,_,z=l['ex'];dx,dz=l['dir'];u=(X-x)*dx+(Z-z)*dz;v=np.abs(-(X-x)*dz+(Z-z)*dx);k*=ss(26,34,np.hypot(X-x,Z-z));k*=1-ss(-8,0,u)*ss(75,55,u)*ss(26,16,v)
        k*=ss(95,150,np.hypot(X-l['lz'][0],Z-l['lz'][2]))
    m[...,0]*=k;Image.fromarray((m+.5).clip(0,255).astype(np.uint8)).save(D+id+'_m.jpg',quality=80,subsampling=0)
def place(c,L):
    b=dict(B[c['rock']]);v,H=c['valley'],c['H'];k=c['kind'];b['cGrass']=list(b['cGrass']);g=np.random.default_rng(c['seed'])
    if c.get('jungle'):b.update(trees=[.02,.01,.97],treeH=[6,12],cForest=[.0155,.040,.0098],cGrass=[.052,.10,.024],cGrass2=[.09,.14,.036],haze=max(b['haze'],4.2e-5));b['style']=[b['style'][0],1.0,.5,b['style'][3]]
    if c.get('dry'):b.update(cGrass=[.17,.14,.06],cGrass2=[.24,.19,.085],cForest=[.05,.058,.024],trees=[.1,.05,.85],treeH=[4,8]);b['style']=[b['style'][0],.25,0,b['style'][3]]
    if c.get('mossy'):b['style']=[.2,1.0,.9,.9];b.update(cForest=[.0145,.036,.0095],trees=[.1,.02,.88],treeH=[8,16])
    if c.get('green'):b.update(cForest=[.024,.040,.013],trees=[.3,.05,.65],treeH=[6,12])
    if c.get('pink'):b.update(cRock=[.47,.375,.335],cRock2=[.36,.30,.275])
    if c.get('grassy'):b.update(cGrass=[.082,.125,.030],cGrass2=[.145,.165,.046]);b['style']=[b['style'][0],1.0,.4,.6]
    if c.get('grove'):b.update(cGrass=[.12,.115,.045],cForest=[.03,.045,.016],treeH=[4,9])
    if c.get('colour'):b.update(cRock=[.26,.16,.105],cRock2=[.17,.125,.10],cScree=[.24,.17,.125],cStain=[.36,.17,.08])
    a=math.atan2(L[0]['dir'][0],L[0]['dir'][1])*180/math.pi;sun=lambda x,y:[round((x+a+180)%360-180,1),y]
    group={'valley':'Fjords and lakes' if 'water' in c else 'Great valleys','peak':'Single peaks','towers':'Rock towers','karst':'Karst pillars','mesa':'Canyons and mesas','sea':'Sea cliffs','caldera':'Volcanoes','spires':'Granite spires'}[k]
    o=dict(id=c['id'],group=group,name=c['name'],region=c['region'],blurb=c['blurb'],drop=max(l['drop'] for l in L),fast=max(l['max'] for l in L)+6,levels=[c['tree'],c['hi'],c['snow'],0],fields=.9 if k=='valley' and c['rock'] in('lime','grey','fall') and 'water' not in c else 0,cultH=v+60)
    o.update(b);hz={'red':1500,'tan':1500}.get(c['rock'],1000);o.update(hazeH=hz,cov=round(float(g.uniform(.22,.52) if c['rock'] not in('red','tan') else g.uniform(.12,.34)),2),base=int(g.uniform(1300,2100)),thick=int(g.uniform(900,1500)),cirrus=round(float(g.uniform(.3,1)),2),seed=round(float(g.uniform(0,1)),2),sun=dict(morning=sun(-118,36 if k!='caldera' else 42),noon=sun(160,50),evening=sun(66,9.5 if H<1500 else 10.5)),puffs=int(g.integers(0,9)) if H>1100 and c['rock'] not in('red','tan') else 0,wind=int(g.integers(2,6)))
    return o
if __name__=='__main__':
    out=[];tot=0
    for id,(e,t) in HAND.items():
        m=json.load(open(D+id+'.json'));L=launches(id,e,m);json.dump(L,open(D+id+'_l.json','w'),separators=(',',':'));clear(id,m['sp'],L[1:]);tot+=len(L);print(id,len(L))
    for c in N:
        if not os.path.exists(G+'launch/'+c['id']+'.json'):print('missing',c['id']);continue
        L=launches(c['id'],c['seed'])
        if len(L)<NEED:print('SKIP',c['id'],len(L));continue
        m=json.load(open(D+c['id']+'.json'));json.dump(L,open(D+c['id']+'_l.json','w'),separators=(',',':'));clear(c['id'],m['sp'],L);out.append(place(c,L));tot+=len(L);print(c['id'],len(L),end='  ')
    open(D[:-5]+'js/maps.js','w').write('// Fifty more maps, written by the map generator.\nexport const MORE = [\n'+',\n'.join('  '+json.dumps(o,separators=(',',':')) for o in out)+',\n];\n');print('\nplaces',len(out)+5,'launch points',tot)
