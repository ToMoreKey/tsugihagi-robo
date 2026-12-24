"""画像生成AI（Gemini）で作った素材シートから、ロボの5つの部位を作る。
使い方：python3 tools/art/ai_robots.py
tools/art/ai_src/robo_番号.jpg の緑を抜いて部位に分け、assets/parts/ と assets/art.json に書く。
つなぎ目の位置は src/js/34_collab.js の「AI素材のロボ」の行に写す。そのあと python3 tools/build.py。
R3 の L＝部位の絵、A＝その絵の中のつなぎ目、S＝胴体の側の受ける所、U＝部位ごとの大きさ、tilt＝みぎうでの傾き。
back は、スカートの奥など、脚のうしろに見える布。
"""
import json, math, re
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SRC = Path(__file__).resolve().parent / 'ai_src'

def key(path):
    a=np.array(Image.open(path).convert('RGB')).astype(np.float32);bg=np.median(np.concatenate([a[:12].reshape(-1,3),a[-12:].reshape(-1,3)]),0)
    k=a[...,1]-np.maximum(a[...,0],a[...,2]);kb=bg[1]-max(bg[0],bg[2]);al=1-np.clip((k-12)/(kb*.72-12),0,1);al[np.linalg.norm(a-bg,axis=2)<26]=0
    m=np.maximum(al,.02)[...,None];f=np.clip((a-bg*(1-m))/m,0,255);f[...,1]=np.where(al<.999,np.minimum(f[...,1],np.maximum(f[...,0],f[...,2])*1.03),f[...,1])
    return np.dstack([f,al*255]).astype(np.uint8)
def comps(c,mn=1500):   # 離れた部位ごとに分ける
    s=cv2.dilate((c[...,3]>30).astype(np.uint8),np.ones((5,5),np.uint8));n,l,st,_=cv2.connectedComponentsWithStats(s);r=[]
    for i in range(1,n):
        if st[i,4]>mn: o=c.copy();o[l!=i]=0;r.append((st[i,:4].tolist(),o))
    return r
def Mk(sz,*ps):
    W,H=sz;m=Image.new('L',(W*4,H*4));d=ImageDraw.Draw(m)
    for p in ps: d.polygon([(x*4,y*4) for x,y in p],fill=255)
    return np.array(m.resize((W,H),1)).astype(np.float32)/255
SZ = (1152, 864)
mask = lambda *p: Mk(SZ, *p)
def cutm(o,m): o=o.copy();o[...,3]=(o[...,3]*m).astype(np.uint8);return o
def clean(o,n=150):
    a,l,s,_=cv2.connectedComponentsWithStats((o[...,3]>25).astype(np.uint8));o=o.copy()
    for i in range(1,a):
        if s[i,4]<n: o[l==i]=0
    return o
def split(img,xs): C=comps(img);return {k:next(o for b,o in C if abs(b[0]-x)<4) for k,x in xs.items()}
def skirt(b,crotch,gap,stub,ymax):   # 股の下の軸を消し、奥の布を脚のうしろの層へ
    g=np.clip(mask(gap)-mask(crotch),0,1);st=mask(*stub);body=cutm(b,1-g);bk=cutm(b,g);fill=(g>.5)&(st>.4)&(np.mgrid[:864,:1152][0]<ymax);f=cv2.inpaint(bk[...,:3],(fill*255).astype(np.uint8),7,cv2.INPAINT_TELEA);bk[...,:3]=np.where(fill[...,None],f,bk[...,:3]);bk[...,3]=np.where(fill,255,(bk[...,3]*(1-st)).astype(np.uint8));return clean(body),bk
def neckcut(h,poly,dark=False):
    r,g,b=[h[...,i].astype(int) for i in(0,1,2)];hair=((b>g+22)&(r>g+10)) if not dark else np.zeros_like(r,bool);return clean(cutm(h,1-mask(poly)*(~cv2.dilate(hair.astype(np.uint8),np.ones((3,3))).astype(bool))))
