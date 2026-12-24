# 変更履歴

この形式は [Keep a Changelog](https://keepachangelog.com/ja/1.1.0/) に、版番号は [Semantic Versioning](https://semver.org/lang/ja/) に従います。

## [1.1.0] - 2026-12-24

### 追加

- コマンドライン版 `csvdock check` / `csvdock convert`（`npx csvdock`）
- ES Modules 版 `csvdock.mjs` と、TypeScript の型定義 `csvdock.d.ts`
- `parse` の `preview`（先頭の N 件だけ読む）と、結果の `truncated`
- `parse` の `maxWarnings`（既定 100 件。超えた分は `too-many-warnings` 1 件にまとめる）
- Excel が先頭に付ける `sep=;` の行を、区切り文字の指定として読む
- BOM のない UTF-16（LE / BE）の判定
- `stringify` の `columns` に `{ key, label }` を指定して、見出しを付け直せるように
- ボタンの属性 `data-delimiter`（`tab` で TSV）・`data-formula`・`data-quote`
- ファイル名の `{time}`（時分秒）
- イベント `csvdock:beforeexport`（取り消し・行の書き換えができる）と `csvdock:error`
- `excelText: true` で、「4月1日」「(123)」「1E+5」も文字列として書き出す
- `toBlob` の MIME に文字コードを入れる（`text/csv;charset=shift_jis` など）
- GitHub Pages に、ブラウザだけで動く「CSV 点検・変換ツール」を追加

### 修正

- **画面の表から書き出すとき、全角スペースが半角スペースに変わっていた**（`山田　太郎` → `山田 太郎`）
- 画面の表の `<br>` が消えて、前後の文字がつながっていた。改行として書き出すように
- `type="password"` の入力欄の値が書き出されていた
- 複数選択の `<select>` で、最初の 1 つしか書き出されなかった
- `rowspan="0"` のセルの値が消えていた
- `data-filename` の `{date}` が最初の 1 つしか置き換わらなかった
- `data-csvdock-export` のセレクタが正しくないと、例外で止まっていた
- 同じ見出しが大量にあると、読み込みに非常に時間がかかった（数万列で数分以上）
- BOM のない UTF-16 を UTF-8 と判定し、値に NUL 文字が混ざっていた
- `utf8bom` という文字コード名を受け付けなかった
- `parse` に数値などを渡すと、エラーにならず空の結果を返していた
- `header: false` のとき、列数の警告に「見出し」と書かれていた
- ES Modules や strict mode の環境で、グローバルオブジェクトを取れずに失敗することがあった
- Node.js で `download` を呼んだときのエラーをわかりやすくした

## [1.0.0] - 2026-12-23

- 最初の公開

[1.1.0]: https://github.com/monou-jp/csvdock/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/monou-jp/csvdock/releases/tag/v1.0.0
