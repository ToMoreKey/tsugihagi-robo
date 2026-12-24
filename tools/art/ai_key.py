"""素材シートの緑の背景を抜く道具。ai_robots.py と ai_scene.py が使う"""
import cv2
import numpy as np
from PIL import Image, ImageDraw


def key(path):
    a=np.array(Image.open(path).convert('RGB')).astype(np.float32);bg=np.median(np.concatenate([a[:12].reshape(-1,3),a[-12:].reshape(-1,3)]),0)
    k=a[...,1]-np.maximum(a[...,0],a[...,2]);kb=bg[1]-max(bg[0],bg[2]);al=1-np.clip((k-12)/(kb*.72-12),0,1);al[np.linalg.norm(a-bg,axis=2)<26]=0
    m=np.maximum(al,.02)[...,None];f=np.clip((a-bg*(1-m))/m,0,255);f[...,1]=np.where(al<.999,np.minimum(f[...,1],np.maximum(f[...,0],f[...,2])*1.03),f[...,1])
    return np.dstack([f,al*255]).astype(np.uint8)
def Mk(sz,*ps):
    W,H=sz;m=Image.new('L',(W*4,H*4));d=ImageDraw.Draw(m)
    for p in ps: d.polygon([(x*4,y*4) for x,y in p],fill=255)
    return np.array(m.resize((W,H),1)).astype(np.float32)/255
def raw_of(p): a = np.array(Image.open(p).convert('RGB')).astype(np.float32); return a, np.median(a[:12].reshape(-1, 3), 0)
def solid(a, bg, c, ex):   # 緑や黄緑の装甲が透けないように、背景から3px以上はなれた所は不透明にする。ex＝半透明のまま残す所
    b = (np.linalg.norm(a - bg, axis=2) < 24).astype(np.uint8); k, l, st, _ = cv2.connectedComponentsWithStats(b); b = np.isin(l, [i for i in range(1, k) if st[i, 4] > 25]).astype(np.uint8)
    far = (cv2.dilate(b, np.ones((7, 7), np.uint8)) == 0) & ((Mk((a.shape[1], a.shape[0]), *ex) < .5) if ex else True); return np.where(far[..., None], np.dstack([a, np.full(a.shape[:2], 255)]).astype(np.uint8), c)
