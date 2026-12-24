"""画像生成AI（Gemini）で作った素材シートから、ロボの5つの部位を作る。
使い方：python3 tools/art/ai_robots.py（全部。3分ほど）／ python3 tools/art/ai_robots.py 4 20 mob（番号のロボとザコだけ）
tools/art/ai_src/robo_番号.jpg の緑を抜いて部位に分け、assets/parts/ と assets/art.json に書く。
つなぎ目の位置は src/js/34_collab.js の「AI素材のロボ」の行に写す。そのあと python3 tools/build.py。
R3 の L＝部位の絵、A＝その絵の中のつなぎ目、S＝胴体の側の受ける所、U＝部位ごとの大きさ、tilt＝みぎうでの傾き。
back は、スカートの奥など、脚のうしろに見える布。
"""
import json, math, re, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw

ONLY = {int(v) for v in sys.argv[1:] if v.isdigit()}; ALL = len(sys.argv) == 1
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
def spear():   # みぎうでだけ、別の絵（かさの槍）。ほかの部位と同じ縮尺に半分にし、青い装甲を青緑にそろえる
    k = cutm(key(SRC / 'robo_21_armR.jpg'), 1 - mask([(284, 215), (310, 215), (310, 275), (276, 275)])); h = cv2.cvtColor(k[..., :3], cv2.COLOR_RGB2HSV); b = (h[..., 0] > 100) & (h[..., 0] < 118) & (h[..., 1] > 70); h[..., 0] = np.where(b, 90, h[..., 0]); k[..., :3] = cv2.cvtColor(h, cv2.COLOR_HSV2RGB)
    o = Image.new('RGBA', SZ); o.paste(Image.fromarray(k).resize((576, 432), Image.LANCZOS)); return np.array(o)
L['armR'] = spear(); A['armR'] = (114, 113)
R3[21]=dict(L=L,A=A,S=S,U=dict(armR=.18),tilt=-10,foot=838,walk=903)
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
# ---- ここから下は、部位を自動で見分ける（左上=頭、中央=胴体、右上=ひだりうで、左下=みぎうで、右下=脚）
SPOT = dict(head=(230, 220), body=(600, 290), armL=(950, 220), armR=(270, 640), legs=(900, 640))
def raw_of(p): a = np.array(Image.open(p).convert('RGB')).astype(np.float32); return a, np.median(a[:12].reshape(-1, 3), 0)
def solid(a, bg, c, ex):   # 緑や黄緑の装甲が透けないように、背景から3px以上はなれた所は不透明にする。ex＝半透明のまま残す所
    b = (np.linalg.norm(a - bg, axis=2) < 24).astype(np.uint8); k, l, st, _ = cv2.connectedComponentsWithStats(b); b = np.isin(l, [i for i in range(1, k) if st[i, 4] > 25]).astype(np.uint8)
    far = (cv2.dilate(b, np.ones((7, 7), np.uint8)) == 0) & ((mask(*ex) < .5) if ex else True); return np.where(far[..., None], np.dstack([a, np.full(a.shape[:2], 255)]).astype(np.uint8), c)
def mist(a, bg, c, ps):   # 風や残像：背景に白を混ぜた色の所を、半透明の白にする
    v = 255 - bg; q = a - bg; t = (q @ v) / (v @ v); far = np.linalg.norm(q - t[..., None] * v, axis=2); m = (far < 16) & (t < .8) & (mask(*ps) > .5)
    return np.where(m[..., None], np.dstack([np.full(a.shape, 255), np.clip((t - .03) * 255, 0, 255)]).astype(np.uint8), c)
def behind(o, gap, stub, ymax):   # 部位から gap の所を切り出して、うしろの層にする。stub（股の下の軸や首）は、まわりの色でうめる
    g = mask(*gap); st = mask(*stub); bk = cutm(o, g); f = (g > .5) & (st > .4) & (np.mgrid[:864, :1152][0] < ymax); im = cv2.inpaint(bk[..., :3], f.astype(np.uint8) * 255, 7, cv2.INPAINT_TELEA)
    bk[..., :3] = np.where(f[..., None], im, bk[..., :3]); bk[..., 3] = np.where(f, 255, (bk[..., 3] * (1 - st)).astype(np.uint8)); return clean(cutm(o, 1 - g)), clean(bk)
