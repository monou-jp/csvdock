# 見本（examples）

リポジトリを手元に置けば、サーバーを立てずに試せます。

| ファイル | 内容 | 開き方 |
|---|---|---|
| [export-table.html](export-table.html) | 画面の表を、Shift_JIS・Excel 向け・TSV で保存する | ブラウザでファイルを開く |
| [read-file.html](read-file.html) | CSV を選んで、文字コードを判定して表にする | ブラウザでファイルを開く |
| [node-convert.js](node-convert.js) | Node.js で Shift_JIS の CSV を読み、列を絞って書き出す | `node examples/node-convert.js` |
| [data/staff-sjis.csv](data/staff-sjis.csv) | Shift_JIS の見本（架空のデータ） | |
| [data/staff-utf8.csv](data/staff-utf8.csv) | 同じ内容の UTF-8 版 | |

見本のデータはすべて架空のものです。

コマンドラインで試す場合:

```sh
node bin/csvdock.js check examples/data/staff-sjis.csv
node bin/csvdock.js convert examples/data/staff-sjis.csv --to utf-8-bom -o out.csv
```
