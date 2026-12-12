# 筋骨ノート

筋トレとピラティスで使う筋肉と骨を、カードで覚えてクイズで確認する静的な学習アプリです。進捗はブラウザの localStorage に保存します。サーバー、データベース、有料 API は使いません。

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

## 図版

筋肉の図は OpenStax『Anatomy and Physiology』図11.5です。ライセンスは CC BY 4.0 です。引き出し線と英語ラベルは削除しています。骨の図は Mariana Ruiz Villarreal（LadyofHats）の骨格図で、パブリックドメインです。英語ラベルは削除しています。出典は画面下のクレジットにも書いてあります。

## 内容の範囲

筋トレとピラティスで使う筋肉 37 と骨 17 を部位別にまとめています。背骨は頸椎、胸椎、腰椎、仙骨、尾骨に分けています。学習とクイズの「インナー」「肩・股関節」「背骨」で、その重点だけに絞れます。群で覚える筋は、構成する筋の名前をカードの「場所」に書いています。学習用の要約であり、医療の診断や治療の代わりにはなりません。
