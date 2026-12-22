#!/usr/bin/env python3
"""src/ から単一の index.html を生成する。標準ライブラリのみ。

使い方: python3 tools/build.py [出力先(省略時 index.html)] [--variant prod|dev]
  dev: テスト版。セーブを本番と分け、「TEST版」と更新日時を表示する
"""
import argparse, json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
JS_ORDER = ['10_data', '12_item', '20_save', '25_audio', '26_bgm', '28_art', '30_robot', '40_battle', '45_fx', '50_drop', '60_garage', '62_workshop', '65_guide', '70_ui', '80_menu', '99_main']
PROD_KEY, DEV_KEY = "'tsugihagi-v1'", "'tsugihagi-dev-v1'"
# __BUILD_VER__ は公開時に tools/make_site.py が「コミットID・日時」に置き換える
BADGE = ('<div id="devBadge" style="position:absolute;left:50%;top:0;transform:translateX(-50%);z-index:8;background:#ff5c8a;color:#fff;'
         'font-size:10px;line-height:14px;padding:0 8px;border-radius:0 0 7px 7px;pointer-events:none;white-space:nowrap">TEST版 __BUILD_VER__</div>')


def build(variant):
    found = {p.stem for p in (ROOT / 'src/js').glob('*.js')}
    if found != set(JS_ORDER):
        sys.exit(f'JS_ORDER と src/js の中身が違います: {sorted(found ^ set(JS_ORDER))}')
    js = '{\n' + '\n'.join((ROOT / f'src/js/{n}.js').read_text(encoding='utf-8') for n in JS_ORDER) + '\n}'
    # イラスト素材（tools/art/make_assets.py が作る）。無ければ全部コードの絵で描く
    art = ROOT / 'assets/art.json'
    if js.count('const ART = {};') != 1:
        sys.exit('28_art.js の ART が見つかりません')
    if art.exists():
        table = json.loads(art.read_text(encoding='utf-8'))
        lost = [v[0] for v in table.values() if not (ROOT / v[0]).exists()]
        if lost:
            sys.exit(f'assets/art.json にあるのに、ファイルがありません: {lost}')
        js = js.replace('const ART = {};', 'const ART = ' + json.dumps(table, ensure_ascii=False) + ';')
    html = (ROOT / 'src/index.template.html').read_text(encoding='utf-8').replace('{{JS}}', js)
    if html.count(PROD_KEY) != 1 or html.count('<!--BADGE-->') != 1:
        sys.exit('セーブのキーか <!--BADGE--> が見つかりません')
    if variant == 'dev':
        html = html.replace(PROD_KEY, DEV_KEY).replace('<title>', '<title>[TEST] ', 1).replace('<!--BADGE-->', BADGE)
    return html


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('out', nargs='?', default=str(ROOT / 'index.html'))
    ap.add_argument('--variant', choices=['prod', 'dev'], default='prod')
    a = ap.parse_args()
    Path(a.out).write_text(build(a.variant), encoding='utf-8', newline='\n')
    print(f'built {a.variant}: {a.out}')
