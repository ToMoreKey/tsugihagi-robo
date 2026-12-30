#!/usr/bin/env python3
"""必殺の全画面の絵に合わせる、ロボごとの専用音を作る。numpy と ffmpeg が要る（作るときだけ）。録音や外部の音源は使わず、すべて計算で作る。

使い方: python3 tools/se/make_special.py   → assets/cut/se_系列.ogg（ステレオ）
  絵は1.05秒。最初の一撃を0.45秒、最後の決めの音を遅くても1.1秒ごろに置き、絵が終わったら引いて、攻撃の音にゆずる。
  譜面の時こくは、もとの長い版（3〜3.7秒）のもの。add が K 倍に詰める
"""
import subprocess
import numpy as np
from make_se import ROOT, SR, T, band, loud
PI2=2*np.pi
K,HIT=.62,.71   # K=間の詰めかた。HIT=もとの譜面で、決めの音が鳴る時こく
LEN={'buriki':1.6,'amagasa':1.75,'tsubame':1.6,'todai':1.8,'hajimari':1.9,'suisho':1.75,'drill':1.7,'crane':1.8,'reaper':1.7,'dynamo':1.75,'booster':1.8,'shark':1.75,'penguin':1.75,'plow':1.85,'icicle':1.8,'kitsune':1.8,'trolley':1.75,'mushroom':1.7,'furnace':1.8,'stone':1.85,'mill':1.75,'circus':1.75,'clock':1.85,'sun':1.8,'rabbit':1.65,'vacuum':1.7,'flower':1.8,'lift':1.8,'musicbox':1.9,
     'piano':1.8,'matsuri':1.7,'cello':1.8,'bakery':1.7,'cook':1.7,'teapot':1.75,'capsule':1.75,'shop':1.7,'arcade':1.6,'whale':1.9,'parrot':1.75,'pirate':1.8,'iron':1.65,'fire':1.75,'otter':1.7,'carpenter':1.75,'tanuki':1.75,'sumo':1.75,'cafe':1.75,'witch':1.8,'princess':1.8,'saint':1.95,'ninja':1.65,'knight':1.8,'hunter':1.75}
def st(sec): return np.zeros((2,int(sec*SR)))
def add(S,x,at=0.,g=1.,pan=0.):
    L=x.shape[-1]/SR
    if L>.4 and at<HIT-.1 and abs(at+L-HIT)<.08:   # 決めの音へ向かって高まる音は、終わりをそろえて頭を切る
        c=int(max(0,L-(at+L)*K)*SR); x=x[...,c:].copy(); n=min(960,x.shape[-1]); x[...,:n]*=np.linspace(0,1,n); at=0.
    else: at*=K
    i=int(at*SR)
    if x.ndim==1: a=(pan+1)*np.pi/4; x=np.stack([x*np.cos(a),x*np.sin(a)])*1.2
    n=min(S.shape[1]-i,x.shape[1])
    if n<=0: return
    y=x[:,:n].copy(); e=min(n,480); y[:,-e:]*=np.linspace(1,0,e); S[:,i:i+n]+=y*g
def nz(r,sec,lo,hi,k=2): x=band(r.standard_normal(int(sec*SR)),lo,hi,k); return x/(np.abs(x).max()+1e-9)
def nz2(r,sec,lo,hi): return np.stack([nz(r,sec,lo,hi),nz(r,sec,lo,hi)])
def ad(sec,a,d): t=T(sec); return np.minimum(1,t/a)*np.exp(-np.maximum(0,t-a)/d)
def asr(sec,a,rel): t=T(sec); return np.clip(t/a,0,1)*np.clip((sec-t)/rel,0,1)
def geo(a,b,sec,p=1.): return a*(b/a)**((T(sec)/sec)**p)
def sin(f): return np.sin(PI2*np.cumsum(f)/SR)
def saw(f,ph=0.):
    d=f/SR; p=(np.cumsum(d)+ph)%1; y=2*p-1
    m=p<d; q=p[m]/d[m]; y[m]-=2*q-q*q-1; m=p>1-d; q=(p[m]-1)/d[m]; y[m]-=q*q+2*q+1
    return y
def con(f,sec): return np.full(int(sec*SR),float(f))
def sweepf(x,env,lo=60):
    """明るさを時間で動かす（env 0〜1）"""
    cuts=[300,800,1900,4300,9500,17000]; e=np.clip(env,0,1)*(len(cuts)-1); y=np.zeros(len(x))
    for i,c in enumerate(cuts): y+=band(x,lo,c,2)*np.clip(1-np.abs(e-i),0,1)
    return y
def sup(r,f,n=7,det=.007,vib=0.):
    """少しずつずらしたのこぎり波の束（ステレオ）"""
    t=np.arange(len(f))/SR; out=np.zeros((2,len(f)))
    for i in range(n):
        d=(i/(n-1)-.5)*2; x=saw(f*(1+d*det)*(1+vib*np.sin(PI2*(5.2+.3*i)*t+i)),r.random()); a=(d*.8+1)*np.pi/4; out+=np.stack([x*np.cos(a),x*np.sin(a)])/n**.5
    return out
def each(S,fn): return np.stack([fn(S[0]),fn(S[1])])
def brass(r,f,sec,bite=.75,atk=.03,vib=.003):
    t=T(sec); fr=con(f,sec)*(1-.03*np.exp(-t/.018)); e=np.clip(t/atk,0,1)*(.62+.38*np.exp(-t/.16))*bite
    return each(sup(r,fr,5,.004,vib),lambda x:np.tanh(sweepf(x,e)*1.5))*asr(sec,atk*.6,min(.12,sec*.3))
def strings(r,f,sec,trem=0.,bright=.72):
    t=T(sec); x=each(sup(r,con(f,sec),8,.008,.004),lambda x:band(x,180,2200+5000*bright,1)); return x*(1-trem*.5*(1+np.sin(PI2*13*t)))*asr(sec,.03,.1)
def choir(r,f,sec,atk=.07):
    s=sup(r,con(f,sec),8,.009,.007)
    def fm(x): return sum(band(x,c*.86,c*1.16,3)*g for c,g in ((760,3.2),(1180,2.4),(2750,1.6),(3500,.9)))
    return (each(s,fm)+nz2(r,sec,900,6000)*.05)*asr(sec,min(atk,sec*.2),min(.25,sec*.35))
def pluck(f,sec,dec=.5,bright=1.,pos=.13):
    t=T(sec); x=np.zeros(len(t))
    for k in range(1,int(min(40,15000/f))+1): x+=np.sin(np.pi*k*pos)/k**(1.25-.35*bright)*np.exp(-t*(1+.09*k*k**.5)/dec)*np.sin(PI2*f*k*(1+.00006*k*k)*t)
    return x/(np.abs(x).max()+1e-9)*np.minimum(1,t/.0008)
def guitar(r,f,sec,slide=0.,mute=None):
    """ひずんだギターの和音（1・5・8度）"""
    t=T(sec); out=np.zeros((2,len(t)))
    for ch in (0,1):
        x=sum(saw(con(f*m*(1+(ch-.5)*.005),sec)*2**(slide*np.exp(-t/.05)/12),r.random())*g for m,g in ((1,1),(1.4983,.8),(2,.7)))
        x+=nz(r,sec,1500,6000)*np.exp(-t/.012)*1.2; x*=np.exp(-t/(mute or 1.4)); x=np.tanh(band(x,130,5200,1)*5)
        out[ch]=band(x,150,4300,3)+band(x,1800,3600,2)*.7
    return out*asr(sec,.002,.05)
def modal(r,sec,ps):
    t=T(sec); return sum(a*np.exp(-t/d)*np.sin(PI2*f*t+r.uniform(0,6.28)) for f,a,d in ps)*np.minimum(1,t/.0006)
def gong(r,f,sec,dec,n=9,spread=1.): return modal(r,sec,[(f*q,1/(1+i*.45),dec/(1+i*.4*spread)) for i,q in enumerate((1,1.004,2.0,2.756,3.01,4.21,5.404,6.8,8.93)[:n])])
def kick(f0,f1,fall,dec,sec,dr=3.): t=T(sec); f=f1+(f0-f1)*np.exp(-t/fall); return np.tanh(sin(f)*np.exp(-t/dec)*dr)/np.tanh(dr)
def taiko(r,f=95,g=1.):
    x=kick(f*3.2,f,.02,.22,.9,3.5); x+=modal(r,.9,[(f*q,.35/(i+1),.12) for i,q in enumerate((1.59,2.14,2.65,3.6))]); x+=nz(r,.9,250,3200)*np.exp(-T(.9)/.03)*.9; return x*g
def crash(r,sec=2.2,dec=.7,lo=3000): return nz2(r,sec,lo,17000)*ad(sec,.002,dec)
def swish(r,lo,hi,sec,peak,w=.18):
    """空を切る音。高さが山なりに動く"""
    t=T(sec)/sec; c=np.exp(-((t-peak)/w)**2); x=r.standard_normal(len(t)); return sweepf(x,(np.log(lo/300)+(np.log(hi/lo))*c)/np.log(17000/300),lo*.7)*c**.8*.45
def shing(r,f,sec,dec,atk=.02):
    """刃が鳴る"""
    t=T(sec); x=np.zeros(len(t))
    for i in range(16): q=f*(1+i*.31+r.uniform(-.05,.05)); x+=(q<16000)*np.exp(-t/(dec/(1+i*.12)))*np.sin(PI2*np.cumsum(q*(1+.012*np.exp(-t/.05)))/SR+r.uniform(0,6))/(1+i*.12)
    return x/np.abs(x).max()*np.minimum(1,t/atk)
def lead(x): return np.stack([x,x])
def verb(r,S,dec,wet,lo=250,hi=8000,pre=.018):
    dec*=.55; n=int(dec*5*SR); t=np.arange(n)/SR; out=S.copy(); m=S.shape[1]+n
    for ch in (0,1):
        ir=r.standard_normal(n); ir=(band(ir,lo,hi,1)*np.exp(-t/dec)+band(ir,lo,hi*.3,1)*np.exp(-t/dec/.8)); ir*=np.clip(t/.01,0,1); ir/=np.sqrt((ir**2).sum()); src=.75*S[ch]+.25*S[1-ch]
        w=np.fft.irfft(np.fft.rfft(src,m)*np.fft.rfft(ir,m),m)[:S.shape[1]]; k=int(pre*SR); out[ch,k:]+=w[:-k]*wet
    return out
def duck(S,at,depth=.75,rel=.12):
    at*=K; rel=0; t=np.arange(S.shape[1])/SR; e=np.ones(len(t)); pre=(t>at-.07)&(t<at); e[pre]=1-depth*((t[pre]-(at-.07))/.07)**.6; return S*e
def master(S,sec,lev=-9.5):
    S=S[:,:int(sec*SR)]; t=np.arange(S.shape[1])/SR; S=S*np.exp(-np.maximum(0,t-1.12)/.3)   # 絵が終わったら引いて、攻撃の音にゆずる
    S=each(S,lambda x:band(x,45,17500,2)); S=S+each(S,lambda x:band(x,1500,5000,1))*.25
    for _ in range(3):
        S*=10**((lev-loud(S.mean(0)))/20)
        p=np.abs(S).max(0); w=int(.004*SR); q=np.array([p[i:i+w].max() for i in range(0,len(p),w)]); q=np.maximum(q,np.maximum(np.r_[q[1:],0],np.r_[0,q[:-1]]))
        g=np.minimum(1,.92/(q+1e-9))
        for i in range(1,len(g)): g[i]=min(g[i],g[i-1]+.02)
        S=S*np.interp(np.arange(len(p)),np.arange(len(g))*w+w/2,g)
    S=np.clip(S,-.97,.97); n=int(.3*SR); S[:,-n:]*=np.linspace(1,0,n)**1.5; return S
N=lambda s:440*2**((s-69)/12)

def buriki(r):
    """ブリキ：ゴングが鳴り、ぜんまいがはち切れ、走って、特大パンチ。ばねが「ボヨーン」、おもちゃのラッパ"""
    S=st(3.0)
    for at in (0,.13): add(S,gong(r,1240,1.0,.30),at,.42,-.3); add(S,nz(r,.03,3000,14000)*ad(.03,.0003,.004),at,.6,-.3)
    at=.2
    for i in range(12):   # 巻き上がるラチェット。だんだん高く速く
        f=700*2**(i/7); add(S,modal(r,.07,[(f,1,.012),(f*2.31,.7,.008),(f*4.1,.4,.005)]),at,.42,(-1)**i*.5); add(S,nz(r,.02,2500,9000)*ad(.02,.0003,.003),at,.35,(-1)**i*.5); at+=.052*.93**i
    for i,at in enumerate((.26,.38,.485,.575)): add(S,kick(420,150,.015,.05,.15)+nz(r,.15,600,5000)*ad(.15,.002,.025)*.6,at,.42+.08*i,(-1)**i*.35)
    add(S,swish(r,500,6000,.34,.85),.38,.9); S=duck(S,.70)
    add(S,kick(520,85,.03,.2,.7,5),.70,1.3); add(S,np.tanh(nz(r,.4,250,2600)*ad(.4,.0005,.06)*6),.70,.9); add(S,nz(r,.05,2500,16000)*ad(.05,.0002,.007),.70,1.1)
    add(S,modal(r,.9,[(f,a,d) for f,a,d in ((310,1,.2),(523,.8,.17),(887,.7,.13),(1430,.5,.1),(2210,.4,.07),(3370,.3,.05))]),.70,.45)   # ブリキの板がへこむ
    t=T(1.1); f=230*(1+.55*np.exp(-t/.35)*np.sin(PI2*(9+9*t)*t))*(1+.5*t); add(S,np.tanh(sin(f)*2.4+.6*sin(f*2.02))*np.exp(-t/.38),.80,.5,.35)   # ボヨーン
    for at,n,l in ((1.02,72,.09),(1.12,72,.09),(1.22,76,.09),(1.32,79,.62)):
        for m,g in ((0,1),(-5,.6),(-12,.6)): add(S,brass(r,N(n+m),l+.08 if l>.2 else .06,.85,.008),at,.22*g)
    add(S,gong(r,2480,.9,.25),1.32,.2,.4); add(S,crash(r,1.2,.28,5000),1.32,.22)
    return verb(r,S,.16,.35)
