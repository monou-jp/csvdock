# 開発に参加する

不具合の報告・提案・プルリクエストを歓迎します。

## 準備

Node.js 22 以降を使ってください（ライブラリ本体は Node.js 18 以降で動きますが、画面まわりのテストに使う jsdom が 22 以降を必要とします）。

```sh
git clone https://github.com/monou-jp/csvdock.git
cd csvdock
npm install
npm test
```

## ファイルの配置

| 場所 | 内容 |
|---|---|
| `csvdock.js` | **ライブラリ本体。直すのはこのファイルです** |
| `csvdock.min.js` / `csvdock.mjs` | `npm run build` で作る配布用ファイル（直接編集しない） |
| `csvdock.d.ts` | TypeScript の型定義（手で書いています） |
| `bin/csvdock.js` | コマンドライン版 |
| `scripts/build.mjs` | 配布用ファイルを作るスクリプト |
| `test/` | テスト（`node --test`） |
| `examples/` | 利用者向けの見本 |
| `docs/` | GitHub Pages の説明ページ。`docs/csvdock*.js` は `npm run build` で作る |

配布用ファイルをリポジトリに含めているのは、jsDelivr などの CDN から直接使えるようにするためです。

## 変更の手順

1. `csvdock.js` を直す
2. テストを足す（`test/`）
3. `npm run build` で配布用ファイルを作り直す
4. `npm test` が通ることを確かめる
5. 公開する API を変えたときは、`README.md`・`docs/index.html`・`csvdock.d.ts` も直す
6. `CHANGELOG.md` の「未公開」に書く

CI では `npm run build:check` で、配布用ファイルが `csvdock.js` から作り直されているかを確かめます。

## 書き方の約束

- 依存ライブラリを増やさない（本体は 1 ファイルのまま）
- 本体は ES5 の範囲で書く（古い業務端末のブラウザでも、変換なしで読み込めるように）
- 利用者に見せるメッセージは、短い日本語で、何が起きたか・どうすればよいかを書く
- 値を勝手に変えない。変える場合は既定で無効にするか、`warnings` などで必ず知らせる

## 公開の手順（メンテナ向け）

1. `package.json` の `version`、`csvdock.js` の `VERSION` と冒頭コメント、`csvdock.d.ts` の冒頭を同じ版にする
2. `npm run build && npm test`
3. `CHANGELOG.md` の「未公開」を版番号に直す
4. README・docs の CDN の URL の版を直す
5. コミットして `git tag vX.Y.Z && git push --tags`
6. GitHub の Releases を作る。npm にも出す場合は `npm publish`

## GitHub Pages

リポジトリの Settings → Pages で、Source を「Deploy from a branch」、Branch を `main` / `/docs` にしてください。
`docs/.nojekyll` があるので、Jekyll の変換はかかりません。
