"""画像生成AI（Gemini）で作った背景を、ゲーム用にする。
使い方：python3 tools/art/ai_scene.py
tools/art/ai_src/bg_番号.jpg → assets/bg/bg_番号.webp。art.json の2つ目の値 1 は「地面までふくむ1枚の絵」のしるし。
"""
import json
from pathlib import Path
from PIL import Image, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = Path(__file__).resolve().parent / 'ai_src'

# ロボが見分けやすいように、細かい所の明暗を弱める（SOFT）。白っぽいロボが溶けこむ所は、少し暗くする（DARK）
SOFT, DARK = .24, {7: .9, 8: .92, 9: .8, 14: .92}
def tone(im, n): im = Image.blend(im, im.filter(ImageFilter.GaussianBlur(26)), SOFT); return ImageEnhance.Brightness(im).enhance(DARK[n]) if n in DARK else im

if __name__ == '__main__':
    p = ROOT / 'assets/art.json'; art = json.loads(p.read_text(encoding='utf-8')); total = 0
    for f in sorted(SRC.glob('bg_[0-9][0-9].jpg')):
        n = int(f.stem[3:]); o = f'assets/bg/bg_{n}.webp'; tone(Image.open(f).convert('RGB'), n).save(ROOT / o, quality=86, method=6); art[f'bg_{n}'] = [o, 1]; k = (ROOT / o).stat().st_size // 1024; total += k; print(f.name, k, 'KB')
    p.write_text(json.dumps(art, ensure_ascii=False, indent=1) + '\n', encoding='utf-8'); print('合計', total, 'KB')
