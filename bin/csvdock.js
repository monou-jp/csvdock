#!/usr/bin/env node
'use strict';
// CsvDock のコマンドライン版。CSV の点検と、文字コードの変換をする
const fs = require('node:fs');
const path = require('node:path');
const C = require('../csvdock.js');

const HELP = `CsvDock ${C.version} - 日本の業務CSVを、壊さずに読み書きする

使い方:
  csvdock check <file...>            文字コード・区切り文字・列数の違いなどを調べる
  csvdock convert <file> [options]   文字コードや区切り文字を変えて書き出す

convert のオプション:
  -o, --output <file>     書き出し先（省略すると標準出力）
  -t, --to <enc>          sjis / utf-8 / utf-8-bom（既定） / utf-16
  -f, --from <enc>        読み込みの文字コード（既定は自動判定）
      --delimiter <c>     読み込みの区切り文字（, / tab / ;）
      --out-delimiter <c> 書き出しの区切り文字（既定は読み込みと同じ）
      --newline <nl>      crlf（既定） / lf
      --formula <mode>    escape（既定） / none / error
      --excel-text        Excel が変えてしまう値（先頭ゼロなど）を ="..." にする
      --strict            Shift_JIS にない文字があれば、書き出さずに終了する

check のオプション:
      --strict            警告が1件でもあれば終了コード 1
  -t, --to <enc>          この文字コードで書き出せない文字も調べる（例: sjis）

共通:
  -h, --help / -v, --version
`;

function parseArgs(argv) {
  const opts = { _: [] };
  const alias = { o: 'output', t: 'to', f: 'from', h: 'help', v: 'version' };
  const flags = new Set(['excel-text', 'strict', 'help', 'version']);
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i];
    if (a === '--') { opts._.push(...argv.slice(i + 1)); break; }
    if (/^-{1,2}[^-]/.test(a) && a !== '-') {
      let key = a.replace(/^-+/, ''), val;
      const eq = key.indexOf('=');
      if (eq >= 0) { val = key.slice(eq + 1); key = key.slice(0, eq); }
      key = alias[key] || key;
      if (flags.has(key)) { opts[key] = true; continue; }
      if (val === undefined) {
        if (i + 1 >= argv.length) throw new Error(`--${key} に値を指定してください`);
        val = argv[++i];
      }
      opts[key] = val;
    } else opts._.push(a);
  }
  return opts;
}

function delim(s) {
  if (s == null) return undefined;
  return /^(tab|\\t|\t)$/i.test(s) ? '\t' : s;
}

function readInput(file) {
  if (file === '-') return fs.readFileSync(0);
  return fs.readFileSync(file);
}

function label(d) { return d === '\t' ? 'タブ' : d === ',' ? 'カンマ' : d === ';' ? 'セミコロン' : JSON.stringify(d); }
function nlLabel(n) { return n === '\r\n' ? 'CRLF' : n === '\n' ? 'LF' : 'CR'; }

function check(files, opts) {
  if (!files.length) throw new Error('調べるファイルを指定してください');
  let warned = false;
  for (const file of files) {
    const r = C.parse(readInput(file), { encoding: opts.from, delimiter: delim(opts.delimiter), maxWarnings: 50 });
    const out = [
      `■ ${file}`,
      `  文字コード : ${r.encoding}`,
      `  区切り文字 : ${label(r.delimiter)}`,
      `  改行       : ${nlLabel(r.newline)}`,
      `  件数       : ${r.records.length} 件（見出しを除く）`,
      `  列         : ${r.header.length} 列 ${r.header.join(' / ')}`
    ];
    if (opts.to) {
      const text = [r.header].concat(r.rows).map((x) => x.join('')).join('');
      const lost = C.encode(text, opts.to).unmappable;
      out.push(`  ${opts.to} にない文字 : ${lost.length ? lost.join(' ') : 'なし'}`);
      if (lost.length) warned = true;
    }
    if (r.warnings.length) {
      warned = true;
      out.push(`  警告 ${r.warnings.length} 件:`);
      for (const w of r.warnings) out.push(`    - ${w.message}`);
    } else out.push('  警告       : なし');
    console.log(out.join('\n'));
  }
  return opts.strict && warned ? 1 : 0;
}

function convert(files, opts) {
  if (files.length !== 1) throw new Error('変換するファイルを1つ指定してください（標準入力は -）');
  const r = C.parse(readInput(files[0]), {
    encoding: opts.from, delimiter: delim(opts.delimiter), header: false, skipEmpty: false, unwrapExcelText: false, maxWarnings: 20
  });
  for (const w of r.warnings) console.error(`警告: ${w.message}`);
  const formula = opts.formula || 'escape';
  let escaped = 0;
  if (formula === 'escape') {
    for (const row of r.rows) for (const v of row) {
      try { C.stringify([[v]], { formula: 'error' }); } catch (e) { escaped++; }
    }
  }
  const text = C.stringify(r.rows, {
    delimiter: delim(opts['out-delimiter']) || r.delimiter,
    newline: opts.newline === 'lf' ? '\n' : '\r\n',
    formula,
    excelText: !!opts['excel-text']
  });
  const to = opts.to || 'utf-8-bom';
  const enc = C.encode(text, to, { onUnmappable: opts.strict ? 'error' : 'replace' });
  if (enc.unmappable.length) console.error(`${to} にないため「〓」に置き換えた文字: ${enc.unmappable.join(' ')}`);
  if (escaped) console.error(`数式に見える値 ${escaped} 件の先頭に ' を付けました（--formula none で付けません）`);
  if (opts.output) {
    fs.writeFileSync(opts.output, enc.bytes);
    console.error(`${path.resolve(opts.output)} に書き出しました（${r.encoding} → ${to}、${r.rows.length} 行）`);
  } else process.stdout.write(enc.bytes);
  return 0;
}

function main(argv) {
  const opts = parseArgs(argv);
  if (opts.version) { console.log(C.version); return 0; }
  const [cmd, ...files] = opts._;
  if (opts.help || !cmd) { console.log(HELP); return opts.help ? 0 : 1; }
  if (cmd === 'check') return check(files, opts);
  if (cmd === 'convert') return convert(files, opts);
  throw new Error(`知らないコマンドです: ${cmd}（csvdock --help）`);
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (e) {
  console.error('csvdock: ' + e.message);
  process.exitCode = 2;
}
