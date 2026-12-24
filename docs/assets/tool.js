// CSV 点検・変換ツール。ファイルはブラウザの中だけで扱い、通信はしない（CSP の connect-src 'none'）
document.addEventListener('DOMContentLoaded', function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var MAX_BYTES = 200 * 1024 * 1024;   // これより大きいファイルは読まない（ブラウザが固まるのを防ぐ）
  var CHECK_CELLS = 300000;            // 値ごとの点検はここまで
  var PREVIEW_ROWS = 200;
  var state = null, nameTouched = false;

  function el(tag, text, cls) { var x = document.createElement(tag); if (text != null) x.textContent = text; if (cls) x.className = cls; return x; }
  function delim(v) { return v === 'tab' ? '\t' : v; }
  function delimLabel(d) { return d === '\t' ? 'タブ' : d === ',' ? 'カンマ' : d === ';' ? 'セミコロン' : d; }
  function size(n) { return n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }

  // 値ごとの点検。CsvDock の書き出しと同じ判定を使う
  function isFormula(v) { try { CsvDock.stringify([[v]], { formula: 'error' }); return false; } catch (e) { return true; } }
  function isFragile(v) { return v !== '' && CsvDock.stringify([[v]], { excelText: true, formula: 'none' }).indexOf('"=') === 0; }

  function load(bytes, name) {
    state = { bytes: bytes, name: name };
    analyze();
  }

  function analyze() {
    if (!state) return;
    var opts = { encoding: $('inEnc').value, delimiter: delim($('inDelim').value) };
    var r, raw;
    try {
      r = CsvDock.parse(state.bytes, { encoding: opts.encoding, delimiter: opts.delimiter, maxWarnings: 200 });
      raw = CsvDock.parse(state.bytes, { encoding: opts.encoding, delimiter: opts.delimiter, header: false, skipEmpty: false, unwrapExcelText: false, maxWarnings: 0 });
    } catch (e) {
      $('report').hidden = false;
      $('summary').textContent = '';
      $('issues').textContent = '';
      $('issues').appendChild(el('li', '読み込めませんでした: ' + e.message, 'e'));
      return;
    }
    state.raw = raw;
    state.delimiter = r.delimiter;

    // 値ごとの点検
    var formula = [], nFormula = 0, fragile = 0, cells = 0, text = [], flags = Object.create(null);
    raw.rows.forEach(function (row, y) {
      row.forEach(function (v, x) {
        text.push(v);
        if (cells++ >= CHECK_CELLS) return;
        if (isFormula(v)) { if (formula.length < 5) formula.push(v); flags[y + ':' + x] = 1; nFormula++; }
        else if (isFragile(v)) { fragile++; flags[y + ':' + x] = 1; }
      });
    });
    state.flags = flags;
    var lost = CsvDock.encode(text.join('\n'), 'sjis').unmappable;

    // 概要
    var nl = r.newline === '\r\n' ? 'CRLF' : r.newline === '\n' ? 'LF' : 'CR';
    var items = [
      ['ファイル', state.name], ['大きさ', size(state.bytes.length)], ['文字コード', r.encoding],
      ['区切り文字', delimLabel(r.delimiter)], ['改行', nl], ['件数（見出しを除く）', r.records.length + ' 件'], ['列', r.header.length + ' 列']
    ];
    var dl = $('summary');
    dl.textContent = '';
    items.forEach(function (it) { var d = el('div'); d.appendChild(el('dt', it[0])); d.appendChild(el('dd', it[1])); dl.appendChild(d); });

    // 見つかったこと
    var ul = $('issues');
    ul.textContent = '';
    function add(msg, cls) { ul.appendChild(el('li', msg, cls)); }
    r.warnings.forEach(function (w) {
      add(w.message, /unclosed|broken|text-after/.test(w.type) ? 'e' : '');
    });
    if (lost.length) add('Shift_JIS にない文字が ' + lost.length + ' 種類あります: ' + lost.slice(0, 30).join(' ') + (lost.length > 30 ? ' …' : '') + '（Shift_JIS で保存すると「〓」に置き換えます）');
    else add('すべての文字を Shift_JIS で保存できます', 'g');
    if (nFormula) add('数式として動くおそれのある値が ' + nFormula + ' 件あります（例: ' + formula.join(' / ') + '）', 'e');
    if (fragile) add('Excel で開くと変わってしまう値（先頭の 0・日付に見える値・長い番号など）が ' + fragile + ' 件あります。Excel で開くなら「="..." にする」を選んでください');
    if (cells > CHECK_CELLS) add('値の点検は先頭の ' + CHECK_CELLS.toLocaleString() + ' 個までにしました');
    if (!r.warnings.length && !nFormula && !fragile) add('列数のずれ・引用符の閉じ忘れは見つかりませんでした', 'g');

    // 保存の既定値
    if (!nameTouched) suggestName();

    renderPreview(raw.rows);
    $('report').hidden = false;
  }

  function renderPreview(rows) {
    var box = $('preview'), t = el('table'), n = Math.min(rows.length, PREVIEW_ROWS);
    var width = rows.reduce(function (m, r, i) { return i < n ? Math.max(m, r.length) : m; }, 0);
    var head = t.createTHead().insertRow();
    head.appendChild(el('th', '行', 'n'));
    for (var c = 0; c < width; c++) head.appendChild(el('th', String(c + 1)));
    var body = t.createTBody();
    for (var y = 0; y < n; y++) {
      var tr = body.insertRow();
      tr.appendChild(el('td', String(y + 1), 'n'));
      for (c = 0; c < rows[y].length; c++) {
        tr.appendChild(el('td', rows[y][c], state.flags[y + ':' + c] ? 'flag' : null));   // textContent なので HTML として扱わない
      }
    }
    box.textContent = '';
    box.appendChild(t);
    $('shown').textContent = n;
  }

  function suggestName() {
    if (!state) return;
    var base = state.name.replace(/\.[^.]+$/, '') || 'data';
    var enc = { 'utf-8-bom': 'utf8bom', 'sjis': 'sjis', 'utf-8': 'utf8', 'utf-16': 'utf16' }[$('outEnc').value];
    var d = $('outDelim').value;
    var ext = (d === 'same' ? state.delimiter : delim(d)) === '\t' ? '.tsv' : '.csv';
    $('outName').value = base + '_' + enc + ext;
  }

  function save() {
    if (!state || !state.raw) return;
    var msg = $('saveMsg'), d = $('outDelim').value;
    msg.textContent = '';
    msg.className = '';
    try {
      var res = CsvDock.download($('outName').value || 'converted.csv', state.raw.rows, {
        encoding: $('outEnc').value,
        delimiter: d === 'same' ? state.delimiter : delim(d),
        newline: $('outNl').value === 'lf' ? '\n' : '\r\n',
        formula: $('outFormula').value,
        excelText: $('outExcel').checked
      });
      msg.className = res.unmappable.length ? 'warn' : 'ok';
      msg.textContent = res.unmappable.length ? '保存しました。置き換えた文字: ' + res.unmappable.join(' ') : '保存しました';
    } catch (e) {
      msg.className = 'err';
      msg.textContent = '保存できませんでした: ' + e.message;
    }
  }

  function readFile(f) {
    if (!f) return;
    if (f.size > MAX_BYTES) { alert('ファイルが大きすぎます（' + size(f.size) + '）。200MB までにしてください'); return; }
    f.arrayBuffer().then(function (b) { load(new Uint8Array(b), f.name); }, function (e) { alert('読み込めませんでした: ' + e.message); });
  }

  // 問題をいくつか含んだ見本（Web システムから出した UTF-8 の CSV を、取引先向けに Shift_JIS にする想定）
  function sample() {
    var text = '取引先コード,会社名,担当者,電話番号,JANコード,備考\n' +
      '000123,株式会社サンプル,𠮷田 一郎,03-1234-5678,4901234567894,=HYPERLINK("http://example.com")\n' +
      '000124,髙島商事,﨑山 花子,06-9876-5432,4909876543210,"納品は ""午前"" 指定"\n' +
      '000125,㈱ミナミ物流,佐藤 健,0120-000-000,4900000000001\n' +
      '000126,カフェ🍰ことり,鈴木 美咲,045-111-2222,4901111222333,@担当変更\n' +
      '000127,北山工業,田中 太郎,011-222-3333,4902222333444,4月1日 取引開始\n';
    load(CsvDock.encode(text, 'utf-8').bytes, 'torihikisaki.csv');
  }

  $('file').addEventListener('change', function () { readFile(this.files[0]); });
  $('sample').addEventListener('click', sample);
  $('inEnc').addEventListener('change', analyze);
  $('inDelim').addEventListener('change', analyze);
  $('outEnc').addEventListener('change', function () { if (!nameTouched) suggestName(); });
  $('outDelim').addEventListener('change', function () { if (!nameTouched) suggestName(); });
  $('outName').addEventListener('input', function () { nameTouched = true; });
  $('save').addEventListener('click', save);

  var drop = $('drop');
  ['dragenter', 'dragover'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (t) { drop.addEventListener(t, function () { drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { e.preventDefault(); readFile(e.dataTransfer.files[0]); });
  // ドロップ先を外したときに、ブラウザがファイルを開いてしまわないように
  window.addEventListener('dragover', function (e) { e.preventDefault(); });
  window.addEventListener('drop', function (e) { e.preventDefault(); });

  if (location.hash === '#try') { sample(); $('outEnc').value = 'sjis'; suggestName(); }
});