def parts(n, no={}):   # no＝部位ごとの、消す所（首の軸、肩の軸など）。離れた火花などは、いちばん近い部位に付ける
    no = dict(no); c = key(SRC / f'robo_{n:02d}.jpg')
    if 'solid' in no: c = solid(*raw_of(SRC / f'robo_{n:02d}.jpg'), c, no.pop('solid'))
    if 'mist' in no: c = mist(*raw_of(SRC / f'robo_{n:02d}.jpg'), c, no.pop('mist'))
    if 'spark' in no:   # 火花：背景より明るい分だけを、光として取り出す
        a = np.array(Image.open(SRC / f'robo_{n:02d}.jpg').convert('RGB')).astype(np.float32); bg = np.median(a[:12].reshape(-1, 3), 0); f = np.clip(a - bg - 8, 0, None); al = np.clip((f / (247 - bg)).max(2), 0, 1); f = np.clip((a - bg) / np.maximum(al, .04)[..., None] + bg, 0, 255); al = al * np.clip((1148 - np.mgrid[:864, :1152][1]) / 60, 0, 1)
        c = np.where(mask(*no.pop('spark'))[..., None] > .5, np.dstack([f, al * 255]).astype(np.uint8), c)
    c = cutm(c, 1 - mask(*no.pop('cut', [])))   # cut＝くっついた部位を先に切りはなす所
    m = (c[..., 3] > 30).astype(np.uint8); k, l, st, ce = cv2.connectedComponentsWithStats(cv2.dilate(m, np.ones((5, 5), np.uint8)))
    big5 = sorted(range(1, k), key=lambda i: -st[i, 4])[:5]; own = {}; o = {}
    for name, (x, y) in SPOT.items(): i = min(big5, key=lambda i: (st[i, 0] + st[i, 2] / 2 - x) ** 2 + (st[i, 1] + st[i, 3] / 2 - y) ** 2); assert i not in own, (n, name); own[i] = name
    ds = {i: cv2.distanceTransform((l != i).astype(np.uint8), cv2.DIST_L2, 5) for i in big5}
    for i in range(1, k):
        if i not in own and st[i, 4] > 40: ys, xs = np.nonzero(l == i); own[i] = own[min(big5, key=lambda b: ds[b][ys, xs].min())]
    for name in SPOT: o[name] = cutm(c, np.isin(l, [i for i in own if own[i] == name]).astype(np.float32))
    for name, ps in no.items(): o[name] = cutm(o[name], 1 - mask(*ps))
    return o