def amagasa(r):
    """アマガサ：拍子木、琴のかけ上がり、かさが「バッ」と開き、和太鼓の連打、水しぶき、しめの琴"""
    S=st(3.3)
    add(S,modal(r,.3,[(1480,1,.035),(2630,.7,.025),(3900,.4,.015)]),0,.8,-.2); add(S,modal(r,.3,[(1560,1,.035),(2750,.7,.025),(4100,.4,.015)]),.1,.65,.25)
    for i,n in enumerate((62,63,67,69,70,74,75,79,81,82,86,87,91)): add(S,pluck(N(n),1.3,.42),.17+.037*i,.34+.02*i,-.7+.11*i)   # 都節の音階
    for i,at in enumerate((.2,.37,.52)): add(S,swish(r,900,7000,.24,.5),at,.55,(-.8,.8,-.4)[i])
    S=duck(S,.70,.6)
    add(S,nz2(r,.3,500,7000)*ad(.3,.001,.035),.70,1.3)   # かさが開く
    for i in range(5): add(S,nz(r,.05,1200,7000)*ad(.05,.0005,.008),.70+.012*i,.6,(-.6,.5,-.2,.7,0)[i])
    for at,f,g in ((.70,92,1.25),(.86,125,.75),(.96,125,.8),(1.06,92,1.3)): add(S,taiko(r,f),at,g,(0,-.4,.4,0)[int(f==125)])
    t=T(1.7); w=nz2(r,1.7,500,9000)*(np.minimum(1,t/.06)*np.exp(-t/.4)); add(S,w,1.04,.6)   # 水しぶき
    for u in r.random(60): f=r.uniform(500,2600); l=r.uniform(.03,.08); add(S,sin(geo(f,f*r.uniform(1.5,2.4),l))*ad(l,.002,l*.3),1.08+1.5*u**1.4,r.uniform(.08,.26)*(1-u*.6),r.uniform(-.9,.9))
    for i,(n,at) in enumerate(((50,1.06),(57,1.075),(62,1.09),(69,1.32),(70,1.44),(74,1.58))): add(S,pluck(N(n),1.7,.9,.9),at,.55,(-.3,0,.3,-.4,.4,0)[i])
    t=T(.75); f=N(81)*(1+.02*np.sin(PI2*5.5*t)*np.clip(t*2,0,1))*(1-.06*np.exp(-t/.05)); add(S,(sin(f)+.3*sin(f*2)+nz(r,.75,1500,6000)*.35)*asr(.75,.04,.3),1.6,.22,.2)   # 尺八ふう
    return verb(r,S,.4,.5)
def tsubame(r):
    """ツバメ：ジェットの急降下、ギターのリフ、「シャキーン」、左右に切る2連撃、のばす和音"""
    S=st(3.0)
    f=geo(3100,520,.72,1.6); add(S,(sin(f)+.6*saw(f*.5)*.5+.4*sin(f*1.51))*asr(.72,.05,.04)*np.linspace(.35,1,len(f)),0,.36); t=T(.72); x=sweepf(r.standard_normal(len(t)),.85-.4*t/.72,300); add(S,x*np.linspace(.15,.55,len(t)),0,.55)
    for at,n,l in ((0,52,.09),(.12,52,.07),(.22,55,.09),(.34,57,.1),(.47,59,.2)): add(S,guitar(r,N(n),l*K+.03,0,.12),at,.38)
    S=duck(S,.70,.8)
    add(S,lead(shing(r,2350,1.5,.42,.006)),.70,.5); add(S,nz(r,.05,4000,17000)*ad(.05,.0002,.01),.70,1.)
    for at,p in ((.72,-.8),(.88,.8)):
        x=swish(r,1500,13000,.2,.3,.16); add(S,x,at,1.5,p); add(S,np.tanh(nz(r,.2,500,6000)*ad(.2,.0008,.03)*4),at+.05,.75,p*.6); add(S,kick(600,140,.02,.09,.3,4),at+.05,.8,p*.3)
    for n,g in ((52,1),(40,.7)): add(S,guitar(r,N(n),1.75,2.),1.05,.52*g)
    add(S,kick(400,75,.03,.2,.6,4),1.05,1.1); add(S,crash(r,1.9,.55),1.05,.6)
    f=con(N(83),1.3)*2**(np.minimum(0,(T(1.3)-.1)*20)/12)*(1+.012*np.sin(PI2*6*T(1.3))*np.clip(T(1.3)*2-.3,0,1)); x=np.tanh(saw(f)*3)*np.exp(-T(1.3)/.7); add(S,band(x,400,4200,2),1.15,.3,.25)   # ギターのソロ1音
    for i in range(14): at=1.15+1.2*r.random(); add(S,nz(r,.07,2000,9000)*ad(.07,.012,.015),at,.16,r.uniform(-1,1))
    return verb(r,S,.22,.3)
def todai(r):
    """トウダイ：巨大な霧笛が2回、回る光がうなり、電気がたまって、落雷と長い雷鳴、波"""
    S=st(3.6)
    def horn(f,sec):
        t=T(sec); fr=con(f,sec)*(1-.05*np.exp(-t/.05)); y=sup(r,fr,6,.004)+sup(r,fr*1.498,5,.004)*.6+sup(r,fr*2,5,.003)*.6; return each(y,lambda x:np.tanh(band(x,110,2300,2)*2.6))*asr(sec,.035,.07)
    add(S,horn(N(43),.30),0,.62); add(S,horn(N(43),.36),.35,.7)
    t=T(.7); b=sup(r,geo(110,880,.7,2.),5,.01); add(S,each(b,lambda x:sweepf(x,.15+.85*t/.7))*np.linspace(0,1,len(t))**2*(.6+.4*np.sin(PI2*np.cumsum(8+34*(t/.7)**2)/SR)),.02,.6)
    for i in range(16): at=.68*(i/16)**.6; add(S,nz(r,.04,2500,15000)*ad(.04,.0003,.006),at,.2+.03*i,r.uniform(-1,1))
    S=duck(S,.72,.95,.1)
    for k,(at,g) in enumerate(((.72,1.5),(.755,.9),(.80,1.1),(.90,.7),(1.0,.8))): add(S,nz2(r,.3,900,17000)*ad(.3,.0002,.022),at,g); add(S,np.tanh(nz(r,.4,150,1800)*ad(.4,.0005,.05)*7),at,g*.6,r.uniform(-.6,.6))
    add(S,kick(300,55,.05,.4,1.2,5),.72,1.3)
    t=T(2.7); f=sin(geo(1900,240,2.7,.35)*(1+.15*np.sign(np.sin(PI2*47*t)))); add(S,f*np.exp(-t/.16),.73,.4)
    c=np.interp(t,np.linspace(0,2.7,46),r.uniform(.25,1,46)); add(S,np.tanh(nz2(r,2.7,60,650)*5)*c*np.exp(-t/.85)*np.minimum(1,t/.05),.8,.75)   # ごろごろ
    for n in (43,55,62,67,71): add(S,brass(r,N(n),1.5,.6,.05),1.12,.17)
    x=nz2(r,1.6,400,6000)*np.sin(np.pi*T(1.6)/1.6)**2; add(S,x,1.9,.3)
    return verb(r,S,.65,.5,120,5000)
def hajimari(r):
    """ハジマリ：心臓の音、弦の刻みがせり上がり、ティンパニ、合唱と金管の大和音、シンバル、鐘"""
    S=st(3.7)
    for at,g in ((0,1),(.14,.75)): add(S,kick(260,95,.02,.07,.3,4)+nz(r,.3,150,900)*ad(.3,.003,.03)*.5,at,1.*g)
    for i,(a,b,c) in enumerate(((60,63,67),(60,63,67),(62,65,68),(63,67,72),(65,68,72),(67,71,74),(67,71,77),(71,74,79))):
        for n in (a,b,c,a-12): add(S,strings(r,N(n),.085),.2+.0625*i,.10+.022*i)
    t=T(.5); add(S,sum(modal(r,.5,[(98*q,1/(k+1),.4) for k,q in enumerate((1,1.5,1.99,2.44))]) for _ in (0,))*(.4+.6*np.abs(np.sin(PI2*15*t)))*np.linspace(0,1,len(t))**1.5,.2,.45); add(S,nz2(r,.5,3000,16000)*np.linspace(0,1,len(t))**3,.2,.5)
    S=duck(S,.71,.9)
    add(S,taiko(r,80),.72,1.2); add(S,modal(r,1.4,[(65.4*q*2,1/(k+1),.45) for k,q in enumerate((1,1.5,1.99,2.44,3))]),.72,.8); add(S,crash(r,2.8,.9),.72,.75); add(S,nz(r,.05,1500,16000)*ad(.05,.0002,.01),.72,.8)
    def chord(ns,at,sec,g):
        if sec<.5: sec=sec*K+.03   # 次の和音とにごらないように
        for n in ns: add(S,brass(r,N(n),sec,.85,.02),at,.17*g); add(S,choir(r,N(n+12 if n<60 else n),sec),at,.20*g); add(S,strings(r,N(n+12),sec),at,.09*g)
    chord((48,55,60,63,67),.72,.40,1.1); chord((44,56,60,63,68),1.14,.30,1.); chord((46,58,62,65,70),1.46,.30,1.05); chord((48,55,60,64,67,72),1.80,1.55,1.2)
    for at,f in ((1.14,95),(1.46,95),(1.62,110),(1.71,110),(1.80,75)): add(S,taiko(r,f),at,.85)
    add(S,crash(r,1.8,.8),1.80,.6); add(S,gong(r,523.3,1.8,.9),1.80,.45,-.2); add(S,gong(r,1046.5,1.8,.7),1.80,.28,.3)
    return verb(r,S,.6,.5,200,7000)
def suisho(r):
    """スイショウ：水晶が左右へ並ぶ分散和音、光がたまる、極太レーザー、左右にはね返り、最後に全部くだける"""
    S=st(3.5)
    for i,n in enumerate((76,83,78,85,80,88,83,90,92,95)):
        f=N(n); add(S,modal(r,1.2,[(f,1,.35),(f*1.002,.6,.3),(f*2.76,.35,.12),(f*5.4,.2,.05)]),.055*i,.30,(-1)**i*.8)
    t=T(.68); b=sin(geo(300,3400,.68,1.7)*(1+.03*np.sin(PI2*30*t))); add(S,b*(t/.68)**2.2,.02,.3); add(S,nz2(r,.68,5000,17000)*(t/.68)**3,.02,.5); S=duck(S,.71,.95)
    t=T(.62); f=geo(3600,170,.62,.45); x=np.tanh((saw(f)+saw(f*1.007)+saw(f*.5)*1.2)*2.2); add(S,np.stack([x,np.roll(x,190)])*asr(.62,.002,.12)*(.7+.3*np.sin(PI2*62*t)),.72,.62)   # レーザー
    add(S,nz2(r,.62,2500,15000)*asr(.62,.002,.3),.72,.35); add(S,kick(700,110,.03,.12,.4,4),.72,.9)
    for k in range(6): at=.98+.115*k; l=.2; f=geo(5200*.93**k,900,l,.5); add(S,sin(f)*ad(l,.001,.05),at,.55*.9**k,(-1)**k*.95); add(S,shing(r,3000*1.08**k,.4,.09,.001),at,.3*.93**k,(-1)**k*.95)   # はね返る
    at=1.68; add(S,nz2(r,.2,2500,17000)*ad(.2,.0002,.03),at,1.1); add(S,kick(480,120,.02,.08,.3,3),at,.7)
    for u in r.random(90): f=r.uniform(2200,9500); add(S,modal(r,.25,[(f,1,r.uniform(.02,.07)),(f*1.47,.5,.02)]),at+.002+1.0*u**2.2,r.uniform(.08,.3)*(1-u*.7),r.uniform(-1,1))
    for n in (64,71,76,80,83): add(S,choir(r,N(n),1.5,.2)*.6+strings(r,N(n+12),1.5,.5,.9)*.35,at-.05,.15)
    return verb(r,S,.75,.6,500,11000)
def rocks(r,S,at,n,g,lo=180,hi=1400):
    """岩や木のかけらが、ばらばら落ちる"""
    for u in r.random(n): f=r.uniform(lo,hi); add(S,modal(r,.16,[(f,1,.022),(f*1.7,.6,.014),(f*2.9,.3,.008)])+nz(r,.16,300,4000)*ad(.16,.0005,.012)*.6,at+1.3*u**1.3,r.uniform(.3,1)*g*(1-u*.6),r.uniform(-.9,.9))
def motor(r,f,sec,rough=.5):
    """エンジンやモーターのうなり。f は高さの動き"""
    x=saw(f)+.7*saw(f*1.012,.3)+.5*saw(f*.5); a=1-rough*.5*(1+np.sin(PI2*np.cumsum(f*.25)/SR)); x=np.tanh(band(x*a,70,4200,1)*2.6); return x+band(r.standard_normal(len(f)),1200,7000)*a*.10
def drill(r):
    """ガリガドリル：モーターが回り始めて高まり、岩のかべを「ドガン」、けずる音、岩がくずれ、重い金管2発"""
    S=st(3.2)
    for at in (0,.07): add(S,modal(r,.2,[(190,1,.05),(410,.8,.035),(960,.5,.02)])+nz(r,.2,800,5000)*ad(.2,.0005,.012)*.6,at,.7,-.2)
    t=T(.70); f=geo(70,520,.70,1.5); add(S,motor(r,f,.70)*np.linspace(.35,1,len(f)),0,.62); add(S,sin(f*4.02)*(t/.7)**2,0,.16,.3)
    S=duck(S,.71,.85)
    add(S,kick(420,58,.035,.3,1.,5),.72,1.45); add(S,taiko(r,70),.72,1.); add(S,np.tanh(nz2(r,.6,120,2200)*ad(.6,.0005,.09)*6),.72,.95); add(S,nz(r,.06,1500,14000)*ad(.06,.0002,.01),.72,1.)
    t=T(1.1); f=con(150,1.1)*(1+.18*np.sin(PI2*7*t))*(1-.25*t); add(S,motor(r,f,1.1,.9)*np.exp(-t/.45),.76,.42,.2); x=nz2(r,1.1,1800,9000)*(.5+.5*np.sign(np.sin(PI2*31*t)))*np.exp(-t/.4); add(S,x,.76,.38)
    rocks(r,S,.80,46,.55)
    for at,l,ns in ((1.12,.16,(36,43,48,51)),(1.50,1.2,(34,41,46,50,53))):
        for n in ns: add(S,brass(r,N(n+12),l,.95,.015),at,.26)
        add(S,taiko(r,72),at,1.)
    add(S,crash(r,1.3,.4,3500),1.50,.4); add(S,nz2(r,.8,2500,12000)*ad(.8,.02,.16),1.62,.22)   # 蒸気
    return verb(r,S,.5,.42,140,4500)
def crane(r):
    """グランクレーン：汽笛、くさりの巻き上げ、鉄球が風を切り、大きな鉄の音、波しぶき、低い金管"""
    S=st(3.4)
    for f,p in ((466,-.3),(587,.3),(698,0)):   # 汽笛
        t=T(.42); fr=con(f,.42)*(1-.09*np.exp(-t/.04)); add(S,(np.tanh(sin(fr)*1.8+.4*sin(fr*2)+.2*sin(fr*3))+nz(r,.42,900,6000)*.35)*asr(.42,.02,.10),0,.34,p)
    for i in range(13): at=.10+.046*i; f=r.uniform(1300,2300); add(S,modal(r,.12,[(f,1,.02),(f*1.61,.8,.016),(f*2.7,.6,.012)])+nz(r,.12,2000,9000)*ad(.12,.0003,.006),at,.28+.015*i,(-1)**i*.55)
    add(S,swish(r,160,1900,.46,.88,.22),.26,1.6,-.4); S=duck(S,.71,.9)
    add(S,kick(300,44,.05,.42,1.3,5),.72,1.5); add(S,gong(r,148,2.4,.95,9,.7),.72,.62,-.1); add(S,gong(r,221,2.,.55,9),.72,.40,.2); add(S,nz(r,.08,900,14000)*ad(.08,.0002,.014),.72,1.2); add(S,np.tanh(nz2(r,.5,100,1500)*ad(.5,.0005,.09)*6),.72,.8)
    t=T(2.); add(S,nz2(r,2.,350,8000)*(np.minimum(1,t/.10)*np.exp(-t/.55)),.92,.62)
    for u in r.random(36): f=r.uniform(500,2200); l=r.uniform(.03,.08); add(S,sin(geo(f,f*2,l))*ad(l,.002,l*.3),1.05+1.2*u,r.uniform(.06,.2),r.uniform(-.9,.9))
    for at,l,ns in ((1.18,.14,(41,48,53)),(1.40,.14,(41,48,53)),(1.62,1.3,(36,43,48,55,60))):
        for n in ns: add(S,brass(r,N(n),l,.8,.025),at,.30)
        add(S,taiko(r,66),at,.85)
    for i in range(6): f=r.uniform(900,1700); add(S,modal(r,.2,[(f,1,.04),(f*1.7,.6,.03)]),1.7+.09*i,.2*(1-i*.12),(-1)**i*.7)
    return verb(r,S,.6,.48,150,5000)
