# ツギハギロボ！（仮）

ボスのパーツを狙って壊し、うばって付け替える、縦でも横でも遊べるパーツ収集ロボットバトル。全4章・20ステージ。エンディングまで、およそ20時間。

- テスト版（`dev`）: https://tomorekey.github.io/tsugihagi-robo/dev/
- 本番（`main`）: https://tomorekey.github.io/tsugihagi-robo/（2026-12-22 公開）
- 仕様の正本：`docs/spec.md`（数値の正本は `src/js/10_data.js`）
- `index.html` はビルドで作るので、直接編集しない

```
python3 tools/build.py           # src/ から index.html を作る（--variant dev でテスト版）
python3 tools/test_smoke.py      # 画面を操作する基本動作テスト（playwright が必要）
python3 tools/test_app.py        # ホーム画面への追加とオフライン対応のテスト
node tools/test_town.js          # 街の計算のテスト
node tools/test_drop.js          # ドロップの確率のテスト
node tools/bot_battle.js 400     # BOTで勝率を測る
node tools/bot_parts.js          # 全パーツの強さに差がないかを測る
node tools/playtime.js           # クリアまでの時間を見積もる
```

イラスト素材の作り方は `docs/art_pipeline.md`。

## 公開
`dev` か `main` に push すると、GitHub Actions が本番とテスト版をまとめて公開する。
初回だけ、GitHub の Settings → Environments → github-pages → Deployment branches and tags に `dev` を追加する（追加するまで `dev` の push では公開されない。そのあいだは Actions の Deploy Pages を `main` で手動実行する）。
