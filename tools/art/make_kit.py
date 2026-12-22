#!/usr/bin/env python3
"""イラスト生成キット（tools/art_kit/）の下絵と作業一覧を作る。playwright が必要。

  python3 tools/art/make_kit.py
  → tools/art_kit/refs/*.png（下絵）、jobs.json（作業一覧）、prompts.md（1枚ずつ頼むとき用）

下絵は、いまのゲームの絵を1024×1024に大きく描き出したもの。生成AIには「同じ形・同じ向きのまま描き直す」編集をさせる。
"""
import base64, json, shutil, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools'))
from build import JS_ORDER
KIT, SIZE = ROOT / 'tools/art_kit', 1024
GREEN, MAGENTA = '#00ff00', '#ff00ff'

STYLE = ('ゲーム用の2Dイラスト。はたらく機械をモチーフにした、2.5頭身の丸みのある親しみやすいロボット。'
         '太めでなめらかな濃紺の輪郭線、アニメ塗りに少しだけ金属の質感（やわらかいハイライト、リベット、溶接の跡、細かい擦り傷）。光は左上から。'
         '色は下絵の配色を守り、はっきり明るく。既存の作品・商品のキャラクターやロゴに似せない。文字・数字・ロゴ・透かしは入れない。')
SERIES = [
    ('ブリキ系', 'なつかしいブリキのおもちゃのロボ。空色の塗装が少しはげて、下の金属が見えている'),
    ('ガリガ系', '掘削機がモチーフ。オレンジの重機の塗装、黄色と黒の警戒しま、乾いた土の汚れ'),
    ('クレーン系', '港のクレーンと貨物船がモチーフ。赤と白の塗装、海風でできた軽いさび'),
    ('ザクリ系', '林業の機械がモチーフ。深い緑の塗装、木の切り株と若葉、おがくずの汚れ'),
    ('ボルト系', '発電機がモチーフ。黄色の塗装、銅の巻き線、水色に光る電気'),
    ('スター系', '宇宙ロケットがモチーフ。白い機体に紺と赤のライン、つやのあるなめらかな装甲'),
    ('マリン系', '潜水服と潜水艇がモチーフ。青緑の塗装、真ちゅうの金具、海の泡でついた白いしみ'),
]
SLOT = {'head': 'あたま（首まで。胴体は描かない）', 'armR': '手前側のうで（肩の丸い関節から先まで。胴体は描かない）', 'armL': '奥側のうで（肩の丸い関節から先まで。胴体は描かない）',
        'body': 'どうたい（頭・うで・脚は描かない）', 'legs': 'きゃくぶ（腰の接続部から足先まで。胴体は描かない）'}