def reaper(r):
    """ザクリーパー：始動のひも2回、エンジンがふき上がり、左右に5連撃、木がさけて、木琴と明るい和音"""
    S=st(3.1)
    for at,h in ((0,300),(.17,420)): t=T(.13); add(S,motor(r,geo(60,h,.13,.6),.13,.9)*asr(.13,.01,.05)+nz(r,.13,900,5000)*ad(.13,.02,.03),at,.6,-.3)
    t=T(.36); f=geo(85,330,.36,.7)*(1+.03*np.sin(PI2*23*t)); add(S,motor(r,f,.36,.9)*np.linspace(.6,1,len(t)),.34,.72); S=duck(S,.71,.6)
    for i,at in enumerate((.72,.86,1.00,1.14,1.32)):
        p=(-1)**i*.75; last=i==4; l=.34 if last else .16; t=T(l); f=geo(420+30*i,230,l,.6)
        add(S,motor(r,f,l,.95)*asr(l,.004,l*.5),at,.62,p*.6); add(S,swish(r,1400,12000,.2,.25,.18),at-.02,1.1,-p); add(S,np.tanh(nz(r,.2,600,6500)*ad(.2,.0006,.026)*5),at+.03,.75+.25*last,p); add(S,kick(560,120+(-40 if last else 0),.02,.09,.35,4),at+.03,.75+.4*last,p*.3)
        add(S,modal(r,.2,[(520+90*i,1,.03),(1240,.7,.02),(2300,.5,.012)]),at+.03,.6,p)
    add(S,lead(shing(r,2050,.9,.25,.004)),1.35,.3); rocks(r,S,1.38,26,.35,600,2600)
    for i,n in enumerate((67,71,74,79,83)): f=N(n); add(S,modal(r,.5,[(f,1,.11),(f*3.93,.35,.03),(f*9.2,.12,.01)]),1.44+.055*i,.55,-.6+.3*i)   # 木琴
    for n in (55,62,67,71,74): add(S,brass(r,N(n),.95,.8,.015),1.74,.20); add(S,strings(r,N(n+12),.95),1.74,.10)
    add(S,crash(r,1.2,.35,4000),1.74,.35); add(S,taiko(r,90),1.74,.7)
    return verb(r,S,.3,.38)
def zap(r,sec,f0,f1,dec):
    t=T(sec); f=geo(f0,f1,sec,.5)*(1+.35*np.repeat(r.uniform(-1,1,int(sec*90)+2),int(SR/90)+1)[:len(t)]); return np.tanh((saw(f)+sin(f*2.7))*1.8)*np.exp(-t/dec)+nz(r,sec,2500,16000)*np.exp(-t/(dec*.5))*.8
def dynamo(r):
    """ボルトダイナモ：起動の「ピポッ」、磁石がうなって電気がたまり、四方へ大放電、ばちばち、きらきらの電子音"""
    S=st(3.2)
    for at,n in ((0,79),(.085,86)): f=con(N(n),.085); add(S,np.tanh(sin(f)*2)*asr(.085,.003,.03),at,.42)
    t=T(.62); f=geo(55,240,.62,1.6); b=sup(r,f*2,5,.012); add(S,each(b,lambda x:sweepf(x,.1+.8*t/.62))*(.55+.45*np.sin(PI2*np.cumsum(10+50*(t/.62)**2)/SR))*np.linspace(.25,1,len(t)),.09,.75); add(S,sin(geo(500,4200,.62,1.8))*(t/.62)**2.5,.09,.2)
    for i in range(18): add(S,zap(r,.05,r.uniform(1500,4000),700,.012),.12+.56*(i/18)**.6,.12+.018*i,r.uniform(-1,1))
    S=duck(S,.71,.95)
    add(S,kick(620,48,.045,.35,1.1,5),.72,1.35); add(S,nz2(r,.3,900,17000)*ad(.3,.0002,.03),.72,1.3)
    for at,p,f in ((.72,-.9,2600),(.745,.9,3100),(.83,-.4,2100),(.93,.5,3600),(1.04,-.8,2800),(1.16,.8,2300)): add(S,zap(r,.4,f,190,.10),at,.62,p)
    t=T(1.2); add(S,np.tanh(sup(r,con(60,1.2),5,.02)*2)*np.exp(-t/.4),.74,.4)
    for i,n in enumerate((64,68,71,76,80,83,88)): l=.34; f=con(N(n),l); t=T(l); x=band(saw(f)+saw(f*1.006),200,7000,1)*np.exp(-t/.10); add(S,x,1.24+.06*i,.30,(-1)**i*.6); add(S,x,1.24+.06*i+.16,.11,-(-1)**i*.8)
    for n in (52,59,64,68,71,76): add(S,each(sup(r,con(N(n),1.2),6,.008),lambda x:sweepf(x,.75*np.exp(-T(1.2)/.45)))*asr(1.2,.01,.3),1.68,.20)
    add(S,kick(400,70,.03,.18,.5,4),1.68,.9); add(S,crash(r,1.1,.3,5000),1.68,.32)
    for i in range(16): add(S,zap(r,.05,r.uniform(1500,5000),900,.01),1.2+1.4*r.random(),r.uniform(.05,.16),r.uniform(-1,1))
    return verb(r,S,.4,.4,400,9000)
def booster(r):
    """スターブースター：秒読みの3音、点火のとどろき、目の前を突きぬける衝撃波、流れ星が左右へ落ち、宇宙の大きな和音"""
    S=st(3.5)
    for at,n,l in ((0,76,.06),(.13,76,.06),(.26,88,.16)): f=con(N(n),l); add(S,(sin(f)+.25*sin(f*3))*asr(l,.003,.02),at,.5)
    t=T(.50); add(S,np.stack([sweepf(r.standard_normal(len(t)),.12+.72*(t/.5)**1.4) for _ in (0,1)])*np.linspace(.15,1,len(t))**1.3,.21,.9); add(S,np.tanh(nz(r,.5,45,260)*5)*np.linspace(.2,1,len(t)),.21,.6); add(S,saw(geo(90,700,.5,1.7))*(t/.5)**2,.21,.12)
    S=duck(S,.71,.95)
    add(S,kick(520,42,.05,.45,1.3,5),.72,1.5); add(S,nz2(r,.4,500,16000)*ad(.4,.0004,.05),.72,1.2)
    t=T(.8); f=geo(1500,260,.8,.45); add(S,(saw(f)*.4+sin(f*1.5)*.4)*np.exp(-t/.22),.72,.45); add(S,sweepf(r.standard_normal(len(t)),.85*np.exp(-t/.35)+.1)*np.exp(-t/.4),.72,.8)
    for i,at in enumerate((.90,1.06,1.22,1.36)):   # 流れ星
        p=(-1)**i*.85; t=T(.26); f=geo(4600-350*i,700,.26,.8); add(S,sin(f)*asr(.26,.01,.03)*np.linspace(.3,1,len(t)),at-.1,.24,p); add(S,np.tanh(nz(r,.4,130,2200)*ad(.4,.0005,.06)*5),at+.16,.75,p); add(S,kick(360,75,.03,.13,.5,4),at+.16,.75,p*.4)
    for n in (45,52,57,61,64,69,73): add(S,choir(r,N(n+12 if n<57 else n),1.5,.05),1.66,.20); add(S,brass(r,N(n),1.4,.7,.03),1.66,.17); add(S,strings(r,N(n+12),1.4),1.66,.08)
    add(S,taiko(r,75),1.66,1.); add(S,crash(r,1.7,.6),1.66,.5)
    for i in range(12): f=N((81,85,88,93,97)[i%5]); add(S,modal(r,.6,[(f,1,.14),(f*2.76,.3,.05)]),1.7+.075*i,.16,(-1)**i*.8)   # 星のきらめき
    return verb(r,S,.8,.48,300,8000)
def bell(r,f,sec,dec,g=1.): return modal(r,sec,[(f,1,dec),(f*2.76,.45,dec*.45),(f*5.4,.22,dec*.2),(f*.5,.25,dec*1.3)])*g
def ice(r,S,at,n,g,lo=1800,hi=7000,span=1.2):
    """氷のかけら"""
    for u in r.random(n): f=r.uniform(lo,hi); add(S,modal(r,.25,[(f,1,.05),(f*1.53,.6,.03),(f*2.3,.3,.02)]),at+span*u**1.3,r.uniform(.3,1)*g*(1-u*.6),r.uniform(-.95,.95))
def boom(r,S,at=.72,g=1.,lo=100,hi=2200,f1=46):
    add(S,kick(430,f1,.045,.38,1.2,5),at,1.45*g); add(S,np.tanh(nz2(r,.6,lo,hi)*ad(.6,.0005,.10)*6),at,.9*g); add(S,nz(r,.07,1200,14000)*ad(.07,.0002,.012),at,1.*g)
def bubbles(r,S,at,span,n,g):
    for u in r.random(n): f=r.uniform(260,1500); l=r.uniform(.03,.09); add(S,sin(geo(f,f*1.9,l))*ad(l,.003,l*.35),at+span*u,r.uniform(.3,1)*g,r.uniform(-.9,.9))
def chordb(r,S,at,ns,sec,g,bite=.8):
    for n in ns: add(S,brass(r,N(n),sec,bite,.02),at,g)
def shark(r):
    """フカモグール：ソナーが2回、水の中を進むうなり、魚雷3発が左右でくぐもって爆発、大きな波と低い金管"""
    S=st(3.3)
    for at,g in ((0,.6),(.24,.75)): add(S,modal(r,.7,[(1480,1,.16),(1484,.7,.2),(2960,.2,.06)]),at,g,-.3 if at==0 else .3)
    t=T(.62); add(S,motor(r,geo(48,130,.62,1.3),.62,.8)*np.linspace(.2,1,len(t)),.09,.45); bubbles(r,S,.1,.6,30,.22); add(S,swish(r,200,2400,.4,.8,.2),.32,1.2,.2); S=duck(S,.71,.9)
    for at,p,g in ((.72,-.5,1.),(.92,.6,.8),(1.10,-.2,.9)):
        add(S,kick(300,40,.06,.42,1.2,5),at,1.35*g,p*.3); add(S,np.tanh(nz(r,.8,60,900)*ad(.8,.002,.16)*6),at,.95*g,p); add(S,nz(r,.05,900,9000)*ad(.05,.0002,.01),at,.8*g,p)
    bubbles(r,S,.85,1.6,70,.30); add(S,nz2(r,1.8,300,7000)*(np.minimum(1,T(1.8)/.12)*np.exp(-T(1.8)/.5)),1.12,.5)
    chordb(r,S,1.36,(33,40,45),.14,.32); chordb(r,S,1.62,(32,39,44,48,51),1.3,.28); add(S,taiko(r,64),1.62,1.)
    return verb(r,S,.7,.46,120,3800)
def penguin(r):
    """コオリワリン：船の鐘2回、氷がきしむ、こぶしで氷山を「バリーン」、氷のかけら、いさましい行進の金管"""
    S=st(3.2)
    for at in (0,.16): add(S,bell(r,1046,.8,.22),at,.55,.2)
    for i in range(7): f=r.uniform(260,620); l=.09; add(S,np.tanh(saw(geo(f,f*r.uniform(.8,1.3),l))*1.5)*asr(l,.01,.04)*.5+nz(r,l,700,4000)*asr(l,.01,.05)*.4,.22+.065*i,.3+.04*i,(-1)**i*.6)
    add(S,swish(r,250,3200,.4,.85,.2),.32,1.4,-.3); S=duck(S,.71,.95); boom(r,S,.72,1.,140,3000,52)
    add(S,np.tanh(nz2(r,.5,2500,15000)*ad(.5,.0004,.07)*3),.72,.9); add(S,modal(r,.9,[(f,1/(1+i*.3),.16/(1+i*.3)) for i,f in enumerate((1730,2410,3280,4470,5900,7300))]),.72,.65); ice(r,S,.76,48,.42)
    for at,l,ns in ((1.16,.12,(46,53,58)),(1.30,.12,(46,53,58)),(1.44,.20,(48,55,60)),(1.70,1.2,(46,53,58,62,65))): chordb(r,S,at,ns,l,.28,.9); add(S,taiko(r,88),at,.75)
    add(S,bell(r,1865,.9,.25),1.70,.28,-.2); add(S,crash(r,1.1,.35,5000),1.70,.35)
    return verb(r,S,.5,.42,180,7000)
def plow(r):
    """ユキカキング：回転灯のサイレンと除雪機、雪山が「ズドン」、長い長いなだれ、王さまのラッパ"""
    S=st(3.5)
    for i in range(3): f=con((880,660)[i%2],.12); add(S,np.tanh(sin(f)*1.6+.3*sin(f*3))*asr(.12,.008,.02),.12*i,.32,-.4+.4*i)
    t=T(.68); add(S,motor(r,geo(55,210,.68,1.2),.68,.9)*np.linspace(.3,1,len(t)),.03,.6,.2); S=duck(S,.71,.85); boom(r,S,.72,1.05,70,1500,40)
    t=T(2.2); x=nz2(r,2.2,60,900)*1.2+nz2(r,2.2,900,9000)*.45; add(S,x*(np.minimum(1,t/.16)*np.exp(-t/.8))*(1+.35*np.sin(PI2*9*t+np.sin(PI2*2.3*t)*3)),.76,.95)
    for u in r.random(22): add(S,kick(r.uniform(160,300),r.uniform(50,90),.03,.12,.4,3),.85+1.2*u,r.uniform(.2,.5)*(1-u*.4),r.uniform(-.9,.9))
    for at,l,ns in ((1.10,.10,(58,62,65)),(1.24,.10,(58,62,65)),(1.38,.10,(58,62,65)),(1.56,1.3,(46,53,58,62,65,70))):
        for n in ns: add(S,brass(r,N(n),l,1.,.012),at,.30)
    add(S,taiko(r,70),1.56,1.); add(S,crash(r,1.4,.45,4000),1.56,.38)
    return verb(r,S,.7,.46,150,6000)
