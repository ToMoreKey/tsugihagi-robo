#!/usr/bin/env python3
"""公開用サイトを組み立てる（GitHub Actions から使う）。標準ライブラリのみ。

  python3 tools/make_site.py --main <mainのチェックアウト> --dev <devのチェックアウト> --out <出力先>
  出力先/      … 本番（main の index.html）。まだ無ければ「準備中」のページ
  出力先/dev/  … テスト版
"""
import argparse, os, shutil, subprocess, sys
from pathlib import Path
SOON = '<!DOCTYPE html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ツギハギロボ！</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;background:#31434f;color:#fff3d6;font:700 18px/1.8 sans-serif"><h1>ツギハギロボ！</h1><p>ただいま準備中です</p></body></html>'


def version(src):
    try:
        return subprocess.check_output(['git', '-C', src, 'log', '-1', '--format=%h %cd', '--date=format-local:%m/%d %H:%M'],
                                       env=dict(os.environ, TZ='Asia/Tokyo'), text=True).strip()
    except (OSError, subprocess.CalledProcessError):
        return 'unknown'


def main():
    ap = argparse.ArgumentParser()
    for k in ('main', 'dev', 'out'):
        ap.add_argument('--' + k, required=True)
    a = ap.parse_args()
    out = Path(a.out)
    shutil.rmtree(out, ignore_errors=True)
    (out / 'dev').mkdir(parents=True)
    (out / '.nojekyll').touch()
    prod = Path(a.main) / 'index.html'
    (out / 'index.html').write_text(prod.read_text(encoding='utf-8') if prod.exists() else SOON, encoding='utf-8', newline='\n')
    page = out / 'dev/index.html'
    subprocess.check_call([sys.executable, str(Path(a.dev) / 'tools/build.py'), str(page), '--variant', 'dev'])
    page.write_text(page.read_text(encoding='utf-8').replace('__BUILD_VER__', version(a.dev)), encoding='utf-8', newline='\n')
    for src, dst in ((a.main, out), (a.dev, out / 'dev')):
        if (Path(src) / 'assets').is_dir():
            shutil.copytree(Path(src) / 'assets', dst / 'assets')
    # アプリ用のファイル。まだ対応していない版（src/sw.js がない）では作らない
    for src, dst, variant in ((a.main, out, 'prod'), (a.dev, out / 'dev', 'dev')):
        if (Path(src) / 'src/sw.js').exists():
            subprocess.check_call([sys.executable, str(Path(src) / 'tools/build.py'), '--pwa', str(dst), '--variant', variant])
    # 試し用のAndroidアプリの自動更新が見る一覧（TEST版だけ）
    if (Path(a.dev) / 'tools/app_files.py').exists():
        sys.path.insert(0, str(Path(a.dev) / 'tools'))
        from app_files import listing, used
        listing(out / 'dev', used(out / 'dev', page.read_text(encoding='utf-8')), a.dev, version(a.dev))
    print('site built:', out)


if __name__ == '__main__':
    main()
