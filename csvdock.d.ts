// Type definitions for CsvDock 1.1
// https://github.com/monou-jp/csvdock

/** 書き出しに使える文字コード。大文字小文字・`_` と `-` の違いは問わない */
export type WriteEncoding =
  | 'utf-8-bom' | 'utf-8' | 'utf8' | 'utf8bom' | 'utf-8-sig'
  | 'shift_jis' | 'sjis' | 'cp932' | 'ms932' | 'windows-31j'
  | 'utf-16' | 'utf-16le'
  | (string & {});

/** 読み込みで指定できる文字コード（'auto' は自動判定） */
export type ReadEncoding = WriteEncoding | 'auto' | 'euc-jp' | 'utf-16be';

/** 判定・指定された文字コード */
export type DetectedEncoding = 'utf-8' | 'utf-8-bom' | 'shift_jis' | 'euc-jp' | 'utf-16le' | 'utf-16be';

export type WarningType =
  | 'unclosed-quote'
  | 'text-after-quote'
  | 'column-count'
  | 'duplicate-header'
  | 'guessed-encoding'
  | 'broken-encoding'
  | 'too-many-warnings';

export interface CsvWarning {
  type: WarningType;
  /** 元のファイルでの行番号（1始まり）。行と関係ない警告では無し */
  line?: number;
  /** 利用者に見せられる日本語のメッセージ */
  message: string;
  /** too-many-warnings のとき、省いた件数 */
  count?: number;
}

export interface ParseOptions {
  /** 既定は自動判定 */
  encoding?: ReadEncoding;
  /** 1文字。既定は自動判定（, / タブ / ;）。先頭に `sep=;` の行があればそれに従う */
  delimiter?: string;
  /** false にすると1行目も data として扱い、records は null になる */
  header?: boolean;
  /** 値の前後の空白を除く */
  trim?: boolean;
  /** false にすると空行も残す */
  skipEmpty?: boolean;
  /** false にすると `="00123"` を元の値に戻さない */
  unwrapExcelText?: boolean;
  /** 先頭のN件だけ読む（見出しを除く件数）。大きなファイルの下見に */
  preview?: number;
  /** 警告の上限（既定 100）。超えた分は too-many-warnings 1件にまとめる。-1 で無制限 */
  maxWarnings?: number;
}

export interface ParseResult {
  /** 見出しを除いた行（header: false のときはすべての行） */
  rows: string[][];
  /** 見出し。空欄は「列1」、重複は「名前_2」に直す。header: false のときは null */
  header: string[] | null;
  /** 見出しをキーにしたオブジェクト。値はすべて文字列。header: false のときは null */
  records: Record<string, string>[] | null;
  /** 文字列を渡したときは null */
  encoding: DetectedEncoding | null;
  delimiter: string;
  newline: '\r\n' | '\n' | '\r';
  warnings: CsvWarning[];
  /** preview で途中までしか読まなかったとき true */
  truncated: boolean;
}

export type Column = string | { key: string; label?: string };

export interface StringifyOptions {
  /** 書き出す列と順番。オブジェクトの配列では key で値を取り、label を見出しにする */
  columns?: Column[];
  /** 1文字。既定は `,` */
  delimiter?: string;
  /** 既定は `\r\n` */
  newline?: string;
  /** 'all' ですべての値を "" で囲む */
  quote?: 'all' | 'auto';
  /** false で見出し行を書かない */
  header?: boolean;
  /** 数式インジェクション対策。既定 'escape'（先頭に ' を足す） */
  formula?: 'escape' | 'none' | 'error';
  /** Excel に値を変えさせない。true は変えられてしまう値だけ、配列は指定した列すべて */
  excelText?: boolean | string[];
}

export interface EncodeOptions {
  /** Shift_JIS にない文字の代わり。既定は「〓」 */
  replacement?: string;
  /** 'error' で、Shift_JIS にない文字があれば例外にする */
  onUnmappable?: 'replace' | 'error';
}

export interface EncodeResult {
  bytes: Uint8Array;
  /** Shift_JIS にないため置き換えた文字（重複なし） */
  unmappable: string[];
}

export interface WriteOptions extends StringifyOptions, EncodeOptions {
  /** 既定は 'utf-8-bom'（Excel でそのまま開ける） */
  encoding?: WriteEncoding;
}

export type CsvData = ReadonlyArray<ReadonlyArray<unknown>> | ReadonlyArray<Record<string, unknown>>;

export declare const version: string;
export declare function parse(src: string | ArrayBuffer | Uint8Array, opts?: ParseOptions): ParseResult;
export declare function read(file: Blob, opts?: ParseOptions): Promise<ParseResult>;
export declare function decode(bytes: ArrayBuffer | Uint8Array, encoding?: ReadEncoding): {
  text: string; encoding: DetectedEncoding; sure: boolean; broken?: boolean;
};
export declare function stringify(data: CsvData, opts?: StringifyOptions): string;
export declare function encode(text: string, encoding?: WriteEncoding, opts?: EncodeOptions): EncodeResult;
export declare function toBlob(data: CsvData | string, opts?: WriteOptions): { blob: Blob; unmappable: string[] };
export declare function download(filename: string, data: CsvData | string, opts?: WriteOptions): { unmappable: string[] };
export declare function fromTable(table: HTMLTableElement): string[][];

export interface BeforeExportDetail {
  table: HTMLTableElement;
  rows: string[][];
  filename: string;
  options: WriteOptions;
}
export interface ExportDetail {
  unmappable: string[];
  filename: string;
  rows: number;
}

declare global {
  interface HTMLElementEventMap {
    'csvdock:beforeexport': CustomEvent<BeforeExportDetail>;
    'csvdock:export': CustomEvent<ExportDetail>;
    'csvdock:error': CustomEvent<{ error: Error }>;
  }
  interface DocumentEventMap {
    'csvdock:beforeexport': CustomEvent<BeforeExportDetail>;
    'csvdock:export': CustomEvent<ExportDetail>;
    'csvdock:error': CustomEvent<{ error: Error }>;
  }
}

declare const CsvDock: {
  version: typeof version;
  parse: typeof parse;
  read: typeof read;
  decode: typeof decode;
  stringify: typeof stringify;
  encode: typeof encode;
  toBlob: typeof toBlob;
  download: typeof download;
  fromTable: typeof fromTable;
};
export default CsvDock;
