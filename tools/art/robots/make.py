#!/usr/bin/env python3
"""描き直したロボ（r01.py など）を、ゲーム用の素材にする。pillow と rsvg-convert が必要。

  python3 tools/art/robots/make.py [番号 …]

5つの部位を assets/parts/ に書き、位置を assets/art.json に書く。つなぎ目の位置（34_collab.js の CJ）は画面に出すので、変えたら写す。
確認用に並べて見るときは sheet.py を使う。
"""
import sys,json,importlib
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from kit import *
ROOT=Path(__file__).resolve().parents[3];TILT=-12.6   # 腕は .22 ラジアン下げて描かれるので、先に逆へ回しておく
def main():
    ns=[int(a) for a in sys.argv[1:]] or sorted(int(p.stem[1:]) for p in Path(__file__).parent.glob('r[0-9][0-9].py'));J=ROOT/'assets/art.json';art=json.loads(J.read_text(encoding='utf-8'))
    for n in ns:
        m=importlib.import_module(f'r{n:02d}');total=0
        for slot,(fn,at,u,k,extra) in m.PARTS.items():
            ims=[shot(fn,at,u,TILT if slot[:3]=='arm' else 0,t) for t in range(k+extra)];c=ims[0].width/2;bb=[i.getchannel('A').point(lambda v:255 if v>10 else 0).getbbox() for i in ims]
            x0,y0,x1,y1=min(b[0] for b in bb)-1,min(b[1] for b in bb)-1,max(b[2] for b in bb)+1,max(b[3] for b in bb)+1;w,h=(x1-x0)*BIG,(y1-y0)*BIG;o=Image.new('RGBA',(w*len(ims),h))
            for i,im in enumerate(ims): o.paste(im.crop((x0,y0,x1,y1)).resize((w,h),Image.NEAREST),(w*i,0))
            key=f'{slot}_0{n}';f=f'assets/parts/{key}.webp';o.save(ROOT/f,quality=88,method=6);total+=(ROOT/f).stat().st_size
            row=[f]+[round(v*DOT,2) for v in(x0-c,y0-c,x1-x0,y1-y0)]
            if len(ims)>1: p,mode=m.MODE.get(slot,(1,'t'));row+=[k,p,mode,extra]
            art[key]=row
        S=m.SOCK;r=lambda a:'['+', '.join(f'{round(v,1):g}' for v in((a[0]-S['at'][0])*S['u'],(a[1]-S['at'][1])*S['u']))+']'
        print(f"{n}: {{ h: {round(S['foot'],1)}, head: {r(S['head'])}, armR: {r(S['armR'])}, armL: {r(S['armL'])}, f: 1 }},  // {total//1024}KB")
    J.write_text(json.dumps(art,ensure_ascii=False,indent=1)+'\n',encoding='utf-8')
main()
