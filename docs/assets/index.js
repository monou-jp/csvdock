// 説明ページのデモ。CSP で inline script を禁止しているので、このファイルに置く
document.addEventListener('DOMContentLoaded', function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  if (window.CsvDock) $('ver').textContent = CsvDock.version;

  // 表の書き出し
  document.addEventListener('csvdock:export', function (e) {
    $('lost').textContent = e.detail.unmappable.length
      ? 'Shift_JIS にないため「〓」に置き換えた文字: ' + e.detail.unmappable.join(' ')
      : '';
  });
  document.addEventListener('csvdock:error', function (e) { $('lost').textContent = e.detail.error.message; });

  // CSV を読む。値は textContent で入れる
  function el(tag, text, cls) { var x = document.createElement(tag); if (text != null) x.textContent = text; if (cls) x.className = cls; return x; }
  function show(r) {
    var h = $('res');
    h.textContent = '';
    h.appendChild(el('p', '文字コード: ' + r.encoding + ' / ' + r.records.length + ' 件' + (r.truncated ? '（先頭 50 件）' : '')));
    var t = el('table');
    var row = function (a, tag) { var tr = t.insertRow(); a.forEach(function (v) { tr.appendChild(el(tag, v)); }); };
    row(r.header, 'th');
    r.rows.forEach(function (x) { row(x, 'td'); });
    h.appendChild(t);
    r.warnings.forEach(function (w) { h.appendChild(el('p', w.message, 'err')); });
  }
  $('file').addEventListener('change', function () {
    var f = this.files[0];
    if (!f) return;
    CsvDock.read(f, { preview: 50 }).then(show, function (e) { $('res').textContent = e.message; });
  });
  $('sample').addEventListener('click', function () {
    var text = '職員番号,氏名,内線\r\n00012,髙橋 一郎,"201,202"\r\n00013,山田 花子\r\n00014,﨑山 次郎,305\r\n';
    show(CsvDock.parse(CsvDock.encode(text, 'sjis').bytes));
  });

  // 導入のしかたのタブ（矢印キーでも動かせる）
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role=tab]'));
  function select(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { select(t); });
    t.addEventListener('keydown', function (e) {
      var n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (n) { e.preventDefault(); select(tabs[(i + n + tabs.length) % tabs.length], true); }
    });
  });
});