def icicle(r):
    """ツララギア：ガラスのような音がかけ上がり、つららが左右から6連続でささり、冷たい合唱と鈴"""
    S=st(3.3)
    for i,n in enumerate((71,74,78,81,83,86,90,93)): f=N(n); add(S,modal(r,.9,[(f,1,.18),(f*2.01,.35,.10),(f*4.2,.15,.04)]),.075*i,.30+.02*i,-.7+.2*i)
    add(S,each(sup(r,geo(300,1200,.6,1.6),6,.01),lambda x:band(x,600,8000,1))*np.linspace(.1,1,int(.6*SR))**1.5,.10,.22); add(S,swish(r,1500,12000,.4,.8,.2),.32,.9); S=duck(S,.71,.8)
    for i,at in enumerate((.72,.84,.96,1.08,1.20,1.36)):
        p=(-1)**i*.8; last=i==5; g=1.35 if last else .95; add(S,sin(geo(5200,1500,.09))*asr(.09,.004,.03),at-.07,.22,p); add(S,nz(r,.12,2200,15000)*ad(.12,.0002,.016),at,1.*g,p)
        add(S,modal(r,.6,[(f*(1+.06*i),1/(1+j*.4),.09/(1+j*.3)) for j,f in enumerate((1450,2270,3390,5100))]),at,.75*g,p); add(S,kick(480,90 if not last else 52,.02,.10 if not last else .3,.8,4),at,.75*g,p*.3)
    ice(r,S,1.38,34,.32,2500,8000)
    for n in (59,66,71,74,78): add(S,choir(r,N(n),1.5,.05),1.62,.24); add(S,strings(r,N(n+12),1.4),1.62,.09)
    for i in range(9): add(S,bell(r,N((83,86,90,95)[i%4]),.7,.14),1.66+.085*i,.16,(-1)**i*.8)
    return verb(r,S,.9,.55,350,9500)
def kitsune(r):
    """キョッコーン：つづみと、ことのかき鳴らし、雪をけって飛び、オーロラがふわっと開き、和の音階がきらめく"""
    S=st(3.4); sc=(62,63,67,69,70,74,75,79,81,82,86,87)
    for at,f in ((0,210),(.20,250)): add(S,kick(f*2,f,.025,.10,.4,2.5)+nz(r,.4,600,3500)*ad(.4,.0004,.012)*.5,at,.7,-.2)
    for i,n in enumerate(sc): add(S,pluck(N(n),.9,.35,1.2,.09),.27+.032*i,.34,-.7+.12*i)
    t=T(.5); add(S,motor(r,geo(90,300,.5,1.),.5,.7)*np.linspace(.1,1,len(t)),.21,.26,.3); add(S,swish(r,400,6000,.45,.85,.2),.27,1.2); S=duck(S,.71,.8)
    add(S,kick(320,50,.05,.34,1.,4),.72,1.2); add(S,nz2(r,.5,1500,15000)*ad(.5,.001,.08),.72,.7)
    b=sup(r,con(N(50),2.2),7,.012); t=T(2.2); add(S,each(b+sup(r,con(N(57),2.2),7,.012)+.8*sup(r,con(N(62),2.2),7,.014),lambda x:sweepf(x,.25+.6*np.abs(np.sin(PI2*.62*t+.5))))*np.minimum(1,t/.05)*np.exp(-t/.9),.73,.42)
    t=T(1.6); add(S,np.stack([sin(con(N(86),1.6)*(1+.01*np.sin(PI2*6*t)))*np.sin(PI2*3.1*t)**2,sin(con(N(93),1.6)*(1+.01*np.sin(PI2*5*t)))*np.cos(PI2*3.1*t)**2])*np.exp(-t/.6),.76,.20)
    for i,n in enumerate((74,75,79,81,86,87,91,93)): add(S,pluck(N(n),1.2,.5,1.3,.1),1.10+.08*i,.42,(-1)**i*.7)
    for n in (62,69,74,81): add(S,pluck(N(n),1.4,.8,1.2,.12),1.80,.45); add(S,choir(r,N(n),1.3,.05),1.76,.15)
    add(S,bell(r,N(98),1.,.3),1.80,.25); add(S,taiko(r,92),1.80,.8)
    return verb(r,S,.9,.5,300,9000)
def trolley(r):
    """トロッコング：車輪の「ガタンゴトン」が速くなり、レールから外れて大げきとつ、ゴリラのほえ声、板と鉄が散らばる"""
    S=st(3.3); at=0.
    for i in range(9):
        for d,f in ((0,150),(.028,118)): add(S,kick(f*2.2,f,.012,.05,.2,3)+modal(r,.2,[(f*5.3,.6,.03),(f*9.1,.4,.02)])+nz(r,.2,900,6000)*ad(.2,.0004,.010)*.6,at+d,.55+.05*i,-.6+.15*i)
        at+=.135*.88**i
    t=T(.40); f=geo(2300,3100,.4)*(1+.02*np.sin(PI2*37*t)); add(S,(np.tanh(saw(f)*1.5)*.5+nz(r,.4,3000,12000)*.4)*np.linspace(.1,1,len(t)),.31,.30,.3); S=duck(S,.71,.9); boom(r,S,.72,1.15,90,2600,44)
    add(S,gong(r,190,1.2,.30,9,.6),.72,.55,-.3); add(S,gong(r,283,1.,.22),.80,.45,.4)
    for i in range(5): f=r.uniform(150,420); add(S,modal(r,.4,[(f*q,1/(1+j*.3),.10/(1+j*.4)) for j,q in enumerate((1,2.3,3.9,5.6))])+nz(r,.4,700,7000)*ad(.4,.0004,.02),.84+.11*i,.8*(1-i*.12),(-1)**i*.7)
    t=T(.75); f=115*(1+.35*np.sin(np.pi*t/.75))*(1+.05*np.sin(PI2*31*t)); x=saw(f)+.6*saw(f*.503)+nz(r,.75,200,2500)*.6; add(S,np.tanh(sum(band(x,c*.8,c*1.25,2)*g for c,g in ((480,2.4),(900,1.7),(2300,.8)))*2)*asr(.75,.04,.25),1.08,.70)   # ほえ声
    rocks(r,S,.90,40,.42,200,1900); chordb(r,S,1.72,(31,38,43,46,50),1.2,.30,.95); add(S,taiko(r,62),1.72,1.1)
    return verb(r,S,.5,.42,130,4500)
def mushroom(r):
    """マッシュルドン：キノコが「ポポポン」とはね、ハンマーが「ぼよん」、胞子が「ぽふっ」と広がり、オルゴールのような光"""
    S=st(3.1)
    for i,n in enumerate((67,71,74,79,74,79,83)): f=N(n); l=.12; add(S,sin(geo(f*.7,f*1.25,l,.6))*ad(l,.002,.04)+modal(r,l,[(f,.6,.05),(f*3.9,.2,.012)]),.082*i,.55,-.6+.2*i)
    add(S,swish(r,300,3500,.36,.85,.2),.36,1.1,-.4); S=duck(S,.71,.8)
    t=T(.7); add(S,sin(150*(1+.45*np.exp(-t/.10)*np.sin(PI2*11*t)))*np.exp(-t/.20),.72,.8); add(S,kick(360,62,.035,.24,.9,4),.72,1.35); add(S,nz(r,.05,900,9000)*ad(.05,.0002,.01),.72,.8)
    for at,p,g in ((.80,-.6,.9),(.93,.6,.8),(1.07,0,.9)): add(S,nz(r,.6,350,3800)*ad(.6,.018,.11),at,g,p); add(S,sin(geo(420,150,.16))*ad(.16,.004,.05),at,.35,p)   # 「ぽふっ」
    for i,n in enumerate((79,83,86,88,91,95,98,103)): add(S,bell(r,N(n),.8,.15),1.12+.07*i,.32,(-1)**i*.75)
    for u in r.random(34): f=r.uniform(2600,7500); add(S,modal(r,.2,[(f,1,.035)]),.95+1.5*u,r.uniform(.05,.16),r.uniform(-1,1))
    for n in (55,62,67,71,74): add(S,strings(r,N(n),1.2,0,.6),1.72,.16); add(S,brass(r,N(n),1.1,.5,.03),1.72,.13)
    add(S,bell(r,N(91),1.1,.32),1.72,.38); add(S,taiko(r,100),1.72,.6)
    return verb(r,S,.6,.42,300,8500)
def furnace(r):
    """ドロドロス：かなとこを「カーン」、煮えたつ音がせり上がり、火山のように噴火、火の玉が降り、重い金管"""
    S=st(3.4)
    for at,g in ((0,.6),(.22,.8)): add(S,modal(r,.7,[(640,1,.10),(1510,.8,.12),(2740,.6,.09),(4390,.4,.05)])+nz(r,.7,1500,9000)*ad(.7,.0003,.008),at,g,-.3 if at==0 else .3)
    t=T(.62); add(S,np.tanh(nz2(r,.62,40,420)*3)*np.linspace(.1,1,len(t))**1.2,.09,.75)
    for u in r.random(26): f=r.uniform(90,260); l=r.uniform(.04,.08); add(S,sin(geo(f,f*2.2,l))*ad(l,.004,l*.4),.08+.6*u,.35*(.4+u),r.uniform(-.8,.8))
    S=duck(S,.71,.95); boom(r,S,.72,1.2,60,1800,38); t=T(1.9); add(S,np.tanh((nz2(r,1.9,70,1300)+.35*nz2(r,1.9,1500,9000))*2.2)*(np.minimum(1,t/.03)*np.exp(-t/.55))*(1+.3*np.sin(PI2*17*t)),.74,.72)
    for u in r.random(60): add(S,nz(r,.03,1500,9000)*ad(.03,.0002,.004),.8+1.5*u,r.uniform(.1,.45)*(1-u*.5),r.uniform(-1,1))
    for i,at in enumerate((1.02,1.18,1.32)): p=(-1)**i*.8; t=T(.2); add(S,(sin(geo(1700,320,.2))*.6+nz(r,.2,500,3500)*.5)*np.linspace(.2,1,len(t)),at-.16,.30,p); add(S,kick(320,60,.035,.18,.6,4),at,.95,p*.4); add(S,np.tanh(nz(r,.4,90,1700)*ad(.4,.0006,.07)*5),at,.7,p)
    chordb(r,S,1.62,(31,38,43),.12,.34,1.); chordb(r,S,1.82,(29,36,41,44,48),1.3,.32,1.); add(S,taiko(r,58),1.82,1.2); add(S,gong(r,98,1.5,.6),1.82,.35)
    return verb(r,S,.7,.45,110,4200)
def stone(r):
    """オオイニシエ：石がずれる音と低い声、こぶしが大地を「ズドーン」、地割れが左右へ走り、遺跡の光と大きなどら"""
    S=st(3.5); t=T(.66)
    add(S,np.tanh(nz(r,.66,90,1300)*2)*(.45+.55*np.abs(np.sin(PI2*7.5*t)))*asr(.66,.03,.05),.02,.70,-.3); add(S,nz(r,.66,1300,5000)*(np.abs(np.sin(PI2*7.5*t))**3)*asr(.66,.03,.05),.02,.28,.3)
    for n in (38,45): add(S,choir(r,N(n+12),.66,.12)*np.linspace(.2,1,len(t)),.05,.45)
    S=duck(S,.71,1.); boom(r,S,.72,1.35,45,1100,34); add(S,taiko(r,52),.72,1.2); t=T(1.8); add(S,np.tanh(nz2(r,1.8,35,240)*3)*np.exp(-t/.6)*(1+.4*np.sin(PI2*12*t)),.74,.75)
    for i,at in enumerate((.88,.97,1.07,1.18,1.30,1.43)): p=(-1)**i*(.35+.1*i); f=r.uniform(130,240); add(S,np.tanh(nz(r,.25,250,4500)*ad(.25,.0005,.028)*5),at,.75*(1-i*.08),p); add(S,modal(r,.25,[(f,1,.05),(f*2.4,.6,.03)]),at,.6,p); add(S,kick(260,70,.02,.08,.3,3),at,.6,p*.4)
    rocks(r,S,.95,46,.42,120,900); add(S,zap(r,.5,900,160,.16),1.10,.26,.6); add(S,zap(r,.5,1300,200,.14),1.32,.24,-.6)
    for n in (38,45,50,57,62): add(S,choir(r,N(n+12),1.5,.06),1.66,.26); add(S,brass(r,N(n),1.4,.6,.03),1.66,.18)
    add(S,gong(r,82,2.,.95,9,.6),1.66,.70); add(S,taiko(r,56),1.66,1.2)
    return verb(r,S,1.,.5,110,4500)
def flute(r,f,sec,g=1.): t=T(sec); fr=con(f,sec)*(1+.006*np.sin(PI2*5.5*t)*np.minimum(1,t/.12)); return (sin(fr)+.28*sin(fr*2)+.10*sin(fr*3)+nz(r,sec,f,f*4)*.12)*asr(sec,.018,min(.08,sec*.4))*g
def spin(r,S,at,sec,rate,lo,hi,g,dec):
    """左右を回る風"""
    t=T(sec); ph=PI2*np.cumsum(rate)/SR; e=np.minimum(1,t/.05)*np.exp(-t/dec); a=nz(r,sec,lo,hi); b=nz(r,sec,lo*2.2,hi*1.6); w=np.sin(ph)
    add(S,np.stack([a*(.55+.45*w)+b*(.5-.5*w)*.6,a*(.55-.45*w)+b*(.5+.5*w)*.6])*e,at,g)
def roar(r,sec,f0=105): t=T(sec); f=f0*(1+.4*np.sin(np.pi*t/sec))*(1+.05*np.sin(PI2*29*t)); x=saw(f)+.6*saw(f*.503)+nz(r,sec,200,2600)*.7; return np.tanh(sum(band(x,c*.8,c*1.25,2)*g for c,g in ((560,2.4),(1050,1.8),(2500,.9)))*2)*asr(sec,.04,sec*.35)
def organ(f,sec): return np.tanh(sum(sin(con(f*k,sec))*g for k,g in ((1,1),(2,.7),(3,.35),(4,.4),(6,.15)))*.6)*asr(sec,.008,.05)
def mill(r):
    """カザグルマー：風車がきしみ、笛の音がかけ上がり、竜巻が左右をぐるぐる回って、さわやかな和音"""
    S=st(3.3)
    for i in range(3): l=.13; f=geo(330+60*i,430+60*i,l); add(S,np.tanh(saw(f)*1.4)*asr(l,.03,.05)*.5+nz(r,l,500,2500)*asr(l,.03,.05)*.4,.17*i,.45,-.5)
    for i,n in enumerate((67,69,72,74,76,79,81)): add(S,flute(r,N(n+12),.12),.14+.075*i,.32,-.6+.2*i)
    add(S,swish(r,250,5000,.5,.85,.25),.22,1.5); S=duck(S,.71,.75); boom(r,S,.72,.8,120,2600,52)
    t=T(1.8); spin(r,S,.72,1.8,3.5+4*np.exp(-t/.5),180,2600,1.7,.65); f=520*(1+.35*np.sin(PI2*np.cumsum(3.5+4*np.exp(-t/.5))/SR)); add(S,band(sin(f)+.5*sin(f*1.5),300,3000,1)*np.exp(-t/.6),.74,.20)
    for i in range(5): add(S,modal(r,.3,[(r.uniform(300,700),1,.03),(1500,.5,.012)]),.86+.13*i,.4,(-1)**i*.8)
    for i,n in enumerate((79,81,84,88,91)): add(S,flute(r,N(n),.20),1.30+.075*i,.38,(-1)**i*.5)
    for n in (48,55,60,64,67,74): add(S,brass(r,N(n),1.2,.7,.02),1.70,.20); add(S,strings(r,N(n+12),1.2),1.70,.09)
    add(S,flute(r,N(91),1.1),1.70,.35); add(S,taiko(r,90),1.70,.8); add(S,crash(r,1.2,.4,4500),1.70,.35)
    return verb(r,S,.6,.42,220,8000)
