# イラスト素材の作り方

## 1. 考え方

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
