#!/usr/bin/env python3
"""案内人ルルの絵を作る。numpy / opencv-python / pillow が必要。

  python3 tools/art/make_lulu.py

もとは「鐘鳴りのダンジョン」（同じ作者）のルル。tools/art/lulu_src/ の 0=ふつう 1=よろこび 2=おどろき を土台に、髪・服の色を変え、耳のアンテナや胸の歯車などを描き足す。
見た目は LOOKS の3つ（1=ナットのおだんご 2=ゴーグル 3=三つ編み）。assets/guide/ に置き、assets/art.json に lulu_<見た目><n|j|s> で書く。
"""
import json
from pathlib import Path
from make_collab import big, PAD, U
import numpy as np, cv2
from PIL import Image, ImageDraw
ROOT = Path(__file__).resolve().parents[2]; SRC = Path(__file__).parent / 'lulu_src'
S=192; Y,X=np.mgrid[:S,:S]; OL=(14,4,40,255)
def poly(p): im=Image.new('L',(S,S)); ImageDraw.Draw(im).polygon(p,fill=1); return np.array(im)>0
BL=poly([(28,84),(50,83),(57,86),(63,93),(68,97),(62,106),(56,116),(54,139),(28,139)]); BR=poly([(163,84),(139,84),(134,88),(130,92),(126,99),(132,108),(138,118),(138,139),(163,139)])
def ramp(L,cols):
    L=np.clip(L,0,1)[...,None]*(len(cols)-1); i=np.floor(L).astype(int).clip(0,len(cols)-2)[...,0]; c=np.array(cols,float); return c[i]+(c[i+1]-c[i])*(L-i[...,None])
def base(k,braid=False):
    a=np.array(Image.open(SRC / f'{k}.png').convert('RGBA')); a[a[...,3]<128]=0
    m=(X>=119)&(Y<37); a[m]=a[Y[m],188-X[m]]          # 鐘の髪飾りを消し、左を映す
    if not braid:
        d=(BL|BR)&(a[...,3]>0); a[d]=0; e=cv2.dilate(d.astype(np.uint8),np.ones((3,3)))>0; a[e&~d&(a[...,3]>0)&(Y<108)]=OL
    return a
def masks(a):
    r,g,b=[a[...,i].astype(float)/255 for i in range(3)]; mx,mn=np.max([r,g,b],0),np.min([r,g,b],0); L=(mx+mn)/2; bl=(b>r+.12)&(g>r-.02)&(a[...,3]>0)&(mx-mn>.22)&(L>.2)
    eye=(X>72)&(X<127)&(Y>61)&(Y<79); cape=(Y>=95)&(X>62)&(X<129)&~((X<74)&(Y<101))&~((X>121)&(Y<101)); sl=(Y>120)&(X>54)&(X<138); return bl&~eye&~cape&~(sl&(Y>=136)), bl&(cape|(sl&(Y>=136))), L
def disc(d,x,y,r,cols,w=0):
    for i,c in enumerate(cols): q=r-i*2.2; d.ellipse((x-q,y-q,x+q,y+q),fill=c)
def ear(d,x,side,glow,shell=((236,240,250),(178,188,212))):
    d.line((x,64,x+side*7,36),fill=OL,width=5); d.line((x,64,x+side*7,36),fill=(210,218,234),width=2); d.ellipse((x+side*7-5,29,x+side*7+5,39),fill=OL); d.ellipse((x+side*7-3,31,x+side*7+3,37),fill=glow); d.point((x+side*7-1,33),fill=(255,255,255))
    disc(d,x,71,13,(OL,)); d.ellipse((x-11,60,x+11,82),fill=shell[1]); d.ellipse((x-11,60,x+9,79),fill=shell[0]); d.ellipse((x-6,65,x+6,77),fill=OL); d.ellipse((x-4,67,x+4,75),fill=glow); d.point([(x-2,69),(x-1,68)],fill=(255,255,255))
def core(d,x,y,glow,metal=((250,200,80),(176,110,40))):
    for t in range(8):
        q=t*np.pi/4; cx,cy=x+np.cos(q)*9,y+np.sin(q)*9; d.ellipse((cx-3.5,cy-3.5,cx+3.5,cy+3.5),fill=OL)
    d.ellipse((x-10,y-10,x+10,y+10),fill=OL)
    for t in range(8):
        q=t*np.pi/4; cx,cy=x+np.cos(q)*8,y+np.sin(q)*8; d.ellipse((cx-2,cy-2,cx+2,cy+2),fill=metal[0])
    d.ellipse((x-8,y-8,x+8,y+8),fill=metal[1]); d.ellipse((x-8,y-8,x+6,y+6),fill=metal[0]); d.ellipse((x-5,y-5,x+5,y+5),fill=OL); d.ellipse((x-3.5,y-3.5,x+3.5,y+3.5),fill=glow); d.point((x-2,y-2),fill=(255,255,255))
def patch(d,box,col,th):
    x0,y0,x1,y1=box; d.rectangle(box,fill=col)
    for x in range(x0-1,x1+2,4): d.line((x,y0-1,x+1,y0+1),fill=th); d.line((x,y1-1,x+1,y1+1),fill=th)
    for y in range(y0+1,y1,4): d.line((x0-1,y,x0+1,y+1),fill=th); d.line((x1-1,y,x1+1,y+1),fill=th)
