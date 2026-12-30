# one file per map (heights, forest map and launch points together) and one sheet of map pictures
import json,os,re,sys
import numpy as np
from PIL import Image
S=sys.argv[1];O=sys.argv[2]  # source data folder, game folder to write into
only=sys.argv[3:]
os.makedirs(O+'/data',exist_ok=True);W=2048
def pad(b): a=np.frombuffer(b,np.uint8);n=-(-len(a)//W)*W;q=np.zeros(n,np.uint8);q[:len(a)]=a;return q.reshape(-1,W)
def pack(i):
    j=open(f'{S}/{i}.json','rb').read();l=open(f'{S}/{i}_l.json','rb').read();m=open(f'{S}/{i}_m.jpg','rb').read();h=np.asarray(Image.open(f'{S}/{i}_h.png'));a=np.asarray(Image.open(f'{S}/{i}_hm.png'));b=np.asarray(Image.open(f'{S}/{i}_hf.png'))
    im=np.vstack([pad(np.array([0x4d534b31,len(j),len(l),len(m)],'<u4').tobytes()),pad(j),pad(l),pad(m),h,np.hstack([a,b])]);Image.fromarray(im,'L').save(f'{O}/data/{i}.png',optimize=False,compress_level=7);return os.path.getsize(f'{O}/data/{i}.png')
src=open(O+'/js/maps.js').read();ids=re.findall(r'"id":\s*"(\w+)"',src);T=0;all_=['couloir','crack','road','summit','arch']+ids
for i in all_:
    if not only or i in only:T+=pack(i)
C=10;R=-(-len(ids)//C);sh=Image.new('RGB',(C*400,R*225))
for k,i in enumerate(ids):
    p=f'{O}/img/p_{i}.jpg';p=p if os.path.exists(p) else f'/home/claude/work/game/img/p_{i}.jpg'
    if os.path.exists(p):a=Image.open(p).convert('RGB')
    else:a=Image.open(f'/home/claude/ref/t_{i}.jpg').crop((0,224,1024,800))
    sh.paste(a.resize((400,225),Image.LANCZOS),((k%C)*400,k//C*225))
sh.save(O+'/img/maps.jpg',quality=84,optimize=True,progressive=True);print(len(all_),'maps',T/1e6,'MB, sheet',sh.size,os.path.getsize(O+'/img/maps.jpg')/1e6)