def circus(r):
    """カーニバロン：小だいこの連打と、のび上がる笛、ばねの「びよーん」とグローブ、ラッパ、オルガンの大当たり"""
    S=st(3.2)
    for i in range(24): add(S,nz(r,.05,1200,9000)*ad(.05,.0004,.010)+kick(330,190,.01,.02,.05,2)*.5,.028*i,.14+.022*i,(-1)**i*.2)
    t=T(.58); f=geo(500,1900,.58,1.1)*(1+.02*np.sin(PI2*8*t)); add(S,(sin(f)+.12*sin(f*2))*asr(.58,.03,.03),.13,.32,.3); S=duck(S,.71,.9)
    t=T(.9); add(S,np.tanh(sin(210*(1+.55*np.exp(-t/.22)*np.sin(PI2*(17-6*t)*t)))*1.8)*np.exp(-t/.26),.72,.62,-.3); add(S,kick(430,58,.035,.24,.9,5),.76,1.5,.2); add(S,np.tanh(nz(r,.2,300,4500)*ad(.2,.0004,.022)*6),.76,1.05,.2)
    for at,f in ((1.00,415),(1.13,330)): x=saw(con(f,.11))+saw(con(f*1.5,.11)); add(S,np.tanh(sum(band(x,c*.8,c*1.25,2) for c in (700,1500,2600))*2)*asr(.11,.006,.03),at,.45,-.5)   # ラッパの「パフパフ」
    for i,(n,l) in enumerate(((72,.10),(76,.10),(79,.10),(84,.12),(79,.10),(84,.12))): add(S,organ(N(n),l),1.20+.085*i,.34,(-1)**i*.5); add(S,bell(r,N(n+12),.4,.08),1.20+.085*i,.2,-(-1)**i*.5)
    for n in (48,55,60,64,67,72,76): add(S,organ(N(n),1.1),1.74,.17); add(S,brass(r,N(n),1.1,.95,.012),1.74,.19)
    add(S,crash(r,1.3,.45),1.74,.6); add(S,taiko(r,84),1.74,.9)
    for u in r.random(20): add(S,modal(r,.3,[(r.uniform(2200,5200),1,.05)]),1.78+.8*u,.13,r.uniform(-1,1))
    return verb(r,S,.4,.38,250,9000)
def clock(r):
    """ハトドケイザー：秒針が速くなり、ハト時計が「ポッポー」、大きな鐘で時間が止まる。遅くなる秒針と、低い鐘"""
    S=st(3.6); at=0.
    for i in range(9): f=(2100,1600)[i%2]; add(S,modal(r,.1,[(f,1,.012),(f*1.9,.6,.007),(420,.5,.012)])+nz(r,.1,2500,9000)*ad(.1,.0002,.003),at,.85,(-1)**i*.4); at+=.115*.9**i
    for a,n,l in ((.16,83,.10),(.30,79,.17)): add(S,flute(r,N(n),l),a,.55,.2)
    x=gong(r,415,.42,.3,6)[::-1]; add(S,x*np.linspace(0,1,len(x))**2,.29,.55); S=duck(S,.71,1.)
    add(S,gong(r,207.6,2.6,1.1,9,.8),.72,.90); add(S,bell(r,830,1.6,.5),.72,.45,.3); add(S,kick(300,46,.05,.4,1.2,4),.72,1.2); add(S,nz(r,.05,1500,12000)*ad(.05,.0002,.01),.72,.9)
    t=T(1.5); f=1200*np.exp(-t/.5)+60; add(S,np.tanh(saw(f)+saw(f*1.01))*np.exp(-t/.4),.74,.24); add(S,each(sup(r,con(N(56),1.5),6,.02,.01),lambda x:band(x,300,3000,1))*np.exp(-t/.7),.74,.22)
    for i,a in enumerate((1.02,1.26,1.56)): f=(1300,950)[i%2]; add(S,modal(r,.3,[(f,1,.05),(f*1.5,.6,.03),(260,.7,.04)]),a,.8-.1*i,(-1)**i*.6)   # 遅くなる秒針
    for n in (44,51,56,59,63): add(S,strings(r,N(n+12),1.5,0,.5),1.72,.17); add(S,brass(r,N(n),1.4,.45,.04),1.72,.18)
    add(S,gong(r,103.8,2.,.9,9,.7),1.72,.85); add(S,taiko(r,60),1.72,.8)
    return verb(r,S,1.,.55,140,6500)
def sun(r):
    """ヒマワリオン：ライオンがほえ、光が集まって、太陽の炎が「ゴォォ」とふき出し、かがやく金管"""
    S=st(3.4); add(S,roar(r,.52,118),0,.75,-.2)
    t=T(.5); add(S,each(sup(r,geo(200,1500,.5,1.7),6,.01),lambda x:sweepf(x,.2+.7*t/.5))*np.linspace(.1,1,len(t))**1.4,.21,.35); add(S,np.stack([sweepf(r.standard_normal(len(t)),.1+.7*(t/.5)**1.5) for _ in (0,1)])*np.linspace(.1,1,len(t))**1.4,.21,.7); S=duck(S,.71,.95)
    boom(r,S,.72,1.1,90,2400,44); t=T(1.9); add(S,np.stack([sweepf(r.standard_normal(len(t)),.62*np.exp(-t/.9)+.08) for _ in (0,1)])*(1+.3*np.sin(PI2*13*t+np.sin(PI2*3*t)*2))*np.minimum(1,t/.03)*np.exp(-t/.6),.74,1.0); add(S,np.tanh(nz2(r,1.9,60,500)*3)*np.exp(-t/.5),.74,.45)
    for u in r.random(36): add(S,nz(r,.03,1800,11000)*ad(.03,.0002,.004),.8+1.3*u,r.uniform(.1,.35),r.uniform(-1,1))
    for a,l,ns in ((1.16,.13,(53,57,60,65)),(1.32,.13,(53,57,60,65)),(1.48,.18,(55,58,62,67)),(1.74,1.3,(41,53,60,65,69,72,77))): chordb(r,S,a,ns,l,.25,1.); add(S,taiko(r,80),a,.8)
    add(S,crash(r,1.6,.55),1.74,.55)
    for i in range(8): add(S,bell(r,N((89,93,96,101)[i%4]),.6,.13),1.78+.08*i,.14,(-1)**i*.8)
    return verb(r,S,.7,.44,200,7500)
def rabbit(r):
    """ツキミローバ：通信の「ピピッ」、モーターで加速して「ぴょん」とはね、5連続の体当たり、はずむ電子音"""
    S=st(3.0)
    for a,n in ((0,91),(.07,91),(.14,96)): add(S,np.tanh(sin(con(N(n),.05))*1.6)*asr(.05,.003,.015),a,.35,.3)
    t=T(.46); add(S,(saw(geo(120,900,.46,1.2))*.5+sin(geo(240,1800,.46,1.2))*.6)*np.linspace(.2,1,len(t)),.16,.34,-.3); add(S,nz(r,.46,900,6000)*np.linspace(.05,1,len(t))**2,.16,.35)
    l=.20; add(S,sin(geo(420,1700,l,.6))*asr(l,.008,.08),.52,.55); S=duck(S,.71,.7)
    for i,a in enumerate((.72,.86,1.00,1.14,1.32)):
        p=(-1)**i*.8; last=i==4; add(S,swish(r,900,11000,.18,.35,.16),a-.05,1.,-p); add(S,kick(520,(105,110,118,126,54)[i],.025,.10 if not last else .3,.8,5),a,1.0+.45*last,p*.4); add(S,np.tanh(nz(r,.2,500,7000)*ad(.2,.0003,.018)*5),a,.7+.35*last,p); add(S,np.tanh(sin(geo(N(72+4*i),N(84+4*i),.08))*1.5)*asr(.08,.003,.03),a+.03,.30,-p)
    for i,n in enumerate((76,79,83,88,91,95)): f=con(N(n),.26); x=band(saw(f)+saw(f*1.007),250,8000,1)*np.exp(-T(.26)/.08); add(S,x,1.42+.055*i,.30,(-1)**i*.6); add(S,x,1.42+.055*i+.13,.10,-(-1)**i*.8)
    for n in (40,52,59,64,68,71,76): add(S,each(sup(r,con(N(n),1.1),6,.008),lambda x:sweepf(x,.8*np.exp(-T(1.1)/.4)))*asr(1.1,.008,.3),1.76,.19)
    add(S,kick(400,62,.03,.2,.6,4),1.76,1.); add(S,crash(r,1.,.3,5000),1.76,.35)
    return verb(r,S,.5,.38,350,9000)
def vacuum(r):
    """スイコミラー：電源の「ピポ」、そうじ機の音が高まり、物が「スポポポン」と吸いこまれ、最後に「ポンッ」と満ぱい"""
    S=st(3.1)
    for a,n in ((0,76),(.09,83)): add(S,np.tanh(sin(con(N(n),.08))*1.5)*asr(.08,.003,.025),a,.42)
    t=T(.56); f=geo(90,620,.56,.8); add(S,(motor(r,f,.56,.25)*.6+sin(f*3)*.3)*np.linspace(.2,1,len(t)),.15,.55); add(S,np.stack([sweepf(r.standard_normal(len(t)),.15+.6*t/.56) for _ in (0,1)])*np.linspace(.1,1,len(t)),.15,.6); S=duck(S,.71,.6)
    add(S,kick(380,54,.045,.28,.9,4),.72,1.2); t=T(1.0); spin(r,S,.72,1.0,5+4*t,350,5200,1.7,.9); f=640*(1+.03*np.sin(PI2*7*t)); add(S,(saw(f)*.4+sin(f*2)*.4+sin(f*.5)*.5)*asr(1.0,.02,.1),.72,.30)
    for i in range(13):   # 吸いこまれる物
        a=.80+.066*i; p=(-1)**i*(.9-.05*i); q=r.uniform(900,2600); l=.075; add(S,modal(r,.1,[(q,1,.02),(q*1.7,.6,.012)]),a,.45,p); add(S,sin(geo(q*.5,q*1.5,l))*asr(l,.004,.02),a+.02,.45,p*.4)
    add(S,sin(geo(300,1500,.16))*asr(.16,.01,.02),1.56,.45); add(S,kick(700,150,.02,.08,.4,3),1.74,1.1); add(S,np.tanh(nz(r,.3,400,6000)*ad(.3,.001,.04)*4),1.74,.8)
    for n in (43,50,55,59,62,67): add(S,brass(r,N(n),1.1,.75,.015),1.76,.22)
    for i,n in enumerate((79,83,86,91)): add(S,np.tanh(sin(con(N(n),.09))*1.4)*asr(.09,.003,.03),1.80+.09*i,.30,(-1)**i*.5)
    add(S,taiko(r,90),1.76,.7)
    return verb(r,S,.4,.36,250,8000)
def flower(r):
    """ミドリノハウス：しずくが「ぽちょん」、ハープがかけ上がり、花がいっせいに「ふわっ」と開き、花びらと弦の和音"""
    S=st(3.4)
    for a,f in ((0,900),(.13,1200),(.25,1050)): add(S,sin(geo(f*.7,f*1.7,.09))*ad(.09,.003,.028),a,.65,r.uniform(-.6,.6))
    sc=(60,62,64,67,69,72,74,76,79,81,84,86,88,91)
    for i,n in enumerate(sc): add(S,pluck(N(n),1.1,.5,.8,.2),.24+.033*i,.36,-.8+.12*i)
    add(S,swish(r,700,8000,.42,.85,.25),.30,.9); S=duck(S,.71,.5); add(S,kick(260,55,.05,.36,1.1,3),.72,1.05); add(S,nz2(r,.8,700,9000)*ad(.8,.03,.14),.72,.8)
    for n in (53,60,65,69,72,76,81): add(S,strings(r,N(n),1.1,0,.8)*np.exp(-T(1.1)/.8),.72,.20); add(S,choir(r,N(n),1.1,.05),.72,.13)
    for i,n in enumerate((89,84,88,81,86,79,84,91)): add(S,bell(r,N(n),.8,.16),.80+.09*i,.30,(-1)**i*.8)
    t=T(1.3); add(S,nz2(r,1.3,900,7000)*(np.minimum(1,t/.15)*np.exp(-t/.35)),.90,.40)   # 水
    for u in r.random(26): f=r.uniform(700,2200); add(S,sin(geo(f,f*1.8,.05))*ad(.05,.003,.018),.9+1.*u,r.uniform(.08,.22),r.uniform(-.9,.9))
    for n in (48,55,60,64,67,71,76,79): add(S,strings(r,N(n),1.4,0,.75),1.68,.19); add(S,brass(r,N(n),1.2,.45,.05),1.68,.08)
    for i,n in enumerate((72,76,79,84,88,91,96)): add(S,pluck(N(n),1.2,.6,.9,.2),1.68+.035*i,.42,-.6+.2*i)
    add(S,taiko(r,96),1.68,.5)
    return verb(r,S,.9,.5,250,9000)
def lift(r):
    """エレベガント：到着の「チーン」、レールを一気に上がるうなり、長い大砲が「バシュン」と光り、夜の街のしゃれた和音"""
    S=st(3.5); add(S,bell(r,1318,1.1,.32),0,.75,.2); add(S,bell(r,1047,1.,.28),.16,.55,-.2)
    t=T(.60); f=geo(70,760,.60,1.1); add(S,(np.tanh(saw(f)*1.3)*.5+sin(f*2)*.5)*np.linspace(.15,1,len(t)),.11,.48)
    for i in range(12): add(S,modal(r,.08,[(1700,1,.010),(3100,.6,.006)])+nz(r,.08,2500,9000)*ad(.08,.0002,.004),.12+.58*(i/12)**.75,.25+.03*i,(-1)**i*.6)
    S=duck(S,.71,1.); boom(r,S,.72,1.,160,4200,42); add(S,zap(r,.6,5200,150,.13),.72,.75,.3); t=T(1.1); add(S,sin(geo(3200,180,1.1,.35))*np.exp(-t/.22),.72,.42); add(S,nz2(r,1.4,250,3500)*ad(1.4,.02,.35),.76,.55)
    for i in range(3): add(S,nz2(r,.4,400,3000)*ad(.4,.002,.05),1.00+.17*i,.40*(1-i*.28),0)   # こだま
    for i in range(7): add(S,zap(r,.05,r.uniform(1800,4800),900,.01),.95+.5*r.random(),.13,r.uniform(-1,1))
    for a,l,ns in ((1.36,.14,(50,57,60,64)),(1.58,.10,(50,57,60,64)),(1.74,1.4,(43,50,53,59,64,69))): chordb(r,S,a,ns,l,.27,.75)
    for i,n in enumerate((71,76,81,83,88)): add(S,bell(r,N(n),.9,.22),1.76+.07*i,.24,(-1)**i*.6)
    add(S,taiko(r,72),1.74,.9); add(S,crash(r,1.4,.5,5000),1.74,.32)
    return verb(r,S,.9,.48,180,7500)
