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
from ai_key import Mk, key, raw_of, solid

ONLY = {int(v) for v in sys.argv[1:] if v.isdigit()}; ALL = len(sys.argv) == 1
ROOT = Path(__file__).resolve().parents[2]
SRC = Path(__file__).resolve().parent / 'ai_src'

def comps(c,mn=1500):   # 離れた部位ごとに分ける
    s=cv2.dilate((c[...,3]>30).astype(np.uint8),np.ones((5,5),np.uint8));n,l,st,_=cv2.connectedComponentsWithStats(s);r=[]
    for i in range(1,n):
        if st[i,4]>mn: o=c.copy();o[l!=i]=0;r.append((st[i,:4].tolist(),o))
    return r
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
r_, g_, b_ = [L['back'][..., i].astype(int) for i in (0, 1, 2)]; L['back'][..., :3] = np.where(((r_ > g_ + 8) & (b_ > g_ + 4))[..., None], np.array([30, 92, 96], np.uint8), L['back'][..., :3])   # 桃色の残りを、スカートの裏の色にする
R3[21]=dict(L=L,A=A,S=S,U=dict(armR=.18),tilt=-10,foot=838,walk=903)
# 22 ツバメ
c=split(key(SRC / 'robo_22.jpg'),dict(head=179,armL=814,body=459,legs=766,armR=39));Q=lambda ps:[(460+x/3,90+y/3) for x,y in ps]
bd,bk=skirt(c['body'],Q([(430,735),(570,765),(675,725),(655,785),(612,900),(560,930),(505,922),(488,835),(448,780)]),Q([(450,745),(425,790),(395,930),(346,1110),(303,1290),(540,1290),(700,1140),(788,1112),(722,930),(668,770),(652,735)]),[Q([(420,770),(505,850),(510,930),(492,955),(484,1085),(442,1105),(440,1165),(340,1165),(348,1090),(395,930)]),Q([(500,930),(560,925),(612,895),(665,770),(712,870),(694,1060),(662,1092),(630,1105),(630,1156),(548,1156),(548,1095),(506,1056)])],500)
r_,g_,b_=[bk[...,i].astype(int) for i in(0,1,2)];bk[...,:3]=np.where(((r_>g_+8)&(b_>g_+4))[...,None],np.array([44,60,80],np.uint8),bk[...,:3])   # 緑を抜いたときに残った桃色を、上着の裏の紺にする
R3[22]=dict(L=dict(back=bk,armL=c['armL'],legs=c['legs'],body=bd,head=neckcut(c['head'],[(232,250),(254,243),(272,250),(292,250),(300,300),(232,306)],True),armR=c['armR']),
 A=dict(back=(648,372),body=(648,372),legs=(902,390),armR=(187,418),armL=(834,124),head=(279,248)),S=dict(back=(648,372),body=(648,372),legs=(648,372),armR=(560,178),armL=(668,180),head=(609,126)),U={},tilt=8,foot=838,walk=903)
# 1 ガリガドリル
c=split(key(SRC / 'robo_01.jpg'),dict(armL=777,head=70,body=426,armR=64,legs=676))
hd=clean(cutm(c['head'],1-mask([(60,315),(100,274),(150,264),(143,288),(150,318),(172,376),(178,400),(110,395)],[(276,334),(316,350),(304,395),(262,395),(266,352)],[(150,366),(300,366),(300,410),(150,410)])),400)
R3[1]=dict(L=dict(armL=c['armL'],legs=c['legs'],body=c['body'],head=hd,armR=cutm(c['armR'],1-mask([(203,490),(240,490),(240,545),(203,545)]))),
 A=dict(body=(628,500),legs=(883,486),armR=(182,514),armL=(832,130),head=(229,342)),S=dict(body=(628,500),legs=(628,500),armR=(482,230),armL=(760,214),head=(616,152)),U=dict(head=.15,armR=.168,armL=.178,legs=.182,body=.185),tilt=10,foot=832,walk=0)
