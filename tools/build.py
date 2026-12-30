#!/usr/bin/env python3
"""src/ から単一の index.html を生成する。標準ライブラリのみ。

使い方: python3 tools/build.py [出力先(省略時 index.html)] [--variant prod|dev]
  --pwa <フォルダ>  index.html と assets を置いたフォルダに、アプリ用の manifest.webmanifest と sw.js を書き出す
  dev: テスト版。セーブを本番と分け、「TEST版」と更新日時を表示する
"""
import argparse, base64, hashlib, json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
# 20_save は読み込んだときにセーブを開くので、計算のファイルより後に置く
JS_ORDER = ['10_data', '11_data2', '13_data3', '14_data4', '16_data5', '17_moon', '18_extra', '77_combo', '19_drill', '22_tips', '15_story', '12_item', '25_audio', '26_bgm', '27_amb', '28_art', '29_face', '30_robot', '31_robot2', '32_town_art', '33_robot3', '34_collab', '35_limb', '36_shine', '37_feel', '38_steal', '40_battle', '41_drill', '42_modes', '44_fxtex', '45_fx', '43_fxart', '46_scene2', '39_show', '49_tell', '47_idle', '50_drop', '52_town', '54_gacha', '55_daily', '53_npc', '20_save', '24_note', '56_talk', '57_title', '58_home', '59_figure', '60_garage', '61_figs', '62_workshop', '63_trip', '64_tower', '65_guide', '66_town', '68_look_ui', '67_gacha_ui', '69_drill_ui', '70_ui', '72_advice', '73_life', '74_ease', '76_long', '78_master', '48_borrow', '80_menu', '82_note', '85_app', '86_perf', '87_diary', '99_main']
PROD_KEY, DEV_KEY = "'tsugihagi-v1'", "'tsugihagi-dev-v1'"
# __BUILD_VER__ は公開時に tools/make_site.py が「コミットID・日時」に置き換える
BADGE = ('<div id="devBadge" style="position:absolute;left:50%;top:0;transform:translateX(-50%);z-index:8;background:#ff5c8a;color:#fff;'
         'font-size:10px;line-height:14px;padding:0 8px;border-radius:0 0 7px 7px;pointer-events:none;white-space:nowrap">TEST版 __BUILD_VER__</div>')


# クレジットのお問い合わせ先。いまはTEST版だけに出す。本番にも出すときは、CONTACT_IN に 'prod' を足す
CONTACT, CONTACT_IN = 'tomorekey1111@gmail.com', ('dev',)


def build(variant):
    found = {p.stem for p in (ROOT / 'src/js').glob('*.js')}
    if found != set(JS_ORDER):
        sys.exit(f'JS_ORDER と src/js の中身が違います: {sorted(found ^ set(JS_ORDER))}')
    names = [m for n in JS_ORDER for m in re.findall(r'(?m)^(?:async )?function (\w+)', (ROOT / f'src/js/{n}.js').read_text(encoding='utf-8'))]
    if len(names) != len(set(names)):   # あとのものが、だまって前のものを消してしまうため
        sys.exit(f'同じ名前の関数があります: {sorted({n for n in names if names.count(n) > 1})}')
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
        # 絵を描きかえたら名前も変わるようにして、古い絵が残らないようにする
        for v in table.values():
            v[0] += '?v=' + hashlib.sha256((ROOT / v[0]).read_bytes()).hexdigest()[:8]
        js = js.replace('const ART = {};', 'const ART = ' + json.dumps(table, ensure_ascii=False) + ';')
    # 音楽（tools/bgm/make_bgm.py が作る）。無い曲は合成で鳴らす
    if js.count('const BGMF = {};') != 1:
        sys.exit('26_bgm.js の BGMF が見つかりません')
    songs = json.loads((ROOT / 'assets/bgm.json').read_text(encoding='utf-8'))
    for v in songs.values():
        v[0] += '?v=' + hashlib.sha256((ROOT / v[0]).read_bytes()).hexdigest()[:8]
    js = js.replace('const BGMF = {};', 'const BGMF = ' + json.dumps(songs) + ';')
    # ボスに勝ったときの曲（tools/bgm/make_win.py が作る）。章の番号ごとに1つ
    if js.count('const WINF = {};') != 1:
        sys.exit('26_bgm.js の WINF が見つかりません')
    wins = {f.stem[3:]: f'assets/bgm/{f.name}?v=' + hashlib.sha256(f.read_bytes()).hexdigest()[:8] for f in sorted((ROOT / 'assets/bgm').glob('win*.ogg'))}
    js = js.replace('const WINF = {};', 'const WINF = ' + json.dumps(wins) + ';')
    if js.count("const CONTACT = '';") != 1:
        sys.exit('57_title.js の CONTACT が見つかりません')
    if variant in CONTACT_IN:
        js = js.replace("const CONTACT = '';", f"const CONTACT = '{CONTACT}';")
    # 環境音（tools/se/make_amb.py が作る）
    if js.count('const AMBF = {};') != 1:
        sys.exit('27_amb.js の AMBF が見つかりません')
    ambs = {f.stem: f'assets/amb/{f.name}?v=' + hashlib.sha256(f.read_bytes()).hexdigest()[:8] for f in sorted((ROOT / 'assets/amb').glob('*.ogg'))}
    js = js.replace('const AMBF = {};', 'const AMBF = ' + json.dumps(ambs) + ';')
    # 効果音（tools/se/make_se.py が作る）
    if js.count('const SEF = {};') != 1:
        sys.exit('25_audio.js の SEF が見つかりません')
    se = json.loads((ROOT / 'assets/se.json').read_text(encoding='utf-8'))
    se['file'] += '?v=' + hashlib.sha256((ROOT / se['file']).read_bytes()).hexdigest()[:8]
    # 必殺の専用音（tools/se/make_special.py が作る）
    se['cut'] = {f.stem[3:]: f'assets/cut/{f.name}?v=' + hashlib.sha256(f.read_bytes()).hexdigest()[:8] for f in sorted((ROOT / 'assets/cut').glob('se_*.ogg'))}
    js = js.replace('const SEF = {};', 'const SEF = ' + json.dumps(se) + ';')
    # ボタンと枠の絵（tools/art/make_ui.py が作る）。小さいので、ページに埋めこむ
    ui = ''.join(f'--u-{f.stem}:url(data:image/webp;base64,{base64.b64encode(f.read_bytes()).decode()});' for f in sorted((ROOT / 'assets/ui').glob('*.webp')))
    html = (ROOT / 'src/index.template.html').read_text(encoding='utf-8').replace('{{UI}}', ':root{' + ui + '}').replace('{{JS}}', js)
    if html.count(PROD_KEY) != 1 or html.count('<!--BADGE-->') != 1:
        sys.exit('セーブのキーか <!--BADGE--> が見つかりません')
    if variant == 'dev':
        html = html.replace(PROD_KEY, DEV_KEY).replace('<title>', '<title>[TEST] ', 1).replace('<!--BADGE-->', BADGE)
    return html


