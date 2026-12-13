# 筋骨ノート

筋トレとピラティスで使う筋肉 37 と骨 17 を、3Dで見て、説明を読んで、クイズで確認する静的な学習アプリです。画面は「学習」「3D図鑑」「クイズ」の3つです。進捗はブラウザの localStorage に保存します。項目の id は `body-quiz.progress.v1` の既存の値をそのまま使います。サーバー、データベース、有料 API は使いません。

## ローカルで動かす

Node.js 22 が必要です。

```bash
npm install
npm test
npm run typecheck
npm run dev
```

開発サーバーは `http://127.0.0.1:5173/` で開きます。

## 本番ビルドを確認する

```bash
npm run build
npm run preview
```

`npm run build` は型チェックのあと `dist/` を作ります。プレビューは `http://127.0.0.1:4173/` です。

## GitHub Pages に置く

公開コストは 0 円です。無料の GitHub Pages は public リポジトリが対象です。

1. リポジトリを public にする。
2. Settings の Pages を開き、Source を GitHub Actions にする。
3. `main` へマージする。`.github/workflows/pages.yml` が `dist/` を公開する。
4. 公開 URL は `https://<GitHubのユーザー名>.github.io/body_quiz/` になる。

`vite.config.ts` の `base` は `./` です。アセットはページのパスからの相対参照になるので、プロジェクトページのサブパスでも追加の設定は要りません。

## 進捗の保存場所

学習の「覚えた」「復習したい」と、クイズの正解数・不正解数は `body-quiz.progress.v1` に入ります。カードの「詳細をいつも表示」は `body-quiz.settings.v1` に入ります。どちらもそのブラウザの中だけに残ります。

## 3Dモデル

`public/models/body.glb` は約 3 MB の Meshopt 圧縮 glTF です。学習の 54 項目は、左右や部分筋をまとめたメッシュに割り当てています。

元データは次のとおりです。

- Z-Anatomy（CC BY-SA 4.0）。https://github.com/Z-Anatomy/Models-of-human-anatomy
- BodyParts3D（© The Database Center for Life Science）。Z-Anatomy は出典を CC BY-SA 2.1 JP と記しています。現行の配布アーカイブは CC BY 4.0 です。https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
- ブラウザ向けの書き出しは DrMuratAltun/anatomi-simulatoru の `systems/kas.glb` と `systems/iskelet.glb`（CC BY-SA 4.0）です。

BodyParts3D 4.0 の部品表には、広背筋、腹直筋、内腹斜筋、腹横筋、多裂筋、腰方形筋、尾骨がありません。Z-Anatomy は BodyParts3D を基に、これらのメッシュを含みます。

このリポジトリでの変更は、筋膜・滑液包・腱・支帯の削除、項目と深さごとの結合、周辺メッシュの簡略化、量子化と Meshopt 圧縮です。`body.glb` の派生物は CC BY-SA 4.0 で共有してください。文言は `public/models/LICENSE.txt` と同じです。

モデルを作り直すには、上流の2つの GLB を引数にして次を実行します。

```bash
npm run build:model -- /path/to/kas.glb /path/to/iskelet.glb
```

## 内容の範囲

筋トレとピラティスで使う筋肉 37 と骨 17 を部位別にまとめています。背骨は頸椎、胸椎、腰椎、仙骨、尾骨に分けています。学習とクイズの「インナー」「肩・股関節」「背骨」で、その重点だけに絞れます。群で覚える筋は、構成する筋の名前をカードの「場所」に書いています。学習用の要約であり、医療の診断や治療の代わりにはなりません。
