# セキュリティ

## 報告のしかた

セキュリティ上の問題を見つけた場合は、**公開の Issue には書かず**、GitHub の
[Private vulnerability reporting](https://github.com/monou-jp/csvdock/security/advisories/new)
から非公開で報告してください。

次のことを書いてもらえると、確認が早くなります。

- 影響を受ける版（`CsvDock.version`）
- 再現する手順と、入力の見本（**実在する個人情報・業務データは含めないでください**）
- 想定される影響

受け取ってから 7 日以内を目安に返信します。修正版を出したあと、内容を GitHub Security Advisories で公開します。

## 対象の版

| 版 | 修正の対象 |
|---|---|
| 1.1.x | ○ |
| 1.0.x | × （1.1 に上げてください） |

## CsvDock の設計上の前提

CsvDock を使う側で知っておいてほしいことです。

### データを外部に送らない

CsvDock は通信をしません。ファイルの読み込み・変換・保存は、すべてブラウザ（または Node.js）の中で完結します。
外部のスクリプトを読み込まないよう、業務システムでは CDN ではなく、ファイルを自分のサーバーに置いて使うことを勧めます。
CDN を使う場合は、版を固定し、[Subresource Integrity](https://developer.mozilla.org/ja/docs/Web/Security/Subresource_Integrity)（`integrity` 属性）を付けてください。

### 数式インジェクション（CSV Injection）

`=` `+` `-` `@`（全角を含む）、タブ・改行で始まる値は、Excel などで開いたとき数式として実行されるおそれがあります。
`stringify` は既定（`formula: 'escape'`）で、こうした値の先頭に `'` を足して無害にします。`-5` や `+1,200` のような普通の数値は変えません。

- 1 文字も変えたくない受け渡し（システム間連携）では `formula: 'none'` にし、**受け取る側で**対策してください
- 危険な値を見つけたら止めたい場合は `formula: 'error'` にしてください

### 読み込んだ値の表示

`parse` / `read` が返す値は、ファイルに書かれていた文字列そのままです。画面に出すときは `textContent` を使い、
`innerHTML` に入れないでください（HTML として解釈され、スクリプトが実行されるおそれがあります）。

### 大きなファイル

ファイル全体をメモリに読み込みます。利用者が任意のファイルを読ませる画面では、`file.size` で大きさを確かめてから
`read` を呼んでください。下見だけなら `preview` で読む件数を絞れます。警告は既定で 100 件までにまとめます（`maxWarnings`）。

### 画面の表からの書き出し

`fromTable` とボタンからの書き出しは、`type="password"` と `type="file"` の入力欄の値を書き出しません。
ほかにも書き出したくない列・行・要素には `data-csvdock-ignore` を付けてください。