# ---- ここから下は、部位を自動で見分ける（左上=頭、中央=胴体、右上=ひだりうで、左下=みぎうで、右下=脚）
SPOT = dict(head=(230, 220), body=(600, 290), armL=(950, 220), armR=(270, 640), legs=(900, 640))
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
# ---- 30番台からの24体（第3便）。人型は、つなぎ目の位置がほぼ同じ
def pelvis(x, y, *ps): return [(x + u / .165, y + v / .165) for u, v in ps]   # 歩くときも動かさない、腰まわり
def human(n, no={}, A={}, S={}, U={}, **kw):
    add(n, {'head': [box(246, 284, 288, 330)], **no}, {**dict(body=(622, 364), legs=(903, 386), head=(266, 277), armR=(177, 528), armL=(837, 123)), **A},
        {**dict(head=(606, 134), armR=(562, 182), armL=(677, 184)), **S}, U, **{**dict(foot=838, walk=903), **kw})
def heavy(n, no, A, S, U={}, **kw): add(n, no, A, S, {**dict(head=.155, armR=.16, armL=.16, legs=.165, body=.17), **U}, **{**dict(foot=830, walk=0), **kw})
CR = [(612, 348), (619, 372), (630, 396), (645, 400), (657, 395), (667, 370), (676, 345)]   # 股の線。ここより下のもも（胴体の絵）は消し、脚の絵のももを見せる
# スカートやコートの奥の面を、脚のうしろに分けるときの、胴体の絵のももの軸（消して、まわりの色でうめる）
STUB = [[(600, 335), (615, 335), (633, 398), (628, 455), (609, 461), (606, 482), (576, 482), (586, 440)], [(626, 392), (645, 398), (678, 340), (697, 358), (697, 444), (675, 458), (672, 478), (638, 478), (637, 452), (626, 443)]]
human(30, dict(body=[box(520, 455, 730, 490)]), tilt=12, foot=832, walk=0)
heavy(31, dict(head=[box(170, 322, 290, 380)], armR=[box(208, 500, 250, 545)], armL=[box(770, 115, 794, 155)]), dict(body=(612, 500), legs=(898, 622), head=(227, 318), armR=(188, 513), armL=(813, 134)), dict(head=(612, 150), armR=(476, 226), armL=(745, 218)), tilt=-6)
human(32, dict(solid=[], body=[[(609, 352), (600, 395), (591, 440), (583, 480), (684, 480), (690, 440), (695, 400), (690, 375), (682, 350)] + CR[::-1]]), tilt=14)
human(33, dict(head=[box(246, 298, 288, 330)]), dict(head=(266, 290)), dict(head=(606, 138)), tilt=14,
      back=([[(500, 352), (575, 345), (590, 338)] + CR + [(700, 345), (720, 352), (720, 600), (500, 600)]], [[(575, 345), (590, 338)] + CR + [(700, 345), (697, 480), (560, 480), (560, 380)]], 0))
human(34, tilt=0, hair=([(165, 95), (335, 95), (336, 215), (318, 250), (304, 240), (292, 246), (280, 252), (264, 246), (250, 238), (236, 252), (226, 240), (222, 215), (180, 205)],
      [(247, 240), (262, 246), (280, 252), (296, 250), (296, 284), (240, 284), (238, 262)], [(232, 238), (300, 238), (302, 285), (283, 308), (252, 308), (236, 280)]),
      back=([[(611, 335)] + CR + [(684, 345), (685, 361), (702, 412), (719, 455), (731, 520), (731, 600), (480, 600), (495, 508), (518, 504), (574, 533), (587, 436), (598, 380)]], STUB, 600))