DESC = {
    'head_00': '丸みのある箱形の頭。黒いバイザーの中に、丸い目が2つ光る。頭の上に赤い玉のアンテナ', 'armR_00': '丸い肩、短いうで、大きな丸いグローブのようなこぶし', 'armL_00': '丸い肩に、豆鉄砲のような短い筒の大砲',
    'body_00': '丸い箱形の胴体。中央に針が1本のメーター', 'legs_00': '短い2本の脚に、丸くて大きなブーツ',
    'head_01': 'ヘルメット形の頭。額にまるい投光器、細い黒いバイザーに赤い光', 'armR_01': '丸い肩、太いうで、先に大きな金属のドリル（らせんのみぞ）', 'armL_01': '丸い肩に、ショベルカーのバケットのつめ',
    'body_01': '上が広い台形の胴体。中央に赤く光る炉心、下に黄色と黒の警戒しま', 'legs_01': '左右に長いキャタピラ。オレンジの転輪が4つ',
    'head_02': '船の操舵室のような白い頭に、赤いひさし。黒いバイザーに黄色い目が2つ、横に丸窓。上に赤と白の煙突', 'armR_02': '丸い肩から、ななめ上にのびる赤いトラス構造のクレーン。先からワイヤーで大きな金属のフックが下がる', 'armL_02': '丸い肩に、銛撃ち銃のような砲身。先に銀色の船のいかり',
    'body_02': '赤い貨物コンテナの胴体（縦の波板）。中央に白い帯と、水色に光る丸いコア', 'legs_02': '赤と白の小さな船の形をした台座。後ろに金属のスクリュープロペラ',
    'head_03': '木の切り株の頭に、緑の帽子のようなふち。大きな黄色い一つ目。頭の上に若葉が1枚', 'armR_03': '丸い肩、緑のうで、先に大きなチェーンソー（銀のバーとぎざぎざの刃）', 'armL_03': '丸い肩に、緑の釘打ち機。先に太い銀の釘',
    'body_03': 'むき出しのエンジンの胴体。横に冷却フィン、中央に大きなファン、左に排気管', 'legs_03': '金属のコイルばねの2本脚に、緑の丸い足',
    'head_04': '黄色い箱形の頭。黒いバイザーに水色の目が2つ。上に銅線を巻いたコイルが2本、間に小さな放電', 'armR_04': '丸い肩、黄色いうで。先に音叉のような2本の電極、間に水色の稲妻', 'armL_04': '丸い肩に、溶接トーチのような細い筒。先に水色の光の玉',
    'body_04': '灰色の枠に黄色いパネルの胴体。中央に水色に光る丸い発電コアと稲妻の印、左に銅の巻き線', 'legs_04': '宙に浮く黄色い磁気浮上の台座。水色に光る窓が3つ、下に淡い水色の光',
    'head_05': '宇宙飛行士のような白い丸いヘルメット。紺色の大きなバイザーにピンクの目が2つ、横に赤い耳当て、上に小さなパラボラアンテナ', 'armR_05': '白い丸い肩に、紺色の太いロケットランチャーの筒。先に赤い弾頭', 'armL_05': '紺の丸い肩に、白い流線形の銃。先からピンクのレーザーの刃',
    'body_05': '白い宇宙船の胴体。中央に青く光る丸窓、下は紺色、後ろに赤い尾翼', 'legs_05': '白いロケットエンジンの2本脚。横に赤い小さな羽根、足の裏から短いオレンジの噴射炎',
    'mob_1': 'スクラップの箱でできた小さなザコロボ。横長の黒いバイザーに赤い目が2つ、上にとがった鉄くず、下に小さな車輪が2つ', 'mob_2': '港に浮く、赤と白のブイの小さなザコロボ。上に黄色いランプ、水色の一つ目、紺色の浮き輪',
    'mob_3': '木の切り株の小さなザコロボ。上に年輪と若葉、黒いバイザーに黄色い目が2つ、根っこの足が2本', 'mob_4': '丸い小鳥の形をした、黄色い電池の小さなザコロボ。大きな丸い目、茶色のくちばし、体に稲妻の印、細い脚が2本',
    'mob_5': '小さな人工衛星のザコロボ。白い箱形の体にピンクの一つ目、左右に青い太陽電池パネル、上に赤いランプ',
    'head_06': '潜水ヘルメットの丸い頭。真ちゅうの丸窓の中に黄緑の目が2つ。上に水色のレンズの潜望鏡', 'armR_06': '丸い肩、青緑の太い筒。先から黄色い魚雷が顔を出している',
    'body_06': '丸い潜水艇の胴体。中央に真ちゅう枠の丸窓、左に赤いバルブ', 'armL_06': '丸い肩、タコのようにふくらんだうで。先は墨を噴く黒い口', 'legs_06': '真ちゅうの短い2本脚に、青緑の大きな水かき',
    'mob_6': '海底を掘る小さなカニのザコロボ。朱色の甲ら、黒いバイザーに水色の目が2つ、左にはさみ、右に小さなドリル',
}
BG = {
    1: '夕方前の、青緑から淡い黄色へ変わる空。大きな白い太陽。機械のがれきが山のように積もった、広いスクラップ置き場', 2: '紫からオレンジへ変わる夕焼けの港。沈む大きな太陽と海、遠くに並ぶ大型の港湾クレーンの影、手前に積まれた色とりどりのコンテナ',
    3: '木もれ日がななめに差す、深い緑の森。遠くに針葉樹の列、手前に太い大木の幹', 4: '夜の雷雲の下の、大きなコンクリートのダム。いくつもの水門から水が落ちる。手前に送電の鉄塔',
    5: '雲の上の星空。紺から桃色へ変わる空、大きな月、発射台に立つ白いロケットと赤い整備塔、ふわふわの雲海',
    6: '海の底の、ガラス天井のトンネル。青緑の海に差す光のすじ、魚の影、ゆれる海藻、壁に並んだ丸い灯り',
}
BG_FN = {1: 'scrapyard', 2: 'harbor', 3: 'forest', 4: 'dam', 5: 'rocketBase', 6: 'seaTunnel'}