def musicbox(r):
    """ツキノオルゴ：ぜんまいを巻く音、オルゴールの短いふし、月の光が大きく広がる合唱、だんだん遅くなるオルゴール"""
    S=st(3.7); box=lambda n,d=.32: modal(r,1.1,[(N(n),1,d),(N(n)*3.01,.25,d*.3),(N(n)*6.1,.10,.03)])+nz(r,1.1,3000,9000)*np.exp(-T(1.1)/.002)*.15
    for i in range(6): add(S,modal(r,.06,[(1900,1,.006),(3300,.7,.004)])+nz(r,.06,2500,9000)*ad(.06,.0002,.003),.026*i,.55,-.5)
    for i,n in enumerate((88,83,86,81,79)): add(S,box(n),.17+.105*i,.52,-.4+.2*i)
    t=T(.55); add(S,each(choir(r,N(67),.55,.3),lambda x:x)*np.linspace(0,1,len(t))**1.5,.16,.6); S=duck(S,.71,.4)
    add(S,gong(r,147,2.4,1.0,9,.8),.72,.55); add(S,kick(220,49,.06,.5,1.4,3),.72,1.15); t=T(1.6)
    for n in (50,57,62,66,69,74,78): add(S,choir(r,N(n),1.6,.03)*np.exp(-t/1.),.72,.27); add(S,strings(r,N(n+12),1.6,0,.6)*np.exp(-t/.9),.72,.10)
    add(S,np.stack([sweepf(r.standard_normal(len(t)),.55*np.exp(-t/.5)+.1) for _ in (0,1)])*np.minimum(1,t/.06)*np.exp(-t/.4),.72,.55)
    for a,n in ((.96,90),(1.10,86),(1.25,88),(1.42,81),(1.62,85),(1.88,86)): add(S,box(n,.42),a,.52,r.uniform(-.6,.6))
    for n in (43,50,55,59,62,66): add(S,strings(r,N(n+12),1.5,0,.5),1.72,.17); add(S,brass(r,N(n),1.4,.35,.06),1.72,.14)
    add(S,gong(r,98,2.,.9,9,.8),1.72,.45); add(S,taiko(r,64),1.72,.5)
    return verb(r,S,1.2,.58,200,8000)
def key(r,n,sec=1.4,g=1.):
    """ピアノの1音（ステレオ）"""
    f=N(n); t=T(sec); d=1.1*(220/f)**.45; o=[]
    for ch in (0,1):
        x=np.zeros(len(t))
        for k in range(1,int(min(22,14000/f))+1): x+=np.sin(PI2*f*k*(1+.00035*k*k)**.5*(1+(ch-.5)*.0009)*t+k)*np.sin(np.pi*k*.12)/k**.95*np.exp(-t*(1+.14*k)/d)
        o.append(x)
    x=np.stack(o); x/=np.abs(x).max()+1e-9; return (x*np.minimum(1,t/.0012)+nz(r,sec,200,2500)*np.exp(-t/.006)*.18)*g*asr(sec,.0005,.08)
def hit(r,S,at,p=0.,g=1.,f=100):  add(S,kick(480,f,.025,.11,.4,5),at,g,p*.4); add(S,np.tanh(nz(r,.2,400,5500)*ad(.2,.0003,.020)*5),at,.75*g,p)
def cut1(r,S,at,p,g=1.): add(S,swish(r,1500,13000,.17,.35,.15),at-.05,1.1*g,-p); add(S,modal(r,.5,[(2900*r.uniform(.9,1.1),1,.07),(4700,.7,.05),(7100,.4,.03)]),at,.35*g,p); hit(r,S,at,p,.75*g,130)
def coins(r,S,at,span,n,g):
    for u in r.random(n): f=r.uniform(2600,5200); add(S,modal(r,.35,[(f,1,.06),(f*1.42,.7,.05),(f*2.1,.4,.03)]),at+span*u,r.uniform(.4,1)*g,r.uniform(-.95,.95))
def flame(r,S,at,sec,g,dec=.5): t=T(sec); add(S,np.stack([sweepf(r.standard_normal(len(t)),.55*np.exp(-t/.8)+.08) for _ in (0,1)])*(1+.3*np.sin(PI2*13*t+np.sin(PI2*3*t)*2))*np.minimum(1,t/.03)*np.exp(-t/dec),at,g)
def water(r,S,at,sec,g,dec=.5): t=T(sec); add(S,nz2(r,sec,320,8500)*np.minimum(1,t/.07)*np.exp(-t/dec),at,g); bubbles(r,S,at+.1,sec*.7,30,.16*g)
def ending(r,S,at,ns,g=.24,bite=.8,sec=1.25,tf=78): chordb(r,S,at,ns,sec,g,bite); add(S,taiko(r,tf),at,.9); add(S,crash(r,1.3,.4,4500),at,.32)
def piano(r):
    """ピアノの貴婦人：けんばんを一気にかけ上がり、力強い和音、左右へ6つの連打、低い和音でしめる"""
    S=st(3.3)
    for i,n in enumerate((57,60,64,69,72,76,81,84,88,93,96)): add(S,key(r,n,.9),.058*i,.34+.02*i)
    S=duck(S,.71,.8); boom(r,S,.72,.55,200,4000,55)
    for n in (33,45,52,57,60,64,69,76): add(S,key(r,n,1.8),.72,.42)
    for i,(a,n) in enumerate(((.98,88),(1.08,86),(1.18,84),(1.28,83),(1.38,81),(1.48,80))): add(S,key(r,n,.7),a,.55); add(S,key(r,n-12,.7),a,.35); add(S,sin(geo(3600,900,.12))*asr(.12,.003,.05),a,.16,(-1)**i*.9)
    for n in (33,45,52,57,60,64,69,72,81): add(S,key(r,n,1.6),1.70,.44)
    for n in (45,57,64,69): add(S,strings(r,N(n+12),1.3),1.70,.10)
    add(S,taiko(r,70),1.70,.8); return verb(r,S,.8,.42,160,7500)
def matsuri(r):
    """祭りだいこ：小だいこの連打がせり上がり、大だいこを5連打、花火が「ドン、パラパラ」、最後に大きな一打"""
    S=st(3.2)
    for i in range(13): add(S,kick(620,290,.012,.045,.2,3)+nz(r,.2,1200,6000)*ad(.2,.0003,.012)*.7,.70*(i/13)**.8,.28+.045*i,(-1)**i*.5)
    add(S,roar(r,.22,190),.46,.38); S=duck(S,.71,.8)
    for i,a in enumerate((.72,.88,1.00,1.12,1.30)): add(S,taiko(r,(70,82,82,82,60)[i]),a,1.25 if i in (0,4) else .95,(-1)**i*.35); add(S,modal(r,.1,[(1050,1,.015),(2300,.6,.008)]),a+.06,.35,-(-1)**i*.6)
    for a,p in ((1.02,-.7),(1.38,.7)):
        add(S,np.tanh(nz(r,.5,60,900)*ad(.5,.001,.09)*5),a,.55,p)
        for u in r.random(26): add(S,nz(r,.03,2500,12000)*ad(.03,.0002,.004),a+.08+.6*u,.35*(1-u*.6),np.clip(p+r.uniform(-.5,.5),-1,1))
    for i,n in enumerate((74,77,79,81,84)): add(S,flute(r,N(n+7),.13),1.44+.06*i,.28,.3)
    add(S,taiko(r,54),1.78,1.6); chordb(r,S,1.78,(38,45,50,57),1.1,.26,.9); add(S,crash(r,1.2,.4),1.78,.4)
    return verb(r,S,.6,.40,130,7000)
def cello(r):
    """チェロの楽団員：低い弦のきざみが高まり、弓を引いて放つ3本の矢、のびる弦と重い和音"""
    S=st(3.4)
    for i,n in enumerate((45,45,48,50,52,53,56,57)): add(S,strings(r,N(n),.12,0,1.)+strings(r,N(n+12),.12,0,1.)*.6,.082*i,.30+.05*i)
    t=T(.35); add(S,saw(geo(220,520,.35))*np.linspace(0,1,len(t))**2+nz(r,.35,1200,6000)*np.linspace(0,.6,len(t)),.36,.22); S=duck(S,.71,.9)
    for i,(a,n) in enumerate(((.72,81),(.92,84),(1.12,88))): p=(-.7,.7,0)[i]; g=1. if i<2 else 1.3; add(S,pluck(N(n-24),.9,.4,1.4,.1),a,.8*g,p); add(S,swish(r,1600,13000,.25,.2,.2),a,1.2*g,-p); hit(r,S,a+.05,p,.9*g,80 if i<2 else 52); add(S,shing(r,N(n+12),.7,.2,.004),a+.05,.22*g)
    for n,g in ((57,1),(64,.9),(69,.8),(76,.7)): add(S,strings(r,N(n),.5,0,.9),1.28,.26*g)
    for n in (33,45,52,57,60,64,69,76): add(S,strings(r,N(n),1.5,0,.95),1.72,.24); add(S,brass(r,N(n),1.3,.5,.03),1.72,.12)
    add(S,taiko(r,60),1.72,1.); return verb(r,S,.9,.46,140,7000)
def bakery(r):
    """パン屋のくま：タイマーの「チチチ…チン」、石窯が「ボワッ」と開き、パンが「ポンポンポン」と飛び出す、あたたかい和音"""
    S=st(3.2)
    for i in range(6): add(S,modal(r,.05,[(2300,1,.006),(3700,.5,.004)]),.045*i,.45,-.3)
    add(S,bell(r,2093,.7,.18),.29,.6,.3); add(S,np.tanh(nz(r,.3,200,1600)*asr(.3,.04,.05)*2),.34,.35,-.3); add(S,modal(r,.3,[(180,1,.06),(420,.7,.04),(930,.4,.02)]),.52,.8); S=duck(S,.71,.8)
    boom(r,S,.72,.95,80,1800,48); flame(r,S,.73,1.6,.95,.45)
    for i,(a,n) in enumerate(((.92,60),(1.04,64),(1.16,67),(1.26,72),(1.35,76),(1.44,79))): f=N(n); p=(-1)**i*.7; add(S,sin(geo(f*.7,f*1.6,.12,.6))*ad(.12,.003,.045),a,.75,p); add(S,kick(400,160,.015,.05,.2,3),a,.6,p); add(S,modal(r,.3,[(f*2,1,.06),(f*7.8,.2,.012)]),a,.3,p)
    for n in (41,48,53,57,60,65,69): add(S,brass(r,N(n),1.2,.65,.02),1.70,.22); add(S,organ(N(n+12),1.2),1.70,.05)
    add(S,bell(r,2093,1.,.28),1.70,.35); add(S,taiko(r,80),1.70,.9); return verb(r,S,.4,.38,150,6500)
def cook(r):
    """見習いコック：包丁の「トトトト」、フライパンの「カーン」と炎の「ジュワー」、泡立て器が回り、皿がならぶ"""
    S=st(3.2)
    for i in range(12): add(S,modal(r,.08,[(720,1,.012),(1650,.6,.008)])+nz(r,.08,1500,8000)*ad(.08,.0002,.004),.052*i,.35+.03*i,-.5+.08*i)
    add(S,sin(geo(500,1500,.16))*asr(.16,.01,.04),.55,.35); S=duck(S,.71,.8)
    add(S,gong(r,520,1.2,.26,8,.8),.72,.75,-.2); boom(r,S,.72,.75,150,3000,58); flame(r,S,.74,1.5,.7,.4); add(S,nz2(r,1.3,3500,15000)*ad(1.3,.02,.30),.78,.55)
    t=T(.8); spin(r,S,.90,.8,9+4*t,1200,6500,.8,.6)
    for i in range(9): add(S,modal(r,.1,[(3100+300*(i%3),1,.02),(5200,.5,.01)]),.92+.075*i,.25,(-1)**i*.6)
    for i,(a,n) in enumerate(((1.30,84),(1.40,88),(1.50,91),(1.60,96))): add(S,modal(r,.6,[(N(n),1,.12),(N(n)*2.4,.5,.06),(N(n)*4.1,.25,.03)]),a,.45,-.7+.47*i)
    ending(r,S,1.72,(43,50,55,59,62,67,71),.22,.95); return verb(r,S,.4,.38,250,9000)
def teapot(r):
    """ティーポットのメイド：やかんの「ピィー」が高まり、熱湯がふき出し、お茶の竜がうねり、カップが「チン」"""
    S=st(3.3); t=T(.68); f=1500+1100*(t/.68)**.7; vib=1+.015*np.sin(PI2*22*t)
    add(S,(sin(f*vib)*.5+sin(f*1.26*vib)*.35+nz(r,.68,2000,9000)*.35)*np.linspace(.1,1,len(t)),.03,.42); bubbles(r,S,.05,.6,34,.30); S=duck(S,.71,.95)
    boom(r,S,.72,.85,250,5200,56); add(S,nz2(r,1.8,1200,14000)*ad(1.8,.015,.42),.72,.75); t=T(1.5); spin(r,S,.80,1.5,1.8+1.2*t,140,1500,1.7,.8)
    add(S,roar(r,.7,78)*.8,.98,.55,.4); water(r,S,1.0,1.3,.55,.4)
    for i,(a,n) in enumerate(((1.34,91),(1.44,95),(1.54,98))): add(S,bell(r,N(n),.8,.16),a,.42,(-1)**i*.7)
    ending(r,S,1.72,(38,45,50,53,57,62,65),.24,.7,1.3,72); add(S,bell(r,N(101),1.,.3),1.76,.35); return verb(r,S,.6,.44,200,8500)
def capsule(r):
    """カプセル販売機：コインが「チャリン」、ハンドルが「ガチャ、ガチャ」、金の玉が「ポーン」、大当たりのベルとファンファーレ"""
    S=st(3.3); coins(r,S,0,.08,4,.7)
    for a in (.20,.40):
        for i in range(4): add(S,modal(r,.08,[(900,1,.012),(2100,.7,.008)])+nz(r,.08,1500,8000)*ad(.08,.0002,.004),a+.028*i,.5,-.2)
        add(S,modal(r,.2,[(320,1,.03),(760,.7,.02)])+kick(260,110,.02,.05,.2,3),a+.12,.75)
    for i in range(5): add(S,sin(con(700-70*i,.03))*ad(.03,.001,.010),.56+.03*i,.45,.3)
    S=duck(S,.71,.9); boom(r,S,.72,.85,200,4000,54); add(S,sin(geo(380,1500,.32,.5))*asr(.32,.005,.2),.72,.60)
    for i in range(16): add(S,bell(r,(2637,3136)[i%2],.3,.05),.96+.042*i,.30,(-1)**i*.5)   # 当たりのベル
    for a,l,ns in ((1.02,.10,(60,64,67)),(1.14,.10,(60,64,67)),(1.26,.10,(60,64,67)),(1.40,.22,(65,69,72))): chordb(r,S,a,ns,l,.28,1.)
    ending(r,S,1.72,(48,55,60,64,67,72,76),.23,1.,1.2,84); coins(r,S,1.72,.8,16,.14); return verb(r,S,.4,.38,250,9000)
def shop(r):
    """商店の看板娘：そろばんとレジの「チーン」、金貨の連射が左右に飛び、小銭の雨、はなやかな和音"""
    S=st(3.2)
    for i in range(9): add(S,modal(r,.05,[(1500+100*(i%3),1,.008),(2900,.5,.005)]),.036*i,.42,-.5+.1*i)
    add(S,modal(r,.2,[(240,1,.03),(610,.7,.02)])+nz(r,.2,800,5000)*ad(.2,.0005,.012),.38,.8); add(S,bell(r,2349,1.,.26),.42,.7,.2); add(S,motor(r,geo(90,300,.28),.28,.4)*np.linspace(.2,1,int(.28*SR)),.43,.35); S=duck(S,.71,.7)
    for i in range(14): a=.72+.052*i; p=(-1)**i*.6; g=1.1 if i==0 else .72; hit(r,S,a,p,g,120 if i else 60); f=r.uniform(2700,4300); add(S,modal(r,.3,[(f,1,.05),(f*1.44,.6,.04)]),a,.38,p)
    coins(r,S,1.0,1.4,44,.26)
    for i,n in enumerate((72,76,79,84)): add(S,bell(r,N(n+12),.4,.10),1.46+.06*i,.30,-.5+.33*i)
    ending(r,S,1.74,(45,52,57,61,64,69,73),.23,1.,1.15,84); add(S,bell(r,2349,1.,.3),1.74,.45); return verb(r,S,.4,.36,250,9000)