human(35, tilt=14, back=([[(607, 340)] + CR + [(685, 342), (712, 415), (732, 504), (732, 600), (400, 600), (400, 440), (440, 452), (467, 464), (508, 482), (540, 501), (572, 515), (592, 424)]], STUB, 600))
heavy(36, dict(head=[[(100, 225), (160, 240), (178, 268), (200, 300), (200, 330), (100, 330)], box(190, 298, 320, 330)], armL=[box(764, 118, 792, 182)]), dict(body=(652, 405), legs=(925, 452), head=(225, 288), armR=(238, 447), armL=(822, 145)), dict(head=(622, 140), armR=(528, 185), armL=(712, 185)), foot=834, tilt=12)
human(37, tilt=16, back=([[(420, 372), (533, 368), (560, 357), (585, 345), (600, 338)] + CR + [(690, 352), (708, 362), (760, 365), (760, 600), (420, 600)]], [[(560, 357), (585, 345), (600, 338)] + CR + [(700, 360), (697, 480), (555, 480), (553, 380)]], 0))
heavy(38, dict(head=[box(170, 338, 262, 390)], armR=[box(260, 485, 300, 550)], armL=[box(750, 172, 787, 225)]), dict(body=(590, 482), legs=(893, 495), head=(217, 332), armR=(245, 505), armL=(822, 183)), dict(head=(585, 150), armR=(487, 232), armL=(700, 225)), tilt=12, walk=893, hips=(980, 795), keep=pelvis(893, 495, (-16, -6), (11, -6), (12, 4), (3, 17), (-4, 17), (-7, 12), (-5, 6), (-16, 2)))
human(39, A=dict(body=(627, 392), legs=(914, 602), armR=(188, 418)), foot=830, walk=0, tilt=12)
human(40, A=dict(body=(612, 364)), foot=836, walk=0, tilt=12)
heavy(41, dict(head=[box(180, 372, 290, 412)]), dict(body=(612, 500), legs=(905, 455), head=(232, 368), armR=(192, 514), armL=(815, 132)), dict(head=(602, 142), armR=(487, 228), armL=(735, 222)), dict(head=.145), walk=905, hips=(984, 832), keep=pelvis(905, 455, (-14, -12), (13, -12), (13, 2), (6, 6), (6, 13), (0, 15), (-5, 12), (-6, 4), (-14, 2)), foot=836, tilt=10)
human(42, tilt=14)
human(43, dict(body=[[(560, 352), (538, 362), (536, 480), (706, 480), (704, 362), (690, 352), (680, 350), (668, 372), (655, 402), (640, 411), (625, 400), (612, 375), (600, 357)]]), A=dict(body=(618, 364)), tilt=12)
heavy(44, dict(head=[box(165, 343, 262, 390)], armR=[box(262, 490, 302, 552)], armL=[box(750, 176, 788, 224)]), dict(body=(585, 490), legs=(848, 575), head=(220, 340), armR=(245, 510), armL=(820, 180)), dict(head=(585, 148), armR=(490, 228), armL=(708, 222)), foot=812, tilt=12)
heavy(45, dict(head=[box(178, 343, 250, 390)], armR=[box(262, 488, 302, 552)], armL=[box(750, 172, 786, 226)]), dict(body=(598, 478), legs=(912, 442), head=(212, 338), armR=(245, 508), armL=(818, 180)), dict(head=(600, 148), armR=(513, 233), armL=(690, 215)), foot=812, tilt=-14)
human(46, A=dict(body=(625, 366), armR=(176, 527), armL=(836, 120)), S=dict(head=(608, 134)), tilt=14, back=([[(610, 336)] + CR + [(680, 336), (712, 441), (735, 543), (735, 600), (563, 600), (563, 555), (587, 441)]], STUB, 600))
human(47, dict(body=[[(533, 397), (560, 403), (600, 412), (604, 450), (533, 455)], [(630, 414), (643, 400), (660, 406), (690, 392), (705, 390), (705, 450), (630, 450)]]), A=dict(body=(622, 398), legs=(895, 398), armR=(191, 417), armL=(838, 120)), S=dict(head=(610, 128), armR=(556, 190), armL=(690, 190)), tilt=10)
human(48, dict(body=[[(606, 352), (598, 385), (594, 400), (587, 446), (560, 449), (560, 480), (705, 480), (692, 440), (697, 405), (692, 390), (684, 370)] + CR[::-1]]), tilt=14)
heavy(49, dict(head=[box(170, 342, 255, 380)], armR=[box(258, 488, 302, 552)], armL=[box(750, 174, 787, 226)]), dict(body=(590, 490), legs=(858, 538), head=(222, 338), armR=(240, 505), armL=(820, 182)), dict(head=(600, 150), armR=(487, 230), armL=(712, 222)), foot=826, walk=858, hips=(961, 773), keep=pelvis(858, 538, (-21, -7), (19, -7), (20, 5), (10, 14), (6, 22), (0, 21), (-3, 12), (-6, 7), (-20, 8)), tilt=12)
heavy(50, dict(head=[box(170, 294, 260, 320)]), dict(body=(612, 440), legs=(915, 452), head=(232, 287), armR=(212, 425), armL=(833, 136)), dict(head=(628, 150), armR=(525, 195), armL=(712, 185)), dict(head=.165), foot=832, tilt=-10)
heavy(51, dict(head=[box(140, 343, 280, 390), box(140, 300, 172, 390), box(258, 318, 285, 390)], armR=[box(256, 490, 302, 560)], armL=[box(750, 176, 785, 230)]), dict(body=(585, 490), legs=(908, 535), head=(215, 338), armR=(236, 510), armL=(816, 182)), dict(head=(602, 152), armR=(487, 232), armL=(720, 228)), foot=828, walk=905, hips=(990, 835), keep=pelvis(908, 535, (-15, -6), (14, -6), (14, 4), (6, 8), (5, 16), (-1, 17), (-5, 12), (-6, 5), (-15, 4)), tilt=10)
heavy(52, dict(head=[[(60, 310), (150, 318), (168, 345), (175, 410), (60, 410)], box(295, 340, 362, 410), box(160, 372, 300, 410)], armR=[box(217, 493, 262, 548)], armL=[box(764, 110, 795, 164)]), dict(body=(612, 505), legs=(885, 545), head=(232, 368), armR=(200, 515), armL=(815, 134)), dict(head=(622, 172), armR=(482, 235), armL=(745, 230)), dict(head=.145), tilt=12)
human(53, tilt=16)
for _n, _p, _c in ((33, [(622, 398), (670, 398), (670, 486), (630, 486)], (60, 58, 68)), (37, [(622, 398), (672, 398), (672, 486), (611, 486)], (38, 49, 80))):   # ももを消したあとの、上着のすその続き
    if _n in R3: b = R3[_n]['L']['back']; g = (mask(_p) * 255).astype(np.uint8); b[..., :3] = np.where(b[..., 3:] < 200, np.array(_c, np.uint8), b[..., :3]); b[..., 3] = np.maximum(b[..., 3], g)