JS = '''([kind, id, slot, series, bg, S]) => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1200; const c = cv.getContext('2d', { willReadFrequently: true });
  // 湯気や光など半透明のものは、背景色とまざるので下絵に描かない
  const soft = q => { if (!['head_02', 'armL_04', 'armL_05', 'legs_04'].includes(id)) return; for (const [fn, st] of [['fill', 'fillStyle'], ['stroke', 'strokeStyle']]) { const f = q[fn].bind(q); q[fn] = () => { if (!String(q[st]).startsWith('rgba')) f(); }; } };
  const draw = q => { soft(q); if (kind === 'part') DRAW[slot][series](q, PAL[series], 0, 0); else if (kind === 'mob') { if (series === 1) { q.scale(-1, 1); drawMob(q, 0, 0, 1, {}, 1); } else { q.translate(0, -8); MOB_ART[series](q, 0); } }
    else { q.translate(0, -GROUND); for (const s of ['armL', 'legs', 'body', 'head', 'armR']) { q.save(); q.translate(...JOINT[s]); if (s[0] === 'a') q.rotate(.22); DRAW[s][series](q, PAL[series], 0, 0); q.restore(); } } };
  // 1) 大きさを測る（影は除く）
  const K = 5; c.save(); c.translate(600, 860); c.scale(K, K); const el = c.ellipse; if (kind === 'mob') { const f = c.fill.bind(c); c.fill = () => { if (c.fillStyle !== 'rgba(0, 0, 0, 0.28)') f(); }; } draw(c); c.restore();
  const d = c.getImageData(0, 0, 1200, 1200).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let y = 0; y < 1200; y++) for (let x = 0; x < 1200; x++) if (d[(y * 1200 + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const box = [(x0 - 600) / K, (y0 - 860) / K, (x1 + 1 - 600) / K, (y1 + 1 - 860) / K];
  // 2) 中央に大きく描く
  const o = document.createElement('canvas'); o.width = o.height = S; const g = o.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, S, S); const w = box[2] - box[0], h = box[3] - box[1], k = S * .8 / Math.max(w, h);
  if (kind === 'mob') { const f = g.fill.bind(g); g.fill = () => { if (g.fillStyle !== 'rgba(0, 0, 0, 0.28)') f(); }; } g.translate(S / 2 - (box[0] + w / 2) * k, S / 2 - (box[1] + h / 2) * k); g.scale(k, k); draw(g); return { box: box.map(v => Math.round(v * 100) / 100), png: o.toDataURL('image/png').split(',')[1] };
}'''
# コマ絵にする部品：周期（秒）、コマ数、進め方（t=いつも / w=歩くときだけ / pp=行って戻る / r=ちらつき）
ANIM = {
    'armR_01': (.423, 6, 't'), 'armR_02': (2.856, 7, 'pp'), 'armR_03': (.267, 4, 't'), 'armR_04': (.5, 5, 'r'),
    'head_04': (.6, 4, 'r'), 'head_05': (3.927, 6, 'pp'), 'body_03': (.5236, 6, 't'),
    'legs_00': (.8976, 8, 'w'), 'legs_01': (.5236, 6, 'w'), 'legs_02': (1.047, 5, 'pp'), 'legs_03': (.8976, 8, 'w'), 'legs_05': (.2094, 4, 't'), 'legs_06': (.8976, 8, 'w'),
}
FRAMEJS = '''([id, slot, series, bg, S, period, n, mode, blink]) => {
  // t をずらして n コマ描く。大きさと位置は全コマ共通
  const soft = q => { if (!['head_02', 'armL_04', 'armL_05', 'legs_04'].includes(id)) return; for (const [fn, st] of [['fill', 'fillStyle'], ['stroke', 'strokeStyle']]) { const f = q[fn].bind(q); q[fn] = () => { if (!String(q[st]).startsWith('rgba')) f(); }; } };
  const at = i => mode === 'pp' ? period * (-.25 + .5 * i / (n - 1)) + (id === 'armR_02' ? 0 : period * .25) : mode === 'r' ? [.02, .31, .47, .74, .93][i] * 1.3 : period * i / n, W0 = mode === 'w' ? 1e-6 : 0;
  const draws = Array.from({ length: n }, (_, i) => q => DRAW[slot][series](q, PAL[series], mode === 'w' ? 0 : at(i), mode === 'w' ? at(i) + (i ? 0 : W0) : 0));
  if (blink && mode === 'w') draws.push(q => DRAW[slot][series](q, PAL[series], 0, 0)); else if (blink) draws.push(q => DRAW[slot][series](q, { ...PAL[series], eye: series === 5 ? '#24356c' : '#2b3a47' }, 0, 0));
  const cv = document.createElement('canvas'); cv.width = cv.height = 1200; const c = cv.getContext('2d', { willReadFrequently: true }), K = 5; soft(c); c.translate(600, 700); c.scale(K, K); for (const d of draws) d(c);
  const d = c.getImageData(0, 0, 1200, 1200).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let y = 0; y < 1200; y++) for (let x = 0; x < 1200; x++) if (d[(y * 1200 + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const box = [(x0 - 600) / K - 1, (y0 - 700) / K - 1, (x1 + 1 - 600) / K + 1, (y1 + 1 - 700) / K + 1], w = box[2] - box[0], h = box[3] - box[1], k = S * .8 / Math.max(w, h), ox = S / 2 - (box[0] + w / 2) * k, oy = S / 2 - (box[1] + h / 2) * k;
  return { box, view: [ox, oy, k], png: draws.map(dr => { const o = document.createElement('canvas'); o.width = o.height = S; const g = o.getContext('2d'); soft(g); g.fillStyle = bg; g.fillRect(0, 0, S, S); g.translate(ox, oy); g.scale(k, k); dr(g); return o.toDataURL('image/png').split(',')[1]; }) };
}'''
BGJS = '''([fn, wide]) => { W = wide ? 1240 : 694; V = { scroll: 60 }; const o = document.createElement('canvas'); o.width = wide ? 2688 : 1376; o.height = 768; const g = o.getContext('2d'); const k = 768 / 344; g.scale(k, k); g.translate(0, 10); window[fn](g, 1); return o.toDataURL('image/png').split(',')[1]; }'''


