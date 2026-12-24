"""描いたロボを並べて見る（確認用）。python3 sheet.py 出力.png 1 2 4"""
import sys,importlib
from kit import *
O={'armL':0,'legs':1,'body':2,'head':3,'armR':4}
def layers(n):
    m=importlib.import_module(f'r{n:02d}');return m,{k:shot(f,at,u,-12.6 if k[:3]=='arm' else 0,0) for k,(f,at,u,*_) in m.PARTS.items()}
def robo(L,ser):
    S=L[ser['body']][0].SOCK;G=L[ser['legs']][0].SOCK['foot'];W=560;o=Image.new('RGBA',(W,W),(0,0,0,0));bx,by=W/2,W-60-G/DOT
    for k in O:
        im=L[ser[k]][1][k];x,y=(bx,by) if k in('body','legs') else (bx+(S[k][0]-S['at'][0])*S['u']/DOT,by+(S[k][1]-S['at'][1])*S['u']/DOT)
        if k[:3]=='arm': im=im.rotate(-12.6,Image.BICUBIC)
        t=Image.new('RGBA',o.size,(0,0,0,0));t.paste(im,(round(x-im.width/2),round(y-im.height/2)));o=Image.alpha_composite(o,t)
    return o
if __name__=='__main__':
    ns=[int(a) for a in sys.argv[2:]];L={n:layers(n) for n in ns};K5=list(O);rows=[[dict.fromkeys(K5,n) for n in ns]]
    if len(ns)>1:
        for q in range(1,3): rows.append([{k:ns[(i+j*q)%len(ns)] for j,k in enumerate(('body','head','armR','legs','armL'))} for i in range(len(ns))])
    o=Image.new('RGBA',(560*len(ns),470*len(rows)),(222,232,232,255))
    for y,r in enumerate(rows):
        for x,s in enumerate(r): o.alpha_composite(robo(L,s).crop((0,60,560,530)),(560*x,470*y))
    o.convert('RGB').save(sys.argv[1])
