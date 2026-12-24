"""ロボの絵を描く道具。形を SVG で描き、ルルと同じ粗さのドット絵にする（rsvg-convert と pillow が必要）"""
import math,subprocess,colorsys,re,io
from PIL import Image,ImageFilter
INK=K='#170a30'
class C:
    def __init__(s,w=900,h=1000): s.w=w;s.h=h;s.o=[];s.d=[];s.n=0
    def id(s): s.n+=1;return f'i{s.n}'
    def raw(s,x): s.o.append(x)
    def g(s,t): s.o.append(f'<g transform="{t}">')
    def e(s): s.o.append('</g>')
    def lin(s,x1,y1,x2,y2,st):
        i=s.id();s.d.append(f'<linearGradient id="{i}" gradientUnits="userSpaceOnUse" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">'+''.join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o,c,a in [(q+(1,))[:3] for q in st])+'</linearGradient>');return f'url(#{i})'
    def rad(s,x,y,r,st):
        i=s.id();s.d.append(f'<radialGradient id="{i}" gradientUnits="userSpaceOnUse" cx="{x}" cy="{y}" r="{r}">'+''.join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o,c,a in [(q+(1,))[:3] for q in st])+'</radialGradient>');return f'url(#{i})'
    # 影と光つきの面。pal=(明,地,影) sh=影のずれ hi=光のふち
    def f(s,d,pal,sh=(14,16),hi=(5,6),lw=7,inner='',grad=None,ink=INK):
        L,B,S=pal;c=s.id();m=s.id();s.d.append(f'<clipPath id="{c}"><path d="{d}"/></clipPath><mask id="{m}" maskUnits="userSpaceOnUse" x="-500" y="-500" width="2400" height="2400"><path d="{d}" fill="#fff"/><path d="{d}" fill="#000" transform="translate({hi[0]} {hi[1]})"/></mask>')
        s.o.append(f'<path d="{d}" fill="{S}"/><g clip-path="url(#{c})"><path d="{d}" fill="{B}" transform="translate({-sh[0]} {-sh[1]})"/>{f"""<path d="{d}" fill="{grad}"/>""" if grad else ""}{inner}</g><path d="{d}" fill="{L}" mask="url(#{m})"/><path d="{d}" fill="none" stroke="{ink}" stroke-width="{lw}" stroke-linejoin="round"/>')
    def l(s,d,w=4,col=INK,op=1,cap='round'): s.o.append(f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{w}" stroke-linecap="{cap}" stroke-linejoin="round" opacity="{op}"/>')
    def p(s,d,col,op=1): s.o.append(f'<path d="{d}" fill="{col}" opacity="{op}"/>')
    def c(s,x,y,r,pal,**k): s.f(circ(x,y,r),pal,**k)
    def dot(s,x,y,r,col,op=1): s.o.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{col}" opacity="{op}"/>')
    def bolt(s,x,y,r=6): s.o.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#3a2f38"/><circle cx="{x-r*.2}" cy="{y-r*.25}" r="{r*.62}" fill="#c9c3c0"/>')
    def glow(s,x,y,r,col,a=.8): s.o.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{s.rad(x,y,r,[(0,col,a),(.4,col,a*.45),(1,col,0)])}"/>')
def circ(x,y,r,ry=None): ry=ry or r;return f'M{x-r:.1f} {y:.1f}A{r:.1f} {ry:.1f} 0 1 1 {x+r:.1f} {y:.1f}A{r:.1f} {ry:.1f} 0 1 1 {x-r:.1f} {y:.1f}Z'
# 角を丸めた多角形。点は (x,y) か (x,y,角の丸み)
def poly(ps,r=14):
    n=len(ps);o=[]
    for i in range(n):
        a,b,c=ps[i-1],ps[i],ps[(i+1)%n];q=b[2] if len(b)>2 else r
        la=math.dist(a[:2],b[:2]);lc=math.dist(c[:2],b[:2]);q=min(q,la*.48,lc*.48)
        p1=[b[k]+(a[k]-b[k])*q/la for k in(0,1)];p2=[b[k]+(c[k]-b[k])*q/lc for k in(0,1)]
        o.append(f'{"M" if i==0 else "L"}{p1[0]:.1f} {p1[1]:.1f}Q{b[0]:.1f} {b[1]:.1f} {p2[0]:.1f} {p2[1]:.1f}')
    return ''.join(o)+'Z'
def line(ps): return 'M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in ps)
OR=('#ffc46b','#f58a1f','#bf4f14');OD=('#e98a3a','#c65f17','#87370f');GR=('#aeb4bf','#6d7482','#3f4452');DK=('#6b6776','#3b3846','#211f2b');YE=('#fff0a0','#ffcc2e','#cf8a12');ST=('#ffffff','#c3ccd8','#7c8799');BK=('#4c4654','#25212c','#141119')
def stripes(x,y,w,h,s=30,a='#ffcc2e',b='#25212c'):
    o=f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{a}"/>'
    k=x-h
    while k<x+w: o+=f'<path d="M{k} {y+h}L{k+h} {y}L{k+h+s} {y}L{k+s} {y+h}Z" fill="{b}"/>';k+=s*2
    return o
# ドリル。原点が根もと、+x が先。L=長さ R=半径
def drill(s,L,R,n=6,lw=7,pw=.85,ph=0):
    r=lambda u:R*(1-u)**pw
    def step(u): # 段のついた輪かく
        k=u*n;f=k-math.floor(k);b=r(math.floor(k)/n);t=r(min(1,(math.floor(k)+1)/n));return b+(t-b)*f+ (R*.075)*(1-u)*math.sin(f*math.pi)
    N=90;top=[(L*i/N,-step(i/N)) for i in range(N)]+[(L,0)];bot=[(L*i/N,step(i/N)) for i in range(N)]
    d=line(top+bot[::-1])+'Z';c=s.id();s.d.append(f'<clipPath id="{c}"><path d="{d}"/></clipPath>')
    g=s.lin(0,-R,0,R,[(0,'#8d98ab'),(.16,'#eef3fa'),(.34,'#ffffff'),(.52,'#aab5c6'),(.78,'#5f6a80'),(1,'#454c60')])
    s.raw(f'<path d="{d}" fill="{g}"/><g clip-path="url(#{c})">')
    for i in range(-2,n+1):
        i+=ph
        def cv(u,off):
            pts=[]
            for j in range(21):
                a=j/20;y=-1+2*a;uu=u+off+a*.62/n*1.5+.05*(1-y*y);uu=max(-.3,min(uu,1));pts.append((L*uu,y*max(r(max(0,min(1,uu))),0)*1.25))
            return pts
        a=cv(i/n,0);b=cv(i/n,.36/n);s.raw(f'<path d="{line(a+b[::-1])}Z" fill="#2b2f40" opacity=".78"/>');s.raw(f'<path d="{line(b)}" fill="none" stroke="#fff" stroke-width="{lw*.6}" opacity=".85"/>')
    s.raw(f'</g><path d="{d}" fill="none" stroke="{INK}" stroke-width="{lw}" stroke-linejoin="round"/>')
# キャタピラ
def tread(s,ps,wheels,t=22,lw=7,seg=30,ph=0):
    d=poly(ps,60)
    s.raw(f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{t+lw*2}" stroke-dasharray="{seg} 7" stroke-dashoffset="{-ph*(seg+7):.1f}"/><path d="{d}" fill="none" stroke="#5b5766" stroke-width="{t}" stroke-dasharray="{seg-7} 14" stroke-dashoffset="{-3.5-ph*(seg+7):.1f}"/>')
    s.f(d,DK,sh=(6,10),hi=(4,5),lw=lw)
    for x,y,r in wheels:
        s.c(x,y,r,OR,sh=(6,7),hi=(4,4),lw=lw*.8);s.c(x,y,r*.5,GR,sh=(3,4),hi=(2,2),lw=lw*.6);s.dot(x+r*.3*math.cos(ph*1.571),y+r*.3*math.sin(ph*1.571),r*.12,INK);s.dot(x-r*.3*math.cos(ph*1.571),y-r*.3*math.sin(ph*1.571),r*.12,INK)
def soft(h,k=.08,sat=1.0):
    if len(h)==4: h='#'+''.join(c*2 for c in h[1:])
    r,g,b=[int(h[i:i+2],16)/255 for i in(1,3,5)];hh,l,sa=colorsys.rgb_to_hls(r,g,b);l=l+(1-l)*k*(1.25 if l<.5 else .8);r,g,b=colorsys.hls_to_rgb(hh,l,sa*sat);return '#%02x%02x%02x'%tuple(round(min(1,max(0,v))*255) for v in(r,g,b))
_f=C.f
def f(s,d,pal,sh=(14,16),hi=(5,6),lw=7,inner='',grad=None,ink=None):   # 明るいふちをひかえめに、影をやわらかく
    _f(s,d,tuple(soft(c) for c in pal),sh=sh,hi=(hi[0]*.75,hi[1]*.75),lw=lw,inner=re.sub(r'#[0-9a-fA-F]{6}',lambda m:soft(m[0]),inner),grad=grad,ink=K)
C.f=f

# 1つの部位を、コマごとに描いて横に並べる。u=1px がゲーム内でいくつか、at=つなぎ目の位置、tilt=先に回しておく角度
DOT,BIG=.6,2   # 1ドットのゲーム内の大きさ、書き出すときの拡大
def shot(fn,at,u,tilt,fr):
    s=C();fn(s,fr);R=170;w=round(2*R/DOT)*4;v=R/u
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-v} {-v} {2*v} {2*v}" width="{w}" height="{w}"><defs>{"".join(s.d)}</defs><g transform="rotate({tilt}) translate({-at[0]} {-at[1]})">{"".join(s.o)}</g></svg>'
    im=Image.open(io.BytesIO(subprocess.run(['rsvg-convert'],input=svg.encode(),capture_output=True,check=True).stdout)).convert('RGBA').resize((w//4,w//4),Image.BOX)
    r,g,b,a=im.split();a=a.point(lambda v:255 if v>120 else (v if 20<v<90 else 0));o=a.point(lambda v:255 if v==255 else 0);e=o.filter(ImageFilter.MaxFilter(3));base=Image.new('RGBA',im.size,(0,0,0,0));base.paste(Image.new('RGBA',im.size,(23,10,48,255)),(0,0),e)
    back=Image.merge('RGBA',(r,g,b,a.point(lambda v:v if v<255 else 0)));return Image.alpha_composite(Image.alpha_composite(back,base),Image.merge('RGBA',(r,g,b,o))).filter(ImageFilter.UnsharpMask(1,55,2))

# ---- 人の顔の道具。まとまりごとに外側だけ濃い線を引き、中は同じ色の濃淡で描く
def P_(d): return d if isinstance(d,str) else poly(d[0],d[1])
def grp(s,items,w=15):
    for it in items: s.raw(f'<path d="{P_(it[0])}" fill="{K}" stroke="{K}" stroke-width="{w}" stroke-linejoin="round"/>')
    for it in items:
        d=P_(it[0]);s.p(d,it[1])
        if len(it)>2:
            i=s.id();s.d.append(f'<clipPath id="{i}"><path d="{d}"/></clipPath>');s.raw(f'<g clip-path="url(#{i})">');it[2]();s.raw('</g>')
def lock(s,ps,col,w=7,op=1):   # 先の細い髪の束
    (x0,y0),(x1,y1),(x2,y2)=ps;dx,dy=x2-x0,y2-y0;n=math.hypot(dx,dy);nx,ny=-dy/n*w,dx/n*w
    s.p(f'M{x0} {y0}Q{x1+nx} {y1+ny} {x2} {y2}Q{x1-nx} {y1-ny} {x0} {y0}Z',col,op)
SKIN=('#ffe0cc','#f3b79f','#ff8c94')
def face(s,skin=SKIN,fringe=None):   # あごの先が (500,537)
    F='M356 300C346 380 352 440 382 480C412 520 458 537 500 537C542 537 588 520 618 480C648 440 654 380 644 300Z';s.p(F,K);s.g('translate(500 420) scale(.965 .968) translate(-500 -420)');s.p(F,skin[0]);s.p('M382 480C412 520 458 537 500 537C542 537 588 520 618 480Q628 464 632 448Q564 518 500 518Q436 518 368 448Q372 464 382 480Z',skin[1],.6);s.e()
    s.p('M362 300L638 300L638 366Q600 346 560 368Q520 344 500 372Q470 344 440 370Q400 346 362 370Z',skin[1],.8)
def girl_eye(s,cx,cy,m,iris,lash=True,k=1):   # iris=(ふち,地,明,光,ひとみ)
    a,b,c,d,p=iris;s.g(f'translate({cx} {cy}) scale({m*k} {k})');e=poly([(-40,-30),(34,-36),(38,16),(24,42),(-14,44),(-36,24)],16);s.p(e,'#fbfeff');i=s.id();s.d.append(f'<clipPath id="{i}"><path d="{e}"/></clipPath>');s.raw(f'<g clip-path="url(#{i})"><ellipse cx="6" cy="4" rx="31" ry="42" fill="{a}"/><ellipse cx="6" cy="10" rx="26" ry="34" fill="{b}"/><ellipse cx="6" cy="24" rx="20" ry="20" fill="{c}"/><ellipse cx="6" cy="33" rx="13" ry="10" fill="{d}"/><ellipse cx="6" cy="0" rx="14" ry="20" fill="{p}"/>');s.p('M-50 -50L60 -50L60 -18Q6 -34 -50 -14Z',p,.5);s.raw('</g>')
    s.p('M-50 -14C-48 -36 -28 -52 6 -53C30 -53 44 -42 46 -26C32 -36 14 -39 -4 -37C-22 -34 -34 -26 -39 -10L-54 0C-52 -6 -51 -10 -50 -14Z',K)
    if lash: s.l('M-44 -24L-60 -30M-38 -36L-50 -46',6,K)
    s.l('M-22 47Q4 54 28 45',3.6,'#d98876',.9);s.e();s.p(circ(cx-5,cy-18*k,12*k,14*k),'#fff');s.p(circ(cx+16*k,cy+22*k,6.5*k),'#fff')
def shut(s,cx,cy,m): s.p(f'M{cx-44*m} {cy+10}C{cx-24*m} {cy+34} {cx+22*m} {cy+34} {cx+42*m} {cy+8}C{cx+26*m} {cy+20} {cx-20*m} {cy+22} {cx-44*m} {cy+10}Z',K);s.l(f'M{cx-40*m} {cy+14}L{cx-56*m} {cy+20}',6,K)
def boy_eye(s,cx,cy,m,iris):   # 切れ長の目
    a,b,c,p=iris;s.g(f'translate({cx} {cy}) scale({m*1.5} 1.5) rotate(7)');s.p(poly([(-27,-9),(22,-7),(20,8),(9,15),(-12,15),(-25,6)],5),'#f8fbff');s.p(poly([(-11,-11),(16,-11),(15,7),(8,15),(-5,15),(-11,7)],6),a);s.p(poly([(-9,0),(15,0),(14,8),(8,14),(-4,14),(-9,8)],5),b);s.p(poly([(-4,6),(11,6),(7,13),(-1,13)],3),c);s.p(poly([(-2,-10),(10,-10),(10,3),(0,4)],3),p)
    s.p('M-37 -12C-26 -18 -8 -19 8 -16L29 -6L28 1C16 -6 2 -9 -10 -9L-28 -5L-40 -3Z',K);s.l('M-10 18Q2 20 11 17',2.4,'#b06a5a',.9);s.e();s.p(circ(cx-6,cy-8,6),'#fff')
