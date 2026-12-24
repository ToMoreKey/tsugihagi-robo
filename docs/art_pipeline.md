# イラスト素材の作り方

## 0. いまの絵（2026-12-22）

145枚すべて、**プログラムで描き込んだ絵**を使っている（`tools/art/paint.py`）。ただし、下の「画像生成AIで作ったロボ」と「描き直したロボ」は別。下絵の色の面ごとに、丸み・陰影・金属のつや・塗装のはげ・傷・発光を付けている。背景は、水彩のにじみと光を足している。

```
python3 tools/art/make_kit.py      # 下絵を書き出す
python3 tools/art/paint.py         # 描き込む → tools/art_kit/painted/
python3 tools/art/make_assets.py   # 切り抜いて assets/ へ
python3 tools/build.py
```

**コマ絵**：回るもの・歩く脚・まばたきは、`make_kit.py` の `ANIM` にある部品を複数のコマで描き、横に並べた1枚にする。`art_src/` に自分で用意した絵を置いた部品は、コマ絵ではなく1枚絵になる（腕を振るなどの大きな動きは残る）。

形を変えたいときは `src/js/30_robot.js` の絵を直して、この4つを順に実行する。
**画像生成AIや手描きの絵は `art_src/` に置くと優先される。** 1枚ずつ差し替えられる（下の手順）。

## 1. 画像生成AIで作るときの考え方

- いまのゲームの絵を1024×1024に書き出したものを「下絵」にし、生成AIに**同じ形・同じ向き・同じ位置のまま描き直させる**。形が合っているので、関節の位置を手で合わせなくてよい。
- 部品は別のシリーズと自由に組み合わせるので、画風をそろえることが大事。最初に作る見本（`style_0`）を、ほかの全部の参照画像にする。
- 背景は単色（緑。緑色の部品はマゼンタ）で描かせ、色で抜く。白い部品が多いので、白背景は使わない。

## 2. 手順

1. `python3 tools/art/make_kit.py` で、下絵（`tools/art_kit/refs/`）と作業一覧（`jobs.json`、`prompts.md`）を作る。
2. `tools/art_kit/` をまるごと Antigravity に渡す（指示は `TASK.md`）。1枚ずつ Gemini に頼むときは `prompts.md` を使う。
3. **第1便は6枚だけ**（見本とブリキ系）。ゲームに入れて画風を確認してから、残り35枚を作る。
4. 届いた画像を、同じ名前で `art_src/` に置く。
5. `python3 tools/art/make_assets.py` → `python3 tools/build.py` → `python3 tools/test_smoke.py`

準備：`pip install numpy opencv-python pillow playwright`（素材を作るときだけ。ゲーム本体は外部依存なし）

## 3. 直したいとき

- 位置や大きさが少し合わない：`tools/art/make_assets.py` の `ADJUST` に、横のずれ・縦のずれ・倍率を書く。
- 形が下絵とちがう（警告が出る）：その1枚を作り直す。
- その絵だけコードの絵に戻す：`art_src/` から外して、手順5をやり直す。

## 4. ファイル名

`head` `armR` `armL` `body` `legs` ＋ `_00`〜`_05`（シリーズ番号）、`mob_1`〜`mob_5`、`bg_1`〜`bg_5`、見本の `style_0`。

## コラボの6人（鐘鳴りのダンジョン）

```
python3 tools/art/make_collab.py   # tools/art/collab_src/ から、パーツ・敵・背景を作る
```

元の絵は、同じ作者のゲーム「鐘鳴りのダンジョン」（rogue-demo）のもの。`make_assets.py` は、コラボの素材には触らない。

## 案内人ルル

```
python3 tools/art/make_lulu.py   # tools/art/lulu_src/ から、3つの見た目 × 3つの表情を assets/guide/ に作る
```

元の絵は、同じ作者の「鐘鳴りのダンジョン」のルル。髪・服の色を変え、耳あて、髪かざり、歯車、つぎ当てを描き足す。

## 画像生成AIで作ったロボ（2026-12-24〜）

```
python3 tools/art/ai_robots.py   # tools/art/ai_src/ の素材シートから、パーツを assets/parts/ に作る
```

元の絵は、ユーザーがGeminiで作った素材シート（1枚に頭・胴体・右腕・左腕・脚）。いまはガリガドリル（01）、アマガサ（21）、ツバメ（22）の3体。緑の背景を抜いて部位に分け、関節の位置を手で決めて組み立てる。シートを足すときは、`robo_番号.jpg` を置いて、`ai_robots.py` の `R3` に切り分けと関節の位置を書く。

- 他社の作品の画像は、参照画像に使わない。添付するのは、このゲームの見本シートだけ。
- 「遊び方」に、画像生成AIを使っていることを書く。

## プログラムで描き直したロボ（2026-12-24・新しい絵がそろうまでのつなぎ）

```
python3 tools/art/robots/sheet.py 出力.png 2 3 4   # 並べて見る（混ぜた姿も出る）
python3 tools/art/robots/make.py 2 3 4             # 5つの部位を assets/parts/ に作る
```

1体が1ファイル（`r02.py` など）。形はすべてプログラムで描いた自作で、`kit.py` が影と輪郭を付けて、ルルと同じ粗さのドット絵にする。`make.py` が画面に出すつなぎ目の位置を `src/js/34_collab.js` の `CJ` に写す。`make_assets.py` は、ここにあるロボには触らない。確認用の画像はコミットしない。
