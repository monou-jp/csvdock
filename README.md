# CsvDock

[![CI](https://github.com/monou-jp/csvdock/actions/workflows/ci.yml/badge.svg)](https://github.com/monou-jp/csvdock/actions/workflows/ci.yml)
[![License: BSD-3-Clause](https://img.shields.io/badge/license-BSD--3--Clause-blue.svg)](LICENSE)
![依存ライブラリ なし](https://img.shields.io/badge/dependencies-0-brightgreen.svg)

**日本の業務CSVを、壊さずに読み書きするライブラリ**

文字コードの判定、Shift_JIS での書き出し、先頭ゼロの保持、数式インジェクション対策を 1 ファイルにまとめました。
データを外部に送らず、ブラウザの中だけで処理します。Node.js とコマンドラインでも使えます。

[English](README.en.md) ・ **[説明ページ・デモ](https://monou-jp.github.io/csvdock/)** ・ [CSV 点検・変換ツール](https://monou-jp.github.io/csvdock/tool.html)

![CSV を読み、文字コードと行の問題を知らせる](docs/img/screenshot-tool.png)

## こんなときに

| 困っていること | CsvDock でできること |
|---|---|
| 書き出した CSV を Excel で開くと、文字化けする | BOM つき UTF-8 か Shift_JIS で保存する |
| 患者番号や社員番号の先頭の 0 が消える | 値はすべて文字列で扱う。Excel 向けには `="00123"` で書き出す |
| 取引先から Shift_JIS や EUC-JP の CSV が届く | 文字コードを自動で判定して読む |
| 「𠮷」や絵文字が Shift_JIS で書き出せない | 置き換えた文字を一覧で知らせる。例外にもできる |
| `=HYPERLINK(...)` などの値が Excel で実行される | 先頭に `'` を付けて無害にする（数式インジェクション対策） |
| 列数のずれや引用符の閉じ忘れに気づけない | 行番号つきで警告する |
| 個人情報を外部のサービスに送りたくない | 通信しない。ブラウザの中だけで完結する |

## 特徴

- UTF-8・Shift_JIS（CP932）・EUC-JP・UTF-16 を自動判定して読む
- 値はすべて文字列のまま返すので、`00123` が `123` にならない
- Shift_JIS・BOM つき UTF-8・UTF-8・UTF-16 で書き出せる
- Shift_JIS で表せない文字（𠮷・絵文字など）を一覧で知らせる
- `=` や `@` で始まる値を無害化。`-5` や `+1,200` のような数値は変えない
- 列数の違い・見出しの重複・引用符の閉じ忘れを、行番号つきで知らせる
- ボタンに属性を付けるだけで、画面の表を CSV にできる
- 依存ライブラリなし、1 ファイル（圧縮版 約 14KB / gzip 約 6KB）
- TypeScript の型定義、ES Modules 版、コマンドライン版つき

## インストール

### 1. ファイルを置く（業務システム向け）

[csvdock.min.js](https://monou-jp.github.io/csvdock/csvdock.min.js) をダウンロードしてサイトに置き、読み込みます。外部に接続できない環境でも使えます。

```html
<script src="/js/csvdock.min.js" defer></script>
```

### 2. CDN

```html
<script src="https://cdn.jsdelivr.net/gh/monou-jp/csvdock@1.1.0/csvdock.min.js" integrity="sha384-z2cYOtO/wDTsNqHvsugbZXReyc0kG7aMJ6NbaEBeOgZK74bM6ReBZqQpokLNQY3w" crossorigin="anonymous" defer></script>
```

版を固定し、`integrity`（SRI）を付けて使ってください。`integrity` の値は `npm run build` が README と説明ページに書き込みます。

### 3. npm

```sh
npm install github:monou-jp/csvdock#v1.1.0
```

```js
const CsvDock = require('csvdock');          // CommonJS
import CsvDock, { parse } from 'csvdock';    // ES Modules / TypeScript
```

## すぐ試す

リポジトリを取得して、ブラウザで見本を開くだけで試せます（サーバー不要）。

```sh
git clone https://github.com/monou-jp/csvdock.git
cd csvdock
# examples/export-table.html と examples/read-file.html をブラウザで開く
```

Node.js があれば、コマンドラインでも試せます。

```sh
node bin/csvdock.js check examples/data/staff-sjis.csv
node examples/node-convert.js
```

見本の一覧は [examples/README.md](examples/README.md) にあります。

## 使い方

### 画面の表を CSV で保存する（JavaScript 不要）

```html
<table id="list">
  <tr><th>患者番号</th><th>氏名</th><th data-csvdock-ignore>操作</th></tr>
  <tr><td>00123</td><td>髙橋　一郎</td><td data-csvdock-ignore><button>編集</button></td></tr>
</table>

<button data-csvdock-export="#list" data-filename="患者一覧_{date}.csv" data-encoding="sjis">
  CSVで保存
</button>
<script src="csvdock.min.js" defer></script>
```

| 指定 | 既定値 | 内容 |
|---|---|---|
| `data-csvdock-export` | なし | 書き出す表のセレクタ |
| `data-filename` | `data.csv` | `{date}` は `20261224`、`{time}` は `153000` の形に置き換わる |
| `data-encoding` | `utf-8-bom` | `sjis` / `utf-8` / `utf-16` |
| `data-excel-text` | なし | `true` で Excel が変えてしまう値だけ、`列名,列名` で指定列を文字列扱いにする |
| `data-delimiter` | `,` | `tab` でタブ区切り（TSV） |
| `data-formula` | `escape` | `none` / `error`（下の `formula` と同じ） |
| `data-quote` | なし | `all` ですべての値を `"` で囲む |
| `data-csvdock-ignore`（tr・th・td・セルの中の要素） | なし | 書き出しから除く |
| `data-csvdock-value`（td・th） | なし | 表示とは別の値を書き出す |

セルの中の `<br>` は改行として書き出します。入力欄（`input`・`select`・`textarea`）はその値を書き出します。パスワード欄とファイル選択欄の値は書き出しません。

#### イベント

```js
// 書き出す直前。行やファイル名を書き換えたり、preventDefault() で取り消したりできる
document.addEventListener('csvdock:beforeexport', (e) => {
  e.detail.rows.push(['', '合計', '120']);
  e.detail.filename = '一覧_確定.csv';
});
// 書き出したあと。Shift_JIS にないため置き換えた文字がわかる
document.addEventListener('csvdock:export', (e) => {
  if (e.detail.unmappable.length) alert('置き換えた文字: ' + e.detail.unmappable.join(' '));
});
// 表が見つからない・Shift_JIS にない文字で止めた、など
document.addEventListener('csvdock:error', (e) => alert(e.detail.error.message));
```

### JavaScript から読む

```js
const r = await CsvDock.read(input.files[0]);   // File / Blob
r.records;    // [{ 患者番号: '00123', 氏名: '山田太郎' }, ...]  値はすべて文字列
r.header;     // ['患者番号', '氏名']
r.encoding;   // 'shift_jis' / 'utf-8' / 'utf-8-bom' / 'euc-jp' / 'utf-16le' / 'utf-16be'
r.warnings;   // [{ type: 'column-count', line: 3, message: '3行目の列数が違います（2列 / 見出し3列）' }]
```

画面に表示するときは、必ず `textContent` を使ってください（`innerHTML` は使わない）。

### JavaScript から書き出す

```js
const res = CsvDock.download('一覧.csv', records, {
  encoding: 'sjis',
  columns: [{ key: 'id', label: '患者番号' }, { key: 'name', label: '氏名' }],
  excelText: ['患者番号']
});
if (res.unmappable.length) alert('置き換えた文字: ' + res.unmappable.join(' '));
```

### Node.js

```js
const fs = require('node:fs');
const CsvDock = require('csvdock');

const r = CsvDock.parse(fs.readFileSync('in.csv'));            // Buffer をそのまま渡せる
const csv = CsvDock.stringify(r.records);
fs.writeFileSync('out.csv', CsvDock.encode(csv, 'sjis').bytes);
```

### コマンドライン

先に `npm install github:monou-jp/csvdock#v1.1.0` でプロジェクトに入れてから使います（`npx` は入れたものを実行します）。
入れずに使う場合は、リポジトリを取得して `node bin/csvdock.js` で実行してください。

> CsvDock は npm のレジストリには公開していません。入れずに `npx csvdock` を実行すると、同じ名前の別のパッケージを実行してしまうおそれがあります。

```sh
npx csvdock check 取引先.csv --to sjis      # 文字コード・列数のずれ・Shift_JIS にない文字を調べる
npx csvdock convert in.csv --to sjis -o out.csv
npx csvdock convert in.csv --to utf-8-bom --excel-text -o excel.csv
cat in.csv | npx csvdock convert - --out-delimiter tab > out.tsv
npx csvdock --help
```

`check --strict` は警告があれば終了コード 1 を返すので、取り込み前の点検に使えます。

## API

| 関数 | 内容 |
|---|---|
| `parse(src, opts)` | 文字列・`ArrayBuffer`・`Uint8Array`（Node.js の `Buffer` も可）を読む |
| `read(file, opts)` | `File` / `Blob` を読む。`Promise` を返す |
| `stringify(data, opts)` | 2 次元配列かオブジェクトの配列を CSV の文字列にする |
| `encode(text, encoding, opts)` | 文字列をバイト列にする。`{ bytes, unmappable }` |
| `decode(bytes, encoding)` | バイト列を文字列にする。`{ text, encoding, sure }` |
| `toBlob(data, opts)` | `stringify` と `encode` をして `Blob` にする |
| `download(name, data, opts)` | `toBlob` をして保存する（ブラウザのみ） |
| `fromTable(table)` | `<table>` を 2 次元配列にする |
| `version` | 版（`'1.1.0'`） |

### `parse` / `read` のオプション

| オプション | 既定値 | 内容 |
|---|---|---|
| `encoding` | 自動判定 | `sjis` / `utf-8` / `euc-jp` / `utf-16le` など |
| `delimiter` | 自動判定 | `,` / `\t` / `;` など 1 文字。先頭に `sep=;` の行があればそれに従う |
| `header` | `true` | `false` で 1 行目もデータとして扱う（`records` は `null`） |
| `trim` | `false` | 値の前後の空白を除く |
| `skipEmpty` | `true` | `false` で空行も残す |
| `unwrapExcelText` | `true` | `="00123"` を `00123` に戻す |
| `preview` | なし | 先頭の N 件だけ読む（結果の `truncated` が `true` になる） |
| `maxWarnings` | `100` | 警告の上限。`-1` で無制限 |

警告の `type`: `column-count` / `duplicate-header` / `unclosed-quote` / `text-after-quote` / `guessed-encoding` / `broken-encoding` / `too-many-warnings`

### `stringify` / `toBlob` / `download` のオプション

| オプション | 既定値 | 内容 |
|---|---|---|
| `columns` | すべての列 | 列と順番。`'名前'` か `{ key: 'name', label: '氏名' }` |
| `delimiter` | `,` | 区切り文字 |
| `newline` | `\r\n` | 改行 |
| `quote` | 必要なときだけ | `'all'` ですべて `"` で囲む |
| `header` | `true` | `false` で見出し行を書かない |
| `formula` | `'escape'` | `'escape'`（先頭に `'`）/ `'none'` / `'error'` |
| `excelText` | `false` | `true` で Excel が変えてしまう値だけ、`['列名']` で指定列を `="..."` にする |
| `encoding` | `'utf-8-bom'` | `toBlob` / `download` のみ。`sjis` / `utf-8` / `utf-16` |
| `replacement` | `'〓'` | Shift_JIS にない文字の代わり |
| `onUnmappable` | `'replace'` | `'error'` で Shift_JIS にない文字があれば例外にする |

型の詳細は [csvdock.d.ts](csvdock.d.ts) を見てください。

## 注意点

- `excelText` は `="00123"` の形で書き出します。**Excel で開くとき専用です。** ほかのシステムに取り込む CSV では使わないでください。CsvDock で読むと元の値に戻ります。
- `formula: 'escape'` は値の先頭に `'` を足します。システム間の受け渡しで 1 文字も変えたくない場合は `'none'` にし、受け側で対策してください。
- 文字コードの自動判定は、短いファイルでは外れることがあります。推定のときは `warnings` に `guessed-encoding` が入ります。`encoding` で指定すれば確実です。
- 全体をメモリに読み込みます。数百 MB のファイルには向きません。
- セキュリティについては [SECURITY.md](SECURITY.md) を見てください。

## 動作環境

- ブラウザ: Chrome・Edge・Firefox・Safari の最近の版。Internet Explorer では動きません
- Node.js: 18 以降（CI では 20・22・24 で確認）

## ファイルの配置

```
csvdock.js        ライブラリ本体（ここを編集する）
csvdock.min.js    圧縮版（npm run build で作る）
csvdock.mjs       ES Modules 版（npm run build で作る）
csvdock.d.ts      TypeScript の型定義
bin/              コマンドライン版
examples/         見本
test/             テスト
scripts/          ビルド用のスクリプト
docs/             説明ページ（GitHub Pages）
```

## 開発

```sh
npm install
npm test           # テスト
npm run build      # csvdock.min.js などを作り直す
```

詳しくは [CONTRIBUTING.md](CONTRIBUTING.md) を、変更の履歴は [CHANGELOG.md](CHANGELOG.md) を見てください。

## ライセンス

[BSD 3-Clause License](LICENSE)

制作: [門王](https://monou.jp)