def lining(n, top, low=None, arc=None):   # ももの軸のあとを、裏地の色でうめる。low と arc＝その下の、けんばんの列
    b = R3[n]['L']['back']; m = np.minimum(cv2.dilate((mask(*STUB) > .5).astype(np.uint8), np.ones((9, 9), np.uint8)) * 1., b[..., 3] / 255); im = Image.new('RGB', SZ, top); d = ImageDraw.Draw(im)
    if low:
        d.polygon([*arc, (arc[-1][0], 600), (arc[0][0], 600)], fill=low)
        for i, x in enumerate(range(560, 740, 13)):
            y = np.interp(x, [q[0] for q in arc], [q[1] for q in arc])
            if i % 7 not in (2, 6): d.polygon([(x - 3, y), (x + 4, y - 1), (x + 3, y + 30), (x - 4, y + 31)], fill=(58, 62, 78))
            d.line([(x, y), (x - 5, y + 90)], fill=(84, 91, 110), width=1)
    k = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.6)[..., None]; sh = np.clip((np.mgrid[:864, :1152][0] - 330) / 130, 0, 1)[..., None] * .35 + .65; b[..., :3] = b[..., :3] * (1 - k) + np.array(im) * sh * k; b[..., 3] = np.maximum(b[..., 3], cv2.morphologyEx(b[..., 3], cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)))