def main():
    refs = KIT / 'refs'; shutil.rmtree(refs, ignore_errors=True); refs.mkdir(parents=True)
    old = {}
    if (KIT / 'jobs.json').exists():
        old = {j['name']: j['status'] for j in json.loads((KIT / 'jobs.json').read_text(encoding='utf-8'))}
    js = '\n'.join((ROOT / f'src/js/{n}.js').read_text(encoding='utf-8') for n in JS_ORDER)
    html = (ROOT / 'src/index.template.html').read_text(encoding='utf-8').replace('{{JS}}', js)
    jobs = []
    with sync_playwright() as pw:
        exe = shutil.which('google-chrome')
        b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
        p = b.new_page(); p.set_content(html); p.wait_for_timeout(400)

        def guide(name, kind, slot, series):
            bg = MAGENTA if (kind != 'mob' and series == 3) or name == 'mob_3' else GREEN
            r = p.evaluate(JS, [kind, name, slot, series, bg, SIZE]); (refs / f'{name}.png').write_bytes(base64.b64decode(r['png'])); return bg, r['box']

        def add(name, kind, aspect, prompt, reference, **kw):
            jobs.append({'name': name, 'kind': kind, 'aspect': aspect, 'base_image': f'refs/{name}.png', 'reference_images': reference, 'output': f'output/{name}.png', 'status': old.get(name, 'todo'), **kw, 'prompt': prompt})
        bgtxt = lambda bg: f"背景は下絵と同じ、むらのない単色の{'緑（#00FF00）' if bg == GREEN else 'マゼンタ（#FF00FF）'}で塗りつぶす。影・地面・効果線・背景への色の映り込みは描かない。"
        keep = '下絵と同じ向き（右向き）・同じ形・同じ大きさ・同じ位置のまま描き直す。下絵の外にはみ出す部品を足さない。'
        # 第1便：画風の見本
        bg, box = guide('style_0', 'full', None, 0)
        add('style_0', 'style', '1:1', f'{STYLE}\n下絵のロボット（{SERIES[0][1]}）を、完成したゲームイラストに描き直す。{keep}\n{bgtxt(bg)}正方形（1:1）。', [], chroma=bg)
        for n, (sname, sdesc) in enumerate(SERIES):
            for slot in SLOT:
                name = f'{slot}_0{n}'; bg, box = guide(name, 'part', slot, n)
                add(name, 'part', '1:1', f'{STYLE}\nロボットの部品を1つだけ描く：{SLOT[slot]}。{DESC[name]}。シリーズの雰囲気：{sdesc}。\n画風は参照画像 output/style_0.png にそろえる。{keep}ほかの部品は描かない。\n{bgtxt(bg)}正方形（1:1）。', ['output/style_0.png'], box=box, chroma=bg)
        # コマ絵の下絵（paint.py 用）。最後に、頭は目を消した「まばたき」、歩く脚は止まっているときのコマを付ける
        (refs / 'anim').mkdir(); anim = {}
        for n in range(len(SERIES)):
            for slot in SLOT:
                name = f'{slot}_0{n}'
                if name not in ANIM and slot != 'head': continue
                period, cnt, mode = ANIM.get(name, (1, 1, 't')); bg = MAGENTA if n == 3 else GREEN
                r = p.evaluate(FRAMEJS, [name, slot, n, bg, 768, period, cnt, mode, slot == 'head' or mode == 'w'])
                for i, png in enumerate(r['png']): (refs / 'anim' / f'{name}_{i}.png').write_bytes(base64.b64decode(png))
                anim[name] = {'n': cnt, 'period': period, 'mode': mode, 'blink': slot == 'head' or mode == 'w', 'chroma': bg, 'view': r['view']}
        (refs / 'anim/anim.json').write_text(json.dumps(anim), encoding='utf-8')
        for n in range(1, len(SERIES)):
            name = f'mob_{n}'; bg, box = guide(name, 'mob', None, n)
            add(name, 'mob', '1:1', f'{STYLE}\nザコ敵を1体だけ描く：{DESC[name]}。\n画風は参照画像 output/style_0.png にそろえる。{keep}\n{bgtxt(bg)}正方形（1:1）。', ['output/style_0.png'], box=box, chroma=bg)
        for n, desc in BG.items():
            name = f'bg_{n}'; (refs / f'{name}.png').write_bytes(base64.b64decode(p.evaluate(BGJS, [BG_FN[n], False]))); (refs / f'wide_{name}.png').write_bytes(base64.b64decode(p.evaluate(BGJS, [BG_FN[n], True])))  # wide は paint.py 用
            add(name, 'bg', '16:9', f'横スクロールゲームの背景イラスト。{desc}。\n下絵の構図と配色をもとに、奥行きのある絵に描き直す。輪郭線は細め、色はややうすくおだやかにして、手前に立つロボットが目立つようにする。\n画面の下4分の1は遠くの地面か水面だけにし、大事なものを置かない。人物・ロボット・文字・ロゴは入れない。左右の端に、途中で切れる目立つものを置かない。横長（16:9）。', [])
        b.close()
    (KIT / 'jobs.json').write_text(json.dumps(jobs, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    md = ['# イラストのプロンプト（1枚ずつ頼むとき用）\n', '`python3 tools/art/make_kit.py` で作るファイル（手で直さない）。', f'全部で {len(jobs)} 枚。まとめて任せるときは `TASK.md` を渡す。\n', '**下絵の画像を添付して「編集」で頼む。** できた画像は見出しの名前で保存する。\n']
    for j in jobs:
        md += [f"## {j['name']}", '添付：' + '・'.join([j['base_image']] + j['reference_images']), '```', j['prompt'], '```\n']
    (KIT / 'prompts.md').write_text('\n'.join(md), encoding='utf-8')
    print(len(jobs), 'jobs')


if __name__ == '__main__':
    main()