def box(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def add(n, no, A, S, U, G={}, P={}, back=None, hair=None, **kw):   # G＝光る所 [x, y, 半径, 色, 速さ]、P＝けむりの出る所
    if not ALL and n not in ONLY: return
    L = parts(n, no); A = dict(A); S = dict(S, body=A['body'], legs=A['body']); U = dict(U)
    if back: L['body'], L['back'] = behind(L['body'], *back); A['back'] = S['back'] = A['body']; U.setdefault('back', U.get('body', .185))
    if hair: front, neck, stub = hair; L['hair'] = behind(L['head'], [box(0, 0, 500, 500)], [stub], 500)[1]; L['head'] = clean(cutm(L['head'], np.maximum(mask(front), mask(neck)))); A['hair'] = A['head']; S['hair'] = S['head']; U['hair'] = U.get('head', .185)
    R3[n] = dict(L={k: L[k] for k in ('hair', 'back', 'armL', 'legs', 'body', 'head', 'armR') if k in L}, A=A, S=S, U=U, G=G, P=P, **kw)
R3[1]['G'] = dict(body=(662, 278, 20, '255,90,60', 3), head=(316, 109, 16, '255,240,170', 2)); R3[1]['P'] = dict(body=(466, 68))
add(0, dict(head=[box(140, 378, 310, 430)], armR=[[(238, 526), (275, 526), (275, 570), (240, 566)]]),
    dict(body=(588, 478), legs=(908, 478), head=(222, 378), armR=(193, 535), armL=(822, 185)), dict(head=(593, 166), armR=(490, 238), armL=(700, 218)),
    dict(head=.135, armR=.15, armL=.155, legs=.16, body=.155), tilt=8, foot=831, walk=905, hips=(955, 838))
add(23, dict(head=[box(200, 284, 320, 330), [(215, 252), (243, 257), (250, 285), (215, 285)], box(281, 262, 298, 290)],
             body=[[(597, 388), (625, 393), (625, 480), (555, 480), (558, 434), (579, 435), (592, 402)], [(625, 402), (650, 402), (668, 395), (693, 385), (694, 395), (694, 480), (625, 480)]]),
    dict(body=(632, 375), legs=(903, 392), head=(262, 278), armR=(172, 440), armL=(832, 125)), dict(head=(612, 134), armR=(562, 192), armL=(676, 186)),
    dict(head=.185), G=dict(head=(308, 138, 18, '255,215,120', 2), armR=(316, 690, 20, '255,205,100', 2.4)), tilt=14, foot=838, walk=903)
add(2, dict(cut=[box(724, 170, 750, 225)], head=[box(80, 358, 225, 400), box(296, 100, 400, 229)]),
    dict(body=(570, 500), legs=(877, 540), head=(178, 350), armR=(80, 518), armL=(795, 165)), dict(head=(577, 150), armR=(440, 240), armL=(708, 225)),
    dict(head=.165, armR=.155, armL=.165, legs=.165, body=.18), G=dict(body=(629, 264, 17, '90,215,255', 2.4)), tilt=0, foot=822, walk=0)
add(3, dict(head=[box(230, 284, 300, 310), [(234, 254), (250, 256), (258, 280), (234, 280)], box(281, 260, 296, 282)]),
    dict(body=(627, 364), legs=(903, 386), head=(267, 279), armR=(170, 527), armL=(842, 124)), dict(head=(606, 132), armR=(562, 184), armL=(676, 184)),
    {}, tilt=12, foot=836, walk=903)
add(4, dict(spark=[[(1088, 340), (1152, 340), (1152, 545), (1000, 545), (1000, 448), (1058, 430), (1076, 432), (1090, 418)]], head=[box(170, 391, 290, 420)], armR=[box(234, 505, 275, 545)]),
    dict(body=(592, 497), legs=(868, 550), head=(225, 388), armR=(186, 508), armL=(830, 188)), dict(head=(602, 146), armR=(484, 238), armL=(708, 230)),
    dict(head=.145, armR=.16, armL=.16, legs=.172, body=.17), G=dict(body=(645, 262, 22, '89,224,255', 5), armR=(470, 720, 22, '89,224,255', 17), legs=(866, 762, 22, '89,224,255', 5)), tilt=4, foot=812, walk=0)
add(5, dict(spark=[[(1003, 245), (1128, 330), (1128, 360), (1095, 350), (1003, 284)]], head=[box(225, 308, 280, 336), [(208, 268), (222, 266), (241, 280), (240, 298), (208, 298)]], armR=[box(199, 510, 224, 548)]),
    dict(body=(620, 395), legs=(903, 398), head=(255, 305), armR=(162, 515), armL=(832, 125)), dict(head=(613, 150), armR=(540, 195), armL=(690, 190)),
    dict(head=.175), G=dict(body=(649, 220, 18, '90,170,255', 2.6)), tilt=17, foot=838, walk=903)
add(6, dict(head=[box(160, 348, 230, 390), box(160, 318, 188, 365)], armR=[box(233, 500, 262, 545)]),
    dict(body=(602, 452), legs=(908, 432), head=(208, 346), armR=(168, 508), armL=(842, 128)), dict(head=(604, 168), armR=(492, 230), armL=(716, 222)),
    dict(head=.15, armR=.16, armL=.16, legs=.158, body=.165), tilt=12, foot=838, walk=908, hips=(952, 862))
add(7, dict(head=[box(165, 349, 250, 392), box(165, 335, 186, 392)], armR=[box(270, 500, 300, 550)]),
    dict(body=(588, 482), legs=(845, 572), head=(214, 347), armR=(190, 512), armL=(838, 180)), dict(head=(592, 158), armR=(490, 234), armL=(694, 236)),
    dict(head=.16, armR=.155, armL=.155, legs=.17, body=.155), tilt=9, foot=808, walk=0)
add(8, dict(solid=[box(180, 20, 310, 82)], spark=[[(185, 15), (305, 15), (305, 71), (274, 71), (267, 61), (223, 61), (217, 71), (185, 71)]], head=[box(170, 374, 265, 420)], armR=[box(204, 485, 236, 530)]),
    dict(body=(575, 440), legs=(848, 572), head=(218, 372), armR=(158, 504), armL=(838, 146)), dict(head=(600, 156), armR=(475, 208), armL=(708, 204)),
    dict(head=.17, armR=.155, armL=.165, legs=.165, body=.175), G=dict(head=(244, 90, 16, '255,90,70', 6)), tilt=2, foot=815, walk=0)
add(9, dict(spark=[box(1068, 120, 1152, 250)]),
    dict(body=(634, 372), legs=(903, 390), head=(268, 282), armR=(176, 530), armL=(842, 125)), dict(head=(606, 141), armR=(563, 190), armL=(677, 186)), {}, tilt=15, foot=836, walk=903,
    back=([[(612, 335), (621, 335), (620, 412), (657, 438), (692, 413), (688, 372), (680, 340), (686, 345), (706, 400), (718, 440), (727, 474), (735, 500), (592, 530), (540, 512), (577, 497), (581, 484), (588, 440), (600, 385)]],
          [[(594, 416), (692, 410), (694, 455), (678, 478), (638, 478), (628, 455), (620, 440), (616, 480), (576, 480), (584, 440)]], 500),
    hair=([(170, 50), (350, 50), (345, 200), (328, 212), (318, 236), (303, 256), (300, 240), (290, 247), (278, 251), (264, 244), (252, 234), (247, 249), (238, 235), (232, 220), (205, 212), (180, 190), (170, 120)],
          [(250, 232), (264, 240), (285, 245), (283, 284), (254, 284), (247, 252)], [(232, 236), (250, 232), (283, 248), (295, 252), (295, 280), (283, 322), (248, 322), (234, 276)]))
add(10, dict(spark=[box(352, 640, 580, 815)], head=[box(215, 284, 292, 312)], armR=[box(196, 512, 225, 548)]),
    dict(body=(632, 366), legs=(893, 580), head=(254, 282), armR=(170, 528), armL=(842, 127)), dict(head=(606, 146), armR=(561, 188), armL=(677, 188)),
    dict(head=.185, armR=.17, legs=.17), G=dict(body=(645, 200, 16, '120,235,225', 1.6), armR=(292, 688, 20, '124,240,192', 3)), tilt=6, foot=806, walk=0,
    back=([[(606, 335), (616, 335), (618, 390), (616, 420), (648, 443), (674, 420), (671, 335), (677, 335), (700, 400), (716, 455), (716, 512), (620, 512), (560, 526), (563, 468), (583, 400)],
           [(250, 260), (556, 260), (556, 285), (545, 312), (522, 350), (518, 376), (480, 432), (508, 462), (515, 480), (510, 525), (250, 525)]],
          [[(598, 345), (618, 355), (620, 420), (612, 478), (574, 478), (578, 440), (590, 395)], [(630, 420), (648, 443), (674, 420), (676, 345), (690, 375), (685, 452), (670, 480), (636, 480), (628, 450)]], 460))
add(11, dict(head=[box(140, 316, 215, 350)], armR=[box(256, 435, 300, 492)]),
    dict(body=(597, 470), legs=(862, 575), head=(192, 314), armR=(192, 452), armL=(858, 135)), dict(head=(610, 172), armR=(484, 236), armL=(735, 222)),
    dict(head=.17, armR=.155, armL=.155, legs=.17, body=.17), G=dict(head=(292, 118, 15, '255,240,170', 2)), tilt=-4, foot=818, walk=0)
add(12, dict(spark=[box(1050, 145, 1135, 228)], head=[box(240, 282, 290, 315), [(234, 250), (244, 250), (258, 260), (254, 277), (234, 277)], [(283, 255), (294, 258), (294, 280), (283, 276)]], armR=[box(193, 518, 218, 548)],
              body=[[(546, 428), (560, 436), (580, 438), (600, 441), (620, 447), (640, 444), (680, 446), (697, 442), (697, 480), (545, 480)]]),
    dict(body=(632, 370), legs=(903, 390), head=(267, 280), armR=(170, 526), armL=(842, 126)), dict(head=(606, 141), armR=(563, 188), armL=(677, 186)), dict(head=.18), tilt=-4, foot=832, walk=903)
add(13, dict(head=[box(160, 364, 270, 406)], armR=[box(219, 488, 252, 532)], body=[box(340, 10, 510, 97), box(515, 15, 630, 89), box(462, 338, 520, 385)]),
    dict(body=(612, 460), legs=(865, 562), head=(220, 362), armR=(180, 506), armL=(852, 178)), dict(head=(614, 182), armR=(516, 246), armL=(704, 238)),
    dict(head=.155, armR=.16, armL=.16, legs=.165, body=.175), G=dict(body=(665, 282, 20, '255,150,60', 3), head=(270, 282, 18, '255,150,60', 4), armR=(482, 748, 16, '255,160,70', 5)), P=dict(body=(492, 96)), tilt=11, foot=822, walk=0)
add(14, dict(head=[box(235, 301, 290, 345), [(213, 255), (225, 255), (247, 268), (241, 292), (213, 290)], [(281, 258), (296, 262), (296, 294), (283, 292)]], armR=[box(192, 510, 218, 542)]),
    dict(body=(632, 374), legs=(903, 392), head=(258, 299), armR=(164, 528), armL=(842, 128)), dict(head=(611, 149), armR=(546, 188), armL=(680, 187)), {}, G=dict(body=(642, 200, 16, '200,140,255', 2)), tilt=18, foot=834, walk=903,
    back=([[(590, 383), (622, 392), (640, 402), (652, 402), (668, 390), (688, 380), (702, 450), (706, 475), (640, 485), (552, 506), (568, 440)]],
          [[(560, 380), (625, 385), (620, 480), (558, 480)], [(628, 400), (692, 378), (692, 452), (677, 480), (628, 480)]], 432))
add(15, dict(solid=[box(945, 120, 1115, 362)], head=[box(190, 313, 260, 350)], armR=[box(302, 470, 340, 520)]),
    dict(body=(582, 455), legs=(898, 438), head=(225, 311), armR=(228, 455), armL=(838, 135)), dict(head=(587, 152), armR=(466, 216), armL=(690, 215)),
    dict(head=.175, armR=.17, armL=.17, legs=.178, body=.19), G=dict(body=(627, 247, 18, '90,225,230', 2)), tilt=10, foot=830, walk=898, hips=(955, 840))
# 16 カザグルマー：回る羽根3つを、別の絵にしたシート（robo_16_parts.jpg）から作る。頭とひだりうでは、もとのシート
add(16, dict(solid=[], mist=[box(1040, 170, 1140, 295)], head=[box(238, 281, 292, 320), [(230, 252), (243, 254), (253, 266), (248, 281), (230, 281)], [(278, 258), (292, 258), (292, 281), (280, 280)]]),
    dict(body=(243, 355), legs=(575, 522), head=(262, 280), armR=(168, 526), armL=(842, 126)), dict(head=(218, 112), armR=(160, 158), armL=(283, 158)), dict(legs=.17), tilt=-4, foot=802, walk=0)
def spin16():
    f = SRC / 'robo_16_parts.jpg'; c = key(f); c = solid(*raw_of(f), c, []); k, l, st, _ = cv2.connectedComponentsWithStats(cv2.dilate((c[..., 3] > 30).astype(np.uint8), np.ones((5, 5), np.uint8))); o = {}
    for name, (x, y) in dict(body=(220, 260), rotor=(576, 234), pin=(935, 232), armR=(250, 650), legs=(577, 615), prop=(936, 636)).items():
        i = min(range(1, k), key=lambda i: (st[i, 0] + st[i, 2] / 2 - x) ** 2 + (st[i, 1] + st[i, 3] / 2 - y) ** 2 - (1e6 if st[i, 4] > 8000 else 0)); o[name] = cutm(c, (l == i).astype(np.float32))
    mv = lambda ps: [(x - 393, y - 30) for x, y in ps]
    o['body'] = clean(cutm(o['body'], 1 - mask(mv([(602, 402), (612, 404), (622, 420), (622, 485), (545, 485), (545, 447), (588, 457), (592, 452)]), mv([(628, 414), (655, 412), (676, 402), (694, 392), (694, 440), (682, 485), (625, 485)]), mv(box(618, 420, 632, 434)))))
    o['armR'] = cutm(o['armR'], 1 - mask(box(194, 512, 218, 548))); return o
if 16 in R3:
    _o = spin16(); q = R3[16]
    for _k in ('body', 'armR', 'legs'): q['L'][_k] = _o[_k]
    # 羽根：絵、羽根の中心、付ける部位と、その絵の中の軸の位置、速さ、つぶし（真上から見た羽根を、横から見た形にする）
    q['SP'] = dict(body=(_o['rotor'], (576, 234), (256, 183), 1.1, 1), armR=(_o['pin'], (938, 238), (385, 570), 2.2, 1), legs=(_o['prop'], (936, 636), (575, 738), 13, .26))
add(17, dict(head=[box(165, 364, 250, 412)], armR=[box(212, 510, 248, 550)]),
    dict(body=(583, 462), legs=(900, 488), head=(217, 361), armR=(182, 515), armL=(832, 145)), dict(head=(582, 138), armR=(456, 214), armL=(708, 214)),
    dict(head=.155, armR=.16, armL=.16, legs=.158, body=.17), tilt=14, foot=812, walk=0)
add(18, dict(solid=[], head=[box(222, 305, 302, 342)]),
    dict(body=(618, 456), legs=(903, 392), head=(262, 303), armR=(168, 528), armL=(842, 125)), dict(head=(606, 138), armR=(545, 206), armL=(688, 202)), dict(head=.185, body=.165, armR=.175, armL=.175, legs=.166), tilt=-2, foot=834, walk=903)
add(19, dict(spark=[box(572, 690, 620, 800), box(835, 735, 955, 838), box(935, 125, 1118, 212), box(1056, 212, 1118, 380), box(990, 302, 1056, 380), box(960, 330, 990, 380)], head=[box(172, 386, 250, 420)], armR=[box(212, 498, 242, 545)]),
    dict(body=(598, 482), legs=(895, 492), head=(214, 384), armR=(170, 508), armL=(850, 178)), dict(head=(600, 156), armR=(480, 225), armL=(710, 218)),
    dict(head=.155, armR=.16, armL=.165, legs=.17, body=.172), G=dict(body=(648, 262, 24, '255,190,90', 3), armR=(520, 740, 20, '255,200,100', 4), legs=(895, 765, 22, '255,170,70', 21)), tilt=13, foot=810, walk=0)
add(20, dict(solid=[box(915, 110, 1130, 275)], head=[box(228, 281, 295, 325), [(226, 258), (244, 262), (252, 282), (228, 288)]]),
    dict(body=(630, 364), legs=(903, 388), head=(260, 281), armR=(172, 530), armL=(842, 126)), dict(head=(612, 136), armR=(550, 188), armL=(679, 186)),
    dict(head=.17, armR=.165, armL=.165, legs=.155, body=.165), G=dict(body=(641, 203, 16, '255,110,80', 3), head=(313, 201, 8, '255,210,120', 2)), tilt=-4, foot=836, walk=903)
# ザコ：1枚に5体。上の段に3体、下の段に2体
MOB = {1: dict(solid=[]), 2: dict(solid=[]), 3: dict(solid=[box(860, 40, 1030, 175)]), 4: dict(solid=[box(40, 60, 410, 318), box(215, 460, 560, 815)], mist=[box(40, 60, 410, 318)])}
MOBH = {1: 60, 2: 70, 3: 70, 4: 70, 5: 64, 6: 60, 7: 64, 8: 74, 9: 62, 10: 78, 11: 66, 12: 66, 13: 76, 14: 76, 15: 74, 16: 78, 17: 68, 18: 70, 19: 72, 20: 68}   # 背の高さ
def mobs(R, K=4.4):
    R = Path(R); J = R / 'assets/art.json'; art = json.loads(J.read_text(encoding='utf-8'))
    for ch, o in MOB.items():
        c = key(SRC / f'mob_ch{ch}.jpg'); a, bg = raw_of(SRC / f'mob_ch{ch}.jpg'); c = solid(a, bg, c, o['solid'])
        if 'mist' in o: c = mist(a, bg, c, o['mist'])
        k, l, st, _ = cv2.connectedComponentsWithStats(cv2.dilate((c[..., 3] > 30).astype(np.uint8), np.ones((5, 5), np.uint8))); b5 = sorted(range(1, k), key=lambda i: -st[i, 4])[:5]
        cx = {i: (st[i, 0] + st[i, 2] / 2, st[i, 1] + st[i, 3] / 2) for i in b5}; b5.sort(key=lambda i: (cx[i][1] > 432, cx[i][0])); ds = {i: cv2.distanceTransform((l != i).astype(np.uint8), cv2.DIST_L2, 5) for i in b5}; own = {i: i for i in b5}
        for i in range(1, k):
            if i not in own and st[i, 4] > 40: own[i] = min(b5, key=lambda b: ds[b][l == i].min())
        for j, i in enumerate(b5):
            n = ch * 5 - 4 + j; im = Image.fromarray(cutm(c, np.isin(l, [q for q in own if own[q] == i]).astype(np.float32))); x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox(); u = MOBH[n] / (y1 - y0); w, h = round((x1 - x0) * u * K), round(MOBH[n] * K)
            f = f'assets/mobs/mob_{n}.webp'; im.crop((x0, y0, x1, y1)).resize((w, h), Image.LANCZOS).save(R / f, quality=88, method=6); art[f'mob_{n}'] = [f, round((x0 - cx[i][0]) * u, 2), round(-MOBH[n] + 2, 2), round((x1 - x0) * u, 2), MOBH[n]]; print('mob', n, art[f'mob_{n}'][1:], (R / f).stat().st_size // 1024, 'KB')
    J.write_text(json.dumps(art, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
def big(q,k,rot=0):
    p=Image.new('RGBA',(1700,1700));a=q['A'][k];p.paste(Image.fromarray(q['L'][k]),(round(850-a[0]),round(850-a[1])));return p.rotate(rot,Image.BICUBIC,center=(850,850)) if rot else p
def turn(q,k): return 12.6+q['tilt'] if k=='armR' else 12.6 if k=='armL' else 0
def walk(q,t):
    if t==8: return big(q,'legs')
    o=Image.new('RGBA',(1700,1700));g0=q['L']['legs'];X=np.where(np.mgrid[:864,:1152][0]>560,18,0)+np.arange(1152)[None,:];s=math.sin(t/4*math.pi);c=math.cos(t/4*math.pi)
    for m,cond,hx in((-1,X>=q['walk'],q.get('hips',(932,871))[0]),(1,X<q['walk'],q.get('hips',(932,871))[1])):
        p=Image.new('RGBA',o.size);p.paste(Image.fromarray(cutm(g0,cond.astype(np.float32))),(850-q['A']['legs'][0],850-q['A']['legs'][1]-round(max(0,c*m)*14)));o=Image.alpha_composite(o,p.rotate(s*m*11,Image.BICUBIC,center=(850+hx-q['A']['legs'][0],850)))
    return o
def put(R,ns=None,K=.8):
    ns=ns or sorted(R3);gl={};pf={};sp={};R=Path(R);J=R/'assets/art.json';art=json.loads(J.read_text(encoding='utf-8'));cj={}
    for n in ns:
        q=R3[n];U=lambda k:q['U'].get(k,.185);tot=0
        for k in q['L']:
            ims=[walk(q,t) for t in range(9)] if k=='legs' and q['walk'] else [big(q,k,(ro:=turn(q,k)))];bb=[i.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox() for i in ims];x0,y0,x1,y1=min(b[0] for b in bb)-2,min(b[1] for b in bb)-2,max(b[2] for b in bb)+2,max(b[3] for b in bb)+2;w,h=round((x1-x0)*K),round((y1-y0)*K);o=Image.new('RGBA',(w*len(ims),h))
            for i,m in enumerate(ims): o.paste(m.crop((x0,y0,x1,y1)).resize((w,h),Image.LANCZOS),(w*i,0))
            f=f'assets/parts/{k}_0{n}.webp';o.save(R/f,quality=88,method=6);tot+=(R/f).stat().st_size;art[f'{k}_0{n}']=[f]+[round(v*U(k),2) for v in(x0-850,y0-850,x1-x0,y1-y0)]+([8,.898,'w',1] if len(ims)>1 else [])
        def at(k,x,y): a=math.radians(turn(q,k));u,v=(x-q['A'][k][0])*U(k),(y-q['A'][k][1])*U(k);return [round(u*math.cos(a)+v*math.sin(a),1),round(v*math.cos(a)-u*math.sin(a),1)]
        for k,v in q.get('G',{}).items(): gl[f'{k}_0{n}']=at(k,*v[:2])+list(v[2:])
        for k,(im,ce,ax,v,sq) in q.get('SP',{}).items():
            p=Image.fromarray(im);b=p.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox();u=U(k);f=f'assets/parts/spin_{k}_0{n}.webp';p.crop(b).resize((round((b[2]-b[0])*K),round((b[3]-b[1])*K)),Image.LANCZOS).save(R/f,quality=88,method=6)
            art[f'spin_{k}_0{n}']=[f]+[round(x*u,2) for x in(b[0]-ce[0],b[1]-ce[1],b[2]-b[0],b[3]-b[1])];sp[f'{k}_0{n}']=at(k,*ax)+[v,sq]
        for k,v in q.get('P',{}).items(): pf[f'{k}_0{n}']=at(k,*v)
        r=lambda k:[round((q['S'][k][i]-q['S']['body'][i])*U('body'),1) for i in(0,1)];cj[n]=dict(h=round((q['foot']-q['A']['legs'][1])*U('legs'),1),**{k:r(k) for k in('head','armR','armL')});print(n,cj[n],tot//1024,'KB')
    J.write_text(json.dumps(art,ensure_ascii=False,indent=1)+'\n',encoding='utf-8');return cj,gl,pf,sp

if __name__ == '__main__':
    if ALL or 'mob' in sys.argv: mobs(ROOT)
    p = ROOT / 'src/js/34_collab.js'; s = p.read_text(encoding='utf-8'); J = lambda v: json.dumps(dict(sorted(v.items(), key=lambda t: (int(t[0].split('_')[-1]), t[0]))), ensure_ascii=False)
    m = re.search(r'(// AI素材のロボ[^\n]*\n)Object\.assign\(CJ, (\{.*\})\);\nObject\.assign\(GLOWS, (\{.*?\})\); Object\.assign\(PUFF, (\{.*?\})\); Object\.assign\(SPIN, (\{.*?\})\);\n', s); ns = sorted(R3 if ALL else ONLY & set(R3))
    if ns:
        new = put(ROOT, ns); old = [json.loads(m[i]) for i in (2, 3, 4, 5)]
        old = [{k: v for k, v in o.items() if int(k.split('_')[-1]) not in ns} for o in old]; out = [J({**o, **{str(k): v for k, v in q.items()}}) for o, q in zip(old, new)]
        p.write_text(s[:m.start()] + m[1] + f'Object.assign(CJ, {out[0]});\nObject.assign(GLOWS, {out[1]}); Object.assign(PUFF, {out[2]}); Object.assign(SPIN, {out[3]});\n' + s[m.end():], encoding='utf-8', newline='\n')