if 34 in R3: lining(34, (42, 62, 100))
if 35 in R3: lining(35, (92, 48, 66), (134, 144, 164), [(540, 468), (606, 462), (640, 457), (675, 443), (708, 424), (740, 404)])
if 46 in R3: lining(46, (86, 40, 60))
if 46 in R3: b = R3[46]['L']['back']; q = b[..., :3].astype(int); b[..., :3] = np.where(((q[..., 2] > q[..., 1] + 50) & (q[..., 0] > q[..., 1] + 50))[..., None], np.array([78, 36, 54], np.uint8), b[..., :3])   # 桃色の残り
# 回る部品（robo_番号_parts.jpg）。SP は (絵, 回る中心, 部位の絵の中の軸の位置, 速さ, 縦のつぶし, 動き方, 角度)。動き方は x=長い軸のまわりに回る泡だて器 n=ゆれる針
def pieces(n, **at):
    c = key(SRC / f'robo_{n}_parts.jpg'); k, l, st, _ = cv2.connectedComponentsWithStats(cv2.dilate((c[..., 3] > 30).astype(np.uint8), np.ones((5, 5), np.uint8)))
    return {name: cutm(c, (l == min((i for i in range(1, k) if st[i, 4] > 5000), key=lambda i: (st[i, 0] + st[i, 2] / 2 - x) ** 2 + (st[i, 1] + st[i, 3] / 2 - y) ** 2)).astype(np.float32)) for name, (x, y) in at.items()}
def small(o, f): i = Image.fromarray(o); r = Image.new('RGBA', i.size); r.paste(i.resize((round(i.width * f), round(i.height * f)), Image.LANCZOS)); return np.array(r)
if 39 in R3:
    o = pieces(39, whisk=(530, 433), disc=(970, 432)); w = small(cutm(o['whisk'], mask(box(470, 300, 860, 560))), 1.07); d = small(o['disc'], .9); R3[39]['L']['armR'] = cutm(R3[39]['L']['armR'], 1 - mask([(244, 640), (600, 620), (600, 840), (300, 770), (231, 692), (237, 670)]))
    R3[39]['SP'] = dict(armR=(w, (478 * 1.07, 433 * 1.07), (234, 669), 5, 1, 'x', -.165), legs=(d, (971 * .9, 432 * .9), (914, 592), 2.2, .28))
if 44 in R3:
    o = pieces(44, legs=(230, 460), p=(583, 415)); q = R3[44]; q['L']['legs'] = o['legs']; q['A']['legs'] = (202, 364); q['U']['legs'] = .205; q['foot'] = 567
    q['SP'] = dict(legs=(small(o['p'], .35), (574 * .35, 431 * .35), (117, 479), 9, .92), legs2=(small(o['p'], .26), (574 * .26, 431 * .26), (330, 414), 9, .92))
if 45 in R3:
    o = pieces(45, body=(224, 433), needle=(576, 431)); q = R3[45]; q['L']['body'] = o['body']; q['A']['body'] = (250, 600); q['S'] = dict(body=(250, 600), legs=(250, 600), head=(258, 286), armR=(166, 352), armL=(338, 338)); q['U']['body'] = .177
    q['SP'] = dict(body=(small(o['needle'], .105), (576 * .105, 431 * .105), (301, 398), 1, 1, 'n'))