R3={}
# 21 アマガサ
c = key(SRC / 'robo_21.jpg')
by = {k:next(o for b,o in comps(c) if b[0]==x) for k,x in dict(head=18,armL=813,body=456,legs=770,armR=104).items()}
P=lambda ps:[(520+x/3.75,90+y/3.75) for x,y in ps]
# 胴体：股の下の軸を消し、後ろのスカートを別の層に分ける
crotch=mask(P([(330,860),(620,860),(603,905),(596,985),(560,1060),(528,1125),(478,1160),(428,1156),(398,1095),(384,1010),(347,930)]))
gap=mask(P([(352,945),(330,1000),(322,1020),(292,1190),(246,1440),(238,1500)])+[(584,520),(720,520)]+[(733,486),(722,452),(700,390),(692,366)]+P([(612,935),(600,905)]))
stub=mask(P([(352,945),(322,1020),(246,1440),(255,1455),(330,1455),(392,1360),(402,1165),(440,1175),(412,1290),(420,1345),(460,1380),(465,1450),(560,1450),(570,1375),(632,1340),(668,1160),(660,1070),(600,950),(520,1120),(400,1130)]))
gap=np.clip(gap-crotch,0,1);body=cutm(by['body'],1-gap);back=cutm(by['body'],gap*(1-np.clip(stub,0,1)))
fill=(gap>.5)&(stub>.4)&(np.mgrid[:864,:1152][0]<503);f=cv2.inpaint(back[...,:3],((back[...,3]<250)*255).astype(np.uint8)*0+(fill*255).astype(np.uint8),7,cv2.INPAINT_TELEA);back[...,:3]=np.where(fill[...,None],f,back[...,:3]);back[...,3]=np.where(fill,255,back[...,3])
neck=mask([(234,247),(258,243),(270,249),(284,251),(294,256),(302,300),(230,305)]);hr=(by['head'][...,2].astype(int)>by['head'][...,1]+22)&(by['head'][...,0].astype(int)>by['head'][...,1]+10);head=cutm(by['head'],1-neck*(~cv2.dilate(hr.astype(np.uint8),np.ones((3,3))).astype(bool)))
n_,l_,s_,_=cv2.connectedComponentsWithStats((head[...,3]>25).astype(np.uint8))
for i in range(1,n_):
    if s_[i,4]<120: head[l_==i]=0
L=dict(back=back,armL=by['armL'],legs=by['legs'],body=body,head=head,armR=by['armR'])
A=dict(back=(645,372),body=(645,372),legs=(902,390),armR=(180,530),armL=(834,124),head=(278,250))   # その絵の中の、つなぎ目
S=dict(back=(645,372),body=(645,372),legs=(645,372),armR=(558,179),armL=(668,181),head=(608,128))    # 胴体の絵の中の、受ける所
R3[21]=dict(L=L,A=A,S=S,U={},tilt=13,foot=838,walk=903)
# 22 ツバメ
c=split(key(SRC / 'robo_22.jpg'),dict(head=179,armL=814,body=459,legs=766,armR=39));Q=lambda ps:[(460+x/3,90+y/3) for x,y in ps]
bd,bk=skirt(c['body'],Q([(430,735),(570,765),(675,725),(655,785),(612,900),(560,930),(505,922),(488,835),(448,780)]),Q([(450,745),(425,790),(395,930),(346,1110),(303,1290),(540,1290),(700,1140),(788,1112),(722,930),(668,770),(652,735)]),[Q([(420,770),(505,850),(510,930),(492,955),(484,1085),(442,1105),(440,1165),(340,1165),(348,1090),(395,930)]),Q([(500,930),(560,925),(612,895),(665,770),(712,870),(694,1060),(662,1092),(630,1105),(630,1156),(548,1156),(548,1095),(506,1056)])],500)
R3[22]=dict(L=dict(back=bk,armL=c['armL'],legs=c['legs'],body=bd,head=neckcut(c['head'],[(232,250),(254,243),(272,250),(292,250),(300,300),(232,306)],True),armR=c['armR']),
 A=dict(back=(648,372),body=(648,372),legs=(902,390),armR=(187,418),armL=(834,124),head=(279,248)),S=dict(back=(648,372),body=(648,372),legs=(648,372),armR=(560,178),armL=(668,180),head=(609,126)),U={},tilt=8,foot=838,walk=903)
