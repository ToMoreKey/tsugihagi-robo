"""Android用のアプリに入れるファイルと、その一覧（app.txt）。APKを作るとき（build_apk.py）と、自動更新のためにサイトへ置くとき（make_site.py）に使う。読む側は android/ の Updater.java"""
import hashlib, re, subprocess
from pathlib import Path
SHELL = 1   # このゲームが必要とする、アプリの外側（Java）の版。Updater.java の SHELL と合わせる
SITE = 'https://tomorekey.github.io/tsugihagi-robo/dev/'


def used(root, html):
    """ページが使うファイルの名前。足りなければ止める"""
    a = [f.relative_to(root).as_posix() for f in sorted((Path(root) / 'assets').rglob('*')) if f.is_file() and f.suffix in ('.webp', '.ogg', '.png')]
    a = [r for r in a if r in html]; lost = set(re.findall(r'assets/[\w/.-]+\.(?:webp|ogg)', html)) - set(a)
    assert not lost, f'{len(lost)}個のファイルが足りません'
    return a


def listing(www, names, src, ver):
    """一覧を www/app.txt に書く。at は、もとになったコミットの時こく（新しい古いを比べるため）"""
    try: at = subprocess.check_output(['git', '-C', str(src), 'log', '-1', '--format=%ct'], text=True).strip()
    except (OSError, subprocess.CalledProcessError): at = '0'   # Gitの外（テスト）。アプリは、この一覧を使わない
    rows = [f'at {at}', f'ver {ver}', f'shell {SHELL}']
    for n in ['index.html', *names]: b = (Path(www) / n).read_bytes(); rows.append(f'file {hashlib.sha256(b).hexdigest()} {len(b)} {n}')
    (Path(www) / 'app.txt').write_text('\n'.join(rows) + '\n', encoding='utf-8', newline='\n')