# ザコ：1枚に5体。上の段に3体、下の段に2体
MOB = {1: dict(solid=[]), 2: dict(solid=[]), 3: dict(solid=[box(860, 40, 1030, 175)]), 4: dict(solid=[box(40, 60, 410, 318), box(215, 460, 560, 815)], mist=[box(40, 60, 410, 318)]), 5: dict(solid=[])}
MOBH = {1: 60, 2: 70, 3: 70, 4: 70, 5: 64, 6: 60, 7: 64, 8: 74, 9: 62, 10: 78, 11: 66, 12: 66, 13: 76, 14: 76, 15: 74, 16: 78, 17: 68, 18: 70, 19: 72, 20: 68, 21: 72, 22: 66, 23: 76, 24: 70, 25: 72}   # 背の高さ
# 90 まとロボ（練習場の相手。パーツとしては手に入らない）
add(90, dict(head=[box(225, 331, 300, 372)], armR=[box(200, 505, 236, 556)], armL=[box(770, 104, 818, 152)]),
    dict(body=(608, 442), legs=(907, 492), head=(262, 330), armR=(172, 522), armL=(842, 113)), dict(head=(603, 140), armR=(510, 218), armL=(696, 196)),
    dict(head=.16, armR=.165, armL=.165, legs=.165, body=.165), tilt=6, foot=822, walk=0)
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
    if 'keep' in q: K=mask(q['keep']);g=q['L']['legs'];b={**q,'L':{'legs':cutm(g,1-K)}};del b['keep'];o=walk(b,t);p=big({**q,'L':{'legs':cutm(g,K)}},'legs');return Image.alpha_composite(o,p)
    o=Image.new('RGBA',(1700,1700));g0=q['L']['legs'];X=np.where(np.mgrid[:864,:1152][0]>560,18,0)+np.arange(1152)[None,:];s=math.sin(t/4*math.pi);c=math.cos(t/4*math.pi)
    for m,cond,hx in((-1,X>=q['walk'],q.get('hips',(932,871))[0]),(1,X<q['walk'],q.get('hips',(932,871))[1])):
        p=Image.new('RGBA',o.size);p.paste(Image.fromarray(cutm(g0,cond.astype(np.float32))),(850-q['A']['legs'][0],850-q['A']['legs'][1]-round(max(0,c*m)*14)));o=Image.alpha_composite(o,p.rotate(s*m*11,Image.BICUBIC,center=(850+hx-q['A']['legs'][0],850)))
    return o
_L = (ROOT / 'src/js/35_limb.js').read_text(encoding='utf-8'); LIMB = {int(m) for m in re.findall(r'(?<![\w.])(\d+): \{ a:', _L)} | {int(v) for v in re.search(r'for \(const n of \[([\d, ]+)\]\) LIMB', _L)[1].split(',')}   # ひざが曲がるロボは、歩きのコマ絵がいらない
def put(R,ns=None,K=.8):
    ns=ns or sorted(R3);gl={};pf={};sp={};R=Path(R);J=R/'assets/art.json';art=json.loads(J.read_text(encoding='utf-8'));cj={}
    for n in ns:
        q=R3[n];U=lambda k:q['U'].get(k,.185);tot=0
        for k in q['L']:
            ims=[walk(q,t) for t in range(9)] if k=='legs' and q['walk'] and n not in LIMB else [big(q,k,(ro:=turn(q,k)))];bb=[i.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox() for i in ims];x0,y0,x1,y1=min(b[0] for b in bb)-2,min(b[1] for b in bb)-2,max(b[2] for b in bb)+2,max(b[3] for b in bb)+2;w,h=round((x1-x0)*K),round((y1-y0)*K);o=Image.new('RGBA',(w*len(ims),h))
            for i,m in enumerate(ims): o.paste(m.crop((x0,y0,x1,y1)).resize((w,h),Image.LANCZOS),(w*i,0))
            f=f'assets/parts/{k}_0{n}.webp';o.save(R/f,quality=88,method=6);tot+=(R/f).stat().st_size;art[f'{k}_0{n}']=[f]+[round(v*U(k),2) for v in(x0-850,y0-850,x1-x0,y1-y0)]+([8,.898,'w',1] if len(ims)>1 else [])
        def at(k,x,y): a=math.radians(turn(q,k));u,v=(x-q['A'][k][0])*U(k),(y-q['A'][k][1])*U(k);return [round(u*math.cos(a)+v*math.sin(a),1),round(v*math.cos(a)-u*math.sin(a),1)]
        for k,v in q.get('G',{}).items(): gl[f'{k}_0{n}']=at(k,*v[:2])+list(v[2:])
        for k,(im,ce,ax,v,sq,*mode) in q.get('SP',{}).items():
            p=Image.fromarray(im);b=p.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox();kb=k.rstrip('2');u=U(kb);f=f'assets/parts/spin_{k}_0{n}.webp';p.crop(b).resize((round((b[2]-b[0])*K),round((b[3]-b[1])*K)),Image.LANCZOS).save(R/f,quality=88,method=6)
            art[f'spin_{k}_0{n}']=[f]+[round(x*u,2) for x in(b[0]-ce[0],b[1]-ce[1],b[2]-b[0],b[3]-b[1])];sp[f'{k}_0{n}']=at(kb,*ax)+[v,sq]+mode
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