def pwa(site, variant):
    """公開するフォルダの中身から、オフライン用の一覧と版を作る"""
    site, dev = Path(site), variant == 'dev'
    name = 'ツギハギロボ！' + ('（TEST）' if dev else '')
    icon = lambda s, p='any': {'src': f'assets/icons/icon-{s}{"-mask" if p == "maskable" else ""}.png', 'sizes': f'{s}x{s}', 'type': 'image/png', 'purpose': p}
    # id は書かない。書くとサイトの先頭からの場所になり、ほかのアプリと同じものと見なされる（省くと start_url になる）
    man = {'name': name, 'short_name': 'TESTロボ' if dev else 'ツギハギロボ', 'lang': 'ja', 'start_url': './', 'scope': './', 'display': 'fullscreen', 'orientation': 'any',
           'background_color': '#16212b', 'theme_color': '#16212b', 'icons': [icon(192), icon(512), icon(512, 'maskable')]}
    (site / 'manifest.webmanifest').write_text(json.dumps(man, ensure_ascii=False), encoding='utf-8', newline='\n')
    html = (site / 'index.html').read_text(encoding='utf-8')
    art = [v[0] for v in json.loads((ROOT / 'assets/art.json').read_text(encoding='utf-8')).values() if not v[0].startswith('assets/cut/')] + ['assets/se.ogg']   # 必殺の絵と音は、使ったときに残す
    files, h = ['./', 'manifest.webmanifest'], hashlib.sha256(html.encode() + (site / 'manifest.webmanifest').read_bytes())
    for f in art + [f'assets/icons/icon-{s}.png' for s in (180, 192, 512)]:
        data = (site / f).read_bytes()
        h.update(data)
        files.append(f + ('?v=' + hashlib.sha256(data).hexdigest()[:8] if f in art else ''))
    lost = [f for f in files if '?v=' in f and f not in html]
    if lost:
        sys.exit(f'index.html と絵の版が合いません。先にビルドしてください: {lost[:3]}')
    sw = (ROOT / 'src/sw.js').read_text(encoding='utf-8').replace('__PREFIX__', f'tsugihagi-{variant}-').replace('__VERSION__', h.hexdigest()[:12]).replace('__FILES__', json.dumps(files))
    (site / 'sw.js').write_text(sw, encoding='utf-8', newline='\n')
    print(f'pwa {variant}: {len(files)} files')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('out', nargs='?', default=str(ROOT / 'index.html'))
    ap.add_argument('--variant', choices=['prod', 'dev'], default='prod')
    ap.add_argument('--pwa')
    a = ap.parse_args()
    if a.pwa:
        pwa(a.pwa, a.variant)
        sys.exit()
    Path(a.out).write_text(build(a.variant), encoding='utf-8', newline='\n')
    print(f'built {a.variant}: {a.out}')