# 1 ガリガドリル
c=split(key(SRC / 'robo_01.jpg'),dict(armL=777,head=70,body=426,armR=64,legs=676))
hd=clean(cutm(c['head'],1-mask([(60,315),(100,274),(150,264),(143,288),(150,318),(172,376),(178,400),(110,395)],[(276,334),(316,350),(304,395),(262,395),(266,352)],[(150,366),(300,366),(300,410),(150,410)])),400)
R3[1]=dict(L=dict(armL=c['armL'],legs=c['legs'],body=c['body'],head=hd,armR=cutm(c['armR'],1-mask([(203,490),(240,490),(240,545),(203,545)]))),
 A=dict(body=(628,500),legs=(883,486),armR=(182,514),armL=(832,130),head=(229,342)),S=dict(body=(628,500),legs=(628,500),armR=(482,230),armL=(760,214),head=(616,152)),U=dict(head=.15,armR=.168,armL=.178,legs=.182,body=.185),tilt=10,foot=832,walk=0)
def big(q,k,rot=0):
    p=Image.new('RGBA',(1700,1700));a=q['A'][k];p.paste(Image.fromarray(q['L'][k]),(round(850-a[0]),round(850-a[1])));return p.rotate(rot,Image.BICUBIC,center=(850,850)) if rot else p
def walk(q,t):
    if t==8: return big(q,'legs')
    o=Image.new('RGBA',(1700,1700));g0=q['L']['legs'];X=np.arange(1152)[None,:];s=math.sin(t/4*math.pi);c=math.cos(t/4*math.pi)
    for m,cond,hx in((-1,X>=q['walk'],932),(1,X<q['walk'],871)):
        p=Image.new('RGBA',o.size);p.paste(Image.fromarray(cutm(g0,cond.astype(np.float32))),(850-q['A']['legs'][0],850-q['A']['legs'][1]-round(max(0,c*m)*14)));o=Image.alpha_composite(o,p.rotate(s*m*11,Image.BICUBIC,center=(850+hx-q['A']['legs'][0],850)))
    return o
def put(R,ns=(1,21,22),K=.8):
    R=Path(R);J=R/'assets/art.json';art=json.loads(J.read_text(encoding='utf-8'));cj={}
    for n in ns:
        q=R3[n];U=lambda k:q['U'].get(k,.185);tot=0
        for k in q['L']:
            ims=[walk(q,t) for t in range(9)] if k=='legs' and q['walk'] else [big(q,k,12.6+q['tilt'] if k=='armR' else 12.6 if k=='armL' else 0)];bb=[i.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox() for i in ims];x0,y0,x1,y1=min(b[0] for b in bb)-2,min(b[1] for b in bb)-2,max(b[2] for b in bb)+2,max(b[3] for b in bb)+2;w,h=round((x1-x0)*K),round((y1-y0)*K);o=Image.new('RGBA',(w*len(ims),h))
            for i,m in enumerate(ims): o.paste(m.crop((x0,y0,x1,y1)).resize((w,h),Image.LANCZOS),(w*i,0))
            f=f'assets/parts/{k}_0{n}.webp';o.save(R/f,quality=88,method=6);tot+=(R/f).stat().st_size;art[f'{k}_0{n}']=[f]+[round(v*U(k),2) for v in(x0-850,y0-850,x1-x0,y1-y0)]+([8,.898,'w',1] if len(ims)>1 else [])
        r=lambda k:[round((q['S'][k][i]-q['S']['body'][i])*U('body'),1) for i in(0,1)];cj[n]=dict(h=round((q['foot']-q['A']['legs'][1])*U('legs'),1),**{k:r(k) for k in('head','armR','armL')});print(n,cj[n],tot//1024,'KB')
    J.write_text(json.dumps(art,ensure_ascii=False,indent=1)+'\n',encoding='utf-8');return cj

if __name__ == '__main__':
    cj = put(ROOT); p = ROOT / 'src/js/34_collab.js'; s = p.read_text(encoding='utf-8')
    s, n = re.subn(r'(// AI素材のロボ[^\n]*\nObject\.assign\(CJ, )[^\n]*', lambda m: m[1] + json.dumps(cj) + ');', s); assert n == 1
    p.write_text(s, encoding='utf-8', newline='\n')