def build(k,v):
    a=base(k,v.get('braid')); H,C,L=masks(a); rgb=a[...,:3].astype(float)
    t=np.clip((L-.22)/.5,0,1); rgb[H]=ramp(t,v['hair'])[H]; rgb[C]=ramp(t,v['cloth'])[C]; a[...,:3]=rgb.clip(0,255)
    hl=(a[...,3]>0)&(Y>28)&(Y<43)&(a[...,:3].min(2)>165)&~H&~((X>112)&(X<121)&(Y>36)); a[hl,:3]=v['hair'][3]
    im=Image.fromarray(a)
    if v.get('nut'):   # 六角ナットのおだんご
        q=Image.new('RGBA',(S,S)); d=ImageDraw.Draw(q)
        for sx in (-1,1):
            x,y=94+sx*43,23; h=lambda r,dx=0,dy=0:[(x+dx+r*np.cos(t*np.pi/3+.26*sx),y+dy+r*np.sin(t*np.pi/3+.26*sx)) for t in range(6)]
            d.polygon(h(22),fill=OL); d.polygon(h(19.5),fill=(150,162,190)); d.polygon(h(17.5,-1.2,-1.5),fill=(226,232,244)); d.ellipse((x-11,y-11,x+11,y+11),fill=OL); d.ellipse((x-9,y-9,x+9,y+9),fill=v['hair'][1]); d.ellipse((x-9,y-9,x+6,y+6),fill=v['hair'][2]); d.arc((x-6,y-6,x+5,y+5),180,300,fill=v['hair'][3])
        q.alpha_composite(im); im=q
    d=ImageDraw.Draw(im)
    ear(d,49,-1,v['glow']); ear(d,139,1,v['glow'])
    d.rectangle((90,101,108,117),fill=tuple(int(c) for c in v['cloth'][2])+(255,)); d.rectangle((95,112,103,118),fill=tuple(int(c) for c in v['cloth'][1])+(255,)); core(d,99,108,v['glow'])
    # 手首と足は、機械の関節
    for x0,x1 in ((57,69),(125,137)): d.line((x0,146 if x0<90 else 148,x1,148 if x0<90 else 146),fill=OL,width=1)
    for x0 in (83,101): d.rectangle((x0,174,x0+9,176),fill=(150,160,186)); d.rectangle((x0,177,x0+9,178),fill=(220,226,240)); d.rectangle((x0,179,x0+9,179),fill=OL); d.rectangle((x0,181,x0+9,184),fill=tuple(int(c) for c in v['cloth'][1])); d.rectangle((x0+1,181,x0+7,182),fill=tuple(int(c) for c in v['cloth'][3]))
    patch(d,(106,146,117,157),v['patch'][0],v['patch'][1]); 
    if v.get('patch2'): patch(d,(80,150,88,158),v['patch2'][0],v['patch2'][1])
    if v.get('goggle'):
        d.line((56,33,132,33),fill=OL,width=9); d.line((57,33,131,33),fill=(120,72,44),width=5)
        for x in (80,108): d.ellipse((x-13,20,x+13,44),fill=OL); d.ellipse((x-11,22,x+11,42),fill=(250,200,80)); d.ellipse((x-8,25,x+8,39),fill=OL); d.ellipse((x-7,26,x+7,38),fill=(90,200,220)); d.line((x-4,31,x,27),fill=(230,255,255),width=2)
        d.rectangle((91,30,97,34),fill=(176,110,40))
    if v.get('gear'): core(d,124,30,v['glow'])
    return im
LOOKS={1:dict(hair=[(150,92,40),(214,158,78),(250,216,140),(255,244,206)],cloth=[(16,84,92),(34,136,138),(84,190,184),(170,232,220)],glow=(255,140,90),nut=1,patch=((240,146,62),(120,48,24)),patch2=((226,87,76),(110,30,30))),
 2:dict(hair=[(120,48,24),(190,88,36),(240,146,62),(255,206,130)],cloth=[(24,40,84),(44,72,136),(78,116,190),(150,186,236)],glow=(120,240,255),goggle=1,patch=((226,87,76),(110,30,30)),patch2=((255,207,74),(150,100,20))),
 3:dict(hair=[(92,64,140),(142,108,196),(196,168,238),(236,222,255)],cloth=[(160,56,92),(222,98,130),(250,150,170),(255,210,214)],glow=(255,226,110),braid=1,gear=1,patch=((143,208,238),(40,90,140)),patch2=((255,207,74),(150,100,20)))}

def main():
    aj = ROOT / 'assets/art.json'; T = {k: v for k, v in json.loads(aj.read_text(encoding='utf-8')).items() if not k.startswith('lulu_')}; (ROOT / 'assets/guide').mkdir(exist_ok=True)
    for n, v in LOOKS.items():
        for k, e in enumerate('njs'):
            box = [(q + PAD) * U for q in (24, -2, 164, 190)]; im = big(np.array(build(k, v)), .9).crop(box); im = im.resize((round(400 * im.width / im.height), 400), 1); f = f'assets/guide/lulu_{n}{e}.webp'; im.save(ROOT / f, quality=88, method=6); T[f'lulu_{n}{e}'] = [f]
    aj.write_text(json.dumps(T, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
