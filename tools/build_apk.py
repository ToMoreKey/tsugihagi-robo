#!/usr/bin/env python3
"""Android用のアプリ（APK）を組み立てる:  python3 tools/build_apk.py 出力先.apk --key 鍵.keystore --code 1 [--variant prod]

外部ライブラリは使わない。使う道具は、Ubuntuの公式の置き場にあるAndroidの道具だけ（どれも Apache License 2.0）:
  apt-get install aapt zipalign apksigner dalvik-exchange libandroid-23-java default-jdk
鍵はリポジトリに入れない。合い言葉は環境変数 TG_KEYPASS で渡す。鍵を変えると、入れてあるアプリに上書きできなくなる"""
import argparse, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent
JAR = '/usr/lib/android-sdk/platforms/android-23/android.jar'
ID, MIN, TARGET = 'io.github.tomorekey.tsugihagirobo', 26, 34


def run(*a, **k): subprocess.run([str(x) for x in a], check=True, **k)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out'); ap.add_argument('--key', required=True); ap.add_argument('--code', type=int, required=True); ap.add_argument('--variant', choices=['prod', 'dev'], default='dev')
    a = ap.parse_args(); dev = a.variant == 'dev'
    sys.path.insert(0, str(ROOT / 'tools'))
    from make_site import version
    ver = version(str(ROOT))
    with tempfile.TemporaryDirectory() as t:
        t = Path(t); www = t / 'assets/www'; res = t / 'res'; www.mkdir(parents=True)
        run(sys.executable, ROOT / 'tools/build.py', www / 'index.html', '--variant', a.variant)
        html = (www / 'index.html').read_text(encoding='utf-8').replace('__BUILD_VER__', f'{ver} APK{a.code}')
        (www / 'index.html').write_text(html, encoding='utf-8', newline='\n')
        lost = 0
        for f in sorted((ROOT / 'assets').rglob('*')):   # ページが使うものだけを入れる
            r = f.relative_to(ROOT).as_posix()
            if f.is_file() and f.suffix in ('.webp', '.ogg', '.png') and r in html: (www / r).parent.mkdir(parents=True, exist_ok=True); shutil.copy(f, www / r)
        for r in set(re.findall(r'assets/[\w/.-]+\.(?:webp|ogg)', html)): lost += not (www / r).exists()
        assert not lost, f'{lost}個のファイルが足りません'
        # アイコン。まるく切られても顔が欠けないように、少し小さくして、同じ色の地に置く
        im = Image.open(ROOT / 'assets/icons/icon-512-mask.png').convert('RGB'); bg = im.getpixel((3, 3)); fg = Image.new('RGB', (432, 432), bg); fg.paste(im.resize((390, 390), Image.LANCZOS), (21, 21))
        for d in ('values', 'mipmap-anydpi-v26', 'mipmap-xxxhdpi', 'drawable-xxxhdpi'): (res / d).mkdir(parents=True)
        fg.save(res / 'drawable-xxxhdpi/icon_fg.png'); im.resize((192, 192), Image.LANCZOS).save(res / 'mipmap-xxxhdpi/icon.png')
        (res / 'mipmap-anydpi-v26/icon.xml').write_text('<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/icon" /><foreground android:drawable="@drawable/icon_fg" /></adaptive-icon>', encoding='utf-8')
        (res / 'values/game.xml').write_text('<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="icon">#%02x%02x%02x</color><color name="back">#16212b</color><style name="Game" parent="@android:style/Theme.Material.NoActionBar.Fullscreen"><item name="android:windowBackground">@color/back</item></style></resources>' % bg, encoding='utf-8')
        man = (ROOT / 'android/AndroidManifest.xml').read_text(encoding='utf-8').replace('__ID__', ID + ('.test' if dev else '')).replace('__NAME__', 'ツギハギTEST' if dev else 'ツギハギロボ！')
        (t / 'AndroidManifest.xml').write_text(man, encoding='utf-8')
        (t / 'cls').mkdir()
        run('javac', '-encoding', 'UTF-8', '-source', '8', '-target', '8', '-Xlint:-options', '-bootclasspath', JAR, '-d', t / 'cls', *(ROOT / 'android/src').rglob('*.java'))
        run('dalvik-exchange', '--dex', f'--min-sdk-version={MIN}', f'--output={t / "classes.dex"}', t / 'cls')
        run('aapt', 'package', '-f', '-M', t / 'AndroidManifest.xml', '-S', res, '-A', t / 'assets', '-I', JAR, '-F', t / 'a.apk', '-0', 'ogg', '-0', 'webp', '-0', 'arsc',
            '--min-sdk-version', MIN, '--target-sdk-version', TARGET, '--version-code', a.code, '--version-name', f'0.{a.code}' + ('-test' if dev else ''), stdout=subprocess.DEVNULL)
        run('aapt', 'add', t / 'a.apk', 'classes.dex', cwd=t, stdout=subprocess.DEVNULL)
        run('zipalign', '-f', '4', t / 'a.apk', t / 'b.apk')
        run('apksigner', 'sign', '--ks', a.key, '--ks-pass', 'env:TG_KEYPASS', '--out', a.out, t / 'b.apk')
        run('apksigner', 'verify', a.out)
    Path(a.out + '.idsig').unlink(missing_ok=True)
    print(f'{a.out}: {os.path.getsize(a.out) / 1e6:.1f} MB  {ver}')


if __name__ == '__main__':
    main()
