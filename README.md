# CsvDock

**日本の業務CSVを、壊さずに読み書きするライブラリ**

文字コードの判定、Shift_JISでの書き出し、先頭ゼロの保持、数式インジェクション対策を1ファイルにまとめました。データを外部に送らず、ブラウザの中だけで処理します。

![CSV を読み、文字コードと行の問題を知らせる](docs/img/read.png)

## こんなときに

- 書き出した CSV を Excel で開くと、文字化けする
- 患者番号や社員番号の先頭の 0 が消えてしまう
- 取引先のシステムから、Shift_JIS の CSV が届く
- CSV を外部のサービスに送らずに処理したい

## デモ・マニュアル

[https://monou-jp.github.io/csvdock/](https://monou-jp.github.io/csvdock/)

手元で確認する場合は、`docs/index.html` をブラウザで開いてください。

## 特徴

- UTF-8・Shift_JIS（CP932）・UTF-16・EUC-JP を自動判定して読む
- 値はすべて文字列のまま返すので、`00123` が `123` にならない
- Shift_JIS・BOMつきUTF-8・UTF-16で書き出せる
- Shift_JISで表せない文字（𠮷・絵文字など）を一覧で知らせる
- `=` や `@` で始まる値を無害化。`-5` や `+1,200` のような数値は変えない
- 列数の違い・見出しの重複・引用符の閉じ忘れを、行番号つきで知らせる
- ボタンに属性を付けるだけで、画面の表をCSVにできる
- 依存ライブラリなし、1ファイル（圧縮版は約10KB）

## 使い方の流れ

![使い方の流れ](docs/img/flow.svg)

## 使い方

```html
<button data-csvdock-export="#list" data-filename="患者一覧_{date}.csv" data-encoding="sjis">
  CSVで保存
</button>
<script src="csvdock.js" defer></script>
```

圧縮版を使う場合は、`csvdock.min.js` に読み替えてください。

CDN から読み込む場合:

```html
<script src="https://cdn.jsdelivr.net/gh/monou-jp/csvdock@1.0.0/csvdock.min.js" defer></script>
```

## 指定できる項目

| 指定 | 既定値 | 内容 |
|---|---|---|
| `data-csvdock-export` | なし | 書き出す表のセレクタ |
| `data-filename` | `data.csv` | `{date}` は 20261223 の形に置き換わる |
| `data-encoding` | `utf-8-bom` | `sjis` / `utf-8` / `utf-16` |
| `data-excel-text` | なし | `true` でExcelが変えてしまう値だけ、`列名,列名` で指定列を文字列扱いにする |
| `data-csvdock-ignore`（tr・th・td） | なし | 書き出しから除く |
| `data-csvdock-value`（td） | なし | 表示とは別の値を書き出す |

## JavaScript から使う

```js
const r = await CsvDock.read(file);      // File を読む（parse(ArrayBuffer | string) もあります）
r.records;     // [{ 患者番号: '00123', 氏名: '山田太郎' }, ...]
r.encoding;    // 'shift_jis' など
r.warnings;    // [{ type, line, message }]

const res = CsvDock.download('一覧.csv', r.records, { encoding: 'sjis' });
if (res.unmappable.length) alert('置き換えた文字: ' + res.unmappable.join(' '));
```

| 関数 | 主なオプション |
|---|---|
| `parse(src, opts)` / `read(file, opts)` | `encoding` `delimiter` `header: false` `trim` `skipEmpty: false` `unwrapExcelText: false` |
| `stringify(data, opts)` | `columns` `delimiter` `newline` `quote: 'all'` `header: false` `formula` `excelText` |
| `encode(text, encoding, opts)` | `replacement`（既定 `〓`） `onUnmappable: 'error'` |
| `download(name, data, opts)` / `toBlob(data, opts)` | 上の2つを合わせたもの |
| `fromTable(table)` | 表を2次元配列にする |

`formula` は `escape`（既定。先頭に `'` を付ける）、`error`、`none` から選べます。

## 注意点

- `excelText` は `="00123"` の形で書き出します。**Excelで開くとき専用です。** ほかのシステムに取り込むCSVでは使わないでください。CsvDock で読むと元の値に戻ります。
- `formula: escape` は値の先頭に `'` を足します。システム間の受け渡しで1文字も変えたくない場合は `none` にし、受け側で対策してください。
- 文字コードの自動判定は、短いファイルでは外れることがあります。推定のときは `warnings` に `guessed-encoding` が入ります。`encoding` で指定すれば確実です。
- 全体をメモリに読み込みます。数百MBのファイルには向きません。

## 動作環境

Chrome・Edge・Firefox・Safari の最近の版を想定しています。Internet Explorer では動きません。
動作確認は Chromium で行っています。ほかのブラウザで使う場合は、公開前に確認してください。

## テスト

```
npm test
```

Node.js 18 以降で動きます。

## ライセンス

[BSD 3-Clause License](LICENSE)

制作: [門王](https://monou.jp)
