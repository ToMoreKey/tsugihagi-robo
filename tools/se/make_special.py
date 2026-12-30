#!/usr/bin/env python3
"""必殺の全画面の絵に合わせる、ロボごとの専用音を作る。numpy と ffmpeg が要る（作るときだけ）。録音や外部の音源は使わず、すべて計算で作る。

使い方: python3 tools/se/make_special.py   → assets/se_cut.ogg（ステレオ。1本につないだもの）と assets/se_cut.json（系列: [はじまり（秒）, 長さ（秒）]）
  絵は1.05秒。最初の一撃を0.45秒、最後の決めの音を遅くても1.1秒ごろに置き、絵が終わったら引いて、攻撃の音にゆずる。
  譜面の時こくは、もとの長い版（3〜3.7秒）のもの。add が K 倍に詰める
"""
import json, subprocess
import numpy as np
from make_se import ROOT, SR, T, band, loud
PI2=2*np.pi
K,HIT=.62,.71   # K=間の詰めかた。HIT=もとの譜面で、決めの音が鳴る時こく
LEN={'buriki':1.6,'amagasa':1.75,'tsubame':1.6,'todai':1.8,'hajimari':1.9,'suisho':1.75,'drill':1.7,'crane':1.8,'reaper':1.7,'dynamo':1.75,'booster':1.8}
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
ALL = ((0, buriki), (21, amagasa), (22, tsubame), (23, todai), (20, hajimari), (14, suisho), (1, drill), (2, crane), (3, reaper), (4, dynamo), (5, booster))   # 前の音が変わらないように、うしろへ足す
if __name__ == '__main__':
    pcm, table, at = [st(.05)], {}, .05
    for i, (n, fn) in enumerate(ALL):
        y = master(fn(np.random.default_rng(300 + i)), LEN[fn.__name__]); table[n] = [round(at, 4), round(y.shape[1] / SR, 4)]; pcm += [y, st(.08)]; at += y.shape[1] / SR + .08
        print(n, fn.__doc__.split('：')[0], f'{y.shape[1] / SR:.2f}秒 山{np.abs(y).max():.2f} 大きさ{loud(y.mean(0)):.1f}dB')
    out = ROOT / 'assets/se_cut.ogg'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libopus', '-b:a', '112k', '-map_metadata', '-1', str(out)], input=np.concatenate(pcm, 1).T.astype(np.float32).tobytes(), check=True)
    (ROOT / 'assets/se_cut.json').write_text(json.dumps({'file': 'assets/se_cut.ogg', 'at': table}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8', newline='\n'); print(f'{at:.1f}秒 {out.stat().st_size // 1024}KB')