def sq(f,duty=.25): p=(np.cumsum(f)/SR)%1; return np.where(p<duty,1.,-1.)*.6
def arcade(r):
    """ゲーム機：コイン投入の音、コマンド入力、7連打のたびに音が上がり、爆発、レベルアップのような電子音"""
    S=st(3.0)
    for a,n,l in ((0,83,.06),(.06,88,.20)): add(S,sq(con(N(n),l),.5)*np.exp(-T(l)/.12),a,.32)
    for i,n in enumerate((60,62,65,60,67)): add(S,sq(con(N(n+12),.04),.25)*asr(.04,.001,.01),.30+.055*i,.30,(-1)**i*.4)
    t=T(.14); add(S,sq(geo(200,1600,.14),.5)*np.linspace(.3,1,len(t)),.57,.28); S=duck(S,.71,.6)
    for i in range(7):
        a=.72+.085*i+(.03 if i==6 else 0); p=(-1)**i*.7; hit(r,S,a,p,.85 if i<6 else 1.4,115 if i<6 else 48); f=N(64+3*i); add(S,sq(geo(f*2,f*.7,.07),.25)*asr(.07,.001,.03),a,.30,-p)
    n=int(.7*SR); hold=np.repeat(r.uniform(-1,1,n//10+1),10)[:n]*np.exp(-np.arange(n)/SR/.16); add(S,hold,1.26,.55)   # 粗い爆発
    for i,m in enumerate((72,76,79,84,88,91,96)): add(S,sq(con(N(m),.075),.25)*asr(.075,.001,.02),1.42+.05*i,.24,(-1)**i*.6); add(S,sq(con(N(m),.075),.25)*asr(.075,.001,.02),1.42+.05*i+.12,.09,-(-1)**i*.8)
    for m,p in ((48,0),(60,0),(67,-.4),(72,.4),(76,-.6),(79,.6),(84,0)): add(S,sq(con(N(m),1.0),.5 if m<60 else .25)*asr(1.,.003,.5)*np.exp(-T(1.)/.6),1.80,.17,p)
    add(S,kick(420,60,.03,.2,.6,4),1.80,1.); return verb(r,S,.25,.22,350,9000)
def whale(r):
    """クジラの飛行船：クジラの長い歌、体がもち上がり、潮が高くふき上がって、虹のようなきらめきと広い和音"""
    S=st(3.6); t=T(.66); f=190*(1+.9*np.sin(np.pi*t/.66)**1.5)*(1+.012*np.sin(PI2*6*t)); add(S,(sin(f)+.5*sin(f*2)+.25*sin(f*3.01))*asr(.66,.08,.12),0,.60,-.2); add(S,motor(r,geo(40,90,.6),.6,.6)*np.linspace(.1,1,int(.6*SR)),.10,.30); S=duck(S,.71,.7)
    add(S,kick(260,42,.07,.5,1.4,4),.72,1.45); t=T(2.0); add(S,nz2(r,2.,500,12000)*np.minimum(1,t/.05)*np.exp(-t/.60)*(1+.2*np.sin(PI2*15*t)),.72,1.0); add(S,np.tanh(nz2(r,2.,90,700)*2.5)*np.exp(-t/.4),.72,.5); bubbles(r,S,1.0,1.3,50,.20)
    t=T(.8); f=330*(1+.35*np.sin(np.pi*t/.8)); add(S,(sin(f)+.4*sin(f*2))*asr(.8,.1,.3),1.0,.38,.4)
    for i,n in enumerate((74,78,81,85,86,90,93,97)): add(S,bell(r,N(n+12),.8,.18),1.20+.07*i,.26,-.8+.23*i)
    for n in (38,50,57,62,66,69,74): add(S,choir(r,N(n+12),1.5,.06),1.72,.20); add(S,brass(r,N(n),1.4,.6,.03),1.72,.18)
    add(S,taiko(r,60),1.72,.9); return verb(r,S,1.1,.52,140,8500)
def parrot(r):
    """オウムの海賊：オウムの鳴き声2回、羽ばたき、剣の一閃、宝箱が「ギィ」と開いて、宝のきらめき"""
    S=st(3.3)
    for a,f0,l in ((0,1500,.13),(.17,1750,.20)): t=T(l); f=f0*(1+.35*np.sin(np.pi*t/l))*(1+.10*np.sin(PI2*70*t)); add(S,np.tanh(sum(band(saw(f),c*.8,c*1.3,1) for c in (1600,3000,4700))*2.5)*asr(l,.01,.05),a,.52,-.3)
    for i in range(5): add(S,nz(r,.09,200,2600)*asr(.09,.02,.05),.36+.075*i,.55+.07*i,(-1)**i*.4)
    S=duck(S,.71,.85); cut1(r,S,.72,.2,1.5); boom(r,S,.74,.75,150,3200,52)
    t=T(.32); add(S,np.tanh(saw(geo(130,260,.32)*(1+.06*np.sin(PI2*19*t)))*1.5)*asr(.32,.03,.08)*.5+nz(r,.32,500,2600)*asr(.32,.05,.08)*.4,.98,.42,.4)
    coins(r,S,1.24,1.0,40,.26)
    for i,n in enumerate((79,83,86,91,95,98,103)): add(S,bell(r,N(n),.8,.17),1.28+.055*i,.32,-.7+.23*i)
    for a in (1.36,1.52): chordb(r,S,a,(50,57,62),.12,.26,.95)
    ending(r,S,1.74,(43,50,55,59,62,67,71),.23,.95,1.2,76); return verb(r,S,.5,.42,220,8500)
def pirate(r):
    """女海賊：船鐘と波、点火の「シュー」、大砲が左右から一せいに火をふき、いさましい海の金管"""
    S=st(3.4); add(S,bell(r,880,.9,.24),0,.6,-.4); add(S,bell(r,880,.9,.24),.13,.6,-.4); add(S,nz2(r,.7,250,4000)*asr(.7,.3,.2),0,.35); add(S,nz(r,.42,3500,14000)*np.linspace(.2,1,int(.42*SR)),.28,.40,.2); S=duck(S,.71,.95)
    for i,(a,p) in enumerate(((.72,0),(.86,-.8),(.95,.8),(1.07,-.5),(1.16,.5),(1.30,0))): g=(1.3,.75,.75,.7,.7,1.)[i]; add(S,kick(330,44+6*(i%3),.05,.34,1.1,5),a,1.3*g,p*.5); add(S,np.tanh(nz(r,.7,70,1800)*ad(.7,.0006,.10)*6),a,.95*g,p); add(S,nz(r,.05,1200,11000)*ad(.05,.0002,.009),a,.8*g,p)
    water(r,S,1.05,1.5,.55,.5); rocks(r,S,1.0,20,.32,250,1700)
    for a,l,ns in ((1.42,.10,(50,57,62)),(1.54,.10,(50,57,62)),(1.74,1.3,(38,50,57,62,65,69,74))): chordb(r,S,a,ns,l,.27,1.); add(S,taiko(r,70),a,.85)
    add(S,crash(r,1.5,.5),1.74,.42); return verb(r,S,.8,.46,120,5500)
def iron(r):
    """アイロンの会社員：目ざまし時計の「ピピピ」、大きなため息、アイロンが「ジュゥーッ」、ハンコのような一打"""
    S=st(3.0)
    for i in range(4): add(S,np.tanh(sin(con(2093,.045))*1.6)*asr(.045,.002,.01),.07*i,.36,.3)
    t=T(.34); add(S,nz(r,.34,300,2200)*np.sin(np.pi*t/.34)**1.3,.32,.50,-.2); add(S,swish(r,180,2200,.3,.9,.2),.42,1.3); S=duck(S,.71,.85)
    add(S,kick(300,40,.055,.42,1.2,6),.72,1.6); add(S,gong(r,170,1.,.20,8,.7),.72,.50); add(S,nz(r,.06,800,10000)*ad(.06,.0002,.012),.72,1.); t=T(1.6)
    add(S,nz2(r,1.6,2600,16000)*np.minimum(1,t/.02)*np.exp(-t/.48)*(1+.15*np.sin(PI2*24*t)),.74,1.05); add(S,nz2(r,1.6,500,2600)*np.exp(-t/.35),.74,.4)
    for i in range(3): add(S,nz2(r,.25,1500,12000)*ad(.25,.01,.05),1.18+.13*i,.6-.1*i,0)
    add(S,kick(420,90,.02,.10,.4,5),1.62,1.1); add(S,modal(r,.3,[(310,1,.04),(820,.6,.02)]),1.62,.8)
    chordb(r,S,1.76,(41,48,53,57,60,65),1.1,.24,.7); add(S,bell(r,2093,.8,.22),1.76,.3); add(S,taiko(r,74),1.76,.9); return verb(r,S,.4,.36,150,7000)
def fire(r):
    """消防士：サイレンが上がり、鐘が「カンカン」、太い水が「ドバァーッ」とふき出して、炎が消え、力強い金管"""
    S=st(3.3); t=T(.68); f=520*(1+.75*np.sin(np.pi*.5*t/.68)); add(S,np.tanh((saw(f)*.5+sin(f))*1.3)*asr(.68,.05,.04),0,.36,-.2)
    for a in (.10,.22,.34,.46): add(S,bell(r,1245,.4,.09),a,.45,.5)
    add(S,modal(r,.2,[(260,1,.03),(700,.6,.02)]),.58,.7); S=duck(S,.71,.85); boom(r,S,.72,.95,120,2600,46); t=T(2.)
    x=nz2(r,2.,280,9500)*np.minimum(1,t/.025)*np.where(t<.75,1,np.exp(-(t-.75)/.3))*(1+.18*np.sin(PI2*21*t)); add(S,x,.73,1.05); add(S,np.tanh(nz2(r,2.,60,380)*3)*np.where(t<.7,1,np.exp(-(t-.7)/.2)),.73,.40); add(S,nz2(r,1.,4500,16000)*ad(1.,.08,.25),1.2,.5)
    for a,l,ns in ((1.22,.11,(55,60,64)),(1.36,.11,(55,60,64)),(1.50,.16,(57,62,65)),(1.74,1.25,(43,50,55,60,64,67,72))): chordb(r,S,a,ns,l,.28,1.); add(S,taiko(r,78),a,.8)
    add(S,crash(r,1.3,.4),1.74,.35); return verb(r,S,.5,.42,160,7500)
def otter(r):
    """洗たく屋のラッコ：洗たく板を「ゴシゴシ」、水がぐるぐる回って飛び出し、シャボン玉がはじけ、「ピカッ」と仕上がる"""
    S=st(3.1)
    for i in range(5): l=.10; add(S,nz(r,l,700,5000)*(.5+.5*np.sign(np.sin(PI2*(55+8*i)*T(l))))*asr(l,.01,.03),.115*i,.45+.05*i,(-1)**i*.4)
    bubbles(r,S,.05,.6,30,.32); S=duck(S,.71,.6); add(S,kick(320,52,.05,.32,1.,4),.72,1.25); t=T(1.5); spin(r,S,.72,1.5,4.5+0*t,260,5200,1.8,.7); water(r,S,.74,1.4,.6,.45)
    for i in range(5): a=.72+.15*i; add(S,kick(240,80,.03,.09,.3,3),a+.06,.65,(-1)**i*.6); add(S,sin(geo(300,650,.11))*asr(.11,.01,.05),a+.02,.35,-(-1)**i*.6)
    for u in r.random(24): f=r.uniform(900,2600); add(S,sin(geo(f,f*1.6,.03))*ad(.03,.001,.010),1.15+.9*u,r.uniform(.2,.45),r.uniform(-1,1))
    for i,n in enumerate((84,88,91,96)): add(S,modal(r,.5,[(N(n),1,.10),(N(n)*3.9,.25,.02)]),1.48+.06*i,.42,-.6+.4*i)
    add(S,shing(r,3100,1.,.28,.004),1.74,.28); ending(r,S,1.74,(48,55,60,64,67,72),.21,.75,1.1,92); return verb(r,S,.4,.38,280,9000)
def carpenter(r):
    """大工の老人：のこぎり2回、木づちが「カン、カン」、柱が「ズドン」とはまり、家が組み上がる音、和だいこと笛"""
    S=st(3.3)
    for i in range(2): l=.15; t=T(l); add(S,nz(r,l,900,6500)*(.4+.6*np.abs(np.sin(PI2*60*t)))*asr(l,.03,.04),.19*i,.55,-.4)
    wood=lambda f,g: (modal(r,.35,[(f,1,.05),(f*2.4,.7,.03),(f*4.3,.4,.015)])+nz(r,.35,800,7000)*ad(.35,.0003,.008)*.6+kick(f*1.4,f*.6,.015,.05,.35,3)*.6)*g
    for a,g in ((.40,.7),(.55,.95)): add(S,wood(520,g),a,.9,.3)
    S=duck(S,.71,.8); boom(r,S,.72,1.05,70,1500,42); add(S,wood(190,1.),.72,1.3); rocks(r,S,.8,18,.3,300,2200)
    for i,(a,f) in enumerate(((.98,420),(1.10,480),(1.22,540),(1.34,640))): add(S,wood(f,1.),a,.95,(-1)**i*.6); add(S,kick(300,95,.02,.08,.3,4),a,.6)
    for i,n in enumerate((74,76,79,81,86)): add(S,flute(r,N(n+12),.12),1.42+.06*i,.26,.4)
    for n in (38,45,50,57,62,69): add(S,brass(r,N(n),1.25,.75,.02),1.74,.22)
    add(S,taiko(r,56),1.74,1.4); add(S,modal(r,.3,[(1500,1,.03),(3200,.5,.012)]),1.78,.5); return verb(r,S,.6,.40,130,6000)
def tanuki(r):
    """タヌキの両替商：おなかを「ポン、ポン」、金庫のダイヤルが「カチカチ」、とびらが開いて小判がざくざく、つづみと和音"""
    S=st(3.3); pon=lambda f: sin(f*(1+.35*np.exp(-T(.5)/.03)))*np.exp(-T(.5)/.13)+kick(f*2.4,f,.015,.06,.5,2)*.5
    for a,f in ((0,150),(.20,190)): add(S,pon(f),a,.95,-.1)
    for i in range(6): add(S,modal(r,.05,[(2600,1,.005),(4200,.6,.004)]),.36+.045*i,.5,.4)
    add(S,modal(r,.3,[(210,1,.05),(530,.8,.04),(1170,.5,.02)]),.62,.8); S=duck(S,.71,.8); add(S,kick(300,46,.05,.36,1.1,5),.72,1.4); add(S,gong(r,233,1.6,.40,9,.7),.72,.55); add(S,nz(r,.06,1500,13000)*ad(.06,.0002,.01),.72,.8)
    coins(r,S,.76,1.5,80,.30); t=T(1.4); add(S,nz2(r,1.4,3500,13000)*np.minimum(1,t/.05)*np.exp(-t/.45),.76,.40)
    for i,n in enumerate((69,72,74,76,79,81,84)): add(S,pluck(N(n),.9,.35,1.2,.09),1.12+.06*i,.42,-.6+.2*i)
    add(S,pon(170),1.58,.8,-.4); chordb(r,S,1.76,(45,52,57,60,64,69),1.2,.23,.85); add(S,taiko(r,72),1.76,1.); coins(r,S,1.8,.6,14,.2); return verb(r,S,.5,.40,180,8500)
def sumo(r):
    """力士の道路工事：拍子木が「カン、カン」、ローラー車のうなり、張り手が「ドスン」、しこを踏んで地面がゆれ、和だいこ"""
    S=st(3.3); ki=lambda: modal(r,.3,[(1750,1,.03),(2620,.8,.022),(4300,.4,.01)])
    for a in (0,.13,.23): add(S,ki(),a,.75,.2)
    t=T(.55); add(S,motor(r,geo(40,120,.55),.55,1.)*np.linspace(.2,1,len(t)),.16,.55); add(S,swish(r,150,2200,.3,.9,.2),.42,1.3); S=duck(S,.71,.95); boom(r,S,.72,1.3,55,1500,38); add(S,np.tanh(nz(r,.12,600,8000)*ad(.12,.0002,.015)*5),.72,1.1)
    add(S,nz2(r,1.,3500,13000)*ad(1.,.05,.18),.80,.32)
    for a,p in ((1.06,-.6),(1.32,.6)): add(S,kick(240,40,.06,.40,1.1,6),a,1.25,p*.5); add(S,np.tanh(nz(r,.5,45,700)*ad(.5,.001,.10)*5),a,.8,p); rocks(r,S,a+.03,9,.3,120,900)
    add(S,ki(),1.54,.6,-.3); add(S,ki(),1.62,.6,.3); chordb(r,S,1.76,(33,40,45,52,57),1.2,.30,.9); add(S,taiko(r,52),1.76,1.5); return verb(r,S,.6,.40,100,4500)
def cafe(r):
    """カフェの少女：ドアのベル、コーヒーの機械が「シュゴー」、ミルクがくるりと回り、朝のピアノと小鳥"""
    S=st(3.3)
    for a,n in ((0,96),(.07,100),(.15,96)): add(S,bell(r,N(n),.7,.16),a,.42,-.4)
    t=T(.46); add(S,(nz(r,.46,1500,10000)*.7+nz(r,.46,150,700)*.5)*np.linspace(.2,1,len(t))*(1+.3*np.sin(PI2*30*t)),.24,.55,.3); S=duck(S,.71,.5); add(S,kick(260,58,.05,.30,1.,3),.72,1.1); t=T(1.2); spin(r,S,.72,1.2,2.6+0*t,500,4200,1.0,.5); water(r,S,.74,1.,.35,.3)
    for a,ns in ((.72,(53,60,64,69,72)),(1.02,(55,62,65,71,74)),(1.32,(57,64,67,72,76))):
        for i,n in enumerate(ns): add(S,key(r,n,1.),a+.02*i,.34)
    for i,n in enumerate((84,88,91,93,96)): add(S,key(r,n,.8),1.40+.06*i,.34)
    for a,f in ((1.10,3400),(1.20,3900),(1.52,3600),(1.60,4200)): add(S,sin(geo(f,f*1.25,.05))*asr(.05,.005,.02),a,.20,.8)   # 小鳥
    for n in (41,53,57,60,64,67,72,76): add(S,key(r,n,1.5),1.74,.33); add(S,strings(r,N(n+12),1.2,0,.5),1.74,.06)
    add(S,bell(r,N(100),1.,.28),1.78,.32); add(S,taiko(r,96),1.74,.5); return verb(r,S,.5,.38,250,9000)
def witch(r):
    """魔女：ふしぎな音がらせんに上がり、魔力が集まって、光の玉が「ドォン」、星がこぼれ、ひろがる合唱"""
    S=st(3.4)
    for i in range(12): f=N(64+(0,3,6,10,12,15,18,22,24,27,30,34)[i]); add(S,modal(r,.7,[(f,1,.12),(f*2.005,.4,.08),(f*3.98,.15,.03)]),.05*i,.34,np.sin(i*1.1)*.8)
    t=T(.5); add(S,each(sup(r,geo(150,1200,.5,1.5),7,.015,.01),lambda x:sweepf(x,.1+.8*t/.5))*np.linspace(.05,1,len(t))**1.5,.21,.5); S=duck(S,.71,1.); boom(r,S,.72,1.15,80,3000,40); t=T(1.3); f=900*np.exp(-t/.35)+80; add(S,np.stack([np.tanh(saw(f*q)*1.4) for q in (1,1.012)])*np.exp(-t/.4),.72,.42); add(S,crash(r,1.5,.4,3500),.72,.45)
    for u in r.random(34): f=r.uniform(2200,7000); add(S,modal(r,.3,[(f,1,.05),(f*1.5,.4,.03)]),.9+1.5*u,r.uniform(.07,.2),r.uniform(-1,1))
    for i,n in enumerate((88,92,95,99,95,100)): add(S,bell(r,N(n),.7,.15),1.14+.08*i,.26,(-1)**i*.7)
    for n in (40,52,56,59,64,68,71): add(S,choir(r,N(n+12),1.5,.05),1.70,.22); add(S,brass(r,N(n),1.3,.6,.03),1.70,.15)
    add(S,taiko(r,64),1.70,1.); return verb(r,S,1.,.54,200,9000)
def princess(r):
    """姫騎士：ラッパの合図、剣をぬく音、彗星が落ちてきて一太刀「ザンッ」、星のきらめきと気高い和音"""
    S=st(3.4)
    for a,l,n in ((0,.08,62),(.09,.08,62),(.18,.22,69)): add(S,brass(r,N(n),l,1.,.010),a,.42); add(S,brass(r,N(n+5 if n==62 else n+4),l,1.,.010),a,.26)
    add(S,lead(shing(r,2500,.7,.16,.004)),.34,.30); t=T(.36); add(S,sin(geo(4200,700,.36,.8))*np.linspace(.1,1,len(t)),.35,.30); S=duck(S,.71,.9)
    cut1(r,S,.72,0,1.7); boom(r,S,.73,.95,130,3600,46); add(S,shing(r,1850,1.4,.40,.006),.74,.32); t=T(1.2); add(S,np.stack([sweepf(r.standard_normal(len(t)),.7*np.exp(-t/.35)+.1) for _ in (0,1)])*np.exp(-t/.35),.74,.7)
    for i,n in enumerate((86,90,93,98,93,90,98,102)): add(S,bell(r,N(n),.7,.15),1.00+.07*i,.27,(-1)**i*.75)
    for a,l,ns in ((1.38,.12,(57,62,66)),(1.52,.12,(57,62,66)),(1.72,1.35,(38,50,57,62,66,69,74,78))): chordb(r,S,a,ns,l,.25,1.); add(S,taiko(r,82),a,.8)
    add(S,crash(r,1.4,.5),1.72,.42); return verb(r,S,.8,.46,220,8500)
def saint(r):
    """聖女：小さな鐘が3つ、祈りの声が高まり、巨大な鐘が「ゴォーン」と鳴りひびき、光の羽根と合唱"""
    S=st(3.8)
    for a,n in ((0,91),(.16,95),(.32,98)): add(S,bell(r,N(n),1.,.24),a,.55,-.4+.4*a/.16)
    for n in (67,74): add(S,choir(r,N(n),.62,.3)*np.linspace(0,1,int(.62*SR)),.09,.5)
    S=duck(S,.71,.8); add(S,gong(r,196,3.,1.2,9,.55),.72,1.0); add(S,bell(r,392,2.4,.8),.72,.55); add(S,bell(r,784,1.8,.5),.72,.32,.3); add(S,kick(200,49,.05,.45,1.3,3),.72,1.05); t=T(1.8)
    for n in (55,62,67,71,74,79): add(S,choir(r,N(n),1.8,.05)*np.exp(-t/1.1),.74,.25)
    for i,n in enumerate((91,95,98,103,98,95,91,98,103,107)): add(S,bell(r,N(n),.8,.18),.98+.075*i,.20,(-1)**i*.8)
    add(S,gong(r,147,2.4,1.1,9,.55),1.70,.75); 
    for n in (43,55,59,62,67,71,79): add(S,choir(r,N(n+12 if n<55 else n),1.6,.05),1.70,.22); add(S,strings(r,N(n+12),1.5,0,.6),1.70,.09)
    return verb(r,S,1.4,.60,170,8500)
def ninja(r):
    """ネコ耳のしのび：「ニャッ」と短い声、けむりの「ボフッ」、影が左右から6連続で切りつけ、月夜のことと一打"""
    S=st(3.1); t=T(.15); f=700*(1+.55*np.sin(np.pi*t/.15)); add(S,np.tanh(sum(band(saw(f),c*.8,c*1.25,1)*g for c,g in ((1100,1.5),(2400,1.2)))*2)*asr(.15,.02,.05),0,.45,.2)
    add(S,nz(r,.4,200,3000)*ad(.4,.004,.06),.22,.95); add(S,kick(240,80,.03,.09,.4,3),.22,.7)
    for i in range(4): add(S,nz(r,.05,1200,5000)*asr(.05,.01,.03),.42+.06*i,.4,(-1)**i*.7)
    S=duck(S,.71,.7)
    for i,a in enumerate((.72,.82,.92,1.02,1.12,1.28)): cut1(r,S,a,(-1)**i*.85,.85 if i<5 else 1.4)
    add(S,kick(360,48,.045,.3,1.,5),1.31,1.2); add(S,nz2(r,.6,180,2600)*ad(.6,.006,.10),1.36,.6)
    for i,n in enumerate((69,70,74,76,81,82,86)): add(S,pluck(N(n),1.,.4,1.3,.09),1.42+.045*i,.45,-.6+.2*i)
    for n in (45,52,57,64,69): add(S,pluck(N(n),1.4,.7,1.2,.12),1.78,.45); add(S,brass(r,N(n),1.1,.5,.02),1.78,.14)
    add(S,taiko(r,70),1.78,1.2); return verb(r,S,.6,.42,200,8500)
def knight(r):
    """鉄の騎士：よろいの重い足音、ハンマーをふり上げ、城門が「ドガァン」とくだけ、石がくずれ、戦の金管"""
    S=st(3.4)
    for i,a in enumerate((0,.20,.40)): add(S,kick(200,55,.03,.12,.4,4),a,.8+.1*i); add(S,modal(r,.4,[(410,1,.05),(930,.8,.04),(1770,.6,.03),(3100,.4,.02)])+nz(r,.4,1500,7000)*ad(.4,.001,.02)*.5,a+.02,.50,(-1)**i*.3)
    add(S,swish(r,140,2000,.36,.9,.2),.36,1.6); add(S,roar(r,.26,120),.44,.36); S=duck(S,.71,1.); boom(r,S,.72,1.4,60,1900,38); add(S,gong(r,155,1.6,.42,9,.7),.72,.70); add(S,gong(r,311,1.,.2,8),.72,.4)
    for i,a in enumerate((.90,1.02,1.15)): p=(-1)**i*.7; f=r.uniform(120,260); add(S,modal(r,.4,[(f,1,.06),(f*2.3,.7,.04),(f*4.4,.4,.02)]),a,.8,p); add(S,np.tanh(nz(r,.3,150,2500)*ad(.3,.0005,.04)*4),a,.65,p)
    rocks(r,S,.82,60,.44,130,1100); add(S,np.tanh(nz2(r,1.4,40,300)*2.5)*np.exp(-T(1.4)/.45),.76,.5)
    for a,l,ns in ((1.40,.13,(43,50,55)),(1.56,.13,(43,50,55)),(1.76,1.3,(31,43,50,55,58,62))): chordb(r,S,a,ns,l,.30,1.); add(S,taiko(r,60),a,1.)
    return verb(r,S,.8,.44,110,4800)
def hunter(r):
    """森の狩人：小鳥と葉ずれ、弓をギリギリと引き、「ビュン」と放って、光の矢が雨のように降り、角笛の和音"""
    S=st(3.3)
    for a,f in ((0,3000),(.09,3600),(.18,3200)): add(S,sin(geo(f,f*1.3,.06))*asr(.06,.006,.02),a,.32,.6)
    t=T(.40); add(S,(np.tanh(saw(geo(95,190,.4))*1.5)*(.4+.6*np.abs(np.sin(PI2*21*t)))*.5+nz(r,.4,600,3500)*.25)*np.linspace(.3,1,len(t)),.28,.45,-.3); S=duck(S,.71,.9)
    add(S,pluck(196,.9,.25,1.4,.1),.72,.95); add(S,swish(r,1200,13000,.3,.15,.2),.72,1.5); hit(r,S,.74,0,1.1,55)
    for i in range(20): a=.90+.040*i; p=r.uniform(-1,1); add(S,sin(geo(4800,1500,.07))*asr(.07,.003,.03),a-.05,.13,p); add(S,modal(r,.2,[(r.uniform(500,1200),1,.025),(2400,.5,.012)])+nz(r,.2,900,8000)*ad(.2,.0003,.012)*.8,a,.55,p); add(S,kick(320,120,.015,.05,.2,3),a,.4,p*.4)
    add(S,nz2(r,1.2,2000,9000)*asr(1.2,.3,.5),1.0,.20)
    for i,n in enumerate((74,78,81,86)): add(S,pluck(N(n),.9,.4,1.,.15),1.50+.05*i,.36,-.5+.33*i)
    for n in (38,45,50,57,62,66,69): add(S,brass(r,N(n),1.3,.55,.04),1.74,.24)
    add(S,taiko(r,72),1.74,1.); add(S,flute(r,N(86),1.1),1.74,.2); return verb(r,S,.8,.46,200,8000)
ALL = ((0, buriki), (21, amagasa), (22, tsubame), (23, todai), (20, hajimari), (14, suisho), (1, drill), (2, crane), (3, reaper), (4, dynamo), (5, booster),
       (6, shark), (7, penguin), (8, plow), (9, icicle), (10, kitsune), (11, trolley), (12, mushroom), (13, furnace), (15, stone),
       (16, mill), (17, circus), (18, clock), (19, sun), (30, rabbit), (31, vacuum), (32, flower), (33, lift), (34, musicbox),
       (35, piano), (36, matsuri), (37, cello), (38, bakery), (39, cook), (40, teapot), (41, capsule), (42, shop), (43, arcade), (44, whale), (45, parrot), (46, pirate), (47, iron), (48, fire), (49, otter), (50, carpenter), (51, tanuki), (52, sumo), (53, cafe), (24, witch), (25, princess), (26, saint), (27, ninja), (28, knight), (29, hunter))   # 前の音が変わらないように、うしろへ足す
if __name__ == '__main__':
    out = ROOT / 'assets/cut'; tot = 0
    for i, (n, fn) in enumerate(ALL):
        if not (out / f'cut_{n}.webp').exists(): continue   # 絵が来てから
        y = master(fn(np.random.default_rng(300 + i)), LEN[fn.__name__]); f = out / f'se_{n}.ogg'; pcm = np.concatenate([y, st(.02)], 1).T.astype(np.float32).tobytes()
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libopus', '-b:a', '112k', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags', '+bitexact', str(f)], input=pcm, check=True); tot += f.stat().st_size
        print(n, fn.__doc__.split('：')[0], f'{y.shape[1] / SR:.2f}秒 山{np.abs(y).max():.2f} 大きさ{loud(y.mean(0)):.1f}dB')
    print(f'{len(ALL)}本 {tot // 1024}KB')
